/*
 * Resumen con gráficas (las mismas de los informes y las planillas):
 *  - Fauna: individuos por especie, registros por grupo biológico y registros por mes y grupo (año).
 *  - Registro fotográfico: registros del mes por tipo de actividad.
 *  - Entradas y salidas: mes por destino y año por mes y destino (m³ o t), con los colores fijos de las planillas.
 *  - Estabilización y maduración: temperatura y O₂ por pila (con los umbrales) y volteos y microorganismos por pila.
 * Gráficas en SVG propio (funcionan sin conexión). Colores: paleta categórica validada, asignada por entidad en orden fijo.
 */
var Resumen = (function () {
  var MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  var MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var SLOT = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
  var GRIS = '#898781';
  /* Mismo orden de grupos de la gráfica histórica del informe de avistamiento */
  var GRUPO_ORDEN = ['Ave', 'Insecto', 'Reptil', 'Mamífero', 'Arácnido', 'Anfibio', 'Pez'];
  /* Colores fijos de las planillas de entradas y salidas */
  var DEST_COLOR = {
    'Compostaje': '#2a78d6', 'Chipeado': '#eb6834', 'Estabilización': '#1baf7a', 'Trómel (Área 1)': '#e87ba4',
    'Área de cultivo': '#eda100', 'Mezcla Área 3 (a pilas)': '#2a78d6', 'Empaque Área 3': '#008300', 'Rechazo del trómel': '#6250d6'
  };
  var cache = { anio: null, datos: null, desde: null };

  function n0(v) { var x = Alertas.num(v); return x === null ? 0 : x; }
  function nn(v) { return Alertas.num(v); }
  function colorGrupo(g) { var i = GRUPO_ORDEN.indexOf(g); return i >= 0 ? SLOT[i] : GRIS; }
  function colorDest(d) { return DEST_COLOR[d] || GRIS; }
  function colorPila(u) { var i = valores('UBICACION').indexOf(u); return i >= 0 && i < 8 ? SLOT[i] : GRIS; }
  function corto(s, k) { s = String(s); return s.length > k ? s.slice(0, k - 1) + '…' : s; }
  function niceMax(v) {
    if (!(v > 0)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }

  /* ---------- Normalización de filas (servidor, pendientes y evaluaciones locales) ---------- */
  function normFoto(r) { return { id: r.id, fecha: String(r.fecha || ''), tipo: r.tipo_actividad || '', especie: r.especie_o_actividad || '', grupo: r.grupo || '', ind: n0(r.individuos) }; }
  function medidas(r, campoCant) {
    var v = nn(r['N.° de viajes']), c = nn(r['Capacidad de la volqueta (m³)']), q = n0(r[campoCant]), u = r.Unidad;
    var m3 = v && c ? v * c : (u === 'm³' ? q : 0);
    var t = u === 't' ? q : (u === 'kg' ? q / 1000 : 0);
    var sacos = nn(r['N.° de sacos']), kg = nn(r['Peso por saco (kg)']);
    if (sacos && kg) t += sacos * kg / 1000;
    return { m3: m3, t: t };
  }
  function normEntrada(r) { var m = medidas(r, 'Cantidad'); return { id: r.id, fecha: String(r['Fecha de ingreso'] || ''), destino: r.Destino || 'Sin destino', m3: m.m3, t: m.t, rechazado: r['Recepción'] === 'Rechazado' }; }
  function normSalida(r) { var m = medidas(r, 'Cantidad pesada en báscula'); return { id: r.id, fecha: String(r['Fecha de salida'] || ''), destino: r.Destino || 'Sin destino', m3: m.m3, t: m.t }; }
  function normEval(r) {
    var g = function (k1, k2) { return r[k1] !== undefined ? r[k1] : r[k2]; };
    return {
      id: r.id, fecha: String(g('Fecha de evaluación', 'fecha') || ''), hora: String(r.hora || ''),
      ubic: g('Ubicación (pila de MO, bahía o pila de la línea B)', 'ubicacion') || '', lote: g('Lote o pila', 'lote') || '',
      T: nn(g('Temperatura del lote (°C)', 'T')), O2: nn(g('O₂ (%) (oxímetro)', 'O2')), H: nn(g('Humedad (%)', 'H')),
      volteo: g('Volteo realizado hoy (Sí / No)', 'volteo'), meV: n0(g('me_volteo_insumo_L', 'meV')),
      humed: g('humedecimiento (Sí / No)', 'humed'), meH: n0(g('me_humedecimiento_insumo_L', 'meH'))
    };
  }

  async function cargar(anio, forzar) {
    var datos = null, desde = null;
    if (!forzar && cache.anio === anio && cache.datos) return cache;
    if (navigator.onLine || API.demo) {
      try { datos = await API.resumen(S.sesion.token, anio); desde = Date.now(); await DB.guardar('resumen_' + anio, { t: desde, d: datos }); }
      catch (e) { if (e.codigo === 'SESION') toast(e.message, 'error'); }
    }
    if (!datos) { var c = await DB.leer('resumen_' + anio); if (c) { datos = c.d; desde = c.t; } }
    datos = datos || { fotos: [], entradas: [], salidas: [], evaluaciones: [] };
    var R = {
      fotos: datos.fotos.map(normFoto), entradas: datos.entradas.map(normEntrada),
      salidas: datos.salidas.map(normSalida), evals: datos.evaluaciones.map(normEval)
    };
    var ids = {};
    ['fotos', 'entradas', 'salidas', 'evals'].forEach(function (k) { R[k].forEach(function (x) { ids[x.id] = 1; }); });
    // lo que este celular aún no ha enviado también cuenta
    (await DB.todos('pendientes')).forEach(function (p) {
      if (ids[p.id]) return;
      var r = Object.assign({ id: p.id }, p.data);
      if (p.tipo === 'foto') R.fotos.push(normFoto(r));
      else if (p.tipo === 'entrada') R.entradas.push(normEntrada(r));
      else if (p.tipo === 'salida') R.salidas.push(normSalida(r));
      else if (p.tipo === 'evaluacion') R.evals.push(normEval(r));
      ids[p.id] = 1;
    });
    (await DB.todos('evaluaciones')).concat(S.datos.evaluaciones || []).forEach(function (e) {
      if (!ids[e.id] && String(e.fecha).indexOf(anio) === 0) { R.evals.push(normEval(e)); ids[e.id] = 1; }
    });
    ['fotos', 'entradas', 'salidas', 'evals'].forEach(function (k) { R[k] = R[k].filter(function (x) { return x.fecha.indexOf(anio) === 0; }); });
    cache = { anio: anio, datos: R, desde: desde };
    return cache;
  }

  /* ---------- Gráficas SVG ---------- */
  var W = 340;
  function vacio(txt) { return '<p class="vacio">' + (txt || 'Sin datos en el período.') + '</p>'; }
  function barraFin(x, y, w, h, r) {   // barra horizontal con el extremo de datos redondeado
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    return 'M' + x + ' ' + y + 'h' + (w - r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + (h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + (-r) + ' ' + r + 'h' + (r - w) + 'z';
  }
  function barraTope(x, y, w, h, r) {  // columna con el tope redondeado
    r = Math.max(0, Math.min(r, w / 2, h));
    return 'M' + x + ' ' + (y + h) + 'v' + (r - h) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + (-r) + 'h' + (w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + (h - r) + 'z';
  }
  function leyenda(items) {
    return '<div class="leyenda">' + items.map(function (i) { return '<span><i style="background:' + i.color + '"></i>' + esc(i.nombre) + '</span>'; }).join('') + '</div>';
  }
  function tabla(enc, filas) {
    return '<details class="ver-tabla"><summary>Ver tabla</summary><table class="tabla"><thead><tr>' + enc.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + filas.map(function (f) { return '<tr>' + f.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></details>';
  }
  function tarjeta(titulo, sub, cuerpo) {
    return '<section class="graf"><h4>' + esc(titulo) + '</h4>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') + cuerpo + '</section>';
  }

  /* items: [{etq, valor, color, txt}] */
  function barrasH(items, unidad) {
    if (!items.length) return vacio();
    var etqW = 128, valW = 58, bh = 16, gap = 9, x0 = etqW + 6, ancho = W - x0 - valW;
    var max = Math.max.apply(null, items.map(function (i) { return i.valor; })) || 1;
    var H = items.length * (bh + gap) + 2;
    var s = '<svg class="svg" viewBox="0 0 ' + W + ' ' + H + '" role="img">';
    items.forEach(function (it, k) {
      var y = k * (bh + gap) + 2, w = Math.max(2, it.valor / max * ancho);
      var tip = it.etq + ': ' + fmt(it.valor, 2) + (unidad ? ' ' + unidad : '') + (it.txt ? ' · ' + it.txt : '');
      s += '<text x="' + etqW + '" y="' + (y + bh / 2 + 4) + '" text-anchor="end" class="t-etq">' + esc(corto(it.etq, 24)) + '</text>' +
        '<path d="' + barraFin(x0, y, w, bh, 4) + '" fill="' + it.color + '"/>' +
        '<rect x="0" y="' + (y - gap / 2) + '" width="' + W + '" height="' + (bh + gap) + '" fill="transparent" data-tip="' + esc(tip) + '"/>' +
        '<text x="' + (x0 + w + 5) + '" y="' + (y + bh / 2 + 4) + '" class="t-val">' + fmt(it.valor, 1) + (it.txt ? ' (' + it.txt + ')' : '') + '</text>';
    });
    return s + '</svg>';
  }

  /* series: [{nombre, color, v:[12]}] apiladas por mes */
  function columnas(series, unidad, mesSel) {
    var tot = MESES.map(function (_, m) { return series.reduce(function (a, s) { return a + s.v[m]; }, 0); });
    if (!tot.some(function (x) { return x > 0; })) return vacio();
    var H = 210, pl = 36, pr = 6, pt = 16, pb = 22, pw = W - pl - pr, ph = H - pt - pb, paso = pw / 12, cw = Math.min(18, paso * 0.62);
    var max = niceMax(Math.max.apply(null, tot)), y = function (v) { return pt + ph - v / max * ph; };
    var s = '<svg class="svg" viewBox="0 0 ' + W + ' ' + H + '" role="img">';
    for (var g = 0; g <= 4; g++) {
      var gv = max * g / 4, gy = y(gv);
      s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + gy + '" y2="' + gy + '" class="' + (g === 0 ? 'eje' : 'rejilla') + '"/>' +
        '<text x="' + (pl - 5) + '" y="' + (gy + 3) + '" text-anchor="end" class="t-eje">' + fmt(gv, gv < 10 ? 1 : 0) + '</text>';
    }
    MESES.forEach(function (mn, m) {
      var cx = pl + paso * m + (paso - cw) / 2, base = 0, act = series.filter(function (q) { return q.v[m] > 0; });
      act.forEach(function (q, k) {
        var h = q.v[m] / max * ph, yy = y(base + q.v[m]), alto = k < act.length - 1 ? Math.max(0.5, h - 2) : h;   // 2 px de separación entre segmentos
        var tip = mn + ' · ' + q.nombre + ': ' + fmt(q.v[m], 2) + ' ' + unidad;
        s += (k === act.length - 1 ? '<path d="' + barraTope(cx, yy, cw, alto, 3) + '" fill="' + q.color + '" data-tip="' + esc(tip) + '"/>'
          : '<rect x="' + cx + '" y="' + (yy + (h - alto)) + '" width="' + cw + '" height="' + alto + '" fill="' + q.color + '" data-tip="' + esc(tip) + '"/>');
        base += q.v[m];
      });
      if (tot[m] > 0) s += '<text x="' + (cx + cw / 2) + '" y="' + (y(tot[m]) - 4) + '" text-anchor="middle" class="t-val">' + fmt(tot[m], tot[m] < 10 ? 1 : 0) + '</text>';
      s += '<text x="' + (cx + cw / 2) + '" y="' + (H - 6) + '" text-anchor="middle" class="t-eje' + (m === mesSel ? ' sel' : '') + '">' + mn.charAt(0) + '</text>';
    });
    return s + '</svg>' + leyenda(series.filter(function (q) { return q.v.some(function (x) { return x > 0; }); }));
  }

  /* series: [{nombre, color, p:[{d, y, txt}]}] en días del mes; refs: [{y, etq}] */
  function lineas(series, diasMes, unidad, refs) {
    var vals = [];
    series.forEach(function (q) { q.p.forEach(function (p) { vals.push(p.y); }); });
    if (!vals.length) return vacio();
    refs.forEach(function (r) { vals.push(r.y); });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), pad = (hi - lo) * 0.08 || 2;
    var pasoY = niceMax((hi - lo + 2 * pad) / 4);
    lo = Math.max(0, Math.floor((lo - pad) / pasoY) * pasoY); hi = Math.ceil((hi + pad) / pasoY) * pasoY;
    var nTicks = Math.round((hi - lo) / pasoY);
    var H = 200, pl = 32, pr = 34, pt = 10, pb = 22, pw = W - pl - pr, ph = H - pt - pb;
    var x = function (d) { return pl + (d - 1) / Math.max(1, diasMes - 1) * pw; }, y = function (v) { return pt + ph - (v - lo) / (hi - lo) * ph; };
    var s = '<svg class="svg" viewBox="0 0 ' + W + ' ' + H + '" role="img">';
    for (var g = 0; g <= nTicks; g++) {
      var gv = lo + pasoY * g, gy = y(gv);
      s += '<line x1="' + pl + '" x2="' + (pl + pw) + '" y1="' + gy + '" y2="' + gy + '" class="' + (g === 0 ? 'eje' : 'rejilla') + '"/>' +
        '<text x="' + (pl - 5) + '" y="' + (gy + 3) + '" text-anchor="end" class="t-eje">' + fmt(gv, pasoY % 1 ? 1 : 0) + '</text>';
    }
    [1, 5, 10, 15, 20, 25, diasMes].forEach(function (d) { s += '<text x="' + x(d) + '" y="' + (H - 6) + '" text-anchor="middle" class="t-eje">' + d + '</text>'; });
    refs.forEach(function (r) {
      s += '<line x1="' + pl + '" x2="' + (pl + pw) + '" y1="' + y(r.y) + '" y2="' + y(r.y) + '" class="ref"/>' +
        '<text x="' + (pl + pw + 3) + '" y="' + (y(r.y) + 3) + '" class="t-ref">' + esc(r.etq) + '</text>';
    });
    series.forEach(function (q) {
      if (q.p.length > 1) s += '<polyline fill="none" stroke="' + q.color + '" stroke-width="2" stroke-linejoin="round" points="' + q.p.map(function (p) { return x(p.d) + ',' + y(p.y); }).join(' ') + '"/>';
      q.p.forEach(function (p) {
        s += '<circle cx="' + x(p.d) + '" cy="' + y(p.y) + '" r="4" fill="' + q.color + '" stroke="#fff" stroke-width="2"/>' +
          '<circle cx="' + x(p.d) + '" cy="' + y(p.y) + '" r="11" fill="transparent" data-tip="' + esc(q.nombre + ' · día ' + p.d + ': ' + fmt(p.y, 1) + ' ' + unidad + (p.txt ? ' · ' + p.txt : '')) + '"/>';
      });
    });
    return s + '</svg>' + leyenda(series);
  }

  /* ---------- Vista ---------- */
  async function vista() {
    var hoyM = hoy().slice(0, 7);
    pantalla('Resumen y gráficas',
      '<div class="tarjeta filtros"><label class="campo"><span>Mes</span><input type="month" id="rMes" value="' + hoyM + '" max="' + hoyM + '"></label>' +
      campo('Unidad (entradas y salidas)', opcionesRadio('rUni', ['m³', 't'], 'm³')) +
      '<button class="btn sec" id="rAct">Actualizar</button></div><div id="rCuerpo"><p class="nota">Cargando…</p></div>', true);
    var pintarYa = function (forzar) { pintar($('#rMes').value || hoyM, ($('input[name="rUni"]:checked') || {}).value || 'm³', forzar); };
    $('#rMes').onchange = function () { pintarYa(false); };
    $$('input[name="rUni"]').forEach(function (r) { r.onchange = function () { pintarYa(false); }; });
    $('#rAct').onclick = function () { pintarYa(true); };
    pintarYa(true);
  }

  async function pintar(mes, uni, forzar) {
    var anio = mes.slice(0, 4), mi = Number(mes.slice(5, 7)) - 1, c = await cargar(anio, forzar), R = c.datos;
    var enMes = function (x) { return x.fecha.indexOf(mes) === 0; }, mesDe = function (x) { return Number(x.fecha.slice(5, 7)) - 1; };
    var periodo = MESES_L[mi] + ' de ' + anio, clave = uni === 't' ? 't' : 'm3';
    var fotosMes = R.fotos.filter(enMes), fauna = R.fotos.filter(function (x) { return /fauna silvestre/i.test(x.tipo); });
    var faunaMes = fauna.filter(enMes);
    var ent = R.entradas.filter(function (x) { return !x.rechazado; }), entMes = ent.filter(enMes), sal = R.salidas, salMes = sal.filter(enMes);
    var evMes = R.evals.filter(enMes);
    var suma = function (arr, k) { return arr.reduce(function (a, x) { return a + (x[k] || 0); }, 0); };
    var porClave = function (arr, kf, kv) { var o = {}; arr.forEach(function (x) { o[x[kf]] = (o[x[kf]] || 0) + (kv ? x[kv] : 1); }); return o; };
    var ordenar = function (o) { return Object.keys(o).map(function (k) { return { k: k, v: o[k] }; }).sort(function (a, b) { return b.v - a.v; }); };

    // indicadores
    var kpi = function (v, et) { return '<div class="kpi"><b>' + v + '</b><span>' + et + '</span></div>'; };
    var h = '<div class="kpis">' +
      kpi(fmt(fotosMes.length, 0), 'registros fotográficos') +
      kpi(fmt(suma(faunaMes, 'ind'), 0), 'individuos de fauna') +
      kpi(fmt(suma(entMes, clave), 1) + ' ' + uni, 'entradas') +
      kpi(fmt(suma(salMes, clave), 1) + ' ' + uni, 'salidas') +
      kpi(fmt(evMes.filter(function (e) { return e.volteo === 'Sí'; }).length, 0), 'volteos') +
      kpi(fmt(suma(evMes, 'meV') + suma(evMes, 'meH'), 1) + ' L', 'microorganismos aplicados') + '</div>';
    if (c.desde) h += '<p class="nota">Datos del servidor al ' + new Date(c.desde).toLocaleString('es-CO') + ', más lo pendiente por enviar de este celular.</p>';

    // 1. Registro fotográfico por tipo de actividad
    var porTipo = ordenar(porClave(fotosMes, 'tipo'));
    h += '<h3>Registro fotográfico</h3>' + tarjeta('Registros por tipo de actividad – ' + periodo, null,
      barrasH(porTipo.map(function (x) { return { etq: x.k, valor: x.v, color: SLOT[0] }; }), 'registros') +
      tabla(['Tipo de actividad', 'Registros'], porTipo.map(function (x) { return [x.k, x.v]; })));

    // 2. Individuos por especie (color por grupo)
    var esp = {}; faunaMes.forEach(function (x) { var k = x.especie; esp[k] = esp[k] || { v: 0, g: x.grupo, n: 0 }; esp[k].v += x.ind; esp[k].n++; });
    var espL = Object.keys(esp).map(function (k) { return { etq: k, valor: esp[k].v, color: colorGrupo(esp[k].g), g: esp[k].g, n: esp[k].n }; })
      .sort(function (a, b) { return GRUPO_ORDEN.indexOf(a.g) - GRUPO_ORDEN.indexOf(b.g) || b.valor - a.valor; });
    var gruposMes = GRUPO_ORDEN.filter(function (g) { return espL.some(function (e) { return e.g === g; }); });
    h += tarjeta('Individuos registrados por especie – ' + periodo, 'Fauna silvestre (avistamiento); color según el grupo biológico',
      barrasH(espL, 'individuos') + (espL.length ? leyenda(gruposMes.map(function (g) { return { nombre: g, color: colorGrupo(g) }; })) : '') +
      tabla(['Especie', 'Grupo', 'Registros', 'Individuos'], espL.map(function (e) { return [e.etq, e.g, e.n, e.valor]; })));

    // 3. Registros por grupo biológico (mes)
    var porG = porClave(faunaMes, 'grupo'), totG = faunaMes.length;
    var gL = GRUPO_ORDEN.concat(Object.keys(porG).filter(function (g) { return GRUPO_ORDEN.indexOf(g) < 0; })).filter(function (g) { return porG[g]; })
      .map(function (g) { return { etq: g || 'Sin grupo', valor: porG[g], color: colorGrupo(g), txt: fmt(porG[g] / totG * 100, 0) + ' %' }; });
    h += tarjeta('Registros por grupo biológico – ' + periodo, null, barrasH(gL, 'registros') +
      tabla(['Grupo', 'Registros', '%'], gL.map(function (g) { return [g.etq, g.valor, g.txt]; })));

    // 4. Registros de fauna por mes y grupo (año)
    var gAnio = GRUPO_ORDEN.filter(function (g) { return fauna.some(function (x) { return x.grupo === g; }); });
    var serF = gAnio.map(function (g) { var v = MESES.map(function () { return 0; }); fauna.forEach(function (x) { if (x.grupo === g) v[mesDe(x)]++; }); return { nombre: g, color: colorGrupo(g), v: v }; });
    h += tarjeta('Registros de fauna silvestre por mes y grupo biológico – ' + anio, null, columnas(serF, 'registros', mi) +
      tabla(['Mes'].concat(gAnio), MESES.map(function (mn, m) { return [mn].concat(serF.map(function (q) { return q.v[m]; })); })));

    // 5-6. Entradas
    var destE = valores('DESTINO_ENTRADA');
    var serie = function (arr, dests) {
      var ds = dests.concat(arr.map(function (x) { return x.destino; }).filter(function (d, i, a) { return dests.indexOf(d) < 0 && a.indexOf(d) === i; }));
      return ds.map(function (d) { var v = MESES.map(function () { return 0; }); arr.forEach(function (x) { if (x.destino === d) v[mesDe(x)] += x[clave]; }); return { nombre: d, color: colorDest(d), v: v }; });
    };
    var mesPorDest = function (arr, dests) {
      var o = porClave(arr, 'destino', clave);
      return dests.concat(Object.keys(o).filter(function (d) { return dests.indexOf(d) < 0; })).filter(function (d) { return o[d] > 0; })
        .map(function (d) { return { etq: d, valor: o[d], color: colorDest(d) }; });
    };
    var eM = mesPorDest(entMes, destE), eA = serie(ent, destE);
    h += '<h3>Planilla de entradas</h3>' +
      tarjeta('Entradas del mes por destino – ' + periodo, uni + ' · sin las entregas rechazadas', barrasH(eM, uni) + tabla(['Destino', uni], eM.map(function (x) { return [x.etq, fmt(x.valor, 2)]; }))) +
      tarjeta('Entradas del año por mes y destino – ' + anio, uni, columnas(eA, uni, mi) +
        tabla(['Mes'].concat(eA.map(function (q) { return q.nombre; })), MESES.map(function (mn, m) { return [mn].concat(eA.map(function (q) { return fmt(q.v[m], 2); })); })));

    // 7-8. Salidas
    var destS = valores('DESTINO_SALIDA'), sM = mesPorDest(salMes, destS), sA = serie(sal, destS);
    h += '<h3>Planilla de salidas</h3>' +
      tarjeta('Salidas del mes por destino – ' + periodo, uni, barrasH(sM, uni) + tabla(['Destino', uni], sM.map(function (x) { return [x.etq, fmt(x.valor, 2)]; }))) +
      tarjeta('Salidas del año por mes y destino – ' + anio, uni, columnas(sA, uni, mi) +
        tabla(['Mes'].concat(sA.map(function (q) { return q.nombre; })), MESES.map(function (mn, m) { return [mn].concat(sA.map(function (q) { return fmt(q.v[m], 2); })); })));

    // 9-11. Estabilización y maduración
    var diasMes = new Date(Number(anio), mi + 1, 0).getDate();
    var pilas = valores('UBICACION').concat(evMes.map(function (e) { return e.ubic; }).filter(function (u, i, a) { return u && valores('UBICACION').indexOf(u) < 0 && a.indexOf(u) === i; }));
    var serieP = function (k) {
      return pilas.map(function (u) {
        var p = evMes.filter(function (e) { return e.ubic === u && e[k] !== null; }).sort(function (a, b) { return (a.fecha + a.hora).localeCompare(b.fecha + b.hora); })
          .map(function (e) { return { d: Number(e.fecha.slice(8, 10)), y: e[k], txt: (e.lote ? 'lote ' + e.lote : '') + (e.volteo === 'Sí' ? ' · volteo' : '') }; });
        return { nombre: u.replace(' (Área 2)', ''), color: colorPila(u), p: p };
      }).filter(function (q) { return q.p.length; });
    };
    var sT = serieP('T'), sO = serieP('O2');
    h += '<h3>Estabilización y maduración</h3>' +
      tarjeta('Temperatura del lote por pila – ' + periodo, 'Líneas punteadas: voltear por encima de ' + cfgN('T_MAX', 65) + ' °C; revisar por debajo de ' + cfgN('T_MIN_ACTIVA', 45) + ' °C en fase activa',
        lineas(sT, diasMes, '°C', [{ y: cfgN('T_MAX', 65), etq: cfgN('T_MAX', 65) + ' °C' }, { y: cfgN('T_MIN_ACTIVA', 45), etq: cfgN('T_MIN_ACTIVA', 45) + ' °C' }])) +
      tarjeta('O₂ por pila – ' + periodo, 'Línea punteada: voltear por debajo de ' + cfgN('O2_MIN', 10) + ' %',
        lineas(sO, diasMes, '%', [{ y: cfgN('O2_MIN', 10), etq: cfgN('O2_MIN', 10) + ' %' }]));
    var filasP = pilas.map(function (u) {
      var e = evMes.filter(function (x) { return x.ubic === u; });
      return [u.replace(' (Área 2)', ''), e.length, e.filter(function (x) { return x.volteo === 'Sí'; }).length, fmt(suma(e, 'meV'), 1),
        e.filter(function (x) { return x.humed === 'Sí'; }).length, fmt(suma(e, 'meH'), 1)];
    }).filter(function (f) { return f[1] > 0; });
    h += tarjeta('Volteos y microorganismos por pila – ' + periodo, null, filasP.length ?
      '<div class="desliza"><table class="tabla num"><thead><tr><th>Pila</th><th>Medi&shy;ciones</th><th>Vol&shy;teos</th><th>ME en volteos (L)</th><th>Humede&shy;cimientos</th><th>ME en humedec. (L)</th></tr></thead><tbody>' +
      filasP.map(function (f) { return '<tr>' + f.map(function (x) { return '<td>' + esc(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="nota">ME: microorganismos eficientes (insumo, sin el agua).</p>' : vacio());

    $('#rCuerpo').innerHTML = h;
  }

  /* ---------- Información al tocar o pasar sobre una marca ---------- */
  function activarTip() {
    var tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; document.body.appendChild(tip);
    var mostrar = function (e) {
      var el = e.target.closest && e.target.closest('[data-tip]');
      if (!el) { tip.hidden = true; return; }
      tip.textContent = el.getAttribute('data-tip'); tip.hidden = false;
      var x = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, e.clientX - tip.offsetWidth / 2));
      tip.style.left = x + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 14) + 'px';
    };
    document.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') mostrar(e); });
    document.addEventListener('click', mostrar);
    window.addEventListener('scroll', function () { tip.hidden = true; }, { passive: true });
  }
  activarTip();

  return { vista: vista };
})();
