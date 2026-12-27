// Enlaza Cuentas — datos: parte «banco» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { cuadreSemana, depositoDePlataforma, ventaDePlataforma } from '../plataformas.js?v=7795321c';
import { cuenta as cuentaContable } from '../contabilidad.js?v=4d2ad3a8';
import { canalDelMovimiento, comercioDe, comerciosAprendidos, plataformaDe, tasasAprendidas, nombraA, ventaDelCanal, subcanalVenta, diasHabiles, LAG_CANAL, diaDeVenta, gruposPorDia, efectivoPorDias, combinacionesEfectivo } from '../banco.js?v=815eb212';
import { cobraItbms } from './ajustes.js?v=fe0471e6';
import { D, DIA, alFallar, centavos, cliente, enSupabase, escribir, guardar, guardarCuadreBanco, memo, nid, sb, uuid } from './base.js?v=fe0471e6';
import { FECHA_HECHA, ITBMS, anotar, diferencia } from './catalogo.js?v=fe0471e6';
import { anularCobro, cobranzas, porCobrar, registrarCobro } from './clientes.js?v=fe0471e6';
import { aplicarReglas, asentadoEnBanco, cuentaContableDe } from './conciliacion.js?v=fe0471e6';
import { apertura } from './inicio.js?v=fe0471e6';
import { libro } from './libros.js?v=fe0471e6';
import { agregarGastos, agregarVentas, cobrosCanales, gastos, mesCerrado, ventas } from './movimientos.js?v=fe0471e6';
import { facturaDe, notas } from './notas.js?v=fe0471e6';
import { cobro } from './plan.js?v=fe0471e6';
import { anularPago, pagos, porPagar, registrarPago } from './proveedores.js?v=fe0471e6';
// ------------------------------------------------------------------ banco
export const banco = () => D?.banco ?? [];
export function agregarMovimientos(lista, cuentaId = null) {
  const clave = m => `${m.cuenta_id || ''}|${m.fecha}|${centavos(m.monto)}|${String(m.descripcion).trim().toLowerCase()}`;
  // cuántas veces ya estaba cada movimiento: dos «ACH 0.50» iguales el mismo día son dos cargos de verdad
  const ya = new Map(); for (const m of banco()) ya.set(clave(m), (ya.get(clave(m)) ?? 0) + 1);
  const nuevos = []; let cerrados = 0;
  for (const m of lista) {
    const x = { fecha: m.fecha, descripcion: String(m.descripcion ?? '').trim().slice(0, 160), monto: centavos(m.monto), referencia: String(m.referencia ?? '').trim().slice(0, 60), cuenta_id: cuentaId };
    if (!FECHA_HECHA.test(x.fecha) || !x.monto) continue;
    if (mesCerrado(x.fecha)) { cerrados++; continue; }
    const k = clave(x), n = ya.get(k) ?? 0; if (n) { ya.set(k, n - 1); continue; }
    nuevos.push({ id: uuid(), ...x, cuadra_tipo: null, cuadra_id: null });
  }
  if (nuevos.length) { D.banco.push(...nuevos); enSupabase(escribir('movimientos_banco').insert(nuevos.map(m => ({ ...m, negocio_id: nid() })))); anotar('movimientos_banco', '', 'crear', null, { movimientos: nuevos.length }); guardar(); }
  return { nuevos: nuevos.length, repetidos: lista.length - nuevos.length - cerrados, cerrados };
}
export function borrarMovimiento(mid) {
  const m = banco().find(x => x.id === mid); if (mesCerrado(m?.fecha)) return false;
  const creados = m ? creadosPor(m) : [];
  D.banco = banco().filter(x => x.id !== mid);
  if (m) anotar('movimientos_banco', mid, 'borrar', m, null);
  enSupabase(escribir('movimientos_banco').delete().eq('id', mid)); guardar();
  anularHuerfanos(creados);
}
// ------------------------------------------------------------------ lo que un cuadre creó y lo que un documento sostiene
/** ¿Este pago o cobro lo creó este movimiento? Al crearlo desde el banco queda con su fecha y su descripción. */
const creadoPor = (m, p) => !!m.descripcion && p.fecha === m.fecha && p.forma === 'transferencia' && p.nota === String(m.descripcion).trim().slice(0, 300);
/** Los pagos a proveedores y cobros de clientes que nacieron de este movimiento y siguen vivos: [{ tipo, id }]. */
export function creadosPor(m) {
  const refs = [...(m?.cuadra_id ? [{ tipo: m.cuadra_tipo, id: m.cuadra_id }] : []), ...(m?.partes ?? [])].filter(r => r.id && (r.tipo === 'pago' || r.tipo === 'cobranza'));
  return refs.filter(r => { const x = (r.tipo === 'pago' ? pagos() : cobranzas()).find(y => y.id === r.id); return x && creadoPor(m, x); }).map(r => ({ tipo: r.tipo, id: r.id }));
}
/** Anula los que ya no quedaron en ningún movimiento (se cambió o se quitó el cuadre): si no, el dinero sale dos veces. */
export function anularHuerfanos(creados) {
  if (!creados.length) return;
  const enUso = new Set(banco().flatMap(x => [x.cuadra_id, ...(x.partes ?? []).map(p => p.id)]).filter(Boolean));
  for (const c of creados) if (!enUso.has(c.id)) (c.tipo === 'pago' ? anularPago : anularCobro)(c.id, 'Se cambió el cuadre con el banco');
}
/** Los movimientos que cuadran con un documento (entero, como una parte o por el asiento que generó). */
export function cuadresDe(id) {
  const es = x => !!x && String(x).split('|')[0] === id;
  return banco().filter(m => es(m.cuadra_id) || (m.partes ?? []).some(p => es(p.id) || es(p.venta)));
}
/** Por qué no se puede anular o cambiar un documento sin deshacer antes algo en Banco (o null). */
export function trabaDeCuadre(id) {
  for (const m of cuadresDe(id)) {
    if (mesCerrado(m.fecha)) return 'Está cuadrado con un movimiento del banco de un mes cerrado: reábrelo primero.';
    if ((m.partes?.length ?? 0) > 1 && creadosPor(m).some(c => c.id !== id)) return `Es parte de un movimiento del banco dividido con otros pagos (${m.fecha}). En Banco, toca «Cambiar» en ese movimiento, déjalo «Sin cuadrar» y vuelve aquí.`;
  }
  return null;
}
/** Deja sin cuadrar los movimientos de un documento que se anuló o cambió. */
export function soltarCuadres(id) { for (const m of cuadresDe(id)) cuadrar(m.id, null); }
/** Compras de activos y asientos pagados por banco: ya están en los libros, el movimiento solo se marca (no genera otro asiento). */
const EN_LIBROS = ['activo', 'asiento', 'recurrente'];
export function cuadrar(mid, tipo, refId = null) {
  const m = banco().find(x => x.id === mid); if (!m || mesCerrado(m.fecha)) return;
  const creados = creadosPor(m);
  if (tipo === 'pagar') {   // pagar una factura a crédito con este movimiento
    const r = registrarPago({ gasto_id: refId, fecha: m.fecha, monto: -m.monto, forma: 'transferencia', nota: m.descripcion, sinCuadrar: true });
    if (r.error) { alFallar(r.error); return; }
    tipo = 'pago'; refId = r.pago.id;
  }
  if (tipo === 'cobrar') {   // cobrar una venta a crédito con este movimiento
    const r = registrarCobro({ venta_id: refId, fecha: m.fecha, monto: m.monto, forma: 'transferencia', nota: m.descripcion, sinCuadrar: true });
    if (r.error) { alFallar(r.error); return; }
    tipo = 'cobranza'; refId = r.cobranza.id;
  }
  const antes = { cuadra_tipo: m.cuadra_tipo, cuadra_id: m.cuadra_id };
  if (EN_LIBROS.includes(tipo)) Object.assign(m, { cuadra_tipo: 'varios', cuadra_id: null, contra_cuenta: null, partes: [{ tipo, id: refId, monto: Math.abs(m.monto) }] });
  else {
    m.cuadra_tipo = ['venta', 'cobro', 'gasto', 'pago', 'cobranza', 'nota', 'otro'].includes(tipo) ? tipo : null;
    m.cuadra_id = m.cuadra_tipo && m.cuadra_tipo !== 'otro' ? refId : null;
    m.contra_cuenta = null; m.partes = null;
  }
  const dif = diferencia(antes, { cuadra_tipo: m.cuadra_tipo, cuadra_id: m.cuadra_id }); if (dif) anotar('movimientos_banco', mid, 'cambiar', { ...dif.antes, descripcion: m.descripcion }, dif.despues);
  guardarCuadreBanco(m); guardar();
  anularHuerfanos(creados);
}
const diasEntre = (a, b) => Math.abs(new Date(a + 'T00:00') - new Date(b + 'T00:00')) / DIA;
/** Lo que Enlaza Cuentas aprendió de lo ya cuadrado: qué sucursal es cada número de comercio y cuánto cobra cada plataforma. */
export function aprendido() {
  return memo('aprendido', () => {
    const porId = new Map(ventas().map(v => [v.id, v])), cuadrados = [], plataformas = [];
    for (const m of banco()) {
      const ids = [...(m.cuadra_tipo === 'venta' && m.cuadra_id ? [m.cuadra_id] : []), ...(m.partes ?? []).filter(p => p.tipo === 'venta' && p.id).map(p => p.id)];
      const vs = ids.map(i => porId.get(i)).filter(Boolean);
      if (!vs.length) continue;
      cuadrados.push({ descripcion: m.descripcion, sucursales: vs.map(v => v.sucursal) });
      const pl = plataformaDe(vs[0]), total = vs.reduce((x, v) => x + v.monto, 0);
      if (pl && total > 0) plataformas.push({ plataforma: pl, pct: (total - m.monto) / total * 100 });
    }
    return { comercios: comerciosAprendidos(cuadrados), tasas: tasasAprendidas(plataformas) };
  });
}
/** Si ya se sabe de qué sucursal es el comercio del depósito, solo ventas de esa sucursal (tarjeta y Clave). */
function delComercio(m, v, comercios = aprendido().comercios) { if (!['tarjeta', 'clave'].includes(canalDelMovimiento(m.descripcion))) return true; const s = comercios[comercioDe(m.descripcion)]; return !s || v.sucursal === s; }
/** ¿El negocio registra la Clave (débito) aparte de la tarjeta? (entonces llegan en depósitos distintos) */
export const hayClave = () => memo('hay-clave', () => ventas().some(v => subcanalVenta(v) === 'clave'));
/** Qué tan lejos está una venta de cuándo debería llegar al banco: días hábiles de diferencia con la espera de su canal
    (tarjeta 2, Clave y Yappy 1); una venta posterior al depósito no puede estar en él. */
function lejania(m, v) {
  const canal = canalDelMovimiento(m.descripcion), lag = LAG_CANAL[canal];
  if (lag === undefined) return diasEntre(v.fecha, m.fecha);
  if (v.fecha > m.fecha) return Infinity;
  return Math.abs(diasHabiles(v.fecha, m.fecha) - lag);
}
/** Lo que no cambia de un movimiento a otro al buscar candidatos: lo ya usado y las listas por monto (una vez por versión). */
function contextoCandidatos() {
  return memo('ctx-candidatos', () => {
    const usados = new Set(banco().flatMap(x => [...(x.cuadra_id ? [`${x.cuadra_tipo}:${x.cuadra_id}`] : []), ...(x.partes ?? []).filter(p => p.id).map(p => `${p.tipo}:${p.id}`)]));
    const porMonto = (l, monto) => { const M = new Map(); for (const x of l) { const k = Math.round(Math.abs(monto(x)) * 100); (M.get(k) ?? M.set(k, []).get(k)).push(x); } return M; };
    return { usados, ventas: porMonto(ventas(), v => v.monto), gastos: porMonto(gastos(), g => g.monto), cobrar: porMonto(porCobrar(), x => x.saldo), pagar: porMonto(porPagar(), x => x.saldo),
      notas: porMonto(notas(), n => n.monto), cobranzas: porMonto(cobranzas(), c => c.monto), pagos: porMonto(pagos(), p => p.monto), cobros: porMonto(cobrosCanales(), c => c.monto),
      libros: porMonto(asentadoEnBanco().filter(x => x.ref !== apertura()?.id), x => x.monto) };
  });
}
/** Con qué puede cuadrar: ventas y cobros (si entró) o gastos (si salió) del mismo monto; los de fecha más cercana primero. */
export function candidatos(m, ctx = contextoCandidatos()) {
  const { usados } = ctx, k = Math.round(Math.abs(m.monto) * 100), de = M => M.get(k) ?? [];
  const libre = clave => !usados.has(clave) || false;
  const lista = m.monto > 0
    // lo cobrado o pagado en efectivo no pasa por el banco (un depósito de efectivo se clasifica: caja → banco)
    ? [...de(ctx.cobrar).filter(x => libre(`cobrar:${x.venta.id}`)).map(x => ({ tipo: 'cobrar', id: x.venta.id, nombre: x.venta.cliente, desde: x.venta.fecha, fecha: x.vence, texto: `Cobro a ${x.venta.cliente} (venta del ${x.venta.fecha})` })),
       ...de(ctx.notas).filter(n => n.tipo === 'compra' && !['credito', 'efectivo'].includes(n.forma) && libre(`nota:${n.id}`)).map(n => ({ tipo: 'nota', id: n.id, fecha: n.fecha, texto: `Devolución de ${facturaDe(n)?.proveedor || 'proveedor'} (nota de crédito)` })),
       ...de(ctx.cobranzas).filter(c => c.forma !== 'efectivo' && libre(`cobranza:${c.id}`)).map(c => ({ tipo: 'cobranza', id: c.id, fecha: c.fecha, texto: `Cobro a ${(D.ventas ?? []).find(v => v.id === c.venta_id)?.cliente || 'cliente'}` })),
       ...de(ctx.ventas).filter(v => libre(`venta:${v.id}`) && ventaDelCanal(m, v, { hayClave: ctx.hayClave ?? hayClave() }) && delComercio(m, v, ctx.comercios)).map(v => ({ tipo: 'venta', id: v.id, fecha: v.fecha, dias: lejania(m, v), texto: `Venta · ${v.sucursal || v.cliente || v.concepto}` })).filter(c => c.dias !== Infinity),
       ...de(ctx.cobros).filter(c => libre(`cobro:${c.id}`)).map(c => ({ tipo: 'cobro', id: c.id, fecha: c.pagado_el, texto: `Cobro #${String(c.numero ?? '').padStart(4, '0')} · ${c.cliente}` }))]
    : [...de(ctx.gastos).filter(g => g.forma !== 'credito' && g.forma !== 'efectivo' && libre(`gasto:${g.id}`)).map(g => ({ tipo: 'gasto', id: g.id, fecha: g.fecha, texto: `Gasto · ${g.proveedor || g.concepto}` })),
       // facturas a crédito: el movimiento es su pago (se registra al elegirlo) o un pago ya registrado sin cuadrar
       ...de(ctx.pagar).filter(x => libre(`pagar:${x.gasto.id}`)).map(x => ({ tipo: 'pagar', id: x.gasto.id, nombre: x.gasto.proveedor, desde: x.gasto.fecha, fecha: x.vence, texto: `Pago a ${x.gasto.proveedor} (factura del ${x.gasto.fecha})` })),
       ...de(ctx.notas).filter(n => n.tipo === 'venta' && !['credito', 'efectivo'].includes(n.forma) && libre(`nota:${n.id}`)).map(n => ({ tipo: 'nota', id: n.id, fecha: n.fecha, texto: `Devolución a ${facturaDe(n)?.cliente || 'cliente'} (nota de crédito)` })),
       ...de(ctx.pagos).filter(p => p.forma !== 'efectivo' && libre(`pago:${p.id}`)).map(p => ({ tipo: 'pago', id: p.id, fecha: p.fecha, texto: `Pago a ${(D.gastos ?? []).find(g => g.id === p.gasto_id)?.proveedor || 'proveedor'}` }))];
  // compras de activos y asientos contra esta cuenta del banco
  const cuenta = cuentaContableDe(m);
  lista.push(...de(ctx.libros).filter(x => x.cuenta === cuenta && (x.monto > 0) === (m.monto > 0) && libre(`${x.tipo}:${x.id}`)).map(x => ({ tipo: x.tipo, id: x.id, fecha: x.fecha, texto: x.tipo === 'activo' ? x.texto : `Asiento · ${x.texto}` })));
  // una factura a crédito se puede pagar o cobrar en cualquier día entre su fecha y su vencimiento
  return lista.map(c => ({ ...c, dias: c.dias ?? (c.desde && m.fecha >= c.desde && m.fecha <= c.fecha ? 0 : diasEntre(c.fecha, m.fecha)) })).sort((a, b) => a.dias - b.dias);
}
export function textoCuadre(m) {
  const solo = m.cuadra_tipo === 'varios' && m.partes?.length === 1 && m.partes[0];
  if (solo && EN_LIBROS.includes(solo.tipo)) { const a = libro().find(x => x.id === String(solo.id).split('|')[0]); return !a ? 'Asiento' : solo.tipo === 'activo' ? a.descripcion : `Asiento · ${a.descripcion}`; }
  const deCuenta = c => c === 'traspaso' || String(c ?? '').startsWith('1102') ? 'Traspaso entre tus cuentas' : c ? cuentaContable(c).nombre : 'Otro';
  if (m.cuadra_tipo === 'otro') return deCuenta(m.contra_cuenta);
  if (m.cuadra_tipo === 'varios' && m.partes?.length) {
    const veces = new Map();
    for (const p of m.partes) { const t = p.tipo === 'cuenta' ? deCuenta(p.contra) : { venta: 'Venta', cobro: 'Cobro', gasto: 'Gasto', nota: 'Nota de crédito', pago: 'Pago a proveedor', cobranza: 'Cobro a cliente' }[p.tipo] ?? 'Asiento'; veces.set(t, (veces.get(t) ?? 0) + 1); }
    return [...veces].map(([t, n]) => n > 1 ? `${t} (${n})` : t).join(' + ');
  }
  if (m.cuadra_tipo === 'venta') { const v = ventas().find(x => x.id === m.cuadra_id); return v ? `Venta · ${v.sucursal || v.cliente || v.concepto}` : 'Venta'; }
  if (m.cuadra_tipo === 'cobro') { const c = cobrosCanales().find(x => x.id === m.cuadra_id); return c ? `Cobro · ${c.cliente}` : 'Cobro'; }
  if (m.cuadra_tipo === 'gasto') { const g = gastos().find(x => x.id === m.cuadra_id); return g ? `Gasto · ${g.proveedor || g.concepto}` : 'Gasto'; }
  if (m.cuadra_tipo === 'nota') { const n = (D.notas ?? []).find(x => x.id === m.cuadra_id), f = n && facturaDe(n); return f ? `Nota de crédito · ${n.tipo === 'venta' ? f.cliente : f.proveedor}` : 'Nota de crédito'; }
  if (m.cuadra_tipo === 'cobranza') { const c = (D.cobranzas ?? []).find(x => x.id === m.cuadra_id), v = c && (D.ventas ?? []).find(x => x.id === c.venta_id); return v ? `Cobro a ${v.cliente}` : 'Cobro a cliente'; }
  if (m.cuadra_tipo === 'pago') { const p = (D.pagos ?? []).find(x => x.id === m.cuadra_id), g = p && (D.gastos ?? []).find(x => x.id === p.gasto_id); return g ? `Pago a ${g.proveedor}` : 'Pago a proveedor'; }
  return 'Sin cuadrar';
}
/** Cuadra solos los movimientos con un candidato claro: mismo monto al centavo, de su canal y sucursal, y a su tiempo
    (tarjeta 2 días hábiles, Clave y Yappy 1, con hasta 2 de diferencia; lo demás hasta 7 días). Devuelve cuántos. */
export function cuadrarSolos() {
  let n = 0;
  // se calcula una vez; lo que se va usando (y qué sucursal es cada comercio) se anota aquí mismo, sin recalcular todo en cada cuadre
  const ctx = { ...contextoCandidatos(), hayClave: hayClave(), comercios: { ...aprendido().comercios } };
  ctx.usados = new Set(ctx.usados);
  const porId = new Map(ventas().map(v => [v.id, v])), visto = new Map(Object.entries(ctx.comercios));
  for (const m of banco().filter(x => !x.cuadra_tipo).sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const canal = canalDelMovimiento(m.descripcion), conLag = LAG_CANAL[canal] !== undefined;
    const c = candidatos(m, ctx).filter(x => x.dias <= (conLag && x.tipo === 'venta' ? 2 : 7));
    // empate entre un cobro (o pago) YA registrado y registrar uno nuevo por el mismo monto el mismo día (el abono que deja la
    // deuda en el mismo monto): gana el ya registrado, que justamente espera su depósito
    let elegido = c.length && (c.length === 1 || c[0].dias < c[1].dias) ? c[0] : null;
    if (!elegido && c.length > 1 && c[0].dias === c[1].dias) {
      const empate = c.filter(x => x.dias === c[0].dias), hechos = empate.filter(x => x.tipo === 'cobranza' || x.tipo === 'pago');
      if (hechos.length === 1 && empate.every(x => x === hechos[0] || x.tipo === 'cobrar' || x.tipo === 'pagar')) elegido = hechos[0];
    }
    // registrar un pago o un cobro nuevo solo por el monto no: la descripción tiene que nombrar al proveedor o cliente
    const nuevo = x => x.tipo === 'pagar' || x.tipo === 'cobrar';
    if (elegido && nuevo(elegido) && !nombraA(m.descripcion, elegido.nombre)) elegido = null;
    if (!elegido) { const n = c.filter(x => nuevo(x) && nombraA(m.descripcion, x.nombre)); if (n.length === 1 && c.every(x => x === n[0] || nuevo(x))) elegido = n[0]; }
    if (elegido) {
      c[0] = elegido;
      cuadrar(m.id, c[0].tipo, c[0].id); ctx.usados.add(`${c[0].tipo}:${c[0].id}`); n++;
      // aprende la sucursal del comercio (si siempre es la misma)
      const k = comercioDe(m.descripcion), suc = c[0].tipo === 'venta' ? porId.get(c[0].id)?.sucursal : '';
      if (k && suc && (canal === 'tarjeta' || canal === 'clave')) { const ya = visto.get(k); visto.set(k, ya === undefined || ya === suc ? suc : null); ctx.comercios = Object.fromEntries([...visto].filter(([, x]) => x)); }
    }
  }
  n += cuadrarPlataformas().cuadradas;
  n += tarjetasPorDia();
  n += yappyPorDia();
  n += efectivoDepositado();
  return n + aplicarReglas();   // lo que queda, por las reglas del negocio
}
/** Lo que quedó de tarjetas: crédito + Clave de cada sucursal y día contra sus depósitos T/C y POS juntos, al centavo. */
function tarjetasPorDia() {
  const com = aprendido().comercios, usadas = new Set();
  for (const m of banco()) { if (m.cuadra_tipo === 'venta' && m.cuadra_id) usadas.add(m.cuadra_id); for (const p of m.partes ?? []) if (p.id) usadas.add(p.id); }
  const deps = [], porId = new Map();
  for (const m of banco()) {
    if (m.cuadra_tipo || !(m.monto > 0) || mesCerrado(m.fecha)) continue;
    const canal = canalDelMovimiento(m.descripcion), suc = com[comercioDe(m.descripcion)];
    if ((canal !== 'tarjeta' && canal !== 'clave') || !suc) continue;
    deps.push({ id: m.id, monto: m.monto, suc, dia: diaDeVenta(m.fecha, canal), sub: canal }); porId.set(m.id, m);
  }
  const vs = ventas().filter(v => !usadas.has(v.id) && v.forma === 'tarjeta' && v.sucursal && !v.anulado_el && v.monto > 0)
    .map(v => ({ id: v.id, monto: v.monto, suc: v.sucursal, dia: v.fecha, sub: subcanalVenta(v) }));
  let n = 0;
  for (const { dep, partes } of gruposPorDia(deps, vs)) {
    const m = porId.get(dep.id);
    if (partes.length === 1 && Math.abs(partes[0].monto - m.monto) < 0.005 && vs.find(v => v.id === partes[0].id)?.monto === m.monto) cuadrar(m.id, 'venta', partes[0].id);
    else ponerPartes(m, partes);
    n++;
  }
  return n;
}
// ------------------------------------------------------------------ liquidaciones de las plataformas (delivery, vales…)
export const estadosPlataforma = () => D?.estados ?? [];
/** ¿Usa el negocio alguna plataforma (hay depósitos de delivery o de vales, o ya subió liquidaciones)? */
export const hayPlataformas = () => memo('hay-plataformas', () => estadosPlataforma().length > 0 || banco().some(m => m.monto > 0 && ['plataforma', 'vales'].includes(canalDelMovimiento(m.descripcion))));
/** Guarda (o reemplaza) estados semanales leídos de los PDF. */
export function guardarEstados(lista) {
  D.estados ??= [];
  for (const e of lista) { const i = D.estados.findIndex(x => x.plataforma === e.plataforma && x.desde === e.desde); if (i >= 0) D.estados[i] = e; else D.estados.push(e); }
  D.estados.sort((a, b) => a.desde.localeCompare(b.desde));
  anotar('estados_plataforma', '', 'crear', null, { estados: lista.length });
  if (lista.length) enSupabase(escribir('estados_plataforma').upsert(lista.map(e => ({ ...e, negocio_id: nid() })), { onConflict: 'negocio_id,plataforma,desde' }));
  guardar();
}
/** Cada estado semanal con su depósito: ventas de la caja de esa semana + comisión e ITBMS exactos del estado.
    Devuelve { cuadradas, semanas: [{ estado, motivo?, caja, reporta, sobra, deposito }] } (las que no se pudieron, con su motivo). */
export function cuadrarPlataformas() {
  const usadas = new Set(), depUsados = new Set();
  for (const m of banco()) { if (m.cuadra_tipo === 'venta' && m.cuadra_id) usadas.add(m.cuadra_id); for (const p of m.partes ?? []) if (p.id) usadas.add(p.id); }
  const deps = banco().filter(m => !m.cuadra_tipo && m.monto > 0 && !mesCerrado(m.fecha));
  let vs = ventas().filter(v => !usadas.has(v.id) && !v.anulado_el && v.monto > 0);
  const semanas = []; let cuadradas = 0;
  for (const e of estadosPlataforma()) {
    const ya = banco().find(m => m.cuadra_tipo === 'varios' && (m.partes ?? []).some(p => p.estado === e.desde));
    if (ya) { semanas.push({ estado: e, deposito: ya, hecha: true }); continue; }
    const r = cuadreSemana(e, deps.filter(m => !depUsados.has(m.id) && depositoDePlataforma(m, e.plataforma)), vs.filter(v => ventaDePlataforma(v, e.plataforma)));
    semanas.push({ estado: e, ...r });
    if (!r.partes) continue;
    r.partes[0].estado = e.desde;   // de qué semana es (para no volver a cuadrarla)
    ponerPartes(r.deposito, r.partes); depUsados.add(r.deposito.id); cuadradas++;
    const tomadas = new Set(r.partes.filter(p => p.tipo === 'venta').map(p => p.id)); vs = vs.filter(v => !tomadas.has(v.id));
  }
  return { cuadradas, semanas };
}
/** Ventas ya cuadradas con el banco (enteras o en pedazos, y el efectivo ya depositado). */
function ventasUsadas() {
  const u = new Set();
  for (const m of banco()) { if (m.cuadra_tipo === 'venta' && m.cuadra_id) u.add(m.cuadra_id); for (const p of m.partes ?? []) { if (p.tipo === 'venta' && p.id) u.add(p.id); if (p.venta) u.add(p.venta); } }
  return u;
}
/** Yappy: cada depósito junta las ventas Yappy de todas las sucursales del día hábil anterior; por día (o días seguidos), al centavo. */
function yappyPorDia() {
  const usadas = ventasUsadas(), deps = [], porId = new Map();
  for (const m of banco()) {
    if (m.cuadra_tipo || !(m.monto > 0) || mesCerrado(m.fecha) || canalDelMovimiento(m.descripcion) !== 'yappy') continue;
    deps.push({ id: m.id, monto: m.monto, suc: '*', dia: diaDeVenta(m.fecha, 'yappy'), sub: 'yappy' }); porId.set(m.id, m);
  }
  const vs = ventas().filter(v => !usadas.has(v.id) && v.forma === 'yappy' && !v.anulado_el && v.monto > 0).map(v => ({ id: v.id, monto: v.monto, suc: '*', dia: v.fecha, sub: 'yappy' }));
  let n = 0;
  for (const { dep, partes } of gruposPorDia(deps, vs, { maxDias: 3 })) {
    const m = porId.get(dep.id);
    if (partes.length === 1 && vs.find(v => v.id === partes[0].id)?.monto === m.monto) cuadrar(m.id, 'venta', partes[0].id); else ponerPartes(m, partes);
    n++;
  }
  return n;
}
/** Efectivo: el depósito pasa de Caja al banco lo vendido en días seguidos de una sucursal (cada parte dice de qué venta es). */
function efectivoDepositado() {
  const usadas = ventasUsadas(), deps = [], porId = new Map();
  for (const m of banco()) {
    if (m.cuadra_tipo || !(m.monto > 0) || mesCerrado(m.fecha) || canalDelMovimiento(m.descripcion) !== 'efectivo') continue;
    deps.push({ id: m.id, monto: m.monto, fecha: m.fecha }); porId.set(m.id, m);
  }
  const vs = ventas().filter(v => !usadas.has(v.id) && v.forma === 'efectivo' && !v.anulado_el && v.monto > 0).map(v => ({ id: v.id, monto: v.monto, suc: v.sucursal || '', fecha: v.fecha }));
  let n = 0;
  for (const { dep, ventas: vv } of efectivoPorDias(deps, vs)) {
    ponerPartes(porId.get(dep.id), vv.map(v => ({ tipo: 'cuenta', contra: '1101', monto: v.monto, venta: v.id, fecha: v.fecha, sucursal: v.suc })));
    n++;
  }
  return n;
}
// X4: un depósito de efectivo que se puede armar de más de una forma no se cuadra solo; la persona ve las opciones y elige
const ventasEfectivoLibres = () => memo('efectivo-libres', () => {
  const usadas = ventasUsadas();
  return ventas().filter(v => !usadas.has(v.id) && v.forma === 'efectivo' && !v.anulado_el && v.monto > 0).map(v => ({ id: v.id, monto: v.monto, suc: v.sucursal || '', fecha: v.fecha }));
});
/** Las formas de armar este depósito de efectivo (solo si hay dos o más; con una, «Cuadrar solos» ya lo hace). */
export function opcionesEfectivo(mid) {
  const m = banco().find(x => x.id === mid);
  if (!m || m.cuadra_tipo || !(m.monto > 0) || canalDelMovimiento(m.descripcion) !== 'efectivo') return [];
  const o = combinacionesEfectivo({ monto: m.monto, fecha: m.fecha }, ventasEfectivoLibres());
  return o.length >= 2 ? o.map(({ suc, vs }) => ({ suc, desde: vs[0].fecha, hasta: vs[vs.length - 1].fecha, ventas: vs.length })) : [];
}
/** Cuadra el depósito de efectivo con la opción que eligió la persona (el número de opcionesEfectivo). */
export function cuadrarEfectivo(mid, k) {
  const m = banco().find(x => x.id === mid); if (!m || m.cuadra_tipo || mesCerrado(m.fecha)) return { error: 'Ese movimiento ya no se puede cuadrar.' };
  const o = combinacionesEfectivo({ monto: m.monto, fecha: m.fecha }, ventasEfectivoLibres())[k];
  if (!o) return { error: 'Esa opción ya no está: vuelve a mirar el movimiento.' };
  ponerPartes(m, o.vs.map(v => ({ tipo: 'cuenta', contra: '1101', monto: v.monto, venta: v.id, fecha: v.fecha, sucursal: v.suc })));
  return { ok: true };
}
/** Un depósito formado por varias ventas (o pedazos de ventas), sin pasar por la ventana de «Dividir». */
function ponerPartes(m, partes) {
  const antes = { cuadra_tipo: m.cuadra_tipo };
  Object.assign(m, { cuadra_tipo: 'varios', cuadra_id: null, contra_cuenta: null, partes });
  anotar('movimientos_banco', m.id, 'cambiar', { ...antes, descripcion: m.descripcion }, { cuadra_tipo: 'varios', partes: partes.length });
  guardarCuadreBanco(m); guardar();
}
/** Lo que se sabe de un gasto con solo el movimiento del banco: para proponerlo en la ventana antes de guardarlo.
    La categoría queda vacía salvo que sea un cargo del banco: la elige quien registra. */
export function propuestaGasto(mid) {
  const m = banco().find(x => x.id === mid); if (!m || m.monto >= 0) return null;
  const comision = /comisi|cargo|manejo|intereses/i.test(m.descripcion);
  return { fecha: m.fecha, proveedor: m.descripcion, concepto: comision ? 'Cargo del banco' : '', categoria: comision ? 'Comisiones y bancos' : '', monto: -m.monto, forma: 'transferencia' };
}
/** Un movimiento que salió del banco sin factura cargada → gasto, y quedan cuadrados. `datos` es lo que se completó en la ventana. */
export function gastoDesdeMovimiento(mid, datos = {}) {
  const p = propuestaGasto(mid); if (!p) return null;
  const [g] = agregarGastos([{ ...p, ...datos }]);
  if (g) cuadrar(mid, 'gasto', g.id); return g;
}
/** Un depósito sin venta registrada (p. ej. efectivo del día) → venta, y quedan cuadrados. */
export function ventaDesdeMovimiento(mid) {
  const m = banco().find(x => x.id === mid); if (!m || m.monto <= 0) return null;
  const [v] = agregarVentas([{ fecha: m.fecha, cliente: '', concepto: m.descripcion, monto: m.monto, itbms: cobraItbms() ? m.monto * ITBMS / (1 + ITBMS) : 0, forma: /efectivo/i.test(m.descripcion) ? 'transferencia' : 'transferencia' }]);
  if (v) cuadrar(mid, 'venta', v.id); return v;
}
