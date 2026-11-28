import { S, ui, TK, TODAY, dk, addDays, sow, parse, uid, to12, isCustom } from './core';
import { render, commit } from './store';
import { toast } from './toast';
import { triggerSync } from './notif/reminders';
import { isLocked } from './insights';

const g = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

export function submitLogin(f: FormData) {
  const n = g(f, 'name');
  if (!n) { ui.err = 'Enter your name to continue.'; render(); return; }
  S.profile.name = n; S.profile.email = g(f, 'mail'); S.onboarded = true; ui.stage = 'app'; ui.err = ''; commit();
}

export function submitSkill(f: FormData): boolean {
  const s = g(f, 'skill');
  if (!s) return false;
  S.profile.skills.push(s); commit();
  return true;
}

export function submitCert(f: FormData): boolean {
  const cn = g(f, 'name');
  if (!cn) { toast('Enter a certificate name'); return false; }
  S.profile.certs.push({ id: uid(), name: cn, issuer: g(f, 'issuer') || 'Issuer', year: g(f, 'year') });
  commit('Certificate added');
  return true;
}

export function submitFeedback(f: FormData) {
  if (!g(f, 'text')) { ui.err = 'Write a few words of feedback.'; render(); return; }
  S.feedback.push({ name: g(f, 'name'), email: g(f, 'mail'), rate: ui.fbRate, text: g(f, 'text'), at: Date.now() });
  ui.fbDone = true; ui.err = ''; commit();
}

/** Add / edit sheet: task, ctask, money, event, goal, incgoal. */
export function submitSheet(f: FormData) {
  const sh = ui.sheet, t = sh.type, title = g(f, 'f-title');
  const fail = (m: string) => { sh.err = m; render(); };
  const byId = (list: any[], id: string) => list.filter((x) => x.id === id)[0];

  if (t === 'task' || t === 'ctask') {
    if (!title) return fail('Enter a task name.');
    const time = to12(g(f, 'f-time') || '09:00');
    const prev = sh.id && t === 'ctask' ? byId(S.sched.custom, sh.id) : null;
    const obj: any = { id: '', time, label: title, cat: g(f, 'f-cat') || 'Personal', icon: sh.icon || (prev ? prev.icon : '') || 'star', dur: g(f, 'f-dur') || '30m', group: g(f, 'f-group'), note: g(f, 'f-note') };
    if (t === 'task') {
      const dkey = g(f, 'f-date') || ui.sel;
      if (isLocked(dkey, obj)) return fail('Strict mode: that time has already passed, so the task would be locked as missed.');
      obj.id = 'x' + uid();
      (S.extras[dkey] = S.extras[dkey] || []).push(obj);
      ui.sel = dkey; ui.weekStart = sow(parse(dkey)); ui.tab = 'today'; ui.page = '';
    } else if (sh.id) {
      Object.assign(byId(S.sched.custom, sh.id), obj, { id: sh.id });
    } else {
      obj.id = 'c' + uid(); S.sched.custom.push(obj);
    }
    ui.sheet = null;
    commit(t === 'task' ? 'Task added' : sh.id ? 'Task saved' : 'Task added to My Schedule');
    triggerSync();
    return;
  }
  if (t === 'money') {
    const k = g(f, 'f-date'), b = g(f, 'f-bal');
    if (!k) return fail('Pick a date.');
    if (k > TK) return fail('Pick today or an earlier date.');
    if (b === '' || isNaN(Number(b)) || Number(b) < 0) return fail('Enter a balance of zero or more.');
    if (sh.id && sh.id !== k) delete S.money[sh.id];
    S.money[k] = { bal: Number(b), note: g(f, 'f-note') };
    ui.sheet = null; commit('Entry saved');
    triggerSync();   // today's money reminders are dropped once a balance is logged
    return;
  }
  if (t === 'event') {
    if (!title) return fail('Enter an event name.');
    const ek = g(f, 'f-date');
    if (!ek) return fail('Pick a date.');
    (S.events[ek] = S.events[ek] || []).push({ id: uid(), title, time: g(f, 'f-time'), type: g(f, 'f-etype') || 'custom' });
    ui.calSel = ek; ui.calM = parse(ek).getMonth(); ui.calY = parse(ek).getFullYear();
    ui.sheet = null; commit('Event added');
    return;
  }
  if (t === 'goal') {
    if (!title) return fail('Enter a goal title.');
    const prev = sh.id ? byId(S.goals, sh.id) : null;
    const go: any = { title, desc: g(f, 'f-desc'), cat: g(f, 'f-gcat'), date: g(f, 'f-date') || dk(addDays(TODAY, 60)), tip: g(f, 'f-tip'), icon: sh.icon || (prev ? prev.icon : '') || 'rocket' };
    if (prev) Object.assign(prev, go);
    else { go.id = 'g' + uid(); go.progress = 0; S.goals.push(go); ui.selG = go.id; }
    ui.sheet = null; commit(sh.id ? 'Goal saved' : 'Goal added');
    return;
  }
  if (t === 'note') {
    if (!title) return fail('Enter a note title.');
    const desc = g(f, 'f-desc') || '';
    if (sh.id) {
      const prev = byId(S.notes, sh.id);
      if (prev) { prev.title = title; prev.body = desc; prev.updated = Date.now(); }
    } else {
      S.notes.unshift({ id: uid(), title, body: desc, color: 'default', pinned: false, updated: Date.now() });
    }
    ui.sheet = null; commit(sh.id ? 'Note saved' : 'Note added');
    return;
  }
  if (t === 'incgoal') {
    const a = Number(g(f, 'f-amt')), dl = g(f, 'f-dl');
    if (!(a > 0)) return fail('Enter an amount above zero.');
    if (!dl) return fail('Pick a deadline.');
    S.goal = { amount: a, deadline: dl };
    ui.sheet = null; commit('Income goal saved');
  }
}

export { isCustom };
