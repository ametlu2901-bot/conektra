// Cotizaciones: lo que se le ofrece a un cliente. No aparta ni descuenta nada hasta que se pasa a venta.
// Sin pantalla: lo usan la app, el servidor y las pruebas.
import * as L from './logica.js?v=115';
import * as C from './cobros.js?v=115';

export const VALIDEZ = [3, 8, 15, 30];
const c2 = n => Math.round(n * 100) / 100;
const masDias = (fecha, n) => new Date(Date.parse(fecha) + n * 86400000).toISOString().slice(0, 10);

export function completarCotizaciones(E) { E.cotizaciones ??= []; return E; }
export const total = q => c2(q.lineas.reduce((s, l) => s + c2(l.cantidad * l.precio), 0));
export const estadoDe = (q, hoy) => q.estado === 'abierta' && q.vence < hoy ? 'vencida' : q.estado;
const orden = { abierta: 0, vencida: 1, apartada: 2, vendida: 2, perdida: 2 };
/** Primero las que esperan respuesta (la que antes vence), después las vencidas y al final las cerradas. */
export const enOrden = (lista, hoy) => [...lista].sort((a, b) => {
  const ea = estadoDe(a, hoy), eb = estadoDe(b, hoy);
  return orden[ea] - orden[eb] || (ea === 'abierta' ? a.vence.localeCompare(b.vence) : b.numero.localeCompare(a.numero));
});

export function guardarCotizacion(E, { id, cliente, telefono = '', bodega, lineas = [], validez, nota = '' }, quien = '', cuando = {}) {
  const ya = id ? E.cotizaciones.find(q => q.id === id && q.estado === 'abierta') : null;
  if (id && !ya) return { error: 'Esa cotización ya se cerró.' };
  const nombre = String(cliente ?? '').trim().slice(0, 80);
  if (!nombre) return { error: 'Escribe para quién es.' };
  if (!E.bodegas.includes(bodega)) return { error: 'Elige de qué bodega saldría.' };
  const listas = [];
  for (const l of lineas) {
    const p = E.productos.find(p => p.id === l.productoId), n = L.numero(l.cantidad), precio = L.numero(l.precio);
    if (!p) return { error: 'Elige el producto de cada línea.' };
    if (!(n > 0) || n > 1e7) return { error: `Escribe cuántos de ${p.nombre}.` };
    if (L.sinPedazos(p.unidad, n)) return { error: `${p.nombre}: ${L.sinPedazos(p.unidad, n)}` };
    if (!(precio > 0) || precio > 1e7) return { error: `Escribe el precio de ${p.nombre}.` };
    listas.push({ productoId: p.id, cantidad: n, precio: c2(precio) });
  }
  if (!listas.length) return { error: 'Agrega al menos un producto.' };
  let c = C.buscarCliente(E, nombre);
  const tel = String(telefono).trim().slice(0, 30);
  if (!c) E.clientes.push(c = { id: 'c' + (1 + Math.max(0, ...E.clientes.map(c => Number(c.id.slice(1))))), nombre, telefono: tel });
  else if (tel && !c.telefono) c.telefono = tel;
  const dias = VALIDEZ.includes(Number(validez)) ? Number(validez) : 15;
  const datos = { clienteId: c.id, bodega, lineas: listas, nota: String(nota).trim().slice(0, 300), fecha: cuando.fecha, validez: dias, vence: masDias(cuando.fecha, dias), quien };
  let q = ya;
  if (q) Object.assign(q, datos, { enviada: null });
  else {
    const n = 1 + Math.max(0, ...E.cotizaciones.map(q => Number(q.numero) || 0));
    E.cotizaciones.push(q = { id: 'z' + n, numero: String(n).padStart(4, '0'), estado: 'abierta', ...datos });
  }
  L.registrar(E, { tipo: 'cotizacion', bodega, frase: `${ya ? 'cambió' : 'hizo'} la cotización ${q.numero} para ${c.nombre} (${C.plata(total(q))})` }, quien, cuando);
  return { id: q.id, numero: q.numero };
}

export function descartarCotizacion(E, id, quien = '', cuando = {}) {
  const q = E.cotizaciones.find(q => q.id === id && q.estado === 'abierta');
  if (!q) return 'Esa cotización ya se cerró.';
  q.estado = 'perdida';
  q.cerrada = { quien, fecha: cuando.fecha ?? '' };
  L.registrar(E, { tipo: 'cotizacion', bodega: q.bodega, frase: `cerró sin venta la cotización ${q.numero} de ${C.clienteDe(E, q.clienteId).nombre}` }, quien, cuando);
  return null;
}

/** Deja anotado que se abrió WhatsApp con ella, para saber cuáles faltan por mandar. */
export function marcarEnviada(E, id, quien = '', cuando = {}) {
  const q = E.cotizaciones.find(q => q.id === id);
  if (!q) return 'Esa cotización ya no está.';
  q.enviada = { quien, fecha: cuando.fecha ?? '' };
  return null;
}

/** Pasa a venta con los precios cotizados. O entra completa o no cambia nada. */
export function venderCotizacion(E, id, { entregar, pago, plazo }, quien = '', cuando = {}) {
  const q = E.cotizaciones.find(q => q.id === id && q.estado === 'abierta');
  if (!q) return { error: 'Esa cotización ya se cerró.' };
  const copia = structuredClone(E), cliente = C.clienteDe(E, q.clienteId).nombre;
  let numero = '';
  for (const l of q.lineas) {
    const p = copia.productos.find(p => p.id === l.productoId);
    if (!p) return { error: 'Un producto de la cotización ya no existe. Cámbiala.' };
    const r = C.anotarEncargo(copia, { cliente, productoId: l.productoId, bodega: q.bodega, cantidad: l.cantidad, precio: l.precio, pago, plazo }, quien, cuando);
    if (r.error) return { error: `${p.nombre}: ${r.error}` };
    numero ||= r.apartado.numero;
    r.apartado.numero = numero;                       // una sola cotización, un solo número de pedido
    if (!entregar) continue;
    const error = L.entregarApartado(copia, r.apartado.id, quien, cuando);
    if (error) return { error: `${p.nombre}: ${error}` };
  }
  Object.assign(copia.cotizaciones.find(x => x.id === id), { estado: entregar ? 'vendida' : 'apartada', pedido: numero, cerrada: { quien, fecha: cuando.fecha ?? '' } });
  L.registrar(copia, { tipo: 'cotizacion', bodega: q.bodega, frase: `pasó a venta la cotización ${q.numero} de ${cliente} (${C.plata(total(q))})` }, quien, cuando);
  Object.assign(E, copia);
  return { numero };
}

/** El mensaje ya escrito para WhatsApp. Lo envía la persona. */
export function mensajeCotizacion(E, q, hoy) {
  const lineas = q.lineas.map(l => `· ${l.cantidad} ${E.productos.find(p => p.id === l.productoId)?.nombre ?? 'Producto'} × ${C.plata(l.precio)} = ${C.plata(l.cantidad * l.precio)}`);
  return `Buen día, ${C.clienteDe(E, q.clienteId).nombre}. ${E.empresa ? `De parte de ${E.empresa}, le` : 'Le'} comparto la cotización ${q.numero}:\n${lineas.join('\n')}\nTotal: ${C.plata(total(q))}\nVálida hasta el ${L.fechaLegible(q.vence, hoy)}.${q.nota ? `\n${q.nota}` : ''}`;
}
