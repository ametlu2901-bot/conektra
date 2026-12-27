// Estados financieros: resultados, situación, comparativo y flujo.
import * as C from '../contabilidad.js?v=4d2ad3a8';
import * as db from '../datos.js?v=bfba0f7a';
import { I } from '../iconos.js?v=08f49dad';
import { libroEnlaza } from '../excel.js?v=862ae90a';
import { alCambiarDeNegocio, $, V, aviso, cabecera, dinero, esc, mes, nombreMes, render } from './comun.js?v=5960f2b7';
import { anteriorPeriodo, botonImprimir, elPeriodo, fechaLarga, impreso, selectorPeriodo } from './libros.js?v=d0652e94';

let estadosTab = 'resultados';
let vistaEstados = '';   // 'ejecutiva' | 'contable'; vacío = según quién mira
alCambiarDeNegocio(() => { estadosTab = 'resultados'; vistaEstados = ''; });
/** Lo mismo que los estados contables, dicho en sencillo. */
function panelEjecutivo(R, Ra, B, P, Pa) {
  const fila = (t, v, clase = '') => `<div class="cu-ej__fila ${clase}"><span>${t}</span><b class="${v < 0 ? 'rojo' : ''}">${dinero(v)}</b></div>`;
  const lista = l => { const L = l.filter(x => x.monto), queda = L.slice(6).reduce((s, x) => s + x.monto, 0);
    return `<ul class="cu-ej__det">${L.slice(0, 6).map(x => `<li><span>${esc(x.nombre)}</span><b>${dinero(x.monto)}</b></li>`).join('')}${queda ? `<li><span>Lo demás</span><b>${dinero(queda)}</b></li>` : ''}</ul>`; };
  const otros = R.gastos.filter(x => x.codigo !== '5101').sort((a, b) => b.monto - a.monto), arriba = otros.slice(0, 5), resto = otros.slice(5).reduce((s, x) => s + x.monto, 0);
  const totalOtros = R.totalGastos - R.costoVentas, dif = R.utilidad - Ra.utilidad;
  return `<div class="cu-fila"><section class="caja cu-caja cu-ej"><h3>¿Cómo te fue? <span class="tenue">· ${esc(P.texto)}</span></h3>
      ${fila('Vendiste', R.totalIngresos)}${fila('Te costó lo que vendiste', R.costoVentas ? -R.costoVentas : 0)}${fila('Ganancia antes de los gastos', R.utilidadBruta, 'cu-ej__sub')}
      ${fila('Gastos para funcionar', totalOtros ? -totalOtros : 0)}<ul class="cu-ej__det">${arriba.map(x => `<li><span>${esc(x.nombre)}</span><b>${dinero(x.monto)}</b></li>`).join('')}${resto ? `<li><span>Lo demás</span><b>${dinero(resto)}</b></li>` : ''}</ul>
      ${fila(R.utilidad >= 0 ? 'Ganaste' : 'Perdiste', R.utilidad, 'cu-ej__total')}
      <p class="nota">${Ra.totalIngresos || Ra.totalGastos ? `Son ${dinero(Math.abs(dif))} ${dif >= 0 ? 'más' : 'menos'} de resultado que en ${esc(Pa.corto)}.` : 'No hay un periodo anterior con qué comparar.'} Las cifras van sin ITBMS.</p></section>
    <section class="caja cu-caja cu-ej"><h3>¿Cómo estás? <span class="tenue">· al ${esc(fechaLarga(P.hasta))}</span></h3>
      ${fila('Lo que tienes', B.totalActivos)}${lista(B.activos)}
      ${fila('Lo que debes', B.totalPasivos)}${lista(B.pasivos)}
      ${fila('Lo que de verdad es tuyo', B.totalPatrimonio, 'cu-ej__total')}
      <p class="nota">${B.cuadra ? 'Los libros cuadran: lo que tienes es igual a lo que debes más lo tuyo.' : '<b class="rojo">Los libros no cuadran: avísale a tu contador.</b>'}</p></section></div>`;
}
function panelComparativo(A) {
  const K = C.comparativo(A, +mes.slice(0, 4));
  let ver = K.meses.map((_, i) => i).filter(i => K.totalIngresos[i] || K.totalGastos[i] || K.utilidad[i]);
  if (!ver.length) ver = [+mes.slice(5, 7) - 1];
  const de = l => ver.map(i => l[i]), cab = de(K.meses).map(m => `<th class="num">${esc(nombreMes(m).slice(0, 3))}</th>`).join('');
  const fila = x => `<tr><td><span class="mono tenue">${x.codigo}</span> ${esc(x.nombre)}</td>${de(x.montos).map(v => `<td class="num">${v ? dinero(v) : '<span class="tenue">—</span>'}</td>`).join('')}<td class="num"><b>${dinero(x.total)}</b></td></tr>`;
  const tot = (t, l, cls = 'cu-estado__total') => `<tr class="${cls}"><td>${t}</td>${de(l).map(v => `<td class="num ${v < 0 ? 'rojo' : ''}">${dinero(v)}</td>`).join('')}<td class="num"><b>${dinero(l.reduce((s, v) => s + v, 0))}</b></td></tr>`;
  return `<div class="caja caja--tabla cu-comp"><table class="tabla cu-tabla"><thead><tr><th>Cuenta</th>${cab}<th class="num">Total</th></tr></thead><tbody>
    <tr class="cu-estado__grupo"><td colspan="${ver.length + 2}"><span>Ingresos</span></td></tr>${K.ingresos.map(fila).join('')}${tot('Total ingresos', K.totalIngresos)}
    <tr class="cu-estado__grupo"><td colspan="${ver.length + 2}"><span>Gastos</span></td></tr>${K.gastos.map(fila).join('')}${tot('Total gastos', K.totalGastos)}
    ${tot('Utilidad (pérdida)', K.utilidad, 'cu-estado__final')}</tbody></table></div>`;
}
function panelFlujo(A, P) {
  const F = C.flujoEfectivo(A, P.desde, P.hasta);
  const grupo = (t, l, tot) => `<tr class="cu-estado__grupo"><td>${t}</td><td></td></tr>${l.map(x => `<tr><td>${esc(x.nombre)}</td><td class="num ${x.monto < 0 ? 'rojo' : ''}">${dinero(x.monto)}</td></tr>`).join('') || '<tr><td class="tenue">Sin movimientos</td><td></td></tr>'}<tr class="cu-estado__total"><td>Total</td><td class="num">${dinero(tot)}</td></tr>`;
  return `<section class="caja cu-caja cu-flujo"><h3>Estado de flujo de efectivo · ${esc(P.texto)}</h3><table class="cu-estado"><tbody>
      ${grupo('Actividades de operación', F.operacion, F.totalOperacion)}${grupo('Actividades de inversión', F.inversion, F.totalInversion)}${grupo('Actividades de financiamiento', F.financiamiento, F.totalFinanciamiento)}
      <tr class="cu-estado__final"><td>Aumento (o disminución) del efectivo</td><td class="num ${F.neto < 0 ? 'rojo' : ''}">${dinero(F.neto)}</td></tr>
      <tr><td>Efectivo al inicio (caja y bancos)</td><td class="num">${dinero(F.inicial)}</td></tr><tr class="cu-estado__total"><td>Efectivo al final ${F.cuadra ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : ''}</td><td class="num">${dinero(F.final)}</td></tr></tbody></table>
    <p class="nota">Método directo: lo que de verdad entró y salió de caja y bancos. La utilidad y el efectivo no son lo mismo: aquí ves por qué.</p></section>`;
}
V.estados = () => {
  const A = db.libro(), P = elPeriodo(), Pa = anteriorPeriodo();
  const tabsE = `<div class="seg cu-tabs" role="tablist">${[['resultados', 'Resultados y balance'], ['flujo', 'Flujo de efectivo'], ['comparativo', 'Por mes']].map(([id, t]) => `<button type="button" role="tab" data-estados-tab="${id}" aria-selected="${estadosTab === id}">${t}</button>`).join('')}</div>`;
  if (estadosTab === 'comparativo') return cabecera('Estados financieros', 'El estado de resultados de cada mes del año, lado a lado.', `${botonImprimir}<button type="button" class="btn btn--suave" id="excel-comparativo">${I.hoja} Excel</button>`) + impreso(`Estado de resultados por mes · ${mes.slice(0, 4)}`) + `<div class="cu-barra-libros">${tabsE}</div>` + panelComparativo(A);
  if (estadosTab === 'flujo') return cabecera('Estados financieros', 'Salen solos de los asientos. Elige el periodo.', botonImprimir) + impreso('Estado de flujo de efectivo') + `<div class="cu-barra-libros">${tabsE}${selectorPeriodo()}</div>` + panelFlujo(A, P);
  const R = C.resultados(A, P.desde, P.hasta), Ra = C.resultados(A, Pa.desde, Pa.hasta), B = C.balance(A, P.hasta);
  const previo = (lista, codigo) => lista.find(x => x.codigo === codigo)?.monto ?? 0;
  const cambio = (a, b) => !b ? '' : `<small class="${a >= b ? 'verde' : 'rojo'}">${a >= b ? '▲' : '▼'} ${Math.abs(Math.round((a - b) / Math.abs(b) * 100))} %</small>`;
  const pct = (x, t) => t ? `${Math.round(x / t * 100)} %` : '';
  const filaR = (x, lista, total) => `<tr><td><span class="mono tenue">${x.codigo}</span> ${esc(x.nombre)}</td><td class="num">${dinero(x.monto)}</td><td class="num tenue cu-pct">${pct(x.monto, total)}</td><td class="num tenue">${dinero(previo(lista, x.codigo))}</td></tr>`;
  const resultados = `<section class="caja cu-caja"><h3>Estado de resultados · ${esc(P.texto)}</h3><table class="cu-estado"><thead><tr><th></th><th class="num">${esc(P.corto)}</th><th class="num tenue cu-pct">% ventas</th><th class="num tenue">${esc(Pa.corto)}</th></tr></thead><tbody>
      <tr class="cu-estado__grupo"><td>Ingresos</td><td></td><td></td><td></td></tr>${R.ingresos.map(x => filaR(x, Ra.ingresos, R.totalIngresos)).join('')}<tr class="cu-estado__total"><td>Total ingresos ${cambio(R.totalIngresos, Ra.totalIngresos)}</td><td class="num">${dinero(R.totalIngresos)}</td><td class="num tenue cu-pct">${R.totalIngresos ? '100 %' : ''}</td><td class="num tenue">${dinero(Ra.totalIngresos)}</td></tr>
      <tr class="cu-estado__grupo"><td>Gastos</td><td></td><td></td><td></td></tr>${R.gastos.map(x => filaR(x, Ra.gastos, R.totalIngresos)).join('')}<tr class="cu-estado__total"><td>Total gastos ${cambio(R.totalGastos, Ra.totalGastos)}</td><td class="num">${dinero(R.totalGastos)}</td><td class="num tenue cu-pct">${pct(R.totalGastos, R.totalIngresos)}</td><td class="num tenue">${dinero(Ra.totalGastos)}</td></tr>
      <tr class="cu-estado__final"><td>${R.utilidad >= 0 ? 'Utilidad' : 'Pérdida'} del periodo</td><td class="num ${R.utilidad < 0 ? 'rojo' : ''}">${dinero(R.utilidad)}</td><td class="num tenue cu-pct">${pct(R.utilidad, R.totalIngresos)}</td><td class="num tenue">${dinero(Ra.utilidad)}</td></tr></tbody></table></section>`;
  const filaB = x => `<tr><td><span class="mono tenue">${x.codigo}</span> ${esc(x.nombre)}</td><td class="num">${dinero(x.monto)}</td></tr>`;
  const balance = `<section class="caja cu-caja"><h3>Balance general al ${esc(fechaLarga(P.hasta))}</h3><table class="cu-estado"><tbody>
      <tr class="cu-estado__grupo"><td>Activos</td><td></td></tr>${B.activos.map(filaB).join('')}<tr class="cu-estado__total"><td>Total activos</td><td class="num">${dinero(B.totalActivos)}</td></tr>
      <tr class="cu-estado__grupo"><td>Pasivos</td><td></td></tr>${B.pasivos.map(filaB).join('')}<tr class="cu-estado__total"><td>Total pasivos</td><td class="num">${dinero(B.totalPasivos)}</td></tr>
      <tr class="cu-estado__grupo"><td>Patrimonio</td><td></td></tr>${B.patrimonio.map(filaB).join('')}<tr><td>Resultado acumulado</td><td class="num">${dinero(B.resultado)}</td></tr><tr class="cu-estado__total"><td>Total patrimonio</td><td class="num">${dinero(B.totalPatrimonio)}</td></tr>
      <tr class="cu-estado__final"><td>Pasivos + patrimonio ${B.cuadra ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : '<span class="pill pill--vencido">No cuadra</span>'}</td><td class="num">${dinero(B.totalPasivos + B.totalPatrimonio)}</td></tr></tbody></table></section>`;
  const vista = vistaEstados || (db.rol() === 'contador' ? 'contable' : 'ejecutiva');
  const vistas = `<div class="seg cu-tabs" role="group" aria-label="Cómo ver los estados">${[['ejecutiva', 'Vista ejecutiva'], ['contable', 'Vista contable']].map(([id, t]) => `<button type="button" data-estados-vista="${id}" aria-pressed="${vista === id}" aria-selected="${vista === id}">${t}</button>`).join('')}</div>`;
  if (vista === 'ejecutiva') return cabecera('Estados financieros', 'Salen solos de los asientos. Elige el periodo.', botonImprimir) + impreso('Resumen financiero')
    + `<div class="cu-barra-libros">${tabsE}${selectorPeriodo()}</div><div class="cu-vistas-est">${vistas}</div>` + panelEjecutivo(R, Ra, B, P, Pa);
  return cabecera('Estados financieros', 'Salen solos de los asientos. Elige el periodo; se comparan con el periodo anterior.', botonImprimir) + impreso('Estados financieros')
    + `<div class="cu-barra-libros">${tabsE}${selectorPeriodo()}</div><div class="cu-vistas-est">${vistas}</div><div class="cu-fila">${resultados}${balance}</div>${R.costoVentas && R.totalIngresos ? `<p class="cu-margen">Costo de ventas ${dinero(R.costoVentas)} · utilidad bruta <b>${dinero(R.utilidadBruta)}</b> · margen bruto <b>${R.margenBruto} %</b></p>` : ''}<p class="nota">Las ventas y compras de contado se registran cuando entra o sale el dinero; las de crédito, al facturar (cuentas por cobrar y por pagar). Tu contador puede ajustar con asientos en Libros.</p>`;
};

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarEstados(v) {
  if (!v) return;
  $('#excel-comparativo')?.addEventListener('click', async () => {
    const K = C.comparativo(db.libro(), +mes.slice(0, 4)), filas = [...K.ingresos.map(x => ['Ingreso', x]), ...K.gastos.map(x => ['Gasto', x])].map(([g, x]) => ({ Grupo: g, Cuenta: x.codigo, Nombre: x.nombre, ...Object.fromEntries(K.meses.map((m, k) => [m, x.montos[k]])), Total: x.total }));
    filas.push({ Grupo: 'Resultado', Nombre: 'Utilidad (pérdida)', ...Object.fromEntries(K.meses.map((m, k) => [m, K.utilidad[k]])), Total: K.utilidad.reduce((s, v) => s + v, 0) });
    libroEnlaza({ negocio: db.negocio().nombre || '', periodo: mes.slice(0, 4) }).hoja('Resultados por mes', filas, { total: false }).descargar(`enlaza-cuentas-resultados-${mes.slice(0, 4)}.xlsx`); aviso('Excel listo'); });
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.estadosTab) { estadosTab = d.estadosTab; return render(); }
    if (d.estadosVista) { vistaEstados = d.estadosVista; return render(); }
  });
}
