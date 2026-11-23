/*
 * Configuración (solo administrador): usuarios y claves temporales, parámetros de las alertas y listas.
 * Necesita conexión: los cambios se hacen directamente en el servidor.
 * Usa las utilidades globales de app.js ($, esc, campo, inp, sel, pantalla, toast…), que existen al llamarse.
 */
var Admin = (function () {
  var pestana = 'usuarios';
  var LISTAS = [
    ['CAT_FAUNA', 'Fauna silvestre – especies', 'Grupo biológico'],
    ['CAT_RESCATE', 'Rescate y liberación – actividades', ''],
    ['CAT_VIVERO', 'Vivero – actividades', ''],
    ['CAT_FITO', 'Fitorremediación – actividades', ''],
    ['CAT_SENALES', 'Señales internas y pasos de fauna', ''],
    ['CAT_BARRERAS', 'Barreras físicas – actividades', ''],
    ['SITIO', 'Sitios o sectores', ''],
    ['ORIGEN', 'Entradas – origen', ''],
    ['TIPO_RESIDUO', 'Entradas – tipo de residuo', 'Destino habitual'],
    ['UBICACION', 'Pilas del área de compostaje', '']
  ];

  function esAdmin() { return S.sesion && String(S.sesion.perfil.rol).toLowerCase() === 'administrador'; }
  function enLinea() { return navigator.onLine || API.demo; }

  function claveAleatoria() {
    var letras = 'abcdefghjkmnpqrstuvwxyz', nums = '23456789', todo = letras + letras.toUpperCase() + nums, r = new Uint32Array(10), s = '';
    crypto.getRandomValues(r);
    for (var i = 0; i < 10; i++) s += todo[r[i] % todo.length];
    s = s.slice(0, 8) + letras[r[8] % letras.length] + nums[r[9] % nums.length];   // garantiza letra y número
    return s;
  }

  async function vista() {
    if (!esAdmin()) { toast('Solo el administrador entra a Configuración.', 'error'); return history.back(); }
    pantalla('Configuración',
      '<div class="pestanas">' + [['usuarios', '👤 Usuarios'], ['parametros', '⚙️ Parámetros'], ['listas', '📋 Listas']].map(function (p) {
        return '<button data-p="' + p[0] + '" class="' + (p[0] === pestana ? 'activa' : '') + '">' + p[1] + '</button>';
      }).join('') + '</div><div id="cfgCuerpo"></div>', true);
    $$('.pestanas button').forEach(function (b) { b.onclick = function () { pestana = b.dataset.p; vista(); }; });
    if (!enLinea()) { $('#cfgCuerpo').innerHTML = '<p class="nota tarjeta">Configuración necesita conexión a internet.</p>'; return; }
    if (pestana === 'usuarios') return usuarios();
    if (pestana === 'parametros') return parametros();
    return listas();
  }

  /* ---------- Usuarios ---------- */
  async function usuarios() {
    var c = $('#cfgCuerpo');
    c.innerHTML = '<p class="nota">Cargando usuarios…</p>';
    var lista;
    try { lista = (await API.usuarios(S.sesion.token)).usuarios; }
    catch (e) { c.innerHTML = '<p class="nota err tarjeta">' + esc(e.message) + '</p>'; return; }
    c.innerHTML = '<button class="btn grande" id="bNuevo">➕ Nuevo usuario</button>' +
      lista.map(function (u, i) {
        var est = u.activo !== 'Sí' ? '<span class="etq gris">Inactivo</span>' : u.bloqueado ? '<span class="etq rojo">Bloqueado</span>' :
          u.debe_cambiar === 'Sí' ? '<span class="etq naranja">Clave temporal</span>' : '<span class="etq">Activo</span>';
        return '<div class="item usuario"><b>' + esc(u.nombre) + ' ' + est + '</b><small>' + esc(u.usuario) + ' · ' + esc(u.rol || 'operador') +
          (u.cargo ? ' · ' + esc(u.cargo) : '') + (u.ultimo_ingreso ? ' · último ingreso ' + esc(u.ultimo_ingreso.slice(0, 16)) : ' · sin ingresos') + '</small>' +
          '<button class="btn mini sec" data-i="' + i + '">Editar o asignar clave</button></div>';
      }).join('') +
      '<p class="nota">La clave temporal se entrega <b>en persona</b>. En el primer ingreso la app obliga a cambiarla. Con 5 intentos fallidos el usuario se bloquea 15 minutos; asignar una clave nueva lo desbloquea.</p>';
    $('#bNuevo').onclick = function () { formUsuario(null); };
    $$('[data-i]', c).forEach(function (b) { b.onclick = function () { formUsuario(lista[Number(b.dataset.i)]); }; });
  }

  function formUsuario(u) {
    var nuevo = !u;
    u = u || { usuario: '', nombre: '', cargo: '', correo: '', rol: 'operador', activo: 'Sí' };
    $('#cfgCuerpo').innerHTML = '<form id="fu" class="tarjeta" novalidate><h4>' + (nuevo ? 'Nuevo usuario' : 'Editar ' + esc(u.nombre)) + '</h4>' +
      campo('Usuario (para ingresar)', inp('usuario', { val: u.usuario, ph: 'ej.: jperez', ro: !nuevo }), { req: true, ayuda: 'Minúsculas, sin espacios ni tildes (3 a 30 caracteres).' }) +
      campo('Nombre completo', inp('nombre', { val: u.nombre }), { req: true, ayuda: 'Es el nombre con el que se firman sus registros.' }) +
      campo('Cargo', inp('cargo', { val: u.cargo })) +
      campo('Correo (opcional)', inp('correo', { type: 'email', val: u.correo })) +
      campo('Rol', opcionesRadio('rol', ['operador', 'administrador'], u.rol === 'administrador' ? 'administrador' : 'operador'), { ayuda: 'El administrador entra a Configuración.' }) +
      campo('Activo', siNo('activo', u.activo === 'No' ? 'No' : 'Sí')) +
      campo(nuevo ? 'Clave temporal' : 'Nueva clave temporal (opcional)', '<div class="fila-in">' + inp('clave', { ph: nuevo ? '8 o más, con letras y números' : 'Déjela vacía para no cambiarla' }) +
        '<button type="button" class="btn sec" id="bGen">Generar</button></div>', { req: nuevo, ayuda: 'Se guarda cifrada; la persona la cambia en su primer ingreso.' }) +
      '<button class="btn grande" type="submit">Guardar usuario</button>' +
      '<button class="btn grande sec" type="button" id="bCancel">Cancelar</button></form>';
    var f = $('#fu');
    f.usuario.oninput = function () { f.usuario.value = f.usuario.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]/g, ''); };
    $('#bGen').onclick = function () { f.clave.value = claveAleatoria(); };
    $('#bCancel').onclick = function () { usuarios(); };
    f.onsubmit = async function (e) {
      e.preventDefault();
      var d = leer(f);
      if (!exigir(f, [['usuario', d.usuario, 'usuario'], ['nombre', d.nombre, 'nombre']].concat(nuevo ? [['clave temporal', d.clave, 'clave']] : []))) return;
      if (!/^[a-z0-9._-]{3,30}$/.test(d.usuario)) return toast('Usuario no válido: 3 a 30 minúsculas, números, punto o guion.', 'error');
      if (d.clave && (d.clave.length < 8 || !/[A-Za-z]/.test(d.clave) || !/\d/.test(d.clave))) return toast('La clave temporal necesita 8 o más caracteres, con letras y números.', 'error');
      var b = $('button[type=submit]', f); b.disabled = true; b.textContent = 'Guardando…';
      try {
        await API.guardarUsuario(S.sesion.token, { usuario: d.usuario, nombre: d.nombre, cargo: d.cargo, correo: d.correo, rol: d.rol, activo: d.activo, clave: d.clave });
        if (d.clave) {
          $('#cfgCuerpo').innerHTML = '<div class="tarjeta entrega"><h4>✅ Usuario guardado</h4><p>Entregue estos datos <b>en persona</b> a ' + esc(d.nombre) + '. La clave no se vuelve a mostrar.</p>' +
            '<p class="dato">Usuario: <b>' + esc(d.usuario) + '</b></p><p class="dato">Clave temporal: <b>' + esc(d.clave) + '</b></p>' +
            '<p class="nota">En su primer ingreso la app le pedirá crear su propia contraseña.</p><button class="btn grande" id="bListo">Listo</button></div>';
          $('#bListo').onclick = function () { usuarios(); };
        } else { toast('Usuario actualizado.', 'ok'); usuarios(); }
      } catch (er) { toast(er.message, 'error'); b.disabled = false; b.textContent = 'Guardar usuario'; }
    };
  }

  /* ---------- Parámetros ---------- */
  function parametros() {
    var c = $('#cfgCuerpo');
    c.innerHTML = '<form id="fp" class="tarjeta" novalidate><h4>Umbrales de las alertas y dosis</h4>' +
      CONFIG_BASE.map(function (r) {
        return campo(esc(r[2]), inp('p_' + r[0], { type: typeof r[1] === 'number' ? 'number' : 'text', min: 0, val: cfg(r[0], r[1]) }), { ayuda: r[0] });
      }).join('') + '<button class="btn grande" type="submit">Guardar parámetros</button></form>';
    var f = $('#fp');
    f.onsubmit = async function (e) {
      e.preventDefault();
      var d = leer(f), v = {};
      CONFIG_BASE.forEach(function (r) { if (String(d['p_' + r[0]]) !== String(cfg(r[0], r[1]))) v[r[0]] = d['p_' + r[0]]; });
      if (!Object.keys(v).length) return toast('No hay cambios.');
      try {
        var r = await API.guardarConfig(S.sesion.token, v);
        S.datos.config = r.config; await DB.guardar('datos', S.datos);
        toast('Parámetros guardados. Los demás celulares los reciben al sincronizar.', 'ok');
      } catch (er) { toast(er.message, 'error'); }
    };
  }

  /* ---------- Listas ---------- */
  function listas(sel_) {
    var c = $('#cfgCuerpo'), actual = sel_ || LISTAS[0][0], def = LISTAS.find(function (l) { return l[0] === actual; });
    var items = lista(actual);
    var extra = def[2];
    var opcExtra = actual === 'CAT_FAUNA' ? sel('dato1', GRUPOS) : actual === 'TIPO_RESIDUO' ? sel('dato1', valores('DESTINO_ENTRADA')) : '';
    c.innerHTML = '<div class="tarjeta">' + campo('Lista', '<select id="selLista">' + LISTAS.map(function (l) {
      return '<option value="' + l[0] + '"' + (l[0] === actual ? ' selected' : '') + '>' + esc(l[1]) + '</option>'; }).join('') + '</select>') +
      '<table class="tabla"><thead><tr><th>Valor</th>' + (extra ? '<th>' + esc(extra) + '</th>' : '') + '<th></th></tr></thead><tbody>' +
      items.map(function (r, i) { return '<tr><td>' + esc(r[1]) + '</td>' + (extra ? '<td>' + esc(r[2]) + '</td>' : '') + '<td><button class="btn mini peligro" data-q="' + i + '">Quitar</button></td></tr>'; }).join('') +
      '</tbody></table></div>' +
      '<form id="fl" class="tarjeta" novalidate><h4>Agregar a la lista</h4>' + campo('Valor', inp('valor'), { req: true }) +
      (opcExtra ? campo(esc(extra), opcExtra, { req: true }) : '') + '<button class="btn grande" type="submit">Agregar</button></form>';
    $('#selLista').onchange = function () { listas(this.value); };
    var guardar = async function (item) {
      try { await API.guardarCatalogo(S.sesion.token, item); await refrescarDatos(); toast('Lista actualizada.', 'ok'); listas(actual); }
      catch (er) { toast(er.message, 'error'); }
    };
    $$('[data-q]', c).forEach(function (b) {
      b.onclick = function () {
        var r = items[Number(b.dataset.q)];
        if (confirm('¿Quitar «' + r[1] + '» de la lista? Los registros anteriores no cambian.')) guardar({ lista: actual, valor: r[1], activo: 'No' });
      };
    });
    $('#fl').onsubmit = function (e) {
      e.preventDefault();
      var d = leer(this);
      if (!exigir(this, [['valor', d.valor, 'valor']].concat(opcExtra ? [[extra.toLowerCase(), d.dato1, 'dato1']] : []))) return;
      guardar({ lista: actual, valor: d.valor, dato1: d.dato1 || '', activo: 'Sí' });
    };
  }

  return { vista: vista, esAdmin: esAdmin };
})();
