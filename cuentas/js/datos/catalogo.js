// Enlaza Cuentas — datos: parte «catalogo» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { D, enSupabase, escribir, modo, nid, sb, uuid } from './base.js?v=68f3be75';
import { mesCerrado } from './movimientos.js?v=68f3be75';
// ------------------------------------------------------------------ catálogos
export const FORMAS = [['transferencia', 'Transferencia'], ['tarjeta', 'Tarjeta'], ['yappy', 'Yappy'], ['efectivo', 'Efectivo'], ['otro', 'Otro']];
export const CATEGORIAS = ['Compras e insumos', 'Alquiler', 'Planilla', 'Servicios (luz, agua, internet)', 'Transporte y combustible', 'Publicidad', 'Comisiones y bancos', 'Impuestos', 'Mantenimiento', 'Otros'];
export const SISTEMAS = [['invu', 'Invu POS'], ['loyverse', 'Loyverse'], ['square', 'Square'], ['shopify', 'Shopify'], ['woocommerce', 'WooCommerce'], ['otro', 'Otro sistema']];
export const ITBMS = 0.07;
// un año mal tecleado (1900, 2031) manda el registro a un mes que nadie ve y puede trabar los cierres
const FORMATO = /^\d{4}-\d{2}-\d{2}$/, MINIMA = '2000-01-01';
const enDias = n => new Date(Date.now() - 5 * 3600000 + n * 86400000).toISOString().slice(0, 10);
/** Una fecha con un año posible (un vencimiento puede quedar lejos). */
export const FECHA = { test: f => FORMATO.test(f ?? '') && f >= MINIMA && f <= enDias(3660) };
/** La fecha de algo que ya pasó o pasa pronto: una venta, un gasto, un pago… */
export const FECHA_HECHA = { test: f => FORMATO.test(f ?? '') && f >= MINIMA && f <= enDias(31) };
/** Algo que viene de muchos años: cuándo entró un empleado o cuándo se compró un equipo. */
export const FECHA_ANTIGUA = { test: f => FORMATO.test(f ?? '') && f >= '1950-01-01' && f <= enDias(31) };
/** Qué decirle a la persona cuando la fecha está escrita pero el año no puede ser. */
export const fechaRara = f => FORMATO.test(f ?? '') && !FECHA_HECHA.test(f) ? 'Revisa el año de la fecha.' : '';
export const formaValida = f => FORMAS.some(([x]) => x === f) ? f : 'otro';
/** Para ventas: además, «a crédito» (el cliente paga después; queda en Por cobrar hasta su vencimiento). */
export const FORMAS_VENTA = [...FORMAS.slice(0, 4), ['credito', 'A crédito (te paga después)'], ['otro', 'Otro']];
/** Para gastos: además, «a crédito» (se paga después; queda en Por pagar hasta su vencimiento). */
export const FORMAS_GASTO = [...FORMAS.slice(0, 4), ['credito', 'A crédito (pagar después)'], ['otro', 'Otro']];
export const formaGasto = f => f === 'credito' ? 'credito' : formaValida(f);

// ------------------------------------------------------------------ bitácora
// En la cuenta real la escribe la base (migración 006: nadie la cambia ni la borra). En la demostración, aquí.
export const QUIEN_DEMO = 'tu@negocio.com';
export function anotar(tabla, registro, accion, antes = null, despues = null, correo = QUIEN_DEMO) {
  if (modo !== 'demo' || !D) return;
  (D.historial ??= []).unshift({ id: uuid(), tabla, registro, accion, antes, despues, correo, cuando: new Date().toISOString() });
  if (D.historial.length > 400) D.historial.length = 400;
}
/** Solo los campos que cambiaron: { antes, despues }, o null si no cambió nada. */
export function diferencia(a, b) {
  const antes = {}, despues = {};
  for (const k of Object.keys({ ...a, ...b })) if (JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k])) { antes[k] = a?.[k] ?? null; despues[k] = b?.[k] ?? null; }
  return Object.keys(antes).length ? { antes, despues } : null;
}
let historialReal = null, historialDe = '';   // de qué negocio es: nunca se muestra en otro
/** Los últimos cambios (quién, qué, cuándo y cómo estaba antes). */
export const historial = () => modo === 'real' ? (historialDe === D?.negocio?.id ? historialReal ?? [] : []) : D?.historial ?? [];
export async function cargarHistorial() {
  if (modo !== 'real') return true;
  const n = nid();
  const { data, error } = await sb.from('cuadre_historial').select('*').eq('negocio_id', n).order('cuando', { ascending: false }).limit(300);
  historialDe = n;
  if (error) { historialReal = []; return false; }
  historialReal = data ?? []; return true;
}
/** Lo anulado (no se borra: queda con su motivo). */
export const anulados = () => [...(D?.ventas ?? []).filter(v => v.anulado_el).map(v => ({ ...v, tipo: 'venta' })), ...(D?.gastos ?? []).filter(g => g.anulado_el).map(g => ({ ...g, tipo: 'gasto' })),
  ...(D?.asientos ?? []).filter(a => a.anulado_el).map(a => ({ ...a, tipo: 'asiento' }))].sort((a, b) => String(b.anulado_el).localeCompare(String(a.anulado_el)));
export function marcarAnulado(lista, tabla, id, motivo) {
  const x = lista.find(y => y.id === id);
  motivo = String(motivo ?? '').trim().slice(0, 300);
  if (!x || x.anulado_el) return { error: 'No se encontró.' };
  if (mesCerrado(x.fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  if (motivo.length < 3) return { error: 'Escribe por qué se anula.' };
  x.anulado_el = new Date().toISOString(); x.motivo_anulacion = motivo;
  enSupabase(escribir(tabla).update({ anulado_el: x.anulado_el, motivo_anulacion: motivo }).eq('id', id));
  anotar(tabla, id, 'anular', { anulado_el: null }, { anulado_el: x.anulado_el, motivo_anulacion: motivo });
  return { ok: true, registro: x };
}
