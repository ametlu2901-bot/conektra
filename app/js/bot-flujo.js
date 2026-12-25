/* Bot de WhatsApp: una sola página en tres pasos, de arriba abajo, con el celular de prueba siempre al lado.
     1. ¿Cómo contesta tu bot? (con menú o con IA)
     2. Saludo (con menú)
     3. Opciones del menú: una tarjeta por botón que se abre ahí mismo para editarla.
   Con IA es un asistente de cinco pasos (negocio, personalidad, cobros, atención y prueba): se va y se vuelve sin perder nada.
   Nada de vistas que cambiar ni paneles aparte: lo que se edita está donde se ve.
   Los cambios se guardan solos como borrador (en este navegador) y solo llegan a los clientes al «Publicar».
   Los datos son los de siempre (db.bot / db.guardarBot): no hay pasos que el servidor no sepa hacer. */
import { leerArchivoBot, lecturaLocal, ACEPTA, ACEPTA_CATALOGO, MAX_ARCHIVOS } from './archivo-bot.js?v=9';
import * as Imp from './bot-importar.js?v=2';
import * as As from './bot-asistente.js?v=1';
import * as Ch from './bot-charla.js?v=1';   // importar información: comparar con lo que ya sabe y revisar antes de guardar
import { menuAFlujo } from './flujo-motor.js?v=4';
import { listaPagos, clicPago } from './pagos.js?v=1';
import * as L from './bot-lienzo.js?v=7';     // el lienzo del bot con flujo (modo «menu»)
import * as G from './bot-guia.js?v=5';       // «Lo que sabe tu bot»: las secciones, su estado y con qué probarlo (modo «ia»)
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
const enGuia = () => !intro && B?.modo === 'ia';
let pasoIA = 0;                            // modo IA: en qué paso del asistente va (0 a 4)
const abiertos = new Set();                // modo IA: el tema abierto (uno a la vez)
const abrir = id => { abiertos.clear(); abiertos.add(id); };
const borrador = {};                       // lo escrito en «Cuéntalo con tus palabras», sin guardar
// una fila en blanco de cada lista: se ve lista para escribir y solo se guarda cuando se escribe
const VACIOS = { productos: { nombre: '', precio: '', detalle: '' }, sucursales: { nombre: '', direccion: '', horario: '', mapa: '' }, preguntas: { pregunta: '', respuesta: '' }, memoria: { tipo: 'dato', texto: '', vence: '' } };
let leyendo = '';                          // lo que la IA está leyendo, p. ej. «menu.pdf» (1 de 3)
let leyendoEn = '';                        // la sección desde la que se importó ('' = importación general)
let pendiente = null;                      // lo importado que falta revisar (bot-importar.js → revision)
let pegando = '';                          // sección con la caja de «Pegar texto» abierta
let nuevas = new Set();                    // secciones que recibieron datos y todavía no se han abierto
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
    if (db.textoConocimiento(b.conocimiento, b.info_ia).trim().length < 20) P.push({ error: true, vacio: true, sel: 'ia', tema: 'productos', texto: 'Enséñale a la IA sobre tu negocio: productos y precios, horario, delivery.' });
    if (b.conocimiento.productos.some(p => p.nombre.trim() && !p.precio.trim())) P.push({ sel: 'ia', tema: 'productos', texto: 'Hay productos sin precio: si te preguntan cuánto cuesta, la IA te pasará el chat.' });
    if (corchete(b.info_ia)) P.push({ sel: 'ia', tema: 'memoria', texto: 'Hay datos entre [corchetes] en la información para la IA.' });
    const vencidas = b.conocimiento.memoria.filter(m => m.texto.trim() && db.promoVencida(m)).length;
    if (vencidas) P.push({ sel: 'ia', tema: 'promos', texto: `${vencidas === 1 ? 'Una promoción de la memoria ya venció' : `${vencidas} promociones de la memoria ya vencieron`}: la IA ya no la${vencidas === 1 ? '' : 's'} menciona. Quítala${vencidas === 1 ? '' : 's'} o cambia la fecha.` });
    const lim = b.conocimiento.limites;
    if (lim.rubro === 'otro' && !lim.palabras.trim()) P.push({ sel: 'ia', tema: 'limites', texto: 'Elegiste «Otra cosa» pero no escribiste las palabras que quieres cuidar.' });
    return P;
  }
  if (B.flujo) return L.problemasDe(B.flujo, db.pagos().length > 0);
  if (!b.saludo.trim()) P.push({ error: true, sel: 'saludo', texto: 'Escribe el saludo.' });
  if (!b.opciones.length) P.push({ error: true, sel: 'saludo', texto: 'Agrega al menos una opción al menú.' });
  b.opciones.forEach((o, i) => {
    const n = o.titulo.trim() || `La opción ${i + 1}`;
    if (!o.titulo.trim()) P.push({ error: true, vacio: true, sel: `op:${i}`, texto: `La opción ${i + 1} no tiene nombre.` });
    if (o.tipo === 'texto' && !o.respuesta.trim()) P.push({ error: true, vacio: true, sel: `op:${i}`, texto: `«${n}» no tiene respuesta: el cliente se quedaría sin nada.` });
    if (o.tipo === 'pagos' && !db.pagos().length) P.push({ error: true, sel: `op:${i}`, texto: '«Formas de pago» está vacío: agrega cómo te pagan en esa opción, o quítala.' });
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
  if (!abierto) As.iniciar(paraAsistente());
  if (!abierto) { L.reiniciar(); paso = {}; historia = []; subFoco = null; abiertos.clear(); pasoIA = 0; pendiente = null; pegando = ''; nuevas = new Set(); }
  if (!elegido()) sel = '';
  abierto = true;
  // primera vez: bot apagado, sin borrador y con el menú de fábrica casi vacío
  let visto = false; try { visto = localStorage.getItem(`enlaza-bot-intro-${db.negocio().id || 'demo'}`) === '1'; } catch (_) { visto = true; }
  intro = !pub.activo && !bor && !visto && pub.opciones.filter(o => o.respuesta.trim()).length <= 1;
  return `<div class="cab-vista"><div><h1>Bot de WhatsApp</h1><p>Configura cómo atiende tu negocio. Nada llega a tus clientes hasta que publiques.</p></div>
      <label class="bot__encendido"><span id="bot-enc-txt">${pub.activo ? 'Encendido' : 'Apagado'}</span><button class="interruptor" role="switch" aria-checked="${pub.activo}" id="bot-activo" aria-label="Bot encendido"><i></i></button></label></div>
    <div class="flujo4${enGuia() ? ' flujo4--guia' : ''}" id="flujo-bot">
      <div class="flujo4__barra" data-tipo="${enGuia() ? 'guia' : 'menu'}">${barra()}</div>
      <div class="flujo4__cuerpo">
        <div class="flujo4__lienzo" id="lienzo"></div>
        <aside class="flujo4__panel" id="panel" aria-label="Así lo verá tu cliente"></aside>
      </div>
    </div>`;
}

/** Los botones de arriba. Con IA mandan publicar y probar; lo demás queda en «Más». */
function barra() {
  const { I } = C;
  const deshacer = `<button type="button" class="btn btn--mini btn--suave" data-deshacer disabled title="Deshacer el último cambio">${I.deshacer} Deshacer</button>`;
  const estado = `<span class="flujo4__estado" id="bot-estado" role="status"></span>
        <button type="button" class="flujo4__revisar" id="bot-revisar" hidden></button>`;
  const descartar = '<button type="button" class="btn btn--mini btn--suave" data-descartar hidden>Descartar cambios</button>';
  const probar = `<button type="button" class="btn btn--suave flujo4__probar" data-probar>${I.play} ${enGuia() ? 'Probar bot' : 'Probar'}</button>`;
  const publicar = '<button type="button" class="btn btn--tinta" id="bot-publicar" disabled>Publicar cambios</button>';
  const plantillas = `<button type="button" class="btn btn--mini btn--suave" data-plantillas>${I.estrella} Plantillas</button>`;
  if (!enGuia()) return `${plantillas}
        <button type="button" class="btn btn--mini btn--suave" data-limites>${I.reloj} Límites y disponibilidad</button>
        ${deshacer}
        ${estado}
        <span class="flujo4__acc">${descartar}${probar}${publicar}</span>`;
  return `${selectorModo()}
        ${estado}
        <span class="flujo4__acc">${deshacer}
          <details class="gw__mas"><summary class="btn btn--mini btn--suave">Más ${CHEVRON}</summary><div>${plantillas}${descartar}</div></details>
          ${probar}${publicar}</span>`;
}
function selectorModo() {
  return `<div class="modo-bot modo-bot--barra" role="radiogroup" aria-label="Cómo contesta el bot">
      <button type="button" class="modo-bot__op" role="radio" aria-checked="false" data-modo="menu"><b>Con menú</b></button>
      <button type="button" class="modo-bot__op" role="radio" aria-checked="true" data-modo="ia"><b>Con IA</b></button>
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

/** «¿Cuándo contesta el bot?»: las reglas del servidor, en palabras. */
function reglasHtml() {
  const { I } = C;
  const ia = B.modo === 'ia';
  return `<details class="reglas4"><summary>${I.info} ¿Cuándo contesta el bot?</summary><ul class="ed__reglas">
      <li>Solo contesta cuando un cliente te escribe. Nunca escribe primero.</li>
      <li>${ia && B.conocimiento.limites.atento ? 'La IA sigue pendiente del chat: solo calla (12 horas) si tocas «Atender yo este chat», o un rato si alguien escribió hace menos de 15 minutos.' : 'Si tú respondiste ese chat en las últimas 12 horas, no se mete.'}</li>
      ${ia ? '<li>Contesta corto y solo lo que preguntan; si no sabe algo, te pasa el chat.</li><li>Si escriben varios mensajes seguidos, contesta una sola vez.</li><li>No contesta un «ok» o un 👍 si no preguntó nada, y los temas ajenos a tu negocio los corta en una frase.</li><li>No puede leer audios, fotos ni archivos: se lo dice al cliente y te marca el chat.</li><li>Si la IA no puede contestar (por ejemplo, se acabaron las respuestas del mes), el bot sigue con lo de «Con menú».</li>' : '<li>El saludo con el menú sale una vez cada 12 horas por cliente; si escribe «menú», lo vuelve a ver.</li><li>El cliente también puede contestar con el número de la opción: 1, 2, 3…</li>'}
    </ul></details>`;
}

function guion() {
  const { db, I, esc } = C;
  const ia = B.modo === 'ia', puedeIA = db.permiteIA();
  const modo = `<div class="modo-bot" role="radiogroup" aria-label="Cómo contesta el bot">
      <button type="button" class="modo-bot__op" role="radio" aria-checked="${!ia}" data-modo="menu"><b>Con menú</b><span>Tu cliente toca botones y recibe lo que escribiste.</span></button>
      <button type="button" class="modo-bot__op" role="radio" aria-checked="${ia}" data-modo="ia"${puedeIA ? '' : ' disabled'}><b>Con IA</b><span>${puedeIA ? 'Entiende lo que escribe y contesta con tu información.' : 'En los planes Negocio y Acompañado.'}</span></button>
    </div>`;
  const reglas = reglasHtml();
  const n = B.opciones.length, max = db.BOT_MAX_OPCIONES;
  if (ia) return guiaIA();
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
    que = `<p class="ed__auto">${I.pago}<span>Le manda tus formas de pago.</span></p>${listaPagos(C)}`;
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
    ${prod ? '' : '<p class="cot4__falta">Primero agrega productos con su precio en «Qué vendes y precios». Sin precios, la IA no puede cotizar.</p>'}
    ${elegir('envio', 'Antes de que le llegue al cliente', c.envio, [
      ['revisar', 'Yo la reviso', 'Te la deja lista y tú la mandas.'],
      ['sola', 'Se manda sola', 'El cliente la recibe al momento.']])}
    ${sola ? `<label class="ed__campo"><span class="ed__etq">Se manda sola solo hasta (opcional)</span>
      <input class="ed__input" type="number" min="0" step="0.01" inputmode="decimal" data-k="cotizar" data-f="tope" value="${c.tope || ''}" placeholder="Sin límite. Ej.: 100">
      <span class="ent__ayuda">Si pasa de ese monto, te la deja para revisar.</span></label>` : ''}
    ${elegir('cobrar', 'Cuando el cliente toca «Aceptar»', c.cobrar ? 'si' : 'no', [
      ['no', 'Yo coordino', 'Te avisamos y sigues tú.'],
      ['si', 'Mandarle el cobro', 'Le llega al momento, con tus formas de pago.']])}
    ${c.cobrar && !db.textoPagos() ? '<p class="cot4__falta">Todavía no tienes formas de pago: <button type="button" class="enlace-btn" data-pg-nuevo="yappy">agrega una aquí</button> para que sepa dónde pagarte.</p>' : ''}
    <label class="ed__campo"><span class="ed__etq">¿Algo que la IA deba saber para cotizar? (opcional)</span>
      <textarea class="ed__texto" data-k="cotizar" data-f="reglas" rows="3" maxlength="2000" placeholder="Ej.: Pide la fecha antes de cotizar. Los pedidos para hoy son hasta las 3 p. m. Los diseños especiales los cotizo yo.">${esc(c.reglas)}</textarea></label>
    <div class="cot4__vista"><span class="ed__etq">Así lo recibe tu cliente</span>${vista}</div>
    <p class="ent__ayuda">El total lo suma el sistema con tus precios. Si algo no cuadra (un descuento o un precio que no está en tu lista), no se manda: te la deja para revisar.</p>`;
}

// ------------------------------------------------------------------ modo IA: secciones plegables, una abierta a la vez
const temasIA = () => G.temas(B.conocimiento, { pagos: C.db.pagos().map(p => p.titulo), info: B.info_ia, nuevas, hoy: C.db.hoyPanama() });
function avance() {
  const T = temasIA().filter(t => !t.opcional);
  return { hechos: T.filter(t => t.listo).length, total: T.length };
}
const ESTADOS = { configurado: 'Configurado', revisar: 'Por revisar', sin: 'Sin configurar', opcional: 'Opcional', noaplica: 'No aplica' };
const insignia = t => `<em class="est est--${t.nuevo ? 'nuevo' : t.estado}" data-estado="${t.id}">${t.nuevo ? 'Nuevo: revísalo' : ESTADOS[t.estado]}</em>`;
const accion = t => (t.listo ? 'Editar' : t.opcional ? 'Agregar' : 'Completar');
/** Una sección: nombre, estado, lo que sabe (o para qué es) y, al abrir, ahí mismo se llena. */
function filaIA(t, cuerpo) {
  return `<details class="ia4__fila ia4__fila--${t.nuevo ? 'nuevo' : t.estado}" data-ent="${t.id}" name="ia4"${abiertos.has(t.id) ? ' open' : ''}>
    <summary><i class="ia4__marca${t.listo ? ' ia4__marca--listo' : ''}" data-marca="${t.id}" aria-hidden="true">${t.listo ? C.I.check : ''}</i><span class="ia4__txt"><span class="ia4__nombre"><b>${t.nombre}</b>${insignia(t)}</span><small data-resumen="${t.id}">${C.esc(t.resumen)}</small></span><span class="ia4__editar" aria-hidden="true">${accion(t)}</span><span class="ia4__flecha" aria-hidden="true">${CHEVRON}</span></summary>
    <div class="ia4__cuerpo">${cuerpo}</div></details>`;
}
const textoAvance = (h, n) => `${h} de ${n} necesarias`;
/** Mientras se escribe, sin redibujar: los resúmenes, los estados y el avance. */
function pintarResumenes() {
  for (const t of temasIA()) {
    const r = C.$(`[data-resumen="${t.id}"]`); if (r) r.textContent = t.resumen;
    const e = C.$(`[data-estado="${t.id}"]`); if (e) e.outerHTML = insignia(t);
    const m = C.$(`[data-marca="${t.id}"]`);
    if (m) { m.classList.toggle('ia4__marca--listo', t.listo); m.innerHTML = t.listo ? C.I.check : ''; }
  }
  const { hechos, total } = avance(), c = C.$('#ia4-cuenta'), b = C.$('#ia4-barra');
  if (c) c.textContent = textoAvance(hechos, total);
  if (b) b.style.width = `${Math.round(hechos / total * 100)}%`;
}

// ------------------------------------------------------------------ modo IA: el asistente de cinco pasos
const PASOS = [
  { corto: 'Negocio', titulo: 'Información del negocio', ayuda: 'Tu bot contesta solo con esto. Lo que no esté aquí, te lo pasa a ti.' },
  { corto: 'Personalidad', titulo: 'Personalidad del bot', ayuda: 'Cómo suena cuando le escriben. Ya viene con valores que funcionan.' },
  { corto: 'Cobros', titulo: 'Cotizaciones y cobros', ayuda: 'Si la IA puede armar precios cuando alguien quiere comprar, y cuándo entras tú.' },
  { corto: 'Atención', titulo: 'Atención y límites', ayuda: 'Cuándo contesta, cuándo te pasa el chat y cuánto puede gastar.' },
  { corto: 'Revisión', titulo: 'Revisión y publicación', ayuda: 'Mira lo que sabe tu bot, completa lo que falte y publícalo.' },
];
/** Lo que se lee debajo de cada paso: en qué va, con palabras. */
function estadoPaso(i) {
  const K = B.conocimiento;
  if (i === 0) { if (pendiente) return { texto: 'Por revisar' }; const a = avance(); return { texto: `${a.hechos} de ${a.total}`, listo: a.hechos === a.total }; }
  if (i === 1) return { texto: K.tono === 'formal' ? 'Formal' : 'Cercano' };
  if (i === 2) return { texto: K.cotizar.activo ? 'Cotiza' : 'Sin cotizar' };
  if (i === 3) { const h = K.limites.horario; return { texto: h.activo ? `${h.desde} a ${h.hasta}` : 'A toda hora' }; }
  return hayCambios() ? { texto: 'Sin publicar' } : C.db.bot().activo ? { texto: 'Encendido', listo: true } : { texto: 'Apagado' };
}
const dentroDelPaso = (i, e) => `<i aria-hidden="true">${e.listo && i !== pasoIA ? C.I.check : i + 1}</i><span><b>${PASOS[i].corto}</b><small>${e.texto}</small></span>`;
function pintarPasos() {
  for (const el of C.$$('.gw__paso')) {
    const i = +el.dataset.gwPaso, e = estadoPaso(i), html = dentroDelPaso(i, e);
    el.classList.toggle('gw__paso--listo', !!e.listo);
    if (el.dataset.visto !== html) { el.innerHTML = html; el.dataset.visto = html; }
  }
}
const vistas = v => `<div class="gw__vistas" role="tablist" aria-label="Cómo configurar">${[['asistente', 'Configurar con asistente'], ['datos', 'Datos del negocio']]
    .map(([id, t]) => `<button type="button" role="tab" data-vista="${id}" aria-selected="${v === id}">${t}</button>`).join('')}</div>`;
/** Lo que el asistente usa de este editor. */
const paraAsistente = () => ({
  get db() { return C.db; }, get I() { return C.I; }, esc: t => C.esc(t), $: s => C.$(s), aviso: (...a) => C.aviso(...a), dialogo: (...a) => C.dialogo(...a), corto,
  K: () => B.conocimiento, temas: () => temasIA(), avance, foto, itemRevision,
  pintar: () => { dibujarLienzo(); pintarEstado(); },
  // cambió un dato desde la charla: se guarda el borrador y la prueba arranca de nuevo con él
  cambiaron: () => { guardarBorrador(); paso = {}; mostrarEnCelular(); },
  aplicar: items => { const r = aplicarItems(items); nuevas = new Set(r.secciones); guardarBorrador(); paso = {}; mostrarEnCelular(); return r; },
  leer: (materiales, o) => leerMateriales(materiales, o),
  irPaso: n => irPaso(n),
});
function guiaIA() {
  if (As.vista() === 'asistente') return `<div class="gw gw--asistente ia4">${vistas('asistente')}${As.html()}</div>`;
  const revisando = pasoIA === 0 && !!pendiente;
  const p = revisando ? { titulo: 'Revisa lo que encontramos', ayuda: `De ${pendiente.fuentes.map(f => `«${C.esc(corto(f, 40))}»`).join(', ')}. Todavía no se guarda nada.` } : PASOS[pasoIA], ultimo = PASOS.length - 1;
  const pasos = PASOS.map((x, i) => { const e = estadoPaso(i); return `<li><button type="button" class="gw__paso${i === pasoIA ? ' gw__paso--aqui' : ''}${e.listo ? ' gw__paso--listo' : ''}" data-gw-paso="${i}"${i === pasoIA ? ' aria-current="step"' : ''} title="${x.titulo}">${dentroDelPaso(i, e)}</button></li>`; }).join('');
  return `<div class="gw ia4">${vistas('datos')}
    <nav class="gw__pasos" aria-label="Pasos para configurar el bot"><ol>${pasos}</ol></nav>
    <div class="gw__scroll" id="gw-scroll" data-paso="${pasoIA}"><section class="gw__hoja" id="paso-ia" aria-labelledby="gw-titulo">
      <header class="gw__cab"><h2 id="gw-titulo" tabindex="-1">${p.titulo}</h2><p>${p.ayuda}</p></header>
      ${revisando ? revisionHtml() : [pasoNegocio, pasoPersonalidad, pasoCobros, pasoAtencion, pasoPublicar][pasoIA]()}
    </section></div>
    <footer class="gw__pie">
      ${revisando ? pieRevision() : `${pasoIA ? `<button type="button" class="btn btn--suave" data-gw-paso="${pasoIA - 1}">← Atrás</button>` : '<span></span>'}
      ${botonProbar()}
      ${pasoIA < ultimo ? `<button type="button" class="btn btn--tinta" data-gw-paso="${pasoIA + 1}"><span>Continuar<span class="gw__largo">: ${PASOS[pasoIA + 1].corto}</span> →</span></button>` : '<span class="gw__hueco"></span>'}`}
    </footer></div>`;
}
// en el celular, «Probar bot» va abajo, siempre a la mano
const botonProbar = () => `<button type="button" class="btn btn--suave flujo4__probar" data-probar>${C.I.play} Probar<span class="gw__largo"> bot</span></button>`;
const chipsGiro = () => {
  const K = B.conocimiento;
  return `<div class="ia4__chips" role="group" aria-label="Tipo de negocio">${G.GIROS.map(([v, t]) => `<button type="button" data-guia-giro="${v}" aria-pressed="${K.giro === v}">${C.esc(t)}</button>`).join('')}</div>
    ${K.giro === 'otro' ? `<label class="ed__campo gw__otro"><span class="ed__etq">¿De qué es tu negocio?</span><input class="ed__input" data-giro-otro value="${C.esc(K.giroOtro)}" maxlength="80" placeholder="Ej.: lavandería, floristería, estudio de fotos"></label>` : ''}`;
};

// cómo se importa en cada sección: el botón de archivo (null = sin él), el de pegar y un ejemplo de lo que se pega
const IMPORTAR = {
  productos: { archivo: 'Subir catálogo', acepta: ACEPTA_CATALOGO + ',.jpg,.jpeg,.png,.webp,.txt', pegar: 'Pegar lista de precios', ejemplo: 'Pan de masa madre - $4.50\nCroissant $2.25\nPastel de chocolate (8 porciones): $28' },
  sucursales: { archivo: 'Subir archivo', pegar: 'Pegar horario y dirección', ejemplo: 'Lunes a sábado de 8 a. m. a 6 p. m.\nEstamos en Calle 50, local 4' },
  delivery: { archivo: 'Subir archivo', pegar: 'Pegar texto', ejemplo: 'Entregamos en toda la ciudad. Cuesta $3.50 y es gratis desde $30. Demora 45 minutos.' },
  pagos: { pegar: 'Pegar texto', ejemplo: 'Aceptamos Yappy al 6000-0000 y efectivo al recibir.' },
  preguntas: { archivo: 'Subir archivo', pegar: 'Pegar preguntas', ejemplo: '¿Tienen estacionamiento? Sí, para clientes.\n¿Dan factura? Sí, factura fiscal.' },
  garantias: { archivo: 'Subir políticas', pegar: 'Pegar texto', ejemplo: 'Cambios hasta 7 días con la factura. No hay devolución de dinero en productos abiertos.' },
  promos: { archivo: 'Subir archivo', pegar: 'Pegar texto', ejemplo: '2x1 en croissants los martes hasta el 31 de enero.\nLos pasteles se piden con 2 días de anticipación.' },
  memoria: { archivo: 'Subir archivo', pegar: 'Pegar texto', ejemplo: 'Tenemos estacionamiento. Damos factura fiscal.' },
};
/** Las tres maneras de llenar una sección: subir un archivo, pegar un texto o escribirlo abajo. */
function metodos(id) {
  const m = IMPORTAR[id], { I: ico, esc } = C;
  if (leyendo && leyendoEn === id) return `<p class="imp__leyendo" role="status">${ico.rayo} Leyendo ${esc(leyendo)}…</p>`;
  const subir = m.archivo ? `<label class="btn btn--mini btn--suave imp__subir${leyendo ? ' imp__subir--no' : ''}">${ico.subir || ico.mas} ${m.archivo}<input type="file" data-importar="${id}" accept="${m.acepta || ACEPTA}" multiple${leyendo ? ' disabled' : ''}></label>` : '';
  return `<div class="imp__metodos">${subir}<button type="button" class="btn btn--mini btn--suave" data-pegar="${id}" aria-expanded="${pegando === id}">${ico.lapiz} ${m.pegar}</button><span class="gw__nota">o escríbelo abajo</span></div>
    ${pegando === id ? `<div class="imp__pegar"><textarea class="ed__texto" data-guia-campo="pegar-${id}" rows="4" maxlength="20000" placeholder="${esc('Ej.: ' + m.ejemplo)}" aria-label="${m.pegar}">${esc(borrador[`pegar-${id}`] ?? '')}</textarea>
      <div class="imp__acc"><button type="button" class="btn btn--mini btn--tinta" data-pegar-enviar="${id}"${leyendo ? ' disabled' : ''}>Ordenar con IA</button><button type="button" class="enlace-btn" data-pegar="${id}">Cancelar</button></div></div>` : ''}`;
}

/** Paso 1: importar (archivos o texto) y las secciones, una abierta a la vez. */
function pasoNegocio() {
  const { db, I: ico, esc } = C;
  const K = B.conocimiento, d = K.delivery;
  const filas = k => (K[k].length ? K[k] : [VACIOS[k]]);
  const campo = (k, n, f, ph, max, clase = '', nombre = ph) => `<input class="ed__input${clase}" data-k="${k}" data-n="${n}" data-f="${f}" value="${esc(filas(k)[n][f])}" maxlength="${max}" placeholder="${esc(ph)}" aria-label="${esc(nombre)}">`;
  const [ejNombre, ejPrecio = ''] = G.guiaTema('productos', K.giro).ejemplo[0].split(' — ');
  const quitar = (k, n) => K[k].length ? `<button type="button" class="icono-btn ent__quitar" data-k-quitar="${k}:${n}" aria-label="Quitar">${ico.cerrar}</button>` : '';
  const mas = (k, texto, max, tipo = '') => `<button type="button" class="btn btn--mini btn--suave" data-k-mas="${k}${tipo && ':' + tipo}"${K[k].length >= max ? ' disabled' : ''}>${ico.mas} ${texto}</button>`;
  const prods = filas('productos').map((p, n) => `<div class="ent__fila ent__fila--prod">${campo('productos', n, 'nombre', `Ej.: ${ejNombre}`, 80, '', 'Producto o servicio')}${campo('productos', n, 'precio', `Ej.: ${ejPrecio}`, 20, ' ent__precio', 'Precio')}${campo('productos', n, 'detalle', 'Detalle (opcional)', 160, ' ent__detalle')}${quitar('productos', n)}</div>`).join('');
  const sucs = filas('sucursales').map((s, n) => `<div class="ent__fila ent__fila--suc">${campo('sucursales', n, 'horario', 'Horario (ej.: lun a sáb 8 a. m. a 6 p. m.)', 160)}${campo('sucursales', n, 'direccion', 'Dirección, o «solo por WhatsApp»', 200)}
    <details class="ent__mas"${s.nombre || s.mapa || K.sucursales.length > 1 ? ' open' : ''}><summary>Nombre del local y mapa (opcional)</summary>${campo('sucursales', n, 'nombre', 'Nombre de la sucursal', 60)}${campo('sucursales', n, 'mapa', 'Enlace de Google Maps', 300)}</details>${quitar('sucursales', n)}</div>`).join('');
  const pregs = filas('preguntas').map((q, n) => `<div class="ent__fila ent__fila--preg">${campo('preguntas', n, 'pregunta', 'Pregunta (ej.: ¿Tienen estacionamiento?)', 160)}<textarea class="ed__texto" data-k="preguntas" data-n="${n}" data-f="respuesta" rows="2" maxlength="600" placeholder="Respuesta" aria-label="Respuesta">${esc(q.respuesta)}</textarea>${quitar('preguntas', n)}</div>`).join('');
  // la memoria se reparte en tres secciones: garantías, promociones y condiciones, y otros datos
  const EJ_MEM = { garantia: 'Ej.: Cambios hasta 7 días con la factura', regla: 'Ej.: Los pasteles se piden con 2 días de anticipación', promocion: 'Ej.: 2x1 en croissants los martes', dato: 'Ej.: Tenemos estacionamiento para clientes' };
  const filaMem = (m, n, tipoNuevo) => {
    const i = n ?? `nuevo-${tipoNuevo}`, nuevaFila = n === null ? ` data-tipo="${tipoNuevo}"` : '';
    const texto = `<input class="ed__input" data-k="memoria" data-n="${i}" data-f="texto"${nuevaFila} value="${esc(m.texto)}" maxlength="400" placeholder="${EJ_MEM[m.tipo]}" aria-label="${EJ_MEM[m.tipo].slice(5)}">`;
    const tipo = m.tipo === 'regla' || m.tipo === 'promocion'
      ? `<select class="ed__input ent__tipo" data-k="memoria" data-n="${i}" data-f="tipo"${nuevaFila} aria-label="Tipo"><option value="regla"${m.tipo === 'regla' ? ' selected' : ''}>Condición</option><option value="promocion"${m.tipo === 'promocion' ? ' selected' : ''}>Promoción</option></select>` : '';
    const vence = m.tipo === 'promocion' ? `<label class="ent__vence"><span>Hasta</span><input type="date" class="ed__input" data-k="memoria" data-n="${i}" data-f="vence"${nuevaFila} value="${esc(m.vence)}" aria-label="Válida hasta">${db.promoVencida(m) ? '<b class="ent__vencida">Vencida</b>' : ''}</label>` : '';
    return `<div class="ent__fila ent__fila--mem${tipo ? '' : ' ent__fila--solo'}">${tipo}${texto}${vence}${n === null ? '' : quitar('memoria', n)}</div>`;
  };
  const listaMem = (sec, tipoNuevo, texto) => {
    const suyas = K.memoria.map((m, n) => [m, n]).filter(([m]) => Imp.seccionDeMemoria(m.tipo) === sec);
    const html = suyas.length ? suyas.map(([m, n]) => filaMem(m, n)).join('') : filaMem({ tipo: tipoNuevo, texto: '', vence: '' }, null, tipoNuevo);
    return `<div class="ent__lista">${html}</div><div class="ent__acc">${mas('memoria', texto, db.BOT_MAX_MEMORIA, tipoNuevo)}</div>`;
  };
  const noAplica = (id, texto) => `<label class="ent__noaplica"><input type="checkbox" data-noaplica="${id}"${K.noAplica.includes(id) ? ' checked' : ''}> <span>${texto}</span></label>`;
  const dv = (f, etiqueta, ph, max) => `<label class="ed__campo"><span class="ed__etq">${etiqueta}</span><input class="ed__input" data-k="delivery" data-f="${f}" value="${esc(d[f])}" maxlength="${max}" placeholder="${ph}"></label>`;
  const frecuentes = G.frecuentes(K);
  const CUERPO = {
    productos: () => `<div class="gw__cols" aria-hidden="true"><span>Producto o servicio</span><span>Precio</span></div><div class="ent__lista">${prods}</div>
      <div class="ent__acc">${mas('productos', 'Agregar otro', db.BOT_MAX_PRODUCTOS)}</div>`,
    sucursales: () => `<div class="ent__lista">${sucs}</div><div class="ent__acc">${mas('sucursales', 'Agregar otra sucursal', db.BOT_MAX_SUCURSALES)}</div>`,
    delivery: () => `<div class="ent__si-no" role="radiogroup" aria-label="¿Haces entregas?"><button type="button" role="radio" data-delivery="si" aria-checked="${d.hay === true}">Sí, hacemos entregas</button><button type="button" role="radio" data-delivery="no" aria-checked="${d.hay === false}">No ofrecemos entregas</button></div>
      ${d.hay === true ? `<div class="ent__delivery">${dv('zonas', 'Zonas', 'Ej.: toda la ciudad y San Miguelito', 300)}${dv('costo', 'Costo', 'Ej.: $3.50, gratis desde $30', 120)}${dv('tiempo', 'Tiempo', 'Ej.: 45 a 60 minutos', 120)}${dv('minimo', 'Pedido mínimo (opcional)', 'Ej.: $10', 120)}</div>` : ''}`,
    pagos: () => listaPagos(C),
    preguntas: () => `${frecuentes.length ? `<div class="ia4__chips">${frecuentes.map(p => `<button type="button" data-preg-add="${esc(p)}">${ico.mas} ${esc(p)}</button>`).join('')}</div>` : ''}
      <div class="ent__lista">${pregs}</div><div class="ent__acc">${mas('preguntas', 'Agregar otra', db.BOT_MAX_PREGUNTAS)}</div>`,
    garantias: () => `${K.noAplica.includes('garantias') ? '' : listaMem('garantias', 'garantia', 'Agregar otra')}${K.memoria.some(m => m.tipo === 'garantia' && m.texto.trim()) ? '' : noAplica('garantias', 'No manejamos garantías ni devoluciones')}`,
    promos: () => `${K.noAplica.includes('promos') ? '' : listaMem('promos', 'regla', 'Agregar otra')}${K.memoria.some(m => Imp.seccionDeMemoria(m.tipo) === 'promos' && m.texto.trim()) ? '' : noAplica('promos', 'No tenemos promociones ni condiciones')}`,
    memoria: () => `${listaMem('memoria', 'dato', 'Agregar otro')}
      <label class="ed__campo"><span class="ed__etq">Notas libres (lo que no cabe arriba)</span>
        <textarea class="ed__texto" id="ed-ia" data-campo="info_ia" rows="4" maxlength="6000" placeholder="Ej.: Atendemos en español e inglés.">${esc(B.info_ia)}</textarea></label>
      <div class="ed__pie"><small class="ed__cuenta" data-cuenta-de="ed-ia">${B.info_ia.length} / 6000</small></div>`,
  };
  const T = temasIA(), { hechos, total } = avance();
  const conAyuda = (t, i) => {
    const g = G.guiaTema(t.id, K.giro), sig = T[i + 1];
    return `<div class="gw__preg"><b>${g.pregunta}</b><p>${g.ayuda}</p></div>
      ${K.noAplica.includes(t.id) ? '' : metodos(t.id)}
      ${CUERPO[t.id]()}
      <details class="gw__ej"><summary>Ver ejemplo</summary><ul>${g.ejemplo.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>
      ${sig ? `<button type="button" class="gw__sig" data-gw-tema="${sig.id}">Siguiente: ${sig.nombre} →</button>` : ''}`;
  };
  const avisosDatos = problemas().filter(p => !p.vacio && p.tema !== 'limites').map(p => `<li class="${p.error ? 'error' : ''}">${esc(p.texto)}</li>`).join('');
  const general = leyendo && !leyendoEn;
  return `<div class="gw__tarjeta imp" id="imp-general">
      <div class="subir4${general ? ' subir4--leyendo' : ''}" id="subir-zona">
        <label class="subir4__zona" for="bot-archivo">${ico.subir || ico.mas}<span><b>${general ? `Leyendo ${esc(leyendo)}…` : 'Importar información del negocio'}</b><small>${general ? 'La IA está repartiendo lo que encuentra. Puede tardar unos segundos.' : 'Sube uno o varios archivos: PDF, Word, Excel, fotos o texto. Revisas antes de guardar.'}</small></span></label>
        <input type="file" id="bot-archivo" accept="${ACEPTA}" multiple hidden${leyendo ? ' disabled' : ''}></div>
      <details class="ia4__contar"${borrador.contar ? ' open' : ''}><summary>${ico.lapiz} O pega texto / cuéntalo con tus palabras</summary>
        <textarea class="ed__texto" data-guia-campo="contar" rows="4" maxlength="20000" placeholder="Ej.: Somos una panadería en Obarrio. Abrimos de lunes a sábado de 7 a 6. El pan de masa madre cuesta $4.50 y aceptamos Yappy…" aria-label="Cuéntale de tu negocio">${esc(borrador.contar ?? '')}</textarea>
        <button type="button" class="btn btn--mini btn--tinta" data-guia-contar${leyendo ? ' disabled' : ''}>${leyendo ? 'Leyendo…' : 'Ordenar con IA'}</button></details>
    </div>
    <div class="gw__tarjeta gw__giro"><span class="gw__preg"><b>¿Qué tipo de negocio tienes?</b><p>${K.giro === 'otro' ? 'Escríbelo con tus palabras: el bot lo toma en cuenta al contestar.' : 'Así ves ejemplos parecidos al tuyo. Si no está, toca «Otro».'}</p></span>${chipsGiro()}</div>
    <div class="gw__tarjeta gw__datos">
      <header><h3>Lo que sabe tu bot</h3>
        <div class="ia4__avance"><b id="ia4-cuenta">${textoAvance(hechos, total)}</b><span role="progressbar" aria-label="Secciones necesarias listas" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${hechos}"><i id="ia4-barra" style="width:${Math.round(hechos / total * 100)}%"></i></span></div></header>
      <p class="gw__nota">La barra cuenta las necesarias: productos, horario y dirección, entregas y formas de pago. Lo marcado «Opcional» no frena la publicación.</p>
      ${avisosDatos ? `<ul class="ed__avisos">${avisosDatos}</ul>` : ''}
      <div class="ia4__lista">${T.map((t, i) => filaIA(t, conAyuda(t, i))).join('')}</div>
    </div>`;
}

// ------------------------------------------------------------------ revisar lo importado antes de guardar
const ROTULO = { nuevo: ['nuevo', 'Nuevo'], completa: ['nuevo', 'Completa'], cambia: ['revisar', 'No coincide'], elegir: ['revisar', 'Elige'] };
const SI_NO = v => (v === 'si' ? 'Sí' : v === 'no' ? 'No' : v);
const LARGOS = ['respuesta', 'detalle', 'texto', 'zonas'];
function campoRevision(item, c, n) {
  const { esc } = C;
  const ref = `${item.id}:${n}`;
  const entrada = () => {
    const v = c.valor ?? '', attrs = `data-rev="${ref}" aria-label="${c.etiqueta}"`;
    if (c.k === 'hay') return `<select class="ed__input" ${attrs}><option value="si"${v === 'si' ? ' selected' : ''}>Sí</option><option value="no"${v === 'no' ? ' selected' : ''}>No</option></select>`;
    if (c.k === 'vence') return `<input type="date" class="ed__input" ${attrs} value="${esc(v)}">`;
    if (LARGOS.includes(c.k) && (v.length > 48 || c.k === 'respuesta' || c.k === 'texto')) return `<textarea class="ed__texto ed__texto--bajo" rows="2" maxlength="600" ${attrs}>${esc(v)}</textarea>`;
    return `<input class="ed__input" ${attrs} maxlength="300" value="${esc(v)}">`;
  };
  if (!c.elegir) return `<label class="rev__campo rev__campo--${c.k}"><span>${c.etiqueta}</span>${entrada()}</label>`;
  const de = o => (o.actual ? 'Lo que tienes ahora' : `En ${o.fuentes.map(f => `«${esc(corto(f, 28))}»`).join(' y ')}`);
  return `<fieldset class="rev__elige${c.valor === null ? ' rev__elige--falta' : ''}" data-falta="${ref}"><legend>${c.etiqueta}: ¿cuál es el correcto?</legend>
    ${c.opciones.map((o, k) => `<label><input type="radio" name="${ref}" data-rev-op="${ref}:${k}"${c.valor === o.valor ? ' checked' : ''}><span><b>${esc(c.k === 'hay' ? SI_NO(o.valor) : o.valor)}</b><small>${de(o)}</small></span></label>`).join('')}
    ${c.valor === null || c.k === 'hay' ? '' : `<label class="rev__campo"><span>Puedes corregirlo</span>${entrada()}</label>`}</fieldset>`;
}
function itemRevision(item) {
  const { esc, db } = C;
  const [clase, rotulo] = ROTULO[Imp.estadoItem(item)];
  const nombres = item.campos.find(c => ['nombre', 'pregunta', 'texto', 'titulo', 'horario'].includes(c.k));
  const nombre = item.tipo === 'delivery' ? 'Entregas a domicilio'
    : item.tipo === 'pago' ? `${db.TIPOS_PAGO.find(t => t[0] === item.pago)?.[1] ?? 'Forma de pago'}`
      : item.tipo === 'sucursal' ? item.campos.find(c => c.k === 'nombre')?.valor || 'Tu local'
        : item.tipo === 'memoria' ? db.TIPOS_MEMORIA.find(t => t[0] === item.memoria)?.[1] ?? 'Dato'
          : item.tipo === 'pregunta' ? 'Pregunta' : nombres?.valor || nombres?.antes || 'Producto';
  // de lo que ya existe solo se muestra lo que cambia; de lo nuevo, todo lo que trae
  const campos = item.campos.map((c, n) => [c, n]).filter(([c]) => (c.elegir || (c.cambia && c.opciones.length)) && !(item.tipo === 'producto' && c.k === 'nombre' && !item.nuevo));
  return `<article class="rev__item${item.incluir ? '' : ' rev__item--fuera'}" data-item="${item.id}">
    <header><label><input type="checkbox" data-rev-incluir="${item.id}"${item.incluir ? ' checked' : ''}> <b>${esc(nombre)}</b></label><em class="est est--${clase}">${rotulo}</em></header>
    <div class="rev__campos">${campos.map(([c, n]) => campoRevision(item, c, n)).join('')}</div></article>`;
}
function revisionHtml() {
  const { items, repetidos, fuera, notas } = pendiente;
  const T = temasIA(), cuenta = e => items.filter(i => Imp.estadoItem(i) === e).length;
  const partes = [
    [cuenta('nuevo') + cuenta('completa'), 'nuevo', 'nuevos'], [cuenta('cambia'), 'no coincide con lo guardado', 'no coinciden con lo guardado'], [cuenta('elegir'), 'por elegir', 'por elegir'],
  ].filter(([n]) => n).map(([n, uno, varios]) => `<b>${n}</b> ${n === 1 ? uno : varios}`);
  if (repetidos) partes.push(`${repetidos} ya ${repetidos === 1 ? 'lo tenías' : 'los tenías'}`);
  const choca = items.some(i => i.campos.some(c => c.elegir && c.antes));
  const grupos = Imp.ORDEN.map(sec => [sec, items.filter(i => i.seccion === sec)]).filter(([, l]) => l.length);
  return `<div class="gw__tarjeta rev__resumen">
      <p>${partes.join(' · ')}</p>
      ${notas.map(n => `<p class="gw__nota">${C.esc(n)}</p>`).join('')}
      ${fuera ? '<p class="gw__nota">El material también trae datos de otras secciones: para sumarlos, usa «Importar información del negocio».</p>' : ''}
      ${choca ? '<div class="rev__todo"><span>Donde no coincide con lo que ya tienes:</span><button type="button" class="btn btn--mini btn--suave" data-rev-todo="nuevo">Usar lo nuevo</button><button type="button" class="btn btn--mini btn--suave" data-rev-todo="mio">Conservar lo mío</button></div>' : ''}
    </div>
    ${grupos.map(([sec, lista]) => `<details class="gw__tarjeta rev__grupo" open data-grupo="${sec}"><summary><b>${T.find(t => t.id === sec)?.nombre ?? sec}</b><small>${lista.length}</small></summary>
      ${sec === 'pagos' ? '<p class="gw__nota">Las formas de pago se guardan al momento: son las mismas de tus cobros y no esperan a publicar.</p>' : ''}
      ${lista.map(itemRevision).join('')}</details>`).join('')}`;
}
const botonGuardar = () => {
  const n = pendiente.items.filter(i => i.incluir).length;
  return `<button type="button" class="btn btn--tinta" data-rev-guardar${n ? '' : ' disabled'}>${n ? `Guardar ${n}<span class="gw__largo">en mi borrador</span>` : 'Nada marcado'}</button>`;
};
const pieRevision = () => `<button type="button" class="btn btn--suave" data-rev-descartar>Descartar</button>${botonProbar()}${botonGuardar()}`;
function pintarBotonGuardar() { const b = C.$('[data-rev-guardar]'); if (b) b.outerHTML = botonGuardar(); }
const enAsistente = () => enGuia() && As.vista() === 'asistente';
const itemDe = id => (enAsistente() ? As.items() : pendiente?.items)?.find(i => i.id === id);
/** Escribe en el borrador lo que el dueño aceptó. */
function aplicarItems(items) {
  const { db } = C;
  foto();
  const r = Imp.aplicar(items, B.conocimiento, { lista: [...db.pagos()], agregar: db.agregarPago, editar: db.editarPago },
    { productos: db.BOT_MAX_PRODUCTOS, sucursales: db.BOT_MAX_SUCURSALES, preguntas: db.BOT_MAX_PREGUNTAS, memoria: db.BOT_MAX_MEMORIA });
  B.conocimiento = db.normalizarBot(B).conocimiento;
  B.conocimiento.noAplica = B.conocimiento.noAplica.filter(x => !r.secciones.includes(x));
  return r;
}
function guardarImportado() {
  const { db, aviso } = C;
  const faltan = Imp.sinElegir(pendiente.items);
  if (faltan) {
    aviso(`Falta elegir ${faltan === 1 ? '1 dato' : `${faltan} datos`}: márcalo o quita la casilla.`, true);
    const primero = C.$('.rev__item:not(.rev__item--fuera) .rev__elige--falta');
    if (primero) { primero.closest('details').open = true; primero.scrollIntoView({ block: 'center' }); primero.querySelector('input')?.focus({ preventScroll: true }); }
    return;
  }
  const conPagos = pendiente.items.some(i => i.incluir && i.tipo === 'pago');
  const items = pendiente.items;
  pendiente = null; abiertos.clear();
  const r = aplicarItems(items);
  nuevas = new Set(r.secciones);
  cambio(); paso = {}; mostrarEnCelular();
  const tope = r.sinLugar ? ` ${r.sinLugar} no cupieron (llegaste al máximo).` : '';
  aviso(`Guardamos ${r.guardados === 1 ? '1 dato' : `${r.guardados} datos`} en tu borrador.${conPagos ? ' Las formas de pago quedaron guardadas.' : ''}${tope} Publica para que tus clientes lo reciban.`);
  C.$('.gw__datos')?.scrollIntoView({ block: 'start' });
}

const ajuste = (titulo, ayuda, cuerpo) => `<div class="gw__ajuste"><span class="gw__preg"><b>${titulo}</b><p>${ayuda}</p></span>${cuerpo}</div>`;
const elegirUno = (etiqueta, botones) => `<div class="gw__seg" role="radiogroup" aria-label="${etiqueta}">${botones.map(([dato, marcado, texto]) => `<button type="button" role="radio" ${dato} aria-checked="${marcado}">${texto}</button>`).join('')}</div>`;

/** Paso 2: cómo habla. */
function pasoPersonalidad() {
  const K = B.conocimiento;
  const pideUbicacion = typeof K.chat?.ubicacion === 'boolean' ? K.chat.ubicacion : K.delivery.hay === true;
  const muestra = K.tono === 'formal' ? 'Buenas tardes. Con mucho gusto. ¿Para qué fecha lo necesita?' : '¡Hola! Claro que sí 😊 ¿Para qué día lo quieres?';
  return `<div class="gw__tarjeta">
    ${ajuste('Tono', 'Cómo le habla a tus clientes.', `${elegirUno('Tono', [['data-tono="cercano"', K.tono === 'cercano', 'Cercano: tutea, cálido'], ['data-tono="formal"', K.tono === 'formal', 'Formal: trata de usted']])}<p class="gw__muestra"><small>Por ejemplo</small>${muestra}</p>`)}
    ${ajuste('Botones para elegir', 'El cliente toca una opción en vez de escribirla.', elegirUno('Botones para que el cliente elija', [['data-chat="botones:si"', K.chat?.botones !== false, 'Sí, con botones'], ['data-chat="botones:no"', K.chat?.botones === false, 'No, solo texto']]))}
    ${ajuste('Pedir la ubicación con un botón', 'Útil para entregas o visitas a domicilio.', elegirUno('Pedir la ubicación con botón', [['data-chat="ubicacion:si"', pideUbicacion, 'Sí'], ['data-chat="ubicacion:no"', !pideUbicacion, 'No']]))}
  </div>`;
}

/** Paso 3: cotizar y cobrar. */
function pasoCobros() {
  return `<div class="gw__tarjeta gw__cobros">${editorCotizar()}</div>
    <p class="gw__nota">Las formas de pago se llenan en el paso 1. <button type="button" class="enlace-btn" data-gw-tema="pagos">Revisarlas</button></p>`;
}

/** Paso 4: cuándo contesta, cuándo te pasa el chat y cuánto gasta (bots.conocimiento.limites). */
function pasoAtencion() {
  const { esc } = C;
  const l = B.conocimiento.limites, h = l.horario;
  const casilla = (dato, marcada, titulo, ayuda) => `<label class="gw__check"><input type="checkbox" data-lim="${dato}"${marcada ? ' checked' : ''}><span><b>${titulo}</b><small>${ayuda}</small></span></label>`;
  return `<div class="gw__tarjeta">
      <h3>Cuándo contesta</h3>
      ${casilla('activo', h.activo, 'Solo en un horario', 'Sin marcar, contesta a toda hora.')}
      ${h.activo ? `<div class="gw__dias" role="group" aria-label="Días">${DIAS_SEM.map((d, i) => `<label><input type="checkbox" data-lim="dia" value="${i}"${h.dias.includes(i) ? ' checked' : ''}><span>${d}</span></label>`).join('')}</div>
      <div class="gw__horas"><label class="ed__campo"><span class="ed__etq">Desde</span><input class="ed__input" type="time" data-lim="desde" value="${h.desde}"></label>
        <label class="ed__campo"><span class="ed__etq">Hasta</span><input class="ed__input" type="time" data-lim="hasta" value="${h.hasta}"></label></div>
      <p class="gw__nota">Fuera de ese horario no contesta ni manda recordatorios; los mensajes quedan en Conversaciones.</p>` : ''}
    </div>
    <div class="gw__tarjeta">
      <h3>Cuándo te pasa el chat</h3>
      <label class="ed__campo"><span class="ed__etq">Si un cliente habla de esto, el bot no contesta solo</span>
        <select class="ed__input" data-lim="rubro">${RUBROS.map(([v, t]) => `<option value="${v}"${l.rubro === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="ed__campo"><span class="ed__etq">Palabras tuyas, separadas por comas (opcional)</span>
        <input class="ed__input" data-lim="palabras" value="${esc(l.palabras)}" maxlength="400" placeholder="Ej.: demanda, reembolso, fuga"></label>
      <p class="gw__nota">Manda una sola respuesta segura, se apaga en ese chat y te avisa como urgente.</p>
      ${casilla('atento', l.atento, 'La IA sigue pendiente del chat', 'Aunque ya te haya avisado o alguien haya escrito (espera 15 minutos). Solo calla 12 horas si tocas «Atender yo este chat».')}
    </div>
    <div class="gw__tarjeta">
      <h3>Límites y gasto</h3>
      <p class="ent__uso" id="ent-uso" aria-live="polite">${usoTexto()}</p>
      <label class="ed__campo"><span class="ed__etq">Tope de respuestas automáticas por chat al día</span>
        <select class="ed__input" data-lim="porChat">${[15, 30, 50, 100].map(n => `<option value="${n}"${l.porChat === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <p class="gw__nota">Al llegar al tope, el chat queda para una persona. Los «gracias» se contestan sin gastar IA.</p>
    </div>
    ${reglasHtml()}`;
}
/** Lo que se cambia en el paso 4 va directo al borrador, igual que desde la ventana del modo con menú. */
function cambiarLimite(t) {
  const l = B.conocimiento.limites, h = l.horario, k = t.dataset.lim;
  if (k === 'palabras') return;                                   // se guarda mientras se escribe
  if (k === 'dia') {
    const d = +t.value, dias = t.checked ? [...h.dias, d].sort() : h.dias.filter(x => x !== d);
    if (!dias.length) { t.checked = true; return C.aviso('Elige al menos un día.', true); }
    foto(); h.dias = dias;
  } else if (k === 'desde' || k === 'hasta') {
    if (!t.value) { t.value = h[k]; return; }
    foto(); h[k] = t.value;
  } else {
    foto();
    if (k === 'atento') l.atento = t.checked;
    else if (k === 'porChat') l.porChat = Number(t.value);
    else if (k === 'rubro') l.rubro = t.value;
    else if (k === 'activo') { h.activo = t.checked; if (h.activo && !h.dias.length) h.dias = [1, 2, 3, 4, 5, 6]; }
  }
  const volver = `[data-lim="${k}"]${k === 'dia' ? `[value="${t.value}"]` : ''}`;
  cambio(); C.$(volver)?.focus({ preventScroll: true });
}

/** Paso 5: cómo quedó cada sección, lo que conviene completar y publicar. */
function pasoPublicar() {
  const { db, esc } = C;
  const P = problemas(), T = temasIA();
  const cambios = hayCambios(), activo = db.bot().activo;
  const faltan = T.filter(t => !t.listo && !t.opcional);
  const fila = (clase, texto, tema, boton) => `<li class="${clase}"><span>${texto}</span><button type="button" data-gw-tema="${tema}">${boton}</button></li>`;
  const pendientes = [
    pendiente ? fila('gw__revisa--aviso', '<b>Sin revisar:</b> hay datos importados que todavía no guardas.', 'importado', 'Revisar') : '',
    ...P.map(p => fila(p.error ? 'gw__revisa--error' : 'gw__revisa--aviso', `<b>${p.error ? 'Falta' : 'Revisa'}:</b> ${esc(p.texto)}`, p.tema || 'productos', 'Ir')),
    ...faltan.map(t => fila('', `<b>Sin configurar:</b> ${t.nombre}. Si preguntan por eso, te pasa el chat.`, t.id, 'Completar')),
  ].join('');
  return `<div class="gw__tarjeta">
      <h3>Lo que sabe tu bot</h3>
      <ul class="res">${T.map(t => `<li><span class="res__txt"><span class="ia4__nombre"><b>${t.nombre}</b>${insignia(t)}</span><small>${esc(t.resumen)}</small></span><button type="button" data-gw-tema="${t.id}">${accion(t)}</button></li>`).join('')}</ul>
      <p class="gw__nota">Tono ${B.conocimiento.tono === 'formal' ? 'formal' : 'cercano'} · ${B.conocimiento.cotizar.activo ? 'prepara cotizaciones' : 'no cotiza'} · ${B.conocimiento.limites.horario.activo ? `contesta de ${B.conocimiento.limites.horario.desde} a ${B.conocimiento.limites.horario.hasta}` : 'contesta a toda hora'}</p>
    </div>
    <div class="gw__tarjeta">
      <h3>${faltan.length || P.length || pendiente ? 'Conviene completar' : 'Todo listo'}</h3>
      ${pendientes ? `<ul class="gw__revisa">${pendientes}</ul><p class="gw__nota">Lo opcional puede quedar vacío: se puede publicar así.</p>` : '<p class="gw__estado gw__estado--activo">No falta nada necesario.</p>'}
    </div>
    <div class="gw__tarjeta">
      <h3>Publicar y encender</h3>
      <p class="gw__estado gw__estado--${cambios ? 'borrador' : activo ? 'activo' : 'apagado'}">${cambios
    ? `<b>Tienes cambios sin publicar.</b> ${activo ? 'Tus clientes todavía reciben la versión anterior.' : 'Publícalos y enciende el bot cuando quieras.'}`
    : activo ? '<b>El bot está encendido</b> y contesta con lo que ves aquí.' : '<b>El bot está apagado:</b> todavía no le responde a tus clientes.'}</p>
      <div class="gw__botones">
        <button type="button" class="btn btn--tinta" data-gw-publicar${cambios ? '' : ' disabled'}>Publicar cambios</button>
        <button type="button" class="btn btn--suave" data-probar>${C.I.play} Probar el bot</button>
        <button type="button" class="btn btn--suave" data-gw-encender>${activo ? 'Apagar el bot' : 'Encender el bot'}</button>
      </div>
    </div>`;
}

const enAngosto = () => window.matchMedia('(max-width: 1000px)').matches;
function irPaso(n, foco = true) {
  As.ponerVista('datos');
  pasoIA = Math.max(0, Math.min(PASOS.length - 1, n));
  dibujarLienzo();
  if (foco) C.$('#gw-titulo')?.focus({ preventScroll: true });
  const arriba = C.$('.gw__pasos');
  if (arriba && enAngosto()) window.scrollTo({ top: arriba.getBoundingClientRect().top + window.scrollY - 64 });
}
/** Ir a donde se arregla algo: un tema del paso 1, o el paso 4 si es de los límites. */
function irTema(id) {
  if (id === 'limites') return irPaso(3);
  if (id === 'importado' || pendiente) return irPaso(0);
  abrir(id); nuevas.delete(id); irPaso(0, false);
  const d = C.$(`details[data-ent="${id}"]`); if (!d) return;
  d.scrollIntoView({ block: enAngosto() ? 'center' : 'nearest' });
  d.querySelector('.ia4__cuerpo input:not([type="file"]), .ia4__cuerpo textarea, .ia4__cuerpo button')?.focus({ preventScroll: true });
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
  if (enGuia()) {
    p.innerHTML = `<div class="panel4__vista panel4__vista--fijo">
      <header><span class="gw__vp"><b>Vista previa</b><small id="gw-vp-estado"></small></span><span class="panel4__botones"><button type="button" class="btn btn--mini btn--suave" data-reiniciar>Reiniciar prueba</button><button type="button" class="panel4__cerrar icono-btn" data-cerrar-panel aria-label="Cerrar">${I.cerrar}</button></span></header>
      <p class="gw__vpnota" id="gw-vp-nota"></p>
      <div class="cel" id="cel"></div>
    </div>`;
    return mostrarEnCelular();
  }
  p.innerHTML = `<div class="panel4__vista panel4__vista--fijo">
      <header><b>Así lo verá tu cliente</b><span class="panel4__botones"><button type="button" class="btn btn--mini btn--suave" data-reiniciar>Reiniciar</button><button type="button" class="panel4__cerrar icono-btn" data-cerrar-panel aria-label="Cerrar">${I.cerrar}</button></span></header>
      <div class="cel" id="cel"></div>
      <p class="nota" id="cel-ayuda"></p>
    </div>`;
  mostrarEnCelular();
}

// ------------------------------------------------------------------ dibujar
const crecer = t => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; };
/** Para que un botón siga enfocado después de redibujar (con teclado no se pierde el sitio). */
function focoEn(l) {
  const a = document.activeElement;
  if (!a || a.tagName !== 'BUTTON' || !l.contains(a)) return '';
  const d = [...a.attributes].find(x => x.name.startsWith('data-'));
  return d ? `button[${d.name}="${CSS.escape(d.value)}"]` : '';
}
function dibujarLienzo() {
  const l = C.$('#lienzo'); if (!l) return;
  const fl = conFlujo(), raiz = C.$('#flujo-bot');
  if (fl) L.antes();
  const hoja = C.$('#gw-scroll'), y = hoja && hoja.dataset.paso === String(pasoIA) ? hoja.scrollTop : 0;
  const volver = enGuia() ? focoEn(l) : '';
  raiz?.classList.toggle('flujo4--fl', fl);
  raiz?.classList.toggle('flujo4--guia', enGuia());
  raiz?.classList.toggle('flujo4--oscuro', fl && L.esOscuro());
  l.innerHTML = intro ? bienvenida() : fl ? L.lienzo() : guion();
  if (fl) L.despues();
  C.$$('textarea', l).forEach(crecer);
  const nueva = C.$('#gw-scroll'); if (nueva) nueva.scrollTop = y;
  if (C.$('#ch-hilo')) As.despuesDeDibujar();
  if (volver) C.$(volver)?.focus({ preventScroll: true });
  if (!uso && C.$('#ent-uso')) cargarUso();
}
function pintarBarra() {
  const b = C.$('.flujo4__barra'), tipo = enGuia() ? 'guia' : 'menu';
  if (b && b.dataset.tipo !== tipo) { b.innerHTML = barra(); b.dataset.tipo = tipo; }
}
/** En pantallas anchas el asistente ocupa lo que queda de alto: se desplaza por dentro, no la página. */
function medir() {
  const r = C.$('#flujo-bot'); if (!r) return;
  if (!r.classList.contains('flujo4--guia')) return r.style.removeProperty('--gw-alto');
  r.style.setProperty('--gw-alto', `${Math.max(480, window.innerHeight - (r.getBoundingClientRect().top + window.scrollY) - 14)}px`);
}
function dibujar() { pintarBarra(); dibujarLienzo(); pintarPanel(); pintarEstado(); medir(); }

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
  if (enGuia()) { pintarPasos(); pintarVista(); }
  const rev = $('#bot-revisar');
  if (rev) { rev.hidden = !P.length; rev.className = 'flujo4__revisar' + (errores ? ' flujo4__revisar--error' : ''); rev.textContent = errores ? `${errores} ${errores === 1 ? 'cosa falta' : 'cosas faltan'}` : `${P.length} por revisar`; }
}
/** Debajo de «Vista previa»: qué es lo que se está probando. */
function pintarVista() {
  const el = C.$('#gw-vp-estado'); if (!el) return;
  const cambios = hayCambios(), activo = C.db.bot().activo;
  el.textContent = cambios ? 'Pruebas tu borrador' : activo ? 'Igual a lo publicado' : 'Prueba: el bot está apagado';
  const nota = C.$('#gw-vp-nota');
  if (nota) { nota.hidden = !cambios && activo; nota.textContent = cambios ? 'Tus clientes todavía no reciben estos cambios.' : 'Todavía no le responde a tus clientes.'; }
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
  else if (B.modo === 'ia') pintarResumenes();
}
/** Ir a un paso o abrir una opción. alternar: si ya estaba abierta, se cierra. */
function elegir(s, alternar = false) {
  if (s.startsWith('fl:')) return L.elegir(s);
  if (enGuia() && (s === 'ia' || s === 'saludo' || s === 'inicio')) return irTema(problemas().find(p => p.sel === 'ia')?.tema || 'productos');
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
    B = db.normalizarBot(db.guardarBot(limpio)); convertido = false;   // copia: editar no debe tocar lo publicado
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
  const remedir = () => { C.$$('#flujo-bot textarea').forEach(crecer); medir(); };
  const alCambiarTamano = () => { if (!C.$('#flujo-bot')) return window.removeEventListener('resize', alCambiarTamano); medir(); };
  window.addEventListener('resize', alCambiarTamano);
  document.fonts?.ready.then(remedir); setTimeout(remedir, 600);
  const reloj = setInterval(() => { if (!C.$('#flujo-bot')) return clearInterval(reloj); pintarEstado(); }, 30000);

  // el cuadro del asistente: Enter envía (Mayús+Enter hace otra línea); en el celular, el botón
  raiz.addEventListener('submit', e => { if (!e.target.hasAttribute?.('data-ch-form')) return; e.preventDefault(); As.enviar(C.$('[data-ch-texto]').value); });
  raiz.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.dataset?.chTexto !== undefined && !enAngosto()) { e.preventDefault(); return As.enviar(e.target.value); }
    const mas = e.key === 'Escape' && C.$('.gw__mas[open]'); if (mas) { mas.open = false; C.$('summary', mas)?.focus(); }
  });
  raiz.addEventListener('click', e => {
    const mas = C.$('.gw__mas[open]'); if (mas && !e.target.closest('.gw__mas summary')) mas.open = false;
    if (e.target.closest('#cel') && !(conFlujo() && e.target.closest('[data-fl-cel-op], [data-fl-cel-lista], [data-fl-cel-cerrar], [data-fl-cel-saltar]'))) return;
    if (pendiente && clicRevision(e)) return;
    const t = e.target.closest('[data-sel], [data-fl-sel], button'); if (!t) return;
    const d = t.dataset;
    // las formas de pago se cambian aquí mismo, sin salir del bot
    if (clicPago(C, t, () => { if (C.$('#flujo-bot')) dibujar(); })) return;
    if (conFlujo() && L.click(t)) return;
    if (d.vista) { As.ponerVista(d.vista); dibujarLienzo(); pintarEstado(); return C.$(`[data-vista="${d.vista}"]`)?.focus({ preventScroll: true }); }
    if (enAsistente() && As.click(t)) return;
    if (d.gwPaso !== undefined) return irPaso(+d.gwPaso);
    if (d.gwTema) return irTema(d.gwTema);
    if (d.gwPrueba) { if (enAngosto()) document.body.classList.add('panel4-abierto'); return preguntarIA(d.gwPrueba); }
    if (t.hasAttribute('data-gw-publicar')) return publicar();
    if (t.hasAttribute('data-gw-encender')) return $('#bot-activo').click();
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
      const [k, tipo] = d.kMas.split(':'), vacio = VACIOS[k] && { ...VACIOS[k], ...(tipo && { tipo }) };
      if (!vacio) return; foto();
      const lista = B.conocimiento[k];
      // si no había ninguna, la fila en blanco que se ve también cuenta
      if (k === 'memoria' ? !lista.some(m => Imp.seccionDeMemoria(m.tipo) === Imp.seccionDeMemoria(tipo)) : !lista.length) lista.push({ ...vacio });
      lista.push(vacio); abrir(k === 'memoria' ? Imp.seccionDeMemoria(tipo) : k); cambio();
      return C.$(`[data-k="${k}"][data-n="${lista.length - 1}"][data-f="${k === 'memoria' ? 'texto' : Object.keys(VACIOS[k])[0]}"]`)?.focus();
    }
    if (d.pegar) { pegando = pegando === d.pegar ? '' : d.pegar; dibujarLienzo(); return C.$(`[data-guia-campo="pegar-${pegando}"]`)?.focus(); }
    if (d.pegarEnviar) {
      const texto = String(borrador[`pegar-${d.pegarEnviar}`] ?? '').trim();
      if (texto.length < 4) return aviso('Pega o escribe el texto primero.', true);
      return procesarArchivos([textoComoArchivo(texto, 'lo que pegaste.txt')], d.pegarEnviar, `pegar-${d.pegarEnviar}`);
    }
    if (d.kQuitar) { const [k, n] = d.kQuitar.split(':'); foto(); B.conocimiento[k]?.splice(+n, 1); return cambio(); }
    if (d.delivery) { foto(); B.conocimiento.delivery.hay = d.delivery === 'si'; abrir('delivery'); return cambio(); }
    if (d.pregAdd) {
      foto(); const K = B.conocimiento;
      K.preguntas = [...K.preguntas.filter(q => q.pregunta.trim() || q.respuesta.trim()), { pregunta: d.pregAdd, respuesta: '' }]; cambio();
      return C.$(`textarea[data-k="preguntas"][data-n="${K.preguntas.length - 1}"]`)?.focus();
    }
    if (d.cotizar) {
      const [k, v] = d.cotizar.split(':'); foto();
      B.conocimiento.cotizar[k] = k === 'envio' ? v : v === 'si'; return cambio();
    }
    if (d.tono) { foto(); B.conocimiento.tono = d.tono === 'formal' ? 'formal' : 'cercano'; return cambio(); }
    if (d.chat) { const [k, v] = d.chat.split(':'); foto(); (B.conocimiento.chat ||= { botones: true, ubicacion: null })[k] = v === 'si'; return cambio(); }
    if (t.hasAttribute('data-limites')) return cuidado();
    if (d.guiaGiro) {
      foto(); B.conocimiento.giro = d.guiaGiro;
      if (!B.conocimiento.limites.rubro && ['comida', 'salud'].includes(d.guiaGiro)) B.conocimiento.limites.rubro = d.guiaGiro;   // lo que se cuida, según el negocio
      cambio();
      if (d.guiaGiro === 'otro') C.$('[data-giro-otro]')?.focus();
      return;
    }
    if (t.hasAttribute('data-guia-contar')) {
      const texto = String(borrador.contar ?? '').trim();
      if (texto.length < 15) return aviso('Cuéntale un poco más de tu negocio.', true);
      return procesarArchivos([textoComoArchivo(texto, 'lo que escribiste.txt')], '', 'contar');
    }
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
    const ent = e.target.dataset?.ent;
    if (!ent) return;
    if (!e.target.open) return abiertos.delete(ent);
    abiertos.add(ent); C.$$('textarea', e.target).forEach(crecer);
    if (nuevas.delete(ent)) pintarResumenes();
  }, true);
  // «Sube tu catálogo»: elegir el archivo o soltarlo encima de la zona
  raiz.addEventListener('change', e => {
    const d = e.target.dataset ?? {};
    if (e.target.hasAttribute?.('data-ch-archivo')) { const f = [...e.target.files]; e.target.value = ''; return As.adjuntar(f); }
    if ((pendiente || As.items()) && cambioRevision(e.target)) return void As.recordar();
    if (e.target.id === 'bot-archivo' && e.target.files?.length) procesarArchivos(e.target.files);
    else if (d.importar && e.target.files?.length) procesarArchivos(e.target.files, d.importar);
    else if (d.noaplica) {
      foto(); const K = B.conocimiento;
      K.noAplica = e.target.checked ? [...K.noAplica, d.noaplica] : K.noAplica.filter(x => x !== d.noaplica);
      abrir(d.noaplica); cambio(); C.$(`[data-noaplica="${d.noaplica}"]`)?.focus({ preventScroll: true });
    }
    else if (e.target.dataset?.k === 'memoria' && e.target.dataset.f === 'vence') cambio();
    else if (e.target.dataset?.lim) cambiarLimite(e.target);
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
    if (t.dataset.rev) {
      const [id, n] = t.dataset.rev.split(':'), c = itemDe(id)?.campos[+n]; if (c) c.valor = t.value; if (enAsistente()) As.recordar();
      return;
    }
    if (t.dataset.chTexto !== undefined) return As.escribio(t);
    if (t.dataset.guiaCampo) { borrador[t.dataset.guiaCampo] = t.value; return; }
    if (t.dataset.giroOtro !== undefined) { foto(true); B.conocimiento.giroOtro = t.value; return cambio(false); }
    if (t.dataset.lim === 'palabras') { foto(true); B.conocimiento.limites.palabras = t.value; return cambio(false); }
    if (k && !t.closest('#cel')) {
      foto(true);
      if (k === 'delivery') B.conocimiento.delivery[t.dataset.f] = t.value;
      else if (k === 'cotizar') B.conocimiento.cotizar[t.dataset.f] = t.dataset.f === 'tope' ? Math.max(0, Number(t.value) || 0) : t.value;
      else {
        const lista = B.conocimiento[k]; if (!lista) return;
        // la fila en blanco de una sección de la memoria se crea al escribir, con el tipo de esa sección
        if (t.dataset.n.startsWith('nuevo-')) {
          const n = lista.push({ ...VACIOS[k], tipo: t.dataset.tipo }) - 1;
          C.$$(`[data-n="${t.dataset.n}"]`, t.closest('.ent__fila')).forEach(x => { x.dataset.n = n; });
        }
        const fila = (lista[+t.dataset.n] ??= { ...VACIOS[k] }); fila[t.dataset.f] = t.value;
      }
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
      B = db.normalizarBot(db.guardarBot(limpio)); convertido = false;   // copia: editar no debe tocar lo publicado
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
    const nombre = (l.slice(0, m.index) + l.slice(m.index + m[0].length)).replace(/[\s:–—\-|,.]+$/, '').replace(/^[\s:–—\-|,.]+/, '').trim();
    return { nombre: nombre.slice(0, 80), precio, detalle: '' };
  }).filter(p => p.nombre);
}
const RUBROS = [['', 'Nada especial'], ['comida', 'Comida: alergias, intolerancias o algo que cayó mal'], ['salud', 'Salud: síntomas graves o urgentes'], ['otro', 'Otra cosa (escribe las palabras)']];
const DIAS_SEM = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
/** Qué no contesta solo y en qué horario contesta (bots.conocimiento.limites). */
function cuidado() {
  const { esc } = C;
  const l = B.conocimiento.limites, h = l.horario;
  const gasto = B.modo !== 'ia' ? '' : `<label class="campo campo--casilla"><input type="checkbox" name="atento"${l.atento ? ' checked' : ''}> <span>La IA sigue pendiente del chat</span></label>
    <p class="nota">Aunque ya te haya avisado o alguien haya escrito (espera 15 minutos). Solo calla 12 horas si tocas «Atender yo este chat».</p>
    <label class="campo"><span>Tope de respuestas automáticas por chat al día</span><select name="porChat">${[15, 30, 50, 100].map(n => `<option value="${n}"${l.porChat === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <p class="nota">Al llegar al tope, el chat queda para una persona. Los «gracias» se contestan sin gastar IA.</p>`;
  C.dialogo('Límites y disponibilidad', `${gasto}<label class="campo"><span>Cuando un cliente hable de esto, el bot no contesta solo</span>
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
// ------------------------------------------------------------------ importar: archivos o texto → revisión
// una frase por línea: así también se entiende sin IA (la demostración)
const enLineas = texto => String(texto).replace(/(?<=[^.\s]{3}[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/g, '\n');
const textoComoArchivo = (texto, nombre) => new File([enLineas(texto)], nombre, { type: 'text/plain' });
/** Lee uno o varios materiales (hasta MAX_ARCHIVOS): archivos, o textos ya listos {tipo:'texto', nombre, texto}.
    Devuelve { lecturas: [{ fuente, L }], notas }. seccion: solo esa parte. pregunta: lo que se le había preguntado. */
async function leerMateriales(lista, { seccion = '', pregunta = '', preguntaId = '', avance = () => {} } = {}) {
  const { db } = C;
  let materiales = [...lista];
  const notas = [], lecturas = [];
  if (materiales.length > MAX_ARCHIVOS) { notas.push(`Se leyeron los primeros ${MAX_ARCHIVOS} archivos (es el máximo por vez).`); materiales = materiales.slice(0, MAX_ARCHIVOS); }
  const sabidas = () => [...B.conocimiento.memoria, ...lecturas.flatMap(l => l.L.memoria ?? [])].map(m => m.texto.trim()).filter(Boolean).slice(0, 60);
  for (const [k, material] of materiales.entries()) {
    const archivo = typeof File !== 'undefined' && material instanceof File;
    avance(archivo ? material.name : material.nombre, k, materiales.length);
    let leido;
    if (!archivo) leido = material;
    else try { leido = await leerArchivoBot(material); } catch (e) { notas.push(e.message || `No se pudo abrir «${material.name}».`); continue; }
    let L;
    try {
      const r = await db.leerArchivoIA(leido, { seccion, ya: sabidas(), pregunta });
      if (r.demo || r.codigo === 'ia_apagada' || r.codigo === 'plan') {
        // sin IA: lo que se pueda sacar de una tabla o un texto (PDF y fotos necesitan la IA)
        if (leido.tipo === 'pdf' || leido.tipo === 'imagen') { notas.push(`«${leido.nombre}»: ${r.demo ? 'en la demostración no se leen PDF ni fotos; con tu cuenta los lee la IA.' : r.error}`); continue; }
        const suelto = archivo ? leido : { ...leido, texto: enLineas(leido.texto) };
        L = lecturaLocal(suelto, leerLista);
        if (leido.tipo === 'texto') { const n = Ch.negocioDelTexto(leido.texto); if (n) { L.negocio = n; L.memoria = L.memoria.filter(m => !Ch.soloDiceOficio(m.texto)); } }
        if (preguntaId) Ch.segunPregunta(L, preguntaId, leido.texto);
        const explica = r.demo ? 'En la demostración se lee sin IA, solo lo más evidente. Con tu cuenta lo lee la IA.' : `${r.error} Por ahora se leyó sin IA, solo lo más evidente.`;
        if (!notas.includes(explica)) notas.push(explica);
      } else if (r.error) { notas.push(`«${leido.nombre}»: ${r.error}`); continue; }
      else L = r;
    } catch (e) { console.error('[bot] leer archivo', e); notas.push(`«${leido.nombre}»: no se pudo leer. Inténtalo otra vez.`); continue; }
    if (leido.cortado || L.cortado) notas.push(`«${leido.nombre}» es muy largo: se leyó ${leido.lineas ? `hasta la línea ${leido.lineas}` : 'una parte'}. Sube el resto en otro archivo.`);
    lecturas.push({ fuente: leido.nombre, L });
  }
  return { lecturas, notas };
}
/** Importar desde «Datos del negocio»: lee y abre la revisión. caja: el cuadro de texto a limpiar. */
async function procesarArchivos(lista, seccion = '', caja = '') {
  const { db, aviso } = C;
  if (leyendo) return;
  leyendoEn = seccion;
  let lecturas = [], notas = [];
  try {
    ({ lecturas, notas } = await leerMateriales(lista, { seccion, avance: (nombre, k, total) => { leyendo = `«${corto(nombre, 34)}»${total > 1 ? ` (${k + 1} de ${total})` : ''}`; dibujarLienzo(); } }));
  } finally { leyendo = ''; leyendoEn = ''; if (C.$('#flujo-bot')) dibujarLienzo(); }
  if (!C.$('#flujo-bot')) return;
  if (!lecturas.length) return aviso(notas.join(' ') || 'No se pudo leer ningún archivo.', true);
  const r = Imp.revision(lecturas, B.conocimiento, db.pagos(), seccion);
  if (!r.items.length) {
    const porque = r.repetidos ? 'Eso ya lo sabe tu bot.' : seccion ? 'No encontramos datos de esta sección.' : 'No encontramos datos para tu bot.';
    return aviso(`${porque}${notas.length ? ' ' + notas.join(' ') : ''}`, !r.repetidos);
  }
  if (caja) delete borrador[caja];
  pegando = '';
  pendiente = { ...r, notas };
  pasoIA = 0; dibujarLienzo();
  C.$('#gw-scroll')?.scrollTo(0, 0);
  C.$('#gw-titulo')?.focus({ preventScroll: true });
  if (enAngosto()) C.$('.gw__pasos')?.scrollIntoView();
  pintarEstado();
}
/** Los botones de la revisión. Devuelve true si el clic era de ahí. */
function clicRevision(e) {
  const t = e.target.closest('button'); if (!t) return false;
  if (t.dataset.revTodo) { Imp.resolverTodo(pendiente.items, t.dataset.revTodo === 'nuevo'); dibujarLienzo(); return true; }
  if (t.hasAttribute('data-rev-guardar')) { guardarImportado(); return true; }
  if (t.hasAttribute('data-rev-descartar')) {
    C.dialogo('Descartar lo importado', '<p>No se guarda nada de lo que encontramos. Lo que ya tenías sigue igual.</p>', () => { pendiente = null; dibujarLienzo(); pintarEstado(); }, 'Descartar');
    return true;
  }
  return false;
}
/** Casillas y opciones de la revisión. Devuelve true si el cambio era de ahí. */
function cambioRevision(t) {
  const d = t.dataset;
  if (d.revIncluir) {
    const item = itemDe(d.revIncluir); if (item) item.incluir = t.checked;
    t.closest('.rev__item').classList.toggle('rev__item--fuera', !t.checked); pintarBotonGuardar(); return true;
  }
  if (d.revOp) {
    const [id, n, k] = d.revOp.split(':'), item = itemDe(id), c = item?.campos[+n]; if (!c) return true;
    c.valor = c.opciones[+k].valor;
    t.closest('.rev__item').outerHTML = itemRevision(item);
    C.$(`[data-rev-op="${d.revOp}"]`)?.focus({ preventScroll: true });
    return true;
  }
  if (d.rev) { const [id, n] = d.rev.split(':'), c = itemDe(id)?.campos[+n]; if (c) c.valor = t.value; return true; }
  return false;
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
    ${enGuia() ? '' : db.bot().activo ? (hayCambios() ? '<p class="cel__apagado">Vista del borrador: tus clientes todavía no ven estos cambios.</p>' : '') : '<p class="cel__apagado">Prueba: el bot está apagado y todavía no responde a tus clientes.</p>'}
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
  if (enGuia()) pintarVista();
  const ayuda = $('#cel-ayuda');
  if (ayuda) ayuda.textContent = paso.ia ? 'Escribe una pregunta como la escribiría alguien por WhatsApp.' : 'Toca «Ver opciones», un botón del chat, o escribe un número o «menú».';
}
