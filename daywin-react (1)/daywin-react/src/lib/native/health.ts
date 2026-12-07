/**
 * Notification health for the Android app.
 *
 * Why: Android can quietly switch permissions off (reinstall, "unused app" clean-up, OEM battery managers). When that
 * happens reminders stop and, with strict mode on, every task would lock as MISSED through no fault of the user.
 * So we (1) track the time span in which notifications were not working and exempt tasks that ended inside it from
 * the lock, and (2) shout about it with a banner instead of failing silently.
 */
import { S, ui } from '../core';
import { commit } from '../store';
import { permissionState, openExactAlarmSettings, enableNative, syncNative } from './scheduler';

export type Problem = 'blocked' | 'prompt' | 'channel' | 'exact' | 'battery' | null;
export interface Health { problem: Problem; notifications: string; exact: string; battery: boolean | null }

const chrome = (): any => (globalThis as any).Capacitor?.Plugins?.DayWinChrome;

export async function batteryUnrestricted(): Promise<boolean | null> {
  try { const c = chrome(); if (!c || !c.getBatteryStatus) return null; return !!(await c.getBatteryStatus()).unrestricted; } catch { return null; }
}

/** The user can mute the "Task reminders" channel in Android settings; permission still reads granted. */
export async function channelMuted(): Promise<boolean> {
  try {
    const L = (await import('@capacitor/local-notifications')).LocalNotifications;
    const r = await L.listChannels();
    return r.channels.some((c: any) => (c.id === 'tasks' || c.id === 'water') && c.importance === 0);
  } catch { return false; }
}

export async function checkHealth(): Promise<Health> {
  const p = await permissionState();
  const battery = await batteryUnrestricted();
  let problem: Problem = null;
  if (p.notifications === 'denied') problem = 'blocked';
  else if (p.notifications === 'prompt') problem = 'prompt';
  else if (await channelMuted()) problem = 'channel';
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

/** Ask Android for the notification permission right away (system dialog, no in-app switch). */
export async function askSystemPermission(): Promise<void> {
  try {
    const L = (await import('@capacitor/local-notifications')).LocalNotifications;
    const p = await L.checkPermissions();
    if (p.display === 'prompt' || (p.display as string) === 'prompt-with-rationale') await L.requestPermissions();
  } catch { /* ignore */ }
}

/** Phone brands (Xiaomi, Oppo, Vivo, Huawei, Samsung...) clear alarms when you swipe DayWin away unless Autostart is allowed. */
export async function openAutostart(): Promise<void> {
  try { const c = chrome(); if (c?.openAutostartSettings) await c.openAutostartSettings(); } catch { /* ignore */ }
}

/** Tapped on the banner. */
export async function fixProblem(p: Problem): Promise<void> {
  const c = chrome();
  if (p === 'prompt') { await enableNative(); return; }
  if (p === 'blocked' || p === 'channel') { if (c?.openNotificationSettings) await c.openNotificationSettings(); return; }
  if (p === 'exact') { await openExactAlarmSettings(); return; }
  if (p === 'battery') { if (c?.requestUnrestrictedBattery) await c.requestUnrestrictedBattery(); }
}

let healing = false;
/**
 * Self-healing, run on launch and every resume. On Android reminders are always ON (there is no in-app switch; the
 * only switch is Android's own). The system prompt is shown while undecided and alarms are re-armed.
 */
export async function healNotifications(force = false): Promise<void> {
  if (healing) return;
  healing = true;
  try {
    if (!S.onboarded || ui.stage !== 'app') return;
    if (!S.settings.notif) { S.settings.notif = true; commit(); }   // Android: always on
    const p = await permissionState();
    if (p.notifications === 'prompt') await enableNative();
    else if (p.notifications === 'granted') await syncNative(force);
  } catch { /* never break the app */ } finally { healing = false; }
}
