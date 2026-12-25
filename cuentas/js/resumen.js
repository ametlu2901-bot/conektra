/* Enlaza Cuentas — las cuentas del Resumen: lo que responde un dueño al abrir la app.
     • ¿Cuánto dinero tengo y cuánto me queda libre? (caja y banco, menos lo que ya está comprometido)
     • ¿Voy mejor o peor que el mes pasado? (a la misma fecha, sin ITBMS)
     • ¿Cuándo vence el ITBMS?
   Funciones puras, probadas en pruebas/resumen.test.js. */

const c2 = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };
const moverMes = (m, d) => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm - 1 + d, 1)).toISOString().slice(0, 7); };
const diasDelMes = m => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm, 0)).getUTCDate(); };
const entre = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 86400000);

/**
 * El ITBMS que toca declarar (formulario 430: a más tardar el 15 del mes siguiente).
 * Hasta el día 15 es el del mes anterior; después, el del mes en curso.
 */
export function proximoItbms(hoy) {
  const m = hoy.slice(0, 7), mes = Number(hoy.slice(8, 10)) <= 15 ? moverMes(m, -1) : m;
  const vence = `${moverMes(mes, 1)}-15`;
  return { mes, vence, dias: entre(hoy, vence) };
}

/**
 * El dinero: caja y bancos según lo registrado (saldos del libro hasta hoy), lo comprometido y lo que queda libre.
 * comprometido = [{ concepto, monto }] (ITBMS por declarar, facturas fijas que faltan pagar, cuentas por pagar…).
 */
export function dineroLibre(saldos, comprometido = []) {
  // el banco son todas las cuentas bancarias: la principal (1102) y las demás (1102-02, 1102-03…)
  const caja = c2(saldos.get('1101')?.saldo ?? 0), bancos = c2([...saldos].filter(([c]) => c === '1102' || c.startsWith('1102-')).reduce((s, [, x]) => s + x.saldo, 0));
  const lista = comprometido.filter(x => c2(x.monto) > 0).map(x => ({ ...x, monto: c2(x.monto) }));
  const total = c2(lista.reduce((s, x) => s + x.monto, 0)), disponible = c2(caja + bancos);
  return { caja, bancos, disponible, comprometido: lista, totalComprometido: total, libre: c2(disponible - total) };
}

// lo que ya se debe según los libros y todavía no sale de la caja ni del banco (2108, prestaciones, se paga más adelante)
const DEUDAS = [['2103', 'CSS de planilla por pagar'], ['2109', 'Salarios por pagar'], ['2107', 'Impuesto sobre la renta retenido a empleados'], ['2106', 'ITBMS retenido a proveedores por pagar'], ['2105', 'Impuesto sobre la renta por pagar']];
export const deudasDeLibros = saldos => DEUDAS.map(([c, concepto]) => ({ concepto, monto: c2(-(saldos.get(c)?.saldo ?? 0)) }));

const inicial = a => a.origen === 'manual' && String(a.descripcion).startsWith('Saldos iniciales al ');
/** Lo pagado a la DGI en un mes: lo que se le bajó a 2102 con dinero (banco o asiento), sin contar el neteo con el crédito. */
export function itbmsPagado(A, mes, hasta = `${mes}-31`) {
  let s = 0;
  for (const a of A) {
    if (!['banco', 'manual', 'recurrente'].includes(a.origen) || inicial(a) || !a.fecha.startsWith(mes) || a.fecha > hasta) continue;
    const de = (cuenta, lado) => a.lineas.filter(l => l.cuenta === cuenta).reduce((x, l) => x + l[lado], 0);
    s += Math.max(0, de('2102', 'debe') - de('1104', 'haber') - de('1105', 'haber'));
  }
  return c2(s);
}
/** El ITBMS que se debe hoy: lo atrasado de meses terminados y lo del mes en curso (delMes = lo que da su formulario 430). */
export function itbmsSinPagar(A, hoy, delMes) {
  const m = hoy.slice(0, 7);
  let antes = 0;
  for (const a of A) if (a.fecha < `${m}-01` || inicial(a)) for (const l of a.lineas) if (l.cuenta === '2102') antes += l.haber - l.debe;
  const pagado = itbmsPagado(A, m, hoy);
  return { atrasado: Math.max(0, c2(antes - pagado)), delMes: Math.max(0, c2(delMes - Math.max(0, pagado - Math.max(0, antes)))) };
}

/** Ventas, gastos y ganancia (sin ITBMS) entre dos fechas, solo con ventas y gastos. La pantalla pasa en «cifras» las del
    estado de resultados, para que la ganancia sea la misma en los dos lados. */
function totales(ventas, gastos, desde, hasta) {
  const en = x => x.fecha >= desde && x.fecha <= hasta, neto = x => c2((x.monto || 0) - (x.itbms || 0));
  const v = c2(ventas.filter(en).reduce((s, x) => s + neto(x), 0)), g = c2(gastos.filter(en).reduce((s, x) => s + neto(x), 0));
  return { ventas: v, gastos: g, ganancia: c2(v - g) };
}

/**
 * Cómo va el mes m contra el anterior. Si m es el mes en curso, los dos se cortan en el mismo día (hoy);
 * si ya pasó, se comparan los meses completos. También los gastos que más subieron por categoría.
 */
export function comoVa(ventas, gastos, m, hoy, cifras = (desde, hasta) => totales(ventas, gastos, desde, hasta)) {
  const enCurso = hoy.slice(0, 7) === m, ant = moverMes(m, -1);
  const dia = enCurso ? Number(hoy.slice(8, 10)) : diasDelMes(m);
  const hastaAnt = `${ant}-${String(Math.min(enCurso ? dia : diasDelMes(ant), diasDelMes(ant))).padStart(2, '0')}`;
  const hasta = `${m}-${String(dia).padStart(2, '0')}`;
  const actual = cifras(`${m}-01`, hasta), anterior = cifras(`${ant}-01`, hastaAnt);
  const porCat = (desde, h) => { const M = new Map(); for (const g of gastos) if (g.fecha >= desde && g.fecha <= h) M.set(g.categoria || 'Otros', c2((M.get(g.categoria || 'Otros') ?? 0) + (g.monto || 0) - (g.itbms || 0))); return M; };
  const A = porCat(`${m}-01`, hasta), B = porCat(`${ant}-01`, hastaAnt);
  const subieron = [...A].map(([categoria, monto]) => ({ categoria, monto, antes: B.get(categoria) ?? 0, diferencia: c2(monto - (B.get(categoria) ?? 0)) }))
    .filter(x => x.antes > 0 && x.diferencia >= Math.max(25, x.antes * 0.15)).sort((a, b) => b.diferencia - a.diferencia).slice(0, 3);
  const cambio = (a, b) => b ? Math.round((a - b) / Math.abs(b) * 100) : null;
  return { enCurso, dia, mesAnterior: ant, actual, anterior, subieron,
    cambio: { ventas: cambio(actual.ventas, anterior.ventas), gastos: cambio(actual.gastos, anterior.gastos), ganancia: anterior.ganancia > 0 ? cambio(actual.ganancia, anterior.ganancia) : null } };
}
