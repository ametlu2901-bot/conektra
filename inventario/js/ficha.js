// La ficha que abre el QR de un producto: se piensa primero para el celular.
import * as L from './logica.js?v=119';
import { svgQr, matrizQr } from './qr.js?v=119';
import { S, $, al, esc, dinero, hoy, puede, mia, producto, proveedor, dialogo, avisar } from './ui.js?v=119';
import { movimiento, fichaDatos, bloqueFoto, conectarFoto, fraseAlcance } from './productos.js?v=119';
import { bloqueLotes, conectarLotes } from './vencimientos.js?v=119';
import { nuevoEnvio } from './pedidos.js?v=119';
import { reportar } from './incidentes.js?v=119';
import { escribirAlEncargado } from './bodega.js?v=119';
import { TAMANOS, etiqueta, imprimirEtiquetas, cuanto, porHoja } from './etiqueta.js?v=119';

export const direccionQr = p => `${location.origin}${location.pathname}#p/${p.qr}`;
/** El QR como imagen PNG, con el nombre debajo, para ponerlo en otra etiqueta o documento. */
export function descargarQr(p) {
  const q = matrizQr(direccionQr(p)), celda = 16, lado = (q.length + 8) * celda;
  const lienzo = Object.assign(document.createElement('canvas'), { width: lado, height: lado + 56 }), g = lienzo.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, lienzo.width, lienzo.height);
  g.fillStyle = '#000';
  q.forEach((fila, y) => fila.forEach((negro, x) => { if (negro) g.fillRect((x + 4) * celda, (y + 4) * celda, celda, celda); }));
  g.textAlign = 'center'; g.font = '600 26px sans-serif';
  g.fillText(p.codigo ? `${p.codigo} · ${p.nombre}` : p.nombre, lado / 2, lado + 18, lado - 40);
  lienzo.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: `qr-${(p.codigo || p.qr).replace(/[^\w-]+/g, '-')}.png` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}
const porCodigo = codigo => S.E.productos.find(p => p.qr === codigo);
const cifra = n => Number(n || 0).toLocaleString('en-US');

/** La última vez que llegó este producto: fecha y a cuánto. */
function ultimaCompra(id) {
  const o = S.E.pedidos.filter(o => o.estado === 'recibido' && o.lineas.some(l => l.productoId === id)).sort((a, b) => (a.recibidoEn ?? '').localeCompare(b.recibidoEn ?? '')).at(-1);
  return o ? { fecha: o.recibidoEn, costo: o.lineas.find(l => l.productoId === id).costo } : null;
}

export function vistaFicha(codigo) {
  const p = porCodigo(codigo);
  if (!p) return `<div class="vacio"><p><b>Este código ya no corresponde a ningún producto.</b></p><p class="gris">Se borró, o la etiqueta es de otra empresa.</p><a class="enlace" href="#productos">Ir a Productos</a></div>`;
  const V = mia(), plata = puede('plata'), compra = ultimaCompra(p.id);
  // Quién provee y su contacto solo lo ve quien compra o ve el dinero.
  const v = plata || puede('pedir') || puede('enviar') ? proveedor(p.proveedorId) : null;
  const hoyVentas = V.ventas.filter(x => x.productoId === p.id && !x.anulada && x.fecha === hoy());
  const vendido = b => hoyVentas.filter(x => x.bodega === b).reduce((s, x) => s + x.cantidad, 0);
  const bodegas = V.bodegas.map(b => ({ b, hay: p.stock[b] ?? 0, apartado: L.apartado(S.E, p.id, b), libre: L.vendible(S.E, p, b, hoy()), hoy: vendido(b), bajo: L.estaBajo(p, b, S.E), malas: L.vencidas(p, b, hoy()) }));
  const total = bodegas.reduce((s, x) => s + x.libre, 0);
  const medir = L.medidorDeAlcance(V, hoy());
  for (const x of bodegas) { const a = medir(p, [x.b]); x.dura = a?.dias > 0 ? L.textoAlcance(a) : ''; }
  const rapidos = [...(puede('vender') ? [['venta', 'Vendí']] : []), ...(puede('mover') ? [['entrada', 'Llegó'], ['apartar', 'Apartar'], ['traslado', 'Trasladar']] : [])];
  const dato = (t, d) => d === '' || d === undefined || d === null ? '' : `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`;
  const datos = [...S.E.campos.map(c => dato(c, p.campos[c])), puede('plata') || puede('vender') ? dato('Precio', p.precio ? dinero(p.precio) : '') : '',
    dato('Se cuenta por', p.unidad), dato('Viene en', L.trae(p) ? `${p.empaque.nombre} de ${cifra(L.trae(p))}` : ''), dato('Código', p.codigo), p.minimo ? dato('Mínimo por bodega', cifra(p.minimo)) : ''].join('');
  const movimientos = V.movimientos.filter(m => m.productoId === p.id).slice(-4).reverse();
  const asunto = `Buen día. Le escribo por ${p.nombre}${p.codigo ? ` (${p.codigo})` : ''}.`;
  const telefono = (v?.telefono ?? '').replace(/\D/g, '');
  const whatsapp = telefono.length >= 7 ? `https://wa.me/${telefono.length === 8 ? '507' : ''}${telefono}?text=${encodeURIComponent(asunto)}` : '';

  return `<div class="ficha-qr">
    <a class="enlace volver" href="#productos">← Productos</a>
    <header class="f-cab"><h1>${esc(p.nombre)}</h1><p class="frase">${esc([L.categoriaDe(p), p.codigo].filter(Boolean).join(' · '))}</p></header>
    <div class="f-cuerpo"><div class="f-col">
      <section class="hoja">${bloqueFoto(p)}<p class="f-total"><b>${cifra(total)}</b> <span>disponibles</span></p>${fraseAlcance(p, V.bodegas)}
        <ul class="f-bodegas">${bodegas.map(x => `<li class="${x.bajo ? 'bajo' : ''}"><b>${esc(x.b)}${L.lugarDe(p, x.b) ? ` <em class="f-lugar">${esc(L.lugarDe(p, x.b))}</em>` : ''}</b><strong>${cifra(x.libre)}</strong><small>${x.malas ? `${cifra(x.hay)} en existencia · ${cifra(x.malas)} vencidas` : x.apartado ? `${cifra(x.hay)} en existencia · ${cifra(x.apartado)} apartadas` : x.dura ? `alcanza ${x.dura}` : x.bajo ? 'por agotarse' : 'en existencia'}${x.hoy ? ` · hoy se vendió ${cifra(x.hoy)}` : ''}</small></li>`).join('')}</ul>
        <div class="f-rapidos">${rapidos.map(([t, n]) => `<button type="button" class="btn-linea" data-rapido-mov="${t}">${n}</button>`).join('')}<button type="button" class="btn-linea" id="f-problema">Reportar problema</button></div></section>
      <section class="hoja"><h2 class="p-sub">Datos</h2><dl class="datos">${datos}</dl>${bloqueLotes(p, 6)}${puede('productos') ? '<button type="button" class="enlace" id="f-editar">Editar datos</button>' : ''}</section>
    </div><div class="f-col">
      <section class="hoja"><h2 class="p-sub">${v || plata || puede('pedir') || puede('enviar') ? 'Proveedor y repuesto' : '¿Hace falta más?'}</h2>
        ${v ? `<p class="p-empresa">${esc(v.nombre)}</p><p class="gris">${esc([v.contacto, v.telefono, v.correo].filter(Boolean).join(' · '))}</p>` : plata || puede('pedir') || puede('enviar') ? '<p class="gris">Todavía no tiene proveedor.</p>' : '<p class="gris">Avísale a compras desde aquí.</p>'}
        ${compra && plata ? `<p class="gris">Última compra: ${esc(compra.fecha)} a ${dinero(compra.costo)} cada uno</p>` : ''}
        <div class="p-botones">${puede('pedir') || puede('enviar') ? `${v ? '<button type="button" class="btn" id="f-pedir">Pedir más</button><button type="button" class="btn-linea" id="f-escribir">Escribir por correo</button>' : ''}` : '<button type="button" class="btn" id="f-avisar">Avisar al encargado</button>'}
          ${v && whatsapp ? `<a class="btn-linea f-wa" href="${esc(whatsapp)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}</div></section>
      <section class="hoja f-etiqueta"><div class="f-qr">${svgQr(direccionQr(p))}</div><div><h2 class="p-sub">QR de este producto</h2><p class="f-codigo">${esc(p.qr)}</p>
        <p class="gris">No cambia nunca, aunque cambies el nombre o el precio.</p><button type="button" class="btn-linea" id="f-imprimir">Imprimir etiqueta</button></div></section>
      ${movimientos.length ? `<section class="hoja"><h2 class="p-sub">Lo último</h2><ul class="lista">${movimientos.map(m => `<li><small>${esc(L.fechaLegible(m.fecha, hoy()))} ${esc(m.hora)}</small> ${esc(m.texto)}</li>`).join('')}</ul></section>` : ''}
    </div></div></div>`;
}

/** Quien no arma pedidos (un operario, un vendedor) le avisa a compras. */
// ---------- etiquetas ----------
/** Antes de imprimir se pregunta el tamaño y cuántas copias de cada una; el tamaño se recuerda. */
export function pedirCopias(productos) {
  const uno = productos.length === 1, guardado = localStorage.getItem('enlaza-etiqueta');
  const elegido = TAMANOS.some(t => t.id === guardado) ? guardado : 'carta';
  dialogo(`<h2>${uno ? 'Imprimir etiqueta' : `Imprimir ${productos.length} etiquetas`}</h2>
    <div class="et-vista">${etiqueta(productos[0], direccionQr(productos[0]))}</div>
    <fieldset class="et-tamanos"><legend>Tamaño</legend>${TAMANOS.map(t => `<label><input type="radio" name="tamano" value="${t.id}"${t.id === elegido ? ' checked' : ''}><span>${t.nombre}</span></label>`).join('')}</fieldset>
    <label class="campo">${uno ? 'Cuántas copias' : 'Copias de cada una'}<input name="copias" type="number" min="1" max="100" step="1" value="1"></label>
    <p class="gris"><span data-cuanto></span>${uno ? ' <button type="button" class="enlace" data-llenar>Llenar la hoja</button>' : ''}</p>`, 'Imprimir', f => {
    const n = Math.round(Number(f.copias.value) || 0), tamano = f.tamano.value;
    if (n < 1 || n > 100) return 'Pon entre 1 y 100 copias.';
    localStorage.setItem('enlaza-etiqueta', tamano);
    setTimeout(() => imprimirEtiquetas(productos.flatMap(p => Array(n).fill(p)), tamano, direccionQr), 50);   // primero se cierra la ventana
    return null;
  });
  const form = $('#dialogo form'), llenar = $('[data-llenar]', form);
  const contar = () => {
    const f = form.elements, n = Math.round(Number(f.copias.value) || 0);
    $('[data-cuanto]', form).textContent = n > 0 ? cuanto(f.tamano.value, n * productos.length) : '';
    if (llenar) llenar.hidden = porHoja(f.tamano.value) === 1;
  };
  form.addEventListener('input', contar);
  if (llenar) llenar.onclick = () => { form.elements.copias.value = porHoja(form.elements.tamano.value); contar(); };
  contar();
}

export function conectarFicha(codigo) {
  const p = porCodigo(codigo);
  al('#f-problema', 'click', () => reportar({ productoId: p.id }));
  if (!p) return;
  const bodega = () => mia().bodegas.find(b => (p.stock[b] ?? 0) > 0) ?? mia().bodegas[0];
  al('[data-rapido-mov]', 'click', ev => movimiento(p.id, bodega(), ev.currentTarget.dataset.rapidoMov));
  conectarLotes($('#vista'));
  conectarFoto($('#vista'), p.id);
  al('#f-editar', 'click', () => fichaDatos(p.id));
  al('#f-pedir', 'click', () => nuevoEnvio(p.proveedorId, { productoId: p.id }));
  al('#f-escribir', 'click', () => nuevoEnvio(p.proveedorId, { tipo: 'consulta', pregunta: `Sobre ${p.nombre}${p.codigo ? ` (${p.codigo})` : ''}: ` }));
  al('#f-avisar', 'click', () => escribirAlEncargado({ productoId: p.id }));
  al('#f-imprimir', 'click', () => pedirCopias([producto(p.id)]));
}
