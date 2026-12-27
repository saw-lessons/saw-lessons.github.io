/* core.js: the rules of Saw Smith, with no page, no sound and no mic in it, so it can be tested on its own.
   Pitches are note numbers: 69 is A 440, one more is a half step up, and parts of a number are in between. */
(() => {
const MAJOR = [0, 2, 4, 5, 7, 9, 11], NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], SING = ['do', 'di', 're', 'me', 'mi', 'fa', 'fi', 'sol', 'le', 'la', 'te', 'ti'];
const mod = (a, n) => ((a % n) + n) % n, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* '3 3 4:2 L5' -> [{t, d, s, label}]. s = half steps above do */
function read(line, from = 0) {
  let t = from; const out = [];
  for (const w of line.trim().split(/\s+/)) {
    const k = /^(L*)(r|\d+)([+-]?)(?::([\d.]+))?$/.exec(w); if (!k) throw new Error('not a note: ' + w);
    const d = k[4] ? +k[4] : 1;
    if (k[2] !== 'r') { const i = +k[2] - 1; out.push({t, d, s: MAJOR[mod(i, 7)] + 12 * Math.floor(i / 7) - 12 * k[1].length + (k[3] === '+' ? 1 : k[3] === '-' ? -1 : 0), label: k[2] + (k[3] === '+' ? '♯' : k[3] === '-' ? '♭' : ''), low: k[1].length > 0}); }
    t += d;
  }
  out.end = t; return out;
}
/* the notes of one part of a tune in tunes.js, ready for Run. s = half steps above do */
function pick(tune, part) { const out = part.notes.map(([t, d, m, n, sing]) => { const label = n.replace(/^L+/, ''); return {t, d, s: m - tune.home, label, low: label !== n, sing}; }); out.end = part.end; return out; }

/* where do goes so the tune sits on this saw. The nearest place to base that fits. ok is false when the tune is wider than the saw */
function fit(notes, saw, base) {
  const a = Math.min(...notes.map(n => n.s)), z = Math.max(...notes.map(n => n.s)); if (!saw) return {home: base, ok: true, a, z};
  const first = Math.ceil(saw.lo - .4 - a), last = Math.floor(saw.hi + .4 - z);
  return first > last ? {home: Math.round((saw.lo + saw.hi) / 2 - (a + z) / 2), ok: false, a, z} : {home: clamp(base, first, last), ok: true, a, z};
}

/* smooths what the mic hears. A saw wobbles on purpose, so it goes by the middle of the wobble: the average of the last fifth of a second */
class Pitch {
  constructor() { this.p = []; this.seen = -9; this.odd = 0; }
  hear(t, m) {
    const P = this.p;
    if (m != null) {
      const last = P.at(-1);
      if (last && t - last.t < .2 && Math.abs(m - last.m) > 1.5) { if (++this.odd < 2) return; P.length = 0; }      // one odd reading is a scratch, two in a row is a new note
      this.odd = 0; P.push({t, m}); this.seen = t; this.raw = m;
    }
    while (P.length && P[0].t < t - .2) P.shift();
  }
  /* now: the pitch, or null when nothing has been heard for a moment */
  at(t) { const P = this.p; if (!P.length || t - this.seen > .15) return null; let s = 0; for (const x of P) s += x.m; return s / P.length; }
}

/* waits for a note held still for about half a second. Used to find the lowest and highest note of a saw */
class Hold {
  constructor(need = .5) { this.need = need; this.p = []; }
  hear(t, m) {
    const P = this.p; if (m == null) { if (P.length && t - P.at(-1).t > .15) P.length = 0; } else { if (P.length && Math.abs(m - P.at(-1).m) > 1.5) P.length = 0; P.push({t, m}); }
    while (P.length && P[0].t < t - this.need - .05) P.shift(); if (P.length < 6) { this.full = 0; return null; }
    const mean = P.reduce((s, x) => s + x.m, 0) / P.length, half = P.length >> 1, avg = A => A.reduce((s, x) => s + x.m, 0) / A.length;
    const still = Math.abs(avg(P.slice(0, half)) - avg(P.slice(half))) < .35 && P.every(x => Math.abs(x.m - mean) < 1.2);
    if (!still) { P.splice(0, half); this.full = 0; return null; }
    this.full = clamp((P.at(-1).t - P[0].t) / this.need, 0, 1); return this.full >= .98 ? mean : null;
  }
}

/* one go at a tune.
   mode 'wait': the notes stop at the line until the right one is held. 'roll': they never stop, and each note only has to be found and held for part of its length.
   Being a bit early or late is always fine. There is no score for timing. */
class Run {
  constructor({notes, home, bpm, rate = 1, mode = 'wait', wide = .6}) {
    this.mode = mode; this.wide = wide; this.bps = bpm * rate / 60; this.ear = new Pitch(); this.end = notes.end; this.t = 0; this.streak = 0; this.best = 0; this.stuck = 0; this.quiet = 0; this.over = false; this.pos = mode === 'wait' ? -1.5 : -clamp(Math.round(4 * this.bps), 2, 4);
    this.notes = notes.map((n, i) => { const sec = n.d / this.bps; return {...n, i, m: home + n.s, heat: 0, need: mode === 'wait' ? clamp(sec * .85, .15, 1.6) : clamp(sec * .35, .12, .45), sum: 0, w: 0, wait: 0, state: ''}; });
    /* the same note again straight away. One long note passes, because the mic can't tell bow strokes apart, but the page asks for one stroke each */
    this.notes.forEach((n, i) => { const b = this.notes[i + 1]; if (b && b.m === n.m && b.t - n.t - n.d < .01) n.more = n.again = b.again = true; });
  }
  /* the note being asked for now */
  get target() { return this.mode === 'wait' ? this.notes.find(n => !n.state) : this.notes.find(n => !n.state && n.t + n.d > this.pos) || null; }
  hear(m) { this.ear.hear(this.t, m); }
  finish(n, how) { n.state = how; n.off = n.w ? n.sum / n.w * 100 : null; if (how === 'hit') { this.streak++; this.best = Math.max(this.best, this.streak); n.dead = Math.abs(n.off) <= (n.d < 1 ? 30 : 22); } else this.streak = 0; return n; }
  /* moves time on by dt seconds. Gives back {m, on, n, off, done}: the pitch now, is it right, the note it is for, how far off in half steps, and notes that were just finished */
  /* deaf: the game is playing a note to the person, so nothing they do counts against them */
  step(dt, deaf = false) {
    this.t += dt; const m = this.ear.at(this.t), done = []; let early = false; this.quiet = m == null && !deaf ? this.quiet + dt : 0; let n = null, on = false;
    const heat = x => { x.heat += dt; x.sum += (this.ear.raw - x.m) * dt; x.w += dt; if (x.heat >= x.need) done.push(this.finish(x, 'hit')); };
    if (this.mode === 'wait') {
      n = this.target; const free = this.pos + dt * this.bps;
      if (!n) this.pos = free; else if (free < n.t) this.pos = free;                    // nothing at the line yet: roll on
      else { on = m != null && Math.abs(m - n.m) <= this.wide; if (on) { heat(n); this.stuck = 0; } else if (!deaf) { n.wait += dt; this.stuck += dt; } this.pos = Math.max(this.pos, n.t + n.d * Math.min(1, n.heat / n.need) * .98); }
      if (n) { early = n.t - this.pos > .3; on = !early && m != null && Math.abs(m - n.m) <= this.wide; }
    } else {
      this.pos += dt * this.bps; const late = .4 * this.bps, early = .3 * this.bps, at = this.pos - .12 * this.bps;      // the mic and the ear run about an eighth of a second behind
      if (m != null) { const x = this.notes.find(x => !x.state && at > x.t - early && at < x.t + x.d + late && Math.abs(m - x.m) <= this.wide); if (x) { on = true; n = x; heat(x); } }
      for (const x of this.notes) if (!x.state && at >= x.t + x.d + late) done.push(this.finish(x, 'miss'));
      /* still holding a note that already counted is right too, until its bar has gone by */
      if (!on && m != null) { const x = this.notes.find(x => x.state === 'hit' && this.pos > x.t - early && this.pos < x.t + x.d + .15 * this.bps && Math.abs(m - x.m) <= this.wide); if (x) { on = true; n = x; } }
      n ||= this.target;
    }
    if (!this.over && this.pos >= this.end + (this.mode === 'wait' ? .6 : 1) && this.notes.every(x => x.state)) this.over = true;
    return {m, on, n, early, off: m == null || !n || early ? null : m - n.m, done};
  }
  skip() { const n = this.target; if (n) { this.finish(n, 'skip'); this.pos = Math.max(this.pos, n.t + n.d); this.stuck = 0; } return n; }
  /* how it went, without a word about timing */
  sum() {
    const N = this.notes, hit = N.filter(n => n.state === 'hit'), off = hit.length ? hit.reduce((s, n) => s + n.off, 0) / hit.length : 0;
    const by = {}; for (const n of N) { const b = by[n.m] ||= {m: n.m, label: n.label, low: n.low, bad: 0, wait: 0, all: 0}; b.all++; b.wait += n.wait; if (n.state !== 'hit') b.bad++; }
    const hard = Object.values(by).map(b => ({...b, pain: this.mode === 'wait' ? b.wait / b.all + b.bad * 3 : b.bad / b.all})).sort((a, b) => b.pain - a.pain)[0];
    return {all: N.length, hit: hit.length, dead: hit.filter(n => n.dead).length, best: this.best, off, hard: hard && (hard.bad || hard.pain > 1.2) ? hard : null};
  }
}
const C = {read, pick, fit, Pitch, Hold, Run, name: m => NAMES[mod(Math.round(m), 12)], sing: s => SING[mod(s, 12)], clamp};
if (typeof window !== 'undefined') window.SmithCore = C; if (typeof module !== 'undefined') module.exports = C;
})();
