/*
 * Alertas de volteo y humedecimiento de las pilas (umbrales en la hoja CONFIG; confirmados el 21/11/2026).
 * m:   { T, O2, H, pH, volteo: 'Sí'|'No', humed: 'Sí'|'No' }
 * c:   configuración (T_MAX, T_MIN_ACTIVA, DIAS_FASE_ACTIVA, O2_MIN, H_MIN, H_MAX, PH_MIN, PH_MAX, DIAS_VOLTEO, T_ME_MAX)
 * ctx: { diasProceso, diasDesdeVolteo }
 */
var Alertas = (function () {
  function n(v) {
    if (v === '' || v === null || v === undefined) return null;
    var x = Number(String(v).replace(',', '.'));
    return isFinite(x) ? x : null;
  }
  function f(x) { return String(x).replace('.', ','); }
  var ORDEN = { VOLTEAR: 4, HUMEDECER: 3, REVISAR: 2, RECORDATORIO: 1, AVISO: 1 };

  function evaluar(m, c, ctx) {
    ctx = ctx || {};
    var a = [], T = n(m.T), O2 = n(m.O2), H = n(m.H), pH = n(m.pH);
    var k = function (x, d) { var v = n(c[x]); return v === null ? d : v; };
    var TMAX = k('T_MAX', 65), TMIN = k('T_MIN_ACTIVA', 45), DFA = k('DIAS_FASE_ACTIVA', 30), O2MIN = k('O2_MIN', 10),
      HMIN = k('H_MIN', 40), HMAX = k('H_MAX', 65), PHMIN = k('PH_MIN', 6), PHMAX = k('PH_MAX', 8.5),
      DV = k('DIAS_VOLTEO', 7), TME = k('T_ME_MAX', 45);

    if (T !== null && T > TMAX) a.push({ nivel: 'VOLTEAR', texto: 'Temperatura de ' + f(T) + ' °C, mayor de ' + f(TMAX) + ' °C: voltear.' });
    if (O2 !== null && O2 < O2MIN) a.push({ nivel: 'VOLTEAR', texto: 'O₂ de ' + f(O2) + ' %, menor de ' + f(O2MIN) + ' %: voltear.' });
    if (H !== null && H > HMAX) a.push({ nivel: 'VOLTEAR', texto: 'Humedad de ' + f(H) + ' %, mayor de ' + f(HMAX) + ' %: voltear para airear.' });
    if (H !== null && H < HMIN) a.push({ nivel: 'HUMEDECER', texto: 'Humedad de ' + f(H) + ' %, menor de ' + f(HMIN) + ' %: humedecer con microorganismos eficientes.' });
    var fase = ctx.diasProceso !== null && ctx.diasProceso !== undefined && ctx.diasProceso >= 0 && ctx.diasProceso <= DFA;
    if (T !== null && T < TMIN && fase) a.push({ nivel: 'REVISAR', texto: 'Temperatura de ' + f(T) + ' °C, menor de ' + f(TMIN) + ' °C en fase activa (día ' + ctx.diasProceso + '): revisar la humedad y voltear.' });
    if (pH !== null && (pH < PHMIN || pH > PHMAX)) a.push({ nivel: 'REVISAR', texto: 'pH de ' + f(pH) + ', fuera del rango ' + f(PHMIN) + ' a ' + f(PHMAX) + ': revisar la pila.' });
    if (ctx.diasDesdeVolteo !== null && ctx.diasDesdeVolteo !== undefined && ctx.diasDesdeVolteo > DV && m.volteo !== 'Sí')
      a.push({ nivel: 'RECORDATORIO', texto: ctx.diasDesdeVolteo + ' días sin voltear (máximo ' + DV + '): programar el volteo.' });
    if ((m.volteo === 'Sí' || m.humed === 'Sí') && T !== null && T >= TME)
      a.push({ nivel: 'AVISO', texto: 'Se aplican microorganismos con ' + f(T) + ' °C: por encima de ' + f(TME) + ' °C pierden viabilidad (mueren a 55 °C).' });
    a.sort(function (x, y) { return ORDEN[y.nivel] - ORDEN[x.nivel]; });
    return a;
  }

  function decision(a) {
    if (a.some(function (x) { return x.nivel === 'VOLTEAR'; })) return 'VOLTEAR';
    if (a.some(function (x) { return x.nivel === 'HUMEDECER'; })) return 'HUMEDECER';
    if (a.some(function (x) { return x.nivel === 'REVISAR' || x.nivel === 'RECORDATORIO'; })) return 'REVISAR';
    return 'SIN ALERTA';
  }

  return { evaluar: evaluar, decision: decision, num: n };
})();
