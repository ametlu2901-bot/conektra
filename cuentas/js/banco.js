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
  { id: 'isr', nombre: 'Pago del impuesto sobre la renta (o anticipo)', contra: '2105', sentido: 'sale' },
  { id: 'impuestos', nombre: 'Otros impuestos (aviso de operación, municipio…)', contra: '5108', sentido: 'sale' },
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
/** El canal de un movimiento por su descripción: tarjeta, clave (débito), enlinea (tarjeta en línea / link de pago),
    yappy, plataforma, vales, efectivo o null (no se sabe). En el BG: «DEPOSITO T/C 001 <comercio>» = tarjeta;
    «DEPOSITO POS-…<comercio>» = Clave; «DEPOSITO TC EPOS …» = en línea (ojo: «DEPOSITO» contiene «EPOS»). */
export function canalDelMovimiento(descripcion) {
  const d = simple(descripcion);
  if (PLATAFORMAS.some(([, r]) => r.test(d))) return 'plataforma';
  if (VALES.some(([, r]) => r.test(d))) return 'vales';
  if (/YAPPY/.test(d)) return 'yappy';
  if (/TC EPOS|LINK DE PAGO/.test(d)) return 'enlinea';
  if (/DEPOSITO POS|^POS-/.test(d) && !/T\/C/.test(d)) return 'clave';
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
/** De dónde viene una venta con tarjeta: 'clave' (débito), 'enlinea' (link de pago) o su forma. */
export function subcanalVenta(v) {
  const t = simple(`${v.concepto ?? ''} ${v.referencia ?? ''}`);
  if (v.forma === 'tarjeta' && /CLAVE|DEBITO/.test(t)) return 'clave';
  if (v.forma === 'tarjeta' && /LINK DE PAGO|EPOS|TARJETA EN LINEA/.test(t)) return 'enlinea';
  return v.forma;
}
/** Cuántos días hábiles (lunes a sábado) hay de a a b. */
// (los feriados no se cuentan aparte: con los datos de farmhouse, el banco deposita tarjetas también en feriados)
export function diasHabiles(a, b) {
  let n = 0, x = Date.parse(a + 'T12:00Z'); const fin = Date.parse(b + 'T12:00Z');
  while (x < fin) { x += 864e5; if (new Date(x).getUTCDay() !== 0) n++; }
  return n;
}
/** Días hábiles que tarda en llegar cada canal (BG: tarjeta 2, Clave y Yappy 1). */
export const LAG_CANAL = { tarjeta: 2, clave: 1, yappy: 1 };
/** De qué plataforma (de delivery o de vales) es un depósito, por cómo lo escribe el banco: 'PedidosYa', 'Pluxee'… o ''. */
export const nombrePlataforma = d => [...PLATAFORMAS, ...VALES].find(([, r]) => r.test(simple(d)))?.[0] ?? '';
/** ¿Puede esta venta estar dentro de este depósito? */
const canalCache = new Map();
const canalDe = d => { if (!canalCache.has(d)) { if (canalCache.size > 5000) canalCache.clear(); canalCache.set(d, canalDelMovimiento(d)); } return canalCache.get(d); };
export function ventaDelCanal(m, v, { hayClave = true } = {}) {
  const c = canalDe(m.descripcion);
  if (v.forma === 'efectivo' || v.forma === 'credito') return false;
  if (c === 'efectivo') return false;
  if (c === 'plataforma' || c === 'vales') return plataformaDe(v) === nombrePlataforma(m.descripcion);
  if (plataformaDe(v)) return false;   // lo de las plataformas solo llega en sus pagos
  const sub = subcanalVenta(v);
  if (c === 'enlinea') return sub === 'enlinea';
  // si el negocio registra Clave aparte, la Clave llega en su propio depósito y la tarjeta en el suyo
  if (c === 'clave') return hayClave ? sub === 'clave' : v.forma === 'tarjeta';
  if (c === 'tarjeta') return v.forma === 'tarjeta' && (!hayClave || sub === 'tarjeta');
  if (c === 'yappy') return v.forma === 'yappy';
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
    if (!k || s.length !== 1 || !['tarjeta', 'clave'].includes(canalDelMovimiento(descripcion))) continue;   // solo los lotes de tarjeta y Clave traen el comercio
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
export function sugerirDeposito(m, ventasLibres, { maxComision = 5, comercios = {}, tasas = {}, hayClave = true } = {}) {
  if (!(m.monto > 0)) return null;
  const canal = canalDe(m.descripcion);
  if (canal === 'efectivo' || canal === 'enlinea') return null;   // el efectivo es caja → banco; lo en línea no trae sucursal ni venta: lo revisa el contador
  let pool = ventasLibres.filter(v => ventaDelCanal(m, v, { hayClave }));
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
  const lote = canal === 'tarjeta' || canal === 'clave';
  const k = lote ? comercioDe(m.descripcion) : '';
  if (k && comercios[k]) pool = pool.filter(v => v.sucursal === comercios[k]);
  // primero cada sucursal por separado (un lote de tarjeta o Clave es de una sola, nunca se mezclan); si ninguna, todas
  // juntas solo para Yappy y lo que no se sabe (Yappy junta todo el negocio en un depósito)
  const grupos = [...new Set(pool.map(v => v.sucursal ?? ''))].map(s => pool.filter(v => (v.sucursal ?? '') === s));
  const deUna = grupos.map(g => sugerirLiquidacion(m, g, maxComision)).filter(Boolean)
    .sort((a, b) => a.pct - b.pct || b.hasta.localeCompare(a.hasta))[0];
  const L = deUna ?? (grupos.length > 1 && !lote ? sugerirLiquidacion(m, pool, maxComision) : null);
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
  tarjeta: { nombre: 'Depósitos de tarjeta' }, clave: { nombre: 'Depósitos de Clave' }, enlinea: { nombre: 'Pagos en línea con tarjeta' }, yappy: { nombre: 'Depósitos de Yappy' }, plataforma: { nombre: 'Pagos de plataformas' },
  vales: { nombre: 'Vales (Pluxee y otros)' }, efectivo: { nombre: 'Depósitos de efectivo', cuenta: { entra: '1101' } },
  cobro_cliente: { nombre: 'Cobros de clientes' }, comision: { nombre: 'Comisiones y cargos del banco', cuenta: { sale: '5107' } },
  impuesto: { nombre: 'Impuestos' },   // sin cuenta fija: el ITBMS y la renta bajan una deuda, los demás son gasto
  css: { nombre: 'CSS', cuenta: { sale: '2103' } }, salario: { nombre: 'Salarios' },
  proveedor: { nombre: 'Pagos a proveedores' }, servicio: { nombre: 'Luz, agua, teléfono e internet', cuenta: { sale: '5104' } },
  alquiler: { nombre: 'Alquiler', cuenta: { sale: '5102' } }, prestamo: { nombre: 'Préstamos', cuenta: { entra: '2104', sale: '2104' } },
  socio: { nombre: 'Aportes y retiros de socios', cuenta: { entra: '3101', sale: '3103' } }, tarjeta_empresa: { nombre: 'Tarjetas de crédito de la empresa' },
  traspaso: { nombre: 'Traspasos entre cuentas' }, devolucion: { nombre: 'Devoluciones y reversos' }, otro: { nombre: 'Otros' },
};
/** El patrón de una descripción: sin números, signos ni espacios de más (así «DEPOSITO T/C 001 908033843» y el del día siguiente son el mismo). */
export const patronDe = d => simple(d).replace(/\d+/g, '#').replace(/[^A-Z#Ñ& ]+/g, ' ').replace(/(# ?)+/g, '# ').replace(/\s+/g, ' ').trim().slice(0, 70);
const COMISION_RE = /COMISION|COBRO T\/C|COBRO TRANSACCION|COBRO AFILIAC|ITBMS T\/C|ITBMS COMISION|CARGO POR|CARGO MENSUAL|MANEJO DE CUENTA/;
// lo que no es una venta ni un gasto, por lo que dice el banco: un aporte o retiro de socio, la planilla, la CSS, un impuesto
const SOCIO_RE = /\bAPORTE\b|\bSOCIOS?\b|RETIRO DE CAPITAL|APORTE DE CAPITAL/;
const SALARIO_RE = /PLANILLA|SALARIO|QUINCENA|\bNOMINA\b|\bSUELDO/;
const CSS_RE = /\bCSS\b|SEGURO SOCIAL|CAJA DE SEGURO/;
const IMPUESTO_RE = /\bDGI\b|\bIMPUESTO|PAGO.*\bITBMS\b|\bISR\b/;   // «renta» sola suele ser el alquiler
const plano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
// palabras que no distinguen a un proveedor o cliente de otro
const GENERICAS = new Set('PANAMA PANAMENA DISTRIBUIDORA DISTRIBUIDOR COMERCIAL COMERCIALIZADORA INVERSIONES SERVICIOS GRUPO EMPRESA EMPRESAS COMPANIA CORPORACION SOCIEDAD ANONIMA RESTAURANTE CLINICA HOTEL TALLER SUPER ALMACEN FERRETERIA IMPORTADORA INDUSTRIAS CONSULTORES ASOCIADOS FUNDACION'.split(' '));
// palabras del propio banco: cortadas, no cuentan como el comienzo de un nombre
const DEL_BANCO = new Set('TRANS TRANSF TRANSFE TRANSFER BANCA PAGOS DEBITO CREDITO CUENTA COMPRA DEPOSITO'.split(' '));
/** ¿La descripción del banco nombra a este proveedor o cliente? (el banco suele cortar los nombres largos) */
export function nombraA(descripcion, nombre) {
  const d = ` ${plano(descripcion)} `, n = plano(nombre);
  if (n.length < 3) return false;
  if (d.includes(` ${n} `)) return true;
  const palabras = d.trim().split(' ');
  return n.split(' ').filter(w => w.length >= 4 && !GENERICAS.has(w)).some(w => palabras.some(x => x === w
    || (w.length >= 6 && x.startsWith(w.slice(0, 6))) || (x.length >= 5 && !DEL_BANCO.has(x) && w.startsWith(x))));
}
/** El tipo que se sabe sin IA (por cómo lo escribe el banco), o null. */
export function tipoFijo(m) {
  const d = simple(m.descripcion);
  if (m.monto < 0) return COMISION_RE.test(d) ? 'comision' : CSS_RE.test(d) ? 'css' : IMPUESTO_RE.test(d) ? 'impuesto' : SALARIO_RE.test(d) ? 'salario' : SOCIO_RE.test(d) ? 'socio' : null;
  if (SOCIO_RE.test(d)) return 'socio';
  const c = canalDe(m.descripcion);
  return ['tarjeta', 'clave', 'enlinea', 'yappy', 'plataforma', 'vales', 'efectivo'].includes(c) ? c : null;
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

/* ------------------------------------------------------------------ conciliación por forma de pago (como la hace un contador)
   Por mes: lo vendido en cada forma de pago contra lo que llegó al banco por ese canal, contando el depósito en el mes
   de la venta (tarjeta: 2 días hábiles después; Clave y Yappy: 1). Lo que no llega exacto depósito por depósito (el banco
   corta el lote a otra hora) se compensa en el mes; así se ve si de verdad falta dinero. */
export const FORMAS_CONCILIAR = [
  ['tarjeta', 'Tarjeta (crédito)'], ['clave', 'Clave (débito)'], ['yappy', 'Yappy'], ['plataforma', 'PedidosYa y otras plataformas'], ['vales', 'Vales (Pluxee)'], ['efectivo', 'Efectivo'],
];
/** De qué forma de conciliar es una venta (o null si no pasa por el banco por un canal propio). */
export function formaConciliar(v, hayClave = true) {
  if (plataformaDe(v)) return VALES.some(([n]) => n === plataformaDe(v)) ? 'vales' : 'plataforma';
  const s = subcanalVenta(v);
  if (s === 'clave') return hayClave ? 'clave' : 'tarjeta';
  if (s === 'tarjeta' || s === 'yappy' || s === 'efectivo') return s;
  return null;
}
/** El día de la venta que corresponde a un depósito (restando los días hábiles de espera de su canal). */
export function diaDeVenta(fecha, canal) {
  let n = LAG_CANAL[canal] ?? 0, x = Date.parse(fecha + 'T12:00Z');
  while (n > 0) { x -= 864e5; if (new Date(x).getUTCDay() !== 0) n--; }
  return new Date(x).toISOString().slice(0, 10);
}
/**
 * Grupos que cuadran al centavo por sucursal y día de venta: los depósitos (cada uno en el día de venta que le toca por su
 * canal) contra las ventas de ese día; si un día solo no da, ese día con el siguiente. Sirve para las tarjetas, donde el
 * banco separa crédito y Clave distinto de como se anotaron en la caja (un ticket de Clave cobrado como crédito): la suma
 * del día sí da exacto. deps: [{ id, monto, suc, dia, sub }] · ventas: [{ id, monto, suc, dia, sub }].
 * Devuelve [{ dep, partes: [{ tipo: 'venta', id, monto }] }]: cada depósito con las ventas (o pedazos) que lo forman.
 */
export function gruposPorDia(deps, ventas, { maxDias = 5 } = {}) {
  const ct = n => Math.round(n * 100), porSuc = new Map();
  const de = (suc) => porSuc.get(suc) ?? porSuc.set(suc, new Map()).get(suc);
  for (const d of deps) { const x = de(d.suc); (x.get(d.dia) ?? x.set(d.dia, { d: [], v: [] }).get(d.dia)).d.push(d); }
  for (const v of ventas) { const x = de(v.suc); (x.get(v.dia) ?? x.set(v.dia, { d: [], v: [] }).get(v.dia)).v.push(v); }
  const salida = [];
  for (const dias of porSuc.values()) {
    const L = [...dias.keys()].sort();
    for (let i = 0; i < L.length;) {
      let hecho = 0;
      for (let k = 1; k <= maxDias && i + k <= L.length && !hecho; k++) {
        if (k > 1 && diasHabiles(L[i], L[i + k - 1]) > k) break;   // solo días seguidos (sin huecos de más)
        const g = L.slice(i, i + k).map(f => dias.get(f)), D = g.flatMap(x => x.d), V = g.flatMap(x => x.v);
        if (!D.length || !V.length) continue;
        if (D.reduce((s, x) => s + ct(x.monto), 0) !== V.reduce((s, x) => s + ct(x.monto), 0)) continue;
        salida.push(...repartir(D, V)); hecho = k;
      }
      i += hecho || 1;
    }
  }
  return salida;
}
/**
 * Efectivo: un depósito «DEPOSITO» (sin sucursal) = días seguidos de ventas en efectivo de UNA sucursal, al centavo, hasta
 * el día del depósito (lo que se fue juntando desde el depósito anterior). Solo si hay una única forma de que dé exacto.
 * deps: [{ id, monto, fecha }] · ventas: [{ id, monto, suc, fecha }]. Devuelve [{ dep, ventas: [ids] }].
 */
export function efectivoPorDias(deps, ventas, { maxDias = 14 } = {}) {
  const usadas = new Set(), salida = [];
  for (const d of [...deps].sort((a, b) => a.fecha.localeCompare(b.fecha) || b.monto - a.monto)) {
    const corridas = combinacionesEfectivo(d, ventas.filter(v => !usadas.has(v.id)), { maxDias });
    if (corridas.length !== 1) continue;   // ninguna o más de una: lo decide la persona (combinacionesEfectivo le muestra las opciones)
    for (const v of corridas[0].vs) usadas.add(v.id);
    salida.push({ dep: d, ventas: corridas[0].vs });
  }
  return salida;
}
/** Las formas de armar un depósito de efectivo con días seguidos de ventas en efectivo de una sucursal (exactas al centavo),
 *  en los maxDias anteriores: [{ suc, vs }]. Si hay una sola, se cuadra sola; si hay varias, la persona elige (hasta max). */
export function combinacionesEfectivo(d, ventas, { maxDias = 14, max = 6 } = {}) {
  const ct = n => Math.round(n * 100), meta = ct(d.monto), corridas = [];
  const desde = new Date(Date.parse(d.fecha + 'T12:00Z') - maxDias * 864e5).toISOString().slice(0, 10);
  const porSuc = new Map();
  for (const v of [...ventas].sort((a, b) => a.fecha.localeCompare(b.fecha))) if (v.fecha <= d.fecha && v.fecha >= desde) (porSuc.get(v.suc) ?? porSuc.set(v.suc, []).get(v.suc)).push(v);
  for (const [suc, ok] of porSuc) {
    for (let i = 0; i < ok.length && corridas.length < max; i++) { let s = 0; for (let j = i; j < ok.length; j++) { s += ct(ok[j].monto); if (s === meta) corridas.push({ suc, vs: ok.slice(i, j + 1) }); if (s >= meta) break; } }
  }
  return corridas;
}
/** Reparte ventas entre depósitos que suman lo mismo: cada depósito primero con las ventas de su mismo tipo (crédito, Clave). */
function repartir(D, V) {
  const ct = n => Math.round(n * 100), queda = new Map(V.map(v => [v.id, ct(v.monto)])), partes = new Map(D.map(d => [d.id, []]));
  const falta = new Map(D.map(d => [d.id, ct(d.monto)]));
  const tomar = (d, v) => { const x = Math.min(falta.get(d.id), queda.get(v.id)); if (x <= 0) return; partes.get(d.id).push({ tipo: 'venta', id: v.id, monto: x / 100 }); falta.set(d.id, falta.get(d.id) - x); queda.set(v.id, queda.get(v.id) - x); };
  const orden = [...D].sort((a, b) => b.monto - a.monto);
  for (const d of orden) for (const v of V) if (v.sub === d.sub) tomar(d, v);
  for (const d of orden) for (const v of V) tomar(d, v);
  return D.map(d => ({ dep: d, partes: partes.get(d.id) }));
}
/** { mes: { forma: { vendido, llego, diferencia, pct } } } de ventas y movimientos (los depósitos en el mes de su venta). */
/** Hasta qué día ya debió llegar al banco una venta de ese día (por los días hábiles de su canal; plataformas y vales ~2 semanas). */
const ESPERA_FORMA = { tarjeta: 2, clave: 1, yappy: 1, efectivo: 3, plataforma: 12, vales: 12 };
function llegaria(fecha, forma) {
  let n = ESPERA_FORMA[forma] ?? 0, x = Date.parse(fecha + 'T12:00Z');
  while (n > 0) { x += 864e5; if (new Date(x).getUTCDay() !== 0) n--; }
  return new Date(x).toISOString().slice(0, 10);
}
export function conciliacionPorForma(ventas, movimientos, { hayClave = true } = {}) {
  const R = {}, de = (m, f) => ((R[m] ??= {})[f] ??= { vendido: 0, llego: 0 });
  // solo cuenta lo vendido cuyo dinero ya debía estar en el extracto (hasta su último movimiento)
  const hasta = movimientos.reduce((a, m) => m.fecha > a ? m.fecha : a, '');
  // lo que ya se cuadró: cada depósito va al mes y a la forma de sus ventas reales (no hace falta estimar); si llegó con
  // comisión descontada (plataformas), cada venta se lleva su parte de lo que de verdad entró
  const porId = new Map(ventas.map(v => [v.id, v])), llegoDe = new Map();
  for (const m of movimientos) {
    if (!(m.monto > 0)) continue;
    const ps = m.cuadra_tipo === 'venta' && porId.has(m.cuadra_id) ? [{ id: m.cuadra_id, monto: m.monto }]
      : (m.partes ?? []).map(p => ({ id: p.tipo === 'venta' ? p.id : p.venta, monto: Math.abs(p.monto) })).filter(p => porId.has(p.id));
    const total = ps.reduce((a, p) => a + p.monto, 0);
    for (const p of ps) llegoDe.set(p.id, (llegoDe.get(p.id) ?? 0) + p.monto * (total ? m.monto / total : 0));
  }
  for (const v of ventas) {
    const f = formaConciliar(v, hayClave); if (!f || !(v.monto > 0)) continue;
    const llego = llegoDe.get(v.id);
    if (llego !== undefined || !hasta || llegaria(v.fecha, f) <= hasta) de(v.fecha.slice(0, 7), f).vendido += v.monto;
    if (llego !== undefined) de(v.fecha.slice(0, 7), f).llego += llego;
  }
  Object.defineProperty(R, 'hasta', { value: hasta, enumerable: false });
  // lo que no se cuadró: al día de venta que le toca por los días de espera de su canal (una estimación)
  for (const m of movimientos) {
    if (!(m.monto > 0) || m.cuadra_tipo === 'venta' && porId.has(m.cuadra_id) || (m.partes ?? []).some(p => porId.has(p.tipo === 'venta' ? p.id : p.venta))) continue;
    const c = canalDe(m.descripcion);
    if (!['tarjeta', 'clave', 'enlinea', 'yappy', 'plataforma', 'vales', 'efectivo'].includes(c)) continue;
    de(diaDeVenta(m.fecha, c).slice(0, 7), c).llego += m.monto;
  }
  for (const x of Object.values(R)) for (const r of Object.values(x)) { r.vendido = c2(r.vendido); r.llego = c2(r.llego); r.diferencia = c2(r.llego - r.vendido); r.pct = r.vendido ? Math.round(r.llego / r.vendido * 1000) / 10 : null; }
  return R;
}
