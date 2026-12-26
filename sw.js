/* sw.js: keeps this site on the phone, so it opens with no internet. YouTube is never saved.
   What to save is listed in files.json. The page itself (and its scripts and look) comes from the internet first, so an update shows the first time;
   with no answer in 3 seconds, the saved copy opens. Pictures and fonts come from the saved copy first. */
const BOX = 'saw-site', WAIT = 3000;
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
  const k = plain(r.url), page = /\.(html|js|css)$/.test(new URL(k).pathname);
  // the browser keeps its own copy for a few minutes: 'no-cache' makes it ask the site if the page has changed
  const fresh = (page ? fetch(r, {cache: 'no-cache'}) : fetch(r)).then(async n => { if (n.ok && n.type === 'basic') { const c = n.clone(); await (await caches.open(BOX)).put(k, c); } return n; });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const old = await (await caches.open(BOX)).match(k);
    if (old && !page) return old;
    if (old) {
      const n = await Promise.race([fresh.catch(() => null), new Promise(f => setTimeout(f, WAIT, null))]);
      return n && n.ok ? n : old;
    }
    try { return await fresh; } catch { return r.mode === 'navigate' ? (await (await caches.open(BOX)).match(here('index.html'))) || Response.error() : Response.error(); }
  })());
});
