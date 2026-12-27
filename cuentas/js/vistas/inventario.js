// Inventario periódico: productos y conteos.
import * as db from '../datos.js?v=97c99e08';
import * as C from '../contabilidad.js?v=4d2ad3a8';
import { I } from '../iconos.js?v=08f49dad';
import { leerLista } from '../inventario.js?v=6fc3b604';
import { $, $$, aviso, campo, conteoAbierto, dialogo, dinero, esc, fechaCorta, fijar, hoyMes, plural, redibujarSinPerderCursor, render } from './comun.js?v=0c99f63a';
import { botonImprimir, fechaLarga, finDeMes, impreso } from './libros.js?v=36d631f4';
import { hoy } from './movimientos.js?v=36d631f4';

function dialogoProducto(p = null) {
  dialogo(p ? `Editar: ${p.nombre}` : 'Agregar producto', `${campo('Nombre', `<input name="nombre" required maxlength="100" value="${esc(p?.nombre ?? '')}">`)}<div class="cu-dos">${campo('Unidad', `<input name="unidad" maxlength="30" value="${esc(p?.unidad ?? 'unidad')}">`)}${campo('Costo unitario', `<input name="costo" type="number" step="0.0001" min="0" value="${p?.costo ?? ''}">`)}</div>`, x => {
    const r = db.guardarProducto(x, p?.id ?? null); if (r.error) return r.error; render(); aviso(p ? 'Producto guardado' : 'Producto agregado');
  }, p ? 'Guardar' : 'Agregar');
}
// ------------------------------------------------------------------ inventario periódico
export function panelInventario() {
  if (conteoAbierto) return panelConteo(conteoAbierto);
  const P = db.productos(), D = db.detalleInventario(), Cs = [...db.conteos()].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ultimo = D[D.length - 1], R = C.resultados(db.libro(), `${hoyMes()}-01`, finDeMes(hoyMes()));
  const det = new Map(D.map(x => [x.conteo.id, x]));
  return `<div class="kpis kpis--3 cu-kpis-mini"><div class="kpi"><small>Inventario (último conteo)</small><b>${ultimo ? dinero(ultimo.final) : '—'}</b><span>${ultimo ? `al ${fechaCorta(ultimo.conteo.fecha)}` : 'Todavía no hay conteos'}</span></div>
      ${db.permisos().ver ? `<div class="kpi"><small>Costo de ventas este mes</small><b>${dinero(R.costoVentas)}</b><span>${Cs.some(c => c.estado === 'aprobado' && c.fecha.startsWith(hoyMes())) ? 'Con el conteo del mes' : 'Sin conteo: igual a las compras'}</span></div>
      <div class="kpi"><small>Margen bruto este mes</small><b>${R.totalIngresos ? `${R.margenBruto} %` : '—'}</b><span>Ventas menos costo de ventas</span></div>` : ''}</div>
    <div class="cu-fila"><section class="caja cu-caja"><h3>Conteos</h3><div class="cu-acc"><button type="button" class="btn btn--tinta" id="nuevo-conteo"${P.length ? '' : ' disabled title="Primero agrega los productos"'}>${I.mas} Nuevo conteo</button></div>
      ${Cs.length ? `<table class="cu-estado"><tbody>${Cs.map(c => { const x = det.get(c.id); return `<tr class="cu-fila-link" data-abrir-conteo="${esc(c.id)}" tabindex="0"><td><b>${fechaLarga(c.fecha)}</b> ${c.estado === 'aprobado' ? '<span class="pill pill--pagado">Aprobado</span>' : '<span class="pill pill--aviso">Borrador</span>'}</td><td class="num">${dinero(db.valorDe(c))}</td><td class="num ${x?.ajuste < 0 ? 'rojo' : 'tenue'}">${x ? `${x.ajuste >= 0 ? '+' : ''}${dinero(x.ajuste)}` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="tenue">Cuenta al cierre de cada mes. La primera vez, el inventario inicial sale de los saldos iniciales (o es cero).</p>'}</section>
    <section class="caja cu-caja"><h3>Productos que cuentas <span class="tenue">(${P.length})</span></h3>
      ${P.length ? `<table class="cu-estado cu-prods"><tbody>${P.map(p => `<tr><td>${esc(p.nombre)} <small class="tenue">${esc(p.unidad)}</small></td><td class="num">${dinero(p.costo)}</td><td class="acciones"><button type="button" class="icono-btn" data-editar-producto="${esc(p.id)}" aria-label="Editar">${I.lapiz}</button><button type="button" class="icono-btn" data-quitar-producto="${esc(p.id)}" aria-label="Ya no se cuenta">${I.basura}</button></td></tr>`).join('')}</tbody></table>` : ''}
      <div class="cu-acc-min"><button type="button" class="btn btn--suave" id="nuevo-producto">${I.mas} Producto</button><button type="button" class="btn btn--suave" id="pegar-productos">${I.copiar} Pegar una lista</button></div></section></div>`;
}
function panelConteo(cid) {
  const c = db.conteos().find(x => x.id === cid); if (!c) { fijar.conteoAbierto(null); return panelInventario(); }
  const borr = c.estado === 'borrador', total = db.valorDe(c);
  const filas = c.lineas.map(l => `<tr><td>${esc(l.nombre)} <small class="tenue">${esc(l.unidad)}</small></td>
    <td class="num">${borr ? `<input class="cu-pl-in" type="number" step="0.01" min="0" value="${l.cantidad || ''}" placeholder="0" data-cnt="${esc(l.producto_id)}" data-k="cantidad" aria-label="Cantidad de ${esc(l.nombre)}">` : l.cantidad}</td>
    <td class="num">${borr ? `<input class="cu-pl-in" type="number" step="0.0001" min="0" value="${l.costo}" data-cnt="${esc(l.producto_id)}" data-k="costo" aria-label="Costo de ${esc(l.nombre)}">` : dinero(l.costo)}</td><td class="num"><b>${dinero((l.cantidad || 0) * (l.costo || 0))}</b></td></tr>`).join('');
  return impreso(`Conteo de inventario al ${fechaLarga(c.fecha)}`) + `<div class="cu-acc"><button type="button" class="btn btn--suave" id="volver-conteos">← Inventario</button><b>Conteo al ${fechaLarga(c.fecha)}</b>${borr ? '<span class="pill pill--aviso">Borrador</span>' : '<span class="pill pill--pagado">Aprobado</span>'}
      <span class="cu-acc-min" style="margin-left:auto">${botonImprimir}${borr ? `<button type="button" class="btn btn--tinta" data-aprobar-conteo="${esc(c.id)}">${I.check} Aprobar</button><button type="button" class="btn btn--suave" data-borrar-conteo="${esc(c.id)}">Borrar borrador</button>` : `<button type="button" class="btn btn--suave" data-anular-conteo="${esc(c.id)}">Anular</button>`}</span></div>
    <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Producto</th><th class="num">Cantidad contada</th><th class="num">Costo unitario</th><th class="num">Valor</th></tr></thead><tbody>${filas}</tbody>
      <tfoot><tr><td colspan="3">Valor del inventario</td><td class="num"><b>${dinero(total)}</b></td></tr></tfoot></table></div>
    <p class="nota">Imprime la hoja para contar en la bodega${borr ? ' y después escribe las cantidades aquí' : ''}. Al aprobar, Enlaza Cuentas ajusta el inventario y el costo de ventas, y el costo de cada producto queda para el próximo conteo.</p>`;
}

/** Los eventos de esta vista (v = el contenedor #vista, o null si no hay vista). */
export function enlazarInventario(v) {
  if (!v) return;
  $('#nuevo-producto')?.addEventListener('click', () => dialogoProducto());
  $('#pegar-productos')?.addEventListener('click', () => dialogo('Pegar una lista de productos', `<p class="tenue">Una línea por producto: nombre; unidad; costo. Puedes copiarla de Excel (columnas nombre, unidad y costo).</p>${campo('Lista', '<textarea name="lista" rows="8" placeholder="Harina de trigo; saco 50 lb; 28.50&#10;Azúcar; quintal; 31"></textarea>')}`, x => { const L = leerLista(x.lista), n = db.agregarProductos(L); if (!n) return 'No encontré productos nuevos en la lista.'; render(); const enCero = L.filter(p => !(p.costo > 0)).length, repetidos = L.length - n; aviso(`${plural(n, 'producto agregado', 'productos agregados')}${repetidos ? ` · ${repetidos} ya ${repetidos === 1 ? 'estaba' : 'estaban'}` : ''}${enCero ? ` · ${plural(enCero, 'quedó', 'quedaron')} con costo $0.00: revísalos` : ''}`, !!enCero); }, 'Agregar'));
  $('#nuevo-conteo')?.addEventListener('click', () => dialogo('Nuevo conteo', `${campo('Fecha del conteo', `<input name="fecha" type="date" required value="${finDeMes(hoyMes()) > hoy() ? hoy() : finDeMes(hoyMes())}">`)}<p class="nota">Normalmente el último día del mes. Se arma con todos tus productos y su costo actual.</p>`, x => { const r = db.nuevoConteo(x.fecha); if (r.error) return r.error; fijar.conteoAbierto(r.conteo.id); render(); aviso('Conteo listo: imprime la hoja o escribe las cantidades'); }, 'Crear'));
  $('#volver-conteos')?.addEventListener('click', () => { fijar.conteoAbierto(null); render(); });
  $$('[data-cnt]').forEach(i => i.addEventListener('change', () => { const r = db.contar(conteoAbierto, i.dataset.cnt, { [i.dataset.k]: i.value }); if (r.error) aviso(r.error, true); redibujarSinPerderCursor(); }));
  v.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.editarProducto) { const p = db.productos().find(x => x.id === d.editarProducto); return p && dialogoProducto(p); }
    if (d.quitarProducto) { db.desactivarProducto(d.quitarProducto); render(); return aviso('Ya no se cuenta ese producto'); }
    if (d.aprobarConteo) { const previa = db.aprobarConteo(d.aprobarConteo, { confirmarVacios: false, soloRevisar: true }), c = db.conteos().find(x => x.id === d.aprobarConteo);
      const sinInicial = !db.inventarioInicial() && !db.conteos().some(x => x.estado === 'aprobado' && x.fecha < c.fecha) && db.valorDe(c) > 0;
      return dialogo('Aprobar el conteo', `${sinInicial ? `<p class="dialogo__error">No cargaste inventario inicial: los ${dinero(db.valorDe(c))} que contaste bajarán el costo de ventas de ese mes. Si ya tenías mercancía al empezar, cancela y ponla en los saldos iniciales (Libros contables).</p>` : ''}${previa?.sinContar?.length ? `<p class="dialogo__error">${esc(previa.error)} Si de verdad no queda nada de eso, aprueba; si faltó contarlo, cancela y escribe la cantidad.</p>` : ''}<p>Se ajusta el inventario y el costo de ventas con este valor. Después no se cambia (se puede anular con un motivo).</p>`, () => { const r = db.aprobarConteo(d.aprobarConteo, { confirmarVacios: true }); if (r.error) return r.error; render(); aviso('Conteo aprobado: costo de ventas ajustado'); }, 'Aprobar'); }
    if (d.borrarConteo) return dialogo('Borrar el conteo', '<p>Se borra este conteo en borrador, con las cantidades que escribiste.</p>', () => { const r = db.borrarConteo(d.borrarConteo); if (r.error) return r.error; fijar.conteoAbierto(null); render(); aviso('Borrador borrado'); }, 'Borrar');
    if (d.anularConteo) return dialogo('Anular el conteo', `<p class="tenue">Se quita su ajuste de los libros y queda en el historial.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300">')}`, x => { const r = db.anularConteo(d.anularConteo, x.motivo); if (r.error) return r.error; fijar.conteoAbierto(null); render(); aviso('Conteo anulado'); }, 'Anular');
  });
}
