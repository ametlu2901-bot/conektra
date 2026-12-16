/* Enlaza Cuentas — el banco como lo trabaja un contador. Funciones puras, probadas en pruebas/banco.test.js.
     • CLASES: las clasificaciones de siempre (comisión, aporte, retiro, préstamo, ITBMS, planilla…) con su cuenta;
     • reglaQueAplica / palabrasClave: «si la descripción dice X, va a la cuenta Y» y qué palabras proponer;
     • saldosDelMes: saldo inicial, entradas, salidas, saldo final y si el extracto está completo;
     • conciliacion: la conciliación bancaria del mes (saldo del banco contra saldo en libros, con lo que está en
       tránsito y lo que falta registrar), como la hace un contador. */

const c2 = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };
const simple = t => String(t ?? '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Clasificaciones rápidas: sentido 'sale' | 'entra' | 'ambos'. */
export const CLASES = [
  { id: 'deposito_caja', nombre: 'Depósito de efectivo de la caja', contra: '1101', sentido: 'entra' },
  { id: 'retiro_caja', nombre: 'Retiro de efectivo para la caja', contra: '1101', sentido: 'sale' },
  { id: 'comision', nombre: 'Comisión o cargo del banco', contra: '5107', sentido: 'sale' },
  { id: 'aporte', nombre: 'Aporte del dueño', contra: '3101', sentido: 'entra' },
  { id: 'retiro', nombre: 'Retiro del dueño', contra: '3103', sentido: 'sale' },
  { id: 'prestamo', nombre: 'Préstamo recibido', contra: '2104', sentido: 'entra' },
  { id: 'pago_prestamo', nombre: 'Pago de préstamo', contra: '2104', sentido: 'sale' },
  { id: 'itbms', nombre: 'Pago de ITBMS a la DGI', contra: '2102', sentido: 'sale' },
  { id: 'salarios', nombre: 'Pago de salarios (planilla hecha en Enlaza Cuentas)', contra: '2109', sentido: 'sale' },
  { id: 'planilla', nombre: 'Pago de planilla (sin hacerla en Enlaza Cuentas)', contra: '5103', sentido: 'sale' },
  { id: 'isr_empleados', nombre: 'Pago del ISR retenido a empleados', contra: '2107', sentido: 'sale' },
  { id: 'css', nombre: 'Pago a la CSS', contra: '2103', sentido: 'sale' },
  { id: 'impuestos', nombre: 'Otros impuestos (aviso de operación, ISR…)', contra: '5108', sentido: 'sale' },
  { id: 'intereses', nombre: 'Intereses ganados', contra: '4102', sentido: 'entra' },
  { id: 'cobro_cliente', nombre: 'Cobro de un cliente (cuenta por cobrar)', contra: '1103', sentido: 'entra' },
];

/** La primera regla activa que aplica a un movimiento (por texto y sentido), o null. */
export function reglaQueAplica(m, reglas) {
  const d = simple(m.descripcion);
  return reglas.find(r => r.activa !== false && d.includes(simple(r.contiene)) && (r.sentido === 'ambos' || (r.sentido === 'entra') === (m.monto > 0))) ?? null;
}

/** Palabras para proponer una regla: sin números, referencias ni palabras de banco que dicen poco. */
export function palabrasClave(descripcion) {
  const vacias = new Set(['ACH', 'ENVIADO', 'RECIBIDO', 'TRANSFERENCIA', 'TRANSF', 'PAGO', 'DE', 'A', 'AL', 'LA', 'EL', 'POR', 'REF', 'NO', 'BANCA', 'EN', 'LINEA', 'COMPRA', 'TDC', 'TDD']);
  const p = simple(descripcion).replace(/[^A-Z0-9Ñ ]/g, ' ').split(' ').filter(w => w.length > 2 && !/\d/.test(w) && !vacias.has(w));
  return p.slice(0, 2).join(' ');
}

/**
 * Los números del extracto de un mes: saldo inicial (del extracto, si se puso), entradas, salidas y saldo final
 * calculado; si también se puso el saldo final del extracto, dice si cuadra (si no, faltan movimientos).
 */
export function saldosDelMes(movs, extracto = {}) {
  const entradas = c2(movs.filter(m => m.monto > 0).reduce((s, m) => s + m.monto, 0));
  const salidas = c2(-movs.filter(m => m.monto < 0).reduce((s, m) => s + m.monto, 0));
  const inicial = extracto.saldo_inicial ?? null, final = extracto.saldo_final ?? null;
  const calculado = inicial === null ? null : c2(inicial + entradas - salidas);
  return { inicial, entradas, salidas, calculado, final, diferencia: calculado !== null && final !== null ? c2(final - calculado) : null };
}

/** El saldo después de cada movimiento (en orden de fecha), si se sabe el saldo inicial. */
export function saldoCorrido(movs, inicial) {
  if (inicial === null || inicial === undefined) return new Map();
  let s = inicial; const M = new Map();
  for (const m of [...movs].sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.id).localeCompare(String(b.id)))) { s = c2(s + m.monto); M.set(m.id, s); }
  return M;
}

/**
 * Conciliación bancaria de una cuenta al cierre del mes.
 *   saldoBanco: el saldo final del extracto (o el calculado).
 *   saldoLibros: el saldo de la cuenta contable en el mayor a esa fecha.
 *   sinRegistrar: movimientos del extracto que no están en los libros (sin cuadrar).
 *   enTransito: lo que está en los libros (por banco) pero no salió en el extracto: [{ fecha, texto, monto }]
 *     (positivo = depósito en tránsito; negativo = pago en tránsito, p. ej. un cheque no cobrado).
 * Cuadra si: banco + depósitos en tránsito − pagos en tránsito = libros + entradas sin registrar − salidas sin registrar.
 */
export function conciliacion({ saldoBanco, saldoLibros, sinRegistrar = [], enTransito = [] }) {
  const sum = l => c2(l.reduce((s, x) => s + x.monto, 0));
  const depTransito = enTransito.filter(x => x.monto > 0), pagTransito = enTransito.filter(x => x.monto < 0);
  const entSin = sinRegistrar.filter(x => x.monto > 0), salSin = sinRegistrar.filter(x => x.monto < 0);
  const bancoAjustado = saldoBanco === null || saldoBanco === undefined ? null : c2(saldoBanco + sum(depTransito) + sum(pagTransito));
  const librosAjustado = c2(saldoLibros + sum(entSin) + sum(salSin));
  return { saldoBanco, saldoLibros, depTransito, pagTransito, entSin, salSin, bancoAjustado, librosAjustado,
    diferencia: bancoAjustado === null ? null : c2(bancoAjustado - librosAjustado), cuadra: bancoAjustado !== null && Math.abs(bancoAjustado - librosAjustado) < 0.005 };
}

const diasEntre = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 86400000);
/**
 * Liquidación de tarjetas: el banco deposita las ventas con tarjeta (o Yappy comercial) de uno o varios días, ya sin la
 * comisión. Busca días seguidos de ventas sin cuadrar, hasta 7 días antes del depósito, cuya suma menos una comisión de
 * 0 a maxComision % dé el depósito. Devuelve la mejor { ventas, total, comision, pct, desde, hasta } o null.
 */
export function sugerirLiquidacion(m, ventasLibres, maxComision = 5) {
  if (!(m.monto > 0)) return null;
  const dias = [...new Set(ventasLibres.filter(v => v.fecha <= m.fecha && diasEntre(v.fecha, m.fecha) <= 7).map(v => v.fecha))].sort();
  let mejor = null;
  for (let i = 0; i < dias.length; i++) for (let j = i; j < dias.length; j++) {
    const ventas = ventasLibres.filter(v => v.fecha >= dias[i] && v.fecha <= dias[j]);
    const total = c2(ventas.reduce((s, v) => s + v.monto, 0)), comision = c2(total - m.monto), pct = total ? comision / total * 100 : 0;
    if (comision < -0.005 || pct > maxComision + 1e-9) continue;
    const s = { ventas, total, comision: Math.max(0, comision), pct: Math.round(pct * 100) / 100, desde: dias[i], hasta: dias[j] };
    // la de menor comisión; si empatan, la más cercana al depósito
    if (!mejor || s.pct < mejor.pct - 1e-9 || (Math.abs(s.pct - mejor.pct) < 1e-9 && s.hasta > mejor.hasta)) mejor = s;
  }
  return mejor && mejor.ventas.length ? mejor : null;
}
/**
 * Un pago que cubre varias facturas del mismo proveedor (o un cobro de varias ventas del mismo cliente): busca entre
 * las deudas de cada uno la combinación (hasta 12 facturas) que sume exacto el movimiento. deudas: [{ id, nombre, saldo }].
 */
export function sugerirAgrupado(m, deudas) {
  const objetivo = Math.round(Math.abs(m.monto) * 100);
  const porNombre = new Map();
  for (const d of deudas) { if (!porNombre.has(d.nombre)) porNombre.set(d.nombre, []); porNombre.get(d.nombre).push(d); }
  for (const [nombre, l] of porNombre) {
    const L = l.slice(0, 12);
    for (let mascara = 1; mascara < 1 << L.length; mascara++) {
      const elegidas = L.filter((_, k) => mascara & (1 << k));
      if (elegidas.length < 2) continue;
      if (Math.round(elegidas.reduce((s, d) => s + d.saldo, 0) * 100) === objetivo) return { nombre, facturas: elegidas, total: c2(Math.abs(m.monto)) };
    }
  }
  return null;
}
