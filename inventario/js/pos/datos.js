// Lo que la tablet guarda y cómo habla con el servidor. Trabaja sobre la última copia que le mandaron más lo que
// todavía no ha subido, así que sin internet sigue funcionando igual.
import { NUBE } from '../config.js?v=116';
import { ejemplo, completar, CLAVE_DEMO } from '../ejemplo.js?v=116';
import * as P from '../documentos.js?v=116';
import * as G from '../empleados.js?v=116';
import * as L from '../logica.js?v=116';

export const DEMO = new URLSearchParams(location.search).has('demo');
const TOPE_SUBIDA = 20;
export const hoy = () => new Date().toLocaleDateString('en-CA');
export const hora = () => new Date().toLocaleTimeString('es-PA', { hour: '2-digit', minute: '2-digit', hour12: false });
export const cuando = () => ({ fecha: hoy(), hora: hora() });

// ---------- lo guardado en la tablet ----------
const bases = new Map();
function abrir(nombre) {
  if (!bases.has(nombre)) bases.set(nombre, new Promise((ok, no) => {
    const p = indexedDB.open(nombre, 1);
    p.onupgradeneeded = () => p.result.createObjectStore('datos');
    p.onsuccess = () => ok(p.result);
    p.onerror = () => { bases.delete(nombre); no(p.error); };
  }));
  return bases.get(nombre);
}
const enBase = (nombre, modo, accion) => abrir(nombre).then(db => new Promise((ok, no) => {
  const t = db.transaction('datos', modo), p = accion(t.objectStore('datos'));
  t.oncomplete = () => ok(p?.result);
  t.onerror = t.onabort = () => no(t.error);
}));
const MIA = DEMO ? 'enlaza-pos-demo' : 'enlaza-pos';
const leer = (k, nombre = MIA) => enBase(nombre, 'readonly', t => t.get(k));
const poner = (k, v, nombre = MIA) => enBase(nombre, 'readwrite', t => t.put(v, k));
const quitar = k => enBase(MIA, 'readwrite', t => t.delete(k));

export const S = {
  conexion: null,          // { token, tablet, empresa } | { demo, tablet }
  vista: null,             // lo último que se sabe de la bodega
  version: 0,
  cola: [],                // { doc, fotos } sin subir
  rechazados: [],          // lo que el servidor no pudo aplicar
  enLinea: true,
  cortada: false,          // la desconectaron desde el panel
  alCambiar: () => {},
};

export async function cargar() {
  [S.conexion, S.vista, S.version, S.cola, S.rechazados] = await Promise.all(['conexion', 'vista', 'version', 'cola', 'rechazados'].map(k => leer(k)));
  S.version ||= 0;
  S.cola ||= [];
  S.rechazados ||= [];
  if (DEMO && S.conexion) await vistaDemo();
}
const guardar = () => Promise.all([poner('vista', S.vista), poner('version', S.version), poner('conexion', S.conexion)]);

// Lo que falta por subir se lee y se escribe de uno en uno: dos pestañas abiertas no se pisan.
const enTurno = f => globalThis.navigator?.locks ? navigator.locks.request('enlaza-pos-cola', f) : f();
async function escribirCola(cambio) {
  S.cola = cambio((await leer('cola')) ?? []);
  await poner('cola', S.cola);
}
const cambiarCola = cambio => enTurno(() => escribirCola(cambio));
const empresaDe = token => String(token ?? '').split('.')[0];

/** Una foto solo se borra de la tablet cuando el servidor la tiene (o dice que no sirve). */
async function subirFotos(fotos, token) {
  const faltan = {};
  for (const [id, datos] of Object.entries(fotos)) {
    const f = await pedir('pos/foto', { cuerpo: { id, datos }, token });
    if (f.estado === 401) return null;
    if (f.estado !== 200 && f.estado !== 400) faltan[id] = datos;
  }
  return faltan;
}

/** La bodega tal como está ahora: la copia del servidor con lo que falta por subir ya aplicado. */
export function actual() {
  const E = structuredClone(S.vista);
  for (const { doc } of S.cola) P.aplicarDocumento(E, doc, cuando(), S.conexion.tablet);
  return E;
}

// ---------- la demostración: el mismo navegador que el panel ----------
async function datosDemo() {
  let E = await leer(CLAVE_DEMO, 'enlaza-inventario').catch(() => null);
  E ??= ejemplo(hoy(), hora());
  return completar(E);
}
async function guardarDemo(E) {
  await poner(CLAVE_DEMO, E, 'enlaza-inventario');
  const canal = globalThis.BroadcastChannel && new BroadcastChannel('enlaza-inventario');
  canal?.postMessage('guardado');
  canal?.close();
}
async function vistaDemo() {
  const E = await datosDemo(), t = E.tablets.find(t => t.id === S.conexion.tablet.id && t.activa);
  if (!t) { S.cortada = true; S.vista = null; return; }
  S.vista = P.vistaPos(E, t);
}
export async function bodegasDemo() {
  const E = await datosDemo();
  await guardarDemo(E);
  return E.bodegas;
}
export async function vincularDemo(bodega, nombre) {
  const E = await datosDemo();
  const tablet = { id: 'tb' + G.azar(4), nombre: nombre || `Tablet de ${bodega}`, bodega, activa: true, vinculo: 'Demostración', fecha: hoy(), ultima: `${hoy()} ${hora()}` };
  E.tablets.push(tablet);
  L.registrar(E, { tipo: 'config', bodega, frase: `conectó la tablet «${tablet.nombre}» a ${bodega}` }, 'Demostración', { fecha: hoy(), hora: hora() });
  await guardarDemo(E);
  S.conexion = { demo: true, tablet: { id: tablet.id, nombre: tablet.nombre, bodega }, empresa: E.empresa };
  S.cortada = false;
  await vistaDemo();
  await guardar();
}

// ---------- con servidor ----------
const direccion = ruta => NUBE ? `${NUBE.url}/functions/v1/inventario/${ruta}` : `../api/${ruta}`;
async function pedir(ruta, { cuerpo, token } = {}) {
  const cabeceras = { ...(NUBE && { apikey: NUBE.anonKey }), ...(token && { authorization: 'Bearer ' + token }), ...(cuerpo !== undefined && { 'content-type': 'application/json' }) };
  const r = await fetch(direccion(ruta), { method: cuerpo === undefined ? 'GET' : 'POST', headers: cabeceras, cache: 'no-store', credentials: 'same-origin',
    ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }), signal: AbortSignal.timeout(20000) });
  return { ...await r.json(), estado: r.status };
}

/**
 * Un encargado entra con su cuenta solo para conectar la tablet. Devuelve sus bodegas y una función para terminar;
 * al final su sesión se cierra: la tablet se queda con su propio secreto, no con la cuenta de nadie.
 */
export async function entrarEncargado(correo, clave) {
  let sesion = '', salir;
  if (NUBE) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    const cliente = createClient(NUBE.url, NUBE.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await cliente.auth.signInWithPassword({ email: correo, password: clave });
    if (error) return { error: 'El correo o la contraseña no coinciden.' };
    sesion = data.session.access_token;
    salir = () => cliente.auth.signOut({ scope: 'local' }).catch(() => {});
  } else {
    const r = await pedir('entrar', { cuerpo: { correo, clave } });
    if (r.estado !== 200) return { error: r.error || 'No se pudo entrar.' };
    salir = () => pedir('salir', { cuerpo: {} }).catch(() => {});
  }
  const e = await pedir('pos/bodegas', { token: sesion });
  if (!e.bodegas) { await salir(); return { error: e.error || 'Esa cuenta no tiene una empresa en Inventario.' }; }
  return {
    bodegas: e.bodegas,
    cancelar: salir,
    async conectar(bodega, nombre) {
      // lo que no se ha subido es de su bodega: no se manda a otra ni se borra
      const antes = S.conexion?.tablet.bodega;
      if (S.cola.length && antes && antes !== bodega && this.bodegas.includes(antes)) return `Quedan documentos sin subir de ${antes}. Conéctala primero a esa bodega.`;
      const r = await pedir('pos/vincular', { cuerpo: { bodega, nombre }, token: sesion });
      if (r.estado !== 200) return r.error || 'No se pudo conectar.';
      await salir();
      // si ahora es otra empresa, lo pendiente de la anterior no le corresponde: se aparta, no se borra
      const vieja = empresaDe(S.conexion?.token), nueva = empresaDe(r.token);
      if (S.conexion && vieja !== nueva && S.cola.length) {
        await poner('cola-de:' + vieja, S.cola);
        for (const { doc } of S.cola) S.rechazados.push({ id: doc.id, tipo: doc.tipo, hora: doc.hora, error: `era de ${S.conexion.empresa} y no se ha subido; se sube si la tablet vuelve a esa empresa` });
        await poner('rechazados', S.rechazados);
        await cambiarCola(() => []);
      }
      const apartada = await leer('cola-de:' + nueva);
      if (apartada?.length) {
        await cambiarCola(cola => [...apartada, ...cola]);
        await quitar('cola-de:' + nueva);
      }
      S.conexion = { token: r.token, tablet: r.tablet, empresa: r.empresa };
      Object.assign(S, { cortada: false, version: 0, vista: null });
      await guardar();
      await sincronizar();
      return S.vista ? '' : 'Se conectó, pero no llegaron los datos. Revisa el internet.';
    },
  };
}

function cortar() {
  S.cortada = true;
  S.vista = null;          // sin los PIN ni los productos; lo que faltaba por subir se guarda
  return guardar();
}

let enCurso = null;
/** Sube lo pendiente y trae lo nuevo. No se corre dos veces a la vez. */
export function sincronizar() {
  return enCurso ??= (async () => {
    try {
      if (!S.conexion || S.cortada) return;
      if (DEMO) { await vistaDemo(); await guardar(); return; }
      const token = S.conexion.token;
      let r;
      S.cola = (await leer('cola')) ?? [];
      const pendientes = (await leer('fotos-pendientes')) ?? {};
      if (Object.keys(pendientes).length) {
        const faltan = await subirFotos(pendientes, token);
        if (!faltan) return cortar();
        await poner('fotos-pendientes', faltan);
      }
      if (S.cola.length) {
        const tanda = S.cola.slice(0, TOPE_SUBIDA);
        for (const x of tanda) {
          const faltan = await subirFotos(x.fotos ?? {}, token);
          if (!faltan) return cortar();
          // si la foto no cabe, el documento sube sin ella y la foto se queda esperando
          if (Object.keys(faltan).length) await poner('fotos-pendientes', { ...(await leer('fotos-pendientes')), ...faltan });
        }
        r = await pedir('pos/subir', { cuerpo: { documentos: tanda.map(x => x.doc) }, token });
        if (r.estado === 401) return cortar();
        if (r.estado !== 200) throw new Error(r.error);
        const hechos = new Map(r.resultados.map(x => [x.id, x]));
        for (const { doc } of tanda) {
          const res = hechos.get(doc.id);
          if (res?.error && !S.rechazados.some(z => z.id === doc.id)) S.rechazados.push({ id: doc.id, tipo: doc.tipo, error: res.error, hora: doc.hora });
        }
        await poner('rechazados', S.rechazados);
        await cambiarCola(cola => cola.filter(x => !hechos.has(x.doc.id)));
      } else {
        r = await pedir(`pos/estado?v=${S.vista ? S.version : 0}`, { token });
        if (r.estado === 401) return cortar();
        if (r.estado !== 200) throw new Error(r.error);
      }
      S.version = r.version;
      if (r.vista) S.vista = r.vista;
      S.enLinea = true;
      await guardar();
    } catch (e) {
      S.enLinea = false;
      console.warn('sin conexión:', e.message);
    } finally {
      enCurso = null;
      S.alCambiar();
    }
    if (S.enLinea && S.cola.length && !S.cortada) setTimeout(sincronizar, 50);
  })();
}

/**
 * Confirma un documento. Se prueba contra la copia de la tablet (ahí se ven los permisos y lo que no alcanza); si
 * está bien queda en la cola y se sube en cuanto se pueda. `fotos`: id → imagen.
 */
export async function confirmar(doc, fotos = {}) {
  const completo = { ...doc, id: 'd' + Date.now().toString(36) + G.azar(5), bodega: S.conexion.tablet.bodega, tablet: S.conexion.tablet.id, hora: cuando() };
  if (DEMO) {
    const E = await datosDemo(), t = E.tablets.find(t => t.id === S.conexion.tablet.id && t.activa);
    if (!t) { S.cortada = true; return { error: 'Esta tablet fue desconectada.' }; }
    const r = P.aplicarDocumento(E, completo, cuando(), t);
    if (r.error) return r;
    for (const [id, datos] of Object.entries(fotos)) await poner('foto:' + id, datos, 'enlaza-inventario');
    await guardarDemo(E);
    S.vista = P.vistaPos(E, t);
    await guardar();
    return { doc: r.doc };
  }
  const r = await enTurno(async () => {
    S.cola = (await leer('cola')) ?? [];
    const r = P.aplicarDocumento(actual(), completo, cuando(), S.conexion.tablet);
    if (!r.error) await escribirCola(cola => [...cola, { doc: completo, fotos }]);
    return r;
  });
  if (r.error) return r;
  sincronizar();
  return { doc: r.doc, pendiente: true };
}

export const olvidarRechazados = () => { S.rechazados = []; return poner('rechazados', []); };
export const guardarBorrador = b => b ? poner('borrador', b) : quitar('borrador');
export const leerBorrador = () => leer('borrador');

const fotos = new Map();
export function foto(id) {
  if (!fotos.has(id)) fotos.set(id, (async () => {
    const guardada = await leer('foto:' + id, DEMO ? 'enlaza-inventario' : MIA).catch(() => null);
    if (guardada) return guardada;
    if (DEMO || !S.conexion?.token) return null;
    const r = await pedir('pos/foto?id=' + encodeURIComponent(id), { token: S.conexion.token }).catch(() => null);
    if (r?.datos) await poner('foto:' + id, r.datos);
    return r?.datos ?? null;
  })().then(d => { if (!d) fotos.delete(id); return d; }));
  return fotos.get(id);
}
