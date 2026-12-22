/* Motor del bot con flujo (el «bot programable» que se arma en el lienzo de la pantalla Bot).
   El mismo archivo corre en el portal (el celular de prueba) y en el servidor:
   supabase/functions/_compartido/flujo-motor.js es una copia exacta (una prueba lo comprueba; para copiarlo:
   `cp js/flujo-motor.js supabase/functions/_compartido/flujo-motor.js`).
   No usa red ni base: recibe el flujo, cómo va el chat y lo que pasó, y devuelve qué mandar y cómo queda el chat.

   ── Formato (bots.flujo, migración 011) ────────────────────────────────────────────────────────────────────────
   { v: 1, flujos: [ { id, nombre, disparador, inicio, pasos: { [id]: paso } } ] }
     disparador: { tipo: 'conversacion' }                         llega una conversación (nadie le escribió en 12 h)
               | { tipo: 'palabra', palabras: ['precio', …], exacta } el cliente escribe una de esas palabras
               | { tipo: 'ninguno' }                              solo cuando otro flujo lo llama («Ir a otro flujo»)
     pasos (cada uno con tipo y nombre; sig/invalida/ramas[].sig/sino son el id del paso que sigue, o null):
       mensaje   { texto, sig }
       pregunta  { texto, respuesta: 'opciones'|'texto'|'numero'|'correo'|'telefono', opciones: [{ titulo, sig }], ramificar,
                   palabras: [{ id, palabras: ['precio', …], sig }], esperaMin, sig, invalida, sinrespuesta }
                 ramificar (con botones): cada botón lleva a su camino (opciones[k].sig, «Toca «X»»); si no, todos por sig.
                 palabras: «Dice «precio, costo»» (lo escrito tiene una de esas palabras).
                 sig = «Respondió», invalida = «Escribió otra cosa», sinrespuesta = «No responde» (a los esperaMin minutos).
       horario   { dias: [0..6] (0 = domingo), desde: 'HH:MM', hasta: 'HH:MM', sig, cerrado }   sig = «Abierto»
       condicion { ramas: [{ id, nombre, todas, reglas: [{ campo, op, valor }], sig }], sino }   (avanzada: «Más opciones»)
   Los flujos guardados antes con «pregunta → condición "es igual a" cada botón» se traducen solos a ramificar
   (normalizarFlujo), en el portal y en el servidor: hacen lo mismo.
       humano    { equipo, texto }            pasa el chat a una persona (el bot se calla 12 h) y termina
       pagos     { texto, sig }               manda las formas de pago del negocio
       esperar   { cantidad, unidad: 'minutos'|'horas', sig }
       ir        { flujo }                    sigue en el inicio de otro flujo
   Es un árbol: cada paso tiene un solo lugar en su flujo (normalizarFlujo lo asegura). Solo «Ir a otro flujo» vuelve atrás.
   pos { x, y } (en el flujo y en cada paso, opcional): dónde lo dejó el dueño en el lienzo; el bot no lo usa.

   ── Cómo va el chat (conversaciones.flujo_estado) ─────────────────────────────────────────────────────────────
   null (no está en un flujo) o { f, p, espera: 'respuesta'|'tiempo', desde, hasta, intentos, vars, msg }
     espera 'respuesta': p es la pregunta que se le hizo (hasta: cuándo sigue por «No responde», si la tiene);
     'tiempo': p es el paso que sigue cuando llegue «hasta».
     vars: las respuestas, por id de la pregunta (las usan las condiciones y {respuesta}).

   ── Reglas ──────────────────────────────────────────────────────────────────────────────────────────────────────
   1. Si el chat espera la respuesta de una pregunta (hasta 24 h), lo que escribe o toca el cliente es la respuesta.
      Si no sirve: si escribió una palabra de otro flujo, empieza ese; si la pregunta tiene «Respuesta no válida»,
      sigue por ahí; si no, se la repite una vez y después el flujo termina.
   2. Tocar un botón de una pregunta vieja responde esa pregunta (como el menú de antes).
   3. Una palabra de un flujo con disparador «palabra» empieza ese flujo.
   4. «menú», «inicio» u «opciones» vuelven a empezar el flujo de «Llega una conversación».
   5. Si nadie le escribió en 12 h (ctx.abrir), empieza el flujo de «Llega una conversación».
   Un recorrido manda como mucho MAX_SEGUIDOS pasos (por si «Ir a otro flujo» da vueltas). */

export const MAX_FLUJOS = 10, MAX_PASOS = 100, MAX_OPCIONES = 10, MAX_RAMAS = 8, MAX_REGLAS = 6, MAX_SEGUIDOS = 30;
export const MAX_BOTON = 20;                    // WhatsApp corta los botones en 20 letras (las filas de lista en 24)
export const ESPERA_RESPUESTA_MS = 24 * 36e5;   // una pregunta sin contestar caduca a las 24 h
export const ESPERA_MAX_MIN = 23 * 60;          // «Esperar» hasta 23 h: después ya no se le puede escribir (regla de 24 h)
export const HUMANO = 'Listo, ya le avisamos al equipo. En un momento te escribe una persona.';
export const REPETIR = 'Elige una de las opciones, por favor.';
export const REPETIR_TEXTO = { numero: 'Escribe solo el número, por favor.', correo: 'Escribe un correo válido, por favor (ej.: nombre@correo.com).', telefono: 'Escribe un número de teléfono válido, por favor.', texto: 'Escribe tu respuesta, por favor.' };

export const TIPOS = {
  mensaje: 'Enviar mensaje', pregunta: 'Hacer una pregunta', horario: 'Revisar horario', humano: 'Pasar a una persona',
  pagos: 'Mandar formas de pago', esperar: 'Esperar', ir: 'Ir a otro flujo', condicion: 'Condición avanzada',
};
/** «No responde en…»: cuánto espera una pregunta antes de seguir por esa salida (minutos). */
export const ESPERAS_RESPUESTA = [[15, '15 minutos'], [60, '1 hora'], [180, '3 horas'], [720, '12 horas'], [1380, '23 horas']];
export const MAX_PALABRAS = 6;
export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const RESPUESTAS = [['opciones', 'Con botones'], ['texto', 'Texto libre'], ['numero', 'Un número'], ['correo', 'Un correo'], ['telefono', 'Un teléfono']];
export const DISPARADORES = [['conversacion', 'Llega una conversación'], ['palabra', 'El cliente escribe una palabra'], ['ninguno', 'Solo desde otro flujo']];
// Lo que puede revisar una condición (además de la respuesta a cada pregunta: 'p:<id de la pregunta>')
export const CAMPOS = [['mensaje', 'Último mensaje del cliente'], ['canal', 'Canal'], ['hora', 'Hora (0 a 23)'], ['dia', 'Día de la semana'], ['nombre', 'Nombre del cliente']];
export const OPERADORES = [['igual', 'es igual a'], ['distinto', 'no es igual a'], ['contiene', 'contiene'], ['no_contiene', 'no contiene'], ['empieza', 'empieza con'],
  ['uno_de', 'es uno de'], ['mayor', 'es mayor que'], ['menor', 'es menor que'], ['existe', 'tiene algo'], ['no_existe', 'está vacío']];
export const SIN_VALOR = ['existe', 'no_existe'];
export const CANALES_FLUJO = [['whatsapp', 'WhatsApp'], ['web', 'Chat de la página'], ['telegram', 'Telegram'], ['messenger', 'Messenger'], ['instagram', 'Instagram']];
export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const PIDE_MENU = /^(men[uú]|inicio|opciones|volver al men[uú]|men[uú] principal)$/i;

// ------------------------------------------------------------------ utilidades
/** Para comparar lo que escribe el cliente: sin tildes, sin mayúsculas, sin signos al principio ni al final. */
export const normal = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/^[\s¡¿!?.,;:"'«»()-]+|[\s¡¿!?.,;:"'«»()-]+$/g, '').replace(/\s+/g, ' ');
const txt = (v, n) => String(v ?? '').slice(0, n);
const esObj = o => o && typeof o === 'object' && !Array.isArray(o);
/** Un id corto que no esté en uso (letras y números: cabe en los botones de Telegram). */
export function idNuevo(usados = new Set(), largo = 6) {
  for (;;) {
    let s = ''; for (let i = 0; i < largo; i++) s += 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)];
    if (!usados.has(s)) return s;
  }
}
/** Todos los ids de pasos del documento (son únicos en todo el bot, no solo en su flujo). */
export const idsDe = doc => new Set((doc?.flujos ?? []).flatMap(f => [f.id, ...Object.keys(f.pasos ?? {})]));

/** Las salidas de un paso, en el orden en que se dibujan: [{ clave, etiqueta, destino }]. */
export function salidasDe(p) {
  if (!p) return [];
  if (p.tipo === 'pregunta') {
    const S = [], porBoton = p.respuesta === 'opciones' && p.ramificar;
    if (porBoton) (p.opciones ?? []).forEach((o, k) => S.push({ clave: 'op:' + k, etiqueta: `Toca «${String(o.titulo ?? '').trim() || `Botón ${k + 1}`}»`, destino: o.sig ?? null }));
    (p.palabras ?? []).forEach(w => S.push({ clave: 'pal:' + w.id, etiqueta: w.palabras?.length ? `Dice «${w.palabras.join(', ')}»` : 'Dice…', destino: w.sig ?? null }));
    if (!porBoton) S.push({ clave: 'sig', etiqueta: 'Respondió', destino: p.sig ?? null });
    S.push({ clave: 'invalida', etiqueta: 'Escribió otra cosa', destino: p.invalida ?? null });
    if (p.esperaMin) S.push({ clave: 'sinrespuesta', etiqueta: `No responde en ${tiempoTexto(p.esperaMin)}`, destino: p.sinrespuesta ?? null });
    return S;
  }
  if (p.tipo === 'horario') return [{ clave: 'sig', etiqueta: 'Abierto', destino: p.sig ?? null }, { clave: 'cerrado', etiqueta: 'Cerrado', destino: p.cerrado ?? null }];
  if (p.tipo === 'condicion') return [...(p.ramas ?? []).map(r => ({ clave: 'rama:' + r.id, etiqueta: r.nombre || 'Rama', destino: r.sig ?? null })), { clave: 'sino', etiqueta: 'Si no', destino: p.sino ?? null }];
  if (p.tipo === 'humano' || p.tipo === 'ir') return [];
  return [{ clave: 'sig', etiqueta: '', destino: p.sig ?? null }];
}
export function ponerDestino(p, clave, id) {
  if (clave.startsWith('rama:')) { const r = p.ramas.find(x => 'rama:' + x.id === clave); if (r) r.sig = id; }
  else if (clave.startsWith('op:')) { const o = p.opciones?.[Number(clave.slice(3))]; if (o) o.sig = id; }
  else if (clave.startsWith('pal:')) { const w = p.palabras?.find(x => 'pal:' + x.id === clave); if (w) w.sig = id; }
  else p[clave] = id;
}
export const tiempoTexto = min => ESPERAS_RESPUESTA.find(([m]) => m === min)?.[1] ?? `${min} minutos`;
/** «8:00 a. m.» a partir de «08:00». */
export function horaTexto(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}
/** «Lun a sáb», «Lun, mié y vie», «Todos los días». */
export function diasTexto(dias) {
  const d = [...(dias ?? [])].sort((a, b) => a - b);
  if (d.length === 7) return 'Todos los días';
  if (!d.length) return 'Ningún día';
  // de lunes a sábado (o a viernes): seguidos empezando el lunes
  const L = d.includes(0) ? [...d.filter(x => x), 7] : d;
  const seguidos = L.every((x, k) => !k || x === L[k - 1] + 1);
  const nombre = x => DIAS_CORTOS[x % 7];
  if (seguidos && L.length > 2) return `${nombre(L[0])} a ${nombre(L.at(-1)).toLowerCase()}`;
  const n = L.map(nombre);
  return n.length === 1 ? n[0] : `${[n[0], ...n.slice(1, -1).map(x => x.toLowerCase())].join(', ')} y ${n.at(-1).toLowerCase()}`;
}

// ------------------------------------------------------------------ normalizar (lo que se guarda y lo que se lee)
/** Dónde puso el dueño el cuadro en el lienzo (solo lo usa el editor; el bot no lo mira). */
const posDe = p => (esObj(p) && Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(p.x) < 1e5 && Math.abs(p.y) < 1e5 ? { pos: { x: Math.round(p.x), y: Math.round(p.y) } } : {});
function normalizarPaso(p) {
  const tipo = TIPOS[p?.tipo] ? p.tipo : null; if (!tipo) return null;
  const base = { tipo, nombre: txt(p.nombre, 60), ...posDe(p.pos) };
  const sig = typeof p.sig === 'string' ? p.sig : null;
  if (tipo === 'mensaje') return { ...base, texto: txt(p.texto, 4000), sig };
  if (tipo === 'pagos') return { ...base, texto: txt(p.texto, 1000), sig };
  if (tipo === 'humano') return { ...base, equipo: txt(p.equipo, 60), texto: txt(p.texto, 1000) };
  if (tipo === 'ir') return { ...base, flujo: typeof p.flujo === 'string' ? p.flujo : '' };
  if (tipo === 'esperar') {
    const unidad = p.unidad === 'horas' ? 'horas' : 'minutos';
    const n = Math.round(Number(p.cantidad));
    return { ...base, cantidad: Number.isFinite(n) && n > 0 ? Math.min(n, unidad === 'horas' ? 23 : ESPERA_MAX_MIN) : 1, unidad, sig };
  }
  if (tipo === 'pregunta') {
    const respuesta = RESPUESTAS.some(([r]) => r === p.respuesta) ? p.respuesta : 'opciones';
    const ramificar = respuesta === 'opciones' && !!p.ramificar;
    const opciones = (Array.isArray(p.opciones) ? p.opciones : []).slice(0, MAX_OPCIONES)
      .map(o => ({ titulo: txt(o?.titulo, 24), sig: ramificar && typeof o?.sig === 'string' ? o.sig : null }));
    const ids = new Set();
    const palabras = (Array.isArray(p.palabras) ? p.palabras : []).slice(0, MAX_PALABRAS).map(w => {
      const id = typeof w?.id === 'string' && /^[\w-]{1,12}$/.test(w.id) && !ids.has(w.id) ? w.id : idNuevo(ids, 4); ids.add(id);
      return { id, palabras: (Array.isArray(w?.palabras) ? w.palabras : []).map(x => txt(x, 40).trim()).filter(Boolean).slice(0, 15), sig: typeof w?.sig === 'string' ? w.sig : null };
    });
    const esperaMin = ESPERAS_RESPUESTA.some(([m]) => m === Number(p.esperaMin)) ? Number(p.esperaMin) : 0;
    return { ...base, texto: txt(p.texto, 1000), respuesta, opciones, ramificar, palabras, esperaMin, sig: ramificar ? null : sig,
      invalida: typeof p.invalida === 'string' ? p.invalida : null, sinrespuesta: esperaMin && typeof p.sinrespuesta === 'string' ? p.sinrespuesta : null };
  }
  if (tipo === 'horario') {
    const dias = [...new Set((Array.isArray(p.dias) ? p.dias : []).map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
    return { ...base, dias, desde: HHMM.test(p.desde ?? '') ? p.desde : '08:00', hasta: HHMM.test(p.hasta ?? '') ? p.hasta : '18:00', sig,
      cerrado: typeof p.cerrado === 'string' ? p.cerrado : null };
  }
  // condicion
  const usados = new Set();
  const ramas = (Array.isArray(p.ramas) ? p.ramas : []).slice(0, MAX_RAMAS).map(r => {
    let id = typeof r?.id === 'string' && r.id && !usados.has(r.id) ? r.id : idNuevo(usados, 4); usados.add(id);
    return {
      id, nombre: txt(r?.nombre, 30), todas: r?.todas !== false, sig: typeof r?.sig === 'string' ? r.sig : null,
      reglas: (Array.isArray(r?.reglas) ? r.reglas : []).slice(0, MAX_REGLAS).map(g => ({
        campo: txt(g?.campo, 40), op: OPERADORES.some(([o]) => o === g?.op) ? g.op : 'igual', valor: txt(g?.valor, 200),
      })),
    };
  });
  return { ...base, ramas, sino: typeof p.sino === 'string' ? p.sino : null };
}

/** Deja el documento limpio: tipos conocidos, textos con su largo, sin flechas a pasos que no existen, cada paso
 *  en un solo lugar (un árbol) y sin pasos sueltos. Acepta null (devuelve { v: 1, flujos: [] }). */
export function normalizarFlujo(doc) {
  const flujos = [];
  const usados = new Set();
  for (const f of (esObj(doc) && Array.isArray(doc.flujos) ? doc.flujos : []).slice(0, MAX_FLUJOS)) {
    if (!esObj(f)) continue;
    const id = typeof f.id === 'string' && f.id && !usados.has(f.id) ? f.id : idNuevo(usados); usados.add(id);
    const d = esObj(f.disparador) ? f.disparador : {};
    const tipoD = DISPARADORES.some(([t]) => t === d.tipo) ? d.tipo : 'ninguno';
    const disparador = tipoD === 'palabra'
      ? { tipo: tipoD, palabras: (Array.isArray(d.palabras) ? d.palabras : []).map(x => txt(x, 40).trim()).filter(Boolean).slice(0, 20), exacta: !!d.exacta }
      : { tipo: tipoD };
    const crudos = esObj(f.pasos) ? f.pasos : {};
    const pasos = {};
    // Lo de antes: «pregunta con botones → condición con una rama "Respuesta es igual a «botón»" por botón» pasa a
    // «cada botón lleva a su camino». Solo si la condición es exactamente eso (si no, queda como condición avanzada).
    const traducir = (pid, p) => {
      if (p.tipo !== 'pregunta' || p.respuesta !== 'opciones' || p.ramificar || !p.sig || !crudos[p.sig]) return;
      const c = normalizarPaso(crudos[p.sig]); if (c?.tipo !== 'condicion' || !c.ramas.length) return;
      const titulos = p.opciones.map(o => normal(o.titulo)), destino = p.opciones.map(() => undefined);
      for (const r of c.ramas) {
        const g = r.reglas[0];
        if (r.reglas.length !== 1 || g.campo !== 'p:' + pid || g.op !== 'igual') return;
        const k = titulos.indexOf(normal(g.valor)); if (k < 0 || destino[k] !== undefined) return;
        destino[k] = r.sig;
      }
      const libres = destino.map((d, k) => (d === undefined && titulos[k] ? k : -1)).filter(k => k >= 0);
      if (c.sino && libres.length > 1) return;
      if (c.sino && libres.length === 1) destino[libres[0]] = c.sino;
      p.ramificar = true; p.sig = null;
      p.opciones.forEach((o, k) => { o.sig = destino[k] ?? null; });
    };
    // recorrer el árbol desde el inicio: lo que no se alcanza se descarta; un paso que aparece dos veces, la segunda no
    const visitar = pid => {
      if (typeof pid !== 'string' || !crudos[pid] || pasos[pid] || usados.has(pid) || Object.keys(pasos).length >= MAX_PASOS) return null;
      const p = normalizarPaso(crudos[pid]); if (!p) return null;
      traducir(pid, p);
      pasos[pid] = p; usados.add(pid);
      for (const s of salidasDe(p)) ponerDestino(p, s.clave, visitar(s.destino));
      return pid;
    };
    const inicio = visitar(f.inicio);
    flujos.push({ id, nombre: txt(f.nombre, 40) || 'Flujo', disparador, inicio, pasos, ...posDe(f.pos) });
  }
  // «Ir a otro flujo» solo a flujos que existen
  const hay = new Set(flujos.map(f => f.id));
  for (const f of flujos) for (const p of Object.values(f.pasos)) if (p.tipo === 'ir' && !hay.has(p.flujo)) p.flujo = '';
  return { v: 1, flujos };
}
/** ¿Hay un flujo que el servidor pueda correr? (si no, el bot sigue con el menú de siempre) */
export const hayFlujo = doc => Array.isArray(doc?.flujos) && doc.flujos.some(f => f?.inicio && f?.pasos?.[f.inicio] && f.disparador?.tipo !== 'ninguno');

// ------------------------------------------------------------------ armar textos
const pila = n => String(n ?? '').trim().split(/\s+/)[0] || '';
export function rellenar(t, ctx, est) {
  return String(t ?? '').replaceAll('{negocio}', ctx?.negocio ?? '').replaceAll('{nombre}', pila(ctx?.nombre))
    .replaceAll('{respuesta}', est?.ultima ?? '').replace(/[ \t]+\n/g, '\n').trim();
}
/** Las opciones de una pregunta que se pueden mandar (con nombre), con su id de botón: fl:<pregunta>:<número>. */
//  (i: el lugar del botón en p.opciones, para saber a dónde lleva; los botones sin nombre no se mandan)
export const opcionesDe = (pid, p) => (p?.respuesta === 'opciones' ? (p.opciones ?? []) : []).map((o, i) => ({ titulo: String(o.titulo ?? '').trim(), i }))
  .filter(o => o.titulo).map((o, k) => ({ id: `fl:${pid}:${k}`, titulo: o.titulo, i: o.i }));
/** La salida «Dice «…»» de una pregunta que tiene una palabra de lo que escribió el cliente (o null). */
export function palabraDe(p, texto) {
  const n = ` ${normal(texto).replace(/[¡¿!?.,;:]/g, ' ')} `.replace(/\s+/g, ' ');
  return (p?.palabras ?? []).find(w => w.palabras.some(x => { const y = normal(x); return y && n.includes(` ${y} `); })) ?? null;
}
export const textoPagos = pagos => (pagos ?? []).length ? 'Formas de pago:\n' + pagos.map(p => `• ${p.titulo}: ${p.detalle}`).join('\n') : '';

// ------------------------------------------------------------------ condiciones
function ahoraEn(ctx) {
  const d = new Date(ctx?.ahora ?? Date.now());
  try {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: ctx?.zona || 'America/Panama', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', weekday: 'short' }).formatToParts(d);
    const hora = Number(f.find(x => x.type === 'hour')?.value) % 24;
    const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(f.find(x => x.type === 'weekday')?.value);
    return { hora, dia: DIAS[dia] ?? '', diaN: dia, min: hora * 60 + Number(f.find(x => x.type === 'minute')?.value ?? 0) };
  } catch (_) { return { hora: d.getHours(), dia: DIAS[d.getDay()], diaN: d.getDay(), min: d.getHours() * 60 + d.getMinutes() }; }
}
/** «Revisar horario»: ¿ahora está abierto? Si «hasta» es antes que «desde» (p. ej. 6:00 p. m. a 2:00 a. m.), cruza la
 *  medianoche y cuenta para el día en que empieza. Si son iguales, el día entero. */
export function abiertoAhora(p, ctx) {
  const { diaN, min } = ahoraEn(ctx);
  const m = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const a = m(p.desde), b = m(p.hasta), dias = p.dias ?? [];
  if (a === b) return dias.includes(diaN);
  if (a < b) return dias.includes(diaN) && min >= a && min < b;
  return (dias.includes(diaN) && min >= a) || (dias.includes((diaN + 6) % 7) && min < b);
}
export function valorCampo(campo, ctx, est) {
  if (campo?.startsWith('p:')) return est?.vars?.[campo.slice(2)] ?? '';
  if (campo === 'mensaje') return est?.msg ?? '';
  if (campo === 'canal') return ctx?.canal ?? '';
  if (campo === 'nombre') return ctx?.nombre ?? '';
  if (campo === 'hora') return String(ahoraEn(ctx).hora);
  if (campo === 'dia') return ahoraEn(ctx).dia;
  return '';
}
const numero = v => { const m = String(v ?? '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : NaN; };
export function cumple(regla, ctx, est) {
  const v = valorCampo(regla.campo, ctx, est), s = normal(v), x = normal(regla.valor);
  switch (regla.op) {
    case 'existe': return s !== '';
    case 'no_existe': return s === '';
    case 'igual': return s === x;
    case 'distinto': return s !== x;
    case 'contiene': return !!x && s.includes(x);
    case 'no_contiene': return !x || !s.includes(x);
    case 'empieza': return !!x && s.startsWith(x);
    case 'uno_de': return String(regla.valor ?? '').split(',').map(normal).filter(Boolean).includes(s);
    case 'mayor': return numero(v) > numero(regla.valor);
    case 'menor': return numero(v) < numero(regla.valor);
    default: return false;
  }
}
/** La rama que se cumple (la primera), o null para «Si no». Una rama sin reglas completas nunca se cumple. */
export function ramaQueCumple(p, ctx, est) {
  for (const r of p.ramas ?? []) {
    const reglas = (r.reglas ?? []).filter(g => g.campo && (SIN_VALOR.includes(g.op) || String(g.valor).trim()));
    if (!reglas.length) continue;
    if (r.todas !== false ? reglas.every(g => cumple(g, ctx, est)) : reglas.some(g => cumple(g, ctx, est))) return r;
  }
  return null;
}

// ------------------------------------------------------------------ respuestas
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** ¿Lo que mandó el cliente responde la pregunta? { ok, valor } */
export function leerRespuesta(pid, p, ev) {
  const texto = String(ev?.texto ?? '').trim();
  if (p.respuesta === 'opciones') {
    const ops = opcionesDe(pid, p);
    const porBoton = ev?.boton ? ops.find(o => o.id === ev.boton) : null;
    if (porBoton) return { ok: true, valor: porBoton.titulo, i: porBoton.i };
    const n = normal(texto);
    const o = (/^\d{1,2}$/.test(n) ? ops[Number(n) - 1] : null) ?? ops.find(x => normal(x.titulo) === n);
    return o ? { ok: true, valor: o.titulo, i: o.i } : { ok: false };
  }
  if (!texto) return { ok: false };
  if (p.respuesta === 'numero') { const x = numero(texto); return Number.isFinite(x) ? { ok: true, valor: String(x) } : { ok: false }; }
  if (p.respuesta === 'correo') { const c = texto.match(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}/)?.[0]; return c && CORREO.test(c) ? { ok: true, valor: c.toLowerCase() } : { ok: false }; }
  if (p.respuesta === 'telefono') { const d = texto.replace(/[^\d+]/g, ''); return d.replace(/\D/g, '').length >= 7 && d.replace(/\D/g, '').length <= 15 ? { ok: true, valor: d } : { ok: false }; }
  return { ok: true, valor: texto.slice(0, 500) };
}

// ------------------------------------------------------------------ disparadores
export function flujoPorPalabra(doc, texto) {
  const n = normal(texto); if (!n) return null;
  for (const f of doc.flujos) {
    if (f.disparador?.tipo !== 'palabra' || !f.inicio) continue;
    for (const w of f.disparador.palabras ?? []) {
      const x = normal(w); if (!x) continue;
      if (f.disparador.exacta ? n === x : (` ${n.replace(/[¡¿!?.,;:]/g, ' ')} `).includes(` ${x} `)) return f;
    }
  }
  return null;
}
export const flujoDeConversacion = doc => doc.flujos.find(f => f.disparador?.tipo === 'conversacion' && f.inicio) ?? null;
/** La pregunta (y su flujo) de un botón fl:<pregunta>:<k>. */
function preguntaDeBoton(doc, boton) {
  const m = /^fl:([\w-]+):\d+$/.exec(String(boton ?? '')); if (!m) return null;
  for (const f of doc.flujos) if (f.pasos[m[1]]?.tipo === 'pregunta') return { f, pid: m[1] };
  return null;
}

// ------------------------------------------------------------------ correr
/**
 * Lo que hace el bot con lo que pasó en el chat.
 * @param doc    el flujo (normalizado o no)
 * @param estado conversaciones.flujo_estado (o null)
 * @param ev     { tipo: 'mensaje', texto, boton } | { tipo: 'reloj' } (llegó la hora de un «Esperar»)
 * @param ctx    { ahora, abrir, canal, nombre, negocio, pagos: [{ titulo, detalle }], zona }
 * @returns { salidas: [{ texto, opciones?: [{ id, titulo }] }], humano: null | { equipo }, estado, hasta, recorrido: [ids de pasos] }
 *          estado null = el chat no sigue en ningún flujo; hasta = cuándo seguir (si quedó en un «Esperar»), en ms.
 */
export function avanzar(docCrudo, estado, ev, ctx = {}) {
  const doc = normalizarFlujo(docCrudo);
  const ahora = ctx.ahora ?? Date.now();
  const R = { salidas: [], humano: null, estado: estado ?? null, hasta: null, recorrido: [] };
  // si el chat sigue esperando algo con hora (un «Esperar», un «No responde en…»), esa hora no se pierde
  const fin = () => { if (R.estado?.hasta && !R.hasta) R.hasta = R.estado.hasta; return R; };
  const flujo = id => doc.flujos.find(f => f.id === id);
  const est = estado && typeof estado === 'object' ? { vars: {}, ...estado } : null;
  const vars = { ...(est?.vars ?? {}) };
  const base = { vars, msg: ev?.tipo === 'mensaje' ? String(ev.texto ?? '') : est?.msg ?? '', ultima: est?.ultima ?? '' };

  // corre desde un paso hasta que el flujo pide algo al cliente, espera o termina
  const correr = (f, pid) => {
    const e = { ...base };
    for (let n = 0; pid && n < MAX_SEGUIDOS; n++) {
      const p = f?.pasos[pid];
      if (!p) break;
      R.recorrido.push(pid);
      if (p.tipo === 'mensaje') { const t = rellenar(p.texto, ctx, e); if (t) R.salidas.push({ texto: t }); pid = p.sig; continue; }
      if (p.tipo === 'pagos') {
        const t = textoPagos(ctx.pagos);
        if (t) R.salidas.push({ texto: [rellenar(p.texto, ctx, e), t].filter(Boolean).join('\n\n') });
        pid = p.sig; continue;
      }
      if (p.tipo === 'condicion') { const r = ramaQueCumple(p, ctx, e); pid = r ? r.sig : p.sino; continue; }
      if (p.tipo === 'horario') { pid = abiertoAhora(p, ctx) ? p.sig : p.cerrado; continue; }
      if (p.tipo === 'ir') { const g = flujo(p.flujo); if (!g) break; f = g; pid = g.inicio; continue; }
      if (p.tipo === 'humano') {
        R.salidas.push({ texto: rellenar(p.texto, ctx, e) || HUMANO });
        R.humano = { equipo: p.equipo || '' };
        R.estado = null; return;
      }
      if (p.tipo === 'esperar') {
        if (!p.sig) break;
        const ms = Math.min(p.cantidad * (p.unidad === 'horas' ? 36e5 : 6e4), ESPERA_MAX_MIN * 6e4);
        R.hasta = ahora + ms;
        R.estado = { f: f.id, p: p.sig, espera: 'tiempo', desde: ahora, hasta: R.hasta, intentos: 0, vars: e.vars, msg: e.msg, ultima: e.ultima };
        return;
      }
      if (p.tipo === 'pregunta') {
        const ops = opcionesDe(pid, p);
        const t = rellenar(p.texto, ctx, e);
        R.salidas.push(ops.length ? { texto: t || 'Elige una opción:', opciones: ops.map(({ id, titulo }) => ({ id, titulo })) } : { texto: t || '¿Qué nos quieres contar?' });
        R.estado = { f: f.id, p: pid, espera: 'respuesta', desde: ahora, intentos: 0, vars: e.vars, msg: e.msg, ultima: e.ultima };
        // «No responde en…»: el servidor vuelve a mirar el chat a esa hora (bot-flujos)
        if (p.esperaMin) { R.hasta = ahora + p.esperaMin * 6e4; R.estado.hasta = R.hasta; }
        return;
      }
      break;
    }
    R.estado = null;   // terminó el flujo
  };
  const empezar = f => correr(f, f.inicio);

  // a dónde sigue una respuesta que sirve: el camino de su botón (si cada botón tiene el suyo) o «Respondió»
  const trasResponder = (f, q, r) => (q.respuesta === 'opciones' && q.ramificar ? q.opciones[r.i]?.sig ?? null : q.sig);

  if (ev?.tipo === 'reloj') {
    if (!est?.hasta || est.hasta > ahora || !flujo(est.f)) return fin();
    if (est.espera === 'tiempo') correr(flujo(est.f), est.p);
    else if (est.espera === 'respuesta') {
      // no respondió a tiempo: sigue por «No responde» (si ya no la tiene, el flujo termina)
      const q = flujo(est.f).pasos[est.p];
      correr(flujo(est.f), q?.tipo === 'pregunta' && q.esperaMin ? q.sinrespuesta : null);
    }
    return fin();
  }
  if (ev?.tipo !== 'mensaje') return fin();
  const texto = String(ev.texto ?? '');

  // 1. responde la pregunta que se le hizo
  const pregunta = est?.espera === 'respuesta' && ahora - (est.desde ?? 0) < ESPERA_RESPUESTA_MS ? flujo(est.f)?.pasos[est.p] : null;
  if (pregunta?.tipo === 'pregunta') {
    const r = leerRespuesta(est.p, pregunta, ev), f = flujo(est.f);
    // tocó (o escribió) un botón: su camino. Si no, una palabra de «Dice «…»». Si no, «Respondió» (texto, número…)
    if (r.ok && pregunta.respuesta === 'opciones') { vars[est.p] = r.valor; base.ultima = r.valor; correr(f, trasResponder(f, pregunta, r)); return fin(); }
    const w = !ev.boton && palabraDe(pregunta, texto);
    if (w) { vars[est.p] = texto.slice(0, 500); base.ultima = texto.slice(0, 500); correr(f, w.sig); return fin(); }
    if (r.ok) { vars[est.p] = r.valor; base.ultima = r.valor; correr(f, pregunta.sig); return fin(); }
    // tocó un botón de otra pregunta, o escribió una palabra de otro flujo: eso manda
    const otra = preguntaDeBoton(doc, ev.boton), kw = !otra && flujoPorPalabra(doc, texto);
    if (!otra && !kw && !PIDE_MENU.test(texto.trim())) {
      if (pregunta.invalida) { vars[est.p] = texto.slice(0, 500); base.ultima = texto.slice(0, 500); correr(flujo(est.f), pregunta.invalida); return fin(); }
      if ((est.intentos ?? 0) < 1) {
        const ops = opcionesDe(est.p, pregunta);
        R.salidas.push(ops.length ? { texto: REPETIR, opciones: ops.map(({ id, titulo }) => ({ id, titulo })) } : { texto: REPETIR_TEXTO[pregunta.respuesta] ?? REPETIR_TEXTO.texto });
        R.estado = { ...est, intentos: (est.intentos ?? 0) + 1, msg: base.msg };
        return fin();
      }
      R.estado = null; return fin();   // segunda respuesta que no sirve: el flujo termina y responde una persona
    }
  }
  // 2. un botón de una pregunta (aunque sea vieja)
  const b = preguntaDeBoton(doc, ev.boton);
  if (b) {
    const q = b.f.pasos[b.pid], r = leerRespuesta(b.pid, q, ev);
    if (r.ok) { vars[b.pid] = r.valor; base.ultima = r.valor; correr(b.f, trasResponder(b.f, q, r)); return fin(); }
  }
  // 3. una palabra que empieza un flujo
  const kw = flujoPorPalabra(doc, texto);
  if (kw) { empezar(kw); return fin(); }
  // 4. pide el menú: vuelve a empezar la conversación
  const conv = flujoDeConversacion(doc);
  if (conv && (ev.boton === 'menu' || PIDE_MENU.test(texto.trim()))) { empezar(conv); return fin(); }
  // 5. llega una conversación (nadie le escribió en 12 h y no está esperando un «Esperar»)
  if (conv && ctx.abrir && !(est?.espera === 'tiempo' && (est.hasta ?? 0) > ahora)) { empezar(conv); return fin(); }
  // nada que hacer: si esperaba una pregunta que ya caducó, se olvida
  if (est?.espera === 'respuesta' && !pregunta) R.estado = null;
  return fin();
}

// ------------------------------------------------------------------ revisar (lo que falta antes de publicar)
/** [{ f, p, error, texto }] — f y p dicen dónde está, para llevar al dueño ahí. ctx: { hayPagos } */
export function revisarFlujo(docCrudo, ctx = {}) {
  const doc = normalizarFlujo(docCrudo), P = [];
  const preguntas = new Set(doc.flujos.flatMap(f => Object.entries(f.pasos).filter(([, p]) => p.tipo === 'pregunta').map(([id]) => id)));
  if (!doc.flujos.length) P.push({ error: true, texto: 'Crea tu primer flujo.' });
  else if (!doc.flujos.some(f => f.disparador.tipo !== 'ninguno' && f.inicio)) P.push({ error: true, f: doc.flujos[0].id, texto: 'Ningún flujo empieza solo: ponle un disparador y al menos un paso.' });
  const conv = doc.flujos.filter(f => f.disparador.tipo === 'conversacion');
  if (conv.length > 1) P.push({ f: conv[1].id, texto: `Hay ${conv.length} flujos con «Llega una conversación»: solo corre el primero («${conv[0].nombre}»).` });
  for (const f of doc.flujos) {
    const donde = (pid, texto, error = true) => P.push({ f: f.id, p: pid, error, texto: `${f.nombre}: ${texto}` });
    if (f.disparador.tipo === 'palabra' && !f.disparador.palabras.length) P.push({ f: f.id, error: true, texto: `${f.nombre}: escribe las palabras que lo empiezan.` });
    if (f.disparador.tipo !== 'ninguno' && !f.inicio) P.push({ f: f.id, error: true, texto: `${f.nombre}: agrega el primer paso.` });
    for (const [pid, p] of Object.entries(f.pasos)) {
      const n = p.nombre || TIPOS[p.tipo];
      if (p.tipo === 'mensaje' && !p.texto.trim()) donde(pid, `«${n}» no tiene mensaje.`);
      if (p.tipo === 'pregunta') {
        if (!p.texto.trim()) donde(pid, `«${n}» no tiene la pregunta.`);
        const ops = p.opciones.map(o => o.titulo.trim()).filter(Boolean);
        if (p.respuesta === 'opciones' && !ops.length) donde(pid, `«${n}» no tiene opciones.`);
        if (p.respuesta === 'opciones' && ops.some(o => o.length > MAX_BOTON) && ops.length <= 3) donde(pid, `«${n}»: hay botones de más de ${MAX_BOTON} letras; WhatsApp los corta.`, false);
        if (new Set(ops.map(normal)).size < ops.length) donde(pid, `«${n}» tiene opciones repetidas.`, false);
        if (p.palabras.some(w => !w.palabras.length)) donde(pid, `«${n}»: escribe las palabras de «Si escribe…».`);
        if (p.respuesta === 'opciones' && p.ramificar) {
          const sueltos = p.opciones.filter(o => o.titulo.trim() && !o.sig).map(o => `«${o.titulo.trim()}»`);
          if (sueltos.length) donde(pid, `${sueltos.join(', ')} ${sueltos.length === 1 ? 'no lleva' : 'no llevan'} a ningún paso: toca el «+» debajo para decir qué hace el bot.`, false);
        }
      }
      if (p.tipo === 'horario' && !p.dias.length) donde(pid, `«${n}»: elige los días que atiendes.`);
      if (p.tipo === 'condicion') {
        if (!p.ramas.length) donde(pid, `«${n}» no tiene ramas.`);
        p.ramas.forEach((r, k) => {
          const buenas = r.reglas.filter(g => g.campo && (SIN_VALOR.includes(g.op) || g.valor.trim()));
          if (!buenas.length) donde(pid, `«${n}»: la rama «${r.nombre || k + 1}» no tiene condiciones completas.`);
          if (r.reglas.some(g => g.campo.startsWith('p:') && !preguntas.has(g.campo.slice(2)))) donde(pid, `«${n}»: la rama «${r.nombre || k + 1}» mira una pregunta que ya no existe.`);
        });
      }
      if (p.tipo === 'ir' && !p.flujo) donde(pid, `«${n}»: elige a qué flujo va.`);
      if (p.tipo === 'ir' && p.flujo === f.id) donde(pid, `«${n}» vuelve al inicio de este mismo flujo.`, false);
      if (p.tipo === 'pagos' && ctx.hayPagos === false) donde(pid, `«${n}»: todavía no tienes formas de pago (agrégalas en ese mismo paso).`);
      if (p.tipo === 'esperar' && !p.sig) donde(pid, `«${n}» no tiene nada después.`, false);
      if (/\[[^\]]{2,40}\]/.test(p.texto ?? '')) donde(pid, `«${n}» tiene datos entre [corchetes] por llenar.`, false);
    }
  }
  return P;
}

// ------------------------------------------------------------------ del menú de antes al flujo
/** Convierte el bot con menú (saludo + opciones, con submenús, pagos y «hablar con alguien») en un flujo que hace lo
 *  mismo: «Llega una conversación» → pregunta con las opciones, y cada botón lleva a lo suyo. */
export function menuAFlujo(bot) {
  const usados = new Set();
  const pasos = {};
  const nuevo = p => { const id = idNuevo(usados); usados.add(id); pasos[id] = p; return id; };
  const ops = (Array.isArray(bot?.opciones) ? bot.opciones : []).filter(o => String(o?.titulo ?? '').trim()).slice(0, MAX_OPCIONES);
  const accion = o => {
    const tipo = o.tipo ?? 'texto';
    if (tipo === 'pagos') return nuevo({ tipo: 'pagos', nombre: txt(o.titulo, 60), texto: '', sig: null });
    if (tipo === 'humano') return nuevo({ tipo: 'humano', nombre: txt(o.titulo, 60), equipo: '', texto: '' });
    if (tipo === 'submenu') {
      const hijos = (Array.isArray(o.opciones) ? o.opciones : []).filter(s => String(s?.titulo ?? '').trim()).slice(0, MAX_OPCIONES - 1);
      return preguntaConRamas(o.respuesta || 'Elige una opción:', o.titulo, hijos.map(s => ({ titulo: s.titulo, destino: nuevo({ tipo: 'mensaje', nombre: txt(s.titulo, 60), texto: s.respuesta ?? '', sig: null }) })));
    }
    return nuevo({ tipo: 'mensaje', nombre: txt(o.titulo, 60), texto: o.respuesta ?? '', sig: null });
  };
  const preguntaConRamas = (texto, nombre, lista) => {
    return nuevo({ tipo: 'pregunta', nombre: txt(nombre, 60), texto: txt(texto, 1000), respuesta: 'opciones', ramificar: true,
      opciones: lista.map(x => ({ titulo: txt(x.titulo, 24), sig: x.destino })), palabras: [], esperaMin: 0, sig: null, invalida: null, sinrespuesta: null });
  };
  const lista = ops.map(o => ({ titulo: String(o.titulo).trim(), destino: accion(o) }));
  const inicio = preguntaConRamas(bot?.saludo || '¡Hola! Gracias por escribir a {negocio}. ¿En qué te ayudamos?', 'Saludo y menú', lista);
  const f = { id: idNuevo(usados), nombre: 'Bienvenida', disparador: { tipo: 'conversacion' }, inicio, pasos };
  return normalizarFlujo({ v: 1, flujos: [f] });
}
