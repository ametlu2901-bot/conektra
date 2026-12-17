// Enlaza Cuentas — datos: parte «cierre» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { asientoValido, resultados as resultadosDe } from '../contabilidad.js?v=dc2f2383';
import { calendario, impuestoRenta } from '../impuestos.js?v=dc862411';
import { mes } from './ajustes.js?v=e5a8b20a';
import { D, centavos, dia, enSupabase, guardar, hoyPanama, nid, sb, uuid } from './base.js?v=e5a8b20a';
import { anotar } from './catalogo.js?v=e5a8b20a';
import { libro, mesesConDatos } from './libros.js?v=e5a8b20a';
import { cierres, mesCerrado } from './movimientos.js?v=e5a8b20a';
// ------------------------------------------------------------------ cierre del año, asientos recurrentes, recordatorios e ISR
export const ejercicios = () => D?.ejercicios ?? [];
/** Cerrar el año: la utilidad o pérdida pasa a Utilidades retenidas (lo calcula el libro). Pide diciembre cerrado. */
export function cerrarAnio(anio) {
  anio = +anio;
  if (ejercicios().includes(anio)) return { error: 'Ese año ya está cerrado.' };
  // todos los meses del año, desde el primero que tenga algo registrado hasta diciembre, tienen que estar cerrados
  const primero = mesesConDatos().find(x => x.startsWith(`${anio}-`)), desde = primero ? +primero.slice(5, 7) : 12, faltan = [];
  for (let k = desde; k <= 12; k++) { const mm = `${anio}-${String(k).padStart(2, '0')}`; if (!mesCerrado(mm)) faltan.push(mm); }
  if (faltan.length) return { error: `Primero cierra ${faltan.length === 1 ? 'el mes' : 'los meses'} ${faltan.join(', ')} de ${anio}.` };
  D.ejercicios = [...ejercicios(), anio]; anotar('ejercicios', String(anio), 'crear', null, { anio });
  enSupabase(sb?.from('ejercicios').insert({ negocio_id: nid(), anio })); guardar(); return { ok: true };
}
export function reabrirAnio(anio) {
  anio = +anio;
  D.ejercicios = ejercicios().filter(a => a !== anio); anotar('ejercicios', String(anio), 'borrar', { anio }, null);
  enSupabase(sb?.from('ejercicios').delete().eq('negocio_id', nid()).eq('anio', anio)); guardar(); return { ok: true };
}
export const recurrentes = () => D?.recurrentes ?? [];
/** Plantilla de un asiento que se repite cada mes (desde un mes que no esté cerrado). */
export function guardarRecurrente({ descripcion, lineas, dia, desde }) {
  descripcion = String(descripcion ?? '').trim().slice(0, 200);
  if (!descripcion) return { error: 'Ponle una descripción.' };
  const L = (lineas ?? []).map(l => ({ cuenta: String(l.cuenta), debe: centavos(l.debe), haber: centavos(l.haber) })).filter(l => l.debe || l.haber);
  const v = asientoValido(L); if (!v.ok) return { error: v.error };
  if (!/^\d{4}-\d{2}$/.test(desde ?? '')) return { error: 'Elige desde qué mes.' };
  if (cierres().some(m => m >= desde)) return { error: 'Ya hay meses cerrados desde ese mes: empieza después del último mes cerrado.' };
  const r = { id: uuid(), descripcion, lineas: L, dia: Math.max(1, Math.min(28, Math.round(+dia || 28))), desde, hasta: null };
  (D.recurrentes ??= []).push(r); anotar('asientos_recurrentes', r.id, 'crear', null, r);
  enSupabase(sb?.from('asientos_recurrentes').insert({ ...r, negocio_id: nid() })); guardar(); return { recurrente: r };
}
/** Detenerla: ya no se genera desde el mes siguiente al último que corresponde (si ya pasó su día este mes, este mes queda). */
export function detenerRecurrente(id) {
  const r = recurrentes().find(x => x.id === id); if (!r || r.hasta) return { error: 'No se encontró o ya está detenida.' };
  const hoy = hoyPanama(), m = hoy.slice(0, 7), [a, mm] = m.split('-').map(Number);
  let hasta = +hoy.slice(8, 10) >= r.dia ? m : new Date(Date.UTC(a, mm - 2, 1)).toISOString().slice(0, 7);
  const ultimoCerrado = cierres().filter(x => x >= r.desde).sort().pop();
  if (ultimoCerrado && hasta < ultimoCerrado) hasta = ultimoCerrado;
  if (hasta < r.desde) hasta = r.desde;
  r.hasta = hasta; anotar('asientos_recurrentes', id, 'cambiar', { hasta: null }, { hasta, descripcion: r.descripcion });
  enSupabase(sb?.from('asientos_recurrentes').update({ hasta }).eq('id', id)); guardar(); return { ok: true };
}
export const recordatorios = () => D?.recordatorios ?? [];
export function guardarRecordatorio({ titulo, dia, mes, repetir, nota = '' }) {
  titulo = String(titulo ?? '').trim().slice(0, 120); if (!titulo) return { error: 'Ponle un nombre.' };
  dia = Math.round(+dia); if (!(dia >= 1 && dia <= 31)) return { error: 'El día va del 1 al 31.' };
  repetir = repetir === 'anual' ? 'anual' : 'mensual'; mes = repetir === 'anual' ? Math.round(+mes) : null;
  if (repetir === 'anual' && !(mes >= 1 && mes <= 12)) return { error: 'Elige el mes.' };
  const r = { id: uuid(), titulo, dia, mes, repetir, nota: String(nota).trim().slice(0, 300), activo: true };
  (D.recordatorios ??= []).push(r); anotar('recordatorios', r.id, 'crear', null, r);
  enSupabase(sb?.from('recordatorios').insert({ ...r, negocio_id: nid() })); guardar(); return { recordatorio: r };
}
export function quitarRecordatorio(id) {
  const r = recordatorios().find(x => x.id === id); if (!r) return;
  D.recordatorios = recordatorios().filter(x => x.id !== id); anotar('recordatorios', id, 'borrar', r, null);
  enSupabase(sb?.from('recordatorios').delete().eq('id', id)); guardar();
}
export const proximos = (dias = 60) => calendario(hoyPanama(), recordatorios(), dias);
export const tipoContribuyente = () => D?.negocio?.tipo_contribuyente ?? 'juridica';
export function ponerTipoContribuyente(t) {
  D.negocio.tipo_contribuyente = t === 'natural' ? 'natural' : 'juridica';
  enSupabase(sb?.from('negocios').update({ tipo_contribuyente: D.negocio.tipo_contribuyente }).eq('id', nid())); guardar();
}
/** Base del impuesto sobre la renta del año (estimado) con los ajustes que ponga el contador. */
export function isrDelAnio(anio, ajustes = {}) {
  const R = resultadosDe(libro(), `${anio}-01-01`, `${anio}-12-31`);
  return { ...impuestoRenta({ utilidad: R.utilidad, noDeducibles: +ajustes.noDeducibles || 0, exentos: +ajustes.exentos || 0, tipo: tipoContribuyente() }), utilidad: R.utilidad, ingresos: R.totalIngresos };
}
