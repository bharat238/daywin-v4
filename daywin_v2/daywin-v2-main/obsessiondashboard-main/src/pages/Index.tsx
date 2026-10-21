import { updatePWAIcon, getCatPercentages } from "@/lib/useDynamicIcon";
import { useState, useEffect, useCallback, useRef, createContext, useContext } from "react";
import {
  TASKS, WATER_IDS, GROUPS, CATS, NON_WATER_TASKS,
  SUNDAY_TASKS, SUNDAY_NON_WATER, SUNDAY_GROUPS, SUNDAY_WATER_IDS,
  sundayCompletionPct, sundayWaterCount,
  MONTHS, DAYS_SHORT, START, END,
  dateKey, isSun, completionPct, waterCount,
  type Task
} from "@/data/tasks";
import { ROLES, JOBS, TIPS, type Job } from "@/data/jobs";
import MoneyView from "@/components/MoneyView";
// (roadmap data is now generated dynamically based on user goals)
import {
  cloudSave, cloudLoad, cloudLoadAll, subscribeToChanges,
  signUp, signIn, signOut, onAuthStateChange, getSession,
  setCurrentUserId, debouncedCloudSave
} from "@/lib/dataSync";
import {
  Sunrise, Heart, Dumbbell, Droplets, BookOpen, Bus, Sparkles,
  UtensilsCrossed, Flame, Briefcase, GraduationCap, CheckCircle,
  Code, Search, Home, Zap, EyeOff, Bot, ClipboardList, Music,
  Power, Moon, Apple, TrendingUp, Star, BarChart3, Calendar,
  Rocket, Trophy, Target, Palette, Smartphone, Coins, Lightbulb,
  ChevronLeft, ChevronRight, Check, Hammer, TreePine,
  User, Timer, Play, Pause, RotateCcw, Plus, X, FileText,
  Award, MapPin, Mail, Phone, Globe, CircleDot, Wallet,
  Menu, ExternalLink, Copy, Map, Settings, Bell, Sun, MoonStar,
  Shield, MessageSquare, HelpCircle, LogOut, Pencil, Send, Lock, Eye,
  Info, ArrowLeft, ChevronDown, Edit3, Trash2, Clock,
  ArrowRight, ListChecks, CheckSquare, Layers, BadgeCheck, Github, Linkedin,
  NotebookPen, StickyNote, Pin, PinOff, Type, AlignLeft, Hash,
  type LucideIcon
} from "lucide-react";

// ═══════════════════════════════════════════════════════════════
// DARK MODE CONTEXT
// ═══════════════════════════════════════════════════════════════
const DarkCtx = createContext(false);
const useDark = () => useContext(DarkCtx);

// Color system - all components use these for dark mode support
const C = {
  bg: "var(--app-bg)",
  card: "var(--app-card)",
  text: "var(--app-text)",
  sec: "var(--app-text-secondary)",
  muted: "var(--app-text-muted)",
  border: "var(--app-border)",
  hover: "var(--app-hover)",
  surface: "var(--app-surface)",
  shadow: "var(--app-shadow)",
  input: "var(--app-input-bg)",
  blueBg: "var(--accent-blue-bg)",
  greenBg: "var(--accent-green-bg)",
  cyanBg: "var(--accent-cyan-bg)",
  redBg: "var(--accent-red-bg)",
  yellowBg: "var(--accent-yellow-bg)",
  purpleBg: "var(--accent-purple-bg)",
  orangeBg: "var(--accent-orange-bg)",
  blueBorder: "var(--accent-blue-border)",
  greenBorder: "var(--accent-green-border)",
  cyanBorder: "var(--accent-cyan-border)",
};

// ═══════════════════════════════════════════════════════════════
// DAILY MOTIVATIONAL QUOTES
// ═══════════════════════════════════════════════════════════════
const DAILY_QUOTES: { text: string; author: string }[] = [
  { text: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln" },
  { text: "The secret of getting ahead is getting started.", author: "Mark Twain" },
  { text: "Success is the sum of small efforts, repeated day in and day out.", author: "Robert Collier" },
  { text: "Don't watch the clock; do what it does — keep going.", author: "Sam Levenson" },
  { text: "Your future is created by what you do today, not tomorrow.", author: "Robert Kiyosaki" },
  { text: "Hard work beats talent when talent doesn't work hard.", author: "Tim Notke" },
  { text: "The only way to do great work is to love what you do.", author: "Steve Jobs" },
  { text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
  { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
  { text: "Action is the foundational key to all success.", author: "Pablo Picasso" },
  { text: "Wake up with determination. Go to bed with satisfaction.", author: "Dwayne Johnson" },
  { text: "Winners are not people who never fail but people who never quit.", author: "Edwin Louis Cole" },
  { text: "The pain you feel today will be the strength you feel tomorrow.", author: "Arnold Schwarzenegger" },
  { text: "Small daily improvements over time lead to stunning results.", author: "Robin Sharma" },
  { text: "Be so good they can't ignore you.", author: "Steve Martin" },
  { text: "Obsessed is a word the lazy use to describe the dedicated.", author: "Grant Cardone" },
  { text: "Your limitation — it's only your imagination.", author: "Unknown" },
  { text: "Push yourself, because no one else is going to do it for you.", author: "Unknown" },
  { text: "Great things never came from comfort zones.", author: "Ben Francia" },
  { text: "Dream it. Wish it. Do it.", author: "Unknown" },
  { text: "The harder you work for something, the greater you'll feel when you achieve it.", author: "Unknown" },
  { text: "Don't stop when you're tired. Stop when you're done.", author: "David Goggins" },
  { text: "Discipline equals freedom.", author: "Jocko Willink" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "The difference between ordinary and extraordinary is that little extra.", author: "Jimmy Johnson" },
  { text: "Ship fast, learn faster. Perfection is the enemy of progress.", author: "Reid Hoffman" },
  { text: "Code today, lead tomorrow. Every line brings you closer to ₹5L.", author: "DayWin" },
  { text: "Your startup won't build itself. Open the editor. Ship one screen.", author: "DayWin" },
  { text: "One more commit. One more push-up. One more glass of water. That's how legends are built.", author: "DayWin" },
  { text: "Consistency is what transforms average into excellence.", author: "Unknown" },
  { text: "The man who moves a mountain begins by carrying away small stones.", author: "Confucius" },
];

function getDailyQuote(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00");
  const start = new Date(d.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((d.getTime() - start.getTime()) / 86400000);
  return DAILY_QUOTES[dayOfYear % DAILY_QUOTES.length];
}

// Icon map
const ICON_MAP: Record<string, LucideIcon> = {
  sunrise: Sunrise, heart: Heart, dumbbell: Dumbbell, droplets: Droplets,
  "book-open": BookOpen, bus: Bus, sparkles: Sparkles, "utensils-crossed": UtensilsCrossed,
  flame: Flame, briefcase: Briefcase, "graduation-cap": GraduationCap,
  "check-circle": CheckCircle, code: Code, search: Search, home: Home,
  zap: Zap, "eye-off": EyeOff, bot: Bot, "clipboard-list": ClipboardList,
  music: Music, power: Power, moon: Moon, apple: Apple,
  "trending-up": TrendingUp, star: Star, "bar-chart-3": BarChart3,
  calendar: Calendar, rocket: Rocket, trophy: Trophy, target: Target,
  palette: Palette, smartphone: Smartphone, coins: Coins, lightbulb: Lightbulb,
  hammer: Hammer, "tree-pine": TreePine, timer: Timer,
};

function TaskIcon({ name, size = 16, color, className }: { name: string; size?: number; color?: string; className?: string }) {
  const Icon = ICON_MAP[name];
  if (!Icon) return null;
  return <Icon size={size} color={color} className={className} strokeWidth={1.8} />;
}

// ═══════════════════════════════════════════════════════════════
// STORAGE HELPERS — Isolated storage namespaces for Demo vs. Cloud
// ═══════════════════════════════════════════════════════════════
const STORAGE_PREFIX = "notion2026:";
const DEMO_STORAGE_PREFIX = "notion2026:demo:";
const AUTH_MODE_KEY = "daywin:auth_mode";

function getIsDemoActive(): boolean {
  try {
    return localStorage.getItem(AUTH_MODE_KEY) === "demo";
  } catch {
    return false;
  }
}

let isDemoSession = getIsDemoActive();

export function setDemoModeActive(active: boolean) {
  isDemoSession = active;
  try {
    if (active) {
      localStorage.setItem(AUTH_MODE_KEY, "demo");
    } else {
      localStorage.removeItem(AUTH_MODE_KEY);
    }
  } catch {}
}

export function isDemoModeActive(): boolean {
  return isDemoSession;
}

function getStoragePrefix(): string {
  return isDemoSession ? DEMO_STORAGE_PREFIX : STORAGE_PREFIX;
}

function saveData(key: string, val: unknown) {
  const prefix = getStoragePrefix();
  try { localStorage.setItem(prefix + key, JSON.stringify(val)); } catch {}
  // Only save to cloud if NOT in demo mode
  if (!isDemoSession) {
    debouncedCloudSave(key, val, 300);
  }
}

function loadData<T>(key: string, fallback: T): T {
  const prefix = getStoragePrefix();
  try {
    const v = localStorage.getItem(prefix + key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

function loadAllDayData(): Record<string, Record<string, boolean>> {
  const prefix = getStoragePrefix();
  const dayPrefix = prefix + "day:";
  const data: Record<string, Record<string, boolean>> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(dayPrefix)) {
        const dateStr = k.replace(dayPrefix, "");
        const val = localStorage.getItem(k);
        if (val) data[dateStr] = JSON.parse(val);
      }
    }
    // Only in non-demo mode, check legacy un-prefixed keys for backward compatibility
    if (!isDemoSession) {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX) && !k.startsWith(DEMO_STORAGE_PREFIX) && !k.includes(":day:") && !k.includes(":goals") && !k.includes(":events") && !k.includes(":timer") && !k.includes(":profile")) {
          const dateStr = k.replace(STORAGE_PREFIX, "");
          if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr) && !data[dateStr]) {
            const val = localStorage.getItem(k);
            if (val) { data[dateStr] = JSON.parse(val); saveData("day:" + dateStr, JSON.parse(val)); }
          }
        }
      }
    }
  } catch {}
  return data;
}

// ═══════════════════════════════════════════════════════════════
// CHART PRIMITIVES
// ═══════════════════════════════════════════════════════════════
function Donut({ pct, size = 110, sw = 12, sub = "" }: { pct: number; size?: number; sw?: number; sub?: string }) {
  const r = (size - sw) / 2, cx = size / 2, cy = size / 2, c = 2 * Math.PI * r;
  const col = pct === 100 ? "#0F9D58" : pct >= 70 ? "#1A73E8" : pct >= 40 ? "#F9AB00" : "#DADCE0";
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={C.hover} strokeWidth={sw} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={col} strokeWidth={sw}
          strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} strokeLinecap="round"
          style={{ transition: "stroke-dashoffset .7s cubic-bezier(.4,0,.2,1)" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontSize: size > 95 ? 20 : 13, fontWeight: 800, color: C.text, lineHeight: 1 }}>{pct}%</span>
        {sub && <span style={{ fontSize: 9, color: C.muted, marginTop: 2, textAlign: "center", lineHeight: 1.3 }}>{sub}</span>}
      </div>
    </div>
  );
}

function PBar({ pct, col = "#1A73E8", h = 7, animated = true }: { pct: number; col?: string; h?: number; animated?: boolean }) {
  return (
    <div style={{ height: h, background: col + "22", borderRadius: h, overflow: "hidden", width: "100%" }}>
      <div style={{ height: "100%", width: `${Math.min(pct, 100)}%`, background: col, borderRadius: h,
        transition: animated ? "width .6s cubic-bezier(.4,0,.2,1)" : "none" }} />
    </div>
  );
}

function LineGraph({ data, col = "#1A73E8", h = 85 }: { data: { label: string; val: number }[]; col?: string; h?: number }) {
  if (!data || data.length < 2) return (
    <div style={{ height: h, display: "flex", alignItems: "center", justifyContent: "center", color: C.muted, fontSize: 11, fontStyle: "italic", gap: 6 }}>
      <TrendingUp size={14} /> Complete tasks to see your trend graph
    </div>
  );
  const W = 300, pad = 14, vals = data.map(d => d.val), max = Math.max(...vals, 1);
  const pts = vals.map((v, i) => ({ x: pad + (i / (vals.length - 1)) * (W - pad * 2), y: h - pad - ((v / max) * (h - pad * 2)) }));
  const path = pts.map((p, i) => i === 0 ? `M${p.x},${p.y}` : `L${p.x},${p.y}`).join(" ");
  const area = `${path} L${pts[pts.length - 1].x},${h - pad} L${pts[0].x},${h - pad} Z`;
  const gid = `lg${col.replace("#", "")}`;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none" style={{ overflow: "visible" }}>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={col} stopOpacity={0.22} />
        <stop offset="100%" stopColor={col} stopOpacity={0.01} />
      </linearGradient></defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={path} fill="none" stroke={col} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={3.5} fill={C.card} stroke={col} strokeWidth={2}>
          <title>{data[i].label}: {data[i].val}%</title>
        </circle>
      ))}
      {data.map((d, i) => {
        const x = pad + (i / (vals.length - 1)) * (W - pad * 2);
        return <text key={i} x={x} y={h + 1} textAnchor="middle" fontSize={8} fill={C.muted}>{d.label}</text>;
      })}
    </svg>
  );
}

function BarChart({ data, h = 80 }: { data: { label: string; val: number; cat: string }[]; h?: number }) {
  const max = Math.max(...data.map(d => d.val), 1);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: h, paddingBottom: 16, position: "relative" }}>
      {data.map((d, i) => {
        const bh = Math.max((d.val / max) * (h - 20), d.val > 0 ? 4 : 0);
        const c = CATS[d.cat] ? CATS[d.cat].color : "#1A73E8";
        return (
          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
            <span style={{ fontSize: 8, color: C.muted, fontWeight: 600 }}>{d.val}%</span>
            <div style={{ width: "100%", height: bh, background: c, borderRadius: "4px 4px 0 0", transition: "height .5s" }} />
            <span style={{ fontSize: 7, color: C.muted, position: "absolute", bottom: 0, whiteSpace: "nowrap" }}>{d.label.slice(0, 6)}</span>
          </div>
        );
      })}
    </div>
  );
}

function Heatmap35({ allData }: { allData: Record<string, Record<string, boolean>> }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 35 }, (_, i) => {
    const d = new Date(today); d.setDate(d.getDate() - 34 + i);
    if (d > today) return null;
    const key = dateKey(d), sunDay = isSun(d);
    const done = allData[key] || {};
    const pct = sunDay ? sundayCompletionPct(done) : completionPct(done);
    const bg = pct === 100 ? "#0F9D58" : pct >= 70 ? "#34A853" : pct >= 40 ? "#FBBC04" : pct >= 1 ? "#EA8600" : C.hover;
    return { key, pct, bg, d, isToday: dateKey(d) === dateKey(today), sunDay };
  }).filter(Boolean) as { key: string; pct: number; bg: string; d: Date; isToday: boolean; sunDay: boolean }[];
  return (
    <div>
      <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
        {days.map(day => (
          <div key={day.key}
            title={`${day.d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} ${day.sunDay ? `— Sunday — ${day.pct}% done` : `— ${day.pct}% done`}`}
            style={{ width: 18, height: 18, borderRadius: 3, background: day.bg,
              border: `1.5px solid ${day.isToday ? "#1A73E8" : "transparent"}`, cursor: "pointer", transition: "transform .12s" }}
            onMouseEnter={e => (e.target as HTMLElement).style.transform = "scale(1.4)"}
            onMouseLeave={e => (e.target as HTMLElement).style.transform = "scale(1)"} />
        ))}
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 8, alignItems: "center", flexWrap: "wrap" }}>
        {[["var(--app-hover)", "0%"], ["#EA8600", "1-39%"], ["#FBBC04", "40-69%"], ["#34A853", "70-99%"], ["#0F9D58", "100%"]].map(([bg, l]) => (
          <div key={l} style={{ display: "flex", alignItems: "center", gap: 3 }}>
            <div style={{ width: 10, height: 10, borderRadius: 2, background: bg, border: `1px solid ${C.border}` }} />
            <span style={{ fontSize: 8, color: C.muted }}>{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// WATER TRACKER WIDGETS
// ═══════════════════════════════════════════════════════════════
function WaterWidget({ done, toggle }: { done: Record<string, boolean>; toggle: (id: string) => void }) {
  const wc = waterCount(done), ml = wc * 200, total = WATER_IDS.length;
  const targetMl = total * 200;
  const pct = Math.round((wc / total) * 100);
  const col = wc >= total ? "#0F9D58" : wc >= Math.floor(total * 0.66) ? "#1A73E8" : wc >= Math.floor(total * 0.33) ? "#00ACC1" : "#BDC1C6";
  return (
    <div style={{ background: C.cyanBg, border: `1px solid var(--accent-cyan-border, ${C.border})`, borderRadius: 14, padding: "16px 18px", marginBottom: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--water-glass-active)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Droplets size={20} color="var(--water-icon-active)" />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: "var(--water-title)" }}>Daily Water Intake</div>
            <div style={{ fontSize: 11, color: "var(--water-subtitle)" }}>Goal: ~{(targetMl / 1000).toFixed(1)}L</div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: col }}>{ml}ml / {targetMl}ml</div>
          <div style={{ fontSize: 10, color: C.muted }}>{wc}/{total} glasses</div>
        </div>
      </div>
      <PBar pct={pct} col={col} h={9} />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill,minmax(32px,1fr))`, gap: 5, marginTop: 14 }}>
        {WATER_IDS.map((id, i) => {
          const task = TASKS.find(t => t.id === id);
          const drunk = !!done[id];
          return (
            <div key={id} onClick={() => toggle(id)}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", transition: "transform .15s" }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.transform = "scale(1.12)"}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.transform = "scale(1)"}
              title={task ? task.label : ""}>
              <div style={{ width: 28, height: 28, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
                background: drunk ? "var(--water-glass-active)" : "var(--water-glass-inactive)", transition: "all .2s" }}>
                <Droplets size={14} color={drunk ? "var(--water-icon-active)" : "var(--water-icon-inactive)"} />
              </div>
              <div style={{ fontSize: 6, color: drunk ? "#1A73E8" : C.muted, fontWeight: 700, textAlign: "center", lineHeight: 1.2 }}>
                G{i + 1}
              </div>
              {drunk && <Check size={10} color="#0F9D58" strokeWidth={3} />}
            </div>
          );
        })}
      </div>
      {wc >= total && (
        <div style={{ marginTop: 12, padding: "8px 12px", background: C.greenBg, borderRadius: 8, textAlign: "center", fontSize: 12, fontWeight: 700, color: "#0F9D58", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <Trophy size={16} color="#0F9D58" /> Water goal achieved!
        </div>
      )}
    </div>
  );
}

function SundayWaterWidget({ done, toggle }: { done: Record<string, boolean>; toggle: (id: string) => void }) {
  const wc = sundayWaterCount(done), ml = wc * 200, total = SUNDAY_WATER_IDS.length;
  const targetMl = total * 200;
  const pct = Math.round((wc / total) * 100);
  const col = wc >= total ? "#0F9D58" : wc >= Math.floor(total * 0.66) ? "#1A73E8" : wc >= Math.floor(total * 0.33) ? "#00ACC1" : "#BDC1C6";
  return (
    <div style={{ background: C.cyanBg, border: `1px solid var(--accent-cyan-border, ${C.border})`, borderRadius: 14, padding: "16px 18px", marginBottom: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--water-glass-active)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Droplets size={20} color="var(--water-icon-active)" />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: "var(--water-title)" }}>Sunday Water Intake</div>
            <div style={{ fontSize: 11, color: "var(--water-subtitle)" }}>Goal: ~{(targetMl / 1000).toFixed(1)}L</div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: col }}>{ml}ml / {targetMl}ml</div>
          <div style={{ fontSize: 10, color: C.muted }}>{wc}/{total} glasses</div>
        </div>
      </div>
      <PBar pct={pct} col={col} h={9} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(32px,1fr))", gap: 5, marginTop: 14 }}>
        {SUNDAY_WATER_IDS.map((id, i) => {
          const task = SUNDAY_TASKS.find(t => t.id === id);
          const drunk = !!done[id];
          return (
            <div key={id} onClick={() => toggle(id)}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, cursor: "pointer", transition: "transform .15s" }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.transform = "scale(1.12)"}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.transform = "scale(1)"}
              title={task ? task.label : ""}>
              <div style={{ width: 28, height: 28, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center",
                background: drunk ? "var(--water-glass-active)" : "var(--water-glass-inactive)", transition: "all .2s" }}>
                <Droplets size={14} color={drunk ? "var(--water-icon-active)" : "var(--water-icon-inactive)"} />
              </div>
              <div style={{ fontSize: 6, color: drunk ? "#1A73E8" : C.muted, fontWeight: 700, textAlign: "center", lineHeight: 1.2 }}>
                G{i + 1}
              </div>
              {drunk && <Check size={10} color="#0F9D58" strokeWidth={3} />}
            </div>
          );
        })}
      </div>
      {wc >= total && (
        <div style={{ marginTop: 12, padding: "8px 12px", background: C.greenBg, borderRadius: 8, textAlign: "center", fontSize: 12, fontWeight: 700, color: "#0F9D58", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <Trophy size={16} color="#0F9D58" /> Sunday water goal achieved!
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// QUOTE CARD
// ═══════════════════════════════════════════════════════════════
function QuoteCard({ dateStr }: { dateStr: string }) {
  const q = getDailyQuote(dateStr);
  return (
    <div style={{
      background: C.card,
      borderRadius: 14,
      padding: "24px 28px",
      marginBottom: 20,
      border: `1px solid ${C.border}`,
      boxShadow: `0 2px 12px ${C.shadow}`,
    }}>
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.8, textTransform: "uppercase", color: C.muted, marginBottom: 14 }}>
        Quote of the Day
      </div>
      <div style={{
        fontSize: 20,
        fontWeight: 700,
        color: C.text,
        lineHeight: 1.6,
        fontFamily: "'Playfair Display', Georgia, serif",
      }}>
        &ldquo;{q.text}&rdquo;
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// SPLASH SCREEN
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
// DAYWIN RING ICON — Reusable SVG app icon (progress rings)
// ═══════════════════════════════════════════════════════════════
function RingIcon({ size = 36, pcts = [65,60,40,55,75,80,50,30] }: { size?: number; pcts?: number[] }) {
  const cats = [
    "#1a1a18","#1A73E8","#9334E6","#F9AB00",
    "#0F9D58","#EA4335","#0097A7","#E8710A",
  ];
  const SW = size * 0.0875;
  const GAP = size * 0.05;
  const cx = size / 2;
  const outerR = size / 2 - SW / 2 - size * 0.02;
  const centerR = size * 0.07;
  const overall = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
  const cc = overall >= 80 ? "#0F9D58" : overall >= 55 ? "#1A73E8" : overall >= 35 ? "#F9AB00" : "#EA4335";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0, borderRadius: size * 0.2, overflow: "hidden" }}>
      <rect width={size} height={size} rx={size * 0.2} fill="white"/>
      {cats.map((color, i) => {
        const r = outerR - i * (SW + GAP);
        if (r < SW * 0.8) return null;
        const pct = pcts[i] ?? 0;
        const circ = 2 * Math.PI * r;
        const filled = circ * (pct / 100);
        const tipAngle = (pct / 100) * 2 * Math.PI - Math.PI / 2;
        const tx = cx + r * Math.cos(tipAngle);
        const ty = cx + r * Math.sin(tipAngle);
        const dr = SW / 2 + size * 0.01;
        return (
          <g key={i}>
            <circle cx={cx} cy={cx} r={r} fill="none" stroke={color} strokeWidth={SW} opacity={0.12}/>
            {pct > 0 && (
              <circle cx={cx} cy={cx} r={r} fill="none" stroke={color} strokeWidth={SW}
                strokeDasharray={`${filled.toFixed(2)} ${(circ-filled).toFixed(2)}`}
                strokeDashoffset={(circ*0.25).toFixed(2)} strokeLinecap="round"
                style={{ transition: "stroke-dasharray 0.5s cubic-bezier(.4,0,.2,1)" }}/>
            )}
            {pct > 3 && (
              <>
                <circle cx={tx} cy={ty} r={dr + size * 0.011} fill="white"/>
                <circle cx={tx} cy={ty} r={dr} fill={color}/>
              </>
            )}
          </g>
        );
      })}
      <circle cx={cx} cy={cx} r={centerR} fill="white" stroke="#e8e6e0" strokeWidth={size * 0.006}/>
      <text x={cx} y={cx + 1} textAnchor="middle" dominantBaseline="central"
        fontSize={centerR * 0.85} fontWeight="700" fill={cc} fontFamily="sans-serif">{overall}%</text>
    </svg>
  );
}

// ── ColorIcon: uses the uploaded colorful ring image
function ColorIcon({ size = 60 }: { size?: number }) {
  return (
    <img
      src="./daywin-icon-color.png"
      width={size}
      height={size}
      alt="DayWin"
      style={{
        borderRadius: size * 0.22,
        display: "block",
        objectFit: "cover",
        flexShrink: 0,
        margin: "0 auto",
        boxShadow: "0 4px 16px rgba(26,115,232,0.18)",
      }}
    />
  );
}

function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(p => {
        if (p >= 100) { clearInterval(interval); setTimeout(onComplete, 300); return 100; }
        return p + 2;
      });
    }, 50);
    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <div style={{
      minHeight: "100dvh", width: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      background: C.bg, fontFamily: "'Plus Jakarta Sans',sans-serif", padding: "0 20px", boxSizing: "border-box",
    }}>
      <div style={{ animation: "fadeUp .8s ease-out", textAlign: "center", width: "100%", maxWidth: 360 }}>
        <div style={{ margin: "0 auto 20px", display: "flex", justifyContent: "center", alignItems: "center" }}>
          <ColorIcon size={80} />
        </div>
        <h1 style={{ fontSize: 32, fontWeight: 800, color: C.text, margin: "0 0 8px", letterSpacing: -1 }}>
          DayWin
        </h1>
        <p style={{ fontSize: 13, color: C.muted, margin: "0 0 36px" }}>
          Win every day — track goals, habits, money and more.
        </p>
        <div style={{ width: "100%", maxWidth: 240, height: 6, background: C.hover, borderRadius: 3, overflow: "hidden", margin: "0 auto" }}>
          <div style={{
            height: "100%", background: "linear-gradient(90deg,#1A73E8,#4A9AF5)",
            borderRadius: 3, width: `${progress}%`, transition: "width .1s linear",
          }} />
        </div>
        <p style={{ fontSize: 11, color: C.muted, marginTop: 12, animation: "splashPulse 1.5s infinite" }}>
          Loading DayWin...
        </p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// AUTH SCREEN
// ═══════════════════════════════════════════════════════════════
function AuthScreen({
  onLogin,
  onContinueDemo,
}: {
  onLogin: (user: { name: string; email: string }) => void;
  onContinueDemo: () => void;
}) {
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const formatAuthError = (errMessage: string) => {
    const lower = errMessage.toLowerCase();
    if (lower.includes("fetch") || lower.includes("network") || lower.includes("failed to fetch")) {
      return "Could not connect to Supabase auth server (Fetch Failed). The project backend may be paused or offline. You can continue in Demo Mode below to use DayWin locally.";
    }
    return errMessage;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password.trim()) { setError("Please fill in all fields."); return; }
    if (isSignup && !name.trim()) { setError("Please enter your name."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }

    setLoading(true);
    try {
      if (isSignup) {
        const { data, error: err } = await signUp(email.trim(), password, name.trim());
        if (err) {
          setError(formatAuthError(err.message || "Failed to create account"));
          setLoading(false);
          return;
        }
        if (data?.user) {
          onLogin({ name: name.trim(), email: data.user.email || email.trim() });
        }
      } else {
        const { data, error: err } = await signIn(email.trim(), password);
        if (err) {
          setError(formatAuthError(err.message || "Failed to sign in"));
          setLoading(false);
          return;
        }
        if (data?.user) {
          const displayName = data.user.user_metadata?.display_name || data.user.email?.split("@")[0] || "User";
          onLogin({ name: displayName, email: data.user.email || email.trim() });
        }
      }
    } catch (err: any) {
      setError(formatAuthError(err?.message || "Something went wrong"));
    }
    setLoading(false);
  };

  return (
    <div style={{
      minHeight: "100dvh", width: "100%", display: "flex", alignItems: "center", justifyContent: "center",
      background: C.bg, padding: "16px", fontFamily: "'Plus Jakarta Sans',sans-serif", boxSizing: "border-box",
    }}>
      <div style={{
        width: "100%", maxWidth: 400, background: C.card, borderRadius: 20,
        border: `1px solid ${C.border}`, padding: "28px 20px", boxSizing: "border-box",
        boxShadow: `0 8px 40px ${C.shadow}`, animation: "fadeUp .5s ease-out",
      }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ margin: "0 auto 14px", display: "flex", justifyContent: "center", alignItems: "center" }}>
            <ColorIcon size={64} />
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: C.text, margin: "0 0 4px" }}>
            DayWin
          </h2>
          <p style={{ fontSize: 12, color: C.muted, margin: 0 }}>
            {isSignup ? "Create your account to start" : "Welcome back! Log in to continue"}
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          {isSignup && (
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 }}>Full Name</label>
              <div style={{ display: "flex", alignItems: "center", background: C.input, border: `1px solid ${C.border}`, borderRadius: 10, padding: "0 12px" }}>
                <User size={16} color={C.muted} />
                <input value={name} onChange={e => setName(e.target.value)} placeholder="Your full name"
                  style={{ flex: 1, border: "none", background: "transparent", padding: "11px 10px", fontSize: 13, color: C.text, outline: "none" }} />
              </div>
            </div>
          )}
          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 }}>Email</label>
            <div style={{ display: "flex", alignItems: "center", background: C.input, border: `1px solid ${C.border}`, borderRadius: 10, padding: "0 12px" }}>
              <Mail size={16} color={C.muted} />
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                style={{ flex: 1, border: "none", background: "transparent", padding: "11px 10px", fontSize: 13, color: C.text, outline: "none" }} />
            </div>
          </div>
          <div style={{ marginBottom: 18 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 }}>Password</label>
            <div style={{ display: "flex", alignItems: "center", background: C.input, border: `1px solid ${C.border}`, borderRadius: 10, padding: "0 12px" }}>
              <Lock size={16} color={C.muted} />
              <input type={showPw ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                style={{ flex: 1, border: "none", background: "transparent", padding: "11px 10px", fontSize: 13, color: C.text, outline: "none" }} />
              <div onClick={() => setShowPw(!showPw)} style={{ cursor: "pointer", padding: 4 }}>
                {showPw ? <EyeOff size={16} color={C.muted} /> : <Eye size={16} color={C.muted} />}
              </div>
            </div>
          </div>

          {error && (
            <div style={{ background: C.redBg, border: `1px solid #EA433530`, borderRadius: 8, padding: "10px 12px", marginBottom: 14, fontSize: 12, color: "#EA4335", fontWeight: 600, lineHeight: 1.5 }}>
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} style={{
            width: "100%", padding: "12px", borderRadius: 10, border: "none",
            background: loading ? C.hover : "linear-gradient(135deg,#1A73E8,#1557B0)", color: loading ? C.muted : "#fff",
            fontSize: 14, fontWeight: 700, cursor: loading ? "wait" : "pointer", marginBottom: 14,
            opacity: loading ? 0.7 : 1,
          }}>
            {loading ? "Please wait..." : isSignup ? "Create Account" : "Log In"}
          </button>
        </form>

        {/* Continue in Demo Mode */}
        <div style={{ margin: "16px 0 14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ flex: 1, height: 1, background: C.border }} />
            <span style={{ fontSize: 10, color: C.muted, textTransform: "uppercase", letterSpacing: 1, fontWeight: 700 }}>OR</span>
            <div style={{ flex: 1, height: 1, background: C.border }} />
          </div>

          <button
            type="button"
            onClick={onContinueDemo}
            style={{
              width: "100%", padding: "12px", borderRadius: 10,
              border: `1.5px dashed #1A73E880`,
              background: C.blueBg, color: "#1A73E8",
              fontSize: 13, fontWeight: 700, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              transition: "all .15s ease",
            }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = "#1A73E8")}
            onMouseLeave={e => (e.currentTarget.style.borderColor = "#1A73E880")}
          >
            <Sparkles size={16} color="#1A73E8" />
            <span>Continue in Demo Mode</span>
          </button>
          <div style={{ fontSize: 11, color: C.muted, textAlign: "center", marginTop: 6 }}>
            No account required · Local offline data storage
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: 14, paddingTop: 12, borderTop: `1px solid ${C.border}` }}>
          <span style={{ fontSize: 12, color: C.muted }}>
            {isSignup ? "Already have an account?" : "Don't have an account?"}
          </span>
          <span onClick={() => { setIsSignup(!isSignup); setError(""); }}
            style={{ fontSize: 12, color: "#1A73E8", fontWeight: 700, cursor: "pointer", marginLeft: 6 }}>
            {isSignup ? "Log In" : "Sign Up"}
          </span>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// SIDEBAR
// ═══════════════════════════════════════════════════════════════
function SidebarContent({
  view, setView, allData, onClose, userName, selectedDate, isDemo, onExitDemo
}: {
  view: string;
  setView: (v: string) => void;
  allData: Record<string, Record<string, boolean>>;
  onClose?: () => void;
  userName?: string;
  selectedDate: string;
  isDemo?: boolean;
  onExitDemo?: () => void;
}) {
  const dark = useDark();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const elapsed = Math.max(0, Math.round((today.getTime() - START.getTime()) / 86400000) + 1);
  const totalDays = Math.round((END.getTime() - START.getTime()) / 86400000) + 1;
  const perfect = Object.entries(allData).filter(([k, v]) => {
    const d = new Date(k + "T00:00:00");
    return isSun(d) ? sundayCompletionPct(v) === 100 : completionPct(v) === 100;
  }).length;

  // Use selectedDate for At a Glance progress
  const viewDate = new Date(selectedDate + "T00:00:00");
  const isSunday = isSun(viewDate);
  const viewDone = allData[selectedDate] ? (isSunday ? sundayCompletionPct(allData[selectedDate]) : completionPct(allData[selectedDate])) : 0;
  const wView = allData[selectedDate] ? (isSunday ? sundayWaterCount(allData[selectedDate]) : waterCount(allData[selectedDate])) : 0;
  const waterTotal = isSunday ? SUNDAY_WATER_IDS.length : WATER_IDS.length;
  const isToday = selectedDate === dateKey(today);
  const viewDateLabel = isToday ? "Today" : viewDate.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

  const nav: { id: string; icon: LucideIcon; label: string }[] = [
    { id: "today",       icon: ClipboardList, label: "Today" },
    { id: "dashboard",   icon: BarChart3,     label: "Dashboard" },
    { id: "money",       icon: Wallet,        label: "Money" },
    { id: "notes",       icon: NotebookPen,   label: "Notes" },
    { id: "calendar",    icon: Calendar,      label: "Calendar" },
    { id: "timer",       icon: Timer,         label: "Timer" },
    { id: "goals",       icon: Rocket,        label: "Goals & Dreams" },
    { id: "my-schedule", icon: ListChecks,    label: "My Schedule" },
    { id: "joblinks",    icon: Briefcase,     label: "Job Links" },
    { id: "roadmap",     icon: Map,           label: "Roadmap" },
    { id: "profile",     icon: User,          label: "Profile" },
  ];

  const handleNav = (id: string) => { setView(id); onClose?.(); };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden", background: C.surface }}>
      <div style={{ padding: "18px 18px 16px", borderBottom: `1px solid ${C.border}` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => handleNav("profile")}>
            <div style={{
              width: 36, height: 36,
              background: isDemo ? "#F59E0B" : "#1A73E8",
              borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0,
              boxShadow: isDemo ? "0 2px 8px rgba(245,158,11,0.3)" : "0 2px 8px rgba(26,115,232,0.3)",
              fontSize: 16, fontWeight: 800, color: "#fff"
            }}>
              {isDemo ? "D" : (userName || "D")[0].toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: C.text, lineHeight: 1.1 }}>
                {isDemo ? "Demo User" : (userName || "You")}
              </div>
              <div style={{ fontSize: 10, color: isDemo ? "#D97706" : C.muted, marginTop: 2, fontWeight: isDemo ? 700 : 400 }}>
                {isDemo ? "Demo Mode (Local)" : "DayWin · AAB"}
              </div>
            </div>
          </div>
          {onClose && (
            <div onClick={onClose} style={{ cursor: "pointer", padding: 4, borderRadius: 6 }}>
              <X size={18} color={C.muted} />
            </div>
          )}
        </div>
      </div>
      <div style={{ padding: "12px 10px", flex: 1, overflowY: "auto" }}>
        <div style={{ fontSize: 9, color: C.muted, fontWeight: 700, padding: "2px 10px 6px", letterSpacing: 1.3, textTransform: "uppercase" }}>Workspace</div>
        {nav.map(n => {
          const NavIcon = n.icon;
          const isActive = view === n.id;
          return (
            <div key={n.id} onClick={() => handleNav(n.id)}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 8, cursor: "pointer", marginBottom: 2,
                background: isActive ? C.blueBg : "transparent", color: isActive ? "#1A73E8" : C.sec,
                fontWeight: isActive ? 700 : 500, fontSize: 13, transition: "all .15s" }}
              onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = C.hover; }}
              onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
              <NavIcon size={16} strokeWidth={isActive ? 2.2 : 1.8} />{n.label}
            </div>
          );
        })}
        <div style={{ margin: "16px 4px 0", padding: 14, background: C.card, borderRadius: 10, border: `1px solid ${C.border}`, boxShadow: `0 1px 3px ${C.shadow}` }}>
          <div style={{ fontSize: 9, color: C.muted, fontWeight: 700, letterSpacing: 1, marginBottom: 10, display: "flex", alignItems: "center", gap: 5 }}>
            <Target size={10} /> AT A GLANCE
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: C.sec }}>{viewDateLabel} tasks</span>
            <span style={{ fontSize: 11, fontWeight: 700, color: viewDone === 100 ? "#0F9D58" : "#1A73E8" }}>{viewDone}%</span>
          </div>
          <PBar pct={viewDone} col={viewDone === 100 ? "#0F9D58" : "#1A73E8"} h={5} />
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: C.sec }}>{viewDateLabel} water</span>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#00ACC1" }}>{wView * 200}ml / {waterTotal * 200}ml</span>
          </div>
          <PBar pct={waterTotal > 0 ? Math.round((wView / waterTotal) * 100) : 0} col="#00ACC1" h={5} />
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}>
            {[{ v: perfect, l: "Perfect", c: "#0F9D58", icon: Star }, { v: elapsed, l: "Days in", c: "#1A73E8", icon: Calendar }, { v: Math.max(0, totalDays - elapsed), l: "Left", c: "#EA4335", icon: Target }].map(s => (
              <div key={s.l} style={{ textAlign: "center" }}>
                <s.icon size={12} color={s.c} style={{ margin: "0 auto 3px" }} />
                <div style={{ fontSize: 17, fontWeight: 800, color: s.c }}>{s.v}</div>
                <div style={{ fontSize: 8, color: C.muted }}>{s.l}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ margin: "12px 4px 0", padding: 14, background: C.blueBg, borderRadius: 10, border: `1px solid ${C.blueBorder}` }}>
          <div style={{ fontSize: 9, color: "#1E40AF", fontWeight: 700, letterSpacing: 1, marginBottom: 10, display: "flex", alignItems: "center", gap: 5 }}>
            <Rocket size={10} /> ACTIVE GOALS
          </div>
          {(() => {
            const userGoals = loadData<UserGoal[]>("user:goals", []);
            const activeGoals = userGoals.filter(g => g.progress < 100).slice(0, 4);
            if (activeGoals.length === 0) return (
              <div style={{ fontSize: 10, color: "#60A5FA", fontStyle: "italic", padding: "4px 0" }}>
                No goals yet — add some in Goals &amp; Dreams
              </div>
            );
            return activeGoals.map(g => (
              <div key={g.id} style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 8 }}>
                <div style={{ width: 30, height: 30, borderRadius: 8, background: g.color + "25", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <TaskIcon name={g.icon} size={14} color={g.color} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: g.color, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{g.title}</div>
                  <div style={{ fontSize: 9, color: "#60A5FA" }}>{g.progress}% complete</div>
                </div>
              </div>
            ));
          })()}
        </div>
      </div>
      <div style={{ borderTop: `1px solid ${C.border}` }}>
        <div style={{ padding: "10px 18px" }}>
          {(() => {
            const onb = loadData<OnboardingData | null>("onboarding:data", null);
            const goalLabel = onb?.goalAmount
              ? (onb.goalAmount >= 100000 ? `₹${(onb.goalAmount/100000).toFixed(onb.goalAmount%100000===0?0:1)}L` : `₹${(onb.goalAmount/1000).toFixed(0)}K`)
              : null;
            const deadlineLabel = onb?.goalDate
              ? new Date(onb.goalDate).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})
              : null;
            const startLabel = onb?.startDate
              ? new Date(onb.startDate).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})
              : null;
            return goalLabel ? (
              <div style={{ fontSize: 10, color: C.muted, lineHeight: 1.7 }}>
                {startLabel && <>Started {startLabel}<br /></>}
                Target: {goalLabel}{deadlineLabel && ` by ${deadlineLabel}`}
              </div>
            ) : (
              <div style={{ fontSize: 10, color: C.muted, lineHeight: 1.7 }}>Set your goal in Settings to see your target here</div>
            );
          })()}
        </div>
        <div onClick={() => handleNav("settings")}
          style={{
            display: "flex", alignItems: "center", gap: 10, padding: "11px 18px", cursor: "pointer",
            borderTop: `1px solid ${C.border}`,
            background: view === "settings" || view.startsWith("settings:") ? C.blueBg : "transparent",
            color: view === "settings" || view.startsWith("settings:") ? "#1A73E8" : C.sec,
            fontWeight: view === "settings" || view.startsWith("settings:") ? 700 : 500, fontSize: 13, transition: "all .15s",
          }}
          onMouseEnter={e => { if (view !== "settings") (e.currentTarget as HTMLElement).style.background = C.hover; }}
          onMouseLeave={e => { if (view !== "settings") (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
          <Settings size={16} strokeWidth={view === "settings" ? 2.2 : 1.8} /> Settings
        </div>
        {isDemo && onExitDemo && (
          <div onClick={onExitDemo}
            style={{
              display: "flex", alignItems: "center", gap: 10, padding: "10px 18px", cursor: "pointer",
              borderTop: `1px solid ${C.border}`,
              color: "#EA4335", fontWeight: 700, fontSize: 12, transition: "all .15s",
            }}
            onMouseEnter={e => (e.currentTarget.style.background = C.redBg)}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
            <LogOut size={15} color="#EA4335" /> Exit Demo Mode
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MOBILE DRAWER MENU (Hamburger Menu for Remaining Pages)
// ═══════════════════════════════════════════════════════════════
function MobileDrawerMenu({
  view,
  setView,
  onClose,
  userName,
  isDemo,
  onLogout,
}: {
  view: string;
  setView: (v: string) => void;
  onClose: () => void;
  userName?: string;
  isDemo?: boolean;
  onLogout: () => void;
}) {
  const handleSelect = (id: string) => {
    setView(id);
    onClose();
  };

  const sections: {
    title: string;
    items: { id: string; label: string; icon: LucideIcon }[];
  }[] = [
    {
      title: "Workspace",
      items: [
        { id: "notes", label: "Notes", icon: NotebookPen },
        { id: "calendar", label: "Calendar", icon: Calendar },
        { id: "timer", label: "Timer / Focus Timer", icon: Timer },
        { id: "joblinks", label: "Job Links", icon: Briefcase },
        { id: "roadmap", label: "Roadmap", icon: Map },
        { id: "my-schedule", label: "My Schedule", icon: ListChecks },
        { id: "goals", label: "Goals & Dreams", icon: Rocket },
      ],
    },
    {
      title: "Account & Goals",
      items: [
        { id: "edit-profile", label: "Edit Profile", icon: User },
        { id: "edit-goal", label: "Income Goal", icon: Target },
        { id: "settings", label: "Settings", icon: Settings },
      ],
    },
    {
      title: "Support & Legal",
      items: [
        { id: "help-center", label: "Help Center", icon: HelpCircle },
        { id: "privacy-policy", label: "Privacy Policy", icon: Shield },
        { id: "feedback", label: "Feedback", icon: MessageSquare },
        { id: "about-app", label: "About App", icon: Info },
      ],
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden", background: C.surface }}>
      {/* Header */}
      <div style={{ padding: "16px 18px", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 36, height: 36, background: isDemo ? "#F59E0B" : "#1A73E8",
            borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 16, fontWeight: 800, color: "#fff",
          }}>
            {isDemo ? "D" : (userName || "D")[0].toUpperCase()}
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 800, color: C.text, lineHeight: 1.1 }}>
              {isDemo ? "Demo User" : (userName || "DayWin User")}
            </div>
            <div style={{ fontSize: 10, color: isDemo ? "#D97706" : C.muted, marginTop: 2, fontWeight: isDemo ? 700 : 500 }}>
              {isDemo ? "Demo Mode (Local)" : "DayWin Member"}
            </div>
          </div>
        </div>
        <button
          type="button"
          aria-label="Close menu"
          onClick={onClose}
          style={{ width: 32, height: 32, borderRadius: 8, border: `1px solid ${C.border}`, background: C.card, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
        >
          <X size={16} color={C.sec} />
        </button>
      </div>

      {/* Scrollable destination items */}
      <div style={{ flex: 1, overflowY: "auto", padding: "12px 10px" }}>
        {sections.map((sec) => (
          <div key={sec.title} style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 9, color: C.muted, fontWeight: 700, padding: "2px 10px 6px", letterSpacing: 1.2, textTransform: "uppercase" }}>
              {sec.title}
            </div>
            {sec.items.map((item) => {
              const ItemIcon = item.icon;
              const isActive = view === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  style={{
                    display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 8,
                    cursor: "pointer", marginBottom: 2,
                    background: isActive ? C.blueBg : "transparent",
                    color: isActive ? "#1A73E8" : C.sec,
                    fontWeight: isActive ? 700 : 500, fontSize: 13,
                    transition: "all .15s",
                  }}
                >
                  <ItemIcon size={16} strokeWidth={isActive ? 2.2 : 1.8} />
                  <span>{item.label}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Footer / Account action */}
      <div style={{ borderTop: `1px solid ${C.border}`, padding: "10px 14px" }}>
        <div
          onClick={() => { onLogout(); onClose(); }}
          style={{
            display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8,
            cursor: "pointer", color: "#EA4335", fontWeight: 700, fontSize: 12, transition: "background .15s",
          }}
        >
          <LogOut size={16} color="#EA4335" />
          <span>{isDemo ? "Exit Demo Mode" : "Log Out"}</span>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// WEEKDAY PILL SELECTOR (7-Day Horizontal Pill Navigation)
// ═══════════════════════════════════════════════════════════════
function WeekdayPillSelector({
  selectedDate,
  setSelectedDate,
}: {
  selectedDate: string;
  setSelectedDate: (s: string) => void;
}) {
  const darkMode = useDark();
  const [y, m, dt] = selectedDate.split("-").map(Number);
  const current = new Date(y, m - 1, dt);
  const dayOfWeek = current.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday

  // Calculate Sunday of the currently displayed week
  const weekStart = new Date(y, m - 1, dt - dayOfWeek);

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    return new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
  });

  const DAYS_ABBR = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div
      role="group"
      aria-label="Select day of week"
      style={{
        display: "flex",
        gap: 6,
        width: "100%",
        alignItems: "center",
        justifyContent: "space-between",
        overflowX: "auto",
        WebkitOverflowScrolling: "touch",
        padding: "4px 0",
        msOverflowStyle: "none",
        scrollbarWidth: "none",
      }}
    >
      {weekDays.map((dateObj, idx) => {
        const k = dateKey(dateObj);
        const isSelected = k === selectedDate;
        const abbr = DAYS_ABBR[idx];
        const dateNum = dateObj.getDate();

        return (
          <button
            key={k}
            type="button"
            role="button"
            aria-label={`${dateObj.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}${isSelected ? ", selected" : ""}`}
            aria-pressed={isSelected}
            onClick={() => setSelectedDate(k)}
            style={{
              flex: "1 1 0",
              minWidth: 40,
              maxWidth: 68,
              height: 68,
              borderRadius: 18,
              border: isSelected
                ? "1px solid #18181B"
                : `1px solid ${darkMode ? "var(--app-border)" : "#E4E4E7"}`,
              background: isSelected
                ? "#18181B"
                : (darkMode ? "var(--app-card)" : "#F4F4F5"),
              color: isSelected ? "#FFFFFF" : (darkMode ? "var(--app-text)" : "#18181B"),
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              cursor: "pointer",
              padding: "8px 2px",
              boxSizing: "border-box",
              transition: "background 0.15s ease, border-color 0.15s ease",
              outline: "none",
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: isSelected
                  ? "rgba(255, 255, 255, 0.72)"
                  : (darkMode ? "var(--app-text-secondary)" : "#71717A"),
                lineHeight: 1,
                letterSpacing: "0.2px",
              }}
            >
              {abbr}
            </span>
            <span
              style={{
                fontSize: 17,
                fontWeight: 700,
                color: isSelected
                  ? "#FFFFFF"
                  : (darkMode ? "var(--app-text)" : "#18181B"),
                lineHeight: 1,
              }}
            >
              {dateNum}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TODAY VIEW
// ═══════════════════════════════════════════════════════════════
function TodayView({ allData, selectedDate, setSelectedDate, toggle, customTasks }: {
  allData: Record<string, Record<string, boolean>>; selectedDate: string;
  setSelectedDate: (s: string) => void; toggle: (id: string, dateStr: string) => void;
  customTasks?: Task[];
}) {
  const d = new Date(selectedDate + "T00:00:00"), sunDay = isSun(d);
  const done = allData[selectedDate] || {};
  // Use custom tasks if provided, otherwise fall back to default
  const mainTasks = customTasks ? customTasks.filter(t => t.cat !== "Water") : (sunDay ? SUNDAY_NON_WATER : NON_WATER_TASKS);
  const groups = customTasks ? DEFAULT_CUSTOM_GROUPS : (sunDay ? SUNDAY_GROUPS : GROUPS);
  const allTasks = customTasks || (sunDay ? SUNDAY_TASKS : TASKS);
  const doneN = mainTasks.filter(t => done[t.id]).length;
  const pct = sunDay ? sundayCompletionPct(done) : completionPct(done);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayStr = dateKey(today);

  const dayNames: Record<number, { type: string; icon: LucideIcon; schedule: string }> = {
    0: { type: "Sunday Build Day", icon: Rocket, schedule: "Extended coding schedule" },
    1: { type: "Monday Grind", icon: Zap, schedule: "Full discipline mode" },
    2: { type: "Tuesday Focus", icon: Target, schedule: "Deep work sessions" },
    3: { type: "Wednesday Power", icon: Flame, schedule: "Midweek momentum" },
    4: { type: "Thursday Push", icon: TrendingUp, schedule: "Keep the fire burning" },
    5: { type: "Friday Sprint", icon: Play, schedule: "Finish strong this week" },
    6: { type: "Saturday Hustle", icon: Star, schedule: "Weekend warrior mode" },
  };
  const dayInfo = dayNames[d.getDay()];

  const GROUP_ICONS: Record<string, LucideIcon> = {
    sunrise: Sunrise, "graduation-cap": GraduationCap, hammer: Hammer, moon: Moon, code: Code,
  };

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 85px", maxWidth: 740, margin: "0 auto", width: "100%" }}>
      {/* ── Weekday Header & Navigation ── */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <h1 style={{ fontSize: 26, fontWeight: 800, color: C.text, margin: 0, lineHeight: 1.1 }}>
                {d.toLocaleDateString("en-US", { weekday: "long" })}
              </h1>
              <span style={{
                fontSize: 12, fontWeight: 700, color: sunDay ? "#EA580C" : "#1A73E8",
                display: "inline-flex", alignItems: "center", gap: 4,
              }}>
                <Rocket size={13} /> {dayInfo.type}
              </span>
            </div>
            <div style={{ fontSize: 12, color: C.sec, marginTop: 4, fontWeight: 500 }}>
              {d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
              <span style={{ marginLeft: 8, color: sunDay ? "#EA580C" : "#0F9D58", fontWeight: 600 }}>
                · {dayInfo.schedule}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {selectedDate !== todayStr && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                style={{
                  height: 32, padding: "0 12px", borderRadius: 10, fontSize: 12, fontWeight: 700,
                  cursor: "pointer", border: `1px solid ${C.border}`, background: C.card, color: C.text,
                }}
              >
                Today
              </button>
            )}
            <button
              type="button"
              aria-label="Previous week"
              onClick={() => {
                const [curY, curM, curD] = selectedDate.split("-").map(Number);
                const p = new Date(curY, curM - 1, curD - 7);
                setSelectedDate(dateKey(p));
              }}
              style={{
                width: 32, height: 32, borderRadius: 10, border: `1px solid ${C.border}`,
                background: C.card, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
              }}
            >
              <ChevronLeft size={16} color={C.sec} />
            </button>
            <button
              type="button"
              aria-label="Next week"
              onClick={() => {
                const [curY, curM, curD] = selectedDate.split("-").map(Number);
                const n = new Date(curY, curM - 1, curD + 7);
                setSelectedDate(dateKey(n));
              }}
              style={{
                width: 32, height: 32, borderRadius: 10, border: `1px solid ${C.border}`,
                background: C.card, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
              }}
            >
              <ChevronRight size={16} color={C.sec} />
            </button>
          </div>
        </div>

        {/* 7-day Weekday Pill Selector */}
        <WeekdayPillSelector selectedDate={selectedDate} setSelectedDate={setSelectedDate} />
      </div>

      {/* ── Quote of the Day ── */}
      <QuoteCard dateStr={selectedDate} />

      {/* ── Progress by Category ── */}
      <div style={{
        background: C.card, borderRadius: 16, padding: "22px 24px", marginBottom: 20,
        border: `1px solid ${C.border}`, boxShadow: `0 2px 12px ${C.shadow}`,
      }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 18 }}>Progress by Category</div>
        <div style={{ display: "flex", gap: 28, alignItems: "center", flexWrap: "wrap" }}>
          <Donut pct={pct} size={100} sw={11} sub={`${doneN}/${mainTasks.length}`} />
          <div style={{ flex: 1, minWidth: 180 }}>
            {Object.entries(CATS).filter(([c]) => c !== "Water").map(([cat, cfg]) => {
              const catTasks = mainTasks.filter(t => t.cat === cat);
              if (!catTasks.length) return null;
              const catDone = catTasks.filter(t => done[t.id]).length;
              const catPct = Math.round((catDone / catTasks.length) * 100);
              return (
                <div key={cat} style={{ marginBottom: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 3 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: cfg.color, flexShrink: 0 }} />
                      <span style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{cat}</span>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: catDone === catTasks.length ? "#0F9D58" : cfg.color }}>
                      {catDone}/{catTasks.length}
                    </span>
                  </div>
                  <PBar pct={catPct} col={cfg.color} h={6} />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Water Intake ── */}
      {sunDay ? (
        <SundayWaterWidget done={done} toggle={(id) => toggle(id, selectedDate)} />
      ) : (
        <WaterWidget done={done} toggle={(id) => toggle(id, selectedDate)} />
      )}

      {/* ── Task Groups ── */}
      {groups.map(g => {
        const groupTasks = mainTasks.filter(t => t.group === g.id);
        if (!groupTasks.length) return null;
        const gDone = groupTasks.filter(t => done[t.id]).length;
        return (
          <div key={g.id} style={{ marginBottom: 20 }}>
            {/* Group header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, padding: "0 2px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {(() => { const GIcon = GROUP_ICONS[g.icon]; return GIcon ? <GIcon size={18} color={C.sec} strokeWidth={2} /> : <ClipboardList size={18} color={C.sec} />; })()}
                <span style={{ fontSize: 15, fontWeight: 800, color: C.text }}>{g.label}</span>
              </div>
              <span style={{ fontSize: 12, fontWeight: 600, color: C.muted }}>{gDone}/{groupTasks.length}</span>
            </div>
            {/* Task list card */}
            <div style={{
              background: C.card, borderRadius: 14, border: `1px solid ${C.border}`,
              overflow: "hidden", boxShadow: `0 2px 8px ${C.shadow}`,
            }}>
              {groupTasks.map((task, i) => {
                const cfg = CATS[task.cat] || CATS.Personal;
                const checked = !!done[task.id];
                return (
                  <div key={task.id} onClick={() => toggle(task.id, selectedDate)}
                    style={{
                      display: "flex", alignItems: "center", gap: 12, padding: "14px 18px", cursor: "pointer",
                      borderBottom: i < groupTasks.length - 1 ? `1px solid ${C.border}` : "none",
                      background: checked ? (cfg.color === "#1A73E8" ? C.blueBg : C.greenBg) : "transparent",
                      transition: "all .18s",
                    }}
                    onMouseEnter={e => { if (!checked) (e.currentTarget as HTMLElement).style.background = C.hover; }}
                    onMouseLeave={e => { if (!checked) (e.currentTarget as HTMLElement).style.background = "transparent"; }}>
                    {/* Checkbox */}
                    <div style={{
                      width: 22, height: 22, borderRadius: 6, flexShrink: 0,
                      border: checked ? "none" : `2px solid ${C.border}`,
                      background: checked ? "#0F9D58" : "transparent",
                      display: "flex", alignItems: "center", justifyContent: "center", transition: "all .2s",
                    }}>
                      {checked && <Check size={13} color="#fff" strokeWidth={3} />}
                    </div>
                    {/* Icon */}
                    <div style={{
                      width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                      background: cfg.light, display: "flex", alignItems: "center", justifyContent: "center",
                    }}>
                      <TaskIcon name={task.icon} size={17} color={cfg.color} />
                    </div>
                    {/* Label */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 13, fontWeight: checked ? 600 : 500,
                        color: checked ? "#0F9D58" : C.text,
                        textDecoration: checked ? "line-through" : "none",
                        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                      }}>
                        {task.label}
                      </div>
                      <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{task.time} · {task.dur}</div>
                    </div>
                    {/* Category badge */}
                    <span style={{
                      fontSize: 10, fontWeight: 600, color: cfg.color,
                      background: cfg.light, padding: "4px 12px", borderRadius: 10, whiteSpace: "nowrap",
                    }}>
                      {task.cat}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* ── Perfect Day Banner ── */}
      {pct === 100 && (
        <div style={{ textAlign: "center", padding: "24px", background: C.greenBg, borderRadius: 14, border: `1px solid ${C.greenBorder}`, marginTop: 6 }}>
          <Trophy size={34} color="#0F9D58" style={{ margin: "0 auto 8px" }} />
          <div style={{ fontSize: 18, fontWeight: 800, color: "#0F9D58" }}>
            {sunDay ? "Sunday Build Day — Complete! 🚀" : "Perfect Day — All Tasks Complete!"}
          </div>
          <div style={{ fontSize: 12, color: C.sec, marginTop: 6, lineHeight: 1.7 }}>
            {sunDay
              ? "5 coding sessions done! You're building faster than anyone. Keep shipping!"
              : "You're building your best version — keep this streak going, champion! 🎯"}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// DASHBOARD VIEW
// ═══════════════════════════════════════════════════════════════
function DashboardView({ allData, selectedDate }: { allData: Record<string, Record<string, boolean>>; selectedDate?: string }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const viewStr = selectedDate || dateKey(today);
  const viewDate = new Date(viewStr + "T00:00:00");
  const viewIsSun = isSun(viewDate);
  const viewNonWater = viewIsSun ? SUNDAY_NON_WATER : NON_WATER_TASKS;
  const viewWaterIds = viewIsSun ? SUNDAY_WATER_IDS : WATER_IDS;
  const viewTasks = viewIsSun ? SUNDAY_TASKS : TASKS;
  const viewDone = allData[viewStr] ? (viewIsSun ? sundayCompletionPct(allData[viewStr]) : completionPct(allData[viewStr])) : 0;
  const wView = allData[viewStr] ? (viewIsSun ? sundayWaterCount(allData[viewStr]) : waterCount(allData[viewStr])) : 0;
  const isToday = viewStr === dateKey(today);
  const viewLabel = isToday ? "Today" : viewDate.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  const elapsed = Math.max(1, Math.round((today.getTime() - START.getTime()) / 86400000) + 1);
  const totalDays = Math.round((END.getTime() - START.getTime()) / 86400000) + 1;
  const yearPct = Math.round((elapsed / totalDays) * 100);
  const perfect = Object.entries(allData).filter(([k, v]) => {
    const d = new Date(k + "T00:00:00");
    const s = isSun(d);
    const pct = s ? sundayCompletionPct(v) : completionPct(v);
    return pct === 100;
  }).length;
  const streak = (() => {
    let s = 0;
    let d = new Date(today);
    const kToday = dateKey(d);
    const sunToday = isSun(d);
    const pctToday = sunToday ? sundayCompletionPct(allData[kToday] || {}) : completionPct(allData[kToday] || {});
    
    // If today is empty, start checking from yesterday for the current streak
    if (pctToday === 0) {
      d.setDate(d.getDate() - 1);
    }

    while (true) {
      if (d < START) break;
      const k = dateKey(d);
      const sun = isSun(d);
      const pct = sun ? sundayCompletionPct(allData[k] || {}) : completionPct(allData[k] || {});
      if (pct > 0) {
        s++;
        d.setDate(d.getDate() - 1);
      } else {
        break;
      }
    }
    return s;
  })();
  const startupTasksCount = viewTasks.filter(t => t.cat === "Startup").length;
  const startupDoneView = viewTasks.filter(t => t.cat === "Startup" && allData[viewStr] && allData[viewStr][t.id]).length;

  const daily7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(d.getDate() - 6 + i);
    const key = dateKey(d);
    const sunDay = isSun(d);
    const pct = sunDay ? sundayCompletionPct(allData[key] || {}) : completionPct(allData[key] || {});
    return { label: sunDay ? "Sun" : DAYS_SHORT[d.getDay() === 0 ? 6 : d.getDay() - 1], val: pct };
  });
  const weekly6 = Array.from({ length: 6 }, (_, i) => {
    const ws = new Date(today); ws.setDate(ws.getDate() - ((5 - i) * 7));
    let tot = 0, dn = 0;
    for (let dd = 0; dd < 7; dd++) {
      const nd = new Date(ws); nd.setDate(nd.getDate() + dd);
      if (nd < START || nd > today) continue;
      const v = allData[dateKey(nd)] || {};
      if (isSun(nd)) {
        tot += SUNDAY_NON_WATER.length; dn += SUNDAY_NON_WATER.filter(t => v[t.id]).length;
      } else {
        tot += NON_WATER_TASKS.length; dn += NON_WATER_TASKS.filter(t => v[t.id]).length;
      }
    }
    return { label: `W${i + 1}`, val: tot ? Math.round((dn / tot) * 100) : 0 };
  });
  const water7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(d.getDate() - 6 + i);
    const key = dateKey(d);
    const sunDay = isSun(d);
    const wCount = sunDay ? sundayWaterCount(allData[key] || {}) : waterCount(allData[key] || {});
    const wTotal = sunDay ? SUNDAY_WATER_IDS.length : WATER_IDS.length;
    return { label: sunDay ? "Sun" : DAYS_SHORT[d.getDay() === 0 ? 6 : d.getDay() - 1], val: Math.round((wCount / wTotal) * 100) };
  });
  const catBreak = Object.entries(CATS).filter(([c]) => c !== "Water").map(([cat]) => {
    let tot = 0, dn = 0;
    Object.entries(allData).forEach(([k, v]) => {
      const d = new Date(k + "T00:00:00"); if (d < START || d > today) return;
      const sun = isSun(d);
      const tasks = sun ? SUNDAY_NON_WATER : NON_WATER_TASKS;
      const ct = tasks.filter(t => t.cat === cat).length;
      const cd = tasks.filter(t => t.cat === cat && v[t.id]).length;
      tot += ct; dn += cd;
    });
    return { label: cat, cat, val: tot ? Math.round((dn / tot) * 100) : 0 };
  });
  const monthlySummary = Array.from({ length: 10 }, (_, i) => {
    const m = i + 2;
    let tot = 0, dn = 0, days = 0;
    Object.entries(allData).forEach(([k, v]) => {
      const d = new Date(k + "T00:00:00");
      if (d.getMonth() !== m) return;
      const sun = isSun(d);
      const tasks = sun ? SUNDAY_NON_WATER : NON_WATER_TASKS;
      days++; tot += tasks.length; dn += tasks.filter(t => v[t.id]).length;
    });
    return { label: MONTHS[m], val: tot ? Math.round((dn / tot) * 100) : 0, days };
  });

  // Weekday vs Weekend comparison
  const weekdayWeekend = (() => {
    let wdTot = 0, wdDn = 0, wdDays = 0, weTot = 0, weDn = 0, weDays = 0;
    let wdWaterTot = 0, wdWaterDn = 0, weWaterTot = 0, weWaterDn = 0;
    Object.entries(allData).forEach(([k, v]) => {
      const d = new Date(k + "T00:00:00"); if (d < START || d > today) return;
      const sun = isSun(d);
      if (sun) {
        weDays++; weTot += SUNDAY_NON_WATER.length; weDn += SUNDAY_NON_WATER.filter(t => v[t.id]).length;
        weWaterTot += SUNDAY_WATER_IDS.length; weWaterDn += SUNDAY_WATER_IDS.filter(id => v[id]).length;
      } else {
        wdDays++; wdTot += NON_WATER_TASKS.length; wdDn += NON_WATER_TASKS.filter(t => v[t.id]).length;
        wdWaterTot += WATER_IDS.length; wdWaterDn += WATER_IDS.filter(id => v[id]).length;
      }
    });
    return {
      weekday: { pct: wdTot ? Math.round((wdDn / wdTot) * 100) : 0, days: wdDays, water: wdWaterTot ? Math.round((wdWaterDn / wdWaterTot) * 100) : 0 },
      weekend: { pct: weTot ? Math.round((weDn / weTot) * 100) : 0, days: weDays, water: weWaterTot ? Math.round((weWaterDn / weWaterTot) * 100) : 0 },
    };
  })();

  const StatCard = ({ icon: Icon, v, l, s, c }: { icon: LucideIcon; v: string; l: string; s: string; c: string }) => (
    <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: "12px 14px", boxShadow: `0 1px 4px ${C.shadow}` }}>
      <div style={{ width: 30, height: 30, borderRadius: 8, background: c + "18", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
        <Icon size={15} color={c} />
      </div>
      <div style={{ fontSize: 20, fontWeight: 800, color: c, lineHeight: 1 }}>{v}</div>
      <div style={{ fontSize: 11, fontWeight: 700, color: C.text, marginTop: 4 }}>{l}</div>
      <div style={{ fontSize: 9, color: C.muted, marginTop: 2 }}>{s}</div>
    </div>
  );

  const DCard = ({ c: title, style: st = {}, children }: { c?: string; style?: React.CSSProperties; children: React.ReactNode }) => (
    <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: "14px 16px", boxShadow: `0 1px 4px ${C.shadow}`, ...st }}>
      {title && <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1.1, marginBottom: 12 }}>{title}</div>}
      {children}
    </div>
  );

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 55px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
        <BarChart3 size={20} color={C.text} />
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Dashboard</h1>
      </div>
      <p style={{ fontSize: 12, color: C.muted, marginBottom: 16, marginTop: 4 }}>Your 2026 productivity — Mon to Sun</p>

      <QuoteCard dateStr={dateKey(new Date())} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))", gap: 8, marginBottom: 14 }}>
        <StatCard icon={ClipboardList} v={`${viewDone}%`} l={viewLabel} s={`${viewNonWater.filter(t => allData[viewStr] && allData[viewStr][t.id]).length}/${viewNonWater.length} tasks`} c="#1A73E8" />
        <StatCard icon={Flame} v={`${streak}d`} l="Streak" s="Consecutive active days" c="#EA4335" />
        <StatCard icon={Star} v={String(perfect)} l="Perfect Days" s="100% complete" c="#0F9D58" />
        <StatCard icon={Droplets} v={`${wView * 200}ml`} l={`Water ${viewLabel}`} s={`${wView}/${viewWaterIds.length} glasses`} c="#00ACC1" />
        <StatCard icon={Code} v={`${startupDoneView}/${startupTasksCount}`} l="App Tasks" s="Startup sessions" c="#1A73E8" />
        <StatCard icon={TrendingUp} v={`${yearPct}%`} l="Year 2026" s={`${elapsed}/${totalDays} days`} c="#9334E6" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 10, marginBottom: 10 }}>
        <DCard c="Daily Completion — Last 7 Days"><LineGraph data={daily7} col="#1A73E8" h={85} /></DCard>
        <DCard c="Weekly Trend — Last 6 Weeks"><LineGraph data={weekly6} col="#0F9D58" h={85} /></DCard>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 10, marginBottom: 10 }}>
        <DCard c="Water Intake — Last 7 Days">
          <LineGraph data={water7} col="#00ACC1" h={80} />
          <div style={{ marginTop: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ fontSize: 11, color: C.sec }}>{viewLabel}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#00ACC1" }}>{wView * 200}ml / {viewWaterIds.length * 200}ml</span>
            </div>
            <PBar pct={Math.round((wView / viewWaterIds.length) * 100)} col="#00ACC1" h={8} />
          </div>
        </DCard>
        <DCard style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minWidth: 140 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1.1, marginBottom: 12 }}>{viewLabel}</div>
          <Donut pct={viewDone} size={110} sw={12} sub={`${viewNonWater.filter(t => allData[viewStr] && allData[viewStr][t.id]).length}/${viewNonWater.length}`} />
          <div style={{ marginTop: 10, fontSize: 12, fontWeight: 700, textAlign: "center", display: "flex", alignItems: "center", gap: 5,
            color: viewDone === 100 ? "#0F9D58" : viewDone >= 70 ? "#1A73E8" : "#F9AB00" }}>
            {viewDone === 100 ? <><Trophy size={14} /> Legend Day!</> :
              viewDone >= 70 ? <><Flame size={14} /> On Fire!</> :
              viewDone >= 40 ? <><Zap size={14} /> Building...</> :
              <><Sparkles size={14} /> Start now!</>}
          </div>
        </DCard>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 10, marginBottom: 10 }}>
        <DCard c="All-Time by Category">
          {catBreak.map(({ label, val }) => {
            const cfg = CATS[label]; if (!cfg) return null;
            return (
              <div key={label} style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span style={{ fontSize: 11, color: C.sec, display: "flex", alignItems: "center", gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: cfg.color, flexShrink: 0, display: "inline-block" }} />
                    {label}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: cfg.color }}>{val}%</span>
                </div>
                <PBar pct={val} col={cfg.color} h={6} />
              </div>
            );
          })}
        </DCard>
        <DCard c="Category Performance">
          <BarChart data={catBreak.map(d => ({ ...d }))} h={90} />
        </DCard>
      </div>

      <DCard c="Monthly Performance" style={{ marginBottom: 10 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(90px,1fr))", gap: 6 }}>
          {monthlySummary.map(m => (
            <div key={m.label} style={{ textAlign: "center", padding: "8px 4px", background: C.surface, borderRadius: 8, border: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: C.text, marginBottom: 3 }}>{m.label}</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: m.val >= 70 ? "#0F9D58" : m.val >= 40 ? "#F9AB00" : C.muted }}>{m.val}%</div>
              <div style={{ fontSize: 8, color: C.muted }}>{m.days}d tracked</div>
              <PBar pct={m.val} col={m.val >= 70 ? "#0F9D58" : m.val >= 40 ? "#F9AB00" : C.muted} h={3} />
            </div>
          ))}
        </div>
      </DCard>

      <DCard c="Weekday vs Weekend Performance" style={{ marginBottom: 10 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          {[
            { label: "Weekdays (Mon–Sat)", data: weekdayWeekend.weekday, color: "#1A73E8", icon: Briefcase },
            { label: "Sundays", data: weekdayWeekend.weekend, color: "#EA580C", icon: Sun },
          ].map(({ label, data, color, icon: Icon }) => (
            <div key={label} style={{ textAlign: "center" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 12 }}>
                <Icon size={14} color={color} />
                <span style={{ fontSize: 11, fontWeight: 700, color: C.text }}>{label}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "center" }}>
                <Donut pct={data.pct} size={80} sw={9} sub={`${data.days}d tracked`} />
              </div>
              <div style={{ marginTop: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span style={{ fontSize: 10, color: C.sec }}>Tasks</span>
                  <span style={{ fontSize: 10, fontWeight: 700, color }}>{data.pct}%</span>
                </div>
                <PBar pct={data.pct} col={color} h={5} />
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3, marginTop: 6 }}>
                  <span style={{ fontSize: 10, color: C.sec }}>Water</span>
                  <span style={{ fontSize: 10, fontWeight: 700, color: "#00ACC1" }}>{data.water}%</span>
                </div>
                <PBar pct={data.water} col="#00ACC1" h={5} />
              </div>
            </div>
          ))}
        </div>
        {weekdayWeekend.weekday.days > 0 && weekdayWeekend.weekend.days > 0 && (
          <div style={{ marginTop: 14, padding: "10px 12px", background: C.surface, borderRadius: 8, border: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, marginBottom: 6 }}>COMPARISON</div>
            <div style={{ fontSize: 12, color: C.text, lineHeight: 1.8 }}>
              {weekdayWeekend.weekday.pct > weekdayWeekend.weekend.pct
                ? <><span style={{ fontWeight: 700, color: "#1A73E8" }}>Weekdays</span> are stronger by <span style={{ fontWeight: 700 }}>{weekdayWeekend.weekday.pct - weekdayWeekend.weekend.pct}%</span></>
                : weekdayWeekend.weekend.pct > weekdayWeekend.weekday.pct
                ? <><span style={{ fontWeight: 700, color: "#EA580C" }}>Sundays</span> are stronger by <span style={{ fontWeight: 700 }}>{weekdayWeekend.weekend.pct - weekdayWeekend.weekday.pct}%</span></>
                : <span style={{ fontWeight: 700, color: "#0F9D58" }}>Equal performance — perfectly balanced!</span>
              }
            </div>
          </div>
        )}
      </DCard>

      <DCard c="35-Day Activity Heatmap" style={{ marginBottom: 10 }}>
        <Heatmap35 allData={allData} />
      </DCard>

      {(() => {
        const onbDash = loadData<OnboardingData | null>("onboarding:data", null);
        const dashTarget = onbDash?.goalAmount || 0;
        const dashDeadline = onbDash?.goalDate || "";
        const dashStart = onbDash?.startDate || new Date().toISOString().split("T")[0];
        const dashLabel = dashTarget >= 100000 ? `₹${(dashTarget/100000).toFixed(dashTarget%100000===0?0:1)}L` : dashTarget > 0 ? `₹${(dashTarget/1000).toFixed(0)}K` : null;
        const dashMonths = dashDeadline ? Math.max(3, Math.ceil((new Date(dashDeadline).getTime() - new Date(dashStart).getTime()) / (30*86400000))) : 9;
        const p1 = Math.round(dashTarget * 0.06); const p2 = Math.round(dashTarget * 0.3); const p3 = dashTarget - p1 - p2;
        const m1 = Math.floor(dashMonths * 0.33); const m2 = Math.floor(dashMonths * 0.33); const m3 = dashMonths - m1 - m2;
        const fmt = (v: number) => v >= 100000 ? `₹${(v/100000).toFixed(1)}L` : `₹${(v/1000).toFixed(0)}K`;
        const getMonthLabel = (offset: number) => { const d = new Date(dashStart); d.setMonth(d.getMonth() + offset); return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }); };
        return (
          <DCard c={dashLabel ? `${dashLabel} Goal — Timeline` : "Income Goal — Timeline"}>
            {!dashLabel ? (
              <div style={{ textAlign: "center", padding: "16px 0" }}>
                <div style={{ fontSize: 12, color: C.muted }}>No income goal set yet.</div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>Set your goal in Settings → Edit Profile to see your timeline here.</div>
              </div>
            ) : (
              <>
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                    <span style={{ fontSize: 12, color: C.sec }}>Progress to {dashLabel}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#9334E6" }}>{yearPct}%</span>
                  </div>
                  <PBar pct={yearPct} col="#9334E6" h={10} />
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                    {[0, Math.floor(dashMonths/3), Math.floor(dashMonths*2/3), dashMonths-1].map(i => <span key={i} style={{ fontSize: 9, color: C.muted }}>{getMonthLabel(i)}</span>)}
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))", gap: 8 }}>
                  {[
                    { p: "Phase 1 · Seed", d: `${getMonthLabel(0)}–${getMonthLabel(m1-1)}`, t: fmt(p1), c: "#0F9D58", icon: Sparkles },
                    { p: "Phase 2 · Growth", d: `${getMonthLabel(m1)}–${getMonthLabel(m1+m2-1)}`, t: fmt(p2), c: "#1A73E8", icon: TrendingUp },
                    { p: "Phase 3 · Scale", d: `${getMonthLabel(m1+m2)}–${getMonthLabel(dashMonths-1)}`, t: fmt(p3), c: "#EA4335", icon: Rocket },
                  ].map(x => (
                    <div key={x.p} style={{ background: C.surface, borderRadius: 9, padding: "10px 12px", border: `1px solid ${C.border}` }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
                        <x.icon size={12} color={x.c} />
                        <div style={{ fontSize: 9, fontWeight: 700, color: C.sec }}>{x.p}</div>
                      </div>
                      <div style={{ fontSize: 8, color: C.muted }}>{x.d}</div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: x.c, marginTop: 4 }}>{x.t}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </DCard>
        );
      })()}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// CALENDAR VIEW — Indian Holidays + Events + Exams
// ═══════════════════════════════════════════════════════════════
interface CalEvent { id: string; title: string; time?: string; type: "exam" | "program" | "holiday" | "custom"; color: string; }

// Indian Standard Calendar — National, Festival & Regional Holidays 2026
const INDIAN_HOLIDAYS_2026: Record<string, CalEvent[]> = (() => {
  const h = (title: string, date: string) => ({ id: `hol-${date}-${title.slice(0,8)}`, title, type: "holiday" as const, color: "#0F9D58" });
  const holidays: Record<string, CalEvent[]> = {};
  const add = (date: string, title: string) => { if (!holidays[date]) holidays[date] = []; holidays[date].push(h(title, date)); };
  // National Holidays (Gazetted)
  add("2026-01-26", "Republic Day");
  add("2026-08-15", "Independence Day");
  add("2026-10-02", "Gandhi Jayanti");
  // Gazetted Holidays (verified from Govt. of India gazette & timeanddate.com)
  add("2026-01-01", "New Year's Day");
  add("2026-01-14", "Makar Sankranti / Pongal");
  add("2026-02-15", "Maha Shivaratri");
  add("2026-03-03", "Holika Dahan");
  add("2026-03-04", "Holi");
  add("2026-03-19", "Ugadi / Gudi Padwa");
  add("2026-03-21", "Id-ul-Fitr (Eid)");
  add("2026-03-26", "Ram Navami");
  add("2026-03-31", "Mahavir Jayanti");
  add("2026-04-03", "Good Friday");
  add("2026-04-05", "Easter");
  add("2026-04-14", "Dr. Ambedkar Jayanti / Vaisakhi");
  add("2026-05-01", "May Day / Buddha Purnima");
  add("2026-05-09", "Rabindra Jayanti");
  add("2026-05-27", "Id-ul-Zuha (Bakrid)");
  add("2026-06-26", "Muharram");
  add("2026-08-26", "Milad-un-Nabi");
  add("2026-08-26", "Onam");
  add("2026-08-28", "Raksha Bandhan");
  add("2026-09-04", "Janmashtami");
  add("2026-09-05", "Teachers' Day");
  add("2026-09-14", "Ganesh Chaturthi");
  add("2026-10-11", "Navratri Starts");
  add("2026-10-20", "Dussehra / Vijayadashami");
  add("2026-10-29", "Karva Chauth");
  add("2026-11-08", "Diwali (Deepavali)");
  add("2026-11-09", "Govardhan Puja");
  add("2026-11-11", "Bhai Dooj");
  add("2026-11-14", "Children's Day");
  add("2026-11-15", "Chhath Puja");
  add("2026-11-24", "Guru Nanak Jayanti");
  add("2026-11-24", "Guru Tegh Bahadur Martyrdom");
  add("2026-12-25", "Christmas");
  add("2026-12-31", "New Year's Eve");
  return holidays;
})();

function getHolidaysForDate(key: string): CalEvent[] {
  return INDIAN_HOLIDAYS_2026[key] || [];
}

function CalendarView({ allData, setSelectedDate, setView, events, setEvents }: {
  allData: Record<string, Record<string, boolean>>; setSelectedDate: (s: string) => void; setView: (v: string) => void;
  events: Record<string, CalEvent[]>; setEvents: (e: Record<string, CalEvent[]>) => void;
}) {
  const [month, setMonth] = useState(new Date().getMonth());
  const [eventModal, setEventModal] = useState<string | null>(null);
  const [newEvent, setNewEvent] = useState({ title: "", time: "", type: "custom" as CalEvent["type"] });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const eventTypeColors: Record<string, string> = { exam: "#EA4335", program: "#1A73E8", holiday: "#0F9D58", custom: "#9334E6" };
  const eventTypeLabels: Record<string, string> = { exam: "📝 Exam", program: "📌 Program", holiday: "🎉 Holiday", custom: "⭐ Custom" };
  const [deleteConfirmInfo, setDeleteConfirmInfo] = useState<{ date: string; evId: string; title: string } | null>(null);

  const addEvent = () => {
    if (!eventModal || !newEvent.title.trim()) return;
    const ev: CalEvent = { id: Date.now().toString(), title: newEvent.title, time: newEvent.time || undefined, type: newEvent.type, color: eventTypeColors[newEvent.type] };
    const updated = { ...events, [eventModal]: [...(events[eventModal] || []), ev] };
    setEvents(updated); saveData("events", updated);
    setNewEvent({ title: "", time: "", type: "custom" }); setEventModal(null);
  };

  const requestDeleteEvent = (dateStr: string, evId: string, title: string) => {
    setDeleteConfirmInfo({ date: dateStr, evId, title });
  };

  const confirmRemoveEvent = () => {
    if (!deleteConfirmInfo) return;
    const { date, evId } = deleteConfirmInfo;
    const updated = { ...events, [date]: (events[date] || []).filter(e => e.id !== evId) };
    if (!updated[date].length) delete updated[date];
    setEvents(updated); saveData("events", updated);
    setDeleteConfirmInfo(null);
  };

  const days: (null | { date: Date; key: string; pct: number; before: boolean; after: boolean; d: number; isToday: boolean; sunDay: boolean })[] = [];
  const fl = new Date(2026, month, 1), ll = new Date(2026, month + 1, 0);
  for (let i = 0; i < fl.getDay(); i++) days.push(null);
  for (let d = 1; d <= ll.getDate(); d++) {
    const date = new Date(2026, month, d), key = dateKey(date), sunDay = isSun(date);
    const pct = sunDay ? -1 : completionPct(allData[key] || {});
    const today = new Date(); today.setHours(0, 0, 0, 0);
    days.push({ date, key, pct, before: date < START, after: date > END, d, isToday: date.getTime() === today.getTime(), sunDay });
  }

  // Collect all events for this month (user events + holidays)
  const monthEvents: { date: string; events: CalEvent[]; isHoliday: boolean }[] = [];
  for (let d = 1; d <= ll.getDate(); d++) {
    const key = dateKey(new Date(2026, month, d));
    const userEv = events[key] || [];
    const holEv = getHolidaysForDate(key);
    const all = [...holEv, ...userEv];
    if (all.length > 0) monthEvents.push({ date: key, events: all, isHoliday: holEv.length > 0 });
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 55px", position: "relative" }}>

      {/* ── Global Delete Confirmation Overlay ── */}
      {deleteConfirmInfo && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 2000,
          background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }} onClick={() => setDeleteConfirmInfo(null)}>
          <div onClick={e => e.stopPropagation()} style={{
            background: C.card, borderRadius: 16, padding: "28px 32px",
            border: `1px solid ${C.border}`, boxShadow: `0 16px 48px rgba(0,0,0,0.25)`,
            width: "90%", maxWidth: 360,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "#EA433515", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Trash2 size={20} color="#EA4335" />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Remove Event?</div>
                <div style={{ fontSize: 11, color: C.muted }}>Permanently delete this entry</div>
              </div>
            </div>
            <div style={{ background: C.surface, padding: 12, borderRadius: 10, marginBottom: 20, border: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{deleteConfirmInfo.title}</div>
              <div style={{ fontSize: 11, color: C.muted }}>{deleteConfirmInfo.date}</div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setDeleteConfirmInfo(null)} style={{ flex: 1, padding: "11px", borderRadius: 10, border: `1px solid ${C.border}`, background: C.surface, color: C.text, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
              <button onClick={confirmRemoveEvent} style={{ flex: 1, padding: "11px", borderRadius: 10, border: "none", background: "#EA4335", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Delete</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", marginBottom: 16, gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Calendar size={20} color={C.text} />
          <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>{MONTHS[month]} 2026</h1>
        </div>
        <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
          <button onClick={() => setMonth(m => Math.max(0, m - 1))} style={{ padding: "7px 10px", border: `1px solid ${C.border}`, borderRadius: 8, background: C.card, color: C.sec, cursor: "pointer", display: "flex", alignItems: "center" }}>
            <ChevronLeft size={16} />
          </button>
          <button onClick={() => setMonth(m => Math.min(11, m + 1))} style={{ padding: "7px 10px", border: `1px solid ${C.border}`, borderRadius: 8, background: C.card, color: C.sec, cursor: "pointer", display: "flex", alignItems: "center" }}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, overflow: "hidden", boxShadow: `0 1px 4px ${C.shadow}` }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", background: C.surface, borderBottom: `1px solid ${C.border}` }}>
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(d => (
            <div key={d} style={{ padding: "8px 0", textAlign: "center", fontSize: 10, fontWeight: 700, color: d === "Su" ? "#EA4335" : C.muted }}>{d}</div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))" }}>
          {days.map((day, i) => {
            if (!day) return <div key={`e${i}`} style={{ height: 85, background: C.surface, borderRight: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}` }} />;
            const holEvents = getHolidaysForDate(day.key);
            const hasHoliday = holEvents.length > 0;
            const bg = day.before || day.after ? C.surface : hasHoliday ? "#E6F4EA" : day.sunDay ? C.redBg : day.pct === 100 ? C.greenBg : day.pct >= 70 ? C.blueBg : day.pct >= 1 ? C.yellowBg : C.card;
            const tc = day.isToday ? "#fff" : day.before || day.after ? C.muted : day.sunDay ? "#EA4335" : C.text;
            const dayEvents = [...holEvents, ...(events[day.key] || [])];
            return (
              <div key={day.key} style={{ height: 85, padding: 4, borderRight: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`, background: bg, cursor: "pointer", position: "relative", overflow: "hidden" }}
                onClick={() => { if (!day.before && !day.after) { setSelectedDate(day.key); setView("today"); } }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ fontSize: 10, fontWeight: day.isToday ? 800 : 600, color: tc,
                    background: day.isToday ? "#1A73E8" : "transparent",
                    width: day.isToday ? 20 : "auto", height: day.isToday ? 20 : "auto", borderRadius: 10, display: day.isToday ? "flex" : "block", alignItems: "center", justifyContent: "center" }}>
                    {day.d}
                  </div>
                  {/* Plus icon for adding events */}
                  <div onClick={(e) => { e.stopPropagation(); setEventModal(day.key); }}
                    style={{ width: 16, height: 16, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(26,115,232,0.12)", cursor: "pointer", flexShrink: 0, transition: "background .15s" }}
                    onMouseEnter={e => (e.currentTarget.style.background = "rgba(26,115,232,0.25)")}
                    onMouseLeave={e => (e.currentTarget.style.background = "rgba(26,115,232,0.12)")}>
                    <Plus size={10} color="#1A73E8" strokeWidth={3} />
                  </div>
                </div>
                {!day.before && !day.after && !day.sunDay && day.pct >= 0 && !hasHoliday && (
                  <div style={{ height: 2, background: day.pct === 100 ? "#0F9D58" : day.pct >= 70 ? "#1A73E8" : day.pct >= 1 ? "#F9AB00" : "transparent", borderRadius: 1, margin: "2px 1px 0" }} />
                )}
                {hasHoliday && (
                  <div style={{ fontSize: 6, color: "#0F9D58", fontWeight: 800, padding: "0 1px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.4 }}>
                    🎉 {holEvents[0].title.slice(0, 10)}
                  </div>
                )}
                {(events[day.key] || []).slice(0, 1).map(ev => (
                  <div key={ev.id} style={{ fontSize: 6, color: ev.color, fontWeight: 700, padding: "0 1px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.4 }}>
                    {ev.type === "exam" ? "📝" : "⭐"} {ev.title.slice(0, 10)}
                  </div>
                ))}
                {dayEvents.length > (hasHoliday ? 1 : 0) + ((events[day.key] || []).length > 0 ? 1 : 0) && (
                  <div style={{ fontSize: 6, color: C.muted, fontWeight: 600 }}>+{dayEvents.length - (hasHoliday ? 1 : 0) - Math.min((events[day.key] || []).length, 1)} more</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Event Add Modal */}
      {eventModal && (
        <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.45)", backdropFilter: "blur(2px)" }} onClick={() => setEventModal(null)} />
          <div style={{ background: C.card, borderRadius: 16, padding: 24, width: "92%", maxWidth: 380, zIndex: 101, boxShadow: `0 12px 40px ${C.shadow}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <span style={{ fontWeight: 800, color: C.text, fontSize: 16 }}>Add Event</span>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{eventModal}</div>
              </div>
              <div onClick={() => setEventModal(null)} style={{ width: 28, height: 28, borderRadius: 8, background: C.hover, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                <X size={16} color={C.muted} />
              </div>
            </div>

            {/* Existing events for this day */}
            {[...getHolidaysForDate(eventModal), ...(events[eventModal] || [])].length > 0 && (
              <div style={{ marginBottom: 14, background: C.surface, borderRadius: 10, padding: 10, border: `1px solid ${C.border}` }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>Events on this day</div>
                {getHolidaysForDate(eventModal).map(ev => (
                  <div key={ev.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 0", borderBottom: `1px solid ${C.border}` }}>
                    <div style={{ width: 6, height: 6, borderRadius: 3, background: ev.color, flexShrink: 0 }} />
                    <span style={{ fontSize: 11, color: ev.color, fontWeight: 600, flex: 1 }}>🎉 {ev.title}</span>
                    <span style={{ fontSize: 9, color: C.muted, background: C.hover, padding: "2px 6px", borderRadius: 4, fontWeight: 600 }}>Holiday</span>
                  </div>
                ))}
                {(events[eventModal] || []).map(ev => (
                  <div key={ev.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 0", borderBottom: `1px solid ${C.border}` }}>
                    <div style={{ width: 6, height: 6, borderRadius: 3, background: ev.color, flexShrink: 0 }} />
                    <span style={{ fontSize: 11, color: ev.color, fontWeight: 600, flex: 1 }}>
                      {ev.title} {ev.time && <span style={{ fontSize: 9, color: C.muted }}>@ {ev.time}</span>}
                    </span>
                    <X size={13} color="#EA4335" style={{ cursor: "pointer", flexShrink: 0 }} onClick={() => requestDeleteEvent(eventModal, ev.id, ev.title)} />
                  </div>
                ))}
              </div>
            )}

            {/* Add new event form */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div>
                <label style={{ fontSize: 10, fontWeight: 700, color: C.muted, display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>Event / Exam Name</label>
                <input value={newEvent.title} onChange={e => setNewEvent({ ...newEvent, title: e.target.value })} placeholder="e.g. Data Structures Exam, College Fest..."
                  style={{ width: "100%", padding: "10px 12px", border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 13, background: C.input, color: C.text, outline: "none", boxSizing: "border-box" }}
                  onFocus={e => e.target.style.borderColor = "#1A73E8"} onBlur={e => e.target.style.borderColor = C.border} />
              </div>
              <div>
                <label style={{ fontSize: 10, fontWeight: 700, color: C.muted, display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>Time (optional)</label>
                <input type="time" value={newEvent.time} onChange={e => setNewEvent({ ...newEvent, time: e.target.value })}
                  style={{ width: "100%", padding: "10px 12px", border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 13, background: C.input, color: C.text, outline: "none", boxSizing: "border-box" }}
                  onFocus={e => e.target.style.borderColor = "#1A73E8"} onBlur={e => e.target.style.borderColor = C.border} />
              </div>
              <div>
                <label style={{ fontSize: 10, fontWeight: 700, color: C.muted, display: "block", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>Event Type</label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 6 }}>
                  {(["exam", "program", "holiday", "custom"] as CalEvent["type"][]).map(t => (
                    <div key={t} onClick={() => setNewEvent({ ...newEvent, type: t })}
                      style={{ padding: "8px 10px", border: `2px solid ${newEvent.type === t ? eventTypeColors[t] : C.border}`, borderRadius: 8, textAlign: "center", fontSize: 11, fontWeight: 700,
                        color: newEvent.type === t ? eventTypeColors[t] : C.sec, cursor: "pointer", background: newEvent.type === t ? eventTypeColors[t] + "15" : C.card, transition: "all .15s" }}>
                      {eventTypeLabels[t]}
                    </div>
                  ))}
                </div>
              </div>
              <button onClick={addEvent} disabled={!newEvent.title.trim()}
                style={{ marginTop: 4, width: "100%", padding: "11px", background: newEvent.title.trim() ? "#1A73E8" : C.hover, color: newEvent.title.trim() ? "#fff" : C.muted, border: "none", borderRadius: 10, fontWeight: 800, fontSize: 13, cursor: newEvent.title.trim() ? "pointer" : "not-allowed", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, transition: "all .15s" }}>
                <Plus size={15} /> Add Event
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div style={{ marginTop: 14, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {[
          [C.greenBg, "100%"], [C.blueBg, "70-99%"], [C.yellowBg, "1-69%"], [C.redBg, "Sunday"], ["#E6F4EA", "🎉 Holiday"],
        ].map(([bg, l]) => (
          <div key={l} style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <div style={{ width: 12, height: 12, borderRadius: 3, background: bg, border: `1px solid ${C.border}` }} />
            <span style={{ fontSize: 10, color: C.muted }}>{l}</span>
          </div>
        ))}
      </div>

      {/* All Events List Below Calendar */}
      <div style={{ marginTop: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <ClipboardList size={16} color="#1A73E8" />
          <span style={{ fontSize: 15, fontWeight: 800, color: C.text }}>Events in {MONTHS[month]}</span>
          <span style={{ fontSize: 11, color: C.muted, marginLeft: "auto" }}>{monthEvents.reduce((a, m) => a + m.events.length, 0)} events</span>
        </div>
        {monthEvents.length === 0 ? (
          <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: 24, textAlign: "center" }}>
            <Calendar size={28} color={C.muted} style={{ margin: "0 auto 8px" }} />
            <div style={{ fontSize: 13, color: C.muted }}>No events this month</div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>Tap the <span style={{ color: "#1A73E8", fontWeight: 700 }}>+</span> icon on any day to add events</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {monthEvents.map(({ date, events: evts }) => {
              const d = new Date(date + "T00:00:00");
              const dayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getDay()];
              const dayNum = d.getDate();
              const isSunday = d.getDay() === 0;
              return (
                <div key={date} style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: "12px 14px", boxShadow: `0 1px 3px ${C.shadow}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <div style={{ width: 32, height: 32, borderRadius: 8, background: isSunday ? C.redBg : "#E8F0FE", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <span style={{ fontSize: 13, fontWeight: 800, color: isSunday ? "#EA4335" : "#1A73E8" }}>{dayNum}</span>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{dayName}</div>
                      <div style={{ fontSize: 9, color: C.muted }}>{date}</div>
                    </div>
                    <div onClick={() => setEventModal(date)} style={{ width: 24, height: 24, borderRadius: 6, background: "rgba(26,115,232,0.1)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                      <Plus size={13} color="#1A73E8" />
                    </div>
                  </div>
                  {evts.map(ev => (
                    <div key={ev.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderTop: `1px solid ${C.border}` }}>
                      <div style={{ width: 5, height: 20, borderRadius: 3, background: ev.color, flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{ev.title}</div>
                        <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
                          {ev.time && <span style={{ fontSize: 9, color: C.muted, background: C.hover, padding: "1px 5px", borderRadius: 3 }}>⏰ {ev.time}</span>}
                          <span style={{ fontSize: 9, color: ev.color, background: ev.color + "15", padding: "1px 5px", borderRadius: 3, fontWeight: 700 }}>
                            {eventTypeLabels[ev.type] || ev.type}
                          </span>
                        </div>
                      </div>
                      {ev.type !== "holiday" && (
                        <X size={13} color="#EA4335" style={{ cursor: "pointer", flexShrink: 0 }} onClick={() => requestDeleteEvent(date, ev.id, ev.title)} />
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// TIMER VIEW
// ═══════════════════════════════════════════════════════════════
interface TimerSession { taskId: string; startedAt: number; duration: number; completed: boolean; }

function TimerView({ allData }: { allData: Record<string, Record<string, boolean>> }) {
  const [activeTask, setActiveTask] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [sessions, setSessions] = useState<TimerSession[]>(() => loadData("timer:sessions", []));
  const intervalRef = useRef<number | null>(null);

  const parseDuration = (dur: string): number => {
    if (dur.includes("hr")) return Math.round(parseFloat(dur) * 60);
    return parseInt(dur) || 30;
  };

  const startTimer = (taskId: string) => {
    const task = TASKS.find(t => t.id === taskId);
    if (!task) return;
    setActiveTask(taskId); setTimeLeft(parseDuration(task.dur) * 60); setIsRunning(true);
  };

  useEffect(() => {
    if (isRunning && timeLeft > 0) {
      intervalRef.current = window.setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            setIsRunning(false);
            if (activeTask) {
              const task = TASKS.find(t => t.id === activeTask);
              const newSession: TimerSession = { taskId: activeTask, startedAt: Date.now(), duration: parseDuration(task?.dur || "30m"), completed: true };
              const updated = [...sessions, newSession];
              setSessions(updated); saveData("timer:sessions", updated);
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isRunning, timeLeft, activeTask, sessions]);

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const activeTaskData = activeTask ? TASKS.find(t => t.id === activeTask) : null;
  const todayStr = dateKey(new Date());
  const todaySessions = sessions.filter(s => dateKey(new Date(s.startedAt)) === todayStr);
  const totalMinsToday = todaySessions.reduce((a, s) => a + s.duration, 0);

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 55px", maxWidth: 680, margin: "0 auto", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <Timer size={20} color={C.text} />
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Focus Timer</h1>
      </div>
      <p style={{ fontSize: 12, color: C.muted, marginBottom: 18, marginTop: 4 }}>Countdown timers for each task.</p>

      {activeTaskData && (
        <div style={{ background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 16, padding: "24px 20px", marginBottom: 18, textAlign: "center" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 8 }}>
            <TaskIcon name={activeTaskData.icon} size={18} color={CATS[activeTaskData.cat]?.color || "#1A73E8"} />
            <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{activeTaskData.label}</div>
          </div>
          <div style={{ fontSize: 48, fontWeight: 800, color: timeLeft === 0 ? "#0F9D58" : isRunning ? "#1A73E8" : "#F9AB00", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
            {fmt(timeLeft)}
          </div>
          {timeLeft === 0 && <div style={{ fontSize: 14, fontWeight: 700, color: "#0F9D58", marginTop: 8, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><Trophy size={16} /> Session Complete!</div>}
          <div style={{ marginTop: 12 }}>
            <PBar pct={Math.round((1 - timeLeft / (parseDuration(activeTaskData.dur) * 60)) * 100)} col={timeLeft === 0 ? "#0F9D58" : "#1A73E8"} h={7} />
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 14, flexWrap: "wrap" }}>
            {timeLeft > 0 && !isRunning && (
              <button onClick={() => setIsRunning(true)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 18px", background: "#1A73E8", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
                <Play size={14} /> Resume
              </button>
            )}
            {timeLeft > 0 && isRunning && (
              <button onClick={() => setIsRunning(false)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 18px", background: "#F9AB00", color: "#fff", border: "none", borderRadius: 8, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
                <Pause size={14} /> Pause
              </button>
            )}
            <button onClick={() => { setIsRunning(false); setActiveTask(null); setTimeLeft(0); }} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 18px", background: C.hover, color: C.sec, border: "none", borderRadius: 8, fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 16 }}>
        {[
          { icon: Timer, v: String(todaySessions.length), l: "Sessions", c: "#1A73E8" },
          { icon: Flame, v: `${totalMinsToday}m`, l: "Focus time", c: "#EA4335" },
          { icon: Award, v: String(sessions.length), l: "All-time", c: "#0F9D58" },
        ].map(s => (
          <div key={s.l} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 12px", textAlign: "center" }}>
            <s.icon size={15} color={s.c} style={{ margin: "0 auto 4px" }} />
            <div style={{ fontSize: 18, fontWeight: 800, color: s.c }}>{s.v}</div>
            <div style={{ fontSize: 9, color: C.muted }}>{s.l}</div>
          </div>
        ))}
      </div>

      <div style={{ fontSize: 11, fontWeight: 700, color: C.text, marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
        <ClipboardList size={14} /> Select a task to start
      </div>
      <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, overflow: "hidden" }}>
        {NON_WATER_TASKS.map((task, i) => {
          const cfg = CATS[task.cat] || CATS.Personal;
          const isActive = activeTask === task.id;
          return (
            <div key={task.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 12px",
              borderBottom: i < NON_WATER_TASKS.length - 1 ? `1px solid ${C.border}` : "none",
              background: isActive ? C.blueBg : "transparent" }}>
              <div style={{ width: 24, height: 24, borderRadius: 6, background: cfg.light, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <TaskIcon name={task.icon} size={12} color={cfg.color} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 500, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{task.label}</div>
                <div style={{ fontSize: 8, color: C.muted }}>{task.time} · {task.dur}</div>
              </div>
              <button onClick={() => startTimer(task.id)} disabled={isRunning && activeTask !== task.id}
                style={{ display: "flex", alignItems: "center", gap: 3, padding: "4px 10px", borderRadius: 6, border: "none", fontSize: 9, fontWeight: 700, cursor: "pointer",
                  background: isActive ? "#1A73E8" : cfg.color + "15", color: isActive ? "#fff" : cfg.color,
                  opacity: isRunning && activeTask !== task.id ? 0.4 : 1, whiteSpace: "nowrap" }}>
                <Play size={9} /> {parseDuration(task.dur)}m
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════
// GOALS VIEW — Fully customizable per user
// ═══════════════════════════════════════════════════════════════
type GoalCategory = "startup" | "career" | "income" | "learning" | "health" | "creative" | "exam" | "personal" | "other";
interface UserGoal {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  targetDate: string;
  progress: number;
  icon: string;
  color: string;
  tip: string;
}

const GOAL_CATEGORIES: { id: GoalCategory; label: string; emoji: string; color: string }[] = [
  { id: "startup",  label: "Startup / App",       emoji: "🚀", color: "#1A73E8" },
  { id: "income",   label: "Income / Money",       emoji: "💰", color: "#0F9D58" },
  { id: "career",   label: "Career / Job",         emoji: "💼", color: "#E8710A" },
  { id: "learning", label: "Learning / Course",    emoji: "📚", color: "#7C3AED" },
  { id: "exam",     label: "Exam / Study",         emoji: "🎓", color: "#EA4335" },
  { id: "creative", label: "Creative (Design/Video/Art)", emoji: "🎨", color: "#EC4899" },
  { id: "health",   label: "Health / Fitness",     emoji: "💪", color: "#00ACC1" },
  { id: "personal", label: "Personal / Life",      emoji: "⭐", color: "#F9AB00" },
  { id: "other",    label: "Other / Dream",        emoji: "✨", color: "#6366F1" },
];

const GOAL_ICONS_LIST = ["rocket","target","trophy","coins","briefcase","book-open","graduation-cap","heart","flame","zap","star","palette","smartphone","code","dumbbell","home","lightbulb","music","globe","search","trending-up","award","bot","timer","apple"];

function GoalsView() {
  const [goals, setGoals]         = useState<UserGoal[]>(() => loadData<UserGoal[]>("user:goals", []));
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState<UserGoal | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form state
  const [fTitle,  setFTitle]  = useState("");
  const [fDesc,   setFDesc]   = useState("");
  const [fCat,    setFCat]    = useState<GoalCategory>("startup");
  const [fDate,   setFDate]   = useState("");
  const [fIcon,   setFIcon]   = useState("rocket");
  const [fTip,    setFTip]    = useState("");

  const todayStr = new Date().toISOString().split("T")[0];

  const openAdd = () => {
    setEditing(null);
    setFTitle(""); setFDesc(""); setFCat("startup"); setFDate(""); setFIcon("rocket"); setFTip("");
    setShowModal(true);
  };
  const openEdit = (g: UserGoal) => {
    setEditing(g);
    setFTitle(g.title); setFDesc(g.description); setFCat(g.category); setFDate(g.targetDate); setFIcon(g.icon); setFTip(g.tip);
    setShowModal(true);
  };

  const saveGoal = () => {
    if (!fTitle.trim()) return;
    const cat = GOAL_CATEGORIES.find(c => c.id === fCat)!;
    const newGoal: UserGoal = {
      id: editing ? editing.id : "g" + Date.now(),
      title: fTitle.trim(), description: fDesc.trim(),
      category: fCat, targetDate: fDate,
      progress: editing ? editing.progress : 0,
      icon: fIcon, color: cat.color, tip: fTip.trim(),
    };
    const updated = editing ? goals.map(g => g.id === editing.id ? newGoal : g) : [...goals, newGoal];
    setGoals(updated);
    saveData("user:goals", updated);
    setShowModal(false);
  };

  const requestDelete = (id: string) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = () => {
    if (!deleteConfirmId) return;
    const updated = goals.filter(g => g.id !== deleteConfirmId);
    setGoals(updated);
    saveData("user:goals", updated);
    setDeleteConfirmId(null);
  };

  const updateProgress = (id: string, v: number) => {
    const updated = goals.map(g => g.id === id ? { ...g, progress: v } : g);
    setGoals(updated);
    saveData("user:goals", updated);
  };

  const inputStyle: React.CSSProperties = { width: "100%", background: C.input, border: `1px solid ${C.border}`, borderRadius: 9, padding: "9px 12px", fontSize: 13, color: C.text, outline: "none", boxSizing: "border-box" };
  const labelStyle: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 };

  // Group goals by category
  const grouped = GOAL_CATEGORIES.map(cat => ({
    cat, items: goals.filter(g => g.category === cat.id),
  })).filter(g => g.items.length > 0);

  const deleteConfirmGoal = goals.find(g => g.id === deleteConfirmId);

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 55px", maxWidth: 720, margin: "0 auto", width: "100%", position: "relative" }}>

      {/* Delete Confirmation Modal */}
      {deleteConfirmGoal && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 2000,
          background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }} onClick={() => setDeleteConfirmId(null)}>
          <div onClick={e => e.stopPropagation()} style={{
            background: C.card, borderRadius: 16, padding: "28px 32px",
            border: `1px solid ${C.border}`, boxShadow: `0 16px 48px rgba(0,0,0,0.25)`,
            width: "90%", maxWidth: 360,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "#EA433515", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Trash2 size={20} color="#EA4335" />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Delete Goal?</div>
                <div style={{ fontSize: 11, color: C.muted }}>This action cannot be undone</div>
              </div>
            </div>
            <div style={{ background: C.surface, padding: 12, borderRadius: 10, marginBottom: 20, border: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{deleteConfirmGoal.title}</div>
              <div style={{ fontSize: 11, color: C.muted }}>{deleteConfirmGoal.category}</div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setDeleteConfirmId(null)} style={{ flex: 1, padding: "11px", borderRadius: 10, border: `1px solid ${C.border}`, background: C.surface, color: C.text, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
              <button onClick={confirmDelete} style={{ flex: 1, padding: "11px", borderRadius: 10, border: "none", background: "#EA4335", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Delete</button>
            </div>
          </div>
        </div>
      )}


      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6, flexWrap: "wrap", gap: 10 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Rocket size={20} color={C.text} />
            <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Goals, Dreams & Ideas</h1>
          </div>
          <p style={{ fontSize: 12, color: C.muted, margin: "4px 0 0" }}>Add your own goals — startups, exams, income, creative work, anything.</p>
        </div>
        <button onClick={openAdd} style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 18px", borderRadius: 10, border: "none", background: "#1A73E8", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(26,115,232,.25)" }}>
          <Plus size={15} /> Add Goal
        </button>
      </div>

      {/* Summary bar */}
      {goals.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
          <div style={{ background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 10, padding: "8px 14px", fontSize: 12, fontWeight: 700, color: "#1A73E8" }}>
            {goals.length} goal{goals.length !== 1 ? "s" : ""}
          </div>
          <div style={{ background: C.greenBg, border: `1px solid #0F9D5830`, borderRadius: 10, padding: "8px 14px", fontSize: 12, fontWeight: 700, color: "#0F9D58" }}>
            {goals.filter(g => g.progress === 100).length} completed ✓
          </div>
          <div style={{ background: C.orangeBg, border: `1px solid #E8710A30`, borderRadius: 10, padding: "8px 14px", fontSize: 12, fontWeight: 700, color: "#E8710A" }}>
            Avg {goals.length > 0 ? Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length) : 0}% progress
          </div>
        </div>
      )}

      {/* Empty state */}
      {goals.length === 0 && (
        <div style={{ background: C.card, border: `2px dashed ${C.border}`, borderRadius: 18, padding: "52px 24px", textAlign: "center", marginTop: 12 }}>
          <div style={{ fontSize: 40, marginBottom: 14 }}>🎯</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: C.text, marginBottom: 8 }}>No goals yet</div>
          <div style={{ fontSize: 13, color: C.muted, marginBottom: 8, lineHeight: 1.7, maxWidth: 400, margin: "0 auto 20px" }}>
            This is your space. Add your startup ideas, income targets, exam preps, creative projects — whatever you're working towards.
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", marginBottom: 24 }}>
            {GOAL_CATEGORIES.map(c => (
              <span key={c.id} style={{ padding: "6px 12px", borderRadius: 20, background: c.color + "15", border: `1px solid ${c.color}30`, fontSize: 12, fontWeight: 600, color: c.color }}>
                {c.emoji} {c.label}
              </span>
            ))}
          </div>
          <button onClick={openAdd} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "12px 24px", borderRadius: 11, border: "none", background: "#1A73E8", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
            <Plus size={15} /> Add Your First Goal
          </button>
        </div>
      )}

      {/* Goals grouped by category */}
      {grouped.map(({ cat, items }) => (
        <div key={cat.id} style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, padding: "0 2px" }}>
            <span style={{ fontSize: 16 }}>{cat.emoji}</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{cat.label}</span>
            <span style={{ fontSize: 11, color: C.muted }}>({items.length})</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {items.map(g => {
              const daysLeft = g.targetDate ? Math.ceil((new Date(g.targetDate).getTime() - Date.now()) / 86400000) : null;
              return (
                <div key={g.id} style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: "16px 18px", boxShadow: `0 2px 8px ${C.shadow}` }}>
                  <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                    <div style={{ width: 42, height: 42, borderRadius: 11, background: g.color + "18", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <TaskIcon name={g.icon} size={20} color={g.color} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 4 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 2 }}>{g.title}</div>
                        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                          <button onClick={() => openEdit(g)} style={{ width: 28, height: 28, borderRadius: 7, border: `1px solid ${C.border}`, background: C.hover, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <Edit3 size={12} color={C.muted} />
                          </button>
                          <button onClick={() => requestDelete(g.id)} style={{ width: 28, height: 28, borderRadius: 7, border: `1px solid #EA433530`, background: "#EA433508", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <Trash2 size={12} color="#EA4335" />
                          </button>
                        </div>
                      </div>
                      {g.description && <div style={{ fontSize: 12, color: C.sec, marginBottom: 6, lineHeight: 1.5 }}>{g.description}</div>}
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
                        {g.targetDate && (
                          <span style={{ fontSize: 10, fontWeight: 600, color: daysLeft !== null && daysLeft < 7 ? "#EA4335" : C.muted }}>
                            📅 {new Date(g.targetDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                            {daysLeft !== null && <span style={{ marginLeft: 4 }}>({daysLeft > 0 ? `${daysLeft}d left` : daysLeft === 0 ? "Today!" : "Overdue"})</span>}
                          </span>
                        )}
                        <span style={{ fontSize: 10, fontWeight: 700, color: g.color, background: g.color + "15", padding: "2px 8px", borderRadius: 10 }}>{g.progress}%</span>
                      </div>
                      <PBar pct={g.progress} col={g.color} h={8} />
                      <input type="range" min={0} max={100} value={g.progress}
                        onChange={e => updateProgress(g.id, Number(e.target.value))}
                        style={{ width: "100%", marginTop: 6, cursor: "pointer", accentColor: g.color }} />
                      {g.tip && (
                        <div style={{ fontSize: 11, color: C.muted, marginTop: 4, fontStyle: "italic", display: "flex", gap: 5, alignItems: "flex-start" }}>
                          <Lightbulb size={11} color="#F9AB00" style={{ flexShrink: 0, marginTop: 1 }} />
                          {g.tip}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* Add / Edit Modal */}
      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", backdropFilter: "blur(4px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 18, padding: "26px 24px", width: "100%", maxWidth: 480, maxHeight: "92vh", overflowY: "auto", boxShadow: `0 20px 60px rgba(0,0,0,.25)` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: C.text, margin: 0 }}>{editing ? "Edit Goal" : "Add New Goal"}</h3>
              <button onClick={() => setShowModal(false)} style={{ width: 30, height: 30, borderRadius: 8, border: "none", background: C.hover, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <X size={15} color={C.muted} />
              </button>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={labelStyle}>Category</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {GOAL_CATEGORIES.map(cat => (
                  <button key={cat.id} onClick={() => setFCat(cat.id)}
                    style={{ padding: "6px 12px", borderRadius: 20, border: `1.5px solid ${fCat === cat.id ? cat.color : C.border}`, background: fCat === cat.id ? cat.color + "15" : "transparent", fontSize: 11, fontWeight: 600, color: fCat === cat.id ? cat.color : C.muted, cursor: "pointer" }}>
                    {cat.emoji} {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>Goal Title *</label>
              <input value={fTitle} onChange={e => setFTitle(e.target.value)} placeholder="e.g. Launch my app on Play Store" style={inputStyle} />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>Description / Target</label>
              <input value={fDesc} onChange={e => setFDesc(e.target.value)} placeholder="e.g. Get 100 downloads in first month" style={inputStyle} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
              <div>
                <label style={labelStyle}>Target Date</label>
                <input type="date" value={fDate} onChange={e => setFDate(e.target.value)} min={todayStr} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Tip / Action Step</label>
                <input value={fTip} onChange={e => setFTip(e.target.value)} placeholder="What to do today?" style={inputStyle} />
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>Icon</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, background: C.surface, borderRadius: 10, padding: 10, border: `1px solid ${C.border}` }}>
                {GOAL_ICONS_LIST.map(ic => (
                  <button key={ic} onClick={() => setFIcon(ic)}
                    style={{ width: 34, height: 34, borderRadius: 8, border: `1.5px solid ${fIcon === ic ? (GOAL_CATEGORIES.find(c=>c.id===fCat)?.color||"#1A73E8") : C.border}`, background: fIcon === ic ? (GOAL_CATEGORIES.find(c=>c.id===fCat)?.color||"#1A73E8") + "10" : "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <TaskIcon name={ic} size={16} color={fIcon === ic ? (GOAL_CATEGORIES.find(c=>c.id===fCat)?.color||"#1A73E8") : C.muted} />
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setShowModal(false)} style={{ flex: 1, padding: "11px", borderRadius: 10, border: `1px solid ${C.border}`, background: "transparent", fontSize: 13, fontWeight: 600, color: C.text, cursor: "pointer" }}>Cancel</button>
              <button onClick={saveGoal} disabled={!fTitle.trim()} style={{ flex: 2, padding: "11px", borderRadius: 10, border: "none", background: !fTitle.trim() ? C.hover : "#1A73E8", fontSize: 14, fontWeight: 700, color: !fTitle.trim() ? C.muted : "#fff", cursor: !fTitle.trim() ? "not-allowed" : "pointer" }}>
                {editing ? "Save Changes" : "Add Goal"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// PROFILE VIEW — 100% dynamic from user's own saved data
// ═══════════════════════════════════════════════════════════════
function ProfileView({ allData }: { allData: Record<string, Record<string, boolean>> }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const elapsed = Math.max(1, Math.round((today.getTime() - START.getTime()) / 86400000) + 1);
  const totalDays = Math.round((END.getTime() - START.getTime()) / 86400000) + 1;
  const remaining = Math.max(0, totalDays - elapsed);

  let totalTasksDone = 0, totalTasksPossible = 0, perfectDays = 0, totalWater = 0, streak = 0;
  Object.entries(allData).forEach(([k, v]) => {
    const d = new Date(k + "T00:00:00");
    if (d > today) return;
    const sun = isSun(d);
    const tasks = sun ? SUNDAY_NON_WATER : NON_WATER_TASKS;
    const done = tasks.filter(t => v[t.id]).length;
    totalTasksDone += done; 
    totalTasksPossible += tasks.length;
    totalWater += sun ? sundayWaterCount(v) : waterCount(v);
    const pct = sun ? sundayCompletionPct(v) : completionPct(v);
    if (pct === 100) perfectDays++;
  });

  const tempDate = new Date(today);
  const kToday = dateKey(tempDate);
  const sunToday = isSun(tempDate);
  const pctToday = sunToday ? sundayCompletionPct(allData[kToday] || {}) : completionPct(allData[kToday] || {});

  // If today is empty, look back starting from yesterday for the current streak
  if (pctToday === 0) {
    tempDate.setDate(tempDate.getDate() - 1);
  }

  while (true) {
    if (tempDate < START) break;
    const k = dateKey(tempDate);
    const sun = isSun(tempDate);
    const pct = sun ? sundayCompletionPct(allData[k] || {}) : completionPct(allData[k] || {});
    if (pct > 0) {
      streak++;
      tempDate.setDate(tempDate.getDate() - 1);
    } else {
      break;
    }
  }
  const avgDaily = totalTasksPossible ? Math.round((totalTasksDone / totalTasksPossible) * 100) : 0;
  const yearPct = Math.round((elapsed / totalDays) * 100);
  const circleR = 42, circleC = 2 * Math.PI * circleR, circleDash = circleC * (1 - yearPct / 100);

  // Load profile data — all user-provided, no defaults with Bharat's details
  const profile    = loadData<any>("profile:data", {});
  const skills     = loadData<string[]>("profile:skills", []);
  const certs      = loadData<string[]>("profile:certs", []);
  const onbData    = loadData<OnboardingData | null>("onboarding:data", null);
  const userGoals  = loadData<UserGoal[]>("user:goals", []);

  const displayName    = profile.name  || profile.displayName || "Your Name";
  const displayEmail   = profile.email || "";
  const displayRole    = profile.role  || "Student / Developer";
  const displayLoc     = profile.location || "";
  const displayPhone   = profile.phone || "";
  const displayBio     = profile.bio   || "";
  const displayWebsite = profile.website || "";
  const displayLinkedin= profile.linkedin || "";
  const displayGithub  = profile.github || "";
  const goalLabel    = onbData?.goalAmount ? (onbData.goalAmount >= 100000 ? `₹${(onbData.goalAmount/100000).toFixed(1)}L` : `₹${(onbData.goalAmount/1000).toFixed(0)}K`) : "—";
  const goalDeadline = onbData?.goalDate ? new Date(onbData.goalDate).toLocaleDateString("en-IN",{month:"short",year:"numeric"}) : "—";

  const activeGoals = userGoals.filter(g => g.progress < 100);

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 55px", maxWidth: 680, margin: "0 auto", width: "100%" }}>

      {/* Profile Header */}
      <div style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.border}`, padding: "22px", marginBottom: 16, boxShadow: `0 2px 8px ${C.shadow}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: "#1A73E8", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <span style={{ fontSize: 26, fontWeight: 800, color: "#fff" }}>{(displayName || "?")[0].toUpperCase()}</span>
          </div>
          <div style={{ flex: 1, minWidth: 150 }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: C.text }}>{displayName}</div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{displayRole}</div>
            <div style={{ display: "flex", gap: 10, marginTop: 6, flexWrap: "wrap" }}>
              {displayEmail && <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: C.sec }}><Mail size={11} /> {displayEmail}</span>}
              {displayLoc   && <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: C.sec }}><MapPin size={11} /> {displayLoc}</span>}
              {displayPhone && <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: C.sec }}><Phone size={11} /> {displayPhone}</span>}
              {displayWebsite && <a href={displayWebsite.startsWith("http") ? displayWebsite : `https://${displayWebsite}`} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: "#1A73E8", textDecoration: "none" }}><Globe size={11} /> Portfolio</a>}
              {displayLinkedin && <a href={displayLinkedin.startsWith("http") ? displayLinkedin : `https://${displayLinkedin}`} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: "#0A66C2", textDecoration: "none" }}><Linkedin size={11} /> LinkedIn</a>}
              {displayGithub && <a href={displayGithub.startsWith("http") ? displayGithub : `https://${displayGithub}`} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: C.sec, textDecoration: "none" }}><Github size={11} /> GitHub</a>}
            </div>
            {displayBio && <div style={{ fontSize: 12, color: C.sec, marginTop: 6, lineHeight: 1.5 }}>{displayBio}</div>}
          </div>
          {onbData?.goalAmount && (
            <div style={{ background: C.orangeBg, border: `1px solid #E8710A30`, borderRadius: 12, padding: "10px 16px", textAlign: "center", flexShrink: 0 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#E8710A" }}>{goalLabel}</div>
              <div style={{ fontSize: 9, color: C.muted }}>Target by {goalDeadline}</div>
            </div>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 16 }}>
        {[
          { v: String(perfectDays),                         l: "Perfect Days",    c: "#0F9D58", icon: Star },
          { v: `${streak}d`,                                l: "Streak",          c: "#EA4335", icon: Flame },
          { v: `${avgDaily}%`,                              l: "Avg Daily",       c: "#1A73E8", icon: TrendingUp },
          { v: `${(totalWater*200/1000).toFixed(1)}L`,      l: "Total Water",     c: "#00ACC1", icon: Droplets },
          { v: `${yearPct}%`,                               l: "Year Progress",   c: "#9334E6", icon: Calendar },
          { v: String(certs.length),                        l: "Certificates",    c: "#E8710A", icon: Award },
        ].map(s => (
          <div key={s.l} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 10, textAlign: "center", boxShadow: `0 1px 3px ${C.shadow}` }}>
            <s.icon size={15} color={s.c} style={{ margin: "0 auto 4px" }} />
            <div style={{ fontSize: 18, fontWeight: 800, color: s.c }}>{s.v}</div>
            <div style={{ fontSize: 9, color: C.muted }}>{s.l}</div>
          </div>
        ))}
      </div>

      {/* Year Progress Ring */}
      <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: 16, marginBottom: 16, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: C.text, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 12 }}>Year Progress</div>
        <svg width={110} height={110} style={{ transform: "rotate(-90deg)" }}>
          <circle cx={55} cy={55} r={circleR} fill="none" stroke={C.hover} strokeWidth={10} />
          <circle cx={55} cy={55} r={circleR} fill="none" stroke="#9334E6" strokeWidth={10}
            strokeDasharray={circleC} strokeDashoffset={circleDash} strokeLinecap="round" style={{ transition: "stroke-dashoffset .7s" }} />
        </svg>
        <div style={{ marginTop: -70, fontSize: 22, fontWeight: 800, color: "#9334E6", textAlign: "center" }}>{yearPct}%</div>
        <div style={{ marginTop: 42, fontSize: 11, color: C.muted }}>{elapsed} / {totalDays} days · {remaining} remaining</div>
      </div>

      {/* Active Goals from user's own goals */}
      {userGoals.length > 0 && (
        <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: 16, marginBottom: 16 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: C.text, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 12 }}>Active Goals</div>
          {activeGoals.length === 0 ? (
            <div style={{ fontSize: 12, color: C.muted, textAlign: "center", padding: "8px 0" }}>🎉 All goals completed!</div>
          ) : activeGoals.slice(0, 5).map(g => (
            <div key={g.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderBottom: `1px solid ${C.border}` }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: g.color + "15", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <TaskIcon name={g.icon} size={18} color={g.color} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{g.title}</div>
                <PBar pct={g.progress} col={g.color} h={4} />
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, color: g.color, background: g.color+"15", padding: "3px 10px", borderRadius: 20, whiteSpace: "nowrap" }}>{g.progress}%</span>
            </div>
          ))}
        </div>
      )}

      {/* Skills */}
      {skills.length > 0 && (
        <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: 16, marginBottom: 16 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: C.text, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 12 }}>Skills</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {skills.map((s, i) => (
              <span key={i} style={{ border: `1px solid ${C.border}`, borderRadius: 20, padding: "5px 14px", fontSize: 12, fontWeight: 600, color: C.text, background: C.surface }}>{s}</span>
            ))}
          </div>
        </div>
      )}

      {/* Certificates */}
      {certs.length > 0 && (
        <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.border}`, padding: 16, marginBottom: 16 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: C.text, letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 14 }}>
            Certificates ({certs.length})
          </div>
          {certs.map((cert, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: i < certs.length - 1 ? `1px solid ${C.border}` : "none" }}>
              <Award size={16} color="#F9AB00" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: 12, color: C.text, lineHeight: 1.4 }}>{cert}</span>
            </div>
          ))}
        </div>
      )}

      {/* Empty state nudge */}
      {skills.length === 0 && certs.length === 0 && userGoals.length === 0 && (
        <div style={{ background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 12, padding: "16px 20px", textAlign: "center" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#1A73E8", marginBottom: 6 }}>✏️ Complete your profile</div>
          <div style={{ fontSize: 12, color: C.sec }}>Go to Settings → Edit Profile to add your bio, skills, and certificates. Add goals from Goals &amp; Dreams to see them here.</div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// JOB LINKS VIEW
// ═══════════════════════════════════════════════════════════════
function JobLinksView() {
  const [activeRole, setActiveRole] = useState("all");
  const [activeJob, setActiveJob] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const filtered = activeRole === "all" ? JOBS : JOBS.filter(j => j.role === activeRole);

  function copyLink(url: string, id: number) {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 55px", maxWidth: 740, margin: "0 auto", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <Briefcase size={20} color={C.text} />
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Top 50+ Remote Jobs 2026</h1>
      </div>
      <p style={{ fontSize: 12, color: C.muted, marginBottom: 6, marginTop: 4 }}>100% Work-from-Home · Freshers eligible · Highest trending roles of 2026</p>

      <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
        {[{ l: "50+ Live Jobs", c: "#6366F1" }, { l: "8 Categories", c: "#0F9D58" }, { l: "100% Remote", c: "#E8710A" }, { l: "Fresher Eligible", c: "#EC4899" }].map(b => (
          <span key={b.l} style={{ background: b.c + "12", border: `1px solid ${b.c}30`, color: b.c, borderRadius: 20, padding: "3px 10px", fontSize: 10, fontWeight: 700 }}>{b.l}</span>
        ))}
      </div>

      <div style={{ background: C.greenBg, border: `1px solid ${C.greenBorder}`, borderRadius: 12, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 180 }}>
          <div style={{ fontSize: 10, color: "#2E7D32", fontWeight: 700, letterSpacing: 1, textTransform: "uppercase" }}>Prompt Engineer Salary — India 2026</div>
          <div style={{ fontSize: 11, color: C.sec, marginTop: 4, lineHeight: 1.6 }}>
            Freshers: <b style={{ color: "#0F9D58" }}>₹5–7 LPA</b> · Mid: <b style={{ color: "#E8710A" }}>₹12–18 LPA</b> · Senior: <b style={{ color: "#EA4335" }}>₹30 LPA+</b>
          </div>
        </div>
        <div style={{ textAlign: "center", padding: "6px 14px", background: C.card, border: `1px solid ${C.greenBorder}`, borderRadius: 10 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#0F9D58" }}>₹5–7L</div>
          <div style={{ fontSize: 9, color: C.muted }}>Your 2027 target</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
        <button onClick={() => setActiveRole("all")} style={{ padding: "6px 14px", borderRadius: 20, background: activeRole === "all" ? "#1A73E8" : C.hover, color: activeRole === "all" ? "#fff" : C.sec, fontSize: 11, fontWeight: 700, border: "none", cursor: "pointer" }}>
          All 50+ Jobs
        </button>
        {Object.entries(ROLES).map(([key, r]) => (
          <button key={key} onClick={() => setActiveRole(key)} style={{ padding: "6px 14px", borderRadius: 20, background: activeRole === key ? r.color : C.hover, color: activeRole === key ? "#fff" : C.sec, fontSize: 11, fontWeight: 700, border: "none", cursor: "pointer" }}>
            {r.icon} {r.short}
          </button>
        ))}
      </div>

      {filtered.map(job => {
        const role = ROLES[job.role];
        const isOpen = activeJob === job.id;
        return (
          <div key={job.id} onClick={() => setActiveJob(isOpen ? null : job.id)}
            style={{ background: C.card, border: `1px solid ${isOpen ? role.color : C.border}`, borderLeft: `4px solid ${role.color}`, borderRadius: 12, padding: "14px 16px", marginBottom: 10, cursor: "pointer", transition: "all .2s", boxShadow: isOpen ? `0 2px 12px ${role.color}15` : `0 1px 4px ${C.shadow}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
                  <span style={{ fontSize: 10, fontWeight: 800, color: role.color, background: role.color + "12", padding: "2px 8px", borderRadius: 10 }}>#{job.id} {role.icon}</span>
                  {job.badge && <span style={{ fontSize: 9, fontWeight: 700, color: "#E8710A", background: C.orangeBg, border: "1px solid #FFE0B2", padding: "2px 8px", borderRadius: 10 }}>{job.badge}</span>}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.text, lineHeight: 1.3, marginBottom: 2 }}>{job.title}</div>
                <div style={{ fontSize: 11, color: C.muted }}>{job.company}</div>
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#0F9D58" }}>{job.stipend}</div>
                <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>{job.type}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 4, justifyContent: "flex-end", marginTop: 4 }}>
                  <span style={{ fontSize: 9, color: C.muted }}>Match</span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: job.match >= 95 ? "#0F9D58" : job.match >= 90 ? "#E8710A" : "#EA4335" }}>{job.match}%</span>
                </div>
              </div>
            </div>
            <div style={{ height: 3, background: C.hover, borderRadius: 2, margin: "8px 0 6px" }}>
              <div style={{ height: "100%", width: `${job.match}%`, background: job.match >= 95 ? "#0F9D58" : job.match >= 90 ? "#E8710A" : "#EA4335", borderRadius: 2, transition: "width .6s" }} />
            </div>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {job.skills.map(s => (
                <span key={s} style={{ background: role.color + "10", border: `1px solid ${role.color}25`, color: role.color, borderRadius: 20, padding: "2px 8px", fontSize: 9, fontWeight: 600 }}>{s}</span>
              ))}
            </div>
            {isOpen && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.border}` }}>
                <div style={{ fontSize: 11, color: C.sec, lineHeight: 1.7, marginBottom: 10, background: role.color + "08", border: `1px solid ${role.color}18`, borderRadius: 10, padding: 12 }}>
                  <span style={{ color: role.color, fontWeight: 700 }}>Why this fits you: </span>{job.why}
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} onClick={e => e.stopPropagation()}>
                  <a href={job.apply} target="_blank" rel="noopener noreferrer">
                    <button style={{ display: "flex", alignItems: "center", gap: 4, padding: "7px 16px", background: role.color, color: "#fff", fontWeight: 700, fontSize: 11, borderRadius: 8, border: "none", cursor: "pointer" }}>
                      <Rocket size={12} /> Apply Now
                    </button>
                  </a>
                  <a href={job.url} target="_blank" rel="noopener noreferrer">
                    <button style={{ display: "flex", alignItems: "center", gap: 4, padding: "7px 14px", background: C.hover, color: C.text, fontWeight: 700, fontSize: 11, borderRadius: 8, border: "none", cursor: "pointer" }}>
                      <ExternalLink size={12} /> View Job
                    </button>
                  </a>
                  <button onClick={() => copyLink(job.apply, job.id)} style={{ display: "flex", alignItems: "center", gap: 4, padding: "7px 14px", background: C.hover, color: copiedId === job.id ? "#0F9D58" : C.sec, fontWeight: 700, fontSize: 11, borderRadius: 8, border: "none", cursor: "pointer" }}>
                    <Copy size={12} /> {copiedId === job.id ? "Copied!" : "Copy Link"}
                  </button>
                </div>
              </div>
            )}
            <div style={{ textAlign: "right", fontSize: 10, color: C.muted, marginTop: isOpen ? 6 : 3 }}>
              {isOpen ? "▴ collapse" : "▾ tap to expand"}
            </div>
          </div>
        );
      })}

      {/* Pro Tips */}
      <div style={{ marginTop: 20 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#1A73E8", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
          <Zap size={14} /> 6 Pro Application Tips
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 8 }}>
          {TIPS.map((tip, i) => (
            <div key={i} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 12, boxShadow: `0 1px 3px ${C.shadow}` }}>
              <div style={{ fontSize: 16, marginBottom: 4 }}>{tip.icon}</div>
              <div style={{ fontSize: 11, fontWeight: 700, color: C.text, marginBottom: 3 }}>{tip.title}</div>
              <div style={{ fontSize: 10, color: C.muted, lineHeight: 1.5 }}>{tip.desc}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 16, background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 12, padding: "14px 18px" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#1E40AF", marginBottom: 6, letterSpacing: 0.5 }}>🔗 UPDATE YOUR LINKEDIN HEADLINE</div>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 11, color: C.text, lineHeight: 1.7, fontFamily: "monospace" }}>
          Oracle Certified Gen AI Professional | Prompt Engineer | Vibe Coder | Web Designer | BCA 2027 | Open to Remote Internships 🚀
        </div>
        <div style={{ fontSize: 10, color: C.muted, marginTop: 6 }}>This headline will make recruiters come to YOU.</div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// NOTES VIEW — Full notepad with multi-note, auto-save, search
// ═══════════════════════════════════════════════════════════════

interface Note {
  id: string;
  title: string;
  content: string;
  color: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  wordCount: number;
}

const NOTE_COLORS = [
  { id: "default", label: "Default", bg: "transparent",  border: "" },
  { id: "yellow",  label: "Yellow",  bg: "#FEF3C7",       border: "#FCD34D" },
  { id: "blue",    label: "Blue",    bg: "#DBEAFE",        border: "#93C5FD" },
  { id: "green",   label: "Green",   bg: "#D1FAE5",        border: "#6EE7B7" },
  { id: "pink",    label: "Pink",    bg: "#FCE7F3",        border: "#F9A8D4" },
  { id: "purple",  label: "Purple",  bg: "#EDE9FE",        border: "#C4B5FD" },
  { id: "orange",  label: "Orange",  bg: "#FFEDD5",        border: "#FDBA74" },
];

const NOTE_DARK_COLORS: Record<string, { bg: string; border: string }> = {
  yellow:  { bg: "#78350F40", border: "#92400E" },
  blue:    { bg: "#1E3A5F40", border: "#1D4ED8" },
  green:   { bg: "#064E3B40", border: "#065F46" },
  pink:    { bg: "#831843 40", border: "#9D174D" },
  purple:  { bg: "#4C1D9540", border: "#6D28D9" },
  orange:  { bg: "#7C2D1240", border: "#92400E" },
};

function noteWordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7)  return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function NotesView() {
  const dark = useDark();

  const [notes, setNotes]           = useState<Note[]>(() => loadData<Note[]>("notes:data", []));
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery]   = useState("");
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [saveIndicator, setSaveIndicator]     = useState<"idle" | "saving" | "saved">("idle");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const deleteConfirmNote = notes.find(n => n.id === deleteConfirmId) || null;

  const activeNote = notes.find(n => n.id === activeNoteId) || null;

  const persistNotes = (updated: Note[]) => {
    setNotes(updated);
    saveData("notes:data", updated);
  };

  // ── Auto-save helpers ──
  const triggerAutoSave = (updated: Note[]) => {
    setSaveIndicator("saving");
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      persistNotes(updated);
      setSaveIndicator("saved");
      setTimeout(() => setSaveIndicator("idle"), 1500);
    }, 600);
  };

  // ── Create note ──
  const createNote = () => {
    const now = new Date().toISOString();
    const n: Note = {
      id: "note_" + Date.now(),
      title: "",
      content: "",
      color: "default",
      pinned: false,
      createdAt: now,
      updatedAt: now,
      wordCount: 0,
    };
    const updated = [n, ...notes];
    persistNotes(updated);
    setActiveNoteId(n.id);
    setTimeout(() => contentRef.current?.focus(), 80);
  };

  // ── Update field ──
  const updateNote = (id: string, patch: Partial<Note>) => {
    const now = new Date().toISOString();
    const updated = notes.map(n =>
      n.id === id ? {
        ...n, ...patch,
        updatedAt: now,
        wordCount: "content" in patch ? noteWordCount(patch.content as string) : n.wordCount,
      } : n
    );
    setNotes(updated);
    triggerAutoSave(updated);
  };

  // ── Request delete (show confirmation dialog) ──
  const requestDelete = (id: string) => {
    setDeleteConfirmId(id);
  };

  // ── Confirm delete (actually delete from database) ──
  const confirmDelete = () => {
    if (!deleteConfirmId) return;
    const updated = notes.filter(n => n.id !== deleteConfirmId);
    persistNotes(updated);
    if (activeNoteId === deleteConfirmId) setActiveNoteId(updated.length > 0 ? updated[0].id : null);
    setDeleteConfirmId(null);
  };

  // ── Cancel delete ──
  const cancelDelete = () => {
    setDeleteConfirmId(null);
  };

  // ── Toggle pin ──
  const togglePin = (id: string) => {
    const updated = notes.map(n => n.id === id ? { ...n, pinned: !n.pinned, updatedAt: new Date().toISOString() } : n);
    persistNotes(updated);
  };

  // ── Filtered + sorted notes ──
  const filtered = notes
    .filter(n => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
    })
    .sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const pinnedCount   = notes.filter(n => n.pinned).length;
  const unpinnedCount = notes.filter(n => !n.pinned).length;

  // note background colors (dark-mode aware)
  const getNoteStyle = (color: string) => {
    if (color === "default") return { bg: C.card, border: C.border };
    const d = NOTE_DARK_COLORS[color];
    const l = NOTE_COLORS.find(c => c.id === color);
    if (dark && d) return { bg: d.bg.replace(" ", ""), border: d.border };
    return { bg: l?.bg || C.card, border: l?.border || C.border };
  };

  const inputBase: React.CSSProperties = {
    background: "transparent", border: "none", outline: "none",
    fontFamily: "'Plus Jakarta Sans',sans-serif", color: C.text, width: "100%",
  };

  // ──── SPLIT PANEL LAYOUT ─────────────────────────────────────
  return (
    <div style={{ flex: 1, display: "flex", height: "100%", overflow: "hidden", background: C.bg, position: "relative" }}>

      {/* ── Delete Confirmation Modal ── */}
      {deleteConfirmNote && (
        <div style={{
          position: "absolute", inset: 0, zIndex: 1000,
          background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
          display: "flex", alignItems: "center", justifyContent: "center",
          animation: "fadeIn .15s ease-out",
        }} onClick={cancelDelete}>
          <div onClick={e => e.stopPropagation()} style={{
            background: C.card, borderRadius: 16, padding: "28px 32px",
            border: `1px solid ${C.border}`, boxShadow: `0 16px 48px rgba(0,0,0,0.25)`,
            width: "90%", maxWidth: 380, animation: "fadeUp .2s ease-out",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "#EA433515", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Trash2 size={20} color="#EA4335" />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Delete Note</div>
                <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>This action cannot be undone</div>
              </div>
            </div>
            <div style={{
              background: C.surface, borderRadius: 10, border: `1px solid ${C.border}`,
              padding: "12px 14px", marginBottom: 20,
            }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 4, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
                {deleteConfirmNote.title || "Untitled note"}
              </div>
              <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.5 }}>
                {deleteConfirmNote.content.replace(/\n+/g, " ").trim().slice(0, 100) || "Empty note"}
                {deleteConfirmNote.content.length > 100 ? "..." : ""}
              </div>
            </div>
            <div style={{ fontSize: 13, color: C.sec, marginBottom: 20, lineHeight: 1.6 }}>
              Are you sure you want to delete this note? It will be permanently removed from your database.
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={cancelDelete} style={{
                flex: 1, padding: "11px 16px", borderRadius: 10,
                border: `1px solid ${C.border}`, background: C.surface,
                color: C.text, fontSize: 13, fontWeight: 700, cursor: "pointer",
                transition: "all .15s",
              }}
              onMouseEnter={e => (e.currentTarget.style.background = C.hover)}
              onMouseLeave={e => (e.currentTarget.style.background = C.surface)}
              >
                Cancel
              </button>
              <button onClick={confirmDelete} style={{
                flex: 1, padding: "11px 16px", borderRadius: 10,
                border: "none", background: "#EA4335",
                color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer",
                boxShadow: "0 4px 12px rgba(234,67,53,0.3)",
                transition: "all .15s",
              }}
              onMouseEnter={e => (e.currentTarget.style.background = "#D32F2F")}
              onMouseLeave={e => (e.currentTarget.style.background = "#EA4335")}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Left panel: note list ── */}
      <div style={{
        display: activeNoteId ? "none" : "flex", flexDirection: "column", overflowY: "hidden",
        width: "100%", flexShrink: 0,
        background: C.surface,
        transition: "width .2s ease",
      }}>

        {/* Header */}
        <div style={{ padding: "18px 16px 12px", borderBottom: `1px solid ${C.border}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <NotebookPen size={18} color={C.text} />
              <span style={{ fontSize: 17, fontWeight: 800, color: C.text }}>Notes</span>
              <span style={{ fontSize: 11, color: C.muted, background: C.hover, borderRadius: 20, padding: "2px 8px", fontWeight: 700 }}>{notes.length}</span>
            </div>
            <button onClick={createNote} style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "8px 14px", borderRadius: 10, border: "none",
              background: "#1A73E8", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer",
              boxShadow: "0 4px 12px rgba(26,115,232,.25)",
            }}>
              <Plus size={14} /> New
            </button>
          </div>

          {/* Search */}
          <div style={{ position: "relative" }}>
            <Search size={13} color={C.muted} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search notes..."
              style={{
                width: "100%", padding: "8px 10px 8px 30px",
                border: `1px solid ${C.border}`, borderRadius: 9,
                fontSize: 12, background: C.input, color: C.text, outline: "none",
                boxSizing: "border-box",
              }}
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", padding: 2 }}>
                <X size={12} color={C.muted} />
              </button>
            )}
          </div>
        </div>

        {/* Note list */}
        <div style={{ flex: 1, overflowY: "auto", padding: "8px 8px" }}>
          {notes.length === 0 ? (
            <div style={{ textAlign: "center", padding: "48px 16px" }}>
              <div style={{ fontSize: 36, marginBottom: 12 }}>📝</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 6 }}>No notes yet</div>
              <div style={{ fontSize: 12, color: C.muted, marginBottom: 20, lineHeight: 1.6 }}>Tap "New" to create your first note.</div>
              <button onClick={createNote} style={{ padding: "10px 20px", borderRadius: 10, border: "none", background: "#1A73E8", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                Create First Note
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: "center", padding: "32px 16px" }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🔍</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 4 }}>No results</div>
              <div style={{ fontSize: 11, color: C.muted }}>No notes match "{searchQuery}"</div>
            </div>
          ) : (
            <>
              {pinnedCount > 0 && filtered.some(n => n.pinned) && (
                <div style={{ fontSize: 9, color: C.muted, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", padding: "6px 8px 4px" }}>📌 Pinned</div>
              )}
              {filtered.filter(n => n.pinned).map(note => <NoteCard key={note.id} note={note} isActive={activeNoteId === note.id} onSelect={() => setActiveNoteId(note.id)} onDelete={() => requestDelete(note.id)} onPin={() => togglePin(note.id)} getNoteStyle={getNoteStyle} />)}
              {pinnedCount > 0 && unpinnedCount > 0 && filtered.some(n => !n.pinned) && (
                <div style={{ fontSize: 9, color: C.muted, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", padding: "10px 8px 4px" }}>All Notes</div>
              )}
              {filtered.filter(n => !n.pinned).map(note => <NoteCard key={note.id} note={note} isActive={activeNoteId === note.id} onSelect={() => setActiveNoteId(note.id)} onDelete={() => requestDelete(note.id)} onPin={() => togglePin(note.id)} getNoteStyle={getNoteStyle} />)}
            </>
          )}
        </div>
      </div>

      {/* ── Right panel: note editor ── */}
      {activeNote ? (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0, width: "100%", position: "absolute", inset: 0, zIndex: 10, background: "var(--app-bg, #fff)" }}>
          {/* Editor toolbar */}
          <div style={{ padding: "12px 16px", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", background: C.card }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {/* Back button — mobile */}
              <button onClick={() => setActiveNoteId(null)} style={{ padding: "6px 10px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.hover, cursor: "pointer", display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: C.sec }}>
                <ChevronLeft size={14} /> Notes
              </button>

              {/* Pin */}
              <button onClick={() => togglePin(activeNote.id)}
                title={activeNote.pinned ? "Unpin" : "Pin note"}
                style={{ width: 32, height: 32, borderRadius: 8, border: `1px solid ${C.border}`, background: activeNote.pinned ? "#1A73E815" : C.hover, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {activeNote.pinned ? <Pin size={14} color="#1A73E8" /> : <PinOff size={14} color={C.muted} />}
              </button>

              {/* Color picker */}
              <div style={{ position: "relative" }}>
                <button onClick={() => setShowColorPicker(!showColorPicker)}
                  title="Note color"
                  style={{ width: 32, height: 32, borderRadius: 8, border: `1px solid ${C.border}`, background: C.hover, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
                  <div style={{ width: 14, height: 14, borderRadius: 4, background: NOTE_COLORS.find(c => c.id === activeNote.color)?.bg || C.card, border: `2px solid ${NOTE_COLORS.find(c => c.id === activeNote.color)?.border || C.border}` }} />
                </button>
                {showColorPicker && (
                  <div style={{ position: "absolute", top: 36, left: 0, background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 10, zIndex: 100, boxShadow: `0 8px 24px ${C.shadow}`, display: "flex", gap: 6 }}>
                    {NOTE_COLORS.map(col => (
                      <button key={col.id} onClick={() => { updateNote(activeNote.id, { color: col.id }); setShowColorPicker(false); }}
                        style={{ width: 24, height: 24, borderRadius: 6, background: col.bg || C.surface, border: `2px solid ${activeNote.color === col.id ? "#1A73E8" : (col.border || C.border)}`, cursor: "pointer" }}
                        title={col.label} />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {/* Save indicator */}
              <span style={{ fontSize: 10, color: saveIndicator === "saved" ? "#0F9D58" : C.muted, fontWeight: 600, transition: "color .3s", display: "flex", alignItems: "center", gap: 4 }}>
                {saveIndicator === "saving" ? "Saving..." : saveIndicator === "saved" ? <><Check size={11} /> Saved</> : `${activeNote.wordCount} words`}
              </span>

              {/* Delete */}
              <button onClick={() => requestDelete(activeNote.id)}
                style={{ width: 32, height: 32, borderRadius: 8, border: `1px solid #EA433530`, background: "#EA433508", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Trash2 size={14} color="#EA4335" />
              </button>
            </div>
          </div>

          {/* Note body */}
          {(() => {
            const noteStyle = getNoteStyle(activeNote.color);
            return (
              <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px 40px", background: noteStyle.bg !== "transparent" ? noteStyle.bg : C.bg, transition: "background .2s" }}
                onClick={() => setShowColorPicker(false)}>
                {/* Title */}
                <input
                  value={activeNote.title}
                  onChange={e => updateNote(activeNote.id, { title: e.target.value })}
                  placeholder="Note title..."
                  style={{ ...inputBase, fontSize: 22, fontWeight: 800, marginBottom: 14, lineHeight: 1.3 }}
                />
                {/* Metadata row */}
                <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 10, color: C.muted }}>
                    Created {new Date(activeNote.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </span>
                  <span style={{ fontSize: 10, color: C.muted }}>·</span>
                  <span style={{ fontSize: 10, color: C.muted }}>Edited {timeAgo(activeNote.updatedAt)}</span>
                  <span style={{ fontSize: 10, color: C.muted }}>·</span>
                  <span style={{ fontSize: 10, color: C.muted }}>{activeNote.wordCount} words · {activeNote.content.length} chars</span>
                </div>
                {/* Content textarea */}
                <textarea
                  ref={contentRef}
                  value={activeNote.content}
                  onChange={e => updateNote(activeNote.id, { content: e.target.value })}
                  placeholder="Start writing your note here...

Tip: Your note saves automatically as you type."
                  style={{
                    ...inputBase,
                    fontSize: 14, lineHeight: 1.85,
                    minHeight: "calc(100vh - 300px)",
                    resize: "none", display: "block",
                    whiteSpace: "pre-wrap", verticalAlign: "top",
                  }}
                />
              </div>
            );
          })()}

          {/* Bottom bar */}
          <div style={{ padding: "8px 16px", borderTop: `1px solid ${C.border}`, background: C.card, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 10, color: C.muted }}>
            <span>Auto-saves as you type · Works offline</span>
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <AlignLeft size={11} /> {activeNote.content.split("\n").filter(Boolean).length} lines
            </span>
          </div>
        </div>
      ) : (
        /* Empty state — no note selected */
        notes.length > 0 ? (
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", color: C.muted, padding: 32 }}>
            <NotebookPen size={36} color={C.muted} style={{ marginBottom: 16, opacity: 0.5 }} />
            <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 6 }}>Select a note to open it</div>
            <div style={{ fontSize: 12, color: C.muted }}>or create a new one</div>
          </div>
        ) : null
      )}
    </div>
  );
}

// ── NoteCard subcomponent ──
function NoteCard({ note, isActive, onSelect, onDelete, onPin, getNoteStyle }: {
  note: Note;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onPin: () => void;
  getNoteStyle: (color: string) => { bg: string; border: string };
}) {
  const ns = getNoteStyle(note.color);
  const preview = note.content.replace(/\n+/g, " ").trim().slice(0, 80);

  return (
    <div onClick={onSelect} style={{
      borderRadius: 11, border: `1.5px solid ${isActive ? "#1A73E8" : (ns.border || C.border)}`,
      background: isActive ? C.blueBg : (ns.bg !== "transparent" ? ns.bg : C.card),
      padding: "11px 13px", marginBottom: 4, cursor: "pointer",
      boxShadow: isActive ? `0 0 0 2px #1A73E830` : `0 1px 4px ${C.shadow}`,
      transition: "all .15s", position: "relative",
    }}
      onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.opacity = "0.85"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: isActive ? "#1A73E8" : C.text, flex: 1, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", paddingRight: 24 }}>
          {note.title || <span style={{ color: C.muted, fontStyle: "italic" }}>Untitled</span>}
        </div>
        {note.pinned && <Pin size={11} color="#1A73E8" style={{ flexShrink: 0, marginTop: 2 }} />}
      </div>
      {preview && (
        <div style={{ fontSize: 11, color: C.sec, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", lineHeight: 1.5, marginBottom: 6 }}>
          {preview}
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 10, color: C.muted }}>{timeAgo(note.updatedAt)}</span>
        <div style={{ display: "flex", gap: 4 }}>
          <button onClick={e => { e.stopPropagation(); onPin(); }}
            style={{ padding: 3, borderRadius: 5, border: "none", background: "transparent", cursor: "pointer", display: "flex" }}>
            <Pin size={11} color={note.pinned ? "#1A73E8" : C.muted} />
          </button>
          <button onClick={e => { e.stopPropagation(); onDelete(); }}
            style={{ padding: 3, borderRadius: 5, border: "none", background: "transparent", cursor: "pointer", display: "flex" }}>
            <Trash2 size={11} color="#EA4335" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ROADMAP VIEW — Dynamic based on user's goals and money target
// ═══════════════════════════════════════════════════════════════
function RoadmapView() {
  const [activeTab, setActiveTab] = useState("overview");

  const onb      = loadData<OnboardingData | null>("onboarding:data", null);
  const goals    = loadData<UserGoal[]>("user:goals", []);
  const skills   = loadData<string[]>("profile:skills", []);
  const profile  = loadData<any>("profile:data", {});

  const TARGET   = onb?.goalAmount   || 500000;
  const DEADLINE = onb?.goalDate     || "2026-12-31";
  const START_D  = onb?.startDate    || new Date().toISOString().split("T")[0];

  const totalDays   = Math.max(1, Math.ceil((new Date(DEADLINE).getTime() - new Date(START_D).getTime()) / 86400000));
  const monthsTotal = Math.max(1, Math.ceil(totalDays / 30));
  const goalLabel   = TARGET >= 100000 ? `₹${(TARGET/100000).toFixed(TARGET%100000===0?0:1)}L` : `₹${(TARGET/1000).toFixed(0)}K`;
  const deadlineStr = new Date(DEADLINE).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});

  // Dynamic phases based on timeline
  const phase1Months = Math.max(1, Math.floor(monthsTotal * 0.3));
  const phase2Months = Math.max(1, Math.floor(monthsTotal * 0.35));
  const phase3Months = Math.max(1, monthsTotal - phase1Months - phase2Months);
  const phase1Target = Math.round(TARGET * 0.1);
  const phase2Target = Math.round(TARGET * 0.35);
  const phase3Target = TARGET - phase1Target - phase2Target;

  const goalCategories = [...new Set(goals.map(g => g.category))];

  // Generate income sources based on user's goal categories and skills
  const generateSources = (phase: number): string[] => {
    const sources: string[] = [];
    if (goalCategories.includes("startup") || goalCategories.includes("other")) {
      if (phase === 1) sources.push("Build first MVP — launch free version to get users");
      if (phase === 2) sources.push("Monetise app — subscriptions or one-time payments");
      if (phase === 3) sources.push("Scale app revenue — paid plans + B2B deals");
    }
    if (goalCategories.includes("career") || goalCategories.includes("income")) {
      if (phase === 1) sources.push("Apply to remote internships / freelance projects daily");
      if (phase === 2) sources.push("Land stable income stream — job, contract, or freelance");
      if (phase === 3) sources.push("Negotiate higher rates or move to full-time remote role");
    }
    if (goalCategories.includes("creative")) {
      if (phase === 1) sources.push("Build a portfolio of creative work (design, video, content)");
      if (phase === 2) sources.push("Get first paid creative clients via Fiverr or direct outreach");
      if (phase === 3) sources.push("Charge premium rates — 5–10 recurring creative clients");
    }
    if (goalCategories.includes("learning") || goalCategories.includes("exam")) {
      if (phase === 1) sources.push("Complete key courses and certifications to raise your value");
      if (phase === 2) sources.push("Apply skills from learning to real paid projects");
      if (phase === 3) sources.push("Teach what you know — course creation or mentoring");
    }
    if (skills.some(s => ["React","JavaScript","HTML","CSS","Web","Frontend","Vibe","Bolt","Lovable"].some(k => s.toLowerCase().includes(k.toLowerCase())))) {
      if (phase === 1) sources.push("Freelance web projects — ₹5K–₹15K per project");
      if (phase === 2) sources.push("Mid-size client websites — ₹20K–₹50K range");
      if (phase === 3) sources.push("Retainer clients — ₹30K+/month maintenance deals");
    }
    if (skills.some(s => ["AI","Prompt","ML","Data"].some(k => s.toLowerCase().includes(k.toLowerCase())))) {
      if (phase === 1) sources.push("AI freelance tasks — DataAnnotation.tech or Upwork AI jobs");
      if (phase === 2) sources.push("AI consulting for small businesses — ₹10K–₹40K per project");
    }
    // Always add universal sources
    if (phase === 1) { sources.push("Sell digital products (templates, prompt packs) on Gumroad"); sources.push("Build social media presence — LinkedIn + Instagram"); }
    if (phase === 2) { sources.push("Referrals + word of mouth from first happy clients"); }
    if (phase === 3) { sources.push("Passive income streams — digital products + content"); }
    return sources.slice(0, 5);
  };

  const tabs = [
    { id: "overview", label: "🗺️ Roadmap"   },
    { id: "goals",    label: "🎯 Your Goals" },
    { id: "week",     label: "📅 This Week"  },
    { id: "tips",     label: "💡 Pro Tips"   },
  ];

  const weekTasks = [
    { day: "Day 1 (Today)", task: goals.length > 0 ? `Start working on: "${goals[0]?.title}"` : "Add your first goal in Goals & Dreams", color: "#1A73E8", tag: "Priority 1" },
    { day: "Day 2", task: "Apply to 10 jobs on Internshala + LinkedIn",   color: "#0F9D58", tag: "Career" },
    { day: "Day 3", task: "Build or improve one skill for 90 minutes",     color: "#7C3AED", tag: "Skill Up" },
    { day: "Day 4", task: "Post 1 value-post on LinkedIn or Instagram",    color: "#EC4899", tag: "Presence" },
    { day: "Day 5", task: goals.length > 1 ? `Progress on: "${goals[1]?.title}"` : "Define a freelance or startup MVP scope", color: "#E8710A", tag: "Build" },
    { day: "Day 6", task: "Review your weekly progress — adjust plan",     color: "#EA4335", tag: "Review" },
    { day: "Day 7", task: "Rest, reflect, and plan next week's top 3 tasks", color: "#00ACC1", tag: "Rest" },
  ];

  const proTips = [
    { icon: "🎯", title: "Track daily, not monthly", desc: "Log your money balance every day. The daily tracking habit builds discipline and shows you exactly where you are." },
    { icon: "🚀", title: "Ship ugly, ship fast", desc: "Your first product doesn't need to be perfect. Launch the MVP, get feedback, improve. Speed beats perfection every time." },
    { icon: "📱", title: "Build your audience now", desc: "Post your journey on LinkedIn and Instagram — even with 0 followers. Every post builds momentum. Future clients find you here." },
    { icon: "💰", title: "Multiple income streams", desc: "Don't rely on one source. Mix freelance + products + job simultaneously. Diversification is the safest path to your target." },
    { icon: "🔄", title: "Review weekly", desc: "Every Sunday: what worked, what didn't, what's the #1 priority next week. 30 minutes of review saves 10 hours of wasted effort." },
    { icon: "📚", title: "Skill = rate increase", desc: "Each new in-demand skill you add lets you charge 20–40% more. Prioritize learning skills that directly increase your earning power." },
  ];

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 55px", maxWidth: 740, margin: "0 auto", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <Map size={20} color={C.text} />
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Your Personal Roadmap</h1>
      </div>
      <p style={{ fontSize: 12, color: C.muted, marginBottom: 14, marginTop: 4 }}>
        {goals.length > 0
          ? `Built around your ${goals.length} goal${goals.length!==1?"s":""} and ${goalLabel} target by ${deadlineStr}`
          : `Add goals in Goals & Dreams to personalise this roadmap. Target: ${goalLabel} by ${deadlineStr}`}
      </p>

      {/* Summary chips */}
      <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
        {[
          { l: "Target", v: goalLabel },
          { l: "Deadline", v: deadlineStr },
          { l: "Duration", v: `${monthsTotal} months` },
          ...(skills.slice(0,2).map(s => ({ l: "Skill", v: s }))),
        ].map(item => (
          <div key={item.l+item.v} style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "4px 12px", fontSize: 11 }}>
            <span style={{ color: C.muted }}>{item.l}: </span>
            <span style={{ color: C.text, fontWeight: 700 }}>{item.v}</span>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 2, marginBottom: 16, overflowX: "auto", borderBottom: `1px solid ${C.border}` }}>
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            style={{ padding: "10px 14px", background: "transparent", color: activeTab === tab.id ? "#1A73E8" : C.muted, fontSize: 12, fontWeight: activeTab === tab.id ? 700 : 500, border: "none", borderBottom: activeTab === tab.id ? "2px solid #1A73E8" : "2px solid transparent", cursor: "pointer", whiteSpace: "nowrap" }}>
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div>
          {/* Target hero */}
          <div style={{ background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 14, padding: 20, marginBottom: 16, textAlign: "center" }}>
            <div style={{ fontSize: 10, color: C.muted, marginBottom: 6, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase" }}>Your Target Breakdown</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: "#1A73E8", marginBottom: 4 }}>{goalLabel}</div>
            <div style={{ fontSize: 12, color: C.muted }}>≈ {`₹${Math.round(TARGET/monthsTotal).toLocaleString("en-IN")}`}/month avg over {monthsTotal} months</div>
            <div style={{ marginTop: 16, display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              {[
                { l: `Month 1–${phase1Months}`, v: `₹${(phase1Target/1000).toFixed(0)}K`, c: "#0F9D58" },
                { l: `Month ${phase1Months+1}–${phase1Months+phase2Months}`, v: `₹${(phase2Target/1000).toFixed(0)}K`, c: "#E8710A" },
                { l: `Month ${phase1Months+phase2Months+1}–${monthsTotal}`, v: `₹${(phase3Target/1000).toFixed(0)}K`, c: "#EA4335" },
              ].map(s => (
                <div key={s.l} style={{ background: C.card, border: `1px solid ${s.c}30`, borderRadius: 10, padding: "8px 16px" }}>
                  <div style={{ fontSize: 10, color: C.muted }}>{s.l}</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: s.c }}>{s.v}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 3 phases */}
          {[
            { n: 1, label: "Foundation Phase", emoji: "🌱", color: "#0F9D58", period: `Month 1–${phase1Months}`, monthly: `₹${Math.round(phase1Target/phase1Months/1000).toFixed(0)}K`, sources: generateSources(1) },
            { n: 2, label: "Growth Phase",     emoji: "📈", color: "#E8710A", period: `Month ${phase1Months+1}–${phase1Months+phase2Months}`, monthly: `₹${Math.round(phase2Target/phase2Months/1000).toFixed(0)}K`, sources: generateSources(2) },
            { n: 3, label: "Scale Phase",      emoji: "🚀", color: "#EA4335", period: `Month ${phase1Months+phase2Months+1}–${monthsTotal}`, monthly: `₹${Math.round(phase3Target/phase3Months/1000).toFixed(0)}K`, sources: generateSources(3) },
          ].map(phase => (
            <div key={phase.n} style={{ background: C.card, border: `1px solid ${phase.color}30`, borderLeft: `4px solid ${phase.color}`, borderRadius: 12, padding: "16px 18px", marginBottom: 12, boxShadow: `0 1px 4px ${C.shadow}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 20 }}>{phase.emoji}</span>
                    <span style={{ fontSize: 16, fontWeight: 800, color: phase.color }}>{phase.label}</span>
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{phase.period}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11, color: C.muted }}>Monthly avg</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: phase.color }}>{phase.monthly}</div>
                </div>
              </div>
              {phase.sources.map((source, i) => (
                <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "7px 0", borderTop: i > 0 ? `1px solid ${C.border}` : "none" }}>
                  <span style={{ fontSize: 14, flexShrink: 0 }}>💰</span>
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{source}</div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {activeTab === "goals" && (
        <div>
          {goals.length === 0 ? (
            <div style={{ background: C.card, border: `2px dashed ${C.border}`, borderRadius: 14, padding: "40px 24px", textAlign: "center" }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>🎯</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 8 }}>No goals added yet</div>
              <div style={{ fontSize: 12, color: C.muted }}>Add your goals in Goals & Dreams and they'll appear here in your roadmap.</div>
            </div>
          ) : goals.map(g => {
            const daysLeft = g.targetDate ? Math.ceil((new Date(g.targetDate).getTime() - Date.now()) / 86400000) : null;
            return (
              <div key={g.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 16px", marginBottom: 10, boxShadow: `0 1px 4px ${C.shadow}` }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: g.color + "18", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <TaskIcon name={g.icon} size={20} color={g.color} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 4 }}>{g.title}</div>
                    <PBar pct={g.progress} col={g.color} h={7} />
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                      <span style={{ fontSize: 10, color: C.muted }}>{g.progress}% complete</span>
                      {daysLeft !== null && <span style={{ fontSize: 10, color: daysLeft < 7 ? "#EA4335" : C.muted }}>{daysLeft > 0 ? `${daysLeft}d left` : daysLeft === 0 ? "Due today!" : "Overdue"}</span>}
                    </div>
                  </div>
                </div>
                {g.tip && <div style={{ fontSize: 11, color: C.muted, marginTop: 8, fontStyle: "italic", display: "flex", gap: 5 }}><Lightbulb size={11} color="#F9AB00" style={{ flexShrink: 0, marginTop: 1 }} /> {g.tip}</div>}
              </div>
            );
          })}
        </div>
      )}

      {activeTab === "week" && (
        <div>
          {weekTasks.map((day, i) => (
            <div key={i} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 14px", marginBottom: 8, boxShadow: `0 1px 3px ${C.shadow}` }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: day.color, marginBottom: 6 }}>{day.day} — <span style={{ fontSize: 10, color: C.muted, fontWeight: 500 }}>{day.tag}</span></div>
              <div style={{ fontSize: 12, color: C.sec, display: "flex", gap: 6 }}>
                <Check size={12} color="#0F9D58" style={{ flexShrink: 0, marginTop: 2 }} /> {day.task}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "tips" && (
        <div>
          {proTips.map((tip, i) => (
            <div key={i} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 16px", marginBottom: 10 }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <span style={{ fontSize: 22, flexShrink: 0 }}>{tip.icon}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 4 }}>{tip.title}</div>
                  <div style={{ fontSize: 12, color: C.sec, lineHeight: 1.6 }}>{tip.desc}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// EDIT PROFILE VIEW — Full editing: name, bio, role, location, phone, skills, certs
// ═══════════════════════════════════════════════════════════════
function EditProfileView({ setView }: { setView: (v: string) => void }) {
  const authUser = loadData<any>("auth:current", {});
  const saved    = loadData<any>("profile:data", {});

  const [name,     setName]     = useState(saved.name     || authUser.name     || "");
  const [role,     setRole]     = useState(saved.role     || "");
  const [bio,      setBio]      = useState(saved.bio      || "");
  const [location, setLocation] = useState(saved.location || "");
  const [phone,    setPhone]    = useState(saved.phone    || "");
  const [website,  setWebsite]  = useState(saved.website  || "");
  const [linkedin, setLinkedin] = useState(saved.linkedin || "");
  const [github,   setGithub]   = useState(saved.github   || "");

  const [skills,     setSkills]     = useState<string[]>(() => loadData<string[]>("profile:skills", []));
  const [certs,      setCerts]      = useState<string[]>(() => loadData<string[]>("profile:certs",  []));
  const [newSkill,   setNewSkill]   = useState("");
  const [newCert,    setNewCert]    = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle"|"saved">("idle");
  const [deleteSkillConfirm, setDeleteSkillConfirm] = useState<string | null>(null);
  const [deleteCertConfirm, setDeleteCertConfirm]   = useState<number | null>(null);

  const handleSave = () => {
    const profileData = { name, role, bio, location, phone, website, linkedin, github };
    saveData("profile:data", profileData);
    saveData("profile:skills", skills);
    saveData("profile:certs", certs);
    // Keep auth name in sync
    if (authUser) { authUser.name = name; saveData("auth:current", authUser); }
    setSaveStatus("saved");
    setTimeout(() => setSaveStatus("idle"), 2000);
  };

  const addSkill = () => {
    const s = newSkill.trim();
    if (s && !skills.includes(s)) { setSkills([...skills, s]); setNewSkill(""); }
  };
  const removeSkill = () => {
    if (!deleteSkillConfirm) return;
    setSkills(skills.filter(sk => sk !== deleteSkillConfirm));
    setDeleteSkillConfirm(null);
  };

  const addCert = () => {
    const c = newCert.trim();
    if (c) { setCerts([...certs, c]); setNewCert(""); }
  };
  const removeCert = () => {
    if (deleteCertConfirm === null) return;
    setCerts(certs.filter((_, idx) => idx !== deleteCertConfirm));
    setDeleteCertConfirm(null);
  };

  const inputStyle: React.CSSProperties = { width: "100%", padding: "10px 14px", border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 13, background: C.input, color: C.text, outline: "none", boxSizing: "border-box" };
  const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 };
  const section = (title: string) => (
    <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 14, marginTop: 4, paddingBottom: 6, borderBottom: `1px solid ${C.border}` }}>{title}</div>
  );

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 16px 55px", maxWidth: 560, margin: "0 auto", width: "100%", position: "relative" }}>

      {/* Delete Confirmation Overlays */}
      {deleteSkillConfirm && (
        <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setDeleteSkillConfirm(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: C.card, borderRadius: 16, padding: 24, width: "90%", maxWidth: 320, border: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginBottom: 8 }}>Remove Skill?</div>
            <div style={{ fontSize: 13, color: C.sec, marginBottom: 20 }}>Are you sure you want to remove <b style={{color:C.text}}>"{deleteSkillConfirm}"</b>?</div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setDeleteSkillConfirm(null)} style={{ flex: 1, padding: "10px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.surface, color: C.text, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
              <button onClick={removeSkill} style={{ flex: 1, padding: "10px", borderRadius: 8, border: "none", background: "#EA4335", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Remove</button>
            </div>
          </div>
        </div>
      )}

      {deleteCertConfirm !== null && (
        <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setDeleteCertConfirm(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: C.card, borderRadius: 16, padding: 24, width: "90%", maxWidth: 320, border: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginBottom: 8 }}>Remove Certificate?</div>
            <div style={{ fontSize: 13, color: C.sec, marginBottom: 20 }}>Are you sure you want to remove <b style={{color:C.text}}>"{certs[deleteCertConfirm]}"</b>?</div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setDeleteCertConfirm(null)} style={{ flex: 1, padding: "10px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.surface, color: C.text, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
              <button onClick={removeCert} style={{ flex: 1, padding: "10px", borderRadius: 8, border: "none", background: "#EA4335", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Remove</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
        <div onClick={() => setView("settings")} style={{ width: 36, height: 36, borderRadius: 10, background: C.hover, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <ArrowLeft size={18} color={C.sec} />
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Edit Profile</h1>
      </div>

      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: "22px 20px", boxShadow: `0 2px 8px ${C.shadow}` }}>

        {/* Basic Info */}
        {section("Basic Information")}
        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>Full Name</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" style={inputStyle} />
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>Role / Title</label>
          <input value={role} onChange={e => setRole(e.target.value)} placeholder="e.g. BCA Student · Full Stack Developer" style={inputStyle} />
        </div>
        <div style={{ marginBottom: 14 }}>
          <label style={labelStyle}>Bio</label>
          <textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="A short bio about yourself..." rows={3}
            style={{ ...inputStyle, resize: "vertical", lineHeight: 1.6 }} />
        </div>

        {/* Contact */}
        {section("Contact & Location")}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
          <div>
            <label style={labelStyle}>Location</label>
            <input value={location} onChange={e => setLocation(e.target.value)} placeholder="City, State, India" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>Phone</label>
            <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 XXXXX XXXXX" style={inputStyle} />
          </div>
        </div>

        {/* Links */}
        {section("Links & Socials")}
        <div style={{ marginBottom: 12 }}>
          <label style={labelStyle}>Website / Portfolio</label>
          <input value={website} onChange={e => setWebsite(e.target.value)} placeholder="https://yourportfolio.com" style={inputStyle} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
          <div>
            <label style={labelStyle}>LinkedIn URL</label>
            <input value={linkedin} onChange={e => setLinkedin(e.target.value)} placeholder="linkedin.com/in/you" style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>GitHub URL</label>
            <input value={github} onChange={e => setGithub(e.target.value)} placeholder="github.com/you" style={inputStyle} />
          </div>
        </div>

        {/* Skills */}
        {section("Skills")}
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <input value={newSkill} onChange={e => setNewSkill(e.target.value)}
            onKeyDown={e => e.key === "Enter" && addSkill()}
            placeholder="e.g. React, Figma, Python..." style={{ ...inputStyle, flex: 1 }} />
          <button onClick={addSkill} style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: "#1A73E8", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
            <Plus size={14} />
          </button>
        </div>
        {skills.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 14 }}>
            {skills.map(s => (
              <span key={s} style={{ display: "flex", alignItems: "center", gap: 6, background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: 600, color: "#1A73E8" }}>
                {s}
                <button onClick={() => removeSkill(s)} style={{ background: "none", border: "none", cursor: "pointer", padding: 0, display: "flex", alignItems: "center", color: "#1A73E8" }}>
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Certificates */}
        {section("Certificates & Achievements")}
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <input value={newCert} onChange={e => setNewCert(e.target.value)}
            onKeyDown={e => e.key === "Enter" && addCert()}
            placeholder="e.g. Oracle Cloud AI Professional 2025" style={{ ...inputStyle, flex: 1 }} />
          <button onClick={addCert} style={{ padding: "10px 16px", borderRadius: 10, border: "none", background: "#F9AB00", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
            <Plus size={14} />
          </button>
        </div>
        {certs.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
            {certs.map((c, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: "9px 14px" }}>
                <Award size={15} color="#F9AB00" style={{ flexShrink: 0 }} />
                <span style={{ flex: 1, fontSize: 12, color: C.text, lineHeight: 1.4 }}>{c}</span>
                <button onClick={() => setDeleteCertConfirm(i)} style={{ background: "none", border: "none", cursor: "pointer", padding: 2, color: "#EA4335", display: "flex" }}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <button onClick={handleSave} style={{
          width: "100%", padding: "13px", borderRadius: 11, border: "none", marginTop: 8,
          background: saveStatus === "saved" ? "#0F9D58" : "linear-gradient(135deg,#1A73E8,#1557B0)",
          color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        }}>
          {saveStatus === "saved" ? <><Check size={16} /> Profile Saved!</> : <><Pencil size={14} /> Save All Changes</>}
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// EDIT GOAL VIEW — Update income goal and deadline
// ═══════════════════════════════════════════════════════════════
function EditGoalView({ setView, onGoalUpdate }: { setView: (v: string) => void; onGoalUpdate?: () => void }) {
  const saved = loadData<OnboardingData | null>("onboarding:data", null);
  const today = new Date().toISOString().split("T")[0];

  const [goalAmount, setGoalAmount] = useState(saved?.goalAmount || 500000);
  const [goalDate, setGoalDate]     = useState(saved?.goalDate || "2026-12-31");
  const [saveStatus, setSaveStatus] = useState<"idle"|"saved">("idle");

  const inputStyle: React.CSSProperties = { width: "100%", padding: "10px 14px", border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 13, background: C.input, color: C.text, outline: "none", boxSizing: "border-box" };
  const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 };

  const handleSave = () => {
    const existing = loadData<OnboardingData | null>("onboarding:data", null);
    const updated: OnboardingData = {
      name: existing?.name || "",
      goalAmount,
      goalDate,
      scheduleType: existing?.scheduleType || "template",
      startDate: existing?.startDate || today,
    };
    saveData("onboarding:data", updated);
    saveData("onboarding:complete", true);
    setSaveStatus("saved");
    onGoalUpdate?.();
    setTimeout(() => { setSaveStatus("idle"); setView("settings"); }, 1500);
  };

  const daysLeft = goalDate ? Math.max(0, Math.ceil((new Date(goalDate).getTime() - Date.now()) / 86400000)) : 0;
  const perDay = goalAmount > 0 && daysLeft > 0 ? Math.ceil(goalAmount / daysLeft) : 0;
  const goalLabel = goalAmount >= 100000 ? `₹${(goalAmount/100000).toFixed(goalAmount%100000===0?0:1)}L` : `₹${(goalAmount/1000).toFixed(0)}K`;

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 16px 55px", maxWidth: 480, margin: "0 auto", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
        <div onClick={() => setView("settings")} style={{ width: 36, height: 36, borderRadius: 10, background: C.hover, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <ArrowLeft size={18} color={C.sec} />
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Income Goal</h1>
      </div>

      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: "22px 20px", boxShadow: `0 2px 8px ${C.shadow}` }}>
        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Target Amount</label>
          <div style={{ position: "relative" }}>
            <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", fontSize: 13, color: C.muted, fontWeight: 700 }}>₹</span>
            <input type="number" value={goalAmount} onChange={e => setGoalAmount(Number(e.target.value))} min={1000}
              style={{ ...inputStyle, paddingLeft: 30 }} />
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {[50000, 100000, 300000, 500000, 1000000, 2000000].map(amt => (
              <button key={amt} onClick={() => setGoalAmount(amt)}
                style={{ padding: "5px 11px", borderRadius: 8, border: `1px solid ${goalAmount === amt ? "#1A73E8" : C.border}`, background: goalAmount === amt ? "#1A73E8" : "transparent", color: goalAmount === amt ? "#fff" : C.sec, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                {amt >= 100000 ? `₹${(amt/100000).toFixed(0)}L` : `₹${(amt/1000).toFixed(0)}K`}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 20 }}>
          <label style={labelStyle}>Target Deadline</label>
          <input type="date" value={goalDate} onChange={e => setGoalDate(e.target.value)} min={today}
            style={inputStyle} />
        </div>

        {goalAmount > 0 && goalDate && (
          <div style={{ background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 12, padding: "14px 16px", marginBottom: 20, textAlign: "center" }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#1A73E8" }}>{goalLabel}</div>
            <div style={{ fontSize: 12, color: C.sec, marginTop: 4 }}>
              by {new Date(goalDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
            </div>
            {perDay > 0 && (
              <div style={{ fontSize: 11, color: "#0F9D58", marginTop: 8, fontWeight: 700 }}>
                💡 You need ₹{perDay.toLocaleString("en-IN")}/day to hit this goal
              </div>
            )}
          </div>
        )}

        <button onClick={handleSave} style={{
          width: "100%", padding: "13px", borderRadius: 11, border: "none",
          background: saveStatus === "saved" ? "#0F9D58" : "linear-gradient(135deg,#1A73E8,#1557B0)",
          color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        }}>
          {saveStatus === "saved" ? <><Check size={16} /> Goal Updated!</> : <><Target size={14} /> Save Goal</>}
        </button>
        <div style={{ fontSize: 11, color: C.muted, textAlign: "center", marginTop: 10 }}>
          Updates your Dashboard, Money Tracker, and Roadmap automatically.
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// HELP CENTER VIEW
// ═══════════════════════════════════════════════════════════════
function HelpCenterView({ setView }: { setView: (v: string) => void }) {
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const faqs = [
    { q: "How do I track my daily tasks?", a: "Go to the 'Today' view from the sidebar. You'll see all your tasks organized by time blocks. Tap any task to mark it complete. Your progress is saved automatically." },
    { q: "How does the water tracker work?", a: "The water tracker shows 20 glasses (200ml each) for a total of 4L daily. Tap each glass icon to mark it as consumed. Your water intake syncs with your daily progress." },
    { q: "What is a 'Perfect Day'?", a: "A Perfect Day means you completed 100% of your non-water tasks for that day. Perfect days are tracked in your profile stats and shown as green in the calendar." },
    { q: "How do I set and track my goals?", a: "Navigate to 'Goals & Apps' from the sidebar. Use the sliders to update your progress on each goal. Your progress is saved automatically." },
    { q: "Can I view past day's tasks?", a: "Yes! In the 'Today' view, use the left/right arrows to navigate between dates. You can also click any date in the Calendar view." },
    { q: "How does the Focus Timer work?", a: "Go to the Timer view, select any task, and start the countdown. The timer tracks your focus sessions and total minutes spent." },
    { q: "Is my data saved securely?", a: "Your data is stored locally on your device using browser storage. It persists across sessions but is only available on the same browser and device." },
    { q: "How do I set my income / money goal?", a: "Go to Settings → Edit Profile and scroll to 'Income Goal'. Set your target amount and deadline. This will update your Dashboard timeline, Money Tracker, and Roadmap automatically." },
  ];

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 16px 55px", maxWidth: 600, margin: "0 auto", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
        <div onClick={() => setView("settings")} style={{ width: 36, height: 36, borderRadius: 10, background: C.hover, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <ArrowLeft size={18} color={C.sec} />
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Help Center</h1>
      </div>

      {/* Contact Info */}
      <div style={{ background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 14, padding: 18, marginBottom: 18 }}>
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", color: "#1A73E8", marginBottom: 12 }}>Contact Us</div>
        {[
          { icon: MessageSquare, label: "Live Chat", value: "Available 9 AM – 6 PM IST", c: "#0F9D58" },
          { icon: Phone, label: "Toll-Free", value: "1800-XXX-XXXX", c: "#1A73E8" },
          { icon: Mail, label: "Email Support", value: "support@obsessiondashboard.in", c: "#9334E6" },
        ].map(item => (
          <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0", borderBottom: `1px solid ${C.blueBorder}` }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: item.c + "15", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <item.icon size={17} color={item.c} />
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{item.label}</div>
              <div style={{ fontSize: 11, color: C.muted }}>{item.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* FAQs */}
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", color: C.muted, marginBottom: 10 }}>
        Frequently Asked Questions
      </div>
      {faqs.map((faq, i) => (
        <div key={i} onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
          style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 16px", marginBottom: 8, cursor: "pointer", boxShadow: `0 1px 3px ${C.shadow}` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: C.text, flex: 1 }}>{faq.q}</span>
            <ChevronDown size={16} color={C.muted} style={{ transform: expandedFaq === i ? "rotate(180deg)" : "none", transition: "transform .2s", flexShrink: 0 }} />
          </div>
          {expandedFaq === i && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.border}`, fontSize: 12, color: C.sec, lineHeight: 1.7 }}>
              {faq.a}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// PRIVACY POLICY VIEW
// ═══════════════════════════════════════════════════════════════
function PrivacyPolicyView({ setView }: { setView: (v: string) => void }) {
  const sections = [
    { title: "Data Collection", content: "DayWin collects minimal data. All task completion data, preferences, and settings are stored locally on your device using browser localStorage. We do not transmit any personal information to external servers." },
    { title: "Data Storage", content: "Your data is stored exclusively in your browser's local storage. This means your data stays on your device and is not accessible by any third party. Clearing your browser data will remove all stored information." },
    { title: "Authentication", content: "Account credentials (name, email, password) are stored locally on your device. We recommend using a unique password for this application. Passwords are stored in plain text locally — do not use sensitive passwords." },
    { title: "Cookies & Tracking", content: "DayWin does not use cookies, analytics trackers, or any third-party tracking services. Your usage data remains completely private." },
    { title: "Data Security", content: "While we employ browser-level storage security, please note that localStorage is accessible to any script running on the same domain. We recommend not storing highly sensitive information in the app." },
    { title: "Data Deletion", content: "You can delete all your data at any time by clearing your browser's localStorage. Go to Settings and use the logout feature, or manually clear site data from your browser settings." },
    { title: "Updates to Policy", content: "This privacy policy may be updated periodically. Changes will be reflected within the app. Last updated: March 2026." },
    { title: "Contact", content: "For privacy-related inquiries, contact us at: support@obsessiondashboard.in" },
  ];

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 16px 55px", maxWidth: 600, margin: "0 auto", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
        <div onClick={() => setView("settings")} style={{ width: 36, height: 36, borderRadius: 10, background: C.hover, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <ArrowLeft size={18} color={C.sec} />
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Privacy Policy</h1>
      </div>

      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: 20, boxShadow: `0 2px 8px ${C.shadow}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <Shield size={22} color="#1A73E8" />
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>DayWin</div>
            <div style={{ fontSize: 11, color: C.muted }}>Privacy & Security Policy · v1.0</div>
          </div>
        </div>

        {sections.map((s, i) => (
          <div key={i} style={{ paddingBottom: 14, marginBottom: 14, borderBottom: i < sections.length - 1 ? `1px solid ${C.border}` : "none" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 6 }}>{s.title}</div>
            <div style={{ fontSize: 12, color: C.sec, lineHeight: 1.7 }}>{s.content}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// FEEDBACK VIEW
// ═══════════════════════════════════════════════════════════════
function FeedbackView({ setView }: { setView: (v: string) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [feedback, setFeedback] = useState("");
  const [rating, setRating] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!name.trim() || !email.trim() || !feedback.trim() || rating === 0) return;
    // Save feedback locally
    const existing = loadData<any[]>("feedback:all", []);
    existing.push({ name, email, feedback, rating, date: new Date().toISOString() });
    saveData("feedback:all", existing);
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
        <div style={{ textAlign: "center", animation: "fadeUp .5s ease-out" }}>
          <div style={{ width: 72, height: 72, borderRadius: 20, background: C.greenBg, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
            <Check size={36} color="#0F9D58" />
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: C.text, margin: "0 0 8px" }}>Thank You!</h2>
          <p style={{ fontSize: 13, color: C.muted, margin: "0 0 6px" }}>Your feedback has been recorded successfully.</p>
          <p style={{ fontSize: 12, color: C.sec }}>Rating: {"⭐".repeat(rating)}</p>
          <button onClick={() => setView("settings")} style={{
            marginTop: 20, padding: "10px 24px", borderRadius: 10, border: "none",
            background: "#1A73E8", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer",
          }}>
            Back to Settings
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 16px 55px", maxWidth: 500, margin: "0 auto", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
        <div onClick={() => setView("settings")} style={{ width: 36, height: 36, borderRadius: 10, background: C.hover, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <ArrowLeft size={18} color={C.sec} />
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>Send Feedback</h1>
      </div>

      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: 20, boxShadow: `0 2px 8px ${C.shadow}` }}>
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 }}>Your Name</label>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Enter your name"
            style={{ width: "100%", padding: "11px 14px", border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 13, background: C.input, color: C.text, outline: "none" }} />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 }}>Email</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
            style={{ width: "100%", padding: "11px 14px", border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 13, background: C.input, color: C.text, outline: "none" }} />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 }}>Your Feedback</label>
          <textarea value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="Tell us what you think..."
            rows={4}
            style={{ width: "100%", padding: "11px 14px", border: `1px solid ${C.border}`, borderRadius: 10, fontSize: 13, background: C.input, color: C.text, outline: "none", resize: "vertical", fontFamily: "inherit" }} />
        </div>

        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 8 }}>Rate Your Experience</label>
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
            {[1, 2, 3, 4, 5].map(s => (
              <div key={s} onClick={() => setRating(s)} style={{ cursor: "pointer", transition: "transform .15s" }}
                onMouseEnter={e => (e.currentTarget as HTMLElement).style.transform = "scale(1.2)"}
                onMouseLeave={e => (e.currentTarget as HTMLElement).style.transform = "scale(1)"}>
                <Star size={32} color={s <= rating ? "#F9AB00" : C.muted} fill={s <= rating ? "#F9AB00" : "none"} strokeWidth={1.5} />
              </div>
            ))}
          </div>
          {rating > 0 && <div style={{ textAlign: "center", fontSize: 11, color: "#F9AB00", fontWeight: 600, marginTop: 4 }}>{rating}/5 stars</div>}
        </div>

        <button onClick={handleSubmit}
          disabled={!name.trim() || !email.trim() || !feedback.trim() || rating === 0}
          style={{
            width: "100%", padding: "12px", borderRadius: 10, border: "none",
            background: (!name.trim() || !email.trim() || !feedback.trim() || rating === 0) ? C.hover : "linear-gradient(135deg,#1A73E8,#0F9D58)",
            color: (!name.trim() || !email.trim() || !feedback.trim() || rating === 0) ? C.muted : "#fff",
            fontSize: 14, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
          }}>
          <Send size={14} /> Send Feedback
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ABOUT APP VIEW
// ═══════════════════════════════════════════════════════════════
function AboutAppView({ setView }: { setView: (v: string) => void }) {
  const profile = loadData<any>("profile:data", {});

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 16px 55px", maxWidth: 500, margin: "0 auto", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
        <div onClick={() => setView("settings")} style={{ width: 36, height: 36, borderRadius: 10, background: C.hover, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <ArrowLeft size={18} color={C.sec} />
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: 0 }}>About App</h1>
      </div>

      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: 20, boxShadow: `0 2px 8px ${C.shadow}`, textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{
          margin: "0 auto 14px",
          display: "flex",
          justifyContent: "center",
        }}>
          <ColorIcon size={72} />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 800, color: C.text, margin: "0 0 4px" }}>DayWin</h2>
        <p style={{ fontSize: 12, color: C.muted, margin: "0 0 18px" }}>Version 1.0 · Personal Growth Tracker</p>

        <div style={{ textAlign: "left", borderTop: `1px solid ${C.border}`, paddingTop: 14 }}>
          <p style={{ fontSize: 12, color: C.sec, lineHeight: 1.8, marginBottom: 14 }}>
            DayWin is a comprehensive personal productivity and growth tracking application designed to help you achieve your goals through disciplined daily routines.
          </p>
          <p style={{ fontSize: 12, color: C.sec, lineHeight: 1.8, marginBottom: 14 }}>
            <b style={{ color: C.text }}>Features include:</b>
          </p>
          <ul style={{ fontSize: 12, color: C.sec, lineHeight: 2, paddingLeft: 20, margin: "0 0 14px" }}>
            <li>Daily task tracking with 50+ organized tasks</li>
            <li>Water intake monitoring (4L daily goal)</li>
            <li>Dashboard with progress charts and analytics</li>
            <li>Interactive calendar with event management</li>
            <li>Focus timer for productive work sessions</li>
            <li>Goal tracking with milestone sliders</li>
            <li>Career-focused job links and roadmap</li>
            <li>Profile with certificates and skills tracking</li>
          </ul>

          {[
            ["Goal", profile.goal],
            ["Schedule", profile.schedule],
            ["Started", profile.started],
            ["Developer", profile.developer],
            ["Year", profile.currentYear],
          ].map(([label, value]) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.border}` }}>
              <span style={{ fontSize: 12, color: C.sec, fontWeight: 600 }}>{label}</span>
              <span style={{ fontSize: 12, color: C.text, fontWeight: 700 }}>{value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// SETTINGS VIEW — REDESIGNED
// ═══════════════════════════════════════════════════════════════
function SettingsView({ darkMode, setDarkMode, setView, onLogout, isDemo }: { darkMode: boolean; setDarkMode: (v: boolean) => void; setView: (v: string) => void; onLogout: () => void; isDemo?: boolean }) {
  const [notifications, setNotifications] = useState(() => loadData("settings:notifications", true));
  const toggleNotif = () => { const next = !notifications; setNotifications(next); saveData("settings:notifications", next); };

  const Toggle = ({ on, onToggle }: { on: boolean; onToggle: () => void }) => (
    <div onClick={onToggle} style={{
      width: 50, height: 28, borderRadius: 14, cursor: "pointer",
      background: on ? "#6366F1" : C.hover,
      display: "flex", alignItems: "center", padding: 3, transition: "background .25s",
    }}>
      <div style={{ width: 22, height: 22, borderRadius: 11, background: "#fff",
        boxShadow: "0 1px 4px rgba(0,0,0,.2)", transition: "transform .25s",
        transform: on ? "translateX(22px)" : "translateX(0)" }} />
    </div>
  );

  const MenuItem = ({ icon: Icon, label, sub, color, onClick }: { icon: LucideIcon; label: string; sub: string; color: string; onClick: () => void }) => (
    <div onClick={onClick} style={{
      display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", cursor: "pointer",
      borderBottom: `1px solid ${C.border}`, transition: "background .15s",
    }}
      onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = C.hover}
      onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
      <div style={{ width: 38, height: 38, borderRadius: 10, background: color + "15", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={18} color={color} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{label}</div>
        <div style={{ fontSize: 11, color: C.muted }}>{sub}</div>
      </div>
      <ChevronRight size={16} color={C.muted} />
    </div>
  );

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "24px 16px 55px", maxWidth: 600, margin: "0 auto", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: C.hover, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Settings size={22} color={C.sec} />
        </div>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: C.text, margin: 0 }}>Settings</h1>
          <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>Customize your workspace</div>
        </div>
      </div>

      {/* Edit Profile — TOP */}
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: "hidden", marginBottom: 16, boxShadow: `0 2px 8px ${C.shadow}` }}>
        <MenuItem icon={Pencil} label="Edit Profile" sub="Name, bio, role, location, skills, certificates" color="#1A73E8" onClick={() => setView("edit-profile")} />
        <MenuItem icon={Target} label="Income Goal" sub="Update your money target and deadline" color="#0F9D58" onClick={() => setView("edit-goal")} />
        <MenuItem icon={ListChecks} label="My Schedule" sub="Manage your custom daily tasks" color="#E8710A" onClick={() => setView("my-schedule")} />
      </div>

      {/* Appearance & Notifications */}
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", color: C.muted, marginBottom: 8, paddingLeft: 2 }}>
        Preferences
      </div>
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: "hidden", marginBottom: 16, boxShadow: `0 2px 8px ${C.shadow}` }}>
        {/* Dark Mode */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderBottom: `1px solid ${C.border}` }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: darkMode ? "#374151" : "#F3F4F6", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {darkMode ? <MoonStar size={18} color="#A78BFA" /> : <Sun size={18} color="#F59E0B" />}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Dark Mode</div>
            <div style={{ fontSize: 11, color: C.muted }}>Switch to {darkMode ? "light" : "dark"} theme</div>
          </div>
          <Toggle on={darkMode} onToggle={() => setDarkMode(!darkMode)} />
        </div>

        {/* Dynamic App Icon (Android Only) */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderBottom: `1px solid ${C.border}` }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: "#1A73E815", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Smartphone size={18} color="#1A73E8" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Dynamic App Icon</div>
            <div style={{ fontSize: 11, color: C.muted }}>Add live progress to your home screen</div>
          </div>
          <button 
            onClick={() => {
              if ((window as any).DayWinBridge?.requestPinDynamicIcon) {
                (window as any).DayWinBridge.requestPinDynamicIcon();
              } else {
                alert("This feature is only available in the DayWin Android App.");
              }
            }}
            style={{ 
              padding: "6px 12px", borderRadius: 8, border: "none", 
              background: "#1A73E8", color: "#fff", fontSize: 11, 
              fontWeight: 700, cursor: "pointer" 
            }}>
            Pin Icon
          </button>
        </div>

        {/* Notifications */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px" }}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: "#1A73E815", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Bell size={18} color="#1A73E8" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Notifications</div>
            <div style={{ fontSize: 11, color: C.muted }}>Reminders for tasks & water</div>
          </div>
          <Toggle on={notifications} onToggle={toggleNotif} />
        </div>
      </div>

      {/* Support & Info */}
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", color: C.muted, marginBottom: 8, paddingLeft: 2 }}>
        Support
      </div>
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: "hidden", marginBottom: 16, boxShadow: `0 2px 8px ${C.shadow}` }}>
        <MenuItem icon={HelpCircle} label="Help Center" sub="FAQs, live chat & support" color="#0F9D58" onClick={() => setView("help-center")} />
        <MenuItem icon={Shield} label="Privacy Policy" sub="Data security & privacy info" color="#9334E6" onClick={() => setView("privacy-policy")} />
        <MenuItem icon={MessageSquare} label="Send Feedback" sub="Share your thoughts & rate us" color="#E8710A" onClick={() => setView("feedback")} />
        <MenuItem icon={Info} label="About App" sub="App info, version & features" color="#1A73E8" onClick={() => setView("about-app")} />
      </div>

      {/* Logout / Exit Demo */}
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: "hidden", marginBottom: 20, boxShadow: `0 2px 8px ${C.shadow}` }}>
        {isDemo && (
          <div style={{ padding: "12px 16px", background: "#FEF3C725", borderBottom: `1px solid ${C.border}`, fontSize: 11, color: "#D97706", display: "flex", alignItems: "center", gap: 8 }}>
            <Info size={14} color="#D97706" />
            <span>You are using Local Demo Mode. Demo records are saved locally and not synced to cloud.</span>
          </div>
        )}
        <div onClick={onLogout} style={{
          display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", cursor: "pointer", transition: "background .15s",
        }}
          onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = C.redBg}
          onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
          <div style={{ width: 38, height: 38, borderRadius: 10, background: "#EA433515", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <LogOut size={18} color="#EA4335" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: "#EA4335" }}>{isDemo ? "Exit Demo Mode" : "Log Out"}</div>
            <div style={{ fontSize: 11, color: C.muted }}>{isDemo ? "Return to sign in screen · Local demo data is preserved" : "Sign out of your account"}</div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ textAlign: "center", padding: "20px 0 10px", display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{
          margin: "0 auto 10px",
          display: "flex",
          justifyContent: "center",
        }}>
          <ColorIcon size={48} />
        </div>
        <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>DayWin</div>
        <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>Version 1.0</div>
        <div style={{ fontSize: 11, color: C.muted, marginTop: 10, paddingTop: 10, borderTop: `1px solid ${C.border}` }}>
          Created by <b style={{ color: C.text }}>DayWin</b>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// LANDING PAGE — Public page shown before login
// ═══════════════════════════════════════════════════════════════
function LandingPage({ onGetStarted, onLogin, onDemo }: { onGetStarted: () => void; onLogin: () => void; onDemo?: () => void }) {
  const dark = useDark();
  const features = [
    { icon: CheckSquare, color: "#1A73E8", title: "Daily Task Tracker", desc: "Build a powerful daily routine with your own custom schedule. Track every task, habit and water intake." },
    { icon: Coins,       color: "#0F9D58", title: "Money Tracker",      desc: "Log your daily balance, track growth towards your personal income goal, see beautiful charts and milestones." },
    { icon: Target,      color: "#EA4335", title: "Goal Builder",       desc: "Set your income target, deadline, and track your progress with visual goal sliders." },
    { icon: BarChart3,   color: "#F9AB00", title: "Dashboard Analytics",desc: "Heatmaps, streak counters, category breakdowns and weekly trend graphs — all in one view." },
    { icon: Calendar,    color: "#7C3AED", title: "Indian Calendar",    desc: "All 2026 Indian holidays, festivals and your personal events — never miss a special day." },
    { icon: Timer,       color: "#EA580C", title: "Pomodoro Timer",     desc: "Built-in focus timer for each task. Stay in deep work mode and ship more every day." },
  ];

  return (
    <div style={{ minHeight: "100vh", fontFamily: "'Plus Jakarta Sans',sans-serif", background: C.bg, overflowX: "hidden" }}>

      {/* ── Navbar ── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 24px", borderBottom: `1px solid ${C.border}`, background: C.card, position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <ColorIcon size={36} />
          <span style={{ fontSize: 17, fontWeight: 800, color: C.text }}>DayWin</span>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {onDemo && (
            <button onClick={onDemo} style={{ padding: "6px 12px", borderRadius: 8, border: `1.5px dashed #1A73E880`, background: C.blueBg, fontSize: 12, fontWeight: 700, color: "#1A73E8", cursor: "pointer" }}>
              Demo Mode
            </button>
          )}
          <button onClick={onLogin} style={{ padding: "6px 14px", borderRadius: 8, border: `1px solid ${C.border}`, background: "transparent", fontSize: 12, fontWeight: 700, color: C.text, cursor: "pointer" }}>
            Log In
          </button>
          <button onClick={onGetStarted} style={{ padding: "6px 14px", borderRadius: 8, border: "none", background: "#1A73E8", fontSize: 12, fontWeight: 700, color: "#fff", cursor: "pointer", boxShadow: "0 3px 8px rgba(26,115,232,.25)" }}>
            Sign Up
          </button>
        </div>
      </div>

      {/* ── Hero ── */}
      <div style={{ textAlign: "center", padding: "72px 24px 56px", maxWidth: 680, margin: "0 auto" }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 7, background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 100, padding: "5px 14px", marginBottom: 24 }}>
          <Rocket size={13} color="#1A73E8" />
          <span style={{ fontSize: 12, fontWeight: 700, color: "#1A73E8" }}>Build Discipline. Track Money. Earn More.</span>
        </div>
        <h1 style={{ fontSize: "clamp(28px,6vw,52px)", fontWeight: 900, color: C.text, lineHeight: 1.1, margin: "0 0 20px", letterSpacing: -1 }}>
          Your Personal<br />
          <span style={{ background: "linear-gradient(135deg,#1A73E8,#7C3AED)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Obsession Tracker</span>
        </h1>
        <p style={{ fontSize: 16, color: C.sec, lineHeight: 1.7, margin: "0 0 36px", maxWidth: 520, marginLeft: "auto", marginRight: "auto" }}>
          The all-in-one productivity app for students and young professionals who want to build habits, track their income, and reach their financial goals — one day at a time.
        </p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={onGetStarted} style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 28px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#1A73E8,#1557B0)", fontSize: 15, fontWeight: 700, color: "#fff", cursor: "pointer", boxShadow: "0 6px 20px rgba(26,115,232,.35)" }}>
            Start for Free <ArrowRight size={16} />
          </button>
          <button onClick={onLogin} style={{ display: "flex", alignItems: "center", gap: 8, padding: "14px 28px", borderRadius: 12, border: `1.5px solid ${C.border}`, background: C.card, fontSize: 15, fontWeight: 600, color: C.text, cursor: "pointer" }}>
            I already have an account
          </button>
          {onDemo && (
            <button onClick={onDemo} style={{ display: "flex", alignItems: "center", gap: 6, padding: "14px 20px", borderRadius: 12, border: `1.5px dashed #1A73E8`, background: C.blueBg, fontSize: 14, fontWeight: 700, color: "#1A73E8", cursor: "pointer" }}>
              <Sparkles size={15} color="#1A73E8" /> Try Demo Mode
            </button>
          )}
        </div>
        <p style={{ fontSize: 11, color: C.muted, marginTop: 16 }}>✓ Free to use &nbsp;&nbsp; ✓ Your data stays private &nbsp;&nbsp; ✓ Works on mobile + PC</p>
      </div>

      {/* ── Features Grid ── */}
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "0 20px 60px" }}>
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <h2 style={{ fontSize: 26, fontWeight: 800, color: C.text, margin: "0 0 8px" }}>Everything you need to stay obsessed</h2>
          <p style={{ fontSize: 14, color: C.muted, margin: 0 }}>6 powerful tools. 1 clean dashboard. Built for hustlers.</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 16 }}>
          {features.map(f => (
            <div key={f.title} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: "22px 20px", transition: "transform .15s,box-shadow .15s" }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; (e.currentTarget as HTMLElement).style.boxShadow = `0 8px 24px ${C.shadow}`; }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = ""; (e.currentTarget as HTMLElement).style.boxShadow = ""; }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: f.color + "18", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                <f.icon size={22} color={f.color} />
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 6 }}>{f.title}</div>
              <div style={{ fontSize: 13, color: C.sec, lineHeight: 1.6 }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── How it works ── */}
      <div style={{ background: C.surface, borderTop: `1px solid ${C.border}`, borderBottom: `1px solid ${C.border}`, padding: "52px 24px" }}>
        <div style={{ maxWidth: 700, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <h2 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: "0 0 8px" }}>Get started in 3 steps</h2>
            <p style={{ fontSize: 14, color: C.muted, margin: 0 }}>Takes less than 2 minutes</p>
          </div>
          {[
            { n: "1", icon: User,        color: "#1A73E8", title: "Create your account",       desc: "Sign up with your email. No credit card needed. Your data is private and secure." },
            { n: "2", icon: Layers,      color: "#7C3AED", title: "Set up your goals",          desc: "Enter your income target, deadline, and build your personalised daily schedule." },
            { n: "3", icon: BadgeCheck,  color: "#0F9D58", title: "Track daily & grow",         desc: "Tick off tasks every day, log your money balance, and watch your progress compound." },
          ].map((step, i) => (
            <div key={i} style={{ display: "flex", gap: 20, marginBottom: i < 2 ? 28 : 0, alignItems: "flex-start" }}>
              <div style={{ width: 48, height: 48, borderRadius: 14, background: step.color + "18", border: `2px solid ${step.color}30`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <step.icon size={22} color={step.color} />
              </div>
              <div style={{ flex: 1, paddingTop: 4 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 4 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: step.color, marginRight: 8, background: step.color + "18", padding: "2px 8px", borderRadius: 100 }}>STEP {step.n}</span>
                  {step.title}
                </div>
                <div style={{ fontSize: 13, color: C.sec, lineHeight: 1.6 }}>{step.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Monetisation note ── */}
      {/* 💰 FUTURE PRICING SUGGESTION:
          Free tier:  Basic task tracking + money tracker (up to 30 entries)
          Pro ₹99/mo: Unlimited entries, custom tasks, advanced analytics, timer
          Premium ₹299/mo: Everything + priority support, export to PDF, multiple goals
          Add a "Pro" badge on premium features and a paywall via Razorpay/Stripe.
      */}

      {/* ── Footer CTA ── */}
      <div style={{ textAlign: "center", padding: "52px 24px 40px" }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: C.text, margin: "0 0 12px" }}>Ready to build your obsession? 🚀</h2>
        <p style={{ fontSize: 14, color: C.muted, margin: "0 0 28px" }}>Join and start tracking your way to your income goal</p>
        <button onClick={onGetStarted} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "14px 32px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#1A73E8,#1557B0)", fontSize: 15, fontWeight: 700, color: "#fff", cursor: "pointer", boxShadow: "0 6px 20px rgba(26,115,232,.35)" }}>
          Create Free Account <ArrowRight size={16} />
        </button>
        <p style={{ fontSize: 11, color: C.muted, marginTop: 28 }}>Built by DayWin · 2026</p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ONBOARDING SCREEN — Shown once after signup, before main app
// ═══════════════════════════════════════════════════════════════
type OnboardingData = { name: string; goalAmount: number; goalDate: string; scheduleType: "template" | "custom"; startDate: string };

function OnboardingScreen({ userName, onComplete }: { userName: string; onComplete: (data: OnboardingData) => void }) {
  const [step, setStep] = useState(1);
  const [name, setName]         = useState(userName);
  const [goalAmount, setGoalAmount] = useState(500000);
  const [goalDate, setGoalDate] = useState("2026-12-31");
  const [scheduleType, setScheduleType] = useState<"template" | "custom">("template");
  const today = new Date().toISOString().split("T")[0];

  const next = () => setStep(s => Math.min(s + 1, 3));
  const back = () => setStep(s => Math.max(s - 1, 1));

  const finish = () => onComplete({ name, goalAmount, goalDate, scheduleType, startDate: today });

  const inputStyle: React.CSSProperties = { width: "100%", background: C.input, border: `1px solid ${C.border}`, borderRadius: 10, padding: "11px 14px", fontSize: 14, color: C.text, outline: "none", boxSizing: "border-box" };
  const labelStyle: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: C.sec, display: "block", marginBottom: 6 };

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: C.bg, padding: 20, fontFamily: "'Plus Jakarta Sans',sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 460, background: C.card, borderRadius: 22, border: `1px solid ${C.border}`, padding: "36px 30px", boxShadow: `0 12px 48px ${C.shadow}` }}>

        {/* Progress dots */}
        <div style={{ display: "flex", gap: 6, justifyContent: "center", marginBottom: 28 }}>
          {[1,2,3].map(n => (
            <div key={n} style={{ height: 5, borderRadius: 3, background: n <= step ? "#1A73E8" : C.hover, width: n === step ? 28 : 14, transition: "all .3s" }} />
          ))}
        </div>

        {/* Step 1 — Welcome + name */}
        {step === 1 && (
          <div style={{ animation: "fadeUp .4s ease-out" }}>
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <div style={{ fontSize: 38, marginBottom: 10 }}>👋</div>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: C.text, margin: "0 0 6px" }}>Welcome to your Dashboard!</h2>
              <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>Let's set things up in 3 quick steps</p>
            </div>
            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>What should we call you?</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" style={inputStyle} />
              <p style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>This is how the app will greet you every day 🙂</p>
            </div>
          </div>
        )}

        {/* Step 2 — Goal setting */}
        {step === 2 && (
          <div style={{ animation: "fadeUp .4s ease-out" }}>
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <div style={{ fontSize: 38, marginBottom: 10 }}>🎯</div>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: C.text, margin: "0 0 6px" }}>Set your income goal</h2>
              <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>The app will track your progress toward this target</p>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={labelStyle}>Target amount (₹)</label>
              <div style={{ position: "relative" }}>
                <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", fontSize: 15, fontWeight: 700, color: C.sec }}>₹</span>
                <input type="number" value={goalAmount} onChange={e => setGoalAmount(Number(e.target.value))} min={1000} style={{ ...inputStyle, paddingLeft: 30 }} />
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                {[50000,100000,300000,500000,1000000].map(amt => (
                  <button key={amt} onClick={() => setGoalAmount(amt)}
                    style={{ padding: "4px 10px", borderRadius: 8, border: `1px solid ${goalAmount === amt ? "#1A73E8" : C.border}`, background: goalAmount === amt ? "#1A73E8" : "transparent", color: goalAmount === amt ? "#fff" : C.sec, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                    ₹{amt >= 100000 ? (amt/100000) + "L" : (amt/1000) + "K"}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ marginBottom: 8 }}>
              <label style={labelStyle}>Target deadline</label>
              <input type="date" value={goalDate} onChange={e => setGoalDate(e.target.value)} min={today} style={inputStyle} />
            </div>
            {goalAmount > 0 && goalDate && (
              <div style={{ background: C.greenBg, border: `1px solid ${C.greenBorder}`, borderRadius: 10, padding: "10px 14px", marginTop: 14, fontSize: 12, color: "#0F9D58", fontWeight: 600 }}>
                💡 You need ₹{Math.ceil(goalAmount / Math.max(1, Math.ceil((new Date(goalDate).getTime() - Date.now()) / 86400000))).toLocaleString("en-IN")}/day to hit your goal
              </div>
            )}
          </div>
        )}

        {/* Step 3 — Schedule type */}
        {step === 3 && (
          <div style={{ animation: "fadeUp .4s ease-out" }}>
            <div style={{ textAlign: "center", marginBottom: 24 }}>
              <div style={{ fontSize: 38, marginBottom: 10 }}>🗓️</div>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: C.text, margin: "0 0 6px" }}>Choose your daily schedule</h2>
              <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>You can always change or customise it later</p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {([
                { type: "template" as const, icon: "⚡", title: "Use AAB's Power Schedule", desc: "37 tasks · 5 AM wake up · College + deep work sessions · Proven routine for students", color: "#1A73E8" },
                { type: "custom" as const,   icon: "✏️", title: "Build My Own Schedule",       desc: "Start with a blank slate and add your own tasks, times and categories",             color: "#7C3AED" },
              ]).map(opt => (
                <div key={opt.type} onClick={() => setScheduleType(opt.type)}
                  style={{ border: `2px solid ${scheduleType === opt.type ? opt.color : C.border}`, borderRadius: 14, padding: "16px 18px", cursor: "pointer", background: scheduleType === opt.type ? opt.color + "08" : C.card, transition: "all .15s" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ fontSize: 24 }}>{opt.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 3 }}>{opt.title}</div>
                      <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>{opt.desc}</div>
                    </div>
                    <div style={{ width: 20, height: 20, borderRadius: "50%", border: `2px solid ${scheduleType === opt.type ? opt.color : C.border}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      {scheduleType === opt.type && <div style={{ width: 10, height: 10, borderRadius: "50%", background: opt.color }} />}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Navigation */}
        <div style={{ display: "flex", gap: 10, marginTop: 28 }}>
          {step > 1 && (
            <button onClick={back} style={{ flex: 1, padding: "12px", borderRadius: 10, border: `1px solid ${C.border}`, background: "transparent", fontSize: 13, fontWeight: 600, color: C.text, cursor: "pointer" }}>
              ← Back
            </button>
          )}
          <button onClick={step < 3 ? next : finish}
            disabled={step === 1 && !name.trim()}
            style={{ flex: step > 1 ? 2 : 1, padding: "12px", borderRadius: 10, border: "none", background: (step === 1 && !name.trim()) ? C.hover : "linear-gradient(135deg,#1A73E8,#1557B0)", fontSize: 14, fontWeight: 700, color: (step === 1 && !name.trim()) ? C.muted : "#fff", cursor: (step === 1 && !name.trim()) ? "not-allowed" : "pointer" }}>
            {step < 3 ? "Continue →" : "🚀 Launch My Dashboard"}
          </button>
        </div>
        <p style={{ textAlign: "center", fontSize: 11, color: C.muted, marginTop: 12 }}>Step {step} of 3</p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MY SCHEDULE VIEW — Custom task manager
// ═══════════════════════════════════════════════════════════════
const DEFAULT_CUSTOM_GROUPS = [
  { id: "morning",   label: "Morning",   icon: "sunrise" },
  { id: "work",      label: "Work / Study", icon: "code" },
  { id: "afternoon", label: "Afternoon", icon: "hammer" },
  { id: "evening",   label: "Evening",   icon: "moon" },
];
const TASK_CATEGORIES = ["Health","Learning","Startup","Career","Personal","Education","Spiritual","Water","Other"];
const TASK_ICONS_LIST = [
  "sunrise","heart","dumbbell","droplets","book-open","bus","sparkles","utensils-crossed",
  "flame","briefcase","graduation-cap","check-circle","code","search","home","zap",
  "apple","trending-up","star","rocket","trophy","target","palette","smartphone",
  "coins","lightbulb","timer","moon","music","power","bot",
];

function MyScheduleView({ onSave }: { onSave: (tasks: Task[], groups: typeof DEFAULT_CUSTOM_GROUPS) => void }) {
  const dark = useDark();
  const [tasks, setTasks] = useState<Task[]>(() => loadData<Task[]>("custom:tasks", []));
  const [groups] = useState(DEFAULT_CUSTOM_GROUPS);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Modal form state
  const [fTime,  setFTime]  = useState("06:00 AM");
  const [fLabel, setFLabel] = useState("");
  const [fCat,   setFCat]   = useState("Personal");
  const [fIcon,  setFIcon]  = useState("star");
  const [fDur,   setFDur]   = useState("30m");
  const [fGroup, setFGroup] = useState("morning");
  const [fNote,  setFNote]  = useState("");

  const openAdd = () => { setEditing(null); setFTime("06:00 AM"); setFLabel(""); setFCat("Personal"); setFIcon("star"); setFDur("30m"); setFGroup("morning"); setFNote(""); setShowModal(true); };
  const openEdit = (t: Task) => { setEditing(t); setFTime(t.time); setFLabel(t.label); setFCat(t.cat); setFIcon(t.icon); setFDur(t.dur); setFGroup(t.group); setFNote(t.note); setShowModal(true); };

  const saveTask = () => {
    if (!fLabel.trim()) return;
    const id = editing ? editing.id : "c" + Date.now();
    const task: Task = { id, time: fTime, label: fLabel.trim(), cat: fCat, icon: fIcon, dur: fDur, group: fGroup, note: fNote };
    const updated = editing ? tasks.map(t => t.id === editing.id ? task : t) : [...tasks, task];
    setTasks(updated);
    saveData("custom:tasks", updated);
    onSave(updated, groups);
    setShowModal(false);
  };

  const requestDelete = (id: string) => {
    setDeleteConfirmId(id);
  };

  const confirmDelete = () => {
    if (!deleteConfirmId) return;
    const updated = tasks.filter(t => t.id !== deleteConfirmId);
    setTasks(updated);
    saveData("custom:tasks", updated);
    onSave(updated, groups);
    setDeleteConfirmId(null);
  };

  const useTemplate = () => {
    saveData("custom:tasks", []);
    saveData("onboarding:schedule", "template");
    setTasks([]);
    onSave([], groups);
  };

  const inputStyle: React.CSSProperties = { width: "100%", background: C.input, border: `1px solid ${C.border}`, borderRadius: 9, padding: "9px 12px", fontSize: 13, color: C.text, outline: "none", boxSizing: "border-box" };
  const labelStyle: React.CSSProperties = { fontSize: 11, fontWeight: 600, color: C.sec, display: "block", marginBottom: 5 };

  const deleteConfirmTask = tasks.find(t => t.id === deleteConfirmId);

  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 55px", maxWidth: 740, margin: "0 auto", width: "100%", position: "relative" }}>

      {/* Delete Confirmation Modal */}
      {deleteConfirmTask && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 2000,
          background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }} onClick={() => setDeleteConfirmId(null)}>
          <div onClick={e => e.stopPropagation()} style={{
            background: C.card, borderRadius: 16, padding: "28px 32px",
            border: `1px solid ${C.border}`, boxShadow: `0 16px 48px rgba(0,0,0,0.25)`,
            width: "90%", maxWidth: 360,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "#EA433515", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Trash2 size={20} color="#EA4335" />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Remove Task?</div>
                <div style={{ fontSize: 11, color: C.muted }}>Permanently delete this task</div>
              </div>
            </div>
            <div style={{ background: C.surface, padding: 12, borderRadius: 10, marginBottom: 20, border: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{deleteConfirmTask.label}</div>
              <div style={{ fontSize: 11, color: C.muted }}>{deleteConfirmTask.time} · {deleteConfirmTask.dur}</div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setDeleteConfirmId(null)} style={{ flex: 1, padding: "11px", borderRadius: 10, border: `1px solid ${C.border}`, background: C.surface, color: C.text, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
              <button onClick={confirmDelete} style={{ flex: 1, padding: "11px", borderRadius: 10, border: "none", background: "#EA4335", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Delete</button>
            </div>
          </div>
        </div>
      )}


      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22, flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: C.text, margin: "0 0 4px" }}>My Schedule</h1>
          <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>Customise your daily tasks — they appear in your Today view</p>
        </div>
        <button onClick={openAdd} style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 18px", borderRadius: 10, border: "none", background: "#1A73E8", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(26,115,232,.25)" }}>
          <Plus size={15} /> Add Task
        </button>
      </div>

      {/* Switch to template banner */}
      <div style={{ background: C.blueBg, border: `1px solid ${C.blueBorder}`, borderRadius: 12, padding: "14px 18px", marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#1A73E8", marginBottom: 2 }}>⚡ Want to use AAB's Power Schedule instead?</div>
          <div style={{ fontSize: 12, color: C.sec }}>37 pre-built tasks from 5 AM to 11:30 PM — just click to tick off daily.</div>
        </div>
        <button onClick={useTemplate} style={{ padding: "8px 16px", borderRadius: 9, border: `1px solid #1A73E8`, background: "transparent", color: "#1A73E8", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>
          Use Template
        </button>
      </div>

      {/* Task list */}
      {tasks.length === 0 ? (
        <div style={{ background: C.card, border: `2px dashed ${C.border}`, borderRadius: 16, padding: "52px 24px", textAlign: "center" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>📋</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: C.text, marginBottom: 8 }}>No custom tasks yet</div>
          <div style={{ fontSize: 13, color: C.muted, marginBottom: 22 }}>Add your own tasks or switch to the template above to get started instantly.</div>
          <button onClick={openAdd} style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "10px 20px", borderRadius: 10, border: "none", background: "#1A73E8", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            <Plus size={14} /> Add Your First Task
          </button>
        </div>
      ) : (
        groups.map(g => {
          const gTasks = tasks.filter(t => t.group === g.id);
          if (!gTasks.length) return null;
          return (
            <div key={g.id} style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <TaskIcon name={g.icon} size={17} color={C.sec} />
                <span style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{g.label}</span>
                <span style={{ fontSize: 11, color: C.muted }}>({gTasks.length} tasks)</span>
              </div>
              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden" }}>
                {gTasks.map((t, i) => (
                  <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 16px", borderBottom: i < gTasks.length - 1 ? `1px solid ${C.border}` : "none" }}>
                    <div style={{ width: 36, height: 36, borderRadius: 9, background: (CATS[t.cat]?.color || "#1A73E8") + "18", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <TaskIcon name={t.icon} size={17} color={CATS[t.cat]?.color || "#1A73E8"} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: C.text, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{t.label}</div>
                      <div style={{ display: "flex", gap: 8, marginTop: 3, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 10, color: C.muted }}>🕐 {t.time}</span>
                        <span style={{ fontSize: 10, color: C.muted }}>⏱ {t.dur}</span>
                        <span style={{ fontSize: 10, fontWeight: 600, color: CATS[t.cat]?.color || C.muted }}>{t.cat}</span>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                      <button onClick={() => openEdit(t)} style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${C.border}`, background: C.hover, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.sec }}>
                        <Edit3 size={13} />
                      </button>
                      <button onClick={() => requestDelete(t.id)} style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid #EA433530`, background: "#EA433508", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#EA4335" }}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", backdropFilter: "blur(4px)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 18, padding: "26px 24px", width: "100%", maxWidth: 460, maxHeight: "90vh", overflowY: "auto", boxShadow: `0 20px 60px rgba(0,0,0,.25)` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
              <h3 style={{ fontSize: 17, fontWeight: 800, color: C.text, margin: 0 }}>{editing ? "Edit Task" : "Add New Task"}</h3>
              <button onClick={() => setShowModal(false)} style={{ width: 30, height: 30, borderRadius: 8, border: "none", background: C.hover, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: C.sec }}>
                <X size={15} />
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
              <div>
                <label style={labelStyle}>Time</label>
                <input value={fTime} onChange={e => setFTime(e.target.value)} placeholder="06:00 AM" style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Duration</label>
                <input value={fDur} onChange={e => setFDur(e.target.value)} placeholder="30m" style={inputStyle} />
              </div>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>Task Name *</label>
              <input value={fLabel} onChange={e => setFLabel(e.target.value)} placeholder="e.g. Morning Exercise" style={inputStyle} />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>Note / Motivation</label>
              <input value={fNote} onChange={e => setFNote(e.target.value)} placeholder="Why does this matter?" style={inputStyle} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
              <div>
                <label style={labelStyle}>Category</label>
                <select value={fCat} onChange={e => setFCat(e.target.value)} style={inputStyle}>
                  {TASK_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Group</label>
                <select value={fGroup} onChange={e => setFGroup(e.target.value)} style={inputStyle}>
                  {groups.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
                </select>
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={labelStyle}>Icon</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, background: C.surface, borderRadius: 10, padding: 10, border: `1px solid ${C.border}` }}>
                {TASK_ICONS_LIST.map(ic => (
                  <button key={ic} onClick={() => setFIcon(ic)}
                    style={{ width: 34, height: 34, borderRadius: 8, border: `1.5px solid ${fIcon === ic ? "#1A73E8" : C.border}`, background: fIcon === ic ? "#1A73E808" : "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <TaskIcon name={ic} size={16} color={fIcon === ic ? "#1A73E8" : C.muted} />
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setShowModal(false)} style={{ flex: 1, padding: "11px", borderRadius: 10, border: `1px solid ${C.border}`, background: "transparent", fontSize: 13, fontWeight: 600, color: C.text, cursor: "pointer" }}>Cancel</button>
              <button onClick={saveTask} disabled={!fLabel.trim()} style={{ flex: 2, padding: "11px", borderRadius: 10, border: "none", background: !fLabel.trim() ? C.hover : "#1A73E8", fontSize: 14, fontWeight: 700, color: !fLabel.trim() ? C.muted : "#fff", cursor: !fLabel.trim() ? "not-allowed" : "pointer" }}>
                {editing ? "Save Changes" : "Add Task"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// ROOT COMPONENT
// ═══════════════════════════════════════════════════════════════
const Index = () => {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const [appPhase, setAppPhase] = useState<"splash" | "landing" | "auth" | "onboarding" | "main">("splash");
  const [isNewSignup, setIsNewSignup] = useState(false);
  const [isDemo, setIsDemo] = useState(() => isDemoModeActive());
  const [currentUser, setCurrentUser] = useState<{ name: string; email: string } | null>(() => {
    return isDemoModeActive() ? { name: "Demo User", email: "demo@daywin.local" } : null;
  });
  const [view, setView] = useState("today");
  const [allData, setAllData] = useState<Record<string, Record<string, boolean>>>({});
  const [events, setEvents] = useState<Record<string, CalEvent[]>>({});

  const [loading, setLoading] = useState(true);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [selectedDate, setSelected] = useState(dateKey(today));
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => loadData("settings:darkMode", false));
  const [moneyEntries, setMoneyEntries] = useState<{ date: string; amount: number; note?: string }[]>(() => loadData("money:entries", []));
  const [customTasks, setCustomTasks] = useState<Task[]>(() => loadData<Task[]>("custom:tasks", []));
  const [onboardingData, setOnboardingData] = useState<OnboardingData | null>(() => loadData<OnboardingData | null>("onboarding:data", null));
  
  // Guard to prevent realtime updates from overwriting rapid local changes
  const localSyncGuard = useRef<Record<string, number>>({});

  const handleContinueDemo = useCallback(() => {
    setDemoModeActive(true);
    setIsDemo(true);
    setCurrentUser({ name: "Demo User", email: "demo@daywin.local" });
    const demoData = loadAllDayData();
    setAllData(demoData);
    setEvents(loadData<Record<string, CalEvent[]>>("events", {}));
    setMoneyEntries(loadData<{ date: string; amount: number; note?: string }[]>("money:entries", []));
    setCustomTasks(loadData<Task[]>("custom:tasks", []));
    setOnboardingData(loadData<OnboardingData | null>("onboarding:data", null));
    setIsAuthChecked(true);
    setLoading(false);
    setAppPhase("main");
  }, []);

  const handleExitDemo = useCallback(() => {
    setDemoModeActive(false);
    setIsDemo(false);
    setCurrentUser(null);
    const realData = loadAllDayData();
    setAllData(realData);
    setEvents(loadData<Record<string, CalEvent[]>>("events", {}));
    setMoneyEntries(loadData<{ date: string; amount: number; note?: string }[]>("money:entries", []));
    setCustomTasks(loadData<Task[]>("custom:tasks", []));
    setOnboardingData(loadData<OnboardingData | null>("onboarding:data", null));
    setAppPhase("auth");
  }, []);

  // Supabase auth listener — set up BEFORE getSession
  useEffect(() => {
    if (isDemoModeActive()) {
      setCurrentUser({ name: "Demo User", email: "demo@daywin.local" });
      const demoData = loadAllDayData();
      setAllData(demoData);
      const ev = loadData<Record<string, CalEvent[]>>("events", {});
      setEvents(ev);
      setIsAuthChecked(true);
      setLoading(false);
      return;
    }

    const sub = onAuthStateChange((user) => {
      if (user) {
        setDemoModeActive(false);
        setIsDemo(false);
        setCurrentUserId(user.id);
        setCurrentUser({ name: user.name, email: user.email });
        // Load data from cloud
        cloudLoadAll().then((cloudData) => {
          // Merge cloud data into local state
          const dayData: Record<string, Record<string, boolean>> = {};
          let cloudEvents: Record<string, CalEvent[]> = {};
          let cloudDarkMode: boolean | null = null;
          let cloudMoneyEntries: { date: string; amount: number; note?: string }[] | null = null;
          let cloudNotes: Note[] | null = null;
          
          Object.entries(cloudData).forEach(([key, value]) => {
            // Cache to localStorage
            try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value)); } catch {}
            
            if (key.startsWith("day:")) {
              dayData[key.replace("day:", "")] = value as Record<string, boolean>;
            } else if (key === "events") {
              cloudEvents = value as Record<string, CalEvent[]>;
            } else if (key === "settings:darkMode") {
              cloudDarkMode = value as boolean;
            } else if (key === "money:entries") {
              cloudMoneyEntries = value as { date: string; amount: number; note?: string }[];
            } else if (key === "notes:data") {
              cloudNotes = value as Note[];
            }
          });
          
          // Merge with local data (cloud takes priority)
          const localData = loadAllDayData();
          const mergedDayData = { ...localData, ...dayData };
          setAllData(mergedDayData);
          
          const localEvents = loadData<Record<string, CalEvent[]>>("events", {});
          setEvents(Object.keys(cloudEvents).length > 0 ? cloudEvents : localEvents);
          
          if (cloudDarkMode !== null) setDarkMode(cloudDarkMode);
          if (cloudMoneyEntries) setMoneyEntries(cloudMoneyEntries);
          
          // Upload any local-only data to cloud
          Object.entries(localData).forEach(([dateStr, val]) => {
            if (!dayData[dateStr]) {
              debouncedCloudSave("day:" + dateStr, val, 1000);
            }
          });
          if (Object.keys(cloudEvents).length === 0 && Object.keys(localEvents).length > 0) {
            debouncedCloudSave("events", localEvents, 1000);
          }
          
          setLoading(false);
        });
      } else {
        setCurrentUserId(null);
        setCurrentUser(null);
      }
    });

    // Check existing session
    getSession().then((session) => {
      setIsAuthChecked(true);
      if (session?.user) {
        // User exists, but let the listener handle state
      } else {
        // No session — load local data as fallback
        const data = loadAllDayData();
        setAllData(data);
        const ev = loadData<Record<string, CalEvent[]>>("events", {});
        setEvents(ev);
        setLoading(false);
      }
    }).catch(() => {
      setIsAuthChecked(true);
      const data = loadAllDayData();
      setAllData(data);
      setLoading(false);
    });

    // Subscribe to realtime changes for cross-device sync
    let unsubRealtime: (() => void) | null = null;
    const setupRealtime = () => {
      unsubRealtime = subscribeToChanges((key, value) => {
        // Update localStorage cache
        try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value)); } catch {}
        
        // Update React state based on the key
        if (key.startsWith("day:")) {
          const dateStr = key.replace("day:", "");
          // Only update if we haven't touched this date locally in the last 2.5 seconds
          const lastLocal = localSyncGuard.current[key] || 0;
          if (Date.now() - lastLocal > 2500) {
            setAllData(prev => ({ ...prev, [dateStr]: value as Record<string, boolean> }));
          }
        } else if (key === "events") {
          const lastLocal = localSyncGuard.current[key] || 0;
          if (Date.now() - lastLocal > 2500) {
            setEvents(value as Record<string, CalEvent[]>);
          }
        } else if (key === "settings:darkMode") {
          setDarkMode(value as boolean);
        } else if (key === "money:entries") {
          setMoneyEntries(value as { date: string; amount: number; note?: string }[]);
        }
      });
    };
    // Delay realtime setup slightly to ensure auth is ready
    const rtTimeout = setTimeout(setupRealtime, 2000);

    return () => {
      sub.unsubscribe();
      if (unsubRealtime) unsubRealtime();
      clearTimeout(rtTimeout);
    };
  }, []);

  useEffect(() => {
    if (darkMode) { document.documentElement.classList.add("dark"); }
    else { document.documentElement.classList.remove("dark"); }
    saveData("settings:darkMode", darkMode);
  }, [darkMode]);

  // ── Sync dynamic icon on load / data change ──
  useEffect(() => {
    if (allData[selectedDate]) {
      const isSunday = isSun(new Date(selectedDate + "T00:00:00"));
      const usingCustom = (onboardingData?.scheduleType === "custom") && customTasks.length > 0;
      const dayTasks = usingCustom ? customTasks : (isSunday ? SUNDAY_TASKS : TASKS);
      const { map, overall } = getCatPercentages(allData[selectedDate], dayTasks);
      updatePWAIcon(map, overall);
    }
  }, [allData, selectedDate, customTasks, onboardingData?.scheduleType]);

  const toggle = useCallback((id: string, dateStr: string) => {
    const prev = allData[dateStr] || {};
    const updated = { ...prev, [id]: !prev[id] };
    if (!updated[id]) delete updated[id];
    setAllData(p => ({ ...p, [dateStr]: updated }));
    const dbKey = "day:" + dateStr;
    localSyncGuard.current[dbKey] = Date.now();
    saveData(dbKey, updated);
    // ── Update PWA icon rings ──
    const isSunday = isSun(new Date(dateStr + "T00:00:00"));
    const usingCustom = (onboardingData?.scheduleType === "custom") && customTasks.length > 0;
    const dayTasks = usingCustom ? customTasks : (isSunday ? SUNDAY_TASKS : TASKS);
    const { map, overall } = getCatPercentages(updated, dayTasks);
    updatePWAIcon(map, overall);
  }, [allData, customTasks, onboardingData?.scheduleType]);

  const handleSetMoneyEntries = useCallback((newEntries: { date: string; amount: number; note?: string }[]) => {
    setMoneyEntries(newEntries);
    saveData("money:entries", newEntries);
  }, []);

  const handleLogout = async () => {
    if (isDemo) {
      handleExitDemo();
      return;
    }
    await signOut();
    setCurrentUser(null);
    setAppPhase("landing");
  };

  // ── Onboarding complete handler ──────────────────────────────
  const handleOnboardingComplete = (data: OnboardingData) => {
    setOnboardingData(data);
    saveData("onboarding:data", data);
    saveData("onboarding:complete", true);
    saveData("onboarding:schedule", data.scheduleType);
    setAppPhase("main");
  };

  // Splash
  if (appPhase === "splash" || !isAuthChecked) {
    return (
      <DarkCtx.Provider value={darkMode}>
        <SplashScreen onComplete={() => {
          if (isAuthChecked) {
            setAppPhase(currentUser ? "main" : "landing");
          }
        }} />
      </DarkCtx.Provider>
    );
  }

  // Reactive transition: if auth finishes while on splash or landing, move to main
  if (appPhase === "landing" && currentUser) {
    setAppPhase("main");
  }

  // Landing page
  if (appPhase === "landing") {
    return (
      <DarkCtx.Provider value={darkMode}>
        <LandingPage
          onGetStarted={() => { setIsNewSignup(true); setAppPhase("auth"); }}
          onLogin={() => { setIsNewSignup(false); setAppPhase("auth"); }}
          onDemo={handleContinueDemo}
        />
      </DarkCtx.Provider>
    );
  }

  // Auth screen
  if (appPhase === "auth" || (appPhase !== "splash" && !currentUser)) {
    return (
      <DarkCtx.Provider value={darkMode}>
        <AuthScreen
          onContinueDemo={handleContinueDemo}
          onLogin={(user) => {
            setDemoModeActive(false);
            setIsDemo(false);
            setCurrentUser(user);
            // New signup → show onboarding only if not completed before
            const alreadyOnboarded = loadData("onboarding:complete", false);
            if (isNewSignup && !alreadyOnboarded) {
              setAppPhase("onboarding");
            } else {
              setAppPhase("main");
            }
          }}
        />
      </DarkCtx.Provider>
    );
  }

  // Onboarding
  if (appPhase === "onboarding") {
    return (
      <DarkCtx.Provider value={darkMode}>
        <OnboardingScreen
          userName={currentUser?.name || ""}
          onComplete={handleOnboardingComplete}
        />
      </DarkCtx.Provider>
    );
  }

  if (loading) return (
    <div style={{ background: C.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 14 }}>
      <style>{"@keyframes spin{to{transform:rotate(360deg)}} .note-actions{opacity:0;transition:opacity .15s} [class*=note-card]:hover .note-actions{opacity:1}"}</style>
      <div style={{ width: 34, height: 34, border: `3px solid ${C.border}`, borderTop: "3px solid #1A73E8", borderRadius: "50%", animation: "spin .75s linear infinite" }} />
      <div style={{ fontSize: 13, color: C.muted }}>Loading DayWin...</div>
    </div>
  );

  const viewLabels: Record<string, string> = {
    today: "Today", dashboard: "Dashboard", money: "Money",
    notes: "Notes", calendar: "Calendar", timer: "Timer", goals: "Goals & Dreams",
    joblinks: "Job Links", roadmap: "Roadmap", profile: "Profile",
    settings: "Settings", "my-schedule": "My Schedule",
    "edit-profile": "Edit Profile", "edit-goal": "Income Goal", "help-center": "Help Center",
    "privacy-policy": "Privacy Policy", feedback: "Feedback", "about-app": "About App",
  };

  // Determine which tasks to show — custom or template
  const scheduleType = loadData<string>("onboarding:schedule", "template");
  const usingCustom  = scheduleType === "custom" && customTasks.length > 0;

  return (
    <DarkCtx.Provider value={darkMode}>
      <div style={{ display: "flex", height: "100vh", overflow: "hidden", fontFamily: "'Plus Jakarta Sans','DM Sans',sans-serif", background: C.bg, fontSize: 13 }}>
        {/* Desktop sidebar */}
        <div style={{ width: 240, background: C.surface, borderRight: `1px solid ${C.border}`, flexDirection: "column", flexShrink: 0, height: "100%" }}
          className="hidden md:!flex">
          <SidebarContent
            view={view}
            setView={setView}
            allData={allData}
            userName={currentUser?.name}
            selectedDate={selectedDate}
            isDemo={isDemo}
            onExitDemo={handleExitDemo}
          />
        </div>

        {/* Mobile sidebar overlay (Hamburger Menu) */}
        {sidebarOpen && (
          <div style={{ position: "fixed", inset: 0, zIndex: 50 }}>
            <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,.45)", backdropFilter: "blur(2px)" }} onClick={() => setSidebarOpen(false)} />
            <div style={{
              position: "absolute", left: 0, top: 0, bottom: 0, width: 285, maxWidth: "85vw",
              background: C.surface, boxShadow: "4px 0 20px rgba(0,0,0,.15)", zIndex: 51,
              animation: "slideIn .2s ease-out",
            }}>
              <MobileDrawerMenu
                view={view}
                setView={(v) => { setView(v); setSidebarOpen(false); }}
                onClose={() => setSidebarOpen(false)}
                userName={currentUser?.name}
                isDemo={isDemo}
                onLogout={handleLogout}
              />
            </div>
          </div>
        )}

        {/* Notification Modal */}
        {notificationsOpen && (
          <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
            <div
              style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)" }}
              onClick={() => setNotificationsOpen(false)}
            />
            <div
              style={{
                position: "relative", zIndex: 61, width: "100%", maxWidth: 360,
                background: C.card, borderRadius: 18, border: `1px solid ${C.border}`,
                boxShadow: `0 12px 36px ${C.shadow}`, padding: 22,
                animation: "fadeIn .15s ease-out",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: C.blueBg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Bell size={16} color="#1A73E8" />
                  </div>
                  <span style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Notifications</span>
                </div>
                <button
                  type="button"
                  aria-label="Close notifications"
                  onClick={() => setNotificationsOpen(false)}
                  style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${C.border}`, background: C.surface, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
                >
                  <X size={15} color={C.sec} />
                </button>
              </div>
              <div style={{ textAlign: "center", padding: "18px 8px 12px" }}>
                <div style={{ width: 50, height: 50, borderRadius: "50%", background: C.blueBg, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
                  <CheckCircle size={26} color="#1A73E8" />
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 4 }}>You&apos;re all caught up!</div>
                <div style={{ fontSize: 12, color: C.sec, lineHeight: 1.5, marginBottom: 16 }}>
                  No new notifications right now. Keep up the daily discipline and build momentum.
                </div>
                <button
                  type="button"
                  onClick={() => { setView("settings"); setNotificationsOpen(false); }}
                  style={{
                    padding: "8px 16px", borderRadius: 10, fontSize: 12, fontWeight: 600,
                    background: C.surface, border: `1px solid ${C.border}`, color: C.text, cursor: "pointer",
                  }}
                >
                  Notification Preferences
                </button>
              </div>
            </div>
          </div>
        )}

        <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", position: "relative" }}>
          {/* Mobile header: [App icon] [User name / Wednesday Power]                 [Today] [Bell] [Menu] */}
          <div className="flex md:!hidden" style={{
            alignItems: "center", justifyContent: "space-between", gap: 8,
            padding: "10px 14px", borderBottom: `1px solid ${C.border}`,
            background: C.bg, position: "sticky", top: 0, zIndex: 40,
          }}>
            {/* Left side: App icon + User Name + Subtitle (Wednesday Power) */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: "1 1 auto" }}>
              <ColorIcon size={34} />
              <div style={{ display: "flex", flexDirection: "column", minWidth: 0, overflow: "hidden" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {currentUser?.name || (isDemo ? "Demo User" : "DayWin User")}
                  </span>
                  {isDemo && (
                    <span style={{
                      fontSize: 9, fontWeight: 700, padding: "1px 5px", borderRadius: 6,
                      background: "#FEF3C7", color: "#B45309", border: "1px solid #FCD34D", flexShrink: 0,
                    }}>
                      Demo
                    </span>
                  )}
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, color: C.sec, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  Wednesday Power
                </span>
              </div>
            </div>

            {/* Right side in exact order: 1. Current Page Title, 2. Notification Bell, 3. Hamburger Menu */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0, marginLeft: "auto" }}>
              <span style={{ fontSize: 14, fontWeight: 800, color: C.text, whiteSpace: "nowrap" }}>
                {viewLabels[view] || "Today"}
              </span>
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotificationsOpen(true)}
                style={{
                  width: 36, height: 36, borderRadius: 10, border: `1.5px solid ${C.border}`,
                  background: C.card, display: "flex", alignItems: "center", justifyContent: "center",
                  cursor: "pointer", transition: "background .15s", outline: "none",
                }}
              >
                <Bell size={18} color={C.sec} />
              </button>
              <button
                type="button"
                aria-label="Navigation menu"
                onClick={() => setSidebarOpen(true)}
                style={{
                  width: 36, height: 36, borderRadius: 10, border: `1.5px solid ${C.border}`,
                  background: C.card, display: "flex", alignItems: "center", justifyContent: "center",
                  cursor: "pointer", transition: "background .15s", outline: "none",
                }}
              >
                <Menu size={20} color={C.sec} strokeWidth={2.2} />
              </button>
            </div>
          </div>

          {/* Views container with bottom margin on mobile to respect bottom navigation */}
          <div className="mb-[72px] md:mb-0" style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column", background: C.bg }}>
            {view === "today" && <TodayView allData={allData} selectedDate={selectedDate} setSelectedDate={setSelected} toggle={toggle} customTasks={usingCustom ? customTasks : undefined} />}
            {view === "dashboard" && <DashboardView allData={allData} selectedDate={selectedDate} />}
            {view === "money" && <MoneyView entries={moneyEntries} setEntries={handleSetMoneyEntries} goalAmount={onboardingData?.goalAmount} goalDate={onboardingData?.goalDate} />}
            {view === "notes" && <NotesView />}
            {view === "calendar" && <CalendarView allData={allData} setSelectedDate={setSelected} setView={setView} events={events} setEvents={setEvents} />}
            {view === "timer" && <TimerView allData={allData} />}
            {view === "goals" && <GoalsView />}
            {view === "joblinks" && <JobLinksView />}
            {view === "roadmap" && <RoadmapView />}
            {view === "profile" && <ProfileView allData={allData} />}
            {view === "settings" && <SettingsView darkMode={darkMode} setDarkMode={setDarkMode} setView={setView} onLogout={handleLogout} isDemo={isDemo} />}
            {view === "my-schedule" && <MyScheduleView onSave={(tasks) => { setCustomTasks(tasks); saveData("custom:tasks", tasks); }} />}
            {view === "edit-profile" && <EditProfileView setView={setView} />}
            {view === "edit-goal" && <EditGoalView setView={setView} onGoalUpdate={() => setOnboardingData(loadData<OnboardingData | null>("onboarding:data", null))} />}
            {view === "help-center" && <HelpCenterView setView={setView} />}
            {view === "privacy-policy" && <PrivacyPolicyView setView={setView} />}
            {view === "feedback" && <FeedbackView setView={setView} />}
            {view === "about-app" && <AboutAppView setView={setView} />}
          </div>

          {/* Mobile Bottom Navigation & Circular Plus Button */}
          <div
            className="flex md:!hidden"
            style={{
              position: "fixed",
              bottom: 0,
              left: 0,
              right: 0,
              zIndex: 40,
              padding: "8px 12px calc(8px + env(safe-area-inset-bottom, 0px))",
              pointerEvents: "none",
              alignItems: "center",
            }}
          >
            {/* Bottom Nav Container */}
            <div
              role="navigation"
              aria-label="Mobile navigation"
              style={{
                flex: 1,
                height: 58,
                background: C.card,
                borderRadius: 24,
                border: `1px solid ${C.border}`,
                boxShadow: `0 4px 18px ${C.shadow}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-around",
                padding: "0 4px",
                pointerEvents: "auto",
              }}
            >
              {[
                { id: "today", label: "Today", icon: ClipboardList },
                { id: "dashboard", label: "Dashboard", icon: BarChart3 },
                { id: "money", label: "Money", icon: Wallet },
                { id: "profile", label: "Profile", icon: User },
              ].map((item) => {
                const isActive = view === item.id;
                const NavIcon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={item.label}
                    onClick={() => setView(item.id)}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 3,
                      background: isActive ? C.blueBg : "transparent",
                      border: "none",
                      borderRadius: 16,
                      padding: "6px 12px",
                      cursor: "pointer",
                      color: isActive ? "#1A73E8" : C.sec,
                      transition: "all .15s ease",
                      outline: "none",
                      minWidth: 54,
                    }}
                  >
                    <NavIcon size={19} strokeWidth={isActive ? 2.4 : 1.8} />
                    <span style={{ fontSize: 10, fontWeight: isActive ? 700 : 500, lineHeight: 1 }}>
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Circular Plus Button & Menu */}
            <div style={{ position: "relative", marginLeft: 10, flexShrink: 0, pointerEvents: "auto" }}>
              {plusMenuOpen && (
                <>
                  <div
                    style={{ position: "fixed", inset: 0, zIndex: 45 }}
                    onClick={() => setPlusMenuOpen(false)}
                  />
                  <div
                    style={{
                      position: "absolute",
                      bottom: 66,
                      right: 0,
                      width: 175,
                      background: C.card,
                      borderRadius: 16,
                      border: `1px solid ${C.border}`,
                      boxShadow: `0 10px 30px ${C.shadow}`,
                      padding: 6,
                      zIndex: 46,
                      animation: "fadeIn .15s ease-out",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => { setView("my-schedule"); setPlusMenuOpen(false); }}
                      style={{
                        width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 12px",
                        borderRadius: 10, cursor: "pointer", border: "none",
                        color: view === "my-schedule" ? "#1A73E8" : C.text,
                        fontWeight: 600, fontSize: 13,
                        background: view === "my-schedule" ? C.blueBg : "transparent",
                        textAlign: "left",
                      }}
                    >
                      <ListChecks size={16} color={view === "my-schedule" ? "#1A73E8" : C.sec} />
                      <span>My Schedule</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setView("goals"); setPlusMenuOpen(false); }}
                      style={{
                        width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 12px",
                        borderRadius: 10, cursor: "pointer", border: "none",
                        color: view === "goals" ? "#1A73E8" : C.text,
                        fontWeight: 600, fontSize: 13,
                        background: view === "goals" ? C.blueBg : "transparent",
                        textAlign: "left",
                      }}
                    >
                      <Rocket size={16} color={view === "goals" ? "#1A73E8" : C.sec} />
                      <span>Goals &amp; Dreams</span>
                    </button>
                  </div>
                </>
              )}

              <button
                type="button"
                aria-label="Add or manage"
                onClick={() => setPlusMenuOpen(!plusMenuOpen)}
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: "50%",
                  background: "#1A73E8",
                  border: "none",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(26, 115, 232, 0.4)",
                  transition: "transform .15s ease",
                  transform: plusMenuOpen ? "rotate(45deg)" : "none",
                  outline: "none",
                }}
              >
                <Plus size={24} strokeWidth={2.4} color="#FFFFFF" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </DarkCtx.Provider>
  );
};

export default Index;
