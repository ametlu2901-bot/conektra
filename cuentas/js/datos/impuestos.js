// Enlaza Cuentas — datos: parte «impuestos» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { banco, soltarCuadres, trabaDeCuadre } from './banco.js?v=fe0471e6';
import { CATALOGO, valorEnLibros } from '../contabilidad.js?v=4d2ad3a8';
import { informeCompras, itbmsDelMes } from '../impuestos.js?v=3e008fb7';
import { mes } from './ajustes.js?v=fe0471e6';
import { D, centavos, enSupabase, escribir, guardar, hoyPanama, memo, nid, sb, uuid } from './base.js?v=fe0471e6';
import { FECHA_ANTIGUA, FECHA_HECHA, anotar, marcarAnulado } from './catalogo.js?v=fe0471e6';
import { cobranzas } from './clientes.js?v=fe0471e6';
import { cuentasBancarias } from './conciliacion.js?v=fe0471e6';
import { apertura } from './inicio.js?v=fe0471e6';
import { cierres, gastos, mesCerrado, ventas } from './movimientos.js?v=fe0471e6';
import { facturaDe, notas } from './notas.js?v=fe0471e6';
// ------------------------------------------------------------------ impuestos, activos fijos y cuentas propias
/** ITBMS del mes (form. 430), con el saldo a favor que viene arrastrado desde el primer mes con datos. */
export function itbms430(m) { return memo(`itbms:${m}`, () => itbmsSinMemo(m)); }
function itbmsSinMemo(m) {
  const primero = [...ventas(), ...gastos(), ...comprasDeActivos()].map(x => x.fecha.slice(0, 7)).sort()[0] ?? m;
  // el ITBMS a favor que traía de antes (saldos iniciales: crédito en 1104 y lo retenido por clientes en 1105) se arrastra al primer mes
  let saldo = Math.max(0, centavos((apertura()?.lineas ?? []).filter(l => l.cuenta === '1104' || l.cuenta === '1105').reduce((s, l) => s + l.debe - l.haber, 0))), I = null;
  for (let x = primero; x <= m; x = (() => { const [a, mm] = x.split('-').map(Number); return new Date(Date.UTC(a, mm, 1)).toISOString().slice(0, 7); })()) {
    const R = mes(x), N = notas().filter(n => n.fecha.startsWith(x));
    I = itbmsDelMes(R.ventas, [...R.gastos, ...comprasDeActivos().filter(a => a.fecha.startsWith(x))], saldo, { banco: itbmsDelBanco(x), notasVenta: N.filter(n => n.tipo === 'venta'), notasCompra: N.filter(n => n.tipo === 'compra' && String(facturaDe(n)?.proveedor_ruc || '').trim()),
      retenciones: cobranzas().filter(c => c.fecha.startsWith(x)).reduce((s, c) => s + (c.itbms_retenido || 0), 0) });
    saldo = I.saldoSiguiente;
  }
  return I ?? itbmsDelMes([], [], 0);
}
/** Los activos comprados sin pasar por Gastos, como compras (para el ITBMS y el informe de compras). */
function comprasDeActivos() {
  return activos().filter(a => !a.gasto_id && !a.apertura && !String(a.pagado_con ?? '').startsWith('3') && (a.itbms > 0 || a.proveedor || a.proveedor_ruc))
    .map(a => ({ id: a.id, fecha: a.fecha, proveedor: a.proveedor || '', proveedor_ruc: a.proveedor_ruc || '', numero_factura: a.numero_factura || '', concepto: a.nombre, categoria: 'Otros', monto: centavos(a.costo + (a.itbms || 0)), itbms: a.itbms || 0 }));
}
/** El ITBMS que descontaron el banco o una plataforma al liquidar (va a la cuenta 1104 desde el banco). */
function itbmsDelBanco(m) {
  let s = 0;
  for (const x of banco()) {
    if (!x.fecha.startsWith(m) || !(x.cuadra_tipo === 'varios' || (x.cuadra_tipo === 'otro' && x.contra_cuenta))) continue;
    const partes = x.partes?.length ? x.partes.filter(p => p.tipo === 'cuenta' && p.contra === '1104') : x.contra_cuenta === '1104' ? [{ monto: Math.abs(x.monto) }] : [];
    for (const p of partes) s -= (x.monto > 0 ? 1 : -1) * p.monto;
  }
  return centavos(s);
}
/** Las filas del informe de compras (form. 43) del mes. */
export const compras43 = m => informeCompras([...mes(m).gastos, ...comprasDeActivos().filter(a => a.fecha.startsWith(m))], notas().filter(n => n.tipo === 'compra' && n.fecha.startsWith(m)).map(n => ({ ...n, factura: facturaDe(n) ?? {} })));
export const activos = () => (D?.activos ?? []).filter(a => !a.anulado_el);
export const activoConValor = a => ({ ...a, ...valorEnLibros(a, hoyPanama()) });
export function guardarActivo(datos) {
  const costo = centavos(+datos.costo), vida = Math.round(+datos.vida_meses), residual = centavos(+datos.valor_residual || 0);
  if (!String(datos.nombre ?? '').trim()) return { error: 'Ponle un nombre al activo.' };
  if (!(costo > 0)) return { error: 'Escribe el costo (sin ITBMS).' };
  if (!(vida >= 1 && vida <= 600)) return { error: 'La vida útil va en meses (de 1 a 600).' };
  if (residual >= costo) return { error: 'El valor residual tiene que ser menor que el costo.' };
  if (!FECHA_ANTIGUA.test(datos.fecha ?? '')) return { error: 'Pon la fecha de compra.' };
  if (mesCerrado(datos.fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const g = datos.gasto_id ? gastos().find(x => x.id === datos.gasto_id) : null;
  if (datos.gasto_id && !g) return { error: 'No se encontró ese gasto.' };
  if (g && mesCerrado(g.fecha)) return { error: 'Ese gasto es de un mes cerrado: reábrelo para pasarlo a activo.' };
  if (g && activos().some(a => a.gasto_id === g.id)) return { error: 'Ese gasto ya es de otro activo.' };
  // si viene de un gasto, el costo y la fecha son los de ese gasto: así los libros cuadran
  const delGasto = g ? centavos(g.monto - (g.itbms || 0)) : 0;
  if (g && residual >= delGasto) return { error: 'El valor residual tiene que ser menor que el costo.' };
  const itbms = g ? 0 : centavos(+datos.itbms || 0);
  if (itbms < 0 || itbms > costo * 0.15 + 0.1) return { error: 'Revisa el ITBMS: no puede pasar del 15 % del costo.' };
  const factura = g ? {} : { itbms, proveedor: String(datos.proveedor ?? '').trim().slice(0, 80), proveedor_ruc: String(datos.proveedor_ruc ?? '').trim().slice(0, 40), numero_factura: String(datos.numero_factura ?? '').trim().slice(0, 40) };
  const a = { ...Object.fromEntries(Object.entries(factura).filter(([, v]) => v)), id: uuid(), nombre: String(datos.nombre).trim().slice(0, 80), fecha: g?.fecha ?? datos.fecha, costo: g ? delGasto : costo, vida_meses: vida, valor_residual: residual, cuenta_activo: /^1\d{3}(-\d{2})?$/.test(datos.cuenta_activo ?? '') ? datos.cuenta_activo : '1201',
    pagado_con: /^[1-5]\d{3}(-\d{2})?$/.test(datos.pagado_con ?? '') ? datos.pagado_con : '1102', gasto_id: g?.id ?? null, baja_el: null, nota: String(datos.nota ?? '').trim().slice(0, 300) };
  (D.activos ??= []).push(a); anotar('activos_fijos', a.id, 'crear', null, a);
  enSupabase(escribir('activos_fijos').insert({ ...a, negocio_id: nid() })); guardar(); return { activo: a };
}
export function darDeBaja(id, fecha) {
  const a = activos().find(x => x.id === id); if (!a) return { error: 'No se encontró.' };
  if (!FECHA_HECHA.test(fecha ?? '') || fecha < a.fecha) return { error: 'Pon una fecha de baja válida.' };
  if (a.baja_el) return { error: 'Ese activo ya se dio de baja.' };
  const ultimoCerrado = [...cierres()].sort().pop();
  if (mesCerrado(fecha) || (ultimoCerrado && fecha.slice(0, 7) < ultimoCerrado)) return { error: 'Esa fecha cae en un mes cerrado. Reábrelo primero.' };
  a.baja_el = fecha; anotar('activos_fijos', id, 'cambiar', { baja_el: null }, { baja_el: fecha, nombre: a.nombre });
  enSupabase(escribir('activos_fijos').update({ baja_el: fecha }).eq('id', id)); guardar(); return { ok: true };
}
export const anularActivo = (id, motivo) => {
  const g = gastos().find(x => x.id === (D?.activos ?? []).find(a => a.id === id)?.gasto_id);
  if (g && mesCerrado(g.fecha)) return { error: 'Su gasto es de un mes cerrado: reábrelo primero.' };
  const traba = trabaDeCuadre(`af-${id}`); if (traba) return { error: traba };
  const r = marcarAnulado(D?.activos ?? [], 'activos_fijos', id, motivo); if (!r.error) { soltarCuadres(`af-${id}`); guardar(); } return r;
};
export const cuentasContables = () => D?.cuentasContables ?? [];
export function guardarCuentaContable({ codigo, nombre, tipo }) {
  codigo = String(codigo ?? '').trim(); nombre = String(nombre ?? '').trim().slice(0, 80);
  if (!/^[1-5]\d{3}(-\d{2})?$/.test(codigo)) return { error: 'El código va de 4 números (o 4 números, guion y 2 más), y empieza con 1 a 5.' };
  if (!nombre) return { error: 'Ponle un nombre a la cuenta.' };
  const tipoPorCodigo = { 1: 'activo', 2: 'pasivo', 3: 'patrimonio', 4: 'ingreso', 5: 'gasto' }[codigo[0]];
  if (CATALOGO.some(([k]) => k === codigo) || cuentasContables().some(c => c.codigo === codigo) || cuentasBancarias().some(c => c.cuenta_contable === codigo)) return { error: 'Ese código ya existe.' };
  const c = { codigo, nombre, tipo: ['activo', 'pasivo', 'patrimonio', 'ingreso', 'gasto'].includes(tipo) ? tipo : tipoPorCodigo, activa: true };
  (D.cuentasContables ??= []).push(c); anotar('cuentas_contables', codigo, 'crear', null, c);
  enSupabase(escribir('cuentas_contables').insert({ ...c, negocio_id: nid() })); guardar(); return { cuenta: c };
}
