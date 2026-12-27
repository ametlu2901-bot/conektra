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

// Palabras con las que alguien solo agradece o se despide.
const CORTESIA = new Set('gracias muchas mil ok okey okay oki vale dale listo perfecto excelente genial buenisimo super chevere bueno ya de acuerdo entendido igualmente saludos bendiciones a ti usted ustedes muy amable que tengas tenga buen buena dia tarde noche feliz bien amigo amiga'.split(' '));

/** ¿Lo que quedó sin contestar es solo un agradecimiento? Exige la palabra «gracias»; con una pregunta, un «sí», una foto o cualquier otra cosa, sigue pendiente. */
export function soloAgradece(mensajes = []) {
  let gracias = false;
  for (let i = mensajes.length - 1; i >= 0; i--) {
    const m = mensajes[i];
    if (m.estado === 'sin_enviar') continue;
    if (m.dir !== 'in') break;
    const texto = String(m.texto || '');
    const palabras = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    if (/[?¿]/.test(texto) || (!palabras.length && !/\p{Extended_Pictographic}/u.test(texto)) || palabras.some(p => !CORTESIA.has(p))) return false;
    gracias ||= palabras.includes('gracias');
  }
  return gracias;
}

/** Qué apremia: «urgente» (un día o más esperando, o un cobro vencido), «programado» (aún no vence) o «atender». */
export function prioridad(t, ahora = Date.now()) {
  if (t.orden === 0) return tonoEspera(t.desde, ahora) === 'urgente' ? 'urgente' : 'atender';
  if (t.orden === 2) return t.vencido ? 'urgente' : 'programado';
  return 'atender';
}

/** Cuánto queda de las 24 h para responderle desde aquí. null si el canal no tiene ese límite o no ha escrito. */
export function quedaParaResponder(canal, ultimoEntrante, ahora = Date.now()) {
  if (!['whatsapp', 'messenger', 'instagram'].includes(canal) || !ultimoEntrante) return null;
  const ms = new Date(ultimoEntrante).getTime() + 24 * 36e5 - ahora, horas = ms / 36e5;
  if (ms <= 0) return { tono: 'cerrada', texto: canal === 'whatsapp' ? 'Se cerró: solo mensaje aprobado' : 'Se cerró: espera que te escriba' };
  const cuanto = horas < 1 ? `${Math.ceil(ms / 6e4)} min` : `${Math.ceil(horas)} h`;
  return { tono: horas <= 3 ? 'urgente' : horas <= 8 ? 'pronto' : 'bien', texto: `Te ${cuanto === '1 h' ? 'queda' : 'quedan'} ${cuanto} para responder` };
}
