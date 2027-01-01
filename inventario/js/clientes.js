// Clientes: a quién cobrar primero, los pedidos por despachar y el aviso de que alguien debe.
import * as L from './logica.js?v=119';
import * as C from './cobros.js?v=119';
import { S, $, $$, al, esc, dinero, hoy, puede, mia, producto, dialogo, datosViejos, avisar, repintar, guardar, campoProducto, conectarProducto, hacer } from './ui.js?v=119';
import { CHARLA } from './pedidos.js?v=119';
import { listaCotizaciones, conectarCotizaciones, nuevaCotizacion, mias as cotizaciones } from './cotizaciones.js?v=119';
import * as Q from './cotizar.js?v=119';

const PLAZOS = [8, 15, 30, 60];
const hace = n => n === 1 ? 'hace 1 día' : `hace ${n} días`;
const opcion = (v, t, actual) => `<option value="${esc(v)}"${String(v) === String(actual) ? ' selected' : ''}>${esc(t)}</option>`;
const botonPago = c => `<button type="button" class="btn-linea mini" data-pago="${esc(c.id)}">Entró el pago</button>`;
const abonado = c => C.saldo(c) > 0 && C.saldo(c) < c.monto ? ` · abonó ${dinero(c.monto - C.saldo(c))} de ${dinero(c.monto)}` : '';
const lineaCuenta = (c, conBoton) => `<li${c.vence < hoy() ? ' class="vencida"' : ''}><span><b>${dinero(C.saldo(c))}</b> pedido ${esc(c.numero)} · ${esc(c.concepto)}<small>${c.vence < hoy() ? 'venció' : 'vence'} el ${esc(L.fechaLegible(c.vence, hoy()))}${abonado(c)}</small></span>${conBoton ? botonPago(c) : ''}</li>`;

/** El número como lo pide WhatsApp: con 8 dígitos es de Panamá. */
const numeroWa = tel => { const t = (tel ?? '').replace(/\D/g, ''); return t.length >= 7 ? (t.length === 8 ? '507' : '') + t : ''; };
const enlaceWa = (tel, texto) => `https://wa.me/${numeroWa(tel)}?text=${encodeURIComponent(texto)}`;
const enlaceCorreo = (correo, asunto, texto) => `mailto:${encodeURIComponent(correo).replace('%40', '@')}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`;

/** Escribirle desde su ficha. Si debe algo vencido, el mensaje ya va con la cuenta. */
function escribirle(c, debe, dia) {
  const saludo = `Buen día, ${c.contacto || c.nombre}. `;
  return (!debe && numeroWa(c.telefono) ? `<a class="btn wa" href="${esc(enlaceWa(c.telefono, saludo))}" target="_blank" rel="noopener noreferrer">${CHARLA}Escribir por WhatsApp</a>` : '')
    + (c.correo ? `<a class="btn-linea" href="${esc(enlaceCorreo(c.correo, debe ? 'Saldo pendiente' : 'Saludos', debe ? C.mensajeCobro(S.E, c.id, dia) : saludo))}">${debe ? 'Recordar por correo' : 'Mandar correo'}</a>` : '');
}

/** El enlace a WhatsApp con el mensaje escrito, y debajo cuándo se le avisó la última vez. */
function recordatorio(cliente, dia) {
  const enlace = enlaceWa(cliente.telefono, C.mensajeCobro(S.E, cliente.id, dia));
  return `<a class="btn wa" href="${esc(enlace)}" target="_blank" rel="noopener noreferrer" data-avisar="${esc(cliente.id)}">${CHARLA}Recordar por WhatsApp</a><small class="ultimo-aviso${cliente.aviso?.fecha === dia ? ' hoy' : ''}">${esc(C.textoAviso(cliente, dia))}</small>`;
}

/** Ventana para anotar lo que entró. Va encima de la que esté abierta, sin cerrarla. */
function anotarPago(cuentaId, despues) {
  const c = S.E.cuentas.find(c => c.id === cuentaId), falta = C.saldo(c);
  $('dialog.pago')?.remove();
  const d = document.createElement('dialog');
  d.className = 'pago';
  d.innerHTML = `<form novalidate><h2>Entró el pago</h2>
    <p class="gris">${esc(C.clienteDe(S.E, c.clienteId).nombre)} · pedido ${esc(c.numero)} · ${esc(c.concepto)}</p>
    <div class="elegir dos" role="radiogroup" aria-label="Cuánto entró"><label><input type="radio" name="que" value="todo" checked><span>Pago completo<b>${dinero(falta)}</b></span></label>
      <label><input type="radio" name="que" value="parte"><span>Abono parcial<b>Otro monto</b></span></label></div>
    <label class="campo" hidden>Monto recibido<input name="monto" inputmode="decimal" autocomplete="off" placeholder="0.00"></label>
    <p class="queda" hidden aria-live="polite"></p>
    <p class="rotulo">Cómo pagó</p>
    <div class="elegir" role="radiogroup" aria-label="Cómo pagó">${C.METODOS.map((m, i) => `<label><input type="radio" name="metodo" value="${m}"${i ? '' : ' checked'}><span>${m}</span></label>`).join('')}</div>
    <label class="campo">Nota (opcional)<input name="nota" maxlength="120" autocomplete="off" placeholder="Número de comprobante, quién lo trajo…"></label>
    <p class="error" role="alert"></p>
    <div class="pie"><button type="button" class="btn-linea" data-cerrar>Cancelar</button><button class="btn">Anotar pago</button></div></form>`;
  document.body.append(d);
  const form = $('form', d), f = form.elements;
  const ajustar = () => {
    const parte = f.que.value === 'parte', entra = L.numero(f.monto.value) ?? 0, queda = $('.queda', d);
    f.monto.closest('.campo').hidden = !parte;
    queda.hidden = !parte || !(entra > 0 && entra <= falta);
    queda.textContent = queda.hidden ? '' : entra < falta ? `Quedan pendientes ${dinero(falta - entra)}` : 'Con eso queda pagado.';
  };
  for (const r of $$('[name=que]', d)) r.addEventListener('change', () => { ajustar(); if (r.value === 'parte') f.monto.focus(); });
  f.monto.addEventListener('input', () => { $('.error', d).textContent = ''; ajustar(); });
  const cerrar = () => { d.close(); d.remove(); };
  $('[data-cerrar]', d).onclick = cerrar;
  d.addEventListener('close', () => d.remove());
  S.viejo = false;
  let enviando = false;
  form.onsubmit = async ev => {
    ev.preventDefault();
    if (!d.open || enviando || datosViejos(cerrar)) return;
    const parte = f.que.value === 'parte';
    enviando = true;
    const { error } = await hacer('marcarPago', { cuentaId: c.id, monto: parte ? f.monto.value : undefined, metodo: f.metodo.value, nota: f.nota.value });
    enviando = false;
    if (error) { $('.error', d).textContent = error; return; }
    cerrar(); repintar();
    const ya = S.E.cuentas.find(x => x.id === c.id);
    avisar(ya.pagado ? `Pago completo anotado: pedido ${ya.numero}` : `Abono anotado. Faltan ${dinero(C.saldo(ya))} del pedido ${ya.numero}`);
    despues?.();
  };
  d.showModal();
}

/** El aviso rojo. No impide nada: muestra lo que debe para que se cobre antes de despachar. */
function avisoDeuda(clienteId) {
  const d = C.deuda(S.E, clienteId, hoy());
  if (!d.vencidas.length) return d.pendiente ? `<p class="gris">No tiene nada vencido. Tiene ${dinero(d.pendiente)} por vencer.</p>` : '<p class="al-dia">No debe nada.</p>';
  return `<div class="deuda" role="alert"><p class="deuda-t">Debe ${dinero(d.vencido)} · vencido ${hace(d.dias)}</p>
    <ul>${d.vencidas.map(c => lineaCuenta(c, true)).join('')}</ul>
    <p>Cóbrale antes de despachar.${d.porVencer.length ? ` Además tiene ${dinero(d.pendiente - d.vencido)} por vencer.` : ''}</p></div>`;
}

const conectarPagos = (en, despues) => al('[data-pago]', 'click', ev => anotarPago(ev.currentTarget.dataset.pago, despues), en);

export function nuevoEncargo(para) {
  const V = mia();
  const d = dialogo(`<h2>Pedido de un cliente</h2>
    <label class="campo">Cliente<input name="cliente" list="clientes-lista" maxlength="80" autocomplete="off" placeholder="Escribe o elige el nombre"></label>
    <datalist id="clientes-lista">${S.E.clientes.map(c => `<option value="${esc(c.nombre)}">`).join('')}</datalist>
    <div id="e-deuda" aria-live="polite"></div>
    <div class="dos-campos" id="e-telefono" hidden><label class="campo">WhatsApp del cliente nuevo (opcional)<input name="telefono" inputmode="tel" maxlength="30" autocomplete="off"></label>
      <label class="campo">Su correo (opcional)<input name="correo" type="email" maxlength="80" autocomplete="off"></label></div>
    ${campoProducto('')}
    <div class="dos-campos"><label class="campo">Sale de<select name="bodega">${V.bodegas.map(b => opcion(b, b, V.bodegas[0])).join('')}</select></label>
      <label class="campo">Cantidad<input name="cantidad" inputmode="decimal" autocomplete="off"></label>
      <label class="campo">Precio de cada uno<input name="precio" inputmode="decimal" autocomplete="off"></label>
      <label class="campo">Cómo paga<select name="pago">${opcion('credito', 'A crédito', 'credito')}${opcion('contado', 'Al contado', '')}</select></label>
      <label class="campo" id="e-plazo">Días para pagar<select name="plazo">${PLAZOS.map(n => opcion(n, `${n} días`, 15)).join('')}</select></label></div>
    <p class="gris" id="e-hay"></p><p class="total" id="e-total"></p>`, 'Anotar pedido', async f => {
    const r = await hacer('anotarEncargo', { cliente: f.cliente.value, telefono: f.telefono.value, correo: f.correo.value, productoId: f.productoId.value, bodega: f.bodega.value, cantidad: f.cantidad.value, precio: f.precio.value, pago: f.pago.value, plazo: f.plazo.value });
    if (r.error) return r.error;
    S.ver.cliTab = 'despachar';
    avisar('Pedido anotado. Queda apartado hasta que lo despaches.');
    return null;
  }, 'ancha');
  const f = $('form', d).elements;
  let visto = null;
  const deudaDe = () => {
    const c = C.buscarCliente(S.E, f.cliente.value);
    $('#e-telefono', d).hidden = !f.cliente.value.trim() || !!c;
    const clave = c && f.pago.value === 'credito' ? c.id : '';
    if (clave === visto) return;
    visto = clave;
    const caja = $('#e-deuda', d);
    caja.innerHTML = clave ? avisoDeuda(clave) : '';
    conectarPagos(caja, () => { visto = null; deudaDe(); });
  };
  let mio = false;                              // ¿escribieron su propio precio?
  const cuentas = () => {
    const p = producto(f.productoId.value);
    let corta = '';
    if (p && !mio) {                            // la rebaja se propone solo si cubre todo el pedido
      const partes = L.cobro(p, f.bodega.value, L.numero(f.cantidad.value) || 1, hoy());
      f.precio.value = (partes.length === 1 ? partes[0].precio : p.precio) || '';
      if (partes.length > 1 && partes[0].precio < p.precio) corta = ` La rebaja solo cubre ${partes[0].cantidad}: se propone el precio normal.`;
    }
    const total = (L.numero(f.precio.value) ?? 0) * (L.numero(f.cantidad.value) ?? 0);
    $('#e-total', d).textContent = total ? `Total ${dinero(total)}` : '';
    const sacaDe = p && L.vendible(S.E, p, f.bodega.value, hoy()) > 0 ? L.textoSacar(p, f.bodega.value, L.numero(f.cantidad.value), hoy()) : '';
    $('#e-hay', d).textContent = p ? `En ${f.bodega.value}: ${L.vendible(S.E, p, f.bodega.value, hoy())} disponibles. ${sacaDe}${corta}` : '';
    $('#e-plazo', d).hidden = f.pago.value !== 'credito';
    deudaDe();
  };
  f.cliente.addEventListener('input', deudaDe);
  for (const c of [f.bodega, f.pago]) c.addEventListener('change', cuentas);
  f.cantidad.addEventListener('input', cuentas);
  f.precio.addEventListener('input', () => { mio = f.precio.value.trim() !== ''; cuentas(); });
  conectarProducto(d, p => { mio = false; f.precio.value = ''; cuentas(); if (p) f.cantidad.focus(); });
  if (typeof para === 'string') { f.cliente.value = para; deudaDe(); }
  f.cliente.focus();
}

export function nuevoCliente() {
  dialogo(`<h2>Nuevo cliente</h2><p class="gris">Con su WhatsApp o su correo le escribes desde aquí.</p>
    <label class="campo">Nombre o negocio<input name="nombre" maxlength="80" autocomplete="off"></label>
    <label class="campo">WhatsApp<input name="telefono" inputmode="tel" maxlength="30" autocomplete="off" placeholder="6000-0000"></label>
    <label class="campo">Correo<input name="correo" type="email" maxlength="80" autocomplete="off"></label>`, 'Guardar cliente', async f => {
    const r = await hacer('nuevoCliente', { nombre: f.nombre.value, telefono: f.telefono.value, correo: f.correo.value });
    if (r.error) return r.error;
    Object.assign(S.ver, { cliTab: 'directorio', cliSel: r.id, cliBusca: '' });
    avisar('Cliente guardado.');
    return null;
  });
}

function despachar(id) {
  const a = S.E.apartados.find(a => a.id === id), p = producto(a.productoId), c = C.clienteDe(S.E, a.clienteId);
  const d = dialogo(`<h2>Despachar a ${esc(c.nombre)}</h2>
    <p>${a.cantidad} ${esc(p.nombre)} desde ${esc(a.bodega)} · <b>${dinero(a.cantidad * a.precio)}</b> ${a.pago === 'credito' ? `a crédito, ${a.plazo} días` : 'al contado'}.</p>
    <p class="saca">${esc(L.textoSacar(p, a.bodega, a.cantidad, hoy()))}</p>
    <div id="d-deuda">${a.pago === 'credito' ? avisoDeuda(c.id) : ''}</div>`, 'Despachar', async () => {
    const { error } = await hacer('entregarApartado', { id });
    if (!error) avisar(a.pago === 'credito' ? 'Despachado. La cuenta queda por cobrar.' : 'Despachado y cobrado.');
    return error;
  }, 'ancha');
  const caja = $('#d-deuda', d);
  const refrescar = () => { caja.innerHTML = avisoDeuda(c.id); conectarPagos(caja, refrescar); };
  conectarPagos(caja, refrescar);
}

const buscador = () => `<input id="cli-busca" class="cli-busca" type="search" value="${esc(S.ver.cliBusca)}" placeholder="Buscar cliente o # de pedido..." aria-label="Buscar cliente o número de pedido">`;
const sinResultado = '<p class="cli-nada gris" hidden>Ningún cliente ni pedido coincide.</p>';
/** Con qué se le puede buscar. */
const paraHallar = (cliente, ...otros) => esc(L.paraBuscar([cliente.nombre, cliente.contacto, cliente.telefono, cliente.correo, cliente.direccion, ...otros].join(' ')));
const nombreBoton = c => `<button type="button" class="cli-nombre" data-ver-cliente="${esc(c.id)}" title="Ver sus datos y pedidos">${esc(c.nombre)}</button>`;

/** Cuánto lleva vencido cada pedido: de ahí salen las cuatro cifras, que además sirven para filtrar. */
const TRAMOS = [['corto', 'Vencido 1 a 15 días', n => n >= 1 && n <= 15], ['medio', 'Vencido 16 a 30 días', n => n >= 16 && n <= 30],
  ['largo', 'Vencido más de 30 días', n => n > 30], ['porvencer', 'Por vencer', n => n <= 0]];
const enTramo = (c, tramo, dia) => tramo[2](L.dias(c.vence, dia));

function tramos(dia) {
  const cuentas = C.aQuienCobrar(S.E, dia).flatMap(x => x.cuentas);
  return `<div class="r-cifras cob-tramos" role="group" aria-label="Filtrar por atraso">${TRAMOS.map(t => {
    const suyas = cuentas.filter(c => enTramo(c, t, dia)), total = suyas.reduce((s, c) => s + C.saldo(c), 0);
    return `<button type="button" data-tramo="${t[0]}" aria-pressed="${S.ver.cobTramo === t[0]}" class="${total && t[0] !== 'porvencer' ? 'debe' : ''}"><small>${t[1]}</small><b>${dinero(total)}</b><span>${suyas.length} ${L.plural(suyas.length, 'pedido')}</span></button>`;
  }).join('')}</div>`;
}

const fecha = (d, dia) => L.fechaLegible(d, dia);
/** La línea de abajo del nombre: por qué está donde está. */
function comoVa(x, dia) {
  const r = x.respuesta;
  if (r?.tipo === 'reclamo') return ['r', `No está de acuerdo: ${r.nota}`];
  if (r?.tipo === 'promesa') return r.fecha < dia ? ['r', `No cumplió: quedó para el ${fecha(r.fecha, dia)}`] : ['a', r.fecha === dia ? 'Quedó en pagar hoy' : `Quedó en pagar el ${fecha(r.fecha, dia)}`];
  if (r?.tipo === 'silencio') return ['a', r.anotada === dia ? 'No contestó: vuelve mañana' : 'No contestó la última vez'];
  return x.vencido ? ['', `Vencido ${hace(x.dias)}`] : ['', `Vence el ${fecha(x.cuentas[0].vence, dia)}`];
}

const GRUPOS = [['hoy', 'Para hoy'], ['aclarar', 'Por aclarar'], ['espera', 'Quedaron para otro día'], ['porvencer', 'Todavía no vence']];

function cobrar(dia) {
  const tramo = TRAMOS.find(t => t[0] === S.ver.cobTramo), todos = C.cobrosDeHoy(S.E, dia);
  const grupos = GRUPOS.map(([id, titulo]) => [id, titulo, todos[id].filter(x => !tramo || x.cuentas.some(c => enTramo(c, tramo, dia)))]);
  const lista = grupos.flatMap(g => g[2]);
  const sel = (lista.find(x => x.cliente.id === S.ver.cobSel) ?? lista[0])?.cliente.id ?? '';
  S.ver.cobSel = sel;
  const fila = x => {
    const [tono, texto] = comoVa(x, dia), avisado = x.cliente.aviso?.fecha === dia;
    return `<li data-busca="${paraHallar(x.cliente, ...x.cuentas.map(c => `#${c.numero} ${c.concepto}`))}"><button type="button" data-cobro="${esc(x.cliente.id)}" aria-pressed="${x.cliente.id === sel}">
      <span><b>${esc(x.cliente.nombre)}</b><small class="${tono}">${esc(texto)} · ${x.cuentas.length} ${L.plural(x.cuentas.length, 'pedido')}${avisado ? ' · avisado hoy' : ''}</small></span>
      <b class="monto${x.vencido ? ' debe' : ''}">${dinero(x.vencido || x.pendiente)}</b></button></li>`;
  };
  const pagados = C.pagosRecientes(S.E, 4);
  const vacio = tramo ? 'Nada en ese atraso. Toca la cifra otra vez para ver todo.' : 'Nadie te debe.';
  return `<div class="cli-dir cob-dir"><div class="cob-izq"><section class="caja"><header><h2>A quién cobrar</h2>${buscador()}</header>
    ${grupos.filter(g => g[2].length).map(([id, titulo, filas]) => `<div class="cob-grupo ${id}"><h3>${titulo} <span>${filas.length}</span></h3><ul>${filas.map(fila).join('')}</ul></div>`).join('') || `<p class="cob-vacio gris">${vacio}</p>`}
    ${lista.length && !todos.hoy.length && !tramo ? '<p class="cli-al-dia al-dia">Por hoy no hay a quién cobrar.</p>' : ''}${sinResultado}</section>
    ${pagados.length ? `<details class="caja cob-pagados"${S.ver.verPagos ? ' open' : ''}><summary>Pagos anotados</summary><ul class="pagos">${pagados.map(({ cuenta: c, abono: a }) => `<li><span>${dinero(a.monto)} de <b>${esc(C.clienteDe(S.E, c.clienteId).nombre)}</b>${a.metodo ? ` · ${esc(a.metodo)}` : ''}<small>${C.saldo(c) ? 'Abono al' : 'Pedido'} ${esc(c.numero)} · lo anotó ${esc(a.quien)}${a.fecha ? ` · ${esc(L.fechaLegible(a.fecha, dia))}` : ''}${a.nota ? ` · «${esc(a.nota)}»` : ''}</small>${c.anulada ? '<span class="est r">La venta se anuló: hay que devolverlo</span>' : ''}</span>${c.anulada || !(puede('vender') || puede('plata')) ? '' : `<button type="button" class="enlace" data-deshacer-pago="${esc(c.id)}" data-abono="${esc(a.id)}">Deshacer</button>`}</li>`).join('')}</ul></details>` : ''}</div>
    <aside class="caja cli-ficha cob-ficha">${sel ? cobro(C.clienteDe(S.E, sel), dia) : '<p class="gris">Aquí verás el detalle de quien te deba.</p>'}</aside></div>`;
}

/** El viernes que viene: es lo que más se contesta. */
function viernes(dia) {
  const faltan = (5 - new Date(`${dia}T12:00:00Z`).getUTCDay() + 7) % 7 || 7;
  return { fecha: new Date(Date.parse(dia) + faltan * 864e5).toISOString().slice(0, 10), texto: faltan === 1 ? 'Paga mañana' : 'Paga el viernes' };
}

/** El detalle de a quién se le cobra, en el orden en que pasa: qué debe, avisarle, qué contestó y qué ha pasado. */
function cobro(c, dia) {
  const d = C.deuda(S.E, c.id, dia), r = C.respuestaDe(c, d), pasos = C.gestionesDe(S.E, c.id).slice(0, 4);
  const anota = puede('vender') || puede('mover'), v = viernes(dia);
  const boton = (que, texto, extra = '') => `<button type="button" class="btn-linea mini" data-resp="${que}" data-cliente-resp="${esc(c.id)}"${extra}>${texto}</button>`;
  return `<div class="cli-cab"><h2>${nombreBoton(c)}</h2>${situacion(d)}</div>
    ${d.cuentas.length ? `<ul class="cob-pedidos">${d.cuentas.map(x => lineaCuenta(x, anota)).join('')}</ul>` : '<p class="al-dia">No debe nada.</p>'}
    ${d.vencido ? `<h3>Avisarle</h3><div class="cob-msj"><p>${esc(C.mensajeCobro(S.E, c.id, dia))}</p></div>
      <div class="cli-botones cob-avisar">${recordatorio(c, dia)}${c.correo ? `<a class="btn-linea" href="${esc(enlaceCorreo(c.correo, 'Saldo pendiente', C.mensajeCobro(S.E, c.id, dia)))}">Por correo</a>` : ''}</div>
      <h3>¿Qué te contestó?</h3>
      ${r ? `<p class="cob-resp-hay"><b>${esc(C.RESPUESTAS[r.tipo])}${r.tipo === 'promesa' ? ` el ${esc(fecha(r.fecha, dia))}` : ''}</b>${r.nota ? ` · «${esc(r.nota)}»` : ''}<small>Lo anotó ${esc(r.quien)}${r.anotada ? ` · ${esc(fecha(r.anotada, dia))}` : ''}${anota ? ` · ${boton('quitar', 'Volver a hoy').replace('btn-linea mini', 'enlace')}` : ''}</small></p>` : ''}
      ${anota ? `<div class="cob-resp">${boton('promesa', v.texto, ` data-fecha="${v.fecha}"`)}${boton('otra', 'Otra fecha')}${boton('silencio', 'No contestó')}${boton('reclamo', 'No está de acuerdo')}</div>` : ''}` : ''}
    ${pasos.length ? `<h3>Qué ha pasado</h3><ul class="cob-pasos">${pasos.map(p => `<li><span>${esc(p.texto)}</span><small>${p.fecha ? esc(fecha(p.fecha, dia)) : ''}${p.quien ? ` · ${esc(p.quien)}` : ''}</small></li>`).join('')}</ul>` : ''}`;
}

async function contestar(clienteId, datos, despues) {
  const { error } = await hacer('respuestaCobro', { clienteId, ...datos });
  if (error) return avisar(error);
  repintar(); despues?.();
  avisar(datos.tipo === 'quitar' ? 'Vuelve a la lista de hoy.' : datos.tipo === 'reclamo' ? 'Anotado. Queda por aclarar.' : 'Anotado. Vuelve a la lista cuando toque.');
}

/** «Otra fecha» y «No está de acuerdo» necesitan que se escriba algo. */
function preguntar(clienteId, tipo) {
  const c = C.clienteDe(S.E, clienteId), otra = tipo === 'otra';
  const manana = new Date(Date.parse(hoy()) + 864e5).toISOString().slice(0, 10);
  dialogo(`<h2>${otra ? '¿Qué día quedó en pagar?' : '¿Con qué no está de acuerdo?'}</h2><p class="gris">${esc(c.nombre)}</p>
    ${otra ? `<label class="campo">Día<input name="fecha" type="date" value="${manana}" min="${hoy()}"></label>` : ''}
    <label class="campo">${otra ? 'Nota (opcional)' : 'Lo que dijo'}<input name="nota" maxlength="120" autocomplete="off"></label>`, 'Anotar', async f => {
    const { error } = await hacer('respuestaCobro', { clienteId, tipo: otra ? 'promesa' : 'reclamo', fecha: f.fecha?.value, nota: f.nota.value });
    if (!error) avisar(otra ? 'Anotado. Vuelve a la lista ese día.' : 'Anotado. Queda por aclarar.');
    return error;
  });
}

function salidas(dia) {
  const V = mia(), lista = C.porDespachar(V);
  return `<section class="caja"><header><h2>Por despachar</h2><span>La mercancía queda apartada hasta que sale</span>${buscador()}</header>
    <ul class="pagos despachos">${lista.map(a => {
    const d = C.deuda(S.E, a.clienteId, dia), cliente = C.clienteDe(S.E, a.clienteId);
    return `<li data-busca="${paraHallar(cliente, `#${a.numero}`, producto(a.productoId).nombre)}"><span>${nombreBoton(cliente)} · ${a.cantidad} ${esc(producto(a.productoId).nombre)} · ${esc(a.bodega)}<small>Pedido ${esc(a.numero)} · ${dinero(a.cantidad * a.precio)} ${a.pago === 'credito' ? `a crédito, ${a.plazo} días` : 'al contado'}</small>${d.vencido ? `<span class="est r">Debe ${dinero(d.vencido)} vencidos</span>` : ''}</span>
      <span class="hacer">${puede('vender') || puede('mover') ? `<button type="button" class="btn-linea mini" data-cancelar="${esc(a.id)}">Cancelar pedido</button><button type="button" class="btn mini" data-despachar="${esc(a.id)}">Despachar</button>` : ''}</span></li>`;
  }).join('') || '<li class="nada gris">No hay pedidos esperando.</li>'}</ul>${sinResultado}</section>`;
}

const ESTADOS = { despachar: ['a', 'Por despachar'], vencido: ['r', 'Vencido'], porvencer: ['', 'Por vencer'], pagado: ['ok', 'Pagado'], contado: ['ok', 'Al contado'], anulado: ['', 'Anulado'] };
const situacion = d => d.vencido ? `<span class="est r">Debe ${dinero(d.vencido)} vencidos</span>` : d.pendiente ? `<span class="est">${dinero(d.pendiente)} por vencer</span>` : '<span class="est ok">Al día</span>';
const cabeFicha = () => matchMedia('(min-width: 1101px)').matches;

function ficha(c, dia) {
  const d = C.deuda(S.E, c.id, dia), pedidos = C.historialDe(S.E, c.id, dia);
  const dato = (t, v) => `<dt>${t}</dt><dd>${v ? esc(v) : '<span class="gris">Sin anotar</span>'}</dd>`;
  return `<div class="cli-cab"><h2>${esc(c.nombre)}</h2>${situacion(d)}</div>
    <dl>${dato('Contacto', c.contacto)}${dato('Teléfono', c.telefono)}${dato('Correo', c.correo)}${dato('Dirección', c.direccion)}</dl>
    <div class="cli-botones">${d.vencido ? recordatorio(c, dia) : ''}${escribirle(c, !!d.vencido, dia)}${puede('vender') ? `<button type="button" class="btn-linea" data-pedir-para="${esc(c.nombre)}">Anotar pedido</button><button type="button" class="btn-linea" data-cotizar-para="${esc(c.nombre)}">Cotizar</button>` : ''}<button type="button" class="btn-linea" data-editar-cliente="${esc(c.id)}">Editar datos</button></div>
    <h3>Pedidos (${pedidos.length})</h3>
    <ul class="cli-pedidos">${pedidos.map(x => `<li><span><b>${esc(x.numero ?? '')}</b> ${esc(x.concepto)}<small>${x.fecha ? esc(L.fechaLegible(x.fecha, dia)) : 'sin despachar'}${x.cuenta && !x.cuenta.anulada ? abonado(x.cuenta) : ''}</small></span>
      <span class="der"><b>${dinero(x.monto)}</b><span class="est ${ESTADOS[x.estado][0]}">${ESTADOS[x.estado][1]}</span>${x.cuenta && C.saldo(x.cuenta) && !x.cuenta.anulada ? botonPago(x.cuenta) : ''}</span></li>`).join('') || '<li class="gris">Todavía no ha pedido nada.</li>'}</ul>`;
}

function directorio(dia) {
  const clientes = [...S.E.clientes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const sel = clientes.find(c => c.id === S.ver.cliSel) ?? clientes[0];
  S.ver.cliSel = sel?.id ?? '';
  return `<div class="cli-dir"><section class="caja"><header><h2>Todos los clientes</h2>${buscador()}</header>
    <table class="cli-tabla"><thead><tr><th>Cliente</th><th class="n">Pedidos</th><th>Cómo está</th></tr></thead><tbody>${clientes.map(c => {
    const pedidos = C.historialDe(S.E, c.id, dia);
    return `<tr data-cliente="${esc(c.id)}" aria-selected="${c.id === sel.id}" data-busca="${paraHallar(c, ...pedidos.map(x => `#${x.numero} ${x.concepto}`))}"><td>${nombreBoton(c)}<small>${esc([c.contacto, c.telefono].filter(Boolean).join(' · '))}</small></td><td class="n">${pedidos.length}</td><td>${situacion(C.deuda(S.E, c.id, dia))}</td></tr>`;
  }).join('')}</tbody></table>${sinResultado}</section>
    <aside class="caja cli-ficha">${sel ? ficha(sel, dia) : '<p class="gris">Todavía no tienes clientes.</p>'}</aside></div>`;
}

function editarCliente(id) {
  const c = C.clienteDe(S.E, id);
  const campo = (n, t, extra = '') => `<label class="campo">${t}<input name="${n}" value="${esc(c[n] ?? '')}" autocomplete="off" ${extra}></label>`;
  dialogo(`<h2>Datos de ${esc(c.nombre)}</h2>${campo('contacto', 'Persona de contacto', 'maxlength="60"')}${campo('telefono', 'Teléfono (para WhatsApp)', 'inputmode="tel" maxlength="30"')}${campo('correo', 'Correo', 'type="email" maxlength="80"')}${campo('direccion', 'Dirección de entrega', 'maxlength="140"')}`, 'Guardar',
    async f => (await hacer('editarCliente', { clienteId: id, contacto: f.contacto.value, telefono: f.telefono.value, correo: f.correo.value, direccion: f.direccion.value })).error);
}

/** Lo que se puede tocar dentro de la ficha de un cliente, al lado de la tabla o en su ventana. */
function conectarFicha(en, despues) {
  conectarPagos(en, despues);
  al('[data-avisar]', 'click', ev => {
    const id = ev.currentTarget.dataset.avisar;
    hacer('anotarAviso', { clienteId: id }).then(() => { guardar(); setTimeout(() => { S.pintar(); despues?.(); }); });   // después, para que el enlace alcance a abrir
    avisar('Se abre WhatsApp con el mensaje escrito. Revísalo y envíalo tú.');
  }, en);
  al('[data-resp]', 'click', ev => {
    const { resp, clienteResp, fecha: dia } = ev.currentTarget.dataset;
    if (resp === 'otra' || resp === 'reclamo') return preguntar(clienteResp, resp);
    contestar(clienteResp, { tipo: resp, fecha: dia }, despues);
  }, en);
  al('[data-pedir-para]', 'click', ev => nuevoEncargo(ev.currentTarget.dataset.pedirPara), en);
  al('[data-cotizar-para]', 'click', ev => nuevaCotizacion(ev.currentTarget.dataset.cotizarPara), en);
  al('[data-editar-cliente]', 'click', ev => editarCliente(ev.currentTarget.dataset.editarCliente), en);
}

function verCliente(id) {
  S.ver.cliSel = id;
  if (cabeFicha()) {
    if (S.ver.cliTab !== 'directorio') { S.ver.cliTab = 'directorio'; S.ver.cliBusca = ''; }
    return S.pintar();
  }
  const d = dialogo('<div class="cli-ficha"></div>', null, null, 'ancha');
  const caja = $('.cli-ficha', d);
  const pintar = () => { caja.innerHTML = ficha(C.clienteDe(S.E, id), hoy()); conectarFicha(caja, pintar); };
  pintar();
}

/** Tocar un nombre de la lista: se ve a la derecha, o en una ventana si no cabe. */
function elegirCobro(id) {
  S.ver.cobSel = id;
  if (!cabeFicha()) {
    const d = dialogo('<div class="cli-ficha cob-ficha"></div>', null, null, 'ancha');
    const caja = $('.cob-ficha', d);
    const pintar = () => { caja.innerHTML = cobro(C.clienteDe(S.E, id), hoy()); conectarFicha(caja, pintar); al('[data-ver-cliente]', 'click', () => { d.close(); verCliente(id); }, caja); };
    return pintar();
  }
  for (const b of $$('#vista [data-cobro]')) b.setAttribute('aria-pressed', b.dataset.cobro === id);
  const caja = $('#vista aside.cob-ficha');
  caja.innerHTML = cobro(C.clienteDe(S.E, id), hoy());
  conectarFicha(caja);
  al('[data-ver-cliente]', 'click', ev => verCliente(ev.currentTarget.dataset.verCliente), caja);
}

function filtrar() {
  const busca = L.paraBuscar(S.ver.cliBusca), filas = $$('#vista [data-busca]');
  let quedan = 0;
  for (const f of filas) { f.hidden = !f.dataset.busca.includes(busca); if (!f.hidden) quedan++; }
  for (const g of $$('#vista .cob-grupo')) g.hidden = !$('[data-busca]:not([hidden])', g);
  const nada = $('.cli-nada');
  if (nada) nada.hidden = quedan > 0 || !filas.length;
}

export function vistaClientes() {
  const dia = hoy(), salen = C.porDespachar(mia());
  const tab = ['despachar', 'cotizar', 'directorio'].includes(S.ver.cliTab) ? S.ver.cliTab : 'cobrar';
  const esperan = cotizaciones().filter(q => Q.estadoDe(q, dia) === 'abierta');
  return `<div class="clientes">
    <div class="saludo"><div><h1>Clientes</h1><p class="frase">Quién te debe y qué pedidos faltan por salir.</p></div><div class="filtros">
      <span class="seg">${[['cobrar', 'A quién cobrar'], ['despachar', `Por despachar (${salen.length})`], ['cotizar', `Cotizaciones (${esperan.length})`], ['directorio', 'Directorio']].map(([v, t]) => `<button type="button" data-clitab="${v}" aria-pressed="${tab === v}">${t}</button>`).join('')}</span>
      ${puede('vender') ? '<button type="button" class="btn-linea" id="nuevo-cliente">Nuevo cliente</button><button type="button" class="btn-linea" id="nueva-cotizacion">Cotizar</button><button type="button" class="btn" id="nuevo-encargo">Anotar pedido</button>' : ''}</div></div>
    ${tab === 'cobrar' ? tramos(dia) : ''}
    ${tab === 'despachar' ? salidas(dia) : tab === 'cotizar' ? listaCotizaciones(buscador(), sinResultado, paraHallar) : tab === 'directorio' ? directorio(dia) : cobrar(dia)}
  </div>`;
}

export function conectarClientes() {
  al('[data-clitab]', 'click', ev => { S.ver.cliTab = ev.currentTarget.dataset.clitab; S.pintar(); });
  al('#nuevo-encargo', 'click', () => nuevoEncargo());
  al('#nuevo-cliente', 'click', () => nuevoCliente());
  conectarCotizaciones();
  al('[data-despachar]', 'click', ev => despachar(ev.currentTarget.dataset.despachar));
  al('[data-cancelar]', 'click', ev => {
    const a = S.E.apartados.find(a => a.id === ev.currentTarget.dataset.cancelar);
    dialogo(`<h2>Cancelar el pedido de ${esc(C.clienteDe(S.E, a.clienteId).nombre)}</h2><p>Las ${a.cantidad} de ${esc(producto(a.productoId).nombre)} quedan libres en ${esc(a.bodega)}.</p>`, 'Cancelar el pedido', async () => (await hacer('liberarApartado', { id: a.id })).error);
  });
  conectarFicha($('#vista'));
  al('[data-deshacer-pago]', 'click', async ev => { const b = ev.currentTarget; const { error } = await hacer('deshacerPago', { cuentaId: b.dataset.deshacerPago, abono: b.dataset.abono }); if (error) return avisar(error); repintar(); avisar('Pago deshecho: vuelve a estar pendiente.'); });
  al('[data-ver-cliente]', 'click', ev => { ev.stopPropagation(); verCliente(ev.currentTarget.dataset.verCliente); });
  al('.cli-tabla [data-cliente]', 'click', ev => {
    const id = ev.currentTarget.dataset.cliente;
    if (!cabeFicha()) return verCliente(id);
    S.ver.cliSel = id;
    for (const f of $$('.cli-tabla [data-cliente]')) f.setAttribute('aria-selected', f.dataset.cliente === id);
    const caja = $('#vista aside.cli-ficha');
    caja.innerHTML = ficha(C.clienteDe(S.E, id), hoy());
    conectarFicha(caja);
  });
  al('[data-cobro]', 'click', ev => elegirCobro(ev.currentTarget.dataset.cobro));
  al('[data-tramo]', 'click', ev => { const t = ev.currentTarget.dataset.tramo; S.ver.cobTramo = S.ver.cobTramo === t ? '' : t; S.pintar(); });
  al('.cob-pagados', 'toggle', ev => { S.ver.verPagos = ev.currentTarget.open; });
  al('#cli-busca', 'input', ev => { S.ver.cliBusca = ev.target.value; filtrar(); });
  if ($('#cli-busca')) filtrar();
}
