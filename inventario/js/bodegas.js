// Bodegas y sucursales: la ficha de cada lugar, quién trabaja ahí, con qué tablet y qué áreas tiene.
import * as L from './logica.js?v=119';
import * as G from './empleados.js?v=119';
import { areasDe } from './documentos.js?v=119';
import { S, $, al, esc, yo, mia, puede, dinero, hoy, dialogo, avisar, repintar, hacer } from './ui.js?v=119';

const pos = () => G.completarPos(S.E);
const todas = () => !yo().bodegas;
const edita = () => puede('productos');
const manda = () => edita() && todas();               // crear, renombrar y archivar toca a toda la empresa
const ficha = b => S.E.fichas?.[b] ?? {};
const nombreRol = id => pos().rolesPos.find(r => r.id === id)?.nombre ?? '—';
const nombreRango = id => S.E.rangos.find(r => r.id === id)?.nombre ?? '';
const n = (x, uno, varios) => `${x} ${x === 1 ? uno : varios}`;
const hecho = async (nombre, datos, bien) => { const { error } = await hacer(nombre, datos); if (error) avisar(error); else if (bien) avisar(bien); repintar(); };

const gente = b => pos().empleados.filter(e => G.entraEn(e, b));
const tablets = b => pos().tablets.filter(t => t.activa && t.bodega === b);
/** Lo que todavía le falta a una bodega para que se pueda trabajar en ella con el POS. */
const faltan = b => [!gente(b).length && 'gente con PIN', !tablets(b).length && 'una tablet', !ficha(b).direccion && 'la dirección'].filter(Boolean);

function cifras(b) {
  const V = mia(), aqui = V.productos.filter(p => (p.stock[b] || 0) > 0);
  const bajos = V.productos.filter(p => L.estaBajo(p, b, S.E)).length;
  const conteo = V.movimientos.reduce((m, x) => x.tipo === 'conteo' && x.bodega === b && x.fecha > m ? x.fecha : m, '');
  const hace = conteo ? L.dias(conteo, hoy()) : null;
  return [
    ['Productos con existencia', aqui.length],
    ['Por agotarse', bajos, bajos ? 'ojo' : ''],
    ['Por recibir', L.porRecibir(V, [b]).length],
    ['Último conteo', hace === null ? 'Nunca' : hace <= 0 ? 'Hoy' : `hace ${n(hace, 'día', 'días')}`, hace === null || hace > 30 ? 'ojo' : ''],
    ...(puede('plata') ? [['Valor en mercancía', dinero(aqui.reduce((s, p) => s + p.stock[b] * p.costo, 0))]] : []),
  ];
}

function tarjeta(b, elegida) {
  const f = ficha(b), falta = faltan(b);
  return `<button type="button" class="sede" data-sede="${esc(b)}" aria-current="${b === elegida}">
    <b>${esc(b)}</b>${f.codigo ? ` <span class="sede-cod">${esc(f.codigo)}</span>` : ''}
    <small>${n(gente(b).length, 'persona con PIN', 'personas con PIN')} · ${n(tablets(b).length, 'tablet', 'tablets')}</small>
    ${falta.length ? `<small class="sede-falta">Falta ${esc(falta.length > 1 ? `${falta.slice(0, -1).join(', ')} y ${falta.at(-1)}` : falta[0])}</small>` : '<small class="sede-lista">Lista para trabajar</small>'}
  </button>`;
}

function detalle(b) {
  const E = pos(), f = ficha(b), manejaGente = puede('equipo'), areas = areasDe(E, b), propias = E.areas[b] ?? [];
  const panel = E.personas.filter(p => !p.bodegas || p.bodegas.includes(b));
  const dato = (t, v) => `<div><dt>${t}</dt><dd>${v ? esc(v) : '<span class="gris">Sin anotar</span>'}</dd></div>`;
  return `<section class="sede-ficha">
    <header><h2>${esc(b)}</h2>${f.codigo ? `<span class="sede-cod">${esc(f.codigo)}</span>` : ''}
      <span class="sede-botones">${edita() ? '<button type="button" class="btn-linea" data-editar-sede>Editar datos</button>' : ''}${manda() ? '<button type="button" class="enlace peligro" data-archivar>Archivar</button>' : ''}</span></header>
    <dl class="sede-datos">${dato('Dirección', f.direccion)}${dato('Encargado', f.contacto)}${dato('Teléfono', f.telefono)}</dl>
    <div class="sede-cifras">${cifras(b).map(([t, v, c]) => `<div class="${c ?? ''}"><small>${t}</small><b>${v}</b></div>`).join('')}</div>
  </section>
  <div class="sede-cajas">
    <section class="sede-caja"><header><h3>Gente del POS <small>entra con PIN en la tablet</small></h3>${manejaGente ? '<button type="button" class="btn-linea mini" data-asignar-gente>Asignar personas</button>' : ''}</header>
      <ul>${gente(b).map(e => `<li><span><b>${esc(e.nombre)}</b> <small>${esc(e.puesto)}</small></span><em>${esc(nombreRol(e.rol))}</em></li>`).join('') || '<li class="gris">Nadie todavía: sin gente, la tablet no deja entrar.</li>'}</ul></section>
    <section class="sede-caja"><header><h3>Tablets <small>conectadas a esta bodega</small></h3><a class="btn-linea mini" href="#equipo" data-ir-tablets>Conectar una</a></header>
      <ul>${tablets(b).map(t => `<li><span><b>${esc(t.nombre)}</b> <small>${t.ultima ? `vista ${esc(L.fechaLegible(t.ultima.slice(0, 10), hoy()))} ${esc(t.ultima.slice(11))}` : 'sin conexión aún'}</small></span>${manejaGente ? `<button type="button" class="enlace peligro" data-desconectar="${esc(t.id)}">Desconectar</button>` : ''}</li>`).join('') || '<li class="gris">Ninguna.</li>'}</ul></section>
    <section class="sede-caja"><header><h3>Áreas <small>pasillos, estantes, neveras</small></h3>${edita() || manejaGente ? '<button type="button" class="btn-linea mini" data-nueva-area>+ Área</button>' : ''}</header>
      <p class="areas">${areas.map(a => `<span class="area">${esc(a)}${propias.includes(a) && (edita() || manejaGente) ? ` <button type="button" class="enlace" data-quitar-area="${esc(a)}" aria-label="Quitar el área ${esc(a)}">×</button>` : ''}</span>`).join('') || '<span class="gris">Sin áreas. En el POS se puede contar por área.</span>'}</p></section>
    <section class="sede-caja"><header><h3>Quién la ve en el panel <small>entra con su correo</small></h3>${manejaGente ? '<a class="btn-linea mini" href="#equipo" data-ir-panel>Cambiar</a>' : ''}</header>
      <ul>${panel.map(p => `<li><span><b>${esc(p.nombre)}</b></span><em>${esc(nombreRango(p.rango))}${p.bodegas ? '' : ' · todas'}</em></li>`).join('')}</ul></section>
  </div>`;
}

const activas = () => L.bodegasDe(S.E, yo());
const elegida = () => activas().includes(S.ver.sede) ? S.ver.sede : activas()[0];

export function vistaBodegas() {
  const b = elegida(), archivadas = todas() ? S.E.archivadas ?? [] : [];
  return `<div class="saludo"><div><h1>Bodegas</h1><p class="frase">Cada lugar donde guardas mercancía: sus datos, su gente, sus tablets y sus áreas.</p></div>
      ${manda() ? '<div class="filtros"><button type="button" class="btn" data-nueva-sede>Nueva bodega o sucursal</button></div>' : ''}</div>
    <div class="sedes"><nav aria-label="Bodegas">${activas().map(x => tarjeta(x, b)).join('')}
      ${archivadas.length ? `<h3>Archivadas</h3>${archivadas.map(x => `<p class="sede-archivada"><span>${esc(x)}</span>${manda() ? `<button type="button" class="enlace" data-reactivar="${esc(x)}">Reactivar</button>` : ''}</p>`).join('')}` : ''}</nav>
      <div>${b ? detalle(b) : '<p class="gris">No tienes bodegas asignadas.</p>'}</div></div>`;
}

const campo = (nombre, texto, valor, extra = '') => `<label class="campo">${texto}<input name="${nombre}" autocomplete="off" value="${esc(valor ?? '')}" ${extra}></label>`;
function editar(b) {
  const f = b ? ficha(b) : {};
  dialogo(`<h2>${b ? `Datos de ${esc(b)}` : 'Nueva bodega o sucursal'}</h2>
    ${campo('nombre', 'Nombre', b, `maxlength="40" placeholder="Central, Sucursal Norte, Camión 2…"${b && !manda() ? ' disabled' : ''}`)}
    <div class="dos-campos">${campo('codigo', 'Código corto', f.codigo, 'maxlength="12" placeholder="B-01"')}${campo('telefono', 'Teléfono', f.telefono, 'maxlength="30" inputmode="tel"')}</div>
    ${campo('direccion', 'Dirección', f.direccion, 'maxlength="160"')}
    ${campo('contacto', 'Encargado del lugar', f.contacto, 'maxlength="60"')}`, b ? 'Guardar' : 'Crear', async form => {
    const nombre = form.nombre.value.trim();
    if (!b) { const r = await hacer('agregarBodega', { nombre }); if (r.error) return r.error; }
    else if (manda() && nombre !== b) { const r = await hacer('renombrarBodega', { bodega: b, nombre }); if (r.error) return r.error; }
    const final = !b || manda() ? nombre.slice(0, 40) : b;
    S.ver.sede = final;
    const datos = { bodega: final, codigo: form.codigo.value, direccion: form.direccion.value, contacto: form.contacto.value, telefono: form.telefono.value };
    if (!b && !datos.codigo && !datos.direccion && !datos.contacto && !datos.telefono) return null;
    const r = await hacer('guardarFicha', datos);
    // la bodega ya quedó creada: que no la intente crear dos veces
    if (r.error && !b) { avisar(`Bodega creada, pero sus datos no se guardaron: ${r.error}`); return null; }
    return r.error;
  });
}

function archivar(b) {
  const falta = L.pendientesBodega(S.E, b);
  if (!falta.length) return dialogo(`<h2>Archivar ${esc(b)}</h2><p>Deja de salir en las listas y ya no se puede mover mercancía ahí. Sus ventas, movimientos y documentos se quedan tal como están, y la puedes reactivar cuando quieras.</p>`,
    'Archivar', async () => { const r = await hacer('archivarBodega', { bodega: b }); if (!r.error) avisar('Bodega archivada'); return r.error; });
  dialogo(`<h2>Todavía no se puede archivar ${esc(b)}</h2><p>Primero resuelve esto:</p>
    <ul class="pendientes">${falta.map(x => `<li><span>${esc(x.texto)}</span>${x.donde !== 'bodegas' ? `<a href="#${x.donde}" data-cerrar-al-ir>Ir</a>` : ''}</li>`).join('')}</ul>`, null);
  al('[data-cerrar-al-ir]', 'click', () => $('#dialogo').close(), $('#dialogo'));
}

/** Dos listas, con buscador: quién falta y quién ya trabaja aquí. Cada toque se guarda al momento. */
function asignar(b) {
  const d = dialogo(`<h2>Quién trabaja en ${esc(b)}</h2><input type="search" class="eq-busca" placeholder="Buscar persona" aria-label="Buscar persona"><div class="dos-listas"></div>
    <p class="gris">¿Falta alguien? Créalo en Equipo › Gente de bodega, con su PIN.</p>`, null, undefined, 'ancha');
  const busca = $('input[type=search]', d);
  const pintar = () => {
    const E = pos(), manejo = E.empleados.filter(e => e.activo !== false && G.manejaEmpleado(E, yo(), e)), q = L.sinTildes(busca.value);
    const lista = (titulo, quienes, meter) => `<div><h3>${titulo} <small class="gris">${quienes.length}</small></h3><ul class="lista">${quienes.filter(e => L.sinTildes(`${e.nombre} ${e.puesto}`).includes(q))
      .map(e => `<li><span><b>${esc(e.nombre)}</b> <small class="gris">${esc(e.puesto || nombreRol(e.rol))}</small></span><button type="button" class="btn-linea mini" data-persona="${esc(e.id)}" data-meter="${meter}">${meter ? 'Asignar' : 'Quitar'}</button></li>`).join('') || '<li class="gris">Nadie.</li>'}</ul></div>`;
    $('.dos-listas', d).innerHTML = lista('No asignados', manejo.filter(e => !G.entraEn(e, b)), true) + lista('Asignados', manejo.filter(e => G.entraEn(e, b)), false);
    al('[data-persona]', 'click', async ev => {
      const { persona, meter } = ev.currentTarget.dataset;
      const { error } = await hacer('asignarBodega', { id: persona, bodega: b, dentro: meter === 'true' });
      $('.error', d).textContent = error ?? '';
      repintar(); pintar();
    }, d);
  };
  busca.oninput = pintar;
  pintar();
}

export function conectarBodegas() {
  const b = elegida();
  al('[data-sede]', 'click', ev => { S.ver.sede = ev.currentTarget.dataset.sede; S.pintar(); });
  al('[data-nueva-sede]', 'click', () => editar(null));
  al('[data-editar-sede]', 'click', () => editar(b));
  al('[data-archivar]', 'click', () => archivar(b));
  al('[data-reactivar]', 'click', ev => hecho('reactivarBodega', { bodega: ev.currentTarget.dataset.reactivar }, 'Bodega reactivada'));
  al('[data-asignar-gente]', 'click', () => asignar(b));
  al('[data-ir-tablets]', 'click', () => { S.ver.eqTab = 'tablets'; });
  al('[data-ir-panel]', 'click', () => { S.ver.eqTab = 'panel'; });
  al('[data-nueva-area]', 'click', () => dialogo(`<h2>Nueva área en ${esc(b)}</h2>${campo('area', 'Nombre', '', 'maxlength="40" placeholder="Pasillo 3, Nevera, Estante A-1…"')}`,
    'Crear', async f => (await hacer('guardarArea', { bodega: b, area: f.area.value })).error));
  al('[data-quitar-area]', 'click', ev => hecho('guardarArea', { bodega: b, area: ev.currentTarget.dataset.quitarArea, quitar: true }));
  al('[data-desconectar]', 'click', ev => {
    const x = ev.currentTarget;
    if (x.dataset.seguro !== '1') { x.dataset.seguro = '1'; x.textContent = 'Toca otra vez'; return; }
    hecho('desconectarTablet', { id: x.dataset.desconectar }, 'Tablet desconectada.');
  });
}
