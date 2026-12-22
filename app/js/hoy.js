// «Hoy toca»: cuánto lleva esperando cada cliente y en qué orden salen. Sin pantalla ni red, para probarlo.
const MIN = 6e4, HORA = 36e5, DIA = 864e5;
const enMs = fecha => (fecha ? new Date(fecha).getTime() : Infinity);

/** Desde cuándo espera el cliente: el primero de sus mensajes sin contestar (no el último que escribió). */
export function esperaDesde(mensajes = []) {
  let desde = null;
  for (let i = mensajes.length - 1; i >= 0; i--) {
    const m = mensajes[i];
    if (m.estado === 'sin_enviar') continue;   // lo que no salió no cuenta como respuesta
    if (m.dir !== 'in') break;
    desde = m.fecha ?? desde;
  }
  return desde;
}

/** «5 min», «2 h», «3 días». */
export function cuanto(fecha, ahora = Date.now()) {
  if (!fecha) return '';
  const ms = Math.max(0, ahora - enMs(fecha));
  if (ms < HORA) return `${Math.max(1, Math.floor(ms / MIN))} min`;
  if (ms < DIA) return `${Math.floor(ms / HORA)} h`;
  const dias = Math.floor(ms / DIA);
  return dias === 1 ? '1 día' : `${dias} días`;
}

/** El color de la espera: menos de una hora, hasta un día, o más. */
export function tonoEspera(fecha, ahora = Date.now()) {
  if (!fecha) return '';
  const ms = ahora - enMs(fecha);
  return ms < HORA ? 'bien' : ms < DIA ? 'atento' : 'urgente';
}

/** El que más lleva esperando va primero; lo que no tiene fecha, al final. */
export function masEsperaPrimero(a, b) {
  const x = enMs(a.desde), y = enMs(b.desde);
  return x === y ? 0 : x - y;
}

/** El avance del día: cuenta lo que estuvo pendiente hoy y ya no está. `guardado` es lo recordado; otro día, se empieza de cero. */
export function avanceDelDia(guardado, dia, claves) {
  const hoy = guardado?.dia === dia ? guardado : { dia, vistas: [], resueltas: [] };
  const vistas = [...new Set([...hoy.vistas, ...claves])];
  const pendientes = claves.filter(c => !hoy.resueltas.includes(c));
  return { guardado: { dia, vistas, resueltas: hoy.resueltas }, pendientes, hechas: vistas.length - pendientes.length, total: vistas.length };
}

/** Algo que ya atendiste y no se quita solo (un recordatorio de cobro): fuera por hoy. */
export function resolverHoy(guardado, dia, clave) {
  const hoy = guardado?.dia === dia ? guardado : { dia, vistas: [], resueltas: [] };
  return { dia, vistas: [...new Set([...hoy.vistas, clave])], resueltas: [...new Set([...hoy.resueltas, clave])] };
}
