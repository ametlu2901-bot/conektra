// Lo que la tablet guarda y cómo habla con el servidor. Trabaja sobre la última copia que le mandaron más lo que
// todavía no ha subido, así que sin internet sigue funcionando igual.
import { NUBE } from '../config.js?v=118';
import { ejemplo, completar, CLAVE_DEMO } from '../ejemplo.js?v=118';
import * as P from '../documentos.js?v=118';
import * as G from '../empleados.js?v=118';
import * as L from '../logica.js?v=118';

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
// ---------- con servidor ----------
const direccion = ruta => NUBE ? `${NUBE.url}/functions/v1/inventario/${ruta}` : `../api/${ruta}`;
async function pedir(ruta, { cuerpo, token } = {}) {
  const cabeceras = { ...(NUBE && { apikey: NUBE.anonKey }), ...(token && { authorization: 'Bearer ' + token }), ...(cuerpo !== undefined && { 'content-type': 'application/json' }) };
  const r = await fetch(direccion(ruta), { method: cuerpo === undefined ? 'GET' : 'POST', headers: cabeceras, cache: 'no-store', credentials: 'same-origin',
    ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }), signal: AbortSignal.timeout(20000) });
  return { ...await r.json(), estado: r.status };
}

// ---------- entrar ----------
// Cada quien entra con su usuario y contraseña. Con internet los comprueba el servidor. La tablet guarda una huella de
// quien ya entró en ella, para que pueda volver a entrar cuando no haya internet.
async function recordar(usuario, clave, persona) {
  if (!globalThis.crypto?.subtle) return;          // en una página sin https no se puede, y no se guarda nada
  const sal = G.azar(16), accesos = (await leer('accesos')) ?? {};
  accesos[usuario] = { sal, huella: await G.huellaClave(clave, sal), persona };
  await poner('accesos', accesos);
}
async function olvidar(usuario) {
  const accesos = (await leer('accesos')) ?? {};
  delete accesos[usuario];
  await poner('accesos', accesos);
}
async function sinInternet(usuario, clave) {
  const v = ((await leer('accesos')) ?? {})[usuario];
  if (!v || !S.vista || S.cortada || !globalThis.crypto?.subtle || await G.huellaClave(clave, v.sal) !== v.huella || !S.vista.empleados.some(e => e.id === v.persona))
    return { error: 'Sin internet solo puede entrar quien ya entró antes en esta tablet.' };
  S.enLinea = false;
  return { persona: v.persona };
}

/** En la demostración no hay contraseñas guardadas: cualquiera sirve. */
async function entrarDemo(usuario, bodega) {
  const E = await datosDemo(), e = E.empleados.find(x => x.usuario === usuario && x.activo !== false);
  if (!e) return { error: 'En la demostración usa uno de los usuarios de abajo.' };
  const actual = E.tablets.find(t => t.id === S.conexion?.tablet.id && t.activa);
  const suyas = E.bodegas.filter(b => G.entraEn(e, b));
  if (!(actual && suyas.includes(actual.bodega) && (!bodega || bodega === actual.bodega))) {
    const b = bodega || (suyas.length === 1 ? suyas[0] : '');
    if (!b) return { elegir: suyas };
    const tablet = { id: 'tb' + G.azar(4), nombre: `Tablet de ${b}`, bodega: b, activa: true, vinculo: G.firmaPos(E, e), fecha: hoy(), ultima: `${hoy()} ${hora()}` };
    if (actual) actual.activa = false;
    E.tablets.push(tablet);
    L.registrar(E, { tipo: 'config', bodega: b, frase: `conectó la tablet «${tablet.nombre}» a ${b}` }, tablet.vinculo, cuando());
    S.conexion = { demo: true, tablet: { id: tablet.id, nombre: tablet.nombre, bodega: b }, empresa: E.empresa };
  }
  await guardarDemo(E);
  S.cortada = false;
  await vistaDemo();
  await guardar();
  return { persona: e.id };
}
export const usuariosDemo = async () => (await datosDemo()).empleados.filter(e => e.usuario && e.activo !== false).map(e => ({ usuario: e.usuario, nombre: e.nombre }));

/** Se queda con la conexión que dio el servidor. Lo que falte por subir no cambia de bodega ni de empresa. */
async function quedarse({ token, tablet, empresa }) {
  if (token === S.conexion?.token) return;
  // si ahora es otra empresa, lo pendiente de la anterior no le corresponde: se aparta, no se borra
  const vieja = empresaDe(S.conexion?.token), nueva = empresaDe(token);
  if (S.conexion && vieja !== nueva) {
    if (S.cola.length) {
      await poner('cola-de:' + vieja, S.cola);
      for (const { doc } of S.cola) S.rechazados.push({ id: doc.id, tipo: doc.tipo, hora: doc.hora, error: `era de ${S.conexion.empresa} y no se ha subido; se sube si la tablet vuelve a esa empresa` });
      await poner('rechazados', S.rechazados);
      await cambiarCola(() => []);
    }
    await quitar('accesos');
    await quitar('borrador');
  }
  const apartada = await leer('cola-de:' + nueva);
  if (apartada?.length) {
    await cambiarCola(cola => [...apartada, ...cola]);
    await quitar('cola-de:' + nueva);
  }
  S.conexion = { token, tablet, empresa };
  Object.assign(S, { version: 0, vista: null });
}

/**
 * Devuelve `{ persona }` si entró, `{ elegir }` si tiene que decir en qué bodega está la tablet, o `{ error }`.
 */
export async function entrar(usuario, clave, bodega = '') {
  const u = G.usuarioDe(usuario);
  if (DEMO) return entrarDemo(u, bodega);
  if (!NUBE && S.cola.length) await sincronizar();
  let r;
  try {
    r = await pedir('pos/entrar', { cuerpo: { usuario: u, clave, ...(bodega && { bodega }) }, token: S.cortada ? '' : S.conexion?.token });
  } catch (_) { return sinInternet(u, clave); }
  if (r.estado === 401 || r.estado === 429) {
    if (r.estado === 401) await olvidar(u);
    return { error: r.error };
  }
  if (r.estado >= 500) return sinInternet(u, clave);
  if (r.estado !== 200) return { error: r.error || 'No se pudo entrar.' };
  if (r.elegir) return { elegir: r.elegir };
  S.cola = (await leer('cola')) ?? [];
  const antes = S.conexion;
  if (S.cola.length && antes && antes.tablet.bodega !== r.tablet.bodega && empresaDe(antes.token) === empresaDe(r.token))
    return { error: `Quedan documentos sin subir de ${antes.tablet.bodega}. Súbelos antes de usar la tablet en ${r.tablet.bodega}.` };
  await quedarse(r);
  S.cortada = false;
  S.enLinea = true;
  await guardar();
  await sincronizar();
  if (!S.vista) await sincronizar();          // la primera pudo ser una vuelta que ya iba en camino
  if (!S.vista) return { error: 'Entraste, pero no llegaron los datos. Revisa el internet e inténtalo otra vez.' };
  await recordar(u, clave, r.persona);
  return { persona: r.persona };
}

function cortar() {
  S.cortada = true;
  S.vista = null;          // sin los PIN ni los productos; lo que faltaba por subir se guarda
  return Promise.all([guardar(), quitar('accesos')]);
}

let enCurso = null;
/** Sube lo pendiente y trae lo nuevo. No se corre dos veces a la vez. */
export function sincronizar() {
  // Sin conexión no se empieza nada: una vuelta que termina de inmediato dejaba `enCurso` puesto para siempre.
  if (!S.conexion || S.cortada) return Promise.resolve();
  return enCurso ??= (async () => {
    try {
      if (DEMO) { await vistaDemo(); await guardar(); return; }
      const token = S.conexion.token;
      const vieja = () => S.conexion?.token !== token;       // mientras tanto entró otra persona: esto ya no sirve
      let r;
      S.cola = (await leer('cola')) ?? [];
      const pendientes = (await leer('fotos-pendientes')) ?? {};
      if (Object.keys(pendientes).length) {
        const faltan = await subirFotos(pendientes, token);
        if (!faltan) return vieja() ? undefined : cortar();
        await poner('fotos-pendientes', faltan);
      }
      if (S.cola.length) {
        const tanda = S.cola.slice(0, TOPE_SUBIDA);
        for (const x of tanda) {
          const faltan = await subirFotos(x.fotos ?? {}, token);
          if (!faltan) return vieja() ? undefined : cortar();
          // si la foto no cabe, el documento sube sin ella y la foto se queda esperando
          if (Object.keys(faltan).length) await poner('fotos-pendientes', { ...(await leer('fotos-pendientes')), ...faltan });
        }
        r = await pedir('pos/subir', { cuerpo: { documentos: tanda.map(x => x.doc) }, token });
        if (vieja()) return;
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
        if (vieja()) return;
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
      S.alCambiar();
    }
    if (S.enLinea && S.cola.length && !S.cortada) setTimeout(sincronizar, 50);
  })().finally(() => { enCurso = null; });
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
