/* sheet.js: songs from a picture or a PDF of sheet music. Opens the file, has read.js read it (beside the page, in read-worker.js), and is the screen where a person hears what was read and mends a note.
   Everything stays on the device. The reader and the PDF opener (pdf.js by Mozilla, Apache 2.0, in pdf/) are only fetched when a sheet is opened. */
{
const node = typeof module !== 'undefined', C = node ? require('./core.js') : window.SmithCore, LET = 'CDEFGAB', PC = [0, 2, 4, 5, 7, 9, 11];
const isSheet = f => /\.(pdf|jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(f.name || '') || /^image\/|pdf$/.test(f.type || '');

/* ---------- opening ---------- */
const MOST = 12, script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('offline')); document.head.append(s); });
const grayOf = (cv, w, h) => { const d = cv.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, w, h).data, g = new Uint8Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000; return {gray: g, w, h}; };
const onPaper = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', {willReadFrequently: true}); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return Promise.resolve(draw(x, cv)).then(() => grayOf(cv, w, h)); };
/* every page of a file, one at a time, as gray pixels */
async function* pagesOf(file) {
  const u = new Uint8Array(await file.slice(0, 5).arrayBuffer()), pdf = String.fromCharCode(...u).startsWith('%PDF');
  if (!pdf) { let im; try { im = await createImageBitmap(file, {imageOrientation: 'from-image'}); } catch { throw new Error('picture'); } const k = Math.min(1, 2400 / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k); yield {n: 1, of: 1, ...await onPaper(w, h, x => x.drawImage(im, 0, 0, w, h))}; im.close?.(); return; }
  let P; try { P = await import(new URL('pdf/pdf.min.mjs', document.baseURI).href); } catch { throw new Error('offline'); } P.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.mjs', document.baseURI).href;
  let doc; try { doc = await P.getDocument({data: new Uint8Array(await file.arrayBuffer()), wasmUrl: new URL('pdf/', document.baseURI).href}).promise; } catch (e) { throw new Error(e?.name === 'PasswordException' ? 'locked' : 'broken'); }
  try { const of = Math.min(MOST, doc.numPages); for (let n = 1; n <= of; n++) { const p = await doc.getPage(n), a = p.getViewport({scale: 1}), v = p.getViewport({scale: 1700 / Math.min(a.width, a.height * 1.3)}); yield {n, of, more: doc.numPages > MOST, ...await onPaper(Math.round(v.width), Math.round(v.height), (x, cv) => p.render({canvasContext: x, canvas: cv, viewport: v}).promise)}; p.cleanup(); } } finally { doc.loadingTask?.destroy?.(); }
}
/* how many pages a PDF has, or null */
const pagesIn = async file => { let d = null; try { const P = await import(new URL('pdf/pdf.min.mjs', document.baseURI).href); P.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.mjs', document.baseURI).href; d = await P.getDocument({data: new Uint8Array(await file.arrayBuffer())}).promise; return d.numPages; } catch { return null; } finally { d?.loadingTask?.destroy?.(); } };
/* the reader: beside the page where the browser can. If that can't start, for whatever reason, it runs in the page. Nothing heard for three minutes counts as stuck */
let worker = null, own = null;
const readOne = (page, tell) => new Promise((ok, no) => {
  const here = async () => { try { if (!self.SmithNet) await script('read-net.js'); own ||= new SmithRead.Net(SmithNet); ok(SmithRead.sheet(own, page.gray, page.w, page.h, tell)); } catch (e) { no(e); } };
  if (!window.Worker) return here(); try { worker ||= new Worker('read-worker.js'); } catch { return here(); }
  const mine = worker, halt = () => { mine.terminate(); if (worker === mine) worker = null; }; let watch = 0; const over = () => { clearTimeout(watch); mine.onmessage = mine.onerror = null; }, wait = () => { clearTimeout(watch); watch = setTimeout(() => { over(); halt(); no(new Error('stuck')); }, 180000); }; wait();
  mine.onmessage = ({data}) => { if (data.done) { over(); ok(data.done); } else if (data.no) { over(); no(new Error(data.no)); } else { wait(); tell(data.at); } }; mine.onerror = e => { e.preventDefault?.(); over(); halt(); here(); }; mine.postMessage({gray: page.gray, w: page.w, h: page.h});
});
const stop = () => { worker?.terminate(); worker = null; };
/* files of one song, in order -> {song} like own.js makes, or {no}. tell(what is happening, 0 to 1) */
async function open(files, tell, had = []) {
  const G = [...had], no = []; let cut = false, again = false;
  /* what went wrong, in plain words. Only a part that couldn't be fetched is about the internet. The last one is a mistake of ours: its small print helps to find it */
  const why = e => { const m = e?.message; again ||= m !== 'picture' && m !== 'locked' && m !== 'broken'; return {picture: 'This browser can’t open that picture. A .jpg or .png works.', locked: 'This PDF is locked with a password.', broken: 'This PDF is broken, or it isn’t one.', stuck: 'The reader got stuck on this page.', offline: self.navigator?.onLine === false ? 'You’re offline, and the sheet reader isn’t on your phone yet. It needs the internet once.' : 'A part of the sheet reader didn’t load.'}[m] || `Something broke while I was reading it. It’s a mistake in this app, not your internet. (${String(m || e).slice(0, 80)})`; };
  for (const f of files) try { for await (const p of pagesOf(f)) { cut ||= p.more; const say = at => tell(p.of > 1 ? `Reading page ${p.n} of ${p.of}` : 'Reading the sheet', (p.n - 1 + at) / p.of); say(0); G.push(...await readOne(p, say)); } }
  catch (e) { no.push((files.length > 1 ? `${f.name}: ` : '') + why(e)); }
  if (!G.length) return {again, no: no.join(' ') || 'I can’t find any music lines on it. A straight, sharp picture of a printed page works best.'};
  let song; try { song = songOf(G); } catch (e) { return {again: true, no: why(e)}; } if (!song) return {no: 'I found the music lines, but no notes on them. A sharper picture might help.'}; song.title = nameOf(files[0]?.name); return {song, again: again && no.length > 0, note: [...no, cut ? `Only the first ${MOST} pages were read.` : ''].filter(Boolean).join(' ')};
}
const nameOf = n => { const t = (n || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim(); return !t || /^(img|image|photo|pic|picture|screen ?shot|scan|pxl|dsc|download|document|doc)?[\s\d.()]*$/i.test(t) || /^(screenshot|pxl|img|whatsapp)\b/i.test(t) ? '' : t; };
/* the staffs of every line of music, put into parts: the first staff of each line, the second, ... */
function songOf(G) {
  const R = (node ? require('./read.js') : self.SmithRead); G = R.agree(G.map(g => g.map(q => ({...q, M: R.opening(q.M)})))); const most = Math.max(...G.map(g => g.length)), tracks = [];
  /* a line of music with fewer staffs than the others, like a piano's bars before the singer starts: the clefs say which ones are there, and if they can't, it's the lowest */
  const clef = q => q.M.find(m => m.k === R.K.clef)?.v ?? -1, full = G.filter(g => g.length === most), usual = Array.from({length: most}, (_, i) => { const n = {}; for (const g of full) n[clef(g[i])] = (n[clef(g[i])] || 0) + 1; return +Object.keys(n).sort((a, b) => n[b] - n[a])[0]; });
  const from = G.map(g => { let best = 0, top = -1; for (let o = 0; o <= most - g.length; o++) { const v = g.filter((q, i) => clef(q) === usual[i + o]).length; if (v >= top) { top = v; best = o; } } return best; });
  for (let i = 0; i < most; i++) { const L = G.map((g, n) => g[i - from[n]]).filter(Boolean); if (i && L.length < G.length / 3) continue; const score = R.build(R.clefs(L.map(q => ({...q}))).map(q => q.M)); /* bars of silence before the first note are left out */ while (score.bars.length && !score.bars[0].items.some(m => !m.r)) score.bars.shift(); if (!score.bars.length) continue; if (L.some(q => q.tiny)) score.tiny = true; const {notes} = R.lay(score); if (notes.length < 2) continue; tracks.push({name: most === 1 ? 'The sheet' : most === 2 ? ['Top line', 'Bottom line'][i] : `Line ${i + 1} from the top`, notes, score, strips: L.map(({img, w}) => ({img, w}))}); }
  if (!tracks.length) return null; const s = tracks[0].score; return {title: '', artist: '', bpms: [[0, 90]], bar: s.bar, key: s.key, tracks, groups: G, sheet: true};
}

/* ---------- mending ---------- */
const U = 96, LENS = [12, 24, 36, 48, 72, 96, 144, 192, 288, 384], SAY = {12: 'an eighth of a beat', 16: 'a sixth of a beat', 24: 'a quarter of a beat', 32: 'a third of a beat', 36: 'three eighths of a beat', 48: 'half a beat', 64: 'two thirds of a beat', 72: 'three quarters of a beat', 96: '1 beat', 144: '1 and a half beats', 192: '2 beats', 288: '3 beats', 384: '4 beats'};
const TONIC = ['G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯'], DOUBT = .62;
class Mend {
  constructor(score, strips) { this.score = score; this.strips = strips; this.undos = []; this.sel = null; const k = Math.max(-6, Math.min(6, score.key)); this.home = {home: ((k * 7) % 12 + 12) % 12 + 60, tonic: TONIC[k + 6]}; this.from = []; let x = 0; for (const s of strips) { this.from.push(x); x += s.w + 14; } this.width = x; this.lay(); }
  lay() { const R = (node ? require('./read.js') : self.SmithRead); Object.assign(this, R.lay(this.score)); this.flat = []; this.score.bars.forEach((b, i) => b.items.forEach((m, j) => this.flat.push({m, i, j, x: this.from[m.at[0]] + m.at[1]}))); this.flat.forEach((f, n) => f.m.n = n); }
  get cur() { return this.sel == null ? null : this.flat[this.sel]?.m; }
  /* where a note's head sits, in rows of the strip. low = the number of the bottom line's note, kept from the reading */
  row(m) { if (m.r) return 64; const l = m.name ? LET.indexOf(m.name[0]) : PC.indexOf(((m.m % 12) + 12) % 12), a = m.name?.[1] === '♯' ? 1 : m.name?.[1] === '♭' ? -1 : 0, d = l < 0 ? 0 : 7 * ((m.m - a - PC[l]) / 12 - 1) + l; return l < 0 ? 80 - m.at[2] * 4 : 80 - (d - m.at[3]) * 4; }
  unsure(f) { if (f.m.ok) return false; if (f.m.sure < DOUBT || this.odd.includes(f.i)) return true; /* the same note again, shorter than the one before it: the arc that ties the two is easily missed */ const B = this.score.bars, p = f.j ? B[f.i].items[f.j - 1] : B[f.i - 1]?.items.at(-1); return !f.m.r && !f.m.tie && !!p && !p.r && !p.ok && p.m === f.m.m && p.l > f.m.l; }
  /* a hand-drawn, faded or crowded page: the reader wasn't sure of nearly a quarter of its notes. (Tried on six real pages in 21 sizes each: it shows for The Swan with its piano whenever more than a fifth comes out wrong, and 3 times in 105 for a page that was read well) Mended notes don't count, so it goes away as they are fixed */
  get hard() { const N = this.flat.filter(f => !f.m.r); return N.filter(f => !f.m.ok && f.m.sure < DOUBT).length > N.length * .235; }
  doubts() { return this.flat.filter(f => this.unsure(f)).map(f => f.m.n); }
  keep() { this.undos.push(JSON.stringify(this.score)); if (this.undos.length > 60) this.undos.shift(); }
  undo() { const s = this.undos.pop(); if (!s) return; this.score = JSON.parse(s); this.lay(); if (this.sel != null) this.sel = Math.min(this.sel, this.flat.length - 1); }
  move(d) { const m = this.cur; if (!m || m.r) return; this.keep(); const was = m.m; for (const o of this.group(m)) { o.m = was + d; o.name = C.spell(o.m, this.home); o.ok = 1; } this.lay(); }
  /* a held note over a bar line is two marks: they move together */
  group(m) { const n = this.notes.find(n => n.of.some(([i, j]) => this.score.bars[i].items[j] === m)); return n ? n.of.map(([i, j]) => this.score.bars[i].items[j]) : [m]; }
  length(d) { const m = this.cur; if (!m) return; const L = d > 0 ? LENS.find(l => l > m.l) : LENS.findLast(l => l < m.l); if (!L) return; this.keep(); m.l = L; m.ok = 1; this.lay(); }
  drop() { const f = this.flat[this.sel]; if (!f || this.flat.length < 3) return; this.keep(); const next = this.flat[this.sel + 1]; if (next?.m.tie) delete next.m.tie; this.score.bars[f.i].items.splice(f.j, 1); this.lay(); this.sel = Math.min(this.sel, this.flat.length - 1); }
  add() { const f = this.flat[this.sel]; if (!f) return; this.keep(); const g = this.flat[this.sel + 1], x = g && g.m.at[0] === f.m.at[0] ? (f.m.at[1] + g.m.at[1]) / 2 : f.m.at[1] + 14, base = f.m.r ? this.flat.findLast((q, n) => n < this.sel && !q.m.r)?.m || this.flat.find(q => !q.m.r).m : f.m; this.score.bars[f.i].items.splice(f.j + 1, 0, {l: f.m.l, m: base.m, name: base.name, sure: 1, ok: 1, at: [f.m.at[0], x, base.at[2], base.at[3]]}); this.lay(); this.sel++; }
  say() { const m = this.cur; if (!m) return ''; const l = SAY[m.l] || `${+(m.l / U).toFixed(2)} beats`; return m.r ? `A silence, ${l}` : `${C.both ? C.both(m.m) : m.name}, ${l}`; }
}
/* the strips as one long ribbon of paper, with a dot on every head that was read: blue, orange where the reader wasn't sure, green while it sounds */
const INKED = {paper: [239, 230, 207], ink: [21, 24, 26], note: '#1f78b8', doubt: '#e2571a', on: '#2f8f2a', sel: '#b32a17'};
const pictures = new WeakMap(), pictureOf = s => { let cv = pictures.get(s); if (!cv) { cv = document.createElement('canvas'); cv.width = s.w; cv.height = 128; const x = cv.getContext('2d'), I = x.createImageData(s.w, 128); for (let i = 0; i < s.img.length; i++) { const v = s.img[i] / 255; for (let c = 0; c < 3; c++) I.data[i * 4 + c] = INKED.ink[c] + (INKED.paper[c] - INKED.ink[c]) * v; I.data[i * 4 + 3] = 255; } x.putImageData(I, 0, 0); pictures.set(s, cv); } return cv; };
/* pos = where the left edge looks, in strip pixels. k = how many screen pixels to one of those */
function draw(ctx, W, H, M, {pos, k, playing}) {
  const foot = H - 128 * k; ctx.fillStyle = '#d9cfb4'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgb(239,230,207)'; ctx.fillRect(0, 128 * k, W, foot); ctx.imageSmoothingQuality = 'high';
  M.strips.forEach((s, i) => { const x = (M.from[i] - pos) * k; if (x > W || x + s.w * k < 0) return; ctx.drawImage(pictureOf(s), x, 0, s.w * k, 128 * k); });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const lit = new Set(playing == null ? [] : M.notes[playing]?.of.map(([i, j]) => M.score.bars[i].items[j].n));
  M.flat.forEach((f, n) => { const x = (f.x - pos) * k; if (x < -30 || x > W + 30) return; const y = M.row(f.m) * k, on = lit.has(n), sel = n === M.sel, c = on ? INKED.on : M.unsure(f) ? INKED.doubt : INKED.note, r = (on || sel ? 6.4 : 4.6) * k; if (f.m.r) { ctx.fillStyle = c; ctx.globalAlpha = sel ? .95 : .55; ctx.fillRect(x - 3 * k, 118 * k, 6 * k, 3 * k); ctx.globalAlpha = 1; } else { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c; ctx.globalAlpha = on ? 1 : .82; ctx.fill(); ctx.globalAlpha = 1; if (!f.m.tie) { ctx.fillStyle = on ? INKED.on : c; ctx.font = `700 ${on || sel ? 20 : 17}px Barlow,sans-serif`; ctx.fillText(f.m.name || C.name(f.m.m), x, 128 * k + foot / 2); } } if (sel) { ctx.beginPath(); ctx.arc(x, f.m.r ? 119 * k : y, 10 * k, 0, 7); ctx.strokeStyle = INKED.sel; ctx.lineWidth = 3.5; ctx.stroke(); } });
}
const Sheet = {draw, isSheet, MOST, pagesIn, open, stop, songOf, nameOf, Mend, grayOf}; if (node) module.exports = Sheet; else window.SmithSheet = Sheet;
}
