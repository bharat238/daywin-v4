/**
 * Notification health for the Android app.
 *
 * Why: Android can quietly switch permissions off (reinstall, "unused app" clean-up, OEM battery managers). When that
 * happens reminders stop and, with strict mode on, every task would lock as MISSED through no fault of the user.
 * So we (1) track the time span in which notifications were not working and exempt tasks that ended inside it from
 * the lock, and (2) shout about it with a banner instead of failing silently.
 */
import { S } from '../core';
import { commit } from '../store';
import { permissionState, openExactAlarmSettings, enableNative } from './scheduler';

export type Problem = 'blocked' | 'prompt' | 'exact' | 'battery' | null;
export interface Health { problem: Problem; notifications: string; exact: string; battery: boolean | null }

const chrome = (): any => (globalThis as any).Capacitor?.Plugins?.DayWinChrome;

export async function batteryUnrestricted(): Promise<boolean | null> {
  try { const c = chrome(); if (!c || !c.getBatteryStatus) return null; return !!(await c.getBatteryStatus()).unrestricted; } catch { return null; }
}

export async function checkHealth(): Promise<Health> {
  const p = await permissionState();
  const battery = await batteryUnrestricted();
  let problem: Problem = null;
  if (p.notifications === 'denied') problem = 'blocked';
  else if (p.notifications === 'prompt') problem = 'prompt';
  else if (p.exact === 'denied') problem = 'exact';
  else if (battery === false) problem = 'battery';
  return { problem, notifications: p.notifications, exact: p.exact, battery };
}

/** Record when reminders stopped / resumed working. Called on every sync (launch, resume, task change). */
export function trackHealth(notifGranted: boolean): void {
  if (!S.settings.notif) return;                       // the user turned reminders off themselves: no exemption
  const h = (S.health = S.health || { lastOk: 0, badFrom: null, gaps: [] });
  const now = Date.now();
  if (notifGranted) {
    if (h.badFrom != null) { h.gaps.push([h.badFrom, Math.max(now, h.badFrom)]); if (h.gaps.length > 60) h.gaps.shift(); h.badFrom = null; commit(); }
    h.lastOk = now;
  } else if (h.badFrom == null) {
    h.badFrom = h.lastOk || now;                       // it broke somewhere after we last saw it working
    commit();
  }
}

/** Tapped on the banner. */
export async function fixProblem(p: Problem): Promise<void> {
  const c = chrome();
  if (p === 'prompt') { await enableNative(); return; }
  if (p === 'blocked') { if (c?.openNotificationSettings) await c.openNotificationSettings(); return; }
  if (p === 'exact') { await openExactAlarmSettings(); return; }
  if (p === 'battery') { if (c?.requestUnrestrictedBattery) await c.requestUnrestrictedBattery(); }
}
