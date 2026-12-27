// Cubest offline support. A new version of the site gets a new cache name, so updates arrive on the next launch.
const CACHE = 'cubest-4f316392ad';
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "icon.svg"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cubest-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return; // AI calls and anything else go straight to the network
  if (r.mode === 'navigate') {
    const base = new URL('./', self.location.href), index = new URL('index.html', base);
    if (u.pathname !== base.pathname && u.pathname !== index.pathname) return;
    // Each build installs its own complete shell. Never overwrite it from a
    // navigation, which may return a redirect or a maintenance page with HTTP 200.
    e.respondWith((async () => {
      let response;
      try {
        response = await fetch(r, { cache: 'no-cache' });
        if (response.ok) return response;
      } catch { /* Offline. */ }
      return await caches.match(index.href, { cacheName: CACHE }) || response || Response.error();
    })());
    return;
  }
  e.respondWith(caches.match(r, { cacheName: CACHE }).then(hit => hit || fetch(r)));
});
