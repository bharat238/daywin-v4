// ============================================================================
//  DayWin - client side Web Push
// ============================================================================
//  Asks for notification permission, subscribes the browser to push with the project's VAPID
//  public key, and stores the subscription in public.push_subscriptions for the signed-in user.
//
//  The sender is supabase/functions/send-due/index.ts; the listener that displays the messages
//  is public/push-sw.js. Both must agree on the payload described there.
//
//  This module is the only place that talks to Supabase, and it is loaded lazily: the app runs
//  fully offline/local-first (state stays in localStorage under `daywin.v2`), so a missing
//  .env must not break start-up.
// ============================================================================

import { isNative } from '../native/platform';

const VAPID_PUBLIC_KEY = String(import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '').trim();

export interface PushResult {
  ok: boolean;
  /** User-facing explanation, set when `ok` is false. */
  reason?: string;
}

/** Whether this browser can receive Web Push at all. */
export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/** Whether this build has everything needed to subscribe (VAPID key + Supabase project). */
export function pushConfigured(): boolean {
  return (
    VAPID_PUBLIC_KEY.length > 0 &&
    Boolean(import.meta.env.VITE_SUPABASE_URL) &&
    Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY)
  );
}

/** VAPID public keys are base64url; PushManager wants raw bytes. */
function vapidKeyBytes(base64: string) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** The registration created by src/lib/pwa.ts on start-up. */
async function worker(): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null;
  const existing = await navigator.serviceWorker.getRegistration();
  return existing ?? (await navigator.serviceWorker.ready);
}

/** Insert the subscription, or refresh it if this browser/endpoint is already stored. */
async function store(sub: PushSubscription): Promise<void> {
  const { sb, ensureUser } = await import('./supabase');
  const userId = await ensureUser();
  const json = sub.toJSON();
  const { error } = await sb.from('push_subscriptions').upsert(
    {
      user_id: userId,
      kind: 'webpush',
      endpoint: sub.endpoint,
      p256dh: json.keys?.p256dh ?? null,
      auth: json.keys?.auth ?? null,
      user_agent: navigator.userAgent.slice(0, 512),
    },
    { onConflict: 'user_id,endpoint' }
  );
  if (error) throw new Error(error.message);
}

/**
 * Permission + subscribe + save. Must be called from a user gesture (the Settings toggle).
 * Anonymous sign-in has already given us a real `authenticated` user, which is what the
 * push_subscriptions owner policy checks against.
 */
export async function enablePush(): Promise<PushResult> {
  if (isNative) {
    const { enableNative, openExactAlarmSettings } = await import('../native/scheduler');
    const r = await enableNative();
    if (r.ok && r.exactMissing) { void openExactAlarmSettings(); return { ok: true, reason: 'Allow "Alarms & reminders" for DayWin so reminders arrive on time.' }; }
    return { ok: r.ok, reason: r.reason };
  }
  if (!pushSupported()) return { ok: false, reason: 'This browser does not support notifications.' };
  if (!pushConfigured()) return { ok: false, reason: 'Notifications are not configured for this build.' };

  const permission =
    Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission !== 'granted') return { ok: false, reason: 'Notifications are blocked in your browser settings.' };

  let reg: ServiceWorkerRegistration | null = null;
  try {
    reg = await worker();
  } catch {
    reg = null;
  }
  if (!reg) return { ok: false, reason: 'DayWin is still starting up. Please try again in a moment.' };

  try {
    const existing = await reg.pushManager.getSubscription();
    const sub =
      existing ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKeyBytes(VAPID_PUBLIC_KEY),
      }));
    await store(sub);
    return { ok: true };
  } catch (err) {
    console.warn('DayWin push: subscribing failed:', err);
    return { ok: false, reason: 'Could not turn on notifications. Check your connection.' };
  }
}

/** Drop both the browser subscription and the stored row. Never throws. */
export async function disablePush(): Promise<void> {
  if (isNative) { const { disableNative } = await import('../native/scheduler'); await disableNative(); return; }
  try {
    const reg = await worker();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (!sub) return;
    const endpoint = sub.endpoint;
    await sub.unsubscribe();
    const { sb, ensureUser } = await import('./supabase');
    const userId = await ensureUser();
    const { error } = await sb.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', endpoint);
    if (error) console.warn('DayWin push: could not remove the stored subscription:', error.message);
  } catch (err) {
    console.warn('DayWin push: unsubscribing failed:', err);
  }
}

/**
 * Re-save an existing browser subscription on launch, so a row that was never written (offline,
 * or cleared) catches up. Only runs when permission was already granted: it never prompts, and
 * it stays silent on failure.
 */
export async function syncPushSubscription(): Promise<void> {
  if (isNative) return;
  if (!pushSupported() || !pushConfigured()) return;
  if (Notification.permission !== 'granted') return;
  try {
    const reg = await worker();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) await store(sub);
  } catch (err) {
    console.warn('DayWin push: could not sync the subscription:', err);
  }
}
