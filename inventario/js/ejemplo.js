// Datos de ejemplo de la demostración. Las fechas se calculan desde hoy para que siempre haya algo por atender.
import { completarDinero } from './dinero.js?v=120';
import { completarCotizaciones } from './cotizar.js?v=120';
import { sinFecha, meter, sincronizar } from './lotes.js?v=120';
import { textoPedido, asignarQr } from './logica.js?v=120';
import { completarPos, guardarEmpleado } from './empleados.js?v=120';

const hace = (hoy, n) => new Date(Date.parse(hoy) - n * 86400000).toISOString().slice(0, 10);
const PRECIOS = { p1: .75, p2: 1.35, p3: 7.5, p4: 32, p5: 115, p6: 24.5, p7: 79, p8: 14.5 };

/** Siete meses de ventas y compras inventadas. El azar sale de una semilla: siempre dan lo mismo. */
function historia(hoy, productos, ahora) {
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const elegir = opciones => {                       // [[valor, peso], …]
    let r = azar() * opciones.reduce((s, [, p]) => s + p, 0);
    return (opciones.find(([, p]) => (r -= p) <= 0) ?? opciones.at(-1))[0];
  };
  const vendedores = { Central: [['Carlos', 5], ['Beto', 2], ['Ana', 1]], Este: [['Diana', 6], ['Ana', 1]], Oeste: [['Carlos', 2], ['Diana', 3]] };
  const pesos = { p1: 6, p2: 4, p3: 9, p4: 3, p5: 2, p6: 7, p7: 1, p8: 4 }, cantidades = { p1: 40, p2: 10, p3: 6, p4: 2, p5: 1, p6: 4, p7: 2, p8: 5 };
  const horas = [[8, 2], [9, 5], [10, 8], [11, 9], [12, 5], [13, 3], [14, 6], [15, 8], [16, 7], [17, 3]];
  const dias = [.3, .9, .9, 1, 1.1, 1.5, 1.3];       // domingo … sábado
  const ventas = [];
  const delDia = n => {
    const fecha = hace(hoy, n), hoyDia = new Date(Date.parse(fecha)).getUTCDay();
    const cuantas = Math.round((5 + (210 - n) / 70 + azar() * 3) * dias[hoyDia] * 4);
    const lote = [];
    for (let i = 0; i < cuantas; i++) {
      // PF-88 va lento (sin ventas hace 60 días) y LL-15 está parado (120).
      const posibles = productos.filter(p => !(p.id === 'p4' && n < 60) && !(p.id === 'p7' && n < 120));
      const p = elegir(posibles.map(p => [p, pesos[p.id]]));
      const bodega = elegir(Object.keys(p.stock).map(b => [b, b === 'Central' ? 5 : b === 'Este' ? 3 : 2]));
      lote.push({ fecha, hora: `${elegir(horas)}:${String(Math.floor(azar() * 60)).padStart(2, '0')}`, quien: elegir(vendedores[bodega]), bodega,
        productoId: p.id, cantidad: 1 + Math.floor(azar() * cantidades[p.id]), precio: PRECIOS[p.id], costo: p.costo, anulada: null });
    }
    return lote.sort((a, b) => parseInt(a.hora, 10) - parseInt(b.hora, 10) || a.hora.localeCompare(b.hora));
  };
  for (let n = 210; n >= 1; n--) ventas.push(...delDia(n));
  const minutos = h => { const [a, b] = h.split(':'); return a * 60 + Number(b); };
  if (ahora) ventas.push(...delDia(0).filter(v => minutos(v.hora) <= minutos(ahora)));
  ventas.forEach((v, i) => { v.id = 's' + (i + 1); });

  // Cada mes se repone, por proveedor, lo que se vendió el mes anterior.
  const meses = [...new Set(ventas.map(v => v.fecha.slice(0, 7)))], pedidos = [];
  const hecho = (accion, quien, fecha, hora, nota = '') => ({ accion, quien, fecha, hora, nota });
  const nuevo = (proveedorId, bodega, estado, lineas, historia, extra = {}) => {
    const numero = String(pedidos.length + 1).padStart(4, '0');
    pedidos.push({ id: 'o' + numero, numero, proveedorId, bodega, estado, llega: '', propuesta: null, mensajes: [], lineas, historia, ...extra });
  };
  const linea = (id, cantidad) => ({ productoId: id, cantidad, costo: productos.find(p => p.id === id).costo });
  for (let i = 1; i < meses.length; i++) {
    for (const [proveedorId, dia, bodega, pidio] of [['v1', '06', 'Este', 'Rosa'], ['v2', '12', 'Central', 'Beto']]) {
      const fecha = `${meses[i]}-${dia}`, llego = `${meses[i]}-${String(Number(dia) + 4).padStart(2, '0')}`;
      if (llego >= hoy) continue;
      const vendido = new Map();
      for (const v of ventas) if (v.fecha.startsWith(meses[i - 1]) && productos.find(p => p.id === v.productoId).proveedorId === proveedorId)
        vendido.set(v.productoId, (vendido.get(v.productoId) ?? 0) + v.cantidad);
      if (!vendido.size) continue;
      nuevo(proveedorId, bodega, 'recibido', [...vendido].map(([id, c]) => linea(id, Math.ceil(c / 10) * 10)),
        [hecho('pidió', pidio, fecha, '9:15'), hecho('envió', pidio === 'Rosa' ? 'Ana' : pidio, fecha, '10:40'), hecho('recibió', pidio, llego, '11:20')], { recibidoEn: llego });
    }
  }
  nuevo('v1', 'Oeste', 'cancelado', [linea('p2', 100)],
    [hecho('pidió', 'Beto', hace(hoy, 19), '8:50'), hecho('canceló', 'Ana', hace(hoy, 18), '14:05', 'El proveedor no tenía')]);
  nuevo('v2', 'Central', 'enviado', [linea('p5', 12)],
    [hecho('pidió', 'Beto', hace(hoy, 2), '15:30'), hecho('envió', 'Ana', hace(hoy, 2), '16:10')]);
  return { ventas, pedidos };
}

const CATEGORIAS = { p1: 'Empaque', p2: 'Empaque', p3: 'Filtros', p4: 'Frenos', p5: 'Eléctrico', p6: 'Lubricantes', p7: 'Llantas', p8: 'Lubricantes' };
/** A lo guardado antes de que hubiera categorías se las pone, sin tocar nada más. */
const FICHAS = {
  v1: { contacto: 'Lourdes Chen', telefono: '6000-0101', entrega: 'Lunes y jueves', notas: 'Pedido mínimo de 100 cajas.' },
  v2: { contacto: 'Javier Ortega', telefono: '6000-0202', entrega: 'De lunes a viernes', notas: 'Crédito a 30 días.' },
};

// Sin teléfono a propósito: el recordatorio de la demostración no debe poder llegarle a un desconocido.
const CONTACTOS = {
  'Don Julio': { contacto: 'Julio', correo: 'julio@donjulio.ejemplo', direccion: 'Vía principal, casa 14, Juan Díaz' },
  'Mini Súper La Esquina': { contacto: 'Marta Ríos', correo: 'compras@laesquina.ejemplo', direccion: 'Calle 4 con Avenida Central, San Miguelito' },
  'Taller Los Pinos': { contacto: 'Rubén Castillo', correo: 'taller@lospinos.ejemplo', direccion: 'Galera 7, parque industrial de Tocumen' },
  'Ferretería El Roble': { contacto: 'Nelly Samudio', correo: 'pagos@elroble.ejemplo', direccion: 'Local 3, Plaza El Roble, La Chorrera' },
  'Comercial Norte': { contacto: 'Pedro Vega', correo: 'pedidos@comercialnorte.ejemplo', direccion: 'Avenida Norte, local 22, Las Cumbres' },
};
function completarContactos(E) {
  for (const c of E.clientes) if (c.direccion === undefined) Object.assign(c, { contacto: '', correo: '', direccion: '', ...CONTACTOS[c.nombre] });
}

/** Lo que se agregó después a la demostración: se le pone también a lo que ya estaba guardado. */
/** PIN de la gente inventada: la demostración los muestra en la pantalla del POS para poder probarlo. */
/** Dónde guarda este navegador la demostración: la comparten el panel y el POS. */
export const CLAVE_DEMO = 'enlaza-inventario-demo-3';
export const PINES_DEMO = { 'Rosa Mena': '135790', 'Beto Díaz': '246801', 'Luis Pérez': '369258', 'Carlos Vega': '481516', 'Marta Sol': '592637' };
export const USUARIOS_DEMO = { 'Rosa Mena': 'rosa', 'Beto Díaz': 'beto', 'Luis Pérez': 'luis', 'Carlos Vega': 'carlos', 'Marta Sol': 'marta' };
function completarGente(E) {
  if (E.personas?.[0]?.correo !== 'ana@tuempresa.com') return;
  for (const e of E.empleados ?? []) e.usuario ??= USUARIOS_DEMO[e.nombre];
  if (E.empleados) return;
  completarPos(E);
  for (const [nombre, puesto, rol, bodegas] of [['Rosa Mena', 'Bodeguera', 'pb', ['Este']], ['Beto Díaz', 'Encargado', 'pe', ['Central', 'Este']], ['Luis Pérez', 'Ayudante', 'pc', ['Este']],
    ['Carlos Vega', 'Bodeguero', 'pb', ['Central', 'Oeste']], ['Marta Sol', 'Encargada', 'pe', ['Oeste']]])
    guardarEmpleado(E, E.personas[0], { nombre, puesto, rol, bodegas: bodegas.filter(b => E.bodegas.includes(b)), pin: PINES_DEMO[nombre], usuario: USUARIOS_DEMO[nombre] });
}

export function completar(E) {
  completarGente(E);
  completarPos(E);
  completarCategorias(E);
  completarCorreos(E);
  completarQr(E);
  completarClientes(E);
  completarContactos(E);
  completarLotes(E);
  completarIncidentes(E);
  completarEntregas(E);
  completarLugares(E);
  completarBancos(E);
  completarPresupuestos(E);
  return E;
}

/** Cuentas, gastos y un estado de cuenta inventados, con los últimos días todavía por cerrar. */
function completarBancos(E, hoy = new Date().toLocaleDateString('en-CA')) {
  if (E.bancos) return E;
  completarDinero(E);
  if (E.empresa || !E.productos.some(p => p.id === 'p8')) return E;
  const desde = hace(hoy, 20), anota = (m) => (E.banco.push({ id: 'm' + (E.banco.length + 1), quien: 'Ana', ...m }), E.banco.at(-1));
  E.bancos.push({ id: 'b1', nombre: 'Caja', tipo: 'efectivo', inicial: 350, desde, recibe: ['Efectivo'] },
    { id: 'b2', nombre: 'Banco', tipo: 'banco', inicial: 18500, desde, recibe: ['Transferencia', 'Tarjeta', 'Yappy'] });
  const gasto = (dias, cuentaId, monto, categoria, concepto) => anota({ cuentaId, fecha: hace(hoy, dias), monto: -monto, categoria, origen: 'gasto', concepto });
  gasto(18, 'b2', 600, 'Alquiler', 'Alquiler del local'); gasto(12, 'b2', 940, 'Salarios', 'Quincena'); gasto(9, 'b2', 145.3, 'Luz, agua e internet', 'Luz del mes');
  gasto(6, 'b1', 38, 'Transporte', 'Gasolina de la camioneta'); gasto(4, 'b2', 8.5, 'Comisiones del banco', 'Comisión por manejo');
  // los días pasados ya se cerraron; ayer y hoy quedan para probar
  for (let d = 20; d >= 2; d--) {
    const fecha = hace(hoy, d), fiadas = new Set(E.cuentas.map(c => c.ventaId));
    const total = Math.round(E.ventas.filter(v => v.fecha === fecha && !v.anulada && !fiadas.has(v.id)).reduce((s, v) => s + v.cantidad * (v.precio ?? 0), 0) * 100) / 100;
    if (!total) continue;
    const efectivo = Math.round(total * 55) / 100, resto = Math.round((total - efectivo) * 100) / 100, falta = d === 5 ? 5 : 0;
    anota({ cuentaId: 'b1', fecha, monto: Math.round((efectivo - falta) * 100) / 100, categoria: 'Ventas', origen: 'ventas', ref: fecha, concepto: `Ventas del día · Efectivo` });
    anota({ cuentaId: 'b2', fecha, monto: resto, categoria: 'Ventas', origen: 'ventas', ref: fecha, concepto: `Ventas del día · Yappy y tarjeta` });
    E.cierres[fecha] = { esperado: total, contado: Math.round((total - falta) * 100) / 100, diferencia: -falta, quien: 'Ana', nota: falta ? 'Faltó cambio' : '' };
  }
  // lo recibido se pagó, menos lo último
  const recibidos = E.pedidos.filter(o => o.estado === 'recibido' && o.recibidoEn >= desde).sort((a, b) => a.recibidoEn.localeCompare(b.recibidoEn));
  for (const o of recibidos.slice(0, -2)) {
    const total = Math.round(o.lineas.reduce((s, l) => s + l.cantidad * (l.costo ?? 0), 0) * 100) / 100;
    if (total) anota({ cuentaId: 'b2', fecha: o.recibidoEn, monto: -total, categoria: 'Compra de mercancía', origen: 'pedido', ref: o.id, concepto: `Proveedor · pedido ${o.numero}` });
  }
  // la caja se deposita cada tanto
  const enCaja = () => E.banco.filter(m => m.cuentaId === 'b1').reduce((s, m) => s + m.monto, 350);
  for (const d of [15, 8, 3]) {
    const monto = Math.floor(E.banco.filter(m => m.cuentaId === 'b1' && m.fecha <= hace(hoy, d)).reduce((s, m) => s + m.monto, 350) / 100 - 2) * 100;
    if (!(monto > 0) || monto > enCaja()) continue;
    const comun = { fecha: hace(hoy, d), categoria: 'Traspaso', origen: 'traspaso', ref: 't' + d };
    anota({ ...comun, cuentaId: 'b1', monto: -monto, concepto: 'A Banco' }); anota({ ...comun, cuentaId: 'b2', monto, concepto: 'Depósito de la caja' });
  }
  const linea = (fecha, texto, monto, movId = null) => E.extracto.push({ id: 'x' + (E.extracto.length + 1), cuentaId: 'b2', fecha, texto, monto, movId });
  for (const m of [...E.banco].reverse()) if (m.cuentaId === 'b2' && m.fecha <= hace(hoy, 4)) linea(m.fecha, m.concepto.toUpperCase(), m.monto, m.id);
  linea(hace(hoy, 2), 'COMISION MANEJO DE CUENTA', -5.35); linea(hace(hoy, 2), 'ACH NATURGY ENERGIA ELECTRICA', -62.4); linea(hace(hoy, 1), 'DEPOSITO ACH DE TERCERO', 120);
  return E;
}

/** Tres cotizaciones inventadas: una sin mandar, una enviada y una que se venció. */
function completarPresupuestos(E, hoy = new Date().toLocaleDateString('en-CA')) {
  if (E.cotizaciones) return E;
  completarCotizaciones(E);
  if (E.empresa || E.productos.length < 6 || E.clientes.length < 2) return E;
  const bodega = E.bodegas[0];
  const hacer = (cliente, productos, hace_, dias, extra = {}) => {
    const n = E.cotizaciones.length + 1;
    E.cotizaciones.push({ id: 'z' + n, numero: String(n).padStart(4, '0'), clienteId: cliente.id, bodega, nota: '', fecha: hace(hoy, hace_), validez: dias, vence: hace(hoy, hace_ - dias),
      quien: 'Ana', estado: 'abierta', lineas: productos.map(([i, cantidad]) => ({ productoId: E.productos[i].id, cantidad, precio: E.productos[i].precio })), ...extra });
  };
  hacer(E.clientes[1], [[0, 40], [1, 12]], 20, 15);
  hacer(E.clientes[0], [[2, 6]], 4, 15, { enviada: { quien: 'Ana', fecha: hace(hoy, 4) } });
  hacer(E.clientes.at(-1), [[3, 8], [4, 4], [5, 2]], 0, 8, { nota: 'Incluye entrega en la ciudad.' });
  return E;
}

// Dos productos de la demostración traen lotes: uno vence pronto y del otro ya hay algo vencido.
const LOTES = {
  p8: [['Central', 'L-18', 12, 24], ['Este', 'L-18', 12, 24], ['Este', 'L-21', 150, 36], ['Oeste', 'L-21', 150, 31]],
  p9: [['Central', 'S-31', 20, 40], ['Central', 'S-44', 180, 80], ['Este', 'S-19', -3, 6], ['Este', 'S-31', 20, 34]],
};
const CODIGOS = { p8: 'RF-5', p9: 'SP-24' };
function completarLotes(E, hoy = new Date().toLocaleDateString('en-CA')) {
  for (const p of E.productos) {
    if (p.lotes || CODIGOS[p.id] !== p.codigo) continue;
    p.lotes = [];
    for (const [bodega, lote, dias, cantidad] of LOTES[p.id]) {
      const n = Math.min(cantidad, sinFecha(p, bodega));
      if (n > 0) meter(p, bodega, [{ lote, vence: hace(hoy, -dias), cantidad: n }]);
    }
    sincronizar(p);
  }
  return E;
}

/** Clientes inventados con cuentas por cobrar, y el producto del ejemplo de las 20 cajas. */
function completarClientes(E, hoy = new Date().toLocaleDateString('en-CA')) {
  if (E.clientes) return E;
  const dia = n => hace(hoy, -n);
  if (!E.productos.some(p => p.id === 'p9')) E.productos.push({ id: 'p9', codigo: 'SP-24', nombre: 'Salsa picante (caja de 24)', unidad: 'caja', costo: 19, precio: 30, minimo: 0,
    stock: { Central: 120, Este: 40 }, campos: { 'Categoría': 'Alimentos' }, ultimaSalida: dia(-3), proveedorId: null, qr: 'DEMJ2NS7LP' });
  E.clientes = ['Don Julio', 'Mini Súper La Esquina', 'Taller Los Pinos', 'Ferretería El Roble', 'Comercial Norte'].map((nombre, i) => ({ id: 'c' + (i + 1), nombre, telefono: '' }));
  E.cuentas = [['c1', '0001', 550, -60, '18 cajas de salsa'], ['c1', '0002', 400, -32, '13 cajas de salsa y envío'], ['c2', '0003', 320, -12, '400 cajas medianas y cinta'],
    ['c3', '0004', 184, -5, '8 galones de aceite'], ['c4', '0005', 260, 9, '8 juegos de pastillas']]
    .map(([clienteId, numero, monto, vence, concepto], i) => ({ id: 'f' + (i + 1), clienteId, numero, concepto, bodega: 'Central', monto, fecha: dia(vence - 15), vence: dia(vence), pagado: null }));
  const norte = E.apartados.find(a => a.para === 'Comercial Norte');
  if (norte) Object.assign(norte, { clienteId: 'c5', precio: .75, pago: 'credito', plazo: 15, numero: '0006' });
  return E;
}

/** Los de la demostración llevan siempre el mismo código, para que la etiqueta siga sirviendo al reiniciar. */
function completarQr(E) {
  const demo = { p1: 'CJ-M', p2: 'CI-48', p3: 'FO-212', p4: 'PF-88', p5: 'BT-70', p6: 'AC-20', p7: 'LL-15', p8: 'RF-5' };
  const fijo = { p1: 'DEMA7KQ2MZ', p2: 'DEMB4XH9TR', p3: 'DEMC8PW3NV', p4: 'DEMD5JF6CY', p5: 'DEME2RG7HS', p6: 'DEMF9TB4KQ', p7: 'DEMG3MD8PX', p8: 'DEMH6VC5WJ' };
  for (const p of E.productos) if (demo[p.id] === p.codigo) p.qr ||= fijo[p.id];
  asignarQr(E);
}

function completarCorreos(E) {
  E.correo.copia ??= E.personas[0]?.correo ?? '';
  for (const v of E.proveedores) if (v.contacto === undefined) Object.assign(v, { contacto: '', telefono: '', entrega: '', notas: '', ...FICHAS[v.id] });
  // Los pedidos de ejemplo ya enviados muestran el correo que salió (y, si llegaron, la respuesta).
  for (const o of E.pedidos) {
    const envio = o.historia?.find(h => h.accion === 'envió'), v = E.proveedores.find(v => v.id === o.proveedorId);
    if (o.mensajes.length || !envio || !v) continue;
    o.mensajes.push({ de: envio.quien, fecha: envio.fecha, hora: envio.hora, texto: textoPedido(E, o) });
    if (o.estado !== 'recibido') continue;
    const factura = `Factura-${o.numero}.pdf`;
    o.mensajes.push({ de: 'prov', fecha: o.recibidoEn, hora: '8:05', texto: 'Buen día. Hoy les llega el pedido completo. Les adjunto la factura.',
      adjuntos: [{ nombre: factura, tipo: 'factura', lineas: o.lineas.map(l => ({ nombre: E.productos.find(p => p.id === l.productoId)?.nombre ?? 'Producto', cantidad: l.cantidad, costo: l.costo })) }] });
  }
}

function completarCategorias(E) {
  if (E.campos.includes('Categoría')) return;
  E.campos.unshift('Categoría');
  for (const p of E.productos) if (CATEGORIAS[p.id]) p.campos['Categoría'] ??= CATEGORIAS[p.id];
}

const RANGOS = () => [
  { id: 'r1', nombre: 'Dueño', dueno: true, permisos: [], tope: null },
  { id: 'r2', nombre: 'Encargado', permisos: ['vender', 'mover', 'ajustar', 'corrige', 'productos', 'pedir', 'enviar'], tope: 200 },
  { id: 'r3', nombre: 'Bodeguero', permisos: ['mover', 'corrige'], tope: null },
  { id: 'r4', nombre: 'Solo ver', permisos: [], tope: null },
  { id: 'r5', nombre: 'Vendedor', permisos: ['vender'], tope: null },
];

// Dos reportes de ejemplo, solo para la demostración (no para una empresa de verdad).
function completarIncidentes(E, hoy = new Date().toLocaleDateString('en-CA')) {
  if (E.incidentes) return E;
  E.incidentes = [];
  if (E.empresa || !E.productos.some(p => p.id === 'p8')) return E;
  const uno = (k, dia, hora, quien, bodega, tipo, productoId, cantidad, detalle, estado = 'nuevo') => ({ id: 'i' + k, numero: 'I-' + k, fecha: hace(hoy, dia), hora, quien, bodega, tipo, productoId, cantidad,
    detalle, urgente: false, fotos: [], estado, descontado: false, historia: [{ fecha: hace(hoy, dia), hora, quien, nota: 'Lo reportó' }] });
  E.incidentes.push(uno(1, 2, '15:40', 'Rosa', 'Este', 'Daño en la bodega o equipo', null, null, 'Gotera encima del estante de filtros. Moví las cajas al otro lado.', 'revisando'),
    uno(2, 0, '8:20', 'Beto', 'Central', 'Mercancía dañada', 'p8', 3, 'Tres envases de refrigerante llegaron golpeados y uno gotea.'));
  return E;
}
// Dónde está cada cosa en la demostración y cómo viene empacada.
const LUGARES = {
  p1: ['A-1', ['paquete', 25]], p2: ['A-2', ['caja', 36]], p3: ['B-1', ['caja', 12]], p4: ['B-2'],
  p5: ['C-1'], p6: ['C-3', ['caja', 4]], p7: ['Patio 1'], p8: ['C-2', ['caja', 4]],
};
function completarLugares(E) {
  if (E.conLugares || E.empresa) return E;
  E.conLugares = true;
  for (const p of E.productos) {
    const [lugar, empaque] = LUGARES[p.id] ?? [];
    if (!lugar) continue;
    p.lugar ??= Object.fromEntries(Object.keys(p.stock).map(b => [b, lugar]));
    if (empaque) p.empaque ??= { nombre: empaque[0], trae: empaque[1] };
  }
  return E;
}

function completarEntregas(E, hoy = new Date().toLocaleDateString('en-CA')) {
  if (E.entregas) return E;
  E.entregas = E.empresa || !E.productos.some(p => p.id === 'p8') ? [] : [{ id: 'e1', numero: 'E-1', fecha: hoy, hora: '7:45', quien: 'Ana', bodega: 'Central', de: 'Cartones del Istmo', llega: hoy,
    nota: 'Lo pedí por teléfono. Revisen que las cintas vengan selladas.', lineas: [{ productoId: 'p1', cantidad: 200, detalle: 'Las medianas, reforzadas. Vienen amarradas de 25.' }, { productoId: 'p2', cantidad: 24 }], estado: 'pendiente', vistos: [] }];
  return E;
}
/** Una empresa sin nada todavía: solo su dueño y sus bodegas. */
export function vacio({ empresa, dueno, correo, bodegas }) {
  const alias = empresa.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'miempresa';
  return { empresa, bodegas: [...new Set(bodegas)], campos: ['Categoría'], correo: { modo: 'enlaza', direccion: `${alias}@correo.enlazastudio.com`, copia: correo }, dominio: '',
    rangos: RANGOS(), personas: [{ nombre: dueno, correo, rango: 'r1', bodegas: null }], invitaciones: [], solicitudes: [], proveedores: [], productos: [],
    traslados: [], apartados: [], diferencias: [], movimientos: [], ventas: [], pedidos: [], clientes: [], cuentas: [], incidentes: [], entregas: [] };
}

export function ejemplo(hoy, ahora) {
  const p = (id, codigo, nombre, unidad, costo, minimo, stock, extra = {}) =>
    ({ id, codigo, nombre, unidad, costo, minimo, stock, campos: {}, ultimaSalida: hace(hoy, 5), proveedorId: null, ...extra });
  const mov = (hora, quien, tipo, productoId, bodega, delta, saldo, frase) =>
    ({ fecha: hoy, hora, quien, tipo, productoId, bodega, delta, saldo, texto: `${quien}: ${frase}` });
  const datos = {
    bodegas: ['Central', 'Este', 'Oeste'],
    campos: ['Categoría', 'Marca', 'Modelo'],
    correo: { modo: 'enlaza', direccion: 'tuempresa@correo.enlazastudio.com' },
    dominio: 'tuempresa.com',
    rangos: RANGOS(),
    personas: [
      { nombre: 'Ana Ruiz', correo: 'ana@tuempresa.com', rango: 'r1', bodegas: null },
      { nombre: 'Beto Díaz', correo: 'beto@tuempresa.com', rango: 'r2', bodegas: ['Central'] },
      { nombre: 'Rosa Mena', correo: 'rosa@tuempresa.com', rango: 'r3', bodegas: ['Este'] },
      { nombre: 'Marta Sol', correo: 'marta.sol@gmail.com', rango: 'r4', bodegas: ['Oeste'] },
      { nombre: 'Carlos Vega', correo: 'carlos@tuempresa.com', rango: 'r5', bodegas: ['Central', 'Oeste'] },
      { nombre: 'Diana Ríos', correo: 'diana@tuempresa.com', rango: 'r5', bodegas: ['Este', 'Oeste'] },
    ],
    invitaciones: [],
    solicitudes: [{ nombre: 'Luis Pérez', correo: 'luis@tuempresa.com' }],
    proveedores: [
      { id: 'v1', nombre: 'Cartones del Istmo', correo: 'ventas@cartonesdelistmo.example', dias: 3 },
      { id: 'v2', nombre: 'Repuestos Pacífico', correo: 'pedidos@repuestospacifico.example', dias: 6 },
    ],
    productos: [
      p('p1', 'CJ-M', 'Caja mediana', 'unidad', 0.45, 50, { Central: 420, Este: 180, Oeste: 15 }, { proveedorId: 'v1' }),
      p('p2', 'CI-48', 'Cinta de empaque', 'rollo', 0.75, 20, { Central: 90, Este: 44, Oeste: 12 }, { proveedorId: 'v1' }),
      p('p3', 'FO-212', 'Filtro de aceite FO-212', 'unidad', 4.25, 40, { Central: 160, Este: 190, Oeste: 70 }, { proveedorId: 'v2', campos: { Marca: 'Toyota', Modelo: 'Hilux' } }),
      p('p4', 'PF-88', 'Pastillas de freno PF-88', 'juego', 18.5, 15, { Central: 135, Este: 82, Oeste: 60 }, { proveedorId: 'v2', campos: { Marca: 'Nissan', Modelo: 'Frontier' }, ultimaSalida: hace(hoy, 60) }),
      p('p5', 'BT-70', 'Batería 12 V 70 Ah', 'unidad', 78, 4, { Central: 38, Este: 21, Oeste: 9 }, { proveedorId: 'v2' }),
      p('p6', 'AC-20', 'Aceite 20W-50 (galón)', 'galón', 16.8, 30, { Central: 240, Este: 130, Oeste: 88 }, { proveedorId: 'v2' }),
      p('p7', 'LL-15', 'Llanta rin 15', 'unidad', 52, 8, { Central: 76, Este: 28 }, { ultimaSalida: hace(hoy, 120) }),
      p('p8', 'RF-5', 'Refrigerante 5 L', 'envase', 9.4, 25, { Central: 24, Este: 60, Oeste: 31 }, { proveedorId: 'v2', vence: hace(hoy, -12), lote: 'L-18' }),
    ],
    traslados: [{ id: 't1', productoId: 'p5', de: 'Central', a: 'Este', cantidad: 10, recibido: false }],
    apartados: [{ id: 'a1', productoId: 'p1', bodega: 'Este', cantidad: 100, para: 'Comercial Norte', quien: 'Rosa' }],
    diferencias: [{ productoId: 'p3', bodega: 'Este', contado: 187, sistema: 190 }],
    movimientos: [
      mov('9:10', 'Beto', 'entrada', 'p3', 'Central', 40, 160, 'entraron 40 Filtro de aceite FO-212 en Central'),
      mov('10:25', 'Rosa', 'apartar', 'p1', 'Este', 0, 180, 'apartó 100 Caja mediana para Comercial Norte'),
      mov('11:02', 'Beto', 'traslado', 'p5', 'Central', -10, 38, 'envió 10 Batería 12 V 70 Ah de Central a Este'),
    ],
  };
  for (const p of datos.productos) p.precio = PRECIOS[p.id];
  for (const x of datos.productos) x.campos = { 'Categoría': CATEGORIAS[x.id], ...x.campos };
  return completarLotes(completarClientes(Object.assign(datos, historia(hoy, datos.productos, ahora)), hoy), hoy);
}
