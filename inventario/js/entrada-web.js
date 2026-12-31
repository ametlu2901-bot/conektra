// La puerta en la web: la cuenta es la de Enlaza (la misma de Canales). Entrar, crearla, confirmar el correo,
// crear la empresa o unirse con una invitación.
import { NUBE } from './config.js?v=117';
import { cuentas, quienSoy, pedirServidor } from './nube.js?v=117';
import { esc } from './ui.js?v=117';

const INVITACION = 'inventario-invitacion';
const campo = (rotulo, nombre, extra = '') => `<label class="campo">${rotulo}<input name="${nombre}" ${extra}></label>`;
const CLAVE_NUEVA = 'type="password" autocomplete="new-password" minlength="8" maxlength="200" placeholder="Al menos 8" required';
const GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.8-2.1 5.1-4.4 6.7v5.5h7.1c4.2-3.8 6.5-9.5 6.5-16.2Z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.4 46 24 46Z"/><path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.8-.7-4.3s.3-3 .7-4.3V14H4.5C3 17 2 20.4 2 24s1 7 2.5 10l7.3-5.7Z"/><path fill="#EA4335" d="M24 10.7c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.1 29.9 2 24 2 15.4 2 8.1 6.9 4.5 14l7.3 5.7c1.7-5.2 6.5-9 12.2-9Z"/></svg>';
const FUERA = '<a class="enlace" href="?demo">Ver la demostración</a><a class="enlace" href="/enlaza-inventario/">← Volver a enlazastudio.com</a>';
const CON_GOOGLE = `<button type="button" class="btn-linea google" data-google>${GOOGLE} Continuar con Google</button><p class="puerta-o">o con tu correo</p>`;

/** Recarga sin lo que venga en la dirección (la invitación, si hay, sigue guardada). */
const seguir = () => { history.replaceState(null, '', location.pathname); location.reload(); };
const olvidarInvitacion = () => { try { sessionStorage.removeItem(INVITACION); } catch (_) { /* sin almacenamiento */ } };

function pintar({ titulo, nota = '', antes = '', campos = '', boton = '', pie = '', enviar }, aviso = '') {
  const vista = document.querySelector('#vista');
  vista.innerHTML = `<div class="puerta"><form class="caja" novalidate><p class="puerta-marca">Enlaza <b>Inventario</b></p><h1>${titulo}</h1>
    ${nota ? `<p class="gris">${nota}</p>` : ''}${antes}${campos}<p class="error" role="alert">${esc(aviso)}</p>${boton ? `<button class="btn">${boton}</button>` : ''}<div class="puerta-pie">${pie}</div></form></div>`;
  const forma = vista.querySelector('form'), error = vista.querySelector('.error');
  const decir = t => { error.textContent = t ?? ''; };
  const con = (s, fn) => vista.querySelectorAll(s).forEach(b => b.addEventListener('click', () => fn(decir)));
  vista.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => PANTALLAS[b.dataset.ir](forma.elements.correo?.value ?? '')));
  con('[data-google]', conGoogle);
  con('[data-mia]', () => { olvidarInvitacion(); seguir(); });
  con('[data-codigo]', d => pedirCodigo(forma.elements.correo.value.trim(), d));
  con('[data-salir]', async () => { await (await cuentas()).auth.signOut({ scope: 'local' }); seguir(); });
  forma.addEventListener('submit', async ev => {
    ev.preventDefault();
    const b = forma.querySelector('.btn');
    if (!b || b.disabled) return;
    b.disabled = true; decir('');
    try { decir(await enviar(forma.elements)); }
    catch (e) { console.error('[entrada]', e); decir('No hay conexión. Revisa tu internet e inténtalo otra vez.'); }
    b.disabled = false;
  });
  vista.querySelector('input:not([readonly])')?.focus();
}

async function conGoogle(decir) {
  // Supabase solo devuelve a /app/ (el portal): se anota que venía de aquí y el portal lo reenvía (js/volver.js).
  try { localStorage.setItem('enlaza-volver', JSON.stringify({ a: location.pathname, t: Date.now() })); } catch (_) { /* sin almacenamiento */ }
  const { error } = await (await cuentas()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/app/', queryParams: { prompt: 'select_account' } } });
  if (error) decir('No se pudo abrir Google. Entra con tu correo.');
}

async function pedirCodigo(correo, decir) {
  if (!/^\S+@\S+\.\S+$/.test(correo)) return decir('Escribe tu correo arriba y vuelve a tocar.');
  const { error } = await (await cuentas()).auth.signInWithOtp({ email: correo, options: { shouldCreateUser: false } });
  if (error) return decir(error.status === 429 ? 'Se enviaron muchos correos seguidos. Espera unos minutos.' : 'No se pudo enviar el código. Revisa el correo.');
  codigo(correo, 'email');
}

function codigo(correo, tipo) {
  const largo = 8;
  pintar({
    titulo: 'Revisa tu correo', nota: `Te enviamos un código de ${largo} números a <b>${esc(correo)}</b>.`,
    campos: campo('Código', 'codigo', `inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="${'0'.repeat(largo)}" required`),
    boton: 'Verificar y entrar', pie: '<button type="button" class="enlace" data-ir="entrar">Volver</button>',
    enviar: async f => {
      const token = f.codigo.value.replace(/\D/g, '');
      if (token.length !== largo) return `El código tiene ${largo} números.`;
      const { data, error } = await (await cuentas()).auth.verifyOtp({ email: correo, token, type: tipo });
      if (error || !data.session) return 'Ese código no es correcto o ya venció.';
      seguir();
    },
  });
}

function entrar(correo = '') {
  pintar({
    titulo: 'Entrar', nota: 'Con tu cuenta de Enlaza, la misma de Canales.', antes: CON_GOOGLE,
    campos: campo('Correo', 'correo', `type="email" autocomplete="username" value="${esc(correo)}"`) + campo('Contraseña', 'clave', 'type="password" autocomplete="current-password"'),
    boton: 'Entrar',
    pie: `<button type="button" class="enlace" data-ir="crear">Crear mi cuenta</button><button type="button" class="enlace" data-codigo>¿Olvidaste la contraseña? Envíame un código</button>${FUERA}`,
    enviar: async f => {
      const { data, error } = await (await cuentas()).auth.signInWithPassword({ email: f.correo.value.trim(), password: f.clave.value });
      // creó la cuenta y no llegó a poner el código: se le manda otro en vez de decirle que la contraseña está mal
      if (error?.code === 'email_not_confirmed') { await (await cuentas()).auth.resend({ type: 'signup', email: f.correo.value.trim() }); return codigo(f.correo.value.trim(), 'signup'); }
      if (error || !data.session) return error?.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'Correo o contraseña incorrectos.';
      seguir();
    },
  });
}

/** `invitado`: el correo de la invitación y el nombre de la empresa; sin él, es una cuenta nueva. */
function crear(correo = '', invitado = null) {
  pintar({
    titulo: invitado ? `Únete a ${esc(invitado.empresa)}` : 'Crear mi cuenta',
    nota: invitado ? 'Crea tu contraseña con el correo de la invitación.' : 'Primero tu cuenta; después, tu empresa.',
    antes: CON_GOOGLE,
    campos: campo('Tu nombre', 'nombre', `maxlength="60" autocomplete="name" value="${esc(invitado?.nombre ?? '')}" required`)
      + campo('Tu correo', 'correo', `type="email" maxlength="80" autocomplete="username" value="${esc(invitado?.correo ?? correo)}" ${invitado ? 'readonly' : ''} required`)
      + campo('Contraseña', 'clave', CLAVE_NUEVA),
    boton: 'Crear cuenta',
    pie: `<button type="button" class="enlace" data-ir="entrar">Ya tengo cuenta</button><small class="gris">Al crearla aceptas la <a href="/privacidad/" target="_blank" rel="noopener">política de privacidad</a>.</small>${invitado ? '' : FUERA}`,
    enviar: async f => {
      const email = f.correo.value.trim(), password = f.clave.value, dueno = f.nombre.value.trim();
      if (!dueno) return 'Escribe tu nombre.';
      if (!/^\S+@\S+\.\S+$/.test(email)) return 'Escribe un correo válido.';
      if (password.length < 8) return 'La contraseña lleva al menos 8 letras o números.';
      const { data, error } = await (await cuentas()).auth.signUp({ email, password, options: { data: { dueno } } });
      if (error) return /already/i.test(error.message) ? 'Ya hay una cuenta con ese correo. Toca «Ya tengo cuenta».' : error.status === 429 ? 'Demasiados intentos. Espera unos minutos.' : 'No se pudo crear la cuenta.';
      if (data.session) return seguir();
      // con el correo ya usado, Supabase no lo dice: devuelve un usuario sin identidades y no manda nada
      if (data.user?.identities?.length === 0) return 'Ya hay una cuenta con ese correo. Toca «Ya tengo cuenta».';
      codigo(email, 'signup');
    },
  });
}
const PANTALLAS = { entrar: c => entrar(c), crear: c => crear(c) };

function crearEmpresa(yo) {
  const meta = yo.user_metadata ?? {};
  pintar({
    titulo: 'Crea tu empresa', nota: `Entraste como <b>${esc(yo.email)}</b>. Serás el dueño.`,
    campos: campo('Nombre de la empresa', 'empresa', 'maxlength="60" autocomplete="organization" required')
      + campo('Tu nombre', 'nombre', `maxlength="60" autocomplete="name" value="${esc(meta.dueno || meta.full_name || meta.name || '')}" required`)
      + '<label class="campo">Tus bodegas o sucursales (una por línea)<textarea name="bodegas" rows="3" placeholder="Por ejemplo:&#10;Central&#10;Chitré"></textarea></label>',
    boton: 'Empezar',
    pie: `<button type="button" class="enlace" data-salir>Usar otra cuenta</button>${FUERA}`,
    enviar: async f => {
      const r = await pedirServidor('registrar', { empresa: f.empresa.value, nombre: f.nombre.value, bodegas: f.bodegas.value.split('\n') });
      if (r.error) return r.error;
      seguir();
    },
  });
}

function sinConexion(mensaje) {
  pintar({ titulo: 'No se pudo abrir', nota: esc(mensaje || 'Revisa tu internet e inténtalo otra vez.'), boton: 'Reintentar', pie: FUERA, enviar: async () => location.reload() });
}

async function unirse(token, yo) {
  const e = await pedirServidor('enlace?t=' + encodeURIComponent(token));
  if (e.error) {
    olvidarInvitacion();
    return pintar({ titulo: 'Este enlace no sirve', nota: esc(e.error), boton: 'Continuar', enviar: async () => seguir() });
  }
  try { sessionStorage.setItem(INVITACION, token); } catch (_) { /* sin almacenamiento */ }
  if (!yo) return crear('', e);
  if (yo.email?.toLowerCase() !== e.correo) return pintar({ titulo: `Únete a ${esc(e.empresa)}`, nota: `La invitación es para <b>${esc(e.correo)}</b> y entraste como <b>${esc(yo.email)}</b>.`, pie: '<button type="button" class="enlace" data-salir>Cambiar de cuenta</button><button type="button" class="enlace" data-mia>Seguir en mi cuenta</button>' });
  pintar({
    titulo: `Únete a ${esc(e.empresa)}`, campos: campo('Tu nombre', 'nombre', `maxlength="60" autocomplete="name" value="${esc(e.nombre)}" required`), boton: 'Unirme',
    enviar: async f => {
      const r = await pedirServidor('usar-enlace', { t: token, nombre: f.nombre.value });
      if (r.error) return r.error;
      olvidarInvitacion();
      seguir();
    },
  });
}

/** `estado`: lo que respondió el servidor (sin sesión, sin empresa o sin conexión). */
export async function puertaWeb(token, estado) {
  if (!NUBE) return;
  if (estado && estado.estado !== 401 && !estado.sinEmpresa) return sinConexion(estado.error);
  try {
    const yo = await quienSoy();
    if (token) return await unirse(token, yo);
    if (yo) return crearEmpresa(yo);
    return location.hash === '#registro' ? crear() : entrar();
  } catch (e) { console.error('[entrada]', e); sinConexion(); }
}
