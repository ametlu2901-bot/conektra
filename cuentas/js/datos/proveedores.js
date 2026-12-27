// Enlaza Cuentas — datos: parte «proveedores» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { claveFijo, fijosDelMes } from '../fijos.js?v=7f1c5667';
import { porPagar as calcularPorPagar, resumenProveedores } from '../proveedores.js?v=ee5be27c';
import { banco, cuadrarSolos, soltarCuadres, trabaDeCuadre } from './banco.js?v=5d875128';
import { D, centavos, dineroTexto, enSupabase, escribir, guardar, hoyPanama, memo, nid, sb, uuid } from './base.js?v=5d875128';
import { FECHA_HECHA, anotar, diferencia, formaValida, marcarAnulado } from './catalogo.js?v=5d875128';
import { fichaPorNombre, gastos, gastosConApertura, mesCerrado } from './movimientos.js?v=5d875128';
import { notas } from './notas.js?v=5d875128';
// ------------------------------------------------------------------ gastos fijos: las facturas que llegan cada mes
export const fijosOcultos = () => D?.fijosOcultos ?? [];
/** Las facturas fijas esperadas en el mes m (llegó, por llegar o falta). */
export const fijos = m => fijosDelMes(gastos(), m, hoyPanama(), { banco: banco(), ocultos: fijosOcultos() });
/** «Ya no la pago»: deja de esperarse esa factura (se puede volver a mostrar). */
export function ocultarFijo(clave, proveedor = '') {
  if (!clave || fijosOcultos().includes(clave)) return;
  anotar('gastos_fijos_ocultos', clave, 'crear', null, { proveedor });
  D.fijosOcultos = [...fijosOcultos(), clave]; D.nombresOcultos = { ...(D.nombresOcultos ?? {}), [clave]: proveedor }; guardar();
  enSupabase(escribir('gastos_fijos_ocultos').insert({ negocio_id: nid(), clave, proveedor }));
}
export function mostrarFijo(clave) {
  D.fijosOcultos = fijosOcultos().filter(c => c !== clave); anotar('gastos_fijos_ocultos', clave, 'borrar', { proveedor: nombreOculto(clave) }, null); guardar();
  enSupabase(escribir('gastos_fijos_ocultos').delete().eq('negocio_id', nid()).eq('clave', clave));
}
export const nombreOculto = clave => D?.nombresOcultos?.[clave] || clave;

// ------------------------------------------------------------------ proveedores y compras a crédito (cuentas por pagar)
export const pagos = () => (D?.pagos ?? []).filter(p => !p.anulado_el);
export const pagosDe = gid => pagos().filter(p => p.gasto_id === gid);
/** Las facturas a crédito que todavía se deben (vencidas primero). */
export const porPagar = () => memo('porPagar', () => calcularPorPagar(gastosConApertura(), pagos(), hoyPanama(), notas()));
/** Lo que se debía a una fecha: solo las facturas, pagos y notas hasta ese día. */
export const porPagarAl = f => calcularPorPagar(gastosConApertura().filter(g => g.fecha <= f), pagos().filter(p => p.fecha <= f), f, notas().filter(n => n.fecha <= f));
/** Los datos guardados de un proveedor (teléfono, días de crédito…), por su RUC o su nombre. */
export const detalleProveedor = g => D?.proveedores?.[claveFijo(g)] ?? fichaPorNombre(D?.proveedores, g?.proveedor);
/** Cada proveedor con lo que se le compra, lo que se le debe y sus datos. */
export const proveedores = () => memo('proveedores', () => resumenProveedores(gastosConApertura(), pagos(), hoyPanama(), D?.proveedores ?? {}, notas()));
export function guardarProveedor(clave, datos) {
  if (!clave) return { error: 'Proveedor sin nombre.' };
  const antes = D.proveedores?.[clave] ?? {};
  const x = { nombre: String(datos.nombre ?? '').trim().slice(0, 120), ruc: String(datos.ruc ?? '').trim().slice(0, 40), telefono: String(datos.telefono ?? '').trim().slice(0, 40),
    correo: String(datos.correo ?? '').trim().slice(0, 120), dias_credito: Math.max(0, Math.min(365, Math.round(+datos.dias_credito || 0))), nota: String(datos.nota ?? '').trim().slice(0, 500) };
  D.proveedores = { ...(D.proveedores ?? {}), [clave]: x };
  const dif = diferencia(antes, x); if (dif) anotar('proveedores', clave, Object.keys(antes).length ? 'cambiar' : 'crear', dif.antes, { ...dif.despues, nombre: x.nombre });
  enSupabase(escribir('proveedores').upsert({ negocio_id: nid(), clave, ...x, actualizado: new Date().toISOString() }));
  guardar(); return { ok: true };
}
/** Cuánto ITBMS de una compra a crédito falta por retener: el de la factura, menos sus notas de crédito y lo ya retenido. */
export function itbmsPorRetenerCompra(gid) {
  const g = gastosConApertura().find(x => x.id === gid);
  const usado = [...pagosDe(gid).map(p => p.itbms_retenido), ...notas().filter(n => n.tipo === 'compra' && n.ref_id === gid).map(n => n.itbms)];
  return Math.max(0, centavos((g?.itbms || 0) - usado.reduce((s, x) => s + (x || 0), 0)));
}
/** Pagar (o abonar a) una factura a crédito. Si salió del banco, se cuadra solo con el movimiento. */
export function registrarPago({ gasto_id, fecha, monto, forma = 'transferencia', nota = '', sinCuadrar = false, itbms_retenido = 0 }) {
  const g = gastosConApertura().find(x => x.id === gasto_id);
  if (!g || g.forma !== 'credito') return { error: 'Esa factura no es a crédito.' };
  const deuda = porPagar().find(x => x.gasto.id === gasto_id);
  monto = Math.abs(centavos(monto));
  if (!deuda) return { error: 'Esa factura ya está pagada.' };
  const ret = Math.abs(centavos(itbms_retenido || 0));
  if (!(monto > 0)) return { error: 'Escribe cuánto pagaste.' };
  if (monto + ret > deuda.saldo + 0.004) return { error: `Es más de lo que falta por pagar (${dineroTexto(deuda.saldo)}).` };
  const porRetener = itbmsPorRetenerCompra(gasto_id);
  if (ret > porRetener + 0.004) return { error: porRetener < (g.itbms || 0) ? `De esta factura solo queda ${dineroTexto(porRetener)} de ITBMS por retener.` : 'La retención no puede pasar el ITBMS de la factura.' };
  if (fecha === undefined || fecha === null || fecha === '') fecha = hoyPanama();
  if (!FECHA_HECHA.test(fecha)) return { error: 'Pon una fecha válida.' };
  if (fecha < g.fecha) return { error: `El pago no puede ser antes de la factura (${g.fecha}).` };
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const p = { id: uuid(), gasto_id, fecha, monto, itbms_retenido: ret, forma: formaValida(forma), nota: String(nota ?? '').trim().slice(0, 300) };
  (D.pagos ??= []).push(p);
  enSupabase(escribir('pagos_proveedor').insert({ ...p, negocio_id: nid() }));
  anotar('pagos_proveedor', p.id, 'crear', null, { ...p, proveedor: g.proveedor });
  if (!sinCuadrar) cuadrarSolos();
  guardar(); return { pago: p, saldo: centavos(deuda.saldo - monto - ret) };
}
export function anularPago(pid, motivo) {
  const traba = trabaDeCuadre(pid); if (traba) return { error: traba };
  const r = marcarAnulado(D?.pagos ?? [], 'pagos_proveedor', pid, motivo); if (r.error) return r;
  soltarCuadres(pid);
  guardar(); return r;
}
