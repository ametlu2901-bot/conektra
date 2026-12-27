// Libros: diario, mayor, asientos y recurrentes.
import * as db from '../datos.js?v=8eb147a1';
import * as C from '../contabilidad.js?v=72c12986';
import { I } from '../iconos.js?v=0392ac11';
import { libroEnlaza } from '../excel.js?v=862ae90a';
import { dentro, tablaCategorias } from './ajustes.js?v=fa9c98e4';
import { panelActivos } from './cierre.js?v=fa9c98e4';
import { alCambiarDeNegocio, $, $$, V, anular, aviso, cabecera, campo, cuentaMayor, dialogo, dinero, esc, fechaCorta, fijar, hoyMes, libroTab, mes, moverMes, nombreMes, opciones, plural, render, filtroAutomatico, panelFiltros } from './comun.js?v=5ea5fc89';
import { hoy } from './movimientos.js?v=fa9c98e4';

let periodoTipo = 'mes';
alCambiarDeNegocio(() => { periodoTipo = 'mes'; });
// ------------------------------------------------------------------ contabilidad (vista del contador)
// Como en los libros de papel: asientos numerados, saldo anterior en el mayor, saldos deudores y acreedores,
// periodos (mes, trimestre o acumulado del año), catálogo de cuentas, e imprimir o guardar en PDF con encabezado.
export const finDeMes = m => { const f = new Date(m + '-01T00:00'); f.setMonth(f.getMonth() + 1); f.setDate(0); return `${m}-${String(f.getDate()).padStart(2, '0')}`; };
const ORIGEN_ASIENTO = { itbms: ['pill--info', 'ITBMS'], isr: ['pill--info', 'Renta'], inventario: ['pill--neutro', 'Inventario'], planilla: ['pill--info', 'Planilla'], recurrente: ['pill--neutro', 'Se repite'], cierre: ['pill--info', 'Cierre del año'], nota: ['pill--aviso', 'Nota de crédito'], activo: ['pill--neutro', 'Activo fijo'], depreciacion: ['pill--neutro', 'Depreciación'], cobranza: ['pill--pagado', 'Cobro'], banco: ['pill--neutro', 'Banco'], pago: ['pill--info', 'Pago'], venta: ['pill--pagado', 'Venta'], cobro: ['pill--info', 'Cobro'], gasto: ['pill--aviso', 'Gasto'], manual: ['pill--neutro', 'Ajuste'] };
const montoCelda = n => n ? dinero(n) : '';
const saldoCon = n => n ? `${dinero(Math.abs(n))} ${n > 0 ? 'D' : 'A'}` : '';
export const fechaLarga = f => new Date(f + 'T00:00').toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric' });
const PERIODOS = [['mes', 'Mes'], ['trimestre', 'Trimestre'], ['anio', 'Acumulado del año']];
export const elPeriodo = (m = mes, tipo = periodoTipo) => {
  const p = C.periodo(m, tipo);
  const texto = tipo === 'mes' ? nombreMes(m) : tipo === 'trimestre' ? `${Math.floor((+m.slice(5) - 1) / 3) + 1}.º trimestre de ${m.slice(0, 4)}` : `Del 1 de enero al ${fechaLarga(p.hasta)}`;
  return { ...p, texto, corto: tipo === 'mes' ? nombreMes(m).split(' ')[0] : tipo === 'trimestre' ? `T${Math.floor((+m.slice(5) - 1) / 3) + 1} ${m.slice(0, 4)}` : m.slice(0, 4) };
};
export const anteriorPeriodo = () => elPeriodo(moverMes(mes, periodoTipo === 'mes' ? -1 : periodoTipo === 'trimestre' ? -3 : -12));
export const selectorPeriodo = () => `<div class="seg cu-periodo" role="group" aria-label="Periodo">${PERIODOS.map(([id, t]) => `<button type="button" data-periodo="${id}" aria-pressed="${periodoTipo === id}">${t}</button>`).join('')}</div>`;
/** Encabezado que solo sale al imprimir: negocio, informe, periodo y fecha. */
export const impreso = titulo => `<div class="cu-impreso"><b>${esc(db.negocio().nombre)}</b><span>${esc(titulo)}</span><small>${esc(elPeriodo().texto)} · Cifras en balboas (B/.) · Impreso el ${esc(fechaLarga(hoy()))}</small></div>`;
export const botonImprimir = `<button type="button" class="btn btn--suave" data-imprimir>${I.factura} Imprimir o PDF</button>`;

V.libros = () => {
  const A = db.libro(), P = elPeriodo(), { desde, hasta } = P;
  const tabs = [['diario', 'Libro diario'], ['mayor', 'Mayor'], ['comprobacion', 'Balance de comprobación'], ['catalogo', 'Catálogo de cuentas'], ['activos', 'Activos fijos'], ['historial', 'Historial de cambios']].map(([id, t]) => `<button type="button" role="tab" data-libro="${id}" aria-selected="${libroTab === id}">${t}</button>`).join('');
  const titulo = { diario: 'Libro diario', mayor: 'Libro mayor', comprobacion: 'Balance de comprobación', catalogo: 'Catálogo de cuentas', activos: 'Activos fijos', historial: 'Historial de cambios' }[libroTab];
  let cuerpo = '';
  if (libroTab === 'historial') cuerpo = dentro(V.historial());
  else if (libroTab === 'activos') cuerpo = panelActivos(hasta);
  else if (libroTab === 'diario') {
    const del = A.filter(a => a.fecha >= desde && a.fecha <= hasta);
    const td = c2 => C.cuenta(c2).nombre, debe = a => a.lineas.reduce((y, l) => y + l.debe, 0);
    const F = filtroAutomatico('diario.tipo', 'Tipo', del, a => [a.origen, ORIGEN_ASIENTO[a.origen][1]], debe, 'Más tipos', 'hoja');
    const vistos = del.filter(F.pasa);
    const filas = vistos.map(a => { const [cl, t] = ORIGEN_ASIENTO[a.origen];
      const borrar = a.origen === 'manual' && !db.mesCerrado(a.fecha) ? `<button type="button" class="icono-btn" data-anular-asiento="${esc(a.ref)}" aria-label="Anular el asiento ${a.numero}" title="Anular">${I.basura}</button>` : '';
      return `<tbody class="cu-diario__asiento"><tr class="cu-diario__cab"><td class="mono">${a.numero}</td><td class="tenue">${fechaCorta(a.fecha)}</td><td colspan="2"><b>${esc(a.descripcion)}</b> <span class="pill ${cl}">${t}</span></td><td></td><td class="acciones">${borrar}</td></tr>
        ${a.lineas.map(l => `<tr><td></td><td></td><td class="mono">${esc(l.cuenta)}</td><td class="${l.haber ? 'cu-haber' : ''}">${esc(td(l.cuenta))}</td><td class="num">${montoCelda(l.debe)}</td><td class="num">${montoCelda(l.haber)}</td></tr>`).join('')}</tbody>`; }).join('');
    const sd = vistos.reduce((x, a) => x + debe(a), 0), sh = vistos.reduce((x, a) => x + a.lineas.reduce((y, l) => y + l.haber, 0), 0);
    const RC = db.recurrentes(), activas = RC.filter(r => !r.hasta);
    cuerpo = `<div class="cu-acc">${db.mesCerrado(mes) ? '' : `<button type="button" class="btn btn--tinta" id="nuevo-asiento">${I.mas} Asiento de ajuste</button>`}<button type="button" class="btn btn--suave" id="ver-recurrentes">${I.reloj} Asientos que se repiten${activas.length ? ` (${activas.length})` : ''}</button>${db.apertura() || db.mesCerrado(mes) ? '' : `<button type="button" class="btn btn--suave" data-guia-accion="apertura">${I.calculadora || I.mas} Saldos iniciales</button>`}<span class="tenue">Los asientos de ventas, cobros y gastos se hacen solos. Los de ajuste (provisiones, préstamos, aportes) los escribe el contador.</span></div>${panelFiltros([F], 'diario.', `Viendo <b>${vistos.length} de ${del.length}</b> asientos`)}
      <div class="caja caja--tabla"><table class="tabla cu-tabla cu-diario"><thead><tr><th>N.º</th><th>Fecha</th><th>Cuenta</th><th>Descripción</th><th class="num">Debe</th><th class="num">Haber</th></tr></thead>
      ${filas || '<tbody><tr><td colspan="6" class="vacio">No hay asientos en este periodo.</td></tr></tbody>'}
      ${del.length ? `<tfoot><tr><td colspan="4">${F.elegido ? `Solo ${esc(F.elegido.nombre)} · ${plural(vistos.length, 'asiento', 'asientos')} de ${del.length}` : `Sumas iguales · ${plural(del.length, 'asiento', 'asientos')}`}</td><td class="num"><b>${dinero(sd)}</b></td><td class="num"><b>${dinero(sh)}</b></td></tr></tfoot>` : ''}</table></div>`;
  } else if (libroTab === 'mayor') {
    const M = C.mayor(A, cuentaMayor, desde, hasta);
    const usadas = [...new Set([...A.flatMap(a => a.lineas.map(l => l.cuenta)), cuentaMayor])].sort();
    cuerpo = `<div class="cu-acc"><label class="cu-cuenta">Cuenta <select id="cuenta-mayor">${usadas.map(c => `<option value="${c}"${c === cuentaMayor ? ' selected' : ''}>${c} · ${esc(C.cuenta(c).nombre)}</option>`).join('')}</select></label><span class="tenue">Naturaleza ${M.naturaleza}: el saldo ${M.naturaleza === 'deudora' ? 'sube con el debe' : 'sube con el haber'}.</span></div>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Fecha</th><th>N.º</th><th>Detalle</th><th class="num">Debe</th><th class="num">Haber</th><th class="num">Saldo</th></tr></thead><tbody>
        <tr class="cu-saldo-ant"><td class="tenue">${fechaCorta(desde)}</td><td></td><td><b>Saldo anterior</b></td><td></td><td></td><td class="num"><b>${dinero(M.inicial)}</b></td></tr>
        ${M.filas.map(f => `<tr><td class="tenue">${fechaCorta(f.fecha)}</td><td class="mono">${f.numero ?? ''}</td><td>${esc(f.descripcion)}</td><td class="num">${montoCelda(f.debe)}</td><td class="num">${montoCelda(f.haber)}</td><td class="num">${dinero(f.saldo)}</td></tr>`).join('') || '<tr><td colspan="6" class="vacio">Sin movimientos en este periodo.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="3">Movimientos del periodo y saldo final</td><td class="num">${dinero(M.debe)}</td><td class="num">${dinero(M.haber)}</td><td class="num"><b>${dinero(M.saldo)}</b></td></tr></tfoot></table></div>`;
  } else if (libroTab === 'comprobacion') {
    const B = C.comprobacion(A, desde, hasta);
    cuerpo = `<p class="tenue cu-ayuda-tabla">Cómo venía cada cuenta, lo movido en el periodo y con cuánto queda. «D» es saldo deudor y «A», acreedor. Toca una para ver su mayor.</p><div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Cuenta</th><th>Nombre</th><th class="num">Saldo anterior</th><th class="num">Debe</th><th class="num">Haber</th><th class="num">Saldo deudor</th><th class="num">Saldo acreedor</th></tr></thead><tbody>${B.filas.map(f => `<tr class="cu-fila-link" data-ver-mayor="${f.codigo}" tabindex="0"><td class="mono">${f.codigo}</td><td>${esc(f.nombre)}</td><td class="num tenue">${saldoCon(f.saldoAnterior)}</td><td class="num">${dinero(f.debe)}</td><td class="num">${dinero(f.haber)}</td><td class="num">${montoCelda(f.deudor)}</td><td class="num">${montoCelda(f.acreedor)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="2">Sumas iguales ${B.cuadra ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : '<span class="pill pill--vencido">No cuadra</span>'}</td><td></td><td class="num"><b>${dinero(B.debe)}</b></td><td class="num"><b>${dinero(B.haber)}</b></td><td class="num"><b>${dinero(B.deudor)}</b></td><td class="num"><b>${dinero(B.acreedor)}</b></td></tr></tfoot></table></div>`;
  } else {
    const S = C.saldos(A, '', hasta), TIPO = { activo: 'Activo', pasivo: 'Pasivo', patrimonio: 'Patrimonio', ingreso: 'Ingreso', gasto: 'Gasto' };
    const CAT = db.catalogo(), base = new Set(C.CATALOGO_BASE.map(([c]) => c));
    const extra = [...S.keys()].filter(c => !CAT.some(([k]) => k === c));
    const filas = [...CAT.map(([c]) => c), ...extra].map(c => { const k = C.cuenta(c), s = S.get(c), deud = k.tipo === 'activo' || k.tipo === 'gasto';
      return `<tr class="cu-fila-link" data-ver-mayor="${c}" tabindex="0"><td class="mono">${c}</td><td>${esc(k.nombre)}${base.has(c) ? '' : ' <span class="pill pill--info">Propia</span>'}</td><td>${TIPO[k.tipo]}</td><td class="tenue">${deud ? 'Deudora' : 'Acreedora'}</td><td class="num">${s ? dinero(deud ? s.saldo : -s.saldo) : '<span class="tenue">—</span>'}</td></tr>`; }).join('');
    cuerpo = `<p class="tenue cu-ayuda-tabla">El catálogo de una PYME en Panamá, más las cuentas propias del negocio. Toca una para ver su mayor.</p>
      ${tablaCategorias()}
      <form id="form-cuenta" class="cu-form-regla cu-form-cuenta">${campo('Código', '<input name="codigo" required maxlength="7" placeholder="Ej.: 5111" pattern="[1-5][0-9]{3}(-[0-9]{2})?">')}${campo('Nombre', '<input name="nombre" required maxlength="80" placeholder="Ej.: Uniformes">')}
        ${campo('Tipo', '<select name="tipo"><option value="">Según el código</option><option value="activo">Activo</option><option value="pasivo">Pasivo</option><option value="patrimonio">Patrimonio</option><option value="ingreso">Ingreso</option><option value="gasto">Gasto</option></select>')}<button class="btn btn--tinta">${I.mas} Agregar cuenta</button></form><div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Código</th><th>Cuenta</th><th>Tipo</th><th>Naturaleza</th><th class="num">Saldo al ${fechaCorta(hasta)}</th></tr></thead><tbody>${filas}</tbody></table></div>`;
  }
  return cabecera('Libros', 'Partida doble: cada venta, cobro y gasto ya está asentado. Revisa, ajusta, imprime y exporta.', `${botonImprimir}<button type="button" class="btn btn--suave" id="exportar-libros">${I.hoja} Excel de los libros</button>`)
    + impreso(titulo) + `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${tabs}</div>${['catalogo', 'historial', 'activos'].includes(libroTab) ? '' : selectorPeriodo()}</div>${cuerpo}`;
};
function dialogoRecurrentes() {
  const L = db.recurrentes();
  const filas = L.map(r => `<li><span><b>${esc(r.descripcion)}</b><small>${r.lineas.map(l => `${l.cuenta} ${l.debe ? `debe ${dinero(l.debe)}` : `haber ${dinero(l.haber)}`}`).join(' · ')} · el día ${r.dia} · desde ${esc(nombreMes(r.desde))}${r.hasta ? ` · detenida (último: ${esc(nombreMes(r.hasta))})` : ''}</small></span>${r.hasta ? '<span class="pill pill--neutro">Detenida</span>' : `<button type="button" class="btn btn--mini btn--suave" data-detener="${esc(r.id)}">Detener</button>`}</li>`).join('');
  const d = document.createElement('dialog'); d.className = 'dialogo dialogo--medio cu-guia';
  d.innerHTML = `<header><h3>Asientos que se repiten</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="dialogo__campos"><p class="tenue">Provisiones y amortizaciones que el contador asienta cada mes: se generan solas el día elegido y se ven en el libro diario.</p>${filas ? `<ul class="cu-solos">${filas}</ul>` : '<p class="tenue">Todavía no hay plantillas.</p>'}</div>
    <footer><button type="button" class="btn btn--tinta" data-nueva-plantilla>${I.mas} Nueva plantilla</button></footer>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cerrar !== undefined) d.close();
    if (b.dataset.nuevaPlantilla !== undefined) { d.close(); dialogoAsiento(true); }
    if (b.dataset.detener) { const r = db.detenerRecurrente(b.dataset.detener); d.close(); render(); aviso(r.error || 'Plantilla detenida', !!r.error); } });
}

/** Asiento de ajuste: líneas con cuenta, debe y haber; se puede guardar solo si cuadra. */
function dialogoAsiento(recurrente = false) {
  const primerAbierto = (() => { const c = db.cierres().slice().sort().pop(); if (!c) return hoyMes(); const [a, m] = c.split('-').map(Number); const x = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 7); return x > hoyMes() ? x : hoyMes(); })();
  const opciones = db.catalogo().map(([c, n]) => `<option value="${c}">${c} · ${esc(n)}</option>`).join('');
  const linea = () => `<div class="cu-linea"><select name="cuenta" aria-label="Cuenta">${opciones}</select><input name="debe" type="number" step="0.01" min="0" placeholder="Debe" aria-label="Debe"><input name="haber" type="number" step="0.01" min="0" placeholder="Haber" aria-label="Haber"><button type="button" class="icono-btn" data-quitar-linea aria-label="Quitar línea">${I.cerrar}</button></div>`;
  const d = dialogo(recurrente ? 'Asiento que se repite cada mes' : 'Asiento de ajuste', `${recurrente ? `<div class="cu-dos">${campo('Desde el mes', `<input name="desde" type="month" required value="${primerAbierto}" min="${primerAbierto}">`)}${campo('Día del mes', '<input name="dia" type="number" min="1" max="28" value="28" required>')}</div><p class="nota">Se asienta solo cada mes en ese día, hasta que lo detengas. Ej.: provisión del décimo tercer mes, de vacaciones, amortización de un seguro pagado por adelantado.</p>` : campo('Fecha', `<input name="fecha" type="date" required value="${esc(mes === hoyMes() ? hoy() : finDeMes(mes))}">`)}${campo('Descripción', '<input name="descripcion" maxlength="200" required placeholder="Ej.: Depreciación de diciembre">')}
    <div class="cu-lineas-ed" id="lineas">${linea()}${linea()}</div><button type="button" class="btn btn--mini btn--suave" id="mas-linea">${I.mas} Otra línea</button><p class="cu-sumas" id="sumas"></p>`, () => {
    const lineas = $$('.cu-linea', d).map(f => ({ cuenta: $('[name=cuenta]', f).value, debe: +$('[name=debe]', f).value || 0, haber: +$('[name=haber]', f).value || 0 }));
    const v = C.asientoValido(lineas); if (!v.ok) return v.error;
    if (recurrente) { const r = db.guardarRecurrente({ descripcion: $('[name=descripcion]', d).value, lineas, dia: $('[name=dia]', d).value, desde: $('[name=desde]', d).value }); if (r.error) return r.error; render(); return aviso('Plantilla guardada: se asienta sola cada mes'); }
    const r = db.agregarAsiento({ fecha: $('[name=fecha]', d).value, descripcion: $('[name=descripcion]', d).value, lineas });
    if (r.error) return r.error;
    fijar.mes(r.asiento.fecha.slice(0, 7)); render(); aviso('Asiento guardado');
  }, recurrente ? 'Guardar plantilla' : 'Guardar asiento');
  d.classList.add('dialogo--medio');
  const sumas = () => { const L = $$('.cu-linea', d).map(f => ({ debe: +$('[name=debe]', f).value || 0, haber: +$('[name=haber]', f).value || 0 })); const v = C.asientoValido(L.map(x => ({ ...x, cuenta: '0' }))); $('#sumas', d).innerHTML = `Debe <b>${dinero(v.debe)}</b> · Haber <b>${dinero(v.haber)}</b> ${v.ok ? '<span class="pill pill--pagado">Cuadra</span>' : ''}`; };
  d.addEventListener('input', sumas); sumas();
  $('#mas-linea', d).addEventListener('click', () => { $('#lineas', d).insertAdjacentHTML('beforeend', linea()); });
  d.addEventListener('click', e => { const b = e.target.closest('[data-quitar-linea]'); if (b && $$('.cu-linea', d).length > 2) { b.closest('.cu-linea').remove(); sumas(); } });
}
async function exportarLibros() {
  const A = db.libro(), { desde, hasta, texto } = elPeriodo(), libro = libroEnlaza({ negocio: db.negocio().nombre || '', periodo: texto });
  const hoja = (filas, nombre, op) => libro.hoja(nombre, filas, op);
  hoja(A.filter(a => a.fecha >= desde && a.fecha <= hasta).flatMap(a => a.lineas.map(l => ({ 'N.º': a.numero, Fecha: a.fecha, Asiento: a.descripcion, Origen: a.origen, Cuenta: l.cuenta, Nombre: C.cuenta(l.cuenta).nombre, Debe: l.debe, Haber: l.haber }))), 'Diario');
  hoja(C.comprobacion(A, desde, hasta).filas.map(f => ({ Cuenta: f.codigo, Nombre: f.nombre, 'Saldo anterior (deudor +, acreedor −)': f.saldoAnterior, Debe: f.debe, Haber: f.haber, 'Saldo deudor': f.deudor, 'Saldo acreedor': f.acreedor })), 'Comprobación');
  const R = C.resultados(A, desde, hasta);
  hoja([...R.ingresos.map(x => ({ Grupo: 'Ingresos', Cuenta: x.codigo, Nombre: x.nombre, Monto: x.monto })), ...R.gastos.map(x => ({ Grupo: 'Gastos', Cuenta: x.codigo, Nombre: x.nombre, Monto: x.monto })), { Grupo: 'Resultado', Nombre: R.utilidad >= 0 ? 'Utilidad' : 'Pérdida', Monto: R.utilidad }], 'Resultados', { total: false });
  const enPeriodo = x => x.fecha >= desde && x.fecha <= hasta, todos = db.gastosConApertura();
  const compras = [...db.gastos().filter(enPeriodo).map(g => ({ Fecha: g.fecha, Proveedor: g.proveedor, RUC: g.proveedor_ruc || '', Concepto: g.concepto, ITBMS: g.itbms, Total: g.monto })),
    ...db.notas().filter(n => n.tipo === 'compra' && enPeriodo(n)).map(n => { const g = todos.find(x => x.id === n.ref_id) ?? {}; return { Fecha: n.fecha, Proveedor: g.proveedor || '', RUC: g.proveedor_ruc || '', Concepto: `Nota de crédito${n.numero ? ` ${n.numero}` : ''}`, ITBMS: -(n.itbms || 0), Total: -n.monto }; })];
  hoja(compras.sort((a, b) => a.Fecha.localeCompare(b.Fecha)), 'Compras (RUC)');
  libro.descargar(`enlaza-cuentas-libros-${periodoTipo === 'mes' ? mes : periodoTipo === 'trimestre' ? elPeriodo().corto.replace(' ', '-') : mes.slice(0, 4) + '-acumulado'}.xlsx`);
  aviso(`Excel listo: ${texto}`);
}


/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarLibros(v) {
  $('#exportar-libros')?.addEventListener('click', exportarLibros);
  $('#nuevo-asiento')?.addEventListener('click', () => dialogoAsiento());
  $('#cuenta-mayor')?.addEventListener('change', e => { fijar.cuentaMayor(e.target.value); render(); });
  if (!v) return;
  $('#ver-recurrentes')?.addEventListener('click', dialogoRecurrentes);
  $('#form-cuenta')?.addEventListener('submit', e => { e.preventDefault(); const r = db.guardarCuentaContable(Object.fromEntries(new FormData(e.target))); if (r.error) return aviso(r.error, true); render(); aviso(`Cuenta agregada: ${r.cuenta.codigo} · ${r.cuenta.nombre}`); });
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.libro) { fijar.libroTab(d.libro); return render(); }
    if (d.periodo) { periodoTipo = d.periodo; return render(); }
    if (d.imprimir !== undefined) return window.print();
    if (d.anularAsiento) return anular('asiento', d.anularAsiento);
  });
}
