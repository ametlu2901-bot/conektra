// Lo que habla con el servidor: el de la oficina (node servidor.js) o el de la web (función «inventario» de Supabase,
// con la misma cuenta de Enlaza Canales). Si la app se abre sin ninguno, queda como demostración.
import { NUBE } from './config.js?v=120';

export const CLIENTE = Math.random().toString(36).slice(2);   // para no avisarme de mis propios cambios
export const enLaWeb = !!NUBE;

let cliente;
/** El cliente de Supabase: la misma librería y la misma sesión que usa el portal. */
export function cuentas() {
  return cliente ??= import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm')
    .then(({ createClient }) => createClient(NUBE.url, NUBE.anonKey, { auth: { flowType: 'implicit', detectSessionInUrl: true, persistSession: true } }))
    .catch(e => { cliente = undefined; throw e; });
}
export async function quienSoy() {
  const { data } = await (await cuentas()).auth.getSession();
  return data.session?.user ?? null;
}

/** Adonde apunta la caja u otro sistema que se conecte (ver «Conexiones»). */
export const direccionApi = () => enLaWeb ? `${NUBE.url}/functions/v1/inventario/v1` : `${location.origin}/api/v1`;

// Las ventas y movimientos llegan por bloques y los que ya se bajaron se quedan aquí: si la caja vende, solo
// viaja lo nuevo.
const TIPOS = ['ventas', 'movimientos', 'documentos'];
let guardados = { clave: '', ventas: new Map(), movimientos: new Map(), documentos: new Map() };
const tengo = () => [guardados.clave, ...TIPOS.map(t => [...guardados[t]].map(([n, b]) => `${n}.${b.v}`).join(','))].join('|');

/** Arma las listas completas con lo que llegó y lo que ya había; `false` si falta algo y hay que pedir todo. */
export function armarHistoria(r) {
  const { clave, ...llegado } = r.historia, nuevo = { clave };
  for (const t of TIPOS) {
    nuevo[t] = new Map();
    for (const [n, v, filas] of llegado[t]) {
      const antes = guardados.clave === clave ? guardados[t].get(n) : null;
      if (!filas && antes?.v !== v) return false;
      nuevo[t].set(n, { v, filas: filas ?? antes.filas });
    }
  }
  guardados = nuevo;
  // copias: la app puede tocar lo que pinta sin dañar lo guardado
  for (const t of TIPOS) r.E[t] = [...nuevo[t].values()].flatMap(b => b.filas).map(x => ({ ...x })).concat(r.E[t] ?? []);
  delete r.historia;
  return true;
}
const olvidar = () => { guardados = { clave: '', ventas: new Map(), movimientos: new Map(), documentos: new Map() }; };

export async function pedirServidor(ruta, cuerpo) {
  const porBloques = enLaWeb && (ruta === 'estado' || ruta === 'accion' || ruta === 'deshacer');
  if (porBloques && cuerpo !== undefined) cuerpo = { ...cuerpo, tengo: tengo() };
  const cabeceras = cuerpo === undefined ? {} : { 'content-type': 'application/json' };
  let destino = 'api/' + ruta;
  if (enLaWeb) {
    const { data } = await (await cuentas()).auth.getSession();    // renueva la sesión si hace falta
    destino = `${NUBE.url}/functions/v1/inventario/${ruta}`;
    if (porBloques && cuerpo === undefined) destino += '?tengo=' + encodeURIComponent(tengo());
    cabeceras.apikey = NUBE.anonKey;
    if (data.session) cabeceras.authorization = 'Bearer ' + data.session.access_token;
  }
  const r = await fetch(destino, cuerpo === undefined ? { cache: 'no-store', headers: cabeceras } : { method: 'POST', headers: cabeceras, body: JSON.stringify(cuerpo) });
  const respuesta = { ...await r.json(), estado: r.status };
  if (respuesta.historia && !armarHistoria(respuesta)) {
    olvidar();
    return pedirServidor('estado').then(e => ({ ...e, ...(respuesta.r && { r: respuesta.r }) }));
  }
  return respuesta;
}

/** Lo que dice el servidor de esta sesión, o `null` si no hay servidor o se pidió la demostración. */
export async function preguntarEstado() {
  if (new URLSearchParams(location.search).has('demo')) return null;
  if (enLaWeb) {
    try { return await quienSoy() ? await pedirServidor('estado') : { estado: 401 }; }
    catch (_) { return { estado: 0, error: 'No hay conexión con el servidor.' }; }
  }
  try {
    const r = await fetch('api/estado', { cache: 'no-store' });
    return r.headers.get('content-type')?.includes('json') ? { ...await r.json(), estado: r.status } : null;
  } catch (_) { return null; }
}
