// Proveedores y lo que se les debe.
import * as db from '../datos.js?v=a362364d';
import { I } from '../iconos.js?v=08f49dad';
import { estadoDeCuenta } from './clientes.js?v=e7ef08ad';
import { alCambiarDeNegocio, $, $$, FORMA, V, aviso, campo, dialogo, dinero, esc, fechaCorta, filtroAutomatico, hoyMes, nombreMes, panelFiltros, plural, render } from './comun.js?v=05028c2e';
import { avisoRepetido, camposGasto, estadoCredito, hoy, validar } from './movimientos.js?v=e7ef08ad';

// ------------------------------------------------------------------ proveedores y lo que se les debe
export const venceTxt = x => x.estado === 'vencida' ? `<b class="rojo">Venció hace ${plural(-x.dias, 'día', 'días')}</b> (${fechaCorta(x.vence)})` : x.dias === 0 ? '<b class="ambar">Vence hoy</b>' : `Vence ${x.dias === 1 ? 'mañana' : `en ${x.dias} días`} (${fechaCorta(x.vence)})`;
export const filaDeuda = (x, conNombre = true) => `<li class="cu-fijo cu-fijo--${x.estado === 'vencida' ? 'falta' : x.estado === 'por_vencer' ? 'por_llegar' : 'llego'}"><i class="cu-fijo__ico">${x.estado === 'vencida' ? I.alerta : I.reloj}</i>
    <span class="cu-fijo__txt">${conNombre ? `<b>${esc(x.gasto.proveedor)}</b> ` : ''}<em>${dinero(x.saldo)}</em><small>Factura del ${fechaCorta(x.gasto.fecha)}${x.gasto.concepto ? ` · ${esc(x.gasto.concepto)}` : ''} · ${venceTxt(x)}${x.pagado - x.nota > 0.004 ? ` · ya abonaste ${dinero(x.pagado - x.nota)}` : ''}${x.nota ? ` · nota de crédito ${dinero(x.nota)}` : ''}${x.pagado ? ` · era ${dinero(x.gasto.monto)}` : ''}</small></span>
    <span class="cu-acc-min"><button type="button" class="btn btn--mini ${x.estado === 'vencida' ? 'btn--tinta' : 'btn--suave'}" data-pagar="${esc(x.gasto.id)}">${I.pago} Registrar pago</button></span></li>`;
let verUrgencia = '';        // '' (todo) | 'vencida' | 'por_vencer'
let verTodosProv = false;
const TOPE_PROV = 12, TOPE_TRAMO = 6;
let provTab = '';             // 'pagar' | 'directorio'; vacío = según haya deudas
alCambiarDeNegocio(() => { verUrgencia = ''; verTodosProv = false; provTab = ''; });
/** Las iniciales del proveedor, siempre del mismo color. */
const avatar = nombre => {
  const p = String(nombre).replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w && !/^(de|del|la|las|los|el|y|s|sa)$/i.test(w));
  let h = 0; for (const c of String(nombre)) h = (h * 31 + c.charCodeAt(0)) % 5;
  return `<i class="cu-ava cu-ava--${h}" aria-hidden="true">${esc(((p[0]?.[0] ?? '?') + (p[1]?.[0] ?? '')).toUpperCase())}</i>`;
};
const cuando = x => x.estado === 'vencida' ? `Venció hace ${plural(-x.dias, 'día', 'días')}` : x.dias === 0 ? 'Vence hoy' : x.dias === 1 ? 'Vence mañana' : `Vence en ${x.dias} días`;
const tarjetaDeuda = x => `<li class="cu-deuda cu-deuda--${x.estado}">${avatar(x.gasto.proveedor)}
    <div class="cu-deuda__quien"><b>${esc(x.gasto.proveedor)}</b><small>Factura del ${fechaCorta(x.gasto.fecha)}${x.gasto.concepto ? ` · ${esc(x.gasto.concepto)}` : ''}${x.pagado - x.nota > 0.004 ? ` · abonaste ${dinero(x.pagado - x.nota)}` : ''}${x.nota ? ` · nota de crédito ${dinero(x.nota)}` : ''}${x.pagado ? ` · era ${dinero(x.gasto.monto)}` : ''}</small></div>
    <div class="cu-deuda__vence"><span class="pill${x.estado === 'vencida' ? ' pill--vencido' : x.estado === 'por_vencer' ? ' pill--pronto' : ''}">${cuando(x)}</span><small>${fechaCorta(x.vence)}</small></div>
    <b class="cu-deuda__monto">${dinero(x.saldo)}</b>
    <button type="button" class="btn btn--mini ${x.estado === 'vencida' ? 'btn--tinta' : 'btn--suave'}" data-pagar="${esc(x.gasto.id)}">${I.pago} Registrar pago</button></li>`;
const suma = (l, k = 'saldo') => l.reduce((s, x) => s + x[k], 0);
function porPagarPorUrgencia(D) {
  const venc = D.filter(x => x.estado === 'vencida'), pronto = D.filter(x => x.estado === 'por_vencer'), luego = D.filter(x => x.estado === 'al_dia');
  if ((verUrgencia === 'vencida' && !venc.length) || (verUrgencia === 'por_vencer' && !pronto.length)) verUrgencia = '';
  const boton = (id, t, monto, sub, icono) => `<button type="button" class="cu-resumen cu-resumen--${id || 'total'}${monto ? ' cu-resumen--hay' : ''}" data-urgencia="${id}" aria-pressed="${verUrgencia === id}"${id && !monto ? ' disabled' : ''}><i>${icono}</i><span><small>${t}</small><b>${dinero(monto)}</b><em>${sub}</em></span></button>`;
  const deudores = new Set(D.map(x => x.gasto.proveedor)).size;
  const resumen = `<div class="cu-resumenes" role="group" aria-label="Lo que debes">${boton('', 'Le debes a proveedores', suma(D), `${plural(D.length, 'factura', 'facturas')} · ${plural(deudores, 'proveedor', 'proveedores')}`, I.pago)}
    ${boton('vencida', 'Vencido', suma(venc), venc.length ? 'Págalo cuanto antes' : 'Nada vencido', I.alerta)}${boton('por_vencer', 'Vence en 7 días', suma(pronto), pronto.length ? 'Para planificar la semana' : 'Nada esta semana', I.reloj)}</div>`;
  const filas = l => `<ul class="cu-deudas">${l.map(tarjetaDeuda).join('')}</ul>`;
  const titulo = (id, texto, l) => `<h4 class="cu-tramo cu-tramo--${id}">${texto} <span>· ${l.length}</span><b>${dinero(suma(l))}</b></h4>`;
  const tramo = (id, texto, l) => !l.length || (verUrgencia && verUrgencia !== id) ? ''
    : `${titulo(id, texto, l)}${filas(l.slice(0, TOPE_TRAMO))}${l.length > TOPE_TRAMO ? `<details class="cu-mas-deudas"><summary>Ver ${l.length - TOPE_TRAMO} más</summary>${filas(l.slice(TOPE_TRAMO))}</details>` : ''}`;
  // lo que vence lejos se guarda plegado cuando ya hay muchas facturas
  const despues = luego.length && !verUrgencia && D.length > TOPE_TRAMO && (venc.length || pronto.length)
    ? `<details class="cu-luego"><summary>${titulo('al_dia', 'Más adelante', luego)}</summary>${filas(luego)}</details>`
    : tramo('al_dia', 'Más adelante', luego);
  return `${resumen}<section class="caja cu-caja cu-porpagar">${tramo('vencida', 'Vencidas', venc)}${tramo('por_vencer', 'Vencen en 7 días', pronto)}${despues}
    <p class="nota">Cuando el pago sale del banco, se cuadra solo con el extracto. También puedes elegir «Pago a…» en Banco.</p></section>`;
}
V.proveedores = () => {
  const P = db.proveedores(), D = db.porPagar();
  const deber = D.length ? porPagarPorUrgencia(D)
    : `<section class="caja cu-caja"><p class="cu-al-dia">${I.check}<span><b>No le debes nada a ningún proveedor.</b> Las compras a crédito aparecen aquí hasta que se pagan.</span></p></section>`;
  const anio = hoy().slice(0, 4);
  const F = filtroAutomatico('prov.categoria', 'Categoría', P, x => [x.categoria, x.categoria], x => x.delAnio, 'Más categorías', 'tienda');
  const L = P.filter(F.pasa), mayor = Math.max(1, ...L.map(x => x.delAnio));
  const filas = L.map((x, i) => `<tr class="cu-fila-link" data-ver-proveedor="${esc(x.clave)}" tabindex="0" data-buscar="${esc(`${x.nombre} ${x.ruc} ${x.categoria}`.toLowerCase())}"${!verTodosProv && i >= TOPE_PROV ? ' data-extra hidden' : ''}>
      <td><div class="cu-prov-quien">${avatar(x.nombre)}<span><b>${esc(x.nombre)}</b><small>${x.ruc ? `RUC ${esc(x.ruc)}` : '<span class="ambar">Sin RUC</span>'}${x.credito ? ` · a crédito${x.dias_credito ? ` (${x.dias_credito} días)` : ''}` : ''}</small></span></div></td>
      <td><span class="cu-cat">${esc(x.categoria)}</span></td><td class="num">${x.delMes ? dinero(x.delMes) : '<span class="tenue">—</span>'}</td><td class="num"><b>${dinero(x.delAnio)}</b><span class="cu-barrita"><i style="width:${Math.round(x.delAnio / mayor * 100)}%"></i></span></td>
      <td class="tenue">${fechaCorta(x.ultima.fecha)} · ${dinero(x.ultima.monto)}</td><td class="num">${x.porPagar ? `<span class="pill ${x.vencido ? 'pill--vencido' : 'pill--pronto'}">${dinero(x.porPagar)}</span>` : '<span class="tenue">—</span>'}</td></tr>`).join('');
  const tab = provTab || (D.length ? 'pagar' : 'directorio');
  const tabs = `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${[['pagar', `Cuentas por pagar${D.length ? ` (${D.length})` : ''}`], ['directorio', 'Directorio de proveedores']].map(([id, t]) => `<button type="button" role="tab" data-prov-tab="${id}" aria-selected="${tab === id}">${t}</button>`).join('')}</div></div>`;
  const directorio = `${panelFiltros([F], 'prov.', `Viendo ${plural(L.length, 'proveedor', 'proveedores')} · ${dinero(suma(L, 'delAnio'))} en ${anio}`)}
    <section class="caja caja--tabla"><div class="cu-tabla-cab"><h3>Tus proveedores <span class="tenue">(${L.length})</span></h3><input type="search" id="buscar-prov" placeholder="Buscar por nombre o RUC" aria-label="Buscar proveedor"></div>
      <table class="tabla cu-tabla cu-provs"><thead><tr><th>Proveedor</th><th>Categoría</th><th class="num">Este mes</th><th class="num">En ${anio}</th><th>Última compra</th><th class="num">Le debes</th></tr></thead>
      <tbody>${filas || '<tr><td colspan="6" class="vacio">Todavía no hay proveedores. Aparecen solos cuando registras gastos o llegan facturas a la Bandeja.</td></tr>'}</tbody></table>
      ${L.length > TOPE_PROV ? `<div class="cu-mas-banco"><span class="tenue">${verTodosProv ? `Viendo los ${L.length}.` : `Viendo los ${TOPE_PROV} a los que más les compras, de ${L.length}.`}</span><button type="button" class="btn btn--suave" data-todos-prov>${verTodosProv ? 'Ver menos' : `Ver todos (${L.length})`}</button></div>` : ''}</section>`;
  return `<div class="cab-vista"><div><h1>Proveedores</h1><p>A quién le compras, cuánto y qué les debes. Se arma solo con tus facturas.</p></div>
      <div class="cu-cab">${db.mesCerrado(hoyMes()) ? '' : `<button type="button" class="btn btn--tinta" id="compra-credito">${I.mas} Compra a crédito</button>`}</div></div>`
    + tabs + (tab === 'pagar' ? deber : directorio);
};
export function verProveedor(clave) {
  const x = db.proveedores().find(p => p.clave === clave); if (!x) return;
  const max = Math.max(1, ...x.porMes.map(m => m.monto));
  const barras = `<ol class="cu-dias cu-dias--mini">${x.porMes.map(m => `<li title="${esc(nombreMes(m.mes))}: ${dinero(m.monto)}"><i style="height:${Math.max(3, Math.round(m.monto / max * 100))}%"></i><small>${esc(nombreMes(m.mes).slice(0, 3))}</small></li>`).join('')}</ol>`;
  const deuda = new Map(x.deuda.map(d => [d.gasto.id, d]));
  const compras = x.compras.slice(0, 12).map(g => `<tr><td class="tenue">${fechaCorta(g.fecha)}</td><td>${esc(g.concepto || g.categoria)}</td><td>${g.forma === 'credito' ? estadoCredito(g, deuda) : `<span class="tenue">${esc(FORMA[g.forma] || 'Otro')}</span>`}</td><td class="num"><b>${dinero(g.monto)}</b></td></tr>`).join('');
  const pagos = x.compras.flatMap(g => db.pagosDe(g.id).map(p => ({ ...p, factura: g.fecha }))).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10)
    .map(p => `<li><span><b>${dinero(p.monto)}</b> <small>el ${fechaCorta(p.fecha)} · ${esc(FORMA[p.forma] || p.forma)} · factura del ${fechaCorta(p.factura)}${db.banco().some(m => m.cuadra_tipo === 'pago' && m.cuadra_id === p.id) ? ' · cuadrado con el banco' : ''}</small></span>${db.mesCerrado(p.fecha) ? '' : `<button type="button" class="btn btn--mini btn--suave" data-anular-pago="${esc(p.id)}">Anular</button>`}</li>`).join('');
  const d = dialogo(x.nombre, `<div class="cu-prov-num"><div><small>En ${hoy().slice(0, 4)}</small><b>${dinero(x.delAnio)}</b></div><div><small>Promedio por factura</small><b>${dinero(x.promedio)}</b></div><div><small>Facturas</small><b>${x.facturas}</b></div><div><small>Le debes</small><b class="${x.vencido ? 'rojo' : ''}">${dinero(x.porPagar)}</b></div></div>
      <div class="cu-acc-min"><button type="button" class="btn btn--mini btn--suave" data-estado-proveedor="${esc(clave)}">${I.factura} Estado de cuenta</button></div>
      <div><span class="cu-mini-t">Compras de los últimos 6 meses</span>${barras}</div>
      ${x.deuda.length ? `<div><span class="cu-mini-t">Por pagar</span><ul class="cu-fijos">${x.deuda.map(dd => filaDeuda(dd, false)).join('')}</ul></div>` : ''}
      <details class="cu-prov-datos"${x.telefono || x.dias_credito ? '' : ' open'}><summary>Datos del proveedor</summary>
        <input type="hidden" name="nombre" value="${esc(x.nombre)}">
        ${campo('RUC (con DV)', `<input name="ruc" maxlength="40" value="${esc(x.ruc)}" placeholder="Ej.: 155612345-2-2016">`)}
        <div class="cu-dos">${campo('Teléfono', `<input name="telefono" maxlength="40" value="${esc(x.telefono)}">`)}${campo('Días de crédito', `<input name="dias_credito" type="number" min="0" max="365" value="${x.dias_credito || ''}" placeholder="0 = de contado">`)}</div>
        ${campo('Correo', `<input name="correo" type="email" maxlength="120" value="${esc(x.correo)}">`)}${campo('Nota', `<input name="nota" maxlength="500" value="${esc(x.nota)}" placeholder="Ej.: entregan martes y viernes">`)}</details>
      <div><span class="cu-mini-t">Últimas compras</span><table class="cu-lineas cu-prov-compras"><tbody>${compras}</tbody></table></div>
      ${pagos ? `<div><span class="cu-mini-t">Pagos</span><ul class="cu-solos">${pagos}</ul></div>` : ''}`, datos => {
    const r = db.guardarProveedor(clave, datos); if (r.error) return r.error; render(); aviso('Datos del proveedor guardados');
  }, 'Guardar datos');
  d.classList.add('dialogo--medio', 'cu-prov');
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pagar) { e.preventDefault(); d.close(); dialogoPago(b.dataset.pagar); }
    if (b.dataset.anularPago) { e.preventDefault(); d.close(); anularPagoDialogo(b.dataset.anularPago); }
    if (b.dataset.estadoProveedor) { e.preventDefault(); estadoDeCuenta(b.dataset.estadoProveedor, true); }
  });
}
export function dialogoPago(gid) {
  const x = db.porPagar().find(y => y.gasto.id === gid); if (!x) return aviso('Esa factura ya está pagada.', true);
  const g = x.gasto;
  const factura = `<dl class="cu-factura"><div><dt>Factura</dt><dd>${g.numero_factura ? `N.º ${esc(g.numero_factura)} · ` : ''}${fechaCorta(g.fecha)}${g.concepto ? ` · ${esc(g.concepto)}` : ''}</dd></div>
    <div><dt>Total</dt><dd>${dinero(g.monto)}</dd></div>${x.pagado - x.nota > 0.004 ? `<div><dt>Ya abonado</dt><dd>${dinero(x.pagado - x.nota)}</dd></div>` : ''}${x.nota ? `<div><dt>Nota de crédito</dt><dd>${dinero(x.nota)}</dd></div>` : ''}<div class="cu-factura__falta"><dt>Falta por pagar</dt><dd>${dinero(x.saldo)}</dd></div></dl>`;
  dialogo(`Pago a ${g.proveedor}`, `${factura}
    ${campo('Cuánto pagaste (puede ser un abono)', `<input name="monto" type="number" inputmode="decimal" step="0.01" min="0.01" max="${x.saldo}" required value="${x.saldo}">`)}
    <div class="cu-dos">${campo('Fecha del pago', `<input name="fecha" type="date" required value="${hoy()}">`)}${campo('Cómo pagaste', `<select name="forma">${db.FORMAS.map(([f, t]) => `<option value="${f}"${f === 'transferencia' ? ' selected' : ''}>${t}</option>`).join('')}</select>`)}</div>
    <details class="cu-ret"><summary>¿Le retuviste ITBMS? (solo si eres agente de retención)</summary>${campo('ITBMS que retuviste', `<input name="itbms_retenido" type="number" step="0.01" min="0" max="${db.itbmsPorRetenerCompra(g.id)}" value="0">`)}<small class="tenue">Lo pagas tú a la DGI; el proveedor recibe lo demás.</small></details>
    ${campo('Nota (opcional)', '<input name="nota" maxlength="300" placeholder="Ej.: ACH 00231">')}
    <p class="nota">La cuenta del banco de donde salió se ve al conciliar: cuando subas el extracto, este pago se cuadra con su movimiento.</p>`, d => {
    const r = db.registrarPago({ ...d, gasto_id: gid }); if (r.error) return r.error;
    render(); aviso(r.saldo > 0 ? `Pago registrado. Falta ${dinero(r.saldo)}.` : `Factura de ${g.proveedor} pagada${db.banco().some(m => m.cuadra_tipo === 'pago' && m.cuadra_id === r.pago.id) ? ' y cuadrada con el banco' : ''}.`);
  }, 'Registrar pago');
}
function anularPagoDialogo(pid) {
  dialogo('Anular el pago', `<p class="tenue">No se borra: queda en el historial con tu motivo. La factura vuelve a quedar por pagar.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300" placeholder="Ej.: Se registró dos veces">')}`, d => {
    const r = db.anularPago(pid, d.motivo); if (r.error) return r.error; render(); aviso('Pago anulado');
  }, 'Anular');
}

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarProveedores(v) {
  if (!v) return;
  $('#compra-credito')?.addEventListener('click', () => { const repetido = avisoRepetido(); dialogo('Compra a crédito', camposGasto({ forma: 'credito', categoria: 'Compras e insumos' }), d => { const e = validar(d) || repetido(d); if (e) return e; const [g] = db.agregarGastos([d]); render(); aviso(`Compra registrada: vence el ${fechaCorta(g.vence)}`); }, 'Registrar'); });
  $('#buscar-prov')?.addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); $$('[data-buscar]').forEach(tr => { tr.hidden = q ? !tr.dataset.buscar.includes(q) : tr.dataset.extra !== undefined; });
    const caja = e.target.closest('.caja'); let p = $('[data-sin]', caja); if (!p) { p = document.createElement('p'); p.className = 'vacio'; p.dataset.sin = ''; caja.append(p); }
    p.textContent = q && !$$('[data-buscar]', caja).some(tr => !tr.hidden) ? `Nada con «${e.target.value.trim()}».` : ''; p.hidden = !p.textContent; });
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.pagar) return dialogoPago(d.pagar);
    if (d.provTab) { provTab = d.provTab; return render(); }
    if (d.urgencia !== undefined) { verUrgencia = verUrgencia === d.urgencia ? '' : d.urgencia; return render(); }
    if (d.todosProv !== undefined) { verTodosProv = !verTodosProv; return render(); }
  });
}
