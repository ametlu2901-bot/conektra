/* Enlaza Cuentas — la base de los impuestos del mes en Panamá. Funciones puras, probadas en pruebas/impuestos.test.js.
     • itbmsDelMes: lo que va en la declaración de ITBMS (formulario 430): ventas gravadas y exentas, débito fiscal,
       compras y crédito fiscal, el saldo a favor que viene del mes anterior y lo que queda por pagar o a favor;
     • informeCompras: las filas del informe de compras (formulario 43): tipo de persona, RUC, DV, nombre, factura,
       fecha, si es bien o servicio, monto e ITBMS.
   Es la base para el contador: él revisa y presenta en la DGI. */

import { TASAS_PANAMA, isrAnual } from './planilla.js?v=23f845ea';
const c2 = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };
const suma = (l, f) => c2(l.reduce((s, x) => s + f(x), 0));
// lo que no es compra de bienes o servicios a un proveedor
const NO_SON_COMPRAS = ['Planilla', 'Impuestos'];
const SERVICIOS = ['Alquiler', 'Servicios (luz, agua, internet)', 'Publicidad', 'Comisiones y bancos', 'Transporte y combustible', 'Mantenimiento'];

/** La tasa de ITBMS de una venta o compra: la guardada, o la que sale de sus montos (7, 10, 15 o 0). */
export function tasaDe(x) {
  if ([0, 7, 10, 15].includes(x.tasa_itbms)) return x.itbms > 0 || x.tasa_itbms === 0 ? x.tasa_itbms : 0;
  if (!(x.itbms > 0) || !(x.monto > x.itbms)) return 0;
  const t = x.itbms / (x.monto - x.itbms) * 100;
  return [7, 10, 15].reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a, 7);
}

/**
 * Declaración de ITBMS de un mes. ventas y gastos: los del mes (sin anulados). saldoAnterior: el crédito a favor que
 * quedó del mes anterior. extra = { notasVenta, notasCompra, retenciones }: las notas de crédito del mes (bajan el
 * débito o el crédito), el ITBMS que te retuvieron tus clientes (cuenta como pago) y el que descontaron el banco o las
 * plataformas al liquidar (banco). El crédito fiscal de compras cuenta solo
 * facturas con RUC del proveedor (las demás se listan aparte). La base de las ventas se separa por tasa.
 */
export function itbmsDelMes(ventas, gastos, saldoAnterior = 0, { notasVenta = [], notasCompra = [], retenciones = 0, banco = 0 } = {}) {
  const porTasa = [7, 10, 15].map(t => { const l = ventas.filter(v => v.itbms > 0 && tasaDe(v) === t); return { tasa: t, base: suma(l, v => v.monto - v.itbms), itbms: suma(l, v => v.itbms) }; }).filter(x => x.base || x.itbms);
  const exentas = ventas.filter(v => !(v.itbms > 0));
  const conRuc = gastos.filter(g => g.itbms > 0 && String(g.proveedor_ruc || '').trim()), sinRuc = gastos.filter(g => g.itbms > 0 && !String(g.proveedor_ruc || '').trim());
  const devVentas = suma(notasVenta, n => n.itbms || 0), devCompras = suma(notasCompra, n => n.itbms || 0);
  const debito = c2(suma(porTasa, x => x.itbms) - devVentas), credito = c2(suma(conRuc, g => g.itbms) - devCompras + banco), anterior = c2(Math.max(0, saldoAnterior)), ret = c2(Math.max(0, retenciones));
  const neto = c2(debito - credito - anterior - ret);
  return {
    porTasa, ventasGravadas: suma(porTasa, x => x.base), ventasExentas: suma(exentas, v => v.monto), devolucionesVentas: devVentas, debito,
    comprasGravadas: suma(conRuc, g => g.monto - g.itbms), devolucionesCompras: devCompras, creditoBanco: c2(banco), credito, creditoSinRuc: suma(sinRuc, g => g.itbms), facturasSinRuc: sinRuc,
    saldoAnterior: anterior, retenciones: ret, aPagar: Math.max(0, neto), saldoSiguiente: Math.max(0, -neto),
  };
}

/** «155612345-2-2016 DV 12» → { ruc: '155612345-2-2016', dv: '12' }. */
export function partirRuc(texto) {
  const t = String(texto ?? '').trim(), m = /^(.*?)\s*(?:D\.?\s*V\.?|DV)\s*[:\-]?\s*(\d{1,2})\s*$/i.exec(t);
  return m ? { ruc: m[1].trim(), dv: m[2] } : { ruc: t, dv: '' };
}
/** Persona natural (cédula: 8-123-456, PE-…, E-…) o jurídica (RUC de sociedad). */
export const tipoPersona = ruc => /^(\d{1,2}|PE|E|N|AV|PI)-\d{1,4}-\d{1,6}$/i.test(String(ruc).trim()) ? 'N' : 'J';

/** Filas del informe de compras del mes (sin planilla ni impuestos); las notas de crédito de compras, en negativo. */
export function informeCompras(gastos, notas = []) {
  const deNotas = notas.map(n => ({ ...n.factura, fecha: n.fecha, numero_factura: n.numero || '', concepto: `Nota de crédito${n.motivo ? `: ${n.motivo}` : ''}`, monto: -n.monto, itbms: -(n.itbms || 0) }));
  return [...gastos, ...deNotas].filter(g => !NO_SON_COMPRAS.includes(g.categoria)).sort((a, b) => a.fecha.localeCompare(b.fecha)).map(g => {
    const { ruc, dv } = partirRuc(g.proveedor_ruc);
    return { tipo: ruc ? tipoPersona(ruc) : '', ruc, dv, nombre: g.proveedor || g.concepto, factura: g.numero_factura || '', fecha: g.fecha, concepto: g.concepto || g.categoria,
      clase: SERVICIOS.includes(g.categoria) ? 'Servicio' : 'Bien', monto: c2(g.monto - (g.itbms || 0)), itbms: c2(g.itbms || 0), total: c2(g.monto), falta: !ruc ? 'Sin RUC' : !g.numero_factura ? 'Sin número de factura' : '' };
  });
}

/**
 * Base del impuesto sobre la renta (estimado del año): utilidad contable + gastos no deducibles − ingresos exentos =
 * renta gravable. Persona jurídica: 25 %. Persona natural: tabla anual (0 hasta 11 000; 15 % de 11 000 a 50 000;
 * 5 850 + 25 % sobre 50 000). Es una base para conversar con el contador (no incluye el cálculo alterno ni créditos).
 */
export function impuestoRenta({ utilidad = 0, noDeducibles = 0, exentos = 0, tipo = 'juridica', tramos = TASAS_PANAMA.isrTramos }) {
  const renta = c2(Math.max(0, utilidad + Math.max(0, +noDeducibles || 0) - Math.max(0, +exentos || 0)));
  // persona natural: la misma tabla por tramos que la planilla (la que el contador puede ajustar); jurídica: 25 %
  const isr = tipo === 'natural' ? isrAnual(renta, tramos) : c2(renta * 0.25);
  return { renta, isr, tasaEfectiva: renta ? Math.round(isr / renta * 10000) / 100 : 0 };
}

/**
 * Lo que viene en el calendario (próximos «dias» días desde hoy): la declaración de ITBMS (el 15 de cada mes) y los
 * recordatorios propios [{ titulo, dia, mes, repetir, nota }]. Devuelve [{ fecha, titulo, nota, dias, tipo }].
 */
export function calendario(hoy, recordatorios = [], dias = 60) {
  const fin = new Date(Date.parse(hoy + 'T12:00Z') + dias * 86400000).toISOString().slice(0, 10), out = [];
  const enRango = f => f >= hoy && f <= fin;
  const diasDe = f => Math.round((Date.parse(f + 'T12:00Z') - Date.parse(hoy + 'T12:00Z')) / 86400000);
  const ultimo = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  for (let k = 0; k <= Math.ceil(dias / 28) + 1; k++) {
    const d = new Date(Date.UTC(+hoy.slice(0, 4), +hoy.slice(5, 7) - 1 + k, 1)), a = d.getUTCFullYear(), m = d.getUTCMonth() + 1, mm = String(m).padStart(2, '0');
    const f15 = `${a}-${mm}-15`, mesDeclara = new Date(Date.UTC(a, m - 2, 1)).toLocaleDateString('es-PA', { month: 'long', timeZone: 'UTC' });
    if (enRango(f15)) out.push({ fecha: f15, titulo: `Declaración y pago del ITBMS de ${mesDeclara} (formulario 430)`, nota: '', tipo: 'itbms' });
    for (const r of recordatorios.filter(x => x.activo !== false)) {
      if (r.repetir === 'anual' && r.mes !== m) continue;
      const f = `${a}-${mm}-${String(Math.min(r.dia, ultimo(a, m))).padStart(2, '0')}`;
      if (enRango(f)) out.push({ fecha: f, titulo: r.titulo, nota: r.nota || '', tipo: 'propio', id: r.id });
    }
  }
  return out.map(x => ({ ...x, dias: diasDe(x.fecha) })).sort((a, b) => a.fecha.localeCompare(b.fecha));
}
