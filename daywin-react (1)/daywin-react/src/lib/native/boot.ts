/**
 * Native-only start-up: status/navigation bar colours, hardware back button, splash hand-off,
 * notification listeners. Does nothing on the web, and every call is guarded.
 */
import { isNative } from './platform';
import { S } from '../core';

function bg(): string {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--screen').trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) return v;
  } catch { /* fall through */ }
  return dark ? '#0F0F14' : '#F5F5F7';
}

async function applyBars() {
  try {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const color = bg();
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setBackgroundColor({ color });
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
  } catch { /* ignore */ }
  try {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const chrome = (globalThis as any).Capacitor?.Plugins?.DayWinChrome;
    if (chrome) await chrome.setNavigationBar({ color: bg(), darkIcons: !dark });
  } catch { /* ignore */ }
}

/**
 * Every launch (and as soon as sign-up finishes): make sure reminders are ON and permitted. Keeps trying until the
 * app is ready; the prompt is shown while Android still has no answer, never after a hard "deny" (the Today banner
 * then offers a one-tap jump to settings). Replaces the old one-shot prompt that could leave reminders off for good.
 */
function keepAlive(): void {
  let tries = 0;
  const t = setInterval(() => {
    void (async () => {
      try {
        if (++tries > 4000) { clearInterval(t); return; }
        const { S, ui } = await import('../core');
        if (!S.onboarded || ui.stage !== 'app' || document.visibilityState !== 'visible') return;
        clearInterval(t);
        await (await import('./health')).healNotifications(true);
      } catch { /* ignore */ }
    })();
  }, 2500);
}

export function initNative(): void {
  if (!isNative) return;
  document.documentElement.classList.add('native');
  S.settings.notif = true;   // Android: reminders are always on; no in-app switch exists
  setTimeout(() => { void import('./health').then((h) => h.askSystemPermission()); }, 1200);   // ask Android directly, straight away
  void applyBars();
  // Follow light/dark switches made in Settings.
  try {
    new MutationObserver(() => void applyBars()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } catch { /* ignore */ }

  void (async () => {
    try {
      const { App } = await import('@capacitor/app');
      // Hardware back: walk the app's own history (sheets, pages, tabs), minimise only from the home screen.
      await App.addListener('backButton', ({ canGoBack }) => {
        try {
          if (canGoBack || history.length > 1) history.back();
          else void App.minimizeApp();
        } catch { void App.minimizeApp(); }
      });
    } catch { /* ignore */ }
    try {
      const { installNativeListeners, syncNative } = await import('./scheduler');
      await installNativeListeners();
      void syncNative(false);
    } catch { /* ignore */ }
    keepAlive();
  })();
}
