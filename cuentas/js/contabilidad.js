/* Enlaza Cuentas — la contabilidad formal (partida doble), sin pantallas ni base: funciones puras.

   Los asientos de ventas, cobros, gastos y banco se calculan aquí cada vez (base de efectivo: se registra cuando
   entra o sale el dinero); los de ajuste los escribe el contador y vienen de la tabla asientos. Con todos juntos
   salen el libro diario, el mayor, el balance de comprobación, el estado de resultados y el balance general.

   Catálogo de cuentas simplificado para una PYME en Panamá (el contador puede usar otras cuentas en sus asientos). */

export const CATALOGO = [
  ['1101', 'Caja', 'activo'], ['1102', 'Bancos', 'activo'], ['1103', 'Cuentas por cobrar', 'activo'], ['1104', 'ITBMS pagado (crédito fiscal)', 'activo'], ['1105', 'ITBMS retenido por clientes', 'activo'], ['1106', 'Adelantos y préstamos a empleados', 'activo'], ['1107', 'Inventario de mercancías e insumos', 'activo'],
  ['1201', 'Mobiliario y equipo', 'activo'], ['1202', 'Depreciación acumulada', 'activo'],
  ['2101', 'Cuentas por pagar', 'pasivo'], ['2102', 'ITBMS por pagar', 'pasivo'], ['2103', 'Planilla y CSS por pagar', 'pasivo'], ['2104', 'Préstamos por pagar', 'pasivo'], ['2105', 'Impuesto sobre la renta por pagar', 'pasivo'], ['2106', 'ITBMS retenido por pagar', 'pasivo'], ['2107', 'ISR retenido a empleados por pagar', 'pasivo'], ['2108', 'Prestaciones laborales por pagar', 'pasivo'], ['2109', 'Salarios por pagar', 'pasivo'],
  ['3101', 'Capital', 'patrimonio'], ['3102', 'Utilidades retenidas', 'patrimonio'], ['3103', 'Retiros del dueño', 'patrimonio'],
  ['4101', 'Ventas', 'ingreso'], ['4102', 'Otros ingresos', 'ingreso'], ['4103', 'Devoluciones y descuentos en ventas', 'ingreso'],
  ['5101', 'Compras e insumos', 'gasto'], ['5102', 'Alquiler', 'gasto'], ['5103', 'Planilla', 'gasto'], ['5104', 'Servicios (luz, agua, internet)', 'gasto'],
  ['5105', 'Transporte y combustible', 'gasto'], ['5106', 'Publicidad', 'gasto'], ['5107', 'Comisiones bancarias', 'gasto'], ['5108', 'Impuestos', 'gasto'],
  ['5109', 'Mantenimiento', 'gasto'], ['5110', 'Depreciación', 'gasto'], ['5115', 'Pérdida por baja de activos', 'gasto'], ['5116', 'Impuesto sobre la renta', 'gasto'], ['5113', 'Cuotas patronales', 'gasto'], ['5114', 'Prestaciones laborales (XIII, vacaciones, prima)', 'gasto'], ['5199', 'Otros gastos', 'gasto'],
];
const POR_CODIGO = new Map(CATALOGO.map(([c, n, t]) => [c, { codigo: c, nombre: n, tipo: t }]));
// cuentas del negocio que no están en el catálogo base (sus otras cuentas bancarias: 1102-02, 1102-03…)
const EXTRA = new Map();
export function cuentasPropias(lista) {
  EXTRA.clear();
  for (const [c, n, t] of lista) if (!POR_CODIGO.has(c)) EXTRA.set(c, { codigo: c, nombre: n, tipo: t || cuenta(c).tipo });
}
/** El catálogo con las cuentas propias del negocio: [[codigo, nombre, tipo]], en orden de código. */
export const catalogoCompleto = () => [...CATALOGO, ...[...EXTRA.values()].map(x => [x.codigo, x.nombre, x.tipo])].sort(([a], [b]) => a.localeCompare(b));
export const cuenta = c => POR_CODIGO.get(c) ?? EXTRA.get(c) ?? { codigo: c, nombre: `Cuenta ${c}`, tipo: c?.[0] === '1' ? 'activo' : c?.[0] === '2' ? 'pasivo' : c?.[0] === '3' ? 'patrimonio' : c?.[0] === '4' ? 'ingreso' : 'gasto' };
const GASTO_A_CUENTA = { 'Compras e insumos': '5101', Alquiler: '5102', Planilla: '5103', 'Servicios (luz, agua, internet)': '5104', 'Transporte y combustible': '5105',
  Publicidad: '5106', 'Comisiones y bancos': '5107', Impuestos: '5108', Mantenimiento: '5109', Otros: '5199' };
export const cuentaDeGasto = cat => GASTO_A_CUENTA[cat] ?? '5199';
// el dinero en efectivo va a Caja; tarjeta, Yappy y transferencias, al banco
// (si el banco lo cuadró con un movimiento de otra cuenta bancaria, va a esa cuenta; ver asientos)
const c2 = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };

/**
 * Todos los asientos, en orden de fecha. datos = { ventas, cobros, gastos, pagos, cobranzas, manuales, banco }.
 * Las ventas a crédito van a Cuentas por cobrar (1103); cada cobro (cobranza) las baja y entra a caja o banco.
 * Cada asiento: { id, fecha, descripcion, origen: 'venta'|'cobro'|'gasto'|'pago'|'manual', ref, lineas: [{ cuenta, debe, haber }] }.
 * Las compras a crédito (forma 'credito') van a Cuentas por pagar; cada pago las baja y sale de caja o banco.
 * banco: los movimientos clasificados en una cuenta contable ({ id, fecha, descripcion, monto, cuenta, contra }) o
 * divididos ({ …, partes: [{ tipo: 'cuenta', contra, monto }] }): cada uno es un asiento entre su banco y esa cuenta.
 * cuentaPorRef: a qué cuenta bancaria fue cada venta, cobro, gasto o pago que el banco cuadró (si no, 1102).
 * despues: [{ ref, cuenta, fecha, mov }] los que el banco recibió en un mes posterior y en otra cuenta (se traspasan ese día).
 * fotos: lo que se guardó al cerrar cada mes ([{ mes, categorias: { nombre: cuenta } }]): en lo cerrado manda la foto, no
 * la cuenta que la categoría tenga hoy. isr: { año: impuesto sobre la renta } de los años cerrados.
 */
export function asientos({ ventas = [], cobros = [], gastos = [], pagos = [], cobranzas = [], notas = [], manuales = [], banco = [], activos = [], recurrentes = [], ejercicios = [], otros = [], hasta = '', cuentaPorRef = new Map(), despues = [], cuentaCategoria = new Map(), fotos = [], isr = {} }) {
  const A = [];
  const cerradas = [...fotos].sort((a, b) => a.mes.localeCompare(b.mes));
  const cuentaEn = (categoria, fecha) => { const foto = cerradas.find(x => x.mes >= String(fecha).slice(0, 7));
    return (foto?.categorias ? foto.categorias[categoria] : cuentaCategoria.get(categoria)) ?? cuentaDeGasto(categoria); };
  const dinero = (forma, ref) => forma === 'efectivo' ? '1101' : cuentaPorRef.get(ref) ?? '1102';
  // una compra a crédito queda en Cuentas por pagar hasta que se paga
  const cuentaDeGastoPagado = (forma, ref) => forma === 'credito' ? '2101' : dinero(forma, ref);
  for (const v of ventas) {
    const neto = c2(v.monto - (v.itbms || 0));
    A.push({ id: `v-${v.id}`, fecha: v.fecha, descripcion: `Venta${v.cliente ? ` a ${v.cliente}` : ''}${v.concepto ? ` · ${v.concepto}` : ''}`, origen: 'venta', ref: v.id,
      lineas: [{ cuenta: v.forma === 'credito' ? '1103' : dinero(v.forma, v.id), debe: c2(v.monto), haber: 0 }, { cuenta: '4101', debe: 0, haber: neto }, ...(v.itbms ? [{ cuenta: '2102', debe: 0, haber: c2(v.itbms) }] : [])] });
  }
  for (const c of cobros) {
    const itbms = c2(c.itbms || 0);
    A.push({ id: `c-${c.id}`, fecha: c.fecha, descripcion: `Cobro ${c.referencia || ''} a ${c.cliente}`.replace(/\s+/g, ' '), origen: 'cobro', ref: c.id,
      lineas: [{ cuenta: cuentaPorRef.get(c.id) ?? '1102', debe: c2(c.monto), haber: 0 }, { cuenta: '4101', debe: 0, haber: c2(c.monto - itbms) }, ...(itbms ? [{ cuenta: '2102', debe: 0, haber: itbms }] : [])] });
  }
  // un gasto con el que se compró un activo fijo va a la cuenta del activo, no a gastos del mes
  const gastoActivo = new Map(activos.filter(a => a.gasto_id && !a.anulado_el).map(a => [a.gasto_id, a.cuenta_activo || '1201']));
  for (const g of gastos) {
    const neto = c2(g.monto - (g.itbms || 0));
    A.push({ id: `g-${g.id}`, fecha: g.fecha, descripcion: `${g.proveedor || 'Gasto'}${g.concepto ? ` · ${g.concepto}` : ''}`, origen: 'gasto', ref: g.id,
      lineas: [{ cuenta: gastoActivo.get(g.id) ?? cuentaEn(g.categoria, g.fecha), debe: neto, haber: 0 }, ...(g.itbms ? [{ cuenta: '1104', debe: c2(g.itbms), haber: 0 }] : []), { cuenta: cuentaDeGastoPagado(g.forma, g.id), debe: 0, haber: c2(g.monto) }] });
  }
  for (const p of pagos) A.push({ id: `p-${p.id}`, fecha: p.fecha, descripcion: `Pago a ${p.proveedor || 'proveedor'}${p.factura ? ` · ${p.factura}` : ''}`, origen: 'pago', ref: p.id,
    lineas: [{ cuenta: '2101', debe: c2(p.monto + (p.itbms_retenido || 0)), haber: 0 }, { cuenta: dinero(p.forma, p.id), debe: 0, haber: c2(p.monto) }, ...(p.itbms_retenido ? [{ cuenta: '2106', debe: 0, haber: c2(p.itbms_retenido) }] : [])] });
  // cobros de ventas a crédito: entra el dinero y baja lo que el cliente debe
  for (const c of cobranzas) A.push({ id: `k-${c.id}`, fecha: c.fecha, descripcion: `Cobro a ${c.cliente || 'cliente'}${c.factura ? ` · ${c.factura}` : ''}`, origen: 'cobranza', ref: c.id,
    lineas: [{ cuenta: dinero(c.forma, c.id), debe: c2(c.monto), haber: 0 }, ...(c.itbms_retenido ? [{ cuenta: '1105', debe: c2(c.itbms_retenido), haber: 0 }] : []), { cuenta: '1103', debe: 0, haber: c2(c.monto + (c.itbms_retenido || 0)) }] });
  // notas de crédito: devoluciones y descuentos (bajan ventas o el gasto, el ITBMS y la deuda, o se devolvió el dinero)
  for (const n of notas) {
    const neto = c2(n.monto - (n.itbms || 0)), contra = n.forma === 'credito' ? (n.tipo === 'venta' ? '1103' : '2101') : dinero(n.forma, n.id);
    A.push({ id: `n-${n.id}`, fecha: n.fecha, descripcion: `Nota de crédito${n.numero ? ` ${n.numero}` : ''} · ${n.nombre || ''}${n.motivo ? ` · ${n.motivo}` : ''}`.replace(/ · $/, ''), origen: 'nota', ref: n.id,
      lineas: n.tipo === 'venta'
        ? [{ cuenta: '4103', debe: neto, haber: 0 }, ...(n.itbms ? [{ cuenta: '2102', debe: c2(n.itbms), haber: 0 }] : []), { cuenta: contra, debe: 0, haber: c2(n.monto) }]
        : [{ cuenta: contra, debe: c2(n.monto), haber: 0 }, { cuenta: n.categoria ? cuentaEn(n.categoria, n.fechaFactura || n.fecha) : n.cuentaGasto || '5199', debe: 0, haber: neto }, ...(n.itbms ? [{ cuenta: '1104', debe: 0, haber: c2(n.itbms) }] : [])] });
  }
  // activos fijos: la compra (si no vino de un gasto) y su depreciación de cada mes
  for (const a of activos) {
    if (a.anulado_el) continue;
    if (!a.gasto_id && !a.apertura) A.push({ id: `af-${a.id}`, fecha: a.fecha, descripcion: `Compra de ${a.nombre}`, origen: 'activo', ref: a.id,
      lineas: [{ cuenta: a.cuenta_activo || '1201', debe: c2(a.costo), haber: 0 }, ...(a.itbms > 0 ? [{ cuenta: '1104', debe: c2(a.itbms), haber: 0 }] : []), { cuenta: a.pagado_con || '1102', debe: 0, haber: c2(a.costo + (a.itbms || 0)) }] });
  }
  if (hasta) A.push(...depreciaciones(activos, hasta));
  for (const a of activos) {
    if (a.anulado_el || !a.baja_el || (hasta && a.baja_el > hasta)) continue;
    const acum = c2((a.apertura ? a.depreciacion_inicial || 0 : 0) + depreciaciones([a], a.baja_el).reduce((s, d) => s + d.lineas[0].debe, 0)), perdida = c2(a.costo - acum);
    A.push({ id: `ab-${a.id}`, fecha: a.baja_el, descripcion: `Baja de ${a.nombre}`, origen: 'activo', ref: a.id,
      lineas: [...(acum ? [{ cuenta: '1202', debe: acum, haber: 0 }] : []), ...(perdida > 0 ? [{ cuenta: '5115', debe: perdida, haber: 0 }] : []), { cuenta: a.cuenta_activo || '1201', debe: 0, haber: c2(a.costo) }] });
  }
  // movimientos del banco clasificados en una cuenta (comisiones, aportes, préstamos, traspasos…) o en varias partes
  // (en un movimiento dividido, una parte negativa es lo que el banco descontó, p. ej. la comisión de una liquidación de tarjetas)
  for (const m of banco) {
    const partes = m.partes?.length ? m.partes.filter(p => p.tipo === 'cuenta' && p.contra && p.contra !== 'traspaso') : m.contra && m.contra !== 'traspaso' ? [{ contra: m.contra, monto: Math.abs(m.monto) }] : [];
    if (!partes.length) continue;
    const signo = m.monto > 0 ? 1 : -1, lineas = [];
    for (const p of partes) {
      const efecto = c2(signo * p.monto);   // lo que esa parte metió (+) o sacó (−) del banco
      if (!efecto) continue;
      lineas.push(efecto > 0 ? { cuenta: p.contra, debe: 0, haber: efecto } : { cuenta: p.contra, debe: -efecto, haber: 0 });
    }
    const neto = c2(lineas.reduce((s, l) => s + l.haber - l.debe, 0));
    if (!neto) continue;
    const banc = neto > 0 ? { cuenta: m.cuenta || '1102', debe: neto, haber: 0 } : { cuenta: m.cuenta || '1102', debe: 0, haber: -neto };
    A.push({ id: `b-${m.id}`, fecha: m.fecha, descripcion: m.descripcion || 'Movimiento del banco', origen: 'banco', ref: m.id, lineas: neto > 0 ? [banc, ...lineas] : [...lineas, banc] });
  }
  // dinero que llegó en un mes posterior al del documento y a otra cuenta: el documento no se reescribe (su mes puede
  // estar cerrado); se anota el traspaso el día que llegó
  if (despues.length) {
    const documentos = new Map(A.filter(a => ['venta', 'cobro', 'gasto', 'pago', 'cobranza', 'nota'].includes(a.origen)).map(a => [a.ref, a]));
    const linea = (cuenta, m) => m > 0 ? { cuenta, debe: m, haber: 0 } : { cuenta, debe: 0, haber: -m };
    for (const t of despues) {
      const a = documentos.get(t.ref), l = a?.lineas.find(x => x.cuenta === (cuentaPorRef.get(t.ref) ?? '1102'));
      const monto = l ? c2(l.debe - l.haber) : 0;
      if (monto && l.cuenta !== t.cuenta) A.push({ id: `tb-${t.ref}`, fecha: t.fecha, descripcion: `Traspaso entre cuentas · ${a.descripcion}`, origen: 'banco', ref: t.mov, lineas: [linea(t.cuenta, monto), linea(l.cuenta, -monto)] });
    }
  }
  for (const m of manuales) A.push({ id: `m-${m.id}`, fecha: m.fecha, descripcion: m.descripcion || 'Asiento de ajuste', origen: 'manual', ref: m.id,
    lineas: (m.lineas || []).map(l => ({ cuenta: String(l.cuenta), debe: c2(l.debe), haber: c2(l.haber) })) });
  // asientos que se repiten cada mes (provisiones, amortizaciones…), desde su mes de inicio hasta hoy o hasta que se detengan
  if (hasta) for (const r of recurrentes) {
    for (let m = r.desde; m <= hasta.slice(0, 7) && (!r.hasta || m <= r.hasta); m = mesSiguiente(m)) {
      const f = `${m}-${String(Math.min(28, r.dia || 28)).padStart(2, '0')}`;
      if (f > hasta) break;
      A.push({ id: `r-${r.id}-${m}`, fecha: f, descripcion: r.descripcion, origen: 'recurrente', ref: r.id, lineas: (r.lineas || []).map(l => ({ cuenta: String(l.cuenta), debe: c2(l.debe), haber: c2(l.haber) })) });
    }
  }
  // otros asientos ya armados (las planillas aprobadas)
  A.push(...otros);
  if (hasta) A.push(...liquidacionesItbms(A, { gastos, notas, activos, hasta }));
  // impuesto sobre la renta de los años cerrados: queda por pagar (2105) y el pago al banco lo baja
  for (const anio of [...ejercicios].sort()) { const m = c2(isr?.[anio]);
    if (m > 0) A.push({ id: `isr-${anio}`, fecha: `${anio}-12-31`, descripcion: `Impuesto sobre la renta de ${anio}`, origen: 'isr', ref: String(anio), lineas: [{ cuenta: '5116', debe: m, haber: 0 }, { cuenta: '2105', debe: 0, haber: m }] }); }
  // cierre del año: los ingresos y gastos del año pasan a Utilidades retenidas (al 31 de diciembre)
  for (const anio of [...ejercicios].sort()) {
    const S = saldos(A, `${anio}-01-01`, `${anio}-12-31`), lineas = [];
    for (const [c, x] of S) { const t = cuenta(c).tipo; if ((t === 'ingreso' || t === 'gasto') && x.saldo) lineas.push(x.saldo > 0 ? { cuenta: c, debe: 0, haber: x.saldo } : { cuenta: c, debe: -x.saldo, haber: 0 }); }
    const d = c2(lineas.reduce((s, l) => s + l.debe - l.haber, 0));
    if (!lineas.length) continue;
    lineas.push(d > 0 ? { cuenta: '3102', debe: 0, haber: d } : { cuenta: '3102', debe: -d, haber: 0 });
    A.push({ id: `cierre-${anio}`, fecha: `${anio}-12-31`, descripcion: `Cierre del año ${anio}: ${d >= 0 ? 'utilidad' : 'pérdida'} a utilidades retenidas`, origen: 'cierre', ref: String(anio), lineas });
  }
  return A.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.origen === 'cierre') - (b.origen === 'cierre') || a.id.localeCompare(b.id));
}

/**
 * La liquidación mensual del ITBMS: al terminar cada mes, el que se pagó en compras (1104) y el que retuvieron los
 * clientes (1105) se restan del cobrado (2102). En 2102 queda lo que dice el formulario 430 que hay que pagar; lo que sobre
 * a favor sigue en 1104 y 1105 para el mes siguiente. El ITBMS de facturas sin RUC del proveedor no se resta (no cuenta
 * como crédito): se queda en 1104 hasta que se le ponga el RUC o el contador lo pase a gasto.
 * Como en el 430, el crédito de un mes no borra lo que quedó sin pagar de meses anteriores: solo se resta de lo cobrado
 * en ese mes. Los pagos a la DGI y la deuda de los saldos iniciales no cuentan como cobrado. Si las devoluciones de
 * compras superan el crédito del mes, la diferencia pasa a lo que se debe.
 */
function liquidacionesItbms(A, { gastos, notas, activos, hasta }) {
  const meses = new Map(), de = f => { const m = String(f).slice(0, 7); if (!meses.has(m)) meses.set(m, { cobrado: 0, pagado: 0, retenido: 0, sinRuc: 0 }); return meses.get(m); };
  const esCaja = c => c === '1101' || String(c).startsWith('1102');
  const noEsCobrado = a => String(a.descripcion).startsWith('Saldos iniciales al ') || (['banco', 'manual', 'recurrente'].includes(a.origen) && a.lineas.some(l => esCaja(l.cuenta)));
  for (const a of A) for (const l of a.lineas) {
    if (l.cuenta === '2102') { if (!noEsCobrado(a)) de(a.fecha).cobrado += l.haber - l.debe; }
    else if (l.cuenta === '1105') de(a.fecha).retenido += l.debe - l.haber;
    else if (l.cuenta === '1104') { de(a.fecha).pagado += l.debe - l.haber; if (a.origen === 'manual') de(a.fecha).sinRuc -= l.haber; }
  }
  for (const g of gastos) if (g.itbms && !String(g.proveedor_ruc || '').trim()) de(g.fecha).sinRuc += g.itbms;
  for (const a of activos) if (a.itbms > 0 && !a.anulado_el && !a.gasto_id && !String(a.proveedor_ruc || '').trim()) de(a.fecha).sinRuc += a.itbms;
  for (const n of notas) if (n.sinRuc && n.itbms) de(n.fecha).sinRuc -= n.itbms;
  const out = [];
  let cobrado = 0, pagado = 0, retenido = 0, sinRuc = 0;
  for (const m of [...meses.keys()].sort()) {
    const x = meses.get(m), fin = finDeMes(m);
    if (fin > hasta) break;
    cobrado = c2(cobrado + x.cobrado); pagado = c2(pagado + x.pagado); retenido = c2(retenido + x.retenido); sinRuc = c2(Math.max(0, sinRuc + x.sinRuc));
    const disponible = c2(pagado - sinRuc), delMes = Math.max(0, cobrado);
    const credito = disponible < 0 ? disponible : Math.min(delMes, disponible), ret = Math.max(0, Math.min(c2(delMes - credito), retenido)), total = c2(credito + ret);
    if (credito || ret) {
      const linea = (cuenta, debe) => debe > 0 ? { cuenta, debe, haber: 0 } : { cuenta, debe: 0, haber: c2(-debe) };
      out.push({ id: `itbms-${m}`, fecha: fin, descripcion: `Liquidación del ITBMS de ${m.slice(5)}/${m.slice(0, 4)}`, origen: 'itbms', ref: m,
        lineas: [...(total ? [linea('2102', total)] : []), ...(credito ? [linea('1104', c2(-credito))] : []), ...(ret ? [linea('1105', -ret)] : [])] });
    }
    // lo que queda por pagar del mes se queda en 2102; solo un saldo a favor en ventas (devoluciones) pasa al siguiente
    cobrado = Math.min(0, c2(cobrado - total)); pagado = c2(pagado - credito); retenido = c2(retenido - ret);
  }
  return out;
}

/** Numera los asientos como en el libro diario: 1, 2, 3… en orden de fecha, desde el 1 en cada año. */
export function numerar(A) {
  let anio = '', n = 0;
  return A.map(a => { if (a.fecha.slice(0, 4) !== anio) { anio = a.fecha.slice(0, 4); n = 0; } return { ...a, numero: ++n }; });
}

/** Las fechas de un periodo que termina en el mes m (AAAA-MM): el mes, el trimestre o lo acumulado del año. */
export function periodo(m, tipo = 'mes') {
  const [a, mm] = m.split('-').map(Number);
  const fin = new Date(Date.UTC(a, mm, 0)).toISOString().slice(0, 10);
  const ini = tipo === 'anio' ? 1 : tipo === 'trimestre' ? Math.floor((mm - 1) / 3) * 3 + 1 : mm;
  return { desde: `${a}-${String(ini).padStart(2, '0')}-01`, hasta: fin };
}

/** ¿Cuadra el asiento? (debe = haber, al centavo, y al menos dos líneas con monto) */
export function asientoValido(lineas) {
  const L = (lineas || []).filter(l => c2(l.debe) || c2(l.haber));
  const debe = c2(L.reduce((s, l) => s + c2(l.debe), 0)), haber = c2(L.reduce((s, l) => s + c2(l.haber), 0));
  if (L.length < 2) return { ok: false, error: 'Un asiento lleva al menos dos líneas.', debe, haber };
  if (L.some(l => c2(l.debe) && c2(l.haber))) return { ok: false, error: 'Cada línea va al debe o al haber, no a los dos.', debe, haber };
  if (L.some(l => c2(l.debe) < 0 || c2(l.haber) < 0)) return { ok: false, error: 'Los montos van en positivo.', debe, haber };
  const alDebe = new Set(L.filter(l => c2(l.debe)).map(l => String(l.cuenta ?? '')));
  if (L.some(l => c2(l.haber) && l.cuenta && l.cuenta !== '0' && alDebe.has(String(l.cuenta)))) return { ok: false, error: 'La misma cuenta no puede ir en el debe y en el haber.', debe, haber };
  if (debe !== haber) return { ok: false, error: `No cuadra: debe ${debe.toFixed(2)} y haber ${haber.toFixed(2)}.`, debe, haber };
  return { ok: true, debe, haber };
}

const enRango = (f, desde, hasta) => (!desde || f >= desde) && (!hasta || f <= hasta);
/** Saldos por cuenta entre dos fechas (incluidas): { cuenta: { debe, haber, saldo } }. saldo = debe − haber. */
export function saldos(A, desde = '', hasta = '') {
  const S = new Map();
  for (const a of A) if (enRango(a.fecha, desde, hasta)) for (const l of a.lineas) {
    const s = S.get(l.cuenta) ?? { debe: 0, haber: 0 };
    s.debe = c2(s.debe + l.debe); s.haber = c2(s.haber + l.haber); S.set(l.cuenta, s);
  }
  return new Map([...S].map(([c, s]) => [c, { ...s, saldo: c2(s.debe - s.haber) }]).sort(([a], [b]) => a.localeCompare(b)));
}
/** Balance de comprobación (sumas y saldos): por cuenta, el saldo que traía, lo movido en el periodo y el saldo con que
    queda, deudor o acreedor. saldoAnterior y saldo = debe − haber (negativo = acreedor). */
export function comprobacion(A, desde, hasta) {
  const antes = new Map();
  if (desde) for (const [c, s] of saldos(A.filter(a => a.fecha < desde))) if (s.saldo) antes.set(c, s.saldo);
  const del = saldos(A, desde, hasta);
  const filas = [...new Set([...antes.keys(), ...del.keys()])].sort().map(c => {
    const s = del.get(c) ?? { debe: 0, haber: 0, saldo: 0 }, saldoAnterior = antes.get(c) ?? 0, saldo = c2(saldoAnterior + s.saldo);
    return { ...cuenta(c), saldoAnterior, debe: s.debe, haber: s.haber, saldo, deudor: saldo > 0 ? saldo : 0, acreedor: saldo < 0 ? c2(-saldo) : 0 };
  });
  const tot = k => c2(filas.reduce((x, f) => x + f[k], 0));
  const debe = tot('debe'), haber = tot('haber'), deudor = tot('deudor'), acreedor = tot('acreedor');
  return { filas, saldoAnterior: tot('saldoAnterior'), debe, haber, deudor, acreedor, cuadra: debe === haber && deudor === acreedor };
}
/** El mayor de una cuenta: saldo anterior (todo lo de antes de «desde») y sus movimientos con el saldo que va quedando. */
export function mayor(A, codigo, desde, hasta) {
  const t = cuenta(codigo).tipo, deudora = t === 'activo' || t === 'gasto';
  const efecto = l => deudora ? l.debe - l.haber : l.haber - l.debe;
  let inicial = 0;
  if (desde) for (const a of A) if (a.fecha < desde) for (const l of a.lineas) if (l.cuenta === codigo) inicial = c2(inicial + efecto(l));
  let saldo = inicial, debe = 0, haber = 0; const filas = [];
  for (const a of A) if (enRango(a.fecha, desde, hasta)) for (const l of a.lineas) if (l.cuenta === codigo) {
    saldo = c2(saldo + efecto(l)); debe = c2(debe + l.debe); haber = c2(haber + l.haber);
    filas.push({ fecha: a.fecha, numero: a.numero, descripcion: a.descripcion, origen: a.origen, debe: l.debe, haber: l.haber, saldo });
  }
  return { cuenta: cuenta(codigo), naturaleza: deudora ? 'deudora' : 'acreedora', inicial, filas, debe, haber, saldo };
}
/** Estado de resultados: ingresos − gastos del periodo (sin el asiento de cierre del año, que los lleva a cero). */
export function resultados(A, desde, hasta, { conCierre = false } = {}) {
  const S = saldos(conCierre ? A : A.filter(a => a.origen !== 'cierre'), desde, hasta);
  const lista = tipo => [...S].filter(([c]) => cuenta(c).tipo === tipo).map(([c, s]) => ({ ...cuenta(c), monto: tipo === 'ingreso' ? c2(s.haber - s.debe) : c2(s.debe - s.haber) })).filter(x => x.monto);
  const ingresos = lista('ingreso'), gastos = lista('gasto');
  const ti = c2(ingresos.reduce((s, x) => s + x.monto, 0)), tg = c2(gastos.reduce((s, x) => s + x.monto, 0));
  // costo de ventas: compras e insumos ajustadas por el inventario (si se cuenta); margen bruto sobre las ventas
  const costoVentas = c2(gastos.find(x => x.codigo === '5101')?.monto ?? 0), bruta = c2(ti - costoVentas);
  return { ingresos, gastos, totalIngresos: ti, totalGastos: tg, utilidad: c2(ti - tg), costoVentas, utilidadBruta: bruta, margenBruto: ti ? Math.round(bruta / ti * 1000) / 10 : 0 };
}
/** Balance general a una fecha: activos = pasivos + patrimonio (con el resultado acumulado). */
export function balance(A, hasta) {
  const S = saldos(A, '', hasta);
  const lista = (tipo, signo) => [...S].filter(([c]) => cuenta(c).tipo === tipo).map(([c, s]) => ({ ...cuenta(c), monto: c2(signo * s.saldo) })).filter(x => x.monto);
  const activos = lista('activo', 1), pasivos = lista('pasivo', -1), patrimonio = lista('patrimonio', -1);
  const r = resultados(A, '', hasta, { conCierre: true });   // lo de años cerrados ya está en Utilidades retenidas
  const ta = c2(activos.reduce((s, x) => s + x.monto, 0)), tp = c2(pasivos.reduce((s, x) => s + x.monto, 0));
  const tpat = c2(patrimonio.reduce((s, x) => s + x.monto, 0) + r.utilidad);
  return { activos, pasivos, patrimonio, resultado: r.utilidad, totalActivos: ta, totalPasivos: tp, totalPatrimonio: tpat, cuadra: c2(ta - tp - tpat) === 0 };
}

const finDeMes = m => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm, 0)).toISOString().slice(0, 10); };
const mesSiguiente = m => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm, 1)).toISOString().slice(0, 7); };
/**
 * Depreciación en línea recta: (costo − valor residual) / vida en meses, desde el mes siguiente a la compra, al cierre de
 * cada mes, hasta «hasta», la baja o hasta depreciar todo (el último mes ajusta los centavos).
 */
export function depreciaciones(activos, hasta) {
  const A = [];
  for (const a of activos) {
    if (a.anulado_el) continue;
    // un activo de los saldos iniciales sigue desde la apertura con lo que le falta depreciar
    const total = c2(a.costo - (a.valor_residual || 0) - (a.apertura ? a.depreciacion_inicial || 0 : 0)), cuota = c2(total / a.vida_meses);
    let m = mesSiguiente(a.fecha.slice(0, 7)), llevado = 0, k = 0;
    while (k < a.vida_meses && finDeMes(m) <= hasta && (!a.baja_el || finDeMes(m) <= a.baja_el)) {
      k++; const monto = k === a.vida_meses ? c2(total - llevado) : cuota; llevado = c2(llevado + monto);
      A.push({ id: `dp-${a.id}-${m}`, fecha: finDeMes(m), descripcion: `Depreciación de ${a.nombre} (${k} de ${a.vida_meses})`, origen: 'depreciacion', ref: a.id,
        lineas: [{ cuenta: '5110', debe: monto, haber: 0 }, { cuenta: '1202', debe: 0, haber: monto }] });
      m = mesSiguiente(m);
    }
  }
  return A;
}
/** Valor en libros de un activo a una fecha: costo − depreciación acumulada. */
export function valorEnLibros(a, hasta) {
  const dep = c2((a.apertura ? a.depreciacion_inicial || 0 : 0) + depreciaciones([a], hasta).reduce((s, x) => s + x.lineas[0].debe, 0));
  return { depreciado: dep, valor: c2(a.costo - dep), meses: depreciaciones([a], hasta).length };
}

/**
 * Estado de flujo de efectivo (método directo): cuánto entró y salió de caja y bancos, por actividad.
 * Cada línea que no es caja ni banco aporta lo suyo (haber − debe): un préstamo menos su cargo sale como préstamo y gasto
 * por separado, y una retención resta del cobro o del pago al que pertenece. Los saldos iniciales no son un movimiento:
 * cuentan como efectivo inicial.
 */
export function flujoEfectivo(A, desde, hasta) {
  const esCaja = c => c === '1101' || String(c).startsWith('1102');
  const CUBOS = {   // actividad, nombre si entra dinero, nombre si sale
    activos: ['inversion', 'Venta de activos fijos', 'Compra de activos fijos'], prestamos: ['financiamiento', 'Préstamos recibidos', 'Pago de préstamos'],
    retiros: ['financiamiento', 'Retiros del dueño', 'Retiros del dueño'], aportes: ['financiamiento', 'Aportes del dueño', 'Devolución de aportes'],
    ventas: ['operacion', 'Cobros de ventas', 'Devoluciones a clientes'], planilla: ['operacion', 'Planilla y CSS', 'Planilla y CSS'],
    impuestos: ['operacion', 'Impuestos', 'Impuestos'], gastos: ['operacion', 'Otros cobros', 'Pagos a proveedores y gastos'],
  };
  const VENTAS = ['4101', '4103', '1103'], PLANILLA = ['5103', '5113', '5114', '2103', '2107', '2108', '2109', '1106'];
  const cubo = (c, hayVenta, hayCompra) => {
    if (/^12/.test(c)) return 'activos';
    if (c === '2104') return 'prestamos';
    if (c === '3103') return 'retiros';
    if (/^3/.test(c)) return 'aportes';
    if (VENTAS.includes(c)) return 'ventas';
    if (PLANILLA.includes(c)) return 'planilla';
    if (c === '1105' || c === '2102') return hayVenta ? 'ventas' : 'impuestos';
    if (c === '1104' || c === '2106') return hayCompra ? 'gastos' : 'impuestos';
    return ['5108', '5116', '2105'].includes(c) ? 'impuestos' : 'gastos';
  };
  const G = { operacion: new Map(), inversion: new Map(), financiamiento: new Map() };
  let inicial = 0, final = 0;
  for (const a of A) {
    const caja = c2(a.lineas.filter(l => esCaja(l.cuenta)).reduce((s, l) => s + l.debe - l.haber, 0));
    const apertura = String(a.descripcion).startsWith('Saldos iniciales al ');
    if (a.fecha < desde || (apertura && a.fecha <= hasta)) inicial = c2(inicial + caja);
    if (a.fecha <= hasta) final = c2(final + caja);
    if (apertura || a.fecha < desde || a.fecha > hasta || !a.lineas.some(l => esCaja(l.cuenta))) continue;
    const otras = a.lineas.filter(l => !esCaja(l.cuenta) && (l.debe || l.haber));
    const hayVenta = otras.some(l => VENTAS.includes(l.cuenta)), hayCompra = otras.some(l => l.cuenta === '2101' || l.cuenta === '1107' || (/^5/.test(l.cuenta) && !['5107', '5108', '5116'].includes(l.cuenta)));
    const partes = new Map();
    for (const l of otras) { const k = a.origen === 'activo' && l.cuenta === '1104' ? 'activos' : cubo(l.cuenta, hayVenta, hayCompra); partes.set(k, c2((partes.get(k) ?? 0) + l.haber - l.debe)); }
    for (const [k, monto] of partes) {
      if (!monto) continue;
      const [grupo, entra, sale] = CUBOS[k], nombre = monto > 0 ? entra : sale;
      G[grupo].set(nombre, c2((G[grupo].get(nombre) ?? 0) + monto));
    }
  }
  const lista = g => [...G[g]].map(([nombre, monto]) => ({ nombre, monto })).filter(x => x.monto).sort((a, b) => b.monto - a.monto);
  const tot = l => c2(l.reduce((s, x) => s + x.monto, 0));
  const operacion = lista('operacion'), inversion = lista('inversion'), financiamiento = lista('financiamiento');
  const neto = c2(tot(operacion) + tot(inversion) + tot(financiamiento));
  return { operacion, inversion, financiamiento, totalOperacion: tot(operacion), totalInversion: tot(inversion), totalFinanciamiento: tot(financiamiento), neto, inicial, final, cuadra: c2(inicial + neto) === final };
}
export const CATALOGO_BASE = CATALOGO;

/** Estado de resultados por mes de un año (comparativo): cada cuenta con sus 12 meses y el total. */
export function comparativo(A, anio) {
  const meses = Array.from({ length: 12 }, (_, k) => `${anio}-${String(k + 1).padStart(2, '0')}`);
  const R = meses.map(m => resultados(A, `${m}-01`, finDeMes(m)));
  const fila = (tipo) => { const M = new Map(); R.forEach((r, k) => (tipo === 'ingreso' ? r.ingresos : r.gastos).forEach(x => { if (!M.has(x.codigo)) M.set(x.codigo, { codigo: x.codigo, nombre: x.nombre, montos: Array(12).fill(0) }); M.get(x.codigo).montos[k] = x.monto; }));
    return [...M.values()].map(x => ({ ...x, total: c2(x.montos.reduce((s, v) => s + v, 0)) })).sort((a, b) => a.codigo.localeCompare(b.codigo)); };
  return { meses, ingresos: fila('ingreso'), gastos: fila('gasto'), totalIngresos: R.map(r => r.totalIngresos), totalGastos: R.map(r => r.totalGastos), utilidad: R.map(r => r.utilidad) };
}
