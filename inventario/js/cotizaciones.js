// Pantalla de cotizaciones (pestaña de Clientes): armarlas, mandarlas y pasarlas a venta con un toque.
import * as L from './logica.js?v=113';
import * as C from './cobros.js?v=113';
import * as Q from './cotizar.js?v=113';
import { S, $, al, esc, dinero, hoy, puede, mia, producto, dialogo, avisar, repintar, campoProducto, conectarProducto, hacer } from './ui.js?v=113';
import { CHARLA } from './pedidos.js?v=113';

const PLAZOS = [8, 15, 30, 60];
const opcion = (v, t, actual) => `<option value="${esc(v)}"${String(v) === String(actual) ? ' selected' : ''}>${esc(t)}</option>`;
const ESTADOS = { abierta: ['', 'Esperando'], vencida: ['r', 'Vencida'], vendida: ['ok', 'Vendida'], apartada: ['ok', 'Por despachar'], perdida: ['', 'Sin venta'] };
const chip = q => { const [clase, texto] = ESTADOS[Q.estadoDe(q, hoy())]; return `<span class="est ${clase}">${texto}</span>`; };
const una = id => S.E.cotizaciones.find(q => q.id === id);
const nombreDe = q => C.clienteDe(S.E, q.clienteId)?.nombre ?? 'Cliente';
export const mias = () => (mia().cotizaciones ?? []);

export function listaCotizaciones(buscador, sinResultado, paraHallar) {
  const dia = hoy(), lista = Q.enOrden(mias(), dia);
  return `<section class="caja"><header><h2>Cotizaciones</h2><span>No apartan ni descuentan hasta que se venden</span>${buscador.replaceAll('# de pedido', '# de cotización').replaceAll('número de pedido', 'número de cotización')}</header>
    <ul class="pagos despachos">${lista.map(q => {
    const abierta = q.estado === 'abierta';
    return `<li data-busca="${paraHallar(C.clienteDe(S.E, q.clienteId) ?? {}, `#${q.numero}`, ...q.lineas.map(l => producto(l.productoId)?.nombre ?? ''))}"><span><button type="button" class="cli-nombre" data-cot="${esc(q.id)}">${esc(nombreDe(q))}</button> · <b>${dinero(Q.total(q))}</b> ${chip(q)}
      <small>${esc(q.numero)} · ${q.lineas.length} ${L.plural(q.lineas.length, 'producto')} · ${abierta ? `${Q.estadoDe(q, dia) === 'vencida' ? 'venció' : 'vale hasta'} el ${esc(L.fechaLegible(q.vence, dia))}` : `cerrada el ${esc(L.fechaLegible(q.cerrada?.fecha ?? q.fecha, dia))}`}${abierta ? (q.enviada ? ' · enviada' : ' · sin enviar') : ''} · ${esc(q.quien)}</small></span>
      <span class="hacer"><button type="button" class="btn-linea mini" data-cot="${esc(q.id)}">Ver</button>${abierta && puede('vender') ? `<button type="button" class="btn mini" data-vender="${esc(q.id)}">Pasar a venta</button>` : ''}</span></li>`;
  }).join('') || '<li class="nada gris">Todavía no hay cotizaciones.</li>'}</ul>${sinResultado}</section>`;
}

// ---------- armarla ----------
export function nuevaCotizacion(para = '', id = null) {
  const vieja = id ? una(id) : null, V = mia();
  const lineas = vieja ? vieja.lineas.filter(l => producto(l.productoId)).map(l => ({ ...l })) : [];
  const nombre = vieja ? nombreDe(vieja) : typeof para === 'string' ? para : '';
  const d = dialogo(`<h2>${vieja ? `Cambiar la cotización ${esc(vieja.numero)}` : 'Cotización'}</h2>
    <label class="campo">Cliente<input name="cliente" list="clientes-lista" maxlength="80" autocomplete="off" placeholder="Escribe o elige el nombre" value="${esc(nombre)}"></label>
    <datalist id="clientes-lista">${S.E.clientes.map(c => `<option value="${esc(c.nombre)}">`).join('')}</datalist>
    <label class="campo" id="q-telefono" hidden>Teléfono del cliente nuevo (para WhatsApp)<input name="telefono" inputmode="tel" autocomplete="off"></label>
    <div class="ent-agregar">${campoProducto('')}<label class="campo">Cantidad<input name="cantidad" inputmode="decimal" autocomplete="off"></label>
      <label class="campo">Precio c/u<input name="precio" inputmode="decimal" autocomplete="off"></label>
      <button type="button" class="btn-linea" id="q-mas">Agregar</button></div>
    <ul class="ent-lineas" id="q-lineas"></ul><p class="total" id="q-total" aria-live="polite"></p>
    <div class="dos-campos"><label class="campo">Saldría de<select name="bodega">${V.bodegas.map(b => opcion(b, b, vieja?.bodega ?? V.bodegas[0])).join('')}</select></label>
      <label class="campo">Vale por<select name="validez">${Q.VALIDEZ.map(n => opcion(n, `${n} días`, vieja?.validez ?? 15)).join('')}</select></label></div>
    <label class="campo">Nota para el cliente (opcional)<input name="nota" maxlength="300" autocomplete="off" placeholder="Incluye entrega, forma de pago…" value="${esc(vieja?.nota ?? '')}"></label>`,
  'Guardar cotización', async f => {
    const suelta = f.productoId.value ? [{ productoId: f.productoId.value, cantidad: f.cantidad.value, precio: f.precio.value }] : [];
    const r = await hacer('guardarCotizacion', { id, cliente: f.cliente.value, telefono: f.telefono.value, bodega: f.bodega.value, lineas: [...lineas, ...suelta], validez: f.validez.value, nota: f.nota.value });
    if (r.error) return r.error;
    S.ver.cliTab = 'cotizar';
    setTimeout(() => verCotizacion(r.id), 0);             // de una vez, para mandarla
    return null;
  }, 'ancha');
  const f = $('form', d).elements;
  const pintar = () => {
    $('#q-lineas', d).innerHTML = lineas.map((l, i) => `<li><span>${l.cantidad} ${esc(producto(l.productoId).nombre)} × ${dinero(L.numero(l.precio))} = <b>${dinero(l.cantidad * L.numero(l.precio))}</b></span><button type="button" data-quitar="${i}" aria-label="Quitar">×</button></li>`).join('');
    const suelta = f.productoId.value ? (L.numero(f.cantidad.value) ?? 0) * (L.numero(f.precio.value) ?? 0) : 0;
    const total = lineas.reduce((s, l) => s + l.cantidad * L.numero(l.precio), suelta);
    $('#q-total', d).textContent = total ? `Total ${dinero(total)}` : '';
    al('[data-quitar]', 'click', ev => { lineas.splice(Number(ev.currentTarget.dataset.quitar), 1); pintar(); }, d);
  };
  const nuevo = () => { $('#q-telefono', d).hidden = !f.cliente.value.trim() || !!C.buscarCliente(S.E, f.cliente.value); };
  conectarProducto(d, p => {
    f.precio.value = p?.precio || '';
    pintar();
    if (p) f.cantidad.focus();
  });
  f.cliente.addEventListener('input', nuevo);
  for (const c of [f.cantidad, f.precio]) c.addEventListener('input', pintar);
  $('#q-mas', d).addEventListener('click', () => {
    const p = producto(f.productoId.value), n = L.numero(f.cantidad.value), precio = L.numero(f.precio.value);
    const falta = !p ? 'Elige un producto.' : !(n > 0) ? 'Escribe cuántos.' : L.sinPedazos(p.unidad, n) || (!(precio > 0) ? 'Escribe el precio.' : '');
    $('.error', d).textContent = falta;
    if (falta) return;
    lineas.push({ productoId: p.id, cantidad: n, precio });
    f.productoId.value = ''; f.cantidad.value = ''; f.precio.value = ''; $('#elige-p', d).value = '';
    pintar();
    $('#elige-p', d).focus();
  });
  pintar(); nuevo();
  (nombre ? $('#elige-p', d) : f.cliente).focus();
}

// ---------- verla y mandarla ----------
const whatsapp = q => {
  const tel = (C.clienteDe(S.E, q.clienteId)?.telefono ?? '').replace(/\D/g, '');
  const numero = tel.length >= 7 ? (tel.length === 8 ? '507' : '') + tel : '';
  return `https://wa.me/${numero}?text=${encodeURIComponent(Q.mensajeCotizacion(S.E, q, hoy()))}`;
};
const tabla = q => `<table class="cot-tabla"><thead><tr><th>Producto</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Total</th></tr></thead>
  <tbody>${q.lineas.map(l => `<tr><td>${esc(producto(l.productoId)?.nombre ?? 'Producto borrado')}</td><td class="n">${l.cantidad}</td><td class="n">${dinero(l.precio)}</td><td class="n">${dinero(l.cantidad * l.precio)}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td colspan="3">Total</td><td class="n">${dinero(Q.total(q))}</td></tr></tfoot></table>`;

export function verCotizacion(id) {
  const q = una(id), abierta = q.estado === 'abierta' && puede('vender');
  const d = dialogo(`<h2>Cotización ${esc(q.numero)} ${chip(q)}</h2>
    <p><b>${esc(nombreDe(q))}</b> · del ${esc(L.fechaLegible(q.fecha, hoy()))}, vale hasta el ${esc(L.fechaLegible(q.vence, hoy()))} · sale de ${esc(q.bodega)}</p>
    ${tabla(q)}${q.nota ? `<p class="gris">${esc(q.nota)}</p>` : ''}
    <div class="cot-botones">${abierta ? '<button type="button" class="btn" data-q="vender">Pasar a venta</button>' : ''}
      <a class="btn-linea" data-q="wa" href="${esc(whatsapp(q))}" target="_blank" rel="noopener noreferrer">${CHARLA}WhatsApp</a>
      <button type="button" class="btn-linea" data-q="imprimir">Imprimir o PDF</button>
      ${abierta ? '<button type="button" class="btn-linea" data-q="cambiar">Cambiar</button><button type="button" class="enlace" data-q="perdida">No la quiso</button>' : ''}</div>`, null, null, 'ancha');
  al('[data-q]', 'click', ev => {
    const que = ev.currentTarget.dataset.q;
    if (que === 'vender') return pasarAVenta(id);
    if (que === 'cambiar') return nuevaCotizacion('', id);
    if (que === 'imprimir') return imprimir(q);
    if (que === 'wa') {
      hacer('marcarEnviada', { cotizacionId: id }).then(() => setTimeout(() => repintar(), 0));   // después, para que el enlace alcance a abrir
      return avisar('Se abre WhatsApp con la cotización escrita. Revísala y envíala tú.');
    }
    dialogo(`<h2>Cerrar sin venta</h2><p>La cotización ${esc(q.numero)} de ${esc(nombreDe(q))} queda como «Sin venta».</p>`, 'Cerrarla', async () => (await hacer('descartarCotizacion', { cotizacionId: id })).error);
  }, d);
}

export function pasarAVenta(id) {
  const q = una(id), deuda = C.deuda(S.E, q.clienteId, hoy());
  const d = dialogo(`<h2>Pasar a venta</h2><p><b>${esc(nombreDe(q))}</b> · cotización ${esc(q.numero)} · <b>${dinero(Q.total(q))}</b></p>
    ${Q.estadoDe(q, hoy()) === 'vencida' ? '<p class="ent-nota">Está vencida: revisa que los precios sigan sirviendo.</p>' : ''}
    <label class="campo">La mercancía<select name="entregar"><option value="si">Se la lleva ya</option><option value="">Queda apartada para despachar</option></select></label>
    <div class="dos-campos"><label class="campo">Cómo paga<select name="pago">${opcion('contado', 'Al contado', 'contado')}${opcion('credito', 'A crédito', '')}</select></label>
      <label class="campo" id="v-plazo">Días para pagar<select name="plazo">${PLAZOS.map(n => opcion(n, `${n} días`, 15)).join('')}</select></label></div>
    ${deuda.vencido ? `<p class="deuda-t" id="v-deuda" role="alert">Debe ${dinero(deuda.vencido)} vencidos. Cóbrale antes de fiarle más.</p>` : ''}`,
  'Confirmar venta', async f => {
    const r = await hacer('venderCotizacion', { cotizacionId: id, entregar: f.entregar.value === 'si', pago: f.pago.value, plazo: f.plazo.value });
    if (r.error) return r.error;
    S.ver.cliTab = 'cotizar';
    avisar(f.entregar.value ? `Vendido: pedido ${r.numero}. Ya se descontó del inventario.` : `Pedido ${r.numero} apartado. Queda por despachar.`);
    return null;
  }, 'ancha');
  const f = $('form', d).elements;
  const ajustar = () => {
    const fiado = f.pago.value === 'credito';
    $('#v-plazo', d).hidden = !fiado;
    if ($('#v-deuda', d)) $('#v-deuda', d).hidden = !fiado;
  };
  f.pago.addEventListener('change', ajustar);
  ajustar();
}

/** Sale solo la cotización, lista para papel o PDF. */
function imprimir(q) {
  $('#impresion')?.remove();
  const hoja = Object.assign(document.createElement('div'), { id: 'impresion', className: 'hoja-cot' });
  const c = C.clienteDe(S.E, q.clienteId);
  hoja.innerHTML = `<header><h1>${esc(S.E.empresa || 'Tu empresa')}</h1><div><b>Cotización ${esc(q.numero)}</b><span>${esc(L.fechaLegible(q.fecha))}</span></div></header>
    <p>Para: <b>${esc(c.nombre)}</b>${c.telefono ? ` · ${esc(c.telefono)}` : ''}</p>${tabla(q)}
    <p>Válida hasta el ${esc(L.fechaLegible(q.vence))}.</p>${q.nota ? `<p>${esc(q.nota)}</p>` : ''}<p class="pie-hoja">Esta cotización no es una factura.</p>`;
  document.body.append(hoja);
  addEventListener('afterprint', () => hoja.remove(), { once: true });
  print();
}

export function conectarCotizaciones() {
  al('#nueva-cotizacion', 'click', () => nuevaCotizacion());
  al('#vista [data-cot]', 'click', ev => verCotizacion(ev.currentTarget.dataset.cot));
  al('#vista [data-vender]', 'click', ev => pasarAVenta(ev.currentTarget.dataset.vender));
}
