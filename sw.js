const CACHE_NAME = 'seabank-pwa-v26';
const PRECACHE_URLS = [
  './',
  './index.html',
  './pay-transfer.html',
  './qris.html',
  './transfer.html',
  './receipt.html',
  './history.html',
  './manifest.json',
  './site.webmanifest',
  './assets/css/common.css',
  './assets/css/home.css',
  './assets/css/pay-transfer.css',
  './assets/css/history.css',
  './assets/css/qris.css',
  './assets/css/transfer.css',
  './assets/css/receipt.css',
  './assets/js/vendor/jsqr.min.js',
  './assets/js/db.js',
  './assets/js/utils.js',
  './assets/js/qris-parser.js',
  './assets/js/qris.js',
  './assets/js/home.js',
  './assets/js/pay-transfer.js',
  './assets/js/history.js',
  './assets/js/transfer.js',
  './assets/js/receipt.js',
  './assets/images/banner-bottom.png',
  './assets/images/banner/banner-top1.jpeg',
  './assets/images/banner/banner-top2.jpeg',
  './assets/images/banner/banner-top3.jpeg',
  './assets/images/banner/banner-top4.jpeg',
  './assets/images/icon-192.png',
  './assets/images/icon-512.png',
  './assets/images/logo.svg',
  './assets/images/seabank-logo.svg',
  './assets/images/user-avatar.svg'
];

function cleanResponse(response) {
  if (!response || !response.redirected) {
    return Promise.resolve(response);
  }
  const cloned = response.clone();
  return cloned.blob().then(function (body) {
    return new Response(body, {
      status: cloned.status,
      statusText: cloned.statusText,
      headers: cloned.headers
    });
  });
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        PRECACHE_URLS.map(function (url) {
          return fetch(url).then(function (res) {
            if (!res || !res.ok) return;
            return cleanResponse(res).then(function (cleaned) {
              return cache.put(url, cleaned);
            });
          }).catch(function () {});
        })
      );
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

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then(function (networkResponse) {
        if (networkResponse && networkResponse.ok && !networkResponse.redirected) {
          const toCache = networkResponse.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(event.request, toCache);
          });
        }
        return networkResponse;
      }).catch(function () {
        return caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
          return cached || caches.match('./');
        }).then(function (res) {
          return cleanResponse(res);
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(function (cached) {
      const fetchPromise = fetch(event.request).then(function (networkResponse) {
        if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
          cleanResponse(networkResponse.clone()).then(function (cleaned) {
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(event.request, cleaned);
            });
          });
        }
        return networkResponse;
      }).catch(function () {
        return cached;
      });
      return cached || fetchPromise;
    })
  );
});
