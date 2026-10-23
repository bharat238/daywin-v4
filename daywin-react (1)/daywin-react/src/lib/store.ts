// Tiny external store. Screens read the shared state (S, ui) from core.ts at render time;
// anything that mutates it calls render()/commit(), which bumps the version and re-renders React.
import { save } from './core';
import { toast } from './toast';

let version = 0;
const listeners = new Set<() => void>();

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export function getVersion() { return version; }
export function notify() {
  version++;
  listeners.forEach((l) => l());
}
/** Re-render without saving. */
export function render() { notify(); }
/** Save to localStorage, re-render, optionally toast. */
export function commit(msg?: string) {
  save();
  notify();
  if (msg) toast(msg);
}
