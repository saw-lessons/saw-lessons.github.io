/* sw.js: keeps this site on the phone, so it opens with no internet. YouTube is never saved.
   What to save is listed in files.json. A changed file reaches the phone on the visit after next, by itself. */
const BOX = 'saw-site';
const here = p => new URL(p, self.registration.scope).href;
const plain = u => { const x = new URL(u); x.search = ''; x.hash = ''; if (x.pathname.endsWith('/')) x.pathname += 'index.html'; return x.href; };
async function saveAll() {
  const box = await caches.open(BOX), list = await fetch(here('files.json'), {cache: 'no-cache'}); if (!list.ok) return;
  await box.put(here('files.json'), list.clone());
  const {files} = await list.json();
  await Promise.allSettled(files.map(async f => { const r = await fetch(here(f), {cache: 'no-cache'}); if (r.ok) await box.put(here(f), r); }));
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(saveAll()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (e.data === 'save') e.waitUntil(saveAll().catch(() => {})); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope) || r.headers.has('range')) return;
  e.respondWith((async () => {
    const box = await caches.open(BOX), k = plain(r.url), old = await box.match(k);
    const fresh = fetch(r).then(async n => { if (n.ok && n.type === 'basic') await box.put(k, n.clone()); return n; });
    if (old) { e.waitUntil(fresh.catch(() => {})); return old; }
    try { return await fresh; } catch { return r.mode === 'navigate' ? (await box.match(here('index.html'))) || Response.error() : Response.error(); }
  })());
});
