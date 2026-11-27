#!/usr/bin/env node
/**
 * REAL planner test. Bundles the actual src/lib/notif/plan.ts (with core.ts and data.json) using esbuild
 * and runs it with a fixed clock, the real default schedule and the real default prefs.
 *   npm run check:plan
 */
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.TZ = 'Asia/Kolkata';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(root, 'scripts', '.tmp');
mkdirSync(tmp, { recursive: true });

// Minimal browser stubs so core.ts can load in node.
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const el = () => ({ setAttribute() {}, getAttribute() { return null; }, style: {}, classList: { add() {}, remove() {}, contains() { return false; } }, addEventListener() {}, appendChild() {}, querySelector() { return null; } });
globalThis.document = { documentElement: el(), body: el(), createElement: el, getElementById: () => null, addEventListener() {}, querySelector: () => null, hidden: false, visibilityState: 'visible' };
globalThis.window = globalThis;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
globalThis.addEventListener = () => {};

const entry = path.join(tmp, 'entry.ts');
writeFileSync(entry, "export * from '../../src/lib/notif/plan';\nexport { S, dk, tasksFor, waterFor } from '../../src/lib/core';\n");
const out = path.join(tmp, 'plan.bundle.mjs');
// UI-only modules are replaced by stubs: the planner never touches them.
const stubs = {
  characters: 'export const CHARS = [];',
  notifcard: 'export const showReminderCard = () => {}; export const setPendingCheck = () => {};',
  appicon: "export const appIconSvg = () => '';",
  toast: 'export const toast = () => {};',
};
const stubPlugin = { name: 'stubs', setup(b) {
  b.onLoad({ filter: /src[\\/]lib[\\/](characters|notifcard|appicon|toast)\.ts$/ }, (a) => ({ contents: stubs[path.basename(a.path, '.ts')], loader: 'ts' }));
} };
await build({ plugins: [stubPlugin], entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent', loader: { '.json': 'json', '.webp': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl' }, define: { 'import.meta.env': '{}' } });
const m = await import(pathToFileURL(out).href);

let failed = 0;
const ok = (cond, msg) => { console.log((cond ? '  PASS ' : '  FAIL ') + msg); if (!cond) failed++; };
const prefs = { enabled: true, task_due: true, lead_minutes: 0, water: true, pending_nudge: true, nudge_times: ['13:00', '18:00'], quiet_start: '22:30', quiet_end: '04:30' };
const istMin = (iso) => { const d = new Date(new Date(iso).getTime() + 5.5 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const inQuiet = (min) => min >= 22 * 60 + 30 || min < 4 * 60 + 30;
const parseT = (t) => { const x = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(t).trim()); if (!x) return null; let h = +x[1] % 12; if (/PM/i.test(x[3])) h += 12; return h * 60 + +x[2]; };

for (const [label, dateKey] of [['Weekday Mon 2026-11-30', '2026-11-30'], ['Sunday 2026-11-29', '2026-11-29']]) {
  console.log('\n== ' + label + ' (now = 06:00 IST the same day, 7-day window) ==');
  const nowMs = new Date(dateKey + 'T00:30:00+05:30').getTime();   // before any task so the full day is planned
  const { rows, counts } = m.planForWindow('u', prefs, dateKey, nowMs, new Map(), 400);
  console.log('  counts:', JSON.stringify(counts), 'rows:', rows.length);
  const day0 = rows.filter((r) => r.local_date === dateKey);
  const tasks = m.tasksFor(dateKey).filter((t) => parseT(t.time) != null && t.cat !== 'Water');
  const dueIds = new Set(day0.filter((r) => r.kind === 'task_due').map((r) => r.item_id));
  ok(tasks.every((t) => dueIds.has(t.id)), `every task with a time has a task_due reminder (${tasks.length} tasks, ${dueIds.size} reminders)`);
  const late = tasks.filter((t) => inQuiet(parseT(t.time)));
  ok(late.every((t) => dueIds.has(t.id)), `tasks inside quiet hours are kept (${late.length}: ${late.map((t) => t.time).join(', ')})`);
  ok(counts.task_lead === 0, 'no task_lead rows when lead_minutes = 0');
  const wq = rows.filter((r) => (r.kind === 'water' || r.kind === 'nudge') && inQuiet(istMin(r.fire_at)));
  ok(wq.length === 0, 'no water or nudge inside quiet hours');
  ok(day0.filter((r) => r.kind === 'nudge').length === 2, 'two nudges per day (13:00 and 18:00 unless shifted)');
  ok(day0.filter((r) => r.kind === 'water').length === m.waterFor(dateKey).length || day0.filter((r) => r.kind === 'water').length >= 8, `water reminders planned (${day0.filter((r) => r.kind === 'water').length} of ${m.waterFor(dateKey).length})`);
  const keys = rows.map((r) => r.local_date + '|' + r.item_id + '|' + r.kind);
  ok(new Set(keys).size === keys.length, 'no duplicate (date, item, kind)');
  ok(rows.length <= 400, 'within the 400 cap, rows = ' + rows.length);
  const sorted = rows.every((r, i) => i === 0 || new Date(rows[i - 1].fire_at) <= new Date(r.fire_at));
  ok(sorted, 'rows are time-ordered (cap only trims the far end)');
  const min = {};
  day0.filter((r) => r.kind !== 'task_due').forEach((r) => { const k = istMin(r.fire_at); min[k] = (min[k] || 0) + 1; });
  const taskMins = new Set(day0.filter((r) => r.kind === 'task_due').map((r) => istMin(r.fire_at)));
  ok(day0.filter((r) => r.kind !== 'task_due').every((r) => !taskMins.has(istMin(r.fire_at))), 'water/nudge never share a minute with a task');
  ok(Object.values(min).every((n) => n === 1), 'water/nudge never share a minute with each other');
}

console.log('\n== Cap behaviour ==');
{
  const nowMs = new Date('2026-11-30T00:30:00+05:30').getTime();
  const { rows } = m.planForWindow('u', prefs, '2026-11-30', nowMs, new Map(), 250);
  const last = rows[rows.length - 1];
  ok(rows.length === 250, 'cap 250 trims to 250');
  ok(rows.some((r) => r.kind === 'nudge'), 'nudges survive the cap (old kind-first sort dropped them all)');
  ok(rows.filter((r) => r.local_date === '2026-11-30').length > 30, 'first day is complete');
  console.log('  last kept reminder:', last.local_date, last.kind);
}

rmSync(tmp, { recursive: true, force: true });
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll planner checks passed');
process.exit(failed ? 1 : 0);
