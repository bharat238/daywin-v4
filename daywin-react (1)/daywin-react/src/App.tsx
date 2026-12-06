import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { S, ui, remind, applyTheme, pad, parse, TK, rollDay } from './lib/core';
import { subscribe, getVersion, render } from './lib/store';
import { toastState } from './lib/toast';
import { A, timerTick } from './lib/actions';
import { syncHist, installPopstate, installSwipe, swipeFlags, navHook, TABS } from './lib/nav';
import { Ic } from './components/ui';
import Layer from './components/Sheet';
import InstallPrompt from './components/InstallPrompt';
import NotifCard from './components/NotifCard';
import { pwaManager } from './lib/pwa';
import { isNative } from './lib/native/platform';
import { syncPushSubscription } from './lib/notif/push';
import { syncReminders, reminderTick, triggerSync, flushPendingSync } from './lib/notif/reminders';
import { Landing, Login, Wizard } from './views/Onboarding';
import Today from './views/Today';
import Stats from './views/Stats';
import Money from './views/Money';
import Calendar from './views/Calendar';
import More from './views/More';
import {
  PageNotes, PageTimer, PageGoals, PageSchedule, PageJobs, PageRoadmap, PageProfile, PageSettings, PageHelp, PagePrivacy, PageFeedback, PageAbout,
} from './views/Pages';

const NAV: [string, string, string][] = [['today', 'home', 'Today'], ['stats', 'chart', 'Statistics'], ['money', 'coins', 'Money'], ['cal', 'calendar', 'Calendar'], ['more', 'grid', 'More']];
const VIEWS: Record<string, () => JSX.Element> = { today: Today, stats: Stats, money: Money, cal: Calendar, more: More };
const PAGES: Record<string, () => JSX.Element> = {
  notes: PageNotes, timer: PageTimer, goals: PageGoals, schedule: PageSchedule, jobs: PageJobs, roadmap: PageRoadmap,
  profile: PageProfile, settings: PageSettings, help: PageHelp, privacy: PagePrivacy, feedback: PageFeedback, about: PageAbout,
};

export function TabView({ tab }: { tab: string }) {
  const V = VIEWS[tab];
  return <V />;
}

/**
 * A tapped notification arrives as `./?open=task:<id>&d=<date>` (see tapUrl in
 * supabase/functions/send-due). Read it once while the app starts, expand that task on the Today
 * tab, then drop the parameters so a reload, a back navigation or the service worker re-focusing
 * this window cannot replay the jump. Anything that is not a well-formed `task:<id>` is ignored.
 */
function openFromLink() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('open') && !params.has('d')) return;
  const match = /^task:(.+)$/.exec(params.get('open') || '');
  const date = params.get('d') || '';
  params.delete('open');
  params.delete('d');
  const rest = params.toString();
  try {
    history.replaceState(history.state, '', window.location.pathname + (rest ? '?' + rest : '') + window.location.hash);
  } catch { /* history unavailable: the link is simply consumed for this load only */ }
  if (!match) return;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(parse(date).getTime());
  A.openday({ v: valid ? date : TK });
  ui.open = match[1];
  render();
}

/**
 * Apply pending_actions from the server. Called on launch and when the tab becomes visible.
 * Best effort, silent on failure, never prompts.
 */
async function applyPendingActions() {
  if (isNative || !S.settings.notif || ui.stage !== 'app') return;

  try {
    const { sb, ensureUser } = await import('./lib/notif/supabase');
    const userId = await ensureUser();

    const { data, error } = await sb
      .from('pending_actions')
      .select('*')
      .is('applied_at', null)
      .eq('user_id', userId);

    if (error || !data) return;

    for (const action of data) {
      if (action.action === 'done') {
        // Skip if already done
        const { data: existing } = await sb
          .from('task_done')
          .select('id')
          .eq('user_id', action.user_id)
          .eq('local_date', action.local_date)
          .eq('item_id', action.item_id)
          .single();

        if (existing) {
          // Mark as applied even if already done
          await sb
            .from('pending_actions')
            .update({ applied_at: new Date().toISOString() })
            .eq('id', action.id);
          continue;
        }

        // Apply the action through the existing A.tog path
        A.tog({ k: TK, id: action.item_id });

        // Mark as applied
        await sb
          .from('pending_actions')
          .update({ applied_at: new Date().toISOString() })
          .eq('id', action.id);
      }
    }
  } catch (err) {
    // Silent failure: don't prompt the user
    console.error('Failed to apply pending actions:', err);
  }
}

function Body() {
  if (ui.stage !== 'app') return ui.stage === 'wiz' ? <Wizard /> : ui.stage === 'login' ? <Login /> : <Landing />;
  const P = ui.page ? PAGES[ui.page] : VIEWS[ui.tab];
  return <P />;
}

function Clock() {
  const fmt = () => { const d = new Date(); return (d.getHours() % 12 || 12) + ':' + pad(d.getMinutes()); };
  const [t, setT] = useState(fmt);
  useEffect(() => { const id = setInterval(() => setT(fmt()), 30000); return () => clearInterval(id); }, []);
  return <span id="clock">{t}</span>;
}

export default function App() {
  useSyncExternalStore(subscribe, getVersion);
  const viewRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const bubRef = useRef<HTMLElement>(null);
  const navInit = useRef(false);
  const enterT = useRef<number>();
  const app = ui.stage === 'app';
  const curNav = ui.page ? 'more' : ui.tab;
  const key = ui.stage + '|' + ui.tab + '|' + ui.page + '|' + ui.noteId;

  applyTheme();

  const placeBub = (tab: string) => {
    const pill = pillRef.current, bub = bubRef.current;
    if (!pill || !bub) return;
    const btns = pill.querySelectorAll('button');
    let idx = 0;
    btns.forEach((b, i) => { const on = (b as HTMLElement).dataset.v === tab; if (on) { b.setAttribute('aria-current', 'page'); idx = i; } else b.removeAttribute('aria-current'); });
    const b = btns[idx] as HTMLElement;
    if (!b) return;
    bub.style.width = b.offsetWidth + 'px'; bub.style.height = b.offsetHeight + 'px';
    if (!navInit.current) bub.style.transition = 'none';
    bub.style.transform = 'translate(' + (b.offsetLeft - 6) + 'px,0)';
    if (!navInit.current) { bub.getBoundingClientRect(); bub.style.transition = ''; navInit.current = true; }
  };

  // bubble follows the current tab
  useLayoutEffect(() => { if (app) placeBub(curNav); });

  // page-enter animation when the visible screen changes
  useLayoutEffect(() => {
    const v = viewRef.current;
    if (!v) return;
    v.scrollTop = 0;
    if (swipeFlags.skipEnter) { swipeFlags.skipEnter = false; v.classList.remove('enter'); return; }
    v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
    clearTimeout(enterT.current);
    enterT.current = window.setTimeout(() => v.classList.remove('enter'), 650);
  }, [key]);

  // history sync after each render
  useEffect(() => { syncHist(); });

  // Apply pending_actions on launch and when tab becomes visible
  useEffect(() => {
    const apply = () => {
      if (rollDay()) render();
      if (S.settings.notif) void applyPendingActions();
      // Trigger sync when becoming visible
      if (document.visibilityState === 'visible') triggerSync();
      // Flush sync when hidden
      if (document.visibilityState === 'hidden') void flushPendingSync();
    };
    apply();
    document.addEventListener('visibilitychange', apply);
    document.addEventListener('pagehide', () => void flushPendingSync());
    document.addEventListener('online', triggerSync);
    return () => {
      document.removeEventListener('visibilitychange', apply);
      document.removeEventListener('pagehide', () => void flushPendingSync());
      document.removeEventListener('online', triggerSync);
    };
  }, []);

  useEffect(() => {
    navHook.setNav = placeBub;
    const offPop = installPopstate();
    const offSwipe = installSwipe(viewRef.current!, (tab, el) => {
      const root = createRoot(el);
      flushSync(() => root.render(<TabView tab={tab} />));
      return { unmount: () => root.unmount() };
    });
    const onResize = () => { navInit.current = false; placeBub(ui.page ? 'more' : ui.tab); };
    window.addEventListener('resize', onResize);
    const t1 = setInterval(timerTick, 500), t2 = setInterval(() => { if (rollDay()) render(); remind(); reminderTick(); }, 20000);
    const offPwa = isNative ? undefined : pwaManager.init();
    // A notification tap lands here as ./?open=task:<id>&d=<date>; honour it once.
    openFromLink();
    // Reminders already on: re-save the push subscription and plan today's reminders so a run
    // that never wrote them catches up. Neither call prompts for permission.
    if (S.settings.notif) { void syncPushSubscription(); void syncReminders(); }
    return () => {
      offPop();
      offSwipe();
      window.removeEventListener('resize', onResize);
      clearInterval(t1);
      clearInterval(t2);
      if (offPwa) offPwa();
    };
  }, []);

  const fab = ui.page === 'notes' ? 'note' : ui.page === 'goals' ? 'goal' : ui.page === 'schedule' ? 'ctask' : ui.tab === 'money' && !ui.page ? 'money' : ui.tab === 'cal' && !ui.page ? 'event' : 'task';

  return (
    <div className={'device' + (app ? '' : ' nonav')} id="device">
      <div className="island" />
      <div className="status">
        <Clock />
        <span className="sys" aria-hidden="true">
          <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5" width="3" height="7" rx="1" /><rect x="10" y="2.5" width="3" height="9.5" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
          <svg width="17" height="12" viewBox="0 0 24 18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M2 6.5a14 14 0 0120 0M6 11a8 8 0 0112 0" /><circle cx="12" cy="15.5" r="1.4" fill="currentColor" /></svg>
          <svg width="26" height="12" viewBox="0 0 26 12" fill="none"><rect x=".6" y=".6" width="21.8" height="10.8" rx="3.4" stroke="currentColor" opacity=".5" /><rect x="2" y="2" width="17" height="8" rx="2" fill="currentColor" /><rect x="23.5" y="4" width="1.8" height="4" rx=".9" fill="currentColor" opacity=".5" /></svg>
        </span>
      </div>
      <main className="view" id="view" ref={viewRef}><Body /></main>
      <nav className="nav" aria-label="Main">
        <div className="pill" id="pill" ref={pillRef}>
          <i className="bub" id="bub" ref={bubRef} aria-hidden="true" />
          {NAV.map((n) => <button key={n[0]} data-v={n[0]} onClick={() => A.tab({ v: n[0] })} aria-label={n[2]}><Ic n={n[1]} s={22} /></button>)}
        </div>
        <button className="fab" id="fab" data-v={fab} onClick={() => A.add({ v: fab, chooser: true })} aria-label="Add new">
          <svg className="ic" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </nav>
      <Layer />
      {!isNative && <InstallPrompt />}
      <NotifCard />
      <div id="toast" className="toast" role="status" hidden={!toastState.visible}>{toastState.msg}</div>
    </div>
  );
}
