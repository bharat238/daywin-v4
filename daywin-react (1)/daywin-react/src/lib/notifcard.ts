/**
 * In-app reminder card state (phase N2).
 *
 * Same pattern as `toast.ts`: a plain object that the component reads at render time, plus
 * `notify()` from the store, which bumps the version and re-renders React. Nothing here touches
 * the DOM, so this module is inert until a card is actually shown.
 *
 * The card is the in-app twin of the system notification: when a DayWin window is focused the
 * service worker deliberately suppresses the push (see the focused-window rule in
 * `public/push-sw.js`), so on an open app this card is the only thing the user sees. That is the
 * dedupe rule of this phase, and it needs no change on the service-worker side.
 */
import { notify } from './store';

export type CardInput = {
  /** The plan item this card belongs to: a task id, a water id, or a synthetic id like 'nudge-13:00'. */
  id: string;
  /** Reminder kind: 'task_due' | 'task_lead' | 'water' | 'nudge' | 'celebrate'. */
  kind: string;
  title: string;
  /** "{time} · {cat} · {dur}", already formatted by core.ts, which owns the schedule. */
  meta: string;
  /** Category key ('Health', 'Water', ...) driving the colour bar, the tile tint and the Done button. */
  cat: string;
  /** DayWin icon key for the tile. */
  icon: string;
  /** Perfect-day variant: adds the confetti burst and drops the action buttons. */
  celebrate?: boolean;
};

/** How long a card stays on screen before it dismisses itself. */
export const CARD_MS = 8000;
/** Exit slide-up + fade, then the queue advances. Kept in sync with `.nc-out` in styles.css. */
const EXIT_MS = 220;
/** A burst of reminders must never pile up on the user. */
const MAX_QUEUE = 3;

export const cardState: {
  card: CardInput | null;
  visible: boolean;
  /** True while the exit animation plays; the component adds `.nc-out` for it. */
  exiting: boolean;
  /** Bumped on every transition, so the component can restart its animations per card. */
  seq: number;
} = { card: null, visible: false, exiting: false, seq: 0 };

const queue: CardInput[] = [];
const shown = new Set<string>();
const snoozeTimers = new Set<number>();
let exitTimer: number | undefined;

/**
 * "Is this item still pending?" test used before a snoozed card is shown again. Injected by
 * core.ts so this module never imports it at load time: core.ts imports this file, and the two
 * would otherwise be a load-order cycle.
 */
let stillPending: (id: string) => boolean = () => true;
export function setPendingCheck(fn: (id: string) => boolean): void { stillPending = fn; }

/** "id@YYYY-M-D-H:M" - one card per item per minute, the same window that core.ts de-dupes on. */
function minuteKey(id: string): string {
  const d = new Date();
  return id + '@' + d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate() + '-' + d.getHours() + '-' + d.getMinutes();
}

function buzz(pattern: number): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
  } catch { /* no vibration support: the card itself is the feedback */ }
}

function present(card: CardInput): void {
  cardState.card = card;
  cardState.visible = true;
  cardState.exiting = false;
  cardState.seq++;
  buzz(card.celebrate ? 45 : 30);
  notify();
}

/**
 * Show a card now, or queue it behind the one on screen. Duplicates (same item, same minute) are
 * dropped, and at most MAX_QUEUE cards wait, so a burst of reminders cannot stack up.
 */
export function showReminderCard(card: CardInput): void {
  if (!card || !card.id) return;
  const key = minuteKey(card.id);
  if (shown.has(key)) return;
  if (cardState.visible) {
    if (cardState.card && minuteKey(cardState.card.id) === key) return;
    for (let i = 0; i < queue.length; i++) if (minuteKey(queue[i].id) === key) return;
    if (queue.length >= MAX_QUEUE) return;
    queue.push(card);
    return;
  }
  if (shown.size > 60) shown.clear();
  shown.add(key);
  present(card);
}

/** Begin the exit animation. The queue advances when it finishes, so the next card enters cleanly. */
export function dismissReminderCard(): void {
  if (!cardState.visible || cardState.exiting) return;
  cardState.exiting = true;
  notify();
  clearTimeout(exitTimer);
  exitTimer = window.setTimeout(finishDismiss, EXIT_MS);
}

function finishDismiss(): void {
  cardState.card = null;
  cardState.visible = false;
  cardState.exiting = false;
  cardState.seq++;
  const next = queue.shift();
  if (!next) { notify(); return; }
  if (shown.size > 60) shown.clear();
  shown.add(minuteKey(next.id));
  present(next);
}

/**
 * Snooze: close the card now and show it again after `minutes`. This only drives what is on
 * screen; the server copy (`reminders.snoozed_to`, written by the caller) is what makes the push
 * come back at the new time. Nothing is shown if the item was completed in the meantime.
 */
export function snoozeReminderCard(card: CardInput, minutes = 10): void {
  dismissReminderCard();
  const timer = window.setTimeout(() => {
    snoozeTimers.delete(timer);
    if (!stillPending(card.id)) return;
    showReminderCard(card);
  }, Math.max(1, minutes) * 60000);
  snoozeTimers.add(timer);
}
