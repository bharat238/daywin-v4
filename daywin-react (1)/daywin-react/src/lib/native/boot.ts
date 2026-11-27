/**
 * Native-only start-up: status/navigation bar colours, hardware back button, splash hand-off,
 * notification listeners. Does nothing on the web, and every call is guarded.
 */
import { isNative } from './platform';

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
 * First launch after sign-up: switch reminders on and show Android's permission prompt once.
 * If the user says no, the switch goes back off (see A.tnotif) and we never ask again; Settings still works.
 */
function askOnce(): void {
  const KEY = 'daywin.nativeAsked';
  try { if (localStorage.getItem(KEY)) return; } catch { return; }
  const t = setInterval(() => {
    void (async () => {
      try {
        const { S, ui } = await import('../core');
        if (!S.onboarded || ui.stage !== 'app') return;
        clearInterval(t);
        localStorage.setItem(KEY, '1');
        if (!S.settings.notif) {
          const { A } = await import('../actions');
          A.tnotif();
        }
      } catch { /* ignore */ }
    })();
  }, 2500);
}

/**
 * Every launch: if the Reminders switch is ON but Android has never been asked (e.g. settings restored from a
 * PWA backup, or the first prompt was dismissed), ask now and schedule. Only when the state is still 'prompt',
 * so a user who said no is never nagged.
 */
function ensurePermission(): void {
  let tries = 0;
  const t = setInterval(() => {
    void (async () => {
      try {
        if (++tries > 40) { clearInterval(t); return; }
        const { S, ui } = await import('../core');
        if (!S.onboarded || ui.stage !== 'app') return;
        clearInterval(t);
        if (!S.settings.notif) return;
        const { permissionState, enableNative, syncNative } = await import('./scheduler');
        const p = await permissionState();
        if (p.notifications === 'prompt') await enableNative();
        else if (p.notifications === 'granted') await syncNative(true);
      } catch { /* ignore */ }
    })();
  }, 2500);
}

export function initNative(): void {
  if (!isNative) return;
  document.documentElement.classList.add('native');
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
    askOnce();
    ensurePermission();
  })();
}
