// Historial: quién hizo qué (ventas, movimientos y pedidos) y anular ventas.
import * as L from './logica.js?v=118';
import { abonosDe } from './cobros.js?v=118';
import { PERIODOS, opcion } from './tablero.js?v=118';
import { S, al, $, esc, dinero, hoy, puede, yo, mia, producto, dialogo, avisar, hacer } from './ui.js?v=118';

const TIPOS = [['', 'Todo'], ['venta', 'Ventas'], ['movimiento', 'Movimientos de mercancía'], ['pedido', 'Pedidos'], ['cobro', 'Cobros'], ['banco', 'Dinero'], ['cotizacion', 'Cotizaciones'], ['incidente', 'Incidentes'], ['config', 'Equipo y configuración'], ['anulado', 'Cancelado o anulado']];
const NOMBRES = { venta: 'Venta', movimiento: 'Mercancía', pedido: 'Pedido', cobro: 'Cobro', banco: 'Dinero', cotizacion: 'Cotización', incidente: 'Incidente', config: 'Cambio', anulado: 'Anulado' };
const verPrecio = () => puede('plata') || puede('vender');
const sinNombre = x => { const t = x.texto.replace(new RegExp(`^${x.quien}:? `), ''); return t.charAt(0).toUpperCase() + t.slice(1); };

export function anularConMotivo(ventaId, despues) {
  const v = S.E.ventas.find(v => v.id === ventaId);
  const entro = (S.E.cuentas ?? []).filter(c => c.ventaId === ventaId).reduce((s, c) => s + abonosDe(c).reduce((t, a) => t + a.monto, 0), 0);
  dialogo(`<h2>Anular la venta</h2><p>${v.cantidad} de ${esc(producto(v.productoId).nombre)} en ${esc(v.bodega)}, vendido por ${esc(v.quien)} el ${esc(v.fecha)}. ${v.sinStock ? 'Vino de una importación, así que la existencia no cambia.' : 'La mercancía vuelve a la bodega.'} Queda anotado quién la anuló.</p>
    ${entro ? `<p class="ent-nota">Ya te pagó ${dinero(entro)} y sigue en tu cuenta. Si se lo devuelves, anótalo en Bancos como «Devolución a cliente».</p>` : ''}
    <label class="campo">Motivo (opcional)<input name="motivo" maxlength="80" autocomplete="off"></label>`, 'Anular venta', async f => {
    const { error } = await hacer('anularVenta', { ventaId, motivo: f.motivo.value });
    if (!error) avisar(v.sinStock ? 'Venta anulada' : 'Venta anulada. La mercancía volvió a la bodega.');
    if (!error && despues) setTimeout(despues);
    return error;
  });
}

function filtrados() {
  const V = mia(), bodega = V.bodegas.includes(S.ver.tBodega) ? S.ver.tBodega : '';
  const clave = S.ver.periodo ?? '30', per = L.periodo(hoy(), clave);
  const todo = L.registro(V, per.desde, per.hasta, { bodega }), busca = (S.ver.rBusca ?? '').toLowerCase();
  const lista = todo.filter(x => (!S.ver.rQuien || x.quien === S.ver.rQuien) && (!S.ver.rTipo || x.tipo === S.ver.rTipo) && (!busca || x.texto.toLowerCase().includes(busca)));
  return { V, bodega, clave, todo, lista };
}

export function vistaHistorial() {
  const { V, bodega, clave, todo, lista } = filtrados();
  const gente = [...new Set(todo.map(x => x.quien).filter(Boolean))].sort();
  return `<div class="pantalla">
    <div class="saludo"><div><h1>Historial</h1><p class="frase">Todo lo que pasó y quién lo hizo.</p></div><div class="filtros">
      <input id="r-busca" type="search" value="${esc(S.ver.rBusca ?? '')}" placeholder="Producto o pedido…" aria-label="Buscar">
      <select id="r-quien" aria-label="Persona">${opcion('', 'Todas las personas', S.ver.rQuien)}${gente.map(g => opcion(g, g, S.ver.rQuien)).join('')}</select>
      <select id="r-tipo" aria-label="Qué">${TIPOS.map(([v, t]) => opcion(v, t, S.ver.rTipo)).join('')}</select>
      <select id="t-periodo" aria-label="Período">${PERIODOS.map(([v, t]) => opcion(v, t, clave)).join('')}</select>
      <select id="t-bodega" aria-label="Bodega">${opcion('', yo().bodegas ? 'Mis bodegas' : 'Todas las bodegas', bodega)}${V.bodegas.map(b => opcion(b, b, bodega)).join('')}</select>
      ${puede('importar') ? '<button type="button" class="btn-linea" data-importar="ventas">Importar ventas</button>' : ''}</div></div>
    <p class="gris">${lista.length.toLocaleString('en-US')} ${L.plural(lista.length, 'registro')}${lista.length > 200 ? ' · se muestran los 200 más recientes' : ''}</p>
    <div class="ancho lleno"><table class="historial"><thead><tr><th>Cuándo</th><th>Quién</th><th class="extra">Qué</th><th>Qué pasó</th>${verPrecio() ? '<th class="n">Monto</th>' : ''}<th></th></tr></thead><tbody>
      ${lista.slice(0, 200).map(x => `<tr><td class="cuando">${esc(L.fechaLegible(x.fecha, hoy()))} <span>${esc(x.hora)}</span></td><td class="quien">${esc(x.quien)}</td><td class="extra"><span class="tipo t-${x.tipo}">${NOMBRES[x.tipo]}</span></td><td class="pasa${x.anulada ? ' tachado' : ''}">${esc(sinNombre(x))}</td>${verPrecio() ? `<td class="n r-monto${x.anulada ? ' tachado' : ''}">${x.monto ? dinero(x.monto) : ''}</td>` : ''}<td class="n que-hacer">${x.anulada ? `<span class="malo">Anuló ${esc(x.anulada.quien)}</span>` : x.ventaId && puede('ajustar') ? `<button type="button" class="enlace" data-anular="${x.ventaId}">Anular</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="gris">Nada en este período.</td></tr>'}
    </tbody></table></div></div>`;
}

export function conectarHistorial() {
  al('#r-busca', 'input', ev => { S.ver.rBusca = ev.target.value; const pos = ev.target.selectionStart; S.pintar(); const c = $('#r-busca'); c.focus(); c.setSelectionRange(pos, pos); });
  al('#r-quien', 'change', ev => { S.ver.rQuien = ev.target.value; S.pintar(); });
  al('#r-tipo', 'change', ev => { S.ver.rTipo = ev.target.value; S.pintar(); });
  al('#t-periodo', 'change', ev => { S.ver.periodo = ev.target.value; S.pintar(); });
  al('#t-bodega', 'change', ev => { S.ver.tBodega = ev.target.value; S.pintar(); });
  al('[data-anular]', 'click', ev => anularConMotivo(ev.currentTarget.dataset.anular));
}
