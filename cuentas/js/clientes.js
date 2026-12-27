/* Enlaza Cuentas — clientes y ventas a crédito (cuentas por cobrar). Funciones puras, probadas en
   pruebas/clientes.test.js.
     • porCobrar: las ventas a crédito con saldo, cuándo vencen y si ya vencieron;
     • antiguedad: el informe de antigüedad de saldos (al día, 1–30, 31–60, 61–90 y más de 90 días vencido);
     • resumenClientes: cada cliente con lo que compra, lo que debe, su límite de crédito y sus datos;
     • recordatorio: el texto para recordarle a un cliente lo que debe (por WhatsApp o correo). */
import { normal } from './revision.js?v=969d5a54';
import { agrupar, claveConFicha } from './fijos.js?v=7f1c5667';

const c2 = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };
const masDias = (f, d) => new Date(Date.parse(f + 'T12:00Z') + d * 86400000).toISOString().slice(0, 10);
const entre = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 86400000);
const moverMes = (m, d) => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm - 1 + d, 1)).toISOString().slice(0, 7); };
const fechaTxt = f => new Date(f + 'T12:00Z').toLocaleDateString('es-PA', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const usd = n => '$' + c2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Ventas de mostrador o sin nombre: no son un cliente al que se le pueda cobrar. */
const GENERICOS = /^(mostrador|punto de venta|consumidor final|cliente|clientes|contado|varios|publico general)$/;
export const esClienteReal = v => { const n = normal(v.cliente); return !!(n || v.cliente_ruc) && !GENERICOS.test(n); };
/** La clave con la que se guardan los datos de un cliente: su RUC o su nombre comparable. */
export const claveCliente = v => String(v.cliente_ruc || '').replace(/[^0-9a-z]/gi, '').toUpperCase() || normal(v.cliente);
export const venceSugerido = (fecha, dias) => masDias(fecha, Number.isFinite(+dias) && +dias > 0 ? +dias : 30);

/** Lo cobrado de cada venta (con el ITBMS que retuvo el cliente) y lo que bajaron sus notas de crédito «a crédito». */
export function cobradoPorVenta(cobranzas, notas = []) {
  const M = new Map();
  for (const c of cobranzas) if (!c.anulado_el) M.set(c.venta_id, c2((M.get(c.venta_id) ?? 0) + c.monto + (c.itbms_retenido || 0)));
  for (const n of notas) if (!n.anulado_el && n.tipo === 'venta' && n.forma === 'credito') M.set(n.ref_id, c2((M.get(n.ref_id) ?? 0) + n.monto));
  return M;
}
/** Ventas a crédito que todavía se deben (la que vence primero, arriba). */
export function porCobrar(ventas, cobranzas, hoy, notas = []) {
  const cobrado = cobradoPorVenta(cobranzas, notas), conNota = cobradoPorVenta([], notas);
  return ventas.filter(v => v.forma === 'credito' && !v.anulado_el).map(v => {
    const c = cobrado.get(v.id) ?? 0, saldo = c2(v.monto - c), vence = v.vence || venceSugerido(v.fecha), dias = entre(hoy, vence);
    return { venta: v, cobrado: c, nota: conNota.get(v.id) ?? 0, saldo, vence, dias, estado: dias < 0 ? 'vencida' : dias <= 7 ? 'por_vencer' : 'al_dia' };
  }).filter(x => x.saldo > 0).sort((a, b) => a.vence.localeCompare(b.vence));
}
/** Antigüedad de saldos: cuánto se debe según los días que lleva vencido. */
export function antiguedad(deuda) {
  const T = [['al_dia', 'Al día'], ['d30', '1–30 días'], ['d60', '31–60 días'], ['d90', '61–90 días'], ['mas', 'Más de 90 días']].map(([id, nombre]) => ({ id, nombre, monto: 0, n: 0 }));
  for (const x of deuda) {
    const v = -x.dias, i = v <= 0 ? 0 : v <= 30 ? 1 : v <= 60 ? 2 : v <= 90 ? 3 : 4;
    T[i].monto = c2(T[i].monto + x.saldo); T[i].n++;
  }
  return T;
}
/** Cada cliente (los que tienen nombre) con sus números. detalles = { [clave]: { telefono, correo, dias_credito, limite_credito, nota } }. */
export function resumenClientes(ventas, cobranzas, hoy, detalles = {}, notas = []) {
  const anio = hoy.slice(0, 4), mes = hoy.slice(0, 7), deuda = porCobrar(ventas, cobranzas, hoy, notas);
  const grupos = agrupar(ventas.filter(x => !x.anulado_el && esClienteReal(x)), v => v.cliente_ruc, v => v.cliente);
  const meses = [5, 4, 3, 2, 1, 0].map(k => moverMes(mes, -k));
  return grupos.map(grupo => {
    const ultima = grupo[grupo.length - 1], clave = claveConFicha(detalles, grupo, claveCliente, 'cliente_ruc'), d = detalles[clave] ?? {};
    const suma = l => c2(l.reduce((s, v) => s + v.monto, 0)), debe = deuda.filter(x => grupo.includes(x.venta));
    const porCobrarCli = c2(debe.reduce((s, x) => s + x.saldo, 0)), limite = d.limite_credito ?? null;
    return {
      clave, nombre: d.nombre || ultima.cliente, ruc: d.ruc || [...grupo].reverse().find(v => v.cliente_ruc)?.cliente_ruc || '',
      ventas: grupo.length, delAnio: suma(grupo.filter(v => v.fecha.startsWith(anio))), delMes: suma(grupo.filter(v => v.fecha.startsWith(mes))),
      ultima: { fecha: ultima.fecha, monto: ultima.monto }, porMes: meses.map(m => ({ mes: m, monto: suma(grupo.filter(v => v.fecha.startsWith(m))) })),
      porCobrar: porCobrarCli, vencido: c2(debe.filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0)),
      diasMora: debe.length ? Math.max(0, ...debe.map(x => -x.dias)) : 0,
      limite_credito: limite, sobreLimite: limite !== null && porCobrarCli > limite, credito: grupo.some(v => v.forma === 'credito'),
      dias_credito: d.dias_credito ?? 0, telefono: d.telefono || '', correo: d.correo || '', nota: d.nota || '',
      compras: [...grupo].reverse(), deuda: debe,
    };
  }).sort((a, b) => b.porCobrar - a.porCobrar || b.delAnio - a.delAnio);
}
/** El texto para recordarle a un cliente lo que debe. */
export function recordatorio(cliente, negocio) {
  const l = cliente.deuda.map(x => `• Factura del ${fechaTxt(x.venta.fecha)}: ${usd(x.saldo)} (${x.estado === 'vencida' ? `venció el ${fechaTxt(x.vence)}` : `vence el ${fechaTxt(x.vence)}`})`);
  return `Hola, ${cliente.nombre}. Le saluda ${negocio}. Le recordamos el saldo pendiente:\n${l.join('\n')}\nTotal: ${usd(cliente.porCobrar)}.\nSi ya realizó el pago, por favor envíenos el comprobante. ¡Muchas gracias!`;
}
