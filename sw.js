/* Nobody Move: keeps a copy of the game on the phone so it opens without a connection.
   Online it always asks the server first, so replacing index.html updates everyone. */
const PREFIX = 'nobody-move-', CACHE = PREFIX + 'e2b6092e';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
const WAIT = 3500; // on a weak signal, open the saved copy after this many milliseconds

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

// Other sites on the same github.io address share this storage, so only this game's old copies are removed
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url), root = new URL('./', self.location).pathname;
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(root)) return;
  const file = url.pathname.slice(root.length), key = file === '' || file === 'index.html' ? './' : file;
  if (!FILES.includes(key)) return;
  const fresh = fetch(req, { cache: 'no-cache' }).then(async r => { if (r.ok) await (await caches.open(CACHE)).put(key, r.clone()); return r; });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(saved => {
    if (!saved) return fresh;
    const usable = fresh.then(r => r.ok || r.type === 'opaqueredirect' ? r : saved, () => saved);
    return Promise.race([usable, new Promise(done => setTimeout(() => done(saved), WAIT))]);
  }));
});
