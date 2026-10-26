/**
 * The in-app reminder card (phase N2).
 *
 * Mounted once in App.tsx next to the toast host. It renders whatever `notifcard.ts` currently
 * holds and drives its own eight-second countdown locally (requestAnimationFrame), so the 20 fps
 * ring never re-renders the rest of the app through the store.
 *
 * Everything that moves is a CSS transform or opacity, and the whole animation is switched off by
 * the global `prefers-reduced-motion` rule in styles.css plus the `.nc-` overrides there.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { subscribe, getVersion } from '../lib/store';
import { cardState, dismissReminderCard, snoozeReminderCard, CARD_MS } from '../lib/notifcard';
import type { CardInput } from '../lib/notifcard';
import { CC, TK } from '../lib/core';
import { A } from '../lib/actions';
import { snoozeReminder } from '../lib/notif/reminders';
import { Ic } from './ui';

const RING_R = 11;
const RING_C = 2 * Math.PI * RING_R;
/** The check draws in 280 ms, then the completion is applied and the card closes. */
const DRAW_MS = 280;

/** Category colour with a safe fallback, so a missing/renamed cat never renders an invisible bar. */
function colourOf(cat: string): string {
  return (CC as Record<string, string>)[cat] || (CC as Record<string, string>).Other;
}

export default function NotifCard() {
  useSyncExternalStore(subscribe, getVersion);
  const card = cardState.card;
  const visible = cardState.visible && !!card;
  const seq = cardState.seq;

  const [left, setLeft] = useState(1);
  const [drawing, setDrawing] = useState(false);
  const [dragY, setDragY] = useState(0);
  const paused = useRef(false);
  const startY = useRef<number | null>(null);

  // The eight-second linear countdown. `paused` is what a finger held on the card sets, so the
  // ring stops draining (and the auto-dismiss waits) while the user is reading.
  useEffect(() => {
    if (!visible) return;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let pct = 100;
    setLeft(1);
    const step = (t: number) => {
      const dt = t - last;
      last = t;
      if (!paused.current) elapsed += dt;
      const remaining = Math.max(0, 1 - elapsed / CARD_MS);
      const next = Math.round(remaining * 100);
      if (next !== pct) { pct = next; setLeft(remaining); }
      if (remaining <= 0) { dismissReminderCard(); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [seq, visible]);

  // A fresh card always starts undrawn and undragged.
  useEffect(() => { setDrawing(false); setDragY(0); }, [seq]);

  if (!visible || !card) return null;

  const colour = colourOf(card.cat);
  const isWater = card.kind === 'water';

  const onDone = () => {
    if (drawing) return;
    setDrawing(true);
    window.setTimeout(() => {
      // The existing completion path: it saves, re-renders, syncs `task_done` and fires the
      // perfect-day copy. The card above is already on its way out.
      A.tog({ k: TK, id: card.id });
      dismissReminderCard();
    }, DRAW_MS);
  };

  const onSnooze = () => {
    void snoozeReminder(card.id, card.kind, 10);
    snoozeReminderCard(card, 10);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    paused.current = true;
    startY.current = e.clientY;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (startY.current === null) return;
    const dy = e.clientY - startY.current;
    setDragY(dy < 0 ? Math.max(dy, -140) : 0);
  };
  const endDrag = () => {
    paused.current = false;
    startY.current = null;
    if (dragY < -48) { dismissReminderCard(); return; }
    setDragY(0);
  };

  return (
    // The host carries the enter/exit animation and the per-card key, so a new card always replays
    // the entrance; the inner card carries only the finger-drag transform, which would otherwise
    // fight the animation's final state.
    <div key={seq} className={'nc-host' + (cardState.exiting ? ' nc-out' : '')} aria-live="polite">
      <div
        className="nc-card"
        style={{ ['--nc' as any]: colour, transform: dragY ? 'translateY(' + dragY + 'px)' : undefined }}
        role="status"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
      >
        <i className="nc-bar" style={{ background: colour }} aria-hidden="true" />
        <div className="nc-row">
          <span className="nc-tile" style={{ background: 'color-mix(in srgb,' + colour + ' 14%,var(--card))', color: colour }} aria-hidden="true">
            <Ic n={card.icon || 'bell'} s={22} />
          </span>
          <div className="nc-main">
            <div className="nc-title">{card.title}</div>
            <div className="nc-meta">{card.meta}</div>
          </div>
          <span className="nc-side" aria-hidden="true">
            <svg className="nc-ring" viewBox="0 0 28 28" width="28" height="28">
              <circle cx="14" cy="14" r={RING_R} className="nc-ring-bg" />
              <circle
                cx="14" cy="14" r={RING_R} className="nc-ring-fg"
                style={{ stroke: colour, strokeDasharray: RING_C, strokeDashoffset: RING_C * (1 - left) }}
              />
            </svg>
          </span>
        </div>

        {!card.celebrate && (
          <div className="nc-acts">
            <button className="nc-done" style={{ background: colour }} onClick={onDone} aria-label={isWater ? 'Mark water as drunk' : 'Mark done'}>
              {drawing
                ? <svg className="nc-check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.6 4.6L19 7.5" /></svg>
                : <span>{isWater ? 'Drank it' : 'Done'}</span>}
            </button>
            <button className="nc-snz" onClick={onSnooze}>Snooze 10 min</button>
          </div>
        )}

        <button className="nc-x" onClick={() => dismissReminderCard()} aria-label="Dismiss reminder">
          <Ic n="x" s={16} />
        </button>

        {card.celebrate && (
          <span className="nc-confs" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ['--i' as any]: i }} />)}
          </span>
        )}
      </div>
    </div>
  );
}
