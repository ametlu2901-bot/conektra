/* Entrar desde la portada (enlazastudio.com): correo y contraseña, Google o un código, sin salir de la página,
   y de ahí directo a la cuenta. Es la misma sesión del portal y de Cuentas (mismo dominio y mismo Supabase).
   A un lado, una muestra del sistema elegido; al otro, la entrada (o, con la sesión iniciada, a dónde ir). */
import * as db from './datos.js?v=101';

const DESTINO = { canales: '/app/', inventario: '/inventario/', cuentas: '/cuentas/' };
const NOMBRE = { canales: 'Enlaza Canales', inventario: 'Enlaza Inventario', cuentas: 'Enlaza Cuentas' };
// Enlaza Cuentas en pausa (dueño, 2026-12-27): la ventana no lo ofrece. Para mostrarlo otra vez, deja OCULTOS vacío.
const OCULTOS = ['cuentas'];
const VISIBLES = Object.keys(DESTINO).filter(k => !OCULTOS.includes(k));
const ULTIMO = 'enlaza-ultimo-sistema';   // a cuál entró la última vez en este equipo, para marcarlo
const CORTO = { canales: 'Tus chats y tus ventas', inventario: 'Tus bodegas y existencias', cuentas: 'Tus gastos, banco y reportes' };
const PRUEBA = { canales: '2 días gratis', inventario: 'Prueba gratis', cuentas: '7 días gratis' };
// la marca de «estoy en la demostración» de cada sistema: al entrar de verdad se olvida, o se abriría la demostración
const DEMOS = ['conektra-portal-sesion', 'enlaza-cuadre-sesion'];
const SESION = /^sb-.+-auth-token$/;

const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const ICONO = {
  correo: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>'),
  candado: svg('<rect x="4.5" y="10.5" width="15" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  visto: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  flecha: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
};
const MARCA = '<svg viewBox="0 0 32 32" aria-hidden="true"><g transform="rotate(-30 16 16)" fill="none" stroke-width="3.5"><path d="M5.5 16a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" stroke="#fff"/><path d="M18.53 9.07A7 7 0 1 1 14.10 11.55" stroke="#36c98a"/></g></svg>';
const GOOGLE ='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.5-9.5 6.5-16.2Z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.4 46 24 46Z"/><path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.8-.7-4.3s.3-3 .7-4.3V14H4.5C3 17 2 20.4 2 24s1 7 2.5 10l7.3-5.7Z"/><path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.1 29.9 2 24 2 15.4 2 8.1 6.9 4.5 14l7.3 5.7c1.7-5.2 6.5-9 12.2-9Z"/></svg>';

// el logo propio de cada sistema (los mismos anillos, cada uno con sus colores: el de su pestaña)
const LOGO = {
  canales: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#fff"/><g transform="translate(16 16) scale(.9) translate(-16 -16)"><g transform="rotate(-30 16 16)" fill="none" stroke-width="3.5"><path d="M5.5 16a7 7 0 1 0 14 0a7 7 0 1 0 -14 0" stroke="#08271e"/><path d="M18.53 9.07A7 7 0 1 1 14.10 11.55" stroke="#36c98a"/></g></g></svg>',
  inventario: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#0C2D57"/><g transform="rotate(-35 24 24)" fill="none"><circle cx="19" cy="24" r="8.5" stroke="#fff" stroke-width="4.4"/><circle cx="29" cy="24" r="8.5" stroke="#5DCAA5" stroke-width="4.4"/><path d="M26.5 28A8.5 8.5 0 0 1 20.5 32.4" stroke="#0C2D57" stroke-width="7.6"/><path d="M26.5 28A8.5 8.5 0 0 1 20.5 32.4" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/></g></svg>',
  cuentas: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="12" fill="#0C2D57"/><path d="M12 0h24a12 12 0 0 1 12 12v6H0v-6A12 12 0 0 1 12 0z" fill="#123A6C"/><g transform="rotate(-30 24 24)" fill="none"><circle cx="19" cy="24" r="7.6" stroke="#fff" stroke-width="4"/><circle cx="29" cy="24" r="7.6" stroke="#5DCAA5" stroke-width="4"/><path d="M25.6 27.8A7.6 7.6 0 0 1 22.1 31" stroke="#0C2D57" stroke-width="7"/><path d="M25.6 27.8A7.6 7.6 0 0 1 22.1 31" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g></svg>',
};

// la muestra de cada sistema (es un ejemplo, y lo dice)
const paso = (t, clase, contenido) => `<div class="en-m ${clase}" style="--t:${t}s">${contenido}</div>`;
const VISTA = {
  canales: {
    lema: 'Tus clientes, <br>atendidos.',
    muestra: paso(.25, 'en-de', '¿Tienen 10 cajas? ¿Cuánto es?')
      + '<div class="en-escribe" style="--t:1s" aria-hidden="true"><i></i><i></i><i></i></div>'
      + paso(1.9, 'en-mio', '<small>Bot con IA</small>Sí, son $250. ¿Se las aparto?')
      + paso(2.9, 'en-de', 'Sí, apártelas.')
      + paso(3.7, 'en-hecho', `${ICONO.visto}<span><b>Pedido anotado</b>10 cajas · $250</span>`),
    puntos: ['WhatsApp, chat web y correo en una sola bandeja', 'Un bot que contesta a cualquier hora', 'Cotizaciones y pedidos desde el chat'],
  },
  inventario: {
    lema: 'Tu inventario, <br>claro.',
    muestra: paso(.25, 'en-bal', '<p>Caja mediana<b>615 unidades</b></p>'
        + '<div><span>Central</span><i style="--w:100%"></i><b>420</b></div>'
        + '<div><span>Este</span><i style="--w:43%"></i><b>180</b></div>'
        + '<div class="en-gasto"><span>Oeste</span><i style="--w:6%"></i><b>15</b></div>')
      + paso(1.4, 'en-hecho', `${ICONO.visto}<span><b>Oeste: por agotarse</b>Pídela antes de que falte</span>`),
    puntos: ['Existencias de todas tus bodegas', 'Tu equipo anota desde el teléfono', 'Pedidos a proveedores y vencimientos'],
  },
  cuentas: {
    lema: 'Tus números, <br>claros.',
    muestra: paso(.25, 'en-bal', '<p>Balance de este mes<b>$2,315</b></p>'
        + '<div><span>Ingresos</span><i style="--w:100%"></i><b>$4,280</b></div>'
        + '<div class="en-gasto"><span>Gastos</span><i style="--w:46%"></i><b>$1,965</b></div>')
      + paso(1.4, 'en-hecho', `${ICONO.visto}<span><b>Cuadra con el banco</b>Listo para tu contador</span>`),
    puntos: ['Control de gastos y banco', 'Cobros y pagos al día', 'Reportes listos en segundos'],
  },
};

let caja = null, sistema = 'canales', base = 'canales', codigo = null, correo = '', vistaDe = null, modo = 'entrar';   // base: el que se ve sin apuntar a ninguno

const $ = s => caja.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const claves = () => { try { return Object.keys(localStorage); } catch { return []; } };
const claveSesion = () => claves().find(k => SESION.test(k));
const haySesion = () => !!claveSesion();
const olvidar = lista => lista.forEach(k => { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } });
const recordar = () => { try { localStorage.setItem(ULTIMO, sistema); } catch { /* sin almacenamiento */ } };
const ultimo = () => { try { return VISIBLES.includes(localStorage.getItem(ULTIMO)) ? localStorage.getItem(ULTIMO) : 'canales'; } catch { return 'canales'; } };
const ir = () => { olvidar(DEMOS); recordar(); location.assign(DESTINO[sistema]); };
// Google solo devuelve a /app/: para Inventario se anota a dónde iba y el portal lo reenvía (js/volver.js)
const vueltaDeGoogle = () => {
  if (sistema !== 'inventario') return DESTINO[sistema];
  try { localStorage.setItem('enlaza-volver', JSON.stringify({ a: DESTINO.inventario, t: Date.now() })); } catch { /* sin almacenamiento */ }
  return DESTINO.canales;
};

/** Quién tiene la sesión iniciada en este equipo (para saludar por su nombre). No pregunta al servidor. */
function quien() {
  try {
    const u = JSON.parse(localStorage.getItem(claveSesion()))?.user ?? {};
    const m = u.user_metadata ?? {};
    const nombre = String(m.dueno || m.full_name || m.name || String(u.email ?? '').split('@')[0] || '').trim();
    const iniciales = nombre.split(/[\s._-]+/).filter(p => p && !/^(de|del|la|las|los|y)$/i.test(p)).slice(0, 2).map(p => p[0]).join('').toUpperCase();
    return { nombre, correo: u.email ?? '', negocio: String(m.negocio ?? '').trim(), iniciales: iniciales || 'E' };
  } catch { return { nombre: '', correo: '', negocio: '', iniciales: 'E' }; }
}

/** «ya»: al cambiar apuntando a una tarjeta, sin la animación paso a paso (solo un fundido). */
function dibujarVista(ya = false) {
  if (vistaDe === sistema) return;
  vistaDe = sistema;
  const v = VISTA[sistema];
  $('.en-vista').classList.toggle('en-vista--ya', ya);
  $('.en-vista').innerHTML = `<p class="en-marca">${MARCA}Enlaza Studio</p>
    <p class="en-lema">${v.lema}</p>
    <div class="en-muestra" aria-hidden="true">${v.muestra}<span class="en-ejemplo">Ejemplo</span></div>
    <ul class="en-puntos">${v.puntos.map(p => `<li>${ICONO.visto}${p}</li>`).join('')}</ul>`;
}

function conSesion() {
  const q = quien();
  return `<div class="en-yo"><span class="en-avatar" aria-hidden="true">${esc(q.iniciales)}</span>
      <span class="en-quien"><b>${esc(q.nombre || 'Tu cuenta')}</b><span>${esc(q.negocio ? `${q.negocio} · ${q.correo}` : q.correo)}</span></span>
      <button type="button" class="en-link en-cambiar" data-otra aria-label="Usar otra cuenta">Cambiar</button></div>
    <p class="en-nota">Ya tienes la sesión iniciada. ¿A dónde vamos?</p>
    ${VISIBLES.map(k => `<button type="button" class="en-destino" data-ir="${k}" data-color="${k}">
      <span class="en-ico">${LOGO[k]}</span><span class="en-txt"><b>${NOMBRE[k]}${k === ultimo() && VISIBLES.length > 1 ? '<em class="en-ultimo">Último acceso</em>' : ''}</b><small>${CORTO[k]}</small></span>${ICONO.flecha}</button>`).join('')}`;
}

/** «Crear cuenta»: antes de registrarse se elige con cuál empezar. */
function paraCrear() {
  return `<p class="en-nota">${VISIBLES.length > 1 ? '¿Con cuál quieres empezar?' : 'Empieza con tu prueba gratis, sin tarjeta.'}</p>
    ${VISIBLES.map(k => `<a class="en-destino" href="${DESTINO[k]}#registro" data-crear="${k}" data-color="${k}">
      <span class="en-ico">${LOGO[k]}</span><span class="en-txt"><b>${NOMBRE[k]}<em class="en-ultimo">${PRUEBA[k]}</em></b><small>${CORTO[k]}</small></span>${ICONO.flecha}</a>`).join('')}
    <p class="en-crear">¿Ya tienes cuenta? <button type="button" class="en-link" data-modo="entrar">Entrar</button></p>`;
}

function cuerpo() {
  if (codigo) return `<p class="en-nota">Te enviamos un código de ${db.LARGO_CODIGO} números a <b>${esc(codigo)}</b>. Vence en 10 minutos.</p>
    <form id="en-codigo"><label class="en-campo"><span>Código</span><input class="en-cod" name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="${'0'.repeat(db.LARGO_CODIGO)}" required autofocus></label>
    <p class="en-error" role="alert"></p><button class="en-btn">Verificar y entrar</button></form>
    <button type="button" class="en-link" data-reenviar>Enviar otro código</button><button type="button" class="en-link" data-volver>Volver</button>`;
  if (haySesion()) return conSesion();
  if (modo === 'crear') return paraCrear();
  return `<div class="en-google-caja" hidden><button type="button" class="en-google" data-google>${GOOGLE} Continuar con Google</button><p class="en-o"><span>o con tu correo</span></p></div>
    <form id="en-clave">
      <label class="en-campo"><span>Correo</span><span class="en-entrada">${ICONO.correo}<input name="correo" type="email" required autocomplete="email" placeholder="tu@negocio.com" value="${esc(correo)}" autofocus></span></label>
      <label class="en-campo"><span>Contraseña</span><span class="en-entrada en-ver">${ICONO.candado}<input name="clave" type="password" required autocomplete="current-password" placeholder="Tu contraseña"><button type="button" data-ver aria-label="Mostrar la contraseña">Ver</button></span></label>
      <p class="en-aviso" hidden>Tienes activadas las mayúsculas.</p>
      <p class="en-error" role="alert"></p><button class="en-btn">Entrar a ${NOMBRE[sistema]}</button></form>
    <div class="en-mas"><button type="button" class="en-link" data-por-codigo>Envíame un código</button><a class="en-link" href="${DESTINO[sistema]}">¿Olvidaste tu contraseña?</a></div>
    <p class="en-crear">¿No tienes cuenta? <a href="${DESTINO[sistema]}#registro">Créala gratis</a></p>`;
}

function dibujar() {
  caja.dataset.sistema = sistema;
  const dentro = !codigo && haySesion();
  $('.en-lado').innerHTML = `<h2 id="en-titulo">${dentro ? '¡Qué bueno verte!' : modo === 'crear' ? 'Crea tu cuenta' : 'Entra a tu cuenta'}</h2>${VISIBLES.length > 1 ? '<p class="en-sub">Una sola cuenta para los dos sistemas.</p>' : ''}
    ${dentro || modo === 'crear' || VISIBLES.length < 2 ? '' : `<div class="en-sis" role="group" aria-label="¿A cuál quieres entrar?">${VISIBLES.map(k =>
      `<button type="button" data-sis="${k}" aria-pressed="${k === sistema}">${LOGO[k]}${NOMBRE[k]}</button>`).join('')}</div>`}
    <div class="en-cuerpo">${cuerpo()}</div>`;
  dibujarVista();
  enlazar();
}

const fallo = texto => { const e = $('.en-error'); if (e) e.textContent = texto; };
/** Mientras responde el servidor, el botón se apaga (para no mandar dos veces). */
async function ocupado(boton, texto, tarea) {
  const antes = boton.innerHTML;
  boton.disabled = true; boton.textContent = texto;
  fallo('');
  try { await tarea(); } catch (e) { console.error('[entrar]', e); fallo('No se pudo. Revisa tu conexión e inténtalo otra vez.'); }
  finally { if (boton.isConnected) { boton.disabled = false; boton.innerHTML = antes; } }
}

/** Cambia de sistema sin perder lo escrito. */
function elegir(cual) {
  if (cual === sistema || !VISIBLES.includes(cual)) return;
  sistema = cual;
  caja.dataset.sistema = sistema;
  dibujarVista(true);
}

function enlazar() {
  caja.querySelectorAll('[data-sis]').forEach(b => b.addEventListener('click', () => {
    correo = $('[name=correo]')?.value ?? correo; sistema = base = b.dataset.sis; dibujar(); $(`[data-sis="${sistema}"]`).focus();
  }));
  caja.querySelectorAll('[data-ir]').forEach(b => {
    b.addEventListener('pointerenter', () => elegir(b.dataset.ir));
    b.addEventListener('focus', () => elegir(b.dataset.ir));
    b.addEventListener('pointerleave', () => elegir(base));
    b.addEventListener('blur', () => elegir(base));
    b.addEventListener('click', () => { sistema = b.dataset.ir; ir(); });
  });
  caja.querySelectorAll('[data-crear]').forEach(a => {
    a.addEventListener('pointerenter', () => elegir(a.dataset.crear));
    a.addEventListener('focus', () => elegir(a.dataset.crear));
    a.addEventListener('pointerleave', () => elegir(base));
    a.addEventListener('blur', () => elegir(base));
    a.addEventListener('click', () => olvidar(DEMOS));   // o el registro abriría la demostración
  });
  $('[data-modo]')?.addEventListener('click', () => { modo = 'entrar'; dibujar(); $('[name=correo]')?.focus(); });
  $('[data-otra]')?.addEventListener('click', () => { olvidar(claves().filter(k => SESION.test(k))); dibujar(); $('[name=correo]')?.focus(); });
  const google = $('.en-google-caja');
  if (google) db.googleDisponible().then(si => { if (si && google.isConnected) google.hidden = false; });
  $('[data-google]')?.addEventListener('click', e => ocupado(e.currentTarget, 'Abriendo Google…', async () => {
    olvidar(DEMOS); recordar();
    const aqui = location.pathname + location.search + location.hash;
    history.replaceState(null, '', vueltaDeGoogle());   // Google devuelve a la dirección de ahora: que sea su cuenta
    const mal = await db.entrarConGoogle();
    history.replaceState(null, '', aqui);
    if (mal) fallo(mal);
  }));
  $('[data-ver]')?.addEventListener('click', e => {
    const i = $('[name=clave]'), ver = i.type === 'password';
    i.type = ver ? 'text' : 'password';
    e.currentTarget.textContent = ver ? 'Ocultar' : 'Ver';
    e.currentTarget.setAttribute('aria-label', ver ? 'Ocultar la contraseña' : 'Mostrar la contraseña');
  });
  $('[name=clave]')?.addEventListener('keyup', e => { const a = $('.en-aviso'); if (a && e.getModifierState) a.hidden = !e.getModifierState('CapsLock'); });
  $('#en-clave')?.addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(e.target);
    correo = String(d.get('correo')).trim();
    ocupado($('.en-btn'), 'Entrando…', async () => {
      const r = await db.entrarConClave(correo, String(d.get('clave')));
      if (r.error) return fallo(r.error);
      ir();
    });
  });
  $('[data-por-codigo]')?.addEventListener('click', e => {
    correo = $('[name=correo]').value.trim();
    if (!/^\S+@\S+\.\S+$/.test(correo)) { fallo('Escribe tu correo arriba y vuelve a tocar.'); return $('[name=correo]').focus(); }
    ocupado(e.currentTarget, 'Enviando…', async () => {
      const mal = await db.enviarCodigo(correo);
      if (mal) return fallo(mal);
      codigo = correo; dibujar(); $('[name=codigo]').focus();
    });
  });
  $('#en-codigo')?.addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(e.target);
    ocupado($('.en-btn'), 'Verificando…', async () => {
      const r = await db.verificarCodigo(codigo, d.get('codigo'), 'email');
      if (r.error) return fallo(r.error);
      ir();
    });
  });
  $('[data-reenviar]')?.addEventListener('click', e => ocupado(e.currentTarget, 'Enviando…', async () => {
    const mal = await db.reenviarCodigo(codigo, 'email');
    fallo(mal ?? 'Te enviamos otro código. El anterior ya no sirve.');
  }));
  $('[data-volver]')?.addEventListener('click', () => { codigo = null; dibujar(); });
}

function crear() {
  const estilo = document.createElement('link');
  estilo.rel = 'stylesheet'; estilo.href = '/app/css/entrar.css?v=4';
  const listo = new Promise(ok => { estilo.onload = estilo.onerror = ok; });
  document.head.append(estilo);
  caja = document.createElement('dialog');
  caja.className = 'entrar-caja';
  caja.setAttribute('aria-labelledby', 'en-titulo');
  caja.innerHTML = `<div class="en-dos"><aside class="en-vista"></aside><section class="en-lado"></section></div>
    <button type="button" class="en-x" data-cerrar aria-label="Cerrar">×</button>`;
  caja.querySelector('[data-cerrar]').addEventListener('click', () => caja.close());
  // tocar fuera de la ventana la cierra (solo si se empezó a tocar fuera: arrastrar al copiar un texto no)
  let fuera = false;
  caja.addEventListener('pointerdown', e => { fuera = e.target === caja; });
  caja.addEventListener('click', e => { if (fuera && e.target === caja) caja.close(); });
  document.body.append(caja);
  return listo;
}

let lista = null;
export async function abrir(cual, como) {
  lista ??= crear();
  await lista;
  sistema = base = VISIBLES.includes(cual) ? cual : 'canales';
  codigo = null;
  modo = como === 'crear' ? 'crear' : 'entrar';
  vistaDe = null;                       // que la muestra se vuelva a animar al abrir
  dibujar();
  if (!caja.open) caja.showModal();
  ($('[autofocus]') ?? $(`[data-ir="${sistema}"]`) ?? $(`[data-crear="${sistema}"]`))?.focus();
}
