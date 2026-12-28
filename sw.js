const CACHE_NAME = 'pitchpulse-hud-v41';
const LOCAL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest'
];
const CDN_ASSETS = [
  'https://cdn.tailwindcss.com',
  'https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all([
        cache.addAll(LOCAL_ASSETS),
        ...CDN_ASSETS.map((url) =>
          cache.add(new Request(url, { mode: 'no-cors' })).catch((err) => {
            console.warn('CDN precache skipped:', url, err);
          })
        )
      ])
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const isSameOrigin = event.request.url.startsWith(self.location.origin);

  if (isSameOrigin) {
    // Cache-first pro lokální app shell (okamžitý start i bez signálu)
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)));
          }
          return response;
        });
      })
    );
  } else {
    // Stale-while-revalidate pro externí CDN (Tailwind, Lucide, Google Fonts)
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const networkFetch = fetch(event.request)
          .then((response) => {
            if (response && (response.status === 200 || response.type === 'opaque')) {
              const copy = response.clone();
              event.waitUntil(caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});