// La lista de «Cobros» sin pantalla: en qué orden sale, qué se busca y hace cuánto se le recordó.

const PRIORIDAD = (cb, hoy) => cb.estado === 'por_confirmar' ? 0 : String(cb.vence) < hoy ? 1 : 2;

/** Lo que falta por cobrar: primero lo que hay que confirmar, luego lo vencido y al final lo pendiente (cada grupo por fecha). */
export const activos = (cobros, hoy) => cobros.filter(cb => cb.estado === 'por_confirmar' || cb.estado === 'pendiente')
  .sort((a, b) => PRIORIDAD(a, hoy) - PRIORIDAD(b, hoy) || String(a.vence).localeCompare(String(b.vence)));

/** Historial: lo pagado más reciente primero. */
export const pagados = cobros => cobros.filter(cb => cb.estado === 'pagado')
  .sort((a, b) => String(b.pagado_el ?? '').localeCompare(String(a.pagado_el ?? '')));

/** Sin tildes ni mayúsculas, para buscar «maria» y encontrar «María». */
export const llano = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** ¿La fila coincide con lo escrito? Todas las palabras, en cualquier orden. */
export const coincide = (texto, escrito) => llano(escrito).split(/\s+/).every(p => llano(texto).includes(p));

/** «Sin avisos», «Recordatorio hoy», «Recordatorio ayer», «Recordatorio hace 3 días» (por día de calendario). */
export function textoAviso(fecha, ahora = new Date()) {
  const f = fecha ? new Date(fecha) : null;
  if (!f || Number.isNaN(f.getTime())) return 'Sin avisos';
  const dia = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const n = Math.round((dia(ahora) - dia(f)) / 864e5);
  return n <= 0 ? 'Recordatorio hoy' : n === 1 ? 'Recordatorio ayer' : `Recordatorio hace ${n} días`;
}
