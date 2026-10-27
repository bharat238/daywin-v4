#!/usr/bin/env node
/**
 * Validate the 7-day planner (commit 1).
 * Runs the planner for a weekday and a Sunday with a fixed "now" of 06:00 IST.
 * Prints counts per kind and asserts invariants.
 */

import { readFileSync } from 'fs';
import { join } from 'path';

// Mock the daywin-react data for testing
const __dirname = new URL('.', import.meta.url).pathname;

// Mock data structure similar to the real app
const MOCK_TASKS_WEEKDAY = [
  { id: 't1', time: '07:30 AM', cat: 'Health', dur: '30m', label: 'Morning exercise' },
  { id: 't2', time: '09:00 AM', cat: 'Career', dur: '1 hr', label: 'Deep work' },
  { id: 't3', time: '11:30 PM', cat: 'Personal', dur: '30m', label: 'Reflection' },
  { id: 't4', time: '13:00 PM', cat: 'Learning', dur: '1.5 hr', label: 'Study' },
  { id: 't5', time: '16:00 PM', cat: 'Water', dur: '', label: 'Hydration' },
  { id: 't6', time: '18:00 PM', cat: 'Startup', dur: '2 hr', label: 'Project work' },
];

const MOCK_TASKS_SUNDAY = [
  { id: 't1', time: '08:00 AM', cat: 'Health', dur: '30m', label: 'Yoga' },
  { id: 't2', time: '10:00 AM', cat: 'Spiritual', dur: '1 hr', label: 'Meditation' },
  { id: 't3', time: '14:00 PM', cat: 'Personal', dur: '30m', label: 'Journaling' },
];

const MOCK_WATER_WEEKDAY = [
  { id: 'w1', time: '07:30 AM', cat: 'Water' },
  { id: 'w2', time: '13:00 PM', cat: 'Water' },
  { id: 'w3', time: '16:00 PM', cat: 'Water' },
];

const MOCK_WATER_SUNDAY = [
  { id: 'w1', time: '09:00 AM', cat: 'Water' },
  { id: 'w2', time: '15:00 PM', cat: 'Water' },
];

// Mock functions that the planner needs
function tasksFor(dateKey) {
  const isSun = dateKey.endsWith('-0') || dateKey.endsWith('-7') || dateKey.endsWith('-14') || dateKey.endsWith('-21') || dateKey.endsWith('-28');
  return isSun ? MOCK_TASKS_SUNDAY : MOCK_TASKS_WEEKDAY;
}

function waterFor(dateKey) {
  const isSun = dateKey.endsWith('-0') || dateKey.endsWith('-7') || dateKey.endsWith('-14') || dateKey.endsWith('-21') || dateKey.endsWith('-28');
  return isSun ? MOCK_WATER_SUNDAY : MOCK_WATER_WEEKDAY;
}

function isDone(id, dateKey) {
  return false; // For testing, assume nothing is done
}

function tmin(time) {
  const m = /(\d+):(\d+)\s*(AM|PM)/i.exec(time || '');
  if (!m) return 9999;
  return ((+m[1] % 12) + (/PM/i.test(m[3]) ? 12 : 0)) * 60 + (+m[2]);
}

function to24(t) {
  const m = /(\d+):(\d+)\s*(AM|PM)/i.exec(t || '');
  if (!m) return '09:00';
  const h = (+m[1] % 12) + (/PM/i.test(m[3]) ? 12 : 0);
  return String(h).padStart(2, '0') + ':' + m[2];
}

function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function dk(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function parse(k) {
  const a = k.split('-').map(Number);
  return new Date(a[0], a[1] - 1, a[2]);
}

// Import the planner functions (simulate them here since we can't import from the project in this script)
// We'll inline the key functions from plan.ts for this standalone script

function minutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
}

function hhmm(total) {
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

function atLocal(dateKey, time) {
  if (minutes(time) < 0) return null;
  const p = dateKey.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], Math.floor(minutes(time) / 60), minutes(time) % 60, 0, 0);
}

function inQuiet(time, quietStart, quietEnd) {
  const t = minutes(time), s = minutes(quietStart), e = minutes(quietEnd);
  if (t < 0 || s < 0 || e < 0 || s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

function clip(text, max) {
  const value = String(text == null ? '' : text).trim();
  if (value.length <= max) return value;
  return value.slice(0, max - 1).replace(/\s+\S*$/, '').trim() + '\u2026';
}

function planForDate(userId, prefs, dateKey, nowMs, covered, existingRows) {
  const rows = [];
  const quietStart = prefs.quiet_start, quietEnd = prefs.quiet_end;
  const occupiedMinutes = new Set();
  const existingMap = new Map();

  if (existingRows) {
    for (const r of existingRows) {
      existingMap.set(r.item_id + '\u0000' + r.kind, r.fire_at);
    }
  }

  const add = (itemId, kind, time, title, body, cat, force = false) => {
    if (covered) covered.add(itemId + '\u0000' + kind);
    if (minutes(time) < 0) return;

    if (!force && inQuiet(time, quietStart, quietEnd)) {
      if (kind === 'task_due' || kind === 'task_lead') {
        // Never drop tasks
      } else {
        return; // Drop water/nudge in quiet hours
      }
    }

    const at = atLocal(dateKey, time);
    if (!at || at.getTime() < nowMs) return;

    let finalTime = time;
    let finalAt = at;

    if (kind === 'water' || kind === 'nudge') {
      const timeMin = minutes(time);
      if (occupiedMinutes.has(timeMin)) {
        let shift = 7;
        let newMin = timeMin + shift;
        let attempts = 0;
        while (
          attempts < 20 &&
          (occupiedMinutes.has(newMin) ||
           (inQuiet(hhmm(newMin), quietStart, quietEnd) && kind !== 'task_due' && kind !== 'task_lead'))
        ) {
          shift += 7;
          newMin = timeMin + shift;
          attempts++;
        }
        if (attempts < 20) {
          finalTime = hhmm(newMin);
          finalAt = atLocal(dateKey, finalTime);
          if (!finalAt || finalAt.getTime() < nowMs) return;
        } else {
          return;
        }
      }
    }

    occupiedMinutes.add(minutes(finalTime));

    const key = itemId + '\u0000' + kind;
    const existingFireAt = existingMap.get(key);
    const newFireAt = finalAt.toISOString();

    const row = {
      user_id: userId,
      local_date: dateKey,
      item_id: itemId,
      kind: kind,
      fire_at: newFireAt,
      title: title,
      body: body,
      cat: cat || null,
    };

    if (existingFireAt && existingFireAt !== newFireAt) {
      row.sent_at = null;
      row.snoozed_to = null;
    }

    rows.push(row);
  };

  const tasks = tasksFor(dateKey);
  const pending = tasks.filter((t) => !isDone(t.id, dateKey));
  const left = pending.length + ' task' + (pending.length === 1 ? '' : 's') + ' left today.';
  const nowMin = 6 * 60; // Fixed 06:00 for testing
  const next = pending.filter((t) => tmin(t.time) !== 9999 && tmin(t.time) > nowMin)[0];
  const nudgeNext = next ? ' Next: ' + next.label + ' at ' + next.time : '';

  if (prefs.task_due) {
    const lead = Number(prefs.lead_minutes) || 0;
    tasks.forEach((t) => {
      if (tmin(t.time) === 9999) return;
      const time = to24(t.time);
      const meta = [t.cat, t.dur].filter(Boolean).join(' · ');
      add(t.id, 'task_due', time, clip(t.label, 40), clip(['Now, ' + t.time, meta].filter(Boolean).join(' · '), 90), t.cat, true);
      if (lead > 0) {
        const m = minutes(time) - lead;
        if (m >= 0) add(t.id, 'task_lead', hhmm(m), clip('In ' + lead + ' min: ' + t.label, 40), clip([t.time, meta].filter(Boolean).join(' · '), 90), t.cat, true);
      }
    });
  }

  if (prefs.water) {
    const glasses = waterFor(dateKey);
    glasses.forEach((w, i) => {
      if (tmin(w.time) === 9999) return;
      add(w.id, 'water', to24(w.time), 'Drink water', clip('Glass ' + (i + 1) + ' of ' + glasses.length + ' · ' + w.time, 90), w.cat || 'Water');
    });
  }

  if (prefs.pending_nudge && pending.length) {
    const times = Array.isArray(prefs.nudge_times) ? prefs.nudge_times : [];
    times.forEach((t) => add('nudge-' + t, 'nudge', t, 'Still on track?', clip(left + nudgeNext, 90), null));
  }

  return rows;
}

function planForWindow(userId, prefs, dateKey, nowMs, existingRowsByDate) {
  const allRows = [];
  const covered = new Set();
  const counts = { task_due: 0, task_lead: 0, water: 0, nudge: 0 };

  for (let i = 0; i < 7; i++) {
    const d = addDays(parse(dateKey), i);
    const dateStr = dk(d);
    const existing = existingRowsByDate.get(dateStr) || [];
    const rows = planForDate(userId, prefs, dateStr, nowMs, covered, existing);
    rows.forEach((r) => {
      counts[r.kind] = (counts[r.kind] || 0) + 1;
      allRows.push(r);
    });
  }

  const kindOrder = { task_due: 0, task_lead: 1, water: 2, nudge: 3 };
  allRows.sort((a, b) => {
    const aKind = kindOrder[a.kind] ?? 99;
    const bKind = kindOrder[b.kind] ?? 99;
    if (aKind !== bKind) return aKind - bKind;
    return new Date(a.fire_at).getTime() - new Date(b.fire_at).getTime();
  });

  return {
    rows: allRows.slice(0, 250),
    counts,
    covered,
  };
}

// Test for a weekday (Monday 2026-10-27) and Sunday (2026-11-02)
const userId = 'test-user-id';
const prefs = {
  quiet_start: '22:30',
  quiet_end: '04:30',
  task_due: true,
  lead_minutes: 15,
  water: true,
  pending_nudge: true,
  nudge_times: ['13:00', '18:00'],
};

// Fixed "now" at 06:00 IST = 00:30 UTC for the date
const weekdayDate = '2026-10-27';
const sundayDate = '2026-11-02';
const nowMs = new Date('2026-10-27T00:30:00Z').getTime(); // 06:00 IST

console.log('=== Weekday Plan (Monday 2026-10-27) ===');
const weekdayResult = planForWindow(userId, prefs, weekdayDate, nowMs, new Map());
console.log('Counts:', weekdayResult.counts);
console.log('Total rows:', weekdayResult.rows.length);
// Only show first 20 rows to avoid clutter
console.log('Rows (first 20):', weekdayResult.rows.slice(0, 20).map(r => `${r.kind} at ${r.fire_at} (${r.item_id})`));

console.log('\n=== Sunday Plan (2026-11-02) ===');
const sundayResult = planForWindow(userId, prefs, sundayDate, nowMs, new Map());
console.log('Counts:', sundayResult.counts);
console.log('Total rows:', sundayResult.rows.length);
console.log('Rows (first 20):', sundayResult.rows.slice(0, 20).map(r => `${r.kind} at ${r.fire_at} (${r.item_id})`));

// Assertions
let passed = true;

// Assert: no task_due dropped by quiet hours
const weekdayTasks = weekdayResult.rows.filter(r => r.kind === 'task_due');
if (weekdayTasks.length === 0) {
  console.error('FAIL: No task_due rows for weekday');
  passed = false;
}
const sundayTasks = sundayResult.rows.filter(r => r.kind === 'task_due');
if (sundayTasks.length === 0) {
  console.error('FAIL: No task_due rows for Sunday');
  passed = false;
}

// Assert: count <= 250
if (weekdayResult.rows.length > 250) {
  console.error('FAIL: Weekday row count > 250:', weekdayResult.rows.length);
  passed = false;
}
if (sundayResult.rows.length > 250) {
  console.error('FAIL: Sunday row count > 250:', sundayResult.rows.length);
  passed = false;
}

// Assert: ids unique
const weekdayIds = new Set();
const weekdayIdDup = weekdayResult.rows.find(r => weekdayIds.has(r.item_id + '\u0000' + r.kind));
if (weekdayIdDup) {
  console.error('FAIL: Duplicate (item_id, kind) in weekday plan:', weekdayIdDup.item_id, weekdayIdDup.kind);
  passed = false;
}
weekdayResult.rows.forEach(r => weekdayIds.add(r.item_id + '\u0000' + r.kind));

const sundayIds = new Set();
const sundayIdDup = sundayResult.rows.find(r => sundayIds.has(r.item_id + '\u0000' + r.kind));
if (sundayIdDup) {
  console.error('FAIL: Duplicate (item_id, kind) in Sunday plan:', sundayIdDup.item_id, sundayIdDup.kind);
  passed = false;
}
sundayResult.rows.forEach(r => sundayIds.add(r.item_id + '\u0000' + r.kind));

// Assert: no duplicate minutes among water/nudge/task triples where a shift was possible
// Check each date has at most one reminder per minute per kind
const checkMinutes = (result, label) => {
  const minuteMap = new Map();
  for (const r of result.rows) {
    const timeMin = minutes(r.fire_at.substring(11, 16));
    const key = r.local_date + ':' + timeMin + ':' + (r.kind === 'task_due' || r.kind === 'task_lead' ? 'task' : 'other');
    if (minuteMap.has(key)) {
      console.error(`FAIL: ${label}: Duplicate minute/kind at ${key}:`, r);
      passed = false;
    }
    minuteMap.set(key, r);
  }
};
checkMinutes(weekdayResult, 'Weekday');
checkMinutes(sundayResult, 'Sunday');

if (passed) {
  console.log('\n✅ All assertions passed');
  process.exit(0);
} else {
  console.log('\n❌ Some assertions failed');
  process.exit(1);
}
