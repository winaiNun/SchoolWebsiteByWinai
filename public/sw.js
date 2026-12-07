// School-scoped service worker. Registered with scope "/{schoolCode}".
// Network-first for public pages, with an offline fallback from cache.
// Never caches back-office, login or API responses (personal data).
const VERSION = "v2";
const isLocalDev = self.location.hostname === "localhost" || self.location.hostname === "127.0.0.1";
const scopePath = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const CACHE = `site-${scopePath.replace(/\//g, "") || "root"}-${VERSION}`;
const PRIVATE = /\/(manage|login)(\/|$)|^\/api\//;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add(scopePath)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(`site-${scopePath.replace(/\//g, "")}-`) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || PRIVATE.test(url.pathname)) return;

  const isPage = req.mode === "navigate";
  const isMedia = url.pathname.startsWith(`${scopePath}/media/`) || url.pathname.startsWith(`${scopePath}/app-icon/`);
  const isStatic = !isLocalDev && url.pathname.startsWith("/_next/static/");
  if (!isPage && !isMedia && !isStatic) return;

  if (isMedia || isStatic) {
    // Immutable files: cache-first (clone synchronously before returning res)
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match(scopePath)).then((hit) => hit || Response.error())),
  );
});

// Sign-out asks every worker to drop cached pages
self.addEventListener("message", (event) => {
  if (event.data === "clear-cache") event.waitUntil(caches.delete(CACHE));
});
