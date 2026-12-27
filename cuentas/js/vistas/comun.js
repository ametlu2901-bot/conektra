// Lo que comparten las vistas de Enlaza Cuentas: el estado de la pantalla, los ayudantes ($, esc, dinero…), avisos, diálogos y campos, las rutas del menú.
import * as db from '../datos.js?v=97c99e08';
import { I } from '../iconos.js?v=08f49dad';

let numCampo = 0;
let numDialogo = 0;

export const $ = (s, c = document) => c.querySelector(s);
export const $$ = (s, c = document) => [...c.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const dinero = n => db.dineroTexto(n);
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
export const fechaCorta = f => new Date(f.length === 10 ? f + 'T00:00' : f).toLocaleDateString('es-PA', { day: 'numeric', month: 'short' });
export const hoyMes = () => db.hoyPanama().slice(0, 7);
export const nombreMes = m => { const t = new Date(m + '-01T00:00').toLocaleDateString('es-PA', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
export const mesSolo = m => nombreMes(m).split(' ')[0].toLowerCase();   // «noviembre», para usar dentro de una frase
export const moverMes = (m, d) => { const f = new Date(m + '-01T00:00'); f.setMonth(f.getMonth() + d); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`; };
export const FORMA = { ...Object.fromEntries(db.FORMAS), credito: 'A crédito' };
export const SISTEMA = Object.fromEntries(db.SISTEMAS);


// ------------------------------------------------------------------ el estado de la pantalla que comparten las vistas
// Se lee por su nombre (son enlaces vivos) y se cambia con fijar.nombre(valor): un módulo no puede asignar lo que importa.
export let campanaAbierta = false;
export let menuAbierto = false;
export let asistenteAbierto = false;
export let mes = hoyMes();
export let leyendo = '';
export let ajustesTab = '';
export let ventasTab = 'ventas';
export let conteoAbierto = null;
export let bancoTab = 'movimientos';
export let cuentaSel = '1102';
export let ordenando = '';
export let periodoBanco = 'mes';
export let limiteBanco = 100;
export let planillaAbierta = null;
export let libroTab = 'diario';
export let cuentaMayor = '1102';
// Lo que una pantalla recuerda (búsquedas, filtros, lo elegido, lo escrito) es del negocio abierto: al cambiar, se olvida.
const olvidos = [], esperas = [];
export const alCambiarDeNegocio = fn => olvidos.push(fn);
export const antesDeCambiarDeNegocio = fn => esperas.push(fn);   // fn() = hay algo a medias de este negocio
let cambiandoNegocio = false;
/** Cambia de negocio si no hay nada a medias: lo que se está leyendo o preguntando es de este. Devuelve si cambió. */
export async function cambiarDeNegocio(id) {
  if (cambiandoNegocio) return false;
  const motivo = leyendo || ordenando ? '' : esperas.map(f => f()).find(Boolean);
  if (leyendo || ordenando || motivo) { aviso(typeof motivo === 'string' && motivo ? motivo : 'Espera a que termine lo que está en curso: es de este negocio.', true); return false; }
  cambiandoNegocio = true;
  const de = db.negocio().id;
  let ok = false;
  try { ok = await db.cambiarNegocio(id); } finally { cambiandoNegocio = false; }
  if (db.negocio().id !== de) {
    quitarFiltros(''); mes = hoyMes(); campanaAbierta = false; planillaAbierta = null; conteoAbierto = null; ventasTab = 'ventas';
    bancoTab = 'movimientos'; cuentaSel = '1102'; cuentaMayor = '1102'; periodoBanco = 'mes'; limiteBanco = 100; libroTab = 'diario';
    for (const f of olvidos) f();
  }
  if (!ok) aviso('No se pudo abrir ese negocio.', true);
  return ok;
}
export const fijar = {
  campanaAbierta: v => (campanaAbierta = v),
  menuAbierto: v => (menuAbierto = v),
  asistenteAbierto: v => (asistenteAbierto = v),
  mes: v => (mes = v),
  leyendo: v => (leyendo = v),
  ajustesTab: v => (ajustesTab = v),
  ventasTab: v => (ventasTab = v),
  conteoAbierto: v => (conteoAbierto = v),
  bancoTab: v => (bancoTab = v),
  cuentaSel: v => (cuentaSel = v),
  ordenando: v => (ordenando = v),
  periodoBanco: v => (periodoBanco = v),
  limiteBanco: v => (limiteBanco = v),
  planillaAbierta: v => (planillaAbierta = v),
  libroTab: v => (libroTab = v),
  cuentaMayor: v => (cuentaMayor = v),
};
/** Dibujar la pantalla: lo define app.js al arrancar (las vistas lo llaman desde sus eventos). */
export let render = () => {};
export function definirRender(f) { render = f; }

// ------------------------------------------------------------------ avisos, diálogos y campos
export function aviso(texto, error = false) {
  $$('.aviso').forEach(v => v.remove());
  const t = document.createElement('div'); t.className = `aviso${error ? ' aviso--error' : ''}`; t.setAttribute('role', error ? 'alert' : 'status');
  t.innerHTML = `${error ? '<i class="aviso__error">!</i>' : I.check}<span>${esc(texto)}</span>`;
  document.body.append(t); requestAnimationFrame(() => t.classList.add('visible'));
  setTimeout(() => { t.classList.remove('visible'); setTimeout(() => t.remove(), 400); }, error ? 7000 : 4000);
}
db.cuandoFalle(t => aviso(t, true));
/** En una ventana que ya trae el ITBMS: si cambia el total, se ajusta en la misma proporción; si cambia la tasa, se calcula.
    Si la persona escribe el ITBMS, se respeta. */
function ajustarItbms({ monto, tasa_itbms: tasa, itbms }) {
  if (!monto || !tasa || !itbms) return;
  const deFactura = [...tasa.options ?? []].some(o => o.value === '');   // en un gasto, sin tasa elegida no se supone nada
  const traia = itbms.value !== '' && +monto.value > 0;
  if (!deFactura && !traia) return;
  const total0 = +monto.value, tasa0 = tasa.value, itbms0 = +itbms.value; let aMano = false, calcula = traia;
  // en un gasto, escribir un monto en uno «exento» quiere decir que sí lo trae: la tasa deja de ser «exento»
  itbms.addEventListener('input', () => { aMano = true; if (deFactura && tasa.value === '0' && +itbms.value > 0) tasa.value = ''; });
  const ajustar = () => {
    if (aMano || !calcula || tasa.value === '' || !(+monto.value > 0)) return;
    itbms.value = (traia && tasa.value === tasa0 ? itbms0 * +monto.value / total0 : +monto.value * +tasa.value / (100 + +tasa.value)).toFixed(2);
  };
  monto.addEventListener('input', ajustar); tasa.addEventListener('change', () => { calcula = true; ajustar(); });
}
/** Redibuja cuando el cursor ya pasó a la casilla siguiente (Tab o un toque) y lo deja donde iba. */
export function redibujarSinPerderCursor() {
  setTimeout(() => {
    const a = document.activeElement, datos = a?.matches?.('input, select') ? Object.entries(a.dataset) : [];
    // si ya está escribiendo en la casilla siguiente no se redibuja: se perdería lo escrito (se redibuja al salir de ella)
    if (datos.length && a.tagName === 'INPUT' && a.value !== a.defaultValue) return;
    const sel = datos.map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${CSS.escape(v)}"]`).join('');
    render();
    if (sel) { const n = $(`input${sel}, select${sel}`); n?.focus(); n?.select?.(); }
  }, 0);
}
export function dialogo(titulo, campos, enviar, boton = 'Guardar') {
  const d = document.createElement('dialog'); d.className = 'dialogo';
  const tid = `dlg-${++numDialogo}`; d.setAttribute('aria-labelledby', tid);
  d.innerHTML = `<form method="dialog"><header><h3 id="${tid}">${esc(titulo)}</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="dialogo__campos">${campos}</div><p class="dialogo__error" role="alert"></p>
    <footer><button type="button" class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--tinta" value="ok">${esc(boton)}</button></footer></form>`;
  document.body.append(d); d.showModal();
  // con algo escrito, la primera vez que se intenta salir solo se avisa
  let avisado = false;
  d.addEventListener('input', () => { d.dataset.escrito = '1'; avisado = false; });
  const puedeSalir = () => { if (!d.dataset.escrito || avisado) return true; avisado = true; $('.dialogo__error', d).textContent = 'Todavía no se ha guardado. Toca otra vez para salir y perder lo que escribiste.'; return false; };
  $$('[data-cerrar]', d).forEach(b => b.addEventListener('click', () => { if (puedeSalir()) d.close(); }));
  d.addEventListener('cancel', e => { if (!puedeSalir()) e.preventDefault(); });
  d.addEventListener('close', () => d.remove());
  $('form', d).addEventListener('submit', e => { const error = enviar(Object.fromEntries(new FormData(e.target))); if (error) { e.preventDefault(); const p = $('.dialogo__error', d); p.textContent = error; p.scrollIntoView({ block: 'center' }); } });
  ajustarItbms($('form', d).elements);
  $('input:not([type=hidden]):not([type=checkbox]), select, textarea', d)?.focus();
  return d;
}
export const campo = (etq, html) => { const id = `c-${++numCampo}`; return `<label class="campo" for="${id}"><span>${etq}</span>${html.replace(/<(input|select|textarea)\b/, `<$1 id="${id}"`)}</label>`; };

// ------------------------------------------------------------------ estado de la pantalla
// Menú corto: el historial de cambios va dentro de Libros; tu contador, conexiones y seguridad, dentro de Ajustes.
export const RUTAS = [['resumen', 'Resumen', 'grafica'], ['bandeja', 'Bandeja de documentos', 'correo'], ['ventas', 'Ventas', 'pago'], ['gastos', 'Gastos', 'recibo'], ['proveedores', 'Proveedores', 'tienda'], ['planilla', 'Planilla', 'usuario'], ['banco', 'Banco y conciliación', 'banco'],
  ['libros', 'Libros contables', 'hoja'], ['estados', 'Estados financieros', 'factura'], ['cierre', 'Cierre del mes', 'check'], ['ajustes', 'Ajustes', 'ajustes'], ['despacho', 'Cartera de clientes', 'usuario']];
// el panel del contador aparece si lleva más de un negocio (en la demostración, siempre)
const conDespacho = () => !db.enModoReal() || db.negocios().filter(x => x.rol === 'dueno' || x.rol === 'contador').length > 1;
export const GRUPOS = () => db.rol() === 'registra' ? [['Tu trabajo', ['bandeja', 'ventas', 'gastos']], ['Cuenta', ['ajustes']]]
  : [['Día a día', ['resumen', 'bandeja', 'ventas', 'gastos', 'proveedores', 'planilla', 'banco']], ['Contabilidad', ['libros', 'estados', 'cierre']], ['Cuenta', ['ajustes']]];
// la cartera es del contador, no de un negocio: tiene su propio menú (en la demostración se respeta el «Ver como»)
export const puedeDespacho = () => conDespacho() && (db.enModoReal() || !['mira', 'registra'].includes(db.rol()));
const rutasPermitidas = () => [...GRUPOS().flatMap(([, rs]) => rs), ...(puedeDespacho() ? ['despacho'] : [])];
export const ROL_TXT = { registra: ['Registras ventas, gastos y facturas.', 'Los totales, el banco, los libros y la planilla los ve el dueño o el contador.'], mira: ['Puedes mirar todo.', 'No puedes cambiar nada: es acceso de solo lectura.'] };
// las direcciones de antes siguen sirviendo (#/historial, #/contador, #/conexiones, #/seguridad)
const ALIAS = { clientes: ['ventas', () => { ventasTab = 'clientes'; }], historial: ['libros', () => { libroTab = 'historial'; }], contador: ['ajustes', () => { ajustesTab = 'contador'; }], conexiones: ['ajustes', () => { ajustesTab = 'conexiones'; }], seguridad: ['ajustes', () => { ajustesTab = 'seguridad'; }] };

export const cerrado = () => db.mesCerrado(mes) ? `<div class="caja cu-cerrado">${I.check}<span><b>${esc(nombreMes(mes))} está cerrado.</b> No se puede agregar ni cambiar nada de este mes. ${db.rol() === 'contador' || db.rol() === 'dueno' ? '<a href="#/cierre">Reabrirlo</a>' : ''}</span></div>` : '';
export const cabecera = (titulo, ayuda, extra = '') => `<div class="cab-vista"><div><h1>${titulo}</h1><p>${ayuda}</p></div><div class="cu-cab">${extra}
    <div class="cu-mes" aria-label="Mes"><button type="button" class="icono-btn" data-mes="-1" aria-label="Mes anterior">‹</button><b>${esc(nombreMes(mes))}</b><button type="button" class="icono-btn" data-mes="1" aria-label="Mes siguiente"${mes >= hoyMes() ? ' disabled' : ''}>›</button></div></div></div>`;

// ------------------------------------------------------------------ filtros automáticos de las listas
export const filtros = {};   // lo elegido en cada uno: { 'gastos.proveedor': clave, … } ('' = todos)
const TOPE_FILTRO = 8;       // los que salen como botón; los demás, en la lista «Más»
/** Los botones salen solos de lo que hay en la lista (los de más monto primero). `grupoDe(x)` da [clave, nombre].
    Devuelve la barra, el grupo elegido (o null) y `pasa(x)` para quedarse con lo que toca. Con un solo grupo no se muestra. */
export function filtroAutomatico(id, etiqueta, lista, grupoDe, montoDe, mas = 'Más', icono = 'lupa') {
  const G = new Map(), de = new Map();
  for (const x of lista) {
    const [clave, nombre] = grupoDe(x);
    const g = G.get(clave) ?? G.set(clave, { clave, nombre, n: 0, total: 0 }).get(clave);
    g.n++; g.total += montoDe(x); de.set(x, clave);
  }
  const L = [...G.values()].sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
  const elegido = (L.length > 1 && G.get(filtros[id])) || null; if (!elegido) filtros[id] = '';
  const pasa = x => !elegido || de.get(x) === elegido.clave;
  if (L.length < 2) return { barra: '', elegido, pasa };
  const arriba = L.slice(0, TOPE_FILTRO); if (elegido && !arriba.includes(elegido)) arriba.push(elegido);
  const resto = L.filter(g => !arriba.includes(g)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const chip = (clave, nombre, n, title = '') => `<button type="button" class="cu-filtro" data-filtro="${id}" data-valor="${esc(clave)}" aria-pressed="${filtros[id] === clave}"${title ? ` title="${esc(title)}"` : ''}>${esc(nombre)} <b>${n}</b></button>`;
  const barra = `<div class="cu-filtros__fila" role="group" aria-label="Filtrar por ${esc(etiqueta.toLowerCase())}"><span class="cu-filtros__et"><i>${I[icono]}</i>${esc(etiqueta)}</span><div class="cu-filtros__chips">${chip('', 'Todos', lista.length)}${arriba.map(g => chip(g.clave, g.nombre, g.n, db.permisos().ver ? `${g.nombre}: ${dinero(g.total)}` : '')).join('')}
    ${resto.length ? `<select class="cu-filtro" data-filtro-mas="${id}" aria-label="${esc(mas)}"><option value="">${esc(mas)} (${resto.length})…</option>${resto.map(g => `<option value="${esc(g.clave)}">${esc(g.nombre)} · ${g.n}${db.permisos().ver ? ` · ${dinero(g.total)}` : ''}</option>`).join('')}</select>` : ''}</div></div>`;
  return { barra, elegido, pasa };
}
/** El mismo filtro, en una sola lista desplegable («Proveedor: Todos»): para las pantallas donde los botones ocupan demasiado. */
export function filtroCompacto(id, etiqueta, lista, grupoDe, montoDe) {
  const G = new Map(), de = new Map();
  for (const x of lista) {
    const [clave, nombre] = grupoDe(x);
    const g = G.get(clave) ?? G.set(clave, { clave, nombre, n: 0, total: 0 }).get(clave);
    g.n++; g.total += montoDe(x); de.set(x, clave);
  }
  const elegido = (G.size > 1 && G.get(filtros[id])) || null; if (!elegido) filtros[id] = '';
  const pasa = x => !elegido || de.get(x) === elegido.clave;
  if (G.size < 2) return { barra: '', elegido, pasa };
  const L = [...G.values()].sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
  const barra = `<select class="cu-filtro-lista${elegido ? ' activo' : ''}" data-filtro-mas="${id}" data-todos aria-label="Filtrar por ${esc(etiqueta.toLowerCase())}"><option value="">${esc(etiqueta)}: todos</option>${L.map(g => `<option value="${esc(g.clave)}"${g === elegido ? ' selected' : ''}>${esc(g.nombre)} (${g.n}${db.permisos().ver ? ` · ${dinero(g.total)}` : ''})</option>`).join('')}</select>`;
  return { barra, elegido, pasa };
}
/** Las cifras de arriba de una pantalla: título, número y una línea que lo explica. */
export const cifras = L => `<div class="cu-tres">${L.map(c => `<div class="cu-tres__c${c.clase ? ` ${c.clase}` : ''}"><small>${c.t}</small><b>${c.v}</b><span>${c.s ?? ''}</span></div>`).join('')}</div>`;
/** La tarjeta con todos los filtros de una pantalla; si hay algo elegido, dice cuánto se está viendo y deja quitarlo. */
export function panelFiltros(filtrosDe, prefijo, viendo) {
  const barras = filtrosDe.map(f => f.barra).join('');
  if (!barras) return '';
  return `<section class="caja cu-filtros">${barras}${filtrosDe.some(f => f.elegido) ? `<div class="cu-filtros__resumen" role="status"><span>${viendo}</span><button type="button" class="btn btn--mini btn--suave" data-quitar-filtros="${prefijo}">${I.cerrar} Quitar filtros</button></div>` : ''}</section>`;
}
export const quitarFiltros = prefijo => { for (const k of Object.keys(filtros)) if (k.startsWith(prefijo)) filtros[k] = ''; };

// ------------------------------------------------------------------ vistas
export const V = {};
export function irAlMesConDatos(lista, uno, varios) {
  const por = new Map(); for (const x of lista) { const m = String(x.fecha ?? '').slice(0, 7); if (m) por.set(m, (por.get(m) ?? 0) + 1); }
  if (!por.size || por.has(mes)) return '';
  const meses = [...por.keys()].sort(), ir = meses.filter(m => m < mes).pop() ?? meses[0];
  const nom = nombreMes(ir).toLowerCase();
  return `<span class="cu-ir-mes">Tienes ${plural(por.get(ir), uno, varios)} en ${esc(nom)}. <button type="button" class="btn btn--mini btn--tinta" data-ir-mes="${ir}">Ver ${esc(nom)}</button></span>`;
}
export const aBase64 = bytes => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.readAsDataURL(new Blob([bytes])); });
/** Las liquidaciones de las plataformas: se leen aquí mismo (zip o PDF), se reconoce de qué plataforma es cada una, se
    guardan y cada depósito se cuadra con su período. */
// ------------------------------------------------------------------ anular, historial de cambios y seguridad
/** Anular (no se borra): pide el motivo; queda en el historial con quién y cuándo. */
export function anular(tipo, id) {
  const T = { venta: ['la venta', db.anularVenta, 'Venta anulada'], gasto: ['el gasto', db.anularGasto, 'Gasto anulado'], asiento: ['el asiento', db.anularAsiento, 'Asiento anulado'] }[tipo];
  const d = dialogo(`Anular ${T[0]}`, `<p class="tenue">No se borra: queda en el historial, con tu motivo, quién lo anuló y cuándo. Deja de contar en los libros y en el resumen.${tipo !== 'asiento' ? ' Si cuadraba con el banco, ese movimiento queda sin cuadrar.' : ''}</p>
    ${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300" placeholder="Ej.: Factura repetida, se registró dos veces">')}`, x => {
    const r = T[1](id, x.motivo); if (r.error) return r.error; render(); aviso(T[2]);
  }, 'Anular');
  return d;
}
/** Dónde empieza cada quien al entrar: el dueño en el resumen; el contador en sus clientes o en el cierre; quien registra, en la Bandeja. */
export const rutaInicial = () => db.rol() === 'contador' ? (puedeDespacho() ? 'despacho' : 'cierre') : db.rol() === 'registra' ? 'bandeja' : 'resumen';
export const rutaActual = () => {
  let r = location.hash.split('/')[1] || 'resumen';
  if (ALIAS[r]) { const [a, poner] = ALIAS[r]; poner(); history.replaceState(null, '', `#/${a}`); r = a; }
  const ok = rutasPermitidas();
  return RUTAS.some(x => x[0] === r) && ok.includes(r) ? r : ok.includes('resumen') ? 'resumen' : ok[0];
};
// ------------------------------------------------------------------ lo que viene en otro plan
export const PLAN_TXT = { esencial: 'Esencial', negocio: 'Negocio', completo: 'Completo' };
export const WA_ENLAZA = '50765523134';
const MEJORA = {
  planilla: ['La planilla', 'Salarios, quincenas, Seguro Social, seguro educativo, décimo y vacaciones, con el asiento contable hecho solo y el pago cuadrado con el banco.'],
  proveedores: ['Proveedores y compras a crédito', 'Lo que le debes a cada proveedor, cuándo vence y sus pagos, cuadrados con el banco.'],
  credito: ['Clientes a crédito', 'Lo que te debe cada cliente, cuándo vence, sus cobros y el estado de cuenta para mandárselo.'],
  inventario: ['El inventario', 'Tus productos, el conteo al cierre del mes y el costo de ventas calculado solo.'],
  equipo: ['Tu contador y tu equipo', 'Invita a tu contador y a tu equipo con su rol: quien registra, quien solo mira y quien lleva la contabilidad.'],
};
export function bloqueado(f) {
  const [nombre, que] = MEJORA[f], p = PLAN_TXT[db.FUNCION_PLAN[f]];
  const texto = `Hola, quiero pasar Enlaza Cuentas al plan ${p}${db.negocio().nombre ? ` (${db.negocio().nombre})` : ''}.`;
  return `<section class="caja cu-bloqueo"><span class="cu-bloqueo__ico">${I.escudo}</span><h2>${esc(nombre)} viene en el plan ${p}</h2><p>${esc(que)}</p>
    <p class="tenue">Tu plan ahora: <b>${PLAN_TXT[db.plan()]}</b>. Al cambiar, todo lo que ya registraste sigue igual.</p>
    <a class="btn btn--tinta" href="https://wa.me/${WA_ENLAZA}?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">Quiero el plan ${p}</a></section>`;
}
export const opciones = (lista, elegida = '') => ['<option value="">Elige…</option>', ...lista.map(x => `<option${x === elegida ? ' selected' : ''}>${esc(x)}</option>`)].join('');
/** Bienvenida: un formulario corto para conocer a la persona y su negocio. Sin negocio lo crea; al terminar empieza la prueba y entra a trabajar. */
