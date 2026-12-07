import {
  S, ui, setS, blank, seedDemo, save, applyTheme, DATA, TODAY, TK, YEAR, dk, addDays, sow, parse, uid, tasksFor, durMin, dayStats,
} from './core';
import { render, commit } from './store';
import { toast } from './toast';
import { showReminderCard } from './notifcard';
import { enablePush, disablePush } from './notif/push';
import { triggerSync } from './notif/reminders';
import { hapticTick, hapticSuccess } from './native/haptics';
import { isNative } from './native/platform';
import { setRemindersEnabled, syncTaskDone } from './notif/reminders';
import { isLocked, strictOn, lockAtMs } from './insights';

type D = Record<string, any>;

function curNote() { return S.notes.filter((x: any) => x.id === ui.noteId)[0]; }

export function newNote() {
  const n = { id: uid(), title: '', body: '', color: 'default', pinned: false, updated: Date.now() };
  S.notes.unshift(n);
  save();
  ui.tab = 'more'; ui.page = 'notes'; ui.noteId = n.id; ui.sheet = null;
  render();
}

export function openSheet(type: string, o?: D) {
  ui.sheet = Object.assign({ type, err: '', id: '', chooser: false, icon: '', fresh: true, nonce: uid() }, o || {});
  render();
}

/** Android: ring when a focus session ends even if DayWin is in the background. 0 cancels. */
function timerAlarm(endMs: number) {
  if (!isNative) return;
  void import('./native/scheduler').then((m) => (endMs ? m.scheduleTimerEnd(endMs, Math.round(ui.timer.total / 60)) : m.cancelTimerEnd())).catch(() => { /* ignore */ });
}

/** Every user action in the app lives here, same as the prototype. Components call A.name({...}). */
export const A: Record<string, (d?: D) => void> = {
  tab(d) { ui.tab = d!.v; ui.page = ''; ui.noteId = ''; ui.confirm = ''; render(); },
  page(d) { ui.page = d!.v; ui.confirm = ''; ui.fbDone = false; ui.err = ''; ui.tab = 'more'; render(); },
  back() {
    if (['help', 'privacy', 'feedback', 'about'].indexOf(ui.page) > -1) { ui.page = 'settings'; ui.fbDone = false; }
    else { ui.page = ''; ui.tab = 'more'; }
    ui.confirm = ''; render();
  },
  sel(d) { ui.sel = d!.v; ui.open = ''; render(); },
  wk(d) { ui.weekStart = addDays(ui.weekStart, 7 * Number(d!.v)); render(); },
  today() { ui.sel = TK; ui.weekStart = sow(TODAY); render(); },
  tog(d) {
    if (d!.k > TK) return;
    const o = S.done[d!.k] || (S.done[d!.k] = {});
    const done = !o[d!.id];
    if (done) {
      // Strict mode: a task whose time window is over can no longer be ticked. Unticking is always allowed.
      const task = tasksFor(d!.k).filter((x: any) => x.id === d!.id)[0];
      if (task && isLocked(d!.k, task)) { toast('Locked: this task was missed, its time is over.'); return; }
    } else if (strictOn()) {
      // Unticking after the window is over would lock the task as missed for good: make sure it is not a slip.
      const task = tasksFor(d!.k).filter((x: any) => x.id === d!.id)[0], at = task ? lockAtMs(d!.k, task) : null;
      if (at !== null && Date.now() >= at && typeof window !== 'undefined' && !window.confirm('Untick this task? Its time is over, so it will be locked as missed.')) return;
    }
    if (done) o[d!.id] = 1; else delete o[d!.id];
    const st = dayStats(d!.k);
    commit();
    hapticTick();
    // `task_done` is what cancels an un-fired reminder server-side.
    void syncTaskDone(d!.id, d!.k, done);
    triggerSync();
    // The last task of the day gets the celebration card (confetti, no buttons) instead of a toast.
    if (st.n && st.pct === 100 && done && !/^s?w\d/.test(d!.id)) {
      hapticSuccess();
      showReminderCard({ id: 'perfect-' + d!.k, kind: 'celebrate', title: 'Perfect day', meta: 'Every task done', cat: 'Other', icon: 'trophy', celebrate: true });
    }
  },
  topen(d) { ui.open = ui.open === d!.id ? '' : d!.id; render(); },
  focus(d) {
    const t = tasksFor(TK).concat(tasksFor(ui.sel)).filter((x: any) => x.id === d!.id)[0];
    const m = t ? durMin(t.dur) || 25 : 25;
    ui.timer = { mode: 'task', taskId: d!.id, total: m * 60, left: m * 60, end: 0, running: false, sessions: ui.timer.sessions };
    ui.page = 'timer'; ui.tab = 'more'; render();
  },
  delx(d) { S.extras[d!.k] = (S.extras[d!.k] || []).filter((x: any) => x.id !== d!.id); ui.open = ''; commit('Task deleted'); triggerSync(); },
  soff(d) { ui.statOff = Math.min(0, (ui.statOff || 0) + Number(d!.v)); render(); },
  cm(d) {
    let m = ui.calM + Number(d!.v), y = ui.calY;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    ui.calM = m; ui.calY = y; render();
  },
  ctoday() { ui.calM = TODAY.getMonth(); ui.calY = YEAR; ui.calSel = TK; render(); },
  csel(d) { ui.calSel = d!.v; ui.confirm = ''; render(); },
  openday(d) { ui.sel = d!.v; ui.weekStart = sow(parse(d!.v)); ui.tab = 'today'; ui.page = ''; render(); },
  askdel(d) { ui.confirm = (d && d.id) || ''; render(); },
  delmoney(d) { delete S.money[d!.id]; ui.confirm = ''; commit('Entry deleted'); triggerSync(); },
  editmoney(d) { openSheet('money', { id: d!.id }); },
  delevt(d) {
    S.events[d!.k] = (S.events[d!.k] || []).filter((e: any) => e.id !== d!.id);
    if (!S.events[d!.k].length) delete S.events[d!.k];
    ui.confirm = ''; commit('Event deleted');
    triggerSync();
  },
  nopen(d) { ui.noteId = d!.id; ui.confirm = ''; render(); },
  nback() { ui.noteId = ''; ui.confirm = ''; render(); },
  npin() { const n = curNote(); if (n) { n.pinned = !n.pinned; n.updated = Date.now(); commit(); } },
  ncol(d) { const n = curNote(); if (n) { n.color = d!.v; commit(); } },
  ndel(d) { S.notes = S.notes.filter((x: any) => x.id !== d!.id); ui.noteId = ''; ui.confirm = ''; commit('Note deleted'); },
  ttoggle() {
    const T = ui.timer;
    if (T.running) { T.left = Math.max(0, Math.round((T.end - Date.now()) / 1000)); T.running = false; }
    else { if (T.left <= 0) T.left = T.total; T.end = Date.now() + T.left * 1000; T.running = true; }
    timerAlarm(T.running ? T.end : 0);
    render();
  },
  treset() { const T = ui.timer; T.running = false; T.left = T.total; timerAlarm(0); render(); },
  tpreset(d) { const T = ui.timer; T.running = false; T.taskId = ''; T.total = T.left = Number(d!.v) * 60; timerAlarm(0); render(); },
  ttask(d) { A.focus(d); },
  selg(d) { ui.selG = ui.selG === d!.id ? '' : d!.id; ui.confirm = ''; render(); },
  gfilter(d) { ui.gcat = d!.v; render(); },
  delgoal(d) { S.goals = S.goals.filter((x: any) => x.id !== d!.id); ui.selG = ''; ui.confirm = ''; commit('Goal deleted'); },
  smode(d) { S.sched.mode = d!.v; ui.confirm = ''; commit(d!.v === 'power' ? 'Power Schedule on' : 'My Schedule on'); },
  copypower() {
    const map: any = { morning: 'morning', college: 'work', afternoon: 'afternoon', night: 'evening' };
    S.sched.custom = DATA.cr.filter((t: any) => t.cat !== 'Water').map((t: any) => ({ id: 'c' + uid(), time: t.time, label: t.label, cat: t.cat, icon: t.icon, dur: t.dur, group: map[t.group] || 'morning', note: t.note }));
    S.sched.mode = 'custom'; commit('Copied into My Schedule');
  },
  delctask(d) { S.sched.custom = S.sched.custom.filter((x: any) => x.id !== d!.id); ui.confirm = ''; commit('Task deleted'); },
  jrole(d) { ui.jobRole = d!.v; render(); },
  jopen(d) { ui.jobOpen = ui.jobOpen === Number(d!.id) ? 0 : Number(d!.id); render(); },
  rtab(d) { ui.roadTab = d!.v; render(); },
  skilldel(d) { S.profile.skills.splice(Number(d!.v), 1); commit(); },
  certdel(d) { S.profile.certs.splice(Number(d!.v), 1); commit(); },
  ticon() {
    S.settings.dynIcon = !S.settings.dynIcon;
    if (!S.settings.dynIcon) { const l = document.querySelector('link[rel="icon"]'); if (l) l.setAttribute('href', './favicon-48.v4.png'); }
    commit(S.settings.dynIcon ? 'Dynamic icon on' : 'Dynamic icon off');
  },
  tnotif() {
    if (isNative) {   // Android: reminders are always on. The only switch is Android's own notification setting.
      void import('./native/health').then((h) => h.fixProblem('blocked')).catch(() => { /* ignore */ });
      return;
    }
    S.settings.notif = !S.settings.notif;
    if (S.settings.notif) {
      // Turning reminders on also asks the browser for permission, registers Web Push and
      // initialises the server-side notification preferences plus today's reminders.
      commit('Reminders on');
      void enablePush().then((r) => {
        if (r.reason) toast(r.reason);
        // Never flip the switch back off here: a denied prompt or a hiccup must not silently kill reminders.
        // The banner on Today explains what is missing and fixes it in one tap; launch/resume retry the prompt.
      });
      void setRemindersEnabled(true);
    } else {
      commit('Reminders off');
      void disablePush();
      void setRemindersEnabled(false);
    }
    triggerSync();
  },
  tstrict() { S.settings.strict = S.settings.strict === false; commit(); toast(S.settings.strict === false ? 'Strict mode off: missed tasks can be ticked' : 'Strict mode on: missed tasks stay missed'); triggerSync(); },
  tdark() { S.settings.theme = S.settings.theme === 'dark' ? 'light' : 'dark'; applyTheme(); commit(); },
  faq(d) { ui.faq = ui.faq === Number(d!.v) ? -1 : Number(d!.v); render(); },
  rate(d) { ui.fbRate = Number(d!.v); render(); },
  fbback() { ui.fbDone = false; ui.fbRate = 0; ui.page = 'settings'; render(); },
  logout() { ui.confirm = ''; ui.stage = 'landing'; ui.page = ''; ui.tab = 'today'; render(); },
  resetall() {
    if (isNative) {   // old alarms must not keep firing for a wiped account
      try { ['daywin.snooze', 'daywin.nativeSig', 'daywin.nativeAsked', 'daywin.v2.prev'].forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
      void import('./native/scheduler').then((m) => m.disableNative()).catch(() => { /* ignore */ });
    }
    const th = S.settings.theme; setS(blank()); S.settings.theme = th;
    ui.confirm = ''; ui.stage = 'landing'; ui.page = ''; ui.tab = 'today'; save(); render();
  },
  landing() { ui.stage = 'landing'; ui.err = ''; render(); },
  login() { ui.stage = 'login'; ui.err = ''; render(); },
  openws() { ui.stage = 'app'; ui.tab = 'today'; ui.page = ''; render(); },
  demo() {
    if (isNative) return;
    setS(seedDemo()); ui.stage = 'app'; ui.tab = 'today'; ui.page = ''; ui.sel = TK; ui.weekStart = sow(TODAY);
    applyTheme(); save(); render();
  },
  wiz() {
    ui.wiz = { step: 1, name: '', amount: '500000', deadline: dk(new Date(YEAR + 1, 5, 30)), mode: 'power' };
    ui.stage = 'wiz'; ui.err = ''; render();
  },
  wmode(d) { ui.wiz.mode = d!.v; render(); },
  wback() { ui.wiz.step--; ui.err = ''; render(); },
  wnext() {
    const w = ui.wiz; ui.err = '';
    if (w.step === 1) { const n = (w.name || '').trim(); if (!n) { ui.err = 'Enter your name to continue.'; render(); return; } w.name = n; }
    if (w.step === 2) {
      const a = Number(w.amount), dl = w.deadline;
      if (!(a > 0)) { ui.err = 'Enter an amount above zero.'; render(); return; }
      if (!dl || dl <= TK) { ui.err = 'Pick a deadline in the future.'; render(); return; }
      w.amount = String(a);
    }
    if (w.step < 3) { w.step++; render(); return; }
    const th = S.settings.theme; setS(blank()); S.settings.theme = th; S.onboarded = true; S.profile.name = w.name;
    S.goal = { amount: Number(w.amount), deadline: w.deadline }; S.sched.mode = w.mode;
    ui.stage = 'app'; ui.tab = 'today'; ui.page = ''; save(); render(); toast('Welcome, ' + w.name);
  },
  add(d) {
    if (d!.v === 'note' && !d!.chooser) { newNote(); return; }
    openSheet(d!.v, { id: d!.id || '', chooser: !!d!.chooser });
  },
  close() { ui.sheet = null; render(); },
  stype(d) {
    ui.sheet.type = d!.v; ui.sheet.err = ''; ui.sheet.id = ''; ui.sheet.icon = ''; ui.sheet.nonce = uid(); render();
  },
  stab(d) { ui.statTab = d!.v; ui.hsel = ''; render(); },
  hcell(d) { ui.hsel = ui.hsel === d!.v ? '' : d!.v; render(); },
  sicon(d) { ui.sheet.icon = d!.v; render(); },
  search() { ui.sheet = { type: 'search', q: '', fresh: true, nonce: uid() }; render(); },
  go(d) {
    ui.sheet = null; ui.page = ''; ui.tab = 'today';
    if (d!.kind === 'task') { ui.sel = TK; ui.open = d!.id; ui.weekStart = sow(TODAY); }
    else if (d!.kind === 'note') { ui.tab = 'more'; ui.page = 'notes'; ui.noteId = d!.id; }
    else if (d!.kind === 'goal') { ui.tab = 'more'; ui.page = 'goals'; ui.selG = d!.id; ui.gcat = 'all'; }
    else if (d!.kind === 'event') { ui.tab = 'cal'; ui.calSel = d!.id; ui.calM = parse(d!.id).getMonth(); ui.calY = parse(d!.id).getFullYear(); }
    else { ui.tab = 'more'; ui.page = 'jobs'; ui.jobRole = 'all'; ui.jobOpen = Number(d!.id); }
    render();
  },
};

/* ---------- timer (ticks every 500 ms while running) ---------- */
export function timerTick() {
  const T = ui.timer;
  if (!T.running) return;
  T.left = Math.max(0, Math.round((T.end - Date.now()) / 1000));
  if (T.left <= 0) {
    T.running = false;
    const m = Math.round(T.total / 60);
    S.focus[TK] = (S.focus[TK] || 0) + m; T.sessions++;
    save(); toast('Focus session complete: ' + m + ' min');
  }
  if (ui.page === 'timer') render();
}
