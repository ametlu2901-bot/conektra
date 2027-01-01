// Documentos: lo que la gente de bodega confirmó en el POS. Se busca, se filtra, se exporta y se anula.
import * as L from './logica.js?v=120';
import { TIPOS_DOC, sePuedeAnular } from './documentos.js?v=120';
import { S, $, al, esc, hoy, puede, mia, dialogo, avisar, repintar, hacer, leerFoto } from './ui.js?v=120';

const ESTADOS = [['', 'Todos'], ['revisar', 'Por revisar'], ['pendiente', 'Con faltantes'], ['anulado', 'Anulados'], ['rechazado', 'No entraron']];
const cifra = n => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 3 });
const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;

/** Lo que falta de verdad hoy: si después llegó o se cerró, ya no es un faltante. */
const pendiente = (d, abiertos) => d.tipo === 'recibir' && d.estado === 'hecho' && d.pendiente > 0 && abiertos.has(`${d.origen?.clase}:${d.origen?.id}`);
function filtrados() {
  const V = mia(), ve = S.ver;
  const abiertos = new Set(L.porRecibir(S.E, V.bodegas).flatMap(x => x.clase === 'traslado' ? [`traslado:${S.E.traslados.find(t => t.id === x.id)?.doc || x.id}`] : [`${x.clase}:${x.id}`]));
  const todos = [...(V.documentos ?? [])].reverse();
  const texto = L.sinTildes(ve.docBusca ?? '');
  const porEstado = e => d => !e || (e === 'revisar' ? !!d.revisar && d.estado === 'hecho' : e === 'pendiente' ? pendiente(d, abiertos) : d.estado === e);
  const base = todos.filter(d => (!ve.docTipo || d.tipo === ve.docTipo) && (!ve.docBodega || d.bodega === ve.docBodega || d.destino === ve.docBodega)
    && (!texto || L.sinTildes(`${d.numero} ${d.quien} ${d.destino ?? ''} ${d.con ?? ''} ${d.motivo} ${d.nota} ${d.origen?.titulo ?? ''} ${d.lineas.map(l => l.nombre).join(' ')}`).includes(texto)));
  return { V, abiertos, cuantos: Object.fromEntries(ESTADOS.map(([e]) => [e, base.filter(porEstado(e)).length])), lista: base.filter(porEstado(ve.docEstado ?? '')) };
}
const de = d => [d.origen?.titulo, d.destino && `a ${d.destino}`, d.con, d.motivo, d.area && `área ${d.area}`].filter(Boolean).join(' · ');
const queLlevo = d => d.lineas.length ? `${d.lineas.slice(0, 2).map(l => `${l.nombre} (${cifra(l.cantidad)})`).join(', ')}${d.lineas.length > 2 ? ` y ${d.lineas.length - 2} más` : ''}` : d.nota;
const marcas = (d, abiertos) => [d.estado === 'anulado' && '<span class="rojo">Anulado</span>', d.estado === 'rechazado' && '<span class="rojo">No entró</span>', d.revisar && d.estado === 'hecho' && '<span class="ojo">Por revisar</span>',
  pendiente(d, abiertos) && `<span class="ojo">Faltan ${cifra(d.pendiente)}</span>`].filter(Boolean).join(' ');

export function vistaDocumentos() {
  const { V, abiertos, cuantos, lista } = filtrados(), ve = S.ver;
  return `<div class="pantalla docs">
    <div class="saludo"><div><h1>Documentos</h1><p class="frase">Lo que se confirmó en el POS de bodega.</p></div><div class="filtros">
      <input id="doc-busca" type="search" value="${esc(ve.docBusca ?? '')}" placeholder="Número, persona o producto…" aria-label="Buscar">
      <select id="doc-tipo" aria-label="Qué">${opcion('', 'Todo', ve.docTipo ?? '')}${Object.entries(TIPOS_DOC).map(([v, [t]]) => opcion(v, t, ve.docTipo)).join('')}</select>
      <select id="doc-bodega" aria-label="Bodega">${opcion('', 'Todas las bodegas', ve.docBodega ?? '')}${V.bodegas.map(b => opcion(b, b, ve.docBodega)).join('')}</select>
      <button type="button" class="btn-linea" id="doc-exportar">Exportar</button></div></div>
    <span class="seg" role="group" aria-label="Estado">${ESTADOS.map(([v, t]) => `<button type="button" data-doc-estado="${v}" aria-pressed="${(ve.docEstado ?? '') === v}">${t} (${cuantos[v]})</button>`).join('')}</span>
    <div class="ancho lleno"><table class="historial"><thead><tr><th>Documento</th><th>Cuándo</th><th>Quién</th><th class="extra">Bodega</th><th>Qué</th><th></th></tr></thead><tbody>
      ${lista.slice(0, 200).map(d => `<tr><td><button type="button" class="enlace" data-ver-doc="${esc(d.id)}">${esc(d.numero)}</button> ${esc(TIPOS_DOC[d.tipo][0])}</td>
        <td class="cuando">${esc(L.fechaLegible(d.hora.fecha, hoy()))} <span>${esc(d.hora.hora)}</span></td><td>${esc(d.quien)}</td><td class="extra">${esc(d.bodega)}</td>
        <td class="pasa">${esc(queLlevo(d))}<span class="bajo-nombre">${esc(de(d))}</span></td><td>${marcas(d, abiertos)}</td></tr>`).join('')
      || `<tr><td colspan="6" class="gris">${(V.documentos ?? []).length ? 'Nada con ese filtro.' : 'Todavía no hay documentos. Salen solos cuando alguien confirma algo en el POS.'}</td></tr>`}
    </tbody></table></div></div>`;
}

function ver(id) {
  const { V, abiertos } = filtrados(), d = V.documentos.find(d => d.id === id);
  if (!d) return;
  const fotos = [...d.fotos, ...d.lineas.map(l => l.foto).filter(Boolean)];
  const conSistema = d.tipo === 'contar';
  const dd = dialogo(`<h2>${esc(TIPOS_DOC[d.tipo][0])} ${esc(d.numero)}</h2>
    <p class="gris">${esc([d.bodega, d.quien, `${L.fechaLegible(d.hora.fecha, hoy())} ${d.hora.hora}`, d.autorizo && d.autorizo !== d.persona ? `autorizó ${d.autorizoNombre}` : '', d.tabletNombre, de(d)].filter(Boolean).join(' · '))}</p>
    ${d.fecha !== d.hora.fecha || d.horaServidor !== d.hora.hora ? `<p class="gris">Llegó al sistema el ${esc(L.fechaLegible(d.fecha, hoy()))} a las ${esc(d.horaServidor)}.</p>` : ''}
    ${d.estado === 'anulado' ? `<p class="rojo">Anulado por ${esc(d.anulado.quien)}: ${esc(d.anulado.motivo)}</p>` : ''}
    ${d.error ? `<p class="rojo">No entró: ${esc(d.error)}</p>` : ''}${d.revisar ? `<p class="ojo">Por revisar: ${esc(d.revisar)}</p>` : ''}
    ${d.lineas.length ? `<div class="ancho"><table><thead><tr><th>Producto</th><th class="n">${conSistema ? 'Contado' : 'Cantidad'}</th><th class="n">${conSistema ? 'Sistema' : 'Antes'}</th><th class="n">${conSistema ? 'Diferencia' : 'Después'}</th></tr></thead><tbody>
      ${d.lineas.map(l => `<tr><td>${esc(l.nombre)}<span class="bajo-nombre">${esc([l.esperado > l.cantidad ? `faltaron ${cifra(l.esperado - l.cantidad)}` : '', l.mal, l.lote && `lote ${l.lote}`, l.vence && `vence ${l.vence}`, l.nota].filter(Boolean).join(' · '))}</span></td>
        <td class="n">${cifra(l.cantidad)}</td><td class="n">${l.antes === undefined ? '—' : cifra(conSistema ? l.sistema : l.antes)}</td><td class="n">${l.antes === undefined ? '—' : conSistema ? (l.diferencia > 0 ? '+' : '') + cifra(l.diferencia) : cifra(l.despues)}</td></tr>`).join('')}
    </tbody></table></div>` : ''}
    ${d.nota ? `<p>${esc(d.nota)}</p>` : ''}${fotos.length ? `<div class="doc-fotos">${fotos.map(f => `<span data-foto-doc="${esc(f)}"></span>`).join('')}</div>` : ''}
    <p>${sePuedeAnular(d) && puede('ajustar') ? '<button type="button" class="enlace peligro" data-anular-doc>Anular este documento</button>' : ''}
      ${pendiente(d, abiertos) ? ' <button type="button" class="enlace" data-cerrar-pendiente>Ya no va a llegar lo que falta</button>' : ''}</p>`, null);
  for (const hueco of dd.querySelectorAll('[data-foto-doc]')) leerFoto(hueco.dataset.fotoDoc).then(x => { if (x) hueco.innerHTML = `<img src="${esc(x)}" alt="Foto">`; });
  al('[data-anular-doc]', 'click', () => dialogo(`<h2>Anular ${esc(d.numero)}</h2><p>Se deshacen sus movimientos. El documento queda guardado como anulado.</p><label class="campo">Motivo<input name="motivo" maxlength="80" autocomplete="off"></label>`,
    'Anular', async f => (await hacer('anularDocumento', { id: d.id, motivo: f.motivo.value })).error), dd);
  al('[data-cerrar-pendiente]', 'click', async () => {
    const r = await hacer('cerrarPendiente', { clase: d.origen.clase, id: d.origen.id, bodega: d.bodega });
    if (r.error) return avisar(r.error);
    dd.close();
    avisar('Cerrado: queda lo que llegó.');
    repintar();
  }, dd);
}

function exportar() {
  const { lista } = filtrados();
  const filas = [['Documento', 'Tipo', 'Fecha', 'Hora', 'Bodega', 'Destino o cliente', 'Persona', 'Autorizó', 'Estado', 'Producto', 'Cantidad', 'Antes', 'Después', 'Lote', 'Motivo', 'Nota'],
    ...lista.flatMap(d => (d.lineas.length ? d.lineas : [{}]).map(l => [d.numero, TIPOS_DOC[d.tipo][0], d.hora.fecha, d.hora.hora, d.bodega, d.destino ?? d.con ?? '', d.quien, d.autorizoNombre, d.estado,
      l.nombre ?? '', l.cantidad ?? '', l.antes ?? '', l.despues ?? '', l.lote ?? '', d.motivo, l.nota || d.nota]))];
  const url = URL.createObjectURL(new Blob(['\ufeff' + L.aCSV(filas)], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: `documentos-${hoy()}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function conectarDocumentos() {
  al('#doc-busca', 'input', ev => { S.ver.docBusca = ev.target.value; const pos = ev.target.selectionStart; S.pintar(); const c = $('#doc-busca'); c.focus(); c.setSelectionRange(pos, pos); });
  al('#doc-tipo', 'change', ev => { S.ver.docTipo = ev.target.value; S.pintar(); });
  al('#doc-bodega', 'change', ev => { S.ver.docBodega = ev.target.value; S.pintar(); });
  al('[data-doc-estado]', 'click', ev => { S.ver.docEstado = ev.currentTarget.dataset.docEstado; S.pintar(); });
  al('[data-ver-doc]', 'click', ev => ver(ev.currentTarget.dataset.verDoc));
  al('#doc-exportar', 'click', exportar);
}
