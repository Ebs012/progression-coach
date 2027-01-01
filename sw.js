// Offline cache. Bump CACHE whenever you change any file so users get the update.
const CACHE = 'progression-coach-v1.7.6';
const FILES = ['./', 'index.html', 'src/styles.css', 'src/progression.js', 'src/routine-sessions.js', 'src/app.js',
  'addons/machine-busy-swap/swaps.js', 'addons/machine-busy-swap/swaps.css',
  'manifest.webmanifest', 'assets/icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
