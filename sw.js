const CACHE_VERSION = 'kairos-v5';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './local-fonts.css',
  './app.js',
  './tailwind-config.js',
  './manifest.webmanifest',
  './vendor/tailwindcss.js',
  './assets/icons/kairos.svg',
  './assets/background/bg-one.jpg',
  './assets/background/bg-two.jpg',
  './assets/fonts/bangers-400.ttf',
  './assets/fonts/cormorant-garamond-600.ttf',
  './assets/fonts/cormorant-garamond-700.ttf',
  './assets/fonts/inter-400.ttf',
  './assets/fonts/inter-500.ttf',
  './assets/fonts/inter-600.ttf',
  './assets/fonts/inter-700.ttf',
  './assets/fonts/inter-800.ttf',
  './assets/fonts/playfair-display-700.ttf',
  './assets/fonts/playfair-display-800.ttf',
  './assets/fonts/space-grotesk-600.ttf',
  './assets/fonts/space-grotesk-700.ttf'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;

      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200) return response;
        const copy = response.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(event.request, copy));
        return response;
      }).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
        return undefined;
      });
    })
  );
});
