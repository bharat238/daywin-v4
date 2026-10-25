import { P, CC, RING_ORDER } from '../lib/core';

/** Concentric progress rings (Today summary card). */
export function Rings({ vals, size, sw }: { vals: { c: string; p: number }[]; size: number; sw: number }) {
  const half = size / 2;
  const els: JSX.Element[] = [];
  for (let i = 0; i < vals.length; i++) {
    const r = half - sw / 2 - 4 - i * (sw + 3);
    if (r < sw) break;
    const c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, vals[i].p)) / 100;
    els.push(<circle key={'t' + i} cx={half} cy={half} r={r.toFixed(1)} fill="none" stroke={vals[i].c} strokeWidth={sw} opacity=".16" />);
    if (p > 0)
      els.push(
        <circle key={'p' + i} cx={half} cy={half} r={r.toFixed(1)} fill="none" stroke={vals[i].c} strokeWidth={sw} strokeLinecap="round"
          strokeDasharray={`${(c * p).toFixed(2)} ${(c * (1 - p)).toFixed(2)}`} transform={`rotate(-90 ${half} ${half})`} />
      );
  }
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${size} ${size}`} width={size} height={size}>{els}</svg>;
}

/** Statistics ring: one rounded arc per category, icon badges outside the ring. */
export function SegRing({ vals }: { vals: { c: string; p: number; i: string }[] }) {
  const n = vals.length, cx = 140, cy = 140, r = 92, sw = 15, seg = 360 / n, gap = 5;
  const cap = ((sw / 2) / r) * 180 / Math.PI;
  const pt = (a: number, rr: number) => { const t = (a * Math.PI) / 180; return [cx + rr * Math.cos(t), cy + rr * Math.sin(t)]; };
  const arc = (a0: number, a1: number) => {
    const p0 = pt(a0, r), p1 = pt(a1, r);
    return `M${p0[0].toFixed(2)} ${p0[1].toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`;
  };
  const br = r + sw / 2 + 19;
  return (
    <svg viewBox="0 0 280 280" role="img" aria-label="Today progress by category">
      {vals.map((v, i) => {
        const a0 = -90 + i * seg + gap / 2 + cap, a1 = -90 + (i + 1) * seg - gap / 2 - cap;
        const ae = a0 + ((a1 - a0) * Math.max(v.p, 1)) / 100;
        return (
          <g key={i}>
            <path d={arc(a0, a1)} fill="none" stroke={v.c} strokeWidth={sw} strokeLinecap="round" opacity=".18" />
            {v.p > 0 && <path className="segarc" d={arc(a0, ae)} fill="none" stroke={v.c} strokeWidth={sw} strokeLinecap="round" />}
          </g>
        );
      })}
      {vals.map((v, i) => {
        const m = pt(-90 + (i + 0.5) * seg, br);
        return (
          <g key={'b' + i}>
            <circle cx={m[0].toFixed(1)} cy={m[1].toFixed(1)} r={14} fill="var(--card)" stroke={v.c} strokeOpacity=".4" strokeWidth={1.4} />
            <svg x={(m[0] - 8).toFixed(1)} y={(m[1] - 8).toFixed(1)} width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={v.c} strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: (P as any)[v.i] || '' }} />
          </g>
        );
      })}
    </svg>
  );
}

/** DayWin app icon: white rounded square, concentric rings, end dots, centre percent. */
export function AppIcon({ size, vals, pct }: { size: number; vals: { c: string; p: number }[]; pct: number }) {
  const h = size / 2, sw = size / 17;
  const els: JSX.Element[] = [];
  for (let i = 0; i < vals.length; i++) {
    const r = h * 0.84 - sw / 2 - i * (sw * 1.28);
    if (r < sw * 1.2) break;
    const c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, vals[i].p)) / 100, a = -Math.PI / 2 + p * 2 * Math.PI;
    els.push(<circle key={'t' + i} cx={h} cy={h} r={r.toFixed(1)} fill="none" stroke={vals[i].c} strokeWidth={sw} opacity=".14" />);
    if (p > 0) {
      els.push(<circle key={'p' + i} cx={h} cy={h} r={r.toFixed(1)} fill="none" stroke={vals[i].c} strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${(c * p).toFixed(2)} ${(c * (1 - p)).toFixed(2)}`} transform={`rotate(-90 ${h} ${h})`} />);
      if (p < 1) els.push(<circle key={'d' + i} cx={(h + r * Math.cos(a)).toFixed(1)} cy={(h + r * Math.sin(a)).toFixed(1)} r={(sw * 0.8).toFixed(1)} fill={vals[i].c} stroke="#fff" strokeWidth={(sw * 0.25).toFixed(1)} />);
    }
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      <rect x={1} y={1} width={size - 2} height={size - 2} rx={size * 0.27} fill="#fff" stroke="#E6E3DC" />
      {els}
      <text x={h} y={h + size * 0.035} textAnchor="middle" fontFamily="Urbanist,system-ui,sans-serif" fontWeight={800} fontSize={size * 0.085} fill="#12805C">{pct}%</text>
    </svg>
  );
}

export function Logo({ size }: { size: number }) {
  return (
    <img
      src="./icons/icon-192.v3.png"
      width={size}
      height={size}
      alt="DayWin"
      style={{ borderRadius: `${Math.round(size * 0.24)}px`, display: 'block' }}
    />
  );
}

/** Streak flame icon with the streak number. */
export function Flame({ n }: { n: number }) {
  const s = String(n), fs = s.length > 2 ? 11 : s.length > 1 ? 14 : 15;
  return (
    <svg viewBox="0 0 48 48" width={44} height={44} aria-hidden="true">
      <g transform="translate(9 1) scale(1.25)">
        <g className="fb" fill="#fff" fillOpacity=".95" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: (P as any).flame }} />
      </g>
      <text x={24} y={42} textAnchor="middle" fontFamily="Urbanist,system-ui,sans-serif" fontWeight={800} fontSize={fs}>{s}</text>
    </svg>
  );
}

/** Round glass badge for the water tile: animated water level plus a drop icon. */
export function WaterBadge({ p }: { p: number }) {
  const pp = Math.max(0, Math.min(1, p || 0));
  const y = (76 - 70 * pp).toFixed(1);
  return (
    <svg className="deco wb" viewBox="0 0 84 84" aria-hidden="true">
      <defs><clipPath id="wbc"><circle cx={42} cy={42} r={37} /></clipPath></defs>
      <circle cx={42} cy={42} r={40} fill="rgba(255,255,255,.55)" stroke="#fff" strokeWidth={2} />
      <g clipPath="url(#wbc)">
        <g className="wv" style={{ transform: `translateY(${y}px)` }}>
          <path className="w1" d="M-84 0q21-8 42 0t42 0 42 0 42 0V90H-84z" fill="#5B9BFF" opacity=".5" />
          <path className="w2" d="M-84 3q21 8 42 0t42 0 42 0 42 0V90H-84z" fill="#3F86F5" opacity=".75" />
        </g>
      </g>
      <g transform="translate(24 22) scale(1.5)">
        <path d="M12 3s6.2 6.6 6.2 11.2a6.2 6.2 0 01-12.4 0C5.8 9.6 12 3 12 3z" fill="#fff" stroke="#1D5BD6" strokeWidth={1.7} strokeLinejoin="round" />
        <path d="M9.2 14.2a3 3 0 002.4 2.8" fill="none" stroke="#1D5BD6" strokeWidth={1.5} strokeLinecap="round" opacity=".65" />
      </g>
    </svg>
  );
}
