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
function pick(tune, part) { const out = part.notes.map(([t, d, m, n, sing, letter]) => { const label = n.replace(/^L+/, ''); return {t, d, s: m - tune.home, label, low: label !== n, sing, letter}; }); out.end = part.end; return out; }
/* letter names. In a key each letter is used once, so the 3 in the key of D is F♯ and never G♭. When a tune is moved to fit the saw, its names move along with it.
   from = the letter name in the tune as printed, tonic = the name of its do, k = how many half steps it was moved. Names that would only puzzle a beginner (E♯, C♭, two sharps) become the plain one */
const LET = 'CDEFGAB', PC = [0, 2, 4, 5, 7, 9, 11], DO = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], pc = x => PC[LET.indexOf(x[0])] + (x[1] === '♯' ? 1 : x[1] === '♭' ? -1 : 0);
const fix = (i, p) => { const d = mod(p - PC[mod(i, 7)] + 6, 12) - 6, x = LET[mod(i, 7)] + (d === 1 ? '♯' : d === -1 ? '♭' : ''); return Math.abs(d) > 1 || ['E♯', 'B♯', 'F♭', 'C♭'].includes(x) ? NAMES[mod(p, 12)] : x; };
function moved(from, tonic, k) { return fix(LET.indexOf(from[0]) + LET.indexOf(DO[mod(pc(tonic) + k, 12)][0]) - LET.indexOf(tonic[0]), pc(from) + k); }
/* the letter name of a pitch when only its key is known: the scale's own letter for its place, sharps for the ones in between */
function spell(m, {home, tonic}) { const i = MAJOR.indexOf(mod(m - home, 12)); return i < 0 ? NAMES[mod(m, 12)] : fix(LET.indexOf(tonic[0]) + i, mod(m, 12)); }
const tonicOf = tune => { for (const p of tune.parts) for (const n of p.notes) if (mod(n[2] - tune.home, 12) === 0) return n[5]; return NAMES[mod(tune.home, 12)]; };
/* the five in-between notes have two names */
const both = m => { const a = NAMES[mod(Math.round(m), 12)]; return a[1] ? `${a}, also called ${LET[mod(LET.indexOf(a[0]) + 1, 7)]}♭` : a; };
const loud = x => x[0] + (x[1] === '♯' ? ' sharp' : x[1] === '♭' ? ' flat' : '');

/* where do goes so the tune sits on this saw. The nearest place to base that fits. ok is false when the tune is wider than the saw */
function fit(notes, saw, base) {
  const a = Math.min(...notes.map(n => n.s)), z = Math.max(...notes.map(n => n.s)); if (!saw) return {home: base, ok: true, a, z};
  const first = Math.ceil(saw.lo - .2 - a), last = Math.floor(saw.hi + .4 - z);      // the lowest note is the one that has to feel comfortable
  return first > last ? {home: Math.round((saw.lo + saw.hi) / 2 - (a + z) / 2), ok: false, a, z} : {home: clamp(base, first, last), ok: true, a, z};
}

/* smooths what the mic hears. A saw wobbles on purpose, so it goes by the middle of the wobble: the average of the last fifth of a second */
class Pitch {
  constructor() { this.p = []; this.seen = -9; this.odd = 0; }
  /* half steps a second over the last fifth of a second */
  speed() { const P = this.p, a = P[0], b = P.at(-1); return P.length < 3 || b.t - a.t < .08 ? 0 : (b.m - a.m) / (b.t - a.t); }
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
   Being a bit early or late is always fine. There is no score for timing.
   A saw slides from note to note, so the window round each note is very wide: up to 1.2 half steps to each side. Only where the tune itself has another note close by is it narrower on that side, so one can't count for the other */
const WIDE = 1.2, SURE = .5, DEAD = .25;      // past half of a half step the next note is nearer, so that is only Close
class Run {
  constructor({notes, home, bpm, rate = 1, mode = 'wait', tonic}) {
    this.mode = mode; this.bps = bpm * rate / 60; this.ear = new Pitch(); this.end = notes.end; this.t = 0; this.streak = 0; this.best = 0; this.stuck = 0; this.quiet = 0; this.over = false; this.pos = mode === 'wait' ? -1.5 : -clamp(Math.round(4 * this.bps), 2, 4);
    const all = [...new Set(notes.map(n => n.s))], near = (s, way) => Math.min(...all.map(x => (x - s) * way).filter(x => x > 0), 99);
    this.notes = notes.map((n, i) => { const sec = n.d / this.bps; return {...n, i, m: home + n.s, up: Math.min(WIDE, near(n.s, 1) * .6), down: Math.min(WIDE, near(n.s, -1) * .6), heat: 0, need: mode === 'wait' ? clamp(sec * .6, .12, 1.2) : clamp(sec * .25, .1, .35), at: null, wait: 0, state: ''}; });
    /* the same note again straight away. One long note passes, because the mic can't tell bow strokes apart, but the page asks for one stroke each */
    this.notes.forEach((n, i) => { const b = this.notes[i + 1]; if (b && b.m === n.m && b.t - n.t - n.d < .01) n.more = n.again = b.again = true; });
  }
  /* the note being asked for now */
  get target() { return this.mode === 'wait' ? this.notes.find(n => !n.state) : this.notes.find(n => !n.state && n.t + n.d > this.pos) || null; }
  hear(m) { this.ear.hear(this.t, m); }
  in(m, n) { return m != null && m - n.m <= n.up && n.m - m <= n.down; }
  /* the way the pitch travels: flat on each note, then an easy slide that lands on the next one just as it starts */
  way(pos) {
    const N = this.notes; let i = 0; while (i < N.length - 1 && N[i + 1].t <= pos) i++; const a = N[i], b = N[i + 1]; if (!b || pos < a.t || a.m === b.m) return a.m;
    const g = Math.max(Math.min(.5 * this.bps, (b.t - a.t) * .6), b.t - a.t - a.d), u = clamp((pos - b.t + g) / g, 0, 1); return a.m + (b.m - a.m) * u * u * (3 - 2 * u);
  }
  finish(n, how) { n.state = how; n.off = n.at == null ? null : n.at * 100; if (how === 'hit') { this.streak++; this.best = Math.max(this.best, this.streak); n.how = this.grade(n); n.dead = n.how === 'dead'; } else this.streak = 0; return n; }
  grade(n) { const o = Math.abs(n.at); return o <= (n.d / this.bps < .45 ? DEAD + .1 : DEAD) ? 'dead' : o <= SURE ? 'good' : 'close'; }
  /* moves time on by dt seconds. Gives back {m, on, n, off, travel, done}: the pitch now, is it in the window, the note it is for, how far off in half steps, is it sliding toward the note, and notes that were just finished */
  /* deaf: the game is playing a note to the person, so nothing they do counts against them */
  step(dt, deaf = false) {
    this.t += dt; const m = this.ear.at(this.t), done = []; let early = false; this.quiet = m == null && !deaf ? this.quiet + dt : 0; let n = null, on = false;
    /* heat: slower at the edge of the window. at = where the pitch settled: the last quarter second counts most, so a slide into the note doesn't spoil it */
    const settle = x => { const o = this.ear.raw - x.m; x.at = x.at == null ? o : x.at + (o - x.at) * Math.min(1, dt / .2); }, heat = x => { settle(x); x.heat += Math.abs(m - x.m) <= SURE ? dt : dt / 2; if (x.heat >= x.need) done.push(this.finish(x, 'hit')); };
    if (this.mode === 'wait') {
      n = this.target; const free = this.pos + dt * this.bps;
      if (!n) this.pos = free; else if (free < n.t) this.pos = free;                    // nothing at the line yet: roll on
      else { on = this.in(m, n); if (on) { heat(n); this.stuck = 0; } else if (!deaf) { if (m != null) n.wait += dt; this.stuck += dt; }      // a rest isn't trouble, only a wrong note is
        this.pos = Math.max(this.pos, n.t + n.d * Math.min(1, n.heat / n.need) * .98); }
      if (n) { early = n.t - this.pos > .3; on = !early && this.in(m, n); }
    } else {
      this.pos += dt * this.bps; const late = .6 * this.bps, early = .45 * this.bps, at = this.pos - .12 * this.bps;      // the mic and the ear run about an eighth of a second behind
      if (m != null) { let x = null; for (const y of this.notes) if (!y.state && at > y.t - early && at < y.t + y.d + late && this.in(m, y) && (!x || Math.abs(m - y.m) < Math.abs(m - x.m) - .01)) x = y; if (x) { on = true; n = x; heat(x); } }
      for (const x of this.notes) if (!x.state && at >= x.t + x.d + late) done.push(this.finish(x, 'miss'));
      /* still holding a note that already counted is right too, until its bar has gone by */
      if (!on && m != null) { const x = this.notes.find(x => x.state === 'hit' && this.pos > x.t - early && this.pos < x.t + x.d + .15 * this.bps && this.in(m, x)); if (x) { on = true; n = x; settle(x); if (x.how === 'good' && this.grade(x) === 'dead') { x.how = 'dead'; x.dead = true; x.off = x.at * 100; } } }      // it may still settle to dead on
      n ||= this.target;
    }
    if (!this.over && this.pos >= this.end + (this.mode === 'wait' ? .6 : 1) && this.notes.every(x => x.state)) this.over = true;
    const off = m == null || !n || early ? null : m - n.m; return {m, on, n, early, off, travel: off != null && !on && this.ear.speed() * -Math.sign(off) > 1.5, done};
  }
  skip() { const n = this.target; if (n) { this.finish(n, 'skip'); this.pos = Math.max(this.pos, n.t + n.d); this.stuck = 0; } return n; }
  /* how it went, without a word about timing */
  sum() {
    const N = this.notes, hit = N.filter(n => n.state === 'hit'), off = hit.length ? hit.reduce((s, n) => s + n.off, 0) / hit.length : 0;
    /* which step from one note to the next gave the most trouble */
    const two = {}; N.forEach((n, i) => { const a = N[i - 1]; if (!a || a.m === n.m || n.t - a.t - a.d > 1) return; const p = two[a.m + '>' + n.m] ||= {a, b: n, bad: 0, wait: 0, all: 0}; p.all++; p.wait += n.wait; if (n.state !== 'hit') p.bad++; });
    const pain = b => (this.mode === 'wait' ? b.wait + b.bad * 3 : b.bad) / Math.sqrt(b.all), worst = L => L.map(b => ({...b, pain: pain(b)})).sort((a, b) => b.pain - a.pain || b.bad - a.bad)[0], keep = x => x && (x.bad || x.wait / x.all > 1.2) ? x : null;
    const by = {}; for (const n of N) { const b = by[n.m] ||= {m: n.m, n, bad: 0, wait: 0, all: 0}; b.all++; b.wait += n.wait; if (n.state !== 'hit') b.bad++; }
    return {all: N.length, hit: hit.length, dead: hit.filter(n => n.dead).length, solid: hit.filter(n => n.how !== 'close').length, best: this.best, off, hard: keep(worst(Object.values(by))), pair: keep(worst(Object.values(two)))};
  }
}
const C = {read, pick, spell, moved, tonicOf, loud, both, fit, Pitch, Hold, Run, name: m => NAMES[mod(Math.round(m), 12)], sing: s => SING[mod(s, 12)], clamp};
if (typeof window !== 'undefined') window.SmithCore = C; if (typeof module !== 'undefined') module.exports = C;
})();
