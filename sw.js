// Lets the game open without internet after the first visit.
// It always asks the internet for the newest files first, and only uses its saved copy when there is no connection.
const CACHE = 'first-fire';
const FILES = ['./', 'index.html', 'three.min.js', 'world.js', 'trees.js', 'plants.js', 'rocks.js', 'sounds.js', 'huts.js', 'ideas.js', 'craft.js', 'woman.js', 'man.js', 'iola.js', 'josiah.js', 'odile.js', 'game.js', 'party.js', 'peerjs.min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url), ours = url.origin === location.origin;
  if (!ours && !url.hostname.endsWith('gstatic.com') && !url.hostname.endsWith('googleapis.com')) return;
  e.respondWith(fetch(e.request, ours ? { cache: 'no-cache' } : {}).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
