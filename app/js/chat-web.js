/* Burbuja de chat de Enlaza Studio para la página web de un negocio.

   El negocio pega en su página (antes de </body>) el código que le da el portal en Ajustes → Chat de tu página:
     <script src="https://enlazastudio.com/app/js/chat-web.js" data-clave="CLAVE" data-servidor="https://PROYECTO.supabase.co" async></script>
   Los mensajes llegan a su bandeja de Conversaciones; el bot contesta igual que en WhatsApp y el negocio responde
   desde el portal. Habla con la función chat-web (supabase/functions/chat-web).

   Opcionales: data-color="#167a50" (si no, el del portal), data-texto="¿Te ayudamos?" (globito junto al botón),
   data-pantalla="completa" (el chat ocupa la pantalla, siempre abierto: es el enlace directo al chat del portal),
   data-demo="1" (sin servidor: contesta un bot de ejemplo, para mostrarlo en la demostración).
   Sin dependencias; todo dentro de un Shadow DOM para no chocar con los estilos de la página. */
(() => {
  const yo = document.currentScript;
  if (!yo || window.__enlazaChat) return;
  window.__enlazaChat = true;
  const clave = yo.dataset.clave || '';
  const servidor = (yo.dataset.servidor || '').replace(/\/$/, '');
  const demo = yo.dataset.demo === '1';
  const completa = yo.dataset.pantalla === 'completa';
  if (!demo && (!clave || !servidor)) { console.warn('[Enlaza] Falta data-clave o data-servidor en el código del chat.'); return; }
  const URL_FN = `${servidor}/functions/v1/chat-web`;

  // ---------- quién es el visitante (queda en su navegador; solo él ve su chat) ----------
  const LLAVE = 'enlaza-chat:' + (clave || 'demo');
  const azar = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
  let guardado = {};
  try { guardado = JSON.parse(localStorage.getItem(LLAVE) || '{}') || {}; } catch (_) {}
  const visitante = guardado.visitante || azar().replace(/-/g, '');
  const guardar = cambios => { guardado = { ...guardado, visitante, ...cambios }; try { localStorage.setItem(LLAVE, JSON.stringify(guardado)); } catch (_) {} };
  guardar({});

  // ---------- estado ----------
  let abierto = false, nombre = yo.dataset.nombre || '', bienvenida = '¡Hola! 👋 Escríbenos y te respondemos por aquí.';
  let color = /^#[0-9a-f]{6}$/i.test(yo.dataset.color || '') ? yo.dataset.color : '#167a50';
  let mensajes = [];          // { id, ref?, dir: 'in'|'out', quien, texto, fecha, botones?, estado? }
  let ultimaFecha = '';       // para pedir solo lo nuevo
  let sinLeer = 0, enviando = false, reloj = 0, apagado = false;

  async function llamar(cuerpo) {
    const r = await fetch(URL_FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clave, visitante, ...cuerpo }) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 404 && d.codigo === 'apagado') { apagado = true; raiz.host.remove(); }
    if (!r.ok) throw new Error(d.error || 'No se pudo enviar. Inténtalo otra vez.');
    return d;
  }

  // ---------- dibujo ----------
  const host = document.createElement('div');
  host.id = 'enlaza-chat';
  const raiz = host.attachShadow({ mode: 'open' });
  raiz.innerHTML = `<style>
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .boton { position: fixed; right: 20px; bottom: 20px; z-index: 2147483000; width: 58px; height: 58px; border: 0; border-radius: 50%;
      background: var(--c); color: #fff; cursor: pointer; box-shadow: 0 10px 30px rgba(0,0,0,.22); display: grid; place-items: center; transition: transform .2s; }
    .boton:hover { transform: scale(1.06); } .boton svg { width: 27px; height: 27px; }
    .contador { position: absolute; top: -3px; right: -3px; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; background: #d64545; color: #fff; font-size: 12px; font-weight: 700; display: grid; place-items: center; }
    .globito { position: fixed; right: 88px; bottom: 32px; z-index: 2147483000; max-width: 230px; padding: 10px 14px; border-radius: 14px 14px 4px 14px; background: #fff; color: #0b1f18; font-size: 14px; box-shadow: 0 8px 24px rgba(0,0,0,.14); cursor: pointer; }
    .panel { position: fixed; right: 20px; bottom: 92px; z-index: 2147483001; width: min(370px, calc(100vw - 24px)); height: min(560px, calc(100vh - 120px));
      background: #fff; border-radius: 18px; box-shadow: 0 18px 50px rgba(0,0,0,.25); display: flex; flex-direction: column; overflow: hidden; }
    .panel[hidden], .globito[hidden], .contador[hidden] { display: none; }
    @media (max-width: 480px) { .panel { right: 0; bottom: 0; width: 100vw; height: 100dvh; border-radius: 0; } }
    /* enlace directo: el chat es la página (centrado en computadora, toda la pantalla en el celular) */
    .panel.completa { left: 50%; right: auto; bottom: 0; top: 0; transform: translateX(-50%); width: min(640px, 100vw); height: 100dvh; border-radius: 0; box-shadow: 0 0 60px rgba(0,0,0,.12); }
    .completa .cerrar { display: none; }
    .cab { display: flex; align-items: center; gap: 10px; padding: 14px 14px 14px 16px; background: var(--c); color: #fff; }
    .cab b { flex: 1; font-size: 15px; } .cab small { display: block; font-weight: 400; font-size: 12px; opacity: .85; }
    .cerrar { border: 0; background: rgba(255,255,255,.18); color: #fff; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font-size: 18px; line-height: 1; }
    .hilo { flex: 1; overflow-y: auto; padding: 14px; background: #f4f5f1; display: flex; flex-direction: column; gap: 6px; }
    .m { max-width: 82%; padding: 8px 11px; border-radius: 14px; font-size: 14px; line-height: 1.4; white-space: pre-wrap; word-wrap: break-word; color: #0b1f18; }
    .m--out { align-self: flex-start; background: #fff; border-bottom-left-radius: 4px; box-shadow: 0 1px 1px rgba(0,0,0,.05); }
    .m--in { align-self: flex-end; background: color-mix(in srgb, var(--c) 16%, #fff); border-bottom-right-radius: 4px; }
    .m--fallo { outline: 1px solid #d64545; }
    .m small { display: block; margin-top: 3px; font-size: 11px; color: #66756c; }
    .opciones { display: flex; flex-wrap: wrap; gap: 6px; padding: 2px 0 4px; }
    .opciones button { border: 1.5px solid var(--c); background: #fff; color: var(--c); border-radius: 999px; padding: 6px 12px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .opciones button:hover { background: var(--c); color: #fff; }
    .escribir { display: flex; gap: 8px; padding: 10px; border-top: 1px solid #e7e8e2; background: #fff; }
    textarea { flex: 1; resize: none; border: 1px solid #d9dbd3; border-radius: 12px; padding: 9px 11px; font-size: 14px; max-height: 110px; outline: none; }
    textarea:focus { border-color: var(--c); }
    .enviar { width: 40px; height: 40px; flex: none; border: 0; border-radius: 50%; background: var(--c); color: #fff; cursor: pointer; display: grid; place-items: center; align-self: end; }
    .enviar:disabled { opacity: .5; cursor: default; } .enviar svg { width: 18px; height: 18px; }
    .error { padding: 0 12px 8px; color: #b3261e; font-size: 12px; background: #fff; }
    .pie { padding: 0 12px 8px; background: #fff; text-align: center; font-size: 11px; color: #8a958f; }
    .pie a { color: inherit; }
    .trampa { position: absolute; left: -9999px; }
  </style>
  <div class="globito" hidden></div>
  <button class="boton" aria-label="Abrir el chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5Z"/></svg><span class="contador" hidden></span></button>
  <section class="panel" role="dialog" aria-label="Chat" hidden>
    <header class="cab"><b><span class="nombre">Chat</span><small>Te respondemos por aquí</small></b><button class="cerrar" aria-label="Cerrar el chat">×</button></header>
    <div class="hilo" aria-live="polite"></div>
    <p class="error" role="alert" hidden></p>
    <form class="escribir"><input class="trampa" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
      <textarea rows="1" maxlength="2000" placeholder="Escribe tu mensaje…" aria-label="Mensaje"></textarea>
      <button class="enviar" aria-label="Enviar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button></form>
    <p class="pie">Chat con <a href="https://enlazastudio.com" target="_blank" rel="noopener">Enlaza Studio</a></p>
  </section>`;
  const $ = s => raiz.querySelector(s);
  const pintarColor = () => host.style.setProperty('--c', color);
  pintarColor();

  const hora = iso => new Date(iso).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' });
  /** Dibuja el chat. Baja al último mensaje si ya estaba abajo o con alFinal (al abrirlo o al escribir); si el
   *  visitante está leyendo más arriba, se queda donde estaba. */
  function dibujar({ alFinal = false } = {}) {
    $('.nombre').textContent = nombre || 'Chat';
    const hilo = $('.hilo');
    const abajo = hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 60, arriba = hilo.scrollTop;
    hilo.textContent = '';
    const nodo = (clase, texto, pie) => {
      const d = document.createElement('div'); d.className = 'm ' + clase; d.textContent = texto;
      if (pie) { const s = document.createElement('small'); s.textContent = pie; d.append(s); }
      hilo.append(d);
    };
    nodo('m--out', bienvenida);
    mensajes.forEach(m => nodo(`m--${m.dir}${m.estado === 'fallo' ? ' m--fallo' : ''}`, m.texto,
      m.estado === 'fallo' ? 'No se envió' : m.estado === 'enviando' ? 'Enviando…' : hora(m.fecha)));
    // las opciones del último mensaje del negocio (si después el visitante no escribió nada)
    const ultimo = mensajes[mensajes.length - 1];
    if (ultimo && ultimo.dir === 'out' && ultimo.botones?.length) {
      const caja = document.createElement('div'); caja.className = 'opciones';
      ultimo.botones.forEach(b => {
        const x = document.createElement('button'); x.type = 'button'; x.textContent = b.title;
        x.addEventListener('click', () => mandar({ boton: b, texto: b.title }));
        caja.append(x);
      });
      hilo.append(caja);
    }
    hilo.scrollTop = abajo || alFinal ? hilo.scrollHeight : arriba;
    const c = $('.contador'); c.hidden = abierto || !sinLeer; c.textContent = sinLeer;
  }

  /** Junta lo que vino del servidor con lo que ya se ve (sin repetir: por id, o por ref si lo escribió aquí). */
  function juntar(nuevos, { contar = true } = {}) {
    let llegaron = 0, cambio = false;
    for (const n of nuevos || []) {
      if (mensajes.some(m => m.id === n.id)) continue;
      cambio = true;
      const local = n.ref && mensajes.find(m => m.id === n.ref);
      if (local) { Object.assign(local, n, { estado: '' }); continue; }
      mensajes.push(n);
      if (n.dir === 'out') llegaron++;
      if (n.fecha > ultimaFecha) ultimaFecha = n.fecha;
    }
    mensajes.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || (a.dir === 'in' ? -1 : 0) - (b.dir === 'in' ? -1 : 0));
    mensajes.forEach(m => { if (m.fecha > ultimaFecha && m.estado !== 'enviando') ultimaFecha = m.fecha; });
    if (contar && llegaron && !abierto) sinLeer += llegaron;
    if (mensajes.length) guardar({ hablo: true });
    // cada pocos segundos se pregunta si hay algo nuevo: si no lo hay, no se toca nada en la pantalla
    if (cambio) dibujar();
  }

  async function traer() {
    if (demo || apagado || !guardado.hablo) return;
    try { const d = await llamar({ accion: 'leer', ...(ultimaFecha ? { desde: ultimaFecha } : {}) }); juntar(d.mensajes, { contar: !!ultimaFecha }); }
    catch (_) { /* sin red: se reintenta en el siguiente turno */ }
  }
  // cada 4 s con el chat abierto; cada 30 s cerrado (para el contador); nada con la pestaña escondida
  function programar() {
    clearTimeout(reloj);
    reloj = setTimeout(async () => { if (document.visibilityState === 'visible') await traer(); programar(); }, abierto ? 4000 : 30000);
  }

  async function mandar({ texto, boton } = {}) {
    texto = String(texto || '').trim();
    if (!texto || enviando) return;
    if ($('[name=web]').value) return;                         // trampa para bots
    const id = azar();
    mensajes.push({ id, dir: 'in', quien: 'tu', texto, fecha: new Date().toISOString(), estado: 'enviando' });
    $('.error').hidden = true; enviando = true; $('.enviar').disabled = true; dibujar({ alFinal: true });
    try {
      if (demo) { await new Promise(r => setTimeout(r, 500)); juntar(respuestaDemo(id, texto, boton)); }
      else { const d = await llamar({ accion: 'enviar', id, ...(boton ? { boton } : { texto }) }); juntar(d.mensajes); }
    } catch (e) {
      const m = mensajes.find(x => x.id === id); if (m) m.estado = 'fallo';
      $('.error').textContent = e.message; $('.error').hidden = false; dibujar();
    } finally { enviando = false; $('.enviar').disabled = false; }
  }

  // ---------- demostración: un bot de ejemplo, sin servidor ----------
  const OPC = [{ id: 'd1', title: 'Precios' }, { id: 'd2', title: 'Horario' }, { id: 'd3', title: 'Hablar con alguien' }];
  const RESP = { d1: 'Con gusto te cotizamos. Cuéntanos qué necesitas y para qué fecha.', d2: 'Atendemos de lunes a sábado, de 8:00 a. m. a 6:00 p. m.', d3: 'Listo, ya le avisamos al equipo. En un momento te escribe una persona.' };
  function respuestaDemo(ref, texto, boton) {
    const t = new Date(Date.now() + 1).toISOString();
    const entra = { id: 'i' + ref, ref, dir: 'in', quien: 'tu', texto, fecha: new Date().toISOString() };
    const r = boton && RESP[boton.id] ? { texto: RESP[boton.id], botones: boton.id === 'd3' ? undefined : OPC }
      : { texto: `¡Hola! Gracias por escribir a ${nombre || 'nuestro negocio'}. Elige una opción y te respondemos al momento.`, botones: OPC };
    return [entra, { id: 'o' + ref, dir: 'out', quien: 'bot', fecha: t, ...r }];
  }

  // ---------- eventos ----------
  function abrir(si) {
    abierto = si;
    $('.panel').hidden = !si; $('.globito').hidden = true;
    $('.boton').setAttribute('aria-label', si ? 'Cerrar el chat' : 'Abrir el chat');
    if (si) { sinLeer = 0; dibujar({ alFinal: true }); $('textarea').focus(); traer(); }
    else dibujar();
    programar();
  }
  $('.boton').addEventListener('click', () => abrir(!abierto));
  $('.cerrar').addEventListener('click', () => abrir(false));
  $('.globito').addEventListener('click', () => abrir(true));
  raiz.addEventListener('keydown', e => { if (e.key === 'Escape' && abierto && !completa) abrir(false); });
  const caja = $('textarea');
  caja.addEventListener('input', () => { caja.style.height = 'auto'; caja.style.height = Math.min(caja.scrollHeight, 110) + 'px'; });
  caja.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('.escribir').requestSubmit(); } });
  $('.escribir').addEventListener('submit', e => { e.preventDefault(); const t = caja.value; if (!t.trim()) return; caja.value = ''; caja.style.height = 'auto'; mandar({ texto: t }); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && abierto) traer(); });

  // ---------- arranque ----------
  (document.body ? Promise.resolve() : new Promise(r => document.addEventListener('DOMContentLoaded', r))).then(async () => {
    document.body.append(host);
    if (!demo) {
      try {
        const cfg = await llamar({ accion: 'config' });
        nombre = cfg.nombre || nombre; bienvenida = cfg.bienvenida || bienvenida;
        if (!yo.dataset.color && cfg.color) { color = cfg.color; pintarColor(); }
      } catch (_) { if (apagado) return; }
    }
    if (completa) {
      // sin botón ni globito: el chat abierto ocupa la página
      $('.boton').hidden = true; $('.boton').style.display = 'none'; $('.panel').classList.add('completa');
      document.title = nombre ? `Chat con ${nombre}` : 'Chat';
      await traer();
      abrir(true);
      return;
    }
    if (yo.dataset.texto && !guardado.hablo) { const g = $('.globito'); g.textContent = yo.dataset.texto; g.hidden = false; }
    dibujar();
    await traer();
    programar();
  });
})();
