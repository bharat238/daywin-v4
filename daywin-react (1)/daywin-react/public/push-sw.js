// ============================================================================
//  DayWin - Web Push service worker handlers
// ============================================================================
//  vite-plugin-pwa uses the `generateSW` strategy: workbox generates dist/sw.js from the
//  config in vite.config.ts and leaves no place for custom event listeners. This file is
//  therefore attached to the generated worker with `workbox.importScripts`, so workbox still
//  owns the caching/precache logic and this script only adds push handling.
//
//  Payload contract, produced by supabase/functions/send-due/index.ts:
//    {
//      title: "Workout",
//      body:  "Now, 6:00 PM · Health · 30m",
//      tag:   "task_due:w3",                     // "<kind>:<item_id>", replaces the previous one
//      icon:  "https://daywin.vercel.app/icons/notif-192.v1.png",
//      image: "https://daywin.vercel.app/cards/Health.v1.png",  // category banner image
//      ts:    1761511200000,                     // optional; the worker falls back to Date.now()
//      actions: [{action:'done',title:'Done'}, {action:'snooze',title:'Snooze 10 min'}],  // optional
//      data:  { reminderId, kind, itemId, date, cat,
//               url: "./?open=task:<itemId>&d=<date>",
//               act: { url, exp, doneSig, snoozeSig } }  // action tokens (optional)
//    }
//  `badge`, `vibrate`, `lang` and `timestamp` below are display options added here, not sent by
//  the function. Keep this in sync with `payloadFor()` in that Edge Function.
// ============================================================================

/** Resolve a payload path against the worker scope, so `/icons/x.png` also works on a subpath deploy. */
function scopeUrl(path) {
  return new URL(String(path).replace(/^\/+/, ''), self.registration.scope).href;
}

self.addEventListener('push', (event) => {
  var payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (err) {
    // Not JSON: fall back to whatever text the push carried.
    payload = { title: 'DayWin', body: event.data ? event.data.text() : '' };
  }

  var title = payload.title || 'DayWin';
  var options = {
    body: payload.body || '',
    icon: scopeUrl(payload.icon || 'icons/icon-192.v3.png'),
    // Android draws this monochrome, alpha-only PNG in the status bar. Without it the browser
    // logo is shown instead of the DayWin mark.
    badge: scopeUrl('icons/badge-96.v1.png'),
    lang: 'en',
    timestamp: payload.ts || Date.now(),
    vibrate: [120, 60, 120],
    data: payload.data || {}
  };
  if (payload.image) {
    options.image = scopeUrl(payload.image);
  }
  if (payload.actions) {
    options.actions = payload.actions;
  }
  if (payload.tag) {
    options.tag = payload.tag;
    options.renotify = true; // re-alert when a reminder is replaced instead of updating silently
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      // DayWin is already in front: the app's own in-app toast (src/lib/core.ts `remind()`) covers
      // this minute, so a system notification would be a duplicate.
      for (var i = 0; i < clientList.length; i++) {
        if (clientList[i].focused) return;
      }
      return self.registration.showNotification(title, options);
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  // Handle action buttons (Done / Snooze)
  if (event.action === 'done' || event.action === 'snooze') {
    var data = event.notification.data && event.notification.data.act;
    if (!data || !data.url || !data.exp || !data.doneSig || !data.snoozeSig) {
      // Malformed: fall back to opening the app
      return event.waitUntil(focusOrOpenApp(event.notification.data));
    }

    var sig = event.action === 'done' ? data.doneSig : data.snoozeSig;
    var body = JSON.stringify({
      reminderId: event.notification.data.reminderId,
      action: event.action,
      exp: data.exp,
      sig: sig
    });

    event.waitUntil(
      fetch(data.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body,
        keepalive: true
      }).then(function (res) {
        // Only treat as error if status >= 400
        if (res.status >= 400) {
          throw new Error('HTTP ' + res.status);
        }
        // Success: do nothing else
      }).catch(function (err) {
        // Network failure or HTTP error: show a follow-up notification
        return self.registration.showNotification('DayWin', {
          body: 'Could not save, open DayWin',
          tag: 'action-error',
          icon: scopeUrl('icons/icon-192.v3.png'),
          badge: scopeUrl('icons/badge-96.v1.png'),
          lang: 'en',
          timestamp: Date.now(),
          vibrate: [120, 60, 120]
        });
      })
    );
    return;
  }

  // Plain tap: open or focus the app
  event.waitUntil(focusOrOpenApp(event.notification.data));
});

function focusOrOpenApp(data) {
  var target = scopeUrl((data && data.url) || './');
  var wantsTask = target.indexOf('open=') > -1;

  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
    // Reuse the window that is already running DayWin instead of opening a second one.
    for (var i = 0; i < clientList.length; i++) {
      var client = clientList[i];
      if (client.url.indexOf(self.registration.scope) !== 0 || !('focus' in client)) continue;
      // The app reads `open` while it starts up, so a window that is already running has to be
      // sent to the target URL to land on that task.
      if (wantsTask && client.url !== target && client.navigate) {
        return client.navigate(target).then(function (navigated) {
          return (navigated || client).focus();
        });
      }
      return client.focus();
    }
    return self.clients.openWindow(target);
  });
}
