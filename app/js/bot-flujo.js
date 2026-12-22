/* Bot de WhatsApp: una sola página en tres pasos, de arriba abajo, con el celular de prueba siempre al lado.
     1. ¿Cómo contesta tu bot? (con menú o con IA)
     2. Saludo (con menú) o lo que sabe la IA (con IA)
     3. Opciones del menú: una tarjeta por botón que se abre ahí mismo para editarla.
   Nada de vistas que cambiar ni paneles aparte: lo que se edita está donde se ve.
   Los cambios se guardan solos como borrador (en este navegador) y solo llegan a los clientes al «Publicar».
   Los datos son los de siempre (db.bot / db.guardarBot): no hay pasos que el servidor no sepa hacer. */
import { leerArchivoBot, lecturaLocal, ACEPTA, ACEPTA_CATALOGO, MAX_ARCHIVOS } from './archivo-bot.js?v=7';
import { menuAFlujo } from './flujo-motor.js?v=3';
import * as L from './bot-lienzo.js?v=4';     // el lienzo del bot con flujo (modo «menu»)
import * as G from './bot-guia.js?v=1';       // «Configura tu bot»: una pregunta a la vez (modo «ia»)
let C = null;               // utilidades del portal: db, I, esc, iniciales, aviso, dialogo, render, $, $$
let B = null;               // el bot que se está editando (borrador)
let sel = '';               // la tarjeta abierta: '' | 'op:i'
let subFoco = null;         // dentro de la tarjeta abierta, la opción de adentro que se está editando (para el celular)
let paso = {};              // estado del celular de prueba
let espera = 0, esperaBorrador = 0;
let historia = [], ultimoGuardado = 0;
let intro = false;          // primera configuración guiada (plantillas)
let abierto = false;        // el editor ya está en pantalla: un redibujo (p. ej. al guardar el borrador) no borra la prueba ni el deshacer
let convertido = false;     // el bot publicado todavía es el menú de antes: el lienzo muestra ese menú pasado a flujo
const conFlujo = () => !intro && B?.modo !== 'ia';
const abiertos = new Set(['productos']);   // «Lo que sabe tu bot»: secciones abiertas
let tema = null;                           // la pregunta abierta del asistente (null: la primera que falte)
const saltados = new Set(), borrador = {};   // las que se saltó y lo escrito sin guardar
const seguirGuia = () => { tema = G.siguiente(G.temas(B.conocimiento, !!C.db.textoPagos()), tema, saltados); };
let leyendo = '';                          // lo que la IA está leyendo («Enséñale a tu bot»), p. ej. «menu.pdf» (1 de 3)
let uso = null;                    // { usadas, tope } del bot con IA este mes
const cifra = n => Number(n).toLocaleString('en-US');
function usoTexto() {
  if (!uso) return 'Respuestas con IA este mes: …';
  if (!uso.tope) return 'El bot con IA está en los planes Negocio y Acompañado.';
  const pct = Math.min(100, Math.round(uso.usadas / uso.tope * 100));
  return `<span>Respuestas con IA este mes: <b>${cifra(uso.usadas)} de ${cifra(uso.tope)}</b></span><i class="ent__barra${pct >= 100 ? ' ent__barra--tope' : pct >= 80 ? ' ent__barra--alto' : ''}"><i style="width:${pct}%"></i></i>${pct >= 100 ? '<small>Llegaste al tope: hasta el mes que viene el bot contesta con su menú.</small>' : ''}`;
}
async function cargarUso() {
  try { uso = await C.db.usoIA(); } catch (_) { uso = null; }
  const el = C.$('#ent-uso'); if (el) el.innerHTML = usoTexto();
}

export const configurar = ctx => {
  C = ctx;
  L.configurar({
    C, bot: () => B, foto, problemas, hayCambios, convertido: () => convertido, aviso: (...a) => C.aviso(...a),
    cambio: (estructura = true) => cambio(estructura), dibujarLienzo, dibujarPanel: pintarPanel, dibujarTodo: dibujar,
  });
};
/** El borrador se guarda solo; aquí solo se avisa mientras se escribe (para no redibujar encima). */
export const haySinGuardar = () => !!document.activeElement?.closest?.('#flujo-bot input, #flujo-bot textarea');
export function salir() { abierto = false; clearTimeout(espera); guardarBorradorYa(); document.body.classList.remove('panel4-abierto'); }

// Qué pasa cuando el cliente toca un botón (en el orden en que más se usan)
const QUE_HACE = [['texto', 'Responde con un mensaje'], ['submenu', 'Muestra más opciones'], ['pagos', 'Manda tus formas de pago'], ['humano', 'Te pasa el chat']];
const ICO_TIPO = { texto: 'chat', submenu: 'base', pagos: 'pago', humano: 'soporte' };
const CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
const corto = (t, n = 70) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// ------------------------------------------------------------------ plantillas por tipo de negocio
const hum = { titulo: 'Hablar con alguien', tipo: 'humano', respuesta: '' }, pag = { titulo: 'Formas de pago', tipo: 'pagos', respuesta: '' };
const PLANTILLAS = [
  { id: 'panaderia', nombre: 'Panadería o repostería', ico: 'pan', saludo: '¡Hola! Gracias por escribir a {negocio} 🥐 ¿En qué te ayudamos?', opciones: [
    { titulo: 'Ver productos', tipo: 'submenu', respuesta: '¿Qué te provoca hoy?', opciones: [{ titulo: 'Pan del día', respuesta: 'Hoy tenemos: [lista de panes y precios].' }, { titulo: 'Pasteles', respuesta: 'Pasteles por encargo desde $[precio]. Dinos para cuántas personas y para qué fecha.' }] },
    { titulo: 'Hacer un pedido', tipo: 'texto', respuesta: '¡Con gusto! Dinos qué quieres, cuántas unidades y para qué fecha y hora.' },
    { titulo: 'Horario y ubicación', tipo: 'texto', respuesta: 'Abrimos de lunes a sábado de [hora] a [hora]. Estamos en [dirección]: [enlace de Google Maps]' }, pag, hum] },
  { id: 'restaurante', nombre: 'Restaurante o comida', ico: 'comida', saludo: '¡Hola! Bienvenido a {negocio} 🍽️ ¿Qué deseas hacer?', opciones: [
    { titulo: 'Ver el menú', tipo: 'texto', respuesta: 'Aquí está nuestro menú: [enlace o lista de platos y precios].' },
    { titulo: 'Pedir a domicilio', tipo: 'texto', respuesta: 'Escríbenos tu pedido y tu dirección, y te confirmamos el total y el tiempo de entrega.' },
    { titulo: 'Reservar mesa', tipo: 'texto', respuesta: 'Dinos para cuántas personas, qué día y a qué hora.' },
    { titulo: 'Horario', tipo: 'texto', respuesta: 'Abrimos de [día] a [día] de [hora] a [hora].' }, pag, hum] },
  { id: 'clinica', nombre: 'Clínica o consultorio', ico: 'salud', saludo: '¡Hola! Gracias por escribir a {negocio}. ¿En qué te podemos ayudar?', opciones: [
    { titulo: 'Agendar una cita', tipo: 'texto', respuesta: 'Con gusto. Escríbenos tu nombre, el servicio que necesitas y qué días te quedan bien.' },
    { titulo: 'Servicios y precios', tipo: 'submenu', respuesta: '¿Qué servicio te interesa?', opciones: [{ titulo: 'Consulta general', respuesta: 'La consulta general cuesta $[precio].' }, { titulo: 'Otro servicio', respuesta: 'Cuéntanos qué necesitas y te damos el precio.' }] },
    { titulo: 'Ubicación', tipo: 'texto', respuesta: 'Estamos en [dirección]: [enlace de Google Maps]' }, pag, hum] },
  { id: 'mudanzas', nombre: 'Mudanzas y transporte', ico: 'camion', saludo: '¡Hola! Gracias por escribir a {negocio} 🚚 ¿En qué te ayudamos?', opciones: [
    { titulo: 'Cotizar una mudanza', tipo: 'texto', respuesta: 'Con gusto. Cuéntanos qué vas a mudar, desde dónde, hacia dónde y para qué fecha. Te respondemos con el precio.' },
    { titulo: 'Zonas que cubrimos', tipo: 'texto', respuesta: 'Trabajamos en [zonas].' },
    { titulo: 'Fechas disponibles', tipo: 'texto', respuesta: 'Dinos la fecha que te interesa y te confirmamos si tenemos espacio.' }, pag, hum] },
  { id: 'taller', nombre: 'Taller o servicio técnico', ico: 'llave', saludo: '¡Hola! Gracias por escribir a {negocio} 🔧 ¿Qué necesitas?', opciones: [
    { titulo: 'Pedir una cotización', tipo: 'texto', respuesta: 'Cuéntanos qué le pasa, la marca y el modelo, y si puedes, mándanos una foto.' },
    { titulo: '¿Está listo mi trabajo?', tipo: 'texto', respuesta: 'Escríbenos tu nombre o el número de tu orden y te decimos cómo va.' },
    { titulo: 'Horario y ubicación', tipo: 'texto', respuesta: 'Abrimos de [día] a [día] de [hora] a [hora]. Estamos en [dirección].' }, pag, hum] },
  { id: 'tienda', nombre: 'Tienda o catálogo', ico: 'tienda', saludo: '¡Hola! Bienvenido a {negocio} 🛍️ ¿Qué buscas hoy?', opciones: [
    { titulo: 'Ver catálogo', tipo: 'texto', respuesta: 'Aquí está nuestro catálogo: [enlace o lista con precios].' },
    { titulo: 'Hacer un pedido', tipo: 'texto', respuesta: 'Escríbenos qué productos quieres y tu dirección, y te confirmamos el total.' },
    { titulo: 'Envíos', tipo: 'texto', respuesta: 'Enviamos a [zonas]. El envío cuesta $[precio] y llega en [tiempo].' }, pag, hum] },
];

// ------------------------------------------------------------------ borrador y publicación
const clave = () => `enlaza-bot-borrador-${C.db.negocio().id || 'demo'}`;
const comparable = b => JSON.stringify({ ...C.db.normalizarBot(b), activo: false });
const hayCambios = () => comparable(B) !== comparable(C.db.bot());
function leerBorrador() { try { return JSON.parse(localStorage.getItem(clave()) || 'null'); } catch (_) { return null; } }
function guardarBorradorYa() {
  clearTimeout(esperaBorrador);
  if (!B || !C) return;
  try {
    if (hayCambios()) { localStorage.setItem(clave(), JSON.stringify({ bot: B, fecha: Date.now() })); ultimoGuardado = Date.now(); }
    else localStorage.removeItem(clave());
  } catch (_) { /* sin almacenamiento: el borrador dura hasta recargar */ }
}
function guardarBorrador() { clearTimeout(esperaBorrador); esperaBorrador = setTimeout(() => { guardarBorradorYa(); pintarEstado(); }, 500); pintarEstado(true); }
// deshacer: una foto del bot antes de cada cambio (las letras se agrupan cada 2 s)
let ultimaFoto = 0;
function foto(agrupar = false) {
  if (agrupar && Date.now() - ultimaFoto < 2000) return;
  ultimaFoto = Date.now();
  historia.push(JSON.stringify(B)); if (historia.length > 40) historia.shift();
}

/** Lo que falta o conviene revisar, con dónde está (para llevar al usuario ahí). */
function problemas() {
  const { db } = C, P = [], b = db.normalizarBot(B);
  const corchete = t => /\[[^\]]{2,40}\]/.test(t || '');
  if (b.modo === 'ia') {
    if (db.textoConocimiento(b.conocimiento, b.info_ia).trim().length < 20) P.push({ error: true, sel: 'ia', texto: 'Enséñale a la IA sobre tu negocio: productos y precios, horario, delivery.' });
    if (b.conocimiento.productos.some(p => p.nombre.trim() && !p.precio.trim())) P.push({ sel: 'ia', texto: 'Hay productos sin precio: si te preguntan cuánto cuesta, la IA te pasará el chat.' });
    if (corchete(b.info_ia)) P.push({ sel: 'ia', texto: 'Hay datos entre [corchetes] en la información para la IA.' });
    const vencidas = b.conocimiento.memoria.filter(m => m.texto.trim() && db.promoVencida(m)).length;
    if (vencidas) P.push({ sel: 'ia', texto: `${vencidas === 1 ? 'Una promoción de la memoria ya venció' : `${vencidas} promociones de la memoria ya vencieron`}: la IA ya no la${vencidas === 1 ? '' : 's'} menciona. Quítala${vencidas === 1 ? '' : 's'} o cambia la fecha.` });
    return P;
  }
  if (B.flujo) return L.problemasDe(B.flujo, db.pagos().length > 0);
  if (!b.saludo.trim()) P.push({ error: true, sel: 'saludo', texto: 'Escribe el saludo.' });
  if (!b.opciones.length) P.push({ error: true, sel: 'saludo', texto: 'Agrega al menos una opción al menú.' });
  b.opciones.forEach((o, i) => {
    const n = o.titulo.trim() || `La opción ${i + 1}`;
    if (!o.titulo.trim()) P.push({ error: true, vacio: true, sel: `op:${i}`, texto: `La opción ${i + 1} no tiene nombre.` });
    if (o.tipo === 'texto' && !o.respuesta.trim()) P.push({ error: true, vacio: true, sel: `op:${i}`, texto: `«${n}» no tiene respuesta: el cliente se quedaría sin nada.` });
    if (o.tipo === 'pagos' && !db.pagos().length) P.push({ error: true, sel: `op:${i}`, texto: '«Formas de pago» está vacío: agrega tus cuentas en Ajustes o quita la opción.' });
    if (o.tipo === 'submenu') {
      if (!o.opciones.length) P.push({ error: true, sel: `op:${i}`, texto: `«${n}» muestra más opciones, pero no tiene ninguna.` });
      o.opciones.forEach((s, j) => { if (!s.titulo.trim() || !s.respuesta.trim()) P.push({ error: true, vacio: true, sel: `op:${i}:${j}`, texto: `Completa la opción ${i + 1}.${j + 1} dentro de «${n}».` }); });
    }
    if (corchete(o.respuesta) || o.opciones.some(s => corchete(s.respuesta))) P.push({ sel: `op:${i}`, texto: `«${n}» tiene datos entre [corchetes] por llenar.` });
  });
  if (corchete(b.saludo)) P.push({ sel: 'saludo', texto: 'El saludo tiene datos entre [corchetes] por llenar.' });
  if (b.opciones.length && !b.opciones.some(o => o.tipo === 'humano')) P.push({ sel: 'saludo', texto: 'Tu cliente no tiene cómo pedir hablar con una persona.', arreglo: 'humano' });
  return P;
}
const problemasDe = s => problemas().filter(p => p.sel === s || (s.split(':').length === 2 && p.sel.startsWith(s + ':')));

// ------------------------------------------------------------------ vista
export function vista() {
  const { db, I } = C;
  document.body.classList.remove('panel4-abierto');
  const pub = db.bot(), bor = leerBorrador();
  B = bor?.bot ? db.normalizarBot(bor.bot) : pub;
  B.activo = pub.activo;
  ultimoGuardado = bor?.fecha ?? 0;
  // el menú de antes se muestra pasado a flujo (llega a los clientes al publicar)
  convertido = !pub.flujo;
  // con IA, el flujo es el respaldo (si la IA no puede contestar o el cliente escribe «menú»)
  if (!B.flujo) B.flujo = menuAFlujo(B);
  if (!abierto) { L.reiniciar(); paso = {}; historia = []; subFoco = null; tema = null; saltados.clear(); }
  if (!elegido()) sel = '';
  abierto = true;
  // primera vez: bot apagado, sin borrador y con el menú de fábrica casi vacío
  let visto = false; try { visto = localStorage.getItem(`enlaza-bot-intro-${db.negocio().id || 'demo'}`) === '1'; } catch (_) { visto = true; }
  intro = !pub.activo && !bor && !visto && pub.opciones.filter(o => o.respuesta.trim()).length <= 1;
  return `<div class="cab-vista"><div><h1>Bot de WhatsApp</h1><p>Contesta solo cuando un cliente te escribe. Los cambios se guardan solos y llegan a tus clientes cuando publicas.</p></div>
      <label class="bot__encendido"><span id="bot-enc-txt">${pub.activo ? 'Encendido' : 'Apagado'}</span><button class="interruptor" role="switch" aria-checked="${pub.activo}" id="bot-activo" aria-label="Bot encendido"><i></i></button></label></div>
    <div class="flujo4" id="flujo-bot">
      <div class="flujo4__barra">
        <button type="button" class="btn btn--mini btn--suave" data-plantillas>${I.estrella} Plantillas</button>
        <button type="button" class="btn btn--mini btn--suave" data-limites>${I.reloj} Atención y gasto</button>
        <button type="button" class="btn btn--mini btn--suave" data-deshacer disabled title="Deshacer el último cambio">${I.deshacer} Deshacer</button>
        <span class="flujo4__estado" id="bot-estado" role="status"></span>
        <button type="button" class="flujo4__revisar" id="bot-revisar" hidden></button>
        <span class="flujo4__acc">
          <button type="button" class="btn btn--mini btn--suave" data-descartar hidden>Descartar cambios</button>
          <button type="button" class="btn btn--suave flujo4__probar" data-probar>${I.play} Probar</button>
          <button type="button" class="btn btn--tinta" id="bot-publicar" disabled>Publicar cambios</button>
        </span>
      </div>
      <div class="flujo4__cuerpo">
        <div class="flujo4__lienzo" id="lienzo"></div>
        <aside class="flujo4__panel" id="panel" aria-label="Así lo verá tu cliente"></aside>
      </div>
    </div>`;
}

// ------------------------------------------------------------------ la página en tres pasos
function marca(s) { const p = problemasDe(s); return p.some(x => x.error) ? '<i class="falta-dot falta-dot--error" title="Falta algo"></i>' : p.length ? '<i class="falta-dot falta-dot--aviso" title="Revisar"></i>' : ''; }
// dentro de una tarjeta abierta no se repite «falta el nombre / la respuesta»: eso ya se ve en los campos vacíos
function avisos(s, sinVacios = false) {
  const { esc } = C;
  const P = problemasDe(s).filter(p => !(sinVacios && p.vacio)).map(p => `<li class="${p.error ? 'error' : ''}">${esc(p.texto)}${p.arreglo ? ' <button type="button" class="enlace-btn" data-arreglo="humano">Agregarlo</button>' : ''}</li>`).join('');
  return P ? `<ul class="ed__avisos">${P}</ul>` : '';
}
function elegido() {
  const m = /^op:(\d+)$/.exec(sel); if (!m) return null;
  const o = B.opciones[+m[1]]; return o ? { o, i: +m[1] } : null;
}
const pasoBot = (n, id, titulo, ayuda, cuerpo) => `<section class="paso4" id="paso-${id}">
    <header class="paso4__cab"><i>${n}</i><div><h3>${titulo}</h3>${ayuda ? `<p>${ayuda}</p>` : ''}</div></header>
    <div class="paso4__cuerpo">${cuerpo}</div></section>`;

function guion() {
  const { db, I, esc } = C;
  const ia = B.modo === 'ia', puedeIA = db.permiteIA();
  const modo = `<div class="modo-bot" role="radiogroup" aria-label="Cómo contesta el bot">
      <button type="button" class="modo-bot__op" role="radio" aria-checked="${!ia}" data-modo="menu"><b>Con menú</b><span>Tu cliente toca botones y recibe lo que escribiste.</span></button>
      <button type="button" class="modo-bot__op" role="radio" aria-checked="${ia}" data-modo="ia"${puedeIA ? '' : ' disabled'}><b>Con IA</b><span>${puedeIA ? 'Entiende lo que escribe y contesta con tu información.' : 'En los planes Negocio y Acompañado.'}</span></button>
    </div>`;
  const reglas = `<details class="reglas4"><summary>${I.info} ¿Cuándo contesta el bot?</summary><ul class="ed__reglas">
      <li>Solo contesta cuando un cliente te escribe. Nunca escribe primero.</li>
      <li>${ia && B.conocimiento.limites.atento ? 'La IA sigue pendiente del chat: solo calla (12 horas) si tocas «Atender yo este chat», o un rato si alguien escribió hace menos de 15 minutos.' : 'Si tú respondiste ese chat en las últimas 12 horas, no se mete.'}</li>
      ${ia ? '<li>La IA contesta cada mensaje escrito; si no sabe algo, te pasa el chat.</li><li>Si la IA no puede contestar (por ejemplo, se acabaron las respuestas del mes) o el cliente escribe «menú», el bot sigue con tu flujo de «Con flujo».</li>' : '<li>El saludo con el menú sale una vez cada 12 horas por cliente; si escribe «menú», lo vuelve a ver.</li><li>El cliente también puede contestar con el número de la opción: 1, 2, 3…</li>'}
    </ul></details>`;
  const n = B.opciones.length, max = db.BOT_MAX_OPCIONES;
  if (ia) {
    return `<div class="guion4">
      ${pasoBot(1, 'modo', '¿Cómo contesta tu bot?', '', modo)}
      ${pasoBot(2, 'ia', 'Enséñale de tu negocio', 'La IA contesta solo con esto y tus formas de pago. Si le preguntan algo que no está aquí, te pasa el chat.', avisos('ia') + editorIA())}
      ${pasoBot(3, 'cotizar', 'Cotizar y cobrar', 'Cuando un cliente quiere comprar, la IA le arma la cotización con tus precios.', editorCotizar())}
      ${pasoBot(4, 'limites', 'Atención y gasto', 'Cuándo está pendiente, qué no contesta solo y cuánto puede gastar.', `<p class="sabe4">${resumenLimites()}</p><button type="button" class="btn btn--mini btn--suave" data-limites>${I.lapiz} Cambiar</button>`)}
      ${reglas}</div>`;
  }
  return `<div class="guion4">
    ${pasoBot(1, 'modo', '¿Cómo contesta tu bot?', '', modo)}
    ${pasoBot(2, 'saludo', 'Saludo', 'Es lo primero que recibe tu cliente. Debajo le sale el botón «Ver opciones» con tu menú.', `${avisos('saludo')}
      <textarea class="ed__texto ed__texto--bajo" id="ed-saludo" data-campo="saludo" rows="3" maxlength="900" placeholder="¡Hola! Gracias por escribir a {negocio}. ¿En qué te ayudamos?" aria-label="Saludo">${esc(B.saludo)}</textarea>
      <div class="ed__pie"><button type="button" class="enlace-btn" data-insertar="{negocio}" data-en="ed-saludo">+ Nombre del negocio</button><small class="ed__cuenta" data-cuenta-de="ed-saludo">${B.saludo.length} / 900</small></div>`)}
    ${pasoBot(3, 'menu', 'Opciones del menú', `Tu cliente toca una opción y el bot hace lo que elijas. <b>${n} de ${max}</b>`, opciones())}
    ${reglas}</div>`;
}

/** La lista de opciones: cada una es una tarjeta que se abre ahí mismo. */
function opciones() {
  const { db, I, esc } = C;
  const lleno = B.opciones.length >= db.BOT_MAX_OPCIONES;
  const ya = t => B.opciones.some(x => x.titulo.trim().toLowerCase() === t.toLowerCase());
  const sugs = db.BOT_SUGERENCIAS.map((s, k) => ((s.tipo === 'pagos' || s.tipo === 'humano') ? B.opciones.some(x => x.tipo === s.tipo) : ya(s.titulo)) ? ''
    : `<button type="button" class="sug" data-sug="${k}"${lleno ? ' disabled' : ''}>${I.mas} ${esc(s.titulo)}</button>`).join('');
  return `${B.opciones.length ? `${arbol()}<ol class="ops4">${B.opciones.map(tarjeta).join('')}</ol>` : '<p class="tenue">Todavía no hay opciones. Agrega la primera.</p>'}
    <button type="button" class="ops4__agregar" data-agregar${lleno ? ' disabled' : ''}>${I.mas} Agregar una opción</button>
    ${sugs ? `<div class="panel__sugs"><span>Ideas rápidas</span><div class="sugs">${sugs}</div></div>` : ''}`;
}
/** El árbol de solo vista: de dónde sale cada opción. Tocar una rama abre su tarjeta. */
const CORTO_TIPO = { texto: 'Responde', submenu: 'Más opciones', pagos: 'Formas de pago', humano: 'Te pasa el chat' };
function arbol() {
  const { I, esc } = C;
  const nodo = (s, num, titulo, tipo, clase = '') => `<button type="button" class="arbol4__nodo${clase}${sel === s.split(':').slice(0, 2).join(':') && (s.split(':').length === 2 || subFoco === +s.split(':')[2]) ? ' arbol4__nodo--sel' : ''}" data-sel="${s}" data-arbol>
      <span class="arbol4__num">${num}</span><b data-arbol-de="${s}">${esc(titulo) || '<span class="falta">Sin nombre</span>'}</b>${tipo ? `<small>${I[ICO_TIPO[tipo]]}${CORTO_TIPO[tipo]}</small>` : ''}${marca(s)}</button>`;
  const ramas = B.opciones.map((o, i) => `<li>${nodo(`op:${i}`, i + 1, o.titulo, o.tipo)}
      ${o.tipo === 'submenu' && o.opciones.length ? `<ul>${o.opciones.map((h, j) => `<li>${nodo(`op:${i}:${j}`, `${i + 1}.${j + 1}`, h.titulo, '', ' arbol4__nodo--sub')}</li>`).join('')}</ul>` : ''}</li>`).join('');
  return `<div class="arbol4" role="group" aria-label="Así se ramifica tu bot">
      <span class="arbol4__raiz">${I.wa}<span>Te escriben → ${B.modo === 'ia' ? 'contesta la IA; si escriben «menú»:' : 'saludo y «Ver opciones»'}</span></span>
      <ul class="arbol4__ramas">${ramas}</ul></div>`;
}
function resumen(o) {
  const { db, esc } = C;
  if (o.tipo === 'pagos') return db.pagos().length ? 'Manda tus formas de pago' : '<span class="falta">Manda tus formas de pago (no tienes ninguna)</span>';
  if (o.tipo === 'humano') return 'Te pasa el chat';
  if (o.tipo === 'submenu') { const k = o.opciones.length; return `Muestra ${k} ${k === 1 ? 'opción' : 'opciones'}`; }
  return o.respuesta.trim() ? esc(corto(o.respuesta, 90)) : '<span class="falta">Falta la respuesta</span>';
}
function tarjeta(o, i) {
  const { db, I, esc } = C;
  const abierta = sel === `op:${i}`, n = B.opciones.length;
  const cab = `<button type="button" class="op4__cab" data-sel="op:${i}" aria-expanded="${abierta}">
      <span class="op4__num">${i + 1}</span>
      <span class="op4__txt"><b data-titulo-de="${i}">${esc(o.titulo) || '<span class="falta">Sin nombre</span>'}</b><small>${I[ICO_TIPO[o.tipo]]}<span>${resumen(o)}</span></small></span>
      ${marca(`op:${i}`)}<span class="op4__flecha" aria-hidden="true">${CHEVRON}</span></button>`;
  if (!abierta) return `<li class="op4" data-i="${i}">${cab}</li>`;
  const tipos = QUE_HACE.map(([v, t]) => `<button type="button" class="tipo4" data-tipo-a="${i}:${v}" aria-pressed="${o.tipo === v}">${I[ICO_TIPO[v]]}${t}</button>`).join('');
  let que = '';
  if (o.tipo === 'texto') {
    que = `<label class="ed__campo"><span class="ed__etq">El bot le contesta</span><textarea class="ed__texto" id="ed-r" data-campo="respuesta" data-i="${i}" rows="3" maxlength="1000" placeholder="Ej.: Atendemos de lunes a sábado de 8:00 a. m. a 6:00 p. m.">${esc(o.respuesta)}</textarea></label>
      <div class="ed__pie"><button type="button" class="enlace-btn" data-insertar="{negocio}" data-en="ed-r">+ Nombre del negocio</button><small class="ed__cuenta" data-cuenta-de="ed-r">${o.respuesta.length} / 1000</small></div>`;
  } else if (o.tipo === 'pagos') {
    que = `<p class="ed__auto">${I.pago}<span>Le manda las formas de pago que tienes en <a href="#/ajustes">Ajustes</a>.${db.pagos().length ? ` Tienes ${db.pagos().length}.` : ' <b class="rojo">Todavía no agregaste ninguna.</b>'}</span></p>`;
  } else if (o.tipo === 'humano') {
    que = `<p class="ed__auto">${I.soporte}<span>Le contesta «${esc(db.BOT_HUMANO)}», te avisa en Inicio y el bot se calla 12 horas en ese chat.</span></p>`;
  } else {
    que = `<label class="ed__campo"><span class="ed__etq">Mensaje antes de las opciones</span><textarea class="ed__texto ed__texto--bajo" id="ed-r" data-campo="respuesta" data-i="${i}" rows="2" maxlength="900" placeholder="Ej.: ¿Sobre cuál servicio quieres información?">${esc(o.respuesta)}</textarea></label>
      <div class="ed__campo"><span class="ed__etq">Opciones que le aparecen (${o.opciones.length} de ${db.BOT_MAX_SUB})</span>
        <ol class="sub4">${o.opciones.map((s, j) => `<li class="sub4__fila"><span class="op4__num op4__num--sub">${i + 1}.${j + 1}</span>
          <div class="sub4__campos"><input class="ed__input" data-campo="titulo" data-i="${i}" data-j="${j}" value="${esc(s.titulo)}" maxlength="24" placeholder="Nombre de la opción" aria-label="Nombre de la opción ${i + 1}.${j + 1}">
            <textarea class="ed__texto ed__texto--bajo" data-campo="respuesta" data-i="${i}" data-j="${j}" rows="2" maxlength="1000" placeholder="Lo que contesta el bot" aria-label="Respuesta de la opción ${i + 1}.${j + 1}">${esc(s.respuesta)}</textarea></div>
          <span class="sub4__acc"><button type="button" class="icono-btn" data-mover-sub="${i}:${j}:-1"${j === 0 ? ' disabled' : ''} title="Subir" aria-label="Subir">${I.arriba}</button><button type="button" class="icono-btn" data-mover-sub="${i}:${j}:1"${j === o.opciones.length - 1 ? ' disabled' : ''} title="Bajar" aria-label="Bajar">${I.abajo}</button><button type="button" class="icono-btn" data-borrar-sub="${i}:${j}" title="Quitar" aria-label="Quitar">${I.cerrar}</button></span></li>`).join('')}</ol>
        <button type="button" class="ops4__agregar ops4__agregar--sub" data-mas-sub="${i}"${o.opciones.length >= db.BOT_MAX_SUB ? ' disabled' : ''}>${I.mas} Agregar una opción aquí</button>
        <small class="tenue">Al final le aparece también «Volver al menú».</small></div>`;
  }
  return `<li class="op4 op4--abierta" data-i="${i}">${cab}
    <div class="op4__cuerpo">${avisos(`op:${i}`, true)}
      <label class="ed__campo"><span class="ed__etq">Texto del botón</span><input class="ed__input" id="ed-t" data-campo="titulo" data-i="${i}" value="${esc(o.titulo)}" maxlength="24" placeholder="Ej.: Horario"><small class="ed__cuenta" data-cuenta-de="ed-t">${o.titulo.length} / 24</small></label>
      <div class="ed__campo"><span class="ed__etq">Cuando lo toca, el bot…</span><div class="tipos4" role="group" aria-label="Qué hace el bot">${tipos}</div></div>
      ${que}
      <div class="op4__pie">
        <button type="button" class="icono-btn" data-mover="${i}:-1"${i === 0 ? ' disabled' : ''} title="Subir" aria-label="Subir">${I.arriba}</button>
        <button type="button" class="icono-btn" data-mover="${i}:1"${i === n - 1 ? ' disabled' : ''} title="Bajar" aria-label="Bajar">${I.abajo}</button>
        <button type="button" class="icono-btn" data-duplicar="${i}"${n >= db.BOT_MAX_OPCIONES ? ' disabled' : ''} title="Duplicar" aria-label="Duplicar">${I.copiar}</button>
        <button type="button" class="icono-btn op4__borrar" data-borrar="${i}" title="Eliminar" aria-label="Eliminar">${I.basura}</button>
        <button type="button" class="btn btn--mini btn--tinta" data-cerrar-op>Listo</button>
      </div>
    </div></li>`;
}

/** Cotizaciones con IA: tres preguntas de «elige una», sus reglas y un ejemplo de lo que recibe el cliente. */
function editorCotizar() {
  const { db, esc } = C;
  const K = B.conocimiento, c = K.cotizar;
  const elegir = (campo, etiqueta, actual, opciones) => `<div class="ed__campo"><span class="ed__etq">${etiqueta}</span>
    <div class="modo-bot cot4__ops" role="radiogroup" aria-label="${etiqueta}">${opciones.map(([v, titulo, ayuda]) =>
      `<button type="button" class="modo-bot__op" role="radio" aria-checked="${actual === v}" data-cotizar="${campo}:${v}"><b>${titulo}</b><span>${ayuda}</span></button>`).join('')}</div></div>`;
  const activo = elegir('activo', '¿Quieres que la IA cotice?', c.activo ? 'si' : 'no', [
    ['no', 'No', 'La IA responde preguntas. Las cotizaciones las haces tú.'],
    ['si', 'Sí', 'La IA arma la cotización con tus productos y precios.']]);
  if (!c.activo) return activo;
  const prod = K.productos.find(p => p.nombre.trim() && db.precioFijo(p.precio) !== null);
  const nombre = prod ? prod.nombre.trim() : 'Tu producto', precio = prod ? db.precioFijo(prod.precio) : 10;
  const sola = c.envio === 'sola';
  const vista = sola
    ? `<p class="cot4__burbuja"><b>Cotización #12</b><br>- 2 × ${esc(nombre)}: ${db.dineroExacto(precio * 2)}<br><b>Total: ${db.dineroExacto(precio * 2)}</b></p>
       <p class="cot4__botones"><span>Aceptar</span><span>Rechazar</span><span>Tengo una duda</span></p>`
    : `<p class="cot4__burbuja">¡Listo! Estamos preparando tu cotización y te la mandamos por aquí.</p>
       <p class="ent__ayuda">A ti te sale en «Hoy toca» con los productos y el total, lista para mandar.</p>`;
  return `${activo}
    ${prod ? '' : '<p class="cot4__falta">Primero agrega productos con su precio en el paso 2. Sin precios, la IA no puede cotizar.</p>'}
    ${elegir('envio', 'Antes de que le llegue al cliente', c.envio, [
      ['revisar', 'Yo la reviso', 'Te la deja lista y tú la mandas.'],
      ['sola', 'Se manda sola', 'El cliente la recibe al momento.']])}
    ${sola ? `<label class="ed__campo"><span class="ed__etq">Se manda sola solo hasta (opcional)</span>
      <input class="ed__input" type="number" min="0" step="0.01" inputmode="decimal" data-k="cotizar" data-f="tope" value="${c.tope || ''}" placeholder="Sin límite. Ej.: 100">
      <span class="ent__ayuda">Si pasa de ese monto, te la deja para revisar.</span></label>` : ''}
    ${elegir('cobrar', 'Cuando el cliente toca «Aceptar»', c.cobrar ? 'si' : 'no', [
      ['no', 'Yo coordino', 'Te avisamos y sigues tú.'],
      ['si', 'Mandarle el cobro', 'Le llega al momento, con tus formas de pago.']])}
    ${c.cobrar && !db.textoPagos() ? '<p class="cot4__falta">Agrega tus formas de pago en Ajustes para que sepa dónde pagarte.</p>' : ''}
    <label class="ed__campo"><span class="ed__etq">¿Algo que la IA deba saber para cotizar? (opcional)</span>
      <textarea class="ed__texto" data-k="cotizar" data-f="reglas" rows="3" maxlength="2000" placeholder="Ej.: Pide la fecha antes de cotizar. Los pedidos para hoy son hasta las 3 p. m. Los diseños especiales los cotizo yo.">${esc(c.reglas)}</textarea></label>
    <div class="cot4__vista"><span class="ed__etq">Así lo recibe tu cliente</span>${vista}</div>
    <p class="ent__ayuda">El total lo suma el sistema con tus precios. Si algo no cuadra (un descuento o un precio que no está en tu lista), no se manda: te la deja para revisar.</p>`;
}

/** «Lo que sabe tu bot» (modo IA): productos, sucursales, delivery, preguntas, tono y otros datos. */
function editorIA() {
  const { db, I, esc } = C;
  const K = B.conocimiento, d = K.delivery;
  const campo = (k, n, f, ph, max, clase = '') => `<input class="ed__input${clase}" data-k="${k}" data-n="${n}" data-f="${f}" value="${esc(K[k][n][f])}" maxlength="${max}" placeholder="${ph}" aria-label="${ph}">`;
  const quitar = (k, n) => `<button type="button" class="icono-btn ent__quitar" data-k-quitar="${k}:${n}" aria-label="Quitar">${I.cerrar}</button>`;
  const seccion = (id, titulo, cuenta, cuerpo) => `<details class="ent" data-ent="${id}"${abiertos.has(id) ? ' open' : ''}><summary><b>${titulo}</b>${cuenta ? `<small>${cuenta}</small>` : ''}</summary><div class="ent__cuerpo">${cuerpo}</div></details>`;
  const nProd = K.productos.filter(p => p.nombre.trim()).length, nSuc = K.sucursales.filter(s => s.nombre.trim() || s.direccion.trim()).length, nPreg = K.preguntas.filter(q => q.pregunta.trim()).length;
  const prods = K.productos.map((p, n) => `<div class="ent__fila ent__fila--prod">${campo('productos', n, 'nombre', 'Producto o servicio', 80)}${campo('productos', n, 'precio', 'Precio', 20, ' ent__precio')}${campo('productos', n, 'detalle', 'Detalle (opcional)', 160, ' ent__detalle')}${quitar('productos', n)}</div>`).join('');
  const sucs = K.sucursales.map((s, n) => `<div class="ent__fila ent__fila--suc">${campo('sucursales', n, 'nombre', 'Nombre (ej.: Obarrio)', 60)}${campo('sucursales', n, 'direccion', 'Dirección', 200)}${campo('sucursales', n, 'horario', 'Horario (ej.: lun a sáb 8 a. m. a 6 p. m.)', 160)}${campo('sucursales', n, 'mapa', 'Enlace de Google Maps (opcional)', 300)}${quitar('sucursales', n)}</div>`).join('');
  const pregs = K.preguntas.map((q, n) => `<div class="ent__fila ent__fila--preg">${campo('preguntas', n, 'pregunta', 'Pregunta (ej.: ¿Tienen estacionamiento?)', 160)}<textarea class="ed__texto" data-k="preguntas" data-n="${n}" data-f="respuesta" rows="2" maxlength="600" placeholder="Respuesta" aria-label="Respuesta">${esc(q.respuesta)}</textarea>${quitar('preguntas', n)}</div>`).join('');
  const nMem = K.memoria.filter(m => m.texto.trim()).length;
  const mems = K.memoria.map((m, n) => `<div class="ent__fila ent__fila--mem">
      <select class="ed__input ent__tipo" data-k="memoria" data-n="${n}" data-f="tipo" aria-label="Tipo">${db.TIPOS_MEMORIA.map(([v, t]) => `<option value="${v}"${m.tipo === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
      ${campo('memoria', n, 'texto', m.tipo === 'regla' ? 'Ej.: Los pasteles se piden con 2 días de anticipación' : m.tipo === 'promocion' ? 'Ej.: 2x1 en croissants los martes' : 'Ej.: Tenemos estacionamiento para clientes', 400)}
      ${m.tipo === 'promocion' ? `<label class="ent__vence"><span>Hasta</span><input type="date" class="ed__input" data-k="memoria" data-n="${n}" data-f="vence" value="${esc(m.vence)}" aria-label="Válida hasta">${db.promoVencida(m) ? '<b class="ent__vencida">Vencida</b>' : ''}</label>` : ''}${quitar('memoria', n)}</div>`).join('');
  // lo que ya sabe, en una línea (las promociones vencidas no cuentan)
  const vig = K.memoria.filter(m => m.texto.trim() && !db.promoVencida(m));
  const cuenta = (n, uno, varios) => n ? `<b>${n} ${n === 1 ? uno : varios}</b>` : '';
  const sabe = [cuenta(nProd, 'producto', 'productos'), cuenta(vig.filter(m => m.tipo === 'regla').length, 'regla', 'reglas'), cuenta(vig.filter(m => m.tipo === 'promocion').length, 'promoción', 'promociones'),
    cuenta(vig.filter(m => m.tipo === 'dato').length, 'dato', 'datos'), cuenta(nPreg, 'pregunta', 'preguntas'), cuenta(nSuc, 'sucursal', 'sucursales'), d.hay !== null ? '<b>delivery</b>' : ''].filter(Boolean);
  const subir = `<div class="subir4 subir4--grande${leyendo ? ' subir4--leyendo' : ''}" id="subir-zona">
      <label class="subir4__zona" for="bot-archivo">${I.subir || I.mas}<span><b>${leyendo ? `Leyendo ${esc(leyendo)}…` : 'Enséñale a tu bot con tus documentos'}</b><small>${leyendo ? 'La IA está sacando lo que le sirve al bot. Puede tardar unos segundos.' : `Catálogo, lista de precios, menú, reglas o promociones. PDF, Word, Excel, CSV, JSON, fotos o texto; hasta ${MAX_ARCHIVOS} archivos a la vez. Tú eliges qué guardar.`}</small></span>${leyendo ? '' : '<span class="btn btn--tinta btn--mini subir4__boton">Elegir archivos</span>'}</label>
      <input type="file" id="bot-archivo" accept="${ACEPTA}" multiple hidden${leyendo ? ' disabled' : ''}></div>
    <p class="sabe4">${sabe.length ? `Tu bot ya sabe: ${sabe.join(' · ')}` : 'Todavía no sabe nada de tu negocio. Sube un documento o escríbelo abajo.'}</p>`;
  const dv = (f, ph, max) => `<input class="ed__input" data-k="delivery" data-f="${f}" value="${esc(d[f])}" maxlength="${max}" placeholder="${ph}" aria-label="${ph}">`;
  const pideUbicacion = typeof K.chat?.ubicacion === 'boolean' ? K.chat.ubicacion : d.hay === true;
  const delivery = `<div class="ent__si-no" role="radiogroup" aria-label="¿Haces entregas?"><button type="button" role="radio" data-delivery="si" aria-checked="${d.hay === true}">Sí, hacemos entregas</button><button type="button" role="radio" data-delivery="no" aria-checked="${d.hay === false}">No hacemos entregas</button></div>
    ${d.hay === true ? `<div class="ent__delivery">${dv('zonas', 'Zonas (ej.: toda la ciudad, San Miguelito y Costa del Este)', 300)}${dv('costo', 'Costo (ej.: $3.50, gratis desde $30)', 120)}${dv('tiempo', 'Tiempo (ej.: 45 a 60 minutos)', 120)}${dv('minimo', 'Pedido mínimo (opcional)', 120)}</div>` : ''}`;
  const hayPagos = !!db.textoPagos();
  tema ??= G.siguiente(G.temas(K, hayPagos));
  return `${G.asistente(K, { C, tema, hayPagos, borrador, leyendo })}
    <p class="ent__uso" id="ent-uso" aria-live="polite">${usoTexto()}</p>
    <details class="ent ent--todo" data-ent="todo"${abiertos.has('todo') ? ' open' : ''}><summary><b>Ver y editar todo a mano</b></summary><div class="ent__cuerpo">${subir}
    ${seccion('productos', 'Productos y precios', nProd ? `${nProd}` : '', `<div class="ent__lista">${prods}</div>
      <div class="ent__acc"><button type="button" class="btn btn--mini btn--suave" data-k-mas="productos"${K.productos.length >= db.BOT_MAX_PRODUCTOS ? ' disabled' : ''}>${I.mas} Agregar producto</button><button type="button" class="enlace-btn" data-pegar-productos>Pegar una lista</button>
        <label class="btn btn--mini btn--suave ent__catalogo${leyendo ? ' ent__catalogo--no' : ''}" title="PDF, Word, Excel, CSV o JSON">${I.subir} Subir catálogo<input type="file" id="bot-catalogo" accept="${ACEPTA_CATALOGO}" multiple hidden${leyendo ? ' disabled' : ''}></label></div>
      <p class="ent__ayuda">Sube tu catálogo en PDF, Word, Excel, CSV o JSON: sacamos los productos con su precio y tú eliges cuáles agregar.</p>`)}
    ${seccion('sucursales', 'Sucursales y horario', nSuc ? `${nSuc}` : '', `<div class="ent__lista">${sucs}</div>
      <div class="ent__acc"><button type="button" class="btn btn--mini btn--suave" data-k-mas="sucursales"${K.sucursales.length >= db.BOT_MAX_SUCURSALES ? ' disabled' : ''}>${I.mas} Agregar sucursal</button></div>`)}
    ${seccion('delivery', 'Delivery', d.hay === true ? 'Sí' : d.hay === false ? 'No' : '', delivery)}
    ${seccion('preguntas', 'Preguntas frecuentes', nPreg ? `${nPreg}` : '', `<div class="ent__lista">${pregs}</div>
      <div class="ent__acc"><button type="button" class="btn btn--mini btn--suave" data-k-mas="preguntas"${K.preguntas.length >= db.BOT_MAX_PREGUNTAS ? ' disabled' : ''}>${I.mas} Agregar pregunta</button></div>`)}
    ${seccion('memoria', 'Memoria del negocio', nMem ? `${nMem}` : '', `<p class="ent__ayuda">Reglas, promociones y datos que la IA debe recordar al contestar. Las promociones con fecha dejan de usarse solas cuando vencen.</p>
      <div class="ent__lista">${mems}</div>
      <div class="ent__acc"><button type="button" class="btn btn--mini btn--suave" data-k-mas="memoria"${K.memoria.length >= db.BOT_MAX_MEMORIA ? ' disabled' : ''}>${I.mas} Agregar a la memoria</button></div>`)}
    <div class="ed__campo"><span class="ed__etq">Cómo habla con tus clientes</span>
      <div class="ent__si-no" role="radiogroup" aria-label="Tono"><button type="button" role="radio" data-tono="cercano" aria-checked="${K.tono === 'cercano'}">Cercano: tutea, cálido</button><button type="button" role="radio" data-tono="formal" aria-checked="${K.tono === 'formal'}">Formal: trata de usted</button></div></div>
    <div class="ed__campo"><span class="ed__etq">Botones para que el cliente elija</span>
      <div class="ent__si-no" role="radiogroup" aria-label="Botones para elegir"><button type="button" role="radio" data-chat="botones:si" aria-checked="${K.chat?.botones !== false}">Sí, con botones</button><button type="button" role="radio" data-chat="botones:no" aria-checked="${K.chat?.botones === false}">No, solo texto</button></div></div>
    <div class="ed__campo"><span class="ed__etq">Pedir la ubicación con botón</span>
      <div class="ent__si-no" role="radiogroup" aria-label="Pedir la ubicación con botón"><button type="button" role="radio" data-chat="ubicacion:si" aria-checked="${pideUbicacion}">Sí</button><button type="button" role="radio" data-chat="ubicacion:no" aria-checked="${!pideUbicacion}">No</button></div>
      <p class="ent__ayuda">Para entregas o visitas. Sale en WhatsApp, Telegram y el chat de tu página.</p></div>
    <label class="ed__campo"><span class="ed__etq">Otros datos (políticas, garantías, citas, lo que no cabe arriba)</span>
      <textarea class="ed__texto ed__texto--alto" id="ed-ia" data-campo="info_ia" rows="5" maxlength="6000" placeholder="Ej.: Los pedidos de pasteles se hacen con 2 días de anticipación. Aceptamos devoluciones hasta 7 días con factura.">${esc(B.info_ia)}</textarea></label>
    <div class="ed__pie"><small class="ed__cuenta" data-cuenta-de="ed-ia">${B.info_ia.length} / 6000</small></div></div></details>`;
}

// ------------------------------------------------------------------ la primera vez: plantillas
function bienvenida() {
  const { I, esc } = C;
  return `<div class="intro">
    <span class="intro__ico">${I.bot}</span>
    <h2>Arma tu bot en un minuto</h2>
    <p>Elige tu tipo de negocio y te dejamos un bot listo para ajustar. Nada llega a tus clientes hasta que lo publiques.</p>
    <div class="intro__tipos">${PLANTILLAS.map(p => `<button type="button" class="intro__tipo" data-plantilla="${p.id}"><span class="intro__emoji" aria-hidden="true">${I[p.ico]}</span><b>${esc(p.nombre)}</b><small>${p.opciones.slice(0, 3).map(o => esc(o.titulo)).join(' · ')}</small></button>`).join('')}</div>
    <div class="intro__otras"><button type="button" class="btn btn--suave" data-plantilla="cero">Empezar desde cero</button></div>
  </div>`;
}

// ------------------------------------------------------------------ el celular (siempre al lado)
function pintarPanel() {
  const { I } = C;
  const p = C.$('#panel'); if (!p) return;
  if (conFlujo()) { p.innerHTML = L.panel(); C.$$('textarea', p).forEach(crecer); return L.pintarCelular(); }
  p.innerHTML = `<div class="panel4__vista panel4__vista--fijo">
      <header><b>Así lo verá tu cliente</b><span class="panel4__botones"><button type="button" class="btn btn--mini btn--suave" data-reiniciar>Reiniciar</button><button type="button" class="panel4__cerrar icono-btn" data-cerrar-panel aria-label="Cerrar">${I.cerrar}</button></span></header>
      <div class="cel" id="cel"></div>
      <p class="nota" id="cel-ayuda"></p>
    </div>`;
  mostrarEnCelular();
}

// ------------------------------------------------------------------ dibujar
const crecer = t => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; };
function dibujarLienzo() {
  const l = C.$('#lienzo'); if (!l) return;
  const fl = conFlujo(), raiz = C.$('#flujo-bot');
  if (fl) L.antes();
  raiz?.classList.toggle('flujo4--fl', fl);
  raiz?.classList.toggle('flujo4--oscuro', fl && L.esOscuro());
  l.innerHTML = intro ? bienvenida() : fl ? L.lienzo() : guion();
  if (fl) L.despues();
  C.$$('textarea', l).forEach(crecer);
  if (!uso && C.$('#ent-uso')) cargarUso();
}
function dibujar() { dibujarLienzo(); pintarPanel(); pintarEstado(); }

function pintarEstado(escribiendo = false) {
  const { $ } = C;
  const est = $('#bot-estado'); if (!est) return;
  const cambios = hayCambios(), P = problemas(), errores = P.filter(p => p.error).length;
  const pub = $('#bot-publicar'); if (pub) pub.disabled = !cambios;
  const desc = C.$('[data-descartar]'); if (desc) desc.hidden = !cambios;
  const des = C.$('[data-deshacer]'); if (des) des.disabled = !historia.length;
  est.className = 'flujo4__estado' + (cambios ? ' flujo4__estado--borrador' : '');
  est.innerHTML = escribiendo ? '<i></i>Guardando borrador…'
    : cambios ? `<i></i>Borrador guardado${ultimoGuardado ? ` ${hace(ultimoGuardado)}` : ''} · <b>sin publicar</b>`
    : `<i></i>${C.db.bot().activo ? 'Publicado: es lo que ven tus clientes' : 'Al día. El bot está apagado'}`;
  const rev = $('#bot-revisar');
  if (rev) { rev.hidden = !P.length; rev.className = 'flujo4__revisar' + (errores ? ' flujo4__revisar--error' : ''); rev.textContent = errores ? `${errores} ${errores === 1 ? 'cosa falta' : 'cosas faltan'}` : `${P.length} por revisar`; }
}
const hace = t => { const s = (Date.now() - t) / 1000; return s < 50 ? 'hace un momento' : s < 3600 ? `hace ${Math.round(s / 60)} min` : 'antes'; };

// El celular sigue lo que se está editando: el saludo, la opción abierta y, adentro, la que se escribe.
function mostrarEnCelular() {
  if (conFlujo()) return L.pintarCelular();
  if (B.modo === 'ia' && paso.ia) return pintarCelular();   // no borrar la prueba con la IA
  nuevaCharla();
  const e = elegido();
  const f = e ? C.db.filasBot(B).find(x => x.id === `op-${e.i}`) : null;
  if (f) {
    responder(f.id, f.titulo);
    const hijo = subFoco !== null && f.hijos?.find(h => h.id === `op-${e.i}-${subFoco}`);
    if (hijo) responder(hijo.id, hijo.titulo);
  }
  pintarCelular();
}
const refrescarLuego = () => { clearTimeout(espera); espera = setTimeout(mostrarEnCelular, 250); };

// ------------------------------------------------------------------ cambios
function cambio(estructura = true) {
  guardarBorrador();
  if (estructura) dibujar();
}
/** Ir a un paso o abrir una opción. alternar: si ya estaba abierta, se cierra. */
function elegir(s, alternar = false) {
  if (s.startsWith('fl:')) return L.elegir(s);
  if (s === 'inicio' || s === 'saludo' || s === 'ia') {
    const p = C.$(`#paso-${s === 'inicio' ? 'modo' : s}`); if (!p) return;
    p.scrollIntoView({ block: 'center', behavior: 'smooth' });
    C.$('textarea', p)?.focus({ preventScroll: true });
    return;
  }
  const m = /^op:(\d+)(?::(\d+))?$/.exec(s); if (!m) return;
  const op = `op:${m[1]}`;
  sel = alternar && sel === op ? '' : op;
  subFoco = m[2] !== undefined ? +m[2] : null;
  dibujarLienzo(); mostrarEnCelular();
  if (!sel) return;
  C.$(`.op4[data-i="${m[1]}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  let campo = C.$('#ed-t');
  if (subFoco !== null) {
    const t = C.$(`.sub4 [data-j="${subFoco}"][data-campo="titulo"]`);
    campo = t && t.value ? C.$(`.sub4 [data-j="${subFoco}"][data-campo="respuesta"]`) : t;
  }
  if (campo && (subFoco !== null || !campo.value)) campo.focus({ preventScroll: true });
}
function agregar(base) {
  const { db, aviso } = C;
  if (B.opciones.length >= db.BOT_MAX_OPCIONES) return aviso(`Caben hasta ${db.BOT_MAX_OPCIONES} opciones en el menú de WhatsApp`);
  foto();
  const x = JSON.parse(JSON.stringify({ titulo: '', tipo: 'texto', respuesta: '', opciones: [], ...base }));
  if (x.tipo === 'submenu' && !x.opciones.length) x.opciones.push({ titulo: '', respuesta: '' });
  // «Hablar con alguien» va al final; lo demás, antes de él
  const k = B.opciones.findIndex(o => o.tipo === 'humano');
  const pos = x.tipo !== 'humano' && k >= 0 ? k : B.opciones.length;
  B.opciones.splice(pos, 0, x);
  guardarBorrador(); pintarEstado();
  sel = ''; elegir(`op:${pos}`);
}
function cambiarTipo(i, tipo) {
  const x = B.opciones[i]; if (!x || x.tipo === tipo) return;
  foto(); x.tipo = tipo;
  if (tipo === 'submenu' && !x.opciones.length) x.opciones.push({ titulo: '', respuesta: '' });
  if (tipo === 'pagos' && !x.titulo) x.titulo = 'Formas de pago';
  if (tipo === 'humano' && !x.titulo) x.titulo = 'Hablar con alguien';
  cambio();
}
function usarPlantilla(id) {
  const { db, aviso } = C;
  try { localStorage.setItem(`enlaza-bot-intro-${db.negocio().id || 'demo'}`, '1'); } catch (_) { /* nada */ }
  intro = false; sel = '';
  if (id !== 'cero') {
    const p = PLANTILLAS.find(x => x.id === id); if (!p) return;
    foto();
    B = db.normalizarBot({ ...B, modo: 'menu', saludo: p.saludo, opciones: JSON.parse(JSON.stringify(p.opciones)) });
    B.flujo = menuAFlujo(B); L.reiniciar();
    aviso('Listo. Cambia lo que está entre [corchetes] por tus datos y publica cuando quieras.');
  }
  cambio();
}
function elegirPlantillas() {
  const { dialogo, esc, I } = C;
  dialogo('Usar una plantilla', `<p>Reemplaza ${B.modo === 'ia' ? 'el saludo y las opciones' : 'tus flujos'} del borrador. Lo publicado no cambia hasta que publiques.</p>
    <div class="intro__tipos intro__tipos--dialogo">${PLANTILLAS.map(p => `<label class="intro__tipo"><input type="radio" name="plantilla" value="${p.id}" required><span class="intro__emoji" aria-hidden="true">${I[p.ico]}</span><b>${esc(p.nombre)}</b><small>${p.opciones.slice(0, 3).map(o => esc(o.titulo)).join(' · ')}</small></label>`).join('')}</div>`,
  datos => { if (!datos.plantilla) return 'Elige un tipo de negocio'; usarPlantilla(datos.plantilla); }, 'Usar plantilla');
}

function publicar() {
  const { db, aviso, dialogo } = C;
  const errores = problemas().filter(p => p.error);
  const activo = db.bot().activo;
  if (errores.length && activo) {
    elegir(errores[0].sel);
    return aviso(`Antes de publicar: ${errores[0].texto.charAt(0).toLowerCase()}${errores[0].texto.slice(1)}`, true);
  }
  const hacer = () => {
    const limpio = { ...B, activo, opciones: B.opciones.filter(o => o.titulo || o.respuesta || o.tipo !== 'texto').map(o => ({ ...o, opciones: o.opciones.filter(s => s.titulo || s.respuesta) })) };
    B = db.guardarBot(limpio); convertido = false;
    try { localStorage.removeItem(clave()); } catch (_) { /* nada */ }
    historia = []; ultimoGuardado = 0;
    if (!elegido()) sel = '';
    aviso(activo ? 'Publicado: tus clientes ya ven estos cambios' : `Guardado. ${errores.length ? 'Completa lo que falta para encenderlo.' : 'Enciéndelo arriba cuando quieras.'}`);
    dibujar();
  };
  if (!activo) return hacer();
  dialogo('Publicar los cambios', '<p>El bot está encendido: desde ahora tus clientes recibirán estos mensajes. ¿Publicamos?</p>', () => { hacer(); }, 'Publicar');
}

// ------------------------------------------------------------------ eventos
export function iniciar() {
  const { db, $, aviso, render } = C;
  const raiz = $('#flujo-bot'); if (!raiz) return;
  dibujar();
  const remedir = () => C.$$('#flujo-bot textarea').forEach(crecer);
  document.fonts?.ready.then(remedir); setTimeout(remedir, 600);
  const reloj = setInterval(() => { if (!C.$('#flujo-bot')) return clearInterval(reloj); pintarEstado(); }, 30000);

  raiz.addEventListener('click', e => {
    if (e.target.closest('#cel') && !(conFlujo() && e.target.closest('[data-fl-cel-op], [data-fl-cel-lista], [data-fl-cel-cerrar], [data-fl-cel-saltar]'))) return;
    const t = e.target.closest('[data-sel], [data-fl-sel], button'); if (!t) return;
    const d = t.dataset;
    if (conFlujo() && L.click(t)) return;
    if (d.masSub !== undefined) {
      const i = +d.masSub, x = B.opciones[i]; if (!x || x.opciones.length >= db.BOT_MAX_SUB) return;
      foto(); x.opciones.push({ titulo: '', respuesta: '' }); guardarBorrador(); pintarEstado();
      sel = ''; return elegir(`op:${i}:${x.opciones.length - 1}`);
    }
    if (d.sel !== undefined) return elegir(d.sel, !t.hasAttribute('data-arbol'));   // en el árbol, siempre abre
    if (t.hasAttribute('data-cerrar-op')) { sel = ''; subFoco = null; dibujarLienzo(); return mostrarEnCelular(); }
    if (t.hasAttribute('data-cerrar-panel')) { document.body.classList.remove('panel4-abierto'); return; }
    if (t.hasAttribute('data-probar')) {
      document.body.classList.add('panel4-abierto');
      if (conFlujo()) { L.probar(); dibujarLienzo(); return pintarPanel(); }
      paso = {}; nuevaCharla(); return pintarCelular();
    }
    if (d.plantilla) return usarPlantilla(d.plantilla);
    if (t.hasAttribute('data-plantillas')) return elegirPlantillas();
    if (t.hasAttribute('data-agregar')) return agregar({});
    if (t.hasAttribute('data-deshacer')) { const f = historia.pop(); if (!f) return; B = JSON.parse(f); if (!elegido()) sel = ''; guardarBorrador(); return dibujar(); }
    if (t.hasAttribute('data-descartar')) {
      return C.dialogo('Descartar los cambios', '<p>Se borra el borrador y vuelves a lo que está publicado.</p>', () => {
        try { localStorage.removeItem(clave()); } catch (_) { /* nada */ }
        B = db.bot(); historia = []; ultimoGuardado = 0; if (!elegido()) sel = ''; dibujar(); aviso('Cambios descartados');
      }, 'Descartar');
    }
    if (t.id === 'bot-publicar') return publicar();
    if (t.id === 'bot-revisar') { const p = problemas()[0]; if (p) elegir(p.sel); return; }
    if (d.arreglo === 'humano') return agregar(hum);
    if (d.insertar) {
      const campo = (d.en && C.$('#' + d.en)) || C.$('.op4--abierta .ed__texto'); if (!campo) return;
      const a = campo.selectionStart ?? campo.value.length;
      campo.setRangeText(d.insertar, a, campo.selectionEnd ?? a, 'end'); campo.dispatchEvent(new Event('input', { bubbles: true })); return campo.focus();
    }
    if (d.kMas) {
      const k = d.kMas, vacio = { productos: { nombre: '', precio: '', detalle: '' }, sucursales: { nombre: '', direccion: '', horario: '', mapa: '' }, preguntas: { pregunta: '', respuesta: '' }, memoria: { tipo: 'dato', texto: '', vence: '' } }[k];
      if (!vacio) return; foto(); B.conocimiento[k].push(vacio); abiertos.add(k); cambio();
      if (k === 'memoria') return C.$(`[data-k="memoria"][data-n="${B.conocimiento.memoria.length - 1}"][data-f="texto"]`)?.focus();
      const filas = C.$$(`[data-k="${k}"][data-f]`); return filas.length && filas[filas.length - (k === 'productos' ? 3 : k === 'sucursales' ? 4 : 2)]?.focus();
    }
    if (d.kQuitar) { const [k, n] = d.kQuitar.split(':'); foto(); B.conocimiento[k]?.splice(+n, 1); return cambio(); }
    if (d.delivery) { foto(); B.conocimiento.delivery.hay = d.delivery === 'si'; abiertos.add('delivery'); return cambio(); }
    if (d.cotizar) {
      const [k, v] = d.cotizar.split(':'); foto();
      B.conocimiento.cotizar[k] = k === 'envio' ? v : v === 'si'; return cambio();
    }
    if (d.tono) { foto(); B.conocimiento.tono = d.tono === 'formal' ? 'formal' : 'cercano'; return cambio(); }
    if (d.chat) { const [k, v] = d.chat.split(':'); foto(); (B.conocimiento.chat ||= { botones: true, ubicacion: null })[k] = v === 'si'; return cambio(); }
    if (t.hasAttribute('data-pegar-productos')) return pegarProductos();
    if (t.hasAttribute('data-limites')) return cuidado();
    if (d.guia) { tema = d.guia; saltados.delete(d.guia); return dibujarLienzo(); }
    if (d.guiaGiro) {
      foto(); B.conocimiento.giro = d.guiaGiro;
      if (!B.conocimiento.limites.rubro && ['comida', 'salud'].includes(d.guiaGiro)) B.conocimiento.limites.rubro = d.guiaGiro;   // lo que se cuida, según el negocio
      seguirGuia(); return cambio();
    }
    if (t.hasAttribute('data-guia-saltar')) { saltados.add(tema); seguirGuia(); return dibujarLienzo(); }
    if (t.hasAttribute('data-guia-seguir')) return guiaSeguir();
    if (d.guiaPreg) { borrador.pregunta = d.guiaPreg; dibujarLienzo(); return C.$('[data-guia-campo="respuesta"]')?.focus(); }
    if (t.hasAttribute('data-guia-guardar-preg')) return guiaPregunta(borrador.pregunta, borrador.respuesta) && (borrador.pregunta = borrador.respuesta = '', cambio(), aviso('Aprendido. Puedes agregar otra.'));
    if (t.hasAttribute('data-guia-contar')) {
      const texto = String(borrador.contar ?? '').trim();
      if (texto.length < 15) return aviso('Cuéntale un poco más de tu negocio.', true);
      // una frase por línea: así también se entiende sin IA (la demostración)
      return procesarArchivos([new File([texto.replace(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/g, '\n')], 'lo que escribiste.txt', { type: 'text/plain' })]);
    }
    if (t.hasAttribute('data-guia-publicar')) return C.$('#bot-publicar')?.click();
    if (d.probarQ) { document.body.classList.add('panel4-abierto'); return preguntarIA(d.probarQ); }
    if (d.modo && t.closest('.modo-bot')) {
      if (t.disabled || B.modo === d.modo) return;
      foto(); B.modo = d.modo; sel = ''; paso = {};
      if (B.modo !== 'ia' && !B.flujo) B.flujo = menuAFlujo(B);
      L.reiniciar(); return cambio();
    }
    if (d.sug !== undefined) return agregar(db.BOT_SUGERENCIAS[+d.sug]);
    if (d.tipoA) { const [i, ti] = d.tipoA.split(':'); return cambiarTipo(+i, ti); }
    if (d.mover) {
      const [i, m] = d.mover.split(':').map(Number), j = i + m; if (j < 0 || j >= B.opciones.length) return;
      foto(); [B.opciones[i], B.opciones[j]] = [B.opciones[j], B.opciones[i]]; sel = `op:${j}`; subFoco = null; cambio();
      // el foco sigue en la flecha (o en la otra, si ya llegó al borde)
      return (C.$(`.op4--abierta [data-mover="${j}:${m}"]:not(:disabled)`) || C.$(`.op4--abierta [data-mover="${j}:${-m}"]`))?.focus();
    }
    if (d.moverSub) {
      const [i, j, m] = d.moverSub.split(':').map(Number), L = B.opciones[i]?.opciones, k = j + m;
      if (!L || k < 0 || k >= L.length) return;
      foto(); [L[j], L[k]] = [L[k], L[j]]; sel = `op:${i}`; subFoco = k; return cambio();
    }
    if (d.borrarSub) { const [i, j] = d.borrarSub.split(':').map(Number); foto(); B.opciones[i].opciones.splice(j, 1); sel = `op:${i}`; subFoco = null; return cambio(); }
    if (d.duplicar !== undefined) {
      const i = +d.duplicar; if (B.opciones.length >= db.BOT_MAX_OPCIONES) return aviso(`Caben hasta ${db.BOT_MAX_OPCIONES} opciones`);
      foto(); const copia = JSON.parse(JSON.stringify(B.opciones[i])); copia.titulo = (copia.titulo + ' (copia)').slice(0, 24);
      B.opciones.splice(i + 1, 0, copia); sel = `op:${i + 1}`; subFoco = null; return cambio();
    }
    if (d.borrar !== undefined) {
      const i = +d.borrar, x = B.opciones[i]; if (!x) return;
      const borrar = () => { foto(); B.opciones.splice(i, 1); sel = ''; subFoco = null; cambio(); aviso('Opción eliminada. Puedes deshacerlo.'); };
      if (!(x.tipo === 'submenu' && x.opciones.some(s => s.titulo || s.respuesta))) return borrar();
      return C.dialogo(`Eliminar «${corto(x.titulo || `Opción ${i + 1}`, 30)}»`, `<p>Se elimina con las ${x.opciones.length} ${x.opciones.length === 1 ? 'opción' : 'opciones'} que tiene adentro.</p>`, () => { borrar(); }, 'Eliminar');
    }
    if (t.hasAttribute('data-reiniciar')) { paso = {}; nuevaCharla(); return pintarCelular(); }
  });
  raiz.addEventListener('toggle', e => {
    const ent = e.target.dataset?.ent; if (ent) { if (e.target.open) abiertos.add(ent); else abiertos.delete(ent); }
  }, true);
  // «Sube tu catálogo»: elegir el archivo o soltarlo encima de la zona
  raiz.addEventListener('change', e => {
    if ((e.target.id === 'bot-archivo' || e.target.id === 'bot-catalogo' || e.target.hasAttribute?.('data-guia-archivo')) && e.target.files?.length) procesarArchivos(e.target.files);
    else if (e.target.dataset?.k === 'memoria' && e.target.dataset.f === 'vence') cambio();
  });
  raiz.addEventListener('dragover', e => { const z = e.target.closest?.('#subir-zona'); if (!z || leyendo) return; e.preventDefault(); z.classList.add('subir4--encima'); });
  raiz.addEventListener('dragleave', e => { e.target.closest?.('#subir-zona')?.classList.remove('subir4--encima'); });
  raiz.addEventListener('drop', e => {
    const z = e.target.closest?.('#subir-zona'); if (!z) return;
    e.preventDefault(); z.classList.remove('subir4--encima');
    const f = e.dataTransfer?.files; if (f?.length && !leyendo) procesarArchivos(f);
  });

  // escribir: cambia el borrador sin redibujar (no se pierde el foco)
  raiz.addEventListener('input', e => {
    const t = e.target, k = t.dataset.k;
    if (conFlujo() && t.closest('#panel') && L.entrada(t)) return;
    if (t.dataset.guiaCampo) {
      borrador[t.dataset.guiaCampo] = t.value;
      if (t.dataset.guiaCampo === 'productos') verProductos();
      return;
    }
    if (t.dataset.guiaSuc) {
      foto(true);
      (B.conocimiento.sucursales[0] ??= { nombre: '', direccion: '', horario: '', mapa: '' })[t.dataset.guiaSuc] = t.value;
      return cambio(false);
    }
    if (k && !t.closest('#cel')) {
      foto(true);
      if (k === 'delivery') B.conocimiento.delivery[t.dataset.f] = t.value;
      else if (k === 'cotizar') B.conocimiento.cotizar[t.dataset.f] = t.dataset.f === 'tope' ? Math.max(0, Number(t.value) || 0) : t.value;
      else { const fila = B.conocimiento[k]?.[+t.dataset.n]; if (fila) fila[t.dataset.f] = t.value; }
      if (t.tagName === 'TEXTAREA') crecer(t);
      // el tipo y la fecha cambian lo que se ve en la fila (la fecha, «Vencida»)
      if (k === 'memoria' && (t.dataset.f === 'tipo' || t.dataset.f === 'vence')) {
        const fila = B.conocimiento.memoria[+t.dataset.n]; if (fila && fila.tipo !== 'promocion') fila.vence = '';
        return cambio(t.dataset.f === 'tipo');
      }
      return cambio(false);
    }
    const campo = t.dataset.campo; if (!campo || t.closest('#cel')) return;
    foto(true);
    if (campo === 'saludo') B.saludo = t.value;
    else if (campo === 'info_ia') B.info_ia = t.value;
    else {
      const i = +t.dataset.i, o = B.opciones[i]; if (!o) return;
      if (t.dataset.j !== undefined) o.opciones[+t.dataset.j][campo] = t.value; else o[campo] = t.value;
      // el nombre en la cabecera de la tarjeta, mientras se escribe
      if (campo === 'titulo' && t.dataset.j === undefined) { const b = C.$(`[data-titulo-de="${i}"]`); if (b) b.textContent = t.value || 'Sin nombre'; }
      if (campo === 'titulo') { const a = C.$(`[data-arbol-de="op:${i}${t.dataset.j !== undefined ? ':' + t.dataset.j : ''}"]`); if (a) a.textContent = t.value || 'Sin nombre'; }
    }
    if (t.tagName === 'TEXTAREA') crecer(t);
    const cuenta = t.id && C.$(`[data-cuenta-de="${t.id}"]`); if (cuenta) cuenta.textContent = `${t.value.length} / ${t.maxLength}`;
    cambio(false);
    if (campo !== 'info_ia') refrescarLuego();
  });
  // dentro de una opción con más opciones: el celular muestra la que se está escribiendo
  raiz.addEventListener('focusin', e => {
    const t = e.target; if (t.closest('#cel')) return;
    const d = t.dataset; if (d.i === undefined || `op:${d.i}` !== sel) return;
    const j = d.j === undefined ? null : +d.j;
    if (j === subFoco) return;
    subFoco = j; mostrarEnCelular();
  });

  // encender / apagar (encenderlo publica lo que está en pantalla)
  $('#bot-activo').addEventListener('click', () => {
    if (!db.bot().activo) {
      const err = problemas().find(p => p.error);
      if (err) { elegir(err.sel); return aviso(`Para encenderlo: ${err.texto.charAt(0).toLowerCase()}${err.texto.slice(1)}`, true); }
      const limpio = { ...B, activo: true, opciones: B.opciones.filter(o => o.titulo || o.respuesta || o.tipo !== 'texto') };
      B = db.guardarBot(limpio); convertido = false;
      try { localStorage.removeItem(clave()); } catch (_) { /* nada */ }
      aviso('Bot encendido con tus últimos cambios'); return render();
    }
    db.guardarBot({ ...db.bot(), activo: false });   // apagar no publica el borrador
    B.activo = false; guardarBorradorYa();
    aviso('Bot apagado'); render();
  });
  window.onbeforeunload = null;
}

/** «Pegar una lista»: una línea por producto, con el precio donde esté ($5, 5.50, B/. 5). Se agregan al final. */
export function leerLista(texto) {
  return String(texto || '').split(/\r?\n/).map(l => l.replace(/^\s*[-•*·\d.)]+\s+/, '').trim()).filter(Boolean).map(l => {
    const m = l.match(/(?:B\/\.?\s*|\$\s*)?(\d{1,6}(?:[.,]\d{1,2})?)\s*(?:\$|usd|dólares)?\s*$/i) || l.match(/(?:B\/\.?\s*|\$\s*)(\d{1,6}(?:[.,]\d{1,2})?)/i);
    if (!m) return { nombre: l.slice(0, 80), precio: '', detalle: '' };
    const precio = '$' + m[1].replace(',', '.');
    const nombre = (l.slice(0, m.index) + l.slice(m.index + m[0].length)).replace(/[\s:–—\-|,]+$/, '').replace(/^[\s:–—\-|,]+/, '').trim();
    return { nombre: nombre.slice(0, 80), precio, detalle: '' };
  }).filter(p => p.nombre);
}
const RUBROS = [['', 'Nada especial'], ['comida', 'Comida: alergias, intolerancias o algo que cayó mal'], ['salud', 'Salud: síntomas graves o urgentes'], ['otro', 'Otra cosa (escribe las palabras)']];
const DIAS_SEM = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
function resumenLimites() {
  const l = B.conocimiento.limites, h = l.horario;
  const cuida = { comida: 'alergias y malestares', salud: 'síntomas urgentes', otro: 'tus palabras' }[l.rubro];
  const ia = B.modo === 'ia' ? `${l.atento ? 'La IA <b>sigue pendiente</b> del chat' : 'La IA <b>se calla</b> al pasarte el chat'} · hasta <b>${l.porChat}</b> respuestas por chat al día · ` : '';
  return `${ia}${cuida ? `Cuida <b>${cuida}</b>` : 'Sin cuidados especiales'} · ${h.activo ? `contesta <b>${h.dias.map(d => DIAS_SEM[d]).join(', ') || 'ningún día'}, ${h.desde} a ${h.hasta}</b>` : 'contesta <b>a toda hora</b>'}`;
}
/** Qué no contesta solo y en qué horario contesta (bots.conocimiento.limites). */
function cuidado() {
  const { esc } = C;
  const l = B.conocimiento.limites, h = l.horario;
  const gasto = B.modo !== 'ia' ? '' : `<label class="campo campo--casilla"><input type="checkbox" name="atento"${l.atento ? ' checked' : ''}> <span>La IA sigue pendiente del chat</span></label>
    <p class="nota">Aunque ya te haya avisado o alguien haya escrito (espera 15 minutos). Solo calla 12 horas si tocas «Atender yo este chat».</p>
    <label class="campo"><span>Tope de respuestas automáticas por chat al día</span><select name="porChat">${[15, 30, 50, 100].map(n => `<option value="${n}"${l.porChat === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <p class="nota">Al llegar al tope, el chat queda para una persona. Los «gracias» se contestan sin gastar IA.</p>`;
  C.dialogo('Atención y gasto', `${gasto}<label class="campo"><span>Cuando un cliente hable de esto, el bot no contesta solo</span>
      <select name="rubro">${RUBROS.map(([v, t]) => `<option value="${v}"${l.rubro === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="campo"><span>Palabras tuyas, separadas por comas (opcional)</span><input name="palabras" value="${esc(l.palabras)}" maxlength="400" placeholder="Ej.: demanda, reembolso, fuga"></label>
    <p class="nota">Manda una sola respuesta segura, apaga el bot en ese chat y te avisa como urgente.</p>
    <label class="campo campo--casilla"><input type="checkbox" name="activo"${h.activo ? ' checked' : ''}> <span>El bot solo contesta en este horario</span></label>
    <div class="dias">${DIAS_SEM.map((d, i) => `<label><input type="checkbox" name="d${i}"${h.dias.includes(i) ? ' checked' : ''}><span>${d}</span></label>`).join('')}</div>
    <div class="campo-par"><label class="campo"><span>Desde</span><input type="time" name="desde" value="${h.desde}" required></label>
      <label class="campo"><span>Hasta</span><input type="time" name="hasta" value="${h.hasta}" required></label></div>
    <p class="nota">Fuera de ese horario no contesta ni manda recordatorios; los mensajes quedan en Conversaciones.</p>`, d => {
    const dias = DIAS_SEM.map((_, i) => i).filter(i => d['d' + i]);
    if (d.activo && !dias.length) return 'Elige al menos un día.';
    if (d.rubro === 'otro' && !d.palabras.trim()) return 'Escribe al menos una palabra.';
    foto();
    B.conocimiento.limites = { atento: B.modo === 'ia' ? !!d.atento : l.atento, porChat: Number(d.porChat) || l.porChat, rubro: d.rubro, palabras: d.palabras.trim(), horario: { activo: !!d.activo, dias, desde: d.desde, hasta: d.hasta } };
    cambio();
    C.aviso('Listo. Llega a tus clientes cuando publiques.');
  });
}
/** Guarda una pregunta con su respuesta (si ya existía, la corrige). Devuelve false si falta algo. */
function guiaPregunta(pregunta, respuesta) {
  const p = String(pregunta ?? '').trim(), r = String(respuesta ?? '').trim();
  if (!p || !r) { C.aviso('Escribe la pregunta y tu respuesta.', true); return false; }
  const K = B.conocimiento;
  foto();
  const igual = K.preguntas.find(q => q.pregunta.trim().toLowerCase() === p.toLowerCase());
  if (igual) { igual.respuesta = r; return true; }
  if (K.preguntas.length >= C.db.BOT_MAX_PREGUNTAS) { C.aviso(`Caben hasta ${C.db.BOT_MAX_PREGUNTAS} preguntas.`, true); return false; }
  K.preguntas = [...K.preguntas.filter(q => q.pregunta.trim() || q.respuesta.trim()), { pregunta: p, respuesta: r }];
  return true;
}
/** «Seguir» en el asistente: guarda lo de la tarjeta y abre la que sigue. */
function guiaSeguir() {
  const K = B.conocimiento, { db, aviso } = C;
  if (tema === 'productos') {
    const nuevos = leerLista(borrador.productos ?? '');
    if (!nuevos.length && !K.productos.some(p => p.nombre.trim())) return aviso('Escribe al menos un producto, o toca Saltar.', true);
    if (nuevos.length) {
      foto();
      K.productos = K.productos.filter(p => p.nombre.trim());
      for (const p of nuevos) {
        const igual = K.productos.find(x => x.nombre.trim().toLowerCase() === p.nombre.trim().toLowerCase());
        if (igual) Object.assign(igual, { precio: p.precio || igual.precio, detalle: p.detalle || igual.detalle });
        else if (K.productos.length < db.BOT_MAX_PRODUCTOS) K.productos.push(p);
      }
      borrador.productos = '';
    }
  }
  if (tema === 'preguntas' && borrador.pregunta && borrador.respuesta) { if (!guiaPregunta(borrador.pregunta, borrador.respuesta)) return; borrador.pregunta = borrador.respuesta = ''; }
  saltados.add(tema);   // ya se vio: no vuelve a salir sola
  seguirGuia(); cambio();
}
/** Debajo de la lista pegada: lo que se va reconociendo, mientras se escribe. */
function verProductos() {
  const v = C.$('#guia-vista'); if (!v) return;
  const L = leerLista(borrador.productos ?? '');
  v.innerHTML = L.length ? `<small>Reconocidos: ${L.length}</small>${L.slice(0, 12).map(p => `<span>${C.esc(p.nombre)}${p.precio ? ` <b>${C.esc(p.precio)}</b>` : ''}</span>`).join('')}` : '';
}
/** «¿No contestó bien?»: la respuesta correcta queda como pregunta frecuente. */
function ensenar(i) {
  const antes = paso.hist.slice(0, i).reverse().find(m => m.lado === 'out')?.texto ?? '';
  C.dialogo('Enséñale la respuesta', `<label class="campo"><span>Cuando te pregunten</span><input name="pregunta" maxlength="160" required value="${C.esc(antes)}"></label>
    <label class="campo"><span>Contesta</span><textarea name="respuesta" rows="3" maxlength="600" required placeholder="Escríbelo como se lo dirías al cliente"></textarea></label>`, d => {
    if (!guiaPregunta(d.pregunta, d.respuesta)) return 'Escribe la pregunta y la respuesta.';
    paso.hist.push({ nota: 'Aprendido. Vuelve a preguntarle para comprobarlo.' }); paso.pausado = false;
    cambio(); pintarCelular();
  }, 'Enseñarle');
}
function pegarProductos() {
  const { db } = C;
  C.dialogo('Pegar una lista de productos', `<label class="campo"><span>Una línea por producto, con su precio. Ejemplo:</span>
    <textarea name="lista" rows="9" placeholder="Pan de masa madre - $4.50&#10;Croissant $2.25&#10;Pastel de chocolate (8 porciones): $28"></textarea></label>`, ({ lista }) => {
    const nuevos = leerLista(lista);
    if (!nuevos.length) return 'Pega al menos un producto.';
    const lugar = db.BOT_MAX_PRODUCTOS - B.conocimiento.productos.length;
    if (lugar <= 0) return `Caben hasta ${db.BOT_MAX_PRODUCTOS} productos.`;
    foto();
    // las filas vacías del final se reemplazan
    while (B.conocimiento.productos.length && !B.conocimiento.productos[B.conocimiento.productos.length - 1].nombre.trim()) B.conocimiento.productos.pop();
    B.conocimiento.productos.push(...nuevos.slice(0, lugar)); abiertos.add('productos'); cambio();
    C.aviso(`${Math.min(nuevos.length, lugar)} ${nuevos.length === 1 ? 'producto agregado' : 'productos agregados'}`);
  }, 'Agregar');
}

// ------------------------------------------------------------------ «Sube tu catálogo»: archivo → lo que sabe el bot
/** Lee uno o varios archivos (hasta MAX_ARCHIVOS) y junta todo lo que encontró en una sola ventana para elegir. */
async function procesarArchivos(lista) {
  const { db, aviso } = C;
  let archivos = [...lista];
  const notas = [];
  if (archivos.length > MAX_ARCHIVOS) { notas.push(`Se leyeron los primeros ${MAX_ARCHIVOS} archivos (es el máximo por vez).`); archivos = archivos.slice(0, MAX_ARCHIVOS); }
  const junto = { resumen: [], productos: [], preguntas: [], memoria: [] };
  let leidos = 0;
  try {
    for (const [k, archivo] of archivos.entries()) {
      leyendo = `«${corto(archivo.name, 34)}»${archivos.length > 1 ? ` (${k + 1} de ${archivos.length})` : ''}`; dibujarLienzo();
      let leido;
      try { leido = await leerArchivoBot(archivo); } catch (e) { notas.push(e.message || `No se pudo abrir «${archivo.name}».`); continue; }
      let L;
      try {
        const r = await db.leerArchivoIA(leido);
        if (r.demo || r.codigo === 'ia_apagada' || r.codigo === 'plan') {
          // sin IA: lo que se pueda sacar de una tabla o un texto (PDF y fotos necesitan la IA)
          if (leido.tipo === 'pdf' || leido.tipo === 'imagen') { notas.push(`«${leido.nombre}»: ${r.demo ? 'en la demostración no se leen PDF ni fotos; con tu cuenta los lee la IA.' : r.error}`); continue; }
          L = lecturaLocal(leido, leerLista);
          const explica = r.demo ? 'En la demostración los archivos se leen sin IA: solo tablas con nombre y precio, y el resto como datos. Con tu cuenta los lee la IA.' : `${r.error} Por ahora se leyó sin IA: solo productos con precio y datos sueltos.`;
          if (!notas.includes(explica)) notas.push(explica);
        } else if (r.error) { notas.push(`«${leido.nombre}»: ${r.error}`); continue; }
        else L = r;
      } catch (e) { console.error('[bot] leer archivo', e); notas.push(`«${leido.nombre}»: no se pudo leer. Inténtalo otra vez.`); continue; }
      leidos++;
      if (leido.cortado || L.cortado) notas.push(`«${leido.nombre}» es muy largo: se leyó ${leido.lineas ? `hasta la línea ${leido.lineas}` : 'una parte'}. Sube el resto en otro archivo.`);
      if (L.resumen) junto.resumen.push(archivos.length > 1 ? `${leido.nombre}: ${L.resumen}` : L.resumen);
      const ya = new Set(junto.productos.map(p => p.nombre.toLowerCase()));
      junto.productos.push(...L.productos.filter(p => !ya.has(p.nombre.toLowerCase())));
      junto.preguntas.push(...L.preguntas); junto.memoria.push(...L.memoria);
    }
  } finally { leyendo = ''; if (C.$('#flujo-bot')) dibujarLienzo(); }
  const nombre = archivos.length === 1 ? archivos[0].name : `${archivos.length} archivos`;
  if (!leidos) return aviso(notas.join(' ') || 'No se pudo leer ningún archivo.', true);
  mostrarLectura({ ...junto, resumen: junto.resumen.join(' · ') }, nombre, notas.join(' '));
}

/** Lo que encontró, para que el dueño elija qué agregar (todo marcado). Los productos que ya tiene se actualizan. */
function mostrarLectura(L, nombre, nota) {
  const { esc, dialogo, aviso, db } = C;
  const total = L.productos.length + L.preguntas.length + L.memoria.length;
  if (!total) return aviso(`No encontramos productos, reglas ni promociones en «${corto(nombre, 40)}».${nota ? ' ' + nota : ''}`, true);
  const ya = new Set(B.conocimiento.productos.map(p => p.nombre.trim().toLowerCase()).filter(Boolean));
  const casilla = (id, cuerpo) => `<label class="lectura4__item"><input type="checkbox" name="${id}" value="1" checked><span>${cuerpo}</span></label>`;
  const grupo = (titulo, items) => items.length ? `<section class="lectura4__grupo"><h4>${titulo} <small>${items.length}</small></h4>${items.join('')}</section>` : '';
  const TIPO = Object.fromEntries(db.TIPOS_MEMORIA);
  const html = `${L.resumen ? `<p class="lectura4__resumen">${esc(L.resumen)}</p>` : ''}${nota ? `<p class="nota">${esc(nota)}</p>` : ''}
    <p class="tenue">Desmarca lo que no quieras. Se agrega a tu borrador: llega a tus clientes cuando publiques.</p>
    <div class="lectura4">
      ${grupo('Productos y precios', L.productos.map((p, n) => casilla(`p${n}`, `<b>${esc(p.nombre)}</b>${p.precio ? ` <em>${esc(p.precio)}</em>` : ' <em class="tenue">sin precio</em>'}${p.detalle ? `<small>${esc(p.detalle)}</small>` : ''}${ya.has(p.nombre.trim().toLowerCase()) ? '<small class="lectura4__ya">Ya lo tienes: se actualiza</small>' : ''}`)))}
      ${grupo('Memoria del negocio', L.memoria.map((m, n) => casilla(`m${n}`, `<span class="lectura4__tipo lectura4__tipo--${m.tipo}">${TIPO[m.tipo] || 'Dato'}</span>${esc(m.texto)}${m.vence ? `<small>Hasta el ${esc(m.vence)}</small>` : ''}`)))}
      ${grupo('Preguntas frecuentes', L.preguntas.map((q, n) => casilla(`q${n}`, `<b>${esc(q.pregunta)}</b><small>${esc(q.respuesta)}</small>`)))}
    </div>`;
  dialogo(`Lo que encontramos en «${corto(nombre, 36)}»`, html, datos => agregarLectura(L, datos), 'Agregar al bot');
}
function agregarLectura(L, datos) {
  const { db, aviso } = C;
  const K = B.conocimiento, cuenta = { nuevos: 0, actualizados: 0, memoria: 0, preguntas: 0 };
  const elegidos = (lista, letra) => lista.filter((_, n) => datos[`${letra}${n}`]);
  const prods = elegidos(L.productos, 'p'), mems = elegidos(L.memoria, 'm'), pregs = elegidos(L.preguntas, 'q');
  if (!prods.length && !mems.length && !pregs.length) return 'Marca al menos una cosa para agregar.';
  foto();
  // las filas vacías del final se reemplazan
  for (const k of ['productos', 'preguntas', 'memoria']) while (K[k].length && !Object.values(K[k][K[k].length - 1]).some(v => String(v).trim() && !['dato', 'regla', 'promocion'].includes(v))) K[k].pop();
  for (const p of prods) {
    const igual = K.productos.find(x => x.nombre.trim().toLowerCase() === p.nombre.trim().toLowerCase());
    if (igual) { if (p.precio) igual.precio = p.precio; if (p.detalle) igual.detalle = p.detalle; cuenta.actualizados++; }
    else if (K.productos.length < db.BOT_MAX_PRODUCTOS) { K.productos.push({ ...p }); cuenta.nuevos++; }
  }
  for (const m of mems) if (K.memoria.length < db.BOT_MAX_MEMORIA && !K.memoria.some(x => x.texto.trim().toLowerCase() === m.texto.trim().toLowerCase())) { K.memoria.push({ ...m }); cuenta.memoria++; }
  for (const q of pregs) if (K.preguntas.length < db.BOT_MAX_PREGUNTAS && !K.preguntas.some(x => x.pregunta.trim().toLowerCase() === q.pregunta.trim().toLowerCase())) { K.preguntas.push({ ...q }); cuenta.preguntas++; }
  if (cuenta.nuevos || cuenta.actualizados) abiertos.add('productos');
  if (cuenta.memoria) abiertos.add('memoria');
  if (cuenta.preguntas) abiertos.add('preguntas');
  cambio();
  const partes = [cuenta.nuevos && `${cuenta.nuevos} ${cuenta.nuevos === 1 ? 'producto nuevo' : 'productos nuevos'}`, cuenta.actualizados && `${cuenta.actualizados} ${cuenta.actualizados === 1 ? 'producto actualizado' : 'productos actualizados'}`,
    cuenta.memoria && `${cuenta.memoria} en la memoria`, cuenta.preguntas && `${cuenta.preguntas} ${cuenta.preguntas === 1 ? 'pregunta' : 'preguntas'}`].filter(Boolean);
  aviso(partes.length ? `Agregado: ${partes.join(', ')}. Publica para que tu bot lo use.` : 'Eso ya estaba en tu bot.');
}

// ------------------------------------------------------------------ celular de prueba
// Simula la conversación como la vive el cliente, con las mismas reglas del servidor
// (supabase/functions/_compartido/bot.ts): respuestas con botón «Menú principal», submenús con
// «Volver al menú», números y «menú» escritos, y silencio de 12 h después de «Pasar a una persona».
const MENU_BTN = { id: 'menu', titulo: 'Menú principal' };
const PAUSADO = 'El bot no responde: el cliente pidió hablar con una persona y se calla 12 horas en este chat.';
function saludoMsg() { const { db } = C; return { lado: 'in', texto: db.saludoBot(B), ver: db.filasBot(B).length ? 'menu' : null }; }
function nuevaCharla() {
  if (B.modo === 'ia') { paso = { hist: [{ nota: 'Escribe como si fueras un cliente. La IA contesta con lo que le enseñaste de tu negocio.' }], lista: null, pausado: false, ia: true }; return; }
  paso = { hist: [{ lado: 'out', texto: 'Hola, buenas' }, saludoMsg()], lista: null, pausado: false };
}
const ideasIA = () => [...G.preguntasDePrueba(B.conocimiento, !!C.db.textoPagos()).slice(0, 3), 'Quiero hablar con alguien'];
// Modo IA: el mensaje va al servidor (bot-probar) con lo que está escrito, aunque no esté publicado.
async function preguntarIA(texto, ubicacion = false) {
  const { db } = C;
  if (!paso.ia || !paso.hist) nuevaCharla();
  paso.lista = null;
  if (paso.pausado) { paso.hist.push({ lado: 'out', texto }, { nota: PAUSADO }); return pintarCelular(); }
  paso.hist.push({ lado: 'out', texto, ...(ubicacion ? { ubicacion: true } : {}) }, { escribiendo: true });
  pintarCelular();
  // la ubicación le llega a la IA con el mismo sello que pone el servidor (bot.ts)
  const historial = paso.hist.filter(m => m.lado && !m.escribiendo).map(m => ({ rol: m.lado === 'out' ? 'cliente' : 'negocio',
    texto: m.ubicacion ? '[El cliente compartió su ubicación en el mapa]' : m.opciones?.length ? `${m.texto} [[OPCIONES: ${m.opciones.join(' | ')}]]` : m.texto }));
  const r = await db.probarIA(historial, { info_ia: B.info_ia, saludo: db.saludoBot(B), conocimiento: B.conocimiento });
  paso.hist = paso.hist.filter(m => !m.escribiendo);
  if (r.error) paso.hist.push({ nota: r.error });
  else {
    if (r.texto) paso.hist.push({ lado: 'in', texto: r.texto, ia: true, opciones: r.opciones ?? [], pide: r.pedirUbicacion });
    if (r.nota) paso.hist.push({ nota: r.nota });
    if (r.persona) { paso.pausado = true; paso.hist.push({ nota: 'Aquí la IA te pasa el chat: te avisa en Inicio y se calla 12 horas en este chat.' }); }
  }
  pintarCelular();
}

function responder(id, dice) {
  const { db } = C;
  const filas = db.filasBot(B), H = paso.hist;
  paso.lista = null;
  H.push({ lado: 'out', texto: dice });
  if (paso.pausado) return H.push({ nota: PAUSADO });
  if (id === 'menu') return H.push(saludoMsg());
  const fila = filas.find(f => f.id === id);
  if (fila?.tipo === 'submenu') return H.push({ lado: 'in', texto: fila.respuesta, ver: fila.id });
  if (fila?.tipo === 'humano') { paso.pausado = true; H.push({ lado: 'in', texto: fila.respuesta }); return H.push({ nota: 'Desde aquí el bot se calla 12 horas en este chat y te avisa en Inicio.' }); }
  if (fila) return H.push({ lado: 'in', texto: fila.respuesta, botones: [MENU_BTN] });
  const padre = filas.find(f => f.hijos?.some(h => h.id === id)), hijo = padre?.hijos.find(h => h.id === id);
  if (hijo) return H.push({ lado: 'in', texto: hijo.respuesta, botones: [{ id: padre.id, titulo: 'Otras opciones' }, MENU_BTN] });
  H.push({ nota: 'Esa opción todavía no está completa, así que el cliente no la vería.' });
}
function escribir(texto) {
  const { db } = C;
  const filas = db.filasBot(B);
  if (/^\d{1,2}$/.test(texto) && filas[+texto - 1]) return responder(filas[+texto - 1].id, texto);
  if (/^(men[uú]|opciones|inicio)$/i.test(texto)) return responder('menu', texto);
  paso.lista = null;
  paso.hist.push({ lado: 'out', texto });
  paso.hist.push({ nota: paso.pausado ? PAUSADO : 'El bot con menú no contesta texto libre: el menú sale una vez cada 12 horas. El cliente puede escribir «menú» o el número de una opción.' });
}

function pintarCelular() {
  if (conFlujo()) return L.pintarCelular();
  const { db, I, esc, iniciales, $, $$ } = C;
  const cel = $('#cel'); if (!cel) return;
  if (!paso.hist) nuevaCharla();
  const filas = db.filasBot(B);
  const hora = new Date().toLocaleTimeString('es-PA', { hour: 'numeric', minute: '2-digit' });
  const txt = t => esc(t).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  const chat = paso.hist.map((m, i) => m.escribiendo ? '<div class="msg msg--in msg--escribe"><i></i><i></i><i></i></div>' : m.nota ? `<p class="cel__nota">${esc(m.nota)}</p>`
    : `<div class="msg msg--${m.lado}${m.ver || m.botones ? ' msg--menu' : ''}">${m.ia ? '<small class="msg__ia">Respondió la IA</small>' : ''}${txt(m.texto)}<small>${hora}</small>${m.ver ? `<button type="button" class="cel__ver" data-ver="${m.ver}">${I.hoja} Ver opciones</button>` : ''}${(m.botones || []).map(x => `<button type="button" class="cel__ver" data-boton="${x.id}">↩ ${esc(x.titulo)}</button>`).join('')}${(m.opciones || []).map(o => `<button type="button" class="cel__ver" data-opcion="${esc(o)}">↩ ${esc(o)}</button>`).join('')}${m.pide ? '<button type="button" class="cel__ver" data-mandar-ubicacion>📍 Enviar ubicación</button>' : ''}</div>${m.ia ? `<button type="button" class="cel__corregir" data-ensenar="${i}">¿No contestó bien? Enséñale</button>` : ''}`).join('');
  const sub = paso.lista && paso.lista !== 'menu' ? filas.find(f => f.id === paso.lista) : null;
  const lista = paso.lista === 'menu' ? filas : sub?.hijos ? [...sub.hijos, { id: 'menu', titulo: 'Volver al menú' }] : null;
  cel.innerHTML = `<header class="cel__barra"><span class="mini-av">${iniciales(db.negocio().nombre)}</span><span><b>${esc(db.negocio().nombre)}</b><small>en línea</small></span></header>
    ${db.bot().activo ? (hayCambios() ? '<p class="cel__apagado">Vista del borrador: tus clientes todavía no ven estos cambios.</p>' : '') : '<p class="cel__apagado">Prueba: el bot está apagado y todavía no responde a tus clientes.</p>'}
    <div class="cel__chat">${chat}</div>
    ${paso.ia && paso.hist.length < 2 ? `<div class="cel__ideas">${ideasIA().map(t => `<button type="button" data-idea="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
    <form class="cel__escribir" id="cel-form"><input id="cel-txt" placeholder="${paso.ia ? 'Escribe como cliente…' : 'Escribe: 1, 2, menú…'}" autocomplete="off" maxlength="300" aria-label="Mensaje del cliente"><button class="cel__enviar" aria-label="Enviar">➤</button></form>
    ${lista ? `<div class="cel__hoja"><header><button type="button" class="icono-btn" id="cel-cerrar" aria-label="Cerrar">${I.cerrar}</button><b>${esc(sub ? sub.titulo : 'Opciones')}</b></header>
        <ul>${lista.map(f => `<li><button type="button" data-fila="${f.id}">${esc(f.titulo)}<i></i></button></li>`).join('')}</ul></div>` : ''}`;
  const tras = fn => ev => { ev.stopPropagation(); ev.preventDefault(); fn(); pintarCelular(); };
  $$('[data-ver]', cel).forEach(x => x.addEventListener('click', tras(() => { paso.lista = x.dataset.ver; })));
  $$('[data-boton]', cel).forEach(x => x.addEventListener('click', tras(() => responder(x.dataset.boton, x.textContent.replace('↩', '').trim()))));
  $$('[data-fila]', cel).forEach(x => x.addEventListener('click', tras(() => responder(x.dataset.fila, x.textContent.trim()))));
  const cerrar = $('#cel-cerrar', cel); if (cerrar) cerrar.addEventListener('click', tras(() => { paso.lista = null; }));
  $$('[data-ensenar]', cel).forEach(x => x.addEventListener('click', ev => { ev.stopPropagation(); ensenar(+x.dataset.ensenar); }));
  $$('[data-idea]', cel).forEach(x => x.addEventListener('click', ev => { ev.stopPropagation(); preguntarIA(x.dataset.idea); }));
  $$('[data-opcion]', cel).forEach(x => x.addEventListener('click', ev => { ev.stopPropagation(); preguntarIA(x.dataset.opcion); }));
  $$('[data-mandar-ubicacion]', cel).forEach(x => x.addEventListener('click', ev => { ev.stopPropagation(); preguntarIA('📍 Ubicación', true); }));
  $('#cel-form', cel).addEventListener('submit', ev => {
    ev.preventDefault(); ev.stopPropagation();
    const t = $('#cel-txt', cel).value.trim(); if (!t) return;
    // en modo IA el texto va a la IA, salvo «menú» o un número (botones de respaldo)
    if (B.modo === 'ia') return preguntarIA(t).then(() => $('#cel-txt')?.focus());
    if (!paso.hist) nuevaCharla();
    escribir(t); pintarCelular(); $('#cel-txt', cel)?.focus();
  });
  const hilo = $('.cel__chat', cel); hilo.scrollTop = hilo.scrollHeight;
  const ayuda = $('#cel-ayuda');
  if (ayuda) ayuda.textContent = paso.ia ? 'Escribe una pregunta como la escribiría alguien por WhatsApp.' : 'Toca «Ver opciones», un botón del chat, o escribe un número o «menú».';
}
