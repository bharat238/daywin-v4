import type { CSSProperties, ReactNode } from 'react';
import { P } from '../lib/core';
import { A } from '../lib/actions';

/** Outline icon from the DayWin icon set (24px grid, 1.9 stroke). */
export function Ic({ n, s = 20 }: { n: string; s?: number }) {
  return (
    <svg
      className="ic"
      viewBox="0 0 24 24"
      width={s}
      height={s}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: (P as any)[n] || (P as any).star }}
    />
  );
}

export function Badge({ icon, c }: { icon: string; c: string }) {
  return (
    <span className="badge" style={{ background: `color-mix(in srgb,${c} 18%,var(--card))`, color: c }}>
      <Ic n={icon} s={20} />
    </span>
  );
}

export function Chk({ on, disabled, label, onClick }: { on: boolean; disabled?: boolean; label: string; onClick: () => void }) {
  return (
    <button className={'chk' + (on ? ' on' : '')} disabled={disabled} onClick={onClick} aria-pressed={!!on} aria-label={label}>
      <Ic n="check" s={16} />
    </button>
  );
}

export function PageHead({ title, right, onBack, small }: { title: string; right?: ReactNode; onBack?: () => void; small?: boolean }) {
  return (
    <div className="pagehead">
      <button className="round" onClick={onBack || (() => A.back())} aria-label="Back">
        <Ic n="chevL" s={22} />
      </button>
      <h1 style={small ? { fontSize: 22 } : undefined}>{title}</h1>
      {right}
    </div>
  );
}

export function Sec({ title, right, style }: { title: string; right?: ReactNode; style?: CSSProperties }) {
  return (
    <div className="sec" style={style}>
      <h2>{title}</h2>
      {right}
    </div>
  );
}

export function Seg({ items, cur, onPick, extra }: { items: [string, string][]; cur: string; onPick: (v: string) => void; extra?: string }) {
  return (
    <div className={'seg ' + (extra || '')} role="tablist">
      {items.map((it) => (
        <button key={it[0]} role="tab" aria-selected={it[0] === cur} onClick={() => onPick(it[0])}>
          {it[1]}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty-note">{children}</div>;
}

export function ToggleRow({ icon, title, sub, on, onClick, disabled }: { icon: string; title: string; sub: string; on: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <div className="setrow">
      <Badge icon={icon} c="#1A73E8" />
      <div className="grow">
        <div className="t">{title}</div>
        <div className="s">{sub}</div>
      </div>
      <button className="sw2" role="switch" aria-checked={on} aria-label={title} onClick={onClick} disabled={disabled} style={disabled ? { opacity: 0.4 } : undefined} />
    </div>
  );
}

export function LinkRow({ icon, color, title, sub, onClick }: { icon: string; color: string; title: string; sub: string; onClick: () => void }) {
  return (
    <button className="setrow" onClick={onClick}>
      <Badge icon={icon} c={color} />
      <div className="grow">
        <div className="t">{title}</div>
        <div className="s">{sub}</div>
      </div>
      <Ic n="chevR" s={16} />
    </button>
  );
}
