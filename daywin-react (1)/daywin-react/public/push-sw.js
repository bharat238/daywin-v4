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
//      title: "Drink water",
//      body:  "2 of 8 glasses",
//      tag:   "water:w3",                       // "<kind>:<item_id>", replaces the previous one
//      icon:  "/icons/icon-192.v3.png",
//      data:  { reminderId, kind, itemId, date, cat, url: "./" }
//    }
//  Keep this in sync with `payloadFor()` in that Edge Function.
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
    data: payload.data || {}
  };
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

  var target = scopeUrl((event.notification.data && event.notification.data.url) || './');

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      // Reuse the window that is already running DayWin instead of opening a second one.
      for (var i = 0; i < clientList.length; i++) {
        var client = clientList[i];
        if (client.url.indexOf(self.registration.scope) === 0 && 'focus' in client) return client.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
