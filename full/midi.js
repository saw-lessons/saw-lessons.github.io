/* midi.js: reads a MIDI file (.mid) that the person opens from their own device. A MIDI file is a song's notes saved as a file.
   readMidi(arrayBuffer) gives {bpm, first, tracks: [{name, notes: [{t, d, m}]}]}, one per track or channel: t and d in beats, m = MIDI number,
   bpm = its first speed, first = the beat of its first note. Beats, not seconds, so speed changes inside the file don't matter.
   Drums are left out. topLine() keeps only the top one where notes sound together, because a saw plays one note at a time. Nothing is sent anywhere. */
function readMidi(buf) {
  const v = new DataView(buf), text = (p, n) => new TextDecoder().decode(new Uint8Array(buf, p, n));
  if (buf.byteLength < 14 || text(0, 4) !== 'MThd') throw new Error('not midi');
  const ppq = v.getUint16(12); if (ppq & 0x8000) throw new Error('film time'); let p = 8 + v.getUint32(4);
  const tracks = []; let bpm = 0;
  while (p + 8 <= buf.byteLength) {
    const id = text(p, 4), end = Math.min(buf.byteLength, p + 8 + v.getUint32(p + 4)); p += 8; if (id !== 'MTrk') { p = end; continue; }
    let t = 0, run = 0, name = ''; const open = {}, by = {};
    const big = () => { let n = 0, b; do { b = v.getUint8(p++); n = n * 128 + (b & 127); } while (b & 128); return n; };
    const off = (c, m) => { const k = c * 128 + m, a = open[k]; if (a == null) return; delete open[k]; if (c !== 9 && t > a) (by[c] ||= []).push({t: a / ppq, d: (t - a) / ppq, m}); };
    while (p < end) {
      t += big(); let s = v.getUint8(p); if (s & 128) p++; else s = run;
      if (s === 255) { const k = v.getUint8(p++), n = big(); if (k === 3 && !name) name = text(p, n).trim(); if (k === 81 && !bpm) bpm = 6e7 / (v.getUint32(p - 1) & 0xffffff); p += n; if (k === 47) break; continue; }
      if (s === 240 || s === 247) { p += big(); continue; }
      run = s; const c = s & 15, h = s >> 4;
      if (h === 9 || h === 8) { const m = v.getUint8(p), on = h === 9 && v.getUint8(p + 1) > 0; p += 2; off(c, m); if (on) open[c * 128 + m] = t; }
      else if (h === 12 || h === 13) p += 1; else if (h >= 10 && h <= 14) p += 2; else throw new Error('broken');
    }
    const cs = Object.keys(by); for (const c of cs) tracks.push({name: (name || 'Track ' + (tracks.length + 1)) + (cs.length > 1 ? ', part ' + (+c + 1) : ''), notes: by[c].sort((a, b) => a.t - b.t || b.m - a.m)}); p = end;
  }
  const T = tracks.filter(x => x.notes.length > 3); return {bpm: bpm || 120, first: Math.min(...T.map(x => x.notes[0].t)), tracks: T};
}
/* one note at a time. Each beat lands on the plainest grid that keeps all its notes: quarters of a beat, then thirds, sixths and finer. by = .5 or 2 for a file written in double or half time */
function topLine(N, by = 1) {
  const S = N.map(n => ({t: n.t * by, e: (n.t + n.d) * by, m: n.m})).sort((a, b) => a.t - b.t || b.m - a.m), beats = new Map(), grid = new Map();
  for (const {t} of S) { const b = Math.floor(t + .03); if (!beats.has(b)) beats.set(b, []); const L = beats.get(b); if (!L.length || t - L.at(-1) > .04) L.push(t); }      // closer than that is a chord
  for (const [b, L] of beats) grid.set(b, [4, 3, 6, 8, 12, 24].find(g => new Set(L.map(t => Math.round(t * g))).size === L.length && L.every(t => Math.abs(Math.round(t * g) / g - t) < .06)) || 24);
  const q = t => { const g = grid.get(Math.floor(t + .03)) || 4; return Math.round(t * g) / g; }, out = [];
  for (const n of S.map(n => { const t = q(n.t), g = grid.get(Math.floor(n.t + .03)); return {t, d: Math.max(1 / g, q(n.e) - t), m: n.m}; }).sort((a, b) => a.t - b.t || b.m - a.m)) {
    const l = out.at(-1);
    if (l && n.t - l.t < .001) continue;                              // the lower note of a chord
    if (l && n.t < l.t + l.d - .001) { if (n.m < l.m && n.t + n.d <= l.t + l.d + .001) continue; l.d = n.t - l.t; }   // a lower note under a long one
    out.push(n);
  }
  return out;
}
/* the track that is most likely the tune: by its name, or else the highest one */
function likelyTune(T) {
  const say = i => /whistl|pfei|melod|vocal|voice|sing|gesang|lead|flute|fl.te|tune/i.test(T[i].name), mean = i => T[i].notes.reduce((s, n) => s + n.m, 0) / T[i].notes.length;
  return T.map((_, i) => i).sort((a, b) => say(b) - say(a) || mean(b) - mean(a))[0];
}
