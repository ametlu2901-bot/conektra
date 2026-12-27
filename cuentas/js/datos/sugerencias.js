// Enlaza Cuentas — datos: parte «sugerencias» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { canalDelMovimiento, sugerirAgrupado, sugerirDeposito, tipoFijo, conciliacionPorForma } from '../banco.js?v=815eb212';
import { totales as totalesPlanilla } from '../planilla.js?v=23f845ea';
import { aprendido, banco, hayClave } from './banco.js?v=1ff82016';
import { D, DIA, canal, centavos, dineroTexto, guardar, memo, version, guardarAjustes } from './base.js?v=1ff82016';
import { porCobrar } from './clientes.js?v=1ff82016';
import { clasificar, dividir } from './conciliacion.js?v=1ff82016';
import { catalogo, plural2 } from './libros.js?v=1ff82016';
import { ventas } from './movimientos.js?v=1ff82016';
import { nombrePlanilla, planillas } from './planilla.js?v=1ff82016';
import { porPagar } from './proveedores.js?v=1ff82016';
// ------------------------------------------------------------------ sugerencias del banco (tarjetas y pagos agrupados)
export const comisionMaxima = () => Number(D?.negocio?.comision_tarjeta_max ?? 5);
/** ¿El banco descuenta la comisión del depósito de tarjetas? (Banco General no: deposita la venta completa y cobra aparte) */
export const comisionEnDeposito = () => D?.negocio?.comision_en_deposito === true;
export function ponerComisionMaxima(v) {
  const x = Math.max(0, Math.min(20, Math.round((+v || 0) * 100) / 100));
  D.negocio.comision_tarjeta_max = x;
  guardarAjustes({ comision_tarjeta_max: x }); guardar(); return x;
}
/** Lo que ya está cuadrado con algún movimiento (directo o dentro de una división). */
function usadosEnBanco() { return memo('usados-banco', () => usadosEnBancoSinMemo()); }
function usadosEnBancoSinMemo() { return new Set(banco().flatMap(x => [...(x.cuadra_id ? [x.cuadra_id] : []), ...(x.partes ?? []).map(p => p.id).filter(Boolean)])); }
/**
 * Lo que Enlaza Cuentas sugiere para un movimiento sin cuadrar: una liquidación de tarjetas (varias ventas menos la comisión),
 * un pago de varias facturas del mismo proveedor o un cobro de varias ventas del mismo cliente.
 */
const fechaCorta = f => new Date(f + 'T12:00Z').toLocaleDateString('es-PA', { day: 'numeric', month: 'short', timeZone: 'UTC' });
let cacheSug = { version: -1, M: new Map() };
/** Ventas por fecha (ordenadas) para buscar solo las de los días cerca de un depósito. */
function ventasPorFecha() { return memo('ventas-por-fecha', () => [...ventas()].sort((a, b) => a.fecha.localeCompare(b.fecha))); }
function ventasEntre(desde, hasta) {
  const l = ventasPorFecha(); let lo = 0, hi = l.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (l[mid].fecha < desde) lo = mid + 1; else hi = mid; }
  const r = []; for (let i = lo; i < l.length && l[i].fecha <= hasta; i++) r.push(l[i]); return r;
}
const restarDias = (f, n) => new Date(Date.parse(f + 'T12:00Z') - n * DIA).toISOString().slice(0, 10);
export function sugerencia(m) {
  if (cacheSug.version !== version) cacheSug = { version, M: new Map() };
  if (!cacheSug.M.has(m.id)) cacheSug.M.set(m.id, sugerenciaSinCache(m));
  return cacheSug.M.get(m.id);
}
const nombreMesDe = m => new Date(m + '-15T12:00Z').toLocaleDateString('es-PA', { month: 'long', timeZone: 'UTC' });
function sugerenciaSinCache(m) {
  if (m.cuadra_tipo) return null;
  if (m.monto < 0) {   // ¿es el pago de una planilla (salarios netos) o de la CSS de un mes?
    const pls = planillas().filter(p => p.estado === 'aprobada'), igual = v => Math.abs(v - -m.monto) < 0.005;
    const pl = pls.find(p => igual(totalesPlanilla(p.lineas).neto) || p.lineas.some(l => igual(l.neto)));
    if (pl) return { tipo: 'clasificar', grupo: 'planilla', contra: '2109', texto: `Pago de salarios de la planilla ${nombrePlanilla(pl)}` };
    const meses = [...new Set(pls.map(p => p.fecha.slice(0, 7)))].find(x => igual(totalesPlanilla(pls.filter(p => p.fecha.startsWith(x)).flatMap(p => p.lineas)).seguroSocial));
    if (meses) return { tipo: 'clasificar', grupo: 'planilla', contra: '2103', texto: `Pago a la CSS de las planillas de ${nombreMesDe(meses)}` };
    // el mismo pago puede traer el ISR retenido a los empleados (al clasificarlo se reparte entre las dos deudas)
    const conIsr = [...new Set(pls.map(p => p.fecha.slice(0, 7)))].find(x => { const T = totalesPlanilla(pls.filter(p => p.fecha.startsWith(x)).flatMap(p => p.lineas)); return T.isr > 0 && igual(T.seguroSocial + T.isr); });
    if (conIsr) return { tipo: 'clasificar', grupo: 'planilla', contra: '2103', texto: `Pago a la CSS, con el ISR retenido, de las planillas de ${nombreMesDe(conIsr)}` };
  }
  const usados = usadosEnBanco(), canal = canalDelMovimiento(m.descripcion), dsc = String(m.descripcion ?? '').toUpperCase();
  // lo que no es una venta: un depósito de efectivo (caja → banco) o una comisión o cargo del banco
  if (m.monto > 0 && canal === 'efectivo') return { tipo: 'clasificar', grupo: 'efectivo', contra: '1101', texto: 'Depósito de efectivo de la caja' };
  if (m.monto < 0 && tipoFijo(m) === 'comision') return { tipo: 'clasificar', grupo: 'comision', contra: '5107', texto: 'Comisión o cargo del banco' };
  if (m.monto > 0) {
    const libres = ventasEntre(restarDias(m.fecha, 22), m.fecha).filter(v => !usados.has(v.id));
    // sin comisión dentro del depósito, solo sumas exactas: nunca una comisión inventada
    const L = sugerirDeposito(m, libres, { maxComision: comisionEnDeposito() ? comisionMaxima() : 0, hayClave: hayClave(), ...aprendido() });
    if (L && L.tipo === 'plataforma') return { tipo: 'liquidacion', grupo: 'plataforma', plataforma: L.plataforma, texto: `Pago de ${L.plataforma}: ${plural2(L.ventas.length, 'venta')}${L.desde === L.hasta ? ` del ${fechaCorta(L.desde)}` : ` del ${fechaCorta(L.desde)} al ${fechaCorta(L.hasta)}`} por ${dineroTexto(L.total)} menos su comisión ${dineroTexto(L.comision)} (${L.pct} %)`,
      partes: [...L.ventas.map(v => ({ tipo: 'venta', id: v.id, monto: v.monto })), ...(L.comision > 0 ? [{ tipo: 'cuenta', contra: '5107', monto: -L.comision }] : [])] };
    if (L && (L.comision > 0 || L.ventas.length >= 2)) return { tipo: 'liquidacion', grupo: 'lote', texto: L.comision > 0
        ? `Liquidación de ${plural2(L.ventas.length, 'venta')} con tarjeta${L.desde === L.hasta ? ` del ${fechaCorta(L.desde)}` : ` del ${fechaCorta(L.desde)} al ${fechaCorta(L.hasta)}`}: ${dineroTexto(L.total)} menos comisión ${dineroTexto(L.comision)} (${L.pct} %)`
        : `Depósito de ${plural2(L.ventas.length, 'venta')}${L.desde === L.hasta ? ` del ${fechaCorta(L.desde)}` : ` del ${fechaCorta(L.desde)} al ${fechaCorta(L.hasta)}`}: ${dineroTexto(L.total)}`,
      partes: [...L.ventas.map(v => ({ tipo: 'venta', id: v.id, monto: v.monto })), ...(L.comision > 0 ? [{ tipo: 'cuenta', contra: '5107', monto: -L.comision }] : [])] };
    const C = sugerirAgrupado(m, porCobrar().map(x => ({ id: x.venta.id, nombre: x.venta.cliente, saldo: x.saldo })));
    if (C) return { tipo: 'agrupado', grupo: 'agrupado', texto: `Cobro de ${plural2(C.facturas.length, 'venta')} de ${C.nombre}`, partes: C.facturas.map(f => ({ tipo: 'cobrar', id: f.id, monto: f.saldo })) };
  } else {
    const P = sugerirAgrupado(m, porPagar().map(x => ({ id: x.gasto.id, nombre: x.gasto.proveedor, saldo: x.saldo })));
    if (P) return { tipo: 'agrupado', grupo: 'agrupado', texto: `Pago de ${plural2(P.facturas.length, 'factura')} de ${P.nombre}`, partes: P.facturas.map(f => ({ tipo: 'pagar', id: f.id, monto: f.saldo })) };
  }
  return null;
}
/** Con la comisión apagada, un depósito de tarjetas que solo cuadra restándola: { ventas, total, comision, pct, desde, hasta } o null.
    No se cuadra solo ni se sugiere como hecho: primero se le pregunta a la persona si su banco descuenta antes de depositar. */
export function posibleComision(m) {
  if (m.cuadra_tipo || !(m.monto > 0) || comisionEnDeposito() || !['tarjeta', 'clave'].includes(canalDelMovimiento(m.descripcion)) || sugerencia(m)) return null;
  const usados = usadosEnBanco(), libres = ventasEntre(restarDias(m.fecha, 22), m.fecha).filter(v => !usados.has(v.id));
  const L = sugerirDeposito(m, libres, { maxComision: comisionMaxima(), hayClave: hayClave(), ...aprendido() });
  return L && L.tipo === 'liquidacion' && L.comision > 0 ? L : null;
}
/** Qué hace cada tipo de sugerencia, en palabras de la persona (para la ventana de revisar y para el asistente). */
export const GRUPOS_SUGERENCIA = {
  comision: { titulo: 'Comisiones y cargos del banco', cuenta: true,
    que: 'Cada cargo del banco (comisión de tarjeta o de Yappy, su ITBMS, manejo de cuenta) se registra como gasto en la cuenta que elijas. No toca tus ventas.' },
  efectivo: { titulo: 'Depósitos de efectivo', cuenta: false,
    que: 'Es el efectivo que llevaste al banco: pasa de la caja al banco. No es una venta nueva; la venta ya quedó registrada como efectivo.' },
  lote: { titulo: 'Lotes de tarjeta y Yappy', cuenta: false,
    que: 'El banco depositó juntas varias ventas (de uno o varios días de una sucursal). El depósito queda cuadrado con esas ventas; si llegó menos, la diferencia se registra como comisión.' },
  plataforma: { titulo: 'Pagos de PedidosYa y otras plataformas', cuenta: false,
    que: 'La plataforma pagó las ventas de una semana menos su comisión. El depósito se cuadra con esas ventas y la comisión queda como gasto. Se elige la semana cuya comisión se parece a la que esa plataforma suele cobrar.' },
  planilla: { titulo: 'Pagos de planilla y CSS', cuenta: false,
    que: 'El pago coincide con una planilla aprobada: baja lo que se les debía a los empleados o a la CSS.' },
  agrupado: { titulo: 'Un pago o cobro de varias facturas', cuenta: false,
    que: 'Un solo movimiento cubre varias facturas del mismo proveedor (o varias ventas del mismo cliente): cada una queda pagada o cobrada.' },
};
/** Las sugerencias de una lista de movimientos, juntas por tipo: [{ grupo, titulo, que, cuenta, movimientos: [{ m, s }], total }]. */
export function sugerenciasPorGrupo(movimientos) {
  const por = new Map();
  for (const m of movimientos) {
    if (m.cuadra_tipo) continue;
    const s = sugerencia(m); if (!s) continue;
    const g = s.grupo ?? 'lote';
    if (!por.has(g)) por.set(g, { grupo: g, ...(GRUPOS_SUGERENCIA[g] ?? GRUPOS_SUGERENCIA.lote), contra: s.contra ?? null, movimientos: [], total: 0 });
    const x = por.get(g); x.movimientos.push({ m, s }); x.total = centavos(x.total + m.monto);
  }
  const orden = Object.keys(GRUPOS_SUGERENCIA);
  return [...por.values()].sort((a, b) => orden.indexOf(a.grupo) - orden.indexOf(b.grupo));
}
/** Aplica la sugerencia de un movimiento. opciones.contra: otra cuenta para las que se clasifican (p. ej. comisiones). */
export function aplicarSugerencia(mid, opciones = {}) {
  const m = banco().find(x => x.id === mid), s = m && sugerencia(m);
  if (!s) return { error: 'Ya no hay sugerencia para este movimiento.' };
  if (s.tipo === 'clasificar') {
    const contra = opciones.contra && catalogo().some(([c]) => c === opciones.contra) ? opciones.contra : s.contra;
    return clasificar(mid, contra) ? { ok: true, grupo: s.grupo } : { error: 'No se pudo.' };
  }
  const r = dividir(mid, s.partes); return r?.error ? r : { ...(r ?? {}), ok: true, grupo: s.grupo };
}

/** El banco descuenta (o no) la comisión del depósito de tarjetas. */
export function ponerComisionEnDeposito(si) {
  D.negocio.comision_en_deposito = !!si;
  guardarAjustes({ comision_en_deposito: !!si }); guardar();
}
/** La conciliación por forma de pago de un período («AAAA-MM», «AAAA» o '' = todo): { mes: { forma: { vendido, llego, diferencia, pct } } }. */
export function conciliacionFormas() {
  return memo('conc-formas', () => conciliacionPorForma(ventas(), banco(), { hayClave: hayClave() }));
}
