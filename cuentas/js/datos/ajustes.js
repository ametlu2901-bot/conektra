// Enlaza Cuentas — datos: parte «ajustes» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { proveedoresConocidos } from '../revision.js?v=8d537c59';
import { banco } from './banco.js?v=ac529b23';
import { D, centavos, cliente, enSupabase, guardar, hoyPanama, memo, modo, negocio, nid, sb, uuid } from './base.js?v=ac529b23';
import { ITBMS, SISTEMAS } from './catalogo.js?v=ac529b23';
import { categorias } from './inicio.js?v=ac529b23';
import { cobrosCanales, gastos, ventas } from './movimientos.js?v=ac529b23';
import { asistenteLocal } from './plan.js?v=ac529b23';
// ------------------------------------------------------------------ ajustes, conexiones y el mes
export const cobraItbms = () => !!D?.negocio?.cobra_itbms;
export function ponerCobraItbms(si) {
  D.negocio.cobra_itbms = !!si;
  enSupabase(sb?.from('negocios').update({ cobra_itbms: !!si }).eq('id', nid())); guardar();
}
/** El resumen semanal por correo (migración 025): prendido salvo que el dueño lo apague. */
export const resumenSemanal = () => D?.negocio?.cuadre_resumen_semanal !== false;
export function ponerResumenSemanal(si) {
  D.negocio.cuadre_resumen_semanal = !!si;
  enSupabase(sb?.from('negocios').update({ cuadre_resumen_semanal: !!si }).eq('id', nid())); guardar();
}
export const integraciones = () => D?.integraciones ?? [];
/** El negocio pide conectar su sistema (Invu, su POS…): queda «pedida» y Enlaza lo conecta como servicio a medida. */
export async function pedirIntegracion({ sistema, nombre, nota }) {
  const x = { id: uuid(), sistema: SISTEMAS.some(([s]) => s === sistema) ? sistema : 'otro', nombre: String(nombre ?? '').trim().slice(0, 80), estado: 'pedida', nota: String(nota ?? '').trim().slice(0, 1000), ultima_sincronizacion: null, creado: new Date().toISOString() };
  if (modo === 'real') {
    const { error } = await sb.from('integraciones').insert({ id: x.id, negocio_id: nid(), sistema: x.sistema, nombre: x.nombre, nota: x.nota });
    if (error) return { error: 'No se pudo enviar la solicitud. Inténtalo otra vez.' };
  }
  D.integraciones.push(x); guardar(); return { integracion: x };
}
const enMes = (f, mes) => String(f || '').slice(0, 7) === mes;
const suma = (l, f = x => x.monto) => centavos(l.reduce((s, x) => s + f(x), 0));
/** Todo el mes («AAAA-MM»): ventas (propias + cobros de canales), gastos, ITBMS, banco y por sucursal. */
export function mes(m) { return memo(`mes:${m}`, () => mesSinMemo(m)); }
/** Ventas (con los cobros de canales), gastos y banco repartidos por mes, en una sola pasada. */
function porMes() {
  return memo('porMes', () => {
    const M = new Map(), de = k => { if (!M.has(k)) M.set(k, { ventas: [], gastos: [], banco: [] }); return M.get(k); };
    for (const v of ventas()) de(v.fecha.slice(0, 7)).ventas.push(v);
    for (const c of cobrosCanales()) de(c.pagado_el.slice(0, 7)).ventas.push({ id: c.id, fecha: c.pagado_el.slice(0, 10), cliente: c.cliente, concepto: c.concepto, sucursal: '', monto: c.monto, itbms: cobraItbms() ? centavos(c.monto * ITBMS / (1 + ITBMS)) : 0, forma: 'otro', origen: 'canales', referencia: `#${String(c.numero ?? '').padStart(4, '0')}` });
    for (const g of gastos()) de(g.fecha.slice(0, 7)).gastos.push(g);
    for (const x of banco()) de(x.fecha.slice(0, 7)).banco.push(x);
    for (const b of M.values()) for (const l of Object.values(b)) l.sort((a, c) => a.fecha.localeCompare(c.fecha));
    return M;
  });
}
function mesSinMemo(m) {
  const B = porMes().get(m) ?? { ventas: [], gastos: [], banco: [] }, ven = B.ventas, gas = B.gastos, mov = B.banco, hoy = hoyPanama();
  const entro = suma(ven), salio = suma(gas);
  const porCategoria = categorias().map(c => ({ nombre: c, monto: suma(gas.filter(g => g.categoria === c)) })).filter(x => x.monto).sort((a, b) => b.monto - a.monto);
  const sucursales = [...new Set(ven.map(v => v.sucursal || (v.origen === 'canales' ? 'Cobros de canales' : 'Sin sucursal')))];
  const porSucursal = sucursales.map(s => ({ nombre: s, monto: suma(ven.filter(v => (v.sucursal || (v.origen === 'canales' ? 'Cobros de canales' : 'Sin sucursal')) === s)) })).sort((a, b) => b.monto - a.monto);
  const porDia = [...new Set(ven.map(v => v.fecha))].sort().map(f => ({ fecha: f, monto: suma(ven.filter(v => v.fecha === f)) }));
  const itbmsCobrado = suma(ven, v => v.itbms), itbmsPagado = suma(gas, g => g.itbms);
  return { ventas: ven, gastos: gas, banco: mov, entro, salio, queda: centavos(entro - salio), porCategoria, porSucursal, porDia,
    itbmsCobrado, itbmsPagado, itbmsNeto: centavos(itbmsCobrado - itbmsPagado),
    hoy: suma((porMes().get(hoy.slice(0, 7))?.ventas ?? []).filter(v => v.fecha === hoy && v.origen !== 'canales')), sinCuadrar: mov.filter(x => !x.cuadra_tipo).length,
    bancoEntro: suma(mov.filter(x => x.monto > 0)), bancoSalio: -suma(mov.filter(x => x.monto < 0)) };
}
/** La IA del servidor (función cuadre-leer). En la demostración: { demo: true }. */
export async function leerConIA(tipo, { nombre, texto, pdf, imagen, media_type }) {
  const extra = { negocio_id: nid(), conocidos: tipo !== 'banco' ? proveedoresConocidos(gastos()) : [], negocio: negocio().nombre || '' };
  if (modo !== 'real') {
    // prueba local con Claude de verdad (herramientas/asistente-local.ts); si no, la demostración no lee archivos
    if (!asistenteLocal) return { demo: true };
    try { const r = await fetch('/__leer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tipo, nombre, ...extra, ...(pdf ? { pdf } : imagen ? { imagen, media_type } : { texto }) }) }); return await r.json(); }
    catch (_) { return { error: 'No encontré la prueba local. ¿Está corriendo herramientas/asistente-local.ts?' }; }
  }
  const { data, error } = await sb.functions.invoke('cuadre-leer', { body: { tipo, nombre, ...extra, ...(pdf ? { pdf } : imagen ? { imagen, media_type } : { texto }) } });
  if (!error) return data ?? {};
  try { return await error.context.json(); } catch (_) { return { error: 'No se pudo hablar con el servidor.' }; }
}
