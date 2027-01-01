// Incidentes: el reporte con fotos (sale del teléfono) y la lista donde el encargado los atiende.
import * as L from './logica.js?v=120';
import { reducir, CAMARA } from './camara.js?v=120';
import { S, $, $$, al, esc, hoy, puede, yo, mia, producto, dialogo, avisar, repintar, guardarFoto, leerFoto, campoProducto, conectarProducto, hacer } from './ui.js?v=120';

export const ESTADOS = { nuevo: ['Nuevo', 'r'], revisando: ['En revisión', 'a'], resuelto: ['Resuelto', ''], anulado: ['Anulado', ''] };
const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
export const estado = i => `<span class="est ${ESTADOS[i.estado][1]}">${i.motivo === 'falsa' ? 'Falsa alarma' : ESTADOS[i.estado][0]}</span>`;
const fecha = x => `${L.fechaLegible(x.fecha, hoy())}${x.hora ? ' · ' + x.hora : ''}`;

const GALERIA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a1 1 0 011 1v14a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1zM8.500 11a1.500 1.500 0 100-3 1.500 1.500 0 000 3zM4 18l5-5 4 4 3-3 5 5"/></svg>';
/** Tomar o elegir hasta 4 fotos dentro de un formulario. */
export const CAMPO_FOTOS = `<div class="fotos-pide"><label class="btn-linea" title="Tomar foto" aria-label="Tomar foto">${CAMARA}<input type="file" accept="image/*" capture="environment" data-foto-nueva hidden></label>
  <label class="btn-linea" title="Elegir de la galería" aria-label="Elegir de la galería">${GALERIA}<input type="file" accept="image/*" multiple data-foto-nueva hidden></label></div><ul class="fotos" data-fotos></ul>`;
export function conectarFotos(d) {
  const fotos = [];
  const pintar = () => {
    $('[data-fotos]', d).innerHTML = fotos.map((src, i) => `<li><img src="${src}" alt="Foto ${i + 1}"><button type="button" data-quitar="${i}" aria-label="Quitar la foto ${i + 1}">×</button></li>`).join('');
    al('[data-quitar]', 'click', ev => { fotos.splice(Number(ev.currentTarget.dataset.quitar), 1); pintar(); }, d);
  };
  al('[data-foto-nueva]', 'change', async ev => {
    const archivos = [...ev.target.files];
    ev.target.value = '';
    for (const a of archivos) {
      if (fotos.length >= 4) { $('.error', d).textContent = 'Hasta 4 fotos.'; break; }
      try { fotos.push(await reducir(a)); $('.error', d).textContent = ''; pintar(); } catch (_) { $('.error', d).textContent = 'No pude abrir esa foto.'; }
    }
  }, d);
  return fotos;
}
/** Los nombres con los que se van a guardar; se guardan solo si lo demás salió bien. */
export const nombresDeFotos = fotos => fotos.map((_, i) => 'f' + Date.now().toString(36) + i);
export const guardarFotos = (ids, fotos) => ids.forEach((id, i) => guardarFoto(id, fotos[i]));
/** Al tocar una miniatura, se ve grande. */
export function verFotos(en) {
  al('[data-ver-foto]', 'click', ev => {
    const d = dialogo(`<img class="foto-grande" data-foto="${esc(ev.currentTarget.dataset.verFoto)}" alt="Foto">`, null, null, 'ancha');
    ponerFotos(d);
  }, en);
}
export const miniaturas = ids => ids?.length ? `<ul class="fotos">${ids.map((id, k) => `<li><button type="button" data-ver-foto="${esc(id)}" aria-label="Ver la foto ${k + 1}"><img data-foto="${esc(id)}" alt="Foto ${k + 1}"></button></li>`).join('')}</ul>` : '';

/** El formulario para reportar. Lo usan el teléfono, la ficha y la pantalla de Incidentes. */
export function reportar({ productoId = '', bodega = '', tipo = '', despues = null } = {}) {
  const V = mia();
  const d = dialogo(`<h2>Reportar un problema</h2>
    <label class="campo">¿Qué pasó?<select name="tipo">${opcion('', 'Elige…', tipo)}${L.TIPOS_INCIDENTE.map(t => opcion(t, t, tipo)).join('')}</select></label>
    <label class="campo">¿Dónde?<select name="bodega">${V.bodegas.map(b => opcion(b, b, bodega)).join('')}</select></label>
    ${campoProducto(productoId)}
    <label class="campo">¿Cuántos afectados? (si aplica)<input name="cantidad" inputmode="decimal" autocomplete="off"></label>
    <label class="campo">Describe el problema<textarea name="detalle" rows="3" maxlength="600" placeholder="Qué viste, cómo estaba, qué hiciste…"></textarea></label>
    ${CAMPO_FOTOS}
    <label class="op-linea"><input type="checkbox" name="urgente"> Es urgente</label>`, 'Enviar reporte', async f => {
    const ids = nombresDeFotos(fotos);
    const r = await hacer('reportarIncidente', { tipo: f.tipo.value, bodega: f.bodega.value, productoId: f.productoId.value || null, cantidad: f.cantidad.value, detalle: f.detalle.value,
      urgente: f.urgente.checked, fotos: ids });
    if (r.error) return r.error;
    guardarFotos(ids, fotos);
    avisar(`Reporte ${r.incidente.numero} guardado`);
    if (despues) setTimeout(despues);
    return null;
  });
  conectarProducto(d, () => {});
  const fotos = conectarFotos(d);
}

/** Las imágenes se piden aparte y se ponen cuando llegan. */
export function ponerFotos(en = document) {
  if (!en) return;   // en el conteo no hay lista: si esto falla, «Guardar conteo» y «Cancelar» quedan sin conectar
  for (const img of $$('img[data-foto]', en)) leerFoto(img.dataset.foto).then(src => { if (src) img.src = src; });
}

const mios = () => [...(mia().incidentes ?? [])].reverse();
const afectado = i => [producto(i.productoId)?.nombre, i.cantidad ? `${i.cantidad} afectados` : ''].filter(Boolean).join(' · ');

function lista() {
  const cual = S.ver.iEstado || 'abiertos', bodega = S.ver.iBodega || '';
  const entra = { abiertos: i => !L.cerrado(i), resueltos: i => i.estado === 'resuelto', anulados: i => i.estado === 'anulado', todos: () => true }[cual];
  return mios().filter(i => entra(i) && (!bodega || i.bodega === bodega))
    .sort((a, b) => (b.urgente && !L.cerrado(b)) - (a.urgente && !L.cerrado(a)));
}

function detalle(i) {
  if (!i) return '<p class="gris">Aquí se ve el reporte completo.</p>';
  const p = producto(i.productoId), manda = L.puedeResolver(S.E, yo());
  return `<header class="inc-cab"><h2>${esc(i.tipo)}</h2>${i.urgente ? '<span class="est r">Urgente</span>' : ''}${estado(i)}</header>
    <p class="gris">${esc(i.numero)} · ${esc(i.bodega)} · ${esc(i.quien)} · ${esc(fecha(i))}</p>
    ${p ? `<p><a class="enlace" href="#p/${esc(p.qr)}">${esc(p.nombre)}</a>${i.cantidad ? ` · ${i.cantidad} afectados` : ''}${i.descontado ? ' · ya salió del inventario' : ''}</p>` : ''}
    <p class="inc-texto">${esc(i.detalle || 'Sin descripción.')}</p>
    ${i.fotos.length ? `<ul class="fotos grandes">${i.fotos.map((id, k) => `<li><button type="button" data-ver-foto="${esc(id)}" aria-label="Ver la foto ${k + 1}"><img data-foto="${esc(id)}" alt="Foto ${k + 1}"></button></li>`).join('')}</ul>` : '<p class="gris">Sin fotos.</p>'}
    <ol class="inc-historia">${i.historia.map(h => `<li><time>${esc(fecha(h))}</time> <b>${esc(h.quien)}</b> ${esc(h.nota)}</li>`).join('')}</ol>
    ${manda && i.estado === 'anulado' ? '<div class="p-botones"><button type="button" class="btn-linea" data-paso="nuevo">Volver a abrir</button></div>' : ''}
    ${manda && i.estado !== 'anulado' ? `<div class="p-botones">
      ${i.estado === 'nuevo' ? '<button type="button" class="btn-linea" data-paso="revisando">Lo estoy revisando</button>' : ''}
      ${i.estado !== 'resuelto' ? '<button type="button" class="btn" data-paso="resuelto">Resolver</button>' : '<button type="button" class="btn-linea" data-paso="nuevo">Volver a abrir</button>'}
      ${L.sePuedeDescontar(i) && puede('mover') ? `<button type="button" class="btn-linea" id="inc-sacar">Sacar ${i.cantidad} del inventario</button>` : ''}
      <button type="button" class="btn-linea" id="inc-anular">Anular</button></div>` : ''}`;
}

export function vistaIncidentes() {
  const V = mia(), todos = mios(), abiertos = todos.filter(i => !L.cerrado(i)), ver = lista();
  const sel = ver.find(i => i.id === S.ver.iSel) ?? ver[0];
  const mes = hoy().slice(0, 7), cual = S.ver.iEstado || 'abiertos';
  const cifra = (t, n, nota) => `<div class="cifra-t"><span>${t}</span><b>${n}</b><small class="gris">${nota}</small></div>`;
  return `<div class="pantalla incidentes">
    <div class="saludo"><div><h1>Incidentes</h1><p class="frase">Lo que el equipo reporta desde la bodega.</p></div><div class="filtros">
      <span class="seg">${[['abiertos', 'Abiertos'], ['resueltos', 'Resueltos'], ['anulados', 'Anulados'], ['todos', 'Todos']].map(([v, t]) => `<button type="button" data-ver-estado="${v}" aria-pressed="${cual === v}">${t}</button>`).join('')}</span>
      <select id="i-bodega" aria-label="Bodega">${opcion('', yo().bodegas ? 'Mis bodegas' : 'Todas las bodegas', S.ver.iBodega)}${V.bodegas.map(b => opcion(b, b, S.ver.iBodega)).join('')}</select>
      <button type="button" class="btn" id="reportar">Reportar incidente</button></div></div>
    <div class="cifras">${cifra('Abiertos', abiertos.length, `${abiertos.filter(i => i.estado === 'nuevo').length} sin revisar`)}${cifra('Urgentes', abiertos.filter(i => i.urgente).length, 'abiertos')}
      ${cifra('Este mes', todos.filter(i => i.fecha.startsWith(mes) && i.estado !== 'anulado').length, 'reportados')}${cifra('Resueltos', todos.filter(i => i.estado === 'resuelto').length, 'en total')}</div>
    <div class="inc-dos">
      <ul class="inc-lista">${ver.map(i => `<li><button type="button" data-inc="${esc(i.id)}" aria-pressed="${i === sel}">
        ${i.fotos.length ? `<img data-foto="${esc(i.fotos[0])}" alt="">` : '<i aria-hidden="true">!</i>'}
        <span><b>${i.urgente ? 'Urgente · ' : ''}${esc(i.tipo)}</b><small>${esc(afectado(i) || i.detalle || 'Solo foto')}</small><small>${esc(i.bodega)} · ${esc(i.quien)} · ${esc(fecha(i))}</small></span>${estado(i)}</button></li>`).join('')
      || `<li class="gris">${todos.length ? 'Nada en este filtro.' : 'Todavía nadie ha reportado nada.'}</li>`}</ul>
      <section class="caja inc-detalle">${detalle(sel)}</section>
    </div></div>`;
}

export function conectarIncidentes() {
  const sel = () => lista().find(i => i.id === S.ver.iSel) ?? lista()[0];
  al('[data-ver-estado]', 'click', ev => { S.ver.iEstado = ev.currentTarget.dataset.verEstado; S.pintar(); });
  al('#i-bodega', 'change', ev => { S.ver.iBodega = ev.target.value; S.pintar(); });
  al('#reportar', 'click', () => reportar());
  al('[data-inc]', 'click', ev => { S.ver.iSel = ev.currentTarget.dataset.inc; S.pintar(); if (innerWidth <= 860) $('.inc-detalle').scrollIntoView({ behavior: 'smooth' }); });
  verFotos($('#vista'));
  al('[data-paso]', 'click', ev => {
    const i = sel(), paso = ev.currentTarget.dataset.paso;
    if (paso === 'resuelto') return dialogo(`<h2>Resolver ${esc(i.numero)}</h2><label class="campo">¿Qué se hizo?<input name="nota" maxlength="200" autocomplete="off" placeholder="Se devolvió al proveedor, se reparó…"></label>`,
      'Resolver', async f => (await hacer('cambiarIncidente', { id: i.id, estado: paso, nota: f.nota.value })).error);
    hacer('cambiarIncidente', { id: i.id, estado: paso }).then(r => { if (r.error) avisar(r.error); S.ver.iSel = i.id; repintar(); });
  });
  al('#inc-anular', 'click', () => {
    const i = sel(), vuelve = i.descontado && puede('mover');
    dialogo(`<h2>Anular ${esc(i.numero)}</h2><p class="gris">Deja de salir como pendiente. Queda guardado, con tu nombre.</p>
      <div class="elegir dos anula" role="radiogroup" aria-label="Por qué se anula"><label><input type="radio" name="motivo" value="falsa" checked><span>Falsa alarma<b>No pasó nada</b></span></label>
        <label><input type="radio" name="motivo" value="otro"><span>Anulado<b>Repetido o ya no aplica</b></span></label></div>
      <label class="campo">Nota (opcional)<input name="nota" maxlength="200" autocomplete="off" placeholder="Apareció en otro estante…"></label>
      ${vuelve ? `<label class="op-linea"><input type="checkbox" name="devolver" checked> Devolver las ${i.cantidad} al inventario de ${esc(i.bodega)}</label>` : ''}`,
      'Anular', async f => (await hacer('cambiarIncidente', { id: i.id, estado: 'anulado', motivo: f.motivo.value, nota: f.nota.value, devolver: vuelve && f.devolver.checked })).error);
  });
  al('#inc-sacar', 'click', () => {
    const i = sel();
    dialogo(`<h2>Sacar del inventario</h2><p>Salen ${i.cantidad} de ${esc(producto(i.productoId).nombre)} en ${esc(i.bodega)}, por el reporte ${esc(i.numero)}.</p>`, 'Sacar', async () => (await hacer('descontarIncidente', { id: i.id })).error);
  });
  ponerFotos($('#vista'));
}
