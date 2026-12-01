const CACHE_NAME = 'seabank-pwa-v10';
const PRECACHE_URLS = [
  './',
  './index.html',
  './transfer.html',
  './receipt.html',
  './manifest.json',
  './site.webmanifest',
  './assets/css/common.css',
  './assets/css/home.css',
  './assets/css/transfer.css',
  './assets/css/receipt.css',
  './assets/js/db.js',
  './assets/js/utils.js',
  './assets/js/home.js',
  './assets/js/transfer.js',
  './assets/js/receipt.js',
  './assets/images/icon-192.png',
  './assets/images/icon-512.png',
  './assets/images/logo.svg',
  './assets/images/seabank-logo.svg',
  './assets/images/user-avatar.svg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(PRECACHE_URLS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then(function (cached) {
      return cached || fetch(event.request).then(function (response) {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const toCache = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, toCache);
        });
        return response;
      });
    }).catch(function () {
      return caches.match('./index.html');
    })
  );
});
