/* own.js: your own songs. Reads the notes out of a file you open yourself (MIDI, MusicXML, or a Saw Smith chart), keeps the song on this device, and plays its music.
   Nothing is sent anywhere, and no songs come with it.
   A song here: {title, artist, music (file name), start (seconds into the music where beat 0 is), bpms [[beat, bpm], ...], bar (quarter beats), key (sharps above 0, flats below, or null), notes [{t, d, m, name}]}. t and d are in quarter beats, m is the piano key number (69 = A 440). */
{
const node = typeof module !== 'undefined', C = node ? require('./core.js') : window.SmithCore, mod = (a, n) => ((a % n) + n) % n, tidy = x => +x.toFixed(4);

/* ---------- beats and seconds ---------- */
/* seconds from beat 0 to beat b */
const secOf = (bpms, b) => { let s = 0; for (let i = 0; i < bpms.length; i++) { const [from, v] = bpms[i], to = bpms[i + 1]?.[0] ?? Infinity; if (i && b <= from) break; s += (Math.min(b, to) - (i ? from : 0)) * 60 / v; if (b <= to) break; } return s; };
const beatOf = (bpms, s) => { let left = s; for (let i = 0; i < bpms.length; i++) { const [a, v] = bpms[i], from = i ? a : 0, to = bpms[i + 1]?.[0] ?? Infinity, len = (to - from) * 60 / v; if (left <= len) return from + left * v / 60; left -= len; } return 0; };
const speedAt = (bpms, b) => { let v = bpms[0][1]; for (const [from, x] of bpms) if (from <= b) v = x; return v; };
const cleanTempo = list => { const out = []; for (const [b, v] of [...list].sort((a, b) => a[0] - b[0])) { if (!(v >= 10 && v <= 500)) continue; const l = out.at(-1), x = [tidy(b), +v.toFixed(3)]; if (l && l[0] === x[0]) l[1] = x[1]; else if (!l || Math.abs(l[1] - x[1]) > .01) out.push(x); } if (!out.length) out.push([0, 120]); out[0][0] = 0; return out; };

/* ---------- one note at a time ---------- */
/* a saw plays one note at a time, so where notes sound together the top one stays */
function topLine(notes) {
  const N = notes.filter(n => n.d > .02).sort((a, b) => a.t - b.t || b.m - a.m), out = [];
  for (const n of N) { const l = out.at(-1); if (l) { if (n.t - l.t < .02) continue; if (n.t < l.t + l.d - .02) { if (n.m < l.m && n.t + n.d <= l.t + l.d + .05) continue; l.d = tidy(n.t - l.t); } } out.push({...n}); }
  return out.filter(n => n.d > .02);
}

/* most programs save a note in a MIDI file a little shorter than it's written, so that two in a row don't stick. This gives it back its written length, or a plain quarter note would show as three tied ones */
const LONG = [1 / 12, .125, 1 / 6, .25, 1 / 3, .375, .5, 2 / 3, .75, 1, 4 / 3, 1.5, 2, 3, 4];
const plain = d => [8, 12].some(k => Math.abs(d * k - Math.round(d * k)) < .03), written = N => N.map((n, i) => { if (plain(n.d)) return n; const g = N[i + 1] ? N[i + 1].t - n.t : Infinity; if (n.d < g && n.d >= g * .8) return {...n, d: tidy(g)}; const l = LONG.find(l => l >= n.d - .003); return l && l <= g + .01 && n.d >= l * .85 ? {...n, d: tidy(l)} : n; });

/* ---------- MIDI ---------- */
function readMidi(buf) {
  const v = new DataView(buf), text = (p, n) => new TextDecoder().decode(new Uint8Array(buf, p, Math.max(0, Math.min(n, buf.byteLength - p)))), size = buf.byteLength;
  if (size < 14 || text(0, 4) !== 'MThd') throw new Error('not midi'); const ppq = v.getUint16(12); if (ppq & 0x8000 || !ppq) throw new Error('film time'); let p = 8 + v.getUint32(4), title = '', bar = 0, key = null; const tracks = [], bpms = []; let nth = 0;
  while (p + 8 <= size) {
    const id = text(p, 4), end = Math.min(size, p + 8 + v.getUint32(p + 4)); p += 8; if (id !== 'MTrk') { p = end; continue; }
    let t = 0, run = 0, name = '', played = false; const open = {}, by = {}, big = () => { let n = 0, b; do { b = v.getUint8(p++); n = n * 128 + (b & 127); } while (b & 128); return n; };
    const off = (c, m) => { const k = c * 128 + m, a = open[k]; if (a == null) return; delete open[k]; if (c !== 9 && t > a) (by[c] ||= []).push({t: tidy(a / ppq), d: tidy((t - a) / ppq), m}); };
    while (p < end) {
      t += big(); let s = v.getUint8(p); if (s & 128) p++; else s = run;
      if (s === 255) { const k = v.getUint8(p++), n = big(); if (k === 3 && !name) name = text(p, n).replace(/[^\p{L}\p{N} .,'()&-]/gu, ' ').trim(); if (k === 81) bpms.push([t / ppq, 6e7 / (v.getUint32(p - 1) & 0xffffff)]); if (k === 88 && !bar) bar = v.getUint8(p) * 4 / 2 ** v.getUint8(p + 1); if (k === 89 && key == null) key = v.getInt8(p); p += n; if (k === 47) break; continue; }
      if (s === 240 || s === 247) { p += big(); continue; } if (!(s & 128)) throw new Error('broken'); run = s; const c = s & 15, h = s >> 4;
      if (h === 9 || h === 8) { const m = v.getUint8(p), on = h === 9 && v.getUint8(p + 1) > 0; played ||= on; p += 2; off(c, m); if (on) open[c * 128 + m] = t; } else p += h === 12 || h === 13 ? 1 : 2;
    }
    const cs = Object.keys(by); if (!nth++ && !played && !/^(tempo|conductor|master|untitled|unnamed|midi|track|new song)\b/i.test(name)) title = name;      // the first track names the song, unless it's an instrument
    for (const c of cs) tracks.push({name: (name || 'Track ' + (tracks.length + 1)) + (cs.length > 1 ? ', part ' + (+c + 1) : ''), notes: by[c]}); p = end;
  }
  return {title, artist: '', bpms: cleanTempo(bpms), bar: bar || 4, key, tracks};
}

/* ---------- MusicXML ---------- */
const LET = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11}, MARK = {'-1': '♭', 0: '', 1: '♯'};
function readXml(text, Parser) {
  const doc = new (Parser || DOMParser)().parseFromString(text, 'text/xml'), root = doc.documentElement; if (!root || root.nodeName !== 'score-partwise') throw new Error(root?.nodeName === 'score-timewise' ? 'timewise' : 'not musicxml');
  const kids = (e, n) => [...e.children].filter(c => c.nodeName === n), kid = (e, n) => e && kids(e, n)[0], say = (e, n) => kid(e, n)?.textContent.trim() || '', num = (e, n, d = 0) => { const x = parseFloat(say(e, n)); return isNaN(x) ? d : x; };
  const names = {}; for (const p of kids(kid(root, 'part-list') || root, 'score-part')) names[p.getAttribute('id')] = say(p, 'part-name'); let bar = 0, key = null, bpms = []; const tracks = [], parts = kids(root, 'part'), first = parts[0]; if (!first) throw new Error('empty');
  /* the order the bars are played in, with repeats and first and second endings */
  const order = []; { const M = kids(first, 'measure').map(m => { const L = kids(m, 'barline'), r = L.map(b => kid(b, 'repeat')?.getAttribute('direction')), e = L.map(b => kid(b, 'ending')).filter(Boolean); return {open: r.includes('forward'), close: r.includes('backward'), times: Math.min(8, +(L.map(b => kid(b, 'repeat')?.getAttribute('times')).find(Boolean)) || 2), start: e.find(x => x.getAttribute('type') === 'start')?.getAttribute('number'), stop: e.some(x => x.getAttribute('type') !== 'start')}; }); let back = 0, pass = 1, inside = null;
    for (let i = 0; i < M.length && order.length < 5000; i++) { const m = M[i]; if (m.open && back !== i) { back = i; pass = 1; } if (m.start) inside = m.start.split(/[ ,]+/).map(Number); const skip = inside && !inside.includes(pass); if (!skip) order.push(i); const close = m.close && !skip && pass < Math.max(m.times, inside ? Math.max(...inside) + 1 : 0); if (m.stop || m.close) { if (m.stop) inside = null; } if (close) { pass++; i = back - 1; inside = null; } else if (m.close && !skip) { back = i + 1; pass = 1; } } }
  let pad = 0;
  for (const part of parts) {
    const M = kids(part, 'measure'); let div = 1, shift = 0; const read = M.map(m => {
      let t = 0, longest = 0, last = 0; const out = [];
      for (const e of m.children) {
        if (e.nodeName === 'attributes') { div = num(e, 'divisions', div); const k = kid(e, 'key'), s = kid(e, 'time'), tr = kid(e, 'transpose'); if (k && key == null) key = num(k, 'fifths'); if (s && !bar) bar = say(s, 'beats').split('+').reduce((a, x) => a + (+x || 0), 0) * 4 / num(s, 'beat-type', 4); if (tr) shift = num(tr, 'chromatic') + 12 * num(tr, 'octave-change'); }
        else if (e.nodeName === 'backup') t -= num(e, 'duration') / div; else if (e.nodeName === 'forward') t += num(e, 'duration') / div;
        else if (e.nodeName === 'direction' || e.nodeName === 'sound') { const s = e.nodeName === 'sound' ? e : kid(e, 'sound'), v = parseFloat(s?.getAttribute('tempo')); if (v) out.push({t: Math.max(0, t), tempo: v}); }
        else if (e.nodeName === 'note') { if (kid(e, 'grace') || kid(e, 'cue')) continue; const d = num(e, 'duration') / div, chord = !!kid(e, 'chord'), at = chord ? last : t, p = kid(e, 'pitch'); if (p) { const alter = Math.round(num(p, 'alter')), l = say(p, 'step'), m = 12 * (num(p, 'octave') + 1) + LET[l] + alter + shift, ties = kids(e, 'tie').map(x => x.getAttribute('type')); out.push({t: at, d, m, name: shift % 12 || !(alter in MARK) ? null : l + MARK[alter], staff: num(e, 'staff', 1), voice: say(e, 'voice') || '1', from: ties.includes('stop'), to: ties.includes('start')}); } if (!chord) { last = t; t += d; } }
        longest = Math.max(longest, t);
      }
      return {out, len: longest};
    });
    bar ||= 4; if (part === first) { const m = read[0]; if (m && m.len && m.len < bar - .01 && (M[0].getAttribute('implicit') === 'yes' || M[0].getAttribute('number') === '0')) pad = bar - m.len; first.lens = read.map(m => m.len); }
    let at = pad; const all = {}, held = {};
    for (const i of order) { const m = read[i]; for (const x of m?.out || []) { if (x.tempo) { if (part === first) bpms.push([at + x.t, x.tempo]); continue; } const id = x.staff, k = id + '/' + x.m, l = held[k]; if (x.from && l && Math.abs(l.t + l.d - at - x.t) < .02) { l.d = tidy(l.d + x.d); if (!x.to) delete held[k]; continue; } const n = {t: tidy(at + x.t), d: tidy(x.d), m: x.m, name: x.name}; (all[id] ||= []).push(n); if (x.to) held[k] = n; } at += first.lens[i] || m?.len || bar; }
    const S = Object.keys(all); for (const s of S) tracks.push({name: (names[part.getAttribute('id')] || 'Part ' + (tracks.length + 1)) + (S.length > 1 ? s === '1' ? ', top staff' : ', staff ' + s : ''), notes: all[s]});
  }
  if (bpms.length) bpms[0][0] = 0; const who = [...doc.getElementsByTagName('creator')].find(c => c.getAttribute('type') === 'composer')?.textContent.trim() || '';
  return {title: say(kid(root, 'work'), 'work-title') || say(root, 'movement-title'), artist: who, bpms: cleanTempo(bpms), bar, key, tracks};
}
/* .mxl is a zip with the MusicXML inside */
async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf), name = (p, n) => new TextDecoder().decode(u.subarray(p, p + n)); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('not zip');
  const out = {}; let p = v.getUint32(e + 16, true); for (let i = v.getUint16(e + 10, true); i > 0; i--) { if (v.getUint32(p, true) !== 0x02014b50) break; const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), n = name(p + 46, nl), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true); out[n] = async () => { const raw = u.slice(from, from + size); if (!how) return raw; if (how !== 8) throw new Error('zip kind'); return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }; p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
  return out;
}
/* bytes to text: older programs save theirs as UTF-16, which shows in the first two bytes */
const textOf = u => new TextDecoder(u[0] === 0xff && u[1] === 0xfe ? 'utf-16le' : u[0] === 0xfe && u[1] === 0xff ? 'utf-16be' : 'utf-8').decode(u);
async function readMxl(buf, Parser) { const Z = await unzip(buf), text = async n => textOf(await Z[n]()); let main = Z['META-INF/container.xml'] && (await text('META-INF/container.xml')).match(/full-path="([^"]+)"/)?.[1]; if (!Z[main]) main = Object.keys(Z).find(n => /\.(musicxml|xml)$/i.test(n) && !/^META-INF/.test(n)); if (!main) throw new Error('empty zip'); return readXml(await text(main), Parser); }

/* ---------- the Saw Smith chart ---------- */
/* made like a step file: tags with a # and a ; at the end. #OFFSET has the same sign as in StepMania: -1.5 means beat 0 comes 1.5 seconds into the music. Notes are: start beat, length in beats, note name with its octave */
const spellOut = n => { const nm = n.name || C.name(n.m), l = LET[nm[0]], a = nm[1] === '♯' ? 1 : nm[1] === '♭' ? -1 : 0; return nm.replace('♯', '#').replace('♭', 'b') + ((n.m - l - a) / 12 - 1); }, safe = s => String(s || '').replace(/[;\r\n]+/g, ' ').trim();
const writeChart = s => [`#TITLE:${safe(s.title)};`, `#ARTIST:${safe(s.artist)};`, `#MUSIC:${safe(s.music)};`, `#OFFSET:${(-(s.start || 0)).toFixed(3)};`, `#BPMS:${s.bpms.map(([b, v]) => tidy(b) + '=' + +v.toFixed(3)).join(',')};`, `#BAR:${s.bar};`, `#KEY:${s.key ?? ''};`, '#NOTES:', ...s.notes.map(n => `${tidy(n.t)} ${tidy(n.d)} ${spellOut(n)}`), ';', ''].join('\n');
function readChart(text) {
  const tag = k => text.match(new RegExp('#' + k + ':([^;]*);', 'i'))?.[1].trim() ?? '', body = tag('NOTES'); if (!body && !/#NOTES:/i.test(text)) throw new Error('not a chart'); if (/dance-single|dance-double|pump-single/i.test(text)) throw new Error('steps');
  const notes = []; for (const line of body.split(/\r?\n/)) { const w = line.replace(/\/\/.*/, '').trim(); if (!w) continue; const x = w.match(/^([\d.]+)\s+([\d.]+)\s+([A-Ga-g])([#♯b♭]?)(-?\d)$/); if (!x) throw new Error('line: ' + w.slice(0, 30)); const l = x[3].toUpperCase(), a = x[4] === '#' || x[4] === '♯' ? 1 : x[4] ? -1 : 0; notes.push({t: +x[1], d: +x[2], m: 12 * (+x[5] + 1) + LET[l] + a, name: l + MARK[a]}); }
  const bpms = cleanTempo(tag('BPMS').split(',').map(x => x.split('=').map(Number)).filter(x => x.length === 2 && x.every(isFinite))), k = tag('KEY'); return {title: tag('TITLE'), artist: tag('ARTIST'), music: tag('MUSIC'), start: -(parseFloat(tag('OFFSET')) || 0), bpms, bar: +tag('BAR') || 4, key: k === '' || isNaN(+k) ? null : +k, tracks: [{name: 'Chart', notes}], chart: true};
}

/* ---------- any file ---------- */
/* gives {music: file} for a sound file, {song} for notes, or {no: 'why not, in plain words'} */
async function open(file, Parser) {
  const n = file.name || '', x = (n.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase(), kind = file.type || '';
  if (kind.startsWith('audio/') && !/midi?$/.test(kind) || ['mp3', 'ogg', 'oga', 'opus', 'm4a', 'aac', 'wav', 'flac'].includes(x)) return {music: file};
  if (['mscz', 'mscx', 'gp', 'gp3', 'gp4', 'gp5', 'gpx', 'sib', 'musx'].includes(x)) return {no: 'This one has to be saved as MusicXML or MIDI first, in the program it came from.'};
  if (['mp4', 'webm', 'mkv', 'mov'].includes(x) || kind.startsWith('video/')) return {no: 'That’s a video. Saw Smith needs a sound file, like .mp3 or .ogg.'};
  try {
    const buf = await file.arrayBuffer(), u = new Uint8Array(buf), head = String.fromCharCode(...u.subarray(0, 4)); let song;
    if (head === 'MThd') song = readMidi(buf); else if (head.startsWith('PK')) song = await readMxl(buf, Parser);
    else { const text = textOf(u); song = /<score-(partwise|timewise)/.test(text) ? readXml(text, Parser) : /#NOTES\s*:/i.test(text) ? readChart(text) : null; }
    if (!song) return {no: 'Saw Smith can’t read this kind of file. It takes MIDI, MusicXML, and its own charts.'};
    song.tracks = song.tracks.map(t => ({name: t.name, notes: head === 'MThd' ? written(topLine(t.notes)) : topLine(t.notes)})).filter(t => t.notes.length > 1); if (!song.tracks.length) return {no: 'There are no notes in this file.'};
    song.title ||= n.replace(/(\.sawsmith)?\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim() || 'My song'; return {song};
  } catch (e) { return {no: e.message === 'steps' ? 'A StepMania file has arrows in it, not notes, so there’s nothing to play on a saw.' : e.message === 'timewise' ? 'This MusicXML is a rare kind that can’t be read here. MIDI should work.' : e.message.startsWith('line: ') ? `One line in this chart doesn’t make sense: “${e.message.slice(6)}”.` : 'This file is broken, or it isn’t what its name says.'}; }
}
/* ---------- a zip full of songs ---------- */
/* read a piece at a time out of the file, so a big one doesn't fill the phone's memory. Gives [{name, path, size, get}] for the files in it, folders and zips inside it too. get() makes a File, or throws: 'locked', 'kind' (packed in a way that can't be opened here) or 'broken' */
const isZip = f => /\.zip$/i.test(f.name || '') || /zip/.test(f.type || '') && !/\.[a-z0-9]{2,8}$/i.test(f.name || ''), ZIPPED = 400e6;
const CRC = Uint32Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n; });
/* names from an old zip program, without the mark that they're in Unicode: the letters of the old DOS table that turn up in names */
const DOS = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑ', nameIn = (u, marked) => { try { return new TextDecoder('utf-8', {fatal: !marked}).decode(u); } catch { return [...u].map(c => c < 128 ? String.fromCharCode(c) : c === 225 ? 'ß' : DOS[c - 128] || '_').join(''); } };
async function openZip(file, deep = 0) {
  const view = async (a, z) => new DataView(await file.slice(a, z).arrayBuffer()), tail = Math.max(0, file.size - 65557), E = await view(tail, file.size); let e = E.byteLength - 22; while (e >= 0 && !(E.getUint32(e, true) === 0x06054b50 && e + 22 + E.getUint16(e + 20, true) <= E.byteLength)) e--; if (e < 0) throw new Error('broken');
  const n = E.getUint16(e + 10, true), long = E.getUint32(e + 12, true), start = E.getUint32(e + 16, true); if (n === 65535 || start === 0xffffffff) throw new Error('kind'); const shift = tail + e - long - start; if (shift < 0 || long > 50e6) throw new Error('broken');      // shift: some zips have something in front of them
  const D = await view(start + shift, start + shift + long), out = []; let at = 0;
  for (let i = 0; i < n; i++) {
    if (at + 46 > D.byteLength || D.getUint32(at, true) !== 0x02014b50) throw new Error('broken'); const flag = D.getUint16(at + 8, true), how = D.getUint16(at + 10, true), crc = D.getUint32(at + 16, true), small = D.getUint32(at + 20, true), size = D.getUint32(at + 24, true), l = D.getUint16(at + 28, true), head = D.getUint32(at + 42, true) + shift, path = nameIn(new Uint8Array(D.buffer, at + 46, l), flag & 2048).replace(/\\/g, '/'); at += 46 + l + D.getUint16(at + 30, true) + D.getUint16(at + 32, true);
    const name = path.split('/').pop(); if (!name || /(^|\/)(__MACOSX\/|\.)/.test(path) || /^(thumbs\.db|desktop\.ini)$/i.test(name)) continue;      // folders, and what a computer leaves in a zip by itself
    const get = async () => {
      if (flag & 1) throw new Error('locked'); if (how !== 0 && how !== 8 || how === 8 && typeof DecompressionStream === 'undefined' || size > ZIPPED || small === 0xffffffff) throw new Error('kind'); const H = await view(head, head + 30); if (H.byteLength < 30 || H.getUint32(0, true) !== 0x04034b50) throw new Error('broken'); const a = head + 30 + H.getUint16(26, true) + H.getUint16(28, true); if (a + small > file.size) throw new Error('broken');
      let s = file.slice(a, a + small).stream(); if (how === 8) s = s.pipeThrough(new DecompressionStream('deflate-raw')); const r = s.getReader(), bits = []; let got = 0, c = -1; try { for (;;) { const {done, value} = await r.read(); if (done) break; got += value.length; if (got > size) break; for (let i = 0; i < value.length; i++) c = CRC[(c ^ value[i]) & 255] ^ c >>> 8; bits.push(value); } } catch { got = -1; }
      if (got !== size || (~c >>> 0) !== crc) { r.cancel().catch(() => {}); throw new Error('broken'); } const kind = {pdf: 'application/pdf', mp3: 'audio/mpeg', ogg: 'audio/ogg', opus: 'audio/ogg', m4a: 'audio/mp4', wav: 'audio/wav', flac: 'audio/flac', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif'}[name.split('.').pop().toLowerCase()] || ''; return new File(bits, name, {type: kind});
    };
    if (/\.zip$/i.test(name) && deep < 2) { let z = null; try { z = await openZip(await get(), deep + 1); } catch {} if (z) { out.push(...z.map(x => ({...x, path: path + '/' + x.path}))); continue; } }
    out.push({name, path, size, get});
  }
  return out;
}
/* which files belong together. isSheet says if a file is a picture or a PDF. Gives {songs: [{files, music, kind: 'sheet' or 'notes' or 'pack'}], no: [file that's no use], alone: [music that has no notes]}
   Pictures with the same name and a number that counts up from 1 are the pages of one song. Music goes with the notes of the same name, or with the only song in its own folder */
const MUSIC = /\.(mp3|ogg|oga|opus|m4a|aac|wav|flac)$/i, NOTES = /\.(mid|midi|kar|musicxml|mxl|xml|txt|sm|ssc|mscz|mscx|gp|gp[345]|gpx|sib|musx)$/i, bare = n => n.replace(/(\.sawsmith)?\.[a-z0-9]+$/i, ''), sameName = n => bare(n).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, ''), folder = p => p.slice(0, p.lastIndexOf('/') + 1);
function together(L, isSheet) {
  const songs = [], no = [], music = [], pages = new Map(); L = [...L].sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true}));
  for (const f of L) {
    if (MUSIC.test(f.name)) music.push(f); else if (/\.sawsongs$/i.test(f.name)) songs.push({files: [f], kind: 'pack'}); else if (NOTES.test(f.name)) songs.push({files: [f], kind: 'notes'}); else if (!isSheet(f)) no.push(f);
    else { const m = /\.pdf$/i.test(f.name) ? null : /^(.*?\p{L}.*?)[\s_-]*(?:\b(?:page|p|seite)[\s_.-]*)?\(?(\d{1,2})\)?$/iu.exec(bare(f.name)), stem = m && m[1].replace(/[\s_-]+$/, ''), k = m && !/^(img|image|photo|pic|picture|screen ?shot|scan|pxl|dsc|download|whatsapp.*)$/i.test(stem) && folder(f.path) + stem.toLowerCase(), was = k && pages.get(k); if (was && +m[2] === was.files.length + 1) { was.files.push(f); continue; } const s = {files: [f], kind: 'sheet'}; songs.push(s); if (k && +m[2] === 1) { pages.set(k, s); s.stem = stem; } }
  }
  const real = songs.filter(s => s.kind !== 'pack'), alone = [], main = s => s.files[0], stems = s => [sameName(main(s).name), s.files.length > 1 ? sameName(s.stem + '.x') : null];
  for (const f of music) { const free = real.filter(s => !s.music), s = free.find(s => stems(s).includes(sameName(f.name)) && folder(main(s).path) === folder(f.path)) || free.find(s => stems(s).includes(sameName(f.name))) || (x => folder(f.path) && x.length === 1 && !x[0].music && music.filter(m => folder(m.path) === folder(f.path)).length === 1 && x[0])(real.filter(s => folder(main(s).path) === folder(f.path))); if (s) s.music = f; else alone.push(f); }
  return {songs, no, alone};
}

/* which part is most likely the tune: by its name, or else the highest one that has a fair number of notes */
const likely = T => { if (T[0].score) return 0; /* read from a sheet: the singer or soloist stands on top */ const most = Math.max(...T.map(t => t.notes.length)), mean = t => t.notes.reduce((s, n) => s + n.m, 0) / t.notes.length, say = t => /melod|vocal|voice|vox|sing|gesang|stimme|lead|tune|solo|flute|violin|whistl/i.test(t.name) - /bass|drum|perc|chord|pad|left|staff [2-9]/i.test(t.name); return T.map((_, i) => i).sort((a, b) => say(T[b]) - say(T[a]) || (T[b].notes.length > most * .2) - (T[a].notes.length > most * .2) || mean(T[b]) - mean(T[a]))[0]; };

/* is it plain which part that is? A sheet's top line, the only part there is, or the only one with a name like Melody. If not, a person has to listen */
const plainTune = T => !!T[0].score || T.length === 1 || T.filter(t => /melod|vocal|voice|vox|sing|gesang|stimme|lead|tune|solo/i.test(t.name) && !/bass|drum|perc|chord|pad|left/i.test(t.name)).length === 1;

/* ---------- from a song to something the game can play ---------- */
const MAJOR = [0, 2, 4, 5, 7, 9, 11], TONIC = ['G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯'];
/* no key in the file: which key do the lengths of the notes look most like? Weights: how at home each note feels in a major and in a minor key (Krumhansl and Kessler, 1982). A minor key counts as the major one with the same sharps and flats. Notes that fit the scale count too, and a tune likes to end at home */
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const guessKey = N => { const w = Array(12).fill(0); for (const n of N) w[mod(n.m, 12)] += n.d; const all = w.reduce((a, b) => a + b), last = mod(N.at(-1).m, 12), like = (P, pc) => { const x = w.map((_, i) => w[(i + pc) % 12]), mx = x.reduce((a, b) => a + b) / 12, mp = P.reduce((a, b) => a + b) / 12; let s = 0, a = 0, b = 0; for (let i = 0; i < 12; i++) { s += (x[i] - mx) * (P[i] - mp); a += (x[i] - mx) ** 2; b += (P[i] - mp) ** 2; } return s / Math.sqrt(a * b || 1); }; let best = 0, top = -9; for (const f of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) { const pc = mod(f * 7, 12), fit = N.reduce((s, n) => s + (MAJOR.includes(mod(n.m - pc, 12)) ? n.d : 0), 0) / all, major = like(MAJ, pc) + (last === pc ? .15 : 0), minor = like(MIN, (pc + 9) % 12) + (last === (pc + 9) % 12 ? .15 : 0), v = Math.max(major, minor) + 1.5 * fit; if (v > top + 1e-9) { top = v; best = f; } } return best; };
/* the number to play: 1 is do, 8 is do again, L in front is under do, ½ is the note just above */
const label = s => { const o = Math.floor(s / 12), k = mod(s, 12), i = MAJOR.findLastIndex(x => x <= k), half = MAJOR[i] !== k ? '½' : ''; return o >= 0 ? (i + 1 + 7 * o) + half : 'L'.repeat(-o) + (i + 1) + half; };
function toTune(song, id) {
  const key = song.key == null || Math.abs(song.key) > 6 ? guessKey(song.notes) : song.key, N = song.notes, bar = song.bar, mid = [...N].sort((a, b) => a.m - b.m)[N.length >> 1].m, pc = mod(key * 7, 12); let home = 12 * Math.round((mid - 5 - pc) / 12) + pc; const tonic = TONIC[key + 6];
  const row = n => [n.t, n.d, n.m, label(n.m - home), C.sing(n.m - home), n.name || C.spell(n.m, {home, tonic})], end = Math.max(...N.map(n => n.t + n.d)), bars = Math.ceil(end / bar - .01), from = Math.floor(N[0].t / bar + .01);
  const cut = (id, name, a, z) => { const P = N.filter(n => n.t >= a * bar - .01 && n.t < z * bar - .01), last = Math.max(...P.map(n => n.t + n.d)); return {id, name, bpm: Math.round(speedAt(song.bpms, P[0].t)), from: a * bar, end: Math.max(Math.min(z * bar, Math.ceil(end / bar) * bar), last) - a * bar, notes: P.map(n => { const r = row(n); r[0] = tidy(r[0] - a * bar); return r; })}; };
  /* pieces to learn one at a time: 8 bars each, or more in a long song */
  const parts = []; let step = song.meme && bars - from <= 16 ? 1e9 : 8; while ((bars - from) / step > 11) step *= 2; if (bars - from > step) for (let a = from; a < bars; a += step) { const z = Math.min(bars, a + step); if (N.filter(n => n.t >= a * bar - .01 && n.t < z * bar - .01).length > 1) parts.push(cut('b' + a, z - a > 1 ? `${a + 1} to ${z}` : `${z}`, a, z)); }
  parts.push(cut('whole', song.meme && !parts.length ? 'The riff' : 'Whole song', from, bars)); return {id, link: null, cat: song.meme ? 'memes' : song.folk ? 'folk' : 'custom', name: song.title, by: song.artist, game: '', bar, home, parts, own: true, song};
}

/* ---------- riffs for the memes ---------- */
/* only names, levels and speeds, no notes: those come from a person's own sheet, read on their own device. In order from easy to hard */
const RIFFS = {'tiger': ["Eye of the Tiger", "Survivor", 1, 109], 'smoke': ["Smoke on the Water", "Deep Purple", 1, 114], 'iron-man': ["Iron Man", "Black Sabbath", 1, 70], 'epic-sax': ["Epic Sax Guy (Run Away)", "SunStroke Project and Olia Tira", 2, 130], 'all-star': ["All Star", "Smash Mouth", 2, 104], 'whats-up': ["What's Up", "4 Non Blondes", 2, 134], 'dragostea': ["Dragostea Din Tei", "O-Zone", 2, 130], '7th-element': ["7th Element", "Vitas", 2, 129.6], 'never-gonna': ["Never Gonna Give You Up", "Rick Astley", 3, 113], 'crab-rave': ["Crab Rave", "Noisestorm", 3, 125], 'cotton-rednex': ["Cotton Eye Joe", "Rednex", 3, 132], 'mii': ["Mii Channel theme", "Nintendo, Kazumi Totaka", 3, 114], 'careless': ["Careless Whisper", "George Michael", 4, 76], 'crazy-frog': ["Crazy Frog (Axel F)", "Crazy Frog", 4, 138], 'megalovania': ["Megalovania", "Toby Fox", 4, 120]};
/* a sheet with many riffs on it: every line is one, or more. One known page plan, by its number of lines: [line, from beat, to beat, which riff, which staff if not the top one, times how much the speed goes]. Careless Whisper is written there with every note twice as long, so its beats go twice as fast. Lines that lost their clef or a staff line in the picture are left out */
const PLANS = {20: [[0, 0, 8, 'crab-rave'], [0, 8, 16, 'never-gonna'], [3, 6.5, 16, 'megalovania'], [4, 0, 99, 'epic-sax'], [5, 0, 99, 'mii'], [6, 0, 99, 'dragostea'], [7, 0, 16, 'careless', 0, 2], [9, 0, 99, 'smoke'], [10, 0, 99, 'tiger'], [11, 0, 99, 'crazy-frog'], [12, 0, 8, 'iron-man', 1], [14, 0, 99, 'cotton-rednex']]};
/* a page has a plan only when it really is that page: the number of notes on each line, how many staffs it has, and how many sharps or flats stand at its start (keys, null = not to be trusted there) tell it from any other song. If those are misread, the notes are wrong too. Up to five lines may be missing, extra or read differently, as in a screenshot. A riff on one of those is left out, so nothing wrong comes in.
   Gives, for each line of the plan, the line that was read, or null. When a line is missing, its neighbour may have about as many notes and slip into its place. So a line only counts when it can't go anywhere else: every other row of lines that's as long puts the same one there */
const LOOKS = {20: {notes: [38, 6, 13, 35, 22, 27, 30, 29, 19, 14, 11, 25, 19, 21, 15, 17, 24, 18, 16, 11], staffs: '11111111111122111111', keys: [-1, null, null, -2, 3, 3, 0, -1, null, -2, 1, -4, 1, 1, 2, 2, 2, 1, 1, 1]}}, FEW = 5;
const asPlanned = (lines, N, {notes, staffs, keys}) => {
  const n = lines.length; if (Math.abs(n - N) > 4) return null; const fits = (i, j) => { const s = lines[j]; return !!s && s.tracks.length === +staffs[i] && (keys[i] == null || s.key === keys[i]) && Math.abs(s.tracks[0].notes.length - notes[i]) <= Math.max(2, notes[i] * .15); }, grid = () => Array.from({length: N + 1}, () => Array(n + 1).fill(0)), on = grid(), upTo = grid();
  /* the longest row from here on, and up to here */
  for (let i = N; i--;) for (let j = n; j--;) on[i][j] = Math.max(on[i + 1][j], on[i][j + 1], fits(i, j) ? 1 + on[i + 1][j + 1] : 0);
  for (let i = 1; i <= N; i++) for (let j = 1; j <= n; j++) upTo[i][j] = Math.max(upTo[i - 1][j], upTo[i][j - 1], fits(i - 1, j - 1) ? 1 + upTo[i - 1][j - 1] : 0);
  const most = on[0][0]; if (most < N - FEW) return null; const unsure = n !== N && most < n /* lines missing, and others misread: then looking like one more line of the plan is enough to stay out */, could = (i, j) => fits(i, j) && (unsure || upTo[i][j] + 1 + on[i + 1][j + 1] === most), all = [...Array(N).keys()], seen = [...Array(n).keys()];
  return all.map(i => { const J = seen.filter(j => could(i, j)); const gone = i - J[0]; /* so many lines too few: none should have moved up by more */ if (J.length !== 1 || gone < Math.min(0, N - n) || gone > Math.max(0, N - n) || all.some(k => k !== i && could(k, J[0]))) return null; return lines[J[0]]; });
};
/* one riff out of notes that were read: the beats a to z of them */
function riff(s, a, z, id, title, k = 0, fast = 1) {
  const t = s.tracks[k], R = RIFFS[id], from = Math.floor(a / s.bar + 1e-6) * s.bar, notes = t ? t.notes.filter(n => n.t >= a - .01 && n.t < z - .01).map(n => ({t: tidy(n.t - from), d: tidy(Math.min(n.d, z - n.t)), m: n.m, name: n.name})) : []; if (notes.length < 2) return null;
  return {song: {title: R ? R[0] : title, artist: R ? R[1] : '', music: '', start: 0, bpms: [[0, R ? R[3] * fast : s.bpms[0][1]]], bar: s.bar, key: s.key, notes, tapped: true, meme: id || true}, pic: t.score && notes.length === t.notes.length ? {score: t.score, strips: t.strips} : null};
}
/* all the riffs of a sheet that has its own plan, or null. lines = a song for each line of the sheet, or null where nothing could be read */
const riffs = lines => { for (const [N, look] of Object.entries(LOOKS)) { const P = asPlanned(lines, +N, look); if (!P) continue; const no = [], L = PLANS[N].map(([i, a, z, id, k, fast]) => { const r = P[i] && riff(P[i], a, z, id, '', k, fast); if (!r) no.push(RIFFS[id][0]); return r; }).filter(Boolean); L.no = no; if (L.length) return L; } return null; };
/* which known riff a song is, by its name: "All Star.pdf" -> all-star. Only when that is the whole name, with or without who made it: "All Star Game" is another song */
const plainly = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, ''), riffOf = name => { const n = plainly(bare(String(name || ''))), m = plainly(name); return Object.keys(RIFFS).find(id => { const by = plainly(RIFFS[id][1]); return [RIFFS[id][0], RIFFS[id][0].replace(/ *\(.*/, '')].some(t => { t = plainly(t); return [n, m].some(x => x === t || x === t + by || x === by + t); }); }) || null; };
/* how hard a meme is: how fast the hand moves (teeth), how many different notes, how wide, and the biggest jump. Set by the 12 riffs of the known sheet: it gives their order, but for one or two next to each other */
const hardly = t => { if (t.hardly) return t.hardly; const p = t.parts.at(-1), N = C.pick(t, p), S = N.map(n => n.s), jump = Math.max(0, ...S.map((x, i) => i ? Math.abs(x - S[i - 1]) : 0)); return t.hardly = C.teeth(N, p.bpm) + new Set(S).size / 2 + (Math.max(...S) - Math.min(...S)) / 4 + jump / 5; };
const memeLevel = t => RIFFS[t.song.meme]?.[2] || (h => h < 10 ? 1 : h < 13.9 ? 2 : h < 18.5 ? 3 : 4)(hardly(t));
/* easiest first. The known ones keep their order, any other goes in front of the first one of its level that's harder */
const sorted = T => { const ids = Object.keys(RIFFS), L = T.filter(t => RIFFS[t.song.meme]).sort((a, b) => ids.indexOf(a.song.meme) - ids.indexOf(b.song.meme)); for (const t of T.filter(t => !RIFFS[t.song.meme]).sort((a, b) => hardly(a) - hardly(b))) { const v = memeLevel(t), i = L.findIndex(o => memeLevel(o) > v || memeLevel(o) === v && hardly(o) > hardly(t)); L.splice(i < 0 ? L.length : i, 0, t); } return L; };

/* ---------- your green notes ---------- */
/* the notes a person tapped in by ear on the song page (songs.js there) stand in this browser under sawsongs.v1: {notes: {'engel/intro': [{t, d, m}]}, home: {engel: 62}}. Each song that has some becomes a tune here, with the song's own name, speed and parts from ../songs-data.js (SONGS). Only read here. The one time the game adds to them is when a file from another device brings some (addTapped) */
const slug = t => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');      // the same as slug and doOf in the song page's snip.js
const doOf = key => { const [, l, sign, how] = /^([A-G])([#b]?)\s*(m|minor|dorian)?/.exec(key || 'D') || [0, 'D', '', ''], own = 66 + mod(LET[l] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0) + 6, 12), up = own + 3; return how === 'dorian' ? own - 2 : how ? up > 74 ? up - 12 : up : own; };
function green(kept, songs) {
  const out = []; if (!kept?.notes || !Array.isArray(songs)) return out;
  for (const s of songs) {
    if (s.free) continue; const id = s.id || slug(s.name), bar = s.bar || 4, base = doOf(s.key), parts = [], k = +kept.home?.[id], first = k >= 48 && k <= 90 ? Math.round(k) : base;
    for (const p of s.parts) {
      const pid = p.id || slug(p.name), raw = kept.notes[id + '/' + pid]; if (!Array.isArray(raw)) continue;
      const N = topLine(raw.filter(n => n && n.t >= 0 && n.t < 4000 && n.d > 0 && n.d < 400 && n.m >= 24 && n.m <= 108).map(n => ({t: tidy(+n.t), d: tidy(+n.d), m: Math.round(n.m)}))); if (!N.length) continue;
      const home = first + (p.key ? doOf(p.key) - base : 0), pc = mod(home, 12), tonic = TONIC[[0, 7, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5][pc] + 6], from = Math.floor(N[0].t / bar) * bar, end = Math.ceil((Math.max(...N.map(n => n.t + n.d)) - from) / bar - .01) * bar;      // empty bars before the first note are left out
      parts.push({id: pid, name: p.name, bpm: Math.round(p.bpm || s.bpm), home, end, notes: N.map(n => [tidy(n.t - from), n.d, n.m, label(n.m - home), C.sing(n.m - home), C.spell(n.m, {home, tonic})])});
    }
    if (parts.length) out.push({id: 'green-' + id, link: id, cat: 'custom', name: s.name, by: (s.by ? s.by + ', ' : '') + 'your notes', game: '', bar, home: parts[0].home, parts: parts.map(({home, ...p}) => home === parts[0].home ? p : {...p, home}), green: true});
  }
  return out;
}

/* ---------- lining the notes up with the music ---------- */
/* taps = times in the music, in seconds. The first is on the tune's first note, the rest go with the beat. Gives {start, bpms, bpm}, or null when the taps are too few or too uneven. A tap more or less doesn't matter */
function lineUp(taps, song) {
  const T = [...taps].sort((a, b) => a - b); if (T.length < 6) return null; const first = song.notes[0].t, off = Math.abs(first - Math.round(first)) > .05, gaps = T.slice(off ? 2 : 1).map((x, i) => x - T[i + (off ? 1 : 0)]).sort((a, b) => a - b), gap = gaps[gaps.length >> 1]; if (!(gap > .15) || gaps.filter(x => Math.abs(x / gap - Math.max(1, Math.round(x / gap))) > .25).length > gaps.length / 4) return null;
  const was = speedAt(song.bpms, first), per = [.5, 1, 2].reduce((a, k) => Math.abs(Math.log(60 * k / gap / was)) < Math.abs(Math.log(60 * a / gap / was)) ? k : a, 1), base = off ? T[1] : T[0], at = off ? Math.ceil(first) : first;      // per = beats in one tap: some people tap every second beat
  let k = 0, prev = base; const P = [], real = b => secOf(song.bpms, b); if (off) P.push([real(first), T[0]]); for (const x of off ? T.slice(1) : T) { k += Math.round((x - prev) / gap); if (x === base || x > prev) P.push([real(at + k * per), x]); prev = x; }
  /* a straight line through the taps: how the sheet's own clock runs against the music's */
  const n = P.length, mx = P.reduce((s, p) => s + p[0], 0) / n, my = P.reduce((s, p) => s + p[1], 0) / n, a = P.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / P.reduce((s, p) => s + (p[0] - mx) ** 2, 0), b = my - a * mx, miss = Math.sqrt(P.reduce((s, p) => s + (p[1] - a * p[0] - b) ** 2, 0) / n); if (!(a > .2 && a < 5) || miss > .12) return null;
  const bpms = song.bpms.map(([t, v]) => [t, +(v / a).toFixed(3)]); return {start: +b.toFixed(3), bpms, bpm: Math.round(speedAt(bpms, first))};
}

/* ---------- kept on this device ---------- */
/* the browser's own store (IndexedDB). Where it isn't allowed, as in a private window, songs last until the page is closed */
class Shelf {
  constructor() { this.mem = new Map(); this.kept = true; }
  db() { return this.p ||= new Promise((ok, no) => { const r = indexedDB.open('sawsmith', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', {keyPath: 'id'}); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); }); }
  async go(mode, f) { const db = await this.db(); return new Promise((ok, no) => { const t = db.transaction('songs', mode), r = f(t.objectStore('songs')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); }
  async all() { try { return await this.go('readonly', s => s.getAll()); } catch { this.kept = false; return [...this.mem.values()]; } }
  async put(x) { this.mem.set(x.id, x); try { await this.go('readwrite', s => s.put(x)); navigator.storage?.persist?.().catch?.(() => {}); return true; } catch { this.kept = false; return false; } }
  async drop(id) { this.mem.delete(id); try { await this.go('readwrite', s => s.delete(id)); } catch {} }
}

/* ---------- all your songs in one file ---------- */
/* own songs live in one browser. To take them to another device they go into one file: a line with a name, a line with everything but the music, then the music files as they are. The other device opens that file under Add a song */
const MAGIC = 'SAWSONGS1', b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, un64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
/* green = the notes tapped in by ear on the song page, as that page keeps them: {notes: {'engel/intro': [{t, d, m}]}, home: {engel: 62}} */
const GREEN = /^[a-z0-9-]{1,60}\/[a-z0-9-]{1,60}$/, tapped = g => { const N = {}, H = {}, num = Number.isFinite; for (const [k, L] of Object.entries(g?.notes || {})) if (GREEN.test(k) && Array.isArray(L) && L.length && L.length < 5000 && L.every(n => n && num(n.t) && num(n.d) && num(n.m) && n.t >= 0 && n.t < 4000 && n.d > 0 && n.d < 400 && n.m >= 24 && n.m <= 108)) N[k] = L.map(({t, d, m}) => ({t, d, m})); for (const [k, h] of Object.entries(g?.home || {})) if (/^[a-z0-9-]{1,60}$/.test(k) && num(h) && Object.keys(N).some(n => n.startsWith(k + '/'))) H[k] = h; return Object.keys(N).length ? {notes: N, home: H} : null; };
/* the ones from another device beside the ones here. What's tapped in here always stays: only parts with nothing in them are filled. Gives how many songs got something */
const addTapped = (here, g) => { const out = {...here, notes: {...here?.notes}, home: {...here?.home}}, got = new Set(); for (const [k, L] of Object.entries(g?.notes || {})) if (!out.notes[k]?.length) { out.notes[k] = L; got.add(k.split('/')[0]); } for (const id of got) if (out.home[id] == null && g.home?.[id] != null) out.home[id] = g.home[id]; return {kept: out, n: got.size}; };
function pack(rows, green = null) { const music = rows.map(r => r.music).filter(Boolean), head = rows.map(r => ({...r, music: r.music ? {size: r.music.size, type: r.music.type || '', name: r.music.name || 'music'} : null})); if (tapped(green)) head.push({green: tapped(green)}); return new Blob([MAGIC + '\n' + JSON.stringify(head, (k, v) => ArrayBuffer.isView(v) ? {b64: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)), of: v.constructor.name} : v) + '\n', ...music], {type: 'application/octet-stream'}); }
/* gives the songs, or null when it's some other file. Only what a song is made of is taken over, and a broken one is left out */
async function unpack(file) {
  if (await file.slice(0, MAGIC.length + 1).text() !== MAGIC + '\n') return null; let at = MAGIC.length + 1, line = [], done = false; const start = at; while (!done && at < file.size) { const u = new Uint8Array(await file.slice(at, at + 65536).arrayBuffer()), i = u.indexOf(10); line.push(i < 0 ? u : u.subarray(0, i)); at += i < 0 ? u.length : i; done = i >= 0; } if (!done) return [];
  let rows; try { rows = JSON.parse(await file.slice(start, at).text(), (k, v) => v && typeof v === 'object' && typeof v.b64 === 'string' ? (v.of === 'Uint8ClampedArray' ? new Uint8ClampedArray(un64(v.b64)) : un64(v.b64)) : v); } catch { return []; } at++; const out = [], num = Number.isFinite; out.green = null;
  for (const r of Array.isArray(rows) ? rows : []) { if (r?.green) { out.green = tapped(r.green); continue; } const m = r?.music, size = m && num(m.size) ? m.size : 0; let music = null, cut = false; if (size) { if (!(at + size <= file.size)) out.cut = cut = true /* the file ends too soon: this song counts as old, so the whole file can still bring its music */; else { const bit = file.slice(at, at + size, String(m.type)); try { music = new File([bit], String(m.name), {type: String(m.type)}); } catch { music = bit; } } at += size; }
    const g = r?.song; if (!/^own-[\w-]{1,40}$/.test(r?.id) || !g || !Array.isArray(g.notes) || !g.notes.length || !g.notes.every(n => num(n.t) && num(n.d) && num(n.m) && (n.name == null || /^[A-G][♯♭]?$/.test(n.name))) || !Array.isArray(g.bpms) || !g.bpms.every(b => num(b[0]) && num(b[1]) && b[1] > 0) || !num(g.bar)) continue; out.push({id: r.id, song: {...g, title: String(g.title || 'My song').slice(0, 60), artist: String(g.artist || '')}, music, sheet: r.sheet || null, added: num(r.added) ? r.added : 0, saved: cut ? 1 : num(r.saved) ? r.saved : 0}); } return out;
}

/* ---------- the music ---------- */
/* plays the person's own sound file and says where it is. The browser only reports the time in steps, so in between it's worked out from the clock */
class Tape {
  constructor(blob) { this.a = new Audio(); this.a.preload = 'auto'; this.url = URL.createObjectURL(blob); this.a.src = this.url; this.a.preservesPitch = this.a.mozPreservesPitch = this.a.webkitPreservesPitch = true; this.pos = 0; this.on = false; }
  /* made inside a tap, so that the phone lets it play later */
  ready() { const a = this.a; return new Promise((ok, no) => { if (a.readyState >= 2) return ok(); const t = setTimeout(() => no(new Error('slow')), 8000); a.oncanplay = () => { clearTimeout(t); ok(); }; a.onerror = () => { clearTimeout(t); no(new Error('kind')); }; a.load(); }); }
  async play(at, rate = 1, vol = 1) { const a = this.a; a.playbackRate = rate; a.volume = vol; a.currentTime = Math.max(0, at); this.pos = Math.max(0, at); this.rate = rate; this.last = this.seen = null; this.from = this.pos; this.moved = false; this.on = true; try { await a.play(); } catch (e) { this.on = false; throw e; } }
  get over() { return this.a.ended; }
  time(now) {
    const a = this.a, dt = this.last == null ? 0 : Math.min(.25, now - this.last); this.last = now; if (!this.on || a.paused || a.ended) return this.pos;
    if (!this.moved) { if (a.currentTime > this.from + .005) { this.moved = true; this.pos = this.seen = a.currentTime; } return this.pos; }      // the sound can take a moment to come out
    const guess = this.pos + dt * this.rate; if (a.currentTime === this.seen) return this.pos = guess; this.seen = a.currentTime; const off = a.currentTime - guess; return this.pos = Math.abs(off) > .15 ? a.currentTime : guess + off * .12;
  }
  stop() { this.on = false; this.a.pause(); }
  /* back to the start, for the next round */
  rewind() { this.stop(); try { this.a.currentTime = 0; } catch {} }
  free() { this.stop(); this.a.removeAttribute('src'); URL.revokeObjectURL(this.url); }
}

const Own = {RIFFS, riff, riffs, riffOf, memeLevel, sorted, pack, unpack, addTapped, green, secOf, beatOf, speedAt, topLine, written, readMidi, readXml, readMxl, readChart, writeChart, open, isZip, openZip, together, sameName, likely, plainTune, guessKey, label, toTune, lineUp, Shelf, Tape};
if (node) module.exports = Own; else window.SmithOwn = Own;
}
