/* Enlaza Cuentas — proveedores y compras a crédito (cuentas por pagar). Funciones puras, probadas en
   pruebas/proveedores.test.js.
     • porPagar: las facturas a crédito con saldo, cuánto falta, cuándo vencen y si ya vencieron;
     • resumenProveedores: cada proveedor con lo que se le compra (este año, este mes, promedio), su última compra,
       lo que se le debe y sus datos (teléfono, días de crédito…);
     • venceSugerido: la fecha de vencimiento según los días de crédito del proveedor. */
import { porProveedor, claveConFicha, claveFijo } from './fijos.js?v=7f1c5667';

const c2 = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };
const masDias = (f, d) => new Date(Date.parse(f + 'T12:00Z') + d * 86400000).toISOString().slice(0, 10);
const entre = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 86400000);
const moverMes = (m, d) => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm - 1 + d, 1)).toISOString().slice(0, 7); };

/** Vencimiento de una compra a crédito: la fecha de la factura más los días de crédito (30 si no se sabe). */
export const venceSugerido = (fecha, dias) => masDias(fecha, Number.isFinite(+dias) && +dias > 0 ? +dias : 30);

/** Lo pagado de cada factura (sin pagos anulados). */
export function pagadoPorFactura(pagos, notas = []) {
  const M = new Map();
  for (const p of pagos) if (!p.anulado_el) M.set(p.gasto_id, c2((M.get(p.gasto_id) ?? 0) + p.monto + (p.itbms_retenido || 0)));
  for (const n of notas) if (!n.anulado_el && n.tipo === 'compra' && n.forma === 'credito') M.set(n.ref_id, c2((M.get(n.ref_id) ?? 0) + n.monto));
  return M;
}

/**
 * Facturas a crédito que todavía se deben, de la que vence primero a la última.
 * estado: 'vencida' | 'por_vencer' (en 7 días o menos) | 'al_dia'. dias: días que faltan (negativo si ya venció).
 */
export function porPagar(gastos, pagos, hoy, notas = []) {
  const pagado = pagadoPorFactura(pagos, notas), conNota = pagadoPorFactura([], notas);
  return gastos.filter(g => g.forma === 'credito' && !g.anulado_el).map(g => {
    const p = pagado.get(g.id) ?? 0, saldo = c2(g.monto - p), vence = g.vence || venceSugerido(g.fecha), dias = entre(hoy, vence);
    return { gasto: g, pagado: p, nota: conNota.get(g.id) ?? 0, saldo, vence, dias, estado: dias < 0 ? 'vencida' : dias <= 7 ? 'por_vencer' : 'al_dia' };
  }).filter(x => x.saldo > 0).sort((a, b) => a.vence.localeCompare(b.vence));
}

/**
 * Cada proveedor con sus números. detalles = { [clave]: { telefono, correo, dias_credito, nota, nombre, ruc } }.
 * Ordenado por lo comprado este año (el que más, primero).
 */
export function resumenProveedores(gastos, pagos, hoy, detalles = {}, notas = []) {
  const anio = hoy.slice(0, 4), mes = hoy.slice(0, 7), deuda = porPagar(gastos, pagos, hoy, notas);
  const meses = [5, 4, 3, 2, 1, 0].map(k => moverMes(mes, -k));
  return porProveedor(gastos.filter(g => !g.anulado_el)).map(grupo => {
    const ultima = grupo[grupo.length - 1], clave = claveConFicha(detalles, grupo, claveFijo, 'proveedor_ruc'), d = detalles[clave] ?? {};
    const suma = l => c2(l.reduce((s, g) => s + g.monto, 0));
    const debe = deuda.filter(x => grupo.includes(x.gasto));
    const conRuc = [...grupo].reverse().find(g => g.proveedor_ruc);
    return {
      clave, nombre: d.nombre || ultima.proveedor || ultima.proveedor_ruc, ruc: d.ruc || conRuc?.proveedor_ruc || '',
      categoria: ultima.categoria, facturas: grupo.length, delAnio: suma(grupo.filter(g => g.fecha.startsWith(anio))), delMes: suma(grupo.filter(g => g.fecha.startsWith(mes))),
      promedio: c2(suma(grupo) / grupo.length), ultima: { fecha: ultima.fecha, monto: ultima.monto },
      porMes: meses.map(m => ({ mes: m, monto: suma(grupo.filter(g => g.fecha.startsWith(m))) })),
      porPagar: c2(debe.reduce((s, x) => s + x.saldo, 0)), vencido: c2(debe.filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0)),
      credito: grupo.some(g => g.forma === 'credito'), dias_credito: d.dias_credito ?? 0, telefono: d.telefono || '', correo: d.correo || '', nota: d.nota || '',
      compras: [...grupo].reverse(), deuda: debe,
    };
  }).sort((a, b) => b.delAnio - a.delAnio || b.ultima.fecha.localeCompare(a.ultima.fecha));
}
