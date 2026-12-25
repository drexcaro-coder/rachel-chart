/* RACHEL CHART service worker — offline app shell, fast reloads, alert notifications */
const VERSION = '2026.12.25.2';
const CACHE = 'rachel-chart-' + VERSION;
const FONT_CACHE = 'rachel-fonts-v1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/favicon.svg', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('rachel-chart-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Safari refuses redirected responses for navigations: rebuild them as plain responses.
const clean = async r => (r && r.redirected ? new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: r.headers }) : r);
async function networkFirst(req, key) {
  const c = await caches.open(CACHE);
  try {
    const r = await clean(await fetch(req, { cache: 'no-store' }));
    if (r && r.ok) c.put(key || req, r.clone());
    return r;
  } catch (e) {
    const hit = (await c.match(key || req, { ignoreSearch: true })) || (await c.match('./index.html')) || (await c.match('./'));
    if (hit) return hit;
    throw e;
  }
}
async function cacheFirst(req, name) {
  const c = await caches.open(name || CACHE), hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req); if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r;
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirst(req, FONT_CACHE)); return; }
  if (url.origin !== self.location.origin) return;                 // market data goes straight to the network
  if (url.pathname.includes('/api/') || url.pathname.endsWith('version.json')) return;
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req, './index.html')); return; }
  if (/\.(html|js|json|webmanifest|css)$/.test(url.pathname)) { e.respondWith(networkFirst(req)); return; }
  e.respondWith(cacheFirst(req));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const c of cs) if ('focus' in c) return c.focus(); return self.clients.openWindow('./'); }));
});
