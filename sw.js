/* Offline support. The page always comes from the network first, so updates show at once;
   the saved copy is only used without a connection. Library files have fixed versions, so the saved copy is fine. */
const CACHE = 'holdem-2', LIBS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const THREE = 'https://cdn.jsdelivr.net/npm/three@0.188.0/build/'; // same version as THREE_URL in src/app.js
const FIRST = ['./', THREE + 'three.module.min.js', THREE + 'three.core.js']; // the first file loads the second
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(FIRST.map(u => c.add(u))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('holdem-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), own = u.origin === location.origin, lib = LIBS.includes(u.hostname);
  if (e.request.method !== 'GET' || (!own && !lib) || u.pathname.includes('/api/')) return;
  const save = r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); e.waitUntil(caches.open(CACHE).then(k => k.put(e.request, c))); } return r; };
  const saved = () => caches.match(e.request, { ignoreSearch: own });
  e.respondWith(lib ? saved().then(r => r || fetch(e.request).then(save)) : fetch(e.request).then(save).catch(async () => (await saved()) || Response.error()));
});
