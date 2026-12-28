// Lo que habla con el servidor. Si la app se abre sin él (archivos sueltos), queda como demostración.
export const CLIENTE = Math.random().toString(36).slice(2);   // para no avisarme de mis propios cambios

export async function pedirServidor(ruta, cuerpo) {
  const r = await fetch('api/' + ruta, cuerpo === undefined ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  return { ...await r.json(), estado: r.status };
}

/** Lo que dice el servidor de esta sesión, o `null` si no hay servidor o se pidió la demostración. */
export async function preguntarEstado() {
  if (new URLSearchParams(location.search).has('demo')) return null;
  try {
    const r = await fetch('api/estado', { cache: 'no-store' });
    return r.headers.get('content-type')?.includes('json') ? { ...await r.json(), estado: r.status } : null;
  } catch (_) { return null; }
}
