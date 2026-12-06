import rawData from '../data.json';
import { toast } from './toast';
import { showReminderCard, setPendingCheck } from './notifcard';
import { appIconSvg } from './appicon';
import { CHARS } from './characters';

export const DATA: any = rawData;
export function charFor(k: string): string { return CHARS.length ? CHARS[dayOfYear(k) % CHARS.length] : ''; }
export function val(id: string) { const e = document.getElementById(id) as HTMLInputElement | null; return e ? e.value.trim() : ''; }
export function dayOfYear(k: string) { const d = parse(k); return Math.floor((+d - +new Date(d.getFullYear(), 0, 0)) / 864e5); }
export function catPctFor(k: string) { const ts = tasksFor(k), n: any = {}, d: any = {}; ts.forEach((t: any) => { if (t.cat === 'Water') return; n[t.cat] = (n[t.cat] || 0) + 1; if (isDone(t.id, k)) d[t.cat] = (d[t.cat] || 0) + 1; }); const o: any = {}; CATS.forEach(c => { o[c] = n[c] ? Math.round((d[c] || 0) / n[c] * 100) : 0; }); return o; }
export function ago(t: number) { const m = Math.floor((Date.now() - t) / 6e4); if (m < 1) return 'Just now'; if (m < 60) return m + 'm ago'; const h = Math.floor(m / 60); if (h < 24) return h + 'h ago'; const d = Math.floor(h / 24); return d < 7 ? d + 'd ago' : fdate(dk(new Date(t))); }
export const CAT_ICON: any = { Health: 'dumbbell', Startup: 'rocket', Career: 'briefcase', Education: 'graduation-cap', Learning: 'book-open', Personal: 'sparkles', Spiritual: 'flame', Mental: 'music' };
let _cm: any = {};
export function resetCatCache() { _cm = {}; }
export function dayCatMap(k: string) { if (_cm[k]) return _cm[k]; const ts = tasksFor(k), o: any = {}; for (let i = 0; i < ts.length; i++) { const c = ts[i].cat; if (c === 'Water' || c === 'Other') continue; const e = o[c] || (o[c] = { n: 0, d: 0 }); e.n++; if (isDone(ts[i].id, k)) e.d++; } return (_cm[k] = o); }
export function catDayVal(k: string, c: string) { if (k > TK) return null; const e = dayCatMap(k)[c]; if (!e || !e.n || !hasData(k)) return 0; return e.d / e.n; }
export function rateCat(c: string) { let n = 0, d = 0; for (let i = 0; i < 30; i++) { const k = dk(addDays(TODAY, -i)), e = dayCatMap(k)[c]; if (e && hasData(k)) { n += e.n; d += e.d; } } return n ? Math.round(d / n * 100) : 0; }


/* ---------- icons ---------- */
export var P={
 home:'<path d="M3.5 11l8.5-7.5 8.5 7.5"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5.5h4V20"/>',
 grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
 chart:'<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M9 16.5v-4M12 16.5v-9M15 16.5v-6"/>',
 user:'<circle cx="12" cy="8" r="3.6"/><path d="M5 20.5c0-3.6 3-6 7-6s7 2.4 7 6z"/>',
 plus:'<path d="M12 5v14M5 12h14"/>', search:'<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/>',
 bell:'<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z"/><path d="M10 21a2 2 0 004 0"/>',
 check:'<path d="M5 12.5l4.6 4.6L19 7.5"/>', chevL:'<path d="M15 5l-7 7 7 7"/>', chevR:'<path d="M9 5l7 7-7 7"/>', chevD:'<path d="M5 9l7 7 7-7"/>',
 filter:'<path d="M4 7h16M7 12h10M10 17h4"/>',
 droplets:'<path d="M12 3s6.2 6.6 6.2 11.2a6.2 6.2 0 01-12.4 0C5.8 9.6 12 3 12 3z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 sunset:'<path d="M17 18a5 5 0 00-10 0"/><path d="M12 9V2M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M16 5l-4 4-4-4"/>',
 moon:'<path d="M20 14.6A8 8 0 019.4 4a8 8 0 1010.6 10.6z"/>',
 flame:'<path d="M12 3c1 4.2 5 5.5 5 10a5 5 0 01-10 0c0-2 1-3.2 2-4.2.5 1.5 1.5 2.2 2 2.2 0-3-1-5 1-8z"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.2 3.2 3.2 14.8 0 18M12 3c-3.2 3.2-3.2 14.8 0 18"/>',
 trend:'<path d="M4 16.5l5-5 4 3 7-8"/><path d="M15 6.5h5v5"/>',
 calendar:'<rect x="4" y="5" width="16" height="15" rx="3.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
 more:'<path d="M6 12h.01M12 12h.01M18 12h.01"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 pen:'<path d="M4 20l4-1 11-11-3-3L5 16z"/>', trash:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
 sunrise:'<path d="M4 18h16M7 18a5 5 0 0110 0M12 5v3M5 9l2 2M19 9l-2 2"/>',
 heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.6-7 10-7 10z"/>',
 dumbbell:'<path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/>',
 'book-open':'<path d="M3 5.5c3-1 6-.5 9 1.500 3-2 6-2.500 9-1.500v13c-3-1-6-.5-9 1.500-3-2-6-2.500-9-1.500z"/><path d="M12 7v13"/>',
 bus:'<rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M7 20v-3M17 20v-3M8 14h.01M16 14h.01"/>',
 sparkles:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
 'utensils-crossed':'<path d="M6 3v7a2 2 0 002 2v9M10 3v7M16 21V3c-2 1.5-3 4-3 7 0 2 1 3 3 3"/>',
 briefcase:'<rect x="3.5" y="7" width="17" height="12" rx="2.5"/><path d="M9 7V5a1.500 1.500 0 011.500-1.500h3A1.500 1.500 0 0115 5v2M3.500 12.500h17"/>',
 'graduation-cap':'<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.500V16c0 1.500 3 3 6 3s6-1.500 6-3v-4.500"/>',
 'check-circle':'<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>',
 code:'<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
 zap:'<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
 apple:'<path d="M12 7c-2-1.500-6-1-6 4 0 4.500 3 9 5 9 .8 0 1-.5 1-.5s.2.5 1 .5c2 0 5-4.500 5-9 0-5-4-5.500-6-4z"/><path d="M12 7c0-2 1-3.500 3-4"/>',
 star:'<path d="M12 3l2.700 5.500 6 .9-4.400 4.200 1 6L12 16.800 6.700 19.600l1-6L3.300 9.400l6-.9z"/>',
 rocket:'<path d="M5 19c0-3 1-4 3-4l-1-3c3-6 8-8 13-8 0 5-2 10-8 13l-3-1c0 2-1 3-4 3z"/><circle cx="15" cy="9" r="1.500"/>',
 trophy:'<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3M12 14v4M8 21h8"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.200"/>',
 palette:'<path d="M12 3a9 9 0 100 18c1.500 0 2-1 1.500-2s0-2 1.500-2h2a4 4 0 004-4c0-5-4-10-9-10z"/><path d="M8 11h.01M12 7.500h.01M16 11h.01"/>',
 smartphone:'<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M11 18.500h2"/>',
 coins:'<ellipse cx="9" cy="8" rx="5.500" ry="3"/><path d="M3.500 8v4c0 1.700 2.500 3 5.500 3s5.500-1.300 5.500-3V8M14.500 11.500c3 0 6 1.200 6 2.800v3.200c0 1.600-2.500 2.800-5.500 2.800-2.500 0-4.600-.8-5.300-2"/>',
 lightbulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.500 10.900c.7.600 1 1.300 1 2.100h5c0-.8.300-1.500 1-2.100A6 6 0 0012 3z"/>',
 timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
 music:'<path d="M9 18V5l11-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/>',
 power:'<path d="M12 3v9M6.500 6.500a8 8 0 1011 0"/>',
 bot:'<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 16.500h6"/>',
 'eye-off':'<path d="M3 3l18 18M10.500 6.200A9 9 0 0121 12a13 13 0 01-2.500 3.300M6.500 7.500A13 13 0 003 12s3.500 6 9 6c1.300 0 2.500-.3 3.600-.8M9.900 9.900a3 3 0 004.200 4.200"/>',
 'clipboard-list':'<rect x="5" y="4" width="14" height="17" rx="2.500"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
 hammer:'<path d="M14 6l4 4-8 8-4-4zM12 4l4-1 5 5-1 4M6 14l-3 3 4 4 3-3"/>',
 note:'<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
 cog:'<circle cx="12" cy="12" r="3"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 114 2c-.9.700-1.500 1.200-1.500 2.500M12 17h.01"/>',
 shield:'<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500h.01"/>',
 send:'<path d="M21 3L3 10.500l7 3 3 7z"/><path d="M10 13.500L21 3"/>',
 map:'<path d="M9 4L3 6.500v13L9 17l6 3 6-2.500v-13L15 7z"/><path d="M9 4v13M15 7v13"/>',
 play:'<path d="M7 4.500v15l12-7.500z"/>', pause:'<path d="M8 5v14M16 5v14"/>', reset:'<path d="M4 12a8 8 0 108-8H7M7 1.500L4 4.500 7 7.500"/>',
 pin:'<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v8"/>',
 logout:'<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>',
 link:'<path d="M10 14a4 4 0 005.700 0l3-3a4 4 0 00-5.700-5.700l-1 1M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1"/>',
 trophy2:'<path d="M12 15a6 6 0 006-6V3H6v6a6 6 0 006 6zM12 15v4M8 21h8"/>',
 download:'<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>'
};
export var TASK_ICONS=['sunrise','heart','dumbbell','droplets','book-open','bus','sparkles','utensils-crossed','flame','briefcase','graduation-cap','check-circle','code','search','home','zap','apple','trend','star','rocket','trophy','target','palette','smartphone','coins','lightbulb','timer','moon','music','power','bot'];
export var GOAL_ICONS=['rocket','target','trophy','coins','briefcase','book-open','graduation-cap','heart','flame','zap','star','palette','smartphone','code','dumbbell','home','lightbulb','music','globe','search','trend','trophy2','bot','timer','apple'];

/* ---------- helpers ---------- */
export var DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],DOWL=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export var MONL=['January','February','March','April','May','June','July','August','September','October','November','December'];
export function pad(n){return String(n).padStart(2,'0');}
export function dk(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
export function parse(k){var a=k.split('-').map(Number);return new Date(a[0],a[1]-1,a[2]);}
export function addDays(d,n){var x=new Date(d);x.setDate(x.getDate()+n);return x;}
export function sow(d){return addDays(d,-d.getDay());}
export function monOf(d){return addDays(d,-((d.getDay()+6)%7));}
export function esc(s:any){return String(s==null?'':s);}
export function uid(){return Math.random().toString(36).slice(2,9);}
export function tod(){var h=new Date().getHours();return h>=5&&h<11?{g:'Good morning',i:'sunrise',bg:'linear-gradient(145deg,#FFE9A0,#FFB35C)',fg:'#7A3E00'}:h>=11&&h<16?{g:'Good afternoon',i:'sun',bg:'linear-gradient(145deg,#FFF3B0,#FFC63D)',fg:'#7A5200'}:h>=16&&h<19?{g:'Good evening',i:'sunset',bg:'linear-gradient(145deg,#FFB68F,#FF7FA8)',fg:'#7A1F3D'}:{g:'Good night',i:'moon',bg:'linear-gradient(145deg,#6D6DE0,#2B2A6B)',fg:'#FFFFFF'};}
export function initials(s){var w=String(s||'').trim().split(/\s+/);return ((w[0]||'?')[0]+(w[1]?w[1][0]:'')).toUpperCase();}
export function inr(n){return '₹'+Math.round(n).toLocaleString('en-IN');}
export function fdate(k){var d=parse(k);return d.getDate()+' '+MON[d.getMonth()]+' '+d.getFullYear();}
export function tmin(t){var m=/(\d+):(\d+)\s*(AM|PM)/i.exec(t||'');if(!m)return 9999;return ((+m[1]%12)+(/PM/i.test(m[3])?12:0))*60+(+m[2]);}
export function to12(v){if(!v)return '';var a=v.split(':').map(Number);return pad(a[0]%12||12)+':'+pad(a[1])+' '+(a[0]<12?'AM':'PM');}
export function to24(t){var m=/(\d+):(\d+)\s*(AM|PM)/i.exec(t||'');if(!m)return '09:00';var h=(+m[1]%12)+(/PM/i.test(m[3])?12:0);return pad(h)+':'+m[2];}
/** Minutes from free text: "30m", "45", "1.5hr", "1h 30m", "2 hours", "90 min". 0 when unknown. */
export function durMin(d:any):number{
 var s=String(d==null?'':d).toLowerCase(),re=/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)?/g,m:any,tot=0,any=false;
 while((m=re.exec(s))){any=true;var v=parseFloat(m[1]),u=m[2]||'';tot+=/^h/.test(u)?v*60:v;}
 return any?Math.round(tot):0;}
export var TODAY=new Date();TODAY.setHours(0,0,0,0);
export var TK=dk(TODAY),YEAR=TODAY.getFullYear();
/** The phone's WebView can stay alive for days. Re-read the date; returns true when the day has changed. */
export function rollDay():boolean{
 var now=new Date(),nk=dk(now);if(nk===TK)return false;
 var old=TK,oldWeek=dk(sow(TODAY));
 TODAY=new Date(now.getFullYear(),now.getMonth(),now.getDate());TK=nk;YEAR=TODAY.getFullYear();
 resetCatCache();
 if(ui){if(ui.sel===old)ui.sel=TK;if(dk(ui.weekStart)===oldWeek)ui.weekStart=sow(TODAY);if(ui.calSel===old){ui.calSel=TK;ui.calM=TODAY.getMonth();ui.calY=YEAR;}}
 return true;}

export var CC={Health:'#0F9D58',Startup:'#1A73E8',Career:'#9334E6',Education:'#F9AB00',Learning:'#E8710A',Personal:'#5F6368',Spiritual:'#EA4335',Mental:'#0097A7',Water:'#00ACC1',Other:'#6366F1'};
export var CATS=['Health','Startup','Career','Education','Learning','Personal','Spiritual','Mental'];
export var RING_ORDER=['Personal','Startup','Career','Education','Health','Spiritual','Mental','Learning'];
export var FORM_CATS=['Health','Learning','Startup','Career','Personal','Education','Spiritual','Water','Other'];
export var GCATS=[['startup','Startup / App','#1A73E8'],['income','Income / Money','#0F9D58'],['career','Career / Job','#E8710A'],['learning','Learning / Course','#7C3AED'],['exam','Exam / Study','#EA4335'],['creative','Creative','#EC4899'],['health','Health / Fitness','#00ACC1'],['personal','Personal / Life','#F9AB00'],['other','Other / Dream','#6366F1']];
export function gcat(id){for(var i=0;i<GCATS.length;i++)if(GCATS[i][0]===id)return GCATS[i];return GCATS[8];}
export var G_POWER=[['morning','Morning','sunrise'],['college','College','graduation-cap'],['afternoon','Afternoon Build','hammer'],['night','Night Build','moon']];
export var G_CUSTOM=[['morning','Morning','sunrise'],['work','Work / Study','code'],['afternoon','Afternoon','hammer'],['evening','Evening','moon']];
export var ROLES={ai:{label:'AI / ML Engineering',color:'#6366F1',short:'AI/ML'},webdev:{label:'Web & App Development',color:'#1A73E8',short:'Web Dev'},design:{label:'UI/UX & Graphic Design',color:'#EC4899',short:'Design'},video:{label:'Video Editing',color:'#EA580C',short:'Video'},content:{label:'Content & Copywriting',color:'#0F9D58',short:'Content'},data:{label:'Data Science & Analytics',color:'#7C3AED',short:'Data'},marketing:{label:'Digital Marketing & SEO',color:'#E8710A',short:'Marketing'},nocode:{label:'No-Code & Automation',color:'#0097A7',short:'No-Code'}};
export var NCOL=['default','yellow','blue','green','pink','purple','orange'];
export var EVT={exam:['Exam','#EA4335'],program:['Program','#1A73E8'],holiday:['Holiday','#0F9D58'],custom:['Custom','#9334E6']};

/* ---------- India holidays 2026 (from the DayWin app) ---------- */
export var HOL=(function(){var t={};function n(k,v){(t[k]=t[k]||[]).push(v);}
 [['2026-01-01',"New Year's Day"],['2026-01-14','Makar Sankranti / Pongal'],['2026-01-26','Republic Day'],['2026-02-15','Maha Shivaratri'],['2026-03-03','Holika Dahan'],['2026-03-04','Holi'],['2026-03-19','Ugadi / Gudi Padwa'],['2026-03-21','Id-ul-Fitr (Eid)'],['2026-03-26','Ram Navami'],['2026-03-31','Mahavir Jayanti'],['2026-04-03','Good Friday'],['2026-04-05','Easter'],['2026-04-14','Dr. Ambedkar Jayanti / Vaisakhi'],['2026-05-01','May Day / Buddha Purnima'],['2026-05-09','Rabindra Jayanti'],['2026-05-27','Id-ul-Zuha (Bakrid)'],['2026-06-26','Muharram'],['2026-08-15','Independence Day'],['2026-08-26','Milad-un-Nabi'],['2026-08-26','Onam'],['2026-08-28','Raksha Bandhan'],['2026-09-04','Janmashtami'],['2026-09-05',"Teachers' Day"],['2026-09-14','Ganesh Chaturthi'],['2026-10-02','Gandhi Jayanti'],['2026-10-11','Navratri Starts'],['2026-10-20','Dussehra / Vijayadashami'],['2026-10-29','Karva Chauth'],['2026-11-08','Diwali (Deepavali)'],['2026-11-09','Govardhan Puja'],['2026-11-11','Bhai Dooj'],['2026-11-14',"Children's Day"],['2026-11-15','Chhath Puja'],['2026-11-24','Guru Nanak Jayanti'],['2026-12-25','Christmas'],['2026-12-31',"New Year's Eve"]].forEach(function(x){n(x[0],x[1]);});
 return t;})();

/* ---------- state ---------- */
export function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export function blank(){return {onboarded:false,demo:false,
 profile:{name:'',email:'',role:'',bio:'',location:'',phone:'',website:'',linkedin:'',github:'',skills:[],certs:[]},
 settings:{theme:'light',notif:false,dynIcon:false},
 goal:{amount:500000,deadline:dk(new Date(YEAR+1,5,30))},
 sched:{mode:'power',custom:[]},done:{},checks:{},health:{lastOk:0,badFrom:null,gaps:[]},extras:{},money:{},goals:[],notes:[],events:{},focus:{},feedback:[]};}
export function seedDemo(){
 var s=blank(),r=rng(21),i,k;
 s.demo=true;s.onboarded=true;
 s.profile={name:'Bharat',email:'',role:'BCA Student & Frontend Developer',bio:'Building toward my own IT company.',location:'Honnavar, Karnataka',phone:'',website:'',linkedin:'',github:'',skills:['HTML','CSS','JavaScript','React','TypeScript','Tailwind CSS','Supabase'],certs:[{id:'c1',name:'OCI Generative AI Professional',issuer:'Oracle',year:'2025'},{id:'c2',name:'OCI Data Science Professional',issuer:'Oracle',year:'2025'},{id:'c3',name:'OCI AI Foundations Associate',issuer:'Oracle',year:'2025'}]};
 s.settings.notif=true;
 var wk=DATA.cr.filter(function(t){return t.cat!=='Water';}),sn=DATA.sun.filter(function(t){return t.cat!=='Water';});
 for(i=100;i>=1;i--){
  var d=addDays(TODAY,-i);k=dk(d);var isSun=d.getDay()===0,tasks=isSun?sn:wk,water=waterAll(isSun?'sun':'cr');
  var base=0.5+r()*0.5,perfect=r()<0.18,gaps=r()<0.08;
  var day={};
  if(!gaps){tasks.forEach(function(t){if(perfect||r()<base)day[t.id]=1;});var g=perfect?10:Math.round(4+r()*6);water.slice(0,g).forEach(function(w){day[w.id]=1;});}
  s.done[k]=day;
 }
 var tdone=DATA.cr.filter(function(t){return t.cat!=='Water';}).slice(0,0);
 var td=TODAY.getDay()===0?sn:wk,tw=DATA[TODAY.getDay()===0?'sun':'cr'].filter(function(t){return t.cat==='Water';});
 s.done[TK]={};td.forEach(function(t){if(tmin(t.time)<(new Date().getHours()*60+new Date().getMinutes()-30)&&r()<0.85)s.done[TK][t.id]=1;});
 tw.slice(0,6).forEach(function(w){s.done[TK][w.id]=1;});
 var bal=18500;
 for(i=48;i>=0;i--){if(i>0&&r()<0.14)continue;bal+=Math.round(300+r()*1700-(r()<0.2?1400:0));s.money[dk(addDays(TODAY,-i))]={bal:bal,note:i%9===0?'Freelance payment received':(i%7===0?'Bought course and tools':'')};}
 s.goals=[
  {id:'g1',title:'Ship KudoSpot v1',desc:'Launch the testimonial SaaS with billing and onboarding.',cat:'startup',date:dk(addDays(TODAY,60)),tip:'Ship one screen every day. Test with 3 real users.',icon:'rocket',progress:55},
  {id:'g2',title:'Earn first ₹50,000 freelancing',desc:'Land three paid frontend projects.',cat:'income',date:dk(addDays(TODAY,120)),tip:'Send 5 proposals a week. Lead with a live demo.',icon:'coins',progress:30},
  {id:'g3',title:'Finish React + TypeScript course',desc:'Complete all modules and build the capstone.',cat:'learning',date:dk(addDays(TODAY,45)),tip:'One module a day, then rebuild it from memory.',icon:'book-open',progress:70},
  {id:'g4',title:'Get a remote frontend internship',desc:'Apply to 10 roles a day for 30 days.',cat:'career',date:dk(addDays(TODAY,90)),tip:'Update the LinkedIn headline. Follow up after 3 days.',icon:'briefcase',progress:15}];
 s.notes=[{id:'n1',title:'Interview prep',body:'1. Explain closures and the event loop\n2. React hooks: useMemo vs useCallback\n3. Walk through the KudoSpot architecture\n4. Ask about team size and code review',color:'blue',pinned:true,updated:Date.now()-3600e3*5},
  {id:'n2',title:'Startup ideas',body:'Bus timing tracker for small towns.\nAI testimonial widget.\nDaily routine app with money goals.',color:'yellow',pinned:false,updated:Date.now()-3600e3*30}];
 s.events[dk(addDays(TODAY,6))]=[{id:'e1',title:'Data Structures Exam',time:'10:00',type:'exam'}];
 s.events[dk(addDays(TODAY,2))]=[{id:'e2',title:'College fest planning',time:'15:30',type:'program'}];
 s.focus[dk(addDays(TODAY,-1))]=75;s.focus[TK]=25;
 return s;
}
export var KEY='daywin.v2';
export let S:any,ui:any;
export function setS(n:any){S=n;}
/** Fill anything missing or of the wrong type from blank(), so an old or hand-edited backup can never crash the app. */
export function normalize(o:any){
 var b:any=blank();if(!o||typeof o!=='object'||Array.isArray(o))return b;
 var isO=function(x:any){return x&&typeof x==='object'&&!Array.isArray(x);};
 Object.keys(b).forEach(function(k){var w=b[k],h=o[k];
  if(Array.isArray(w)){if(!Array.isArray(h))o[k]=w;}
  else if(isO(w)){if(!isO(h))o[k]=w;else if(k==='settings'||k==='goal'||k==='sched'||k==='profile'||k==='health')o[k]=Object.assign({},w,h);}
  else if(h===undefined||h===null&&w!==null)o[k]=w;});
 if(!Array.isArray(o.sched.custom))o.sched.custom=[];
 if(!Array.isArray(o.profile.skills))o.profile.skills=[];
 if(!Array.isArray(o.profile.certs))o.profile.certs=[];
 if(!Array.isArray(o.health.gaps))o.health.gaps=[];
 return o;}
export function load(){try{var r=localStorage.getItem(KEY);if(r){var o=JSON.parse(r);if(o&&o.profile&&typeof o.profile==='object')return normalize(o);}}catch(e){}return blank();}
export function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}scheduleIcon();}
S=load();
ui={statOff:0,statTab:'today',hsel:'',err:'',stage:S.onboarded?'app':'landing',tab:'today',page:'',sel:TK,weekStart:sow(TODAY),open:'',wiz:{step:1,name:'',amount:'500000',deadline:S.goal.deadline,mode:'power'},
 calM:TODAY.getMonth(),calY:YEAR,calSel:TK,nq:'',noteId:'',gcat:'all',selG:'',confirm:'',roadTab:'overview',jobRole:'all',jobOpen:0,faq:-1,fbDone:false,fbRate:0,sheet:null,
 timer:{mode:'free',taskId:'',total:25*60,left:25*60,end:0,running:false,sessions:0}};
export function applyTheme(){document.documentElement.setAttribute('data-theme',S.settings.theme==='dark'?'dark':'light');}
export var WML=300,WGL=10;
applyTheme();

/* ---------- schedule logic ---------- */
export function isCustom(){return S.sched.mode==='custom';}
export function groups(){return isCustom()?G_CUSTOM:G_POWER;}
export function baseKey(k){return parse(k).getDay()===0?'sun':'cr';}
export function tasksFor(k){
 var base=isCustom()?S.sched.custom:DATA[baseKey(k)].filter(function(t){return t.cat!=='Water';});
 return base.concat(S.extras[k]||[]).sort(function(a,b){return tmin(a.time)-tmin(b.time);});
}
export function waterAll(src){return DATA[src].filter(function(t){return t.cat==='Water';}).filter(function(t,i){return i%2===0;}).slice(0,WGL);}
export function waterFor(k){return waterAll(isCustom()?'cr':baseKey(k));}
export function isDone(id,k){return !!(S.done[k]&&S.done[k][id]);}
export function dayStats(k){var ts=tasksFor(k),n=ts.length,d=0,i;for(i=0;i<n;i++)if(isDone(ts[i].id,k))d++;
 var w=waterFor(k),wd=0;for(i=0;i<w.length;i++)if(isDone(w[i].id,k))wd++;
 return {n:n,d:d,pct:n?Math.round(d/n*100):0,wn:w.length,wd:wd,ts:ts};}
export function hasData(k){var o=S.done[k];if(!o)return false;for(var x in o)return true;return false;}
export function yearStats(){
 var perfect=0,best=0,run=0,sum=0,cnt=0,water=0,k,d,st,start=new Date(YEAR,0,1),end=TODAY<new Date(YEAR,11,31)?TODAY:new Date(YEAR,11,31);
 for(d=new Date(start);d<=end;d=addDays(d,1)){k=dk(d);st=dayStats(k);if(hasData(k)){cnt++;sum+=st.pct;water+=st.wd;}
  if(st.n&&st.pct===100&&hasData(k)){perfect++;}
  if(hasData(k)&&st.d>0){run++;if(run>best)best=run;}else if(k!==TK)run=0;}
 var streak=0;for(var i=0;i<400;i++){k=dk(addDays(TODAY,-i));st=dayStats(k);if(st.d>0||(hasData(k)&&st.wd>0&&i>0&&false))streak++;else if(i>0)break;else continue;}
 var doy=Math.floor((+TODAY-+new Date(YEAR,0,0))/864e5);
 return {perfect:perfect,streak:streak,best:best,avg:cnt?Math.round(sum/cnt):0,water:water*WML,yearPct:Math.round(doy/365*100)};
}
export function catStats(days){
 var n={},d={},i,j,k,ts;
 for(i=0;i<days;i++){k=dk(addDays(TODAY,-i));ts=tasksFor(k);for(j=0;j<ts.length;j++){var c=ts[j].cat;if(c==='Water'||c==='Other')continue;n[c]=(n[c]||0)+1;if(isDone(ts[j].id,k))d[c]=(d[c]||0)+1;}}
 var out={};CATS.forEach(function(c){out[c]={n:n[c]||0,d:d[c]||0,p:n[c]?Math.round(d[c]/n[c]*100):0};});return out;
}
export function todayCatPct(){var ts=tasksFor(TK),n={},d={};ts.forEach(function(t){if(t.cat==='Water')return;n[t.cat]=(n[t.cat]||0)+1;if(isDone(t.id,TK))d[t.cat]=(d[t.cat]||0)+1;});var o={};CATS.forEach(function(c){o[c]=n[c]?Math.round((d[c]||0)/n[c]*100):0;});return o;}
export function cmpStats(){
 var a={n:0,d:0,wn:0,wd:0,days:0},b={n:0,d:0,wn:0,wd:0,days:0},i,k,st,t;
 for(i=0;i<90;i++){var dt=addDays(TODAY,-i);k=dk(dt);if(!hasData(k))continue;st=dayStats(k);t=dt.getDay()===0?b:a;t.n+=st.n;t.d+=st.d;t.wn+=st.wn;t.wd+=st.wd;t.days++;}
 function pc(x,y){return y?Math.round(x/y*100):0;}
 return {wk:{t:pc(a.d,a.n),w:pc(a.wd,a.wn),days:a.days},sun:{t:pc(b.d,b.n),w:pc(b.wd,b.wn),days:b.days}};
}

/* ---------- money logic ---------- */
export function moneyArr(){return Object.keys(S.money).sort().map(function(k){return {k:k,bal:S.money[k].bal,note:S.money[k].note||''};});}
export function moneyStats(){
 var a=moneyArr(),n=a.length,o:any={a:a,n:n};
 if(!n)return o;
 o.cur=a[n-1].bal;o.first=a[0].bal;o.growth=o.cur-o.first;
 o.hi=a.reduce(function(m,x){return x.bal>m.bal?x:m;},a[0]);o.lo=a.reduce(function(m,x){return x.bal<m.bal?x:m;},a[0]);
 var yr=a.filter(function(x){return x.k.slice(0,4)===String(YEAR);});o.yavg=yr.length?yr.reduce(function(s,x){return s+x.bal;},0)/yr.length:0;
 var w=a.filter(function(x){return x.k>=dk(addDays(TODAY,-6));}),m=a.filter(function(x){return x.k>=dk(addDays(TODAY,-29));});
 o.wavg=w.length?w.reduce(function(s,x){return s+x.bal;},0)/w.length:0;o.wn=w.length;o.mavg=m.length?m.reduce(function(s,x){return s+x.bal;},0)/m.length:0;o.mn=m.length;
 o.vs=n>1?a[n-1].bal-a[n-2].bal:null;
 var st=0,i;for(i=n-1;i>=0;i--){var exp=dk(addDays(parse(a[n-1].k),-(n-1-i)));if(a[i].k===exp)st++;else break;}o.streak=st;
 var g=S.goal.amount||0,dl=S.goal.deadline,left=Math.max(0,Math.ceil((+parse(dl)-+TODAY)/864e5));
 o.goal=g;o.left=left;o.remain=Math.max(0,g-o.cur);o.perDay=left?o.remain/left:o.remain;o.perMonth=left?o.remain/(left/30.44):o.remain;o.pct=g?Math.min(100,Math.round(o.cur/g*100)):0;
 return o;
}

/* ---------- reminders + dynamic icon ---------- */
export var lastRem='';

/**
 * Show the in-app reminder card, falling back to the old toast if the card module ever fails.
 * The card is what the user sees while DayWin is open: the service worker suppresses the system
 * notification for a focused window, so this and the push never both appear.
 */
function showCard(c:any){
 try{showReminderCard(c);}
 catch(e){toast(c.kind==='water'?'Time to drink water':'Now: '+c.title);}
}

export function remind(){
 if(!S.settings.notif||ui.stage!=='app')return;
 var now=new Date(),m=now.getHours()*60+now.getMinutes(),ts=tasksFor(TK),i;
 for(i=0;i<ts.length;i++){var t=ts[i];if(tmin(t.time)===m&&!isDone(t.id,TK)&&lastRem!==t.id+m){lastRem=t.id+m;showCard({id:t.id,kind:'task_due',title:t.label,meta:[t.time,t.cat,t.dur].filter(Boolean).join(' · '),cat:t.cat,icon:t.icon||'bell'});break;}}
 var w=waterFor(TK);for(i=0;i<w.length;i++){if(tmin(w[i].time)===m&&!isDone(w[i].id,TK)&&lastRem!==w[i].id+m){lastRem=w[i].id+m;showCard({id:w[i].id,kind:'water',title:'Drink water',meta:[w[i].time,'Glass '+(i+1)].filter(Boolean).join(' · '),cat:'Water',icon:'droplets'});break;}}
}
var iconT=0;
export function scheduleIcon(){clearTimeout(iconT);iconT=setTimeout(function(){
 try{var l:any=document.querySelector('link[rel="icon"]');if(!S.settings.dynIcon||ui.stage!=='app'){return;}
  var cp=todayCatPct(),vals=RING_ORDER.map(function(c){return {c:CC[c],p:cp[c]||0};});
  var tp=0,tn=0,ts=tasksFor(TK);ts.forEach(function(t){tn++;if(isDone(t.id,TK))tp++;});var svg=appIconSvg(64,vals,tn?Math.round(tp/tn*100):0);
  if(!l){l=document.createElement('link');l.rel='icon';document.head.appendChild(l);}l.href='data:image/svg+xml,'+encodeURIComponent(svg);}catch(e){}},400);}

// A snoozed card asks before re-showing itself, so an item finished in the ten minutes between
// is not announced again. core.ts owns the schedule, so the test belongs here.
setPendingCheck(function(id){return !isDone(id,TK);});
