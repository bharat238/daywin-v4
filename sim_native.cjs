// Simulate the DayWin Android app in Chromium with a fake Capacitor Android bridge.
const { chromium } = require('playwright');

const blank = {
  onboarded: true, demo: false,
  profile: { name: 'T', email: '', role: '', bio: '', location: '', phone: '', website: '', linkedin: '', github: '', skills: [], certs: [] },
  settings: { theme: 'light', notif: true, dynIcon: false },
  goal: { amount: 500000, deadline: '2027-06-30' },
  sched: { mode: 'power', custom: [] }, done: {}, extras: {}, money: {}, goals: [], notes: [], events: {}, focus: {}, feedback: [],
};

(async () => {
  const browser = await chromium.launch();
  const mk = async (state, clockIso) => {
    const ctx = await browser.newContext({ timezoneId: 'Asia/Kolkata', serviceWorkers: 'block', viewport: { width: 390, height: 800 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
    await page.addInitScript(({ state, clockIso }) => {
      try { if (state && !localStorage.getItem('daywin.v2')) localStorage.setItem('daywin.v2', JSON.stringify(state)); } catch (e) {}
      if (clockIso) { const real = Date; const off = new real(clockIso).getTime() - real.now();
        // eslint-disable-next-line no-global-assign
        Date = class extends real { constructor(...a) { if (a.length) super(...a); else super(real.now() + off); } static now() { return real.now() + off; } }; }
      const store = { pending: [], channels: [], types: [], calls: [] };
      window.__fake = store; window.__listeners = {};
      const H = (name, ms) => ({ name, methods: ms.map((n) => ({ name: n, rtype: 'promise' })).concat([{ name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'promise' }, { name: 'removeAllListeners', rtype: 'promise' }]) });
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', platform: 'android', PluginHeaders: [
        H('LocalNotifications', ['schedule','getPending','cancel','checkPermissions','requestPermissions','createChannel','registerActionTypes','checkExactNotificationSetting','changeExactNotificationSetting','removeDeliveredNotifications']),
        H('App', ['minimizeApp','getInfo']), H('StatusBar', ['setBackgroundColor','setStyle']), H('Haptics', ['impact','notification']),
        H('Filesystem', ['writeFile']), H('Share', ['share']) ] };
      let nid = 0; const cbs = {}; const cap = window.Capacitor;
      const send = (callbackId, pluginId, methodName, options) => window.androidBridge.postMessage(JSON.stringify({ callbackId, pluginId, methodName, options }));
      cap.nativePromise = (pluginId, methodName, options) => new Promise((res, rej) => { const id = String(++nid); cbs[id] = { res, rej }; send(id, pluginId, methodName, options); });
      cap.nativeCallback = (pluginId, methodName, options, callback) => { const id = String(++nid); cbs[id] = { cb: callback }; send(id, pluginId, methodName, options); return id; };
      cap.fromNative = (r) => { const c = cbs[r.callbackId]; if (!c) return; if (c.cb) { c.cb(r.data); return; } delete cbs[r.callbackId]; r.success ? c.res(r.data) : c.rej(r.error); };
      window.androidBridge = { postMessage(raw) {
        const m = JSON.parse(raw); store.calls.push(m.pluginId + '.' + m.methodName);
        const ok = (data) => setTimeout(() => window.Capacitor.fromNative({ callbackId: m.callbackId, pluginId: m.pluginId, methodName: m.methodName, success: true, data: data || {} }), 0);
        const o = m.options || {};
        if (m.pluginId === 'LocalNotifications') {
          switch (m.methodName) {
            case 'checkPermissions': case 'requestPermissions': return ok({ display: 'granted' });
            case 'checkExactNotificationSetting': return ok({ exact_alarm: 'granted' });
            case 'createChannel': store.channels.push(o); return ok();
            case 'registerActionTypes': store.types = o.types; return ok();
            case 'schedule': (o.notifications || []).forEach((n) => { store.pending = store.pending.filter((p) => p.id !== n.id); store.pending.push(n); }); return ok({ notifications: (o.notifications || []).map((n) => ({ id: n.id })) });
            case 'getPending': return ok({ notifications: store.pending.map((n) => ({ id: n.id, title: n.title, body: n.body, schedule: n.schedule, extra: n.extra })) });
            case 'cancel': { const ids = (o.notifications || []).map((n) => n.id); store.pending = store.pending.filter((p) => !ids.includes(p.id)); return ok(); }
            case 'addListener': window.__listeners[o.eventName] = m.callbackId; return;   // keep callback open
            default: return ok();
          }
        }
        if (m.pluginId === 'App' && m.methodName === 'addListener') { window.__listeners['App.' + o.eventName] = m.callbackId; return; }
        if (m.pluginId === 'App' && m.methodName === 'minimizeApp') { store.minimized = (store.minimized || 0) + 1; return ok(); }
        return ok();
      } };
    }, { state, clockIso });
    return { ctx, page, errors };
  };

  const out = {};
  // ---- 1. Scheduling with the default weekday plan, clock = Mon 2026-11-30 06:00 IST ----
  let { ctx, page, errors } = await mk(blank, '2026-11-30T06:00:00+05:30');
  await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3500);
  const st = await page.evaluate(() => window.__fake);
  const pend = st.pending;
  const tz = (iso) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  const byKind = {}; pend.forEach((n) => { byKind[n.extra.kind] = (byKind[n.extra.kind] || 0) + 1; });
  console.log('1) pending:', pend.length, JSON.stringify(byKind));
  console.log('   channels:', st.channels.map((c) => c.id + ':' + c.importance).join(', '), '| action types:', st.types.map((t) => t.id).join(','));
  const day0 = pend.filter((n) => n.extra.dateKey === '2026-11-30').sort((a, b) => new Date(a.schedule.at) - new Date(b.schedule.at));
  console.log('   Mon 30 Nov rows:', day0.length, JSON.stringify(day0.reduce((a, n) => (a[n.extra.kind] = (a[n.extra.kind] || 0) + 1, a), {})));
  console.log('   late tasks (>=22:30):', day0.filter((n) => n.extra.kind === 'task_due' && /^(22|23):/.test(tz(n.schedule.at).split(', ')[1] || tz(n.schedule.at).slice(-5))).map((n) => tz(n.schedule.at) + ' ' + n.title).join(' | '));
  const ids = new Set(pend.map((n) => n.id));
  console.log('   unique ids:', ids.size === pend.length, '| cap<=250:', pend.length <= 250, '| all have smallIcon:', pend.every((n) => n.smallIcon === 'ic_stat_daywin'));
  const waterQuiet = pend.filter((n) => n.extra.kind === 'water' || n.extra.kind === 'nudge').filter((n) => { const t = tz(n.schedule.at).slice(-5); return t >= '22:30' || t < '04:30'; });
  console.log('   water/nudge inside quiet hours:', waterQuiet.length);
  const sameMin = {}; pend.forEach((n) => { const k = tz(n.schedule.at) + n.extra.kind; sameMin[k] = 1; });
  console.log('   sample:', day0.slice(0, 4).map((n) => tz(n.schedule.at).slice(-5) + ' ' + n.extra.kind + ' ' + n.title).join(' | '));
  console.log('   errors:', errors.length ? errors : 'none');

  // ---- 2. Done action from the notification ----
  const target = day0.find((n) => n.extra.kind === 'task_due');
  await page.evaluate((t) => {
    const cb = window.__listeners['localNotificationActionPerformed'];
    window.Capacitor.fromNative({ callbackId: cb, pluginId: 'LocalNotifications', methodName: 'localNotificationActionPerformed', success: true, data: { actionId: 'done', notification: { extra: t.extra } } });
  }, target);
  await page.waitForTimeout(1800);
  const after = await page.evaluate((tid) => ({ still: window.__fake.pending.some((n) => n.id === tid), calls2: window.__fake.calls.slice(-12), done: JSON.parse(localStorage.getItem('daywin.v2')).done, pend: window.__fake.pending.length, min: window.__fake.minimized || 0, calls: window.__fake.calls.filter((c) => c.startsWith('App.')).length }), target.id);
  console.log('2) Done action: task', target.extra.itemId, 'marked:', !!(after.done['2026-11-30'] || {})[target.extra.itemId], '| pending now', after.pend, '(was', pend.length + ')', '| minimized:', after.min, '| done notif still pending:', after.still, '| last calls:', after.calls2.join(','));

  // ---- 3. Snooze ----
  const t2 = day0.filter((n) => n.extra.kind === 'task_due')[3];
  await page.evaluate((t) => { const cb = window.__listeners['localNotificationActionPerformed'];
    window.Capacitor.fromNative({ callbackId: cb, pluginId: 'LocalNotifications', methodName: 'localNotificationActionPerformed', success: true, data: { actionId: 'snooze', notification: { extra: t.extra } } }); }, t2);
  await page.waitForTimeout(1800);
  const sn = await page.evaluate(() => ({ s: JSON.parse(localStorage.getItem('daywin.snooze') || '[]'), pend: window.__fake.pending.filter((n) => n.extra && n.extra.snoozed).length }));
  console.log('3) Snooze: stored', sn.s.length, '| scheduled snoozed notifs', sn.pend);
  // edit/resync must keep the snooze
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(1200);

  // ---- 4. UI checks: no demo, health panel ----
  await page.screenshot({ path: 'native_today.png' });
  const bodyTxt = await page.evaluate(() => document.body.innerText);
  console.log('4) "Demo" text on home:', /demo mode/i.test(bodyTxt), '| html.native:', await page.evaluate(() => document.documentElement.classList.contains('native')));
  await ctx.close();

  // ---- 5. Fresh install: onboarding must not show Demo Mode, Settings shows native health + backup ----
  ({ ctx, page, errors } = await mk(null, '2026-11-30T06:00:00+05:30'));
  await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const t1 = await page.evaluate(() => document.body.innerText);
  console.log('5) fresh install shows "Demo":', /demo/i.test(t1), '| shows PWA install text:', /install/i.test(t1));
  await page.screenshot({ path: 'native_fresh.png' });
  await ctx.close();

  ({ ctx, page, errors } = await mk(blank, '2026-11-30T06:00:00+05:30'));
  await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  // open Settings page: try the More tab then Settings
  const tabs = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.innerText.trim()).filter(Boolean).slice(0, 40));
  console.log('   buttons on home:', tabs.join(' / ').slice(0, 300));
  await ctx.close();
  await browser.close();
})().catch((e) => { console.error('SIM FAILED', e); process.exit(1); });
