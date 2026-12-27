// El menú visto como lista (sin mapa): la lógica sobre bots.flujo, sin pantalla para poder probarla. Se dibuja en bot-lista.js.
// Un «lugar» es una salida: { p: '', clave: 'inicio' } es donde empieza el flujo; { p: id, clave: 'op:0' } es lo que pasa al
// tocar el primer botón de esa pregunta. Una «ruta» es la lista de lugares por donde se entró, como carpetas.
import { salidasDe, ponerDestino, idNuevo, idsDe, rellenar, textoPagos, opcionesDe, HUMANO, MAX_OPCIONES, MAX_PASOS } from './flujo-motor.js?v=4';

export const INICIO = { p: '', clave: 'inicio' };
const limpio = v => String(v ?? '').trim();

export const destinoDe = (f, lugar) => (lugar.p ? salidasDe(f.pasos[lugar.p]).find(s => s.clave === lugar.clave)?.destino ?? null : f.inicio ?? null);
const conectar = (f, lugar, id) => { if (lugar.p) ponerDestino(f.pasos[lugar.p], lugar.clave, id); else f.inicio = id; };
/** ¿Se abre en varios caminos? (botones con su propia respuesta, horario o condición) */
export const ramificado = p => p?.tipo === 'horario' || p?.tipo === 'condicion' || (p?.tipo === 'pregunta' && p.respuesta === 'opciones' && !!p.ramificar);
export const termina = p => p?.tipo === 'humano' || p?.tipo === 'ir';

/** Los pasos que pasan seguidos desde un lugar, hasta que termina o se abre en caminos. */
export function cadena(f, lugar) {
  const ids = [], vistos = new Set();
  let id = destinoDe(f, lugar);
  while (id && f.pasos[id] && !vistos.has(id)) {
    ids.push(id); vistos.add(id);
    const p = f.pasos[id];
    id = ramificado(p) || termina(p) ? null : p.sig;
  }
  return ids;
}
export function subarbol(f, id, L = []) {
  const p = f.pasos[id]; if (!p) return L;
  L.push(id); salidasDe(p).forEach(s => s.destino && subarbol(f, s.destino, L)); return L;
}

/** Lo que dice la etiqueta de una opción: qué pasa al llegar a ese paso. { clase, texto } */
export function resumen(doc, f, id) {
  const p = id && f.pasos[id];
  if (!p) return { clase: 'falta', texto: 'Falta la respuesta' };
  if (p.tipo === 'mensaje') {
    if (!limpio(p.texto)) return { clase: 'falta', texto: 'Falta el mensaje' };
    const luego = cadena(f, { p: id, clave: 'sig' }).map(x => f.pasos[x].tipo);
    return { clase: 'info', texto: luego.includes('humano') ? 'Envía info y pasa a una persona' : luego.includes('pregunta') ? 'Envía info y pregunta' : 'Envía info' };
  }
  if (p.tipo === 'pregunta') {
    if (ramificado(p)) { const n = p.opciones.length; return { clase: 'menu', texto: `Abre ${n} ${n === 1 ? 'opción' : 'opciones'}` }; }
    return { clase: 'dato', texto: p.respuesta === 'opciones' ? 'Hace una pregunta' : 'Pide un dato' };
  }
  if (p.tipo === 'humano') return { clase: 'persona', texto: 'Pasa a una persona' };
  if (p.tipo === 'pagos') return { clase: 'info', texto: 'Manda formas de pago' };
  if (p.tipo === 'horario') return { clase: 'dato', texto: 'Revisa tu horario' };
  if (p.tipo === 'esperar') return { clase: 'dato', texto: `Espera ${p.cantidad} ${p.unidad}` };
  if (p.tipo === 'ir') { const g = doc.flujos.find(x => x.id === p.flujo); return { clase: g ? 'menu' : 'falta', texto: g ? `Va a «${g.nombre}»` : 'Falta elegir a dónde va' }; }
  return { clase: 'dato', texto: 'Paso avanzado' };
}

// ------------------------------------------------------------------ cambios
/** Qué tipo de acción es un paso, para marcar el botón elegido. */
export const accionDe = p => (!p ? '' : p.tipo === 'pregunta' ? (ramificado(p) ? 'menu' : 'dato') : p.tipo);
function nuevo(accion, texto = '') {
  if (accion === 'mensaje') return { tipo: 'mensaje', nombre: '', texto, sig: null };
  if (accion === 'humano') return { tipo: 'humano', nombre: '', equipo: '', texto };
  if (accion === 'pagos') return { tipo: 'pagos', nombre: '', texto, sig: null };
  if (accion === 'horario') return { tipo: 'horario', nombre: '', dias: [1, 2, 3, 4, 5, 6], desde: '08:00', hasta: '18:00', sig: null, cerrado: null };
  const menu = accion === 'menu';
  return { tipo: 'pregunta', nombre: '', texto, respuesta: menu ? 'opciones' : 'texto', ramificar: menu,
    opciones: menu ? [{ titulo: '', sig: null }, { titulo: '', sig: null }] : [], palabras: [], esperaMin: 0, sig: null, invalida: null, sinrespuesta: null };
}
const lleno = (f, n = 1) => Object.keys(f.pasos).length + n > MAX_PASOS;
/** Pone un paso nuevo en un lugar vacío. Devuelve su id, o null si ya hay algo o no cabe. */
export function agregarPaso(doc, f, lugar, accion, texto = '') {
  if (destinoDe(f, lugar) || lleno(f)) return null;
  const id = idNuevo(idsDe(doc));
  f.pasos[id] = nuevo(accion, texto); conectar(f, lugar, id);
  return id;
}
/** ¿Cambiar de acción botaría algo más que el propio texto? Para preguntar antes. */
export function sePierde(f, lugar) {
  const id = destinoDe(f, lugar); if (!id) return 0;
  const p = f.pasos[id];
  return subarbol(f, id).length - 1 + (ramificado(p) && p.opciones?.some(o => limpio(o.titulo)) ? 1 : 0);
}
/** Cambia lo que pasa en un lugar; el texto ya escrito se conserva. */
export function cambiarAccion(doc, f, lugar, accion) {
  const id = destinoDe(f, lugar);
  if (!id) return agregarPaso(doc, f, lugar, accion);
  if (accionDe(f.pasos[id]) === accion) return id;
  const texto = f.pasos[id].texto ?? '';
  subarbol(f, id).forEach(x => delete f.pasos[x]); conectar(f, lugar, null);
  return agregarPaso(doc, f, lugar, accion, texto);
}
/** Quita el paso que está en ese lugar: lo que seguía sube; si tenía varios caminos, se van con él. */
export function quitarPaso(f, lugar) {
  const id = destinoDe(f, lugar); if (!id) return;
  const llenas = salidasDe(f.pasos[id]).filter(s => s.destino);
  const queda = llenas.length === 1 && !ramificado(f.pasos[id]) ? llenas[0].destino : null;
  const fuera = new Set(subarbol(f, id)); if (queda) subarbol(f, queda).forEach(x => fuera.delete(x));
  fuera.forEach(x => delete f.pasos[x]);
  conectar(f, lugar, queda);
}
export function agregarOpcion(p) {
  if (p.opciones.length >= MAX_OPCIONES) return -1;
  p.opciones.push({ titulo: '', sig: null }); return p.opciones.length - 1;
}
export function quitarOpcion(f, id, k) {
  const p = f.pasos[id], o = p?.opciones[k]; if (!o) return;
  if (o.sig) subarbol(f, o.sig).forEach(x => delete f.pasos[x]);
  p.opciones.splice(k, 1);
}
export function moverOpcion(f, id, k, m) {
  const L = f.pasos[id]?.opciones, j = k + m; if (!L || j < 0 || j >= L.length) return false;
  [L[k], L[j]] = [L[j], L[k]]; return true;
}
/** Copia un botón con todo lo que abre. Devuelve false si no cabe. */
export function duplicarOpcion(doc, f, id, k) {
  const p = f.pasos[id], o = p?.opciones[k]; if (!o || p.opciones.length >= MAX_OPCIONES) return false;
  const viejos = o.sig ? subarbol(f, o.sig) : [];
  if (lleno(f, viejos.length)) return false;
  const usados = idsDe(doc), nuevos = new Map();
  for (const x of viejos) { const n = idNuevo(usados); usados.add(n); nuevos.set(x, n); }
  for (const x of viejos) {
    const copia = JSON.parse(JSON.stringify(f.pasos[x])); delete copia.pos;
    salidasDe(copia).forEach(s => s.destino && ponerDestino(copia, s.clave, nuevos.get(s.destino) ?? null));
    f.pasos[nuevos.get(x)] = copia;
  }
  p.opciones.splice(k + 1, 0, { titulo: `${limpio(o.titulo).slice(0, 16)} (copia)`.trim(), sig: o.sig ? nuevos.get(o.sig) : null });
  return true;
}

// ------------------------------------------------------------------ dónde estoy
/** El nombre de un camino: el del botón, «Abierto», «Si escribe otra cosa»… */
export function nombreSalida(f, lugar) {
  const p = f.pasos[lugar.p]; if (!p) return 'Menú';
  if (lugar.clave.startsWith('op:')) { const k = Number(lugar.clave.slice(3)); return limpio(p.opciones[k]?.titulo) || `Opción ${k + 1}`; }
  if (lugar.clave === 'invalida') return 'Si escribe otra cosa';
  if (lugar.clave === 'sinrespuesta') return 'Si no responde';
  if (p.tipo === 'horario') return lugar.clave === 'cerrado' ? 'Si está cerrado' : 'Si está abierto';
  return salidasDe(p).find(s => s.clave === lugar.clave)?.etiqueta || 'Sigue';
}
/** La parte de la ruta que todavía existe (después de borrar o deshacer). */
export function limpiarRuta(f, ruta) {
  const buena = [];
  let lugar = INICIO;
  for (const h of ruta) {
    if (!cadena(f, lugar).includes(h.p) || !salidasDe(f.pasos[h.p]).some(s => s.clave === h.clave)) break;
    buena.push(h); lugar = h;
  }
  return buena;
}
/** La ruta de la pantalla donde está ese paso, o null si no está en este flujo. */
export function rutaA(f, id, lugar = INICIO, ruta = []) {
  for (const x of cadena(f, lugar)) {
    if (x === id) return ruta;
    for (const s of salidasDe(f.pasos[x])) {
      if (!s.destino || (s.clave === 'sig' && !ramificado(f.pasos[x]))) continue;
      const h = { p: x, clave: s.clave }, r = rutaA(f, id, h, [...ruta, h]);
      if (r) return r;
    }
  }
  return null;
}

// ------------------------------------------------------------------ el teléfono
/** La conversación que lleva justo a la pantalla que se está viendo: { hist, est, pausado }. */
export function vistaPrevia(doc, f, ruta, ctx = {}) {
  const dice = f.disparador?.tipo === 'palabra' ? f.disparador.palabras?.[0] || 'Hola' : 'Hola, buenas';
  const hist = [{ lado: 'out', texto: dice }];
  let pausado = false, ultimo = null;
  const texto = t => rellenar(t, ctx);
  const mostrar = id => {
    const p = f.pasos[id]; ultimo = { id, p };
    if (p.tipo === 'mensaje') { if (limpio(p.texto)) hist.push({ lado: 'in', texto: texto(p.texto) }); }
    else if (p.tipo === 'pregunta') {
      const ops = opcionesDe(id, p);
      hist.push({ lado: 'in', texto: texto(p.texto) || '…', ...(ops.length ? { opciones: ops } : {}) });
    } else if (p.tipo === 'pagos') hist.push({ lado: 'in', texto: [texto(p.texto), textoPagos(ctx.pagos)].filter(Boolean).join('\n\n') || 'Todavía no hay formas de pago.' });
    else if (p.tipo === 'humano') { pausado = true; hist.push({ lado: 'in', texto: texto(p.texto) || HUMANO }, { nota: 'Aquí te pasa el chat a ti y el bot se calla 12 horas.' }); }
    else if (p.tipo === 'esperar') hist.push({ nota: `El bot espera ${p.cantidad} ${p.unidad}.` });
    else if (p.tipo === 'ir') hist.push({ nota: `Aquí sigue en «${doc.flujos.find(x => x.id === p.flujo)?.nombre ?? '…'}».` });
  };
  let lugar = INICIO;
  for (const h of ruta) {
    for (const id of cadena(f, lugar)) { mostrar(id); if (id === h.p) break; }
    const p = f.pasos[h.p];
    if (h.clave.startsWith('op:')) hist.push({ lado: 'out', texto: nombreSalida(f, h) });
    else if (h.clave.startsWith('pal:')) hist.push({ lado: 'out', texto: p.palabras.find(w => 'pal:' + w.id === h.clave)?.palabras[0] || '…' });
    else if (h.clave === 'invalida') hist.push({ lado: 'out', texto: 'Tengo otra pregunta' });
    else hist.push({ nota: `${nombreSalida(f, h)}:` });
    lugar = h;
  }
  cadena(f, lugar).forEach(mostrar);
  // si lo que sigue es revisar el horario, se muestra lo que pasa mientras está abierto (para que no quede en blanco)
  while (ultimo?.p.tipo === 'horario' && ultimo.p.sig) {
    hist.push({ nota: 'En tu horario de atención:' });
    cadena(f, { p: ultimo.id, clave: 'sig' }).forEach(mostrar);
  }
  const ahora = ctx.ahora ?? Date.now();
  const est = ultimo?.p.tipo === 'pregunta' ? { f: f.id, p: ultimo.id, espera: 'respuesta', desde: ahora, hasta: ahora + 864e5, intentos: 0, vars: {}, msg: '' } : null;
  return { hist, est, pausado };
}
