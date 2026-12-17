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

/* ------------------------------------------------------------------ depósitos de un negocio con varias sucursales
   Probado con un año real de un restaurante de 5 sucursales (ventas por día × sucursal × forma y su extracto del BG):
     • cada depósito se cuadra solo con ventas de su mismo canal (un depósito de tarjeta, con tarjetas; uno de efectivo,
       con ninguna venta: es caja → banco);
     • el número de comercio del depósito dice la sucursal (se aprende de lo que ya se cuadró);
     • las plataformas (PedidosYa, Uber Eats…) pagan por semana y se quedan con ~20 %: se busca la semana cuya comisión se
       parece más a la que esa plataforma suele cobrar. */
const PLATAFORMAS = [['PedidosYa', /PEDIDOS ?YA|DELIVERY HERO/], ['Uber Eats', /UBER/], ['Glovo', /GLOVO/], ['Appetito', /APPETITO/], ['Rappi', /RAPPI/]];
const VALES = [['Pluxee', /PLUXEE|SODEXO/], ['Edenred', /EDENRED|TICKET/]];
/** El canal de un movimiento por su descripción: tarjeta, yappy, plataforma, vales, efectivo o null (no se sabe). */
export function canalDelMovimiento(descripcion) {
  const d = simple(descripcion);
  if (PLATAFORMAS.some(([, r]) => r.test(d))) return 'plataforma';
  if (VALES.some(([, r]) => r.test(d))) return 'vales';
  if (/YAPPY/.test(d)) return 'yappy';
  if (/T\/C|\bTC\b|\bPOS\b|POS-|VISA|MASTERCARD|CLAVE|TARJETA/.test(d)) return 'tarjeta';
  if (/^DEPOSITO( DE)?( EN)? ?(EFECTIVO)?$|DEPOSITO EFECTIVO|DEP\.? EFECTIVO/.test(d)) return 'efectivo';
  return null;
}
/** La plataforma o el vale de una venta (por su cliente o concepto), o ''. */
const platCache = new Map();
export function plataformaDe(v) {
  const clave = `${v.cliente ?? ''}|${v.concepto ?? ''}`;
  if (platCache.has(clave)) return platCache.get(clave);
  if (platCache.size > 5000) platCache.clear();
  const t = simple(`${v.cliente ?? ''} ${v.concepto ?? ''}`);
  const r = [...PLATAFORMAS, ...VALES].find(([, r]) => r.test(t) || r.test(t.replace(/\s/g, '')))?.[0] ?? '';
  platCache.set(clave, r); return r;
}
const nombrePlataforma = d => [...PLATAFORMAS, ...VALES].find(([, r]) => r.test(simple(d)))?.[0] ?? '';
/** ¿Puede esta venta estar dentro de este depósito? */
const canalCache = new Map();
const canalDe = d => { if (!canalCache.has(d)) { if (canalCache.size > 5000) canalCache.clear(); canalCache.set(d, canalDelMovimiento(d)); } return canalCache.get(d); };
export function ventaDelCanal(m, v) {
  const c = canalDe(m.descripcion);
  if (v.forma === 'efectivo' || v.forma === 'credito') return false;
  if (c === 'efectivo') return false;
  if (c === 'plataforma' || c === 'vales') return plataformaDe(v) === nombrePlataforma(m.descripcion);
  if (plataformaDe(v)) return false;   // lo de las plataformas solo llega en sus pagos
  if (c === 'tarjeta' || c === 'yappy') return v.forma === c;
  // una transferencia o ACH nunca trae ventas con tarjeta ni Yappy (esas llegan en sus lotes)
  if (/TRANSFERENCIA|TRANSF\b|\bACH\b/.test(String(m.descripcion ?? '').toUpperCase())) return v.forma !== 'tarjeta' && v.forma !== 'yappy';
  return true;   // no se sabe el canal (cada banco lo escribe distinto): cualquier venta que no sea en efectivo
}
/** El número de comercio o terminal de un depósito (6 dígitos o más), o ''. */
export const comercioDe = descripcion => (String(descripcion ?? '').match(/\d{6,}/g) ?? []).sort((a, b) => b.length - a.length)[0]?.slice(-9) ?? '';
/** Aprende de lo ya cuadrado qué sucursal es cada número de comercio: { comercio: sucursal } (solo si siempre fue la misma). */
export function comerciosAprendidos(cuadrados) {
  const visto = new Map();
  for (const { descripcion, sucursales } of cuadrados) {
    const k = comercioDe(descripcion), s = [...new Set(sucursales.filter(Boolean))];
    if (!k || s.length !== 1 || canalDelMovimiento(descripcion) !== 'tarjeta') continue;   // solo los lotes de tarjeta traen el comercio
    visto.set(k, visto.has(k) && visto.get(k) !== s[0] ? null : s[0]);
  }
  return Object.fromEntries([...visto].filter(([, s]) => s));
}
/**
 * La sugerencia para un depósito: { tipo: 'liquidacion' | 'plataforma', ventas, total, comision, pct, desde, hasta } o null.
 *   opciones.maxComision: % máximo para tarjetas y Yappy (5 si no se dice);
 *   opciones.comercios: { comercio: sucursal } aprendido;
 *   opciones.tasas: { plataforma: % que suele cobrar } aprendido (si no, 20 % para plataformas y 5 % para vales).
 */
export function sugerirDeposito(m, ventasLibres, { maxComision = 5, comercios = {}, tasas = {} } = {}) {
  if (!(m.monto > 0)) return null;
  const canal = canalDe(m.descripcion);
  if (canal === 'efectivo') return null;
  let pool = ventasLibres.filter(v => ventaDelCanal(m, v));
  if (canal === 'plataforma' || canal === 'vales') {
    const nombre = nombrePlataforma(m.descripcion), tasa = tasas[nombre] ?? (canal === 'plataforma' ? 20 : 5);
    const dias = [...new Set(pool.filter(v => v.fecha <= m.fecha && diasEntre(v.fecha, m.fecha) <= 21).map(v => v.fecha))].sort();
    let mejor = null;
    for (let i = 0; i < dias.length; i++) for (let j = i; j < dias.length && diasEntre(dias[i], dias[j]) <= 13; j++) {
      const ventas = pool.filter(v => v.fecha >= dias[i] && v.fecha <= dias[j]);
      const total = c2(ventas.reduce((s, v) => s + v.monto, 0)), comision = c2(total - m.monto), pct = total ? comision / total * 100 : 0;
      if (comision < -0.005 || pct > 40) continue;
      const s = { tipo: 'plataforma', plataforma: nombre, ventas, total, comision: Math.max(0, comision), pct: Math.round(pct * 100) / 100, desde: dias[i], hasta: dias[j] };
      if (!mejor || Math.abs(s.pct - tasa) < Math.abs(mejor.pct - tasa) - 1e-9) mejor = s;
    }
    // demasiado lejos de lo que esa plataforma suele cobrar: mejor no sugerir
    return mejor && Math.abs(mejor.pct - tasa) <= (tasas[nombre] === undefined ? 12 : 4) ? mejor : null;
  }
  const k = canal === 'tarjeta' ? comercioDe(m.descripcion) : '';
  if (k && comercios[k]) pool = pool.filter(v => v.sucursal === comercios[k]);
  // primero cada sucursal por separado (un lote es de una sola); si ninguna, todas juntas (Yappy junta todo el negocio)
  const grupos = [...new Set(pool.map(v => v.sucursal ?? ''))].map(s => pool.filter(v => (v.sucursal ?? '') === s));
  const deUna = grupos.map(g => sugerirLiquidacion(m, g, maxComision)).filter(Boolean)
    .sort((a, b) => a.pct - b.pct || b.hasta.localeCompare(a.hasta))[0];
  const L = deUna ?? (grupos.length > 1 ? sugerirLiquidacion(m, pool, maxComision) : null);
  return L ? { tipo: 'liquidacion', ...L } : null;
}
/** Lo que una plataforma suele cobrar, de sus liquidaciones ya cuadradas: { plataforma: % } (la mediana). */
export function tasasAprendidas(liquidaciones) {
  const por = new Map();
  for (const { plataforma, pct } of liquidaciones) if (plataforma && pct > 0) (por.get(plataforma) ?? por.set(plataforma, []).get(plataforma)).push(pct);
  return Object.fromEntries([...por].map(([p, l]) => { l.sort((a, b) => a - b); return [p, Math.round(l[Math.floor(l.length / 2)] * 100) / 100]; }));
}

/* ------------------------------------------------------------------ tipos de movimiento y filtros del banco
   Cada movimiento tiene un tipo (depósito de tarjeta, comisión, pago a proveedor, socio…). Los que se reconocen por cómo
   los escribe el banco salen solos (tipoFijo); el resto lo nombra la IA una vez por «patrón» (la descripción con los
   números cambiados por #) y queda guardado como filtro del negocio (tabla banco_filtros, migración 027). */
export const TIPOS_BANCO = {
  tarjeta: { nombre: 'Depósitos de tarjeta' }, yappy: { nombre: 'Depósitos de Yappy' }, plataforma: { nombre: 'Pagos de plataformas' },
  vales: { nombre: 'Vales (Pluxee y otros)' }, efectivo: { nombre: 'Depósitos de efectivo', cuenta: { entra: '1101' } },
  cobro_cliente: { nombre: 'Cobros de clientes' }, comision: { nombre: 'Comisiones y cargos del banco', cuenta: { sale: '5107' } },
  impuesto: { nombre: 'Impuestos', cuenta: { sale: '5108' } }, css: { nombre: 'CSS', cuenta: { sale: '2103' } }, salario: { nombre: 'Salarios' },
  proveedor: { nombre: 'Pagos a proveedores' }, servicio: { nombre: 'Luz, agua, teléfono e internet', cuenta: { sale: '5104' } },
  alquiler: { nombre: 'Alquiler', cuenta: { sale: '5102' } }, prestamo: { nombre: 'Préstamos', cuenta: { entra: '2104', sale: '2104' } },
  socio: { nombre: 'Aportes y retiros de socios', cuenta: { entra: '3101', sale: '3103' } }, tarjeta_empresa: { nombre: 'Tarjetas de crédito de la empresa' },
  traspaso: { nombre: 'Traspasos entre cuentas' }, devolucion: { nombre: 'Devoluciones y reversos' }, otro: { nombre: 'Otros' },
};
/** El patrón de una descripción: sin números, signos ni espacios de más (así «DEPOSITO T/C 001 908033843» y el del día siguiente son el mismo). */
export const patronDe = d => simple(d).replace(/\d+/g, '#').replace(/[^A-Z#Ñ& ]+/g, ' ').replace(/(# ?)+/g, '# ').replace(/\s+/g, ' ').trim().slice(0, 70);
const COMISION_RE = /COMISION|COBRO T\/C|COBRO TRANSACCION|COBRO AFILIAC|ITBMS T\/C|ITBMS COMISION|CARGO POR|CARGO MENSUAL|MANEJO DE CUENTA/;
/** El tipo que se sabe sin IA (por cómo lo escribe el banco), o null. */
export function tipoFijo(m) {
  const d = String(m.descripcion ?? '').toUpperCase();
  if (m.monto < 0) return COMISION_RE.test(d) ? 'comision' : null;
  const c = canalDe(m.descripcion);
  return c === 'tarjeta' || c === 'yappy' || c === 'plataforma' || c === 'vales' || c === 'efectivo' ? c : null;
}
/** Los patrones que todavía no tienen tipo (ni fijo ni guardado), con cuántos son y un ejemplo: los más repetidos primero. */
export function patronesSinTipo(movs, guardados, max = 400) {
  const por = new Map();
  for (const m of movs) {
    if (!m.monto || tipoFijo(m)) continue;
    const p = patronDe(m.descripcion), s = m.monto > 0 ? 'entra' : 'sale', k = `${s}|${p}`;
    if (!p || guardados.has(k)) continue;
    const x = por.get(k) ?? por.set(k, { texto: p, sentido: s, n: 0, total: 0, ejemplo: String(m.descripcion).slice(0, 80) }).get(k);
    x.n++; x.total = c2(x.total + m.monto);
  }
  return [...por.values()].sort((a, b) => b.n - a.n || Math.abs(b.total) - Math.abs(a.total)).slice(0, max);
}
/** Una regla que se puede crear de un filtro: { contiene, sentido, contra_cuenta, nombre } o null (si su tipo no va a una cuenta fija). */
export function reglaDeFiltro(f) {
  const cuenta = TIPOS_BANCO[f.categoria]?.cuenta?.[f.sentido];
  const palabra = simple(f.palabra || '').replace(/#/g, '').trim();
  if (!cuenta || palabra.length < 3 || !simple(f.patron).includes(palabra)) return null;
  return { contiene: palabra, sentido: f.sentido, contra_cuenta: cuenta, nombre: f.nombre || TIPOS_BANCO[f.categoria].nombre };
}
