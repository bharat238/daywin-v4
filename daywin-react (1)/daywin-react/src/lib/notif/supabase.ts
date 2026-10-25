import { createClient } from "@supabase/supabase-js";
export const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY,
  { auth: { persistSession: true, autoRefreshToken: true } });

let uid: string | null = null;
export async function ensureUser(): Promise<string> {
  if (uid) return uid;
  const { data } = await sb.auth.getSession();
  if (data.session) return (uid = data.session.user.id);
  const { data: a, error } = await sb.auth.signInAnonymously();
  if (error) throw error;
  return (uid = a.user!.id);
}
