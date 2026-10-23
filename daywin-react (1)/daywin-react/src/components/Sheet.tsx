import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  S, ui, DATA, TK, TODAY, EVT, GCATS, G_CUSTOM, G_POWER, FORM_CATS, TASK_ICONS, GOAL_ICONS,
  dk, addDays, to24, fdate, tasksFor, isCustom,
} from '../lib/core';
import { A } from '../lib/actions';
import { render } from '../lib/store';
import { submitSheet } from '../lib/forms';
import { Ic, Seg, Empty } from './ui';

const ADD_TYPES: [string, string][] = [['task', 'Task'], ['money', 'Money'], ['event', 'Event'], ['note', 'Note'], ['goal', 'Goal']];
const TITLES: Record<string, (id: string) => string> = {
  task: () => 'New task', ctask: (id) => (id ? 'Edit task' : 'New task'), money: (id) => (id ? 'Edit entry' : 'Money entry'),
  event: () => 'New event', note: (id) => (id ? 'Edit note' : 'New note'), goal: (id) => (id ? 'Edit goal' : 'New goal'), incgoal: () => 'Income goal',
};
const LABELS: Record<string, (id: string) => string> = {
  task: () => 'Add task', ctask: (id) => (id ? 'Save task' : 'Add task'), money: () => 'Save entry', event: () => 'Add event',
  note: (id) => (id ? 'Save note' : 'Add note'), goal: (id) => (id ? 'Save goal' : 'Add goal'), incgoal: () => 'Save goal',
};

function Inp({ id, label, type = 'text', v, ph, min }: { id: string; label: string; type?: string; v?: any; ph?: string; min?: number }) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <input type={type} id={id} name={id} defaultValue={v == null ? '' : v} placeholder={ph} min={min} autoComplete="off" />
    </>
  );
}
function Sel({ id, label, opts, cur }: { id: string; label: string; opts: [string, string][]; cur: string }) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <select id={id} name={id} defaultValue={cur}>{opts.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>
    </>
  );
}
function IcGrid({ list, cur }: { list: string[]; cur: string }) {
  return (
    <>
      <div className="lab">Icon</div>
      <div className="icgrid" role="group" aria-label="Icon">
        {list.map((n) => <button type="button" key={n} className={n === cur ? 'on' : ''} onClick={() => A.sicon({ v: n })} aria-label={n} aria-pressed={n === cur}><Ic n={n} s={18} /></button>)}
      </div>
    </>
  );
}

function Form({ sh }: { sh: any }) {
  const t = sh.type;
  let f: any = null;
  if (t === 'task' || t === 'ctask') {
    const e = sh.id && t === 'ctask' ? S.sched.custom.filter((x: any) => x.id === sh.id)[0] : null, v = e || {};
    const gs = isCustom() || t === 'ctask' ? G_CUSTOM : G_POWER;
    f = (
      <>
        <Inp id="f-title" label="Task name" v={v.label} ph="e.g. Read 20 pages" />
        <div className="two"><div><Inp id="f-time" label="Time" type="time" v={to24(v.time || '09:00 AM')} /></div><div><Inp id="f-dur" label="Duration" v={v.dur || '30m'} ph="30m" /></div></div>
        {t === 'task' && <Inp id="f-date" label="Date" type="date" v={ui.sel} />}
        <div className="two">
          <div><Sel id="f-cat" label="Category" opts={FORM_CATS.map((c: string) => [c, c])} cur={v.cat || 'Personal'} /></div>
          <div><Sel id="f-group" label="Period" opts={gs.map((g: any) => [g[0], g[1]])} cur={v.group || gs[0][0]} /></div>
        </div>
        <Inp id="f-note" label="Note or motivation" v={v.note || ''} ph="Why this matters" />
        <IcGrid list={TASK_ICONS} cur={sh.icon || v.icon || 'star'} />
      </>
    );
  } else if (t === 'money') {
    const m = sh.id ? S.money[sh.id] : null;
    f = (
      <>
        <Inp id="f-date" label="Date" type="date" v={sh.id || TK} />
        <Inp id="f-bal" label="Balance for this day (₹)" type="number" v={m ? m.bal : ''} ph="e.g. 25000" min={0} />
        <Inp id="f-note" label="Note (optional)" v={m ? m.note : ''} ph="e.g. Client payment" />
      </>
    );
  } else if (t === 'event') {
    f = (
      <>
        <Inp id="f-title" label="Event or exam name" ph="e.g. Data Structures Exam" />
        <div className="two"><div><Inp id="f-date" label="Date" type="date" v={ui.tab === 'cal' ? ui.calSel : ui.sel} /></div><div><Inp id="f-time" label="Time (optional)" type="time" v="" /></div></div>
        <Sel id="f-etype" label="Event type" opts={Object.keys(EVT).filter((k) => k !== 'holiday').map((k) => [k, (EVT as any)[k][0]])} cur="custom" />
      </>
    );
  } else if (t === 'note') {
    const n = (sh.id && S.notes.filter((x: any) => x.id === sh.id)[0]) || {};
    f = (
      <>
        <Inp id="f-title" label="Note title" v={n.title} ph="e.g. Meeting notes or thoughts" />
        <label htmlFor="f-desc">Note content</label>
        <textarea id="f-desc" name="f-desc" defaultValue={n.body || ''} style={{ minHeight: 90 }} placeholder="Write your note..." />
      </>
    );
  } else if (t === 'goal') {
    const g: any = (sh.id && S.goals.filter((x: any) => x.id === sh.id)[0]) || {};
    f = (
      <>
        <Sel id="f-gcat" label="Category" opts={GCATS.map((c: any) => [c[0], c[1]])} cur={g.cat || 'startup'} />
        <Inp id="f-title" label="Goal title" v={g.title} ph="e.g. Launch my first app" />
        <label htmlFor="f-desc">Description or target</label>
        <textarea id="f-desc" name="f-desc" defaultValue={g.desc || ''} style={{ minHeight: 80 }} placeholder="What does done look like?" />
        <Inp id="f-date" label="Target date" type="date" v={g.date || dk(addDays(TODAY, 60))} />
        <Inp id="f-tip" label="Tip or action step" v={g.tip} ph="First small step" />
        <IcGrid list={GOAL_ICONS} cur={sh.icon || g.icon || 'rocket'} />
      </>
    );
  } else if (t === 'incgoal') {
    f = (
      <>
        <Inp id="f-amt" label="Target amount (₹)" type="number" v={S.goal.amount} min={1} />
        <Inp id="f-dl" label="Target deadline" type="date" v={S.goal.deadline} />
      </>
    );
  }
  return (
    <form id="sheet-form" noValidate key={sh.nonce} onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); submitSheet(new FormData(e.currentTarget)); }}>
      {f}
      {sh.err && <div className="err" role="alert">{sh.err}</div>}
      <button className="btn block" type="submit" style={{ marginTop: 20 }}>{LABELS[t](sh.id)}</button>
    </form>
  );
}

function Results({ q }: { q: string }) {
  q = q.trim().toLowerCase();
  if (!q) return <Empty>Type to search everything.</Empty>;
  const r: [string, any, string, string][] = [];
  tasksFor(TK).forEach((t: any) => { if (t.label.toLowerCase().indexOf(q) > -1) r.push(['task', t.id, t.label, 'Today · ' + t.time]); });
  S.notes.forEach((n: any) => { if ((n.title + ' ' + n.body).toLowerCase().indexOf(q) > -1) r.push(['note', n.id, n.title || 'Untitled', 'Note']); });
  S.goals.forEach((g: any) => { if (g.title.toLowerCase().indexOf(q) > -1) r.push(['goal', g.id, g.title, 'Goal']); });
  Object.keys(S.events).forEach((k) => S.events[k].forEach((e: any) => { if (e.title.toLowerCase().indexOf(q) > -1) r.push(['event', k, e.title, 'Event · ' + fdate(k)]); }));
  DATA.jobs.forEach((j: any) => { if (j.title.toLowerCase().indexOf(q) > -1) r.push(['job', j.id, j.title, 'Job · ' + j.company]); });
  if (!r.length) return <Empty>No matches for “{q}”.</Empty>;
  return (
    <>
      {r.slice(0, 12).map((x, i) => (
        <button key={i} className="row" onClick={() => A.go({ kind: x[0], id: x[1] })} style={{ width: '100%', textAlign: 'left' }}>
          <span className="grow"><span className="t" style={{ display: 'block' }}>{x[2]}</span><span className="s" style={{ display: 'block' }}>{x[3]}</span></span>
          <Ic n="chevR" s={16} />
        </button>
      ))}
    </>
  );
}

/** Renders the bottom sheet; keeps the last sheet mounted for 210 ms so it can slide out. */
export default function Layer() {
  const sh = ui.sheet;
  const last = useRef<any>(null);
  const [closing, setClosing] = useState(false);
  const fresh = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  if (sh) { if (last.current !== sh) fresh.current = true; last.current = sh; }

  useEffect(() => {
    if (sh) { setClosing(false); return; }
    if (!last.current) return;
    setClosing(true);
    const id = setTimeout(() => { last.current = null; setClosing(false); }, 210);
    return () => clearTimeout(id);
  }, [sh]);

  // Reset sheet body scroll when switching tabs
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [sh && sh.type]);

  // focus first field on non-touch devices
  useEffect(() => {
    if (!sh || (window.matchMedia && window.matchMedia('(pointer:coarse)').matches)) return;
    const id = setTimeout(() => {
      for (const i of sh.type === 'search' ? ['s-q'] : ['f-title', 'f-bal', 'f-amt', 'f-desc']) {
        const e = document.getElementById(i) as HTMLElement | null;
        if (e) { try { e.focus({ preventScroll: true }); } catch { e.focus(); } return; }
      }
    }, 260);
    return () => clearTimeout(id);
  }, [sh && sh.nonce]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && ui.sheet) A.close(); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);

  const cur = sh || last.current;
  const isFresh = fresh.current; fresh.current = false;
  const cls = isFresh && sh ? ' in' : '';
  const titleFn = cur && TITLES[cur.type] ? TITLES[cur.type] : () => 'New task';

  return (
    <div id="layer" className={closing && !sh ? 'out' : ''}>
      {cur && (
        <>
          <div className={'scrim' + (cls || (sh ? ' in' : ''))} onClick={() => A.close()} />
          {cur.type === 'search' ? (
            <div className={'sheet' + (cls || (sh ? ' in' : ''))} role="dialog" aria-modal="true" aria-label="Search">
              <div className="sheet-top">
                <div className="hd"><h2>Search</h2><button className="round sm" onClick={() => A.close()} aria-label="Close"><Ic n="x" s={20} /></button></div>
                <input type="search" id="s-q" placeholder="Tasks, notes, goals, events, jobs" autoComplete="off" aria-label="Search" defaultValue={cur.q || ''} onChange={(e) => { cur.q = e.target.value; render(); }} />
              </div>
              <div className="sheet-body res" id="s-res" style={{ marginTop: 14 }}><Results q={cur.q || ''} /></div>
            </div>
          ) : (
            <div className={'sheet' + (cur.chooser ? ' chooser-sheet' : '') + (cls || (sh ? ' in' : ''))} role="dialog" aria-modal="true" aria-label={titleFn(cur.id)}>
              <div className="sheet-top">
                <div className="hd"><h2>{titleFn(cur.id)}</h2><button className="round sm" onClick={() => A.close()} aria-label="Close"><Ic n="x" s={20} /></button></div>
                {cur.chooser && <Seg items={ADD_TYPES} cur={cur.type} onPick={(v) => A.stype({ v })} extra="scroll tabs-in" />}
              </div>
              <div className="sheet-body" ref={bodyRef}>
                <div key={cur.type} className="tab-pane">
                  <Form sh={cur} />
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
