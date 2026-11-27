import { useState } from 'react';
import { S, ui, DATA } from '../lib/core';
import { A } from '../lib/actions';
import { submitLogin } from '../lib/forms';
import { Ic, Badge } from '../components/ui';
import { Logo } from '../components/graphics';
import { isNative } from '../lib/native/platform';

const FEATS: [string, string, string, string][] = [
  ['calendar', '#1A73E8', 'Daily Task Tracker', 'Build a powerful daily routine with your own custom schedule. Track every task, habit and water intake.'],
  ['coins', '#0F9D58', 'Money Tracker', 'Log your daily balance, track growth towards your personal income goal, see charts and milestones.'],
  ['target', '#EA4335', 'Goal Builder', 'Set your income target, deadline, and track your progress with visual goal sliders.'],
  ['chart', '#F9AB00', 'Dashboard Analytics', 'Heatmaps, streak counters, category breakdowns and weekly trend graphs in one view.'],
  ['calendar', '#7C3AED', 'Indian Calendar', 'All 2026 Indian holidays, festivals and your personal events. Never miss a special day.'],
  ['timer', '#EA580C', 'Focus Timer', 'Built-in countdown timer for each task. Stay in deep work mode and ship more every day.'],
];

export function Landing() {
  return (
    <div className="land">
      <div className="logo"><Logo size={96} /></div>
      <h1>DayWin</h1>
      <p className="tag2">Win every day. Track goals, habits, money and more.</p>
      {FEATS.map((f) => (
        <div className="fcard" key={f[2]}>
          <Badge icon={f[0]} c={f[1]} />
          <div><b>{f[2]}</b><p>{f[3]}</p></div>
        </div>
      ))}
      <div style={{ display: 'grid', gap: 10, marginTop: 16 }}>
        {S.onboarded ? (
          <button className="btn block" onClick={() => A.openws()}>Open my workspace</button>
        ) : (
          <button className="btn block" onClick={() => A.wiz()}>Get started</button>
        )}
        {!isNative && (!S.onboarded || S.demo) && (
          <button className="btn ghost block" onClick={() => A.demo()}>{S.demo ? 'Reload demo data' : 'Continue in Demo Mode'}</button>
        )}
        {!S.onboarded && (
          <button className="btn ghost block" onClick={() => A.login()} style={{ background: 'transparent', border: '1.5px solid var(--line)' }}>Log in</button>
        )}
      </div>
      <p className="hint" style={{ textAlign: 'center', marginTop: 14 }}>No account required. Local offline data storage.</p>
    </div>
  );
}

export function Login() {
  return (
    <div className="land wiz">
      <div className="logo"><Logo size={72} /></div>
      <h1 style={{ fontSize: 30 }}>Welcome back</h1>
      <p className="tag2">Your data lives on this device. Enter your details to open your workspace.</p>
      <form noValidate onSubmit={(e) => { e.preventDefault(); submitLogin(new FormData(e.currentTarget)); }}>
        <label htmlFor="l-name">Full name</label>
        <input type="text" id="l-name" name="name" placeholder="Your full name" defaultValue={S.profile.name} autoComplete="off" />
        <label htmlFor="l-mail">Email</label>
        <input type="text" id="l-mail" name="mail" placeholder="you@example.com" defaultValue={S.profile.email} autoComplete="off" />
        {ui.err && <div className="err" role="alert">{ui.err}</div>}
        <button className="btn block" type="submit" style={{ marginTop: 20 }}>Continue</button>
      </form>
      {!isNative && <button className="btn ghost block" onClick={() => A.demo()} style={{ marginTop: 10 }}>Continue in Demo Mode</button>}
      <button className="btn block" onClick={() => A.landing()} style={{ background: 'transparent', color: 'var(--muted)', marginTop: 6 }}>Back</button>
    </div>
  );
}

export function Wizard() {
  const w = ui.wiz;
  // wizard fields live on ui.wiz so they survive re-renders; local state just forces the input to update
  const [, force] = useState(0);
  const set = (k: string, v: string) => { w[k] = v; force((n) => n + 1); };
  const powerCount = DATA.cr.filter((t: any) => t.cat !== 'Water').length;
  const Err = () => (ui.err ? <div className="err" role="alert">{ui.err}</div> : null);
  return (
    <div className="land wiz">
      <div className="logo"><Logo size={64} /></div>
      <h1 style={{ fontSize: 28 }}>Welcome to your Dashboard</h1>
      <p className="tag2">Let us set things up in 3 quick steps.</p>
      {w.step === 1 && (
        <>
          <h2 style={{ font: '700 20px var(--display)' }}>What should we call you?</h2>
          <p className="hint" style={{ marginBottom: 6 }}>This is how the app greets you every day.</p>
          <label htmlFor="w-name">Your name</label>
          <input type="text" id="w-name" value={w.name} onChange={(e) => set('name', e.target.value)} placeholder="Your name" autoComplete="off" />
          <Err />
        </>
      )}
      {w.step === 2 && (
        <>
          <h2 style={{ font: '700 20px var(--display)' }}>Set your income goal</h2>
          <p className="hint">The app tracks your progress toward this target.</p>
          <label htmlFor="w-amt">Target amount (₹)</label>
          <input type="number" id="w-amt" value={w.amount} min={1} onChange={(e) => set('amount', e.target.value)} />
          <label htmlFor="w-dl">Target deadline</label>
          <input type="date" id="w-dl" value={w.deadline} onChange={(e) => set('deadline', e.target.value)} />
          <Err />
        </>
      )}
      {w.step === 3 && (
        <>
          <h2 style={{ font: '700 20px var(--display)' }}>Choose your daily schedule</h2>
          <p className="hint" style={{ marginBottom: 12 }}>You can always change or customise it later.</p>
          <button className={'choice' + (w.mode === 'power' ? ' on' : '')} onClick={() => A.wmode({ v: 'power' })}>
            <b>Power Schedule</b>
            <p>{powerCount} daily tasks plus a 10-glass water plan. A separate Sunday routine is included.</p>
          </button>
          <button className={'choice' + (w.mode === 'custom' ? ' on' : '')} onClick={() => A.wmode({ v: 'custom' })}>
            <b>My own schedule</b>
            <p>Start empty and add your own tasks in My Schedule.</p>
          </button>
        </>
      )}
      <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
        {w.step > 1 ? (
          <button className="btn ghost" onClick={() => A.wback()} style={{ flex: 1 }}>Back</button>
        ) : (
          <button className="btn ghost" onClick={() => A.landing()} style={{ flex: 1 }}>Cancel</button>
        )}
        <button className="btn" onClick={() => A.wnext()} style={{ flex: 2 }}>{w.step === 3 ? 'Start winning' : 'Next'}</button>
      </div>
      <p className="stepno">Step {w.step} of 3</p>
    </div>
  );
}
