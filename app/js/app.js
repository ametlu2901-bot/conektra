/* Portal Enlaza Studio — interfaz (rutas, vistas y acciones) */
import { I, LOGO } from './iconos.js?v=8';
import * as panel from './panel.js?v=3';
import * as avisos from './avisos.js?v=1';
import * as db from './datos.js?v=103';
import * as voz from './voz.js?v=1';
import { abrirMensajes, sugeridos } from './mensajes-aprobados.js?v=2';
import * as Cl from './cobros-lista.js?v=2';
import * as Rp from './reportes.js?v=3';
import { metaListo, registroIntegrado, prepararMeta, mensajesListo, loginMensajes } from './meta.js?v=11';
import * as flujo from './bot-flujo.js?v=53';
import { dialogoPago } from './pagos.js?v=1';
import { loDeAhora } from './lo-que-sigue.js?v=1';
import { esperaDesde, cuanto, tonoEspera, masEsperaPrimero, avanceDelDia, resolverHoy, soloAgradece, prioridad, quedaParaResponder } from './hoy.js?v=4';

try { if (localStorage.getItem('lado-mini') === '1') document.body.classList.add('lado-mini'); } catch { /* sin almacenamiento */ }

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
// claro u oscuro: la preferencia se comparte con la página web (enlaza-tema)
const temaOscuro = () => document.documentElement.dataset.tema === 'oscuro';
const temaGuardado = () => { try { return localStorage.getItem('enlaza-tema') === 'oscuro' ? 'oscuro' : 'claro'; } catch { return document.documentElement.dataset.tema || 'claro'; } };
function ponerTema(tema) {
  document.documentElement.dataset.tema = tema;
  document.documentElement.dataset.noche = panel.nocheGuardada();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tema === 'oscuro' ? '#0d1310' : '#fbfbf8');
}
window.addEventListener('storage', e => { if (e.key === 'enlaza-tema' && document.querySelector('.portal')) ponerTema(temaGuardado()); });
// montos con centavos solo si los tienen ($49.99, $650): igual en pantalla que en los mensajes
const dinero = n => db.dineroTexto(n);
// iniciales: solo letras y números (el nombre puede venir del perfil de WhatsApp de cualquiera)
const iniciales = n => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x.match(/[\p{L}\p{N}]/u)?.[0] || '').join('').toUpperCase();
// quién está usando el portal: a alguien del equipo no se le llama como al dueño
const miNombre = () => (db.soyDueno() ? db.negocio().dueno : db.persona(db.miId())?.nombre) || '';
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
/** Fecha local (no UTC) en formato AAAA-MM-DD, `dias` después de hoy. */
const fechaLocal = (dias = 0) => { const d = new Date(Date.now() + dias * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hace = iso => {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'ahora';
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400); return d === 1 ? 'ayer' : `${d} días`;
};
const fechaCorta = f => new Date(f.length === 10 ? f + 'T00:00' : f).toLocaleDateString('es-PA', { day: 'numeric', month: 'short' });
// los números panameños sin código de país (7 u 8 dígitos) llevan el 507 delante.
// Sin número no hay enlace: un wa.me/ vacío deja elegir a cualquier contacto y el mensaje iría a otra persona.
const wa = (tel, texto) => { const n = db.waNumero(tel); return n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : ''; };
const SIN_TEL = 'Este cliente no tiene un teléfono válido. Agrégalo en Clientes.';
/** Enlace a WhatsApp; si el cliente no tiene teléfono, un botón apagado. */
const enlaceWa = (tel, texto, clase, contenido, extra = '') => {
  const url = wa(tel, texto);
  return url ? `<a class="${clase}" href="${url}" target="_blank" rel="noopener" ${extra}>${contenido}</a>`
    : `<button type="button" class="${clase}" disabled title="${SIN_TEL}">${contenido}</button>`;
};
/** Botón que envía desde la plataforma (no abre WhatsApp): por donde escribe el cliente o por su WhatsApp; sin chat
 *  ni teléfono válido, apagado. */
const botonEnviar = (x, clase, texto, extra = '') => {
  const canal = db.canalDelCliente(x.id) || (db.waNumero(x.telefono) ? 'whatsapp' : null);
  return canal ? `<button type="button" class="${clase}" ${extra}>${I[db.CANALES[canal].ico]} ${texto}</button>`
    : `<button type="button" class="${clase}" disabled title="${SIN_TEL}">${I.wa} ${texto}</button>`;
};
/** Escribirle desde la app del celular (cuando el número está en las dos): la respuesta del cliente llega aquí. */
const celularDe = (x, clase = 'btn btn--suave btn--mini', texto = ' Desde mi celular') => (db.desdeCelular() && db.waNumero(x.telefono)
  ? `<a class="${clase}" href="${wa(x.telefono, `Hola ${x.nombre.split(' ')[0]}, `)}" target="_blank" rel="noopener" aria-label="Escribirle desde mi celular" title="Se abre tu WhatsApp Business. Cuando te responda, sigues aquí.">${I.wa}${texto}</a>` : '');
/** Cuenta real sin WhatsApp conectado: se explica (nunca se abre WhatsApp solo) y, como segunda opción, se ofrece
 *  mandarlo desde el celular. alTocar: lo que se marca si elige esa opción (p. ej. la cotización como enviada). */
function avisoSinConectar(tel, texto, alTocar) {
  const url = wa(tel, texto);
  aviso('Conecta tu WhatsApp en Ajustes para enviar desde aquí.', true, null,
    [{ texto: 'Ir a Ajustes', href: '#/ajustes' }, url && { texto: 'Enviar desde mi celular', href: url, alTocar }]);
}
/** Texto para mandarlo desde el celular (wa.me): solo como opción cuando la cuenta todavía no conecta su WhatsApp. */
function textoCelular(tipo, doc, { recordar = false } = {}) {
  const x = db.contacto(doc.contacto_id);
  const hola = `Hola ${x.nombre.split(' ')[0]}, te saluda ${db.negocio().nombre}.`;
  const enLinea = tipo === 'cotizacion' ? '' : db.enlacePago(doc);
  const pagos = [db.textoPagos(), enLinea && `Paga con ${db.comoSePaga()} aquí: ${enLinea}`].filter(Boolean).join('\n\n'), conPagos = pagos ? `\n\n${pagos}` : '';
  if (tipo === 'seguimiento') return db.mensajeParaCliente('seguimiento', doc.id).texto;
  if (tipo === 'cotizacion') return `${hola} Te comparto la cotización #${doc.numero}: ${doc.servicio} por ${dinero(doc.monto)}. ¿Te parece bien?`;
  if (recordar) {
    const vencio = db.estadoCobro(doc).id === 'vencido';
    return `${hola} Te recordamos el pago de ${dinero(Cl.saldo(doc) || doc.monto)} por ${doc.concepto} (factura ${db.numFactura(doc.numero)}), ${vencio ? 'que venció' : 'que vence'} el ${fechaCorta(doc.vence)}. ¡Gracias!${conPagos}`;
  }
  return `${hola} Te comparto el cobro ${db.numFactura(doc.numero)}: ${doc.concepto} por ${dinero(Cl.saldo(doc) || doc.monto)}, que vence el ${fechaCorta(doc.vence)}.${conPagos}`;
}
/** Lee la parte de la dirección sin romperse con un «%» suelto. */
const decodificar = t => { try { return decodeURIComponent(t); } catch (_) { return t; } };
/** Todos los teléfonos con el mismo formato: «+507 6111-2233». */
const telTexto = t => db.formatoTelefono(t);

const RUTAS = [
  ['inicio', 'Inicio', 'base'], ['clientes', 'Clientes', 'crm'], ['cotizaciones', 'Hoy toca', 'check'], ['presupuestos', 'Cotizaciones', 'factura'], ['cobros', 'Cobros', 'pago'],
  ['conversaciones', 'Conversaciones', 'chat'], ['bot', 'Bot', 'bot'], ['reportes', 'Reportes', 'grafica'], ['automatizaciones', 'Automatizaciones', 'rayo'],
];
// el menú, agrupado por lo que se hace en cada parte (las rutas no cambian)
const MENU = [['Día a día', ['inicio', 'cotizaciones', 'conversaciones']], ['Ventas', ['clientes', 'presupuestos', 'cobros', 'reportes']], ['Lo que trabaja solo', ['bot', 'automatizaciones']]];
// iconos del menú en dos tonos: un relleno suave (clase «f») y el trazo encima; el color de cada sección está en el CSS
const duo = (relleno, trazo) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="f" fill="currentColor" stroke="none">${relleno}</g>${trazo}</svg>`;
const ICONO_MENU = {
  inicio: duo('<path d="M5 10.2 12 4.2l7 6V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/>', '<path d="M3 11.5 12 3.8l9 7.7"/><path d="M5.5 10v10a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V10"/><path d="M10 21v-5a2 2 0 0 1 4 0v5"/>'),
  cotizaciones: duo('<path d="M4 6.5A2.5 2.5 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500V10H4z"/>', '<rect x="4" y="4.500" width="16" height="16.500" rx="3"/><path d="M8.500 2.800v3.400M15.500 2.800v3.400M4 10h16"/><path d="m8.800 15.300 2.200 2.200 4.300-4.300"/>'),
  conversaciones: duo('<path d="M3 5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7l-4 3.500z"/>', '<path d="M3 16.500V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7z"/><path d="M19 8.500a2 2 0 0 1 2 2V21l-3.500-3H11a2 2 0 0 1-2-2"/>'),
  clientes: duo('<circle cx="9" cy="8" r="3.800"/><path d="M2.500 20.500c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6z"/>', '<circle cx="9" cy="8" r="3.800"/><path d="M2.500 20.500c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6"/><path d="M16 4.600a3.600 3.600 0 0 1 0 6.800M18 14.900c2.200.8 3.500 2.800 3.500 5.600"/>'),
  presupuestos: duo('<path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/>', '<path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14.500 3v4.500H19M8.500 12h7M8.500 16h5"/>'),
  cobros: duo('<circle cx="12" cy="12" r="9"/>', '<circle cx="12" cy="12" r="9"/><path d="M15 8.800c-.5-1-1.600-1.600-3-1.600-1.700 0-3 .9-3 2.300 0 3.200 6 1.700 6 4.900 0 1.400-1.300 2.400-3 2.400-1.500 0-2.700-.7-3.100-1.800M12 5.500v1.700M12 16.800v1.700"/>'),
  reportes: duo('<rect x="5" y="12" width="3.500" height="7" rx="1"/><rect x="10.500" y="5" width="3.500" height="14" rx="1"/><rect x="16" y="9" width="3.500" height="10" rx="1"/>', '<rect x="5" y="12" width="3.500" height="7" rx="1"/><rect x="10.500" y="5" width="3.500" height="14" rx="1"/><rect x="16" y="9" width="3.500" height="10" rx="1"/><path d="M3 21.500h18"/>'),
  bot: duo('<rect x="4" y="7.500" width="16" height="12.500" rx="4"/>', '<rect x="4" y="7.500" width="16" height="12.500" rx="4"/><path d="M12 7.500V4.500M2 13v2M22 13v2M9 12.500v1.500M15 12.500v1.500M9.500 17h5"/><circle cx="12" cy="3.200" r="1.200"/>'),
  automatizaciones: duo('<path d="M13 2.500 4.500 13.500H11l-1 8 8.500-11H12z"/>', '<path d="M13 2.500 4.500 13.500H11l-1 8 8.500-11H12z"/>'),
  ajustes: duo('<circle cx="9" cy="7" r="2.800"/><circle cx="15.500" cy="17" r="2.800"/>', '<path d="M3 7h3.200M11.800 7H21M3 17h9.700M18.300 17H21"/><circle cx="9" cy="7" r="2.800"/><circle cx="15.500" cy="17" r="2.800"/>'),
  dudas: duo('<path d="M21 12a8.500 8.500 0 0 1-12.400 7.500L3.500 20.500l1-4.800A8.500 8.500 0 1 1 21 12z"/>', '<path d="M21 12a8.500 8.500 0 0 1-12.400 7.500L3.500 20.500l1-4.800A8.500 8.500 0 1 1 21 12z"/><path d="M9.800 9.500a2.400 2.400 0 1 1 3.400 2.500c-.8.400-1.200.9-1.200 1.700M12 16.500v.01"/>'),
};
const ICO_ACT = { whatsapp: 'wa', web: 'web', chat_web: 'globo', telegram: 'tg', instagram: 'ig', messenger: 'messenger', seguimiento: 'crm', cobro: 'pago', pago: 'check', cotizacion: 'factura' };
// el tipo de actividad viene de la base: solo se usa como clase si es uno conocido
const tipoAct = t => (Object.hasOwn(ICO_ACT, t) ? t : 'otro');

// ---------------------------------------------------------------- avisos y diálogos
// Notificación arriba a la derecha (abajo están los chats). La anuncian los lectores de pantalla (role status/alert).
// error: sin la palomita verde y se queda más tiempo. deshacer: botón «Deshacer» que revierte la acción.
// enlace: { texto, href, alTocar? } (o varios en una lista) para botones que llevan a otra pantalla del portal
// (href «#/…», misma pestaña) o a otra página (pestaña nueva). alTocar: lo que se hace además al tocarlo.
function aviso(texto, error = false, deshacer = null, enlace = null) {
  document.querySelectorAll('.aviso').forEach(v => v.remove());   // uno a la vez
  const enlaces = (Array.isArray(enlace) ? enlace : [enlace]).filter(Boolean);
  const t = document.createElement('div'); t.className = `aviso${error ? ' aviso--error' : ''}`;
  t.setAttribute('role', error ? 'alert' : 'status');
  t.innerHTML = `${error ? '<i class="aviso__error">!</i>' : I.check}<span>${esc(texto)}</span>${deshacer ? '<button type="button" class="aviso__deshacer">Deshacer</button>' : ''}${enlaces.map(e =>
    `<a class="aviso__deshacer" href="${esc(e.href)}"${e.href.startsWith('#') ? '' : ' target="_blank" rel="noopener"'}>${esc(e.texto)}</a>`).join('')}`;
  document.body.append(t); requestAnimationFrame(() => t.classList.add('visible'));
  const cerrar = () => { t.classList.remove('visible'); setTimeout(() => t.remove(), 400); };
  let reloj = setTimeout(cerrar, error || deshacer || enlaces.length ? 7000 : 4000);
  // mientras el mouse o el foco (teclado) están encima, no se va
  const pausar = () => clearTimeout(reloj);
  const seguir = () => { clearTimeout(reloj); if (!t.matches(':hover') && !t.contains(document.activeElement)) reloj = setTimeout(cerrar, 2500); };
  t.addEventListener('pointerenter', pausar);
  t.addEventListener('pointerleave', seguir);
  t.addEventListener('focusin', pausar);
  t.addEventListener('focusout', () => setTimeout(seguir, 0));
  if (deshacer) t.querySelector('button.aviso__deshacer').addEventListener('click', () => { clearTimeout(reloj); cerrar(); deshacer(); });
  t.querySelectorAll('a.aviso__deshacer').forEach((a, j) => a.addEventListener('click', () => { clearTimeout(reloj); cerrar(); enlaces[j].alTocar?.(); }));
}
let numDialogo = 0;
/** Diálogo con formulario. Devuelve el <dialog> (para enlazar algo más, como una lista que depende de otra). */
function dialogo(titulo, campos, enviar, boton = 'Guardar') {
  const d = document.createElement('dialog'); d.className = 'dialogo';
  const tid = `dialogo-t-${++numDialogo}`;
  d.setAttribute('aria-labelledby', tid);
  d.innerHTML = `<form method="dialog"><header><h3 id="${tid}">${esc(titulo)}</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="dialogo__campos">${campos}</div><p class="dialogo__error" role="alert"></p>
    <footer><button type="button" class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--tinta" value="ok">${esc(boton)}</button></footer></form>`;
  document.body.append(d); d.showModal();
  $$('[data-cerrar]', d).forEach(b => b.addEventListener('click', () => d.close()));
  d.addEventListener('close', () => d.remove());
  $('form', d).addEventListener('submit', e => {
    const datos = Object.fromEntries(new FormData(e.target));
    const error = enviar(datos);
    if (error) { e.preventDefault(); $('.dialogo__error', d).textContent = error; }
  });
  const primero = $('input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea', d); if (primero) primero.focus();
  return d;
}
// cada campo con su etiqueta asociada (for + id), para los lectores de pantalla
let numCampo = 0;
const campo = (etq, html) => {
  const propio = /\sid="([^"]+)"/.exec(html)?.[1];
  const id = propio ?? `campo-${++numCampo}`;
  const control = propio ? html : html.replace(/<(input|select|textarea)\b/, `<$1 id="${id}"`);
  return `<label class="campo" for="${id}"><span>${etq}</span>${control}</label>`;
};
const opcionesContactos = sel => db.contactos().map(x => `<option value="${x.id}"${x.id === sel ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('');

// ---------------------------------------------------------------- productos de una venta
const productosDelNegocio = () => (db.bot().conocimiento?.productos ?? []).filter(p => p.nombre.trim());
let numLista = 0;
/**
 * Filas «producto · cantidad · precio» dentro de un diálogo. Escogiendo de la lista se pone el precio solo, y de las
 * filas salen el texto y el monto (mientras no se hayan escrito a mano). leer() → { lineas } o { error }.
 */
function selectorLineas(caja, { texto, monto, inicial = [] }) {
  const lista = productosDelNegocio(), dl = `lista-prod-${++numLista}`;
  const porNombre = new Map(lista.map(p => [Rp.claveProducto(p.nombre), p]));
  caja.innerHTML = `<span class="lin__tit">Productos <small>opcional · para saber cuánto vendes de cada uno</small></span>
    <div class="lin__filas"></div><button type="button" class="enlace-btn lin__mas">+ Agregar producto</button>
    <datalist id="${dl}">${lista.map(p => `<option value="${esc(p.nombre)}">${esc(p.precio)}</option>`).join('')}</datalist>`;
  const filas = $('.lin__filas', caja), crudas = () => $$('.lin__fila', filas).map(f => ({ concepto: $('.lin__nom', f).value.trim(), cantidad: $('.lin__cant', f).value, precio: $('.lin__precio', f).value }));
  const completas = () => Rp.lineasDe(crudas().filter(l => l.precio !== '').map(l => ({ ...l, cantidad: +l.cantidad, precio: +l.precio })));
  let puesto = { texto: inicial.length ? Rp.textoDeLineas(inicial) : '', monto: inicial.length ? Rp.totalDeLineas(inicial) : 0 };
  const sumar = () => {
    const l = completas(), t = l.length ? Rp.textoDeLineas(l) : '', m = l.length ? Rp.totalDeLineas(l) : 0;
    if (!texto.value.trim() || texto.value === puesto.texto) texto.value = t;
    if (!monto.value || +monto.value === puesto.monto) monto.value = m || '';
    puesto = { texto: t, monto: m };
  };
  const agregar = (l = {}) => {
    const f = document.createElement('div'); f.className = 'lin__fila';
    f.innerHTML = `<input class="lin__nom" list="${dl}" maxlength="80" placeholder="Producto" aria-label="Producto" autocomplete="off" value="${esc(l.concepto ?? '')}">
      <input class="lin__cant" type="number" min="0" step="any" aria-label="Cantidad" value="${esc(String(l.cantidad ?? 1))}">
      <input class="lin__precio" type="number" min="0" step="0.01" placeholder="Precio" aria-label="Precio de cada uno" value="${esc(String(l.precio ?? ''))}">
      <button type="button" class="icono-btn lin__quitar" aria-label="Quitar producto">${I.cerrar}</button>`;
    filas.append(f);
    const nom = $('.lin__nom', f), precio = $('.lin__precio', f);
    let automatico = '';
    nom.addEventListener('input', () => {
      const p = porNombre.get(Rp.claveProducto(nom.value)), v = p ? Rp.precioFijo(p.precio) : null;
      if (!precio.value || precio.value === automatico) { automatico = v === null ? '' : String(v); precio.value = automatico; }
      sumar();
    });
    // al salir del campo queda escrito como en la lista
    nom.addEventListener('change', () => { const p = porNombre.get(Rp.claveProducto(nom.value)); if (p) { nom.value = p.nombre; sumar(); } });
    f.addEventListener('input', e => { if (e.target !== nom) sumar(); });
    $('.lin__quitar', f).addEventListener('click', () => { f.remove(); sumar(); });
    return f;
  };
  inicial.forEach(agregar);
  if (!inicial.length && lista.length) agregar();
  $('.lin__mas', caja).addEventListener('click', () => $('.lin__nom', agregar()).focus());
  return {
    leer() {
      if (caja.hidden) return { lineas: [] };
      const usadas = crudas().filter(l => l.concepto || l.precio !== '');
      if (usadas.length > Rp.MAX_LINEAS) return { error: `Máximo ${Rp.MAX_LINEAS} productos.` };
      const mal = usadas.find(l => !l.concepto || !(+l.cantidad > 0) || l.precio === '' || !(+l.precio >= 0));
      if (mal) return { error: mal.concepto ? `Falta la cantidad o el precio de «${mal.concepto}».` : 'Ponle nombre al producto.' };
      return { lineas: usadas.map(l => ({ concepto: l.concepto, cantidad: +l.cantidad, precio: +l.precio })) };
    },
  };
}
const HUECO_LINEAS = '<div class="campo lin" data-lin></div>';

/** «Tus productos»: la misma lista que usa el bot, editable desde Reportes. */
function dialogoProductos() {
  const fila = (p = {}) => `<div class="lin__fila lin__fila--lista" data-detalle="${esc(p.detalle ?? '')}">
    <input class="lin__nom" maxlength="80" placeholder="Producto o servicio" aria-label="Producto" value="${esc(p.nombre ?? '')}">
    <input class="lin__precio" maxlength="20" placeholder="Precio" aria-label="Precio" value="${esc(p.precio ?? '')}">
    <button type="button" class="icono-btn lin__quitar" aria-label="Quitar producto">${I.cerrar}</button></div>`;
  const actuales = productosDelNegocio();
  const d = dialogo('Tus productos', `<p class="nota">Lo que vendes. Es la misma lista que usa tu bot para dar precios y cotizar.</p>
    <div class="campo lin__filas lin__filas--lista">${(actuales.length ? actuales : [{}]).map(fila).join('')}</div>
    <button type="button" class="enlace-btn lin__mas">+ Agregar producto</button>`,
    () => {
      const productos = $$('.lin__fila', d).map(f => ({ nombre: $('.lin__nom', f).value.trim(), precio: $('.lin__precio', f).value.trim(), detalle: f.dataset.detalle })).filter(p => p.nombre);
      if (productos.length > db.BOT_MAX_PRODUCTOS) return `Máximo ${db.BOT_MAX_PRODUCTOS} productos.`;
      const b = db.bot(); db.guardarBot({ ...b, conocimiento: { ...b.conocimiento, productos } });
      aviso('Productos guardados'); render();
    });
  const filas = $('.lin__filas', d);
  filas.addEventListener('click', e => e.target.closest('.lin__quitar')?.parentElement.remove());
  $('.lin__mas', d).addEventListener('click', () => { filas.insertAdjacentHTML('beforeend', fila()); $('.lin__nom', filas.lastElementChild).focus(); });
}

// ---------------------------------------------------------------- ayuda
/** «¿Tienes dudas?»: el tipo de problema y el mensaje le llegan por correo a Enlaza; al lado, respuestas rápidas. */
const trazo = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TEMAS_DUDA = [   // nombre (el mismo en la función «suscripcion»), qué cubre, dibujo y qué se le pide que cuente
  ['Error técnico', 'Sale un error o se traba', '<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17v.01"/>', '¿Qué decía el error y qué estabas haciendo?'],
  ['Algo no funciona', 'Un botón o una función', '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>', '¿Qué tocaste, qué esperabas y qué pasó?'],
  ['Cobros y pagos', 'Yappy, facturas, cobros', '<rect x="3" y="5.5" width="18" height="13" rx="2.500"/><path d="M3 10h18M7 14.500h4"/>', '¿Qué cobro o pago es? Pon el número si lo tienes.'],
  ['Canales y bot', 'WhatsApp, Messenger, bot', '<path d="M20 11.500a7.500 7.500 0 0 1-11 6.600L4 19.500l1.400-4.300A7.500 7.500 0 1 1 20 11.500z"/><path d="M9 11.500h.01M12.500 11.500h.01M16 11.500h.01"/>', '¿Qué canal es y qué pasa con los mensajes?'],
  ['Mi plan', 'Precio, límites, renovar', '<path d="m12 3.500 2.600 5.300 5.900.9-4.300 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800-4.300-4.100 5.900-.9z"/>', '¿Qué quieres saber o cambiar de tu plan?'],
  ['Otra cosa', 'Si no es ninguna de estas', '<circle cx="12" cy="12" r="8.500"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>', 'Cuéntanos con tus palabras.'],
];
const FRECUENTES = [
  ['¿Cómo conecto WhatsApp u otro canal?', 'En Ajustes y canales, toca el canal y sigue los pasos.', '#/ajustes', 'Ir a Ajustes'],
  ['¿Cómo le cobro a un cliente?', 'En Cobros, toca «Nuevo cobro» y mándaselo por el chat.', '#/cobros', 'Ir a Cobros'],
  ['¿Cómo enseño a mi bot?', 'En Bot armas sus respuestas y lo pruebas antes de encenderlo.', '#/bot', 'Ir al Bot'],
  ['¿Cómo pago o renuevo mi plan?', 'En Tu plan eliges el plan y pagas con Yappy.', '#/plan', 'Ir a Tu plan'],
];
function abrirAyuda(escrito = '', tema = '') {
  const pista = t => TEMAS_DUDA.find(x => x[0] === t)?.[3] ?? 'Elige arriba de qué se trata y cuéntanos qué pasó.';
  const correo = db.enModoReal() ? db.correoUsuario() : '';
  const d = dialogo('¿De qué se trata?', `
    <div class="ayuda__temas" role="radiogroup" aria-label="Tipo de problema">${TEMAS_DUDA.map(([n, que, dibujo]) => `<label><input type="radio" name="tema" value="${n}"${n === tema ? ' checked' : ''}><span>${trazo(dibujo)}<b>${n}</b><small>${que}</small></span></label>`).join('')}</div>
    <div class="ayuda__texto"><textarea name="mensaje" rows="4" maxlength="1500" aria-label="Tu duda" placeholder="${esc(pista(tema))}">${esc(escrito)}</textarea><small data-cuenta></small></div>`, datos => {
    const mensaje = String(datos.mensaje ?? '').trim(), elegido = String(datos.tema ?? '');
    if (!elegido) return 'Elige de qué se trata.';
    if (mensaje.length < 5) return 'Cuéntanos un poco más.';
    db.enviarDuda(mensaje, elegido).then(r => {
      if (r.ok) return aviso(r.demo ? 'Demostración: aquí tu duda nos llegaría por correo.' : 'Recibimos tu duda. Te respondemos pronto.');
      aviso(r.error || 'No se pudo enviar. Inténtalo otra vez.', true);
      abrirAyuda(mensaje, elegido);
    });
  }, 'Enviar mi duda');
  d.classList.add('dialogo--ayuda');
  const lado = document.createElement('aside'); lado.className = 'ayuda__lado';
  lado.innerHTML = `<i class="ayuda__insignia">${trazo('<circle cx="12" cy="12" r="9"/><path d="M9.400 9.300a2.700 2.700 0 1 1 3.800 2.700c-.800.400-1.200 1-1.200 1.800M12 17v.01"/>')}</i>
    <h4>¿En qué te ayudamos?</h4>
    <p>Somos el equipo de Enlaza. Te respondemos ${correo ? `a <b>${esc(correo)}</b>` : 'al correo de tu cuenta'}.</p>
    <p class="ayuda__sub">Respuestas rápidas</p>
    ${FRECUENTES.map(([p, r, href, ir]) => `<details class="ayuda__faq" name="faq"><summary>${p}</summary><p>${r} <a href="${href}" data-ayuda-ir>${ir} →</a></p></details>`).join('')}
    <a class="ayuda__wa" href="${waEnlaza(`Hola Enlaza Studio, soy de ${db.negocio().nombre} y tengo una duda.`)}" target="_blank" rel="noopener">${I.wa}<span><b>¿Es urgente?</b><small>Escríbenos por WhatsApp</small></span></a>`;
  $('form', d).prepend(lado);
  const caja = $('textarea', d), cuenta = $('[data-cuenta]', d);
  const contar = () => { cuenta.textContent = `${caja.value.length} de 1500`; };
  caja.addEventListener('input', contar); contar();
  $$('[name=tema]', d).forEach(r => r.addEventListener('change', () => { caja.placeholder = pista(r.value); caja.focus(); }));
  $$('[data-ayuda-ir]', d).forEach(a => a.addEventListener('click', () => d.close()));
  document.activeElement?.blur();
}

// ---------------------------------------------------------------- prueba gratis y plan
const WA_ENLAZA = '50765523134';
const waEnlaza = texto => `https://wa.me/${WA_ENLAZA}?text=${encodeURIComponent(texto)}`;
const fechaLarga = iso => new Date(iso).toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric' });
const dolares = n => `$${Number(n).toFixed(2)}`;
/** Aviso arriba del panel: la prueba (por empezar o corriendo) o el plan que vence o ya venció (con días de gracia). */
function bandaPrueba() {
  const p = db.prueba();
  if (p.estado === 'por-empezar') return `<div class="prueba-banda">${I.reloj}<span><b>Tienes 2 días gratis (48 horas).</b> Las horas empiezan a contar cuando conectas tu primer canal (WhatsApp, el chat de tu página, Telegram…), para que las uses con clientes de verdad.</span><a class="btn btn--mini btn--tinta" href="#/ajustes">Conectar un canal</a></div>`;
  if (p.estado === 'activa') {
    const queda = p.horas <= 24 ? `te ${p.horas === 1 ? 'queda 1 hora' : `quedan ${p.horas} horas`}` : `te quedan ${p.dias} días`;
    return `<div class="prueba-banda${p.horas <= 24 ? ' prueba-banda--ultimo' : ''}">${I.reloj}<span><b>Prueba gratis: ${queda}.</b> Si te sirve, elige tu plan y sigues igual, sin perder nada.</span><a class="btn btn--mini btn--tinta" href="#/plan">Elegir plan</a></div>`;
  }
  const e = db.estadoPlan();
  if (e.estado === 'vence-pronto') return `<div class="prueba-banda">${I.reloj}<span><b>Tu plan vence el ${fechaLarga(e.hasta)}</b> (${e.dias === 1 ? 'falta 1 día' : `faltan ${e.dias} días`}). Renueva tu pago para seguir sin interrupciones.</span><a class="btn btn--mini btn--tinta" href="#/plan">Renovar</a></div>`;
  if (e.estado === 'gracia') return `<div class="prueba-banda prueba-banda--ultimo">${I.reloj}<span><b>Tu plan venció el ${fechaLarga(e.hasta)}.</b> Todo sigue funcionando hasta el ${fechaLarga(e.gracia)}; renueva antes para que el bot no se detenga.</span><a class="btn btn--mini btn--tinta" href="#/plan">Renovar</a></div>`;
  return '';
}
/** Con el plan Básico solo se abren el bot y la bandeja (más el plan y los ajustes). */
const abreConPlan = r => !db.soloMenu() || ['conversaciones', 'bot', 'plan', 'ajustes', 'admin'].includes(r);
/** El nivel del bot de cada plan: tres barritas que suben de plan en plan. */
const nivelBot = p => `<span class="nivel"><span class="nivel__barras" aria-hidden="true">${[1, 2, 3, 4].map(n => `<i${n <= p.nivel ? ' class="si"' : ''}></i>`).join('')}</span><strong>${p.bot}</strong><em>${p.lema}</em></span>`;
/** En pausa (la prueba terminó sin plan, o el plan venció y pasó la gracia): el panel muestra los planes. */
function vistaPausa() {
  const vencido = db.estadoPlan().estado === 'vencido';
  const tarjetas = Object.entries(db.PLANES_PAGOS).map(([k, p]) => `<article class="pausa__plan${k === 'negocio' ? ' pausa__plan--top' : ''}">${k === 'negocio' ? '<span class="pausa__sello">Recomendado</span>' : ''}<h3>${p.nombre}</h3><p class="pausa__precio"><b>${dolares(p.precio)}</b>/mes</p>${nivelBot(p)}<p>${p.texto}</p><a class="btn ${i === 1 ? 'btn--verde' : 'btn--suave'}" href="#/plan/${k}">${I.pago} Elegir ${p.nombre}</a></article>`).join('');
  return `<section class="pausa"><span class="pausa__ico">${I.reloj}</span><h2>${vencido ? 'Tu plan venció' : 'Tu prueba gratis terminó'}</h2>
    <p>Tus clientes, chats, cotizaciones y cobros siguen guardados. Mientras ${vencido ? 'renuevas tu pago' : 'eliges un plan'}, el bot no contesta y no salen mensajes ni recordatorios.</p>
    <div class="pausa__planes">${tarjetas}</div>
    <p class="nota">Precios en dólares. Esta es tu única mensualidad: Meta cobra aparte, por mensaje. Pagas por Yappy o transferencia y lo activamos apenas confirmamos tu pago. ¿Dudas? <a href="${waEnlaza(`Hola Enlaza Studio, tengo una duda sobre el plan de ${db.negocio().nombre}.`)}" target="_blank" rel="noopener">Escríbenos</a>.</p></section>`;
}

/** El plan en pocas palabras, para la tarjeta de la barra y la de Ajustes.
 *  tono: 'calmo' (todo al día), 'fuerte' (toca elegir plan) o 'urgente' (por vencer o vencido). */
function planCorto() {
  if (!db.enModoReal()) return { texto: `Desde ${dolares(db.PLANES_PAGOS.basico.precio)} al mes`, boton: 'Ver planes', tono: 'fuerte' };
  const N = db.negocio(), p = db.prueba(), e = db.estadoPlan();
  if (p.estado === 'por-empezar') return { texto: 'Prueba gratis de 2 días', boton: 'Ver planes', tono: 'fuerte' };
  if (p.estado === 'activa') return { texto: p.horas <= 24 ? `Prueba: ${p.horas === 1 ? 'queda 1 hora' : `quedan ${p.horas} horas`}` : `Prueba: quedan ${p.dias} días`, boton: 'Elegir plan', tono: p.horas <= 24 ? 'urgente' : 'fuerte' };
  if (p.estado === 'terminada') return { texto: 'Tu prueba terminó', boton: 'Elegir plan', tono: 'urgente' };
  if (e.estado === 'vence-pronto') return { texto: e.dias === 1 ? 'Vence mañana' : `Vence en ${e.dias} días`, boton: 'Renovar', tono: 'urgente' };
  if (e.estado === 'gracia' || e.estado === 'vencido') return { texto: 'Tu plan venció', boton: 'Renovar', tono: 'urgente' };
  if (e.estado === 'al-dia') return { texto: `${db.nombrePlan(N.plan)} · al día`, boton: 'Ver plan', tono: 'calmo' };
  return { texto: N.plan === 'activo' ? 'No vence' : db.nombrePlan(N.plan), boton: 'Ver planes', tono: 'calmo' };
}
/** La entrada a «Tu plan», siempre a la vista en la barra lateral: cuando toca pagar, una tarjeta que llama la atención. */
function tarjetaPlan(ruta) {
  const t = planCorto(), calmo = t.tono === 'calmo';
  const titulo = calmo ? 'Tu plan' : t.boton === 'Renovar' ? 'Renueva tu plan' : 'Activa tu plan';
  const precio = calmo || t.boton === 'Renovar' ? '' : `<div class="lado__plan-precio"><b>${dolares(db.PLANES_PAGOS.basico.precio)}</b><small>al mes</small></div>`;
  const estado = !db.enModoReal() ? 'Bot, chats y cobros' : t.texto;
  const chispa = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.1 6.4L20.5 10l-6.4 2.1L12 18.5l-2.1-6.4L3.5 10l6.4-1.6zM19 15l.9 2.6 2.6.9-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9z"/></svg>';
  return `<a href="#/plan" class="lado__plan lado__plan--${t.tono}"${ruta === 'plan' ? ' aria-current="page"' : ''} title="${titulo}: ${esc(t.texto)}"><i class="lado__plan-ico">${calmo ? I.pago : chispa}</i><div class="lado__plan-txt"><b>${titulo}</b><small>${esc(estado)}</small></div><div class="lado__plan-pie">${precio}<em class="lado__plan-btn">${calmo ? t.boton : `${t.boton} →`}</em></div></a>`;
}

/** La entrada a «Tu plan» en la barra de arriba: un botón, con el estado al pasar el puntero. */
function planArriba(ruta) {
  const t = planCorto();
  if (t.tono === 'calmo' && !db.soloMenu()) return '';
  const texto = t.boton === 'Renovar' ? 'Renovar plan' : t.tono === 'calmo' ? 'Mejorar plan' : 'Activar plan';
  return `<a href="#/plan" class="arriba__plan arriba__plan--${t.tono}"${ruta === 'plan' ? ' aria-current="page"' : ''} title="${esc(t.texto)}">${I.pago}<span>${texto}</span></a>`;
}

/** Cómo está el plan, en una frase (Tu plan y Ajustes). */
function textoPlan() {
  const N = db.negocio(), p = db.prueba(), e = db.estadoPlan(), nombre = db.nombrePlan(N.plan);
  if (!db.enModoReal()) return 'Estás en la demostración: aquí verías tu plan y avisarías tus pagos. Nada se cobra.';
  if (p.estado === 'por-empezar') return '<b>Prueba gratis.</b> Las 48 horas empiezan cuando conectas tu primer canal.';
  if (p.estado === 'activa') return `<b>Prueba gratis.</b> ${p.horas <= 24 ? `Te ${p.horas === 1 ? 'queda 1 hora' : `quedan ${p.horas} horas`}` : `Te quedan ${p.dias} días`}.`;
  if (p.estado === 'terminada') return '<b>Tu prueba gratis terminó.</b> Elige un plan y avísanos tu pago para seguir.';
  if (e.estado === 'al-dia') return `<b>Plan ${nombre}.</b> Pagado hasta el ${fechaLarga(e.hasta)}.`;
  if (e.estado === 'vence-pronto') return `<b>Plan ${nombre}.</b> Vence el ${fechaLarga(e.hasta)} (${e.dias === 1 ? 'falta 1 día' : `faltan ${e.dias} días`}).`;
  if (e.estado === 'gracia') return `<b>Plan ${nombre}: venció el ${fechaLarga(e.hasta)}.</b> Sigue funcionando hasta el ${fechaLarga(e.gracia)}.`;
  if (e.estado === 'vencido') return `<b>Plan ${nombre}: venció.</b> Tu cuenta está en pausa hasta que renueves tu pago.`;
  return N.plan === 'activo' ? '<b>Tu plan no vence.</b>' : `<b>Plan ${nombre}.</b>`;
}
const ESTADO_PAGO = { por_confirmar: ['pill--por', 'Por confirmar'], confirmado: ['pill--pagado', 'Confirmado'], rechazado: ['pill--vencido', 'No confirmado'],
  en_proceso: ['pill--por', 'En proceso'], fallido: ['pill--vencido', 'No aprobado'] };
const METODO = { yappy: 'Yappy', tarjeta: 'Tarjeta', transferencia: 'Transferencia' };
const filaPago = (p, negocio = '') => {
  const [cls, txt] = ESTADO_PAGO[p.estado] ?? ['', p.estado];
  return `<li class="pagos-sus__fila"><span class="crece"><b>${negocio ? `${esc(negocio)} · ` : ''}${esc(db.nombrePlan(p.plan))}${p.meses > 1 ? ` · ${p.meses} meses` : ''} · ${dolares(p.monto)}</b>
    <small>${METODO[p.metodo] ?? esc(p.metodo)}${p.proveedor ? ' en línea' : ''} · ${fechaLarga(p.creado)}${p.referencia ? ` · ${esc(p.referencia)}` : ''}</small>
    ${['rechazado', 'fallido'].includes(p.estado) && p.nota_admin ? `<small class="pagos-sus__nota">${esc(p.nota_admin)}</small>` : ''}</span>
    ${p.comprobante_ruta ? `<button type="button" class="btn btn--mini btn--suave" data-ver-pago="${esc(p.id)}">Ver comprobante</button>` : ''}
    <span class="pill ${cls}">${txt}</span></li>`;
};

// ---------------------------------------------------------------- marco
function marco(ruta, contenido) {
  const N = db.negocio();
  if (db.enPausa() && !['ajustes', 'plan', 'admin'].includes(ruta)) contenido = vistaPausa();
  const R = db.resumen();
  // contadores del menú: solo lo que pide hacer algo (chats sin leer; cobros vencidos o con comprobante por revisar)
  const sinLeer = db.conversaciones().filter(c => c.no_leidos).length;
  const cobrosAccion = R.vencidos.length + R.porConfirmar;
  const contador = r => r === 'conversaciones' && sinLeer ? `<b class="lado__num--chat" title="${plural(sinLeer, 'chat sin leer', 'chats sin leer')}">${sinLeer}</b>`
    : r === 'cobros' && cobrosAccion ? `<b class="${R.vencidos.length ? 'num--urge' : 'num--aviso'}" title="${[R.vencidos.length && plural(R.vencidos.length, 'vencido', 'vencidos'), R.porConfirmar && `${R.porConfirmar} por confirmar`].filter(Boolean).join(' · ')}">${cobrosAccion}</b>` : '';
  const enlaceMenu = r => { const [, t, ic] = RUTAS.find(x => x[0] === r); return `<a href="#/${r}" class="${r === ruta ? 'activo' : ''}"${r === ruta ? ' aria-current="page"' : ''} title="${t}">${ICONO_MENU[r] ?? I[ic]}<span>${t.replace('Conversaciones', 'Chats').replace('Automatizaciones', 'Automati\u00adzaciones')}</span>${contador(r)}</a>`; };
  const dueno = db.soyDueno();
  const menu = MENU.filter(([, rs]) => dueno || !rs.includes('bot')).map(([grupo, rs]) => [grupo, rs.filter(abreConPlan)]).filter(([, rs]) => rs.length).map(([grupo, rs]) => `<span class="lado__grupo" aria-hidden="true">${grupo}</span>${rs.map(enlaceMenu).join('')}`).join('');
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  // En computadora la navegación va arriba, en una sola barra; la lateral queda como cajón del celular (≤860px).
  // En pantallas angostas, Bot y Automatizaciones se guardan en «Herramientas».
  const herramientas = ['bot', 'automatizaciones'];
  // «Cotizaciones» no tiene entrada propia arriba: se entra desde «Hoy toca», que queda encendida.
  const delMenu = MENU.flatMap(([, rs]) => rs).filter(r => r !== 'presupuestos' && (dueno || r !== 'bot') && abreConPlan(r));
  const enSeccion = r => r === ruta || (r === 'cotizaciones' && ruta === 'presupuestos');
  const enlaceArriba = (r, clase = '') => { const [, t] = RUTAS.find(x => x[0] === r); return `<a href="#/${r}" class="${[clase, enSeccion(r) ? 'activo' : ''].join(' ').trim()}"${r === ruta ? ' aria-current="page"' : ''}>${t}${contador(r)}</a>`; };
  const guardadas = delMenu.filter(r => herramientas.includes(r));
  const arriba = `<header class="arriba">
      <a class="arriba__marca" href="#/inicio" title="Inicio">${LOGO}<span>Enlaza Studio</span></a>
      <nav class="arriba__menu" aria-label="Secciones">${delMenu.map(r => enlaceArriba(r, herramientas.includes(r) ? 'arriba__extra' : '')).join('')}${guardadas.length ? `<details class="arriba__mas" data-flota><summary class="${guardadas.includes(ruta) ? 'activo' : ''}">Herramientas <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></summary><div>${guardadas.map(r => enlaceArriba(r)).join('')}</div></details>` : ''}</nav>
      <div class="arriba__der">
        ${dueno ? planArriba(ruta) : ''}
        <button type="button" class="arriba__ico arriba__lupa" id="arriba-buscar" title="Buscar clientes" aria-label="Buscar clientes">${I.lupa}</button>
        <button type="button" class="arriba__ico arriba__avisos" id="avisos-arriba" aria-pressed="${avisos.avisosPuestos()}" title="${avisos.avisosPuestos() ? 'Avisos de mensajes nuevos: puestos' : 'Avisarme cuando llegue un mensaje'}" aria-label="Avisos de mensajes nuevos">${CAMPANA}</button>
        <a href="#/ajustes" class="arriba__ico${ruta === 'ajustes' ? ' activo' : ''}"${ruta === 'ajustes' ? ' aria-current="page"' : ''} title="${dueno ? 'Ajustes y canales' : 'Tu equipo'}" aria-label="${dueno ? 'Ajustes y canales' : 'Tu equipo'}">${ICONO_MENU.ajustes}</a>
        <button type="button" class="arriba__ico arriba__ayuda" data-ayuda title="¿Tienes dudas? Pregúntanos" aria-label="¿Tienes dudas?">${ICONO_MENU.dudas}</button>
        <span id="arriba-cuenta"></span>
      </div>
    </header>`;
  // celular y tableta: barra de arriba (logo, sección, buscar y yo) y barra de abajo con lo que más se usa
  const permitido = r => abreConPlan(r) && (dueno || r !== 'bot');
  const titulo = { plan: 'Tu plan', admin: 'Administración', ajustes: dueno ? 'Ajustes' : 'Tu equipo', conversaciones: 'Chats' }[ruta] ?? RUTAS.find(x => x[0] === ruta)?.[1] ?? '';
  const fijas = ['inicio', 'conversaciones', 'cotizaciones', 'clientes', 'bot', 'cobros', 'ajustes'].filter(permitido).slice(0, 3);
  const CORTOS = { inicio: 'Inicio', conversaciones: 'Chats', cotizaciones: 'Hoy toca', clientes: 'Clientes', bot: 'Bot', cobros: 'Cobros', ajustes: 'Ajustes' };
  const cuantos = { conversaciones: sinLeer, cotizaciones: fijas.includes('cotizaciones') ? porHacerHoy() : 0, cobros: cobrosAccion };
  const pestana = r => `<a href="#/${r}"${r === ruta ? ' aria-current="page"' : ''}>${ICONO_MENU[r]}<span>${CORTOS[r]}</span>${cuantos[r] ? `<em>${cuantos[r] > 99 ? '99+' : cuantos[r]}</em>` : ''}</a>`;
  const pideAlgo = (cobrosAccion && !fijas.includes('cobros')) || (dueno && planCorto().tono === 'urgente');
  const tabsCel = `<nav class="cel-tabs" aria-label="Lo más usado">
      ${fijas.slice(0, 2).map(pestana).join('')}
      ${permitido('clientes') ? `<button type="button" class="cel-crear" id="cel-crear" aria-label="Crear"><i>${I.mas}</i></button>` : ''}
      ${fijas.slice(2).map(pestana).join('')}
      <button type="button" id="cel-mas" aria-controls="lado"${fijas.includes(ruta) ? '' : ' aria-current="page"'}>${ICONO_MAS}<span>Más</span>${pideAlgo ? '<em class="punto"><span class="solo-lector">Hay algo por atender</span></em>' : ''}</button>
    </nav>`;
  const cuentaHtml = `        <details class="micuenta" id="cuenta">
          <summary class="micuenta__btn" aria-label="Tu cuenta" title="Tu cuenta"><span class="micuenta__av">${iniciales(miNombre() || N.nombre)}</span><span class="micuenta__nom">${esc((miNombre() || N.nombre || '').split(' ')[0])}</span><svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></summary>
          <div class="micuenta__menu">
            <div class="micuenta__quien"><span class="micuenta__av micuenta__av--grande">${iniciales(miNombre() || N.nombre)}</span><span><b>${esc(miNombre() || N.nombre)}</b><small>${db.enModoReal() ? esc(db.correoUsuario()) : 'Modo demostración'}</small><small class="micuenta__negocio">${esc(N.nombre)}</small></span></div>
            <a href="#/ajustes" class="micuenta__item"><span>${dueno ? 'Ajustes del negocio' : 'Tu equipo'}</span></a>
            ${dueno ? '<a href="#/plan" class="micuenta__item"><span>Tu plan y pagos</span></a>' : ''}
            ${db.esAdminEnlaza() ? '<a href="#/admin" class="micuenta__item"><span>Administración</span></a>' : ''}
            <hr class="micuenta__sep">
            <button type="button" class="micuenta__tema" id="tema" role="switch" aria-checked="${temaOscuro()}"><span>Modo oscuro</span><i aria-hidden="true"></i></button>
            <button type="button" class="micuenta__item micuenta__ayuda" data-ayuda><span>¿Tienes dudas?</span></button>
            <a href="/" class="micuenta__item"><span>Ir a enlazastudio.com</span></a>
            <button type="button" class="micuenta__item micuenta__salir" id="salir">${db.enModoReal() ? 'Cerrar sesión' : 'Salir de la demostración'}</button>
          </div>
        </details>`;
  const pruebaHtml = db.enModoReal() && dueno ? bandaPrueba() : '';
  const bandasHtml = `${db.enModoReal() || db.INCRUSTADA ? '' : `<div class="demo-banda" role="note">${I.info}<span><b>Modo demostración · Datos de ejemplo</b><span class="demo-banda__resto"> Nada de esto es de un negocio real: no se envían mensajes ni se cobra. Lo que cambies se guarda solo en este navegador.</span></span><span class="demo-banda__botones"><a class="btn btn--mini btn--suave" href="/" id="demo-volver">Volver al sitio</a>${db.hayConexion() ? '<button class="btn btn--mini btn--tinta" id="demo-crear">Crear cuenta</button>' : ''}</span></div>`}
      ${pruebaHtml}`;
  if (MENU_AL_LADO.matches) return marcoPanel({ ruta, contenido, N, dueno, sinLeer, cobrosAccion, R, pruebaHtml, cuentaHtml });
  return `<div class="portal">
    ${arriba}
    <aside class="lado" id="lado">
      <a class="lado__marca" href="#/inicio">${LOGO}<span>Enlaza Studio</span></a>
      <nav class="lado__menu">${menu}</nav>
      <div class="lado__pie">
        ${dueno ? tarjetaPlan(ruta) : ''}
        <a href="#/ajustes" class="${ruta === 'ajustes' ? 'activo' : ''}"${ruta === 'ajustes' ? ' aria-current="page"' : ''} title="${dueno ? 'Ajustes y canales' : 'Tu equipo'}">${ICONO_MENU.ajustes}<span>${dueno ? 'Ajustes y canales' : 'Tu equipo'}</span></a>
        <a href="#" id="pedir-ayuda" title="¿Dudas? Pregúntanos">${ICONO_MENU.dudas}<span>¿Tienes dudas?</span></a>
        <button type="button" class="lado__plegar" id="plegar" title="Ocultar o mostrar el menú"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="4.500"/><path d="M9.500 4v16"/><path class="lado__flecha" d="m16.500 9.500-2.500 2.500 2.500 2.500"/></svg><span>Ocultar menú</span></button>
        <div class="lado__negocio"><span class="avatar">${iniciales(N.nombre)}</span><span><b>${esc(N.nombre)}</b>${db.enModoReal() ? `<span class="lado__modo lado__modo--real">Cuenta real</span>` : '<span class="lado__modo" title="Datos de ejemplo guardados solo en este navegador">Demostración</span>'}</span></div>
      </div>
    </aside>
    <div class="principal">
      <header class="barra">
        <a class="cel-logo" href="#/inicio" aria-label="Inicio">${LOGO}</a>
        <strong class="cel-titulo">${esc(titulo)}</strong>
        ${permitido('clientes') ? `<button type="button" class="cel-ico" id="cel-buscar" aria-label="Buscar clientes">${I.lupa}</button>` : ''}
        <button type="button" class="cel-yo" id="cel-yo" aria-label="Menú y mi cuenta" aria-controls="lado">${iniciales(miNombre() || N.nombre)}</button>
        <button class="icono-btn barra__menu" id="abrir-menu" aria-label="Menú" aria-controls="lado" aria-expanded="false">${I.menu}</button>
        <div class="barra__donde"><small>${saludo}${miNombre() ? `, ${esc(miNombre().split(' ')[0])}` : ''}</small><b>${esc(N.nombre)}</b></div>
        ${dueno ? `<a class="barra__planes" href="#/plan"${ruta === 'plan' ? ' aria-current="page"' : ''} title="Planes y pagos">${I.pago}<span>Planes</span></a>` : ''}
        <label class="buscar">${I.lupa}<input id="buscar" type="search" placeholder="Buscar clientes…" autocomplete="off" aria-label="Buscar clientes"></label>
${cuentaHtml}
      </header>
      ${bandasHtml}
      <main class="vista" id="vista">${contenido}</main>
    </div>
    <div class="cel-velo" id="cel-velo"></div>
    ${tabsCel}
  </div>`;
}

/** Los canales que ya se pueden conectar, a la vista en la barra: a color los conectados y apagados los demás. */
function canalesEnBarra() {
  const lista = ORDEN_CANALES.map(id => ({ k: { id, ...db.CANALES[id] }, e: estadoCanal(id) })).filter(c => c.e.boton);
  if (!lista.length) return '';
  const puestos = lista.filter(c => c.e.pill[1] === 'ok').length;
  const resumen = lista.map(c => `${c.k.nombre}: ${c.e.pill[0].toLowerCase()}`).join(', ');
  return `<a class="pn-canales" href="#/ajustes" title="${esc(resumen)}" aria-label="Tus canales. ${esc(resumen)}">
    <small>Tus canales<b>${puestos} de ${lista.length}</b></small>
    <span>${lista.map(c => marcaCanal(c.k, c.e.pill[1] === 'ok' ? '' : 'apagado')).join('')}</span></a>`;
}
/** Computadora: la barra lateral lo lleva todo (js/panel.js y css/panel.css); quitarBarraEnChat pone la cuenta a su pie. */
function marcoPanel({ ruta, contenido, N, dueno, sinLeer, cobrosAccion, R, pruebaHtml, cuentaHtml }) {
  const extra = location.hash.split('/')[2], enRuta = ruta === 'plan' ? 'ajustes' : ruta;
  const nombreDe = r => RUTAS.find(x => x[0] === r)?.[1] ?? '';
  const hay = r => abreConPlan(r) && (dueno || !['bot', 'automatizaciones'].includes(r));
  const ajuste = ruta === 'plan' || extra === 'plan' ? 'plan' : PESTANAS_AJUSTES.some(p => p[0] === extra) ? extra : 'canales';
  const ICO_AJUSTE = { canales: I.globo, negocio: I.base, pagos: I.pago, equipo: I.crm, plan: I.factura };
  const ICO_REP = { ventas: I.grafica, caja: I.pago, productos: I.base, escapo: I.reloj, atencion: I.chat };
  const detalle = {
    cotizaciones: { n: porHacerHoy(), nTitulo: 'Tareas de hoy que faltan' },
    conversaciones: { n: sinLeer, nTitulo: plural(sinLeer, 'chat sin leer', 'chats sin leer') },
    cobros: { n: cobrosAccion, nTitulo: [R.vencidos.length && plural(R.vencidos.length, 'vencido', 'vencidos'), R.porConfirmar && `${R.porConfirmar} por confirmar`].filter(Boolean).join(' · '),
      sub: [['activos', 'Por cobrar', I.pago, '#/cobros', COB.tab === 'activos' && COB.vista !== 'cliente'], ['pagados', 'Pagados', I.check, '#/cobros', COB.tab === 'pagados'],
        ['cliente', 'Por cliente', I.crm, '#/cobros', COB.tab === 'activos' && COB.vista === 'cliente']] },
    reportes: { sub: VISTAS_REP.map(([id, t]) => [id, t, ICO_REP[id] ?? I.grafica, '#/reportes', vistaReporte === id]) },
  };
  const secciones = ['inicio', 'cotizaciones', 'conversaciones', 'clientes', 'presupuestos', 'cobros', 'reportes', 'bot', 'automatizaciones'].filter(hay)
    .map(r => ({ r, t: nombreDe(r), icono: ICONO_MENU[r] ?? I[RUTAS.find(x => x[0] === r)[2]], ...detalle[r] }));
  secciones.push({ r: 'ajustes', t: dueno ? 'Ajustes' : 'Tu equipo', icono: ICONO_MENU.ajustes,
    sub: !dueno ? null : [...PESTANAS_AJUSTES, ['plan', 'Tu plan', '#/ajustes/plan']].map(([id, t, href]) => [id, t, ICO_AJUSTE[id], href, ajuste === id]) });
  const quien = (miNombre() || N.nombre || '').split(' ')[0];
  return panel.marco({
    ruta: enRuta, contenido, secciones, bandas: pruebaHtml,
    puedeCrear: abreConPlan('clientes'), iconoMas: I.mas, canales: dueno ? canalesEnBarra() : '',
    persona: `<span class="avatar">${iniciales(miNombre() || N.nombre)}</span><span class="pn-quien"><b>${esc(quien)}</b><small>${dueno ? 'Dueño' : 'Equipo'} · ${db.enModoReal() ? esc(N.nombre) : 'demostración'}</small></span>`,
    // abajo del menú: el plan de la cuenta real; en la demostración, crear la cuenta (no la que va metida en la portada)
    extra: db.enModoReal() ? (dueno ? planArriba(ruta) : '') : db.INCRUSTADA || !db.hayConexion() ? ''
      : '<small>Modo demostración</small><button type="button" class="pn-demo" id="demo-crear">Crear cuenta</button>',
    botones: `<button type="button" class="arriba__ico arriba__lupa" id="arriba-buscar" title="Buscar clientes" aria-label="Buscar clientes">${I.lupa}</button>
          <button type="button" class="arriba__ico arriba__avisos" id="avisos-arriba" aria-pressed="${avisos.avisosPuestos()}" title="${avisos.avisosPuestos() ? 'Avisos de mensajes nuevos: puestos' : 'Avisarme cuando llegue un mensaje'}" aria-label="Avisos de mensajes nuevos">${CAMPANA}</button>`,
    ayuda: `<button type="button" class="arriba__ico arriba__ayuda" data-ayuda title="¿Tienes dudas? Pregúntanos" aria-label="¿Tienes dudas?">${ICONO_MENU.dudas}</button>`,
    cuenta: cuentaHtml,
  });
}

const ICONO_MAS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>';
/** Cuántas tareas de hoy faltan (para el número de «Hoy toca»); solo mira, no anota el avance. */
function porHacerHoy() {
  return avanceDelDia(leerDia(), new Date().toDateString(), tareasDeHoy().map(t => t.clave)).pendientes.length;
}
/** La hoja del «+»: lo que se puede crear, cada cosa con una línea que la explica. */
function hojaCrear(grupos, elegir) {
  const d = document.createElement('dialog'); d.className = 'dialogo hoja-crear'; d.setAttribute('aria-labelledby', 'hoja-crear-t');
  d.innerHTML = `<div class="hoja-crear__marco"><h3 id="hoja-crear-t">Crear</h3>
    ${grupos.map(([grupo, cosas]) => `<section><h4>${grupo}</h4>${cosas.map(([id, t, linea]) => `<button type="button" data-crear="${id}"><b>${t}</b><span>${linea}</span></button>`).join('')}</section>`).join('')}
    <footer><button type="button" class="btn btn--suave" data-cerrar>Cerrar</button></footer></div>`;
  document.body.append(d); d.showModal();
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-cerrar]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  $$('[data-crear]', d).forEach(b => b.addEventListener('click', () => { d.close(); elegir(b.dataset.crear); }));
}
/** En el celular las pestañas van en una fila que se desliza: la elegida siempre se ve completa. */
function verPestanaElegida() {
  for (const fila of $$('.aj-tabs, .agenda__filtros, .periodos, .cob__tabs, .lista2__tabs, .filtros-cli__etapas')) {
    if (fila.scrollWidth <= fila.clientWidth + 1) continue;
    const el = fila.querySelector('.activo, [aria-selected="true"], [aria-pressed="true"], [aria-current="page"]'); if (!el) continue;
    const a = el.getBoundingClientRect(), b = fila.getBoundingClientRect();
    fila.scrollLeft += a.left - b.left - (fila.clientWidth - a.width) / 2;
  }
}
// El teclado del celular tapa la pantalla: el chat abierto mide lo que queda a la vista.
if (window.visualViewport) {
  const medir = () => {
    if (visualViewport.scale > 1.01) return;   // acercando con los dedos no se cambia nada
    document.documentElement.style.setProperty('--alto', `${Math.round(visualViewport.height)}px`);
    if (document.body.classList.contains('chat-abierto')) window.scrollTo(0, 0);
  };
  visualViewport.addEventListener('resize', medir); medir();
}
// la hoja «Más» se cierra con Escape
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.remove('menu-abierto'); });

// ---------------------------------------------------------------- vistas
const V = {};

/** Columnas de lo cobrado por mes (solo pagos registrados). */
function graficaMeses(vm) {
  const tope = Math.max(...vm.map(([, v]) => v), 1);
  const n = vm.length - 1, hoyDia = new Date().getDate();
  // el promedio es de los meses completos con ventas: el mes en curso va a medias
  const completos = vm.slice(0, n).map(([, v]) => v).filter(v => v > 0);
  const media = completos.length > 1 ? Math.round(completos.reduce((a, b) => a + b, 0) / completos.length * 100) / 100 : 0;
  const nombre = m => m[0].toUpperCase() + m.slice(1);
  return `<div class="meses" role="group" aria-label="Cobrado por mes"><div class="meses__barras" style="grid-template-columns: repeat(${vm.length}, minmax(0, 1fr))">
    ${media ? `<span class="meses__media" style="--y:${(media / tope).toFixed(3)}"><b>Promedio ${dinero(media)}</b></span>` : ''}
    ${vm.map(([m, v], k) => `<button type="button" class="meses__col${k === n ? ' meses__col--actual' : ''}" style="--h:${Math.max(v / tope, v ? .03 : 0).toFixed(3)}" aria-label="${nombre(m)}: ${dinero(v)}${k === n ? `, hasta el ${hoyDia}` : ''}"><i></i><span class="meses__tip" aria-hidden="true">${nombre(m)} · <b>${dinero(v)}</b></span></button>`).join('')}</div>
    <div class="meses__etq" style="grid-template-columns: repeat(${vm.length}, minmax(0, 1fr))" aria-hidden="true">${vm.map(([m], k) => `<span${k === n ? ' class="actual"' : ''}>${nombre(m)}${k === n ? '*' : ''}</span>`).join('')}</div></div>
    <p class="nota">* El mes en curso muestra lo cobrado hasta el ${hoyDia}: no se compara con meses completos.</p>`;
}
const vacioCaja = (icono, titulo, texto) => `<div class="vacio2 vacio2--caja">${icono}<b>${titulo}</b><p>${texto}</p></div>`;

/** Primeros pasos para un negocio nuevo: cuatro tareas que se marcan solas, en una sola línea con la que sigue.
 *  Se esconde al completarlas (o con «Ocultar»). Solo con una cuenta real: la demostración ya trae todo armado. */
const CLAVE_PASOS = 'enlaza-pasos-ocultos';
function primerosPasos(N) {
  if (!db.enModoReal()) return '';
  try { if (localStorage.getItem(CLAVE_PASOS) === '1') return ''; } catch { /* sin almacenamiento */ }
  const pasos = [
    [N.whatsapp_conectado || db.canales().some(c => c.activo), 'Conecta un canal', 'WhatsApp, el chat de tu página, Telegram o correo: los mensajes llegan a Conversaciones. Tus 2 días de prueba empiezan aquí.', '#/ajustes', I.chat],
    [db.pagos().length > 0, 'Agrega tus formas de pago', 'Yappy, transferencia o efectivo: salen en los cobros.', '#/ajustes/pagos', I.pago],
    [db.bot().activo, 'Arma y enciende tu bot', 'Elige lo que responde cuando un cliente te escribe.', '#/bot', I.bot],
    [db.contactos().length > 0, 'Agrega tu primer cliente', 'O espera: quien te escriba por un canal conectado llega solo.', '#/clientes', I.crm],
  ];
  const hechos = pasos.filter(p => p[0]).length;
  if (hechos === pasos.length) return '';
  const falta = pasos.length - hechos, [, titulo, detalle, href, ico] = pasos.find(p => !p[0]);
  return `<section class="caja pasos-ini" aria-label="Primeros pasos">
      <span class="pasos-ini__ico">${ico}</span>
      <p class="pasos-ini__txt"><b>${falta === 1 ? 'Te falta 1 paso' : `Te faltan ${falta} pasos; sigue`}: ${titulo.charAt(0).toLowerCase() + titulo.slice(1)}</b><small>${detalle}</small></p>
      <div class="pasos-ini__barra" role="progressbar" aria-valuemin="0" aria-valuemax="${pasos.length}" aria-valuenow="${hechos}" aria-label="Primeros pasos completados" title="${hechos} de ${pasos.length} listos"><i style="width:${hechos / pasos.length * 100}%"></i></div>
      <span class="pasos-ini__n">${hechos} de ${pasos.length}</span>
      <a class="btn btn--mini btn--tinta" href="${href}">Empezar ${I.flecha}</a>
      <button type="button" class="btn btn--mini btn--suave" id="ocultar-pasos">Ocultar</button></section>`;
}

// Inicio: el centro del día. Primero lo que pide una acción, luego los números con su periodo claro,
// después la tendencia y lo que pasó. Nada se repite entre secciones: lo urgente va en «Requiere atención»,
// «Próximos cobros» solo muestra lo que todavía no vence y «Actividad» es el historial.
const ACT_DESTINO = { whatsapp: '#/conversaciones', chat_web: '#/conversaciones', telegram: '#/conversaciones', instagram: '#/conversaciones', messenger: '#/conversaciones', web: '#/clientes', seguimiento: '#/cotizaciones', cobro: '#/cobros', pago: '#/cobros', cotizacion: '#/cotizaciones' };
const QUE_HACER = { 0: ['Responde a un cliente', 'chat', 'azul'], 1: ['Confirma un comprobante de pago', 'check', 'ambar'], 2: ['Cobra un pago vencido', 'pago', 'rojo'], 3: ['Manda una cotización', 'factura', 'verde'], 4: ['Retoma una cotización sin respuesta', 'reloj', 'ambar'] };
const cobradoEntre = (desde, hasta) => Cl.entrado(db.cobros(), desde, hasta);
const corta = n => n >= 1000 ? `$${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '')}k` : dinero(n);
const nombreMes = (d, largo = true) => d.toLocaleDateString('es-PA', { month: largo ? 'long' : 'short' }).replace('.', '');

function graficaIngresos(vm) {
  const ahora = new Date(), hoyDia = ahora.getDate();
  const completos = vm.slice(0, -1).map(([, v]) => v), prom = completos.length ? completos.reduce((a, b) => a + b, 0) / completos.length : 0;
  const tope = Math.max(...vm.map(([, v]) => v), prom, 1) * 1.12;
  const barras = vm.map(([m, v], k) => {
    const actual = k === vm.length - 1;
    return `<li class="ing__mes${actual ? ' ing__mes--actual' : ''}" title="${m}: ${dinero(v)}${actual ? ` (hasta el ${hoyDia})` : ''}"><span class="ing__valor">${v ? corta(v) : '—'}</span>
      <span class="ing__barra" style="height:${Math.max(v / tope * 100, v ? 3 : 0).toFixed(1)}%"></span></li>`;
  }).join('');
  const etiquetas = vm.map(([m], k) => `<li${k === vm.length - 1 ? ' class="ing__etq--actual"' : ''}>${m.charAt(0).toUpperCase() + m.slice(1)}${k === vm.length - 1 ? '*' : ''}</li>`).join('');
  return `<div class="ing__graf" role="img" aria-label="Cobrado por mes, últimos ${vm.length} meses${vm.map(([m, v]) => `; ${m} ${dinero(v)}`).join('')}">
      <div class="ing__area">${prom ? `<span class="ing__prom" style="bottom:${(prom / tope * 100).toFixed(1)}%"><i>Promedio ${corta(prom)}</i></span>` : ''}<ol>${barras}</ol></div>
      <ol class="ing__etqs">${etiquetas}</ol></div>
    ${resumenIngresos(vm)}
    <p class="ing__nota">* ${nombreMes(ahora).charAt(0).toUpperCase() + nombreMes(ahora).slice(1)} va en curso: muestra lo cobrado hasta el ${hoyDia}, no se compara con meses completos.${prom ? ' La línea punteada es el promedio de los meses completos.' : ''}</p>`;
}
/** Tres datos de la gráfica en palabras, solo con meses completos (el mes en curso no se compara). */
function resumenIngresos(vm) {
  const completos = vm.slice(0, -1).filter(([, v]) => v);
  if (!completos.length) return '';
  const mayus = t => t.charAt(0).toUpperCase() + t.slice(1);
  const [mejorM, mejorV] = completos.reduce((a, b) => (b[1] > a[1] ? b : a));
  const prom = completos.reduce((t, [, v]) => t + v, 0) / completos.length;
  const [ultM, ultV] = vm.at(-2), [antM, antV] = vm.at(-3) ?? [];
  const tendencia = antV && ultV ? Math.round((ultV - antV) / antV * 100) : null;
  return `<dl class="ing__datos">
      <div><dt>Mejor mes</dt><dd>${mayus(mejorM)} · ${corta(mejorV)}</dd></div>
      <div><dt>Promedio mensual</dt><dd>${corta(prom)} <small>(${plural(completos.length, 'mes', 'meses')})</small></dd></div>
      ${tendencia !== null ? `<div><dt>${mayus(ultM)} contra ${antM}</dt><dd class="${tendencia >= 0 ? 'ing__sube' : 'ing__baja'}">${tendencia >= 0 ? '+' : '−'}${Math.abs(tendencia)}%</dd></div>` : ''}
    </dl>`;
}

/** Inicio: por qué canal escriben más y cuál deja más ventas este mes (solo los conectados o con movimiento). */
function canalesInicio() {
  const N = db.negocio(), dueno = db.soyDueno();
  const datos = Object.fromEntries(db.tablero('mes').canales.map(c => [c.canal, c]));
  const ids = new Set([...(N.whatsapp_conectado ? ['whatsapp'] : []), ...db.canales().filter(c => c.activo).map(c => c.canal), ...Object.keys(datos)]);
  const filas = [...ids].filter(k => db.CANALES[k]).map(k => ({ canal: k, nombre: db.CANALES[k].nombre, recibidos: datos[k]?.recibidos ?? 0, cobrado: datos[k]?.cobrado ?? 0 }))
    .sort((a, b) => b.recibidos - a.recibidos || b.cobrado - a.cobrado);
  const mas = campo => filas.reduce((m, f) => f[campo] > (m?.[campo] ?? 0) ? f : m, null);
  const escriben = mas('recibidos'), venden = mas('cobrado');
  const tope = campo => Math.max(...filas.map(f => f[campo]), 1);
  const [topeM, topeV] = [tope('recibidos'), tope('cobrado')];
  const marca = k => marcaCanal({ id: k, ...db.CANALES[k] });
  const dato = (titulo, f, valor) => `<div class="can2__dato"><small>${titulo}</small>${f ? `<p>${marca(f.canal)}<b>${esc(f.nombre)}</b></p><span>${valor(f)}</span>` : '<p><b>Todavía ninguno</b></p><span>este mes</span>'}</div>`;
  const barra = (v, max, lado) => `<span class="can2__barra can2__barra--${lado}"><i style="--v:${(v / max).toFixed(3)}"></i></span>`;
  const conectar = dueno ? ' <a href="#/ajustes/canales">Conectar un canal</a>' : '';
  return `<section class="caja ini__canales" aria-labelledby="can-t">
      <header class="ini__cab"><div><h2 id="can-t">Tus canales</h2><p>Este mes · de dónde te escriben y de dónde sale la plata</p></div><a class="ver" href="#/reportes">Reportes ${I.flecha}</a></header>
      ${!filas.length ? `<p class="ini__nada">Conecta un canal y aquí verás cuál te trae más mensajes y más ventas.${conectar}</p>` : `
      <div class="can2__top">${dato('Más mensajes', escriben, f => plural(f.recibidos, 'mensaje', 'mensajes'))}${dato('Más ventas', venden, f => `${dinero(f.cobrado)} cobrados`)}</div>
      <ul class="can2">
        <li class="can2__cab" aria-hidden="true"><span></span><span>Mensajes</span><span></span><span>Cobrado</span><span></span></li>
        ${filas.map(f => `<li><span class="can2__num">${f.recibidos}<span class="solo-lector"> mensajes</span></span>${barra(f.recibidos, topeM, 'msj')}${marca(f.canal)}<span class="solo-lector">${esc(f.nombre)}: </span>${barra(f.cobrado, topeV, 'plata')}<span class="can2__plata">${f.cobrado ? dinero(f.cobrado) : '—'}<span class="solo-lector"> cobrados</span></span></li>`).join('')}
      </ul>
      ${filas.length < 2 ? `<p class="nota">Con otro canal conectado podrás compararlos.${conectar}</p>` : ''}`}
    </section>`;
}

V.inicio = () => {
  const R = db.resumen(), N = db.negocio(), real = db.enModoReal();
  const ahora = new Date(), y = ahora.getFullYear(), m = ahora.getMonth(), dia = ahora.getDate();
  const iniMes = new Date(y, m, 1), iniPas = new Date(y, m - 1, 1);
  const hastaPas = new Date(Math.min(new Date(y, m - 1, dia + 1), iniMes));
  const pagosMes = Cl.entradas(db.cobros()).filter(e => e.fecha >= iniMes.toISOString()).length;
  // comparación justa: lo cobrado hasta hoy contra lo cobrado hasta el mismo día del mes pasado
  const pasado = cobradoEntre(iniPas.toISOString(), hastaPas.toISOString());
  const cambio = pasado ? Math.round((R.cobradoMes - pasado) / pasado * 100) : null;
  const vencido = R.vencidos.reduce((t, cb) => t + Cl.saldo(cb), 0);
  const abiertas = db.cotizaciones().filter(q => !['ganado', 'perdido'].includes(q.etapa));
  const enJuego = abiertas.reduce((t, q) => t + q.monto, 0);
  const mesTxt = nombreMes(ahora);

  // 1. lo que pide una acción (lo mismo que «Hoy toca», lo más urgente primero)
  const { tareas } = pendientesDeHoy();
  const esVencido = t => t.orden === 2 && t.que.includes('pill--vencido');
  const urgencia = t => esVencido(t) ? 0.5 : ({ 1: 0, 2: 1.5, 0: 2, 4: 3, 3: 4 })[t.orden];
  const top = [...tareas].sort((a, b) => urgencia(a) - urgencia(b)).slice(0, 5);
  const filaAtencion = t => {
    const [titulo, ic, tono] = t.orden === 2 && !esVencido(t) ? ['Recuerda un pago por vencer', 'pago', 'ambar'] : QUE_HACER[t.orden];
    return `<li class="aten__fila"><span class="aten__ico aten__ico--${tono}">${I[ic]}</span>
      <span class="aten__txt"><b>${titulo}</b><small><span class="aten__quien">${esc(t.quien)}</span> · ${t.html ? t.que : esc(t.que)}</small></span>
      <span class="aten__acc">${t.boton}</span></li>`;
  };
  const atencion = `<section class="caja ini__aten" aria-labelledby="aten-t">
      <header class="ini__cab"><div><h2 id="aten-t">${tareas.length ? '<i class="vivo vivo--ambar"></i>' : ''}Lo que requiere atención</h2><p>${tareas.length ? `${plural(tareas.length, 'cosa', 'cosas')} por hacer hoy${tareas.length > top.length ? `; aquí las ${top.length} más urgentes` : ''}` : 'Nada pendiente por ahora'}</p></div>
        ${tareas.length ? `<a class="ver" href="#/cotizaciones">Ver todo en Hoy toca ${I.flecha}</a>` : ''}</header>
      ${top.length ? `<ul class="aten">${top.map(filaAtencion).join('')}</ul>`
        : `<div class="aten__vacio">${I.check}<span><b>Todo al día</b><small>Nadie espera respuesta, no hay pagos por confirmar ni cobros vencidos.</small></span></div>`}
    </section>`;

  // 2. indicadores, cada uno con su periodo y su destino
  const kpis = `<div class="kpis ini__kpis">
      <a class="kpi kpi--ini" href="#/cobros"><small>Cobrado en ${mesTxt}</small><b>${dinero(R.cobradoMes)}</b>
        <span class="kpi__det">Del 1 al ${dia} · ${plural(pagosMes, 'pago', 'pagos')}</span>
        ${cambio !== null ? `<span class="kpi__cmp kpi__cmp--${cambio >= 0 ? 'sube' : 'baja'}" title="Comparado con lo cobrado del 1 al ${dia} de ${nombreMes(iniPas)}">${cambio >= 0 ? '↑' : '↓'} ${Math.abs(cambio)}% vs. el ${dia} de ${nombreMes(iniPas)}</span>` : ''}</a>
      <a class="kpi kpi--ini" href="#/cobros"><small>Por cobrar hoy</small><b>${dinero(R.porCobrar)}</b>
        <span class="kpi__det">${R.vencidos.length ? `<span class="rojo">${dinero(vencido)} vencido</span>` : 'Nada vencido'}${R.porConfirmar ? ` · <span class="ambar">${R.porConfirmar} por confirmar</span>` : ''}</span></a>
      <a class="kpi kpi--ini" href="#/presupuestos"><small>Cotizaciones abiertas hoy</small><b>${abiertas.length}</b>
        <span class="kpi__det">${enJuego ? `${dinero(enJuego)} en juego` : 'Sin montos'}${R.porSeguir ? ` · <span class="ambar">${R.porSeguir} sin respuesta</span>` : ''}</span></a>
      <a class="kpi kpi--ini" href="#/clientes"><small>Clientes nuevos en ${mesTxt}</small><b>${R.clientesNuevos}</b>
        <span class="kpi__det">${R.clientesHoy ? `${R.clientesHoy} hoy` : 'Ninguno hoy'}</span></a>
    </div>`;

  // 3. tendencia de ingresos
  const vm = db.ventasPorMes(6), hay = vm.some(([, v]) => v);
  const ingresos = `<section class="caja ini__ing" aria-labelledby="ing-t">
      <header class="ini__cab"><div><h2 id="ing-t">Ingresos cobrados</h2><p>Últimos 6 meses · USD${real ? '' : ' · <span class="ambar">meses anteriores de ejemplo</span>'}</p></div><a class="ver" href="#/reportes">Reportes ${I.flecha}</a></header>
      ${hay ? graficaIngresos(vm) : '<p class="ini__nada">Todavía sin pagos. Cuando marques un cobro como pagado, aquí verás cuánto entra cada mes.</p>'}
    </section>`;

  // 4. próximos cobros: solo lo que todavía no vence (lo vencido y por confirmar ya está arriba)
  const proximos = db.cobros().filter(cb => cb.estado === 'pendiente' && db.estadoCobro(cb).id === 'ok').slice(0, 5).map(cb => {
    const e = db.estadoCobro(cb), x = db.contacto(cb.contacto_id);
    return `<li><a href="#/cobros"><span class="mini-av">${esc(iniciales(x.nombre))}</span><span class="crece"><b>${esc(x.nombre)}</b><small>${esc(cb.concepto)}</small></span><b class="mono">${dinero(Cl.saldo(cb))}</b><span class="pill pill--${e.id}">${e.texto}</span></a></li>`;
  }).join('');
  const cobros = `<section class="caja ini__cob" aria-labelledby="cob-t">
      <header class="ini__cab"><div><h2 id="cob-t">Próximos cobros</h2><p>Lo que vence en los próximos días</p></div><a class="ver" href="#/cobros">Ver todos ${I.flecha}</a></header>
      ${proximos ? `<ul class="lista-simple lista-ini">${proximos}</ul>` : `<p class="ini__nada">${db.cobros().some(cb => cb.estado !== 'pagado') ? 'Lo pendiente vence pronto, ya venció o está por confirmar: lo ves arriba.' : 'No hay cobros pendientes.'}</p>`}
    </section>`;

  // 5. actividad reciente, con enlace a donde pasó
  const act = db.actividad().slice(0, 4).map(a => {
    const t = tipoAct(a.tipo), href = ACT_DESTINO[t];
    const cuerpo = `<span class="act__ico act__ico--${t}">${I[ICO_ACT[t]] || I.check}</span><span class="act__txt"><b>${esc(a.titulo)}</b><small>${esc(a.detalle)}</small></span><time>${hace(a.fecha)}</time>`;
    return `<li class="act">${href ? `<a class="act__enlace" href="${href}">${cuerpo}</a>` : cuerpo}</li>`;
  }).join('');
  const actividad = `<section class="caja ini__act" aria-labelledby="act-t">
      <header class="ini__cab"><div><h2 id="act-t"><i class="vivo"></i>Actividad reciente</h2><p>Lo último que pasó en tu negocio</p></div></header>
      ${act ? `<ul class="act__lista">${act}</ul>` : vacioCaja(I.rayo, 'Todavía no hay movimiento', 'Aquí verás clientes nuevos, cotizaciones, pagos y mensajes.')}
    </section>`;

  // resumen de las 7:00 (lo que ya existía): una línea, sin ocupar una tarjeta entera
  const autoResumen = db.automatizaciones().find(a => a.id === 'resumen');
  const resumen = !real ? 'Tu resumen del día llega cada mañana a las 7:00.'
    : autoResumen?.activa ? `El resumen del día te llega cada mañana a las 7:00${N.correo && autoResumen.canal === 'correo' ? ` a <b>${esc(N.correo)}</b>` : ''}.`
    : 'Resumen diario apagado. <a href="#/automatizaciones">Actívalo</a>';

  const fecha = ahora.toLocaleDateString('es-PA', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${primerosPasos(N)}
    <div class="cab-vista ini__titulo"><div><h1>Tu negocio hoy</h1>
        <p class="ini__resumen"><span><b class="ini__fecha">${fecha.charAt(0).toUpperCase() + fecha.slice(1)}</b> · ${resumen}</span></p></div>
      <div class="cab-vista__acc" role="group" aria-label="Crear">
        <button type="button" class="btn btn--suave btn--mini" id="nuevo-cliente">${I.mas} Cliente</button>
        <button type="button" class="btn btn--suave btn--mini" id="nueva-cot">${I.mas} Cotización</button>
        <button type="button" class="btn btn--tinta btn--mini" id="nuevo-cobro">${I.mas} Cobro</button></div></div>
    <div class="ini">
      ${kpis}
      <div class="ini__col ini__col--izq">${atencion}${ingresos}</div>
      <div class="ini__col ini__col--der">${canalesInicio()}${cobros}${actividad}</div>
    </div>`;
};

// Filtros de Clientes: se aplican en la pantalla sin redibujar (así no se pierde lo que estás escribiendo).
const sinTildes = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const filtroCli = { etapa: 'todos', orden: 'recientes' };
// qué tarea con un cliente va primero (orden de «Hoy toca»: 0 responder, 1 comprobante, 2 cobrar, 3 cotizar, 4 seguir)
const PRIORIDAD_PASO = { 1: 0, 2: 1, 0: 2, 3: 3, 4: 4 };
const PASO_CLIENTE = { 0: ['Responder', 'azul'], 1: ['Revisar comprobante', 'ambar'], 2: ['Cobrar', 'rojo'], 3: ['Mandar cotización', 'verde'], 4: ['Dar seguimiento', 'ambar'] };
/** El siguiente paso con el cliente, con enlace a donde se hace. */
function pasoCliente(t) {
  if (!t) return '<span class="paso-cli paso-cli--ok">Al día</span>';
  const [texto, tono] = PASO_CLIENTE[t.orden];
  const href = t.orden === 0 ? `#/conversaciones/${encodeURIComponent(t.conv)}` : t.orden <= 2 ? '#/cobros' : '#/cotizaciones';
  return `<a class="paso-cli paso-cli--${tono}" href="${href}">${texto}${I.flecha}</a>`;
}
V.clientes = (filtro = '') => {
  const lista = db.contactos();
  // la etapa del cliente es la de su cotización más reciente
  const etapaDe = cid => { const qs = db.cotizaciones().filter(c => c.contacto_id === cid).sort((a, b) => a.creada.localeCompare(b.creada)); return qs.length ? db.ETAPAS.find(e => e.id === qs[qs.length - 1].etapa) : null; };
  // el siguiente paso con cada cliente: la tarea más urgente de «Hoy toca» (la misma lista, sin calcular otra)
  const pasos = new Map();
  for (const t of tareasDeHoy()) { const p = pasos.get(t.cid); if (!p || PRIORIDAD_PASO[t.orden] < PRIORIDAD_PASO[p.orden]) pasos.set(t.cid, t); }
  const cuenta = { accion: lista.filter(x => pasos.has(x.id)).length };
  lista.forEach(x => { const k = etapaDe(x.id)?.id || 'sin'; cuenta[k] = (cuenta[k] || 0) + 1; });
  if (filtroCli.etapa !== 'todos' && !cuenta[filtroCli.etapa]) filtroCli.etapa = 'todos';   // esa etapa ya no tiene clientes
  const chips = [['todos', 'Todos', lista.length], ['accion', 'Requieren acción', cuenta.accion], ...db.ETAPAS.map(e => [e.id, e.nombre, cuenta[e.id] || 0]), ['sin', 'Sin cotización', cuenta.sin || 0]]
    .filter(([id, , n]) => id === 'todos' || n)
    .map(([id, t, n]) => `<button type="button" class="chip-f${id !== 'todos' ? ` chip-f--${id}` : ''}" data-etapa-f="${id}" aria-pressed="${filtroCli.etapa === id}">${t} <span>${n}</span></button>`).join('');
  const barraFiltros = lista.length ? `<div class="filtros-cli caja">
      <label class="filtros-cli__buscar">${I.lupa}<input id="filtro-cli" type="search" placeholder="Buscar por nombre o teléfono…" value="${esc(filtro)}" autocomplete="off" aria-label="Buscar cliente por nombre o teléfono"></label>
      <div class="filtros-cli__etapas" role="group" aria-label="Filtrar por etapa">${chips}</div>
      <label class="filtros-cli__orden"><span>Ordenar</span><select id="orden-cli" aria-label="Ordenar clientes">
        ${[['recientes', 'Más recientes'], ['az', 'Nombre A–Z'], ['za', 'Nombre Z–A']].map(([v, t]) => `<option value="${v}"${filtroCli.orden === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>` : '';
  const filas = lista.map(x => { const e = etapaDe(x.id), t = pasos.get(x.id); return `<tr data-id="${x.id}" data-nombre="${esc(sinTildes(x.nombre))}" data-tel="${esc(String(x.telefono || '').replace(/\D/g, ''))}" data-etapa="${e?.id || 'sin'}" data-accion="${t ? 1 : 0}" data-creado="${esc(x.creado || '')}"><td><span class="mini-av">${esc(iniciales(x.nombre))}</span><span><b><button type="button" class="cli__nombre" data-ficha-cli="${x.id}" title="Ver su ficha">${esc(x.nombre)}</button></b><small>${esc(x.nota)}</small>${x.etiquetas?.length || db.mismaPersona(x.id).length ? `<span class="cli__tags">${(x.etiquetas ?? []).map(t => `<i class="etq etq--tag">${esc(t)}</i>`).join('')}${db.mismaPersona(x.id).length ? '<i class="etq">Unida con otra ficha</i>' : ''}</span>` : ''}</span></td>
    <td data-etq="Siguiente paso">${pasoCliente(t)}</td>
    <td data-etq="Etapa">${e ? `<span class="pill pill--etapa-${e.id}">${e.nombre}</span>` : '<span class="tenue">Sin cotización</span>'}</td>
    <td class="mono" data-etq="Teléfono">${x.telefono ? esc(telTexto(x.telefono)) : '<span class="tenue">—</span>'}</td><td data-etq="Origen">${x.origen ? `<span class="etq-origen">${esc(x.origen)}</span>` : '<span class="tenue">—</span>'}</td><td class="tenue" data-etq="Desde">${fechaCorta(x.creado)}</td>
    <td class="acciones"><button class="icono-btn" data-editar-cliente="${x.id}" title="Editar cliente" aria-label="Editar ${esc(x.nombre)}">${I.lapiz}</button>${enlaceWa(x.telefono, `Hola ${x.nombre.split(' ')[0]}, `, 'icono-btn', I.wa, `title="Escribir por WhatsApp" aria-label="Escribir a ${esc(x.nombre)} por WhatsApp" data-escribir="${x.id}"`)}</td></tr>`; }).join('');
  const vacio = 'Todavía no tienes clientes. Agrega el primero, o espera: los que te escriban por WhatsApp o llenen el formulario de tu página llegan solos.';
  return `<div class="cab-vista"><div><h1>Clientes</h1><p id="cuenta-cli" aria-live="polite">${plural(lista.length, 'cliente', 'clientes')}</p></div><button class="btn btn--tinta" id="nuevo-cliente">${I.mas} Nuevo cliente</button></div>
    ${barraFiltros}
    <div class="caja caja--tabla"><table class="tabla tabla--clientes tabla--tarjetas"><thead><tr><th>Cliente</th><th>Siguiente paso</th><th>Etapa</th><th>Teléfono</th><th>Origen</th><th>Desde</th><th><span class="oculto-visual">Acciones</span></th></tr></thead><tbody id="filas-cli">${filas || `<tr><td colspan="7" class="vacio">${vacio}</td></tr>`}
      <tr class="sin-resultados" hidden><td colspan="7" class="vacio">No hay clientes que coincidan. <button type="button" class="enlace-btn" id="limpiar-filtros">Quitar filtros</button></td></tr></tbody></table></div>`;
};

// Lo que hay por hacer hoy, sacado de los chats, los cobros y las cotizaciones.
function tareasDeHoy() {
  const T = [];
  const ultimaDe = cid => {
    const conv = db.conversaciones().find(c => c.contacto_id === cid);
    return conv?.mensajes.at(-1)?.fecha ?? conv?.ultimo_mensaje ?? null;
  };
  // 1. clientes que escribieron y esperan respuesta
  // los que esperan respuesta y los que pidieron una persona (ahí el bot ya les contestó «ya te escribe alguien»)
  for (const c of db.conversaciones().filter(c => porResponder(c) || pideAtencion(c))) {
    const pide = pideAtencion(c);
    if (c.estado === 'resuelta' || (!pide && soloAgradece(c.mensajes))) continue;   // ya está atendido, o solo dio las gracias
    // si pidió una persona, lo último del chat es la respuesta del bot: se muestra lo que dijo el cliente
    const x = db.contacto(c.contacto_id), m = pide ? c.mensajes.findLast(y => y.dir === 'in') : c.mensajes.at(-1);
    const desde = (pide ? c.pide_atencion : esperaDesde(c.mensajes)) ?? c.ultimo_entrante;
    T.push({ motivo: m?.texto ? `«${m.texto.slice(0, 80)}»` : 'Te envió un archivo', chip: pide ? 'Pide atención' : desde ? `${cuanto(desde)} esperando` : 'Sin responder', orden: 0, id: c.id, cid: c.contacto_id, desde, monto: db.cotizacionesAbiertas(c.contacto_id)[0]?.monto, accion: 'Responder', quien: x.nombre, que: m?.texto ? `«${m.texto.slice(0, 80)}»` : 'Te escribió', fecha: m?.fecha ?? c.ultimo_entrante,
      boton: `<a class="btn btn--mini btn--verde" href="#/conversaciones/${encodeURIComponent(c.id)}">${I.chat} Responder</a>` });
  }
  // 2. cobros vencidos, que vencen pronto o con comprobante por revisar
  for (const cb of db.cobros().filter(cb => cb.estado !== 'pagado')) {
    const e = db.estadoCobro(cb), x = db.contacto(cb.contacto_id);
    if (!['vencido', 'pronto', 'por_confirmar'].includes(e.id)) continue;
    const revisar = e.id === 'por_confirmar';
    T.push({ motivo: cb.concepto, chip: e.texto, monto: Cl.saldo(cb), vencido: e.id === 'vencido', orden: revisar ? 1 : 2, id: cb.id, desde: cb.vence, cid: cb.contacto_id, accion: revisar ? 'Revisar el pago' : 'Cobrar', quien: x.nombre,
      que: `${dinero(Cl.saldo(cb))} · ${esc(cb.concepto)} · <span class="pill pill--${e.id}">${e.texto}</span>`, fecha: ultimaDe(cb.contacto_id), html: true,
      boton: `<a class="btn btn--mini ${revisar ? 'btn--tinta' : 'btn--suave'}" href="#/cobros">${I.pago} ${revisar ? 'Ver comprobante' : 'Ver cobro'}</a>` });
  }
  // 3. cotizaciones por mandar y 4. cotizaciones sin respuesta
  for (const q of db.cotizaciones()) {
    const x = db.contacto(q.contacto_id), dias = Math.floor((Date.now() - new Date(q.ultimo_contacto)) / 864e5);
    if (['nuevo', 'contactado'].includes(q.etapa)) {
      T.push({ motivo: `#${q.numero} · ${q.servicio}`, chip: q.monto ? 'Falta mandarla' : 'Falta el precio', monto: q.monto, orden: 3, id: q.id, desde: q.creada, cid: q.contacto_id, accion: q.monto ? 'Mandar la cotización' : 'Ponerle precio', quien: x.nombre, que: `#${q.numero} · ${esc(q.servicio)}${q.monto ? ` · ${dinero(q.monto)}` : ''}`, html: true, fecha: ultimaDe(q.contacto_id) ?? q.creada,
        boton: q.monto ? botonEnviar(x, 'btn btn--mini btn--tinta', 'Enviar', `data-enviar-cot="${q.id}" title="Se envía con las opciones Aceptar, Rechazar y Tengo una duda"`)
          : `<button class="btn btn--mini btn--suave" data-editar-cot="${q.id}">${I.lapiz} Poner precio</button>` });
    } else if (q.etapa === 'cotizado' && dias >= 2) {
      T.push({ motivo: `#${q.numero} · ${q.servicio}`, chip: `${plural(dias, 'día', 'días')} sin respuesta`, monto: q.monto, orden: 4, id: q.id, desde: q.ultimo_contacto, cid: q.contacto_id, accion: 'Dar seguimiento', quien: x.nombre, que: `#${q.numero} · ${esc(q.servicio)} · ${dinero(q.monto)} · ${plural(dias, 'día', 'días')} sin respuesta`, html: true, fecha: ultimaDe(q.contacto_id) ?? q.ultimo_contacto,
        boton: botonEnviar(x, 'btn btn--mini btn--suave', 'Seguir', `data-seguir="${q.id}" title="Le escribe para retomar la cotización"`) });
    }
  }
  const chatDe = new Map();
  for (const c of db.conversaciones()) if (!chatDe.has(c.contacto_id)) chatDe.set(c.contacto_id, c.id);
  for (const t of T) { t.conv = t.orden === 0 ? t.id : chatDe.get(t.cid) ?? null; t.clave = `${t.orden}:${t.id}`; }
  return T.sort((a, b) => a.orden - b.orden || masEsperaPrimero(a, b));
}

// «Hoy toca» es la agenda del día: qué falta, qué urge y qué hacer con cada cosa. Cada una se resuelve ahí
// mismo y sale de la lista.
const HOY = { ver: 'todo', de: 'todos', abiertos: new Set(), todas: false, cuantas: 15, memoria: null };
const FILAS_HOY = 6;   // cuántas se ven de cada grupo antes de «Ver más»
const TIPOS_HOY = [['conversaciones', 'Conversaciones', 'por atender', [0]], ['cotizaciones', 'Cotizaciones', 'por mandar', [3]],
  ['cobros', 'Cobros', 'por cobrar o confirmar', [1, 2]], ['seguimientos', 'Seguimientos', 'sin respuesta', [4]]];

// el avance del día se recuerda en este equipo (en la demostración, solo mientras no se recargue)
const claveDia = () => (db.enModoReal() ? `enlaza-hoy-${db.negocio().id}` : null);
function leerDia() {
  const clave = claveDia();
  if (!clave) return HOY.memoria;
  try { return JSON.parse(localStorage.getItem(clave)); } catch (_) { return HOY.memoria; }
}
function guardarDia(dia) {
  HOY.memoria = dia;
  const clave = claveDia();
  if (clave) try { localStorage.setItem(clave, JSON.stringify(dia)); } catch (_) { /* sin almacenamiento: dura hasta recargar */ }
}
/** Las tareas que faltan hoy y cuántas ya se resolvieron. */
function pendientesDeHoy() {
  const tareas = tareasDeHoy();
  const r = avanceDelDia(leerDia(), new Date().toDateString(), tareas.map(t => t.clave));
  guardarDia(r.guardado);
  const faltan = new Set(r.pendientes);
  return { tareas: tareas.filter(t => faltan.has(t.clave)), hechas: r.hechas, total: r.total };
}

V.cotizaciones = () => vistaHoy(false);
V.presupuestos = () => vistaHoy(true);   // todas las cotizaciones, con su lugar en el menú
function vistaHoy(todas) {
  HOY.todas = todas;
  const { tareas: deHoy, hechas, total } = pendientesDeHoy();
  const chats = new Map(db.conversaciones().map(c => [c.id, c]));
  const equipo = db.hayEquipo() && conEquipo();
  if (!equipo) HOY.de = 'todos';
  const pasaDe = conv => HOY.de === 'todos' || (HOY.de === 'mio' ? conv?.asignado_a === db.miId() : !conv?.asignado_a);
  const tareas = deHoy.filter(x => pasaDe(chats.get(x.conv)));
  const gracias = db.conversaciones().filter(c => porResponder(c) && c.estado !== 'resuelta' && soloAgradece(c.mensajes) && pasaDe(c));
  const chatHref = id => `#/conversaciones/${encodeURIComponent(id)}`;
  const persona = (quien, conv) => {
    const k = conv && canalInfo(conv);
    return { k, av: `<span class="tar__av">${avatar(quien, 'av--md')}${k ? marcaCanal(k) : ''}</span>`, nombre: conv ? `<a href="${chatHref(conv.id)}" title="Abrir su chat">${esc(quien)}</a>` : esc(quien) };
  };

  const accion = x => {
    if (x.orden === 1) {
      const cb = db.cobros().find(c => c.id === x.id);
      return cb.comprobante_ruta
        ? `<button type="button" class="btn btn--mini btn--tinta" data-ver-comprobante="${esc(cb.id)}">${I.factura} Ver y confirmar</button>`
        : `<button type="button" class="btn btn--mini btn--tinta" data-confirmar="${esc(cb.id)}" title="Queda pagado y se le avisa al cliente">${I.check} Confirmar</button>`;
    }
    if (x.orden === 0) {   // pasaron más de 24 h: además del chat, puede escribirle desde su celular
      const c = chats.get(x.conv);
      return c && db.modoEnvio() !== 'sin-conectar' && canalInfo(c).id === 'whatsapp' && !db.dentroDe24h(c)
        ? `${celularDe(db.contacto(x.cid), 'btn btn--mini btn--suave tar__cel', '<span> Desde mi celular</span>')}${x.boton}` : x.boton;
    }
    if (x.orden === 2) return botonEnviar(db.contacto(x.cid), 'btn btn--mini btn--suave', 'Recordar', `data-recordar="${x.id}" title="Le manda el cobro con las opciones Formas de pago, Ya pagué y Tengo una duda"`);
    return x.boton;
  };
  // cuánto falta para que se cierren las 24 h (solo en lo que está por responder)
  const queda = x => {
    const c = x.orden === 0 && chats.get(x.conv);
    const q = c && quedaParaResponder(canalInfo(c).id, c.ultimo_entrante);
    return q ? `<span class="tar__queda tar__queda--${q.tono}" title="${q.tono === 'cerrada' ? 'Pasaron más de 24 h desde su último mensaje' : 'Después de 24 h desde su último mensaje ya no puedes escribirle libremente desde aquí'}">${I.reloj} ${q.texto}</span>` : '';
  };
  const fila = x => {
    const p = persona(x.quien, chats.get(x.conv));
    return `<li class="tar tar--${prioridad(x)}">${p.av}
      <span class="tar__txt"><b>${p.nombre}</b><small>${p.k ? `${esc(p.k.nombre)} · ` : ''}${esc(x.motivo)}</small></span>
      <span class="tar__dato"><span class="tar__chip">${esc(x.chip)}</span>${queda(x)}${x.monto ? `<b>${dinero(x.monto)}</b>` : ''}</span>
      <span class="tar__acc">${accion(x)}</span></li>`;
  };
  const grupo = (id, titulo, lista) => {
    if (!lista.length) return '';
    const abierto = HOY.abiertos.has(id), suma = lista.every(x => x.orden) ? lista.reduce((s, x) => s + (Number(x.monto) || 0), 0) : 0;
    return `<section class="caja agr agr--${id}" aria-label="${titulo}">
      <header><h2>${titulo}</h2><span>${lista.length}</span>${suma ? `<b>${dinero(suma)}</b>` : ''}</header>
      <ul>${(abierto ? lista : lista.slice(0, FILAS_HOY)).map(fila).join('')}</ul>
      ${lista.length > FILAS_HOY ? `<button type="button" class="agr__mas" data-agenda-mas="${id}">${abierto ? 'Ver menos' : `Ver ${lista.length - FILAS_HOY} más`}</button>` : ''}</section>`;
  };
  // quien solo agradeció queda a la mano, pero no cuenta como pendiente
  const soloGracias = !gracias.length ? '' : `<details class="caja agr agr--gracias"><summary><h2>Solo dieron las gracias</h2><span>${gracias.length}</span><small>No cuentan como pendientes</small></summary>
    <ul>${gracias.map(c => { const quien = db.contacto(c.contacto_id).nombre, p = persona(quien, c);
      return `<li class="tar">${p.av}<span class="tar__txt"><b>${p.nombre}</b><small>${esc(p.k.nombre)} · «${esc(c.mensajes.at(-1)?.texto?.slice(0, 80) || '')}»</small></span><span class="tar__dato"></span>
        <span class="tar__acc"><a class="btn btn--mini btn--suave" href="${chatHref(c.id)}">Abrir</a>${db.hayEquipo() ? `<button type="button" class="btn btn--mini btn--suave" data-resolver="${c.id}">${I.check} Resolver</button>` : ''}</span></li>`; }).join('')}</ul></details>`;

  // la tabla con todas las cotizaciones, en lugar del tablero mientras se mira
  const tabla = () => {
    const cots = [...db.cotizaciones()].sort((a, b) => b.creada.localeCompare(a.creada));
    const filas = cots.slice(0, HOY.cuantas).map(q => {
      const x = db.contacto(q.contacto_id);
      return `<tr><td class="mono">#${q.numero}</td><td><b>${esc(x.nombre)}</b><small>${esc(q.servicio)}</small></td><td class="num"><b>${dinero(q.monto)}</b></td>
        <td><select class="hoy__etapa pill pill--etapa-${q.etapa}" data-mover="${q.id}" aria-label="Etapa de la cotización #${q.numero}">${db.ETAPAS.map(o => `<option value="${o.id}"${o.id === q.etapa ? ' selected' : ''}>${o.nombre}</option>`).join('')}</select></td>
        <td class="tenue">${hace(q.ultimo_contacto)}</td><td class="acciones"><button class="icono-btn" data-editar-cot="${q.id}" title="Editar servicio y precio" aria-label="Editar cotización #${q.numero}">${I.lapiz}</button></td></tr>`;
    }).join('');
    return `<section class="caja hoyb hoyb--todas"><header class="hoyb__cab"><h2>Todas las cotizaciones</h2><small>La etapa cambia sola: le escribes → Contactado, le envías la cotización → Cotizado, te paga → Ganado, ${db.DIAS_PARA_PERDIDO} días sin respuesta → Perdido.</small></header>
      <div class="hoyb__cuerpo" id="hoy-tabla">${filas ? `<div class="scroll-x"><table class="tabla tabla--todas"><thead><tr><th>#</th><th>Cliente</th><th class="num">Monto</th><th>Etapa</th><th>Última vez</th><th></th></tr></thead><tbody>${filas}</tbody></table></div>
      ${cots.length > HOY.cuantas ? `<button type="button" class="hoy__mas" data-hoy-mas-cot>Ver ${Math.min(cots.length - HOY.cuantas, 15)} más <span>de ${cots.length - HOY.cuantas}</span></button>` : ''}` : '<p class="vacio">Todavía no hay cotizaciones.</p>'}</div></section>`;
  };

  const agenda = () => {
    const tipos = TIPOS_HOY.map(([id, titulo, sub, ordenes]) => ({ id, titulo, sub, lista: tareas.filter(x => ordenes.includes(x.orden)) })).filter(x => x.lista.length);
    if (!tipos.some(x => x.id === HOY.ver)) HOY.ver = 'todo';
    const urgentePrimero = lista => [...lista].sort((a, b) => (prioridad(b) === 'urgente') - (prioridad(a) === 'urgente') || masEsperaPrimero(a, b));
    const boton = (id, html, clase) => `<button type="button" class="${clase}" data-agenda-ver="${id}" aria-pressed="${HOY.ver === id}">${html}</button>`;
    const resumen = tipos.length ? `<div class="agenda__resumen">${tipos.map(x => { const u = x.lista.filter(y => prioridad(y) === 'urgente').length;
      return boton(x.id, `<span>${x.titulo}</span><b>${x.lista.length}</b><small>${x.sub}${u ? ` · <em>${plural(u, 'urgente', 'urgentes')}</em>` : ''}</small>`, `agres agres--${x.id}`); }).join('')}</div>` : '';
    const deQuien = !equipo ? '' : `<select id="agenda-de" aria-label="De quién">${[['todos', 'Todo el equipo'], ['mio', 'Las mías'], ['nadie', 'Sin asignar']].map(([v, n]) => `<option value="${v}"${HOY.de === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
    const filtros = `<div class="agenda__filtros" role="group" aria-label="Qué ver">${tipos.length > 1 ? [boton('todo', 'Todo', 'chip-f'), ...tipos.map(x => boton(x.id, `${x.titulo} <span>${x.lista.length}</span>`, 'chip-f'))].join('') : ''}${deQuien}</div>`;

    let cuerpo;
    const uno = tipos.find(x => x.id === HOY.ver);
    if (uno) cuerpo = `<div class="agenda__col">${grupo(uno.id, `${uno.titulo} ${uno.sub}`, urgentePrimero(uno.lista))}${uno.id === 'conversaciones' ? soloGracias : ''}</div>`;
    else {
      const calma = x => prioridad(x) !== 'urgente';
      const de = (...o) => tareas.filter(x => o.includes(x.orden) && calma(x));
      const izq = grupo('urgente', 'Urgente', tareas.filter(x => !calma(x)).sort(masEsperaPrimero)) + grupo('conversaciones', 'Conversaciones por atender', de(0)) + soloGracias;
      const der = grupo('cobros', 'Cobros', de(1, 2)) + grupo('cotizaciones', 'Cotizaciones por mandar', de(3)) + grupo('seguimientos', 'Seguimientos', de(4));
      cuerpo = [izq, der].filter(Boolean).map(c => `<div class="agenda__col">${c}</div>`).join('');
    }
    return `${total ? `<div class="hoyav"><span>Progreso de hoy</span><progress max="${total}" value="${hechas}" aria-label="Avance de hoy"></progress><span><b>${hechas} de ${total}</b> resueltas</span></div>` : ''}
      ${resumen}${filtros}
      ${tareas.length ? '' : `<div class="caja hoy__vacio">${I.check}<b>${deHoy.length ? 'Nada tuyo por ahora' : 'Todo al día'}</b><p>${deHoy.length ? 'Cambia el filtro para ver lo del resto del equipo.' : 'Nadie espera respuesta, no hay cobros vencidos ni cotizaciones sin seguimiento.'}</p></div>`}
      <div class="agenda__cols${uno || !cuerpo.includes('</div><div class="agenda__col">') ? ' agenda__cols--una' : ''}">${cuerpo}</div>`;
  };

  const hoy = new Date().toLocaleDateString('es-PA', { weekday: 'long', day: 'numeric', month: 'long' });
  return `<div class="cab-vista"><div><h1>${todas ? 'Cotizaciones' : 'Hoy toca'}</h1><p>${todas ? 'Todas las que has hecho, con su etapa.' : `${hoy.charAt(0).toUpperCase() + hoy.slice(1)} · Estas son las tareas que necesitan tu atención.`}</p></div>
      <div class="hoy__botones">${todas ? '<a class="btn btn--suave" href="#/cotizaciones">← Lo de hoy</a>' : `<a class="btn btn--suave" href="#/presupuestos">${I.factura} <span>Cotizaciones (${db.cotizaciones().length})</span></a>`}<button class="btn btn--tinta" id="nueva-cot">${I.mas} <span>Nueva<span class="hoy__largo"> cotización</span></span></button></div></div>
    ${HOY.todas ? `<div class="hoyp">${tabla()}</div>` : `<div class="agenda">${agenda()}</div>`}`;
}

/** En computadora, «Hoy toca» ocupa justo lo que queda de pantalla: cada bloque se desplaza por dentro. */
function ajustarHoy() {
  const p = $('.hoyp');
  if (!p) return;
  let arriba = 0;
  for (let e = p; e; e = e.offsetParent) arriba += e.offsetTop;
  p.style.setProperty('--hoy-alto', `${Math.max(430, innerHeight - arriba - 12)}px`);
}
addEventListener('resize', ajustarHoy);

// Cobros: «Por cobrar» (todo lo que falta, en orden de urgencia) y «Pagados», con buscador; de 12 en 12.
const COB = { tab: 'activos', cuantos: 12, buscar: '', vista: 'cobro' };
const COB_TABS = [['activos', 'Por cobrar', 'pago'], ['pagados', 'Pagados', 'factura']];
/** ¿Ese cobro ya se le mandó? (un mensaje nuestro en su chat que lo nombra) */
const yaEnviado = (cb, conv) => {
  const re = new RegExp(`(cobro|factura)\\s+${db.numFactura(cb.numero)}\\b`, 'i');
  return !!conv?.mensajes.some(m => m.dir === 'out' && re.test(m.texto ?? ''));
};
/** Creado · Enviado · Comprobante · Pagado, en cuatro tramos. */
const lineaDeVida = (cb, conv) => {
  const pasos = Cl.pasos(cb, yaEnviado(cb, conv));
  const va = [...pasos].reverse().find(p => p[1])[0];
  return `<span class="vida" role="img" aria-label="Va en: ${va}" title="${pasos.map(([n, si]) => `${si ? '✓' : '○'} ${n}`).join('  ')}">${pasos.map(([, si]) => `<i${si ? ' class="si"' : ''}></i>`).join('')}<em>${va}</em></span>`;
};
const avisoAbono = cb => Cl.abonado(cb) && cb.estado !== 'pagado'
  ? `<small class="cob__abono">Abonado ${db.dineroExacto(Cl.abonado(cb))} · Restan ${db.dineroExacto(Cl.saldo(cb))}<i style="--v:${(Cl.abonado(cb) / cb.monto).toFixed(2)}"></i></small>` : '';
const formaDe = cb => [...new Set(Cl.abonosDe(cb).map(a => Cl.METODOS_COBRO.find(m => m[0] === a.metodo)?.[1]).filter(Boolean))].join(' + ');
const miniAv = x => `<span class="mini-av mini-av--t${[...String(x.nombre ?? '')].reduce((n, l) => n + l.codePointAt(0), 0) % 5}">${esc(iniciales(x.nombre))}</span>`;

/** Lo que se puede hacer con un cobro, según en qué va. */
function accionesCobro(cb, x) {
  if (cb.estado === 'pagado') return `${cb.comprobante_ruta ? `<button type="button" class="btn btn--mini btn--suave" data-ver-comprobante="${esc(cb.id)}" title="El comprobante queda guardado como respaldo">${I.factura} Comprobante</button>` : ''}<button class="btn btn--mini btn--suave btn--pendiente" data-pendiente="${cb.id}" title="El pago no entró o se marcó por error: vuelve a pendiente">Marcar pendiente</button>`;
  if (cb.estado === 'por_confirmar') return botonesComprobante(cb);
  return `${botonEnviar(x, 'btn btn--mini', 'Enviar recordatorio', `data-recordar="${cb.id}" title="Enviarle el cobro con las opciones Formas de pago, Ya pagué y Tengo una duda"`)}${db.enlacePago(cb) ? `<button type="button" class="btn btn--mini btn--suave" data-copiar-enlace="${esc(db.enlacePago(cb))}" title="Copiar el enlace para que pague con Yappy">${I.enlace} Enlace</button>` : ''}<button class="btn btn--mini btn--suave" data-pagado="${cb.id}">${I.check} Registrar pago</button><button class="icono-btn" data-anular="${cb.id}" title="Anular cobro" aria-label="Anular factura ${db.numFactura(cb.numero)}">${I.cerrar}</button>`;
}

/** El dinero del mes en una sola barra. */
function barraPulso(todos) {
  const p = Cl.pulso(todos, fechaLocal(0), inicioDeMes());
  if (!p.total) return '';
  const partes = [['cobrado', 'Cobrado', p.cobrado], ['confirmar', 'Por confirmar', p.confirmar], ['vencido', 'Vencido', p.vencido], ['vencer', 'Por vencer', p.porVencer]];
  return `<section class="pulso" aria-label="Pulso de cobros">
    <p class="pulso__frase">Has cobrado <b>${db.dineroExacto(p.cobrado)}</b> de ${db.dineroExacto(p.total)} <span>(${p.pct}%)</span></p>
    <div class="pulso__barra" role="img" aria-label="${partes.map(([, n, v]) => `${n} ${db.dineroExacto(v)}`).join(', ')}">${partes.filter(([, , v]) => v > 0).map(([id, n, v]) => `<i class="pulso--${id}" style="flex-grow:${v}" title="${n}: ${db.dineroExacto(v)}"></i>`).join('')}</div>
    <ul class="pulso__ley">${partes.map(([id, n, v]) => `<li class="pulso--${id}"><span>${n}</span><b>${db.dineroExacto(v)}</b></li>`).join('')}</ul>
    <p class="nota">Lo cobrado es de este mes (con abonos); lo demás es todo lo que tienes por cobrar hoy.</p></section>`;
}

/** «Por cliente»: cuánto debe cada quien, cuántos cobros tiene abiertos y cómo suele pagar. */
function listaPorCliente(todos) {
  const hoy = fechaLocal(0), grupos = Cl.porCliente(todos, hoy);
  const filas = grupos.map(g => {
    const x = db.contacto(g.contacto_id), conv = db.conversaciones().find(c => c.contacto_id === g.contacto_id);
    const busca = `${x.nombre} ${g.abiertos.map(cb => `${cb.concepto} ${db.numFactura(cb.numero)}`).join(' ')}`;
    return `<li class="clic" data-busca="${esc(busca)}"${!COB.buscar || Cl.coincide(busca, COB.buscar) ? '' : ' hidden'}><details>
      <summary>${miniAv(x)}<span class="clic__quien"><b>${esc(x.nombre)}</b><small>${plural(g.abiertos.length, 'cobro pendiente', 'cobros pendientes')}${g.vencido ? ` · ${dinero(g.vencido)} vencido` : ''}</small></span>
        <span class="clic__punt clic__punt--${g.puntualidad.tono}">${g.puntualidad.texto}</span><b class="clic__deuda">${dinero(g.deuda)}<small>debe</small></b>${I.flecha}</summary>
      <ul>${g.abiertos.map(cb => { const e = db.estadoCobro(cb); return `<li><span class="clic__cobro"><b>${esc(cb.concepto)}</b><small><span class="mono">${db.numFactura(cb.numero)}</span> · vence ${fechaCorta(cb.vence)}</small>${avisoAbono(cb)}${lineaDeVida(cb, conv)}</span>
        <span class="pill pill--${e.id}">${e.texto}</span><b class="clic__monto">${dinero(Cl.saldo(cb))}</b><span class="clic__acc">${accionesCobro(cb, x)}</span></li>`; }).join('')}</ul>
      ${conv ? `<a class="ver" href="#/conversaciones/${encodeURIComponent(conv.id)}">Abrir su chat ${I.flecha}</a>` : ''}</details></li>`;
  }).join('');
  const nadie = grupos.length && COB.buscar && !grupos.some(g => Cl.coincide(`${db.contacto(g.contacto_id).nombre} ${g.abiertos.map(cb => `${cb.concepto} ${db.numFactura(cb.numero)}`).join(' ')}`, COB.buscar));
  return `<div class="caja cob__lista"><ul class="clics">${filas || '<li class="vacio">Nada por cobrar: todo está pagado.</li>'}<li class="vacio" data-cob-nada${nadie ? '' : ' hidden'}>No hay clientes con ese nombre o concepto.</li></ul></div>`;
}

V.cobros = () => {
  const R = db.resumen();
  const todos = db.cobros();
  const hoy = fechaLocal(0);
  const listas = { activos: Cl.activos(todos, hoy), pagados: Cl.pagados(todos) };
  if (!listas[COB.tab]?.length) COB.tab = listas.activos.length || !listas.pagados.length ? 'activos' : 'pagados';
  const lista = listas[COB.tab], pagados = COB.tab === 'pagados', porCliente = !pagados && COB.vista === 'cliente';
  const quedan = lista.length - COB.cuantos;
  const pestanas = COB_TABS.map(([id, t, ic]) => `<button type="button" class="hoy__tab cob__tab cob__tab--${id}" role="tab" data-cob-tab="${id}" aria-selected="${id === COB.tab}"${listas[id].length ? '' : ' disabled'}>${I[ic]}<span>${t}</span><b>${listas[id].length}</b></button>`).join('');
  // van todas en la página (el buscador las encuentra); sin buscar, solo se ven las primeras
  const filas = lista.map((cb, i) => {
    const e = db.estadoCobro(cb); const x = db.contacto(cb.contacto_id);
    // el nombre lleva a su chat (si tiene), para seguir la conversación sin buscarlo otra vez
    const conv = db.conversaciones().find(c => c.contacto_id === cb.contacto_id);
    const nombre = conv ? `<a class="cob__cliente" href="#/conversaciones/${encodeURIComponent(conv.id)}" title="Abrir su chat"><b>${esc(x.nombre)}</b></a>` : `<b>${esc(x.nombre)}</b>`;
    const busca = `${x.nombre} ${cb.concepto} ${db.numFactura(cb.numero)}`;
    const se = COB.buscar ? Cl.coincide(busca, COB.buscar) : i < COB.cuantos;
    const monto = !pagados && Cl.abonado(cb) ? `<b>${dinero(Cl.saldo(cb))}</b><small class="cob__de">de ${dinero(cb.monto)}</small>` : `<b>${dinero(cb.monto)}</b>`;
    return `<tr class="cob__fila cob__fila--${e.id}" data-busca="${esc(busca)}"${se ? '' : ' hidden'}><td>${miniAv(x)}<span>${nombre}<small><span class="mono">${db.numFactura(cb.numero)}</span> · ${esc(cb.concepto)}</small>${avisoAbono(cb)}${lineaDeVida(cb, conv)}</span></td><td class="num">${monto}</td><td class="tenue">${pagados ? `${cb.pagado_el ? fechaCorta(cb.pagado_el.slice(0, 10)) : '—'}${formaDe(cb) ? `<small class="cob__aviso">${esc(formaDe(cb))}</small>` : ''}` : `${fechaCorta(cb.vence)}${cb.estado === 'pendiente' ? `<small class="cob__aviso">${Cl.textoAviso(cb.recordado_el)}</small>` : ''}`}</td><td><span class="pill pill--${e.id}">${e.texto}</span></td>
      <td class="acciones">${accionesCobro(cb, x)}</td></tr>`;
  }).join('');
  const nada = todos.length ? 'Nada por cobrar: todo está pagado.' : 'Todavía no tienes cobros. Crea el primero: el número de factura se pone solo.';
  return `<div class="cab-vista"><div><h1>Cobros</h1><p>Control real de lo que cobras: quién te debe, cuánto ha entrado y en qué va cada uno.</p></div><button class="btn btn--tinta" id="nuevo-cobro">${I.mas} Nuevo cobro</button></div>
    <div class="kpis kpis--3 kpis--cob"><div class="kpi"><small>Por cobrar</small><b>${dinero(R.porCobrar)}</b><span>${R.porConfirmar ? `<span class="ambar">${R.porConfirmar} por confirmar</span> · ` : ''}${R.venceSemana ? plural(R.venceSemana, 'vence esta semana', 'vencen esta semana') : 'Nada vence esta semana'}</span></div>
      <div class="kpi"><small>Vencido</small><b class="${R.vencidos.length ? 'rojo' : ''}">${dinero(R.vencidos.reduce((s, cb) => s + Cl.saldo(cb), 0))}</b><span>${plural(R.vencidos.length, 'cobro', 'cobros')}</span></div>
      <div class="kpi"><small>Cobrado este mes</small><b>${dinero(R.cobradoMes)}</b><span>Pagos y abonos registrados</span></div></div>
    ${barraPulso(todos)}
    ${todos.length ? `<div class="cob__barra"><div class="seg hoy__tabs cob__tabs" role="tablist" aria-label="Estado de los cobros">${pestanas}</div>
      ${pagados ? '' : `<div class="seg cob__vista" role="tablist" aria-label="Cómo ver los cobros">${[['cobro', 'Por cobro'], ['cliente', 'Por cliente']].map(([id, t]) => `<button type="button" role="tab" data-cob-vista="${id}" aria-selected="${id === COB.vista}">${t}</button>`).join('')}</div>`}
      <label class="cob__buscar">${I.lupa}<input type="search" id="cob-buscar" placeholder="Buscar cliente o concepto…" aria-label="Buscar cliente o concepto" value="${esc(COB.buscar)}" autocomplete="off"></label></div>` : ''}
    ${porCliente ? listaPorCliente(todos) : `<div class="caja caja--tabla"><table class="tabla tabla--cobros"><thead><tr><th>Cliente</th><th class="num">${pagados ? 'Monto' : 'Falta'}</th><th>${pagados ? 'Pagado el' : 'Vence'}</th><th>Estado</th><th></th></tr></thead><tbody>${filas || `<tr><td colspan="5" class="vacio">${nada}</td></tr>`}<tr data-cob-nada${COB.buscar && filas && !lista.some(cb => Cl.coincide(`${db.contacto(cb.contacto_id).nombre} ${cb.concepto} ${db.numFactura(cb.numero)}`, COB.buscar)) ? '' : ' hidden'}><td colspan="5" class="vacio">No hay cobros con ese nombre o concepto${pagados ? ' en Pagados' : ''}.</td></tr></tbody></table>
      ${quedan > 0 ? `<button type="button" class="hoy__mas" data-cob-mas${COB.buscar ? ' hidden' : ''}>Ver ${Math.min(quedan, 12)} más <span>de ${quedan}</span></button>` : ''}</div>`}`;
};

/** El buscador de Cobros: esconde filas sin redibujar la página (así no se pierde el cursor). */
function buscarCobros(escrito) {
  COB.buscar = escrito;
  let hay = 0;
  $$('.tabla--cobros tr[data-busca], .clics > li[data-busca]').forEach((tr, i) => {
    const se = escrito ? Cl.coincide(tr.dataset.busca, escrito) : tr.tagName === 'LI' || i < COB.cuantos;
    tr.hidden = !se; if (se) hay++;
  });
  const nada = $('[data-cob-nada]'), mas = $('[data-cob-mas]');
  if (nada) nada.hidden = !escrito || hay > 0;
  if (mas) mas.hidden = !!escrito;
}

/** Un cobro «por confirmar» (el cliente mandó el comprobante): verlo, confirmar el pago o decir que no corresponde. */
const botonesComprobante = cb => `<button type="button" class="btn btn--mini btn--suave" data-ver-comprobante="${esc(cb.id)}"${cb.comprobante_ruta ? '' : ' disabled title="No hay archivo guardado"'}>${I.factura} Ver comprobante</button>`
  + `<button type="button" class="btn btn--mini btn--tinta" data-confirmar="${esc(cb.id)}" title="Queda pagado y se le avisa al cliente en su chat">${I.check} Confirmar pago</button>`
  + `<button type="button" class="btn btn--mini btn--suave" data-no-corresponde="${esc(cb.id)}" title="El comprobante no corresponde: vuelve a pendiente y se le pide otra foto al cliente">Rechazar</button>`;

// ---------- registrar un pago ----------
const METODO_GUARDADO = 'enlaza-metodo-cobro';
const ultimoMetodo = () => { try { return localStorage.getItem(METODO_GUARDADO) || 'yappy'; } catch { return 'yappy'; } };
const inicioDeMes = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString(); };

/** Sin la migración 027 no hay dónde guardar abonos ni la forma de pago: «Pagado» queda como antes. */
function pagarYa(cid) {
  const movio = db.marcarPagado(cid);
  aviso(movio ? 'Pago registrado: su cotización pasó a Ganado' : 'Pago registrado', false, () => { db.deshacerPago(); aviso('Listo: el cobro vuelve a estar pendiente'); render(); });
  render();
}

/** ¿Se le puede mandar el recibo ahora? '' si sí; si no, por qué. Un abono va como mensaje normal (regla de 24 h). */
function porQueSinRecibo(conv, contactoId, esAbono) {
  if (!conv) return 'Este cliente no tiene un chat.';
  if (!db.enModoReal() || db.canalDelCliente(contactoId)) return '';
  if (!db.negocio().whatsapp_conectado) return 'Conecta tu WhatsApp en Ajustes para mandarlo.';
  if (esAbono && !db.dentroDe24h(conv)) return 'Pasaron más de 24 h desde su último mensaje: WhatsApp no deja mandarle el recibo de un abono.';
  return '';
}

/** Completo o abono, cómo pagó y, si tiene chat, el recibo. Dos toques: la forma de pago y «Registrar». */
function dialogoRegistrarPago(cid) {
  const cb = db.cobros().find(x => x.id === cid); if (!cb || cb.estado === 'pagado') return;
  if (!db.puedeAbonar()) return pagarYa(cid);
  const x = db.contacto(cb.contacto_id), falta = Cl.saldo(cb), ya = Cl.abonado(cb), hoyTxt = fechaLocal(0);
  const conv = db.conversaciones().find(c => c.contacto_id === cb.contacto_id);
  const elegido = ultimoMetodo();
  const d = dialogo('Registrar pago', `<p class="rp__quien"><b>${esc(x.nombre)}</b> · ${esc(cb.concepto)} · factura <span class="mono">${db.numFactura(cb.numero)}</span></p>
    <div class="rp__total"><span>Falta por pagar</span><b>${db.dineroExacto(falta)}</b>${ya ? `<small>Total ${db.dineroExacto(cb.monto)} · abonado ${db.dineroExacto(ya)}</small>` : ''}</div>
    <div class="rp__tipo" role="radiogroup" aria-label="Tipo de pago">
      <label><input type="radio" name="tipo" value="completo" checked><span>Pago completo</span></label>
      <label><input type="radio" name="tipo" value="abono"><span>Abono parcial</span></label></div>
    <label class="campo rp__monto" for="rp-monto" hidden><span>Cuánto te abonó</span><input id="rp-monto" name="monto" inputmode="decimal" autocomplete="off" placeholder="0.00"></label>
    <fieldset class="rp__formas"><legend>¿Cómo te pagó?</legend>${Cl.METODOS_COBRO.map(([id, t]) => `<label><input type="radio" name="metodo" value="${id}"${id === elegido ? ' checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>
    <div class="rp__dos">${campo('Fecha', `<input type="date" name="fecha" value="${hoyTxt}" max="${hoyTxt}">`)}${campo('Nota (opcional)', '<input name="nota" maxlength="200" autocomplete="off" placeholder="Ej.: referencia 4821">')}</div>
    <label class="rp__recibo"><input type="checkbox" name="recibo"><span>Enviar recibo de confirmación al cliente</span></label>
    <small class="nota rp__porque" hidden></small>`, datos => {
    const esAbono = datos.tipo === 'abono';
    const monto = esAbono ? Number(String(datos.monto).replace(/[$\s]/g, '').replace(',', '.')) : falta;
    if (esAbono && !(monto > 0)) return 'Escribe cuánto te abonó.';
    if (esAbono && monto > falta) return `Solo faltan ${db.dineroExacto(falta)}.`;
    if (datos.fecha > hoyTxt) return 'La fecha no puede ser de mañana en adelante.';
    const fecha = !datos.fecha || datos.fecha === hoyTxt ? '' : new Date(`${datos.fecha}T12:00`).toISOString();
    try { localStorage.setItem(METODO_GUARDADO, datos.metodo || 'otro'); } catch { /* sin almacenamiento */ }
    // se guarda con el diálogo ya cerrado
    setTimeout(() => registrarPagoUI(cid, { monto, esAbono: esAbono && monto < falta, metodo: datos.metodo || '', nota: datos.nota, fecha, recibo: !!datos.recibo }));
  }, 'Registrar pago');
  d.classList.add('dialogo--pago');
  const caja = $('.rp__monto', d), check = $('[name=recibo]', d), porque = $('.rp__porque', d);
  let quiere = true;
  const ajustar = () => {
    const esAbono = $('[name=tipo]:checked', d).value === 'abono';
    caja.hidden = !esAbono;
    const no = porQueSinRecibo(conv, cb.contacto_id, esAbono);
    check.disabled = !!no; check.checked = !no && quiere;
    porque.textContent = no; porque.hidden = !no;
  };
  check.addEventListener('change', () => { quiere = check.checked; });
  $$('[name=tipo]', d).forEach(o => o.addEventListener('change', () => { ajustar(); if (o.value === 'abono' && o.checked) $('#rp-monto', d).focus(); }));
  ajustar();
}

/** Guarda el pago y, si se pidió, le manda el recibo. El aviso deja deshacer (un mensaje ya enviado no se puede recoger). */
async function registrarPagoUI(cid, p) {
  const cb = db.cobros().find(x => x.id === cid); if (!cb) return;
  const conv = db.conversaciones().find(c => c.contacto_id === cb.contacto_id);
  const pago = { metodo: p.metodo, nota: p.nota, fecha: p.fecha };
  const deshacer = () => { db.deshacerPago(); aviso('Listo: el cobro quedó como estaba'); redibujar(); };
  const escribir = async texto => {
    if (!db.enModoReal()) { db.simularEnvio(cb.contacto_id, 'texto', null, texto); return ''; }
    const r = await db.enviarMensaje(conv.id, texto);
    return r.error || '';
  };
  let dicho, recibo = '';
  if (p.esAbono) {
    const r = db.registrarAbono(cid, { monto: p.monto, ...pago });
    if (r.error) return aviso(r.error, true);
    dicho = `Abono de ${db.dineroExacto(p.monto)} registrado: faltan ${db.dineroExacto(r.resto)}`;
    redibujar();
    if (p.recibo) recibo = await escribir(`Recibimos tu abono de ${db.dineroExacto(p.monto)} (cobro ${db.numFactura(cb.numero)}). Te quedan ${db.dineroExacto(r.resto)}. ¡Gracias!`);
  } else if (p.recibo && !p.fecha && !db.canalDelCliente(cb.contacto_id)) {   // con otra fecha se anota aquí, para respetarla
    // por WhatsApp lo marca y avisa el servidor (con el mensaje aprobado si pasaron más de 24 h)
    if (db.enModoReal()) aviso('Registrando el pago…');
    const r = await db.confirmarPago(cid, pago);
    if (r.error) return aviso(r.error, true);
    dicho = `Pago de ${db.dineroExacto(p.monto)} registrado${r.movio ? ': su cotización pasó a Ganado' : ''}`;
    recibo = r.avisado ? '' : r.aviso;
  } else {
    const falta = db.dineroExacto(Cl.saldo(cb));
    const movio = db.marcarPagado(cid, pago);
    dicho = `Pago de ${falta} registrado${movio ? ': su cotización pasó a Ganado' : ''}`;
    redibujar();
    if (p.recibo) recibo = await escribir(`Recibimos tu pago de ${falta} (cobro ${db.numFactura(cb.numero)}). ¡Gracias por tu confianza!`);
  }
  redibujar();
  aviso(recibo ? `${dicho}. El recibo no salió: ${recibo}` : `${dicho}${p.recibo ? ' y le enviamos el recibo' : ''}.`, !!recibo, recibo ? null : deshacer);
}

/** Muestra el comprobante (imagen o PDF) en un diálogo. Con el cobro «por confirmar», ahí mismo se confirma o se rechaza. */
async function verComprobante(ruta, cb = null) {
  const d = document.createElement('dialog'); d.className = 'dialogo dialogo--comprobante';
  const tid = `dialogo-t-${++numDialogo}`;
  d.setAttribute('aria-labelledby', tid);
  const x = cb && db.contacto(cb.contacto_id);
  const recibido = cb?.comprobante_recibido ? ` · recibido el ${new Date(cb.comprobante_recibido).toLocaleString('es-PA', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : '';
  const acciones = cb?.estado === 'por_confirmar'
    ? `<button type="button" class="btn btn--suave" data-dlg-no>Rechazar</button><button type="button" class="btn btn--tinta" data-dlg-si>${I.check} Confirmar pago</button>` : '';
  d.innerHTML = `<div class="dialogo__cuerpo"><header><h3 id="${tid}">Comprobante${cb ? ` · factura ${db.numFactura(cb.numero)}` : ''}</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    ${cb ? `<p class="tenue">${esc(x.nombre)} · ${esc(cb.concepto)} · <b>${dinero(Cl.saldo(cb) || cb.monto)}</b>${recibido}</p>` : ''}
    ${cb?.estado === 'por_confirmar' && db.puedeAbonar() ? `<fieldset class="rp__formas"><legend>¿Cómo te pagó?</legend>${Cl.METODOS_COBRO.map(([id, t]) => `<label><input type="radio" name="comp-metodo" value="${id}"><span>${t}</span></label>`).join('')}</fieldset>` : ''}
    <div class="comprobante" aria-live="polite"><p class="tenue">Cargando el comprobante…</p></div>
    <footer><a class="btn btn--suave comprobante__abrir" data-abrir hidden target="_blank" rel="noopener">Abrir en otra pestaña</a>${acciones || '<button type="button" class="btn btn--tinta" data-cerrar>Cerrar</button>'}</footer></div>`;
  document.body.append(d); d.showModal();
  $$('[data-cerrar]', d).forEach(b => b.addEventListener('click', () => d.close()));
  d.addEventListener('close', () => d.remove());
  const si = $('[data-dlg-si]', d), no = $('[data-dlg-no]', d);
  if (si) si.addEventListener('click', () => { const metodo = $('[name=comp-metodo]:checked', d)?.value || ''; d.close(); confirmarPagoUI(cb.id, null, { metodo }); });
  if (no) no.addEventListener('click', () => { d.close(); noCorrespondeUI(cb.id); });
  const r = await db.urlComprobante(ruta);
  if (!d.isConnected) return;
  const caja = $('.comprobante', d);
  if (r.error) { caja.innerHTML = `<p class="dialogo__error" role="alert">${esc(r.error)}</p>`; return; }
  caja.innerHTML = r.pdf ? `<iframe src="${esc(r.url)}" title="Comprobante en PDF"></iframe>` : `<img src="${esc(r.url)}" alt="Comprobante de pago${cb ? ` de ${esc(x.nombre)}` : ''}">`;
  // (el enlace firmado vence a los 10 minutos; la imagen de ejemplo de la demostración no se abre aparte)
  if (!r.url.startsWith('data:')) { const a = $('[data-abrir]', d); a.href = r.url; a.hidden = false; }
}

/** El comprobante dice menos de lo que falta: se pregunta cómo anotarlo en vez de marcar todo de un toque. */
function pagoIncompletoUI(cb, leido, pago) {
  const falta = Cl.saldo(cb), resto = falta - leido, abona = db.puedeAbonar();
  const d = dialogo('El comprobante dice menos',
    `<p>Faltan <b>${db.dineroExacto(falta)}</b> de la factura <b class="mono">${db.numFactura(cb.numero)}</b> y el comprobante dice <b>${db.dineroExacto(leido)}</b>.</p>` +
    (abona ? `<fieldset class="rp__formas"><legend>¿Cómo lo anotas?</legend>
      <label><input type="radio" name="tipo" value="abono" checked><span>Abono de ${db.dineroExacto(leido)}, quedan ${db.dineroExacto(resto)}</span></label>
      <label><input type="radio" name="tipo" value="todo"><span>Pagado completo</span></label></fieldset>` : ''),
    datos => {
      const conv = db.conversaciones().find(c => c.contacto_id === cb.contacto_id);
      setTimeout(() => datos.tipo === 'abono'
        ? registrarPagoUI(cb.id, { monto: leido, esAbono: true, metodo: pago.metodo || '', nota: 'Según el comprobante', fecha: '', recibo: !porQueSinRecibo(conv, cb.contacto_id, true) })
        : confirmarPagoUI(cb.id, null, pago, true));
    }, abona ? 'Anotar' : 'Marcar pagado completo');
  d.classList.add('dialogo--pago');
}

/** «Confirmar pago»: queda pagado y se le avisa al cliente (en la demostración, en su chat). */
async function confirmarPagoUI(cid, boton = null, pago = {}, todo = false) {
  const cb = db.cobros().find(c => c.id === cid), leido = cb && db.montoLeido(cb);
  if (!todo && cb?.estado === 'por_confirmar' && leido > 0 && leido < Cl.saldo(cb) - 0.005) return pagoIncompletoUI(cb, leido, pago);
  if (boton) boton.disabled = true;
  const contacto = db.cobros().find(c => c.id === cid)?.contacto_id;
  const demo = !db.enModoReal();
  if (!demo) aviso('Confirmando el pago…');
  const r = await db.confirmarPago(cid, pago);
  redibujar();
  if (r.error) return aviso(r.error, true);
  if (r.ya_pagado) return aviso('Ese cobro ya estaba pagado: no le volvimos a escribir al cliente.');
  const base = r.movio ? 'Pago confirmado: su cotización pasó a Ganado.' : 'Pago confirmado.';
  // un toque marca el saldo completo: se deja «Deshacer», como en «Registrar pago»
  const deshacer = () => { db.deshacerPago(); aviso('Listo: el cobro quedó como estaba'); redibujar(); };
  if (!r.avisado) return aviso(`${base} No se pudo avisar al cliente: ${r.aviso}`, true, deshacer);
  const verChat = r.conversacion_id && !$('#chat-id') ? { texto: 'Ver el chat', href: `#/conversaciones/${encodeURIComponent(r.conversacion_id)}` } : null;
  aviso(`${base} ${demo ? 'Le avisamos en su chat (demostración).' : r.plantilla ? 'Le avisamos por WhatsApp con el mensaje aprobado (pasaron más de 24 h).' : db.canalDelCliente(contacto) ? 'Le avisamos en su chat.' : 'Le avisamos por WhatsApp.'}`, false, deshacer, verChat);
}

/** «Rechazar»: se pregunta primero (al cliente le llega un mensaje); el cobro vuelve a pendiente. */
function noCorrespondeUI(cid) {
  const cb = db.cobros().find(c => c.id === cid); if (!cb) return;
  const x = db.contacto(cb.contacto_id);
  const conv = db.conversaciones().find(c => c.contacto_id === cb.contacto_id);
  // la regla de las 24 h es de Meta: el chat de la página, Telegram y el correo no la tienen
  const puedeEscribir = !db.enModoReal() || (!!conv && (!db.CON_VENTANA.includes(db.canalDe(conv)) || db.dentroDe24h(conv)));
  dialogo('¿Rechazar el comprobante?',
    `<p>La factura <b class="mono">${db.numFactura(cb.numero)}</b> de ${esc(x.nombre)} (${dinero(Cl.saldo(cb) || cb.monto)}) vuelve a <b>pendiente</b>. El archivo se queda guardado.</p>` +
    (puedeEscribir ? `<p class="nota">Le escribiremos: «${esc(db.textoOtraFoto(cb))}»</p>`
      : `<p class="nota">Pasaron más de 24 h desde su último mensaje: ${db.CANALES[db.canalDe(conv)].nombre} no deja escribirle ahora, así que solo se marca como pendiente.</p>`),
    () => { rechazar(); }, 'Rechazar');
  async function rechazar() {
    if (db.enModoReal()) aviso('Marcando el comprobante…');
    const r = await db.rechazarComprobante(cid);
    redibujar();
    if (r.error) return aviso(r.error, true);
    if (!r.avisado) return aviso(`El cobro volvió a pendiente. No se le pudo escribir al cliente: ${r.aviso}`, true);
    const verChat = r.conversacion_id && !$('#chat-id') ? { texto: 'Ver el chat', href: `#/conversaciones/${encodeURIComponent(r.conversacion_id)}` } : null;
    aviso(`El cobro volvió a pendiente y le pedimos otra foto del pago${db.enModoReal() ? '' : ' (demostración)'}.`, false, null, verChat);
  }
}

// ---------------------------------------------------------------- conversaciones
const COLORES_AV = ['#0f6b4a', '#2a62c9', '#a0620e', '#7a3fb8', '#b4436c', '#2f7d86'];
const colorDe = t => COLORES_AV[[...String(t)].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORES_AV.length];
const avatar = (nombre, clase = '') => `<span class="av${clase ? ' ' + clase : ''}" style="--av:${colorDe(nombre)}">${esc(iniciales(nombre) || '?')}</span>`;
const horaDe = iso => new Date(iso).toLocaleTimeString('es-PA', { hour: 'numeric', minute: '2-digit' });
const mismoDia = (a, b) => a.toDateString() === b.toDateString();
function diaDe(iso) {
  const d = new Date(iso), hoyD = new Date(), ayer = new Date(Date.now() - 864e5);
  if (mismoDia(d, hoyD)) return 'Hoy';
  if (mismoDia(d, ayer)) return 'Ayer';
  const t = d.toLocaleDateString('es-PA', { weekday: 'long', day: 'numeric', month: 'long' });
  return t[0].toUpperCase() + t.slice(1);
}
function cuandoCorto(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (mismoDia(d, new Date())) return horaDe(iso);
  if (mismoDia(d, new Date(Date.now() - 864e5))) return 'Ayer';
  return d.toLocaleDateString('es-PA', { day: 'numeric', month: 'short' });
}
// un chat cuyos mensajes todavía no se trajeron (no entraron en la carga) muestra «Toca para ver los mensajes»
const ultimoDe = c => c.mensajes[c.mensajes.length - 1] || { dir: '', origen: '', texto: 'Toca para ver los mensajes', fecha: c.ultimo_mensaje || c.ultimo_entrante || '' };
/** «Por responder»: el último mensaje es del cliente. */
const porResponder = c => c.mensajes.findLast(m => m.estado !== 'sin_enviar')?.dir === 'in';
/** Un mensaje automático no llegó y nadie del negocio ha escrito después. */
const pideAtencion = c => !!c.pide_atencion && !c.mensajes.some(m => m.dir === 'out' && (m.origen === 'portal' || m.origen === 'celular')
  && !['fallido', 'sin_enviar'].includes(m.estado) && new Date(m.fecha) > new Date(c.pide_atencion));
// pestaña de la lista de chats (Todos / Sin leer / Pendientes): se conserva al redibujar
let filtroChat = 'todos';
let filtroEstado = 'vivos';  // sin resolver (abiertas y en espera); se puede ver en espera, resueltas o todas
let filtroDe = 'todos';      // de quién: todos, míos o sin asignar (solo con equipo)
let filtroEtiqueta = '';     // solo los clientes con esta etiqueta
const conEtiqueta = a => !filtroEtiqueta || a.dataset.etiquetas.split('|').includes(filtroEtiqueta);
let filtroCanal = 'todos';   // y el canal (WhatsApp, chat de la página, Telegram…)
let fichaDeChat = null;      // el chat cuya ficha está abierta (ventana en computadora, cajón en el celular)
let notaDeChat = null;       // el chat donde se está escribiendo una nota interna (no se le manda al cliente)
let fichaPestana = 'ahora';   // «Lo de ahora» o «Ficha y notas»: se queda la que dejó puesta
const plegadas = new Set();  // secciones de la ficha que cerró: siguen cerradas al redibujar
/** El bot está callado en este chat: lo atiende una persona. */
const atiendeUno = c => !!c.bot_pausado_hasta && new Date(c.bot_pausado_hasta) > new Date();
const CHISPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
const REDACTAR = [['mejorar', 'Mejorar redacción'], ['formal', 'Más formal'], ['cercano', 'Más cercano'], ['corto', 'Más corto'], ['ingles', 'Traducir al inglés']];
let antesDeRedactar = null;   // { chat, texto }: lo que había antes del último retoque
const CARITA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/></svg>';
const EMOJIS = ['😊', '🙂', '😄', '😉', '🙌', '👏', '👍', '👌', '🙏', '🤝', '👋', '✅', '❌', '⚠️', '⏰', '📅', '📍', '📞', '💳', '💵', '📦', '🚚', '🎉', '💚'];
/** El canal de un chat: id, nombre e ícono. */
const canalInfo = c => { const id = db.canalDe(c); return { id, ...db.CANALES[id] }; };
const marcaCanal = (k, clase = '') => `<span class="canal-marca canal-marca--${k.id}${clase ? ' ' + clase : ''}" title="${esc(k.nombre)}">${I[k.ico]}</span>`;
const trazoBj = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const EMBUDO = trazoBj('<path d="M4 6h16M7 12h10M10 18h4"/>');
const PANEL = trazoBj('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/>');
const MAS = trazoBj('<path d="M12 5v14M5 12h14"/>'), VOLVER = trazoBj('<path d="m15 6-6 6 6 6"/>');
const NOTA = trazoBj('<path d="M5 4h14v10l-6 6H5z"/><path d="M19 14h-6v6M9 9h6"/>');
const MIC = trazoBj('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>');
const BASURA = trazoBj('<path d="M4 7h16M6 7l1 13h10l1-13M9 7V4h6v3M10 11v5M14 11v5"/>');
const ICO_ANADIR = {
  documento: trazoBj('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
  foto: trazoBj('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 18 5-5 4 4 3-3 4 4"/>'),
  camara: trazoBj('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>'),
  audio: trazoBj('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>'),
  producto: trazoBj('<path d="M12.6 3H5a2 2 0 0 0-2 2v7.6a2 2 0 0 0 .6 1.4l7 7a2 2 0 0 0 2.8 0l7.6-7.6a2 2 0 0 0 0-2.8l-7-7a2 2 0 0 0-1.4-.6z"/><circle cx="8" cy="8" r="1.2"/>'),
  rapida: trazoBj('<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>'),
};
const CANDADO = trazoBj('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>');
const QUIEN = { bot: 'Bot: ', portal: 'Tú: ', celular: 'Tú: ', automatizacion: 'Auto: ' };
const ESTADOS_CHAT = { abierta: 'Abierta', pendiente: 'En espera', resuelta: 'Resuelta' };
const estadoDe = c => c.estado ?? 'abierta';
const conEquipo = () => db.personas().length > 1;
/** Cómo se nombra a quien escribió o atiende: «Tú» o su primer nombre. */
const nombreCorto = uid => { const p = db.persona(uid); return !p ? '' : p.soy_yo ? 'Tú' : String(p.nombre || p.correo || '').split(' ')[0]; };
const pasaEstado = (e, f) => f === 'todas' || (f === 'vivos' ? e !== 'resuelta' : e === f);

/** La ventana de 24 h de Meta en la lista: avisa cuando quedan 8 h o menos, y cuando ya pasó y todavía importa
 *  (el cliente sigue esperando respuesta, o se cerró en el último día). Es la misma cuenta que «Hoy toca». */
function marcaVentana(c, canal) {
  if (estadoDe(c) === 'resuelta') return '';
  if (db.enModoReal() && canal.id === 'whatsapp' && db.modoEnvio() !== 'api') return '';
  const v = quedaParaResponder(canal.id, c.ultimo_entrante);
  if (!v || v.tono === 'bien') return '';
  const cerrada = v.tono === 'cerrada';
  if (cerrada && !porResponder(c) && !pideAtencion(c) && Date.now() - new Date(c.ultimo_entrante) > 48 * 36e5) return '';
  const texto = cerrada ? 'Pasaron 24 h' : v.texto.replace(/^Te q/, 'Q').replace(/ para responder$/, '');
  const ayuda = !cerrada ? `${v.texto}. Después, ${canal.id === 'whatsapp' ? 'solo se puede con un mensaje aprobado' : 'hay que esperar a que te escriba'}.`
    : canal.id === 'whatsapp' ? 'Pasaron más de 24 h desde su último mensaje: solo se puede con un mensaje aprobado.' : 'Pasaron más de 24 h desde su último mensaje: hay que esperar a que te escriba.';
  return `<span class="conv2__ventana conv2__ventana--${v.tono}" title="${esc(ayuda)}">${texto}</span>`;
}

function filaConversacion(c, actual) {
  const x = db.contacto(c.contacto_id), u = ultimoDe(c);
  const pre = u.dir === 'out' ? (u.autor && conEquipo() && nombreCorto(u.autor) ? `${esc(nombreCorto(u.autor))}: ` : QUIEN[u.origen] || 'Tú: ') : '';
  const nuevos = c !== actual && c.no_leidos ? `<b class="conv2__nuevos">${c.no_leidos}</b>` : '';
  const k = canalInfo(c);
  const buscar = `${x.nombre} ${x.telefono} ${telTexto(x.telefono)} ${x.correo ?? ''} ${(x.etiquetas ?? []).join(' ')} ${k.nombre} ${c.mensajes.map(m => m.texto).join(' ')}`.toLowerCase();
  // etiquetas: de dónde vino (si no es el canal), quién atiende y si lleva rato esperando; el canal va en el avatar
  const otroOrigen = x.origen && !Object.values(db.CANALES).some(v => v.nombre === x.origen) && x.origen !== 'Página web' ? x.origen : '';
  // cuánto lleva esperando respuesta (desde su primer mensaje sin contestar) y cuánto vale su cotización abierta
  const desde = porResponder(c) ? esperaDesde(c.mensajes) : null;
  const monto = desde ? db.cotizacionesAbiertas(c.contacto_id)[0]?.monto : 0;
  // una sola línea de datos: la espera, un aviso (el que más importa), quién lo atiende y la primera etiqueta
  const marca = pideAtencion(c) ? '<span class="etq etq--fallo">Pide atención</span>'
    : estadoDe(c) !== 'abierta' ? `<span class="etq etq--${estadoDe(c)}">${ESTADOS_CHAT[estadoDe(c)]}</span>`
    : atiendeUno(c) && !conEquipo() ? '<span class="etq etq--persona">Atiendes tú</span>' : '';
  const de = conEquipo() && c.asignado_a && nombreCorto(c.asignado_a) ? `<span class="conv2__de">${I.usuario}${esc(nombreCorto(c.asignado_a))}</span>` : '';
  const tags = x.etiquetas ?? [];
  const tag = tags.length ? `<span class="etq etq--tag" title="${esc(tags.join(', '))}">${esc(tags[0])}</span>` : '';
  const origen = otroOrigen ? `<span class="etq">${esc(otroOrigen)}</span>` : '';
  const espera = desde ? `<span class="conv2__tiempo conv2__tiempo--${tonoEspera(desde)}" title="Lleva esperando tu respuesta">${I.reloj}${cuanto(desde)}</span>${monto > 0 ? `<b class="conv2__monto" title="Cotización abierta">${dinero(monto)}</b>` : ''}` : '';
  const ventana = marcaVentana(c, k);
  return `<a href="#/conversaciones/${c.id}" class="conv2${c === actual ? ' activo' : ''}${c.no_leidos && c !== actual ? ' conv2--nuevo' : ''}"
      data-buscar="${esc(buscar)}" data-sinleer="${c.no_leidos && c !== actual ? 1 : 0}" data-responder="${porResponder(c) || pideAtencion(c) ? 1 : 0}" data-persona="${atiendeUno(c) ? 1 : 0}" data-mio="${c.asignado_a && c.asignado_a === db.miId() ? 1 : 0}" data-canal="${k.id}" data-estado="${estadoDe(c)}" data-etiquetas="${esc((x.etiquetas ?? []).join('|'))}" data-de="${c.asignado_a ? (c.asignado_a === db.miId() ? 'mio' : 'otro') : 'nadie'}" data-desde="${desde ? new Date(desde).getTime() : ''}" data-chat="${esc(c.id)}">
      <span class="av-canal">${avatar(x.nombre)}${marcaCanal(k)}</span>
      <span class="conv2__txt"><span class="conv2__fila"><b>${esc(x.nombre)}</b><time>${cuandoCorto(u.fecha)}</time></span>
        <span class="conv2__fila"><small>${pre}${esc(u.texto.split('\n')[0])}</small>${nuevos || (porResponder(c) ? '<i class="conv2__espera" title="Espera tu respuesta"><span class="oculto-visual">Espera tu respuesta</span></i>' : '')}</span>
        <span class="conv2__etqs">${ventana}${espera}${marca}${de}${tag}${origen}</span></span></a>`;
}

function burbuja(m, previo, j, canal) {
  const junto = previo && previo.dir === m.dir && previo.origen === m.origen && previo.autor === m.autor && new Date(m.fecha) - new Date(previo.fecha) < 5 * 60e3;
  const quien = m.dir !== 'out' ? '' : m.origen === 'bot' ? `<span class="burb__quien">${I.bot} Bot</span>`
    : m.origen === 'celular' ? `<span class="burb__quien">${canal === 'correo' ? 'Desde tu correo' : 'Desde tu celular'}</span>`
    : m.origen === 'automatizacion' ? `<span class="burb__quien">${I.rayo} Automático</span>`
    : m.origen === 'portal' ? `<span class="burb__quien">${m.autor && conEquipo() && nombreCorto(m.autor) ? esc(nombreCorto(m.autor)) : 'Desde Enlaza'}</span>` : '';
  const estado = m.dir !== 'out' ? ''
    : m.estado === 'enviando' ? '<span class="burb__enviando">Enviando…</span>'
    : m.estado === 'sin_enviar' ? `<span class="burb__fallo">No se envió</span> <button type="button" class="enlace-btn" data-reintentar="${esc(m.client_key)}">Reintentar</button> <button type="button" class="enlace-btn" data-quitar-msj="${esc(m.client_key)}">Quitar</button>`
    : m.estado === 'sin_confirmar' ? '<span class="burb__fallo">Sin confirmar: revisa antes de reenviar</span>'
    : m.estado === 'fallido' ? `<span class="burb__fallo" title="${canal === 'correo' ? 'El correo rebotó' : 'Meta no entregó este mensaje'}">No se entregó</span>`
    : `<span class="burb__visto${m.estado === 'leido' ? ' burb__visto--leido' : ''}" title="${{ enviado: 'Enviado', entregado: 'Entregado', leido: 'Leído' }[m.estado] || 'Enviado'}">${m.estado === 'entregado' || m.estado === 'leido' ? '✓✓' : '✓'}</span>`;
  const clases = ['burb', `burb--${m.dir}`, m.origen === 'bot' ? 'burb--bot' : '', ['fallido', 'sin_enviar', 'sin_confirmar'].includes(m.estado) ? 'burb--fallo' : '', junto ? 'burb--junto' : ''].filter(Boolean).join(' ');
  // los botones con que le llegó (cotización o cobro enviados desde el portal): así los ve el cliente
  const botones = m.botones?.length ? `<span class="burb__botones" aria-label="Botones del mensaje">${m.botones.map(b => `<span>${esc(b)}</span>`).join('')}</span>` : '';
  // el comprobante que mandó el cliente: «📎 Comprobante · factura #0007» con su enlace «Ver»
  // (lo que escribió junto a la foto va debajo)
  // la ubicación que mandó el cliente llega con su enlace al mapa: se puede abrir desde el chat
  const conMapa = h => h.replace(/https:\/\/maps\.google\.com\/\?q=-?[\d.]+,-?[\d.]+/g, u => `<a href="${u}" target="_blank" rel="noopener">Ver en el mapa</a>`);
  const parrafo = t => `<p>${conMapa(esc(t)).replace(/\n/g, '<br>')}</p>`;
  let cuerpo = parrafo(m.texto);
  if (m.comprobante) {
    const lineas = String(m.texto).split('\n');
    const titulo = lineas[0].startsWith('📎') ? lineas.shift() : '📎 Comprobante';
    const pie = lineas.join('\n').trim();
    cuerpo = `<p class="burb__adjunto">${esc(titulo)} <button type="button" class="enlace-btn" data-ver-msj="${j}">Ver</button></p>${pie ? parrafo(pie) : ''}`;
  }
  if (m.archivo && !m.comprobante) {
    // el texto de relleno («📷 Imagen») sobra cuando el archivo se ve
    const soloEtiqueta = /^(📷 Imagen|🎤 Audio|🎬 Video|📄 )/.test(m.texto);
    cuerpo = adjunto(m.archivo) + (soloEtiqueta ? '' : cuerpo);
  }
  const motivo = m.dir === 'out' && m.fallo ? `<span class="burb__motivo">${esc(m.fallo)}</span>` : '';
  return `<div class="${clases}">${junto ? '' : quien}${cuerpo}${botones}${motivo}<small>${horaDe(m.fecha)} ${estado}</small></div>`;
}

/** El archivo dentro de la burbuja: se pide su enlace al dibujar (los archivos del chat son privados). */
function adjunto({ ruta, mime, nombre }) {
  const r = `data-archivo="${esc(ruta)}"`;
  switch (db.claseDeArchivo(mime)) {
    case 'image': return `<a class="burb__foto" ${r} target="_blank" rel="noopener" title="Abrir ${esc(nombre)}"><img alt="${esc(nombre)}"></a>`;
    case 'audio': return `<audio class="burb__audio" ${r} controls preload="metadata"></audio>`;
    case 'video': return `<video class="burb__video" ${r} controls preload="metadata"></video>`;
    default: return `<a class="burb__doc" ${r} target="_blank" rel="noopener">${I.factura}<span>${esc(nombre)}</span></a>`;
  }
}
function ponerArchivos() {
  $$('[data-archivo]').forEach(async el => {
    const url = await db.urlDeArchivo(el.dataset.archivo);
    if (!url || !el.isConnected) return;
    if (el.tagName === 'A') el.href = url;
    const medio = el.tagName === 'A' ? el.querySelector('img') : el;
    if (!medio) return;
    const hilo = $('#hilo'), abajo = hilo && hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 80;
    if (abajo) medio.addEventListener(medio.tagName === 'IMG' ? 'load' : 'loadedmetadata', () => { hilo.scrollTop = hilo.scrollHeight; }, { once: true });
    medio.src = url;
  });
}

/** Las fotos muy grandes se achican antes de subirlas (WhatsApp no acepta más de 5 MB). */
async function achicar(archivo) {
  if (!/^image\/(jpeg|png|webp)$/.test(archivo.type) || archivo.size <= 4.5 * 1024 * 1024) return archivo;
  const img = await createImageBitmap(archivo), k = Math.min(1, 2400 / Math.max(img.width, img.height));
  const lienzo = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise(r => lienzo.toBlob(r, 'image/jpeg', .85));
  return blob ? new File([blob], archivo.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : archivo;
}
/** Antes de mandar un archivo: se ve cuál es y se le puede escribir algo. */
function mandarArchivo(chat, original) {
  if (!db.TIPOS_ARCHIVO.includes(original.type)) return aviso('Ese tipo de archivo no se puede enviar. Prueba con una foto, un audio, un video, un PDF o un documento de Office.', true);
  const clase = db.claseDeArchivo(original.type);
  const vista = clase === 'image' ? `<img class="adj-previa" alt="" src="${URL.createObjectURL(original)}">` : '';
  dialogo('Enviar archivo', `${vista}<p class="adj-nombre">${esc(original.name || 'archivo')} · ${(original.size / 1048576).toFixed(1)} MB</p>
    ${clase === 'audio' ? '' : campo('Mensaje (opcional)', '<input name="pie" maxlength="1000" autocomplete="off">')}`,
    ({ pie = '' }) => {
      achicar(original).then(async archivo => {
        if (archivo.size > db.MAX_ARCHIVO) return aviso('El archivo pasa de 16 MB.', true);
        aviso('Enviando el archivo…');
        const r = await db.enviarArchivo(chat, archivo, pie.trim());
        if (r.error) return aviso(r.error, true);
        redibujar();
        const hilo = $('#hilo'); if (hilo) hilo.scrollTop = hilo.scrollHeight;
      }).catch(e => { console.error('[portal] archivo', e); aviso('No se pudo enviar el archivo.', true); });
    }, 'Enviar');
}

/** Las respuestas rápidas que escribe el negocio (todo el equipo las usa). */
function misRespuestas() {
  const fila = r => `<li><span><b>${esc(r.titulo)}</b><small>${esc(r.texto)}</small></span><button type="button" class="enlace-btn" data-quitar-respuesta="${esc(r.id)}">Quitar</button></li>`;
  const lista = db.respuestasPropias();
  const d = dialogo('Mis respuestas rápidas', `${lista.length ? `<ul class="mis-respuestas">${lista.map(fila).join('')}</ul>` : '<p class="tenue">Guarda lo que escribes a cada rato y mándalo con un toque.</p>'}
    ${campo('Nombre corto', '<input name="titulo" maxlength="40" placeholder="Ej.: Horario" autocomplete="off">')}
    ${campo('Mensaje', '<textarea name="texto" rows="3" maxlength="1000" placeholder="Lo que le llega al cliente"></textarea>')}`,
    ({ titulo, texto }) => { const mal = db.guardarRespuesta(titulo, texto); if (mal) return mal; aviso('Respuesta guardada'); }, 'Agregar');
  $$('[data-quitar-respuesta]', d).forEach(b => b.addEventListener('click', () => { db.quitarRespuesta(b.dataset.quitarRespuesta); b.closest('li').remove(); }));
  d.addEventListener('close', () => setTimeout(redibujar));
}

/** Las etiquetas del cliente, en su ficha. */
function etiquetasCampo(x) {
  if (!db.hayExtras()) return '';
  const puestas = x.etiquetas ?? [];
  return `<div class="ficha2__tags">${puestas.map(t => `<span class="tag">${esc(t)}<button type="button" data-quitar-etiqueta="${esc(t)}" data-contacto="${esc(x.id)}" aria-label="Quitar la etiqueta ${esc(t)}">×</button></span>`).join('')}
      <input id="nueva-etiqueta" data-contacto="${esc(x.id)}" list="etiquetas-usadas" maxlength="30" placeholder="+ Agregar" autocomplete="off" aria-label="Nueva etiqueta">
      <datalist id="etiquetas-usadas">${db.etiquetasUsadas().filter(t => !puestas.includes(t)).map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>`;
}
/** El correo del cliente. */
function correoCampo(x) {
  if (!db.hayExtras()) return '';
  return `<label class="fc__correo" for="ficha-correo">Correo</label>
    <input id="ficha-correo" class="ficha2__correo" type="email" data-contacto="${esc(x.id)}" maxlength="200" value="${esc(x.correo || '')}" placeholder="nombre@ejemplo.com" autocomplete="off">`;
}

/** Cuando la misma persona escribe por varios canales: sus fichas se unen (y se pueden separar). */
function mismaPersonaEn(x) {
  if (!db.hayExtras()) return { sugeridas: '', unir: '' };
  const chatDe = id => db.conversaciones().find(c => c.contacto_id === id);
  const donde = y => { const c = chatDe(y.id); return c ? canalInfo(c).nombre : (y.telefono ? telTexto(y.telefono) : 'sin chat'); };
  const unidas = db.mismaPersona(x.id);
  const fila = y => {
    const c = chatDe(y.id), abierto = db.cotizacionesAbiertas(y.id).length;
    return `<li><span><b>${esc(y.nombre)}</b><small>${esc(donde(y))}${abierto ? ` · ${abierto} cotización${abierto > 1 ? 'es' : ''} abierta${abierto > 1 ? 's' : ''}` : ''}</small></span>
      ${c ? `<a class="enlace-btn" href="#/conversaciones/${encodeURIComponent(c.id)}">Ver chat</a>` : ''}</li>`;
  };
  const sugeridas = db.posiblesRepetidos(x.id).slice(0, 2).map(y => `<p class="ficha2__repetido">¿Es la misma persona que <b>${esc(y.nombre)}</b> (${esc(donde(y))})?
    <button type="button" class="btn btn--mini btn--suave" data-unir="${esc(y.id)}" data-contacto="${esc(x.id)}">Sí, unir</button></p>`).join('');
  // la pregunta «¿es la misma persona?» va arriba; unir a mano y separar, en «Opciones avanzadas»
  return { sugeridas, unir: `${unidas.length ? `<h5>Es la misma persona que</h5><ul class="ficha2__personas">${unidas.map(fila).join('')}</ul>` : ''}
    <p class="ficha2__unir"><button type="button" class="enlace-btn" data-unir-con="${esc(x.id)}">Unir con otra ficha…</button>${unidas.length ? ` · <button type="button" class="enlace-btn" data-separar="${esc(x.id)}">Separar esta</button>` : ''}</p>` };
}

function hiloDe(c) {
  let html = '', dia = '';
  c.mensajes.forEach((m, j) => {
    const d = diaDe(m.fecha);
    if (d !== dia) { html += `<div class="hilo__dia"><span>${d}</span></div>`; dia = d; }
    html += burbuja(m, j && diaDe(c.mensajes[j - 1].fecha) === d ? c.mensajes[j - 1] : null, j, c.canal);
  });
  return html;
}

/** Respuestas rápidas: las respuestas del bot y las formas de pago, para no escribir lo mismo cada vez. */
function rapidas() {
  const r = db.respuestasPropias().map(x => [x.titulo, x.texto]);
  r.push(...db.filasBot().flatMap(f => f.tipo === 'submenu' ? f.hijos : f.tipo === 'texto' ? [f] : []).map(f => [f.titulo, f.respuesta]));
  const pagos = db.textoPagos(); if (pagos) r.push(['Formas de pago', pagos]);
  r.push(['Pedir ubicación', '¿Me compartes tu ubicación, por favor? Así coordinamos bien.']);   // texto: sirve en todos los canales
  return r;
}

/** Cómo sale lo que se le escribe a este chat: canal, ventana de 24 h, modo de envío y el aviso para retomar.
 *  'api' (dentro de las 24 h), 'plantilla' (fuera: solo el mensaje para retomar), 'demo' (se simula aquí) o
 *  'sin-conectar' (hay que conectar el WhatsApp); en el chat de la página o en Telegram, 'canal'. Nunca se abre WhatsApp solo. */
function datosDeEnvio(conv, x) {
  const envio = db.modoEnvio(), real = envio === 'api';
  // la ventana de 24 h y las plantillas son solo de WhatsApp
  const canal = canalInfo(conv), esWa = canal.id === 'whatsapp';
  // Messenger e Instagram (Meta) también: 24 h para escribir; después, esperar a que el cliente vuelva a escribir
  const conVentana = !esWa && db.CON_VENTANA.includes(canal.id) && db.enModoReal();
  // la demostración también muestra qué pasa cuando se cierran las 24 h
  const cerradaDemo = !db.enModoReal() && (esWa || db.CON_VENTANA.includes(canal.id)) && !!conv.ultimo_entrante && !db.dentroDe24h(conv);
  const abierto24 = cerradaDemo ? false : conVentana ? db.dentroDe24h(conv) : !real || !esWa || db.dentroDe24h(conv);
  const quedan = ((real && esWa) || conVentana) && conv.ultimo_entrante ? Math.max(0, Math.ceil(24 - (Date.now() - new Date(conv.ultimo_entrante)) / 36e5)) : 0;
  const chatModo = cerradaDemo ? (esWa ? 'plantilla' : 'cerrado')
    : !esWa ? (db.enModoReal() ? (abierto24 ? 'canal' : 'cerrado') : 'demo') : real ? (abierto24 ? 'api' : 'plantilla') : envio;
  const pista = {
    api: 'Escribe un mensaje… (Enter para enviar)',
    canal: `Escribe un mensaje… (le llega por ${canal.id === 'web' ? 'el chat de tu página' : canal.nombre})`,
    cerrado: `Pasaron más de 24 h: ${canal.nombre} no deja escribirle hasta que te vuelva a escribir.`,
    plantilla: 'Pasaron más de 24 h: WhatsApp solo deja escribirle con una plantilla. Usa «Enviar mensaje para retomar el chat».',
    demo: 'Escribe un mensaje de prueba…',
    'sin-conectar': 'Conecta tu WhatsApp en Ajustes para escribirle desde aquí',
  }[chatModo];
  const u = ultimoDe(conv);
  const yaRetomado = u.dir === 'out' && u.tipo === 'template';   // ya le mandaste el mensaje para retomar: falta que responda
  const retomar = chatModo !== 'plantilla' ? '' : `<div class="chat2__retomar" role="note">${I.reloj}
      <span title="${yaRetomado ? '' : esc(`Le llegará: «${db.mensajeParaCliente('retomar', x.id).texto}»`)}"><b>${yaRetomado ? 'Ya le enviaste un mensaje aprobado.' : 'Pasaron más de 24 h: WhatsApp solo deja escribirle con una plantilla.'}</b>
        <small>${yaRetomado ? 'Cuando te responda, podrás escribirle libremente por 24 h.' : `Le llegará: «${esc(db.mensajeParaCliente('retomar', x.id).texto)}» Cuando responda, podrás escribirle libremente.`}</small></span>
      <div class="retomar__acc"><button type="button" class="btn btn--verde btn--mini" id="retomar-chat">${yaRetomado ? 'Enviarlo otra vez' : 'Enviar mensaje para retomar el chat'}</button>
      <button type="button" class="btn btn--suave btn--mini" id="otro-mensaje">Mis mensajes</button>
      ${celularDe(x)}</div></div>`;
  return { canal, esWa, conVentana, abierto24, quedan, chatModo, pista, retomar };
}

const CAMPANA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>';
const botonAvisos = () => {
  const si = avisos.avisosPuestos();
  return `<button type="button" class="lista2__avisos${si ? ' lista2__avisos--si' : ''}" id="avisos" aria-pressed="${si}" title="${si ? 'Avisos de mensajes nuevos: puestos' : 'Avisarme cuando llegue un mensaje'}">${CAMPANA}<span>${si ? 'Avisos puestos' : 'Avisarme'}</span></button>`;
};

/** La columna de chats. En celular ocupa la pantalla y cada chat se abre aparte (actual = null). */
function listaChats(convs, actual) {
  const N = db.negocio();
  const sinLeer = convs.filter(c => c !== actual && c.no_leidos).length;
  const equipo = db.hayEquipo() && conEquipo();
  const tercera = equipo
    ? ['mio', 'Mis chats', convs.filter(c => c.asignado_a && c.asignado_a === db.miId()).length, 'Los chats que te asignaron']
    : ['responder', 'Pendientes', convs.filter(c => porResponder(c) || pideAtencion(c)).length, 'Esperan tu respuesta'];
  if (filtroChat === 'mio' && !equipo) filtroChat = 'todos';
  const tabs = [['todos', 'Todos', convs.length, ''], ['sinleer', 'Sin leer', sinLeer, ''], tercera];
  const waLista = N.whatsapp_conectado
    ? `<span class="lista2__wa" title="WhatsApp conectado">${I.wa}<span>WhatsApp conectado${N.whatsapp_numero ? ` · <b class="mono">${esc(telTexto(N.whatsapp_numero))}</b>` : ''}</span></span>` : '';
  return `<nav class="lista2" aria-label="Conversaciones">
        <div class="lista2__cab"><div class="bj__titulo"><h2 class="lista2__titulo" aria-hidden="true">Conversaciones</h2>${botonAvisos()}</div>${waLista}
          <label class="lista2__buscar">${I.lupa}<input id="buscar-chat" type="search" placeholder="Buscar un chat o teléfono" autocomplete="off" aria-label="Buscar chat o mensaje"></label>
          <div class="bj__filtros">
            <div class="lista2__tabs" role="tablist" aria-label="Filtrar chats">
              ${tabs.map(([v, t, n, ayuda]) => `<button role="tab" aria-selected="${filtroChat === v}" data-filtro="${v}"${ayuda ? ` title="${ayuda}"` : ''}>${t} <span>${n}</span></button>`).join('')}
            </div>
            ${filtrosMas(convs, equipo)}
          </div>
        </div>
        <div class="lista2__items" id="lista-chats">${convs.map(c => filaConversacion(c, actual)).join('')}<p class="lista2__nada" hidden>No hay chats que coincidan.</p></div>
      </nav>`;
}

V.conversaciones = (abierta) => {
  const convs = db.conversaciones();
  const N = db.negocio();
  const envio = db.modoEnvio();                 // 'api' | 'demo' | 'sin-conectar'
  const real = envio === 'api';                 // chats reales: se responde desde aquí
  // otros canales que ya reciben (correo, chat de la página, Telegram…): sin WhatsApp también hay chats
  const otros = db.enModoReal() ? db.canales().filter(c => c.activo && c.canal !== 'whatsapp' && db.CANALES[c.canal]) : [];
  const nombres = otros.map(c => db.CANALES[c.canal].nombre);
  const estadoWa = !N.whatsapp_conectado && otros.length
    ? `<span class="cab-chat__estado cab-chat__estado--ok">${I[db.CANALES[otros[0].canal].ico]}<span>${nombres.length > 1 ? `Conectados: ${esc(nombres.join(', '))}` : `${esc(nombres[0])} conectado`}</span><a class="btn btn--suave btn--mini" href="#/ajustes">Conectar WhatsApp</a></span>`
    : N.whatsapp_conectado
    ? `<span class="cab-chat__estado cab-chat__estado--ok">${I.wa}<span>WhatsApp conectado${N.whatsapp_numero ? ` · <b class="mono">${esc(telTexto(N.whatsapp_numero))}</b>` : ''}</span></span>`
    : `<span class="cab-chat__estado">${I.wa}<span><b>${db.enModoReal() ? 'WhatsApp sin conectar.' : 'Chats de ejemplo.'}</b> Conecta tu número y tus chats llegan aquí; sigues usándolo en tu celular.</span><a class="btn btn--verde btn--mini" href="#/ajustes">Conectar</a></span>`;
  if (!convs.length) {
    return `<div class="cab-chat"><h1>Conversaciones</h1>${estadoWa}</div>
      <div class="bandeja2 bandeja2--vacia"><div class="vacio2">${I.chat}<b>Todavía no hay conversaciones</b>
        <p>${otros.length && !N.whatsapp_conectado ? 'Ya estás recibiendo. Cuando un cliente te escriba, el chat aparecerá aquí.' : real ? 'Tu WhatsApp ya está conectado. Cuando un cliente te escriba, el chat aparecerá aquí al instante.' : 'Cuando conectes el WhatsApp de tu negocio, cada chat aparecerá aquí con la ficha del cliente al lado. Mientras tanto, desde Clientes, Cotizaciones y Cobros puedes escribir por WhatsApp con un toque.'}</p>
        <p>También puedes recibir aquí los mensajes del <a href="#/ajustes">chat de tu página web, de Telegram y de tu correo</a>.</p></div></div>`;
  }
  const movil = !MENU_AL_LADO.matches;
  const elegido = convs.find(c => c.id === abierta);
  if (movil && !elegido) {
    return `<div class="cab-chat${N.whatsapp_conectado ? ' cab-chat--conectado' : ''}"><h1>Conversaciones</h1>${estadoWa}</div>
      <div class="bandeja2 bandeja2--lista">${listaChats(convs, null)}</div>`;
  }
  // sin elegir, se abre el primero que no esté resuelto
  const actual = elegido || convs.find(c => pasaEstado(estadoDe(c), filtroEstado)) || convs[0];
  const x = db.contacto(actual.contacto_id);
  if (notaDeChat && notaDeChat !== actual.id) notaDeChat = null;
  const nota = notaDeChat === actual.id;
  const { canal, esWa, conVentana, abierto24, quedan, chatModo, pista, retomar } = datosDeEnvio(actual, x);

  // estado del chat: ventana de 24 h de Meta y bot de este chat
  const B = db.bot();
  const pausado = actual.bot_pausado_hasta && new Date(actual.bot_pausado_hasta) > new Date();
  const chips = [];
  if (real && esWa) chips.push(abierto24 ? `<span class="chip2 chip2--ok" title="Por reglas de WhatsApp, puedes escribir libremente hasta 24 h después del último mensaje del cliente">${I.reloj} Quedan ${quedan} h</span>`
    : `<span class="chip2 chip2--aviso" title="Pasaron más de 24 h desde su último mensaje: WhatsApp solo deja escribirle con un mensaje aprobado">${I.reloj} Ventana cerrada</span>`);
  if (conVentana) chips.push(abierto24 ? `<span class="chip2 chip2--ok" title="Por reglas de ${esc(canal.nombre)}, puedes escribir hasta 24 h después del último mensaje del cliente">${I.reloj} Quedan ${quedan} h</span>`
    : `<span class="chip2 chip2--aviso" title="Pasaron más de 24 h desde su último mensaje: ${esc(canal.nombre)} no deja escribirle hasta que te vuelva a escribir">${I.reloj} Ventana cerrada</span>`);
  // en el correo el bot tiene su propio interruptor (apagado si no se enciende)
  const botAqui = B.activo && !(canal.id === 'correo' && db.enModoReal() && !db.canalNegocio('correo')?.ajustes?.bot);
  const botonBot = botAqui ? `<button type="button" class="bj__bot${pausado ? ' bj__bot--pausa' : ''}" data-pausar-bot="${actual.id}" data-pausado="${pausado ? 1 : 0}" title="${pausado ? `El bot no responde en este chat hasta ${horaDe(actual.bot_pausado_hasta)}. Tócalo para reanudarlo` : 'El bot responde en este chat. Tócalo para pausarlo 12 h y atender tú'}">${I.bot}<span>${pausado ? 'Bot en pausa' : 'Bot activo'}</span></button>` : '';

  const envia = ['api', 'canal', 'demo'].includes(chatModo);   // desde aquí el mensaje sí sale
  const conIA = !nota && envia && db.permiteIA();
  const conVoz = !nota && envia && canal.id !== 'correo' && db.hayEquipo() && voz.puedeGrabar();
  const sinEnvio = nota || envia ? ''
    : chatModo === 'sin-conectar' ? `<div class="bj__aviso" role="note">${I.wa}<span><b>Tu WhatsApp no está conectado.</b> Desde aquí no se puede enviar.</span><a class="btn btn--mini btn--verde" href="#/ajustes">Conectar</a><button type="button" class="enlace-btn" data-por-celular>Desde mi celular</button></div>`
    : chatModo === 'cerrado' ? `<div class="bj__aviso" role="note">${I.reloj}<span>${esc(pista)}</span></div>` : '';
  const persona = `${avatar(x.nombre, 'av--md')}
          <span class="chat2__quien"><b>${esc(x.nombre)}</b><small class="chat2__canal"${canal.id === 'web' ? ' title="Le llega en la burbuja de chat de tu página. Si ya cerró la página, lo verá cuando vuelva a entrar"' : ''}>${marcaCanal(canal, 'canal-marca--suelta')}<span>${esWa && x.telefono ? `<span class="chat2__red">${esc(canal.nombre)} · </span><span class="mono">${esc(telTexto(x.telefono))}</span>` : esc(canal.nombre)}</span></small></span>`;
  // en computadora, con WhatsApp conectado, el título y el estado se esconden y el número va arriba de la lista
  return `<div class="cab-chat${N.whatsapp_conectado ? ' cab-chat--conectado' : ''}"><h1>Conversaciones</h1>${estadoWa}</div>
    <div class="bandeja2${movil ? ' bandeja2--chat' : ''}">
      ${listaChats(convs, actual)}
      <section class="chat2">
        <header class="chat2__cab">${movil ? `<a class="icono-btn chat2__volver" href="#/conversaciones" data-volver aria-label="Volver a los chats" title="Volver"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6"/></svg></a>` : ''}${movil ? persona : `<button type="button" class="chat2__persona" id="ver-ficha" aria-controls="ficha-cliente" aria-haspopup="dialog" aria-expanded="false" title="Ver los datos de ${esc(x.nombre)}">${persona}<span class="chat2__ver" aria-hidden="true">${trazoBj('<path d="m9 6 6 6-6 6"/>')}</span></button>`}
          <span class="chat2__chips">${chips.join('')}</span>
          ${controlesDeChat(actual)}
          <span class="chat2__atajos">${botonBot}${movil ? `
            <button type="button" class="icono-btn bj__atajo" data-cot-para="${esc(x.id)}" title="Nueva cotización para ${esc(x.nombre)}" aria-label="Nueva cotización">${I.factura}</button>
            <button type="button" class="icono-btn bj__atajo" data-cobro-para="${esc(x.id)}" title="Nuevo cobro para ${esc(x.nombre)}" aria-label="Nuevo cobro">${I.pago}</button>
            <button type="button" class="icono-btn" id="ver-ficha" aria-controls="ficha-cliente" aria-expanded="false" title="Mostrar u ocultar la ficha del cliente" aria-label="Ficha del cliente">${PANEL}</button>` : ''}</span></header>
        <div class="chat2__hilo" id="hilo"${actual.mensajes.length || actual.cargada ? '' : ' data-cargar="1"'}>${actual.mensajes.length ? hiloDe(actual)
          : `<p class="hilo__cargando">${actual.error_mensajes ? 'No se pudieron traer los mensajes de este chat. Recarga la página para intentarlo otra vez.' : actual.cargada ? 'Todavía no hay mensajes en este chat.' : 'Cargando mensajes…'}</p>`}</div>
        ${retomar}
        <form class="chat2__escribir${nota ? ' chat2__escribir--nota' : ''}${conVoz ? ' chat2__escribir--voz' : ''}" id="escribir">
          ${sinEnvio}
          <div class="chat2__fila${grabando?.chat === actual.id ? ' chat2__fila--voz' : ''}">
            ${grabando?.chat === actual.id ? barraVoz() : ''}
            ${nota ? `<span class="bj__privado">${CANDADO} Nota interna: solo la ve tu equipo</span>` : ''}
            <textarea name="texto" rows="1" maxlength="${nota ? 500 : 4096}" placeholder="${esc(nota ? 'Nota para tu equipo: el cliente no la ve' : envia ? 'Escribe un mensaje…' : pista)}" title="${esc(nota ? 'Se guarda en la ficha del cliente' : pista)}" aria-label="${nota ? 'Nota interna' : 'Mensaje'}"></textarea>
            <div class="redac">
              ${nota ? '' : menuAnadir(canal, envia)}
              <details class="emojis"><summary class="chat2__herr" title="Caritas" aria-label="Poner una carita">${CARITA}</summary>
                <div class="emojis__menu">${EMOJIS.map(e => `<button type="button" data-emoji="${e}">${e}</button>`).join('')}</div></details>
              ${conIA ? menuIA() : ''}
              <button type="button" class="redac__bot redac__nota" data-escribe="${nota ? 'mensaje' : 'nota'}" aria-pressed="${nota}" title="${nota ? 'Volver a escribirle al cliente' : 'Escribir una nota que solo ve tu equipo'}">${NOTA}<span>Nota</span></button>
              <span class="redac__fin">
                ${movil ? '' : ventasDeChat(x, actual, canal)}
                ${conVoz ? `<button type="button" class="redac__mic" data-voz="grabar" data-canal="${esc(canal.id)}" title="Grabar un audio" aria-label="Grabar un audio">${MIC}</button>` : ''}
                <button class="chat2__enviar${!nota && chatModo === 'plantilla' ? ' chat2__enviar--cerrado' : ''}"${nota || envia || chatModo === 'plantilla' ? '' : ' disabled'} aria-label="${nota ? 'Guardar nota' : 'Enviar'}" title="${nota ? 'Guardar en la ficha' : 'Enviar'}">${nota ? I.check : I.enviar}</button>
              </span>
            </div>
          </div>
        </form>
        <input type="hidden" id="chat-tel" value="${esc(x.telefono)}"><input type="hidden" id="chat-id" value="${esc(actual.id)}"><input type="hidden" id="chat-contacto" value="${esc(x.id)}">
        <input type="hidden" id="chat-modo" value="${chatModo}">
      </section>
      ${fichaCliente(x, canal, { conv: actual, conBot: B.activo })}
      </div>`;
};

// La nota de voz en curso vive fuera de la pantalla, para aguantar que el chat se redibuje mientras se graba.
let grabando = null;   // { chat, grabadora, desde, segundos, reloj, archivo, enviando, lleno }
const minutos = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** La fila que reemplaza al cuadro mientras se graba. */
function barraVoz() {
  const { segundos, enviando, archivo, lleno } = grabando;
  const que = enviando ? 'Enviando…' : archivo ? 'No se envió. Toca enviar para reintentar.' : lleno ? 'Llegaste a 3 minutos.' : 'Grabando…';
  const no = enviando ? ' disabled' : '';
  return `<div class="voz${enviando || archivo || lleno ? ' voz--quieta' : ''}">
    <button type="button" class="redac__bot" data-voz="borrar" title="Borrar el audio" aria-label="Borrar el audio"${no}>${BASURA}</button>
    <span class="voz__punto" aria-hidden="true"></span><b class="voz__tiempo" role="timer">${minutos(segundos)}</b><span class="voz__texto" role="status">${que}</span>
    <button type="button" class="redac__mic redac__mic--enviar" data-voz="enviar" title="Enviar el audio" aria-label="Enviar el audio"${no}>${I.enviar}</button>
  </div>`;
}

async function grabarVoz(canal) {
  const chat = $('#chat-id').value;
  if (grabando?.chat === chat || grabando?.enviando) return;
  borrarVoz();
  const yo = grabando = { chat, canal, segundos: 0 };
  try {
    yo.grabadora = await voz.empezar();
  } catch (e) {
    grabando = null;
    return aviso(e.name === 'NotAllowedError' ? 'El navegador no dejó usar el micrófono. Actívalo en el candado, junto a la dirección de la página.'
      : 'No encontramos un micrófono que se pueda usar.', true);
  }
  if (grabando !== yo || $('#chat-id')?.value !== chat) return borrarVoz(yo);   // se fue del chat mientras daba el permiso
  yo.desde = Date.now();
  yo.reloj = setInterval(relojVoz, 250);
  redibujar();
}

function borrarVoz(cual = grabando) {
  if (!cual) return;
  clearInterval(cual.reloj);
  cual.grabadora?.cancelar();
  if (grabando === cual) { grabando = null; redibujar(); }
}

function relojVoz() {
  if (!grabando) return;
  if ($('#chat-id')?.value !== grabando.chat) return borrarVoz();   // salió del chat: el micrófono se apaga
  const segundos = Math.min(voz.MAX_SEGUNDOS, Math.floor((Date.now() - grabando.desde) / 1000));
  if (segundos === grabando.segundos) return;
  grabando.segundos = segundos;
  const marca = $('.voz__tiempo'); if (marca) marca.textContent = minutos(segundos);
  if (segundos >= voz.MAX_SEGUNDOS) {   // no se envía solo: queda esperando
    clearInterval(grabando.reloj); grabando.grabadora.pausar(); grabando.lleno = true;
    redibujar();
  }
}

async function enviarVoz() {
  const yo = grabando;
  if (!yo?.grabadora || yo.enviando) return;
  if (!yo.archivo && Date.now() - yo.desde < 900) { borrarVoz(); return aviso('El audio quedó muy corto. Habla y luego toca enviar.', true); }
  yo.enviando = true; clearInterval(yo.reloj);
  redibujar();
  try {
    yo.archivo ??= await voz.paraCanal(await yo.grabadora.terminar(), yo.canal);
    const r = await db.enviarArchivo(yo.chat, yo.archivo);
    if (r.error) { yo.enviando = false; aviso(r.error, true); return redibujar(); }   // el audio se queda para reintentar
  } catch (e) {
    console.error('[portal] nota de voz', e);
    borrarVoz(yo); return aviso('No se pudo preparar el audio. Grábalo otra vez.', true);
  }
  if (grabando === yo) grabando = null;
  redibujar();
  const hilo = $('#hilo'); if (hilo) hilo.scrollTop = hilo.scrollHeight;
}

/** La ayuda de la IA en un solo menú: sugerir, resumir y retocar lo escrito. */
const menuIA = () => `<details class="emojis redactar" id="bj-ia"><summary class="redac__bot redac__ia" title="Ayuda de la IA">${CHISPA}<span>IA</span></summary>
  <div class="emojis__menu redactar__menu">
    <button type="button" data-ia="sugerir" title="La IA escribe un borrador y tú lo revisas">Sugerir respuesta</button>
    <button type="button" data-ia="resumir" title="La IA cuenta en qué va este chat">Resumir el chat</button>
    <hr>
    ${REDACTAR.map(([v, t]) => `<button type="button" data-redactar="${v}">${t}</button>`).join('')}
    <button type="button" data-redactar="espanol">Traducir lo del cliente</button>
    <button type="button" data-deshacer${antesDeRedactar ? '' : ' hidden'}>Volver a como lo escribí</button>
  </div></details>`;

/** El precio como se muestra: si es solo un número, con su signo; si no, como lo escribieron («desde 20»). */
const precioDe = p => { const v = p.precio.trim(), n = Rp.precioFijo(v); return n === null ? v : dinero(n); };

/** El «+» junto al cuadro: todo lo que se puede meter en el mensaje. De archivos solo sale lo que ese canal deja mandar. */
function menuAnadir(canal, envia) {
  const archivos = envia && canal.id !== 'correo' && db.hayEquipo();
  const op = (datos, icono, nombre) => `<button type="button" class="anadir__op" ${datos}>${icono}<span>${nombre}</span></button>`;
  const volver = titulo => `<button type="button" class="anadir__volver" data-anadir-ver="menu" aria-label="Volver">${VOLVER}<span>${titulo}</span></button>`;
  const dos = (datos, titulo, texto) => `<button type="button" class="anadir__dos" ${datos}><b>${esc(titulo)}</b><small>${esc(texto)}</small></button>`;
  const productos = productosDelNegocio(), dueno = db.soyDueno();
  return `<details class="anadir" id="bj-anadir" data-flota><summary class="chat2__herr" title="Adjuntar, productos y respuestas rápidas" aria-label="Adjuntar, productos y respuestas rápidas">${MAS}</summary>
              <div class="anadir__caja">
                <div class="anadir__vista" data-vista="menu">
                  ${archivos ? `${canal.id === 'instagram' ? '' : op('data-adj="documento"', ICO_ANADIR.documento, 'Documento')}
                  ${op('data-adj="foto"', ICO_ANADIR.foto, 'Fotos y videos')}
                  ${op('data-adj="camara"', ICO_ANADIR.camara, 'Cámara')}
                  ${op('data-adj="audio"', ICO_ANADIR.audio, 'Audio')}<hr>` : ''}
                  ${op('data-anadir-ver="productos"', ICO_ANADIR.producto, 'Producto')}
                  ${op('data-anadir-ver="rapidas"', ICO_ANADIR.rapida, 'Respuestas rápidas')}
                </div>
                <div class="anadir__vista" data-vista="productos" hidden>${volver('Productos')}
                  ${productos.length > 6 ? '<input type="search" class="anadir__buscar" placeholder="Buscar producto" aria-label="Buscar producto" autocomplete="off">' : ''}
                  ${productos.map((p, j) => dos(`data-producto="${j}"`, p.nombre, precioDe(p) || 'Sin precio')).join('')}
                  ${productos.length ? '' : `<p class="anadir__vacio">Todavía no tienes productos en tu lista.${dueno ? '' : ' Pídele al dueño del negocio que los agregue.'}</p>`}
                  ${dueno ? '<button type="button" class="anadir__editar" data-anadir-productos>+ Tus productos</button>' : ''}</div>
                <div class="anadir__vista" data-vista="rapidas" hidden>${volver('Respuestas rápidas')}
                  ${rapidas().map(([titulo, texto], j) => dos(`data-rapida="${j}"`, titulo, texto)).join('')}
                  ${db.hayExtras() ? '<button type="button" class="anadir__editar" data-mis-respuestas>+ Mis respuestas</button>' : ''}</div>
              </div></details>${archivos ? '<input type="file" id="archivo" hidden>' : ''}`;
}

/** Los botones del «+»: abrir cada lista, elegir archivo y dejar el producto escrito en el cuadro. */
function conectarAnadir(escribir, campoTexto, crecer) {
  const menu = $('#bj-anadir', escribir);
  if (!menu) return;
  const ver = cual => $$('[data-vista]', menu).forEach(v => { v.hidden = v.dataset.vista !== cual; });
  menu.addEventListener('toggle', () => { if (!menu.open) ver('menu'); });
  $$('[data-anadir-ver]', menu).forEach(b => b.addEventListener('click', e => {
    ver(b.dataset.anadirVer);
    if (!e.detail) $(`[data-vista="${b.dataset.anadirVer}"] button`, menu)?.focus();   // con teclado, el foco pasa a la lista
  }));
  $$('[data-adj]', menu).forEach(b => b.addEventListener('click', () => {
    const campo = $('#archivo'), como = b.dataset.adj;
    const de = (...clases) => db.TIPOS_ARCHIVO.filter(t => clases.includes(db.claseDeArchivo(t))).join(',');
    campo.accept = como === 'foto' ? de('image', 'video') : como === 'camara' ? de('image') : de(como === 'audio' ? 'audio' : 'document');
    if (como === 'camara') campo.setAttribute('capture', 'environment'); else campo.removeAttribute('capture');
    menu.open = false;
    campo.click();
  }));
  // el producto queda escrito, no se envía solo: se revisa y se manda
  $$('[data-producto]', menu).forEach(b => b.addEventListener('click', () => {
    const p = productosDelNegocio()[+b.dataset.producto];
    if (!p) return;
    const precio = precioDe(p);
    const linea = [precio ? `${p.nombre}: ${precio}` : p.nombre, p.detalle?.trim()].filter(Boolean).join('\n');
    const antes = campoTexto.value.trimEnd();
    campoTexto.value = (antes ? `${antes}\n${linea}` : linea).slice(0, 4096);
    menu.open = false; crecer(); campoTexto.focus();
  }));
  const buscar = $('.anadir__buscar', menu);
  buscar?.addEventListener('input', () => {
    const q = Rp.claveProducto(buscar.value);
    $$('[data-producto]', menu).forEach(b => { b.hidden = !Rp.claveProducto($('b', b).textContent).includes(q); });
  });
  // Enter en el buscador elige el primero; sin esto mandaría el mensaje
  buscar?.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); $('[data-producto]:not([hidden])', menu)?.click(); });
  $('[data-anadir-productos]', menu)?.addEventListener('click', () => { menu.open = false; dialogoProductos(); });
}

/** Lo que no está en las pestañas: canal, estado, de quién, etiqueta y los pendientes. */
function filtrosMas(convs, equipo) {
  const etiquetas = db.etiquetasUsadas();
  if (!etiquetas.includes(filtroEtiqueta)) filtroEtiqueta = '';
  if (!equipo) filtroDe = 'todos';
  const op = (v, t, sel) => `<option value="${v}"${sel === v ? ' selected' : ''}>${t}</option>`;
  const n = e => convs.filter(c => pasaEstado(estadoDe(c), e)).length;
  const caja = (rotulo, select) => `<label class="bj__campo"><span>${rotulo}</span>${select}</label>`;
  const solo = (equipo ? [['responder', 'Pendientes', convs.filter(c => porResponder(c) || pideAtencion(c)).length]] : []).concat([['persona', 'Atiendes tú', convs.filter(atiendeUno).length]]);
  return `<details class="bj__mas" id="bj-filtros" data-flota><summary title="Más filtros">${EMBUDO}<span>Filtros</span><b class="bj__n" hidden></b></summary>
      <div class="bj__menu">
        ${filtrosCanal(convs)}
        ${db.hayEquipo() ? caja('Estado', `<select id="filtro-estado" aria-label="Estado de los chats">${op('vivos', `Sin resolver (${n('vivos')})`, filtroEstado)}${op('pendiente', `En espera (${n('pendiente')})`, filtroEstado)}${op('resuelta', `Resueltas (${n('resuelta')})`, filtroEstado)}${op('todas', 'Todas', filtroEstado)}</select>`) : ''}
        ${equipo ? caja('De quién', `<select id="filtro-de" aria-label="De quién son los chats">${op('todos', 'De todos', filtroDe)}${op('nadie', 'Sin asignar', filtroDe)}</select>`) : ''}
        ${etiquetas.length ? caja('Etiqueta', `<select id="filtro-etiqueta" aria-label="Etiqueta del cliente"><option value="">Todas</option>${etiquetas.map(t => `<option value="${esc(t)}"${filtroEtiqueta === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`) : ''}
        <div class="bj__solo">${solo.map(([v, t, num]) => `<button type="button" data-filtro="${v}" aria-selected="${filtroChat === v}">${t} <span>${num}</span></button>`).join('')}</div>
        <button type="button" class="enlace-btn bj__limpiar" data-limpiar hidden>Quitar filtros</button>
      </div></details>`;
}

/** En la cabecera del chat: en qué va y quién lo atiende. */
function controlesDeChat(c) {
  if (!db.hayEquipo()) return '';
  const e = estadoDe(c);
  return `<span class="chat2__manejo"><select class="chip2 chip2--sel chip2--${e}" id="chat-estado" aria-label="Estado del chat" title="Estado del chat">${Object.entries(ESTADOS_CHAT).map(([v, t]) => `<option value="${v}"${v === e ? ' selected' : ''}>${t}</option>`).join('')}</select>
    ${conEquipo() ? `<select class="chip2 chip2--sel" id="chat-asignado" aria-label="Quién atiende" title="Quién atiende"><option value="">Sin asignar</option>${db.personas().map(p => `<option value="${esc(p.user_id)}"${c.asignado_a === p.user_id ? ' selected' : ''}>${p.soy_yo ? 'Yo' : esc(p.nombre || p.correo)}</option>`).join('')}</select>` : ''}</span>`;
}

/** El canal que se ve en la lista (solo si hay chats de más de un canal). */
function filtrosCanal(convs) {
  const cuenta = {};
  convs.forEach(c => { const k = db.canalDe(c); cuenta[k] = (cuenta[k] || 0) + 1; });
  const ids = Object.keys(db.CANALES).filter(k => cuenta[k]);
  if (ids.length < 2) { filtroCanal = 'todos'; return ''; }
  if (filtroCanal !== 'todos' && !cuenta[filtroCanal]) filtroCanal = 'todos';
  return `<label class="bj__campo lista2__canal-sel"><span>Canal</span><select id="filtro-canal">
      <option value="todos"${filtroCanal === 'todos' ? ' selected' : ''}>Todos los canales</option>
      ${ids.map(k => `<option value="${k}"${filtroCanal === k ? ' selected' : ''}>${esc(db.CANALES[k].nombre)} (${cuenta[k]})</option>`).join('')}
    </select></label>`;
}

/** En computadora, junto al cuadro de escribir: cotizar, cobrar y lo que esté pendiente de mandarle a este cliente. */
function ventasDeChat(x, conv, canal) {
  const { caso } = loDeAhora({ cotizaciones: db.cotizaciones().filter(q => q.contacto_id === x.id), cobros: db.cobros().filter(cb => cb.contacto_id === x.id), pideAtencion: pideAtencion(conv), porResponder: porResponder(conv) });
  const pendiente = () => {
    if (!caso) return '';
    const { tipo, doc } = caso;
    if (tipo === 'cobro') {
      if (doc.estado === 'por_confirmar') return doc.comprobante_ruta ? `<button type="button" class="bj__pend" data-ver-comprobante="${esc(doc.id)}">${I.factura}<span>Revisar pago</span></button>` : '';
      return `<button type="button" class="bj__pend" data-revisar-cob="${esc(doc.id)}" title="Factura ${db.numFactura(doc.numero)} · ${esc(doc.concepto)}">${I[canal.ico]}<span>Enviar<i> cobro</i> ${dinero(Cl.saldo(doc))}</span></button>`;
    }
    if (doc.etapa === 'agendado') return '';
    if (!(doc.monto > 0)) return `<button type="button" class="bj__pend" data-editar-cot="${esc(doc.id)}" title="Cotización #${doc.numero} · ${esc(doc.servicio)}">${I.lapiz}<span>Poner precio</span></button>`;
    return `<button type="button" class="bj__pend" data-revisar-cot="${esc(doc.id)}" title="Cotización #${doc.numero} · ${esc(doc.servicio)}">${I[canal.ico]}<span>${doc.etapa === 'cotizado' ? 'Reenviar' : 'Enviar'}<i> cotización</i> ${dinero(doc.monto)}</span></button>`;
  };
  return `<span class="bj__vender">${pendiente()}
    <button type="button" data-cot-para="${esc(x.id)}" title="Nueva cotización para ${esc(x.nombre)}">${I.factura}<span>Cotizar</span></button>
    <button type="button" data-cobro-para="${esc(x.id)}" title="Nuevo cobro para ${esc(x.nombre)}">${I.pago}<span>Cobrar</span></button></span>`;
}

/** La ficha del chat: quién es, qué toca hacer ahora, y lo demás plegado. */
const PASOS = ['nuevo', 'contactado', 'cotizado', 'agendado', 'ganado'];
function fichaCliente(x, canal = { id: 'whatsapp', ico: 'wa', nombre: 'WhatsApp' }, { conv = null, conBot = false } = {}) {
  const qs = db.cotizaciones().filter(q => q.contacto_id === x.id);
  const cbs = db.cobros().filter(cb => cb.contacto_id === x.id);
  const pagado = Cl.entradas(cbs).reduce((s, e) => s + e.monto, 0);
  const etapa = id => db.ETAPAS.find(e => e.id === id)?.nombre ?? id;
  const { caso, sigue, otros } = loDeAhora({ cotizaciones: qs, cobros: cbs, pideAtencion: !!conv && pideAtencion(conv), porResponder: !!conv && porResponder(conv) });

  const alChat = (tipo, id, texto, suave = false) => `<button type="button" class="btn btn--mini ${suave ? 'btn--suave' : 'btn--tinta'}" data-${tipo === 'cobro' ? 'cob' : 'cot'}-chat="${id}" title="Se le manda al cliente con botones para responder">${I[canal.ico]} ${texto}</button>`;
  const boton = ({ tipo, doc }) => {
    if (tipo === 'cobro') return doc.estado === 'por_confirmar' ? botonesComprobante(doc) : alChat('cobro', doc.id, 'Enviar al chat');
    if (doc.etapa === 'agendado') return `<button type="button" class="btn btn--mini btn--tinta" data-cobro-para="${esc(x.id)}">${I.pago} Crear cobro</button>`;
    if (!(doc.monto > 0)) return `<button type="button" class="btn btn--mini btn--tinta" data-editar-cot="${doc.id}">${I.lapiz} Poner precio</button>`;
    return alChat('cotizacion', doc.id, doc.etapa === 'cotizado' ? 'Volver a enviar' : 'Enviar al chat', doc.etapa === 'cotizado');
  };
  const titulo = ({ tipo, doc }) => tipo === 'cobro' ? `Cobro ${db.numFactura(doc.numero)}` : `Cotización #${doc.numero}`;
  const chip = ({ tipo, doc }) => {
    if (tipo !== 'cobro') return `<span class="pill pill--etapa-${doc.etapa}">${etapa(doc.etapa)}</span>`;
    const e = db.estadoCobro(doc);
    return `<span class="pill${['vencido', 'pronto', 'por_confirmar'].includes(e.id) ? ` pill--${e.id}` : ''}">${e.texto}</span>`;
  };
  // la cotización avanza con un toque en su barra de pasos
  const pasos = q => `<div class="ahora__pasos" role="group" aria-label="Etapa: ${etapa(q.etapa)}">${PASOS.map((p, n) => `<button type="button" data-etapa-ficha="${q.id}" data-etapa="${p}" class="${n <= PASOS.indexOf(q.etapa) ? 'hecho' : ''}" aria-pressed="${p === q.etapa}" title="Pasar a ${etapa(p)}" aria-label="Pasar a ${etapa(p)}"><i></i></button>`).join('')}</div>
    <small class="ahora__paso">${etapa(q.etapa)} · paso ${PASOS.indexOf(q.etapa) + 1} de ${PASOS.length}: toca la barra para cambiarlo</small>
    <button type="button" class="enlace-btn ahora__perdida" data-etapa-ficha="${q.id}" data-etapa="perdido">Marcar como perdida</button>`;

  const ahora = `<section class="ahora ahora--${sigue.tono}">
      <h5>Lo de ahora</h5>
      ${caso ? `<span class="ficha2__fila"><b>${titulo(caso)}</b>${chip(caso)}</span>
        <span class="ficha2__fila"><span>${esc(caso.tipo === 'cobro' ? caso.doc.concepto : caso.doc.servicio)}</span><b class="ahora__monto">${caso.doc.monto > 0 ? dinero(caso.doc.monto) : 'Sin precio'}</b></span>` : ''}
      <p class="ahora__sigue">${esc(sigue.texto)}</p>
      <span class="ficha2__botones">${caso ? boton(caso) : `<button type="button" class="btn btn--mini btn--suave" data-cot-para="${esc(x.id)}">${I.factura} Cotizarle algo</button>`}</span>
      ${caso?.tipo === 'cotizacion' ? pasos(caso.doc) : ''}
    </section>`;

  const item = o => `<li><span class="ficha2__fila"><b>${titulo(o)}</b>${chip(o)}</span>
      <span class="ficha2__fila"><span>${esc(o.tipo === 'cobro' ? o.doc.concepto : o.doc.servicio)}</span><b>${dinero(o.doc.monto)}</b></span>
      <span class="ficha2__botones">${boton(o)}</span></li>`;
  const cerradas = [...qs.filter(q => ['ganado', 'perdido'].includes(q.etapa)).map(doc => ({ tipo: 'cotizacion', doc, cuando: doc.ultimo_contacto || doc.creada })),
    ...cbs.filter(c => c.estado === 'pagado').map(doc => ({ tipo: 'cobro', doc, cuando: doc.pagado_el || doc.vence }))]
    .sort((a, b) => String(b.cuando).localeCompare(String(a.cuando))).slice(0, 5);
  // la última ubicación que mandó el cliente (canales.ts la guarda con su enlace al mapa)
  const mapa = conv?.mensajes.findLast(m => m.dir === 'in' && m.texto?.includes('https://maps.google.com/?q='))?.texto.match(/https:\/\/maps\.google\.com\/\?q=-?[\d.]+,-?[\d.]+/)?.[0];
  const u = conv?.mensajes[conv.mensajes.length - 1]?.fecha || conv?.ultimo_mensaje;
  const desde = x.creado ? new Date(x.creado).toLocaleDateString('es-PA', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const ultimo = u ? (hace(u) === 'ahora' || hace(u) === 'ayer' ? hace(u) : `hace ${hace(u)}`) : '';
  const mes = db.hoyPanama().slice(0, 7);
  const porCobrar = cbs.filter(cb => !['pagado', 'anulado'].includes(cb.estado)).reduce((s, cb) => s + Cl.saldo(cb), 0);
  const delMes = Cl.entradas(cbs).filter(e => String(e.fecha).startsWith(mes)).reduce((s, e) => s + e.monto, 0);
  const cifra = (rotulo, valor) => `<span><b>${valor}</b><small>${rotulo}</small></span>`;
  const fila = (rotulo, valor) => valor ? `<div><dt>${rotulo}</dt><dd>${valor}</dd></div>` : '';
  const sec = (id, titulo, cuerpo, abierta = true, extra = '') => cuerpo
    ? `<details class="fc__sec" id="${id}"${abierta && !plegadas.has(id) ? ' open' : ''}><summary>${titulo}${extra}</summary><div class="fc__cuerpo">${cuerpo}</div></details>` : '';
  const { sugeridas, unir } = mismaPersonaEn(x);

  const contacto = `<dl class="fc__datos">
      ${fila('Teléfono', x.telefono ? `<span class="mono">${esc(telTexto(x.telefono))}</span>` : '')}
      ${fila('Canal', esc(canal.nombre))}
      ${fila('Cliente desde', desde)}
      ${fila('Último mensaje', ultimo)}
      ${fila('Vino por', x.origen && x.origen !== canal.nombre ? esc(x.origen) : '')}
    </dl>
    ${mapa ? `<div class="ficha2__ubicacion"><span>📍 Ubicación que mandó</span><a class="btn btn--mini btn--suave" href="${esc(mapa)}" target="_blank" rel="noopener">Mapa</a><button type="button" class="btn btn--mini btn--suave" data-copiar-mapa="${esc(mapa)}">Copiar</button></div>` : ''}
    ${correoCampo(x)}`;
  const comercial = qs.length || cbs.length ? `<div class="fc__cifras">${cifra(qs.length === 1 ? 'Cotización' : 'Cotizaciones', qs.length)}${cifra('Por cobrar', dinero(porCobrar))}${cifra('Pagado este mes', dinero(delMes))}</div>
    ${pagado > delMes ? `<p class="fc__nota">En total te ha pagado ${dinero(pagado)}.</p>` : ''}
    ${otros.length ? `<details class="ficha2__mas" id="ficha-otros"><summary>Otros pendientes <span>${otros.length}</span></summary><ul class="ficha2__lista">${otros.map(item).join('')}</ul></details>` : ''}
    ${cerradas.length ? `<details class="ficha2__mas" id="ficha-historia"><summary>Historial <span>${cerradas.length}</span></summary><ul class="ficha2__historia">${cerradas.map(o => `<li><span>${titulo(o)} · ${o.tipo === 'cobro' ? 'Pagado' : etapa(o.doc.etapa)}</span><b>${dinero(o.doc.monto)}</b></li>`).join('')}</ul></details>` : ''}` : '';

  return `<aside class="ficha2" id="ficha-cliente" role="dialog" aria-label="Ficha de ${esc(x.nombre)}">
      <button type="button" class="icono-btn ficha2__cerrar" data-cerrar-ficha aria-label="Cerrar la ficha">${I.cerrar}</button>
      <div class="fc__perfil">${avatar(x.nombre, 'av--lg')}<b>${esc(x.nombre)}</b><small class="ficha2__canal">${I[canal.ico]} ${x.telefono ? `<span class="mono">${esc(telTexto(x.telefono))}</span>` : esc(canal.nombre)}</small>
        ${conv && conBot && atiendeUno(conv) ? '<span class="etq etq--persona">Atiendes tú</span>' : ''}</div>
      <div class="seg fc__pest" role="tablist" aria-label="Ficha del cliente">
        ${[['ahora', 'Lo de ahora'], ['ficha', 'Ficha y notas']].map(([id, t]) => `<button type="button" role="tab" id="fc-tab-${id}" data-ficha-tab="${id}" aria-controls="fc-panel-${id}" aria-selected="${fichaPestana === id}">${t}</button>`).join('')}
      </div>
      <div class="fc__panel" role="tabpanel" id="fc-panel-ahora" aria-labelledby="fc-tab-ahora"${fichaPestana === 'ahora' ? '' : ' hidden'}>
      ${sugeridas}
      ${conv && datosDeEnvio(conv, x).chatModo === 'plantilla' ? `<section class="ficha2__sug" data-sugeridos="${esc(conv.id)}" data-contacto="${esc(x.id)}">
        <h5>Mensajes sugeridos</h5><p>Pasaron más de 24 h: escríbele con uno aprobado.</p><div aria-live="polite"></div></section>` : ''}
      <div class="fc__acciones">
        <button type="button" data-cot-para="${esc(x.id)}">${I.factura}<span>Cotizar</span></button>
        <button type="button" data-cobro-para="${esc(x.id)}">${I.pago}<span>Cobrar</span></button>
      </div>
      <div class="fc__menores">
        ${conv && db.textoPagos() ? `<button type="button" data-insertar-pagos title="Escribir formas de pago">${I.rayo}<span>Formas de pago</span></button>` : ''}
        ${conv && conBot ? `<button type="button" data-pausar-bot="${conv.id}" data-pausado="${atiendeUno(conv) ? 1 : 0}" title="${atiendeUno(conv) ? 'Devolver el chat al bot' : 'Atender yo este chat'}">${atiendeUno(conv) ? I.bot : I.usuario}<span>${atiendeUno(conv) ? 'Devolver al bot' : 'Atender yo'}</span></button>` : ''}
      </div>
      ${x.baja ? `<p class="ficha2__nota">No quiere mensajes automáticos. <button type="button" class="enlace-btn" data-quitar-baja="${esc(x.id)}">Quitar</button></p>` : ''}
      ${ahora}
      ${sec('fc-comercial', 'Actividad comercial', comercial)}
      </div>
      <div class="fc__panel" role="tabpanel" id="fc-panel-ficha" aria-labelledby="fc-tab-ficha"${fichaPestana === 'ficha' ? '' : ' hidden'}>
      ${sec('fc-datos', 'Información del cliente', contacto)}
      ${sec('fc-etiquetas', 'Etiquetas', etiquetasCampo(x))}
      ${sec('fc-notas', '<label for="ficha-nota">Notas internas</label>', `<textarea id="ficha-nota" class="ficha2__notas" data-contacto="${esc(x.id)}" rows="3" maxlength="2000" placeholder="Algo que tu equipo deba recordar de este cliente">${esc(x.nota || '')}</textarea>`, true, ' <em class="ficha2__guardado" id="nota-estado" role="status"></em>')}
      ${sec('fc-mas', 'Opciones avanzadas', unir, false)}
      </div>
    </aside>`;
}

/** La ficha que se abre al tocar un cliente en Clientes: sus chats, cotizaciones y cobros en un solo lugar. */
function ventanaCliente(id, { cotizar, cobrar, editar }) {
  const x = db.contacto(id);
  if (!x?.id) return;
  const qs = db.cotizaciones().filter(q => q.contacto_id === id).sort((a, b) => b.creada.localeCompare(a.creada));
  const cbs = db.cobros().filter(cb => cb.contacto_id === id && cb.estado !== 'anulado').sort((a, b) => b.numero - a.numero);
  const chats = db.conversaciones().filter(c => c.contacto_id === id && c.mensajes.length)
    .sort((a, b) => String(ultimoDe(b).fecha).localeCompare(String(ultimoDe(a).fecha)));
  const etapa = e => db.ETAPAS.find(y => y.id === e)?.nombre ?? e;
  const porCobrar = cbs.reduce((t, cb) => t + Cl.saldo(cb), 0), pagado = Cl.entradas(cbs).reduce((t, e) => t + e.monto, 0);
  const datos = [x.telefono ? telTexto(x.telefono) : '', x.correo || '', x.origen ? `Vino por ${x.origen}` : '', x.creado ? `Desde ${fechaCorta(x.creado)}` : ''].filter(Boolean);
  const cifra = (rotulo, valor) => `<span><b>${valor}</b><small>${rotulo}</small></span>`;
  const bloque = (titulo, filas, vacio) => `<section class="vc__bloque"><h4>${titulo}</h4>${filas.length ? `<ul>${filas.join('')}</ul>` : `<p class="tenue">${vacio}</p>`}</section>`;
  const fila = (titulo, sub, derecha) => `<li><span><b>${titulo}</b><small>${sub}</small></span>${derecha}</li>`;
  const pillCobro = cb => { const e = db.estadoCobro(cb); return `<span class="pill${['vencido', 'pronto', 'por_confirmar'].includes(e.id) ? ` pill--${e.id}` : ''}">${e.texto}</span>`; };

  const d = document.createElement('dialog');
  d.className = 'dialogo dialogo--cliente';
  d.setAttribute('aria-labelledby', 'vc-nombre');
  d.innerHTML = `<div class="vc">
    <header>${avatar(x.nombre, 'av--lg')}<div><h3 id="vc-nombre">${esc(x.nombre)}</h3><p>${datos.map(esc).join(' · ')}</p></div>
      <button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    ${x.nota ? `<p class="vc__nota">${esc(x.nota)}</p>` : ''}
    <div class="vc__acciones">
      ${chats[0] ? `<a class="btn btn--tinta btn--mini" href="#/conversaciones/${encodeURIComponent(chats[0].id)}" data-ir>${I.chat} Abrir chat</a>` : ''}
      <button type="button" class="btn btn--suave btn--mini" data-vc="cotizar">${I.factura} Cotizar</button>
      <button type="button" class="btn btn--suave btn--mini" data-vc="cobrar">${I.pago} Cobrar</button>
      <button type="button" class="btn btn--suave btn--mini" data-vc="editar">${I.lapiz} Editar</button>
    </div>
    <div class="vc__cifras">${cifra(qs.length === 1 ? 'Cotización' : 'Cotizaciones', qs.length)}${cifra('Por cobrar', dinero(porCobrar))}${cifra('Te ha pagado', dinero(pagado))}</div>
    ${bloque('Chats', chats.map(c => { const u = ultimoDe(c), k = canalInfo(c);
      return fila(esc(k.nombre), `${u.dir === 'out' ? 'Tú: ' : ''}${esc(String(u.texto || '').split('\n')[0].slice(0, 80))}`,
        `<a class="btn btn--suave btn--mini" href="#/conversaciones/${encodeURIComponent(c.id)}" data-ir>${cuandoCorto(u.fecha)}</a>`); }), 'Todavía no hay chats con este cliente.')}
    ${bloque('Cotizaciones', qs.map(q => fila(`#${q.numero} · ${esc(q.servicio)}`, q.monto > 0 ? dinero(q.monto) : 'Sin precio', `<span class="pill pill--etapa-${q.etapa}">${etapa(q.etapa)}</span>`)), 'Sin cotizaciones.')}
    ${bloque('Cobros', cbs.map(cb => fila(`${db.numFactura(cb.numero)} · ${esc(cb.concepto)}`, Cl.abonado(cb) && cb.estado !== 'pagado' ? `${dinero(Cl.saldo(cb))} de ${dinero(cb.monto)}` : dinero(cb.monto), pillCobro(cb))), 'Sin cobros.')}
  </div>`;
  document.body.append(d);
  d.showModal();
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  $('[data-cerrar]', d).addEventListener('click', () => d.close());
  $$('[data-ir]', d).forEach(a => a.addEventListener('click', () => d.close()));
  const acciones = { cotizar, cobrar, editar };
  $$('[data-vc]', d).forEach(b => b.addEventListener('click', () => { d.close(); acciones[b.dataset.vc](id); }));
}

let periodoReporte = 'mes';
// Reportes = tablero personalizable: cada persona elige qué tarjetas ver y en qué orden (se guarda en su navegador,
// por negocio y por usuario). Todas salen de lo que el negocio registra: nada inventado. La de «Consejos» dice qué hacer.
// Reportes responde tres preguntas; cada una es una vista con sus bloques, que se pueden mover, quitar y agregar.
const VISTAS_REP = [['ventas', 'Ventas'], ['caja', 'Cobros y caja'], ['productos', 'Productos'], ['escapo', 'Por recuperar'], ['atencion', 'Atención']];
const TARJETAS = {
  camino: { vista: 'ventas', ancho: 'todo', nombre: 'Del chat a la venta', desc: 'De quienes te escriben, cuántos compran' },
  cobrado_mes: { vista: 'ventas', ancho: 'todo', nombre: 'Cobrado por mes', desc: 'Gráfica de los últimos meses' },
  mas_vendido: { vista: 'ventas', ancho: 'tercio', nombre: 'Lo que más vendes', desc: 'Los servicios o productos que más dejan' },
  mejores: { vista: 'ventas', ancho: 'tercio', nombre: 'Mejores clientes', desc: 'Los que más te pagaron' },
  cuando: { vista: 'ventas', ancho: 'tercio', nombre: 'Cuándo te escriben', desc: 'Día y hora con más mensajes' },
  repiten: { vista: 'ventas', ancho: 'todo', nombre: 'Clientes que repiten', desc: 'Cuántas ventas son de quien ya compró' },
  etapas: { vista: 'ventas', ancho: 'mitad', oculta: true, nombre: 'Cotizaciones por etapa', desc: 'Cuántas hay en cada etapa' },
  origenes: { vista: 'ventas', ancho: 'mitad', oculta: true, nombre: '¿De dónde vienen tus clientes?', desc: 'Por el origen de cada cliente' },
  cobrado: { vista: 'ventas', ancho: 'cifra', oculta: true, nombre: 'Cobrado', desc: 'Lo que entró en el periodo', calc: 'Suma de los pagos confirmados con fecha dentro del periodo.' },
  tasa: { vista: 'ventas', ancho: 'cifra', oculta: true, nombre: 'Tasa de cierre', desc: 'Ganadas entre las cerradas', calc: 'Ganadas entre ganadas y perdidas del periodo. Las que siguen abiertas no cuentan.' },
  ticket: { vista: 'ventas', ancho: 'cifra', oculta: true, nombre: 'Ticket promedio', desc: 'Por venta ganada', calc: 'Promedio de las ventas ganadas que tienen monto.' },
  ganado: { vista: 'ventas', ancho: 'cifra', oculta: true, nombre: 'Ventas ganadas', desc: 'Cotizaciones que se cerraron', calc: 'Monto de las cotizaciones marcadas «Ganado» en el periodo.' },
  clientes: { vista: 'ventas', ancho: 'cifra', oculta: true, nombre: 'Clientes nuevos', desc: 'Llegaron en el periodo', calc: 'Clientes registrados en el periodo.' },
  cartera: { vista: 'caja', ancho: 'mitad', nombre: 'Salud de tu cartera', desc: 'Cobrado, por vencer y vencido' },
  formas: { vista: 'caja', ancho: 'mitad', nombre: 'Por dónde te pagan', desc: 'Yappy, transferencia, efectivo o tarjeta' },
  velocidad: { vista: 'caja', ancho: 'todo', nombre: 'Velocidad de cobro', desc: 'Cuánto tardan y cuánto recuperas al recordar' },
  prod_lista: { vista: 'productos', ancho: 'mitad', nombre: 'Ventas por producto', desc: 'Unidades y dinero de cada uno' },
  prod_detalle: { vista: 'productos', ancho: 'tercio', nombre: 'Un producto a fondo', desc: 'Sus últimos meses y quién lo compra' },
  escapo_res: { vista: 'escapo', ancho: 'todo', nombre: 'En resumen', desc: 'Cuánto dinero está en riesgo' },
  enfrian: { vista: 'escapo', ancho: 'mitad', nombre: 'Ventas que se enfrían', desc: 'Sin respuesta o perdidas' },
  deben: { vista: 'escapo', ancho: 'tercio', nombre: 'Quién te debe', desc: 'Y desde cuándo' },
  no_vuelven: { vista: 'escapo', ancho: 'tercio', nombre: 'No han vuelto', desc: 'Compraron y desaparecieron' },
  atencion_res: { vista: 'atencion', ancho: 'todo', nombre: 'En resumen', desc: 'Rapidez, bot y horario' },
  quien: { vista: 'atencion', ancho: 'tercio', nombre: 'Quién contestó', desc: 'El bot o una persona' },
  canales: { vista: 'atencion', ancho: 'mitad', nombre: 'Tus canales', desc: 'Chats y ventas por canal' },
  respuesta: { vista: 'atencion', ancho: 'cifra', oculta: true, nombre: 'Primera respuesta', desc: 'Cuánto tarda en salir', calc: 'Mediana: la mitad de los chats se contestan antes. Cuenta las respuestas del bot y del equipo.' },
  horas: { vista: 'atencion', ancho: 'mitad', oculta: true, nombre: '¿A qué hora te escriben?', desc: 'Las horas con más mensajes' },
};
let editandoTablero = false, vistaReporte = 'ventas';
const idsDe = vista => Object.keys(TARJETAS).filter(id => TARJETAS[id].vista === vista);
const deFabrica = vista => ({ orden: idsDe(vista), ocultas: idsDe(vista).filter(id => TARJETAS[id].oculta) });
const claveVistas = () => `${db.claveTablero()}:preguntas`;
function leerGuardado() { try { return JSON.parse(localStorage.getItem(claveVistas()) || 'null') ?? {}; } catch { return {}; } }
function leerTablero(vista = vistaReporte) {
  const t = leerGuardado()[vista];
  if (!t || !Array.isArray(t.orden)) return deFabrica(vista);
  // bloques nuevos (que no existían cuando se guardó) entran al final, como vienen de fábrica
  const suyos = idsDe(vista), orden = t.orden.filter(id => suyos.includes(id)), nuevos = suyos.filter(id => !orden.includes(id));
  return { orden: [...orden, ...nuevos], ocultas: [...(t.ocultas || []).filter(id => suyos.includes(id)), ...nuevos.filter(id => TARJETAS[id].oculta)] };
}
function guardarTablero(t, vista = vistaReporte) {
  try { localStorage.setItem(claveVistas(), JSON.stringify({ ...leerGuardado(), [vista]: t })); } catch { /* sin almacenamiento: dura hasta recargar */ }
}

// con menos datos que esto no se saca un porcentaje ni una hora pico: diría más de lo que se sabe
const MIN_CERRADAS = 5, MIN_MENSAJES = 30;
/** Una tarjeta sin datos todavía ocupa una línea, no media pantalla. */
const vacioLinea = (icono, texto) => `<p class="rep-vacio">${icono}<span>${texto}</span></p>`;

const datosReporte = () => ({ cobros: db.cobros(), cotizaciones: db.cotizaciones(), contactos: db.contactos(), conversaciones: db.conversaciones() });
/** «$380 más que en noviembre»: solo si antes hubo algo con qué comparar. */
function contraAntes(ahora, antes, contra, formato) {
  if (!antes) return '';
  const d = ahora - antes;
  if (!d) return `<em class="rcam__cmp">igual ${contra}</em>`;
  return `<em class="rcam__cmp rcam__cmp--${d > 0 ? 'sube' : 'baja'}">${formato(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} ${contra}</em>`;
}
const cifraRep = (valor, texto, extra = '') => `<div class="rcam__paso"><b>${valor}</b><span>${texto}</span>${extra}</div>`;
/** Un botón para escribirle: a su chat si lo tiene; si no, a sus datos. */
function escribirle(cid) {
  const chat = db.conversaciones().find(c => c.contacto_id === cid);
  return chat ? `<a class="btn btn--mini btn--suave" href="#/conversaciones/${encodeURIComponent(chat.id)}">${I.chat} Escribirle</a>`
    : `<a class="btn btn--mini btn--suave" href="#/clientes/${encodeURIComponent(db.contacto(cid).nombre)}">Ver</a>`;
}
const unidades = n => n.toLocaleString('es-PA', { maximumFractionDigits: 2 });
let productoElegido = '';
/** Las ventas por producto con los nombres escritos como en la lista del negocio. */
function ventasPorProducto(D, desde, hasta) {
  const P = Rp.porProducto(D, desde, hasta), nombres = new Map(productosDelNegocio().map(p => [Rp.claveProducto(p.nombre), p.nombre]));
  return { ...P, productos: P.productos.map(x => ({ ...x, nombre: nombres.get(x.clave) ?? x.nombre })) };
}
/** El producto que se muestra a fondo: el que se tocó; si no, el que más dejó. */
function productoAbierto(D, P) {
  const x = P.productos.find(p => p.clave === productoElegido) ?? P.productos[0];
  return x ?? null;
}
const EN_PERIODO = { mes: 'este mes', '3m': 'en los últimos 3 meses', anio: 'este año', todo: 'en total' };
function bloqueNuevo(id, R, T) {
  const nombreP = EN_PERIODO[periodoReporte];
  const D = datosReporte(), r = Rp.rangos(periodoReporte), ahora = new Date();
  const de = x => esc(db.contacto(x).nombre);
  switch (id) {
    case 'camino': {
      const c = Rp.camino(D, r.desde), antes = r.antes ? Rp.camino(D, ...r.antes) : null;
      const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
      const alto = n => (c.escribieron ? Math.max(n / c.escribieron, .16) : .16).toFixed(2);
      const etapas = [
        [c.escribieron, c.escribieron === 1 ? 'persona te escribió' : 'personas te escribieron', antes ? contraAntes(c.escribieron, antes.escribieron, r.contra, n => n) : ''],
        [c.cotizados, 'recibieron cotización', ''],
        [c.compraron, 'te compraron', ''],
      ];
      return `<h4>Del chat a la venta <small>${nombreP}</small></h4><ol class="embudo">
        ${etapas.map(([n, texto, extra], k) => `<li class="embudo__paso embudo__paso--${k + 1}" style="--a:${alto(n)};--b:${alto(k < 2 ? etapas[k + 1][0] : n)}">
          <span class="embudo__num"><b>${n}</b> ${texto}</span><i aria-hidden="true"></i>
          <span class="embudo__pie">${k ? `<em class="embudo__tasa">${pct(n, etapas[k - 1][0])}%</em> ${k === 1 ? 'de quienes escribieron' : 'de los cotizados'}` : extra || '&nbsp;'}</span></li>`).join('')}
        <li class="embudo__fin"><b>${dinero(c.cobrado)}</b><span>cobrado ${nombreP}</span>${antes ? contraAntes(c.cobrado, antes.cobrado, r.contra, dinero) : ''}</li></ol>`;
    }
    case 'mas_vendido': {
      const l = Rp.masVendido(D, r.desde), tope = Math.max(...l.map(x => x.total), 1);
      return `<h4>Lo que más vendes <small>${nombreP}</small></h4>${l.length ? `<ul class="rbar">${l.map(x => `<li${x.otros ? ' class="rbar--otros"' : ''}><span title="${esc(x.nombre)}">${esc(x.nombre)}</span><b>${dinero(x.total)}</b><i style="--v:${(x.total / tope).toFixed(2)}"></i></li>`).join('')}</ul>`
        : vacioLinea(I.factura, `Sin ventas ${nombreP}. Cuando cierres una, aquí verás qué es lo que más deja.`)}`;
    }
    case 'cuando': {
      const c = Rp.cuando(D, r.desde);
      if (!c.total) return `<h4>Cuándo te escriben <small>${nombreP}</small></h4>${vacioLinea(I.reloj, `Sin mensajes ${nombreP}.`)}`;
      const dias = { Lun: 'lunes', Mar: 'martes', 'Mié': 'miércoles', Jue: 'jueves', Vie: 'viernes', 'Sáb': 'sábado', Dom: 'domingo' };
      const nota = c.total < MIN_MENSAJES ? `Van ${plural(c.total, 'mensaje', 'mensajes')}: todavía son pocos para saber tu momento fuerte.`
        : `Tu momento fuerte: ${dias[Rp.DIAS_SEMANA[c.pico[0]]]} ${Rp.FRANJAS[c.pico[1]][3]}.`;
      return `<h4>Cuándo te escriben <small>${nombreP}</small></h4>
        <div class="rmapa" role="img" aria-label="Mensajes de clientes por día y hora. ${nota}"><span></span>${Rp.FRANJAS.map(f => `<em title="${f[3]}">${f[2]}</em>`).join('')}
        ${c.rejilla.map((fila, d) => `<em>${Rp.DIAS_SEMANA[d]}</em>${fila.map(n => `<i style="--n:${(n / c.max).toFixed(2)}"${n ? ` class="hay" title="${plural(n, 'mensaje', 'mensajes')}"` : ''}></i>`).join('')}`).join('')}</div>
        <p class="nota">${nota}</p>`;
    }
    case 'repiten': {
      const x = Rp.repiten(D, r.desde);
      const texto = !x.ventas ? `Sin ventas ${nombreP}: aquí verás cuántas son de clientes que vuelven.`
        : x.ventas < MIN_CERRADAS ? `${x.repetidas} de ${plural(x.ventas, 'venta', 'ventas')} ${nombreP} ${x.repetidas === 1 ? 'fue' : 'fueron'} de clientes que ya te habían comprado.`
          : `${Math.round(x.repetidas / x.ventas * 10)} de cada 10 ventas fueron de clientes que ya te habían comprado.`;
      return `<h4 class="solo-lector">Clientes que repiten</h4><p class="rfrase">${I.estrella}<span>${texto}</span></p>`;
    }
    case 'prod_lista': {
      const P = ventasPorProducto(D, r.desde), tope = Math.max(...P.productos.map(x => x.total), 1);
      const elegido = productoAbierto(D, P);
      const antes = new Map((r.antes ? Rp.porProducto(D, ...r.antes).productos : []).map(x => [x.clave, x.unidades]));
      const cambio = x => { const d = x.unidades - (antes.get(x.clave) ?? 0); return !antes.has(x.clave) || !d ? '' : `<em class="rprod__cmp rprod__cmp--${d > 0 ? 'sube' : 'baja'}" title="${unidades(Math.abs(d))} ${d > 0 ? 'más' : 'menos'} ${r.contra}">${d > 0 ? '▲' : '▼'} ${unidades(Math.abs(d))}</em>`; };
      const vendidos = new Set(P.productos.map(x => x.clave)), sinSalir = productosDelNegocio().filter(p => !vendidos.has(Rp.claveProducto(p.nombre))).map(p => p.nombre);
      return `<h4>Ventas por producto <small>${nombreP}</small></h4>
        ${P.productos.length ? `<ul class="rprod">
          <li class="rprod__cab" aria-hidden="true"><span>Producto</span><span>Unidades</span><span>Vendido</span></li>
          ${P.productos.map(x => `<li><button type="button" data-prod="${esc(x.clave)}" aria-pressed="${x.clave === elegido?.clave}">
            <span class="rprod__nom" title="${esc(x.nombre)}">${esc(x.nombre)}</span><span class="rprod__und">${unidades(x.unidades)}${cambio(x)}</span><b>${dinero(x.total)}</b>
            <i style="--v:${(x.total / tope).toFixed(2)}"></i></button></li>`).join('')}</ul>`
          : vacioLinea(I.factura, `Sin ventas con producto ${nombreP}. Al cotizar o cobrar, escoge el producto y aquí verás cuánto vendes de cada uno.`)}
        ${sinSalir.length && P.productos.length ? `<p class="nota">Sin ventas ${nombreP}: ${esc(sinSalir.slice(0, 6).join(', '))}${sinSalir.length > 6 ? ` y ${sinSalir.length - 6} más` : ''}.</p>` : ''}
        ${P.sinDetalle.n ? `<p class="nota">Además, ${dinero(P.sinDetalle.monto)} en ${plural(P.sinDetalle.n, 'venta', 'ventas')} sin producto anotado.</p>` : ''}
        <div class="rprod__pie">${db.soyDueno() ? `<button type="button" class="btn btn--mini btn--suave" data-prod-editar>${I.lapiz} Tus productos</button>` : ''}<small>Cuenta lo ganado o pagado que registraste en Enlaza.</small></div>`;
    }
    case 'prod_detalle': {
      const x = productoAbierto(D, ventasPorProducto(D, r.desde));
      if (!x) return `<h4>Un producto a fondo</h4>${vacioLinea(I.grafica, 'Cuando haya ventas, aquí verás cómo le va a cada producto y quién lo compra.')}`;
      const H = Rp.historiaProducto(D, x.clave), tope = Math.max(...H.meses.map(m => m.unidades), 1);
      return `<h4>${esc(x.nombre)} <small>${nombreP}</small></h4>
        <div class="rcam rcam--dos">${cifraRep(unidades(x.unidades), x.unidades === 1 ? 'unidad vendida' : 'unidades vendidas')}${cifraRep(dinero(x.total), `en ${plural(x.ventas, 'venta', 'ventas')}`)}</div>
        <div class="rmeses" role="img" aria-label="Unidades por mes: ${H.meses.map(m => `${m.etiqueta} ${unidades(m.unidades)}`).join(', ')}">${H.meses.map((m, k) => `<span class="${k === H.meses.length - 1 ? 'hoy' : ''}" title="${dinero(m.total)}"><b>${m.unidades ? unidades(m.unidades) : ''}</b><i style="--h:${(m.unidades / tope).toFixed(2)}"></i><small>${m.etiqueta}</small></span>`).join('')}</div>
        <ul class="rlista rlista--corta">${H.compras.slice(0, 4).map(c => `<li><span><b>${de(c.contacto_id)}</b><small>${new Date(c.fecha).toLocaleDateString('es-PA', { day: 'numeric', month: 'short' })} · ${unidades(c.unidades)} ${c.unidades === 1 ? 'unidad' : 'unidades'}</small></span><b class="rlista__monto">${dinero(c.total)}</b></li>`).join('')}</ul>`;
    }
    case 'cartera': {
      const C = Rp.cartera(D, r.desde, ahora);
      const partes = [['cobrado', `Cobrado ${nombreP}`, C.cobrado], ['vencer', 'Por vencer', C.porVencer], ['vencido', 'Vencido', C.vencido], ['confirmar', 'Por confirmar', C.confirmar]].filter(p => p[0] !== 'confirmar' || p[2] > 0);
      const total = partes.reduce((t, p) => t + p[2], 0);
      let va = 0;
      const arcos = partes.filter(p => p[2] > 0).map(([id, , v]) => { const parte = v / total * 100, antes = va; va += parte; return `<circle class="dona--${id}" cx="21" cy="21" r="15.9155" stroke-dasharray="${Math.max(parte - .8, .4).toFixed(2)} ${(100 - Math.max(parte - .8, .4)).toFixed(2)}" stroke-dashoffset="${(25 - antes).toFixed(2)}"/>`; }).join('');
      return `<h4>Salud de tu cartera</h4>${total ? `<div class="dona"><div class="dona__graf"><svg viewBox="0 0 42 42" role="img" aria-label="${partes.map(p => `${p[1]} ${dinero(p[2])}`).join(', ')}">${arcos}</svg>
          <span><b>${Math.round(C.cobrado / total * 100)}%</b><small>cobrado</small></span></div>
        <ul class="dona__ley">${partes.map(([id, n, v]) => `<li class="dona--${id}"><span>${n}</span><b>${dinero(v)}</b></li>`).join('')}</ul></div>
        <a class="ver" href="#/cobros">Ir a Cobros ${I.flecha}</a>` : vacioLinea(I.pago, 'Todavía no hay cobros. Crea el primero y aquí verás cómo va tu dinero.')}`;
    }
    case 'formas': {
      const M = Rp.porMetodo(D, r.desde), tope = Math.max(...M.filas.map(f => f.monto), 1);
      return `<h4>Por dónde te pagan <small>${nombreP}</small></h4>${M.filas.length ? `<ul class="rbar">${M.filas.map(f => `<li${f.id ? '' : ' class="rbar--otros"'}><span>${f.nombre} <small>${plural(f.pagos, 'pago', 'pagos')}</small></span><b>${dinero(f.monto)}</b><i style="--v:${(f.monto / tope).toFixed(2)}"></i></li>`).join('')}</ul>
          <p class="nota">Entraron ${dinero(M.total)}. La forma de pago se anota al «Registrar pago».</p>` : vacioLinea(I.pago, `Sin pagos ${nombreP}.`)}`;
    }
    case 'velocidad': {
      const V2 = Rp.velocidad(D, r.desde);
      return `<h4>Velocidad de cobro <small>${nombreP}</small></h4><div class="rcam rcam--dos">
        ${cifraRep(Cl.textoDias(V2.dias), V2.pagados ? `en promedio desde que cobras hasta que te pagan (${plural(V2.pagados, 'cobro', 'cobros')})` : 'todavía sin cobros pagados')}
        ${cifraRep(V2.pct == null ? '—' : `${V2.pct}%`, V2.recordados ? `de lo que recordaste ya te lo pagaron: ${V2.recuperados} de ${V2.recordados}${V2.recuperados ? ` · ${dinero(V2.monto)}` : ''}` : 'sin recordatorios enviados todavía')}</div>`;
    }
    case 'escapo_res': {
      const E = Rp.escapo(D, r.desde, ahora);
      return `<h4 class="solo-lector">En resumen</h4><div class="rcam">
        ${cifraRep(dinero(E.calladas.monto), `${plural(E.calladas.n, 'cotización', 'cotizaciones')} sin respuesta`)}
        ${cifraRep(dinero(E.perdidas.monto), `${plural(E.perdidas.n, 'venta perdida', 'ventas perdidas')} ${nombreP}`)}
        ${cifraRep(dinero(E.vencido.monto), `${plural(E.vencido.n, 'cobro vencido', 'cobros vencidos')} hoy`)}
        ${cifraRep(E.noVuelven.length, E.noVuelven.length === 1 ? 'cliente no ha vuelto' : 'clientes no han vuelto')}</div>`;
    }
    case 'enfrian': {
      const l = Rp.escapo(D, r.desde, ahora).enfrian;
      return `<h4>Ventas que se enfrían</h4>${l.length ? `<ul class="rlista">${l.slice(0, 6).map(x => `<li><span><b>${de(x.q.contacto_id)}</b><small>${esc(x.q.servicio)} · ${x.perdida ? '<span class="rojo">perdida</span>' : `<span class="ambar">${plural(x.dias, 'día', 'días')} sin respuesta</span>`}</small></span>
          <b class="rlista__monto">${x.q.monto ? dinero(x.q.monto) : '—'}</b>${escribirle(x.q.contacto_id)}</li>`).join('')}</ul>${l.length > 6 ? `<p class="nota">Y ${l.length - 6} más: salen todas al descargar.</p>` : ''}`
        : vacioLinea(I.check, 'Ninguna cotización esperando ni perdida. ¡Bien!')}`;
    }
    case 'deben': {
      const E = Rp.escapo(D, r.desde, ahora), tope = Math.max(...E.tramos.map(t => t.monto), 1);
      return `<h4>Quién te debe <small>hoy</small></h4>${E.tramos.some(t => t.n) ? `<ul class="rbar">${E.tramos.map(t => `<li${t.vencido ? ' class="rbar--mal"' : ''}><span>${t.nombre}</span><b>${t.monto ? dinero(t.monto) : '—'}</b><i style="--v:${(t.monto / tope).toFixed(2)}"></i></li>`).join('')}</ul>
          ${E.vencidos.length ? `<ul class="rlista rlista--corta">${E.vencidos.slice(0, 3).map(x => `<li><span><b>${de(x.cb.contacto_id)}</b><small><span class="rojo">vencido hace ${plural(x.dias, 'día', 'días')}</span> · ${Cl.textoAviso(x.cb.recordado_el).toLowerCase()}</small></span><b class="rlista__monto">${dinero(Cl.saldo(x.cb))}</b>${botonEnviar(db.contacto(x.cb.contacto_id), 'btn btn--mini btn--suave', 'Recordar', `data-recordar="${x.cb.id}" title="Le manda el cobro con las opciones Formas de pago, Ya pagué y Tengo una duda"`)}</li>`).join('')}</ul>` : ''}
          <a class="ver" href="#/cobros">Ir a Cobros ${I.flecha}</a>` : vacioLinea(I.check, 'Nadie te debe.')}`;
    }
    case 'no_vuelven': {
      const l = Rp.escapo(D, r.desde, ahora).noVuelven;
      return `<h4>No han vuelto <small>más de ${Rp.DIAS_SIN_VOLVER} días</small></h4>${l.length ? `<ul class="rlista">${l.slice(0, 5).map(x => `<li><span><b>${de(x.contacto_id)}</b><small>hace ${x.dias} días${x.total ? ` · te compró ${dinero(x.total)}` : ''}</small></span>${escribirle(x.contacto_id)}</li>`).join('')}</ul>`
        : vacioLinea(I.estrella, 'Nadie se ha perdido: tus clientes siguen cerca.')}`;
    }
    case 'atencion_res': {
      const A = Rp.atencion(D, r.desde), resp = A.delBot + A.dePersonas;
      return `<h4 class="solo-lector">En resumen</h4><div class="rcam">
        ${cifraRep(db.duracionTexto(T.respuesta), 'en la primera respuesta')}
        ${cifraRep(resp ? `${Math.round(A.delBot / resp * 100)}%` : '—', 'de las respuestas las dio el bot')}
        ${cifraRep(A.recibidos ? `${Math.round(A.fuera / A.recibidos * 100)}%` : '—', 'de los mensajes llegó de noche o en domingo')}
        ${cifraRep(T.sinRespuesta, T.sinRespuesta === 1 ? 'chat espera respuesta ahora' : 'chats esperan respuesta ahora')}</div>`;
    }
    case 'quien': {
      const A = Rp.atencion(D, r.desde);
      const filas = [['Solo el bot', A.soloBot], ['Entró una persona', A.conPersona], ['Sin contestar', A.sinContestar, 'rbar--mal']];
      return `<h4>Quién contestó <small>${nombreP}</small></h4>${A.chats ? `<ul class="rbar">${filas.map(([n, v, c]) => `<li${c ? ` class="${c}"` : ''}><span>${n}</span><b>${plural(v, 'chat', 'chats')}</b><i style="--v:${(v / A.chats).toFixed(2)}"></i></li>`).join('')}</ul>
          <p class="nota">Lo que el bot resuelve solo es tiempo que tu equipo no gasta.</p>` : vacioLinea(I.chat, `Sin chats ${nombreP}.`)}`;
    }
  }
  return null;
}

function contenidoTarjeta(id, R, T, nombreP) {
  const nuevo = bloqueNuevo(id, R, T);
  if (nuevo !== null) return nuevo;
  const kpi = (titulo, valor, det) => `<small>${titulo}</small><b>${valor}</b><span>${det}</span>`;
  switch (id) {
    case 'cobrado': return kpi('Cobrado', dinero(R.cobrado), R.pagos ? plural(R.pagos, 'pago registrado', 'pagos registrados') : 'Sin pagos en ' + nombreP);
    case 'tasa': {
      const cerradas = R.ganadas + R.perdidas, van = `${R.ganadas} ${R.ganadas === 1 ? 'ganada' : 'ganadas'} · ${R.perdidas} ${R.perdidas === 1 ? 'perdida' : 'perdidas'}`;
      return kpi('Tasa de cierre', cerradas < MIN_CERRADAS ? '—' : R.tasa + '%', !cerradas ? 'Aún no hay cotizaciones cerradas' : cerradas < MIN_CERRADAS ? `${van}: faltan datos` : van);
    }
    case 'respuesta': return kpi('Primera respuesta', db.duracionTexto(T.respuesta), T.respondidos ? `Mediana de ${plural(T.respondidos, 'chat', 'chats')}${T.respuestaPersona != null ? ` · personas: ${db.duracionTexto(T.respuestaPersona)}` : ''}` : 'Sin chats respondidos en ' + nombreP);
    case 'ganado': return kpi('Ventas ganadas', dinero(R.ganado), R.ganadas ? plural(R.ganadas, 'cotización ganada', 'cotizaciones ganadas') : 'Ninguna ganada en ' + nombreP);
    case 'ticket': return kpi('Ticket promedio', R.ticket === null ? '—' : dinero(R.ticket), R.ticket === null ? 'Se calcula con ventas ganadas' : 'Por venta ganada');
    case 'clientes': return kpi('Clientes nuevos', String(R.clientesNuevos), `Llegaron en ${nombreP}`);
    case 'cobrado_mes': {
      const vm = db.ventasPorMes(['anio', 'todo'].includes(periodoReporte) ? 12 : 6), hay = vm.some(([, v]) => v);
      return `<h4>Cobrado por mes ${db.enModoReal() ? '' : '<small>meses anteriores de ejemplo</small>'}</h4>
        ${hay ? graficaMeses(vm) : vacioLinea(I.grafica, 'Todavía no hay pagos. Cuando marques un cobro como pagado, aquí verás cuánto entra cada mes.')}`;
    }
    case 'canales': {
      const tope = Math.max(...T.canales.map(c => c.chats), 1), total = T.canales.reduce((t, c) => t + c.chats, 0) || 1;
      return `<h4>Tus canales <small>${nombreP}</small></h4>
        ${T.canales.length ? `<ul class="rep-can"><li class="rep-can__cab"><span></span><span>Canal</span><span></span><span>Chats</span><span>Cobrado</span></li>${T.canales.map(c => `<li>${marcaCanal({ id: c.canal, ...db.CANALES[c.canal] })}<span class="rep-can__nombre">${esc(c.nombre)}</span>
            <span class="rep-or__barra"><i style="--v:${(c.chats / tope).toFixed(2)}"></i></span>
            <span class="rep-or__num"><b>${c.chats}</b> <small>${Math.round(c.chats / total * 100)}%</small></span>
            <span class="rep-or__dinero">${c.cobrado ? dinero(c.cobrado) : '—'}</span></li>`).join('')}</ul>
          <p class="nota">Chats con mensajes en el periodo y lo que cobraste a esos clientes.</p>`
          : vacioLinea(I.chat, `Sin chats en ${nombreP}. Cuando te escriban, aquí verás qué canal trae más clientes.`)}`;
    }
    case 'horas': {
      const tope = Math.max(...T.horas, 1), total = T.horas.reduce((a, b) => a + b, 0);
      const pico = total >= MIN_MENSAJES ? T.horas.indexOf(Math.max(...T.horas)) : -1;
      return `<h4>¿A qué hora te escriben? <small>${nombreP}</small></h4>
        ${total ? `<div class="horas" role="img" aria-label="Mensajes de clientes por hora${pico < 0 ? '' : `; la hora con más es ${pico}:00`}">${T.horas.map((n, h) => `<i class="${h === pico ? 'pico' : ''}" style="--h:${Math.max(n / tope * 100, n ? 6 : 2).toFixed(0)}%" title="${h}:00 – ${n} ${n === 1 ? 'mensaje' : 'mensajes'}"></i>`).join('')}</div>
          <div class="horas__etq"><span>12 a. m.</span><span>6 a. m.</span><span>12 p. m.</span><span>6 p. m.</span><span>11 p. m.</span></div>
          <p class="nota">${pico < 0 ? `Van ${plural(total, 'mensaje', 'mensajes')}: todavía son pocos para saber tu hora pico.` : 'La barra verde es la hora con más mensajes. Fuera de tu horario, deja el bot encendido.'}</p>`
          : vacioLinea(I.reloj, `Sin mensajes en ${nombreP}. Aquí verás a qué horas te escriben más.`)}`;
    }
    case 'origenes': {
      const topeO = Math.max(...R.origenes.map(o => o.clientes), 1), totalO = R.origenes.reduce((s, o) => s + o.clientes, 0) || 1;
      const filas = R.origenes.map(o => `<li><span class="rep-or__nombre">${esc(o.origen)}</span><span class="rep-or__barra"><i style="--v:${(o.clientes / topeO).toFixed(2)}"></i></span>
          <span class="rep-or__num"><b>${o.clientes}</b> <small>${Math.round(o.clientes / totalO * 100)}%</small></span><span class="rep-or__dinero">${o.cobrado ? dinero(o.cobrado) : '—'}</span></li>`).join('');
      return `<h4>¿De dónde vienen tus clientes? <small>${plural(R.clientesNuevos, 'cliente nuevo', 'clientes nuevos')} · ${nombreP}</small></h4>
        ${filas ? `<ul class="rep-or"><li class="rep-or__cab"><span>Origen</span><span></span><span>Clientes</span><span>Cobrado</span></li>${filas}</ul>`
          : vacioLinea(I.crm, `Sin clientes nuevos en ${nombreP}. Aquí verás de dónde llegan y cuánto te dejan.`)}`;
    }
    case 'etapas': {
      const topeE = Math.max(...R.etapas.map(e => e.cantidad), 1);
      return `<h4>Cotizaciones por etapa <small>ahora</small></h4>
        ${R.etapas.some(e => e.cantidad) ? `<ul class="rep-et">${R.etapas.map(e => `<li class="rep-et--${e.id}"><span><span class="punto punto--${e.id}"></span>${e.nombre}</span><span class="rep-et__barra">${e.cantidad ? `<i style="--v:${(e.cantidad / topeE).toFixed(2)}"></i>` : ''}</span><b>${e.cantidad}</b><span class="tenue">${dinero(e.monto)}</span></li>`).join('')}</ul>`
          : vacioLinea(I.factura, 'Sin cotizaciones. Crea la primera y aquí verás cuántas tienes en cada etapa.')}`;
    }
    case 'mejores': {
      const filas = R.mejores.map((m, j) => `<li><span class="rep-pos">${j + 1}</span><span class="mini-av">${esc(iniciales(m.cliente.nombre))}</span><span class="crece"><b>${esc(m.cliente.nombre)}</b><small>${esc(m.cliente.origen || '')}</small></span><b>${dinero(m.total)}</b></li>`).join('');
      return `<h4>Mejores clientes <small>${nombreP}</small></h4>${filas ? `<ul class="lista-simple rep-mejores">${filas}</ul>` : vacioLinea(I.estrella, 'Todavía sin pagos. Aquí aparecen quienes más te han pagado.')}`;
    }
  }
  return '';
}

/** Las fechas que cubre el periodo, en palabras («Del 1 al 15 de diciembre de 2026»). */
function rangoPeriodo(p) {
  const h = new Date(), f = (d, o) => d.toLocaleDateString('es-PA', o);
  if (p === 'todo') return `Todo lo registrado, hasta hoy ${f(h, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  const desde = p === 'mes' ? new Date(h.getFullYear(), h.getMonth(), 1) : p === '3m' ? new Date(h.getFullYear(), h.getMonth() - 2, 1) : new Date(h.getFullYear(), 0, 1);
  const mismoMes = desde.getMonth() === h.getMonth() && desde.getFullYear() === h.getFullYear();
  return mismoMes ? `Del 1 al ${h.getDate()} de ${f(h, { month: 'long', year: 'numeric' })} (mes en curso)`
    : `Del ${f(desde, { day: 'numeric', month: 'long' })} al ${f(h, { day: 'numeric', month: 'long', year: 'numeric' })}`;
}
/** La cifra que resume cada sección en el periodo: se ve sin entrar. */
function portadaSecciones(T) {
  const D = datosReporte(), r = Rp.rangos(periodoReporte), P = ventasPorProducto(D, r.desde), E = Rp.escapo(D, r.desde, new Date());
  const primero = P.productos[0];
  return {
    ventas: [dinero(Rp.cobrado(D, r.desde)), `cobrado ${EN_PERIODO[periodoReporte]}`],
    caja: [dinero(db.resumen().porCobrar), 'por cobrar hoy'],
    productos: primero ? [primero.nombre, `lo que más deja · ${dinero(primero.total)}`] : ['—', 'sin productos todavía'],
    escapo: [dinero(E.calladas.monto + E.vencido.monto), 'sin respuesta o vencido'],
    atencion: [db.duracionTexto(T.respuesta), 'en la primera respuesta'],
  };
}
V.reportes = () => {
  const R = db.reporte(periodoReporte), T = db.tablero(periodoReporte);
  const nombreP = db.PERIODOS.find(p => p[0] === periodoReporte)[1].toLowerCase();
  const tab = leerTablero(), ed = editandoTablero;
  const visibles = tab.orden.filter(id => !tab.ocultas.includes(id));
  const tarjeta = id => {
    const t = TARJETAS[id], esKpi = t.ancho === 'cifra';
    const ctl = ed ? `<div class="tj__ctl" role="group" aria-label="Mover u ocultar ${esc(t.nombre)}"><span class="tj__asa" title="Arrastra para mover" aria-hidden="true">⠿</span>
        <button type="button" class="icono-btn" data-tj-mover="${id}" data-dir="-1" aria-label="Mover antes">${I.arriba}</button>
        <button type="button" class="icono-btn" data-tj-mover="${id}" data-dir="1" aria-label="Mover después">${I.abajo}</button>
        <button type="button" class="icono-btn" data-tj-ocultar="${id}" aria-label="Quitar ${esc(t.nombre)}">${I.cerrar}</button></div>` : '';
    return `<section class="tj tj--${t.ancho}${esKpi ? ' kpi' : ''}" data-tarjeta="${id}"${ed ? ' draggable="true"' : ''}>${ctl}${contenidoTarjeta(id, R, T, nombreP)}${esKpi && t.calc && !ed ? `<details class="tj__info" id="info-${id}"><summary>¿Cómo se calcula?</summary><p class="tj__calc">${esc(t.calc)}</p></details>` : ''}</section>`;
  };
  const ocultas = tab.orden.filter(id => tab.ocultas.includes(id));
  const bandeja = ed ? `<section class="caja tab-agregar"><h4>${I.mas} Agregar a esta sección <small>Toca uno para ponerlo · arrastra los de abajo para ordenarlos</small></h4>
      ${ocultas.length ? `<div class="tab-agregar__lista">${ocultas.map(id => `<button type="button" class="tab-agregar__op" data-tj-mostrar="${id}"><b>${esc(TARJETAS[id].nombre)}</b><small>${esc(TARJETAS[id].desc)}</small></button>`).join('')}</div>`
        : '<p class="nota">Ya está todo puesto.</p>'}
      <div class="canal-aj__botones"><button type="button" class="btn btn--suave btn--mini" id="tab-restablecer">Volver a como venía</button></div></section>` : '';
  const resumen = portadaSecciones(T);
  return `<div class="cab-vista"><div><h1>Reportes</h1><p class="rep-rango">${I.calendario}<span>${rangoPeriodo(periodoReporte)}${db.enModoReal() ? '' : ' · datos de ejemplo'}</span></p></div>
      <div class="tab-acc rsec__acc"><button type="button" class="enlace-btn" id="rep-descargar" title="Un archivo para Excel con lo de esta sección">${I.abajo} Descargar</button>
        <button type="button" class="enlace-btn" id="tab-personalizar" aria-pressed="${ed}">${ed ? `${I.check} Listo` : `${I.lapiz} Personalizar`}</button>
        <div class="seg periodos" role="tablist" aria-label="Periodo">${db.PERIODOS.map(([id, t]) => `<button role="tab" aria-selected="${id === periodoReporte}" data-periodo="${id}">${t}</button>`).join('')}</div></div></div>
    <div class="rsec" role="tablist" aria-label="Secciones del reporte">${VISTAS_REP.map(([id, t]) => `<button type="button" role="tab" aria-selected="${id === vistaReporte}" data-rep-vista="${id}">
      <span class="rsec__nom">${t}</span><b class="rsec__val" title="${esc(resumen[id][0])}">${esc(resumen[id][0])}</b><span class="rsec__pie">${esc(resumen[id][1])}</span></button>`).join('')}</div>
    ${bandeja}
    <div class="rtab${ed ? ' rtab--editando' : ''}" id="rtab">${visibles.map(tarjeta).join('') || '<p class="nota rtab__nada">No hay nada aquí. Toca «Personalizar» para agregar.</p>'}</div>
    ${conEquipo() && !ed && vistaReporte === 'atencion' ? `<section class="caja cifras" id="cifras-equipo" hidden></section>` : ''}`;
};

/** Lo de la pregunta que se está viendo, en un archivo para Excel. */
function descargarReporte() {
  const texto = Rp.csv(Rp.filasDeVista(vistaReporte, datosReporte(), periodoReporte));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  a.download = `reporte-${{ ventas: 'ventas', caja: 'cobros-y-caja', productos: 'productos', escapo: 'por-recuperar', atencion: 'atencion' }[vistaReporte]}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** «Tu equipo» en Reportes: se llena cuando contesta la base (si todavía no lo tiene, no aparece). */
async function ponerCifras() {
  const caja = $('#cifras-equipo'); if (!caja) return;
  const filas = await db.cifrasEquipo(periodoReporte);
  if (!filas || !caja.isConnected) return;
  const dueno = db.soyDueno(), total = filas.find(f => !f.user_id);
  const tardo = s => s == null ? '—' : s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} días`;
  const orden = filas.filter(f => f.user_id && db.persona(f.user_id)).sort((a, b) => b.mensajes - a.mensajes);
  const fila = f => { const p = db.persona(f.user_id);
    return `<tr><td data-etq="Persona">${esc(p.soy_yo ? 'Yo' : p.nombre || p.correo || 'Alguien')}</td><td data-etq="Chats atendidos">${f.chats}</td><td data-etq="Mensajes">${f.mensajes}</td><td data-etq="Resueltos">${f.resueltos}</td><td data-etq="Sin resolver ahora">${f.pendientes}</td><td data-etq="Tarda en contestar">${tardo(f.respuesta_seg)}</td></tr>`; };
  caja.innerHTML = `<h4>${I.usuario} ${dueno ? 'Tu equipo' : 'Lo tuyo'}</h4>
    ${total ? `<p class="cifras__total"><span><b>${total.chats}</b> chats te escribieron</span><span><b>${total.resueltos}</b> resueltos</span><span><b>${total.pendientes}</b> sin asignar</span></p>` : ''}
    <table class="tabla tabla--tarjetas"><thead><tr><th>Persona</th><th>Chats atendidos</th><th>Mensajes</th><th>Resueltos</th><th>Sin resolver ahora</th><th>Tarda en contestar</th></tr></thead><tbody>${orden.map(fila).join('')}</tbody></table>`;
  caja.hidden = false;
}

/** Botones del tablero: personalizar, mover (arrastrando o con ↑ ↓), quitar, agregar y volver al de siempre. */
function enlazarTablero() {
  const raiz = $('#rtab'); if (!raiz) return;
  const cambiar = fn => { const t = leerTablero(); fn(t); guardarTablero(t); render(); };
  $('#tab-personalizar')?.addEventListener('click', () => { editandoTablero = !editandoTablero; render(); });
  $('#tab-restablecer')?.addEventListener('click', () => { guardarTablero(deFabrica(vistaReporte)); render(); aviso('Quedó como venía'); });
  $('#rep-descargar')?.addEventListener('click', descargarReporte);
  $$('[data-prod]').forEach(b => b.addEventListener('click', () => { productoElegido = b.dataset.prod; render(); $(`[data-prod="${CSS.escape(productoElegido)}"]`)?.focus({ preventScroll: true }); }));
  $('[data-prod-editar]')?.addEventListener('click', dialogoProductos);
  $$('[data-rep-vista]').forEach(b => b.addEventListener('click', () => { vistaReporte = b.dataset.repVista; render(); $(`[data-rep-vista="${vistaReporte}"]`)?.focus({ preventScroll: true }); }));
  $$('[data-tj-ocultar]').forEach(b => b.addEventListener('click', () => cambiar(t => { t.ocultas.push(b.dataset.tjOcultar); })));
  $$('[data-tj-mostrar]').forEach(b => b.addEventListener('click', () => cambiar(t => {
    const id = b.dataset.tjMostrar; t.ocultas = t.ocultas.filter(x => x !== id);
    t.orden = [...t.orden.filter(x => x !== id), id];   // aparece al final
  })));
  $$('[data-tj-mover]').forEach(b => b.addEventListener('click', () => cambiar(t => {
    const vis = t.orden.filter(x => !t.ocultas.includes(x)), id = b.dataset.tjMover, k = vis.indexOf(id), otro = vis[k + Number(b.dataset.dir)];
    if (!otro) return;
    const a = t.orden.indexOf(id), z = t.orden.indexOf(otro); [t.orden[a], t.orden[z]] = [t.orden[z], t.orden[a]];
  })));
  if (!editandoTablero) return;
  // arrastrar: al soltar sobre otra tarjeta, la arrastrada queda en su lugar
  let arrastrada = null;
  raiz.querySelectorAll('[data-tarjeta]').forEach(el => {
    el.addEventListener('dragstart', e => { arrastrada = el.dataset.tarjeta; el.classList.add('tj--arrastrando'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', arrastrada); } catch { /* algunos navegadores */ } });
    el.addEventListener('dragend', () => { el.classList.remove('tj--arrastrando'); raiz.querySelectorAll('.tj--sobre').forEach(x => x.classList.remove('tj--sobre')); });
    el.addEventListener('dragover', e => { if (!arrastrada || arrastrada === el.dataset.tarjeta) return; e.preventDefault(); el.classList.add('tj--sobre'); });
    el.addEventListener('dragleave', () => el.classList.remove('tj--sobre'));
    el.addEventListener('drop', e => {
      e.preventDefault();
      const destino = el.dataset.tarjeta; if (!arrastrada || arrastrada === destino) return;
      cambiar(t => { t.orden = t.orden.filter(x => x !== arrastrada); t.orden.splice(t.orden.indexOf(destino), 0, arrastrada); });
    });
  });
}

// Cuándo corre cada una (lo mismo que supabase/functions/automatizaciones: se revisa cada hora, a los clientes solo
// de 8:00 a. m. a 7:00 p. m. del negocio, una sola vez por cobro o cotización, con mensajes aprobados por Meta).
const AUTO_CUANDO = {
  'seguimiento': 'A los 2 días de enviar una cotización sin respuesta (una sola vez)',
  'cobro-antes': 'Un día antes de que venza el cobro',
  'cobro-despues': 'Cuando el cobro lleva 3 días vencido',
  'resumen': 'Cada mañana a las 7:00',
};
/** Lo que mandó una automatización en los últimos 30 días, según el registro de envíos del servidor. */
function enviadosDe(clave) {
  const desde = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA');
  const suyos = db.registroEnvios().filter(e => e.clave === clave && String(e.dia) >= desde);
  const bien = suyos.filter(e => e.resultado === 'ok'), mal = suyos.filter(e => e.resultado && e.resultado !== 'ok').length;
  const fallidos = mal ? ` · <span class="auto__mal">${mal === 1 ? '1 no salió' : `${mal} no salieron`}</span>` : '';
  if (!bien.length) return `Ninguno en 30 días${fallidos}`;
  const ultimo = bien.map(e => String(e.dia)).sort().at(-1);
  return `<b>${bien.length}</b> en 30 días · el último el ${fechaCorta(ultimo)}${fallidos}`;
}

V.automatizaciones = () => {
  const N = db.negocio(), real = db.enModoReal();
  const items = db.automatizaciones().map(a => {
    const pronto = ['resena', 'reactivar'].includes(a.id);
    const faltaWa = real && a.canal === 'whatsapp' && !N.whatsapp_conectado;
    const faltaCorreo = real && a.canal === 'correo' && !N.correo;
    const bloqueada = pronto || faltaWa;
    const activa = a.activa && !bloqueada;
    const [estadoTxt, estadoCls] = pronto ? ['Próximamente', 'proximo'] : faltaWa ? ['No puede correr', 'vencido'] : faltaCorreo && a.activa ? ['Falta tu correo', 'por'] : activa ? ['Activa', 'pagado'] : ['Pausada', ''];
    const necesita = pronto ? 'Todavía no está disponible.'
      : a.canal === 'whatsapp' ? (faltaWa ? `<a href="#/ajustes">Conectar tu WhatsApp</a> y mensajes aprobados por Meta` : 'WhatsApp conectado y mensajes aprobados por Meta')
      : faltaCorreo ? `<a href="#/ajustes/negocio">Poner tu correo</a> en Ajustes` : `Tu correo${N.correo ? ` (${esc(N.correo)})` : ''}`;
    const filas = `<dl class="auto__datos">
        <div><dt>Cuándo</dt><dd>${AUTO_CUANDO[a.id] ?? (pronto ? 'Por definir' : '—')}${a.canal === 'whatsapp' && !pronto ? ', de 8:00 a. m. a 7:00 p. m.' : ''}</dd></div>
        <div><dt>Por dónde</dt><dd>${a.canal === 'whatsapp' ? `${I.wa} WhatsApp, al cliente` : `${I.correo} Correo, a ti`}</dd></div>
        <div><dt>Necesita</dt><dd>${necesita}</dd></div>
        <div><dt>Enviados</dt><dd>${pronto ? '—' : enviadosDe(a.id)}</dd></div></dl>`;
    return `<article class="auto${activa ? ' auto--activa' : ''}${bloqueada ? ' auto--bloq' : ''}"><span class="auto__ico">${I[a.canal === 'whatsapp' ? 'wa' : 'correo']}</span>
      <div class="crece"><h3>${esc(a.nombre)} <span class="pill pill--${estadoCls}">${estadoTxt}</span></h3><p>${esc(a.detalle)}</p>${filas}</div>
      <button class="interruptor" role="switch" aria-checked="${activa}" data-auto="${a.id}" aria-label="${esc(a.nombre)}"${bloqueada ? ' disabled' : ''}><i></i></button></article>`;
  }).join('');
  const nota = real ? '' : `<p class="auto__demo" role="note">${I.info}<span>En la demostración no se envía nada: los interruptores solo muestran cómo se configura.</span></p>`;
  return `<div class="cab-vista"><div><h1>Automatizaciones</h1><p>Lo que tu negocio hace solo mientras tú trabajas. Se revisan cada hora y cada aviso sale una sola vez.</p></div><button type="button" class="btn btn--suave" data-mensajes>${I.chat} Mensajes aprobados</button></div>${nota}<div class="autos">${items}</div>`;
};

// ---------------------------------------------------------------- bot de WhatsApp (editor visual en bot-flujo.js)
flujo.configurar({ db, I, esc, iniciales, aviso, dialogo, render, $, $$ });
V.bot = () => flujo.vista();

// Yappy y TiloPay de cada negocio: programados (funciones y tablas en producción) pero ocultos por decisión del dueño
// (2026-12-24). Para mostrarlos: true aquí, el secreto LLAVE_CIFRADO y copiar pagar.html en integrafy (build.py).
const COBRO_EN_LINEA = false;

/** «Integración con Yappy»: el negocio conecta su Botón de Pago y sus cobros llevan enlace para pagar. */
function tarjetaYappy() {
  if (!db.enModoReal()) db.cargarYappy();   // en la demostración queda listo al instante
  const Y = db.yappyNegocio();
  const cab = pill => `<section class="caja yp"><h4>${marcaPago('yappy')} Integración con Yappy ${pill}</h4>`;
  if (!Y) return `${cab('')}<p class="tenue">Cargando…</p></section>`;
  if (!Y.disponible) return `${cab('<span class="pill pill--proximo">Muy pronto</span>')}<p class="tenue">Pronto vas a poder cobrar a tus clientes con tu propio Botón de Yappy.</p></section>`;
  const seguro = `<p class="yp__seguro"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg><span>La clave se guarda cifrada y no se vuelve a mostrar, ni a ti. Si alguien la cambia, te llega un correo.</span></p>`;
  if (Y.configurado) return `${cab('<span class="pill pill--pagado">Conectado</span>')}
    <p class="tenue">Cada cobro pendiente tiene su enlace para pagar. El dinero llega a <b>tu</b> Yappy y el cobro se marca pagado solo.</p>
    <p class="yp__comercio">Comercio <code class="mono">${esc(Y.comercio_id)}</code></p>
    ${Y.puede_cambiar ? '<div class="yp__botones"><button type="button" class="btn btn--suave" data-yp-cambiar>Cambiar</button><button type="button" class="btn btn--suave" data-yp-quitar>Desconectar</button></div>' : ''}${seguro}</section>`;
  return `${cab('')}
    <p class="tenue">Conecta tu Botón de Yappy y tus clientes te pagan desde un enlace. El dinero llega directo a tu Yappy; Enlaza no lo toca.</p>
    <ol class="yp__pasos"><li>En <b>Yappy Comercial</b> → Métodos de cobro → Botón de Pago Yappy, crea un botón con el sitio <code class="mono">${esc(Y.sitio)}</code>.</li><li>Copia el <b>ID del comercio</b>.</li><li>Genera la <b>clave secreta</b> y pégala aquí.</li></ol>
    ${Y.puede_cambiar ? '<button type="button" class="btn btn--tinta" data-yp-cambiar>Conectar mi Yappy</button>' : '<p class="nota">Solo el dueño del negocio puede conectarlo.</p>'}${seguro}</section>`;
}
/** El diálogo para poner ID y clave. La clave solo viaja al guardar y no se queda en la página. */
function abrirYappyNegocio(idPuesto = '') {
  dialogo('Conectar mi Yappy', `${campo('ID del comercio', `<input name="comercio" value="${esc(idPuesto)}" maxlength="80" autocomplete="off" spellcheck="false">`)}
    ${campo('Clave secreta', '<input name="clave" type="password" maxlength="500" autocomplete="new-password" spellcheck="false">')}
    <p class="nota">Cópialos de Yappy Comercial. No los mandes por chat ni se los pases a nadie.</p>`, datos => {
    const comercio = String(datos.comercio ?? '').trim(), clave = String(datos.clave ?? '').trim();
    if (!comercio || !clave) return 'Pon el ID del comercio y la clave secreta.';
    aviso('Comprobando con Yappy…');
    db.guardarYappy(comercio, clave).then(r => {
      if (!r.ok) { aviso(r.error || 'No se pudo guardar.', true); return abrirYappyNegocio(comercio); }
      aviso(r.demo ? 'Demostración: quedaría conectado. No se guardó ninguna clave.' : 'Tu Yappy quedó conectado.');
      render();
    });
  }, 'Guardar');
}

/** «Tarjeta con TiloPay»: el negocio pone las claves de la API de su cuenta y sus cobros se pagan con tarjeta. */
function tarjetaTiloPay() {
  if (!db.enModoReal()) db.cargarTiloPay();
  const T = db.tilopayNegocio();
  const cab = pill => `<section class="caja yp tp"><h4>${marcaPago('tilopay')} Integración con TiloPay ${pill}</h4>`;
  if (!T) return `${cab('')}<p class="tenue">Cargando…</p></section>`;
  if (!T.disponible) return `${cab('<span class="pill pill--proximo">Muy pronto</span>')}<p class="tenue">Pronto vas a poder cobrar con tarjeta usando tu cuenta de TiloPay.</p></section>`;
  const botones = !T.puede_cambiar ? '<p class="nota">Solo el dueño del negocio puede cambiarlo.</p>'
    : T.configurado ? '<div class="yp__botones"><button type="button" class="btn btn--suave" data-tp-cambiar>Cambiar</button><button type="button" class="btn btn--suave" data-tp-quitar>Desconectar</button></div>'
      : '<button type="button" class="btn btn--tinta" data-tp-cambiar>Conectar mi TiloPay</button>';
  if (T.configurado) return `${cab('<span class="pill pill--pagado">Conectado</span>')}
    <p class="tenue">Tus clientes pagan con tarjeta desde el enlace de cada cobro. El dinero llega a <b>tu</b> TiloPay y el cobro se marca pagado solo.</p>
    <p class="yp__comercio">Usuario de la API <code class="mono">${esc(T.api_user)}</code></p>${botones}</section>`;
  return `${cab('')}<p class="tenue">Si ya tienes cuenta de TiloPay, conéctala y cobra con tarjeta desde el enlace de cada cobro. Enlaza no toca tu dinero.</p>${botones}</section>`;
}
/** El diálogo con los tres datos de la API. La contraseña y la llave solo viajan al guardar. */
function abrirTiloPayNegocio(usuarioPuesto = '') {
  dialogo('Conectar mi TiloPay', `<p class="nota">Entra a <a href="https://admin.tilopay.com/platform-integrations" target="_blank" rel="noopener">admin.tilopay.com → Integraciones</a> y copia estos tres datos.</p>
    ${campo('Usuario de la API', `<input name="usuario" value="${esc(usuarioPuesto)}" maxlength="200" autocomplete="off" spellcheck="false">`)}
    ${campo('Contraseña de la API', '<input name="clave" type="password" maxlength="200" autocomplete="new-password" spellcheck="false">')}
    ${campo('Llave (API Key)', '<input name="llave" type="password" maxlength="200" autocomplete="new-password" spellcheck="false">')}
    <p class="nota">Se guardan cifrados y no se vuelven a mostrar. No los mandes por chat. Si alguien los cambia, te llega un correo.</p>`, datos => {
    const [usuario, clave, llave] = [datos.usuario, datos.clave, datos.llave].map(v => String(v ?? '').trim());
    if (!usuario || !clave || !llave) return 'Pon los tres datos.';
    aviso('Comprobando con TiloPay…');
    db.guardarTiloPay({ usuario, clave, llave }).then(r => {
      if (!r.ok) { aviso(r.error || 'No se pudo guardar.', true); return abrirTiloPayNegocio(usuario); }
      aviso(r.demo ? 'Demostración: quedaría conectado. No se guardó ninguna clave.' : 'Tu TiloPay quedó conectado.');
      render();
    });
  }, 'Guardar');
}

/** Ajustes en pestañas, cada una cabe en una pantalla: #/ajustes (canales), #/ajustes/negocio y #/ajustes/pagos. */
const PESTANAS_AJUSTES = [['canales', 'Canales', '#/ajustes'], ['negocio', 'Tu negocio', '#/ajustes/negocio'], ['pagos', 'Cómo te pagan', '#/ajustes/pagos'], ['equipo', 'Equipo', '#/ajustes/equipo']];
V.ajustes = (extra) => {
  // quien atiende no configura el negocio: solo ve con quién trabaja
  if (!db.soyDueno()) return `<div class="cab-vista"><div><h1>Tu equipo</h1><p>Las personas que atienden ${esc(db.negocio().nombre)}.</p></div></div><div class="aj">${ajustesEquipo()}</div>`;
  const actual = extra === 'plan' || PESTANAS_AJUSTES.some(p => p[0] === extra) ? extra : 'canales';
  const plan = planCorto();
  return `<div class="cab-vista"><div><h1>Ajustes</h1><p>Datos de tu negocio y conexiones.</p></div></div>
    <div class="aj">
      <nav class="seg aj-tabs" aria-label="Secciones de Ajustes">
        ${PESTANAS_AJUSTES.map(([id, nombre, href]) => `<a href="${href}"${id === actual ? ' class="activo" aria-current="page"' : ''}>${nombre}</a>`).join('')}
        <a href="#/ajustes/plan" class="aj-tabs__plan${actual === 'plan' ? ' activo' : ''}${plan.tono === 'urgente' ? ' aj-tabs__plan--urgente' : ''}"${actual === 'plan' ? ' aria-current="page"' : ''}>${I.pago} Tu plan <b>${plan.tono === 'calmo' ? 'Ver planes' : plan.boton}</b></a>
      </nav>
      ${{ canales: tarjetasCanales, negocio: ajustesNegocio, pagos: ajustesPagos, equipo: ajustesEquipo, plan: ajustesPlan }[actual]()}
    </div>`;
};

/** El mensaje que el dueño le manda a la persona invitada (el enlace no lleva su correo). */
const textoInvitacion = correo => `Te agregué al equipo de ${db.negocio().nombre} en Enlaza. Entra aquí con el correo ${correo}: https://enlazastudio.com/app/?invitacion=1`;

/** Ajustes → Equipo: quiénes atienden los chats. */
function ajustesEquipo() {
  if (!db.hayEquipo()) return '<section class="caja"><h4>Equipo</h4><p class="tenue">Esta función todavía no está activada en tu cuenta.</p></section>';
  const dueno = db.soyDueno(), lista = db.equipo();
  const ROL = { dueno: 'Dueño', equipo: 'Atiende', invitado: 'Invitación sin aceptar' };
  const fila = p => {
    const quitar = dueno && p.rol !== 'dueno'
      ? `<button type="button" class="btn btn--mini btn--suave" data-quitar-persona="${esc(p.user_id || p.invitacion_id)}" data-nombre="${esc(p.nombre || p.correo)}">${p.user_id ? 'Quitar' : 'Cancelar'}</button>` : '';
    const avisar = dueno && p.rol === 'invitado'
      ? `<button type="button" class="btn btn--mini btn--suave" data-copiar-invitacion="${esc(p.correo)}">Copiar invitación</button>
         <a class="btn btn--mini btn--suave" href="https://wa.me/?text=${encodeURIComponent(textoInvitacion(p.correo))}" target="_blank" rel="noopener">${I.wa} Enviar</a>` : '';
    return `<li class="equipo__fila">${avatar(p.nombre || p.correo || '?', 'av--md')}
      <span class="crece"><b>${esc(p.nombre || p.correo)}${p.soy_yo ? ' <span class="tenue">(tú)</span>' : ''}</b><small>${p.correo ? esc(p.correo) : ''}</small></span>
      <span class="pill${p.rol === 'invitado' ? ' pill--pronto' : ''}">${ROL[p.rol]}</span><span class="equipo__acc">${avisar}${quitar}</span></li>`;
  };
  return `<div class="equipo">
    <section class="caja equipo__lista"><h4>${I.usuario} Quiénes atienden</h4><ul>${lista.map(fila).join('')}</ul>
      ${dueno && db.reparto() !== null ? `<div class="equipo__reparto"><label for="reparto"><b>Repartir los chats solos</b><small>Cuando un cliente escribe y nadie tiene su chat, se le asigna a quien tenga menos pendientes.</small></label>
        <select id="reparto">${[['no', 'No repartir'], ['equipo', 'Entre quienes atienden'], ['todos', 'Entre todos, yo también']].map(([v, t]) => `<option value="${v}"${db.reparto() === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}</section>
    ${dueno ? `<section class="caja equipo__invitar"><h4>${I.mas} Agregar a alguien</h4>
      <p class="tenue">Escribe su correo. Entra con ese mismo correo y queda en tu equipo.</p>
      <form id="form-equipo">${campo('Nombre', '<input name="nombre" maxlength="80" placeholder="Ej.: Ana" autocomplete="off">')}
        ${campo('Correo', '<input name="correo" type="email" maxlength="200" placeholder="ana@correo.com" required autocomplete="off">')}
        <p class="dialogo__error" role="alert" id="error-equipo"></p>
        <button class="btn btn--tinta btn--ancho">Invitar</button></form>
      <p class="equipo__nota">Puede responder chats, cotizar y cobrar. No puede cambiar tu negocio, tus formas de pago, el bot, los canales ni el plan.</p></section>` : ''}
  </div>`;
}

/** Ajustes → Tu plan: los planes a la vista en cualquier cuenta; el que ya tiene, marcado. */
function ajustesPlan() {
  const N = db.negocio(), e = db.estadoPlan();
  const actual = db.enModoReal() && db.PLANES_PAGOS[N.plan] ? N.plan : null;
  const tarjetas = Object.entries(db.PLANES_PAGOS).map(([k, p]) => {
    const suyo = k === actual;
    return `<article class="aj-plan${suyo ? ' aj-plan--suyo' : k === 'negocio' && !actual ? ' aj-plan--top' : ''}">
      ${suyo ? '<span class="aj-plan__sello">Tu plan</span>' : k === 'negocio' && !actual ? '<span class="aj-plan__sello">Recomendado</span>' : ''}
      <h3>${p.nombre}</h3><p class="aj-plan__precio"><b>${dolares(p.precio)}</b>/mes</p>
      ${nivelBot(p)}<p class="aj-plan__txt">${p.texto}</p>
      <a class="aj-plan__pagar" href="#/plan/${k}">${suyo && e.estado === 'al-dia' ? 'Pagar más meses con' : 'Pagar con'} ${LOGO_YAPPY}</a></article>`;
  }).join('');
  return `<div class="aj-planes"><p class="aj-planes__estado">${textoPlan()} <a href="#/plan">Ver tus pagos</a></p><div class="aj-planes__lista">${tarjetas}</div></div>`;
}

/** Iconos de las formas de pago: cada una con su color, para reconocerlas de un vistazo. */
const trazoPago = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const DIBUJO_PAGO = {
  banco: trazoPago('<path d="M3 9.5 12 4l9 5.500z" fill="currentColor" fill-opacity=".35"/><path d="M5.500 10v7M10 10v7M14 10v7M18.500 10v7M3.500 20h17"/>'),
  enlace: trazoPago('<path d="M10 14a4 4 0 0 0 6 .400l2.500-2.500a4 4 0 0 0-5.700-5.700l-1.300 1.300"/><path d="M14 10a4 4 0 0 0-6-.400l-2.500 2.500a4 4 0 0 0 5.700 5.700l1.300-1.300"/>'),
  efectivo: trazoPago('<rect x="2.500" y="6" width="19" height="12" rx="2.500" fill="currentColor" fill-opacity=".25"/><circle cx="12" cy="12" r="2.800"/><path d="M6 12h.010M18 12h.010"/>'),
  tarjeta: trazoPago('<rect x="2.500" y="5" width="19" height="14" rx="3" fill="currentColor" fill-opacity=".25"/><path d="M2.500 10h19M6 15h4"/>'),
  otro: trazoPago('<path d="M4 7.500A2.500 2.500 0 0 1 6.500 5H17v3"/><rect x="4" y="8" width="17" height="11" rx="2.500" fill="currentColor" fill-opacity=".25"/><path d="M16.500 13.500h.010"/>'),
};
const marcaPago = tipo => tipo === 'yappy' || tipo === 'tilopay'
  ? `<span class="marca-pago marca-pago--${tipo}"><img src="img/pagos/${tipo}-marca.png" alt="" decoding="async"></span>`
  : `<span class="marca-pago marca-pago--${DIBUJO_PAGO[tipo] ? tipo : 'otro'}">${DIBUJO_PAGO[tipo] ?? DIBUJO_PAGO.otro}</span>`;

function ajustesNegocio() {
  const N = db.negocio();
  const conIcono = (etq, icono, html) => campo(etq, `<i class="aj-in">${icono}${html}</i>`);
  return `<div class="aj-negocio">
      <section class="caja aj-ficha">
        <header class="aj-ficha__cab"><span class="aj-ficha__av">${esc(iniciales(N.nombre) || '?')}</span>
          <div><h3>${esc(N.nombre)}</h3><p>Así aparece en tus cotizaciones, cobros y mensajes.</p></div></header>
        <form class="form-ajustes aj-form" id="form-negocio">
          ${conIcono('Nombre del negocio', I.tienda, `<input name="nombre" value="${esc(N.nombre)}" required>`)}${conIcono('Tu nombre', I.usuario, `<input name="dueno" value="${esc(N.dueno)}">`)}
          ${conIcono('Correo para el resumen diario', I.correo, `<input name="correo" type="email" value="${esc(N.correo)}">`)}${conIcono('Teléfono', I.wa, `<input name="telefono" value="${esc(N.telefono)}">`)}
          <button class="btn btn--tinta">${I.check} Guardar cambios</button></form></section>
      <div class="aj-col">
      ${db.enModoReal()
        ? `<section class="caja"><h4>${I.usuario} Tu cuenta</h4><p class="tenue">Entraste como <b>${esc(db.correoUsuario())}</b>.</p></section>
          <section class="caja"><h4>${I.web} Formulario de tu página web</h4>
            <p class="tenue">Las solicitudes de tu página llegan solas a Clientes y Cotizaciones. La clave de tu formulario:</p>
            <p><code class="mono">${esc(N.clave_formulario || '')}</code></p></section>`
        : `<section class="caja"><h4>${I.play} Datos de demostración</h4><p class="tenue">Todo lo que ves es de ejemplo y se guarda solo en este navegador: nada llega a clientes reales.</p><button class="btn btn--suave" id="reiniciar">Restablecer datos de ejemplo</button></section>`}
      <section class="aj-api">
        <span class="aj-api__ico">${I.enlace}</span>
        <h4>API e integraciones</h4>
        <p>¿Quieres conectar tu tienda en línea, tu sistema contable o tus hojas de cálculo? Cuéntanos qué usas y lo vemos contigo.</p>
        <a class="btn aj-api__btn" href="${waEnlaza(`Hola Enlaza Studio, soy de ${N.nombre}. Me interesa conectar mi sistema o tienda con Enlaza.`)}" target="_blank" rel="noopener">${I.wa} Contáctanos</a>
      </section>
      </div>
    </div>`;
}

function ajustesPagos() {
  const pagos = db.pagos();
  const vista = pagos.length ? `<section class="aj-vista"><span class="aj-vista__t">${I.chat} Así lo recibe tu cliente</span><p class="pagos__burbuja">${esc(db.textoPagos()).replace(/\n/g, '<br>')}</p></section>` : '';
  return `<div class="aj-pagos">
      <div class="aj-col">
      <section class="caja"><h4>${I.pago} Formas de pago</h4>
        <p class="tenue">Salen en el bot y al final de tus cobros, en este orden. Enlaza no cobra ni mueve dinero con ellas.</p>
        ${pagos.length ? `<ul class="pagos">${pagos.map((p, k) => `<li>${marcaPago(p.tipo)}<span class="crece"><b>${esc(p.titulo)}</b><small>${esc(p.detalle)}</small></span>
            <span class="pagos__acc"><button type="button" class="icono-btn" data-mover-pago="${esc(p.id)}" data-dir="-1"${k === 0 ? ' disabled' : ''} aria-label="Subir ${esc(p.titulo)}" title="Subir">${I.arriba}</button><button type="button" class="icono-btn" data-mover-pago="${esc(p.id)}" data-dir="1"${k === pagos.length - 1 ? ' disabled' : ''} aria-label="Bajar ${esc(p.titulo)}" title="Bajar">${I.abajo}</button><button type="button" class="icono-btn" data-editar-pago="${esc(p.id)}" aria-label="Editar ${esc(p.titulo)}" title="Editar">${I.lapiz}</button><button type="button" class="icono-btn" data-quitar-pago="${esc(p.id)}" aria-label="Quitar ${esc(p.titulo)}" title="Quitar">${I.basura}</button></span></li>`).join('')}</ul>`
          : '<div class="vacio2 vacio2--caja">' + I.pago + '<b>Todavía no agregaste ninguna</b><p>Sin formas de pago, tus cobros salen sin datos para pagar.</p></div>'}
        <button class="btn btn--suave" id="nuevo-pago">${I.mas} Agregar forma de pago</button></section>
      ${COBRO_EN_LINEA ? vista : ''}
      </div>
      <div class="aj-col">
      ${COBRO_EN_LINEA ? tarjetaYappy() + tarjetaTiloPay() : vista}
      </div>
    </div>`;
}

// ---------------------------------------------------------------- tu plan (cómo le pagas a Enlaza)
// Dos formas de pago: tarjeta o Yappy en la página segura de TiloPay (se confirma solo al volver). Mientras TiloPay no
// esté configurado en el servidor (S.en_linea false), Yappy es a mano: pagas al Yappy de Enlaza y avisas «Ya pagué».
let planElegido = null, mesesElegidos = 1, yappyAbierto = null, verificando = null;
let celularYappy = '', ordenYappy = null, esperandoYappy = null;   // Botón de Yappy (se confirma solo)
const datoCopiable = (etq, valor) => valor ? `<div class="pago-dato"><span>${etq}</span><b class="mono">${esc(valor)}</b><button type="button" class="btn btn--mini btn--suave" data-copiar="${esc(valor)}" aria-label="Copiar ${etq}">Copiar</button></div>` : '';
// logo oficial de Yappy (yappy.com.pa), solo para el botón de pago
const LOGO_YAPPY = '<img src="img/pagos/yappy.png" alt="" width="77" height="19" decoding="async">';
const LOGO_TARJETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3" fill="#163a2d"/><path d="M2 9.5h20" stroke="#7fe0a6" stroke-width="2"/><path d="M5.5 15h5" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>';
V.plan = (extra) => {
  const S = db.suscripcion(), N = db.negocio();
  if (extra && db.PLANES_PAGOS[extra]) planElegido = extra;
  planElegido ??= db.PLANES_PAGOS[N.plan] ? N.plan : 'negocio';
  const enLinea = !!S?.en_linea, boton = S?.yappy_boton;   // boton: Yappy directo, con su botón oficial
  const cab = `<div class="cab-vista"><div><h1>Tu plan</h1><p>${enLinea ? 'Elige tu plan y paga con tarjeta o Yappy. Se activa apenas se aprueba el pago.' : boton ? 'Elige tu plan y paga con Yappy. Se activa apenas confirmas en tu app.' : 'Elige tu plan y paga con Yappy. Lo activamos apenas confirmamos el pago.'}</p></div>${db.esAdminEnlaza() ? `<a class="btn btn--suave" href="#/admin">${I.escudo} Administración</a>` : ''}</div>`;
  if (!S) return `${cab}<section class="caja"><p class="tenue">Cargando tu plan…</p></section>`;
  if (S.error) return `${cab}<section class="caja"><p>${esc(S.error)}</p></section>`;
  yappyAbierto ??= !!boton && !enLinea;   // si Yappy es la forma de pagar, ya viene abierto
  const P = db.PLANES_PAGOS[planElegido];
  const total = Math.round(P.precio * mesesElegidos * 100) / 100;
  const planes = Object.entries(db.PLANES_PAGOS).map(([k, p]) => `<button type="button" class="plan-op${k === planElegido ? ' plan-op--si' : ''}" data-plan="${k}" aria-pressed="${k === planElegido}">
    <b>${p.nombre}${k === 'negocio' ? ' <span class="pill pill--pagado">Recomendado</span>' : ''}</b><span class="plan-op__precio">${dolares(p.precio)}<small>/mes</small></span>${nivelBot(p)}<span class="plan-op__txt">${p.texto}</span></button>`).join('');
  const meses = [1, 3, 6, 12].map(m => `<button type="button" class="plan-mes${m === mesesElegidos ? ' plan-mes--si' : ''}" data-meses="${m}" aria-pressed="${m === mesesElegidos}">${m === 1 ? '1 mes' : `${m} meses`}</button>`).join('');
  const C = S.cobro ?? {};
  // Yappy a mano (sin TiloPay): a qué Yappy pagar y el aviso «Ya pagué»
  const yappyDirecto = boton && yappyAbierto ? `<div class="pagar-yappy" id="pagar-yappy">
      ${campo('Tu número de Yappy', `<input id="yappy-cel" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="6000-0000" value="${esc(celularYappy)}">`)}
      <div class="yappy-boton">${S.demo ? '<button type="button" class="yappy-demo" data-yappy-demo>Pagar con Yappy</button>' : '<btn-yappy theme="blue" rounded="true"></btn-yappy>'}</div>
      <p class="yappy-nota">Te llega la solicitud al celular por <b>${dolares(total)}</b>. Confírmala en tu app de Yappy (tienes 5 minutos) y tu plan se activa solo.</p>
    </div>` : '';
  const yappyMano = !boton && !enLinea && yappyAbierto ? `<div class="pagar-yappy" id="pagar-yappy">
      ${C.yappy ? `<p>1. Abre Yappy y págale <b>${dolares(total)}</b> a:</p>${datoCopiable('Yappy de Enlaza Studio', C.yappy)}${C.nota ? `<p class="nota">${esc(C.nota)}</p>` : ''}`
        : `<p>Escríbenos y te mandamos el Yappy de Enlaza Studio.</p><a class="btn btn--suave btn--mini" href="${waEnlaza(`Hola Enlaza Studio, quiero pagar el plan ${P.nombre} de ${N.nombre} por Yappy. ¿Me pasan el número?`)}" target="_blank" rel="noopener">${I.wa} Pedir el Yappy por WhatsApp</a>`}
      <p>2. En la descripción pon <b>${esc(N.nombre)}</b> y avísanos:</p>
      <form id="form-pago" class="form-ajustes">
        ${campo('Número de operación de Yappy', `<input name="referencia" maxlength="200" placeholder="Ej.: 123456789" autocomplete="off">`)}
        ${campo('Captura del pago (opcional)', `<input name="archivo" type="file" accept="image/*,application/pdf">`)}
        <button class="btn btn--verde" id="ya-pague">${I.check} Ya pagué ${dolares(total)}</button>
      </form></div>` : '';
  const ocupado = verificando ? ' disabled' : '';
  const pagar = `<div class="pagar-ops" role="group" aria-label="Cómo quieres pagar">
      <button type="button" class="pagar-op" data-pagar="tarjeta"${enLinea ? ocupado : ' disabled aria-describedby="nota-tarjeta"'}>
        <span class="pagar-op__ico">${LOGO_TARJETA}</span><span class="pagar-op__txt"><b>Pagar con tarjeta</b><small>${enLinea ? 'Crédito o débito, Visa o Mastercard' : 'Muy pronto'}</small></span>${I.flecha ?? ''}</button>
      <button type="button" class="pagar-op pagar-op--yappy${yappyAbierto && (boton || !enLinea) ? ' pagar-op--si' : ''}" data-pagar="yappy" aria-expanded="${boton || !enLinea ? String(yappyAbierto) : 'false'}"${ocupado}>
        <span class="pagar-op__ico pagar-op__ico--yappy">${LOGO_YAPPY}</span><span class="pagar-op__txt"><b>Pagar con Yappy</b><small>${boton || enLinea ? 'Desde tu app de Yappy, al instante' : 'Pagas en tu app y nos avisas'}</small></span>${I.flecha ?? ''}</button>
    </div>
    ${enLinea ? '' : '<p class="nota" id="nota-tarjeta">El pago con tarjeta se activa muy pronto. Mientras tanto, paga con Yappy.</p>'}
    ${yappyDirecto}${yappyMano}
    ${enLinea ? `<p class="nota pagar-seguro">${I.escudo} Pago seguro en la página de TiloPay. Enlaza no ve ni guarda los datos de tu tarjeta.</p>` : ''}`;
  const pendiente = (S.pagos ?? []).find(p => p.estado === 'por_confirmar');
  const avisoVerif = verificando ? `<p class="plan-actual__aviso" role="status">${I.reloj} Estamos confirmando tu pago con TiloPay…</p>` : '';
  return `${cab}
    <section class="caja plan-actual"><p>${textoPlan()}</p>${avisoVerif}${pendiente ? `<p class="plan-actual__aviso">${I.reloj} Tenemos tu aviso de pago del ${fechaLarga(pendiente.creado)} (${dolares(pendiente.monto)}). Lo estamos confirmando y te escribimos por correo.</p>` : ''}</section>
    <div class="plan-pasos plan-pasos--2">
      <section class="caja"><h4><span class="paso-n">1</span> Elige tu plan</h4><div class="plan-ops">${planes}</div>
        <div class="plan-meses"><span>¿Cuántos meses pagas?</span>${meses}</div></section>
      <section class="caja plan-pagar"><h4><span class="paso-n">2</span> Paga</h4>
        <div class="plan-resumen"><span>Plan ${P.nombre} · ${mesesElegidos === 1 ? '1 mes' : `${mesesElegidos} meses`}</span><b>${dolares(total)}</b></div>
        <p class="nota">Esta es tu mensualidad de Enlaza. WhatsApp se paga aparte a Meta, por mensaje, con tu tarjeta.</p>
        ${pagar}</section>
    </div>
    <section class="caja"><h4>Tus pagos</h4>${(S.pagos ?? []).length ? `<ul class="pagos-sus">${S.pagos.map(p => filaPago(p)).join('')}</ul>` : '<p class="nota">Todavía no has hecho ningún pago.</p>'}</section>`;
};
/** Al volver de la página de TiloPay (/app/?pago=orden): se pregunta al servidor hasta que TiloPay responda. */
async function verificarPagoEnLinea(orden) {
  verificando = orden;
  if (rutaDe(location.hash) !== 'plan') location.hash = '#/plan'; else redibujar();
  let r = null;
  for (let i = 0; i < 6; i++) {
    r = await db.verificarEnLinea(orden);
    if (r.error || r.estado !== 'en_proceso') break;
    await new Promise(ok => setTimeout(ok, 3000));
  }
  verificando = null;
  await db.cargarSuscripcion();
  if (r?.error) aviso(r.error, true);
  else if (r.estado === 'confirmado') aviso(`¡Pago aprobado! Tu plan está activo${r.pagado_hasta ? ` hasta el ${fechaLarga(r.pagado_hasta)}` : ''}.`);
  else if (r.estado === 'fallido') aviso('TiloPay no aprobó el pago. No se te cobró; puedes intentarlo otra vez.', true);
  else aviso('TiloPay todavía no confirma tu pago. Si se aprobó, tu plan se activa solo en unos minutos y te llega un correo.', true);
  if (puedeRedibujar()) redibujar();
}

/** El botón oficial de Yappy: su script se carga una vez; al tocarlo, el servidor crea la orden y él sigue. */
function montarYappy(boton, script) {
  if (!document.querySelector('script[data-yappy]')) {
    const s = document.createElement('script'); s.type = 'module'; s.src = script; s.dataset.yappy = '1';
    s.onerror = () => { s.remove(); aviso('No se pudo cargar el botón de Yappy. Revisa tu conexión y vuelve a abrirlo.', true); };
    document.head.append(s);
  }
  boton.addEventListener('eventClick', async () => {
    const celular = celularYappy.replace(/\D/g, '').replace(/^507(?=\d{8}$)/, '');
    if (!/^6\d{7}$/.test(celular)) { aviso('Escribe tu número de Yappy: 8 dígitos y empieza con 6.', true); return $('#yappy-cel')?.focus(); }
    boton.isButtonLoading = true;
    const r = await db.crearYappy({ plan: planElegido, meses: mesesElegidos, celular });
    boton.isButtonLoading = false;
    if (r.error || !r.pago) return aviso(r.error || 'No se pudo empezar el pago con Yappy.', true);
    ordenYappy = r.orden;
    boton.eventPayment(r.pago);
    esperarYappy(r.orden);
  });
  boton.addEventListener('eventSuccess', () => esperarYappy(ordenYappy));
  boton.addEventListener('eventError', () => aviso('Yappy no completó el pago. No se te cobró; puedes intentarlo otra vez.', true));
}
/** Se pregunta al servidor hasta que llegue el aviso de Yappy (la solicitud vive 5 minutos). */
async function esperarYappy(orden) {
  if (!orden || esperandoYappy === orden) return;
  esperandoYappy = orden;
  const limite = Date.now() + 6 * 60e3;
  let r = null;
  while (Date.now() < limite && esperandoYappy === orden) {
    await new Promise(ok => setTimeout(ok, 4000));
    r = await db.estadoYappy(orden);
    if (r.estado === 'confirmado' || r.estado === 'fallido') break;
  }
  if (esperandoYappy !== orden) return;   // empezó otro intento
  esperandoYappy = null;
  await db.cargarSuscripcion();
  if (r?.estado === 'confirmado') { yappyAbierto = false; aviso(`¡Pago recibido! Tu plan está activo${r.pagado_hasta ? ` hasta el ${fechaLarga(r.pagado_hasta)}` : ''}.`); }
  else if (r?.estado === 'fallido') aviso('El pago por Yappy no se completó. No se te cobró; puedes intentarlo otra vez.', true);
  else aviso('Yappy todavía no confirma tu pago. Si lo aprobaste, tu plan se activa solo en unos minutos y te llega un correo.', true);
  if (db.sesion.actual() && rutaDe(location.hash) === 'plan') redibujar();
}

// ---------------------------------------------------------------- administración (solo Enlaza Studio)
const PLAN_OPCIONES = [['prueba', 'Prueba gratis'], ['basico', 'Básico'], ['inicial', 'Inicial'], ['negocio', 'Negocio'], ['acompanado', 'Acompañado'], ['activo', 'Sin vencimiento']];
function estadoNegocioAdmin(n) {
  const ahora = Date.now();
  if (n.plan === 'prueba') return !n.prueba_hasta ? 'Prueba sin empezar' : new Date(n.prueba_hasta) > ahora ? `Prueba hasta el ${fechaLarga(n.prueba_hasta)}` : `<b class="adm-rojo">Prueba terminó</b> (${fechaLarga(n.prueba_hasta)})`;
  if (n.plan === 'activo') return 'Sin vencimiento';
  if (!n.pagado_hasta) return 'Sin fecha de pago';
  const t = new Date(n.pagado_hasta).getTime();
  if (t > ahora) return `Pagado hasta el ${fechaLarga(n.pagado_hasta)}`;
  if (t + db.DIAS_GRACIA * 864e5 > ahora) return `<b class="adm-ambar">En gracia</b> · venció el ${fechaLarga(n.pagado_hasta)}`;
  return `<b class="adm-rojo">Vencido</b> · ${fechaLarga(n.pagado_hasta)}`;
}
V.admin = () => {
  const S = db.suscripcion();
  const cab = `<div class="cab-vista"><div><h1>Administración</h1><p>Pagos de los negocios a Enlaza Studio y sus planes.</p></div><a class="btn btn--suave" href="#/plan">Tu plan</a></div>`;
  if (!S) return `${cab}<section class="caja"><p class="tenue">Cargando…</p></section>`;
  if (!S.es_admin) return `${cab}<section class="caja"><p>Esta sección es solo para Enlaza Studio.</p></section>`;
  const A = db.admin();
  if (!A) return `${cab}<section class="caja"><p class="tenue">Cargando los negocios y los pagos…</p></section>`;
  const nombre = id => A.negocios.find(n => n.id === id)?.nombre ?? '—';
  const pend = A.pagos.filter(p => p.estado === 'por_confirmar');
  const revisados = A.pagos.filter(p => !['por_confirmar', 'en_proceso'].includes(p.estado)).slice(0, 30);
  const C = A.cobro ?? {};
  return `${cab}
    <section class="caja"><h4>${I.reloj} Pagos por confirmar ${pend.length ? `<span class="pill pill--por">${pend.length}</span>` : ''}</h4>
      ${pend.length ? `<div class="adm-pagos">${pend.map(p => `<article class="adm-pago">
        <div class="crece"><b>${esc(nombre(p.negocio_id))}</b><small>Plan ${esc(db.nombrePlan(p.plan))}${p.meses > 1 ? ` · ${p.meses} meses` : ''} · ${METODO[p.metodo] ?? esc(p.metodo)} · ${fechaLarga(p.creado)}</small>
          <small>Referencia: ${esc(p.referencia || '—')}</small></div>
        <b class="adm-pago__monto">${dolares(p.monto)}</b>
        <div class="adm-pago__btns">${p.comprobante_ruta ? `<button type="button" class="btn btn--mini btn--suave" data-ver-pago="${esc(p.id)}">Ver comprobante</button>` : ''}
          <button type="button" class="btn btn--mini btn--tinta" data-confirmar="${esc(p.id)}">Confirmar</button>
          <button type="button" class="btn btn--mini btn--suave" data-rechazar="${esc(p.id)}">No llegó</button></div></article>`).join('')}</div>`
        : '<p class="nota">No hay pagos esperando. Cuando un negocio avise un Yappy con «Ya pagué», te llega un correo y aparece aquí. Los pagos en línea por TiloPay se confirman solos.</p>'}</section>
    <section class="caja"><h4>${I.crm} Negocios <small>${A.negocios.length}</small></h4>
      <div class="tabla-scroll"><table class="tabla"><thead><tr><th>Negocio</th><th>Plan</th><th>Estado</th><th></th></tr></thead><tbody>
      ${A.negocios.map(n => `<tr><td><span><b>${esc(n.nombre)}</b><small>${esc([n.dueno, n.correo].filter(Boolean).join(' · ') || '—')}</small></span></td>
        <td>${esc(db.nombrePlan(n.plan))}</td><td>${estadoNegocioAdmin(n)}</td>
        <td class="acciones"><button type="button" class="btn btn--mini btn--suave" data-cambiar-plan="${esc(n.id)}">Cambiar plan</button></td></tr>`).join('')}
      </tbody></table></div></section>
    <section class="caja"><h4>${I.pago} Cómo te pagan</h4>
      ${S.yappy_boton ? '<p><span class="pill pill--pagado">Botón de Yappy activo</span> Los negocios pagan desde su app y el plan se activa solo.</p>'
        : '<p><span class="pill pill--pronto">Botón de Yappy sin configurar</span> Crea el botón en Yappy Comercial con el sitio <code>https://enlazastudio.com</code> y pon en Supabase → Edge Functions → Secrets: <code>YAPPY_COMERCIO_ID</code> y <code>YAPPY_CLAVE_SECRETA</code>.</p>'}
      ${S.en_linea ? `<p><span class="pill pill--pagado">TiloPay activo</span> Los negocios pagan con tarjeta o Yappy en línea y el plan se activa solo.</p>`
        : `<p><span class="pill pill--pronto">TiloPay sin configurar</span> Cuando TiloPay verifique tu cuenta, pon en Supabase → Edge Functions → Secrets: <code>TILOPAY_API_USER</code>, <code>TILOPAY_API_PASSWORD</code> y <code>TILOPAY_KEY</code> (en el panel de TiloPay → Integraciones), y enciende Yappy en TiloPay → Métodos de pago. Mientras tanto, los negocios te pagan por Yappy a mano.</p>`}
      <form id="form-cobro" class="form-ajustes form-cobro">
        ${campo('Tu Yappy para pagos a mano (número o nombre en el directorio)', `<input name="yappy" value="${esc(C.yappy ?? '')}" maxlength="120" autocomplete="off">`)}
        ${campo('Nota para el que paga (opcional)', `<input name="nota" value="${esc(C.nota ?? '')}" maxlength="300" autocomplete="off">`)}
        <button class="btn btn--tinta">Guardar</button></form></section>
    <section class="caja"><h4>Pagos revisados</h4>${revisados.length ? `<ul class="pagos-sus">${revisados.map(p => filaPago(p, nombre(p.negocio_id))).join('')}</ul>` : '<p class="nota">Todavía no hay.</p>'}</section>`;
};
/** Abre el comprobante en otra pestaña (se abre antes de pedir el enlace, para que el navegador no la bloquee). */
async function abrirComprobantePago(id) {
  const w = window.open('', '_blank');
  const r = await db.verComprobantePago(id);
  if (r.error) { w?.close(); return aviso(r.error, true); }
  if (w) w.location = r.url; else location.href = r.url;
}
function enlazarPlan(vista) {
  if (vista !== 'plan' && vista !== 'admin') return;
  $$('[data-ver-pago]').forEach(b => b.addEventListener('click', () => abrirComprobantePago(b.dataset.verPago)));
  if (!db.suscripcion()) {
    db.cargarSuscripcion().then(r => { if (r?.error) aviso(r.error, true); else redibujar(); });
    return;
  }
  if (vista === 'plan') {
    $$('[data-plan]').forEach(b => b.addEventListener('click', () => { planElegido = b.dataset.plan; history.replaceState(null, '', `#/plan/${planElegido}`); redibujar(); }));
    $$('[data-meses]').forEach(b => b.addEventListener('click', () => { mesesElegidos = +b.dataset.meses; redibujar(); }));
    $$('[data-copiar]').forEach(b => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copiar); aviso('Copiado'); } catch (_) { aviso('No se pudo copiar. Selecciónalo y cópialo a mano.', true); }
    }));
    $$('[data-pagar]').forEach(b => b.addEventListener('click', async () => {
      const metodo = b.dataset.pagar;
      const S = db.suscripcion();
      // Yappy con su botón, o a mano si no hay TiloPay: se abre aquí mismo
      if (metodo === 'yappy' && (S?.yappy_boton || !S?.en_linea)) { yappyAbierto = !yappyAbierto; redibujar(); if (yappyAbierto) $('#pagar-yappy input')?.focus(); return; }
      if (!S?.en_linea) return;
      $$('[data-pagar]').forEach(x => { x.disabled = true; });
      b.querySelector('small').textContent = 'Abriendo la página de pago…';
      const r = await db.pagarEnLinea({ plan: planElegido, metodo, meses: mesesElegidos });
      if (r.demo) { aviso(`Demostración: aquí se abriría la página segura de TiloPay para pagar ${metodo === 'yappy' ? 'con Yappy' : 'con tarjeta'}. No se cobra nada.`); return redibujar(); }
      if (r.error || !r.url) { aviso(r.error || 'No se pudo abrir la página de pago.', true); return redibujar(); }
      location.href = r.url;
    }));
    $('#yappy-cel')?.addEventListener('input', e => { celularYappy = e.target.value; });
    $('[data-yappy-demo]')?.addEventListener('click', () => aviso('Demostración: aquí te llegaría la solicitud a tu app de Yappy. No se cobra nada.'));
    if (irAPagar && $('#pagar-yappy')) { irAPagar = false; if (matchMedia('(max-width: 860px)').matches) setTimeout(() => $('.plan-pagar')?.scrollIntoView({ block: 'start' })); }   // después de que redibujar() reponga el desplazamiento
    const botonYappy = $('#pagar-yappy btn-yappy');
    if (botonYappy) montarYappy(botonYappy, db.suscripcion().yappy_boton);
    $('#form-pago')?.addEventListener('submit', async e => {
      e.preventDefault();
      const f = new FormData(e.target), btn = $('#ya-pague'), archivo = f.get('archivo');
      if (!String(f.get('referencia') ?? '').trim() && !archivo?.size) return aviso('Escribe el número de operación o adjunta la foto del comprobante.', true);
      btn.disabled = true; btn.textContent = 'Enviando…';
      const r = await db.avisarPago({ plan: planElegido, metodo: 'yappy', referencia: String(f.get('referencia') ?? '').trim(), meses: mesesElegidos, archivo: archivo?.size ? archivo : null });
      if (r.error) { btn.disabled = false; btn.innerHTML = `${I.check} Ya pagué`; return aviso(r.error, true); }
      aviso(r.demo ? 'Demostración: así se avisa un pago. No se cobró nada.' : '¡Gracias! Recibimos tu aviso. Te escribimos por correo apenas confirmemos el pago.');
      yappyAbierto = false;
      redibujar();
    });
    return;
  }
  // administración
  if (!db.esAdminEnlaza()) return;
  if (!db.admin()) { db.cargarAdmin().then(r => { if (r?.error) aviso(r.error, true); else redibujar(); }); return; }
  const recargar = async () => { await db.cargarAdmin(); redibujar(); };
  $$('[data-confirmar]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('¿Confirmas que el dinero llegó? Se activa el plan y le avisamos por correo.')) return;
    b.disabled = true;
    const r = await db.adminConfirmar(b.dataset.confirmar);
    if (r.error) { b.disabled = false; return aviso(r.error, true); }
    aviso(`Pago confirmado: pagado hasta el ${fechaLarga(r.pagado_hasta)}.`);
    recargar();
  }));
  $$('[data-rechazar]').forEach(b => b.addEventListener('click', () => {
    const d = dialogo('No llegó el pago', campo('Motivo (le llega por correo al negocio)', '<textarea name="nota" rows="3" maxlength="300" required placeholder="Ej.: No vemos la transferencia en el banco. ¿Nos mandas la foto del comprobante?"></textarea>'), datos => {
      db.adminRechazar(b.dataset.rechazar, datos.nota).then(r => { if (r.error) return aviso(r.error, true); aviso('Listo: le avisamos al negocio.'); recargar(); });
    }, 'Avisar al negocio');
    return d;
  }));
  $$('[data-cambiar-plan]').forEach(b => b.addEventListener('click', () => {
    const n = db.admin().negocios.find(x => x.id === b.dataset.cambiarPlan);
    if (!n) return;
    const fecha = n.pagado_hasta ? new Date(n.pagado_hasta).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }) : '';
    dialogo(`Plan de ${n.nombre}`, campo('Plan', `<select name="plan">${PLAN_OPCIONES.map(([v, t]) => `<option value="${v}"${v === n.plan ? ' selected' : ''}>${t}</option>`).join('')}</select>`)
      + campo('Pagado hasta (para un plan pagado; vacío = no vence)', `<input name="pagado_hasta" type="date" value="${fecha}">`), datos => {
      db.adminPlan(n.id, datos.plan, datos.pagado_hasta).then(r => { if (r.error) return aviso(r.error, true); aviso('Plan cambiado.'); recargar(); });
    });
  }));
  $('#form-cobro')?.addEventListener('submit', async e => {
    e.preventDefault();
    const r = await db.adminCobro(Object.fromEntries(new FormData(e.target)));
    if (r.error) return aviso(r.error, true);
    aviso('Datos para cobrar guardados.');
    await db.cargarSuscripcion();
    recargar();
  });
}

const ICO_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const ICO_CEL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/><path d="M10 8.5 12 10.5l2.2-2.6"/></svg>';
const ICO_NUBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 8.6 4.7 4.7 0 0 1 17.5 18H7Z"/><path d="m10 13.5 2 2 3-3.5"/></svg>';

/** Meta cobra sus mensajes directo a cada negocio, con la tarjeta que este pone en su cuenta (Enlaza no puede
 *  ponerla por él). Pasadas las 1.000 respuestas del mes, sin tarjeta no se entregan. */
const URL_WA_ADMIN = 'https://business.facebook.com/wa/manage/home/';
const URL_WA_AYUDA = 'https://www.facebook.com/business/help/488291839463771';
function pasoTarjeta(conectado) {
  return `<div class="paso-tarjeta">
    <p class="paso-tarjeta__titulo"><b>${conectado ? 'Te falta un paso: tu tarjeta en Meta' : 'Antes de conectar: son dos cobros distintos'}</b></p>
    <div class="dos-pagos">
      <div class="dos-pagos__uno"><small>A Enlaza</small><b>Tu plan, cada mes</b><p>Ponemos un bot en tu WhatsApp que contesta solo, de día y de noche.</p></div>
      <div><small>A Meta (WhatsApp)</small><b>Solo los mensajes</b><p>No es mensualidad. Responder es gratis hasta 1.000 al mes; los recordatorios y lo que pase de ahí se cobran a tu tarjeta.</p></div>
    </div>
    <p class="dos-pagos__ojo">Sin tarjeta en Meta, esos mensajes cobrados no se entregan.</p>
    ${conectado ? `<div class="canal-aj__botones"><a class="btn btn--tinta btn--mini" href="${URL_WA_ADMIN}" target="_blank" rel="noopener">Agregar tarjeta en Meta</a></div>` : ''}
    <details class="canal-aj__mas"><summary>Cómo se agrega</summary>
      <ol>
        <li>Abre el <a href="${URL_WA_ADMIN}" target="_blank" rel="noopener">Administrador de WhatsApp</a> con el Facebook de tu negocio.</li>
        <li>En «Descripción general», toca «Agregar método de pago».</li>
        <li>Pon tu tarjeta y guarda. La guarda Meta: Enlaza no la ve.</li>
      </ol>
      <p class="nota"><a href="${URL_WA_AYUDA}" target="_blank" rel="noopener">Ayuda de Meta para agregar la tarjeta</a></p>
    </details></div>`;
}

/** Ajustes → WhatsApp: conectado, listo para conectar, o «muy pronto» (mientras la app de Meta no esté lista). */
function cajaWhatsApp(N) {
  if (db.enModoReal() && N.whatsapp_conectado) {
    return `<section class="caja caja--conectar"><h4>${I.wa} WhatsApp <span class="pill pill--pagado">Conectado</span></h4>
      <p>Tu número <b class="mono">${esc(telTexto(N.whatsapp_numero))}</b> está conectado. Los mensajes de tus clientes llegan a <a href="#/conversaciones">Conversaciones</a> y sigues usando WhatsApp en tu celular como siempre.</p>
      <p class="nota">Los recordatorios y seguimientos usan mensajes aprobados por Meta. La aprobación de cada uno tarda de minutos a unas horas.</p>
      ${pasoTarjeta(true)}
      ${metaListo() ? `<button class="btn btn--suave btn--mini" id="conectar-wa" title="Reemplaza el número conectado por otro (se abre la ventana de Meta)">${I.wa} Conectar otro número</button>
      <button class="btn btn--suave btn--mini" id="conectar-wa-api" title="El número se usa solo desde Enlaza, ya no en la app del celular">Otro número, solo con Enlaza</button>
      <p class="nota" id="nota-wa" role="status"></p>` : ''}</section>`;
  }
  const listo = db.enModoReal() && metaListo();
  const nota = listo ? 'Se abre una ventana de Meta. Ten tu celular a mano por si te pide escanear un código.'
    : db.enModoReal() ? 'Disponible muy pronto. Estamos completando la verificación oficial con Meta.'
    : 'En la demostración no se conecta un número real. Crea tu cuenta para conectar el tuyo.';
  return `<section class="caja caja--conectar"><h4>${I.wa} WhatsApp</h4>
    <p>Conecta el número de WhatsApp de tu negocio. Desde aquí saldrán los recordatorios, seguimientos y el resumen diario. Tú eliges cómo:</p>
    ${pasoTarjeta(false)}
    <div class="opciones-conectar">
      <div class="opcion-conectar opcion-conectar--app">
        <span class="opcion-conectar__etiqueta">Recomendada</span>
        <span class="opcion-conectar__icono">${ICO_CEL}</span>
        <h5>Con mi app WhatsApp Business</h5>
        <ul>
          <li>${ICO_OK}<span>Sigues usando WhatsApp en tu celular</span></li>
          <li>${ICO_OK}<span>Tu equipo también atiende desde Enlaza</span></li>
          <li>${ICO_OK}<span>Escaneas un código QR y listo</span></li>
        </ul>
        <button class="btn btn--verde" id="conectar-wa"${listo ? '' : ' disabled'}>${I.wa} Conectar con mi app</button>
      </div>
      <div class="opcion-conectar opcion-conectar--api">
        <span class="opcion-conectar__icono">${ICO_NUBE}</span>
        <h5>Solo con Enlaza <small>API de WhatsApp</small></h5>
        <ul>
          <li>${ICO_OK}<span>Ideal para un número nuevo</span></li>
          <li>${ICO_OK}<span>Todo se atiende desde Enlaza, ya no en el celular</span></li>
          <li>${ICO_OK}<span>Si el número está en la app, Meta te guía para pasarlo</span></li>
        </ul>
        <button class="btn btn--suave" id="conectar-wa-api"${listo ? '' : ' disabled'}>${I.wa} Conectar solo con Enlaza</button>
      </div>
    </div>
    <p class="nota" id="nota-wa" role="status">${nota}</p></section>`;
}

/** El código que el negocio pega en su página: una sola línea. w.js es la burbuja (js/chat-web.js) servida desde
 *  la raíz de enlazastudio.com; la clave va en la dirección para que sirva igual en Google Tag Manager. */
const SITIO = 'https://enlazastudio.com';
const SERVIDOR_ENLAZA = 'https://rwbgrlpelywslphswcfd.supabase.co';   // el que w.js trae por defecto
const claveVisible = clave => (db.enModoReal() ? clave : 'demo');
function codigoChatWeb(clave) {
  const otro = db.enModoReal() && db.urlServidor() !== SERVIDOR_ENLAZA ? ` data-servidor="${db.urlServidor()}"` : '';
  return `<script src="${SITIO}/w.js?c=${claveVisible(clave)}"${otro} async></script>`;
}
/** Lo que se le manda al programador (o a quien hizo la página) por WhatsApp o correo. */
const mensajeProgramador = codigo => `Hola, ¿me ayudas a poner el chat de Enlaza Studio en mi página? Es pegar esta línea justo antes de </body>, en todas las páginas:

${codigo}

Opciones (color, posición, abrirlo desde un botón propio, pasar el nombre del cliente): ${SITIO}/app/js/guia-api-chat.md`;

// La API del chat (función chat-web), para quien tiene programador. Los valores de ejemplo de la guía
// (js/guia-api-chat.md) se cambian por los del negocio al copiarla o descargarla.
const API_EJEMPLO = { url: 'https://PROYECTO.supabase.co', clave: 'CLAVE_DE_TU_CHAT' };
const datosApiChat = clave => (db.enModoReal() ? { url: db.urlServidor(), clave } : API_EJEMPLO);
/** Las opciones de la burbuja en JavaScript (window.EnlazaConfig y window.Enlaza). */
const ejemploJsChat = clave => `<script>
  window.EnlazaConfig = {
    color: '#167a50', posicion: 'derecha', saludo: '¡Hola! ¿En qué te ayudamos?', idioma: 'es',
    // si el cliente ya inició sesión en tu página, el negocio ve su nombre en el chat
    alListo: (Enlaza) => Enlaza.cliente({ nombre: 'Ana Pérez', telefono: '+507 6000-0000' }),
  };
</script>
<script src="${SITIO}/w.js?c=${clave}" async></script>

<!-- Abrir el chat desde un botón tuyo -->
<button onclick="Enlaza.abrir()">Escríbenos</button>`;
const ejemploApiChat = ({ url }) => `// En tu SERVIDOR (Node). El token nunca va en la página que ve el visitante.
const r = await fetch('${url}/functions/v1/chat-web', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + process.env.ENLAZA_TOKEN, 'Content-Type': 'application/json' },
  body: JSON.stringify({ accion: 'enviar', visitante: 'id-unico-de-cada-visitante', texto: 'Hola' })
});
console.log((await r.json()).mensajes);   // lo que escribió y lo que contestó el bot`;

/** Los tokens del chat de la página («Con credenciales»): null = todavía no se han pedido. */
let modoChat = 'linea', tokensChat = null, tokenNuevo = '';
function listaTokens() {
  if (!db.enModoReal()) return '<p class="nota">En la demostración no se crean tokens. Con tu cuenta, aquí aparecen.</p>';
  const nuevo = tokenNuevo ? `<div class="canal-aj__token-nuevo"><p><b>Tu token. Cópialo ahora: no se vuelve a mostrar.</b></p>
      <div class="canal-aj__copiar"><code class="mono">${esc(tokenNuevo)}</code><button type="button" class="btn btn--verde" data-copiar-token="${esc(tokenNuevo)}">Copiar</button></div></div>` : '';
  if (tokensChat === null) return `${nuevo}<p class="nota">Cargando…</p>`;
  if (!tokensChat.length) return `${nuevo}<p class="nota">Todavía no tienes tokens.</p>`;
  const fecha = f => new Date(f).toLocaleDateString('es-PA', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${nuevo}<ul class="canal-aj__tokens">${tokensChat.map(t => `<li><div><b>${esc(t.nombre)}</b><small>Termina en <code>${esc(t.fin)}</code> · creado el ${fecha(t.creada)} · ${t.usada ? `usado ${haceCuanto(t.usada)}` : 'sin usar todavía'}</small></div>
      <button type="button" class="enlace-btn" data-borrar-token="${esc(t.id)}">Borrar</button></li>`).join('')}</ul>`;
}

/** El código de Gmail para activar un reenvío, si ya llegó a Conversaciones. */
function codigoDeGmail() {
  for (const c of db.conversaciones()) {
    if (c.canal !== 'correo') continue;
    for (const m of [...(c.mensajes ?? [])].reverse()) {
      const x = /^Código para activar el reenvío de Gmail: (\d{6,12})/.exec(m.texto ?? '');
      if (x) return x[1];
    }
  }
  return '';
}
let proveedorCorreo = '';
/** «Usa el correo que ya tienes»: los pasos para reenviarlo a la dirección de Enlaza, según quién lo da. */
function reenvioCorreo(direccion) {
  const copiar = `<button type="button" class="btn btn--suave btn--mini" data-copiar="${esc(direccion)}">Copiar mi dirección de Enlaza</button>`;
  const codigo = codigoDeGmail();
  const guias = [
    ['gmail', 'Gmail', [
      'En la computadora, abre Gmail: ⚙️ → <b>Ver toda la configuración</b> → <b>Reenvío y correo POP/IMAP</b>.',
      `Toca <b>Agregar una dirección de reenvío</b> y pega tu dirección de Enlaza. ${copiar}`,
      'Gmail manda un código: <b>aparece aquí arriba</b>. Cópialo en Gmail y toca Verificar. <button type="button" class="enlace-btn" id="revisar-codigo">Buscar el código</button>',
      'Marca <b>Reenviar una copia del correo entrante</b>, deja que Gmail conserve su copia y toca <b>Guardar cambios</b>.'], ''],
    ['outlook', 'Outlook o Hotmail', [
      'Abre Outlook en la web: ⚙️ → <b>Correo</b> → <b>Reenvío</b>.',
      `Activa <b>Habilitar reenvío</b> y pega tu dirección de Enlaza. ${copiar}`,
      'Marca <b>Conservar una copia</b> y toca <b>Guardar</b>.'], 'En correos de empresa (Microsoft 365), el administrador puede tener bloqueado el reenvío.'],
    ['otro', 'Con dominio propio', [
      'En el panel de tu hosting (cPanel u otro), abre <b>Reenviadores</b>.',
      `Agrega un reenviador de tu correo hacia tu dirección de Enlaza. ${copiar}`,
      'Guarda y mándate una prueba.'], '¿No lo encuentras? Pásale tu dirección de Enlaza a quien administra tu correo.'],
  ];
  return `<div class="canal-aj__reenvio">
    <p class="canal-aj__paso"><b>¿Ya usas un correo del negocio?</b> Haz que lo que llegue ahí aparezca aquí. Tu correo sigue igual.</p>
    ${codigo ? `<div class="canal-aj__estado canal-aj__estado--ok">${I.check}<span>Tu código de Gmail: <b>${esc(codigo)}</b></span><button type="button" class="enlace-btn" data-copiar="${esc(codigo)}">Copiar</button></div>` : ''}
    <div class="canal-aj__plataformas" role="group" aria-label="Quién te da el correo">
      ${guias.map(([id, nombre]) => `<button type="button" data-proveedor="${id}" aria-pressed="${proveedorCorreo === id}">${nombre}</button>`).join('')}</div>
    ${guias.map(([id, , pasos, nota]) => `<div class="canal-aj__pasos" data-guia="${id}"${proveedorCorreo === id ? '' : ' hidden'}>
      <ol class="pasos-conectar">${pasos.map(p => `<li><span>${p}</span></li>`).join('')}</ol>${nota ? `<p class="nota">${nota}</p>` : ''}</div>`).join('')}
    <p class="nota">Respondes desde Enlaza y tu cliente recibe la respuesta desde ${esc(direccion)}. La publicidad, las listas y los avisos automáticos de quien no conoces no entran.</p>
  </div>`;
}

/** La guía para programadores con los datos del negocio. */
async function guiaApiChat(clave) {
  const r = await fetch('js/guia-api-chat.md?v=3');
  if (!r.ok) throw new Error('No se pudo cargar la guía. Revisa tu conexión.');
  const { url, clave: k } = datosApiChat(clave);
  return (await r.text()).replaceAll(API_EJEMPLO.url, url).replaceAll(API_EJEMPLO.clave, k);
}

/** El enlace directo al chat (sin página ni código): enlazastudio.com/c/?CLAVE abre el chat a pantalla completa.
 *  El de antes (app/#/chat/CLAVE, chatSuelto) sigue funcionando. */
const enlaceChat = clave => `${SITIO}/c/?${clave}`;
/** Un usuario de Telegram para sugerir: el nombre del negocio sin espacios ni acentos, terminado en «Bot». */
function usuarioSugerido(nombre) {
  const base = String(nombre || '').normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean)
    .map(w => w[0].toUpperCase() + w.slice(1)).join('').slice(0, 26);
  return (/^[A-Za-z]/.test(base) ? base : 'Chat' + base) + 'Bot';
}
const haceCuanto = iso => {
  const min = Math.round((Date.now() - new Date(iso)) / 6e4);
  return min < 2 ? 'hace un momento' : min < 60 ? `hace ${min} min` : min < 1440 ? `hace ${Math.round(min / 60)} h` : new Date(iso).toLocaleDateString('es-PA', { day: 'numeric', month: 'short' });
};
const botonCopiar = (texto, etiqueta = 'Copiar') => `<button type="button" class="btn btn--suave btn--mini" data-copiar="${esc(texto)}">${etiqueta}</button>`;

// Dónde pegar el código del chat según la plataforma de la página (los nombres de los menús pueden cambiar un poco)
let plataformaChat = '';
const PLATAFORMAS = [
  ['wordpress', 'WordPress', ['En tu panel de WordPress, ve a <b>Plugins → Añadir nuevo</b> e instala el plugin gratis <b>WPCode</b>.',
    'Entra a <b>Code Snippets → Header &amp; Footer</b> (o «Cabecera y pie de página»).', 'Pega el código en <b>Footer</b> (pie de página) y toca <b>Guardar</b>.'],
    'En WordPress.com necesitas un plan que permita instalar plugins.'],
  ['wix', 'Wix', ['En el panel de tu sitio, ve a <b>Configuración</b> y busca <b>Código personalizado</b> (en «Avanzado»).',
    'Toca <b>+ Agregar código personalizado</b> y pega el código.', 'Elige <b>Todas las páginas</b>, ubicación <b>Cuerpo: final</b>, y toca <b>Aplicar</b>.'],
    'Wix pide un plan Premium con tu dominio conectado.'],
  ['shopify', 'Shopify', ['En Shopify, ve a <b>Tienda online → Temas</b>; en tu tema toca <b>⋯ → Editar código</b>.',
    'Abre el archivo <b>theme.liquid</b> (en «Layout»).', 'Pega el código justo antes de <code>&lt;/body&gt;</code> y toca <b>Guardar</b>.'], ''],
  ['squarespace', 'Squarespace', ['Ve a <b>Configuración → Avanzado → Inyección de código</b> (en algunos planes: «Desarrollador»).',
    'Pega el código en <b>Pie de página</b> y toca <b>Guardar</b>.'], 'Necesita un plan de pago de Squarespace.'],
  ['gtm', 'Google Tag Manager', ['En Tag Manager, ve a <b>Etiquetas → Nueva</b>.',
    'En <b>Configuración de la etiqueta</b> elige <b>HTML personalizado</b> y pega el código.',
    'En <b>Activación</b> elige <b>All Pages</b> (todas las páginas), guarda y toca <b>Enviar → Publicar</b>.'], ''],
  ['html', 'HTML propio', ['Abre el archivo de tu página (por ejemplo <b>index.html</b>).',
    'Pega el código justo antes de <code>&lt;/body&gt;</code>. Si tienes varias páginas, en todas (o en la plantilla que comparten).',
    'Sube los cambios a tu hosting.'], ''],
  ['otra', 'Me la hizo alguien', null, ''],
];

/** Ajustes → Canales: una tarjeta por canal (estado y un botón); el botón abre la ventana con los pasos de ese canal. */
const ORDEN_CANALES = ['whatsapp', 'web', 'telegram', 'instagram', 'messenger', 'correo'];
const DESC_CANAL = {
  whatsapp: 'Tu número de siempre: lo sigues usando en tu celular.',
  web: 'Una burbuja de chat en tu página, o un enlace directo.',
  telegram: 'Un bot de Telegram con el nombre de tu negocio.',
  instagram: 'Los mensajes directos de tu Instagram.',
  messenger: 'Los mensajes de tu página de Facebook.',
  correo: 'El correo que ya usas (Gmail o tu dominio), en la misma bandeja.',
};
// Instagram y Messenger salen como «Próximamente» hasta que Meta los apruebe (dueño, 2026-12-24). La cuenta «Meta
// Review» es la excepción: el revisor tiene que poder tocar «Conectar» en Messenger o rechazan la solicitud.
const CUENTA_REVISOR_META = 'e1c6ffe9-b65a-4367-bad2-83ec2639a1a9';
const abiertoMeta = id => id === 'messenger' && db.enModoReal() && db.negocio().id === CUENTA_REVISOR_META;
/** El estado de un canal para su tarjeta: pill (texto y tono), detalle y botón. */
function estadoCanal(id) {
  const N = db.negocio(), real = db.enModoReal();
  if (db.CANALES[id].pronto) return { pill: ['Próximamente', 'pronto'], detalle: DESC_CANAL[id], boton: null };
  if (db.CANALES[id].meta) {
    const c = db.canalNegocio(id);
    if (real && c?.activo) return { pill: ['Conectado', 'ok'], detalle: c.nombre || 'Tu cuenta está conectada.', boton: ['Administrar', 'suave'] };
    if (!abiertoMeta(id)) return { pill: ['Próximamente', 'pronto'], detalle: DESC_CANAL[id], boton: null };
    // sin la configuración de la app de Meta todavía no se puede conectar
    if (!mensajesListo(id)) return { pill: ['Muy pronto', 'pronto'], detalle: DESC_CANAL[id], boton: real ? null : ['Conectar', 'verde'] };
    return { pill: ['Sin conectar', ''], detalle: DESC_CANAL[id], boton: ['Conectar', 'verde'] };
  }
  if (id === 'whatsapp') {
    return N.whatsapp_conectado
      ? { pill: ['Conectado', 'ok'], detalle: N.whatsapp_numero ? telTexto(N.whatsapp_numero) : 'Tu número está conectado.', boton: ['Administrar', 'suave'] }
      : { pill: real && !metaListo() ? ['Muy pronto', 'pronto'] : ['Sin conectar', ''], detalle: DESC_CANAL[id], boton: ['Conectar', 'verde'] };
  }
  if (id === 'web') {
    const w = db.canalNegocio('web');
    if (!w) return { pill: ['Sin conectar', ''], detalle: DESC_CANAL[id], boton: ['Conectar', 'verde'] };
    if (!w.activo) return { pill: ['Apagado', ''], detalle: 'La burbuja no aparece en tu página.', boton: ['Encender', 'verde'] };
    const visto = w.ajustes?.visto;
    return visto ? { pill: ['En tu página', 'ok'], detalle: `${visto.host} · ${haceCuanto(visto.fecha)}`, boton: ['Administrar', 'suave'] }
      : { pill: ['Falta pegarlo', 'aviso'], detalle: 'Encendido: falta ponerlo en tu página (o usa tu enlace).', boton: ['Ver los pasos', 'tinta'] };
  }
  if (id === 'correo') {
    const c = db.canalNegocio('correo');
    if (!db.permiteCorreo()) return { pill: ['Plan Acompañado', 'pronto'], detalle: 'Tus clientes te escriben a tu correo y lo respondes aquí.', boton: ['Ver cómo', 'suave'] };
    const fallo = c?.activo && c.ajustes?.propio && c.ajustes.error;
    if (fallo) return fallo === 'clave' ? { pill: ['Revisar clave', 'aviso'], detalle: `${c.nombre}: tu clave dejó de servir.`, boton: ['Arreglar', 'tinta'] }
      : { pill: ['Sin conexión', 'aviso'], detalle: `${c.nombre}: no pudimos revisarlo.`, boton: ['Ver', 'tinta'] };
    if (c?.activo) return { pill: ['Conectado', 'ok'], detalle: c.nombre || 'Tu dirección está lista.', boton: ['Administrar', 'suave'] };
    return { pill: [c ? 'Apagado' : 'Sin conectar', ''], detalle: c ? 'Los correos no llegan a Conversaciones.' : DESC_CANAL[id], boton: [c ? 'Encender' : 'Conectar', 'verde'] };
  }
  const tg = db.canalNegocio('telegram');
  return tg?.activo ? { pill: ['Conectado', 'ok'], detalle: tg.nombre || 'Tu bot está conectado.', boton: ['Administrar', 'suave'] }
    : { pill: ['Sin conectar', ''], detalle: DESC_CANAL[id], boton: ['Conectar', 'verde'] };
}
/** La pestaña Canales: WhatsApp en grande, los demás en filas y lo que todavía no abre en una tira aparte. */
function tarjetasCanales() {
  const lista = ORDEN_CANALES.map(id => ({ k: { id, ...db.CANALES[id] }, e: estadoCanal(id) }));
  const pill = e => `<span class="pill aj-pill${e.pill[1] ? ' aj-pill--' + e.pill[1] : ''}">${e.pill[0]}</span>`;
  const boton = (k, e, extra = '') => `<button type="button" class="btn ${extra} btn--${e.boton[1]}" data-abrir-canal="${k.id}">${e.boton[0]}${extra && e.boton[0] === 'Conectar' ? ' ' + esc(k.nombre) : ''}</button>`;
  const wa = lista.find(c => c.k.id === 'whatsapp');
  const filas = lista.filter(c => c !== wa && c.e.boton);
  const pronto = lista.filter(c => c !== wa && !c.e.boton);
  return `<div class="aj-canales">
      <article class="aj-wa">
        <div class="aj-wa__cab">${marcaCanal(wa.k, 'canal-marca--grande')}${pill(wa.e)}</div>
        <h3>${esc(wa.k.nombre)}</h3><p>${esc(wa.e.detalle)}</p>
        <div class="aj-wa__chat" aria-hidden="true"><span>¿Tienen cupo hoy?</span><span class="aj-wa__bot">¡Hola! Sí. ¿A qué hora te queda bien?</span></div>
        ${wa.e.boton ? boton(wa.k, wa.e, 'aj-wa__btn') : ''}
      </article>
      <div class="aj-filas">
        ${filas.map(({ k, e }) => `<article class="aj-fila">${marcaCanal(k, 'canal-marca--grande')}
          <div class="aj-fila__txt"><b>${esc(k.nombre)}</b><p>${esc(e.detalle)}</p></div>${pill(e)}${boton(k, e, '')}</article>`).join('')}
        ${pronto.length ? `<div class="aj-pronto">
          <span class="aj-pronto__marcas">${pronto.map(c => marcaCanal(c.k, 'canal-marca--grande')).join('')}</span>
          <p><b>${pronto.map(c => esc(c.k.nombre)).join(' y ')}: próximamente.</b> ${pronto.length > 1 ? 'Se conectan' : 'Se conecta'} con tu Facebook. ${pronto.some(c => c.k.id === 'messenger') ? `Messenger está en revisión de Meta${pronto.length > 1 ? '; Instagram viene después' : ''}.` : 'Viene después de Messenger.'} Te avisamos.</p></div>` : ''}
      </div>
      <p class="aj-pie">${I.chat} Todo lo que te escriban llega a Conversaciones, con el mismo bot y la misma ficha del cliente.</p>
    </div>`;
}

/** Lo que va en la ventana del chat de la página (encendido: estado, pasos, código, enlace y opciones). */
function contenidoWeb() {
  const real = db.enModoReal();
  const web = db.canalNegocio('web');
  const aj = web?.ajustes ?? {};
  if (!web?.activo) {
    return `<p>Una burbuja de chat en tu página. Lo que te escriban llega a Conversaciones y el bot contesta igual que en WhatsApp.</p>
      <button type="button" class="btn btn--verde" id="activar-chat"${real ? '' : ' disabled'}>${I.globo} ${web ? 'Encender el chat' : 'Crear mi chat'}</button>
      ${real ? '' : '<p class="nota">En la demostración no se crea un chat real.</p>'}`;
  }
  const codigo = codigoChatWeb(web.clave_publica);
  const enlace = enlaceChat(real ? web.clave_publica : 'demo');
  const instalado = aj.visto?.host
    ? `<p class="canal-aj__estado canal-aj__estado--ok">${I.check}<span>Ya está en tu página <b>${esc(aj.visto.host)}</b> · ${haceCuanto(aj.visto.fecha)}</span></p>`
    : `<p class="canal-aj__estado">${I.reloj}<span>Todavía no lo vemos en tu página. Cuando lo pegues, abre tu página una vez y aquí aparece la palomita.</span>
        ${real ? '<button type="button" class="enlace-btn" id="revisar-chat">Ya lo pegué, revisar</button>' : ''}</p>`;
  const pasos = PLATAFORMAS.map(([id, , lista, nota]) => `<div class="canal-aj__pasos" data-pasos="${id}"${plataformaChat === id ? '' : ' hidden'}>
      ${lista ? `<ol class="pasos-conectar">${lista.map(p => `<li><span>${p}</span></li>`).join('')}</ol>${nota ? `<p class="nota">${nota}</p>` : ''}`
        : '<p>Mándale la línea a quien te hizo la página con los botones de arriba (WhatsApp o correo). Solo tiene que pegarla antes de <code>&lt;/body&gt;</code>.</p>'}
    </div>`).join('');
  const msj = mensajeProgramador(codigo);
  const api = datosApiChat(web.clave_publica);
  return `<div class="canal-aj__modos" role="group" aria-label="Cómo conectarlo">
      <button type="button" data-modo-chat="linea" aria-pressed="${modoChat === 'linea'}"><b>Pegar una línea</b><span>La burbuja lista, sin programador</span></button>
      <button type="button" data-modo-chat="llave" aria-pressed="${modoChat === 'llave'}"><b>Con credenciales</b><span>Para tu programador, con token secreto</span></button></div>
    <div data-modo="linea"${modoChat === 'linea' ? '' : ' hidden'}>${instalado}
    <div class="canal-aj__linea">
      <p class="canal-aj__paso"><b>1.</b> Copia esta línea${real ? '' : ' (en la demostración es un ejemplo)'}:</p>
      <div class="canal-aj__copiar"><code class="mono" id="codigo-chat">${esc(codigo)}</code>
        <button type="button" class="btn btn--verde" id="copiar-chat">Copiar</button></div>
      <div class="canal-aj__botones">
        <a class="btn btn--suave btn--mini" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msj)}">${I.wa} Mandársela a mi programador</a>
        <a class="btn btn--suave btn--mini" href="mailto:?subject=${encodeURIComponent('Chat de Enlaza Studio para la página')}&amp;body=${encodeURIComponent(msj)}">Por correo</a>
        <button type="button" class="btn btn--suave btn--mini" id="probar-chat" title="La burbuja aparece abajo a la derecha, como la verán tus clientes">Probarlo aquí</button>
      </div>
    </div>
    <div class="ventana-canal__paso"><p class="canal-aj__paso"><b>2.</b> Pégala en tu página, antes de <code>&lt;/body&gt;</code>. ¿Con qué está hecha?</p>
      <div class="canal-aj__plataformas" role="group" aria-label="Con qué está hecha tu página">
        ${PLATAFORMAS.map(([id, nombre]) => `<button type="button" data-plataforma="${id}" aria-pressed="${plataformaChat === id}">${esc(nombre)}</button>`).join('')}
      </div>${pasos}</div>
    <div class="canal-aj__enlace">
      <p><b>¿No tienes página o no te deja pegar código?</b> Tu chat también tiene su propio enlace. Ponlo en tu Instagram, en Google, en tus tarjetas o en un código QR.</p>
      <code class="mono">${esc(enlace)}</code>
      <div class="canal-aj__botones">${botonCopiar(enlace, 'Copiar el enlace')}<a class="btn btn--suave btn--mini" href="${esc(enlace)}" target="_blank" rel="noopener">Abrir</a></div>
    </div>
    ${real ? `<details class="canal-aj__mas"><summary>Más opciones</summary><form id="form-chat-web" class="form-ajustes">
      ${campo('Mensaje de bienvenida', `<input name="bienvenida" maxlength="300" value="${esc(aj.bienvenida || '')}" placeholder="¡Hola! 👋 Escríbenos y te respondemos por aquí.">`)}
      ${campo('Solo en estas páginas (opcional)', `<input name="dominios" value="${esc((aj.dominios || []).join(', '))}" placeholder="minegocio.com">`)}
      <p class="nota">Con tu dominio puesto, el chat solo funciona en tu página (nadie lo puede copiar en otra). Tu enlace directo sigue funcionando.</p>
      <div class="canal-aj__botones"><button class="btn btn--tinta btn--mini">Guardar</button><button type="button" class="btn btn--suave btn--mini" id="apagar-chat">Apagar el chat</button></div></form></details>` : ''}
    <details class="canal-aj__mas" id="api-chat"><summary>Cambiar cómo se ve la burbuja (para programadores)</summary>
      <p class="tenue">Color, posición, saludo, idioma, abrirla desde un botón propio (<code>Enlaza.abrir()</code>) y pasar los datos del cliente (<code>Enlaza.cliente()</code>).</p>
      <textarea class="canal-aj__codigo mono" id="ejemplo-js" readonly rows="8" aria-label="Ejemplo de las opciones de la burbuja">${esc(ejemploJsChat(claveVisible(web.clave_publica)))}</textarea>
      <div class="canal-aj__botones"><button type="button" class="btn btn--suave btn--mini" id="copiar-js">Copiar el ejemplo</button></div></details>
    </div>
    <div data-modo="llave"${modoChat === 'llave' ? '' : ' hidden'}>
      <p>Tu programador arma el chat con el diseño de tu página y <b>su servidor</b> habla con Enlaza. Los mensajes llegan a Conversaciones y el bot contesta igual.</p>
      <dl class="canal-aj__datos"><div><dt>Dirección</dt><dd><code class="mono">${esc(api.url)}/functions/v1/chat-web</code></dd></div></dl>
      <div id="tokens-chat">${listaTokens()}</div>
      <form id="form-token" class="canal-aj__llave"><input name="nombre" maxlength="40" autocomplete="off" aria-label="Nombre del token" placeholder="Nombre, por ejemplo: Mi tienda"${real ? '' : ' disabled'}>
        <button class="btn btn--verde btn--mini"${real ? '' : ' disabled'}>Generar token</button></form>
      <p class="nota" id="nota-token" role="status">El token es como una contraseña: se guarda en el servidor, nunca en el código de la página. Si se filtra, bórralo y genera otro.</p>
      <textarea class="canal-aj__codigo mono" id="ejemplo-api" readonly rows="8" aria-label="Ejemplo de la conexión con token">${esc(ejemploApiChat(api))}</textarea>
      <div class="canal-aj__botones">
        <button type="button" class="btn btn--tinta btn--mini" id="copiar-guia" title="La guía completa, para mandársela a tu programador">Copiar la guía para tu programador</button>
        <button type="button" class="btn btn--suave btn--mini" id="descargar-guia">Descargar la guía</button>
        <button type="button" class="btn btn--suave btn--mini" id="copiar-ejemplo">Copiar el ejemplo</button>
      </div></div>`;
}

/** Lo que va en la ventana de Telegram: los pasos para crear el bot, o el bot conectado con su enlace. */
function contenidoTelegram() {
  const real = db.enModoReal(), N = db.negocio();
  const tg = db.canalNegocio('telegram');
  const usuario = /^@\w+$/.test(tg?.nombre || '') ? tg.nombre.slice(1) : '';
  const sugerido = usuarioSugerido(N.nombre);
  const nota = real ? '<p class="nota" id="nota-tg" role="status"></p>' : '<p class="nota">En la demostración no se conecta un bot real. Crea tu cuenta para conectar el tuyo.</p>';
  if (tg?.activo) {
    return `<p>Tu bot <b>${esc(tg.nombre || '')}</b> está conectado. Lo que le escriban llega a Conversaciones y el bot contesta con tu menú.</p>
      ${usuario ? `<div class="canal-aj__enlace"><p><b>Tu enlace de Telegram.</b> Ponlo en tu Instagram o en tu página para que te escriban por ahí.</p>
        <code class="mono">t.me/${esc(usuario)}</code>
        <div class="canal-aj__botones">${botonCopiar(`https://t.me/${usuario}`, 'Copiar el enlace')}${real ? `<a class="btn btn--suave btn--mini" href="https://t.me/${esc(usuario)}" target="_blank" rel="noopener">Abrir en Telegram</a>` : ''}</div></div>` : ''}
      ${real ? '<div class="canal-aj__botones"><button type="button" class="btn btn--suave btn--mini" id="desconectar-tg">Desconectar</button></div>' : ''}${nota}`;
  }
  return `<p>Tus clientes te escriben a un bot de Telegram con el nombre de tu negocio. Se hace en 2 minutos desde tu celular:</p>
    <ol class="pasos-conectar pasos-tg">
      <li><span>Abre <b>@BotFather</b> en Telegram (el oficial, con la palomita azul). En la computadora, si no tienes la app de Telegram, usa Telegram Web.</span>
        <span class="pasos-tg__botones"><a class="btn btn--suave btn--mini" href="https://t.me/BotFather" target="_blank" rel="noopener">En la app</a><a class="btn btn--suave btn--mini" href="https://web.telegram.org/k/#@BotFather" target="_blank" rel="noopener">En Telegram Web</a></span></li>
      <li><span>Mándale este mensaje: <code>/newbot</code></span>${botonCopiar('/newbot')}</li>
      <li><span>Te pide un nombre. Escribe el de tu negocio: <b>${esc(N.nombre)}</b></span>${botonCopiar(N.nombre)}</li>
      <li><span>Te pide un usuario que termine en «bot», por ejemplo <code>${esc(sugerido)}</code>. Si ya existe, agrégale un número.</span>${botonCopiar(sugerido)}</li>
      <li><span>Te responde con un mensaje largo. <b>Cópialo entero</b> y pégalo aquí:</span></li>
    </ol>
    <form id="form-tg" class="canal-aj__token"><textarea name="token" rows="3" autocomplete="off" spellcheck="false" placeholder="Pega aquí el mensaje de @BotFather" aria-label="Mensaje de @BotFather con el token de tu bot"${real ? ' required' : ' disabled'}></textarea>
      <button class="btn btn--verde btn--mini"${real ? '' : ' disabled'}>${I.tg} Conectar</button></form>${nota}`;
}

/** El usuario sugerido para la dirección de correo («Farmhouse Panamá» → «farmhousepanama»), como en el servidor. */
const usuarioCorreo = nombre => String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 30);

/** Lo que va en la ventana de Correo: crear la dirección del negocio, o la dirección con cómo usarla. */
/** «Tu propio correo»: null = escribir la dirección; { correo, tipo } = escribir la clave. */
let correoPropio = null;
const SIN_CLAVE = { microsoft: 'Outlook, Hotmail y Microsoft 365', icloud: 'iCloud' };
const CLAVES_APP = {
  gmail: {
    quien: 'Google', boton: 'Abrir Google y crear la clave',
    // authuser: Google abre de una vez en esa cuenta, si ya tiene la sesión iniciada
    url: correo => `https://myaccount.google.com/apppasswords?authuser=${encodeURIComponent(correo)}`,
    pasos: correo => [`En la página de Google, mira el círculo de arriba a la derecha: tiene que ser <b>${esc(correo)}</b>. Si es otra cuenta, tócalo y cámbiala.`,
      'En <b>Nombre de la app</b> («App name») escribe <b>Enlaza</b> y toca <b>Crear</b> («Create»).',
      'Google te muestra <b>16 letras</b>. Cópialas: solo se ven esa vez.',
      'Vuelve aquí, pégalas abajo y toca <b>Conectar</b>.'],
    ayuda: '¿Google dice que esa opción no está disponible? Primero activa la <a href="https://myaccount.google.com/signinoptions/two-step-verification" target="_blank" rel="noopener">verificación en dos pasos</a>.',
  },
  yahoo: {
    quien: 'Yahoo', boton: 'Abrir Yahoo y crear la clave',
    url: () => 'https://login.yahoo.com/account/security',
    pasos: correo => [`Entra con <b>${esc(correo)}</b>, no con otra cuenta.`,
      'En la seguridad de la cuenta, busca <b>Generar contraseña de aplicación</b> y ponle de nombre <b>Enlaza</b>.',
      'Copia la clave que te muestra: solo se ve esa vez.',
      'Vuelve aquí, pégala abajo y toca <b>Conectar</b>.'],
    ayuda: '',
  },
};
function pasosCorreoPropio() {
  const real = db.enModoReal(), c = db.canalNegocio('correo');
  if (!correoPropio) {
    return `<form id="form-correo-1" class="canal-aj__propio">
      <label>Tu correo<input type="email" name="correo" placeholder="ventas@tunegocio.com" maxlength="254" autocomplete="email" spellcheck="false" required></label>
      <button class="btn btn--verde btn--mini">Continuar</button></form>`;
  }
  const { correo, tipo } = correoPropio, app = CLAVES_APP[tipo];
  // cambiando la clave del correo ya conectado no se cambia de dirección
  const cambiando = c?.activo && c.ajustes?.propio;
  const quien = `<div class="canal-aj__quien"><b>${esc(correo)}</b>${cambiando ? '' : '<button type="button" class="enlace-btn" data-otro-correo>Cambiar</button>'}</div>`;
  if (SIN_CLAVE[tipo]) return `${quien}<p>${SIN_CLAVE[tipo]} todavía no se puede conectar así. Usa la otra forma, aquí abajo: una dirección de Enlaza y reenvío desde tu correo.</p>`;
  return `${quien}
    ${app ? `<p>${app.quien} no deja usar tu contraseña de siempre: hay que crear una <b>clave de aplicación</b>. Toma un minuto.</p>
      <div class="canal-aj__estado"><span>Créala en la cuenta <b>${esc(correo)}</b>, la misma que escribiste. Con la clave de otra cuenta no funciona.</span></div>
      <a class="btn btn--tinta btn--mini" href="${esc(app.url(correo))}" target="_blank" rel="noopener">${app.boton} ↗</a>
      <ol class="pasos-conectar">${app.pasos(correo).map(p => `<li><span>${p}</span></li>`).join('')}</ol>
      ${app.ayuda ? `<p class="nota canal-aj__ayuda">${app.ayuda}</p>` : ''}` : '<p>Escribe la contraseña con la que entras a ese correo.</p>'}
    <form id="form-correo-2" class="canal-aj__propio">
      <label>${app ? 'Clave de aplicación' : 'Contraseña del correo'}<input type="password" name="clave" autocomplete="new-password" required${real ? '' : ' disabled'}></label>
      <button class="btn btn--verde btn--mini"${real ? '' : ' disabled'}>Conectar</button>
      ${app ? '' : `<details><summary>¿No conecta? Escribe el servidor</summary><label>Servidor de correo<input name="servidor" placeholder="mail.tunegocio.com" maxlength="120" autocomplete="off" spellcheck="false"></label></details>`}
    </form>
    <p class="nota" id="nota-propio" role="status"></p>
    <p class="nota">Se guarda cifrada y solo se usa para leer y enviar tus correos. Puedes desconectarlo cuando quieras.${c?.activo && !c.ajustes?.propio ? ' Al conectarlo, tu dirección de Enlaza deja de recibir.' : ''}</p>`;
}

function contenidoCorreo() {
  const real = db.enModoReal(), N = db.negocio(), c = db.canalNegocio('correo');
  if (!db.permiteCorreo()) {
    return `<p>Con el correo del negocio, lo que tus clientes te escriben por correo llega a Conversaciones como un chat más, y lo respondes desde aquí.</p>
      <p class="canal-aj__paso"><b>Está en el plan Acompañado ($89 al mes).</b> Incluye todo lo del plan Negocio, tu correo en Enlaza y te dejamos todo armado.</p>
      <div class="canal-aj__botones"><a class="btn btn--verde btn--mini" target="_blank" rel="noopener" href="https://wa.me/50765523134?text=${encodeURIComponent('Hola, quiero pasar al plan Acompañado para tener el correo del negocio en Enlaza.')}">${I.wa} Quiero el plan Acompañado</a></div>`;
  }
  // su propio correo, ya conectado
  if (c?.activo && c.ajustes?.propio) {
    const fallo = c.ajustes.error;
    if (fallo === 'clave') correoPropio = { correo: c.nombre, tipo: c.ajustes.tipo };
    return `${fallo ? `<div class="canal-aj__estado"><span>${fallo === 'clave' ? '<b>Tu clave dejó de servir</b> (¿la cambiaste?). Escribe la nueva aquí abajo: lo que llegó mientras tanto entra también.' : 'En la última revisión no pudimos llegar a tu servidor de correo. Lo intentamos cada minuto.'}</span></div>`
      : `<div class="canal-aj__estado canal-aj__estado--ok">${I.check}<span>Conectado: <b>${esc(c.nombre)}</b></span></div>`}
      ${fallo === 'clave' ? `<div id="correo-propio">${pasosCorreoPropio()}</div>` : ''}
      <p>Los correos que te lleguen desde ahora salen en Conversaciones en 1 o 2 minutos. Respondes desde ahí y salen desde <b>${esc(c.nombre)}</b>.</p>
      <p class="nota">La publicidad y los avisos automáticos de quien no conoces (recibos, bancos) no entran: se quedan en tu correo.</p>
      <label class="canal-aj__bot"><input type="checkbox" id="bot-correo"${c.ajustes.bot ? ' checked' : ''}><span><b>Que el bot conteste los correos</b><small>Apagado, contestas tú. Encendido, responde a todo el que te escriba, también a proveedores.</small></span></label>
      <div class="canal-aj__botones"><button type="button" class="btn btn--suave btn--mini" id="apagar-correo" data-propio="1">Desconectar</button></div>`;
  }
  const nota = real ? '<p class="nota" id="nota-correo" role="status"></p>' : '';
  const usuario = c?.nombre?.split('@')[0] || usuarioCorreo(N.nombre) || 'minegocio';
  const formulario = (boton, ayuda) => `<form id="form-correo" class="canal-aj__correo">
      <label class="canal-aj__dir"><input name="usuario" value="${esc(usuario)}" maxlength="40" autocomplete="off" spellcheck="false" aria-label="Tu dirección de Enlaza"${real ? ' required' : ' disabled'}><span>@${db.DOMINIO_CORREO}</span></label>
      <button class="btn btn--suave btn--mini"${real ? '' : ' disabled'}>${boton}</button></form>
    <p class="nota">${ayuda}</p>`;
  // la otra forma: una dirección de Enlaza (para Outlook, o si no quiere poner una clave)
  const enlaza = c?.activo ? `<p>Lo que te escriban a <b>${esc(c.nombre)}</b> llega a Conversaciones.</p>
      <label class="canal-aj__bot"><input type="checkbox" id="bot-correo"${c.ajustes?.bot ? ' checked' : ''}><span><b>Que el bot conteste los correos</b><small>Apagado, contestas tú. Encendido, responde a todo el que te escriba, también a proveedores.</small></span></label>
      <div class="canal-aj__enlace"><code class="mono">${esc(c.nombre)}</code>
        <div class="canal-aj__botones">${botonCopiar(c.nombre, 'Copiar la dirección')}<a class="btn btn--suave btn--mini" href="mailto:${esc(c.nombre)}?subject=${encodeURIComponent('Prueba de Enlaza')}">Escribirme una prueba</a></div></div>
      ${reenvioCorreo(c.nombre)}
      ${real ? `<p class="canal-aj__paso"><b>Cambiar la dirección</b></p>${formulario('Guardar', 'Ojo: la dirección de antes deja de recibir correos.')}
        <div class="canal-aj__botones"><button type="button" class="btn btn--suave btn--mini" id="apagar-correo">Apagar el correo</button></div>` : ''}`
    : `<p>Te creamos una dirección en Enlaza. La puedes dar a tus clientes o reenviar ahí el correo que ya usas.</p>
      ${formulario(`${I.correo} ${c ? 'Encender' : 'Crear dirección'}`, 'Solo letras, números, punto o guion.')}`;
  return `<p>Conecta <b>el correo que ya usas</b> (Gmail o el de tu dominio). Lo que te escriban llega a Conversaciones y respondes desde ahí, con tu mismo correo.</p>
    <div id="correo-propio">${pasosCorreoPropio()}</div>
    <details class="canal-aj__mas"${c?.activo ? ' open' : ''}><summary>${c?.activo ? 'Tu dirección de Enlaza' : 'Otra forma: reenvío (sirve con Outlook)'}</summary>${enlaza}</details>
    ${real ? nota : '<p class="nota">En la demostración no se conecta un correo real. Crea tu cuenta para conectar el tuyo.</p>'}`;
}

/** Lo que va en la ventana de Messenger o Instagram: requisitos y «Conectar con Facebook», o la cuenta conectada. */
function contenidoMeta(id) {
  const real = db.enModoReal(), c = db.canalNegocio(id), esIg = id === 'instagram';
  const nota = '<p class="nota" id="nota-meta" role="status"></p>';
  if (c?.activo) {
    return `<p>${esIg ? `Tu Instagram <b>${esc(c.nombre || '')}</b>` : `Tu página <b>${esc(c.nombre || '')}</b>`} está conectad${esIg ? 'o' : 'a'}. Lo que te escriban llega a Conversaciones y el bot contesta con tu menú.</p>
      <p class="nota">Por reglas de Meta, puedes responder hasta 24 h después del último mensaje del cliente.${c.ajustes?.pagina_nombre && esIg ? ` Página de Facebook vinculada: ${esc(c.ajustes.pagina_nombre)}.` : ''}</p>
      ${real ? `<div class="canal-aj__botones"><button type="button" class="btn btn--suave btn--mini" id="desconectar-meta" data-canal="${id}">Desconectar</button></div>${nota}`
        : '<p class="nota">En la demostración no se conecta una cuenta real.</p>'}`;
  }
  const requisitos = esIg
    ? ['Tu Instagram es <b>profesional</b> (de empresa o creador). Se cambia en la app de Instagram: Configuración → Tipo de cuenta.',
      'Está <b>vinculado a la página de Facebook</b> de tu negocio.',
      'En Instagram, <b>Configuración → Mensajes → Herramientas conectadas</b>: activa «Permitir acceso a los mensajes».']
    : ['Tu negocio tiene una <b>página de Facebook</b> y tú eres administrador.', 'Tienes a mano tu Facebook para entrar.'];
  const listo = mensajesListo(id);
  return `<p>${esIg ? 'Los mensajes directos de tu Instagram' : 'Los mensajes de tu página de Facebook'} llegan a Conversaciones, el bot contesta con tu menú y respondes desde aquí.</p>
    <p class="canal-aj__paso"><b>Antes de empezar, revisa:</b></p>
    <ol class="pasos-conectar">${requisitos.map(x => `<li><span>${x}</span></li>`).join('')}</ol>
    <p class="canal-aj__paso">Después tocas el botón, entras con tu Facebook en la ventana oficial de Meta y marcas tu página${esIg ? ' y tu Instagram' : ' (solo la página: no te pide Instagram)'}.</p>
    <div class="canal-aj__botones"><button type="button" class="btn btn--verde" id="conectar-meta" data-canal="${id}"${real && listo ? '' : ' disabled'}>${I[db.CANALES[id].ico]} Conectar con Facebook</button></div>
    <div id="elegir-pagina"></div>
    ${!real ? '<p class="nota">En la demostración no se conecta una cuenta real.</p>' : !listo ? '<p class="nota">Muy pronto: estamos terminando la configuración con Meta.</p>' : nota}`;
}

/** Abre la ventana de un canal con sus pasos. */
function abrirCanal(id) {
  document.querySelector('dialog.ventana-canal')?.remove();
  tokenNuevo = ''; tokensChat = null; correoPropio = null;
  const k = { id, ...db.CANALES[id] };
  const titulo = { whatsapp: 'Conectar WhatsApp', web: 'Chat de tu página web', telegram: 'Conectar Telegram', instagram: 'Conectar Instagram', messenger: 'Conectar Messenger', correo: 'Correo del negocio' }[id] || k.nombre;
  const contenido = id === 'whatsapp' ? cajaWhatsApp(db.negocio()) : id === 'web' ? contenidoWeb() : id === 'correo' ? contenidoCorreo() : k.meta ? contenidoMeta(id) : contenidoTelegram();
  const d = document.createElement('dialog');
  d.className = `dialogo ventana-canal ventana-canal--${id}`;
  d.setAttribute('aria-label', titulo);
  d.innerHTML = `<div class="ventana-canal__marco"><header class="ventana-canal__cab">${marcaCanal(k, 'canal-marca--grande')}<h3>${esc(titulo)}</h3>
      <button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="ventana-canal__cuerpo">${contenido}</div></div>`;
  document.body.append(d);
  d.showModal();
  d.querySelector('[data-cerrar]').addEventListener('click', () => d.close());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });   // tocar fuera la cierra
  d.addEventListener('close', () => d.remove());
  enlazarCanales(d);
}

/** Los botones de las tarjetas y de la ventana de cada canal (raiz: la página o la ventana abierta). */
function enlazarCanales(raiz) {
  const q = s => raiz.querySelector(s), qq = s => [...raiz.querySelectorAll(s)];
  const ventana = raiz instanceof HTMLDialogElement ? raiz : null;
  qq('[data-abrir-canal]').forEach(b => b.addEventListener('click', async () => {
    const id = b.dataset.abrirCanal;
    // el chat de la página se crea (o se enciende) al tocar Conectar: la ventana ya muestra los pasos
    if (id === 'web' && db.enModoReal() && !db.canalNegocio('web')?.activo) {
      b.disabled = true;
      const r = await db.ajustarCanal('web_activar');
      if (r.error) { b.disabled = false; return aviso(r.error, true); }
      render();
    }
    abrirCanal(id);
  }));

  // reabrir: después de guardar, la ventana vuelve a abrirse con lo nuevo (la pantalla se dibuja de nuevo debajo)
  const canalAccion = async (boton, accion, datos, listo, reabrir = '') => {
    boton.disabled = true;
    const r = await db.ajustarCanal(accion, datos);
    if (r.error) { if (boton.isConnected) boton.disabled = false; const nota = q('#nota-tg'); if (accion.startsWith('telegram') && nota) nota.textContent = r.error; if (accion.startsWith('correo') && q('#nota-correo')) q('#nota-correo').textContent = r.error; return aviso(r.error, true); }
    ventana?.close();
    aviso(typeof listo === 'function' ? listo(r) : listo); render();
    if (reabrir) abrirCanal(reabrir);
  };
  q('#activar-chat')?.addEventListener('click', e => canalAccion(e.currentTarget, 'web_activar', {}, 'Chat encendido: sigue los pasos para ponerlo en tu página', 'web'));
  q('#apagar-chat')?.addEventListener('click', e => { const b = e.currentTarget; ventana?.close(); dialogo('Apagar el chat de tu página', '<p>La burbuja deja de aparecer en tu página. Los chats que ya tienes se quedan en Conversaciones. Puedes encenderlo cuando quieras con el mismo código.</p>',
    () => { canalAccion(b, 'web_apagar', {}, 'Chat de tu página apagado'); }, 'Apagar'); });
  const copiarTexto = async (texto, listo) => {
    try { await navigator.clipboard.writeText(texto); aviso(listo); }
    catch (_) { aviso('No se pudo copiar. Selecciónalo y cópialo a mano.', true); }
  };
  q('#copiar-chat')?.addEventListener('click', e => {
    copiarTexto(q('#codigo-chat').textContent, 'Copiado. Pégalo en tu página antes de </body>');
    const b = e.currentTarget; b.textContent = '¡Copiado! ✓'; setTimeout(() => { b.textContent = 'Copiar'; }, 2500);
  });
  q('#copiar-js')?.addEventListener('click', () => copiarTexto(q('#ejemplo-js').value, 'Ejemplo copiado'));
  q('#copiar-ejemplo')?.addEventListener('click', () => copiarTexto(q('#ejemplo-api').value, 'Ejemplo copiado'));
  qq('[data-copiar]').forEach(b => b.addEventListener('click', () => copiarTexto(b.dataset.copiar, 'Copiado')));
  // ¿Con qué está hecha tu página? → los pasos de esa plataforma (sin volver a dibujar)
  // chat web: «Pegar una línea» o «Con credenciales»
  const pintarTokens = () => { const caja = q('#tokens-chat'); if (caja) caja.innerHTML = listaTokens(); };
  const pedirTokens = async (accion, datos) => {
    const r = await db.tokensChatWeb(accion, datos);
    if (r.error) { const n = q('#nota-token'); if (n) n.textContent = r.error; if (tokensChat === null) tokensChat = []; }
    else { tokensChat = r.llaves; if (r.llave) tokenNuevo = r.llave; }
    pintarTokens();
    return r;
  };
  if (modoChat === 'llave' && q('#tokens-chat') && db.enModoReal()) pedirTokens('chat_llaves');
  qq('[data-modo-chat]').forEach(b => b.addEventListener('click', () => {
    modoChat = b.dataset.modoChat;
    qq('[data-modo-chat]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    qq('[data-modo]').forEach(x => { x.hidden = x.dataset.modo !== modoChat; });
    if (modoChat === 'llave' && tokensChat === null && db.enModoReal()) pedirTokens('chat_llaves');
  }));
  q('#form-token')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.currentTarget, boton = f.querySelector('button');
    boton.disabled = true;
    const r = await pedirTokens('chat_llave_crear', { nombre: f.nombre.value });
    if (boton.isConnected) boton.disabled = false;
    if (!r.error) f.reset();
  });
  q('#tokens-chat')?.addEventListener('click', e => {
    const copiar = e.target.closest('[data-copiar-token]');
    if (copiar) return copiarTexto(copiar.dataset.copiarToken, 'Token copiado');
    const borrar = e.target.closest('[data-borrar-token]');
    if (!borrar) return;
    if (borrar.dataset.seguro !== '1') { borrar.dataset.seguro = '1'; borrar.textContent = 'Toca otra vez: dejará de funcionar'; return; }
    tokenNuevo = '';
    pedirTokens('chat_llave_borrar', { id: borrar.dataset.borrarToken });
  });
  // correo: los pasos según quién lo da, y el código de Gmail
  qq('[data-proveedor]').forEach(b => b.addEventListener('click', () => {
    proveedorCorreo = proveedorCorreo === b.dataset.proveedor ? '' : b.dataset.proveedor;
    qq('[data-proveedor]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.proveedor === proveedorCorreo)));
    qq('[data-guia]').forEach(x => { x.hidden = x.dataset.guia !== proveedorCorreo; });
  }));
  q('#revisar-codigo')?.addEventListener('click', async () => {
    await db.revisarAhora();
    if (!codigoDeGmail()) return aviso('Todavía no llega. Espera un minuto y vuelve a tocar.', true);
    render(); abrirCanal('correo');
  });
  qq('[data-plataforma]').forEach(b => b.addEventListener('click', () => {
    plataformaChat = plataformaChat === b.dataset.plataforma ? '' : b.dataset.plataforma;
    qq('[data-plataforma]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.plataforma === plataformaChat)));
    qq('[data-pasos]').forEach(x => { x.hidden = x.dataset.pasos !== plataformaChat; });
  }));
  q('#revisar-chat')?.addEventListener('click', async e => {
    e.currentTarget.disabled = true;
    await db.recargarCanales();
    const visto = db.canalNegocio('web')?.ajustes?.visto;
    ventana?.close();
    aviso(visto ? `¡Listo! Tu chat ya está en ${visto.host}` : 'Todavía no lo vemos. Abre tu página (con el código ya pegado) y vuelve a revisar.', !visto);
    render();
    abrirCanal('web');
  });
  const claveWeb = () => db.canalNegocio('web')?.clave_publica ?? '';
  q('#copiar-guia')?.addEventListener('click', async () => {
    try { await copiarTexto(await guiaApiChat(claveWeb()), 'Guía copiada: pégala en un correo o un WhatsApp para tu programador'); }
    catch (e) { aviso(e.message, true); }
  });
  q('#descargar-guia')?.addEventListener('click', async () => {
    try {
      const texto = await guiaApiChat(claveWeb());
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
      a.download = 'Guia del chat de Enlaza Studio.txt';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { aviso(e.message, true); }
  });
  q('#probar-chat')?.addEventListener('click', () => {
    ventana?.close();   // la burbuja aparece abajo a la derecha de la pantalla
    if (window.__enlazaChat) return aviso('El chat ya está abajo a la derecha');
    // la misma burbuja que w.js, servida desde el portal (así se prueba también antes de publicar)
    const nuevo = document.createElement('script');
    nuevo.src = 'js/chat-web.js?v=6';
    if (db.enModoReal()) Object.assign(nuevo.dataset, { clave: claveWeb(), servidor: db.urlServidor() });
    else Object.assign(nuevo.dataset, { demo: '1', nombre: db.negocio().nombre });
    document.body.append(nuevo);
    aviso(db.enModoReal() ? 'Listo: escríbete desde la burbuja de abajo y mira cómo llega a Conversaciones' : 'Listo: prueba la burbuja de abajo a la derecha');
  });
  q('#form-chat-web')?.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    canalAccion(e.currentTarget.querySelector('button'), 'web_ajustes', { bienvenida: f.get('bienvenida'), dominios: f.get('dominios') }, 'Chat guardado', 'web');
  });
  q('#form-tg')?.addEventListener('submit', e => {
    e.preventDefault();
    // puede pegar el mensaje entero de @BotFather: el token se busca adentro (aquí y en el servidor)
    const pegado = String(new FormData(e.currentTarget).get('token') || '');
    const token = /\b\d{5,15}:[A-Za-z0-9_-]{30,60}\b/.exec(pegado)?.[0];
    if (!token) { q('#nota-tg').textContent = 'No encontramos el token en lo que pegaste. Copia el mensaje completo que te mandó @BotFather (el que dice «Use this token…»).'; return; }
    q('#nota-tg').textContent = 'Conectando tu bot…';
    canalAccion(e.currentTarget.querySelector('button'), 'telegram_conectar', { token }, r => `Telegram conectado: ${r.bot || 'tu bot'}`, 'telegram');
  });
  q('#form-correo')?.addEventListener('submit', e => {
    e.preventDefault();
    const usuario = String(new FormData(e.currentTarget).get('usuario') || '').trim().toLowerCase().replace(/@.*$/, '');
    if (!/^[a-z0-9](?:[a-z0-9.-]{1,38})[a-z0-9]$/.test(usuario)) { q('#nota-correo').textContent = 'Usa solo letras, números, punto o guion (de 3 a 40), sin espacios ni tildes.'; return; }
    q('#nota-correo').textContent = 'Guardando…';
    canalAccion(e.currentTarget.querySelector('button'), 'correo_activar', { usuario }, `Listo: ${usuario}@${db.DOMINIO_CORREO}`, 'correo');
  });
  q('#apagar-correo')?.addEventListener('click', e => {
    const b = e.currentTarget, propio = b.dataset.propio === '1'; ventana?.close();
    dialogo(propio ? 'Desconectar tu correo' : 'Apagar el correo', propio
      ? '<p>Enlaza deja de leer tu correo y borra la clave guardada. Los chats que ya tienes se quedan en Conversaciones.</p>'
      : '<p>Los correos que te escriban a tu dirección de Enlaza dejan de llegar a Conversaciones. Los chats que ya tienes se quedan. Puedes encenderlo cuando quieras.</p>',
    () => { canalAccion(b, 'correo_apagar', {}, propio ? 'Correo desconectado' : 'Correo apagado'); }, propio ? 'Desconectar' : 'Apagar'); });
  // tu propio correo: primero la dirección, después la clave
  const cajaPropio = q('#correo-propio');
  cajaPropio?.addEventListener('click', e => {
    if (e.target.closest('[data-otro-correo]')) { correoPropio = null; cajaPropio.innerHTML = pasosCorreoPropio(); }
  });
  cajaPropio?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, boton = f.querySelector('button.btn'), datos = new FormData(f), texto = boton.textContent;
    boton.disabled = true;
    if (f.id === 'form-correo-1') {
      const correo = String(datos.get('correo')).trim().toLowerCase();
      const r = await db.detectarCorreo(correo);
      if (r.error) { boton.disabled = false; return aviso(r.error, true); }
      correoPropio = { correo, tipo: r.tipo };
      cajaPropio.innerHTML = pasosCorreoPropio();
      return cajaPropio.querySelector('input[type=password]')?.focus();
    }
    boton.textContent = 'Conectando…';
    const r = await db.conectarCorreo({ correo: correoPropio.correo, clave: String(datos.get('clave')), servidor: String(datos.get('servidor') ?? '').trim() });
    if (r.error) {
      boton.disabled = false; boton.textContent = texto;
      const nota = cajaPropio.querySelector('#nota-propio'); if (nota) nota.textContent = r.error;
      if (r.codigo === 'servidor') cajaPropio.querySelector('details')?.setAttribute('open', '');
      return aviso(r.error, true);
    }
    correoPropio = null;
    ventana?.close(); aviso('Correo conectado'); render(); abrirCanal('correo');
  });
  q('#bot-correo')?.addEventListener('change', async e => {
    const casilla = e.currentTarget, r = await db.ajustarCanal('correo_bot', { activo: casilla.checked });
    if (r.error) { casilla.checked = !casilla.checked; return aviso(r.error, true); }
    aviso(casilla.checked ? 'El bot contestará los correos' : 'El bot ya no contesta los correos');
  });
  q('#desconectar-tg')?.addEventListener('click', e => { const b = e.currentTarget; ventana?.close(); dialogo('Desconectar Telegram', '<p>Tu bot deja de recibir mensajes aquí. Los chats que ya tienes se quedan en Conversaciones.</p>',
    () => { canalAccion(b, 'telegram_desconectar', {}, 'Telegram desconectado'); }, 'Desconectar'); });

  // Messenger e Instagram: la ventana de Meta → code → el servidor conecta la página (o pide elegir cuál)
  const conectarMeta = q('#conectar-meta');
  if (conectarMeta && !conectarMeta.disabled) prepararMeta();
  const listoMeta = r => { ventana?.close(); aviso(`Conectado: ${r.conectado}`); render(); };
  if (conectarMeta && !conectarMeta.disabled) conectarMeta.addEventListener('click', async () => {
    const canal = conectarMeta.dataset.canal, nota = q('#nota-meta');
    conectarMeta.disabled = true; nota.textContent = 'Sigue los pasos en la ventana de Meta…';
    try {
      const sesion = await loginMensajes(canal);
      nota.textContent = 'Conectando tu página…';
      const r = await db.conectarMeta(canal, sesion);
      if (r.error) throw new Error(r.error);
      if (!r.elegir) return listoMeta(r);
      // varias páginas: que elija cuál
      nota.textContent = '';
      q('#elegir-pagina').innerHTML = `<p class="canal-aj__paso"><b>¿Cuál es la página de tu negocio?</b></p>
        <div class="elegir-pagina">${r.elegir.map(p => `<button type="button" class="elegir-pagina__op" data-pagina="${esc(p.id)}"><b>${esc(p.nombre)}</b>${p.instagram ? `<small>${esc(p.instagram)}</small>` : ''}</button>`).join('')}</div>`;
      q('#elegir-pagina').querySelectorAll('[data-pagina]').forEach(b => b.addEventListener('click', async () => {
        q('#elegir-pagina').querySelectorAll('button').forEach(x => { x.disabled = true; });
        nota.textContent = 'Conectando tu página…';
        const r2 = await db.conectarMeta(canal, { eleccion: r.eleccion, pagina: b.dataset.pagina });
        if (r2.error) { nota.textContent = r2.error; q('#elegir-pagina').querySelectorAll('button').forEach(x => { x.disabled = false; }); return; }
        listoMeta(r2);
      }));
    } catch (e) {
      nota.textContent = e.message; conectarMeta.disabled = false;
    }
  });
  q('#desconectar-meta')?.addEventListener('click', e => { const b = e.currentTarget, canal = b.dataset.canal; ventana?.close();
    dialogo(`Desconectar ${db.CANALES[canal].nombre}`, '<p>Los mensajes nuevos dejan de llegar aquí. Los chats que ya tienes se quedan en Conversaciones.</p>',
      () => { canalAccion(b, 'meta_desconectar', { canal }, `${db.CANALES[canal].nombre} desconectado`); }, 'Desconectar'); });

  const botonesWa = ['#conectar-wa', '#conectar-wa-api'].map(id => q(id)).filter(Boolean);
  if (botonesWa.some(b => !b.disabled)) prepararMeta();
  botonesWa.forEach(btn => { if (!btn.disabled) btn.addEventListener('click', async () => {
    const modo = btn.id === 'conectar-wa-api' ? 'api' : 'app';
    const nota = q('#nota-wa');
    botonesWa.forEach(b => { b.disabled = true; }); nota.textContent = 'Sigue los pasos en la ventana de Meta…';
    try {
      const datos = await registroIntegrado(modo);
      nota.textContent = 'Conectando tu número… (puede tardar unos segundos)';
      const r = await db.conectarWhatsApp(datos);
      if (r.error) throw new Error(r.error);
      ventana?.close();
      aviso(`WhatsApp conectado: ${r.numero}`); render();
    } catch (e) {
      nota.textContent = e.message; botonesWa.forEach(b => { b.disabled = false; });
    }
  }); });
}

/** El enlace directo al chat (#/chat/<clave>): el chat a pantalla completa, sin entrar al portal. */
function chatSuelto(clave) {
  document.body.className = 'chat-suelto';
  document.body.innerHTML = '<noscript>Este chat necesita JavaScript.</noscript>';
  document.title = 'Chat';
  const s = document.createElement('script');
  s.src = 'js/chat-web.js?v=6';
  s.dataset.pantalla = 'completa';
  if (clave === 'demo' || !db.hayConexion()) Object.assign(s.dataset, { demo: '1', nombre: 'Acarreos Demo' });
  else Object.assign(s.dataset, { clave, servidor: db.urlServidor() });
  document.body.append(s);
}

// ---------------------------------------------------------------- entrada
/* Al lado del formulario: la persona de negocio y el hilo de Enlaza, que va encendiendo una venta de ejemplo de
   principio a fin (pregunta, cotización, «sí» y cobro). Es decorativo: aria-hidden. */
const HISTORIA = [
  ['Pregunta', '«¿Me cotizas para el sábado?»', 'María R. · por WhatsApp'],
  ['Cotización', '$320, enviada con un toque', 'Sin salir del chat'],
  ['Aceptada', 'María dijo que sí', 'Queda en su seguimiento'],
  ['Cobrada', '$320 con Yappy', 'La ves en tus reportes'],
];
// la puerta de entrada se ve siempre clara; el modo oscuro es del panel (render lo vuelve a poner)
const pantallaEntrada = cuerpo => (ponerTema('claro'), `<main class="entrar">
    <div class="entrar__caja"><a class="entrar__volver" href="/" target="_top"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg><span>Volver a enlazastudio.com</span></a><a class="lado__marca" href="/" target="_top">${LOGO}<span>Enlaza Studio</span></a>${cuerpo}
      <p class="entrar__seguro">${I.escudo}<span>Tus datos están protegidos. Cada negocio ve solo lo suyo.</span></p></div>
    <div class="ez-escenario" aria-hidden="true"><svg class="ez-anillos" viewBox="0 0 200 140" aria-hidden="true"><circle cx="72" cy="70" r="56"/><circle cx="128" cy="70" r="56"/></svg>
      <p class="ez-lema">Tu negocio, mejor <em>conectado.</em></p>
      <ol class="ez-hilo">${HISTORIA.map(([paso, que, mas], k) => `<li style="--k:${k}"><i></i><div><small>${paso}</small><b>${que}</b><span>${mas}</span></div></li>`).join('')}</ol>
      <img class="ez-persona" src="img/bienvenida-persona.webp" alt="" width="357" height="900">
      <p class="ez-pie">Ejemplo</p>
    </div></main>`);

/** Envía un formulario de entrada: apaga el botón mientras tanto y, si algo falla (sin red, el servidor no
 *  responde), lo vuelve a encender y dice qué pasó. `accion` devuelve el texto del error, o nada si siguió. */
const FALLO_RED = 'No se pudo conectar. Revisa tu conexión e inténtalo otra vez.';
async function enviarEntrada(boton, cargando, errorEl, accion) {
  const antes = boton.textContent;
  boton.disabled = true; boton.textContent = cargando; errorEl.textContent = '';
  let error;
  try { error = await accion(); } catch (e) { console.error('[portal]', e); error = FALLO_RED; }
  if (error && boton.isConnected) { errorEl.textContent = error; boton.disabled = false; boton.textContent = antes; }
}

/* Botón de Google (el clásico, según sus pautas de marca: fondo blanco, borde gris y la «G» de cuatro colores).
   Empieza oculto y aparece solo si Google está activado en Supabase: así nunca hay un botón que no funcione. */
const G_GOOGLE = '<svg class="btn-google__g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const botonGoogle = texto => `<div class="caja-google" id="caja-google" hidden>
        <button type="button" class="btn-google" id="con-google">${G_GOOGLE}<span>${texto}</span></button>
        <p class="dialogo__error" role="alert" id="error-google"></p>
        <div class="separador"><span>o con tu correo</span></div></div>`;
function activarGoogle() {
  const caja = $('#caja-google');
  if (!caja) return;
  db.googleDisponible().then(si => { if (si && caja.isConnected) caja.hidden = false; });
  const boton = $('#con-google');
  boton.addEventListener('click', () => enviarEntrada(boton, 'Abriendo Google…', $('#error-google'), () => db.entrarConGoogle()));
}

const ICO_CANDADO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
const ICO_OJO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>';

/** Pantalla de entrar. motivo: por qué se volvió aquí (p. ej. la sesión venció). */
function entrar(motivo = '') {
  if (typeof motivo !== 'string') motivo = '';   // cuando se usa directo como manejador de un clic
  flujo.salir();
  const real = db.hayConexion();
  document.body.innerHTML = pantallaEntrada(`
      ${CANALES_ABIERTO ? '' : '<p class="pronto-aviso"><span class="pronto-etiqueta">Próximamente</span> Enlaza canales todavía no abre: por ahora solo entra el equipo de Enlaza.</p>'}
      <h1>Entra a <em>tu negocio</em></h1><p>Con tu correo y tu contraseña.</p>
      ${avisoDePago('Entra')}
      ${real ? botonGoogle('Continuar con Google') : ''}
      ${real
        ? `<form id="form-entrar">${campo('Correo', `<span class="campo__caja">${I.correo}<input name="correo" type="email" placeholder="tu@negocio.com" required autocomplete="email"></span>`)}
            <div id="caja-clave">${campo('Contraseña', `<span class="campo__caja">${ICO_CANDADO}<input name="clave" type="password" autocomplete="current-password" required placeholder="Ingresa tu contraseña"><button type="button" class="campo__ojo" id="ver-clave" aria-label="Mostrar u ocultar la contraseña">${ICO_OJO}</button></span>`)}<a href="#" id="ir-olvide" class="entrar__olvide">¿Olvidaste tu contraseña?</a></div>
            <p class="dialogo__error" role="alert" id="error-entrar">${esc(motivo || db.errorDelEnlace)}</p>
            <button class="btn btn--tinta btn--ancho" id="boton-entrar">Entrar</button>
            <button type="button" class="btn btn--suave btn--ancho" id="usar-clave">Mejor envíame un código al correo</button></form>
           <div class="separador"><span>o</span></div>`
        : ''}
      <button class="btn btn--suave btn--ancho" id="demo">${I.play} Ver la demostración</button>
      ${real && CANALES_ABIERTO ? '<p class="entrar__registro">¿No tienes cuenta? <a href="#" id="ir-registro">Crea tu cuenta ' + I.flecha + '</a></p>' : real ? '' : '<p class="nota">Por ahora el portal funciona en modo demostración con datos de ejemplo.</p>'}`);
  const irOlvide = $('#ir-olvide');
  if (irOlvide) irOlvide.addEventListener('click', e => { e.preventDefault(); olvide($('[name=correo]')?.value || ''); });
  const irRegistro = $('#ir-registro');
  if (irRegistro) irRegistro.addEventListener('click', e => { e.preventDefault(); registro(); });
  document.title = 'Entrar · Enlaza Studio';
  activarGoogle();
  $('#ver-clave')?.addEventListener('click', () => { const c = $('[name=clave]'); c.type = c.type === 'password' ? 'text' : 'password'; });
  const form = $('#form-entrar');
  let conClave = true;
  const usarClave = $('#usar-clave');
  if (usarClave) usarClave.addEventListener('click', () => {
    conClave = !conClave;
    $('#caja-clave').hidden = !conClave;
    $('[name=clave]', form).required = conClave;
    $('#boton-entrar').textContent = conClave ? 'Entrar' : 'Enviar código';
    usarClave.textContent = conClave ? 'Mejor envíame un código al correo' : 'Entrar con contraseña';
    $('.entrar__caja h1 + p').textContent = conClave ? 'Con tu correo y tu contraseña.' : 'Te enviamos un código a tu correo para entrar, sin contraseña.';
    if (conClave) $('[name=clave]', form).focus();
  });
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const correo = String(new FormData(form).get('correo')).trim();
    const boton = $('#boton-entrar');
    if (conClave) return enviarEntrada(boton, 'Entrando…', $('#error-entrar'), async () => {
      const r = await db.entrarConClave(correo, String(new FormData(form).get('clave')));
      if (r.error) return r.error;
      if (r.estado === 'sin-negocio') return bienvenida();
      location.hash = '#/inicio'; render();
    });
    enviarEntrada(boton, 'Enviando…', $('#error-entrar'), async () => {
      const error = await db.enviarCodigo(correo);
      if (error) return error;
      pedirCodigo(correo, 'email');
    });
  });
  $('#demo').addEventListener('click', async () => { await db.entrarDemo(); location.hash = '#/inicio'; render(); });
  // vino por una invitación al equipo (?invitacion=1): se le pide solo el correo y se le manda el código
  if (usarClave && new URLSearchParams(location.search).has('invitacion')) {
    usarClave.click();
    $('.entrar__caja h1 + p').textContent = 'Escribe el correo al que te invitaron y te mandamos un código para entrar.';
  }
}

/** No se pudo bajar la librería de Supabase (sin red, bloqueador, la CDN caída): no se puede entrar. */
function sinLibreria() {
  document.body.innerHTML = pantallaEntrada(`
      <h1>No se pudo abrir el portal</h1>
      <p>No logramos cargar una parte del portal que hace falta para entrar. Suele ser la conexión, o un bloqueador de anuncios o una red que no deja pasar <b>cdn.jsdelivr.net</b>.</p>
      <p class="dialogo__error" role="alert">Revisa tu conexión y vuelve a intentarlo.</p>
      <button class="btn btn--tinta btn--ancho" id="recargar">Intentar otra vez</button>
      <button class="btn btn--suave btn--ancho" id="demo">Ver la demostración</button>`);
  document.title = 'Sin conexión · Enlaza Studio';
  $('#recargar').addEventListener('click', () => location.reload());
  $('#demo').addEventListener('click', async () => { await db.entrarDemo(); location.hash = '#/inicio'; render(); });
}

/**
 * Escribir el código que llegó al correo (crear cuenta, entrar sin contraseña u olvidé mi contraseña).
 * Un solo campo que acepta pegar el código o que el celular lo sugiera; se puede pedir otro después de 60 s.
 */
const TEXTO_CODIGO = {
  signup: ['Confirma tu correo', 'para terminar de crear tu cuenta'],
  email: ['Revisa tu correo', 'para entrar'],
  recovery: ['Revisa tu correo', 'para poner una contraseña nueva'],
};
function pedirCodigo(correo, tipo) {
  const [titulo, para] = TEXTO_CODIGO[tipo];
  const n = db.LARGO_CODIGO;
  document.body.innerHTML = pantallaEntrada(`
      <h1>${titulo}</h1><p>${tipo === 'recovery' ? `Si <b>${esc(correo)}</b> tiene cuenta, te llegó` : `Te enviamos a <b>${esc(correo)}</b>`} un código de ${n} números ${para}.</p>
      <form id="form-codigo">${campo('Código', `<input name="codigo" class="campo-codigo" inputmode="numeric" autocomplete="one-time-code" required maxlength="${n + 2}" placeholder="${'0'.repeat(n)}" spellcheck="false">`)}
        <p class="dialogo__error" role="alert" id="error-codigo"></p>
        <button class="btn btn--tinta btn--ancho">Verificar</button></form>
      <p class="nota">El código vence en 10 minutos y sirve una sola vez. ¿No llegó? Revisa la carpeta de spam.</p>
      <button type="button" class="btn btn--suave btn--ancho" id="reenviar" disabled>Enviar otro código</button>
      <p class="nota"><a href="#" id="otro-correo">Usar otro correo</a></p>`);
  document.title = `${titulo} · Enlaza Studio`;
  const form = $('#form-codigo'), input = $('input', form), boton = $('button', form), error = $('#error-codigo');
  input.focus();
  // solo números (si pegan «1234 5678» o con guiones, se limpia); con los dígitos completos, se verifica solo
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, n);
    if (input.value.length === n && !boton.disabled) form.requestSubmit();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    enviarEntrada(boton, 'Verificando…', error, async () => {
      const r = await db.verificarCodigo(correo, input.value, tipo);
      if (r.error) { input.select(); return r.error; }
      if (r.estado === 'recuperar') return claveNueva();
      if (r.estado === 'sin-negocio') return bienvenida();
      location.hash = '#/inicio'; render();
    });
  });
  // «Enviar otro código»: se habilita a los 60 s (Supabase tampoco manda otro antes)
  const reenviar = $('#reenviar');
  let espera = 0, reloj = 0;
  const contar = () => {
    clearInterval(reloj); espera = 60;
    const pintar = () => {
      if (!reenviar.isConnected) return clearInterval(reloj);
      reenviar.disabled = espera > 0;
      reenviar.textContent = espera > 0 ? `Enviar otro código (${espera} s)` : 'Enviar otro código';
      if (espera-- <= 0) clearInterval(reloj);
    };
    pintar(); reloj = setInterval(pintar, 1000);
  };
  contar();
  reenviar.addEventListener('click', async () => {
    reenviar.disabled = true; reenviar.textContent = 'Enviando…'; error.textContent = '';
    let e;
    try { e = await db.reenviarCodigo(correo, tipo); } catch (_) { e = FALLO_RED; }
    if (e) { error.textContent = e; reenviar.disabled = false; reenviar.textContent = 'Enviar otro código'; return; }
    input.value = ''; input.focus();
    error.textContent = '';
    $('.nota', document.body).textContent = 'Te mandamos un código nuevo; el anterior ya no sirve. Vence en 10 minutos.';
    contar();
  });
  $('#otro-correo').addEventListener('click', e => { e.preventDefault(); tipo === 'signup' ? registro() : tipo === 'recovery' ? olvide(correo) : entrar(); });
}

/** «¿Olvidaste tu contraseña?»: pide el correo y manda el código. */
function olvide(correoInicial = '') {
  document.body.innerHTML = pantallaEntrada(`
      <h1>Recupera tu <em>contraseña</em></h1><p>Te enviamos un código a tu correo para poner una contraseña nueva.</p>
      <form id="form-olvide">${campo('Correo', `<input name="correo" type="email" required placeholder="tu@negocio.com" autocomplete="email" value="${esc(correoInicial)}">`)}
        <p class="dialogo__error" role="alert" id="error-olvide"></p>
        <button class="btn btn--tinta btn--ancho">Enviar código</button></form>
      <p class="nota"><a href="#" id="volver-entrar">Volver a entrar</a></p>`);
  document.title = 'Recuperar contraseña · Enlaza Studio';
  $('#volver-entrar').addEventListener('click', e => { e.preventDefault(); entrar(); });
  const form = $('#form-olvide');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const correo = String(new FormData(form).get('correo')).trim();
    enviarEntrada($('button', form), 'Enviando…', $('#error-olvide'), async () => {
      const error = await db.olvideClave(correo);
      if (error) return error;
      pedirCodigo(correo, 'recovery');
    });
  });
}

/** Después del código de «olvidé mi contraseña»: poner la nueva. */
function claveNueva() {
  document.body.innerHTML = pantallaEntrada(`
      <h1>Contraseña <em>nueva</em></h1><p>Para <b>${esc(db.correoUsuario())}</b>.</p>
      <form id="form-clave">${campo('Contraseña nueva', '<input name="clave" type="password" required minlength="8" placeholder="Al menos 8 caracteres" autocomplete="new-password">')}
        <p class="dialogo__error" role="alert" id="error-clave"></p>
        <button class="btn btn--tinta btn--ancho">Guardar y entrar</button></form>
      <button class="btn btn--suave btn--ancho" id="cancelar-clave">Cancelar y salir</button>`);
  document.title = 'Contraseña nueva · Enlaza Studio';
  const form = $('#form-clave');
  $('input', form).focus();
  form.addEventListener('submit', e => {
    e.preventDefault();
    enviarEntrada($('button', form), 'Guardando…', $('#error-clave'), async () => {
      const r = await db.ponerClaveNueva(String(new FormData(form).get('clave')));
      if (r.error) return r.error;
      if (r.estado === 'sin-negocio') return bienvenida();
      location.hash = '#/inicio'; render();
    });
  });
  $('#cancelar-clave').addEventListener('click', async () => { await db.salir(); entrar(); });
}

// El nombre que el visitante escribió en la portada (enlazastudio.com), para no pedírselo dos veces.
function negocioDeLaPortada() { try { return (sessionStorage.getItem('enlaza-negocio') || '').slice(0, 80); } catch (_) { return ''; } }

/** Crear cuenta: correo, contraseña y el negocio, en un solo paso. */
function registro() {
  if (!CANALES_ABIERTO) return proximamente();
  document.body.innerHTML = pantallaEntrada(`
      <h1>Crea tu <em>cuenta</em></h1><p>Para ver tus clientes, cotizaciones y cobros en un solo lugar.</p>
      ${avisoDePago('Crea tu cuenta') || '<ul class="ez-fijo"><li>Sin tarjeta</li><li>Tus 2 días de prueba empiezan al conectar WhatsApp</li></ul>'}
      ${botonGoogle('Continuar con Google')}
      <form id="form-registro">
        ${campo('Nombre del negocio', `<input name="negocio" required maxlength="80" placeholder="Ej.: Acarreos Makena" autocomplete="organization" value="${esc(negocioDeLaPortada())}">`)}
        ${campo('Tu nombre', '<input name="dueno" maxlength="80" placeholder="Ej.: Amet" autocomplete="name">')}
        ${campo('Correo', '<input name="correo" type="email" required placeholder="tu@negocio.com" autocomplete="email">')}
        ${campo('Contraseña', '<input name="clave" type="password" required minlength="8" placeholder="Al menos 8 caracteres" autocomplete="new-password">')}
        <p class="dialogo__error" role="alert" id="error-registro"></p>
        <button class="btn btn--tinta btn--ancho">Crear cuenta</button></form>
      <p class="nota">¿Ya tienes cuenta? <a href="#" id="ir-entrar"><b>Entrar</b></a></p>`);
  document.title = 'Crear cuenta · Enlaza Studio';
  activarGoogle();
  $('#ir-entrar').addEventListener('click', e => { e.preventDefault(); entrar(); });
  const form = $('#form-registro');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const negocio = String(d.negocio).trim();
    if (!negocio) { $('#error-registro').textContent = 'Escribe el nombre de tu negocio.'; return $('[name=negocio]', form).focus(); }
    enviarEntrada($('button', form), 'Creando…', $('#error-registro'), async () => {
      const r = await db.crearCuenta({ correo: String(d.correo).trim(), clave: String(d.clave), negocio, dueno: String(d.dueno).trim() });
      if (r.error) return r.error;
      if (r.confirmar) return pedirCodigo(String(d.correo).trim(), 'signup');
      location.hash = '#/inicio'; render();
    });
  });
}

/** La primera vez que entra alguien con correo: crea su negocio. */
function bienvenida(sinInvitacion = false) {
  // (aquí todavía no hay negocio y db.enModoReal() aún es falso: miInvitacion() ya responde null si no hay sesión)
  if (!sinInvitacion) { db.miInvitacion().then(inv => (inv ? invitacion(inv) : bienvenida(true))); return; }
  if (db.enModoReal() && !CANALES_ABIERTO && paseEquipo !== true) { revisarPase().then(ok => { if (ok) bienvenida(true); }); return; }
  document.body.innerHTML = pantallaEntrada(`
      <h1>Bienvenido</h1><p>Entraste como <b>${esc(db.correoUsuario())}</b>. Ahora crea tu negocio: es lo que verás en tu portal.</p>
      <form id="form-negocio-nuevo">${campo('Nombre del negocio', `<input name="nombre" required maxlength="80" placeholder="Ej.: Acarreos Makena" autocomplete="organization" value="${esc(negocioDeLaPortada())}">`)}
        ${campo('Tu nombre', `<input name="dueno" maxlength="80" placeholder="Ej.: Amet" autocomplete="name" value="${esc(db.nombreUsuario())}">`)}
        <p class="dialogo__error" role="alert" id="error-negocio"></p>
        <button class="btn btn--tinta btn--ancho">Crear mi negocio</button></form>
      <button class="btn btn--suave btn--ancho" id="salir-bienvenida">Usar otro correo</button>`);
  document.title = 'Bienvenido · Enlaza Studio';
  const form = $('#form-negocio-nuevo');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const nombre = String(d.nombre).trim();
    if (!nombre) { $('#error-negocio').textContent = 'Escribe el nombre de tu negocio.'; return $('[name=nombre]', form).focus(); }
    enviarEntrada($('button', form), 'Creando…', $('#error-negocio'), async () => {
      const error = await db.crearNegocio(nombre, String(d.dueno).trim());
      if (error) return error;
      location.hash = '#/inicio'; render();
    });
  });
  $('#salir-bienvenida').addEventListener('click', async () => { await db.salir(); entrar(); });
}

/** Entró con un correo invitado a un equipo: decide si se une. */
function invitacion(inv) {
  document.body.innerHTML = pantallaEntrada(`
      <h1>Te invitaron a un equipo</h1><p><b>${esc(inv.negocio)}</b> quiere que atiendas con ellos. Entraste como <b>${esc(db.correoUsuario())}</b>.</p>
      <p class="dialogo__error" role="alert" id="error-invitacion"></p>
      <button class="btn btn--tinta btn--ancho" id="unirme">Unirme al equipo</button>
      <button class="btn btn--suave btn--ancho" id="negocio-propio">Mejor crear mi propio negocio</button>
      <button class="btn btn--suave btn--ancho" id="salir-invitacion">Usar otro correo</button>`);
  document.title = 'Invitación · Enlaza Studio';
  $('#unirme').addEventListener('click', e => enviarEntrada(e.currentTarget, 'Entrando…', $('#error-invitacion'), async () => {
    const error = await db.aceptarInvitacion(inv.id);
    if (error) return error;
    location.hash = '#/conversaciones'; render();
  }));
  $('#negocio-propio').addEventListener('click', () => bienvenida(true));
  $('#salir-invitacion').addEventListener('click', async () => { await db.salir(); entrar(); });
}

// ---------------------------------------------------------------- render y eventos
const rutaDe = h => String(h || '').split('/')[1] || 'inicio';
let hashMostrado = '';          // la dirección de la pantalla dibujada (para volver si se cancela la salida del bot)
let htmlMostrado = '';          // lo último que se dibujó: si un cambio no altera nada visible, no se toca la pantalla
/** Dibuja la pantalla. Con siCambio: solo si el resultado es distinto de lo que ya se ve (devuelve si dibujó). */
// ------------------------------------------------------------------ Enlaza canales todavía no abre (dueño, 2026-12-18)
// Hasta que esté seguro de que funciona, solo entra el equipo de Enlaza (las cuentas de enlaza_admins, que el servidor
// revisa en la función suscripcion). Los demás ven «Enlaza canales abre pronto»; la demostración sigue abierta.
// Para abrirlo a todos: CANALES_ABIERTO = true.
const CANALES_ABIERTO = true;   // reabierto (dueño, 2026-12-18): Meta ya aprobó la revisión
let paseEquipo = null, revisandoPase = null;   // null: sin revisar · true: es del equipo
function revisarPase() {
  if (CANALES_ABIERTO || !db.enModoReal() || paseEquipo === true) return Promise.resolve(true);
  if (!revisandoPase) revisandoPase = (async () => {
    const r = await db.cargarSuscripcion().catch(() => ({ error: true }));
    paseEquipo = !r?.error && db.esAdminEnlaza();
    if (!paseEquipo) { await db.salir(); proximamente('Tu cuenta quedó guardada. Enlaza canales todavía no abre: te avisamos apenas esté listo.'); }
    revisandoPase = null;
    return paseEquipo;
  })();
  return revisandoPase;
}
/** La pantalla de «Enlaza canales abre pronto» (en vez de crear cuenta, y para quien entra sin ser del equipo). */
function proximamente(motivo = '') {
  flujo.salir();
  const texto = encodeURIComponent('Hola, quiero que me avisen cuando abra Enlaza canales.');
  document.body.innerHTML = pantallaEntrada(`
      <span class="pronto-etiqueta">Próximamente</span>
      <h1>Enlaza canales abre pronto</h1>
      <p>Lo estamos terminando de probar con negocios reales antes de abrirlo. Mientras tanto puedes recorrer la demostración con datos de ejemplo.</p>
      ${motivo ? `<p class="nota pronto-motivo">${esc(motivo)}</p>` : ''}
      <button class="btn btn--tinta btn--ancho" id="demo">Ver la demostración</button>
      <a class="btn btn--suave btn--ancho" href="https://wa.me/50765523134?text=${texto}" target="_blank" rel="noopener">Avísame cuando abra</a>
      <p class="nota">¿Eres del equipo de Enlaza? <a href="#" id="ir-entrar"><b>Entrar</b></a></p>`);
  document.title = 'Próximamente · Enlaza canales';
  document.getElementById('demo').addEventListener('click', async () => { await db.entrarDemo(); location.hash = '#/inicio'; render(); });
  document.getElementById('ir-entrar').addEventListener('click', e => { e.preventDefault(); entrar(); });
}

// La cuenta se abre en un solo sitio: en computadora, el círculo arriba a la derecha; en el celular, el nombre del
// negocio al pie del cajón (ahí la barra chica de arriba se queda: tiene el botón del menú).
const MENU_AL_LADO = window.matchMedia('(min-width: 861px)');
MENU_AL_LADO.addEventListener('change', () => { if (puedeRedibujar()) redibujar(); });
function quitarBarraEnChat() {
  const cuenta = $('#cuenta'), negocio = $('.lado__negocio'), hueco = $('#arriba-cuenta');
  if (!cuenta || !negocio) return;
  if (MENU_AL_LADO.matches && hueco) { hueco.replaceWith(cuenta); return; }
  $('.micuenta__nom', cuenta).replaceWith(negocio.lastElementChild);
  cuenta.classList.add('micuenta--lado');
  negocio.replaceWith(cuenta);
}

function render({ siCambio = false } = {}) {
  // con la cuenta real, primero se revisa que sea del equipo de Enlaza
  if (db.enModoReal() && !CANALES_ABIERTO && paseEquipo !== true) { revisarPase().then(ok => { if (ok) render({ siCambio }); }); return false; }
  ponerTema(temaGuardado());
  const pedido = db.enModoReal() && db.soyDueno() && pagoPedido();
  if (pedido) {
    olvidarPago();
    planElegido = pedido; yappyAbierto = true; irAPagar = true;
    history.replaceState(null, '', `${location.pathname}#/plan/${pedido}`);
  }
  const [, ruta = 'inicio', extra] = location.hash.split('/');
  // solo las pantallas de verdad («constructor» también «existe» en un objeto y dibujaría el texto del enlace), y lo
  // que es solo del dueño no se abre para quien atiende (la base también lo impide)
  let vista = !Object.hasOwn(V, ruta) || (!db.soyDueno() && ['bot', 'automatizaciones', 'plan', 'admin'].includes(ruta)) ? 'inicio' : ruta;
  if (!abreConPlan(vista)) vista = db.soyDueno() ? 'bot' : 'conversaciones';
  document.body.classList.toggle('solo-menu', db.soloMenu());
  if (vista !== 'bot') flujo.salir();   // fuera del editor del bot ya no hay cambios pendientes ni aviso al cerrar
  const html = marco(vista, V[vista](extra ? decodificar(extra) : undefined));
  if (siCambio && html === htmlMostrado && location.hash === hashMostrado) return false;
  htmlMostrado = html;
  // los avisos sobreviven al redibujo (antes se borraban al instante si se avisaba y luego se dibujaba)
  const avisos = [...document.querySelectorAll('.aviso')];
  document.body.innerHTML = html;
  avisos.forEach(a => document.body.append(a));
  document.title = `${contadorPestana()}${RUTAS.find(r => r[0] === vista)?.[1] || { plan: 'Tu plan', admin: 'Administración' }[vista] || 'Ajustes'} · Enlaza Studio`;
  // En Conversaciones la pantalla no se desplaza: la bandeja llena el alto disponible.
  document.body.classList.toggle('en-chat', vista === 'conversaciones' && !!$('.bandeja2:not(.bandeja2--vacia)'));
  quitarBarraEnChat();
  document.body.classList.toggle('chat-abierto', !!$('.bandeja2--chat'));   // celular: el chat a pantalla completa
  enlazar(vista);
  verPestanaElegida();
  hashMostrado = location.hash;
  return true;
}

/** Vuelve a dibujar (p. ej. llegó un mensaje) sin que se note: sin la animación de entrada de la pantalla, sin mover
 *  el scroll (página, lista de chats, ficha), con los menús que estaban abiertos y sin perder lo que se estaba
 *  escribiendo (búsquedas y el borrador del chat, este solo si sigue abierto el mismo chat). Si nada visible cambió
 *  (soloSiCambio, para los avisos en tiempo real: p. ej. un «leído»), no toca la pantalla. */
/** Al terminar un envío de la bandeja: se avisa si falló y la burbuja queda con su estado. */
function alSalir(r, contactoId) {
  if (r.error) aviso(r.error, true);
  else if (r.ok) db.escribioCliente(contactoId, { soloLocal: true });   // el servidor ya lo guardó y lo anotó
  if ($('.bandeja2')) redibujar();
}
const CONSERVAR = ['#filtro-cli', '#buscar-chat', '#buscar', '#escribir textarea', '#ficha-nota', '#nueva-etiqueta'];
const CON_SCROLL = ['.lista2__items', '.ficha2', '.lado', '.flujo4__panel', '#hoy-plata', '#hoy-ventas', '#hoy-tabla'];
const claveDetalle = d => d.id || d.querySelector('summary')?.textContent.trim() || '';
function redibujar({ soloSiCambio = false } = {}) {
  const chat = $('#chat-id')?.value;
  const campos = CONSERVAR.map(s => { const el = $(s); return el && { s, valor: el.value, foco: document.activeElement === el, ini: el.selectionStart, fin: el.selectionEnd }; }).filter(Boolean);
  const hilo = $('#hilo'), alFondo = !hilo || hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 40, arriba = hilo?.scrollTop;
  const pagina = window.scrollY;
  const scrolls = CON_SCROLL.map(s => [s, $(s)?.scrollTop]).filter(([, y]) => y);
  const abiertos = new Set([...document.querySelectorAll('details[open]')].map(claveDetalle));
  if (!render({ siCambio: soloSiCambio })) return;
  // lo que acaba de aparecer ya está en su lugar: sin la animación de entrada (las que se repiten siempre, siguen)
  for (const a of document.getAnimations?.() ?? []) {
    try { if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); } catch (_) { /* no se puede terminar: sigue */ }
  }
  document.querySelectorAll('details').forEach(d => { if (abiertos.has(claveDetalle(d))) d.open = true; });
  for (const [s, y] of scrolls) { const el = $(s); if (el) el.scrollTop = y; }
  window.scrollTo(0, pagina);
  const mismoChat = $('#chat-id')?.value === chat;
  for (const c of campos) {
    const el = $(c.s); if (!el) continue;
    if (c.s === '#escribir textarea' && !mismoChat) continue;   // el borrador era de otro chat
    if (c.s === '#ficha-nota' && (!c.foco || !mismoChat)) continue;   // sin el cursor, manda lo guardado
    if (el.value !== c.valor) { el.value = c.valor; el.dispatchEvent(new Event('input', { bubbles: true })); }
    if (c.foco) { el.focus(); try { el.setSelectionRange(c.ini, c.fin); } catch (_) { /* este campo no tiene cursor */ } }
  }
  // si estaba leyendo mensajes viejos, no se le salta al final
  const nuevo = $('#hilo'); if (nuevo && mismoChat && !alFondo) nuevo.scrollTop = arriba;
}
// El aviso «Recuerda responder» aparece aunque no llegue nada nuevo: se mira cada minuto.
setInterval(() => { if ($('.bandeja2') && document.visibilityState === 'visible' && puedeRedibujar() && !document.querySelector('.bandeja2 details[data-flota][open], .bandeja2 details.emojis[open]')) redibujar({ soloSiCambio: true }); }, 60e3);
/** ¿Se puede redibujar sin estorbar? No con un diálogo abierto. */
const puedeRedibujar = () => db.sesion.actual() && !document.querySelector('dialog[open]') && !(esperandoYappy && rutaDe(location.hash) === 'plan');
/** Salir del editor del bot: solo se pregunta si de verdad se perdería algo. */
const dejarElBot = () => !(rutaDe(hashMostrado) === 'bot' && flujo.haySinGuardar()) || confirm('Tu navegador no pudo guardar el borrador del bot. ¿Salir y perder los cambios?');

const abrirElDelChat = () => abrirMensajes({ db, I, esc, aviso, conv: db.conversaciones().find(c => c.id === $('#chat-id')?.value), alEnviar: redibujar });
/** Quiso escribirle con las 24 h vencidas: se le recomienda tener mensajes aprobados (o usar los que ya tiene). */
async function recomendarAprobado(abrir) {
  const r = await db.mensajesPropios();
  const hay = r.mensajes?.some(m => m.estado === 'aprobada');
  aviso(`Pasaron más de 24 h: WhatsApp no deja escribirle libremente. ${hay ? 'Usa uno de tus mensajes aprobados.' : 'Es momento de crear tu mensaje y mandarlo a aprobar.'}`,
    true, null, { texto: hay ? 'Ver mis mensajes' : 'Crear mensaje', href: location.hash || '#', alTocar: abrir });
}
/** Panel del chat con las 24 h vencidas: los mensajes aprobados que van con ese cliente, para mandarlos de un toque. */
async function ponerSugeridos(abrirTodos) {
  const caja = $('[data-sugeridos]'); if (!caja) return;
  const { sugeridos: conv_id, contacto } = caja.dataset, lista = $('div', caja);
  const r = await db.mensajesPropios();
  if (!caja.isConnected) return;
  if (r.error) { caja.hidden = true; return; }
  const conv = db.conversaciones().find(c => c.id === conv_id);
  const van = sugeridos(r.mensajes, {
    cotizacion: db.cotizaciones().some(q => q.contacto_id === contacto && ['nuevo', 'contactado', 'cotizado'].includes(q.etapa)),
    cobro: db.cobros().some(cb => cb.contacto_id === contacto && cb.estado !== 'pagado'),
  });
  const otro = $('#otro-mensaje'); if (otro && !van.length && db.soyDueno()) otro.textContent = 'Crear mi mensaje';
  lista.innerHTML = van.map(m => `<article class="sug"><b>${esc(m.titulo)}</b><p>${esc(db.rellenarMensaje(m.cuerpo, contacto))}</p>
      <button type="button" class="btn btn--verde btn--mini" data-sug="${esc(m.nombre)}">${I.enviar} Enviar</button></article>`).join('')
    + (van.length ? '<button type="button" class="enlace-btn" data-todos>Ver todos mis mensajes</button>'
      : db.soyDueno() ? '<button type="button" class="btn btn--suave btn--mini" data-todos>Crear un mensaje aprobado</button>' : '<p>El dueño todavía no ha creado mensajes.</p>');
  $('[data-todos]', lista)?.addEventListener('click', () => abrirTodos(conv));
  $$('[data-sug]', lista).forEach(b => b.addEventListener('click', async () => {
    b.disabled = true; b.textContent = 'Enviando…';
    const s = await db.enviarMensajePropio(conv_id, van.find(m => m.nombre === b.dataset.sug));
    if (s.error) { if (b.isConnected) { b.disabled = false; b.textContent = 'Enviar'; } return aviso(s.error, true); }
    aviso('Mensaje enviado. Cuando te responda, podrás escribirle libremente por 24 h.');
    redibujar();
  }));
}

function enlazar(vista) {
  enlazarPlan(vista);
  const abrirMenu = $('#abrir-menu');
  abrirMenu?.setAttribute('aria-expanded', String(document.body.classList.contains('menu-abierto')));
  abrirMenu?.addEventListener('click', () => abrirMenu.setAttribute('aria-expanded', String(document.body.classList.toggle('menu-abierto'))));
  $$('.lado a').forEach(a => a.addEventListener('click', () => { document.body.classList.remove('menu-abierto'); abrirMenu?.setAttribute('aria-expanded', 'false'); }));
  $('#cel-mas')?.addEventListener('click', () => document.body.classList.toggle('menu-abierto'));
  $('#cel-velo')?.addEventListener('click', () => document.body.classList.remove('menu-abierto'));
  $$('.cel-tabs a, .cel-logo').forEach(a => a.addEventListener('click', () => document.body.classList.remove('menu-abierto')));
  $('#cel-yo')?.addEventListener('click', e => {
    e.stopPropagation();   // si no, el clic «fuera de la cuenta» la vuelve a cerrar
    const abierta = document.body.classList.toggle('menu-abierto'), c = $('#cuenta');
    if (c) c.open = abierta;
  });
  // Menú encogido: solo los iconos, para dejar más espacio (se recuerda en este navegador).
  $$('#pedir-ayuda, [data-ayuda]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); abrirAyuda(); }));
  $$('#avisos, #avisos-arriba').forEach(b => b.addEventListener('click', async () => {
    const r = await avisos.ponerAvisos(!avisos.avisosPuestos());
    aviso({ apagados: 'Avisos apagados', listos: 'Listo: te avisamos cuando llegue un mensaje, con el portal abierto.', 'solo-sonido': 'Sonará cuando llegue un mensaje. Para ver el aviso, permite las notificaciones en el navegador.' }[r]);
    redibujar();
  }));
  $$('#arriba-buscar, #cel-buscar').forEach(b => b.addEventListener('click', () => {
    const poner = () => $('#filtro-cli')?.focus();
    if ($('#filtro-cli')) return poner();
    window.addEventListener('hashchange', () => setTimeout(poner, 0), { once: true });
    location.hash = '#/clientes';
  }));
  // «Herramientas» se cierra al tocar fuera o al elegir
  const mas = $('.arriba__mas');
  if (mas) document.addEventListener('click', e => { if (mas.open && (!mas.contains(e.target) || e.target.closest('a'))) mas.open = false; });
  $('#plegar').addEventListener('click', () => {
    const mini = document.body.classList.toggle('lado-mini');
    try { localStorage.setItem('lado-mini', mini ? '1' : '0'); } catch { /* sin almacenamiento: dura hasta recargar */ }
  });
  panel.conectar({
    elegir: (seccion, vista, href) => {
      if (seccion === 'cobros') { COB.tab = vista === 'pagados' ? 'pagados' : 'activos'; COB.vista = vista === 'cliente' ? 'cliente' : 'cobro'; COB.cuantos = 12; }
      if (seccion === 'reportes') vistaReporte = vista;
      if (location.hash === href) render(); else location.hash = href;
    },
    apariencia: clave => {
      const tema = clave === 'claro' ? 'claro' : 'oscuro';
      try { localStorage.setItem('enlaza-tema', tema); } catch { /* sin almacenamiento: dura hasta recargar */ }
      ponerTema(tema);
      $('#tema')?.setAttribute('aria-checked', String(tema === 'oscuro'));
      $('.flujo4--fl')?.classList.toggle('flujo4--oscuro', tema === 'oscuro');
      $('.fl5')?.classList.toggle('fl5--oscuro', tema === 'oscuro');
    },
  });
  // claro u oscuro: se cambia sin cerrar el menú, para verlo al momento
  $('#tema')?.addEventListener('click', e => {
    const tema = temaOscuro() ? 'claro' : 'oscuro';
    try { localStorage.setItem('enlaza-tema', tema); } catch { /* sin almacenamiento: dura hasta recargar */ }
    ponerTema(tema);
    e.currentTarget.setAttribute('aria-checked', String(tema === 'oscuro'));
    $('.flujo4--fl')?.classList.toggle('flujo4--oscuro', tema === 'oscuro');   // el lienzo del bot, si está abierto
    $('.fl5')?.classList.toggle('fl5--oscuro', tema === 'oscuro');
  });
  // menú de la cuenta: se cierra al tocar fuera, con Escape o al elegir una opción
  const cuenta = $('#cuenta');
  if (cuenta) {
    document.addEventListener('click', e => { if (cuenta.open && !cuenta.contains(e.target)) cuenta.open = false; });
    cuenta.addEventListener('keydown', e => { if (e.key === 'Escape') { cuenta.open = false; $('summary', cuenta).focus(); } });
    $$('.micuenta__item', cuenta).forEach(x => x.addEventListener('click', () => { cuenta.open = false; }));
    // al pie del menú se abre pegado al botón: hacia abajo si cabe y, si no, hacia arriba
    cuenta.addEventListener('toggle', () => {
      const m = $('.micuenta__menu', cuenta);
      if (!cuenta.open || !cuenta.classList.contains('micuenta--lado')) return;
      const b = $('summary', cuenta).getBoundingClientRect(), cabe = innerHeight - b.bottom > m.offsetHeight + 12;
      m.style.top = cabe ? `${b.bottom + 6}px` : 'auto';
      m.style.bottom = cabe ? 'auto' : `${innerHeight - b.top + 6}px`;
    });
  }
  // En la demostración de la portada, salir o crear cuenta abre el panel completo en la página entera.
  if (db.INCRUSTADA) {
    $('#salir').addEventListener('click', () => { top.location.href = '/app/'; });
    const dc = $('#demo-crear');
    if (dc) dc.addEventListener('click', () => { top.location.href = '/app/#registro'; });
  } else {
    $('#salir').addEventListener('click', async () => { if (!dejarElBot()) return; flujo.salir(); await db.salir(); history.replaceState(null, '', location.pathname); entrar(); });
    const demoCrear = $('#demo-crear');
    if (demoCrear) demoCrear.addEventListener('click', async () => { if (!dejarElBot()) return; flujo.salir(); await db.salir(); history.replaceState(null, '', location.pathname); registro(); });
  }
  const buscar = $('#buscar');
  buscar?.addEventListener('keydown', e => { if (e.key === 'Enter') location.hash = '#/clientes/' + encodeURIComponent(buscar.value.trim()); });
  if (vista === 'clientes') { const [, , f] = location.hash.split('/'); if (f && buscar) buscar.value = decodificar(f); }

  // quien llegó por Instagram, Telegram o la página no tiene teléfono: se puede editar sin inventarle uno
  const sinTelefono = x => !!x.id && !x.telefono;
  const camposCliente = (x = {}) => {
    const origenes = [...new Set([...db.ORIGENES, ...(x.origen ? [x.origen] : [])])];
    return campo('Nombre', `<input name="nombre" required maxlength="80" value="${esc(x.nombre || '')}" autocomplete="off">`) + campo(sinTelefono(x) ? 'Teléfono (opcional)' : 'Teléfono (WhatsApp)', `<input name="telefono" type="tel" placeholder="6000-0000"${sinTelefono(x) ? '' : ' required'} value="${esc(x.telefono ? telTexto(x.telefono) : '')}">`) +
      campo('¿Cómo llegó?', `<select name="origen">${origenes.map(o => `<option${o === x.origen ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`) + campo('Qué necesita', `<input name="nota" placeholder="Ej.: mudanza local" value="${esc(x.nota || '')}">`)
      + (db.hayExtras() ? campo('Correo (opcional)', `<input name="correo" type="email" maxlength="200" value="${esc(x.correo || '')}" autocomplete="off">`) : '');
  };
  // nombre sin espacios sueltos y teléfono válido (Panamá: celular de 8 dígitos o fijo de 7; otro país: con +)
  const validoCliente = (d, x = {}) => !d.nombre.trim() ? 'Escribe el nombre del cliente.'
    : d.correo?.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.correo.trim()) ? 'Ese correo no está bien escrito.'
    : !(sinTelefono(x) && !d.telefono.trim()) && !db.normalizarTelefono(d.telefono) ? 'Escribe un teléfono válido: celular de Panamá (6000-0000) o, si es de otro país, con + y su código (+1 305 555 0100).' : null;
  const datosCliente = d => ({ ...d, nombre: d.nombre.trim(), nota: String(d.nota || '').trim(), telefono: telTexto(d.telefono) });
  const abrirCliente = () => dialogo('Nuevo cliente', camposCliente(),
    d => { const mal = validoCliente(d); if (mal) return mal; const r = db.crearContacto(datosCliente(d)); if (r.error) return r.error; if (d.correo !== undefined) db.ponerCorreo(r.id, d.correo); aviso('Cliente agregado'); render(); });
  $('#nuevo-cliente')?.addEventListener('click', abrirCliente);
  $$('[data-editar-cliente]').forEach(b => b.addEventListener('click', () => {
    const x = db.contacto(b.dataset.editarCliente);
    dialogo('Editar cliente', camposCliente(x), d => { const mal = validoCliente(d, x); if (mal) return mal; const r = db.editarContacto(x.id, datosCliente(d)); if (r.error) return r.error; if (d.correo !== undefined) db.ponerCorreo(x.id, d.correo); aviso('Cliente actualizado'); render(); });
  }));
  const editarCot = id => {
    const q = db.cotizaciones().find(x => x.id === id); if (!q) return;
    let sel;
    const dlg = dialogo(`Cotización #${q.numero}`, HUECO_LINEAS + campo('Servicio', `<input name="servicio" required value="${esc(q.servicio)}">`) + campo('Monto ($)', `<input name="monto" type="number" min="0" step="0.01" required value="${q.monto || ''}">`),
      d => {
        const { lineas, error } = sel.leer(); if (error) return error;
        if (!d.servicio.trim() || !(+d.monto > 0)) return 'Escribe el servicio y un monto mayor a cero.';
        db.editarCotizacion(q.id, { servicio: d.servicio.trim(), monto: +d.monto, lineas }); aviso('Cotización actualizada'); render();
      });
    sel = selectorLineas($('[data-lin]', dlg), { texto: $('[name=servicio]', dlg), monto: $('[name=monto]', dlg), inicial: Rp.lineasDe(q.lineas) });
  };
  $$('[data-editar-cot]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); editarCot(b.dataset.editarCot); }));
  $$('[data-anular]').forEach(b => b.addEventListener('click', () => {
    const cb = db.cobros().find(x => x.id === b.dataset.anular); if (!cb) return;
    dialogo(`Anular factura ${db.numFactura(cb.numero)}`, `<p>Se quita de tus cobros (${esc(cb.concepto)} · ${dinero(cb.monto)}). El número ${db.numFactura(cb.numero)} no se vuelve a usar, para que tus facturas sigan en orden.</p>${Cl.abonado(cb) ? `<p class="nota">Tiene ${dinero(Cl.abonado(cb))} abonados: al anular, ese dinero deja de contar como cobrado.</p>` : ''}`,
      () => { db.anularCobro(cb.id); aviso('Cobro anulado'); render(); }, 'Anular');
  }));

  const sinClientes = () => { if (db.contactos().length) return false; aviso('Primero agrega un cliente'); location.hash = '#/clientes'; return true; };
  // Desde el chat: la cotización nueva se puede mandar de una vez con las opciones Aceptar / Rechazar.
  const enChat = () => !!$('#chat-id') && rutaDe(location.hash) === 'conversaciones';
  const abrirCot = sel => {
    if (sinClientes()) return;
    let prod;
    const dlg = dialogo('Nueva cotización',
      campo('Cliente', `<select name="contacto_id"${enChat() ? ' disabled' : ''}>${opcionesContactos(sel)}</select>`) + (enChat() ? `<input type="hidden" name="contacto_id" value="${esc(sel)}">` : '') +
      HUECO_LINEAS +
      campo('Servicio', '<input name="servicio" required placeholder="Ej.: mudanza de 2 recámaras">') + campo('Monto ($)', '<input name="monto" type="number" min="0" step="0.01" required>') +
      (enChat() ? `<label class="check-linea"><input type="checkbox" name="enviar" checked><span>Mandarla al chat con las opciones <b>Aceptar</b>, <b>Rechazar</b> y <b>Tengo una duda</b></span></label>` : ''),
      d => {
        const { lineas, error } = prod.leer(); if (error) return error;
        if (!d.servicio.trim() || !(+d.monto > 0)) return 'Escribe el servicio y un monto mayor a cero.';
        const q = db.crearCotizacion({ ...d, lineas });
        if (d.enviar) mandarAlChat('cotizacion', q.id); else { aviso('Cotización creada'); render(); }
      }, enChat() ? 'Crear' : 'Guardar');
    prod = selectorLineas($('[data-lin]', dlg), { texto: $('[name=servicio]', dlg), monto: $('[name=monto]', dlg) });
  };
  // Manda al cliente una cotización, un cobro o un seguimiento ('cotizacion' | 'cobro' | 'seguimiento'), desde el chat,
  // la ficha, el tablero o Cobros. Todo sale desde la plataforma; nunca se abre WhatsApp solo:
  //  - cuenta real con WhatsApp conectado: por la API, sin importar las 24 h (el servidor manda el mensaje con
  //    botones dentro de la ventana o el aprobado por Meta fuera de ella; si ese todavía no está aprobado, lo explica);
  //  - demostración: se simula aquí mismo (aparece en el chat del cliente, con sus botones);
  //  - cuenta real sin conectar: aviso para conectar y, como segunda opción, «Enviar desde mi celular».
  async function mandarAlChat(tipo, id, { recordar = false } = {}) {
    const esCobro = tipo === 'cobro', esSeguir = tipo === 'seguimiento';
    const doc = (esCobro ? db.cobros() : db.cotizaciones()).find(c => c.id === id); if (!doc) return;
    const x = db.contacto(doc.contacto_id);
    if (db.enviando(tipo, id)) return;   // ya va saliendo
    // fuera del chat (tablero, Cobros), el aviso lleva a la conversación donde quedó el mensaje
    const verChat = cid => (!cid || enChat() ? null : { texto: 'Ver el chat', href: `#/conversaciones/${encodeURIComponent(cid)}` });
    const resuelto = () => { if (esCobro) guardarDia(resolverHoy(leerDia(), new Date().toDateString(), `2:${id}`)); };
    const botones = esCobro ? 'Formas de pago, Ya pagué y Tengo una duda' : 'Aceptar, Rechazar y Tengo una duda';
    const envio = db.modoEnvio(x.id);
    if (envio === 'demo') {
      const { conv } = db.simularEnvio(x.id, tipo, id);
      resuelto();
      aviso(esSeguir ? 'Seguimiento enviado (demostración): ya aparece en su chat.'
        : `${esCobro ? 'Enviado' : 'Enviada'} (demostración): así le llega a tu cliente, con las opciones ${botones}.`, false, null, verChat(conv));
      return redibujar();
    }
    if (envio === 'sin-conectar') {
      avisoSinConectar(x.telefono, textoCelular(tipo, doc, { recordar }), () => {
        if (esCobro) db.marcarRecordatorio(id); else if (esSeguir) db.marcarSeguimiento(id); else db.enviarCotizacion(id);
        resuelto();
        redibujar();
      });
      return redibujar();
    }
    aviso(esCobro ? 'Enviando el cobro…' : esSeguir ? 'Enviando el seguimiento…' : 'Enviando la cotización…');
    const r = await db.enviarAlCliente(x.id, tipo, id);
    if (!r.error) resuelto();
    redibujar();
    // plantilla en revisión o rechazada, número sin permiso, etc.: se explica aquí (no se abre WhatsApp)
    if (r.error) return aviso(r.error, true);
    const listo = esCobro ? 'Cobro enviado: el cliente puede ver las formas de pago o avisar que ya pagó.'
      : esSeguir ? (r.plantilla ? 'Seguimiento enviado con el mensaje para retomar el chat (pasaron más de 24 h).' : 'Seguimiento enviado.')
      : 'Cotización enviada: el cliente puede aceptarla o rechazarla desde el chat.';
    const porCorreo = !esSeguir && db.canalDelCliente(x.id) === 'correo' ? ' Por correo, responde con el número de la opción.' : '';
    aviso(r.plantilla && !esSeguir ? `${listo} Como pasaron más de 24 h, salió con el mensaje aprobado por WhatsApp.` : listo + porCorreo, false, null, verChat(r.conversacion_id));
  }
  // desde la barra del chat: primero se ve qué se va a mandar, y de ahí sale
  const revisarEnvio = (tipo, id) => {
    const esCobro = tipo === 'cobro';
    const doc = (esCobro ? db.cobros() : db.cotizaciones()).find(c => c.id === id); if (!doc) return;
    const x = db.contacto(doc.contacto_id);
    const d = dialogo(esCobro ? `Cobro ${db.numFactura(doc.numero)}` : `Cotización #${doc.numero}`,
      `<p class="envio-resumen"><span>${esc(esCobro ? doc.concepto : doc.servicio)}</span><b>${dinero(esCobro ? Cl.saldo(doc) : doc.monto)}</b></p>
      <p class="nota">Le llega a ${esc(x.nombre)} con las opciones <b>${esCobro ? 'Formas de pago' : 'Aceptar'}</b>, <b>${esCobro ? 'Ya pagué' : 'Rechazar'}</b> y <b>Tengo una duda</b>.</p>
      ${esCobro ? '' : '<p><button type="button" class="enlace-btn" data-cambiar>Cambiar el servicio o el precio</button></p>'}`,
      () => { mandarAlChat(tipo, id); }, 'Enviar al chat');
    $('[data-cambiar]', d)?.addEventListener('click', () => { d.close(); editarCot(id); });
  };
  $$('[data-revisar-cot]').forEach(b => b.addEventListener('click', () => revisarEnvio('cotizacion', b.dataset.revisarCot)));
  $$('[data-revisar-cob]').forEach(b => b.addEventListener('click', () => revisarEnvio('cobro', b.dataset.revisarCob)));
  $$('[data-cot-chat]').forEach(b => b.addEventListener('click', () => { b.disabled = true; mandarAlChat('cotizacion', b.dataset.cotChat); }));
  $$('[data-cob-chat]').forEach(b => b.addEventListener('click', () => { b.disabled = true; mandarAlChat('cobro', b.dataset.cobChat); }));
  // A qué cotización va el cobro (opcional): por defecto, la abierta más reciente del cliente.
  // Esa pasa a Agendado al crear el cobro y a Ganado cuando se pague.
  // lo que ya se le cobró de esa cotización (los anulados no cuentan): así no se cobra dos veces sin darse cuenta
  const cobrosDeCot = qid => db.cobros().filter(cb => cb.cotizacion_id === qid && cb.estado !== 'anulado');
  const cubierta = q => { const ya = cobrosDeCot(q.id).reduce((s, cb) => s + Number(cb.monto || 0), 0); return ya > 0 && ya >= Number(q.monto || 0) - 0.005; };
  const opcionesCotizacion = cid => {
    const qs = db.cotizacionesAbiertas(cid), elegida = qs.find(q => !cubierta(q))?.id;
    return `<option value="">Ninguna</option>` + qs.map(q => `<option value="${esc(q.id)}"${q.id === elegida ? ' selected' : ''}>#${q.numero} · ${esc(q.servicio)} · ${dinero(q.monto)}${cobrosDeCot(q.id).length ? ' · ya tiene cobro' : ''}</option>`).join('');
  };
  const abrirCobro = sel => {
    if (sinClientes()) return;
    const cliente = sel || db.contactos()[0]?.id;
    let prod, confirmada = '';
    const d = dialogo('Nuevo cobro',
      `<p class="dialogo__numero">Factura <b class="mono">${db.numFactura(db.siguienteFactura())}</b><span>El número se pone solo y sigue en orden.</span></p>` +
      campo('Cliente', `<select name="contacto_id"${enChat() ? ' disabled' : ''}>${opcionesContactos(cliente)}</select>`) + (enChat() ? `<input type="hidden" name="contacto_id" value="${esc(sel)}">` : '') +
      campo('Cotización', `<select name="cotizacion_id" aria-describedby="nota-cot-cobro">${opcionesCotizacion(cliente)}</select>`) +
      '<p class="nota" id="nota-cot-cobro">Al crear el cobro, esa cotización pasa a Agendado; cuando te pague, a Ganado.</p>' +
      '<p class="nota nota--ojo" data-ya-cobrada role="status" hidden></p>' +
      HUECO_LINEAS + '<p class="nota" data-lin-de-cot hidden>Los productos salen de la cotización.</p>' +
      campo('Concepto', '<input name="concepto" required placeholder="Ej.: mudanza del sábado">') +
      campo('Monto ($)', '<input name="monto" type="number" min="0" step="0.01" required>') + campo('Vence', `<input name="vence" type="date" required value="${fechaLocal(7)}">`) +
      (enChat() ? `<label class="check-linea"><input type="checkbox" name="enviar" checked><span>Mandarlo al chat con las opciones <b>Formas de pago</b>, <b>Ya pagué</b> y <b>Tengo una duda</b></span></label>` : ''),
      datos => {
        const { lineas, error } = prod.leer(); if (error) return error;
        if (!datos.concepto.trim() || !(+datos.monto > 0) || !datos.vence) return 'Completa el concepto, el monto y la fecha.';
        // cobrada por completo: la primera vez avisa; si vuelve a tocar, se crea (puede ser a propósito)
        const q = datos.cotizacion_id && db.cotizaciones().find(x => x.id === datos.cotizacion_id);
        if (q && cubierta(q) && confirmada !== q.id) { confirmada = q.id; return `La cotización #${q.numero} ya está cobrada por completo. Si de verdad quieres cobrarla otra vez, toca «${enChat() ? 'Crear' : 'Guardar'}» de nuevo.`; }
        const cb = db.crearCobro({ ...datos, concepto: datos.concepto.trim(), lineas });
        if (datos.enviar) mandarAlChat('cobro', cb.id); else { aviso('Cobro agregado'); render(); }
      }, enChat() ? 'Crear' : 'Guardar');
    // al cambiar de cliente, cambian sus cotizaciones
    const selCli = $('select[name=contacto_id]', d), selCot = $('select[name=cotizacion_id]', d);
    const concepto = $('[name=concepto]', d), monto = $('[name=monto]', d), hueco = $('[data-lin]', d);
    prod = selectorLineas(hueco, { texto: concepto, monto });
    // si la cotización ya trae sus productos no se piden otra vez, y de ella salen el concepto y el monto
    let deCot = { texto: '', monto: '' };
    const segunCotizacion = () => {
      const q = db.cotizaciones().find(x => x.id === selCot.value), trae = !!Rp.lineasDe(q?.lineas).length;
      const antes = q ? cobrosDeCot(q.id) : [], ojo = $('[data-ya-cobrada]', d);
      ojo.hidden = !antes.length;
      ojo.textContent = antes.length ? `Ojo: la cotización #${q.numero} ya tiene ${antes.map(cb => `el cobro ${db.numFactura(cb.numero)} por ${dinero(cb.monto)}`).join(' y ')}.` : '';
      hueco.hidden = trae; $('[data-lin-de-cot]', d).hidden = !trae;
      const nuevo = trae ? { texto: q.servicio, monto: String(q.monto || '') } : { texto: '', monto: '' };
      if (!concepto.value || concepto.value === deCot.texto) concepto.value = nuevo.texto;
      if (!monto.value || monto.value === deCot.monto) monto.value = nuevo.monto;
      deCot = nuevo;
    };
    segunCotizacion();
    selCot.addEventListener('change', segunCotizacion);
    if (selCli && !selCli.disabled) selCli.addEventListener('change', () => { selCot.innerHTML = opcionesCotizacion(selCli.value); segunCotizacion(); });
  };
  const nuevaCot = $('#nueva-cot'); if (nuevaCot) nuevaCot.addEventListener('click', () => abrirCot());
  const nuevoCobro = $('#nuevo-cobro'); if (nuevoCobro) nuevoCobro.addEventListener('click', () => abrirCobro());
  $$('#cel-crear, #pn-crear').forEach(b => b.addEventListener('click', () => {
    const dueno = db.soyDueno();
    hojaCrear([
      ['Vender', [['cot', 'Cotización', 'El precio de un servicio para un cliente.'], ['cobro', 'Cobro', 'Lo que te deben, con recordatorio por WhatsApp.']]],
      ['Agregar', [['cliente', 'Cliente', 'Nombre y teléfono, para escribirle y cobrarle.'],
        ...(dueno ? [['producto', 'Producto o servicio', 'Tu lista de precios: la usan el bot y las cotizaciones.'],
          ['pago', 'Forma de pago', 'Yappy, transferencia o efectivo: sale en tus cobros.'],
          ['persona', 'Alguien a tu equipo', 'Para que atienda los chats contigo.']] : [])]],
    ], que => ({
      cot: () => abrirCot(), cobro: () => abrirCobro(), cliente: abrirCliente, producto: dialogoProductos,
      pago: () => dialogoPago({ db, esc, dialogo, aviso }, {}, render), persona: () => { location.hash = '#/ajustes/equipo'; },
    })[que]?.());
  }));
  $$('[data-cot-para]').forEach(b => b.addEventListener('click', () => abrirCot(b.dataset.cotPara)));
  $$('[data-cobro-para]').forEach(b => b.addEventListener('click', () => abrirCobro(b.dataset.cobroPara)));
  // Clientes: tocar la fila (o el nombre) abre su ficha; los botones y enlaces de la fila siguen haciendo lo suyo
  $$('#filas-cli tr[data-id]').forEach(tr => tr.addEventListener('click', e => {
    if (e.target.closest('a, button:not([data-ficha-cli])')) return;
    ventanaCliente(tr.dataset.id, { cotizar: abrirCot, cobrar: abrirCobro, editar: id => $(`[data-editar-cliente="${CSS.escape(id)}"]`)?.click() });
  }));

  $$('[data-pagado]').forEach(b => b.addEventListener('click', () => dialogoRegistrarPago(b.dataset.pagado)));
  $$('[data-cob-vista]').forEach(b => b.addEventListener('click', () => { COB.vista = b.dataset.cobVista; render(); $(`[data-cob-vista="${COB.vista}"]`)?.focus({ preventScroll: true }); }));
  // un cobro pagado por error (o cuyo pago no entró) vuelve a pendiente
  $$('[data-pendiente]').forEach(b => b.addEventListener('click', () => {
    const cb = db.cobros().find(x => x.id === b.dataset.pendiente); if (!cb) return;
    const x = db.contacto(cb.contacto_id);
    dialogo(`Marcar pendiente la factura ${db.numFactura(cb.numero)}`,
      `<p>${esc(x.nombre)} · ${esc(cb.concepto)} · ${dinero(cb.monto)}. El pago se quita de lo cobrado y el cobro vuelve a «pendiente»${cb.cotizacion_id ? '. Si su cotización está en Ganado por este pago, vuelve a Agendado' : ''}.</p>`,
      () => { db.marcarPendiente(cb.id); aviso('Listo: el cobro vuelve a estar pendiente'); render(); }, 'Marcar pendiente');
  }));
  // comprobantes de pago: ver (Cobros, ficha y chat), confirmar el pago o decir que no corresponde
  $$('[data-cob-tab]').forEach(b => b.addEventListener('click', () => { COB.tab = b.dataset.cobTab; COB.cuantos = 12; render(); }));
  $('[data-cob-mas]')?.addEventListener('click', () => { COB.cuantos += 12; render(); });
  $('#cob-buscar')?.addEventListener('input', e => buscarCobros(e.target.value));
  $$('[data-ver-comprobante]').forEach(b => b.addEventListener('click', () => {
    const cb = db.cobros().find(x => x.id === b.dataset.verComprobante); if (cb) verComprobante(cb.comprobante_ruta, cb);
  }));
  // lo que no salió desde la bandeja: reintentar (con la misma clave, no se duplica) o quitarlo
  $$('[data-reintentar]').forEach(b => b.addEventListener('click', async () => {
    const contactoId = $('#chat-contacto')?.value;
    const envio = db.reintentarMensaje(b.dataset.reintentar);
    redibujar();
    alSalir(await envio, contactoId);
  }));
  $$('[data-quitar-msj]').forEach(b => b.addEventListener('click', () => { db.quitarMensaje(b.dataset.quitarMsj); redibujar(); }));
  $$('[data-ver-msj]').forEach(b => b.addEventListener('click', () => {
    const conv = db.conversaciones().find(c => c.id === $('#chat-id')?.value);
    const m = conv?.mensajes[+b.dataset.verMsj]; if (!m?.comprobante) return;
    // si es el comprobante que el cobro está esperando confirmar, se puede confirmar desde ahí mismo
    verComprobante(m.comprobante, db.cobros().find(cb => cb.comprobante_ruta === m.comprobante) ?? null);
  }));
  $$('[data-confirmar]').forEach(b => b.addEventListener('click', () => confirmarPagoUI(b.dataset.confirmar, b)));
  $$('[data-no-corresponde]').forEach(b => b.addEventListener('click', () => noCorrespondeUI(b.dataset.noCorresponde)));
  $$('[data-periodo]').forEach(b => b.addEventListener('click', () => { periodoReporte = b.dataset.periodo; render(); }));
  enlazarTablero();
  ponerCifras();
  // Cobros («Recordar») y tablero de Cotizaciones («Enviar», «Seguir»): salen desde la plataforma, como desde el chat
  $$('[data-recordar]').forEach(b => b.addEventListener('click', () => { b.disabled = true; mandarAlChat('cobro', b.dataset.recordar, { recordar: true }); }));
  $$('[data-seguir]').forEach(b => b.addEventListener('click', () => { b.disabled = true; mandarAlChat('seguimiento', b.dataset.seguir); }));
  $$('[data-enviar-cot]').forEach(b => b.addEventListener('click', () => { b.disabled = true; mandarAlChat('cotizacion', b.dataset.enviarCot); }));
  // lo que todavía va saliendo no se puede volver a mandar, aunque la pantalla se haya dibujado otra vez
  for (const [atributo, tipo] of [['data-cot-chat', 'cotizacion'], ['data-enviar-cot', 'cotizacion'], ['data-revisar-cot', 'cotizacion'], ['data-revisar-cob', 'cobro'], ['data-cob-chat', 'cobro'], ['data-recordar', 'cobro'], ['data-seguir', 'seguimiento']]) {
    $$(`[${atributo}]`).forEach(b => { if (db.enviando(tipo, b.getAttribute(atributo))) { b.disabled = true; b.textContent = 'Enviando…'; } });
  }
  $$('[data-escribir]').forEach(a => a.addEventListener('click', () => { if (db.escribioCliente(a.dataset.escribir)) setTimeout(() => { aviso('Su cotización pasó a Contactado'); redibujar(); }, 300); }));
  $$('[data-auto]').forEach(b => b.addEventListener('click', () => { const a = db.alternarAutomatizacion(b.dataset.auto); aviso(`${a.nombre}: ${a.activa ? 'activada' : 'pausada'}`); render(); }));

  // selector «Mover a» de una cotización
  $$('[data-mover]').forEach(s => s.addEventListener('change', () => { db.moverCotizacion(s.dataset.mover, s.value); aviso('Cotización movida'); render(); }));
  // la flecha regresa a donde estaba (lista de chats u «Hoy toca»)
  $('[data-volver]')?.addEventListener('click', e => {
    if (!/#\/(conversaciones$|cotizaciones)/.test(veniaDe)) return;   // entró directo: va a la lista
    e.preventDefault(); history.back();
  });
  $$('[data-agenda-ver]').forEach(b => b.addEventListener('click', () => { HOY.ver = HOY.ver === b.dataset.agendaVer ? 'todo' : b.dataset.agendaVer; redibujar(); }));
  $$('[data-agenda-mas]').forEach(b => b.addEventListener('click', () => { const id = b.dataset.agendaMas; if (!HOY.abiertos.delete(id)) HOY.abiertos.add(id); redibujar(); }));
  $('#agenda-de')?.addEventListener('change', e => { HOY.de = e.target.value; redibujar(); });
  $$('[data-resolver]').forEach(b => b.addEventListener('click', () => { db.ponerEstado(b.dataset.resolver, 'resuelta'); aviso('Chat resuelto. Si el cliente vuelve a escribir, se abre solo.'); redibujar(); }));
  $('[data-hoy-mas-cot]')?.addEventListener('click', () => { HOY.cuantas += 15; redibujar(); });
  ajustarHoy();

  // ---- bandeja: escribir, respuestas rápidas, buscar, filtrar y pausar el bot del chat
  const escribir = $('#escribir');
  if (escribir) {
    const campoTexto = $('textarea', escribir);
    const crecer = () => { campoTexto.style.height = 'auto'; campoTexto.style.height = Math.min(campoTexto.scrollHeight, 160) + 'px'; };
    campoTexto.addEventListener('input', crecer);
    // Enter envía; Shift + Enter hace salto de línea
    campoTexto.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); escribir.requestSubmit(); } });
    conectarAnadir(escribir, campoTexto, crecer);
    if (antesDeRedactar && antesDeRedactar.chat !== $('#chat-id')?.value) antesDeRedactar = null;
    const volver = $('[data-deshacer]', escribir);
    if (volver) volver.hidden = !antesDeRedactar;
    const ponerTexto = v => { const t = $('#escribir textarea'); t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); t.focus(); };
    volver?.addEventListener('click', () => { if (antesDeRedactar) ponerTexto(antesDeRedactar.texto); antesDeRedactar = null; volver.hidden = true; volver.closest('details').open = false; });
    $$('[data-redactar]', escribir).forEach(b => b.addEventListener('click', async () => {
      const chat = $('#chat-id').value, como = b.dataset.redactar, menu = b.closest('details');
      menu.open = false;
      let texto = $('#escribir textarea').value.trim();
      if (como === 'espanol') {
        // lo último que escribió el cliente, desde la última respuesta del negocio
        const msjs = db.conversaciones().find(c => c.id === chat)?.mensajes ?? [];
        const ultimo = msjs.findLastIndex(m => m.dir === 'in'), desde = msjs.slice(0, ultimo).findLastIndex(m => m.dir === 'out') + 1;
        texto = msjs.slice(desde, ultimo + 1).filter(m => m.dir === 'in').map(m => m.texto).join('\n').slice(-2000);
        if (!texto) return aviso('El cliente todavía no ha escrito.', true);
      } else if (!texto) return aviso('Escribe primero tu mensaje y después lo retocamos.', true);
      aviso(como === 'espanol' || como === 'ingles' ? 'Traduciendo…' : 'Retocando…');
      const r = await db.redactarTexto(como, texto).catch(() => ({ error: 'La IA no respondió. Inténtalo otra vez.' }));
      if ($('#chat-id')?.value !== chat) return;
      if (!r.texto) return aviso(r.error || 'La IA no respondió.', true);
      if (como === 'espanol') return dialogo('Lo que escribió, en español', `<p class="resumen-ia">${esc(r.texto)}</p>`, () => null, 'Listo');
      antesDeRedactar = { chat, texto: $('#escribir textarea').value };
      ponerTexto(r.texto);
      const v = $('[data-deshacer]'); if (v) v.hidden = false;
    }));
    $$('[data-ia]').forEach(b => b.addEventListener('click', async () => {
      const chat = $('#chat-id').value, accion = b.dataset.ia, botones = $$('[data-ia]');
      const menu = b.closest('details'), rotulo = $('summary span', menu);
      menu.open = false;
      botones.forEach(x => { x.disabled = true; });
      rotulo.textContent = accion === 'sugerir' ? 'Pensando…' : 'Leyendo…';
      const r = await db.ayudaIA(chat, accion).catch(() => ({ error: 'La IA no respondió. Inténtalo otra vez.' }));
      botones.forEach(x => { x.disabled = false; });
      rotulo.textContent = 'IA';
      if ($('#chat-id')?.value !== chat) return;          // ya está en otro chat
      if (!r.texto) return aviso(r.error || 'La IA no respondió.', true);
      if (accion === 'resumir') return dialogo('Resumen del chat', `<p class="resumen-ia">${esc(r.texto)}</p>`, () => null, 'Listo');
      // el borrador queda en el cuadro: la persona lo revisa y lo manda
      const t = $('#escribir textarea');
      if (t.value.trim() && !t.value.includes(r.texto)) t.value = `${t.value.trim()}\n${r.texto}`;
      else t.value = r.texto;
      t.dispatchEvent(new Event('input', { bubbles: true })); t.focus();
    }));
    $$('[data-voz]', escribir).forEach(b => b.addEventListener('click', () => {
      if (b.dataset.voz === 'grabar') grabarVoz(b.dataset.canal);
      else if (b.dataset.voz === 'enviar') enviarVoz();
      else borrarVoz();
    }));
    $('#archivo')?.addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) mandarArchivo($('#chat-id').value, f); });
    // pegar una captura de pantalla en el cuadro la prepara para enviar
    campoTexto.addEventListener('paste', e => {
      const f = [...(e.clipboardData?.files ?? [])][0];
      if (f && $('#archivo')) { e.preventDefault(); mandarArchivo($('#chat-id').value, f); }
    });
    $$('[data-rapida]', escribir).forEach(b => b.addEventListener('click', () => {
      b.closest('details').open = false;
      campoTexto.value = rapidas()[+b.dataset.rapida][1]; crecer(); campoTexto.focus();
    }));
    $('[data-por-celular]', escribir)?.addEventListener('click', () => {
      if (!campoTexto.value.trim()) { aviso('Escribe primero el mensaje.', true); return campoTexto.focus(); }
      escribir.requestSubmit();
    });
    $$('[data-escribe]', escribir).forEach(b => b.addEventListener('click', () => {
      notaDeChat = b.dataset.escribe === 'nota' ? $('#chat-id').value : null;
      redibujar(); $('#escribir textarea')?.focus();
    }));
    $$('[data-emoji]', escribir).forEach(b => b.addEventListener('click', () => {
      const i = campoTexto.selectionStart ?? campoTexto.value.length, j = campoTexto.selectionEnd ?? i;
      campoTexto.value = campoTexto.value.slice(0, i) + b.dataset.emoji + campoTexto.value.slice(j);
      b.closest('details').open = false; crecer(); campoTexto.focus();
      campoTexto.setSelectionRange(i + b.dataset.emoji.length, i + b.dataset.emoji.length);
    }));
    // contestando desde «Pendientes»: se abre el que sigue (en celular se queda en el chat)
    const siguientePendiente = () => {
      if (filtroChat !== 'responder' || !MENU_AL_LADO.matches) return;
      const actual = $('#chat-id')?.value;
      const fila = $$('#lista-chats .conv2').find(a => !a.hidden && a.dataset.chat !== actual && a.dataset.desde);
      if (fila) location.hash = `#/conversaciones/${encodeURIComponent(fila.dataset.chat)}`;
    };
    escribir.addEventListener('submit', async e => {
      e.preventDefault();
      const texto = campoTexto.value.trim();
      const modoChat = $('#chat-modo').value, contactoChat = $('#chat-contacto').value;
      // con las 24 h vencidas se recomienda un mensaje aprobado, haya escrito algo o no (el borrador se queda)
      if (modoChat === 'plantilla' && notaDeChat !== $('#chat-id').value) return recomendarAprobado(abrirElDelChat);
      if (!texto) return;
      // Nota interna: va a la ficha del cliente y termina aquí; nunca se le manda.
      if (notaDeChat === $('#chat-id').value) {
        const antes = db.contacto(contactoChat).nota || '';
        const cuando = new Date().toLocaleDateString('es-PA', { day: 'numeric', month: 'short' });
        const firma = conEquipo() ? ` · ${db.persona(db.miId())?.nombre?.split(' ')[0] ?? ''}` : '';   // quién la escribió
        db.guardarNota(contactoChat, `${antes}${antes ? '\n' : ''}${cuando}${firma}: ${texto}`.slice(-2000));
        campoTexto.value = ''; notaDeChat = null;
        aviso('Nota guardada en la ficha del cliente');
        return redibujar();
      }
      // Demostración: el mensaje se agrega al chat (simulado), sin abrir WhatsApp.
      if (modoChat === 'demo') {
        const { movio } = db.simularEnvio(contactoChat, 'texto', null, texto);
        campoTexto.value = ''; crecer();
        if (movio) aviso('Su cotización pasó a Contactado');
        redibujar();
        return siguientePendiente();
      }
      // Cuenta real sin WhatsApp conectado: se explica; desde el celular solo si lo elige (el borrador se queda).
      if (modoChat === 'sin-conectar') {
        return avisoSinConectar($('#chat-tel').value, texto, () => { if (db.escribioCliente(contactoChat)) redibujar(); });
      }
      // Messenger e Instagram fuera de las 24 h: no hay mensaje aprobado para retomar; el borrador se queda
      if (modoChat === 'cerrado') return aviso('Pasaron más de 24 h desde su último mensaje: no se le puede escribir hasta que te vuelva a escribir.', true);
      const chat = $('#chat-id').value;
      const envio = db.escribirMensaje(chat, texto);
      campoTexto.value = ''; crecer(); redibujar();   // la burbuja aparece ya, con «Enviando…»
      const hilo = $('#hilo'); if (hilo) hilo.scrollTop = hilo.scrollHeight;
      siguientePendiente();
      const salio = await envio;
      alSalir(salio, contactoChat);
      if (salio.fuera24h) recomendarAprobado(abrirElDelChat);
    });
  }
  // Fuera de las 24 h: el mensaje aprobado para retomar la conversación (plantilla retomar_conversacion)
  const retomarChat = $('#retomar-chat');
  if (retomarChat) retomarChat.addEventListener('click', async () => {
    const chat = $('#chat-id').value, contactoId = $('#chat-contacto').value;
    retomarChat.disabled = true;
    aviso('Enviando el mensaje para retomar el chat…');
    const r = await db.enviarMensaje(chat, '', { retomar: true });
    if (r.error) { if (retomarChat.isConnected) retomarChat.disabled = false; return aviso(r.error, true); }
    db.escribioCliente(contactoId, { soloLocal: true });   // el servidor ya movió sus cotizaciones
    aviso('Mensaje enviado. Cuando te responda, podrás escribirle libremente por 24 h.');
    redibujar();
  });
  const mensajes = conv => abrirMensajes({ db, I, esc, aviso, conv, alEnviar: redibujar });
  $('#otro-mensaje')?.addEventListener('click', () => mensajes(db.conversaciones().find(c => c.id === $('#chat-id').value)));
  $('[data-mensajes]')?.addEventListener('click', () => mensajes(null));
  ponerSugeridos(mensajes);
  const hilo = $('#hilo'); if (hilo) hilo.scrollTop = hilo.scrollHeight;
  ponerArchivos();
  $('[data-mis-respuestas]')?.addEventListener('click', misRespuestas);
  const nuevaEtiqueta = $('#nueva-etiqueta');
  if (nuevaEtiqueta) {
    const agregar = () => {
      const t = nuevaEtiqueta.value.trim(); if (!t) return;
      const x = db.contacto(nuevaEtiqueta.dataset.contacto);
      if ((x.etiquetas ?? []).length >= 10) return aviso('Cada cliente puede tener hasta 10 etiquetas.', true);
      nuevaEtiqueta.value = '';
      db.ponerEtiquetas(x.id, [...(x.etiquetas ?? []), t]); redibujar();
    };
    nuevaEtiqueta.addEventListener('change', agregar);
    nuevaEtiqueta.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } });
  }
  $$('[data-quitar-etiqueta]').forEach(b => b.addEventListener('click', () => {
    const x = db.contacto(b.dataset.contacto);
    db.ponerEtiquetas(x.id, (x.etiquetas ?? []).filter(t => t !== b.dataset.quitarEtiqueta)); redibujar();
  }));
  $('#ficha-correo')?.addEventListener('change', e => {
    const mal = db.ponerCorreo(e.target.dataset.contacto, e.target.value);
    if (mal) return aviso(mal, true);
    aviso('Correo guardado'); redibujar();
  });
  $$('[data-unir]').forEach(b => b.addEventListener('click', () => {
    db.enlazarPersona(b.dataset.contacto, b.dataset.unir); aviso('Fichas unidas'); redibujar();
  }));
  $('[data-separar]')?.addEventListener('click', e => { db.separarPersona(e.currentTarget.dataset.separar); aviso('Ficha separada'); redibujar(); });
  $('[data-unir-con]')?.addEventListener('click', e => {
    const x = db.contacto(e.currentTarget.dataset.unirCon);
    const otras = db.contactos().filter(c => c.id !== x.id && !(x.persona && c.persona === x.persona)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    if (!otras.length) return aviso('No hay otra ficha para unir.');
    dialogo(`Unir a ${x.nombre}`, `<p class="tenue">Úsalo cuando la misma persona te escribe por dos lados. No se borra nada: cada chat sigue en su canal y lo puedes separar.</p>
      ${campo('Con quién', `<select name="otro">${otras.map(c => `<option value="${esc(c.id)}">${esc(c.nombre)}${c.telefono ? ` · ${esc(telTexto(c.telefono))}` : ''}</option>`).join('')}</select>`)}`,
      ({ otro }) => { db.enlazarPersona(x.id, otro); aviso('Fichas unidas'); setTimeout(redibujar); }, 'Unir');
  });
  const notas = $('#ficha-nota');
  if (notas) {
    let espera;
    const estado = t => { const e = $('#nota-estado'); if (e) e.textContent = t; };
    const guardarla = () => { clearTimeout(espera); db.guardarNota(notas.dataset.contacto, notas.value); estado('Guardado'); };
    notas.addEventListener('input', () => { estado('Guardando…'); clearTimeout(espera); espera = setTimeout(guardarla, 800); });
    notas.addEventListener('change', guardarla);
  }
  $$('[data-etapa-ficha]').forEach(b => b.addEventListener('click', () => {
    if (b.getAttribute('aria-pressed') === 'true') return;
    db.moverCotizacion(b.dataset.etapaFicha, b.dataset.etapa);
    aviso(b.dataset.etapa === 'perdido' ? 'Cotización marcada como perdida' : `Cotización en ${db.ETAPAS.find(e => e.id === b.dataset.etapa).nombre}`);
    redibujar();
  }));
  $('[data-copiar-mapa]')?.addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(e.currentTarget.dataset.copiarMapa); aviso('Enlace copiado'); } catch (_) { aviso('No se pudo copiar. Ábrelo en el mapa y cópialo de ahí.', true); }
  });
  $('[data-quitar-baja]')?.addEventListener('click', e => { db.quitarBaja(e.currentTarget.dataset.quitarBaja); aviso('Vuelve a recibir recordatorios'); redibujar(); });
  $('[data-insertar-pagos]')?.addEventListener('click', () => {
    const caja = $('#escribir textarea'); if (!caja) return;
    if (notaDeChat) { notaDeChat = null; redibujar(); }
    const c = $('#escribir textarea'); c.value = db.textoPagos(); c.dispatchEvent(new Event('input', { bubbles: true }));
    document.body.classList.remove('ficha-abierta'); c.focus();
  });
  $('#chat-estado')?.addEventListener('change', e => {
    db.ponerEstado($('#chat-id').value, e.target.value);
    aviso(e.target.value === 'resuelta' ? 'Chat resuelto. Si el cliente vuelve a escribir, se abre solo.' : `Chat ${ESTADOS_CHAT[e.target.value].toLowerCase()}`);
    redibujar();
  });
  $('#chat-asignado')?.addEventListener('change', e => {
    db.asignar($('#chat-id').value, e.target.value);
    aviso(e.target.value ? (e.target.value === db.miId() ? 'Lo atiendes tú' : `Lo atiende ${nombreCorto(e.target.value)}`) : 'Quedó sin asignar');
    redibujar();
  });
  const chatId = $('#chat-id');
  if (chatId) {
    const id = chatId.value;
    // el chat abierto queda fijo en la dirección: si llega un mensaje de otro cliente y se redibuja, sigue este
    if (rutaDe(location.hash) === 'conversaciones' && decodificar(location.hash.split('/')[2] || '') !== id) history.replaceState(null, '', `#/conversaciones/${encodeURIComponent(id)}`);
    // «leído» solo si de verdad se está viendo (no con la pestaña en segundo plano)
    if (db.enModoReal() && document.visibilityState === 'visible') db.leerConversacion(id);
    // un chat cuyos mensajes no entraron en la carga: se traen ahora
    if ($('#hilo[data-cargar]')) db.cargarMensajes(id).then(ok => { if (ok && $('#chat-id')?.value === id && puedeRedibujar()) redibujar(); });
  }
  const buscarChat = $('#buscar-chat');
  if (buscarChat) {
    const aplicar = () => {
      const q = buscarChat.value.trim().toLowerCase();
      let vistos = 0;
      $$('#lista-chats .conv2').forEach(a => {
        const ok = (!q || a.dataset.buscar.includes(q)) && (filtroChat === 'todos' || a.dataset[filtroChat] === '1')
          && (filtroCanal === 'todos' || a.dataset.canal === filtroCanal)
          // buscando se ve todo: un chat resuelto no se pierde
          && (!!q || pasaEstado(a.dataset.estado, filtroEstado)) && (filtroDe === 'todos' || a.dataset.de === filtroDe) && conEtiqueta(a);
        a.hidden = !ok; if (ok) vistos++;
      });
      // en «Pendientes» va primero el que más lleva esperando; en las demás, lo más reciente
      const caja = $('#lista-chats'), nada = $('.lista2__nada');
      const filas = $$('#lista-chats .conv2');
      filas.forEach((a, j) => { a.dataset.puesto ??= j; });
      filas.sort(filtroChat === 'responder'
        ? (a, b) => (Number(a.dataset.desde) || Infinity) - (Number(b.dataset.desde) || Infinity) || a.dataset.puesto - b.dataset.puesto
        : (a, b) => a.dataset.puesto - b.dataset.puesto).forEach(a => caja.insertBefore(a, nada));
      $('.lista2__nada').hidden = vistos > 0;
      // cuántos filtros del menú están puestos (si no, no se sabe por qué faltan chats)
      const enMenu = $('#bj-filtros [data-filtro="' + filtroChat + '"]');
      const puestos = [filtroCanal !== 'todos', filtroEstado !== 'vivos', filtroDe !== 'todos', !!filtroEtiqueta, !!enMenu].filter(Boolean).length;
      const n = $('.bj__n'), limpiar = $('[data-limpiar]');
      if (n) { n.textContent = puestos; n.hidden = !puestos; n.parentElement.classList.toggle('puesto', !!puestos); }
      if (limpiar) limpiar.hidden = !puestos;
      // los números de las pestañas cuentan solo el canal elegido
      const delCanal = $$('#lista-chats .conv2').filter(a => (filtroCanal === 'todos' || a.dataset.canal === filtroCanal)
        && pasaEstado(a.dataset.estado, filtroEstado) && (filtroDe === 'todos' || a.dataset.de === filtroDe) && conEtiqueta(a));
      const cuenta = { todos: delCanal.length, ...Object.fromEntries(['sinleer', 'responder', 'persona', 'mio'].map(f => [f, delCanal.filter(a => a.dataset[f] === '1').length])) };
      $$('[data-filtro]').forEach(b => { const n = $('span', b); if (n) n.textContent = cuenta[b.dataset.filtro]; });
    };
    buscarChat.addEventListener('input', aplicar);
    const marcar = () => $$('[data-filtro]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.filtro === filtroChat)));
    $$('[data-filtro]').forEach(b => b.addEventListener('click', () => {
      // un filtro del menú se quita tocándolo otra vez
      filtroChat = b.closest('.bj__menu') && filtroChat === b.dataset.filtro ? 'todos' : b.dataset.filtro;
      marcar(); aplicar();
    }));
    $('[data-limpiar]')?.addEventListener('click', () => {
      filtroChat = 'todos'; filtroCanal = 'todos'; filtroEstado = 'vivos'; filtroDe = 'todos'; filtroEtiqueta = '';
      for (const [s, v] of [['#filtro-canal', 'todos'], ['#filtro-estado', 'vivos'], ['#filtro-de', 'todos'], ['#filtro-etiqueta', '']]) if ($(s)) $(s).value = v;
      marcar(); aplicar();
    });
    $('#filtro-canal')?.addEventListener('change', e => { filtroCanal = e.target.value; aplicar(); });
    $('#filtro-estado')?.addEventListener('change', e => { filtroEstado = e.target.value; aplicar(); });
    $('#filtro-de')?.addEventListener('change', e => { filtroDe = e.target.value; aplicar(); });
    $('#filtro-etiqueta')?.addEventListener('change', e => { filtroEtiqueta = e.target.value; aplicar(); });
    aplicar();
  }
  // la ficha del cliente: en computadora es una ventana (se abre tocando su foto o su nombre); en el celular, un cajón
  const verFicha = $('#ver-ficha');
  if (verFicha) {
    const chat = $('#chat-id').value;
    if (fichaDeChat !== chat) document.body.classList.remove('ficha-abierta');   // otro chat: la ficha empieza cerrada
    fichaDeChat = chat;
    const abierta = () => document.body.classList.contains('ficha-abierta');
    const poner = si => {
      document.body.classList.toggle('ficha-abierta', si);
      verFicha.setAttribute('aria-expanded', String(si));
      if (si) $('#ficha-cliente .ficha2__cerrar')?.focus(); else verFicha.focus();
    };
    verFicha.setAttribute('aria-expanded', String(abierta()));
    verFicha.addEventListener('click', () => poner(!abierta()));
    $('[data-cerrar-ficha]')?.addEventListener('click', () => poner(false));
    $('#ficha-cliente').addEventListener('keydown', e => { if (e.key === 'Escape' && abierta()) poner(false); });
    // al cotizar, cobrar o mandar algo desde la ficha, la ventana se quita de en medio
    $$('#ficha-cliente :is([data-cot-para], [data-cobro-para], [data-cot-chat], [data-cob-chat], [data-editar-cot], [data-ver-comprobante])').forEach(b => b.addEventListener('click', () => document.body.classList.remove('ficha-abierta')));
    $$('[data-ficha-tab]').forEach(b => b.addEventListener('click', () => {
      fichaPestana = b.dataset.fichaTab;
      $$('[data-ficha-tab]').forEach(x => x.setAttribute('aria-selected', x === b));
      $$('.fc__panel').forEach(p => { p.hidden = p.id !== `fc-panel-${fichaPestana}`; });
    }));
    $$('.fc__sec').forEach(d => d.addEventListener('toggle', () => (d.open ? plegadas.delete(d.id) : plegadas.add(d.id))));
  } else document.body.classList.remove('ficha-abierta');
  $$('[data-pausar-bot]').forEach(b => b.addEventListener('click', () => {
    const pausar = b.dataset.pausado !== '1';
    db.pausarBot(b.dataset.pausarBot, pausar);
    aviso(pausar ? 'Bot pausado 12 h en este chat: atiendes tú' : 'El bot vuelve a responder en este chat');
    render();
  }));

  // ---- Ajustes → Canales: las tarjetas (cada ventana enlaza sus botones al abrirse)
  enlazarCanales(document);

  // ---- filtros de Clientes: nombre o teléfono, etapa y orden
  const filtroInput = $('#filtro-cli');
  if (filtroInput) {
    const tbody = $('#filas-cli');
    const filas = $$('tr[data-id]', tbody);
    const aplicar = () => {
      const q = sinTildes(filtroInput.value.trim()), digitos = filtroInput.value.replace(/\D/g, '');
      const orden = $('#orden-cli').value; filtroCli.orden = orden;
      const ordenadas = [...filas].sort((a, b) => orden === 'az' ? a.dataset.nombre.localeCompare(b.dataset.nombre, 'es')
        : orden === 'za' ? b.dataset.nombre.localeCompare(a.dataset.nombre, 'es') : b.dataset.creado.localeCompare(a.dataset.creado));
      let vistos = 0;
      ordenadas.forEach(tr => {
        const ok = (!q || tr.dataset.nombre.includes(q) || (digitos.length >= 3 && tr.dataset.tel.includes(digitos)))
          && (filtroCli.etapa === 'todos' || (filtroCli.etapa === 'accion' ? tr.dataset.accion === '1' : tr.dataset.etapa === filtroCli.etapa));
        tr.hidden = !ok; if (ok) vistos++;
        tbody.insertBefore(tr, $('.sin-resultados', tbody));
      });
      $('.sin-resultados', tbody).hidden = vistos > 0;
      const total = filas.length;
      $('#cuenta-cli').textContent = vistos === total ? plural(total, 'cliente', 'clientes') : `${vistos} de ${plural(total, 'cliente', 'clientes')}`;
    };
    filtroInput.addEventListener('input', aplicar);
    $('#orden-cli').addEventListener('change', aplicar);
    $$('[data-etapa-f]').forEach(b => b.addEventListener('click', () => {
      filtroCli.etapa = b.dataset.etapaF;
      $$('[data-etapa-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      aplicar();
    }));
    $('#limpiar-filtros').addEventListener('click', () => {
      filtroInput.value = ''; filtroCli.etapa = 'todos';
      $$('[data-etapa-f]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.etapaF === 'todos')));
      aplicar(); filtroInput.focus();
    });
    aplicar();
  }

  // ---- primeros pasos (Inicio)
  const ocultarPasos = $('#ocultar-pasos');
  if (ocultarPasos) ocultarPasos.addEventListener('click', () => {
    try { localStorage.setItem(CLAVE_PASOS, '1'); } catch { /* sin almacenamiento: vuelve a salir al recargar */ }
    $('.pasos-ini')?.remove();
  });

  // ---- bot de WhatsApp
  flujo.iniciar();

  // ---- formas de pago
  const ventanaPago = { db, esc, dialogo, aviso };
  $('#nuevo-pago')?.addEventListener('click', () => dialogoPago(ventanaPago, {}, render));
  $('[data-yp-cambiar]')?.addEventListener('click', () => abrirYappyNegocio(db.yappyNegocio()?.comercio_id));
  $('[data-yp-quitar]')?.addEventListener('click', () => {
    if (!confirm('¿Desconectar tu Yappy? Los enlaces de pago dejan de cobrar.')) return;
    db.quitarYappy().then(r => { if (!r.ok) return aviso(r.error || 'No se pudo desconectar.', true); aviso('Yappy desconectado.'); render(); });
  });
  $('[data-tp-cambiar]')?.addEventListener('click', () => abrirTiloPayNegocio(db.tilopayNegocio()?.api_user));
  $('[data-tp-quitar]')?.addEventListener('click', () => {
    if (!confirm('¿Desconectar tu TiloPay? Tus clientes dejan de poder pagar con tarjeta.')) return;
    db.quitarTiloPay().then(r => { if (!r.ok) return aviso(r.error || 'No se pudo desconectar.', true); aviso('TiloPay desconectado.'); render(); });
  });
  $$('[data-copiar-enlace]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copiarEnlace); aviso('Enlace copiado. Pégalo en el chat de tu cliente.'); } catch (_) { aviso('No se pudo copiar el enlace.', true); }
  }));
  $$('[data-mover-pago]').forEach(b => b.addEventListener('click', () => {
    if (!db.moverPago(b.dataset.moverPago, +b.dataset.dir)) return;
    render();
    // el foco sigue en la misma forma de pago (si ya llegó al borde, en el otro botón)
    const mismo = $(`[data-mover-pago="${b.dataset.moverPago}"][data-dir="${b.dataset.dir}"]`);
    (mismo && !mismo.disabled ? mismo : $(`[data-mover-pago="${b.dataset.moverPago}"][data-dir="${-b.dataset.dir}"]`))?.focus();
  }));
  $$('[data-editar-pago]').forEach(b => b.addEventListener('click', () => {
    const pago = db.pagos().find(x => x.id === b.dataset.editarPago);
    if (pago) dialogoPago(ventanaPago, { pago }, render);
  }));
  $$('[data-quitar-pago]').forEach(b => b.addEventListener('click', () => {
    const quitado = db.quitarPago(b.dataset.quitarPago); if (!quitado) return;
    aviso(`Forma de pago quitada: ${quitado.p.titulo}`, false, () => { db.restaurarPago(quitado); aviso('Forma de pago restaurada'); render(); });
    render();
  }));

  const formEq = $('#form-equipo');
  if (formEq) formEq.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(formEq)), boton = $('button', formEq);
    boton.disabled = true;
    const error = await db.invitarAlEquipo(d.correo, d.nombre);
    if (error) { boton.disabled = false; return void ($('#error-equipo').textContent = error); }
    aviso('Invitación lista. Envíasela para que entre.'); redibujar();
  });
  $('#reparto')?.addEventListener('change', e => {
    db.ponerReparto(e.target.value);
    aviso(e.target.value === 'no' ? 'Los chats ya no se reparten solos' : 'Listo: los chats nuevos se reparten solos');
  });
  $$('[data-copiar-invitacion]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(textoInvitacion(b.dataset.copiarInvitacion)); aviso('Invitación copiada'); }
    catch (_) { aviso('No se pudo copiar.', true); }
  }));
  $$('[data-quitar-persona]').forEach(b => b.addEventListener('click', () => dialogo('Quitar del equipo',
    `<p>${esc(b.dataset.nombre)} dejará de ver los chats y los datos del negocio. Sus chats quedan sin asignar.</p>`,
    () => { db.quitarDelEquipo(b.dataset.quitarPersona).then(error => { aviso(error || 'Listo, ya no está en tu equipo', !!error); redibujar(); }); }, 'Quitar')));

  const formN = $('#form-negocio');
  if (formN) formN.addEventListener('submit', e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(formN));
    if (!String(d.nombre).trim()) { aviso('Escribe el nombre de tu negocio.', true); return $('[name=nombre]', formN).focus(); }
    // el teléfono, con el mismo formato que los demás (si se entiende; si no, tal cual)
    db.actualizarNegocio({ ...d, telefono: d.telefono.trim() ? telTexto(d.telefono) : '' }); aviso('Datos guardados'); render();
  });
  const rein = $('#reiniciar');
  if (rein) rein.addEventListener('click', () => dialogo('Restablecer datos de ejemplo',
    '<p>Se borra todo lo que agregaste o cambiaste en esta demostración (clientes, cotizaciones, cobros, bot y formas de pago) y vuelven los datos de ejemplo. No se puede deshacer.</p>',
    () => { db.reiniciar(); aviso('Datos de ejemplo restablecidos'); location.hash = '#/inicio'; render(); }, 'Restablecer'));
}

/** Falló la red al cargar el negocio: no es lo mismo que no tener negocio. */
function errorDeCarga() {
  document.body.innerHTML = `<main class="error-carga"><div class="vacio2">${I.escudo}<b>No se pudo cargar tu negocio</b>
    <p>Parece un problema de conexión. Tus datos están bien guardados.</p><button class="btn btn--tinta" id="reintentar">Reintentar</button></div></main>`;
  $('#reintentar').addEventListener('click', async () => {
    let r = 'error';
    try { r = await db.reintentar(); } catch (e) { console.error('[portal]', e); }
    if (r === 'error') return aviso('Todavía sin conexión. Inténtalo en un momento.');
    if (r === 'sin-negocio') return bienvenida();
    if (!location.hash || location.hash === '#/') location.hash = '#/inicio';
    render();
  });
}

// «Pagar con Yappy» de la web: /app/?pagar=<plan>. Se recuerda (un día) mientras crea la cuenta, entra o confirma
// el correo; al llegar a su negocio se abre Tu plan con ese plan y Yappy listo.
const PAGAR = 'enlaza-pagar';
let irAPagar = false;
function recordarPago() {
  const plan = new URLSearchParams(location.search).get('pagar');
  if (plan === null) return;
  if (db.PLANES_PAGOS[plan]) try { localStorage.setItem(PAGAR, JSON.stringify({ plan, hasta: Date.now() + 864e5 })); } catch { /* sin almacenamiento */ }
  history.replaceState(null, '', location.pathname + location.hash);
}
function pagoPedido() {
  try {
    const p = JSON.parse(localStorage.getItem(PAGAR));
    if (p && p.hasta > Date.now() && db.PLANES_PAGOS[p.plan]) return p.plan;
  } catch { /* sin almacenamiento o dato roto */ }
  return null;
}
function olvidarPago() { try { localStorage.removeItem(PAGAR); } catch { /* sin almacenamiento */ } }
/** En «Crear cuenta» y «Entrar», para que sepa que sigue en camino a pagar. */
function avisoDePago(accion) {
  const plan = pagoPedido();
  if (!plan) return '';
  const P = db.PLANES_PAGOS[plan];
  return `<p class="pago-camino">${LOGO_YAPPY}<span>Plan <b>${P.nombre}</b> · ${dolares(P.precio)} al mes. ${accion} y pagas con Yappy.</span></p>`;
}

const contadorPestana = () => { const n = db.conversaciones().filter(c => c.no_leidos).length; return n ? `(${n}) ` : ''; };
/** Llegó algo: se avisa de lo que escribieron los clientes (con equipo, solo lo mío o lo que nadie tiene). */
function avisarNuevos() {
  const nuevos = avisos.nuevosDe(db.conversaciones())
    .filter(({ conv }) => !conv.asignado_a || conv.asignado_a === db.miId() || !db.hayEquipo());
  if (!nuevos.length) return;
  document.title = contadorPestana() + document.title.replace(/^\(\d+\) /, '');
  // el chat que se está mirando no necesita aviso
  const fuera = nuevos.filter(({ conv }) => document.visibilityState !== 'visible' || !location.hash.endsWith(`/${encodeURIComponent(conv.id)}`));
  if (!fuera.length) return;
  const { conv, mensaje } = fuera.at(-1);
  avisos.mostrar({ titulo: db.contacto(conv.contacto_id).nombre, cuerpo: String(mensaje.texto).slice(0, 140), chat: conv.id,
    alTocar: () => { location.hash = `#/conversaciones/${encodeURIComponent(conv.id)}`; } });
}

async function arrancar() {
  // el enlace directo al chat de un negocio (#/chat/<clave>): solo el chat, sin entrar al portal
  const suelto = /^#\/chat\/([A-Za-z0-9_-]{4,64})$/.exec(location.hash);
  if (suelto) return chatSuelto(suelto[1]);
  // Si algo no se pudo guardar en Supabase, se avisa y se muestra lo que de verdad quedó.
  // (mientras se escribe en el editor del bot no se redibuja: se perdería lo escrito)
  db.cuandoFalle(texto => {
    aviso(texto, true);
    if (!puedeRedibujar() || (rutaDe(location.hash) === 'bot' && flujo.escribiendo())) return;
    redibujar();
  });
  // Llegó un mensaje (tiempo real): se vuelve a dibujar sin perder lo que estaba escribiendo.
  // Cuando la base pone el número definitivo de una cotización o factura, se vuelve a dibujar.
  const alCambiarDatos = () => {
    avisarNuevos();
    if (!puedeRedibujar()) return;
    // en el editor del bot y en Ajustes no se vuelve a dibujar: borraría lo que está escribiendo
    if (['bot', 'ajustes'].includes(rutaDe(location.hash))) return;
    redibujar({ soloSiCambio: true });
  };
  db.cuandoNumere(alCambiarDatos);
  db.cuandoCambie(alCambiarDatos);
  // La sesión se cerró (en otra pestaña) o venció: a la pantalla de entrar, con el motivo.
  db.cuandoSalga(motivo => {
    paseEquipo = null;
    $$('dialog').forEach(d => d.remove());
    flujo.salir();
    history.replaceState(null, '', location.pathname);
    entrar(motivo);
  });
  let estado = 'fuera';
  try { estado = await db.iniciar(); } catch (e) { console.error('[portal] no se pudo iniciar', e); }
  if (estado === 'sin-cdn') return sinLibreria();
  recordarPago();
  // Desde la página principal: /app/#registro abre «Crea tu cuenta» y /app/#demo entra directo a la demostración.
  if (estado === 'fuera' && location.hash === '#registro') return registro();
  if (estado === 'fuera' && location.hash === '#demo') { await db.entrarDemo(); location.hash = '#/inicio'; return render(); }
  if (estado === 'fuera') return entrar();
  if (estado === 'error') return errorDeCarga();
  if (estado === 'recuperar') return claveNueva();
  if (estado === 'sin-negocio') return bienvenida();
  if (!location.hash || location.hash === '#/') location.hash = '#/inicio';
  avisos.olvidarVistos(); avisos.nuevosDe(db.conversaciones());   // lo que ya estaba no se avisa
  render();
  // el plan, a dónde pagar y si es administrador de Enlaza (para el menú de la cuenta)
  if (db.enModoReal()) db.cargarSuscripcion().then(r => { if (!r?.error && puedeRedibujar()) redibujar({ soloSiCambio: true }); });
  if (COBRO_EN_LINEA && db.enModoReal()) db.cargarYappy().then(r => { if (!r?.error && puedeRedibujar()) redibujar({ soloSiCambio: true }); });
  if (COBRO_EN_LINEA && db.enModoReal()) db.cargarTiloPay().then(r => { if (!r?.error && puedeRedibujar()) redibujar({ soloSiCambio: true }); });
  // volvió de pagar en TiloPay: /app/?pago=<orden>#… → se confirma y se limpia la dirección
  const orden = new URLSearchParams(location.search).get('pago');
  if (orden && db.enModoReal()) {
    history.replaceState(null, '', location.pathname + '#/plan');
    if (/^[0-9a-f]{32}$/.test(orden)) verificarPagoEnLinea(orden);
  }
}
let veniaDe = '';   // la pantalla anterior, para la flecha de volver del chat en celular
addEventListener('hashchange', e => {
  veniaDe = new URL(e.oldURL).hash;
  // el enlace directo al chat abierto desde el mismo portal: se carga solo el chat
  if (/^#\/chat\//.test(location.hash)) return location.reload();
  if (!db.sesion.actual()) return;
  // salir del editor del bot con cambios sin guardar: si cancela, se queda en el bot
  if (!dejarElBot()) { history.replaceState(null, '', hashMostrado); return; }
  // dentro de la misma pantalla (p. ej. pasar de un chat a otro) no se repite la entrada: la lista se queda donde
  // estaba, igual que la búsqueda; solo cambia lo que tiene que cambiar
  if (rutaDe(location.hash) === rutaDe(hashMostrado)) redibujar(); else render();
});
// pestañas (role=tablist): las flechas, Inicio y Fin pasan de una a otra; el foco sigue en la pestaña aunque se redibuje
document.addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const tab = e.target.closest?.('[role="tab"]'), lista = tab?.closest('[role="tablist"]'); if (!lista) return;
  const tabs = $$('[role="tab"]:not(:disabled)', lista), i = tabs.indexOf(tab); if (i < 0) return;
  e.preventDefault();
  const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  const dato = [...tabs[j].attributes].find(a => a.name.startsWith('data-'));
  tabs[j].click();
  (dato && $(`[role="tab"][${dato.name}="${CSS.escape(dato.value)}"]`) || tabs[j]).focus();
});
// los menús de la bandeja (filtros, respuestas, caritas) se cierran al tocar fuera o con Escape
const MENUS_BANDEJA = '.bandeja2 details[data-flota][open], .bandeja2 details.emojis[open]';
document.addEventListener('click', e => { for (const d of document.querySelectorAll(MENUS_BANDEJA)) if (!d.contains(e.target)) d.open = false; });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  for (const d of document.querySelectorAll(MENUS_BANDEJA)) { d.open = false; d.querySelector('summary')?.focus(); }
});
// tocar fuera de la ficha (el velo) la cierra
document.addEventListener('click', e => {
  if (e.target !== document.body || !document.body.classList.contains('ficha-abierta')) return;
  document.body.classList.remove('ficha-abierta');
  const b = $('#ver-ficha'); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); }
});
// al volver a la pestaña, el chat abierto queda leído (con la pestaña oculta no se marca)
document.addEventListener('visibilitychange', () => {
  const chat = $('#chat-id')?.value;
  if (document.visibilityState === 'visible' && chat && db.enModoReal() && db.sesion.actual()) db.leerConversacion(chat);
});
arrancar();
