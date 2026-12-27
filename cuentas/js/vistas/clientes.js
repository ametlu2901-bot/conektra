// Clientes y lo que te deben.
import * as db from '../datos.js?v=a362364d';
import { I } from '../iconos.js?v=08f49dad';
import { antiguedad, recordatorio } from '../clientes.js?v=6d054b7e';
import { $, FORMA, aviso, campo, dialogo, dinero, esc, fechaCorta, nombreMes, plural, render } from './comun.js?v=05028c2e';
import { fechaLarga } from './libros.js?v=e7ef08ad';
import { estadoCobro, hoy } from './movimientos.js?v=e7ef08ad';
import { venceTxt } from './proveedores.js?v=e7ef08ad';

// ------------------------------------------------------------------ clientes y lo que te deben
const filaCobro = (x, conNombre = true) => `<li class="cu-fijo cu-fijo--${x.estado === 'vencida' ? 'falta' : x.estado === 'por_vencer' ? 'por_llegar' : 'llego'}"><i class="cu-fijo__ico">${x.estado === 'vencida' ? I.alerta : I.reloj}</i>
    <span class="cu-fijo__txt">${conNombre ? `<b>${esc(x.venta.cliente)}</b> ` : ''}<em>${dinero(x.saldo)}</em><small>Venta del ${fechaCorta(x.venta.fecha)}${x.venta.concepto ? ` · ${esc(x.venta.concepto)}` : ''} · ${venceTxt(x)}${x.cobrado - x.nota > 0.004 ? ` · ya abonó ${dinero(x.cobrado - x.nota)}` : ''}${x.nota ? ` · nota de crédito ${dinero(x.nota)}` : ''}${x.cobrado ? ` · era ${dinero(x.venta.monto)}` : ''}</small></span>
    <span class="cu-acc-min"><button type="button" class="btn btn--mini ${x.estado === 'vencida' ? 'btn--tinta' : 'btn--suave'}" data-cobrar="${esc(x.venta.id)}">${I.pago} Registrar cobro</button></span></li>`;
export function panelClientes() {
  const L = db.clientes(), D = db.porCobrar(), A = antiguedad(D);
  const tot = D.reduce((s, x) => s + x.saldo, 0), venc = D.filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0), pronto = D.filter(x => x.estado === 'por_vencer').reduce((s, x) => s + x.saldo, 0);
  const maxA = Math.max(1, ...A.map(x => x.monto));
  const cobrar = `<section class="caja cu-caja"><h3>Por cobrar ${D.length ? `<span class="pill ${venc ? 'pill--vencido' : 'pill--aviso'}">${dinero(tot)}</span>` : ''}</h3>${D.length ? `
      <div class="kpis kpis--3 cu-kpis-mini"><div class="kpi"><small>Te deben tus clientes</small><b>${dinero(tot)}</b><span>${plural(D.length, 'venta', 'ventas')}</span></div>
        <div class="kpi"><small>Vencido</small><b class="${venc ? 'rojo' : ''}">${dinero(venc)}</b><span>${venc ? 'Toca cobrarlo' : 'Nada vencido'}</span></div>
        <div class="kpi"><small>Vence en 7 días</small><b>${dinero(pronto)}</b><span>Lo que debería entrar esta semana</span></div></div>
      <div class="cu-antig"><span class="cu-mini-t">Antigüedad de saldos</span><ul>${A.map((x, k) => `<li class="cu-antig--${k}"><span>${x.nombre}</span><i><i style="width:${Math.round(x.monto / maxA * 100)}%"></i></i><b>${dinero(x.monto)}</b><small>${x.n ? plural(x.n, 'venta', 'ventas') : ''}</small></li>`).join('')}</ul></div>
      <ul class="cu-fijos">${D.map(x => filaCobro(x)).join('')}</ul>`
    : `<p class="cu-al-dia">${I.check}<span><b>Ningún cliente te debe.</b> Las ventas a crédito aparecen aquí hasta que te pagan.</span></p>`}
    <p class="nota">Cuando el cliente te paga por el banco, el cobro se cuadra solo con el extracto.</p></section>`;
  const anio = hoy().slice(0, 4);
  const filas = L.map(x => `<tr class="cu-fila-link" data-ver-cliente="${esc(x.clave)}" tabindex="0" data-buscar="${esc(`${x.nombre} ${x.ruc}`.toLowerCase())}">
      <td><b>${esc(x.nombre)}</b><small>${x.ruc ? `RUC ${esc(x.ruc)}` : 'Sin RUC'}${x.credito ? ` · a crédito${x.dias_credito ? ` (${x.dias_credito} días)` : ''}` : ''}</small></td>
      <td class="num">${x.delMes ? dinero(x.delMes) : '<span class="tenue">—</span>'}</td><td class="num"><b>${dinero(x.delAnio)}</b></td><td class="tenue">${fechaCorta(x.ultima.fecha)} · ${dinero(x.ultima.monto)}</td>
      <td class="num">${x.porCobrar ? `<b class="${x.vencido ? 'rojo' : ''}">${dinero(x.porCobrar)}</b>${x.sobreLimite ? '<small class="rojo">Pasó su límite</small>' : x.diasMora ? `<small class="tenue">${x.diasMora} días de atraso</small>` : ''}` : '<span class="tenue">—</span>'}</td></tr>`).join('');
  return cobrar + `<section class="caja caja--tabla"><div class="cu-tabla-cab"><h3>Tus clientes <span class="tenue">(${L.length})</span></h3><input type="search" id="buscar-prov" placeholder="Buscar por nombre o RUC" aria-label="Buscar cliente"></div>
      <table class="tabla cu-tabla"><thead><tr><th>Cliente</th><th class="num">Este mes</th><th class="num">En ${anio}</th><th>Última venta</th><th class="num">Te debe</th></tr></thead>
      <tbody>${filas || '<tr><td colspan="5" class="vacio">Los clientes aparecen solos cuando registras ventas con su nombre (las de mostrador no cuentan).</td></tr>'}</tbody></table></section>`;
}
export function verCliente(clave) {
  const x = db.clientes().find(c => c.clave === clave); if (!x) return;
  const max = Math.max(1, ...x.porMes.map(m => m.monto));
  const barras = `<ol class="cu-dias cu-dias--mini">${x.porMes.map(m => `<li title="${esc(nombreMes(m.mes))}: ${dinero(m.monto)}"><i style="height:${Math.max(3, Math.round(m.monto / max * 100))}%"></i><small>${esc(nombreMes(m.mes).slice(0, 3))}</small></li>`).join('')}</ol>`;
  const deuda = new Map(x.deuda.map(d => [d.venta.id, d]));
  const compras = x.compras.slice(0, 12).map(v => `<tr><td class="tenue">${fechaCorta(v.fecha)}</td><td>${esc(v.concepto || 'Venta')}</td><td>${v.forma === 'credito' ? estadoCobro(v, deuda) : `<span class="tenue">${esc(FORMA[v.forma] || 'Otro')}</span>`}</td><td class="num"><b>${dinero(v.monto)}</b></td></tr>`).join('');
  const cobros = x.compras.flatMap(v => db.cobranzasDe(v.id).map(c => ({ ...c, venta: v.fecha }))).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10)
    .map(c => `<li><span><b>${dinero(c.monto)}</b> <small>el ${fechaCorta(c.fecha)} · ${esc(FORMA[c.forma] || c.forma)} · venta del ${fechaCorta(c.venta)}${db.banco().some(m => m.cuadra_tipo === 'cobranza' && m.cuadra_id === c.id) ? ' · cuadrado con el banco' : ''}</small></span>${db.mesCerrado(c.fecha) ? '' : `<button type="button" class="btn btn--mini btn--suave" data-anular-cobro="${esc(c.id)}">Anular</button>`}</li>`).join('');
  const d = dialogo(x.nombre, `<div class="cu-prov-num"><div><small>En ${hoy().slice(0, 4)}</small><b>${dinero(x.delAnio)}</b></div><div><small>Ventas</small><b>${x.ventas}</b></div><div><small>Te debe</small><b class="${x.vencido ? 'rojo' : ''}">${dinero(x.porCobrar)}</b></div><div><small>Límite de crédito</small><b class="${x.sobreLimite ? 'rojo' : ''}">${x.limite_credito === null ? '—' : dinero(x.limite_credito)}</b></div></div>
      <div class="cu-acc-min">${x.deuda.length ? `<button type="button" class="btn btn--mini btn--tinta" data-recordar="${esc(clave)}">${I.chat} Recordarle el pago</button>` : ''}<button type="button" class="btn btn--mini btn--suave" data-estado-cuenta="${esc(clave)}">${I.factura} Estado de cuenta</button></div>
      <div><span class="cu-mini-t">Ventas de los últimos 6 meses</span>${barras}</div>
      ${x.deuda.length ? `<div><span class="cu-mini-t">Por cobrar</span><ul class="cu-fijos">${x.deuda.map(dd => filaCobro(dd, false)).join('')}</ul></div>` : ''}
      <details class="cu-prov-datos"${x.telefono || x.dias_credito ? '' : ' open'}><summary>Datos del cliente</summary>
        <input type="hidden" name="nombre" value="${esc(x.nombre)}">
        ${campo('RUC (con DV)', `<input name="ruc" maxlength="40" value="${esc(x.ruc)}">`)}
        <div class="cu-dos">${campo('Teléfono (WhatsApp)', `<input name="telefono" maxlength="40" value="${esc(x.telefono)}" placeholder="6000-0000">`)}${campo('Correo', `<input name="correo" type="email" maxlength="120" value="${esc(x.correo)}">`)}</div>
        <div class="cu-dos">${campo('Días de crédito', `<input name="dias_credito" type="number" min="0" max="365" value="${x.dias_credito || ''}" placeholder="0 = de contado">`)}${campo('Límite de crédito', `<input name="limite_credito" type="number" min="0" step="0.01" value="${x.limite_credito ?? ''}" placeholder="Sin límite">`)}</div>
        ${campo('Nota', `<input name="nota" maxlength="500" value="${esc(x.nota)}" placeholder="Ej.: pagan por ACH los días 8">`)}</details>
      <div><span class="cu-mini-t">Últimas ventas</span><table class="cu-lineas cu-prov-compras"><tbody>${compras}</tbody></table></div>
      ${cobros ? `<div><span class="cu-mini-t">Cobros</span><ul class="cu-solos">${cobros}</ul></div>` : ''}`, datos => {
    const r = db.guardarCliente(clave, datos); if (r.error) return r.error; render(); aviso('Datos del cliente guardados');
  }, 'Guardar datos');
  d.classList.add('dialogo--medio', 'cu-prov');
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cobrar) { e.preventDefault(); d.close(); dialogoCobro(b.dataset.cobrar); }
    if (b.dataset.anularCobro) { e.preventDefault(); d.close(); anularCobroDialogo(b.dataset.anularCobro); }
    if (b.dataset.recordar) { e.preventDefault(); d.close(); recordar(b.dataset.recordar); }
    if (b.dataset.estadoCuenta) { e.preventDefault(); estadoDeCuenta(b.dataset.estadoCuenta); }
  });
}
export function dialogoCobro(vid) {
  const x = db.porCobrar().find(y => y.venta.id === vid); if (!x) return aviso('Esa venta ya está cobrada.', true);
  dialogo(`Cobro a ${x.venta.cliente}`, `<p class="tenue">Venta del ${fechaCorta(x.venta.fecha)} por ${dinero(x.venta.monto)}${x.cobrado - x.nota > 0.004 ? ` · ya abonó ${dinero(x.cobrado - x.nota)}` : ''}${x.nota ? ` · nota de crédito ${dinero(x.nota)}` : ''}. Falta <b>${dinero(x.saldo)}</b>.</p>
    ${campo('Fecha del cobro', `<input name="fecha" type="date" required value="${hoy()}">`)}${campo('Cuánto te pagó', `<input name="monto" type="number" step="0.01" min="0.01" max="${x.saldo}" required value="${x.saldo}">`)}
    <details class="cu-ret"><summary>¿Te retuvo ITBMS? (si el cliente es agente de retención)</summary>${campo('ITBMS que te retuvo', `<input name="itbms_retenido" type="number" step="0.01" min="0" max="${db.itbmsPorRetener(x.venta.id)}" value="0">`)}<small class="tenue">Pide el certificado de retención: cuenta como pago de tu ITBMS. El monto cobrado más lo retenido baja la deuda.</small></details>
    ${campo('Cómo te pagó', `<select name="forma">${db.FORMAS.map(([f, t]) => `<option value="${f}"${f === 'transferencia' ? ' selected' : ''}>${t}</option>`).join('')}</select>`)}${campo('Nota (opcional)', '<input name="nota" maxlength="300" placeholder="Ej.: ACH 00231">')}`, d => {
    const r = db.registrarCobro({ ...d, venta_id: vid }); if (r.error) return r.error;
    render(); aviso(r.saldo > 0 ? `Cobro registrado. Falta ${dinero(r.saldo)}.` : `Venta a ${x.venta.cliente} cobrada${db.banco().some(m => m.cuadra_tipo === 'cobranza' && m.cuadra_id === r.cobranza.id) ? ' y cuadrada con el banco' : ''}.`);
  }, 'Registrar cobro');
}
function anularCobroDialogo(cid) {
  dialogo('Anular el cobro', `<p class="tenue">No se borra: queda en el historial con tu motivo. La venta vuelve a quedar por cobrar.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300" placeholder="Ej.: El cheque rebotó">')}`, d => {
    const r = db.anularCobro(cid, d.motivo); if (r.error) return r.error; render(); aviso('Cobro anulado');
  }, 'Anular');
}
/** Estado de cuenta con un proveedor (compras a crédito, pagos y notas de crédito), para cotejar con el suyo. */
function estadoDeCuentaProveedor(clave) {
  const x = db.proveedores().find(p => p.clave === clave); if (!x) return;
  const filas = [];
  for (const g of x.compras.filter(g => g.forma === 'credito')) {
    filas.push({ fecha: g.fecha, texto: `Factura${g.numero_factura ? ` ${g.numero_factura}` : ''}${g.concepto ? ` · ${g.concepto}` : ''}${g.vence ? ` (vence ${g.vence})` : ''}`, cargo: g.monto, abono: 0 });
    for (const p of db.pagosDe(g.id)) filas.push({ fecha: p.fecha, texto: `Pago (${FORMA[p.forma] || p.forma})${p.itbms_retenido ? ` + ITBMS retenido ${dinero(p.itbms_retenido)}` : ''}`, cargo: 0, abono: p.monto + (p.itbms_retenido || 0) });
    for (const n of db.notasDe(g.id).filter(n => n.forma === 'credito')) filas.push({ fecha: n.fecha, texto: `Nota de crédito${n.numero ? ` ${n.numero}` : ''}${n.motivo ? ` · ${n.motivo}` : ''}`, cargo: 0, abono: n.monto });
  }
  filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || b.cargo - a.cargo);
  let saldo = 0;
  const cuerpo = filas.map(f => { saldo = Math.round((saldo + f.cargo - f.abono) * 100) / 100; return `<tr><td>${esc(f.fecha)}</td><td>${esc(f.texto)}</td><td class="n">${f.cargo ? dinero(f.cargo) : ''}</td><td class="n">${f.abono ? dinero(f.abono) : ''}</td><td class="n">${dinero(saldo)}</td></tr>`; }).join('');
  const w = window.open('', '_blank'); if (!w) return aviso('Permite las ventanas emergentes para ver el estado de cuenta.', true);
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Estado de cuenta · ${esc(x.nombre)}</title><style>
    body{font:14px/1.45 system-ui,sans-serif;color:#13221c;margin:32px}h1{font-size:20px;margin:0}h2{font-size:15px;margin:2px 0 18px;font-weight:600}small{color:#666}
    table{width:100%;border-collapse:collapse;margin-top:12px}th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left}.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:700;border-top:2px solid #222}
    </style></head><body><h1>${esc(db.negocio().nombre)}</h1><h2>Estado de cuenta con ${esc(x.nombre)}${x.ruc ? ` · RUC ${esc(x.ruc)}` : ''}</h2><small>Al ${esc(fechaLarga(hoy()))} · Cifras en balboas (B/.) · Para cotejar con el estado de cuenta del proveedor</small>
    <table><thead><tr><th>Fecha</th><th>Detalle</th><th class="n">Factura</th><th class="n">Pago o nota</th><th class="n">Saldo</th></tr></thead><tbody>${cuerpo || '<tr><td colspan="5">Sin compras a crédito.</td></tr>'}</tbody>
    <tfoot><tr><td colspan="4">Saldo por pagar</td><td class="n">${dinero(x.porPagar)}</td></tr></tfoot></table></body></html>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}
/** Lo que ya tiene en notas de crédito una venta o compra (debajo del total). */
export const notaTxt = id => { const t = db.notasDe(id).reduce((s, n) => s + n.monto, 0); return t ? `<small class="cu-nc">Nota de crédito −${dinero(t)}</small>` : ''; };
/** Nota de crédito: devolución o descuento sobre una venta o una compra. */
export function dialogoNota(tipo, id) {
  const f = (tipo === 'venta' ? db.ventas() : db.gastos()).find(x => x.id === id); if (!f) return;
  const ya = db.notasDe(id).reduce((s, n) => s + n.monto, 0), resto = Math.round((f.monto - ya) * 100) / 100, nombre = tipo === 'venta' ? f.cliente || 'el cliente' : f.proveedor || 'el proveedor';
  if (resto <= 0) return aviso('Esta factura ya tiene notas de crédito por todo su total.', true);
  // a crédito y con abonos, se propone lo que todavía se debe (más que eso es devolver dinero)
  const debe = f.forma !== 'credito' ? 0 : (tipo === 'venta' ? db.porCobrar().find(x => x.venta.id === id) : db.porPagar().find(x => x.gasto.id === id))?.saldo ?? 0;
  const propuesto = debe > 0 ? Math.min(debe, resto) : resto;
  const formas = [...(f.forma === 'credito' ? [['credito', tipo === 'venta' ? 'Rebaja lo que me debe' : 'Rebaja lo que le debo']] : []), ...db.FORMAS.map(([v, t]) => [v, `${tipo === 'venta' ? 'Le devolví' : 'Me devolvió'} en ${t.toLowerCase()}`])];
  dialogo(`Nota de crédito · ${nombre}`, `<p class="tenue">${tipo === 'venta' ? 'Devolución o descuento que le diste' : 'Devolución o descuento que te dio'} sobre la factura del ${fechaCorta(f.fecha)} por ${dinero(f.monto)}${ya ? ` (ya tiene ${dinero(ya)} en notas)` : ''}. Baja ${tipo === 'venta' ? 'tus ventas' : 'el gasto'} y el ITBMS.</p>
    <div class="cu-dos">${campo('Fecha', `<input name="fecha" type="date" required value="${hoy() < f.fecha ? f.fecha : hoy()}" min="${f.fecha}">`)}${campo('Número de la nota', '<input name="numero" maxlength="40" placeholder="Ej.: NC-0012">')}</div>
    <div class="cu-dos">${campo('Monto (con ITBMS)', `<input name="monto" type="number" step="0.01" min="0.01" max="${resto}" required value="${propuesto}">`)}${campo('ITBMS', `<input name="itbms" type="number" step="0.01" min="0" placeholder="Se calcula proporcional">`)}</div>
    ${campo('¿Qué pasó con el dinero?', `<select name="forma">${formas.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select>`)}${campo('Motivo', '<input name="motivo" maxlength="300" placeholder="Ej.: devolvieron 2 cajas dañadas">')}`, d => {
    const r = db.registrarNota({ ...d, tipo, ref_id: id }); if (r.error) return r.error; render(); aviso('Nota de crédito registrada');
  }, 'Registrar nota');
}
/** El recordatorio de pago, listo para copiar o abrir en WhatsApp (lo manda la persona, no Enlaza Cuentas). */
function recordar(clave) {
  const x = db.clientes().find(c => c.clave === clave); if (!x) return;
  const texto = recordatorio(x, db.negocio().nombre);
  const tel = String(x.telefono || '').replace(/\D/g, ''), waDe = t => `https://wa.me/${tel.length === 8 ? '507' + tel : tel}?text=${encodeURIComponent(t)}`;
  const d = dialogo(`Recordarle a ${x.nombre}`, `<p class="tenue">Revísalo y cámbialo si quieres. Enlaza Cuentas no lo envía: lo copias o lo abres en tu WhatsApp.</p>${campo('Mensaje', `<textarea name="texto" rows="8">${esc(texto)}</textarea>`)}
    ${tel ? '' : '<p class="nota">Para abrirlo en WhatsApp, guarda el teléfono del cliente en sus datos.</p>'}`, f => { navigator.clipboard.writeText(f.texto).then(() => aviso('Mensaje copiado'), () => aviso('No se pudo copiar. Selecciónalo y cópialo.', true)); }, 'Copiar mensaje');
  if (tel) {
    $('footer', d).insertAdjacentHTML('afterbegin', `<a class="btn btn--suave" id="abrir-wa" href="${esc(waDe(texto))}" target="_blank" rel="noopener">${I.wa} Abrir en WhatsApp</a>`);
    $('#abrir-wa', d).addEventListener('click', e => { e.currentTarget.href = waDe($('[name=texto]', d).value); });
  }
}
/** Estado de cuenta del cliente, para imprimir o guardar en PDF. */
export function estadoDeCuenta(clave, deProveedor = false) {
  if (deProveedor) return estadoDeCuentaProveedor(clave);
  const x = db.clientes().find(c => c.clave === clave); if (!x) return;
  const filas = [];
  for (const v of x.compras.filter(v => v.forma === 'credito')) {
    filas.push({ fecha: v.fecha, texto: `Venta${v.concepto ? ` · ${v.concepto}` : ''}${v.vence ? ` (vence ${v.vence})` : ''}`, cargo: v.monto, abono: 0 });
    for (const c of db.cobranzasDe(v.id)) filas.push({ fecha: c.fecha, texto: `Pago recibido (${FORMA[c.forma] || c.forma})${c.itbms_retenido ? ` + ITBMS retenido ${dinero(c.itbms_retenido)}` : ''}`, cargo: 0, abono: c.monto + (c.itbms_retenido || 0) });
    for (const n of db.notasDe(v.id).filter(n => n.forma === 'credito')) filas.push({ fecha: n.fecha, texto: `Nota de crédito${n.numero ? ` ${n.numero}` : ''}${n.motivo ? ` · ${n.motivo}` : ''}`, cargo: 0, abono: n.monto });
  }
  filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || b.cargo - a.cargo);
  let saldo = 0;
  const cuerpo = filas.map(f => { saldo = Math.round((saldo + f.cargo - f.abono) * 100) / 100; return `<tr><td>${esc(f.fecha)}</td><td>${esc(f.texto)}</td><td class="n">${f.cargo ? dinero(f.cargo) : ''}</td><td class="n">${f.abono ? dinero(f.abono) : ''}</td><td class="n">${dinero(saldo)}</td></tr>`; }).join('');
  const w = window.open('', '_blank'); if (!w) return aviso('Permite las ventanas emergentes para ver el estado de cuenta.', true);
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Estado de cuenta · ${esc(x.nombre)}</title><style>
    body{font:14px/1.45 system-ui,sans-serif;color:#13221c;margin:32px}h1{font-size:20px;margin:0}h2{font-size:15px;margin:2px 0 18px;font-weight:600}small{color:#666}
    table{width:100%;border-collapse:collapse;margin-top:12px}th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left}.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:700;border-top:2px solid #222}
    </style></head><body><h1>${esc(db.negocio().nombre)}</h1><h2>Estado de cuenta · ${esc(x.nombre)}${x.ruc ? ` · RUC ${esc(x.ruc)}` : ''}</h2><small>Al ${esc(fechaLarga(hoy()))} · Cifras en balboas (B/.)</small>
    <table><thead><tr><th>Fecha</th><th>Detalle</th><th class="n">Cargo</th><th class="n">Abono</th><th class="n">Saldo</th></tr></thead><tbody>${cuerpo || '<tr><td colspan="5">Sin ventas a crédito.</td></tr>'}</tbody>
    <tfoot><tr><td colspan="4">Saldo pendiente</td><td class="n">${dinero(x.porCobrar)}</td></tr></tfoot></table></body></html>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarClientes(v) {
  if (!v) return;
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.cobrar) return dialogoCobro(d.cobrar);
  });
}
