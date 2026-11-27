import { createClient } from "@supabase/supabase-js";
export const sb = createClient(import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co', import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder',
  { auth: { persistSession: true, autoRefreshToken: true } });

let uid: string | null = null;
let inflight: Promise<string> | null = null;

async function create(): Promise<string> {
  const { data } = await sb.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: a, error } = await sb.auth.signInAnonymously();
  if (error) throw error;
  return a.user!.id;
}

/** Resolve (and memoise) the signed-in user id. Concurrent callers share a single sign-in. */
export async function ensureUser(): Promise<string> {
  if (uid) return uid;
  if (!inflight) {
    inflight = create().then((id) => { uid = id; return id; }, (e) => { inflight = null; throw e; });
  }
  return inflight;
}
