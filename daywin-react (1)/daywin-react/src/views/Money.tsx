import { S, ui, inr, fdate, moneyStats } from '../lib/core';
import { A } from '../lib/actions';
import { Ic, Badge, Sec, Empty } from '../components/ui';

function MoneyChart({ a }: { a: any[] }) {
  const pts = a.slice(-30);
  if (pts.length < 2) return <p className="hint" style={{ textAlign: 'center', padding: '30px 0' }}>Add two or more entries to see the growth chart.</p>;
  const W = 340, H = 170, pl = 44, pr = 10, pt = 14, pb = 26;
  const vs = pts.map((x) => x.bal);
  let mn = Math.min(...vs), mx = Math.max(...vs);
  const pad2 = (mx - mn) * 0.12 || 1;
  mn -= pad2; mx += pad2;
  const X = (i: number) => pl + ((W - pl - pr) * i) / (pts.length - 1);
  const Y = (v: number) => pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn));
  const line = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.bal).toFixed(1)).join('');
  const area = line + 'L' + X(pts.length - 1).toFixed(1) + ' ' + (H - pb) + 'L' + pl + ' ' + (H - pb) + 'Z';
  const lx = X(pts.length - 1), ly = Y(pts[pts.length - 1].bal);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Balance over the last ${pts.length} entries`}>
      {[0, 0.5, 1].map((f) => {
        const v = mn + (mx - mn) * f, y = Y(v);
        return (
          <g key={f}>
            <line x1={pl} x2={W - pr} y1={y.toFixed(1)} y2={y.toFixed(1)} stroke="var(--line)" strokeWidth={1} />
            <text x={pl - 6} y={(y + 3.5).toFixed(1)} textAnchor="end" fontSize={10}>{Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : Math.round(v)}</text>
          </g>
        );
      })}
      <path d={area} fill="var(--lilac)" opacity={0.28} />
      <path d={line} fill="none" stroke="var(--heat)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx.toFixed(1)} cy={ly.toFixed(1)} r={5} fill="var(--heat)" stroke="var(--card)" strokeWidth={2} />
      <text x={pl} y={H - 8} fontSize={10}>{fdate(pts[0].k).slice(0, -5)}</text>
      <text x={W - pr} y={H - 8} textAnchor="end" fontSize={10}>{fdate(pts[pts.length - 1].k).slice(0, -5)}</text>
    </svg>
  );
}

function MoneyDist({ a }: { a: any[] }) {
  if (a.length < 3) return null;
  const vs = a.map((x) => x.bal), mn = Math.min(...vs), mx = Math.max(...vs), bins = 6, w = (mx - mn) / bins || 1;
  const cnt = [0, 0, 0, 0, 0, 0];
  vs.forEach((v) => { cnt[Math.min(bins - 1, Math.floor((v - mn) / w))]++; });
  const m = Math.max(...cnt);
  return (
    <>
      <Sec title="Distribution" right={<span className="lnk">Entries by balance</span>} />
      <div className="bars" style={{ height: 120 }}>
        {cnt.map((c, i) => (
          <div className="c" key={i}>
            <div className="tr"><i style={{ height: Math.max(4, Math.round((c / m) * 100)) + '%', background: 'var(--lilac)' }} /></div>
            <small>{mn + w * i >= 1000 ? Math.round((mn + w * i) / 1000) + 'k' : Math.round(mn + w * i)}</small>
          </div>
        ))}
      </div>
    </>
  );
}

export default function Money() {
  const m: any = moneyStats();
  const head = (
    <>
      <div className="top" style={{ marginBottom: 6 }}>
        <h1 className="h-title" style={{ flex: 1, margin: 0 }}>Money</h1>
        <button className="btn sm" onClick={() => A.add({ v: 'money' })}><Ic n="plus" s={16} /> Add entry</button>
      </div>
      <p className="sub" style={{ marginBottom: 12 }}>Log your balance each day and watch it grow.</p>
    </>
  );
  if (!m.n) return (
    <>
      {head}
      <Empty>No entries yet. Add today’s balance to start tracking.</Empty>
      <div style={{ marginTop: 12 }}><button className="btn block" onClick={() => A.add({ v: 'money' })}>Add first entry</button></div>
    </>
  );
  const sg = (n: number) => (n >= 0 ? '+' : '−') + inr(Math.abs(n));
  return (
    <>
      {head}
      <div className="goalcard">
        <span style={{ fontSize: 13 }}>Current balance</span>
        <div className="big">{inr(m.cur)}</div>
        <div className="ln2"><span>Goal {inr(m.goal)}</span><span><b>{m.pct}%</b> reached</span></div>
        <div className="bar" role="progressbar" aria-valuenow={m.pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: m.pct + '%' }} /></div>
        <div className="ms">{[25, 50, 75, 100].map((p) => <span key={p} className={m.pct >= p ? 'on' : ''}>{p}%</span>)}</div>
      </div>
      <div className="tiles2">
        <div className="stat"><small>Days left</small><b>{m.left}</b></div>
        <div className="stat"><small>Need per day</small><b>{inr(m.perDay)}</b></div>
        <div className="stat"><small>Need per month</small><b>{inr(m.perMonth)}</b></div>
        <div className="stat">
          <small>vs yesterday</small>
          <b className={m.vs == null ? '' : m.vs >= 0 ? 'delta up' : 'delta dn'} style={{ fontSize: 20 }}>{m.vs == null ? '—' : sg(m.vs)}</b>
          <small>{m.vs == null ? 'Need 2 days' : m.vs >= 0 ? 'Money added' : 'Money spent'}</small>
        </div>
      </div>
      {m.left > 0 && m.remain > 0 ? (
        <div className="alert good" style={{ marginBottom: 12 }}>
          <span>Earn about {inr(m.perDay)} a day or {inr(m.perMonth)} a month to hit {inr(m.goal)} by {fdate(S.goal.deadline)}.</span>
          <button className="btn" onClick={() => A.add({ v: 'incgoal' })}>Edit</button>
        </div>
      ) : (
        <div className="alert good" style={{ marginBottom: 12 }}>
          <span>{m.remain <= 0 ? 'Goal reached. Time to set a bigger one.' : 'Deadline passed. Set a new deadline.'}</span>
          <button className="btn" onClick={() => A.add({ v: 'incgoal' })}>Edit</button>
        </div>
      )}
      <Sec title="Growth" right={<span className="lnk">Last 30 entries</span>} />
      <div className="mwrap"><MoneyChart a={m.a} /></div>
      <div className="tiles2" style={{ marginTop: 12 }}>
        <div className="stat"><small>Streak</small><b>{m.streak}d</b><small>Consecutive entries</small></div>
        <div className="stat"><small>Total growth</small><b>{sg(m.growth)}</b></div>
        <div className="stat"><small>Highest</small><b>{inr(m.hi.bal)}</b><small>{fdate(m.hi.k).slice(0, -5)}</small></div>
        <div className="stat"><small>Lowest</small><b>{inr(m.lo.bal)}</b><small>{fdate(m.lo.k).slice(0, -5)}</small></div>
        <div className="stat"><small>Weekly avg</small><b>{inr(m.wavg)}</b><small>{m.wn} entries</small></div>
        <div className="stat"><small>Monthly avg</small><b>{inr(m.mavg)}</b><small>{m.mn} entries</small></div>
      </div>
      <div className="tiles2"><div className="stat" style={{ gridColumn: 'span 2' }}><small>Yearly average</small><b>{inr(m.yavg)}</b></div></div>
      <MoneyDist a={m.a} />
      <Sec title="Daily Money Record" />
      <div className="list">
        {m.a.slice().reverse().slice(0, 30).map((x: any, i: number) => {
          const idx = m.a.length - 1 - i, prev = idx > 0 ? m.a[idx - 1].bal : null, dl = prev == null ? null : x.bal - prev, open = ui.confirm === 'm' + x.k;
          return (
            <div className="row mrow" key={x.k}>
              <Badge icon="coins" c="#0F9D58" />
              <div className="grow"><div className="t">{inr(x.bal)}</div><div className="s">{fdate(x.k)}{x.note ? ' · ' + x.note : ''}</div></div>
              {dl != null && <span className={'delta ' + (dl >= 0 ? 'up' : 'dn')}>{sg(dl)}</span>}
              {open ? (
                <button className="btn danger sm" onClick={() => A.delmoney({ id: x.k })}>Delete</button>
              ) : (
                <>
                  <button className="menu-btn" onClick={() => A.editmoney({ id: x.k })} aria-label="Edit entry"><Ic n="pen" s={17} /></button>
                  <button className="menu-btn" onClick={() => A.askdel({ id: 'm' + x.k })} aria-label="Delete entry"><Ic n="trash" s={17} /></button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
