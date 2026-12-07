// TCG Multiversum (Browser-Version): App-Dateien für den Start ohne Netz zwischenspeichern
const C = 'tcgm-web-v2';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', './index.html', './vision.js', './capacitor.js', './manifest.webmanifest', './icon-192.png']).catch(() => {}))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('tcgm-web-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if(e.request.method !== 'GET' || u.origin !== location.origin) return;
  if(!['./','./index.html','./vision.js','./capacitor.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'].some(p => new URL(p, self.registration.scope).href === u.href)) return;
  // erst Netz (immer aktuell), bei Offline aus dem Zwischenspeicher
  e.respondWith(fetch(e.request).then(r => { if(r.ok && r.type === 'basic'){ const cp = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, cp)).catch(() => {})); } return r; }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html').then(x => x || Response.error()) : Response.error()))));
});
