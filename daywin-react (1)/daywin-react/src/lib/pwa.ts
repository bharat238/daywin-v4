// DayWin PWA state management, installation event listeners, and service-worker lifecycle
import { registerSW } from 'virtual:pwa-register';
import { toast } from './toast';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

const DISMISSAL_KEY = 'daywin_install_dismissed';
const INSTALLED_KEY = 'daywin_app_installed';
const DISMISSAL_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const isMediaStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const isNavStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return Boolean(isMediaStandalone || isNavStandalone);
}

export function isIos(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
}

export function isIosSafari(): boolean {
  if (!isIos()) return false;
  const ua = window.navigator.userAgent.toLowerCase();
  // Chrome on iOS contains 'crios', Firefox contains 'fxios'
  return !/crios|fxios|opt|edgios/.test(ua);
}

class PwaManager {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private isModalOpen = false;
  private isInstalledState = false;
  private isOfflineReady = false;
  private needRefresh = false;
  private updateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
  private autoPromptTimer: number | null = null;
  private listeners = new Set<() => void>();

  constructor() {
    this.isInstalledState = isStandalone() || (typeof localStorage !== 'undefined' && localStorage.getItem(INSTALLED_KEY) === 'true');
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public init() {
    if (typeof window === 'undefined') return;

    // Listen for beforeinstallprompt
    const handleBeforeInstall = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.notify();

      // Check if we should auto-prompt with a respectful delay
      this.checkAndScheduleAutoPrompt();
    };

    // Listen for appinstalled
    const handleAppInstalled = () => {
      this.deferredPrompt = null;
      this.isInstalledState = true;
      this.isModalOpen = false;
      try {
        localStorage.setItem(INSTALLED_KEY, 'true');
      } catch {}
      this.notify();
      toast('DayWin installed successfully!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Register service worker if in production or supported
    this.setupServiceWorker();

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (this.autoPromptTimer) {
        window.clearTimeout(this.autoPromptTimer);
      }
    };
  }

  private setupServiceWorker() {
    try {
      this.updateFn = registerSW({
        immediate: true,
        onNeedRefresh: () => {
          this.needRefresh = true;
          this.notify();
          toast('New DayWin update available. Reopen to update.');
        },
        onOfflineReady: () => {
          this.isOfflineReady = true;
          this.notify();
        },
        onRegisterError: (error) => {
          console.warn('DayWin PWA registration error:', error);
        }
      });
    } catch (e) {
      console.warn('DayWin PWA registration init exception:', e);
    }
  }

  public checkAndScheduleAutoPrompt() {
    if (this.autoPromptTimer) return;
    if (this.isInstalled() || isStandalone()) return;
    if (!this.canShowAutoPrompt()) return;

    // Wait 3.5 seconds after loading before gently offering installation
    this.autoPromptTimer = window.setTimeout(() => {
      this.autoPromptTimer = null;
      if (!this.isInstalled() && !isStandalone() && this.canShowAutoPrompt()) {
        this.openPrompt();
      }
    }, 3500);
  }

  public canShowAutoPrompt(): boolean {
    if (typeof localStorage === 'undefined') return true;
    try {
      const dismissed = localStorage.getItem(DISMISSAL_KEY);
      if (!dismissed) return true;
      const ts = parseInt(dismissed, 10);
      if (isNaN(ts)) return true;
      return Date.now() - ts > DISMISSAL_COOLDOWN_MS;
    } catch {
      return true;
    }
  }

  public openPrompt() {
    this.isModalOpen = true;
    this.notify();
  }

  public closePrompt(userDismissed = false) {
    this.isModalOpen = false;
    if (userDismissed) {
      try {
        localStorage.setItem(DISMISSAL_KEY, Date.now().toString());
      } catch {}
    }
    this.notify();
  }

  public async install(): Promise<boolean> {
    if (!this.deferredPrompt) {
      return false;
    }

    try {
      await this.deferredPrompt.prompt();
      const choice = await this.deferredPrompt.userChoice;
      this.deferredPrompt = null;
      this.notify();

      if (choice.outcome === 'accepted') {
        this.closePrompt(false);
        toast('Installing DayWin...');
        return true;
      } else {
        this.closePrompt(true);
        return false;
      }
    } catch (err) {
      console.error('Error invoking install prompt:', err);
      this.deferredPrompt = null;
      this.closePrompt(true);
      return false;
    }
  }

  public updateApp() {
    if (this.updateFn) {
      this.updateFn(true);
    }
  }

  public hasDeferredPrompt(): boolean {
    return this.deferredPrompt !== null;
  }

  public isPromptOpen(): boolean {
    return this.isModalOpen;
  }

  public isInstalled(): boolean {
    return this.isInstalledState || isStandalone();
  }

  public isAppOfflineReady(): boolean {
    return this.isOfflineReady;
  }

  public hasUpdate(): boolean {
    return this.needRefresh;
  }
}

export const pwaManager = new PwaManager();
