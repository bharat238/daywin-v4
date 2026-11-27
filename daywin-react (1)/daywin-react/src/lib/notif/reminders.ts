/**
 * Mirror of the DayWin plan into `public.reminders` (7-day window).
 *
 * The app is local-first: the whole schedule already lives in `daywin.v2`. This module only
 * copies the parts worth pushing (tasks, water, nudges) into the tables created by
 * `supabase/migrations/20261025160000_notifications.sql`, so the `send-due` Edge Function can
 * deliver Web Push while the app is closed.
 *
 * It never writes app data and never touches the schema. Every entry point is best effort:
 * with no Supabase env vars (offline build), no network, or reminders switched off in
 * settings, it resolves silently and the app behaves exactly as it did before.
 *
 * The pure planning logic is now in plan.ts; this module handles the I/O and sync orchestration.
 */
import { S, TK, dk, tasksFor, waterFor, isDone, parse, addDays } from '../core';
import { planForWindow, clip } from './plan';
import { isNative } from '../native/platform';

/** On the Android app reminders are scheduled on the phone (src/lib/native/scheduler.ts), not mirrored to a server. */
const native = () => import('../native/scheduler');

type Row = Record<string, any>;

let plannedOn = '';       // local_date whose reminder rows were last written
let plannedInputs = '';   // signature of the plan that was written (detects add/edit/delete)
let retryAt = 0;          // back-off so a failing call is not retried every tick
let running = false;
let syncPromise: Promise<void> | null = null; // For serialization
let syncTimeout: number | null = null; // For debounce

/**
 * Part of the plan signature. Bump it whenever the notification copy below changes, so a running
 * app treats today's plan as changed and re-upserts its rows once with the new wording.
 */
const COPY_VERSION = 'n1';

function localTz(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'; } catch (e) { return 'Asia/Kolkata'; }
}

/* ---------- writes ---------- */

/**
 * Signature of everything a plan is built from: the copy version, plus id + time for each task and
 * each glass for the 7-day window. Comparing it on the app's 20-second tick detects changes.
 */
function planInputs(dateKey: string): string {
  const one = (x: any) => x.id + '@' + x.time;
  let sig = COPY_VERSION;
  for (let i = 0; i < 7; i++) {
    const d = addDays(parse(dateKey), i);
    const dateStr = dk(d);
    sig += '|' + dateStr + ':' + tasksFor(dateStr).map(one).concat(waterFor(dateStr).map(one)).join(',');
  }
  return sig;
}

/**
 * Insert the preference row if it is missing. Every schema default already matches what the app
 * wants (all kinds on, quiet 22:30-04:30, no lead time), so only the primary key and `tz` are
 * sent; `ignoreDuplicates` means an existing row is never overwritten with defaults.
 */
async function ensurePrefs(sb: any, userId: string): Promise<Row> {
  const { error } = await sb.from('notif_prefs')
    .upsert({ user_id: userId, tz: localTz() }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  const { data, error: readErr } = await sb.from('notif_prefs').select('*').eq('user_id', userId).maybeSingle();
  if (readErr) throw new Error(readErr.message);
  if (!data) throw new Error('notif_prefs row not readable');
  return data;
}

/** Re-state completions in `task_done` for the 7-day window, which cancels un-fired reminders. */
async function reconcileDone(sb: any, userId: string, dateKey: string): Promise<void> {
  const at = new Date().toISOString();
  const done: Row[] = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(parse(dateKey), i);
    const dateStr = dk(d);
    tasksFor(dateStr).forEach((t: any) => { if (isDone(t.id, dateStr)) done.push({ user_id: userId, local_date: dateStr, item_id: t.id, done_at: at }); });
    waterFor(dateStr).forEach((w: any) => { if (isDone(w.id, dateStr)) done.push({ user_id: userId, local_date: dateStr, item_id: w.id, done_at: at }); });
  }
  if (!done.length) return;
  const { error } = await sb.from('task_done').upsert(done, { onConflict: 'user_id,local_date,item_id' });
  if (error) throw new Error(error.message);
}

/**
 * Delete un-fired rows for items or kinds the plan no longer covers across the 7-day window.
 * `covered` is the set from planForWindow, so a row is only removed when its item/kind genuinely left the plan.
 * Rows that already fired are left alone.
 */
async function pruneStale(sb: any, userId: string, dateKey: string, covered: Set<string>): Promise<void> {
  const staleIds: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(parse(dateKey), i);
    const dateStr = dk(d);
    const { data, error } = await sb.from('reminders').select('id,item_id,kind')
      .eq('user_id', userId).eq('local_date', dateStr).is('sent_at', null);
    if (error) throw new Error(error.message);
    const stale = (data ?? []).filter((r: Row) => !covered.has(r.item_id + '\u0000' + r.kind)).map((r: Row) => r.id);
    staleIds.push(...stale);
  }
  if (!staleIds.length) return;
  const { error: delErr } = await sb.from('reminders').delete().in('id', staleIds);
  if (delErr) throw new Error(delErr.message);
}

/* ---------- public API ---------- */

/** Debounced, serialized instant sync. Call this immediately on task/settings changes. */
export function triggerSync(): void {
  if (isNative) { void native().then((m) => m.requestSync()); return; }
  if (syncTimeout !== null) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(() => {
    syncTimeout = null;
    void syncReminders(true);
  }, 800);
}

/** Flush pending sync immediately using keepalive fetch (for pagehide/visibilitychange). */
export async function flushPendingSync(): Promise<void> {
  if (isNative) return;
  if (syncTimeout !== null) {
    clearTimeout(syncTimeout);
    syncTimeout = null;
  }
  // Real keepalive flush via Supabase REST API
  try {
    const { sb, ensureUser } = await import('./supabase');
    const userId = await ensureUser();
    const { data } = await sb.auth.getSession();
    if (!data?.session?.access_token) return;

    const token = data.session.access_token;
    const baseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '') || '';
    const apiKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
    const today = dk(new Date());

    // Fetch all reminders for the 7-day window
    const allRows: Row[] = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(parse(today), i);
      const dateStr = dk(d);
      const { data: rows, error } = await sb.from('reminders').select('*')
        .eq('user_id', userId).eq('local_date', dateStr);
      if (error) throw new Error(error.message);
      if (rows) allRows.push(...rows);
    }

    // Check body size (60 KB limit)
    const body = JSON.stringify(allRows);
    if (body.length > 60000) {
      // Send only today's rows if too large
      const todayRows = allRows.filter(r => r.local_date === today);
      await fetch(`${baseUrl}/rest/v1/reminders?on_conflict=user_id,local_date,item_id,kind`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'apikey': apiKey,
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,missing=default',
        },
        body: JSON.stringify(todayRows),
      });
    } else {
      await fetch(`${baseUrl}/rest/v1/reminders?on_conflict=user_id,local_date,item_id,kind`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'apikey': apiKey,
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates,missing=default',
        },
        body,
      });
    }
  } catch (e) {
    // Best effort, never throw
    console.warn('DayWin sync flush failed:', e);
  }
}

/** Plan reminders for a 7-day window. Called on launch, on every tick (date roll-over or plan change) and after toggling. */
export async function syncReminders(force = false): Promise<void> {
  if (isNative) { try { const m = await native(); await m.syncNative(force); } catch { /* ignore */ } return; }
  if (!S.settings.notif) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (running) return;
  if (!force && Date.now() < retryAt) return;
  const today = dk(new Date());
  const inputs = planInputs(today);
  // Cheap path: `reminderTick()` fires every 20 seconds, so only touch the network when the plan has
  // not been planned yet or the plan itself changed (task added, retimed, deleted).
  if (!force && plannedOn === today && inputs === plannedInputs) return;
  running = true;
  try {
    const { sb, ensureUser } = await import('./supabase');
    const userId = await ensureUser();
    const prefs = await ensurePrefs(sb, userId);
    await reconcileDone(sb, userId, today);
    if (prefs.enabled !== false) {
      // Fetch existing reminders for the 7-day window for re-fire detection
      const existingRowsByDate = new Map<string, Row[]>();
      for (let i = 0; i < 7; i++) {
        const d = addDays(parse(today), i);
        const dateStr = dk(d);
        const { data, error } = await sb.from('reminders').select('id,item_id,kind,fire_at,sent_at')
          .eq('user_id', userId).eq('local_date', dateStr);
        if (error) throw new Error(error.message);
        existingRowsByDate.set(dateStr, data ?? []);
      }

      const { rows, covered } = planForWindow(userId, prefs, today, Date.now(), existingRowsByDate);
      
      // Split rows into two groups: normal rows (no sent_at/snoozed_to) and re-arm rows
      const normalRows: Row[] = [];
      const rearmRows: Row[] = [];
      for (const r of rows) {
        if (r.sent_at === null || r.snoozed_to === null) {
          rearmRows.push(r);
        } else {
          normalRows.push(r);
        }
      }

      // Upsert normal rows first (without sent_at/snoozed_to keys, so existing values are preserved)
      if (normalRows.length) {
        const { error } = await sb.from('reminders').upsert(normalRows, {
          onConflict: 'user_id,local_date,item_id,kind',
          defaultToNull: false,
        });
        if (error) throw new Error(error.message);
      }

      // Upsert re-arm rows (with explicit sent_at:null, snoozed_to:null)
      if (rearmRows.length) {
        const { error } = await sb.from('reminders').upsert(rearmRows, {
          onConflict: 'user_id,local_date,item_id,kind',
        });
        if (error) throw new Error(error.message);
      }

      await pruneStale(sb, userId, today, covered);
    }
    plannedOn = today;
    plannedInputs = inputs;
    retryAt = 0;
  } catch (e) {
    retryAt = Date.now() + 300000;
    console.warn('DayWin reminder sync skipped:', e);
  } finally {
    running = false;
  }
}

/** Cheap tick for the app's existing interval; it only does work on a date roll-over or a plan change. */
export function reminderTick(): void {
  void syncReminders();
}

/** Follow `S.settings.notif`: `enabled` gates delivery in `claim_due_reminders`. */
export async function setRemindersEnabled(on: boolean): Promise<void> {
  if (isNative) { try { const m = await native(); if (on) await m.syncNative(true); else await m.disableNative(); } catch { /* ignore */ } return; }
  try {
    const { sb, ensureUser } = await import('./supabase');
    const userId = await ensureUser();
    const prefs = await ensurePrefs(sb, userId);
    if (prefs.enabled !== on) {
      const { error } = await sb.from('notif_prefs').update({ enabled: on, updated_at: new Date().toISOString() }).eq('user_id', userId);
      if (error) throw new Error(error.message);
    }
    plannedOn = '';
    plannedInputs = '';
    retryAt = 0;
    if (on) await syncReminders(true);
  } catch (e) {
    console.warn('DayWin reminder preferences not saved:', e);
  }
}

/**
 * Push one reminder out by `minutes` after an in-app snooze. Best effort and addressed by the
 * unique key the client itself planned on (`user_id, local_date, item_id, kind`). `sent_at` is
 * cleared so `claim_due_reminders` (which fires on `coalesce(snoozed_to, fire_at)`) can pick the
 * row up again at the new time. A failure here never blocks the card, which has already closed.
 */
export async function snoozeReminder(itemId: string, kind: string, minutes = 10): Promise<void> {
  if (!S.settings.notif || !itemId || !kind) return;
  if (isNative) { try { const m = await native(); await m.snoozeItemById(itemId, kind, TK, minutes); } catch { /* ignore */ } return; }
  try {
    const { sb, ensureUser } = await import('./supabase');
    const userId = await ensureUser();
    const until = new Date(Date.now() + Math.max(1, minutes) * 60000).toISOString();
    const { error } = await sb.from('reminders')
      .update({ snoozed_to: until, sent_at: null })
      .eq('user_id', userId).eq('local_date', dk(new Date())).eq('item_id', itemId).eq('kind', kind);
    if (error) throw new Error(error.message);
  } catch (e) {
    console.warn('DayWin snooze not synced:', e);
  }
}

/** Record or clear one completion so the server cancels (or restores) its reminder. */
export async function syncTaskDone(itemId: string, dateKey: string, done: boolean): Promise<void> {
  if (isNative) return;
  if (!S.settings.notif || !itemId || !dateKey || dateKey > TK) return;
  try {
    const { sb, ensureUser } = await import('./supabase');
    const userId = await ensureUser();
    const { error } = done
      ? await sb.from('task_done').upsert({ user_id: userId, local_date: dateKey, item_id: itemId, done_at: new Date().toISOString() }, { onConflict: 'user_id,local_date,item_id' })
      : await sb.from('task_done').delete().eq('user_id', userId).eq('local_date', dateKey).eq('item_id', itemId);
    if (error) throw new Error(error.message);
  } catch (e) {
    console.warn('DayWin completion not synced:', e);
  }
}
