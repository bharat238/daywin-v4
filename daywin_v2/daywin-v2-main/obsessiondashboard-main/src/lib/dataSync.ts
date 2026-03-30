import { supabase } from "@/integrations/supabase/client";

// ═══════════════════════════════════════════════════════════════
// SUPABASE DATA SYNC SERVICE
// Replaces localStorage with Supabase for cross-device sync
// ═══════════════════════════════════════════════════════════════

let currentUserId: string | null = null;

export function setCurrentUserId(id: string | null) {
  currentUserId = id;
}

// Save data to Supabase (upsert by user_id + data_key)
export async function cloudSave(key: string, value: unknown): Promise<void> {
  if (!currentUserId) return;
  try {
    const { error } = await supabase
      .from("user_app_data")
      .upsert(
        { user_id: currentUserId, data_key: key, data_value: value as any },
        { onConflict: "user_id,data_key" }
      );
    if (error) console.error("cloudSave error:", key, error.message);
  } catch (e) {
    console.error("cloudSave exception:", e);
  }
}

// Load data from Supabase
export async function cloudLoad<T>(key: string, fallback: T): Promise<T> {
  if (!currentUserId) return fallback;
  try {
    const { data, error } = await supabase
      .from("user_app_data")
      .select("data_value")
      .eq("user_id", currentUserId)
      .eq("data_key", key)
      .maybeSingle();
    if (error) { console.error("cloudLoad error:", key, error.message); return fallback; }
    return data ? (data.data_value as T) : fallback;
  } catch (e) {
    console.error("cloudLoad exception:", e);
    return fallback;
  }
}

// Load ALL data for a user (bulk fetch)
export async function cloudLoadAll(): Promise<Record<string, unknown>> {
  if (!currentUserId) return {};
  try {
    const { data, error } = await supabase
      .from("user_app_data")
      .select("data_key, data_value")
      .eq("user_id", currentUserId);
    if (error) { console.error("cloudLoadAll error:", error.message); return {}; }
    const result: Record<string, unknown> = {};
    (data || []).forEach(row => { result[row.data_key] = row.data_value; });
    return result;
  } catch (e) {
    console.error("cloudLoadAll exception:", e);
    return {};
  }
}

// Subscribe to realtime changes for cross-device sync
export function subscribeToChanges(
  onDataChange: (key: string, value: unknown) => void
): () => void {
  if (!currentUserId) return () => {};
  
  const channel = supabase
    .channel("user_app_data_changes")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "user_app_data",
        filter: `user_id=eq.${currentUserId}`,
      },
      (payload) => {
        const row = payload.new as any;
        if (row && row.data_key && row.data_value !== undefined) {
          onDataChange(row.data_key, row.data_value);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// Auth helpers
export async function signUp(email: string, password: string, name: string) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: name } },
  });
  return { data, error };
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  return { data, error };
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function onAuthStateChange(callback: (user: { id: string; email: string; name: string } | null) => void) {
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      callback({
        id: session.user.id,
        email: session.user.email || "",
        name: session.user.user_metadata?.display_name || session.user.email?.split("@")[0] || "User",
      });
    } else {
      callback(null);
    }
  });
  return subscription;
}

// Debounced save to avoid hammering the database
const saveTimers: Record<string, ReturnType<typeof setTimeout>> = {};
export function debouncedCloudSave(key: string, value: unknown, delay = 500): void {
  if (saveTimers[key]) clearTimeout(saveTimers[key]);
  saveTimers[key] = setTimeout(() => {
    cloudSave(key, value);
    delete saveTimers[key];
  }, delay);
}
