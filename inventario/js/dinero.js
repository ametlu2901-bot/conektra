// El dinero del negocio: cuentas, lo que entra y sale, la caja del día, lo que se debe y el cuadre con el banco.
// Sin pantalla: lo usan la app, el servidor y las pruebas.
import * as L from './logica.js?v=113';
import * as C from './cobros.js?v=113';

export const TIPOS_CUENTA = { banco: 'Cuenta de banco', efectivo: 'Caja (efectivo)', yappy: 'Yappy', tarjeta: 'Tarjeta' };
export const GASTOS = ['Alquiler', 'Salarios', 'Luz, agua e internet', 'Transporte', 'Comisiones del banco', 'Impuestos', 'Mantenimiento', 'Otros gastos', 'Compra de mercancía', 'Retiro del dueño', 'Devolución a cliente'];
export const ENTRADAS = ['Otro ingreso', 'Aporte del dueño', 'Préstamo recibido'];
// Salen del banco, pero no son gasto del negocio: la mercancía ya cuenta al venderse, el retiro es ganancia repartida
// y lo que se devuelve es de una venta anulada, que ya no está en lo vendido.
const NO_ES_GASTO = new Set(['Compra de mercancía', 'Retiro del dueño', 'Devolución a cliente']);

const c2 = n => Math.round((Number(n) || 0) * 100) / 100;
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const fechaBuena = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const siguiente = (lista, letra) => letra + (1 + Math.max(0, ...lista.map(x => Number(String(x.id).slice(1)) || 0)));
const plata = n => '$' + c2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const anotar = (E, frase, quien, cuando) => L.registrar(E, { tipo: 'banco', frase }, quien, cuando);

export function completarDinero(E) {
  E.bancos ??= []; E.banco ??= []; E.extracto ??= []; E.cierres ??= {}; E.reglasBanco ??= [];
  L.completarRangos(E);
  return E;
}
/** El banco es de toda la empresa: lo ve quien ve dinero y no está limitado a unas bodegas. */
export const veBanco = (E, persona) => L.puede(E, persona, 'plata') && !persona.bodegas;

export const cuenta = (E, id) => E.bancos.find(c => c.id === id);
export const cuentaPara = (E, metodo) => E.bancos.find(c => c.recibe.includes(metodo));
const inicio = E => E.bancos.map(c => c.desde).sort()[0] ?? '';

// ---------- movimientos y saldos ----------
/** Lo anotado a mano más los cobros a clientes, que entran solos en la cuenta que recibe esa forma de pago. */
export function movimientos(E) {
  const lista = E.banco.filter(m => !m.anulado);
  for (const c of E.cuentas) {                 // aunque se anule la venta, lo que ya entró sigue en la cuenta
    for (const a of C.abonosDe(c)) {
      const donde = cuentaPara(E, a.metodo || 'Efectivo');
      if (donde) lista.push({ id: 'a:' + a.id, cuentaId: donde.id, fecha: a.fecha, monto: a.monto, quien: a.quien, origen: 'cobro', categoria: 'Cobro de cliente',
        concepto: `${C.clienteDe(E, c.clienteId)?.nombre ?? 'Cliente'} · pedido ${c.numero}${a.metodo ? ` · ${a.metodo}` : ''}${c.anulada ? ' · venta anulada' : ''}` });
    }
  }
  return lista.filter(m => m.fecha >= (cuenta(E, m.cuentaId)?.desde ?? '9'))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.id).localeCompare(String(a.id), 'es', { numeric: true }));
}
export function saldos(E, movs = movimientos(E)) {
  return E.bancos.map(c => ({ ...c, saldo: c2(movs.reduce((s, m) => m.cuentaId === c.id ? s + m.monto : s, c.inicial)) }));
}

export function guardarCuenta(E, { id, nombre, tipo, inicial, desde, recibe = [] }, quien = '', cuando = {}) {
  const dia = String(desde ?? '').trim();
  const n = String(nombre ?? '').trim().slice(0, 40), saldo = String(inicial ?? '').trim() === '' ? 0 : L.numero(inicial);
  if (!n) return { error: 'Ponle nombre a la cuenta.' };
  if (!Object.hasOwn(TIPOS_CUENTA, tipo)) return { error: 'Elige qué es.' };
  if (saldo === null || !Number.isFinite(saldo)) return { error: 'El saldo no es un número.' };
  if (E.bancos.some(c => c.id !== id && L.paraBuscar(c.nombre) === L.paraBuscar(n))) return { error: 'Ya tienes una cuenta con ese nombre.' };
  if (dia && !fechaBuena(dia)) return { error: 'Elige desde qué día.' };
  if (dia && cuando.fecha && dia > cuando.fecha) return { error: 'Ese día todavía no llega.' };
  if (id && dia && [...E.banco.filter(m => !m.anulado), ...E.extracto].some(m => m.cuentaId === id && m.fecha < dia)) return { error: 'Ya hay movimientos antes de ese día.' };
  const metodos = C.METODOS.filter(m => recibe.includes(m));
  for (const c of E.bancos) c.recibe = c.recibe.filter(m => !metodos.includes(m));      // cada forma de pago entra en una sola
  const ya = cuenta(E, id);
  if (ya) Object.assign(ya, { nombre: n, tipo, inicial: c2(saldo), recibe: metodos, creada: ya.creada ?? ya.desde, desde: dia || ya.desde });
  else E.bancos.push({ id: siguiente(E.bancos, 'b'), nombre: n, tipo, inicial: c2(saldo), desde: dia || cuando.fecha, creada: cuando.fecha, recibe: metodos });
  anotar(E, `${ya ? 'cambió' : 'agregó'} la cuenta ${n}`, quien, cuando);
  return { id: ya?.id ?? E.bancos.at(-1).id };
}

/** Lo común a todo lo que se anota en una cuenta. Devuelve el motivo si no se puede. */
function revisarMov(E, cuentaId, monto, fecha, hoy) {
  const c = cuenta(E, cuentaId), n = L.numero(monto);
  if (!c) return 'Elige la cuenta.';
  if (!(n > 0)) return 'Escribe cuánto.';
  if (!fechaBuena(fecha)) return 'Elige la fecha.';
  if (fecha > hoy) return 'Esa fecha todavía no llega.';
  if (fecha < c.desde) return `${c.nombre} se lleva desde el ${L.fechaLegible(c.desde)}: lo de antes ya está en su saldo inicial.`;
  return '';
}
const nuevoMov = (E, datos) => { const m = { id: siguiente(E.banco, 'm'), ...datos }; E.banco.push(m); return m; };

export function anotarMovimiento(E, { cuentaId, tipo, categoria, monto, concepto = '', fecha, lineaId }, quien = '', cuando = {}) {
  const gasto = tipo === 'gasto', linea = lineaId ? E.extracto.find(x => x.id === lineaId && !x.movId) : null;
  if (lineaId && !linea) return { error: 'Esa línea ya está cuadrada.' };
  const donde = linea ? linea.cuentaId : cuentaId, cuanto = linea ? Math.abs(linea.monto) : monto, dia = linea ? linea.fecha : fecha || cuando.fecha;
  if (linea && (linea.monto < 0) !== gasto) return { error: linea.monto < 0 ? 'Esa línea es una salida.' : 'Esa línea es una entrada.' };
  if (!(gasto ? GASTOS : ENTRADAS).includes(categoria)) return { error: 'Elige de qué es.' };
  const error = revisarMov(E, donde, cuanto, dia, cuando.fecha);
  if (error) return { error };
  const m = nuevoMov(E, { cuentaId: donde, fecha: dia, monto: c2(gasto ? -L.numero(cuanto) : L.numero(cuanto)), categoria, quien, origen: tipo === 'gasto' ? 'gasto' : 'entrada',
    concepto: String(concepto).trim().slice(0, 120) || linea?.texto || categoria });
  if (linea) { linea.movId = m.id; aprender(E, linea.texto, linea.monto, categoria); }
  anotar(E, `anotó ${gasto ? 'un gasto' : 'una entrada'} de ${plata(Math.abs(m.monto))} en ${cuenta(E, donde).nombre}: ${categoria}`, quien, cuando);
  return { id: m.id };
}

export function traspasar(E, { de, a, monto, fecha, concepto = '' }, quien = '', cuando = {}) {
  const dia = fecha || cuando.fecha;
  if (de === a) return { error: 'Elige dos cuentas distintas.' };
  const error = revisarMov(E, de, monto, dia, cuando.fecha) || revisarMov(E, a, monto, dia, cuando.fecha);
  if (error) return { error };
  const n = c2(L.numero(monto)), nota = String(concepto).trim().slice(0, 120), ref = 't' + Date.parse(dia) + '-' + E.banco.length;
  const comun = { fecha: dia, categoria: 'Traspaso', origen: 'traspaso', ref, quien };
  nuevoMov(E, { ...comun, cuentaId: de, monto: -n, concepto: nota || `A ${cuenta(E, a).nombre}` });
  nuevoMov(E, { ...comun, cuentaId: a, monto: n, concepto: nota || `De ${cuenta(E, de).nombre}` });
  anotar(E, `pasó ${plata(n)} de ${cuenta(E, de).nombre} a ${cuenta(E, a).nombre}`, quien, cuando);
  return {};
}

/** No se borra: queda tachado con quién. Un traspaso o un cierre de caja se anulan completos. */
export function anularMovimiento(E, id, quien = '', cuando = {}) {
  const m = E.banco.find(x => x.id === id && !x.anulado);
  if (!m) return 'Ese movimiento ya no está.';
  const juntos = m.origen === 'traspaso' || m.origen === 'ventas' ? E.banco.filter(x => !x.anulado && x.origen === m.origen && x.ref === m.ref) : [m];
  for (const x of juntos) {
    x.anulado = { quien, fecha: cuando.fecha };
    for (const l of E.extracto) if (l.movId === x.id) l.movId = null;
  }
  if (m.origen === 'ventas') delete E.cierres[m.ref];
  anotar(E, `anuló ${m.origen === 'ventas' ? `el cierre de caja del ${L.fechaLegible(m.ref)}` : `un movimiento de ${plata(Math.abs(m.monto))} (${m.categoria})`}`, quien, cuando);
  return null;
}

// ---------- caja del día ----------
/** Días con ventas al contado que todavía no se han pasado a una cuenta. */
export function ventasPorCerrar(E) {
  const desde = E.bancos.map(c => c.creada ?? c.desde).sort()[0];
  if (!desde) return [];
  const fiadas = new Set(E.cuentas.map(c => c.ventaId)), porDia = new Map();
  for (const v of E.ventas) {
    if (v.anulada || v.fecha < desde || fiadas.has(v.id)) continue;
    const dia = porDia.get(v.fecha) ?? { total: 0, nuevo: 0, ventas: [] };
    dia.total += v.cantidad * (v.precio ?? 0);
    if (!E.cierres[v.fecha]?.ventas?.includes(v.id)) { dia.nuevo += v.cantidad * (v.precio ?? 0); dia.ventas.push(v.id); }
    porDia.set(v.fecha, dia);
  }
  // Un cierre sabe qué ventas contó (así, anular una ya contada no tapa las que vengan después). Los de antes, solo cuánto.
  return [...porDia].map(([fecha, d]) => {
    const cierre = E.cierres[fecha];
    return { fecha, total: c2(d.total), falta: c2(cierre && !cierre.ventas ? d.total - cierre.esperado : d.nuevo), ventas: d.ventas, cerrado: !!cierre };
  }).filter(x => x.falta > 0.005).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Se cuenta lo que hay por cada forma de pago; lo que no coincida con las ventas queda como diferencia. */
export function cerrarDia(E, { fecha, montos = {}, nota = '' }, quien = '', cuando = {}) {
  const dia = ventasPorCerrar(E).find(x => x.fecha === fecha);
  if (!dia) return { error: 'Ese día ya está cerrado.' };
  const entran = [];
  for (const metodo of C.METODOS) {
    const texto = String(montos[metodo] ?? '').trim();
    if (!texto) continue;
    const n = L.numero(texto);
    if (!(n >= 0)) return { error: `Lo de ${metodo} no es un número.` };
    if (!n) continue;
    const donde = cuentaPara(E, metodo);
    if (!donde) return { error: `Ninguna cuenta recibe ${metodo}. Cámbialo en la cuenta.` };
    if (fecha < donde.desde) return { error: `${donde.nombre} empezó después de ese día.` };
    entran.push([metodo, donde, c2(n)]);
  }
  if (!entran.length) return { error: 'Escribe cuánto entró.' };
  const contado = c2(entran.reduce((s, [, , n]) => s + n, 0)), diferencia = c2(contado - dia.falta);
  for (const [metodo, donde, n] of entran)
    nuevoMov(E, { cuentaId: donde.id, fecha, monto: n, categoria: 'Ventas', origen: 'ventas', ref: fecha, quien, concepto: `Ventas del ${L.fechaLegible(fecha)} · ${metodo}` });
  const antes = E.cierres[fecha] ?? { esperado: 0, contado: 0, diferencia: 0 };
  E.cierres[fecha] = { esperado: c2(antes.esperado + dia.falta), contado: c2(antes.contado + contado), diferencia: c2(antes.diferencia + diferencia), ventas: [...(antes.ventas ?? []), ...dia.ventas], quien, nota: String(nota).trim().slice(0, 160) };
  anotar(E, `cerró la caja del ${L.fechaLegible(fecha)}: ${plata(contado)}${diferencia ? ` (${diferencia < 0 ? 'faltaron' : 'sobraron'} ${plata(Math.abs(diferencia))})` : ' (cuadró)'}`, quien, cuando);
  return { diferencia };
}

// ---------- lo que se le debe a proveedores ----------
/** Cada pedido recibido es una cuenta por pagar, con lo que de verdad llegó. */
export function porPagar(E) {
  const desde = inicio(E);
  if (!desde) return [];
  return E.pedidos.filter(o => o.estado === 'recibido' && o.tipo !== 'consulta' && o.recibidoEn >= desde).map(o => {
    const total = c2(o.lineas.reduce((s, l) => s + l.cantidad * (l.costo ?? 0), 0));
    const pagado = c2(-E.banco.reduce((s, m) => !m.anulado && m.origen === 'pedido' && m.ref === o.id ? s + m.monto : s, 0));
    return { pedido: o, proveedor: L.elProveedor(E, o.proveedorId)?.nombre ?? 'Proveedor', total, pagado, falta: c2(total - pagado) };
  }).filter(x => x.falta > 0.005).sort((a, b) => a.pedido.recibidoEn.localeCompare(b.pedido.recibidoEn));
}
export function pagarProveedor(E, { pedidoId, cuentaId, monto, fecha }, quien = '', cuando = {}) {
  const x = porPagar(E).find(x => x.pedido.id === pedidoId), dia = fecha || cuando.fecha;
  if (!x) return { error: 'Ese pedido ya está pagado.' };
  const error = revisarMov(E, cuentaId, monto, dia, cuando.fecha);
  if (error) return { error };
  const n = c2(L.numero(monto));
  if (n > x.falta) return { error: `De ese pedido solo faltan ${plata(x.falta)}.` };
  nuevoMov(E, { cuentaId, fecha: dia, monto: -n, categoria: 'Compra de mercancía', origen: 'pedido', ref: pedidoId, quien, concepto: `${x.proveedor} · pedido ${x.pedido.numero}` });
  anotar(E, `pagó ${plata(n)} a ${x.proveedor} (pedido ${x.pedido.numero})`, quien, cuando);
  return {};
}

// ---------- cuadrar con el banco ----------
const libres = (E, movs) => { const usados = new Set(E.extracto.map(l => l.movId)); return movs.filter(m => !usados.has(m.id)); };
/** Une solo lo claro: misma cuenta, mismo monto al centavo y a tres días o menos. */
export function emparejar(E) {
  let movs = libres(E, movimientos(E)), n = 0;
  for (const l of [...E.extracto].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    if (l.movId) continue;
    const m = movs.filter(m => m.cuentaId === l.cuentaId && Math.abs(m.monto - l.monto) < .005 && Math.abs(dias(m.fecha, l.fecha)) <= 3)
      .sort((a, b) => Math.abs(dias(a.fecha, l.fecha)) - Math.abs(dias(b.fecha, l.fecha)))[0];
    if (!m) continue;
    l.movId = m.id; movs = movs.filter(x => x !== m); n++;
  }
  return n;
}
/** Lo anotado que el estado de cuenta no muestra: desde el día 1 del primer mes subido hasta su última línea. */
export function sinBanco(E, cuentaId, movs = movimientos(E)) {
  const fechas = E.extracto.filter(l => l.cuentaId === cuentaId).map(l => l.fecha).sort();
  if (!fechas.length) return [];
  const desde = fechas[0].slice(0, 7) + '-01', hasta = fechas.at(-1);
  return libres(E, movs).filter(m => m.cuentaId === cuentaId && m.fecha >= desde && m.fecha <= hasta);
}
/** Para unir a mano: lo del mismo monto que ninguna línea ha tomado. */
export const candidatos = (E, linea, movs = movimientos(E)) => libres(E, movs).filter(m => m.cuentaId === linea.cuentaId && Math.abs(m.monto - linea.monto) < .005);
export function unirLinea(E, lineaId, movId) {
  const l = E.extracto.find(l => l.id === lineaId && !l.movId);
  if (!l || !candidatos(E, l).some(m => m.id === movId)) return 'Eso ya cambió. Vuelve a mirar.';
  l.movId = movId;
  return null;
}
export function separarLinea(E, lineaId) {
  const l = E.extracto.find(l => l.id === lineaId && l.movId);
  if (!l) return 'Esa línea no está unida.';
  l.movId = null;
  return null;
}
export function quitarLinea(E, lineaId) {
  const l = E.extracto.find(l => l.id === lineaId && !l.movId);
  if (!l) return 'Primero sepárala.';
  E.extracto = E.extracto.filter(x => x !== l);
  return null;
}

const palabras = t => L.paraBuscar(t).replace(/[^a-z ]+/g, ' ').split(' ').filter(w => w.length > 3 && !/^(pago|transferencia|transf|enviado|recibido|banca|linea|deposito|compra|cargo)$/.test(w)).slice(0, 2).join(' ');
/** Recuerda cómo se clasificó, para proponerlo la próxima vez. */
function aprender(E, texto, monto, categoria) {
  const palabra = palabras(texto);
  if (!palabra) return;
  E.reglasBanco = [...E.reglasBanco.filter(r => r.palabra !== palabra || r.sale !== monto < 0), { palabra, sale: monto < 0, categoria }];
}
const FIJAS = [['Comisiones del banco', /comision|cargo (por|mensual)|manejo de cuenta|itbms comision/], ['Impuestos', /\bdgi\b|\bcss\b|seguro social|impuesto/], ['Salarios', /planilla|salario|quincena/],
  ['Alquiler', /alquiler|arrend/], ['Luz, agua e internet', /naturgy|ensa|idaan|electri|agua|cable|internet|telefon/], ['Transporte', /gasolina|combustible|peaje|transporte/]];
export function sugerirCategoria(E, linea) {
  const sale = linea.monto < 0, t = L.paraBuscar(linea.texto);
  const aprendida = E.reglasBanco.find(r => r.sale === sale && t.includes(r.palabra));
  if (aprendida) return aprendida.categoria;
  return sale ? FIJAS.find(([, r]) => r.test(t))?.[0] ?? '' : '';
}

/** Revisa las filas de un estado de cuenta: un monto con signo, o columnas de débito y crédito. */
// los bancos escriben lo que sale como -12.50, 12.50- o (12.50)
function conSigno(v) {
  const s = String(v ?? '').replace(/B\/\.|[$\s]/g, '').replace(/−/g, '-'), sale = /^\(.+\)$|^-|-$/.test(s);
  const n = L.numero(s.replace(/^[(-]|[)-]$/g, ''));
  return n === null ? null : sale ? -n : n;
}

export function revisarExtracto(E, filas, mapa, defecto, hoy) {
  const c = cuenta(E, defecto.cuentaId), ya = new Map();
  const clave = l => [l.fecha, L.paraBuscar(l.texto), l.monto].join('|');
  for (const l of E.extracto) if (l.cuentaId === c?.id) ya.set(clave(l), (ya.get(clave(l)) ?? 0) + 1);
  return L.porFilas(filas, mapa, (d, mala) => {
    if (!c) return { no: 'Elige de qué cuenta es' };
    const fecha = L.fechaISO(d.fecha);
    if (!fecha) { mala('fecha'); return { no: 'Falta la fecha' }; }
    if (fecha > hoy) { mala('fecha'); return { no: 'Fecha en el futuro' }; }
    if (fecha < c.desde) return { no: 'De antes de empezar la cuenta' };
    const debito = conSigno(d.debito) || 0, credito = conSigno(d.credito) || 0;
    const monto = c2(d.monto ? conSigno(d.monto) ?? 0 : Math.abs(credito) - Math.abs(debito));
    if (!monto) { mala('monto'); mala('debito'); mala('credito'); return { no: 'Sin monto' }; }
    const linea = { cuentaId: c.id, fecha, texto: String(d.texto || 'Sin descripción').slice(0, 120), monto };
    if (ya.get(clave(linea)) > 0) { ya.set(clave(linea), ya.get(clave(linea)) - 1); return { repetido: 'Ya estaba' }; }
    return { listo: linea };
  });
}
export function aplicarExtracto(E, listos, quien = '', cuando = {}) {
  for (const x of listos) E.extracto.push({ id: siguiente(E.extracto, 'x'), ...x, movId: null });
  const unidas = emparejar(E);
  if (listos.length) anotar(E, `subió el estado de cuenta de ${cuenta(E, listos[0].cuentaId).nombre}: ${listos.length} líneas, ${unidas} cuadraron solas`, quien, cuando);
  return unidas;
}

// ---------- el mes ----------
export function resumenMes(E, mes, movs = movimientos(E)) {
  const ventas = E.ventas.filter(v => !v.anulada && v.fecha.startsWith(mes));
  const vendido = c2(ventas.reduce((s, v) => s + v.cantidad * (v.precio ?? 0), 0)), costo = c2(ventas.reduce((s, v) => s + v.cantidad * (v.costo ?? 0), 0));
  const delMes = movs.filter(m => m.fecha.startsWith(mes) && m.origen !== 'traspaso');
  const porCategoria = new Map();
  for (const m of delMes) if (m.origen === 'gasto' && !NO_ES_GASTO.has(m.categoria)) porCategoria.set(m.categoria, c2((porCategoria.get(m.categoria) ?? 0) - m.monto));
  const gastos = [...porCategoria].sort((a, b) => b[1] - a[1]), totalGastos = c2(gastos.reduce((s, [, n]) => s + n, 0));
  const otros = c2(delMes.reduce((s, m) => m.categoria === 'Otro ingreso' ? s + m.monto : s, 0));
  return { vendido, costo, bruta: c2(vendido - costo), gastos, totalGastos, otros, ganancia: c2(vendido - costo - totalGastos + otros),
    entro: c2(delMes.reduce((s, m) => m.monto > 0 ? s + m.monto : s, 0)), salio: c2(-delMes.reduce((s, m) => m.monto < 0 ? s + m.monto : s, 0)) };
}
