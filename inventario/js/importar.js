// Importar desde cada sección: se suelta lo que haya, se revisa en una hoja tipo Excel y solo entonces se guarda.
import * as L from './logica.js?v=119';
import * as D from './dinero.js?v=119';
import { leerArchivo, tablaDeTexto, filaTitulos, NECESITA_IA } from './leer.js?v=119';
import { S, $, al, esc, hoy, yo, repintar, avisar, hacer } from './ui.js?v=119';
import { fichaCuenta } from './bancos.js?v=119';

const MAXIMO = 20000, ALTO = 31;
const lista = texto => texto.split('\n').map(l => l.split('\t'));
const n = x => x.toLocaleString('en-US');
const opcion = (v, t, actual) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
const hace = dias => new Date(Date.parse(hoy()) - dias * 86400000).toISOString().slice(0, 10);

// ---------- qué se puede importar ----------
/** 10.000 filas como las de un Excel de verdad: con título arriba, repetidos y celdas mal escritas. */
function ejemploGrande() {
  const cosas = ['Filtro', 'Bujía', 'Correa', 'Pastillas de freno', 'Amortiguador', 'Bombillo', 'Manguera', 'Sensor', 'Empaque', 'Rodamiento'];
  const marcas = ['Norte', 'Andina', 'Delta', 'Istmo', 'Vega'];
  const filas = [['INVENTARIO GENERAL'], ['Descripción', 'Código', 'Exist Central', 'Exist Este', 'Costo', 'Precio venta', 'Marca']];
  for (let i = 1; i <= 10000; i++) {
    const costo = ((i * 37) % 900) / 10 + 1.5;
    filas.push([`${cosas[i % 10]} ${marcas[i % 5]} ${i}`, `X-${String(i).padStart(5, '0')}`, String((i * 13) % 200), String((i * 7) % 90), costo.toFixed(2), (costo * 1.6).toFixed(2), marcas[i % 5]]);
  }
  filas[40][4] = 'N/A'; filas[95][2] = 'poco'; filas[130][0] = ''; filas[210] = [...filas[209]];
  return filas;
}

/** Cada tipo dice cómo se adivinan sus columnas, cómo se revisa y cómo se guarda. */
const TIPOS = {
  extracto: {
    titulo: 'el estado de cuenta', uno: 'línea', varios: 'líneas', obligatorias: ['fecha'],
    pista: 'Fecha, descripción, débito, crédito…',
    ejemplo: () => lista(`Fecha\tDescripción\tDébito\tCrédito\n${hace(1)}\tCOMISION MANEJO DE CUENTA\t5.35\t\n${hace(1)}\tDEPOSITO YAPPY\t\t86.50\n${hace(2)}\tACH INTERNET DEL MES\t49.99\t`),
    adivinar: titulos => L.adivinarPor('extracto', titulos),
    opciones: () => [['fecha', 'Fecha'], ['texto', 'Descripción'], ['monto', 'Monto (+ entra, − sale)'], ['debito', 'Débito (sale)'], ['credito', 'Crédito (entra)']],
    porDefecto: () => ({ cuentaId: S.ver.bCuadre || S.E.bancos.find(c => c.tipo !== 'efectivo')?.id || S.E.bancos[0]?.id || '' }),
    defectos(a) {
      const c = D.cuenta(S.E, a.defecto.cuentaId), i = a.mapa.indexOf('fecha');
      const antes = c && i >= 0 ? a.filas.filter(f => { const dia = L.fechaISO(f[i]); return dia && dia < c.desde; }).length : 0;
      return `<label>De qué cuenta es <select data-defecto="cuentaId">${S.E.bancos.map(c => opcion(c.id, c.nombre, a.defecto.cuentaId)).join('')}</select></label>
        ${antes ? `<span class="antes-de">${esc(c.nombre)} empieza el ${esc(L.fechaLegible(c.desde))} y hay ${antes} ${antes === 1 ? 'línea' : 'líneas'} de antes. <button type="button" class="btn-linea mini" id="mover-inicio">Cambiar desde qué día</button></span>` : ''}`;
    },
    revisar(a) {
      const r = D.revisarExtracto(S.E, a.filas, a.mapa, a.defecto, hoy());
      if (!['monto', 'debito', 'credito'].some(c => a.mapa.includes(c))) r.falta = 'el monto (o las columnas de débito y crédito)';
      return r;
    },
    nota: 'Lo que coincida en monto y fecha con lo que ya anotaste se cuadra solo.',
  },
  productos: {
    titulo: 'productos', uno: 'producto', varios: 'productos', obligatorias: ['nombre'],
    pista: 'Producto, código, cantidad, costo…',
    ejemplo: () => lista('DESCRIP.\tCOD\tEXIST CENTRAL\tEXIST ESTE\tP. COSTO\tAÑO\nFiltro de aceite FO-212\tFO-212\t170\t190\t4.30\t2016-2024\nBujía iridium\tBJ-77\t220\t80\t6.90\t2018-2023\nAmortiguador delantero\tAM-31\t24\t10\t48\t2015-2020\nCorrea de tiempo\tCT-09\t35\t\t\t2014-2019\nBujía iridium\tBJ-77\t5\t\t6.90\t'),
    adivinar: titulos => L.adivinar(titulos, S.E.bodegas),
    opciones(actual, titulo) {
      const bodega = actual.startsWith('cantidad:') ? actual.slice(9) : S.E.bodegas[0], campo = actual.startsWith('campo:') ? actual.slice(6) : titulo;
      const cuanto = b => S.ver.archivo?.mapa.includes('bodega') ? 'Cantidad' : 'Cantidad en ' + b;
      return [['nombre', 'Nombre'], ['codigo', 'Código'], ['bodega', 'Bodega o sucursal'], ['proveedor', 'Proveedor'], ['costo', 'Costo'], ['precio', 'Precio de venta'], ['minimo', 'Mínimo'], ['unidad', 'Unidad'], ['vence', 'Vence'], ['lugar', 'Lugar en la bodega'], ['trae', 'Unidades por caja'],
        ...[...new Set([...S.E.bodegas, bodega])].map(b => ['cantidad:' + b, cuanto(b)]), ['campo:' + campo, 'Campo propio: ' + campo]];
    },
    revisar(a) {
      const r = L.revisar(a.filas, a.mapa, S.E.productos, a.titulos, S.E.bodegas);
      const malas = r.filas.filter(x => x.malas.length).length;
      r.vista = r.filas.map(x => x.estado === 'omitida' ? [x.motivo, 'ojo'] : x.estado === 'junta' ? ['Se junta', 'actualiza'] : x.malas.length ? ['Revisar', 'mal'] : x.estado === 'sinNombre' ? ['Sin nombre', 'mal'] : x.estado === 'repetido' ? ['Repetido', 'ojo']
        : x.sinCosto && x.estado === 'nuevo' ? ['Sin costo', 'ojo'] : x.estado === 'actualiza' ? ['Actualiza', 'actualiza'] : x.estado === 'vacia' ? ['Vacía', 'actualiza'] : ['Nuevo', 'nuevo']);
      r.cuentas = [['bien', r.listos.length - r.actualiza, 'nuevos'], ['gris', r.actualiza, r.actualiza === 1 ? 'actualiza lo que ya tienes' : 'actualizan lo que ya tienes'],
        ['ojo', r.repetidos, `${L.plural(r.repetidos, 'repetido')} (entra el primero)`], ['ojo', r.sinNombre, 'sin nombre (no entran)'], ['gris', r.juntas, 'que se juntan con su producto (otra bodega)'],
        ['ojo', r.omitidas, 'de títulos, totales o notas (no entran)'], ['ojo', r.bodegasNuevas.length, `${r.bodegasNuevas.length === 1 ? 'bodega nueva' : 'bodegas nuevas'}: ${r.bodegasNuevas.join(', ')}`], ['ojo', r.sinCosto, 'sin costo'], ['malo', malas, 'con un dato que no se entiende (en rojo, no se guarda)']];
      return r;
    },
    despues() { S.ver.busca = ''; S.ver.filtroBodega = ''; S.ver.marca = ''; },
  },
  proveedores: {
    titulo: 'proveedores', uno: 'proveedor', varios: 'proveedores', obligatorias: ['nombre', 'correo'],
    pista: 'Proveedor, contacto, correo, teléfono…',
    ejemplo: () => lista('Proveedor\tCorreo\tDías de entrega\nDistribuidora Sol\tventas@distribuidorasol.example\t4\nAceites del Valle\tpedidos@aceitesdelvalle.example\t2 días\nCartones del Istmo\tventas@cartonesdelistmo.example\t5\nSin correo S.A.\t\t3'),
    adivinar: titulos => L.adivinarPor('proveedores', titulos),
    opciones: () => [['nombre', 'Empresa'], ['contacto', 'Contacto'], ['correo', 'Correo'], ['telefono', 'Teléfono'], ['dias', 'Días que tarda'], ['notas', 'Notas']],
    revisar: a => L.revisarProveedores(a.filas, a.mapa, S.E.proveedores),
  },
  equipo: {
    titulo: 'personas al equipo', uno: 'invitación', varios: 'invitaciones', obligatorias: ['correo'], boton: 'Invitar', enBoton: ['persona', 'personas'],
    pista: 'Nombre, correo, rango, bodega…',
    ejemplo: () => lista('Nombre\tCorreo\tCargo\tSucursal\nJorge Mora\tjorge@tuempresa.com\tVendedor\tCentral\nLucía Paz\tlucia@tuempresa.com\tBodeguero\tEste, Oeste\nAna Ruiz\tana@tuempresa.com\tDueño\t\nPedro Gil\tpedro@tuempresa.com\t\t'),
    adivinar: titulos => L.adivinarPor('equipo', titulos),
    opciones: () => [['correo', 'Correo'], ['nombre', 'Nombre'], ['rango', 'Rango'], ['bodegas', 'Bodegas']],
    porDefecto: () => ({ rango: S.E.rangos.filter(r => !r.dueno && L.puedeAsignar(S.E, yo(), r)).sort((a, b) => a.permisos.length - b.permisos.length)[0]?.id ?? '', bodega: '' }),
    defectos: a => `<label>Si no dice rango <select data-defecto="rango">${S.E.rangos.filter(r => L.puedeAsignar(S.E, yo(), r)).map(r => opcion(r.id, r.nombre, a.defecto.rango)).join('')}</select></label>
      <label>Si no dice bodega <select data-defecto="bodega">${opcion('', 'Elige una', a.defecto.bodega)}${L.bodegasDe(S.E, yo()).map(b => opcion(b, b, a.defecto.bodega)).join('')}${yo().bodegas ? '' : opcion('*', 'Todas', a.defecto.bodega)}</select></label>`,
    revisar: a => L.revisarEquipo(S.E, yo(), a.filas, a.mapa, a.defecto),
    get nota() { return S.servidor ? 'Todavía no salen correos: quedan como invitaciones pendientes y en Equipo sacas el enlace de cada quien.' : 'En la demostración no sale ningún correo: quedan como invitaciones pendientes.'; },
  },
  ventas: {
    titulo: 'ventas', uno: 'venta', varios: 'ventas', obligatorias: ['fecha', 'cantidad'],
    pista: 'Fecha, código o producto, cantidad, precio, vendedor…',
    ejemplo: () => lista(`Fecha\tHora\tCódigo\tProducto\tCantidad\tPrecio unitario\tCajero\tSucursal\n${hace(1)}\t9:15\tFO-212\t\t4\t7.50\tCarlos\tCentral\n${hace(1)}\t2:40 pm\t\tBatería 12 V 70 Ah\t1\t\tDiana\tEste\n${hace(2)}\t11:05\tAC-20\t\t3\t24.50\tCarlos\t\n${hace(2)}\t16:20\tZZ-99\tAlgo que no existe\t1\t5\tAna\tCentral`),
    adivinar: titulos => L.adivinarPor('ventas', titulos),
    opciones: () => [['fecha', 'Fecha'], ['hora', 'Hora'], ['codigo', 'Código'], ['nombre', 'Producto'], ['cantidad', 'Cantidad'], ['precio', 'Precio de cada uno'], ['vendedor', 'Vendedor'], ['bodega', 'Bodega']],
    porDefecto: () => ({ bodega: S.E.bodegas.length === 1 ? S.E.bodegas[0] : '' }),
    defectos: a => `<label>Si no dice bodega <select data-defecto="bodega">${opcion('', 'Elige una', a.defecto.bodega)}${S.E.bodegas.map(b => opcion(b, b, a.defecto.bodega)).join('')}</select></label>`,
    revisar(a) {
      const r = L.revisarVentas(S.E, a.filas, a.mapa, a.defecto, hoy());
      if (!a.mapa.includes('codigo') && !a.mapa.includes('nombre')) r.falta = 'el producto (por código o por nombre)';
      return r;
    },
    nota: 'Las ventas importadas cuentan en el Tablero y el Historial, pero no restan existencia: tu inventario de hoy ya las tiene descontadas.',
  },
};
const tipo = () => TIPOS[S.ver.importa.tipo];

// ---------- IA (armada, sin conectar todavía) ----------
let ia = false;
async function preguntarIA() {
  try { const r = await fetch('ia/estado', { cache: 'no-store' }); ia = r.ok && (await r.json()).lista === true; } catch (_) { ia = false; }
  return ia;
}
const SIN_IA = 'Las fotos, los PDF y las listas sin columnas todavía no: quedan para cuando conectemos la IA.';
async function pedirIA(cuerpo) {
  if (!await preguntarIA()) throw new Error(SIN_IA);
  const r = await fetch('ia/leer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? 'La IA no respondió.');
  return j;
}
const enBase64 = blob => new Promise((ok, no) => {
  const l = new FileReader();
  l.onload = () => ok(l.result.slice(l.result.indexOf(',') + 1));
  l.onerror = () => no(l.error);
  l.readAsDataURL(blob);
});
/** Las fotos del celular pesan mucho: se achican antes de mandarlas. */
async function achicar(foto) {
  if (foto.size < 1.5e6) return foto;
  const img = await createImageBitmap(foto), f = Math.min(1, 2400 / Math.max(img.width, img.height));
  const lienzo = new OffscreenCanvas(Math.round(img.width * f), Math.round(img.height * f));
  lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
  return lienzo.convertToBlob({ type: 'image/jpeg', quality: .85 });
}
async function leerConIA(archivo, texto) {
  if (S.ver.importa.tipo !== 'productos') throw new Error('Para esto usa Excel, CSV, Word con tabla o pega la lista con sus columnas.');
  if (!await preguntarIA()) throw new Error(SIN_IA);
  if (texto !== undefined) return pedirIA({ modo: 'filas', nombre: archivo.name, texto });
  const esPdf = /\.pdf$/i.test(archivo.name), blob = esPdf ? archivo : await achicar(archivo);
  if (blob.size > (esPdf ? 20e6 : 4.5e6)) throw new Error('El archivo es muy pesado para la IA. Divídelo en partes.');
  return pedirIA({ modo: 'filas', nombre: archivo.name, tipo: esPdf ? 'application/pdf' : blob.type || 'image/jpeg', datos: await enBase64(blob) });
}

// ---------- entrada ----------
/** De aquí en adelante da igual de dónde vino: son filas, y la primera útil son los títulos. */
function tomar(nombre, filas, extra = {}) {
  filas = filas.filter(f => f.some(c => String(c ?? '').trim()));
  const i = filaTitulos(filas), ancho = filas.reduce((m, f) => Math.max(m, f.length), 0);
  if (filas.length - i < 2) return avisar('No encontré filas. Hace falta una fila de títulos y al menos una de datos.');
  if (filas.length - i - 1 > MAXIMO) return avisar(`Por ahora, hasta ${n(MAXIMO)} filas por archivo.`);
  const completa = f => Array.from({ length: ancho }, (_, c) => String(f[c] ?? '').trim());
  const titulos = completa(filas[i]);
  S.ver.archivo = { nombre, titulos, filas: filas.slice(i + 1).map(completa), mapa: tipo().adivinar(titulos), defecto: tipo().porDefecto?.() ?? {}, saltadas: i, solo: false, arriba: 0, izquierda: 0, ...extra };
  S.ver.leyendo = null;
  S.pintar();
}

async function abrirArchivo(archivo) {
  const esperar = t => { S.ver.leyendo = t; S.pintar(); };
  try {
    esperar(`Leyendo «${archivo.name}»…`);
    const r = await leerArchivo(archivo);
    if (r.ia) {
      if (NECESITA_IA.test(archivo.name)) esperar(`Revisando «${archivo.name}»…`);
      const leido = await leerConIA(archivo, r.texto);
      return tomar(archivo.name, [leido.columnas, ...leido.filas], { nota: leido.nota, porIA: true });
    }
    if (!r.hojas.length) throw new Error('Ese archivo está vacío.');
    const hoja = r.hojas.reduce((a, b) => b.filas.length > a.filas.length ? b : a);
    S.ver.leyendo = null;
    tomar(archivo.name, hoja.filas, r.hojas.length > 1 ? { hojas: r.hojas, hoja: hoja.nombre } : {});
    if (!S.ver.archivo) S.pintar();
  } catch (e) {
    S.ver.leyendo = null; S.pintar();
    avisar(e.message && !/^(Unexpected|JSON|Unsupported|Cannot)/.test(e.message) ? e.message : 'No pude leer ese archivo. Prueba con Excel o CSV, o pega la lista.');
  }
}
const salir = () => { S.ver.importa = null; S.ver.archivo = null; S.ver.leyendo = null; S.pintar(); };

// ---------- la hoja ----------
let revision = null, visibles = [], pintado = '';
const letra = i => (i >= 26 ? letra(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);

/** Los tipos sencillos dicen solo el estado de cada fila: aquí salen el rótulo y las cuentas. */
function revisar() {
  const a = S.ver.archivo, r = tipo().revisar(a);
  r.vista ??= r.filas.map(x => x.estado === 'noEntra' ? [x.motivo, 'mal'] : x.estado === 'repetido' ? [x.motivo, 'ojo'] : x.malas.length ? ['Revisar', 'ojo']
    : x.estado === 'actualiza' ? ['Actualiza', 'actualiza'] : x.estado === 'vacia' ? ['Vacía', 'actualiza'] : ['Nuevo', 'nuevo']);
  const de = (cuantos, uno, varios) => cuantos === 1 ? uno : varios;
  r.cuentas ??= [['bien', r.listos.length - r.actualiza, de(r.listos.length - r.actualiza, 'nuevo', 'nuevos')], ['gris', r.actualiza, de(r.actualiza, 'actualiza', 'actualizan') + ' lo que ya tienes'],
    ['ojo', r.repetidos, de(r.repetidos, 'ya estaba o está repetido', 'ya estaban o están repetidos')], ['malo', r.fuera, de(r.fuera, 'no entra', 'no entran') + ' (dice por qué en cada fila)']];
  const sinColumna = tipo().obligatorias.find(c => !a.mapa.includes(c));
  if (sinColumna) r.falta = 'la columna de ' + tipo().opciones('', '').find(([v]) => v === sinColumna)[1].toLowerCase();
  return r;
}
const conAviso = f => ['mal', 'ojo'].includes(revision.vista[f][1]) || revision.filas[f].malas.length > 0;
const resumenHoja = () => revision.falta ? `<span class="ojo">Indica cuál es ${esc(revision.falta)} (se elige encima de cada columna).</span>`
  : revision.cuentas.filter(c => c[1]).map(([clase, cuantos, que]) => `<span class="${clase}">${n(cuantos)} ${esc(que)}</span>`).join('') || '<span class="gris">No hay filas.</span>';
const textoBoton = () => `${tipo().boton ?? 'Importar'} ${n(revision.listos.length)} ${(tipo().enBoton ?? [tipo().uno, tipo().varios])[revision.listos.length === 1 ? 0 : 1]}`;
const puedeGuardar = () => !revision.falta && revision.listos.length > 0;

function fila(f) {
  const a = S.ver.archivo, malas = new Set(revision.filas[f].malas), [texto, tono] = revision.vista[f];
  return `<tr data-f="${f}"><th scope="row">${n(f + a.saltadas + 2)}</th><td class="estado ${tono}" title="${esc(texto)}">${esc(texto)}</td>${a.filas[f].map((v, c) => `<td contenteditable="plaintext-only" spellcheck="false" data-c="${c}"${malas.has(c) ? ' class="mala"' : a.mapa[c] ? '' : ' class="fuera"'}>${esc(v)}</td>`).join('')}<td class="quitar"><button type="button" data-quitar="${f}" aria-label="Quitar esta fila" title="Quitar esta fila">×</button></td></tr>`;
}
/** Solo se dibujan las filas que se ven: por eso 10.000 no traban la pantalla. */
function pintarFilas(siempre = false) {
  const caja = $('#excel');
  if (!caja) return;
  const desde = Math.max(0, Math.floor(caja.scrollTop / ALTO) - 10), hasta = Math.min(visibles.length, desde + Math.ceil(caja.clientHeight / ALTO) + 24);
  const clave = `${desde}-${hasta}`;
  if (!siempre && clave === pintado) return;
  pintado = clave;
  const hueco = filas => filas ? `<tr class="hueco" style="height:${filas * ALTO}px"><td></td></tr>` : '';
  $('tbody', caja).innerHTML = hueco(desde) + visibles.slice(desde, hasta).map(fila).join('') + hueco(visibles.length - hasta);
}
function calcular() {
  revision = revisar();
  visibles = [];
  revision.filas.forEach((_, f) => { if (!S.ver.archivo.solo || conAviso(f)) visibles.push(f); });
}
/** Después de editar una celda: cambia estados y cuentas sin redibujar (para no perder dónde se está). */
function actualizar() {
  const a = S.ver.archivo;
  revision = revisar();
  $('#cuentas').innerHTML = resumenHoja();
  const b = $('#confirmar-importar');
  b.textContent = textoBoton();
  b.disabled = !puedeGuardar();
  for (const tr of document.querySelectorAll('#excel tr[data-f]')) {
    const f = Number(tr.dataset.f), malas = new Set(revision.filas[f].malas), [texto, tono] = revision.vista[f], estado = tr.children[1];
    estado.className = 'estado ' + tono; estado.textContent = texto; estado.title = texto;
    for (const td of tr.querySelectorAll('[data-c]')) { const c = Number(td.dataset.c); td.className = malas.has(c) ? 'mala' : a.mapa[c] ? '' : 'fuera'; }
  }
}

function vistaHoja() {
  const a = S.ver.archivo, t = tipo();
  calcular();
  const anchos = a.mapa.map(d => d === 'nombre' || d === 'correo' ? 260 : 170), estado = S.ver.importa.tipo === 'productos' ? 96 : 170;
  return `<div class="pantalla">
    <div class="saludo"><h1>Revisa antes de importar</h1>
      <div class="filtros"><button type="button" class="btn-linea" id="cancelar-importar">Cancelar</button>
        <button type="button" class="btn" id="confirmar-importar"${puedeGuardar() ? '' : ' disabled'}>${textoBoton()}</button></div></div>
    <p class="gris">«${esc(a.nombre)}» · ${n(a.filas.length)} ${L.plural(a.filas.length, 'fila')}${a.saltadas ? ` · salté ${a.saltadas} de arriba que no eran datos` : ''}. Puedes corregir cualquier celda o quitar filas; nada se guarda hasta que lo confirmes.${t.nota ? ' ' + t.nota : ''}</p>
    ${a.porIA ? `<p class="aviso-ia">Esto lo leyó la IA y puede equivocarse: compáralo con tu original.${a.nota ? ' ' + esc(a.nota) : ''}</p>` : ''}
    <div class="revisa" id="cuentas">${resumenHoja()}</div>
    <div class="herramientas">
      <label class="casilla"><input type="checkbox" id="solo-avisos"${a.solo ? ' checked' : ''}> Ver solo las que tienen avisos</label>
      ${a.hojas ? `<label>Hoja <select id="otra-hoja">${a.hojas.map(h => opcion(h.nombre, h.nombre, a.hoja)).join('')}</select></label>` : ''}
      ${t.defectos ? `<span class="defectos">${t.defectos(a)}</span>` : ''}
      ${ia && S.ver.importa.tipo === 'productos' ? '<button type="button" class="enlace" id="columnas-ia">Que la IA revise las columnas</button>' : ''}</div>
    <div class="excel" id="excel"><table style="width:${48 + estado + anchos.reduce((s, x) => s + x, 0) + 40}px">
      <colgroup><col style="width:48px"><col style="width:${estado}px">${anchos.map(x => `<col style="width:${x}px">`).join('')}<col style="width:40px"></colgroup>
      <thead><tr class="letras"><th></th><th>Estado</th>${a.titulos.map((x, i) => `<th><b>${letra(i)}</b> ${esc(x || '(sin título)')}</th>`).join('')}<th></th></tr>
        <tr class="mapa"><th></th><th></th>${a.titulos.map((x, i) => `<th><select data-columna="${i}" aria-label="Qué es la columna ${letra(i)}">${opcion('', 'No importar', a.mapa[i])}${t.opciones(a.mapa[i], x || 'Columna ' + letra(i)).map(([v, r]) => opcion(v, r, a.mapa[i])).join('')}</select></th>`).join('')}<th></th></tr></thead>
      <tbody></tbody></table></div></div>`;
}

function vistaInicio() {
  const t = tipo(), productos = S.ver.importa.tipo === 'productos';
  return `<p><button type="button" class="enlace volver" id="cancelar-importar">← Volver</button></p>
    <h1>Importar ${t.titulo}</h1><p class="gris">Tal como lo tengas: no hace falta acomodarlo antes. Nada se guarda hasta que lo revises y lo confirmes.${t.nota ? ' ' + t.nota : ''}</p>
    ${S.ver.leyendo ? `<p class="aviso-ia" role="status">${esc(S.ver.leyendo)}</p>` : ''}
    <div class="soltar">
      <label class="zona" id="zona"><b>Suelta aquí tu archivo</b><span class="gris">o haz clic para elegirlo</span><span class="gris">Excel · CSV · Word · JSON</span><input type="file" id="archivo" accept=".xlsx,.xls,.ods,.csv,.tsv,.txt,.json,.docx,.doc,.pbix,.pdf,image/*"></label>
      <div><h2>O pega tu lista</h2><textarea id="pegado" placeholder="${esc(t.pista)}" aria-label="Lista pegada"></textarea>
        <div class="barra"><button type="button" class="btn" id="leer-pegado">Leer la lista</button><button type="button" class="btn-linea" id="usar-ejemplo">Probar con un ejemplo</button>${productos ? '<button type="button" class="btn-linea" id="usar-grande">Probar con 10,000 filas</button>' : ''}</div></div>
    </div>
    <p class="gris">${productos ? 'Las fotos y los PDF quedan para cuando conectemos la IA. ' : ''}¿Lo tienes en Power BI u otro sistema? Exporta la tabla a Excel o CSV y súbela aquí.</p>`;
}
export const vistaImportar = () => S.ver.archivo ? vistaHoja() : vistaInicio();

function conectarInicio() {
  al('#archivo', 'change', ev => ev.target.files[0] && abrirArchivo(ev.target.files[0]));
  al('#zona', 'dragover', ev => { ev.preventDefault(); ev.currentTarget.classList.add('encima'); });
  al('#zona', 'dragleave', ev => ev.currentTarget.classList.remove('encima'));
  al('#zona', 'drop', ev => { ev.preventDefault(); if (ev.dataTransfer.files[0]) abrirArchivo(ev.dataTransfer.files[0]); });
  al('#leer-pegado', 'click', async () => {
    const entrada = $('#pegado').value, filas = tablaDeTexto(entrada);
    if (filas.length && filas.some(f => f.length > 1)) return tomar('lista pegada', filas);
    if (!entrada.trim()) return avisar('Pega primero tu lista.');
    try {
      const leido = await leerConIA({ name: 'lista pegada' }, entrada);
      tomar('lista pegada', [leido.columnas, ...leido.filas], { nota: leido.nota, porIA: true });
    } catch (e) { avisar(e.message); }
  });
  al('#usar-ejemplo', 'click', () => tomar('ejemplo.xlsx', tipo().ejemplo()));
  al('#usar-grande', 'click', () => tomar('inventario grande de ejemplo.xlsx', ejemploGrande()));
}

function conectarHoja() {
  const a = S.ver.archivo, caja = $('#excel');
  caja.scrollTop = a.arriba; caja.scrollLeft = a.izquierda;
  pintarFilas(true);
  let pendiente = false;
  caja.addEventListener('scroll', () => {
    a.arriba = caja.scrollTop; a.izquierda = caja.scrollLeft;
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; pintarFilas(); });
  });
  const celda = ev => ev.target.closest('[data-c]');
  const cuerpo = $('tbody', caja);
  cuerpo.addEventListener('input', ev => { const td = celda(ev); if (td) { a.filas[td.parentElement.dataset.f][td.dataset.c] = td.textContent.trim(); a.cambiada = true; } });
  cuerpo.addEventListener('focusout', () => { if (a.cambiada) { a.cambiada = false; actualizar(); } });
  cuerpo.addEventListener('keydown', ev => {                       // Enter baja, como en Excel
    const td = celda(ev);
    if (!td || ev.key !== 'Enter') return;
    ev.preventDefault();
    const abajo = td.parentElement.nextElementSibling?.querySelector(`[data-c="${td.dataset.c}"]`);
    if (abajo) abajo.focus(); else td.blur();
  });
  cuerpo.addEventListener('click', ev => {
    const b = ev.target.closest('[data-quitar]');
    if (!b) return;
    a.filas.splice(Number(b.dataset.quitar), 1);
    calcular(); pintarFilas(true); actualizar();
  });
  al('[data-columna]', 'change', ev => { a.mapa[Number(ev.target.dataset.columna)] = ev.target.value; S.pintar(); });
  al('[data-defecto]', 'change', ev => { a.defecto[ev.target.dataset.defecto] = ev.target.value; S.pintar(); });
  al('#mover-inicio', 'click', () => fichaCuenta(a.defecto.cuentaId));
  al('#solo-avisos', 'change', ev => { a.solo = ev.target.checked; a.arriba = 0; S.pintar(); });
  al('#otra-hoja', 'change', ev => { const h = a.hojas.find(h => h.nombre === ev.target.value); tomar(a.nombre, h.filas, { hojas: a.hojas, hoja: h.nombre }); });
  al('#columnas-ia', 'click', async ev => {
    const boton = ev.currentTarget;
    boton.disabled = true; boton.textContent = 'La IA está revisando…';
    try {
      const r = await pedirIA({ modo: 'columnas', columnas: a.titulos, muestra: a.filas.slice(0, 25), bodegas: S.E.bodegas });
      const vale = /^(|nombre|bodega|codigo|proveedor|costo|precio|minimo|unidad|vence|lugar|trae|cantidad:.{1,40}|campo:.{1,40})$/;
      if (r.mapa?.length !== a.titulos.length || !r.mapa.every(d => vale.test(d))) throw new Error('La IA respondió algo que no entendí. Las columnas quedan como estaban.');
      a.mapa = r.mapa; S.pintar(); avisar('Columnas revisadas por la IA');
    } catch (e) { boton.disabled = false; boton.textContent = 'Que la IA revise las columnas'; avisar(e.message); }
  });
  al('#confirmar-importar', 'click', async ev => {
    const boton = ev.currentTarget;
    boton.disabled = true;
    const a = S.ver.archivo, seccion = S.ver.importa.seccion, t = tipo(), copia = S.servidor ? '' : JSON.stringify(S.E);
    const r = await hacer('importar', { tipo: S.ver.importa.tipo, filas: a.filas, mapa: a.mapa, titulos: a.titulos, defecto: a.defecto });
    if (r.error) { boton.disabled = false; return avisar(r.error); }
    t.despues?.();
    S.ver.importa = null; S.ver.archivo = null;
    repintar();
    S.ver.deshacer = { seccion, copia, texto: `Listo: ${r.cuantos}.` };
    S.pintar();
  });
}
export function conectarImportar() {
  al('#cancelar-importar', 'click', salir);
  return S.ver.archivo ? conectarHoja() : conectarInicio();
}
preguntarIA();
