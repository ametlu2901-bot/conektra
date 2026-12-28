// Vencimientos: qué sale primero, qué ya venció y lo que se hace con cada lote.
import * as L from './logica.js?v=109';
import { S, $, al, esc, dinero, hoy, puede, mia, producto, dialogo, avisar, repintar, hacer } from './ui.js?v=109';

const num = n => Number(n || 0).toLocaleString('en-US');
const FILTROS = [['', 'Todo'], ['vencido', 'Vencido'], ['30', 'Vence en 30 días'], ['90', 'En 90 días']];
const ENTRA = { '': () => true, vencido: d => d !== null && d < 0, 30: d => d !== null && d >= 0 && d <= 30, 90: d => d !== null && d >= 0 && d <= 90 };
const faltan = (l, dia) => l.vence ? L.dias(dia, l.vence) : null;
const enDias = d => d === null ? '' : d < -1 ? `hace ${-d} días` : d === -1 ? 'ayer' : d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${num(d)} días`;
const sello = (l, dia) => {
  const d = faltan(l, dia);
  return d === null ? '<span class="est">Sin fecha</span>' : `<span class="est ${d < 0 ? 'r' : d <= 30 ? 'a' : ''}">${d < 0 ? 'venció' : 'vence'} ${esc(L.fechaLegible(l.vence, dia))}</span>`;
};
const datosLote = (p, l) => `data-producto="${esc(p.id)}" data-bodega="${esc(l.bodega)}" data-lote="${esc(l.lote)}" data-vence="${esc(l.vence)}"`;

/** Los lotes de un producto, para su ficha: el de arriba es el que sale primero. */
export function bloqueLotes(p, cuantos = 4) {
  const dia = hoy(), lotes = L.lotesDe(p).filter(l => mia().bodegas.includes(l.bodega));
  const sueltos = mia().bodegas.some(b => L.sinFecha(p, b) > 0);
  const anotar = puede('mover') && sueltos ? `<button type="button" class="enlace" data-fechar="${esc(p.id)}">+ Anotar lote y vencimiento</button>` : '';
  if (!lotes.length) return anotar ? `<p class="lotes-vacio">${anotar}</p>` : '';
  return `<div class="lotes"><h3>Lotes <span>sale primero el de arriba</span></h3><ul>${lotes.slice(0, cuantos).map(l => `<li><span><b>${num(l.cantidad)}</b> ${esc(l.bodega)}${l.lote ? ` · ${esc(l.lote)}` : ''}</span>${sello(l, dia)}</li>`).join('')}</ul>
    <p>${lotes.length > cuantos ? `<button type="button" class="enlace" data-ver-lotes="${esc(p.id)}">Ver los ${lotes.length} →</button>` : ''}${anotar}</p></div>`;
}

export function fecharLote(productoId, despues) {
  const p = producto(productoId), bodegas = mia().bodegas.filter(b => L.sinFecha(p, b) > 0);
  const d = dialogo(`<h2>Anotar lote y vencimiento</h2><p class="gris">${esc(p.nombre)}. Para la mercancía que ya tienes y todavía no tiene fecha.</p>
    <div class="dos-campos"><label class="campo">Bodega<select name="bodega">${bodegas.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('')}</select></label>
      <label class="campo">Cuántos<input name="cantidad" inputmode="decimal" autocomplete="off"></label>
      <label class="campo">Vence<input name="vence" type="date"></label><label class="campo">Número de lote<input name="lote" maxlength="40" autocomplete="off"></label></div>
    <p class="gris" id="l-sin"></p>`, 'Guardar', async f => {
    const { error } = await hacer('anotarLote', { productoId: p.id, bodega: f.bodega.value, cantidad: f.cantidad.value, vence: f.vence.value, lote: f.lote.value });
    if (error) return error;
    avisar('Anotado. Desde ahora sale primero lo que vence antes.');
    setTimeout(() => despues?.());
    return null;
  });
  const f = $('form', d).elements;
  const poner = () => { const n = L.sinFecha(p, f.bodega.value); f.cantidad.value = n; $('#l-sin', d).textContent = `En ${f.bodega.value} hay ${num(n)} sin fecha.`; };
  f.bodega.addEventListener('change', poner);
  poner();
}

function sacarLote({ producto: id, bodega, lote, vence }) {
  const p = producto(id), l = L.lotesDe(p, bodega).find(x => x.lote === lote && x.vence === vence);
  const elegido = vence && vence < hoy() ? 'Venció' : 'Devuelto al proveedor';
  dialogo(`<h2>Sacar del inventario</h2><p>${esc(p.nombre)} · ${esc(bodega)}${lote ? ` · lote ${esc(lote)}` : ''}${vence ? ` · ${vence < hoy() ? 'venció' : 'vence'} ${esc(L.fechaLegible(vence, hoy()))}` : ''}</p>
    <div class="dos-campos"><label class="campo">Cuántos<input name="cantidad" inputmode="decimal" autocomplete="off" value="${l.cantidad}"></label>
      <label class="campo">Por qué<select name="motivo">${L.MOTIVOS_BAJA.map(m => `<option${m === elegido ? ' selected' : ''}>${m}</option>`).join('')}</select></label></div>
    <p class="gris">Queda anotado quién lo sacó y cuándo.${L.apartado(S.E, id, bodega) ? ` Ojo: en ${esc(bodega)} hay ${L.apartado(S.E, id, bodega)} apartados; si no alcanza para ellos, te lo aviso en Resumen.` : ''}</p>`, 'Sacar', async f => {
    const { error } = await hacer('darDeBaja', { productoId: id, bodega, lote, vence, cantidad: f.cantidad.value, motivo: f.motivo.value });
    if (!error) avisar('Sacado del inventario y anotado.');
    return error;
  });
}

function rebajarLote({ producto: id, bodega, lote, vence }) {
  const p = producto(id), l = L.lotesDe(p, bodega).find(x => x.lote === lote && x.vence === vence);
  const d = dialogo(`<h2>Rebajar para que salga</h2><p>${esc(p.nombre)}${lote ? ` · lote ${esc(lote)}` : ''} · vence ${esc(L.fechaLegible(vence, hoy()))}</p>
    <p class="gris">Precio normal ${dinero(p.precio)}${puede('plata') && p.costo ? ` · te costó ${dinero(p.costo)}` : ''}</p>
    <label class="campo">Precio rebajado (en blanco para quitarlo)<input name="precio" inputmode="decimal" autocomplete="off" value="${l.rebaja ?? ''}"></label>
    <p class="total" id="l-gana" aria-live="polite"></p>`, 'Guardar', async f => {
    const { error } = await hacer('rebajar', { productoId: id, bodega, lote, vence, precio: f.precio.value });
    if (!error) avisar(f.precio.value.trim() ? 'Rebaja puesta: la venta la va a proponer.' : 'Rebaja quitada.');
    return error;
  });
  const campo = $('form', d).elements.precio;
  const gana = () => {
    const n = L.numero(campo.value);
    $('#l-gana', d).textContent = puede('plata') && p.costo && n > 0 ? n >= p.costo ? `Ganas ${dinero(n - p.costo)} en cada uno.` : `Pierdes ${dinero(p.costo - n)} en cada uno.` : '';
  };
  campo.addEventListener('input', gana);
  gana();
  campo.focus();
}

export function vistaVencimientos(pestanas) {
  const V = mia(), dia = hoy(), plata = puede('plata'), filtro = ENTRA[S.ver.lFiltro] ? S.ver.lFiltro : '';
  const todo = V.productos.flatMap(p => L.lotesDe(p).filter(l => V.bodegas.includes(l.bodega)).map(l => ({ p, l, d: faltan(l, dia) })))
    .sort((a, b) => (a.d ?? Infinity) - (b.d ?? Infinity) || a.p.nombre.localeCompare(b.p.nombre, 'es'));
  const lista = todo.filter(x => ENTRA[filtro](x.d));
  const junta = f => todo.filter(x => f(x.d)).reduce((s, x) => ({ n: s.n + x.l.cantidad, valor: s.valor + x.l.cantidad * x.p.costo }), { n: 0, valor: 0 });
  const bajas = (S.E.bajas ?? []).filter(b => V.bodegas.includes(b.bodega));
  const perdidas = bajas.filter(b => b.motivo === 'Venció' && L.dias(b.fecha, dia) < 30);
  const cifra = (titulo, x, nota, clase = '') => `<div class="${clase}"><small>${titulo}</small><b>${plata ? dinero(x.valor) : num(x.n)}</b><span>${plata ? `${num(x.n)} unidades · ${nota}` : nota}</span></div>`;
  const nombre = id => S.E.productos.find(p => p.id === id)?.nombre ?? 'Producto borrado';
  return `<div class="pantalla vencer">
    <div class="saludo"><div><h1>Productos</h1><p class="frase">Lo que vence primero, sale primero.</p></div><div class="filtros">${pestanas}</div></div>
    <div class="r-cifras">${cifra('Vencido en bodega', junta(ENTRA.vencido), 'sácalo ya', junta(ENTRA.vencido).n ? 'debe' : '')}
      ${cifra('Vence en 30 días', junta(ENTRA[30]), 'véndelo o devuélvelo')}
      ${cifra('De 31 a 90 días', junta(d => d !== null && d > 30 && d <= 90), 'para tenerlo presente')}
      ${cifra('Perdido por vencido', { n: perdidas.reduce((s, b) => s + b.cantidad, 0), valor: perdidas.reduce((s, b) => s + b.cantidad * b.costo, 0) }, 'últimos 30 días')}</div>
    <section class="caja"><header><h2>Qué sale primero</h2><span class="seg">${FILTROS.map(([v, t]) => `<button type="button" data-lfiltro="${v}" aria-pressed="${filtro === v}">${t}</button>`).join('')}</span></header>
      <table class="t-lotes"><thead><tr><th>Producto</th><th>Lote</th><th>Bodega</th><th class="n">Quedan</th><th>Vence</th>${plata ? '<th class="n">Te costó</th>' : ''}<th></th></tr></thead>
        <tbody>${lista.slice(0, 200).map(({ p, l, d }) => `<tr><td class="l-nom">${esc(p.nombre)}${l.rebaja ? ` <span class="est ok">a ${dinero(l.rebaja)}</span>` : ''}</td><td data-t="Lote">${l.lote ? `<span class="cod">${esc(l.lote)}</span>` : '—'}</td><td data-t="Bodega">${esc(l.bodega)}</td><td class="n" data-t="Quedan"><b>${num(l.cantidad)}</b></td>
          <td data-t="Vence">${sello(l, dia)}<small>${enDias(d)}</small></td>${plata ? `<td class="n" data-t="Te costó">${dinero(l.cantidad * p.costo)}</td>` : ''}
          <td class="l-hacer">${puede('productos') && d !== null && d >= 0 && d <= 90 ? `<button type="button" class="btn-linea mini" data-rebajar ${datosLote(p, l)}>${l.rebaja ? 'Cambiar rebaja' : 'Rebajar'}</button>` : ''}${puede('mover') ? `<button type="button" class="${d !== null && d < 0 ? 'btn' : 'btn-linea'} mini" data-sacar ${datosLote(p, l)}>Sacar</button>` : ''}</td></tr>`).join('')
    || `<tr><td colspan="${plata ? 7 : 6}" class="gris">${todo.length ? 'Nada con ese filtro.' : 'Todavía no hay lotes. Anota la fecha cuando llegue mercancía, o desde la ficha de un producto.'}</td></tr>`}</tbody></table></section>
    ${bajas.length ? `<section class="caja"><header><h2>Lo que se ha sacado</h2><span>Quién, cuándo y por qué</span></header><ul class="pagos">${bajas.slice(-4).reverse().map(b => `<li><span>${num(b.cantidad)} <b>${esc(nombre(b.productoId))}</b> · ${esc(b.motivo)}<small>${esc(b.bodega)}${b.lote ? ` · lote ${esc(b.lote)}` : ''} · ${esc(b.quien)} · ${esc(L.fechaLegible(b.fecha, dia))}</small></span>${plata ? `<b>${dinero(b.cantidad * b.costo)}</b>` : ''}</li>`).join('')}</ul></section>` : ''}
  </div>`;
}

export function conectarVencimientos() {
  al('[data-lfiltro]', 'click', ev => { S.ver.lFiltro = ev.currentTarget.dataset.lfiltro; S.pintar(); });
  al('[data-sacar]', 'click', ev => sacarLote(ev.currentTarget.dataset));
  al('[data-rebajar]', 'click', ev => rebajarLote(ev.currentTarget.dataset));
}

/** Los dos botones que trae `bloqueLotes`. */
export function conectarLotes(en, despues = repintar) {
  al('[data-fechar]', 'click', ev => fecharLote(ev.currentTarget.dataset.fechar, despues), en);
  al('[data-ver-lotes]', 'click', () => { S.ver.pModo = 'vencimientos'; S.ver.lFiltro = ''; $('#dialogo').open && $('#dialogo').close(); if (location.hash === '#productos') S.pintar(); else location.hash = 'productos'; }, en);
}
