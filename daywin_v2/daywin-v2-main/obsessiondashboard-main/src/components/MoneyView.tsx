import { useState, useEffect, useMemo } from "react";
import {
  Wallet, Plus, TrendingUp, TrendingDown, Calendar, ArrowUpRight, ArrowDownRight,
  BarChart3, Target, Coins, DollarSign, PiggyBank, Receipt, ChevronLeft, ChevronRight,
  Flame, Trophy, Star, Zap, Check, X, IndianRupee,
  type LucideIcon
} from "lucide-react";

// ── Color system (matches Index.tsx) ──
const C = {
  bg: "var(--app-bg)", card: "var(--app-card)", text: "var(--app-text)",
  sec: "var(--app-text-secondary)", muted: "var(--app-text-muted)",
  border: "var(--app-border)", hover: "var(--app-hover)", surface: "var(--app-surface)",
  shadow: "var(--app-shadow)", input: "var(--app-input-bg)",
  blueBg: "var(--accent-blue-bg)", greenBg: "var(--accent-green-bg)",
  redBg: "var(--accent-red-bg)", yellowBg: "var(--accent-yellow-bg)",
  purpleBg: "var(--accent-purple-bg)", orangeBg: "var(--accent-orange-bg)",
  blueBorder: "var(--accent-blue-border)", greenBorder: "var(--accent-green-border)",
};

// ── Storage ──
const STORAGE_PREFIX = "notion2026:";
function saveData(key: string, val: unknown) { try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val)); } catch {} }
function loadData<T>(key: string, fallback: T): T { try { const v = localStorage.getItem(STORAGE_PREFIX + key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } }

// ── Types ──
export interface MoneyEntry { date: string; amount: number; note?: string; }

// ── Chart primitives ──
function PBar({ pct, col = "#1A73E8", h = 7 }: { pct: number; col?: string; h?: number }) {
  return (
    <div style={{ height: h, background: col + "22", borderRadius: h, overflow: "hidden", width: "100%" }}>
      <div style={{ height: "100%", width: `${Math.min(Math.max(pct, 0), 100)}%`, background: col, borderRadius: h, transition: "width .6s cubic-bezier(.4,0,.2,1)" }} />
    </div>
  );
}

function MiniDonut({ pct, size = 90, sw = 10, label }: { pct: number; size?: number; sw?: number; label?: string }) {
  const r = (size - sw) / 2, cx = size / 2, cy = size / 2, c = 2 * Math.PI * r;
  const col = pct >= 100 ? "#0F9D58" : pct >= 50 ? "#1A73E8" : pct >= 25 ? "#F9AB00" : "#DADCE0";
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.hover} strokeWidth={sw} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={col} strokeWidth={sw}
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(pct, 100) / 100)} strokeLinecap="round"
          style={{ transition: "stroke-dashoffset .7s cubic-bezier(.4,0,.2,1)" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontSize: 14, fontWeight: 800, color: C.text, lineHeight: 1 }}>{Math.round(pct)}%</span>
        {label && <span style={{ fontSize: 8, color: C.muted, marginTop: 2 }}>{label}</span>}
      </div>
    </div>
  );
}

function LineGraph({ data, col = "#0F9D58", h = 100, prefix = "₹" }: { data: { label: string; val: number }[]; col?: string; h?: number; prefix?: string }) {
  if (!data || data.length < 2) return (
    <div style={{ height: h, display: "flex", alignItems: "center", justifyContent: "center", color: C.muted, fontSize: 11, fontStyle: "italic", gap: 6 }}>
      <TrendingUp size={14} /> Add at least 2 days of data to see trends
    </div>
  );
  const W = 300, pad = 14, vals = data.map(d => d.val);
  const max = Math.max(...vals, 1), min = Math.min(...vals, 0);
  const range = max - min || 1;
  const pts = vals.map((v, i) => ({ x: pad + (i / (vals.length - 1)) * (W - pad * 2), y: h - pad - (((v - min) / range) * (h - pad * 2)) }));
  const path = pts.map((p, i) => i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`).join(" ");
  const area = `${path} L${pts[pts.length - 1].x},${h - pad} L${pts[0].x},${h - pad} Z`;
  const gid = `mlg${col.replace("#", "")}`;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${h + 12}`} preserveAspectRatio="none" style={{ overflow: "visible" }}>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={col} stopOpacity={0.22} />
        <stop offset="100%" stopColor={col} stopOpacity={0.01} />
      </linearGradient></defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={path} fill="none" stroke={col} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={3.5} fill={C.card} stroke={col} strokeWidth={2}>
          <title>{data[i].label}: {prefix}{data[i].val.toLocaleString("en-IN")}</title>
        </circle>
      ))}
      {data.map((d, i) => {
        const x = pad + (i / (vals.length - 1)) * (W - pad * 2);
        return <text key={i} x={x} y={h + 10} textAnchor="middle" fontSize={8} fill={C.muted}>{d.label}</text>;
      })}
    </svg>
  );
}

function BarChartMoney({ data, h = 90 }: { data: { label: string; val: number; col: string }[]; h?: number }) {
  const max = Math.max(...data.map(d => d.val), 1);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: h, paddingBottom: 18, position: "relative" }}>
      {data.map((d, i) => {
        const bh = Math.max((d.val / max) * (h - 24), d.val > 0 ? 4 : 0);
        return (
          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <span style={{ fontSize: 7, color: C.muted, fontWeight: 600 }}>₹{d.val >= 1000 ? (d.val / 1000).toFixed(1) + "K" : d.val}</span>
            <div style={{ width: "100%", height: bh, background: d.col, borderRadius: "4px 4px 0 0", transition: "height .5s" }}>
              <title>₹{d.val.toLocaleString("en-IN")}</title>
            </div>
            <span style={{ fontSize: 7, color: C.muted, position: "absolute", bottom: 0, whiteSpace: "nowrap" }}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── Helpers ──
function dateKey(d: Date) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
const DAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatMoney(n: number) {
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${n.toLocaleString("en-IN")}`;
}

// ── Stats helpers ──
function getWeeklyData(entries: MoneyEntry[], today: Date) {
  const weeks: { label: string; avg: number; total: number; days: number }[] = [];
  for (let w = 3; w >= 0; w--) {
    const wEnd = new Date(today); wEnd.setDate(wEnd.getDate() - w * 7);
    const wStart = new Date(wEnd); wStart.setDate(wStart.getDate() - 6);
    const wEntries = entries.filter(e => {
      const d = new Date(e.date + "T00:00:00");
      return d >= wStart && d <= wEnd;
    });
    const total = wEntries.reduce((a, e) => a + e.amount, 0);
    weeks.push({ label: `W${4 - w}`, avg: wEntries.length ? Math.round(total / wEntries.length) : 0, total, days: wEntries.length });
  }
  return weeks;
}

function getMonthlyData(entries: MoneyEntry[]) {
  const months: { label: string; avg: number; total: number; days: number; month: number }[] = [];
  for (let m = 0; m < 12; m++) {
    const mEntries = entries.filter(e => { const d = new Date(e.date + "T00:00:00"); return d.getMonth() === m && d.getFullYear() === 2026; });
    const total = mEntries.reduce((a, e) => a + e.amount, 0);
    months.push({ label: MONTHS[m], avg: mEntries.length ? Math.round(total / mEntries.length) : 0, total, days: mEntries.length, month: m });
  }
  return months;
}

// ── Stat Card ──
function StatCard({ icon: Icon, v, l, s, c }: { icon: LucideIcon; v: string; l: string; s: string; c: string }) {
  return (
    <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: "12px 10px", boxShadow: `0 1px 4px ${C.shadow}`, minWidth: 0 }}>
      <div style={{ width: 28, height: 28, borderRadius: 8, background: c + "18", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
        <Icon size={14} color={c} />
      </div>
      <div style={{ fontSize: 16, fontWeight: 800, color: c, lineHeight: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v}</div>
      <div style={{ fontSize: 10, fontWeight: 700, color: C.text, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l}</div>
      <div style={{ fontSize: 9, color: C.muted, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s}</div>
    </div>
  );
}

function DCard({ c: title, style: st = {}, children }: { c?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: "14px 16px", boxShadow: `0 1px 4px ${C.shadow}`, ...st }}>
      {title && <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1.1, marginBottom: 12 }}>{title}</div>}
      {children}
    </div>
  );
}

// ═════════════════════════════════════════
// MONEY VIEW COMPONENT
// ═════════════════════════════════════════
interface MoneyViewProps {
  entries: MoneyEntry[];
  setEntries: (entries: MoneyEntry[]) => void;
  goalAmount?: number;
  goalDate?: string;
}

export default function MoneyView({ entries, setEntries, goalAmount, goalDate }: MoneyViewProps) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayStr = dateKey(today);

  const [showAdd, setShowAdd] = useState(false);
  const [addDate, setAddDate] = useState(todayStr);
  const [addAmount, setAddAmount] = useState("");
  const [addNote, setAddNote] = useState("");
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [viewDate, setViewDate] = useState(todayStr);

  // Navigate date
  const navigateDate = (dir: -1 | 1) => {
    const d = new Date(viewDate + "T00:00:00");
    d.setDate(d.getDate() + dir);
    setViewDate(dateKey(d));
  };
  const goToToday = () => setViewDate(todayStr);
  const viewDateObj = new Date(viewDate + "T00:00:00");
  const isToday = viewDate === todayStr;
  const viewEntry = entries.find(e => e.date === viewDate);
  const viewPrevDay = new Date(viewDateObj); viewPrevDay.setDate(viewPrevDay.getDate() - 1);
  const viewPrevEntry = entries.find(e => e.date === dateKey(viewPrevDay));
  const viewNextDay = new Date(viewDateObj); viewNextDay.setDate(viewNextDay.getDate() + 1);
  const viewNextEntry = entries.find(e => e.date === dateKey(viewNextDay));
  const viewChange = viewEntry && viewPrevEntry ? viewEntry.amount - viewPrevEntry.amount : null;

  // Sort entries by date
  const sorted = useMemo(() => [...entries].sort((a, b) => a.date.localeCompare(b.date)), [entries]);

  // Today's entry
  const todayEntry = entries.find(e => e.date === todayStr);
  // Yesterday's entry
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayEntry = entries.find(e => e.date === dateKey(yesterday));

  // Change from yesterday
  const change = todayEntry && yesterdayEntry ? todayEntry.amount - yesterdayEntry.amount : null;

  // Last 7 days for line graph
  const last7 = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today); d.setDate(d.getDate() - 6 + i);
      const key = dateKey(d);
      const entry = entries.find(e => e.date === key);
      return { label: DAYS_SHORT[d.getDay() === 0 ? 6 : d.getDay() - 1], val: entry?.amount || 0 };
    });
  }, [entries, todayStr]);

  // Last 30 days for line graph
  const last30 = useMemo(() => {
    const pts: { label: string; val: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const key = dateKey(d);
      const entry = entries.find(e => e.date === key);
      if (entry) pts.push({ label: `${d.getDate()}/${d.getMonth() + 1}`, val: entry.amount });
    }
    return pts;
  }, [entries, todayStr]);

  // Weekly stats
  const weeklyData = useMemo(() => getWeeklyData(entries, today), [entries, todayStr]);
  // Monthly stats
  const monthlyData = useMemo(() => getMonthlyData(entries), [entries]);

  // Yearly total (average of all entries in 2026)
  const yearlyEntries = entries.filter(e => e.date.startsWith("2026"));
  const yearlyAvg = yearlyEntries.length ? Math.round(yearlyEntries.reduce((a, e) => a + e.amount, 0) / yearlyEntries.length) : 0;
  const yearlyMax = yearlyEntries.length ? Math.max(...yearlyEntries.map(e => e.amount)) : 0;
  const yearlyMin = yearlyEntries.length ? Math.min(...yearlyEntries.map(e => e.amount)) : 0;
  const latestAmount = sorted.length ? sorted[sorted.length - 1].amount : 0;

  // Growth from first entry to latest
  const firstEntry = sorted.length ? sorted[0] : null;
  const growth = firstEntry && latestAmount ? latestAmount - firstEntry.amount : 0;
  const growthPct = firstEntry && firstEntry.amount > 0 ? Math.round((growth / firstEntry.amount) * 100) : 0;

  // Day-over-day changes
  const dayChanges = useMemo(() => {
    if (sorted.length < 2) return [];
    return sorted.slice(1).map((e, i) => ({
      date: e.date,
      amount: e.amount,
      prev: sorted[i].amount,
      change: e.amount - sorted[i].amount,
    }));
  }, [sorted]);

  // Pie chart data — distribution by range
  const pieData = useMemo(() => {
    if (!entries.length) return [];
    const ranges = [
      { label: "₹0-500", min: 0, max: 500, col: "#EA4335" },
      { label: "₹500-1K", min: 500, max: 1000, col: "#F9AB00" },
      { label: "₹1K-5K", min: 1000, max: 5000, col: "#1A73E8" },
      { label: "₹5K-10K", min: 5000, max: 10000, col: "#0F9D58" },
      { label: "₹10K+", min: 10000, max: Infinity, col: "#9334E6" },
    ];
    return ranges.map(r => ({
      ...r,
      count: entries.filter(e => e.amount >= r.min && e.amount < r.max).length,
    })).filter(r => r.count > 0);
  }, [entries]);

  // Simple pie chart SVG
  function PieChart({ data, size = 120 }: { data: { label: string; count: number; col: string }[]; size?: number }) {
    const total = data.reduce((a, d) => a + d.count, 0);
    if (!total) return null;
    const cx = size / 2, cy = size / 2, r = size / 2 - 4;
    let cum = 0;
    const slices = data.map(d => {
      const start = cum;
      cum += (d.count / total) * 360;
      return { ...d, startAngle: start, endAngle: cum };
    });
    const toRad = (a: number) => (a - 90) * Math.PI / 180;
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", justifyContent: "center" }}>
        <svg width={size} height={size}>
          {slices.map((s, i) => {
            if (s.count === total) return <circle key={i} cx={cx} cy={cy} r={r} fill={s.col} />;
            const la = s.endAngle - s.startAngle > 180 ? 1 : 0;
            const x1 = cx + r * Math.cos(toRad(s.startAngle)), y1 = cy + r * Math.sin(toRad(s.startAngle));
            const x2 = cx + r * Math.cos(toRad(s.endAngle)), y2 = cy + r * Math.sin(toRad(s.endAngle));
            return <path key={i} d={`M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${la},1 ${x2},${y2} Z`} fill={s.col}>
              <title>{s.label}: {s.count} days ({Math.round(s.count / total * 100)}%)</title>
            </path>;
          })}
          <circle cx={cx} cy={cy} r={r * 0.5} fill={C.card} />
          <text x={cx} y={cy - 4} textAnchor="middle" fontSize={14} fontWeight={800} fill={C.text}>{total}</text>
          <text x={cx} y={cy + 10} textAnchor="middle" fontSize={8} fill={C.muted}>entries</text>
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {data.map(d => (
            <div key={d.label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: 3, background: d.col, flexShrink: 0 }} />
              <span style={{ fontSize: 10, color: C.sec }}>{d.label}</span>
              <span style={{ fontSize: 10, fontWeight: 700, color: C.text }}>{d.count}d</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Add/edit entry
  const handleSave = () => {
    const amt = parseFloat(addAmount);
    if (isNaN(amt) || amt < 0) return;
    const entry: MoneyEntry = { date: addDate, amount: amt, note: addNote.trim() || undefined };
    if (editIdx !== null) {
      const updated = [...entries];
      updated[editIdx] = entry;
      setEntries(updated);
    } else {
      // Replace if same date exists
      const existing = entries.findIndex(e => e.date === addDate);
      if (existing >= 0) {
        const updated = [...entries];
        updated[existing] = entry;
        setEntries(updated);
      } else {
        setEntries([...entries, entry]);
      }
    }
    setShowAdd(false); setAddAmount(""); setAddNote(""); setAddDate(todayStr); setEditIdx(null);
  };

  const handleDelete = (idx: number) => {
    setEntries(entries.filter((_, i) => i !== idx));
  };

  const openEdit = (idx: number) => {
    const e = entries[idx];
    setAddDate(e.date); setAddAmount(String(e.amount)); setAddNote(e.note || ""); setEditIdx(idx); setShowAdd(true);
  };

  // This week's total / avg
  const thisWeekEntries = entries.filter(e => {
    const d = new Date(e.date + "T00:00:00");
    const diff = (today.getTime() - d.getTime()) / 86400000;
    return diff >= 0 && diff < 7;
  });
  const thisWeekAvg = thisWeekEntries.length ? Math.round(thisWeekEntries.reduce((a, e) => a + e.amount, 0) / thisWeekEntries.length) : 0;

  // This month's entries
  const thisMonthEntries = entries.filter(e => {
    const d = new Date(e.date + "T00:00:00");
    return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  });
  const thisMonthAvg = thisMonthEntries.length ? Math.round(thisMonthEntries.reduce((a, e) => a + e.amount, 0) / thisMonthEntries.length) : 0;

  // Streak of consecutive days with entries
  const streak = (() => {
    let s = 0;
    const d = new Date(today);
    // If no entry today, start checking from yesterday for the current streak
    if (!entries.find(e => e.date === dateKey(d))) {
      d.setDate(d.getDate() - 1);
    }

    while (true) {
      if (entries.find(e => e.date === dateKey(d))) {
        s++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return s;
  })();

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 55px", maxWidth: 740, margin: "0 auto", width: "100%" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Wallet size={20} color={C.text} />
          <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Money Tracker</h1>
        </div>
        <button onClick={() => { setShowAdd(true); setEditIdx(null); setAddDate(todayStr); setAddAmount(""); setAddNote(""); }}
          style={{ display: "flex", alignItems: "center", gap: 5, padding: "8px 16px", background: "#1A73E8", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, fontSize: 12, cursor: "pointer", boxShadow: "0 2px 8px rgba(26,115,232,0.3)" }}>
          <Plus size={14} /> Add Daily Balance
        </button>
      </div>
      <p style={{ fontSize: 12, color: C.muted, marginBottom: 16, marginTop: 4 }}>Track how much money you have each day · Gain & loss calculated automatically</p>

      {/* ── Date Navigation ── */}
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: "14px 16px", marginBottom: 14, boxShadow: `0 1px 4px ${C.shadow}` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <button onClick={() => navigateDate(-1)} style={{ width: 36, height: 36, borderRadius: 10, background: C.hover, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ChevronLeft size={18} color={C.text} />
          </button>
          <div style={{ flex: 1, textAlign: "center" }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>
              {viewDateObj.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </div>
            <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>
              {isToday ? "Today" : viewDate > todayStr ? "Future" : `${Math.round((today.getTime() - viewDateObj.getTime()) / 86400000)} day${Math.round((today.getTime() - viewDateObj.getTime()) / 86400000) !== 1 ? "s" : ""} ago`}
            </div>
          </div>
          <button onClick={() => navigateDate(1)} style={{ width: 36, height: 36, borderRadius: 10, background: C.hover, border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ChevronRight size={18} color={C.text} />
          </button>
        </div>
        {!isToday && (
          <div style={{ textAlign: "center", marginTop: 8 }}>
            <button onClick={goToToday} style={{ fontSize: 11, fontWeight: 600, color: "#1A73E8", background: "#1A73E818", border: "none", borderRadius: 6, padding: "4px 14px", cursor: "pointer" }}>
              ↩ Back to Today
            </button>
          </div>
        )}

        {/* Selected date balance card */}
        <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: viewPrevEntry || viewNextEntry ? "1fr 1.5fr 1fr" : "1fr", gap: 8 }}>
          {viewPrevEntry && (
            <div onClick={() => navigateDate(-1)} style={{ textAlign: "center", padding: "8px 4px", background: C.surface, borderRadius: 8, border: `1px solid ${C.border}`, cursor: "pointer", opacity: 0.7 }}>
              <div style={{ fontSize: 8, color: C.muted, marginBottom: 2 }}>
                {viewPrevDay.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.sec }}>{formatMoney(viewPrevEntry.amount)}</div>
            </div>
          )}
          <div style={{ textAlign: "center", padding: "10px 8px", background: viewEntry ? C.greenBg : C.surface, borderRadius: 10, border: `1.5px solid ${viewEntry ? C.greenBorder : C.border}` }}>
            {viewEntry ? (
              <>
                <div style={{ fontSize: 22, fontWeight: 800, color: "#0F9D58" }}>{formatMoney(viewEntry.amount)}</div>
                {viewEntry.note && <div style={{ fontSize: 10, color: C.sec, marginTop: 2 }}>{viewEntry.note}</div>}
                {viewChange !== null && (
                  <div style={{ fontSize: 10, fontWeight: 600, color: viewChange >= 0 ? "#0F9D58" : "#EA4335", marginTop: 2 }}>
                    {viewChange >= 0 ? "+" : ""}{formatMoney(Math.abs(viewChange))} from prev day
                  </div>
                )}
              </>
            ) : (
              <div style={{ color: C.muted, fontSize: 11, padding: "4px 0" }}>
                <Wallet size={16} color={C.muted} style={{ margin: "0 auto 4px" }} />
                No entry for this date
              </div>
            )}
          </div>
          {viewNextEntry && (
            <div onClick={() => navigateDate(1)} style={{ textAlign: "center", padding: "8px 4px", background: C.surface, borderRadius: 8, border: `1px solid ${C.border}`, cursor: "pointer", opacity: 0.7 }}>
              <div style={{ fontSize: 8, color: C.muted, marginBottom: 2 }}>
                {viewNextDay.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.sec }}>{formatMoney(viewNextEntry.amount)}</div>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showAdd && (
        <div style={{ background: C.card, borderRadius: 14, border: `2px solid #1A73E8`, padding: "18px 20px", marginBottom: 16, boxShadow: `0 4px 20px ${C.shadow}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.text, display: "flex", alignItems: "center", gap: 6 }}>
              <IndianRupee size={16} color="#1A73E8" />
              {editIdx !== null ? "Edit Entry" : "Add Today's Balance"}
            </div>
            <div onClick={() => { setShowAdd(false); setEditIdx(null); }} style={{ cursor: "pointer", padding: 4 }}>
              <X size={18} color={C.muted} />
            </div>
          </div>
          <p style={{ fontSize: 10, color: C.muted, marginBottom: 12, lineHeight: 1.4 }}>Enter the total money you have on this single day. Gains & losses are auto-calculated from previous entries.</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: C.sec, display: "block", marginBottom: 4 }}>Date</label>
              <input type="date" value={addDate} onChange={e => setAddDate(e.target.value)}
                style={{ width: "100%", padding: "9px 12px", border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, background: C.input, color: C.text, outline: "none" }} />
            </div>
            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: C.sec, display: "block", marginBottom: 4 }}>Balance for this day (₹)</label>
              <input type="number" value={addAmount} onChange={e => setAddAmount(e.target.value)} placeholder="e.g. 2500"
                style={{ width: "100%", padding: "9px 12px", border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, background: C.input, color: C.text, outline: "none" }} />
            </div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: C.sec, display: "block", marginBottom: 4 }}>Note (optional)</label>
            <input value={addNote} onChange={e => setAddNote(e.target.value)} placeholder="e.g. Got paid today"
              style={{ width: "100%", padding: "9px 12px", border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 13, background: C.input, color: C.text, outline: "none" }} />
          </div>
          <button onClick={handleSave}
            disabled={!addAmount || isNaN(parseFloat(addAmount))}
            style={{ width: "100%", padding: "10px", borderRadius: 8, border: "none", background: addAmount && !isNaN(parseFloat(addAmount)) ? "#1A73E8" : C.hover, color: addAmount ? "#fff" : C.muted, fontSize: 13, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, boxShadow: addAmount ? "0 2px 8px rgba(26,115,232,0.3)" : "none" }}>
            <Check size={14} /> {editIdx !== null ? "Update Entry" : "Save Entry"}
          </button>
        </div>
      )}

      {/* Stat Cards — 3x2 grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 14 }}>
        <StatCard icon={Wallet} v={formatMoney(todayEntry?.amount || latestAmount)} l="Latest Balance" s={todayEntry ? "Today" : sorted.length ? `${new Date(sorted[sorted.length - 1].date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : "No data"} c="#0F9D58" />
        <StatCard icon={change !== null && change >= 0 ? TrendingUp : TrendingDown}
          v={change !== null ? `${change >= 0 ? "+" : ""}${formatMoney(Math.abs(change))}` : "—"}
          l="vs Yesterday" s={change !== null ? (change >= 0 ? "Money added" : "Money spent") : "Need 2 days"} c={change !== null && change >= 0 ? "#0F9D58" : "#EA4335"} />
        <StatCard icon={Flame} v={`${streak}d`} l="Streak" s="Consecutive entries" c="#EA4335" />
        <StatCard icon={BarChart3} v={formatMoney(thisWeekAvg)} l="Weekly Avg" s={`${thisWeekEntries.length} entries`} c="#1A73E8" />
        <StatCard icon={Calendar} v={formatMoney(thisMonthAvg)} l="Monthly Avg" s={`${thisMonthEntries.length} entries`} c="#9334E6" />
        <StatCard icon={TrendingUp} v={`${growthPct >= 0 ? "+" : ""}${growthPct}%`} l="Overall Growth" s={`From ₹${firstEntry?.amount || 0}`} c={growthPct >= 0 ? "#0F9D58" : "#EA4335"} />
      </div>

      {/* Change Banner */}
      {change !== null && (
        <div style={{
          background: change >= 0 ? C.greenBg : C.redBg,
          border: `1px solid ${change >= 0 ? C.greenBorder : "#EA433530"}`,
          borderRadius: 12, padding: "12px 16px", marginBottom: 14,
          display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
        }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: (change >= 0 ? "#0F9D58" : "#EA4335") + "18", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {change >= 0 ? <ArrowUpRight size={20} color="#0F9D58" /> : <ArrowDownRight size={20} color="#EA4335" />}
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: change >= 0 ? "#0F9D58" : "#EA4335" }}>
              {change >= 0 ? `+₹${change.toLocaleString("en-IN")} added` : `₹${Math.abs(change).toLocaleString("en-IN")} spent`} since yesterday
            </div>
            <div style={{ fontSize: 11, color: C.sec }}>
              Yesterday: ₹{yesterdayEntry!.amount.toLocaleString("en-IN")} → Today: ₹{todayEntry!.amount.toLocaleString("en-IN")}
            </div>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 10, marginBottom: 10 }}>
        <DCard c="Balance Trend — Last 7 Days">
          <LineGraph data={last7} col="#0F9D58" h={90} />
        </DCard>
        <DCard c="Balance Trend — Last 30 Days">
          <LineGraph data={last30} col="#1A73E8" h={90} />
        </DCard>
      </div>

      {/* Pie + Weekly Bar */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 10, marginBottom: 10 }}>
        <DCard c="Balance Distribution">
          {pieData.length ? <PieChart data={pieData} /> : <div style={{ textAlign: "center", color: C.muted, fontSize: 11, padding: 20 }}>Add entries to see distribution</div>}
        </DCard>
        <DCard c="Weekly Average">
          <BarChartMoney data={weeklyData.map(w => ({ label: w.label, val: w.avg, col: w.avg > 0 ? "#1A73E8" : "#DADCE0" }))} h={90} />
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            {weeklyData.map(w => (
              <div key={w.label} style={{ flex: 1, textAlign: "center", padding: "6px 4px", background: C.surface, borderRadius: 6, border: `1px solid ${C.border}`, minWidth: 60 }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: C.text }}>{w.label}</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: "#1A73E8" }}>{formatMoney(w.avg)}</div>
                <div style={{ fontSize: 8, color: C.muted }}>{w.days}d</div>
              </div>
            ))}
          </div>
        </DCard>
      </div>

      {/* Monthly Performance */}
      <DCard c="Monthly Performance — 2026" style={{ marginBottom: 10 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(90px,1fr))", gap: 6 }}>
          {monthlyData.filter(m => m.days > 0 || m.month <= today.getMonth()).map(m => (
            <div key={m.label} style={{ textAlign: "center", padding: "8px 4px", background: C.surface, borderRadius: 8, border: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: C.text, marginBottom: 3 }}>{m.label}</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: m.avg > 0 ? "#0F9D58" : C.muted }}>{m.avg > 0 ? formatMoney(m.avg) : "—"}</div>
              <div style={{ fontSize: 8, color: C.muted }}>{m.days}d tracked</div>
            </div>
          ))}
        </div>
      </DCard>

      {/* Growth Summary */}
      <DCard c="Growth Summary" style={{ marginBottom: 10 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 10 }}>
          <div style={{ textAlign: "center", padding: 12, background: C.greenBg, borderRadius: 10, border: `1px solid ${C.greenBorder}` }}>
            <TrendingUp size={18} color="#0F9D58" style={{ margin: "0 auto 4px" }} />
            <div style={{ fontSize: 8, color: C.muted, marginBottom: 2 }}>Highest Balance</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#0F9D58" }}>{formatMoney(yearlyMax)}</div>
          </div>
          <div style={{ textAlign: "center", padding: 12, background: C.redBg, borderRadius: 10, border: `1px solid #EA433530` }}>
            <TrendingDown size={18} color="#EA4335" style={{ margin: "0 auto 4px" }} />
            <div style={{ fontSize: 8, color: C.muted, marginBottom: 2 }}>Lowest Balance</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#EA4335" }}>{formatMoney(yearlyMin)}</div>
          </div>
          <div style={{ textAlign: "center", padding: 12, background: C.blueBg, borderRadius: 10, border: `1px solid ${C.blueBorder}` }}>
            <BarChart3 size={18} color="#1A73E8" style={{ margin: "0 auto 4px" }} />
            <div style={{ fontSize: 8, color: C.muted, marginBottom: 2 }}>Yearly Average</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#1A73E8" }}>{formatMoney(yearlyAvg)}</div>
          </div>
          <div style={{ textAlign: "center", padding: 12, background: growth >= 0 ? C.greenBg : C.redBg, borderRadius: 10, border: `1px solid ${growth >= 0 ? C.greenBorder : "#EA433530"}` }}>
            {growth >= 0 ? <ArrowUpRight size={18} color="#0F9D58" style={{ margin: "0 auto 4px" }} /> : <ArrowDownRight size={18} color="#EA4335" style={{ margin: "0 auto 4px" }} />}
            <div style={{ fontSize: 8, color: C.muted, marginBottom: 2 }}>Total Growth</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: growth >= 0 ? "#0F9D58" : "#EA4335" }}>{growth >= 0 ? "+" : ""}{formatMoney(Math.abs(growth))}</div>
          </div>
        </div>
      </DCard>

      {/* ═══ INCOME TARGET TRACKER ═══ */}
      {(() => {
        const TARGET = goalAmount && goalAmount > 0 ? goalAmount : 500000;
        const GOAL_DATE = goalDate || "2026-12-31";
        const goalLabel = `₹${TARGET >= 100000 ? (TARGET/100000).toFixed(TARGET%100000===0?0:1)+"L" : (TARGET/1000).toFixed(TARGET%1000===0?0:1)+"K"}`;
        const totalEarned = sorted.reduce((sum, e, i) => {
          if (i === 0) return 0;
          const diff = e.amount - sorted[i - 1].amount;
          return sum + (diff > 0 ? diff : 0);
        }, 0);
        const pct = Math.min((totalEarned / TARGET) * 100, 100);
        const remaining = Math.max(TARGET - totalEarned, 0);

        const endDate = new Date(GOAL_DATE + "T23:59:59");
        const now = new Date();
        const daysLeft = Math.max(Math.ceil((endDate.getTime() - now.getTime()) / 86400000), 1);
        const dailyNeeded = remaining / daysLeft;
        const monthsLeft = Math.max(Math.ceil(daysLeft / 30), 1);
        const monthlyNeeded = remaining / monthsLeft;

        // Monthly earnings for cumulative line graph
        const monthlyEarnings: number[] = Array(12).fill(0);
        sorted.forEach((e, i) => {
          if (i === 0) return;
          const diff = e.amount - sorted[i - 1].amount;
          if (diff > 0) {
            const d = new Date(e.date + "T00:00:00");
            monthlyEarnings[d.getMonth()] += diff;
          }
        });
        const cumulative: { label: string; val: number }[] = [];
        let cum = 0;
        for (let m = 0; m < 12; m++) {
          cum += monthlyEarnings[m];
          cumulative.push({ label: MONTHS[m], val: cum });
        }

        // Ideal linear pace line — evenly distributed target across 12 months
        const idealLine: { label: string; val: number }[] = MONTHS.map((label, i) => ({
          label,
          val: Math.round((TARGET / 12) * (i + 1)),
        }));

        // Dynamic milestones based on target
        const milestones = [0.1, 0.25, 0.5, 0.75, 1.0].map((frac, i) => {
          const val = Math.round(TARGET * frac);
          const colors = ["#F9AB00","#E8710A","#1A73E8","#9334E6","#0F9D58"];
          const lbl = val >= 100000 ? `₹${(val/100000).toFixed(val%100000===0?0:1)}L` : `₹${(val/1000).toFixed(0)}K`;
          return { label: lbl, val, col: colors[i] };
        });

        const colMain = pct >= 100 ? "#0F9D58" : pct >= 50 ? "#1A73E8" : pct >= 25 ? "#E8710A" : "#EA4335";
        const deadlineLabel = new Date(GOAL_DATE).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});

        return (
          <DCard c={`🎯 Income Target — ${goalLabel}`} style={{ marginBottom: 10, border: `1.5px solid ${colMain}30` }}>
            {/* Hero donut + stats */}
            <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap", marginBottom: 16 }}>
              <MiniDonut pct={pct} size={110} sw={12} label={`of ${goalLabel}`} />
              <div style={{ flex: 1, minWidth: 160 }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: colMain, lineHeight: 1 }}>{formatMoney(totalEarned)}</div>
                <div style={{ fontSize: 11, color: C.sec, marginTop: 4 }}>earned towards {goalLabel} target</div>
                <div style={{ marginTop: 10 }}>
                  <PBar pct={pct} col={colMain} h={10} />
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                    <span style={{ fontSize: 9, fontWeight: 700, color: colMain }}>{pct.toFixed(1)}% done</span>
                    <span style={{ fontSize: 9, color: C.muted }}>{formatMoney(remaining)} remaining</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Key metrics */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 8, marginBottom: 16 }}>
              <div style={{ textAlign: "center", padding: "10px 8px", background: C.surface, borderRadius: 10, border: `1px solid ${C.border}` }}>
                <Calendar size={14} color="#EA4335" style={{ margin: "0 auto 4px" }} />
                <div style={{ fontSize: 8, color: C.muted }}>Days Left</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "#EA4335" }}>{daysLeft}</div>
              </div>
              <div style={{ textAlign: "center", padding: "10px 8px", background: C.surface, borderRadius: 10, border: `1px solid ${C.border}` }}>
                <Target size={14} color="#E8710A" style={{ margin: "0 auto 4px" }} />
                <div style={{ fontSize: 8, color: C.muted }}>Need/Day</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "#E8710A" }}>{formatMoney(Math.round(dailyNeeded))}</div>
              </div>
              <div style={{ textAlign: "center", padding: "10px 8px", background: C.surface, borderRadius: 10, border: `1px solid ${C.border}` }}>
                <Zap size={14} color="#9334E6" style={{ margin: "0 auto 4px" }} />
                <div style={{ fontSize: 8, color: C.muted }}>Need/Month</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "#9334E6" }}>{formatMoney(Math.round(monthlyNeeded))}</div>
              </div>
              <div style={{ textAlign: "center", padding: "10px 8px", background: C.surface, borderRadius: 10, border: `1px solid ${C.border}` }}>
                <Star size={14} color="#0F9D58" style={{ margin: "0 auto 4px" }} />
                <div style={{ fontSize: 8, color: C.muted }}>Entries</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: "#0F9D58" }}>{sorted.length}</div>
              </div>
            </div>

            {/* Cumulative Growth vs Ideal Line — LineGraph style */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Cumulative Earnings vs Target Pace</div>
              {(() => {
                const W = 300, h = 130, pad = 24;
                const currentMonth = now.getMonth();
                const allVals = [...cumulative.map(c => c.val), ...idealLine.map(c => c.val), TARGET];
                const max = Math.max(...allVals, 1);
                const min = 0;
                const range = max - min || 1;

                const toX = (i: number) => pad + (i / 11) * (W - pad * 2);
                const toY = (v: number) => h - pad - ((v - min) / range) * (h - pad * 2);

                // Grid lines
                const gridLines = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(min + f * range));

                // Actual line (only up to current month)
                const activeCum = cumulative.slice(0, currentMonth + 1);
                const actualPts = activeCum.map((c, i) => ({ x: toX(i), y: toY(c.val) }));
                const actualPath = actualPts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
                const actualArea = actualPts.length > 1
                  ? `${actualPath} L${actualPts[actualPts.length - 1].x},${h - pad} L${actualPts[0].x},${h - pad} Z`
                  : "";

                // Ideal line (all months)
                const idealPts = idealLine.map((c, i) => ({ x: toX(i), y: toY(c.val) }));
                const idealPath = idealPts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");

                const earningsCol = "#0F9D58";
                const paceCol = "#9AA0A6";

                return (
                  <div style={{ background: C.surface, borderRadius: 12, border: `1px solid ${C.border}`, padding: "16px 12px 8px" }}>
                    <svg width="100%" viewBox={`0 0 ${W} ${h + 18}`} preserveAspectRatio="none" style={{ overflow: "visible" }}>
                      <defs>
                        <linearGradient id="cumEarnGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={earningsCol} stopOpacity={0.22} />
                          <stop offset="100%" stopColor={earningsCol} stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="cumPaceGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={paceCol} stopOpacity={0.12} />
                          <stop offset="100%" stopColor={paceCol} stopOpacity={0.01} />
                        </linearGradient>
                      </defs>

                      {/* Horizontal grid lines */}
                      {gridLines.map((v, i) => (
                        <g key={i}>
                          <line x1={pad} y1={toY(v)} x2={W - pad} y2={toY(v)} stroke={C.border} strokeWidth={0.7} strokeDasharray={i === 0 ? "0" : "3,3"} />
                          <text x={pad - 4} y={toY(v) + 3} textAnchor="end" fontSize={7} fill={C.muted}>{v >= 100000 ? `${(v / 100000).toFixed(1)}L` : v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v}</text>
                        </g>
                      ))}

                      {/* Ideal pace line — thin gray dotted */}
                      <path d={idealPath} fill="none" stroke={paceCol} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="4,3" opacity={0.6} />

                      {/* Actual earnings area + line — thin green */}
                      {actualArea && <path d={actualArea} fill="url(#cumEarnGrad)" />}
                      <path d={actualPath} fill="none" stroke={earningsCol} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />

                      {/* Dots for actual data */}
                      {actualPts.map((p, i) => (
                        <circle key={i} cx={p.x} cy={p.y} r={2.5} fill={C.card} stroke={earningsCol} strokeWidth={1.5}>
                          <title>{MONTHS[i]}: {formatMoney(activeCum[i].val)} earned</title>
                        </circle>
                      ))}

                      {/* Dots for ideal pace — very small */}
                      {idealPts.map((p, i) => (
                        <circle key={`id${i}`} cx={p.x} cy={p.y} r={1.5} fill={paceCol} stroke="none" opacity={0.45}>
                          <title>{MONTHS[i]}: {formatMoney(idealLine[i].val)} ideal</title>
                        </circle>
                      ))}
                      {/* Month labels */}
                      {MONTHS.map((m, i) => (
                        <text key={i} x={toX(i)} y={h + 14} textAnchor="middle" fontSize={7.5} fill={i <= currentMonth ? C.text : C.muted} fontWeight={i === currentMonth ? 700 : 400}>{m.slice(0, 3)}</text>
                      ))}
                    </svg>

                    {/* Legend */}
                    <div style={{ display: "flex", gap: 20, justifyContent: "center", marginTop: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: C.sec }}>
                        <div style={{ width: 18, height: 1.5, background: earningsCol, borderRadius: 2 }} />
                        <span style={{ fontWeight: 600 }}>Your Earnings</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, color: C.muted }}>
                        <div style={{ width: 18, height: 1, background: paceCol, borderRadius: 2, opacity: 0.6, borderTop: `1px dashed ${paceCol}` }} />
                        <span style={{ fontWeight: 500 }}>Ideal Pace</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Monthly Earnings Bars */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Monthly Earnings Breakdown</div>
              <BarChartMoney data={monthlyEarnings.map((v, i) => ({ label: MONTHS[i].slice(0, 3), val: v, col: v > 0 ? colMain : "#DADCE0" }))} h={80} />
            </div>

            {/* Milestones */}
            <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Milestones</div>
            <div style={{ display: "grid", gap: 6 }}>
              {milestones.map(ms => {
                const reached = totalEarned >= ms.val;
                const msPct = Math.min((totalEarned / ms.val) * 100, 100);
                return (
                  <div key={ms.label} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", background: reached ? ms.col + "12" : C.surface, borderRadius: 8, border: `1px solid ${reached ? ms.col + "30" : C.border}` }}>
                    <div style={{ width: 28, height: 28, borderRadius: 8, background: reached ? ms.col + "20" : C.hover, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      {reached ? <Check size={14} color={ms.col} /> : <Target size={14} color={C.muted} />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: reached ? ms.col : C.text }}>{ms.label}</span>
                        <span style={{ fontSize: 10, fontWeight: 600, color: reached ? ms.col : C.muted }}>{msPct.toFixed(0)}%</span>
                      </div>
                      <PBar pct={msPct} col={reached ? ms.col : "#DADCE0"} h={5} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Status message */}
            <div style={{ marginTop: 14, padding: "12px 16px", borderRadius: 10, background: pct >= 100 ? C.greenBg : C.blueBg, border: `1px solid ${pct >= 100 ? C.greenBorder : C.blueBorder}`, textAlign: "center" }}>
              {pct >= 100 ? (
                <>
                  <Trophy size={24} color="#0F9D58" style={{ margin: "0 auto 4px" }} />
                  <div style={{ fontSize: 16, fontWeight: 800, color: "#0F9D58" }}>🎉 TARGET ACHIEVED!</div>
                  <div style={{ fontSize: 11, color: C.sec, marginTop: 2 }}>You hit {goalLabel} — incredible work!</div>
                </>
              ) : (
                <>
                  <Target size={20} color="#1A73E8" style={{ margin: "0 auto 4px" }} />
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#1A73E8" }}>
                    {pct < 10 ? "Just getting started — every rupee counts!" :
                     pct < 25 ? "Building momentum — keep pushing!" :
                     pct < 50 ? "Great progress — almost halfway!" :
                     pct < 75 ? "Over halfway — you can see the finish line!" :
                     "So close — the final stretch!"}
                  </div>
                  <div style={{ fontSize: 10, color: C.sec, marginTop: 4 }}>
                    Earn ~{formatMoney(Math.round(dailyNeeded))}/day or ~{formatMoney(Math.round(monthlyNeeded))}/month to hit {goalLabel} by {deadlineLabel}
                  </div>
                </>
              )}
            </div>
          </DCard>
        );
      })()}

      {/* Day-by-Day Record */}
      <DCard c="Daily Money Record" style={{ marginBottom: 10 }}>
        {sorted.length === 0 ? (
          <div style={{ textAlign: "center", padding: 24, color: C.muted, fontSize: 12 }}>
            <Wallet size={24} color={C.muted} style={{ margin: "0 auto 8px" }} />
            No entries yet. Add your first daily balance above!
          </div>
        ) : (
          <div style={{ maxHeight: 350, overflowY: "auto" }}>
            {[...sorted].reverse().map((entry, ri) => {
              const idx = entries.indexOf(entry);
              const d = new Date(entry.date + "T00:00:00");
              const prevEntry = sorted.find((e, si) => si === sorted.indexOf(entry) - 1);
              const ch = prevEntry ? entry.amount - prevEntry.amount : null;
              return (
                <div key={entry.date} style={{
                  display: "flex", alignItems: "center", gap: 10, padding: "10px 8px",
                  borderBottom: ri < sorted.length - 1 ? `1px solid ${C.border}` : "none",
                }}>
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: ch !== null && ch >= 0 ? "#0F9D5818" : ch !== null ? "#EA433518" : C.hover, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {ch !== null && ch >= 0 ? <ArrowUpRight size={16} color="#0F9D58" /> : ch !== null ? <ArrowDownRight size={16} color="#EA4335" /> : <Wallet size={16} color={C.muted} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: C.text }}>
                      {d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                    </div>
                    {entry.note && <div style={{ fontSize: 10, color: C.muted, marginTop: 1 }}>{entry.note}</div>}
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: "#0F9D58" }}>₹{entry.amount.toLocaleString("en-IN")}</div>
                    {ch !== null && (
                      <div style={{ fontSize: 10, fontWeight: 600, color: ch >= 0 ? "#0F9D58" : "#EA4335" }}>
                        {ch >= 0 ? "+" : ""}₹{Math.abs(ch).toLocaleString("en-IN")}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                    <div onClick={() => openEdit(idx)} style={{ width: 28, height: 28, borderRadius: 6, background: C.hover, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                      <Coins size={12} color={C.muted} />
                    </div>
                    <div onClick={() => handleDelete(idx)} style={{ width: 28, height: 28, borderRadius: 6, background: C.redBg, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                      <X size={12} color="#EA4335" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </DCard>

      {/* Motivational */}
      {sorted.length >= 3 && growth > 0 && (
        <div style={{ background: C.greenBg, border: `1px solid ${C.greenBorder}`, borderRadius: 14, padding: "16px 20px", textAlign: "center" }}>
          <Trophy size={28} color="#0F9D58" style={{ margin: "0 auto 6px" }} />
          <div style={{ fontSize: 15, fontWeight: 800, color: "#0F9D58" }}>Your money is growing! 🚀</div>
          <div style={{ fontSize: 12, color: C.sec, marginTop: 4 }}>
            From ₹{firstEntry!.amount.toLocaleString("en-IN")} to ₹{latestAmount.toLocaleString("en-IN")} — that's a {growthPct}% increase!
          </div>
        </div>
      )}
    </div>
  );
}
