/* levels.js: makes an easier version of notes you already have. Needs no other file. Runs on the device; nothing is sent.
   Use it on free-to-use tunes, or on notes the person brought themselves (tapped, hummed, or a MIDI file they opened). Never ship its output for a song under copyright.

     Levels.make(notes, 'beginner', {bar: 4, bpm: 96})   -> new notes; the ones you pass in are not changed
     Levels.make(notes, 'medium',   {bar: 4, bpm: 96})
     Levels.make(notes, 'full')                          -> a plain copy
     Levels.plan(song, 'beginner')                       -> {part, bars, rate, score}: what to loop, how fast, which sheet

   notes: [{t, d, m, v}], as in roll.js: t = start beat, d = length in beats, m = MIDI number.
   Notes that start before beat 0 are not expected: beat 0 has to be the start of a bar (from: another beat, if it is not).

   beginner  1. keep the note that sounds on each strong beat (1 and 3 of four, 1 and 3 of three), about one a second or slower
             2. hold it until the next one; the same note twice in a bar becomes one long note
             3. a jump wider than 7 keys moves by an octave, so it gets smaller
   medium    the real rhythm, without notes shorter than half a beat; only jumps wider than an octave move
   Silences of a beat or more stay silences: that is where the bow lifts. */
const Levels = (() => {
  const EPS = 1e-6, clean = N => N.filter(n => n.d > EPS).map(n => ({...n})).sort((a, b) => a.t - b.t || b.m - a.m);
  const kinds = N => new Set(N.map(n => n.m)).size, endOf = N => Math.max(...N.map(n => n.t + n.d));

  /* the places in a bar where a kept note may start */
  const strong = (bar, step) => { if (step >= bar) return [0]; if (bar === 3) return step >= 2 ? [0, 2] : [0, 1, 2]; const a = []; for (let b = 0; b < bar - EPS; b += step) a.push(b); return a; };

  /* one note for each strong place: the one sounding there, else the longest one before the next place */
  function thin(N, bar, step, from) {
    const S = strong(bar, step), end = endOf(N), out = [];
    for (let b = from; b < end - EPS; b += step > bar ? step : bar) for (const [i, s] of S.entries()) {
      const a = b + s, z = step > bar ? b + step : b + (S[i + 1] ?? bar), on = N.findLast(n => n.t <= a + EPS && n.t + n.d > a + EPS);
      if (on) { out.push({...on, t: a, d: 0, e: on.t + on.d}); continue; }
      const later = N.filter(n => n.t > a && n.t < z - EPS).sort((p, q) => q.d - p.d || p.t - q.t)[0];
      if (later) out.push({...later, d: 0, e: later.t + later.d});
    }
    return out;
  }
  /* hold every kept note until the next one, unless the tune really goes quiet for a beat or more */
  function hold(K, N) {
    return K.map((n, i) => {
      const next = K[i + 1]?.t ?? endOf(N); let e = Math.max(n.e, n.t);
      for (const o of N) { if (o.t >= next - EPS) break; if (o.t + o.d <= e) continue; if (o.t - e >= 1 - EPS) break; e = o.t + o.d; }
      if (next - e < 1 - EPS) e = next;
      const {e: _, ...r} = n; return {...r, d: Math.min(e, next) - n.t};
    }).filter(n => n.d > EPS);
  }
  const join = (K, bar, from) => K.reduce((out, n) => { const l = out.at(-1); if (l && l.m === n.m && Math.abs(l.t + l.d - n.t) < EPS && Math.floor((l.t - from) / bar + EPS) === Math.floor((n.t - from) / bar + EPS)) l.d += n.d; else out.push({...n}); return out; }, []);

  /* a jump that is too wide moves by whole octaves. After a silence the tune goes back to its own height, because a lifted bow can land anywhere */
  function narrow(K, most, lo, hi) {
    let l = null, move = 0;
    return K.map(n => {
      const far = k => Math.abs(n.m + k - l.m);
      if (!l || n.t - (l.t + l.d) >= 1 - EPS || far(0) <= most) move = 0;
      else {
        const can = [move, 0, -12, 12, -24, 24].filter(k => !k || (n.m + k >= lo && n.m + k <= hi));       // stay where the tune was moved to, if that is close enough
        move = can.find(k => far(k) <= most) ?? can.sort((a, b) => far(a) - far(b))[0];
      }
      l = {...n, m: n.m + move}; return l;
    });
  }

  function make(notes, level = 'full', {bar = 4, bpm = 96, from = 0, lo = 63, hi = 91} = {}) {
    const N = clean(notes); if (level === 'full' || !N.length) return N;
    const beat = 60 / bpm;
    if (level === 'medium') {
      const g = beat * .5 >= .2 ? .5 : 1, q = x => Math.round((x - from) / g) * g + from, at = new Map();
      for (const n of N) { const t = q(n.t), off = Math.abs(n.t - t), o = at.get(t); if (!o || off < o.off - EPS || (Math.abs(off - o.off) < EPS && n.d > o.n.d)) at.set(t, {off, n}); }
      const K = [...at].sort((a, b) => a[0] - b[0]).map(([t, {n}]) => ({...n, t, e: Math.max(t + g, q(n.t + n.d))}));
      const M = K.map((n, i) => { const next = K[i + 1]?.t ?? Infinity, {e, ...r} = n; return {...r, d: (next - e < g + EPS && N.some(o => o.t >= n.t + EPS && o.t < next - EPS && o.t + o.d > e - g + EPS) ? next : Math.min(e, next)) - n.t}; });
      return narrow(M, 12, lo, hi);
    }
    /* start with the longest step, and go finer until enough of the tune is left to know it */
    const steps = [bar * 2, bar, ...(bar === 3 ? [2, 1] : bar % 2 ? [1] : [bar / 2, bar / 4])], ok = steps.filter(s => s <= bar);
    let i = ok.findLastIndex(s => s * beat >= .9); if (i < 0) i = 0;
    let K = thin(N, bar, ok[i], from);
    while (i < ok.length - 1 && kinds(K) < Math.ceil(kinds(N) / 2)) K = thin(N, bar, ok[++i], from);
    return narrow(join(hold(K, N), bar, from), 7, lo, hi);
  }

  /* a level is also how much of the record loops, and how fast. That works for every song, with or without notes.
     song.easy = id of the part to start on (else the first one). song.easyScore, song.score = sheets in MuseScore's own window */
  function plan(song, level = 'beginner') {
    const easy = level === 'beginner', part = song.parts.find(p => p.id === song.easy) || song.parts[0];
    return {part, bars: easy ? 4 : null, rate: easy ? .5 : level === 'medium' ? .75 : 1, score: (easy ? song.easyScore || song.score : song.score || song.easyScore) || null};
  }
  return {make, plan};
})();
if (typeof module !== 'undefined') module.exports = Levels;
