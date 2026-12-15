/* Bot de WhatsApp: «Diseña tu conversación».
   Un mapa de la conversación en carriles, sin líneas que se crucen:
     Llega un mensaje → Bienvenida → Menú → cada botón en su carril, con su respuesta al lado.
   Al tocar un bloque se edita en el panel de la derecha, con el celular de prueba debajo.
   Los cambios se guardan solos como borrador (en este navegador) y solo llegan a los clientes al «Publicar».
   «Lista» es la vista sencilla de siempre (preguntas y respuestas). En el celular, el mapa es una columna.
   Los datos son los de siempre (db.bot / db.guardarBot): no hay pasos que el servidor no sepa hacer. */
let C = null;               // utilidades del portal: db, I, esc, iniciales, aviso, dialogo, render, $, $$
let B = null;               // el bot que se está editando (borrador)
let sel = 'saludo';         // bloque elegido: 'inicio' | 'saludo' | 'ia' | 'op:i' | 'op:i:j'
let panel = 'editar';       // pestaña del panel: 'editar' | 'probar'
let paso = {};              // estado del celular de prueba
let espera = 0, esperaBorrador = 0;
let historia = [], ultimoGuardado = 0;
let intro = false;          // primera configuración guiada (plantillas)
let foco = null, subFoco = null;   // para la vista «Lista»
const abiertos = new Set(['productos']);   // «Entrena tu bot»: secciones abiertas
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

export const configurar = ctx => { C = ctx; };
/** El borrador se guarda solo; aquí solo se avisa mientras se escribe (para no redibujar encima). */
export const haySinGuardar = () => !!document.activeElement?.closest?.('#flujo-bot input, #flujo-bot textarea');
export function salir() { clearTimeout(espera); guardarBorradorYa(); document.body.classList.remove('panel4-abierto'); }

const QUE_HACE = [['texto', 'Contestar con un texto'], ['pagos', 'Mandar tus formas de pago'], ['humano', 'Pasarte el chat a ti'], ['submenu', 'Mostrar más botones']];
const corto = (t, n = 70) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const vistaGuardada = () => { try { return localStorage.getItem('enlaza-bot-vista') === 'lista' ? 'lista' : 'mapa'; } catch (_) { return 'mapa'; } };
let vista_ = 'mapa';

// ------------------------------------------------------------------ acciones listas para agregar
// Todas son cosas que el bot ya sabe hacer: contestar un texto, abrir más botones, mandar las formas
// de pago o pasar el chat a una persona. «Pedir datos» es un texto que le pide los datos al cliente:
// el bot no los guarda en ningún lado, los lees tú en el chat.
const ACCIONES = [
  { id: 'texto', ico: 'chat', titulo: 'Responder con un texto', base: { titulo: '', tipo: 'texto', respuesta: '' } },
  { id: 'horario', ico: 'reloj', titulo: 'Horario', base: { titulo: 'Horario', tipo: 'texto', respuesta: 'Atendemos de lunes a viernes de 8:00 a. m. a 5:00 p. m. y sábados de 8:00 a. m. a 12:00 m.' } },
  { id: 'ubicacion', ico: 'web', titulo: 'Ubicación', base: { titulo: 'Ubicación', tipo: 'texto', respuesta: 'Estamos en [dirección]. Aquí el mapa: [enlace de Google Maps]' } },
  { id: 'productos', ico: 'hoja', titulo: 'Productos y precios', base: { titulo: 'Productos y precios', tipo: 'texto', respuesta: 'Estos son nuestros productos y precios:\n• [producto] – $[precio]\n• [producto] – $[precio]' } },
  { id: 'datos', ico: 'lapiz', titulo: 'Pedir datos', base: { titulo: 'Hacer un pedido', tipo: 'texto', respuesta: '¡Con gusto! Escríbenos tu nombre, qué necesitas y para qué fecha, y te confirmamos en un momento.' } },
  { id: 'submenu', ico: 'base', titulo: 'Más botones', base: { titulo: 'Nuestros servicios', tipo: 'submenu', respuesta: '¿Sobre cuál quieres información?', opciones: [{ titulo: '', respuesta: '' }] } },
  { id: 'pagos', ico: 'pago', titulo: 'Formas de pago', base: { titulo: 'Formas de pago', tipo: 'pagos', respuesta: '' } },
  { id: 'humano', ico: 'soporte', titulo: 'Hablar con alguien', base: { titulo: 'Hablar con alguien', tipo: 'humano', respuesta: '' } },
];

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

/** Lo que falta o conviene revisar, con el bloque donde está (para llevar al usuario ahí). */
function problemas() {
  const { db } = C, P = [], b = db.normalizarBot(B);
  const corchete = t => /\[[^\]]{2,40}\]/.test(t || '');
  if (b.modo === 'ia') {
    if (db.textoConocimiento(b.conocimiento, b.info_ia).trim().length < 20) P.push({ error: true, sel: 'ia', texto: 'Enséñale a la IA sobre tu negocio: productos y precios, horario, delivery.' });
    if (b.conocimiento.productos.some(p => p.nombre.trim() && !p.precio.trim())) P.push({ sel: 'ia', texto: 'Hay productos sin precio: si te preguntan cuánto cuesta, la IA te pasará el chat.' });
    if (corchete(b.info_ia)) P.push({ sel: 'ia', texto: 'Hay datos entre [corchetes] en la información para la IA.' });
    return P;
  }
  if (!b.saludo.trim()) P.push({ error: true, sel: 'saludo', texto: 'Escribe el saludo.' });
  if (!b.opciones.length) P.push({ error: true, sel: 'saludo', texto: 'Agrega al menos un botón al menú.' });
  b.opciones.forEach((o, i) => {
    const n = o.titulo.trim() || `El botón ${i + 1}`;
    if (!o.titulo.trim()) P.push({ error: true, sel: `op:${i}`, texto: `El botón ${i + 1} no tiene nombre.` });
    if (o.tipo === 'texto' && !o.respuesta.trim()) P.push({ error: true, sel: `op:${i}`, texto: `«${n}» no tiene respuesta: el cliente se quedaría sin nada.` });
    if (o.tipo === 'pagos' && !db.pagos().length) P.push({ error: true, sel: `op:${i}`, texto: '«Formas de pago» está vacío: agrega tus cuentas en Ajustes o quita el botón.' });
    if (o.tipo === 'submenu') {
      if (!o.opciones.length) P.push({ error: true, sel: `op:${i}`, texto: `«${n}» abre más botones, pero no tiene ninguno.` });
      o.opciones.forEach((s, j) => { if (!s.titulo.trim() || !s.respuesta.trim()) P.push({ error: true, sel: `op:${i}:${j}`, texto: `Completa el botón ${j + 1} dentro de «${n}».` }); });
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
  vista_ = vistaGuardada();
  document.body.classList.remove('panel4-abierto');
  const pub = db.bot(), bor = leerBorrador();
  B = bor?.bot ? db.normalizarBot(bor.bot) : pub;
  B.activo = pub.activo;
  ultimoGuardado = bor?.fecha ?? 0;
  if (!['inicio', 'saludo', 'ia'].includes(sel) && !elegido()) sel = B.modo === 'ia' ? 'ia' : 'saludo';
  if (B.modo === 'ia' && sel === 'saludo') sel = 'ia';
  paso = {}; historia = []; foco = null; subFoco = null;
  // primera vez: bot apagado, sin borrador y con el menú de fábrica casi vacío
  let visto = false; try { visto = localStorage.getItem(`enlaza-bot-intro-${db.negocio().id || 'demo'}`) === '1'; } catch (_) { visto = true; }
  intro = !pub.activo && !bor && !visto && pub.opciones.filter(o => o.respuesta.trim()).length <= 1;
  return `<div class="cab-vista"><div><h1>Bot de WhatsApp</h1><p>Diseña lo que pasa cuando un cliente te escribe. Los cambios se guardan solos y llegan a tus clientes cuando publicas.</p></div>
      <label class="bot__encendido"><span id="bot-enc-txt">${pub.activo ? 'Encendido' : 'Apagado'}</span><button class="interruptor" role="switch" aria-checked="${pub.activo}" id="bot-activo" aria-label="Bot encendido"><i></i></button></label></div>
    <div class="flujo4" id="flujo-bot">
      <div class="flujo4__barra">
        <div class="seg" role="tablist" aria-label="Cómo ver el bot"><button type="button" role="tab" data-vista="mapa" aria-selected="${vista_ === 'mapa'}">${I.base} Mapa</button><button type="button" role="tab" data-vista="lista" aria-selected="${vista_ === 'lista'}">${I.hoja} Lista sencilla</button></div>
        <button type="button" class="btn btn--mini btn--suave" data-plantillas>${I.estrella} Plantillas</button>
        <button type="button" class="btn btn--mini btn--suave" data-deshacer disabled title="Deshacer el último cambio">${I.deshacer} Deshacer</button>
        <span class="flujo4__estado" id="bot-estado" role="status"></span>
        <button type="button" class="flujo4__revisar" id="bot-revisar" hidden></button>
        <span class="flujo4__acc">
          <button type="button" class="btn btn--mini btn--suave" data-descartar hidden>Descartar cambios</button>
          <button type="button" class="btn btn--suave" data-probar>${I.play} Probar</button>
          <button type="button" class="btn btn--tinta" id="bot-publicar" disabled>Publicar cambios</button>
        </span>
      </div>
      <div class="flujo4__cuerpo">
        <div class="flujo4__lienzo" id="lienzo"></div>
        <aside class="flujo4__panel" id="panel" aria-label="Editar"></aside>
      </div>
    </div>`;
}

// ------------------------------------------------------------------ el mapa
const ICO_TIPO = { texto: 'chat', submenu: 'base', pagos: 'pago', humano: 'soporte' };
const NOMBRE_TIPO = { texto: 'Responde', submenu: 'Muestra más botones', pagos: 'Manda tus formas de pago', humano: 'Te pasa el chat' };
function marca(s) { const p = problemasDe(s); return p.some(x => x.error) ? '<i class="falta-dot falta-dot--error" title="Falta algo"></i>' : p.length ? '<i class="falta-dot falta-dot--aviso" title="Revisar"></i>' : ''; }
function elegido() {
  const m = /^op:(\d+)(?::(\d+))?$/.exec(sel); if (!m) return null;
  const o = B.opciones[+m[1]]; if (!o) return null;
  if (m[2] === undefined) return { o, i: +m[1] };
  const s = o.opciones[+m[2]]; return s ? { o, i: +m[1], s, j: +m[2] } : null;
}

function mapa() {
  const { db, I, esc } = C;
  const ia = B.modo === 'ia';
  const nodo = (s, clase, cab, cuerpo) => `<button type="button" class="nodo ${clase}${sel === s ? ' nodo--sel' : ''}" data-sel="${s}">${marca(s)}<span class="nodo__cab">${cab}</span>${cuerpo}</button>`;
  const inicio = nodo('inicio', 'nodo--inicio', `${I.wa} Llega un mensaje`, `<b>Un cliente te escribe</b><small>Cualquier mensaje. ${ia ? 'Contesta la IA.' : 'El bot saluda y muestra el menú.'}</small>`);
  if (ia) {
    const K = B.conocimiento, partes = [];
    const np = K.productos.filter(p => p.nombre.trim()).length, ns = K.sucursales.filter(s => s.nombre.trim() || s.direccion.trim()).length, nq = K.preguntas.filter(q => q.pregunta.trim()).length;
    if (np) partes.push(`${np} ${np === 1 ? 'producto' : 'productos'}`); if (ns) partes.push(`${ns} ${ns === 1 ? 'sucursal' : 'sucursales'}`);
    if (K.delivery.hay !== null) partes.push(K.delivery.hay ? 'con delivery' : 'sin delivery'); if (nq) partes.push(`${nq} ${nq === 1 ? 'pregunta' : 'preguntas'}`);
    if (B.info_ia.trim()) partes.push('otros datos');
    const info = partes.join(' · ');
    const carriles = B.opciones.length ? carrilesMenu(true) : '';
    return `<div class="mapa">
      <div class="mapa__cabeza">${inicio}<span class="mapa__flecha" aria-hidden="true"></span>
        ${nodo('ia', 'nodo--ia', `${I.bot} La IA contesta`, `<b>Con lo que le enseñaste de tu negocio</b><small>${info ? esc(info) : 'Todavía no le enseñaste nada.'}</small>`)}
        <span class="mapa__flecha" aria-hidden="true"></span>
        <div class="nodo nodo--fin"><span class="nodo__cab">${I.soporte} Si no sabe algo</span><b>Te pasa el chat</b><small>Te avisa en Inicio y se calla 12 horas en ese chat.</small></div></div>
      <div class="mapa__respaldo"><h4>Botones de respaldo <small>Si el cliente escribe «menú», ve estos botones. La IA también usa sus respuestas.</small></h4>${carriles || '<p class="tenue">Sin botones. No hacen falta para la IA.</p>'}
        <button type="button" class="mapa__agregar" data-agregar>${I.mas} Agregar botón</button></div></div>`;
  }
  return `<div class="mapa">
    <div class="mapa__cabeza">${inicio}<span class="mapa__flecha" aria-hidden="true"></span>
      ${nodo('saludo', 'nodo--saludo', `${I.chat} Bienvenida`, `<b>${esc(corto(db.saludoBot(B), 120)) || '<span class="tenue">Sin saludo</span>'}</b><small>Debajo: botón «Ver opciones»</small>`)}
      <span class="mapa__flecha" aria-hidden="true"></span>
      <div class="mapa__menu-cab"><span class="nodo__cab">${I.hoja} Menú</span><b>${B.opciones.length} de ${db.BOT_MAX_OPCIONES} botones</b><small>El cliente toca uno y pasa esto:</small></div></div>
    ${carrilesMenu(false)}
    <button type="button" class="mapa__agregar" data-agregar${B.opciones.length >= db.BOT_MAX_OPCIONES ? ' disabled' : ''}>${I.mas} Agregar botón al menú</button>
  </div>`;
}

function carrilesMenu(respaldo) {
  const { I, esc } = C;
  const n = B.opciones.length;
  return `<ol class="carriles${respaldo ? ' carriles--respaldo' : ''}">${B.opciones.map((o, i) => {
    const s = `op:${i}`, sub = o.tipo === 'submenu';
    const que = o.tipo === 'pagos' ? 'Tus cuentas de Ajustes' : o.tipo === 'humano' ? 'Avisa al equipo y el bot se calla 12 h' : corto(o.respuesta, 120) || '<span class="falta">Falta la respuesta</span>';
    // «Mostrar más botones»: sus botones van en carriles propios, debajo y con sangría (un menú dentro de la respuesta)
    const hijos = sub ? `<span class="carril__hijos-nota">${I.base} Muestra ${o.opciones.length} ${o.opciones.length === 1 ? 'botón' : 'botones'} + «Volver al menú»</span>` : '';
    const subcarriles = sub ? `<ol class="subcarriles">${o.opciones.map((h, j) => `<li class="subcarril">
        <button type="button" class="carril__boton carril__boton--sub${sel === `${s}:${j}` ? ' carril__boton--sel' : ''}" data-sel="${s}:${j}"><span class="carril__num">${i + 1}.${j + 1}</span>${esc(h.titulo) || '<span class="falta">Sin nombre</span>'}</button>
        <span class="carril__linea" aria-hidden="true"></span>
        <div class="carril__resp nodo nodo--sub${sel === `${s}:${j}` ? ' nodo--sel' : ''}" data-sel="${s}:${j}" role="button" tabindex="0">${marca(`${s}:${j}`)}<small class="carril__que">${h.respuesta.trim() ? esc(corto(h.respuesta, 110)) : '<span class="falta">Falta la respuesta</span>'}</small></div></li>`).join('')}
        <li class="subcarril subcarril--mas"><button type="button" class="mapa__agregar mapa__agregar--sub" data-mas-sub="${i}"${o.opciones.length >= C.db.BOT_MAX_SUB ? ' disabled' : ''}>${I.mas} Agregar botón dentro de «${esc(corto(o.titulo, 22) || 'este menú')}»</button></li></ol>` : '';
    return `<li class="carril${sel.startsWith(s + ':') || sel === s ? ' carril--sel' : ''}">
      <button type="button" class="carril__boton" data-sel="${s}"><span class="carril__num">${i + 1}</span>${esc(o.titulo) || '<span class="falta">Sin nombre</span>'}</button>
      <span class="carril__linea" aria-hidden="true"></span>
      <div class="carril__resp nodo${sel === s ? ' nodo--sel' : ''}" data-sel="${s}" role="button" tabindex="0">${marca(s)}
        <span class="nodo__cab nodo__cab--${o.tipo}">${I[ICO_TIPO[o.tipo]]} ${NOMBRE_TIPO[o.tipo]}</span>
        <small class="carril__que">${o.tipo === 'texto' || sub ? (o.respuesta.trim() ? esc(corto(o.respuesta, 120)) : sub ? '' : que) : que}</small>${hijos}
        <span class="carril__acc"><button type="button" class="icono-btn" data-mover="${i}:-1"${i === 0 ? ' disabled' : ''} title="Subir" aria-label="Subir">${I.arriba}</button><button type="button" class="icono-btn" data-mover="${i}:1"${i === n - 1 ? ' disabled' : ''} title="Bajar" aria-label="Bajar">${I.abajo}</button><button type="button" class="icono-btn" data-duplicar="${i}" title="Duplicar" aria-label="Duplicar">${I.copiar}</button><button type="button" class="icono-btn" data-borrar="${i}" title="Eliminar" aria-label="Eliminar">${I.cerrar}</button></span>
      </div>${subcarriles}</li>`;
  }).join('')}</ol>`;
}

// ------------------------------------------------------------------ la primera vez: plantillas
function bienvenida() {
  const { I, esc } = C;
  return `<div class="intro">
    <span class="intro__ico">${I.bot}</span>
    <h2>Arma tu bot en un minuto</h2>
    <p>Elige tu tipo de negocio y te dejamos un bot listo para ajustar. Nada llega a tus clientes hasta que lo publiques.</p>
    <div class="intro__tipos">${PLANTILLAS.map(p => `<button type="button" class="intro__tipo" data-plantilla="${p.id}"><span class="intro__emoji" aria-hidden="true">${I[p.ico]}</span><b>${esc(p.nombre)}</b><small>${p.opciones.slice(0, 3).map(o => esc(o.titulo)).join(' · ')}</small></button>`).join('')}</div>
    <div class="intro__otras"><button type="button" class="btn btn--suave" data-plantilla="cero">Empezar desde cero</button><button type="button" class="enlace-btn" data-vista="lista">Solo quiero respuestas básicas (lista sencilla)</button></div>
  </div>`;
}

// ------------------------------------------------------------------ el panel de edición
function editorBloque() {
  const { db, I, esc } = C;
  const P = problemasDe(sel).map(p => `<li class="${p.error ? 'error' : ''}">${esc(p.texto)}${p.arreglo ? ' <button type="button" class="enlace-btn" data-arreglo="humano">Agregarlo</button>' : ''}</li>`).join('');
  const avisos = P ? `<ul class="ed__avisos">${P}</ul>` : '';
  if (sel === 'inicio') {
    const ia = B.modo === 'ia', puedeIA = db.permiteIA();
    return `<h3>Cuando un cliente te escribe</h3>
      <div class="ed__campo"><span class="ed__etq">¿Cómo contesta tu bot?</span>
        <div class="modo-bot" role="radiogroup" aria-label="Cómo contesta el bot">
          <button type="button" class="modo-bot__op" role="radio" aria-checked="${!ia}" data-modo="menu"><b>Con menú</b><span>El cliente toca botones y recibe lo que escribiste.</span></button>
          <button type="button" class="modo-bot__op" role="radio" aria-checked="${ia}" data-modo="ia"${puedeIA ? '' : ' disabled'}><b>Con IA <em>Nuevo</em></b><span>${puedeIA ? 'Entiende lo que escribe y contesta con tu información.' : 'En los planes Negocio y Acompañado.'}</span></button>
        </div></div>
      <ul class="ed__reglas"><li>Solo contesta cuando un cliente te escribe. Nunca escribe primero.</li><li>Si tú respondiste ese chat en las últimas 12 horas, no se mete.</li>
        ${ia ? '<li>La IA contesta cada mensaje escrito; si no sabe, te pasa el chat.</li>' : '<li>El saludo con el menú sale una vez cada 12 horas por cliente; si escribe «menú», lo vuelve a ver.</li><li>El cliente también puede responder con el número del botón: 1, 2, 3…</li>'}</ul>`;
  }
  if (sel === 'saludo') {
    return `<h3>Bienvenida</h3>${avisos}
      <label class="ed__campo"><span class="ed__etq">Lo primero que recibe tu cliente</span>
        <textarea class="ed__texto" id="ed-saludo" data-campo="saludo" rows="4" maxlength="900" placeholder="¡Hola! Gracias por escribir a {negocio}. ¿En qué te ayudamos?">${esc(B.saludo)}</textarea></label>
      <div class="ed__pie"><button type="button" class="enlace-btn" data-insertar="{negocio}">+ Insertar nombre del negocio</button><small class="ed__cuenta" data-cuenta-de="ed-saludo">${B.saludo.length} / 900</small></div>
      <p class="ed__despues">${I.hoja}<span>Debajo del saludo le sale el botón <b>«Ver opciones»</b> con tu menú.</span></p>`;
  }
  if (sel === 'ia') {
    const K = B.conocimiento, d = K.delivery;
    const campo = (k, n, f, ph, max, clase = '') => `<input class="ed__input${clase}" data-k="${k}" data-n="${n}" data-f="${f}" value="${esc(K[k][n][f])}" maxlength="${max}" placeholder="${ph}" aria-label="${ph}">`;
    const quitar = (k, n) => `<button type="button" class="icono-btn ent__quitar" data-k-quitar="${k}:${n}" aria-label="Quitar">${I.cerrar}</button>`;
    const seccion = (id, titulo, cuenta, cuerpo) => `<details class="ent" data-ent="${id}"${abiertos.has(id) ? ' open' : ''}><summary><b>${titulo}</b>${cuenta ? `<small>${cuenta}</small>` : ''}</summary><div class="ent__cuerpo">${cuerpo}</div></details>`;
    const nProd = K.productos.filter(p => p.nombre.trim()).length, nSuc = K.sucursales.filter(s => s.nombre.trim() || s.direccion.trim()).length, nPreg = K.preguntas.filter(q => q.pregunta.trim()).length;
    const prods = K.productos.map((p, n) => `<div class="ent__fila ent__fila--prod">${campo('productos', n, 'nombre', 'Producto o servicio', 80)}${campo('productos', n, 'precio', 'Precio', 20, ' ent__precio')}${campo('productos', n, 'detalle', 'Detalle (opcional)', 160, ' ent__detalle')}${quitar('productos', n)}</div>`).join('');
    const sucs = K.sucursales.map((s, n) => `<div class="ent__fila ent__fila--suc">${campo('sucursales', n, 'nombre', 'Nombre (ej.: Obarrio)', 60)}${campo('sucursales', n, 'direccion', 'Dirección', 200)}${campo('sucursales', n, 'horario', 'Horario (ej.: lun a sáb 8 a. m. a 6 p. m.)', 160)}${campo('sucursales', n, 'mapa', 'Enlace de Google Maps (opcional)', 300)}${quitar('sucursales', n)}</div>`).join('');
    const pregs = K.preguntas.map((q, n) => `<div class="ent__fila ent__fila--preg">${campo('preguntas', n, 'pregunta', 'Pregunta (ej.: ¿Tienen estacionamiento?)', 160)}<textarea class="ed__texto" data-k="preguntas" data-n="${n}" data-f="respuesta" rows="2" maxlength="600" placeholder="Respuesta" aria-label="Respuesta">${esc(q.respuesta)}</textarea>${quitar('preguntas', n)}</div>`).join('');
    const dv = (f, ph, max) => `<input class="ed__input" data-k="delivery" data-f="${f}" value="${esc(d[f])}" maxlength="${max}" placeholder="${ph}" aria-label="${ph}">`;
    const delivery = `<div class="ent__si-no" role="radiogroup" aria-label="¿Haces entregas?"><button type="button" role="radio" data-delivery="si" aria-checked="${d.hay === true}">Sí, hacemos entregas</button><button type="button" role="radio" data-delivery="no" aria-checked="${d.hay === false}">No hacemos entregas</button></div>
      ${d.hay === true ? `<div class="ent__delivery">${dv('zonas', 'Zonas (ej.: toda la ciudad, San Miguelito y Costa del Este)', 300)}${dv('costo', 'Costo (ej.: $3.50, gratis desde $30)', 120)}${dv('tiempo', 'Tiempo (ej.: 45 a 60 minutos)', 120)}${dv('minimo', 'Pedido mínimo (opcional)', 120)}</div>` : ''}`;
    return `<h3>Entrena tu bot</h3>${avisos}
      <p class="ent__uso" id="ent-uso" aria-live="polite">${usoTexto()}</p>
      <p class="ed__ayuda">La IA contesta solo con lo que pongas aquí y tus formas de pago. Si le preguntan algo que no está, te pasa el chat.</p>
      ${seccion('productos', 'Productos y precios', nProd ? `${nProd}` : '', `<div class="ent__lista">${prods}</div>
        <div class="ent__acc"><button type="button" class="btn btn--mini btn--suave" data-k-mas="productos"${K.productos.length >= db.BOT_MAX_PRODUCTOS ? ' disabled' : ''}>${I.mas} Agregar producto</button><button type="button" class="enlace-btn" data-pegar-productos>Pegar una lista</button></div>`)}
      ${seccion('sucursales', 'Sucursales y horario', nSuc ? `${nSuc}` : '', `<div class="ent__lista">${sucs}</div>
        <div class="ent__acc"><button type="button" class="btn btn--mini btn--suave" data-k-mas="sucursales"${K.sucursales.length >= db.BOT_MAX_SUCURSALES ? ' disabled' : ''}>${I.mas} Agregar sucursal</button></div>`)}
      ${seccion('delivery', 'Delivery', d.hay === true ? 'Sí' : d.hay === false ? 'No' : '', delivery)}
      ${seccion('preguntas', 'Preguntas frecuentes', nPreg ? `${nPreg}` : '', `<div class="ent__lista">${pregs}</div>
        <div class="ent__acc"><button type="button" class="btn btn--mini btn--suave" data-k-mas="preguntas"${K.preguntas.length >= db.BOT_MAX_PREGUNTAS ? ' disabled' : ''}>${I.mas} Agregar pregunta</button></div>`)}
      <div class="ed__campo"><span class="ed__etq">Cómo habla con tus clientes</span>
        <div class="ent__si-no" role="radiogroup" aria-label="Tono"><button type="button" role="radio" data-tono="cercano" aria-checked="${K.tono === 'cercano'}">Cercano: tutea, cálido</button><button type="button" role="radio" data-tono="formal" aria-checked="${K.tono === 'formal'}">Formal: trata de usted</button></div></div>
      <label class="ed__campo"><span class="ed__etq">Otros datos (políticas, garantías, citas, lo que no cabe arriba)</span>
        <textarea class="ed__texto ed__texto--alto" id="ed-ia" data-campo="info_ia" rows="5" maxlength="6000" placeholder="Ej.: Los pedidos de pasteles se hacen con 2 días de anticipación. Aceptamos devoluciones hasta 7 días con factura.">${esc(B.info_ia)}</textarea></label>
      <div class="ed__pie"><small class="ed__cuenta" data-cuenta-de="ed-ia">${B.info_ia.length} / 6000</small></div>
      <p class="ed__despues">${I.soporte}<span>Si no sabe algo, te pasa el chat y se calla 12 horas en ese chat.</span></p>`;
  }
  const e = elegido(); if (!e) return '<p class="tenue">Elige un bloque del mapa para editarlo.</p>';
  if (e.s) {
    return `<button type="button" class="ed__volver" data-sel="op:${e.i}">← ${esc(e.o.titulo || `Botón ${e.i + 1}`)}</button>
      <h3>Botón dentro de «${esc(corto(e.o.titulo, 22) || 'este menú')}»</h3>${avisos}
      <label class="ed__campo"><span class="ed__etq">Texto del botón</span><input class="ed__input" id="ed-sub-t" data-campo="titulo" data-i="${e.i}" data-j="${e.j}" value="${esc(e.s.titulo)}" maxlength="24" placeholder="Ej.: Pan del día"><small class="ed__cuenta" data-cuenta-de="ed-sub-t">${e.s.titulo.length} / 24</small></label>
      <label class="ed__campo"><span class="ed__etq">Cuando lo toca, el bot responde</span><textarea class="ed__texto" id="ed-sub-r" data-campo="respuesta" data-i="${e.i}" data-j="${e.j}" rows="5" maxlength="1000" placeholder="Lo que contesta el bot">${esc(e.s.respuesta)}</textarea><small class="ed__cuenta" data-cuenta-de="ed-sub-r">${e.s.respuesta.length} / 1000</small></label>
      <p class="ed__despues">${I.flecha}<span>Después le aparecen <b>«Otras opciones»</b> y <b>«Menú principal»</b>.</span></p>
      <div class="ed__acc"><button type="button" class="btn btn--mini btn--suave" data-mover-sub="${e.i}:${e.j}:-1"${e.j === 0 ? ' disabled' : ''}>${I.arriba} Subir</button><button type="button" class="btn btn--mini btn--suave" data-mover-sub="${e.i}:${e.j}:1"${e.j === e.o.opciones.length - 1 ? ' disabled' : ''}>${I.abajo} Bajar</button><button type="button" class="btn btn--mini btn--suave ed__borrar" data-borrar-sub="${e.i}:${e.j}">Eliminar</button></div>`;
  }
  const o = e.o, i = e.i;
  const tipos = QUE_HACE.map(([v, t]) => `<button type="button" class="tipo${o.tipo === v ? ' tipo--sel' : ''}" data-tipo-a="${i}:${v}" aria-pressed="${o.tipo === v}">${I[ICO_TIPO[v]]}<span>${t}</span></button>`).join('');
  const resp = o.tipo === 'pagos' ? `<p class="ed__auto">${I.pago}<span>Le manda tus formas de pago de <a href="#/ajustes">Ajustes</a>.${db.pagos().length ? ` Tienes ${db.pagos().length}.` : ' <b class="rojo">Todavía no agregaste ninguna.</b>'}</span></p>`
    : o.tipo === 'humano' ? `<p class="ed__auto">${I.soporte}<span>Le contesta: «${esc(db.BOT_HUMANO)}»</span></p>`
    : `<label class="ed__campo"><span class="ed__etq">${o.tipo === 'submenu' ? 'Texto antes de los botones' : 'Cuando lo toca, el bot responde'}</span><textarea class="ed__texto" id="ed-r" data-campo="respuesta" data-i="${i}" rows="${o.tipo === 'submenu' ? 2 : 5}" maxlength="${o.tipo === 'submenu' ? 900 : 1000}" placeholder="${o.tipo === 'submenu' ? 'Ej.: ¿Sobre cuál quieres información?' : 'Lo que contesta el bot'}">${esc(o.respuesta)}</textarea><small class="ed__cuenta" data-cuenta-de="ed-r">${o.respuesta.length} / ${o.tipo === 'submenu' ? 900 : 1000}</small></label>
      ${o.tipo === 'texto' ? '<div class="ed__pie"><button type="button" class="enlace-btn" data-insertar="{negocio}">+ Insertar nombre del negocio</button></div>' : ''}`;
  const hijos = o.tipo !== 'submenu' ? '' : `<div class="ed__campo"><span class="ed__etq">Botones que le aparecen (${o.opciones.length} de ${db.BOT_MAX_SUB})</span>
      <ul class="ed__hijos">${o.opciones.map((s, j) => `<li><button type="button" data-sel="op:${i}:${j}">${marca(`op:${i}:${j}`)}<b>${esc(s.titulo) || `Botón ${j + 1}`}</b><small>${esc(corto(s.respuesta, 60)) || '<span class="falta">Sin respuesta</span>'}</small><span>›</span></button></li>`).join('')}</ul>
      <button type="button" class="btn btn--mini btn--suave" data-mas-sub="${i}"${o.opciones.length >= db.BOT_MAX_SUB ? ' disabled' : ''}>${I.mas} Agregar botón adentro</button></div>`;
  const despues = o.tipo === 'humano' ? 'El bot se calla 12 horas en ese chat y te avisa en Inicio para que contestes tú.'
    : o.tipo === 'submenu' ? 'Al final de esos botones también ve <b>«Volver al menú»</b>.' : 'Después le aparece el botón <b>«Menú principal»</b> para seguir.';
  return `<h3>Botón ${i + 1} del menú</h3>${avisos}
    <label class="ed__campo"><span class="ed__etq">Texto del botón</span><input class="ed__input" id="ed-t" data-campo="titulo" data-i="${i}" value="${esc(o.titulo)}" maxlength="24" placeholder="Ej.: Horario"><small class="ed__cuenta" data-cuenta-de="ed-t">${o.titulo.length} / 24</small></label>
    <div class="ed__campo"><span class="ed__etq">¿Qué pasa cuando lo toca?</span><div class="tipos">${tipos}</div></div>
    ${resp}${hijos}
    <p class="ed__despues">${I.flecha}<span>${despues}</span></p>
    <div class="ed__acc"><button type="button" class="btn btn--mini btn--suave" data-mover="${i}:-1"${i === 0 ? ' disabled' : ''}>${I.arriba} Subir</button><button type="button" class="btn btn--mini btn--suave" data-mover="${i}:1"${i === B.opciones.length - 1 ? ' disabled' : ''}>${I.abajo} Bajar</button><button type="button" class="btn btn--mini btn--suave" data-duplicar="${i}">Duplicar</button><button type="button" class="btn btn--mini btn--suave ed__borrar" data-borrar="${i}">Eliminar</button></div>`;
}

function pintarPanel() {
  const { I } = C;
  const p = C.$('#panel'); if (!p) return;
  const probar = panel === 'probar' || vista_ === 'lista';
  p.innerHTML = `<div class="panel4__tabs" role="tablist">${vista_ === 'lista' ? '' : `<button type="button" role="tab" data-panel="editar" aria-selected="${!probar}">${I.lapiz} Editar</button>`}<button type="button" role="tab" data-panel="probar" aria-selected="${probar}">${I.play} Probar como cliente</button><button type="button" class="panel4__cerrar icono-btn" data-cerrar-panel aria-label="Cerrar">${I.cerrar}</button></div>
    ${probar ? '' : `<div class="ed">${intro ? '<p class="tenue">Elige una plantilla para empezar.</p>' : editorBloque()}</div>`}
    <div class="panel4__vista${probar ? ' panel4__vista--grande' : ''}">
      <header><b>${probar ? 'Recorre la conversación' : 'Así lo verá tu cliente'}</b><button type="button" class="btn btn--mini btn--suave" data-reiniciar>Reiniciar</button></header>
      <div class="cel" id="cel"></div>
      <p class="nota" id="cel-ayuda"></p>
    </div>`;
  C.$$('textarea', p).forEach(crecer);
  if (probar) { paso = {}; nuevaCharla(); pintarCelular(); } else mostrarEnCelular();
  if (!uso && C.$('#ent-uso')) cargarUso();
}

// ------------------------------------------------------------------ dibujar
const crecer = t => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; };
function dibujarLienzo() {
  const l = C.$('#lienzo'); if (!l) return;
  if (intro) l.innerHTML = bienvenida();
  else if (vista_ === 'lista') { l.innerHTML = editorLista(); C.$$('textarea', l).forEach(crecer); }
  else l.innerHTML = mapa();
}
function dibujar() { dibujarLienzo(); pintarPanel(); pintarEstado(); }
let mapaLuego = 0;
const refrescarMapa = () => { clearTimeout(mapaLuego); mapaLuego = setTimeout(() => { if (vista_ === 'mapa' && !intro) dibujarLienzo(); pintarEstado(); }, 250); };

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

// El celular sigue lo que se está editando: saludo → botón → botón de adentro.
function mostrarEnCelular() {
  if (B.modo === 'ia' && paso.ia) return pintarCelular();   // no borrar la prueba con la IA
  nuevaCharla();
  const e = vista_ === 'lista' ? (foco === null ? null : { i: foco, j: subFoco }) : elegido();
  const f = e ? C.db.filasBot(B).find(x => x.id === `op-${e.i}`) : null;
  if (f) {
    responder(f.id, f.titulo);
    const hijo = e.j !== null && e.j !== undefined && f.hijos?.find(h => h.id === `op-${e.i}-${e.j}`);
    if (hijo) responder(hijo.id, hijo.titulo);
  }
  pintarCelular();
}
const refrescarLuego = () => { clearTimeout(espera); espera = setTimeout(mostrarEnCelular, 250); };

// ------------------------------------------------------------------ cambios
function cambio(estructura = true) {
  guardarBorrador();
  if (estructura) dibujar(); else refrescarMapa();
}
function elegir(s) {
  sel = s; panel = 'editar';
  document.body.classList.add('panel4-abierto');   // en el celular, el panel se abre encima
  dibujarLienzo(); pintarPanel();
  const f = C.$('#panel .ed__input, #panel .ed__texto'); if (f && window.matchMedia('(min-width: 1001px)').matches) f.focus({ preventScroll: true });
}
function agregar(base) {
  const { db, aviso } = C;
  if (B.opciones.length >= db.BOT_MAX_OPCIONES) return aviso(`Caben hasta ${db.BOT_MAX_OPCIONES} botones en el menú de WhatsApp`);
  foto();
  const x = JSON.parse(JSON.stringify({ titulo: '', tipo: 'texto', respuesta: '', opciones: [], ...base }));
  if (x.tipo === 'submenu' && !x.opciones.length) x.opciones.push({ titulo: '', respuesta: '' });
  // «Hablar con alguien» va al final; lo demás, antes de él
  const k = B.opciones.findIndex(o => o.tipo === 'humano');
  const pos = x.tipo !== 'humano' && k >= 0 ? k : B.opciones.length;
  B.opciones.splice(pos, 0, x);
  sel = `op:${pos}`; foco = pos; subFoco = null; cambio();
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
  intro = false;
  if (id !== 'cero') {
    const p = PLANTILLAS.find(x => x.id === id); if (!p) return;
    foto();
    B = db.normalizarBot({ ...B, modo: 'menu', saludo: p.saludo, opciones: JSON.parse(JSON.stringify(p.opciones)) });
    sel = 'saludo';
    aviso('Listo. Cambia lo que está entre [corchetes] por tus datos y publica cuando quieras.');
  } else sel = 'saludo';
  cambio();
}
function elegirPlantillas() {
  const { dialogo, esc, I } = C;
  dialogo('Usar una plantilla', `<p>Reemplaza el saludo y los botones del borrador. Lo publicado no cambia hasta que publiques.</p>
    <div class="intro__tipos intro__tipos--dialogo">${PLANTILLAS.map(p => `<label class="intro__tipo"><input type="radio" name="plantilla" value="${p.id}" required><span class="intro__emoji" aria-hidden="true">${I[p.ico]}</span><b>${esc(p.nombre)}</b><small>${p.opciones.slice(0, 3).map(o => esc(o.titulo)).join(' · ')}</small></label>`).join('')}</div>`,
  datos => { if (!datos.plantilla) return 'Elige un tipo de negocio'; usarPlantilla(datos.plantilla); }, 'Usar plantilla');
}
function elegirAccion() {
  const { dialogo, I, db } = C;
  const ya = t => B.opciones.some(o => o.tipo === t);
  dialogo('Agregar un botón', `<p>¿Qué pasa cuando tu cliente lo toca?</p><div class="acciones4">${ACCIONES.map(a => {
    const no = (a.id === 'pagos' && ya('pagos')) || (a.id === 'humano' && ya('humano'));
    return `<label class="accion4${no ? ' accion4--no' : ''}"><input type="radio" name="accion" value="${a.id}"${no ? ' disabled' : ''} required>${I[a.ico]}<span><b>${a.titulo}</b>${no ? '<small>Ya está en tu menú</small>' : a.id === 'datos' ? '<small>Le pide sus datos; los lees en el chat</small>' : ''}</span></label>`;
  }).join('')}</div>${db.pagos().length ? '' : '<p class="nota">«Formas de pago» usa las cuentas que agregues en Ajustes.</p>'}`,
  datos => { const a = ACCIONES.find(x => x.id === datos.accion); if (!a) return 'Elige qué hace el botón'; agregar(a.base); }, 'Agregar');
}

function publicar() {
  const { db, aviso, dialogo } = C;
  const errores = problemas().filter(p => p.error);
  const activo = db.bot().activo;
  if (errores.length && activo) {
    sel = errores[0].sel; dibujar();
    return aviso(`Antes de publicar: ${errores[0].texto.charAt(0).toLowerCase()}${errores[0].texto.slice(1)}`, true);
  }
  const hacer = () => {
    const limpio = { ...B, activo, opciones: B.opciones.filter(o => o.titulo || o.respuesta || o.tipo !== 'texto').map(o => ({ ...o, opciones: o.opciones.filter(s => s.titulo || s.respuesta) })) };
    B = db.guardarBot(limpio);
    try { localStorage.removeItem(clave()); } catch (_) { /* nada */ }
    historia = []; ultimoGuardado = 0;
    if (!elegido() && sel.startsWith('op:')) sel = 'saludo';
    aviso(activo ? 'Publicado: tus clientes ya ven estos cambios' : `Guardado. ${errores.length ? 'Completa lo que falta para encenderlo.' : 'Enciéndelo arriba cuando quieras.'}`);
    dibujar();
  };
  if (!activo) return hacer();
  dialogo('Publicar los cambios', '<p>El bot está encendido: desde ahora tus clientes recibirán estos mensajes. ¿Publicamos?</p>', () => { hacer(); }, 'Publicar');
}

// ------------------------------------------------------------------ eventos
export function iniciar() {
  const { db, $, $$, aviso, render } = C;
  const raiz = $('#flujo-bot'); if (!raiz) return;
  dibujar();
  const remedir = () => C.$$('#flujo-bot textarea').forEach(crecer);
  document.fonts?.ready.then(remedir); setTimeout(remedir, 600);
  const reloj = setInterval(() => { if (!C.$('#flujo-bot')) return clearInterval(reloj); pintarEstado(); }, 30000);
  const cerrarMenus = salvo => $$('.qa__menu[open]').forEach(m => m !== salvo && m.removeAttribute('open'));

  raiz.addEventListener('click', e => {
    if (e.target.closest('#cel')) return;
    const t = e.target.closest('[data-sel], button, [data-mas-sub]'); if (!t) return;
    const d = t.dataset;
    if (t.matches('[data-mas-sub]')) {
      const i = +d.masSub, x = B.opciones[i]; if (!x || x.opciones.length >= db.BOT_MAX_SUB) return;
      foto(); x.opciones.push({ titulo: '', respuesta: '' }); sel = `op:${i}:${x.opciones.length - 1}`; foco = i; subFoco = x.opciones.length - 1; cambio();
      return vista_ === 'lista' ? enfocar(`.qa__boton[data-i="${i}"][data-j="${subFoco}"]`) : C.$('#ed-sub-t')?.focus();
    }
    // botones de acción dentro de un bloque del mapa: no lo eligen
    if (d.sel !== undefined && !e.target.closest('.carril__acc')) return elegir(d.sel);
    if (d.vista) { vista_ = d.vista; try { localStorage.setItem('enlaza-bot-vista', vista_); } catch (_) { /* nada */ } if (intro && vista_ === 'lista') usarPlantilla('cero'); return dibujar(); }
    if (d.panel) { panel = d.panel; return pintarPanel(); }
    if (t.hasAttribute('data-cerrar-panel')) { document.body.classList.remove('panel4-abierto'); return; }
    if (t.hasAttribute('data-probar')) { panel = 'probar'; document.body.classList.add('panel4-abierto'); pintarPanel(); return C.$('#panel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    if (d.plantilla) return usarPlantilla(d.plantilla);
    if (t.hasAttribute('data-plantillas')) return elegirPlantillas();
    if (t.hasAttribute('data-agregar')) return elegirAccion();
    if (t.hasAttribute('data-deshacer')) { const f = historia.pop(); if (!f) return; B = JSON.parse(f); if (!elegido() && sel.startsWith('op:')) sel = 'saludo'; guardarBorrador(); return dibujar(); }
    if (t.hasAttribute('data-descartar')) {
      return C.dialogo('Descartar los cambios', '<p>Se borra el borrador y vuelves a lo que está publicado.</p>', () => {
        try { localStorage.removeItem(clave()); } catch (_) { /* nada */ }
        B = db.bot(); historia = []; ultimoGuardado = 0; if (!elegido() && sel.startsWith('op:')) sel = 'saludo'; dibujar(); aviso('Cambios descartados');
      }, 'Descartar');
    }
    if (t.id === 'bot-publicar') return publicar();
    if (t.id === 'bot-revisar') { const p = problemas()[0]; if (p) elegir(p.sel); return; }
    if (d.arreglo === 'humano') return agregar(ACCIONES.find(a => a.id === 'humano').base);
    if (d.insertar) {
      const campo = C.$('#panel .ed__texto'); if (!campo) return;
      const a = campo.selectionStart ?? campo.value.length;
      campo.setRangeText(d.insertar, a, campo.selectionEnd ?? a, 'end'); campo.dispatchEvent(new Event('input', { bubbles: true })); return campo.focus();
    }
    if (d.kMas) {
      const k = d.kMas, vacio = { productos: { nombre: '', precio: '', detalle: '' }, sucursales: { nombre: '', direccion: '', horario: '', mapa: '' }, preguntas: { pregunta: '', respuesta: '' } }[k];
      if (!vacio) return; foto(); B.conocimiento[k].push(vacio); abiertos.add(k); cambio();
      const filas = C.$$(`[data-k="${k}"][data-f]`); return filas.length && filas[filas.length - (k === 'productos' ? 3 : k === 'sucursales' ? 4 : 2)]?.focus();
    }
    if (d.kQuitar) { const [k, n] = d.kQuitar.split(':'); foto(); B.conocimiento[k]?.splice(+n, 1); return cambio(); }
    if (d.delivery) { foto(); B.conocimiento.delivery.hay = d.delivery === 'si'; abiertos.add('delivery'); return cambio(); }
    if (d.tono) { foto(); B.conocimiento.tono = d.tono === 'formal' ? 'formal' : 'cercano'; return cambio(); }
    if (t.hasAttribute('data-pegar-productos')) return pegarProductos();
    if (t.hasAttribute('data-plantilla-ia')) {
      foto(); B.info_ia = 'Qué vendemos y precios:\n- \n\nHorario:\n\nUbicación:\n\nEntregas, citas o pedidos:\n\nCómo hablar con los clientes (tutear, emojis…):\n';
      cambio(); return C.$('#ed-ia')?.focus();
    }
    if (d.modo && t.closest('.modo-bot')) {
      if (t.disabled || B.modo === d.modo) return;
      foto(); B.modo = d.modo; sel = d.modo === 'ia' ? 'ia' : 'saludo'; paso = {}; return cambio();
    }
    if (d.sug !== undefined) return agregar(db.BOT_SUGERENCIAS[+d.sug]);
    if (t.hasAttribute('data-nuevo')) return agregar({});
    if (d.tipoA) { const [i, ti] = d.tipoA.split(':'); cerrarMenus(); return cambiarTipo(+i, ti); }
    if (d.mover) {
      const [i, m] = d.mover.split(':').map(Number), j = i + m; if (j < 0 || j >= B.opciones.length) return;
      foto(); [B.opciones[i], B.opciones[j]] = [B.opciones[j], B.opciones[i]]; sel = `op:${j}`; foco = j; subFoco = null; return cambio();
    }
    if (d.moverSub) {
      const [i, j, m] = d.moverSub.split(':').map(Number), L = B.opciones[i]?.opciones, k = j + m;
      if (!L || k < 0 || k >= L.length) return;
      foto(); [L[j], L[k]] = [L[k], L[j]]; sel = `op:${i}:${k}`; foco = i; subFoco = k; return cambio();
    }
    if (d.borrarSub) { const [i, j] = d.borrarSub.split(':').map(Number); foto(); B.opciones[i].opciones.splice(j, 1); sel = `op:${i}`; foco = i; subFoco = null; return cambio(); }
    if (d.duplicar !== undefined) {
      const i = +d.duplicar; if (B.opciones.length >= db.BOT_MAX_OPCIONES) return aviso(`Caben hasta ${db.BOT_MAX_OPCIONES} botones`);
      foto(); const copia = JSON.parse(JSON.stringify(B.opciones[i])); copia.titulo = (copia.titulo + ' (copia)').slice(0, 24);
      B.opciones.splice(i + 1, 0, copia); sel = `op:${i + 1}`; foco = i + 1; subFoco = null; return cambio();
    }
    if (d.borrar !== undefined) {
      cerrarMenus();
      const i = +d.borrar, x = B.opciones[i]; if (!x) return;
      const borrar = () => { foto(); B.opciones.splice(i, 1); sel = 'saludo'; foco = null; subFoco = null; cambio(); aviso('Botón eliminado. Puedes deshacerlo.'); };
      if (!(x.tipo === 'submenu' && x.opciones.some(s => s.titulo || s.respuesta))) return borrar();
      return C.dialogo(`Eliminar «${corto(x.titulo || `Botón ${i + 1}`, 30)}»`, `<p>Se elimina con los ${x.opciones.length} ${x.opciones.length === 1 ? 'botón' : 'botones'} que tiene adentro.</p>`, () => { borrar(); }, 'Eliminar');
    }
    if (t.hasAttribute('data-reiniciar')) { paso = {}; nuevaCharla(); return pintarCelular(); }
  });
  // teclado: Enter o espacio sobre un bloque del mapa lo abre
  raiz.addEventListener('keydown', e => {
    const t = e.target.closest('[data-sel][role="button"], [data-mas-sub][role="button"]');
    if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); t.click(); }
  });
  raiz.addEventListener('toggle', e => {
    const ent = e.target.dataset?.ent; if (ent) { if (e.target.open) abiertos.add(ent); else abiertos.delete(ent); return; }
    if (e.target.open) cerrarMenus(e.target);
  }, true);
  raiz.addEventListener('pointerdown', e => { if (!e.target.closest('.qa__menu')) cerrarMenus(); });

  // escribir: cambia el borrador sin redibujar el panel (no se pierde el foco)
  raiz.addEventListener('input', e => {
    const t = e.target, k = t.dataset.k;
    if (k && !t.closest('#cel')) {
      foto(true);
      if (k === 'delivery') B.conocimiento.delivery[t.dataset.f] = t.value;
      else { const fila = B.conocimiento[k]?.[+t.dataset.n]; if (fila) fila[t.dataset.f] = t.value; }
      if (t.tagName === 'TEXTAREA') crecer(t);
      return cambio(false);
    }
    const campo = t.dataset.campo; if (!campo || t.closest('#cel')) return;
    foto(true);
    if (campo === 'saludo') B.saludo = t.value;
    else if (campo === 'info_ia') B.info_ia = t.value;
    else {
      const i = +t.dataset.i, o = B.opciones[i]; if (!o) return;
      if (t.dataset.j !== undefined) o.opciones[+t.dataset.j][campo] = t.value; else o[campo] = t.value;
    }
    if (t.tagName === 'TEXTAREA') crecer(t);
    const cuenta = t.id && C.$(`[data-cuenta-de="${t.id}"]`); if (cuenta) cuenta.textContent = `${t.value.length} / ${t.maxLength}`;
    cambio(false);
    if (campo !== 'info_ia') refrescarLuego();
  });
  // vista «Lista»: al pasar a otra fila, el celular muestra esa
  raiz.addEventListener('focusin', e => {
    if (vista_ !== 'lista') return;
    const d = e.target.dataset; if (!d || d.i === undefined) return;
    const i = +d.i, j = d.j === undefined ? null : +d.j;
    if (i === foco && j === subFoco) return;
    foco = i; subFoco = j; mostrarEnCelular();
  });

  // encender / apagar (encenderlo publica lo que está en pantalla)
  $('#bot-activo').addEventListener('click', () => {
    if (!db.bot().activo) {
      const err = problemas().find(p => p.error);
      if (err) { sel = err.sel; dibujar(); return aviso(`Para encenderlo: ${err.texto.charAt(0).toLowerCase()}${err.texto.slice(1)}`, true); }
      const limpio = { ...B, activo: true, opciones: B.opciones.filter(o => o.titulo || o.respuesta || o.tipo !== 'texto') };
      B = db.guardarBot(limpio);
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

const enfocar = sel => { const el = C.$(sel); if (el) { el.focus(); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };

// ------------------------------------------------------------------ vista «Lista sencilla» (preguntas y respuestas)
function respuestaLista(o, i) {
  const { db, I, esc } = C;
  if (o.tipo === 'texto') return `<textarea class="qa__resp" data-campo="respuesta" data-i="${i}" rows="2" maxlength="1000" placeholder="Lo que contesta el bot" aria-label="Respuesta del botón ${i + 1}">${esc(o.respuesta)}</textarea>`;
  if (o.tipo === 'pagos') return `<p class="qa__auto">${I.pago}<span>Le manda tus formas de pago de <a href="#/ajustes">Ajustes</a>.${db.pagos().length ? '' : ' <b class="ambar">Todavía no agregaste ninguna.</b>'}</span></p>`;
  if (o.tipo === 'humano') return `<p class="qa__auto">${I.chat}<span>Le dice que ya le escribe una persona, te avisa en Inicio y el bot se calla 12 horas en ese chat.</span></p>`;
  return `<textarea class="qa__resp" data-campo="respuesta" data-i="${i}" rows="1" maxlength="900" placeholder="Ej.: ¿Sobre cuál servicio quieres información?" aria-label="Texto antes de los botones">${esc(o.respuesta)}</textarea>
    <p class="qa__nota">…y le muestra estos botones:</p>`;
}
function menuFila(o, i) {
  const { db } = C;
  const lleno = B.opciones.length >= db.BOT_MAX_OPCIONES;
  const tipos = QUE_HACE.map(([v, t]) => `<button type="button" data-tipo-a="${i}:${v}"${o.tipo === v ? ' aria-pressed="true"' : ''}>${o.tipo === v ? '✓ ' : ''}${t}</button>`).join('');
  return `<details class="qa__menu"><summary class="icono-btn" aria-label="Más opciones de este botón" title="Más opciones">⋯</summary>
      <div class="qa__menu-lista"><small>Cuando lo toca, el bot…</small>${tipos}<hr>
        <button type="button" data-duplicar="${i}"${lleno ? ' disabled' : ''}>Duplicar</button>
        <button type="button" class="qa__borrar" data-borrar="${i}">Eliminar</button></div></details>`;
}
function filaLista(o, i) {
  const { db, I, esc } = C;
  const n = B.opciones.length;
  const subs = o.tipo !== 'submenu' ? '' : `<div class="qa__subs">${o.opciones.map((s, j) => `<div class="qa qa--sub">
        <span class="qa__num qa__num--sub">${i + 1}.${j + 1}</span>
        <input class="qa__boton" data-campo="titulo" data-i="${i}" data-j="${j}" value="${esc(s.titulo)}" maxlength="24" placeholder="Nombre del botón" aria-label="Botón ${i + 1}.${j + 1}">
        <div class="qa__lado"><textarea class="qa__resp" data-campo="respuesta" data-i="${i}" data-j="${j}" rows="2" maxlength="1000" placeholder="Lo que contesta el bot" aria-label="Respuesta del botón ${i + 1}.${j + 1}">${esc(s.respuesta)}</textarea></div>
        <span class="qa__acc"><button type="button" class="icono-btn" data-mover-sub="${i}:${j}:-1"${j === 0 ? ' disabled' : ''} aria-label="Subir">${I.arriba}</button><button type="button" class="icono-btn" data-mover-sub="${i}:${j}:1"${j === o.opciones.length - 1 ? ' disabled' : ''} aria-label="Bajar">${I.abajo}</button><button type="button" class="icono-btn" data-borrar-sub="${i}:${j}" aria-label="Eliminar">${I.cerrar}</button></span>
      </div>`).join('')}
      <button type="button" class="qa__agregar qa__agregar--sub" data-mas-sub="${i}"${o.opciones.length >= db.BOT_MAX_SUB ? ' disabled' : ''}>${I.mas} Agregar botón dentro de «${esc(corto(o.titulo, 20) || 'este')}»</button>
      <p class="qa__nota">Al final el cliente también ve «Volver al menú».</p></div>`;
  return `<div class="qa-bloque${o.tipo === 'submenu' ? ' qa-bloque--sub' : ''}" data-i="${i}">
      <div class="qa">
        <span class="qa__num">${i + 1}</span>
        <input class="qa__boton" data-campo="titulo" data-i="${i}" value="${esc(o.titulo)}" maxlength="24" placeholder="Ej.: Horario" aria-label="Botón ${i + 1}">
        <div class="qa__lado">${respuestaLista(o, i)}</div>
        <span class="qa__acc"><button type="button" class="icono-btn" data-mover="${i}:-1"${i === 0 ? ' disabled' : ''} aria-label="Subir">${I.arriba}</button><button type="button" class="icono-btn" data-mover="${i}:1"${i === n - 1 ? ' disabled' : ''} aria-label="Bajar">${I.abajo}</button>${menuFila(o, i)}</span>
      </div>${subs}
    </div>`;
}
function editorLista() {
  const { db, I, esc } = C;
  const lleno = B.opciones.length >= db.BOT_MAX_OPCIONES, ia = B.modo === 'ia';
  const ya = t => B.opciones.some(x => x.titulo.trim().toLowerCase() === t.toLowerCase());
  const sugs = db.BOT_SUGERENCIAS.map((s, k) => ((s.tipo === 'pagos' || s.tipo === 'humano') ? B.opciones.some(x => x.tipo === s.tipo) : ya(s.titulo)) ? ''
    : `<button type="button" class="sug" data-sug="${k}"${lleno ? ' disabled' : ''}>${I.mas} ${esc(s.titulo)}</button>`).join('');
  return `<div class="lista4">
    ${ia ? `<section class="qa-caja"><h3>Lo que sabe la IA</h3><p class="qa-caja__ayuda">Escríbelo como se lo explicarías a alguien nuevo. Si le preguntan otra cosa, te pasa el chat.</p>
      <textarea class="qa__saludo qa__info" data-campo="info_ia" rows="8" maxlength="6000" aria-label="Información del negocio para la IA">${esc(B.info_ia)}</textarea></section>` : ''}
    <section class="qa-caja">
      <h3>Saludo</h3>
      <p class="qa-caja__ayuda">Es lo primero que recibe el cliente cuando te escribe. Debajo le sale el botón «Ver opciones».</p>
      <textarea class="qa__saludo" data-campo="saludo" rows="3" maxlength="900" aria-label="Saludo del bot" placeholder="Ej.: ¡Hola! Gracias por escribir a {negocio}.">${esc(B.saludo)}</textarea>
      <p class="nota">Escribe <code>{negocio}</code> y se cambia por el nombre de tu negocio.</p>
    </section>
    <section class="qa-caja">
      <h3>${ia ? 'Botones de respaldo' : 'Botones que ve el cliente'}</h3>
      <p class="qa-caja__ayuda">${ia ? 'Si el cliente escribe «menú», ve estos botones.' : 'Al tocar «Ver opciones», el cliente ve estos botones. Escribe qué contesta el bot en cada uno.'}</p>
      ${B.opciones.length ? `<div class="qa-cab"><span></span><span>Si el cliente toca…</span><span>El bot contesta…</span><span></span></div>
      <div class="qa-lista">${B.opciones.map(filaLista).join('')}</div>` : '<p class="tenue">Todavía no hay botones. Agrega el primero.</p>'}
      <button type="button" class="qa__agregar" data-nuevo${lleno ? ' disabled' : ''}>${I.mas} Agregar botón</button>
      ${sugs ? `<div class="panel__sugs"><span>Ideas para agregar</span><div class="sugs">${sugs}</div></div>` : ''}
    </section></div>`;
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
const IDEAS_IA = ['¿Cuánto cuesta?', '¿Hasta qué hora abren?', '¿Aceptan Yappy?', 'Quiero hablar con alguien'];
// Modo IA: el mensaje va al servidor (bot-probar) con lo que está escrito, aunque no esté publicado.
async function preguntarIA(texto) {
  const { db } = C;
  paso.lista = null;
  if (paso.pausado) { paso.hist.push({ lado: 'out', texto }, { nota: PAUSADO }); return pintarCelular(); }
  paso.hist.push({ lado: 'out', texto }, { escribiendo: true });
  pintarCelular();
  const historial = paso.hist.filter(m => m.lado && !m.escribiendo).map(m => ({ rol: m.lado === 'out' ? 'cliente' : 'negocio', texto: m.texto }));
  const r = await db.probarIA(historial, { info_ia: B.info_ia, saludo: db.saludoBot(B), conocimiento: B.conocimiento });
  paso.hist = paso.hist.filter(m => !m.escribiendo);
  if (r.error) paso.hist.push({ nota: r.error });
  else {
    if (r.texto) paso.hist.push({ lado: 'in', texto: r.texto, ia: true });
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
  H.push({ nota: 'Ese botón todavía no está completo, así que el cliente no lo vería.' });
}
function escribir(texto) {
  const { db } = C;
  const filas = db.filasBot(B);
  if (/^\d{1,2}$/.test(texto) && filas[+texto - 1]) return responder(filas[+texto - 1].id, texto);
  if (/^(men[uú]|opciones|inicio)$/i.test(texto)) return responder('menu', texto);
  paso.lista = null;
  paso.hist.push({ lado: 'out', texto });
  paso.hist.push({ nota: paso.pausado ? PAUSADO : 'El bot con menú no contesta texto libre: el menú sale una vez cada 12 horas. El cliente puede escribir «menú» o el número de un botón.' });
}

function pintarCelular() {
  const { db, I, esc, iniciales, $, $$ } = C;
  const cel = $('#cel'); if (!cel) return;
  if (!paso.hist) nuevaCharla();
  const filas = db.filasBot(B);
  const hora = new Date().toLocaleTimeString('es-PA', { hour: 'numeric', minute: '2-digit' });
  const txt = t => esc(t).replace(/\n/g, '<br>');
  const chat = paso.hist.map(m => m.escribiendo ? '<div class="msg msg--in msg--escribe"><i></i><i></i><i></i></div>' : m.nota ? `<p class="cel__nota">${esc(m.nota)}</p>`
    : `<div class="msg msg--${m.lado}${m.ver || m.botones ? ' msg--menu' : ''}">${m.ia ? '<small class="msg__ia">Respondió la IA</small>' : ''}${txt(m.texto)}<small>${hora}</small>${m.ver ? `<button type="button" class="cel__ver" data-ver="${m.ver}">${I.hoja} Ver opciones</button>` : ''}${(m.botones || []).map(x => `<button type="button" class="cel__ver" data-boton="${x.id}">↩ ${esc(x.titulo)}</button>`).join('')}</div>`).join('');
  const sub = paso.lista && paso.lista !== 'menu' ? filas.find(f => f.id === paso.lista) : null;
  const lista = paso.lista === 'menu' ? filas : sub?.hijos ? [...sub.hijos, { id: 'menu', titulo: 'Volver al menú' }] : null;
  cel.innerHTML = `<header class="cel__barra"><span class="mini-av">${iniciales(db.negocio().nombre)}</span><span><b>${esc(db.negocio().nombre)}</b><small>en línea</small></span></header>
    ${db.bot().activo ? (hayCambios() ? '<p class="cel__apagado">Vista del borrador: tus clientes todavía no ven estos cambios.</p>' : '') : '<p class="cel__apagado">Prueba: el bot está apagado y todavía no responde a tus clientes.</p>'}
    <div class="cel__chat">${chat}</div>
    ${paso.ia && paso.hist.length < 2 ? `<div class="cel__ideas">${IDEAS_IA.map(t => `<button type="button" data-idea="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
    <form class="cel__escribir" id="cel-form"><input id="cel-txt" placeholder="${paso.ia ? 'Escribe como cliente…' : 'Escribe: 1, 2, menú…'}" autocomplete="off" maxlength="300" aria-label="Mensaje del cliente"><button class="cel__enviar" aria-label="Enviar">➤</button></form>
    ${lista ? `<div class="cel__hoja"><header><button type="button" class="icono-btn" id="cel-cerrar" aria-label="Cerrar">${I.cerrar}</button><b>${esc(sub ? sub.titulo : 'Opciones')}</b></header>
        <ul>${lista.map(f => `<li><button type="button" data-fila="${f.id}">${esc(f.titulo)}<i></i></button></li>`).join('')}</ul></div>` : ''}`;
  const tras = fn => ev => { ev.stopPropagation(); ev.preventDefault(); fn(); pintarCelular(); };
  $$('[data-ver]', cel).forEach(x => x.addEventListener('click', tras(() => { paso.lista = x.dataset.ver; })));
  $$('[data-boton]', cel).forEach(x => x.addEventListener('click', tras(() => responder(x.dataset.boton, x.textContent.replace('↩', '').trim()))));
  $$('[data-fila]', cel).forEach(x => x.addEventListener('click', tras(() => responder(x.dataset.fila, x.textContent.trim()))));
  const cerrar = $('#cel-cerrar', cel); if (cerrar) cerrar.addEventListener('click', tras(() => { paso.lista = null; }));
  $$('[data-idea]', cel).forEach(x => x.addEventListener('click', ev => { ev.stopPropagation(); preguntarIA(x.dataset.idea); }));
  $('#cel-form', cel).addEventListener('submit', ev => {
    ev.preventDefault(); ev.stopPropagation();
    const t = $('#cel-txt', cel).value.trim(); if (!t) return;
    // en modo IA el texto va a la IA, salvo «menú» o un número (botones de respaldo)
    if (paso.ia && !/^(\d{1,2}|men[uú]|opciones|inicio)$/i.test(t)) return preguntarIA(t).then(() => $('#cel-txt')?.focus());
    escribir(t); pintarCelular(); $('#cel-txt', cel)?.focus();
  });
  const hilo = $('.cel__chat', cel); hilo.scrollTop = hilo.scrollHeight;
  const ayuda = $('#cel-ayuda');
  if (ayuda) ayuda.textContent = paso.ia ? 'Escribe una pregunta como la escribiría alguien por WhatsApp.' : 'Toca «Ver opciones», un botón del chat, o escribe un número o «menú».';
}
