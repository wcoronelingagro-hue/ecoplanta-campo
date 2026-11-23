/*
 * Almacenamiento local en el celular (IndexedDB): funciona sin conexión.
 *   kv           sesión, datos (catálogos, vehículos, configuración) y marcas de sincronización
 *   pendientes   registros con sus fotos que aún no llegan al servidor
 *   enviados     resumen de los últimos registros enviados (sin fotos)
 *   evaluaciones mediciones de las pilas (locales y traídas del servidor) para las alertas
 */
var DB = (function () {
  var db = null;
  function abrir() {
    return new Promise(function (ok, mal) {
      var r = indexedDB.open('ecoplanta_campo', 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        d.createObjectStore('kv');
        d.createObjectStore('pendientes', { keyPath: 'id' });
        d.createObjectStore('enviados', { keyPath: 'id' });
        d.createObjectStore('evaluaciones', { keyPath: 'id' });
      };
      r.onsuccess = function () { db = r.result; ok(db); };
      r.onerror = function () { mal(r.error); };
    });
  }
  function tx(store, modo, fn) {
    return new Promise(function (ok, mal) {
      var t = db.transaction(store, modo), s = t.objectStore(store), res;
      var q = fn(s);
      if (q) q.onsuccess = function () { res = q.result; };
      t.oncomplete = function () { ok(res); };
      t.onerror = function () { mal(t.error); };
      t.onabort = function () { mal(t.error || new Error('Transacción cancelada')); };
    });
  }
  return {
    abrir: abrir,
    leer: function (k) { return tx('kv', 'readonly', function (s) { return s.get(k); }); },
    guardar: function (k, v) { return tx('kv', 'readwrite', function (s) { return s.put(v, k); }); },
    borrarKv: function (k) { return tx('kv', 'readwrite', function (s) { return s.delete(k); }); },
    poner: function (store, v) { return tx(store, 'readwrite', function (s) { return s.put(v); }); },
    quitar: function (store, id) { return tx(store, 'readwrite', function (s) { return s.delete(id); }); },
    todos: function (store) { return tx(store, 'readonly', function (s) { return s.getAll(); }); },
    contar: function (store) { return tx(store, 'readonly', function (s) { return s.count(); }); }
  };
})();
