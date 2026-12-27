/* Enlaza Cuentas — inventario periódico (el de las PYMES). Funciones puras, probadas en pruebas/inventario.test.js.
   Las compras de mercancía e insumos van a 5101 «Compras e insumos». Al aprobar un conteo físico, la diferencia contra el
   inventario anterior se ajusta: Inventario (1107) contra 5101. Así 5101 queda como costo de ventas:
   inventario inicial + compras − inventario final. */

import { aNumero } from './numeros.js?v=44dca4f3';

const c2 = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };

/** Valor de un conteo: cantidad × costo de cada producto. */
export const valorConteo = c => c2((c.lineas ?? []).reduce((s, l) => s + (Number(l.cantidad) || 0) * (Number(l.costo) || 0), 0));

/**
 * Los ajustes de los conteos aprobados (en orden de fecha). inicial: el inventario de los saldos iniciales (si se cargó).
 * Devuelve { asientos, detalle: [{ conteo, anterior, final, ajuste }] }.
 */
export function ajustesInventario(conteos, inicial = 0) {
  let anterior = c2(inicial); const asientos = [], detalle = [];
  for (const c of [...conteos].filter(x => x.estado === 'aprobado' && !x.anulado_el).sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const final = valorConteo(c), ajuste = c2(final - anterior);
    detalle.push({ conteo: c, anterior, final, ajuste });
    if (ajuste) asientos.push({ id: `inv-${c.id}`, fecha: c.fecha, descripcion: `Inventario físico al ${c.fecha}: ${ajuste > 0 ? 'aumentó' : 'bajó'} ${Math.abs(ajuste).toFixed(2)}`, origen: 'inventario', ref: c.id,
      lineas: ajuste > 0 ? [{ cuenta: '1107', debe: ajuste, haber: 0 }, { cuenta: '5101', debe: 0, haber: ajuste }] : [{ cuenta: '5101', debe: -ajuste, haber: 0 }, { cuenta: '1107', debe: 0, haber: -ajuste }] });
    anterior = final;
  }
  return { asientos, detalle };
}

/** Lee una lista pegada (una línea por producto: «nombre; unidad; costo»). */
export function leerLista(texto) {
  return String(texto ?? '').split(/\r?\n/).map(l => l.split(/[;\t]/).map(x => x.trim())).filter(p => p[0])
    .map(([nombre, unidad = 'unidad', costo = '0']) => ({ nombre: nombre.slice(0, 100), unidad: (unidad || 'unidad').slice(0, 30), costo: Math.max(0, aNumero(costo) ?? 0) }));
}
