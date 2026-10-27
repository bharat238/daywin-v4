/**
 * Mirror of today's DayWin plan into `public.reminders`.
 *
 * The app is local-first: the whole schedule already lives in `daywin.v2`. This module only
 * copies the parts worth pushing (tasks, water, nudges) into the tables created by
 * `supabase/migrations/20261025160000_notifications.sql`, so the `send-due` Edge Function can
 * deliver Web Push while the app is closed.
 *
 * It never writes app data and never touches the schema. Every entry point is best effort:
 * with no Supabase env vars (offline build), no network, or reminders switched off in
 * settings, it resolves silently and the app behaves exactly as it did before.
 */
import { S, TK, dk, tasksFor, waterFor, isDone, tmin, to24 } from '../core';

type Row = Record<string, any>;

let plannedOn = '';       // local_date whose reminder rows were last written
let plannedInputs = '';   // signature of the plan that was written (detects add/edit/delete)
let retryAt = 0;          // back-off so a failing call is not retried every tick
let running = false;

/**
 * Part of the plan signature. Bump it whenever the notification copy below changes, so a running
 * app treats today's plan as changed and re-upserts its rows once with the new wording.
 */
const COPY_VERSION = 'n1';

/**
 * A notification title is shown on a single line and a body on about two. Task labels are user
 * data, so trim anything longer to the limit instead of letting the lock screen cut it anywhere.
 */
function clip(text: string, max: number): string {
  const value = String(text == null ? '' : text).trim();
  if (value.length <= max) return value;
  return value.slice(0, max - 1).replace(/\s+\S*$/, '').trim() + '\u2026';
}

/* ---------- time helpers ---------- */

/** Minutes since midnight for 'HH:MM', or -1 when unparseable. */
function minutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
}

function hhmm(total: number): string {
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

/** The instant of `hhmm` on `dateKey`, read in this device's timezone (which is what `tz` is set to). */
function atLocal(dateKey: string, time: string): Date | null {
  if (minutes(time) < 0) return null;
  const p = dateKey.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], Math.floor(minutes(time) / 60), minutes(time) % 60, 0, 0);
}

/** `notif_prefs.quiet_start..quiet_end` may wrap midnight ("22:30" → "04:30"). */
function inQuiet(time: string, quietStart: string, quietEnd: string): boolean {
  const t = minutes(time), s = minutes(quietStart), e = minutes(quietEnd);
  if (t < 0 || s < 0 || e < 0 || s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

function localTz(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'; } catch (e) { return 'Asia/Kolkata'; }
}

/* ---------- plan ---------- */

/**
 * Build today's reminder rows from local state, in the closed set of `reminders.kind` values:
 *   task_due / task_lead -> a task from `tasksFor(TK)` (custom schedule and extras included)
 *   water                -> a glass from `waterFor(TK)`
 *   nudge                -> one per `notif_prefs.nudge_times` entry, only while tasks are pending
 * The copy is built here too, because the app already owns the schedule: the title names the task
 * and the body carries the time ("Now, 6:00 PM · Health · 30m") or the glass count. A `cat`/`dur`
 * segment that is empty is dropped rather than printed as "undefined".
 * `streak_risk` is deliberately NOT produced here: `notif_prefs.streak_risk` / `streak_time` sit in
 * the daily/weekly/monthly cadence block and `public.due_digests()` already emits a `streak_risk`
 * digest at `streak_time`, so producing a reminder at the same minute would notify twice.
 * Rows are keyed by `unique (user_id, local_date, item_id, kind)`, so re-planning updates the
 * existing row instead of duplicating it. `icon` is left null: DayWin icon keys are SVG keys,
 * not URLs, and `send-due` falls back to `/icons/icon-192.v3.png` for the notification image.
 *
 * `covered` receives every `item_id\0kind` pair the plan intends, including the ones the filters
 * below drop. `pruneStale` deletes against that set, never against the returned rows, so a row is
 * only ever removed when its item or kind has genuinely left the plan.
 */
function planFor(userId: string, prefs: Row, dateKey: string, covered?: Set<string>): Row[] {
  const rows: Row[] = [];
  const now = Date.now();
  const quietStart = prefs.quiet_start, quietEnd = prefs.quiet_end;

  const add = (itemId: string, kind: string, time: string, title: string, body: string, cat: string | null) => {
    if (covered) covered.add(itemId + '\u0000' + kind);
    if (minutes(time) < 0) return;
    if (inQuiet(time, quietStart, quietEnd)) return;
    const at = atLocal(dateKey, time);
    // Anything already past can never be claimed (`claim_due_reminders` ignores rows older than 30 min).
    if (!at || at.getTime() < now) return;
    rows.push({
      user_id: userId, local_date: dateKey, item_id: itemId, kind: kind,
      fire_at: at.toISOString(), title: title, body: body, cat: cat || null,
    });
  };

  const tasks = tasksFor(dateKey);
  const pending = tasks.filter((t: any) => !isDone(t.id, dateKey));
  const left = pending.length + ' task' + (pending.length === 1 ? '' : 's') + ' left today.';
  // The first task still ahead of us, for the nudge body. `pending` keeps the schedule order.
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const next = pending.filter((t: any) => tmin(t.time) !== 9999 && tmin(t.time) > nowMin)[0];
  const nudgeNext = next ? ' Next: ' + next.label + ' at ' + next.time : '';

  if (prefs.task_due) {
    const lead = Number(prefs.lead_minutes) || 0;
    tasks.forEach((t: any) => {
      if (tmin(t.time) === 9999) return;
      const time = to24(t.time);
      const meta = [t.cat, t.dur].filter(Boolean).join(' · ');
      add(t.id, 'task_due', time, clip(t.label, 40), clip(['Now, ' + t.time, meta].filter(Boolean).join(' · '), 90), t.cat);
      if (lead > 0) {
        const m = minutes(time) - lead;
        if (m >= 0) add(t.id, 'task_lead', hhmm(m), clip('In ' + lead + ' min: ' + t.label, 40), clip([t.time, meta].filter(Boolean).join(' · '), 90), t.cat);
      }
    });
  }

  if (prefs.water) {
    const glasses = waterFor(dateKey);
    glasses.forEach((w: any, i: number) => {
      if (tmin(w.time) === 9999) return;
      add(w.id, 'water', to24(w.time), 'Drink water', clip('Glass ' + (i + 1) + ' of ' + glasses.length + ' · ' + w.time, 90), w.cat || 'Water');
    });
  }

  if (prefs.pending_nudge && pending.length) {
    const times = Array.isArray(prefs.nudge_times) ? prefs.nudge_times : [];
    times.forEach((t: string) => add('nudge-' + t, 'nudge', t, 'Still on track?', clip(left + nudgeNext, 90), null));
  }

  return rows;
}

/* ---------- writes ---------- */

/**
 * Signature of everything a plan is built from: the copy version, plus id + time for each task and
 * each glass. Comparing it on the app's 20-second tick is what lets a task added, retimed or
 * deleted mid-day re-plan, without a network round trip in the common case. `COPY_VERSION` makes a
 * copy change re-plan once as well.
 */
function planInputs(dateKey: string): string {
  const one = (x: any) => x.id + '@' + x.time;
  return COPY_VERSION + '|' + tasksFor(dateKey).map(one).concat(waterFor(dateKey).map(one)).join('|');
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

/** Re-state today's completions in `task_done`, which is what cancels an un-fired reminder. */
async function reconcileDone(sb: any, userId: string, dateKey: string): Promise<void> {
  const at = new Date().toISOString();
  const done: Row[] = [];
  tasksFor(dateKey).forEach((t: any) => { if (isDone(t.id, dateKey)) done.push({ user_id: userId, local_date: dateKey, item_id: t.id, done_at: at }); });
  waterFor(dateKey).forEach((w: any) => { if (isDone(w.id, dateKey)) done.push({ user_id: userId, local_date: dateKey, item_id: w.id, done_at: at }); });
  if (!done.length) return;
  const { error } = await sb.from('task_done').upsert(done, { onConflict: 'user_id,local_date,item_id' });
  if (error) throw new Error(error.message);
}

/**
 * Delete today's un-fired rows for items or kinds the plan no longer covers: a deleted task, a
 * lead time switched off, a nudge that no longer applies. `covered` is the set `planFor` marked,
 * so a row is never removed just because this run skipped it as already past or in quiet hours.
 * Rows that already fired are left alone, so a notification the user has seen is never rewritten.
 */
async function pruneStale(sb: any, userId: string, dateKey: string, covered: Set<string>): Promise<void> {
  const { data, error } = await sb.from('reminders').select('id,item_id,kind')
    .eq('user_id', userId).eq('local_date', dateKey).is('sent_at', null);
  if (error) throw new Error(error.message);
  const stale = (data ?? []).filter((r: Row) => !covered.has(r.item_id + '\u0000' + r.kind)).map((r: Row) => r.id);
  if (!stale.length) return;
  const { error: delErr } = await sb.from('reminders').delete().in('id', stale);
  if (delErr) throw new Error(delErr.message);
}

/* ---------- public API ---------- */

/** Plan today's reminders. Called on launch, on every tick (date roll-over or plan change) and after toggling. */
export async function syncReminders(force = false): Promise<void> {
  if (!S.settings.notif) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  if (running) return;
  if (!force && Date.now() < retryAt) return;
  const today = dk(new Date());
  const inputs = planInputs(today);
  // Cheap path: `reminderTick()` fires every 20 seconds, so only touch the network when today has
  // not been planned yet or the plan itself changed (task added, retimed, deleted).
  if (!force && plannedOn === today && inputs === plannedInputs) return;
  running = true;
  try {
    const { sb, ensureUser } = await import('./supabase');
    const userId = await ensureUser();
    const prefs = await ensurePrefs(sb, userId);
    await reconcileDone(sb, userId, today);
    if (prefs.enabled !== false) {
      const covered = new Set<string>();
      const rows = planFor(userId, prefs, today, covered);
      // Upsert without `ignoreDuplicates`: a task whose time was edited has to move, and a row
      // that already fired keeps its `sent_at` because that column is not part of the payload.
      if (rows.length) {
        const { error } = await sb.from('reminders').upsert(rows, { onConflict: 'user_id,local_date,item_id,kind' });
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
