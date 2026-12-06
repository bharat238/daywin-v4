/**
 * Native (Android) reminder scheduler.
 *
 * The web app plans reminders into Supabase and lets a server push them. On the phone we skip all of
 * that: the SAME planner (src/lib/notif/plan.ts) produces the rows, and Android's AlarmManager (through
 * @capacitor/local-notifications, exact + allowWhileIdle) fires them on time, offline, with the app closed.
 *
 * Rules (mirrors the web planner): next 7 days, done tasks skipped, past times skipped, quiet hours apply to
 * water and nudges only, never to tasks. Capacitor plugins are imported lazily and every call is guarded, so
 * a failure can never break the app.
 */
import { S, TK, CC, ui, rollDay, isDone, tasksFor, waterFor, dk, parse, addDays, tmin, to24 } from '../core';
import { A } from '../actions';
import { render, commit } from '../store';
import { windowMin, isLocked } from '../insights';
import { toast } from '../toast';
import { planForWindow, type Row } from '../notif/plan';

const MAX_SCHEDULED = 300;   // Android allows about 500 alarms per app; 7 days x ~40 = 280, so the cap is only a safety net.
const SNOOZE_KEY = 'daywin.snooze';
const SIG_KEY = 'daywin.nativeSig';

type Item = any;

/* ---------- plugin access ---------- */
// NOTE: never return a Capacitor plugin object from an async function. Awaiting it makes JS probe `.then`,
// which Capacitor reports as "plugin method not implemented". Return the module namespace instead.
const lnMod = () => import('@capacitor/local-notifications');
const appMod = () => import('@capacitor/app');

/* ---------- local prefs (the web app keeps these server side; on the phone they are fixed defaults) ---------- */
export function localPrefs(): Row {
  return {
    enabled: true, task_due: true, lead_minutes: 5, water: true, pending_nudge: true,
    nudge_times: ['13:00', '18:00'], quiet_start: '22:30', quiet_end: '04:30',
  };
}

/* ---------- ids and conversion ---------- */
export function hashId(key: string): number {
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h + key.charCodeAt(i)) | 0;
  return (Math.abs(h) % 2147480000) + 1;
}

/* ---------- emoji so each reminder shows what it is for ---------- */
const CAT_EMOJI: Record<string, string> = {
  Health: '💪', Startup: '🚀', Career: '💼', Education: '🎓', Learning: '📚',
  Personal: '🏡', Spiritual: '🙏', Mental: '🧠', Water: '💧', Other: '🔔',
};
const WORD_EMOJI: [RegExp, string][] = [
  [/\b(dinner|lunch|breakfast|meal|eat|food|snack)\b/i, '🍽️'],
  [/\b(gym|workout|exercise|lift|run|jog|walk|yoga|stretch|pushup|cardio)\b/i, '🏋️'],
  [/\b(sleep|bed|nap|rest)\b/i, '😴'],
  [/\b(wake|morning|sunrise)\b/i, '🌅'],
  [/\b(pray|prayer|namaz|meditat|temple|gita|mantra)\w*/i, '🙏'],
  [/\b(read|book|study|revise|notes|class|lecture|exam|homework|assignment)\b/i, '📖'],
  [/\b(code|coding|dev|build|deploy|bug|app|website|project)\b/i, '💻'],
  [/\b(meeting|call|interview|client|sync)\b/i, '📞'],
  [/\b(shower|bath|brush|groom|skincare)\b/i, '🚿'],
  [/\b(family|friends|mom|dad|home)\b/i, '👨‍👩‍👧'],
  [/\b(journal|plan|review|reflect)\b/i, '📝'],
  [/\b(money|invest|budget|trade|finance|income)\b/i, '💰'],
  [/\b(clean|laundry|chores?|tidy)\b/i, '🧹'],
  [/\b(music|guitar|piano|sing)\b/i, '🎵'],
];
function emojiFor(kind: string, cat: string, label: string): string {
  if (kind === 'water') return '💧';
  if (kind === 'nudge') return '🎯';
  for (const [re, e] of WORD_EMOJI) if (re.test(label)) return e;
  return CAT_EMOJI[cat] || '🔔';
}
/** "Now, 09:30 PM · Personal · 30m" -> expanded view as bullet points. */
function bullets(body: string): string {
  const parts = String(body || '').split(' · ').map((x) => x.trim()).filter(Boolean);
  return parts.length > 1 ? parts.map((x) => '• ' + x).join('\n') : String(body || '');
}
const withEmoji = (kind: string, cat: string, title: string) => emojiFor(kind, cat, title) + ' ' + title;

function channelFor(kind: string): string {
  return kind === 'water' ? 'water' : kind === 'nudge' ? 'nudges' : 'tasks';
}

function deepLink(itemId: string, dateKey: string): string {
  return './?open=task:' + encodeURIComponent(itemId) + '&d=' + dateKey;
}

function toItem(r: Row): Item {
  const id = hashId(r.local_date + '|' + r.kind + '|' + r.item_id);
  const actionable = r.kind === 'task_due' || r.kind === 'task_lead' || r.kind === 'water';
  const item: Item = {
    id,
    title: withEmoji(r.kind, r.cat, r.title),
    body: r.body,
    largeBody: bullets(r.body),
    schedule: { at: new Date(r.fire_at), allowWhileIdle: true },
    channelId: channelFor(r.kind),
    smallIcon: 'ic_stat_daywin',
    largeIcon: 'ic_large_daywin',
    iconColor: (CC as any)[r.cat] || '#6C5CE7',
    autoCancel: true,
    extra: { kind: r.kind, itemId: r.item_id, dateKey: r.local_date, url: deepLink(r.item_id, r.local_date) },
  };
  if (actionable) item.actionTypeId = r.kind === 'water' ? 'WATER' : 'TASK';
  return item;
}

/* ---------- snoozes survive a resync ---------- */
interface Snooze { id: number; at: number; title: string; body: string; kind: string; itemId: string; dateKey: string; cat: string }

function readSnoozes(): Snooze[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SNOOZE_KEY) || '[]');
    const now = Date.now();
    return Array.isArray(raw) ? raw.filter((s: Snooze) => s && s.at > now && !isDone(s.itemId, s.dateKey)) : [];
  } catch { return []; }
}
function writeSnoozes(list: Snooze[]) {
  try { localStorage.setItem(SNOOZE_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

function snoozeItem(s: Snooze): Item {
  return {
    id: s.id,
    title: withEmoji(s.kind, s.cat, s.title),
    body: s.body,
    largeBody: bullets(s.body),
    schedule: { at: new Date(s.at), allowWhileIdle: true },
    channelId: channelFor(s.kind),
    smallIcon: 'ic_stat_daywin',
    largeIcon: 'ic_large_daywin',
    iconColor: (CC as any)[s.cat] || '#6C5CE7',
    autoCancel: true,
    actionTypeId: s.kind === 'water' ? 'WATER' : 'TASK',
    extra: { kind: s.kind, itemId: s.itemId, dateKey: s.dateKey, url: deepLink(s.itemId, s.dateKey), snoozed: true },
  };
}

/** Title/body for an item that is only known by id (used by in-app and notification snoozes). */
function describe(itemId: string, kind: string, dateKey: string): { title: string; body: string; cat: string } | null {
  if (kind === 'water') {
    const w = waterFor(dateKey).filter((x: any) => x.id === itemId)[0];
    return w ? { title: 'Drink water', body: 'Time for a glass of water', cat: 'Water' } : null;
  }
  const t = tasksFor(dateKey).filter((x: any) => x.id === itemId)[0];
  if (!t) return null;
  const meta = [t.cat, t.dur].filter(Boolean).join(' · ');
  return { title: String(t.label).slice(0, 40), body: ['Now, ' + t.time, meta].filter(Boolean).join(' · '), cat: t.cat || 'Other' };
}

export async function snoozeItemById(itemId: string, kind: string, dateKey: string, minutes = 10): Promise<void> {
  try {
    const d = describe(itemId, kind, dateKey);
    if (!d || isDone(itemId, dateKey)) return;
    const at = Date.now() + Math.max(1, minutes) * 60000;
    const list = readSnoozes().filter((s) => !(s.itemId === itemId && s.dateKey === dateKey && s.kind === kind));
    const s: Snooze = { id: hashId('snooze|' + dateKey + '|' + kind + '|' + itemId), at, title: d.title, body: d.body, kind, itemId, dateKey, cat: d.cat };
    list.push(s);
    writeSnoozes(list);
    const L = (await lnMod()).LocalNotifications;
    await L.schedule({ notifications: [snoozeItem(s)] });
  } catch (e) {
    console.warn('DayWin snooze failed:', e);
  }
}

/* ---------- focus timer alarm: survives syncs because runSync leaves this id alone ---------- */
const TIMER_ID = hashId('focus-timer');
export async function scheduleTimerEnd(atMs: number, minutes: number): Promise<void> {
  try {
    const L = (await lnMod()).LocalNotifications;
    if ((await L.checkPermissions()).display !== 'granted') return;
    await ensureChannels();
    await L.schedule({ notifications: [{
      id: TIMER_ID, title: '⏱️ Focus session done', body: minutes + ' minutes complete. Nice work.',
      schedule: { at: new Date(atMs), allowWhileIdle: true }, channelId: 'tasks', smallIcon: 'ic_stat_daywin', largeIcon: 'ic_large_daywin',
      iconColor: '#6C5CE7', autoCancel: true, extra: { kind: 'timer', itemId: '', dateKey: TK },
    } as any] });
  } catch { /* ignore */ }
}
export async function cancelTimerEnd(): Promise<void> {
  try { await (await lnMod()).LocalNotifications.cancel({ notifications: [{ id: TIMER_ID }] }); } catch { /* ignore */ }
}

/* ---------- check-ins and money reminders (native only) ---------- */
const MONEY_TIMES: [string, string][] = [['09:00', 'Morning'], ['14:00', 'Afternoon'], ['21:00', 'Night']];
const isChecked = (id: string, k: string) => !!((S.checks || {})[k] && (S.checks[k] as any)[id]);

function at(dateKey: string, hhmm: string): number {
  const p = dateKey.split('-').map(Number), h = hhmm.split(':').map(Number);
  return new Date(p[0], p[1] - 1, p[2], h[0], h[1], 0, 0).getTime();
}

/** "Did you finish it?" shortly after each task's window ends. Unanswered stays NOT done: reality, never auto-done. */
function checkinItems(nowMs: number): Item[] {
  if (S.settings.checkins === false) return [];
  const out: Item[] = [];
  const today = dk(new Date(nowMs));
  for (let i = 0; i < 3; i++) {
    const k = dk(addDays(parse(today), i));
    for (const t of tasksFor(k)) {
      if (t.cat === 'Water' || tmin(t.time) === 9999) continue;
      if (isDone(t.id, k) || isChecked(t.id, k) || isLocked(k, t)) continue;
      const wait = windowMin(t);   // end of the task window: its duration, between 30 minutes and 3 hours
      const fire = at(k, to24(t.time)) + wait * 60000;
      if (fire <= nowMs + 5000) continue;
      const label = String(t.label).slice(0, 40);
      const meta = [t.cat, t.dur].filter(Boolean).join(' · ');
      out.push({
        id: hashId('check|' + k + '|' + t.id),
        title: '✅ Did you finish: ' + label + '?',
        body: ['Started ' + t.time, meta].filter(Boolean).join(' · '),
        largeBody: bullets(['Started ' + t.time, meta, 'Tap Done or Not done'].filter(Boolean).join(' · ')),
        schedule: { at: new Date(fire), allowWhileIdle: true },
        channelId: 'tasks', smallIcon: 'ic_stat_daywin', largeIcon: 'ic_large_daywin',
        iconColor: (CC as any)[t.cat] || '#6C5CE7', autoCancel: true, actionTypeId: 'CHECK',
        extra: { kind: 'task_check', itemId: t.id, dateKey: k, url: deepLink(t.id, k) },
      });
    }
  }
  return out;
}

/** Three nudges a day to log the money balance. Today's remaining ones vanish once today's balance is logged. */
function moneyItems(nowMs: number): Item[] {
  if (S.settings.moneyRem === false) return [];
  const out: Item[] = [];
  const today = dk(new Date(nowMs));
  for (let i = 0; i < 7; i++) {
    const k = dk(addDays(parse(today), i));
    if (S.money && S.money[k]) continue;
    for (const [hhmm, part] of MONEY_TIMES) {
      const fire = at(k, hhmm);
      if (fire <= nowMs + 5000) continue;
      out.push({
        id: hashId('money|' + k + '|' + hhmm),
        title: '💰 Add your balance',
        body: part + ' check · takes 10 seconds',
        largeBody: bullets(part + ' check · Add today\'s balance · Keep your streak going'),
        schedule: { at: new Date(fire), allowWhileIdle: true },
        channelId: 'nudges', smallIcon: 'ic_stat_daywin', largeIcon: 'ic_large_daywin',
        iconColor: '#0F9D58', autoCancel: true,
        extra: { kind: 'money', itemId: 'money', dateKey: k, url: './?open=money' },
      });
    }
  }
  return out;
}

/* ---------- build the full schedule ---------- */
export function buildItems(nowMs = Date.now()): Item[] {
  const today = dk(new Date(nowMs));
  const { rows } = planForWindow('local', localPrefs(), today, nowMs, new Map(), MAX_SCHEDULED);
  // The web planner leaves "done" to the server (task_done). On the phone we drop finished tasks and water here.
  const live = rows.filter((r) => !((r.kind === 'task_due' || r.kind === 'task_lead' || r.kind === 'water') && isDone(r.item_id, r.local_date)));
  const items = live.map(toItem);   // already time-ordered and capped by the planner
  const used = new Set<number>();
  for (const it of items) {          // resolve (very unlikely) id collisions deterministically
    while (used.has(it.id)) it.id = (it.id % 2147480000) + 1;
    used.add(it.id);
  }
  for (const x of checkinItems(nowMs).concat(moneyItems(nowMs))) {
    while (used.has(x.id)) x.id = (x.id % 2147480000) + 1;
    used.add(x.id); items.push(x);
  }
  for (const s of readSnoozes()) if (!used.has(s.id)) items.push(snoozeItem(s));
  return items;
}

function signature(items: Item[]): string {
  let h = 0;
  const s = items.map((i) => i.id + '@' + new Date(i.schedule.at).getTime() + ':' + i.title + ':' + i.body + ':' + i.iconColor).join('|');
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return items.length + ':' + h;
}

/* ---------- permission handling ---------- */
export interface NativePerm { notifications: 'granted' | 'denied' | 'prompt'; exact: 'granted' | 'denied' | 'prompt' | 'unknown' }

export async function permissionState(): Promise<NativePerm> {
  const L = (await lnMod()).LocalNotifications;
  let notifications: NativePerm['notifications'] = 'prompt';
  let exact: NativePerm['exact'] = 'unknown';
  try { const d = (await L.checkPermissions()).display as string; notifications = d === 'granted' ? 'granted' : d === 'denied' ? 'denied' : 'prompt'; } catch { /* ignore */ }
  try { exact = ((await L.checkExactNotificationSetting()).exact_alarm as any) || 'unknown'; } catch { /* ignore */ }
  return { notifications, exact };
}

export async function enableNative(): Promise<{ ok: boolean; reason?: string; exactMissing?: boolean }> {
  try {
    const L = (await lnMod()).LocalNotifications;
    let p = await L.checkPermissions();
    if (p.display === 'prompt' || (p.display as string) === 'prompt-with-rationale') p = await L.requestPermissions();
    if (p.display !== 'granted') {
      return { ok: false, reason: 'Notifications are blocked. Turn them on in Android Settings > Apps > DayWin > Notifications.' };
    }
    await ensureChannels();
    let exactMissing = false;
    try {
      const e = await L.checkExactNotificationSetting();
      exactMissing = e.exact_alarm !== 'granted';
    } catch { /* older Android: nothing to ask */ }
    await syncNative(true);
    return { ok: true, exactMissing };
  } catch (e) {
    console.warn('DayWin native enable failed:', e);
    return { ok: false, reason: 'Could not turn on notifications on this phone.' };
  }
}

export async function openExactAlarmSettings(): Promise<void> {
  try { await (await lnMod()).LocalNotifications.changeExactNotificationSetting(); } catch { /* ignore */ }
}

export async function disableNative(): Promise<void> {
  try {
    const L = (await lnMod()).LocalNotifications;
    const pending = await L.getPending();
    if (pending.notifications.length) await L.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    writeSnoozes([]);
    try { localStorage.removeItem(SIG_KEY); } catch { /* ignore */ }
  } catch (e) {
    console.warn('DayWin native disable failed:', e);
  }
}

/* ---------- channels and action buttons ---------- */
let channelsDone = false;
export async function ensureChannels(): Promise<void> {
  if (channelsDone) return;
  try {
    const L = (await lnMod()).LocalNotifications;
    await L.createChannel({ id: 'tasks', name: 'Task reminders', description: 'Reminders for your scheduled tasks', importance: 4, visibility: 1, vibration: true, lights: true, lightColor: '#B49DFF' });
    await L.createChannel({ id: 'water', name: 'Water reminders', description: 'Drink water reminders', importance: 3, visibility: 1, vibration: true });
    await L.createChannel({ id: 'nudges', name: 'Check-ins', description: 'Gentle check-ins about what is left today', importance: 3, visibility: 1, vibration: false });
    await L.registerActionTypes({
      types: [
        { id: 'TASK', actions: [{ id: 'done', title: 'Done' }, { id: 'snooze', title: 'Snooze 10 min' }] },
        { id: 'WATER', actions: [{ id: 'done', title: 'Drank it' }, { id: 'snooze', title: 'Snooze 10 min' }] },
        { id: 'CHECK', actions: [{ id: 'done', title: 'Yes, done' }, { id: 'missed', title: 'Not done' }] },
      ],
    });
    channelsDone = true;
  } catch (e) {
    console.warn('DayWin channels failed:', e);
  }
}

/* ---------- sync (serialized + debounced) ---------- */
let chain: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | null = null;

async function runSync(force: boolean): Promise<void> {
  try {
    const L = (await lnMod()).LocalNotifications;
    if (!S.settings.notif) return;
    const perm = await L.checkPermissions();
    try { (await import('./health')).trackHealth(perm.display === 'granted'); } catch { /* ignore */ }
    if (perm.display !== 'granted') return;
    await ensureChannels();
    const items = buildItems();
    // Alarms are exact or inexact depending on the "Alarms & reminders" switch AT SCHEDULE TIME. Fold it into the
    // signature so granting it later re-arms everything as exact (inexact alarms are delayed for minutes in Doze).
    let exact = 'na';
    try { exact = String((await L.checkExactNotificationSetting()).exact_alarm); } catch { /* older Android */ }
    const sig = signature(items) + '|' + exact;
    const pendingAll = await L.getPending();
    const pending = { notifications: pendingAll.notifications.filter((n) => n.id !== TIMER_ID) };   // keep a running focus timer alarm
    if (!force && sig === localStorage.getItem(SIG_KEY) && pending.notifications.length === items.length) return;
    // An alarm due within the next seconds must not be cancelled and re-added: by the time schedule() runs its time has
    // passed and Android would drop it. Leave those untouched.
    const soon = Date.now() + 30000;
    const keep = new Set<number>();
    for (const n of pending.notifications) {
      const at = (n as any).schedule?.at ? new Date((n as any).schedule.at).getTime() : NaN;
      if (!Number.isNaN(at) && at < soon) keep.add(n.id);
    }
    const drop = pending.notifications.filter((n) => !keep.has(n.id));
    if (drop.length) await L.cancel({ notifications: drop.map((n) => ({ id: n.id })) });
    const fresh = items.filter((i: Item) => !keep.has(i.id));
    if (fresh.length) await L.schedule({ notifications: fresh });
    try { localStorage.setItem(SIG_KEY, sig); } catch { /* ignore */ }
  } catch (e) {
    console.warn('DayWin native sync failed:', e);
  }
}

/** Serialized sync. `force` skips the "nothing changed" shortcut. */
export function syncNative(force = false): Promise<void> {
  chain = chain.then(() => runSync(force), () => runSync(force));
  return chain;
}

/** Debounced request, safe to call on every task change. */
export function requestSync(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; void syncNative(false); }, 500);
}

/* ---------- listeners (installed once, at boot) ---------- */
function openTask(itemId: string, dateKey: string) {
  try {
    if (ui.stage !== 'app') A.openws();
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(dateKey) && !Number.isNaN(parse(dateKey).getTime());
    A.openday({ v: valid ? dateKey : TK });
    ui.open = itemId;
    render();
  } catch (e) { console.warn('DayWin open task failed:', e); }
}

async function handleAction(actionId: string, extra: any) {
  if (rollDay()) render();   // the app may have been alive since yesterday
  const itemId = String(extra?.itemId || '');
  const dateKey = String(extra?.dateKey || TK);
  const kind = String(extra?.kind || 'task_due');
  if (actionId === 'done') {
    const task = kind === 'water' ? null : tasksFor(dateKey).filter((x: any) => x.id === itemId)[0];
    if (task && !isDone(itemId, dateKey) && isLocked(dateKey, task)) {
      toast('Too late: its time is over, so it stays missed.');   // strict mode refuses the tick; do not claim success
    } else {
      if (itemId && !isDone(itemId, dateKey) && dateKey <= TK) A.tog({ k: dateKey, id: itemId });
      toast(kind === 'water' ? 'Glass logged' : 'Marked done');
    }
    await minimize();
  } else if (actionId === 'missed') {
    if (itemId && !isDone(itemId, dateKey)) {
      S.checks = S.checks || {};
      (S.checks[dateKey] = S.checks[dateKey] || {})[itemId] = 'missed';
      commit();
    }
    toast('Marked not done. Honest log.');
    await minimize();
  } else if (actionId === 'snooze') {
    await snoozeItemById(itemId, kind, dateKey, 10);
    toast('Snoozed for 10 minutes');
    await minimize();
  } else if (kind === 'money') {
    try { if (ui.stage !== 'app') A.openws(); A.tab({ v: 'money' }); } catch { /* ignore */ }
  } else if (itemId) {
    openTask(itemId, dateKey);
  }
  requestSync();
}

async function minimize() {
  try { await new Promise((r) => setTimeout(r, 350)); await (await appMod()).App.minimizeApp(); } catch { /* ignore */ }
}

let listening = false;
export async function installNativeListeners(): Promise<void> {
  if (listening) return;
  listening = true;
  try {
    const L = (await lnMod()).LocalNotifications;
    await L.addListener('localNotificationActionPerformed', (ev: any) => {
      try { void handleAction(String(ev.actionId || 'tap'), ev.notification?.extra); } catch (e) { console.warn(e); }
    });
    // While DayWin is open the in-app card is the reminder; drop the system copy so it never doubles up.
    await L.addListener('localNotificationReceived', (n: any) => {
      try {
        if (document.visibilityState === 'visible') void L.removeDeliveredNotifications({ notifications: [{ id: n.id } as any] });
      } catch { /* ignore */ }
    });
    const A2 = (await appMod()).App;
    await A2.addListener('appStateChange', ({ isActive }: { isActive: boolean }) => { if (isActive) { if (rollDay()) render(); requestSync(); void import('./health').then((h) => h.healNotifications(false)).catch(() => { /* ignore */ }); } });
  } catch (e) {
    console.warn('DayWin native listeners failed:', e);
  }
}

/* ---------- health panel + test ---------- */
export async function pendingList(): Promise<{ id: number; title: string; at: string; kind: string }[]> {
  try {
    const L = (await lnMod()).LocalNotifications;
    const p = await L.getPending();
    return p.notifications
      .map((n: any) => ({ id: n.id, title: n.title || '', at: n.schedule?.at ? String(n.schedule.at) : '', kind: n.extra?.kind || '' }))
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  } catch { return []; }
}

export async function fireTest(seconds = 10): Promise<boolean> {
  try {
    const L = (await lnMod()).LocalNotifications;
    await ensureChannels();
    const p = await L.checkPermissions();
    if (p.display !== 'granted') return false;
    await L.schedule({
      notifications: [{
        id: hashId('test|' + Date.now()), title: '✅ DayWin test', body: 'If you can read this, reminders work.',
        schedule: { at: new Date(Date.now() + seconds * 1000), allowWhileIdle: true },
        channelId: 'tasks', smallIcon: 'ic_stat_daywin', largeIcon: 'ic_large_daywin', iconColor: '#6C5CE7',
        extra: { kind: 'test', itemId: '', dateKey: TK },
      } as any],
    });
    return true;
  } catch { return false; }
}
