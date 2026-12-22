// «Configura tu bot»: el negocio contesta una pregunta a la vez y ve cuánto le falta. Aquí va lo que se puede
// probar sin pantalla (qué temas están listos, qué preguntar) y cómo se dibuja; los toques los atiende bot-flujo.js.
// Todo se guarda en lo de siempre (bots.conocimiento), así que también se puede editar a mano.

export const GIROS = [['comida', 'Comida'], ['salud', 'Salud'], ['belleza', 'Belleza'], ['tienda', 'Tienda'], ['servicios', 'Servicios'], ['otro', 'Otro']];
const EJEMPLOS = {
  comida: 'Pan de masa madre - $4.50\nCroissant $2.25\nPastel (8 porciones): $28',
  salud: 'Consulta general - $40\nLimpieza dental $35\nExamen de la vista: $25',
  belleza: 'Corte - $12\nUñas en gel $20\nTinte desde: $35',
  tienda: 'Camisa - $18\nZapatillas $45\nBolso de cuero: $60',
  servicios: 'Mudanza de un cuarto - $80\nVisita técnica $25\nFumigación de casa: $55',
  otro: 'Producto o servicio - $10\nOtro producto $25',
};
const FRECUENTES = {
  comida: ['¿Tienen opciones sin gluten o vegetarianas?', '¿Se puede pedir por encargo?', '¿Hacen pedidos para eventos?'],
  salud: ['¿Cómo agendo una cita?', '¿Cuánto dura la cita?', '¿Aceptan seguro?'],
  belleza: ['¿Cómo aparto una cita?', '¿Piden abono para reservar?', '¿Atienden sin cita?'],
  tienda: ['¿Aceptan cambios o devoluciones?', '¿Envían al interior?', '¿Tienen local para verlo?'],
  servicios: ['¿Cómo pido una cotización?', '¿Con cuánta anticipación se agenda?', '¿Dan factura?'],
  otro: ['¿Tienen estacionamiento?', '¿Dan factura?', '¿Con cuánta anticipación hay que pedir?'],
};
const lleno = v => String(v ?? '').trim().length > 0;

/** Los temas del asistente, en orden, con su resumen cuando ya están. */
export function temas(K, hayPagos = false) {
  const prods = (K.productos ?? []).filter(p => lleno(p.nombre)).length;
  const suc = (K.sucursales ?? []).find(s => lleno(s.horario) || lleno(s.direccion));
  const preg = (K.preguntas ?? []).filter(q => lleno(q.pregunta) && lleno(q.respuesta)).length;
  const d = K.delivery ?? {};
  return [
    { id: 'giro', nombre: 'Tu negocio', resumen: GIROS.find(g => g[0] === K.giro)?.[1] ?? '' },
    { id: 'productos', nombre: 'Qué vendes', resumen: prods ? `${prods} ${prods === 1 ? 'producto' : 'productos'}` : '' },
    { id: 'horario', nombre: 'Horario y lugar', resumen: suc ? (suc.horario || suc.direccion) : '' },
    { id: 'entregas', nombre: 'Entregas', resumen: d.hay === true ? 'Sí hacen' : d.hay === false ? 'No hacen' : '' },
    { id: 'pagos', nombre: 'Cómo te pagan', resumen: hayPagos ? 'Listo' : '' },
    { id: 'preguntas', nombre: 'Lo que te preguntan', resumen: preg ? `${preg} ${preg === 1 ? 'respuesta' : 'respuestas'}` : '' },
  ].map(t => ({ ...t, listo: !!t.resumen }));
}
/** El que toca: el elegido, o el primero que falta después de «desde». '' = ya no falta ninguno. */
export function siguiente(lista, desde = '', saltados = new Set()) {
  const i = lista.findIndex(t => t.id === desde);
  const orden = [...lista.slice(i + 1), ...lista.slice(0, i + 1)];
  return orden.find(t => !t.listo && t.id !== desde && !saltados.has(t.id))?.id ?? '';
}
export const frecuentes = K => (FRECUENTES[K.giro] ?? FRECUENTES.otro)
  .filter(p => !(K.preguntas ?? []).some(q => q.pregunta.trim().toLowerCase() === p.toLowerCase()));

/** Preguntas para probar el bot, sacadas de lo que ya le enseñaron. */
export function preguntasDePrueba(K, hayPagos = false) {
  const p = (K.productos ?? []).find(x => lleno(x.nombre));
  const q = (K.preguntas ?? []).find(x => lleno(x.pregunta));
  const lista = [
    p ? `¿Cuánto cuesta ${p.nombre.trim()}?` : '¿Cuánto cuesta?',
    '¿Hasta qué hora abren?',
    K.delivery?.hay != null ? '¿Hacen entregas?' : '',
    hayPagos ? '¿Cómo puedo pagar?' : '',
    q ? q.pregunta.trim() : '',
  ].filter(Boolean);
  return [...new Set(lista)].slice(0, 4);
}

/** El asistente en pantalla. tema: el abierto ('' = todo listo). C: utilidades del portal (I, esc, db). */
export function asistente(K, { C, tema, hayPagos, borrador = {}, leyendo = '' }) {
  const { I, esc } = C;
  const lista = temas(K, hayPagos), hechos = lista.filter(t => t.listo).length;
  const d = K.delivery ?? {}, suc = K.sucursales?.[0] ?? {};
  const seguir = (texto = 'Listo, seguir') => `<div class="guia__pie"><button type="button" class="btn btn--mini btn--tinta" data-guia-seguir>${texto}</button><button type="button" class="enlace-btn" data-guia-saltar>Saltar</button></div>`;
  const opciones = (ops, actual, dato) => `<div class="guia__opciones">${ops.map(([v, t]) => `<button type="button" ${dato}="${v}" aria-pressed="${v === actual}">${t}</button>`).join('')}</div>`;
  const CUERPO = {
    giro: () => `<h4>¿Qué tipo de negocio tienes?</h4>${opciones(GIROS, K.giro, 'data-guia-giro')}`,
    productos: () => `<h4>¿Qué vendes y a cuánto?</h4>
      <p>Escribe o pega una línea por producto, con su precio.</p>
      <textarea class="ed__texto" data-guia-campo="productos" rows="5" placeholder="${esc(EJEMPLOS[K.giro] ?? EJEMPLOS.otro)}" aria-label="Productos y precios">${esc(borrador.productos ?? '')}</textarea>
      <div class="guia__vista" id="guia-vista" aria-live="polite"></div>
      ${seguir('Agregar y seguir')}`,
    horario: () => `<h4>¿Cuándo atiendes y dónde estás?</h4>
      <input class="ed__input" data-guia-suc="horario" value="${esc(suc.horario ?? '')}" maxlength="160" placeholder="Ej.: lunes a sábado, 8 a. m. a 6 p. m." aria-label="Horario">
      <input class="ed__input" data-guia-suc="direccion" value="${esc(suc.direccion ?? '')}" maxlength="200" placeholder="Dirección, o «solo por WhatsApp»" aria-label="Dirección">
      ${seguir()}`,
    entregas: () => `<h4>¿Haces entregas o vas donde el cliente?</h4>
      <div class="guia__opciones"><button type="button" data-delivery="si" aria-pressed="${d.hay === true}">Sí</button><button type="button" data-delivery="no" aria-pressed="${d.hay === false}">No</button></div>
      ${d.hay === true ? [['zonas', 'Zonas (ej.: toda la ciudad)', 300], ['costo', 'Costo (ej.: $3.50, gratis desde $30)', 120], ['tiempo', 'Tiempo (ej.: 45 a 60 minutos)', 120]].map(([f, ph, max]) => `<input class="ed__input" data-k="delivery" data-f="${f}" value="${esc(d[f] ?? '')}" maxlength="${max}" placeholder="${ph}" aria-label="${ph}">`).join('') : ''}
      ${d.hay === null || d.hay === undefined ? '' : seguir()}`,
    pagos: () => hayPagos ? `<h4>Cómo te pagan</h4><p>Tu bot ya conoce tus formas de pago.</p>${seguir('Seguir')}`
      : `<h4>¿Cómo te pagan?</h4><p>Agrega Yappy, transferencia o efectivo: tu bot y tus cobros los usan.</p><div class="guia__pie"><a class="btn btn--mini btn--tinta" href="#/ajustes">Agregar formas de pago</a><button type="button" class="enlace-btn" data-guia-saltar>Saltar</button></div>`,
    preguntas: () => `<h4>¿Qué te preguntan mucho?</h4>
      <p>Toca una o escribe la tuya, y pon la respuesta.</p>
      <div class="guia__chips">${frecuentes(K).map(p => `<button type="button" data-guia-preg="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <input class="ed__input" data-guia-campo="pregunta" value="${esc(borrador.pregunta ?? '')}" maxlength="160" placeholder="La pregunta" aria-label="Pregunta">
      <textarea class="ed__texto" data-guia-campo="respuesta" rows="2" maxlength="600" placeholder="Tu respuesta" aria-label="Respuesta">${esc(borrador.respuesta ?? '')}</textarea>
      <div class="guia__pie"><button type="button" class="btn btn--mini btn--tinta" data-guia-guardar-preg>Enseñarle esta</button><button type="button" class="enlace-btn" data-guia-seguir>Ya está</button></div>`,
  };
  const listo = `<h4>${hechos === lista.length ? '¡Listo! Tu bot ya sabe lo principal' : 'Ya puedes probarlo'}</h4><p>Hazle una pregunta como la haría un cliente:</p>
    <div class="guia__chips">${preguntasDePrueba(K, hayPagos).map(q => `<button type="button" data-probar-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <div class="guia__pie"><button type="button" class="btn btn--mini btn--tinta" data-guia-publicar>Publicar cambios</button></div>`;

  return `<div class="guia">
    <div class="guia__avance"><b>Tu bot sabe ${hechos} de ${lista.length} cosas</b><span role="progressbar" aria-valuemin="0" aria-valuemax="${lista.length}" aria-valuenow="${hechos}"><i style="width:${Math.round(hechos / lista.length * 100)}%"></i></span></div>
    <div class="guia__temas">${lista.map(t => `<button type="button" data-guia="${t.id}" class="${t.listo ? 'listo' : ''}" aria-pressed="${t.id === tema}" title="${esc(t.resumen || 'Falta')}">${t.listo ? I.check : ''}<span>${t.nombre}</span></button>`).join('')}</div>
    <div class="guia__tarjeta">${(CUERPO[tema] ?? (() => listo))()}</div>
    <details class="guia__todo"${borrador.contar ? ' open' : ''}><summary>${I.rayo} O cuéntalo todo de una vez</summary>
      <p>Escribe como si le explicaras a alguien que empieza hoy: qué vendes, precios, horario, reglas. La IA lo ordena y tú eliges qué guardar.</p>
      <textarea class="ed__texto" data-guia-campo="contar" rows="5" maxlength="20000" placeholder="Somos una panadería en Obarrio. Abrimos de lunes a sábado de 7 a 6. El pan de masa madre cuesta $4.50…" aria-label="Cuéntale de tu negocio">${esc(borrador.contar ?? '')}</textarea>
      <div class="guia__pie"><button type="button" class="btn btn--mini btn--tinta" data-guia-contar${leyendo ? ' disabled' : ''}>${leyendo ? 'Leyendo…' : 'Que la IA lo ordene'}</button>
        <label class="btn btn--mini btn--suave">Subir archivo o foto<input type="file" data-guia-archivo multiple hidden></label></div>
    </details>
  </div>`;
}
