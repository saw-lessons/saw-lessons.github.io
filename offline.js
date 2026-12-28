/* offline.js: turns on sw.js and says when the site is saved. Put <p data-saved></p> where the words should go.
   "Saved" is said only when the saved page is this one (or newer) and every file on its list is there. Each page carries its number in <meta name="saw-page">. */
{
const say = t => { window.sawSaved = t; document.querySelectorAll('[data-saved]').forEach(e => { e.textContent = t; }); };
const mine = Number(document.querySelector('meta[name="saw-page"]')?.content) || 0;
const look = async () => {
  try {
    const box = await caches.open('saw-site'), at = p => new URL(p, location.href).href, list = await box.match(at('files.json')), page = await box.match(at('index.html'));
    if (!list || !page) { say('Saving for no signal. Stay online a moment.'); return false; }
    const {files} = await list.clone().json(), got = await Promise.all(files.map(f => box.match(at(f)))), n = got.filter(Boolean).length;
    const its = Number(/<meta name="saw-page" content="(\d+)">/.exec(await page.clone().text())?.[1]) || 0;
    const all = n === files.length, same = its >= mine;
    say(all && same ? 'Saved on this device. It opens with no signal. Videos still need internet.' : `Saving for no signal: ${all ? 'the newest pages are still on their way' : `${n} of ${files.length}`}. Stay online a moment.`);
    return all && same;
  } catch { return false; }
};
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(async () => {
    const r = await navigator.serviceWorker.ready; navigator.storage?.persist?.().catch(() => {});
    const save = () => { if (navigator.onLine) (r.active || navigator.serviceWorker.controller)?.postMessage('save'); };
    save(); addEventListener('online', save);
    // it looks every second at first, then every 5, for as long as it takes, and asks for the saving again every half minute
    for (let i = 1; !(await look()); i++) { await new Promise(f => setTimeout(f, i < 30 ? 1000 : 5000)); if (i >= 30 && i % 6 === 0) save(); }
    removeEventListener('online', save);
  }).catch(() => say('This browser cannot save the site for later.'));
} else say('This browser cannot save the site for later.');
}
