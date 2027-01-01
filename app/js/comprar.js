/* Pagar el plan desde la web (enlazastudio.com/pagar/): entra con tu cuenta, elige el plan y paga con Yappy,
   sin abrir el portal. Usa la misma sesión y las mismas funciones que el portal (datos.js): el monto lo calcula
   el servidor, aquí solo se manda el plan, los meses y el número de Yappy. */
import * as db from './datos.js?v=103';

const caja = document.getElementById('comprar');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dolares = n => `$${Number(n).toFixed(2)}`;
const fecha = f => new Date(f).toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric' });
const PENDIENTE = 'enlaza-pagar';   // el mismo recuerdo que usa el portal (/app/?pagar=)

let plan = null, meses = 1, celular = '', paso = 1, modoCuenta = 'entrar', codigo = null, orden = null, resultado = null, error = '';

// ---------- lo que venía en la dirección (o quedó guardado al irse a Google) ----------
function leerPlan() {
  const dicho = new URLSearchParams(location.search).get('plan');
  let guardado = null;
  try { const p = JSON.parse(localStorage.getItem(PENDIENTE)); if (p?.hasta > Date.now()) guardado = p.plan; } catch { /* sin dato */ }
  try { localStorage.removeItem(PENDIENTE); } catch { /* sin almacenamiento */ }
  return [dicho, guardado].find(k => k && db.PLANES_PAGOS[k]) ?? null;
}
const recordarPlan = () => { try { localStorage.setItem(PENDIENTE, JSON.stringify({ plan: plan ?? 'negocio', hasta: Date.now() + 9e5 })); } catch { /* sin almacenamiento */ } };

// ---------- piezas ----------
const campo = (etq, html) => `<label class="cp-campo"><span>${etq}</span>${html}</label>`;
const pieError = () => `<p class="cp-error" role="alert">${esc(error)}</p>`;
const pasos = () => `<ol class="cp-pasos">${['Entra', 'Elige tu plan', 'Paga'].map((n, i) =>
  `<li class="${i + 1 === paso ? 'es' : i + 1 < paso ? 'hecho' : ''}"${i + 1 === paso ? ' aria-current="step"' : ''}><i>${i + 1 < paso ? '✓' : i + 1}</i>${n}</li>`).join('')}</ol>`;

function vistaCuenta() {
  const P = db.PLANES_PAGOS[plan];
  const aviso = P ? `<p class="cp-va">Vas a pagar el plan <b>${P.nombre}</b> · ${dolares(P.precio)} al mes.</p>` : '';
  if (codigo) return `<div class="cp-caja cp-caja--una"><h2>Escribe el código</h2><p class="cp-nota">Te enviamos un código de ${db.LARGO_CODIGO} números a <b>${esc(codigo.correo)}</b>. Vence en 10 minutos.</p>
    <form id="f-codigo">${campo('Código', `<input name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required>`)}${pieError()}<button class="cp-btn">Verificar</button></form>
    <button type="button" class="cp-link" data-reenviar>Enviar otro código</button><button type="button" class="cp-link" data-otro>Usar otro correo</button></div>`;
  const crear = modoCuenta === 'crear';
  return `<div class="cp-caja cp-caja--una">${aviso}
    <div class="cp-tabs" role="tablist"><button type="button" role="tab" aria-selected="${!crear}" data-modo="entrar">Ya tengo cuenta</button><button type="button" role="tab" aria-selected="${crear}" data-modo="crear">Crear cuenta</button></div>
    <div id="cp-google" hidden><button type="button" class="cp-google" data-google><b>G</b> Continuar con Google</button><p class="cp-o"><span>o</span></p></div>
    <form id="f-cuenta">
      ${crear ? campo('Nombre del negocio', '<input name="negocio" maxlength="80" required autocomplete="organization">') + campo('Tu nombre', '<input name="dueno" maxlength="80" autocomplete="name">') : ''}
      ${campo('Correo', '<input name="correo" type="email" required autocomplete="email" placeholder="tu@negocio.com">')}
      ${campo('Contraseña', `<input name="clave" type="password" required ${crear ? 'minlength="8" autocomplete="new-password" placeholder="Al menos 8 caracteres"' : 'autocomplete="current-password"'}>`)}
      ${pieError()}<button class="cp-btn">${crear ? 'Crear cuenta y seguir' : 'Entrar y seguir'}</button></form>
    ${crear ? '' : '<button type="button" class="cp-link" data-por-codigo>Mejor envíame un código al correo</button><a class="cp-link" href="/app/">¿Olvidaste tu contraseña?</a>'}</div>`;
}
const vistaNegocio = () => `<div class="cp-caja cp-caja--una"><h2>¿Cómo se llama tu negocio?</h2><p class="cp-nota">Entraste como <b>${esc(db.correoUsuario())}</b>.</p>
  <form id="f-negocio">${campo('Nombre del negocio', '<input name="negocio" maxlength="80" required autocomplete="organization">')}${campo('Tu nombre', `<input name="dueno" maxlength="80" value="${esc(db.nombreUsuario())}">`)}${pieError()}<button class="cp-btn">Seguir</button></form>
  <button type="button" class="cp-link" data-salir>Usar otra cuenta</button></div>`;

const quien = () => `<p class="cp-quien">Pagas el plan de <b>${esc(db.negocio().nombre)}</b> · ${esc(db.correoUsuario())} <button type="button" class="cp-link" data-salir>Usar otra cuenta</button></p>`;

const AVISO_META = '<p class="cp-nota cp-centro">Contestar a tus clientes es gratis hasta 1.000 mensajes de WhatsApp al mes; si pasas de ahí o escribes primero, Meta lo cobra aparte.</p>';
// lo que gana con cada plan, a la vista justo antes de pagar
const GANAS = {
  basico: ['Tu menú contesta a cualquier hora', 'Todos tus chats en una sola bandeja', 'Tú respondes cuando piden una persona'],
  inicial: ['Tu bot contesta a cualquier hora, con menú y con IA', 'Cotizas y cobras desde el mismo chat', '1,500 respuestas con IA al mes'],
  negocio: ['El bot entiende lo que escribe tu cliente y le responde', 'Recordatorios automáticos para no perder ventas', '3,000 respuestas con IA al mes'],
  acompanado: ['Te lo dejamos armado con la información de tu negocio', '10,000 respuestas con IA al mes', 'El correo de tu negocio en la misma bandeja'],
};

function vistaPlanes() {
  const tarjetas = Object.entries(db.PLANES_PAGOS).map(([k, p]) => `<button type="button" class="cp-plan" aria-pressed="${k === plan}" data-plan="${k}">
    ${k === 'negocio' ? '<em>Recomendado</em>' : ''}<b>${p.nombre}</b><span class="cp-precio"><strong>${dolares(p.precio)}</strong>/mes</span><span class="cp-bot">${p.bot}</span><span class="cp-txt">${p.texto}</span></button>`).join('');
  const P = db.PLANES_PAGOS[plan];
  return `${quien()}<div class="cp-planes">${tarjetas}</div>
    <div class="cp-meses"><span>¿Cuántos meses pagas?</span>${[1, 3, 6, 12].map(m => `<button type="button" aria-pressed="${m === meses}" data-meses="${m}">${m === 1 ? '1 mes' : `${m} meses`}</button>`).join('')}</div>
    ${AVISO_META}
    <button type="button" class="cp-btn cp-btn--seguir" data-seguir ${P ? '' : 'disabled'}>${P ? `Continuar al pago · ${dolares(Math.round(P.precio * meses * 100) / 100)}` : 'Elige un plan'}</button>`;
}

function vistaPago() {
  const S = db.suscripcion(), P = db.PLANES_PAGOS[plan], total = Math.round(P.precio * meses * 100) / 100;
  if (resultado === 'confirmado') return `<div class="cp-caja cp-caja--una cp-listo"><i>✓</i><h2>¡Pago recibido!</h2><p>Tu plan ${P.nombre} está activo${S?.negocio?.pagado_hasta ? ` hasta el <b>${fecha(S.negocio.pagado_hasta)}</b>` : ''}.</p><a class="cp-btn" href="/app/">Entrar a mi cuenta</a></div>`;
  return `<div class="cp-caja cp-caja--una">
    <div class="cp-resumen"><span>Plan ${P.nombre} · ${meses === 1 ? '1 mes' : `${meses} meses`}<br><button type="button" class="cp-link" data-cambiar>Cambiar</button></span><b>${dolares(total)}</b></div>
    <ul class="cp-gana">${(GANAS[plan] ?? []).map(t => `<li>${t}</li>`).join('')}</ul>
    ${S?.yappy_boton ? `${campo('Tu número de Yappy', `<input id="cp-cel" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="6000-0000" value="${esc(celular)}">`)}
      ${pieError()}<div class="cp-yappy"><btn-yappy theme="blue" rounded="true"></btn-yappy></div>
      <p class="cp-nota cp-centro">${orden ? 'Esperando que confirmes en tu app de Yappy…' : `Te llega la solicitud al celular por <b>${dolares(total)}</b>. Confírmala en tu app de Yappy (tienes 5 minutos) y tu plan se activa solo.`}</p>`
      : `<p class="cp-nota">El pago desde la web no está disponible en este momento.</p><a class="cp-btn" href="/app/#/plan/${plan}">Pagar desde mi cuenta</a>`}
    ${AVISO_META}
    <p class="cp-nota cp-centro">Pagas solo el tiempo que elijas, sin cobros automáticos.</p>
    </div>${quien()}`;
}

function dibujar() {
  paso = !db.sesion.actual() || !db.enModoReal() ? 1 : paso < 2 ? (plan ? 3 : 2) : paso;
  const sinNegocio = paso === 1 && db.correoUsuario() && !codigo;
  caja.innerHTML = pasos() + (paso === 1 ? (sinNegocio ? vistaNegocio() : vistaCuenta()) : paso === 2 ? vistaPlanes() : vistaPago());
  enlazar();
}
const fallo = texto => { error = texto; dibujar(); };
/** Mientras se espera al servidor, el botón se apaga (para no mandar dos veces). */
async function ocupado(boton, texto, tarea) {
  const antes = boton.textContent;
  boton.disabled = true; boton.textContent = texto;
  try { await tarea(); } catch (e) { console.error('[pagar]', e); fallo('No se pudo. Revisa tu conexión e inténtalo otra vez.'); }
  finally { if (boton.isConnected) { boton.disabled = false; boton.textContent = antes; } }
}
async function yaEntro() {
  codigo = null; error = '';
  if (!db.sesion.actual()) { paso = 1; return dibujar(); }
  const r = await db.cargarSuscripcion();
  if (r?.error) return fallo(r.error);
  paso = plan ? 3 : 2;
  dibujar();
}

// ---------- el botón oficial de Yappy ----------
function montarYappy(boton) {
  if (!$('script[data-yappy]')) {
    const s = document.createElement('script'); s.type = 'module'; s.src = db.suscripcion().yappy_boton; s.dataset.yappy = '1';
    s.onerror = () => { s.remove(); fallo('No se pudo cargar el botón de Yappy. Recarga la página.'); };
    document.head.append(s);
  }
  boton.addEventListener('eventClick', async () => {
    const numero = celular.replace(/\D/g, '').replace(/^507(?=\d{8}$)/, '');
    if (!/^6\d{7}$/.test(numero)) return fallo('Escribe tu número de Yappy: 8 dígitos y empieza con 6.');
    boton.isButtonLoading = true;
    const r = await db.crearYappy({ plan, meses, celular: numero });
    boton.isButtonLoading = false;
    if (r.error || !r.pago) return fallo(r.error || 'No se pudo empezar el pago con Yappy.');
    error = '';
    boton.eventPayment(r.pago);
    esperar(r.orden);
  });
  boton.addEventListener('eventSuccess', () => orden && esperar(orden));
  boton.addEventListener('eventError', () => fallo('Yappy no completó el pago. No se te cobró; puedes intentarlo otra vez.'));
}
let esperando = null;
/** Se pregunta al servidor hasta que llegue el aviso de Yappy (la solicitud vive 5 minutos). */
async function esperar(o) {
  if (!o || esperando === o) return;
  esperando = orden = o;
  const limite = Date.now() + 6 * 60e3;
  let r = null;
  while (Date.now() < limite && esperando === o) {
    await new Promise(ok => setTimeout(ok, 4000));
    r = await db.estadoYappy(o);
    if (r.estado === 'confirmado' || r.estado === 'fallido') break;
  }
  if (esperando !== o) return;
  esperando = orden = null;
  await db.cargarSuscripcion();
  if (r?.estado === 'confirmado') { resultado = 'confirmado'; error = ''; return dibujar(); }
  fallo(r?.estado === 'fallido' ? 'El pago por Yappy no se completó. No se te cobró; puedes intentarlo otra vez.'
    : 'Yappy todavía no confirma tu pago. Si lo aprobaste, tu plan se activa solo en unos minutos y te llega un correo.');
}

// ---------- eventos ----------
function enlazar() {
  $$('[data-modo]').forEach(b => b.addEventListener('click', () => { modoCuenta = b.dataset.modo; error = ''; dibujar(); }));
  const google = $('#cp-google');
  if (google) db.googleDisponible().then(si => { if (si && google.isConnected) google.hidden = false; });
  $('[data-google]')?.addEventListener('click', e => ocupado(e.currentTarget, 'Abriendo Google…', async () => {
    recordarPlan();
    const mal = await db.entrarConGoogle();
    if (mal) fallo(mal);
  }));
  $('#f-cuenta')?.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target)), correo = String(d.correo).trim(), crear = modoCuenta === 'crear';
    ocupado($('.cp-btn', e.target), crear ? 'Creando…' : 'Entrando…', async () => {
      const r = crear ? await db.crearCuenta({ correo, clave: String(d.clave), negocio: String(d.negocio).trim(), dueno: String(d.dueno ?? '').trim() })
        : await db.entrarConClave(correo, String(d.clave));
      if (r.error) return fallo(r.error);
      if (r.confirmar) { codigo = { correo, tipo: 'signup' }; error = ''; return dibujar(); }
      await yaEntro();
    });
  });
  $('[data-por-codigo]')?.addEventListener('click', e => {
    const correo = $('#f-cuenta [name=correo]').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(correo)) return fallo('Escribe tu correo arriba y vuelve a tocar.');
    ocupado(e.currentTarget, 'Enviando…', async () => {
      const mal = await db.enviarCodigo(correo);
      if (mal) return fallo(mal);
      codigo = { correo, tipo: 'email' }; error = ''; dibujar();
    });
  });
  $('#f-codigo')?.addEventListener('submit', e => {
    e.preventDefault();
    ocupado($('.cp-btn', e.target), 'Verificando…', async () => {
      const r = await db.verificarCodigo(codigo.correo, new FormData(e.target).get('codigo'), codigo.tipo);
      if (r.error) return fallo(r.error);
      await yaEntro();
    });
  });
  $('[data-reenviar]')?.addEventListener('click', e => ocupado(e.currentTarget, 'Enviando…', async () => {
    const mal = await db.reenviarCodigo(codigo.correo, codigo.tipo);
    fallo(mal ?? 'Te enviamos otro código. El anterior ya no sirve.');
  }));
  $('[data-otro]')?.addEventListener('click', () => { codigo = null; error = ''; dibujar(); });
  $('#f-negocio')?.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    ocupado($('.cp-btn', e.target), 'Creando…', async () => {
      const mal = await db.crearNegocio(d.negocio, d.dueno);
      if (mal) return fallo(mal);
      await yaEntro();
    });
  });
  $$('[data-salir]').forEach(b => b.addEventListener('click', async () => {
    esperando = orden = resultado = codigo = null; error = ''; paso = 1;
    await db.salir(); dibujar();
  }));
  $$('[data-plan]').forEach(b => b.addEventListener('click', () => { plan = b.dataset.plan; dibujar(); }));
  $$('[data-meses]').forEach(b => b.addEventListener('click', () => { meses = +b.dataset.meses; dibujar(); }));
  $('[data-seguir]')?.addEventListener('click', () => { paso = 3; error = ''; dibujar(); });
  $('[data-cambiar]')?.addEventListener('click', () => { paso = 2; error = ''; esperando = orden = null; dibujar(); });
  $('#cp-cel')?.addEventListener('input', e => { celular = e.target.value; });
  const boton = $('.cp-yappy btn-yappy');
  if (boton) montarYappy(boton);
}

async function arrancar() {
  plan = leerPlan();
  // que no entre en la demostración del portal aunque la haya visto antes (datos.js mira «pagar» en la dirección)
  const u = new URL(location.href);
  u.searchParams.set('pagar', '1');
  history.replaceState(null, '', u);
  let estado = 'fuera';
  try { estado = await db.iniciar(); } catch (e) { console.error('[pagar] no se pudo iniciar', e); estado = 'error'; }
  history.replaceState(null, '', location.pathname + (plan ? `?plan=${plan}` : ''));
  if (estado === 'sin-cdn' || estado === 'error') { caja.innerHTML = '<div class="cp-caja cp-caja--una"><p>No se pudo conectar. Revisa tu internet y recarga la página.</p></div>'; return; }
  if (estado === 'recuperar') { location.href = '/app/'; return; }
  error = db.errorDelEnlace || '';
  db.cuandoSalga(motivo => { paso = 1; error = motivo; dibujar(); });
  if (estado === 'real') return yaEntro();
  dibujar();
}
arrancar();
