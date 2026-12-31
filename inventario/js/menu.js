// La barra lateral: contraer, cajón en el celular, cuenta y el botón «+ Registrar».
import { S, $, $$, al, esc, yo, puede, dialogo, esTelefono } from './ui.js?v=115';

// [grupo, [título, una línea, sección, botón de esa sección que hace el trabajo, permiso]]
/** «avisa»: quien no pide al proveedor, y por eso le escribe al encargado. */
const le = permiso => !permiso || (permiso === 'avisa' ? !puede('pedir') && !puede('enviar') : puede(permiso));
const REGISTRAR = [
  ['Vender y mover', [
    ['Cliente nuevo', 'Su WhatsApp y correo para escribirle.', 'clientes', '#nuevo-cliente', 'vender'],
    ['Cotización', 'Precios para un cliente, sin mover inventario.', 'clientes', '#nueva-cotizacion', 'vender'],
    ['Pedido de cliente', 'Al contado o fiado. Avisa si debe.', 'clientes', '#nuevo-encargo', 'vender'],
    ['Registrar venta', 'Descuenta de la bodega que vendió.', 'productos', '#nueva-venta', 'vender'],
    ['Mover mercancía', 'Pasar de una bodega a otra, o anotar una entrada o salida.', 'productos', '#nuevo-movimiento', 'mover'],
    ['Contar una bodega', 'Anota lo que hay y compara con el sistema.', 'productos', '#contar', 'mover'],
  ]],
  ['Plata', [
    ['Anotar un gasto', 'Luz, alquiler, gasolina, salarios…', 'bancos', '[data-anotar="gasto"]', 'plata'],
  ]],
  ['Avisar', [
    ['Avisar una entrega', 'Dile a una bodega lo que va en camino.', 'entregas', '#avisar-entrega', 'enviar'],
    ['Mensaje al encargado', 'Se está acabando algo, o lo que quieras avisar.', 'bodega', '#b-mensaje', 'avisa'],
    ['Reportar un problema', 'Algo dañado, que falta o que pasó en bodega. Con fotos.', 'incidentes', '#reportar', null],
  ]],
  ['Agregar', [
    ['Producto nuevo', 'Con su código, precio y mínimo.', 'productos', '#nuevo-producto', 'productos'],
    ['Proveedor', 'Para pedirle desde aquí.', 'pedidos', '#nuevo-proveedor', 'enviar'],
    ['Invitar persona', 'Le das rango y bodegas.', 'equipo', '#invitar', 'equipo'],
  ]],
  ['Importar', [
    ['Productos', 'Excel, CSV, Word o una lista pegada.', 'productos', '[data-importar="productos"]', 'importar'],
    ['Ventas', 'De tu caja o tu punto de venta.', 'tablero', '[data-importar="ventas"]', 'importar'],
  ]],
];

/** Va a la sección y aprieta su botón, para no tener dos formas de hacer lo mismo. */
export function ir(seccion, boton) {
  const apretar = () => $(boton, $('#vista'))?.click();
  S.ver.importa = null;
  if (seccion === 'productos') S.ver.pModo = 'inventario';
  if (seccion === 'pedidos') S.ver.pTab = 'proveedores';
  if (location.hash === '#' + seccion) { S.pintar(); apretar(); }
  else { addEventListener('hashchange', apretar, { once: true }); location.hash = seccion; }
}

function registrar() {
  cerrar();
  const grupos = REGISTRAR.map(([grupo, cosas]) => [grupo, cosas.filter(c => le(c[4]) && !enlace(c[2])?.hidden)]).filter(([, cosas]) => cosas.length);
  const d = dialogo(`<h2>Registrar</h2>${grupos.length ? `<div class="grupos">${grupos.map(([grupo, cosas]) => `<section><h3>${grupo}</h3><div class="opciones">${cosas.map(([t, linea, seccion, boton]) =>
    `<button type="button" data-ir="${seccion}" data-boton='${boton}'><b>${t}</b><span>${linea}</span></button>`).join('')}</div></section>`).join('')}</div>` : '<p class="gris">Tu rango solo deja ver.</p>'}`, null, null, grupos.length > 1 ? 'grupos-dialogo' : '');
  al('[data-ir]', 'click', ev => { const { ir: seccion, boton } = ev.currentTarget.dataset; d.close(); ir(seccion, boton); });
}

const cerrar = () => { document.body.classList.remove('menu-abierto'); for (const d of $$('.cuenta, .mas-menu')) d.open = false; };

// ---------- celular: el avatar es «mi cuenta»; «Más» es para ir a las secciones ----------
/** Los mismos botones de la cuenta del menú, en su propia ventana. */
function miCuenta() {
  cerrar();
  const nube = document.body.classList.contains('nube'), bodegas = yo().bodegas;
  const boton = id => `<button type="button" class="btn-linea" data-cuenta-de="${id}">${esc($('#' + id).textContent)}</button>`;
  const d = dialogo(`<div class="mi-cuenta"><i aria-hidden="true">${esc($('#avatar').textContent)}</i><div><h2>${esc(yo().nombre)}</h2><p class="gris">${esc($('#mi-rango').textContent)}</p></div></div>
    <p class="gris">${bodegas ? `Tus bodegas: ${esc(bodegas.join(', '))}` : 'Ves todas las bodegas.'}</p>
    ${nube ? '' : `<label class="campo">Ver como<select name="como">${$('#como').innerHTML}</select></label>`}
    <div class="cuenta-opciones">${boton('tema')}${nube ? boton('salir') : boton('empezar') + boton('reiniciar')}${document.body.classList.contains('web') ? '<a class="btn-linea a-la-web" href="/enlaza-inventario/">Volver a enlazastudio.com</a>' : ''}</div>`, null);
  if (!nube) {
    const como = $('[name="como"]', d);
    como.value = $('#como').value;
    como.addEventListener('change', () => { $('#como').value = como.value; d.close(); $('#como').dispatchEvent(new Event('change')); });
  }
  al('[data-cuenta-de]', 'click', ev => {
    const id = ev.currentTarget.dataset.cuentaDe;
    if (id === 'reiniciar') d.close();
    $('#' + id).click();
    if (id === 'tema') ev.currentTarget.textContent = $('#tema').textContent;
  }, d);
}

// ---------- celular: barra de abajo con lo que más se usa ----------
const CORTOS = { resumen: 'Inicio', bodega: 'Bodega', productos: 'Productos', pedidos: 'Pedidos', entregas: 'Entregas', clientes: 'Cobros', incidentes: 'Reportes' };
const enlace = n => $(`.lado nav a[href="#${n}"]`);

/** Se arma con los mismos enlaces del menú, así los permisos, los dibujos y los avisos son uno solo. */
export function pintarPestanas(actual) {
  const hay = n => n && enlace(n) && !enlace(n).hidden;
  // quien trabaja en bodega tiene su modo a un toque: en el teléfono es su inicio; en la tableta, junto al Resumen
  const fijas = puede('plata') ? ['resumen', 'productos'] : esTelefono() ? ['bodega', 'productos'] : ['resumen', 'bodega'];
  const tercera = [puede('plata') || puede('enviar') ? 'pedidos' : '', 'entregas', 'clientes', 'incidentes'].find(hay);
  const usadas = [...fijas, tercera];
  const tab = n => `<a href="#${n}"${n === actual ? ' aria-current="page"' : ''}>${$('svg', enlace(n)).outerHTML}<span>${CORTOS[n]}</span><em>${$('em', enlace(n))?.textContent ?? ''}</em></a>`;
  const quedanAvisos = $$('.lado nav a').some(a => !a.hidden && !usadas.includes(a.hash.slice(1)) && $('em', a)?.textContent);
  const anota = !$('.lado .registrar').hidden;
  $('.pestanas').innerHTML = fijas.map(tab).join('')
    + (anota ? '<button type="button" class="mas-grande" data-anotar-movil aria-label="Registrar"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></i></button>' : '')
    + (tercera ? tab(tercera) : '')
    + `<button type="button" data-mas${usadas.includes(actual) ? '' : ' aria-current="page"'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg><span>Más</span><em class="punto">${quedanAvisos ? ' ' : ''}</em></button>`;
  const a = enlace(actual);
  $('#titulo-movil').textContent = a ? ($('.l-movil', a) ?? $('span', a)).textContent : actual === 'ficha' ? 'Producto' : 'Importar';
  $('#yo-movil').textContent = $('#avatar').textContent;
  $('#barra-pantalla').textContent = $('#titulo-movil').textContent;
}

// ---------- menú en grupos: cada sección con sus vistas debajo ----------
let abierto = '', ultimo = null;
const vista = b => S.ver[b.dataset.k] ?? '';

/** Corre después de pintar: marca la vista en la que se está, suma los avisos del grupo y abre el que toca. */
function pintarGrupos() {
  const seccion = $('.lado nav a[aria-current]')?.hash.slice(1);
  for (const b of $$('.lado nav button[data-de]')) {
    const a = enlace(b.dataset.de), esta = b.dataset.de === seccion && vista(b) === b.dataset.v;
    b.hidden = a.hidden;
    b.toggleAttribute('aria-current', esta);
    if (esta) a.removeAttribute('aria-current');
  }
  const grupos = $$('.lado nav .g');
  for (const g of grupos) {
    const enlaces = $$('a', g), avisos = enlaces.reduce((t, a) => t + (a.hidden ? 0 : parseInt($('em', a)?.textContent, 10) || 0), 0);
    g.hidden = enlaces.every(a => a.hidden);
    $('.g-cab em', g).textContent = avisos || '';
    g.classList.toggle('actual', !!$('[aria-current]', g));
  }
  const actual = grupos.find(g => g.classList.contains('actual'))?.dataset.g ?? '';
  if (actual !== ultimo) abierto = ultimo = actual;
  abrirGrupo(abierto);
}

function abrirGrupo(cual) {
  abierto = cual;
  for (const g of $$('.lado nav .g')) {
    g.classList.toggle('abierto', g.dataset.g === cual);
    $('.g-cab', g).setAttribute('aria-expanded', g.dataset.g === cual);
  }
}

/** Ir a una vista: la deja escogida y abre su sección (o la vuelve a pintar si ya se está en ella). */
function irAVista(ev) {
  const el = ev.currentTarget, boton = el.tagName === 'BUTTON', seccion = el.dataset.de ?? el.hash.slice(1);
  const aqui = location.hash === '#' + seccion;
  // contando o revisando un archivo, apretar la misma sección no debe borrar lo escrito
  if (!boton && aqui && (S.ver.conteo || S.ver.importa?.seccion === seccion)) return;
  if (boton) { S.ver.importa = null; S.ver.conteo = null; }
  S.ver[el.dataset.k] = el.dataset.v;
  if (seccion === 'pedidos') { S.ver.pedido = null; S.ver.pVer = false; }
  cerrar();
  if (aqui) { ev.preventDefault(); S.pintar(); }
  else if (boton) location.hash = seccion;
}

/** Lo que cambia con quien mira: su nombre, sus iniciales y cuántas cosas tiene por atender. */
export function pintarMenu(rango, pendientes) {
  const nombre = yo().nombre;
  $('#mi-nombre').textContent = nombre.split(' ')[0];
  $('#mi-rango').textContent = `${rango} · ${S.E.empresa || 'demostración'}`;
  $('#avatar').textContent = nombre.split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase();
  $('#yo-barra').textContent = $('#avatar').textContent;
  $('#barra-empresa').textContent = S.E.empresa || 'Demostración';
  $('#por-atender').textContent = pendientes > 99 ? '99+' : pendientes || '';
  for (const b of $$('[data-registrar]')) b.hidden = !REGISTRAR.some(([, cosas]) => cosas.some(c => le(c[4])));
  queueMicrotask(pintarGrupos);
}

export function conectarMenu() {
  const chico = valor => {
    document.body.classList.toggle('lado-chico', valor);
    $('#contraer').setAttribute('aria-pressed', valor);
    $('#contraer').title = valor ? 'Abrir el menú' : 'Contraer el menú';
  };
  let guardado = false;
  try { guardado = localStorage.getItem('inventario-menu') === 'chico'; } catch (_) { /* sin almacenamiento */ }
  chico(guardado);
  $('#contraer').addEventListener('click', () => {
    const valor = !document.body.classList.contains('lado-chico');
    chico(valor);
    try { localStorage.setItem('inventario-menu', valor ? 'chico' : 'grande'); } catch (_) { /* sin almacenamiento */ }
    dispatchEvent(new Event('resize'));
  });
  al('[data-registrar]', 'click', registrar);
  const abrir = () => document.body.classList.toggle('menu-abierto');
  $('#yo-movil').addEventListener('click', miCuenta);
  $('#yo-barra').addEventListener('click', miCuenta);
  $('.pestanas').addEventListener('click', ev => {
    if (ev.target.closest('[data-anotar-movil]')) return registrar();
    if (ev.target.closest('[data-mas]')) return abrir();
    cerrar();
  });
  al('.lado nav a', 'click', cerrar);
  al('.lado nav [data-k]', 'click', irAVista);
  al('.lado nav .g-cab', 'click', ev => { const g = ev.currentTarget.parentElement.dataset.g; abrirGrupo(abierto === g ? '' : g); });
  $('#velo').addEventListener('click', cerrar);
  addEventListener('hashchange', cerrar);
  addEventListener('keydown', ev => { if (ev.key === 'Escape') cerrar(); });
  addEventListener('click', ev => { for (const d of $$('.cuenta[open], .mas-menu[open]')) if (!d.contains(ev.target)) d.open = false; });
}
