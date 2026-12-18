// Proveedores y lo que se les debe.
import * as db from '../datos.js?v=c5217848';
import { I } from '../iconos.js?v=9978ac99';
import { estadoDeCuenta } from './clientes.js?v=267eda8a';
import { $, $$, FORMA, V, aviso, campo, dialogo, dinero, esc, fechaCorta, hoyMes, nombreMes, plural, render } from './comun.js?v=bdea1cae';
import { camposGasto, estadoCredito, hoy, validar } from './movimientos.js?v=267eda8a';

// ------------------------------------------------------------------ proveedores y lo que se les debe
export const venceTxt = x => x.estado === 'vencida' ? `<b class="rojo">Venció hace ${plural(-x.dias, 'día', 'días')}</b> (${fechaCorta(x.vence)})` : x.dias === 0 ? '<b class="ambar">Vence hoy</b>' : `Vence ${x.dias === 1 ? 'mañana' : `en ${x.dias} días`} (${fechaCorta(x.vence)})`;
export const filaDeuda = (x, conNombre = true) => `<li class="cu-fijo cu-fijo--${x.estado === 'vencida' ? 'falta' : x.estado === 'por_vencer' ? 'por_llegar' : 'llego'}"><i class="cu-fijo__ico">${x.estado === 'vencida' ? I.alerta : I.reloj}</i>
    <span class="cu-fijo__txt">${conNombre ? `<b>${esc(x.gasto.proveedor)}</b> ` : ''}<em>${dinero(x.saldo)}</em><small>Factura del ${fechaCorta(x.gasto.fecha)}${x.gasto.concepto ? ` · ${esc(x.gasto.concepto)}` : ''} · ${venceTxt(x)}${x.pagado ? ` · ya abonaste ${dinero(x.pagado)} de ${dinero(x.gasto.monto)}` : ''}</small></span>
    <span class="cu-acc-min"><button type="button" class="btn btn--mini ${x.estado === 'vencida' ? 'btn--tinta' : 'btn--suave'}" data-pagar="${esc(x.gasto.id)}">${I.pago} Registrar pago</button></span></li>`;
V.proveedores = () => {
  const P = db.proveedores(), D = db.porPagar();
  const tot = D.reduce((s, x) => s + x.saldo, 0), venc = D.filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0), pronto = D.filter(x => x.estado === 'por_vencer').reduce((s, x) => s + x.saldo, 0);
  const deber = `<section class="caja cu-caja"><h3>Por pagar ${D.length ? `<span class="pill ${venc ? 'pill--vencido' : 'pill--aviso'}">${dinero(tot)}</span>` : ''}</h3>${D.length ? `
      <div class="kpis kpis--3 cu-kpis-mini"><div class="kpi"><small>Le debes a proveedores</small><b>${dinero(tot)}</b><span>${plural(D.length, 'factura', 'facturas')}</span></div>
        <div class="kpi"><small>Vencido</small><b class="${venc ? 'rojo' : ''}">${dinero(venc)}</b><span>${venc ? 'Págalo cuanto antes' : 'Nada vencido'}</span></div>
        <div class="kpi"><small>Vence en 7 días</small><b>${dinero(pronto)}</b><span>Para planificar la semana</span></div></div>
      <ul class="cu-fijos">${D.map(x => filaDeuda(x)).join('')}</ul>`
    : `<p class="cu-al-dia">${I.check}<span><b>No le debes nada a ningún proveedor.</b> Las compras a crédito aparecen aquí hasta que se pagan.</span></p>`}
    <p class="nota">Cuando el pago sale del banco, se cuadra solo con el extracto. También puedes elegir «Pago a…» en Banco.</p></section>`;
  const anio = hoy().slice(0, 4);
  const filas = P.map(x => `<tr class="cu-fila-link" data-ver-proveedor="${esc(x.clave)}" tabindex="0" data-buscar="${esc(`${x.nombre} ${x.ruc} ${x.categoria}`.toLowerCase())}">
      <td><b>${esc(x.nombre)}</b><small>${x.ruc ? `RUC ${esc(x.ruc)}` : '<span class="ambar">Sin RUC</span>'}${x.credito ? ` · a crédito${x.dias_credito ? ` (${x.dias_credito} días)` : ''}` : ''}</small></td>
      <td class="tenue">${esc(x.categoria)}</td><td class="num">${x.delMes ? dinero(x.delMes) : '<span class="tenue">—</span>'}</td><td class="num"><b>${dinero(x.delAnio)}</b></td>
      <td class="tenue">${fechaCorta(x.ultima.fecha)} · ${dinero(x.ultima.monto)}</td><td class="num">${x.porPagar ? `<b class="${x.vencido ? 'rojo' : ''}">${dinero(x.porPagar)}</b>` : '<span class="tenue">—</span>'}</td></tr>`).join('');
  return `<div class="cab-vista"><div><h1>Proveedores</h1><p>A quién le compras, cuánto y qué les debes. Se arma solo con tus facturas: no tienes que registrar a nadie aparte.</p></div>
      <div class="cu-cab">${db.mesCerrado(hoyMes()) ? '' : `<button type="button" class="btn btn--tinta" id="compra-credito">${I.mas} Compra a crédito</button>`}</div></div>
    ${deber}
    <section class="caja caja--tabla"><div class="cu-tabla-cab"><h3>Tus proveedores <span class="tenue">(${P.length})</span></h3><input type="search" id="buscar-prov" placeholder="Buscar por nombre o RUC" aria-label="Buscar proveedor"></div>
      <table class="tabla cu-tabla"><thead><tr><th>Proveedor</th><th>Categoría</th><th class="num">Este mes</th><th class="num">En ${anio}</th><th>Última compra</th><th class="num">Le debes</th></tr></thead>
      <tbody>${filas || '<tr><td colspan="6" class="vacio">Todavía no hay proveedores. Aparecen solos cuando registras gastos o llegan facturas a la Bandeja.</td></tr>'}</tbody></table></section>`;
};
export function verProveedor(clave) {
  const x = db.proveedores().find(p => p.clave === clave); if (!x) return;
  const max = Math.max(1, ...x.porMes.map(m => m.monto));
  const barras = `<ol class="cu-dias cu-dias--mini">${x.porMes.map(m => `<li title="${esc(nombreMes(m.mes))}: ${dinero(m.monto)}"><i style="height:${Math.max(3, Math.round(m.monto / max * 100))}%"></i><small>${esc(nombreMes(m.mes).slice(0, 3))}</small></li>`).join('')}</ol>`;
  const deuda = new Map(x.deuda.map(d => [d.gasto.id, d]));
  const compras = x.compras.slice(0, 12).map(g => `<tr><td class="tenue">${fechaCorta(g.fecha)}</td><td>${esc(g.concepto || g.categoria)}</td><td>${g.forma === 'credito' ? estadoCredito(g, deuda) : `<span class="tenue">${esc(FORMA[g.forma] || 'Otro')}</span>`}</td><td class="num"><b>${dinero(g.monto)}</b></td></tr>`).join('');
  const pagos = x.compras.flatMap(g => db.pagosDe(g.id).map(p => ({ ...p, factura: g.fecha }))).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10)
    .map(p => `<li><span><b>${dinero(p.monto)}</b> <small>el ${fechaCorta(p.fecha)} · ${esc(FORMA[p.forma] || p.forma)} · factura del ${fechaCorta(p.factura)}${db.banco().some(m => m.cuadra_tipo === 'pago' && m.cuadra_id === p.id) ? ' · cuadrado con el banco' : ''}</small></span><button type="button" class="btn btn--mini btn--suave" data-anular-pago="${esc(p.id)}">Anular</button></li>`).join('');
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
function dialogoPago(gid) {
  const x = db.porPagar().find(y => y.gasto.id === gid); if (!x) return aviso('Esa factura ya está pagada.', true);
  dialogo(`Pago a ${x.gasto.proveedor}`, `<p class="tenue">Factura del ${fechaCorta(x.gasto.fecha)} por ${dinero(x.gasto.monto)}${x.pagado ? ` · ya abonaste ${dinero(x.pagado)}` : ''}. Falta <b>${dinero(x.saldo)}</b>.</p>
    ${campo('Fecha del pago', `<input name="fecha" type="date" required value="${hoy()}">`)}${campo('Cuánto pagaste', `<input name="monto" type="number" step="0.01" min="0.01" max="${x.saldo}" required value="${x.saldo}">`)}
    <details class="cu-ret"><summary>¿Le retuviste ITBMS? (solo si eres agente de retención)</summary>${campo('ITBMS que retuviste', '<input name="itbms_retenido" type="number" step="0.01" min="0" value="0">')}<small class="tenue">Lo pagas tú a la DGI; el proveedor recibe lo demás.</small></details>
    ${campo('Cómo pagaste', `<select name="forma">${db.FORMAS.map(([f, t]) => `<option value="${f}"${f === 'transferencia' ? ' selected' : ''}>${t}</option>`).join('')}</select>`)}${campo('Nota (opcional)', '<input name="nota" maxlength="300" placeholder="Ej.: ACH 00231">')}`, d => {
    const r = db.registrarPago({ ...d, gasto_id: gid }); if (r.error) return r.error;
    render(); aviso(r.saldo > 0 ? `Pago registrado. Falta ${dinero(r.saldo)}.` : `Factura de ${x.gasto.proveedor} pagada${db.banco().some(m => m.cuadra_tipo === 'pago' && m.cuadra_id === r.pago.id) ? ' y cuadrada con el banco' : ''}.`);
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
  $('#compra-credito')?.addEventListener('click', () => dialogo('Compra a crédito', camposGasto({ forma: 'credito', categoria: 'Compras e insumos' }), d => { const e = validar(d); if (e) return e; const [g] = db.agregarGastos([d]); render(); aviso(`Compra registrada: vence el ${fechaCorta(g.vence)}`); }, 'Registrar'));
  $('#buscar-prov')?.addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); $$('[data-buscar]').forEach(tr => { tr.hidden = q && !tr.dataset.buscar.includes(q); }); });
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.pagar) return dialogoPago(d.pagar);
  });
}
