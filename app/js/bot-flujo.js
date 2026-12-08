/* Bot de WhatsApp: editor de «preguntas y respuestas».
   Arriba el saludo; debajo, los botones que ve el cliente en dos columnas: «Si el cliente toca…» → «El bot contesta…».
   Lo menos común (formas de pago, pasarte el chat, más botones) se elige en el menú «⋯» de cada fila.
   A la derecha, el celular de prueba: al escribir en una fila, simula que el cliente tocó ese botón.
   Los datos son los mismos de siempre (db.bot / db.guardarBot). */
let C = null;               // utilidades del portal: db, I, esc, iniciales, aviso, dialogo, render, $, $$
let B = null;               // copia del bot que se está editando
let foco = null;            // fila que se está editando (para mostrarla en el celular)
let subFoco = null;         // en una fila con más botones: el botón de adentro que se está editando
let sucio = false;          // hay cambios sin guardar
let paso = {};              // estado del celular de prueba
let espera = 0;             // temporizador para refrescar el celular mientras se escribe

export const configurar = ctx => { C = ctx; };
/** ¿Hay cambios del bot sin guardar? (para preguntar antes de salir de la pantalla) */
export const haySinGuardar = () => sucio;
/** Al salir de la pantalla del bot: se olvidan los cambios y ya no se pregunta al cerrar la pestaña. */
export function salir() { sucio = false; if (window.onbeforeunload === avisarAlCerrar) window.onbeforeunload = null; }
const avisarAlCerrar = () => (sucio ? true : undefined);

const QUE_HACE = [['texto', 'Contestar con un texto'], ['pagos', 'Mandar tus formas de pago'], ['humano', 'Pasarte el chat a ti'], ['submenu', 'Mostrar más botones']];
const corto = (t, n = 70) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// ------------------------------------------------------------------ filas
function respuesta(o, i) {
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

function fila(o, i) {
  const { db, I, esc } = C;
  const n = B.opciones.length;
  const subs = o.tipo !== 'submenu' ? '' : `<div class="qa__subs">${o.opciones.map((s, j) => `<div class="qa qa--sub">
        <span class="qa__num qa__num--sub">${i + 1}.${j + 1}</span>
        <input class="qa__boton" data-campo="titulo" data-i="${i}" data-j="${j}" value="${esc(s.titulo)}" maxlength="24" placeholder="Nombre del botón" aria-label="Botón ${i + 1}.${j + 1}">
        <div class="qa__lado"><textarea class="qa__resp" data-campo="respuesta" data-i="${i}" data-j="${j}" rows="2" maxlength="1000" placeholder="Lo que contesta el bot" aria-label="Respuesta del botón ${i + 1}.${j + 1}">${esc(s.respuesta)}</textarea></div>
        <span class="qa__acc"><button type="button" class="icono-btn" data-mover-sub="${i}:${j}:-1"${j === 0 ? ' disabled' : ''} aria-label="Subir">↑</button><button type="button" class="icono-btn" data-mover-sub="${i}:${j}:1"${j === o.opciones.length - 1 ? ' disabled' : ''} aria-label="Bajar">↓</button><button type="button" class="icono-btn" data-borrar-sub="${i}:${j}" aria-label="Eliminar">✕</button></span>
      </div>`).join('')}
      <button type="button" class="qa__agregar qa__agregar--sub" data-mas-sub="${i}"${o.opciones.length >= db.BOT_MAX_SUB ? ' disabled' : ''}>${I.mas} Agregar botón dentro de «${esc(corto(o.titulo, 20) || 'este')}»</button>
      <p class="qa__nota">Al final el cliente también ve «Volver al menú».</p></div>`;
  return `<div class="qa-bloque${o.tipo === 'submenu' ? ' qa-bloque--sub' : ''}" data-i="${i}">
      <div class="qa">
        <span class="qa__num">${i + 1}</span>
        <input class="qa__boton" data-campo="titulo" data-i="${i}" value="${esc(o.titulo)}" maxlength="24" placeholder="Ej.: Horario" aria-label="Botón ${i + 1}">
        <div class="qa__lado">${respuesta(o, i)}</div>
        <span class="qa__acc"><button type="button" class="icono-btn" data-mover="${i}:-1"${i === 0 ? ' disabled' : ''} aria-label="Subir">↑</button><button type="button" class="icono-btn" data-mover="${i}:1"${i === n - 1 ? ' disabled' : ''} aria-label="Bajar">↓</button>${menuFila(o, i)}</span>
      </div>${subs}
    </div>`;
}

function editor() {
  const { db, I, esc } = C;
  const lleno = B.opciones.length >= db.BOT_MAX_OPCIONES;
  const ya = t => B.opciones.some(x => x.titulo.trim().toLowerCase() === t.toLowerCase());
  const sugs = db.BOT_SUGERENCIAS.map((s, k) => ((s.tipo === 'pagos' || s.tipo === 'humano') ? B.opciones.some(x => x.tipo === s.tipo) : ya(s.titulo)) ? ''
    : `<button type="button" class="sug" data-sug="${k}"${lleno ? ' disabled' : ''}>${I.mas} ${esc(s.titulo)}</button>`).join('');
  return `<section class="qa-caja">
      <h3>Saludo</h3>
      <p class="qa-caja__ayuda">Es lo primero que recibe el cliente cuando te escribe. Debajo le sale el botón «Ver opciones».</p>
      <textarea class="qa__saludo" data-campo="saludo" rows="3" maxlength="900" aria-label="Saludo del bot" placeholder="Ej.: ¡Hola! Gracias por escribir a {negocio}. Elige una opción y te respondemos al momento.">${esc(B.saludo)}</textarea>
      <p class="nota">Escribe <code>{negocio}</code> y se cambia por el nombre de tu negocio.</p>
    </section>
    <section class="qa-caja">
      <h3>Botones que ve el cliente</h3>
      <p class="qa-caja__ayuda">Al tocar «Ver opciones», el cliente ve estos botones. Escribe qué contesta el bot en cada uno.</p>
      ${B.opciones.length ? `<div class="qa-cab"><span></span><span>Si el cliente toca…</span><span>El bot contesta…</span><span></span></div>
      <div class="qa-lista">${B.opciones.map(fila).join('')}</div>` : '<p class="tenue">Todavía no hay botones. Agrega el primero.</p>'}
      <button type="button" class="qa__agregar" data-nuevo${lleno ? ' disabled' : ''}>${I.mas} Agregar botón</button>
      ${sugs ? `<div class="panel__sugs"><span>Ideas para agregar</span><div class="sugs">${sugs}</div></div>` : ''}
    </section>
    <details class="qa-reglas"><summary>¿Cuándo contesta el bot?</summary><ul>
      <li>Contesta cuando un cliente te escribe cualquier mensaje. Nunca escribe primero.</li>
      <li>Si tú respondiste ese chat en las últimas 12 horas, no se mete.</li>
      <li>Manda el saludo una vez cada 12 horas por cliente; si el cliente escribe «menú», lo vuelve a ver.</li>
      <li>El cliente también puede responder con el número del botón: 1, 2, 3…</li></ul></details>`;
}

// ------------------------------------------------------------------ vista
export function vista() {
  const { db, I } = C;
  B = db.bot(); foco = null; subFoco = null; sucio = false; paso = {};
  const N = db.negocio();
  const estado = !db.enModoReal() ? 'Demostración: lo que cambies se queda en este navegador.' : !N.whatsapp_conectado ? 'Responde cuando conectes tu WhatsApp (Ajustes).' : B.activo ? 'Encendido: responde a tus clientes.' : 'Apagado: no responde a nadie.';
  return `<div class="cab-vista"><div><h1>Bot de WhatsApp</h1><p>Contesta solo cuando un cliente te escribe: lo saluda y le da botones con respuestas listas.</p></div>
      <label class="bot__encendido"><span>${B.activo ? 'Encendido' : 'Apagado'}</span><button class="interruptor" role="switch" aria-checked="${B.activo}" id="bot-activo" aria-label="Bot encendido"><i></i></button></label></div>
    <div class="bot3" id="flujo-bot">
      <div class="bot3__barra">
        <span class="nota" id="bot-estado">${estado}</span>
        <span class="flujo2__acciones"><span class="flujo2__sucio" id="bot-sucio" hidden>Sin guardar</span>
          <button type="button" class="btn btn--tinta" id="bot-guardar">Guardar</button></span>
      </div>
      <div class="bot3__cuerpo">
        <div class="bot3__pasos" id="pasos"></div>
        <aside class="bot3__prueba">
          <header><b>${I.chat} Así lo ve tu cliente</b><button type="button" class="btn btn--mini btn--suave" data-reiniciar title="Empezar la conversación de nuevo">Reiniciar</button></header>
          <div class="cel" id="cel"></div>
          <p class="nota">Pruébalo como cliente: toca «Ver opciones», un botón del chat, o escribe un número o «menú».</p>
        </aside>
      </div>
    </div>`;
}

// ------------------------------------------------------------------ interacción
// las cajas de texto crecen con lo que se escribe (se ve la respuesta completa, sin barra de desplazamiento)
const crecer = t => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; };
function dibujar() { const p = C.$('#pasos'); if (!p) return; p.innerHTML = editor(); C.$$('textarea', p).forEach(crecer); }
function marcarSucio() { sucio = true; const s = C.$('#bot-sucio'); if (s) s.hidden = false; }

// El celular muestra el camino hasta lo que se está editando: saludo → botón → botón de adentro.
function mostrarEnCelular() {
  const { db } = C;
  nuevaCharla();
  const f = foco === null ? null : db.filasBot(B).find(x => x.id === `op-${foco}`);
  if (f) {
    responder(f.id, f.titulo);
    const hijo = subFoco !== null && f.hijos?.find(h => h.id === `op-${foco}-${subFoco}`);
    if (hijo) responder(hijo.id, hijo.titulo);
  }
  pintarCelular();
}
const refrescarLuego = () => { clearTimeout(espera); espera = setTimeout(mostrarEnCelular, 250); };
const enfocar = sel => { const el = C.$(sel); if (el) { el.focus(); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };

function agregarFila(base) {
  const { db, aviso } = C;
  if (B.opciones.length >= db.BOT_MAX_OPCIONES) return aviso(`Caben hasta ${db.BOT_MAX_OPCIONES} botones`);
  B.opciones.push(JSON.parse(JSON.stringify({ titulo: '', tipo: 'texto', respuesta: '', opciones: [], ...base })));
  const x = B.opciones.at(-1);
  if (x.tipo === 'submenu' && !x.opciones.length) x.opciones.push({ titulo: '', respuesta: '' });
  foco = B.opciones.length - 1; subFoco = null; marcarSucio(); dibujar(); mostrarEnCelular();
  enfocar(x.titulo ? `.qa__resp[data-i="${foco}"]:not([data-j])` : `.qa__boton[data-i="${foco}"]:not([data-j])`);
}

function cambiarTipo(i, tipo) {
  const x = B.opciones[i]; if (!x || x.tipo === tipo) return;
  x.tipo = tipo;
  if (tipo === 'submenu' && !x.opciones.length) x.opciones.push({ titulo: '', respuesta: '' });
  if (tipo === 'pagos' && !x.titulo) x.titulo = 'Formas de pago';
  if (tipo === 'humano' && !x.titulo) x.titulo = 'Hablar con alguien';
  foco = i; subFoco = null; marcarSucio(); dibujar(); mostrarEnCelular();
}

export function iniciar() {
  const { db, $, $$, aviso, render } = C;
  const raiz = $('#flujo-bot'); if (!raiz) return;
  dibujar(); mostrarEnCelular();
  // cuando terminan de cargar las letras cambia el ancho del texto: se vuelve a medir
  const remedir = () => C.$$('#pasos textarea').forEach(crecer);
  document.fonts?.ready.then(remedir); setTimeout(remedir, 600);
  const cerrarMenus = (salvo) => $$('.qa__menu[open]').forEach(m => m !== salvo && m.removeAttribute('open'));

  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.closest('#cel')) return;
    const d = b.dataset;
    if (b.hasAttribute('data-nuevo')) return agregarFila({});
    if (d.sug !== undefined) return agregarFila(db.BOT_SUGERENCIAS[+d.sug]);
    if (d.tipoA) { const [i, t] = d.tipoA.split(':'); cerrarMenus(); return cambiarTipo(+i, t); }
    if (d.mover) {
      const [i, m] = d.mover.split(':').map(Number), j = i + m; if (j < 0 || j >= B.opciones.length) return;
      [B.opciones[i], B.opciones[j]] = [B.opciones[j], B.opciones[i]]; foco = j; subFoco = null;
      marcarSucio(); dibujar(); return mostrarEnCelular();
    }
    if (d.masSub !== undefined) {
      const i = +d.masSub, x = B.opciones[i]; if (!x || x.opciones.length >= db.BOT_MAX_SUB) return;
      x.opciones.push({ titulo: '', respuesta: '' }); foco = i; subFoco = x.opciones.length - 1; marcarSucio(); dibujar();
      return enfocar(`.qa__boton[data-i="${i}"][data-j="${subFoco}"]`);
    }
    if (d.moverSub) {
      const [i, j, m] = d.moverSub.split(':').map(Number), L = B.opciones[i]?.opciones, k = j + m;
      if (!L || k < 0 || k >= L.length) return;
      [L[j], L[k]] = [L[k], L[j]]; foco = i; subFoco = k; marcarSucio(); dibujar(); return mostrarEnCelular();
    }
    if (d.borrarSub) {
      const [i, j] = d.borrarSub.split(':').map(Number); B.opciones[i].opciones.splice(j, 1);
      foco = i; subFoco = null; marcarSucio(); dibujar(); return mostrarEnCelular();
    }
    if (d.duplicar !== undefined) {
      const i = +d.duplicar; if (B.opciones.length >= db.BOT_MAX_OPCIONES) return;
      const copia = JSON.parse(JSON.stringify(B.opciones[i])); copia.titulo = (copia.titulo + ' (copia)').slice(0, 24);
      B.opciones.splice(i + 1, 0, copia); foco = i + 1; subFoco = null; marcarSucio(); dibujar(); mostrarEnCelular();
      return enfocar(`.qa__boton[data-i="${i + 1}"]:not([data-j])`);
    }
    if (d.borrar !== undefined) {
      cerrarMenus();
      const i = +d.borrar, x = B.opciones[i];
      const borrar = () => { B.opciones.splice(i, 1); foco = null; subFoco = null; marcarSucio(); dibujar(); mostrarEnCelular(); };
      // un botón con más botones adentro se lleva esos botones: se pregunta antes
      if (!(x.tipo === 'submenu' && x.opciones.some(s => s.titulo || s.respuesta))) return borrar();
      return C.dialogo(`Eliminar «${corto(x.titulo || `Botón ${i + 1}`, 30)}»`,
        `<p>Se elimina con los ${x.opciones.length} ${x.opciones.length === 1 ? 'botón' : 'botones'} que tiene adentro. El cambio se aplica al guardar el bot.</p>`,
        () => { borrar(); }, 'Eliminar');
    }
    if (b.hasAttribute('data-reiniciar')) { paso = {}; return pintarCelular(); }
    if (b.id === 'bot-guardar') return guardar();
  });
  // un solo menú «⋯» abierto a la vez, y se cierra al tocar fuera
  raiz.addEventListener('toggle', e => { if (e.target.open) cerrarMenus(e.target); }, true);
  raiz.addEventListener('pointerdown', e => { if (!e.target.closest('.qa__menu')) cerrarMenus(); });

  // escribir: actualiza el bot y el celular sin redibujar (no se pierde el foco)
  raiz.addEventListener('input', e => {
    const t = e.target, campo = t.dataset.campo; if (!campo) return;
    if (campo === 'saludo') B.saludo = t.value;
    else {
      const i = +t.dataset.i, o = B.opciones[i]; if (!o) return;
      if (t.dataset.j !== undefined) o.opciones[+t.dataset.j][campo] = t.value;
      else o[campo] = t.value;
    }
    if (t.tagName === 'TEXTAREA') crecer(t);
    marcarSucio(); refrescarLuego();
  });
  // al pasar a otra fila, el celular muestra esa
  raiz.addEventListener('focusin', e => {
    const d = e.target.dataset; if (!d || d.i === undefined) return;
    const i = +d.i, j = d.j === undefined ? null : +d.j;
    if (i === foco && j === subFoco) return;
    foco = i; subFoco = j; mostrarEnCelular();
  });

  // encender / apagar
  $('#bot-activo').addEventListener('click', () => {
    const f = db.faltaBot(B);
    if (!db.bot().activo && f) return aviso(`Para encenderlo: ${f.charAt(0).toLowerCase()}${f.slice(1)}`);
    // al apagarlo se guarda lo que está en pantalla (apagado puede quedar a medias): así no se pierden cambios
    const g = db.guardarBot({ ...B, activo: !db.bot().activo });
    aviso(g.activo ? 'Bot encendido' : 'Bot apagado'); render();
  });

  // no perder cambios al salir de la pantalla
  window.onbeforeunload = avisarAlCerrar;
}

function guardar() {
  const { db, aviso, $ } = C;
  if (!B.saludo.trim()) return aviso('Escribe el saludo del bot');
  // se descartan las filas en blanco
  const limpio = { ...B, opciones: B.opciones.filter(o => o.titulo || o.respuesta || o.tipo !== 'texto').map(o => ({ ...o, opciones: o.opciones.filter(s => s.titulo || s.respuesta) })) };
  const f = db.faltaBot(limpio);
  // con el bot encendido no se guarda a medias: un cliente recibiría un mensaje incompleto
  if (f && db.bot().activo) return aviso(f);
  B = db.guardarBot(limpio); sucio = false;
  $('#bot-sucio').hidden = true;
  aviso(f ? `Guardado. Para encenderlo falta: ${f.charAt(0).toLowerCase()}${f.slice(1)}` : 'Bot guardado');
  if (foco !== null && !B.opciones[foco]) foco = null;
  subFoco = null; dibujar(); mostrarEnCelular();
}

// ------------------------------------------------------------------ celular de prueba
// Simula la conversación como la vive el cliente: guarda todo el historial y cada «Ver opciones»
// y cada botón del chat siguen sirviendo, como en WhatsApp. Las reglas son las del servidor
// (supabase/functions/_compartido/bot.ts): respuestas con botón «Menú principal», submenús con
// «Volver al menú», números y «menú» escritos, y silencio de 12 h después de «Pasar a una persona».
const MENU_BTN = { id: 'menu', titulo: 'Menú principal' };
const PAUSADO = 'El bot no responde: el cliente pidió hablar con una persona y se calla 12 horas en este chat.';
function saludoMsg() { const { db } = C; return { lado: 'in', texto: db.saludoBot(B), ver: db.filasBot(B).length ? 'menu' : null }; }
function nuevaCharla() { paso = { hist: [{ lado: 'out', texto: 'Hola, buenas' }, saludoMsg()], lista: null, pausado: false }; }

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
  H.push({ nota: 'Esa opción ya no está en el menú.' });
}
function escribir(texto) {
  const { db } = C;
  const filas = db.filasBot(B);
  if (/^\d{1,2}$/.test(texto) && filas[+texto - 1]) return responder(filas[+texto - 1].id, texto);
  if (/^(men[uú]|opciones|inicio)$/i.test(texto)) return responder('menu', texto);
  paso.lista = null;
  paso.hist.push({ lado: 'out', texto });
  paso.hist.push({ nota: paso.pausado ? PAUSADO : 'El bot no contesta texto libre: el menú sale una vez cada 12 horas. El cliente puede escribir «menú» o el número de una opción.' });
}

function pintarCelular() {
  const { db, I, esc, iniciales, $, $$ } = C;
  const cel = $('#cel'); if (!cel) return;
  if (!paso.hist) nuevaCharla();
  const filas = db.filasBot(B);
  const hora = new Date().toLocaleTimeString('es-PA', { hour: 'numeric', minute: '2-digit' });
  const txt = t => esc(t).replace(/\n/g, '<br>');
  const chat = paso.hist.map(m => m.nota ? `<p class="cel__nota">${esc(m.nota)}</p>`
    : `<div class="msg msg--${m.lado}${m.ver || m.botones ? ' msg--menu' : ''}">${txt(m.texto)}<small>${hora}</small>${m.ver ? `<button type="button" class="cel__ver" data-ver="${m.ver}">${I.hoja} Ver opciones</button>` : ''}${(m.botones || []).map(x => `<button type="button" class="cel__ver" data-boton="${x.id}">↩ ${esc(x.titulo)}</button>`).join('')}</div>`).join('');
  const sub = paso.lista && paso.lista !== 'menu' ? filas.find(f => f.id === paso.lista) : null;
  const lista = paso.lista === 'menu' ? filas : sub?.hijos ? [...sub.hijos, { id: 'menu', titulo: 'Volver al menú' }] : null;
  cel.innerHTML = `<header class="cel__barra"><span class="mini-av">${iniciales(db.negocio().nombre)}</span><span><b>${esc(db.negocio().nombre)}</b><small>en línea</small></span></header>
    ${B.activo ? '' : '<p class="cel__apagado">Prueba: el bot está apagado y todavía no responde a tus clientes.</p>'}
    <div class="cel__chat">${chat}</div>
    <form class="cel__escribir" id="cel-form"><input id="cel-txt" placeholder="Escribe: 1, 2, menú…" autocomplete="off" maxlength="200" aria-label="Mensaje del cliente"><button class="cel__enviar" aria-label="Enviar">➤</button></form>
    ${lista ? `<div class="cel__hoja"><header><button type="button" class="icono-btn" id="cel-cerrar" aria-label="Cerrar">✕</button><b>${esc(sub ? sub.titulo : 'Opciones')}</b></header>
        <ul>${lista.map(f => `<li><button type="button" data-fila="${f.id}">${esc(f.titulo)}<i></i></button></li>`).join('')}</ul></div>` : ''}`;
  const tras = fn => ev => { ev.stopPropagation(); ev.preventDefault(); fn(); pintarCelular(); };
  $$('[data-ver]', cel).forEach(x => x.addEventListener('click', tras(() => { paso.lista = x.dataset.ver; })));
  $$('[data-boton]', cel).forEach(x => x.addEventListener('click', tras(() => responder(x.dataset.boton, x.textContent.replace('↩', '').trim()))));
  $$('[data-fila]', cel).forEach(x => x.addEventListener('click', tras(() => responder(x.dataset.fila, x.textContent.trim()))));
  const cerrar = $('#cel-cerrar', cel); if (cerrar) cerrar.addEventListener('click', tras(() => { paso.lista = null; }));
  $('#cel-form', cel).addEventListener('submit', ev => {
    ev.preventDefault(); ev.stopPropagation();
    const t = $('#cel-txt', cel).value.trim(); if (!t) return;
    escribir(t); pintarCelular(); $('#cel-txt', cel)?.focus();
  });
  const hilo = $('.cel__chat', cel); hilo.scrollTop = hilo.scrollHeight;
}
