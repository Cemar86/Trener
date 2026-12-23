/* Tréner – service worker (offline-first shell, network-first navigation) */
const CACHE = 'trener-v29';
const V = 29;
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=' + V,
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-180.png',
  './js/prompt.js?v=' + V,
  './js/tools.js?v=' + V,
  './js/plans.js?v=' + V,
  './js/core.js?v=' + V,
  './js/home.js?v=' + V,
  './js/iso.js?v=' + V,
  './js/treadmill.js?v=' + V,
  './js/running.js?v=' + V,
  './js/habits.js?v=' + V,
  './js/calendar.js?v=' + V,
  './js/health.js?v=' + V,
  './js/ai.js?v=' + V,
  './js/settings.js?v=' + V,
  './js/app.js?v=' + V,
  './js/menu.js?v=' + V,
  './splash/splash-1320x2868.png',
  './splash/splash-1206x2622.png',
  './splash/splash-1290x2796.png',
  './splash/splash-1179x2556.png',
  './splash/splash-1284x2778.png',
  './splash/splash-1170x2532.png',
  './splash/splash-1125x2436.png',
  './splash/splash-1242x2688.png',
  './splash/splash-828x1792.png',
  './splash/splash-750x1334.png',
  './splash/splash-640x1136.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // AI API calls etc. go straight to network

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && (url.pathname.endsWith('.js') || url.pathname.endsWith('.css') || url.pathname.endsWith('.png') || url.pathname.endsWith('.json'))) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
    })
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});