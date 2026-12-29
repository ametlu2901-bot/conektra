// La lista de «Cobros» sin pantalla: en qué orden sale, qué se busca, cuánto falta, cómo pagan y hace cuánto se le recordó.

// ---------- lo que ya entró de cada cobro (pagos completos y abonos) ----------
export const METODOS_COBRO = [['yappy', 'Yappy'], ['transferencia', 'Transferencia'], ['efectivo', 'Efectivo'], ['tarjeta', 'Tarjeta'], ['otro', 'Otro']];
const redondo = n => Math.round((Number(n) || 0) * 100) / 100;
export const abonosDe = cb => (Array.isArray(cb.abonos) ? cb.abonos : []).filter(a => a && Number(a.monto) > 0);
export const abonado = cb => redondo(abonosDe(cb).reduce((s, a) => s + Number(a.monto), 0));
/** Lo que todavía le falta pagar de ese cobro. */
export const saldo = cb => cb.estado === 'pagado' ? 0 : Math.max(0, redondo((Number(cb.monto) || 0) - abonado(cb)));

/**
 * El dinero que entró, pago por pago: cada abono en su fecha y, si el cobro quedó pagado, lo que los abonos no cubren
 * en la fecha en que se marcó (sin forma de pago: nadie la anotó).
 */
export function entradas(cobros) {
  const sal = [];
  for (const cb of cobros) {
    if (cb.estado === 'anulado') continue;   // un cobro anulado no cuenta, ni sus abonos
    for (const a of abonosDe(cb)) sal.push({ cb, contacto_id: cb.contacto_id, monto: Number(a.monto), metodo: a.metodo || '', fecha: a.fecha || cb.pagado_el || '' });
    const resto = redondo((Number(cb.monto) || 0) - abonado(cb));
    if (cb.estado === 'pagado' && cb.pagado_el && resto > 0) sal.push({ cb, contacto_id: cb.contacto_id, monto: resto, metodo: '', fecha: cb.pagado_el });
  }
  return sal;
}
export const entrado = (cobros, desde, hasta) => redondo(entradas(cobros).filter(e => e.fecha && e.fecha >= desde && (!hasta || e.fecha < hasta)).reduce((s, e) => s + e.monto, 0));

const DIA = 864e5;
/** Días entre que se creó el cobro y que quedó pagado (null si falta alguna fecha). */
export const diasEnPagar = cb => cb.estado === 'pagado' && cb.pagado_el && cb.creado ? Math.max(0, (new Date(cb.pagado_el) - new Date(cb.creado)) / DIA) : null;
export const textoDias = d => d == null ? '—' : d < 1 ? 'el mismo día' : `${Math.round(d)} ${Math.round(d) === 1 ? 'día' : 'días'}`;

/** Lo que se sabe de cómo paga un cliente, en pocas palabras. */
export function puntualidad(suyos, hoy) {
  const vencidos = suyos.filter(cb => cb.estado === 'pendiente' && String(cb.vence) < hoy).length;
  if (vencidos) return { tono: 'mal', texto: `${vencidos} ${vencidos === 1 ? 'vencido' : 'vencidos'}` };
  const dias = suyos.map(diasEnPagar).filter(d => d != null);
  if (!dias.length) return { tono: 'nuevo', texto: 'Sin historial de pago' };
  const media = dias.reduce((a, b) => a + b, 0) / dias.length;
  return { tono: media <= 7 ? 'bien' : 'lento', texto: media < 1 ? 'Paga el mismo día' : `Paga en ~${textoDias(media)}` };
}

/** Los cobros abiertos agrupados por cliente, primero quien debe más vencido y después quien debe más. */
export function porCliente(cobros, hoy) {
  const g = new Map();
  for (const cb of activos(cobros, hoy)) g.set(cb.contacto_id, [...(g.get(cb.contacto_id) ?? []), cb]);
  return [...g].map(([contacto_id, abiertos]) => {
    const vencido = redondo(abiertos.filter(cb => cb.estado === 'pendiente' && String(cb.vence) < hoy).reduce((s, cb) => s + saldo(cb), 0));
    return { contacto_id, abiertos, vencido, deuda: redondo(abiertos.reduce((s, cb) => s + saldo(cb), 0)),
      puntualidad: puntualidad(cobros.filter(cb => cb.contacto_id === contacto_id), hoy) };
  }).sort((a, b) => b.vencido - a.vencido || b.deuda - a.deuda);
}

/** El dinero del mes de un vistazo: lo que entró, lo que dicen que pagaron, lo vencido y lo que aún no vence. */
export function pulso(cobros, hoy, inicioMes) {
  const suma = f => redondo(cobros.filter(f).reduce((s, cb) => s + saldo(cb), 0));
  const p = {
    cobrado: entrado(cobros, inicioMes),
    confirmar: suma(cb => cb.estado === 'por_confirmar'),
    vencido: suma(cb => cb.estado === 'pendiente' && String(cb.vence) < hoy),
    porVencer: suma(cb => cb.estado === 'pendiente' && String(cb.vence) >= hoy),
  };
  p.total = redondo(p.cobrado + p.confirmar + p.vencido + p.porVencer);
  p.pct = p.total ? Math.round(p.cobrado / p.total * 100) : 0;
  return p;
}

/** Por dónde va un cobro: Creado · Enviado · Comprobante · Pagado. */
export function pasos(cb, enviado) {
  const pagado = cb.estado === 'pagado', prueba = !!cb.comprobante_ruta || cb.estado === 'por_confirmar';
  return [['Creado', true], ['Enviado', !!enviado || !!cb.recordado_el || prueba], ['Comprobante', prueba], ['Pagado', pagado]];
}

const PRIORIDAD = (cb, hoy) => cb.estado === 'por_confirmar' ? 0 : String(cb.vence) < hoy ? 1 : 2;

/** Lo que falta por cobrar: primero lo que hay que confirmar, luego lo vencido y al final lo pendiente (cada grupo por fecha). */
export const activos = (cobros, hoy) => cobros.filter(cb => cb.estado === 'por_confirmar' || cb.estado === 'pendiente')
  .sort((a, b) => PRIORIDAD(a, hoy) - PRIORIDAD(b, hoy) || String(a.vence).localeCompare(String(b.vence)));

/** Historial: lo pagado más reciente primero. */
export const pagados = cobros => cobros.filter(cb => cb.estado === 'pagado')
  .sort((a, b) => String(b.pagado_el ?? '').localeCompare(String(a.pagado_el ?? '')));

/** Sin tildes ni mayúsculas, para buscar «maria» y encontrar «María». */
export const llano = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** ¿La fila coincide con lo escrito? Todas las palabras, en cualquier orden. */
export const coincide = (texto, escrito) => llano(escrito).split(/\s+/).every(p => llano(texto).includes(p));

/** «Sin avisos», «Recordatorio hoy», «Recordatorio ayer», «Recordatorio hace 3 días» (por día de calendario). */
export function textoAviso(fecha, ahora = new Date()) {
  const f = fecha ? new Date(fecha) : null;
  if (!f || Number.isNaN(f.getTime())) return 'Sin avisos';
  const dia = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const n = Math.round((dia(ahora) - dia(f)) / 864e5);
  return n <= 0 ? 'Recordatorio hoy' : n === 1 ? 'Recordatorio ayer' : `Recordatorio hace ${n} días`;
}
