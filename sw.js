/* Service worker: guarda la app en el celular para que abra sin conexión.
   Al publicar cambios, subir el número de VERSION para que los celulares descarguen la nueva. */
var VERSION = 'ecoplanta-campo-0.3.0';
var ARCHIVOS = ['./', 'index.html', 'manifest.json', 'css/app.css', 'js/config.js', 'js/catalogos_base.js', 'js/ctm12.js',
  'js/alertas.js', 'js/db.js', 'js/api.js', 'js/resumen.js', 'js/admin.js', 'js/revision.js', 'js/app.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/logo_ecoplanta.png', 'img/fondo.svg', 'img/hojas.svg'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(ARCHIVOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;   // el servidor de datos nunca se guarda en caché
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    if (r) return r;
    return fetch(e.request).catch(function () {
      if (e.request.mode === 'navigate') return caches.match('index.html');
    });
  }));
});
