/*
 * Comunicación con el servidor (Google Apps Script). Sin API_URL funciona en MODO DEMOSTRACIÓN:
 * simula el servidor en el almacenamiento del navegador para probar la app sin enviar nada.
 */
var API = (function () {
  var demo = !CONFIG.API_URL;

  function datosBase() {
    var cfg = {};
    CONFIG_BASE.forEach(function (r) { cfg[r[0]] = r[1]; });
    return { catalogos: CATALOGO_BASE.slice(), vehiculos: VEHICULOS_BASE.slice(), config: cfg, evaluaciones: [] };
  }

  async function llamar(accion, datos, token, ms) {
    var cuerpo = Object.assign({ accion: accion, token: token || '' }, datos || {});
    var ctl = new AbortController();
    var t = setTimeout(function () { ctl.abort(); }, ms || 45000);
    var r;
    try {
      r = await fetch(CONFIG.API_URL, {
        method: 'POST', redirect: 'follow', signal: ctl.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(cuerpo)
      });
    } catch (e) {
      throw Object.assign(new Error(e.name === 'AbortError' ? 'El servidor no respondió a tiempo.' : 'Sin conexión con el servidor.'), { codigo: 'RED' });
    } finally { clearTimeout(t); }
    if (!r.ok) throw Object.assign(new Error('El servidor respondió ' + r.status + '.'), { codigo: 'RED' });
    var j = await r.json();
    if (!j.ok) throw Object.assign(new Error(j.error || 'Error del servidor.'), { codigo: j.codigo || 'ERROR' });
    return j;
  }

  /* ---------- Servidor simulado (modo demostración) ---------- */
  function almacenDemo() {
    try { return JSON.parse(localStorage.getItem('demo_servidor')) || { registros: [], vehiculos: [] }; }
    catch (e) { return { registros: [], vehiculos: [] }; }
  }
  function guardarDemo(s) { try { localStorage.setItem('demo_servidor', JSON.stringify(s)); } catch (e) { /* sin espacio */ } }
  function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  var Demo = {
    login: async function (usuario) {
      await esperar(300);
      var u = String(usuario || 'demo').trim().toLowerCase() || 'demo';
      var s = almacenDemo();
      var reg = (s.usuarios || []).find(function (x) { return x.usuario === u; });
      return { token: 'demo', exp: Date.now() + 30 * 86400000, debe_cambiar: false,
        perfil: reg ? { usuario: u, nombre: reg.nombre, cargo: reg.cargo, rol: reg.rol }
          : { usuario: u, nombre: 'Usuario de prueba (' + u + ')', cargo: 'Demostración', rol: 'administrador' } };
    },
    resumen: async function (anio) {
      await esperar(250);
      var s = almacenDemo(), out = { anio: anio, fotos: [], entradas: [], salidas: [], evaluaciones: [] };
      var mapa = { foto: ['fotos', 'fecha'], entrada: ['entradas', 'Fecha de ingreso'], salida: ['salidas', 'Fecha de salida'], evaluacion: ['evaluaciones', 'Fecha de evaluación'] };
      s.registros.forEach(function (r) {
        var m = mapa[r.tipo];
        if (m && String(r.data[m[1]] || '').indexOf(anio) === 0) out[m[0]].push(Object.assign({ id: r.id }, r.data));
      });
      return out;
    },
    usuarios: async function () {
      await esperar(200);
      var s = almacenDemo();
      return { usuarios: [{ usuario: 'demo', nombre: 'Administrador de prueba', cargo: 'Demostración', rol: 'administrador', activo: 'Sí', debe_cambiar: 'No', ultimo_ingreso: '', tiene_clave: true }]
        .concat(s.usuarios || []) };
    },
    guardarUsuario: async function (d) {
      await esperar(200);
      var s = almacenDemo(); s.usuarios = s.usuarios || [];
      var i = s.usuarios.findIndex(function (x) { return x.usuario === d.usuario; });
      if (i < 0 && !d.clave) throw Object.assign(new Error('Asigne una clave temporal al usuario nuevo.'), { codigo: 'ERROR' });
      var u = { usuario: d.usuario, nombre: d.nombre, cargo: d.cargo || '', correo: d.correo || '', rol: d.rol, activo: d.activo,
        debe_cambiar: d.clave ? 'Sí' : (i >= 0 ? s.usuarios[i].debe_cambiar : 'Sí'), ultimo_ingreso: '', tiene_clave: true };
      if (i >= 0) s.usuarios[i] = u; else s.usuarios.push(u);
      guardarDemo(s); return { guardado: true };
    },
    guardarConfig: async function (valores) {
      await esperar(200);
      var s = almacenDemo(); s.config = Object.assign(s.config || {}, valores); guardarDemo(s);
      return { config: Object.assign(datosBase().config, s.config) };
    },
    listarRegistros: async function (mes) {
      await esperar(250);
      var s = almacenDemo(), n = {};
      var regs = s.registros.filter(function (r) { return r.tipo === 'foto' && (!mes || String(r.data.fecha || '').indexOf(mes) === 0); })
        .map(function (r) {
          var o = Object.assign({ id: r.id, revisado: 'No' }, r.data);
          if (/fauna silvestre/i.test(o.tipo_actividad)) { var k = String(o.fecha).slice(0, 7); n[k] = (n[k] || 0) + 1; o.ficha = 'Avistamiento ' + n[k]; }
          o.foto_ids = []; return o;
        });
      regs.sort(function (a, b) { return (b.fecha + b.hora).localeCompare(a.fecha + a.hora); });
      return { registros: regs, admin: true };
    },
    verFoto: async function () { throw Object.assign(new Error('En modo demostración las fotos no se guardan en un servidor.'), { codigo: 'ERROR' }); },
    revisarRegistro: async function (id, cambios) {
      await esperar(200);
      var s = almacenDemo(), r = s.registros.find(function (x) { return x.id === id; });
      if (r) { Object.assign(r.data, cambios); if (cambios.revisado === 'Sí') r.data.revisado_por = 'Administrador de prueba'; guardarDemo(s); }
      return { guardado: true };
    },
    eliminarRegistro: async function (id) {
      await esperar(200);
      var s = almacenDemo(); s.registros = s.registros.filter(function (x) { return x.id !== id; }); guardarDemo(s);
      return { eliminado: true };
    },
    guardarCatalogo: async function (item) {
      await esperar(200);
      var s = almacenDemo(); s.catalogo = s.catalogo || [];
      s.catalogo = s.catalogo.filter(function (x) { return !(x[0] === item.lista && x[1] === item.valor); });
      s.catalogo.push([item.lista, item.valor, item.dato1 || '', item.dato2 || '', item.activo || 'Sí']);
      guardarDemo(s); return { guardado: true };
    },
    cambiarClave: async function () { await esperar(200); return {}; },
    datos: async function () {
      await esperar(300);
      var s = almacenDemo(), d = datosBase();
      s.vehiculos.forEach(function (v) {
        var i = d.vehiculos.findIndex(function (x) { return x[0] === v[0]; });
        if (i >= 0) d.vehiculos[i] = v; else d.vehiculos.push(v);
      });
      d.evaluaciones = s.registros.filter(function (r) { return r.tipo === 'evaluacion'; }).map(function (r) { return r.resumen; });
      d.config = Object.assign(d.config, s.config || {});
      (s.catalogo || []).forEach(function (c) {
        d.catalogos = d.catalogos.filter(function (x) { return !(x[0] === c[0] && x[1] === c[1]); });
        if (c[4] !== 'No') d.catalogos.push(c.slice(0, 4));
      });
      return d;
    },
    foto: async function (p) { await esperar(150); return { url: 'demo://' + p.carpeta + '/' + p.nombre }; },
    registro: async function (p) {
      await esperar(200);
      var s = almacenDemo();
      if (p.tipo === 'vehiculo') {
        var i = s.vehiculos.findIndex(function (x) { return x[0] === p.data.placa; });
        var v = [p.data.placa, Number(p.data.capacidad_m3), p.data.observacion || ''];
        if (i >= 0) s.vehiculos[i] = v; else s.vehiculos.push(v);
      } else if (!s.registros.some(function (r) { return r.id === p.id; })) {
        s.registros.push({ id: p.id, tipo: p.tipo, resumen: p.resumen || null, data: p.data });
        if (s.registros.length > 300) s.registros = s.registros.slice(-300);
      }
      guardarDemo(s);
      return { guardado: true };
    }
  };

  return {
    demo: demo,
    datosBase: datosBase,
    login: function (usuario, clave) { return demo ? Demo.login(usuario) : llamar('login', { usuario: usuario, clave: clave }); },
    cambiarClave: function (token, nueva) { return demo ? Demo.cambiarClave() : llamar('cambiarClave', { nueva: nueva }, token); },
    datos: function (token) { return demo ? Demo.datos() : llamar('datos', {}, token); },
    foto: function (token, p) { return demo ? Demo.foto(p) : llamar('foto', p, token, 120000); },
    registro: function (token, p) { return demo ? Demo.registro(p) : llamar('registro', p, token); },
    resumen: function (token, anio) { return demo ? Demo.resumen(anio) : llamar('resumen', { anio: anio }, token, 60000); },
    usuarios: function (token) { return demo ? Demo.usuarios() : llamar('usuarios', {}, token); },
    guardarUsuario: function (token, d) { return demo ? Demo.guardarUsuario(d) : llamar('guardarUsuario', { datosUsuario: d }, token); },
    guardarConfig: function (token, v) { return demo ? Demo.guardarConfig(v) : llamar('guardarConfig', { valores: v }, token); },
    guardarCatalogo: function (token, item) { return demo ? Demo.guardarCatalogo(item) : llamar('guardarCatalogo', { item: item }, token); },
    listarRegistros: function (token, mes) { return demo ? Demo.listarRegistros(mes) : llamar('listarRegistros', { mes: mes }, token, 60000); },
    verFoto: function (token, fileId) { return demo ? Demo.verFoto() : llamar('verFoto', { fileId: fileId }, token, 90000); },
    revisarRegistro: function (token, id, cambios) { return demo ? Demo.revisarRegistro(id, cambios) : llamar('revisarRegistro', { id: id, cambios: cambios }, token); },
    eliminarRegistro: function (token, id) { return demo ? Demo.eliminarRegistro(id) : llamar('eliminarRegistro', { id: id }, token); }
  };
})();
