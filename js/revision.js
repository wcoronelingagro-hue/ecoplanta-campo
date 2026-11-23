/*
 * Revisar registros fotográficos desde la app.
 *  - Lista del mes (el administrador ve todos; los demás, solo los suyos), con filtro por tipo y «sin revisar».
 *  - Formato de avistamientos MFS-1 del mes: se alimenta solo con cada registro de fauna silvestre.
 *  - Detalle: fauna silvestre en el diseño de la ficha MFS-1 (con fotos); las demás actividades en tabla.
 *  - El administrador corrige campos y marca el registro como revisado (se actualizan la hoja y el formato).
 * Usa utilidades globales de app.js (pantalla, campo, inp, sel, esc, toast…), que existen al llamarse.
 */
var Revision = (function () {
  var estado = { mes: null, tipo: '', soloPend: false, regs: [], admin: false, desde: null };
  var fotosCache = {};
  var GRUPOS_FICHA = ['Mamífero', 'Ave', 'Reptil', 'Anfibio', 'Pez', 'Insecto'];

  function esFauna(r) { return /fauna silvestre/i.test(r.tipo_actividad || ''); }
  function hm(h) { var s = String(h || ''); if (/^\d:/.test(s)) s = '0' + s; return s.slice(0, 5); }   // «8:48:24» → «08:48»
  function clave(r) { return String(r.fecha) + ' ' + hm(r.hora); }

  async function cargar(mes, forzar) {
    var regs = null;
    if (navigator.onLine || API.demo) {
      try {
        var r = await API.listarRegistros(S.sesion.token, mes);
        regs = r.registros; estado.admin = r.admin; estado.desde = Date.now();
        await DB.guardar('revision_' + mes, { t: estado.desde, regs: regs, admin: r.admin });
      } catch (e) { if (forzar) toast(e.message, 'error'); }
    }
    if (!regs) {
      var c = await DB.leer('revision_' + mes);
      if (c) { regs = c.regs; estado.admin = c.admin; estado.desde = c.t; } else regs = [];
    }
    // lo que este celular aún no ha enviado
    var pend = (await DB.todos('pendientes')).filter(function (p) { return p.tipo === 'foto' && String(p.data.fecha || '').indexOf(mes) === 0; });
    pend.forEach(function (p) {
      if (regs.some(function (x) { return x.id === p.id; })) return;
      regs.unshift(Object.assign({ id: p.id, _pendiente: true, revisado: 'No', nombre_usuario: S.sesion.perfil.nombre, foto_ids: [], _fotosLocales: p.fotos }, p.data));
    });
    regs.sort(function (a, b) { return clave(b).localeCompare(clave(a)); });
    estado.regs = regs; estado.mes = mes;
  }

  async function vista(p) {
    if (p && p.id) return detalle(p.id);
    var mesHoy = hoy().slice(0, 7);
    estado.mes = estado.mes || mesHoy;
    pantalla('Revisar registros',
      '<div class="tarjeta filtros"><label class="campo"><span>Mes</span><input type="month" id="rvMes" value="' + estado.mes + '" max="' + mesHoy + '"></label>' +
      campo('Tipo de actividad', '<select id="rvTipo"><option value="">Todos</option>' + valores('TIPO_ACTIVIDAD').map(function (t) {
        return '<option' + (t === estado.tipo ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>') +
      '<label class="chk"><input type="checkbox" id="rvPend"' + (estado.soloPend ? ' checked' : '') + '> Solo sin revisar</label>' +
      '<button class="btn sec" id="rvAct">Actualizar</button></div><div id="rvCuerpo"><p class="nota">Cargando…</p></div>', true);
    $('#rvMes').onchange = function () { estado.mes = this.value || mesHoy; recargar(true); };
    $('#rvTipo').onchange = function () { estado.tipo = this.value; pintarLista(); };
    $('#rvPend').onchange = function () { estado.soloPend = this.checked; pintarLista(); };
    $('#rvAct').onclick = function () { recargar(true); };
    await recargar(false);
  }

  async function recargar(forzar) {
    $('#rvCuerpo').innerHTML = '<p class="nota">Cargando…</p>';
    await cargar(estado.mes, forzar);
    pintarLista();
  }

  function pintarLista() {
    var c = $('#rvCuerpo'); if (!c) return;
    var regs = estado.regs.filter(function (r) { return (!estado.tipo || r.tipo_actividad === estado.tipo) && (!estado.soloPend || r.revisado !== 'Sí'); });
    var fauna = estado.regs.filter(esFauna);
    var h = '';
    if (!estado.tipo || /fauna silvestre/i.test(estado.tipo)) h += formato(fauna);
    h += '<h3>Registros (' + regs.length + ')</h3>' + (regs.length ? regs.map(function (r) {
      var badge = r._pendiente ? '<span class="etq naranja">Por enviar</span>' : r.revisado === 'Sí' ? '<span class="etq">Revisado</span>' : '<span class="etq gris">Sin revisar</span>';
      return '<button class="item reg" data-id="' + esc(r.id) + '"><b>' + esc(r.especie_o_actividad) + ' ' + badge + '</b>' +
        '<small>' + fechaLarga(r.fecha) + ' ' + hm(r.hora) + ' · ' + esc(r.tipo_actividad) + (r.ficha ? ' · ' + esc(r.ficha) : '') +
        ' · ' + esc(r.individuos || 0) + ' ind. · ' + esc(r.nombre_usuario || '') + ' · ' + (r.n_fotos || 0) + ' foto(s)</small></button>';
    }).join('') : '<p class="nota">No hay registros con ese filtro.</p>');
    if (estado.desde) h += '<p class="nota">Datos del servidor al ' + new Date(estado.desde).toLocaleString('es-CO') + '.</p>';
    c.innerHTML = h;
    $$('[data-id]', c).forEach(function (b) { b.onclick = function () { ir('revisar', { id: b.dataset.id }); }; });
  }

  /* Formato de avistamientos del mes (columnas de BASE_DATOS del anexo MFS-1) */
  function formato(fauna) {
    var ord = fauna.slice().sort(function (a, b) { return clave(a).localeCompare(clave(b)); });
    var ind = ord.reduce(function (a, r) { return a + (Number(r.individuos) || 0); }, 0);
    var rev = ord.filter(function (r) { return r.revisado === 'Sí'; }).length;
    var grupos = {}; ord.forEach(function (r) { grupos[r.grupo || 'Sin grupo'] = (grupos[r.grupo || 'Sin grupo'] || 0) + 1; });
    return '<section class="graf"><h4>Formato de avistamientos MFS-1 – ' + esc(estado.mes) + '</h4>' +
      '<p class="sub">' + ord.length + ' fichas · ' + ind + ' individuos · ' + Object.keys(grupos).map(function (g) { return grupos[g] + ' ' + g.toLowerCase(); }).join(', ') +
      ' · ' + rev + ' revisadas. Se llena solo con cada registro de fauna silvestre.</p>' +
      (ord.length ? '<div class="desliza"><table class="tabla formato"><thead><tr><th>Ficha</th><th>Fecha</th><th>Hora</th><th>Grupo</th><th>Nombre común</th><th>Nombre científico</th><th>Ind.</th><th>Sector / área</th><th>Actividad</th><th>Rev.</th></tr></thead><tbody>' +
        ord.map(function (r, i) {
          return '<tr data-id="' + esc(r.id) + '"><td>' + esc(r.ficha || (r._pendiente ? 'por enviar' : 'al revisar')) + '</td><td>' + fechaLarga(r.fecha) + '</td><td>' + hm(r.hora) +
            '</td><td>' + esc(r.grupo) + '</td><td>' + esc(r.especie_o_actividad) + '</td><td><i>' + esc(r.nombre_cientifico || '') + '</i></td><td>' + esc(r.individuos) +
            '</td><td>' + esc(r.sitio || '') + '</td><td>' + esc(r.actividad_registrada || 'Avistamiento') + '</td><td>' + (r.revisado === 'Sí' ? '✅' : '—') + '</td></tr>';
        }).join('') + '</tbody></table></div><p class="nota">Toque una fila para ver la ficha.</p>' : '<p class="vacio">Aún no hay registros de fauna silvestre en el mes.</p>') + '</section>';
  }

  /* ---------- Detalle ---------- */
  function detalle(id) {
    var r = estado.regs.find(function (x) { return x.id === id; });
    if (!r) { toast('Registro no disponible; vuelva a la lista.', 'error'); return history.back(); }
    var admin = Admin.esAdmin() && !r._pendiente;
    pantalla(esFauna(r) ? 'Ficha MFS-1' : 'Registro fotográfico',
      (esFauna(r) ? fichaMfs(r) : tablaGeneral(r)) +
      '<div class="tarjeta"><h4>Revisión</h4>' +
      (r._pendiente ? '<p class="nota">Este registro aún no se ha enviado desde este celular.</p>' :
        '<p>' + (r.revisado === 'Sí' ? '✅ Revisado por <b>' + esc(r.revisado_por || '') + '</b> el ' + esc(String(r.revisado_en || '').slice(0, 16)) : 'Sin revisar') + '</p>' +
        (r.nota_revision ? '<p class="nota">Nota: ' + esc(r.nota_revision) + '</p>' : '') +
        (admin ? (r.revisado !== 'Sí' ? '<button class="btn grande" id="bAprobar">✅ Marcar como revisado</button>' : '') +
          '<button class="btn grande sec" id="bCorregir">✏️ Corregir datos</button>' +
          '<button class="btn grande peligro" id="bEliminar">🗑️ Eliminar registro</button>' : '')) + '</div>', true);
    cargarFotos(r);
    var a = $('#bAprobar'); if (a) a.onclick = function () { guardar(r, { revisado: 'Sí' }); };
    var c = $('#bCorregir'); if (c) c.onclick = function () { corregir(r); };
    var x = $('#bEliminar'); if (x) x.onclick = function () { eliminar(r); };
  }

  async function eliminar(r) {
    if (!confirm('¿Eliminar este registro (' + r.especie_o_actividad + ', ' + fechaLarga(r.fecha) + ')?\n\nSe borra de la hoja' +
      (esFauna(r) ? ' y del formato de avistamientos (las fichas del mes se renumeran)' : '') +
      '. Sus fotos van a la papelera de Drive, donde se pueden recuperar durante 30 días.')) return;
    if (!navigator.onLine && !API.demo) return toast('Eliminar necesita conexión.', 'error');
    try {
      await API.eliminarRegistro(S.sesion.token, r.id);
      estado.regs = estado.regs.filter(function (x) { return x.id !== r.id; });
      toast('Registro eliminado.', 'ok');
      history.back();
    } catch (e) { toast(e.message, 'error'); }
  }

  function fila(et, v) { return '<tr><th>' + esc(et) + '</th><td>' + v + '</td></tr>'; }
  function opciones(lista, val) {
    return lista.map(function (o) { var on = String(val || '').toLowerCase() === o.toLowerCase(); return '<span class="op' + (on ? ' on' : '') + '">' + (on ? '☒ ' : '☐ ') + esc(o) + '</span>'; }).join(' ');
  }
  function bloqueFotos(r) { return '<div class="fotos-rev" id="fotosRev">' + (r.n_fotos ? '<p class="nota">Cargando fotos…</p>' : '<p class="nota">Sin fotos.</p>') + '</div>'; }

  function fichaMfs(r) {
    return '<div class="ficha">' +
      '<div class="ficha-tit"><img src="icons/logo_ecoplanta.png" alt="ecoplanta"><div><b>AVISTAMIENTO / AHUYENTAMIENTO DE FAUNA SILVESTRE</b><small>PROCESO DE GESTIÓN OPERATIVO · FICHA MFS-1 · ' + esc(r.ficha || (r._pendiente ? 'por enviar' : 'se asigna al revisar')) + '</small></div></div>' +
      '<div class="ficha-sec">DATOS BÁSICOS DE LA OBSERVACIÓN</div><table class="ficha-t">' +
      fila('Fecha', fechaLarga(r.fecha)) + fila('Hora', esc(hm(r.hora))) + fila('Nombre del observador', esc(r.nombre_usuario || '')) +
      fila('Coordenadas', esc(r.coordenadas_gms || (r.latitud ? gms(Number(r.latitud), Number(r.longitud)) : 'Sin GPS')) +
        (r.este_ctm12 ? '<br><small>CTM12: E ' + fmt(r.este_ctm12, 1) + ' · N ' + fmt(r.norte_ctm12, 1) + (r.precision_m ? ' (±' + esc(r.precision_m) + ' m)' : '') + '</small>' : '')) +
      fila('Coordenadas 2', 'N/A') +
      fila('Actividad registrada', opciones(['Avistamiento', 'Ahuyentamiento'], r.actividad_registrada || 'Avistamiento')) +
      fila('Condiciones ambientales', esc(r.condiciones_ambientales || '—')) + fila('Sector / área', esc(r.sitio || '—')) + '</table>' +
      '<div class="ficha-sec">INFORMACIÓN DEL ESPÉCIMEN OBSERVADO</div><table class="ficha-t">' +
      fila('Grupo taxonómico', opciones(GRUPOS_FICHA, r.grupo) + (r.grupo && GRUPOS_FICHA.indexOf(r.grupo) < 0 ? ' <span class="op on">☒ ' + esc(r.grupo) + '</span>' : '')) +
      fila('Especie', '<b>' + esc(r.especie_o_actividad) + '</b>' + (r.nombre_cientifico ? ' (<i>' + esc(r.nombre_cientifico) + '</i>)' : ' <span class="err">· falta el nombre científico</span>')) +
      fila('Número de individuos', esc(r.individuos)) + fila('Sexo y edad', esc(r.sexo_edad || 'N/A')) +
      fila('Comportamiento', esc(r.comportamiento || '—')) + fila('Estado físico', opciones(['Sano', 'Herido', 'Enfermo'], r.estado_fisico)) + '</table>' +
      '<div class="ficha-sec">EVIDENCIAS</div>' + bloqueFotos(r) + '<p class="ficha-ev">' + esc(r.observacion || '') + '</p></div>';
  }

  function tablaGeneral(r) {
    return '<div class="ficha"><div class="ficha-tit"><img src="icons/logo_ecoplanta.png" alt="ecoplanta"><div><b>' + esc(r.tipo_actividad) + '</b><small>Registro fotográfico</small></div></div><table class="ficha-t">' +
      fila('Fecha y hora', fechaLarga(r.fecha) + ' ' + esc(hm(r.hora))) + fila('Actividad', '<b>' + esc(r.especie_o_actividad) + '</b>') +
      fila('Individuos o unidades', esc(r.individuos)) + fila('Sitio o sector', esc(r.sitio || '—')) +
      fila('Coordenadas CTM12', r.este_ctm12 ? 'E ' + fmt(r.este_ctm12, 1) + ' · N ' + fmt(r.norte_ctm12, 1) : 'Sin GPS') +
      fila('Registró', esc(r.nombre_usuario || '')) + fila('Observación', esc(r.observacion || '')) + '</table>' + bloqueFotos(r) + '</div>';
  }

  async function cargarFotos(r) {
    var cont = $('#fotosRev'); if (!cont || !r.n_fotos) return;
    if (r._fotosLocales) {
      cont.innerHTML = r._fotosLocales.map(function (f) { return f.blob ? '<img src="' + URL.createObjectURL(f.blob) + '" alt="Foto ' + f.n + '">' : ''; }).join('');
      return;
    }
    if (!r.foto_ids || !r.foto_ids.length) { cont.innerHTML = '<p class="nota">Las fotos no están disponibles.</p>'; return; }
    if (!navigator.onLine && !API.demo) { cont.innerHTML = '<p class="nota">Las fotos se ven con conexión.</p>'; return; }
    cont.innerHTML = r.foto_ids.map(function (id, i) { return '<div class="foto-carga" id="fc_' + i + '">Foto ' + (i + 1) + '…</div>'; }).join('');
    for (var i = 0; i < r.foto_ids.length; i++) {
      var id = r.foto_ids[i], el = $('#fc_' + i);
      try {
        if (!fotosCache[id]) { var f = await API.verFoto(S.sesion.token, id); fotosCache[id] = 'data:' + f.mime + ';base64,' + f.base64; }
        if (el) el.outerHTML = '<img src="' + fotosCache[id] + '" alt="Foto ' + (i + 1) + '">';
      } catch (e) { if (el) el.textContent = 'Foto ' + (i + 1) + ': ' + e.message; }
    }
  }

  /* ---------- Corrección (administrador) ---------- */
  function corregir(r) {
    var fauna = esFauna(r);
    pantalla('Corregir registro',
      '<form id="fc" class="tarjeta" novalidate>' +
      campo(fauna ? 'Especie (nombre común)' : 'Actividad', inp('especie_o_actividad', { val: r.especie_o_actividad, list: 'dlEspC' }), { req: true }) +
      datalist('dlEspC', fauna ? valores('CAT_FAUNA') : []) +
      (fauna ? campo('Nombre científico', inp('nombre_cientifico', { val: r.nombre_cientifico })) +
        campo('Grupo biológico', sel('grupo', GRUPOS, { val: r.grupo })) : '') +
      campo('N.° de individuos o unidades', inp('individuos', { type: 'number', min: 0, step: 1, val: r.individuos }), { req: true }) +
      campo('Sitio o sector', inp('sitio', { val: r.sitio, list: 'dlSitC' })) + datalist('dlSitC', valores('SITIO')) +
      (fauna ? campo('Actividad registrada', opcionesRadio('actividad_registrada', ['Avistamiento', 'Ahuyentamiento'], r.actividad_registrada || 'Avistamiento')) +
        campo('Condiciones ambientales', inp('condiciones_ambientales', { val: r.condiciones_ambientales, list: 'dlCondC' })) + datalist('dlCondC', valores('CONDICIONES')) +
        campo('Sexo y edad', inp('sexo_edad', { val: r.sexo_edad || 'N/A' })) +
        campo('Comportamiento', area('comportamiento', { val: r.comportamiento })) +
        campo('Estado físico', opcionesRadio('estado_fisico', ['Sano', 'Herido', 'Enfermo'], r.estado_fisico || 'Sano')) : '') +
      campo(fauna ? 'Evidencias (descripción)' : 'Observación', area('observacion', { val: r.observacion })) +
      campo('Nota de revisión (opcional)', area('nota_revision', { val: r.nota_revision, ph: 'Qué se corrigió o qué falta' })) +
      '<label class="chk"><input type="checkbox" name="aprobar" checked> Marcar como revisado al guardar</label>' +
      '<button class="btn grande" type="submit">Guardar corrección</button><button class="btn grande sec" type="button" id="bCanc">Cancelar</button></form>', true);
    var f = $('#fc');
    if (f.especie_o_actividad && fauna) f.especie_o_actividad.onchange = function () {
      var c = fila2('CAT_FAUNA', f.especie_o_actividad.value);
      if (c && c[2]) f.grupo.value = c[2];
      if (c && c[3] && !f.nombre_cientifico.value) f.nombre_cientifico.value = c[3];
    };
    $('#bCanc').onclick = function () { detalle(r.id); };
    f.onsubmit = function (e) {
      e.preventDefault();
      var d = leer(f), cambios = {};
      Object.keys(d).forEach(function (k) { if (k !== 'aprobar' && String(d[k]) !== String(r[k] || '')) cambios[k] = d[k]; });
      if (f.aprobar.checked) cambios.revisado = 'Sí';
      if (!Object.keys(cambios).length) return toast('No hay cambios.');
      guardar(r, cambios);
    };
  }
  function fila2(l, v) { return lista(l).find(function (x) { return x[1] === v; }) || null; }

  async function guardar(r, cambios) {
    if (!navigator.onLine && !API.demo) return toast('La revisión necesita conexión.', 'error');
    try {
      await API.revisarRegistro(S.sesion.token, r.id, cambios);
      Object.assign(r, cambios);
      if (cambios.revisado === 'Sí') { r.revisado_por = S.sesion.perfil.nombre; r.revisado_en = ahoraTxt(); }
      await DB.guardar('revision_' + estado.mes, { t: Date.now(), regs: estado.regs.filter(function (x) { return !x._pendiente; }), admin: estado.admin });
      toast(cambios.revisado === 'Sí' ? 'Registro revisado.' : 'Corrección guardada.', 'ok');
      detalle(r.id);
    } catch (e) { toast(e.message, 'error'); }
  }

  return { vista: vista };
})();
