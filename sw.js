const CACHE = 'flutecrafter-v2';
const EXT_CACHE = 'flutecrafter-ext-v1'; // VexFlow (CDN) preservado entre atualizações
const VEXFLOW = 'https://cdn.jsdelivr.net/npm/vexflow@4.2.5/build/cjs/vexflow.js';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon.svg'];

// Instala sem falhar se algum arquivo estiver ausente (cada um é guardado separadamente).
self.addEventListener('install', e => {
  e.waitUntil(
    Promise.all([
      caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))),
      // partitura (VexFlow) offline já na 1ª visita, sem baixar de novo se já guardado
      caches.open(EXT_CACHE).then(async c => { if (!(await c.match(VEXFLOW))) await c.add(VEXFLOW); }).catch(() => {}),
    ]).then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== EXT_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
// Rede primeiro (sempre pega a versão mais nova); se estiver offline, usa o que já foi guardado.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) {
    e.respondWith(caches.open(EXT_CACHE).then(async c => {
      const cached = await c.match(e.request);
      if (cached) return cached;
      const res = await fetch(e.request);
      if (res && (res.ok || res.type === 'opaque')) c.put(e.request, res.clone());
      return res;
    }).catch(() => fetch(e.request)));
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && (res.ok || res.type === 'opaque')) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() =>
      caches.match(e.request).then(r =>
        r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error())
      )
    )
  );
});
