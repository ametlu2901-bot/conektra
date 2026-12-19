// Estados financieros: resultados, situación, comparativo y flujo.
import * as C from '../contabilidad.js?v=dc2f2383';
import * as db from '../datos.js?v=60cad612';
import { I } from '../iconos.js?v=9978ac99';
import { libroEnlaza } from '../excel.js?v=862ae90a';
import { $, V, aviso, cabecera, dinero, esc, mes, nombreMes, render } from './comun.js?v=1594cfc6';
import { anteriorPeriodo, botonImprimir, elPeriodo, fechaLarga, impreso, selectorPeriodo } from './libros.js?v=42239c3e';

let estadosTab = 'resultados';
function panelComparativo(A) {
  const K = C.comparativo(A, +mes.slice(0, 4)), cab = K.meses.map(m => `<th class="num">${esc(nombreMes(m).slice(0, 3))}</th>`).join('');
  const fila = x => `<tr><td><span class="mono tenue">${x.codigo}</span> ${esc(x.nombre)}</td>${x.montos.map(v => `<td class="num">${v ? dinero(v) : '<span class="tenue">—</span>'}</td>`).join('')}<td class="num"><b>${dinero(x.total)}</b></td></tr>`;
  const tot = (t, l, cls = 'cu-estado__total') => `<tr class="${cls}"><td>${t}</td>${l.map(v => `<td class="num ${v < 0 ? 'rojo' : ''}">${dinero(v)}</td>`).join('')}<td class="num"><b>${dinero(l.reduce((s, v) => s + v, 0))}</b></td></tr>`;
  return `<div class="caja caja--tabla cu-comp"><table class="tabla cu-tabla"><thead><tr><th>Cuenta</th>${cab}<th class="num">Total</th></tr></thead><tbody>
    <tr class="cu-estado__grupo"><td colspan="14">Ingresos</td></tr>${K.ingresos.map(fila).join('')}${tot('Total ingresos', K.totalIngresos)}
    <tr class="cu-estado__grupo"><td colspan="14">Gastos</td></tr>${K.gastos.map(fila).join('')}${tot('Total gastos', K.totalGastos)}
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
  return cabecera('Estados financieros', 'Salen solos de los asientos. Elige el periodo; se comparan con el periodo anterior.', botonImprimir) + impreso('Estados financieros')
    + `<div class="cu-barra-libros">${tabsE}${selectorPeriodo()}</div><div class="cu-fila">${resultados}${balance}</div>${R.costoVentas && R.totalIngresos ? `<p class="cu-margen">Costo de ventas ${dinero(R.costoVentas)} · utilidad bruta <b>${dinero(R.utilidadBruta)}</b> · margen bruto <b>${R.margenBruto} %</b></p>` : ''}<p class="nota">Las ventas y compras de contado se registran cuando entra o sale el dinero; las de crédito, al facturar (cuentas por cobrar y por pagar). Tu contador puede ajustar con asientos en Libros.</p>`;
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
  });
}
