// PitchPulse service worker – v4.1.1
// Změny oproti v4.1: bezpečný precache CDN (no-cors i cors zvlášť),
// network-first pro HTML, cache jen pro povolené externí originy,
// správné volání waitUntil.
const CACHE_NAME = 'pitchpulse-hud-v44';

const LOCAL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './pitchpulse-enhancements.js'
  './pitchpulse-extensions.js'
];

// 'no-cors' pro <script src> bez atributu crossorigin (Tailwind).
// 'cors' pro <script crossorigin="anonymous"> (Lucide). Opaque odpověď
// by pro CORS požadavek selhala, proto se nesmí cachovat jako no-cors.
const CDN_ASSETS = [
  { url: 'https://cdn.tailwindcss.com', mode: 'no-cors' },
  { url: 'https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js', mode: 'cors' }
];

// Jen tyto externí originy se smí cachovat.
const CACHEABLE_EXTERNAL_ORIGINS = new Set([
  'https://cdn.tailwindcss.com',
  'https://unpkg.com',
  'https://fonts.googleapis.com',
  'https://fonts.gstatic.com'
]);

// ---------- INSTALL: precache, chyby nesmí shodit instalaci ----------
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    await Promise.all(LOCAL_ASSETS.map(async (url) => {
      try {
        await cache.add(url);
      } catch (err) {
        console.warn('[SW] lokální precache přeskočen:', url, err);
      }
    }));

    await Promise.all(CDN_ASSETS.map(async ({ url, mode }) => {
      try {
        const res = await fetch(url, { mode, credentials: 'omit', cache: 'reload' });
        const usable = mode === 'no-cors' ? res.type === 'opaque' : res.ok;
        if (usable) {
          await cache.put(url, res);
        } else {
          console.warn('[SW] CDN odpověď nelze cachovat:', url, res.status || res.type);
        }
      } catch (err) {
        // Offline při instalaci není chyba: runtime cache doplní soubor později
        console.warn('[SW] CDN precache přeskočen:', url, err);
      }
    }));

    await self.skipWaiting();
  })());
});

// ---------- ACTIVATE: smaž staré cache ----------
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// ---------- FETCH ----------
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Lokální soubory
  if (url.origin === self.location.origin) {
    if (request.destination === 'document' || request.mode === 'navigate') {
      // HTML: nejdřív síť, aby se nové verze projevily hned; offline fallback z cache
      event.respondWith(networkFirst(request));
    } else {
      event.respondWith(cacheFirst(request));
    }
    return;
  }

  // Povolené externí zdroje: stale-while-revalidate
  if (CACHEABLE_EXTERNAL_ORIGINS.has(url.origin)) {
    event.respondWith(staleWhileRevalidate(event, request));
  }
  // Ostatní požadavky se nezachytávají a jdou přímo do sítě
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (err) {
    return (await cache.match(request, { ignoreSearch: true }))
      || (await cache.match('./index.html'))
      || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response && response.ok) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

function staleWhileRevalidate(event, request) {
  // Síťový požadavek se spouští synchronně, aby šel zaregistrovat přes waitUntil
  const networkPromise = fetch(request).then((response) => {
    if (response && (response.ok || response.type === 'opaque')) {
      const copy = response.clone();
      caches.open(CACHE_NAME)
        .then(cache => cache.put(request, copy))
        .catch(() => {});
    }
    return response;
  });

  event.waitUntil(networkPromise.catch(() => {}));

  return caches.match(request).then(cached =>
    cached || networkPromise.catch(() => Response.error())
  );
}
