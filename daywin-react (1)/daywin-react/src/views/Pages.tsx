import { Fragment } from 'react';
import type { FormEvent } from 'react';
import {
  S, ui, DATA, TK, TODAY, CC, NCOL, GCATS, G_CUSTOM, ROLES, DOWL, WGL,
  dk, parse, addDays, monOf, pad, tmin, fdate, inr, initials, durMin, tasksFor, isDone, yearStats, moneyStats, isCustom, gcat, ago, save,
} from '../lib/core';
import { A } from '../lib/actions';
import { render } from '../lib/store';
import { submitSkill, submitCert, submitFeedback } from '../lib/forms';
import { pwaManager, isStandalone } from '../lib/pwa';
import { toast } from '../lib/toast';
import { Ic, Badge, PageHead, Sec, Seg, Empty, ToggleRow, LinkRow } from '../components/ui';
import { Logo } from '../components/graphics';
import { useState } from 'react';
import { isNative } from '../lib/native/platform';
import { NativeHealth, BackupSection } from './NativeSettings';

const ncolor = (c?: string) => 'var(--n-' + (c || 'default') + ')';

/**
 * Chrome on Android (not Samsung Internet, Edge or Opera) shows the Chrome icon and site name on
 * a notification that comes from a browser tab. Installing DayWin gives it the DayWin badge and
 * name instead, so tell the user only where that actually applies.
 */
function chromeOnAndroid(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /Android/i.test(ua) && /Chrome\/\d/i.test(ua) && !/EdgA|OPR|SamsungBrowser|Firefox/i.test(ua);
}

/* ---------- NOTES ---------- */
function NotesList() {
  const q = ui.nq.trim().toLowerCase();
  const l = S.notes.filter((n: any) => !q || n.title.toLowerCase().indexOf(q) > -1 || n.body.toLowerCase().indexOf(q) > -1)
    .sort((a: any, b: any) => (Number(b.pinned) - Number(a.pinned)) || (b.updated - a.updated));
  if (!l.length) return <Empty>{q ? `No results for “${ui.nq}”.` : 'No notes yet. Tap + to create your first note.'}</Empty>;
  const card = (n: any) => (
    <button key={n.id} className="ncard" style={{ ['--bgc' as any]: ncolor(n.color) }} onClick={() => A.nopen({ id: n.id })}>
      <b>{n.title || 'Untitled'}</b><p>{n.body || 'Empty note'}</p><small>{n.pinned ? 'Pinned · ' : ''}{ago(n.updated)}</small>
    </button>
  );
  const pin = l.filter((n: any) => n.pinned), rest = l.filter((n: any) => !n.pinned);
  return (
    <>
      {pin.length > 0 && <><div className="lab">Pinned</div><div className="ncards">{pin.map(card)}</div></>}
      {rest.length > 0 && <>{pin.length > 0 && <div className="lab">All notes</div>}<div className="ncards">{rest.map(card)}</div></>}
    </>
  );
}

export function PageNotes() {
  if (ui.noteId) {
    const n = S.notes.filter((x: any) => x.id === ui.noteId)[0];
    if (!n) { ui.noteId = ''; return <PageNotes />; }
    const wc = n.body.trim() ? n.body.trim().split(/\s+/).length : 0, del = ui.confirm === 'n' + n.id;
    const edit = (k: string, v: string) => { n[k] = v; n.updated = Date.now(); save(); render(); };
    return (
      <>
        <div className="pagehead">
          <button className="round" onClick={() => A.nback()} aria-label="Back to notes"><Ic n="chevL" s={22} /></button>
          <h1 style={{ fontSize: 22 }}>Note</h1>
          <button className="round" onClick={() => A.npin()} aria-pressed={n.pinned} aria-label="Pin note" style={n.pinned ? { background: 'var(--sun)', borderColor: 'var(--sun)', color: '#14141F' } : undefined}><Ic n="pin" s={20} /></button>
        </div>
        <div className="neditor" id="neditor" style={{ ['--bgc' as any]: ncolor(n.color) }} key={n.id}>
          <input type="text" id="ne-title" defaultValue={n.title} onChange={(e) => edit('title', e.target.value)} placeholder="Untitled" aria-label="Note title" autoComplete="off" />
          <textarea id="ne-body" defaultValue={n.body} onChange={(e) => edit('body', e.target.value)} placeholder="Start writing" aria-label="Note body" />
        </div>
        <div className="chips" style={{ marginTop: 12 }}>
          {NCOL.map((c: string) => <button key={c} className={'pill-chip' + (n.color === c ? ' on' : '')} onClick={() => A.ncol({ v: c })} style={{ padding: '8px 12px' }}>{c[0].toUpperCase() + c.slice(1)}</button>)}
        </div>
        <p className="hint" id="ne-meta">{wc} words · Auto-saves as you type · Works offline</p>
        <div style={{ marginTop: 14 }}>
          {del ? (
            <div className="confirm"><span>Delete this note? This cannot be undone.</span>
              <button className="btn danger sm" onClick={() => A.ndel({ id: n.id })}>Delete</button>
              <button className="btn ghost sm" onClick={() => A.askdel({ id: '' })}>Cancel</button></div>
          ) : <button className="btn ghost block" onClick={() => A.askdel({ id: 'n' + n.id })}><Ic n="trash" s={16} /> Delete note</button>}
        </div>
      </>
    );
  }
  return (
    <>
      <PageHead title="Notes" right={<button className="round" onClick={() => A.add({ v: 'note' })} aria-label="New note"><Ic n="plus" s={22} /></button>} />
      <input type="search" id="nq" placeholder="Search notes" defaultValue={ui.nq} onChange={(e) => { ui.nq = e.target.value; render(); }} aria-label="Search notes" autoComplete="off" />
      <div id="nlist" style={{ marginTop: 14 }}><NotesList /></div>
    </>
  );
}

/* ---------- TIMER ---------- */
const RC = 2 * Math.PI * 104;
const fmtT = (s: number) => pad(Math.floor(s / 60)) + ':' + pad(s % 60);

export function PageTimer() {
  const T = ui.timer, all = tasksFor(TK), tasks = all.filter((t: any) => !isDone(t.id, TK) && durMin(t.dur) > 0), task = all.filter((t: any) => t.id === T.taskId)[0];
  const fm = S.focus[TK] || 0;
  let week = 0;
  for (let i = 0; i < 7; i++) week += S.focus[dk(addDays(TODAY, -i))] || 0;
  return (
    <>
      <PageHead title="Focus Timer" />
      <p className="sub">Countdown timers for each task.</p>
      <div className="tring">
        <svg viewBox="0 0 240 240" aria-hidden="true">
          <circle cx={120} cy={120} r={104} fill="none" stroke="var(--track)" strokeWidth={14} />
          <circle id="tm-arc" cx={120} cy={120} r={104} fill="none" stroke="var(--heat)" strokeWidth={14} strokeLinecap="round" strokeDasharray={RC.toFixed(1)} strokeDashoffset={(RC * (1 - T.left / T.total)).toFixed(1)} />
        </svg>
        <div className="mid"><b id="tm-t">{fmtT(T.left)}</b><span>{task ? task.label : 'Free focus session'}</span></div>
      </div>
      <div className="tcontrols">
        <button className="btn ghost" onClick={() => A.treset()} aria-label="Reset timer"><Ic n="reset" s={18} /> Reset</button>
        <button className="btn" onClick={() => A.ttoggle()} id="tm-btn" style={{ minWidth: 130 }}><Ic n={T.running ? 'pause' : 'play'} s={18} /> {T.running ? 'Pause' : T.left < T.total ? 'Resume' : 'Start'}</button>
      </div>
      <div className="presets">
        {[15, 25, 45, 60, 90].map((m) => <button key={m} className={'pill-chip' + (T.total === m * 60 && !T.taskId ? ' on' : '')} onClick={() => A.tpreset({ v: m })}>{m} min</button>)}
      </div>
      <div className="tiles2" style={{ marginTop: 16 }}>
        <div className="stat"><small>Focused today</small><b>{fm} min</b></div>
        <div className="stat"><small>Last 7 days</small><b>{Math.round(week / 6) / 10} h</b></div>
      </div>
      <Sec title="Pick a task" right={<span className="lnk">Timer uses its duration</span>} />
      {tasks.length ? (
        <div className="list">
          {tasks.slice(0, 12).map((t: any) => (
            <button key={t.id} className="row" onClick={() => A.ttask({ id: t.id })} style={{ textAlign: 'left', width: '100%', ...(T.taskId === t.id ? { borderColor: 'var(--ink)' } : {}) }}>
              <Badge icon={t.icon} c={(CC as any)[t.cat] || CC.Other} />
              <div className="grow"><div className="t">{t.label}</div><div className="s">{t.time} · {t.dur}</div></div>
              <Ic n="play" s={16} />
            </button>
          ))}
        </div>
      ) : <Empty>All tasks with a duration are done for today.</Empty>}
      {T.taskId && task && !isDone(task.id, TK) && T.left === 0 && (
        <div style={{ marginTop: 12 }}><button className="btn block" onClick={() => A.tog({ id: task.id, k: TK })}>Mark “{task.label}” done</button></div>
      )}
    </>
  );
}

/* ---------- GOALS ---------- */
export function PageGoals() {
  const g = S.goals.filter((x: any) => ui.gcat === 'all' || x.cat === ui.gcat), ys = yearStats();
  return (
    <>
      <PageHead title="Goals & Dreams" right={<button className="round" onClick={() => A.add({ v: 'goal' })} aria-label="Add goal"><Ic n="plus" s={22} /></button>} />
      <div className="goalcard">
        <span style={{ fontSize: 13 }}>Year progress</span>
        <div className="big">{ys.yearPct}%</div>
        <div className="ln2"><span>{S.goals.length} active goals</span><span>{Math.round(S.goals.reduce((s: number, x: any) => s + x.progress, 0) / Math.max(1, S.goals.length))}% average</span></div>
        <div className="bar"><i style={{ width: ys.yearPct + '%' }} /></div>
      </div>
      <div className="chips hs" style={{ marginTop: 0 }}>
        <button className={'pill-chip' + (ui.gcat === 'all' ? ' on' : '')} onClick={() => A.gfilter({ v: 'all' })}>All</button>
        {GCATS.map((c: any) => <button key={c[0]} className={'pill-chip' + (ui.gcat === c[0] ? ' on' : '')} onClick={() => A.gfilter({ v: c[0] })}>{c[1]}</button>)}
      </div>
      {!g.length && <Empty>No goals here yet. Tap + to add one.</Empty>}
      {g.map((x: any) => {
        const c = gcat(x.cat), sel = ui.selG === x.id, del = ui.confirm === 'g' + x.id;
        return (
          <Fragment key={x.id}>
            <button className={'pjc' + (sel ? ' sel' : '')} onClick={() => A.selg({ id: x.id })} aria-expanded={sel}>
              <div className="tabrow"><span className="tl"><span className="st">{c[1]}</span><span className="tr"><Ic n="trend" s={15} /></span></span><span className="by">Target {fdate(x.date).slice(0, -5)}</span></div>
              <div className="pjb">
                <span className="dots3" aria-hidden="true"><b /><b /><b /></span>
                <span className="thumb" style={{ color: c[2] }}><Ic n={x.icon} s={22} /></span>
                <span className="grow">
                  <span className="name" style={{ display: 'block' }}>{x.title}</span>
                  <span className="ln" role="progressbar" aria-valuenow={x.progress} aria-valuemin={0} aria-valuemax={100} style={{ display: 'block' }}><i style={{ width: x.progress + '%' }} /></span>
                </span>
              </div>
            </button>
            {sel && (
              <div className="pjd">
                <h3>Details about goal<b style={{ font: '800 20px var(--display)' }}>{x.progress}%</b></h3>
                {x.desc && <p style={{ fontSize: 13, color: '#C9C9D4', marginTop: 8, lineHeight: 1.5 }}>{x.desc}</p>}
                <div className="grid3">
                  <span>Category<b>{c[1].split(' / ')[0]}</b></span>
                  <span>Target date<b>{fdate(x.date).slice(0, -5)}</b></span>
                  <span>Days left<b>{Math.max(0, Math.ceil((+parse(x.date) - +TODAY) / 864e5))}</b></span>
                </div>
                {x.tip && <div className="foot" style={{ marginTop: 12 }}><span className="grow"><b style={{ font: '700 12px var(--display)' }}>Action step</b><br /><span style={{ color: '#B9B9C4' }}>{x.tip}</span></span></div>}
                <input type="range" className="range" min={0} max={100} step={5} value={x.progress} onChange={(e) => { x.progress = +e.target.value; save(); render(); }} aria-label={'Progress for ' + x.title} style={{ marginTop: 14 }} />
                <div className="mstones"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div>
                <div className="foot">
                  {del ? (
                    <>
                      <span className="grow">Delete this goal?</span>
                      <button className="bub del" onClick={() => A.delgoal({ id: x.id })} aria-label="Confirm delete"><Ic n="check" s={18} /></button>
                      <button className="bub" onClick={() => A.askdel({ id: '' })} aria-label="Cancel"><Ic n="x" s={18} /></button>
                    </>
                  ) : (
                    <>
                      <span className="grow">Drag to update progress</span>
                      <button className="bub del" onClick={() => A.askdel({ id: 'g' + x.id })} aria-label="Delete goal"><Ic n="trash" s={18} /></button>
                      <button className="bub" onClick={() => A.add({ v: 'goal', id: x.id })} aria-label="Edit goal"><Ic n="pen" s={18} /></button>
                    </>
                  )}
                </div>
              </div>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

/* ---------- SCHEDULE ---------- */
export function PageSchedule() {
  const head = (
    <>
      <PageHead title="My Schedule" right={<button className="round" onClick={() => A.add({ v: 'ctask' })} aria-label="Add task"><Ic n="plus" s={22} /></button>} />
      <p className="sub" style={{ marginBottom: 12 }}>Customise your daily tasks. They appear in Today.</p>
      <Seg items={[['power', 'Power Schedule'], ['custom', 'My Schedule']]} cur={S.sched.mode} onPick={(v) => A.smode({ v })} />
    </>
  );
  const Row = ({ t, right }: { t: any; right?: any }) => (
    <div className="row"><Badge icon={t.icon} c={(CC as any)[t.cat] || CC.Other} /><div className="grow"><div className="t">{t.label}</div><div className="s">{t.time} · {t.dur} · {t.cat}</div></div>{right}</div>
  );
  if (!isCustom()) {
    const wk = DATA.cr.filter((t: any) => t.cat !== 'Water'), sn = DATA.sun.filter((t: any) => t.cat !== 'Water');
    return (
      <>
        {head}
        <div className="sumcard" style={{ marginTop: 14 }}><span>Power Schedule is active</span><br /><b>{wk.length}</b> <span>weekday tasks and</span> <b>{sn.length}</b> <span>Sunday tasks, plus {WGL} water glasses a day.</span></div>
        <div className="list">
          <button className="btn block" onClick={() => A.copypower()}>Copy weekday tasks into My Schedule</button>
          <button className="btn ghost block" onClick={() => A.smode({ v: 'custom' })}>Switch to My Schedule</button>
        </div>
        <Sec title="Weekday preview" />
        <div className="list">{wk.slice(0, 8).map((t: any) => <Row key={t.id || t.label + t.time} t={t} />)}</div>
      </>
    );
  }
  return (
    <>
      {head}
      <div className="alert good" style={{ margin: '14px 0' }}><span>Want the Power Schedule instead?</span><button className="btn" onClick={() => A.smode({ v: 'power' })}>Use Template</button></div>
      {!S.sched.custom.length && <Empty>No custom tasks yet. Tap + to add your first task.</Empty>}
      {S.sched.custom.length > 0 && G_CUSTOM.map((g: any) => {
        const l = S.sched.custom.filter((t: any) => (G_CUSTOM.some((x: any) => x[0] === t.group) ? t.group : 'morning') === g[0]).sort((a: any, b: any) => tmin(a.time) - tmin(b.time));
        if (!l.length) return null;
        return (
          <Fragment key={g[0]}>
            <div className="grp"><h3><Ic n={g[2]} s={18} />{g[1]}</h3><span>{l.length}</span></div>
            <div className="list">
              {l.map((t: any) => {
                const open = ui.confirm === 't' + t.id;
                return <Row key={t.id} t={t} right={open ? <button className="btn danger sm" onClick={() => A.delctask({ id: t.id })}>Delete</button> : (
                  <>
                    <button className="menu-btn" onClick={() => A.add({ v: 'ctask', id: t.id })} aria-label="Edit task"><Ic n="pen" s={17} /></button>
                    <button className="menu-btn" onClick={() => A.askdel({ id: 't' + t.id })} aria-label="Delete task"><Ic n="trash" s={17} /></button>
                  </>
                )} />;
              })}
            </div>
          </Fragment>
        );
      })}
    </>
  );
}

/* ---------- JOBS ---------- */
const TIPS: [string, string, string][] = [['send', 'Apply to 10 roles a day', 'Volume wins early. Track each application.'], ['star', 'Lead with your best skill', 'Open every pitch with the strongest proof of work.'], ['note', 'Custom cover note always', 'Two lines about their product beat a template.'], ['code', 'Build before applying', 'A small live demo for the company stands out.'], ['user', 'LinkedIn headline matters', 'Say what you build and for whom.'], ['clock', 'Follow up after 3 days', 'One short message. Polite and specific.']];

export function PageJobs() {
  const l = DATA.jobs.filter((j: any) => ui.jobRole === 'all' || j.role === ui.jobRole);
  return (
    <>
      <PageHead title="Job Links" />
      <div className="salary"><div>
        <div style={{ font: '700 11px var(--display)', letterSpacing: '.1em', textTransform: 'uppercase' }}>Prompt engineer pay, India 2026</div>
        <div style={{ fontSize: 13, marginTop: 4 }}>Fresher <b>₹5–7 LPA</b> · Mid <b>₹12–18 LPA</b> · Senior <b>₹30 LPA+</b></div>
      </div></div>
      <div className="chips hs" style={{ marginTop: 0 }}>
        <button className={'pill-chip' + (ui.jobRole === 'all' ? ' on' : '')} onClick={() => A.jrole({ v: 'all' })}>All {DATA.jobs.length} roles</button>
        {Object.keys(ROLES).map((r) => <button key={r} className={'pill-chip' + (ui.jobRole === r ? ' on' : '')} onClick={() => A.jrole({ v: r })}>{(ROLES as any)[r].short}</button>)}
      </div>
      {l.map((j: any) => {
        const r = (ROLES as any)[j.role] || ROLES.ai, open = ui.jobOpen === j.id;
        return (
          <div className="jobc" style={{ ['--c' as any]: r.color }} key={j.id}>
            <button onClick={() => A.jopen({ id: j.id })} style={{ display: 'block', width: '100%', textAlign: 'left' }} aria-expanded={open}>
              <div className="r1"><div><div className="ti">{j.title}</div><div className="co">{j.company} · {j.type}</div></div><span className="match">{j.match}%</span></div>
              <div className="co" style={{ marginTop: 8, color: 'var(--ink)', fontWeight: 600 }}>{j.stipend} <span className="cc" style={{ marginLeft: 6 }}>{j.badge}</span></div>
            </button>
            {open && (
              <div className="jobx"><b style={{ color: 'var(--ink)' }}>Why this fits you:</b> {j.why}
                <div className="skl">{j.skills.map((s: string) => <span key={s}>{s}</span>)}</div>
                <a href={j.apply} target="_blank" rel="noopener noreferrer">Open listings <Ic n="link" s={15} /></a>
              </div>
            )}
          </div>
        );
      })}
      <Sec title="Job hunt tips" />
      <div className="list">{TIPS.map((t) => <div className="row" key={t[1]}><Badge icon={t[0]} c="#1A73E8" /><div className="grow"><div className="t">{t[1]}</div><div className="s">{t[2]}</div></div></div>)}</div>
    </>
  );
}

/* ---------- ROADMAP ---------- */
const P4 = [['Foundation', 'Lock in the daily routine. Finish the courses and tools you need.'], ['Build', 'Ship the main product. Add one visible feature every week.'], ['Launch', 'Get the first users and the first paid clients. Collect testimonials.'], ['Scale', 'Raise prices, automate delivery and reinvest in growth.']];
const RTIPS = [['rocket', 'Ship daily', 'One small shipped piece a day beats a big plan.'], ['coins', 'Log money every day', 'The habit makes the goal real.'], ['droplets', 'Protect the basics', 'Water, sleep and exercise fuel deep work.'], ['target', 'Cut goals to three', 'Focus on the few that move income.'], ['timer', 'Use the focus timer', '90 minutes of deep work, then a real break.'], ['trophy', 'Review every night', 'Tick the list, then plan tomorrow in 10 minutes.']];

export function PageRoadmap() {
  const amt = S.goal.amount, dl = S.goal.deadline, months = Math.max(1, Math.round((+parse(dl) - +TODAY) / 864e5 / 30.44)), m: any = moneyStats();
  const tabs = [['overview', 'Roadmap'], ['goals', 'Your goals'], ['week', 'This week'], ['tips', 'Pro tips']];
  const mon = monOf(TODAY);
  return (
    <>
      <PageHead title="Your Roadmap" />
      <p className="sub">{S.goals.length ? `Built around your ${S.goals.length} goal${S.goals.length > 1 ? 's' : ''} and ${inr(amt)} by ${fdate(dl)}.` : 'Add goals in Goals & Dreams to personalise this roadmap.'}</p>
      <div className="tabs2" role="tablist">
        {tabs.map((t) => <button key={t[0]} role="tab" aria-selected={ui.roadTab === t[0]} onClick={() => A.rtab({ v: t[0] })}>{t[1]}</button>)}
      </div>
      {ui.roadTab === 'overview' && (
        <>
          <div className="goalcard"><span style={{ fontSize: 13 }}>Your target breakdown</span><div className="big">{inr(amt)}</div>
            <div className="ln2"><span>Monthly avg {inr(amt / months)}</span><span>{months} months</span></div>
            <div className="bar"><i style={{ width: (m.n ? m.pct : 0) + '%' }} /></div></div>
          {P4.map((p, i) => {
            const a = Math.round((months * i) / 4), b = Math.round((months * (i + 1)) / 4);
            return <div className="phase" key={p[0]}><span className="n">{i + 1}</span><div><b>{p[0]}</b><p>Month {a + 1}{b > a + 1 ? ' to ' + b : ''}. {p[1]} Target about {inr((amt * (i + 1)) / 4)}.</p></div></div>;
          })}
        </>
      )}
      {ui.roadTab === 'goals' && (S.goals.length ? (
        <div className="list">
          {S.goals.map((x: any) => {
            const c = gcat(x.cat);
            return (
              <div className="row" key={x.id}><Badge icon={x.icon} c={c[2]} />
                <div className="grow"><div className="t">{x.title}</div><div className="s">{c[1]} · by {fdate(x.date)}</div><div className="bar" style={{ color: c[2] }}><i style={{ width: x.progress + '%' }} /></div></div>
                <b style={{ font: '800 15px var(--display)' }}>{x.progress}%</b></div>
            );
          })}
        </div>
      ) : <Empty>No goals added yet. Add goals and they appear here.</Empty>)}
      {ui.roadTab === 'week' && (
        <div className="list">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const d = addDays(mon, i), g = S.goals[i % Math.max(1, S.goals.length)];
            const txt = g ? (i === 6 ? `Review the week and update progress on "${g.title}".` : `Spend 90 focused minutes on "${g.title}".`) : 'Add a goal to get a plan for this day.';
            return <div className="row" key={i}><Badge icon="check-circle" c={dk(d) === TK ? '#0F9D58' : '#5F6368'} /><div className="grow"><div className="t">{DOWL[d.getDay()]}{dk(d) === TK ? ' (today)' : ''}</div><div className="s">{txt}</div></div></div>;
          })}
        </div>
      )}
      {ui.roadTab === 'tips' && <div className="list">{RTIPS.map((t) => <div className="row" key={t[1]}><Badge icon={t[0]} c="#1A73E8" /><div className="grow"><div className="t">{t[1]}</div><div className="s">{t[2]}</div></div></div>)}</div>}
    </>
  );
}

/* ---------- PROFILE ---------- */
export function PageProfile() {
  const p = S.profile, ys = yearStats();
  const F = ({ k, l, ph }: { k: string; l: string; ph: string }) => (
    <>
      <label htmlFor={'pf-' + k}>{l}</label>
      <input type="text" id={'pf-' + k} defaultValue={p[k] || ''} placeholder={ph} autoComplete="off" onChange={(e) => { p[k] = e.target.value; save(); }} />
    </>
  );
  const onSkill = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget; if (submitSkill(new FormData(f))) f.reset(); };
  const onCert = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget; if (submitCert(new FormData(f))) f.reset(); };
  return (
    <>
      <PageHead title="Profile" />
      <div className="prof"><div className="avatar" aria-hidden="true">{initials(p.name || 'You')}</div><h2 style={{ font: '800 22px var(--display)' }}>{p.name || 'Your name'}</h2><span className="sub">{p.role || 'Add your role'}</span></div>
      <div className="tiles3">
        <div className="stat"><small>Perfect days</small><b>{ys.perfect}</b></div>
        <div className="stat"><small>Streak</small><b>{ys.streak}d</b></div>
        <div className="stat"><small>Avg daily</small><b>{ys.avg}%</b></div>
      </div>
      <div className="settings">
        <F k="name" l="Full name" ph="Your name" /><F k="role" l="Role / title" ph="e.g. Frontend developer" /><F k="bio" l="Bio" ph="One line about you" />
        <F k="location" l="Location" ph="City, State" /><F k="phone" l="Phone" ph="Phone number" /><F k="website" l="Website / portfolio" ph="https://" />
        <F k="linkedin" l="LinkedIn URL" ph="https://linkedin.com/in/" /><F k="github" l="GitHub URL" ph="https://github.com/" />
      </div>
      <Sec title="Skills" />
      <div className="chips" style={{ marginTop: 0 }}>
        {p.skills.length ? p.skills.map((s: string, i: number) => <span className="chipx" key={s + i}>{s}<button onClick={() => A.skilldel({ v: i })} aria-label={'Remove ' + s}><Ic n="x" s={12} /></button></span>) : <span className="hint">No skills yet.</span>}
      </div>
      <form id="skill-form" onSubmit={onSkill} style={{ display: 'flex', gap: 8 }}>
        <input type="text" name="skill" placeholder="Add a skill" aria-label="New skill" autoComplete="off" />
        <button className="btn" type="submit" aria-label="Add skill" style={{ padding: '0 16px' }}><Ic n="plus" s={20} /></button>
      </form>
      <Sec title="Certificates" />
      <div className="list">
        {p.certs.length ? p.certs.map((c: any, i: number) => (
          <div className="row" key={c.id || i}><Badge icon="trophy" c="#F9AB00" />
            <div className="grow"><div className="t">{c.name}</div><div className="s">{c.issuer}{c.year ? ' · ' + c.year : ''}</div></div>
            <button className="menu-btn" onClick={() => A.certdel({ v: i })} aria-label="Remove certificate"><Ic n="trash" s={17} /></button></div>
        )) : <Empty>No certificates yet.</Empty>}
      </div>
      <form id="cert-form" onSubmit={onCert} style={{ marginTop: 10 }}>
        <div className="two"><input type="text" name="name" placeholder="Certificate name" aria-label="Certificate name" autoComplete="off" /><input type="text" name="issuer" placeholder="Issuer" aria-label="Issuer" autoComplete="off" /></div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}><input type="text" name="year" placeholder="Year" aria-label="Year" autoComplete="off" /><button className="btn" type="submit">Add</button></div>
      </form>
    </>
  );
}

/* ---------- SETTINGS + support ---------- */
function NotificationHealth() {
  const [syncing, setSyncing] = useState(false);
  const [sending, setSending] = useState(false);

  const permission = typeof Notification !== 'undefined' ? Notification.permission : 'not supported';
  const permissionColor = permission === 'granted' ? '#0F9D58' : permission === 'denied' ? '#EA4335' : '#F9AB00';

  const handleResync = async () => {
    setSyncing(true);
    try {
      const { syncReminders } = await import('../lib/notif/reminders');
      await syncReminders(true);
      toast('Reminders re-synced');
    } catch (e) {
      toast('Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleTest = async () => {
    setSending(true);
    try {
      const { sb, ensureUser } = await import('../lib/notif/supabase');
      const userId = await ensureUser();
      const today = new Date().toISOString().split('T')[0];
      const { error } = await sb.from('reminders').insert({
        user_id: userId,
        local_date: today,
        item_id: 'test-' + Date.now(),
        kind: 'task_due',
        fire_at: new Date(Date.now() + 60000).toISOString(),
        title: 'Test Reminder',
        body: 'This is a test notification',
        cat: 'Other',
      });
      if (error) throw error;
      toast('Test reminder sent (check in 1 minute)');
    } catch (e) {
      toast('Failed to send test');
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ marginTop: 16, padding: 12, background: 'var(--bg-sec)', borderRadius: 8, fontSize: 13 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <Ic n="activity" s={16} />
        <strong>Notification health</strong>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 12px', marginBottom: 10 }}>
        <span style={{ color: 'var(--sub)' }}>Permission:</span>
        <span style={{ color: permissionColor, textTransform: 'capitalize' }}>{permission}</span>
        <span style={{ color: 'var(--sub)' }}>Push subscription:</span>
        <span>Checking...</span>
        <span style={{ color: 'var(--sub)' }}>Last sync:</span>
        <span>Just now</span>
        <span style={{ color: 'var(--sub)' }}>Reminders today:</span>
        <span>Sync to see</span>
        <span style={{ color: 'var(--sub)' }}>Next 7 days:</span>
        <span>Sync to see</span>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button className="btn sm" onClick={handleResync} disabled={syncing}>
          {syncing ? 'Syncing...' : 'Re-sync now'}
        </button>
        <button className="btn ghost sm" onClick={handleTest} disabled={sending}>
          {sending ? 'Sending...' : 'Send test'}
        </button>
      </div>
      <p className="sub" style={{ margin: '8px 0 4px', fontSize: 12 }}>
        Tip: Set Chrome/DayWin battery to Unrestricted and turn off "Pause app activity if unused".
      </p>
      <p className="sub" style={{ margin: 0, fontSize: 12 }}>
        Reminders are planned for the next 7 days each time you open DayWin.
      </p>
    </div>
  );
}

export function PageSettings() {
  return (
    <>
      <PageHead title="Settings" />
      <p className="sub" style={{ marginBottom: 14 }}>Customise your workspace.</p>
      <div className="lab" style={{ marginTop: 0 }}>Preferences</div>
      <ToggleRow icon="moon" title="Dark Mode" sub="Switch between light and dark" on={S.settings.theme === 'dark'} onClick={() => A.tdark()} />
      <ToggleRow icon="target" title="Strict mode" sub="Untouched tasks lock as missed when their time ends, so your history stays honest" on={S.settings.strict !== false} onClick={() => A.tstrict()} />
      {!isNative && <ToggleRow icon="sparkles" title="Dynamic App Icon" sub="Show live progress rings in the browser tab icon" on={S.settings.dynIcon} onClick={() => A.ticon()} />}
      {!isNative && <LinkRow
        icon="download"
        color="var(--lilac)"
        title="Install DayWin"
        sub={pwaManager.isInstalled() ? "DayWin is installed on this device" : "Add to home screen or desktop"}
        onClick={() => {
          if (!pwaManager.isInstalled()) {
            pwaManager.openPrompt();
          } else {
            toast('DayWin is already installed');
          }
        }}
      />}
      {isNative
        ? <LinkRow icon="bell" color="#6C5CE7" title="Notifications" sub="Always on. Allowed or blocked in Android settings" onClick={() => A.tnotif()} />
        : <ToggleRow icon="bell" title="Notifications" sub="In-app reminders, plus browser notifications once you allow them" on={S.settings.notif} onClick={() => A.tnotif()} />}
      {!isNative && !isStandalone() && chromeOnAndroid() && <p className="sub" style={{ margin: '6px 0 0 2px' }}>Install DayWin to your home screen for DayWin-branded notifications.</p>}
      {isNative ? <NativeHealth /> : (S.settings.notif && <NotificationHealth />)}
      <BackupSection />
      <div className="lab">Goal</div>
      <LinkRow icon="coins" color="#0F9D58" title="Income Goal" sub={inr(S.goal.amount) + ' by ' + fdate(S.goal.deadline)} onClick={() => A.add({ v: 'incgoal' })} />
      <LinkRow icon="user" color="#1A73E8" title="Edit Profile" sub={S.profile.name || 'Add your details'} onClick={() => A.page({ v: 'profile' })} />
      <div className="lab">Support</div>
      <LinkRow icon="help" color="#0F9D58" title="Help Center" sub="FAQ and contact" onClick={() => A.page({ v: 'help' })} />
      <LinkRow icon="shield" color="#9334E6" title="Privacy Policy" sub="Data security and privacy info" onClick={() => A.page({ v: 'privacy' })} />
      <LinkRow icon="send" color="#E8710A" title="Send Feedback" sub="Share your thoughts and rate us" onClick={() => A.page({ v: 'feedback' })} />
      <LinkRow icon="info" color="#1A73E8" title="About App" sub="App info, version and features" onClick={() => A.page({ v: 'about' })} />
      {S.demo && <div className="alert" style={{ margin: '16px 0 10px' }}><span>You are using Local Demo Mode. Demo records are saved on this device only.</span></div>}
      <div style={{ marginTop: 16 }}>
        {ui.confirm === 'logout' ? (
          <div className="confirm"><span>Return to the start screen? Your data stays on this device.</span>
            <button className="btn danger sm" onClick={() => A.logout()}>{S.demo ? 'Exit' : 'Log out'}</button>
            <button className="btn ghost sm" onClick={() => A.askdel({ id: '' })}>Cancel</button></div>
        ) : (
          <button className="setrow" onClick={() => A.askdel({ id: 'logout' })} style={{ color: 'var(--danger)' }}>
            <Badge icon="logout" c="#EA4335" />
            <div className="grow"><div className="t" style={{ color: 'var(--danger)' }}>{S.demo ? 'Exit Demo Mode' : 'Log Out'}</div><div className="s">Return to the start screen</div></div>
          </button>
        )}
        {ui.confirm === 'reset' ? (
          <div className="confirm"><span>Erase all DayWin data on this device?</span>
            <button className="btn danger sm" onClick={() => A.resetall()}>Erase</button>
            <button className="btn ghost sm" onClick={() => A.askdel({ id: '' })}>Cancel</button></div>
        ) : <button className="btn ghost block" onClick={() => A.askdel({ id: 'reset' })} style={{ marginTop: 6 }}>Erase all data</button>}
      </div>
      <p className="hint" style={{ textAlign: 'center', marginTop: 16 }}>DayWin · Version 1.0</p>
    </>
  );
}

const FAQ = [['How do I track my daily tasks?', 'Open the Today tab. Your tasks are grouped by time block. Tap the circle to mark one done. Progress saves automatically.'], ['How does the water tracker work?', 'Today shows 10 glasses of 300 ml, a 3 litre daily goal. Tap each glass as you drink it.'], ['What is a Perfect Day?', 'A day where you finish 100% of your tasks, not counting water. Perfect days are counted in your dashboard and shown green in the calendar.'], ['How do I set and track my goals?', 'Open More, then Goals & Dreams. Add a goal and drag its slider to update progress.'], ['Can I view past days?', 'Yes. Use the week strip on Today, or tap a date in the Calendar and choose Open day.'], ['How does the Focus Timer work?', 'Open the Timer, pick a task or a preset, and press Start. Finished sessions add to your focused minutes.']];

export function PageHelp() {
  return (
    <>
      <PageHead title="Help Center" />
      <div className="alert good" style={{ marginBottom: 14 }}><span>Need something else? Send us feedback and we will read it.</span><button className="btn" onClick={() => A.page({ v: 'feedback' })}>Send</button></div>
      <Sec title="Frequently Asked Questions" />
      {FAQ.map((f, i) => (
        <div className="faq" key={i}>
          <button onClick={() => A.faq({ v: i })} aria-expanded={ui.faq === i}>{f[0]}<Ic n={ui.faq === i ? 'chevD' : 'chevR'} s={16} /></button>
          {ui.faq === i && <p>{f[1]}</p>}
        </div>
      ))}
    </>
  );
}

export function PagePrivacy() {
  return (
    <>
      <PageHead title="Privacy Policy" />
      <div className="prose">
        <p>DayWin v1.0 privacy and security policy.</p>
        <h3>Your data stays with you</h3><p>Tasks, money entries, goals, notes and events are saved in this browser on your device. Nothing is sent to a server.</p>
        <h3>No tracking</h3><p>The app has no analytics and no ads. Links to job sites open in a new tab and are governed by those sites.</p>
        <h3>You are in control</h3><p>Erase all data any time from Settings. Clearing site data in your browser also removes everything.</p>
        <h3>Backups</h3><p>Because data is local, it does not sync between devices. Clearing browser data cannot be undone.</p>
      </div>
    </>
  );
}

export function PageFeedback() {
  if (ui.fbDone) return (
    <>
      <PageHead title="Send Feedback" />
      <div className="sumcard" style={{ marginTop: 12 }}><b style={{ fontSize: 26 }}>Thank you</b><br /><span>Your feedback was saved on this device.</span></div>
      <button className="btn block" onClick={() => A.fbback()}>Back to Settings</button>
    </>
  );
  return (
    <>
      <PageHead title="Send Feedback" />
      <form id="fb-form" noValidate onSubmit={(e) => { e.preventDefault(); submitFeedback(new FormData(e.currentTarget)); }}>
        <label htmlFor="fb-name">Your name</label><input type="text" id="fb-name" name="name" defaultValue={S.profile.name} autoComplete="off" />
        <label htmlFor="fb-mail">Email</label><input type="text" id="fb-mail" name="mail" defaultValue={S.profile.email} autoComplete="off" />
        <div className="lab">Rate your experience</div>
        <div className="stars" role="group" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} className={ui.fbRate >= n ? 'on' : ''} onClick={() => A.rate({ v: n })} aria-label={n + ' star' + (n > 1 ? 's' : '')} aria-pressed={ui.fbRate === n}><Ic n="star" s={20} /></button>)}
        </div>
        <label htmlFor="fb-text">Your feedback</label><textarea id="fb-text" name="text" placeholder="Tell us what to improve" />
        {ui.err && <div className="err" role="alert">{ui.err}</div>}
        <button className="btn block" type="submit" style={{ marginTop: 18 }}>Submit</button>
      </form>
    </>
  );
}

export function PageAbout() {
  return (
    <>
      <PageHead title="About App" />
      <div className="land" style={{ paddingTop: 6 }}><div className="logo"><Logo size={80} /></div><h1 style={{ fontSize: 30 }}>DayWin</h1><p className="tag2" style={{ marginBottom: 14 }}>Version 1.0 · Personal Growth Tracker</p></div>
      <div className="prose"><h3>Features include</h3>
        <ul style={{ paddingLeft: 18 }}>
          <li>Daily task tracking with 50+ organised tasks</li><li>Water intake monitoring, 10 glasses, 3 L daily goal</li><li>Dashboard with progress charts and heatmap</li>
          <li>Interactive calendar with Indian holidays and events</li><li>Focus timer for productive work sessions</li><li>Goal tracking with milestone sliders</li>
          <li>Money tracker with income goal and milestones</li><li>Notes, job links, roadmap and profile</li>
        </ul></div>
    </>
  );
}
