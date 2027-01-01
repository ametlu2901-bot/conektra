// Lo que te deben: los pedidos de tus clientes y sus cuentas por cobrar. Sin pantalla, para poder probarlo.
import * as L from './logica.js?v=120';

const redondo = n => Math.round(n * 100) / 100;
export const plata = n => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const clienteDe = (E, id) => E.clientes.find(c => c.id === id);
export const buscarCliente = (E, nombre) => {
  const t = L.paraBuscar(nombre);
  return t ? E.clientes.find(c => L.paraBuscar(c.nombre) === t) : undefined;
};

export const METODOS = ['Efectivo', 'Transferencia', 'Yappy', 'Tarjeta'];
/** Los pagos de una cuenta. Las que se marcaron pagadas antes de haber abonos cuentan como un solo pago. */
const todosLosAbonos = c => c.abonos ?? (c.pagado ? [{ id: c.id, monto: c.monto, metodo: '', nota: '', ...c.pagado }] : []);
export const abonosDe = c => todosLosAbonos(c).filter(a => !a.anulado);
/** Lo que falta por entrar de una cuenta. */
export const saldo = c => c.pagado ? 0 : redondo(c.monto - abonosDe(c).reduce((s, a) => s + a.monto, 0));

/** Lo que un cliente tiene sin pagar. Está vencido desde el día siguiente a su fecha. */
export function deuda(E, clienteId, hoy) {
  const cuentas = E.cuentas.filter(c => c.clienteId === clienteId && !c.pagado && !c.anulada).sort((a, b) => a.vence.localeCompare(b.vence));
  const vencidas = cuentas.filter(c => c.vence < hoy), porVencer = cuentas.filter(c => c.vence >= hoy);
  const suma = lista => redondo(lista.reduce((s, c) => s + saldo(c), 0));
  return { cuentas, vencidas, porVencer, vencido: suma(vencidas), pendiente: suma(cuentas), dias: vencidas.length ? L.dias(vencidas[0].vence, hoy) : 0 };
}

/** «A quién cobrar primero»: del más atrasado al más reciente; después, los que todavía no vencen. */
export function aQuienCobrar(E, hoy) {
  return E.clientes.map(c => ({ cliente: c, ...deuda(E, c.id, hoy) })).filter(x => x.cuentas.length)
    .sort((a, b) => b.dias - a.dias || b.vencido - a.vencido || a.cuentas[0].vence.localeCompare(b.cuentas[0].vence));
}

export const porDespachar = E => E.apartados.filter(a => a.clienteId);

/** El pedido de un cliente queda apartado hasta que sale. Si es a crédito, la cuenta nace al despachar. */
export function anotarEncargo(E, { cliente, telefono = '', correo = '', productoId, bodega, cantidad, precio, pago, plazo }, quien = '', cuando = {}) {
  const nombre = String(cliente ?? '').trim().slice(0, 80);
  if (!nombre) return { error: 'Escribe quién pide.' };
  if (!productoId) return { error: 'Elige el producto.' };
  const vale = L.numero(precio);
  if (!(vale > 0)) return { error: 'Escribe el precio de cada uno.' };
  const ya = buscarCliente(E, nombre), suCorreo = String(correo).trim().slice(0, 80);
  if (!ya && correoMalo(suCorreo)) return { error: 'Revisa el correo.' };
  const error = L.mover(E, { tipo: 'apartar', productoId, bodega, cantidad, nota: ya?.nombre ?? nombre }, quien, cuando);
  if (error) return { error };
  const c = ya ?? { id: siguienteCliente(E), nombre, telefono: String(telefono).trim().slice(0, 30), ...(suCorreo && { correo: suCorreo }) };
  if (!ya) E.clientes.push(c);
  const numero = Math.max(0, ...[...E.cuentas, ...porDespachar(E)].map(x => Number(x.numero) || 0)) + 1;
  const apartado = E.apartados.at(-1);
  Object.assign(apartado, { clienteId: c.id, precio: vale, pago: pago === 'contado' ? 'contado' : 'credito', plazo: Number(plazo) || 15, numero: String(numero).padStart(4, '0') });
  return { apartado };
}

/** Sin monto se anota todo lo que falta; con menos, queda como abono. */
export function marcarPago(E, cuentaId, quien = '', cuando = {}, { monto, metodo = '', nota = '' } = {}) {
  const c = E.cuentas.find(c => c.id === cuentaId && !c.pagado && !c.anulada);
  if (!c) return 'Esa cuenta ya no está pendiente.';
  const falta = saldo(c), entra = monto === undefined ? falta : redondo(L.numero(monto) ?? 0);
  if (!(entra > 0)) return 'Escribe cuánto entró.';
  if (entra > falta) return `De ese pedido solo faltan ${plata(falta)}.`;
  const previos = todosLosAbonos(c), n = 1 + Math.max(0, ...previos.map(a => Number(a.id.split('.')[1]) || 0));
  const abono = { id: `${c.id}.${n}`, monto: entra, metodo: METODOS.includes(metodo) ? metodo : '', nota: String(nota).trim().slice(0, 120), quien, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '' };
  c.abonos = [...previos, abono];
  if (entra === falta) c.pagado = { quien, fecha: abono.fecha, hora: abono.hora };
  delete clienteDe(E, c.clienteId).respuesta;   // lo que contestó ya quedó atrás
  const como = `${abono.metodo ? `, ${abono.metodo}` : ''}${abono.nota ? ` («${abono.nota}»)` : ''}`;
  L.registrar(E, { tipo: 'cobro', bodega: c.bodega, frase: `anotó que entró ${plata(entra)} de ${clienteDe(E, c.clienteId).nombre} (${c.pagado ? '' : 'abono al '}pedido ${c.numero}${como}${c.pagado ? '' : `; faltan ${plata(saldo(c))}`})` }, quien, cuando);
  return null;
}

/** Quita un pago anotado; sin decir cuál, el último. */
export function deshacerPago(E, cuentaId, quien = '', cuando = {}, abonoId = '') {
  const c = E.cuentas.find(c => c.id === cuentaId && !c.anulada);
  const pagos = c ? abonosDe(c) : [], abono = abonoId ? pagos.find(a => a.id === abonoId) : pagos.at(-1);
  if (!abono) return 'Ese pago ya no está.';
  // no se borra: queda escrito quién lo deshizo y cuándo
  c.abonos = todosLosAbonos(c).map(a => a.id === abono.id ? { ...a, anulado: { quien, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '' } } : a);
  c.pagado = null;
  L.registrar(E, { tipo: 'cobro', bodega: c.bodega, frase: `deshizo el pago de ${plata(abono.monto)} de ${clienteDe(E, c.clienteId).nombre} (pedido ${c.numero})` }, quien, cuando);
  return null;
}

const enOrden = x => `${x.fecha} ${String(x.hora).padStart(5, '0')}`;
/** Los últimos pagos que entraron, del más nuevo al más viejo. */
export const pagosRecientes = (E, cuantos) => E.cuentas.flatMap(cuenta => abonosDe(cuenta).map(abono => ({ cuenta, abono })))
  .reverse().sort((a, b) => enOrden(b.abono).localeCompare(enOrden(a.abono))).slice(0, cuantos);

/** El recordatorio ya escrito. Lo envía la persona: aquí nada sale solo. */
export function mensajeCobro(E, clienteId, hoy) {
  const d = deuda(E, clienteId, hoy);
  const lineas = d.vencidas.map(c => `· Pedido ${c.numero} (${c.concepto}): ${plata(saldo(c))}${saldo(c) < c.monto ? ` de ${plata(c.monto)}` : ''}, venció el ${L.fechaLegible(c.vence, hoy)}`);
  return `Buen día, ${clienteDe(E, clienteId).nombre}. Le recordamos que tiene ${plata(d.vencido)} vencidos:\n${lineas.join('\n')}\n¿Nos confirma cuándo puede pagarlo? Gracias.`;
}

/** Deja anotado que se abrió el recordatorio, para no cobrarle dos veces el mismo día. */
export function anotarAviso(E, clienteId, quien = '', cuando = {}) {
  const c = clienteDe(E, clienteId);
  if (c.aviso?.fecha !== cuando.fecha) L.registrar(E, { tipo: 'cobro', frase: `abrió el recordatorio de cobro para ${c.nombre} (${plata(deuda(E, clienteId, cuando.fecha).vencido)} vencidos)` }, quien, cuando);
  if (c.aviso?.fecha !== cuando.fecha) guardarGestion(c, 'Se le abrió el recordatorio', quien, cuando);
  c.aviso = { quien, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '' };
}

const guardarGestion = (cliente, texto, quien, cuando) => {
  cliente.gestiones = [...(cliente.gestiones ?? []), { texto, quien, fecha: cuando.fecha ?? '', hora: cuando.hora ?? '' }].slice(-30);
};

export const RESPUESTAS = { promesa: 'Quedó en pagar', silencio: 'No contestó', reclamo: 'No está de acuerdo' };
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Lo que contestó sigue valiendo mientras deba alguno de los pedidos de los que habló. */
export const respuestaDe = (cliente, d) => d.cuentas.some(c => cliente.respuesta?.cuentas.includes(c.id)) ? cliente.respuesta : null;

/** Dónde va en la lista: se le cobra hoy, quedó para otro día, hay que aclarar algo o todavía no vence. */
export function turno(cliente, d, hoy) {
  if (!d.vencido) return 'porvencer';
  const r = respuestaDe(cliente, d);
  if (r?.tipo === 'reclamo') return 'aclarar';
  return r && r.fecha > hoy ? 'espera' : 'hoy';
}

const incumplida = (x, hoy) => x.respuesta?.tipo === 'promesa' && x.respuesta.fecha < hoy;
/** La lista de hoy: primero quien no cumplió, después del más atrasado al más reciente. */
export function cobrosDeHoy(E, hoy) {
  const grupos = { hoy: [], aclarar: [], espera: [], porvencer: [] };
  for (const x of aQuienCobrar(E, hoy)) {
    const fila = { ...x, respuesta: respuestaDe(x.cliente, x) };
    grupos[turno(x.cliente, x, hoy)].push(fila);
  }
  grupos.hoy.sort((a, b) => incumplida(b, hoy) - incumplida(a, hoy));
  grupos.espera.sort((a, b) => a.respuesta.fecha.localeCompare(b.respuesta.fecha));
  return grupos;
}

/** Anota qué contestó. Con una promesa sale de la lista hasta ese día; si no contestó, hasta mañana. */
export function anotarRespuesta(E, clienteId, { tipo, fecha = '', nota = '' }, quien = '', cuando = {}) {
  const c = clienteDe(E, clienteId), d = deuda(E, clienteId, cuando.fecha);
  if (tipo === 'quitar') {
    if (!c.respuesta) return null;
    delete c.respuesta;
    guardarGestion(c, 'Volvió a la lista de hoy', quien, cuando);
    return null;
  }
  if (!d.vencido) return 'Ese cliente no tiene nada vencido.';
  if (!Object.hasOwn(RESPUESTAS, tipo)) return 'Elige qué te contestó.';
  const texto = String(nota).trim().slice(0, 120);
  if (tipo === 'reclamo' && !texto) return 'Escribe con qué no está de acuerdo.';
  let dia = '';
  if (tipo === 'silencio') dia = new Date(Date.parse(cuando.fecha) + 864e5).toISOString().slice(0, 10);
  if (tipo === 'promesa') {
    const faltan = FECHA.test(fecha) ? L.dias(cuando.fecha, fecha) : NaN;
    if (!(faltan >= 0 && faltan <= 90)) return 'Elige un día de hoy en adelante, hasta 90 días.';
    dia = fecha;
  }
  c.respuesta = { tipo, fecha: dia, nota: texto, quien, anotada: cuando.fecha ?? '', cuentas: d.cuentas.map(x => x.id) };
  const frase = tipo === 'promesa' ? `Quedó en pagar el ${L.fechaLegible(dia, cuando.fecha)}` : RESPUESTAS[tipo];
  const completa = `${frase}${texto ? `: «${texto}»` : ''}`;
  guardarGestion(c, completa, quien, cuando);
  L.registrar(E, { tipo: 'cobro', frase: `anotó de ${c.nombre}: ${completa}` }, quien, cuando);
  return null;
}

/** Todo lo que ha pasado al cobrarle, de lo más nuevo a lo más viejo: avisos, respuestas y pagos. */
export function gestionesDe(E, clienteId) {
  const pagos = E.cuentas.filter(c => c.clienteId === clienteId).flatMap(c => abonosDe(c).map(a =>
    ({ texto: `Entró ${plata(a.monto)} del pedido ${c.numero}${a.metodo ? ` · ${a.metodo}` : ''}`, quien: a.quien, fecha: a.fecha, hora: a.hora })));
  return [...(clienteDe(E, clienteId).gestiones ?? []), ...pagos].reverse().sort((a, b) => enOrden(b).localeCompare(enOrden(a)));
}

export function textoAviso(cliente, hoy) {
  if (!cliente.aviso) return 'Sin avisos aún';
  const d = L.dias(cliente.aviso.fecha, hoy);
  return `Avisado ${d < 1 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`}${cliente.aviso.quien ? ` por ${cliente.aviso.quien}` : ''}`;
}

/** Todo lo que ha pedido un cliente: primero lo que falta despachar, después del más nuevo al más viejo. */
export function historialDe(E, clienteId, hoy) {
  const esperando = porDespachar(E).filter(a => a.clienteId === clienteId)
    .map(a => ({ numero: a.numero, concepto: `${a.cantidad} ${L.elProducto(E, a.productoId)?.nombre ?? 'Producto borrado'}`, monto: redondo(a.cantidad * a.precio), fecha: '', estado: 'despachar' }));
  const fiados = E.cuentas.filter(c => c.clienteId === clienteId)
    .map(c => ({ numero: c.numero, concepto: c.concepto, monto: c.monto, fecha: c.fecha, estado: c.anulada ? 'anulado' : c.pagado ? 'pagado' : c.vence < hoy ? 'vencido' : 'porvencer', cuenta: c }));
  const contado = E.ventas.filter(v => v.clienteId === clienteId && !E.cuentas.some(c => c.ventaId === v.id))
    .map(v => ({ numero: v.numero, concepto: `${v.cantidad} ${L.elProducto(E, v.productoId)?.nombre ?? 'Producto borrado'}`, monto: redondo(v.cantidad * v.precio), fecha: v.fecha, estado: v.anulada ? 'anulado' : 'contado' }));
  return [...esperando, ...[...fiados, ...contado].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.numero.localeCompare(a.numero))];
}

const DATOS = [['contacto', 60], ['telefono', 30], ['correo', 80], ['direccion', 140]];
const correoMalo = correo => !!correo && !/^\S+@\S+\.\S+$/.test(correo);
const siguienteCliente = E => 'c' + (1 + Math.max(0, ...E.clientes.map(c => Number(c.id.slice(1)))));
/** Crear un cliente antes de que pida nada, con su WhatsApp y su correo para escribirle. */
export function nuevoCliente(E, datos) {
  const [nombre, telefono, correo] = [['nombre', 80], ['telefono', 30], ['correo', 80]].map(([k, largo]) => String(datos[k] ?? '').trim().slice(0, largo));
  if (!nombre) return { error: 'Escribe el nombre del cliente.' };
  if (buscarCliente(E, nombre)) return { error: 'Ya tienes un cliente con ese nombre.' };
  if (correoMalo(correo)) return { error: 'Revisa el correo.' };
  const c = { id: siguienteCliente(E), nombre, telefono, correo };
  E.clientes.push(c);
  return { id: c.id };
}
export function editarCliente(E, clienteId, datos) {
  const c = clienteDe(E, clienteId), correo = String(datos.correo ?? '').trim();
  if (correoMalo(correo)) return 'Revisa el correo.';
  for (const [campo, largo] of DATOS) c[campo] = String(datos[campo] ?? '').trim().slice(0, largo);
  return null;
}
