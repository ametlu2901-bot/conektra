// Consulta de productos: cuántas unidades se vendieron, de qué, cuándo y dónde.
import * as L from './logica.js?v=115';
import { S, $, $$, al, esc, dinero, hoy, puede, yo, mia, avisar, copiar } from './ui.js?v=115';

const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
const n0 = x => Math.round(x).toLocaleString('en-US');
const pct = (n, total) => (total ? (n / total * 100).toFixed(1) : '0.0') + '%';
const fecha = (f, opciones) => new Date(f + 'T12:00:00').toLocaleDateString('es-PA', opciones).replace(/\./g, '').replace(/ de /g, ' ');
const corta = f => fecha(f, { day: 'numeric', month: 'short' });
const periodo = (a, b) => `${corta(a)}${a.slice(0, 4) === b.slice(0, 4) ? '' : ' ' + a.slice(0, 4)}${a === b ? '' : ' – ' + corta(b)} ${b.slice(0, 4)}`;
const RAPIDOS = [['semana', 'Esta semana'], ['semana-pasada', 'Semana pasada'], ['mes', 'Este mes'], ['mes-pasado', 'Mes pasado']];
const trazo = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONO = {
  caja: trazo('<path d="M21 8l-9-5-9 5v8l9 5 4-2.2"/><path d="M3 8l9 5 9-5M12 13v8"/><circle cx="17.5" cy="15.5" r="2.8"/><path d="M19.6 17.6L22 20"/>'),
  fechas: trazo('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 11h16"/>'),
  alcance: trazo('<path d="M4 9l2-5h12l2 5M5 12v8h14v-8M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9"/>'),
  productos: trazo('<path d="M6 3v7M9 3v7M6 10h3M7.5 10v11M17 3c-2 1-3 4-3 8h3v10"/>'),
  lupa: trazo('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
};

const inicial = () => ({ desde: hoy().slice(0, 7) + '-01', hasta: hoy(), bodega: '', quien: '', fuera: [] });
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Lo que se está viendo (`cqa`, lo consultado) y lo que se está armando (`cq`). Se guarda lo que se quita, no lo que se elige. */
function estado() {
  S.ver.cqa ??= inicial();
  S.ver.cq ??= { ...S.ver.cqa };
  const V = mia(), q = S.ver.cqa;
  const fuera = new Set(q.fuera), elegidos = V.productos.filter(p => !fuera.has(p.id));
  const bodegas = V.bodegas.includes(q.bodega) ? [q.bodega] : V.bodegas;
  return { V, q, bodegas, r: L.consulta(V, { desde: q.desde, hasta: q.hasta, bodegas, quien: q.quien, productos: elegidos }) };
}

/** Las filas de la tabla abierta, ya filtradas y ordenadas. */
function filas(c) {
  const semanas = (S.ver.cVista ?? 'producto') === 'semana', busca = (S.ver.cFiltro ?? '').toLowerCase();
  const { campo, dir } = S.ver.cOrden ?? { campo: 'unidades', dir: -1 };
  const lista = semanas ? c.r.porSemana.map((s, i) => ({ ...s, nombre: `Semana ${i + 1}`, categoria: periodo(s.desde, s.hasta) })) : c.r.porProducto;
  const hallados = lista.filter(f => `${f.nombre} ${f.categoria}`.toLowerCase().includes(busca));
  if (semanas && campo === 'unidades' && !S.ver.cOrden) return hallados;
  return [...hallados].sort((a, b) => dir * (typeof a[campo] === 'string' ? a[campo].localeCompare(b[campo], 'es') : a[campo] - b[campo]) || b.unidades - a.unidades);
}

/** La tabla como lista de listas, para Excel, CSV y el portapapeles. */
function paraSacar(c) {
  const semanas = (S.ver.cVista ?? 'producto') === 'semana', plata = puede('plata');
  return [[semanas ? 'Semana' : 'Producto', semanas ? 'Fechas' : 'Categoría', 'Unidades vendidas', 'Participación', ...(plata ? ['Venta neta'] : [])],
    ...filas(c).map(f => [f.nombre, f.categoria, f.unidades, pct(f.unidades, c.r.unidades), ...(plata ? [Math.round(f.monto * 100) / 100] : [])]),
    ['Total general', '', c.r.unidades, '100.0%', ...(plata ? [Math.round(c.r.monto * 100) / 100] : [])]];
}
function bajar(contenido, tipo, nombre) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  Object.assign(document.createElement('a'), { href: url, download: nombre }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function sacar(c, como) {
  const datos = paraSacar(c), nombre = `consulta-${c.q.desde}-a-${c.q.hasta}`;
  if (como === 'csv') return bajar('\ufeff' + L.aCSV(datos), 'text/csv;charset=utf-8', nombre + '.csv');
  if (como === 'copiar') {
    const celda = v => String(v).replace(/[\t\r\n]+/g, ' ').replace(/^([=+\-@])/, "'$1");
    return avisar(await copiar(datos.map(f => f.map(celda).join('\t')).join('\n')) ? 'Tabla copiada. Pégala en Excel.' : 'Este navegador no dejó copiar.');
  }
  try {
    const XLSX = await import('../vendor/sheetjs/xlsx.mjs?v=0.20.3');
    const libro = XLSX.utils.book_new(), hoja = XLSX.utils.aoa_to_sheet(datos);
    hoja['!cols'] = [{ wch: 32 }, { wch: 22 }, { wch: 18 }, { wch: 14 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(libro, hoja, 'Consulta');
    bajar(XLSX.write(libro, { type: 'array', bookType: 'xlsx' }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', nombre + '.xlsx');
  } catch (_) { avisar('No se pudo armar el Excel.'); }
}

// ---------- el elegidor de productos ----------
function porCategoria(V) {
  const m = new Map();
  for (const p of [...V.productos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))) {
    const c = L.categoriaDe(p);
    (m.get(c) ?? m.set(c, []).get(c)).push(p);
  }
  return [...m].sort((a, b) => a[0].localeCompare(b[0], 'es'));
}
function elegidor(V) {
  const fuera = new Set(S.ver.cq.fuera), grupos = porCategoria(V).map(([nombre, lista]) => ({ nombre, lista, van: lista.filter(p => !fuera.has(p.id)).length }));
  const productos = grupos.reduce((s, g) => s + g.van, 0), categorias = grupos.filter(g => g.van).length;
  const busca = (S.ver.cBusca ?? '').toLowerCase();
  return `<details class="c-elegir"${S.ver.cAbierto ? ' open' : ''}><summary>${n0(productos)} ${L.plural(productos, 'producto')} · ${categorias} ${L.plural(categorias, 'categoría')}</summary>
      <div class="c-panel"><input id="c-busca" type="search" value="${esc(S.ver.cBusca ?? '')}" placeholder="Buscar producto o categoría" aria-label="Buscar producto o categoría">
        <p><button type="button" class="enlace" data-todos="1">Todos</button> <button type="button" class="enlace" data-todos="0">Ninguno</button></p>
        <div class="c-lista">${grupos.map(g => {
          const lista = g.nombre.toLowerCase().includes(busca) ? g.lista : g.lista.filter(p => `${p.nombre} ${p.codigo}`.toLowerCase().includes(busca));
          return !lista.length ? '' : `<label class="c-grupo"><input type="checkbox" data-cat="${esc(g.nombre)}"${g.van === g.lista.length ? ' checked' : ''}${g.van && g.van < g.lista.length ? ' data-parte' : ''}> ${esc(g.nombre)} <small>${g.van}/${g.lista.length}</small></label>
            ${lista.map(p => `<label><input type="checkbox" data-prod="${esc(p.id)}"${fuera.has(p.id) ? '' : ' checked'}> ${esc(p.nombre)}</label>`).join('')}`;
        }).join('') || '<p class="gris">Nada con ese nombre.</p>'}</div></div></details>
    <div class="c-fichas">${grupos.filter(g => g.van).map(g => `<span>${esc(g.nombre)}${g.van < g.lista.length ? ` (${g.van})` : ''}<button type="button" data-quitar="${esc(g.nombre)}" aria-label="Quitar ${esc(g.nombre)}">×</button></span>`).join('') || '<small>No elegiste ninguno.</small>'}</div>`;
}
/** Solo se redibuja la caja de productos: el panel sigue abierto mientras se marca. */
function conectarElegidor(V) {
  const caja = $('#c-prods');
  const redibujar = foco => {
    const arriba = $('.c-lista', caja)?.scrollTop ?? 0;
    caja.innerHTML = elegidor(V);
    conectarElegidor(V);
    $('.c-lista', caja).scrollTop = arriba;
    if (foco) { const b = $('#c-busca', caja); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
    $('#consultar').classList.toggle('pendiente', !igual(S.ver.cq, S.ver.cqa));
  };
  const cambiar = (ids, poner) => {
    const fuera = new Set(S.ver.cq.fuera);
    for (const id of ids) poner ? fuera.delete(id) : fuera.add(id);
    S.ver.cq = { ...S.ver.cq, fuera: [...fuera].sort() };
    redibujar();
  };
  const deCategoria = c => V.productos.filter(p => L.categoriaDe(p) === c).map(p => p.id);
  $('.c-elegir', caja).addEventListener('toggle', ev => { S.ver.cAbierto = ev.target.open; });
  for (const c of $$('[data-parte]', caja)) c.indeterminate = true;
  for (const c of $$('[data-cat]', caja)) c.addEventListener('change', () => cambiar(deCategoria(c.dataset.cat), c.checked));
  for (const c of $$('[data-prod]', caja)) c.addEventListener('change', () => cambiar([c.dataset.prod], c.checked));
  for (const b of $$('[data-quitar]', caja)) b.addEventListener('click', () => cambiar(deCategoria(b.dataset.quitar), false));
  for (const b of $$('[data-todos]', caja)) b.addEventListener('click', () => cambiar(V.productos.map(p => p.id), b.dataset.todos === '1'));
  $('#c-busca', caja).addEventListener('input', ev => { S.ver.cBusca = ev.target.value; redibujar(true); });
}

// ---------- tabla y gráfico ----------
const pestanitas = (dato, actual) => [['producto', 'Por producto'], ['semana', 'Por semana']].map(([v, t]) => `<button type="button" data-${dato}="${v}" aria-pressed="${v === actual}">${t}</button>`).join('');

function tabla(c) {
  const semanas = (S.ver.cVista ?? 'producto') === 'semana', lista = filas(c), { campo, dir } = S.ver.cOrden ?? { campo: 'unidades', dir: -1 };
  const th = (v, t, clase = '') => `<th class="${clase}" aria-sort="${campo === v ? (dir < 0 ? 'descending' : 'ascending') : 'none'}"><button type="button" data-orden="${v}">${t}${campo === v && (!semanas || S.ver.cOrden) ? (dir < 0 ? ' ▼' : ' ▲') : ''}</button></th>`;
  return `<table><thead><tr>${th('nombre', semanas ? 'Semana' : 'Producto')}${th('categoria', semanas ? 'Fechas' : 'Categoría', 'extra')}${th('unidades', 'Unidades vendidas', 'n')}<th class="n">Participación</th></tr></thead>
    <tbody>${lista.map(f => `<tr><td><b>${esc(f.nombre)}</b></td><td class="extra gris">${esc(f.categoria)}</td><td class="n"><b>${n0(f.unidades)}</b></td><td class="c-parte"><i><i style="width:${c.r.unidades ? f.unidades / c.r.unidades * 100 : 0}%"></i></i><span>${pct(f.unidades, c.r.unidades)}</span></td></tr>`).join('') || `<tr><td colspan="4" class="gris">${c.r.porProducto.length ? 'Nada con ese filtro.' : 'No elegiste ningún producto.'}</td></tr>`}</tbody>
    <tfoot><tr><td>Total general</td><td class="extra"></td><td class="n">${n0(c.r.unidades)}</td><td class="n">${c.r.unidades ? '100.0%' : '0.0%'}</td></tr></tfoot></table>`;
}
function barras(c) {
  const semanas = (S.ver.cGraf ?? 'producto') === 'semana';
  const lista = semanas ? c.r.porSemana.map((s, i) => [`Semana ${i + 1} · ${corta(s.desde)}`, s.unidades]) : c.r.porProducto.filter(p => p.unidades).slice(0, 10).map(p => [p.nombre, p.unidades]);
  const max = Math.max(1, ...lista.map(x => x[1]));
  return lista.length && c.r.unidades ? `<ol class="c-barras">${lista.map(([t, n]) => `<li><span title="${esc(t)}">${esc(t)}</span><div><i style="width:${n / max * 100}%"></i><b>${n0(n)}</b></div></li>`).join('')}</ol>` : '<p class="gris" style="padding:20px 0">Sin ventas con estos filtros.</p>';
}

// ---------- pantalla ----------
export function vistaConsulta(pestanas) {
  const c = estado(), q = S.ver.cq, plata = puede('plata');
  const gente = [...new Set(c.V.ventas.map(v => v.quien))].sort();
  const meses = [...new Set(c.V.ventas.map(v => v.fecha.slice(0, 7)))].sort().reverse();
  const mesEntero = meses.find(m => q.desde === m + '-01' && q.hasta === L.finDeMes(m)) ?? '';
  const nombres = [...new Set(c.r.porProducto.filter(p => p.unidades).map(p => p.categoria))];
  const cifra = (t, n, nota, clase = '') => `<div><small>${t}</small><p><b class="${clase}">${n}</b><span>${nota}</span></p></div>`;
  return `<div class="pantalla consulta">
    <div class="c-cab pr-cab"><span class="c-icono">${ICONO.caja}</span><div><small class="ceja">Unidades vendidas por producto</small><h1>Consulta de productos</h1></div>
      <p class="frase">Elige fechas y productos o categorías completas, y consulta cuántas unidades se vendieron.</p>${pestanas}</div>

    <div class="c-filtros">
      <fieldset><legend>${ICONO.fechas}Fechas</legend>
        <div class="c-rapidos">${RAPIDOS.map(([v, t]) => `<button type="button" data-rapido="${v}" aria-pressed="${igual(L.periodoRapido(hoy(), v), [q.desde, q.hasta])}">${t}</button>`).join('')}</div>
        <div class="c-campos"><label>Mes completo<select id="c-mes">${opcion('', 'Elegir mes…', mesEntero)}${meses.map(m => opcion(m, fecha(m + '-01', { month: 'long', year: 'numeric' }), mesEntero)).join('')}</select></label>
          <label>Desde<input type="date" id="c-desde" value="${q.desde}" max="${hoy()}"></label><label>Hasta<input type="date" id="c-hasta" value="${q.hasta}"></label></div></fieldset>
      <fieldset><legend>${ICONO.alcance}Alcance</legend>
        <label>Bodega<select id="c-bodega">${opcion('', yo().bodegas ? 'Mis bodegas' : 'Todas las bodegas', q.bodega)}${c.V.bodegas.map(b => opcion(b, b, q.bodega)).join('')}</select></label>
        <label>Vendedor<select id="c-quien">${opcion('', 'Todos los vendedores', q.quien)}${gente.map(g => opcion(g, g, q.quien)).join('')}</select></label></fieldset>
      <fieldset><legend>${ICONO.productos}Productos</legend><div id="c-prods">${elegidor(c.V)}</div></fieldset>
      <div class="c-accion"><button type="button" id="consultar" class="${igual(S.ver.cq, S.ver.cqa) ? '' : 'pendiente'}">${ICONO.lupa}Consultar</button>
        <button type="button" class="enlace" id="c-predeterminada">↺ Consulta predeterminada</button></div>
    </div>

    <div class="c-titulo"><div><h2>${periodo(c.q.desde, c.q.hasta)}</h2>
        <p>${esc(c.bodegas.length === 1 ? c.bodegas[0] : yo().bodegas ? 'Mis bodegas' : 'Todas las bodegas')} · ${esc(c.q.quien || 'Todos los vendedores')} · ${c.r.dias} ${L.plural(c.r.dias, 'día')} · ${c.r.porSemana.length} ${L.plural(c.r.porSemana.length, 'semana')} (lunes a domingo)</p></div>
      <div class="c-sacar"><button type="button" data-sacar="excel">Excel</button><button type="button" data-sacar="csv">CSV</button><button type="button" data-sacar="copiar">Copiar tabla</button></div></div>

    <div class="c-cifras">
      ${cifra('Unidades vendidas', n0(c.r.unidades), plata ? `${dinero(c.r.monto)} en venta neta` : 'en el período', 'oro')}
      ${cifra('Productos consultados', n0(c.r.porProducto.length), `${n0(c.r.conVenta)} con venta en el período`)}
      ${cifra('Categorías', new Set(c.r.porProducto.map(p => p.categoria)).size, esc(nombres.slice(0, 3).join(', ') + (nombres.length > 3 ? '…' : '')) || 'sin ventas')}
      ${cifra('Promedio por semana', n0(c.r.porSemanaPromedio), 'unidades cada 7 días')}
    </div>

    <div class="c-abajo">
      <section><div class="c-cabeza"><div class="c-tabs">${pestanitas('cvista', S.ver.cVista ?? 'producto')}</div>
          <input id="c-filtro" type="search" value="${esc(S.ver.cFiltro ?? '')}" placeholder="Filtrar resultados…" aria-label="Filtrar resultados"></div>
        <div class="c-tabla" id="c-tabla">${tabla(c)}</div></section>
      <section><div class="c-cabeza"><h3 id="c-graf-titulo">Gráfico · ${(S.ver.cGraf ?? 'producto') === 'semana' ? 'por semana' : 'por producto'}</h3><div class="c-tabs">${pestanitas('cgraf', S.ver.cGraf ?? 'producto')}</div></div>
        <div class="c-grafico" id="c-grafico">${barras(c)}</div></section>
    </div>
    <p class="c-nota">Los productos con 0 unidades no tuvieron venta en el período con estos filtros.${S.E.empresa ? '' : ' Datos de demostración.'}</p>
  </div>`;
}

export function conectarConsulta() {
  const c = estado();
  conectarElegidor(c.V);
  const armar = cambios => { S.ver.cq = { ...S.ver.cq, ...cambios }; S.pintar(); };
  al('[data-rapido]', 'click', ev => { const [desde, hasta] = L.periodoRapido(hoy(), ev.currentTarget.dataset.rapido); armar({ desde, hasta }); });
  al('#c-mes', 'change', ev => { const m = ev.target.value; if (m) armar({ desde: m + '-01', hasta: L.finDeMes(m) }); });
  al('#c-desde', 'change', ev => { const desde = ev.target.value; if (desde) armar({ desde, hasta: S.ver.cq.hasta < desde ? desde : S.ver.cq.hasta }); });
  al('#c-hasta', 'change', ev => { const hasta = ev.target.value; if (hasta) armar({ hasta, desde: S.ver.cq.desde > hasta ? hasta : S.ver.cq.desde }); });
  al('#c-bodega', 'change', ev => armar({ bodega: ev.target.value }));
  al('#c-quien', 'change', ev => armar({ quien: ev.target.value }));
  al('#consultar', 'click', () => { S.ver.cqa = { ...S.ver.cq }; S.ver.cAbierto = false; S.ver.cFiltro = ''; S.pintar(); });
  al('#c-predeterminada', 'click', () => { S.ver.cqa = inicial(); S.ver.cq = null; S.ver.cAbierto = false; S.ver.cBusca = ''; S.ver.cFiltro = ''; S.ver.cOrden = null; S.pintar(); });
  al('[data-sacar]', 'click', ev => sacar(estado(), ev.currentTarget.dataset.sacar));

  const soloTabla = () => {
    $('#c-tabla').innerHTML = tabla(c);
    al('[data-orden]', 'click', ev => {
      const campo = ev.currentTarget.dataset.orden, antes = S.ver.cOrden ?? { campo: 'unidades', dir: -1 };
      S.ver.cOrden = { campo, dir: antes.campo === campo ? -antes.dir : campo === 'unidades' ? -1 : 1 };
      soloTabla();
    });
  };
  soloTabla();
  al('#c-filtro', 'input', ev => { S.ver.cFiltro = ev.target.value; soloTabla(); });
  al('[data-cvista]', 'click', ev => {
    S.ver.cVista = ev.currentTarget.dataset.cvista; S.ver.cOrden = null;
    for (const b of $$('[data-cvista]')) b.setAttribute('aria-pressed', b === ev.currentTarget);
    soloTabla();
  });
  al('[data-cgraf]', 'click', ev => {
    S.ver.cGraf = ev.currentTarget.dataset.cgraf;
    for (const b of $$('[data-cgraf]')) b.setAttribute('aria-pressed', b === ev.currentTarget);
    $('#c-graf-titulo').textContent = 'Gráfico · ' + (S.ver.cGraf === 'semana' ? 'por semana' : 'por producto');
    $('#c-grafico').innerHTML = barras(c);
  });
}

// Se cierra el elegidor al tocar fuera. Los botones de adentro se redibujan, por eso se mira la ruta del clic.
addEventListener('click', ev => {
  const panel = $('.c-elegir');
  if (panel?.open && !ev.composedPath().some(n => n.id === 'c-prods')) panel.open = false;
});
