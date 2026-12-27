// Enlaza Cuentas — datos: parte «conciliacion» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { conciliacion as calcularConciliacion, reglaQueAplica, saldosDelMes } from '../banco.js?v=815eb212';
import { mayor as mayorDe, saldos } from '../contabilidad.js?v=4d2ad3a8';
import { mes } from './ajustes.js?v=fe0471e6';
import { anularHuerfanos, banco, creadosPor } from './banco.js?v=fe0471e6';
import { D, centavos, dineroTexto, enSupabase, escribir, guardar, guardarCuadreBanco, hoyPanama, memo, nid, sb, uuid } from './base.js?v=fe0471e6';
import { anotar, diferencia } from './catalogo.js?v=fe0471e6';
import { cobranzas, porCobrar, registrarCobro } from './clientes.js?v=fe0471e6';
import { apertura } from './inicio.js?v=fe0471e6';
import { libro } from './libros.js?v=fe0471e6';
import { cobrosCanales, gastos, gastosConApertura, mesCerrado, ventas, ventasConApertura } from './movimientos.js?v=fe0471e6';
import { facturaDe, notas } from './notas.js?v=fe0471e6';
import { pagos, porPagar, registrarPago } from './proveedores.js?v=fe0471e6';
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
  if (D.cuentas.some(y => y.id !== id && y.activa !== false && y.nombre.toLowerCase() === x.nombre.toLowerCase() && (y.ultimos4 || '') === x.ultimos4)) return { error: 'Ya tienes una cuenta con ese nombre.' };
  let c = id ? D.cuentas.find(y => y.id === id) : null;
  if (c) { const dif = diferencia(c, { ...c, ...x }); Object.assign(c, x); if (dif) anotar('cuentas_bancarias', c.id, 'cambiar', dif.antes, dif.despues); enSupabase(escribir('cuentas_bancarias').update(x).eq('id', c.id)); }
  else {
    const usados = new Set((D.cuentas ?? []).map(y => y.cuenta_contable));   // la primera que se guarda es la principal (1102)
    let codigo = '1102'; for (let k = 2; usados.has(codigo); k++) codigo = `1102-${String(k).padStart(2, '0')}`;
    c = { id: uuid(), ...x, cuenta_contable: codigo, activa: true }; D.cuentas.push(c);
    anotar('cuentas_bancarias', c.id, 'crear', null, c); enSupabase(escribir('cuentas_bancarias').insert({ ...c, negocio_id: nid() }));
  }
  guardar(); return { cuenta: c };
}
export const extracto = (codigo, m) => D?.extractos?.[`${codigo}|${m}`] ?? {};
export function guardarExtracto(codigo, m, { saldo_inicial, saldo_final }) {
  if (mesCerrado(`${m}-01`)) return { error: 'Ese mes está cerrado: reábrelo para cambiar los saldos.' };
  const n = v => v === '' || v === null || v === undefined || !Number.isFinite(+v) ? null : centavos(+v);
  const x = { saldo_inicial: n(saldo_inicial), saldo_final: n(saldo_final) };
  const antes = extracto(codigo, m);
  if (x.saldo_inicial === null && x.saldo_final === null && (antes.saldo_inicial != null || antes.saldo_final != null)) return { error: 'No escribiste ningún saldo: se quedan los que había.' };
  D.extractos = { ...(D.extractos ?? {}), [`${codigo}|${m}`]: x };
  const dif = diferencia(antes, x); if (dif) anotar('extractos_banco', m, 'cambiar', dif.antes, { ...dif.despues, cuenta: codigo });
  enSupabase(escribir('extractos_banco').upsert({ negocio_id: nid(), cuenta_contable: codigo, mes: m, ...x, actualizado: new Date().toISOString() }));
  guardar(); return x;
}
export const reglas = () => D?.reglas ?? [];
export function guardarRegla({ contiene, sentido = 'ambos', contra_cuenta, nombre = '' }) {
  contiene = String(contiene ?? '').trim().slice(0, 80);
  if (contiene.length < 2) return { error: 'Escribe qué palabras tiene que decir el movimiento.' };
  if (!/^[1-5]\d{3}(-\d{2})?$/.test(contra_cuenta ?? '')) return { error: 'Elige la cuenta.' };
  if (reglas().some(x => x.contiene.toLowerCase() === contiene.toLowerCase() && (x.sentido === sentido || x.sentido === 'ambos' || sentido === 'ambos'))) return { error: `Ya hay una regla para «${contiene}».` };
  const r = { id: uuid(), contiene, sentido: ['entra', 'sale', 'ambos'].includes(sentido) ? sentido : 'ambos', contra_cuenta, nombre: String(nombre).slice(0, 80), activa: true };
  (D.reglas ??= []).push(r); anotar('reglas_banco', r.id, 'crear', null, r);
  enSupabase(escribir('reglas_banco').insert({ ...r, negocio_id: nid() })); guardar(); return { regla: r };
}
export function quitarRegla(id) {
  const r = reglas().find(x => x.id === id); if (!r) return;
  D.reglas = reglas().filter(x => x.id !== id); anotar('reglas_banco', id, 'borrar', r, null);
  enSupabase(escribir('reglas_banco').delete().eq('id', id)); guardar();
}
/** Clasificar un movimiento en una cuenta contable (comisión, aporte, préstamo…); 'traspaso' = el lado que recibe un traspaso ya contado. */
export function clasificar(mid, contra, reglaId = null) {
  const m = banco().find(x => x.id === mid); if (!m || mesCerrado(m.fecha)) return false;
  // un solo pago a la CSS que trae también el ISR retenido: cada parte baja su propia deuda
  if (contra === '2103' && m.monto < 0) {
    const S = saldos(libro(), '', m.fecha), debe = c => centavos(-(S.get(c)?.saldo ?? 0)), css = debe('2103'), isr = debe('2107');
    if (css > 0 && isr > 0 && Math.abs(css + isr + m.monto) < 0.005) return !dividir(mid, [{ tipo: 'cuenta', contra: '2103', monto: css }, { tipo: 'cuenta', contra: '2107', monto: isr }]).error;
  }
  const antes = { cuadra_tipo: m.cuadra_tipo, cuadra_id: m.cuadra_id, contra_cuenta: m.contra_cuenta ?? null }, creados = creadosPor(m);
  Object.assign(m, { cuadra_tipo: 'otro', cuadra_id: null, contra_cuenta: contra, partes: null, regla_id: reglaId });
  const dif = diferencia(antes, { cuadra_tipo: 'otro', cuadra_id: null, contra_cuenta: contra }); if (dif) anotar('movimientos_banco', mid, 'cambiar', { ...dif.antes, descripcion: m.descripcion }, dif.despues);
  guardarCuadreBanco(m);
  guardar(); anularHuerfanos(creados); return true;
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
  // lo que este movimiento ya había registrado se va a deshacer: esa deuda vuelve a estar disponible
  const creados = creadosPor(m);
  for (const c of creados) {
    const x = (c.tipo === 'pago' ? pagos() : cobranzas()).find(y => y.id === c.id), deuda = c.tipo === 'pago' ? deudaP : deudaC, k = c.tipo === 'pago' ? x.gasto_id : x.venta_id;
    deuda.set(k, centavos((deuda.get(k) ?? 0) + x.monto));
  }
  for (const p of P) {
    if (p.tipo === 'cuenta' && !p.contra) return { error: 'Elige la cuenta de cada parte.' };
    if (p.tipo !== 'pagar' && p.tipo !== 'cobrar') continue;
    const falta = (p.tipo === 'pagar' ? deudaP : deudaC).get(p.id), ya = usado.get(p.id) ?? 0;
    if (falta === undefined) return { error: p.tipo === 'pagar' ? 'Una de las facturas ya está pagada.' : 'Una de las ventas ya está cobrada.' };
    if (ya + p.monto > falta + 0.004) return { error: `Una parte es más de lo que falta por ${p.tipo === 'pagar' ? 'pagar' : 'cobrar'} (${dineroTexto(falta - ya)}).` };
    usado.set(p.id, ya + p.monto);
    const doc = (p.tipo === 'pagar' ? gastosConApertura() : ventasConApertura()).find(x => x.id === p.id);
    if (doc && m.fecha < doc.fecha) return { error: `Ese movimiento es anterior a una de las facturas (${doc.fecha}).` };
  }
  if (creados.length) { Object.assign(m, { cuadra_tipo: null, cuadra_id: null, partes: null }); guardarCuadreBanco(m); anularHuerfanos(creados); }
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
/** Qué ventas, cobros, gastos y pagos ya están cuadrados con el banco (por cuadra_id o dentro de una división), y a qué cuenta.
    Con `hasta`, solo por movimientos hasta esa fecha. */
export function cuadradosConBanco(hasta = '') {
  const M = new Map();
  for (const m of banco()) {
    if (hasta && m.fecha > hasta) continue;
    const c = cuentaContableDe(m);
    if (m.cuadra_id && ['venta', 'cobro', 'gasto', 'pago', 'cobranza', 'nota'].includes(m.cuadra_tipo)) M.set(m.cuadra_id, c);
    for (const p of m.partes ?? []) if (p.id) M.set(p.id, c);
  }
  return M;
}
/** A qué cuenta del banco quedó asentado cada documento en los libros, y los que cambian de cuenta después.
    El dinero que llega en un mes posterior al del documento no lo reescribe (su mes puede estar cerrado): el documento
    queda en Bancos ese día y el día que llega se anota el traspaso a la otra cuenta. */
export function cuentasDeLosDocumentos() {
  return memo('cuentas-documentos', () => {
    const fechas = new Map([...ventas(), ...gastos(), ...pagos(), ...cobranzas(), ...notas()].map(x => [x.id, x.fecha]));
    for (const c of cobrosCanales()) fechas.set(c.id, c.pagado_el);
    const cuentas = new Map(), despues = new Map();
    for (const m of banco()) {
      const cuenta = cuentaContableDe(m);
      const ids = [['venta', 'cobro', 'gasto', 'pago', 'cobranza', 'nota'].includes(m.cuadra_tipo) ? m.cuadra_id : null, ...(m.partes ?? []).map(p => p.id)];
      for (const id of ids.filter(Boolean)) {
        const f = fechas.get(id);
        if (!f || m.fecha.slice(0, 7) <= f.slice(0, 7)) { cuentas.set(id, cuenta); continue; }
        if (!cuentas.has(id)) cuentas.set(id, '1102');
        if (!despues.has(id) || m.fecha >= despues.get(id).fecha) despues.set(id, { ref: id, cuenta, fecha: m.fecha, mov: m.id });
      }
    }
    return { cuentas, despues: [...despues.values()] };
  });
}
/** Los cobros de chats que van a los libros: los de antes de los saldos iniciales ya vienen dentro de esos saldos, salvo
    que el banco los haya recibido después. */
export function cobrosEnLibros() {
  const L = cobrosCanales(), desde = apertura()?.fecha;
  if (!desde) return L;
  const despues = new Set(banco().filter(m => m.fecha > desde).flatMap(m => [m.cuadra_id, ...(m.partes ?? []).map(p => p.id)]));
  return L.filter(c => c.pagado_el > desde || despues.has(c.id));
}
/** Cuánto de cada venta ya llegó al banco: id → monto (Infinity si un depósito la cuadra entera). Una venta puede llegar
    en pedazos (repartida entre depósitos) o solo en parte (lo que la caja anotó de más de una plataforma). */
export function cubiertoConBanco(hasta = '') {
  return memo(`cubierto:${hasta}`, () => {
    const M = new Map();
    for (const m of banco()) {
      if (hasta && m.fecha > hasta) continue;
      if (m.cuadra_id && m.cuadra_tipo === 'venta') M.set(m.cuadra_id, Infinity);
      for (const p of m.partes ?? []) if (p.id && p.tipo === 'venta' && M.get(p.id) !== Infinity) M.set(p.id, (M.get(p.id) ?? 0) + Math.abs(p.monto));
    }
    return M;
  });
}
/** Lo que los libros ya movieron en una cuenta del banco sin venta ni gasto: compras de activos y asientos (también los que
    se repiten). Un renglón por asiento y cuenta: { tipo, id: 'asiento|cuenta', ref, cuenta, fecha, monto, texto }. */
export function asentadoEnBanco() {
  return memo('asentado-banco', () => {
    const TIPO = { activo: 'activo', manual: 'asiento', recurrente: 'recurrente' }, R = [];
    for (const a of libro()) {
      if (!TIPO[a.origen]) continue;
      const por = new Map();
      for (const l of a.lineas) if (l.cuenta.startsWith('1102')) por.set(l.cuenta, centavos((por.get(l.cuenta) ?? 0) + l.debe - l.haber));
      for (const [cuenta, monto] of por) if (monto) R.push({ tipo: TIPO[a.origen], id: `${a.id}|${cuenta}`, ref: a.ref, cuenta, fecha: a.fecha, monto, texto: a.descripcion });
    }
    return R;
  });
}
/** La conciliación bancaria de una cuenta al cierre del mes m. */
export function conciliacionDe(codigo, m) { return memo(`conc:${codigo}:${m}`, () => conciliacionSinMemo(codigo, m)); }
function conciliacionSinMemo(codigo, m) {
  const fin = (() => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm, 0)).toISOString().slice(0, 10); })();
  const movs = movimientosDe(codigo), delMes = movs.filter(x => x.fecha.startsWith(m));
  const S = saldosDelMes(delMes, extracto(codigo, m));
  const A = libro(), saldoLibros = mayorDe(A, codigo, '', fin).saldo;
  // el extracto cubre el mes entero: cuenta desde el día 1 del primer mes con movimientos o con saldos del extracto
  const conSaldos = Object.entries(D.extractos ?? {}).filter(([k, v]) => k.startsWith(`${codigo}|`) && (v.saldo_inicial != null || v.saldo_final != null)).map(([k]) => k.slice(codigo.length + 1));
  const desde = `${[...movs.map(x => x.fecha.slice(0, 7)), ...conSaldos].sort()[0] ?? m}-01`;
  const sinRegistrar = movs.filter(x => x.fecha <= fin && (!x.cuadra_tipo || (x.cuadra_tipo === 'otro' && !x.contra_cuenta))).map(x => ({ fecha: x.fecha, texto: x.descripcion, monto: x.monto, id: x.id }));
  // al corte solo cuenta lo que el banco ya había movido ese día; lo que cuadró después sigue en tránsito en este mes
  const hechos = cuadradosConBanco(fin), cubierto = cubiertoConBanco(fin), cuentaDe = cuentasDeLosDocumentos().cuentas, enTransito = [];
  const aqui = id => (cuentaDe.get(id) ?? '1102') === codigo;   // en qué cuenta quedó asentado cada documento
  const en = (f, id) => f <= fin && (f >= desde || cuentaDe.has(id)) && aqui(id);
  for (const v of ventas()) {
    if (v.forma === 'efectivo' || v.forma === 'credito' || !en(v.fecha, v.id)) continue;
    const llego = cubierto.get(v.id) ?? (hechos.has(v.id) ? Infinity : 0), falta = centavos(v.monto - llego);
    if (falta > 0.005) enTransito.push({ fecha: v.fecha, texto: `Venta · ${v.sucursal || v.cliente || v.concepto}${llego ? ' (lo que no llegó)' : ''}`, monto: falta });
  }
  for (const c of cobrosEnLibros()) { const f = c.pagado_el; if (en(f, c.id) && !hechos.has(c.id)) enTransito.push({ fecha: f, texto: `Cobro · ${c.cliente}`, monto: c.monto }); }
  for (const g of gastos()) if (g.forma !== 'efectivo' && g.forma !== 'credito' && en(g.fecha, g.id) && !hechos.has(g.id)) enTransito.push({ fecha: g.fecha, texto: `Gasto · ${g.proveedor || g.concepto}`, monto: -g.monto });
  for (const n of notas()) if (!['credito', 'efectivo'].includes(n.forma) && en(n.fecha, n.id) && !hechos.has(n.id)) enTransito.push({ fecha: n.fecha, texto: `Nota de crédito · ${(n.tipo === 'venta' ? facturaDe(n)?.cliente : facturaDe(n)?.proveedor) || ''}`, monto: n.tipo === 'venta' ? -n.monto : n.monto });
  for (const c of cobranzas()) if (c.forma !== 'efectivo' && en(c.fecha, c.id) && !hechos.has(c.id)) enTransito.push({ fecha: c.fecha, texto: `Cobro a ${(D.ventas ?? []).find(v => v.id === c.venta_id)?.cliente || 'cliente'}`, monto: c.monto });
  for (const p of pagos()) if (p.forma !== 'efectivo' && en(p.fecha, p.id) && !hechos.has(p.id)) enTransito.push({ fecha: p.fecha, texto: `Pago a ${(D.gastos ?? []).find(g => g.id === p.gasto_id)?.proveedor || 'proveedor'}`, monto: -p.monto });
  const asentado = asentadoEnBanco();
  for (const a of asentado) if (a.cuenta === codigo && a.fecha <= fin && (a.fecha >= desde || cuentaDe.has(a.id)) && !hechos.has(a.id)) enTransito.push({ fecha: a.fecha, texto: a.tipo === 'activo' ? a.texto : `Asiento · ${a.texto}`, monto: a.monto });
  // el banco ya lo movió, pero en los libros quedó con fecha posterior al corte
  const fechaDe = new Map([...ventas(), ...gastos(), ...pagos(), ...cobranzas(), ...notas(), ...asentado].map(x => [x.id, x.fecha]));
  for (const c of cobrosCanales()) fechaDe.set(c.id, c.pagado_el);
  for (const x of movs) {
    if (x.fecha > fin) continue;
    const refs = x.cuadra_id ? [{ id: x.cuadra_id, monto: x.monto }] : (x.partes ?? []).filter(p => p.id && p.tipo !== 'cuenta');
    for (const r of refs) { const f = fechaDe.get(r.id); if (f > fin) sinRegistrar.push({ fecha: x.fecha, texto: `${x.descripcion} (en los libros con fecha ${f})`, monto: Math.sign(x.monto) * Math.abs(r.monto), id: x.id }); }
  }
  // los traspasos que salieron de otra cuenta hacia esta y todavía no aparecen aquí
  for (const x of banco()) if (cuentaContableDe(x) !== codigo && x.cuadra_tipo === 'otro' && x.contra_cuenta === codigo && x.fecha >= desde && x.fecha <= fin
    && !movs.some(y => y.fecha <= fin && y.contra_cuenta === 'traspaso' && Math.abs(y.monto + x.monto) < 0.005)) enTransito.push({ fecha: x.fecha, texto: `Traspaso · ${x.descripcion}`, monto: -x.monto });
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
