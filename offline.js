/* offline.js: turns on sw.js and says when the site is saved. Put <p data-saved></p> where the words should go. */
{
const say = t => document.querySelectorAll('[data-saved]').forEach(e => { e.textContent = t; });
const look = async () => {
  try {
    const box = await caches.open('saw-site'), at = p => new URL(p, location.href).href, list = await box.match(at('files.json')); if (!list) return false;
    const {files} = await list.json(), got = await Promise.all(files.map(f => box.match(at(f)))); const n = got.filter(Boolean).length;
    say(n === files.length ? 'Saved on this device. It opens with no signal. Videos still need internet.' : `Saving for no signal: ${n} of ${files.length}. Stay online a moment.`);
    return n === files.length;
  } catch { return false; }
};
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(async () => {
    const r = await navigator.serviceWorker.ready; navigator.storage?.persist?.().catch(() => {});
    if (navigator.onLine) r.active?.postMessage('save');
    for (let i = 0; i < 30 && !(await look()); i++) await new Promise(f => setTimeout(f, 1000));
  }).catch(() => say('This browser cannot save the site for later.'));
} else say('This browser cannot save the site for later.');
}
