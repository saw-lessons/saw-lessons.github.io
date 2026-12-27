/* sw.js: keeps this site on the phone, so it opens with no internet. YouTube is never saved.
   What to save is listed in files.json. The page itself (and its scripts and look) comes from the internet first, so an update shows the first time;
   with no answer in 3 seconds, the saved copy opens. Pictures and fonts come from the saved copy first.
   A page and its scripts always go together: a new page waits for its new scripts, and a saved page gets the saved ones, so an update never mixes old and new. */
const BOX = 'saw-site', WAIT = 3000, LONG = 20000;
const isPage = p => /\.(html|js|css)$/.test(new URL(here(p)).pathname);
const came = new Map(); // which open page came new from the internet (true) or from the saved copy (false)
const here = p => new URL(p, self.registration.scope).href;
const plain = u => { const x = new URL(u); x.search = ''; x.hash = ''; if (x.pathname.endsWith('/')) x.pathname += 'index.html'; return x.href; };
async function saveAll() {
  const box = await caches.open(BOX), list = await fetch(here('files.json'), {cache: 'no-cache'}); if (!list.ok) return;
  await box.put(here('files.json'), list.clone());
  const {files} = await list.json();
  const got = await Promise.all(files.map(async f => { try { const r = await fetch(here(f), {cache: 'no-cache'}); if (!r.ok) return [f]; await r.clone().blob(); return [f, r]; } catch { return [f]; } }));
  // the pages and scripts are changed all at once, or not at all. A file that was never saved is always added
  const whole = got.every(([f, r]) => r || !isPage(f));
  await Promise.allSettled(got.map(async ([f, r]) => { if (r && (whole || !isPage(f) || !(await box.match(here(f))))) await box.put(here(f), r); }));
}
let busy = null; // one saving at a time
const save = () => busy || (busy = saveAll().finally(() => { busy = null; }));
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(save()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (e.data === 'save') e.waitUntil(save().catch(() => {})); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope) || r.headers.has('range')) return;
  const k = plain(r.url), page = isPage(k), nav = r.mode === 'navigate', mine = came.get(e.clientId);
  // the browser keeps its own copy for a few minutes: 'no-cache' makes it ask the site if the page has changed
  const was = caches.open(BOX).then(b => b.match(k));
  // a page counts as here once all of it is here, not at its first bytes: a weak or lost signal must not hold up the saved copy.
  // a page or script that is saved already is only changed by saveAll, together with the rest
  const fresh = (page ? fetch(r, {cache: 'no-cache'}) : fetch(r)).then(async n => { if (page && n.ok) await n.clone().blob(); if (n.ok && n.type === 'basic') { const c = n.clone(); if (!page || !(await was)) await (await caches.open(BOX)).put(k, c); } return n; });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const old = await was;
    if (old && !page) return old;
    if (old) {
      if (!nav && mine === false) return old;
      const n = await Promise.race([fresh.catch(() => null), new Promise(f => setTimeout(f, !nav && mine ? LONG : WAIT, null))]), ok = !!(n && n.ok);
      // the long wait for new scripts is only for a page that has changed. An unchanged one keeps to 3 seconds
      if (nav && e.resultingClientId && !(ok && await n.clone().text() === await old.clone().text())) came.set(e.resultingClientId, ok);
      if (nav) e.waitUntil(fresh.then(x => x.ok && save()).catch(() => {}));
      return ok ? n : old;
    }
    try { const n = await fresh; if (nav && e.resultingClientId) came.set(e.resultingClientId, n.ok); return n; } catch { return r.mode === 'navigate' ? (await (await caches.open(BOX)).match(here('index.html'))) || Response.error() : Response.error(); }
  })());
});
