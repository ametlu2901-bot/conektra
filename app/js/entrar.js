/* Entrar desde la portada (enlazastudio.com): correo y contraseña, Google o un código, sin salir de la página,
   y de ahí directo a la cuenta. Es la misma sesión del portal y de Cuentas (mismo dominio y mismo Supabase). */
import * as db from './datos.js?v=70';

const DESTINO = { canales: '/app/', cuentas: '/cuentas/' };
const NOMBRE = { canales: 'Enlaza canales', cuentas: 'Enlaza Cuentas' };
// la marca de «estoy en la demostración» de cada sistema: al entrar de verdad se olvida, o se abriría la demostración
const DEMOS = ['conektra-portal-sesion', 'enlaza-cuadre-sesion'];
const SESION = /^sb-.+-auth-token$/;

let caja = null, sistema = 'canales', codigo = null, correo = '';

const $ = s => caja.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const claves = () => { try { return Object.keys(localStorage); } catch { return []; } };
const haySesion = () => claves().some(k => SESION.test(k));
const olvidar = lista => lista.forEach(k => { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } });
const ir = () => { olvidar(DEMOS); location.assign(DESTINO[sistema]); };

function cuerpo() {
  if (codigo) return `<p class="en-nota">Te enviamos un código de ${db.LARGO_CODIGO} números a <b>${esc(codigo)}</b>. Vence en 10 minutos.</p>
    <form id="en-codigo"><label class="en-campo"><span>Código</span><input name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required autofocus></label>
    <p class="en-error" role="alert"></p><button class="en-btn">Verificar y entrar</button></form>
    <button type="button" class="en-link" data-reenviar>Enviar otro código</button><button type="button" class="en-link" data-volver>Volver</button>`;
  if (haySesion()) return `<p class="en-nota en-nota--centro">Ya tienes la sesión iniciada en este equipo.</p>
    <button type="button" class="en-btn" data-ir>Ir a ${NOMBRE[sistema]} →</button>
    <button type="button" class="en-link" data-otra>Usar otra cuenta</button>`;
  return `<div class="en-google-caja" hidden><button type="button" class="en-google" data-google><b>G</b> Continuar con Google</button><p class="en-o"><span>o con tu correo</span></p></div>
    <form id="en-clave">
      <label class="en-campo"><span>Correo</span><input name="correo" type="email" required autocomplete="email" placeholder="tu@negocio.com" value="${esc(correo)}" autofocus></label>
      <label class="en-campo"><span>Contraseña</span><span class="en-ver"><input name="clave" type="password" required autocomplete="current-password"><button type="button" data-ver aria-label="Mostrar la contraseña">Ver</button></span></label>
      <p class="en-error" role="alert"></p><button class="en-btn">Entrar</button></form>
    <button type="button" class="en-link" data-por-codigo>Mejor envíame un código al correo</button>
    <a class="en-link" href="${DESTINO[sistema]}">¿Olvidaste tu contraseña?</a>
    <p class="en-crear">¿No tienes cuenta? <a href="${DESTINO[sistema]}#registro">Créala gratis</a></p>`;
}

function dibujar() {
  caja.dataset.sistema = sistema;
  caja.innerHTML = `<div class="en-cabeza"><button type="button" class="en-x" data-cerrar aria-label="Cerrar">×</button>
      <h2 id="en-titulo">Entra a tu cuenta</h2><p>Una sola cuenta para los dos sistemas.</p>
      <div class="en-sis" role="group" aria-label="¿A cuál quieres entrar?">${Object.keys(DESTINO).map(k =>
        `<button type="button" data-sis="${k}" aria-pressed="${k === sistema}">${NOMBRE[k]}</button>`).join('')}</div></div>
    <div class="en-cuerpo">${cuerpo()}</div>`;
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

function enlazar() {
  $('[data-cerrar]').addEventListener('click', () => caja.close());
  caja.querySelectorAll('[data-sis]').forEach(b => b.addEventListener('click', () => {
    correo = $('[name=correo]')?.value ?? correo; sistema = b.dataset.sis; dibujar(); $(`[data-sis="${sistema}"]`).focus();
  }));
  $('[data-ir]')?.addEventListener('click', ir);
  $('[data-otra]')?.addEventListener('click', () => { olvidar(claves().filter(k => SESION.test(k))); dibujar(); });
  const google = $('.en-google-caja');
  if (google) db.googleDisponible().then(si => { if (si && google.isConnected) google.hidden = false; });
  $('[data-google]')?.addEventListener('click', e => ocupado(e.currentTarget, 'Abriendo Google…', async () => {
    olvidar(DEMOS);
    const aqui = location.pathname + location.search + location.hash;
    history.replaceState(null, '', DESTINO[sistema]);   // Google devuelve a la dirección de ahora: que sea su cuenta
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
    if (!/^\S+@\S+\.\S+$/.test(correo)) return fallo('Escribe tu correo arriba y vuelve a tocar.');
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
  estilo.rel = 'stylesheet'; estilo.href = '/app/css/entrar.css?v=1';
  const listo = new Promise(ok => { estilo.onload = estilo.onerror = ok; });
  document.head.append(estilo);
  caja = document.createElement('dialog');
  caja.className = 'entrar-caja';
  caja.setAttribute('aria-labelledby', 'en-titulo');
  // tocar fuera de la ventana la cierra (solo si se empezó a tocar fuera: arrastrar al copiar un texto no)
  let fuera = false;
  caja.addEventListener('pointerdown', e => { fuera = e.target === caja; });
  caja.addEventListener('click', e => { if (fuera && e.target === caja) caja.close(); });
  document.body.append(caja);
  return listo;
}

let lista = null;
export async function abrir(cual) {
  lista ??= crear();
  await lista;
  sistema = DESTINO[cual] ? cual : 'canales';
  codigo = null;
  dibujar();
  if (!caja.open) caja.showModal();
  ($('[autofocus]') ?? $('[data-ir]'))?.focus();
}
