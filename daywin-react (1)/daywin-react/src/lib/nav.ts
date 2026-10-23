import { ui } from './core';
import { render } from './store';

/* ---------- device back button (history) ---------- */
let lastS: any = null, lastK = '', histBusy = false, pendingPush: any = null, homeBelow = false;
const snapNav = () => ({ stage: ui.stage, tab: ui.tab, page: ui.page, noteId: ui.noteId, sheet: !!ui.sheet });
const navK = (s: any) => s.stage + '|' + s.tab + '|' + s.page + '|' + s.noteId;

/** Call after every render: mirrors in-app navigation into the browser history. */
export function syncHist() {
  if (histBusy) return;
  const cur = snapNav(), ck = JSON.stringify(cur);
  if (ck === lastK) return;
  const last = lastS; lastS = cur; lastK = ck;
  if (!last) { try { history.replaceState(cur, ''); } catch {} return; }
  try {
    if (last.sheet && !cur.sheet) { histBusy = true; pendingPush = navK(last) === navK(cur) ? null : cur; history.back(); return; }
    if (cur.stage === 'app' && last.stage !== 'app') { history.replaceState(cur, ''); homeBelow = false; return; }
    const rootTab = (s: any) => s.stage === 'app' && !s.page && !s.noteId && !s.sheet;
    if (rootTab(last) && rootTab(cur) && navK(last) !== navK(cur)) {
      if (last.tab === 'today') { history.pushState(cur, ''); homeBelow = true; }
      else if (cur.tab === 'today' && homeBelow) { homeBelow = false; histBusy = true; pendingPush = null; history.back(); }
      else history.replaceState(cur, '');
      return;
    }
    homeBelow = false; history.pushState(cur, '');
  } catch {}
}

export function installPopstate() {
  const h = (e: PopStateEvent) => {
    if (histBusy) {
      histBusy = false;
      if (pendingPush) { const p = pendingPush; pendingPush = null; try { history.pushState(p, ''); } catch {} }
      return;
    }
    const s = e.state;
    if (!s) return;
    ui.sheet = null;
    ui.stage = s.stage; ui.tab = s.tab; ui.page = s.page; ui.noteId = s.noteId; ui.confirm = '';
    lastS = { ...s, sheet: false }; lastK = JSON.stringify(lastS);
    render();
  };
  window.addEventListener('popstate', h);
  return () => window.removeEventListener('popstate', h);
}

/* ---------- swipe between bottom tabs (WhatsApp style) ---------- */
export const swipeFlags = { skipEnter: false };
export const navHook: { setNav: (tab: string) => void } = { setNav: () => {} };

export const TABS = ['today', 'stats', 'money', 'cal', 'more'];

export interface NeighborHandle { unmount: () => void }

export function installSwipe(v: HTMLElement, mk: (tab: string, el: HTMLElement) => NeighborHandle) {
  let sx = 0, sy = 0, dx = 0, on = false, lock = 0, t0 = 0, busy = false, nb: HTMLElement | null = null, nh: NeighborHandle | null = null, nbi = -1, W = 390;
  const blocked = (el: any) => {
    while (el && el !== v) {
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el.classList && el.classList.contains('noswipe'))) return true;
      const cs = getComputedStyle(el);
      if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 2) return true;
      el = el.parentElement;
    }
    return false;
  };
  const ok = () => !busy && ui.stage === 'app' && !ui.page && !ui.sheet && !ui.noteId;
  const drop = () => {
    const el = nb, h = nh; nb = null; nh = null; nbi = -1;
    if (el && el.parentNode) el.parentNode.removeChild(el);
    if (h) setTimeout(() => h.unmount(), 0);
  };
  const clean = () => { v.style.transition = ''; v.style.transform = ''; v.classList.remove('swp'); };
  const make = (i: number) => {
    drop(); nbi = i;
    const el = document.createElement('div');
    el.className = 'view swp swnext'; el.setAttribute('aria-hidden', 'true');
    try { nh = mk(TABS[i], el); nb = el; } catch { nb = null; nh = null; nbi = -1; }
    if (nb) {
      nb.style.transform = 'translate3d(' + (i > TABS.indexOf(ui.tab) ? W : -W) + 'px,0,0)';
      v.parentNode!.insertBefore(nb, v.nextSibling);
      v.classList.add('swp');
    }
  };
  const ts = (e: TouchEvent) => {
    if (!ok() || e.touches.length !== 1 || blocked(e.target)) { on = false; return; }
    on = true; lock = 0; dx = 0; sx = e.touches[0].clientX; sy = e.touches[0].clientY; t0 = Date.now(); W = v.offsetWidth || 390;
  };
  const tm = (e: TouchEvent) => {
    if (!on) return;
    let x = e.touches[0].clientX - sx;
    const y = e.touches[0].clientY - sy;
    if (!lock) {
      if (Math.abs(x) > 12 && Math.abs(x) > Math.abs(y) * 1.5) lock = 1;
      else if (Math.abs(y) > 12) { lock = 2; on = false; return; }
      else return;
      sx = e.touches[0].clientX; x = 0;
    }
    const ix = TABS.indexOf(ui.tab), ni = x < 0 ? ix + 1 : ix - 1;
    if (x !== 0 && (ni < 0 || ni >= TABS.length)) { dx = x; v.style.transition = 'none'; v.classList.add('swp'); v.style.transform = 'translate3d(' + x * 0.25 + 'px,0,0)'; return; }
    if (x === 0) return;
    if (nbi !== ni) make(ni);
    if (!nb) return;
    dx = x; v.style.transition = 'none'; nb.style.transition = 'none';
    v.style.transform = 'translate3d(' + x + 'px,0,0)';
    nb.style.transform = 'translate3d(' + ((x < 0 ? W : -W) + x) + 'px,0,0)';
  };
  const end = () => {
    if (!on) return;
    on = false;
    if (lock !== 1) return;
    const x = dx, vel = Math.abs(x) / Math.max(1, Date.now() - t0), ix = TABS.indexOf(ui.tab), ni = x < 0 ? ix + 1 : ix - 1;
    const go = nb && nbi === ni && (Math.abs(x) > W * 0.25 || (vel > 0.4 && Math.abs(x) > 24));
    busy = true;
    const ease = 'transform .3s cubic-bezier(.22,.8,.28,1)';
    if (!go) {
      v.style.transition = ease; v.style.transform = 'translate3d(0,0,0)';
      if (nb) { nb.style.transition = ease; nb.style.transform = 'translate3d(' + (x < 0 ? W : -W) + 'px,0,0)'; }
      setTimeout(() => { drop(); clean(); busy = false; }, 320);
      return;
    }
    const el = nb!;
    v.style.transition = ease; el.style.transition = ease;
    navHook.setNav(TABS[ni]);
    requestAnimationFrame(() => {
      v.style.transform = 'translate3d(' + (x < 0 ? -W * 0.3 : W * 0.3) + 'px,0,0)';
      el.style.transform = 'translate3d(0,0,0)';
    });
    setTimeout(() => {
      drop();
      v.style.transition = 'none'; v.style.transform = '';
      ui.tab = TABS[ni]; ui.page = ''; ui.noteId = ''; ui.confirm = '';
      swipeFlags.skipEnter = true;
      render();
      v.scrollTop = 0;
      setTimeout(() => { clean(); busy = false; }, 60);
    }, 330);
  };
  const cancel = () => {
    if (!on) return;
    on = false;
    if (lock === 1) { v.style.transition = 'transform .2s'; v.style.transform = ''; drop(); setTimeout(() => { clean(); busy = false; }, 220); }
  };
  v.addEventListener('touchstart', ts, { passive: true });
  v.addEventListener('touchmove', tm, { passive: true });
  v.addEventListener('touchend', end, { passive: true });
  v.addEventListener('touchcancel', cancel, { passive: true });
  return () => {
    v.removeEventListener('touchstart', ts); v.removeEventListener('touchmove', tm);
    v.removeEventListener('touchend', end); v.removeEventListener('touchcancel', cancel);
  };
}
