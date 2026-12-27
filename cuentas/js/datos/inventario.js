// Enlaza Cuentas — datos: parte «inventario» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { ajustesInventario, valorConteo } from '../inventario.js?v=6fc3b604';
import { D, enSupabase, escribir, guardar, nid, sb, uuid } from './base.js?v=869e5ef6';
import { FECHA_HECHA, anotar, marcarAnulado } from './catalogo.js?v=869e5ef6';
import { apertura } from './inicio.js?v=869e5ef6';
import { mesCerrado } from './movimientos.js?v=869e5ef6';
// ------------------------------------------------------------------ inventario periódico
export const productos = () => (D?.productos ?? []).filter(p => p.activo !== false);
export const conteos = () => (D?.conteos ?? []).filter(c => !c.anulado_el);
/** El inventario con que se empezó (saldos iniciales, cuenta 1107). */
export const inventarioInicial = () => (apertura()?.lineas ?? []).filter(l => l.cuenta === '1107').reduce((s, l) => s + l.debe - l.haber, 0);
export const detalleInventario = () => ajustesInventario(conteos(), inventarioInicial()).detalle;
export const valorDe = valorConteo;
export function guardarProducto(datos, id = null) {
  const x = { nombre: String(datos.nombre ?? '').trim().slice(0, 100), unidad: String(datos.unidad ?? '').trim().slice(0, 30) || 'unidad', costo: Math.max(0, Math.round((+datos.costo || 0) * 10000) / 10000) };
  if (!x.nombre) return { error: 'Escribe el nombre del producto.' };
  if (productos().some(y => y.id !== id && y.nombre.toLowerCase() === x.nombre.toLowerCase())) return { error: `Ya tienes un producto que se llama «${x.nombre}».` };
  D.productos ??= [];
  let p = id ? D.productos.find(y => y.id === id) : null;
  if (p) { Object.assign(p, x); enSupabase(escribir('productos').update(x).eq('id', id)); anotar('productos', id, 'cambiar', null, x); }
  else { p = { id: uuid(), ...x, activo: true }; D.productos.push(p); enSupabase(escribir('productos').insert({ ...p, negocio_id: nid() })); anotar('productos', p.id, 'crear', null, x); }
  guardar(); return { producto: p };
}
export function agregarProductos(lista) {
  const ya = new Set(productos().map(p => p.nombre.toLowerCase())), nuevos = [];
  for (const x of lista) { const k = x.nombre?.toLowerCase(); if (k && !ya.has(k)) { ya.add(k); nuevos.push({ id: uuid(), ...x, activo: true }); } }
  if (!nuevos.length) return 0;
  (D.productos ??= []).push(...nuevos); enSupabase(escribir('productos').insert(nuevos.map(p => ({ ...p, negocio_id: nid() }))));
  anotar('productos', '', 'crear', null, { productos: nuevos.length }); guardar(); return nuevos.length;
}
export function desactivarProducto(id) {
  const p = productos().find(x => x.id === id); if (!p) return;
  p.activo = false; enSupabase(escribir('productos').update({ activo: false }).eq('id', id)); anotar('productos', id, 'cambiar', { activo: true }, { activo: false, nombre: p.nombre }); guardar();
}
/** Un conteo nuevo en borrador con todos los productos (cantidad vacía, costo de hoy). */
export function nuevoConteo(fecha) {
  if (!FECHA_HECHA.test(fecha ?? '')) return { error: 'Pon la fecha del conteo.' };
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado.' };
  if (!productos().length) return { error: 'Primero agrega los productos que cuentas.' };
  if (conteos().some(c => c.fecha === fecha)) return { error: 'Ya hay un conteo de esa fecha.' };
  const c = { id: uuid(), fecha, estado: 'borrador', lineas: productos().map(p => ({ producto_id: p.id, nombre: p.nombre, unidad: p.unidad, cantidad: 0, costo: p.costo })) };
  (D.conteos ??= []).push(c); anotar('conteos', c.id, 'crear', null, { fecha });
  enSupabase(escribir('conteos').insert({ ...c, negocio_id: nid() })); guardar(); return { conteo: c };
}
export function contar(cid, productoId, { cantidad, costo }) {
  const c = conteos().find(x => x.id === cid); if (!c || c.estado !== 'borrador') return { error: 'Solo se cambia un conteo en borrador.' };
  const l = c.lineas.find(x => x.producto_id === productoId); if (!l) return { error: 'No está en el conteo.' };
  if (cantidad !== undefined) l.cantidad = Math.max(0, +cantidad || 0);
  if (costo !== undefined) l.costo = Math.max(0, +costo || 0);
  enSupabase(escribir('conteos').update({ lineas: c.lineas }).eq('id', cid)); guardar(); return { ok: true };
}
export function aprobarConteo(cid, { confirmarVacios = false, soloRevisar = false } = {}) {
  const c = conteos().find(x => x.id === cid); if (!c || c.estado !== 'borrador') return { error: 'Ese conteo ya está aprobado.' };
  if (mesCerrado(c.fecha)) return { error: 'Ese mes está cerrado.' };
  // un producto en 0 que antes tenía existencia: ¿se contó o se olvidó? Se pregunta antes de dejar el inventario en 0
  const anterior = conteos().filter(x => x.estado === 'aprobado' && x.fecha < c.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha)).pop();
  const tenia = new Set((anterior?.lineas ?? []).filter(l => l.cantidad > 0).map(l => l.producto_id));
  const sinContar = c.lineas.filter(l => !(l.cantidad > 0) && (tenia.has(l.producto_id) || !anterior)).map(l => l.nombre);
  if (sinContar.length && !confirmarVacios) return { error: `${sinContar.length === 1 ? 'Un producto quedó' : `${sinContar.length} productos quedaron`} en 0: ${sinContar.slice(0, 5).join(', ')}${sinContar.length > 5 ? '…' : ''}.`, sinContar };
  if (soloRevisar) return { ok: true, sinContar: [] };
  c.estado = 'aprobado'; c.aprobado_el = new Date().toISOString(); anotar('conteos', cid, 'cambiar', { estado: 'borrador' }, { estado: 'aprobado', fecha: c.fecha });
  // el costo contado queda como costo del producto para el próximo conteo
  for (const l of c.lineas) { const p = productos().find(x => x.id === l.producto_id); if (p && p.costo !== l.costo) { p.costo = l.costo; enSupabase(escribir('productos').update({ costo: l.costo }).eq('id', p.id)); } }
  enSupabase(escribir('conteos').update({ estado: 'aprobado' }).eq('id', cid)); guardar(); return { ok: true };
}
export function borrarConteo(cid) {
  const c = conteos().find(x => x.id === cid); if (!c || c.estado !== 'borrador') return { error: 'Solo se borra un borrador.' };
  D.conteos = (D.conteos ?? []).filter(x => x.id !== cid); anotar('conteos', cid, 'borrar', { fecha: c.fecha }, null);
  enSupabase(escribir('conteos').delete().eq('id', cid)); guardar(); return { ok: true };
}
export const anularConteo = (cid, motivo) => { const r = marcarAnulado(D?.conteos ?? [], 'conteos', cid, motivo); if (!r.error) guardar(); return r; };
