/**
 * Backup and restore of the app's single local data store (`daywin.v2`).
 * The native app runs at its own origin, so it cannot see the PWA's browser storage: export from the
 * PWA, import in the app. Works on web too.
 */
import { S, normalize } from './core';
import { isNative } from './native/platform';

const KEY = 'daywin.v2';
const PREV = 'daywin.v2.prev';
const MAX_BYTES = 5 * 1024 * 1024;

export interface BackupSummary { tasks: number; notes: number; goals: number; money: number; name: string; demo: boolean }

function stamp(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function buildBackup(): string {
  return JSON.stringify({ app: 'daywin', version: 1, exportedAt: new Date().toISOString(), data: S }, null, 1);
}

export function summarize(data: any): BackupSummary {
  const count = (o: any) => (o && typeof o === 'object' ? Object.keys(o).length : 0);
  const extras = data.extras && typeof data.extras === 'object'
    ? Object.values(data.extras).reduce((n: number, v: any) => n + (Array.isArray(v) ? v.length : 0), 0) as number : 0;
  return {
    tasks: extras + (Array.isArray(data.sched?.custom) ? data.sched.custom.length : 0),
    notes: Array.isArray(data.notes) ? data.notes.length : 0,
    goals: Array.isArray(data.goals) ? data.goals.length : 0,
    money: count(data.money),
    name: String(data.profile?.name || ''),
    demo: !!data.demo,
  };
}

/** Parse and validate backup text. Throws a readable Error. Never executes anything. */
export function parseBackup(text: string): { data: any; summary: BackupSummary } {
  if (typeof text !== 'string' || !text.trim()) throw new Error('The file is empty.');
  if (text.length > MAX_BYTES) throw new Error('That file is too large to be a DayWin backup.');
  let obj: any;
  try { obj = JSON.parse(text); } catch { throw new Error('That is not valid JSON.'); }
  const data = obj && obj.app === 'daywin' && obj.data ? obj.data : obj;
  if (!data || typeof data !== 'object' || !data.profile || typeof data.profile !== 'object') {
    throw new Error('This does not look like a DayWin backup.');
  }
  if (isNative && data.demo) throw new Error('This backup holds demo data, not your real data.');
  const clean = normalize(data);
  return { data: clean, summary: summarize(clean) };
}

/** Replace local data and reload. Keeps one safety copy so the restore can be undone. */
export function applyBackup(data: any): void {
  try {
    const prev = localStorage.getItem(KEY);
    if (prev) localStorage.setItem(PREV, prev);
  } catch { /* ignore */ }
  localStorage.setItem(KEY, JSON.stringify(data));
  location.reload();
}

export function hasUndo(): boolean {
  try { return !!localStorage.getItem(PREV); } catch { return false; }
}

export function undoRestore(): void {
  const prev = localStorage.getItem(PREV);
  if (!prev) return;
  localStorage.setItem(KEY, prev);
  localStorage.removeItem(PREV);
  location.reload();
}

/** Web: download. Native: write to cache and open the Android share sheet. */
export async function exportBackup(): Promise<void> {
  const text = buildBackup();
  const name = 'daywin-backup-' + stamp() + '.json';
  if (isNative) {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const w = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: 'DayWin backup', text: 'My DayWin backup', url: w.uri, dialogTitle: 'Save your DayWin backup' });
    return;
  }
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
