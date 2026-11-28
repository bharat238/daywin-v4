import { Fragment } from 'react';
import {
  S, ui, TK, TODAY, WML, CC, CATS, DOW, MON, dk, addDays, sow, monOf, fdate, inr, dayStats, hasData, yearStats, catPctFor, catStats,
  groups, moneyStats, CAT_ICON, dayCatMap, catDayVal, rateCat, resetCatCache,
} from '../lib/core';
import { A } from '../lib/actions';
import { Ic, Seg, Sec } from '../components/ui';
import { SegRing } from '../components/graphics';
import { reality, heatmap, HEAT_DAYS } from '../lib/insights';

function heatLevel(v: number | null) { return v == null ? 'out' : v >= 1 ? 'l4' : v >= 0.7 ? 'l3' : v >= 0.4 ? 'l2' : v > 0 ? 'l1' : ''; }

function HeatGrid({ fn, weeks, color, sub }: { fn: (k: string) => number | null; weeks: number; color: string; sub: string }) {
  const start = addDays(sow(TODAY), -7 * (weeks - 1));
  const cells: JSX.Element[] = [], marks: [number, number][] = [];
  let lastM = -1;
  for (let w = 0; w < weeks; w++) {
    const d0 = addDays(start, w * 7), m = d0.getMonth();
    if (m !== lastM) { marks.push([w, m]); lastM = m; }
    for (let r = 0; r < 7; r++) {
      const k = dk(addDays(start, w * 7 + r)), v = fn(k), cls = heatLevel(v);
      cells.push(
        <button key={k} className={cls + (k === TK ? ' today' : '') + (ui.hsel === sub + k ? ' pick' : '')} onClick={() => A.hcell({ v: sub + k })}
          tabIndex={v == null ? -1 : undefined} aria-hidden={v == null ? true : undefined} aria-label={`${fdate(k)} ${Math.round((v || 0) * 100)}%`} />
      );
    }
  }
  const labels: JSX.Element[] = [];
  marks.forEach((mk, i) => {
    const nxt = marks[i + 1];
    if (nxt && nxt[0] - mk[0] < 3) return;
    if (!nxt && weeks - mk[0] < 3) return;
    labels.push(<span key={i} style={{ gridColumn: mk[0] + 1 }}>{MON[mk[1]]}</span>);
  });
  return (
    <div className="hm2" style={{ ['--c' as any]: color, ['--w' as any]: weeks }}>
      <div className="hml">{labels}</div>
      <div className="hmg">{cells}</div>
    </div>
  );
}

function HmInfo({ sub, label }: { sub: string; label: (k: string, s: any) => string }) {
  if (!ui.hsel || ui.hsel.indexOf(sub) !== 0) return <p className="hint hmi">Tap a square to see the day.</p>;
  const k = ui.hsel.slice(sub.length), st = dayStats(k);
  return <p className="hint hmi"><b style={{ color: 'var(--ink)' }}>{fdate(k)}</b> · {label(k, st)}</p>;
}

function StatToday() {
  const st = dayStats(TK), y = dayStats(dk(addDays(TODAY, -1))), cp = catPctFor(TK), diff = st.pct - y.pct, ys = yearStats();
  const vals = CATS.map((c) => ({ c: (CC as any)[c], p: cp[c], i: CAT_ICON[c] }));
  const cs = catStats(7), rem = st.n - st.d, fm = (S.focus && S.focus[TK]) || 0, gs = groups(), mo: any = moneyStats();
  const pend = st.ts.filter((t: any) => !(S.done[TK] && S.done[TK][t.id])).slice(0, 4);
  const ranked = CATS.filter((c) => cs[c].n).sort((a, b) => cs[b].p - cs[a].p);
  const bc = ranked[0], wc = ranked[ranked.length - 1];
  return (
    <>
      <div className="ringwrap2">
        <SegRing vals={vals} />
        <div className="mid"><b>{st.pct}<i>%</i></b><span>{st.n ? `${st.d} of ${st.n} tasks done today` : 'No tasks scheduled today'}</span></div>
      </div>
      <div className="actions">
        <button className="btn" onClick={() => A.add({ v: 'task' })}>Add task</button>
        <button className="btn ghost" onClick={() => A.stab({ v: 'weekly' })}>Weekly view</button>
      </div>
      {diff < 0 ? (
        <div className="alert"><span>Your score dropped {Math.abs(diff)}% compared to yesterday.</span><button className="btn" onClick={() => A.tab({ v: 'today' })}>Check tasks</button></div>
      ) : (
        <div className="alert good"><span>{diff > 0 ? `Your score is up ${diff}% on yesterday.` : 'Same pace as yesterday. Keep going.'}</span><button className="btn" onClick={() => A.tab({ v: 'today' })}>Check tasks</button></div>
      )}
      <div className="sec" style={{ marginTop: 22 }}><h2>Summary</h2><span className="lnk">Last 7 days</span></div>
      <div className="bars" style={{ height: 170 }}>
        {CATS.map((c) => {
          const p = cs[c].p;
          return (
            <div className="c" key={c}>
              <div className="tr" role="img" aria-label={`${c} ${p}%`}><i style={{ height: Math.max(p, 3) + '%', background: (CC as any)[c] }} /></div>
              <small style={{ color: 'var(--ink)', fontWeight: 600 }}>{p}%</small>
              <span style={{ color: (CC as any)[c] }}><Ic n={CAT_ICON[c]} s={14} /></span>
            </div>
          );
        })}
      </div>
      <div className="tiles3b" style={{ marginTop: 18 }}>
        <div className="stat"><small>Done</small><b>{st.d}</b></div>
        <div className="stat"><small>Remaining</small><b>{rem}</b></div>
        <div className="stat"><small>Focus</small><b>{fm}m</b></div>
      </div>
      <div className="tiles2">
        <div className="stat"><small>Streak</small><b>{ys.streak} days</b></div>
        <div className="stat"><small>Perfect days</small><b>{ys.perfect}</b></div>
        <div className="stat"><small>Best streak</small><b>{ys.best} days</b></div>
        <div className="stat"><small>Year average</small><b>{ys.avg}%</b></div>
      </div>
      <div className="sec"><h2>Time blocks</h2><span className="lnk">Today</span></div>
      {gs.map((g: any) => {
        const list = st.ts.filter((t: any) => (gs.some((x: any) => x[0] === t.group) ? t.group : gs[0][0]) === g[0]);
        if (!list.length) return null;
        const gd = list.filter((t: any) => S.done[TK] && S.done[TK][t.id]).length, p = Math.round((gd / list.length) * 100);
        return (
          <div className="bk" key={g[0]}>
            <div className="h"><span><Ic n={g[2]} s={18} />{g[1]}</span><em>{gd}/{list.length} · {p}%</em></div>
            <div className="tr2"><i style={{ width: p + '%' }} /></div>
          </div>
        );
      })}
      <div className="sec"><h2>Still to do</h2><span className="lnk">{rem} left</span></div>
      {pend.length ? pend.map((t: any) => (
        <div className="nx" key={t.id}><span className="tm">{t.time}</span><b>{t.label}</b><small>{t.cat}</small></div>
      )) : <div className="alert good"><span>{st.n ? 'Every task is done. Great day.' : 'Nothing scheduled today.'}</span></div>}
      <div className="sec"><h2>Water</h2><span className="lnk">{st.wd}/{st.wn} glasses</span></div>
      <div className="bk">
        <div className="h"><span><Ic n="droplets" s={18} />Hydration</span><em>{st.wd * WML} of {st.wn * WML} ml</em></div>
        <div className="wdots">{Array.from({ length: st.wn }, (_, i) => <i key={i} className={i < st.wd ? 'on' : ''} />)}</div>
      </div>
      {ranked.length > 0 && (
        <>
          <div className="sec"><h2>Weekly insight</h2><span className="lnk">Last 7 days</span></div>
          <div className="tiles2">
            <div className="stat"><small>Strongest</small><b style={{ color: (CC as any)[bc] }}>{bc}</b><small>{cs[bc].p}% done</small></div>
            <div className="stat"><small>Needs focus</small><b style={{ color: (CC as any)[wc] }}>{wc}</b><small>{cs[wc].p}% done</small></div>
          </div>
        </>
      )}
      {mo.n > 0 && (
        <>
          <div className="sec"><h2>Money snapshot</h2><button className="lnk" onClick={() => A.tab({ v: 'money' })} style={{ background: 'none', border: 0 }}>Open</button></div>
          <div className="tiles2">
            <div className="stat"><small>Current balance</small><b>{inr(mo.cur)}</b></div>
            <div className="stat"><small>Total growth</small><b>{mo.growth >= 0 ? '+' : '−'}{inr(Math.abs(mo.growth))}</b></div>
          </div>
        </>
      )}
    </>
  );
}

function StatWeekly() {
  const mon = addDays(monOf(TODAY), ui.statOff * 7), days: Date[] = [];
  for (let i = 0; i < 7; i++) days.push(addDays(mon, i));
  let tp = 0, tn = 0;
  const cols = days.map((d) => { const k = dk(d), s = dayStats(k), fut = k > TK; if (!fut && hasData(k)) { tp += s.pct; tn++; } return { k, s, fut }; });
  const pct = tn ? Math.round(tp / tn) : 0;
  return (
    <>
      <div className="rangebar">
        <div className="prog"><b>{pct}%</b><span>Total<br />progress</span></div>
        <div className="wknav">
          <button onClick={() => A.soff({ v: -1 })} aria-label="Previous week"><Ic n="chevL" s={16} /></button>
          <span className="pill-chip" style={{ padding: '7px 12px', fontSize: 13 }}>{MON[days[0].getMonth()]} {days[0].getDate()} – {days[6].getDate()}</span>
          <button onClick={() => A.soff({ v: 1 })} aria-label="Next week"><Ic n="chevR" s={16} /></button>
        </div>
      </div>
      <div className="blk2" role="img" aria-label="Task completion per day this week">
        {cols.map((c) => {
          const f = c.fut ? 0 : Math.round(c.s.pct / 20);
          return (
            <div className={'col' + (c.k === TK ? ' today' : '')} key={c.k}>
              {[0, 1, 2, 3, 4].map((j) => <div key={j} className={'bl' + (j >= 5 - f ? ' on' : '') + (j === 0 ? ' lbl' : '')}>{j === 0 ? (c.fut ? '–' : c.s.pct + '%') : ''}</div>)}
            </div>
          );
        })}
      </div>
      <div className="days" style={{ marginBottom: 8 }}>
        {days.map((d) => <span key={d.getTime()} style={dk(d) === TK ? { color: 'var(--ink)', fontWeight: 700 } : undefined}>{DOW[d.getDay()]}</span>)}
      </div>
      <div className="sec"><h2>Categories this week</h2></div>
      {CATS.map((c) => {
        let tn2 = 0, td = 0;
        days.forEach((d) => { const e = dayCatMap(dk(d))[c]; if (e && dk(d) <= TK) { tn2 += e.n; td += e.d; } });
        return (
          <div className="habit-card" style={{ ['--c' as any]: (CC as any)[c] }} key={c}>
            <header><span><span style={{ color: (CC as any)[c] }}><Ic n={CAT_ICON[c]} s={18} /></span>{c}</span><span className="r">{td}/{tn2} tasks</span></header>
            <div className="wk">
              {days.map((d) => {
                const k = dk(d), v = catDayVal(k, c), has = dayCatMap(k)[c], cls = !has ? 'na' : v == null ? '' : v >= 0.5 ? 'on' : 'miss';
                return (
                  <div key={k}>
                    {DOW[d.getDay()]}
                    {!has ? <span className="dot na" aria-label="No tasks" /> : v == null ? <span className="dot" aria-label="Upcoming" /> : (
                      <span className={'dot ' + cls} aria-label={Math.round(v * 100) + '%'} style={v > 0 && v < 0.5 ? { borderColor: 'var(--c)' } : undefined}>{cls === 'on' && <Ic n="check" s={15} />}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}

function StatOverall() {
  const ys = yearStats();
  let ov = 0, od = 0, total = 0;
  for (let i = 0; i < 30; i++) { const k = dk(addDays(TODAY, -i)), s = dayStats(k); if (hasData(k)) { ov += s.n; od += s.d; } }
  Object.keys(S.done).forEach((k) => { total += Object.keys(S.done[k]).filter((id) => !/^s?w\d/.test(id)).length; });
  const W = 26;
  return (
    <>
      <div className="sec" style={{ marginTop: 16 }}><h2>Summary</h2></div>
      <div className="tiles2">
        <div className="stat"><small>Current streak</small><b>{ys.streak} days</b></div>
        <div className="stat"><small>Success rate</small><b>{ov ? Math.round((od / ov) * 100) : 0}%</b></div>
        <div className="stat"><small>Best streak</small><b>{ys.best} days</b></div>
        <div className="stat"><small>Completed tasks</small><b>{total}</b></div>
      </div>
      <div className="tiles2">
        <div className="stat"><small>Perfect days</small><b>{ys.perfect}</b></div>
        <div className="stat"><small>Avg daily</small><b>{ys.avg}%</b></div>
      </div>
      <div className="habit-card hmcard">
        <header><span><Ic n="check-circle" s={18} />All tasks</span><span className="r">Last {W} weeks</span></header>
        <HeatGrid fn={(k) => (k > TK ? null : hasData(k) ? dayStats(k).pct / 100 : 0)} weeks={W} color="var(--heat)" sub="a" />
        <HmInfo sub="a" label={(k, s) => `${s.pct}% · ${s.d}/${s.n} tasks`} />
        <div className="legend">Less <i /><i className="l1" /><i className="l2" /><i className="l3" /><i className="l4" /> More</div>
      </div>
      <div className="habit-card hmcard">
        <header><span style={{ color: '#00ACC1' }}><Ic n="droplets" s={18} /><span style={{ color: 'var(--ink)' }}>Water</span></span><span className="r">Last {W} weeks</span></header>
        <HeatGrid fn={(k) => { if (k > TK) return null; const s = dayStats(k); return hasData(k) && s.wn ? s.wd / s.wn : 0; }} weeks={W} color="#00ACC1" sub="w" />
        <HmInfo sub="w" label={(k, s) => `${s.wd * WML} ml · ${s.wd}/${s.wn} glasses`} />
      </div>
      {CATS.map((c) => {
        const sub = c[0] + c[1] + '|';
        return (
          <div className="habit-card hmcard" key={c}>
            <header><span><span style={{ color: (CC as any)[c] }}><Ic n={CAT_ICON[c]} s={18} /></span>{c}</span><span className="r">{rateCat(c)}% last 30 days</span></header>
            <HeatGrid fn={(k) => catDayVal(k, c)} weeks={W} color={(CC as any)[c]} sub={sub} />
            <HmInfo sub={sub} label={(k) => { const e = dayCatMap(k)[c]; return e ? `${e.d}/${e.n} ${c} tasks` : `No ${c} tasks`; }} />
          </div>
        );
      })}
    </>
  );
}

function Bar({ p }: { p: number; good?: number }) {
  return <div className="tr2"><i style={{ width: Math.max(p, 2) + '%' }} /></div>;
}

/** Green = you tick it, red = you miss it, grey = nothing planned. Rows are hours of the day, columns weekdays. */
function RealityHeat() {
  const h = heatmap(60);
  if (h.total < 10) return null;
  // GitHub-style steps: deeper red = more missed, deeper green = more done, grey in the middle. No yellow or orange.
  const RED = '#E5484D', GREEN = '#30A14E', OFF = 'var(--cell-off, #E8E8EF)';
  const mix = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, ${OFF})`;
  const col = (p: number | null) => (p == null ? 'transparent' : p < 15 ? mix(RED, 100) : p < 30 ? mix(RED, 65) : p < 45 ? mix(RED, 32) : p <= 55 ? OFF : p <= 70 ? mix(GREEN, 32) : p <= 85 ? mix(GREEN, 65) : mix(GREEN, 100));
  return (
    <>
      <div className="sec"><h2>Done map</h2><span className="lnk">Last 60 days</span></div>
      <div className="hmcard rheat">
        <div className="rh-grid" role="img" aria-label="Heat map of done versus missed tasks by hour of day and weekday">
          <span />
          {HEAT_DAYS.map((d) => <b key={d}>{d}</b>)}
          {h.rows.map((r) => (
            <Fragment key={r.band}>
              <em>{r.band}h</em>
              {r.cells.map((c, i) => (
                <i key={i} title={c.n ? `${c.d} of ${c.n} done` : 'nothing planned'} style={{ background: col(c.p) }}>{c.p == null ? '' : c.p}</i>
              ))}
            </Fragment>
          ))}
        </div>
        <div className="rh-legend rh-scale"><span>More missed</span>{[mix(RED, 100), mix(RED, 65), mix(RED, 32), OFF, mix(GREEN, 32), mix(GREEN, 65), mix(GREEN, 100)].map((c, i) => <i key={i} style={{ background: c }} />)}<span>More done</span><span style={{ marginLeft: 'auto' }}>Blank = nothing planned</span></div>
      </div>
    </>
  );
}

function StatReality() {
  const r = reality(30);
  if (r.total.n < 5) {
    return <div className="alert" style={{ marginTop: 16 }}><span>Not enough history yet. Tick what you finish for a few days and your honest strengths and weak spots will show up here.</span></div>;
  }
  return (
    <>
      <div className="sec" style={{ marginTop: 16 }}><h2>Reality check</h2><span className="lnk">Last 30 days</span></div>
      <div className="tiles2">
        <div className="stat"><small>Tasks finished</small><b>{r.total.p}%</b><small>{r.total.d} of {r.total.n}</small></div>
        <div className="stat"><small>Not finished</small><b>{r.total.n - r.total.d}</b><small>{r.saidNo ? r.saidNo + ' you owned up to' : 'unticked = not done'}</small></div>
      </div>
      <div className="alert good" style={{ display: 'block', marginBottom: 14 }}>
        <b style={{ display: 'block', marginBottom: 6 }}>Where you are strong</b>
        {r.strong.length ? r.strong.map((t, i) => <div key={i} style={{ padding: '3px 0' }}>• {t}</div>) : <div>Nothing stands out yet. Build one habit you do every day.</div>}
      </div>
      <div className="alert" style={{ display: 'block' }}>
        <b style={{ display: 'block', marginBottom: 6 }}>Where you are slipping</b>
        {r.weak.length ? r.weak.map((t, i) => <div key={i} style={{ padding: '3px 0' }}>• {t}</div>) : <div>No clear weak spot. Nice.</div>}
      </div>
      {r.skipped.length > 0 && (
        <>
          <div className="sec"><h2>Most skipped</h2><span className="lnk">Repeating tasks</span></div>
          {r.skipped.map((s) => (
            <div className="bk" key={s.label}>
              <div className="h"><span>{s.label}</span><em>missed {s.miss} of {s.n}</em></div>
              <Bar p={Math.round((s.miss / s.n) * 100)} good={100 - Math.round((s.miss / s.n) * 100)} />
            </div>
          ))}
        </>
      )}
      <div className="sec"><h2>By category</h2><span className="lnk">Done rate</span></div>
      {r.cats.map((c) => (
        <div className="bk" key={c.name}>
          <div className="h"><span>{c.name}</span><em>{c.p}% · {c.d}/{c.n}</em></div>
          <Bar p={c.p} />
        </div>
      ))}
      <RealityHeat />
      <div className="sec"><h2>Time of day</h2><span className="lnk">When you deliver</span></div>
      {r.parts.map((c) => (
        <div className="bk" key={c.name}>
          <div className="h"><span>{c.name}</span><em>{c.p}% · {c.d}/{c.n}</em></div>
          <Bar p={c.p} />
        </div>
      ))}
      <div className="sec"><h2>Day of week</h2><span className="lnk">Done rate</span></div>
      <div className="bars" style={{ height: 130 }}>
        {r.weekdays.map((c) => (
          <div className="c" key={c.name}>
            <div className="tr" role="img" aria-label={`${c.name} ${c.p}%`}><i style={{ height: Math.max(c.p, 3) + '%', background: 'var(--heat)' }} /></div>
            <small style={{ color: 'var(--ink)', fontWeight: 600 }}>{c.p}%</small>
            <span>{c.name}</span>
          </div>
        ))}
      </div>
      <p className="hint" style={{ marginTop: 14 }}>Honest by design: a task only counts when you tick it. Nothing is ever marked done for you.</p>
    </>
  );
}

export default function Stats() {
  resetCatCache();
  return (
    <>
      <div className="top" style={{ marginBottom: 12 }}>
        <h1 className="h-title" style={{ flex: 1, margin: 0, fontSize: 34 }}>Statistics</h1>
        <span className="pill-chip"><Ic n="calendar" s={16} /> {MON[TODAY.getMonth()]} <b>{TODAY.getDate()}</b></span>
      </div>
      <Seg items={[['today', 'Today'], ['weekly', 'Weekly'], ['overall', 'Overall'], ['reality', 'Reality']]} cur={ui.statTab} onPick={(v) => A.stab({ v })} />
      {ui.statTab === 'today' ? <StatToday /> : ui.statTab === 'weekly' ? <StatWeekly /> : ui.statTab === 'reality' ? <StatReality /> : <StatOverall />}
    </>
  );
}
