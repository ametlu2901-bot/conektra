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
  const caja = c2(saldos.get('1101')?.saldo ?? 0), bancos = c2(saldos.get('1102')?.saldo ?? 0);
  const lista = comprometido.filter(x => c2(x.monto) > 0).map(x => ({ ...x, monto: c2(x.monto) }));
  const total = c2(lista.reduce((s, x) => s + x.monto, 0)), disponible = c2(caja + bancos);
  return { caja, bancos, disponible, comprometido: lista, totalComprometido: total, libre: c2(disponible - total) };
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
