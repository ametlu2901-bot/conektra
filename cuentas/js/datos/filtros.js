// Enlaza Cuentas — datos: parte «filtros» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { TIPOS_BANCO, patronDe, patronesSinTipo, reglaDeFiltro, tipoFijo } from '../banco.js?v=815eb212';
import { banco } from './banco.js?v=869e5ef6';
import { D, centavos, enSupabase, escribir, guardar, memo, modo, nid, sb } from './base.js?v=869e5ef6';
import { reglas } from './conciliacion.js?v=869e5ef6';
// ------------------------------------------------------------------ tipos y filtros del banco (migración 027)
export { TIPOS_BANCO };
export const filtrosBanco = () => D?.filtros ?? [];
function mapaFiltros() { return memo('mapa-filtros', () => new Map(filtrosBanco().map(f => [`${f.sentido}|${f.patron}`, f]))); }
/** El tipo de un movimiento: { categoria, nombre } (el que se sabe solo, o el guardado para su patrón), o null. */
export function tipoDe(m) {
  const f = tipoFijo(m); if (f) return { categoria: f, nombre: TIPOS_BANCO[f].nombre };
  const g = mapaFiltros().get(`${m.monto > 0 ? 'entra' : 'sale'}|${patronDe(m.descripcion)}`);
  return g ? { categoria: g.categoria, nombre: g.nombre || TIPOS_BANCO[g.categoria]?.nombre || 'Otros' } : null;
}
/** Cuántos movimientos hay de cada tipo en una lista: [{ categoria, nombre, n, total }], los más numerosos primero; y los sin tipo. */
export function tiposDe(movs) {
  const por = new Map(); let sinTipo = 0;
  for (const m of movs) {
    const t = tipoDe(m); if (!t) { sinTipo++; continue; }
    const x = por.get(t.categoria) ?? por.set(t.categoria, { categoria: t.categoria, nombre: TIPOS_BANCO[t.categoria]?.nombre ?? t.nombre, n: 0, total: 0 }).get(t.categoria);
    x.n++; x.total = centavos(x.total + m.monto);
  }
  return { tipos: [...por.values()].sort((a, b) => b.n - a.n), sinTipo };
}
/** Los patrones de todo el banco que todavía no tienen tipo. */
export const patronesSinOrdenar = () => memo('sin-ordenar', () => patronesSinTipo(banco(), new Set(mapaFiltros().keys()), 2000));
/** «Ordenar con IA»: la IA básica le pone tipo a lo que no se reconoce solo, de a 200 patrones; se guardan como filtros. */
export async function ordenarConIA(alAvanzar = () => {}) {
  if (modo !== 'real') return { error: 'En la demostración no se usa la IA. Con tu cuenta, ordena tu banco con un clic.' };
  const P = patronesSinOrdenar(); if (!P.length) return { nuevos: 0 };
  let nuevos = 0;
  for (let i = 0; i < P.length; i += 200) {
    const lote = P.slice(i, i + 200);
    alAvanzar(i, P.length);
    const { data, error } = await sb.functions.invoke('cuadre-ordenar', { body: { negocio_id: nid(), patrones: lote } }).catch(e => ({ error: e }));
    if (error || data?.error) return { error: data?.error || 'No se pudo ordenar ahora. Inténtalo en un rato.', nuevos };
    const filas = (data?.filas ?? []).map(f => ({ patron: lote[f.i].texto, sentido: lote[f.i].sentido, categoria: f.categoria, nombre: f.nombre, palabra: f.palabra, origen: 'ia' }));
    if (!filas.length) continue;
    const r = await sb.from('banco_filtros').upsert(filas.map(f => ({ ...f, negocio_id: nid() })), { onConflict: 'negocio_id,patron,sentido' });
    if (r.error) return { error: 'No se pudieron guardar los filtros.', nuevos };
    const ya = mapaFiltros();
    for (const f of filas) { const k = `${f.sentido}|${f.patron}`; if (ya.has(k)) Object.assign(ya.get(k), f); else (D.filtros ??= []).push(f); }
    nuevos += filas.length; guardar();
    alAvanzar(Math.min(i + 200, P.length), P.length);
  }
  return { nuevos };
}
/** Cambiar el tipo de un patrón a mano (la persona manda sobre la IA). */
export async function ponerTipo(m, categoria, nombre = '') {
  if (!TIPOS_BANCO[categoria]) return { error: 'Ese tipo no existe.' };
  const f = { patron: patronDe(m.descripcion), sentido: m.monto > 0 ? 'entra' : 'sale', categoria, nombre: String(nombre).slice(0, 40), palabra: '', origen: 'persona' };
  const k = `${f.sentido}|${f.patron}`, ya = mapaFiltros().get(k);
  if (ya) Object.assign(ya, f); else (D.filtros ??= []).push(f);
  enSupabase(escribir('banco_filtros').upsert({ ...f, negocio_id: nid() }, { onConflict: 'negocio_id,patron,sentido' })); guardar();
  return { ok: true };
}
/** Las reglas que se pueden crear de los filtros (tipos que van a una cuenta fija), sin repetir las que ya existen. */
export function reglasDeFiltros() {
  const ya = new Set(reglas().map(r => `${r.sentido}|${String(r.contiene).toUpperCase()}`)), vistas = new Set();
  const cuantos = new Map(); for (const m of banco()) { const k = `${m.monto > 0 ? 'entra' : 'sale'}|${patronDe(m.descripcion)}`; cuantos.set(k, (cuantos.get(k) ?? 0) + 1); }
  return filtrosBanco().map(f => ({ f, r: reglaDeFiltro(f) })).filter(({ r }) => r && !ya.has(`${r.sentido}|${r.contiene}`) && !vistas.has(`${r.sentido}|${r.contiene}`) && vistas.add(`${r.sentido}|${r.contiene}`))
    .map(({ f, r }) => ({ ...r, n: cuantos.get(`${f.sentido}|${f.patron}`) ?? 0, tipo: TIPOS_BANCO[f.categoria].nombre })).sort((a, b) => b.n - a.n);
}
