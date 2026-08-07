/* ============================================================
   Pigeon's Blog — Service Worker
   运行时缓存：静态资源 cache-first，页面网络优先回退缓存
   版本：1.0.0
   ============================================================ */
var CACHE = 'pigeon-blog-v1';

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return key !== CACHE; })
          .map(function (key) { return caches.delete(key); })
      );
    }).then(function () { self.clients.claim(); })
  );
});

function isSameOrigin(url) {
  return new URL(url, self.location.origin).origin === self.location.origin;
}

function isPageRequest(url) {
  var path = new URL(url).pathname;
  if (path.endsWith('/') || path.endsWith('.html')) return true;
  return path === '' || path === '/index.html';
}

self.addEventListener('fetch', function (event) {
  var url = event.request.url;
  if (event.request.method !== 'GET') return;
  if (!isSameOrigin(url)) return;
  if (url.indexOf('/live2d-widget/') !== -1) return; // 看板娘不走缓存，避免模型陈旧
  if (url.indexOf('/search.xml') !== -1) return;     // 搜索数据始终最新

  if (isPageRequest(url)) {
    // 页面：网络优先，离线回退缓存
    event.respondWith(
      fetch(event.request)
        .then(function (resp) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
          return resp;
        })
        .catch(function () {
          return caches.match(event.request).then(function (hit) {
            return hit || caches.match('/');
          });
        })
    );
  } else {
    // 静态资源：cache-first
    event.respondWith(
      caches.match(event.request).then(function (hit) {
        if (hit) return hit;
        return fetch(event.request).then(function (resp) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
          return resp;
        });
      })
    );
  }
});
