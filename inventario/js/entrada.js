// La puerta: entrar, crear la empresa o usar el enlace de una invitación.
import { pedirServidor, enLaWeb } from './nube.js?v=120';
import { puertaWeb } from './entrada-web.js?v=120';
import { $, al, esc } from './ui.js?v=120';

const campo = (rotulo, nombre, extra = '') => `<label class="campo">${rotulo}<input name="${nombre}" ${extra}></label>`;
const CLAVE_NUEVA = 'type="password" autocomplete="new-password" minlength="8" maxlength="200" placeholder="Al menos 8"';
const entrar = () => { history.replaceState(null, '', location.pathname); location.reload(); };

const FORMAS = {
  entrar: {
    titulo: 'Entrar', boton: 'Entrar',
    campos: () => campo('Correo', 'correo', 'type="email" autocomplete="username"') + campo('Contraseña', 'clave', 'type="password" autocomplete="current-password"'),
    pie: '<button type="button" class="enlace" data-ir="crear">Crear la cuenta de mi empresa</button><a class="enlace" href="?demo">Ver la demostración</a><small class="gris">¿Olvidaste la contraseña? Pídele al dueño de tu empresa un enlace nuevo.</small>',
    enviar: f => pedirServidor('entrar', { correo: f.correo.value, clave: f.clave.value }),
  },
  crear: {
    titulo: 'Crear mi empresa', boton: 'Crear cuenta',
    campos: () => campo('Nombre de la empresa', 'empresa', 'maxlength="60" autocomplete="organization"') + campo('Tu nombre', 'nombre', 'maxlength="60" autocomplete="name"')
      + campo('Tu correo', 'correo', 'type="email" maxlength="80" autocomplete="username"') + campo('Contraseña', 'clave', CLAVE_NUEVA)
      + '<label class="campo">Tus bodegas o sucursales (una por línea)<textarea name="bodegas" rows="3" placeholder="Central&#10;Chitré"></textarea></label>',
    pie: '<button type="button" class="enlace" data-ir="entrar">Ya tengo cuenta</button>',
    enviar: f => pedirServidor('registrar', { empresa: f.empresa.value, nombre: f.nombre.value, correo: f.correo.value, clave: f.clave.value, bodegas: f.bodegas.value.split('\n') }),
  },
};

function pintar(forma, aviso = '') {
  $('#vista').innerHTML = `<div class="puerta"><form class="caja" novalidate><p class="puerta-marca">Enlaza <b>Inventario</b></p><h1>${forma.titulo}</h1>
    ${forma.campos()}<p class="error" role="alert">${esc(aviso)}</p>${forma.boton ? `<button class="btn">${forma.boton}</button>` : ''}<div class="puerta-pie">${forma.pie}</div></form></div>`;
  al('[data-ir]', 'click', ev => pintar(FORMAS[ev.currentTarget.dataset.ir]));
  al('.puerta form', 'submit', async ev => {
    ev.preventDefault();
    const boton = $('.puerta .btn');
    if (boton.disabled) return;
    boton.disabled = true;
    const r = await forma.enviar(ev.target.elements).catch(() => ({ error: 'No hay conexión con el servidor.' }));
    if (!r.error) return entrar();
    $('.puerta .error').textContent = r.error;
    boton.disabled = false;
  });
  $('.puerta input:not([readonly])')?.focus();
}

export async function pantallaEntrada(token = '', estado = null) {
  document.body.classList.add('afuera');
  if (enLaWeb) return puertaWeb(token, estado);
  if (!token) return pintar(FORMAS.entrar);
  const e = await pedirServidor('enlace?t=' + encodeURIComponent(token)).catch(() => ({ error: 'No hay conexión con el servidor.' }));
  if (e.error) return pintar({ titulo: 'Este enlace no sirve', boton: '', campos: () => '', pie: '<button type="button" class="enlace" data-ir="entrar">Ir a entrar</button>' }, e.error);
  const nueva = e.tipo === 'unirse';
  pintar({
    titulo: nueva ? `Únete a ${esc(e.empresa)}` : 'Contraseña nueva', boton: nueva ? 'Unirme' : 'Guardar y entrar',
    campos: () => campo('Tu correo', 'correo', `type="email" value="${esc(e.correo)}" readonly autocomplete="username"`)
      + (nueva ? campo('Tu nombre', 'nombre', `value="${esc(e.nombre)}" maxlength="60" autocomplete="name"`) : '') + campo('Elige tu contraseña', 'clave', CLAVE_NUEVA),
    pie: '<button type="button" class="enlace" data-ir="entrar">Ya tengo cuenta</button>',
    enviar: f => pedirServidor('usar-enlace', { t: token, nombre: f.nombre?.value ?? '', clave: f.clave.value }),
  });
}
