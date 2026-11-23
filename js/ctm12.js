/*
 * Conversión de coordenadas geográficas (WGS84 ≈ MAGNA-SIRGAS) a planas
 * MAGNA-SIRGAS / Origen Nacional (CTM12, EPSG 9377): Transversa de Mercator sobre GRS80,
 * lat0 4°, lon0 −73°, k0 0,9992, FE 5.000.000, FN 2.000.000.
 * Misma serie de Snyder del script _scripts/xl/catalogo_fotos.ps1.
 */
var CTM12 = (function () {
  var A = 6378137.0, F = 1 / 298.257222101, E2 = F * (2 - F), EP2 = E2 / (1 - E2);
  function marc(phi) {
    var e4 = E2 * E2, e6 = e4 * E2;
    return A * ((1 - E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi
      - (3 * E2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * phi)
      + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * phi)
      - (35 * e6 / 3072) * Math.sin(6 * phi));
  }
  function tm(lat, lon, lat0, lon0, k0, FE, FN) {
    var d2r = Math.PI / 180, phi = lat * d2r, lam = lon * d2r, phi0 = lat0 * d2r, lam0 = lon0 * d2r;
    var N = A / Math.sqrt(1 - E2 * Math.pow(Math.sin(phi), 2));
    var T = Math.pow(Math.tan(phi), 2), C = EP2 * Math.pow(Math.cos(phi), 2), Aa = (lam - lam0) * Math.cos(phi);
    var M = marc(phi), M0 = marc(phi0);
    var x = FE + k0 * N * (Aa + (1 - T + C) * Math.pow(Aa, 3) / 6 + (5 - 18 * T + T * T + 72 * C - 58 * EP2) * Math.pow(Aa, 5) / 120);
    var y = FN + k0 * (M - M0 + N * Math.tan(phi) * (Aa * Aa / 2 + (5 - T + 9 * C + 4 * C * C) * Math.pow(Aa, 4) / 24
      + (61 - 58 * T + T * T + 600 * C - 330 * EP2) * Math.pow(Aa, 6) / 720));
    return { este: x, norte: y };
  }
  return {
    desde: function (lat, lon) {
      if (lat == null || lon == null || !isFinite(lat) || !isFinite(lon)) return null;
      var r = tm(lat, lon, 4.0, -73.0, 0.9992, 5000000, 2000000);
      return { este: Math.round(r.este * 100) / 100, norte: Math.round(r.norte * 100) / 100 };
    }
  };
})();
