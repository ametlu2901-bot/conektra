// Cierre del mes: ITBMS, compras, año, calendario, saldos iniciales, activos y conciliaciones.
import * as db from '../datos.js?v=97c99e08';
import * as C from '../contabilidad.js?v=4d2ad3a8';
import { I } from '../iconos.js?v=08f49dad';
import { SHEETJS } from '../archivo.js?v=0fa286e8';
import { SUGERENCIAS } from './asistente.js?v=cb681846';
import { alCambiarDeNegocio, $, $$, V, aviso, cabecera, campo, cerrado, dialogo, dinero, esc, fechaCorta, fijar, hoyMes, mes, mesSolo, moverMes, nombreMes, plural, render } from './comun.js?v=0c99f63a';
import { itbmsPagado } from '../resumen.js?v=a7387825';
import { botonImprimir, fechaLarga, finDeMes, impreso } from './libros.js?v=36d631f4';
import { hoy, verGastos } from './movimientos.js?v=36d631f4';
import { verBanco } from './banco.js?v=36d631f4';
import { filaDeuda } from './proveedores.js?v=36d631f4';

let ajustesIsr = { noDeducibles: '', exentos: '' };
let cierreTab = 'cierre';
alCambiarDeNegocio(() => { ajustesIsr = { noDeducibles: '', exentos: '' }; cierreTab = 'cierre'; });
// cada pendiente de la lista lleva a donde se resuelve
const RESOLVER = {
  banco: ['Subir extracto', () => { verBanco(false); location.hash = '#/banco'; }],
  cuadre: ['Cuadrar', () => { verBanco(true); location.hash = '#/banco'; }],
  gastos: ['Ir a Gastos', () => { verGastos('gastos'); location.hash = '#/gastos'; }],
  ruc: ['Ir a Gastos', () => { verGastos('gastos'); location.hash = '#/gastos'; }],
  inventario: ['Contar', () => { verGastos('inventario'); location.hash = '#/gastos'; }],
  fijos: ['Ver facturas fijas', () => { location.hash = '#/bandeja'; }],
  planilla: ['Ir a Planilla', () => { location.hash = '#/planilla'; }],
  itbms: ['Ver ITBMS', () => { cierreTab = 'itbms'; render(); window.scrollTo(0, 0); }],
  compras43: ['Ver informe', () => { cierreTab = 'compras'; render(); window.scrollTo(0, 0); }],
};
V.cierre = () => {
  const L = db.listaDeCierre(mes), cerrado = db.mesCerrado(mes);
  // se dice antes de intentarlo: qué mes va primero y si el mes todavía no termina
  const antes = cerrado ? null : db.mesPendienteAntes(mes), aun = cerrado ? '' : db.sinTerminarAun(mes);
  const porOtro = cerrado && !db.cierres().includes(mes) ? db.cierres().filter(m => m > mes).sort()[0] : '';
  const orden = antes ? `<p class="cu-aviso-mini">${I.alerta}<span>Los meses se cierran en orden: primero cierra <b>${esc(nombreMes(antes).toLowerCase())}</b>. <button type="button" class="btn btn--mini btn--tinta" data-ir-mes="${antes}">Ir a ese mes</button></span></p>` : '';
  const cerrados = db.cierres().slice().sort().reverse().map(m => `<li><b>${esc(nombreMes(m))}</b><button type="button" class="btn btn--mini btn--suave" data-reabrir="${esc(m)}">Reabrir</button></li>`).join('');
  const tabs = `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${[['cierre', 'Lista de cierre'], ['conciliaciones', 'Conciliaciones'], ['itbms', 'ITBMS (430)'], ['compras', 'Informe de compras (43)'], ['calendario', 'Calendario'], ['anio', 'Cierre del año']].map(([id, t]) => `<button type="button" role="tab" data-cierre-tab="${id}" aria-selected="${cierreTab === id}">${t}</button>`).join('')}</div></div>`;
  const cab = cabecera('Cierre del mes', 'Concilia, revisa los impuestos y cierra el mes: después ya no se puede cambiar (ni por error).') + tabs;
  if (cierreTab === 'itbms') return cab + panelItbms();
  if (cierreTab === 'compras') return cab + panelCompras();
  if (cierreTab === 'conciliaciones') return cab + panelConciliaciones();
  if (cierreTab === 'calendario') return cab + panelCalendario();
  if (cierreTab === 'anio') return cab + panelAnio();
  const hechos = L.filter(x => x.ok).length, siguiente = cerrado ? null : L.find(x => !x.ok);
  const boton = (x, clase = 'btn--suave') => RESOLVER[x.id] && ((!x.ok && !cerrado) || x.id === 'itbms') ? `<button type="button" class="btn btn--mini ${clase} cu-lista__ir" data-resolver="${x.id}">${RESOLVER[x.id][0]}</button>` : '';
  const items = L.map((x, i) => `<li class="${x.ok ? 'cu-ok' : 'cu-falta-item'}${x === siguiente ? ' cu-ahora' : ''}"><i class="cu-paso__n">${x.ok ? I.check : i + 1}</i><span><b>${esc(x.texto)}</b>${x.ok ? '' : `<small>${esc(x.ayuda)}</small>`}</span>${boton(x)}</li>`).join('');
  const avance = `<div class="cu-cierre-av"><div><b>${hechos} de ${L.length} pasos listos</b><span>${cerrado ? 'Mes cerrado' : siguiente ? 'Sigue el que está marcado' : 'Todo listo para cerrar'}</span></div><div class="cu-avance" role="progressbar" aria-label="Avance del cierre" aria-valuemin="0" aria-valuemax="${L.length}" aria-valuenow="${hechos}"><i style="width:${Math.round(hechos / L.length * 100)}%"></i></div></div>`;
  const paso = siguiente ? `<div class="cu-siguiente"><span><small>Siguiente paso recomendado</small><b>${esc(siguiente.texto)}</b><em>${esc(siguiente.ayuda)}</em></span>${boton(siguiente, 'btn--tinta')}</div>` : '';
  return cab + `
    <section class="caja cu-caja"><h3>${esc(nombreMes(mes))} ${cerrado ? '<span class="pill pill--pagado">Cerrado</span>' : ''}</h3>${orden}${aun ? `<p class="cu-aviso-mini">${I.alerta}<span>${esc(aun)}</span></p>` : ''}${porOtro ? `<p class="cu-aviso-mini">${I.check}<span>Este mes ya no se puede cambiar porque <b>${esc(nombreMes(porOtro).toLowerCase())}</b>, que va después, está cerrado.</span></p>` : ''}${avance}${paso}<ul class="cu-lista cu-lista--pasos">${items}</ul>
      ${porOtro ? '' : cerrado ? `<button type="button" class="btn btn--suave" data-reabrir="${esc(mes)}">Reabrir ${esc(nombreMes(mes))}</button>` : `<button type="button" class="btn btn--tinta" id="cerrar-mes"${antes || aun ? ' disabled' : ''}${L.every(x => x.ok) ? '' : ' data-incompleto="1"'}>${I.check} Cerrar ${esc(nombreMes(mes))}</button>`}</section>
    ${cerrados ? `<section class="caja cu-caja"><h3>Meses cerrados</h3><ul class="cu-cerrados">${cerrados}</ul></section>` : ''}`;
};
// ------------------------------------------------------------------ saldos iniciales (apertura)
/** sugerido: { mes: 'AAAA-MM' del primer extracto, bancos: { cuenta: saldo } } (desde la conciliación). */
export function dialogoApertura(sugerido = null) {
  if (db.apertura()) return aviso('Los saldos iniciales ya se cargaron. Para cambiarlos, anula el asiento «Saldos iniciales» en Libros.', true);
  const [a, m] = (sugerido?.mes ?? hoy().slice(0, 7)).split('-').map(Number), primero = db.primerRegistro(), finMes = new Date(Date.UTC(a, m - 1, 0)).toISOString().slice(0, 10);
  const finAnt = primero && finMes >= primero ? db.diaAntes(primero) : finMes;
  const bancos = db.cuentasBancarias().map(c => `<div class="cu-ap-fila"><span>${esc(c.nombre)}</span><input name="banco:${c.cuenta_contable}" type="number" step="0.01" placeholder="0.00" aria-label="Saldo de ${esc(c.nombre)}"${sugerido?.bancos?.[c.cuenta_contable] !== undefined ? ` value="${sugerido.bancos[c.cuenta_contable]}"` : ''}></div>`).join('');
  const filaDeuda = (tipo) => `<div class="cu-ap-deuda" data-fila="${tipo}"><input name="${tipo}-nombre" placeholder="${tipo === 'cli' ? 'Cliente' : 'Proveedor'}" aria-label="Nombre"><input name="${tipo}-monto" type="number" step="0.01" min="0" placeholder="Monto" aria-label="Monto"><input name="${tipo}-vence" type="date" aria-label="Vence"><button type="button" class="icono-btn" data-quitar-linea aria-label="Quitar">${I.cerrar}</button></div>`;
  const filaActivo = () => `<div class="cu-ap-activo" data-fila="act"><input name="act-nombre" placeholder="Activo (ej.: horno)" aria-label="Activo"><input name="act-fecha" type="date" aria-label="Fecha de compra"><input name="act-costo" type="number" step="0.01" min="0" placeholder="Costo" aria-label="Costo"><input name="act-vida" type="number" min="1" placeholder="Vida (meses)" aria-label="Vida útil en meses"><input name="act-dep" type="number" step="0.01" min="0" placeholder="Ya depreciado" aria-label="Depreciación acumulada"><button type="button" class="icono-btn" data-quitar-linea aria-label="Quitar">${I.cerrar}</button></div>`;
  const linea = (nombre, texto, extra = 'min="0"') => `<div class="cu-ap-fila"><span>${texto}</span><input name="${nombre}" type="number" step="0.01" ${extra} placeholder="0.00" aria-label="${texto}"></div>`;
  const d = dialogo('Saldos iniciales', `<p class="tenue">Lo que el negocio tenía el día antes de empezar con Enlaza Cuentas. Cópialo del último balance o pídeselo a tu contador. Lo que falte para cuadrar va a «Utilidades retenidas».</p>
    ${campo('Fecha de los saldos', `<input name="fecha" type="date" required value="${finAnt}">`)}
    <fieldset class="cu-ap"><legend>Dinero</legend>${bancos}<div class="cu-ap-fila"><span>Caja (efectivo)</span><input name="caja" type="number" step="0.01" min="0" placeholder="0.00"></div><div class="cu-ap-fila"><span>Inventario (mercancía e insumos, al costo)</span><input name="inventario" type="number" step="0.01" min="0" placeholder="0.00"></div>
      ${db.cuentasBancarias().some(c => c.id) ? '' : '<p class="nota">¿Tienes más de una cuenta? Agrégalas primero en Banco.</p>'}</fieldset>
    <fieldset class="cu-ap"><legend>Clientes que te deben</legend><div data-lista="cli">${filaDeuda('cli')}</div><button type="button" class="btn btn--mini btn--suave" data-mas="cli">${I.mas} Otro cliente</button></fieldset>
    <fieldset class="cu-ap"><legend>Facturas que debes a proveedores</legend><div data-lista="prv">${filaDeuda('prv')}</div><button type="button" class="btn btn--mini btn--suave" data-mas="prv">${I.mas} Otro proveedor</button></fieldset>
    <fieldset class="cu-ap"><legend>Activos fijos que ya tenías</legend><div data-lista="act">${filaActivo()}</div><button type="button" class="btn btn--mini btn--suave" data-mas="act">${I.mas} Otro activo</button></fieldset>
    <fieldset class="cu-ap"><legend>Otras cuentas</legend>${linea('prestamos', 'Préstamos por pagar')}${linea('itbms', 'ITBMS por pagar (a favor: con signo −)', '')}${linea('capital', 'Capital aportado')}
      <details class="cu-ret"><summary>Planilla, impuestos y retenciones por pagar o por cobrar</summary>${linea('salarios', 'Salarios por pagar')}${linea('css', 'CSS y planilla por pagar')}${linea('prestaciones', 'Décimo y vacaciones acumulados')}${linea('isrEmpleados', 'ISR retenido a empleados, por pagar')}${linea('adelantos', 'Adelantos y préstamos a empleados')}${linea('isr', 'Impuesto sobre la renta por pagar')}${linea('itbmsRetenido', 'ITBMS que retuviste, por pagar')}${linea('itbmsRetenidoClientes', 'ITBMS que te retuvieron, sin descontar')}</details></fieldset>
    <p class="cu-sumas" id="ap-total"></p>`, () => {
    const val = n => $(`[name="${n}"]`, d)?.value ?? '';
    const filas = t => $$(`[data-fila="${t}"]`, d);
    const datos = { fecha: val('fecha'), caja: val('caja'), inventario: val('inventario'), itbms: val('itbms'), ...Object.fromEntries(db.CUENTAS_APERTURA.map(([campo]) => [campo, val(campo)])),
      bancos: Object.fromEntries(db.cuentasBancarias().map(c => [c.cuenta_contable, val(`banco:${c.cuenta_contable}`)]).filter(([, v]) => v !== '')),
      clientes: filas('cli').map(f => ({ cliente: $('[name=cli-nombre]', f).value, monto: $('[name=cli-monto]', f).value, vence: $('[name=cli-vence]', f).value })),
      proveedores: filas('prv').map(f => ({ proveedor: $('[name=prv-nombre]', f).value, monto: $('[name=prv-monto]', f).value, vence: $('[name=prv-vence]', f).value })),
      activos: filas('act').map(f => ({ nombre: $('[name=act-nombre]', f).value, fecha: $('[name=act-fecha]', f).value, costo: $('[name=act-costo]', f).value, vida_total: $('[name=act-vida]', f).value, depreciado: $('[name=act-dep]', f).value })) };
    const r = db.cargarApertura(datos); if (r.error) return r.error;
    render(); aviso(`Saldos iniciales cargados${r.clientes + r.proveedores ? ` · ${plural(r.clientes + r.proveedores, 'factura pendiente', 'facturas pendientes')}` : ''}${r.activos ? ` · ${plural(r.activos, 'activo', 'activos')}` : ''}`);
  }, 'Cargar saldos');
  d.classList.add('dialogo--ancho', 'cu-apertura');
  const total = () => {
    const v = n => +($(`[name="${n}"]`, d)?.value || 0), suma = (sel) => $$(sel, d).reduce((s, i) => s + (+i.value || 0), 0);
    const lado = l => db.CUENTAS_APERTURA.filter(x => x[2] === l).reduce((s, [campo]) => s + v(campo), 0);
    const activos = db.cuentasBancarias().reduce((s, c) => s + v(`banco:${c.cuenta_contable}`), 0) + v('caja') + v('inventario') + suma('[name=cli-monto]') + suma('[name=act-costo]') - suma('[name=act-dep]') + Math.max(0, -v('itbms')) + lado('debe');
    const pasivos = suma('[name=prv-monto]') + Math.max(0, v('itbms')) + lado('haber') - v('capital');
    const util = Math.round((activos - pasivos - v('capital')) * 100) / 100;
    $('#ap-total', d).innerHTML = `Activos <b>${dinero(activos)}</b> · Pasivos <b>${dinero(pasivos)}</b> · Capital <b>${dinero(v('capital'))}</b> · Utilidades retenidas <b class="${util < 0 ? 'rojo' : ''}">${dinero(util)}</b>`;
  };
  if (sugerido?.cobro) { const i = $('[name=cli-monto]', d); if (i) { i.value = Number(sugerido.cobro).toFixed(2); $('[name=cli-nombre]', d)?.focus(); } }
  d.addEventListener('input', total); total();
  d.addEventListener('click', e => {
    const mas = e.target.closest('[data-mas]'); if (mas) { const t = mas.dataset.mas; $(`[data-lista="${t}"]`, d).insertAdjacentHTML('beforeend', t === 'act' ? filaActivo() : filaDeuda(t)); }
    const q = e.target.closest('[data-quitar-linea]'); if (q) { q.parentElement.remove(); total(); }
  });
}

// ------------------------------------------------------------------ activos fijos (con depreciación automática)
const VIDAS = [['60', 'Equipo de cocina o maquinaria (5 años)'], ['120', 'Mobiliario (10 años)'], ['36', 'Computadoras (3 años)'], ['60', 'Vehículo (5 años)'], ['240', 'Mejoras al local (20 años)']];
export function panelActivos(hasta) {
  const corte = hasta < hoy() ? hasta : hoy(), L = db.activos().map(a => ({ ...a, ...C.valorEnLibros(a, corte) }));
  const tot = k => L.reduce((s, a) => s + a[k], 0);
  const mensual = L.filter(a => !a.baja_el && a.meses < a.vida_meses).reduce((s, a) => s + Math.round((a.costo - a.valor_residual) / a.vida_meses * 100) / 100, 0);
  const filas = L.map(a => `<tr><td><b>${esc(a.nombre)}</b><small>${esc(C.cuenta(a.cuenta_activo).nombre)}${a.gasto_id ? ' · de un gasto registrado' : ''}${a.nota ? ` · ${esc(a.nota)}` : ''}</small></td><td class="tenue">${fechaCorta(a.fecha)}</td>
      <td class="num">${dinero(a.costo)}</td><td class="num">${dinero(a.depreciado)}</td><td class="num"><b>${dinero(a.valor)}</b></td>
      <td>${a.baja_el ? `<span class="pill pill--neutro">De baja desde ${fechaCorta(a.baja_el)}</span>` : a.meses >= a.vida_meses ? '<span class="pill pill--pagado">Depreciado</span>' : `<span class="tenue">${a.meses} de ${a.vida_meses} meses</span>`}</td>
      <td class="acciones">${a.baja_el ? '' : `<button type="button" class="btn btn--mini btn--suave" data-baja-activo="${esc(a.id)}">Dar de baja</button>`}<button type="button" class="icono-btn" data-anular-activo="${esc(a.id)}" aria-label="Anular" title="Anular">${I.basura}</button></td></tr>`).join('');
  return `<div class="cu-acc">${db.mesCerrado(hoyMes()) ? '' : `<button type="button" class="btn btn--tinta" id="nuevo-activo">${I.mas} Agregar activo</button>`}<span class="tenue">La depreciación (línea recta) se asienta sola al cierre de cada mes, desde el mes siguiente a la compra.${mensual ? ` Este mes: <b>${dinero(mensual)}</b>${corte < hasta ? ` (se asienta el ${fechaCorta(hasta)})` : ''}.` : ''}</span></div>
    <div class="caja caja--tabla"><table class="tabla cu-tabla cu-activos"><thead><tr><th>Activo</th><th>Compra</th><th class="num">Costo</th><th class="num">Depreciado</th><th class="num">Valor en libros</th><th>Vida útil</th><th></th></tr></thead>
      <tbody>${filas || '<tr><td colspan="7" class="vacio">No hay activos fijos. Agrega el equipo, mobiliario o vehículos del negocio.</td></tr>'}</tbody>
      ${L.length ? `<tfoot><tr><td colspan="2">Total</td><td class="num">${dinero(tot('costo'))}</td><td class="num">${dinero(tot('depreciado'))}</td><td class="num"><b>${dinero(tot('valor'))}</b></td><td colspan="2"></td></tr></tfoot>` : ''}</table></div>`;
}
function dialogoActivo() {
  const usados = new Set(db.activos().map(a => a.gasto_id).filter(Boolean));
  const gastos = db.gastos().filter(g => g.monto >= 100 && !usados.has(g.id)).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 40);
  const cuentasActivo = db.catalogo().filter(([c, , t]) => /^12/.test(c) && c !== '1202' && t === 'activo');
  const pagos = [...db.cuentasBancarias().map(c => [c.cuenta_contable, `Desde ${c.nombre}`]), ['1101', 'En efectivo (caja)'], ['2101', 'A crédito con el proveedor'], ['2104', 'Con un préstamo'], ['3101', 'Lo aportó el dueño']];
  const d = dialogo('Agregar activo fijo', `${campo('Qué es', '<input name="nombre" required maxlength="80" placeholder="Ej.: Horno de convección">')}
    ${campo('¿Ya lo registraste como gasto?', `<select name="gasto_id"><option value="">No: lo registro aquí</option>${gastos.map(g => `<option value="${esc(g.id)}" data-fecha="${g.fecha}" data-costo="${Math.round((g.monto - (g.itbms || 0)) * 100) / 100}" data-nombre="${esc(g.concepto || g.proveedor)}">${esc(g.proveedor || g.concepto)} · ${fechaCorta(g.fecha)} · ${dinero(g.monto)}</option>`).join('')}</select>`)}
    <div data-pago>${campo('¿Cómo se pagó?', `<select name="pagado_con">${pagos.map(([c, t]) => `<option value="${c}">${esc(t)}</option>`).join('')}</select>`)}
      <div class="cu-dos">${campo('Proveedor', '<input name="proveedor" maxlength="80" placeholder="Opcional">')}${campo('ITBMS de la factura', '<input name="itbms" type="number" step="0.01" min="0" placeholder="0.00">')}</div>
      <div class="cu-dos">${campo('RUC del proveedor (con DV)', '<input name="proveedor_ruc" maxlength="40">')}${campo('N.º de factura', '<input name="numero_factura" maxlength="40">')}</div></div>
    <div class="cu-dos">${campo('Fecha de compra', `<input name="fecha" type="date" required value="${hoy()}">`)}${campo('Costo (sin ITBMS)', '<input name="costo" type="number" step="0.01" min="0.01" required>')}</div>
    <div class="cu-dos">${campo('Vida útil (meses)', `<input name="vida_meses" type="number" min="1" max="600" required value="60" list="vidas">`)}${campo('Valor residual', '<input name="valor_residual" type="number" step="0.01" min="0" value="0">')}</div>
    <datalist id="vidas">${VIDAS.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</datalist>
    ${campo('Cuenta del activo', `<select name="cuenta_activo">${cuentasActivo.map(([c, n]) => `<option value="${c}">${c} · ${esc(n)}</option>`).join('')}</select>`)}
    <p class="nota">Si viene de un gasto, ese gasto pasa a la cuenta del activo (deja de ser gasto del mes), con su mismo costo y fecha, y su ITBMS sigue como crédito fiscal.</p>`, x => {
    const r = db.guardarActivo(x); if (r.error) return r.error; render(); aviso(`Activo agregado: ${r.activo.nombre}`);
  }, 'Agregar');
  d.classList.add('dialogo--medio');
  $('[name=gasto_id]', d).addEventListener('change', e => { const o = e.target.selectedOptions[0]; $('[data-pago]', d).hidden = !!e.target.value; $('[name=fecha]', d).readOnly = $('[name=costo]', d).readOnly = !!e.target.value; if (o?.dataset.fecha) { $('[name=fecha]', d).value = o.dataset.fecha; $('[name=costo]', d).value = o.dataset.costo; if (!$('[name=nombre]', d).value) $('[name=nombre]', d).value = o.dataset.nombre; } });
}

// ------------------------------------------------------------------ cierre: impuestos (ITBMS 430, compras 43) y conciliaciones
function panelItbms() {
  const I = db.itbms430(mes), [a, mm] = mes.split('-').map(Number), vence = new Date(Date.UTC(a, mm, 15)).toISOString().slice(0, 10);
  const fila = (t, v, cls = '') => `<div class="${cls}"><dt>${t}</dt><dd>${v}</dd></div>`;
  return impreso('Declaración de ITBMS (base para el formulario 430)') + `<div class="cu-fila"><section class="caja cu-caja"><h3>Débito fiscal (lo que cobraste)</h3><dl class="cu-dl">
      ${I.porTasa.map(x => fila(`Ventas gravadas al ${x.tasa} % (base)`, `${dinero(x.base)} <small class="tenue">· ITBMS ${dinero(x.itbms)}</small>`)).join('') || fila('Ventas gravadas', dinero(0))}${fila('Ventas exentas o sin ITBMS', dinero(I.ventasExentas))}
      ${I.devolucionesVentas ? fila('− ITBMS de notas de crédito a clientes', dinero(I.devolucionesVentas)) : ''}${fila('ITBMS de tus ventas', `<b>${dinero(I.debito)}</b>`, 'cu-dl__total')}</dl></section>
    <section class="caja cu-caja"><h3>Crédito fiscal (lo que pagaste)</h3><dl class="cu-dl">
      ${fila('Compras gravadas con RUC (sin ITBMS)', dinero(I.comprasGravadas))}${I.devolucionesCompras ? fila('− ITBMS de notas de crédito de proveedores', dinero(I.devolucionesCompras)) : ''}${I.creditoBanco ? fila('ITBMS de comisiones del banco y plataformas', dinero(I.creditoBanco)) : ''}${fila('ITBMS de tus compras', `<b>${dinero(I.credito)}</b>`, 'cu-dl__total')}</dl>
      ${I.facturasSinRuc.length ? `<p class="cu-aviso-mini">${I.alerta || ''}<span>${plural(I.facturasSinRuc.length, 'factura con ITBMS no tiene', 'facturas con ITBMS no tienen')} RUC del proveedor (${dinero(I.creditoSinRuc)} de ITBMS): no cuentan como crédito. <a href="#/gastos">Agrega el RUC</a>.</span></p><p class="nota">En tus libros, el crédito fiscal del mes (cuenta 1104) es ${dinero(I.credito + I.creditoSinRuc)} y en esta declaración ${dinero(I.credito)}: la diferencia, ${dinero(I.creditoSinRuc)}, es el ITBMS de esas facturas sin RUC, que los libros llevan a crédito fiscal hasta que agregues el RUC o tu contador lo pase a gasto.</p>` : ''}</section></div>
    <section class="caja cu-caja cu-itbms-final"><dl class="cu-dl">${fila('ITBMS de ventas', dinero(I.debito))}${fila('− ITBMS de compras', dinero(I.credito))}${fila('− Saldo a favor del mes anterior', dinero(I.saldoAnterior))}${I.retenciones ? fila('− ITBMS que te retuvieron tus clientes', dinero(I.retenciones)) : ''}
      ${I.aPagar ? fila(`Por pagar a la DGI (vence el ${fechaCorta(vence)})`, `<b>${dinero(I.aPagar)}</b>`, 'cu-dl__total') : fila('Saldo a favor para el mes siguiente', `<b class="verde">${dinero(I.saldoSiguiente)}</b>`, 'cu-dl__total')}${(() => { const sig = moverMes(mes, 1), p = I.aPagar ? itbmsPagado(db.libro(), sig) : 0; return p ? fila(`− Pagado a la DGI en ${mesSolo(sig)}`, dinero(p)) + fila('Falta por pagar', `<b>${dinero(Math.max(0, Math.round((I.aPagar - p) * 100) / 100))}</b>`, 'cu-dl__total') : ''; })()}</dl>
      <p class="nota">Base para el formulario 430 con lo registrado en Enlaza Cuentas. Tu contador lo revisa y lo presenta en la DGI (e-Tax).${(() => { const r = db.pagos().filter(p => p.fecha.startsWith(mes)).reduce((s, p) => s + (p.itbms_retenido || 0), 0); return r ? ` Además, retuviste ${dinero(r)} de ITBMS a proveedores: eso se declara y paga aparte.` : ''; })()}</p>${botonImprimir}</section>`;
}
function panelCompras() {
  const F = db.compras43(mes), faltan = F.filter(f => f.falta), tot = k => F.reduce((s, f) => s + f[k], 0);
  const filas = F.map(f => `<tr class="${f.falta ? 'cu-sin' : ''}"><td>${f.tipo || '—'}</td><td class="mono">${esc(f.ruc) || '<span class="ambar">—</span>'}</td><td class="mono">${esc(f.dv)}</td><td>${esc(f.nombre)}</td><td class="mono">${esc(f.factura) || '<span class="ambar">—</span>'}</td><td class="tenue">${fechaCorta(f.fecha)}</td><td>${f.clase}</td><td class="num">${dinero(f.monto)}</td><td class="num">${dinero(f.itbms)}</td></tr>`).join('');
  return impreso('Informe de compras (base para el formulario 43)') + `<div class="cu-acc"><button type="button" class="btn btn--suave" id="excel-compras">${I.hoja} Excel del informe</button>${botonImprimir}<span class="tenue">${faltan.length ? `<b class="ambar">${plural(faltan.length, 'compra sin RUC o sin número de factura', 'compras sin RUC o sin número de factura')}</b>: ${faltan.every(f => f.concepto.startsWith('Nota de crédito')) ? `falta el número de la nota de crédito de ${esc([...new Set(faltan.map(f => f.nombre))].join(', '))}. Anúlala y regístrala de nuevo con su número.` : 'complétalas en Gastos.'}` : F.length ? 'Todas las compras tienen RUC y número de factura.' : ''}</span></div>
    <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Tipo</th><th>RUC</th><th>DV</th><th>Proveedor</th><th>Factura</th><th>Fecha</th><th>Bien o servicio</th><th class="num">Monto</th><th class="num">ITBMS</th></tr></thead>
      <tbody>${filas || '<tr><td colspan="9" class="vacio">No hay compras este mes.</td></tr>'}</tbody>${F.length ? `<tfoot><tr><td colspan="7">Total · ${plural(F.length, 'compra', 'compras')}</td><td class="num"><b>${dinero(tot('monto'))}</b></td><td class="num"><b>${dinero(tot('itbms'))}</b></td></tr></tfoot>` : ''}</table></div>
    <p class="nota">Tipo: N = persona natural, J = jurídica. Planilla e impuestos no van en este informe.</p>`;
}
function panelAnio() {
  const anio = +mes.slice(0, 4), cerrado = db.ejercicios().includes(anio), A = db.libro();
  const R = C.resultados(A, `${anio}-01-01`, `${anio}-12-31`), meses = Array.from({ length: 12 }, (_, k) => `${anio}-${String(k + 1).padStart(2, '0')}`);
  const conDatos = meses.filter(m => db.mes(m).ventas.length || db.mes(m).gastos.length), abiertos = conDatos.filter(m => !db.mesCerrado(m));
  const estimado = db.isrDelAnio(anio, ajustesIsr), tipo = db.tipoContribuyente(), enCurso = anio >= +hoy().slice(0, 4), dic = db.mesCerrado(`${anio}-12-01`);
  const previo = anio - 1, faltaPrevio = enCurso && !db.ejercicios().includes(previo) && meses.some(m => { const x = db.mes(m.replace(String(anio), String(previo))); return x.ventas.length || x.gastos.length; });
  return impreso(`Cierre del año ${anio}`) + (faltaPrevio ? `<p class="cu-aviso-mini">${I.alerta}<span>¿Buscas cerrar ${previo}? Todavía no está cerrado. <button type="button" class="btn btn--mini btn--tinta" data-ir-mes="${previo}-12">Ver ${previo}</button></span></p>` : '') + `<div class="cu-fila"><section class="caja cu-caja"><h3>Cierre del año ${anio} ${cerrado ? '<span class="pill pill--pagado">Cerrado</span>' : ''}</h3>
      <dl class="cu-dl"><div><dt>Ingresos del año</dt><dd>${dinero(R.totalIngresos)}</dd></div><div><dt>Gastos del año</dt><dd>${dinero(R.totalGastos)}</dd></div><div class="cu-dl__total"><dt>${R.utilidad >= 0 ? 'Utilidad' : 'Pérdida'} del año</dt><dd class="${R.utilidad < 0 ? 'rojo' : ''}">${dinero(R.utilidad)}</dd></div></dl>
      <p class="tenue">Al cerrar el año, los ingresos y gastos del año pasan a «Utilidades retenidas» con un asiento al 31 de diciembre, y el año siguiente empieza en cero. El estado de resultados del año se sigue viendo igual.</p>
      ${cerrado ? `<button type="button" class="btn btn--suave" data-reabrir-anio="${anio}">Reabrir ${anio}</button>`
        : `${abiertos.length ? `<p class="cu-aviso-mini">${I.alerta}<span>Faltan por cerrar: ${abiertos.map(m => esc(nombreMes(m).split(' ')[0])).join(', ')}.</span></p>` : ''}<button type="button" class="btn btn--tinta" data-cerrar-anio="${anio}"${dic && !enCurso ? '' : ' disabled'}>${I.check} Cerrar ${anio}</button>${enCurso ? ` <span class="tenue">Se puede cerrar desde el 1 de enero de ${anio + 1}.</span>` : dic ? '' : ' <span class="tenue">Primero cierra diciembre.</span>'}`}</section>
    <section class="caja cu-caja"><h3>Impuesto sobre la renta (estimado)</h3>
      <form id="form-isr" class="cu-isr">${campo('Tipo de contribuyente', `<select name="tipo"><option value="juridica"${tipo === 'juridica' ? ' selected' : ''}>Persona jurídica (sociedad)</option><option value="natural"${tipo === 'natural' ? ' selected' : ''}>Persona natural</option></select>`)}
        <div class="cu-dos">${campo('Gastos no deducibles', `<input name="noDeducibles" type="number" step="0.01" min="0" value="${esc(ajustesIsr.noDeducibles)}" placeholder="0.00">`)}${campo('Ingresos exentos', `<input name="exentos" type="number" step="0.01" min="0" value="${esc(ajustesIsr.exentos)}" placeholder="0.00">`)}</div></form>
      <dl class="cu-dl"><div><dt>Utilidad contable</dt><dd>${dinero(estimado.utilidad)}</dd></div><div><dt>Renta gravable</dt><dd>${dinero(estimado.renta)}</dd></div><div class="cu-dl__total"><dt>ISR estimado (${estimado.tasaEfectiva} %)</dt><dd>${dinero(estimado.isr)}</dd></div>${cerrado ? `<div><dt>Asentado al cerrar ${anio}</dt><dd>${dinero(R.gastos.find(x => x.codigo === '5116')?.monto ?? 0)}</dd></div>` : ''}</dl>
      <p class="nota">Base para conversar con tu contador: ${tipo === 'juridica' ? '25 % de la renta gravable (no incluye el cálculo alterno de grandes contribuyentes ni créditos).' : 'tabla anual de personas naturales (exento hasta B/.11,000; 15 % hasta 50,000; 25 % sobre lo demás).'}</p></section></div>${botonImprimir}`;
}
function panelCalendario() {
  const P = db.proximos(60), R = db.recordatorios();
  const SUGERENCIAS = [['Declaración jurada de renta', 'anual'], ['Pago de cuotas a la CSS', 'mensual'], ['Renovar el aviso de operación', 'anual'], ['Pago del préstamo', 'mensual']];
  return `<div class="cu-fila"><section class="caja cu-caja"><h3>Próximos 60 días</h3>${P.length ? `<ul class="cu-tareas">${P.map(x => `<li><div class="cu-tarea${x.dias <= 7 ? ' cu-tarea--grave' : ''}"><i>${x.tipo === 'itbms' ? I.factura : I.reloj}</i><span><b>${esc(x.titulo)}</b><small>${esc(fechaLarga(x.fecha))} · ${x.dias === 0 ? 'hoy' : x.dias === 1 ? 'mañana' : `en ${x.dias} días`}${x.nota ? ` · ${esc(x.nota)}` : ''}</small></span></div></li>`).join('')}</ul>` : '<p class="tenue">Nada en los próximos 60 días.</p>'}
      <p class="nota">El ITBMS se agrega solo (vence el 15 de cada mes). Agrega tus otras fechas; confírmalas con tu contador.</p></section>
    <section class="caja cu-caja"><h3>Tus recordatorios</h3>${R.length ? `<ul class="cu-solos">${R.map(r => `<li><span><b>${esc(r.titulo)}</b><small>${r.repetir === 'anual' ? `cada año, el ${r.dia} de ${esc(new Date(Date.UTC(2026, r.mes - 1, 1)).toLocaleDateString('es-PA', { month: 'long', timeZone: 'UTC' }))}` : `cada mes, el día ${r.dia}`}${r.nota ? ` · ${esc(r.nota)}` : ''}</small></span><button type="button" class="btn btn--mini btn--suave" data-quitar-recordatorio="${esc(r.id)}">Quitar</button></li>`).join('')}</ul>` : ''}
      <form id="form-recordatorio" class="cu-recordatorio">${campo('Qué', '<input name="titulo" required maxlength="120" placeholder="Ej.: Declaración jurada de renta">')}
        <div class="cu-dos">${campo('Se repite', '<select name="repetir"><option value="mensual">Cada mes</option><option value="anual">Cada año</option></select>')}${campo('Día', '<input name="dia" type="number" min="1" max="31" required value="15">')}</div>
        <div data-mes hidden>${campo('Mes', `<select name="mes">${Array.from({ length: 12 }, (_, k) => `<option value="${k + 1}">${new Date(Date.UTC(2026, k, 1)).toLocaleDateString('es-PA', { month: 'long', timeZone: 'UTC' })}</option>`).join('')}</select>`)}</div>
        ${campo('Nota (opcional)', '<input name="nota" maxlength="300">')}<button class="btn btn--tinta">${I.mas} Agregar</button></form>
      <p class="tenue cu-sugs">Ideas: ${SUGERENCIAS.map(([t, r]) => `<button type="button" class="enlace-btn" data-sugerir-recordatorio="${esc(t)}" data-repetir="${r}">${esc(t)}</button>`).join(' · ')}</p></section></div>`;
}
function panelConciliaciones() {
  const fin = finDeMes(mes), A = db.libro(), saldo = c => C.mayor(A, c, '', fin).saldo;
  const filas = [];
  for (const c of db.cuentasBancarias()) {
    const K = db.conciliacionDe(c.cuenta_contable, mes);
    filas.push({ nombre: `Banco · ${c.nombre}`, cuenta: c.cuenta_contable, libros: K.saldoLibros, detalle: K.saldoBanco, detalleTxt: 'Extracto del banco ajustado', dif: K.diferencia, ir: `data-ir-banco="${c.cuenta_contable}"`, nota: K.saldoBanco === null ? 'Falta el saldo del extracto' : K.cuadra ? '' : 'Revisa la conciliación del banco', aj: K.bancoAjustado, lib: K.librosAjustado });
  }
  const cxc = db.porCobrarAl(fin).reduce((s, x) => s + x.saldo, 0), cxp = db.porPagarAl(fin).reduce((s, x) => s + x.saldo, 0);
  // la depreciación del mes se asienta al cerrar el mes: se compara hasta hoy si el mes no ha terminado
  const corte = fin < hoy() ? fin : hoy(), act = db.activos().filter(a => a.fecha <= fin && !(a.baja_el && a.baja_el <= fin)), costo = act.reduce((s, a) => s + a.costo, 0), dep = Math.round(act.reduce((s, a) => s + C.valorEnLibros(a, corte).depreciado, 0) * 100) / 100;
  filas.push({ nombre: 'Cuentas por cobrar', cuenta: '1103', libros: saldo('1103'), detalle: cxc, detalleTxt: 'Lo que te deben tus clientes', ir: 'data-ir="#/clientes"' });
  filas.push({ nombre: 'Cuentas por pagar', cuenta: '2101', libros: saldo('2101'), detalle: cxp, detalleTxt: 'Lo que les debes a proveedores', ir: 'data-ir="#/proveedores"' });
  if (db.conteos().length || db.inventarioInicial()) { const ult = db.detalleInventario().filter(x => x.conteo.fecha <= fin).pop(); filas.push({ nombre: 'Inventario', cuenta: '1107', libros: saldo('1107'), detalle: ult ? ult.final : db.inventarioInicial(), detalleTxt: ult ? `Último conteo (${fechaCorta(ult.conteo.fecha)})` : 'Saldos iniciales', ir: 'data-ir="#/gastos"' }); }
  if (db.planillas().length) filas.push({ nombre: 'Prestaciones laborales', cuenta: '2108', libros: saldo('2108'), detalle: Math.round(db.prestacionesAl(fin).reduce((s, x) => s + x.total, 0) * 100) / 100, detalleTxt: 'Lo que se debe a los empleados (décimo, vacaciones, prima)', ir: 'data-ir="#/planilla"' });
  filas.push({ nombre: 'Mobiliario y equipo', cuenta: '1201', libros: saldo('1201'), detalle: costo, detalleTxt: 'Costo de tus activos fijos', ir: 'data-ir-libro="activos"' });
  filas.push({ nombre: 'Depreciación acumulada', cuenta: '1202', libros: -saldo('1202'), detalle: dep, detalleTxt: 'Depreciación de tus activos fijos', ir: 'data-ir-libro="activos"' });
  for (const f of filas) if (f.dif === undefined) f.dif = Math.round((f.detalle - f.libros) * 100) / 100;
  const ok = filas.filter(f => f.dif === 0).length;
  return impreso(`Conciliaciones al ${fechaLarga(fin)}`) + `<section class="caja cu-caja"><h3>Todo tiene que cuadrar ${ok === filas.length ? `<span class="pill pill--pagado">${I.check} Todo cuadra</span>` : `<span class="pill pill--vencido">${filas.length - ok} por revisar</span>`}</h3>
    <p class="tenue">Cada cuenta de los libros contra su detalle, al ${esc(fechaLarga(fin))}. Si algo no cuadra, falta registrar algo o hay algo de más.</p>
    <table class="cu-estado cu-concs"><thead><tr><th>Cuenta</th><th class="num">En los libros</th><th class="num">Según el detalle</th><th class="num">Diferencia</th><th></th></tr></thead><tbody>
    ${filas.map(f => `<tr><td><b>${esc(f.nombre)}</b> <span class="mono tenue">${esc(f.cuenta)}</span><small>${esc(f.detalleTxt)}</small></td><td class="num">${dinero(f.lib ?? f.libros)}</td><td class="num">${f.detalle === null ? '—' : dinero(f.aj ?? f.detalle)}</td>
      <td class="num">${f.dif === null ? `<span class="ambar">${esc(f.nota)}</span>` : f.dif === 0 ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : `<b class="rojo">${dinero(f.dif)}</b>`}</td><td><button type="button" class="enlace-btn" ${f.ir}>Ver</button></td></tr>`).join('')}</tbody></table>
    <p class="nota">Los bancos se comparan ya ajustados (con lo que está en tránsito y lo que falta registrar), como en la conciliación bancaria.</p>${botonImprimir}</section>`;
}

/** Categorías de gasto y a qué cuenta va cada una (las de siempre se pueden mandar a otra cuenta; se agregan propias). */
async function exportarCompras() {
  let XLSX; try { XLSX = await import(SHEETJS); } catch (_) { return aviso('No se pudo preparar el Excel.', true); }
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(db.compras43(mes).map(f => ({ 'Tipo de persona': f.tipo, RUC: f.ruc, DV: f.dv, 'Nombre o razón social': f.nombre, 'N.º de factura': f.factura, Fecha: f.fecha, Concepto: f.concepto, 'Bien o servicio': f.clase, Monto: f.monto, ITBMS: f.itbms, Total: f.total, Falta: f.falta }))), 'Compras');
  XLSX.writeFile(libro, `informe-compras-${mes}.xlsx`);
}

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarCierre(v) {
  $('#cerrar-mes')?.addEventListener('click', () => {
    const P = db.listaDeCierre(mes).filter(x => !x.ok), res = C.resultados(db.libro(), `${mes}-01`, `${mes}-31`), imp = db.itbms430(mes);
    dialogo(`Cerrar ${nombreMes(mes)}`, `<p class="tenue">Revisa las cifras antes de cerrar:</p>
      <dl class="cu-factura"><div><dt>Ingresos (sin ITBMS)</dt><dd>${dinero(res.totalIngresos)}</dd></div><div><dt>Gastos (sin ITBMS)</dt><dd>${dinero(res.totalGastos)}</dd></div><div><dt>${res.utilidad >= 0 ? 'Ganancia' : 'Pérdida'} según los libros</dt><dd>${dinero(Math.abs(res.utilidad))}</dd></div>${imp.aPagar ? `<div><dt>ITBMS por pagar</dt><dd>${dinero(imp.aPagar)}</dd></div>` : ''}</dl>
      ${P.length ? `<p class="cu-cierre-pend">Pendiente en la lista de cierre:</p><ul class="cu-conc__lista">${P.map(x => `<li><span>${esc(x.texto)}</span></li>`).join('')}</ul>` : ''}
      <p>Después de cerrar, nadie puede agregar ni cambiar nada de este mes ni de los anteriores, hasta que se reabra.</p>
      ${P.length ? `<label class="cu-check"><input type="checkbox" name="pendientes"> Cerrar con ${plural(P.length, 'paso pendiente', 'pasos pendientes')}: mi contador ya lo revisó</label>` : ''}`,
    x => { if (P.length && !x.pendientes) return 'Marca la casilla para cerrar con pasos pendientes.'; const r = db.cerrarMes(mes); if (r?.error) return r.error; render(); aviso(`${nombreMes(mes)} cerrado`); }, 'Cerrar el mes');
  });
  if (!v) return;
  $('#nuevo-activo')?.addEventListener('click', dialogoActivo);
  $('#form-isr')?.addEventListener('change', e => { const f = e.currentTarget; if (e.target.name === 'tipo') db.ponerTipoContribuyente(e.target.value); ajustesIsr = { noDeducibles: f.noDeducibles.value, exentos: f.exentos.value }; render(); });
  $('#form-recordatorio')?.addEventListener('change', e => { if (e.target.name === 'repetir') $('[data-mes]', e.currentTarget).hidden = e.target.value !== 'anual'; });
  $('#form-recordatorio')?.addEventListener('submit', e => { e.preventDefault(); const r = db.guardarRecordatorio(Object.fromEntries(new FormData(e.target))); if (r.error) return aviso(r.error, true); render(); aviso('Recordatorio agregado'); });
  $('#excel-compras')?.addEventListener('click', exportarCompras);
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.cerrarAnio) return dialogo(`Cerrar el año ${d.cerrarAnio}`, `<p>Los ingresos y gastos de ${d.cerrarAnio} pasan a «Utilidades retenidas» con un asiento al 31 de diciembre. Diciembre ya no se podrá reabrir hasta que reabras el año.</p>
      ${campo('Impuesto sobre la renta del año (queda por pagar)', `<input name="isr" type="number" step="0.01" min="0" value="${db.isrDelAnio(+d.cerrarAnio, ajustesIsr).isr || ''}" placeholder="0.00">`)}<p class="nota">Viene el estimado de la pantalla: pon el que te confirme tu contador, o 0. Cuando lo pagues, en Banco márcalo como «Pago del impuesto sobre la renta».</p>`, x => { const r = db.cerrarAnio(d.cerrarAnio, { isr: x.isr }); if (r.error) return r.error; render(); aviso(`Año ${d.cerrarAnio} cerrado`); }, 'Cerrar el año');
    if (d.reabrirAnio) return dialogo(`Reabrir ${d.reabrirAnio}`, '<p>Se quitan el asiento de cierre del año y el del impuesto sobre la renta. Avísale a tu contador.</p>', () => { db.reabrirAnio(d.reabrirAnio); render(); aviso('Año reabierto'); }, 'Reabrir');
    if (d.quitarRecordatorio) { const x = db.recordatorios().find(r => r.id === d.quitarRecordatorio); return x && dialogo('Quitar el recordatorio', `<p>Se quita <b>${esc(x.titulo)}</b> del calendario.</p>`, () => { db.quitarRecordatorio(x.id); render(); aviso('Recordatorio quitado'); }, 'Quitar'); }
    if (d.sugerirRecordatorio) { const f = $('#form-recordatorio'); f.titulo.value = d.sugerirRecordatorio; f.repetir.value = d.repetir; $('[data-mes]', f).hidden = d.repetir !== 'anual'; f.dia.focus(); return; }
    if (d.resolver) return RESOLVER[d.resolver]?.[1]();
    if (d.cierreTab) { cierreTab = d.cierreTab; return render(); }
    if (d.irBanco) { fijar.cuentaSel(d.irBanco); fijar.bancoTab('conciliacion'); location.hash = '#/banco'; return; }
    if (d.irLibro) { fijar.libroTab(d.irLibro); location.hash = '#/libros'; return; }
    if (d.ir) { location.hash = d.ir; return; }
    if (d.bajaActivo) { const a = db.activos().find(x => x.id === d.bajaActivo); return a && dialogo(`Dar de baja: ${a.nombre}`, `<p class="tenue">Se vendió, se dañó o ya no se usa. Desde esa fecha deja de depreciarse.</p>${campo('Fecha de baja', `<input name="fecha" type="date" required value="${hoy()}">`)}`, x => { const r = db.darDeBaja(a.id, x.fecha); if (r.error) return r.error; render(); aviso('Activo dado de baja'); }, 'Dar de baja'); }
    if (d.anularActivo) return dialogo('Anular el activo', `<p class="tenue">Se quita de los libros (su compra y su depreciación). Queda en el historial con tu motivo.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300">')}`, x => { const r = db.anularActivo(d.anularActivo, x.motivo); if (r.error) return r.error; render(); aviso('Activo anulado'); }, 'Anular');
    if (d.reabrir) return dialogo(`Reabrir ${nombreMes(d.reabrir)}`, '<p>Se podrá volver a cambiar lo de ese mes. Avísale a tu contador.</p>', () => { const r = db.reabrirMes(d.reabrir); if (r?.error) return r.error; render(); aviso('Mes reabierto'); }, 'Reabrir');
  });
}
