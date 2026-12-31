// Conexiones: las llaves con las que la caja u otro sistema entran a Enlaza. Solo las maneja el dueño.
import { pedirServidor, direccionApi, enLaWeb } from './nube.js?v=116';
import { S, $, al, esc, dialogo, avisar, repintar, copiar } from './ui.js?v=116';

const PUEDE = [['vender', 'Registrar y anular ventas'], ['mover', 'Anotar entradas y salidas'], ['productos', 'Crear y actualizar productos']];
const CORTO = { leer: 'Ver', vender: 'Ventas', mover: 'Entradas y salidas', productos: 'Productos' };
export const DOCUMENTACION = enLaWeb ? '/desarrolladores/' : 'desarrolladores/';
const AYUDA = `https://wa.me/50765523134?text=${encodeURIComponent('Hola Enlaza Studio, quiero que conecten mi caja con Enlaza Inventario. Mi caja es: ')}`;
const SIN_RED = { error: 'No hay conexión con el servidor.' };

let llaves = null, fallo = '';

async function cargar() {
  const r = await pedirServidor('llaves').catch(() => SIN_RED);
  llaves = r.llaves ?? [];
  fallo = r.error ?? '';
  if (location.hash === '#conexiones') S.pintar();
}

const fecha = f => f ? f.split('-').reverse().join('/') : '';
const tarjeta = l => `<li class="cx-caja"><div class="cx-datos"><b>${esc(l.nombre)}</b>
    <span class="cx-puede">${l.permisos.map(p => `<em>${CORTO[p]}</em>`).join('')}<em class="cx-donde">${esc(l.bodega ?? 'Todas las bodegas')}</em></span>
    <small>Llave que termina en <code>${esc(l.fin)}</code> · creada el ${fecha(l.creada)}</small></div>
  <div class="cx-estado"><span class="${l.usada ? 'cx-viva' : 'cx-nueva'}">${l.usada ? `Usada el ${fecha(l.usada)}` : 'Todavía no se ha usado'}</span>
    <button type="button" class="enlace peligro" data-borrar-llave="${esc(l.id)}">Borrar</button></div></li>`;

const CAMINO = `<ol class="cx-camino" aria-label="Cómo viaja una venta">
  <li><i>1</i><b>Tu caja cobra</b><span>2 cajas de clavos</span></li>
  <li><i>2</i><b>Avisa a Enlaza</b><span>con tu llave</span></li>
  <li><i>3</i><b>Se descuenta solo</b><span>de la bodega que vendió</span></li></ol>`;

export function vistaConexiones() {
  if (S.servidor && llaves === null) cargar();
  const lista = !S.servidor ? '<div class="vacio"><b>En la demostración no se crean llaves</b><span class="gris">Con tu cuenta, aquí aparecen tus conexiones.</span></div>'
    : llaves === null ? '<p class="gris">Cargando…</p>'
      : fallo ? `<p class="gris">${esc(fallo)} <button type="button" class="enlace" data-recargar>Intentar otra vez</button></p>`
        : llaves.length ? `<ul class="cx-lista">${llaves.map(tarjeta).join('')}</ul>`
          : '<div class="vacio"><b>Todavía no hay nada conectado</b><span class="gris">Crea una llave y pégala en tu caja o en tu programa.</span></div>';
  return `<div class="saludo"><div><h1>Conexiones</h1><p class="frase">Conecta tu caja u otro sistema: lo que venda se descuenta solo.</p></div>
      ${S.servidor ? '<button type="button" class="btn" id="nueva-llave">+ Nueva conexión</button>' : ''}</div>
    ${CAMINO}
    <div class="cx-dos"><section>${lista}</section>
      <aside class="cx-lado"><section class="hoja"><h2>Para quien programa</h2><p class="gris">Direcciones, ejemplos en PHP, JavaScript, Python y C#, y archivos listos para copiar.</p>
          <p><a class="btn-linea" href="${DOCUMENTACION}" target="_blank" rel="noopener">Ver la documentación</a></p></section>
        <section class="hoja"><h2>¿La conectamos nosotros?</h2><p class="gris">Si tu caja permite conectarse, nosotros hacemos la conexión. Dinos cuál usas.</p>
          <p><a class="btn-linea" href="${AYUDA}" target="_blank" rel="noopener">Escribir por WhatsApp</a></p></section></aside></div>`;
}

/** La llave se enseña una sola vez: después solo quedan sus últimas 4 letras. */
function mostrarLlave(llave, ficha) {
  const prueba = `curl.exe -H "Authorization: Bearer ${llave}" ${direccionApi()}`;
  const d = dialogo(`<h2>Llave de ${esc(ficha.nombre)}</h2><p>Cópiala ahora: <b>no se vuelve a mostrar</b>. Guárdala como una contraseña.</p>
    <label class="campo">Llave<input class="cx-mono" value="${esc(llave)}" readonly></label>
    <label class="campo">Dirección<input class="cx-mono" value="${esc(direccionApi())}" readonly></label>
    <p class="p-botones"><button type="button" class="btn" data-copiar="${esc(llave)}">Copiar llave</button><button type="button" class="btn-linea" data-copiar="${esc(direccionApi())}">Copiar dirección</button></p>
    <details><summary>Probar que funciona</summary><p class="gris">Pega esto en PowerShell; debe responder con el nombre de tu empresa.</p><pre class="cx-prueba">${esc(prueba)}</pre>
      <button type="button" class="enlace" data-copiar="${esc(prueba)}">Copiar</button></details>`);
  al('[data-copiar]', 'click', async ev => avisar(await copiar(ev.currentTarget.dataset.copiar) ? 'Copiado' : 'Selecciónalo y cópialo.'), d);
}

export function conectarConexiones() {
  al('[data-recargar]', 'click', () => { llaves = null; repintar(); });
  al('#nueva-llave', 'click', () => dialogo(`<h2>Nueva conexión</h2>
    <label class="campo">Nombre<input name="nombre" maxlength="40" autocomplete="off" placeholder="Caja de ${esc(S.E.bodegas[0] ?? 'la tienda')}"></label>
    <label class="campo">Bodega con la que trabaja<select name="bodega"><option value="">Todas</option>${S.E.bodegas.map(b => `<option>${esc(b)}</option>`).join('')}</select></label>
    <fieldset><legend>Qué puede hacer</legend><label class="casilla"><input type="checkbox" checked disabled> Ver productos, existencias y ventas</label>
      ${PUEDE.map(([id, texto]) => `<label class="casilla"><input type="checkbox" name="puede" value="${id}"${id === 'vender' ? ' checked' : ''}> ${texto}</label>`).join('')}</fieldset>`,
  'Crear llave', async f => {
    const permisos = [...$('#dialogo form').querySelectorAll('[name=puede]:checked')].map(c => c.value);
    const r = await pedirServidor('llaves', { nombre: f.nombre.value, bodega: f.bodega.value, permisos }).catch(() => SIN_RED);
    if (r.error) return r.error;
    llaves = null;
    setTimeout(() => mostrarLlave(r.llave, r.ficha));
    return null;
  }, 'cx-nueva-d'));
  al('[data-borrar-llave]', 'click', async ev => {
    const b = ev.currentTarget;
    if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = 'Toca otra vez: dejará de funcionar'; return; }
    const r = await pedirServidor('llaves-borrar', { id: b.dataset.borrarLlave }).catch(() => SIN_RED);
    avisar(r.error || 'Conexión borrada');
    llaves = null;
    S.pintar();
  });
}
