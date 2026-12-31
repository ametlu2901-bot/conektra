// Productos: la tabla, los movimientos, el conteo y la ficha de cada uno.
import * as L from './logica.js?v=115';
import { vistaConsulta, conectarConsulta } from './consulta.js?v=115';
import { vistaVencimientos, conectarVencimientos, bloqueLotes, conectarLotes } from './vencimientos.js?v=115';
import { anularConMotivo } from './historial.js?v=115';
import { pedirCopias, direccionQr, descargarQr } from './ficha.js?v=115';
import { svgQr } from './qr.js?v=115';
import { escribirAlEncargado } from './bodega.js?v=115';
import { reducir, CAMARA } from './camara.js?v=115';
import { ponerFotos } from './incidentes.js?v=115';
import { S, $, $$, al, esc, dinero, hoy, puede, mia, yo, producto, dialogo, avisar, repintar, guardar, campoProducto, conectarProducto, hacer, guardarFoto } from './ui.js?v=115';

const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
const verPrecio = () => puede('plata') || puede('vender');
const ROTACION = { bien: 'Se vende bien', lento: 'Va lento', parado: 'Parado hace 90 días', sin: 'Sin ventas' };
const porNombre = lista => [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const filaMovimiento = m => `<li><small>${esc(L.fechaLegible(m.fecha, hoy()))} ${esc(m.hora)}</small> ${esc(m.texto)}</li>`;

const pestanas = () => `<span class="seg pr-pest">${[['inventario', 'Inventario'], ['vencimientos', 'Vencimientos'], ['consulta', 'Consulta']].map(([v, t]) => `<button type="button" data-pmodo="${v}" aria-pressed="${S.ver.pModo === v}">${t}</button>`).join('')}</span>`;

const num = n => Number(n || 0).toLocaleString('en-US');
const TOPE = 300;
const ancho = () => matchMedia('(min-width: 1240px)').matches;    // cabe la ficha al lado de la tabla

// ---------- foto y alcance ----------
const iniciales = nombre => { const v = nombre.split(/\s+/).filter(x => /^\p{L}/u.test(x) && x.length > 2); return (v.length > 1 ? v[0][0] + v[1][0] : (v[0] ?? nombre).slice(0, 2)).toUpperCase(); };
export const miniatura = p => p.foto ? `<img class="pr-mini" data-foto="${esc(p.foto)}" alt="">` : `<span class="pr-mini" aria-hidden="true">${esc(iniciales(p.nombre))}</span>`;
const puedeFoto = () => puede('productos') || puede('mover');
/** La foto del producto; quien puede, la pone o la cambia tocando. */
export function bloqueFoto(p) {
  const elegir = texto => `<label class="pr-foto-pon">${CAMARA}<span>${texto}</span><input type="file" accept="image/*" data-poner-foto hidden></label>`;
  if (p.foto) return `<div class="pr-foto"><img data-foto="${esc(p.foto)}" alt="Foto de ${esc(p.nombre)}">${puedeFoto() ? elegir('Cambiar') : ''}</div>`;
  return puedeFoto() ? `<div class="pr-foto sin">${elegir('Poner foto')}</div>` : '';
}
export function conectarFoto(en, id, despues) {
  ponerFotos(en);
  al('[data-poner-foto]', 'change', async ev => {
    const archivo = ev.target.files[0];
    ev.target.value = '';
    if (!archivo) return;
    let src;
    try { src = await reducir(archivo, 600); } catch (_) { return avisar('No pude abrir esa foto.'); }
    const foto = 'f' + Date.now().toString(36) + 'p';
    if (!await guardarFoto(foto, src)) return;
    const r = await hacer('ponerFoto', { id, foto });
    if (r.error) return avisar(r.error);
    repintar(); despues?.();
  }, en);
}
/** «Alcanza para 5 días», con el color de lo que urge. */
export function fraseAlcance(p, bodegas, medir = L.medidorDeAlcance(mia(), hoy())) {
  const a = medir(p, bodegas);
  const texto = !a ? 'Aún faltan ventas para saber cuánto dura' : a.quieto ? 'No se está moviendo' : a.nada ? 'Se acabó' : `Alcanza para ${L.textoAlcance(a).toLowerCase()}`;
  return `<p class="pr-alcanza ${a ? L.apuro(S.E, p, a) : 'sin'}">${texto}</p>`;
}

/** La ficha del producto elegido: cuánto hay, cuánto dura y qué se hace con él. */
function detalle(p, filtro, medir = L.medidorDeAlcance(mia(), hoy())) {
  if (!p) return '<p class="gris">Elige un producto para ver su ficha.</p>';
  const V = mia(), plata = puede('plata');
  const bajoEn = V.bodegas.find(b => L.estaBajo(p, b, S.E)), en = filtro || bajoEn || V.bodegas.find(b => p.stock[b] > 0) || V.bodegas[0];
  const apartado = V.bodegas.reduce((s, b) => s + L.apartado(S.E, p.id, b), 0);
  const libre = V.bodegas.reduce((s, b) => s + L.vendible(S.E, p, b, hoy()), 0);
  const prov = plata || puede('pedir') || puede('enviar') ? S.E.proveedores.find(v => v.id === p.proveedorId)?.nombre : '';
  const irProv = prov && ['pedir', 'enviar', 'mover'].some(puede);
  const gana = plata && p.precio && p.costo ? p.precio - p.costo : null;
  const dato = (t, d) => d === '' || d === undefined || d === null ? '' : `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`;
  const enBodega = b => {
    if (p.stock[b] === undefined) return '';
    const a = medir(p, [b]), bajo = L.estaBajo(p, b, S.E) || !p.stock[b], cuanto = a && !a.quieto ? L.textoAlcance(a).toLowerCase() : bajo ? 'queda poco' : '';
    return `<li><span>${esc(b)}</span>${cuanto ? `<small class="${bajo ? 'a' : L.apuro(S.E, p, a)}">${cuanto}</small>` : ''}<b class="${bajo ? 'a' : ''}">${num(p.stock[b])}</b></li>`;
  };
  return `${bloqueFoto(p)}<div>${p.codigo ? `<span class="cod">${esc(p.codigo)}</span>` : ''}<h2>${esc(p.nombre)}</h2></div>
    <div><p class="pr-total"><b>${num(libre)}</b> <span>disponibles${apartado ? ` · ${num(apartado)} apartados` : ''}</span></p>${fraseAlcance(p, V.bodegas, medir)}</div>
    <ul class="pr-bodegas">${V.bodegas.map(enBodega).join('')}</ul>
    <div class="pr-botones">${puede('pedir') ? `<button type="button" class="btn" data-d="pedir" data-en="${esc(en)}">${L.pedidoAbierto(S.E, p.id, en) ? 'Ver pedido' : 'Pedir al proveedor'}</button>` : !puede('enviar') && puede('mover') ? `<button type="button" class="btn" data-d="avisar" data-en="${esc(en)}">Avisar al encargado</button>` : ''}
      ${puede('vender') ? `<button type="button" class="btn-linea" data-d="venta" data-en="${esc(en)}">Vender</button>` : ''}${puede('mover') ? `<button type="button" class="btn-linea" data-d="traslado" data-en="${esc(en)}">Mover</button>` : ''}
      <button type="button" class="btn-linea" data-d="editar">${puede('productos') ? 'Editar' : 'Ver datos'}</button></div>
    <dl>${dato('Categoría', L.categoriaDe(p))}${dato('Se cuenta por', p.unidad && p.unidad !== 'unidad' ? p.unidad : '')}${dato('Mínimo por bodega', p.minimo ? num(p.minimo) : '')}
      ${plata ? dato('Costo', p.costo ? dinero(p.costo) : '—') : ''}${verPrecio() ? dato('Precio', p.precio ? dinero(p.precio) : '—') : ''}${gana === null ? '' : `<dt>Ganancia</dt><dd class="${gana < 0 ? 'malo' : ''}">${gana < 0 ? '−' : ''}${dinero(Math.abs(gana))} c/u<small>${(gana / p.precio * 100).toFixed(1)}% margen</small></dd>`}${irProv ? `<dt>Proveedor</dt><dd><button type="button" class="enlace" data-d="proveedor" data-prov="${esc(prov)}" title="Ver su ficha y sus pedidos">${esc(prov)} →</button></dd>` : dato('Proveedor', prov)}
      ${S.E.campos.filter(c => !/^categor[ií]a$/i.test(c)).map(c => dato(c, p.campos[c])).join('')}${dato('Viene en', L.trae(p) ? `${p.empaque.nombre} de ${num(L.trae(p))}` : '')}${dato('Dónde está', V.bodegas.filter(b => L.lugarDe(p, b)).map(b => `${b}: ${L.lugarDe(p, b)}`).join(' · '))}</dl>
    ${bloqueLotes(p, 2)}
    <div class="pr-qr"><a href="#p/${esc(p.qr)}" title="Ver su ficha">${svgQr(direccionQr(p))}</a>
      <p><a class="enlace" href="#p/${esc(p.qr)}">Ver su ficha →</a><button type="button" class="enlace" data-d="imprimir">Imprimir QR</button><button type="button" class="enlace" data-d="descargar">Descargar</button></p></div>`;
}

export function vistaProductos() {
  if (S.ver.conteo) return vistaConteo();
  if (S.ver.pModo === 'vencimientos') return vistaVencimientos(pestanas());
  if (S.ver.pModo !== 'inventario') return vistaConsulta(pestanas());
  const V = mia(), s = L.paraBuscar(S.ver.busca), filtro = V.bodegas.includes(S.ver.filtroBodega) ? S.ver.filtroBodega : '';
  const bodegas = filtro ? [filtro] : V.bodegas, plata = puede('plata'), dia = hoy();
  const visibles = V.productos.filter(p => !yo().bodegas || Object.keys(p.stock).length);
  const buscados = s ? visibles.filter(p => L.paraBuscar(`${p.nombre} ${p.codigo} ${Object.values(p.campos).join(' ')} ${Object.values(p.lugar ?? {}).join(' ')}`).includes(s)) : visibles;
  const marcas = [['bajo', 'Por agotarse'], ['cero', 'Sin existencia'], ['vence', 'Vence pronto'], ...(verPrecio() ? [['precio', 'Sin precio']] : [])];
  const cumple = { bajo: p => bodegas.some(b => L.estaBajo(p, b, S.E)), cero: p => !bodegas.some(b => p.stock[b] > 0), vence: p => L.porVencer(p, dia), precio: p => !p.precio };
  const marca = marcas.some(([v]) => v === S.ver.marca) ? S.ver.marca : '';
  const rota = plata && ROTACION[S.ver.rota] ? S.ver.rota : '';
  const categorias = [...new Set(visibles.map(L.categoriaDe))].sort((a, b) => a.localeCompare(b, 'es'));
  const cat = categorias.includes(S.ver.cat) ? S.ver.cat : '';
  // Cada grupo cuenta lo que quedaría contando los demás filtros, pero no el suyo.
  const pasa = { bodega: p => !filtro || filtro in p.stock, marca: p => !marca || cumple[marca](p), rota: p => !rota || L.rotacion(p, dia) === rota, cat: p => !cat || L.categoriaDe(p) === cat };
  const sin = grupo => buscados.filter(p => Object.entries(pasa).every(([g, f]) => g === grupo || f(p)));
  const medir = L.medidorDeAlcance(V, dia), alcance = new Map(sin('').map(p => [p.id, medir(p, bodegas)]));
  const falta = p => alcance.get(p.id)?.dias ?? Infinity;    // lo que no se puede calcular va al final
  const lista = S.ver.oCol === 'alcanza' ? L.ordenarProductos(sin(''), '', 1).sort((a, b) => (falta(a) - falta(b) || 0) * S.ver.oDir) : L.ordenarProductos(sin(''), S.ver.oCol, S.ver.oDir);
  const paraMarca = sin('marca'), paraRota = sin('rota');
  const chip = (grupo, valor, texto, cuantos, activo) => `<button type="button" data-f="${grupo}" data-v="${esc(valor)}" aria-pressed="${activo}" class="c-${valor}">${esc(texto)} <b>${num(cuantos)}</b></button>`;
  const elegir = (grupo, rotulo, todas, valores, actual) => `<select data-sel="${grupo}" aria-label="${rotulo}"${actual ? ' class="puesto"' : ''}>${opcion('', todas, actual)}${valores.map(v => opcion(v, v, actual)).join('')}</select>`;
  const conCuantos = (grupo, pares, cuenta, puesto) => pares.map(([v, t]) => [v, t, cuenta(v)]).filter(([v, , n]) => n || v === puesto).map(([v, t, n]) => chip(grupo, v, t, n, puesto === v)).join('');
  const columnas = bodegas.length + 3 + (verPrecio() ? 1 : 0);
  const sel = lista.find(p => p.id === S.ver.sel) ?? lista[0];
  S.ver.sel = sel?.id ?? '';
  const celda = (p, b, tope) => {
    const n = p.stock[b], ap = L.apartado(S.E, p.id, b);
    if (n === undefined) return `<td data-t="${esc(b)}" class="n"><span class="niv sin">—<i></i></span></td>`;
    return `<td data-t="${esc(b)}" class="n"><span class="niv ${n === 0 || L.estaBajo(p, b, S.E) ? 'bajo' : ''}">${num(n)}<i><s style="width:${tope ? Math.max(0, Math.round(n / tope * 100)) : 0}%"></s></i></span>${ap ? `<span class="ap" title="Apartado">${ap} apart.</span>` : ''}</td>`;
  };
  const titulo = (col, texto, clase = '') => {
    const puesto = S.ver.oCol === col;
    return `<th class="${clase}"${puesto ? ` aria-sort="${S.ver.oDir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-orden="${esc(col)}" title="Ordenar por ${esc(texto)}">${esc(texto)}<i aria-hidden="true">${puesto ? (S.ver.oDir > 0 ? '↑' : '↓') : ''}</i></button></th>`;
  };
  const vence = p => {
    if (!p.vence) return '';
    const n = L.dias(dia, p.vence);
    return ` <span class="est vence ${n < 0 ? 'r' : L.porVencer(p, dia) ? 'a' : ''}">${n < 0 ? 'venció' : 'vence'} ${esc(L.fechaLegible(p.vence))}</span>`;
  };
  return `<div class="pantalla">
    <div class="saludo pr-cab"><div><h1>Productos</h1><p class="frase">${lista.length === visibles.length ? `${num(visibles.length)} ${L.plural(visibles.length, 'producto')}` : `${num(lista.length)} de ${num(visibles.length)}`}${lista.length > TOPE ? ` · se muestran ${TOPE}, usa el buscador` : ''}</p></div><div class="filtros">
      <input id="busca" type="search" value="${esc(S.ver.busca)}" class="busca-productos" placeholder="Nombre, código, marca…" aria-label="Buscar">
      <details class="mas-menu"><summary class="btn-linea">Más</summary><div>
        ${puede('vender') ? '<button type="button" id="nueva-venta">Registrar venta</button>' : ''}
        ${puede('mover') ? '<button type="button" id="nuevo-movimiento">Mover mercancía</button><button type="button" id="contar">Contar una bodega</button>' : ''}
        ${puede('importar') ? '<button type="button" data-importar="productos">Importar archivo</button>' : ''}
        <button type="button" id="etiquetas">Imprimir etiquetas QR</button>
        ${puede('productos') && !yo().bodegas ? '<button type="button" id="nueva-bodega">Bodegas</button>' : ''}
        <button type="button" id="historial">Ver historial</button></div></details>
      ${puede('productos') ? '<button type="button" class="btn" id="nuevo-producto">Registrar producto</button>' : ''}</div>${pestanas()}</div>
    <div class="pr-chips" role="group" aria-label="Filtros">
      <button type="button" data-todos aria-pressed="${!marca && !rota}">Todos <b>${num(buscados.filter(p => pasa.bodega(p) && pasa.cat(p)).length)}</b></button>
      ${conCuantos('marca', marcas, v => paraMarca.filter(cumple[v]).length, marca)}
      ${plata ? conCuantos('rota', [['lento', 'Va lento'], ['parado', 'Sin moverse'], ...(['bien', 'sin'].includes(rota) ? [[rota, ROTACION[rota]]] : [])], v => paraRota.filter(p => L.rotacion(p, dia) === v).length, rota) : ''}
      <span class="pr-donde">${V.bodegas.length > 1 ? elegir('filtroBodega', 'Bodega', 'Todas las bodegas', V.bodegas, filtro) : ''}${categorias.length > 1 ? elegir('cat', 'Categoría', 'Todas las categorías', categorias, cat) : ''}</span>
    </div>
    <div class="pr-cuerpo">
      <div class="ancho lleno"><table class="productos"><thead><tr>${titulo('nombre', 'Producto')}${bodegas.map(b => titulo(`b:${b}`, b, 'n')).join('')}${titulo('total', 'Total', 'n')}${titulo('alcanza', 'Te alcanza', 'n')}${verPrecio() ? titulo('precio', 'Precio', 'n') : ''}</tr></thead>
        <tbody>${lista.slice(0, TOPE).map(p => { const tope = Math.max(...V.bodegas.map(b => p.stock[b] || 0)), a = alcance.get(p.id), sub = [p.codigo, filtro && L.lugarDe(p, filtro)].filter(Boolean).join(' · '); return `<tr data-fila="${esc(p.id)}" aria-selected="${p.id === sel.id}"><td class="p-nom"><div class="pr-fila">${miniatura(p)}<span class="pr-nom"><button type="button" data-ficha-producto="${esc(p.id)}">${esc(p.nombre)}</button>${vence(p)}${sub ? `<span class="pr-sub">${esc(sub)}</span>` : ''}</span></div></td>${bodegas.map(b => celda(p, b, tope)).join('')}<td class="n" data-t="Total"><b>${num(L.total(p))}</b></td><td class="n pr-al" data-t="Te alcanza">${a ? `<span class="pr-dura ${a.quieto ? 'sin' : L.apuro(S.E, p, a)}">${L.textoAlcance(a)}</span>` : '<span class="pr-dura sin" title="Aún faltan ventas para calcularlo">—</span>'}</td>${verPrecio() ? `<td class="n" data-t="Precio">${p.precio ? dinero(p.precio) : '—'}</td>` : ''}</tr>`; }).join('') || `<tr><td colspan="${columnas}" class="gris">${V.productos.length ? 'Nada con ese filtro.' : `Todavía no hay productos.${puede('productos') ? ' Toca «Registrar producto» para anotar el primero.' : ''}`}</td></tr>`}</tbody></table></div>
      <aside class="caja pr-detalle">${detalle(sel, filtro, medir)}</aside>
    </div></div>`;
}

function conectarDetalle(en) {
  conectarLotes(en);
  conectarFoto(en, S.ver.sel);
  al('[data-d]', 'click', ev => {
    const id = S.ver.sel, { d, en: bodega } = ev.currentTarget.dataset;
    if (d === 'editar') return fichaDatos(id);
    if (d === 'imprimir') return pedirCopias([producto(id)]);
    if (d === 'descargar') return descargarQr(producto(id));
    if (d === 'proveedor') { Object.assign(S.ver, { pTab: 'proveedores', vProv: ev.currentTarget.dataset.prov, pedido: null, pVer: false }); location.hash = 'pedidos'; return; }
    if (d === 'avisar') return escribirAlEncargado({ productoId: id, bodega: bodega || mia().bodegas[0] });
    if (d !== 'pedir') return movimiento(id, bodega, d);
    hacer('pedir', { productoId: id, bodega }).then(r => {
      if (r.error) return avisar(r.error);
      guardar();
      S.ver.pedido = r.id; S.ver.pTab = null; location.hash = 'pedidos';
    });
  }, en);
}

// ---------- movimientos ----------
export function movimiento(productoId = '', bodega = '', tipo = 'entrada') {
  const V = mia(), tipos = [...(puede('vender') ? [['venta', 'Venta']] : []),
    ...(puede('mover') ? [['entrada', 'Entrada (llegó mercancía)'], ['salida', 'Salida sin venta (se usó o se dañó)'], ['traslado', 'Traslado a otra bodega'], ['apartar', 'Apartar para alguien']] : [])];
  if (!puede('mover')) tipo = 'venta';
  const d = dialogo(`<h2>${tipo === 'venta' ? 'Registrar venta' : 'Registrar movimiento'}</h2>
    <label class="campo">Qué pasó<select name="tipo">${tipos.map(([v, t]) => opcion(v, t, tipo)).join('')}</select></label>
    ${campoProducto(productoId)}
    <label class="campo">Bodega<select name="bodega">${V.bodegas.map(b => opcion(b, b, bodega)).join('')}</select></label>
    <label class="campo" data-solo="traslado">Se envía a<select name="destino">${S.E.bodegas.map(b => opcion(b, b)).join('')}</select></label>
    <label class="campo">Cantidad<input name="cantidad" inputmode="decimal" autocomplete="off"></label>
    <label class="campo" id="mov-medida" hidden>La cantidad está en<select name="medida"></select></label>
    <p class="gris" id="hay"></p>
    <p class="saca" id="saca" aria-live="polite"></p>
    <div class="dos-campos" data-solo="entrada"><label class="campo">Vence (si aplica)<input name="vence" type="date"></label><label class="campo">Número de lote<input name="lote" maxlength="40" autocomplete="off"></label></div>
    <label class="campo" data-solo="venta">Precio de cada uno<input name="precio" inputmode="decimal" autocomplete="off"></label>
    <p class="total" data-solo="venta" id="total-venta"></p>
    <label class="campo"><span id="rotulo-nota">Nota</span><input name="nota" maxlength="120" autocomplete="off"></label>`, 'Guardar', async f => {
    const { error } = await hacer('mover', { tipo: f.tipo.value, productoId: f.productoId.value, bodega: f.bodega.value, destino: f.destino.value, cantidad: unidades(), precio: mio ? f.precio.value : '', nota: f.nota.value,
      ...(f.tipo.value === 'entrada' ? { vence: f.vence.value, lote: f.lote.value } : {}) });
    if (!error) avisar(f.tipo.value === 'traslado' ? 'Enviado. Falta que lo reciban en la otra bodega.' : f.tipo.value === 'venta' ? 'Venta guardada' : 'Movimiento guardado');
    return error;
  });
  const f = $('form', d).elements;
  let mio = false;                              // ¿escribieron su propio precio?
  const unidades = () => {
    const p = producto(f.productoId.value), n = L.numero(f.cantidad.value);
    return p && f.medida.value === 'caja' && n !== null ? String(n * L.trae(p)) : f.cantidad.value;
  };
  const ajustarForm = () => {
    for (const e of $$('[data-solo]', d)) e.hidden = f.tipo.value !== e.dataset.solo;
    $('#rotulo-nota', d).textContent = f.tipo.value === 'apartar' ? 'Para quién' : 'Nota (opcional)';
    const p = producto(f.productoId.value);
    const t = p ? L.trae(p) : 0, medida = $('#mov-medida', d);
    medida.hidden = !t;
    if (medida.dataset.de !== (t ? p.id : '')) {                      // cambió el producto: otra caja
      medida.dataset.de = t ? p.id : '';
      f.medida.innerHTML = t ? `<option value="">unidades</option><option value="caja">${esc(L.plural(2, p.empaque.nombre))} de ${num(t)}</option>` : '';
    }
    const n = L.numero(unidades()) ?? 0, partes = p && !mio ? L.cobro(p, f.bodega.value, n || 1, hoy()) : [];
    if (p && !mio) { f.precio.value = partes.length === 1 ? partes[0].precio || '' : ''; f.precio.placeholder = partes.length > 1 ? 'según el lote' : ''; }
    const total = partes.length > 1 ? partes.reduce((s, x) => s + x.cantidad * x.precio, 0) : (L.numero(f.precio.value) ?? 0) * n;
    const cada = partes.length > 1 ? `${partes.map(x => `${x.cantidad} a ${dinero(x.precio)}`).join(' y ')}. ` : '';
    $('#total-venta', d).textContent = total ? `${cada}Total ${dinero(total)}` : '';
    const b = f.bodega.value, tipo = f.tipo.value, malas = p ? L.vencidas(p, b, hoy()) : 0;
    $('#hay', d).textContent = p ? `En ${b}: ${p.stock[b] ?? 0} en existencia, ${L.vendible(S.E, p, b, hoy())} disponibles.${malas ? ` ${malas} vencidos: sácalos, no se venden.` : ''}` : '';
    $('#saca', d).textContent = tipo === 'entrada' ? f.vence.value && f.vence.value < hoy() ? 'Esa fecha ya pasó: no recibas mercancía vencida.' : ''
      : p && (tipo === 'salida' ? L.disponible(S.E, p, b) : L.vendible(S.E, p, b, hoy())) > 0 ? L.textoSacar(p, b, L.numero(unidades()), hoy(), tipo === 'salida') : '';
  };
  const ponerPrecio = () => { mio = false; f.precio.value = ''; ajustarForm(); };
  f.tipo.addEventListener('change', ajustarForm);
  f.bodega.addEventListener('change', ponerPrecio);
  f.vence.addEventListener('input', ajustarForm);
  f.cantidad.addEventListener('input', ajustarForm);
  f.medida.addEventListener('change', ajustarForm);
  f.precio.addEventListener('input', () => { mio = f.precio.value.trim() !== ''; ajustarForm(); });
  conectarProducto(d, p => { ponerPrecio(); if (p) f.cantidad.focus(); });
  ponerPrecio();
  (productoId ? f.cantidad : $('#elige-p', d)).focus();
}

// ---------- registrar un producto ----------
/** Solo se pide el nombre. Lo demás es opcional y el QR sale solo. */
function registrarProducto(seguir = false) {
  const V = mia(), plata = puede('plata'), cuenta = puede('mover'), avisa = L.puedeAvisar(S.E, yo());
  const campo = (nombre, rotulo, extra = '') => `<label class="campo">${rotulo}<input name="${nombre}" autocomplete="off" ${extra}></label>`;
  let foto = '', modo = cuenta ? 'ya' : 'llega';
  // una fila por bodega: cuánto hay (o cuánto va a llegar) y en qué estante
  const porBodega = `<div class="por-bodega"><div class="pb-cabeza"><p class="rotulo" id="pb-titulo"></p>
      ${cuenta && avisa ? '<div class="seg" role="group" aria-label="Cuándo"><button type="button" data-modo="ya" aria-pressed="true">Ya lo tengo</button><button type="button" data-modo="llega" aria-pressed="false">Va a llegar</button></div>' : ''}</div>
    <div class="pb-filas${cuenta || avisa ? '' : ' sin-cantidad'}"><span></span>${cuenta || avisa ? '<small>Cantidad</small>' : ''}<small>Estante o pasillo</small>
      ${V.bodegas.map((b, i) => `<b>${esc(b)}</b>${cuenta || avisa ? `<input name="n${i}" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Cantidad en ${esc(b)}">` : ''}<input name="l${i}" maxlength="40" autocomplete="off" placeholder="A-3" aria-label="Estante en ${esc(b)}">`).join('')}</div>
    <div class="dos-campos" id="pb-llega" hidden>${campo('de', '¿De dónde viene?', 'maxlength="80" list="pb-de" placeholder="Proveedor, oficina…"')}${campo('llega', 'Llega el (opcional)', 'type="date"')}</div>
    <datalist id="pb-de">${[...S.E.proveedores.map(v => v.nombre), 'Oficina'].map(x => `<option value="${esc(x)}">`).join('')}</datalist></div>`;
  const d = dialogo(`<h2>Registrar producto</h2><p class="gris">Con el nombre basta. Al guardar sale su QR.</p>
    ${campo('nombre', 'Nombre del producto', 'maxlength="120" autofocus placeholder="Salsa picante 250 ml"')}
    ${porBodega}
    <div class="dos-campos">
      ${verPrecio() ? campo('precio', 'Precio de venta', 'inputmode="decimal"') : ''}<label class="campo">Proveedor<select name="proveedorId">${opcion('', 'Sin proveedor', '')}${S.E.proveedores.map(v => opcion(v.id, v.nombre, '')).join('')}</select></label></div>
    <details class="mas"><summary>Más datos (opcional)</summary><div class="dos-campos">
      ${campo('codigo', 'Código propio')}${campo('unidad', 'Se cuenta por', 'value="unidad"')}${campo('empaque', 'Viene en', 'value="caja" maxlength="20"')}${campo('trae', '¿Cuántas trae?', 'inputmode="decimal" placeholder="12"')}${plata ? campo('costo', 'Costo', 'inputmode="decimal"') : ''}${campo('minimo', 'Avísame cuando queden', 'inputmode="decimal"')}
      ${campo('vence', 'Vence', 'type="date"')}${campo('lote', 'Lote')}${S.E.campos.map((c, i) => campo('c' + i, esc(c))).join('')}
      ${campo('campoNombre', 'Otro dato (nombre)', 'maxlength="40" placeholder="Ingredientes, medida, talla…"')}${campo('campoValor', 'Otro dato (valor)', 'maxlength="120"')}</div></details>
    <label class="pr-foto-pon suelta">${CAMARA}<span>Foto (opcional)</span><input type="file" accept="image/*" data-foto-alta hidden></label>
    <label class="op-linea"><input type="checkbox" name="otro"${seguir ? ' checked' : ''}> Registrar otro después</label>`, 'Guardar', async f => {
    const campos = Object.fromEntries(S.E.campos.map((c, i) => [c, f['c' + i].value]));
    if (f.campoNombre.value.trim()) campos[f.campoNombre.value.trim()] = f.campoValor.value;
    const existencias = Object.fromEntries(V.bodegas.map((b, i) => [b, f['n' + i]?.value.trim() ?? '']).filter(([, n]) => n !== ''));
    const viene = modo === 'llega' && (cuenta || avisa) && Object.keys(existencias).length ? { de: f.de.value, llega: f.llega.value } : null;
    const r = await hacer('guardarProducto', { id: null, nombre: f.nombre.value, codigo: f.codigo.value, unidad: f.unidad.value, costo: f.costo?.value, precio: f.precio?.value, minimo: f.minimo.value,
      proveedorId: f.proveedorId.value, campos, existencias, viene, vence: f.vence.value, lote: f.lote.value.trim(), empaque: f.empaque.value, trae: f.trae.value,
      lugares: Object.fromEntries(V.bodegas.map((b, i) => [b, f['l' + i].value.trim()]).filter(([, l]) => l)) });
    if (r.error) return r.error;
    if (foto) {
      const nombre = 'f' + Date.now().toString(36) + 'p';
      if (await guardarFoto(nombre, foto)) await hacer('ponerFoto', { id: r.id, foto: nombre });
    }
    const otro = f.otro.checked;
    avisar(viene ? 'Guardado. Va en camino: se suma cuando lo reciban.' : otro ? `Guardado: ${producto(r.id).nombre}. Ya tiene su QR.` : 'Guardado. Este es su QR.');
    setTimeout(() => { if (otro) registrarProducto(true); else location.hash = 'p/' + producto(r.id).qr; }, 60);
    return null;
  }, 'ancha');
  const f = $('form', d).elements;
  const ponerModo = nuevo => {
    modo = nuevo;
    $('#pb-titulo', d).textContent = !cuenta && !avisa ? '¿Dónde está en cada bodega?' : modo === 'llega' ? '¿Cuánto va a llegar a cada bodega?' : '¿Cuánto hay en cada bodega?';
    $('#pb-llega', d).hidden = modo !== 'llega' || (!cuenta && !avisa);
    $$('[data-modo]', d).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
    if (modo === 'llega' && !f.de.value) f.de.value = S.E.proveedores.find(v => v.id === f.proveedorId.value)?.nombre ?? '';
  };
  al('[data-modo]', 'click', ev => ponerModo(ev.currentTarget.dataset.modo), d);
  ponerModo(modo);
  al('[data-foto-alta]', 'change', async ev => {
    const archivo = ev.target.files[0], rotulo = ev.target.previousElementSibling;
    if (!archivo) return;
    try { foto = await reducir(archivo, 600); rotulo.textContent = 'Foto lista · tocar para cambiar'; } catch (_) { $('.error', d).textContent = 'No pude abrir esa foto.'; }
  }, d);
  $('[name=nombre]', d).focus();
}

// ---------- datos de un producto ----------
export function fichaDatos(id) {
  if (!id) return registrarProducto();
  const V = mia(), p = producto(id), edita = puede('productos'), plata = puede('plata');
  const visto = p ? V.productos.find(x => x.id === id) : null;
  const apartados = p ? V.apartados.filter(a => a.productoId === id) : [];
  const ventas = p && verPrecio() ? V.ventas.filter(v => v.productoId === id).slice(-6).reverse() : [];
  const historial = p ? V.movimientos.filter(m => m.productoId === id).slice(-15).reverse() : [];
  const campo = (nombre, rotulo, valor, extra = '') => `<label class="campo">${rotulo}<input name="${nombre}" value="${esc(valor)}" autocomplete="off" ${extra}${edita ? '' : ' disabled'}></label>`;
  const existencias = p ? `<div class="ancho"><table><thead><tr><th>Bodega</th><th class="n">Existencia</th><th class="n">Apartado</th><th class="n">Disponible</th><th class="n">En camino</th></tr></thead><tbody>${V.bodegas.map(b => `<tr><td>${esc(b)}</td><td class="n">${visto.stock[b] ?? 0}</td><td class="n">${L.apartado(S.E, id, b)}</td><td class="n"><b>${L.vendible(S.E, p, b, hoy())}</b></td><td class="n">${L.enCamino(S.E, id, b)}</td></tr>`).join('')}</tbody></table></div>
    <p>${puede('vender') ? '<button type="button" class="enlace" data-vender>+ Registrar venta</button> ' : ''}${puede('mover') ? '<button type="button" class="enlace" data-mover>+ Registrar movimiento</button>' : ''}</p>
    ${apartados.length ? `<h2>Apartados</h2><ul class="lista">${apartados.map(a => `<li>${a.cantidad} en ${esc(a.bodega)} para <b>${esc(a.para)}</b> ${puede('mover') ? `<button type="button" class="enlace" data-entregar="${a.id}">Entregar</button> <button type="button" class="enlace" data-liberar="${a.id}">Liberar</button>` : ''}</li>`).join('')}</ul>` : ''}
    ${ventas.length ? `<h2>Últimas ventas</h2><ul class="lista">${ventas.map(v => `<li><small>${esc(v.fecha)} ${esc(v.hora)}</small> <span${v.anulada ? ' class="tachado"' : ''}>${esc(v.quien)}: ${v.cantidad} en ${esc(v.bodega)} a ${dinero(v.precio)}</span> ${v.anulada ? `<span class="malo">Anulada por ${esc(v.anulada.quien)}</span>` : puede('ajustar') ? `<button type="button" class="enlace" data-anular="${v.id}">Anular</button>` : ''}</li>`).join('')}</ul>` : ''}
    <h2>Historial</h2><ul class="lista">${historial.map(filaMovimiento).join('') || '<li class="gris">Sin movimientos todavía.</li>'}</ul>` : '';
  const datos = `${campo('nombre', 'Nombre', p?.nombre ?? '', 'maxlength="120"')}
    <div class="dos-campos">${campo('codigo', 'Código', p?.codigo ?? '')}${campo('unidad', 'Unidad', p?.unidad ?? 'unidad')}
    ${plata ? campo('costo', 'Costo', p?.costo ?? '', 'inputmode="decimal"') : ''}${verPrecio() ? campo('precio', 'Precio de venta', p?.precio || '', 'inputmode="decimal"') : ''}${campo('minimo', 'Mínimo por bodega', p?.minimo ?? '', 'inputmode="decimal"')}
    <label class="campo">Proveedor<select name="proveedorId"${edita ? '' : ' disabled'}>${opcion('', 'Sin proveedor', p?.proveedorId ?? '')}${S.E.proveedores.map(v => opcion(v.id, v.nombre, p?.proveedorId ?? '')).join('')}</select></label>
    ${campo('empaque', 'Viene en', p?.empaque?.nombre ?? 'caja', 'maxlength="20"')}${campo('trae', '¿Cuántas trae?', p?.empaque?.trae ?? '', 'inputmode="decimal"')}
    ${S.E.campos.map((c, i) => campo('c' + i, esc(c), p?.campos[c] ?? '')).join('')}</div>
    <p class="rotulo">Dónde está</p><div class="dos-campos">${V.bodegas.map((b, i) => campo('l' + i, `En ${esc(b)}`, L.lugarDe(p, b), 'maxlength="40" placeholder="Estante o pasillo"')).join('')}</div>
    ${edita ? '<div class="dos-campos"><label class="campo">Campo propio nuevo<input name="campoNombre" placeholder="Talla, color, serie…" maxlength="40"></label><label class="campo">Valor<input name="campoValor" maxlength="120"></label></div>' : ''}
    ${p && puede('productos') && !yo().bodegas ? '<p><button type="button" class="enlace peligro" data-borrar-producto>Borrar este producto</button></p>' : ''}
    ${!p && puede('mover') ? `<div class="dos-campos"><label class="campo">Cantidad inicial (opcional)<input name="inicial" inputmode="decimal" autocomplete="off"></label><label class="campo">En la bodega<select name="inicialBodega">${V.bodegas.map(b => opcion(b, b)).join('')}</select></label></div>` : ''}`;
  const d = dialogo(`<h2>${p ? esc(p.nombre) : 'Nuevo producto'}</h2>${p ? `${bloqueFoto(p)}${fraseAlcance(p, V.bodegas)}<p><a class="enlace" href="#p/${esc(p.qr)}" data-ir-ficha>Ver su ficha y su QR →</a></p>` : ''}${existencias}${p ? bloqueLotes(p, 8) : ''}${p ? '<h2>Datos</h2>' : ''}${datos}`, edita ? 'Guardar' : null, async f => {
    const inicial = f.inicial?.value.trim() ?? '';
    if (inicial && !(L.numero(inicial) >= 0)) return 'La cantidad inicial no es un número.';
    const campos = Object.fromEntries(S.E.campos.map((c, i) => [c, f['c' + i].value]));
    if (f.campoNombre.value.trim()) campos[f.campoNombre.value.trim()] = f.campoValor.value;
    const r = await hacer('guardarProducto', { id, nombre: f.nombre.value, codigo: f.codigo.value, unidad: f.unidad.value, costo: f.costo?.value, precio: f.precio?.value, minimo: f.minimo.value,
      proveedorId: f.proveedorId.value, campos, inicial, inicialBodega: f.inicialBodega?.value, empaque: f.empaque.value, trae: f.trae.value,
      lugares: Object.fromEntries(V.bodegas.map((b, i) => [b, f['l' + i].value])) });
    if (r.error) return r.error;
    avisar('Producto guardado');
    return null;
  }, 'ancha');
  al('[data-ir-ficha]', 'click', () => d.close(), d);
  if (p) conectarFoto(d, id, () => fichaDatos(id));
  al('[data-borrar-producto]', 'click', () => borrarProducto(id), d);
  conectarLotes(d, () => fichaDatos(id));
  al('[data-mover]', 'click', () => movimiento(id, V.bodegas[0]), d);
  al('[data-vender]', 'click', () => movimiento(id, V.bodegas[0], 'venta'), d);
  al('[data-anular]', 'click', ev => anularConMotivo(ev.currentTarget.dataset.anular, () => fichaDatos(id)), d);
  al('[data-entregar]', 'click', ev => entregar(ev.currentTarget.dataset.entregar, id), d);
  al('[data-liberar]', 'click', ev => accion('liberarApartado', ev.currentTarget.dataset.liberar, id), d);
}
function borrarProducto(id) {
  const p = producto(id), hay = L.total(p);
  dialogo(`<h2>Borrar ${esc(p.nombre)}</h2><p>Sale de tus listas. Las ventas y pedidos de antes siguen diciendo su nombre.${hay ? ` Tiene <b>${num(hay)}</b> en existencia: también se quitan.` : ''}</p>`, 'Borrar', async () => {
    const { error } = await hacer('borrarProducto', { id });
    if (error) return error;
    avisar('Producto borrado');
    if (location.hash.startsWith('#p/')) location.hash = 'productos';
    return null;
  });
}

function bodegas() {
  const d = dialogo(`<h2>Bodegas y sucursales</h2><ul class="bodegas-lista">${S.E.bodegas.map(b => `<li><b>${esc(b)}</b>
      <button type="button" class="enlace" data-renombrar="${esc(b)}">Cambiar nombre</button><button type="button" class="enlace peligro" data-borrar-bodega="${esc(b)}">Borrar</button></li>`).join('')}</ul>
    <label class="campo">Agregar otra<input name="nombre" maxlength="40" autocomplete="off" placeholder="Bodega Norte, Obra 3, Camión…"></label>`, 'Agregar',
    async f => (await hacer('agregarBodega', { nombre: f.nombre.value })).error);
  al('[data-renombrar]', 'click', ev => {
    const bodega = ev.currentTarget.dataset.renombrar;
    dialogo(`<h2>Cambiar el nombre de ${esc(bodega)}</h2><label class="campo">Nombre nuevo<input name="nombre" maxlength="40" autocomplete="off" value="${esc(bodega)}"></label>`, 'Guardar', async f => {
      const { error } = await hacer('renombrarBodega', { bodega, nombre: f.nombre.value });
      if (!error) avisar('Nombre cambiado');
      return error;
    });
  }, d);
  al('[data-borrar-bodega]', 'click', ev => {
    const bodega = ev.currentTarget.dataset.borrarBodega;
    dialogo(`<h2>Borrar ${esc(bodega)}</h2><p>Solo se puede si está vacía, sin ventas y sin nadie asignado.</p>`, 'Borrar', async () => {
      const { error } = await hacer('borrarBodega', { bodega });
      if (!error) avisar('Bodega borrada');
      return error;
    });
  }, d);
}

function entregar(apartadoId, productoId) {
  const a = S.E.apartados.find(a => a.id === apartadoId), p = producto(productoId);
  dialogo(`<h2>Entregar a ${esc(a.para)}</h2><p>${a.cantidad} de ${esc(p.nombre)} desde ${esc(a.bodega)}.</p>
    ${a.clienteId ? `<p class="gris">Es el pedido de un cliente: queda como venta${a.pago === 'credito' ? ' a crédito' : ''}. Si debe, revísalo en Clientes.</p>` : p.precio ? `<label class="casilla"><input type="checkbox" name="venta" checked> Cuenta como venta${verPrecio() ? ` (${dinero(a.cantidad * p.precio)})` : ''}</label>` : ''}`, 'Entregar', async f => {
    const { error } = await hacer('entregarApartado', { id: apartadoId, precio: f.venta?.checked ? p.precio : null });
    if (!error) setTimeout(() => fichaDatos(productoId));
    return error;
  });
}
async function accion(nombre, apartadoId, productoId) {
  const { error } = await hacer(nombre, { id: apartadoId });
  if (error) return avisar(error);
  repintar(); fichaDatos(productoId);
}

// ---------- conteo ----------
function vistaConteo() {
  const b = S.ver.conteo, V = mia();
  return `<h1>Conteo en ${esc(b)}</h1><p class="gris">Anota lo que cuentes. No se muestra lo que dice el sistema, para contar sin guiarse. Lo que dejes en blanco no se toma.</p>
    <form id="conteo"><div class="ancho"><table><thead><tr><th>Lugar</th><th>Producto</th><th class="extra">Código</th><th class="n">Cajas</th><th class="n">Sueltas</th></tr></thead><tbody>
    ${L.porLugar(V.productos.filter(p => b in p.stock), b).map(p => `<tr><td>${esc(L.lugarDe(p, b) || '—')}</td><td>${esc(p.nombre)}${L.trae(p) ? ` <small class="gris">${esc(p.empaque.nombre)} de ${num(L.trae(p))}</small>` : ''}</td><td class="extra">${esc(p.codigo)}</td>
      <td class="n">${L.trae(p) ? `<input name="c:${p.id}" inputmode="decimal" autocomplete="off" aria-label="Cajas de ${esc(p.nombre)}">` : ''}</td><td class="n"><input name="${p.id}" inputmode="decimal" autocomplete="off" aria-label="Contado de ${esc(p.nombre)}"></td></tr>`).join('')}</tbody></table></div>
    <div class="barra"><button class="btn">Guardar conteo</button><button type="button" class="btn-linea" id="cancelar-conteo">Cancelar</button></div></form>`;
}

export function conectarProductos() {
  al('[data-pmodo]', 'click', ev => { S.ver.pModo = ev.currentTarget.dataset.pmodo; S.pintar(); });
  al('.mas-menu button', 'click', ev => { const m = ev.currentTarget.closest('details'); if (m) m.open = false; });
  if (!S.ver.conteo && S.ver.pModo === 'vencimientos') return conectarVencimientos();
  if (!S.ver.conteo && S.ver.pModo !== 'inventario') return conectarConsulta();
  al('#busca', 'input', ev => { S.ver.busca = ev.target.value; const pos = ev.target.selectionStart; S.pintar(); const c = $('#busca'); c.focus(); c.setSelectionRange(pos, pos); });
  // Tocar un filtro puesto lo quita.
  al('[data-f]', 'click', ev => { const { f, v } = ev.currentTarget.dataset; S.ver[f] = S.ver[f] === v ? '' : v; S.pintar(); });
  al('[data-orden]', 'click', ev => {
    const col = ev.currentTarget.dataset.orden;
    // Primer toque: nombres de la A a la Z, cantidades de mayor a menor y lo que antes se acaba; el segundo, al revés.
    S.ver.oDir = S.ver.oCol === col ? -S.ver.oDir : col === 'nombre' || col === 'alcanza' ? 1 : -1;
    S.ver.oCol = col; S.pintar();
  });
  al('[data-todos]', 'click', () => { S.ver.marca = ''; S.ver.rota = ''; S.pintar(); });
  al('[data-sel]', 'change', ev => { S.ver[ev.currentTarget.dataset.sel] = ev.currentTarget.value; S.pintar(); });
  ponerFotos($('.productos'));
  al('.productos [data-fila]', 'click', ev => {
    const id = ev.currentTarget.dataset.fila;
    if (!ancho()) return fichaDatos(id);
    S.ver.sel = id;
    for (const f of $$('.productos [data-fila]')) f.setAttribute('aria-selected', f.dataset.fila === id);
    const ficha = $('.pr-detalle');
    ficha.innerHTML = detalle(producto(id), S.ver.filtroBodega);
    conectarDetalle(ficha);
  });
  if ($('.pr-detalle')) conectarDetalle($('.pr-detalle'));
  al('#nuevo-movimiento', 'click', () => movimiento('', S.ver.filtroBodega));
  al('#nueva-venta', 'click', () => movimiento('', S.ver.filtroBodega, 'venta'));
  al('#nuevo-producto', 'click', () => fichaDatos(null));
  al('#etiquetas', 'click', () => {
    const vistos = $$('.productos [data-ficha-producto]').map(b => producto(b.dataset.fichaProducto));   // las que se están viendo
    if (vistos.length) pedirCopias(vistos); else avisar('No hay productos en la lista.');
  });
  al('#nueva-bodega', 'click', bodegas);
  al('#historial', 'click', () => {
    if (puede('plata') || puede('ajustar')) { location.hash = 'historial'; return; }
    dialogo(`<h2>Historial</h2><ul class="lista">${mia().movimientos.slice(-100).reverse().map(filaMovimiento).join('') || '<li class="gris">Sin movimientos.</li>'}</ul>`, null, null, 'ancha');
  });
  al('#contar', 'click', () => {
    const V = mia();
    if (V.bodegas.length === 1) { S.ver.conteo = V.bodegas[0]; return S.pintar(); }
    dialogo(`<h2>¿Qué bodega vas a contar?</h2><label class="campo">Bodega<select name="bodega">${V.bodegas.map(b => opcion(b, b, S.ver.filtroBodega)).join('')}</select></label>`, 'Empezar', f => { S.ver.conteo = f.bodega.value; return null; });
  });
  al('#cancelar-conteo', 'click', () => { S.ver.conteo = null; S.pintar(); });
  al('#conteo', 'submit', async ev => {
    ev.preventDefault();
    const boton = $('.barra .btn', ev.target);
    if (boton.disabled) return;
    const escrito = Object.fromEntries($$('input', ev.target).map(i => [i.name, i.value])), conteos = {};
    for (const [nombre, valor] of Object.entries(escrito)) {
      if (nombre.startsWith('c:')) continue;
      const cajas = escrito['c:' + nombre] ?? '';
      if (cajas.trim() === '') { conteos[nombre] = valor; continue; }
      const u = L.aUnidades(producto(nombre), cajas, valor);
      if (u.error) return avisar(`${producto(nombre).nombre}: ${u.error}`);
      conteos[nombre] = String(u.n);
    }
    boton.disabled = true;
    const r = await hacer('contar', { bodega: S.ver.conteo, conteos });
    if (r.error) { boton.disabled = false; return avisar(r.error); }
    S.ver.conteo = null; repintar();
    avisar(!r.distintos ? 'Conteo guardado: todo cuadra.' : r.corregido ? `Conteo guardado: ${r.distintos} ${r.distintos === 1 ? 'corregido' : 'corregidos'}. El encargado lo ve.` : `Conteo guardado: ${r.distintos} sin cuadrar. Salen en Resumen, por atender.`);
  });
}
