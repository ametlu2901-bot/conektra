// Equipo, lo del POS de bodega: la gente con PIN, sus roles y las tablets. Las áreas y la asignación van en Bodegas.
import * as L from './logica.js?v=116';
import * as G from './empleados.js?v=116';
import { S, $, $$, al, esc, yo, dialogo, avisar, repintar, hacer, copiar } from './ui.js?v=116';

const mias = () => L.bodegasDe(S.E, yo());
const pos = () => G.completarPos(S.E);
const nombreRol = id => pos().rolesPos.find(r => r.id === id)?.nombre ?? '—';
const lugares = bodegas => bodegas ? bodegas.join(', ') : 'Todas';
const hecho = async (nombre, datos, bien) => { const { error } = await hacer(nombre, datos); if (error) avisar(error); else if (bien) avisar(bien); repintar(); };
export const direccionPos = () => new URL('pos/' + (S.servidor ? '' : '?demo'), location.href.split('#')[0].split('?')[0]).href;

const enlacePos = () => `<a class="btn-linea" href="${esc(direccionPos())}" target="_blank" rel="noopener">Abrir el POS</a>`;

function gente() {
  const E = pos(), bodegas = mias();
  const bodega = bodegas.includes(S.ver.eqBodega) ? S.ver.eqBodega : '';
  const busca = L.sinTildes(S.ver.eqBusca ?? '');
  const vistas = E.empleados.filter(e => (!e.bodegas || e.bodegas.some(b => bodegas.includes(b))) && (!bodega || G.entraEn(e, bodega) || (e.activo === false && e.bodegas?.includes(bodega))) && L.sinTildes(`${e.nombre} ${e.puesto}`).includes(busca));
  return `<div class="filtros eq-filtros"><input type="search" id="eq-busca" value="${esc(S.ver.eqBusca ?? '')}" placeholder="Buscar persona" aria-label="Buscar persona">
      <select id="eq-bodega" aria-label="Bodega"><option value="">Todas las bodegas</option>${bodegas.map(b => `<option${b === bodega ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></div>
    <div class="ancho"><table class="gente"><thead><tr><th>Persona</th><th>Rol en el POS</th><th>Bodegas</th><th>Estado</th><th></th></tr></thead><tbody>
      ${vistas.map(e => `<tr class="${e.activo === false ? 'apagada' : ''}"><td><b>${esc(e.nombre)}</b><span class="bajo-nombre">${esc(e.puesto)}</span></td><td>${esc(nombreRol(e.rol))}</td><td>${esc(lugares(e.bodegas))}</td><td>${e.activo === false ? 'Desactivada' : 'Puede entrar'}</td>
        <td class="n">${G.manejaEmpleado(E, yo(), e) ? `<button type="button" class="enlace" data-empleado="${esc(e.id)}">Cambiar</button>` : ''}</td></tr>`).join('') || `<tr><td colspan="5" class="gris">${E.empleados.length ? 'Nadie con esos filtros.' : 'Todavía no hay nadie. Agrega a la gente de bodega con su PIN.'}</td></tr>`}
    </tbody></table></div>
    <p class="gris">El PIN no se puede ver: si alguien lo olvida, toca «Cambiar» y ponle uno nuevo.</p>`;
}

function roles() {
  const E = pos(), manda = !yo().bodegas;
  return `<div class="ancho"><table class="rangos roles-pos"><thead><tr><th>En el POS puede</th>${E.rolesPos.map(r => `<th>${esc(r.nombre)}</th>`).join('')}</tr></thead><tbody>
    ${G.PERMISOS_POS.map(([id, texto]) => `<tr><td>${texto}</td>${E.rolesPos.map(r => `<td><input type="checkbox" data-rol-pos="${r.id}" data-permiso-pos="${id}" aria-label="${esc(r.nombre)}: ${texto}"${r.permisos.includes(id) ? ' checked' : ''}${manda ? '' : ' disabled'}></td>`).join('')}</tr>`).join('')}
  </tbody></table></div>
  <p class="gris">Si alguien no tiene un permiso, el POS pide ahí mismo el PIN de una persona que sí lo tenga, y sigue.${manda ? '' : ' Esta tabla la cambia quien ve todas las bodegas.'}</p>`;
}

function tablets() {
  const E = pos(), suyas = E.tablets.filter(t => t.activa && mias().includes(t.bodega));
  return `<div class="ancho"><table class="gente"><thead><tr><th>Tablet</th><th>Bodega</th><th>Última conexión</th><th></th></tr></thead><tbody>
    ${suyas.map(t => `<tr><td><b>${esc(t.nombre)}</b><span class="bajo-nombre">La conectó ${esc(t.vinculo)} · ${esc(L.fechaLegible(t.fecha, new Date().toLocaleDateString('en-CA')))}</span></td><td>${esc(t.bodega)}</td><td>${t.ultima ? `${esc(L.fechaLegible(t.ultima.slice(0, 10), new Date().toLocaleDateString('en-CA')))} ${esc(t.ultima.slice(11))}` : '—'}</td>
      <td class="n"><button type="button" class="enlace peligro" data-desconectar="${esc(t.id)}">Desconectar</button></td></tr>`).join('') || '<tr><td colspan="4" class="gris">Ninguna tablet conectada.</td></tr>'}
  </tbody></table></div>
  <div class="conectar-tablet"><h2>Conectar una tablet</h2>
    <p>Abre esta dirección en la tablet, entra con tu cuenta y escoge la bodega. Después cada quien usa su PIN.</p>
    <label class="campo">Dirección del POS<input id="url-pos" value="${esc(direccionPos())}" readonly></label>
    <p class="p-botones"><button type="button" class="btn-linea" id="copiar-pos">Copiar</button>${enlacePos()}</p></div>`;
}

export function vistaEquipoPos(cual) {
  const [titulo, frase, boton] = { gente: ['Equipo', 'La gente de bodega entra al POS con su nombre y un PIN.', '<button type="button" class="btn" id="nuevo-empleado">Nueva persona</button>'],
    roles: ['Equipo', 'Qué puede hacer cada quien en el POS.', ''], tablets: ['Equipo', 'Las tablets que están conectadas a tus bodegas.', ''] }[cual];
  return { titulo, frase, boton: boton + enlacePos(), cuerpo: { gente, roles, tablets }[cual]() };
}

function editar(id) {
  const E = pos(), e = E.empleados.find(x => x.id === id), bodegas = mias();
  const d = dialogo(`<h2>${e ? esc(e.nombre) : 'Nueva persona de bodega'}</h2>
    <label class="campo">Nombre<input name="nombre" maxlength="60" autocomplete="off" value="${esc(e?.nombre)}"></label>
    <div class="dos-campos"><label class="campo">Puesto<input name="puesto" maxlength="40" autocomplete="off" placeholder="Bodeguero, chofer…" value="${esc(e?.puesto)}"></label>
      <label class="campo">Rol en el POS<select name="rol">${E.rolesPos.map(r => `<option value="${r.id}"${r.id === (e?.rol ?? E.rolesPos[0].id) ? ' selected' : ''}>${esc(r.nombre)}</option>`).join('')}</select></label></div>
    <fieldset><legend>Bodegas</legend>${yo().bodegas ? '' : `<label class="casilla"><input type="checkbox" name="todas"${e && e.bodegas === null ? ' checked' : ''}> Todas, también las nuevas</label>`}
      ${bodegas.map(b => `<label class="casilla"><input type="checkbox" name="bodega" value="${esc(b)}"${e?.bodegas?.includes(b) || (!e && bodegas.length === 1) ? ' checked' : ''}> ${esc(b)}</label>`).join('')}</fieldset>
    <label class="campo">PIN de ${G.LARGO_PIN} números<input name="pin" inputmode="numeric" autocomplete="off" maxlength="${G.LARGO_PIN}" placeholder="${e ? 'Déjalo vacío para no cambiarlo' : ''}"></label>
    ${e ? `<p><button type="button" class="enlace${e.activo === false ? '' : ' peligro'}" data-activar>${e.activo === false ? 'Activar otra vez' : 'Desactivar: ya no puede entrar'}</button></p>` : ''}`,
  'Guardar', async f => {
    const todas = f.todas?.checked;
    return (await hacer('guardarEmpleado', { id: e?.id, nombre: f.nombre.value, puesto: f.puesto.value, rol: f.rol.value, pin: f.pin.value.trim(),
      bodegas: todas ? null : $$('#dialogo [name=bodega]:checked').map(c => c.value) })).error;
  });
  al('[data-activar]', 'click', () => { d.close(); hecho('activarEmpleado', { id: e.id, activo: e.activo === false }); }, d);
}

export function conectarEquipoPos() {
  al('#nuevo-empleado', 'click', () => editar(null));
  al('[data-empleado]', 'click', ev => editar(ev.currentTarget.dataset.empleado));
  al('#eq-bodega', 'change', ev => { S.ver.eqBodega = ev.target.value; S.pintar(); });
  al('#eq-busca', 'input', ev => { S.ver.eqBusca = ev.target.value; const donde = ev.target.selectionStart; S.pintar(); const c = $('#eq-busca'); c.focus(); c.setSelectionRange(donde, donde); });
  al('[data-rol-pos]', 'change', ev => hecho('permisoPos', { rol: ev.target.dataset.rolPos, permiso: ev.target.dataset.permisoPos, activo: ev.target.checked }));
  al('[data-desconectar]', 'click', ev => {
    const b = ev.currentTarget;
    if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = 'Toca otra vez para desconectar'; return; }
    hecho('desconectarTablet', { id: b.dataset.desconectar }, 'Tablet desconectada.');
  });
  al('#copiar-pos', 'click', async () => avisar(await copiar(direccionPos()) ? 'Copiado' : 'Selecciónalo y cópialo.'));
}
