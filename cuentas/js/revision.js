/* Enlaza Cuentas — revisión automática de una factura nueva contra lo que el negocio ya tiene.
   JavaScript puro: lo usan la función del correo (Deno) y la pantalla (navegador). La copia del navegador es
   js/revision.js y debe ser idéntica (lo comprueba pruebas/revision.test.js).

   Para cada gasto leído responde:
     • avisos: lo que una persona debe mirar (grave) o solo saber (leve);
     • sugerido: el gasto con lo que ya se sabe del proveedor (su nombre de siempre, RUC y categoría);
     • seguro: sin avisos graves → se puede registrar solo;
     • banco: el movimiento del banco con el que cuadra (único, mismo monto, ±7 días), si lo hay.
   Aprende sin reglas aparte: cuando alguien corrige la categoría de un proveedor y lo registra, la próxima factura
   de ese proveedor ya sale con esa categoría (se toma del historial). */

const RECURRENTES = ['Alquiler', 'Servicios (luz, agua, internet)', 'Publicidad', 'Comisiones y bancos', 'Planilla'];
const SUFIJOS = /\b(s\.?\s?a|s\.?\s?de\s?r\.?\s?l|inc|corp|corporation|ltd|llc|de panama|panama)\b\.?/g;
const plata = n => { n = Number(n) || 0; return Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100; };
const usd = n => `$${plata(n).toFixed(2)}`;
const dias = (a, b) => Math.abs((new Date(a + 'T12:00Z') - new Date(b + 'T12:00Z')) / 86400000);
const fechaTexto = f => new Date(f + 'T12:00Z').toLocaleDateString('es-PA', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const hoyPanama = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
/** ¿La fecha leída tiene sentido? '' si sí (o si no hay). Si no existe, es del futuro (hasta 3 días se aceptan) o de
 *  hace más de 400 días (ahí ya no se puede ver si está repetida), dice qué le pasa. */
export function fechaRara(fecha, hoy = hoyPanama()) {
  if (!fecha) return '';
  const t = Date.parse(fecha + 'T12:00Z');
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== fecha) return 'no existe en el calendario';
  const d = (t - Date.parse(hoy + 'T12:00Z')) / 86400000;
  return d > 3 ? 'es del futuro' : d < -400 ? 'es de hace más de un año' : '';
}

/** Nombre de proveedor comparable: sin acentos, sin «S.A.», «Panamá», signos ni espacios de más. */
export function normal(nombre) {
  return String(nombre ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(SUFIJOS, ' ').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const rucNormal = r => String(r ?? '').replace(/[^0-9a-z]/gi, '').toUpperCase();
const numFactura = n => String(n ?? '').replace(/[^0-9a-z]/gi, '').toUpperCase().replace(/^0+/, '');
/** ¿Es el mismo proveedor? Por RUC si los dos lo tienen; si no, por el nombre (igual o uno empieza con el otro). */
export function mismoProveedor(a, b) {
  const ra = rucNormal(a.proveedor_ruc), rb = rucNormal(b.proveedor_ruc);
  if (ra && rb) return ra === rb;
  const na = normal(a.proveedor), nb = normal(b.proveedor);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const [corto, largo] = na.length < nb.length ? [na, nb] : [nb, na];
  return corto.length >= 4 && (largo.startsWith(corto + ' ') || largo === corto);
}
/** Los gastos anteriores del mismo proveedor, del más reciente al más viejo. */
export function historial(g, gastos) {
  return gastos.filter(x => x.id !== g.id && mismoProveedor(g, x)).sort((a, b) => b.fecha.localeCompare(a.fecha));
}
/** El movimiento del banco que corresponde a este gasto: sale el mismo monto, ±7 días, sin cuadrar, y es el único. */
export function candidatoBanco(g, banco, usados = new Set()) {
  if (!g.fecha) return null;
  const c = banco.filter(m => !m.cuadra_tipo && !usados.has(m.id) && plata(m.monto) === -plata(g.monto) && dias(m.fecha, g.fecha) <= 7);
  return c.length === 1 ? c[0] : null;
}

/**
 * Revisa un gasto leído. datos = { gastos, banco, cierres }.
 * Devuelve { sugerido, avisos: [{ tipo, texto, grave }], seguro, banco, repetidaDe }.
 */
export function revisar(gasto, { gastos = [], banco = [], cierres = [], hoy } = {}) {
  const g = { ...gasto, monto: plata(gasto.monto), itbms: plata(gasto.itbms) };
  const avisos = [], aviso = (tipo, texto, grave = true) => avisos.push({ tipo, texto, grave });
  const antes = historial(g, gastos);
  const ultimo = antes[0];

  // lo que ya sabemos del proveedor: su nombre de siempre, RUC y la categoría que se le puso la última vez
  const sugerido = { ...g };
  if (ultimo) {
    sugerido.proveedor = ultimo.proveedor || g.proveedor;
    if (!g.proveedor_ruc && ultimo.proveedor_ruc) sugerido.proveedor_ruc = ultimo.proveedor_ruc;
    if (ultimo.categoria) sugerido.categoria = ultimo.categoria;
    // si al proveedor se le compra a crédito, la nueva factura también (con los mismos días para pagar)
    if (ultimo.forma === 'credito' && (!g.forma || g.forma === 'otro' || g.forma === 'credito')) {
      sugerido.forma = 'credito';
      if (!g.vence && g.fecha && !fechaRara(g.fecha, hoy)) { const d = ultimo.vence ? Math.max(1, Math.round(dias(ultimo.vence, ultimo.fecha))) : 30; sugerido.vence = new Date(Date.parse(g.fecha + 'T12:00Z') + d * 86400000).toISOString().slice(0, 10); }
    }
  }

  const rara = fechaRara(g.fecha, hoy);
  if (!g.fecha) aviso('sin_fecha', 'No se ve la fecha de la factura.');
  else if (rara) aviso('fecha_rara', `La fecha leída (${g.fecha}) ${rara}: revísala antes de registrar.`);
  else if (cierres.some(c => c >= g.fecha.slice(0, 7))) aviso('mes_cerrado', `Es de un mes cerrado (${g.fecha.slice(0, 7)}). Reábrelo para registrarla.`);

  if (g.negativo) aviso('negativo', 'Es un monto negativo (crédito o devolución), no una compra. Si es una nota de crédito, regístrala en su factura y descarta esto.');

  // ¿ya está? mismo proveedor y mismo número de factura, sin importar la fecha; si a alguno le falta el número,
  // mismo monto y fechas cercanas (dos números distintos son dos facturas)
  const numero = numFactura(g.numero_factura);
  const repetida = (numero ? antes.find(x => numFactura(x.numero_factura) === numero) : null)
    ?? (g.fecha ? antes.find(x => plata(x.monto) === g.monto && dias(x.fecha, g.fecha) <= 5 && !(numero && numFactura(x.numero_factura))) : null);
  if (repetida) aviso('repetida', `Parece repetida: ya registraste ${usd(repetida.monto)} de ${repetida.proveedor} el ${fechaTexto(repetida.fecha)}${numero && numFactura(repetida.numero_factura) === numero ? ` con el mismo número de factura` : ''}.`);

  if (!ultimo) aviso('nuevo', 'Proveedor nuevo: revisa la categoría. La próxima vez ya sale con esa categoría.');
  else if (!repetida) {
    // ¿cambió lo que cobra? solo en gastos que se repiten igual cada mes (servicios, alquiler…) o con montos estables
    const anterior = antes.find(x => x.fecha.slice(0, 7) !== g.fecha?.slice(0, 7)) ?? ultimo;
    const estable = antes.length >= 2 && Math.abs(antes[0].monto - antes[1].monto) <= Math.max(0.5, antes[1].monto * 0.03);
    if (RECURRENTES.includes(sugerido.categoria) || estable) {
      const dif = plata(g.monto - anterior.monto), pct = anterior.monto ? Math.round(dif / anterior.monto * 100) : 0;
      if (Math.abs(dif) > Math.max(0.5, anterior.monto * 0.03))
        aviso('cambio', `${dif > 0 ? 'Subió' : 'Bajó'} de ${usd(anterior.monto)} a ${usd(g.monto)} (${dif > 0 ? '+' : ''}${pct} %) desde ${fechaTexto(anterior.fecha)}.`);
    }
  }
  if (g.monto >= 50 && !sugerido.proveedor_ruc) aviso('sin_ruc', 'Sin RUC del proveedor (lo pide el informe de compras).', false);
  if (g.itbms && g.monto && g.itbms > g.monto * 0.08) aviso('itbms', `El ITBMS (${usd(g.itbms)}) es más del 7 % del total. Revísalo.`);

  const mov = repetida || sugerido.forma === 'credito' ? null : candidatoBanco(sugerido, banco);   // a crédito: se cuadra el pago, no la factura
  if (mov) aviso('banco', `Cuadra con el banco: «${mov.descripcion}» del ${fechaTexto(mov.fecha)}.`, false);
  return { sugerido, avisos, seguro: !avisos.some(a => a.grave), banco: mov, repetidaDe: repetida?.id ?? null };
}

/** Los proveedores que ya tiene el negocio (para que la IA use el mismo nombre y categoría). */
export function proveedoresConocidos(gastos, max = 80) {
  const vistos = new Map();
  for (const g of [...gastos].sort((a, b) => b.fecha.localeCompare(a.fecha))) {
    const k = normal(g.proveedor); if (!k || vistos.has(k)) continue;
    vistos.set(k, { proveedor: g.proveedor, proveedor_ruc: g.proveedor_ruc || '', categoria: g.categoria });
    if (vistos.size >= max) break;
  }
  return [...vistos.values()];
}
