// Lotes y vencimientos. `p.stock` sigue mandando: los lotes dicen qué parte de esa existencia tiene fecha o número.

const fino = n => Math.round(n * 1000) / 1000;
const orden = l => l.vence || '9999';          // lo que no tiene fecha sale al final
const suma = lista => fino(lista.reduce((s, l) => s + l.cantidad, 0));
/** Un producto que solo trae «vence» (guardado antes de haber lotes) es un lote por bodega. */
const todos = p => p.lotes ?? (p.vence ? Object.entries(p.stock).filter(([, n]) => n > 0).map(([bodega, cantidad]) => ({ bodega, lote: p.lote ?? '', vence: p.vence, cantidad })) : []);

export const lotesDe = (p, bodega = '') => todos(p).filter(l => !bodega || l.bodega === bodega).sort((a, b) => orden(a).localeCompare(orden(b)));
export const vencido = (l, hoy) => Boolean(hoy && l.vence && l.vence < hoy);
export const sinFecha = (p, bodega) => Math.max(0, fino((p.stock[bodega] || 0) - suma(lotesDe(p, bodega))));
export const vencidas = (p, bodega, hoy) => suma(lotesDe(p, bodega).filter(l => vencido(l, hoy)));

/** De dónde saldrían `cantidad`: primero lo que vence antes y al final lo que no tiene lote. Lo vencido solo si se pide. */
export function plan(p, bodega, cantidad, hoy, conVencidos = false) {
  let falta = cantidad;
  const partes = [];
  const tomar = (lote, hay) => { const n = fino(Math.min(hay, falta)); if (n > 0) { partes.push({ lote, cantidad: n }); falta = fino(falta - n); } };
  for (const l of lotesDe(p, bodega)) if (conVencidos || !vencido(l, hoy)) tomar(l, l.cantidad);
  tomar(null, sinFecha(p, bodega));
  return partes;
}

export function asegurar(p) { if (!p.lotes && p.vence) p.lotes = todos(p); }

/** Descuenta de los lotes; hay que llamarla antes de bajar la existencia. Devuelve lo que salió de cada uno. */
export function sacar(p, bodega, cantidad, hoy, conVencidos = false) {
  const partes = plan(p, bodega, cantidad, hoy, conVencidos).filter(x => x.lote);
  const salio = partes.map(({ lote: { bodega: _, ...datos }, cantidad }) => ({ ...datos, cantidad }));
  for (const x of partes) x.lote.cantidad = fino(x.lote.cantidad - x.cantidad);
  return salio;
}

export function meter(p, bodega, partes) {
  p.lotes ??= [];
  for (const { lote = '', vence = '', cantidad, rebaja } of partes) {
    const ya = p.lotes.find(l => l.bodega === bodega && l.lote === lote && l.vence === vence);
    if (ya) ya.cantidad = fino(ya.cantidad + cantidad);
    else p.lotes.push({ bodega, lote, vence, cantidad, ...(rebaja ? { rebaja } : {}) });
  }
}

/** Quita los lotes agotados y deja en el producto la fecha que llega primero. */
export function sincronizar(p) {
  if (!p.lotes) return;
  p.lotes = p.lotes.filter(l => l.cantidad > 0);
  const primero = lotesDe(p).find(l => l.vence);
  p.vence = primero?.vence ?? '';
  p.lote = primero?.lote ?? '';
}

/** Le pone lote y fecha a existencia que ya estaba. Devuelve a cuántos se les puso. */
export function fechar(p, bodega, { lote = '', vence = '', cantidad }) {
  asegurar(p);
  const n = fino(Math.min(cantidad ?? Infinity, sinFecha(p, bodega)));
  if (n > 0) { meter(p, bodega, [{ lote, vence, cantidad: n }]); sincronizar(p); }
  return n;
}
