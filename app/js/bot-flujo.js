/* Bot de WhatsApp: editor visual de flujo (lienzo con tarjetas conectadas + panel lateral).
   El cliente escribe → el bot saluda → menú de opciones → cada opción responde, abre otro menú,
   manda las formas de pago o pasa a una persona. Se toca una tarjeta y se edita a la derecha;
   los botones «+» agregan opciones. Los datos son los mismos de siempre (db.bot / db.guardarBot). */
let C = null;               // utilidades del portal: db, I, esc, iniciales, aviso, render, $, $$
let B = null;               // copia del bot que se está editando
let sel = 'menu';           // tarjeta elegida: 'inicio' | 'saludo' | 'menu' | 'op-3' | 'op-3-1'
let probar = false;         // el panel muestra el celular de prueba
let sucio = false;          // hay cambios sin guardar
let zoom = 1;
let paso = {};              // estado del celular de prueba

export const configurar = ctx => { C = ctx; };
/** ¿Hay cambios del bot sin guardar? (para preguntar antes de salir de la pantalla) */
export const haySinGuardar = () => sucio;
/** Al salir de la pantalla del bot: se olvidan los cambios y ya no se pregunta al cerrar la pestaña. */
export function salir() { sucio = false; if (window.onbeforeunload === avisarAlCerrar) window.onbeforeunload = null; }
const avisarAlCerrar = () => (sucio ? true : undefined);

const TIPO = { texto: 'Responde un mensaje', submenu: 'Abre otro menú', pagos: 'Formas de pago', humano: 'Pasa a una persona' };
const corto = (t, n = 70) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const opDe = id => { const m = /^op-(\d+)(?:-(\d+))?$/.exec(id || ''); return m ? { i: +m[1], j: m[2] === undefined ? null : +m[2] } : null; };

// ------------------------------------------------------------------ lienzo
function nodo(id, clase, icono, etiqueta, titulo, cuerpo, extra = '') {
  const { esc } = C;
  return `<button type="button" class="nodo nodo--${clase}${sel === id ? ' nodo--sel' : ''}" data-n="${id}">
      <span class="nodo__cab">${icono}<span>${esc(etiqueta)}</span>${extra}</span>
      <span class="nodo__titulo">${titulo}</span>${cuerpo ? `<span class="nodo__cuerpo">${cuerpo}</span>` : ''}</button>`;
}
const mas = (accion, txt) => `<button type="button" class="nodo-mas" data-mas="${accion}" title="${txt}" aria-label="${txt}">+</button>`;

function arbol() {
  const { db, I, esc } = C;
  const falta = (o) => (o.tipo === 'texto' && !o.respuesta.trim()) || (o.tipo === 'submenu' && !o.opciones.some(s => s.titulo && s.respuesta)) || !o.titulo.trim();
  const ramas = B.opciones.map((o, i) => {
    const id = `op-${i}`;
    const aviso = falta(o) ? `<b class="nodo__falta" title="Le falta algo">!</b>` : '';
    const cuerpo = o.tipo === 'texto' ? esc(corto(o.respuesta) || 'Toca para escribir la respuesta')
      : o.tipo === 'submenu' ? esc(corto(o.respuesta) || 'Elige una opción:')
      : o.tipo === 'pagos' ? (db.pagos().length ? 'Manda tus formas de pago' : '<i class="ambar">Agrega formas de pago en Ajustes</i>')
      : 'El bot se calla y te avisa';
    const ico = { texto: I.chat, submenu: I.hoja, pagos: I.pago, humano: I.clientes || I.chat }[o.tipo] || I.chat;
    let html = nodo(id, `op nodo--${o.tipo}`, ico, `Opción ${i + 1} · ${TIPO[o.tipo]}`, esc(o.titulo || 'Sin nombre'), cuerpo, aviso);
    if (o.tipo === 'submenu') {
      const hijos = o.opciones.map((s, j) => `<div class="rama">${nodo(`${id}-${j}`, 'sub', I.chat, `${i + 1}.${j + 1}`, esc(s.titulo || 'Sin nombre'), esc(corto(s.respuesta, 56) || 'Toca para escribir la respuesta'), (!s.titulo || !s.respuesta) ? '<b class="nodo__falta">!</b>' : '')}</div>`).join('');
      html += `<div class="ramas ramas--sub">${hijos}${o.opciones.length < db.BOT_MAX_SUB ? `<div class="rama rama--mas">${mas(`sub-${i}`, 'Agregar opción al submenú')}</div>` : ''}</div>`;
    }
    return `<div class="rama">${html}</div>`;
  }).join('');
  return `<div class="arbol">
    ${nodo('inicio', 'disparo', I.rayo, 'Disparador', 'El cliente te escribe', 'Cualquier mensaje: «Hola», «Info»…')}
    <i class="linea"></i>
    ${nodo('saludo', 'msg', I.bot, 'Enviar mensaje', 'Saludo', esc(corto(db.saludoBot(B), 90)))}
    <i class="linea"></i>
    ${nodo('menu', 'menu', I.hoja, 'Menú de opciones', `${B.opciones.length} ${B.opciones.length === 1 ? 'opción' : 'opciones'}`, 'Botón «Ver opciones»')}
    <div class="ramas">${ramas}${B.opciones.length < db.BOT_MAX_OPCIONES ? `<div class="rama rama--mas">${mas('op', 'Agregar opción al menú')}</div>` : ''}</div>
  </div>`;
}

// ------------------------------------------------------------------ panel lateral
const contador = (v, max) => `<small class="cuenta">${(v || '').length}/${max}</small>`;
function panel() {
  const { db, I, esc } = C;
  if (probar) return `<header class="panel__cab"><b>${I.chat} Probar el bot</b><button type="button" class="btn btn--mini btn--suave panel__reiniciar" data-reiniciar title="Empezar la conversación de nuevo">Reiniciar</button><button type="button" class="icono-btn" data-cerrar-probar aria-label="Cerrar">✕</button></header>
    <div class="panel__cuerpo panel__cuerpo--cel"><div class="cel" id="cel"></div><p class="nota">Navega como tu cliente: toca cualquier «Ver opciones» o botón del chat, o escribe un número o «menú».</p></div>`;
  let cab = '', cuerpo = '', pie = '', cabeza = '';
  const o = opDe(sel);
  // migas («Menú › Opción 3») y flechas para pasar a la opción anterior / siguiente sin volver al lienzo
  const flechas = (antes, despues) => `<span class="panel__nav"><button type="button" class="icono-btn" ${antes ? `data-n="${antes}"` : 'disabled'} aria-label="Opción anterior" title="Opción anterior">‹</button><button type="button" class="icono-btn" ${despues ? `data-n="${despues}"` : 'disabled'} aria-label="Opción siguiente" title="Opción siguiente">›</button></span>`;
  const miga = (id, t) => `<button type="button" class="migas__ir" data-n="${id}">${t}</button><i>›</i>`;
  if (sel === 'inicio') {
    cab = `${I.rayo} El cliente te escribe`;
    cuerpo = `<p>El bot arranca cuando un cliente te escribe cualquier mensaje.</p><ul class="panel__lista">
      <li>Nunca escribe primero.</li><li>Si tú respondiste ese chat en las últimas 12 horas, no se mete.</li>
      <li>Muestra el menú una vez cada 12 horas por cliente; si escribe «menú», lo vuelve a ver.</li>
      <li>El cliente también puede responder con el número: 1, 2, 3…</li></ul>`;
  } else if (sel === 'saludo') {
    cab = `${I.bot} Saludo`;
    cuerpo = `<label class="panel__campo"><span>Mensaje</span><textarea data-campo="saludo" rows="5" maxlength="900">${esc(B.saludo)}</textarea></label>
      <p class="nota">Escribe <code>{negocio}</code> y se cambia por el nombre de tu negocio. Debajo sale el botón «Ver opciones».</p>`;
  } else if (sel === 'menu') {
    cab = `${I.hoja} Menú de opciones`;
    const lista = B.opciones.map((x, i) => `<li><span class="mini-num">${i + 1}</span><button type="button" class="panel__ir" data-n="op-${i}">${esc(x.titulo || 'Sin nombre')}<small>${TIPO[x.tipo]}</small></button>
        <span class="panel__mover"><button type="button" class="icono-btn" data-mover="${i}:-1"${i === 0 ? ' disabled' : ''} aria-label="Subir">↑</button><button type="button" class="icono-btn" data-mover="${i}:1"${i === B.opciones.length - 1 ? ' disabled' : ''} aria-label="Bajar">↓</button></span></li>`).join('');
    const sugs = db.BOT_SUGERENCIAS.map((s, k) => ((s.tipo === 'pagos' || s.tipo === 'humano') && B.opciones.some(x => x.tipo === s.tipo)) ? ''
      : `<button type="button" class="sug" data-sug="${k}"${B.opciones.length >= db.BOT_MAX_OPCIONES ? ' disabled' : ''}>${I.mas} ${esc(s.titulo)}</button>`).join('');
    cuerpo = `<p>Las opciones que ve el cliente al tocar «Ver opciones». Ordénalas con las flechas.</p>
      ${B.opciones.length ? `<ol class="panel__ops">${lista}</ol>` : '<p class="tenue">Todavía no hay opciones.</p>'}
      <div class="panel__sugs"><span>Agregar rápido</span><div class="sugs">${sugs}<button type="button" class="sug sug--blanco" data-sug="-1"${B.opciones.length >= db.BOT_MAX_OPCIONES ? ' disabled' : ''}>${I.mas} En blanco</button></div></div>`;
  } else if (o && o.j === null && B.opciones[o.i]) {
    const x = B.opciones[o.i], n = B.opciones.length;
    cabeza = `<span class="migas">${miga('menu', 'Menú')}<b>Opción ${o.i + 1}</b></span>${flechas(o.i > 0 && `op-${o.i - 1}`, o.i < n - 1 && `op-${o.i + 1}`)}`;
    const tipos = Object.entries(TIPO).map(([v, t]) => `<label class="tipo-op${x.tipo === v ? ' tipo-op--sel' : ''}"><input type="radio" name="tipo" value="${v}"${x.tipo === v ? ' checked' : ''}><b>${t}</b></label>`).join('');
    let detalle = '';
    if (x.tipo === 'texto') detalle = `<label class="panel__campo"><span>Respuesta</span><textarea data-campo="respuesta" rows="6" maxlength="1000" placeholder="Lo que responde el bot cuando el cliente la elige">${esc(x.respuesta)}</textarea></label>`;
    else if (x.tipo === 'submenu') detalle = `<label class="panel__campo"><span>Texto antes de las opciones</span><textarea data-campo="respuesta" rows="3" maxlength="900" placeholder="Ej.: ¿Sobre cuál servicio quieres información?">${esc(x.respuesta)}</textarea></label>
        <div class="panel__campo"><span>Opciones de este menú</span>
        ${x.opciones.length ? `<ol class="panel__ops">${x.opciones.map((s, j) => `<li><span class="mini-num">${o.i + 1}.${j + 1}</span><button type="button" class="panel__ir" data-n="op-${o.i}-${j}">${esc(s.titulo || 'Sin nombre')}<small>${esc(corto(s.respuesta, 40) || 'Falta la respuesta')}</small></button>
          <span class="panel__mover"><button type="button" class="icono-btn" data-mover-sub="${o.i}:${j}:-1"${j === 0 ? ' disabled' : ''} aria-label="Subir">↑</button><button type="button" class="icono-btn" data-mover-sub="${o.i}:${j}:1"${j === x.opciones.length - 1 ? ' disabled' : ''} aria-label="Bajar">↓</button></span></li>`).join('')}</ol>` : '<p class="tenue">Todavía no tiene opciones.</p>'}</div>
        <p class="nota">El cliente también ve «Volver al menú» al final de esta lista.</p>
        <button type="button" class="btn btn--suave btn--ancho" data-mas="sub-${o.i}"${x.opciones.length >= db.BOT_MAX_SUB ? ' disabled' : ''}>${I.mas} Agregar opción al submenú</button>`;
    else if (x.tipo === 'pagos') detalle = `<p class="panel__auto">${I.pago} Responde con tus formas de pago de <a href="#/ajustes">Ajustes</a>.${db.pagos().length ? '' : ' <b class="ambar">Todavía no agregaste ninguna.</b>'}</p>`;
    else detalle = `<p class="panel__auto">${I.chat} Responde «${esc(db.BOT_HUMANO)}», el bot se calla 12 horas en ese chat y te avisa en Inicio.</p>`;
    cuerpo = `<label class="panel__campo"><span>Nombre que ve el cliente</span><span class="con-cuenta"><input data-campo="titulo" value="${esc(x.titulo)}" maxlength="24" placeholder="Ej.: Horario de atención">${contador(x.titulo, 24)}</span></label>
      <div class="panel__campo"><span>Qué hace</span><div class="tipos-op">${tipos}</div></div>${detalle}`;
    pie = `<button type="button" class="btn btn--suave" data-duplicar="${o.i}"${B.opciones.length >= db.BOT_MAX_OPCIONES ? ' disabled' : ''}>Duplicar</button><button type="button" class="btn btn--borrar" data-borrar="op-${o.i}">Eliminar</button>`;
  } else if (o && B.opciones[o.i]?.opciones[o.j]) {
    const s = B.opciones[o.i].opciones[o.j], n = B.opciones[o.i].opciones.length;
    cabeza = `<span class="migas">${miga('menu', 'Menú')}${miga(`op-${o.i}`, esc(corto(B.opciones[o.i].titulo || `Opción ${o.i + 1}`, 18)))}<b>${o.i + 1}.${o.j + 1}</b></span>${flechas(o.j > 0 && `op-${o.i}-${o.j - 1}`, o.j < n - 1 && `op-${o.i}-${o.j + 1}`)}`;
    cuerpo = `<label class="panel__campo"><span>Nombre que ve el cliente</span><span class="con-cuenta"><input data-campo="titulo" value="${esc(s.titulo)}" maxlength="24" placeholder="Ej.: Mudanza local">${contador(s.titulo, 24)}</span></label>
      <label class="panel__campo"><span>Respuesta</span><textarea data-campo="respuesta" rows="6" maxlength="1000" placeholder="Lo que responde el bot">${esc(s.respuesta)}</textarea></label>`;
    pie = `<button type="button" class="btn btn--suave" data-n="op-${o.i}">Volver al submenú</button><button type="button" class="btn btn--borrar" data-borrar="op-${o.i}-${o.j}">Eliminar</button>`;
  } else { sel = 'menu'; return panel(); }
  return `<header class="panel__cab">${cabeza || `<b>${cab}</b>`}</header><div class="panel__cuerpo">${cuerpo}</div>${pie ? `<footer class="panel__pie">${pie}</footer>` : ''}`;
}

// ------------------------------------------------------------------ vista
export function vista() {
  const { db, I } = C;
  B = db.bot(); sel = 'menu'; probar = false; sucio = false; zoom = 1; paso = {};
  const N = db.negocio();
  const estado = !db.enModoReal() ? 'Demostración: pruébalo con «Probar».' : !N.whatsapp_conectado ? 'Responde cuando conectes tu WhatsApp (Ajustes).' : B.activo ? 'Encendido: responde a tus clientes.' : 'Apagado: no responde a nadie.';
  return `<div class="cab-vista"><div><h1>Bot de WhatsApp</h1><p>Arma lo que responde el bot: toca una tarjeta para editarla y usa el «+» para agregar opciones.</p></div>
      <label class="bot__encendido"><span>${B.activo ? 'Encendido' : 'Apagado'}</span><button class="interruptor" role="switch" aria-checked="${B.activo}" id="bot-activo" aria-label="Bot encendido"><i></i></button></label></div>
    <div class="flujo2" id="flujo-bot">
      <div class="flujo2__barra">
        <span class="flujo2__zoom"><button type="button" class="icono-btn" data-zoom="-1" aria-label="Alejar">−</button><span id="zoom-txt">100%</span><button type="button" class="icono-btn" data-zoom="1" aria-label="Acercar">+</button><button type="button" class="icono-btn" data-zoom="0" aria-label="Tamaño normal">⟲</button></span>
        <span class="nota" id="bot-estado">${estado}</span>
        <span class="flujo2__acciones"><span class="flujo2__sucio" id="bot-sucio" hidden>Sin guardar</span>
          <button type="button" class="btn btn--suave" id="bot-probar">${I.chat} Probar</button>
          <button type="button" class="btn btn--tinta" id="bot-guardar">Guardar</button></span>
      </div>
      <div class="flujo2__cuerpo">
        <div class="flujo2__lienzo" id="lienzo"><div class="flujo2__zona" id="zona"></div></div>
        <aside class="flujo2__panel" id="panel"></aside>
      </div>
    </div>`;
}

// ------------------------------------------------------------------ interacción
function dibujarArbol() {
  const z = C.$('#zona'); if (!z) return;
  z.innerHTML = arbol(); if (z.firstElementChild) z.firstElementChild.style.zoom = zoom;
  C.$('#zoom-txt').textContent = `${Math.round(zoom * 100)}%`;
}
// Centra el lienzo en el tronco (Disparador → Saludo → Menú).
function centrar() { const L = C.$('#lienzo'); if (L) L.scrollLeft = (L.scrollWidth - L.clientWidth) / 2; }
// Al abrir: si el árbol no cabe a lo ancho, lo aleja (hasta 60 %) para verlo completo.
function ajustar() {
  const L = C.$('#lienzo'), a = C.$('#zona')?.firstElementChild; if (!L || !a) return;
  const ancho = a.offsetWidth + 80;
  if (ancho > L.clientWidth) { zoom = Math.max(.6, Math.floor(L.clientWidth / ancho * 20) / 20); dibujarArbol(); }
  centrar();
}
function dibujarPanel() { C.$('#panel').innerHTML = panel(); if (probar) pintarCelular(); }
function todo() { dibujarArbol(); dibujarPanel(); }
function marcarSucio() { sucio = true; const s = C.$('#bot-sucio'); if (s) s.hidden = false; }
function elegir(id) { sel = id; probar = false; todo(); C.$('#panel').scrollTop = 0; }

function agregarOpcion(base) {
  const { db, aviso } = C;
  if (B.opciones.length >= db.BOT_MAX_OPCIONES) return aviso(`El menú admite hasta ${db.BOT_MAX_OPCIONES} opciones`);
  B.opciones.push(JSON.parse(JSON.stringify({ titulo: '', tipo: 'texto', respuesta: '', opciones: [], ...base })));
  if (B.opciones.at(-1).tipo === 'submenu' && !B.opciones.at(-1).opciones.length) B.opciones.at(-1).opciones.push({ titulo: '', respuesta: '' });
  marcarSucio(); elegir(`op-${B.opciones.length - 1}`);
  C.$('#panel [data-campo=titulo]')?.focus();
}

export function iniciar() {
  const { db, $, aviso, render } = C;
  const raiz = $('#flujo-bot'); if (!raiz) return;
  todo(); ajustar();

  raiz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.n) return elegir(b.dataset.n);
    if (b.dataset.mas === 'op') return agregarOpcion({});
    if (b.dataset.mas?.startsWith('sub-')) {
      const i = +b.dataset.mas.slice(4), x = B.opciones[i]; if (!x || x.opciones.length >= db.BOT_MAX_SUB) return;
      x.opciones.push({ titulo: '', respuesta: '' }); marcarSucio(); elegir(`op-${i}-${x.opciones.length - 1}`);
      return $('#panel [data-campo=titulo]')?.focus();
    }
    if (b.dataset.sug !== undefined) { const k = +b.dataset.sug; return agregarOpcion(k < 0 ? {} : db.BOT_SUGERENCIAS[k]); }
    if (b.dataset.mover) {
      const [i, d] = b.dataset.mover.split(':').map(Number), j = i + d; if (j < 0 || j >= B.opciones.length) return;
      [B.opciones[i], B.opciones[j]] = [B.opciones[j], B.opciones[i]]; marcarSucio(); return todo();
    }
    if (b.dataset.moverSub) {
      const [i, j, d] = b.dataset.moverSub.split(':').map(Number), L = B.opciones[i]?.opciones, k = j + d;
      if (!L || k < 0 || k >= L.length) return;
      [L[j], L[k]] = [L[k], L[j]]; marcarSucio(); return todo();
    }
    if (b.hasAttribute('data-reiniciar')) { paso = {}; return pintarCelular(); }
    if (b.dataset.duplicar !== undefined) {
      const i = +b.dataset.duplicar; if (B.opciones.length >= db.BOT_MAX_OPCIONES) return;
      const copia = JSON.parse(JSON.stringify(B.opciones[i])); copia.titulo = (copia.titulo + ' (copia)').slice(0, 24);
      B.opciones.splice(i + 1, 0, copia); marcarSucio(); return elegir(`op-${i + 1}`);
    }
    if (b.dataset.borrar) {
      const o = opDe(b.dataset.borrar), x = B.opciones[o.i];
      if (o.j !== null) { x.opciones.splice(o.j, 1); marcarSucio(); return elegir(`op-${o.i}`); }
      const borrar = () => { B.opciones.splice(o.i, 1); marcarSucio(); elegir('menu'); };
      // un submenú se lleva sus opciones: se pregunta antes
      const conHijos = x.tipo === 'submenu' && x.opciones.some(s => s.titulo || s.respuesta);
      if (!conHijos) return borrar();
      return C.dialogo(`Eliminar «${corto(x.titulo || `Opción ${o.i + 1}`, 30)}»`,
        `<p>Se elimina este submenú con sus ${x.opciones.length} ${x.opciones.length === 1 ? 'opción' : 'opciones'}. El cambio se aplica al guardar el bot.</p>`,
        () => { borrar(); }, 'Eliminar');
    }
    if (b.dataset.zoom !== undefined) { const d = +b.dataset.zoom; zoom = d === 0 ? 1 : Math.min(1.4, Math.max(.5, +(zoom + d * .1).toFixed(2))); dibujarArbol(); return centrar(); }
    if (b.id === 'bot-probar') { probar = !probar; paso = {}; dibujarPanel(); C.$('#panel').scrollTop = 0; return; }
    if (b.hasAttribute('data-cerrar-probar')) { probar = false; return dibujarPanel(); }
    if (b.id === 'bot-guardar') return guardar();
  });

  // escribir en el panel: actualiza el bot y el lienzo sin perder el foco
  raiz.addEventListener('input', e => {
    const t = e.target, campo = t.dataset.campo;
    if (!campo && t.name !== 'tipo') return;
    const o = opDe(sel);
    if (sel === 'saludo') B.saludo = t.value;
    else if (o && o.j === null) { if (campo) B.opciones[o.i][campo] = t.value; }
    else if (o) B.opciones[o.i].opciones[o.j][campo] = t.value;
    const c = t.closest('.con-cuenta')?.querySelector('.cuenta'); if (c) c.textContent = `${t.value.length}/24`;
    marcarSucio(); dibujarArbol();
  });
  raiz.addEventListener('change', e => {
    if (e.target.name !== 'tipo') return;
    const o = opDe(sel), x = B.opciones[o.i]; x.tipo = e.target.value;
    if (x.tipo === 'submenu' && !x.opciones.length) x.opciones.push({ titulo: '', respuesta: '' });
    if (x.tipo === 'pagos' && !x.titulo) x.titulo = 'Formas de pago';
    if (x.tipo === 'humano' && !x.titulo) x.titulo = 'Hablar con alguien';
    marcarSucio(); todo();
  });

  // encender / apagar
  $('#bot-activo').addEventListener('click', () => {
    const falta = db.faltaBot(B);
    if (!db.bot().activo && falta) return aviso(`Para encenderlo: ${falta.charAt(0).toLowerCase()}${falta.slice(1)}`);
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
  const falta = db.faltaBot(limpio);
  // con el bot encendido no se guarda a medias: un cliente recibiría un mensaje incompleto
  if (falta && db.bot().activo) return aviso(falta);
  B = db.guardarBot(limpio); sucio = false;
  $('#bot-sucio').hidden = true;
  aviso(falta ? `Guardado. Para encenderlo falta: ${falta.charAt(0).toLowerCase()}${falta.slice(1)}` : 'Bot guardado');
  if (!opDe(sel) || (opDe(sel) && !B.opciones[opDe(sel).i])) sel = 'menu';
  todo();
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
