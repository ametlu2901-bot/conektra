// Para que el POS abra sin internet: primero la red y, si no hay, la última copia. Los datos no pasan por aquí
// (esos los guarda la tablet en su propia base).
const CAJA = 'enlaza-pos-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ns => Promise.all(ns.filter(n => n.startsWith('enlaza-pos') && n !== CAJA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.pathname.includes('/api/') || u.pathname.includes('/functions/')) return;
  if (u.origin !== location.origin && !/^fonts\.(googleapis|gstatic)\.com$|^cdn\.jsdelivr\.net$/.test(u.hostname)) return;
  e.respondWith((async () => {
    const caja = await caches.open(CAJA);
    try {
      const r = await fetch(e.request);
      if (r.ok || r.type === 'opaque') caja.put(e.request, r.clone());
      return r;
    } catch (error) {
      const guardada = await caja.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
      if (guardada) return guardada;
      throw error;
    }
  })());
});
