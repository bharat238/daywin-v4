// ═══════════════════════════════════════════════════════════════
// BHARAT'S MASTER TASK LIST — MON to SAT (5:00 AM → 11:30 PM)
// ═══════════════════════════════════════════════════════════════

export interface Task {
  id: string;
  time: string;
  label: string;
  cat: string;
  icon: string; // Lucide icon name
  dur: string;
  group: string;
  note: string;
}

export const TASKS: Task[] = [
  // ── MORNING ─────────────────────────────────────────────────
  { id:"t01", time:"05:00 AM", label:"Wake Up + Splash Cold Water on Face", cat:"Health", icon:"sunrise", dur:"10m", group:"morning", note:"Jump out immediately. Cold water kills laziness instantly. No snooze = winner mindset." },
  { id:"t02", time:"05:10 AM", label:"Morning Prayer — Set Your Intention", cat:"Spiritual", icon:"heart", dur:"15m", group:"morning", note:"Sit quietly. Set your intention. Ask for focus, discipline and clarity for the day." },
  { id:"t03", time:"05:25 AM", label:"Exercise + Workout + Yoga", cat:"Health", icon:"dumbbell", dur:"40m", group:"morning", note:"Push-ups, squats, yoga, stretching. Sweat is the price of success. Build your body like you build apps." },
  { id:"w01", time:"05:30 AM", label:"Drink Water — Glass 1", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"Hydrate immediately after waking. Your body is dehydrated from sleep." },
  { id:"t04", time:"06:05 AM", label:"Book Reading — 20+ Pages Minimum", cat:"Learning", icon:"book-open", dur:"25m", group:"morning", note:"Growth mindset books, startup biographies, coding fundamentals. Knowledge compounds daily." },
  { id:"w02", time:"06:00 AM", label:"Drink Water — Glass 2", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"After exercise — your body needs water NOW." },
  { id:"t05", time:"06:30 AM", label:"App Planning — Bus Mitra + Features", cat:"Startup", icon:"bus", dur:"10m", group:"morning", note:"Write exactly 3 features to build today. Prioritize: what moves the needle most? Ship > Perfect." },
  { id:"w03", time:"06:30 AM", label:"Drink Water — Glass 3", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"Mid-morning hydration. Stay sharp." },
  { id:"t06", time:"06:40 AM", label:"Brush + Freshen Up + Get Ready", cat:"Personal", icon:"sparkles", dur:"30m", group:"morning", note:"Morning hygiene routine. Move fast. No time wasting." },
  { id:"t07", time:"07:10 AM", label:"Breakfast — Eat Full Healthy Meal", cat:"Personal", icon:"utensils-crossed", dur:"20m", group:"morning", note:"Fuel your brain. No skipping. No junk. Eat like an athlete — you're building an empire." },
  { id:"w04", time:"07:00 AM", label:"Drink Water — Glass 4", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"Before breakfast — hydrate your stomach first." },
  { id:"t08", time:"07:30 AM", label:"Morning Pooja + ATM Prayer", cat:"Spiritual", icon:"flame", dur:"20m", group:"morning", note:"Light the lamp. Offer gratitude. Set your mind right. Spirituality fuels discipline." },
  { id:"t09", time:"07:50 AM", label:"Job Applications + LinkedIn Activity", cat:"Career", icon:"briefcase", dur:"30m", group:"morning", note:"Apply to 5+ remote jobs daily. Post 1 valuable tip on LinkedIn. Consistency = opportunities." },
  { id:"w05", time:"07:30 AM", label:"Drink Water — Glass 5", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"Stay hydrated through the morning." },
  { id:"t10", time:"08:20 AM", label:"Get Ready for College — Full Prep", cat:"Personal", icon:"graduation-cap", dur:"30m", group:"morning", note:"Uniform, bag, notes, water bottle, laptop. Leave on time — punctuality is discipline." },
  { id:"w06", time:"08:00 AM", label:"Drink Water — Glass 6", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"Before leaving home. Hydrate for travel + college." },

  // ── COLLEGE ──────────────────────────────────────────────────
  { id:"t11", time:"09:30 AM", label:"College Starts — Attend All Lectures", cat:"Education", icon:"graduation-cap", dur:"3.5hr", group:"college", note:"Sit front row. Take notes. Ask questions. Be present. Build your knowledge foundation." },
  { id:"w07", time:"10:00 AM", label:"Drink Water — Glass 7", cat:"Water", icon:"droplets", dur:"2m", group:"college", note:"Mid-college water break. Keep your bottle handy." },
  { id:"w08", time:"11:00 AM", label:"Drink Water — Glass 8", cat:"Water", icon:"droplets", dur:"2m", group:"college", note:"Stay hydrated through lectures." },
  { id:"w09", time:"12:00 PM", label:"Drink Water — Glass 9", cat:"Water", icon:"droplets", dur:"2m", group:"college", note:"Lunchtime hydration." },
  { id:"t12", time:"01:00 PM", label:"College Ends — Head Home", cat:"Education", icon:"check-circle", dur:"—", group:"college", note:"College done. Use travel time: listen to startup podcasts or plan your evening coding session." },

  // ── AFTERNOON ────────────────────────────────────────────────
  { id:"t13", time:"02:30 PM", label:"Arrive Home + Lunch + Quick Rest", cat:"Personal", icon:"utensils-crossed", dur:"15m", group:"afternoon", note:"Eat properly. Breathe. Prepare your mind for deep work. No heavy food — stay light." },
  { id:"w10", time:"02:30 PM", label:"Drink Water — Glass 10", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Post-lunch hydration. Fuel for afternoon work." },
  { id:"t14", time:"02:45 PM", label:"Work Session 1 — App Building", cat:"Startup", icon:"code", dur:"45m", group:"afternoon", note:"Deep focus: Build Bus Mitra features. Route map UI / Booking screen / Backend logic. Ship daily." },
  { id:"w11", time:"03:00 PM", label:"Drink Water — Glass 11", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Mid-session hydration." },
  { id:"t15", time:"03:30 PM", label:"Learning + Skill Building", cat:"Learning", icon:"book-open", dur:"30m", group:"afternoon", note:"React Native, TypeScript, UI/UX design patterns. Learn what you need to build what you want." },
  { id:"w12", time:"03:30 PM", label:"Drink Water — Glass 12", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Afternoon water." },
  { id:"t16", time:"04:00 PM", label:"Job Hunting + Applications", cat:"Career", icon:"search", dur:"30m", group:"afternoon", note:"Apply 5 more jobs: Internshala/LinkedIn/Wellfound/Naukri. Follow up on previous applications." },
  { id:"w13", time:"04:00 PM", label:"Drink Water — Glass 13", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Keep drinking water." },
  { id:"t17", time:"04:30 PM", label:"Home Cleaning + Chores + Family Help", cat:"Personal", icon:"home", dur:"45m", group:"afternoon", note:"Clean your room. Help family. Clean desk = clean mind for night coding session." },
  { id:"w14", time:"04:30 PM", label:"Drink Water — Glass 14", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Stay consistent with water." },
  { id:"t18", time:"05:15 PM", label:"Bath + Freshen Up — Evening Reset", cat:"Personal", icon:"droplets", dur:"15m", group:"afternoon", note:"Full reset. Wash off the day. Recharge your energy for night deep work." },
  { id:"w15", time:"05:00 PM", label:"Drink Water — Glass 15", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Pre-prayer hydration." },
  { id:"t19", time:"05:30 PM", label:"Evening Prayer + Pooja", cat:"Spiritual", icon:"heart", dur:"45m", group:"afternoon", note:"Evening prayer. Be grateful for the day. Recharge your spirit for the final push." },
  { id:"t20", time:"06:15 PM", label:"Evening Snacks — Light Food Only", cat:"Personal", icon:"apple", dur:"15m", group:"afternoon", note:"Light snack only. Heavy food destroys your coding focus. Fruits, nuts, light chai." },
  { id:"w16", time:"06:00 PM", label:"Drink Water — Glass 16", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Evening hydration." },

  // ── EVENING DEEP WORK ────────────────────────────────────────
  { id:"t21", time:"06:30 PM", label:"Work Session 2 — Vibe Coding", cat:"Startup", icon:"zap", dur:"90m", group:"night", note:"Deep build: Bus Mitra OR Styling App. Headphones on. Phone silent. Flow state = money state." },
  { id:"w17", time:"07:00 PM", label:"Drink Water — Glass 17", cat:"Water", icon:"droplets", dur:"2m", group:"night", note:"Mid-coding session water." },
  { id:"w18", time:"07:30 PM", label:"Drink Water — Glass 18", cat:"Water", icon:"droplets", dur:"2m", group:"night", note:"Keep hydrated during deep work." },
  { id:"t22", time:"08:00 PM", label:"Rest Break — Stand, Stretch, Eyes Off", cat:"Health", icon:"eye-off", dur:"10m", group:"night", note:"Non-negotiable rest. Walk around. Look at something far away. Reset your eyes and mind." },
  { id:"t23", time:"08:10 PM", label:"Work Session 3 — Prompt Engineering", cat:"Startup", icon:"bot", dur:"80m", group:"night", note:"Final sprint: Fix bugs, polish UI, build prompt packs, test AI flows. Ship something tonight!" },
  { id:"w19", time:"08:30 PM", label:"Drink Water — Glass 19", cat:"Water", icon:"droplets", dur:"2m", group:"night", note:"Late evening hydration." },
  { id:"w20", time:"09:00 PM", label:"Drink Water — Glass 20", cat:"Water", icon:"droplets", dur:"2m", group:"night", note:"Almost done with daily water goal!" },
  { id:"t24", time:"09:30 PM", label:"Dinner — Eat with Family (No Phone)", cat:"Personal", icon:"utensils-crossed", dur:"30m", group:"night", note:"Be present with family. No laptop. No phone. Just eat, connect, and be grateful." },
  { id:"t25", time:"10:00 PM", label:"Daily Review — Tick Todos + Plan Tomorrow", cat:"Learning", icon:"clipboard-list", dur:"30m", group:"night", note:"Mark every done task. Write tomorrow's top 3 priorities. Reflect on what went well and what didn't." },
  { id:"t26", time:"10:30 PM", label:"Music + Social Media Wind Down", cat:"Mental", icon:"music", dur:"60m", group:"night", note:"Instagram, WhatsApp, YouTube. MAX 60 mins. Set a timer. No scrolling past 11:30. Discipline!" },
  { id:"t27", time:"11:30 PM", label:"Shut Down — Laptop + Phone + Books OFF", cat:"Personal", icon:"power", dur:"5m", group:"night", note:"Close everything. No screens. This is non-negotiable discipline. Tomorrow starts at 5 AM." },
  { id:"t28", time:"11:30 PM", label:"Sleep — 5.5 hrs until 5:00 AM", cat:"Health", icon:"moon", dur:"5.5hr", group:"night", note:"Quality sleep = quality code tomorrow. Protect your sleep like a startup meeting. You earn money while resting." },
];

export const WATER_IDS = TASKS.filter(t => t.cat === "Water").map(t => t.id);

export const GROUPS: { id: string; label: string; icon: string }[] = [
  { id: "morning", label: "Morning", icon: "sunrise" },
  { id: "college", label: "College", icon: "graduation-cap" },
  { id: "afternoon", label: "Afternoon Build", icon: "hammer" },
  { id: "night", label: "Night Build", icon: "moon" },
];

export const CATS: Record<string, { color: string; light: string }> = {
  Health:    { color:"#0F9D58", light:"#E6F4EA" },
  Startup:   { color:"#1A73E8", light:"#E8F0FE" },
  Career:    { color:"#9334E6", light:"#F3E8FD" },
  Education: { color:"#F9AB00", light:"#FEF7E0" },
  Learning:  { color:"#E8710A", light:"#FDE9D9" },
  Personal:  { color:"#5F6368", light:"#F1F3F4" },
  Spiritual: { color:"#EA4335", light:"#FEE2E2" },
  Mental:    { color:"#0097A7", light:"#E0F7FA" },
  Water:     { color:"#00ACC1", light:"#E0F7FA" },
};

export const NON_WATER_TASKS = TASKS.filter(t => t.cat !== "Water");

// ═══════════════════════════════════════════════════════════════
// SUNDAY / HOLIDAY TASKS
// ═══════════════════════════════════════════════════════════════
export const SUNDAY_TASKS: Task[] = [
  { id:"s01", time:"06:30 AM", label:"Wake Up + Splash Cold Water on Face", cat:"Health", icon:"sunrise", dur:"10m", group:"morning", note:"Sunday start — a bit later but still disciplined. Cold water, full energy." },
  { id:"sw01", time:"06:30 AM", label:"Drink Water — Glass 1", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"Hydrate immediately after waking. Your body needs water after sleep." },
  { id:"s02", time:"06:40 AM", label:"Morning Prayer — Set Your Intention", cat:"Spiritual", icon:"heart", dur:"10m", group:"morning", note:"Quiet prayer. Gratitude for the rest day. Set intention to build and grow." },
  { id:"s03", time:"06:50 AM", label:"Exercise + Yoga Session", cat:"Health", icon:"dumbbell", dur:"40m", group:"morning", note:"Full body workout. Yoga stretches. No excuses even on Sunday — winners train daily." },
  { id:"sw02", time:"07:00 AM", label:"Drink Water — Glass 2", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"After exercise — rehydrate NOW." },
  { id:"s04", time:"07:30 AM", label:"To-Do List Planning for the Day", cat:"Learning", icon:"clipboard-list", dur:"15m", group:"morning", note:"Write your top priorities for today. Sunday = bonus build time. Plan wisely." },
  { id:"sw03", time:"07:30 AM", label:"Drink Water — Glass 3", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"Mid-morning hydration." },
  { id:"s05", time:"07:45 AM", label:"Book Reading — Deep Focus Session", cat:"Learning", icon:"book-open", dur:"75m", group:"morning", note:"Extended reading time. Sunday is for deep learning. Read 30+ pages minimum." },
  { id:"sw04", time:"08:00 AM", label:"Drink Water — Glass 4", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"Stay hydrated while reading." },
  { id:"s06", time:"08:30 AM", label:"Brush + Freshen Up + Get Ready", cat:"Personal", icon:"sparkles", dur:"30m", group:"morning", note:"Morning hygiene. Move with purpose even on rest days." },
  { id:"s07", time:"09:00 AM", label:"Breakfast — Full Healthy Meal", cat:"Personal", icon:"utensils-crossed", dur:"30m", group:"morning", note:"Fuel up properly. Sunday meals should be nutritious and satisfying." },
  { id:"sw05", time:"09:00 AM", label:"Drink Water — Glass 5", cat:"Water", icon:"droplets", dur:"2m", group:"morning", note:"Before breakfast — hydrate your stomach." },
  { id:"s08", time:"09:30 AM", label:"Quick Rest + Mental Reset", cat:"Health", icon:"eye-off", dur:"15m", group:"morning", note:"Brief rest. Close your eyes. Prepare your mind for deep work sessions." },
  { id:"s09", time:"09:45 AM", label:"Session 1 — App Building & Startup Work", cat:"Startup", icon:"code", dur:"75m", group:"college", note:"Deep coding: Build features, fix bugs, design UI. Bus Mitra / Style Sync / 5XN. Ship something!" },
  { id:"sw06", time:"10:00 AM", label:"Drink Water — Glass 6", cat:"Water", icon:"droplets", dur:"2m", group:"college", note:"Mid-session hydration." },
  { id:"s10", time:"11:00 AM", label:"Short Break — Stretch & Rest Eyes", cat:"Health", icon:"eye-off", dur:"15m", group:"college", note:"Stand up, walk around, look at nature. Non-negotiable eye rest." },
  { id:"sw07", time:"11:00 AM", label:"Drink Water — Glass 7", cat:"Water", icon:"droplets", dur:"2m", group:"college", note:"Break time = water time." },
  { id:"s11", time:"11:15 AM", label:"Session 2 — App Building Continued", cat:"Startup", icon:"code", dur:"165m", group:"college", note:"Extended build session. Headphones on. Phone silent. This is where real progress happens." },
  { id:"sw08", time:"12:00 PM", label:"Drink Water — Glass 8", cat:"Water", icon:"droplets", dur:"2m", group:"college", note:"Noon hydration. Keep going." },
  { id:"sw09", time:"01:00 PM", label:"Drink Water — Glass 9", cat:"Water", icon:"droplets", dur:"2m", group:"college", note:"Afternoon approaching — stay hydrated." },
  { id:"s12", time:"02:00 PM", label:"End Work + Close Setups", cat:"Personal", icon:"power", dur:"10m", group:"afternoon", note:"Save all work. Push commits. Close tabs. Clear your desk." },
  { id:"s13", time:"02:10 PM", label:"Lunch Time — Eat with Family", cat:"Personal", icon:"utensils-crossed", dur:"35m", group:"afternoon", note:"Proper lunch. Be present with family. No screens during meals." },
  { id:"sw10", time:"02:30 PM", label:"Drink Water — Glass 10", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Post-lunch hydration." },
  { id:"s14", time:"02:45 PM", label:"Rest + Social Media Time", cat:"Mental", icon:"music", dur:"15m", group:"afternoon", note:"Quick scroll. Max 15 minutes. Then back to building." },
  { id:"s15", time:"03:00 PM", label:"Session 3 — Startup Development", cat:"Startup", icon:"rocket", dur:"105m", group:"afternoon", note:"Another deep work block. Build, test, iterate. Every Sunday session = faster launch." },
  { id:"sw11", time:"03:00 PM", label:"Drink Water — Glass 11", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Mid-afternoon water." },
  { id:"sw12", time:"03:30 PM", label:"Drink Water — Glass 12", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Keep the hydration going." },
  { id:"sw13", time:"04:00 PM", label:"Drink Water — Glass 13", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Afternoon water break." },
  { id:"s16", time:"04:45 PM", label:"Home Cleaning + Chores", cat:"Personal", icon:"home", dur:"15m", group:"afternoon", note:"Clean your workspace. Help family. Clean environment = productive mind." },
  { id:"sw14", time:"04:30 PM", label:"Drink Water — Glass 14", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Stay consistent." },
  { id:"s17", time:"05:00 PM", label:"Bath + Freshen Up — Evening Reset", cat:"Personal", icon:"droplets", dur:"30m", group:"afternoon", note:"Full refresh. Wash off the work. Recharge energy for evening sessions." },
  { id:"sw15", time:"05:00 PM", label:"Drink Water — Glass 15", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Pre-prayer hydration." },
  { id:"s18", time:"05:30 PM", label:"Evening Prayer + Pooja", cat:"Spiritual", icon:"flame", dur:"30m", group:"afternoon", note:"Evening devotion. Be grateful for the productive Sunday." },
  { id:"s19", time:"06:00 PM", label:"Evening Snack + Rest", cat:"Personal", icon:"apple", dur:"15m", group:"afternoon", note:"Light snack. Fruits, nuts, chai. No heavy food before coding." },
  { id:"sw16", time:"06:00 PM", label:"Drink Water — Glass 16", cat:"Water", icon:"droplets", dur:"2m", group:"afternoon", note:"Evening hydration." },
  { id:"s20", time:"06:15 PM", label:"Nature Walk + Digital Detox", cat:"Health", icon:"tree-pine", dur:"15m", group:"afternoon", note:"Go outside. See the sky, trees, nature. Rest your eyes from screens. Just 15 minutes of peace." },
  { id:"s21", time:"06:30 PM", label:"Session 4 — Web/App Building & Coding", cat:"Startup", icon:"zap", dur:"90m", group:"night", note:"Evening build sprint. Websites, startup ideas, engineering core. Flow state time." },
  { id:"sw17", time:"07:00 PM", label:"Drink Water — Glass 17", cat:"Water", icon:"droplets", dur:"2m", group:"night", note:"Mid-coding session water." },
  { id:"sw18", time:"07:30 PM", label:"Drink Water — Glass 18", cat:"Water", icon:"droplets", dur:"2m", group:"night", note:"Keep hydrated during deep work." },
  { id:"s22", time:"08:00 PM", label:"Session 5 — Vibe Coding Final Sprint", cat:"Startup", icon:"bot", dur:"90m", group:"night", note:"Last deep work session. Polish, ship, deploy. End the day with shipped work." },
  { id:"sw19", time:"08:30 PM", label:"Drink Water — Glass 19", cat:"Water", icon:"droplets", dur:"2m", group:"night", note:"Late evening hydration." },
  { id:"sw20", time:"09:00 PM", label:"Drink Water — Glass 20", cat:"Water", icon:"droplets", dur:"2m", group:"night", note:"Almost done with daily water goal!" },
  { id:"s23", time:"09:30 PM", label:"Dinner — Eat with Family (No Phone)", cat:"Personal", icon:"utensils-crossed", dur:"30m", group:"night", note:"Family time. No screens. Enjoy the meal. Recharge for the week ahead." },
  { id:"s24", time:"10:00 PM", label:"Daily Review — Tick Todos + Plan Tomorrow", cat:"Learning", icon:"clipboard-list", dur:"30m", group:"night", note:"Open the app. Tick every completed task. Write Monday's top 3 priorities." },
  { id:"s25", time:"10:30 PM", label:"Music + Social Media Wind Down", cat:"Mental", icon:"music", dur:"30m", group:"night", note:"Relax with music. Quick social media. Max 30 mins. Discipline!" },
  { id:"s26", time:"11:00 PM", label:"Shutdown — Review Results of the Day", cat:"Personal", icon:"trophy", dur:"30m", group:"night", note:"See your completion score. How much did you grow today? Celebrate small wins." },
  { id:"s27", time:"11:30 PM", label:"Sleep — 7 hrs until 6:30 AM", cat:"Health", icon:"moon", dur:"7hr", group:"night", note:"Longer sleep on Sunday. Recovery is key. You earned this rest, champion." },
];

export const SUNDAY_NON_WATER = SUNDAY_TASKS.filter(t => t.cat !== "Water");
export const SUNDAY_WATER_IDS = SUNDAY_TASKS.filter(t => t.cat === "Water").map(t => t.id);
export const SUNDAY_GROUPS: { id: string; label: string; icon: string }[] = [
  { id: "morning", label: "Morning", icon: "sunrise" },
  { id: "college", label: "Deep Work", icon: "code" },
  { id: "afternoon", label: "Afternoon", icon: "hammer" },
  { id: "night", label: "Evening", icon: "moon" },
];

export function sundayCompletionPct(done: Record<string, boolean>): number {
  return SUNDAY_NON_WATER.length ? Math.round(SUNDAY_NON_WATER.filter(t => done[t.id]).length / SUNDAY_NON_WATER.length * 100) : 0;
}
export function sundayWaterCount(done: Record<string, boolean>): number {
  return SUNDAY_WATER_IDS.filter(id => done[id]).length;
}

export const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export const DAYS_SHORT = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
export const START = new Date(2026, 2, 7);
export const END = new Date(2026, 11, 31);

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
export function isSun(d: Date): boolean { return d.getDay() === 0; }
export function completionPct(done: Record<string, boolean>): number {
  const nt = NON_WATER_TASKS;
  return nt.length ? Math.round(nt.filter(t => done[t.id]).length / nt.length * 100) : 0;
}
export function waterCount(done: Record<string, boolean>): number {
  return WATER_IDS.filter(id => done[id]).length;
}
