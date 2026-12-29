/* Funciona offline: tenta a rede primeiro e, sem internet (ou com ela lenta demais), usa a última cópia guardada. */
var C = 'goldenhour-v6';
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(function (c) {
    return c.addAll(['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'lib/pdf.min.js', 'lib/pdf.worker.min.js']);
  }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  var net = fetch(e.request).then(function (r) {
    if (r.ok) { var cp = r.clone(); e.waitUntil(caches.open(C).then(function (c) { return c.put(e.request, cp); })); }
    return r;
  });
  function saved() {
    return caches.match(e.request, { ignoreSearch: true }).then(function (r) {
      return r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined);
    });
  }
  /* rede ruim: depois de 4 s mostra a cópia guardada, se houver */
  var slow = new Promise(function (ok) { setTimeout(function () { saved().then(function (r) { if (r) ok(r); }); }, 4000); });
  e.respondWith(Promise.race([net, slow]).catch(function () { return saved().then(function (r) { return r || Response.error(); }); }));
});
