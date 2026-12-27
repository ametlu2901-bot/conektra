// Ventas y gastos: listas, formularios, importar archivos y exportar.
import * as db from '../datos.js?v=a362364d';
import * as C from '../contabilidad.js?v=4d2ad3a8';
import { I } from '../iconos.js?v=08f49dad';
import { libroEnlaza } from '../excel.js?v=862ae90a';
import { ACEPTA, ACEPTA_TABLAS, MAX_ARCHIVOS, desempacar, esTablaArchivo, leerArchivoBot } from '../archivo.js?v=6e23dede';
import { abrirImportador } from '../importador.js?v=1eb7c06b';
import { fechaRara } from '../revision.js?v=969d5a54';
import { cuentaActual } from './banco.js?v=6bd68a3f';
import { dialogoNota, notaTxt, panelClientes } from './clientes.js?v=6bd68a3f';
import { alCambiarDeNegocio, $, FORMA, SISTEMA, V, anular, aviso, bloqueado, cabecera, campo, cerrado, dialogo, dinero, esc, fechaCorta, fijar, hoyMes, irAlMesConDatos, leyendo, mes, mesSolo, nombreMes, plural, render, ventasTab, filtroAutomatico, filtroCompacto, cifras, panelFiltros, quitarFiltros } from './comun.js?v=05028c2e';
import { dialogoFactura } from './conexiones.js?v=702a2809';
import { panelInventario } from './inventario.js?v=6bd68a3f';

let gastosTab = 'gastos', buscarGasto = '', tBuscarGasto = 0;
export const verGastos = tab => { gastosTab = tab; buscarGasto = ''; quitarFiltros('gastos.'); fijar.conteoAbierto(null); };
/** Cómo va una venta a crédito: por cobrar (con su vencimiento), vencida o cobrada. */
export function estadoCobro(v, deuda = new Map(db.porCobrar().map(x => [x.venta.id, x]))) {
  const x = deuda.get(v.id);
  if (!x) return '<span class="pill pill--pagado">A crédito · cobrada</span>';
  return `<span class="pill ${x.estado === 'vencida' ? 'pill--vencido' : 'pill--aviso'}">${x.estado === 'vencida' ? `Vencida hace ${plural(-x.dias, 'día', 'días')}` : `Por cobrar · vence ${fechaCorta(x.vence)}`}</span>`;
}
/** Si con esta venta el cliente pasa su límite de crédito, avisarlo (no se bloquea). */
function avisoLimite(nombre) {
  const c = nombre && db.clientes().find(x => x.nombre === nombre || x.compras.some(v => v.cliente === nombre));
  if (c?.sobreLimite) setTimeout(() => aviso(`${c.nombre} pasó su límite de crédito: debe ${dinero(c.porCobrar)} de ${dinero(c.limite_credito)}.`, true), 600);
}
V.ventas = () => {
  if (db.rol() === 'registra') fijar.ventasTab('ventas');   // lo por cobrar depende de los cobros, que ve el dueño o el contador
  const tabs = db.rol() === 'registra' ? '' : `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${[['ventas', 'Ventas del mes'], ['clientes', `Clientes y por cobrar${db.porCobrar().length ? ` (${db.porCobrar().length})` : ''}`]].map(([id, t]) => `<button type="button" role="tab" data-ventas-tab="${id}" aria-selected="${ventasTab === id}">${t}</button>`).join('')}</div></div>`;
  if (ventasTab === 'clientes' && !db.permite('credito')) return `<div class="cab-vista"><div><h1>Ventas</h1><p>Tus ventas del mes y, con el plan Negocio, tus clientes a crédito.</p></div></div>${tabs}${bloqueado('credito')}`;
  if (ventasTab === 'clientes') return `<div class="cab-vista"><div><h1>Ventas</h1><p>Tus clientes, lo que te deben y cuándo vence. Se arma solo con tus ventas a crédito.</p></div><div class="cu-cab">${db.mesCerrado(hoyMes()) ? '' : `<button type="button" class="btn btn--tinta" id="venta-credito">${I.mas} Venta a crédito</button>`}</div></div>` + tabs + panelClientes();
  const R = db.mes(mes), deuda = new Map(db.porCobrar().map(x => [x.venta.id, x]));
  const origen = v => v.origen === 'manual' ? '<span class="pill pill--neutro">A mano</span>' : v.origen === 'canales' ? '<span class="pill pill--info">Enlaza canales</span>' : v.origen === 'archivo' ? '<span class="pill pill--neutro">De archivo</span>' : `<span class="pill pill--pagado">${esc(SISTEMA[v.origen] || v.origen)}</span>`;
  // filtros que salen solos de las ventas del mes: cliente, sucursal y forma de pago
  const delCliente = new Map(); for (const c of db.clientes()) for (const v of c.compras) delCliente.set(v.id, c);
  const FV = [
    filtroAutomatico('ventas.cliente', 'Cliente', R.ventas, v => { const c = delCliente.get(v.id); return c ? [c.clave, c.nombre] : v.cliente ? [v.cliente.trim().toLowerCase(), v.cliente.trim()] : ['_sin', 'Sin nombre']; }, v => v.monto, 'Más clientes', 'usuario'),
    filtroAutomatico('ventas.sucursal', 'Sucursal', R.ventas, v => v.sucursal ? [v.sucursal, v.sucursal] : ['_sin', 'Sin sucursal'], v => v.monto, 'Más sucursales', 'tienda'),
    filtroAutomatico('ventas.forma', 'Forma', R.ventas, v => { const t = v.forma === 'credito' ? 'A crédito' : FORMA[v.forma] || 'Otro'; return [t, t]; }, v => v.monto, 'Más formas', 'pago'),
  ];
  const lista = R.ventas.filter(v => FV.every(f => f.pasa(v))), elegidos = FV.map(f => f.elegido?.nombre).filter(Boolean);
  const filas = [...lista].reverse().map(v => `<tr><td class="tenue">${fechaCorta(v.fecha)}</td><td><b>${esc(v.cliente || v.concepto || 'Venta')}</b>${v.cliente && v.concepto ? `<small>${esc(v.concepto)}</small>` : ''}${v.referencia ? `<small class="mono">${esc(v.referencia)}</small>` : ''}</td>
      <td>${esc(v.sucursal) || '<span class="tenue">—</span>'}</td><td>${origen(v)}</td><td class="tenue">${v.forma === 'credito' ? estadoCobro(v, deuda) : esc(FORMA[v.forma] || 'Otro')}</td><td class="num"><b>${dinero(v.monto)}</b>${notaTxt(v.id)}</td>
      <td class="acciones">${['manual', 'archivo', 'correo'].includes(v.origen) && !db.mesCerrado(v.fecha) ? `<button type="button" class="icono-btn" data-editar-venta="${esc(v.id)}" aria-label="Editar">${I.lapiz}</button>` : ''}${v.origen === 'canales' || db.mesCerrado(v.fecha) ? '' : `<button type="button" class="icono-btn" data-anular-venta="${esc(v.id)}" aria-label="Anular" title="Anular">${I.basura}</button>`}${v.origen === 'canales' || db.rol() === 'registra' ? '' : `<button type="button" class="icono-btn" data-nota-venta="${esc(v.id)}" aria-label="Nota de crédito" title="Nota de crédito (devolución o descuento)">${I.deshacer}</button>`}${v.origen === 'canales' ? '' : (() => { const f = db.facturasDe(v.id).at(-1); return `<button type="button" class="icono-btn${f ? ' cu-fe-hecha' : ''}" data-factura-venta="${esc(v.id)}" aria-label="Factura electrónica" title="${f ? `Factura electrónica ${esc(f.punto)}-${String(f.numero).padStart(10, '0')}${f.estado === 'demo' ? ' (demostración: no va a la DGI)' : ''}` : 'Emitir factura electrónica (DGI)'}">${I.factura}</button>${f?.estado === 'demo' ? '<small class="cu-fe-demo">demo</small>' : ''}`; })()}</td></tr>`).join('');
  return cabecera('Ventas', 'Todo lo que entra: lo que registras aquí, lo que llega de tus sistemas conectados y los cobros de Enlaza canales.', db.mesCerrado(mes) ? '' : `<button type="button" class="btn btn--tinta" id="nueva-venta">${I.mas} Agregar venta</button>`) + tabs + cerrado() + (db.mesCerrado(mes) ? '' : zona('ventas')) + panelFiltros(FV, 'ventas.', `Viendo <b>${lista.length} de ${R.ventas.length}</b> ventas ${db.permisos().ver ? ` · <b>${dinero(lista.reduce((t, v) => t + v.monto, 0))}</b>` : ''}`) + `
    <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Fecha</th><th>Venta</th><th>Sucursal</th><th>De dónde</th><th>Forma</th><th class="num">Total</th><th></th></tr></thead>
      <tbody>${filas || (elegidos.length ? `<tr><td colspan="7" class="vacio">Nada con esos filtros. <button type="button" class="btn btn--mini btn--tinta" data-quitar-filtros="ventas.">Quitar filtros</button></td></tr>` : `<tr><td colspan="7" class="vacio">No hay ventas en ${esc(mesSolo(mes))}. ${irAlMesConDatos(db.ventas().filter(v => !v.anulado_el), 'venta', 'ventas') || 'Agrégalas a mano o conecta tu sistema de cobros en Conexiones.'}</td></tr>`)}</tbody>
      ${R.ventas.length && db.permisos().ver ? `<tfoot><tr><td colspan="5">${elegidos.length ? `Total de ${esc(elegidos.join(' · '))} <span class="tenue">· ${plural(lista.length, 'venta', 'ventas')} de ${R.ventas.length}</span>` : 'Total del mes'}</td><td class="num"><b>${dinero(elegidos.length ? lista.reduce((t, v) => t + v.monto, 0) : R.entro)}</b></td><td></td></tr></tfoot>` : ''}</table></div>`;
};
/** `mini`: solo el botón, para cuando ya hay datos y la zona grande estorba. */
export const zona = (tipo, mini = false) => mini && !leyendo ? `<div class="subir4 subir4--mini" id="zona" data-tipo="${tipo}"><label class="btn ${tipo === 'banco' ? 'btn--mini btn--tinta' : 'btn--suave'}" for="archivo">${I.subir} ${tipo === 'banco' ? 'Subir extracto' : 'Subir factura'}</label><input type="file" id="archivo" accept="${tipo === 'banco' ? `${ACEPTA_TABLAS},.pdf,.txt` : ACEPTA}" multiple hidden></div>` : `<div class="subir4 subir4--grande${leyendo ? ' subir4--leyendo' : ''}" id="zona" data-tipo="${tipo}">
    <label class="subir4__zona" for="archivo">${I.subir}<span><b>${leyendo ? `Leyendo ${esc(leyendo)}…` : tipo === 'bandeja' ? 'O sube documentos aquí' : tipo === 'gastos' ? 'Sube tus facturas y recibos' : tipo === 'ventas' ? 'Importa ventas de otro sistema' : 'Sube el extracto del banco'}</b>
      <small>${leyendo ? 'Puede tardar unos segundos.' : tipo === 'bandeja' ? `PDF, fotos, Word, Excel, XML o un zip, hasta ${MAX_ARCHIVOS} a la vez: facturas, extractos, comprobantes de pago, notas de crédito. La IA ve qué es cada uno y lo pone en su sección.` : tipo === 'ventas' ? 'Excel, CSV o JSON exportado de tu punto de venta o tienda. Antes de importar ves cómo quedará cada fila. Si tu caja separa la tarjeta de débito, escribe «Clave» o «débito» en el concepto de esas ventas: así el banco las cuadra aparte.' : tipo === 'gastos' ? `Fotos, PDF, Word, Excel, XML o un zip; hasta ${MAX_ARCHIVOS} a la vez. La IA saca proveedor, fecha, total e ITBMS, y tú eliges qué guardar.` : 'Excel, CSV o JSON del estado de cuenta (el PDF se lee con IA). Cada movimiento se cuadra con tus ventas y gastos.'}</small></span>
      ${leyendo ? '' : '<span class="btn btn--tinta btn--mini subir4__boton">Elegir archivos</span>'}</label>
    <input type="file" id="archivo" accept="${tipo === 'banco' ? `${ACEPTA_TABLAS},.pdf,.txt` : tipo === 'ventas' ? ACEPTA_TABLAS : ACEPTA}" multiple hidden${leyendo ? ' disabled' : ''}></div>`;
/** Cómo va una compra a crédito: por pagar (con su vencimiento), vencida o pagada. */
export function estadoCredito(g, deuda = new Map(db.porPagar().map(x => [x.gasto.id, x]))) {
  const x = deuda.get(g.id);
  if (!x) return '<span class="pill pill--pagado">A crédito · pagada</span>';
  return `<span class="pill ${x.estado === 'vencida' ? 'pill--vencido' : 'pill--aviso'}">${x.estado === 'vencida' ? `Vencida hace ${plural(-x.dias, 'día', 'días')}` : `Por pagar · vence ${fechaCorta(x.vence)}`}</span>`;
}
V.gastos = () => {
  const tabsG = `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${[['gastos', 'Gastos del mes'], ['inventario', 'Inventario']].map(([id, t]) => `<button type="button" role="tab" data-gastos-tab="${id}" aria-selected="${gastosTab === id}">${t}</button>`).join('')}</div></div>`;
  if (gastosTab === 'inventario' && !db.permite('inventario')) return `<div class="cab-vista"><div><h1>Gastos</h1><p>Tus gastos del mes y, con el plan Negocio, el inventario.</p></div></div>${tabsG}${bloqueado('inventario')}`;
  if (gastosTab === 'inventario') return `<div class="cab-vista"><div><h1>Gastos</h1><p>El inventario se cuenta al cierre del mes: Enlaza Cuentas ajusta solo el costo de ventas (inventario inicial + compras − inventario final).</p></div></div>` + tabsG + panelInventario();
  const R = db.mes(mes), deuda = new Map(db.porPagar().map(x => [x.gasto.id, x]));
  // se agrupa como Proveedores (mismo RUC o nombre parecido): una factura sin RUC no queda aparte
  const delProveedor = new Map(); for (const p of db.proveedores()) for (const g of p.compras) delProveedor.set(g.id, p);
  const FG = [
    filtroCompacto('gastos.proveedor', 'Proveedor', R.gastos, g => { const p = delProveedor.get(g.id); return p ? [p.clave, p.nombre] : ['_sin', 'Sin proveedor']; }, g => g.monto),
    filtroCompacto('gastos.categoria', 'Categoría', R.gastos, g => [g.categoria || 'Otros', g.categoria || 'Otros'], g => g.monto),
    filtroCompacto('gastos.forma', 'Forma de pago', R.gastos, g => { const t = g.forma === 'credito' ? 'A crédito' : FORMA[g.forma] || 'Otro'; return [t, t]; }, g => g.monto),
  ];
  const q = buscarGasto.trim().toLowerCase();
  const lista = R.gastos.filter(g => FG.every(f => f.pasa(g)) && (!q || `${g.proveedor} ${g.concepto} ${g.categoria} ${g.numero_factura ?? ''} ${g.monto}`.toLowerCase().includes(q))), suma = k => lista.reduce((s, g) => s + (g[k] || 0), 0);
  const filtrado = !!q || FG.some(f => f.elegido);
  const filas = [...lista].reverse().map(g => `<tr><td class="tenue">${fechaCorta(g.fecha)}</td><td><b>${esc(g.proveedor || g.concepto)}</b>${g.proveedor && g.concepto ? `<small>${esc(g.concepto)}</small>` : ''}</td>
      <td>${esc(g.categoria)}</td><td class="tenue">${g.forma === 'credito' ? estadoCredito(g, deuda) : esc(FORMA[g.forma] || 'Otro')}</td><td class="num tenue">${g.itbms ? dinero(g.itbms) : '—'}</td><td class="num"><b>${dinero(g.monto)}</b>${notaTxt(g.id)}</td>
      <td class="acciones">${db.mesCerrado(g.fecha) ? '' : `<button type="button" class="icono-btn" data-editar-gasto="${esc(g.id)}" aria-label="Editar">${I.lapiz}</button><button type="button" class="icono-btn" data-anular-gasto="${esc(g.id)}" aria-label="Anular" title="Anular">${I.basura}</button>`}${db.rol() === 'registra' ? '' : `<button type="button" class="icono-btn" data-nota-gasto="${esc(g.id)}" aria-label="Nota de crédito" title="Nota de crédito del proveedor (devolución o descuento)">${I.deshacer}</button>`}</td></tr>`).join('');
  const cerradoMes = db.mesCerrado(mes), conZona = !cerradoMes && !leyendo && R.gastos.length;
  const porRevisar = db.porRevisar().filter(b => (b.tipo ?? 'factura_compra') === 'factura_compra').length;
  const debe = db.rol() === 'registra' ? null : db.porPagar();
  const arriba = cifras([
    db.permisos().ver ? { t: `Gastos de ${esc(mesSolo(mes))}`, v: dinero(R.salio), s: `${plural(R.gastos.length, 'gasto', 'gastos')} · ITBMS ${dinero(R.itbmsPagado)}` }
      : { t: `Gastos de ${esc(mesSolo(mes))}`, v: R.gastos.length, s: 'registrados' },
    { t: 'Facturas por revisar', v: porRevisar, s: porRevisar ? '<a href="#/bandeja">Revisarlas en la Bandeja</a>' : 'Nada pendiente', clase: porRevisar ? 'cu-tres__c--ambar' : '' },
    ...(debe ? [{ t: 'Por pagar a proveedores', v: dinero(debe.reduce((a, x) => a + x.saldo, 0)), s: debe.length ? '<a href="#/proveedores">Ver las facturas</a>' : 'No debes nada' }] : []),
  ]);
  const barra = R.gastos.length ? `<div class="cu-busca"><input type="search" id="buscar-gasto" placeholder="Buscar proveedor, concepto o monto" value="${esc(buscarGasto)}" aria-label="Buscar gasto">${FG.map(f => f.barra).join('')}${filtrado ? `<button type="button" class="btn btn--mini btn--suave" data-quitar-gastos>${I.cerrar} Quitar filtros</button>` : ''}</div>` : '';
  const vacio = filtrado && R.gastos.length ? `Nada con esos filtros. <button type="button" class="btn btn--mini btn--tinta" data-quitar-gastos>Quitar filtros</button>` : `No hay gastos en ${esc(mesSolo(mes))}. ${irAlMesConDatos(db.gastos().filter(g => !g.anulado_el), 'gasto', 'gastos') || 'Sube tus facturas o registra uno.'}`;
  return cabecera('Gastos', 'Lo que sale: facturas y recibos con su ITBMS y su categoría.', (conZona ? zona('gastos', true) : '') + (cerradoMes ? '' : `<button type="button" class="btn btn--tinta" id="nuevo-gasto">${I.mas} Registrar gasto</button>`))
    + tabsG + cerrado() + (cerradoMes || conZona ? '' : zona('gastos')) + arriba + barra + `
    <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Fecha</th><th>Proveedor</th><th>Categoría</th><th>Forma</th><th class="num">ITBMS</th><th class="num">Total</th><th></th></tr></thead>
      <tbody>${filas || `<tr><td colspan="7" class="vacio">${vacio}</td></tr>`}</tbody>
      ${R.gastos.length && db.permisos().ver ? `<tfoot><tr><td colspan="4">${filtrado ? `Total de lo que se ve <span class="tenue">· ${plural(lista.length, 'gasto', 'gastos')} de ${R.gastos.length}</span>` : 'Total del mes'}</td><td class="num">${dinero(filtrado ? suma('itbms') : R.itbmsPagado)}</td><td class="num"><b>${dinero(filtrado ? suma('monto') : R.salio)}</b></td><td></td></tr></tfoot>` : ''}</table></div>`;
};
// ------------------------------------------------------------------ formularios
export const hoy = () => db.hoyPanama();
// Lo de todos los días va a la vista (cuánto, cómo y qué); lo fiscal de más detalle, plegado.
const montoGrande = (etiqueta, v) => `<div class="cu-monto">${campo(etiqueta, `<input name="monto" type="number" inputmode="decimal" step="0.01" min="0.01" required placeholder="0.00" value="${v ?? ''}">`)}</div>`;
function formas(titulo, lista, elegida) {
  const sel = lista.some(([f]) => f === elegida) ? elegida : lista[0][0];
  return `<fieldset class="cu-formas"><legend>${titulo}</legend>${lista.map(([f, t]) => `<label><input type="radio" name="forma" value="${f}"${f === sel ? ' checked' : ''}><span>${t.split(' (')[0]}</span></label>`).join('')}</fieldset>`;
}
/** Sugiere los nombres que ya usaste (clientes o proveedores) sin obligar a elegir uno. */
function conLista(id, nombres, html) {
  return html + `<datalist id="${id}">${[...new Set(nombres.filter(Boolean))].slice(0, 200).map(n => `<option value="${esc(n)}"></option>`).join('')}</datalist>`;
}
// en un gasto manda lo que dice la factura: el ITBMS no se supone; si se elige una tasa, se calcula
const TASAS = [[7, '7 %'], [10, '10 % (licores, hospedaje)'], [15, '15 % (tabaco)'], [0, 'Exento']];
const tasaYMonto = (x, etiqueta, vacio, deFactura = false) => `<div class="cu-dos">${campo('Tasa de ITBMS', `<select name="tasa_itbms" aria-label="Tasa de ITBMS">${(deFactura ? [['', 'La de la factura'], ...TASAS] : TASAS).map(([t, n]) => `<option value="${t}"${t === (x.tasa_itbms ?? (deFactura ? '' : 7)) ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}${campo(etiqueta, `<input name="itbms" type="number" step="0.01" min="0" value="${x.itbms ?? ''}"${vacio ? ` placeholder="${vacio}"` : ''}>`)}</div>`;
const mas = (titulo, abierto, html) => `<details class="cu-mas"${abierto ? ' open' : ''}><summary>${titulo}</summary><div>${html}</div></details>`;
/** La fecha que se propone al anotar: hoy; si se está viendo un mes pasado sin cerrar, la última anotada en ese mes (o su último día). */
export function fechaSugerida() {
  const h = hoy(); if (!mes || mes >= h.slice(0, 7) || db.mesCerrado(mes)) return h;
  const usadas = [...db.ventas(), ...db.gastos()].map(x => String(x.fecha ?? '')).filter(f => f.startsWith(mes)).sort();
  return usadas.at(-1) ?? new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5), 0)).toISOString().slice(0, 10);
}
const campoFecha = dada => campo('Fecha', `<input name="fecha" type="date" required value="${esc(dada || fechaSugerida())}">`);
/** Si la fecha propuesta no es de este mes, se dice por qué (va debajo de la fila, para no descuadrarla). */
const notaFecha = dada => !dada && fechaSugerida().slice(0, 7) !== hoy().slice(0, 7) ? `<p class="nota">Estás viendo ${esc(nombreMes(mes).toLowerCase())}: la fecha sale en ese mes.</p>` : '';
const camposVenta = (v = {}) => montoGrande('¿Cuánto vendiste? <small>Total cobrado, con ITBMS</small>', v.monto)
  + formas('¿Cómo te pagaron?', db.FORMAS_VENTA, v.forma || 'efectivo')
  + `<div data-vence${v.forma === 'credito' ? '' : ' hidden'}>${campo('Vence (fecha en que te paga)', `<input name="vence" type="date" value="${esc(v.vence || '')}">`)}<small class="tenue">A crédito hay que decir a quién. Sin fecha, se usan los días de crédito del cliente (o 30).</small></div>`
  + campo('¿Qué vendiste?', `<input name="concepto" maxlength="160" value="${esc(v.concepto || '')}" placeholder="Ej.: Pedido de pasteles">`)
  + `<div class="cu-dos">${conLista('dl-clientes', db.clientes().map(c => c.nombre), campo('Cliente', `<input name="cliente" maxlength="80" list="dl-clientes" autocomplete="off" value="${esc(v.cliente || '')}" placeholder="Opcional">`))}${campoFecha(v.fecha)}</div>${notaFecha(v.fecha)}`
  + mas('Más detalles: RUC, factura, sucursal e ITBMS', !!(v.id || v.cliente_ruc || v.numero_factura || v.sucursal),
    `<div class="cu-dos">${campo('RUC del cliente', `<input name="cliente_ruc" maxlength="40" value="${esc(v.cliente_ruc || '')}" placeholder="Ej.: 8-123-4567">`)}${campo('N.º de factura', `<input name="numero_factura" maxlength="40" value="${esc(v.numero_factura || '')}">`)}</div>`
    + campo('Sucursal', `<input name="sucursal" maxlength="60" value="${esc(v.sucursal || '')}">`)
    + tasaYMonto(v, 'ITBMS', db.cobraItbms() ? 'Se calcula solo' : '0.00'));
export const camposGasto = (g = {}) => montoGrande(`${g.forma === 'credito' ? '¿De cuánto es la factura?' : '¿Cuánto pagaste?'} <small>Total de la factura, con ITBMS</small>`, g.monto)
  + formas(g.forma === 'credito' ? '¿Cómo se paga?' : '¿Cómo se pagó?', db.FORMAS_GASTO, g.forma || 'transferencia')
  + `<div data-vence${g.forma === 'credito' ? '' : ' hidden'}>${campo('Vence (fecha para pagarla)', `<input name="vence" type="date" value="${esc(g.vence || '')}">`)}<small class="tenue">Si lo dejas vacío, se usan los días de crédito del proveedor (o 30).</small></div>`
  + conLista('dl-proveedores', db.proveedores().map(p => p.nombre), campo('¿A quién?', `<input name="proveedor" maxlength="80" list="dl-proveedores" autocomplete="off" value="${esc(g.proveedor || '')}" placeholder="Ej.: Super 99">`))
  + `<div class="cu-dos">${campo('Categoría', `<select name="categoria">${db.categorias().map(c => `<option${c === (g.categoria || 'Otros') ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`)}${campoFecha(g.fecha)}</div>${notaFecha(g.fecha)}`
  + `<div class="cu-dos">${campo('RUC del proveedor (con DV)', `<input name="proveedor_ruc" maxlength="40" value="${esc(g.proveedor_ruc || '')}" placeholder="Ej.: 155612345-2-2016 DV 12">`)}${campo('N.º de factura', `<input name="numero_factura" maxlength="40" value="${esc(g.numero_factura || '')}" placeholder="Como sale en la factura">`)}</div>`
  // el ITBMS va a la vista: escondido se quedaba sin anotar y la compra perdía su crédito fiscal
  + tasaYMonto(g, 'ITBMS de la factura', 'Lo que dice', true)
  + mas('Más detalles: qué se compró', !!(g.id || g.concepto),
    campo('Qué se compró', `<input name="concepto" maxlength="160" value="${esc(g.concepto || '')}">`));
const cerradoEn = (...fechas) => { const f = fechas.find(x => x && db.mesCerrado(x)); return f ? `${nombreMes(f.slice(0, 7))} está cerrado: cambia la fecha o reabre el mes en Cierre del mes.` : null; };
/** Un ITBMS que no tiene sentido: con tasa exenta, o mayor que el que cabe en ese total. */
function itbmsRaro(d) {
  if (!(+d.itbms > 0)) return '';
  if (d.tasa_itbms === '0') return 'Si es exento no lleva ITBMS: borra el monto o cambia la tasa.';
  const tasa = +d.tasa_itbms || 15, tope = +d.monto * tasa / (100 + tasa);
  return +d.itbms > tope + 0.1 ? `El ITBMS no puede pasar del ${tasa} % del total (${dinero(tope)}).` : '';
}
export const validar = (d, antes = null) => !(+d.monto > 0) ? 'Escribe el total.' : +d.monto > 100000000 ? 'Ese monto es demasiado grande: revísalo.' : itbmsRaro(d) ? itbmsRaro(d)
  : db.fechaRara(d.fecha) ? db.fechaRara(d.fecha)
  : cerradoEn(d.fecha, antes?.fecha) ? cerradoEn(d.fecha, antes?.fecha)
  // X6: con el plan que trae Planilla, los salarios salen de Planilla (así van el Seguro Social, el décimo y las vacaciones);
  // un gasto que ya estaba en «Planilla» se puede seguir editando
  // en una compra, un ITBMS en blanco no se toma por «exento» sin preguntar (quien no cobra ITBMS no lo descuenta: no importa)
  : d.proveedor !== undefined && d.tasa_itbms === '' && d.itbms === '' && db.cobraItbms() && !['Planilla', 'Impuestos'].includes(d.categoria) ? 'Falta el ITBMS: escribe lo que dice la factura, o elige la tasa (7 %) o «Exento».'
  : d.forma === 'credito' && d.vence && d.vence < d.fecha ?'La fecha de vencimiento no puede ser antes de la fecha de la factura.'
  : d.forma === 'credito' && d.proveedor !== undefined && !String(d.proveedor).trim() ? 'Escribe a quién le debes esta factura.'
  : d.categoria === 'Planilla' && db.permite('planilla') && antes?.categoria !== 'Planilla' ? 'Los salarios se registran en Planilla: así salen solos el Seguro Social, el décimo y las vacaciones. Ve a Planilla › Nueva planilla.' : null;
// «La de la factura» (tasa vacía) no dice que sea exenta: se respeta el ITBMS que está escrito
export const conItbms = d => { if (d.tasa_itbms === '') return d; const t = d.tasa_itbms === undefined ? 7 : +d.tasa_itbms;return { ...d, itbms: d.itbms === '' && db.cobraItbms() ? +d.monto * t / (100 + t) : t === 0 ? 0 : d.itbms }; };

// ------------------------------------------------------------------ leer archivos
// Tablas (Excel, CSV, JSON): vista previa con columnas, como el asistente de Excel; nada entra sin verlo.
// Fotos, PDF y Word de gastos o del banco: los lee la IA y se muestran para marcar antes de agregar.
function guardarImportados(tipo, todas, notas = []) {
  const posibles = todas.filter(f => !db.fechaRara(f.fecha)), raras = todas.length - posibles.length;
  if (raras) notas = [...notas, `${raras === 1 ? '1 fila no entró: su año está' : `${raras} filas no entraron: su año está`} fuera de lo posible.`];
  const filas = posibles.filter(f => !(f.fecha && db.mesCerrado(f.fecha))), cerradas = posibles.length - filas.length;
  if (cerradas) notas = [...notas, `${cerradas === 1 ? '1 fila no entró: es' : `${cerradas} filas no entraron: son`} de un mes cerrado.`];
  const ultimo = filas.map(f => f.fecha).filter(Boolean).sort().pop(); if (ultimo) fijar.mes(ultimo.slice(0, 7));
  const cola = notas.length ? ' ' + notas.join(' ') : '';
  if (tipo === 'banco') {
    const { nuevos, repetidos } = db.agregarMovimientos(filas, cuentaActual().id ?? null), cuadrados = db.cuadrarSolos();
    render(); return aviso(`${plural(nuevos, 'movimiento agregado', 'movimientos agregados')}${repetidos ? ` (${repetidos} ya estaban)` : ''} · ${cuadrados} cuadraron solos.${cola}`);
  }
  if (tipo === 'ventas') {
    const nuevas = db.agregarVentas(filas, 'archivo', { evitarRepetidos: true }), cuadrados = db.cuadrarSolos(), repetidas = nuevas.repetidas;
    render(); return aviso(`${plural(nuevas.length, 'venta importada', 'ventas importadas')}${repetidas ? ` (${repetidas} ya ${repetidas === 1 ? 'estaba' : 'estaban'})` : ''}${cuadrados ? ` · ${cuadrados} cuadraron con el banco` : ''}.${cola}`);
  }
  const nuevos = db.agregarGastos(filas, { evitarRepetidos: true }), cuadrados = db.cuadrarSolos();
  render(); aviso(`${plural(nuevos.length, 'gasto agregado', 'gastos agregados')}${nuevos.repetidos ? ` (${nuevos.repetidos} ya ${nuevos.repetidos === 1 ? 'estaba' : 'estaban'})` : ''}${cuadrados ? ` · ${cuadrados} cuadraron con el banco` : ''}.${cola}`);
}
// X8: si la IA no está (plan vencido, o el servidor dijo que no está activada), los PDF, fotos y TXT se avisan antes de leerlos
let iaNoDisponible = '';
alCambiarDeNegocio(() => { gastosTab = 'gastos'; buscarGasto = ''; iaNoDisponible = ''; });
// por qué un archivo no trae gastos, según lo que la IA vio que es
const NO_ES_GASTO = {
  pago_a_proveedor: 'es el comprobante de un pago que hiciste, no una compra nueva. Súbelo en la Bandeja y lo aplico a su factura por pagar.',
  cotizacion: 'es una cotización, proforma u orden de compra: todavía no es una compra. Registra la factura cuando llegue.',
  por_cobrar: 'lo emitió tu negocio: son ventas o lo que te deben tus clientes, no gastos. Súbelo en la Bandeja o en Ventas.',
  otro: 'no encontré facturas ni recibos de compra en este archivo.',
};
const esTabla = a => esTablaArchivo(a.name) || /\.json$/i.test(a.name || '');
export async function procesar(tipo, lista) {
  let { archivos, notas } = await desempacar(lista); const filas = [], tablas = [];
  if (archivos.length > MAX_ARCHIVOS) { notas.push(`Se leyeron los primeros ${MAX_ARCHIVOS} archivos.`); archivos = archivos.slice(0, MAX_ARCHIVOS); }
  const sinIa = db.enModoReal() && tipo !== 'ventas' ? (!db.habilitado() ? 'tu plan venció' : iaNoDisponible) : '';
  if (sinIa) {
    const conIa = archivos.filter(a => !esTabla(a));
    for (const a of conIa) notas.push(`«${a.name}»: ${tipo === 'banco' ? 'los PDF y TXT del banco' : 'las fotos, PDF y Word'} se leen con IA, y ahora no se puede (${sinIa}). ${tipo === 'banco' ? 'Sube el Excel o CSV que te da tu banco.' : 'Regístralo a mano o sube un Excel.'}`);
    archivos = archivos.filter(esTabla);
  }
  let sinCupo = false;
  try {
    for (const [k, archivo] of archivos.entries()) {
      fijar.leyendo(`«${archivo.name.slice(0, 34)}»${archivos.length > 1 ? ` (${k + 1} de ${archivos.length})` : ''}`); render();
      let leido; try { leido = await leerArchivoBot(archivo); } catch (e) { notas.push(e.message); continue; }
      if (leido.tipo === 'tabla') { tablas.push(leido); continue; }
      if (sinCupo) { notas.push(`«${leido.nombre}» quedó sin leer.`); continue; }
      if (tipo === 'ventas') { notas.push(`«${leido.nombre}»: para importar ventas sube un Excel, CSV o JSON.`); continue; }
      try {
        const r = await db.leerConIA(tipo, leido);
        if (r.demo) notas.push(`«${leido.nombre}»: en la demostración solo se leen tablas (Excel, CSV, JSON); con tu cuenta la IA lee fotos, PDF y Word.`);
        else if (r.error) { notas.push(`«${leido.nombre}»: ${r.error}`); if (r.codigo === 'tope_documentos') sinCupo = true; if (r.codigo === 'ia_apagada') iaNoDisponible = 'la lectura con IA no está activada'; else if (r.codigo === 'plan_vencido') iaNoDisponible = 'tu plan venció'; }
        else { let l = (tipo === 'gastos' ? r.gastos : r.movimientos) ?? [];
          if (tipo === 'gastos') { const creditos = l.filter(g => g.negativo).length; if (creditos) { l = l.filter(g => !g.negativo); notas.push(`«${leido.nombre}»: ${creditos === 1 ? '1 línea es un crédito o devolución' : `${creditos} líneas son créditos o devoluciones`} y no se registra como gasto; va como nota de crédito en su factura.`); } }
          filas.push(...l); if (!l.length) notas.push(`«${leido.nombre}»: ${tipo === 'gastos' && NO_ES_GASTO[r.que_es] || `la IA no encontró ${tipo === 'gastos' ? 'facturas ni recibos' : 'movimientos del banco'} en este archivo. Si es un reporte o un estado de cuenta, súbelo en Excel o regístralo a mano.`}`); }
      } catch (e) { console.error('[cuadre]', e); notas.push(`«${leido.nombre}»: no se pudo leer.`); }
    }
  } finally { fijar.leyendo(''); render(); }
  // cada tabla, con su vista previa; lo aceptado entra directo (ya se revisó fila por fila)
  const deTablas = [];
  for (const t of tablas) { const r = await abrirImportador(tipo, t, { esc, dinero, categorias: db.categorias(), cobraItbms: db.cobraItbms(), cerrado: db.mesCerrado }); if (r?.length) deTablas.push(...r); }
  if (deTablas.length && !filas.length) return guardarImportados(tipo, deTablas, notas);
  if (deTablas.length) guardarImportados(tipo, deTablas);
  if (!filas.length) return tablas.length ? (notas.length && aviso(notas.join(' '), true)) : aviso(notas.join(' ') || 'No encontramos nada que agregar.', true);
  if (tipo === 'banco') return guardarImportados('banco', filas, notas);
  const items = filas.map((g, n) => `<label class="lectura4__item"><input type="checkbox" name="g${n}" value="1" checked><span><b>${esc(g.proveedor || g.concepto)}</b> <em>${dinero(g.monto)}</em><small>${g.fecha ? (fechaRara(g.fecha) ? `<b class="ambar">${esc(g.fecha)}: ${fechaRara(g.fecha)}, revísala</b>` : esc(g.fecha)) : '<b class="ambar">Sin fecha: se pone hoy</b>'} · ${esc(g.categoria || 'Otros')}${g.itbms ? ` · ITBMS ${dinero(g.itbms)}` : ''}</small></span></label>`).join('');
  dialogo(`Encontramos ${plural(filas.length, 'gasto', 'gastos')}`, `${notas.length ? `<p class="nota">${esc(notas.join(' '))}</p>` : ''}<p class="tenue">Desmarca lo que no quieras. Después puedes editar cada uno.</p><div class="lectura4">${items}</div>`, datos => {
    const elegidos = filas.filter((_, n) => datos[`g${n}`]); if (!elegidos.length) return 'Marca al menos uno.';
    guardarImportados('gastos', elegidos);
  }, 'Agregar gastos');
}
/** Para las ventanas de gasto nuevo: avisa una vez si ese proveedor ya tiene una factura con ese número. */
export function avisoRepetido() {
  let avisado = '';
  return d => {
    const g = db.facturaRepetida(d), igual = g || d.numero_factura || !String(d.proveedor ?? '').trim() ? null
      : db.gastos().find(x => x.fecha === d.fecha && Math.abs(x.monto - +d.monto) < 0.005 && String(x.proveedor ?? '').trim().toLowerCase() === String(d.proveedor).trim().toLowerCase());
    const k = `${d.proveedor}|${d.numero_factura}|${d.monto}|${d.fecha}`; if (!(g || igual) || avisado === k) return null;
    avisado = k;
    return g ? `Ya registraste la factura ${g.numero_factura} de ${g.proveedor} (${fechaCorta(g.fecha)}, ${dinero(g.monto)}). Si de verdad es otra, vuelve a pulsar el botón.`
      : `Ya hay un gasto igual: ${igual.proveedor}, ${dinero(igual.monto)} del ${fechaCorta(igual.fecha)}. Si son dos compras distintas, vuelve a pulsar el botón.`;
  };
}
export async function exportar() {
  const R = db.mes(mes), libro = libroEnlaza({ negocio: db.negocio().nombre || '', periodo: nombreMes(mes) });
  const hoja = (filas, nombre, op) => libro.hoja(nombre, filas, op);
  const [a, mm] = mes.split('-').map(Number), L = C.resultados(db.libro(), `${mes}-01`, new Date(Date.UTC(a, mm, 0)).toISOString().slice(0, 10)), I43 = db.itbms430(mes);
  const notas = db.notas().filter(n => n.fecha.startsWith(mes)), deNotas = t => notas.filter(n => n.tipo === t).reduce((s, n) => s + n.monto, 0);
  hoja([['Ventas registradas (con ITBMS)', R.entro], ['Gastos registrados (con ITBMS)', R.salio],
    ...(deNotas('venta') ? [['Notas de crédito a clientes', -deNotas('venta')]] : []), ...(deNotas('compra') ? [['Notas de crédito de proveedores', -deNotas('compra')]] : []),
    ['Libros · Ingresos (sin ITBMS)', L.totalIngresos], ['Libros · Gastos (sin ITBMS)', L.totalGastos], [L.utilidad >= 0 ? 'Libros · Ganancia' : 'Libros · Pérdida', L.utilidad],
    ...L.gastos.map(x => [`Gastos · ${x.nombre}`, x.monto]),
    ['Formulario 430 · ITBMS de ventas', I43.debito], ['Formulario 430 · ITBMS de compras', I43.credito], ['Formulario 430 · Saldo a favor anterior', I43.saldoAnterior],
    ...(I43.retenciones ? [['Formulario 430 · ITBMS que te retuvieron', I43.retenciones]] : []), I43.aPagar ? ['Formulario 430 · Por pagar', I43.aPagar] : ['Formulario 430 · Saldo a favor', I43.saldoSiguiente]].map(([Concepto, Monto]) => ({ Concepto, Monto })), 'Resumen', { total: false });
  hoja(R.ventas.map(v => ({ Fecha: v.fecha, Cliente: v.cliente, Concepto: v.concepto, Sucursal: v.sucursal, 'De dónde': v.origen, Referencia: v.referencia, 'Forma de pago': FORMA[v.forma] || 'Otro', ITBMS: v.itbms, Total: v.monto })), 'Ventas');
  hoja(R.gastos.map(g => ({ Fecha: g.fecha, Proveedor: g.proveedor, Concepto: g.concepto, Categoría: g.categoria, 'Forma de pago': FORMA[g.forma] || 'Otro', ITBMS: g.itbms, Total: g.monto })), 'Gastos');
  if (notas.length) hoja(notas.map(n => { const f = (n.tipo === 'venta' ? db.ventas() : db.gastos()).find(x => x.id === n.ref_id); return { Fecha: n.fecha, De: n.tipo === 'venta' ? 'Cliente' : 'Proveedor', Nombre: (n.tipo === 'venta' ? f?.cliente : f?.proveedor) || '', Número: n.numero, Motivo: n.motivo, ITBMS: n.itbms, Total: n.monto }; }), 'Notas de crédito');
  hoja(R.banco.map(m => ({ Fecha: m.fecha, Movimiento: m.descripcion, Referencia: m.referencia, Monto: m.monto, 'Cuadra con': db.textoCuadre(m) })), 'Banco');
  libro.descargar(`enlaza-cuentas-${mes}.xlsx`); aviso('Excel listo');
}


export const nuevaVenta = () => dialogo('Nueva venta', camposVenta(), d => { const e = validar(d) || (d.forma === 'credito' && !String(d.cliente || '').trim() ? 'Escribe a quién le vendiste a crédito.' : null); if (e) return e; const [v] = db.agregarVentas([conItbms(d)]); db.cuadrarSolos(); fijar.mes(v.fecha.slice(0, 7)); render(); avisoLimite(v.cliente); aviso('Venta agregada'); }, 'Guardar venta');
export function nuevoGasto(inicial = {}) {
  const repetido = avisoRepetido();
  dialogo(inicial.forma === 'credito' ? 'Compra a crédito' : 'Nuevo gasto', camposGasto(inicial), d => { const e = validar(d) || repetido(d); if (e) return e; const [g] = db.agregarGastos([d]); db.cuadrarSolos(); fijar.mes(g.fecha.slice(0, 7)); render(); aviso('Gasto agregado'); }, inicial.forma === 'credito' ? 'Guardar compra' : 'Guardar gasto');
}

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarMovimientos(v) {
  $('#nueva-venta')?.addEventListener('click', nuevaVenta);
  $('#nuevo-gasto')?.addEventListener('click', () => nuevoGasto());
  $('#buscar-gasto')?.addEventListener('input', e => { buscarGasto = e.target.value; clearTimeout(tBuscarGasto); tBuscarGasto = setTimeout(() => { render(); const i = $('#buscar-gasto'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
  if (!v) return;
  $('#venta-credito')?.addEventListener('click', () => dialogo('Venta a crédito', camposVenta({ forma: 'credito' }), d => { const e = validar(d); if (e) return e; if (!String(d.cliente || '').trim()) return 'Escribe a quién le vendiste a crédito.'; const [v] = db.agregarVentas([conItbms(d)]); render(); aviso(`Venta registrada: vence el ${fechaCorta(v.vence)}`); avisoLimite(v.cliente); }, 'Registrar'));
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.quitarGastos !== undefined) { buscarGasto = ''; quitarFiltros('gastos.'); return render(); }
    if (d.gastosTab) { gastosTab = d.gastosTab; fijar.conteoAbierto(null); return render(); }
    if (d.notaVenta) return dialogoNota('venta', d.notaVenta);
    if (d.facturaVenta) return dialogoFactura(d.facturaVenta);
    if (d.notaGasto) return dialogoNota('compra', d.notaGasto);
    if (d.ventasTab) { fijar.ventasTab(d.ventasTab); return render(); }
    if (d.editarGasto) { const g = db.gastos().find(x => x.id === d.editarGasto); return g && dialogo('Editar gasto', camposGasto(g), x => { const er = validar(x, g); if (er) return er; const r = db.editarGasto(g.id, x); if (r?.error) return r.error; render(); }, 'Guardar'); }
    if (d.anularGasto) return anular('gasto', d.anularGasto);
    if (d.editarVenta) { const x = db.ventas().find(y => y.id === d.editarVenta); return x && dialogo('Editar venta', camposVenta(x), y => { const er = validar(y, x); if (er) return er; const r = db.editarVenta(x.id, conItbms(y)); if (r?.error) return r.error; render(); avisoLimite(r?.cliente); }, 'Guardar'); }
    if (d.anularVenta) return anular('venta', d.anularVenta);
  });
}
