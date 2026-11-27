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


  const { ctx, page, errors } = await mk(blank, '2026-11-30T06:00:00+05:30');
  await page.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.click('nav [data-v=more]'); await page.waitForTimeout(500); await page.getByText('Settings', { exact: true }).first().click(); await page.waitForTimeout(800);
  await page.getByText('Notification health').first().scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
  await page.screenshot({ path: 'native_settings.png' });
  const labels = await page.evaluate(() => [...document.querySelectorAll('.setrow .t, button')].map((b) => b.innerText.trim().split('\n')[0]).filter(Boolean));
  console.log(labels.slice(0, 60).join(' | '));
  await ctx.close(); await browser.close();
})();
