// Gør, at appen kan åbnes uden net og viser en ordentlig besked. Fund og noter gemmes aldrig på enheden.
const LAGER = 'kilderadar-1', MAKS = 40

self.addEventListener('install', e => { e.waitUntil(caches.open(LAGER).then(c => c.addAll(['/', '/tema.js', '/favicon.svg'])).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(l => Promise.all(l.filter(n => n.startsWith('kilderadar-') && n !== LAGER).map(n => caches.delete(n)))).then(() => self.clients.claim())) })

const gem = async (noegle, svar) => {
  const c = await caches.open(LAGER); await c.put(noegle, svar)
  // De ældste udgaver af appens filer ryger ud
  const filer = (await c.keys()).filter(r => new URL(r.url).pathname.startsWith('/assets/'))
  await Promise.all(filer.slice(0, Math.max(0, filer.length - MAKS)).map(r => c.delete(r)))
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/noegle')) return
  if (e.request.mode === 'navigate') {
    // Altid den nyeste udgave, når der er net
    e.respondWith(fetch(e.request).then(r => { if (r.ok) e.waitUntil(gem('/', r.clone())); return r }).catch(async () => (await caches.match('/')) || Response.error()))
  } else if (u.pathname.startsWith('/assets/')) {
    // Filnavnet skifter med indholdet, så en gemt fil er altid rigtig
    e.respondWith(caches.match(e.request).then(m => m || fetch(e.request).then(r => { if (r.ok && !(r.headers.get('Content-Type') || '').includes('text/html')) e.waitUntil(gem(e.request, r.clone())); return r })))
  } else if (u.pathname === '/tema.js' || u.pathname === '/favicon.svg') {
    e.respondWith(fetch(e.request).then(r => { if (r.ok) e.waitUntil(gem(e.request, r.clone())); return r }).catch(async () => (await caches.match(e.request)) || Response.error()))
  }
})
