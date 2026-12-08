/* Bot de WhatsApp: editor en pasos, de arriba a abajo, como se vive la conversación:
   1) el cliente te escribe → 2) el bot saluda → 3) el cliente elige una opción y el bot contesta.
   Cada opción se abre ahí mismo para escribir su respuesta. A la derecha, el celular de prueba siempre
   a la vista: al abrir o editar una opción, simula que el cliente la eligió y muestra lo que recibe.
   Los datos son los mismos de siempre (db.bot / db.guardarBot). */
let C = null;               // utilidades del portal: db, I, esc, iniciales, aviso, dialogo, render, $, $$
let B = null;               // copia del bot que se está editando
let abierta = null;         // índice de la opción abierta (o null)
let subFoco = null;         // en un submenú: la sub-opción que se está editando (para mostrarla en el celular)
let sucio = false;          // hay cambios sin guardar
let paso = {};              // estado del celular de prueba
let espera = 0;             // temporizador para refrescar el celular mientras se escribe

export const configurar = ctx => { C = ctx; };
/** ¿Hay cambios del bot sin guardar? (para preguntar antes de salir de la pantalla) */
export const haySinGuardar = () => sucio;
/** Al salir de la pantalla del bot: se olvidan los cambios y ya no se pregunta al cerrar la pestaña. */
export function salir() { sucio = false; if (window.onbeforeunload === avisarAlCerrar) window.onbeforeunload = null; }
const avisarAlCerrar = () => (sucio ? true : undefined);

const TIPO = { texto: 'Responde un mensaje', submenu: 'Abre otro menú', pagos: 'Manda tus formas de pago', humano: 'Te pasa el chat a ti' };
const corto = (t, n = 70) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const falta = o => !o.titulo.trim() || (o.tipo === 'texto' && !o.respuesta.trim()) || (o.tipo === 'submenu' && !o.opciones.some(s => s.titulo.trim() && s.respuesta.trim()));

// ------------------------------------------------------------------ pasos
function resumen(o) {
  const { db } = C;
  if (o.tipo === 'texto') return corto(o.respuesta, 60) || 'Falta escribir la respuesta';
  if (o.tipo === 'submenu') { const n = o.opciones.filter(s => s.titulo.trim()).length; return `Abre otro menú con ${n} ${n === 1 ? 'opción' : 'opciones'}`; }
  if (o.tipo === 'pagos') return db.pagos().length ? 'Manda tus formas de pago' : 'Agrega formas de pago en Ajustes';
  return 'El bot se calla y te avisa';
}

function detalle(o, i) {
  const { db, I, esc } = C;
  const tipos = Object.entries(TIPO).map(([v, t]) => `<label class="tipo-op${o.tipo === v ? ' tipo-op--sel' : ''}"><input type="radio" name="tipo-${i}" data-tipo="${i}" value="${v}"${o.tipo === v ? ' checked' : ''}><b>${t}</b></label>`).join('');
  let extra = '';
  if (o.tipo === 'texto') extra = `<label class="panel__campo"><span>El bot le contesta</span><textarea data-campo="respuesta" data-i="${i}" rows="5" maxlength="1000" placeholder="Ej.: Atendemos de lunes a sábado, de 8 a. m. a 6 p. m.">${esc(o.respuesta)}</textarea></label>`;
  else if (o.tipo === 'submenu') extra = `<label class="panel__campo"><span>El bot le contesta</span><textarea data-campo="respuesta" data-i="${i}" rows="2" maxlength="900" placeholder="Ej.: ¿Sobre cuál servicio quieres información?">${esc(o.respuesta)}</textarea></label>
      <div class="panel__campo"><span>Y le muestra estas opciones</span>
        <div class="subs">${o.opciones.map((s, j) => `<div class="sub">
          <div class="sub__cab"><span class="mini-num mini-num--sub">${i + 1}.${j + 1}</span>
            <span class="con-cuenta crece"><input data-campo="titulo" data-i="${i}" data-j="${j}" value="${esc(s.titulo)}" maxlength="24" placeholder="Nombre de la opción" aria-label="Nombre de la opción ${i + 1}.${j + 1}"><small class="cuenta">${s.titulo.length}/24</small></span>
            <span class="panel__mover"><button type="button" class="icono-btn" data-mover-sub="${i}:${j}:-1"${j === 0 ? ' disabled' : ''} aria-label="Subir">↑</button><button type="button" class="icono-btn" data-mover-sub="${i}:${j}:1"${j === o.opciones.length - 1 ? ' disabled' : ''} aria-label="Bajar">↓</button><button type="button" class="icono-btn" data-borrar-sub="${i}:${j}" aria-label="Eliminar">✕</button></span></div>
          <textarea data-campo="respuesta" data-i="${i}" data-j="${j}" rows="2" maxlength="1000" placeholder="Lo que contesta el bot" aria-label="Respuesta de la opción ${i + 1}.${j + 1}">${esc(s.respuesta)}</textarea></div>`).join('')}</div>
        <button type="button" class="btn btn--suave btn--mini sub__mas" data-mas-sub="${i}"${o.opciones.length >= db.BOT_MAX_SUB ? ' disabled' : ''}>${I.mas} Agregar opción</button>
        <p class="nota">Al final de esta lista el cliente también ve «Volver al menú».</p></div>`;
  else if (o.tipo === 'pagos') extra = `<p class="panel__auto">${I.pago}<span>Le manda las formas de pago que tienes en <a href="#/ajustes">Ajustes</a>.${db.pagos().length ? '' : ' <b class="ambar">Todavía no agregaste ninguna.</b>'}</span></p>`;
  else extra = `<p class="panel__auto">${I.chat}<span>Le contesta «${esc(db.BOT_HUMANO)}». El bot deja de responder en ese chat por 12 horas y te avisa en Inicio para que sigas tú.</span></p>`;
  return `<div class="opc__cuerpo">
      <label class="panel__campo"><span>Nombre que ve el cliente</span><span class="con-cuenta"><input data-campo="titulo" data-i="${i}" value="${esc(o.titulo)}" maxlength="24" placeholder="Ej.: Horario de atención"><small class="cuenta">${o.titulo.length}/24</small></span></label>
      <div class="panel__campo"><span>Cuando la elige, el bot…</span><div class="tipos-op">${tipos}</div></div>
      ${extra}
      <div class="opc__pie"><button type="button" class="btn btn--suave btn--mini" data-duplicar="${i}"${B.opciones.length >= db.BOT_MAX_OPCIONES ? ' disabled' : ''}>Duplicar</button><button type="button" class="btn btn--borrar btn--mini" data-borrar="${i}">Eliminar</button><button type="button" class="btn btn--tinta btn--mini" data-abrir="${i}">Listo</button></div>
    </div>`;
}

function opcion(o, i) {
  const { esc } = C;
  const n = B.opciones.length, abre = abierta === i;
  return `<div class="opc${abre ? ' opc--abierta' : ''}" data-i="${i}">
      <div class="opc__cab">
        <button type="button" class="opc__abrir" data-abrir="${i}" aria-expanded="${abre}">
          <span class="mini-num">${i + 1}</span>
          <span class="opc__tit"><b>${esc(o.titulo.trim() || 'Sin nombre')}</b><small>${esc(resumen(o))}</small></span>
          ${falta(o) ? '<b class="opc__falta" title="Le falta algo">Falta algo</b>' : ''}<i class="opc__flecha"></i>
        </button>
        <span class="panel__mover"><button type="button" class="icono-btn" data-mover="${i}:-1"${i === 0 ? ' disabled' : ''} aria-label="Subir">↑</button><button type="button" class="icono-btn" data-mover="${i}:1"${i === n - 1 ? ' disabled' : ''} aria-label="Bajar">↓</button></span>
      </div>
      ${abre ? detalle(o, i) : ''}
    </div>`;
}

function pasos() {
  const { db, I, esc } = C;
  const lleno = B.opciones.length >= db.BOT_MAX_OPCIONES;
  const sugs = db.BOT_SUGERENCIAS.map((s, k) => ((s.tipo === 'pagos' || s.tipo === 'humano') && B.opciones.some(x => x.tipo === s.tipo)) ? ''
    : `<button type="button" class="sug" data-sug="${k}"${lleno ? ' disabled' : ''}>${I.mas} ${esc(s.titulo)}</button>`).join('');
  return `<ol class="pasos">
    <li class="paso">
      <span class="paso__num">1</span>
      <div class="paso__caja">
        <h3>${I.rayo} Un cliente te escribe</h3>
        <p>Cualquier mensaje: «Hola», «Info», «¿Precio?»… y el bot contesta solo.</p>
        <details class="paso__reglas"><summary>¿Cuándo no contesta?</summary><ul>
          <li>Nunca escribe primero: solo responde.</li>
          <li>Si tú respondiste ese chat en las últimas 12 horas, no se mete.</li>
          <li>Muestra el menú una vez cada 12 horas por cliente; si el cliente escribe «menú», lo vuelve a ver.</li>
          <li>El cliente también puede responder con el número de la opción: 1, 2, 3…</li></ul></details>
      </div>
    </li>
    <li class="paso">
      <span class="paso__num">2</span>
      <div class="paso__caja">
        <h3>${I.bot} El bot le contesta con este saludo</h3>
        <label class="panel__campo"><span class="oculto">Saludo</span><textarea data-campo="saludo" rows="4" maxlength="900" placeholder="Ej.: ¡Hola! Gracias por escribir a {negocio}. Elige una opción y te respondemos al momento.">${esc(B.saludo)}</textarea></label>
        <p class="nota">Escribe <code>{negocio}</code> y se cambia por el nombre de tu negocio. Debajo del saludo sale el botón «Ver opciones».</p>
      </div>
    </li>
    <li class="paso">
      <span class="paso__num">3</span>
      <div class="paso__caja">
        <h3>${I.hoja} El cliente toca «Ver opciones» y elige una</h3>
        <p>Toca una opción para escribir qué le contesta el bot.</p>
        ${B.opciones.length ? `<div class="opcs">${B.opciones.map(opcion).join('')}</div>` : '<p class="tenue">Todavía no hay opciones. Agrega la primera aquí abajo.</p>'}
        <div class="panel__sugs"><span>Agregar opción</span><div class="sugs">${sugs}<button type="button" class="sug sug--blanco" data-sug="-1"${lleno ? ' disabled' : ''}>${I.mas} En blanco</button></div></div>
      </div>
    </li>
  </ol>`;
}

// ------------------------------------------------------------------ vista
export function vista() {
  const { db, I } = C;
  B = db.bot(); abierta = null; subFoco = null; sucio = false; paso = {};
  const N = db.negocio();
  const estado = !db.enModoReal() ? 'Demostración: lo que cambies se queda en este navegador.' : !N.whatsapp_conectado ? 'Responde cuando conectes tu WhatsApp (Ajustes).' : B.activo ? 'Encendido: responde a tus clientes.' : 'Apagado: no responde a nadie.';
  return `<div class="cab-vista"><div><h1>Bot de WhatsApp</h1><p>Escribe lo que contesta el bot cuando un cliente te escribe. A la derecha ves cómo le llega.</p></div>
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
function dibujar() { const p = C.$('#pasos'); if (p) p.innerHTML = pasos(); }
function marcarSucio() { sucio = true; const s = C.$('#bot-sucio'); if (s) s.hidden = false; }

// El celular muestra el camino hasta lo que se está editando: saludo → opción abierta → sub-opción.
function mostrarEnCelular() {
  const { db } = C;
  nuevaCharla();
  const o = abierta === null ? null : B.opciones[abierta];
  const fila = o && db.filasBot(B).find(f => f.id === `op-${abierta}`);
  if (fila) {
    responder(fila.id, fila.titulo);
    const hijo = subFoco !== null && fila.hijos?.find(h => h.id === `op-${abierta}-${subFoco}`);
    if (hijo) responder(hijo.id, hijo.titulo);
  }
  pintarCelular();
}
const refrescarLuego = () => { clearTimeout(espera); espera = setTimeout(mostrarEnCelular, 250); };

function abrir(i) {
  abierta = abierta === i ? null : i; subFoco = null;
  dibujar(); mostrarEnCelular();
  if (abierta !== null) C.$(`.opc[data-i="${abierta}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function agregarOpcion(base) {
  const { db, aviso, $ } = C;
  if (B.opciones.length >= db.BOT_MAX_OPCIONES) return aviso(`El menú admite hasta ${db.BOT_MAX_OPCIONES} opciones`);
  B.opciones.push(JSON.parse(JSON.stringify({ titulo: '', tipo: 'texto', respuesta: '', opciones: [], ...base })));
  const x = B.opciones.at(-1);
  if (x.tipo === 'submenu' && !x.opciones.length) x.opciones.push({ titulo: '', respuesta: '' });
  marcarSucio(); abierta = null; abrir(B.opciones.length - 1);
  $(`.opc[data-i="${abierta}"] [data-campo=titulo]`)?.focus();
}

export function iniciar() {
  const { db, $, aviso, render } = C;
  const raiz = $('#flujo-bot'); if (!raiz) return;
  dibujar(); mostrarEnCelular();

  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.closest('#cel')) return;
    const d = b.dataset;
    if (d.abrir !== undefined) return abrir(+d.abrir);
    if (d.sug !== undefined) { const k = +d.sug; return agregarOpcion(k < 0 ? {} : db.BOT_SUGERENCIAS[k]); }
    if (d.mover) {
      const [i, m] = d.mover.split(':').map(Number), j = i + m; if (j < 0 || j >= B.opciones.length) return;
      [B.opciones[i], B.opciones[j]] = [B.opciones[j], B.opciones[i]];
      if (abierta === i) abierta = j; else if (abierta === j) abierta = i;
      marcarSucio(); dibujar(); return mostrarEnCelular();
    }
    if (d.masSub !== undefined) {
      const i = +d.masSub, x = B.opciones[i]; if (!x || x.opciones.length >= db.BOT_MAX_SUB) return;
      x.opciones.push({ titulo: '', respuesta: '' }); subFoco = x.opciones.length - 1; marcarSucio(); dibujar();
      return $(`[data-campo=titulo][data-i="${i}"][data-j="${subFoco}"]`)?.focus();
    }
    if (d.moverSub) {
      const [i, j, m] = d.moverSub.split(':').map(Number), L = B.opciones[i]?.opciones, k = j + m;
      if (!L || k < 0 || k >= L.length) return;
      [L[j], L[k]] = [L[k], L[j]]; subFoco = k; marcarSucio(); dibujar(); return mostrarEnCelular();
    }
    if (d.borrarSub) {
      const [i, j] = d.borrarSub.split(':').map(Number); B.opciones[i].opciones.splice(j, 1);
      subFoco = null; marcarSucio(); dibujar(); return mostrarEnCelular();
    }
    if (d.duplicar !== undefined) {
      const i = +d.duplicar; if (B.opciones.length >= db.BOT_MAX_OPCIONES) return;
      const copia = JSON.parse(JSON.stringify(B.opciones[i])); copia.titulo = (copia.titulo + ' (copia)').slice(0, 24);
      B.opciones.splice(i + 1, 0, copia); marcarSucio(); abierta = null; return abrir(i + 1);
    }
    if (d.borrar !== undefined) {
      const i = +d.borrar, x = B.opciones[i];
      const borrar = () => { B.opciones.splice(i, 1); abierta = null; subFoco = null; marcarSucio(); dibujar(); mostrarEnCelular(); };
      // un submenú se lleva sus opciones: se pregunta antes
      if (!(x.tipo === 'submenu' && x.opciones.some(s => s.titulo || s.respuesta))) return borrar();
      return C.dialogo(`Eliminar «${corto(x.titulo || `Opción ${i + 1}`, 30)}»`,
        `<p>Se elimina este menú con sus ${x.opciones.length} ${x.opciones.length === 1 ? 'opción' : 'opciones'}. El cambio se aplica al guardar el bot.</p>`,
        () => { borrar(); }, 'Eliminar');
    }
    if (b.hasAttribute('data-reiniciar')) { paso = {}; return pintarCelular(); }
    if (b.id === 'bot-guardar') return guardar();
  });

  // escribir: actualiza el bot, el título de la opción y el celular sin perder el foco
  raiz.addEventListener('input', e => {
    const t = e.target, campo = t.dataset.campo; if (!campo) return;
    if (campo === 'saludo') B.saludo = t.value;
    else {
      const i = +t.dataset.i, o = B.opciones[i]; if (!o) return;
      if (t.dataset.j !== undefined) { const j = +t.dataset.j; o.opciones[j][campo] = t.value; subFoco = j; }
      else o[campo] = t.value;
      const cab = $(`.opc[data-i="${i}"] .opc__tit`);
      if (cab) { cab.querySelector('b').textContent = o.titulo.trim() || 'Sin nombre'; cab.querySelector('small').textContent = resumen(o); }
      const aviso = $(`.opc[data-i="${i}"] .opc__falta`); if (aviso) aviso.hidden = !falta(o);
    }
    const c = t.closest('.con-cuenta')?.querySelector('.cuenta'); if (c) c.textContent = `${t.value.length}/24`;
    marcarSucio(); refrescarLuego();
  });
  // al pasar a otra sub-opción, el celular muestra esa
  raiz.addEventListener('focusin', e => {
    const j = e.target.dataset?.j; if (j === undefined || +j === subFoco) return;
    subFoco = +j; mostrarEnCelular();
  });
  raiz.addEventListener('change', e => {
    const i = e.target.dataset.tipo; if (i === undefined) return;
    const x = B.opciones[+i]; x.tipo = e.target.value;
    if (x.tipo === 'submenu' && !x.opciones.length) x.opciones.push({ titulo: '', respuesta: '' });
    if (x.tipo === 'pagos' && !x.titulo) x.titulo = 'Formas de pago';
    if (x.tipo === 'humano' && !x.titulo) x.titulo = 'Hablar con alguien';
    subFoco = null; marcarSucio(); dibujar(); mostrarEnCelular();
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
  // se descartan las opciones en blanco
  const limpio = { ...B, opciones: B.opciones.filter(o => o.titulo || o.respuesta || o.tipo !== 'texto').map(o => ({ ...o, opciones: o.opciones.filter(s => s.titulo || s.respuesta) })) };
  const f = db.faltaBot(limpio);
  // con el bot encendido no se guarda a medias: un cliente recibiría un mensaje incompleto
  if (f && db.bot().activo) return aviso(f);
  B = db.guardarBot(limpio); sucio = false;
  $('#bot-sucio').hidden = true;
  aviso(f ? `Guardado. Para encenderlo falta: ${f.charAt(0).toLowerCase()}${f.slice(1)}` : 'Bot guardado');
  if (abierta !== null && !B.opciones[abierta]) abierta = null;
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
