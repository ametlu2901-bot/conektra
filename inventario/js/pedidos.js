// Pedidos y consultas a proveedores, con la conversación por correo al lado.
import * as L from './logica.js?v=111';
import { S, $, $$, al, copiar, esc, dinero, hoy, puede, mia, yo, producto, proveedor, dialogo, avisar, repintar, hacer, guardar } from './ui.js?v=111';

const ESTADOS = { borrador: 'Sin enviar', aprobar: 'Espera aprobación', enviado: 'Sin respuesta', recibido: 'Recibido', cancelado: 'Cancelado', cerrado: 'Cerrada' };
const TONOS = { borrador: '', aprobar: 'ambar', enviado: 'ambar', confirmado: 'verde', recibido: 'verde', cancelado: 'rojo', cerrado: '' };
const estadoPedido = o => ESTADOS[o.estado] ?? (o.llega ? `Respondido · llega ${o.llega}` : o.tipo === 'consulta' ? 'Respondida' : 'Respondido');
const pastilla = o => `<span class="pastilla ${TONOS[o.estado] ?? ''}">${esc(estadoPedido(o))}</span>`;
const envia = monto => L.puedeEnviar(S.E, yo(), monto);
const precios = () => puede('plata') || puede('enviar');
const arma = () => puede('pedir') || puede('enviar');
const nombreDe = o => proveedor(o.proveedorId)?.nombre ?? 'Sin proveedor';
const miCorreo = () => S.E.correo.direccion;
const firma = () => yo().nombre;
/** Con cuentas de verdad la app no manda ni recibe correos: lo manda la persona y anota lo que le contesten. */
const aMano = () => !!S.servidor;
function mandar(o, m, v) {
  const digitos = (v?.telefono ?? '').replace(/\D/g, ''), asunto = m.asunto || L.nombrePedido(o);
  return `<div class="mandar">${v?.correo ? `<a class="btn mini" href="mailto:${encodeURIComponent(v.correo).replace('%40', '@')}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(m.texto)}">Abrir en mi correo</a>` : ''}
    ${digitos.length >= 7 ? `<a class="btn-linea mini" target="_blank" rel="noopener noreferrer" href="https://wa.me/${digitos.length === 8 ? '507' : ''}${digitos}?text=${encodeURIComponent(m.texto)}">WhatsApp</a>` : ''}
    <button type="button" class="btn-linea mini" data-copiar-mensaje="${o.mensajes.indexOf(m)}">Copiar</button></div>`;
}

const ICONOS = {
  correo: '<path d="M3 6h18v12H3z"/><path d="M3 7l9 6 9-6"/>',
  clip: '<path d="M8 12.5l6.5-6.5a3 3 0 0 1 4.2 4.2l-8.2 8.2a5 5 0 0 1-7-7l8-8"/>',
};
const icono = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONOS[n]}</svg>`;

// ---------- lo que se ve ----------
function correoHtml(o, m, v, lectura = false) {
  const suyo = m.de === 'prov';
  if (aMano()) {
    const de = suyo ? (v?.contacto || v?.nombre || 'Proveedor') : m.de;
    return `<article class="correo ${suyo ? 'entra' : 'sale'}">
    <header><span class="cara">${esc(de.slice(0, 1).toUpperCase())}</span><div><b>${esc(de)}</b><small>${esc(suyo ? `Lo anotó ${m.anotadoPor ?? ''}` : v ? `Para ${v.nombre}` : '')}</small></div>
      <time>${esc(L.fechaLegible(m.fecha, hoy()))} ${esc(m.hora)}</time></header>
    ${suyo ? '' : `<p class="asunto">${esc(m.asunto || L.nombrePedido(o))}</p>`}
    <p class="cuerpo">${esc(m.texto)}</p>${suyo || lectura ? '' : mandar(o, m, v)}</article>`;
  }
  const de = suyo ? (v?.contacto || v?.nombre || 'Proveedor') : m.de, correo = suyo ? v?.correo ?? '' : miCorreo();
  const copia = S.E.correo.copia;
  return `<article class="correo ${suyo ? 'entra' : 'sale'}">
    <header><span class="cara">${esc(de.slice(0, 1).toUpperCase())}</span><div><b>${esc(de)}</b><small>${esc(correo)}</small></div>
      <span class="marca-correo">${suyo ? 'Recibido por email' : 'Enviado por email'}</span><time>${esc(L.fechaLegible(m.fecha, hoy()))} ${esc(m.hora)}</time></header>
    <p class="asunto">${suyo ? 'Re: ' : ''}${esc(m.asunto || L.nombrePedido(o))}</p>
    <p class="cuerpo">${esc(m.texto)}</p>
    ${(m.adjuntos ?? []).map((a, i) => lectura ? `<details class="mas"><summary>${esc(a.nombre)}</summary><ul class="lista">${a.lineas.map(l => `<li>${l.cantidad}x ${esc(l.nombre)}${precios() ? ` · ${dinero(l.costo)}` : ''}</li>`).join('')}</ul></details>` : `<button type="button" class="adjunto" data-adjunto="${o.mensajes.indexOf(m)}:${i}">${icono('clip')}<span><b>${esc(a.nombre)}</b><small>${a.tipo === 'factura' ? 'Factura' : 'Cotización'} · PDF</small></span><em>Ver</em></button>`).join('')}
    ${suyo && copia ? `<small class="copia">Copia en tu correo: ${esc(copia)}</small>` : ''}</article>`;
}

function propuesta(o) {
  if (!o.propuesta || !puede('enviar')) return '';
  const nuevo = L.totalPedido({ lineas: o.lineas.map(l => l.productoId === o.propuesta.productoId ? { ...l, costo: o.propuesta.costo } : l) });
  return `<div class="propuesta"><p><b>Ojo:</b> el proveedor dice que ${esc(producto(o.propuesta.productoId).nombre)} ahora cuesta ${dinero(o.propuesta.costo)}. No cambié nada todavía.</p>
    <div class="responder">${envia(nuevo) ? '<button type="button" class="btn" id="aceptar-precio">Actualizar precio</button>' : '<span class="ojo">Con ese precio el pedido pasa tu tope: que lo acepte quien pueda.</span>'}<button type="button" class="btn-linea" id="dejar-precio">Dejar igual</button></div></div>`;
}

/** Lo que va debajo del hilo: según cómo va el pedido, se envía, se aprueba o se responde. */
function pie(o, v) {
  const total = L.totalPedido(o), cosa = o.tipo === 'consulta' ? 'consulta' : 'pedido';
  if (o.estado === 'borrador') {
    const boton = envia(total) ? `<button type="button" class="btn" id="enviar-pedido"${v ? '' : ' disabled'}>${aMano() ? 'Guardar y mandarlo' : 'Enviar correo al proveedor'}</button>`
      : puede('pedir') ? `<button type="button" class="btn" id="pedir-aprobacion"${v ? '' : ' disabled'}>Pedir aprobación</button>` : '';
    return `<div class="redacta"><label for="texto-pedido">${aMano() ? 'Todavía no lo has mandado. Este es el mensaje:' : 'Todavía no se envía. Este correo va a salir:'}</label>
      <textarea id="texto-pedido" rows="8"${arma() ? '' : ' readonly'}>${esc(o.texto || L.textoPedido(S.E, o))}</textarea>
      <div class="responder">${boton}</div>${!envia(total) && puede('pedir') ? '<small>Lo tiene que aprobar alguien que pueda enviar este monto.</small>' : ''}</div>`;
  }
  if (o.estado === 'aprobar') {
    return `<div class="redacta"><p>${esc(o.pidio)} pide ${aMano() ? 'mandar este mensaje' : 'enviar este correo'}:</p><p class="cuerpo previa">${esc(o.texto)}</p>${envia(total)
      ? `<div class="responder"><button type="button" class="btn" id="enviar-pedido"${v ? '' : ' disabled'}>${aMano() ? 'Aprobar' : 'Aprobar y enviar'}</button><button type="button" class="btn-linea" id="devolver">Devolver a borrador</button></div>`
      : '<p class="ojo">Esperando a alguien que pueda aprobar este monto.</p>'}</div>`;
  }
  if (!L.pedidoVivo(o)) return `<p class="cerrado">Este ${cosa === 'consulta' ? 'consulta está cerrada' : 'pedido está cerrado'}. La conversación queda guardada.</p>`.replace('Este consulta', 'Esta consulta');
  if (aMano()) return arma() ? '<div class="redacta"><label for="respuesta-suya">¿Qué te contestó?</label><div class="responder"><textarea id="respuesta-suya" rows="2" placeholder="Sí hay, llega el jueves…"></textarea><button type="button" class="btn-linea" id="anotar-respuesta">Anotar</button></div></div>' : '';
  return `<div class="redacta">${puede('enviar') ? '<div class="responder"><textarea id="respuesta-tuya" rows="2" placeholder="Responder por correo…" aria-label="Responder por correo"></textarea><button type="button" class="btn" id="responder">Enviar</button></div>' : ''}
    <div class="demo"><button type="button" class="enlace" id="simular">Simular respuesta del proveedor</button><small>Demostración: los correos no salen de verdad.</small></div></div>`;
}

function resumen(o) {
  const v = proveedor(o.proveedorId), consulta = o.tipo === 'consulta', edita = o.estado === 'borrador' && arma(), ver = precios();
  const dato = (t, d) => d ? `<div${t === 'Correo' ? ' class="largo"' : ''}><dt>${t}</dt><dd>${esc(d)}</dd></div>` : '';
  return `<section class="hoja p-izq">
    <div class="hoja-cab"><h2 class="p-titulo">${esc(L.nombrePedido(o))}</h2>${pastilla(o)}</div>
    ${v ? `<p class="p-empresa">${esc(v.nombre)}</p><dl class="datos">${dato('Contacto', v.contacto)}${dato('Correo', v.correo)}${dato('Teléfono', v.telefono)}${dato('Tarda', v.dias + (v.dias === 1 ? ' día' : ' días'))}${dato('Entrega', v.entrega)}${dato(consulta ? 'Bodega' : 'Para', o.bodega)}</dl>`
      : `<p class="ojo">Este producto no tiene proveedor. <select id="elegir-proveedor" aria-label="Proveedor"><option value="">Elige uno</option>${S.E.proveedores.map(v => `<option value="${esc(v.id)}">${esc(v.nombre)}</option>`).join('')}</select></p>`}
    ${consulta ? '<p class="gris">Es una consulta: todavía no hay productos pedidos.</p>' : `<table><thead><tr><th>Producto</th><th class="n">Pides</th>${ver ? '<th class="n">Costo</th><th class="n">Importe</th>' : ''}</tr></thead><tbody>${o.lineas.map((l, i) => { const p = producto(l.productoId); return `<tr><td>${esc(p.nombre)}<small>quedan ${p.stock[o.bodega] ?? 0}, mínimo ${p.minimo}</small></td>
      <td class="n">${edita ? `<input type="number" min="1" step="1" value="${l.cantidad}" data-linea="${i}" aria-label="Cantidad de ${esc(p.nombre)}">` : l.cantidad}</td>${ver ? `<td class="n">${dinero(l.costo)}</td><td class="n">${dinero(l.cantidad * l.costo)}</td>` : ''}</tr>`; }).join('')}</tbody></table>
    ${ver ? `<p class="total">Total ${dinero(L.totalPedido(o))}</p>` : ''}`}
    <div class="p-botones">${!consulta && ['enviado', 'confirmado'].includes(o.estado) && puede('mover') ? '<button type="button" class="btn" id="recibir">Recibir mercancía</button>' : ''}
      ${consulta && L.pedidoVivo(o) && arma() ? `<button type="button" class="btn" data-escribir="${esc(o.proveedorId)}">Hacer un pedido</button>${o.estado === 'confirmado' || o.estado === 'enviado' ? '<button type="button" class="btn-linea" id="cerrar-consulta">Cerrar consulta</button>' : ''}` : ''}
      ${L.puedeCancelar(S.E, yo(), o) && !(consulta && o.estado === 'confirmado') ? `<button type="button" class="enlace peligro" id="cancelar-pedido">Cancelar ${consulta ? 'consulta' : 'pedido'}</button>` : ''}</div>
    ${o.historia?.length ? `<h3 class="titulo-bloque">Quién hizo qué</h3><ul class="lista">${o.historia.map(h => `<li><small>${esc(L.fechaLegible(h.fecha, hoy()))} ${esc(h.hora)}</small> ${esc(h.quien)} ${esc(h.accion)}${h.nota ? ` (${esc(h.nota)})` : ''}</li>`).join('')}</ul>` : ''}
  </section>`;
}

function conversacion(o) {
  const v = proveedor(o.proveedorId);
  return `<section class="hoja p-der"><div class="hoja-cab"><h2 class="p-sub">${icono('correo')} ${aMano() ? 'Mensajes' : 'Conversación por correo'}</h2>${v ? `<small>con ${esc(v.correo)}</small>` : ''}</div>
    <div class="p-hilo">${o.mensajes.map(m => correoHtml(o, m, v)).join('') || (o.estado === 'borrador' || o.estado === 'aprobar' ? '' : '<p class="gris">No hay mensajes en este pedido.</p>')}${propuesta(o)}${pie(o, v)}</div></section>`;
}

const detalle = o => `<div class="p-dos">${resumen(o)}${conversacion(o)}</div>`;

const GRUPOS = [['', 'Todos'], ['respondido', 'Respondidos'], ['espera', 'Sin respuesta'], ['aprobar', 'Por aprobar'], ['borrador', 'Sin enviar']];
const CORTOS = { respondido: 'Respondido', espera: 'Sin respuesta', aprobar: 'Por aprobar', borrador: 'Sin enviar' };
const grupo = o => o.estado === 'confirmado' ? 'respondido' : o.estado === 'enviado' ? 'espera' : o.estado;

function filtrarActivos() {
  const busca = L.paraBuscar(S.ver.aBusca);
  if (!$$('.p-filas [data-ficha]').some(b => b.dataset.grupo === S.ver.aEstado)) S.ver.aEstado = '';
  let quedan = 0;
  for (const b of $$('.p-filas [data-ficha]')) {
    b.hidden = !((!S.ver.aEstado || b.dataset.grupo === S.ver.aEstado) && b.dataset.busca.includes(busca));
    if (!b.hidden) quedan++;
  }
  $('.p-nada').hidden = quedan > 0;
  for (const b of $$('[data-aestado]')) b.setAttribute('aria-pressed', b.dataset.aestado === S.ver.aEstado);
}

function activos(vivos, o) {
  const lista = vivos.some(p => p.id === o?.id) || !o ? vivos : [...vivos, o];
  if (!lista.length) return `<div class="vacio"><p><b>No hay pedidos abiertos.</b></p><p class="gris">Arma un pedido o hazle una consulta a un proveedor.</p>${arma() ? '<button type="button" class="btn" data-escribir="">+ Nuevo pedido / Consultar</button>' : ''}</div>`;
  const orden = [...lista].reverse(), cuantos = g => orden.filter(p => grupo(p) === g).length;
  return `<div class="p-tres${S.ver.pVer ? ' viendo' : ''}">
    <aside class="p-lista" aria-label="Pedidos abiertos">
      <input id="a-busca" type="search" value="${esc(S.ver.aBusca)}" placeholder="Pedido, proveedor o producto…" aria-label="Buscar entre los pedidos abiertos">
      <div class="marcas" role="group" aria-label="Estado">${GRUPOS.filter(([g]) => !g || cuantos(g)).map(([g, t]) => `<button type="button" data-aestado="${g}" aria-pressed="${S.ver.aEstado === g}">${t}${g ? ` <b>${cuantos(g)}</b>` : ''}</button>`).join('')}</div>
      <div class="p-filas">${orden.map(p => `<button type="button" data-ficha="${p.id}" data-grupo="${grupo(p)}" data-busca="${esc(L.paraBuscar(`#${p.numero} ${L.nombrePedido(p)} ${nombreDe(p)} ${p.lineas.map(l => producto(l.productoId)?.nombre ?? '').join(' ')}`))}" aria-pressed="${p.id === o.id}">
        <b>${esc(L.nombrePedido(p))}</b><span>${esc(nombreDe(p))}</span><small>${p.tipo === 'consulta' ? 'Precio o existencia' : `${esc(p.bodega)}${precios() ? ` · ${dinero(L.totalPedido(p))}` : ''}`}</small><i class="pastilla ${TONOS[p.estado] ?? ''}">${esc(CORTOS[grupo(p)] ?? estadoPedido(p))}</i></button>`).join('')}
        <p class="p-nada gris" hidden>Nada con ese filtro.</p></div></aside>
    <div class="p-detalle"><button type="button" class="enlace p-atras">← Todos los pedidos</button>${detalle(o)}</div></div>`;
}

// ---------- recibidos y cancelados ----------
const PILLS = [['', 'Todos'], ['recibido', 'Recibidos'], ['cancelado', 'Cancelados'], ['cerrado', 'Consultas cerradas']];
const HECHO = { recibido: 'Recibido por', cancelado: 'Cancelado por', cerrado: 'Cerrada por' };

function cerrados(lista) {
  if (!lista.length) return '<div class="vacio"><p class="gris">Todavía no hay pedidos recibidos ni cancelados.</p></div>';
  const ver = precios();
  const orden = [...lista].sort((a, b) => L.cierre(b).fecha.localeCompare(L.cierre(a).fecha) || b.numero.localeCompare(a.numero));
  const cuantos = e => e ? lista.filter(o => o.estado === e).length : lista.length;
  const provs = S.E.proveedores.filter(v => lista.some(o => o.proveedorId === v.id));
  return `<div class="h-barra">
      <div class="marcas" role="group" aria-label="Estado">${PILLS.filter(([e]) => e !== 'cerrado' || cuantos(e)).map(([e, t]) => `<button type="button" data-hestado="${e}" aria-pressed="${S.ver.hEstado === e}">${t} (${cuantos(e)})</button>`).join('')}</div>
      <select id="h-prov" aria-label="Proveedor"><option value="">Todos los proveedores</option>${provs.map(v => `<option value="${esc(v.id)}"${S.ver.hProv === v.id ? ' selected' : ''}>${esc(v.nombre)}</option>`).join('')}</select>
      <input id="h-busca" class="p-busca" type="search" value="${esc(S.ver.hBusca)}" placeholder="Buscar por #, proveedor o producto..." aria-label="Buscar pedidos"></div>
    <div class="hoja p-ancha h-tabla"><table><thead><tr><th>Pedido</th><th>Proveedor y qué se pidió</th><th>Fecha y responsable</th><th>Estado</th>${ver ? '<th class="n">Total</th>' : ''}<th class="n">Acciones</th></tr></thead><tbody>
    ${orden.map(o => {
      const c = L.cierre(o), que = L.queSePidio(S.E, o), nombres = o.lineas.map(l => producto(l.productoId)?.nombre ?? '').join(' ');
      return `<tr data-estado="${o.estado}" data-prov="${esc(o.proveedorId ?? '')}" data-busca="${esc(L.paraBuscar(`#${o.numero} ${nombreDe(o)} ${que} ${nombres}`))}">
        <td class="h-num">#${esc(o.numero)}</td>
        <td class="h-que"><b>${esc(nombreDe(o))}</b><small title="${esc(que)}">${esc(que)}</small></td>
        <td><b>${esc(L.fechaLegible(c.fecha) || 'Sin fecha')}</b><small>${c.quien ? `${HECHO[o.estado]} ${esc(c.quien)}` : ''}</small></td>
        <td>${pastilla(o)}</td>${ver ? `<td class="n">${o.tipo === 'consulta' ? '—' : dinero(L.totalPedido(o))}</td>` : ''}
        <td class="n h-acciones">${o.estado === 'recibido' && arma() && proveedor(o.proveedorId) ? `<button type="button" class="btn-linea" data-repetir="${o.id}">Volver a pedir</button>` : ''}<button type="button" class="enlace" data-ver="${o.id}">Ver</button></td></tr>`;
    }).join('')}</tbody></table>
      <div class="h-nada" hidden><p>No encontramos pedidos con ese filtro</p><button type="button" class="btn-linea" id="h-limpiar">Limpiar filtros</button></div></div>`;
}

function filtrarCerrados() {
  const busca = L.paraBuscar(S.ver.hBusca);
  let quedan = 0;
  for (const tr of $$('.h-tabla tbody tr')) {
    const si = (!S.ver.hEstado || tr.dataset.estado === S.ver.hEstado) && (!S.ver.hProv || tr.dataset.prov === S.ver.hProv) && tr.dataset.busca.includes(busca);
    tr.hidden = !si;
    if (si) quedan++;
  }
  $('.h-nada').hidden = quedan > 0;
  $('.h-tabla table').hidden = !quedan;
  for (const b of $$('[data-hestado]')) b.setAttribute('aria-pressed', b.dataset.hestado === S.ver.hEstado);
}

/** El pedido completo y sus correos, a un lado y sin poder cambiar nada. */
function verCerrado(o) {
  const v = proveedor(o.proveedorId), ver = precios(), c = L.cierre(o), consulta = o.tipo === 'consulta';
  const d = dialogo(`<div class="hoja-cab"><h2>${esc(L.nombrePedido(o))}</h2>${pastilla(o)}</div>
    <p class="p-empresa">${esc(nombreDe(o))}</p><p class="gris">${esc([v?.contacto, v?.correo, v?.telefono].filter(Boolean).join(' · '))}</p>
    <p class="gris">${consulta ? 'Consulta' : 'Para ' + esc(o.bodega)}${c.fecha ? ` · ${HECHO[o.estado].replace(' por', '')} el ${esc(L.fechaLegible(c.fecha))}${c.quien ? ' por ' + esc(c.quien) : ''}` : ''}</p>
    ${consulta ? '' : `<table><thead><tr><th>Producto</th><th class="n">Cantidad</th>${ver ? '<th class="n">Costo</th><th class="n">Importe</th>' : ''}</tr></thead><tbody>${o.lineas.map(l => `<tr><td>${esc(producto(l.productoId)?.nombre ?? 'Producto borrado')}</td><td class="n">${l.cantidad}</td>${ver ? `<td class="n">${dinero(l.costo)}</td><td class="n">${dinero(l.cantidad * l.costo)}</td>` : ''}</tr>`).join('')}</tbody></table>${ver ? `<p class="total">Total ${dinero(L.totalPedido(o))}</p>` : ''}`}
    <h3 class="titulo-bloque">Correos guardados</h3><div class="p-hilo">${o.mensajes.map(m => correoHtml(o, m, v, true)).join('') || '<p class="gris">No hay correos guardados.</p>'}</div>
    ${o.historia?.length ? `<h3 class="titulo-bloque">Quién hizo qué</h3><ul class="lista">${o.historia.map(h => `<li><small>${esc(L.fechaLegible(h.fecha))} ${esc(h.hora)}</small> ${esc(h.quien)} ${esc(h.accion)}${h.nota ? ` (${esc(h.nota)})` : ''}</li>`).join('')}</ul>` : ''}`, null, null, 'cajon');
  d.scrollTop = 0;
}

const repetir = o => nuevoEnvio(o.proveedorId, { bodega: o.bodega, cantidades: Object.fromEntries(o.lineas.filter(l => producto(l.productoId)).map(l => [l.productoId, l.cantidad])) });

// ---------- proveedores ----------
const COPIAR = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9h11v11H9z"/><path d="M5 15H4V4h11v1"/></svg>';
export const CHARLA = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.4-4.2A8 8 0 1 1 8.4 18.7z"/></svg>';
const botonCopiar = (valor, que) => `<button type="button" class="ico-mini" data-copiar="${esc(valor)}" aria-label="Copiar ${que}" title="Copiar">${COPIAR}<span>Copiado</span></button>`;

function tarjeta(v) {
  const vivos = mia().pedidos.filter(o => o.proveedorId === v.id && L.pedidoVivo(o));
  const surte = S.E.productos.filter(p => p.proveedorId === v.id), ultimo = L.ultimoPedidoA(S.E, v.id);
  const falta = '<span class="falta">Sin anotar</span>';
  const dato = (t, d, extra = '') => `<div><dt>${t}</dt><dd><span>${d || falta}</span>${d ? extra : ''}</dd></div>`;
  const digitos = (v.telefono ?? '').replace(/\D/g, '');
  const wa = digitos.length >= 7 ? `<a class="ico-mini" href="https://wa.me/${digitos.length === 8 ? '507' : ''}${digitos}" target="_blank" rel="noopener noreferrer" aria-label="Abrir WhatsApp" title="WhatsApp">${CHARLA}</a>` : '';
  return `<article class="hoja" data-busca="${esc(L.paraBuscar([v.nombre, v.contacto, v.correo, ...surte.flatMap(p => [p.nombre, p.codigo])].join(' ')))}">
    <header><h2 class="p-empresa">${esc(v.nombre)}</h2>${vivos.length ? `<button type="button" class="pastilla ambar" data-abiertos="${vivos.at(-1).id}" title="Ver en Pedidos activos">${vivos.length} ${vivos.length === 1 ? 'abierto' : 'abiertos'} →</button>` : ''}</header>
    <p class="pv-contexto">Surte ${surte.length} ${surte.length === 1 ? 'producto' : 'productos'} · ${ultimo ? `Último pedido: ${L.fechaLegible(ultimo, hoy())}` : 'Sin pedidos aún'}</p>
    <dl class="pv-datos">${dato('Contacto', esc(v.contacto))}${dato('Tarda', `${v.dias} ${v.dias === 1 ? 'día' : 'días'}`)}${dato('Correo', esc(v.correo).replace('@', '@<wbr>'), botonCopiar(v.correo, 'el correo'))}${dato('Teléfono', esc(v.telefono), botonCopiar(v.telefono, 'el teléfono') + wa)}</dl>
    <dl class="pv-datos pv-entrega">${dato('Días de entrega', esc(v.entrega))}<div><dt>Notas</dt><dd><span class="pv-notas" title="${esc(v.notas)}">${esc(v.notas) || falta}</span></dd></div></dl>
    <div class="p-botones">${arma() ? `<button type="button" class="btn" data-escribir="${esc(v.id)}">Pedir / Escribir</button>` : ''}${puede('enviar') ? `<button type="button" class="btn-linea" data-editar="${esc(v.id)}">Editar</button>` : ''}</div></article>`;
}

function proveedores() {
  return `<div class="h-barra">${puede('enviar') ? '<button type="button" class="btn" id="nuevo-proveedor">+ Agregar proveedor</button><button type="button" class="btn-linea" data-importar="proveedores">Importar lista</button>' : ''}
      <input id="pv-busca" class="p-busca" type="search" value="${esc(S.ver.vProv)}" placeholder="Buscar proveedor, contacto o producto..." aria-label="Buscar proveedores"></div>
    <div class="pv-caja"><div class="p-tarjetas">${S.E.proveedores.map(tarjeta).join('') || '<p class="gris">Todavía no tienes proveedores.</p>'}</div>
      <div class="vacio pv-nada" hidden><p>No hay proveedores que coincidan.</p><button type="button" class="btn-linea" id="pv-limpiar">Limpiar búsqueda</button></div></div>`;
}

function filtrarProveedores() {
  const busca = L.paraBuscar(S.ver.vProv);
  let quedan = 0;
  for (const t of $$('.p-tarjetas article')) { t.hidden = !t.dataset.busca.includes(busca); if (!t.hidden) quedan++; }
  $('.pv-nada').hidden = quedan > 0 || !S.E.proveedores.length;
}

export function vistaPedidos() {
  const todos = mia().pedidos, vivos = todos.filter(L.pedidoVivo), otros = todos.filter(o => !L.pedidoVivo(o));
  const elegido = todos.find(o => o.id === S.ver.pedido);
  if (S.ver.pTab == null && elegido) S.ver.pVer = true;
  S.ver.pTab ??= elegido && !L.pedidoVivo(elegido) ? 'cerrados' : 'activos';
  let cuerpo;
  if (S.ver.pTab === 'proveedores') cuerpo = proveedores();
  else if (S.ver.pTab === 'cerrados') cuerpo = cerrados(otros);
  else { const o = elegido ?? vivos.at(-1); if (o) S.ver.pedido = o.id; cuerpo = activos(vivos, o); }
  const tab = (id, t, n) => `<button type="button" data-ptab="${id}" aria-pressed="${S.ver.pTab === id}">${t} <em>${n}</em></button>`;
  const caja = `${icono('correo')}<span><small>Correo de pedidos</small><b>${esc(miCorreo())}</b><small>${S.E.correo.copia ? `con copia a ${esc(S.E.correo.copia)}` : 'sin copia a otro correo'}</small></span><i>Demo</i>`;
  return `<div class="pantalla pedidos-p">
    <div class="p-cab"><div><h1>Pedidos a proveedores</h1><p class="frase">${aMano() ? 'Arma el pedido, mándalo por correo o WhatsApp y anota lo que te contesten.' : 'Pide, consulta y lee las respuestas en el mismo lugar.'}</p></div>
      ${aMano() ? '' : puede('equipo') ? `<button type="button" class="buzon" id="config-correo">${caja}</button>` : `<div class="buzon">${caja}</div>`}
      ${arma() ? '<button type="button" class="btn p-nuevo" data-escribir="">+ Nuevo pedido / Consultar</button>' : ''}</div>
    <div class="p-tabs" role="group" aria-label="Qué ver">${tab('activos', 'Pedidos activos', vivos.length)}${tab('proveedores', 'Proveedores', S.E.proveedores.length)}${tab('cerrados', 'Recibidos y cancelados', otros.length)}</div>
    ${cuerpo}</div>`;
}

// ---------- ventanas ----------
function configurarCorreo() {
  const c = S.E.correo, op = (v, t, d) => `<label class="op"><input type="radio" name="modo" value="${v}"${c.modo === v ? ' checked' : ''}><span><b>${t}</b><br><small>${d}</small></span></label>`;
  dialogo(`<h2>Correo de pedidos</h2><p class="gris">Aquí llegan las respuestas de tus proveedores.</p>
    ${op('enlaza', 'Usar mi dirección de Enlaza', 'Funciona de una vez: tuempresa@correo.enlazastudio.com')}
    ${op('reenvio', 'Reenviar desde mi correo', 'Tus proveedores te escriben donde siempre y llega aquí. Las respuestas salen con la dirección de Enlaza.')}
    ${op('dominio', 'Usar mi propio dominio', 'Las respuestas salen como compras@tuempresa.com. Se agregan unos registros en el dominio una sola vez.')}
    <label class="campo">Dirección de pedidos<input name="direccion" type="email" value="${esc(c.direccion)}"></label>
    <label class="campo">Mándame copia a mi correo (opcional)<input name="copia" type="email" value="${esc(c.copia)}"></label>
    <p class="gris">Todavía no sale ni llega ningún correo de verdad.</p>`, 'Guardar', async f =>
    (await hacer('configurarCorreo', { modo: f.modo.value, direccion: f.direccion.value, copia: f.copia.value })).error);
}

function fichaProveedor(id) {
  const v = proveedor(id) ?? { dias: 3 };
  const campo = (t, n, extra = '') => `<label class="campo">${t}<input name="${n}" value="${esc(v[n] ?? '')}" ${extra}></label>`;
  dialogo(`<h2>${id ? 'Editar proveedor' : 'Agregar proveedor'}</h2><div class="dos-campos">
    ${campo('Empresa', 'nombre', 'maxlength="80" autocomplete="off"')}${campo('Nombre de contacto', 'contacto', 'maxlength="80" autocomplete="off"')}
    ${campo('Correo electrónico', 'correo', 'type="email" maxlength="120" autocomplete="off"')}${campo('Teléfono', 'telefono', 'type="tel" maxlength="30" autocomplete="off"')}
    ${campo('Días que entrega', 'entrega', 'maxlength="80" placeholder="Lunes y jueves"')}${campo('Cuántos días tarda', 'dias', 'type="number" min="0" max="365"')}</div>
    <label class="campo">Notas<textarea name="notas" rows="3" maxlength="500" placeholder="Pedido mínimo, forma de pago, horario…">${esc(v.notas ?? '')}</textarea></label>
    ${id && puede('enviar') ? '<p><button type="button" class="enlace peligro" data-borrar-proveedor>Borrar este proveedor</button></p>' : ''}`, id ? 'Guardar' : 'Agregar', async f =>
    (await hacer('guardarProveedor', { datos: Object.fromEntries(['nombre', 'contacto', 'correo', 'telefono', 'entrega', 'dias', 'notas'].map(n => [n, f[n].value])), id })).error, 'ancha');
  al('[data-borrar-proveedor]', 'click', () => dialogo(`<h2>Borrar ${esc(v.nombre)}</h2><p>Sale de tus proveedores y sus productos quedan sin proveedor. Los pedidos de antes siguen diciendo su nombre.</p>`, 'Borrar', async () => {
    const { error } = await hacer('borrarProveedor', { id });
    if (!error) avisar('Proveedor borrado');
    return error;
  }), $('#dialogo'));
}

/** Una sola ventana: a quién, qué, y el correo que va a salir. */
export function nuevoEnvio(proveedorId = '', inicio = {}) {
  if (!S.E.proveedores.length) return fichaProveedor(null);
  const bodegas = mia().bodegas, numero = L.siguienteNumero(S.E);
  const elegido = proveedor(proveedorId)?.id ?? S.E.proveedores[0].id;
  let cantidades = {}, bodega = bodegas[0], tocado = false, asuntoTocado = false;

  const d = dialogo(`<h2>Nuevo pedido o consulta</h2><div class="n-dos"><div>
    <label class="campo">Proveedor<select name="prov">${S.E.proveedores.map(v => `<option value="${esc(v.id)}"${v.id === elegido ? ' selected' : ''}>${esc(v.nombre)}</option>`).join('')}</select></label>
    <div class="modos"><label><input type="radio" name="tipo" value="pedido" checked><span>Pedir productos</span></label><label><input type="radio" name="tipo" value="consulta"><span>Consultar precio / stock</span></label></div>
    <label class="campo">Para la bodega<select name="bodega">${bodegas.map(b => `<option>${esc(b)}</option>`).join('')}</select></label>
    <div id="n-productos"></div>
    <div id="n-consulta" hidden><label class="campo">¿Qué quieres preguntar?<textarea name="pregunta" rows="4" placeholder="¿Tienen baterías de 12 V? ¿A qué precio las dejan por 20?"></textarea></label></div></div>
    <div class="n-correo"><p class="n-titulo">${icono('correo')} ${aMano() ? 'El mensaje' : 'Así sale el correo'} <small>puedes cambiarlo</small></p><p class="n-para" id="n-para"></p>
      <label class="campo">Asunto<input name="asunto" maxlength="120"></label>
      <label class="campo">Mensaje<textarea name="texto" rows="11"></textarea></label>
      <button type="button" class="enlace" id="n-rehacer" hidden>Volver a redactar solo</button></div></div>`, 'Enviar correo al proveedor', async f => {
    const r = await hacer('nuevoEnvio', { proveedorId: f.prov.value, bodega: f.bodega.value, tipo: f.tipo.value, cantidades, pregunta: f.pregunta.value, texto: f.texto.value, asunto: f.asunto.value });
    if (r.error) return r.error;
    avisar(!r.enviado ? 'Queda esperando aprobación.' : aMano() ? 'Guardado. Ahora mándalo por correo o WhatsApp.' : 'Enviado (demostración: no sale ningún correo).');
    Object.assign(S.ver, { pedido: r.id, pTab: 'activos', pVer: true, aEstado: '', aBusca: '' });
    if (location.hash !== '#pedidos') location.hash = 'pedidos';
    if (r.enviado) setTimeout(() => porDonde(r.id));
    return null;
  }, 'nuevo');

  const f = $('form', d).elements;
  const boton = $('.pie .btn', d);
  const tipo = () => f.tipo.value;

  function filas() {
    const prov = f.prov.value;
    const suyos = S.E.productos.filter(p => p.proveedorId === prov || p.id in cantidades);
    const resto = S.E.productos.filter(p => !suyos.includes(p)).slice(0, 300);
    const sueltos = suyos.some(p => p.proveedorId === prov) ? [] : S.E.productos.filter(p => !p.proveedorId && !suyos.includes(p) && L.estaBajo(p, bodega, S.E)).slice(0, 30);
    const enLista = [...suyos, ...sueltos], otros = resto.filter(p => !sueltos.includes(p));
    $('#n-productos', d).innerHTML = `<p class="n-titulo">¿Qué le vas a pedir? <small>deja en blanco lo que no</small></p>${sueltos.length ? '<p class="gris">Estos están por agotarse y no tienen proveedor. Los que le pidas quedan como suyos.</p>' : ''}<div class="n-lista">${enLista.map(p => {
      const bajo = L.estaBajo(p, bodega, S.E);
      return `<label><span><b>${esc(p.nombre)}</b><small class="${bajo ? 'ojo' : ''}">quedan ${p.stock[bodega] ?? 0}${bajo ? ` · conviene pedir ${L.sugerido(p, bodega)}` : ''}</small></span>
        <input type="number" min="0" step="1" inputmode="numeric" data-pide="${esc(p.id)}" value="${cantidades[p.id] || ''}" placeholder="0" aria-label="Cantidad de ${esc(p.nombre)}"></label>`; }).join('') || '<p class="gris">Este proveedor todavía no tiene productos. Agrega uno abajo.</p>'}</div>
      ${otros.length ? `<select id="n-otro" aria-label="Agregar otro producto"><option value="">+ Agregar otro producto…</option>${otros.map(p => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('')}</select>` : ''}
      <p class="total" id="n-total"></p>`;
  }

  function redactar() {
    const prov = f.prov.value, v = proveedor(prov);
    const lineas = Object.entries(cantidades).filter(([, n]) => n > 0).map(([id, n]) => ({ productoId: id, cantidad: n, costo: producto(id).costo }));
    const total = L.totalPedido({ lineas });
    $('#n-para', d).textContent = `Para: ${v.contacto ? v.contacto + ' · ' : ''}${v.correo}`;
    if (!asuntoTocado) f.asunto.value = tipo() === 'consulta' ? `Consulta ${numero}: precio y disponibilidad` : `Pedido ${numero} para ${bodega}`;
    if (!tocado) f.texto.value = tipo() === 'consulta' ? L.textoConsulta(S.E, prov, f.pregunta.value, firma())
      : lineas.length ? `${L.textoPedido(S.E, { proveedorId: prov, bodega, lineas })}\n${firma()}` : '';
    f.texto.placeholder = 'Pon una cantidad y el correo se escribe solo.';
    const t = $('#n-total', d);
    if (t) t.textContent = precios() && total ? `Total aproximado ${dinero(total)}` : '';
    boton.textContent = envia(tipo() === 'consulta' ? 0 : total) ? (aMano() ? 'Guardar y mandarlo' : 'Enviar correo al proveedor') : 'Pedir aprobación';
    $('#n-rehacer', d).hidden = !tocado;
  }

  /** Al cambiar de proveedor o bodega se proponen las cantidades de lo que está bajo. */
  function proponer() {
    cantidades = Object.fromEntries(S.E.productos.filter(p => p.proveedorId === f.prov.value && L.estaBajo(p, bodega, S.E)).map(p => [p.id, L.sugerido(p, bodega)]));
    filas(); redactar();
  }

  $('form', d).addEventListener('input', ev => {
    const t = ev.target;
    if (t.dataset.pide) cantidades[t.dataset.pide] = Math.max(0, Math.round(Number(t.value) || 0));
    else if (t.name === 'texto') tocado = true;
    else if (t.name === 'asunto') asuntoTocado = true;
    else if (t.name !== 'pregunta') return;
    redactar();
  });
  $('form', d).addEventListener('change', ev => {
    const t = ev.target;
    if (t.name === 'prov') { tocado = false; proponer(); }
    else if (t.name === 'bodega') { bodega = t.value; proponer(); }
    else if (t.name === 'tipo') {
      $('#n-productos', d).hidden = tipo() === 'consulta';
      $('#n-consulta', d).hidden = tipo() !== 'consulta';
      tocado = false; asuntoTocado = false; redactar();
    } else if (t.id === 'n-otro' && t.value) { cantidades[t.value] = L.sugerido(producto(t.value), bodega); filas(); redactar(); }
  });
  $('#n-rehacer', d).onclick = () => { tocado = false; redactar(); };
  if (bodegas.includes(inicio.bodega)) bodega = f.bodega.value = inicio.bodega;
  proponer();
  if (inicio.cantidades) { cantidades = { ...inicio.cantidades }; filas(); redactar(); }
  // Cuando se llega desde la ficha de un producto, ya viene puesto lo que se quería.
  if (inicio.productoId) { cantidades = { [inicio.productoId]: L.sugerido(producto(inicio.productoId), bodega) }; filas(); redactar(); }
  if (inicio.tipo === 'consulta') { f.pregunta.value = inicio.pregunta ?? ''; $('[value=consulta]', d).click(); }
}

function verAdjunto(a) {
  const ver = precios();
  dialogo(`<h2>${a.tipo === 'factura' ? 'Factura' : 'Cotización'}</h2><p class="gris">${esc(a.nombre)} · archivo de ejemplo</p>
    <table><thead><tr><th>Producto</th><th class="n">Cantidad</th>${ver ? '<th class="n">Precio</th><th class="n">Importe</th>' : ''}</tr></thead><tbody>${a.lineas.map(l => `<tr><td>${esc(l.nombre)}</td><td class="n">${l.cantidad}</td>${ver ? `<td class="n">${dinero(l.costo)}</td><td class="n">${dinero(l.cantidad * l.costo)}</td>` : ''}</tr>`).join('')}</tbody></table>
    ${ver ? `<p class="total">Total ${dinero(L.totalPedido(a))}</p>` : ''}`, null);
}

/** Con cuentas de verdad «mandar» solo lo deja anotado: aquí se elige por dónde sale de una vez. */
function porDonde(id) {
  const o = S.E.pedidos.find(o => o.id === id), m = o?.mensajes.at(-1);
  if (!aMano() || o?.estado !== 'enviado' || !m) return;
  const v = proveedor(o.proveedorId);
  const d = dialogo(`<h2>Falta un paso: mándaselo</h2><p class="gris">La app no lo envía sola. Elige por dónde le llega a ${esc(v?.nombre ?? 'tu proveedor')}.</p>${mandar(o, m, v)}`, null, null);
  al('[data-copiar-mensaje]', 'click', () => copiar(m.texto).then(bien => avisar(bien ? 'Mensaje copiado' : 'No pude copiarlo.')), d);
}

export function conectarPedidos() {
  const o = mia().pedidos.find(p => p.id === S.ver.pedido);
  /** Un cambio sobre el pedido que se está viendo. */
  const cambio = async (nombre, datos = {}, bien = '') => {
    const { error } = await hacer(nombre, { pedidoId: o.id, ...datos });
    if (error) avisar(error); else if (bien) avisar(bien);
    repintar();
  };
  const hilo = $('.p-hilo');
  if ($('.p-dos')) { document.body.classList.add('llena'); hilo.scrollTop = hilo.scrollHeight; }
  // En el celular las pestañas no caben: se deja a la vista la elegida.
  const pestanas = $('.p-tabs');
  pestanas.scrollLeft = $('[aria-pressed=true]', pestanas).offsetLeft - pestanas.offsetLeft - 8;
  al('[data-ptab]', 'click', ev => { S.ver.pTab = ev.currentTarget.dataset.ptab; S.ver.pedido = null; S.ver.pVer = false; S.pintar(); });
  al('[data-ficha]', 'click', ev => { S.ver.pedido = ev.currentTarget.dataset.ficha; S.ver.pVer = true; S.pintar(); if (matchMedia('(max-width: 760px)').matches) $('.p-atras').scrollIntoView({ block: 'center' }); });
  al('.p-atras', 'click', () => { S.ver.pVer = false; S.pintar(); });
  if ($('.p-tres')) {
    al('#a-busca', 'input', ev => { S.ver.aBusca = ev.target.value; filtrarActivos(); });
    al('[data-aestado]', 'click', ev => { S.ver.aEstado = ev.currentTarget.dataset.aestado; filtrarActivos(); });
    filtrarActivos();
  }
  al('[data-abiertos]', 'click', ev => { Object.assign(S.ver, { pTab: 'activos', pedido: ev.currentTarget.dataset.abiertos, pVer: true, aEstado: '', aBusca: '' }); S.pintar(); });
  al('[data-copiar]', 'click', async ev => {
    const b = ev.currentTarget;
    if (!await copiar(b.dataset.copiar)) return avisar('Este navegador no dejó copiar.');
    b.classList.add('listo');
    setTimeout(() => b.classList.remove('listo'), 2000);
  });
  al('[data-repetir]', 'click', ev => repetir(mia().pedidos.find(p => p.id === ev.currentTarget.dataset.repetir)));
  al('[data-ver]', 'click', ev => verCerrado(mia().pedidos.find(p => p.id === ev.currentTarget.dataset.ver)));
  if ($('#pv-busca')) {
    al('#pv-busca', 'input', ev => { S.ver.vProv = ev.target.value; filtrarProveedores(); });
    al('#pv-limpiar', 'click', () => { S.ver.vProv = $('#pv-busca').value = ''; filtrarProveedores(); });
    filtrarProveedores();
  }
  if ($('.h-tabla')) {
    document.body.classList.add('llena');
    al('[data-hestado]', 'click', ev => { S.ver.hEstado = ev.currentTarget.dataset.hestado; filtrarCerrados(); });
    al('#h-prov', 'change', ev => { S.ver.hProv = ev.target.value; filtrarCerrados(); });
    al('#h-busca', 'input', ev => { S.ver.hBusca = ev.target.value; filtrarCerrados(); });
    al('#h-limpiar', 'click', () => { S.ver.hEstado = ''; S.ver.hProv = $('#h-prov').value = ''; S.ver.hBusca = $('#h-busca').value = ''; filtrarCerrados(); });
    filtrarCerrados();
    // Quien llega desde otra pantalla a un pedido ya cerrado lo ve a un lado.
    const pedido = mia().pedidos.find(p => p.id === S.ver.pedido);
    S.ver.pedido = null;
    if (pedido && !L.pedidoVivo(pedido)) verCerrado(pedido);
  }
  al('[data-escribir]', 'click', ev => nuevoEnvio(ev.currentTarget.dataset.escribir));
  al('[data-editar]', 'click', ev => fichaProveedor(ev.currentTarget.dataset.editar));
  al('#nuevo-proveedor', 'click', () => fichaProveedor(null));
  al('#config-correo', 'click', configurarCorreo);
  al('[data-adjunto]', 'click', ev => { const [m, i] = ev.currentTarget.dataset.adjunto.split(':').map(Number); verAdjunto(o.mensajes[m].adjuntos[i]); });
  al('[data-linea]', 'change', ev => cambio('cambiarLinea', { linea: Number(ev.target.dataset.linea), cantidad: ev.target.value }));
  al('#elegir-proveedor', 'change', ev => cambio('elegirProveedor', { proveedorId: ev.target.value || null }));
  al('#texto-pedido', 'change', ev => { hacer('editarTexto', { pedidoId: o.id, texto: ev.target.value }).then(() => guardar()); });
  al('#enviar-pedido', 'click', async () => { await cambio('enviarPedido', { texto: $('#texto-pedido')?.value ?? '' }); porDonde(o.id); });
  al('#pedir-aprobacion', 'click', () => cambio('pedirAprobacion', { texto: $('#texto-pedido').value }, 'Queda esperando aprobación.'));
  al('#devolver', 'click', () => cambio('devolverPedido'));
  al('#cancelar-pedido', 'click', () => dialogo(`<h2>Cancelar ${o.tipo === 'consulta' ? 'la consulta' : 'el pedido'} ${o.numero}</h2><p>No se borra: queda guardado con tu nombre y la hora.${['enviado', 'confirmado'].includes(o.estado) ? (aMano() ? ' Avísale tú al proveedor.' : ' Se le avisa al proveedor.') : ''}</p>
    <label class="campo">Motivo (opcional)<input name="motivo" maxlength="120" autocomplete="off"></label>`, `Cancelar ${o.tipo === 'consulta' ? 'consulta' : 'pedido'}`, async f => (await hacer('cancelarPedido', { pedidoId: o.id, motivo: f.motivo.value })).error));
  al('#cerrar-consulta', 'click', () => cambio('cerrarConsulta', {}, 'Consulta cerrada'));
  al('#responder', 'click', () => { const t = $('#respuesta-tuya').value.trim(); if (!t) return avisar('Escribe el mensaje.'); cambio('responder', { texto: t }); });
  al('#simular', 'click', () => cambio('simularRespuesta'));
  al('#anotar-respuesta', 'click', () => { const t = $('#respuesta-suya').value.trim(); if (!t) return avisar('Escribe lo que te contestó.'); cambio('anotarRespuesta', { texto: t }, 'Respuesta anotada'); });
  al('[data-copiar-mensaje]', 'click', ev => copiar(o.mensajes[Number(ev.currentTarget.dataset.copiarMensaje)].texto).then(bien => avisar(bien ? 'Mensaje copiado' : 'No pude copiarlo.')));
  al('#aceptar-precio', 'click', () => cambio('aceptarPrecio'));
  al('#dejar-precio', 'click', () => cambio('dejarPrecio'));
  al('#recibir', 'click', () => dialogo(`<h2>Recibir el pedido ${esc(o.numero)}</h2><p class="gris">Si algo vence, anota la fecha que trae la caja. Lo demás se puede dejar en blanco.</p>
    ${o.lineas.map((l, i) => `<fieldset class="recibe"><legend>${l.cantidad} × ${esc(producto(l.productoId).nombre)}</legend><div class="dos-campos"><label class="campo">Vence<input type="date" name="v${i}"></label><label class="campo">Número de lote<input name="l${i}" maxlength="40" autocomplete="off"></label></div></fieldset>`).join('')}`, 'Recibir', async f => {
    const { error } = await hacer('recibirPedido', { pedidoId: o.id, lotes: Object.fromEntries(o.lineas.map((l, i) => [l.productoId, { vence: f['v' + i].value, lote: f['l' + i].value }])) });
    if (!error) avisar('La mercancía entró al inventario');
    return error;
  }, 'ancha'));
}
