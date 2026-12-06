// BiggieBeats service worker: works offline after the first visit.
// The app is served from cache and refreshed in the background, so updates show
// up on the next launch. The sound pack is cache-first.
const CACHE = 'biggiebeats-v3';
const CORE = [
  './', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'archivo-var.woff2', 'sounds.bin',
  'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png', 'favicon-64.png', 'lame.min.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isSound = url.pathname.endsWith('/sounds.bin');
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('index.html') : null);
    const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; });
    if (hit) { if (!isSound) e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
