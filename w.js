/* Burbuja de chat de Enlaza Studio para la página web de un negocio.

   Instalarla es pegar UNA línea antes de </body> (la da el portal en Ajustes → Canales → Chat de tu página):
     <script src="https://enlazastudio.com/w.js" data-clave="CLAVE" async></script>
   o, donde no se pueden poner atributos (por ejemplo Google Tag Manager):
     <script src="https://enlazastudio.com/w.js?c=CLAVE" async></script>
   Los mensajes llegan a la bandeja de Conversaciones del negocio; el bot contesta igual que en WhatsApp y el negocio
   responde desde el portal. Habla con la función chat-web (supabase/functions/chat-web). Sigue funcionando el código
   de antes (…/app/js/chat-web.js con data-servidor).

   Opciones (todas opcionales), en JSON antes del script o como data-* del script:
     window.EnlazaConfig = {
       clave: 'CLAVE',            // en lugar de data-clave
       color: '#167a50',          // si no, el que eligió el negocio
       posicion: 'izquierda',     // por defecto, derecha
       saludo: '¡Hola!…',         // el mensaje de bienvenida (si no, el del negocio)
       texto: '¿Te ayudamos?',    // globito junto al botón (data-texto)
       globito: 'escritorio',     // el globito solo en pantallas anchas (data-globito)
       idioma: 'en',              // textos de la burbuja en inglés (por defecto, español)
       alListo: () => {…},        // se llama cuando la burbuja está lista
     };
   API para programadores (window.Enlaza, cuando la burbuja está lista):
     Enlaza.abrir(), Enlaza.cerrar(), Enlaza.alternar()
     Enlaza.cliente({ nombre, telefono, correo })   // datos del visitante (p. ej. si ya inició sesión en tu página)
     Enlaza.on('mensaje' | 'enviado' | 'abierto' | 'cerrado', fn), Enlaza.off(evento, fn)
   Otros data-*: data-pantalla="completa" (el chat ocupa la pantalla: el enlace directo del portal),
   data-demo="1" (sin servidor: un bot de ejemplo para la demostración).
   Sin dependencias; todo dentro de un Shadow DOM para no chocar con los estilos de la página. */
(() => {
  // el script de la burbuja (si un gestor de etiquetas lo cargó sin currentScript, se busca por su dirección)
  const yo = document.currentScript || [...document.scripts].reverse().find(s => /\/(w|chat-web)\.js(\?|$)/.test(s.src));
  if (!yo || window.__enlazaChat) return;
  window.__enlazaChat = true;
  // ---------- opciones: window.EnlazaConfig > data-* del script > ?c= en la dirección del script ----------
  const cfgPagina = (window.EnlazaConfig && typeof window.EnlazaConfig === 'object') ? window.EnlazaConfig : {};
  const deUrl = (() => { try { return new URL(yo.src).searchParams; } catch (_) { return new URLSearchParams(); } })();
  const opcion = (k, dato = k) => String(cfgPagina[k] ?? yo.dataset[dato] ?? deUrl.get(k) ?? '').trim();
  const SERVIDOR = 'https://rwbgrlpelywslphswcfd.supabase.co';   // el de Enlaza Studio (el código corto no lo trae)
  const clave = opcion('clave') || deUrl.get('c') || '';
  const servidor = (opcion('servidor') || SERVIDOR).replace(/\/$/, '');
  const demo = opcion('demo') === '1' || cfgPagina.demo === true || clave === 'demo';   // ?c=demo: la burbuja de ejemplo
  const completa = opcion('pantalla') === 'completa';
  const izquierda = opcion('posicion') === 'izquierda';
  const ingles = opcion('idioma').toLowerCase().startsWith('en');
  if (!demo && !clave) { console.warn('[Enlaza] Falta la clave del chat (data-clave="…" o ?c=…).'); return; }
  const URL_FN = `${servidor}/functions/v1/chat-web`;
  const TX = ingles ? {
    abrir: 'Open chat', cerrar: 'Close chat', sub: 'We reply right here', adjuntar: 'Attach photo or PDF', foto: '📷 Photo', pesado: 'That file is too big. Send a photo or screenshot.', noVale: 'Only a photo or a PDF.', escribe: 'Type your message…', enviar: 'Send',
    enviando: 'Sending…', fallo: 'Not sent', miUbicacion: '📍 My location', sinUbicacion: 'We could not get your location. Please type your address.', con: 'Chat with', hola: 'Hi! 👋 Write to us and we will reply right here.', error: 'Could not send. Try again.',
  } : {
    abrir: 'Abrir el chat', cerrar: 'Cerrar el chat', sub: 'Te respondemos por aquí', adjuntar: 'Adjuntar foto o PDF', foto: '📷 Imagen', pesado: 'El archivo pesa demasiado. Manda una foto o captura.', noVale: 'Solo se puede mandar una foto o un PDF.', escribe: 'Escribe tu mensaje…', enviar: 'Enviar',
    enviando: 'Enviando…', fallo: 'No se envió', miUbicacion: '📍 Mi ubicación', sinUbicacion: 'No pudimos obtener tu ubicación. Escríbenos la dirección.', con: 'Chat con', hola: '¡Hola! 👋 Escríbenos y te respondemos por aquí.', error: 'No se pudo enviar. Inténtalo otra vez.',
  };

  // ---------- quién es el visitante (queda en su navegador; solo él ve su chat) ----------
  const LLAVE = 'enlaza-chat:' + (clave || 'demo');
  const azar = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
  let guardado = {};
  try { guardado = JSON.parse(localStorage.getItem(LLAVE) || '{}') || {}; } catch (_) {}
  const visitante = guardado.visitante || azar().replace(/-/g, '');
  const guardar = cambios => { guardado = { ...guardado, visitante, ...cambios }; try { localStorage.setItem(LLAVE, JSON.stringify(guardado)); } catch (_) {} };
  guardar({});

  // ---------- estado ----------
  let abierto = false, nombre = opcion('nombre'), bienvenida = opcion('saludo') || TX.hola;
  let color = /^#[0-9a-f]{6}$/i.test(opcion('color')) ? opcion('color') : '#167a50';
  let mensajes = [];          // { id, ref?, dir: 'in'|'out', quien, texto, fecha, botones?, estado? }
  let ultimaFecha = '';       // para pedir solo lo nuevo
  let sinLeer = 0, enviando = false, reloj = 0, apagado = false;
  let adjuntar = false;       // el servidor lo prende cuando hay un pago de por medio (comprobante)

  // ---------- eventos para la página (Enlaza.on) ----------
  const oyentes = {};
  const emitir = (ev, dato) => (oyentes[ev] || []).forEach(fn => { try { fn(dato); } catch (e) { console.error('[Enlaza]', e); } });

  async function llamar(cuerpo) {
    const r = await fetch(URL_FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clave, visitante, ...cuerpo }) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 404 && d.codigo === 'apagado') { apagado = true; host.remove(); }
    if (!r.ok) throw new Error(d.error || TX.error);
    if (typeof d.adjuntar === 'boolean') { adjuntar = d.adjuntar; const clip = $('.clip'); if (clip) clip.hidden = !adjuntar; }
    return d;
  }

  // ---------- dibujo ----------
  const host = document.createElement('div');
  host.id = 'enlaza-chat';
  if (izquierda) host.classList.add('izq');
  if (opcion('globito') === 'escritorio') host.classList.add('sin-globito');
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
    /* a la izquierda (EnlazaConfig.posicion = 'izquierda') */
    :host(.izq) .boton, :host(.izq) .panel { right: auto; left: 20px; }
    :host(.izq) .globito { right: auto; left: 88px; border-radius: 14px 14px 14px 4px; }
    .panel[hidden], .globito[hidden], .contador[hidden] { display: none; }
    /* data-globito="escritorio": en pantallas angostas solo queda el botón, sin el letrerito encima del contenido */
    @media (max-width: 600px) { :host(.sin-globito) .globito { display: none; } }
    @media (max-width: 480px) { .panel, :host(.izq) .panel { right: 0; left: 0; bottom: 0; width: 100vw; height: 100dvh; border-radius: 0; } }
    /* enlace directo: el chat es la página (centrado en computadora, toda la pantalla en el celular) */
    .panel.completa, :host(.izq) .panel.completa { left: 50%; right: auto; bottom: 0; top: 0; transform: translateX(-50%); width: min(640px, 100vw); height: 100dvh; border-radius: 0; box-shadow: 0 0 60px rgba(0,0,0,.12); }
    .completa .cerrar { display: none; }
    .cab { display: flex; align-items: center; gap: 10px; padding: 14px 14px 14px 16px; background: var(--c); color: #fff; }
    .cab b { flex: 1; font-size: 15px; } .cab small { display: block; font-weight: 400; font-size: 12px; opacity: .85; }
    .cerrar { border: 0; background: rgba(255,255,255,.18); color: #fff; width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font-size: 18px; line-height: 1; }
    .hilo { flex: 1; overflow-y: auto; padding: 14px; background: #f4f5f1; display: flex; flex-direction: column; gap: 6px; }
    .m { max-width: 82%; padding: 8px 11px; border-radius: 14px; font-size: 14px; line-height: 1.4; white-space: pre-wrap; word-wrap: break-word; color: #0b1f18; }
    .m--out { align-self: flex-start; background: #fff; border-bottom-left-radius: 4px; box-shadow: 0 1px 1px rgba(0,0,0,.05); }
    .m--in { align-self: flex-end; background: color-mix(in srgb, var(--c) 16%, #fff); border-bottom-right-radius: 4px; }
    .m--fallo { outline: 1px solid #d64545; }
    .adj { display: block; max-width: 100%; margin-bottom: 4px; border-radius: 8px; }
    audio.adj { width: 220px; }
    .m small { display: block; margin-top: 3px; font-size: 11px; color: #66756c; }
    .opciones { display: flex; flex-wrap: wrap; gap: 6px; padding: 2px 0 4px; }
    .opciones button { border: 1.5px solid var(--c); background: #fff; color: var(--c); border-radius: 999px; padding: 6px 12px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .opciones button:hover { background: var(--c); color: #fff; }
    .escribir { display: flex; gap: 8px; padding: 10px; border-top: 1px solid #e7e8e2; background: #fff; }
    textarea { flex: 1; resize: none; border: 1px solid #d9dbd3; border-radius: 12px; padding: 9px 11px; font-size: 14px; max-height: 110px; outline: none; }
    textarea:focus { border-color: var(--c); }
    .enviar { width: 40px; height: 40px; flex: none; border: 0; border-radius: 50%; background: var(--c); color: #fff; cursor: pointer; display: grid; place-items: center; align-self: end; }
    .enviar:disabled { opacity: .5; cursor: default; } .enviar svg { width: 18px; height: 18px; }
    .clip { width: 40px; height: 40px; flex: none; border: 1px solid #d9dbd3; border-radius: 50%; background: #fff; color: #4b5a52; cursor: pointer; display: grid; place-items: center; align-self: end; }
    .clip[hidden] { display: none; } .clip:disabled { opacity: .5; cursor: default; } .clip svg { width: 19px; height: 19px; }
    .error { padding: 0 12px 8px; color: #b3261e; font-size: 12px; background: #fff; }
    .pie { padding: 0 12px 8px; background: #fff; text-align: center; font-size: 11px; color: #8a958f; }
    .pie a { color: inherit; }
    .trampa { position: absolute; left: -9999px; }
  </style>
  <div class="globito" hidden></div>
  <button class="boton" aria-label="${TX.abrir}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5Z"/></svg><span class="contador" hidden></span></button>
  <section class="panel" role="dialog" aria-label="Chat" hidden>
    <header class="cab"><b><span class="nombre">Chat</span><small>${TX.sub}</small></b><button class="cerrar" aria-label="${TX.cerrar}">×</button></header>
    <div class="hilo" aria-live="polite"></div>
    <p class="error" role="alert" hidden></p>
    <form class="escribir"><input class="trampa" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="button" class="clip" aria-label="${TX.adjuntar}" title="${TX.adjuntar}" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4L15.5 7.3"/></svg></button>
      <input type="file" class="elegir" accept="image/*,application/pdf" hidden>
      <textarea rows="1" maxlength="2000" placeholder="${TX.escribe}" aria-label="${TX.escribe}"></textarea>
      <button class="enviar" aria-label="${TX.enviar}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button></form>
    <p class="pie">${TX.con} <a href="https://enlazastudio.com" target="_blank" rel="noopener">Enlaza Studio</a></p>
  </section>`;
  const $ = s => raiz.querySelector(s);
  const pintarColor = () => host.style.setProperty('--c', color);
  pintarColor();

  const hora = iso => new Date(iso).toLocaleTimeString(ingles ? 'en' : 'es', { hour: 'numeric', minute: '2-digit' });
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
      return d;
    };
    // lo que manda el negocio: foto, audio, video o un archivo para abrir
    const adjunto = a => {
      const el = document.createElement({ image: 'img', audio: 'audio', video: 'video' }[a.clase] || 'a');
      el.className = 'adj';
      if (el.tagName === 'A') { el.href = a.url; el.target = '_blank'; el.rel = 'noopener'; el.textContent = '📄 ' + a.nombre; }
      else { el.src = a.url; if (el.tagName === 'IMG') el.alt = a.nombre; else el.controls = true; }
      return el;
    };
    nodo('m--out', bienvenida);
    mensajes.forEach(m => {
      const d = nodo(`m--${m.dir}${m.estado === 'fallo' ? ' m--fallo' : ''}`, m.texto,
        m.estado === 'fallo' ? TX.fallo : m.estado === 'enviando' ? TX.enviando : hora(m.fecha));
      if (m.archivo?.url?.startsWith('https://')) d.prepend(adjunto(m.archivo));
    });
    // las opciones del último mensaje del negocio (si después el visitante no escribió nada)
    const ultimo = mensajes[mensajes.length - 1];
    if (ultimo && ultimo.dir === 'out' && ultimo.botones?.length) {
      const caja = document.createElement('div'); caja.className = 'opciones';
      ultimo.botones.forEach(b => {
        const x = document.createElement('button'); x.type = 'button'; x.textContent = b.title;
        x.addEventListener('click', () => b.id === 'ubicacion' ? mandarUbicacion() : mandar({ boton: b, texto: b.title }));
        caja.append(x);
      });
      hilo.append(caja);
    }
    hilo.scrollTop = abajo || alFinal ? hilo.scrollHeight : arriba;
    const c = $('.contador'); c.hidden = abierto || !sinLeer; c.textContent = sinLeer;
  }

  /** Junta lo que vino del servidor con lo que ya se ve (sin repetir: por id, o por ref si lo escribió aquí). */
  function juntar(nuevos, { contar = true, avisar = true } = {}) {
    let llegaron = 0, cambio = false;
    for (const n of nuevos || []) {
      if (mensajes.some(m => m.id === n.id)) continue;
      cambio = true;
      const local = n.ref && mensajes.find(m => m.id === n.ref);
      if (local) { Object.assign(local, n, { estado: '' }); continue; }
      mensajes.push(n);
      if (n.dir === 'out') { llegaron++; if (avisar) emitir('mensaje', { texto: n.texto, quien: n.quien, fecha: n.fecha, botones: n.botones ?? [] }); }
      if (n.fecha > ultimaFecha) ultimaFecha = n.fecha;
    }
    mensajes.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || (a.dir === 'in' ? -1 : 0) - (b.dir === 'in' ? -1 : 0));
    mensajes.forEach(m => { if (m.fecha > ultimaFecha && m.estado !== 'enviando') ultimaFecha = m.fecha; });
    if (contar && llegaron && !abierto) sinLeer += llegaron;
    if (mensajes.length) guardar({ hablo: true });
    // cada pocos segundos se pregunta si hay algo nuevo: si no lo hay, no se toca nada en la pantalla
    if (cambio) dibujar();
  }

  async function traer({ avisar = true } = {}) {
    if (demo || apagado || !guardado.hablo) return;
    try { const d = await llamar({ accion: 'leer', ...(ultimaFecha ? { desde: ultimaFecha } : {}) }); juntar(d.mensajes, { contar: !!ultimaFecha, avisar }); }
    catch (_) { /* sin red: se reintenta en el siguiente turno */ }
  }
  // cada 4 s con el chat abierto; cada 30 s cerrado (para el contador); nada con la pestaña escondida
  function programar() {
    clearTimeout(reloj);
    reloj = setTimeout(async () => { if (document.visibilityState === 'visible') await traer(); programar(); }, abierto ? 4000 : 30000);
  }

  // datos del visitante que dio la página (Enlaza.cliente): viajan con su primer mensaje, o al momento si ya escribió
  const clientePendiente = () => (guardado.cliente && !guardado.clienteEnviado ? { cliente: guardado.cliente } : {});
  // «Enviar mi ubicación»: la pide el navegador (con permiso del visitante) y va como mensaje.
  function mandarUbicacion() {
    const sin = () => { $('.error').textContent = TX.sinUbicacion; $('.error').hidden = false; };
    if (demo || !navigator.geolocation) return sin();
    navigator.geolocation.getCurrentPosition(
      p => mandar({ texto: TX.miUbicacion, ubicacion: { lat: p.coords.latitude, lng: p.coords.longitude } }),
      sin, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }

  async function mandar({ texto, boton, ubicacion } = {}) {
    texto = String(texto || '').trim();
    if (!texto || enviando) return;
    if ($('[name=web]').value) return;                         // trampa para bots
    const id = azar();
    mensajes.push({ id, dir: 'in', quien: 'tu', texto, fecha: new Date().toISOString(), estado: 'enviando' });
    $('.error').hidden = true; enviando = true; $('.enviar').disabled = true; dibujar({ alFinal: true });
    try {
      if (demo) { await new Promise(r => setTimeout(r, 500)); juntar(respuestaDemo(id, texto, boton)); }
      else {
        const extra = clientePendiente();
        const d = await llamar({ accion: 'enviar', id, ...(ubicacion ? { ubicacion } : boton ? { boton } : { texto }), ...extra });
        if (extra.cliente) guardar({ clienteEnviado: true });
        juntar(d.mensajes);
      }
      emitir('enviado', { texto });
    } catch (e) {
      const m = mensajes.find(x => x.id === id); if (m) m.estado = 'fallo';
      $('.error').textContent = e.message; $('.error').hidden = false; dibujar();
    } finally { enviando = false; $('.enviar').disabled = false; }
  }

  // ---------- mandar el comprobante (foto o PDF) ----------
  const MAX_ARCHIVO = 5 * 1024 * 1024;
  /** Las fotos del celular pesan mucho: se achican a 1600 px. Si el navegador no puede leerla, va como está. */
  async function preparar(f) {
    if (!f.type.startsWith('image/')) return f;
    try {
      const img = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(img.width, img.height));
      if (k === 1 && f.size <= 1024 * 1024) return f;
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return await new Promise(ok => c.toBlob(b => ok(b || f), 'image/jpeg', .85));
    } catch (_) { return f; }
  }
  const enBase64 = b => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = mal; r.readAsDataURL(b); });
  async function mandarArchivo(f) {
    if (!f || enviando || demo) return;
    const foto = f.type.startsWith('image/'), fallo = t => { $('.error').textContent = t; $('.error').hidden = false; };
    if (!foto && f.type !== 'application/pdf') return fallo(TX.noVale);
    $('.error').hidden = true; enviando = true; $('.enviar').disabled = $('.clip').disabled = true;
    const id = azar(), texto = foto ? TX.foto : `📄 ${f.name}`;
    try {
      const archivo = await preparar(f);
      if (archivo.size > MAX_ARCHIVO) throw new Error(TX.pesado);
      mensajes.push({ id, dir: 'in', quien: 'tu', texto, fecha: new Date().toISOString(), estado: 'enviando' });
      dibujar({ alFinal: true });
      const d = await llamar({ accion: 'enviar', id, archivo: { nombre: f.name, datos: await enBase64(archivo) } });
      juntar(d.mensajes);
      emitir('enviado', { texto });
    } catch (e) {
      const m = mensajes.find(x => x.id === id); if (m) m.estado = 'fallo';
      fallo(e.message); dibujar();
    } finally { enviando = false; $('.enviar').disabled = $('.clip').disabled = false; }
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

  // ---------- abrir / cerrar ----------
  function abrir(si) {
    if (abierto === si && !completa) return;
    abierto = si;
    $('.panel').hidden = !si; $('.globito').hidden = true;
    $('.boton').setAttribute('aria-label', si ? TX.cerrar : TX.abrir);
    if (si) { sinLeer = 0; dibujar({ alFinal: true }); $('textarea').focus(); traer(); }
    else dibujar();
    programar();
    emitir(si ? 'abierto' : 'cerrado');
  }
  $('.boton').addEventListener('click', () => abrir(!abierto));
  $('.cerrar').addEventListener('click', () => abrir(false));
  $('.globito').addEventListener('click', () => abrir(true));
  raiz.addEventListener('keydown', e => { if (e.key === 'Escape' && abierto && !completa) abrir(false); });
  $('.clip').addEventListener('click', () => $('.elegir').click());
  $('.elegir').addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; mandarArchivo(f); });
  const caja = $('textarea');
  caja.addEventListener('input', () => { caja.style.height = 'auto'; caja.style.height = Math.min(caja.scrollHeight, 110) + 'px'; });
  caja.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('.escribir').requestSubmit(); } });
  $('.escribir').addEventListener('submit', e => { e.preventDefault(); const t = caja.value; if (!t.trim()) return; caja.value = ''; caja.style.height = 'auto'; mandar({ texto: t }); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && abierto) traer(); });

  // ---------- API para la página: window.Enlaza ----------
  const limpio = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
  window.Enlaza = {
    version: 2,
    abrir: () => abrir(true),
    cerrar: () => abrir(false),
    alternar: () => abrir(!abierto),
    /** Datos del visitante (p. ej. si ya inició sesión en tu página): el negocio los ve en la ficha del cliente. */
    cliente(datos = {}) {
      const c = { ...(guardado.cliente || {}) };
      if (datos.nombre) c.nombre = limpio(datos.nombre, 80);
      if (datos.telefono) c.telefono = limpio(datos.telefono, 40);
      if (datos.correo) c.correo = limpio(datos.correo, 120);
      guardar({ cliente: c, clienteEnviado: false });
      // si ya escribió, se mandan ahora; si no, con su primer mensaje
      if (!demo && guardado.hablo) llamar({ accion: 'cliente', cliente: c }).then(() => guardar({ clienteEnviado: true })).catch(() => {});
    },
    on(ev, fn) { if (typeof fn === 'function') (oyentes[ev] ||= []).push(fn); return this; },
    off(ev, fn) { oyentes[ev] = (oyentes[ev] || []).filter(x => x !== fn); return this; },
  };

  // ---------- arranque ----------
  (document.body ? Promise.resolve() : new Promise(r => document.addEventListener('DOMContentLoaded', r))).then(async () => {
    document.body.append(host);
    if (!demo) {
      try {
        const cfg = await llamar({ accion: 'config' });
        nombre = cfg.nombre || nombre;
        if (!opcion('saludo')) bienvenida = cfg.bienvenida || bienvenida;
        if (!opcion('color') && cfg.color) { color = cfg.color; pintarColor(); }
      } catch (_) { if (apagado) return; }
    }
    if (typeof cfgPagina.alListo === 'function') { try { cfgPagina.alListo(window.Enlaza); } catch (e) { console.error('[Enlaza]', e); } }
    if (completa) {
      // sin botón ni globito: el chat abierto ocupa la página
      $('.boton').hidden = true; $('.boton').style.display = 'none'; $('.panel').classList.add('completa');
      document.title = nombre ? `${TX.con} ${nombre}` : 'Chat';
      await traer({ avisar: false });
      abrir(true);
      return;
    }
    const texto = opcion('texto');
    if (texto && !guardado.hablo && !abierto) { const g = $('.globito'); g.textContent = texto; g.hidden = false; }
    dibujar();
    await traer({ avisar: false });
    programar();
  });
})();
