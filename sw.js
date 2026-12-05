// Offline support: precache the app shell, serve it cache-first, and
// refresh it in the background so new deploys are picked up on next visit.
const VERSION = 'borgohub-v3';
const ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/main.js',
  './js/core/util.js',
  './js/core/storage.js',
  './js/core/audio.js',
  './js/core/game.js',
  './js/games/snake.js',
  './js/games/pong.js',
  './js/games/blocks.js',
  './manifest.webmanifest',
  './assets/favicon.svg',
  './assets/icon-192.png',
  './assets/fonts/orbitron-latin-700-normal.woff2',
  './assets/fonts/orbitron-latin-900-normal.woff2',
  './assets/games/snake.svg',
  './assets/games/pong.svg',
  './assets/games/blocks.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(async () => cached
          || (request.mode === 'navigate' && (await cache.match('./index.html')))
          || Response.error());
      if (cached) {
        event.waitUntil(network.catch(() => {}));
        return cached;
      }
      return network;
    }),
  );
});
