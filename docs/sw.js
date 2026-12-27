// Páginas de la revista: primero lo guardado (cada versión tiene su carpeta).
// Todo lo demás: primero la red, para que un número nuevo aparezca de inmediato.
const CACHE = 'unidos-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.pdf')) return;
  const pagina = /\/numeros\/n\d+-v\d+\//.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const guardado = await c.match(e.request);
    if (pagina && guardado) return guardado;
    try {
      const r = await fetch(e.request);
      if (r.ok) await c.put(e.request, r.clone());
      return r;
    } catch (err) {
      if (guardado) return guardado;
      throw err;
    }
  })());
});
