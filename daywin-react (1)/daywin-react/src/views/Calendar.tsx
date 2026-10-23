import { S, ui, TK, DOW, DOWL, MON, MONL, HOL, EVT, dk, parse, pad, to12, fdate, dayStats, hasData } from '../lib/core';
import { A } from '../lib/actions';
import { Ic, Sec, Empty } from '../components/ui';

export default function Calendar() {
  const y = ui.calY, mo = ui.calM, first = new Date(y, mo, 1), last = new Date(y, mo + 1, 0);
  const cells: JSX.Element[] = DOW.map((d, i) => <div key={'h' + i} className={'h' + (i === 0 ? ' sun' : '')}>{d[0]}</div>);
  for (let i = 0; i < first.getDay(); i++) cells.push(<button key={'b' + i} className="blank" tabIndex={-1} aria-hidden="true" />);
  for (let i = 1; i <= last.getDate(); i++) {
    const d = new Date(y, mo, i), k = dk(d);
    let col = 'transparent';
    if (k <= TK && hasData(k)) { const pc = dayStats(k).pct; col = pc >= 100 ? 'var(--ok)' : pc >= 70 ? '#1A73E8' : pc >= 40 ? '#F9AB00' : 'var(--danger)'; }
    cells.push(
      <button key={k} className={(k === ui.calSel ? 'sel ' : '') + (k === TK ? 'now' : '')} onClick={() => A.csel({ v: k })} aria-label={`${d.getDate()} ${MONL[mo]}${HOL[k] ? ', holiday' : ''}`}>
        {HOL[k] && <span className="hol" />}
        {(S.events[k] || []).length > 0 && <span className="ev" />}
        {i}
        <span className="pd" style={{ background: col }} />
      </button>
    );
  }
  const sk = ui.calSel, sd = parse(sk), st = dayStats(sk), hs: string[] = HOL[sk] || [], es: any[] = S.events[sk] || [];
  const mev: any[] = [], mh: any[] = [], pre = y + '-' + pad(mo + 1);
  Object.keys(S.events).sort().forEach((k) => { if (k.slice(0, 7) === pre) S.events[k].forEach((e: any) => mev.push({ k, e })); });
  Object.keys(HOL).sort().forEach((k) => { if (k.slice(0, 7) === pre) HOL[k].forEach((h: string) => mh.push({ k, h })); });
  const Ev = ({ c, t, s, right }: { c: string; t: string; s: string; right?: any }) => (
    <div className="evrow" style={{ ['--c' as any]: c }}><span className="bar2" /><div className="grow"><div className="t">{t}</div><div className="s">{s}</div></div>{right}</div>
  );
  return (
    <>
      <div className="top" style={{ marginBottom: 12 }}>
        <h1 className="h-title" style={{ flex: 1, margin: 0 }}>Calendar</h1>
        <div className="wknav">
          <button onClick={() => A.cm({ v: -1 })} aria-label="Previous month"><Ic n="chevL" s={16} /></button>
          <button className="today" onClick={() => A.ctoday()}>{MON[mo]} {y}</button>
          <button onClick={() => A.cm({ v: 1 })} aria-label="Next month"><Ic n="chevR" s={16} /></button>
        </div>
      </div>
      <div className="cal">{cells}</div>
      <div className="legend" style={{ justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap', margin: '10px 0 0' }}>
        <span><b className="dotc" style={{ ['--c' as any]: '#0F9D58' }} />Holiday</span>
        <span><b className="dotc" style={{ ['--c' as any]: '#9334E6' }} />Event</span>
        <span><b className="dotc" style={{ ['--c' as any]: 'var(--ok)' }} />100%</span>
        <span><b className="dotc" style={{ ['--c' as any]: '#F9AB00' }} />40%+</span>
      </div>
      <Sec title={`${DOWL[sd.getDay()]}, ${sd.getDate()} ${MON[sd.getMonth()]}`} right={<button className="btn sm" onClick={() => A.add({ v: 'event' })}><Ic n="plus" s={14} /> Event</button>} />
      <div className="list">
        {hs.map((h, i) => <Ev key={'h' + i} c="#0F9D58" t={h} s="Holiday" />)}
        {es.map((e) => {
          const open = ui.confirm === 'e' + e.id;
          return (
            <Ev key={e.id} c={EVT[e.type][1]} t={e.title} s={EVT[e.type][0] + (e.time ? ' · ' + to12(e.time) : '')}
              right={open ? <button className="btn danger sm" onClick={() => A.delevt({ id: e.id, k: sk })}>Delete</button>
                : <button className="menu-btn" onClick={() => A.askdel({ id: 'e' + e.id })} aria-label="Delete event"><Ic n="trash" s={17} /></button>} />
          );
        })}
        {!hs.length && !es.length && <div className="empty-note">No events on this day.</div>}
      </div>
      {(sk <= TK || hasData(sk)) && (
        <div className="evrow" style={{ marginTop: 10, ['--c' as any]: 'var(--lilac)' }}>
          <span className="bar2" />
          <div className="grow"><div className="t">{st.pct}% complete</div><div className="s">{st.d}/{st.n} tasks · {st.wd * 300} ml water</div></div>
          <button className="btn sm ghost" onClick={() => A.openday({ v: sk })}>Open day</button>
        </div>
      )}
      <Sec title="This month" />
      {mev.length || mh.length ? (
        <div className="list">
          {mh.map((x, i) => <Ev key={'mh' + i} c="#0F9D58" t={x.h} s={fdate(x.k)} />)}
          {mev.map((x) => <Ev key={x.e.id} c={EVT[x.e.type][1]} t={x.e.title} s={fdate(x.k) + ' · ' + EVT[x.e.type][0]} />)}
        </div>
      ) : <Empty>No events this month.</Empty>}
    </>
  );
}
