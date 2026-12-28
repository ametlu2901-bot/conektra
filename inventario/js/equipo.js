// Equipo: personas, invitaciones, solicitudes y lo que puede hacer cada rango.
import * as L from './logica.js?v=101';
import { pedirServidor, enLaWeb } from './nube.js?v=101';
import { S, $, al, esc, yo, dialogo, avisar, repintar, hacer, copiar } from './ui.js?v=101';

const nombreRango = id => S.E.rangos.find(r => r.id === id)?.nombre ?? '';
const lugares = bodegas => bodegas ? bodegas.join(', ') : 'Todas';
const dueno = () => L.rangoDe(S.E, yo()).dueno === true;

/** Campos de rango y bodegas, solo con lo que quien está mirando puede dar. */
function camposAcceso(rangoActual, bodegasActuales) {
  const rangos = S.E.rangos.filter(r => L.puedeAsignar(S.E, yo(), r));
  const bodegas = L.bodegasDe(S.E, yo());
  // Al invitar sale elegido el rango con menos permisos, nunca «Dueño».
  rangoActual ||= rangos.filter(r => !r.dueno).sort((a, b) => a.permisos.length - b.permisos.length)[0]?.id;
  return `<label class="campo">Rango<select name="rango">${rangos.map(r => `<option value="${r.id}"${r.id === rangoActual ? ' selected' : ''}>${esc(r.nombre)}</option>`).join('')}</select></label>
    <fieldset><legend>Bodegas</legend>
      ${yo().bodegas ? '' : `<label class="casilla"><input type="checkbox" name="todas"${bodegasActuales === null ? ' checked' : ''}> Todas, también las nuevas</label>`}
      ${bodegas.map(b => `<label class="casilla"><input type="checkbox" name="bodega" value="${esc(b)}"${bodegasActuales?.includes(b) ? ' checked' : ''}> ${esc(b)}</label>`).join('')}
    </fieldset>`;
}
function leerAcceso(form) {
  const todas = form.querySelector('[name=todas]')?.checked;
  return [form.querySelector('[name=rango]').value, todas ? null : [...form.querySelectorAll('[name=bodega]:checked')].map(c => c.value)];
}
const formulario = () => $('#dialogo form');

/** Todavía no salen correos: el enlace se copia y se manda por WhatsApp. */
function mostrarEnlace(token, correo, nombre = '') {
  const url = `${location.origin}${location.pathname}#enlace=${token}`;
  const d = dialogo(`<h2>Enlace para ${esc(nombre || correo)}</h2><p>Mándaselo por WhatsApp. Sirve una sola vez y vence en 7 días.</p>
    <label class="campo">Enlace<input id="enlace-url" value="${esc(url)}" readonly></label>
    <p class="p-botones"><button type="button" class="btn-linea" data-copiar-enlace>Copiar</button><a class="btn-linea" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Entra a Enlaza Inventario: ' + url)}">WhatsApp</a></p>`, null);
  al('[data-copiar-enlace]', 'click', async () => avisar(await copiar(url) ? 'Copiado' : 'Selecciónalo y cópialo.'), d);
}
async function pedirEnlace(correo, nombre) {
  const r = await pedirServidor('enlace-nuevo', { correo }).catch(() => ({ error: 'No hay conexión con el servidor.' }));
  if (r.error) return avisar(r.error);
  mostrarEnlace(r.enlace, correo, nombre);
}

export function vistaEquipo() {
  const E = S.E, manda = dueno(), primero = E.rangos.find(r => L.puedeAsignar(E, yo(), r));
  return `<div class="saludo"><div><h1>Equipo</h1><p class="frase">Quién entra y qué puede hacer cada quien.</p></div>${primero ? '<div class="filtros"><button type="button" class="btn-linea" data-importar="equipo">Importar lista</button><button type="button" class="btn" id="invitar">Invitar persona</button></div>' : ''}</div>
    <p class="gris">${S.servidor ? 'Se entra solo con tu invitación: cada quien crea su contraseña con el enlace.' : E.dominio ? `Quien tenga un correo <b>@${esc(E.dominio)}</b> puede pedir entrar y alguien del equipo lo aprueba.` : 'Sin dominio de empresa: solo se entra con invitación.'}
      ${manda && !S.servidor ? '<button type="button" class="enlace" id="dominio">Cambiar dominio</button>' : ''}
      ${E.dominio && !S.servidor ? '<button type="button" class="enlace" id="simular-solicitud">Simular una solicitud</button>' : ''}</p>
    ${E.solicitudes.map(s => `<div class="solicitud"><span><b>${esc(s.nombre)}</b> pide entrar · ${esc(s.correo)}</span><span><button type="button" class="btn" data-aprobar="${esc(s.correo)}">Aprobar</button> <button type="button" class="btn-linea" data-rechazar="${esc(s.correo)}">No</button></span></div>`).join('')}
    <div class="equipo-dos"><section>
    <div class="ancho"><table class="gente"><thead><tr><th>Persona</th><th class="extra">Correo</th><th>Rango</th><th>Bodegas</th><th></th></tr></thead><tbody>
      ${E.personas.map(p => `<tr><td><b>${esc(p.nombre)}</b>${p.correo === yo().correo ? ' <span class="gris">(tú)</span>' : ''}<span class="bajo-nombre">${esc(p.correo)}</span></td><td class="extra">${esc(p.correo)}</td><td>${esc(nombreRango(p.rango))}</td><td>${esc(lugares(p.bodegas))}</td><td class="n">${L.puedeEditar(E, yo(), p) ? `<button type="button" class="enlace" data-editar="${esc(p.correo)}">Cambiar</button>` : ''}</td></tr>`).join('')}
      ${E.invitaciones.map(i => `<tr><td class="ojo">Invitación pendiente<span class="solo-movil">${esc(i.correo)}</span></td><td class="extra">${esc(i.correo)}</td><td>${esc(nombreRango(i.rango))}</td><td>${esc(lugares(i.bodegas))}</td><td class="n"><button type="button" class="enlace" data-${S.servidor ? 'enlace' : 'aceptar'}="${esc(i.correo)}">${S.servidor ? 'Ver enlace' : 'Simular que acepta'}</button> <button type="button" class="enlace" data-cancelar="${esc(i.correo)}">Cancelar</button></td></tr>`).join('')}
    </tbody></table></div></section><section>
    <div class="saludo rangos-cab"><h2>Qué puede cada rango</h2>${manda ? '<button type="button" class="enlace" id="nuevo-rango">+ Nuevo rango</button>' : '<small>Solo el dueño lo cambia.</small>'}</div>
    <div class="ancho"><table class="rangos"><thead><tr><th>Puede</th>${E.rangos.map(r => `<th>${esc(r.nombre)}${manda && !r.dueno ? ` <button type="button" class="enlace" data-borrar-rango="${r.id}" title="Borrar rango" aria-label="Borrar el rango ${esc(r.nombre)}">×</button>` : ''}</th>`).join('')}</tr></thead><tbody>
      ${L.PERMISOS.map(([id, texto]) => `<tr><td>${texto}</td>${E.rangos.map(r => `<td><input type="checkbox" data-rango="${r.id}" data-permiso="${id}" aria-label="${esc(r.nombre)}: ${texto}"${r.dueno || r.permisos.includes(id) ? ' checked' : ''}${manda && !r.dueno ? '' : ' disabled'}></td>`).join('')}</tr>`).join('')}
      <tr><td>Envía sin aprobación hasta ($)</td>${E.rangos.map(r => `<td>${r.dueno ? 'Sin límite' : !r.permisos.includes('enviar') ? '—' : `<input class="tope" data-tope="${r.id}" inputmode="decimal" value="${r.tope ?? ''}" placeholder="Sin límite" aria-label="Tope de ${esc(r.nombre)}"${manda ? '' : ' disabled'}>`}</td>`).join('')}</tr>
    </tbody></table></div>
    <p class="gris">Importar inventario y ventas solo funciona para quien tiene todas las bodegas.</p></section></div>`;
}

export function conectarEquipo() {
  const E = S.E;
  const hecho = async (nombre, datos, bien) => { const { error } = await hacer(nombre, datos); if (error) avisar(error); else if (bien) avisar(bien); repintar(); };
  const acceso = () => { const [rango, bodegas] = leerAcceso(formulario()); return { rango, bodegas }; };
  al('#invitar', 'click', () => dialogo(`<h2>Invitar persona</h2><label class="campo">Correo<input name="correo" type="email" autocomplete="off" placeholder="persona@${esc(E.dominio || 'empresa.com')}"></label>${camposAcceso('', [])}`, 'Invitar', async f => {
    const correo = f.correo.value.trim().toLowerCase(), r = await hacer('invitar', { correo, ...acceso() });
    if (r.error) return r.error;
    if (r.enlace) setTimeout(() => mostrarEnlace(r.enlace, correo));
    else avisar('Invitación creada (en la demostración no sale ningún correo).');
    return null;
  }));
  al('[data-editar]', 'click', ev => {
    const p = E.personas.find(p => p.correo === ev.currentTarget.dataset.editar);
    const d = dialogo(`<h2>${esc(p.nombre)}</h2><p class="gris">${esc(p.correo)}</p>${camposAcceso(p.rango, p.bodegas)}<p><button type="button" class="enlace peligro" data-quitar>Quitar del equipo</button></p>
      ${S.servidor && !enLaWeb && L.puedeEditar(E, yo(), p) ? '<p><button type="button" class="enlace" data-clave>Darle un enlace para cambiar su contraseña</button></p>' : ''}`, 'Guardar', async () => (await hacer('editarPersona', { correo: p.correo, ...acceso() })).error);
    al('[data-clave]', 'click', () => pedirEnlace(p.correo, p.nombre), d);
    al('[data-quitar]', 'click', ev => {
      if (ev.currentTarget.dataset.seguro !== '1') { ev.currentTarget.dataset.seguro = '1'; ev.currentTarget.textContent = 'Toca otra vez para quitar a ' + p.nombre; return; }
      d.close(); hecho('quitarPersona', { correo: p.correo }, 'Ya no está en el equipo.');
    }, d);
  });
  al('[data-aprobar]', 'click', ev => {
    const s = E.solicitudes.find(s => s.correo === ev.currentTarget.dataset.aprobar);
    dialogo(`<h2>Dejar entrar a ${esc(s.nombre)}</h2><p class="gris">${esc(s.correo)}</p>${camposAcceso('', [])}`, 'Aprobar', async () => (await hacer('aprobarSolicitud', { correo: s.correo, ...acceso() })).error);
  });
  al('[data-rechazar]', 'click', ev => hecho('rechazarSolicitud', { correo: ev.currentTarget.dataset.rechazar }));
  al('[data-aceptar]', 'click', ev => hecho('aceptarInvitacion', { correo: ev.currentTarget.dataset.aceptar }, 'Ya está en el equipo.'));
  al('[data-enlace]', 'click', ev => pedirEnlace(ev.currentTarget.dataset.enlace));
  al('[data-cancelar]', 'click', ev => hecho('cancelarInvitacion', { correo: ev.currentTarget.dataset.cancelar }));
  al('#dominio', 'click', () => dialogo(`<h2>Correo de la empresa</h2><label class="campo">Dominio<input name="dominio" value="${esc(E.dominio)}" placeholder="tuempresa.com" autocomplete="off"></label><p class="gris">Déjalo vacío para que solo se entre con invitación.</p>`, 'Guardar', async f => (await hacer('cambiarDominio', { dominio: f.dominio.value })).error));
  al('#simular-solicitud', 'click', () => dialogo(`<h2>Alguien pide entrar</h2><p class="gris">Prueba con un correo de la empresa y con uno de Gmail.</p><label class="campo">Nombre<input name="nombre" autocomplete="off"></label><label class="campo">Correo<input name="correo" type="email" autocomplete="off"></label>`, 'Pedir entrar', async f => (await hacer('pedirEntrar', { nombre: f.nombre.value, correo: f.correo.value })).error));
  al('#nuevo-rango', 'click', () => dialogo('<h2>Nuevo rango</h2><label class="campo">Nombre<input name="nombre" maxlength="30" autocomplete="off" placeholder="Compras, Contabilidad, Chofer…"></label>', 'Crear', async f => (await hacer('crearRango', { nombre: f.nombre.value })).error));
  al('[data-borrar-rango]', 'click', ev => hecho('borrarRango', { rango: ev.currentTarget.dataset.borrarRango }));
  al('[data-permiso]', 'change', ev => hecho('cambiarPermiso', { rango: ev.target.dataset.rango, permiso: ev.target.dataset.permiso, activo: ev.target.checked }));
  al('[data-tope]', 'change', ev => hecho('cambiarTope', { rango: ev.target.dataset.tope, valor: ev.target.value }));
}
