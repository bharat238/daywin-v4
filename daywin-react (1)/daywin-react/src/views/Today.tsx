import { Fragment } from 'react';
import {
  S, ui, DATA, TK, TODAY, WML, WGL, CC, RING_ORDER, DOW, DOWL, MON, MONL, HOL, dk, parse, addDays, tmin, tod,
  dayStats, isDone, yearStats, catPctFor, charFor, dayOfYear, groups, isCustom, waterFor,
} from '../lib/core';
import { A } from '../lib/actions';
import { Ic, Badge, Chk, Sec, Empty } from '../components/ui';
import { Rings, WaterBadge } from '../components/graphics';
import { isLocked } from '../lib/insights';
import HealthBanner from '../components/HealthBanner';

function TaskRow({ t, k, fut }: { t: any; k: string; fut: boolean }) {
  const on = isDone(t.id, k), open = ui.open === t.id, c = (CC as any)[t.cat] || CC.Other;
  const isX = (S.extras[k] || []).some((x: any) => x.id === t.id);
  const locked = isLocked(k, t);
  return (
    <div className={'trow' + (on ? ' done' : '') + (locked ? ' missed' : '')}>
      <div className="tline">
        <Badge icon={t.icon} c={c} />
        <button className="tmain" onClick={() => A.topen({ id: t.id })} aria-expanded={open}>
          <span className="tt">{t.label}</span>
          <span className="tm">
            <span>{t.time}</span>
            <span>{t.dur || ''}</span>
            <span className="cc"><i className="dotc" style={{ ['--c' as any]: c }} />{t.cat}</span>
            {locked && <span className="miss-tag">Missed</span>}
          </span>
        </button>
        <Chk on={on} disabled={fut || locked} label={locked ? 'Missed, locked: ' + t.label : (on ? 'Mark not done: ' : 'Mark done: ') + t.label} onClick={() => A.tog({ id: t.id, k })} />
      </div>
      {open && (
        <div className="tnote">
          {t.note ? t.note : 'No note for this task.'}
          <div className="acts">
            <button className="btn sm" onClick={() => A.focus({ id: t.id })}><Ic n="timer" s={16} /> Start focus</button>
            {isX && <button className="btn sm ghost" onClick={() => A.delx({ id: t.id, k })}>Delete</button>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Today() {
  const k = ui.sel, d = parse(k), st = dayStats(k), fut = k > TK, ys = yearStats(), name = S.profile.name || 'You', gs = groups();
  const TD = tod(), lead = k === TK ? 'Today' : DOWL[d.getDay()];
  const q = DATA.quotes[dayOfYear(k) % DATA.quotes.length];
  const week: Date[] = [];
  for (let i = 0; i < 7; i++) week.push(addDays(ui.weekStart, i));
  const hol: string[] = HOL[k] || [];
  const cp = catPctFor(k), vals = RING_ORDER.map((c) => ({ c: (CC as any)[c], p: cp[c] }));
  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  let next: any = null;
  st.ts.forEach((t: any) => { if (!next && !isDone(t.id, k) && (k !== TK || tmin(t.time) >= nowM - 30)) next = t; });
  if (!next) next = st.ts.filter((t: any) => !isDone(t.id, k))[0];
  const wat = waterFor(k);

  return (
    <>
      <div className="top">
        <div className="app-icon-header" aria-hidden="true">
          <img src="./icons/icon-192.v3.png" alt="DayWin" width={56} height={56} className="app-icon-img" draggable={false} />
        </div>
        <div className="hello"><b>{TD.g}, {name}</b><span>{lead} {d.getDate()} {MON[d.getMonth()]}</span></div>
        <button className="round" onClick={() => A.search()} aria-label="Search"><Ic n="search" s={22} /></button>
      </div>

      <HealthBanner />

      <div className="qcard">
        <small>Quote of the Day</small>
        <p>“{q.text}”</p>
        <cite>{q.author}</cite>
        {charFor(k) && <div className="shapes"><img src={charFor(k)} alt="" aria-hidden="true" decoding="async" /></div>}
      </div>

      <div className="sec" style={{ marginBottom: 0 }}>
        <h2>{MONL[ui.weekStart.getMonth()]} {ui.weekStart.getFullYear()}</h2>
        <div className="wknav">
          <button onClick={() => A.wk({ v: -1 })} aria-label="Previous week"><Ic n="chevL" s={16} /></button>
          <button className="today" onClick={() => A.today()}>Today</button>
          <button onClick={() => A.wk({ v: 1 })} aria-label="Next week"><Ic n="chevR" s={16} /></button>
        </div>
      </div>
      <div className="strip" role="group" aria-label="Pick a day">
        {week.map((x) => {
          const kk = dk(x), has = (S.events[kk] || []).length || HOL[kk];
          return (
            <button key={kk} className={'day' + (kk === k ? ' sel' : '') + (kk === TK ? ' now' : '') + (has ? ' has' : '')} onClick={() => A.sel({ v: kk })}
              aria-label={`${DOWL[x.getDay()]} ${x.getDate()} ${MON[x.getMonth()]}`} aria-pressed={kk === k}>
              <span className="mk" /><small>{DOW[x.getDay()]}</small><strong>{x.getDate()}</strong>
            </button>
          );
        })}
      </div>
      {hol.length > 0 && <div className="alert good" style={{ marginTop: 12 }}><span>{hol.join(' · ')}</span></div>}

      <div className="pcard" style={{ marginTop: 16 }}>
        <div className="rg" role="img" aria-label="Category progress rings"><Rings vals={vals} size={132} sw={9} /></div>
        <div className="kv">
          <div><small>Overall</small><b>{st.pct}%</b></div>
          <div><small>Tasks</small><b>{st.d}/{st.n}</b></div>
          <div><small>Streak</small><b>{ys.streak}d</b></div>
          <div><small>Water</small><b>{st.wd * WML}ml</b></div>
          <div><small>Perfect days</small><b>{ys.perfect}</b></div>
        </div>
      </div>

      <Sec title="Your plan" />
      <div className="tiles">
        {next ? (
          <div className="tile tall" style={{ background: 'var(--orange)' }}>
            <span className="tag">Up next</span>
            <h3>{next.label}</h3>
            <div className="meta">{next.time}<br />{next.dur || ''}<br />{next.cat}</div>
            <div className="coach">
              <button className="mini" onClick={() => A.focus({ id: next.id })} style={{ background: '#14141F', color: '#fff' }}><Ic n="timer" s={16} /> Focus</button>
            </div>
          </div>
        ) : (
          <div className="tile tall" style={{ background: 'var(--lime)' }}>
            <span className="tag">{st.n ? 'All done' : 'Rest'}</span>
            <h3>{st.n ? 'Perfect day. Every task checked off.' : 'No tasks for this day.'}</h3>
            <div className="meta">Keep the streak alive tomorrow.</div>
          </div>
        )}
        <div className="tile blue" style={{ background: 'var(--sky)' }}>
          <span className="tag">Water goal</span>
          <h3>{st.wd}/{st.wn}</h3>
          <div className="meta">{st.wd * WML} of {st.wn * WML} ml</div>
          <WaterBadge p={st.wn ? st.wd / st.wn : 0} />
        </div>
        <div className="tile quick" style={{ background: 'var(--pink)' }}>
          <button onClick={() => A.page({ v: 'notes' })} aria-label="Notes"><Ic n="note" s={20} /></button>
          <button onClick={() => A.page({ v: 'timer' })} aria-label="Focus timer"><Ic n="timer" s={20} /></button>
          <button onClick={() => A.page({ v: 'goals' })} aria-label="Goals and dreams"><Ic n="target" s={20} /></button>
        </div>
      </div>

      <Sec title={parse(k).getDay() === 0 && !isCustom() ? 'Sunday Water Intake' : 'Daily Water Intake'} right={<span className="lnk">{st.wd}/{st.wn} glasses</span>} />
      <div className="glasses">
        {wat.map((w: any, i: number) => {
          const on = isDone(w.id, k);
          return (
            <button key={w.id} className={on ? 'on' : ''} disabled={fut} onClick={() => A.tog({ id: w.id, k })} aria-pressed={on} aria-label={`Glass ${i + 1} at ${w.time}`}>
              <Ic n="droplets" s={20} /><em>{i + 1}</em><small>{WML} ml</small>
            </button>
          );
        })}
      </div>
      {st.wn > 0 && st.wd >= st.wn && <div className="banner">Water goal achieved. {(WGL * WML) / 1000} litres done.</div>}

      <Sec title="Tasks" right={<span className="lnk">{st.d} of {st.n} done</span>} />
      {!st.n && <Empty>No tasks yet. Open My Schedule to add some.</Empty>}
      {gs.map((g: any) => {
        const list = st.ts.filter((t: any) => {
          const gid = gs.some((x: any) => x[0] === t.group) ? t.group : gs[0][0];
          return gid === g[0];
        });
        if (!list.length) return null;
        const gd = list.filter((t: any) => isDone(t.id, k)).length;
        return (
          <Fragment key={g[0]}>
            <div className="grp"><h3><Ic n={g[2]} s={18} />{g[1]}</h3><span>{gd}/{list.length}</span></div>
            <div className="list">{list.map((t: any) => <TaskRow key={t.id} t={t} k={k} fut={fut} />)}</div>
          </Fragment>
        );
      })}
    </>
  );
}
