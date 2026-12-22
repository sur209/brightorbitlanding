/* Bright Orbit Games PWA Service Worker */
const SHELL_CACHE = 'bog-shell-v3-64';
const RUNTIME_CACHE = 'bog-games-v1';
const PRECACHE = ["/","/es/","/pt/","/offline.html","/manifest.webmanifest","/favicon.svg?v=2","/assets/icon-192.png","/assets/portal.css","/assets/portal.js","/assets/game-shell.css","/assets/game-shell.js","/assets/pwa.js","/assets/daily-hub.css","/assets/daily-hub.js","/privacy-choices.css","/privacy-choices.js","/assets/holiday.css","/assets/holiday.js"];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(k => k.startsWith('bog-shell-') && k !== SHELL_CACHE)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isHtml = req.mode === 'navigate'
    || url.pathname.endsWith('/')
    || url.pathname.endsWith('.html');

  // HTML & game engines (play.html): network-first so updates show right away,
  // with automatic offline caching of every visited game.
  if (isHtml) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(RUNTIME_CACHE).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req, { ignoreSearch: true });
          if (cached) return cached;
          return caches.match('/offline.html');
        })
    );
    return;
  }

  // Static assets (CSS, JS, SVG thumbs, icons): stale-while-revalidate
  event.respondWith(
    caches.match(req).then(cached => {
      const fresh = fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(RUNTIME_CACHE).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || fresh;
    })
  );
});
