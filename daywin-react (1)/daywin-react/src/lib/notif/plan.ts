/**
 * Pure planning logic for reminders (phase N3 accuracy fix).
 *
 * This module contains only pure functions that compute reminder rows from local state.
 * It is imported by reminders.ts to keep the actual sync logic there, and can be reused
 * by other code (e.g., validation scripts) without any I/O.
 */
import { TK, tasksFor, waterFor, isDone, tmin, to24, dk, addDays } from '../core';

export type Row = Record<string, any>;

/** Minutes since midnight for 'HH:MM', or -1 when unparseable. */
export function minutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : -1;
}

export function hhmm(total: number): string {
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

/** The instant of `hhmm` on `dateKey`, read in this device's timezone. */
export function atLocal(dateKey: string, time: string): Date | null {
  if (minutes(time) < 0) return null;
  const p = dateKey.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], Math.floor(minutes(time) / 60), minutes(time) % 60, 0, 0);
}

/** `quiet_start..quiet_end` may wrap midnight ("22:30" → "04:30"). */
export function inQuiet(time: string, quietStart: string, quietEnd: string): boolean {
  const t = minutes(time), s = minutes(quietStart), e = minutes(quietEnd);
  if (t < 0 || s < 0 || e < 0 || s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

/** Clip text to max length, with ellipsis. */
export function clip(text: string, max: number): string {
  const value = String(text == null ? '' : text).trim();
  if (value.length <= max) return value;
  return value.slice(0, max - 1).replace(/\s+\S*$/, '').trim() + '\u2026';
}

/**
 * Build reminder rows for a single date.
 *
 * Parameters:
 * - userId: user ID
 * - prefs: notif_prefs row
 * - dateKey: local date to plan (YYYY-MM-DD)
 * - nowMs: current timestamp in ms
 * - covered: Set to mark which (item_id, kind) pairs are in the plan (for pruning)
 * - existingRows: Current reminders for this date/user (for re-fire detection)
 *
 * Returns: array of reminder rows to upsert
 */
export function planForDate(
  userId: string,
  prefs: Row,
  dateKey: string,
  nowMs: number,
  covered?: Set<string>,
  existingRows?: Row[]
): Row[] {
  const rows: Row[] = [];
  const quietStart = prefs.quiet_start, quietEnd = prefs.quiet_end;
  const quietStartMin = minutes(quietStart);
  const quietEndMin = minutes(quietEnd);

  // Build a map of existing fire_at times (as Date objects) for re-fire detection
  const existingMap = new Map<string, { fireAt: number; sentAt: string | null }>();
  if (existingRows) {
    for (const r of existingRows) {
      existingMap.set(r.item_id + '\u0000' + r.kind, {
        fireAt: Date.parse(r.fire_at),
        sentAt: r.sent_at,
      });
    }
  }

  // Track occupied minutes for anti pile-up
  const occupiedMinutes = new Set<number>();

  const add = (
    itemId: string,
    kind: string,
    time: string,
    title: string,
    body: string,
    cat: string | null,
    force: boolean = false
  ) => {
    if (covered) covered.add(itemId + '\u0000' + kind);
    if (minutes(time) < 0) return;

    // Quiet hours: task_due and task_lead are NEVER dropped, only water/nudge
    if (!force && inQuiet(time, quietStart, quietEnd)) {
      if (kind === 'task_due' || kind === 'task_lead') {
        // Never drop tasks for quiet hours
      } else {
        return; // Drop water/nudge in quiet hours
      }
    }

    const at = atLocal(dateKey, time);
    if (!at || at.getTime() < nowMs) return;

    let finalTime = time;
    let finalAt = at;

    // Anti pile-up: if water/nudge lands same minute as task, move it later by 7 min
    if (kind === 'water' || kind === 'nudge') {
      const timeMin = minutes(time);
      if (occupiedMinutes.has(timeMin)) {
        // Try to move by 7 minutes, avoid quiet hours
        let shift = 7;
        let newMin = timeMin + shift;
        let attempts = 0;
        while (
          attempts < 20 &&
          (occupiedMinutes.has(newMin) ||
           (inQuiet(hhmm(newMin), quietStart, quietEnd) && (kind === 'water' || kind === 'nudge')))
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
          // Could not find a slot, drop this water/nudge
          return;
        }
      }
    }

    // Mark this minute as occupied
    occupiedMinutes.add(minutes(finalTime));

    // Re-fire detection: if fire_at changed and is in future, clear sent_at/snoozed_to
    const key = itemId + '\u0000' + kind;
    const existing = existingMap.get(key);
    const newFireAtMs = finalAt.getTime();

    const row: Row = {
      user_id: userId,
      local_date: dateKey,
      item_id: itemId,
      kind: kind,
      fire_at: finalAt.toISOString(),
      title: title,
      body: body,
      cat: cat || null,
    };

    // Only clear sent_at/snoozed_to if the fire_at actually changed AND new time is in future
    // AND the existing row was not already sent (or we're re-arming a changed time)
    if (existing && existing.fireAt !== newFireAtMs && newFireAtMs > nowMs) {
      row.sent_at = null;
      row.snoozed_to = null;
    }

    rows.push(row);
  };

  const tasks = tasksFor(dateKey);
  const pending = tasks.filter((t: any) => !isDone(t.id, dateKey));
  // Static nudge body - server overrides with live counts
  const nudgeBody = 'Open DayWin to see what is left today.';

  if (prefs.task_due) {
    const lead = Number(prefs.lead_minutes) || 0;
    tasks.forEach((t: any) => {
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
    glasses.forEach((w: any, i: number) => {
      if (tmin(w.time) === 9999) return;
      add(w.id, 'water', to24(w.time), 'Drink water', clip('Glass ' + (i + 1) + ' of ' + glasses.length + ' · ' + w.time, 90), w.cat || 'Water');
    });
  }

  if (prefs.pending_nudge && pending.length) {
    const times = Array.isArray(prefs.nudge_times) ? prefs.nudge_times : [];
    times.forEach((t: string) => add('nudge-' + t, 'nudge', t, 'Still on track?', nudgeBody, null));
  }

  return rows;
}

/**
 * Plan reminders for a 7-day window (today + next 6 days).
 *
 * Returns: object with all rows (capped at maxRows, default 250, earliest first), counts per kind, and covered set
 */
export function planForWindow(
  userId: string,
  prefs: Row,
  dateKey: string,
  nowMs: number,
  existingRowsByDate: Map<string, Row[]>,
  maxRows = 250
): { rows: Row[]; counts: Record<string, number>; covered: Set<string> } {
  const allRows: Row[] = [];
  const covered = new Set<string>();
  const counts: Record<string, number> = { task_due: 0, task_lead: 0, water: 0, nudge: 0 };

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

  // Cap by TIME (earliest first) so only the far end of the window is dropped. The old cap sorted by kind
  // first, which threw away every nudge and the later water reminders once a 7-day plan exceeded the cap.
  const kindOrder: Record<string, number> = { task_due: 0, task_lead: 1, nudge: 2, water: 3 };
  allRows.sort((a, b) => {
    const dt = new Date(a.fire_at).getTime() - new Date(b.fire_at).getTime();
    if (dt !== 0) return dt;
    return (kindOrder[a.kind] ?? 99) - (kindOrder[b.kind] ?? 99);
  });

  return {
    rows: allRows.slice(0, maxRows),
    counts,
    covered,
  };
}

function parse(k: string): Date {
  const a = k.split('-').map(Number);
  return new Date(a[0], a[1] - 1, a[2]);
}
