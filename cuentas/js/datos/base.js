// Enlaza Cuentas — datos: parte «base» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { claveCliente } from '../clientes.js?v=0077ac81';
import { SUPABASE } from '../config.js?v=1a6f00d3';
import { claveFijo } from '../fijos.js?v=7f1c5667';
import { calcularLinea, tasasCon, tasasParaFecha, totales as totalesPlanilla } from '../planilla.js?v=23f845ea';
import { revisar } from '../revision.js?v=969d5a54';
import { integraciones, mes } from './ajustes.js?v=5d875128';
import { banco } from './banco.js?v=5d875128';
import { bandeja, porRevisar, registrar } from './bandeja.js?v=5d875128';
import { QUIEN_DEMO, historial } from './catalogo.js?v=5d875128';
import { ejercicios, recordatorios, recurrentes } from './cierre.js?v=5d875128';
import { clientes, cobranzas } from './clientes.js?v=5d875128';
import { extractosDemo, reglas } from './conciliacion.js?v=5d875128';
import { activos, cuentasContables } from './impuestos.js?v=5d875128';
import { categorias } from './inicio.js?v=5d875128';
import { contar, conteos, productos } from './inventario.js?v=5d875128';
import { equipo } from './libros.js?v=5d875128';
import { llegadasDemo } from './llego.js?v=5d875128';
import { cierres, gastos, ventas } from './movimientos.js?v=5d875128';
import { notas } from './notas.js?v=5d875128';
import { empleados, planillas } from './planilla.js?v=5d875128';
import { fijosOcultos, pagos, porPagar, proveedores } from './proveedores.js?v=5d875128';
/* Enlaza Cuentas — datos y sesión (base: estado, sesión, carga y demostración).

   Mismo proyecto de Supabase y misma cuenta que el resto de Enlaza Studio: quien ya tiene su negocio en Enlaza entra
   con el mismo correo y ve su negocio. Los cobros pagados del sistema de canales (tabla cobros) cuentan como ventas.

   Modo demostración: datos de ejemplo en el navegador (localStorage). Modo real: tablas ventas, gastos,
   movimientos_banco e integraciones (supabase/migraciones/001-cuadre.sql). */

const CLAVE = 'enlaza-cuadre-demo-v23';
const SESION_DEMO = 'enlaza-cuadre-sesion';
export const DIA = 864e5;
const hace = d => new Date(Date.now() - d * DIA).toISOString();
export const dia = d => new Date(Date.now() - d * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Panama' });
const mesAtras = k => { const f = new Date(hoyPanama() + 'T12:00Z'); f.setUTCDate(1); f.setUTCMonth(f.getUTCMonth() - k); return f.toISOString().slice(0, 7); };
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 12));
// la fecha de hoy en Panamá (pedirla al sistema es lento: se guarda un minuto)
let hoyGuardado = { t: 0, v: '' };
export const hoyPanama = () => { const t = Date.now(); if (t - hoyGuardado.t > 60000) hoyGuardado = { t, v: new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }) }; return hoyGuardado.v; };

export let D = null, modo = 'demo', sb = null, usuario = null, alFallar = () => {};
export const enModoReal = () => modo === 'real';
export const hayConexion = () => !!(SUPABASE.url && SUPABASE.anonKey);
export const correoUsuario = () => usuario?.email ?? '';
export const negocio = () => D?.negocio ?? { nombre: '' };
export function cuandoFalle(fn) { alFallar = fn; }
export let version = 0;
const memoria = new Map();
/** Un cálculo caro (el libro, los saldos…) se hace una vez por versión de los datos, no en cada pantalla. */
export function memo(clave, fn) {
  const k = `${clave}|${version}|${hoyPanama()}`;
  if (!memoria.has(k)) { if (memoria.size > 200) memoria.clear(); memoria.set(k, fn()); }
  return memoria.get(k);
}
const cambio = () => { version++; };
export const guardar = () => { cambio(); if (modo !== 'demo' || D?.__local) return; try { localStorage.setItem(claveDemo(D.negocio.id), JSON.stringify(D)); } catch (_) { /* sin almacenamiento */ } };
/** Guarda en Supabase sin hacer esperar a la pantalla; si falla, avisa. */
const pendientes = new Set();
let fallidos = 0, alGuardar = () => {};
/** Cómo va el guardado: { guardando, fallidos }. La pantalla lo muestra y ofrece recargar si algo no se guardó. */
export const estadoGuardado = () => ({ guardando: pendientes.size + (programada ? 1 : 0), fallidos });
export function cuandoGuarde(fn) { alGuardar = fn; }
// qué se estaba guardando (por la tabla) y por qué falló, para que el aviso lo diga en vez de «el último cambio»
const NOMBRE_TABLA = { ventas: 'la venta', gastos: 'el gasto', movimientos_banco: 'el movimiento del banco', asientos: 'el asiento', planillas: 'la planilla', empleados: 'el empleado', productos: 'el producto', conteos: 'el conteo', pagos_proveedor: 'el pago', cobranzas: 'el cobro', notas_credito: 'la nota de crédito', activos_fijos: 'el activo', cierres: 'el cierre del mes', cuentas_bancarias: 'la cuenta bancaria', reglas_banco: 'la regla', extractos_banco: 'los saldos del extracto', negocios: 'los ajustes', bandeja: 'el documento', cuadre_remitentes: 'el remitente', banco_filtros: 'el tipo del movimiento', estados_plataforma: 'la liquidación', clientes: 'el cliente', proveedores: 'el proveedor', categorias_gasto: 'la categoría', cuentas_contables: 'la cuenta contable', asientos_recurrentes: 'el asiento que se repite', recordatorios: 'el recordatorio', contadores: 'el acceso del equipo', invitaciones_contador: 'la invitación' };
const tablaDe = p => { try { return p?.tabla || String(new URL(p.url).pathname).split('/').pop() || ''; } catch (_) { return ''; } };   // supabase-js guarda la URL; el cliente de pruebas, la tabla
const motivoDe = e => { const m = String(e?.message ?? e ?? ''); return /row-level security/i.test(m) ? 'tu rol no puede hacer este cambio' : /duplicate key/i.test(m) ? 'ya existe uno igual' : /failed to fetch|network/i.test(m) ? 'no hubo conexión' : m.replace(/\s+/g, ' ').replace(/\.+$/, '').slice(0, 160); };
// Lo que una misma acción escribe en la contabilidad va junto (migración 045): un pago y el movimiento del banco que lo
// cuadra son una sola transacción; si falla o se corta el internet, no queda uno sin el otro. Lo demás (fichas,
// remitentes, ajustes) se guarda aparte: si falla, no tiene por qué echar atrás una factura.
const JUNTAS = new Set(['ventas', 'gastos', 'movimientos_banco', 'pagos_proveedor', 'cobranzas', 'notas_credito', 'asientos', 'activos_fijos', 'cierres', 'ejercicios', 'planillas', 'empleados', 'conteos', 'productos', 'bandeja', 'cuentas_bancarias', 'extractos_banco', 'cuentas_contables']);
let accion = [], programada = false, sinTodo = false;   // lo que escribió la acción en curso
/** Anota una escritura (mismos nombres que supabase-js); enSupabase la manda al terminar la acción. */
export function escribir(tabla) {
  const paso = { tabla, op: '', datos: null, conflicto: '', filtros: [] };
  const copia = d => JSON.parse(JSON.stringify(d));   // como quedó ahora, no como esté cuando le toque salir
  const q = {
    paso,
    insert(d) { paso.op = 'insert'; paso.datos = copia(d); return q; },
    update(d) { paso.op = 'update'; paso.datos = copia(d); return q; },
    upsert(d, o) { paso.op = 'upsert'; paso.datos = copia(d); paso.conflicto = o?.onConflict ?? ''; return q; },
    delete() { paso.op = 'delete'; return q; },
    eq(c, v) { paso.filtros.push([c, 'eq', v]); return q; },
    in(c, v) { paso.filtros.push([c, 'in', copia(v)]); return q; },
  };
  return q;
}
function consulta(p) {
  let q = sb.from(p.tabla);
  q = p.op === 'insert' ? q.insert(p.datos) : p.op === 'update' ? q.update(p.datos) : p.op === 'upsert' ? q.upsert(p.datos, p.conflicto ? { onConflict: p.conflicto } : undefined) : q.delete();
  for (const [c, o, v] of p.filtros) q = q[o](c, v);
  return q;
}
const sinRed = () => typeof navigator !== 'undefined' && navigator.onLine === false;
function fallo(e, que, junto = false) {
  console.error('[cuadre]', e); fallidos++;
  const por = motivoDe(e);
  alFallar(junto && (sinRed() || por === 'no hubo conexión') ? 'Se cortó la conexión mientras se guardaba. Ese cambio no quedó a medias: recarga la página para ver si entró.'
    : sinRed() ? 'Sin internet: el último cambio no se guardó.'
    : `No se guardó ${junto ? 'nada de este cambio' : que ?? 'el último cambio'}${por ? `: ${por}` : ''}. Recarga la página para ver lo que quedó.`);
}
export function enSupabase(p) {
  cambio();
  if (!p || modo !== 'real') return;
  if (p.paso) { accion.push(p.paso); programar(); return; }
  seguirGuardado(p, NOMBRE_TABLA[tablaDe(p)]);
}
function seguirGuardado(p, que, junto = false) {
  const t = Promise.resolve(p).then(r => { if (r?.error) fallo(r.error, que, junto); }).catch(e => fallo(e, que, junto)).finally(() => { pendientes.delete(t); alGuardar(estadoGuardado()); });
  pendientes.add(t); alGuardar(estadoGuardado());
}
function programar() {
  if (programada) return;
  programada = true; setTimeout(despachar, 0); alGuardar(estadoGuardado());
}
/** Al terminar la acción: lo anotado sale en orden, después de lo que todavía se está guardando. */
function despachar() {
  if (!programada) return;
  programada = false;
  const pasos = accion, cuadres = [...bancoAccion.values()]; accion = []; bancoAccion = new Map();
  for (const p of pasos.filter(p => !JUNTAS.has(p.tabla))) enviar([p], []);
  const juntas = pasos.filter(p => JUNTAS.has(p.tabla));
  if (juntas.length && (juntas.length > 1 || cuadres.length)) { for (const f of cuadres) colaBanco.delete(f.id); return enviar(juntas, cuadres); }
  if (juntas.length) enviar(juntas, []);
  for (const f of cuadres) colaBanco.set(f.id, f);
  vaciarBanco();
  alGuardar(estadoGuardado());
}
function enviar(pasos, cuadres) {
  const antes = [...pendientes], junto = pasos.length > 1 || cuadres.length > 0;
  seguirGuardado(Promise.allSettled(antes).then(() => junto ? guardarJunto(pasos, cuadres) : consulta(pasos[0])), NOMBRE_TABLA[pasos[0].tabla], junto);
}
async function guardarJunto(pasos, cuadres) {
  if (!sinTodo) {
    const r = await sb.rpc('cuadre_guardar_todo', { p_pasos: pasos, p_banco: cuadres });
    if (!r?.error || !faltaFuncion(r.error, 'cuadre_guardar_todo')) return r;
    sinTodo = true;   // la base todavía no tiene la 045
  }
  for (const p of pasos) { const r = await consulta(p); if (r?.error) return r; }   // en orden, y se para en lo primero que falle
  const malos = await guardarLoteBanco(cuadres);
  return malos ? { error: { message: 'no se guardó el cuadre del banco' } } : { error: null };
}
/** Guarda ajustes del negocio (ITBMS, tasas, emisor…). La función comprueba que seas el dueño o el contador (migración 041). */
export function guardarAjustes(cambios) { enSupabase(sb?.rpc('cuadre_guardar_ajustes', { p_negocio: nid(), p_cambios: cambios })); }
// ------------------------------------------------------------------ errores del navegador (migración 037)
// Un error de JavaScript se reporta para que Enlaza lo vea (ruta, mensaje, versión de la app y navegador; nada del negocio).
// Solo con la cuenta real; como mucho 5 por sesión y sin repetir el mismo mensaje; si no se puede, no pasa nada.
const VERSION_APP = (() => { try { return new URL(import.meta.url).searchParams.get('v') || 'local'; } catch (_) { return ''; } })();
let reportados = 0; const yaReportados = new Set();
export function reportarError({ ruta = '', mensaje = '', detalle = '' } = {}) {
  mensaje = String(mensaje || '').slice(0, 500);
  if (modo !== 'real' || !sb || !usuario || !mensaje || reportados >= 5 || yaReportados.has(mensaje)) return;
  reportados++; yaReportados.add(mensaje);
  try {
    sb.from('cuadre_errores').insert({ negocio_id: D?.negocio?.id ?? null, ruta: String(ruta || '').slice(0, 80), mensaje, detalle: String(detalle || '').slice(0, 2000), version: VERSION_APP.slice(0, 40), navegador: String(navigator.userAgent || '').slice(0, 200) })
      .then(() => {}, () => {});
  } catch (_) { /* reportar nunca rompe nada */ }
}

// ------------------------------------------------------------------ cuadres del banco, en lotes
// «Cuadrar solos», las reglas o aplicar sugerencias cambian cientos o miles de movimientos de una vez. Un update por
// movimiento, todos en paralelo, hacía que Supabase cortara una parte (se perdían ~440 de 1,940). Ahora cada cambio solo
// anota cómo quedó el movimiento; al terminar lo que está haciendo la pantalla, se mandan en lotes de 300 (uno tras otro,
// con reintento). Si algo no se guarda, se avisa cuántos exactamente.
const LOTE_BANCO = 300, colaBanco = new Map();   // id → cómo quedó (el último cambio manda)
let vaciandoBanco = false, loteFallidos = 0, loteTotal = 0, bancoAccion = new Map();   // los de la acción en curso
const espera = ms => new Promise(r => setTimeout(r, ms));
const filaBanco = m => ({ id: m.id, cuadra_tipo: m.cuadra_tipo ?? null, cuadra_id: m.cuadra_id ?? null, contra_cuenta: m.contra_cuenta ?? null, partes: m.partes ?? null, regla_id: m.regla_id ?? null });
/** Anota cómo quedó el cuadre de un movimiento, para guardarlo en el próximo lote. */
export function guardarCuadreBanco(m) {
  cambio();
  if (modo !== 'real' || !sb || !m?.id) return;
  bancoAccion.set(m.id, filaBanco(m));
  programar();
}
function vaciarBanco() {
  if (vaciandoBanco || !colaBanco.size) return;
  vaciandoBanco = true; loteFallidos = 0; loteTotal = 0;
  const antes = [...pendientes];   // lo que ya se estaba guardando (los movimientos recién importados) va primero
  const t = (async () => {
    await Promise.allSettled(antes);
    while (colaBanco.size) {
      const filas = [...colaBanco.values()].slice(0, LOTE_BANCO); for (const f of filas) colaBanco.delete(f.id);
      loteTotal += filas.length;
      loteFallidos += await guardarLoteBanco(filas);
      alGuardar(estadoGuardado());
    }
  })().catch(e => { console.error('[cuadre]', e); }).finally(() => {
    vaciandoBanco = false; pendientes.delete(t);
    if (loteFallidos) {
      fallidos += loteFallidos;
      alFallar(`No se guardaron ${loteFallidos.toLocaleString('en-US')} de ${loteTotal.toLocaleString('en-US')} cambios del banco. Vuelve a cargar para ver lo que quedó.`);
    }
    alGuardar(estadoGuardado());
    if (colaBanco.size) vaciarBanco();
  });
  pendientes.add(t); alGuardar(estadoGuardado());
}
const errorPasajero = e => !e?.code || e.code === '57014' || /fetch|network|timeout|tiempo|503|502|504|429/i.test(String(e?.message ?? e));
const faltaFuncion = (e, nombre) => e?.code === 'PGRST202' || String(e?.message ?? '').includes(nombre) && /not find|does not exist|no existe/i.test(String(e?.message ?? ''));
/** Guarda un lote; devuelve cuántos movimientos NO quedaron guardados. Reintenta lo pasajero y parte en dos lo que falla. */
async function guardarLoteBanco(filas, intento = 0) {
  if (!filas.length) return 0;
  let r; try { r = await sb.rpc('cuadre_guardar_banco', { p_filas: filas }); } catch (e) { r = { error: e }; }
  if (!r?.error) { const ok = new Set(r.data ?? []); return filas.filter(f => !ok.has(f.id)).length; }
  if (faltaFuncion(r.error, 'cuadre_guardar_banco')) return guardarUnoPorUno(filas);   // la base todavía no tiene la función: de a pocos
  if (errorPasajero(r.error) && intento < 2) { await espera(700 * (intento + 1)); return guardarLoteBanco(filas, intento + 1); }
  if (filas.length > 1) { const k = Math.ceil(filas.length / 2); return (await guardarLoteBanco(filas.slice(0, k))) + (await guardarLoteBanco(filas.slice(k))); }
  console.error('[cuadre] no se guardó el movimiento', filas[0].id, r.error); return 1;
}
async function guardarUnoPorUno(filas) {
  let malos = 0;
  for (let i = 0; i < filas.length; i += 5) {
    const r = await Promise.all(filas.slice(i, i + 5).map(({ id, ...x }) => Promise.resolve(sb.from('movimientos_banco').update(x).eq('id', id)).then(y => !y?.error, () => false)));
    malos += r.filter(ok => !ok).length;
  }
  return malos;
}

/** Vuelve a cargar todo desde la base (después de un error de guardado, para ver lo que de verdad quedó). */
export async function recargar() {
  if (modo !== 'real') return true;
  await guardadoListo(); const antes = fallidos; fallidos = 0;
  const r = await cargarReal(); if (r !== true) fallidos = antes; alGuardar(estadoGuardado()); return r === true;
}
/** Espera a que terminen los guardados en curso (antes de salir, y en las pruebas). */
export async function guardadoListo() { while (pendientes.size || programada || colaBanco.size) { despachar(); if (colaBanco.size && !vaciandoBanco) vaciarBanco(); await Promise.all([...pendientes]); } }
/** Solo para las pruebas (supabase/pruebas/app-real.test.ts): conecta un cliente de prueba y carga el negocio. */
export async function _conectarPrueba(cliente, user) { sb = cliente; usuario = user; D = null; sinTodo = false; return cargarReal(); }
export const nid = () => D.negocio.id;
export const num = v => Number(v ?? 0);
export const centavos = n => { n = Number(n); return Number.isFinite(n) ? Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100 : 0; };
export const dineroTexto = n => (n < 0 ? '−' : '') + '$' + Math.abs(Number(n || 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ------------------------------------------------------------------ sesión (igual que en el resto de Enlaza)
export async function cliente() {
  if (sb) return sb;
  // supabase-js 2.45.4 guardado en vendor/ (no se carga de otro sitio): define window.supabase
  if (!globalThis.supabase?.createClient) await new Promise((ok, mal) => { const t = document.createElement('script'); t.src = 'vendor/supabase/supabase.js?v=2.45.4'; t.onload = ok; t.onerror = () => mal(new Error('sin-cdn')); document.head.append(t); });
  const { createClient } = globalThis.supabase;
  sb = createClient(SUPABASE.url, SUPABASE.anonKey, { auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true } });
  return sb;
}
const marcaDemo = () => { try { return localStorage.getItem(SESION_DEMO) === '1' || sessionStorage.getItem(SESION_DEMO) === '1'; } catch (_) { return false; } };
const ponerMarcaDemo = si => { try { if (si) localStorage.setItem(SESION_DEMO, '1'); else { localStorage.removeItem(SESION_DEMO); sessionStorage.removeItem(SESION_DEMO); } } catch (_) {} };
export let errorDelEnlace = '';

/** 'demo' | 'real' | 'sin-negocio' | 'fuera' | 'sin-cdn' | 'error' */
export async function iniciar() {
  // solo en esta computadora (localhost): ?datos=archivo.json abre la app con esos datos, sin guardarlos (para probar con un respaldo)
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('datos');
  if (local) { const ok = await cargarLocal(local); if (ok) return 'demo'; }
  if (location.hash === '#demo') { ponerMarcaDemo(true); history.replaceState(null, '', location.pathname + '#/resumen'); }
  // «Explorar con datos de ejemplo»: la demostración dura lo que dure esa pestaña y no toca la sesión de las demás
  if (location.hash === '#ejemplo') { try { sessionStorage.setItem(SESION_DEMO, '1'); } catch (_) {} history.replaceState(null, '', location.pathname + '#/resumen'); }
  const url = new URLSearchParams(location.hash.slice(1) + '&' + location.search.slice(1));
  if (url.get('error') || url.get('error_code')) { errorDelEnlace = 'No se pudo entrar con ese enlace. Inténtalo otra vez.'; history.replaceState(null, '', location.pathname); }
  const vieneDeVuelta = location.hash.includes('access_token=');
  if (vieneDeVuelta) ponerMarcaDemo(false);
  if (marcaDemo()) { cargarDemo(); return 'demo'; }
  if (!hayConexion()) return 'fuera';
  let s; try { s = await cliente(); } catch (e) { console.error('[cuadre] sin Supabase', e); return 'sin-cdn'; }
  const { data: { session } } = await s.auth.getSession();
  if (vieneDeVuelta) history.replaceState(null, '', location.pathname);
  if (!session) return 'fuera';
  usuario = session.user;
  const r = await despuesDeEntrar();
  return r === 'codigo' ? 'codigo' : r === 'error' ? 'error' : r ? 'real' : 'sin-negocio';
}
// ------------------------------------------------------------------ verificación en dos pasos (app de códigos)
// Si la persona la activó, después de la contraseña (o de Google) se pide el código de 6 números de su app.
// La base lo exige también (migración 006: sin el código no ve nada), así que no depende solo de esta pantalla.
export async function faltaSegundoPaso() {
  if (!sb) return false;
  const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  return data?.nextLevel === 'aal2' && data?.currentLevel !== 'aal2';
}
async function despuesDeEntrar() { return (await faltaSegundoPaso()) ? 'codigo' : cargarReal(); }
export async function verificarSegundoPaso(codigo) {
  const code = String(codigo ?? '').replace(/\D/g, '');
  if (code.length !== 6) return { error: 'El código tiene 6 números.' };
  const { data } = await sb.auth.mfa.listFactors();
  const factor = data?.totp?.find(f => f.status === 'verified');
  if (!factor) return { error: 'No encontramos tu verificación en dos pasos.' };
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return { error: error.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'Ese código no es correcto. Mira tu app otra vez.' };
  const r = await cargarReal(); return r === 'error' ? { error: 'No se pudo cargar tu negocio.' } : { estado: r ? 'real' : 'sin-negocio' };
}
/** Las apps de códigos ya activadas en esta cuenta. */
export async function dosPasos() {
  if (modo !== 'real') return [];
  const { data } = await sb.auth.mfa.listFactors();
  return (data?.totp ?? []).filter(f => f.status === 'verified');
}
/** Empieza a activar: devuelve el código QR para escanear con la app (Google Authenticator, Microsoft Authenticator…). */
export async function empezarDosPasos() {
  if (modo !== 'real') return { error: 'Con tu cuenta puedes activarla. En la demostración no.' };
  const { data: hay } = await sb.auth.mfa.listFactors();
  for (const f of (hay?.all ?? []).filter(f => f.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });   // intentos a medias
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Enlaza Cuentas ${new Date().toISOString().slice(0, 16)}` });
  if (error) return { error: 'No se pudo empezar. Inténtalo otra vez.' };
  return { id: data.id, qr: data.totp.qr_code, secreto: data.totp.secret };
}
export async function confirmarDosPasos(id, codigo) {
  const code = String(codigo ?? '').replace(/\D/g, '');
  if (code.length !== 6) return 'El código tiene 6 números.';
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: id, code });
  return error ? 'Ese código no es correcto. Mira la app otra vez.' : null;
}
export async function quitarDosPasos(id) {
  const { error } = await sb.auth.mfa.unenroll({ factorId: id });
  return error ? 'Para quitarla, sal y vuelve a entrar con tu código.' : null;
}
export async function entrarDemo() { ponerMarcaDemo(true); cargarDemo(); }
const MUCHOS = 'Se enviaron muchos correos seguidos. Espera unos minutos y vuelve a intentarlo.';
export async function entrarConClave(correo, clave) {
  const s = await cliente();
  const { data, error } = await s.auth.signInWithPassword({ email: correo, password: clave });
  if (error || !data.session) return { error: error && !error.status ? 'No hay conexión. Revisa tu internet e inténtalo otra vez.' : error?.status === 429 ? 'Demasiados intentos. Espera un minuto.' : error?.status >= 500 ? 'El servidor no respondió. Inténtalo en un momento.' : 'Correo o contraseña incorrectos.' };
  ponerMarcaDemo(false); usuario = data.session.user;
  const r = await despuesDeEntrar(); if (r === 'codigo') return { estado: 'codigo' };
  return r === 'error' ? { error: 'No se pudo cargar tu negocio. Revisa tu conexión.' } : { estado: r ? 'real' : 'sin-negocio' };
}
export async function enviarCodigo(correo, { soloCuentaQueExiste = false } = {}) {
  const s = await cliente();
  const { error } = await s.auth.signInWithOtp({ email: correo, ...(soloCuentaQueExiste ? { options: { shouldCreateUser: false } } : {}) });
  return error ? (error.status === 429 ? MUCHOS : 'No se pudo enviar el código. Revisa el correo.') : null;
}
export const LARGO_CODIGO = 8;
export async function verificarCodigo(correo, codigo, tipo) {
  const token = String(codigo ?? '').replace(/\D/g, '');
  if (token.length !== LARGO_CODIGO) return { error: `El código tiene ${LARGO_CODIGO} números.` };
  const s = await cliente();
  const { data, error } = await s.auth.verifyOtp({ email: correo, token, type: tipo });
  if (error || !data?.session) return { error: error?.status === 429 ? 'Demasiados intentos. Espera unos minutos.' : 'Ese código no es correcto o ya venció.' };
  ponerMarcaDemo(false); usuario = data.session.user;
  const r = await despuesDeEntrar(); if (r === 'codigo') return { estado: 'codigo' };
  if (r === 'error') return { error: 'No se pudo cargar tu negocio. Revisa tu conexión.' };
  if (r) return { estado: 'real' };
  const meta = usuario.user_metadata || {};
  if (meta.negocio) return (await crearNegocio(meta.negocio, meta.dueno || '')) ? { estado: 'sin-negocio' } : { estado: 'real' };
  return { estado: 'sin-negocio' };
}
export async function crearCuenta({ correo, clave, negocio: nombre, dueno }) {
  const s = await cliente();
  const { data, error } = await s.auth.signUp({ email: correo, password: clave, options: { data: { negocio: nombre, dueno } } });
  if (error) {
    const m = String(error.message || '');
    if (/already registered|already exists/i.test(m)) return { error: 'Ya hay una cuenta de Enlaza con ese correo. Entra con tu contraseña.' };
    if (/password/i.test(m)) return { error: 'La contraseña debe tener al menos 8 caracteres.' };
    return { error: error.status === 429 ? 'Demasiados intentos seguidos. Espera unos minutos.' : 'No se pudo crear la cuenta.' };
  }
  if (!data.session) return { confirmar: true };
  ponerMarcaDemo(false); usuario = data.session.user;
  const e = await crearNegocio(nombre, dueno); return e ? { error: e } : { estado: 'real' };
}
export async function ponerClaveNueva(clave) {
  if (modo !== 'real') return 'En la demostración no hay contraseña.';
  const { error } = await sb.auth.updateUser({ password: clave });
  if (!error) return null;
  const c = `${error.code ?? ''} ${error.message ?? ''}`;
  if (/reauthentication|nonce/i.test(c)) return 'Por seguridad, sal y vuelve a entrar con «¿Olvidaste tu contraseña?» y ponla ahí.';
  if (/same_password|different from the old/i.test(c)) return 'Es la misma contraseña que ya tienes.';
  if (/weak|at least|characters/i.test(c)) return 'Esa contraseña es muy fácil: usa al menos 8 caracteres, mejor con letras y números.';
  return 'No se pudo cambiar la contraseña. Inténtalo otra vez.';
}
let googleActivo = null;
export async function googleDisponible() {
  if (!hayConexion()) return false;
  googleActivo ??= fetch(`${SUPABASE.url}/auth/v1/settings`, { headers: { apikey: SUPABASE.anonKey } }).then(r => r.json()).then(d => d?.external?.google === true).catch(() => false);
  return googleActivo;
}
export async function entrarConGoogle() {
  const s = await cliente();
  ponerMarcaDemo(false);
  const { error } = await s.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
  return error ? 'No se pudo abrir Google. Inténtalo otra vez.' : null;
}
export async function crearNegocio(nombre, dueno) {
  nombre = String(nombre ?? '').trim(); if (!nombre) return 'Escribe el nombre de tu negocio.';
  const { error } = await sb.rpc('crear_negocio', { p_nombre: nombre, p_dueno: String(dueno ?? '').trim() });
  if (error) return error.message || 'No se pudo crear el negocio.';
  return (await cargarReal()) === true ? null : 'No se pudo cargar el negocio.';
}
export async function salir() {
  ponerMarcaDemo(false);
  try { if (canal) await sb.removeChannel(canal); canal = null; if (sb) await sb.auth.signOut(); } catch (e) { console.error('[cuadre] salir', e); }
  usuario = null; D = null; modo = 'demo'; cambio();
}

// ------------------------------------------------------------------ carga
/** Trae una tabla entera de a 1.000 filas: la primera página sola y, si hay más, de a 4 páginas a la vez (en orden).
    Con la migración 026 cada página tarda ~0,3 s; sin ella tardaban ~3 s y en paralelo Supabase las cortaba a los 8 s. */
async function traerTodo(consulta) {
  const primera = await consulta(0, 999);
  if (primera.error) return { error: primera.error };
  const filas = [...primera.data];
  if (primera.data.length < 1000) return { data: filas };
  for (let desde = 1000; ; desde += 4000) {
    const lotes = await Promise.all(Array.from({ length: 4 }, (_, k) => consulta(desde + k * 1000, desde + k * 1000 + 999)));
    for (const r of lotes) { if (r.error) return { error: r.error }; filas.push(...r.data); }
    if (lotes.some(r => r.data.length < 1000)) return { data: filas };
  }
}
const ELEGIDO = 'enlaza-cuadre-negocio';
// lo que todavía no existe en la base (una migración sin aplicar) no es un fallo de carga
const noExiste = e => ['42P01', 'PGRST205', 'PGRST202', '42883'].includes(e?.code);
/** Los negocios que puede abrir (propios y los que lleva como contador) y el elegido, con todos sus datos. */
async function cargarReal(intento = 0) {
  // las invitaciones a su correo como contador se aceptan solas al entrar (migración 002; sin ella, se sigue)
  await sb.rpc('aceptar_invitaciones_contador').then(() => {}, () => {});
  let lista = [];
  const r = await sb.rpc('cuadre_negocios');
  if (!r.error) lista = r.data ?? [];
  else {   // sin la migración 002: solo los negocios propios
    const { data: m, error: em } = await sb.from('miembros').select('negocio_id, rol').eq('user_id', usuario.id);
    if (em) { console.error('[cuadre]', em); return 'error'; }
    const { data: ns } = await sb.from('negocios').select('id, nombre').in('id', (m ?? []).map(x => x.negocio_id));
    lista = (ns ?? []).map(x => ({ ...x, rol: m.find(y => y.negocio_id === x.id)?.rol ?? 'dueno' }));
  }
  if (!lista.length) return false;
  let elegido = null; try { elegido = localStorage.getItem(ELEGIDO); } catch (_) {}
  const actual = lista.find(x => x.id === elegido) ?? lista.find(x => x.rol !== 'contador') ?? lista[0];
  // un correo de facturas que se quedó a medio leer se anota en la Bandeja (migración 047; sin ella, se sigue)
  if (['dueno', 'contador'].includes(actual.rol)) sb.rpc('cuadre_correos_colgados', { p_negocio: actual.id }).then(() => {}, () => {});
  const n = actual.id;
  // migración 041: por función, para que también lo reciban el contador y el equipo (no son «miembros»); sin ella, leyendo la tabla
  const mio = await sb.rpc('cuadre_mi_negocio', { p_negocio: n });
  let neg = !mio.error && mio.data ? { data: mio.data } : await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente, tasas_planilla, cuadre_asistente, cuadre_plan, cuadre_pagado_hasta, cuadre_prueba_hasta, cuadre_resumen_semanal, fe_emisor, comision_en_deposito').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente, tasas_planilla, cuadre_asistente, cuadre_plan, cuadre_pagado_hasta, cuadre_prueba_hasta, cuadre_resumen_semanal, fe_emisor').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente, tasas_planilla, cuadre_asistente, cuadre_plan, cuadre_pagado_hasta, cuadre_prueba_hasta, cuadre_resumen_semanal').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente, tasas_planilla, cuadre_asistente, cuadre_plan, cuadre_pagado_hasta, cuadre_prueba_hasta').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente, tasas_planilla, cuadre_asistente, cuadre_plan, cuadre_pagado_hasta').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente, tasas_planilla, cuadre_asistente, cuadre_plan').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente, tasas_planilla, cuadre_asistente').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente, tasas_planilla').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms').eq('id', n).maybeSingle();
  if (neg.error) neg = await sb.from('negocios').select('id, nombre, dueno').eq('id', n).maybeSingle();
  const perfil = await sb.from('cuadre_perfiles').select('negocio_id').eq('negocio_id', n).maybeSingle();
  const perfilCargado = perfil.error ? undefined : (perfil.data ?? null);
  const [ven, gas, mov, cob, int, asi, cie, ban, buz, ocu, pag, prv, cta, ext, reg, cbz, cli, ccc, act, cat, nts, eje, rec, rcd, emp, pla, pro, cnt, fil, fac, est, rem] = await Promise.all([
    traerTodo((a, b) => sb.from('ventas').select('*').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    traerTodo((a, b) => sb.from('gastos').select('*').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    traerTodo((a, b) => sb.from('movimientos_banco').select('*').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    // los cobros pagados de Enlaza canales (también para el contador, sin abrirle clientes ni chats)
    sb.rpc('cuadre_cobros', { p_negocio: n }),
    sb.from('integraciones').select('id, sistema, nombre, estado, nota, ultima_sincronizacion, creado').eq('negocio_id', n).order('creado'),
    traerTodo((a, b) => sb.from('asientos').select('id, fecha, descripcion, lineas').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    sb.from('cierres').select('*').eq('negocio_id', n),
    sb.from('bandeja').select('*').eq('negocio_id', n).order('recibido', { ascending: false }).limit(300),
    ['dueno', 'contador'].includes(actual.rol) ? sb.rpc('cuadre_buzon', { p_negocio: n }) : Promise.resolve({ data: '', error: null }),   // el correo de facturas lo ve el dueño o el contador
    sb.from('gastos_fijos_ocultos').select('clave, proveedor').eq('negocio_id', n),
    traerTodo((a, b) => sb.from('pagos_proveedor').select('*').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    sb.from('proveedores').select('*').eq('negocio_id', n),
    sb.from('cuentas_bancarias').select('*').eq('negocio_id', n).order('cuenta_contable'),
    sb.from('extractos_banco').select('*').eq('negocio_id', n),
    sb.from('reglas_banco').select('*').eq('negocio_id', n).order('creado'),
    traerTodo((a, b) => sb.from('cobranzas').select('*').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    sb.from('clientes').select('*').eq('negocio_id', n),
    sb.from('cuentas_contables').select('*').eq('negocio_id', n).order('codigo'),
    sb.from('activos_fijos').select('*').eq('negocio_id', n).order('fecha'),
    sb.from('categorias_gasto').select('*').eq('negocio_id', n).order('nombre'),
    traerTodo((a, b) => sb.from('notas_credito').select('*').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    sb.from('ejercicios').select('*').eq('negocio_id', n),
    sb.from('asientos_recurrentes').select('*').eq('negocio_id', n).order('creado'),
    sb.from('recordatorios').select('*').eq('negocio_id', n).order('creado'),
    sb.from('empleados').select('*').eq('negocio_id', n).order('nombre'),
    sb.from('planillas').select('*').eq('negocio_id', n).order('fecha'),
    sb.from('productos').select('*').eq('negocio_id', n).order('nombre'),
    sb.from('conteos').select('*').eq('negocio_id', n).order('fecha'),
    traerTodo((a, b) => sb.from('banco_filtros').select('patron, sentido, categoria, nombre, palabra, origen').eq('negocio_id', n).order('patron').order('sentido').range(a, b)),
    sb.from('facturas_electronicas').select('id, venta_id, punto, numero, estado, cufe, proveedor, total, itbms, receptor, error, creado').eq('negocio_id', n).order('creado'),
    sb.from('estados_plataforma').select('*').eq('negocio_id', n).order('desde'),   // migración 033; sin ella, ninguno
    sb.from('cuadre_remitentes').select('correo, nombre').eq('negocio_id', n).order('correo'),   // migración 034; sin ella, ninguno
  ]);
  // el código de Gmail para confirmar el reenvío (migración 005; sin ella, nada)
  const conf = await sb.from('cuadre_buzones').select('confirmacion_codigo, confirmacion_cuenta, confirmacion_el').eq('negocio_id', n).maybeSingle();
  // Si no llegó algo de lo que salen las cifras, no se muestran: sin los pagos, una factura pagada parece deuda y
  // se podría pagar dos veces (S4). Se intenta otra vez y, si sigue, «No se pudo cargar».
  const faltan = Object.entries({ negocio: neg, ventas: ven, gastos: gas, banco: mov, cobros: cbz, pagos: pag, notas: nts, canales: cob, asientos: asi, cierres: cie, cuentas: cta, extractos: ext,
    catalogo: ccc, activos: act, categorias: cat, ejercicios: eje, recurrentes: rec, empleados: emp, planillas: pla, productos: pro, conteos: cnt, facturas: fac })
    .filter(([, r]) => r.error && !noExiste(r.error));
  if (faltan.length) {
    console.error('[cuadre] no cargó', faltan.map(([k, r]) => `${k}: ${r.error.message}`));
    if (intento) return 'error';
    await espera(900); return cargarReal(1);
  }
  D = {
    perfil: perfilCargado,
    negocios: lista, rol: actual.rol,
    negocio: { ...(neg.data ?? { id: n, nombre: actual.nombre }), nombre: neg.data?.nombre ?? actual.nombre, cobra_itbms: !!(neg.data?.cobra_itbms ?? actual.cobra_itbms) },
    listo: !ven.error && !gas.error && !mov.error,
    ventas: (ven.data ?? []).map(v => ({ ...v, monto: num(v.monto), itbms: num(v.itbms), cliente_ruc: v.cliente_ruc ?? '' })),
    gastos: (gas.data ?? []).map(g => ({ ...g, monto: num(g.monto), itbms: num(g.itbms), proveedor_ruc: g.proveedor_ruc ?? '' })),
    banco: (mov.data ?? []).map(({ negocio_id: _n, creado: _c, ...x }) => ({ ...x, monto: num(x.monto), referencia: x.referencia ?? '' })),
    cuentas: cta.error ? [] : cta.data ?? [],
    extractos: Object.fromEntries((ext.error ? [] : ext.data ?? []).map(e => [`${e.cuenta_contable}|${e.mes}`, { saldo_inicial: e.saldo_inicial === null ? null : num(e.saldo_inicial), saldo_final: e.saldo_final === null ? null : num(e.saldo_final) }])),
    reglas: reg.error ? [] : reg.data ?? [],
    filtros: fil.error ? [] : fil.data ?? [],
    remitentes: rem.error ? [] : rem.data ?? [],
    estados: est.error ? [] : (est.data ?? []).map(({ negocio_id: _n, creado: _c, ...e }) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, ['ventas', 'en_app', 'fuera_app', 'servicios', 'cargos', 'publicidad', 'reintegros', 'ajustes', 'impuestos', 'total'].includes(k) && v !== null ? num(v) : v]))),
    facturas: fac.error ? [] : (fac.data ?? []).map(f => ({ ...f, total: num(f.total), itbms: num(f.itbms) })),
    cobranzas: (cbz.data ?? []).map(c => ({ ...c, monto: num(c.monto), itbms_retenido: num(c.itbms_retenido) })),
    cuentasContables: ccc.error ? [] : ccc.data ?? [],
    activos: (act.error ? [] : act.data ?? []).map(a => ({ ...a, costo: num(a.costo), itbms: num(a.itbms), valor_residual: num(a.valor_residual), depreciacion_inicial: num(a.depreciacion_inicial) })),
    categorias: cat.error ? [] : cat.data ?? [],
    notas: (nts.data ?? []).map(x => ({ ...x, monto: num(x.monto), itbms: num(x.itbms) })),
    ejercicios: eje.error ? [] : (eje.data ?? []).map(e => e.anio),
    isrAnios: Object.fromEntries((eje.error ? [] : eje.data ?? []).filter(e => num(e.isr) > 0).map(e => [e.anio, num(e.isr)])),
    recurrentes: rec.error ? [] : (rec.data ?? []).map(r => ({ ...r, lineas: (r.lineas ?? []).map(l => ({ ...l, debe: num(l.debe), haber: num(l.haber) })) })),
    recordatorios: rcd.error ? [] : rcd.data ?? [],
    empleados: (emp.error ? [] : emp.data ?? []).map(e => ({ ...e, salario: num(e.salario) })),
    planillas: pla.error ? [] : pla.data ?? [],
    productos: (pro.error ? [] : pro.data ?? []).map(x => ({ ...x, costo: num(x.costo) })),
    conteos: cnt.error ? [] : cnt.data ?? [],
    clientes: Object.fromEntries((cli.error ? [] : cli.data ?? []).map(({ negocio_id: _n, clave, actualizado: _a, ...x }) => [clave, { ...x, limite_credito: x.limite_credito === null ? null : num(x.limite_credito) }])),
    cobros: cob.error ? [] : (cob.data ?? []).map(c => ({ ...c, monto: num(c.monto) })),
    integraciones: int.error ? [] : int.data,
    asientos: asi.error ? [] : asi.data,
    cierres: cie.error ? [] : (cie.data ?? []).map(c => c.mes),
    fotos: Object.fromEntries((cie.error ? [] : cie.data ?? []).filter(c => c.foto).map(c => [c.mes, c.foto])),
    bandeja: ban.error ? [] : ban.data ?? [], buzon: buz.error ? '' : String(buz.data ?? ''),
    fijosOcultos: ocu.error ? [] : (ocu.data ?? []).map(x => x.clave),
    confirmacion: conf.error ? null : conf.data ?? null,
    pagos: (pag.data ?? []).map(p => ({ ...p, monto: num(p.monto), itbms_retenido: num(p.itbms_retenido) })),
    proveedores: Object.fromEntries((prv.error ? [] : prv.data ?? []).map(({ negocio_id: _n, clave, actualizado: _a, ...x }) => [clave, x])),
    nombresOcultos: Object.fromEntries((ocu.error ? [] : ocu.data ?? []).map(x => [x.clave, x.proveedor || ''])),
    equipo: { invitaciones: [], contadores: [] },
  };
  modo = 'real'; cambio();
  if (canal) { try { await sb.removeChannel(canal); } catch (_) {} canal = null; }
  escucharVentas();
  return true;
}
export const negocios = () => D?.negocios ?? [];
export const rol = () => D?.rol ?? 'dueno';
/** Qué puede hacer la persona en este negocio (la base lo hace cumplir; la pantalla solo no ofrece lo que no puede). */
export const permisos = () => { const r = rol(); return { contabilidad: r === 'dueno' || r === 'contador', ver: r !== 'registra', registrar: r !== 'mira', dueno: r === 'dueno' }; };
/** Solo en la demostración: ver Enlaza Cuentas como lo ve cada rol. */
export function verComoDemo(r) { if (modo === 'real' || !['dueno', 'contador', 'registra', 'mira'].includes(r)) return; D.rol = r; cambio(); guardar(); }
export const ROLES = [['contador', 'Contador', 'Lleva toda la contabilidad: banco, libros, planilla, cierre.'], ['registra', 'Registra', 'Anota ventas, gastos y facturas, y cuenta el inventario. No ve los totales del mes, el banco, los libros ni los salarios, ni hace notas de crédito.'], ['mira', 'Solo mira', 'Ve todo (libros, estados, banco) y no cambia nada. Para un socio o un gerente.']];
/** El panel del contador: cómo va cada negocio que lleva (sin abrirlo). */
export async function despacho() {
  if (modo !== 'real') return carteraDemo();
  const { data, error } = await sb.rpc('cuadre_despacho');
  return error ? null : (data ?? []).map(x => ({ ...x, ventas_mes: num(x.ventas_mes), gastos_mes: num(x.gastos_mes), por_pagar_vencido: num(x.por_pagar_vencido) }));
}
function carteraDemo() {
  const abierto = D, desde = new Date(Date.parse(`${hoyPanama()}T12:00Z`) - 120 * DIA).toISOString().slice(0, 10);
  const filas = (abierto.__local ? [{ id: abierto.negocio.id, nombre: abierto.negocio.nombre, rol: 'dueno' }] : DEMO_CLIENTES).map(c => {
    D = c.id === abierto.negocio.id ? abierto : leerDemo(c.id); if (!D) crearDemo(c.id);
    cambio();
    const R = mes(hoyPanama().slice(0, 7));
    return { id: c.id, nombre: D.negocio.nombre, rol: c.rol, ultimo_cierre: cierres().slice().sort().pop() ?? null, por_revisar: porRevisar().length,
      sin_cuadrar: banco().filter(m => !m.cuadra_tipo && !m.contra_cuenta && m.fecha >= desde).length, ventas_mes: R.entro, gastos_mes: R.salio, ultimo_registro: hoyPanama(),
      por_pagar_vencido: centavos(porPagar().filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0)) };
  });
  D = abierto; cambio();
  return filas;
}
/** Cambia al negocio elegido (un contador lleva varios) y recarga todo. */
export async function cambiarNegocio(id) {
  if (modo !== 'real') {
    if (D?.__local || !DEMO_CLIENTES.some(c => c.id === id)) return false;
    try { sessionStorage.setItem(DEMO_ELEGIDO, id); } catch (_) {}
    cargarDemo(); return true;
  }
  await guardadoListo();   // lo de este negocio termina de guardarse antes de abrir el otro
  let antes = null; try { antes = localStorage.getItem(ELEGIDO); localStorage.setItem(ELEGIDO, id); } catch (_) {}
  if (canal) { try { await sb.removeChannel(canal); } catch (_) {} canal = null; }   // ningún aviso en vivo del anterior cae en el nuevo
  if ((await cargarReal()) !== true) { try { if (antes) localStorage.setItem(ELEGIDO, antes); } catch (_) {} escucharVentas(); return false; }
  return D.negocio.id === id;   // si le quitaron el acceso, se abrió otro: se avisa
}
// tablero en vivo: una venta nueva (p. ej. de una conexión) se ve sin recargar
export let canal = null, alCambiar = () => {};
export function cuandoCambie(fn) { alCambiar = fn; }
function escucharVentas() {
  if (canal || !sb) return;
  canal = sb.channel('cuadre-' + nid()).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ventas', filter: `negocio_id=eq.${nid()}` }, ({ new: v }) => {
    if (!v || D.ventas.some(x => x.id === v.id)) return;
    D.ventas.push({ ...v, monto: num(v.monto), itbms: num(v.itbms) }); cambio(); alCambiar('venta');
  }).on('postgres_changes', { event: '*', schema: 'public', table: 'bandeja', filter: `negocio_id=eq.${nid()}` }, ({ eventType, new: b, old }) => {
    // facturas que llegan por correo (el servidor las deja para que una persona las apruebe)
    if (eventType === 'DELETE') { D.bandeja = bandeja().filter(x => x.id !== old?.id); cambio(); return alCambiar('bandeja'); }
    if (!b?.id) return;
    const i = bandeja().findIndex(x => x.id === b.id);
    if (i >= 0) D.bandeja[i] = b; else D.bandeja.unshift(b);
    if (b.gasto_id && b.automatico && !gastos().some(g => g.id === b.gasto_id)) recargarGasto(b.gasto_id);
    // el servidor cargó movimientos, una venta, un cobro o una nota: traer todo de nuevo
    if (eventType === 'INSERT' && b.automatico && b.tipo && b.tipo !== 'factura_compra') recargar().then(() => alCambiar('bandeja'));
    cambio(); alCambiar('bandeja', eventType === 'INSERT' && i < 0 ? b : null);
  }).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'cuadre_buzones', filter: `negocio_id=eq.${nid()}` }, ({ new: b }) => {
    if (!b?.confirmacion_codigo) return;
    D.confirmacion = { confirmacion_codigo: b.confirmacion_codigo, confirmacion_cuenta: b.confirmacion_cuenta, confirmacion_el: b.confirmacion_el }; cambio(); alCambiar('buzon');
  }).subscribe();
}

async function recargarGasto(id) {
  const { data } = await sb.from('gastos').select('*').eq('id', id).maybeSingle();
  if (data && !gastos().some(g => g.id === id)) { D.gastos.push({ ...data, monto: num(data.monto), itbms: num(data.itbms), proveedor_ruc: data.proveedor_ruc ?? '' }); cambio(); alCambiar('gasto'); }
  const { data: mov } = await sb.from('movimientos_banco').select('id, cuadra_tipo, cuadra_id').eq('cuadra_id', id);
  for (const m of mov ?? []) { const x = banco().find(y => y.id === m.id); if (x) { x.cuadra_tipo = m.cuadra_tipo; x.cuadra_id = m.cuadra_id; } }
}

// ------------------------------------------------------------------ demostración
/** Abre la app con los datos de un archivo local (localhost); no se guardan en el navegador. */
async function cargarLocal(ruta) {
  try {
    const j = await (await fetch(ruta)).json();
    const base = semilla();
    for (const k of Object.keys(base)) if (Array.isArray(base[k])) base[k] = [];
    D = { ...base, negocio: { ...base.negocio, id: 'local', nombre: j.negocio || 'Datos locales' }, rol: 'dueno', listo: true,
      ventas: j.ventas ?? [], banco: j.banco ?? [], cuentas: j.cuentas ?? [], extractos: j.extractos ?? {}, estados: j.estados ?? [], __local: true };
    modo = 'demo'; cambio(); return true;
  } catch (e) { console.error('[cuadre] datos locales', e); return false; }
}
// La cartera de la demostración: cada negocio guarda sus propios datos, así se puede entrar a cualquiera y volver.
const DEMO_CLIENTES = [{ id: 'demo', nombre: 'Panadería Demo', rol: 'dueno' }, { id: 'demo-2', nombre: 'Taller Díaz', rol: 'contador' }, { id: 'demo-3', nombre: 'Clínica Sonrisa', rol: 'contador' }];
const DEMO_ELEGIDO = 'enlaza-cuadre-demo-negocio';
const claveDemo = id => id === 'demo' || !id ? CLAVE : `${CLAVE}-${id}`;
const demoElegido = () => { try { const x = sessionStorage.getItem(DEMO_ELEGIDO); if (DEMO_CLIENTES.some(c => c.id === x)) return x; } catch (_) {} return 'demo'; };
const leerDemo = id => { try { const d = JSON.parse(localStorage.getItem(claveDemo(id))); return d?.ventas && d.asientos && d.bandeja ? d : null; } catch (_) { return null; } };
function cargarDemo() {
  modo = 'demo'; cambio();
  const id = demoElegido();
  D = leerDemo(id); if (!D) crearDemo(id);
  cambio();
}
function crearDemo(id) {
  D = semilla();
  if (id !== 'demo') adaptarDemo(id);
  D.extractos = extractosDemo(); llegadasDemo();
  if (id !== 'demo') ponerSituacion(id);
  guardar();
}
/** Los otros dos clientes de la demostración: el mismo ejemplo, con su nombre, sus proveedores, sus clientes y sus montos. */
const DISFRAZ = {
  'demo-2': { factor: 1.35, cambios: [['Harina, azúcar y mantequilla', 'Filtros, frenos y bujías'], ['Harina, huevos y azúcar', 'Frenos y amortiguadores'], ['Harina y mantequilla', 'Filtros y correas'], ['Harina y azúcar', 'Bujías y baterías'],
    ['Harina de trigo (10 sacos)', 'Aceite de motor (10 cajas)'], ['Harina de trigo (8 sacos)', 'Aceite de motor (8 cajas)'], ['Leche, huevos y mantequilla', 'Grasa y desengrasante'], ['Harina de trigo', 'Aceite 10W-40'], ['Azúcar', 'Filtro de aceite'], ['Mantequilla', 'Pastillas de freno'], ['Huevos', 'Bujías'], ['Levadura', 'Refrigerante'], ['Cajas para pasteles', 'Llantas'], ['Cajas para pastel', 'Correas'],
    ['DISTRIBUIDORA LA ECONOMICA', 'REPUESTOS DEL ISTMO'], ['Distribuidora La Económica', 'Repuestos del Istmo'], ['MOLINOS DEL ISTMO', 'LUBRICANTES PANAMA'], ['Molinos del Istmo', 'Lubricantes Panamá'], ['Empaques del Istmo', 'Llantas y Más'], ['Empaques y desechables', 'Insumos de taller'], ['Horno de convección', 'Elevador de autos'],
    ['Pan para desayunos', 'Mantenimiento de flota'], ['Pan quemado en un pedido', 'Repuesto defectuoso'], ['Bocadillos para eventos', 'Servicio de motos'], ['Pedido para evento', 'Revisión general'], ['HOTEL LAS AMÉRICAS', 'TRANSPORTES DEL ESTE'], ['Hotel Las Américas', 'Transportes del Este'], ['TALLER DÍAZ', 'COLEGIO SAN JOSÉ'], ['Taller Díaz', 'Colegio San José'], ['CLÍNICA SONRISA', 'MENSAJERÍA VELOZ'], ['Clínica Sonrisa', 'Mensajería Veloz'],
    ['Insumos de cocina', 'Insumos del taller'], ['Mantenimiento de la cocina', 'Mantenimiento del local'], ['Panadero', 'Mecánico']] },
  'demo-3': { factor: 2.4, cambios: [['Harina, azúcar y mantequilla', 'Guantes, gasas y jeringas'], ['Harina, huevos y azúcar', 'Resinas y anestesia'], ['Harina y mantequilla', 'Material de curación'], ['Harina y azúcar', 'Mascarillas y alcohol'],
    ['Harina de trigo (10 sacos)', 'Exámenes de laboratorio (lote)'], ['Harina de trigo (8 sacos)', 'Prótesis de laboratorio'], ['Leche, huevos y mantequilla', 'Material de limpieza'], ['Harina de trigo', 'Guantes de nitrilo'], ['Azúcar', 'Jeringas'], ['Mantequilla', 'Resina dental'], ['Huevos', 'Gasas'], ['Levadura', 'Alcohol'], ['Cajas para pasteles', 'Guantes y baberos'], ['Cajas para pastel', 'Mascarillas'],
    ['DISTRIBUIDORA LA ECONOMICA', 'INSUMOS MEDICOS DEL ISTMO'], ['Distribuidora La Económica', 'Insumos Médicos del Istmo'], ['MOLINOS DEL ISTMO', 'LABORATORIO CENTRAL'], ['Molinos del Istmo', 'Laboratorio Central'], ['Empaques del Istmo', 'Dental Supply'], ['Empaques y desechables', 'Desechables clínicos'], ['Horno de convección', 'Sillón odontológico'],
    ['Pan para desayunos', 'Consultas de asegurados'], ['Pan quemado en un pedido', 'Cobro duplicado'], ['Bocadillos para eventos', 'Limpiezas dentales'], ['Pedido para evento', 'Tratamiento'], ['HOTEL LAS AMÉRICAS', 'ASEGURADORA DEL PACÍFICO'], ['Hotel Las Américas', 'Aseguradora del Pacífico'], ['CLÍNICA SONRISA', 'COLEGIO SAN JOSÉ'], ['Clínica Sonrisa', 'Colegio San José'], ['TALLER DÍAZ', 'FAMILIA RUIZ'], ['Taller Díaz', 'Familia Ruiz'],
    ['Insumos de cocina', 'Insumos de consultorio'], ['Mantenimiento de la cocina', 'Mantenimiento del consultorio'], ['Panadero', 'Odontólogo']] },
};
function adaptarDemo(id) {
  const { factor, cambios } = DISFRAZ[id], quien = DEMO_CLIENTES.find(c => c.id === id);
  let t = JSON.stringify(D); for (const [de, a] of cambios) t = t.replaceAll(de, a); D = JSON.parse(t);
  const crecer = x => { if (typeof x.monto === 'number') x.monto = centavos(x.monto * factor); if (typeof x.itbms === 'number') x.itbms = centavos(x.itbms * factor); };
  for (const lista of [D.ventas, D.gastos, D.pagos, D.cobranzas, D.notas]) for (const x of lista ?? []) crecer(x);
  for (const m of D.banco) if (!/PLANILLA|CSS/.test(m.descripcion)) m.monto = centavos(m.monto * factor);
  D.negocio = { ...D.negocio, id, nombre: quien.nombre, dueno: '' }; D.rol = quien.rol;
  D.negocios = DEMO_CLIENTES.map(c => ({ ...c }));   // los nombres de la cartera no se disfrazan
}
/** Cómo va cada uno: el taller atrasado y la clínica casi al día. */
function ponerSituacion(id) {
  if (id === 'demo-2') {
    D.cierres = [mesAtras(4), mesAtras(3)];
    const desde = `${mesAtras(2)}-01`, abiertos = D.banco.filter(m => m.fecha >= desde && m.cuadra_tipo && !m.contra_cuenta);
    let faltan = 23 - D.banco.filter(m => !m.cuadra_tipo && !m.contra_cuenta && m.fecha >= desde).length;
    for (const m of abiertos) { if (faltan-- <= 0) break; m.cuadra_tipo = null; m.cuadra_id = null; }
  } else {
    D.cierres = [mesAtras(3), mesAtras(2), mesAtras(1)];
    let quedan = 2; D.banco = D.banco.filter(m => m.cuadra_tipo || m.contra_cuenta || quedan-- > 0);
    D.bandeja = D.bandeja.filter(b => b.estado !== 'para_revisar' && b.estado !== 'error');
    for (const x of porPagar().filter(x => x.estado === 'vencida')) D.pagos.push({ id: uuid(), gasto_id: x.gasto.id, fecha: hoyPanama(), monto: x.saldo, forma: 'efectivo', nota: '' });
  }
  cambio();
}
function semilla() {
  const V = [[0, 'Mostrador', 'Ventas de la mañana', 'Sucursal Obarrio', 186.3, 'tarjeta', 'invu'], [0, 'Mostrador', 'Ventas de la mañana', 'Sucursal Costa del Este', 142.8, 'yappy', 'invu'],
    [1, 'Mostrador', 'Venta del día', 'Sucursal Obarrio', 312.4, 'tarjeta', 'invu'], [1, 'Mostrador', 'Venta del día', 'Sucursal Costa del Este', 268.9, 'yappy', 'invu'],
    [2, 'Mostrador', 'Venta del día', 'Sucursal Obarrio', 295.1, 'tarjeta', 'invu'], [2, 'Clínica Sonrisa', 'Pedido para evento', '', 480, 'transferencia', 'manual'],
    [3, 'Mostrador', 'Venta del día', 'Sucursal Costa del Este', 241.75, 'efectivo', 'invu'], [5, 'Taller Díaz', 'Servicio mensual', '', 150, 'yappy', 'manual']];
  const ventas = V.map(([d, cliente, concepto, sucursal, monto, forma, origen], k) => ({ id: uuid(), fecha: dia(d), cliente, concepto, sucursal, monto, itbms: centavos(monto * 0.07 / 1.07), forma, origen, referencia: origen === 'invu' ? `INV-${1040 + k}` : '' }));
  const G = [[2, 'Super 99', 'Insumos de cocina', 'Compras e insumos', 153.5, 10.04, 'tarjeta'], [3, 'Texaco Vía España', 'Combustible del reparto', 'Transporte y combustible', 85, 0, 'tarjeta'],
    [5, 'Inmobiliaria Bella Vista', 'Alquiler del local', 'Alquiler', 1200, 0, 'transferencia'], [6, 'Cable & Wireless', 'Internet y teléfono', 'Servicios (luz, agua, internet)', 64.2, 4.2, 'transferencia'],
    [8, 'Meta', 'Anuncios en Instagram', 'Publicidad', 40, 0, 'tarjeta'], [9, 'Ferretería Novey', 'Mantenimiento de la cocina', 'Mantenimiento', 32.1, 2.1, 'efectivo']];
  const gastos = G.map(([d, proveedor, concepto, categoria, monto, itbms, forma]) => ({ id: uuid(), fecha: dia(d), proveedor, concepto, categoria, monto, itbms, forma }));
  // los 4 meses anteriores: gastos fijos de cada mes y las ventas del mes en un resumen (para los acumulados y las facturas que faltan)
  const FIJOS = [[5, 'Inmobiliaria Bella Vista', 'Alquiler del local', 'Alquiler', 1200, 0, '8-NT-2-71542'], [6, 'Cable & Wireless', 'Internet y teléfono', 'Servicios (luz, agua, internet)', 64.2, 4.2, ''],
    [9, 'ENSA', 'Luz del local', 'Servicios (luz, agua, internet)', 186.4, 0, '1570-12-20201'], [24, 'IDAAN', 'Agua', 'Servicios (luz, agua, internet)', 18.6, 0, '']];
  const hornoGasto = { id: uuid(), fecha: `${mesAtras(3)}-18`, proveedor: 'Equipos Gastronómicos Panamá', proveedor_ruc: '155600111-2-2014 DV 45', concepto: 'Horno de convección', categoria: 'Otros', monto: 2675, itbms: 175, forma: 'transferencia', numero_factura: 'FE-0004512' };
  gastos.push(hornoGasto);
  for (const k of [1, 2, 3, 4]) {
    const mm = mesAtras(k);
    for (const [d, proveedor, concepto, categoria, monto, itbms, ruc] of FIJOS) gastos.push({ id: uuid(), fecha: `${mm}-${String(d).padStart(2, '0')}`, proveedor, proveedor_ruc: ruc, concepto, categoria, monto: centavos(monto + (proveedor === 'ENSA' ? k * 7.3 : 0)), itbms, forma: 'transferencia' });
    for (const [n, d] of ['07', '14', '21', '28'].entries()) {
      const total = centavos(640 + k * 30 + n * 45);
      ventas.push({ id: uuid(), fecha: `${mm}-${d}`, cliente: 'Punto de venta', concepto: 'Ventas de la semana (resumen del punto de venta)', sucursal: '', monto: total, itbms: centavos(total * 0.07 / 1.07), forma: 'tarjeta', origen: 'invu', referencia: `RES-${mm}-${d}` });
    }
  }
  const banco = [
    ...ventas.filter(v => v.forma !== 'efectivo').map(v => ({ fecha: v.fecha, descripcion: v.forma === 'tarjeta' ? `LIQUIDACION TARJETAS ${v.sucursal.toUpperCase() || v.cliente.toUpperCase()}` : `${v.forma === 'yappy' ? 'YAPPY' : 'ACH'} RECIBIDO ${v.cliente.toUpperCase()}`, monto: v.monto, cuadra_tipo: 'venta', cuadra_id: v.id })),
    ...gastos.filter(g => g.forma !== 'efectivo').map(g => ({ fecha: g.fecha, descripcion: `${g.forma === 'tarjeta' ? 'COMPRA TDC' : 'ACH ENVIADO'} ${g.proveedor.toUpperCase()}`, monto: -g.monto, cuadra_tipo: 'gasto', cuadra_id: g.id })),
    { fecha: dia(4), descripcion: 'CARGO POR MANEJO DE CUENTA', monto: -3.5, cuadra_tipo: null, cuadra_id: null },
    { fecha: dia(5), descripcion: 'ACH ENVIADO ENSA', monto: -centavos(186.4 + 7.3), cuadra_tipo: null, cuadra_id: null },
    { fecha: dia(7), descripcion: 'DEPOSITO EN EFECTIVO', monto: 241.75, cuadra_tipo: null, cuadra_id: null },
  ].map(x => ({ id: uuid(), referencia: '', ...x }));
  // la bandeja de ejemplo: lo que habría llegado al correo de facturas, ya revisado contra estos gastos
  const llegaron = [
    [0, 'correo', 'facturacion@ejemplo.com', 'Su factura electrónica de enero', 'factura-enero.pdf', { fecha: dia(0), proveedor: 'CABLE & WIRELESS PANAMA, S.A.', proveedor_ruc: '', concepto: 'Internet y teléfono · enero', categoria: 'Otros', monto: 78.5, itbms: 5.14, forma: 'transferencia' }],
    [0.3, 'correo', 'ventas@ejemplo.com', 'Factura 00981', 'FE-00981.pdf', { fecha: dia(1), proveedor: 'Empaques del Istmo', proveedor_ruc: '155698765-2-2019', concepto: 'Cajas para pasteles', categoria: 'Compras e insumos', monto: 214, itbms: 14, forma: 'transferencia' }],
    [1, 'subido', '', '', 'foto-recibo.jpg', { fecha: dia(9), proveedor: 'Ferreteria Novey', proveedor_ruc: '', concepto: 'Mantenimiento de la cocina', categoria: 'Mantenimiento', monto: 32.1, itbms: 2.1, forma: 'efectivo' }],
  ];
  // compras a crédito: La Económica (30 días) y Molinos del Istmo (15 días); unas pagadas, otras por pagar
  const pagos = [];
  const credito = (fecha, proveedor, ruc, concepto, monto, diasCredito, pagadoEl) => {
    const g = { id: uuid(), fecha, proveedor, proveedor_ruc: ruc, concepto, categoria: 'Compras e insumos', monto, itbms: 0, forma: 'credito', vence: new Date(Date.parse(fecha + 'T12:00Z') + diasCredito * DIA).toISOString().slice(0, 10) };
    gastos.push(g);
    if (pagadoEl) { const p = { id: uuid(), gasto_id: g.id, fecha: pagadoEl, monto, forma: 'transferencia', nota: '' }; pagos.push(p);
      banco.push({ id: uuid(), fecha: pagadoEl, descripcion: `ACH ENVIADO ${proveedor.toUpperCase()}`, monto: -monto, referencia: '', cuadra_tipo: 'pago', cuadra_id: p.id }); }
    return g;
  };
  credito(`${mesAtras(3)}-12`, 'Distribuidora La Económica', '155612345-2-2016', 'Harina, azúcar y mantequilla', 386.4, 30, `${mesAtras(2)}-10`);
  credito(`${mesAtras(2)}-14`, 'Distribuidora La Económica', '155612345-2-2016', 'Harina y azúcar', 412.9, 30, `${mesAtras(1)}-12`);
  credito(dia(40), 'Distribuidora La Económica', '155612345-2-2016', 'Harina, huevos y azúcar', 398.75, 30, null);   // vencida
  credito(dia(9), 'Distribuidora La Económica', '155612345-2-2016', 'Harina y mantequilla', 254.3, 30, null);
  credito(`${mesAtras(1)}-20`, 'Molinos del Istmo', '', 'Harina de trigo (10 sacos)', 280, 15, `${mesAtras(1)}-28`);
  credito(dia(11), 'Molinos del Istmo', '', 'Harina de trigo (8 sacos)', 224, 15, null);   // vence en pocos días
  // ventas a crédito: el hotel (30 días) y la clínica (15 días); unas cobradas, otras por cobrar
  const cobranzas = [];
  const ventaCredito = (fecha, cliente, ruc, concepto, monto, diasCredito, cobros) => {
    const v = { id: uuid(), fecha, cliente, cliente_ruc: ruc, concepto, sucursal: '', monto, itbms: centavos(monto * 0.07 / 1.07), forma: 'credito', origen: 'manual', referencia: '', vence: new Date(Date.parse(fecha + 'T12:00Z') + diasCredito * DIA).toISOString().slice(0, 10) };
    ventas.push(v);
    for (const [f, mto] of cobros) { const c = { id: uuid(), venta_id: v.id, fecha: f, monto: mto, forma: 'transferencia', nota: '' }; cobranzas.push(c);
      banco.push({ id: uuid(), fecha: f, descripcion: `ACH RECIBIDO ${cliente.toUpperCase()}`, monto: mto, referencia: '', cuadra_tipo: 'cobranza', cuadra_id: c.id }); }
    return v;
  };
  const hotelAgosto = ventaCredito(`${mesAtras(4)}-22`, 'Hotel Las Américas', '2345678-1-2015', 'Pan para desayunos (agosto)', 1180, 30, []);   // lleva meses vencida
  ventaCredito(`${mesAtras(2)}-05`, 'Hotel Las Américas', '2345678-1-2015', 'Pan para desayunos (octubre)', 1240, 30, [[`${mesAtras(1)}-08`, 1240]]);
  ventaCredito(`${mesAtras(1)}-03`, 'Clínica Sonrisa', '', 'Bocadillos para eventos', 480, 15, [[`${mesAtras(1)}-25`, 200]]);   // vencida, con abono
  ventaCredito(dia(8), 'Clínica Sonrisa', '', 'Pedido para evento', 360, 15, []);
  ventaCredito(dia(4), 'Hotel Las Américas', '2345678-1-2015', 'Pan para desayunos (diciembre)', 640, 30, []);
  // notas de crédito: un descuento al hotel (baja lo que debe) y una devolución de la ferretería (en efectivo)
  const novey = gastos.find(g => g.proveedor === 'Ferretería Novey');
  const notas = [{ id: uuid(), tipo: 'venta', ref_id: hotelAgosto.id, fecha: `${mesAtras(3)}-02`, monto: 107, itbms: 7, forma: 'credito', numero: 'NC-0003', motivo: 'Pan quemado en un pedido' },
    { id: uuid(), tipo: 'compra', ref_id: novey.id, fecha: novey.fecha, monto: 10.7, itbms: 0.7, forma: 'efectivo', numero: 'NC-88', motivo: 'Devolución de una pieza' }];
  const tarjeta1 = { id: uuid(), fecha: dia(6), cliente: 'Mostrador', concepto: 'Ventas con tarjeta', sucursal: 'Sucursal Obarrio', monto: 412.6, itbms: centavos(412.6 * 0.07 / 1.07), forma: 'tarjeta', origen: 'invu', referencia: 'INV-T1' };
  const tarjeta2 = { id: uuid(), fecha: dia(5), cliente: 'Mostrador', concepto: 'Ventas con tarjeta', sucursal: 'Sucursal Obarrio', monto: 388.4, itbms: centavos(388.4 * 0.07 / 1.07), forma: 'tarjeta', origen: 'invu', referencia: 'INV-T2' };
  ventas.push(tarjeta1, tarjeta2);
  banco.push({ id: uuid(), fecha: dia(3), descripcion: 'LIQUIDACION VISA/MC COMERCIO 4471', monto: centavos((412.6 + 388.4) * 0.97), referencia: '', cuadra_tipo: null, cuadra_id: null },
    { id: uuid(), fecha: dia(1), descripcion: 'ACH ENVIADO DISTRIBUIDORA LA ECONOMICA', monto: -centavos(398.75 + 254.3), referencia: '', cuadra_tipo: null, cuadra_id: null });
  // planilla: dos empleados por quincena y una por mes; el mes pasado completo y la 1.ª quincena de este mes
  const T = tasasCon({}), antes = mesAtras(2).slice(0, 4) + '-01-01';
  const empleados = [{ id: uuid(), nombre: 'María González', cedula: '8-812-1203', cargo: 'Cajera', salario: 800, pago: 'quincenal', ingreso: antes, salida: null, nota: '' },
    { id: uuid(), nombre: 'José Rodríguez', cedula: '8-744-2981', cargo: 'Panadero', salario: 1200, pago: 'quincenal', ingreso: antes, salida: null, nota: '' },
    { id: uuid(), nombre: 'Ana Pérez', cedula: '8-901-3345', cargo: 'Administradora', salario: 1800, pago: 'mensual', ingreso: antes, salida: null, nota: '' }];
  const finMes = mm => new Date(Date.UTC(+mm.slice(0, 4), +mm.slice(5, 7), 0)).toISOString().slice(0, 10);
  const planillas = [], ant = mesAtras(1), actual = hoyPanama().slice(0, 7);
  const hacer = (periodo, fecha, pago, extras = {}) => { const lineas = empleados.filter(e => e.pago === pago).map(e => ({ ...calcularLinea(e, pago, extras[e.cargo] ?? {}, tasasParaFecha(T, fecha)), ajustes: extras[e.cargo] ?? {} }));
    const pl = { id: uuid(), tipo: 'regular', periodo, fecha, estado: 'aprobada', lineas, tasas: T, aprobada_el: fecha + 'T17:00:00-05:00' }; planillas.push(pl); return pl; };
  const pagos1 = [hacer(`${ant}-1`, `${ant}-15`, 'quincenal'), hacer(`${ant}-2`, finMes(ant), 'quincenal', { Panadero: { extras: 85 } }), hacer(ant, finMes(ant), 'mensual')];
  if (+hoyPanama().slice(8, 10) >= 15) pagos1.push(hacer(`${actual}-1`, `${actual}-15`, 'quincenal'));
  for (const pl of pagos1) banco.push({ id: uuid(), fecha: pl.fecha, descripcion: `PAGO PLANILLA ${pl.periodo}`, monto: -totalesPlanilla(pl.lineas).neto, referencia: '', cuadra_tipo: 'otro', cuadra_id: null, contra_cuenta: '2109' });
  const css = totalesPlanilla(planillas.filter(p => p.fecha.startsWith(ant)).flatMap(p => p.lineas)).seguroSocial;
  banco.push({ id: uuid(), fecha: `${actual}-10` <= hoyPanama() ? `${actual}-10` : hoyPanama(), descripcion: 'PAGO CSS SIPE', monto: -css, referencia: '', cuadra_tipo: null, cuadra_id: null });
  // inventario: insumos de la panadería y el conteo de fin de mes de los dos meses pasados
  const productos = [['Harina de trigo', 'saco 50 lb', 28.5], ['Azúcar', 'quintal', 31], ['Mantequilla', 'caja 10 lb', 42], ['Huevos', 'cartón 30', 4.75], ['Levadura', 'paquete 500 g', 3.2], ['Cajas para pastel', 'paquete 25', 9.8]]
    .map(([nombre, unidad, costo]) => ({ id: uuid(), nombre, unidad, costo, activo: true }));
  const contar = (mm, cant) => ({ id: uuid(), fecha: finMes(mm), estado: 'aprobado', aprobado_el: finMes(mm) + 'T18:00:00-05:00', lineas: productos.map((p, k) => ({ producto_id: p.id, nombre: p.nombre, unidad: p.unidad, cantidad: cant[k], costo: p.costo })) });
  const conteos = [contar(mesAtras(2), [12, 6, 4, 20, 10, 8]), contar(mesAtras(1), [9, 5, 3, 16, 8, 12])];
  const ctx = { gastos, banco, cierres: [] };
  const bandeja = llegaron.map(([d, origen, remitente, asunto, archivo, g]) => { const r = revisar(g, ctx);
    return { id: uuid(), origen, remitente, asunto, archivo, ruta: archivo === 'FE-00981.pdf' ? 'ejemplo/factura.pdf' : null, estado: 'para_revisar', automatico: false, gasto: r.sugerido, avisos: r.avisos, gasto_id: null, nota: '', recibido: hace(d) }; });
  const solo = { id: uuid(), fecha: dia(1), proveedor: 'Super 99', proveedor_ruc: '', concepto: 'Leche, huevos y mantequilla', categoria: 'Compras e insumos', monto: 96.3, itbms: 2.34, forma: 'tarjeta' };
  gastos.push(solo);
  bandeja.push({ id: uuid(), origen: 'correo', remitente: 'facturas@ejemplo.com', asunto: 'Comprobante de compra', archivo: 'comprobante.pdf', ruta: null, estado: 'registrado', automatico: false, gasto: solo, avisos: [], gasto_id: solo.id, nota: '', recibido: hace(0.8) },
    { id: uuid(), origen: 'correo', remitente: 'promociones@ejemplo.com', asunto: 'Ofertas de la semana', archivo: 'volante.png', ruta: null, estado: 'error', automatico: false, gasto: null, avisos: [], gasto_id: null, nota: 'No encontramos una factura en este archivo.', recibido: hace(0.5) });
  // la bitácora de ejemplo: lo último que se hizo y quién
  const asientoAporte = { id: uuid(), fecha: dia(3), descripcion: 'Provisión del décimo tercer mes', lineas: [{ cuenta: '5103', debe: 45, haber: 0 }, { cuenta: '2103', debe: 0, haber: 45 }] };
  // una segunda cuenta (ahorros) con el aporte del dueño, intereses y un traspaso a la principal
  const ahorros = { id: uuid(), nombre: 'Ahorros BAC', banco: 'BAC Credomatic', ultimos4: '4471', tipo: 'ahorros', cuenta_contable: '1102-02', activa: true };
  const cuentaPrincipal = { id: uuid(), nombre: 'Corriente Banco General', banco: 'Banco General', ultimos4: '0921', tipo: 'corriente', cuenta_contable: '1102', activa: true };
  banco.push(
    { id: uuid(), cuenta_id: ahorros.id, fecha: `${mesAtras(4)}-02`, descripcion: 'DEPOSITO APORTE DEL DUEÑO', monto: 5000, referencia: '', cuadra_tipo: 'otro', cuadra_id: null, contra_cuenta: '3101' },
    { id: uuid(), cuenta_id: ahorros.id, fecha: `${mesAtras(1)}-30`, descripcion: 'INTERESES GANADOS', monto: 4.12, referencia: '', cuadra_tipo: null, cuadra_id: null },
    { id: uuid(), cuenta_id: ahorros.id, fecha: dia(6), descripcion: 'TRANSFERENCIA A CTA 0921', monto: -1500, referencia: '', cuadra_tipo: 'otro', cuadra_id: null, contra_cuenta: '1102' },
    { id: uuid(), fecha: dia(6), descripcion: 'TRANSFERENCIA DE CTA 4471', monto: 1500, referencia: '', cuadra_tipo: 'otro', cuadra_id: null, contra_cuenta: 'traspaso' });
  const reglas = [{ id: uuid(), contiene: 'CARGO POR MANEJO', sentido: 'sale', contra_cuenta: '5107', nombre: 'Comisión del banco', activa: true }];   // el depósito de efectivo queda para clasificar a mano
  const cuando = (f, h) => `${f}T${h}:00-05:00`;
  const texaco = gastos.find(g => g.proveedor.startsWith('Texaco'));
  const historial = [
    { id: uuid(), tabla: 'gastos', registro: solo.id, accion: 'crear', antes: null, despues: solo, correo: QUIEN_DEMO, cuando: hace(0.8) },
    ...gastos.filter(g => g.fecha >= dia(10) && g !== solo).map(g => ({ id: uuid(), tabla: 'gastos', registro: g.id, accion: 'crear', antes: null, despues: g, correo: QUIEN_DEMO, cuando: cuando(g.fecha, '10:15') })),
    { id: uuid(), tabla: 'gastos', registro: texaco.id, accion: 'cambiar', antes: { monto: 80 }, despues: { monto: 85 }, correo: QUIEN_DEMO, cuando: cuando(texaco.fecha, '18:40') },
    ...ventas.filter(v => v.origen === 'manual').map(v => ({ id: uuid(), tabla: 'ventas', registro: v.id, accion: 'crear', antes: null, despues: v, correo: QUIEN_DEMO, cuando: cuando(v.fecha, '16:05') })),
    { id: uuid(), tabla: 'asientos', registro: asientoAporte.id, accion: 'crear', antes: null, despues: asientoAporte, correo: 'conta@despacho.com', cuando: cuando(asientoAporte.fecha, '09:30') },
  ].sort((a, b) => b.cuando.localeCompare(a.cuando));
  return {
    bandeja, buzon: 'demo1234', historial,
    negocios: DEMO_CLIENTES.map(c => ({ ...c })), rol: 'dueno',
    negocio: { id: 'demo', nombre: 'Panadería Demo', dueno: 'Amet', cobra_itbms: true }, listo: true,
    asientos: [asientoAporte], cuentas: [cuentaPrincipal, ahorros], reglas, extractos: null,
    activos: [{ id: uuid(), nombre: 'Horno de convección', fecha: hornoGasto.fecha, costo: 2500, vida_meses: 60, valor_residual: 0, cuenta_activo: '1201', pagado_con: '1102', gasto_id: hornoGasto.id, baja_el: null, nota: 'Factura FE-0004512' }],
    cuentasContables: [{ codigo: '5111', nombre: 'Empaques y desechables', tipo: 'gasto', activa: true }],
    cierres: [], fijosOcultos: [], equipo: { invitaciones: [], contadores: [] }, pagos, cobranzas, notas, empleados, planillas, productos, conteos,
    clientes: { [claveCliente({ cliente_ruc: '2345678-1-2015' })]: { nombre: 'Hotel Las Américas', ruc: '2345678-1-2015', telefono: '6123-4567', correo: 'compras@ejemplo.com', dias_credito: 30, limite_credito: 2500, nota: 'Pagan por ACH los días 8.' },
      [claveCliente({ cliente: 'Clínica Sonrisa' })]: { nombre: 'Clínica Sonrisa', ruc: '', telefono: '6555-0101', correo: '', dias_credito: 15, limite_credito: 600, nota: '' } },
    proveedores: { [claveFijo({ proveedor_ruc: '155612345-2-2016' })]: { nombre: 'Distribuidora La Económica', ruc: '155612345-2-2016', telefono: '6612-3456', correo: 'ventas@ejemplo.com', dias_credito: 30, nota: 'Entregan martes y viernes.' } },
    ventas, gastos, banco, cobros: [],
    integraciones: [{ id: uuid(), sistema: 'invu', nombre: 'Punto de venta de las sucursales', estado: 'conectada', nota: '', ultima_sincronizacion: hace(0.02), creado: hace(20) }],
  };
}
export const listo = () => modo !== 'real' || !!D?.listo;
/** Demostración: una venta nueva «llega» del punto de venta conectado, como pasaría en vivo. */
export function ventaDemo() {
  if (modo !== 'demo' || !D) return null;
  const sucursal = Math.random() < 0.5 ? 'Sucursal Obarrio' : 'Sucursal Costa del Este', monto = centavos(4 + Math.random() * 38);
  const v = { id: uuid(), fecha: hoyPanama(), cliente: 'Mostrador', concepto: 'Venta en caja', sucursal, monto, itbms: centavos(monto * 0.07 / 1.07), forma: ['tarjeta', 'yappy', 'efectivo'][Math.floor(Math.random() * 3)], origen: 'invu', referencia: `INV-${2000 + D.ventas.length}` };
  D.ventas.push(v); guardar(); return v;
}
