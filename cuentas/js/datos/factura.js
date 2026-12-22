// Enlaza Cuentas — datos: parte «factura» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { D, enSupabase, guardar, modo, nid, num, sb, uuid } from './base.js?v=be2c1a5d';
import { anotar } from './catalogo.js?v=be2c1a5d';
// ------------------------------------------------------------------ factura electrónica de la DGI (migración 029)
const RUC_RE = /^(\d{1,2}|PE|E|N|\d{1,2}PI|\d{1,2}AV)-\d{1,4}-\d{1,9}$/i, RUC_JUR = /^\d{1,12}-\d{1,4}-\d{1,7}$/;
export const rucValido = r => RUC_RE.test(String(r ?? '').trim()) || RUC_JUR.test(String(r ?? '').trim());
export const emisorFE = () => ({ nombre: D?.negocio?.nombre ?? '', punto: '001', sucursal: '0000', ...(D?.negocio?.fe_emisor ?? {}) });
export function guardarEmisorFE(x) {
  const e = { ruc: String(x.ruc ?? '').trim().toUpperCase().slice(0, 30), dv: String(x.dv ?? '').trim().slice(0, 2), nombre: String(x.nombre ?? '').trim().slice(0, 100),
    tipo_ruc: x.tipo_ruc === 'natural' ? 'natural' : 'juridico', sucursal: String(x.sucursal || '0000').replace(/\D/g, '').padStart(4, '0').slice(-4), punto: String(x.punto || '001').replace(/\D/g, '').padStart(3, '0').slice(-3), direccion: String(x.direccion ?? '').trim().slice(0, 100) };
  if (!rucValido(e.ruc)) return { error: 'El RUC no tiene el formato de la DGI (por ejemplo 155704428-2-2021 o 8-123-456).' };
  if (!/^\d{1,2}$/.test(e.dv)) return { error: 'El DV son 1 o 2 números.' };
  if (!e.nombre) return { error: 'Escribe la razón social.' };
  D.negocio.fe_emisor = e; anotar('negocios', nid(), 'cambiar', null, { fe_emisor: e });
  enSupabase(sb?.from('negocios').update({ fe_emisor: e }).eq('id', nid())); guardar(); return { emisor: e };
}
export const facturasDe = ventaId => (D?.facturas ?? []).filter(f => f.venta_id === ventaId);
/** Emite la factura electrónica de una venta (en la demostración y mientras Enlaza no active el PAC, queda «demo»). */
export async function emitirFactura(ventaId, receptor) {
  const v = (D.ventas ?? []).find(x => x.id === ventaId); if (!v) return { error: 'No encontramos esa venta.' };
  if (modo !== 'real') {
    const e = emisorFE(); if (!e.ruc) return { error: 'Pon el RUC de tu negocio en Ajustes › Conexiones › Factura electrónica.' };
    if (receptor.tipo === 'contribuyente' && (!rucValido(receptor.ruc) || !/^\d{1,2}$/.test(String(receptor.dv ?? '')))) return { error: 'El RUC o el DV del cliente no tienen el formato de la DGI.' };
    const numero = (D.facturas ?? []).length + 1, f = { id: uuid(), venta_id: ventaId, punto: e.punto, numero, estado: 'demo', proveedor: 'demo', cufe: `DEMO-${e.ruc.replace(/[^0-9A-Z]/gi, '').slice(0, 12)}-${e.punto}-${String(numero).padStart(10, '0')}`, total: v.monto, itbms: v.itbms, receptor, error: '', creado: new Date().toISOString() };
    (D.facturas ??= []).push(f); guardar(); return { factura: f, demo: true };
  }
  const { data, error } = await sb.functions.invoke('cuadre-factura', { body: { negocio_id: nid(), venta_id: ventaId, receptor } }).catch(e => ({ error: e }));
  let r = data; if (error) { try { r = await error.context.json(); } catch (_) { r = { error: 'No se pudo emitir la factura. Revisa tu conexión.' }; } }
  if (r?.factura) { (D.facturas ??= []).push({ ...r.factura, total: num(r.factura.total), itbms: num(r.factura.itbms) }); guardar(); }
  return r ?? { error: 'Sin respuesta.' };
}
