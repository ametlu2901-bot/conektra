// Enlaza Cuentas — datos: parte «inventario» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { ajustesInventario, valorConteo } from '../inventario.js?v=1';
import { D, enSupabase, guardar, nid, sb, uuid } from './base.js?v=1';
import { FECHA, anotar, marcarAnulado } from './catalogo.js?v=1';
import { apertura } from './inicio.js?v=1';
import { mesCerrado } from './movimientos.js?v=1';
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
  D.productos ??= [];
  let p = id ? D.productos.find(y => y.id === id) : null;
  if (p) { Object.assign(p, x); enSupabase(sb?.from('productos').update(x).eq('id', id)); anotar('productos', id, 'cambiar', null, x); }
  else { p = { id: uuid(), ...x, activo: true }; D.productos.push(p); enSupabase(sb?.from('productos').insert({ ...p, negocio_id: nid() })); anotar('productos', p.id, 'crear', null, x); }
  guardar(); return { producto: p };
}
export function agregarProductos(lista) {
  const ya = new Set(productos().map(p => p.nombre.toLowerCase())), nuevos = lista.filter(x => x.nombre && !ya.has(x.nombre.toLowerCase())).map(x => ({ id: uuid(), ...x, activo: true }));
  if (!nuevos.length) return 0;
  (D.productos ??= []).push(...nuevos); enSupabase(sb?.from('productos').insert(nuevos.map(p => ({ ...p, negocio_id: nid() }))));
  anotar('productos', '', 'crear', null, { productos: nuevos.length }); guardar(); return nuevos.length;
}
export function desactivarProducto(id) {
  const p = productos().find(x => x.id === id); if (!p) return;
  p.activo = false; enSupabase(sb?.from('productos').update({ activo: false }).eq('id', id)); anotar('productos', id, 'cambiar', { activo: true }, { activo: false, nombre: p.nombre }); guardar();
}
/** Un conteo nuevo en borrador con todos los productos (cantidad vacía, costo de hoy). */
export function nuevoConteo(fecha) {
  if (!FECHA.test(fecha ?? '')) return { error: 'Pon la fecha del conteo.' };
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado.' };
  if (!productos().length) return { error: 'Primero agrega los productos que cuentas.' };
  if (conteos().some(c => c.fecha === fecha)) return { error: 'Ya hay un conteo de esa fecha.' };
  const c = { id: uuid(), fecha, estado: 'borrador', lineas: productos().map(p => ({ producto_id: p.id, nombre: p.nombre, unidad: p.unidad, cantidad: 0, costo: p.costo })) };
  (D.conteos ??= []).push(c); anotar('conteos', c.id, 'crear', null, { fecha });
  enSupabase(sb?.from('conteos').insert({ ...c, negocio_id: nid() })); guardar(); return { conteo: c };
}
export function contar(cid, productoId, { cantidad, costo }) {
  const c = conteos().find(x => x.id === cid); if (!c || c.estado !== 'borrador') return { error: 'Solo se cambia un conteo en borrador.' };
  const l = c.lineas.find(x => x.producto_id === productoId); if (!l) return { error: 'No está en el conteo.' };
  if (cantidad !== undefined) l.cantidad = Math.max(0, +cantidad || 0);
  if (costo !== undefined) l.costo = Math.max(0, +costo || 0);
  enSupabase(sb?.from('conteos').update({ lineas: c.lineas }).eq('id', cid)); guardar(); return { ok: true };
}
export function aprobarConteo(cid) {
  const c = conteos().find(x => x.id === cid); if (!c || c.estado !== 'borrador') return { error: 'Ese conteo ya está aprobado.' };
  if (mesCerrado(c.fecha)) return { error: 'Ese mes está cerrado.' };
  c.estado = 'aprobado'; c.aprobado_el = new Date().toISOString(); anotar('conteos', cid, 'cambiar', { estado: 'borrador' }, { estado: 'aprobado', fecha: c.fecha });
  // el costo contado queda como costo del producto para el próximo conteo
  for (const l of c.lineas) { const p = productos().find(x => x.id === l.producto_id); if (p && p.costo !== l.costo) { p.costo = l.costo; enSupabase(sb?.from('productos').update({ costo: l.costo }).eq('id', p.id)); } }
  enSupabase(sb?.from('conteos').update({ estado: 'aprobado' }).eq('id', cid)); guardar(); return { ok: true };
}
export function borrarConteo(cid) {
  const c = conteos().find(x => x.id === cid); if (!c || c.estado !== 'borrador') return { error: 'Solo se borra un borrador.' };
  D.conteos = (D.conteos ?? []).filter(x => x.id !== cid); anotar('conteos', cid, 'borrar', { fecha: c.fecha }, null);
  enSupabase(sb?.from('conteos').delete().eq('id', cid)); guardar(); return { ok: true };
}
export const anularConteo = (cid, motivo) => { const r = marcarAnulado(D?.conteos ?? [], 'conteos', cid, motivo); if (!r.error) guardar(); return r; };
