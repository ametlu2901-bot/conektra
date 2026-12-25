// Enlaza Cuentas — datos: parte «plan» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { mes } from './ajustes.js?v=74f31f9b';
import { D, dia, modo, negocio, nid, rol, sb } from './base.js?v=74f31f9b';
import { equipo } from './libros.js?v=74f31f9b';
import { proveedores } from './proveedores.js?v=74f31f9b';
// ------------------------------------------------------------------ el asistente con IA (todos los planes: básica, intermedia o avanzada)
// prueba local con Claude de verdad: se pide con ?asistente=local y se recuerda en la pestaña (la demo limpia la dirección)
export const asistenteLocal = (() => { try { if (new URLSearchParams(location.search).get('asistente') === 'local') sessionStorage.setItem('cuadre-asistente-local', '1'); return sessionStorage.getItem('cuadre-asistente-local') === '1'; } catch (_) { return false; } })();
// ------------------------------------------------------------------ el plan del negocio y lo que trae
import { ORDEN_PLAN, PLANES } from '../planes.js?v=e263e3e5';   // precios, IA y preguntas de cada plan: un solo sitio (la misma copia que usa el servidor)
/** Qué plan hace falta para cada cosa (lo demás viene en todos). */
export const FUNCION_PLAN = { planilla: 'negocio', inventario: 'negocio', proveedores: 'negocio', credito: 'negocio', equipo: 'negocio' };
let planDemo = (() => { try { return sessionStorage.getItem('cuadre-plan-demo') || 'completo'; } catch (_) { return 'completo'; } })();
/** En la demostración se puede ver la app como la vería cada plan. */
export function verPlanDemo(p) { if (!ORDEN_PLAN.hasOwnProperty(p)) return; planDemo = p; try { sessionStorage.setItem('cuadre-plan-demo', p); } catch (_) {} }
/** esencial, negocio o completo. Sin plan guardado, esencial (los que ya tenían el asistente, completo). */
export const plan = () => modo !== 'real' ? planDemo
  : ORDEN_PLAN.hasOwnProperty(D?.negocio?.cuadre_plan) ? D.negocio.cuadre_plan : D?.negocio?.cuadre_asistente ? 'completo' : 'esencial';
/** ¿Puede usar Enlaza Cuentas? Tiene plan y no venció hace más de 3 días. En la demostración, siempre. */
export function habilitado() {
  if (modo !== 'real') return true;
  const n = D?.negocio; if (!n) return false;
  if (!n.cuadre_plan && !n.cuadre_asistente) return false;
  const ahora = Date.now();
  if (n.cuadre_pagado_hasta) return new Date(n.cuadre_pagado_hasta).getTime() + 3 * 864e5 > ahora;
  if (n.cuadre_prueba_hasta) return new Date(n.cuadre_prueba_hasta).getTime() > ahora;
  return true;
}
/** La prueba gratis vigente (fecha) o null. */
export const pruebaHasta = () => { const n = D?.negocio; return modo === 'real' && n?.cuadre_prueba_hasta && !n.cuadre_pagado_hasta && new Date(n.cuadre_prueba_hasta) > new Date() ? n.cuadre_prueba_hasta : null; };
/** ¿Falta el formulario de bienvenida? Solo el dueño, sin plan y sin perfil. */
export const faltaBienvenida = () => modo === 'real' && !!D?.negocio && rol() === 'dueno' && !D.negocio.cuadre_plan && !D.negocio.cuadre_asistente && D.perfil === null;
/** Formulario de bienvenida: guarda el perfil y empieza la prueba (si el negocio nunca tuvo una). */
export async function empezar(perfil) {
  const { data, error } = await sb.rpc('cuadre_empezar', { p_negocio: D.negocio.id, p_perfil: perfil });
  if (error) return error.message?.includes('dueño') ? error.message : 'No se pudo guardar. Inténtalo otra vez.';
  D.perfil = perfil;
  const { data: n } = await sb.from('negocios').select('cuadre_plan, cuadre_pagado_hasta, cuadre_prueba_hasta').eq('id', D.negocio.id).maybeSingle();
  if (n) Object.assign(D.negocio, n);
  return null;
}
export const pagadoHasta = () => D?.negocio?.cuadre_pagado_hasta ?? null;
/** El cobro de los planes (función cuadre-plan). En la demostración no se cobra. */
export async function cobro(accion, datos = {}) {
  if (modo !== 'real') return { demo: true };
  const { data, error } = await sb.functions.invoke('cuadre-plan', { body: { accion, negocio_id: nid(), ...datos } });
  if (error) { let m = ''; try { m = (await error.context.json()).error; } catch (_) {} return { error: m || 'No se pudo conectar. Inténtalo otra vez.' }; }
  return data;
}
/** Después de pagar, recargar el negocio para ver el plan nuevo. */
export async function recargarNegocio() {
  if (modo !== 'real' || !D?.negocio?.id) return;
  const { data } = await sb.from('negocios').select('cuadre_plan, cuadre_pagado_hasta').eq('id', D.negocio.id).maybeSingle();
  if (data) Object.assign(D.negocio, data);
}
/** ¿El plan del negocio trae esto? */
export const permite = f => ORDEN_PLAN[plan()] >= ORDEN_PLAN[FUNCION_PLAN[f] || 'esencial'];

/** El asistente viene en todos los planes. */
export const asistenteActivo = () => true;
/** Qué IA trae el plan del negocio (en la demostración, la de ejemplo). */
export const nivelIA = () => PLANES[plan()].ia.nombre;
/** Preguntas al asistente que trae cada plan: [al mes, al día] (los mismos números que usa el servidor). */
export const PREGUNTAS_PLAN = Object.fromEntries(Object.entries(PLANES).map(([k, p]) => [k, [p.ia.preguntasMes, p.ia.preguntasDia]]));
export const preguntasDelPlan = () => PREGUNTAS_PLAN[plan()] ?? PREGUNTAS_PLAN.esencial;
/** Cuántas preguntas lleva el negocio este mes y hoy y cuántos documentos leyó la IA este mes: { mes, dia, documentos }
    (o null en la demostración o sin la migración 028; documentos es null sin la 040). */
export async function preguntasUsadas() {
  if (modo !== 'real') return null;
  const { data, error } = await sb.rpc('cuadre_preguntas_usadas', { p_negocio: nid() });
  return error || !data ? null : { mes: Number(data.mes) || 0, dia: Number(data.dia) || 0, documentos: data.documentos == null ? null : Number(data.documentos) };
}
/** Una vuelta de la conversación con el asistente (función cuadre-asistente). En la demostración: { demo: true }. */
export async function pedirAsistente(mensajes, contexto = '') {
  if (modo !== 'real') {
    // prueba local con Claude de verdad (herramientas/asistente-local.ts sirve la demo y este camino); si no, el de ejemplo
    if (!asistenteLocal) return { demo: true };
    try { const r = await fetch('/__asistente', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mensajes, contexto }) }); return await r.json(); }
    catch (_) { return { error: 'No encontré la prueba local del asistente. ¿Está corriendo herramientas/asistente-local.ts?' }; }
  }
  const { data, error } = await sb.functions.invoke('cuadre-asistente', { body: { negocio_id: nid(), mensajes, contexto } });
  if (!error) return data ?? { error: 'Sin respuesta.' };
  try { return await error.context.json(); } catch (_) { return { error: 'No se pudo hablar con el asistente. Revisa tu conexión.' }; }
}
export const idNegocio = () => D?.negocio?.id ?? '';
