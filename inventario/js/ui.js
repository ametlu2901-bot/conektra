// Lo que comparten las pantallas. Con servidor, los datos viven allá; sin él (demostración), en este navegador.
import * as L from './logica.js?v=112';
import { ejemplo, vacio, completar } from './ejemplo.js?v=112';
import { ejecutar } from './acciones.js?v=112';
import { CLIENTE, enLaWeb, cuentas, pedirServidor, preguntarEstado } from './nube.js?v=112';

const CLAVE = 'enlaza-inventario-demo-3';
export const $ = (s, en = document) => en.querySelector(s);
export const $$ = (s, en = document) => [...en.querySelectorAll(s)];
/** Un teléfono, parado o acostado. Una tablet no lo es: trabaja con la misma interfaz que la computadora. */
export const esTelefono = () => Math.min(innerWidth, innerHeight) <= 500;
export const al = (s, evento, fn, en = document) => $$(s, en).forEach(e => e.addEventListener(evento, fn));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dinero = (n, dec = 2) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
/** Marcas de un eje: la cifra completa, sin «K». */
export const dineroEje = n => dinero(n, Number.isInteger(n) ? 0 : 2);
export const hoy = () => new Date().toLocaleDateString('en-CA');
export const hora = () => new Date().toLocaleTimeString('es-PA', { hour: 'numeric', minute: '2-digit', hour12: false });
export const cuando = () => ({ fecha: hoy(), hora: hora() });

export const S = { E: null, como: '', pintar: () => {}, ver: {}, servidor: false, version: 0 };
const limpiarVer = () => Object.assign(S.ver, { bodega: null, movil: 'atender', busca: '', filtroBodega: '', marca: '', rota: '', pVer: false, aEstado: '', aBusca: '', leyendo: null, pedido: null, pTab: null, archivo: null, importa: null, deshacer: null, conteo: null, periodo: '30', tBodega: '', rQuien: '', rTipo: '', rBusca: '', anteriores: false,
  pModo: 'inventario', lFiltro: '', oCol: '', oDir: 1, cliTab: 'cobrar', cliBusca: '', cliSel: '', cat: '', sel: '', vProv: '', hEstado: '', hProv: '', hBusca: '', cq: null, cqa: null, cVista: 'producto', cGraf: 'producto', cFiltro: '', cBusca: '', cOrden: null, cAbierto: false,
  tModo: 'dia', tDia: '', tPer: 'dia', tDesde: '', tHasta: '', metaVer: 'dia', bTab: '', bCuenta: '', bCuadre: '', bMes: '', vBusca: '', vBodega: '', vQuien: '', vOrden: 'monto', vPagina: 0, animado: '' });
export { limpiarVer };

// IndexedDB y no localStorage: 10.000 productos con su historial no caben en localStorage.
let base;
const abrir = () => new Promise((ok, no) => {
  const p = indexedDB.open('enlaza-inventario', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('datos');
  p.onsuccess = () => ok(p.result);
  p.onerror = () => no(p.error);
});
const enBase = (modo, accion) => (base ??= abrir()).then(db => new Promise((ok, no) => {
  const t = db.transaction('datos', modo), p = accion(t.objectStore('datos'));
  t.oncomplete = () => ok(p.result);
  t.onerror = t.onabort = () => no(t.error);
}));
// Las fotos van aparte: si fueran dentro de los datos, cada guardado las escribiría todas otra vez.
const vistas = new Map();                  // la tabla se repinta con cada letra: la foto no se vuelve a pedir
const noGuardo = m => { avisar(m); return false; };
/** Devuelve si quedó guardada. */
export const guardarFoto = (id, datos) => (S.servidor
  ? pedirServidor('foto', { id, datos }).then(r => r.error ? noGuardo(r.error) : true)
  : enBase('readwrite', t => t.put(datos, 'foto:' + id)).then(() => true))
  .then(ok => { if (ok) vistas.set(id, Promise.resolve(datos)); return ok; }, () => noGuardo('No se pudo guardar la foto.'));
export const leerFoto = id => {
  if (!vistas.has(id)) vistas.set(id, (S.servidor ? pedirServidor('foto?id=' + encodeURIComponent(id)).then(r => r.datos) : enBase('readonly', t => t.get('foto:' + id)))
    .then(d => d ?? (vistas.delete(id), null), () => (vistas.delete(id), null)));
  return vistas.get(id);
};
const borrarFotos = () => { vistas.clear(); return enBase('readwrite', t => t.delete(IDBKeyRange.bound('foto:', 'foto:\uffff'))).catch(() => {}); };
/** Deja la app lista. Devuelve 'afuera' si hay servidor y falta entrar. */
export async function cargar() {
  const s = await preguntarEstado();
  if (s) {
    if (s.estado !== 200) { S.afuera = s; return 'afuera'; }
    S.servidor = true;
    aplicar(s);
    limpiarVer();
    escuchar();
    return '';
  }
  try { S.E = await enBase('readonly', t => t.get(CLAVE)); } catch (_) { S.E = null; }
  if (!S.E) { try { S.E = JSON.parse(localStorage.getItem(CLAVE)); } catch (_) { S.E = null; } }   // lo guardado antes
  S.E ??= ejemplo(hoy(), hora());
  completar(S.E);
  guardar();     // los códigos QR nuevos quedan guardados desde la primera vez
  limpiarVer();
}
// Con servidor no hay nada que guardar aquí: cada cambio ya quedó allá.
export const guardar = () => S.servidor ? Promise.resolve() : (L.asignarQr(S.E), enBase('readwrite', t => t.put(S.E, CLAVE)).then(() => canal?.postMessage('guardado'))
  .catch(() => avisar('Este navegador no deja guardar: los cambios se pierden al cerrar.')));

// Cada pestaña guarda todo lo que tiene: si otra guardó, esta vuelve a leer antes de poder pisarle los cambios.
const canal = globalThis.BroadcastChannel ? new BroadcastChannel('enlaza-inventario') : null;
const claveDe = e => e.id || e.name || e.getAttribute('aria-label');
function refrescar() {
  const campos = () => $$('#vista input:not([type=checkbox], [type=radio], [type=file]), #vista textarea');
  const escrito = campos().filter(e => e.value !== e.defaultValue && claveDe(e)).map(e => [claveDe(e), e.value]);   // lo que se estaba escribiendo no se pierde
  S.pintar();
  for (const [clave, valor] of escrito) { const e = campos().find(x => claveDe(x) === clave); if (e) e.value = valor; }
}
if (canal) canal.onmessage = async () => {
  if (S.servidor) return;                       // otra pestaña con la demostración no toca los datos de la empresa
  const nuevo = await enBase('readonly', t => t.get(CLAVE));
  if (!nuevo) return;
  S.E = nuevo; S.ver.deshacer = null;
  const abierto = $('dialog[open]');
  if (abierto) { S.viejo = true; abierto.addEventListener('close', refrescar, { once: true }); }
  else refrescar();
};
// ---------- con servidor ----------
function aplicar(s) { if (s.version >= S.version) { S.E = s.E; S.como = s.yo; S.version = s.version; } }   // una respuesta atrasada no pisa a otra

let pendiente = false;
/** Trae lo que cambió otra persona; si hay una ventana abierta, espera a que se cierre. */
async function traer() {
  const abierto = $('dialog[open]');
  if (abierto) {
    if (!pendiente) { pendiente = true; abierto.addEventListener('close', () => { pendiente = false; traer(); }, { once: true }); }
    return;
  }
  const s = await pedirServidor('estado').catch(() => null);
  if (s?.estado === 401) return location.reload();
  if (s?.E && s.version > S.version) { aplicar(s); S.ver.deshacer = null; refrescar(); }
}
function escuchar() {
  if (enLaWeb) return vigilar();
  const fuente = new EventSource('api/eventos?c=' + CLIENTE);
  let cortado = false;
  fuente.onmessage = ev => { if (Number(ev.data) > S.version) traer(); };
  fuente.onopen = () => { if (cortado) traer(); cortado = false; };
  fuente.onerror = () => { cortado = true; if (fuente.readyState === EventSource.CLOSED) traer(); };
}
/** En la web no hay aviso al instante: se pregunta cada medio minuto y al volver a la pestaña. */
function vigilar() {
  let yendo = false;
  const revisar = async () => {
    if (document.hidden || yendo) return;
    yendo = true;
    const s = await pedirServidor('version').catch(() => null);
    if (s?.estado === 401 || s?.sinEmpresa) location.reload();
    else if (s?.version > S.version) await traer();
    yendo = false;
  };
  setInterval(revisar, 30000);
  document.addEventListener('visibilitychange', revisar);
}
async function enServidor(ruta, cuerpo) {
  try {
    const s = await pedirServidor(ruta, { ...cuerpo, cliente: CLIENTE });
    if (s.estado === 401) { location.reload(); return { error: 'Tu sesión se cerró. Entra otra vez.' }; }
    if (!s.E) return { error: s.error || 'No se pudo.' };
    aplicar(s);
    return s.r;
  } catch (_) { return { error: 'No hay conexión con el servidor. Inténtalo otra vez.' }; }
}
/** Hace un cambio (ver acciones.js). Devuelve `{ error }` o el resultado; con servidor, `S.E` llega ya cambiado. */
export async function hacer(nombre, datos) {
  return S.servidor ? enServidor('accion', { nombre, datos }) : ejecutar(S.E, yo(), nombre, datos, cuando());
}
export async function deshacerImportacion(copia) {
  if (S.servidor) return enServidor('deshacer', {});
  S.E = JSON.parse(copia);
  return {};
}
export async function salir() {
  if (enLaWeb) await (await cuentas()).auth.signOut({ scope: 'local' }).catch(() => {});
  else await pedirServidor('salir', {}).catch(() => {});
  location.hash = '';
  location.reload();
}

/** Para una ventana que se abrió antes de que otra pestaña cambiara algo: se cierra y se repite. */
export function datosViejos(cerrar) {
  if (!S.viejo) return false;
  S.viejo = false;
  cerrar();
  avisar('Otra pestaña cambió los datos. Revisa y vuelve a hacerlo.');
  return true;
}
export function empezar(datos) { borrarFotos(); S.E = completar(vacio(datos)); S.como = ''; limpiarVer(); guardar(); }
export function reiniciar() { borrarFotos(); S.E = completar(ejemplo(hoy(), hora())); S.como = ''; limpiarVer(); guardar(); }
export const repintar = () => { S.ver.deshacer = null; guardar(); S.pintar(); };     // tras otro cambio ya no se deshace la importación

export const yo = () => S.E.personas.find(p => p.correo === S.como) ?? S.E.personas[0];
export const puede = permiso => L.puede(S.E, yo(), permiso);
export const quien = () => L.firma(S.E, yo());
export const mia = () => L.vistaDe(S.E, yo());
export const producto = id => L.elProducto(S.E, id);
export const proveedor = id => L.elProveedor(S.E, id);

/** Si el navegador no presta el portapapeles, se copia desde un campo escondido. */
export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch (_) { /* se intenta a la antigua */ }
  const campo = Object.assign(document.createElement('textarea'), { value: texto });
  ($('dialog[open]') ?? document.body).append(campo);
  campo.select();
  const listo = document.execCommand('copy');
  campo.remove();
  return listo;
}

/** Campo para elegir un producto escribiendo su nombre o código, o pasando el lector por su QR.
    Deja el id en un campo escondido `productoId`; `alElegir` se llama cuando cambia. */
export const campoProducto = (id, marca = 'elige-p') => {
  const p = producto(id);
  return `<div class="campo elige"><label for="${marca}">Producto</label><input id="${marca}" type="text" autocomplete="off" placeholder="Escribe el nombre o código, o escanea su QR" value="${esc(p?.nombre ?? '')}">
    <input type="hidden" name="productoId" value="${esc(p?.id ?? '')}"><div class="elige-lista" hidden></div></div>`;
};
export function conectarProducto(en, alElegir) {
  const texto = $('.elige input[type=text]', en), oculto = $('[name=productoId]', en), lista = $('.elige-lista', en);
  const halla = () => {
    const t = L.paraBuscar(texto.value);
    const todos = [...S.E.productos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return (t ? todos.filter(p => L.paraBuscar(`${p.nombre} ${p.codigo} ${Object.values(p.campos).join(' ')}`).includes(t)) : todos).slice(0, 6);
  };
  const elegir = p => { oculto.value = p?.id ?? ''; if (p) texto.value = p.nombre; lista.hidden = true; alElegir(p); };
  const mostrar = () => {
    const hay = halla();
    lista.innerHTML = hay.map(p => `<button type="button" data-p="${esc(p.id)}"><b>${esc(p.nombre)}</b><small>${esc([p.codigo, `${L.total(p)} en total`].filter(Boolean).join(' · '))}</small></button>`).join('') || '<p class="gris">Ningún producto con eso.</p>';
    lista.hidden = false;
    al('[data-p]', 'click', ev => elegir(producto(ev.currentTarget.dataset.p)), lista);
  };
  texto.addEventListener('focus', () => { texto.select(); mostrar(); });
  texto.addEventListener('click', () => { if (lista.hidden) mostrar(); });     // al abrir la ventana ya está enfocado y «focus» no vuelve a salir
  texto.addEventListener('input', () => {
    const c = L.codigoLeido(S.E, texto.value);
    if (c) return elegir(S.E.productos.find(p => p.qr === c));
    if (oculto.value) elegir(null);
    mostrar();
  });
  texto.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    const hay = halla();
    if (!lista.hidden && hay.length) elegir(hay[0]);
  });
  texto.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== texto && !lista.contains(document.activeElement)) lista.hidden = true; }, 180));
}

let reloj;
export function avisar(t) { $('#aviso').textContent = t; clearTimeout(reloj); reloj = setTimeout(() => { $('#aviso').textContent = ''; }, 3600); }

/** Ventana con formulario. `alAceptar` devuelve el motivo si no se puede: la ventana se queda abierta y lo muestra. */
export function dialogo(html, boton, alAceptar, clase = '') {
  const d = $('#dialogo');
  if (d.open) d.close();
  S.viejo = false;
  d.className = clase;
  d.innerHTML = `<form method="dialog" novalidate>${html}<p class="error" role="alert"></p><div class="pie"><button type="button" class="btn-linea" data-cerrar>${boton?.startsWith('Cancelar') ? 'Volver' : boton ? 'Cancelar' : 'Cerrar'}</button>${boton ? `<button class="btn">${boton}</button>` : ''}</div></form>`;
  $('[data-cerrar]', d).onclick = () => d.close();
  let enviando = false;
  $('form', d).onsubmit = async ev => {
    ev.preventDefault();
    if (!d.open || enviando) return;             // un segundo clic sobre algo ya guardado
    if (!boton) return d.close();
    if (datosViejos(() => d.close())) return;
    const form = ev.target, enviar = $('.pie .btn', form);
    enviando = true; enviar.disabled = true;
    let error;
    try { error = await alAceptar(form.elements); } catch (e) { console.error(e); error = 'No se pudo. Inténtalo otra vez.'; }
    enviando = false; enviar.disabled = false;
    if (!form.isConnected) return;               // mientras tanto se abrió otra ventana
    if (error) { $('.error', d).textContent = error; return; }
    d.close(); repintar();
  };
  d.showModal();
  return d;
}

/** Globo con el dato al pasar por encima de cualquier cosa con `data-tip`. */
export function conectarTips() {
  const tip = $('#tip');
  if (!tip) return;
  const mostrar = ev => {
    const r = ev.currentTarget.getBoundingClientRect();
    tip.textContent = ev.currentTarget.dataset.tip;
    tip.hidden = false;
    tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
  };
  for (const e of ['pointerenter', 'focus']) al('[data-tip]', e, mostrar);
  for (const e of ['pointerleave', 'blur']) al('[data-tip]', e, () => { tip.hidden = true; });
}
