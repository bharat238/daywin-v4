import { useEffect, useRef, useSyncExternalStore } from 'react';
import { pwaManager, isIosSafari, isStandalone } from '../lib/pwa';
import { Ic } from './ui';

export default function InstallPrompt() {
  const isOpen = useSyncExternalStore(
    (cb) => pwaManager.subscribe(cb),
    () => pwaManager.isPromptOpen()
  );

  const hasPrompt = useSyncExternalStore(
    (cb) => pwaManager.subscribe(cb),
    () => pwaManager.hasDeferredPrompt()
  );

  const isInstalled = useSyncExternalStore(
    (cb) => pwaManager.subscribe(cb),
    () => pwaManager.isInstalled()
  );

  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  const isIos = isIosSafari();
  const standalone = isStandalone();

  // Manage focus and Escape key handling
  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement | null;
      // Focus primary button or dialog
      const timer = window.setTimeout(() => {
        if (primaryBtnRef.current) {
          primaryBtnRef.current.focus();
        } else if (dialogRef.current) {
          dialogRef.current.focus();
        }
      }, 50);

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          pwaManager.closePrompt(true);
        }

        // Trap focus inside modal
        if (e.key === 'Tab' && dialogRef.current) {
          const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          if (focusable.length > 0) {
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        clearTimeout(timer);
        if (previousActiveElement.current) {
          try {
            previousActiveElement.current.focus();
          } catch {}
        }
      };
    }
  }, [isOpen]);

  if (!isOpen || standalone || isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    await pwaManager.install();
  };

  const handleDismiss = () => {
    pwaManager.closePrompt(true);
  };

  return (
    <div
      className="pwa-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismiss();
      }}
    >
      <div
        className="pwa-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pwa-install-title"
        aria-describedby="pwa-install-desc"
        ref={dialogRef}
        tabIndex={-1}
      >
        <button
          className="pwa-close-btn"
          aria-label="Close installation dialog"
          onClick={handleDismiss}
        >
          <Ic n="x" s={20} />
        </button>

        <div className="pwa-header">
          <div className="pwa-app-icon" aria-hidden="true">
            <img
              src="./icons/icon-192.v3.png"
              alt="DayWin"
              className="pwa-icon-img"
              width="54"
              height="54"
            />
          </div>
          <div className="pwa-title-wrap">
            <h2 id="pwa-install-title">Install DayWin</h2>
            <span className="pwa-badge">Progressive Web App</span>
          </div>
        </div>

        <p id="pwa-install-desc" className="pwa-desc">
          Plan your day, build habits, track progress, and access your personal dashboard with instant launch and reliable offline support.
        </p>

        {hasPrompt ? (
          <div className="pwa-actions">
            <button
              className="pwa-btn pwa-btn-primary"
              onClick={handleInstallClick}
              ref={primaryBtnRef}
            >
              Install app
            </button>
            <button className="pwa-btn pwa-btn-secondary" onClick={handleDismiss}>
              Not now
            </button>
          </div>
        ) : isIos ? (
          <div className="pwa-guidance-box">
            <div className="pwa-guidance-title">To install on iOS Safari:</div>
            <ol className="pwa-guidance-steps">
              <li>
                Tap the <strong>Share</strong> button{' '}
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="pwa-inline-icon"
                  aria-hidden="true"
                >
                  <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                  <polyline points="16 6 12 2 8 6" />
                  <line x1="12" y1="2" x2="12" y2="15" />
                </svg>{' '}
                in the Safari bottom toolbar.
              </li>
              <li>
                Scroll down and select <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> in the top-right corner to finish.
              </li>
            </ol>
            <button
              className="pwa-btn pwa-btn-secondary"
              onClick={handleDismiss}
              ref={primaryBtnRef}
              style={{ marginTop: 12, width: '100%' }}
            >
              Got it
            </button>
          </div>
        ) : (
          <div className="pwa-guidance-box">
            <div className="pwa-guidance-title">Installation via Browser:</div>
            <p className="pwa-guidance-text">
              To install DayWin, click the <strong>Install</strong> icon in your browser address bar, or open your browser menu and choose <strong>Install DayWin</strong> or <strong>Add to Home screen</strong>.
            </p>
            <button
              className="pwa-btn pwa-btn-secondary"
              onClick={handleDismiss}
              ref={primaryBtnRef}
              style={{ marginTop: 12, width: '100%' }}
            >
              Got it
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
