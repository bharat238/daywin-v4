/**
 * "Reality check": honest strengths and weaknesses, computed ONLY from what the user actually ticked.
 * A task counts as missed when its day (or its time window today) is over and it was never marked done.
 * Nothing is ever auto-marked done: the data must show reality.
 */
import { S, TK, TODAY, CATS, tasksFor, isDone, dk, addDays, tmin, parse, moneyStats } from './core';

export interface Bucket { n: number; d: number; p: number }
export interface Reality {
  days: number;
  total: Bucket;
  prev: Bucket;                         // the same-length window before this one, for the trend
  cats: { name: string; n: number; d: number; p: number }[];
  skipped: { label: string; cat: string; n: number; d: number; miss: number }[];   // most missed repeating tasks
  parts: { name: string; n: number; d: number; p: number }[];                       // time of day
  weekdays: { name: string; n: number; d: number; p: number }[];
  saidNo: number;                       // taps on "Not done" in a check-in notification
  moneyDays: number;                    // days in the window with a balance logged
  strong: string[];
  weak: string[];
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PARTS: [string, number, number][] = [['Morning', 0, 12 * 60], ['Afternoon', 12 * 60, 17 * 60], ['Evening', 17 * 60, 21 * 60], ['Night', 21 * 60, 24 * 60]];
const pc = (d: number, n: number) => (n ? Math.round((d / n) * 100) : 0);

/** Parse "30m", "2m", "3.5hr", "105m" to minutes (0 when unknown). */
export function durMin(dur: any): number {
  const m = /^\s*([\d.]+)\s*(hr|h|m|min)?/i.exec(String(dur || ''));
  if (!m) return 0;
  const v = parseFloat(m[1]);
  return /^h/i.test(m[2] || '') ? Math.round(v * 60) : Math.round(v);
}

export const GRACE_MIN = 30;

/** Minutes a task is expected to take: its duration, at least 30 and at most 3 hours. */
export function windowMin(t: any): number {
  return Math.min(180, Math.max(30, durMin(t && t.dur)));
}

/** Strict mode: once a task's window plus a short grace has passed untouched, it is locked as MISSED. On by default. */
export const strictOn = (): boolean => S.settings.strict !== false;

/** Epoch ms when this task locks (start + duration + grace), or null for tasks with no real time (water, untimed). */
export function lockAtMs(k: string, t: any): number | null {
  if (!t || t.cat === 'Water') return null;
  const m = tmin(t.time);
  if (m === 9999) return null;
  const d = parse(k);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m + windowMin(t) + GRACE_MIN, 0, 0).getTime();
}

/** Locked = strict mode on, window over, and never ticked. Locked tasks count as missed and cannot be ticked. */
export function isLocked(k: string, t: any): boolean {
  if (!strictOn() || isDone(t.id, k)) return false;
  const at = lockAtMs(k, t);
  return at !== null && Date.now() >= at;
}

/** Has this task's window already ended, so a missing tick means "missed"? */
function settled(k: string, t: any, nowMs: number): boolean {
  if (k < TK) return true;
  if (k > TK) return false;
  const at = lockAtMs(k, t);
  return at !== null && at <= nowMs;
}

function window(from: number, to: number, nowMs: number) {
  const tot: Bucket = { n: 0, d: 0, p: 0 };
  const cat: Record<string, Bucket> = {}, part: Record<string, Bucket> = {}, wd: Record<string, Bucket> = {}, byLabel: Record<string, { label: string; cat: string; n: number; d: number }> = {};
  const add = (o: Record<string, Bucket>, key: string, done: boolean) => { const b = o[key] || (o[key] = { n: 0, d: 0, p: 0 }); b.n++; if (done) b.d++; };
  const first = Object.keys(S.done || {}).sort()[0] || '9999-99-99';   // never judge days before the user started ticking
  for (let i = from; i < to; i++) {
    const day = addDays(TODAY, -i), k = dk(day);
    if (k < first) continue;
    for (const t of tasksFor(k)) {
      if (t.cat === 'Water' || !settled(k, t, nowMs)) continue;
      const done = isDone(t.id, k), m = tmin(t.time);
      tot.n++; if (done) tot.d++;
      add(cat, t.cat || 'Other', done);
      const p = PARTS.find((x) => m >= x[1] && m < x[2]);
      if (p) add(part, p[0], done);
      add(wd, DOW[day.getDay()], done);
      const key = String(t.label).trim().toLowerCase();
      const e = byLabel[key] || (byLabel[key] = { label: String(t.label).trim(), cat: t.cat || 'Other', n: 0, d: 0 });
      e.n++; if (done) e.d++;
    }
  }
  tot.p = pc(tot.d, tot.n);
  return { tot, cat, part, wd, byLabel };
}

export function reality(days = 30): Reality {
  const nowMs = Date.now();
  const cur = window(0, days, nowMs), prev = window(days, days * 2, nowMs);
  const fin = (o: Record<string, Bucket>, names: string[]) => names.filter((x) => o[x]).map((x) => ({ name: x, n: o[x].n, d: o[x].d, p: pc(o[x].d, o[x].n) }));
  const cats = fin(cur.cat, CATS.concat(['Other'])).sort((a, b) => b.p - a.p);
  const parts = fin(cur.part, PARTS.map((x) => x[0]));
  const weekdays = fin(cur.wd, DOW);
  const skipped = Object.keys(cur.byLabel).map((k) => cur.byLabel[k]).filter((e) => e.n >= 3)
    .map((e) => ({ ...e, miss: e.n - e.d })).filter((e) => e.miss >= 2 && e.d / e.n < 0.6)
    .sort((a, b) => b.miss - a.miss).slice(0, 5);

  let saidNo = 0;
  for (let i = 0; i < days; i++) { const c = (S.checks || {})[dk(addDays(TODAY, -i))]; if (c) saidNo += Object.keys(c).filter((id) => c[id] === 'missed').length; }
  let moneyDays = 0;
  for (let i = 0; i < days; i++) if (S.money && S.money[dk(addDays(TODAY, -i))]) moneyDays++;

  const strong: string[] = [], weak: string[] = [];
  const solid = cats.filter((c) => c.n >= 5);
  if (solid.length) {
    const best = solid[0], worst = solid[solid.length - 1];
    if (best.p >= 60) strong.push(`${best.name} is your strongest area: ${best.p}% done (${best.d} of ${best.n}).`);
    if (worst !== best && worst.p < 60) weak.push(`${worst.name} is slipping: only ${worst.p}% done (${worst.d} of ${worst.n}).`);
  }
  const pts = parts.filter((p) => p.n >= 5).sort((a, b) => b.p - a.p);
  if (pts.length > 1) {
    if (pts[0].p >= 60) strong.push(`You finish most in the ${pts[0].name.toLowerCase()}: ${pts[0].p}%.`);
    const last = pts[pts.length - 1];
    if (last.p < 60 && last.p < pts[0].p - 10) weak.push(`${last.name} tasks get dropped most: ${last.p}% done.`);
  }
  const wds = weekdays.filter((w) => w.n >= 4).sort((a, b) => b.p - a.p);
  if (wds.length > 2) {
    if (wds[0].p >= 60) strong.push(`${wds[0].name} is your best day: ${wds[0].p}%.`);
    const l = wds[wds.length - 1];
    if (l.p < 60 && l.p < wds[0].p - 10) weak.push(`${l.name} is your weakest day: ${l.p}%.`);
  }
  if (prev.tot.n >= 10 && cur.tot.n >= 10) {
    const diff = cur.tot.p - prev.tot.p;
    if (diff >= 5) strong.push(`Up ${diff} points on the previous ${days} days (${prev.tot.p}% to ${cur.tot.p}%).`);
    else if (diff <= -5) weak.push(`Down ${Math.abs(diff)} points on the previous ${days} days (${prev.tot.p}% to ${cur.tot.p}%).`);
  }
  if (skipped[0]) weak.push(`You skip "${skipped[0].label}" a lot: missed ${skipped[0].miss} of ${skipped[0].n} times.`);
  if (S.money && Object.keys(S.money).length) {
    const mo: any = moneyStats(), pcMoney = pc(moneyDays, days);
    if (mo.streak >= 5) strong.push(`You have logged your balance ${mo.streak} days in a row.`);
    else if (pcMoney < 50) weak.push(`Balance logged on only ${moneyDays} of the last ${days} days.`);
  }

  return { days, total: cur.tot, prev: prev.tot, cats, skipped, parts, weekdays, saidNo, moneyDays, strong, weak };
}
