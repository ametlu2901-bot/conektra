// Enlaza Cuentas — datos: parte «clientes» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { porCobrar as calcularPorCobrar, resumenClientes } from '../clientes.js?v=6d054b7e';
import { cuadrarSolos, soltarCuadres, trabaDeCuadre } from './banco.js?v=fe0471e6';
import { D, centavos, cliente, dineroTexto, enSupabase, escribir, guardar, hoyPanama, memo, nid, sb, uuid } from './base.js?v=fe0471e6';
import { FECHA_HECHA, anotar, diferencia, formaValida, marcarAnulado } from './catalogo.js?v=fe0471e6';
import { mesCerrado, ventasConApertura } from './movimientos.js?v=fe0471e6';
import { notas } from './notas.js?v=fe0471e6';
// ------------------------------------------------------------------ clientes y ventas a crédito (cuentas por cobrar)
export const cobranzas = () => (D?.cobranzas ?? []).filter(c => !c.anulado_el);
export const cobranzasDe = vid => cobranzas().filter(c => c.venta_id === vid);
/** Las ventas a crédito que todavía se deben (vencidas primero). */
export const porCobrar = () => memo('porCobrar', () => calcularPorCobrar(ventasConApertura(), cobranzas(), hoyPanama(), notas()));
/** Cada cliente con lo que compra, lo que debe, su límite y sus datos. */
export const clientes = () => memo('clientes', () => resumenClientes(ventasConApertura(), cobranzas(), hoyPanama(), D?.clientes ?? {}, notas()));
/** Lo que se debía a una fecha: solo las ventas, cobros y notas hasta ese día. */
export const porCobrarAl = f => calcularPorCobrar(ventasConApertura().filter(v => v.fecha <= f), cobranzas().filter(c => c.fecha <= f), f, notas().filter(n => n.fecha <= f));
export function guardarCliente(clave, datos) {
  if (!clave) return { error: 'Cliente sin nombre.' };
  const antes = D.clientes?.[clave] ?? {};
  const lim = datos.limite_credito === '' || datos.limite_credito === undefined || datos.limite_credito === null ? null : Math.max(0, centavos(+datos.limite_credito));
  const x = { nombre: String(datos.nombre ?? '').trim().slice(0, 120), ruc: String(datos.ruc ?? '').trim().slice(0, 40), telefono: String(datos.telefono ?? '').trim().slice(0, 40),
    correo: String(datos.correo ?? '').trim().slice(0, 120), dias_credito: Math.max(0, Math.min(365, Math.round(+datos.dias_credito || 0))), limite_credito: Number.isFinite(lim) ? lim : null, nota: String(datos.nota ?? '').trim().slice(0, 500) };
  D.clientes = { ...(D.clientes ?? {}), [clave]: x };
  const dif = diferencia(antes, x); if (dif) anotar('clientes', clave, Object.keys(antes).length ? 'cambiar' : 'crear', dif.antes, { ...dif.despues, nombre: x.nombre });
  enSupabase(escribir('clientes').upsert({ negocio_id: nid(), clave, ...x, actualizado: new Date().toISOString() }));
  guardar(); return { ok: true };
}
/** Cuánto ITBMS de una venta a crédito falta por retener: el de la factura, menos sus notas de crédito y lo ya retenido. */
export function itbmsPorRetener(vid) {
  const v = ventasConApertura().find(x => x.id === vid);
  const usado = [...cobranzasDe(vid).map(c => c.itbms_retenido), ...notas().filter(n => n.tipo === 'venta' && n.ref_id === vid).map(n => n.itbms)];
  return Math.max(0, centavos((v?.itbms || 0) - usado.reduce((s, x) => s + (x || 0), 0)));
}
/** Cobrar (o recibir un abono de) una venta a crédito. Si entró al banco, se cuadra solo con el movimiento. */
export function registrarCobro({ venta_id, fecha, monto, forma = 'transferencia', nota = '', sinCuadrar = false, itbms_retenido = 0 }) {
  const v = ventasConApertura().find(x => x.id === venta_id);
  if (!v || v.forma !== 'credito') return { error: 'Esa venta no es a crédito.' };
  const deuda = porCobrar().find(x => x.venta.id === venta_id);
  monto = Math.abs(centavos(monto));
  if (!deuda) return { error: 'Esa venta ya está cobrada.' };
  const ret = Math.abs(centavos(itbms_retenido || 0));
  if (!(monto > 0)) return { error: 'Escribe cuánto te pagaron.' };
  if (monto + ret > deuda.saldo + 0.004) return { error: `Es más de lo que falta por cobrar (${dineroTexto(deuda.saldo)}).` };
  const porRetener = itbmsPorRetener(venta_id);
  if (ret > porRetener + 0.004) return { error: porRetener < (v.itbms || 0) ? `De esta venta solo queda ${dineroTexto(porRetener)} de ITBMS por retener.` : 'La retención no puede pasar el ITBMS de la venta.' };
  if (fecha === undefined || fecha === null || fecha === '') fecha = hoyPanama();
  if (!FECHA_HECHA.test(fecha)) return { error: 'Pon una fecha válida.' };
  if (fecha < v.fecha) return { error: `El cobro no puede ser antes de la venta (${v.fecha}).` };
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const c = { id: uuid(), venta_id, fecha, monto, itbms_retenido: ret, forma: formaValida(forma), nota: String(nota ?? '').trim().slice(0, 300) };
  (D.cobranzas ??= []).push(c);
  enSupabase(escribir('cobranzas').insert({ ...c, negocio_id: nid() }));
  anotar('cobranzas', c.id, 'crear', null, { ...c, cliente: v.cliente });
  if (!sinCuadrar) cuadrarSolos();
  guardar(); return { cobranza: c, saldo: centavos(deuda.saldo - monto - ret) };
}
export function anularCobro(cid, motivo) {
  const traba = trabaDeCuadre(cid); if (traba) return { error: traba };
  const r = marcarAnulado(D?.cobranzas ?? [], 'cobranzas', cid, motivo); if (r.error) return r;
  soltarCuadres(cid);
  guardar(); return r;
}
