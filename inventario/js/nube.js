// Lo que habla con el servidor: el de la oficina (node servidor.js) o el de la web (función «inventario» de Supabase,
// con la misma cuenta de Enlaza Canales). Si la app se abre sin ninguno, queda como demostración.
import { NUBE } from './config.js?v=109';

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

export async function pedirServidor(ruta, cuerpo) {
  const cabeceras = cuerpo === undefined ? {} : { 'content-type': 'application/json' };
  let destino = 'api/' + ruta;
  if (enLaWeb) {
    const { data } = await (await cuentas()).auth.getSession();    // renueva la sesión si hace falta
    destino = `${NUBE.url}/functions/v1/inventario/${ruta}`;
    cabeceras.apikey = NUBE.anonKey;
    if (data.session) cabeceras.authorization = 'Bearer ' + data.session.access_token;
  }
  const r = await fetch(destino, cuerpo === undefined ? { cache: 'no-store', headers: cabeceras } : { method: 'POST', headers: cabeceras, body: JSON.stringify(cuerpo) });
  return { ...await r.json(), estado: r.status };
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
