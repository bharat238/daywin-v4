// ── Daywin — Service Worker ──────────────────────────────────────
const CACHE = "daywin-v1";

const SHELL = ["/", "/index.html"];

// Install — cache app shell
self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE).then(c =>
      Promise.allSettled(SHELL.map(u => c.add(u).catch(() => {})))
    )
  );
  self.skipWaiting();
});

// Activate — delete old caches
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch — network first, cache fallback (offline support)
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);

  // Never intercept Supabase or external APIs
  if (
    url.hostname.includes("supabase.co") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("gstatic.com") ||
    e.request.method !== "GET"
  ) return;

  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request).then(cached => {
          if (cached) return cached;
          if (e.request.destination === "document")
            return caches.match("/index.html");
        })
      )
  );
});
