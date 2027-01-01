// Enlaza Inventario: funciones puras (sin pantalla). Se prueban en pruebas/logica.test.js.

import { lotesDe, vencido, vencidas, plan, asegurar, sacar, meter, sincronizar, fechar } from './lotes.js?v=120';
export * from './lotes.js?v=120';

const DIA = 86400000;
export const dias = (desde, hasta) => Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA);
export const total = p => Object.values(p.stock).reduce((s, n) => s + n, 0);
const redondo = n => Math.round(n * 100) / 100;
const fino = n => Math.round(n * 1000) / 1000;
const limpio = s => String(s ?? '').trim();
export const sinTildes = s => limpio(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const titulo = s => limpio(s).toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
const borrados = (E, que) => E.borrados?.[que] ?? [];
/** Lo borrado sale de las listas, pero lo que ya se vendió o se pidió sigue diciendo su nombre. */
const buscar = (E, id) => E.productos.find(p => p.id === id) ?? borrados(E, 'productos').find(p => p.id === id);
export const elProducto = buscar;
export const elProveedor = (E, id) => E.proveedores.find(v => v.id === id) ?? borrados(E, 'proveedores').find(v => v.id === id);
const ultimoNumero = lista => lista.reduce((n, x) => Math.max(n, Number(x.id.slice(1)) || 0), 0);
const siguienteId = (lista, letra) => letra + (1 + ultimoNumero(lista));

export function numero(v) {
  let s = String(v ?? '').replace(/B\/\.|[$\s]/g, '');
  if (s === '') return null;
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');   // 1.234,50
  else s = /^-?\d+,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// ---------- existencias ----------
export const apartado = (E, productoId, bodega) =>
  fino(E.apartados.filter(a => a.productoId === productoId && a.bodega === bodega).reduce((s, a) => s + a.cantidad, 0));
export const disponible = (E, p, bodega) => fino((p.stock[bodega] || 0) - apartado(E, p.id, bodega));
export const falta = x => fino(x.cantidad - (x.parcial ?? 0));
export const enCamino = (E, productoId, bodega) =>
  fino(E.traslados.filter(t => !t.recibido && t.productoId === productoId && t.a === bodega).reduce((s, t) => s + falta(t), 0));

/** Anota en el historial. */
export function registrar(E, { tipo, productoId = null, producto = null, bodega = '', delta = 0, frase, plata }, quien = '', cuando = {}) {
  const p = producto ?? (productoId ? buscar(E, productoId) : null);
  const texto = quien ? `${quien}: ${frase}` : frase.charAt(0).toUpperCase() + frase.slice(1);
  E.movimientos.push({ fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', quien, tipo, productoId, bodega, delta, saldo: p ? p.stock[bodega] ?? 0 : null, texto, ...(plata && { plata: true }) });
}
const DE_VENTA = ['venta', 'traslado', 'entrega'];     // lo vencido nunca sale por estas vías
const nombresDeLote = partes => { const n = [...new Set(partes.map(x => x.lote).filter(Boolean))]; return n.length ? ` · lote ${n.join(', ')}` : ''; };
/** El único lugar donde cambia una existencia: así todo queda en el historial. `entran` trae los lotes de lo que llega. */
export function cambiar(E, p, bodega, delta, tipo, frase, quien, cuando, entran = []) {
  asegurar(p);
  const salio = delta < 0 && p.lotes ? sacar(p, bodega, -delta, cuando.fecha, !DE_VENTA.includes(tipo)) : [];
  p.stock[bodega] = fino((p.stock[bodega] || 0) + delta);
  if (delta > 0 && entran.length) meter(p, bodega, entran);
  sincronizar(p);
  registrar(E, { tipo, productoId: p.id, producto: p, bodega, delta: fino(delta), frase: frase + nombresDeLote(delta < 0 ? salio : entran) }, quien, cuando);
  return salio;
}

/** Lo que se puede vender: ni lo apartado ni lo vencido. */
export const vendible = (E, p, bodega, hoy) => Math.max(0, fino(disponible(E, p, bodega) - vencidas(p, bodega, hoy)));
/** El precio al que toca vender: el rebajado, si lo primero que sale tiene uno. */
/** «Saca primero: 20 del lote L-18 (vence 8 ene)». Vacío si ese producto no lleva lotes en la bodega. */
export function textoSacar(p, bodega, cantidad, hoy, conVencidos = false) {
  if (!(cantidad > 0) || !lotesDe(p, bodega).length) return '';
  const partes = plan(p, bodega, cantidad, hoy, conVencidos).map(({ lote: l, cantidad: n }) =>
    l ? `${n} ${l.lote ? `del lote ${l.lote}` : 'sin número de lote'}${l.vence ? ` (${vencido(l, hoy) ? 'venció' : 'vence'} ${fechaLegible(l.vence, hoy)})` : ''}` : `${n} sin fecha`);
  return partes.length ? `Saca primero: ${partes.join(', ')}.` : '';
}

/** Lo que vale vender `cantidad`, lote por lote: la rebaja solo cubre las unidades del lote rebajado. */
export function cobro(p, bodega, cantidad, hoy) {
  const r = [];
  for (const { lote, cantidad: n } of plan(p, bodega, cantidad, hoy)) {
    const precio = lote?.rebaja || p.precio;
    if (r.at(-1)?.precio === precio) r.at(-1).cantidad = fino(r.at(-1).cantidad + n);
    else r.push({ cantidad: n, precio });
  }
  return r;
}

export const MOTIVOS_BAJA = ['Venció', 'Devuelto al proveedor', 'Dañado'];
/** Saca un lote en particular y lo deja en el registro de lo que se retiró. */
export function darDeBaja(E, { productoId, bodega, lote = '', vence = '', cantidad, motivo }, quien = '', cuando = {}) {
  const p = buscar(E, productoId);
  if (p) asegurar(p);
  const l = p?.lotes?.find(l => l.bodega === bodega && l.lote === lote && l.vence === vence);
  if (!l) return 'Ese lote ya no está.';
  const n = fino(numero(cantidad) ?? 0);
  if (!(n > 0)) return 'Escribe cuántos sacas.';
  if (sinPedazos(p.unidad, n)) return sinPedazos(p.unidad, n);
  if (n > l.cantidad) return `De ese lote solo hay ${l.cantidad}.`;
  if (!MOTIVOS_BAJA.includes(motivo)) return 'Elige el motivo.';
  l.cantidad = fino(l.cantidad - n);
  p.stock[bodega] = fino(p.stock[bodega] - n);
  sincronizar(p);
  (E.bajas ??= []).push({ fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', quien, productoId, bodega, lote, vence, cantidad: n, motivo, costo: p.costo });
  registrar(E, { tipo: 'salida', productoId, producto: p, bodega, delta: -n, frase: `sacó ${n} ${p.nombre} de ${bodega}: ${motivo.toLowerCase()}${lote ? ` · lote ${lote}` : ''}${vence ? ` · vence ${fechaLegible(vence)}` : ''}` }, quien, cuando);
  return null;
}

/** Un precio más bajo solo para ese lote, para que salga antes de vencer. En blanco se quita. */
export function rebajar(E, { productoId, bodega, lote = '', vence = '', precio }, quien = '', cuando = {}) {
  const p = buscar(E, productoId);
  if (p) asegurar(p);
  const iguales = (p?.lotes ?? []).filter(l => l.lote === lote && l.vence === vence);     // el mismo lote en cualquier bodega
  if (!iguales.length) return 'Ese lote ya no está.';
  const vale = limpio(precio) === '' ? 0 : numero(precio);
  if (vale === null || (vale && !(vale > 0 && vale < p.precio))) return `Escribe un precio menor que ${p.precio}.`;
  for (const l of iguales) if (vale) l.rebaja = vale; else delete l.rebaja;
  registrar(E, { tipo: 'rebaja', productoId, bodega, frase: vale ? `rebajó ${p.nombre}${lote ? ` del lote ${lote}` : ''} a $${vale.toFixed(2)}` : `quitó la rebaja de ${p.nombre}${lote ? ` del lote ${lote}` : ''}` }, quien, cuando);
  return null;
}

/** Venta, entrada, salida, traslado o apartado. Devuelve el motivo si no se puede, o null si quedó hecho. */
// Solo lo que se pesa o se mide se parte: una bolsa o una caja van enteras.
const DE_MEDIDA = /^(lb|lbs|libra|libras|kg|kgs|kilo|kilos|kilogramo|kilogramos|l|lt|lts|litro|litros|m|mt|mts|metro|metros)$/;
export const aceptaDecimales = unidad => DE_MEDIDA.test(sinTildes(unidad ?? '').replace(/\./g, '').replace(/^por /, ''));
export const sinPedazos = (unidad, n) => Number.isInteger(n) || aceptaDecimales(unidad) ? '' : `Se cuenta por ${unidad || 'unidad'}: escribe un número entero.`;

export function mover(E, { tipo, productoId, bodega, destino, cantidad, precio, nota = '', lote = '', vence = '' }, quien = '', cuando = {}) {
  const p = buscar(E, productoId), n = fino(numero(cantidad) ?? 0), extra = limpio(nota).slice(0, 120);
  if (!p) return 'Elige un producto.';
  if (!E.bodegas.includes(bodega)) return 'Elige una bodega.';
  if (!(n > 0)) return 'Escribe una cantidad mayor que cero.';
  if (n > TOPE) return DEMASIADO;
  if (sinPedazos(p.unidad, n)) return sinPedazos(p.unidad, n);
  if (!['venta', 'entrada', 'salida', 'traslado', 'apartar'].includes(tipo)) return 'Ese movimiento no existe.';
  const vale = numero(limpio(precio) === '' ? p.precio : precio);
  if (tipo === 'venta' && !(vale > 0)) return 'Escribe el precio de venta.';
  if (tipo === 'traslado' && (!E.bodegas.includes(destino) || destino === bodega)) return 'Elige otra bodega de destino.';
  if (tipo === 'apartar' && !extra) return 'Anota para quién se aparta.';
  const hay = Math.max(0, disponible(E, p, bodega));
  if (tipo !== 'entrada' && n > hay) return `Solo hay ${hay} disponibles en ${bodega}.`;
  const paraVender = ['venta', 'traslado', 'apartar'].includes(tipo) ? vendible(E, p, bodega, cuando.fecha) : n;
  if (n > paraVender) return `En ${bodega} hay ${vencidas(p, bodega, cuando.fecha)} vencidos, que no se pueden vender. Quedan ${paraVender}.`;
  const nombre = `${n} ${p.nombre}`, porque = extra ? ` (${extra})` : '';
  if (tipo === 'venta') {                       // sin precio escrito, cada lote va a lo suyo: una venta por cada precio
    for (const x of limpio(precio) === '' ? cobro(p, bodega, n, cuando.fecha) : [{ cantidad: n, precio: vale }])
      vendido(E, p, bodega, x.cantidad, x.precio, `vendió ${x.cantidad} ${p.nombre} en ${bodega}${porque}`, quien, cuando, -x.cantidad);
  }
  else if (tipo === 'entrada') cambiar(E, p, bodega, n, tipo, `entraron ${nombre} en ${bodega}${porque}`, quien, cuando,
    limpio(lote) || limpio(vence) ? [{ lote: limpio(lote).slice(0, 40), vence: limpio(vence), cantidad: n }] : []);
  else if (tipo === 'salida') {
    cambiar(E, p, bodega, -n, tipo, `salieron ${nombre} de ${bodega}${porque}`, quien, cuando);
    salio(p, cuando.fecha);
  } else if (tipo === 'traslado') {
    const lotes = cambiar(E, p, bodega, -n, tipo, `envió ${nombre} de ${bodega} a ${destino}${porque}`, quien, cuando);
    E.traslados.push({ id: siguienteId(E.traslados, 't'), productoId, de: bodega, a: destino, cantidad: n, recibido: false, quien, fecha: cuando.fecha ?? '', ...(lotes.length ? { lotes } : {}) });
  } else {
    E.apartados.push({ id: siguienteId(E.apartados, 'a'), productoId, bodega, cantidad: n, para: extra, quien });
    registrar(E, { tipo, productoId, bodega, frase: `apartó ${nombre} para ${extra}` }, quien, cuando);
  }
  return null;
}

/** Anota la venta y, si `delta` no es cero, saca la mercancía. */
function vendido(E, p, bodega, cantidad, precio, frase, quien, cuando, delta) {
  E.ventas.push({ id: siguienteId(E.ventas, 's'), fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', quien, bodega, productoId: p.id, cantidad, precio, costo: p.costo, anulada: null, salidaAntes: p.ultimaSalida || '' });
  const lotes = cambiar(E, p, bodega, delta, 'venta', frase, quien, cuando);
  if (lotes.length) E.ventas.at(-1).lotes = lotes;
  salio(p, cuando.fecha);
}

/** Anota que el producto salió ese día. Una venta atrasada no hace retroceder la fecha. */
export function salio(p, fecha) {
  if (fecha && fecha > (p.ultimaSalida || '')) p.ultimaSalida = fecha;
}

/**
 * Al anular, la «última salida» deja de contar esa venta: queda la venta o salida más reciente que siga en pie, o la
 * que había antes (la venta la recuerda en `salidaAntes`). Si nunca salió, vuelve a quedar vacía.
 */
function devolverSalida(E, p, fecha) {
  if (!fecha || p.ultimaSalida !== fecha) return;
  const suyas = E.ventas.filter(v => v.productoId === p.id);
  const enPie = new Set([...suyas.filter(v => !v.anulada).map(v => v.fecha),
    ...E.movimientos.filter(m => m.productoId === p.id && (m.tipo === 'salida' || m.tipo === 'entrega')).map(m => m.fecha)]);
  let antes = fecha;                     // hacia atrás, saltando los días cuyas ventas también se anularon
  while (antes && !enPie.has(antes) && suyas.some(v => v.fecha === antes)) antes = suyas.filter(v => v.fecha === antes && v.salidaAntes < antes).map(v => v.salidaAntes).sort()[0] ?? '';
  p.ultimaSalida = [antes, ...enPie].sort().at(-1);
}

/** La venta no se borra: queda marcada con quién la anuló, y la mercancía vuelve. */
export function anularVenta(E, id, motivo = '', quien = '', cuando = {}) {
  const v = E.ventas.find(v => v.id === id && !v.anulada);
  if (!v) return 'Esa venta ya está anulada.';
  if (!E.bodegas.includes(v.bodega)) return `${v.bodega} está archivada: reactívala en Bodegas antes de anular.`;
  const p = buscar(E, v.productoId), porque = limpio(motivo).slice(0, 80);
  v.anulada = { quien, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', motivo: porque };
  for (const c of E.cuentas ?? []) if (c.ventaId === id && !c.pagado) c.anulada = true;
  const frase = `anuló la venta de ${v.cantidad} ${p.nombre} en ${v.bodega}${porque ? ` (${porque})` : ''}`;
  if (v.sinStock) registrar(E, { tipo: 'anular', productoId: p.id, producto: p, bodega: v.bodega, frase }, quien, cuando);
  else cambiar(E, p, v.bodega, v.cantidad, 'anular', frase, quien, cuando, v.lotes ?? []);
  devolverSalida(E, p, v.fecha);
  return null;
}

export function recibirTraslado(E, id, quien = '', cuando = {}, llego) {
  const t = E.traslados.find(t => t.id === id && !t.recibido);
  if (!t) return 'Ese traslado ya se recibió.';
  const p = buscar(E, t.productoId), n = llego ?? falta(t);
  let resto = n;                                         // si llegó menos, se reparte entre los lotes enviados
  const lotes = (t.lotes ?? []).map(l => { const c = Math.min(l.cantidad, resto); resto = fino(resto - c); return { ...l, cantidad: c }; }).filter(l => l.cantidad > 0);
  cambiar(E, p, t.a, n, 'recibido', `recibió ${n} ${p.nombre} en ${t.a}`, quien, cuando, lotes);
  const juntos = fino((t.parcial ?? 0) + n);
  if (juntos !== t.cantidad) t.llego = juntos;
  Object.assign(t, { recibido: true, recibio: quien, recibidoEn: cuando.fecha ?? '' });
  return null;
}

export function entregarApartado(E, id, quien = '', cuando = {}, precio = null) {
  const i = E.apartados.findIndex(a => a.id === id);
  if (i < 0) return 'Ese apartado ya no está.';
  const a = E.apartados[i], p = buscar(E, a.productoId);
  if ((p.stock[a.bodega] || 0) < a.cantidad) return `En ${a.bodega} solo hay ${p.stock[a.bodega] || 0}.`;
  const sanas = fino((p.stock[a.bodega] || 0) - vencidas(p, a.bodega, cuando.fecha));
  if (sanas < a.cantidad) return `En ${a.bodega} solo quedan ${sanas} sin vencer.`;
  E.apartados.splice(i, 1);
  // El pedido de un cliente siempre es una venta, al precio que se anotó.
  const frase = `entregó ${a.cantidad} ${p.nombre} a ${a.para}`, vale = numero(a.clienteId ? a.precio : precio);
  if (vale > 0) {
    vendido(E, p, a.bodega, a.cantidad, vale, frase, quien, cuando, -a.cantidad);
    if (a.clienteId) Object.assign(E.ventas.at(-1), { clienteId: a.clienteId, numero: a.numero });
    if (a.clienteId && a.pago === 'credito') E.cuentas.push({ id: siguienteId(E.cuentas, 'f'), clienteId: a.clienteId, numero: a.numero, concepto: `${a.cantidad} ${p.nombre}`,
      bodega: a.bodega, monto: redondo(a.cantidad * vale), fecha: cuando.fecha, vence: masDias(cuando.fecha, a.plazo), ventaId: E.ventas.at(-1).id, pagado: null });
  }
  else {
    cambiar(E, p, a.bodega, -a.cantidad, 'entrega', frase, quien, cuando);
    salio(p, cuando.fecha);
  }
  return null;
}

export function liberarApartado(E, id, quien = '', cuando = {}) {
  const i = E.apartados.findIndex(a => a.id === id);
  if (i < 0) return 'Ese apartado ya no está.';
  const [a] = E.apartados.splice(i, 1);
  registrar(E, { tipo: 'liberar', productoId: a.productoId, bodega: a.bodega, frase: `liberó ${a.cantidad} ${buscar(E, a.productoId).nombre} que estaban apartados para ${a.para}` }, quien, cuando);
  return null;
}

/** Guarda lo contado en una bodega. Si quien cuenta puede corregir, la cantidad queda como la contó y el encargado ve qué
 *  cambió; si no, no se toca nada y lo que no cuadra queda por revisar. */
export function contar(E, bodega, conteos, quien = '', cuando = {}, corrige = false) {
  const dados = Object.entries(conteos).filter(([, v]) => limpio(v) !== '').map(([id, v]) => [buscar(E, id), numero(v)]);
  if (!dados.length) return { error: 'No anotaste ningún conteo.' };
  if (dados.some(([p, n]) => !p || n === null)) return { error: 'Hay una cantidad que no es un número.' };
  if (dados.some(([, n]) => n < 0 || n > TOPE)) return { error: DEMASIADO };
  const partido = dados.find(([p, n]) => sinPedazos(p.unidad, n));
  if (partido) return { error: `${partido[0].nombre}. ${sinPedazos(partido[0].unidad, partido[1])}` };
  let distintos = 0;
  for (const [p, n] of dados) {
    E.diferencias = E.diferencias.filter(d => !(d.productoId === p.id && d.bodega === bodega));
    const sistema = p.stock[bodega] || 0;
    if (n === sistema) continue;
    distintos++;
    E.diferencias.push({ productoId: p.id, bodega, contado: n, sistema, ...(corrige && { corregido: true, quien }) });
    if (corrige) cambiar(E, p, bodega, fino(n - sistema), 'ajuste', `corrigió ${p.nombre} en ${bodega} al contar: de ${fino(sistema)} a ${fino(n)}`, quien, cuando);
  }
  registrar(E, { tipo: 'conteo', bodega, frase: `contó ${dados.length} ${plural(dados.length, 'producto')} en ${bodega}; ${distintos} sin cuadrar` }, quien, cuando);
  return { contados: dados.length, distintos, ...(corrige && { corregido: true }) };
}

/** Aplica la diferencia del conteo (lo que faltaba o sobraba ese día), con su motivo. */
export function ajustar(E, productoId, bodega, motivo, quien = '', cuando = {}) {
  const i = E.diferencias.findIndex(d => d.productoId === productoId && d.bodega === bodega);
  if (i < 0) return 'Esa diferencia ya se resolvió.';
  if (E.diferencias[i].corregido) { E.diferencias.splice(i, 1); return null; }   // ya está corregido: esto es el «visto»
  if (!limpio(motivo)) return 'Escribe el motivo.';
  const d = E.diferencias[i], p = buscar(E, productoId), actual = p.stock[bodega] || 0;
  const delta = Math.max(-actual, d.contado - d.sistema);
  E.diferencias.splice(i, 1);
  cambiar(E, p, bodega, delta, 'ajuste', `ajustó ${p.nombre} en ${bodega} a ${fino(actual + delta)} (${limpio(motivo).slice(0, 80)})`, quien, cuando);
  return null;
}

// ---------- productos y bodegas ----------
/** Crea o edita la ficha. La cantidad no se cambia aquí: solo con movimientos. */
// Más que esto es un dedo que se quedó pegado, no una cantidad.
const TOPE = 1e7, DEMASIADO = 'Ese número es demasiado grande. Revísalo.';
export function guardarProducto(E, datos) {
  const viejo = datos.id ? buscar(E, datos.id) : null;
  const nombre = limpio(datos.nombre).slice(0, 120), codigo = limpio(datos.codigo).slice(0, 60);
  if (!nombre) return { error: 'Escribe el nombre.' };
  if (codigo && E.productos.some(p => p !== viejo && sinTildes(p.codigo) === sinTildes(codigo))) return { error: `Ya hay un producto con el código ${codigo}.` };
  if ((!viejo || sinTildes(viejo.nombre) !== sinTildes(nombre)) && E.productos.some(p => p !== viejo && sinTildes(p.nombre) === sinTildes(nombre) && (!codigo || !p.codigo)))
    return { error: `Ya hay un producto llamado ${nombre}. Si es otro, cambia el nombre o ponles código a los dos.` };
  const cambios = { nombre, codigo, unidad: limpio(datos.unidad).slice(0, 30) || 'unidad', proveedorId: datos.proveedorId || null };
  // Con lotes, la fecha del producto sale de ellos y no se escribe a mano.
  if (datos.vence !== undefined && !viejo?.lotes) Object.assign(cambios, { vence: limpio(datos.vence), lote: limpio(datos.lote).slice(0, 40) });
  for (const k of ['costo', 'precio', 'minimo']) {
    if (datos[k] === undefined) continue;                 // quien no ve costos no los pisa
    const n = limpio(datos[k]) === '' ? 0 : numero(datos[k]);
    if (n === null) return { error: `El ${k === 'minimo' ? 'mínimo' : k} no es un número.` };
    if (n > TOPE) return { error: DEMASIADO };
    cambios[k] = n;
  }
  if (datos.trae !== undefined) {
    const t = limpio(datos.trae) === '' ? 0 : numero(datos.trae);
    if (t === null || t < 0 || t > TOPE) return { error: 'Cuántas trae la caja no es un número.' };
    if (t > 1 && sinPedazos(cambios.unidad, t)) return { error: sinPedazos(cambios.unidad, t) };
    cambios.empaque = t > 1 ? { nombre: limpio(datos.empaque).toLowerCase().slice(0, 20) || 'caja', trae: t } : null;
  }
  // La cantidad inicial se revisa aquí: si fallara después, el producto quedaría guardado sin ella.
  const inicial = numero(datos.inicial ?? '') ?? 0, pedazos = sinPedazos(cambios.unidad, cambios.minimo ?? 0) || sinPedazos(cambios.unidad, inicial);
  if (inicial > TOPE) return { error: DEMASIADO };
  if (pedazos) return { error: pedazos };
  const campos = Object.fromEntries(Object.entries(datos.campos ?? {}).map(([k, v]) => [limpio(k).slice(0, 40), limpio(v).slice(0, 120)]).filter(([k]) => k));
  for (const c of Object.keys(campos)) if (!E.campos.includes(c) && campos[c]) E.campos.push(c);
  if (viejo) { Object.assign(viejo, cambios); Object.assign(viejo.campos, campos); return { id: viejo.id }; }
  const id = siguienteId([...E.productos, ...borrados(E, 'productos')], 'p');
  E.productos.push({ id, costo: 0, precio: 0, minimo: 0, ultimaSalida: '', vence: '', lote: '', ...cambios, stock: {}, campos });
  return { id };
}

// «constructor» o «__proto__» ya significan otra cosa dentro de las existencias y las dañarían
const reservado = n => n in {} || n === 'prototype';

export function agregarBodega(E, nombre) {
  const n = limpio(nombre).slice(0, 40);
  if (!n) return 'Escribe el nombre.';
  if (reservado(n)) return 'Ese nombre no se puede usar. Ponle otro.';
  if (E.bodegas.some(b => sinTildes(b) === sinTildes(n))) return 'Ya hay una bodega con ese nombre.';
  if (E.archivadas?.some(b => sinTildes(b) === sinTildes(n))) return 'Hay una bodega archivada con ese nombre. Reactívala en Bodegas.';
  E.bodegas.push(n);
  return null;
}

// ---------- borrar y cambiar nombres ----------
export function borrarProducto(E, id, quien = '', cuando = {}) {
  const p = E.productos.find(p => p.id === id), lleva = x => x.lineas.some(l => l.productoId === id);
  if (!p) return 'Ese producto ya no está.';
  const o = E.pedidos.find(o => pedidoVivo(o) && lleva(o));
  if (o) return `Está en el pedido ${o.numero}, que sigue abierto. Recíbelo o cancélalo primero.`;
  if (E.apartados.some(a => a.productoId === id)) return 'Tiene mercancía apartada. Entrégala o libérala primero.';
  if (E.traslados.some(t => !t.recibido && t.productoId === id)) return 'Va en un traslado que no se ha recibido.';
  const a = (E.entregas ?? []).find(a => a.estado === 'pendiente' && lleva(a));
  if (a) return `Viene en la entrega ${a.numero}, que falta recibir.`;
  const q = (E.cotizaciones ?? []).find(q => q.estado === 'abierta' && lleva(q));
  if (q) return `Está en la cotización ${q.numero}, que sigue abierta. Ciérrala primero.`;
  const habia = total(p);
  E.borrados ??= {};
  (E.borrados.productos ??= []).push({ id, nombre: p.nombre, codigo: p.codigo, unidad: p.unidad, campos: p.campos, stock: {} });
  E.productos = E.productos.filter(x => x !== p);
  E.diferencias = E.diferencias.filter(d => d.productoId !== id);
  registrar(E, { tipo: 'ajuste', productoId: id, frase: `borró ${p.nombre}${habia ? ` (había ${Object.entries(p.stock).filter(([, n]) => n).map(([b, n]) => `${n} en ${b}`).join(', ')})` : ''}` }, quien, cuando);
  return null;
}

export function borrarProveedor(E, id, quien = '', cuando = {}) {
  const v = E.proveedores.find(v => v.id === id);
  if (!v) return 'Ese proveedor ya no está.';
  const o = E.pedidos.find(o => o.proveedorId === id && pedidoVivo(o));
  if (o) return `Tiene abierto el pedido ${o.numero}. Recíbelo o cancélalo primero.`;
  E.borrados ??= {};
  (E.borrados.proveedores ??= []).push(v);
  E.proveedores = E.proveedores.filter(x => x !== v);
  for (const p of E.productos) if (p.proveedorId === id) p.proveedorId = null;
  registrar(E, { tipo: 'ajuste', frase: `borró el proveedor ${v.nombre}` }, quien, cuando);
  return null;
}

/** El nombre de la bodega es su identidad: se cambia en todo lo que la menciona. */
export function renombrarBodega(E, vieja, nueva, quien = '', cuando = {}) {
  const n = limpio(nueva).slice(0, 40);
  if (!E.bodegas.includes(vieja)) return 'Esa bodega ya no está.';
  if (!n) return 'Escribe el nombre.';
  if (n === vieja) return null;
  if (reservado(n)) return 'Ese nombre no se puede usar. Ponle otro.';
  if (E.bodegas.some(b => b !== vieja && sinTildes(b) === sinTildes(n))) return 'Ya hay una bodega con ese nombre.';
  if (E.archivadas?.some(b => sinTildes(b) === sinTildes(n))) return 'Hay una bodega archivada con ese nombre.';
  const clave = o => { if (o && Object.hasOwn(o, vieja)) { o[n] = o[vieja]; delete o[vieja]; } };
  const cambiarEn = x => {
    if (!x || typeof x !== 'object') return;
    if (x.bodega === vieja) x.bodega = n;
    if (Array.isArray(x.bodegas)) x.bodegas = x.bodegas.map(b => b === vieja ? n : b);
    clave(x.stock); clave(x.lugar);
    Object.values(x).forEach(cambiarEn);
  };
  cambiarEn(E);
  for (const t of E.traslados) { if (t.de === vieja) t.de = n; if (t.a === vieja) t.a = n; }
  for (const a of E.entregas ?? []) if (a.de === vieja) a.de = n;
  for (const d of E.documentos ?? []) if (d.destino === vieja) d.destino = n;
  clave(E.areas); clave(E.fichas);
  clave(E.metas?.dia); clave(E.metas?.mes);
  registrar(E, { tipo: 'config', bodega: n, frase: `cambió el nombre de ${vieja} a ${n}` }, quien, cuando);
  return null;
}

export function borrarBodega(E, b, quien = '', cuando = {}) {
  if (!E.bodegas.includes(b)) return 'Esa bodega ya no está.';
  if (E.bodegas.length < 2) return 'Es tu única bodega: cámbiale el nombre.';
  if (E.productos.some(p => p.stock[b])) return `${b} todavía tiene mercancía. Trasládala primero.`;
  if (E.ventas.some(v => v.bodega === b)) return `${b} ya tiene ventas anotadas: cámbiale el nombre en vez de borrarla.`;
  if (E.pedidos.some(o => o.bodega === b && pedidoVivo(o)) || E.traslados.some(t => !t.recibido && (t.de === b || t.a === b)) || E.apartados.some(a => a.bodega === b)
    || (E.entregas ?? []).some(a => a.bodega === b && a.estado === 'pendiente') || (E.cotizaciones ?? []).some(q => q.bodega === b && q.estado === 'abierta'))
    return `${b} tiene algo pendiente: un pedido, traslado, apartado o cotización.`;
  if ((E.tablets ?? []).some(t => t.activa && t.bodega === b)) return `Hay una tablet conectada a ${b}. Desconéctala en Equipo primero.`;
  const suyo = [...E.personas, ...E.invitaciones, ...(E.empleados ?? []).filter(e => e.activo !== false)].find(x => x.bodegas?.includes(b));
  if (suyo) return `${suyo.nombre || suyo.correo} trabaja en ${b}. Cámbiale la bodega en Equipo primero.`;
  E.bodegas = E.bodegas.filter(x => x !== b);
  for (const p of E.productos) { delete p.stock[b]; delete p.lugar?.[b]; }
  E.diferencias = E.diferencias.filter(d => d.bodega !== b);
  for (const e of E.empleados ?? []) if (e.bodegas) e.bodegas = e.bodegas.filter(x => x !== b);
  delete E.areas?.[b]; delete E.fichas?.[b];
  delete E.metas?.dia?.[b]; delete E.metas?.mes?.[b];
  registrar(E, { tipo: 'config', frase: `borró la bodega ${b}` }, quien, cuando);
  return null;
}

// ---------- ficha y archivo de bodegas ----------
export function guardarFicha(E, b, { codigo, direccion, contacto, telefono }) {
  if (!E.bodegas.includes(b)) return 'Esa bodega ya no está.';
  const c = limpio(codigo).slice(0, 12).toUpperCase();
  if (c && Object.entries(E.fichas ?? {}).some(([otra, f]) => otra !== b && f.codigo === c)) return 'Ese código ya lo tiene otra bodega.';
  E.fichas ??= {};
  E.fichas[b] = { codigo: c, direccion: limpio(direccion).slice(0, 160), contacto: limpio(contacto).slice(0, 60), telefono: limpio(telefono).slice(0, 30) };
  return null;
}

/** Lo que hay que resolver antes de archivar una bodega. `donde` es la página donde se resuelve. */
export function pendientesBodega(E, b) {
  const lista = [], si = (n, texto, donde) => { if (n) lista.push({ texto, donde }); };
  const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  if (E.bodegas.length < 2) lista.push({ texto: 'Es tu única bodega activa: crea otra primero.', donde: 'bodegas' });
  const con = E.productos.filter(p => p.stock[b]).length;
  si(con, `Todavía tiene mercancía de ${cuantos(con, 'producto', 'productos')}: trasládala o sácala.`, 'productos');
  const abiertos = E.pedidos.filter(o => o.bodega === b && pedidoVivo(o)).length;
  si(abiertos, `${cuantos(abiertos, 'pedido abierto', 'pedidos abiertos')} a proveedores.`, 'pedidos');
  const viajan = E.traslados.filter(t => !t.recibido && (t.de === b || t.a === b)).length;
  si(viajan, `${cuantos(viajan, 'traslado sin recibir', 'traslados sin recibir')}.`, 'entregas');
  const vienen = (E.entregas ?? []).filter(a => a.bodega === b && a.estado === 'pendiente').length;
  si(vienen, `${cuantos(vienen, 'entrega por recibir', 'entregas por recibir')}.`, 'entregas');
  const apartados = E.apartados.filter(a => a.bodega === b).length;
  si(apartados, `${cuantos(apartados, 'apartado para un cliente', 'apartados para clientes')}.`, 'clientes');
  const cotizaciones = (E.cotizaciones ?? []).filter(q => q.bodega === b && q.estado === 'abierta').length;
  si(cotizaciones, `${cuantos(cotizaciones, 'cotización abierta', 'cotizaciones abiertas')}.`, 'clientes');
  const sinCuadrar = E.diferencias.filter(d => d.bodega === b).length;
  si(sinCuadrar, `${cuantos(sinCuadrar, 'conteo sin cuadrar', 'conteos sin cuadrar')}.`, 'resumen');
  const tablets = (E.tablets ?? []).filter(t => t.activa && t.bodega === b).length;
  si(tablets, `${cuantos(tablets, 'tablet conectada', 'tablets conectadas')}: desconéctala.`, 'bodegas');
  for (const x of [...E.personas, ...E.invitaciones]) if (x.bodegas?.includes(b)) si(1, `${x.nombre || x.correo} tiene acceso desde el panel: cámbiale las bodegas.`, 'equipo');
  for (const e of E.empleados ?? []) if (e.activo !== false && e.bodegas?.includes(b)) si(1, `${e.nombre} trabaja aquí con PIN: pásalo a otra o desactívalo.`, 'equipo');
  return lista;
}

/** No se borra: sale de las listas de trabajo y todo lo que pasó en ella se queda como está. */
export function archivarBodega(E, b) {
  if (!E.bodegas.includes(b)) return 'Esa bodega ya no está.';
  const falta = pendientesBodega(E, b);
  if (falta.length) return falta[0].texto;
  E.bodegas = E.bodegas.filter(x => x !== b);
  (E.archivadas ??= []).push(b);
  for (const e of E.empleados ?? []) if (e.bodegas) e.bodegas = e.bodegas.filter(x => x !== b);
  return null;
}

export function reactivarBodega(E, b) {
  if (!E.archivadas?.includes(b)) return 'Esa bodega no está archivada.';
  E.archivadas = E.archivadas.filter(x => x !== b);
  E.bodegas.push(b);
  return null;
}

// ---------- resumen ----------
/** Cómo se mueve un producto según cuánto lleva sin salir. */
export function rotacion(p, hoy) {
  if (!p.ultimaSalida) return 'sin';
  const quieto = dias(p.ultimaSalida, hoy);
  return quieto >= 90 ? 'parado' : quieto >= 45 ? 'lento' : 'bien';
}

export function reparto(productos, hoy) {
  const r = { total: 0, bien: 0, lento: 0, parado: 0, sin: 0 };
  for (const p of productos) {
    const valor = total(p) * p.costo;
    r[rotacion(p, hoy)] += valor;
    r.total += valor;
  }
  for (const k in r) r[k] = redondo(r[k]);
  return r;
}

export const porVencer = (p, hoy) => p.vence ? dias(hoy, p.vence) <= 30 : false;
/** Con E cuenta lo disponible (sin lo apartado). */
export const estaBajo = (p, bodega, E) => p.minimo > 0 && bodega in p.stock && (E ? disponible(E, p, bodega) : p.stock[bodega]) < p.minimo;
/** Ordena por 'nombre', 'total', 'precio' o 'b:<bodega>'. Lo que no tiene dato queda al final. */
export function ordenarProductos(lista, columna, sentido = 1) {
  if (!columna) return lista;
  const valor = columna === 'nombre' ? p => p.nombre : columna === 'total' ? total : columna === 'precio' ? p => p.precio || undefined : p => p.stock[columna.slice(2)];
  return [...lista].sort((a, b) => {
    const x = valor(a), y = valor(b);
    if (x === undefined || y === undefined) return (x === undefined) - (y === undefined);
    return (columna === 'nombre' ? x.localeCompare(y, 'es') : x - y) * sentido;
  });
}
/** Un pedido vivo es el que todavía no llegó ni se canceló. */
export const pedidoVivo = o => !['recibido', 'cancelado', 'cerrado'].includes(o.estado);
export const pedidoAbierto = (E, productoId, bodega) =>
  E.pedidos.find(o => pedidoVivo(o) && o.bodega === bodega && o.lineas.some(l => l.productoId === productoId));

export const valorBodega = (E, b) => redondo(E.productos.reduce((s, p) => s + (p.stock[b] || 0) * p.costo, 0));

export function porAtender(E, hoy, bodega = null) {
  const lista = [];
  for (const o of E.pedidos) if (o.propuesta) lista.push({ tipo: 'precio', cifra: 1, titulo: 'Proveedor cambió un precio', detalle: `${nombrePedido(o)} · ${o.bodega}`, accion: 'Revisar', bodega: o.bodega, pedidoId: o.id });
  for (const p of E.productos) {
    for (const b of Object.keys(p.stock)) {
      if (!estaBajo(p, b, E)) continue;
      const o = pedidoAbierto(E, p.id, b);
      const estado = !o ? '' : o.estado === 'borrador' ? 'pedido sin enviar' : o.estado === 'aprobar' ? 'pedido por aprobar' : o.llega ? `llega ${o.llega}` : 'pedido, sin respuesta';
      lista.push({ tipo: 'bajo', cifra: disponible(E, p, b), titulo: `${p.nombre} por agotarse`, detalle: `${b} · tu mínimo es ${p.minimo}${estado ? ' · ' + estado : ''}`, accion: o ? 'Ver pedido' : 'Pedir', bodega: b, productoId: p.id, pedidoId: o?.id });
    }
    const pronto = lotesDe(p, bodega ?? '').filter(l => l.vence && dias(hoy, l.vence) <= 30);
    if (pronto.length) {                              // una sola fila por producto; si hay vencidos, mandan ellos
      const malos = pronto.filter(l => vencido(l, hoy)), foco = malos.length ? malos : pronto, resto = malos.length ? pronto.slice(malos.length) : [];
      const suma = lotes => fino(lotes.reduce((s, l) => s + l.cantidad, 0)), porBodega = new Map();
      for (const l of foco) porBodega.set(l.bodega, fino((porBodega.get(l.bodega) ?? 0) + l.cantidad));
      const donde = bodega ?? [...porBodega].map(([b, n]) => `${b} ${n}`).join(' · '), cuantas = suma(foco);
      const vence = l => { const d = dias(hoy, l.vence); return d === 0 ? 'vence hoy' : d === 1 ? 'vence mañana' : `vence en ${d} días`; };
      lista.push({ tipo: 'vence', cifra: cuantas, vencidos: malos.length > 0, titulo: `${p.nombre}: ${malos.length ? `${cuantas} ${plural(cuantas, 'vencido')}` : vence(foco[0])}`,
        detalle: `${donde}${foco[0].lote ? ' · lote ' + foco[0].lote : ''} · ${malos.length ? 'sácalo ya' : 'sácalo primero'}${resto.length ? ` · otros ${suma(resto)}: ${vence(resto[0])}` : ''}`, accion: 'Ver', bodega: bodega ?? '', productoId: p.id });
    }
    for (const b of Object.keys(p.stock)) {           // lo apartado que ya no se puede entregar
      const ap = apartado(E, p.id, b), sanas = Math.max(0, fino(p.stock[b] - vencidas(p, b, hoy)));
      if (ap > sanas && (!bodega || b === bodega)) lista.push({ tipo: 'apartado', cifra: fino(ap - sanas), titulo: `${p.nombre}: apartado sin mercancía`, detalle: `${b} · hay ${ap} apartados y ${sanas ? `solo ${sanas} para entregar` : 'nada para entregar'}`, accion: 'Ver apartado', bodega: b, productoId: p.id });
    }
  }
  for (const t of E.traslados.filter(t => !t.recibido)) {
    const p = buscar(E, t.productoId);
    lista.push({ tipo: 'traslado', cifra: falta(t), titulo: `Traslado sin recibir: ${p.nombre}`, detalle: `${t.de} → ${t.a}`, accion: 'Confirmar', bodega: t.a, trasladoId: t.id });
  }
  for (const a of E.entregas ?? []) if (a.estado === 'pendiente' && (!bodega || a.bodega === bodega))
    lista.push({ tipo: 'entrega', cifra: a.lineas.length, titulo: `Por recibir: ${a.numero} de ${a.de}`, detalle: `${a.bodega} · avisó ${a.quien}`, accion: 'Ver entrega', bodega: a.bodega });
  for (const i of E.incidentes ?? []) if (!cerrado(i) && (!bodega || i.bodega === bodega)) {
    const p = buscar(E, i.productoId);
    lista.push({ tipo: 'incidente', cifra: i.cantidad ?? 1, titulo: `${i.urgente ? 'Urgente · ' : ''}${i.tipo}${p ? ': ' + p.nombre : ''}`, detalle: `${i.bodega} · reportó ${i.quien} · ${i.numero}`, accion: 'Ver incidente', bodega: i.bodega, incidenteId: i.id });
  }
  for (const d of E.diferencias) {
    const p = buscar(E, d.productoId);
    if (d.corregido) { lista.push({ tipo: 'corregido', cifra: fino(Math.abs(d.contado - d.sistema)), titulo: `Se corrigió al contar: ${p.nombre}`, detalle: `${d.bodega} · decía ${d.sistema}, contaron ${d.contado}${d.quien ? ' · ' + d.quien : ''}`, accion: 'Visto', bodega: d.bodega, productoId: p.id }); continue; }
    lista.push({ tipo: 'diferencia', cifra: fino(Math.abs(d.contado - d.sistema)), titulo: `No cuadra: ${p.nombre}`, detalle: `${d.bodega} · contaron ${d.contado} y el sistema decía ${d.sistema}`, accion: 'Ajustar', bodega: d.bodega, productoId: p.id });
  }
  for (const a of E.avisos ?? []) if (!a.visto) {
    const p = a.productoId ? buscar(E, a.productoId) : null;
    lista.push({ tipo: 'aviso', cifra: 1, titulo: `Aviso de ${a.quien}${p ? ': ' + p.nombre : ''}`, detalle: `${a.bodega} · ${a.texto}`, accion: 'Ver aviso', bodega: a.bodega, productoId: p?.id, avisoId: a.id });
  }
  return bodega ? lista.filter(x => x.bodega === bodega) : lista;
}

// ---------- avisos al encargado: quien no pide al proveedor le escribe a quien sí ----------
export function avisarEncargado(E, { bodega, productoId = null, texto }, quien = '', cuando = {}) {
  if (!E.bodegas.includes(bodega)) return { error: 'Elige la bodega.' };
  const t = limpio(texto).slice(0, 300);
  if (!t) return { error: 'Escribe el mensaje.' };
  const p = productoId ? buscar(E, productoId) : null;
  E.avisos ??= [];
  const aviso = { id: 'av' + (1 + Math.max(0, ...E.avisos.map(a => Number(a.id.slice(2))))), bodega, productoId: p?.id ?? null, texto: t, quien, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', visto: '' };
  E.avisos = [...E.avisos.slice(-99), aviso];
  registrar(E, { tipo: 'aviso', productoId: aviso.productoId, bodega, frase: `avisó al encargado: ${t}` }, quien, cuando);
  return { aviso };
}

export function atenderAviso(E, id, quien = '') {
  const a = (E.avisos ?? []).find(a => a.id === id);
  if (!a) return 'Ese aviso ya no está.';
  a.visto ||= quien;
  return null;
}

// ---------- equipo y rangos ----------
/** A lo ya guardado, una sola vez: el bodeguero deja de armar pedidos (avisa al encargado) y quien cuenta corrige. */
export function completarRangos(E) {
  E.avisos ??= [];
  if (E.rangosV >= 2 || !E.rangos) return E;
  for (const r of E.rangos) {
    if (r.permisos.includes('mover') && !r.permisos.includes('corrige')) r.permisos.push('corrige');
    if (sinTildes(r.nombre) === 'bodeguero') r.permisos = r.permisos.filter(p => p !== 'pedir');
  }
  E.rangosV = 2;
  return E;
}
export const PERMISOS = [
  ['plata', 'Ver costos, ganancias y el Tablero'],
  ['vender', 'Registrar ventas'],
  ['mover', 'Entradas, salidas, traslados, apartados y conteos'],
  ['ajustar', 'Ajustar lo que no cuadra'],
  ['corrige', 'Su conteo corrige la cantidad'],
  ['productos', 'Crear y editar productos y bodegas'],
  ['pedir', 'Armar pedidos'],
  ['enviar', 'Enviar pedidos y responder a proveedores'],
  ['metas', 'Configurar las metas de venta'],
  ['importar', 'Importar inventario y ventas'],
  ['equipo', 'Invitar personas y cambiar su rango'],
];
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PUBLICOS = ['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com', 'icloud.com', 'live.com'];

export const rangoDe = (E, persona) => E.rangos.find(r => r.id === persona.rango);
export function puede(E, persona, permiso) {
  const r = rangoDe(E, persona);
  if (!r || (permiso === 'importar' && persona.bodegas)) return false;   // importar toca todas las bodegas
  return r.dueno === true || r.permisos.includes(permiso);
}
export const bodegasDe = (E, persona) => persona.bodegas ? E.bodegas.filter(b => persona.bodegas.includes(b)) : [...E.bodegas];
/** Hasta cuánto puede enviar sin que otro lo apruebe. */
export const topeDe = r => r.dueno ? Infinity : !r.permisos.includes('enviar') ? 0 : r.tope ?? Infinity;
export const puedeEnviar = (E, persona, monto) => puede(E, persona, 'enviar') && monto <= topeDe(rangoDe(E, persona));

/** Nadie da un rango con más de lo que tiene. */
export function puedeAsignar(E, quien, rango) {
  if (!rango || !puede(E, quien, 'equipo')) return false;
  const mio = rangoDe(E, quien);
  return mio.dueno === true || (!rango.dueno && rango.permisos.every(p => mio.permisos.includes(p)) && topeDe(rango) <= topeDe(mio));
}
const dentro = (quien, bodegas) => !quien.bodegas || (Array.isArray(bodegas) && bodegas.every(b => quien.bodegas.includes(b)));
export const puedeEditar = (E, quien, persona) =>
  quien.correo !== persona.correo && puedeAsignar(E, quien, rangoDe(E, persona)) && dentro(quien, persona.bodegas);

function revisarAcceso(E, quien, rangoId, bodegas) {
  const r = E.rangos.find(r => r.id === rangoId);
  if (!puedeAsignar(E, quien, r)) return 'No puedes dar ese rango.';
  if (r.dueno) return null;
  if (bodegas !== null && !bodegas?.length) return 'Elige al menos una bodega.';
  if (!dentro(quien, bodegas)) return 'Solo puedes dar acceso a tus bodegas.';
  return null;
}
const accesoDe = (E, rangoId, bodegas) => ({ rango: rangoId, bodegas: E.rangos.find(r => r.id === rangoId).dueno ? null : bodegas });
const normal = correo => limpio(correo).toLowerCase();

export function invitar(E, quien, correo, rangoId, bodegas, nombre = '') {
  const c = normal(correo);
  if (!CORREO.test(c)) return 'Escribe un correo válido.';
  if (E.personas.some(p => p.correo === c)) return 'Esa persona ya está en el equipo.';
  const error = revisarAcceso(E, quien, rangoId, bodegas);
  if (error) return error;
  E.invitaciones = E.invitaciones.filter(i => i.correo !== c);
  E.solicitudes = E.solicitudes.filter(s => s.correo !== c);
  E.invitaciones.push({ correo: c, ...(limpio(nombre) ? { nombre: limpio(nombre).slice(0, 80) } : {}), ...accesoDe(E, rangoId, bodegas) });
  return null;
}

/** Con qué nombre quedan anotadas las cosas: el primero, o el completo si hay dos que se llaman igual. */
export function firma(E, persona) {
  const n = persona.nombre.split(' ')[0];
  return E.personas.some(p => p.correo !== persona.correo && p.nombre.split(' ')[0] === n) ? persona.nombre : n;
}

export function aceptarInvitacion(E, correo, nombre) {
  const i = E.invitaciones.findIndex(i => i.correo === normal(correo));
  if (i < 0) return 'Esa invitación ya no está.';
  const inv = E.invitaciones[i], suyo = limpio(nombre) || inv.nombre || titulo(inv.correo.split('@')[0].replace(/[._-]+/g, ' '));
  if (E.personas.some(p => sinTildes(p.nombre) === sinTildes(suyo))) return 'Ya hay alguien con ese nombre en el equipo. Agrega tu apellido.';
  E.invitaciones.splice(i, 1);
  E.personas.push({ nombre: suyo, correo: inv.correo, rango: inv.rango, bodegas: inv.bodegas });
  return null;
}

/** Solo el correo del dominio de la empresa permite pedir entrar; Gmail, Hotmail y parecidos no. */
export function puedePedirEntrar(E, correo) {
  const d = normal(correo).split('@')[1];
  return !!E.dominio && d === E.dominio && !PUBLICOS.includes(d);
}
export function pedirEntrar(E, nombre, correo) {
  const c = normal(correo);
  if (!CORREO.test(c)) return 'Escribe un correo válido.';
  if (!puedePedirEntrar(E, c)) return E.dominio ? `Solo con un correo @${E.dominio}. A los demás hay que invitarlos.` : 'La empresa no tiene dominio: solo se entra con invitación.';
  if (E.personas.some(p => p.correo === c)) return 'Esa persona ya está en el equipo.';
  if (!E.solicitudes.some(s => s.correo === c)) E.solicitudes.push({ nombre: limpio(nombre) || c, correo: c });
  return null;
}
export function aprobarSolicitud(E, quien, correo, rangoId, bodegas) {
  const s = E.solicitudes.find(s => s.correo === correo);
  if (!s) return 'Esa solicitud ya no está.';
  const error = revisarAcceso(E, quien, rangoId, bodegas);
  if (error) return error;
  E.solicitudes.splice(E.solicitudes.indexOf(s), 1);
  E.personas.push({ nombre: s.nombre, correo: s.correo, ...accesoDe(E, rangoId, bodegas) });
  return null;
}

export function editarPersona(E, quien, correo, rangoId, bodegas) {
  const p = E.personas.find(p => p.correo === correo);
  if (!p || !puedeEditar(E, quien, p)) return 'No puedes cambiar a esa persona.';
  const error = revisarAcceso(E, quien, rangoId, bodegas);
  if (error) return error;
  Object.assign(p, accesoDe(E, rangoId, bodegas));
  return null;
}
export function quitarPersona(E, quien, correo) {
  const p = E.personas.find(p => p.correo === correo);
  if (!p || !puedeEditar(E, quien, p)) return 'No puedes quitar a esa persona.';
  E.personas.splice(E.personas.indexOf(p), 1);
  return null;
}

// Los rangos (qué puede cada uno) solo los cambia el dueño.
const esDueno = (E, quien) => rangoDe(E, quien)?.dueno === true;
export function crearRango(E, quien, nombre) {
  const n = limpio(nombre).slice(0, 30);
  if (!esDueno(E, quien)) return 'Solo el dueño cambia los rangos.';
  if (!n) return 'Escribe el nombre.';
  if (E.rangos.some(r => sinTildes(r.nombre) === sinTildes(n))) return 'Ya hay un rango con ese nombre.';
  E.rangos.push({ id: siguienteId(E.rangos, 'r'), nombre: n, permisos: [], tope: null });
  return null;
}
export function cambiarPermiso(E, quien, rangoId, permiso, activo) {
  const r = E.rangos.find(r => r.id === rangoId);
  if (!esDueno(E, quien) || !r || r.dueno) return 'Ese rango no se puede cambiar.';
  r.permisos = r.permisos.filter(p => p !== permiso);
  if (activo) r.permisos.push(permiso);
  return null;
}
export function cambiarTope(E, quien, rangoId, valor) {
  const r = E.rangos.find(r => r.id === rangoId), n = limpio(valor) === '' ? null : numero(valor);
  if (!esDueno(E, quien) || !r || r.dueno) return 'Ese rango no se puede cambiar.';
  if (limpio(valor) !== '' && n === null) return 'El tope no es un número.';
  r.tope = n;
  return null;
}
export function borrarRango(E, quien, rangoId) {
  const r = E.rangos.find(r => r.id === rangoId);
  if (!esDueno(E, quien) || !r || r.dueno) return 'Ese rango no se puede borrar.';
  if ([...E.personas, ...E.invitaciones].some(x => x.rango === rangoId)) return 'Primero cambia de rango a quienes lo tienen.';
  E.rangos.splice(E.rangos.indexOf(r), 1);
  return null;
}
export function cambiarDominio(E, quien, dominio) {
  const d = normal(dominio).replace(/^@/, '');
  if (!esDueno(E, quien)) return 'Solo el dueño cambia el dominio.';
  if (d && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) return 'Escribe solo el dominio, como tuempresa.com';
  if (PUBLICOS.includes(d)) return 'Ese dominio es de correo personal: cualquiera podría pedir entrar.';
  E.dominio = d;
  return null;
}

/** Lo que ve una persona: solo sus bodegas. Es una copia para mostrar; los cambios se hacen en E. */
export function vistaDe(E, persona) {
  if (!persona.bodegas) return E;
  const mias = new Set(bodegasDe(E, persona));
  const solo = stock => Object.fromEntries(Object.entries(stock).filter(([b]) => mias.has(b)));
  return { ...E, bodegas: [...mias], productos: E.productos.map(p => ({ ...p, stock: solo(p.stock) })),
    traslados: E.traslados.filter(t => mias.has(t.a)), diferencias: E.diferencias.filter(d => mias.has(d.bodega)),
    pedidos: E.pedidos.filter(o => mias.has(o.bodega)), apartados: E.apartados.filter(a => mias.has(a.bodega)), ventas: E.ventas.filter(v => mias.has(v.bodega)),
    movimientos: E.movimientos.filter(m => mias.has(m.bodega)), incidentes: (E.incidentes ?? []).filter(i => mias.has(i.bodega)), entregas: (E.entregas ?? []).filter(a => mias.has(a.bodega)),
    cotizaciones: (E.cotizaciones ?? []).filter(q => mias.has(q.bodega)), avisos: (E.avisos ?? []).filter(a => mias.has(a.bodega)),
    cuentas: (E.cuentas ?? []).filter(c => !c.bodega || mias.has(c.bodega)), ...(E.bajas && { bajas: E.bajas.filter(b => mias.has(b.bodega)) }),
    documentos: (E.documentos ?? []).filter(d => mias.has(d.bodega) || mias.has(d.destino)), tablets: (E.tablets ?? []).filter(t => mias.has(t.bodega)),
    empleados: (E.empleados ?? []).filter(e => !e.bodegas || e.bodegas.some(b => mias.has(b))) };
}

/** «Por atender» de una persona: sus bodegas, con `puede` en lo que le toca hacer, y lo que espera su aprobación. */
export function tareas(E, persona, hoy, bodega = null) {
  const v = vistaDe(E, persona), tiene = p => puede(E, persona, p);
  const sePuede = { Pedir: tiene('pedir'), 'Ver pedido': tiene('pedir') || tiene('enviar'), Revisar: tiene('enviar'), Confirmar: tiene('mover'), Ajustar: tiene('ajustar'), 'Ver incidente': true, 'Ver entrega': true, Ver: true, 'Ver apartado': true,
    Visto: tiene('ajustar'), Contar: tiene('mover'), 'Ver aviso': ['pedir', 'enviar', 'ajustar', 'equipo'].some(tiene), Avisar: true };
  const aprobar = v.pedidos.filter(o => o.estado === 'aprobar' && puedeEnviar(E, persona, totalPedido(o)) && (!bodega || o.bodega === bodega))
    .map(o => ({ tipo: 'aprobar', cifra: o.lineas.length, titulo: `${nombrePedido(o)} espera tu aprobación`, detalle: o.bodega, accion: 'Revisar', bodega: o.bodega, pedidoId: o.id }));
  // los avisos y lo corregido son de quien los atiende; a quien no pide, «Pedir» se le vuelve «Avisar»
  const resto = porAtender(v, hoy, bodega).filter(x => (x.tipo !== 'precio' || tiene('enviar')) && (x.tipo !== 'aviso' || sePuede['Ver aviso']) && (x.tipo !== 'corregido' || sePuede.Visto))
    .map(x => x.accion === 'Pedir' && !tiene('pedir') && !tiene('enviar') ? { ...x, accion: 'Avisar' }
      : x.accion === 'Ajustar' && !tiene('ajustar') && tiene('mover') ? { ...x, accion: 'Contar' } : x);   // no ajusta, pero sí puede volver a contar
  // quien hace algo ve solo lo que puede atender; quien solo mira, lo ve todo
  const actua = ['mover', 'vender', 'pedir', 'enviar', 'ajustar'].some(tiene);
  return [...aprobar, ...resto].sort((a, b) => PRIORIDAD[a.tipo] - PRIORIDAD[b.tipo]).map(x => ({ ...x, puede: sePuede[x.accion] })).filter(x => x.puede || !actua);
}
/** Lo que se atiende primero: lo que no cuadra y lo que vence; los traslados antes que reponer. */
const PRIORIDAD = { diferencia: 0, aviso: 0.5, corregido: 0.7, incidente: 1, apartado: 1, entrega: 4, vence: 1, precio: 2, aprobar: 0.8, traslado: 4, bajo: 5 };

/** Lo vendido hoy y en 7 días, contra ayer y los 7 anteriores a la misma hora, para que la comparación sea pareja. */
export function pulso(E, hoy, hora) {
  const corte = minutos(hora);
  const suma = (desde, hasta) => redondo(E.ventas.filter(v => !v.anulada && v.fecha >= desde && (v.fecha < hasta || (v.fecha === hasta && minutos(v.hora) <= corte))).reduce((s, v) => s + v.cantidad * v.precio, 0));
  const ayer = masDias(hoy, -1);
  return { hoy: suma(hoy, hoy), ayer: suma(ayer, ayer), semana: suma(masDias(hoy, -6), hoy), antes: suma(masDias(hoy, -13), masDias(hoy, -7)) };
}

// ---------- para cuánto alcanza ----------
/**
 * Con lo que ha salido en los últimos 60 días (ventas y salidas), para cuántos días queda lo que hay.
 * Devuelve una función (producto, bodegas) → { dias } · { quieto: true } si no se mueve · null si aún no hay con qué calcular.
 */
export function medidorDeAlcance(E, hoy) {
  const desde = masDias(hoy, -59), mapa = new Map();
  const anota = (id, bodega, n, fecha) => {
    if (!id || !fecha || fecha > hoy) return;
    const r = mapa.get(id) ?? mapa.set(id, { primero: hoy, salio: {}, veces: {} }).get(id);
    if (fecha < r.primero) r.primero = fecha;
    if (n > 0 && fecha >= desde) { r.salio[bodega] = (r.salio[bodega] ?? 0) + n; r.veces[bodega] = (r.veces[bodega] ?? 0) + 1; }
  };
  for (const v of E.ventas) if (!v.anulada) anota(v.productoId, v.bodega, v.cantidad, v.fecha);
  for (const m of E.movimientos) anota(m.productoId, m.bodega, m.tipo === 'salida' ? -m.delta : 0, m.fecha);
  return (p, bodegas) => {
    const hay = bodegas.reduce((s, b) => s + vendible(E, p, b, hoy), 0), r = mapa.get(p.id);
    const salio = bodegas.reduce((s, b) => s + (r?.salio[b] ?? 0), 0), veces = bodegas.reduce((s, b) => s + (r?.veces[b] ?? 0), 0);
    const historia = r ? Math.min(60, dias(r.primero, hoy) + 1) : 0;
    if (salio && veces >= 3 && historia >= 14) return hay > 0 ? { dias: Math.floor(hay * historia / salio) } : { dias: 0, nada: true };
    if (!salio && (historia >= 45 || ['lento', 'parado'].includes(rotacion(p, hoy)))) return { quieto: true };
    return null;
  };
}
/** 'r' si se acaba antes de que llegue un pedido hecho hoy; 'a' si queda poco margen. */
export function apuro(E, p, a) {
  if (a?.dias === undefined) return '';
  const tarda = E.proveedores.find(v => v.id === p.proveedorId)?.dias || 7;
  return a.dias <= tarda ? 'r' : a.dias <= tarda + 10 ? 'a' : '';
}
export const textoAlcance = a => !a ? '' : a.quieto ? 'No se mueve' : a.dias < 1 ? (a.nada ? 'Se acabó' : 'Menos de 1 día') : a.dias < 60 ? `${a.dias} ${a.dias === 1 ? 'día' : 'días'}`
  : a.dias < 365 ? `${Math.round(a.dias / 30)} meses` : 'Más de 1 año';

export function ponerFotoProducto(E, id, foto) {
  const p = buscar(E, id);
  if (!p) return 'Ese producto ya no existe.';
  p.foto = foto;
  return null;
}

// ---------- pedidos ----------
export const sugerido = (p, bodega) => {
  const falta = Math.max(p.minimo * 4 - (p.stock[bodega] || 0), p.minimo, 1);
  return Math.ceil(falta / 10) * 10;
};
export const totalPedido = o => redondo(o.lineas.reduce((s, l) => s + l.cantidad * l.costo, 0));
/** Lo que todavía no ha llegado de un pedido, en dinero. */
export const porLlegarDe = o => redondo(o.lineas.reduce((s, l) => s + Math.max(0, falta(l)) * l.costo, 0));

// ---------- el código del QR ----------
const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';     // sin 0, O, 1, I ni L: se pueden dictar
const nuevoCodigo = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => LETRAS[b % LETRAS.length]).join('');
/** A cada producto sin código se le pone uno. Es al azar: no cambia y no se vuelve a usar aunque se borre el producto. */
export function asignarQr(E) {
  for (const p of E.productos) p.qr ||= nuevoCodigo();
}
/** El código dentro de lo que leyó un escáner o la cámara: la dirección completa o solo el código. */
export function codigoLeido(E, texto) {
  const t = String(texto ?? '').trim(), c = (/#p\/([A-Za-z0-9]+)/.exec(t)?.[1] ?? t).toUpperCase();
  return E.productos.some(p => p.qr === c) ? c : null;
}

export const nombrePedido = o => `${o.tipo === 'consulta' ? 'Consulta' : 'Pedido'} ${o.numero}`;
export const siguienteNumero = E => String(1 + Math.max(0, ...E.pedidos.map(o => Number(o.numero)))).padStart(4, '0');

/** Lo que se arma en «Nuevo pedido / Consultar». Devuelve `{ pedido }` en borrador o `{ error }`. */
export function nuevoEnvio(E, { proveedorId, bodega, tipo, cantidades = {}, pregunta = '' }) {
  if (!E.proveedores.some(v => v.id === proveedorId)) return { error: 'Elige un proveedor.' };
  if (!E.bodegas.includes(bodega)) return { error: 'Elige la bodega.' };
  const consulta = tipo === 'consulta';
  const lineas = consulta ? [] : Object.entries(cantidades).map(([id, n]) => ({ productoId: id, cantidad: Math.round(Number(n) || 0), costo: buscar(E, id)?.costo ?? 0 }))
    .filter(l => l.cantidad > 0 && E.productos.some(p => p.id === l.productoId));
  if (!consulta && !lineas.length) return { error: 'Pon la cantidad de al menos un producto.' };
  if (consulta && !limpio(pregunta)) return { error: 'Escribe qué quieres preguntar.' };
  const numero = siguienteNumero(E);
  return { pedido: { id: 'o' + numero, numero, ...(consulta ? { tipo: 'consulta' } : {}), proveedorId, bodega, estado: 'borrador', llega: '', propuesta: null, mensajes: [], historia: [], lineas } };
}

export function textoConsulta(E, proveedorId, pregunta, firma = '') {
  const contacto = E.proveedores.find(v => v.id === proveedorId)?.contacto;
  return `Buen día${contacto ? ', ' + contacto.split(' ')[0] : ''}. Queremos consultarles:\n${limpio(pregunta) ? String(pregunta).trim() : '…'}\n¿Nos confirman precio y disponibilidad? Gracias.${firma ? '\n' + firma : ''}`;
}

export function cerrarConsulta(o, quien = '', cuando = {}) {
  if (o.tipo !== 'consulta' || !pedidoVivo(o)) return;
  o.estado = 'cerrado';
  anotarPedido(o, 'cerró', quien, cuando);
}

/** Agrega o corrige un proveedor. Devuelve el motivo si no se puede. */
export function guardarProveedor(E, datos, id = null) {
  const nombre = limpio(datos.nombre).slice(0, 80), correo = limpio(datos.correo).toLowerCase();
  if (!nombre) return 'Escribe el nombre de la empresa.';
  if (!CORREO.test(correo)) return 'Escribe un correo válido.';
  if (E.proveedores.some(v => v.id !== id && sinTildes(v.nombre) === sinTildes(nombre))) return 'Ya tienes un proveedor con ese nombre.';
  const ficha = { nombre, correo: correo.slice(0, 120), contacto: limpio(datos.contacto).slice(0, 80), telefono: limpio(datos.telefono).slice(0, 30),
    entrega: limpio(datos.entrega).slice(0, 80), notas: String(datos.notas ?? '').trim().slice(0, 500), dias: Math.min(365, Math.max(0, Math.round(Number(datos.dias) || 0))) };
  const v = E.proveedores.find(v => v.id === id);
  if (v) Object.assign(v, ficha);
  else E.proveedores.push({ id: 'v' + (1 + ultimoNumero([...E.proveedores, ...borrados(E, 'proveedores')])), ...ficha });
  unirProductos(E);
  return null;
}
/** Los productos que ya decían el nombre de este proveedor quedan unidos a él. */
export function unirProductos(E) {
  const porNombre = new Map(E.proveedores.map(v => [sinTildes(v.nombre), v.id]));
  for (const p of E.productos) {
    const v = !p.proveedorId && p.campos?.Proveedor && porNombre.get(sinTildes(p.campos.Proveedor));
    if (v) { p.proveedorId = v; delete p.campos.Proveedor; }
  }
}
/** Lo que se le pide a un proveedor y no era de nadie queda como suyo. */
export function quedanDe(E, o) {
  if (!o.proveedorId) return;
  for (const l of o.lineas) { const p = buscar(E, l.productoId); if (p && !p.proveedorId) p.proveedorId = o.proveedorId; }
}

/** Borrador con el producto pedido y lo demás que le falta a esa bodega del mismo proveedor. */
export function armarPedido(E, productoId, bodega) {
  const base = buscar(E, productoId);
  const juntos = E.productos.filter(p => p.id === productoId || (base.proveedorId && p.proveedorId === base.proveedorId && estaBajo(p, bodega, E) && !pedidoAbierto(E, p.id, bodega)));
  const numeroPedido = siguienteNumero(E);
  return { id: 'o' + numeroPedido, numero: numeroPedido, proveedorId: base.proveedorId ?? null, bodega, estado: 'borrador', llega: '', propuesta: null, mensajes: [], historia: [],
    lineas: juntos.map(p => ({ productoId: p.id, cantidad: sugerido(p, bodega), costo: p.costo })) };
}

export const plural = (n, palabra) => n === 1 ? palabra : /[aeiou]$/i.test(palabra) ? palabra + 's' : palabra.replace(/ón$/i, 'on') + 'es';

export function textoPedido(E, o) {
  const lineas = o.lineas.map(l => { const p = buscar(E, l.productoId); return `· ${l.cantidad} ${plural(l.cantidad, p.unidad)} de ${p.nombre}`; });
  return `Buen día. Necesitamos para ${o.bodega}:\n${lineas.join('\n')}\n¿Nos confirma precio y fecha de entrega? Gracias.`;
}

/** Lo que se entiende de la respuesta del proveedor. No cambia nada: solo propone. */
export function leerRespuesta(texto) {
  const precio = /(?:\$|B\/\.)\s?(\d+(?:\.\d{1,4})?)/.exec(texto);
  const dia = /\b(hoy|mañana|lunes|martes|miércoles|jueves|viernes|sábado|domingo)\b/i.exec(texto);
  return { precio: precio ? Number(precio[1]) : null, llega: dia ? (/hoy|mañana/i.test(dia[1]) ? '' : 'el ') + dia[1].toLowerCase() : '' };
}

export function recibir(E, o, quien = '', cuando = {}, lotes = {}) {
  if (!pedidoVivo(o)) return;
  for (const l of o.lineas) {
    const n = falta(l);                                 // lo que ya se había recibido no entra otra vez
    if (!(n > 0)) continue;
    const p = buscar(E, l.productoId);
    const { lote = '', vence = '' } = lotes[l.productoId] ?? {};
    cambiar(E, p, o.bodega, n, 'compra', `llegaron ${n} ${p.nombre} a ${o.bodega} (pedido ${o.numero})`, quien, cuando, lote || vence ? [{ lote, vence, cantidad: n }] : []);
    p.costo = l.costo;
  }
  o.estado = 'recibido';
  o.propuesta = null;
  o.recibidoEn = cuando.fecha ?? '';
  anotarPedido(o, 'recibió', quien, cuando);
}

// ---------- resúmenes para las listas ----------
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/** «16 dic 2026»; sin año cuando es el que se le pasa. */
export function fechaLegible(iso, sinAnio = '') {
  const [a, m, d] = String(iso ?? '').split('-').map(Number);
  if (!d || !MESES[m - 1]) return '';
  return `${d} ${MESES[m - 1]}${String(a) === String(sinAnio).slice(0, 4) ? '' : ' ' + a}`;
}

/** Cuándo terminó un pedido y quién lo cerró. */
export function cierre(o) {
  const accion = { recibido: 'recibió', cancelado: 'canceló', cerrado: 'cerró' }[o.estado];
  const h = (o.historia ?? []).findLast(h => h.accion === accion);
  return { fecha: (o.estado === 'recibido' && o.recibidoEn) || h?.fecha || '', quien: h?.quien || '' };
}

/** Qué llevaba, en una línea, para no tener que abrirlo. */
export function queSePidio(E, o) {
  if (o.tipo === 'consulta') return 'Consulta de precio y disponibilidad';
  const nombres = o.lineas.map(l => buscar(E, l.productoId)?.nombre ?? 'Producto borrado');
  return o.lineas.length === 1 ? `${o.lineas[0].cantidad}x ${nombres[0]}` : `${o.lineas.length} productos: ${nombres.join(', ')}`;
}

/** La fecha del último pedido que sí se le mandó a un proveedor. */
export function ultimoPedidoA(E, proveedorId) {
  return E.pedidos.filter(o => o.proveedorId === proveedorId && o.tipo !== 'consulta' && !['borrador', 'aprobar', 'cancelado'].includes(o.estado))
    .map(o => (o.historia ?? []).find(h => h.accion === 'envió' || h.accion === 'pidió')?.fecha ?? o.recibidoEn ?? '').sort().at(-1) ?? '';
}

export const paraBuscar = s => sinTildes(s);

/** Quién hizo qué con un pedido. */
export function anotarPedido(o, accion, quien = '', cuando = {}, nota = '') {
  (o.historia ??= []).push({ accion, quien, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', nota });
}
/** Cancelar no borra: el pedido queda guardado con quién y cuándo. */
export function cancelarPedido(E, o, motivo = '', quien = '', cuando = {}) {
  if (!pedidoVivo(o)) return o.estado === 'recibido' ? 'Ese pedido ya llegó.' : 'Ese pedido ya estaba cancelado.';
  const porque = limpio(motivo).slice(0, 120);
  o.estado = 'cancelado';
  o.propuesta = null;
  anotarPedido(o, 'canceló', quien, cuando, porque);
  registrar(E, { tipo: 'pedido', bodega: o.bodega, frase: `canceló el pedido ${o.numero}${porque ? ` (${porque})` : ''}` }, quien, cuando);
  return null;
}
export const puedeCancelar = (E, persona, o) =>
  pedidoVivo(o) && (puede(E, persona, 'enviar') || (['borrador', 'aprobar'].includes(o.estado) && puede(E, persona, 'pedir')));

// ---------- importar ----------
/** Propone qué es cada columna: 'nombre', 'codigo', 'costo', 'minimo', 'unidad', 'vence', 'cantidad:<bodega>', 'campo:<nombre>' o ''. */
export function adivinar(encabezados, bodegas) {
  const usados = new Set();
  const mapa = encabezados.map(h => {
    const s = sinTildes(h).replace(/\./g, '').replace(/\s+/g, ' ');
    if (!s) return '';
    const total = /total|valor|importe/.test(s), cuenta = /exist|cant|stock|saldo/.test(s);
    let destino = '';
    const bodegaSola = bodegas.find(b => sinTildes(b) === s);
    if (bodegaSola) destino = 'cantidad:' + bodegaSola;
    else if (/\bmin\b|minim/.test(s)) destino = 'minimo';
    else if (/^((unidades|unds?|uds?|cantidad|cant|piezas|contenido) )?(por|x) (caja|paquete|empaque|bulto|saco)$/.test(s)) destino = 'trae';
    else if (/max|por (caja|paquete|empaque|bulto)/.test(s)) destino = 'campo:' + titulo(h);
    else if (/^(ubicacion|estante(ria)?|pasillo|lugar|posicion|rack)\b/.test(s)) destino = 'lugar';
    else if (/^(sucursal|bodega|tienda|almacen|local)$/.test(s)) destino = 'bodega';
    else if (/^(proveedor|suplidor|distribuidor)$/.test(s)) destino = 'proveedor';
    else if (/^(codigo|cod\b|sku|ref)|barras|barcode|\bean\b|\bupc\b/.test(s)) destino = 'codigo';
    else if (/cost/.test(s) && !total) destino = 'costo';
    else if (/precio|pvp|p ?venta/.test(s) && !total) destino = 'precio';
    // un total de dinero no se guarda: se calcula, y como dato suelto lo vería quien no ve costos
    else if (/cost|precio/.test(s) || (total && /valor|importe/.test(s))) destino = '';
    else if (/venc|caduc|expira/.test(s)) destino = 'vence';
    else if (cuenta && !/valor|importe|cost|precio/.test(s)) {
      const resto = s.replace(/exist(encias?)?|cant(idad)?\b|stock|saldo|disponibles?|actual(es)?|fisic[ao]|inventario|unidad(es)?|sistema|bodega|sucursal|\b(en|de|del|la|el)\b/g, '')
        .replace(/[^a-z0-9 ]/g, '').trim().replace(/\s+/g, ' ');
      // el nombre de una bodega nueva sale del título tal como lo escribieron, con sus tildes («Chitré»)
      const escrito = limpio(h).split(/\s+/).filter(w => resto.split(' ').includes(sinTildes(w).replace(/[^a-z0-9]/g, ''))).join(' ').replace(/[().:,]/g, '');
      destino = 'cantidad:' + (bodegas.find(b => sinTildes(b) === resto) ?? (resto ? titulo(escrito || resto) : bodegas[0]));
    } else if (/descrip|nombre|producto|articulo|item/.test(s)) destino = 'nombre';
    else if (/^(unidad|um$|u\/m|medida)/.test(s)) destino = 'unidad';
    else destino = 'campo:' + titulo(h);
    if (destino && usados.has(destino)) destino = 'campo:' + titulo(h);
    usados.add(destino);
    return destino;
  });
  // Una columna «Existencia total» no es una bodega: si ya hay por bodega, sumarla contaría doble.
  const porBodega = mapa.some(d => d.startsWith('cantidad:') && d !== 'cantidad:Total');
  return mapa.map((d, i) => d !== 'cantidad:Total' ? d : porBodega ? 'campo:' + titulo(encabezados[i]) : 'cantidad:' + bodegas[0]);
}

export const fechaISO = v => {
  const s = limpio(v);
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s), a, mm, d;
  if (m) [, a, mm, d] = m;
  else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(s))) [, d, mm, a] = m;      // día/mes/año, como en Panamá
  else return '';
  if (a.length === 2) a = '20' + a;
  const f = new Date(Date.UTC(a, mm - 1, d));
  return f.getUTCMonth() === mm - 1 && f.getUTCDate() === Number(d) ? f.toISOString().slice(0, 10) : '';
};

/** Revisa las filas antes de guardar nada. `filas` dice qué pasa con cada una, en el mismo orden. */
export function revisar(filas, mapa, productos, encabezados = [], bodegas = []) {
  const r = { listos: [], filas: [], repetidos: 0, sinNombre: 0, sinCosto: 0, actualiza: 0, conAvisos: 0, juntas: 0, omitidas: 0, bodegasNuevas: [] };
  const vistos = new Map(), nombres = new Map(), porCodigo = new Map(productos.filter(p => p.codigo).map(p => [sinTildes(p.codigo), p]));
  const porNombre = new Map(productos.map(p => [sinTildes(p.nombre), p]));
  const destinos = mapa.map(d => d.split(/:(.*)/)), largo = mapa.includes('bodega');
  // Si el archivo usa coma para los centavos, «1.200» son mil doscientos.
  const coma = filas.some(f => mapa.some((d, i) => /^(cantidad|costo|precio|minimo)/.test(d) && /^\D*\d+,\d{1,2}$/.test(limpio(f[i]))));
  const esTotal = v => /^(sub-? ?)?total(es)?( general)?\s*:?$/.test(sinTildes(v));
  for (const fila of filas) {
    const celdas = fila.map(limpio);
    if (!celdas.some(Boolean)) { r.filas.push({ estado: 'vacia', malas: [], sinCosto: false }); continue; }
    const omitir = motivo => { r.omitidas++; r.conAvisos++; r.filas.push({ estado: 'omitida', motivo, malas: [], sinCosto: false }); };
    if (celdas.filter((c, i) => c && sinTildes(c) === sinTildes(encabezados[i])).length >= 2) { omitir('Título repetido'); continue; }
    const x = { nombre: '', codigo: '', stock: {}, campos: {} }, malas = [];
    let bodega = '';
    destinos.forEach(([tipo, nombre], i) => {
      const v = celdas[i] ?? '';
      if (!tipo || v === '') return;
      if (tipo === 'campo') x.campos[nombre] = v.slice(0, 120);
      else if (tipo === 'bodega') bodega = v.slice(0, 40);
      else if (tipo === 'cantidad' || tipo === 'costo' || tipo === 'precio' || tipo === 'minimo') {
        if (/^(B\/\.|\$)?\s*[-–—]$/.test(v)) { if (tipo === 'cantidad') x.stock[nombre] = 0; else if (tipo === 'minimo') x.minimo = 0; return; }   // el cero de contabilidad
        const n = numero(coma && /^\D*\d{1,3}(\.\d{3})+$/.test(v) ? v.replace(/\./g, '') : v);
        if (n === null || n < 0 || n > TOPE) malas.push(i);
        else if (tipo === 'cantidad') x.stock[nombre] = n;
        else x[tipo] = n;
      } else if (tipo === 'vence') {
        const f = fechaISO(v);
        if (f) x.vence = f; else malas.push(i);
      } else x[tipo] = v.slice(0, 120);
    });
    if (celdas.some(esTotal) && (!x.nombre || esTotal(x.nombre))) { omitir('Fila de total'); continue; }
    if (/^(preparado|elaborado|revisado|aprobado|generado|nota|observaciones|firma)\b.*:/.test(sinTildes(x.nombre || celdas.find(Boolean)))
      && !Object.keys(x.stock).length && x.costo === undefined && x.precio === undefined) { omitir('Parece una nota'); continue; }
    const unidad = x.unidad || (porCodigo.get(sinTildes(x.codigo)) ?? porNombre.get(sinTildes(x.nombre)))?.unidad || 'unidad';
    if (!aceptaDecimales(unidad)) destinos.forEach(([tipo, nombre], i) => {     // media bolsa no existe: en rojo
      const n = tipo === 'cantidad' ? x.stock[nombre] : tipo === 'minimo' ? x.minimo : undefined;
      if (n === undefined || Number.isInteger(n)) return;
      malas.push(i);
      if (tipo === 'cantidad') delete x.stock[nombre]; else delete x.minimo;
    });
    if (bodega && Object.keys(x.stock).length === 1) x.stock = { [bodegas.find(b => sinTildes(b) === sinTildes(bodega)) ?? titulo(bodega)]: Object.values(x.stock)[0] };
    if (x.lugar) {                                      // el lugar es de la bodega de esa fila
      const donde = Object.keys(x.stock).length ? Object.keys(x.stock) : [bodegas.find(b => sinTildes(b) === sinTildes(bodega)) ?? bodegas[0]].filter(Boolean);
      x.lugar = Object.fromEntries(donde.map(b => [b, x.lugar.slice(0, 40)]));
    }
    if (x.trae !== undefined) { const t = numero(x.trae); if (t > 1 && t <= TOPE) x.trae = t; else delete x.trae; }
    let estado = 'sinNombre', sinCosto = false;
    if (!x.nombre) r.sinNombre++;
    else {
      const codigo = sinTildes(x.codigo), nombre = sinTildes(x.nombre), mismoNombre = nombres.get(nombre);
      const antes = (codigo && vistos.get(codigo)) || (mismoNombre && (!codigo || !mismoNombre.codigo) ? mismoNombre : null);
      if (antes && largo && Object.keys(x.stock).length && Object.keys(x.stock).every(b => !(b in antes.stock))) {
        Object.assign(antes.stock, x.stock); estado = 'junta'; r.juntas++;           // el mismo producto, en otra bodega
        if (x.lugar) antes.lugar = { ...antes.lugar, ...x.lugar };
      } else if (antes) { estado = 'repetido'; r.repetidos++; }
      else {
        if (codigo) vistos.set(codigo, x);
        nombres.set(nombre, x);
        sinCosto = x.costo === undefined;
        if (sinCosto) r.sinCosto++;
        const igual = porNombre.get(nombre);
        x.existe = (porCodigo.get(codigo) ?? (igual && (!codigo || !igual.codigo) ? igual : null))?.id ?? null;
        estado = x.existe ? 'actualiza' : 'nuevo';
        if (x.existe) r.actualiza++;
        r.listos.push(x);
      }
    }
    if (estado === 'sinNombre' || estado === 'repetido' || sinCosto || malas.length) r.conAvisos++;
    r.filas.push({ estado, malas, sinCosto });
  }
  if (bodegas.length) r.bodegasNuevas = [...new Set(r.listos.flatMap(x => Object.keys(x.stock)))].filter(b => !bodegas.includes(b));
  return r;
}

/** Guarda lo revisado. Los que ya existen (mismo código) se actualizan; no se duplican. */
export function aplicar(E, listos, quien = '', cuando = {}) {
  const porId = new Map(E.productos.map(p => [p.id, p])), bodegas = new Set(E.bodegas), campos_ = new Set(E.campos);
  let ultimo = ultimoNumero([...E.productos, ...borrados(E, 'productos')]);   // así 10.000 filas entran en un momento
  const surten = new Map((E.proveedores ?? []).map(v => [sinTildes(v.nombre), v.id]));
  for (const x of listos) {
    const { existe, stock, campos: propios, vence, lugar, trae: deCaja, proveedor, ...datos } = x, campos = { ...propios };
    // si ese proveedor ya está, quedan unidos; si no, el nombre se guarda y se unen cuando se agregue
    if (proveedor) { const v = surten.get(sinTildes(proveedor)); if (v) datos.proveedorId = v; else campos.Proveedor = proveedor; }
    for (const b of Object.keys(stock)) if (reservado(b)) delete stock[b]; else if (!bodegas.has(b)) { bodegas.add(b); E.bodegas.push(b); }
    for (const c of Object.keys(campos)) if (!campos_.has(c)) { campos_.add(c); E.campos.push(c); }
    let p = porId.get(existe);
    if (p) { if (!datos.codigo) delete datos.codigo; Object.assign(p, datos); Object.assign(p.campos, campos); }
    else { p = { id: 'p' + ++ultimo, unidad: 'unidad', costo: 0, precio: 0, minimo: 0, ultimaSalida: '', proveedorId: null, ...datos, stock: {}, campos }; E.productos.push(p); }
    if (lugar) p.lugar = { ...p.lugar, ...lugar };
    if (deCaja) p.empaque = { nombre: p.empaque?.nombre ?? 'caja', trae: deCaja };
    for (const [b, n] of Object.entries(stock)) {
      const delta = n - (p.stock[b] || 0);
      if (delta) cambiar(E, p, b, delta, 'importar', `la importación dejó ${p.nombre} en ${n} en ${b}`, quien, cuando);
      else p.stock[b] = n;
    }
    if (vence) {                                        // la fecha del archivo es la de lo que todavía no tenía una
      let puesta = 0;
      for (const b of Object.keys(p.stock)) puesta += fechar(p, b, { vence });
      if (!puesta && !p.lotes) p.vence = vence;
    }
  }
}

// ---------- importar otras cosas: proveedores, personas y ventas ----------
const COLUMNAS = {
  extracto: [['fecha', /fecha|^dia/], ['debito', /debito|cargo|retiro|salida/], ['credito', /credito|abono|deposito|entrada/], ['monto', /monto|importe|valor/], ['texto', /descrip|concepto|detalle|transaccion|referencia/]],
  proveedores: [['correo', /correo|mail/], ['telefono', /telefono|celular|whatsapp|^tel/], ['contacto', /contacto|atiende|persona/], ['dias', /dia|entrega|tarda|plazo/], ['notas', /nota|observ|comentario/], ['nombre', /proveedor|nombre|empresa|razon/]],
  equipo: [['correo', /correo|mail/], ['rango', /rango|^rol|cargo|puesto/], ['bodegas', /bodega|sucursal|tienda|local/], ['nombre', /nombre|persona|empleado|colaborador/]],
  ventas: [['fecha', /fecha|^dia/], ['hora', /^hora/], ['codigo', /codigo|^cod|sku|^ref/], ['vendedor', /vendedor|cajero|emplead|atendi|usuario/], ['cantidad', /cant|unidades|qty/],
    ['precio', /^(?!.*total).*(precio|pvp|unit)/], ['bodega', /bodega|sucursal|tienda|local/], ['nombre', /producto|descrip|articulo|item|nombre/]],
};
export function adivinarPor(tipo, encabezados) {
  const usados = new Set();
  return encabezados.map(h => {
    const s = sinTildes(h), [destino] = COLUMNAS[tipo].find(([d, patron]) => !usados.has(d) && patron.test(s)) ?? [''];
    usados.add(destino);
    return destino;
  });
}

/** Recorre las filas y junta lo que cada tipo decida: `ver` devuelve `{ listo }`, `{ repetido }` o `{ no }`. */
export function porFilas(filas, mapa, ver) {
  const r = { listos: [], filas: [], actualiza: 0, repetidos: 0, fuera: 0 };
  for (const fila of filas) {
    const d = {}, malas = [], columna = {};
    mapa.forEach((destino, i) => { if (destino) { d[destino] = limpio(fila[i]); columna[destino] = i; } });
    if (!fila.some(c => limpio(c))) { r.filas.push({ estado: 'vacia', motivo: '', malas }); continue; }
    const x = ver(d, campo => { if (campo in columna) malas.push(columna[campo]); });
    let estado = 'nuevo', motivo = '';
    if (x.no) { estado = 'noEntra'; motivo = x.no; r.fuera++; }
    else if (x.repetido) { estado = 'repetido'; motivo = x.repetido; r.repetidos++; }
    else { r.listos.push(x.listo); if (x.listo.existe) { estado = 'actualiza'; r.actualiza++; } }
    r.filas.push({ estado, motivo, malas });
  }
  return r;
}

export function revisarProveedores(filas, mapa, proveedores) {
  const actuales = new Map(proveedores.map(v => [sinTildes(v.nombre), v.id])), vistos = new Set();
  return porFilas(filas, mapa, (d, mala) => {
    if (!d.nombre) return { no: 'Sin nombre' };
    const clave = sinTildes(d.nombre), correo = limpio(d.correo).toLowerCase();
    if (vistos.has(clave)) return { repetido: 'Repetido' };
    if (!CORREO.test(correo)) { mala('correo'); return { no: 'Falta un correo válido' }; }
    const dias = d.dias ? numero(d.dias.replace(/\s*d[ií]as?$/i, '')) : null;
    if (d.dias && dias === null) mala('dias');
    vistos.add(clave);
    const extra = Object.fromEntries([['contacto', 80], ['telefono', 30], ['notas', 500]].filter(([k]) => d[k]).map(([k, n]) => [k, d[k].slice(0, n)]));
    return { listo: { existe: actuales.get(clave) ?? null, nombre: d.nombre.slice(0, 80), correo: correo.slice(0, 120), ...extra, ...(dias === null ? {} : { dias: Math.round(dias) }) } };
  });
}
export function aplicarProveedores(E, listos) {
  let ultimo = ultimoNumero([...E.proveedores, ...borrados(E, 'proveedores')]);
  for (const { existe, ...datos } of listos) {
    const v = E.proveedores.find(v => v.id === existe);
    if (v) Object.assign(v, datos);
    else E.proveedores.push({ id: 'v' + ++ultimo, dias: 3, ...datos });
  }
}

/** `defecto` es lo que se usa cuando el archivo no dice: `{ rango, bodega }`; bodega '*' son todas. */
export function revisarEquipo(E, quien, filas, mapa, defecto) {
  const vistos = new Set();
  return porFilas(filas, mapa, (d, mala) => {
    const correo = normal(d.correo);
    if (!CORREO.test(correo)) { mala('correo'); return { no: 'Falta un correo válido' }; }
    if (E.personas.some(p => p.correo === correo)) return { repetido: 'Ya está en el equipo' };
    if (E.invitaciones.some(i => i.correo === correo)) return { repetido: 'Ya está invitado' };
    if (vistos.has(correo)) return { repetido: 'Repetido' };
    const rango = d.rango ? E.rangos.find(r => sinTildes(r.nombre) === sinTildes(d.rango)) : E.rangos.find(r => r.id === defecto.rango);
    if (!rango) { mala('rango'); return { no: d.rango ? 'No existe ese rango' : 'Falta el rango' }; }
    let bodegas = null;
    const dichas = d.bodegas ? d.bodegas.split(/[,;\/+]/).map(limpio).filter(Boolean) : defecto.bodega === '*' ? ['todas'] : defecto.bodega ? [defecto.bodega] : [];
    if (!rango.dueno && !dichas.some(b => /^todas?$/i.test(b))) {
      bodegas = dichas.map(b => E.bodegas.find(x => sinTildes(x) === sinTildes(b)));
      if (!bodegas.length) return { no: 'Falta la bodega' };
      if (bodegas.includes(undefined)) { mala('bodegas'); return { no: 'No existe esa bodega' }; }
    }
    const error = revisarAcceso(E, quien, rango.id, bodegas);
    if (error) return { no: error.replace(/\.$/, '') };
    vistos.add(correo);
    return { listo: { correo, nombre: d.nombre ?? '', rango: rango.id, bodegas } };
  });
}
export function aplicarEquipo(E, quien, listos) {
  for (const x of listos) invitar(E, quien, x.correo, x.rango, x.bodegas, x.nombre);
}

/** '3:15 p. m.' y '15:15' quedan igual. */
function horaDe(texto) {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/i.exec(limpio(texto));
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  const h = m[3] ? (Number(m[1]) % 12) + (/p/i.test(m[3]) ? 12 : 0) : Number(m[1]);
  return `${h}:${m[2]}`;
}
const claveVenta = v => [v.fecha, v.hora, v.productoId, v.cantidad, v.precio, v.bodega].join('|');
/** Ventas ya hechas (de la caja, de otro sistema). Son historia: no mueven la existencia. */
export function revisarVentas(E, filas, mapa, defecto, hoy) {
  const porCodigo = new Map(E.productos.filter(p => p.codigo).map(p => [sinTildes(p.codigo), p]));
  const porNombre = new Map(E.productos.map(p => [sinTildes(p.nombre), p]));
  const ya = new Map();                       // para que subir dos veces el mismo archivo no duplique
  for (const v of E.ventas) ya.set(claveVenta(v), (ya.get(claveVenta(v)) ?? 0) + 1);
  return porFilas(filas, mapa, (d, mala) => {
    const fecha = fechaISO(d.fecha);
    if (!fecha) { mala('fecha'); return { no: 'Falta la fecha' }; }
    if (fecha > hoy) { mala('fecha'); return { no: 'Fecha en el futuro' }; }
    const p = (d.codigo && porCodigo.get(sinTildes(d.codigo))) || (d.nombre && (porNombre.get(sinTildes(d.nombre)) || porCodigo.get(sinTildes(d.nombre))));
    if (!p) { mala('codigo'); mala('nombre'); return { no: 'No está en tus productos' }; }
    const cantidad = numero(d.cantidad);
    if (!(cantidad > 0)) { mala('cantidad'); return { no: 'Falta la cantidad' }; }
    if (sinPedazos(p.unidad, cantidad)) { mala('cantidad'); return { no: 'No se vende por partes' }; }
    const precio = d.precio ? numero(d.precio) : p.precio;
    if (!(precio > 0)) { mala('precio'); return { no: 'Sin precio' }; }
    const nombreBodega = d.bodega || defecto.bodega, bodega = E.bodegas.find(b => sinTildes(b) === sinTildes(nombreBodega));
    if (!bodega) { mala('bodega'); return { no: nombreBodega ? 'No existe esa bodega' : 'Falta la bodega' }; }
    const hora = d.hora ? horaDe(d.hora) : '';
    if (hora === null) mala('hora');
    const venta = { fecha, hora: hora ?? '', quien: (d.vendedor || 'Sin vendedor').slice(0, 60), bodega, productoId: p.id, cantidad, precio };
    const clave = claveVenta(venta);
    if (ya.get(clave) > 0) { ya.set(clave, ya.get(clave) - 1); return { repetido: 'Ya estaba' }; }
    return { listo: venta };
  });
}
export function aplicarVentas(E, listos) {
  const porId = new Map(E.productos.map(p => [p.id, p]));
  let ultimo = ultimoNumero(E.ventas);
  for (const x of listos) {
    const p = porId.get(x.productoId);
    E.ventas.push({ id: 's' + ++ultimo, ...x, costo: p.costo, anulada: null, sinStock: true, salidaAntes: p.ultimaSalida || '' });
    salio(p, x.fecha);
  }
}

// ---------- tablero ----------
const masDias = (fecha, n) => new Date(Date.parse(fecha) + n * DIA).toISOString().slice(0, 10);
/** El mes `n` meses antes o después, como '2026-12'. */
const mes = (fecha, n = 0) => {
  const [a, m] = fecha.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const finDeMes = m => masDias(mes(m + '-01', 1) + '-01', -1);

/** Fechas del período elegido y del anterior, para comparar. */
export function periodo(hoy, clave) {
  if (clave === 'mes') {
    const antes = mes(hoy, -1), dia = Math.min(Number(hoy.slice(8)), Number(finDeMes(antes).slice(8)));
    return { desde: mes(hoy) + '-01', hasta: hoy, antes: [antes + '-01', `${antes}-${String(dia).padStart(2, '0')}`] };
  }
  if (clave === 'pasado') {
    const m = mes(hoy, -1), a = mes(hoy, -2);
    return { desde: m + '-01', hasta: finDeMes(m), antes: [a + '-01', finDeMes(a)] };
  }
  if (clave === '6m') return { desde: mes(hoy, -5) + '-01', hasta: hoy, antes: null };
  return { desde: masDias(hoy, -29), hasta: hoy, antes: [masDias(hoy, -59), masDias(hoy, -30)] };
}

export const ventasEn = (E, desde, hasta, bodega = '') =>
  E.ventas.filter(v => !v.anulada && v.fecha >= desde && v.fecha <= hasta && (!bodega || v.bodega === bodega));
export function cifras(ventas) {
  let facturado = 0, costo = 0;
  for (const v of ventas) { facturado += v.cantidad * v.precio; costo += v.cantidad * v.costo; }
  return { facturado: redondo(facturado), ganancia: redondo(facturado - costo), n: ventas.length };
}
function agrupar(ventas, clave) {
  const grupos = new Map();
  for (const v of ventas) {
    const k = clave(v), g = grupos.get(k) ?? { clave: k, monto: 0, unidades: 0, n: 0 };
    g.monto += v.cantidad * v.precio; g.unidades += v.cantidad; g.n++;
    grupos.set(k, g);
  }
  return [...grupos.values()].map(g => ({ ...g, monto: redondo(g.monto), unidades: fino(g.unidades) }));
}
const deMayorAMenor = lista => lista.sort((a, b) => b.monto - a.monto);
export const porProducto = ventas => deMayorAMenor(agrupar(ventas, v => v.productoId));
export const porPersona = ventas => deMayorAMenor(agrupar(ventas, v => v.quien));
/** Siete grupos, de lunes (0) a domingo (6). */
export function porDia(ventas) {
  const g = agrupar(ventas, v => (new Date(Date.parse(v.fecha)).getUTCDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, i) => g.find(x => x.clave === i) ?? { clave: i, monto: 0, unidades: 0, n: 0 });
}
/** Una fila por hora, desde la primera venta hasta la última (con los huecos). */
export function porHora(ventas) {
  const g = agrupar(ventas.filter(v => v.hora), v => parseInt(v.hora, 10) % 24);
  if (!g.length) return [];
  const horas = g.map(x => x.clave), desde = Math.min(...horas), hasta = Math.max(...horas);
  return Array.from({ length: hasta - desde + 1 }, (_, i) => g.find(x => x.clave === desde + i) ?? { clave: desde + i, monto: 0, unidades: 0, n: 0 });
}

/** Lo que llegó en el período y lo que hay pedido hoy (por llegar o sin enviar). */
export function compras(E, desde, hasta, bodega = '') {
  const r = { recibido: 0, porLlegar: 0, sinEnviar: 0, porProveedor: [] }, prov = new Map();
  for (const o of E.pedidos) {
    if (o.tipo === 'consulta' || (bodega && o.bodega !== bodega)) continue;
    const clave = o.estado === 'recibido' ? (o.recibidoEn >= desde && o.recibidoEn <= hasta ? 'recibido' : null)
      : o.estado === 'enviado' || o.estado === 'confirmado' ? 'porLlegar' : o.estado === 'cancelado' ? null : 'sinEnviar';
    if (!clave) continue;
    const t = clave === 'recibido' ? totalPedido(o) : porLlegarDe(o), g = prov.get(o.proveedorId) ?? { proveedorId: o.proveedorId, recibido: 0, porLlegar: 0, sinEnviar: 0 };
    r[clave] = redondo(r[clave] + t); g[clave] = redondo(g[clave] + t);
    // lo que ya llegó de un pedido a medias cuenta como recibido desde su última entrega
    if (clave !== 'recibido' && o.parcialEn >= desde && o.parcialEn <= hasta) {
      const llego = redondo(totalPedido(o) - porLlegarDe(o));
      r.recibido = redondo(r.recibido + llego); g.recibido = redondo(g.recibido + llego);
    }
    prov.set(o.proveedorId, g);
  }
  r.porProveedor = [...prov.values()].sort((a, b) => b.recibido + b.porLlegar - a.recibido - a.porLlegar);
  return r;
}

/** Facturado, ganancia y compras de los últimos `n` meses. */
export function porMes(E, hoy, n = 6, bodega = '') {
  return Array.from({ length: n }, (_, i) => {
    const m = mes(hoy, i - n + 1), desde = m + '-01', hasta = finDeMes(m);
    const c = cifras(ventasEn(E, desde, hasta, bodega));
    return { mes: m, facturado: c.facturado, ganancia: c.ganancia, n: c.n, compras: compras(E, desde, hasta, bodega).recibido };
  });
}

// ---------- metas de venta ----------
export const NIVELES = [['baja', 'Baja'], ['promedio', 'Promedio'], ['alta', 'Alta'], ['oro', 'Oro']];
const SUBE = { baja: 1, promedio: 1.12, alta: 1.25, oro: 1.4 };
const media = montos => montos.length ? montos.reduce((s, n) => s + n, 0) / montos.length : 0;
/** Lo vendido por día y bodega, contado una sola vez. */
export function indiceVentas(E) {
  const m = new Map();
  for (const v of E.ventas) if (!v.anulada) { const k = v.fecha + '|' + v.bodega; m.set(k, (m.get(k) ?? 0) + v.cantidad * v.precio); }
  return m;
}
const delMes = (indice, m, bodega) => {
  let s = 0;
  for (let d = 1; d <= Number(finDeMes(m).slice(8)); d++) s += indice.get(`${m}-${String(d).padStart(2, '0')}|${bodega}`) ?? 0;
  return s;
};
/** Lo que propone el historial: un día, el promedio de ese mismo día en 8 semanas; un mes, el de los 3 anteriores. */
export function metaSugerida(E, tipo, bodega, fecha, indice = indiceVentas(E)) {
  const montos = tipo === 'mes' ? [1, 2, 3].map(i => delMes(indice, mes(fecha, -i), bodega))
    : Array.from({ length: 8 }, (_, i) => indice.get(masDias(fecha, -7 * (i + 1)) + '|' + bodega) ?? 0);
  const base = media(montos.filter(Boolean)), paso = tipo === 'mes' ? 100 : 10;
  return Object.fromEntries(NIVELES.map(([n]) => [n, Math.round(base * SUBE[n] / paso) * paso]));
}
/** La meta que vale: la que puso la empresa y, donde no puso nada, la sugerida. Para varias bodegas, la suma. */
export function metaDe(E, tipo, bodegas, fecha, indice = indiceVentas(E)) {
  const puestas = E.metas?.[tipo] ?? {}, todas = bodegas.length === E.bodegas.length;
  const cada = bodegas.map(b => { const s = metaSugerida(E, tipo, b, fecha, indice); return Object.fromEntries(NIVELES.map(([n]) => [n, puestas[b]?.[n] ?? s[n]])); });
  let antes = 0;
  return Object.fromEntries(NIVELES.map(([n]) => {
    antes = Math.max(antes, (todas ? puestas['']?.[n] : null) ?? redondo(cada.reduce((s, m) => s + m[n], 0)));
    return [n, antes];
  }));
}
/** `nuevas` es { dia: { '': {baja…}, Central: {…} }, mes: {…} }; lo vacío vuelve a ser sugerido. */
export function guardarMetas(E, nuevas) {
  const r = { dia: {}, mes: {} };
  for (const tipo of ['dia', 'mes']) {
    for (const [b, niveles] of Object.entries(nuevas[tipo] ?? {})) {
      let antes = 0;
      const para = `${b || 'toda la empresa'} (${tipo === 'dia' ? 'del día' : 'del mes'})`;
      for (const [n, rotulo] of NIVELES) {
        if (!limpio(niveles[n])) continue;
        const v = numero(niveles[n]);
        if (!(v > 0)) return `La meta ${rotulo.toLowerCase()} de ${para} no es un número.`;
        if (v < antes) return `En ${para}, la meta ${rotulo.toLowerCase()} no puede ser menor que la anterior.`;
        antes = v;
        (r[tipo][b] ??= {})[n] = v;
      }
    }
  }
  E.metas = r;
  return null;
}

/** Con la meta baja alcanza: las otras tres salen en la misma proporción que las sugeridas. */
export const escalones = baja => Object.fromEntries(NIVELES.slice(1).map(([n]) => [n, Math.round(baja * SUBE[n])]));

/** Cambia la meta de un solo alcance (`para` vacío es toda la empresa) sin tocar las demás. */
export function ponerMeta(E, tipo, para, niveles) {
  const antes = { dia: { ...E.metas?.dia }, mes: { ...E.metas?.mes } };
  if (!antes[tipo][para] && !NIVELES.some(([n]) => limpio(niveles[n]))) return 'Escribe cuánto quieres vender.';
  return guardarMetas(E, { ...antes, [tipo]: { ...antes[tipo], [para]: niveles } });
}

/** Desde y hasta de cada botón de período, contando desde el día que se mira. */
export function rango(dia, clave, desde = dia, hasta = dia) {
  if (clave === 'ayer') return [masDias(dia, -1), masDias(dia, -1)];
  if (clave === '7') return [masDias(dia, -6), dia];
  if (clave === '30') return [masDias(dia, -29), dia];
  if (clave === 'mes') return [mes(dia) + '-01', dia];
  if (clave === 'pasado') return [mes(dia, -1) + '-01', finDeMes(mes(dia, -1))];
  if (clave === 'rango') return desde <= hasta ? [desde, hasta] : [hasta, desde];
  return [dia, dia];
}
export function metaPeriodo(E, bodegas, clave, desde, hasta) {
  const indice = indiceVentas(E);
  if (clave === 'mes' || clave === 'pasado') return metaDe(E, 'mes', bodegas, desde, indice).baja;
  let s = 0;
  for (let d = desde, i = 0; d <= hasta && i < 366; d = masDias(d, 1), i++) s += metaDe(E, 'dia', bodegas, d, indice).baja;
  return redondo(s);
}

/** Acumulado por hora de un día, y cómo suele repartirse ese día de la semana. `ahora` en horas (13.5 = 1:30 p. m.). */
export function ritmo(E, fecha, bodegas, ahora = 24) {
  const son = new Set(bodegas), antes = new Set(Array.from({ length: 8 }, (_, i) => masDias(fecha, -7 * (i + 1))));
  const real = new Array(24).fill(0), usual = new Array(24).fill(0);
  for (const v of E.ventas) {
    if (v.anulada || !son.has(v.bodega) || !v.hora) continue;
    const h = parseInt(v.hora, 10) % 24;
    if (v.fecha === fecha) real[h] += v.cantidad * v.precio;
    else if (antes.has(v.fecha)) usual[h] += v.cantidad * v.precio;
  }
  const horas = [...Array(24).keys()].filter(h => real[h] || usual[h]);
  const total = usual.reduce((s, n) => s + n, 0);
  // Sin historial no se sabe cómo se reparte el día: se supone parejo de 8 a 6, o más ancho si ya hubo ventas fuera.
  const desde = total ? horas[0] : Math.min(8, horas[0] ?? 8), hasta = total ? horas.at(-1) + 1 : Math.max(18, (horas.at(-1) ?? 17) + 1);
  const r = { desde, hasta, real: [[desde, 0]], esperado: [[desde, 0]], parteAhora: 0 };
  let va = 0, parte = 0;
  for (let h = desde; h < hasta; h++) {
    const esta = total ? usual[h] / total : 1 / (hasta - desde);
    if (ahora >= h) r.parteAhora = parte + esta * Math.min(1, ahora - h);
    va += real[h]; parte += esta;
    if (h < ahora) r.real.push([Math.min(h + 1, Math.max(ahora, h)), redondo(va)]);
    r.esperado.push([h + 1, parte]);
  }
  return r;
}

// ---------- consulta de productos ----------
export const categoriaDe = p => p.campos?.['Categoría'] || p.campos?.['Categoria'] || 'Sin categoría';
export { finDeMes };
const lunes = f => masDias(f, -((new Date(f + 'T00:00:00Z').getUTCDay() + 6) % 7));
export function periodoRapido(hoy, clave) {
  if (clave === 'semana') return [lunes(hoy), hoy];
  if (clave === 'semana-pasada') return [masDias(lunes(hoy), -7), masDias(lunes(hoy), -1)];
  if (clave === 'mes-pasado') return rango(hoy, 'pasado');
  return rango(hoy, 'mes');
}
/** Unidades vendidas de los `productos` elegidos: por producto y por semana de lunes a domingo. */
export function consulta(E, { desde, hasta, bodegas, quien = '', productos }) {
  const son = new Set(bodegas), semanas = [];
  for (let d = desde; d <= hasta && semanas.length < 160; d = masDias(lunes(d), 7)) {
    const domingo = masDias(lunes(d), 6);
    semanas.push({ desde: d, hasta: domingo < hasta ? domingo : hasta, unidades: 0, monto: 0 });
  }
  const filas = new Map(productos.map(p => [p.id, { id: p.id, nombre: p.nombre, categoria: categoriaDe(p), unidades: 0, monto: 0 }]));
  for (const v of E.ventas) {
    const f = filas.get(v.productoId);
    if (!f || v.anulada || v.fecha < desde || v.fecha > hasta || !son.has(v.bodega) || (quien && v.quien !== quien)) continue;
    const s = semanas.find(x => v.fecha <= x.hasta), monto = v.cantidad * v.precio;
    f.unidades += v.cantidad; f.monto += monto;
    if (s) { s.unidades += v.cantidad; s.monto += monto; }
  }
  const porProducto = [...filas.values()].map(f => ({ ...f, unidades: redondo(f.unidades), monto: redondo(f.monto) }))
    .sort((a, b) => b.unidades - a.unidades || a.nombre.localeCompare(b.nombre, 'es'));
  const unidades = redondo(porProducto.reduce((s, f) => s + f.unidades, 0)), dias = Math.round((Date.parse(hasta) - Date.parse(desde)) / 86400000) + 1;
  return { porProducto, porSemana: semanas.map(s => ({ ...s, unidades: redondo(s.unidades), monto: redondo(s.monto) })), unidades,
    monto: redondo(porProducto.reduce((s, f) => s + f.monto, 0)), dias, conVenta: porProducto.filter(f => f.unidades > 0).length,
    porSemanaPromedio: dias > 0 ? redondo(unidades / dias * 7) : 0 };
}

/** CSV para abrir en Excel. Lo que empiece como fórmula se guarda como texto. */
export function aCSV(filas) {
  const celda = v => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return filas.map(f => f.map(celda).join(',')).join('\r\n');
}

const minutos = h => { const [a, b] = String(h || '0:00').split(':'); return (Number(a) % 24) * 60 + Number(b || 0); };
/** Todo lo que pasó en el período, con quién: ventas, movimientos de mercancía y pedidos. Lo último primero. */
export function registro(E, desde, hasta, { bodega = '' } = {}) {
  const dentro = x => x.fecha >= desde && x.fecha <= hasta, lista = [];
  const nombres = new Map([...borrados(E, 'productos'), ...E.productos].map(p => [p.id, p.nombre])), nombre = id => nombres.get(id) ?? '';
  for (const v of E.ventas) if (dentro(v) && (!bodega || v.bodega === bodega))
    lista.push({ fecha: v.fecha, hora: v.hora, quien: v.quien, tipo: v.anulada ? 'anulado' : 'venta', ventaId: v.id, anulada: v.anulada,
      texto: `${v.quien} vendió ${v.cantidad} ${nombre(v.productoId)} en ${v.bodega}`, monto: redondo(v.cantidad * v.precio) });
  for (const m of E.movimientos) if (dentro(m) && (!bodega || m.bodega === bodega) && !['venta', 'pedido'].includes(m.tipo) && !(m.tipo === 'importar' && m.productoId))   // de una importación basta el resumen
    lista.push({ fecha: m.fecha, hora: m.hora, quien: m.quien, tipo: m.tipo === 'anular' ? 'anulado' : m.tipo === 'cobro' ? 'cobro' : m.tipo === 'banco' ? 'banco' : m.tipo === 'config' ? 'config' : m.tipo === 'incidente' ? 'incidente' : m.tipo === 'cotizacion' ? 'cotizacion' : 'movimiento', texto: m.texto });
  for (const o of E.pedidos) if (!bodega || o.bodega === bodega) for (const h of o.historia ?? []) if (dentro(h))
    lista.push({ fecha: h.fecha, hora: h.hora, quien: h.quien, tipo: h.accion === 'canceló' ? 'anulado' : 'pedido',
      texto: `${h.quien} ${h.accion} ${o.tipo === 'consulta' ? 'la consulta' : 'el pedido'} ${o.numero}${h.nota ? ` (${h.nota})` : ''}`.replace('pidió aprobación el', 'pidió aprobación del').replace('pidió aprobación la', 'pidió aprobación de la') });
  // Lo último anotado va arriba, también entre lo que pasó en el mismo minuto.
  return lista.reverse().sort((a, b) => b.fecha.localeCompare(a.fecha) || minutos(b.hora) - minutos(a.hora));
}

// ---------- incidentes: lo que pasa en bodega, con sus fotos ----------
export const TIPOS_INCIDENTE = ['Mercancía dañada', 'Llegó incompleto', 'Llegó equivocado', 'Producto vencido', 'Se perdió o falta',
  'Accidente de una persona', 'Daño en la bodega o equipo', 'Otro'];
// Solo en estos la mercancía está en el inventario y ya no sirve: se puede sacar.
const SE_DESCUENTA = ['Mercancía dañada', 'Producto vencido', 'Se perdió o falta'];
export const sePuedeDescontar = i => i.estado !== 'anulado' && SE_DESCUENTA.includes(i.tipo) && Boolean(i.productoId && i.cantidad) && !i.descontado;
/** Ya no hay nada que atender: se resolvió, o se anuló (falsa alarma o ya no aplica). */
export const cerrado = i => i.estado === 'resuelto' || i.estado === 'anulado';
export const puedeResolver = (E, persona) => ['ajustar', 'plata', 'equipo'].some(p => puede(E, persona, p));

export function reportarIncidente(E, { tipo, bodega, productoId = null, cantidad = '', detalle = '', urgente = false, fotos = [] }, quien = '', cuando = {}) {
  if (!TIPOS_INCIDENTE.includes(tipo)) return { error: 'Elige qué pasó.' };
  if (!E.bodegas.includes(bodega)) return { error: 'Elige la bodega.' };
  const texto = limpio(detalle).slice(0, 600);
  if (!texto && !fotos.length) return { error: 'Describe lo que pasó o toma una foto.' };
  const p = productoId ? buscar(E, productoId) : null;
  let n = null;
  if (p && limpio(cantidad) !== '') {
    n = numero(cantidad);
    if (!(n > 0) || n > TOPE) return { error: 'La cantidad no es un número.' };
    if (sinPedazos(p.unidad, n)) return { error: sinPedazos(p.unidad, n) };
  }
  E.incidentes ??= [];
  const k = 1 + Math.max(0, ...E.incidentes.map(i => Number(i.numero.slice(2))));
  const incidente = { id: 'i' + k, numero: 'I-' + k, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', quien, bodega, tipo, productoId: p?.id ?? null, cantidad: n,
    detalle: texto, urgente: Boolean(urgente), fotos: fotos.slice(0, 4), estado: 'nuevo', descontado: false,
    historia: [{ fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', quien, nota: 'Lo reportó' }] };
  E.incidentes.push(incidente);
  registrar(E, { tipo: 'incidente', productoId: incidente.productoId, bodega, frase: `reportó ${incidente.numero}: ${tipo.toLowerCase()}${p ? ' · ' + p.nombre : ''} en ${bodega}` }, quien, cuando);
  return { incidente };
}

export function cambiarIncidente(E, id, { estado, nota = '', motivo = '', devolver = false }, quien = '', cuando = {}) {
  const i = (E.incidentes ?? []).find(i => i.id === id), que = limpio(nota).slice(0, 200);
  if (!i) return 'Ese reporte ya no está.';
  if (!['nuevo', 'revisando', 'resuelto', 'anulado'].includes(estado)) return 'Ese estado no existe.';
  if (i.estado === 'anulado' && estado !== 'nuevo') return 'Ese reporte está anulado. Vuélvelo a abrir primero.';
  if (estado === 'resuelto' && !que) return 'Escribe qué se hizo.';
  if (estado === 'anulado' && !['falsa', 'otro'].includes(motivo)) return 'Elige por qué se anula.';
  if (estado === 'anulado' && devolver && i.descontado) regresar(E, i, quien, cuando);
  if (estado === 'anulado') registrar(E, { tipo: 'incidente', productoId: i.productoId, bodega: i.bodega, frase: `anuló ${i.numero}${motivo === 'falsa' ? ': falsa alarma' : ''}` }, quien, cuando);
  i.estado = estado;
  if (estado === 'anulado') i.motivo = motivo; else delete i.motivo;
  const paso = { nuevo: 'Lo volvió a abrir', revisando: 'Lo está revisando', resuelto: 'Lo resolvió', anulado: motivo === 'falsa' ? 'Lo marcó como falsa alarma' : 'Lo anuló' }[estado];
  i.historia.push({ fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', quien, nota: que ? `${paso}: ${que}` : paso });
  return null;
}

/** Lo que un reporte anulado había sacado vuelve a su bodega y a sus lotes. */
function regresar(E, i, quien, cuando) {
  const p = buscar(E, i.productoId);
  i.descontado = false;
  if (!p) return;
  cambiar(E, p, i.bodega, i.cantidad, 'entrada', `volvieron ${i.cantidad} ${p.nombre} a ${i.bodega} (${i.numero} anulado)`, quien, cuando, i.sacado ?? []);
  if (i.sacadoEl && p.ultimaSalida === i.sacadoEl)          // esa salida no fue: queda la de antes, o una venta posterior
    p.ultimaSalida = [i.salidaAntes, ...E.ventas.filter(v => v.productoId === p.id && !v.anulada).map(v => v.fecha)].sort().at(-1);
  i.historia.push({ fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', quien, nota: `Devolvió ${i.cantidad} al inventario` });
}

/** Saca del inventario lo que el reporte dice que ya no sirve. Una sola vez. */
export function descontarIncidente(E, id, quien = '', cuando = {}) {
  const i = (E.incidentes ?? []).find(i => i.id === id);
  if (!i || !sePuedeDescontar(i)) return 'Este reporte no tiene nada que sacar.';
  const p = buscar(E, i.productoId), suyos = () => (p?.lotes ?? []).filter(x => x.bodega === i.bodega).map(x => ({ ...x }));
  const antes = suyos(), salidaAntes = p?.ultimaSalida || '';
  const error = mover(E, { tipo: 'salida', productoId: i.productoId, bodega: i.bodega, cantidad: i.cantidad, nota: `${i.numero}: ${i.tipo.toLowerCase()}` }, quien, cuando);
  if (error) return error;
  const quedan = suyos();           // de qué lotes salió, por si el reporte se anula y hay que devolverlo
  i.sacado = antes.map(({ bodega: _, ...x }) => ({ ...x, cantidad: fino(x.cantidad - (quedan.find(q => q.lote === x.lote && q.vence === x.vence)?.cantidad ?? 0)) })).filter(x => x.cantidad > 0);
  Object.assign(i, { salidaAntes, sacadoEl: cuando.fecha ?? '' });
  i.descontado = true;
  i.historia.push({ fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', quien, nota: `Sacó ${i.cantidad} del inventario` });
  return null;
}

/** Recibir un pedido diciendo cuánto llegó de verdad. Si algo no coincide, queda reportado solo. */
export function recibirRevisado(E, o, llegaron, quien = '', cuando = {}) {
  if (!pedidoVivo(o)) return { error: 'Ese pedido ya no está por recibir.' };
  const nuevas = [], distintas = [];
  for (const l of o.lineas) {
    const p = buscar(E, l.productoId), escrito = llegaron[l.productoId], n = limpio(escrito) === '' ? falta(l) : numero(escrito);
    if (n === null || n < 0 || n > TOPE) return { error: `${p.nombre}: la cantidad no es un número.` };
    if (sinPedazos(p.unidad, n)) return { error: `${p.nombre}. ${sinPedazos(p.unidad, n)}` };
    nuevas.push(n);
    if (n !== falta(l)) distintas.push({ p, pedida: falta(l), llego: n });
  }
  if (!nuevas.some(n => n > 0)) return { error: 'Si no llegó nada, no lo recibas: repórtalo.' };
  o.lineas.forEach((l, i) => { if (nuevas[i] !== falta(l)) { l.pedida = l.cantidad; l.cantidad = fino((l.parcial ?? 0) + nuevas[i]); } });
  recibir(E, o, quien, cuando);
  if (!distintas.length) return { incidente: null };
  const { incidente } = reportarIncidente(E, { tipo: distintas.some(d => d.llego < d.pedida) ? 'Llegó incompleto' : 'Llegó equivocado', bodega: o.bodega,
    productoId: distintas.length === 1 ? distintas[0].p.id : null,
    detalle: `Pedido ${o.numero}. ` + distintas.map(d => `${d.p.nombre}: se pidieron ${d.pedida} y llegaron ${d.llego}.`).join(' ') }, quien, cuando);
  return { incidente };
}

/** El producto de un código leído: el QR de su etiqueta o el código de barras de fábrica. */
export function productoDeCodigo(E, texto) {
  const qr = codigoLeido(E, texto);
  if (qr) return E.productos.find(p => p.qr === qr);
  const t = sinTildes(texto);
  return t ? E.productos.find(p => sinTildes(p.codigo) === t) ?? null : null;
}

// ---------- entregas: lo que va en camino a cada bodega ----------
export const puedeAvisar = (E, persona) => puede(E, persona, 'enviar') || puede(E, persona, 'equipo');
/** Quiénes pueden recibir en una bodega. */
export const reciben = (E, bodega) => E.personas.filter(p => puede(E, p, 'mover') && bodegasDe(E, p).includes(bodega));

/** Lo mismo que va a varias bodegas: un aviso para cada una, y cada quien recibe lo suyo. Salen todos o ninguno. */
export function anunciarEntregas(E, { repartos = [], ...comun }, persona, cuando = {}) {
  if (!repartos.length) return { error: 'Agrega lo que va en camino.' };
  for (const soloRevisar of [true, false]) {
    const hechas = [];
    for (const r of repartos) {
      const x = anunciarEntrega(E, { ...comun, de: r.de ?? comun.de, bodega: r.bodega, lineas: r.lineas }, persona, cuando, soloRevisar);
      if (x.error) return { error: x.error };
      hechas.push(x.entrega);
    }
    if (!soloRevisar) return { entregas: hechas };
  }
}

const soloTrasladar = 'Para pasar cosas de una bodega a otra usa «Trasladar», que sí las resta de la que envía.';
export const esBodega = (E, nombre) => E.bodegas.some(b => b.toLowerCase() === String(nombre ?? '').trim().toLowerCase());
export function anunciarEntrega(E, { bodega, de, lineas = [], llega = '', nota = '' }, persona, cuando = {}, soloRevisar = false) {
  if (!puedeAvisar(E, persona)) return { error: 'Tu rango no puede avisar entregas.' };
  if (!E.bodegas.includes(bodega)) return { error: 'Elige la bodega.' };
  const origen = limpio(de).slice(0, 80);
  if (!origen) return { error: 'Escribe de dónde viene.' };
  if (sinTildes(origen) === sinTildes(bodega)) return { error: 'Sale y llega a la misma bodega.' };
  if (esBodega(E, de)) return { error: soloTrasladar };
  const juntas = new Map(), detalles = new Map(), codigos = new Map();
  for (const l of lineas) {
    const p = buscar(E, l.productoId), n = numero(l.cantidad), det = limpio(l.detalle).slice(0, 120);
    if (!p) return { error: 'Elige el producto.' };
    if (!(n > 0) || n > TOPE) return { error: `${p.nombre}: la cantidad no es un número.` };
    if (sinPedazos(p.unidad, n)) return { error: `${p.nombre}. ${sinPedazos(p.unidad, n)}` };
    juntas.set(p.id, fino((juntas.get(p.id) ?? 0) + n));
    const antes = detalles.get(p.id)?.split(' / ') ?? [];
    if (det && !antes.includes(det)) detalles.set(p.id, [...antes, det].join(' / '));
    for (const c of (Array.isArray(l.codigos) ? l.codigos : []).map(c => limpio(c).slice(0, 60)).filter(Boolean)) {
      const lista = codigos.get(p.id) ?? [];
      if (lista.some(x => sinTildes(x) === sinTildes(c))) return { error: `${p.nombre}: el código ${c} está repetido.` };
      codigos.set(p.id, [...lista, c]);
    }
  }
  for (const [id, lista] of codigos) {
    const p = buscar(E, id);
    if (lista.length > 200) return { error: `${p.nombre}: son demasiados códigos para un solo aviso.` };
    if (!aceptaDecimales(p.unidad) && lista.length > juntas.get(id)) return { error: `${p.nombre}: hay más códigos (${lista.length}) que piezas (${juntas.get(id)}).` };
  }
  if (!juntas.size) return { error: 'Agrega lo que va en camino.' };
  if (soloRevisar) return {};
  E.entregas ??= [];
  const k = 1 + Math.max(0, ...E.entregas.map(a => Number(a.numero.slice(2)))), quien = firma(E, persona);
  const entrega = { id: 'e' + k, numero: 'E-' + k, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '', quien, bodega, de: origen, llega: limpio(llega), nota: limpio(nota).slice(0, 300),
    lineas: [...juntas].map(([productoId, cantidad]) => ({ productoId, cantidad, ...(detalles.has(productoId) && { detalle: detalles.get(productoId) }), ...(codigos.has(productoId) && { codigos: codigos.get(productoId) }) })), estado: 'pendiente', vistos: [] };
  E.entregas.push(entrega);
  registrar(E, { tipo: 'aviso', bodega, frase: `avisó ${entrega.numero}: va para ${bodega} desde ${origen}` }, quien, cuando);
  return { entrega };
}

export function recibirEntrega(E, id, llegaron, quien = '', cuando = {}) {
  const a = (E.entregas ?? []).find(a => a.id === id && a.estado === 'pendiente');
  if (!a) return { error: 'Esa entrega ya no está por recibir.' };
  const nuevas = [], distintas = [];
  for (const l of a.lineas) {
    const p = buscar(E, l.productoId), escrito = llegaron[l.productoId], n = limpio(escrito) === '' ? falta(l) : numero(escrito);
    if (n === null || n < 0 || n > TOPE) return { error: `${p.nombre}: la cantidad no es un número.` };
    if (sinPedazos(p.unidad, n)) return { error: `${p.nombre}. ${sinPedazos(p.unidad, n)}` };
    nuevas.push(n);
    if (n !== falta(l)) distintas.push({ p, pedida: falta(l), llego: n });
  }
  if (!nuevas.some(n => n > 0)) return { error: 'Si no llegó nada, no lo recibas: repórtalo.' };
  a.lineas.forEach((l, i) => {
    l.llego = fino((l.parcial ?? 0) + nuevas[i]);
    if (nuevas[i] > 0) cambiar(E, buscar(E, l.productoId), a.bodega, nuevas[i], 'entrada', `recibió ${nuevas[i]} ${buscar(E, l.productoId).nombre} en ${a.bodega} (${a.numero})`, quien, cuando);
  });
  Object.assign(a, { estado: 'recibida', recibio: quien, recibidaEn: cuando.fecha ?? '' });
  if (!distintas.length) return { incidente: null };
  const { incidente } = reportarIncidente(E, { tipo: distintas.some(d => d.llego < d.pedida) ? 'Llegó incompleto' : 'Llegó equivocado', bodega: a.bodega,
    productoId: distintas.length === 1 ? distintas[0].p.id : null,
    detalle: `Entrega ${a.numero} de ${a.de}. ` + distintas.map(d => `${d.p.nombre}: se esperaban ${d.pedida} y llegaron ${d.llego}.`).join(' ') }, quien, cuando);
  return { incidente };
}

export function cancelarEntrega(E, id, quien = '', cuando = {}) {
  const a = (E.entregas ?? []).find(a => a.id === id && a.estado === 'pendiente');
  if (!a) return 'Esa entrega ya no está pendiente.';
  Object.assign(a, { estado: 'cancelada', recibio: quien, recibidaEn: cuando.fecha ?? '' });
  registrar(E, { tipo: 'aviso', bodega: a.bodega, frase: `canceló el aviso ${a.numero}` }, quien, cuando);
  return null;
}

const porLlegar = o => o.tipo !== 'consulta' && ['enviado', 'confirmado'].includes(o.estado);
const paso = (o, ...acciones) => [...(o.historia ?? [])].reverse().find(h => acciones.includes(h.accion));
const linea = (E, productoId, cantidad, detalle, codigos) => { const p = buscar(E, productoId); return { productoId, nombre: p?.nombre ?? 'Producto borrado', cantidad, ...(detalle && { detalle }), ...(codigos && { codigos }) }; };
const proveedorDe = (E, o) => elProveedor(E, o.proveedorId)?.nombre ?? 'proveedor sin nombre';

/** Todo lo que va en camino: pedidos enviados, traslados sin recibir y avisos. Cada uno dice de dónde viene y quién lo mandó. */
export function porRecibir(E, bodegas) {
  const base = (clase, x, bodega, mas) => ({ clase, id: x.id, bodega, quien: '', fecha: '', llega: '', nota: '', vistos: x.vistos ?? [], ...mas });
  return [
    ...(E.entregas ?? []).filter(a => a.estado === 'pendiente').map(a => base('entrega', a, a.bodega, { numero: a.numero, de: a.de, quien: a.quien, fecha: a.fecha, llega: a.llega, nota: a.nota, lineas: a.lineas.filter(l => falta(l) > 0).map(l => linea(E, l.productoId, falta(l), l.detalle, l.codigos)) })),
    ...E.pedidos.filter(porLlegar).map(o => base('pedido', o, o.bodega, { numero: o.numero, de: proveedorDe(E, o), quien: paso(o, 'envió', 'pidió')?.quien ?? '', fecha: paso(o, 'envió', 'pidió')?.fecha ?? '', llega: o.llega ?? '', lineas: o.lineas.filter(l => falta(l) > 0).map(l => linea(E, l.productoId, falta(l))) })),
    ...E.traslados.filter(t => !t.recibido).map(t => base('traslado', t, t.a, { numero: '', de: t.de, quien: t.quien ?? '', fecha: t.fecha ?? '', lineas: [linea(E, t.productoId, falta(t))] })),
  ].filter(x => bodegas.includes(x.bodega));
}

/** Lo que ya llegó (o se canceló), lo último arriba. */
export function recibidas(E, bodegas) {
  const base = (clase, x, bodega, mas) => ({ clase, id: x.id, bodega, quien: '', fecha: '', llega: '', recibio: '', recibidaEn: '', faltas: false, cancelada: false, vistos: [],
    comentario: x.comentario ?? '', fotos: x.fotos ?? [], incidenteId: x.incidenteId ?? '', revisado: x.conforme !== undefined, ...mas });
  return [
    ...(E.entregas ?? []).filter(a => a.estado !== 'pendiente').map(a => base('entrega', a, a.bodega, { numero: a.numero, de: a.de, quien: a.quien, fecha: a.fecha, recibio: a.recibio, recibidaEn: a.recibidaEn,
      cancelada: a.estado === 'cancelada', faltas: a.lineas.some(l => l.llego !== undefined && l.llego !== l.cantidad), lineas: a.lineas.map(l => linea(E, l.productoId, l.llego ?? l.cantidad, l.detalle, l.codigos)) })),
    ...E.pedidos.filter(o => o.estado === 'recibido').map(o => base('pedido', o, o.bodega, { numero: o.numero, de: proveedorDe(E, o), quien: paso(o, 'envió', 'pidió')?.quien ?? '', fecha: paso(o, 'envió', 'pidió')?.fecha ?? '',
      recibio: paso(o, 'recibió')?.quien ?? '', recibidaEn: o.recibidoEn ?? '', faltas: o.lineas.some(l => l.pedida !== undefined), lineas: o.lineas.map(l => linea(E, l.productoId, l.cantidad)) })),
    ...E.traslados.filter(t => t.recibido).map(t => base('traslado', t, t.a, { numero: '', de: t.de, quien: t.quien ?? '', fecha: t.fecha ?? '', recibio: t.recibio ?? '', recibidaEn: t.recibidoEn ?? '', faltas: t.llego !== undefined, lineas: [linea(E, t.productoId, t.llego ?? t.cantidad)] })),
  ].filter(x => bodegas.includes(x.bodega)).sort((a, b) => b.recibidaEn.localeCompare(a.recibidaEn)).slice(0, 40);
}

/** Deja constancia de que alguien de la bodega ya lo vio. Devuelve true si es la primera vez. */
export function marcarVisto(E, clase, id, correo) {
  const x = (clase === 'pedido' ? E.pedidos : clase === 'traslado' ? E.traslados : E.entregas ?? []).find(x => x.id === id);
  if (!x || x.vistos?.includes(correo)) return false;
  (x.vistos ??= []).push(correo);
  return true;
}

/**
 * Recibir con revisión: cuánto llegó, si llegó bien y, si se quiere, comentario y fotos.
 * Si algo no coincide o está mal, queda un reporte con todo junto.
 */
export function recibirConRevision(E, clase, id, { llegaron = {}, estado, tipo = '', detalle = '', fotos = [] }, quien = '', cuando = {}) {
  const x = porRecibir(E, E.bodegas).find(x => x.clase === clase && x.id === id);
  if (!x) return { error: 'Eso ya se recibió.' };
  if (!['bien', 'mal'].includes(estado)) return { error: 'Marca si llegó todo bien o si algo está mal.' };
  const mal = estado === 'mal', texto = limpio(detalle).slice(0, 500);
  if (mal && !TIPOS_INCIDENTE.includes(tipo)) return { error: 'Elige qué está mal.' };
  const escrito = l => llegaron[l.productoId], distinto = x.lineas.some(l => limpio(escrito(l)) !== '' && numero(escrito(l)) !== l.cantidad);
  if (mal && !texto && !fotos.length && !distinto) return { error: 'Describe qué está mal o toma una foto.' };

  let incidente = null, registro;
  if (clase === 'traslado') {
    registro = E.traslados.find(t => t.id === id);
    const l = x.lineas[0], p = buscar(E, l.productoId), n = limpio(escrito(l)) === '' ? l.cantidad : numero(escrito(l));
    if (n === null || n < 0 || n > TOPE) return { error: `${p.nombre}: la cantidad no es un número.` };
    if (sinPedazos(p.unidad, n)) return { error: `${p.nombre}. ${sinPedazos(p.unidad, n)}` };
    if (!(n > 0)) return { error: 'Si no llegó nada, no lo recibas: repórtalo.' };
    const error = recibirTraslado(E, id, quien, cuando, n);
    if (error) return { error };
    if (n !== l.cantidad) incidente = reportarIncidente(E, { tipo: n < l.cantidad ? 'Llegó incompleto' : 'Llegó equivocado', bodega: x.bodega, productoId: p.id,
      detalle: `Traslado desde ${x.de}. ${p.nombre}: se enviaron ${l.cantidad} y llegaron ${n}.` }, quien, cuando).incidente;
  } else {
    const r = clase === 'pedido' ? recibirRevisado(E, E.pedidos.find(o => o.id === id), llegaron, quien, cuando) : recibirEntrega(E, id, llegaron, quien, cuando);
    if (r.error) return r;
    incidente = r.incidente;
    registro = (clase === 'pedido' ? E.pedidos : E.entregas).find(y => y.id === id);
  }

  if (incidente) {
    if (mal) incidente.tipo = tipo;
    Object.assign(incidente, { detalle: [incidente.detalle, texto].filter(Boolean).join(' ').slice(0, 900), fotos: fotos.slice(0, 4) });
  } else if (mal) {
    const origen = clase === 'pedido' ? `Pedido ${x.numero}` : clase === 'traslado' ? `Traslado desde ${x.de}` : `Entrega ${x.numero}`;
    incidente = reportarIncidente(E, { tipo, bodega: x.bodega, productoId: x.lineas.length === 1 ? x.lineas[0].productoId : null, detalle: `${origen}. ${texto}`, fotos }, quien, cuando).incidente;
  }
  Object.assign(registro, { conforme: !incidente, comentario: texto, fotos: fotos.slice(0, 4), incidenteId: incidente?.id ?? '' });
  return { incidente };
}

// ---------- lugar en la bodega y cajas ----------
export const lugarDe = (p, bodega) => p?.lugar?.[bodega] ?? '';
/** Cuántas unidades trae la caja (o paquete, saco…) del producto; 0 si va suelto. */
export const trae = p => p?.empaque?.trae > 1 ? p.empaque.trae : 0;

/** 38 con cajas de 12 es «3 cajas y 2». Vacío si va suelto o no llega a una caja. */
export function enEmpaques(p, n) {
  const t = trae(p);
  const cajas = t ? Math.floor(n / t + 1e-9) : 0;
  if (cajas < 1) return '';
  const sueltas = fino(n - cajas * t);
  return `${cajas.toLocaleString('en-US')} ${plural(cajas, p.empaque.nombre)}${sueltas ? ` y ${sueltas}` : ''}`;
}

/** De cajas y sueltas a unidades, que es como se guarda todo. */
export function aUnidades(p, cajas, sueltas = '') {
  const c = limpio(cajas) === '' ? 0 : numero(cajas), u = limpio(sueltas) === '' ? 0 : numero(sueltas);
  if (c === null || u === null || c < 0 || u < 0) return { error: 'La cantidad no es un número.' };
  if (limpio(cajas) === '' && limpio(sueltas) === '') return { error: 'Escribe cuántos.' };
  const n = fino(c * trae(p) + u);
  const pedazos = sinPedazos(p.unidad, n);
  return pedazos ? { error: pedazos } : { n };
}

export function ponerLugar(E, productoId, bodega, texto, quien = '', cuando = {}) {
  const p = buscar(E, productoId);
  if (!p || !E.bodegas.includes(bodega)) return 'Ese producto no está.';
  const lugar = limpio(texto).slice(0, 40);
  if (lugar === lugarDe(p, bodega)) return null;
  if (lugar) (p.lugar ??= {})[bodega] = lugar; else delete p.lugar[bodega];
  registrar(E, { tipo: 'lugar', productoId, producto: p, bodega, frase: lugar ? `puso ${p.nombre} en ${lugar} (${bodega})` : `quitó el lugar de ${p.nombre} en ${bodega}` }, quien, cuando);
  return null;
}

/** Los lugares que ya se usan en una bodega, para escogerlos sin volver a escribirlos. */
export const lugaresDe = (E, bodega) => [...new Set(E.productos.map(p => lugarDe(p, bodega)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));

/** En el orden en que se camina la bodega; lo que no tiene lugar va al final. */
export const porLugar = (productos, bodega) => [...productos].sort((a, b) =>
  (!lugarDe(a, bodega) - !lugarDe(b, bodega)) || lugarDe(a, bodega).localeCompare(lugarDe(b, bodega), 'es', { numeric: true }) || a.nombre.localeCompare(b.nombre, 'es'));
