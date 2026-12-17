/* Enlaza Cuentas — datos y sesión.

   Mismo proyecto de Supabase y misma cuenta que el resto de Enlaza Studio: quien ya tiene su negocio en Enlaza entra
   con el mismo correo y ve su negocio. Los cobros pagados del sistema de canales (tabla cobros) cuentan como ventas.

   Modo demostración: datos de ejemplo en el navegador (localStorage). Modo real: tablas ventas, gastos,
   movimientos_banco e integraciones (supabase/migraciones/001-cuadre.sql). */
import { SUPABASE } from './config.js?v=1';
import { asientos as calcularAsientos, numerar, mayor as mayorDe, cuentasPropias, valorEnLibros, CATALOGO, catalogoCompleto, cuentaDeGasto, resultados as resultadosDe, asientoValido } from './contabilidad.js?v=10';
import { itbmsDelMes, informeCompras, tasaDe, impuestoRenta, calendario } from './impuestos.js?v=3';
import { valorConteo, ajustesInventario } from './inventario.js?v=1';
import { reglaQueAplica, saldosDelMes, conciliacion as calcularConciliacion, sugerirAgrupado, sugerirDeposito, ventaDelCanal, canalDelMovimiento, comercioDe, comerciosAprendidos, tasasAprendidas, plataformaDe, TIPOS_BANCO, patronDe, tipoFijo, patronesSinTipo, reglaDeFiltro } from './banco.js?v=7';
import { tasasCon, calcularLinea, calcularDecimo, totales as totalesPlanilla, asientoPlanilla, periodoDecimo, decimoAcumulado, prestaciones as calcularPrestaciones, nombrePeriodo } from './planilla.js?v=2';
import { fijosDelMes, claveFijo } from './fijos.js?v=3';
import { porPagar as calcularPorPagar, resumenProveedores, venceSugerido, pagadoPorFactura } from './proveedores.js?v=4';
import { porCobrar as calcularPorCobrar, resumenClientes, cobradoPorVenta, claveCliente, venceSugerido as venceCliente } from './clientes.js?v=3';
import { revisar, candidatoBanco, proveedoresConocidos } from './revision.js?v=2';
import { decidir, textoAviso } from './destino.js?v=5';

const CLAVE = 'enlaza-cuadre-demo-v20';
const SESION_DEMO = 'enlaza-cuadre-sesion';
const DIA = 864e5;
const hace = d => new Date(Date.now() - d * DIA).toISOString();
const dia = d => new Date(Date.now() - d * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Panama' });
const mesAtras = k => { const f = new Date(hoyPanama() + 'T12:00Z'); f.setUTCDate(1); f.setUTCMonth(f.getUTCMonth() - k); return f.toISOString().slice(0, 7); };
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2, 12));
// la fecha de hoy en Panamá (pedirla al sistema es lento: se guarda un minuto)
let hoyGuardado = { t: 0, v: '' };
export const hoyPanama = () => { const t = Date.now(); if (t - hoyGuardado.t > 60000) hoyGuardado = { t, v: new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Panama' }) }; return hoyGuardado.v; };

let D = null, modo = 'demo', sb = null, usuario = null, alFallar = () => {};
export const enModoReal = () => modo === 'real';
export const hayConexion = () => !!(SUPABASE.url && SUPABASE.anonKey);
export const correoUsuario = () => usuario?.email ?? '';
export const negocio = () => D?.negocio ?? { nombre: '' };
export function cuandoFalle(fn) { alFallar = fn; }
let version = 0;
const memoria = new Map();
/** Un cálculo caro (el libro, los saldos…) se hace una vez por versión de los datos, no en cada pantalla. */
function memo(clave, fn) {
  const k = `${clave}|${version}|${hoyPanama()}`;
  if (!memoria.has(k)) { if (memoria.size > 200) memoria.clear(); memoria.set(k, fn()); }
  return memoria.get(k);
}
const cambio = () => { version++; };
const guardar = () => { cambio(); if (modo !== 'demo') return; try { localStorage.setItem(CLAVE, JSON.stringify(D)); } catch (_) { /* sin almacenamiento */ } };
/** Guarda en Supabase sin hacer esperar a la pantalla; si falla, avisa. */
const pendientes = new Set();
let fallidos = 0, alGuardar = () => {};
/** Cómo va el guardado: { guardando, fallidos }. La pantalla lo muestra y ofrece recargar si algo no se guardó. */
export const estadoGuardado = () => ({ guardando: pendientes.size, fallidos });
export function cuandoGuarde(fn) { alGuardar = fn; }
function enSupabase(p) {
  cambio();
  if (!p || modo !== 'real') return;
  const fallo = e => { console.error('[cuadre]', e); fallidos++; alFallar(typeof navigator !== 'undefined' && navigator.onLine === false ? 'Sin internet: el último cambio no se guardó.' : 'No se pudo guardar el último cambio.'); };
  const t = Promise.resolve(p).then(r => { if (r?.error) fallo(r.error); }).catch(fallo).finally(() => { pendientes.delete(t); alGuardar(estadoGuardado()); });
  pendientes.add(t); alGuardar(estadoGuardado());
}
/** Vuelve a cargar todo desde la base (después de un error de guardado, para ver lo que de verdad quedó). */
export async function recargar() {
  if (modo !== 'real') return true;
  await guardadoListo(); fallidos = 0;
  const r = await cargarReal(); alGuardar(estadoGuardado()); return r === true;
}
/** Espera a que terminen los guardados en curso (antes de salir, y en las pruebas). */
export async function guardadoListo() { while (pendientes.size) await Promise.all([...pendientes]); }
/** Solo para las pruebas (supabase/pruebas/app-real.test.ts): conecta un cliente de prueba y carga el negocio. */
export async function _conectarPrueba(cliente, user) { sb = cliente; usuario = user; D = null; return cargarReal(); }
const nid = () => D.negocio.id;
const num = v => Number(v ?? 0);
const centavos = n => { n = Number(n); return Number.isFinite(n) ? Math.sign(n) * Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100 : 0; };
export const dineroTexto = n => (n < 0 ? '−' : '') + '$' + Math.abs(Number(n || 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ------------------------------------------------------------------ sesión (igual que en el resto de Enlaza)
async function cliente() {
  if (sb) return sb;
  // supabase-js 2.45.4 guardado en vendor/ (no se carga de otro sitio): define window.supabase
  if (!globalThis.supabase?.createClient) await new Promise((ok, mal) => { const t = document.createElement('script'); t.src = 'vendor/supabase/supabase.js?v=2.45.4'; t.onload = ok; t.onerror = () => mal(new Error('sin-cdn')); document.head.append(t); });
  const { createClient } = globalThis.supabase;
  sb = createClient(SUPABASE.url, SUPABASE.anonKey, { auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true } });
  return sb;
}
const marcaDemo = () => { try { return localStorage.getItem(SESION_DEMO) === '1'; } catch (_) { return false; } };
const ponerMarcaDemo = si => { try { if (si) localStorage.setItem(SESION_DEMO, '1'); else localStorage.removeItem(SESION_DEMO); } catch (_) {} };
export let errorDelEnlace = '';

/** 'demo' | 'real' | 'sin-negocio' | 'fuera' | 'sin-cdn' | 'error' */
export async function iniciar() {
  if (location.hash === '#demo') { ponerMarcaDemo(true); history.replaceState(null, '', location.pathname + '#/resumen'); }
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
  if (error || !data.session) return { error: error?.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'Correo o contraseña incorrectos.' };
  ponerMarcaDemo(false); usuario = data.session.user;
  const r = await despuesDeEntrar(); if (r === 'codigo') return { estado: 'codigo' };
  return r === 'error' ? { error: 'No se pudo cargar tu negocio. Revisa tu conexión.' } : { estado: r ? 'real' : 'sin-negocio' };
}
export async function enviarCodigo(correo) {
  const s = await cliente();
  const { error } = await s.auth.signInWithOtp({ email: correo });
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
export async function olvideClave(correo) {
  const s = await cliente();
  const { error } = await s.auth.resetPasswordForEmail(correo);
  return error ? (error.status === 429 ? MUCHOS : 'No se pudo enviar el correo.') : null;
}
export async function ponerClaveNueva(clave) {
  const { error } = await sb.auth.updateUser({ password: clave });
  return error ? 'La contraseña debe tener al menos 8 caracteres.' : null;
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
  const { error } = await s.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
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
/** Los negocios que puede abrir (propios y los que lleva como contador) y el elegido, con todos sus datos. */
async function cargarReal() {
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
  const n = actual.id;
  let neg = await sb.from('negocios').select('id, nombre, dueno, cobra_itbms, comision_tarjeta_max, tipo_contribuyente, tasas_planilla, cuadre_asistente, cuadre_plan, cuadre_pagado_hasta, cuadre_prueba_hasta, cuadre_resumen_semanal').eq('id', n).maybeSingle();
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
  const [ven, gas, mov, cob, int, asi, cie, ban, buz, ocu, pag, prv, cta, ext, reg, cbz, cli, ccc, act, cat, nts, eje, rec, rcd, emp, pla, pro, cnt, fil] = await Promise.all([
    traerTodo((a, b) => sb.from('ventas').select('*').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    traerTodo((a, b) => sb.from('gastos').select('*').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    traerTodo((a, b) => sb.from('movimientos_banco').select('*').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    // los cobros pagados de Enlaza canales (también para el contador, sin abrirle clientes ni chats)
    sb.rpc('cuadre_cobros', { p_negocio: n }),
    sb.from('integraciones').select('id, sistema, nombre, estado, nota, ultima_sincronizacion, creado').eq('negocio_id', n).order('creado'),
    traerTodo((a, b) => sb.from('asientos').select('id, fecha, descripcion, lineas').eq('negocio_id', n).order('fecha').order('id').range(a, b)),
    sb.from('cierres').select('mes, cerrado_el').eq('negocio_id', n),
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
    sb.from('ejercicios').select('anio').eq('negocio_id', n),
    sb.from('asientos_recurrentes').select('*').eq('negocio_id', n).order('creado'),
    sb.from('recordatorios').select('*').eq('negocio_id', n).order('creado'),
    sb.from('empleados').select('*').eq('negocio_id', n).order('nombre'),
    sb.from('planillas').select('*').eq('negocio_id', n).order('fecha'),
    sb.from('productos').select('*').eq('negocio_id', n).order('nombre'),
    sb.from('conteos').select('*').eq('negocio_id', n).order('fecha'),
    traerTodo((a, b) => sb.from('banco_filtros').select('patron, sentido, categoria, nombre, palabra, origen').eq('negocio_id', n).order('patron').order('sentido').range(a, b)),
  ]);
  // el código de Gmail para confirmar el reenvío (migración 005; sin ella, nada)
  const conf = await sb.from('cuadre_buzones').select('confirmacion_codigo, confirmacion_cuenta, confirmacion_el').eq('negocio_id', n).maybeSingle();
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
    cobranzas: (cbz.data ?? []).map(c => ({ ...c, monto: num(c.monto), itbms_retenido: num(c.itbms_retenido) })),
    cuentasContables: ccc.error ? [] : ccc.data ?? [],
    activos: (act.error ? [] : act.data ?? []).map(a => ({ ...a, costo: num(a.costo), valor_residual: num(a.valor_residual), depreciacion_inicial: num(a.depreciacion_inicial) })),
    categorias: cat.error ? [] : cat.data ?? [],
    notas: (nts.data ?? []).map(x => ({ ...x, monto: num(x.monto), itbms: num(x.itbms) })),
    ejercicios: eje.error ? [] : (eje.data ?? []).map(e => e.anio),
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
export const ROLES = [['contador', 'Contador', 'Lleva toda la contabilidad: banco, libros, planilla, cierre.'], ['registra', 'Registra', 'Anota ventas, gastos y facturas, y cuenta el inventario. No ve el banco, los libros ni los salarios.'], ['mira', 'Solo mira', 'Ve todo (libros, estados, banco) y no cambia nada. Para un socio o un gerente.']];
/** El panel del contador: cómo va cada negocio que lleva (sin abrirlo). */
export async function despacho() {
  if (modo !== 'real') {
    const R = mes(hoyPanama().slice(0, 7)), ult = cierres().slice().sort().pop() ?? null;
    return [{ id: 'demo', nombre: negocio().nombre, rol: 'dueno', ultimo_cierre: ult, por_revisar: porRevisar().length, sin_cuadrar: R.sinCuadrar, ventas_mes: R.entro, gastos_mes: R.salio, ultimo_registro: hoyPanama(), por_pagar_vencido: porPagar().filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0) },
      { id: 'demo-2', nombre: 'Taller Díaz', rol: 'contador', ultimo_cierre: mesAtras(3), por_revisar: 7, sin_cuadrar: 23, ventas_mes: 4120, gastos_mes: 2890.5, ultimo_registro: hoyPanama(), por_pagar_vencido: 640 },
      { id: 'demo-3', nombre: 'Clínica Sonrisa', rol: 'contador', ultimo_cierre: mesAtras(1), por_revisar: 0, sin_cuadrar: 2, ventas_mes: 11850, gastos_mes: 6230.2, ultimo_registro: mesAtras(0) + '-03', por_pagar_vencido: 0 }];
  }
  const { data, error } = await sb.rpc('cuadre_despacho');
  return error ? null : (data ?? []).map(x => ({ ...x, ventas_mes: num(x.ventas_mes), gastos_mes: num(x.gastos_mes), por_pagar_vencido: num(x.por_pagar_vencido) }));
}
/** Cambia al negocio elegido (un contador lleva varios) y recarga todo. */
export async function cambiarNegocio(id) {
  try { localStorage.setItem(ELEGIDO, id); } catch (_) {}
  if (modo !== 'real') return true;
  return (await cargarReal()) === true;
}
// tablero en vivo: una venta nueva (p. ej. de una conexión) se ve sin recargar
let canal = null, alCambiar = () => {};
export function cuandoCambie(fn) { alCambiar = fn; }
function escucharVentas() {
  if (canal || !sb) return;
  canal = sb.channel('cuadre-' + nid()).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ventas', filter: `negocio_id=eq.${nid()}` }, ({ new: v }) => {
    if (!v || D.ventas.some(x => x.id === v.id)) return;
    D.ventas.push({ ...v, monto: num(v.monto), itbms: num(v.itbms) }); cambio(); alCambiar('venta');
  }).on('postgres_changes', { event: '*', schema: 'public', table: 'bandeja', filter: `negocio_id=eq.${nid()}` }, ({ eventType, new: b, old }) => {
    // facturas que llegan por correo (las registra o deja para revisar el servidor)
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
function cargarDemo() {
  modo = 'demo'; cambio();
  try { D = JSON.parse(localStorage.getItem(CLAVE)); } catch (_) { D = null; }
  if (!D?.ventas || !D.asientos || !D.bandeja) { D = semilla(); D.extractos = extractosDemo(); llegadasDemo(); guardar(); }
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
  const hacer = (periodo, fecha, pago, extras = {}) => { const lineas = empleados.filter(e => e.pago === pago).map(e => ({ ...calcularLinea(e, pago, extras[e.cargo] ?? {}, T), ajustes: extras[e.cargo] ?? {} }));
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
    return { id: uuid(), origen, remitente, asunto, archivo, ruta: null, estado: 'para_revisar', automatico: false, gasto: r.sugerido, avisos: r.avisos, gasto_id: null, nota: '', recibido: hace(d) }; });
  const solo = { id: uuid(), fecha: dia(1), proveedor: 'Super 99', proveedor_ruc: '', concepto: 'Leche, huevos y mantequilla', categoria: 'Compras e insumos', monto: 96.3, itbms: 2.34, forma: 'tarjeta' };
  gastos.push(solo);
  bandeja.push({ id: uuid(), origen: 'correo', remitente: 'facturas@ejemplo.com', asunto: 'Comprobante de compra', archivo: 'comprobante.pdf', ruta: null, estado: 'registrado', automatico: true, gasto: solo, avisos: [], gasto_id: solo.id, nota: '', recibido: hace(0.8) },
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
    { id: uuid(), tabla: 'gastos', registro: solo.id, accion: 'crear', antes: null, despues: solo, correo: '', cuando: hace(0.8) },
    ...gastos.filter(g => g.fecha >= dia(10) && g !== solo).map(g => ({ id: uuid(), tabla: 'gastos', registro: g.id, accion: 'crear', antes: null, despues: g, correo: QUIEN_DEMO, cuando: cuando(g.fecha, '10:15') })),
    { id: uuid(), tabla: 'gastos', registro: texaco.id, accion: 'cambiar', antes: { monto: 80 }, despues: { monto: 85 }, correo: QUIEN_DEMO, cuando: cuando(texaco.fecha, '18:40') },
    ...ventas.filter(v => v.origen === 'manual').map(v => ({ id: uuid(), tabla: 'ventas', registro: v.id, accion: 'crear', antes: null, despues: v, correo: QUIEN_DEMO, cuando: cuando(v.fecha, '16:05') })),
    { id: uuid(), tabla: 'asientos', registro: asientoAporte.id, accion: 'crear', antes: null, despues: asientoAporte, correo: 'conta@despacho.com', cuando: cuando(asientoAporte.fecha, '09:30') },
  ].sort((a, b) => b.cuando.localeCompare(a.cuando));
  return {
    bandeja, buzon: 'demo1234', historial,
    negocios: [{ id: 'demo', nombre: 'Panadería Demo', rol: 'dueno' }], rol: 'dueno',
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

// ------------------------------------------------------------------ catálogos
export const FORMAS = [['transferencia', 'Transferencia'], ['tarjeta', 'Tarjeta'], ['yappy', 'Yappy'], ['efectivo', 'Efectivo'], ['otro', 'Otro']];
export const CATEGORIAS = ['Compras e insumos', 'Alquiler', 'Planilla', 'Servicios (luz, agua, internet)', 'Transporte y combustible', 'Publicidad', 'Comisiones y bancos', 'Impuestos', 'Mantenimiento', 'Otros'];
export const SISTEMAS = [['invu', 'Invu POS'], ['loyverse', 'Loyverse'], ['square', 'Square'], ['shopify', 'Shopify'], ['woocommerce', 'WooCommerce'], ['otro', 'Otro sistema']];
export const ITBMS = 0.07;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const formaValida = f => FORMAS.some(([x]) => x === f) ? f : 'otro';
/** Para ventas: además, «a crédito» (el cliente paga después; queda en Por cobrar hasta su vencimiento). */
export const FORMAS_VENTA = [...FORMAS.slice(0, 4), ['credito', 'A crédito (te paga después)'], ['otro', 'Otro']];
/** Para gastos: además, «a crédito» (se paga después; queda en Por pagar hasta su vencimiento). */
export const FORMAS_GASTO = [...FORMAS.slice(0, 4), ['credito', 'A crédito (pagar después)'], ['otro', 'Otro']];
const formaGasto = f => f === 'credito' ? 'credito' : formaValida(f);

// ------------------------------------------------------------------ bitácora
// En la cuenta real la escribe la base (migración 006: nadie la cambia ni la borra). En la demostración, aquí.
const QUIEN_DEMO = 'tu@negocio.com';
function anotar(tabla, registro, accion, antes = null, despues = null, correo = QUIEN_DEMO) {
  if (modo !== 'demo' || !D) return;
  (D.historial ??= []).unshift({ id: uuid(), tabla, registro, accion, antes, despues, correo, cuando: new Date().toISOString() });
  if (D.historial.length > 400) D.historial.length = 400;
}
/** Solo los campos que cambiaron: { antes, despues }, o null si no cambió nada. */
function diferencia(a, b) {
  const antes = {}, despues = {};
  for (const k of Object.keys({ ...a, ...b })) if (JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k])) { antes[k] = a?.[k] ?? null; despues[k] = b?.[k] ?? null; }
  return Object.keys(antes).length ? { antes, despues } : null;
}
let historialReal = null;
/** Los últimos cambios (quién, qué, cuándo y cómo estaba antes). */
export const historial = () => modo === 'real' ? historialReal ?? [] : D?.historial ?? [];
export async function cargarHistorial() {
  if (modo !== 'real') return true;
  const { data, error } = await sb.from('cuadre_historial').select('*').eq('negocio_id', nid()).order('cuando', { ascending: false }).limit(300);
  if (error) { historialReal = []; return false; }
  historialReal = data ?? []; return true;
}
/** Lo anulado (no se borra: queda con su motivo). */
export const anulados = () => [...(D?.ventas ?? []).filter(v => v.anulado_el).map(v => ({ ...v, tipo: 'venta' })), ...(D?.gastos ?? []).filter(g => g.anulado_el).map(g => ({ ...g, tipo: 'gasto' })),
  ...(D?.asientos ?? []).filter(a => a.anulado_el).map(a => ({ ...a, tipo: 'asiento' }))].sort((a, b) => String(b.anulado_el).localeCompare(String(a.anulado_el)));
function marcarAnulado(lista, tabla, id, motivo) {
  const x = lista.find(y => y.id === id);
  motivo = String(motivo ?? '').trim().slice(0, 300);
  if (!x || x.anulado_el) return { error: 'No se encontró.' };
  if (mesCerrado(x.fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  if (motivo.length < 3) return { error: 'Escribe por qué se anula.' };
  x.anulado_el = new Date().toISOString(); x.motivo_anulacion = motivo;
  enSupabase(sb?.from(tabla).update({ anulado_el: x.anulado_el, motivo_anulacion: motivo }).eq('id', id));
  anotar(tabla, id, 'anular', { anulado_el: null }, { anulado_el: x.anulado_el, motivo_anulacion: motivo });
  return { ok: true, registro: x };
}

// ------------------------------------------------------------------ ventas (lo que entra)
export const ventas = () => (D?.ventas ?? []).filter(v => !v.anulado_el && !v.apertura);
/** También las facturas por cobrar de los saldos iniciales (no son ventas del período, pero se cobran). */
export const ventasConApertura = () => (D?.ventas ?? []).filter(v => !v.anulado_el);
export const cobrosCanales = () => D?.cobros ?? [];
function limpiarVenta(v) {
  const monto = Math.abs(centavos(v?.monto));
  const x = { fecha: FECHA.test(v?.fecha ?? '') ? v.fecha : hoyPanama(), cliente: String(v?.cliente ?? '').trim().slice(0, 80), cliente_ruc: String(v?.cliente_ruc ?? '').trim().slice(0, 40), concepto: String(v?.concepto ?? '').trim().slice(0, 160),
    sucursal: String(v?.sucursal ?? '').trim().slice(0, 60), monto, itbms: Math.min(Math.abs(centavos(v?.itbms)), monto), forma: v?.forma === 'credito' ? 'credito' : formaValida(v?.forma), vence: null, numero_factura: String(v?.numero_factura ?? '').trim().slice(0, 40), tasa_itbms: undefined };
  x.tasa_itbms = [7, 10, 15].includes(+v?.tasa_itbms) || (+v?.tasa_itbms === 0 && v?.tasa_itbms !== '' && v?.tasa_itbms != null && !x.itbms) ? +v.tasa_itbms : tasaDe(x);   // tasa 0 con ITBMS: se deduce
  if (x.forma === 'credito') x.vence = FECHA.test(v?.vence ?? '') && v.vence >= x.fecha ? v.vence : venceCliente(x.fecha, D?.clientes?.[claveCliente(x)]?.dias_credito);
  return x;
}
export const cierres = () => D?.cierres ?? [];
export const mesCerrado = f => cierres().includes(String(f || '').slice(0, 7));
export function agregarVentas(lista, origen = 'manual') {
  const nuevas = lista.map(v => ({ id: uuid(), ...limpiarVenta(v), origen, referencia: String(v?.referencia ?? '').slice(0, 60) })).filter(v => v.monto > 0 && !mesCerrado(v.fecha));
  if (!nuevas.length) return [];
  D.ventas.push(...nuevas);
  enSupabase(sb?.from('ventas').insert(nuevas.map(v => ({ ...v, negocio_id: nid() }))));
  for (const v of nuevas) anotar('ventas', v.id, 'crear', null, v);
  guardar(); return nuevas;
}
export function editarVenta(vid, cambios) {
  const v = ventas().find(x => x.id === vid); if (!v || v.origen !== 'manual' || mesCerrado(v.fecha) || mesCerrado(cambios?.fecha)) return null;
  const ya = cobradoPorVenta(cobranzas()).get(vid) ?? 0;
  if (ya && ((cambios?.forma ?? v.forma) !== 'credito' || Math.abs(centavos(cambios?.monto ?? v.monto)) < ya)) return { error: `Esta venta ya tiene cobros (${dineroTexto(ya)}): sigue a crédito y el total no puede ser menor.` };
  const antes = { ...v };
  Object.assign(v, limpiarVenta({ ...v, ...cambios }));
  const dif = diferencia(antes, v); if (dif) anotar('ventas', vid, 'cambiar', dif.antes, dif.despues);
  const { id: _i, origen: _o, referencia: _r, anulado_el: _a, anulado_por: _ap, motivo_anulacion: _m, ...datos } = v;
  enSupabase(sb?.from('ventas').update(datos).eq('id', vid)); guardar(); return v;
}
/** Anular una venta (no se borra: queda en la historia con su motivo). */
export function anularVenta(vid, motivo) {
  if (cobranzas().some(c => c.venta_id === vid)) return { error: 'Esta venta tiene cobros: anula primero los cobros.' };
  if (notas().some(n => n.ref_id === vid)) return { error: 'Esta venta tiene notas de crédito: anúlalas primero.' };
  const r = marcarAnulado(D?.ventas ?? [], 'ventas', vid, motivo); if (r.error) return r;
  for (const m of banco().filter(x => x.cuadra_tipo === 'venta' && x.cuadra_id === vid)) cuadrar(m.id, null);
  guardar(); return r;
}

// ------------------------------------------------------------------ gastos (lo que sale)
export const gastos = () => (D?.gastos ?? []).filter(g => !g.anulado_el && !g.apertura);
/** También las facturas por pagar de los saldos iniciales (no son gastos del período, pero se pagan). */
export const gastosConApertura = () => (D?.gastos ?? []).filter(g => !g.anulado_el);
function limpiarGasto(g) {
  const monto = Math.abs(centavos(g?.monto));
  const x = { fecha: FECHA.test(g?.fecha ?? '') ? g.fecha : hoyPanama(), proveedor: String(g?.proveedor ?? '').trim().slice(0, 80), proveedor_ruc: String(g?.proveedor_ruc ?? '').trim().slice(0, 40), concepto: String(g?.concepto ?? '').trim().slice(0, 160),
    categoria: categorias().includes(g?.categoria) ? g.categoria : 'Otros', monto, itbms: Math.min(Math.abs(centavos(g?.itbms)), monto), forma: formaGasto(g?.forma), vence: null, numero_factura: String(g?.numero_factura ?? '').trim().slice(0, 40), tasa_itbms: undefined };
  x.tasa_itbms = [7, 10, 15].includes(+g?.tasa_itbms) || (+g?.tasa_itbms === 0 && g?.tasa_itbms !== '' && g?.tasa_itbms != null && !x.itbms) ? +g.tasa_itbms : tasaDe(x);
  if (x.forma === 'credito') x.vence = FECHA.test(g?.vence ?? '') && g.vence >= x.fecha ? g.vence : venceSugerido(x.fecha, detalleProveedor(x)?.dias_credito);
  return x;
}
export function agregarGastos(lista) {
  const nuevos = lista.map(g => ({ id: uuid(), ...limpiarGasto(g) })).filter(g => g.monto > 0 && !mesCerrado(g.fecha));
  if (!nuevos.length) return [];
  D.gastos.push(...nuevos);
  enSupabase(sb?.from('gastos').insert(nuevos.map(g => ({ ...g, negocio_id: nid() }))));
  for (const g of nuevos) anotar('gastos', g.id, 'crear', null, g);
  guardar(); return nuevos;
}
export function editarGasto(gid, cambios) {
  const g = gastos().find(x => x.id === gid); if (!g || mesCerrado(g.fecha) || mesCerrado(cambios?.fecha)) return null;
  const ya = pagadoPorFactura(pagos()).get(gid) ?? 0;
  if (ya && (formaGasto(cambios?.forma ?? g.forma) !== 'credito' || Math.abs(centavos(cambios?.monto ?? g.monto)) < ya)) return { error: `Esta factura ya tiene pagos (${dineroTexto(ya)}): sigue a crédito y el total no puede ser menor.` };
  const antes = { ...g };
  Object.assign(g, limpiarGasto({ ...g, ...cambios }));
  const dif = diferencia(antes, g); if (dif) anotar('gastos', gid, 'cambiar', dif.antes, dif.despues);
  const { id: _i, anulado_el: _a, anulado_por: _ap, motivo_anulacion: _m, ...datos } = g;
  enSupabase(sb?.from('gastos').update(datos).eq('id', gid)); guardar(); return g;
}
/** Anular un gasto (no se borra: queda en la historia con su motivo). */
export function anularGasto(gid, motivo) {
  if (pagos().some(p => p.gasto_id === gid)) return { error: 'Esta factura tiene pagos: anula primero los pagos.' };
  if (notas().some(n => n.ref_id === gid)) return { error: 'Esta factura tiene notas de crédito: anúlalas primero.' };
  if (activos().some(a => a.gasto_id === gid)) return { error: 'Con este gasto se registró un activo fijo: anula primero el activo (Libros → Activos fijos).' };
  const r = marcarAnulado(D?.gastos ?? [], 'gastos', gid, motivo); if (r.error) return r;
  for (const m of banco().filter(x => x.cuadra_tipo === 'gasto' && x.cuadra_id === gid)) cuadrar(m.id, null);
  guardar(); return r;
}

// ------------------------------------------------------------------ banco
export const banco = () => D?.banco ?? [];
export function agregarMovimientos(lista, cuentaId = null) {
  const clave = m => `${m.cuenta_id || ''}|${m.fecha}|${centavos(m.monto)}|${String(m.descripcion).trim().toLowerCase()}`;
  // cuántas veces ya estaba cada movimiento: dos «ACH 0.50» iguales el mismo día son dos cargos de verdad
  const ya = new Map(); for (const m of banco()) ya.set(clave(m), (ya.get(clave(m)) ?? 0) + 1);
  const nuevos = [];
  for (const m of lista) {
    const x = { fecha: m.fecha, descripcion: String(m.descripcion ?? '').trim().slice(0, 160), monto: centavos(m.monto), referencia: String(m.referencia ?? '').trim().slice(0, 60), cuenta_id: cuentaId };
    if (!FECHA.test(x.fecha) || !x.monto || mesCerrado(x.fecha)) continue;
    const k = clave(x), n = ya.get(k) ?? 0; if (n) { ya.set(k, n - 1); continue; }
    nuevos.push({ id: uuid(), ...x, cuadra_tipo: null, cuadra_id: null });
  }
  if (nuevos.length) { D.banco.push(...nuevos); enSupabase(sb?.from('movimientos_banco').insert(nuevos.map(m => ({ ...m, negocio_id: nid() })))); anotar('movimientos_banco', '', 'crear', null, { movimientos: nuevos.length }); guardar(); }
  return { nuevos: nuevos.length, repetidos: lista.length - nuevos.length };
}
export function borrarMovimiento(mid) {
  if (mesCerrado(banco().find(x => x.id === mid)?.fecha)) return false;
  const m = banco().find(x => x.id === mid);
  D.banco = banco().filter(x => x.id !== mid);
  if (m) anotar('movimientos_banco', mid, 'borrar', m, null);
  enSupabase(sb?.from('movimientos_banco').delete().eq('id', mid)); guardar();
}
export function cuadrar(mid, tipo, refId = null) {
  const m = banco().find(x => x.id === mid); if (!m || mesCerrado(m.fecha)) return;
  if (tipo === 'pagar') {   // pagar una factura a crédito con este movimiento
    const r = registrarPago({ gasto_id: refId, fecha: m.fecha, monto: -m.monto, forma: 'transferencia', nota: m.descripcion, sinCuadrar: true });
    if (r.error) { alFallar(r.error); return; }
    tipo = 'pago'; refId = r.pago.id;
  }
  if (tipo === 'cobrar') {   // cobrar una venta a crédito con este movimiento
    const r = registrarCobro({ venta_id: refId, fecha: m.fecha, monto: m.monto, forma: 'transferencia', nota: m.descripcion, sinCuadrar: true });
    if (r.error) { alFallar(r.error); return; }
    tipo = 'cobranza'; refId = r.cobranza.id;
  }
  const antes = { cuadra_tipo: m.cuadra_tipo, cuadra_id: m.cuadra_id };
  m.cuadra_tipo = ['venta', 'cobro', 'gasto', 'pago', 'cobranza', 'nota', 'otro'].includes(tipo) ? tipo : null;
  m.cuadra_id = m.cuadra_tipo && m.cuadra_tipo !== 'otro' ? refId : null;
  m.contra_cuenta = null; m.partes = null;
  const dif = diferencia(antes, { cuadra_tipo: m.cuadra_tipo, cuadra_id: m.cuadra_id }); if (dif) anotar('movimientos_banco', mid, 'cambiar', { ...dif.antes, descripcion: m.descripcion }, dif.despues);
  enSupabase(sb?.from('movimientos_banco').update({ cuadra_tipo: m.cuadra_tipo, cuadra_id: m.cuadra_id, contra_cuenta: null, partes: null }).eq('id', mid)); guardar();
}
const diasEntre = (a, b) => Math.abs(new Date(a + 'T00:00') - new Date(b + 'T00:00')) / DIA;
/** Lo que Enlaza Cuentas aprendió de lo ya cuadrado: qué sucursal es cada número de comercio y cuánto cobra cada plataforma. */
function aprendido() {
  return memo('aprendido', () => {
    const porId = new Map(ventas().map(v => [v.id, v])), cuadrados = [], plataformas = [];
    for (const m of banco()) {
      const ids = [...(m.cuadra_tipo === 'venta' && m.cuadra_id ? [m.cuadra_id] : []), ...(m.partes ?? []).filter(p => p.tipo === 'venta' && p.id).map(p => p.id)];
      const vs = ids.map(i => porId.get(i)).filter(Boolean);
      if (!vs.length) continue;
      cuadrados.push({ descripcion: m.descripcion, sucursales: vs.map(v => v.sucursal) });
      const pl = plataformaDe(vs[0]), total = vs.reduce((x, v) => x + v.monto, 0);
      if (pl && total > 0) plataformas.push({ plataforma: pl, pct: (total - m.monto) / total * 100 });
    }
    return { comercios: comerciosAprendidos(cuadrados), tasas: tasasAprendidas(plataformas) };
  });
}
/** Si ya se sabe de qué sucursal es el comercio del depósito, solo ventas de esa sucursal. */
function delComercio(m, v) { if (canalDelMovimiento(m.descripcion) !== 'tarjeta') return true; const s = aprendido().comercios[comercioDe(m.descripcion)]; return !s || v.sucursal === s; }
/** Lo que no cambia de un movimiento a otro al buscar candidatos: lo ya usado y las listas por monto (una vez por versión). */
function contextoCandidatos() {
  return memo('ctx-candidatos', () => {
    const usados = new Set(banco().flatMap(x => [...(x.cuadra_id ? [`${x.cuadra_tipo}:${x.cuadra_id}`] : []), ...(x.partes ?? []).filter(p => p.id).map(p => `${p.tipo}:${p.id}`)]));
    const porMonto = (l, monto) => { const M = new Map(); for (const x of l) { const k = Math.round(Math.abs(monto(x)) * 100); (M.get(k) ?? M.set(k, []).get(k)).push(x); } return M; };
    return { usados, ventas: porMonto(ventas(), v => v.monto), gastos: porMonto(gastos(), g => g.monto), cobrar: porMonto(porCobrar(), x => x.saldo), pagar: porMonto(porPagar(), x => x.saldo),
      notas: porMonto(notas(), n => n.monto), cobranzas: porMonto(cobranzas(), c => c.monto), pagos: porMonto(pagos(), p => p.monto), cobros: porMonto(cobrosCanales(), c => c.monto) };
  });
}
/** Con qué puede cuadrar: ventas y cobros (si entró) o gastos (si salió) del mismo monto; los de fecha más cercana primero. */
export function candidatos(m, ctx = contextoCandidatos()) {
  const { usados } = ctx, k = Math.round(Math.abs(m.monto) * 100), de = M => M.get(k) ?? [];
  const libre = clave => !usados.has(clave) || false;
  const lista = m.monto > 0
    // lo cobrado o pagado en efectivo no pasa por el banco (un depósito de efectivo se clasifica: caja → banco)
    ? [...de(ctx.cobrar).filter(x => libre(`cobrar:${x.venta.id}`)).map(x => ({ tipo: 'cobrar', id: x.venta.id, desde: x.venta.fecha, fecha: x.vence, texto: `Cobro a ${x.venta.cliente} (venta del ${x.venta.fecha})` })),
       ...de(ctx.notas).filter(n => n.tipo === 'compra' && !['credito', 'efectivo'].includes(n.forma) && libre(`nota:${n.id}`)).map(n => ({ tipo: 'nota', id: n.id, fecha: n.fecha, texto: `Devolución de ${facturaDe(n)?.proveedor || 'proveedor'} (nota de crédito)` })),
       ...de(ctx.cobranzas).filter(c => c.forma !== 'efectivo' && libre(`cobranza:${c.id}`)).map(c => ({ tipo: 'cobranza', id: c.id, fecha: c.fecha, texto: `Cobro a ${(D.ventas ?? []).find(v => v.id === c.venta_id)?.cliente || 'cliente'}` })),
       ...de(ctx.ventas).filter(v => libre(`venta:${v.id}`) && ventaDelCanal(m, v) && delComercio(m, v)).map(v => ({ tipo: 'venta', id: v.id, fecha: v.fecha, texto: `Venta · ${v.sucursal || v.cliente || v.concepto}` })),
       ...de(ctx.cobros).filter(c => libre(`cobro:${c.id}`)).map(c => ({ tipo: 'cobro', id: c.id, fecha: c.pagado_el.slice(0, 10), texto: `Cobro #${String(c.numero ?? '').padStart(4, '0')} · ${c.cliente}` }))]
    : [...de(ctx.gastos).filter(g => g.forma !== 'credito' && g.forma !== 'efectivo' && libre(`gasto:${g.id}`)).map(g => ({ tipo: 'gasto', id: g.id, fecha: g.fecha, texto: `Gasto · ${g.proveedor || g.concepto}` })),
       // facturas a crédito: el movimiento es su pago (se registra al elegirlo) o un pago ya registrado sin cuadrar
       ...de(ctx.pagar).filter(x => libre(`pagar:${x.gasto.id}`)).map(x => ({ tipo: 'pagar', id: x.gasto.id, desde: x.gasto.fecha, fecha: x.vence, texto: `Pago a ${x.gasto.proveedor} (factura del ${x.gasto.fecha})` })),
       ...de(ctx.notas).filter(n => n.tipo === 'venta' && !['credito', 'efectivo'].includes(n.forma) && libre(`nota:${n.id}`)).map(n => ({ tipo: 'nota', id: n.id, fecha: n.fecha, texto: `Devolución a ${facturaDe(n)?.cliente || 'cliente'} (nota de crédito)` })),
       ...de(ctx.pagos).filter(p => p.forma !== 'efectivo' && libre(`pago:${p.id}`)).map(p => ({ tipo: 'pago', id: p.id, fecha: p.fecha, texto: `Pago a ${(D.gastos ?? []).find(g => g.id === p.gasto_id)?.proveedor || 'proveedor'}` }))];
  // una factura a crédito se puede pagar o cobrar en cualquier día entre su fecha y su vencimiento
  return lista.map(c => ({ ...c, dias: c.desde && m.fecha >= c.desde && m.fecha <= c.fecha ? 0 : diasEntre(c.fecha, m.fecha) })).sort((a, b) => a.dias - b.dias);
}
export function textoCuadre(m) {
  if (m.cuadra_tipo === 'otro') return 'Otro';
  if (m.cuadra_tipo === 'venta') { const v = ventas().find(x => x.id === m.cuadra_id); return v ? `Venta · ${v.sucursal || v.cliente || v.concepto}` : 'Venta'; }
  if (m.cuadra_tipo === 'cobro') { const c = cobrosCanales().find(x => x.id === m.cuadra_id); return c ? `Cobro · ${c.cliente}` : 'Cobro'; }
  if (m.cuadra_tipo === 'gasto') { const g = gastos().find(x => x.id === m.cuadra_id); return g ? `Gasto · ${g.proveedor || g.concepto}` : 'Gasto'; }
  if (m.cuadra_tipo === 'nota') { const n = (D.notas ?? []).find(x => x.id === m.cuadra_id), f = n && facturaDe(n); return f ? `Nota de crédito · ${n.tipo === 'venta' ? f.cliente : f.proveedor}` : 'Nota de crédito'; }
  if (m.cuadra_tipo === 'cobranza') { const c = (D.cobranzas ?? []).find(x => x.id === m.cuadra_id), v = c && (D.ventas ?? []).find(x => x.id === c.venta_id); return v ? `Cobro a ${v.cliente}` : 'Cobro a cliente'; }
  if (m.cuadra_tipo === 'pago') { const p = (D.pagos ?? []).find(x => x.id === m.cuadra_id), g = p && (D.gastos ?? []).find(x => x.id === p.gasto_id); return g ? `Pago a ${g.proveedor}` : 'Pago a proveedor'; }
  return 'Sin cuadrar';
}
/** Cuadra solos los movimientos con un candidato claro (mismo monto, hasta 7 días). Devuelve cuántos. */
export function cuadrarSolos() {
  let n = 0;
  const ctx = contextoCandidatos();   // se calcula una vez; lo que se va usando se anota aquí mismo
  for (const m of banco().filter(x => !x.cuadra_tipo).sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const c = candidatos(m, ctx).filter(x => x.dias <= 7);
    if (c.length && (c.length === 1 || c[0].dias < c[1].dias)) { cuadrar(m.id, c[0].tipo, c[0].id); ctx.usados.add(`${c[0].tipo}:${c[0].id}`); n++; }
  }
  return n + aplicarReglas();   // lo que queda, por las reglas del negocio
}
/** Un movimiento que salió del banco sin factura cargada → gasto, y quedan cuadrados. */
export function gastoDesdeMovimiento(mid) {
  const m = banco().find(x => x.id === mid); if (!m || m.monto >= 0) return null;
  const comision = /comisi|cargo|manejo|intereses/i.test(m.descripcion);
  const [g] = agregarGastos([{ fecha: m.fecha, proveedor: m.descripcion, concepto: comision ? 'Cargo del banco' : '', categoria: comision ? 'Comisiones y bancos' : 'Otros', monto: -m.monto, forma: 'transferencia' }]);
  if (g) cuadrar(mid, 'gasto', g.id); return g;
}
/** Un depósito sin venta registrada (p. ej. efectivo del día) → venta, y quedan cuadrados. */
export function ventaDesdeMovimiento(mid) {
  const m = banco().find(x => x.id === mid); if (!m || m.monto <= 0) return null;
  const [v] = agregarVentas([{ fecha: m.fecha, cliente: '', concepto: m.descripcion, monto: m.monto, itbms: cobraItbms() ? m.monto * ITBMS / (1 + ITBMS) : 0, forma: /efectivo/i.test(m.descripcion) ? 'transferencia' : 'transferencia' }]);
  if (v) cuadrar(mid, 'venta', v.id); return v;
}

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
  enSupabase(sb?.from('banco_filtros').upsert({ ...f, negocio_id: nid() }, { onConflict: 'negocio_id,patron,sentido' })); guardar();
  return { ok: true };
}
/** Las reglas que se pueden crear de los filtros (tipos que van a una cuenta fija), sin repetir las que ya existen. */
export function reglasDeFiltros() {
  const ya = new Set(reglas().map(r => `${r.sentido}|${String(r.contiene).toUpperCase()}`)), vistas = new Set();
  const cuantos = new Map(); for (const m of banco()) { const k = `${m.monto > 0 ? 'entra' : 'sale'}|${patronDe(m.descripcion)}`; cuantos.set(k, (cuantos.get(k) ?? 0) + 1); }
  return filtrosBanco().map(f => ({ f, r: reglaDeFiltro(f) })).filter(({ r }) => r && !ya.has(`${r.sentido}|${r.contiene}`) && !vistas.has(`${r.sentido}|${r.contiene}`) && vistas.add(`${r.sentido}|${r.contiene}`))
    .map(({ f, r }) => ({ ...r, n: cuantos.get(`${f.sentido}|${f.patron}`) ?? 0, tipo: TIPOS_BANCO[f.categoria].nombre })).sort((a, b) => b.n - a.n);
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


// ------------------------------------------------------------------ contabilidad: asientos, cierre y contador
export const asientosManuales = () => (D?.asientos ?? []).filter(a => !a.anulado_el);
/** Todos los asientos (los de ventas, cobros, gastos y los de ajuste), para los libros y los estados. */
/** El catálogo completo: el base, las cuentas bancarias y las cuentas que agregó el contador. */
export function catalogo() { refrescarCuentas(); return catalogoCompleto(); }
function refrescarCuentas() {
  cuentasPropias([...cuentasBancarias().map(c => [c.cuenta_contable, `Banco · ${c.nombre}`, 'activo']), ...(D?.cuentasContables ?? []).filter(c => c.activa !== false).map(c => [c.codigo, c.nombre, c.tipo])]);
}
export function libro() { return memo('libro', libroSinMemo); }
function libroSinMemo() {
  refrescarCuentas();
  return numerar(calcularAsientos({
    ventas: ventas(), gastos: gastos(), manuales: asientosManuales(),
    banco: banco().filter(m => m.cuadra_tipo === 'varios' || (m.cuadra_tipo === 'otro' && m.contra_cuenta)).map(m => ({ id: m.id, fecha: m.fecha, descripcion: m.descripcion, monto: m.monto, cuenta: cuentaContableDe(m), contra: m.contra_cuenta, partes: m.partes })),
    cuentaPorRef: cuadradosConBanco(), activos: activos(), hasta: hoyPanama(), recurrentes: D?.recurrentes ?? [], ejercicios: ejercicios(),
    otros: [...planillas().filter(p => p.estado === 'aprobada').map(asientoPlanilla), ...ajustesInventario(conteos(), inventarioInicial()).asientos], cuentaCategoria: new Map((D?.categorias ?? []).filter(c => c.activa !== false).map(c => [c.nombre, c.cuenta])),
    notas: notas().map(n => { const f = facturaDe(n); return { ...n, nombre: f ? (n.tipo === 'venta' ? f.cliente : f.proveedor) : '', cuentaGasto: n.tipo === 'compra' && f ? cuentaDeCategoria(f.categoria) : '' }; }),
    cobranzas: cobranzas().map(c => { const v = (D.ventas ?? []).find(x => x.id === c.venta_id); return { ...c, cliente: v?.cliente || '', factura: v ? `venta del ${v.fecha}` : '' }; }),
    pagos: pagos().map(p => { const g = (D.gastos ?? []).find(x => x.id === p.gasto_id); return { ...p, proveedor: g?.proveedor || '', factura: g ? `factura del ${g.fecha}` : '' }; }),
    cobros: cobrosCanales().map(c => ({ id: c.id, fecha: c.pagado_el.slice(0, 10), cliente: c.cliente, referencia: `#${String(c.numero ?? '').padStart(4, '0')}`, monto: c.monto, itbms: cobraItbms() ? centavos(c.monto * ITBMS / (1 + ITBMS)) : 0 })),
  }));
}
export function agregarAsiento({ fecha, descripcion, lineas }) {
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const a = { id: uuid(), fecha, descripcion: String(descripcion ?? '').trim().slice(0, 200), lineas: lineas.map(l => ({ cuenta: String(l.cuenta), debe: centavos(l.debe), haber: centavos(l.haber) })).filter(l => l.debe || l.haber) };
  D.asientos.push(a);
  enSupabase(sb?.from('asientos').insert({ ...a, negocio_id: nid(), creado_por: usuario?.id ?? null }));
  anotar('asientos', a.id, 'crear', null, a);
  guardar(); return { asiento: a };
}
export function anularAsiento(aid, motivo) {
  const r = marcarAnulado(D?.asientos ?? [], 'asientos', aid, motivo); if (!r.error) guardar(); return r;
}
export function cerrarMes(m) {
  if (mesCerrado(m)) return;
  D.cierres.push(m); anotar('cierres', m, 'cerrar');
  enSupabase(sb?.from('cierres').insert({ negocio_id: nid(), mes: m, cerrado_por: usuario?.id ?? null })); guardar();
}
export function reabrirMes(m) {
  if (ejercicios().includes(+m.slice(0, 4))) return { error: `El año ${m.slice(0, 4)} está cerrado: reábrelo primero.` };
  D.cierres = cierres().filter(x => x !== m); anotar('cierres', m, 'reabrir');
  enSupabase(sb?.from('cierres').delete().eq('negocio_id', nid()).eq('mes', m)); guardar();
}
/** Lo que conviene revisar antes de cerrar el mes (lista de cierre). */
export function listaDeCierre(m) {
  const R = mes(m);
  return [
    { id: 'banco', ok: R.banco.length > 0, texto: 'Subiste el extracto del banco del mes', ayuda: 'Sin extracto no se puede saber si falta algo.' },
    { id: 'cuadre', ok: R.banco.length > 0 && R.sinCuadrar === 0, texto: 'Todo el banco está cuadrado', ayuda: `${R.sinCuadrar} movimientos sin cuadrar.` },
    { id: 'gastos', ok: R.gastos.length > 0, texto: 'Hay gastos registrados', ayuda: 'Un mes sin gastos suele ser un mes con facturas sin subir.' },
    ...(productos().length ? [{ id: 'inventario', ok: conteos().some(c => c.estado === 'aprobado' && c.fecha.startsWith(m)), texto: 'Contaste el inventario del mes', ayuda: 'Sin el conteo, el costo de ventas queda igual a las compras del mes.' }] : []),
    { id: 'ruc', ok: R.gastos.every(g => g.proveedor_ruc || g.monto < 50), texto: 'Las facturas grandes tienen el RUC del proveedor', ayuda: 'Lo pide el informe de compras de la DGI.' },
    ...(() => { const F = fijos(m).filter(f => f.estado !== 'llego'); return F.length || fijos(m).length ? [{ id: 'fijos', ok: !F.length, texto: 'Llegaron las facturas fijas del mes', ayuda: `Faltan: ${F.map(f => `${f.proveedor} (${dineroTexto(f.monto)})`).join(', ')}.` }] : []; })(),
    (() => { const I = itbms430(m); return { id: 'itbms', ok: true, texto: I.aPagar ? `ITBMS del mes: ${dineroTexto(I.aPagar)} por pagar` : `ITBMS del mes: ${dineroTexto(I.saldoSiguiente)} a favor`, ayuda: 'Formulario 430, en o antes del 15 del mes siguiente. Míralo en la pestaña Impuestos.' }; })(),
    (() => { const F = compras43(m).filter(f => f.falta); return { id: 'compras43', ok: !F.length, texto: 'El informe de compras tiene RUC y número de factura', ayuda: `${plural2(F.length, 'compra')} sin RUC o sin número de factura.` }; })(),
  ];
}
const plural2 = (n, p) => `${n} ${n === 1 ? p : p + 's'}`;
// el contador: el dueño lo invita por correo; al entrar con ese correo, queda con acceso solo a Enlaza Cuentas
export const equipo = () => D?.equipo ?? { invitaciones: [], contadores: [] };
export async function cargarEquipo() {
  if (modo !== 'real') return equipo();
  const [inv, con] = await Promise.all([
    sb.from('invitaciones_contador').select('*').eq('negocio_id', nid()).order('creado'),
    sb.from('contadores').select('user_id, correo, desde, rol').eq('negocio_id', nid()),
  ]);
  D.equipo = { invitaciones: inv.error ? [] : inv.data, contadores: con.error ? [] : con.data };
  return D.equipo;
}
export async function cambiarRol(userId, nuevo) {
  if (!ROLES.some(([r]) => r === nuevo)) return false;
  if (modo === 'real') { const { error } = await sb.from('contadores').update({ rol: nuevo }).eq('negocio_id', nid()).eq('user_id', userId); if (error) return false; }
  const c = equipo().contadores.find(x => x.user_id === userId); if (c) c.rol = nuevo;
  anotar('contadores', userId, 'cambiar', null, { rol: nuevo, correo: c?.correo ?? '' }); guardar(); return true;
}
export async function invitarContador(correo, rolNuevo = 'contador') {
  if (!ROLES.some(([r]) => r === rolNuevo)) rolNuevo = 'contador';
  correo = String(correo ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { error: 'Escribe un correo válido.' };
  if (equipo().invitaciones.some(i => i.correo === correo)) return { error: 'Ya invitaste a ese correo.' };
  const x = { id: uuid(), correo, rol: rolNuevo, creado: new Date().toISOString(), aceptada_el: null };
  if (modo === 'real') {
    const { error } = await sb.from('invitaciones_contador').insert({ id: x.id, negocio_id: nid(), correo, ...(rolNuevo !== 'contador' ? { rol: rolNuevo } : {}) });
    if (error) return { error: 'No se pudo enviar la invitación. Inténtalo otra vez.' };
  }
  D.equipo.invitaciones.push(x); guardar(); return { invitacion: x };
}
export async function quitarInvitacion(id) {
  if (modo === 'real') { const { error } = await sb.from('invitaciones_contador').delete().eq('id', id); if (error) return false; }
  D.equipo.invitaciones = equipo().invitaciones.filter(x => x.id !== id); guardar(); return true;
}
export async function quitarContador(userId) {
  if (modo === 'real') { const { error } = await sb.from('contadores').delete().eq('negocio_id', nid()).eq('user_id', userId); if (error) return false; }
  D.equipo.contadores = equipo().contadores.filter(x => x.user_id !== userId); guardar(); return true;
}

// ------------------------------------------------------------------ bandeja automática de facturas
// Lo que llega (por correo o subido) se revisa contra lo que ya hay: lo claro se registra solo; lo dudoso queda aquí.
export const bandeja = () => D?.bandeja ?? [];
export const porRevisar = () => bandeja().filter(b => b.estado === 'para_revisar');
/** El código que mandó Gmail para confirmar el reenvío (vale unas horas; después ya no se muestra). */
export const confirmacionGmail = () => { const c = D?.confirmacion; return c?.confirmacion_codigo && Date.now() - new Date(c.confirmacion_el) < 2 * 86400000 ? { codigo: c.confirmacion_codigo, cuenta: c.confirmacion_cuenta || '', el: c.confirmacion_el } : null; };
export const direccionFacturas = () => D?.buzon ? `facturas-${D.buzon}@correo.enlazastudio.com` : '';
const datosRevision = () => ({ gastos: gastos(), banco: banco(), cierres: cierres() });
/** Vuelve a revisar con lo que hay ahora (otra factura pudo registrarse después). */
export const revisarDeNuevo = g => revisar(g, datosRevision());
function guardarFila(f, nueva = false) {
  if (nueva) { D.bandeja.unshift(f); enSupabase(sb?.from('bandeja').insert({ ...f, negocio_id: nid() })); }
  else enSupabase(sb?.from('bandeja').update({ estado: f.estado, automatico: f.automatico, gasto: f.gasto, avisos: f.avisos, gasto_id: f.gasto_id, datos: f.datos ?? null, registro_id: f.registro_id ?? null }).eq('id', f.id));
  guardar();
}
function registrar(g) {
  const [nuevo] = agregarGastos([g]); if (!nuevo) return null;
  // solo lo que se pagó por el banco: a crédito todavía no salió dinero; en efectivo salió de la caja
  const porBanco = nuevo.forma !== 'credito' && nuevo.forma !== 'efectivo';
  const mov = porBanco && permisos().contabilidad ? candidatoBanco(nuevo, banco()) : null; if (mov) cuadrar(mov.id, 'gasto', nuevo.id);
  return nuevo;
}
/** Facturas leídas de un archivo subido: cada una se revisa; las claras se registran solas. */
async function subirOriginal(file) {
  if (modo !== 'real' || !file || !/^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type)) return null;
  const r = `${nid()}/${uuid()}-${String(file.name).normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80)}`;
  const { error } = await sb.storage.from('cuadre-documentos').upload(r, file, { contentType: file.type });
  return error ? null : r;
}
export async function aLaBandeja(archivo, leidos, file = null, ruta = undefined) {
  if (ruta === undefined) ruta = await subirOriginal(file);
  const base = { origen: 'subido', remitente: correoUsuario() || '', asunto: '', archivo: String(archivo).slice(0, 160), ruta, nota: '', recibido: new Date().toISOString(), visto: true };
  if (!leidos.length) { guardarFila({ id: uuid(), ...base, estado: 'error', automatico: false, gasto: null, avisos: [], gasto_id: null, nota: 'No encontramos una factura en este archivo.' }, true); return { solos: 0, revisar: 0 }; }
  let solos = 0, revisarN = 0;
  for (const leido of leidos) {
    const r = revisarDeNuevo(leido), nuevo = r.seguro ? registrar(r.sugerido) : null;
    guardarFila({ id: uuid(), ...base, estado: nuevo ? 'registrado' : 'para_revisar', automatico: !!nuevo, gasto: r.sugerido, avisos: r.avisos, gasto_id: nuevo?.id ?? null }, true);
    nuevo ? solos++ : revisarN++;
  }
  return { solos, revisar: revisarN };
}
// ---- cualquier documento (extracto, factura de venta, pago de un cliente, nota de crédito, planilla): destino.js decide
const ctxDestino = () => {
  const deuda = new Map(porPagar().map(x => [x.gasto.id, x.saldo])), clienteDe = new Map(ventasConApertura().map(v => [v.id, v.cliente]));
  return { cuentas: cuentasBancarias(), movs: banco(), cierres: cierres(), ventas: ventasConApertura(),
    facturas: gastosConApertura().map(g => ({ ...g, saldo: g.forma === 'credito' ? deuda.get(g.id) ?? 0 : 0 })),
    notas: notas().map(n => ({ ref_id: n.ref_id, numero: n.numero })),
    cobros: cobranzas().map(c => ({ fecha: c.fecha, monto: c.monto, nota: c.nota, cliente: clienteDe.get(c.venta_id) ?? '' })),
    porCobrar: porCobrar().map(x => ({ id: x.venta.id, cliente: x.venta.cliente, numero_factura: x.venta.numero_factura ?? '', fecha: x.venta.fecha, saldo: x.saldo })) };
};
/** Registra en su sección lo que se decidió. Devuelve { ok, registro_id } o { error }. */
function ejecutar(tipo, d) {
  if (tipo === 'extracto_banco') { if (!d.cuenta_id) return { error: 'Elige la cuenta del banco.' }; const r = agregarMovimientos(d.movimientos ?? [], d.cuenta_id); return r.nuevos ? { ok: true, registro_id: null } : { error: 'Esos movimientos ya estaban cargados.' }; }
  if (tipo === 'factura_venta') { const [v] = agregarVentas([d.venta]); return v ? { ok: true, registro_id: v.id } : { error: 'Revisa la fecha y el monto (o el mes está cerrado).' }; }
  if (tipo === 'pago_cliente') { if (!d.venta_id) return { error: 'Elige qué factura paga.' }; const r = registrarCobro({ venta_id: d.venta_id, fecha: d.pago.fecha, monto: d.pago.monto, forma: d.pago.forma, nota: d.pago.referencia ? `Ref. ${d.pago.referencia}` : '' }); return r.error ? r : { ok: true, registro_id: r.cobranza.id }; }
  if (tipo === 'nota_credito') { if (!d.ref_id) return { error: 'Elige a qué factura se aplica.' }; const r = registrarNota({ tipo: 'compra', ref_id: d.ref_id, fecha: d.nota.fecha, monto: d.nota.monto, itbms: d.nota.itbms, forma: d.forma || 'credito', numero: d.nota.numero, motivo: d.nota.motivo }); return r.error ? r : { ok: true, registro_id: r.nota.id }; }
  return { error: 'Esto no se registra: guárdalo o descártalo.' };
}
/** Un documento leído por la IA (tipo «auto»): va a su sección si está claro; si no, a la bandeja para revisar. */
export async function aLaBandejaDoc(archivo, doc, file = null) {
  const ruta = await subirOriginal(file);
  if (!doc || doc.tipo === 'factura_compra') return aLaBandeja(archivo, doc?.gastos ?? [], null, ruta);
  return archivarDoc(archivo, doc, { ruta });
}
function archivarDoc(archivo, doc, { ruta = null, visto = true, origen = 'subido', remitente = null } = {}) {
  const base = { origen, remitente: remitente ?? correoUsuario() ?? '', asunto: '', archivo: String(archivo).slice(0, 160), ruta, nota: '', recibido: new Date().toISOString(), visto, resumen: String(doc.resumen ?? '').slice(0, 300), automatico: false, gasto: null, gasto_id: null };
  let solos = 0, revisarN = 0; const filas = [];
  for (const a of decidir(doc, ctxDestino())) {
    const f = { id: uuid(), ...base, tipo: a.tipo, destino: a.destino, datos: a.datos ?? {}, avisos: a.avisos ?? [], registro_id: null };
    if (a.yaEstaba) { f.estado = 'descartado'; f.nota = 'Ya estaban cargados'; }
    else { const r = a.seguro && permisos().contabilidad ? ejecutar(a.tipo, a.datos) : null;
      if (r?.ok) { f.estado = 'registrado'; f.automatico = true; f.registro_id = r.registro_id; solos++; }
      else { f.estado = 'para_revisar'; if (r?.error) f.avisos = [...f.avisos, { tipo: 'error', texto: r.error, grave: true }]; revisarN++; } }
    guardarFila(f, true); filas.push(f);
  }
  return { solos, revisar: revisarN, filas };
}
/** La persona decide lo que la IA no pudo: elige cuenta, factura o forma (elecciones) y se registra; o lo guarda. */
export function aprobarDoc(id, elecciones = {}) {
  const f = bandeja().find(x => x.id === id); if (!f || f.estado !== 'para_revisar') return { error: 'Ya no está por revisar.' };
  if (elecciones.guardar) { f.estado = 'archivado'; guardarFila(f); return { ok: true }; }
  const d = { ...(f.datos ?? {}), ...elecciones };
  const r = ejecutar(f.tipo, d); if (r.error) return r;
  Object.assign(f, { estado: 'registrado', automatico: false, datos: d, registro_id: r.registro_id }); guardarFila(f);
  return { ok: true };
}
/** Avisos: lo que llegó y todavía no se ha visto (la campana). */
export const sinVer = () => bandeja().filter(b => b.visto === false);
export const avisoDe = textoAviso;
export function marcarVisto(ids = null) {
  const lista = ids ? bandeja().filter(b => ids.includes(b.id) && b.visto === false) : sinVer(); if (!lista.length) return;
  for (const b of lista) b.visto = true;
  enSupabase(sb?.from('bandeja').update({ visto: true }).in('id', lista.map(b => b.id))); guardar();
}
/** La persona aprueba (con sus cambios): se registra el gasto. */
export function aprobar(id, cambios = {}) {
  const f = bandeja().find(x => x.id === id); if (!f || f.estado !== 'para_revisar' || !f.gasto && !cambios.monto) return { error: 'No hay nada que registrar.' };
  const g = { ...(f.gasto ?? {}), ...cambios };
  if (mesCerrado(g.fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const nuevo = registrar(g); if (!nuevo) return { error: 'Revisa la fecha y el monto.' };
  Object.assign(f, { estado: 'registrado', automatico: false, gasto: { ...g, ...nuevo }, gasto_id: nuevo.id }); guardarFila(f);
  return { gasto: nuevo };
}
export function descartar(id) {
  const f = bandeja().find(x => x.id === id); if (!f) return;
  f.estado = 'descartado'; guardarFila(f);
}
/** Lo que se registró solo y no estaba bien: se borra el gasto y vuelve a «para revisar». */
export function deshacer(id) {
  const f = bandeja().find(x => x.id === id); if (!f || f.estado !== 'registrado' || !f.gasto_id) return false;
  if (anularGasto(f.gasto_id, 'Deshecho desde la bandeja (se había registrado solo)').error) return false;
  Object.assign(f, { estado: 'para_revisar', automatico: false, gasto_id: null, avisos: revisarDeNuevo(f.gasto).avisos }); guardarFila(f);
  return true;
}
/** El archivo original (enlace firmado por 10 minutos). */
export async function verArchivo(id) {
  const f = bandeja().find(x => x.id === id); if (!f?.ruta || modo !== 'real') return null;
  const { data } = await sb.storage.from('cuadre-documentos').createSignedUrl(f.ruta, 600);
  return data?.signedUrl ?? null;
}

// ------------------------------------------------------------------ gastos fijos: las facturas que llegan cada mes
export const fijosOcultos = () => D?.fijosOcultos ?? [];
/** Las facturas fijas esperadas en el mes m (llegó, por llegar o falta). */
export const fijos = m => fijosDelMes(gastos(), m, hoyPanama(), { banco: banco(), ocultos: fijosOcultos() });
/** «Ya no la pago»: deja de esperarse esa factura (se puede volver a mostrar). */
export function ocultarFijo(clave, proveedor = '') {
  if (!clave || fijosOcultos().includes(clave)) return;
  anotar('gastos_fijos_ocultos', clave, 'crear', null, { proveedor });
  D.fijosOcultos = [...fijosOcultos(), clave]; D.nombresOcultos = { ...(D.nombresOcultos ?? {}), [clave]: proveedor }; guardar();
  enSupabase(sb?.from('gastos_fijos_ocultos').insert({ negocio_id: nid(), clave, proveedor }));
}
export function mostrarFijo(clave) {
  D.fijosOcultos = fijosOcultos().filter(c => c !== clave); anotar('gastos_fijos_ocultos', clave, 'borrar', { proveedor: nombreOculto(clave) }, null); guardar();
  enSupabase(sb?.from('gastos_fijos_ocultos').delete().eq('negocio_id', nid()).eq('clave', clave));
}
export const nombreOculto = clave => D?.nombresOcultos?.[clave] || clave;

// ------------------------------------------------------------------ proveedores y compras a crédito (cuentas por pagar)
export const pagos = () => (D?.pagos ?? []).filter(p => !p.anulado_el);
export const pagosDe = gid => pagos().filter(p => p.gasto_id === gid);
/** Las facturas a crédito que todavía se deben (vencidas primero). */
export const porPagar = () => memo('porPagar', () => calcularPorPagar(gastosConApertura(), pagos(), hoyPanama(), notas()));
/** Los datos guardados de un proveedor (teléfono, días de crédito…), por su RUC o su nombre. */
export const detalleProveedor = g => D?.proveedores?.[claveFijo(g)] ?? null;
/** Cada proveedor con lo que se le compra, lo que se le debe y sus datos. */
export const proveedores = () => memo('proveedores', () => resumenProveedores(gastosConApertura(), pagos(), hoyPanama(), D?.proveedores ?? {}, notas()));
export function guardarProveedor(clave, datos) {
  if (!clave) return { error: 'Proveedor sin nombre.' };
  const antes = D.proveedores?.[clave] ?? {};
  const x = { nombre: String(datos.nombre ?? '').trim().slice(0, 120), ruc: String(datos.ruc ?? '').trim().slice(0, 40), telefono: String(datos.telefono ?? '').trim().slice(0, 40),
    correo: String(datos.correo ?? '').trim().slice(0, 120), dias_credito: Math.max(0, Math.min(365, Math.round(+datos.dias_credito || 0))), nota: String(datos.nota ?? '').trim().slice(0, 500) };
  D.proveedores = { ...(D.proveedores ?? {}), [clave]: x };
  const dif = diferencia(antes, x); if (dif) anotar('proveedores', clave, Object.keys(antes).length ? 'cambiar' : 'crear', dif.antes, { ...dif.despues, nombre: x.nombre });
  enSupabase(sb?.from('proveedores').upsert({ negocio_id: nid(), clave, ...x, actualizado: new Date().toISOString() }));
  guardar(); return { ok: true };
}
/** Pagar (o abonar a) una factura a crédito. Si salió del banco, se cuadra solo con el movimiento. */
export function registrarPago({ gasto_id, fecha, monto, forma = 'transferencia', nota = '', sinCuadrar = false, itbms_retenido = 0 }) {
  const g = gastosConApertura().find(x => x.id === gasto_id);
  if (!g || g.forma !== 'credito') return { error: 'Esa factura no es a crédito.' };
  const deuda = porPagar().find(x => x.gasto.id === gasto_id);
  monto = Math.abs(centavos(monto));
  if (!deuda) return { error: 'Esa factura ya está pagada.' };
  const ret = Math.abs(centavos(itbms_retenido || 0));
  if (!(monto > 0)) return { error: 'Escribe cuánto pagaste.' };
  if (monto + ret > deuda.saldo + 0.004) return { error: `Es más de lo que falta por pagar (${dineroTexto(deuda.saldo)}).` };
  if (!FECHA.test(fecha ?? '')) fecha = hoyPanama();
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const p = { id: uuid(), gasto_id, fecha, monto, itbms_retenido: ret, forma: formaValida(forma), nota: String(nota ?? '').trim().slice(0, 300) };
  (D.pagos ??= []).push(p);
  enSupabase(sb?.from('pagos_proveedor').insert({ ...p, negocio_id: nid() }));
  anotar('pagos_proveedor', p.id, 'crear', null, { ...p, proveedor: g.proveedor });
  if (!sinCuadrar) cuadrarSolos();
  guardar(); return { pago: p, saldo: centavos(deuda.saldo - monto - ret) };
}
export function anularPago(pid, motivo) {
  const r = marcarAnulado(D?.pagos ?? [], 'pagos_proveedor', pid, motivo); if (r.error) return r;
  for (const m of banco().filter(x => x.cuadra_tipo === 'pago' && x.cuadra_id === pid)) cuadrar(m.id, null);
  guardar(); return r;
}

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
  enSupabase(sb?.from('movimientos_banco').update({ cuadra_tipo: 'otro', cuadra_id: null, contra_cuenta: contra, partes: null, regla_id: reglaId }).eq('id', mid));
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
  enSupabase(sb?.from('movimientos_banco').update({ cuadra_tipo: 'varios', cuadra_id: null, contra_cuenta: null, partes: listas }).eq('id', mid));
  guardar(); return { ok: true };
}
/** Qué ventas, cobros, gastos y pagos ya están cuadrados con el banco (por cuadra_id o dentro de una división), y a qué cuenta. */
function cuadradosConBanco() {
  const M = new Map();
  for (const m of banco()) {
    const c = cuentaContableDe(m);
    if (m.cuadra_id && ['venta', 'cobro', 'gasto', 'pago', 'cobranza', 'nota'].includes(m.cuadra_tipo)) M.set(m.cuadra_id, c);
    for (const p of m.partes ?? []) if (p.id) M.set(p.id, c);
  }
  return M;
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
    for (const v of ventas()) if (v.forma !== 'efectivo' && v.forma !== 'credito' && en(v.fecha) && !hechos.has(v.id)) enTransito.push({ fecha: v.fecha, texto: `Venta · ${v.sucursal || v.cliente || v.concepto}`, monto: v.monto });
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
function extractosDemo() {
  const m = hoyPanama().slice(0, 7), E = {};
  for (const c of cuentasBancarias()) {   // como un banco de verdad: el saldo inicial es todo lo que entró y salió antes
    const movs = movimientosDe(c.cuenta_contable), inicial = centavos(movs.filter(x => x.fecha < `${m}-01`).reduce((s, x) => s + x.monto, 0));
    const delMes = movs.filter(x => x.fecha.startsWith(m));
    E[`${c.cuenta_contable}|${m}`] = { saldo_inicial: inicial, saldo_final: centavos(inicial + delMes.reduce((s, x) => s + x.monto, 0)) };
  }
  return E;
}

// ------------------------------------------------------------------ clientes y ventas a crédito (cuentas por cobrar)
export const cobranzas = () => (D?.cobranzas ?? []).filter(c => !c.anulado_el);
export const cobranzasDe = vid => cobranzas().filter(c => c.venta_id === vid);
/** Las ventas a crédito que todavía se deben (vencidas primero). */
export const porCobrar = () => memo('porCobrar', () => calcularPorCobrar(ventasConApertura(), cobranzas(), hoyPanama(), notas()));
/** Cada cliente con lo que compra, lo que debe, su límite y sus datos. */
export const clientes = () => memo('clientes', () => resumenClientes(ventasConApertura(), cobranzas(), hoyPanama(), D?.clientes ?? {}, notas()));
export function guardarCliente(clave, datos) {
  if (!clave) return { error: 'Cliente sin nombre.' };
  const antes = D.clientes?.[clave] ?? {};
  const lim = datos.limite_credito === '' || datos.limite_credito === undefined || datos.limite_credito === null ? null : Math.max(0, centavos(+datos.limite_credito));
  const x = { nombre: String(datos.nombre ?? '').trim().slice(0, 120), ruc: String(datos.ruc ?? '').trim().slice(0, 40), telefono: String(datos.telefono ?? '').trim().slice(0, 40),
    correo: String(datos.correo ?? '').trim().slice(0, 120), dias_credito: Math.max(0, Math.min(365, Math.round(+datos.dias_credito || 0))), limite_credito: Number.isFinite(lim) ? lim : null, nota: String(datos.nota ?? '').trim().slice(0, 500) };
  D.clientes = { ...(D.clientes ?? {}), [clave]: x };
  const dif = diferencia(antes, x); if (dif) anotar('clientes', clave, Object.keys(antes).length ? 'cambiar' : 'crear', dif.antes, { ...dif.despues, nombre: x.nombre });
  enSupabase(sb?.from('clientes').upsert({ negocio_id: nid(), clave, ...x, actualizado: new Date().toISOString() }));
  guardar(); return { ok: true };
}
/** Cobrar (o recibir un abono de) una venta a crédito. Si entró al banco, se cuadra solo con el movimiento. */
export function registrarCobro({ venta_id, fecha, monto, forma = 'transferencia', nota = '', sinCuadrar = false, itbms_retenido = 0 }) {
  const v = ventasConApertura().find(x => x.id === venta_id);
  if (!v || v.forma !== 'credito') return { error: 'Esa venta no es a crédito.' };
  const deuda = porCobrar().find(x => x.venta.id === venta_id);
  monto = Math.abs(centavos(monto));
  if (!deuda) return { error: 'Esa venta ya está cobrada.' };
  const ret = Math.abs(centavos(itbms_retenido || 0));
  if (!(monto > 0)) return { error: 'Escribe cuánto te pagaron.' };
  if (monto + ret > deuda.saldo + 0.004) return { error: `Es más de lo que falta por cobrar (${dineroTexto(deuda.saldo)}).` };
  if (ret > (v.itbms || 0) + 0.004) return { error: 'La retención no puede pasar el ITBMS de la venta.' };
  if (!FECHA.test(fecha ?? '')) fecha = hoyPanama();
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const c = { id: uuid(), venta_id, fecha, monto, itbms_retenido: ret, forma: formaValida(forma), nota: String(nota ?? '').trim().slice(0, 300) };
  (D.cobranzas ??= []).push(c);
  enSupabase(sb?.from('cobranzas').insert({ ...c, negocio_id: nid() }));
  anotar('cobranzas', c.id, 'crear', null, { ...c, cliente: v.cliente });
  if (!sinCuadrar) cuadrarSolos();
  guardar(); return { cobranza: c, saldo: centavos(deuda.saldo - monto - ret) };
}
export function anularCobro(cid, motivo) {
  const r = marcarAnulado(D?.cobranzas ?? [], 'cobranzas', cid, motivo); if (r.error) return r;
  for (const m of banco().filter(x => x.cuadra_tipo === 'cobranza' && x.cuadra_id === cid)) cuadrar(m.id, null);
  guardar(); return r;
}

// ------------------------------------------------------------------ impuestos, activos fijos y cuentas propias
/** ITBMS del mes (form. 430), con el saldo a favor que viene arrastrado desde el primer mes con datos. */
export function itbms430(m) { return memo(`itbms:${m}`, () => itbmsSinMemo(m)); }
function itbmsSinMemo(m) {
  const primero = [...ventas(), ...gastos()].map(x => x.fecha.slice(0, 7)).sort()[0] ?? m;
  // el ITBMS a favor que traía de antes (saldos iniciales, cuenta 1104) se arrastra al primer mes
  let saldo = Math.max(0, centavos((apertura()?.lineas ?? []).filter(l => l.cuenta === '1104').reduce((s, l) => s + l.debe - l.haber, 0))), I = null;
  for (let x = primero; x <= m; x = (() => { const [a, mm] = x.split('-').map(Number); return new Date(Date.UTC(a, mm, 1)).toISOString().slice(0, 7); })()) {
    const R = mes(x), N = notas().filter(n => n.fecha.startsWith(x));
    I = itbmsDelMes(R.ventas, R.gastos, saldo, { notasVenta: N.filter(n => n.tipo === 'venta'), notasCompra: N.filter(n => n.tipo === 'compra' && String(facturaDe(n)?.proveedor_ruc || '').trim()),
      retenciones: cobranzas().filter(c => c.fecha.startsWith(x)).reduce((s, c) => s + (c.itbms_retenido || 0), 0) });
    saldo = I.saldoSiguiente;
  }
  return I ?? itbmsDelMes([], [], 0);
}
/** Las filas del informe de compras (form. 43) del mes. */
export const compras43 = m => informeCompras(mes(m).gastos, notas().filter(n => n.tipo === 'compra' && n.fecha.startsWith(m)).map(n => ({ ...n, factura: facturaDe(n) ?? {} })));
export const activos = () => (D?.activos ?? []).filter(a => !a.anulado_el);
export const activoConValor = a => ({ ...a, ...valorEnLibros(a, hoyPanama()) });
export function guardarActivo(datos) {
  const costo = centavos(+datos.costo), vida = Math.round(+datos.vida_meses), residual = centavos(+datos.valor_residual || 0);
  if (!String(datos.nombre ?? '').trim()) return { error: 'Ponle un nombre al activo.' };
  if (!(costo > 0)) return { error: 'Escribe el costo (sin ITBMS).' };
  if (!(vida >= 1 && vida <= 600)) return { error: 'La vida útil va en meses (de 1 a 600).' };
  if (residual >= costo) return { error: 'El valor residual tiene que ser menor que el costo.' };
  if (!FECHA.test(datos.fecha ?? '')) return { error: 'Pon la fecha de compra.' };
  if (mesCerrado(datos.fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const g = datos.gasto_id ? gastos().find(x => x.id === datos.gasto_id) : null;
  if (datos.gasto_id && !g) return { error: 'No se encontró ese gasto.' };
  if (g && activos().some(a => a.gasto_id === g.id)) return { error: 'Ese gasto ya es de otro activo.' };
  const a = { id: uuid(), nombre: String(datos.nombre).trim().slice(0, 80), fecha: datos.fecha, costo, vida_meses: vida, valor_residual: residual, cuenta_activo: /^1\d{3}(-\d{2})?$/.test(datos.cuenta_activo ?? '') ? datos.cuenta_activo : '1201',
    pagado_con: /^[1-5]\d{3}(-\d{2})?$/.test(datos.pagado_con ?? '') ? datos.pagado_con : '1102', gasto_id: g?.id ?? null, baja_el: null, nota: String(datos.nota ?? '').trim().slice(0, 300) };
  (D.activos ??= []).push(a); anotar('activos_fijos', a.id, 'crear', null, a);
  enSupabase(sb?.from('activos_fijos').insert({ ...a, negocio_id: nid() })); guardar(); return { activo: a };
}
export function darDeBaja(id, fecha) {
  const a = activos().find(x => x.id === id); if (!a) return { error: 'No se encontró.' };
  if (!FECHA.test(fecha ?? '') || fecha < a.fecha) return { error: 'Pon una fecha de baja válida.' };
  if (a.baja_el) return { error: 'Ese activo ya se dio de baja.' };
  const ultimoCerrado = [...cierres()].sort().pop();
  if (mesCerrado(fecha) || (ultimoCerrado && fecha.slice(0, 7) < ultimoCerrado)) return { error: 'Esa fecha cae en un mes cerrado. Reábrelo primero.' };
  a.baja_el = fecha; anotar('activos_fijos', id, 'cambiar', { baja_el: null }, { baja_el: fecha, nombre: a.nombre });
  enSupabase(sb?.from('activos_fijos').update({ baja_el: fecha }).eq('id', id)); guardar(); return { ok: true };
}
export const anularActivo = (id, motivo) => { const r = marcarAnulado(D?.activos ?? [], 'activos_fijos', id, motivo); if (!r.error) guardar(); return r; };
export const cuentasContables = () => D?.cuentasContables ?? [];
export function guardarCuentaContable({ codigo, nombre, tipo }) {
  codigo = String(codigo ?? '').trim(); nombre = String(nombre ?? '').trim().slice(0, 80);
  if (!/^[1-5]\d{3}(-\d{2})?$/.test(codigo)) return { error: 'El código va de 4 números (o 4 números, guion y 2 más), y empieza con 1 a 5.' };
  if (!nombre) return { error: 'Ponle un nombre a la cuenta.' };
  const tipoPorCodigo = { 1: 'activo', 2: 'pasivo', 3: 'patrimonio', 4: 'ingreso', 5: 'gasto' }[codigo[0]];
  if (CATALOGO.some(([k]) => k === codigo) || cuentasContables().some(c => c.codigo === codigo) || cuentasBancarias().some(c => c.cuenta_contable === codigo)) return { error: 'Ese código ya existe.' };
  const c = { codigo, nombre, tipo: ['activo', 'pasivo', 'patrimonio', 'ingreso', 'gasto'].includes(tipo) ? tipo : tipoPorCodigo, activa: true };
  (D.cuentasContables ??= []).push(c); anotar('cuentas_contables', codigo, 'crear', null, c);
  enSupabase(sb?.from('cuentas_contables').insert({ ...c, negocio_id: nid() })); guardar(); return { cuenta: c };
}

// ------------------------------------------------------------------ descargar todo (los datos son del negocio)
/** Copia completa de los datos del negocio (todo lo que Enlaza Cuentas tiene de él), para guardarla o llevarla a otro sistema. */
export function copiaCompleta() {
  const { equipo: _e, ...todo } = D ?? {};
  return { negocio: D?.negocio ?? null, generado: new Date().toISOString(), version: 1, ...todo, historial: historial() };
}

// ------------------------------------------------------------------ categorías de gasto propias
/** Las categorías: las de siempre más las propias del negocio (activas). */
export const categorias = () => [...CATEGORIAS.filter(c => !(D?.categorias ?? []).some(x => x.nombre === c && x.activa === false)), ...(D?.categorias ?? []).filter(c => c.activa !== false && !CATEGORIAS.includes(c.nombre)).map(c => c.nombre)];
/** A qué cuenta va cada categoría (la propia si se cambió; si no, la de siempre). */
export const cuentaDeCategoria = nombre => (D?.categorias ?? []).find(c => c.nombre === nombre && c.activa !== false)?.cuenta ?? cuentaDeGasto(nombre);
export function guardarCategoria({ nombre, cuenta }) {
  nombre = String(nombre ?? '').trim().slice(0, 60);
  if (!nombre) return { error: 'Ponle un nombre a la categoría.' };
  if (!/^[15]\d{3}(-\d{2})?$/.test(cuenta ?? '')) return { error: 'Elige una cuenta de gasto (5…) o de activo (1…).' };
  D.categorias ??= [];
  const ya = D.categorias.find(c => c.nombre === nombre);
  const antes = ya ? { ...ya } : null;
  if (ya) Object.assign(ya, { cuenta, activa: true }); else D.categorias.push({ nombre, cuenta, activa: true });
  anotar('categorias_gasto', nombre, ya ? 'cambiar' : 'crear', antes, { nombre, cuenta });
  enSupabase(sb?.from('categorias_gasto').upsert({ negocio_id: nid(), nombre, cuenta, activa: true }));
  guardar(); return { ok: true };
}

// ------------------------------------------------------------------ saldos iniciales (apertura)
export const apertura = () => asientosManuales().find(a => String(a.descripcion).startsWith('Saldos iniciales al ')) ?? null;
/**
 * Carga los saldos con que el negocio empieza en Enlaza Cuentas: un asiento de apertura (lo que falta para cuadrar va a
 * Utilidades retenidas) y, para poder cobrarlas o pagarlas, las facturas pendientes y los activos que ya tenía.
 * datos = { fecha, bancos: { [cuenta]: saldo }, caja, clientes: [{ cliente, cliente_ruc, monto, fecha, vence }],
 *           proveedores: [{ proveedor, proveedor_ruc, monto, fecha, vence }], activos: [{ nombre, fecha, costo, vida_total, depreciado }],
 *           prestamos, itbms (+ por pagar, − a favor), capital }
 */
export function cargarApertura(datos) {
  if (apertura()) return { error: 'Los saldos iniciales ya se cargaron. Para cambiarlos, anula el asiento de apertura en Libros.' };
  const f = datos.fecha;
  if (!FECHA.test(f ?? '')) return { error: 'Pon la fecha de los saldos (el día antes de empezar con Enlaza Cuentas).' };
  if (mesCerrado(f)) return { error: 'Ese mes está cerrado.' };
  const n = v => Math.abs(centavos(+v || 0));
  const lineas = [], debe = (cuenta, m) => { if (n(m)) lineas.push({ cuenta, debe: n(m), haber: 0 }); }, haber = (cuenta, m) => { if (n(m)) lineas.push({ cuenta, debe: 0, haber: n(m) }); };
  for (const [cuenta, saldo] of Object.entries(datos.bancos ?? {})) { const v = centavos(+saldo || 0); if (v > 0) debe(cuenta, v); else if (v < 0) haber(cuenta, v); }
  debe('1101', datos.caja);
  debe('1107', datos.inventario);
  const cli = (datos.clientes ?? []).filter(x => String(x.cliente ?? '').trim() && n(x.monto)), prv = (datos.proveedores ?? []).filter(x => String(x.proveedor ?? '').trim() && n(x.monto));
  const act = (datos.activos ?? []).filter(x => String(x.nombre ?? '').trim() && n(x.costo));
  debe('1103', cli.reduce((s, x) => s + n(x.monto), 0));
  debe('1201', act.reduce((s, x) => s + n(x.costo), 0));
  haber('1202', act.reduce((s, x) => s + n(x.depreciado), 0));
  haber('2101', prv.reduce((s, x) => s + n(x.monto), 0));
  haber('2104', datos.prestamos);
  const itb = centavos(+datos.itbms || 0); if (itb > 0) haber('2102', itb); else if (itb < 0) debe('1104', itb);
  haber('3101', datos.capital);
  const d = centavos(lineas.reduce((s, l) => s + l.debe - l.haber, 0));
  if (d > 0) haber('3102', d); else if (d < 0) debe('3102', d);   // lo que falta para cuadrar: utilidades (o pérdidas) acumuladas
  if (lineas.length < 2) return { error: 'Escribe al menos un saldo.' };
  for (const x of act) if (!(+x.vida_total > 0) || n(x.depreciado) >= n(x.costo)) return { error: `Revisa la vida útil y lo depreciado de «${x.nombre}».` };
  const r = agregarAsiento({ fecha: f, descripcion: `Saldos iniciales al ${f}`, lineas }); if (r.error) return r;
  // facturas pendientes de ese día (no son ventas ni gastos del período)
  const vs = cli.map(x => ({ id: uuid(), ...limpiarVenta({ ...x, forma: 'credito', fecha: FECHA.test(x.fecha ?? '') && x.fecha <= f ? x.fecha : f, vence: x.vence, concepto: 'Saldo inicial' }), itbms: 0, origen: 'apertura', referencia: '', apertura: true }));
  const gs = prv.map(x => ({ id: uuid(), ...limpiarGasto({ ...x, forma: 'credito', fecha: FECHA.test(x.fecha ?? '') && x.fecha <= f ? x.fecha : f, vence: x.vence, concepto: 'Saldo inicial', categoria: 'Otros' }), itbms: 0, apertura: true }));
  for (const v of vs) if (v.vence < v.fecha) v.vence = v.fecha;
  for (const g of gs) if (g.vence < g.fecha) g.vence = g.fecha;
  if (vs.length) { D.ventas.push(...vs); enSupabase(sb?.from('ventas').insert(vs.map(v => ({ ...v, negocio_id: nid() })))); }
  if (gs.length) { D.gastos.push(...gs); enSupabase(sb?.from('gastos').insert(gs.map(g => ({ ...g, negocio_id: nid() })))); }
  // activos que ya tenía: siguen depreciándose desde la apertura con los meses que les faltan
  const meses = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
  const as = act.map(x => {
    const usados = FECHA.test(x.fecha ?? '') ? Math.max(0, meses(x.fecha, f)) : 0;
    return { id: uuid(), nombre: String(x.nombre).trim().slice(0, 80), fecha: f, costo: n(x.costo), vida_meses: Math.max(1, Math.round(+x.vida_total) - usados), valor_residual: 0, cuenta_activo: '1201', pagado_con: '3102', gasto_id: null, baja_el: null, nota: `Comprado el ${x.fecha || 'antes de la apertura'}`, apertura: true, depreciacion_inicial: n(x.depreciado) };
  });
  if (as.length) { (D.activos ??= []).push(...as); enSupabase(sb?.from('activos_fijos').insert(as.map(a => ({ ...a, negocio_id: nid() })))); }
  // si los saldos son de un fin de mes, el extracto del mes siguiente empieza con ese saldo
  const [a0, m0] = f.slice(0, 7).split('-').map(Number);
  if (new Date(Date.UTC(a0, m0, 0)).toISOString().slice(0, 10) === f) {
    const sig = new Date(Date.UTC(a0, m0, 1)).toISOString().slice(0, 7);
    for (const [cuenta, saldo] of Object.entries(datos.bancos ?? {})) if (String(saldo ?? '').trim() !== '') guardarExtracto(cuenta, sig, { saldo_inicial: +saldo, saldo_final: extracto(cuenta, sig).saldo_final ?? null });
  }
  guardar(); return { asiento: r.asiento, clientes: vs.length, proveedores: gs.length, activos: as.length };
}

// ------------------------------------------------------------------ guía de inicio
/** Lo que conviene hacer al empezar, con lo que ya está hecho. */
export function guiaDeInicio() {
  return [
    { id: 'cuentas', ok: (D?.cuentas ?? []).length > 0, texto: 'Agrega tus cuentas bancarias', ayuda: 'Corriente, ahorros, Yappy…: cada una con sus movimientos.', ir: '#/banco' },
    { id: 'apertura', ok: !!apertura(), texto: 'Carga tus saldos iniciales', ayuda: 'Lo que tenías el día antes de empezar: banco, caja, lo que te deben y lo que debes.', accion: 'apertura' },
    { id: 'extracto', ok: banco().length > 0, texto: 'Sube el extracto del banco', ayuda: 'Excel o CSV: cada movimiento se cuadra con tus ventas y gastos.', ir: '#/banco' },
    { id: 'correo', ok: bandeja().some(b => b.origen === 'correo'), texto: 'Conecta tu correo de facturas', ayuda: 'Las facturas que te llegan entran solas a la Bandeja.', ir: '#/bandeja' },
    { id: 'contador', ok: rol() === 'contador' || equipo().contadores.length > 0 || equipo().invitaciones.length > 0, texto: 'Invita a tu contador', ayuda: 'Ve tus libros y estados, sin ver tus chats.', ir: '#/contador' },
  ];
}

// ------------------------------------------------------------------ notas de crédito (devoluciones y descuentos)
export const notas = () => (D?.notas ?? []).filter(n => !n.anulado_el);
export const notasDe = refId => notas().filter(n => n.ref_id === refId);
/** La venta o la compra de una nota de crédito. */
export const facturaDe = n => n.tipo === 'venta' ? (D?.ventas ?? []).find(v => v.id === n.ref_id) : (D?.gastos ?? []).find(g => g.id === n.ref_id);
/**
 * Registrar una nota de crédito sobre una venta o una compra. forma 'credito': baja lo que se debe (solo si la factura
 * era a crédito); si no, cómo se devolvió el dinero. El ITBMS sale proporcional si no se escribe.
 */
export function registrarNota({ tipo, ref_id, fecha, monto, itbms, forma, numero = '', motivo = '' }) {
  const f = (tipo === 'venta' ? D?.ventas : D?.gastos)?.find(x => x.id === ref_id && !x.anulado_el);
  if (!f) return { error: 'No se encontró la factura.' };
  monto = Math.abs(centavos(monto));
  if (!(monto > 0)) return { error: 'Escribe el monto de la nota (con ITBMS).' };
  const ya = notasDe(ref_id).reduce((s, n) => s + n.monto, 0);
  if (monto > f.monto - ya + 0.004) return { error: `Pasa el total de la factura (quedan ${dineroTexto(f.monto - ya)}).` };
  forma = forma === 'credito' ? 'credito' : formaValida(forma);
  if (forma === 'credito') {
    if (f.forma !== 'credito') return { error: 'La factura no era a crédito: indica cómo se devolvió el dinero.' };
    const deuda = (tipo === 'venta' ? porCobrar().find(x => x.venta.id === ref_id) : porPagar().find(x => x.gasto.id === ref_id))?.saldo ?? 0;
    if (monto > deuda + 0.004) return { error: `Pasa lo que falta por ${tipo === 'venta' ? 'cobrar' : 'pagar'} (${dineroTexto(deuda)}). Registra lo demás como devolución de dinero.` };
  }
  const iv = itbms === '' || itbms === undefined || itbms === null ? centavos(f.monto ? monto * (f.itbms || 0) / f.monto : 0) : Math.min(Math.abs(centavos(itbms)), monto);
  if (!FECHA.test(fecha ?? '') || fecha < f.fecha) fecha = hoyPanama() < f.fecha ? f.fecha : hoyPanama();
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const n = { id: uuid(), tipo, ref_id, fecha, monto, itbms: iv, forma, numero: String(numero).trim().slice(0, 40), motivo: String(motivo).trim().slice(0, 300) };
  (D.notas ??= []).push(n);
  enSupabase(sb?.from('notas_credito').insert({ ...n, negocio_id: nid() }));
  anotar('notas_credito', n.id, 'crear', null, { ...n, nombre: tipo === 'venta' ? f.cliente : f.proveedor });
  if (forma !== 'credito' && forma !== 'efectivo') cuadrarSolos();
  guardar(); return { nota: n };
}
export function anularNota(id, motivo) {
  const r = marcarAnulado(D?.notas ?? [], 'notas_credito', id, motivo); if (r.error) return r;
  for (const m of banco().filter(x => x.cuadra_tipo === 'nota' && x.cuadra_id === id)) cuadrar(m.id, null);
  guardar(); return r;
}

// ------------------------------------------------------------------ sugerencias del banco (tarjetas y pagos agrupados)
export const comisionMaxima = () => Number(D?.negocio?.comision_tarjeta_max ?? 5);
export function ponerComisionMaxima(v) {
  const x = Math.max(0, Math.min(20, Math.round((+v || 0) * 100) / 100));
  D.negocio.comision_tarjeta_max = x;
  enSupabase(sb?.from('negocios').update({ comision_tarjeta_max: x }).eq('id', nid())); guardar(); return x;
}
/** Lo que ya está cuadrado con algún movimiento (directo o dentro de una división). */
function usadosEnBanco() { return memo('usados-banco', () => usadosEnBancoSinMemo()); }
function usadosEnBancoSinMemo() { return new Set(banco().flatMap(x => [...(x.cuadra_id ? [x.cuadra_id] : []), ...(x.partes ?? []).map(p => p.id).filter(Boolean)])); }
/**
 * Lo que Enlaza Cuentas sugiere para un movimiento sin cuadrar: una liquidación de tarjetas (varias ventas menos la comisión),
 * un pago de varias facturas del mismo proveedor o un cobro de varias ventas del mismo cliente.
 */
const fechaCorta = f => new Date(f + 'T12:00Z').toLocaleDateString('es-PA', { day: 'numeric', month: 'short', timeZone: 'UTC' });
let cacheSug = { version: -1, M: new Map() };
/** Ventas por fecha (ordenadas) para buscar solo las de los días cerca de un depósito. */
function ventasPorFecha() { return memo('ventas-por-fecha', () => [...ventas()].sort((a, b) => a.fecha.localeCompare(b.fecha))); }
function ventasEntre(desde, hasta) {
  const l = ventasPorFecha(); let lo = 0, hi = l.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (l[mid].fecha < desde) lo = mid + 1; else hi = mid; }
  const r = []; for (let i = lo; i < l.length && l[i].fecha <= hasta; i++) r.push(l[i]); return r;
}
const restarDias = (f, n) => new Date(Date.parse(f + 'T12:00Z') - n * DIA).toISOString().slice(0, 10);
export function sugerencia(m) {
  if (cacheSug.version !== version) cacheSug = { version, M: new Map() };
  if (!cacheSug.M.has(m.id)) cacheSug.M.set(m.id, sugerenciaSinCache(m));
  return cacheSug.M.get(m.id);
}
function sugerenciaSinCache(m) {
  if (m.cuadra_tipo) return null;
  if (m.monto < 0) {   // ¿es el pago de una planilla (salarios netos) o de la CSS de un mes?
    const pls = planillas().filter(p => p.estado === 'aprobada'), igual = v => Math.abs(v - -m.monto) < 0.005;
    const pl = pls.find(p => igual(totalesPlanilla(p.lineas).neto) || p.lineas.some(l => igual(l.neto)));
    if (pl) return { tipo: 'clasificar', grupo: 'planilla', contra: '2109', texto: `Pago de salarios de la planilla ${nombrePlanilla(pl)}` };
    const meses = [...new Set(pls.map(p => p.fecha.slice(0, 7)))].find(x => igual(totalesPlanilla(pls.filter(p => p.fecha.startsWith(x)).flatMap(p => p.lineas)).seguroSocial));
    if (meses) return { tipo: 'clasificar', grupo: 'planilla', contra: '2103', texto: `Pago a la CSS de las planillas de ${new Date(meses + '-15T12:00Z').toLocaleDateString('es-PA', { month: 'long', timeZone: 'UTC' })}` };
  }
  const usados = usadosEnBanco(), canal = canalDelMovimiento(m.descripcion), dsc = String(m.descripcion ?? '').toUpperCase();
  // lo que no es una venta: un depósito de efectivo (caja → banco) o una comisión o cargo del banco
  if (m.monto > 0 && canal === 'efectivo') return { tipo: 'clasificar', grupo: 'efectivo', contra: '1101', texto: 'Depósito de efectivo de la caja' };
  if (m.monto < 0 && tipoFijo(m) === 'comision') return { tipo: 'clasificar', grupo: 'comision', contra: '5107', texto: 'Comisión o cargo del banco' };
  if (m.monto > 0) {
    const libres = ventasEntre(restarDias(m.fecha, 22), m.fecha).filter(v => !usados.has(v.id));
    const L = sugerirDeposito(m, libres, { maxComision: comisionMaxima(), ...aprendido() });
    if (L && L.tipo === 'plataforma') return { tipo: 'liquidacion', grupo: 'plataforma', plataforma: L.plataforma, texto: `Pago de ${L.plataforma}: ${plural2(L.ventas.length, 'venta')}${L.desde === L.hasta ? ` del ${fechaCorta(L.desde)}` : ` del ${fechaCorta(L.desde)} al ${fechaCorta(L.hasta)}`} por ${dineroTexto(L.total)} menos su comisión ${dineroTexto(L.comision)} (${L.pct} %)`,
      partes: [...L.ventas.map(v => ({ tipo: 'venta', id: v.id, monto: v.monto })), ...(L.comision > 0 ? [{ tipo: 'cuenta', contra: '5107', monto: -L.comision }] : [])] };
    if (L && (L.comision > 0 || L.ventas.length >= 2)) return { tipo: 'liquidacion', grupo: 'lote', texto: L.comision > 0
        ? `Liquidación de ${plural2(L.ventas.length, 'venta')} con tarjeta${L.desde === L.hasta ? ` del ${fechaCorta(L.desde)}` : ` del ${fechaCorta(L.desde)} al ${fechaCorta(L.hasta)}`}: ${dineroTexto(L.total)} menos comisión ${dineroTexto(L.comision)} (${L.pct} %)`
        : `Depósito de ${plural2(L.ventas.length, 'venta')}${L.desde === L.hasta ? ` del ${fechaCorta(L.desde)}` : ` del ${fechaCorta(L.desde)} al ${fechaCorta(L.hasta)}`}: ${dineroTexto(L.total)}`,
      partes: [...L.ventas.map(v => ({ tipo: 'venta', id: v.id, monto: v.monto })), ...(L.comision > 0 ? [{ tipo: 'cuenta', contra: '5107', monto: -L.comision }] : [])] };
    const C = sugerirAgrupado(m, porCobrar().map(x => ({ id: x.venta.id, nombre: x.venta.cliente, saldo: x.saldo })));
    if (C) return { tipo: 'agrupado', grupo: 'agrupado', texto: `Cobro de ${plural2(C.facturas.length, 'venta')} de ${C.nombre}`, partes: C.facturas.map(f => ({ tipo: 'cobrar', id: f.id, monto: f.saldo })) };
  } else {
    const P = sugerirAgrupado(m, porPagar().map(x => ({ id: x.gasto.id, nombre: x.gasto.proveedor, saldo: x.saldo })));
    if (P) return { tipo: 'agrupado', grupo: 'agrupado', texto: `Pago de ${plural2(P.facturas.length, 'factura')} de ${P.nombre}`, partes: P.facturas.map(f => ({ tipo: 'pagar', id: f.id, monto: f.saldo })) };
  }
  return null;
}
/** Qué hace cada tipo de sugerencia, en palabras de la persona (para la ventana de revisar y para el asistente). */
export const GRUPOS_SUGERENCIA = {
  comision: { titulo: 'Comisiones y cargos del banco', cuenta: true,
    que: 'Cada cargo del banco (comisión de tarjeta o de Yappy, su ITBMS, manejo de cuenta) se registra como gasto en la cuenta que elijas. No toca tus ventas.' },
  efectivo: { titulo: 'Depósitos de efectivo', cuenta: false,
    que: 'Es el efectivo que llevaste al banco: pasa de la caja al banco. No es una venta nueva; la venta ya quedó registrada como efectivo.' },
  lote: { titulo: 'Lotes de tarjeta y Yappy', cuenta: false,
    que: 'El banco depositó juntas varias ventas (de uno o varios días de una sucursal). El depósito queda cuadrado con esas ventas; si llegó menos, la diferencia se registra como comisión.' },
  plataforma: { titulo: 'Pagos de PedidosYa y otras plataformas', cuenta: false,
    que: 'La plataforma pagó las ventas de una semana menos su comisión. El depósito se cuadra con esas ventas y la comisión queda como gasto. Se elige la semana cuya comisión se parece a la que esa plataforma suele cobrar.' },
  planilla: { titulo: 'Pagos de planilla y CSS', cuenta: false,
    que: 'El pago coincide con una planilla aprobada: baja lo que se les debía a los empleados o a la CSS.' },
  agrupado: { titulo: 'Un pago o cobro de varias facturas', cuenta: false,
    que: 'Un solo movimiento cubre varias facturas del mismo proveedor (o varias ventas del mismo cliente): cada una queda pagada o cobrada.' },
};
/** Las sugerencias de una lista de movimientos, juntas por tipo: [{ grupo, titulo, que, cuenta, movimientos: [{ m, s }], total }]. */
export function sugerenciasPorGrupo(movimientos) {
  const por = new Map();
  for (const m of movimientos) {
    if (m.cuadra_tipo) continue;
    const s = sugerencia(m); if (!s) continue;
    const g = s.grupo ?? 'lote';
    if (!por.has(g)) por.set(g, { grupo: g, ...(GRUPOS_SUGERENCIA[g] ?? GRUPOS_SUGERENCIA.lote), contra: s.contra ?? null, movimientos: [], total: 0 });
    const x = por.get(g); x.movimientos.push({ m, s }); x.total = centavos(x.total + m.monto);
  }
  const orden = Object.keys(GRUPOS_SUGERENCIA);
  return [...por.values()].sort((a, b) => orden.indexOf(a.grupo) - orden.indexOf(b.grupo));
}
/** Aplica la sugerencia de un movimiento. opciones.contra: otra cuenta para las que se clasifican (p. ej. comisiones). */
export function aplicarSugerencia(mid, opciones = {}) {
  const m = banco().find(x => x.id === mid), s = m && sugerencia(m);
  if (!s) return { error: 'Ya no hay sugerencia para este movimiento.' };
  if (s.tipo === 'clasificar') {
    const contra = opciones.contra && catalogo().some(([c]) => c === opciones.contra) ? opciones.contra : s.contra;
    return clasificar(mid, contra) ? { ok: true, grupo: s.grupo } : { error: 'No se pudo.' };
  }
  const r = dividir(mid, s.partes); return r?.error ? r : { ...(r ?? {}), ok: true, grupo: s.grupo };
}

// ------------------------------------------------------------------ cierre del año, asientos recurrentes, recordatorios e ISR
export const ejercicios = () => D?.ejercicios ?? [];
/** Cerrar el año: la utilidad o pérdida pasa a Utilidades retenidas (lo calcula el libro). Pide diciembre cerrado. */
export function cerrarAnio(anio) {
  anio = +anio;
  if (ejercicios().includes(anio)) return { error: 'Ese año ya está cerrado.' };
  if (!mesCerrado(`${anio}-12-01`)) return { error: `Primero cierra diciembre de ${anio}.` };
  D.ejercicios = [...ejercicios(), anio]; anotar('ejercicios', String(anio), 'crear', null, { anio });
  enSupabase(sb?.from('ejercicios').insert({ negocio_id: nid(), anio })); guardar(); return { ok: true };
}
export function reabrirAnio(anio) {
  anio = +anio;
  D.ejercicios = ejercicios().filter(a => a !== anio); anotar('ejercicios', String(anio), 'borrar', { anio }, null);
  enSupabase(sb?.from('ejercicios').delete().eq('negocio_id', nid()).eq('anio', anio)); guardar(); return { ok: true };
}
export const recurrentes = () => D?.recurrentes ?? [];
/** Plantilla de un asiento que se repite cada mes (desde un mes que no esté cerrado). */
export function guardarRecurrente({ descripcion, lineas, dia, desde }) {
  descripcion = String(descripcion ?? '').trim().slice(0, 200);
  if (!descripcion) return { error: 'Ponle una descripción.' };
  const L = (lineas ?? []).map(l => ({ cuenta: String(l.cuenta), debe: centavos(l.debe), haber: centavos(l.haber) })).filter(l => l.debe || l.haber);
  const v = asientoValido(L); if (!v.ok) return { error: v.error };
  if (!/^\d{4}-\d{2}$/.test(desde ?? '')) return { error: 'Elige desde qué mes.' };
  if (cierres().some(m => m >= desde)) return { error: 'Ya hay meses cerrados desde ese mes: empieza después del último mes cerrado.' };
  const r = { id: uuid(), descripcion, lineas: L, dia: Math.max(1, Math.min(28, Math.round(+dia || 28))), desde, hasta: null };
  (D.recurrentes ??= []).push(r); anotar('asientos_recurrentes', r.id, 'crear', null, r);
  enSupabase(sb?.from('asientos_recurrentes').insert({ ...r, negocio_id: nid() })); guardar(); return { recurrente: r };
}
/** Detenerla: ya no se genera desde el mes siguiente al último que corresponde (si ya pasó su día este mes, este mes queda). */
export function detenerRecurrente(id) {
  const r = recurrentes().find(x => x.id === id); if (!r || r.hasta) return { error: 'No se encontró o ya está detenida.' };
  const hoy = hoyPanama(), m = hoy.slice(0, 7), [a, mm] = m.split('-').map(Number);
  let hasta = +hoy.slice(8, 10) >= r.dia ? m : new Date(Date.UTC(a, mm - 2, 1)).toISOString().slice(0, 7);
  const ultimoCerrado = cierres().filter(x => x >= r.desde).sort().pop();
  if (ultimoCerrado && hasta < ultimoCerrado) hasta = ultimoCerrado;
  if (hasta < r.desde) hasta = r.desde;
  r.hasta = hasta; anotar('asientos_recurrentes', id, 'cambiar', { hasta: null }, { hasta, descripcion: r.descripcion });
  enSupabase(sb?.from('asientos_recurrentes').update({ hasta }).eq('id', id)); guardar(); return { ok: true };
}
export const recordatorios = () => D?.recordatorios ?? [];
export function guardarRecordatorio({ titulo, dia, mes, repetir, nota = '' }) {
  titulo = String(titulo ?? '').trim().slice(0, 120); if (!titulo) return { error: 'Ponle un nombre.' };
  dia = Math.round(+dia); if (!(dia >= 1 && dia <= 31)) return { error: 'El día va del 1 al 31.' };
  repetir = repetir === 'anual' ? 'anual' : 'mensual'; mes = repetir === 'anual' ? Math.round(+mes) : null;
  if (repetir === 'anual' && !(mes >= 1 && mes <= 12)) return { error: 'Elige el mes.' };
  const r = { id: uuid(), titulo, dia, mes, repetir, nota: String(nota).trim().slice(0, 300), activo: true };
  (D.recordatorios ??= []).push(r); anotar('recordatorios', r.id, 'crear', null, r);
  enSupabase(sb?.from('recordatorios').insert({ ...r, negocio_id: nid() })); guardar(); return { recordatorio: r };
}
export function quitarRecordatorio(id) {
  const r = recordatorios().find(x => x.id === id); if (!r) return;
  D.recordatorios = recordatorios().filter(x => x.id !== id); anotar('recordatorios', id, 'borrar', r, null);
  enSupabase(sb?.from('recordatorios').delete().eq('id', id)); guardar();
}
export const proximos = (dias = 60) => calendario(hoyPanama(), recordatorios(), dias);
export const tipoContribuyente = () => D?.negocio?.tipo_contribuyente ?? 'juridica';
export function ponerTipoContribuyente(t) {
  D.negocio.tipo_contribuyente = t === 'natural' ? 'natural' : 'juridica';
  enSupabase(sb?.from('negocios').update({ tipo_contribuyente: D.negocio.tipo_contribuyente }).eq('id', nid())); guardar();
}
/** Base del impuesto sobre la renta del año (estimado) con los ajustes que ponga el contador. */
export function isrDelAnio(anio, ajustes = {}) {
  const R = resultadosDe(libro(), `${anio}-01-01`, `${anio}-12-31`);
  return { ...impuestoRenta({ utilidad: R.utilidad, noDeducibles: +ajustes.noDeducibles || 0, exentos: +ajustes.exentos || 0, tipo: tipoContribuyente() }), utilidad: R.utilidad, ingresos: R.totalIngresos };
}

// ------------------------------------------------------------------ planilla
export const empleados = () => D?.empleados ?? [];
export const tasasPlanilla = () => tasasCon(D?.negocio?.tasas_planilla ?? {});
export function guardarTasasPlanilla(t) {
  const x = { ...(D.negocio.tasas_planilla ?? {}), ...t };
  D.negocio.tasas_planilla = x; anotar('negocios', nid(), 'cambiar', null, { tasas_planilla: x });
  enSupabase(sb?.from('negocios').update({ tasas_planilla: x }).eq('id', nid())); guardar(); return tasasPlanilla();
}
export function guardarEmpleado(datos, id = null) {
  const x = { nombre: String(datos.nombre ?? '').trim().slice(0, 100), cedula: String(datos.cedula ?? '').trim().slice(0, 30), cargo: String(datos.cargo ?? '').trim().slice(0, 80),
    salario: centavos(+datos.salario), pago: datos.pago === 'mensual' ? 'mensual' : 'quincenal', ingreso: datos.ingreso, nota: String(datos.nota ?? '').trim().slice(0, 300) };
  if (!x.nombre) return { error: 'Escribe el nombre.' };
  if (!(x.salario > 0)) return { error: 'Escribe el salario mensual.' };
  if (!FECHA.test(x.ingreso ?? '')) return { error: 'Pon la fecha de ingreso.' };
  D.empleados ??= [];
  let e = id ? D.empleados.find(y => y.id === id) : null;
  if (e) { const dif = diferencia(e, { ...e, ...x }); Object.assign(e, x); if (dif) anotar('empleados', id, 'cambiar', dif.antes, { ...dif.despues, nombre: e.nombre }); enSupabase(sb?.from('empleados').update(x).eq('id', id)); }
  else { e = { id: uuid(), ...x, salida: null }; D.empleados.push(e); anotar('empleados', e.id, 'crear', null, { nombre: e.nombre }); enSupabase(sb?.from('empleados').insert({ ...e, negocio_id: nid() })); }
  guardar(); return { empleado: e };
}
export function darDeBajaEmpleado(id, fecha) {
  const e = empleados().find(x => x.id === id); if (!e) return { error: 'No se encontró.' };
  if (!FECHA.test(fecha ?? '') || fecha < e.ingreso) return { error: 'Pon una fecha de salida válida.' };
  e.salida = fecha; anotar('empleados', id, 'cambiar', { salida: null }, { salida: fecha, nombre: e.nombre });
  enSupabase(sb?.from('empleados').update({ salida: fecha }).eq('id', id)); guardar(); return { ok: true };
}
export const planillas = () => (D?.planillas ?? []).filter(p => !p.anulado_el);
export const nombrePlanilla = p => nombrePeriodo(p.periodo);
/** Una planilla nueva en borrador con los empleados que corresponden (quincena: los de pago quincenal; mes: los mensuales). */
export function nuevaPlanilla({ tipo = 'regular', periodo, fecha }) {
  if (!FECHA.test(fecha ?? '')) return { error: 'Pon la fecha de pago.' };
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado.' };
  if (planillas().some(p => p.periodo === periodo)) return { error: 'Ya hay una planilla de ese período.' };
  const T = tasasPlanilla();
  let lineas = [];
  if (tipo === 'decimo') {
    const [, anio, n] = /^decimo-(\d{4})-([123])$/.exec(periodo) ?? [];
    if (!anio) return { error: 'Elige la partida del décimo.' };
    const { desde, hasta } = periodoDecimo(+anio, +n, T), acum = decimoAcumulado(planillas(), desde, hasta);
    lineas = empleados().filter(e => acum.get(e.id) > 0).map(e => calcularDecimo(e, acum.get(e.id), T));
    if (!lineas.length) return { error: `No hay décimo acumulado entre el ${desde} y el ${hasta} (sale de las planillas aprobadas de esas fechas).` };
  } else {
    if (!/^\d{4}-\d{2}(-[12])?$/.test(periodo ?? '')) return { error: 'Elige el período.' };
    const pago = periodo.length > 7 ? 'quincenal' : 'mensual', [a, m] = periodo.slice(0, 7).split('-').map(Number);
    const ini = periodo.endsWith('-2') ? `${periodo.slice(0, 7)}-16` : `${periodo.slice(0, 7)}-01`, fin = periodo.endsWith('-1') ? `${periodo.slice(0, 7)}-15` : new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
    lineas = empleados().filter(e => e.pago === pago && e.ingreso <= fin && (!e.salida || e.salida >= ini)).map(e => ({ ...calcularLinea(e, pago, {}, T), ajustes: {} }));
    if (!lineas.length) return { error: `No hay empleados con pago ${pago} activos en ese período.` };
  }
  const p = { id: uuid(), tipo, periodo, fecha, estado: 'borrador', lineas, tasas: T };
  (D.planillas ??= []).push(p); anotar('planillas', p.id, 'crear', null, { periodo, tipo });
  enSupabase(sb?.from('planillas').insert({ ...p, negocio_id: nid() })); guardar(); return { planilla: p };
}
/** Cambiar los ajustes de un empleado en una planilla en borrador (horas extra, vacaciones, ausencias, descuentos). */
export function ajustarLinea(pid, empleadoId, ajustes) {
  const p = planillas().find(x => x.id === pid); if (!p || p.estado !== 'borrador' || p.tipo !== 'regular') return { error: 'Solo se cambia una planilla en borrador.' };
  const e = empleados().find(x => x.id === empleadoId); if (!e) return { error: 'No se encontró el empleado.' };
  const pago = p.periodo.length > 7 ? 'quincenal' : 'mensual', i = p.lineas.findIndex(l => l.empleado_id === empleadoId);
  const a = { extras: +ajustes.extras || 0, vacaciones: +ajustes.vacaciones || 0, ausencias: +ajustes.ausencias || 0, descuentos: +ajustes.descuentos || 0 };
  p.lineas[i] = { ...calcularLinea(e, pago, a, p.tasas), ajustes: a };
  enSupabase(sb?.from('planillas').update({ lineas: p.lineas }).eq('id', pid)); guardar(); return { linea: p.lineas[i] };
}
export function aprobarPlanilla(pid) {
  const p = planillas().find(x => x.id === pid); if (!p || p.estado !== 'borrador') return { error: 'Esa planilla ya está aprobada.' };
  if (mesCerrado(p.fecha)) return { error: 'Ese mes está cerrado.' };
  p.estado = 'aprobada'; p.aprobada_el = new Date().toISOString(); anotar('planillas', pid, 'cambiar', { estado: 'borrador' }, { estado: 'aprobada', periodo: p.periodo });
  enSupabase(sb?.from('planillas').update({ estado: 'aprobada' }).eq('id', pid)); guardar(); return { ok: true };
}
export function borrarBorrador(pid) {
  const p = planillas().find(x => x.id === pid); if (!p || p.estado !== 'borrador') return { error: 'Solo se borra un borrador.' };
  D.planillas = (D.planillas ?? []).filter(x => x.id !== pid); anotar('planillas', pid, 'borrar', { periodo: p.periodo }, null);
  enSupabase(sb?.from('planillas').delete().eq('id', pid)); guardar(); return { ok: true };
}
export const anularPlanilla = (pid, motivo) => { const r = marcarAnulado(D?.planillas ?? [], 'planillas', pid, motivo); if (!r.error) guardar(); return r; };
export const totalesDe = p => totalesPlanilla(p.lineas);
export const prestacionesActuales = () => calcularPrestaciones(planillas(), empleados());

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

// ------------------------------------------------------------------ demostración: lo que «llegó al correo» hoy
// Como si la IA ya hubiera leído cada documento: pasan por la misma decisión (destino.js) que en el servidor.
function llegadasDemo() {
  const hoy = hoyPanama(), deber = porCobrar().find(x => x.saldo > 50), factura = porPagar().find(x => x.saldo > 20), cuenta = cuentasBancarias()[0];
  const llegar = (archivo, remitente, doc) => { try { archivarDoc(archivo, doc, { visto: false, origen: 'correo', remitente }); } catch (e) { console.warn('demo', e); } };
  if (deber) llegar('Comprobante ACH.pdf', 'pagos@' + (deber.venta.cliente || 'cliente').toLowerCase().replace(/[^a-z]+/g, '') + '.com', { tipo: 'pago_cliente', confianza: 'alta', resumen: `Transferencia de ${deber.venta.cliente}`, pagos: [{ fecha: hoy, cliente: deber.venta.cliente, monto: deber.saldo, forma: 'transferencia', referencia: '4471029', factura: deber.venta.numero_factura || '' }] });
  if (factura) llegar('Nota de crédito NC-0318.pdf', 'facturacion@proveedor.com', { tipo: 'nota_credito', confianza: 'alta', resumen: `Nota de crédito de ${factura.gasto.proveedor}`, notas: [{ fecha: hoy < factura.gasto.fecha ? factura.gasto.fecha : hoy, proveedor: factura.gasto.proveedor, proveedor_ruc: factura.gasto.proveedor_ruc || '', numero: 'NC-0318', factura: factura.gasto.numero_factura || '', monto: Math.min(20, factura.saldo), itbms: 0, motivo: 'Producto dañado devuelto' }] });
  llegar('Planilla CSS noviembre.pdf', 'sipe@css.gob.pa', { tipo: 'planilla', confianza: 'alta', resumen: 'Planilla de la CSS (SIPE) del mes pasado' });
  if (cuenta) { const ult = banco().filter(m => m.cuenta_id === cuenta.id).slice(-2);
    llegar('Estado de cuenta.pdf', 'estados@banco.com', { tipo: 'extracto_banco', confianza: 'alta', resumen: `Extracto de ${cuenta.nombre}`, banco: cuenta.banco || 'Banco', cuenta: cuenta.ultimos4 || '', movimientos: [...ult.map(m => ({ fecha: m.fecha, descripcion: m.descripcion, monto: m.monto, referencia: m.referencia || '' })), { fecha: hoy, descripcion: 'CARGO MANEJO DE CUENTA', monto: -5, referencia: '' }] }); }
  llegar('Cotización vitrina.pdf', 'ventas@vitrinas.com', { tipo: 'otro', confianza: 'media', resumen: 'Cotización de una vitrina refrigerada (no es factura)' });
  // y una factura de compra que se registró sola sin que la vieras
  const solo = bandeja().find(b => b.estado === 'registrado' && b.automatico && (b.tipo ?? 'factura_compra') === 'factura_compra'); if (solo) solo.visto = false;
}

// ------------------------------------------------------------------ el asistente con IA (todos los planes: básica, intermedia o avanzada)
// prueba local con Claude de verdad: se pide con ?asistente=local y se recuerda en la pestaña (la demo limpia la dirección)
export const asistenteLocal = (() => { try { if (new URLSearchParams(location.search).get('asistente') === 'local') sessionStorage.setItem('cuadre-asistente-local', '1'); return sessionStorage.getItem('cuadre-asistente-local') === '1'; } catch (_) { return false; } })();
// ------------------------------------------------------------------ el plan del negocio y lo que trae
const ORDEN_PLAN = { esencial: 0, negocio: 1, completo: 2 };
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
const NIVEL = { esencial: 'IA básica', negocio: 'IA intermedia', completo: 'IA avanzada' };
/** Qué IA trae el plan del negocio (en la demostración, la de ejemplo). */
export const nivelIA = () => NIVEL[plan()];
/** Preguntas al asistente que trae cada plan: [al mes, al día] (igual que NIVELES_IA del servidor). */
export const PREGUNTAS_PLAN = { esencial: [300, 20], negocio: [150, 30], completo: [200, 40] };
export const preguntasDelPlan = () => PREGUNTAS_PLAN[plan()] ?? PREGUNTAS_PLAN.esencial;
/** Cuántas preguntas lleva el negocio este mes y hoy: { mes, dia } (o null en la demostración o sin la migración 028). */
export async function preguntasUsadas() {
  if (modo !== 'real') return null;
  const { data, error } = await sb.rpc('cuadre_preguntas_usadas', { p_negocio: nid() });
  return error || !data ? null : { mes: Number(data.mes) || 0, dia: Number(data.dia) || 0 };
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
