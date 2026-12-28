// Entregas: el gerente avisa lo que va para cada bodega y la gente de esa bodega lo recibe.
// También salen aquí los pedidos a proveedores ya enviados y los traslados: todo lo que va en camino.
import * as L from './logica.js?v=111';
import { CAMPO_FOTOS, conectarFotos, nombresDeFotos, guardarFotos, miniaturas, verFotos, ponerFotos } from './incidentes.js?v=111';
import { S, $, al, esc, hoy, puede, quien, yo, mia, producto, dialogo, avisar, guardar, campoProducto, conectarProducto, hacer } from './ui.js?v=111';

const cifra = n => Number(n || 0).toLocaleString('en-US');
const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
const fecha = f => /^\d{4}-\d\d-\d\d$/.test(f) ? L.fechaLegible(f, hoy()) : f;
export const deDonde = x => x.clase === 'pedido' ? `Pedido ${x.numero} a ${x.de}` : x.clase === 'traslado' ? `Traslado desde ${x.de}` : `${x.numero} · viene de ${x.de}`;
export const contenido = x => x.lineas.map(l => `${cifra(l.cantidad)} ${l.nombre}`).join(', ');
/** Todo lo que ayuda a reconocer lo que viene: empaque, datos del producto y dónde va. */
function datosDe(l, bodega) {
  const p = producto(l.productoId);
  if (!p) return '';
  const lugar = L.lugarDe(p, bodega), empaques = L.enEmpaques(p, l.cantidad);
  return [empaques && `${empaques} de ${cifra(L.trae(p))}`, ...Object.entries(p.campos ?? {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    p.codigo && `Código ${p.codigo}`, lugar && `Va en ${lugar}`].filter(Boolean).join(' · ');
}
const enlaceWhatsApp = x => `https://wa.me/?text=${encodeURIComponent(`Va en camino a ${x.bodega}: ${contenido(x)}. Viene de ${x.de}.${x.llega ? ` Llega ${fecha(x.llega)}.` : ''}${x.nota ? ` ${x.nota}` : ''} Recíbanlo en Enlaza Inventario.`)}`;
const botonWhatsApp = (x, texto) => `<a class="btn-linea f-wa" href="${esc(enlaceWhatsApp(x))}" target="_blank" rel="noopener noreferrer">${texto}</a>`;
const hallar = (clase, id) => L.porRecibir(S.E, S.E.bodegas).find(x => x.clase === clase && x.id === id);

/** El formulario del gerente: qué va, a qué bodega y cuándo llega. */
export function avisarEntrega() {
  const lineas = [];
  const de = [...S.E.proveedores.map(v => v.nombre), ...S.E.bodegas, 'Oficina'];
  const d = dialogo(`<h2>Avisar una entrega</h2><p class="gris">Le aparece a la gente de esa bodega para que la reciba.</p>
    <label class="campo">¿Para qué bodega?<select name="bodega">${S.E.bodegas.map(b => opcion(b, b)).join('')}</select></label>
    <p class="gris" id="ent-quienes"></p>
    <label class="campo">¿De dónde viene?<input name="de" list="ent-de" maxlength="80" autocomplete="off" placeholder="Proveedor, bodega, oficina…"></label>
    <datalist id="ent-de">${de.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <div class="ent-agregar">${campoProducto('')}<label class="campo">Cantidad<input name="cantidad" inputmode="decimal" autocomplete="off"></label>
      <label class="campo" id="ent-medida" hidden>Viene en<select name="medida"></select></label>
      <label class="campo ent-det">Tamaño, color o marca (opcional)<input name="detalle" maxlength="120" autocomplete="off"></label>
      <button type="button" class="btn-linea" id="ent-mas">Agregar</button></div>
    <ul class="ent-lineas" id="ent-lineas"></ul>
    <div class="dos-campos"><label class="campo">Llega el (opcional)<input name="llega" type="date"></label></div>
    <label class="campo">Nota para quien recibe<textarea name="nota" rows="2" maxlength="300" placeholder="Viene en el camión de la tarde, revisen las cajas…"></textarea></label>`, 'Enviar aviso', async f => {
    const suelta = f.productoId.value && f.cantidad.value.trim() ? [{ productoId: f.productoId.value, cantidad: unidades(), detalle: f.detalle.value }] : [];
    const r = await hacer('anunciarEntrega', { bodega: f.bodega.value, de: f.de.value, lineas: [...lineas, ...suelta], llega: f.llega.value, nota: f.nota.value });
    if (r.error) return r.error;
    setTimeout(() => {
      const x = hallar('entrega', r.entrega.id);
      dialogo(`<h2>Aviso ${esc(x.numero)} listo</h2><p>Ya le aparece a la gente de ${esc(x.bodega)} en su pantalla de bodega.</p><p class="p-botones">${botonWhatsApp(x, 'Avisar también por WhatsApp')}</p>`, null);
    });
    return null;
  }, 'ancha');
  const f = $('form', d).elements;
  // Si el producto viene en caja, se puede escribir en cajas.
  const unidades = () => {
    const p = producto(f.productoId.value), n = L.numero(f.cantidad.value);
    return p && f.medida.value === 'caja' && n !== null ? n * L.trae(p) : f.cantidad.value;
  };
  conectarProducto(d, p => {
    $('#ent-medida', d).hidden = !L.trae(p);
    f.medida.innerHTML = L.trae(p) ? `<option value="caja">${esc(L.plural(2, p.empaque.nombre))} de ${cifra(L.trae(p))}</option><option value="">unidades</option>` : '';
  });
  const quienes = () => {
    const gente = L.reciben(S.E, f.bodega.value).map(p => p.nombre.split(' ')[0]);
    $('#ent-quienes', d).textContent = gente.length ? `Les llega a: ${gente.join(', ')}.` : 'Nadie tiene permiso para recibir en esa bodega todavía.';
  };
  const pintar = () => {
    $('#ent-lineas', d).innerHTML = lineas.map((l, i) => `<li><span>${cifra(l.cantidad)} · ${esc(producto(l.productoId).nombre)}${L.enEmpaques(producto(l.productoId), l.cantidad) ? ` <small>(${esc(L.enEmpaques(producto(l.productoId), l.cantidad))})</small>` : ''}${l.detalle ? `<small class="ent-det-l">${esc(l.detalle)}</small>` : ''}</span><button type="button" data-quitar="${i}" aria-label="Quitar">×</button></li>`).join('');
    al('[data-quitar]', 'click', ev => { lineas.splice(Number(ev.currentTarget.dataset.quitar), 1); pintar(); }, d);
  };
  f.bodega.addEventListener('change', quienes);
  quienes();
  $('#ent-mas', d).onclick = () => {
    const p = producto(f.productoId.value), n = L.numero(unidades());
    const no = !p ? 'Elige el producto.' : !(n > 0) ? 'Escribe cuántos van.' : L.sinPedazos(p.unidad, n);
    $('.error', d).textContent = no;
    if (no) return;
    lineas.push({ productoId: p.id, cantidad: n, detalle: f.detalle.value.trim() });
    f.productoId.value = ''; f.cantidad.value = ''; f.detalle.value = ''; $('#elige-p', d).value = ''; $('#ent-medida', d).hidden = true; f.medida.innerHTML = '';
    pintar();
  };
}

const leToca = x => puede('mover') && mia().bodegas.includes(x.bodega);
function marcarVisto(x, clase, id) {
  if (!x.vistos.includes(yo().correo)) hacer('marcarVisto', { clase, id }).then(() => { guardar(); if (S.servidor) S.pintar(); });
}

/** Tocar la entrega: todo lo que se sabe de ella, sin formulario. */
export function verEntrega(clase, id) {
  const pendiente = hallar(clase, id), x = pendiente ?? L.recibidas(S.E, S.E.bodegas).find(y => y.clase === clase && y.id === id);
  if (!x) return avisar('Eso ya no está.');
  const recibe = !!pendiente && leToca(x);
  if (recibe) marcarVisto(x, clase, id);
  const datos = [`Para ${x.bodega}`, x.quien && `Lo mandó ${x.quien}`, x.fecha && fecha(x.fecha), pendiente && x.llega && `llega ${fecha(x.llega)}`,
    !pendiente && x.recibio && `${x.cancelada ? 'Canceló' : 'Recibió'} ${x.recibio}`].filter(Boolean).join(' · ');
  dialogo(`<h2>${esc(deDonde(x))}</h2><p class="gris">${esc(datos)}</p>
    ${x.nota ? `<p class="ent-nota">${esc(x.nota)}</p>` : ''}
    <p class="rotulo">${pendiente ? 'Debe llegar' : x.cancelada ? 'Iba a llegar' : 'Llegó'}</p>
    <ul class="ent-cosas">${x.lineas.map(l => `<li><b class="ent-cant">${cifra(l.cantidad)}</b><div><b>${esc(l.nombre)}</b>${l.detalle ? `<span>${esc(l.detalle)}</span>` : ''}<small>${esc(datosDe(l, x.bodega))}</small></div></li>`).join('')}</ul>
    ${pendiente && !recibe && clase === 'entrega' ? `<p class="p-botones">${botonWhatsApp(x, 'Recordar por WhatsApp')}</p>` : ''}`,
  recibe ? 'Recibir' : null, async () => { setTimeout(() => abrirEntrega(clase, id)); return null; });
}

/** Recibir: solo lo que hay que contestar. */
export function abrirEntrega(clase, id) {
  const x = hallar(clase, id);
  if (!x) return avisar('Eso ya se recibió.');
  if (!leToca(x)) return verEntrega(clase, id);
  marcarVisto(x, clase, id);
  const d = dialogo(`<h2>¿Cuántos llegaron?</h2><p class="gris">${esc(deDonde(x))}</p>
    ${x.lineas.map((l, i) => `<label class="ent-cuenta"><span><b>${esc(l.nombre)}</b><small>Deben llegar ${cifra(l.cantidad)}</small></span><input name="l${i}" inputmode="decimal" autocomplete="off" value="${l.cantidad}"></label>`).join('')}
    <fieldset class="ent-estado"><legend>¿Llegó todo bien?</legend>
      <label><input type="radio" name="estado" value="bien"><span>✓ Todo bien</span></label>
      <label class="mal"><input type="radio" name="estado" value="mal"><span>Algo está mal</span></label></fieldset>
    <label class="campo" id="ent-que" hidden>¿Qué está mal?<select name="tipo">${opcion('', 'Elige…')}${['Mercancía dañada', 'Llegó incompleto', 'Llegó equivocado', 'Producto vencido', 'Otro'].map(t => opcion(t, t)).join('')}</select></label>
    <label class="campo" id="ent-comentario" hidden><span id="ent-rot">Comentario</span><textarea name="detalle" rows="2" maxlength="500"></textarea></label>
    <button type="button" class="enlace" id="ent-escribir">+ Escribir una nota</button>
    <p class="rotulo">Fotos (opcional)</p>${CAMPO_FOTOS}`, 'Confirmar que llegó', async f => {
    const ids = nombresDeFotos(fotos);
    const r = await hacer('recibirConRevision', { clase, id, llegaron: Object.fromEntries(x.lineas.map((l, i) => [l.productoId, f['l' + i].value])),
      estado: f.estado.value, tipo: f.tipo.value, detalle: f.detalle.value, fotos: ids });
    if (r.error) return r.error;
    guardarFotos(ids, fotos);
    avisar(r.incidente ? `Recibido. Quedó el reporte ${r.incidente.numero} para el encargado.` : 'Recibido, todo bien');
    return null;
  });
  const fotos = conectarFotos(d);
  const comentario = $('#ent-comentario', d), escribir = $('#ent-escribir', d);
  let pidio = false;
  escribir.onclick = () => { pidio = true; comentario.hidden = false; escribir.hidden = true; $('textarea', comentario).focus(); };
  const faltan = () => x.lineas.some((l, i) => { const t = $(`[name=l${i}]`, d).value.trim(); return t !== '' && L.numero(t) !== null && L.numero(t) < l.cantidad; });
  const marcaMal = $('[name=estado][value=mal]', d), tipo = $('[name=tipo]', d);
  let sola = false;                             // ¿lo marcó la app al ver que faltaba?
  al('.ent-cuenta input', 'input', () => {
    if (faltan()) {
      if (!marcaMal.checked) { marcaMal.checked = true; marcaMal.dispatchEvent(new Event('change')); sola = true; }
      if (!tipo.value) tipo.value = 'Llegó incompleto';
    } else if (sola && marcaMal.checked) {
      sola = marcaMal.checked = false; tipo.value = '';
      $('#ent-que', d).hidden = true; comentario.hidden = !pidio; escribir.hidden = pidio; $('#ent-rot', d).textContent = 'Comentario';
    }
  }, d);
  al('[name=estado]', 'change', ev => {
    const mal = ev.target.value === 'mal';
    sola = false;
    if (mal && faltan() && !tipo.value) tipo.value = 'Llegó incompleto';
    $('#ent-que', d).hidden = !mal;
    comentario.hidden = !mal && !pidio;
    escribir.hidden = mal || pidio;
    $('#ent-rot', d).textContent = mal ? 'Describe el problema' : 'Comentario';
    $('.error', d).textContent = '';
  }, d);
}

const mias = lista => { const V = mia(); return lista.filter(x => V.bodegas.includes(x.bodega) || x.quien === quien()); };
const vistoPor = x => x.vistos.map(c => S.E.personas.find(p => p.correo === c)?.nombre.split(' ')[0]).filter(Boolean).join(', ');

export function vistaEntregas() {
  const V = mia(), bodega = S.ver.eBodega || '', hechas = S.ver.eEstado === 'recibidas';
  const camino = mias(L.porRecibir(S.E, S.E.bodegas)), ya = mias(L.recibidas(S.E, S.E.bodegas));
  const lista = (hechas ? ya : camino).filter(x => !bodega || x.bodega === bodega);
  const pie = x => hechas
    ? `<span class="est ${x.cancelada ? '' : x.incidenteId ? 'r' : x.faltas ? 'a' : ''}">${x.cancelada ? 'Cancelada' : x.incidenteId ? 'Con problema' : x.faltas ? 'Llegó distinto' : x.revisado ? 'Llegó bien' : 'Recibido'}</span><small>${x.cancelada ? 'por' : 'recibió'} ${esc(x.recibio || '—')}${x.recibidaEn ? ' · ' + esc(fecha(x.recibidaEn)) : ''}</small>`
    : `<span class="est ${x.vistos.length ? '' : 'a'}">${x.vistos.length ? 'Visto por ' + esc(vistoPor(x)) : 'Sin ver'}</span>
       <button type="button" class="btn-linea mini" data-entrega="${x.clase}:${esc(x.id)}">${puede('mover') && V.bodegas.includes(x.bodega) ? 'Recibir' : 'Ver'}</button>
       ${x.clase === 'entrega' && L.puedeAvisar(S.E, yo()) ? `<button type="button" class="enlace" data-cancelar-entrega="${esc(x.id)}">Cancelar</button>` : ''}`;
  return `<div class="pantalla entregas">
    <div class="saludo"><div><h1>Entregas</h1><p class="frase">Lo que va para cada bodega, quién lo mandó y quién lo recibió.</p></div><div class="filtros">
      <span class="seg"><button type="button" data-e="camino" aria-pressed="${!hechas}">En camino (${camino.length})</button><button type="button" data-e="recibidas" aria-pressed="${hechas}">Recibidas</button></span>
      <select id="e-bodega" aria-label="Bodega">${opcion('', yo().bodegas ? 'Mis bodegas' : 'Todas las bodegas', bodega)}${V.bodegas.map(b => opcion(b, b, bodega)).join('')}</select>
      ${L.puedeAvisar(S.E, yo()) ? '<button type="button" class="btn" id="avisar-entrega">Avisar una entrega</button>' : ''}</div></div>
    <ul class="ent-lista">${lista.map(x => `<li><b class="ent-para">${esc(x.bodega)}</b>
      <div><button type="button" class="ent-abrir" data-detalle="${x.clase}:${esc(x.id)}">${esc(deDonde(x))} <i aria-hidden="true">›</i></button><span>${esc(contenido(x))}</span><small>${[x.quien ? `Lo mandó ${esc(x.quien)}` : '', x.fecha ? esc(fecha(x.fecha)) : '', x.llega && !hechas ? `llega ${esc(fecha(x.llega))}` : ''].filter(Boolean).join(' · ')}</small>
        ${x.comentario ? `<q>${esc(x.comentario)}</q>` : ''}${miniaturas(x.fotos)}
        ${x.incidenteId ? `<button type="button" class="enlace" data-ir-reporte="${esc(x.incidenteId)}">Ver el reporte →</button>` : ''}</div>
      <div class="ent-pie">${pie(x)}</div></li>`).join('') || `<li class="gris">${hechas ? 'Todavía no se ha recibido nada.' : 'No hay nada en camino.'}</li>`}</ul></div>`;
}

export function conectarEntregas() {
  al('[data-e]', 'click', ev => { S.ver.eEstado = ev.currentTarget.dataset.e; S.pintar(); });
  al('#e-bodega', 'change', ev => { S.ver.eBodega = ev.target.value; S.pintar(); });
  al('#avisar-entrega', 'click', avisarEntrega);
  al('[data-ir-reporte]', 'click', ev => { Object.assign(S.ver, { iSel: ev.currentTarget.dataset.irReporte, iEstado: 'todos', iBodega: '' }); location.hash = 'incidentes'; });
  verFotos($('#vista'));
  ponerFotos($('#vista'));
  al('[data-entrega]', 'click', ev => { const [clase, id] = ev.currentTarget.dataset.entrega.split(':'); abrirEntrega(clase, id); S.pintar(); });
  al('[data-detalle]', 'click', ev => { const [clase, id] = ev.currentTarget.dataset.detalle.split(':'); verEntrega(clase, id); S.pintar(); });
  al('[data-cancelar-entrega]', 'click', ev => {
    const id = ev.currentTarget.dataset.cancelarEntrega;
    dialogo('<h2>Cancelar este aviso</h2><p>La bodega deja de verlo como pendiente.</p>', 'Cancelar el aviso', async () => (await hacer('cancelarEntrega', { id })).error);
  });
}
