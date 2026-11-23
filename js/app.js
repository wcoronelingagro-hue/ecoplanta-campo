/*
 * ECOPLANTA Campo – App de registro fotográfico y planillas del área de compostaje.
 * Funciona sin conexión: todo se guarda en el celular y se envía al sincronizar.
 */
'use strict';

var S = { sesion: null, datos: null, gps: null, watch: null, sinc: false, vista: 'inicio', fotos: [], sucio: false, vehPend: [], nPend: 0 };

/* ============================ UTILIDADES ============================ */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function dos(n) { return String(n).padStart(2, '0'); }
function hoy(d) { d = d || new Date(); return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); }
function horaHM(d) { d = d || new Date(); return dos(d.getHours()) + ':' + dos(d.getMinutes()); }
function horaHMS(d) { d = d || new Date(); return horaHM(d) + ':' + dos(d.getSeconds()); }
function ahoraTxt() { return hoy() + ' ' + horaHMS(); }
function uid() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
}
function diasEntre(a, b) {
  if (!a || !b) return null;
  var x = new Date(String(a).slice(0, 10) + 'T00:00:00'), y = new Date(String(b).slice(0, 10) + 'T00:00:00');
  if (isNaN(x) || isNaN(y)) return null;
  return Math.round((y - x) / 86400000);
}
function fmt(n, dec) {
  if (n === null || n === undefined || n === '' || !isFinite(Number(n))) return '—';
  return Number(n).toLocaleString('es-CO', { maximumFractionDigits: dec == null ? 1 : dec });
}
function fechaLarga(iso) { if (!iso) return '—'; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }
function lista(n) { return (S.datos.catalogos || []).filter(function (r) { return r[0] === n; }); }
function valores(n) { return lista(n).map(function (r) { return r[1]; }); }
function fila(n, v) { return lista(n).find(function (r) { return r[1] === v; }) || null; }
function cfg(k, d) { var v = (S.datos.config || {})[k]; return v === undefined || v === '' ? d : v; }
function cfgN(k, d) { var v = Alertas.num(cfg(k, d)); return v === null ? d : v; }
function vehiculos() {
  var m = {};
  (S.datos.vehiculos || []).forEach(function (v) { m[String(v[0]).toUpperCase()] = { placa: String(v[0]).toUpperCase(), cap: Number(v[1]), obs: v[2] || '' }; });
  S.vehPend.forEach(function (v) { m[v.placa] = v; });
  return Object.keys(m).sort().map(function (k) { return m[k]; });
}
function capacidadDe(placa) { var v = vehiculos().find(function (x) { return x.placa === placa; }); return v ? v.cap : null; }
/* Coordenadas como en la ficha MFS-1: 5° 6'25.75"N; 72°25'1.93"O */
function gms(lat, lon) {
  var f = function (v, pos, neg) {
    var a = Math.abs(v), g = Math.floor(a), mf = (a - g) * 60, m = Math.floor(mf), s = (mf - m) * 60;
    if (s >= 59.995) { s = 0; m++; } if (m >= 60) { m = 0; g++; }
    return g + '°' + (m < 10 ? ' ' : '') + m + "'" + s.toFixed(2) + '"' + (v >= 0 ? pos : neg);
  };
  return f(lat, 'N', 'S') + '; ' + f(lon, 'E', 'O');
}
function normPlaca(p) { return String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

function toast(msg, tipo) {
  var t = $('#aviso');
  t.textContent = msg; t.className = 'toast ' + (tipo || ''); t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, tipo === 'error' ? 6000 : 3500);
}

/* ---------- Constructores de formulario ---------- */
function campo(et, ctrl, o) {
  o = o || {};
  return '<label class="campo' + (o.cls ? ' ' + o.cls : '') + '"' + (o.id ? ' id="' + o.id + '"' : '') + (o.hidden ? ' hidden' : '') + '>' +
    '<span>' + et + (o.req ? ' <b class="req">*</b>' : '') + '</span>' + ctrl + (o.ayuda ? '<small>' + o.ayuda + '</small>' : '') + '</label>';
}
function sel(name, items, o) {
  o = o || {};
  return '<select name="' + name + '"' + (o.req ? ' required' : '') + '>' + (o.vacio === false ? '' : '<option value="">— Seleccione —</option>') +
    items.map(function (v) { return '<option' + (v === o.val ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select>';
}
function inp(name, o) {
  o = o || {};
  var t = o.type || 'text', a = '';
  if (t === 'number') a += ' inputmode="decimal" step="' + (o.step || 'any') + '"' + (o.min != null ? ' min="' + o.min + '"' : '');
  if (o.list) a += ' list="' + o.list + '"';
  if (o.ph) a += ' placeholder="' + esc(o.ph) + '"';
  if (o.req) a += ' required';
  if (o.ro) a += ' readonly';
  if (o.mayus) a += ' autocapitalize="characters"';
  return '<input name="' + name + '" type="' + t + '"' + a + ' value="' + esc(o.val == null ? '' : o.val) + '">';
}
function area(name, o) { o = o || {}; return '<textarea name="' + name + '" rows="3"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + '>' + esc(o.val || '') + '</textarea>'; }
function siNo(name, val) {
  return '<div class="seg" data-name="' + name + '">' + ['Sí', 'No'].map(function (v) {
    return '<label><input type="radio" name="' + name + '" value="' + v + '"' + (v === val ? ' checked' : '') + '><span>' + v + '</span></label>';
  }).join('') + '</div>';
}
function opcionesRadio(name, items, val) {
  return '<div class="seg" data-name="' + name + '">' + items.map(function (v) {
    return '<label><input type="radio" name="' + name + '" value="' + esc(v) + '"' + (v === val ? ' checked' : '') + '><span>' + esc(v) + '</span></label>';
  }).join('') + '</div>';
}
function datalist(id, items) { return '<datalist id="' + id + '">' + items.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>'; }
function leer(form) {
  var o = {};
  $$('input,select,textarea', form).forEach(function (el) {
    if (!el.name || el.disabled || el.closest('[hidden]')) return;
    if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; else if (!(el.name in o)) o[el.name] = ''; return; }
    if (el.type === 'file') return;
    o[el.name] = String(el.value).trim();
  });
  return o;
}
function setV(form, name, v) { var el = form.elements[name]; if (el && !el.length) el.value = v; else if (el && el.length) $$('input[name="' + name + '"]', form).forEach(function (r) { r.checked = r.value === v; }); }
function exigir(form, campos) {
  var faltan = [];
  $$('.campo', form).forEach(function (c) { c.classList.remove('falta'); });
  campos.forEach(function (c) {
    var v = c[1];
    if (v === undefined || v === null || String(v).trim() === '') {
      faltan.push(c[0]);
      var el = form.elements[c[2] || ''];
      var cont = el && (el.length ? el[0] : el);
      if (cont && cont.closest) { var l = cont.closest('.campo'); if (l) l.classList.add('falta'); }
    }
  });
  if (faltan.length) { toast('Falta: ' + faltan.join(', ') + '.', 'error'); return false; }
  return true;
}

/* ============================ NAVEGACIÓN ============================ */
var VISTAS = {};
function ir(v, p) { history.pushState({ v: v, p: p || null }, ''); mostrar(v, p); }
function mostrar(v, p) {
  detenerGPS();
  S.fotos.forEach(function (f) { try { URL.revokeObjectURL(f.url); } catch (e) { } });
  S.fotos = []; S.sucio = false; S.vista = v;
  window.scrollTo(0, 0);
  (VISTAS[v] || VISTAS.inicio)(p);
}
window.addEventListener('popstate', function (e) {
  if (S.sucio && !confirm('¿Salir sin guardar este registro?')) { history.pushState({ v: S.vista }, ''); return; }
  var st = e.state || { v: 'inicio' };
  if (!S.sesion) return VISTAS.login();
  mostrar(st.v, st.p);
});
function pantalla(titulo, html, atras) {
  $('#titulo').textContent = titulo;
  $('#btnAtras').hidden = !atras;
  $('#vista').innerHTML = html;
}

/* ============================ RED Y SINCRONIZACIÓN ============================ */
function actualizarRed() {
  var c = $('#estadoRed');
  var en = navigator.onLine;
  c.textContent = (API.demo ? 'Demo · ' : '') + (en ? 'En línea' : 'Sin conexión') + (S.nPend ? ' · ' + S.nPend + ' por enviar' : '');
  c.className = 'chip ' + (en ? 'on' : 'off') + (S.sinc ? ' girando' : '');
}
async function actualizarContador() {
  var p = await DB.todos('pendientes');
  S.nPend = p.length;
  S.vehPend = p.filter(function (x) { return x.tipo === 'vehiculo'; }).map(function (x) { return { placa: x.data.placa, cap: Number(x.data.capacidad_m3), obs: x.data.observacion || '' }; });
  actualizarRed();
  var b = $('#nPendInicio'); if (b) b.textContent = S.nPend;
}
function blobB64(blob) {
  return new Promise(function (ok, mal) {
    var r = new FileReader();
    r.onload = function () { ok(String(r.result).split(',')[1]); };
    r.onerror = function () { mal(r.error); };
    r.readAsDataURL(blob);
  });
}
async function sincronizar(manual) {
  if (S.sinc || !S.sesion) return;
  if (!navigator.onLine && !API.demo) { if (manual) toast('Sin conexión. Los registros siguen guardados en el celular.'); return; }
  S.sinc = true; actualizarRed();
  var enviados = 0, conError = 0;
  try {
    var pend = (await DB.todos('pendientes')).sort(function (a, b) { return a.creado - b.creado; });
    for (var i = 0; i < pend.length; i++) {
      var p = pend[i];
      if (p.usuario !== S.sesion.perfil.usuario) continue;   // cada quien envía (y firma) solo lo suyo
      try {
        for (var j = 0; j < p.fotos.length; j++) {
          var f = p.fotos[j];
          if (f.url) continue;
          var r = await API.foto(S.sesion.token, { id: p.id, n: f.n, nombre: f.nombre, carpeta: f.carpeta, fecha: f.fecha, mime: 'image/jpeg', base64: await blobB64(f.blob), meta: f.metaTxt });
          f.url = r.url; f.blob = null;
          await DB.poner('pendientes', p);
        }
        var data = Object.assign({}, p.data);
        if (p.fotos.length) {
          data[p.campoFotos || 'fotos'] = p.fotos.map(function (f) { return f.url; }).join(' | ');
          if (p.tipo === 'foto') data.fotos_ctm12 = p.fotos.map(function (f) {
            return f.n + ': ' + (f.meta && f.meta.este ? 'E ' + f.meta.este + ' N ' + f.meta.norte + ' (±' + Math.round(f.meta.acc) + ' m)' : 'sin GPS');
          }).join(' | ');
        }
        await API.registro(S.sesion.token, { tipo: p.tipo, id: p.id, data: data, resumen: p.resumen || null });
        await DB.poner('enviados', { id: p.id, tipo: p.tipo, titulo: p.titulo, creado: p.creado, enviado: Date.now(), n_fotos: p.fotos.length });
        await DB.quitar('pendientes', p.id);
        enviados++;
      } catch (e) {
        p.error = e.message; await DB.poner('pendientes', p);
        if (e.codigo === 'SESION' || e.codigo === 'CAMBIAR_CLAVE' || e.codigo === 'RED') throw e;
        conError++;
      }
    }
    var env = (await DB.todos('enviados')).sort(function (a, b) { return b.enviado - a.enviado; });
    for (var k = 100; k < env.length; k++) await DB.quitar('enviados', env[k].id);
    await DB.guardar('ultimaSync', Date.now());
    await refrescarDatos();
    if (enviados) toast(enviados + (enviados === 1 ? ' registro enviado.' : ' registros enviados.'), 'ok');
    else if (manual && !conError) toast('Todo está al día.', 'ok');
    if (conError) toast(conError + ' registro(s) con error. Revise «Pendientes».', 'error');
  } catch (e) {
    if (e.codigo === 'SESION') { toast('La sesión venció: ingrese de nuevo. Los registros siguen guardados.', 'error'); await cerrarSesion(true); }
    else if (e.codigo === 'CAMBIAR_CLAVE') { VISTAS.cambiarClave(); }
    else if (manual) toast(e.message, 'error');
  } finally {
    S.sinc = false;
    await actualizarContador();
    if (S.vista === 'inicio' && S.sesion) VISTAS.inicio();
    if (S.vista === 'pendientes') VISTAS.pendientes();
  }
}
async function refrescarDatos() {
  if (!S.sesion || (!navigator.onLine && !API.demo)) return;
  try {
    var d = await API.datos(S.sesion.token);
    S.datos = { catalogos: d.catalogos, vehiculos: d.vehiculos, config: d.config, evaluaciones: d.evaluaciones || [] };
    await DB.guardar('datos', S.datos);
    if (d.perfil) { S.sesion.perfil = d.perfil; await DB.guardar('sesion', S.sesion); }
  } catch (e) {
    if (e.codigo === 'SESION') throw e;
  }
}

/* ============================ GPS Y FOTOS ============================ */
function iniciarGPS() {
  var el = $('#gps');
  if (!('geolocation' in navigator)) { if (el) el.textContent = 'Este dispositivo no tiene GPS disponible.'; return; }
  S.watch = navigator.geolocation.watchPosition(function (pos) {
    var c = pos.coords, p = CTM12.desde(c.latitude, c.longitude);
    S.gps = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, t: Date.now(), este: p.este, norte: p.norte };
    var g = $('#gps');
    if (g) { g.className = 'gps ' + (c.accuracy <= 15 ? 'bueno' : 'regular'); g.innerHTML = '📍 E ' + fmt(p.este, 1) + ' · N ' + fmt(p.norte, 1) + ' <small>(±' + Math.round(c.accuracy) + ' m, CTM12)</small>'; }
  }, function (err) {
    var g = $('#gps');
    if (g) { g.className = 'gps malo'; g.textContent = err.code === 1 ? '📍 Permiso de ubicación negado: actívelo para esta app.' : '📍 Buscando señal GPS…'; }
  }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 30000 });
}
function detenerGPS() { if (S.watch !== null) { navigator.geolocation.clearWatch(S.watch); S.watch = null; } }
function posicionActual() { return S.gps && Date.now() - S.gps.t < 120000 ? Object.assign({}, S.gps) : null; }

async function procesarFoto(file) {
  var max = cfgN('FOTO_MAX_PX', 2048), q = cfgN('FOTO_CALIDAD', 0.85);
  var img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) {
    img = await new Promise(function (ok, mal) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = mal; i.src = URL.createObjectURL(file); });
  }
  var w = img.width, h = img.height, k = Math.min(1, max / Math.max(w, h));
  var cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return await new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', q); });
}
function bloqueFotos(titulo, req) {
  return '<fieldset class="fotos"><legend>' + titulo + (req ? ' <b class="req">*</b>' : '') + '</legend>' +
    '<div class="fila-bot"><label class="btn">📷 Tomar foto<input type="file" accept="image/*" capture="environment" id="inCam" hidden></label>' +
    '<label class="btn sec">🖼 Galería<input type="file" accept="image/*" multiple id="inGal" hidden></label></div>' +
    '<div id="miniaturas" class="miniaturas"></div><small id="nFotos">Sin fotos. Las fotos quedan limpias; la fecha y la ubicación se guardan como datos.</small></fieldset>';
}
function activarFotos() {
  var subir = async function (ev, galeria) {
    var files = Array.prototype.slice.call(ev.target.files || []);
    ev.target.value = '';
    for (var i = 0; i < files.length; i++) {
      try {
        var blob = await procesarFoto(files[i]);
        var g = posicionActual(), d = galeria && files[i].lastModified ? new Date(files[i].lastModified) : new Date();
        var meta = { fecha: hoy(d), hora: horaHMS(d), origen: galeria ? 'galería' : 'cámara' };
        if (g) Object.assign(meta, { lat: g.lat, lon: g.lon, acc: g.acc, este: g.este, norte: g.norte });
        S.fotos.push({ blob: blob, url: URL.createObjectURL(blob), meta: meta });
        S.sucio = true;
      } catch (e) { toast('No se pudo leer la foto: ' + e.message, 'error'); }
    }
    pintarFotos();
  };
  $('#inCam').addEventListener('change', function (e) { subir(e, false); });
  $('#inGal').addEventListener('change', function (e) { subir(e, true); });
}
function pintarFotos() {
  var m = $('#miniaturas'); if (!m) return;
  m.innerHTML = S.fotos.map(function (f, i) {
    return '<div class="mini"><img src="' + f.url + '" alt="Foto ' + (i + 1) + '"><span>' + (i + 1) + (f.meta.este ? '' : ' · sin GPS') + '</span><button type="button" data-i="' + i + '" aria-label="Quitar foto">×</button></div>';
  }).join('');
  $$('button', m).forEach(function (b) {
    b.onclick = function () { var i = Number(b.dataset.i); URL.revokeObjectURL(S.fotos[i].url); S.fotos.splice(i, 1); pintarFotos(); };
  });
  $('#nFotos').textContent = S.fotos.length ? S.fotos.length + (S.fotos.length === 1 ? ' foto' : ' fotos') : 'Sin fotos.';
}
function fotosParaGuardar(id, fecha, hora, carpeta) {
  var u = S.sesion.perfil.usuario;
  return S.fotos.map(function (f, i) {
    var n = i + 1, m = f.meta;
    return {
      n: n, blob: f.blob, carpeta: carpeta, fecha: fecha, meta: m,
      nombre: String(m.fecha || fecha).replace(/-/g, '') + '_' + String(m.hora || hora).replace(/:/g, '') + '_' + u + '_' + id.slice(0, 6) + '_' + dos(n) + '.jpg',
      metaTxt: (m.este ? 'E ' + m.este + ' N ' + m.norte + ' ±' + Math.round(m.acc) + ' m (CTM12)' : 'sin GPS') + ' · ' + m.fecha + ' ' + m.hora + ' · ' + m.origen
    };
  });
}
async function guardarPendiente(p) {
  p.creado = Date.now();
  p.usuario = S.sesion.perfil.usuario;
  p.data.registrado_en = ahoraTxt();
  await DB.poner('pendientes', p);
  S.sucio = false;
  await actualizarContador();
}

/* ============================ SESIÓN ============================ */
VISTAS.login = function () {
  S.vista = 'login';
  pantalla('ECOPLANTA Campo',
    '<form id="f" class="tarjeta login" autocomplete="on">' +
    '<img src="icons/logo_ecoplanta.png" alt="ecoplanta – Procesos de Residuos Industriales" class="logo">' +
    '<h2>Ingreso</h2>' +
    (API.demo ? '<p class="nota demo">MODO DEMOSTRACIÓN: escriba cualquier usuario y contraseña. Nada se envía a un servidor.</p>' : '') +
    campo('Usuario', inp('usuario', { req: true, ph: 'usuario' })) +
    campo('Contraseña', '<input name="clave" type="password" autocomplete="current-password" required>') +
    '<button class="btn grande" type="submit">Ingresar</button>' +
    '<p class="nota">El primer ingreso necesita conexión. Después la app funciona sin señal durante ' + cfgN('SESION_DIAS', 30) + ' días.</p></form>');
  $('#f').onsubmit = async function (e) {
    e.preventDefault();
    var d = leer(this), b = $('button', this);
    if (!navigator.onLine && !API.demo) return toast('Necesita conexión para ingresar.', 'error');
    b.disabled = true; b.textContent = 'Ingresando…';
    try {
      var r = await API.login(d.usuario, this.elements.clave.value);
      S.sesion = { token: r.token, exp: r.exp, perfil: r.perfil, debe_cambiar: r.debe_cambiar };
      await DB.guardar('sesion', S.sesion);
      if (r.debe_cambiar) return VISTAS.cambiarClave();
      await refrescarDatos();
      history.replaceState({ v: 'inicio' }, ''); mostrar('inicio');
      sincronizar();
    } catch (er) { toast(er.message, 'error'); b.disabled = false; b.textContent = 'Ingresar'; }
  };
};
VISTAS.cambiarClave = function () {
  S.vista = 'cambiarClave';
  pantalla('Cambiar contraseña',
    '<form id="f" class="tarjeta">' +
    '<p>Por seguridad, cambie la contraseña temporal. Use al menos 8 caracteres, con letras y números.</p>' +
    campo('Contraseña nueva', '<input name="n1" type="password" autocomplete="new-password" required minlength="8">', { req: true }) +
    campo('Repita la contraseña', '<input name="n2" type="password" autocomplete="new-password" required minlength="8">', { req: true }) +
    '<button class="btn grande" type="submit">Guardar contraseña</button></form>');
  $('#f').onsubmit = async function (e) {
    e.preventDefault();
    var a = this.elements.n1.value, b = this.elements.n2.value;
    if (a !== b) return toast('Las contraseñas no coinciden.', 'error');
    if (a.length < 8 || !/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(a) || !/\d/.test(a)) return toast('Use al menos 8 caracteres, con letras y números.', 'error');
    try {
      await API.cambiarClave(S.sesion.token, a);
      S.sesion.debe_cambiar = false; await DB.guardar('sesion', S.sesion);
      toast('Contraseña actualizada.', 'ok');
      await refrescarDatos();
      history.replaceState({ v: 'inicio' }, ''); mostrar('inicio');
    } catch (er) { toast(er.message, 'error'); }
  };
};
async function cerrarSesion(forzado) {
  if (!forzado) {
    var propios = (await DB.todos('pendientes')).filter(function (p) { return p.usuario === S.sesion.perfil.usuario; }).length;
    var msg = propios ? 'Tiene ' + propios + ' registro(s) sin enviar. Quedan guardados en este celular y se envían cuando vuelva a ingresar. ¿Cerrar sesión?' : '¿Cerrar sesión?';
    if (!confirm(msg)) return;
  }
  S.sesion = null; await DB.borrarKv('sesion');
  history.replaceState({ v: 'login' }, '');
  VISTAS.login();
}

/* ============================ INICIO ============================ */
VISTAS.inicio = async function () {
  var p = S.sesion.perfil, ult = await DB.leer('ultimaSync');
  var est = await estadoPilas();
  var conAlerta = est.filter(function (e) { return e.estado && e.estado.decision !== 'SIN ALERTA'; });
  pantalla('ECOPLANTA Campo',
    '<div class="encabezado"><img src="icons/logo_ecoplanta.png" alt="ecoplanta" class="logo-ini">' +
    '<div class="saludo"><b>' + esc(p.nombre) + '</b><small>' + esc(p.cargo || '') + '</small></div></div>' +
    (API.demo ? '<p class="nota demo">MODO DEMOSTRACIÓN: los datos quedan solo en este navegador.</p>' : '') +
    '<div class="tarjeta sync"><div><b id="nPendInicio">' + S.nPend + '</b> por enviar<small>Último envío: ' + (ult ? new Date(ult).toLocaleString('es-CO') : 'nunca') + '</small></div>' +
    '<button class="btn" id="bSync">' + (S.sinc ? 'Enviando…' : 'Sincronizar') + '</button></div>' +
    (conAlerta.length ? '<button class="tarjeta alerta-ini" data-ir="pilas">⚠️ ' + conAlerta.length + (conAlerta.length === 1 ? ' pila requiere atención' : ' pilas requieren atención') + ': ' +
      conAlerta.map(function (e) { return esc(e.ubicacion.replace(' (Área 2)', '')) + ' – ' + e.estado.decision; }).join(' · ') + '</button>' : '') +
    '<h3>Registro fotográfico</h3>' +
    '<div class="mosaico"><button data-ir="foto" class="mos ancho"><span>📷</span>Registro fotográfico<small>Fauna, vivero, fitorremediación, señales, rescate, barreras</small></button>' +
    '<button data-ir="revisar" class="mos ancho"><span>🔎</span>Revisar registros<small>' + (Admin.esAdmin() ? 'Ver, corregir y aprobar los registros; formato de avistamientos MFS-1' : 'Ver mis registros enviados') + '</small></button></div>' +
    '<h3>Planillas del área de compostaje</h3>' +
    '<div class="mosaico">' +
    '<button data-ir="entrada" class="mos"><span>⬇️</span>Entradas</button>' +
    '<button data-ir="salida" class="mos"><span>⬆️</span>Salidas</button>' +
    '<button data-ir="evaluacion" class="mos"><span>🌡️</span>Estabilización y maduración</button>' +
    '<button data-ir="pilas" class="mos"><span>📊</span>Estado de las pilas</button></div>' +
    '<h3>Resumen</h3>' +
    '<div class="mosaico"><button data-ir="resumen" class="mos ancho"><span>📈</span>Resumen y gráficas<small>Fauna, actividades, entradas, salidas y pilas por mes y año</small></button></div>' +
    '<h3>Otros</h3>' +
    '<div class="mosaico">' +
    '<button data-ir="vehiculos" class="mos"><span>🚚</span>Vehículos</button>' +
    '<button data-ir="pendientes" class="mos"><span>📤</span>Pendientes y enviados</button>' +
    (Admin.esAdmin() ? '<button data-ir="config" class="mos"><span>⚙️</span>Configuración<small>Usuarios, claves, parámetros y listas</small></button>' : '') +
    '<button id="bSalir" class="mos gris"><span>🚪</span>Cerrar sesión</button></div>' +
    '<p class="pie">Versión ' + CONFIG.APP_VERSION + '</p>');
  $$('[data-ir]').forEach(function (b) { b.onclick = function () { ir(b.dataset.ir); }; });
  $('#bSync').onclick = function () { sincronizar(true); };
  $('#bSalir').onclick = function () { cerrarSesion(false); };
};

/* ============================ REGISTRO FOTOGRÁFICO ============================ */
var GRUPOS = ['Ave', 'Reptil', 'Mamífero', 'Anfibio', 'Pez', 'Insecto', 'Arácnido', 'Otro'];
VISTAS.foto = function () {
  pantalla('Registro fotográfico',
    '<form id="f" novalidate>' +
    '<p id="gps" class="gps">📍 Buscando señal GPS…</p>' +
    campo('Tipo de actividad', sel('tipo', valores('TIPO_ACTIVIDAD'), { req: true }), { req: true }) +
    campo('<span id="etEsp">Especie o actividad</span>', inp('especie', { req: true, list: 'dlEsp', ph: 'Escriba o elija de la lista' }), { req: true }) +
    '<datalist id="dlEsp"></datalist>' +
    campo('Grupo biológico', sel('grupo', GRUPOS), { id: 'cGrupo', hidden: true }) +
    '<div id="bFauna" hidden>' +
    campo('Nombre científico', inp('cientifico', { ph: 'Se llena con la especie; corríjalo si hace falta' })) +
    campo('Actividad registrada', opcionesRadio('actividadReg', ['Avistamiento', 'Ahuyentamiento'], 'Avistamiento'), { req: true }) +
    campo('Condiciones ambientales', inp('condiciones', { list: 'dlCond', ph: 'Ej.: Día soleado' }), { req: true }) + datalist('dlCond', valores('CONDICIONES')) +
    '</div>' +
    campo('N.° de individuos o unidades', inp('individuos', { type: 'number', min: 0, step: 1, req: true }), { req: true }) +
    '<div id="bFauna2" hidden>' +
    campo('Sexo y edad', inp('sexoEdad', { val: 'N/A', ph: 'Ej.: adulto, hembra; N/A si no se puede determinar' })) +
    campo('Comportamiento', area('comportamiento', { ph: 'Qué hacía el individuo (posado, alimentándose, en vuelo…)' }), { req: true }) +
    campo('Estado físico', opcionesRadio('estado', ['Sano', 'Herido', 'Enfermo'], 'Sano'), { req: true }) +
    '</div>' +
    campo('Sitio o sector', inp('sitio', { list: 'dlSitio', ph: 'Opcional' })) + datalist('dlSitio', valores('SITIO')) +
    campo('<span id="etObs">Observación</span>', area('observacion', { ph: 'Qué se observó o qué se hizo' }), { req: true }) +
    bloqueFotos('Fotos', true) +
    '<button class="btn grande" type="submit">Guardar registro</button></form>', true);
  var f = $('#f');
  f.tipo.onchange = function () {
    var r = fila('TIPO_ACTIVIDAD', f.tipo.value), cat = r ? valores(r[2]) : [];
    $('#dlEsp').innerHTML = cat.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('');
    var fauna = r && (r[2] === 'CAT_FAUNA' || r[2] === 'CAT_RESCATE');
    $('#etEsp').textContent = fauna ? 'Especie (nombre común)' : 'Actividad';
    $('#cGrupo').hidden = !fauna;
    var mfs = !!(r && r[2] === 'CAT_FAUNA');   // fauna silvestre: campos de la ficha MFS-1
    $('#bFauna').hidden = !mfs; $('#bFauna2').hidden = !mfs;
    $('#etObs').textContent = mfs ? 'Evidencias (descripción del avistamiento)' : 'Observación';
    S.sucio = true;
  };
  f.especie.onchange = function () {
    var r = fila('CAT_FAUNA', f.especie.value);
    if (r && r[2]) f.grupo.value = r[2];
    if (r && r[3]) f.cientifico.value = r[3];
  };
  activarFotos(); iniciarGPS();
  f.onsubmit = async function (e) {
    e.preventDefault();
    var d = leer(f);
    var esMfs = !$('#bFauna').hidden;
    var req = [['tipo de actividad', d.tipo, 'tipo'], ['especie o actividad', d.especie, 'especie'], ['individuos', d.individuos, 'individuos'], ['observación', d.observacion, 'observacion']];
    if (esMfs) req.push(['grupo biológico', d.grupo, 'grupo'], ['condiciones ambientales', d.condiciones, 'condiciones'], ['comportamiento', d.comportamiento, 'comportamiento']);
    if (!exigir(f, req)) return;
    if (!S.fotos.length) return toast('Tome al menos una foto.', 'error');
    var pos = S.fotos.find(function (x) { return x.meta.este; }), m = pos ? pos.meta : (posicionActual() || {});
    if (!m.este && !confirm('El registro no tiene coordenadas GPS. ¿Guardarlo así?')) return;
    var id = uid(), m0 = S.fotos[0].meta, fecha = m0.fecha || hoy(), hora = m0.hora || horaHMS();
    var tipo = fila('TIPO_ACTIVIDAD', d.tipo);
    var data = {
      fecha: fecha, hora: hora, tipo_actividad: d.tipo, especie_o_actividad: d.especie, grupo: d.grupo || '',
      individuos: d.individuos, observacion: d.observacion, sitio: d.sitio, latitud: m.lat || '', longitud: m.lon || '',
      precision_m: m.acc ? Math.round(m.acc) : '', este_ctm12: m.este || '', norte_ctm12: m.norte || '', n_fotos: S.fotos.length
    };
    if (esMfs) Object.assign(data, {
      nombre_cientifico: d.cientifico, actividad_registrada: d.actividadReg, condiciones_ambientales: d.condiciones,
      sexo_edad: d.sexoEdad || 'N/A', comportamiento: d.comportamiento, estado_fisico: d.estado,
      coordenadas_gms: m.lat != null ? gms(m.lat, m.lon) : ''
    });
    await guardarPendiente({ id: id, tipo: 'foto', titulo: d.tipo + ' · ' + d.especie, data: data,
      fotos: fotosParaGuardar(id, fecha, hora, tipo ? tipo[3] : 'OTROS') });
    toast('Registro guardado. Se envía al sincronizar.', 'ok');
    history.back(); sincronizar();
  };
};

/* ---------- Bloque de vehículo y medición (entradas y salidas) ---------- */
function bloqueMedicion() {
  return '<fieldset><legend>Cantidad</legend>' +
    campo('Forma de medir', opcionesRadio('medida', ['Por viajes de volqueta', 'Pesado en báscula'], 'Por viajes de volqueta'), { req: true }) +
    campo('Placa del vehículo', inp('placa', { list: 'dlPlacas', mayus: true, ph: 'Ej.: KOK304' }), { ayuda: '<span id="infoPlaca"></span>' }) +
    datalist('dlPlacas', vehiculos().map(function (v) { return v.placa; })) +
    '<div id="bViajes">' +
    campo('N.° de viajes', inp('viajes', { type: 'number', min: 1, step: 1 }), { req: true }) +
    campo('Capacidad de la volqueta (m³)', inp('capacidad', { type: 'number', min: 0 }), { req: true, ayuda: 'Se llena con la placa. Si es un vehículo nuevo, escríbala y quedará guardada.' }) +
    '<p class="calc" id="volumen">Volumen: —</p></div>' +
    '<div id="bBascula" hidden>' +
    campo('Cantidad pesada', inp('cantidad', { type: 'number', min: 0 }), { req: true }) +
    campo('Unidad', sel('unidad', valores('UNIDAD'), { val: 't' }), { req: true }) + '</div></fieldset>';
}
function activarMedicion(f) {
  var act = function () {
    var porViajes = leer(f).medida !== 'Pesado en báscula';
    $('#bViajes').hidden = !porViajes; $('#bBascula').hidden = porViajes;
    var v = Alertas.num(f.viajes.value), c = Alertas.num(f.capacidad.value);
    $('#volumen').textContent = 'Volumen: ' + (v && c ? fmt(v * c, 1) + ' m³' : '—');
  };
  $$('input[name="medida"]', f).forEach(function (r) { r.onchange = act; });
  f.placa.oninput = function () {
    var p = normPlaca(f.placa.value); f.placa.value = p;
    var c = capacidadDe(p);
    if (c) { f.capacidad.value = c; $('#infoPlaca').textContent = 'Capacidad registrada: ' + fmt(c) + ' m³.'; }
    else $('#infoPlaca').textContent = p.length >= 5 ? 'Vehículo nuevo: escriba su capacidad y quedará guardado.' : '';
    act();
  };
  f.viajes.oninput = act; f.capacidad.oninput = act;
  act();
}
function datosMedicion(f, d, faltan) {
  var porViajes = d.medida !== 'Pesado en báscula';
  if (porViajes) { faltan.push(['placa', d.placa, 'placa'], ['N.° de viajes', d.viajes, 'viajes'], ['capacidad', d.capacidad, 'capacidad']); }
  else { faltan.push(['cantidad pesada', d.cantidad, 'cantidad'], ['unidad', d.unidad, 'unidad']); }
  return porViajes;
}
async function registrarVehiculoNuevo(placa, cap, obs) {
  if (!placa || !(Number(cap) > 0) || capacidadDe(placa) !== null) return;   // solo vehículos nuevos; los cambios, en «Vehículos»
  await guardarPendiente({ id: uid(), tipo: 'vehiculo', titulo: 'Vehículo ' + placa + ' · ' + cap + ' m³', fotos: [],
    data: { placa: placa, capacidad_m3: cap, observacion: obs || 'Agregado desde la app' } });
}

/* ============================ ENTRADAS ============================ */
VISTAS.entrada = function () {
  pantalla('Entrada al área de compostaje',
    '<form id="f" novalidate>' +
    '<div class="dos">' + campo('Fecha de ingreso', inp('fecha', { type: 'date', val: hoy() }), { req: true }) + campo('Hora', inp('hora', { type: 'time', val: horaHM() }), { req: true }) + '</div>' +
    '<div class="dos">' + campo('N.° OP-FOR-030 (pesaje)', inp('opfor', { ph: 'o «Báscula n»' })) + campo('N.° remisión, manifiesto o traslado', inp('remision')) + '</div>' +
    campo('Compañía (cliente)', inp('cliente', { list: 'dlCli', ph: 'Ej.: SLB; ECOPLANTA (interno)' }), { req: true }) + '<datalist id="dlCli"></datalist>' +
    campo('Locación', inp('locacion', { ph: 'Pozo, campo, predio o sector' })) +
    campo('Origen (actividad que lo genera)', sel('origen', valores('ORIGEN')), { req: true }) +
    campo('Descripción (tipo de residuo)', sel('residuo', valores('TIPO_RESIDUO')), { req: true }) +
    bloqueMedicion() +
    campo('Destino', sel('destino', valores('DESTINO_ENTRADA')), { req: true, ayuda: '<span id="infoDestino"></span>' }) +
    campo('Recepción', opcionesRadio('recepcion', valores('RECEPCION'), 'Aceptado'), { req: true }) +
    campo('Observaciones (impropios, olor, humedad, estado)', area('obs')) +
    bloqueFotos('Soporte (foto del tiquete, remisión o manifiesto)', false) +
    '<p class="nota">Recibió: <b>' + esc(S.sesion.perfil.nombre) + '</b> (firma del registro)</p>' +
    '<button class="btn grande" type="submit">Guardar entrada</button></form>', true);
  var f = $('#f');
  clientesUsados().then(function (c) { $('#dlCli').innerHTML = c.map(function (v) { return '<option value="' + esc(v) + '">'; }).join(''); });
  f.residuo.onchange = function () {
    var r = fila('TIPO_RESIDUO', f.residuo.value);
    if (r && r[2]) { f.destino.value = r[2]; $('#infoDestino').textContent = 'Destino habitual: ' + r[2] + '.'; }
  };
  f.destino.onchange = function () {
    var r = fila('TIPO_RESIDUO', f.residuo.value);
    $('#infoDestino').textContent = r && r[2] && r[2] !== f.destino.value ? '⚠️ No es el destino habitual (' + r[2] + '): explique en observaciones.' : '';
  };
  f.oninput = function () { S.sucio = true; };
  activarMedicion(f); activarFotos(); iniciarGPS();
  f.onsubmit = async function (e) {
    e.preventDefault();
    var d = leer(f), req = [['fecha', d.fecha, 'fecha'], ['hora', d.hora, 'hora'], ['compañía', d.cliente, 'cliente'], ['origen', d.origen, 'origen'], ['tipo de residuo', d.residuo, 'residuo'], ['destino', d.destino, 'destino'], ['recepción', d.recepcion, 'recepcion']];
    var porViajes = datosMedicion(f, d, req);
    if (d.recepcion && d.recepcion !== 'Aceptado') req.push(['observaciones (recepción ' + d.recepcion.toLowerCase() + ')', d.obs, 'obs']);
    var hab = fila('TIPO_RESIDUO', d.residuo);
    if (hab && hab[2] && hab[2] !== d.destino) req.push(['observaciones (destino distinto del habitual)', d.obs, 'obs']);
    if (!exigir(f, req)) return;
    var id = uid(), g = posicionActual() || {};
    var data = {
      'Fecha de ingreso': d.fecha, 'Hora': d.hora, 'N.° OP-FOR-030 (pesaje)': d.opfor, 'N.° remisión, manifiesto o traslado interno': d.remision,
      'Compañía (cliente)': d.cliente, 'Locación': d.locacion, 'Origen (actividad que lo genera)': d.origen, 'Descripción (tipo de residuo)': d.residuo,
      'Cantidad': porViajes ? '' : d.cantidad, 'Unidad': porViajes ? '' : d.unidad, 'N.° de viajes': porViajes ? d.viajes : '',
      'Capacidad de la volqueta (m³)': porViajes ? d.capacidad : '', 'Destino': d.destino, 'Recepción': d.recepcion,
      'Placa del vehículo': normPlaca(d.placa), 'Recibió': S.sesion.perfil.nombre, 'Observaciones (impropios, olor, humedad, estado)': d.obs,
      latitud: g.lat || '', longitud: g.lon || '', este_ctm12: g.este || '', norte_ctm12: g.norte || ''
    };
    if (porViajes) await registrarVehiculoNuevo(normPlaca(d.placa), Number(d.capacidad));
    var cl = await clientesUsados();
    if (cl.indexOf(d.cliente) < 0) { cl.push(d.cliente); await DB.guardar('clientes', cl.sort()); }
    await guardarPendiente({ id: id, tipo: 'entrada', titulo: 'Entrada ' + fechaLarga(d.fecha) + ' · ' + d.cliente + ' · ' + d.residuo, data: data,
      campoFotos: 'Soporte (foto o PDF)', fotos: fotosParaGuardar(id, d.fecha, d.hora + ':00', 'PLANILLA_ENTRADAS') });
    toast('Entrada guardada. Se envía al sincronizar.', 'ok');
    history.back(); sincronizar();
  };
};
async function clientesUsados() {
  var p = await DB.todos('pendientes'), s = {};
  p.forEach(function (x) { if (x.tipo === 'entrada' && x.data['Compañía (cliente)']) s[x.data['Compañía (cliente)']] = 1; });
  var guardados = (await DB.leer('clientes')) || ['SLB', 'ECOPLANTA (interno)'];
  guardados.forEach(function (c) { s[c] = 1; });
  return Object.keys(s).sort();
}

/* ============================ SALIDAS ============================ */
var MAT_APTO = ['MO estabilizada', 'Compost maduro (fertilizante)'];
VISTAS.salida = async function () {
  var lotes = (await evaluacionesTodas()).map(function (e) { return e.lote; }).filter(Boolean);
  lotes = lotes.filter(function (v, i) { return lotes.indexOf(v) === i; });
  pantalla('Salida del área de compostaje',
    '<form id="f" novalidate>' +
    '<div class="dos">' + campo('Fecha de salida', inp('fecha', { type: 'date', val: hoy() }), { req: true }) + campo('Hora', inp('hora', { type: 'time', val: horaHM() }), { req: true }) + '</div>' +
    campo('N.° de registro interno (OP-FOR-036 o traslado)', inp('registro')) +
    campo('Material', sel('material', valores('MATERIAL')), { req: true }) +
    campo('Proceso de origen', sel('proceso', valores('PROCESO_SALIDA')), { req: true, ayuda: '<span id="infoProceso"></span>' }) +
    campo('Lote', inp('lote', { list: 'dlLotes', ph: 'Ej.: ES-01 o FO-2611-01' })) + datalist('dlLotes', lotes) +
    campo('Lote apto en la planilla de estabilización (Sí / No)', siNo('apto', ''), { id: 'cApto', hidden: true, req: true, ayuda: 'La MO estabilizada y el compost maduro solo salen si el lote está APTO PARA SALIR.' }) +
    '<div class="dos">' + campo('Fecha de ingreso a la planta', inp('fingreso', { type: 'date' })) + campo('Fecha de acondicionamiento', inp('facond', { type: 'date' })) + '</div>' +
    campo('Destino', sel('destino', valores('DESTINO_SALIDA')), { req: true }) +
    campo('Pila de destino', sel('pilaDestino', valores('UBICACION')), { id: 'cPilaDest', hidden: true, req: true }) +
    campo('Sector o tolva de destino', inp('sector'), { id: 'cSector' }) +
    bloqueMedicion() +
    '<fieldset id="bEmpaque" hidden><legend>Producto terminado (empaque)</legend>' +
    campo('Presentación', opcionesRadio('presentacion', valores('PRESENTACION'), 'Granel'), { req: true }) +
    '<div id="bGranel">' + campo('A granel: medición del peso', sel('medGranel', valores('MEDICION_GRANEL'))) + '</div>' +
    '<div id="bSacos" hidden><div class="dos">' + campo('N.° de sacos', inp('sacos', { type: 'number', min: 0, step: 1 }), { req: true }) + campo('Peso por saco (kg)', inp('kgSaco', { type: 'number', min: 0 }), { req: true }) + '</div>' +
    campo('Sacos que pasan a bodega', inp('sacosBodega', { type: 'number', min: 0, step: 1 })) + '<p class="calc" id="pesoSacos"></p></div></fieldset>' +
    campo('Recibió', inp('recibio', { ph: 'Quién recibe en el destino' })) +
    campo('Observaciones (olor, vectores, novedades)', area('obs')) +
    bloqueFotos('Fotos (opcional)', false) +
    '<p class="nota">Entregó: <b>' + esc(S.sesion.perfil.nombre) + '</b> (firma del registro)</p>' +
    '<button class="btn grande" type="submit">Guardar salida</button></form>', true);
  var f = $('#f');
  var todosDest = valores('DESTINO_SALIDA');
  var act = function () {
    var r = fila('MATERIAL', f.material.value);
    var validos = r && r[3] ? r[3].split(';') : todosDest, actual = f.destino.value;
    f.destino.innerHTML = '<option value="">— Seleccione —</option>' + validos.map(function (v) { return '<option' + (v === actual ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('');
    if (validos.length === 1) f.destino.value = validos[0];
    $('#cApto').hidden = MAT_APTO.indexOf(f.material.value) < 0;
    var origenes = r && r[2] ? r[2].split(';') : [];
    $('#infoProceso').textContent = origenes.length && f.proceso.value && origenes.indexOf(f.proceso.value) < 0 ? '⚠️ El proceso habitual de este material es ' + origenes.join(' o ') + '.' : '';
    var mezcla = /Mezcla/i.test(f.destino.value);
    $('#cPilaDest').hidden = !mezcla; $('#cSector').hidden = mezcla;
    var emp = f.destino.value === 'Empaque Área 3';
    $('#bEmpaque').hidden = !emp;
    var sacos = leer(f).presentacion === 'Sacos';
    $('#bSacos').hidden = !sacos; $('#bGranel').hidden = sacos;
    var ns = Alertas.num(f.sacos.value), kg = Alertas.num(f.kgSaco.value);
    $('#pesoSacos').textContent = ns && kg ? 'Peso: ' + fmt(ns * kg / 1000, 3) + ' t' : '';
  };
  f.material.onchange = function () {
    var r = fila('MATERIAL', f.material.value);
    if (r && r[2]) f.proceso.value = r[2].split(';')[0];
    act();
  };
  f.proceso.onchange = act; f.destino.onchange = act;
  $$('input[name="presentacion"]', f).forEach(function (x) { x.onchange = act; });
  f.sacos.oninput = act; f.kgSaco.oninput = act;
  f.addEventListener('input', function () { S.sucio = true; });
  act(); activarMedicion(f); activarFotos(); iniciarGPS();
  f.onsubmit = async function (e) {
    e.preventDefault();
    var d = leer(f), req = [['fecha', d.fecha, 'fecha'], ['hora', d.hora, 'hora'], ['material', d.material, 'material'], ['proceso de origen', d.proceso, 'proceso'], ['destino', d.destino, 'destino']];
    if (MAT_APTO.indexOf(d.material) >= 0) { req.push(['lote', d.lote, 'lote'], ['lote apto', d.apto, 'apto']); }
    if (/Mezcla/i.test(d.destino)) req.push(['pila de destino', d.pilaDestino, 'pilaDestino']);
    var emp = d.destino === 'Empaque Área 3', sacos = emp && d.presentacion === 'Sacos';
    var porViajes = true;
    if (!sacos) porViajes = datosMedicion(f, d, req);
    if (sacos) req.push(['N.° de sacos', d.sacos, 'sacos'], ['peso por saco', d.kgSaco, 'kgSaco']);
    if (!exigir(f, req)) return;
    if (d.apto === 'No' && !confirm('El lote NO está apto en la planilla de estabilización. ¿Registrar la salida de todas formas?')) return;
    if (sacos && Number(d.sacosBodega) > Number(d.sacos)) return toast('Los sacos a bodega no pueden ser más que los empacados.', 'error');
    var id = uid(), g = posicionActual() || {}, med = !sacos;
    var data = {
      'Fecha de salida': d.fecha, 'Hora': d.hora, 'N.° de registro interno (OP-FOR-036 o traslado)': d.registro, 'Proceso de origen': d.proceso,
      'Material': d.material, 'Lote': d.lote, 'Lote apto en la planilla de compostaje y estabilización (Sí / No)': MAT_APTO.indexOf(d.material) >= 0 ? d.apto : '',
      'Fecha de ingreso a la planta': d.fingreso, 'Fecha de acondicionamiento (chipeado, pila o zarandeo)': d.facond, 'Destino': d.destino,
      'Sector, pila o tolva de destino': /Mezcla/i.test(d.destino) ? d.pilaDestino : d.sector,
      'Vehículo (placa)': med ? normPlaca(d.placa) : '', 'N.° de viajes': med && porViajes ? d.viajes : '', 'Capacidad de la volqueta (m³)': med && porViajes ? d.capacidad : '',
      'Cantidad pesada en báscula': med && !porViajes ? d.cantidad : '', 'Unidad': med && !porViajes ? d.unidad : '',
      'Presentación (granel o sacos)': emp ? d.presentacion : '', 'A granel: medición del peso': emp && !sacos ? (d.medGranel || (porViajes ? 'Capacidad de volqueta' : 'Báscula')) : '',
      'N.° de sacos': sacos ? d.sacos : '', 'Peso por saco (kg)': sacos ? d.kgSaco : '', 'Sacos que pasan a bodega': sacos ? d.sacosBodega : '',
      'Entregó': S.sesion.perfil.nombre, 'Recibió': d.recibio, 'Observaciones (olor, vectores, novedades)': d.obs,
      latitud: g.lat || '', longitud: g.lon || ''
    };
    if (med && porViajes) await registrarVehiculoNuevo(normPlaca(d.placa), Number(d.capacidad));
    await guardarPendiente({ id: id, tipo: 'salida', titulo: 'Salida ' + fechaLarga(d.fecha) + ' · ' + d.material + ' → ' + d.destino, data: data,
      fotos: fotosParaGuardar(id, d.fecha, d.hora + ':00', 'PLANILLA_SALIDAS') });
    toast('Salida guardada. Se envía al sincronizar.', 'ok');
    history.back(); sincronizar();
  };
};

/* ============================ ESTABILIZACIÓN Y MADURACIÓN ============================ */
async function evaluacionesTodas() {
  var m = {};
  (S.datos.evaluaciones || []).forEach(function (e) { m[e.id] = e; });
  (await DB.todos('evaluaciones')).forEach(function (e) { m[e.id] = e; });
  return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) {
    return (String(a.fecha) + ' ' + (a.hora || '')).localeCompare(String(b.fecha) + ' ' + (b.hora || ''));
  });
}
function contexto(evs, ubic, lote, fecha) {
  var deUbic = evs.filter(function (e) { return e.ubicacion === ubic && String(e.fecha) <= fecha; });
  var ult = deUbic[deUbic.length - 1] || null;
  var l = lote || (ult && ult.lote) || '';
  var deLote = evs.filter(function (e) { return e.lote === l && String(e.fecha) <= fecha; });
  var volteos = deLote.filter(function (e) { return e.volteo === 'Sí'; });
  var ultV = volteos.length ? volteos[volteos.length - 1].fecha : null;
  var fconf = (deLote.find(function (e) { return e.fconf; }) || {}).fconf || (ult && ult.lote === l ? ult.fconf : '') || '';
  return { ult: ult, lote: l, fconf: fconf, ultVolteo: ultV, nVolteos: volteos.length, diasDesdeVolteo: diasEntre(ultV || fconf, fecha), diasProceso: diasEntre(fconf, fecha) };
}
async function estadoPilas() {
  var evs = await evaluacionesTodas(), c = S.datos.config || {};
  var ubics = valores('UBICACION');
  evs.forEach(function (e) { if (e.ubicacion && ubics.indexOf(e.ubicacion) < 0) ubics.push(e.ubicacion); });
  return ubics.map(function (u) {
    var deU = evs.filter(function (e) { return e.ubicacion === u; });
    if (!deU.length) return { ubicacion: u, estado: null };
    var ult = deU[deU.length - 1], ctx = contexto(evs, u, ult.lote, hoy());
    var m = ult.volteo === 'Sí' ? {} : { T: ult.T, O2: ult.O2, H: ult.H, pH: ult.pH };   // si se volteó, la medición previa ya se atendió
    if (ult.humed === 'Sí') m.H = null;
    var a = Alertas.evaluar(m, c, { diasProceso: ctx.diasProceso, diasDesdeVolteo: ctx.diasDesdeVolteo })
      .filter(function (x) { return x.nivel !== 'AVISO'; });
    return { ubicacion: u, ult: ult, ctx: ctx, estado: { alertas: a, decision: Alertas.decision(a) } };
  });
}
VISTAS.evaluacion = async function (p) {
  var evs = await evaluacionesTodas();
  var lotes = evs.map(function (e) { return e.lote; }).filter(Boolean);
  lotes = lotes.filter(function (v, i) { return lotes.indexOf(v) === i; });
  var prop = cfgN('ME_PROPORCION', 0.1), fuente = cfg('ME_FUENTE', 'Microorganismos activos');
  var bloqueME = function (pref, titulo) {
    return '<fieldset id="b' + pref + '" hidden><legend>' + titulo + '</legend>' +
      '<div class="dos">' + campo('Agua (L)', inp(pref + 'Agua', { type: 'number', min: 0 }), { req: true }) +
      campo('Microorganismos (L)', inp(pref + 'ME', { type: 'number', min: 0 }), { req: true }) + '</div>' +
      '<small>Preparación: ' + fmt(prop * 1000, 0) + ' L de microorganismos en 1000 L de agua (' + fmt(prop * 200, 0) + ' L por cada 200 L). Fuente: ' + esc(fuente) + '.</small></fieldset>';
  };
  pantalla('Estabilización y maduración',
    '<form id="f" novalidate>' +
    '<div class="dos">' + campo('Fecha', inp('fecha', { type: 'date', val: hoy() }), { req: true }) + campo('Hora', inp('hora', { type: 'time', val: horaHM() }), { req: true }) + '</div>' +
    campo('Pila', sel('ubicacion', valores('UBICACION'), { val: p && p.ubicacion }), { req: true }) +
    campo('Proceso', opcionesRadio('proceso', valores('PROCESO_EVAL'), 'Compostaje'), { req: true }) +
    '<div class="dos">' + campo('Lote', inp('lote', { list: 'dlLotes', ph: 'Ej.: FO-2611-01' }), { req: true }) + datalist('dlLotes', lotes) +
    campo('Fecha de conformación', inp('fconf', { type: 'date' }), { req: true }) + '</div>' +
    '<p class="calc" id="infoLote"></p>' +
    '<fieldset><legend>Mediciones</legend>' +
    '<div class="dos">' + campo('Temperatura del lote (°C)', inp('T', { type: 'number' }), { req: true, ayuda: 'Promedio de 3 puntos (lanza)' }) +
    campo('Temperatura ambiente (°C)', inp('Ta', { type: 'number' })) + '</div>' +
    '<div class="dos">' + campo('O₂ (%) (oxímetro)', inp('O2', { type: 'number', min: 0 }), { req: true }) +
    campo('Humedad (%)', inp('H', { type: 'number', min: 0 }), { req: true }) + '</div>' +
    '<div class="dos">' + campo('pH', inp('pH', { type: 'number', min: 0 }), { req: true }) +
    campo('Olor', sel('olor', valores('OLOR'))) + '</div>' +
    campo('Vectores (moscas o larvas)', opcionesRadio('vectores', valores('VECTORES'), 'Ausentes')) +
    '<div id="bCompost"><div class="dos">' + campo('Días seguidos con T estable', inp('diasEst', { type: 'number', min: 0, step: 1 })) +
    campo('Recalienta tras el volteo', siNo('recal', '')) + '</div></div>' +
    campo('Análisis de laboratorio (OP-PR-062)', sel('lab', valores('LABORATORIO'))) + '</fieldset>' +
    '<div id="alertasVivo" class="alertas"></div>' +
    campo('¿Se volteó hoy?', siNo('volteo', ''), { req: true }) + bloqueME('V', 'Microorganismos aplicados en el volteo') +
    campo('¿Se humedeció con microorganismos?', siNo('humed', 'No'), { req: true }) + bloqueME('Hm', 'Humedecimiento con microorganismos') +
    campo('Observaciones (color, material fresco, novedades)', area('obs')) +
    bloqueFotos('Fotos (opcional)', false) +
    '<p class="nota">Responsable: <b>' + esc(S.sesion.perfil.nombre) + '</b> (firma del registro)</p>' +
    '<button class="btn grande" type="submit">Guardar medición</button></form>', true);
  var f = $('#f'), humedSugerida = false;
  var ctxAct = function () { var d = leer(f); return contexto(evs, d.ubicacion, d.lote, d.fecha || hoy()); };
  var prellenar = function () {
    var d = leer(f), c = contexto(evs, d.ubicacion, '', d.fecha || hoy());
    if (c.ult) { f.lote.value = c.ult.lote || ''; f.fconf.value = c.fconf || ''; if (c.ult.proceso) setV(f, 'proceso', c.ult.proceso); }
    else { f.lote.value = ''; f.fconf.value = ''; }
    act();
  };
  var act = function () {
    var d = leer(f), c = ctxAct();
    $('#bCompost').hidden = d.proceso !== 'Compostaje';
    var dp = d.fconf ? diasEntre(d.fconf, d.fecha || hoy()) : null;
    $('#infoLote').innerHTML = d.ubicacion ? [
      dp != null ? 'Día ' + dp + ' en proceso' : null,
      'Volteos del lote: ' + c.nVolteos,
      c.ultVolteo ? 'Último volteo: ' + fechaLarga(c.ultVolteo) + ' (hace ' + diasEntre(c.ultVolteo, d.fecha || hoy()) + ' días)' : 'Sin volteos registrados',
      c.ult ? 'Última medición: ' + fechaLarga(c.ult.fecha) + ' – T ' + fmt(c.ult.T) + ' °C, O₂ ' + fmt(c.ult.O2) + ' %, H ' + fmt(c.ult.H) + ' %' : null
    ].filter(Boolean).join(' · ') : '';
    $('#bV').hidden = d.volteo !== 'Sí';
    $('#bHm').hidden = d.humed !== 'Sí';
    var a = Alertas.evaluar({ T: d.T, O2: d.O2, H: d.H, pH: d.pH, volteo: d.volteo, humed: d.humed }, S.datos.config || {},
      { diasProceso: Alertas.num(d.fconf ? diasEntre(d.fconf, d.fecha) : null), diasDesdeVolteo: c.diasDesdeVolteo });
    var dec = Alertas.decision(a);
    $('#alertasVivo').innerHTML = (d.T || d.O2 || d.H || d.pH) ?
      '<div class="decision d-' + dec.replace(' ', '-') + '">Decisión: <b>' + dec + '</b></div>' +
      a.map(function (x) { return '<p class="al al-' + x.nivel + '">' + esc(x.texto) + '</p>'; }).join('') : '';
    if (!humedSugerida && a.some(function (x) { return x.nivel === 'HUMEDECER'; })) { humedSugerida = true; setV(f, 'humed', 'Sí'); $('#bHm').hidden = false; }
    return { alertas: a, decision: dec };
  };
  var auto = function (pref) {
    f[pref + 'Agua'].oninput = function () { var a = Alertas.num(f[pref + 'Agua'].value); f[pref + 'ME'].value = a ? Math.round(a * prop * 10) / 10 : ''; };
  };
  auto('V'); auto('Hm');
  f.ubicacion.onchange = prellenar;
  f.lote.onchange = function () { var c = ctxAct(); if (c.fconf) f.fconf.value = c.fconf; act(); };
  f.addEventListener('input', function () { S.sucio = true; act(); });
  f.addEventListener('change', act);
  if (p && p.ubicacion) prellenar(); else act();
  activarFotos(); iniciarGPS();
  f.onsubmit = async function (e) {
    e.preventDefault();
    var d = leer(f), req = [['fecha', d.fecha, 'fecha'], ['hora', d.hora, 'hora'], ['pila', d.ubicacion, 'ubicacion'], ['proceso', d.proceso, 'proceso'],
      ['lote', d.lote, 'lote'], ['fecha de conformación', d.fconf, 'fconf'], ['temperatura del lote', d.T, 'T'], ['O₂', d.O2, 'O2'], ['humedad', d.H, 'H'], ['pH', d.pH, 'pH'],
      ['¿se volteó hoy?', d.volteo, 'volteo'], ['¿se humedeció?', d.humed, 'humed']];
    if (d.volteo === 'Sí') req.push(['agua del volteo (L)', d.VAgua, 'VAgua'], ['microorganismos del volteo (L)', d.VME, 'VME']);
    if (d.humed === 'Sí') req.push(['agua del humedecimiento (L)', d.HmAgua, 'HmAgua'], ['microorganismos del humedecimiento (L)', d.HmME, 'HmME']);
    if (!exigir(f, req)) return;
    if (diasEntre(d.fconf, d.fecha) < 0) return toast('La fecha de conformación no puede ser posterior a la medición.', 'error');
    var r = act(), id = uid(), g = posicionActual() || {};
    var me = d.volteo === 'Sí' || d.humed === 'Sí';
    var data = {
      'Fecha de evaluación': d.fecha, 'hora': d.hora, 'Proceso': d.proceso, 'Lote o pila': d.lote,
      'Ubicación (pila de MO, bahía o pila de la línea B)': d.ubicacion, 'Fecha de conformación del lote': d.fconf,
      'Temperatura del lote (°C)': d.T, 'Temperatura ambiente (°C)': d.Ta, 'O₂ (%) (oxímetro)': d.O2, 'decision_app': r.decision,
      'Volteo realizado hoy (Sí / No)': d.volteo, 'me_volteo_agua_L': d.volteo === 'Sí' ? d.VAgua : '', 'me_volteo_insumo_L': d.volteo === 'Sí' ? d.VME : '',
      'humedecimiento (Sí / No)': d.humed, 'me_humedecimiento_agua_L': d.humed === 'Sí' ? d.HmAgua : '', 'me_humedecimiento_insumo_L': d.humed === 'Sí' ? d.HmME : '',
      'me_fuente': me ? fuente : '',
      'Días seguidos con T estable (compost)': d.proceso === 'Compostaje' ? d.diasEst : '', 'Recalienta tras el volteo (Sí / No) (compost)': d.proceso === 'Compostaje' ? d.recal : '',
      'Humedad (%)': d.H, 'pH': d.pH, 'Olor (MO: sin olor putrefacto; compost: a tierra)': d.olor, 'Vectores: moscas o larvas': d.vectores,
      'Análisis de laboratorio (OP-PR-062)': d.lab, 'Responsable': S.sesion.perfil.nombre, 'Observaciones (color, material fresco, novedades)': d.obs,
      'alertas_app': r.alertas.map(function (x) { return x.nivel + ': ' + x.texto; }).join(' | '),
      latitud: g.lat || '', longitud: g.lon || ''
    };
    var resumen = { id: id, fecha: d.fecha, hora: d.hora, proceso: d.proceso, lote: d.lote, ubicacion: d.ubicacion, fconf: d.fconf,
      T: Alertas.num(d.T), Ta: Alertas.num(d.Ta), O2: Alertas.num(d.O2), H: Alertas.num(d.H), pH: Alertas.num(d.pH), volteo: d.volteo, humed: d.humed, usuario: S.sesion.perfil.nombre,
      meV: d.volteo === 'Sí' ? Alertas.num(d.VME) : null, meH: d.humed === 'Sí' ? Alertas.num(d.HmME) : null };
    await DB.poner('evaluaciones', resumen);
    await guardarPendiente({ id: id, tipo: 'evaluacion', titulo: 'Medición ' + fechaLarga(d.fecha) + ' · ' + d.ubicacion + ' · ' + r.decision, data: data, resumen: resumen,
      fotos: fotosParaGuardar(id, d.fecha, d.hora + ':00', 'PLANILLA_ESTABILIZACION') });
    var pendiente = (r.decision === 'VOLTEAR' && d.volteo !== 'Sí') || (r.decision === 'HUMEDECER' && d.humed !== 'Sí');
    toast(pendiente ? '⚠️ Medición guardada. La pila requiere: ' + r.decision + '.' : 'Medición guardada. Se envía al sincronizar.', pendiente ? 'error' : 'ok');
    history.back(); sincronizar();
  };
};

/* ============================ ESTADO DE LAS PILAS ============================ */
VISTAS.pilas = async function () {
  var est = await estadoPilas();
  pantalla('Estado de las pilas',
    '<p class="nota">Según la última medición de cada pila y los días desde el último volteo. Umbrales: T &gt; ' + cfgN('T_MAX', 65) + ' °C, O₂ &lt; ' + cfgN('O2_MIN', 10) +
    ' %, humedad ' + cfgN('H_MIN', 40) + '–' + cfgN('H_MAX', 65) + ' %, pH ' + fmt(cfgN('PH_MIN', 6)) + '–' + fmt(cfgN('PH_MAX', 8.5)) + ', volteo cada ' + cfgN('DIAS_VOLTEO', 7) + ' días como máximo.</p>' +
    est.map(function (e) {
      if (!e.estado) return '<div class="pila sin"><h4>' + esc(e.ubicacion) + '</h4><p>Sin mediciones.</p><button class="btn sec" data-u="' + esc(e.ubicacion) + '">Registrar medición</button></div>';
      var u = e.ult, c = e.ctx, dec = e.estado.decision;
      return '<div class="pila d-' + dec.replace(' ', '-') + '"><h4>' + esc(e.ubicacion) + ' <span class="etq">' + dec + '</span></h4>' +
        '<p>Lote <b>' + esc(u.lote || '—') + '</b> · ' + esc(u.proceso || '') + (c.diasProceso != null ? ' · día ' + c.diasProceso : '') + '</p>' +
        '<p>Última medición ' + fechaLarga(u.fecha) + ': T ' + fmt(u.T) + ' °C · O₂ ' + fmt(u.O2) + ' % · H ' + fmt(u.H) + ' % · pH ' + fmt(u.pH, 2) + '</p>' +
        '<p>Volteos: ' + c.nVolteos + (c.ultVolteo ? ' · último ' + fechaLarga(c.ultVolteo) + ' (hace ' + c.diasDesdeVolteo + ' días)' : '') + '</p>' +
        e.estado.alertas.map(function (x) { return '<p class="al al-' + x.nivel + '">' + esc(x.texto) + '</p>'; }).join('') +
        '<button class="btn sec" data-u="' + esc(e.ubicacion) + '">Registrar medición</button></div>';
    }).join(''), true);
  $$('[data-u]').forEach(function (b) { b.onclick = function () { ir('evaluacion', { ubicacion: b.dataset.u }); }; });
};

/* ============================ VEHÍCULOS ============================ */
VISTAS.vehiculos = function () {
  pantalla('Vehículos',
    '<div class="tarjeta"><table class="tabla"><thead><tr><th>Placa</th><th>Capacidad (m³)</th><th>Observación</th></tr></thead><tbody>' +
    vehiculos().map(function (v) { return '<tr><td><b>' + esc(v.placa) + '</b></td><td>' + fmt(v.cap) + '</td><td>' + esc(v.obs) + '</td></tr>'; }).join('') +
    '</tbody></table></div>' +
    '<form id="f" class="tarjeta" novalidate><h4>Agregar o actualizar un vehículo</h4>' +
    '<div class="dos">' + campo('Placa', inp('placa', { mayus: true, ph: 'ABC123' }), { req: true }) + campo('Capacidad (m³)', inp('cap', { type: 'number', min: 0 }), { req: true }) + '</div>' +
    campo('Observación', inp('obs', { ph: 'Tipo de vehículo, cómo se midió la capacidad' })) +
    '<button class="btn grande" type="submit">Guardar vehículo</button></form>', true);
  var f = $('#f');
  f.placa.oninput = function () { f.placa.value = normPlaca(f.placa.value); var c = capacidadDe(f.placa.value); if (c) f.cap.value = c; };
  f.onsubmit = async function (e) {
    e.preventDefault();
    var d = leer(f);
    if (!exigir(f, [['placa', d.placa, 'placa'], ['capacidad', d.cap, 'cap']])) return;
    if (!(Number(d.cap) > 0)) return toast('La capacidad debe ser mayor que cero.', 'error');
    await guardarPendiente({ id: uid(), tipo: 'vehiculo', titulo: 'Vehículo ' + normPlaca(d.placa) + ' · ' + d.cap + ' m³', fotos: [],
      data: { placa: normPlaca(d.placa), capacidad_m3: d.cap, observacion: d.obs } });
    toast('Vehículo guardado.', 'ok');
    VISTAS.vehiculos(); sincronizar();
  };
};

/* ============================ PENDIENTES Y ENVIADOS ============================ */
VISTAS.pendientes = async function () {
  var p = (await DB.todos('pendientes')).sort(function (a, b) { return b.creado - a.creado; });
  var en = (await DB.todos('enviados')).sort(function (a, b) { return b.enviado - a.enviado; }).slice(0, 50);
  var yo = S.sesion.perfil.usuario;
  pantalla('Pendientes y enviados',
    '<div class="tarjeta sync"><div><b>' + p.length + '</b> por enviar</div><button class="btn" id="bSync">' + (S.sinc ? 'Enviando…' : 'Sincronizar') + '</button></div>' +
    (p.length ? '<h3>Por enviar</h3>' + p.map(function (x) {
      var subidas = x.fotos.filter(function (f) { return f.url; }).length;
      return '<div class="item"><b>' + esc(x.titulo) + '</b><small>' + new Date(x.creado).toLocaleString('es-CO') + ' · ' + x.fotos.length + ' foto(s)' +
        (subidas ? ', ' + subidas + ' ya subidas' : '') + (x.usuario !== yo ? ' · de otro usuario (' + esc(x.usuario) + '): se envía cuando esa persona ingrese' : '') + '</small>' +
        (x.error ? '<small class="err">Último error: ' + esc(x.error) + '</small>' : '') +
        '<button class="btn mini peligro" data-del="' + x.id + '">Eliminar</button></div>';
    }).join('') : '<p class="nota">No hay registros por enviar.</p>') +
    '<h3>Enviados recientes</h3>' + (en.length ? en.map(function (x) {
      return '<div class="item ok"><b>' + esc(x.titulo) + '</b><small>Enviado ' + new Date(x.enviado).toLocaleString('es-CO') + ' · ' + x.n_fotos + ' foto(s)</small></div>';
    }).join('') : '<p class="nota">Aún no hay envíos.</p>'), true);
  $('#bSync').onclick = function () { sincronizar(true); };
  $$('[data-del]').forEach(function (b) {
    b.onclick = async function () {
      if (!confirm('¿Eliminar este registro sin enviarlo? Se perderán sus datos y fotos.')) return;
      await DB.quitar('pendientes', b.dataset.del); await DB.quitar('evaluaciones', b.dataset.del);
      await actualizarContador(); VISTAS.pendientes();
    };
  });
};

/* ============================ RESUMEN Y CONFIGURACIÓN (resumen.js, admin.js) ============================ */
VISTAS.resumen = function () { return Resumen.vista(); };
VISTAS.config = function () { return Admin.vista(); };
VISTAS.revisar = function (p) { return Revision.vista(p); };

/* ============================ ARRANQUE ============================ */
async function iniciar() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { });
  await DB.abrir();
  S.sesion = await DB.leer('sesion');
  S.datos = (await DB.leer('datos')) || API.datosBase();
  await actualizarContador();
  window.addEventListener('online', function () { actualizarRed(); sincronizar(); });
  window.addEventListener('offline', actualizarRed);
  $('#btnAtras').onclick = function () { history.back(); };
  if (!S.sesion || (S.sesion.exp && S.sesion.exp < Date.now())) { S.sesion = null; history.replaceState({ v: 'login' }, ''); return VISTAS.login(); }
  if (S.sesion.debe_cambiar) return VISTAS.cambiarClave();
  history.replaceState({ v: 'inicio' }, '');
  mostrar('inicio');
  sincronizar();
  setInterval(function () { sincronizar(); }, 5 * 60000);
}
iniciar().catch(function (e) { document.body.insertAdjacentHTML('beforeend', '<p class="err">No se pudo iniciar la app: ' + esc(e.message) + '</p>'); });
