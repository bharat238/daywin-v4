/**
 * Platform detection without importing Capacitor into the web bundle.
 * Capacitor injects `window.Capacitor` into the Android WebView before any page script runs.
 */
export function detectNative(): boolean {
  try {
    const c = (globalThis as any).Capacitor;
    return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform());
  } catch {
    return false;
  }
}

export const isNative: boolean = detectNative();
