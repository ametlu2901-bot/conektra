// Enlaza Cuentas — datos: parte «conciliacion» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { conciliacion as calcularConciliacion, reglaQueAplica, saldosDelMes } from '../banco.js?v=95c48d85';
import { mayor as mayorDe } from '../contabilidad.js?v=dc2f2383';
import { mes } from './ajustes.js?v=be2c1a5d';
import { banco } from './banco.js?v=be2c1a5d';
import { D, centavos, dineroTexto, enSupabase, guardar, guardarCuadreBanco, hoyPanama, memo, nid, sb, uuid } from './base.js?v=be2c1a5d';
import { anotar, diferencia } from './catalogo.js?v=be2c1a5d';
import { cobranzas, porCobrar, registrarCobro } from './clientes.js?v=be2c1a5d';
import { activos } from './impuestos.js?v=be2c1a5d';
import { asientosManuales, libro } from './libros.js?v=be2c1a5d';
import { cobrosCanales, gastos, mesCerrado, ventas } from './movimientos.js?v=be2c1a5d';
import { facturaDe, notas } from './notas.js?v=be2c1a5d';
import { pagos, porPagar, registrarPago } from './proveedores.js?v=be2c1a5d';
// ------------------------------------------------------------------ cuentas bancarias, reglas, clasificar, dividir y conciliar
/** Las cuentas bancarias; siempre hay una principal (1102), aunque no se haya guardado. */
export function cuentasBancarias() {
  const l = (D?.cuentas ?? []).filter(c => c.activa !== false);
  return l.some(c => c.cuenta_contable === '1102') ? l : [{ id: null, nombre: 'Cuenta principal', banco: '', ultimos4: '', tipo: 'corriente', cuenta_contable: '1102', activa: true }, ...l];
}
export const cuentaContableDe = m => (m.cuenta_id && (D.cuentas ?? []).find(c => c.id === m.cuenta_id)?.cuenta_contable) || '1102';
export const movimientosDe = codigo => banco().filter(m => cuentaContableDe(m) === codigo);
export function guardarCuenta(datos, id = null) {
  const x = { nombre: String(datos.nombre ?? '').trim().slice(0, 80), banco: String(datos.banco ?? '').trim().slice(0, 80), ultimos4: String(datos.ultimos4 ?? '').replace(/\D/g, '').slice(-4), tipo: ['corriente', 'ahorros', 'yappy', 'otra'].includes(datos.tipo) ? datos.tipo : 'corriente' };
  if (!x.nombre) return { error: 'Ponle un nombre a la cuenta.' };
  D.cuentas ??= [];
  let c = id ? D.cuentas.find(y => y.id === id) : null;
  if (c) { const dif = diferencia(c, { ...c, ...x }); Object.assign(c, x); if (dif) anotar('cuentas_bancarias', c.id, 'cambiar', dif.antes, dif.despues); enSupabase(sb?.from('cuentas_bancarias').update(x).eq('id', c.id)); }
  else {
    const usados = new Set((D.cuentas ?? []).map(y => y.cuenta_contable));   // la primera que se guarda es la principal (1102)
    let codigo = '1102'; for (let k = 2; usados.has(codigo); k++) codigo = `1102-${String(k).padStart(2, '0')}`;
    c = { id: uuid(), ...x, cuenta_contable: codigo, activa: true }; D.cuentas.push(c);
    anotar('cuentas_bancarias', c.id, 'crear', null, c); enSupabase(sb?.from('cuentas_bancarias').insert({ ...c, negocio_id: nid() }));
  }
  guardar(); return { cuenta: c };
}
export const extracto = (codigo, m) => D?.extractos?.[`${codigo}|${m}`] ?? {};
export function guardarExtracto(codigo, m, { saldo_inicial, saldo_final }) {
  const n = v => v === '' || v === null || v === undefined || !Number.isFinite(+v) ? null : centavos(+v);
  const x = { saldo_inicial: n(saldo_inicial), saldo_final: n(saldo_final) };
  const antes = extracto(codigo, m);
  D.extractos = { ...(D.extractos ?? {}), [`${codigo}|${m}`]: x };
  const dif = diferencia(antes, x); if (dif) anotar('extractos_banco', m, 'cambiar', dif.antes, { ...dif.despues, cuenta: codigo });
  enSupabase(sb?.from('extractos_banco').upsert({ negocio_id: nid(), cuenta_contable: codigo, mes: m, ...x, actualizado: new Date().toISOString() }));
  guardar(); return x;
}
export const reglas = () => D?.reglas ?? [];
export function guardarRegla({ contiene, sentido = 'ambos', contra_cuenta, nombre = '' }) {
  contiene = String(contiene ?? '').trim().slice(0, 80);
  if (contiene.length < 2) return { error: 'Escribe qué palabras tiene que decir el movimiento.' };
  if (!/^[1-5]\d{3}(-\d{2})?$/.test(contra_cuenta ?? '')) return { error: 'Elige la cuenta.' };
  const r = { id: uuid(), contiene, sentido: ['entra', 'sale', 'ambos'].includes(sentido) ? sentido : 'ambos', contra_cuenta, nombre: String(nombre).slice(0, 80), activa: true };
  (D.reglas ??= []).push(r); anotar('reglas_banco', r.id, 'crear', null, r);
  enSupabase(sb?.from('reglas_banco').insert({ ...r, negocio_id: nid() })); guardar(); return { regla: r };
}
export function quitarRegla(id) {
  const r = reglas().find(x => x.id === id); if (!r) return;
  D.reglas = reglas().filter(x => x.id !== id); anotar('reglas_banco', id, 'borrar', r, null);
  enSupabase(sb?.from('reglas_banco').delete().eq('id', id)); guardar();
}
/** Clasificar un movimiento en una cuenta contable (comisión, aporte, préstamo…); 'traspaso' = el lado que recibe un traspaso ya contado. */
export function clasificar(mid, contra, reglaId = null) {
  const m = banco().find(x => x.id === mid); if (!m || mesCerrado(m.fecha)) return false;
  const antes = { cuadra_tipo: m.cuadra_tipo, cuadra_id: m.cuadra_id, contra_cuenta: m.contra_cuenta ?? null };
  Object.assign(m, { cuadra_tipo: 'otro', cuadra_id: null, contra_cuenta: contra, partes: null, regla_id: reglaId });
  const dif = diferencia(antes, { cuadra_tipo: 'otro', cuadra_id: null, contra_cuenta: contra }); if (dif) anotar('movimientos_banco', mid, 'cambiar', { ...dif.antes, descripcion: m.descripcion }, dif.despues);
  guardarCuadreBanco(m);
  guardar(); return true;
}
/** Las reglas sobre lo que está sin cuadrar. Devuelve cuántos movimientos clasificó. */
export function aplicarReglas() {
  let n = 0;
  for (const m of banco().filter(x => !x.cuadra_tipo)) { const r = reglaQueAplica(m, reglas()); if (r && clasificar(m.id, r.contra_cuenta, r.id)) n++; }
  return n;
}
/** Dividir un movimiento en varias partes (una transferencia que paga varias facturas, una planilla con CSS…). */
export function dividir(mid, partes) {
  const m = banco().find(x => x.id === mid); if (!m || mesCerrado(m.fecha)) return { error: 'Ese mes está cerrado.' };
  // una parte de «cuenta» puede ser negativa: lo que el banco descontó (la comisión de una liquidación de tarjetas)
  const P = partes.map(p => ({ ...p, monto: p.tipo === 'cuenta' ? centavos(p.monto) : Math.abs(centavos(p.monto)) })).filter(p => p.monto);
  if (P.length < 2) return { error: 'Pon al menos dos partes.' };
  if (!P.some(p => p.monto > 0)) return { error: 'Al menos una parte tiene que ser positiva.' };
  const total = centavos(P.reduce((s, p) => s + p.monto, 0));
  if (Math.abs(total - Math.abs(m.monto)) > 0.004) return { error: `Las partes suman ${dineroTexto(total)} y el movimiento es de ${dineroTexto(Math.abs(m.monto))}.` };
  // primero se revisa todo; recién entonces se registra (si una parte falla, no queda un pago o un cobro a medias)
  const deudaP = new Map(porPagar().map(x => [x.gasto.id, x.saldo])), deudaC = new Map(porCobrar().map(x => [x.venta.id, x.saldo])), usado = new Map();
  for (const p of P) {
    if (p.tipo === 'cuenta' && !p.contra) return { error: 'Elige la cuenta de cada parte.' };
    if (p.tipo !== 'pagar' && p.tipo !== 'cobrar') continue;
    const falta = (p.tipo === 'pagar' ? deudaP : deudaC).get(p.id), ya = usado.get(p.id) ?? 0;
    if (falta === undefined) return { error: p.tipo === 'pagar' ? 'Una de las facturas ya está pagada.' : 'Una de las ventas ya está cobrada.' };
    if (ya + p.monto > falta + 0.004) return { error: `Una parte es más de lo que falta por ${p.tipo === 'pagar' ? 'pagar' : 'cobrar'} (${dineroTexto(falta - ya)}).` };
    usado.set(p.id, ya + p.monto);
  }
  const listas = [];
  for (const p of P) {
    if (p.tipo === 'pagar') { const r = registrarPago({ gasto_id: p.id, fecha: m.fecha, monto: p.monto, forma: 'transferencia', nota: m.descripcion, sinCuadrar: true }); if (r.error) return r; listas.push({ tipo: 'pago', id: r.pago.id, monto: p.monto }); }
    else if (p.tipo === 'cobrar') { const r = registrarCobro({ venta_id: p.id, fecha: m.fecha, monto: p.monto, forma: 'transferencia', nota: m.descripcion, sinCuadrar: true }); if (r.error) return r; listas.push({ tipo: 'cobranza', id: r.cobranza.id, monto: p.monto }); }
    else if (p.tipo === 'cuenta') { if (!p.contra) return { error: 'Elige la cuenta de cada parte.' }; listas.push({ tipo: 'cuenta', contra: p.contra, monto: p.monto }); }
    else listas.push({ tipo: p.tipo, id: p.id, monto: p.monto });
  }
  const antes = { cuadra_tipo: m.cuadra_tipo };
  Object.assign(m, { cuadra_tipo: 'varios', cuadra_id: null, contra_cuenta: null, partes: listas });
  anotar('movimientos_banco', mid, 'cambiar', { ...antes, descripcion: m.descripcion }, { cuadra_tipo: 'varios', partes: listas.length });
  guardarCuadreBanco(m);
  guardar(); return { ok: true };
}
/** Qué ventas, cobros, gastos y pagos ya están cuadrados con el banco (por cuadra_id o dentro de una división), y a qué cuenta. */
export function cuadradosConBanco() {
  const M = new Map();
  for (const m of banco()) {
    const c = cuentaContableDe(m);
    if (m.cuadra_id && ['venta', 'cobro', 'gasto', 'pago', 'cobranza', 'nota'].includes(m.cuadra_tipo)) M.set(m.cuadra_id, c);
    for (const p of m.partes ?? []) if (p.id) M.set(p.id, c);
  }
  return M;
}
/** Cuánto de cada venta ya llegó al banco: id → monto (Infinity si un depósito la cuadra entera). Una venta puede llegar
    en pedazos (repartida entre depósitos) o solo en parte (lo que la caja anotó de más de una plataforma). */
export function cubiertoConBanco() {
  return memo('cubierto', () => {
    const M = new Map();
    for (const m of banco()) {
      if (m.cuadra_id && m.cuadra_tipo === 'venta') M.set(m.cuadra_id, Infinity);
      for (const p of m.partes ?? []) if (p.id && p.tipo === 'venta' && M.get(p.id) !== Infinity) M.set(p.id, (M.get(p.id) ?? 0) + Math.abs(p.monto));
    }
    return M;
  });
}
/** La conciliación bancaria de una cuenta al cierre del mes m. */
export function conciliacionDe(codigo, m) { return memo(`conc:${codigo}:${m}`, () => conciliacionSinMemo(codigo, m)); }
function conciliacionSinMemo(codigo, m) {
  const fin = (() => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm, 0)).toISOString().slice(0, 10); })();
  const movs = movimientosDe(codigo), delMes = movs.filter(x => x.fecha.startsWith(m));
  const S = saldosDelMes(delMes, extracto(codigo, m));
  const A = libro(), saldoLibros = mayorDe(A, codigo, '', fin).saldo;
  const desde = movs.map(x => x.fecha).sort()[0] ?? `${m}-01`;
  const sinRegistrar = movs.filter(x => x.fecha <= fin && (!x.cuadra_tipo || (x.cuadra_tipo === 'otro' && !x.contra_cuenta))).map(x => ({ fecha: x.fecha, texto: x.descripcion, monto: x.monto, id: x.id }));
  const hechos = cuadradosConBanco(), enTransito = [];
  if (codigo === '1102') {   // lo que no está cuadrado se asentó en la cuenta principal
    const en = f => f >= desde && f <= fin;
    const cubierto = cubiertoConBanco();
    for (const v of ventas()) {
      if (v.forma === 'efectivo' || v.forma === 'credito' || !en(v.fecha)) continue;
      const llego = cubierto.get(v.id) ?? (hechos.has(v.id) ? Infinity : 0), falta = centavos(v.monto - llego);
      if (falta > 0.005) enTransito.push({ fecha: v.fecha, texto: `Venta · ${v.sucursal || v.cliente || v.concepto}${llego ? ' (lo que no llegó)' : ''}`, monto: falta });
    }
    for (const c of cobrosCanales()) { const f = c.pagado_el.slice(0, 10); if (en(f) && !hechos.has(c.id)) enTransito.push({ fecha: f, texto: `Cobro · ${c.cliente}`, monto: c.monto }); }
    for (const g of gastos()) if (g.forma !== 'efectivo' && g.forma !== 'credito' && en(g.fecha) && !hechos.has(g.id)) enTransito.push({ fecha: g.fecha, texto: `Gasto · ${g.proveedor || g.concepto}`, monto: -g.monto });
    for (const n of notas()) if (!['credito', 'efectivo'].includes(n.forma) && en(n.fecha) && !hechos.has(n.id)) enTransito.push({ fecha: n.fecha, texto: `Nota de crédito · ${(n.tipo === 'venta' ? facturaDe(n)?.cliente : facturaDe(n)?.proveedor) || ''}`, monto: n.tipo === 'venta' ? -n.monto : n.monto });
    for (const c of cobranzas()) if (c.forma !== 'efectivo' && en(c.fecha) && !hechos.has(c.id)) enTransito.push({ fecha: c.fecha, texto: `Cobro a ${(D.ventas ?? []).find(v => v.id === c.venta_id)?.cliente || 'cliente'}`, monto: c.monto });
    for (const p of pagos()) if (p.forma !== 'efectivo' && en(p.fecha) && !hechos.has(p.id)) enTransito.push({ fecha: p.fecha, texto: `Pago a ${(D.gastos ?? []).find(g => g.id === p.gasto_id)?.proveedor || 'proveedor'}`, monto: -p.monto });
  }
  for (const a of activos()) if (!a.gasto_id && a.pagado_con === codigo && a.fecha >= desde && a.fecha <= fin) enTransito.push({ fecha: a.fecha, texto: `Compra de ${a.nombre}`, monto: -a.costo });
  for (const a of asientosManuales()) if (a.fecha >= desde && a.fecha <= fin) for (const l of a.lineas) if (l.cuenta === codigo && (l.debe || l.haber)) enTransito.push({ fecha: a.fecha, texto: `Asiento · ${a.descripcion}`, monto: centavos(l.debe - l.haber) });
  // los traspasos que salieron de otra cuenta hacia esta y todavía no aparecen aquí
  for (const x of banco()) if (cuentaContableDe(x) !== codigo && x.cuadra_tipo === 'otro' && x.contra_cuenta === codigo && x.fecha >= desde && x.fecha <= fin
    && !movs.some(y => y.contra_cuenta === 'traspaso' && Math.abs(y.monto + x.monto) < 0.005)) enTransito.push({ fecha: x.fecha, texto: `Traspaso · ${x.descripcion}`, monto: -x.monto });
  return { ...calcularConciliacion({ saldoBanco: S.final ?? S.calculado, saldoLibros, sinRegistrar, enTransito: enTransito.sort((a, b) => a.fecha.localeCompare(b.fecha)) }), saldos: S, fin };
}
/** Demo: los saldos del extracto de este mes, para que la conciliación muestre números reales. */
export function extractosDemo() {
  const m = hoyPanama().slice(0, 7), E = {};
  for (const c of cuentasBancarias()) {   // como un banco de verdad: el saldo inicial es todo lo que entró y salió antes
    const movs = movimientosDe(c.cuenta_contable), inicial = centavos(movs.filter(x => x.fecha < `${m}-01`).reduce((s, x) => s + x.monto, 0));
    const delMes = movs.filter(x => x.fecha.startsWith(m));
    E[`${c.cuenta_contable}|${m}`] = { saldo_inicial: inicial, saldo_final: centavos(inicial + delMes.reduce((s, x) => s + x.monto, 0)) };
  }
  return E;
}
