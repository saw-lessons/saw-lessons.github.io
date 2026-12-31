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
/* do of one part: Winter's slow middle has its own */
const homeOf = (tune, part) => part.home ?? tune.home;
function pick(tune, part) { const home = homeOf(tune, part), out = part.notes.map(([t, d, m, n, sing, letter]) => { const label = n.replace(/^L+/, ''); return {t, d, s: m - home, label, low: label !== n, sing, letter}; }); out.end = part.end; return out; }
/* letter names. In a key each letter is used once, so the 3 in the key of D is F♯ and never G♭. When a tune is moved to fit the saw, its names move along with it.
   from = the letter name in the tune as printed, tonic = the name of its do, k = how many half steps it was moved. Names that would only puzzle a beginner (E♯, C♭, two sharps) become the plain one */
const LET = 'CDEFGAB', PC = [0, 2, 4, 5, 7, 9, 11], DO = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], pc = x => PC[LET.indexOf(x[0])] + (x[1] === '♯' ? 1 : x[1] === '♭' ? -1 : 0);
const fix = (i, p) => { const d = mod(p - PC[mod(i, 7)] + 6, 12) - 6, x = LET[mod(i, 7)] + (d === 1 ? '♯' : d === -1 ? '♭' : ''); return Math.abs(d) > 1 || ['E♯', 'B♯', 'F♭', 'C♭'].includes(x) ? NAMES[mod(p, 12)] : x; };
function moved(from, tonic, k) { const to = mod(pc(tonic) + k, 12); if (to === 6 && mod(pc(from) + k, 12) === 5) return 'E♯';      // with do on F♯ the 7 is written E♯, on the E line. It sounds the same as F
  return fix(LET.indexOf(from[0]) + LET.indexOf(DO[mod(pc(tonic) + k, 12)][0]) - LET.indexOf(tonic[0]), pc(from) + k); }
/* the letter name of a pitch when only its key is known: the scale's own letter for its place, sharps for the ones in between */
function spell(m, {home, tonic}) { const i = MAJOR.indexOf(mod(m - home, 12)); return i < 0 ? NAMES[mod(m, 12)] : fix(LET.indexOf(tonic[0]) + i, mod(m, 12)); }
const tonicOf = (tune, part) => { const home = homeOf(tune, part); for (const p of [part, ...tune.parts.filter(p => homeOf(tune, p) === home)]) for (const n of p.notes) if (mod(n[2] - home, 12) === 0) return n[5]; return NAMES[mod(home, 12)]; };
/* the five in-between notes have two names */
const both = m => { const a = NAMES[mod(Math.round(m), 12)]; return a[1] ? `${a}, also called ${LET[mod(LET.indexOf(a[0]) + 1, 7)]}♭` : a; };
const loud = x => x === 'E♯' ? 'E sharp, same as F' : x[0] + (x[1] === '♯' ? ' sharp' : x[1] === '♭' ? ' flat' : '');

/* the staff. steps count lines and spaces up from the bottom line, E: 0 is that line, 1 the space over it, 8 the top line. name = its letter name, so F♯ and F sit in the same place */
const FIFTHS = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5], SHARPS = [3, 0, 4, 1, 5, 2, 6], FLATS = [6, 2, 5, 1, 4, 0, 3], bent = x => x[1] === '♯' ? 1 : x[1] === '♭' ? -1 : 0;
const step = (m, name) => (Math.floor((Math.round(m) - bent(name)) / 12) - 1) * 7 + LET.indexOf(name[0]) - 30;
/* the sharps or flats at the front of the staff when do is this note. alt = what each letter gets, C first */
function keyOf(home) { const n = FIFTHS[mod(home, 12)], alt = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < Math.abs(n); i++) n > 0 ? alt[SHARPS[i]] = 1 : alt[FLATS[i]] = -1; return {n, alt}; }
/* the sign a note needs of its own: '' when the front of the staff already says it */
const sign = (name, key) => bent(name) === key.alt[LET.indexOf(name[0])] ? '' : bent(name) > 0 ? 'sharp' : bent(name) < 0 ? 'flat' : 'nat';
/* gives each note its line and its sign, as in print: a sign lasts to the end of its bar, and a natural takes it back */
function write(notes, home, bar) { const key = keyOf(home); let at = -1, said = {}; for (const n of notes) { const b = Math.floor(n.t / bar + 1e-6); if (b !== at) { at = b; said = {}; } n.line = step(n.m, n.name); n.sign = bent(n.name) === (said[n.line] ?? key.alt[LET.indexOf(n.name[0])]) ? '' : bent(n.name) > 0 ? 'sharp' : bent(n.name) < 0 ? 'flat' : 'nat'; said[n.line] = bent(n.name); } return key; }
/* how a note is written: [start in our beats, length as drawn, in printed beats, true for a triplet]. One that goes past a bar line, or has a length no single note has, is written as two or more, tied together.
   A triplet is three notes in the time of two, so it's drawn as the note half as long again, with a small 3 over the group (trios) */
const LEN = [4, 3, 2, 1.5, 1, .75, .5, .375, .25, .125], THIRD = [4 / 3, 2 / 3, 1 / 3, 1 / 6, 1 / 12], third = x => THIRD.find(l => Math.abs(l - x) < l * .06), odd3 = x => { const k = Math.round(x * 24); return Math.abs(x * 24 - k) < .1 && k % 3 !== 0; };
function pieces(n, bar, value) {
  const out = [], put = (d, l, three) => { out.push(three ? [t, l, true] : [t, l]); t += d / value; left -= d / value; }; let t = n.t, left = n.d;
  while (left * value > .03) {
    const at = (t - Math.floor(t / bar + 1e-6) * bar) * value, d = Math.min(left, (Math.floor(t / bar + 1e-6) + 1) * bar - t) * value, next = Math.floor(at + 1.02) - at, l3 = third(d);
    if (l3 && !LEN.some(l => Math.abs(l - d) < .004)) { put(d, l3 * 1.5, true); continue; }
    if (odd3(at) && d > next + .02 && third(next)) { put(next, third(next) * 1.5, true); continue; }      // starts inside a triplet and goes on past the beat
    if (odd3(d) && d > 1) { put(Math.floor(d + .01), LEN.find(l => l <= Math.floor(d + .01))); if (out.at(-1)[1] !== Math.floor(d + .01)) { const p = out.at(-1), more = Math.floor(d + .01) - p[1]; t -= more / value; left += more / value; } continue; }
    if (d < 1 && Math.abs(d * 24 - Math.round(d * 24)) > .1) { put(d, LEN.reduce((a, b) => Math.abs(b - d) < Math.abs(a - d) ? b : a)); continue; }      // five or seven in a beat, or played loosely: the nearest note
    const l = LEN.find(l => l <= d + .01); if (!l) { put(d, .125); continue; } put(l, l);
  }
  return out;
}
/* where the small 3s go: [from, to] in our beats, one for each group of three */
function trios(notes, bar, value) {
  const P = notes.flatMap(n => n.pieces.filter(p => p[2]).map(([t, l]) => [t, l / 1.5])), W = [];
  for (const [t, l] of P) { const b = Math.floor(t / bar + 1e-6) * bar, at = (t - b) * value, r = at - Math.floor(at + .02), big = l > 1.1 ? 4 : l > .6 ? r > .3 && r < .4 || P.some(([u, k]) => k < .4 && u * value >= t * value - at % 1 - .02 && Math.floor((u - b) * value + .02) === Math.floor(at + .02)) ? 1 : 2 : l > .3 ? 1 : l > .15 ? .5 : .25, a = Math.floor(at / big + .02) * big; W.push([b + a / value, b + (a + big) / value]); }
  W.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]) || a[0] - b[0]); const out = []; for (const w of W) if (!out.some(o => w[0] < o[1] - .01 && w[1] > o[0] + .01)) out.push(w); return out.sort((a, b) => a[0] - b[0]);
}
/* where any pitch is on the staff, also in between. Notes of the key sit right on their line or space. One that's raised or lowered is on the same line, so it's put a quarter step off, or the dot couldn't show the difference */
function ladder(notes, home) {
  const key = keyOf(home), lo = Math.min(...notes.map(n => n.m)) - 16, hi = Math.max(...notes.map(n => n.m)) + 16, at = []; const letter = i => LET[i] + (key.alt[i] > 0 ? '♯' : key.alt[i] < 0 ? '♭' : '');
  for (let m = lo; m <= hi; m++) { const i = MAJOR.indexOf(mod(m - home, 12)); if (i >= 0) at.push([m, step(m, letter((LET.indexOf(DO[mod(home, 12)][0]) + i) % 7))]); }
  for (const n of notes) if (!at.some(a => a[0] === n.m)) { const s = step(n.m, n.name), under = at.find(a => a[0] === n.m - 1), over = at.find(a => a[0] === n.m + 1); at.push([n.m, under && under[1] === s ? s + .25 : over && over[1] === s ? s - .25 : s]); }
  at.sort((a, b) => a[0] - b[0]); return m => { let i = 1; while (i < at.length - 1 && at[i][0] < m) i++; const [a, x] = at[i - 1], [b, y] = at[i]; return x + (y - x) * (m - a) / (b - a); };
}
/* where a tune goes on this saw. P = the pitches of the part, as printed, E = those of the whole tune. It never asks for a note above the highest one this saw has really played, or under its lowest, and never writes one higher than the B over the staff, with one short line under it.
   In this order: the printed key in some octave (its letters stay), or, if keys may change, the key nearest to it, first for the whole tune, so its parts stay together, then for this part. A part that's wider than the saw is folded: a note the saw can't reach is moved one octave, where it can.
   letters: a song with a page of its own keeps its letters as long as folding reaches every note. octaves: with music, only whole octaves will do. by = moved on by the person, in half steps
   Gives k, how far everything is moved, at(m), where printed pitch m ends up, moved and out, how many notes were folded and how many can't be reached in any octave */
function seat(P, E, saw, {home = 0, letters = false, octaves = false, by = 0} = {}) {
  const lo = saw.lo - .2, hi = Math.min(saw.hi, TOP + lower(saw)) + .4, OCT = [0, -12, 12, -24, 24, -36, 36], ANY = Array.from({length: 97}, (_, i) => i % 2 ? -(i + 1) / 2 : i / 2).filter(k => mod(home + k, 12) !== 6 /* do on F♯ needs six sharps and an E♯ */ || !mod(k, 12)), fits = (A, k) => Math.min(...A) + k >= lo && Math.max(...A) + k <= hi;
  /* the octave in which note m can be played, nearest to where it is. null when there's none */
  const fold = m => { for (const j of [0, -12, 12, -24, 24, -36, 36]) if (m + j >= lo && m + j <= hi) return m + j; return null; }, count = new Map(), tally = k => { let moved = 0, out = 0; for (const [m, n] of count) { const x = fold(m + k); if (x == null) out += n; else if (x !== m + k) moved += n; } return {k, moved, out}; }; for (const m of P) count.set(m, (count.get(m) || 0) + 1);
  const find = L => { for (const A of [E, P]) { const k = L.find(k => fits(A, k)); if (k != null) return k; } }, best = L => L.map(tally).reduce((a, b) => b.out < a.out || b.out === a.out && b.moved < a.moved ? b : a);
  /* s = how far down the key moves, whatever the octave: as little as will do */
  const near1 = A => { for (const s of [0, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11]) for (const o of OCT) if (ANY.includes(s + o) && fits(A, s + o)) return s + o; return null; };
  /* the printed key in any octave comes first, also when only this part fits that way. Any octave counts, so then it's the music on the sheet, and it sounds like it */
  let k = octaves ? find(OCT) : letters ? [E, P].reduce((k, A) => k ?? OCT.find(k => fits(A, k)), null) ?? null : find(OCT) ?? near1(E) ?? near1(P);
  if (k == null && letters) { const b = best(OCT); if (!b.out) k = b.k; else k = find(ANY); } k ??= best(octaves ? OCT : [...OCT, ...ANY]).k; k += by;
  const near = m => { const x = fold(m); if (x != null) return x; let y = m; while (y > hi) y -= 12; while (y + 12 <= hi) y += 12; return y; }; return {...tally(k), at: m => near(m + k), reach: m => fold(m + k) != null};
}
/* small saws sound far above the staff. Then the tune is written one or two octaves lower: any octave counts, and the letters are the same. How far, in half steps. It goes by the saw alone, by the middle of its lowest octave, so all tunes and parts are written the same way */
const TOP = 83, lower = saw => 12 * Math.max(0, Math.round(((saw.lo + Math.min(saw.hi, saw.lo + 12)) / 2 - 71) / 12));

/* smooths what the mic hears. A saw wobbles on purpose, so it goes by the middle of the wobble: the average of the last fifth of a second */
class Pitch {
  constructor() { this.p = []; this.seen = -9; this.odd = 0; }
  /* half steps a second over the last fifth of a second */
  speed() { const P = this.p, a = P[0], b = P.at(-1); return P.length < 3 || b.t - a.t < .08 ? 0 : (b.m - a.m) / (b.t - a.t); }
  hear(t, m) {
    const P = this.p;
    if (m != null) {
      this.any = m; this.anyAt = t; const last = P.at(-1);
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
  constructor(need = .5, loose = 1) { this.need = need; this.loose = loose; this.p = []; }
  hear(t, m) {
    const P = this.p; if (m == null) { if (P.length && t - P.at(-1).t > .15) P.length = 0; } else { if (P.length && Math.abs(m - P.at(-1).m) > 1.5) P.length = 0; P.push({t, m}); }
    while (P.length && P[0].t < t - this.need - .05) P.shift(); if (P.length < 6) { this.full = 0; return null; }
    const mean = P.reduce((s, x) => s + x.m, 0) / P.length, half = P.length >> 1, avg = A => A.reduce((s, x) => s + x.m, 0) / A.length;
    const still = Math.abs(avg(P.slice(0, half)) - avg(P.slice(half))) < .35 * this.loose && P.every(x => Math.abs(x.m - mean) < 1.2 * this.loose);
    if (!still) { P.splice(0, half); this.full = 0; return null; }
    this.full = clamp((P.at(-1).t - P[0].t) / this.need, 0, 1); return this.full >= .98 ? mean : null;
  }
}

/* one go at a tune.
   mode 'wait': the notes stop at the line until the right one is held. 'roll': they never stop, and each note only has to be found and held for part of its length.
   Being a bit early or late is always fine. There is no score for timing.
   A saw slides from note to note, so the window round each note is very wide: up to 1.2 half steps to each side. Only where the tune itself has another note close by is it narrower on that side, so one can't count for the other */
/* by = 'saw', 'sing' or 'say'. Saw and sing: any octave is right, because saws and voices sit in different places. Sing: the window is wider still. Say: only the moment counts, not the pitch */
const WIDE = 1.2, SURE = .5, DEAD = .25;      // past half of a half step the next note is nearer, so that is only Close
const WOB = .3;      // seconds of wobble that make a long note count as wobbled
/* how loud the tune plays along: 1 is as loud as in Watch and hear it */
const SOFT = .55, LOUD = 1.67;
class Run {
  constructor({notes, home, bpm, rate = 1, mode = 'wait', by = 'saw', own = by === 'sing', wary = false, clock = null, over8 = 0, tone8 = over8, arrow = 0, count = 0, bar = 4}) {
    this.clock = clock;      // for music: gives the beat the music is at. Without it the run keeps its own time
    this.home = home; this.by = by; this.cents = this.own = 0; this.finding = own ? new Hold(.5, 1) : null; this.easy = []; this.tried = 0; this.wary = wary; const wide = by === 'sing' ? 1.6 : WIDE, part = by === 'sing' ? .75 : .6;
    this.mode = mode; this.bps = this.pace = bpm * rate / 60;      /* pace stays, bps can change on the way in a song of your own */ this.ear = new Pitch(); this.sway = new Sway(by === 'sing' ? .14 : .07); this.end = notes.end; this.t = 0; this.streak = 0; this.best = 0; this.stuck = 0; this.quiet = 0; this.over = false; this.pos = mode === 'wait' ? -1.5 : -clamp(Math.round(4 * this.bps), 2, 4); /* the count before a round, right up to the first note. count = how far it counts before it says 1 again. Its 1 falls on the first beat of a bar, so a tune that starts just before a bar line comes in on the last numbers: 1 2 3, 1 2, Oh my DAR-ling. At least three beats. Three of four go once more round if they'd be over in under a second and a half */ this.lead = 0; this.count = count; if (count) { const first = this.lead = notes[0].t, short = n => n < 3 || n < Math.min(4, count) && n / this.bps < 1.49; let at = Math.floor(Math.ceil((first - .01) / bar) * bar) - count; while (short(Math.ceil(first - .01) - at)) at -= count; this.pos = at; } this.from = this.pos;
    this.tone8 = tone8; /* how far from what's written it sounds: always whole octaves, as near to the sheet's own pitch as it goes */ this.over8 = over8; this.arrow = arrow;      // how far the saw sounds above what's written, in half steps, and how far the arrows by the clef have moved it, in half steps
    const all = [...new Set(notes.map(n => n.s))], near = (s, way) => Math.min(...all.map(x => by === 'saw' ? mod((x - s) * way, 12) : (x - s) * way).filter(x => x > 0), 99);
    this.notes = notes.map((n, i) => { const sec = n.d / this.bps; return {...n, i, m: home + n.s, up: Math.min(wide, near(n.s, 1) * part), down: Math.min(wide, near(n.s, -1) * part), heat: 0, need: mode === 'wait' ? clamp(sec * .6, .12, 1.2) : clamp(sec * .25, .1, .35), at: null, real: null, wait: 0, swung: 0, state: ''}; });
    this.wavy = this.notes.some(n => n.wob);
    /* the same note again straight away. One long note passes, because the mic can't tell bow strokes apart, but the page asks for one stroke each */
    this.notes.forEach((n, i) => { const b = this.notes[i + 1]; if (b && b.m === n.m && b.t - n.t - n.d < .01) n.more = n.again = b.again = true; });
  }
  /* the note being asked for now */
  get target() { return this.mode === 'wait' ? this.notes.find(n => !n.state) : this.notes.find(n => !n.state && n.t + n.d > this.pos) || null; }
  hear(m) { this.ear.hear(this.t, m); if (m != null) this.sway.hear(this.t, m); }
  /* the pitch as this note sees it: moved to the octave nearest the note. For a voice, and for a saw too: small saws are high, and a note that's out of reach can be played an octave lower */
  near(m, n) { return m == null || !n ? m : n.m + mod(m - this.cents - n.m + 6, 12) - 6; }
  /* singing: people carry a tune from whatever note they start on. So the song waits at its first note, and the first note that's held becomes it, in any octave. The whole tune moves there once, and stays. m = null keeps it where it is */
  /* own: how far between two notes this singer starts, set once by the first note, half a half step at most. Good, Dead on and the glow are judged from it. cents starts there too, but follows the singer along */
  settle(m) {
    this.finding = null; if (m != null) { const first = Math.round(m); this.cents = this.own = m - first; const sung = first; let home = this.home + first - this.notes[0].m; home = 60 + mod(home, 12); const k = home - this.home; this.home = home; for (const n of this.notes) n.m += k; this.oct = 12 * Math.round((sung - this.notes[0].m) / 12); } this.up = null; for (const n of this.notes) n.held = 0;
    if (this.mode === 'roll') this.pos = this.count ? this.from : this.notes[0].t - clamp(Math.round(4 * this.bps), 2, 4); this.found = true;
  }
  /* the arrows by the clef: the whole tune d half steps up or down, in the middle of playing. The tune playing along never comes down onto the pitch the person may still be playing */
  move(d) { this.arrow += d; this.home += d; for (const n of this.notes) { n.m += d; n.held = 0; } this.up = null; }
  /* Keep rolling: the pitch at which the game plays note n along: for a voice an octave or more above the person, so the mic can tell the two apart (see Apart in voice.js). Only once a singer has settled on where the tune goes.
     With a saw it sounds just as in Watch and hear it: out loud the mic hears it too, so there the phone's own notes count */
  sounds(n) { return n.m + this.tone8 - (n.back || 0); }
  along(n) { if (this.by === 'saw') return this.sounds(n); const O = this.over8 + (this.oct || 0), least = this.by === 'say' ? 79 : 62; if (this.up == null) { this.up = 12; const low = Math.min(...this.notes.map(n => n.m)) + O - this.arrow; while (low + this.up < least) this.up += 12; this.up0 = this.up; this.up += 12 * Math.floor(Math.max(0, -this.arrow) / 12); while (low + this.arrow + this.up < least) this.up += 12; } return n.m + this.own + O + this.up; }
  /* how long the tune holds note n, in beats. Before a leap of just that size it lets go early: its tone lies right on the note leaped to, and while it's in the room, that note is cut out of the mic with it */
  hold(n) { if (this.by === 'saw') return n.d; if (n.held) return n.held; this.along(n); const s = this.bps, hides = [1, 2, 3].some(k => { const b = this.notes[n.i + k]; return b && (b.t - n.t - n.d) / s < .5 && [this.up, this.up0].some(u => Math.abs(n.m + u - b.m) < 1.5); }); return n.held = this.by !== 'say' && hides ? Math.max(n.d * .4, n.d - .45 * s) : n.d; }
  /* the tune playing along is soft, and sings out from a note that's hit properly until one is missed. A close one changes nothing, because it may have been its neighbour.
     over = how loud the person comes in, against the tune: it only gets so loud that a quiet singer doesn't drown in it. With headphones on there's no tune in the mic, so then it goes all the way */
  swell(done, over = 9) { for (const n of done) if (n.state !== 'hit') this.lift = SOFT; else if (this.by === 'say' || n.how !== 'close') { const was = this.lift ?? SOFT, to = clamp(was * over / .25, 1, LOUD); this.lift = was > SOFT ? Math.max(was, (was + to) / 2) /* it never sinks while the notes are hit, or it would sound like doing worse */ : 1; } return this.lift ?? SOFT; }
  /* the pitches the speaker is still making now, or was a moment ago: the sound takes a while to get out and back in */
  tones() { if (this.finding || this.by === 'saw') return []; const P = this.pos, a = P - .7 * this.bps, b = P + .1 * this.bps; return [...new Set(this.notes.filter(n => (n.t < b || !n.i) && n.t + this.hold(n) > a).map(n => this.along(n)))]; }
  in(p, n) { const m = this.near(p, n), more = this.by === 'sing' && this.mode === 'wait' ? clamp((n.wait - 3) * .25, 0, 1.2) : 0; return m != null && m - n.m <= n.up + more && n.m - m <= n.down + more; }      // singing at your own pace: after three seconds of trying, the window slowly opens, so nobody gets stuck
  /* the way the pitch travels: flat on each note, then an easy slide that lands on the next one just as it starts */
  way(pos) {
    const N = this.notes; let i = 0; while (i < N.length - 1 && N[i + 1].t <= pos) i++; const a = N[i], b = N[i + 1]; if (!b || pos < a.t || a.m === b.m) return a.m;
    const g = Math.max(Math.min(.5 * this.bps, (b.t - a.t) * .6), b.t - a.t - a.d), u = clamp((pos - b.t + g) / g, 0, 1); return a.m + (b.m - a.m) * u * u * (3 - 2 * u);
  }
  finish(n, how) { n.state = how; n.off = n.at == null ? null : (n.real ?? n.at) * 100; if (how === 'hit') { this.streak++; this.best = Math.max(this.best, this.streak); if (this.by === 'sing') this.cents = clamp(this.cents + clamp(n.at, -.6, .6) * .25, -.6, .6); n.how = this.grade(n); n.dead = n.how === 'dead'; } else this.streak = 0; return n; }
  /* the song follows a singer who drifts (at), but only the pitch really sung (real) can make a letter good, so a glowing letter is always the note it names */
  grade(n) { const o = Math.max(Math.abs(n.real ?? n.at), Math.abs(n.now || 0)); return o <= (n.d / this.bps < .45 ? DEAD + .1 : DEAD) ? 'dead' : o <= SURE ? 'good' : 'close'; }
  /* moves time on by dt seconds. Gives back {m, on, n, off, travel, done}: the pitch now, is it in the window, the note it is for, how far off in half steps, is it sliding toward the note, and notes that were just finished */
  /* deaf: the game is playing a note to the person, so nothing they do counts against them */
  step(dt, deaf = false) {
    if (this.by === 'say') return this.words(dt, deaf);
    if (this.finding) { this.t += dt; const m = this.ear.at(this.t); this.hush = m == null ? (this.hush || 0) + dt : 0; if (this.hush > .3) this.wary = false;      // after Retune, a note still ringing on from before is not the new first note: wait for a quiet moment
      /* a wobbly voice still counts as held: the smoothed pitch says whether it is, the plain one says whether it has come to rest */
      const R = this.raws ||= []; if (deaf || this.wary || m == null) R.length = 0; else { if (R.length && Math.abs(this.ear.raw - R.at(-1).m) > 1.5) R.length = 0; R.push({t: this.t, m: this.ear.raw}); while (R[0].t < this.t - .4) R.shift(); }
      const h = this.finding.hear(this.t, deaf || this.wary || m == null ? null : m), n = this.notes[0]; this.quiet = m == null && !deaf ? this.quiet + dt : 0; this.pos = Math.min(n.t, this.pos + dt * this.bps);      // people slide into a note, so it has to have come to rest, and only its last moment counts
      /* a very wobbly voice never comes to rest, and the ear loses it now and then. After a second and a half of singing, the middle of the last second will do */
      const E = this.easy, voiced = !deaf && !this.wary && this.t - (this.ear.anyAt ?? -9) < .15; if (!voiced) { if (this.hush > .3 || deaf || this.wary) E.length = 0; } else { this.tried += dt; if (E.at(-1)?.t !== this.ear.anyAt) E.push({t: this.ear.anyAt, m: this.ear.any}); }
      while (E.length && E[0].t < this.t - 1) E.shift(); if (this.tried > 1.5 && E.length > 5 && this.t - E[0].t > .6) { const M = E.map(x => x.m), top = Math.max(...M), low = Math.min(...M), half = E.length >> 1, avg = A => A.reduce((s, x) => s + x, 0) / A.length; if (top - low < 3 && Math.abs(avg(M.slice(0, half)) - avg(M.slice(half))) < .9) { this.settle((top + low) / 2 * .5 + avg(M) * .5); return {m: null, on: false, n, early: false, off: null, travel: false, done: [], finding: true, wary: false, full: 1}; } }
      if (h != null) { const P = R, avg = A => A.reduce((s, x) => s + x.m, 0) / A.length, now = avg(P.filter(x => x.t > this.t - .2)), was = avg(P.filter(x => x.t <= this.t - .2)); if (Math.abs(now - was) < .1) this.settle(now); } return {m: null, on: false, n, early: false, off: null, travel: false, done: [], finding: true, wary: this.wary && m != null, full: this.finding?.full || 0}; }
    this.t += dt; const m = this.ear.at(this.t), done = []; let early = false; this.quiet = m == null && !deaf ? this.quiet + dt : 0; let n = null, on = false;
    /* heat: slower at the edge of the window. at = where the pitch settled: the last quarter second counts most, so a slide into the note doesn't spoil it */
    const settle = x => { const o = this.near(this.ear.raw, x) - x.m; const k = Math.min(1, dt / .2), r = o + this.cents - this.own; x.at = x.at == null ? o : x.at + (o - x.at) * k; x.real = x.real == null ? r : x.real + (r - x.real) * k; }, heat = x => { settle(x); x.now = this.by === 'sing' && m != null ? this.near(m, x) - x.m + this.cents - this.own : 0; x.heat += Math.abs(this.near(m, x) - x.m) <= SURE ? dt : dt / 2; if (this.swaying) x.swung += dt; /* at your own pace, a long note in the harder version waits for its wobble too, but only for so long */ if (x.heat >= x.need && !(this.mode === 'wait' && x.wob && x.swung < WOB && x.heat < x.need + 2.5)) done.push(this.finish(x, 'hit')); };
    this.swaying = this.wavy && m != null && !deaf && this.sway.on(this.t);
    if (this.mode === 'wait') {
      n = this.target; const free = this.pos + dt * this.bps;
      if (!n) this.pos = free; else if (free < n.t) this.pos = free;                    // nothing at the line yet: roll on
      else { on = this.in(m, n); if (on) { heat(n); this.stuck = 0; } else if (!deaf) { if (m != null) n.wait += dt; this.stuck += dt; }      // a rest isn't trouble, only a wrong note is
        this.pos = Math.max(this.pos, n.t + n.d * Math.min(1, n.heat / n.need) * .98); }
      if (n) { early = n.t - this.pos > .3; on = !early && this.in(m, n); }
    } else {
      this.pos = this.clock ? Math.max(this.pos, this.clock(this.pos, dt)) : this.pos + dt * this.bps; const late = .6 * this.bps, early = .45 * this.bps, at = this.pos - .12 * this.bps;      // the mic and the ear run about an eighth of a second behind
      if (m != null) { let x = null; for (const y of this.notes) if (!y.state && at > y.t - early && at < y.t + y.d + late && this.in(m, y) && (!x || Math.abs(this.near(m, y) - y.m) < Math.abs(this.near(m, x) - x.m) - .01)) x = y; if (x) { on = true; n = x; heat(x); } }
      for (const x of this.notes) if (!x.state && at >= x.t + x.d + late) done.push(this.finish(x, 'miss'));
      /* still holding a note that already counted is right too, until its bar has gone by */
      if (!on && m != null) { const x = this.notes.find(x => x.state === 'hit' && this.pos > x.t - early && this.pos < x.t + x.d + .15 * this.bps && this.in(m, x)); if (x) { on = true; n = x; settle(x); x.now = 0; if (this.swaying) x.swung += dt; if (this.by === 'sing' && x.how !== 'close' && Math.abs(x.real) > SURE && this.pos < x.t + x.d && Math.abs(this.ear.speed()) < 1.5) { x.how = 'close'; x.dead = false; x.off = x.real * 100; } if (x.how === 'good' && this.grade(x) === 'dead') { x.how = 'dead'; x.dead = true; x.off = x.real * 100; } } }      // it may still settle to dead on
      n ||= this.target;
    }
    if (!this.over && this.pos >= this.end + (this.mode === 'wait' ? .6 : 1) && this.notes.every(x => x.state)) this.over = true;
    const here = this.near(m, n), off = m == null || !n || early ? null : here - n.m; return {m: here, on, n, early, off, travel: off != null && !on && this.ear.speed() * -Math.sign(off) > 1.5, done};
  }
  /* a word was said */
  said() { this.word = true; }
  /* say: each word counts for the open note that's nearest in time */
  words(dt, deaf) {
    this.t += dt; const m = this.ear.at(this.t), done = []; this.quiet = m == null && !deaf ? this.quiet + dt : 0; let word = this.word && !deaf; this.word = false; let n = null; const hit = x => { x.at = 1; x.heat = x.need; this.finish(x, 'hit'); x.how = 'good'; x.dead = false; x.off = null; this.lit = {n: x, from: this.t, till: this.t + .25}; done.push(x); };
    /* 'F sharp' is two beats of the voice. The second one only counts when a note is due right then */
    if (word && this.lit && /[♯♭]/.test(this.lit.n.name) && this.t - this.lit.from < .5) { const x = this.target; if (!x || Math.abs(x.t - this.pos) / this.bps > .15) word = false; }
    if (this.mode === 'wait') { n = this.target; const free = this.pos + dt * this.bps; this.pos = !n || free < n.t ? free : n.t; if (n && word && n.t - this.pos <= .3) { this.pos = Math.max(this.pos, n.t); hit(n); } }
    else { this.pos += dt * this.bps; const at = this.pos - .12 * this.bps, open = this.notes.filter(x => !x.state && at > x.t - .3 * this.bps && at < x.t + Math.min(x.d, .5 * this.bps) + .3 * this.bps); if (word && open.length) hit(open.reduce((a, b) => Math.abs(b.t - at) < Math.abs(a.t - at) ? b : a)); for (const x of this.notes) if (!x.state && at >= x.t + x.d + .3 * this.bps) done.push(this.finish(x, 'miss')); }
    n = this.lit && this.lit.till > this.t ? this.lit.n : this.target; if (!this.over && this.pos >= this.end + (this.mode === 'wait' ? .6 : 1) && this.notes.every(x => x.state)) this.over = true;
    return {m: this.lit?.till > this.t ? n.m : null, on: this.lit?.till > this.t, n, early: !!n && !n.state && n.t - this.pos > .3, off: null, travel: false, done};
  }
  /* how a round went, as a share of 1. Only the notes count, never the timing: 1 for dead on, a bit less for good, less again for close, nothing for a miss. At your own pace a note that took long to find counts for less */
  mark() { return this.notes.reduce((s, n) => s + (n.state !== 'hit' ? 0 : (this.by === 'say' ? 1 : {dead: 1, good: .95, close: .75}[n.how] ?? .75) * (this.mode === 'wait' && n.wait > 2 ? .8 : 1)), 0) / this.notes.length; }
  skip() { if (this.finding) return this.settle(null); const n = this.target; if (n) { this.finish(n, 'skip'); this.pos = Math.max(this.pos, n.t + n.d); this.stuck = 0; } return n; }
  /* how it went, without a word about timing */
  sum() {
    const N = this.notes, hit = N.filter(n => n.state === 'hit'), off = hit.length ? hit.reduce((s, n) => s + n.off, 0) / hit.length : 0;
    /* which step from one note to the next gave the most trouble */
    const two = {}; N.forEach((n, i) => { const a = N[i - 1]; if (!a || a.m === n.m || n.t - a.t - a.d > 1) return; const p = two[a.m + '>' + n.m] ||= {a, b: n, bad: 0, wait: 0, all: 0}; p.all++; p.wait += n.wait; if (n.state !== 'hit') p.bad++; });
    const pain = b => (this.mode === 'wait' ? b.wait + b.bad * 3 : b.bad) / Math.sqrt(b.all), worst = L => L.map(b => ({...b, pain: pain(b)})).sort((a, b) => b.pain - a.pain || b.bad - a.bad)[0], keep = x => x && (x.bad || x.wait / x.all > 1.2) ? x : null;
    const by = {}; for (const n of N) { const b = by[n.m] ||= {m: n.m, n, bad: 0, wait: 0, all: 0}; b.all++; b.wait += n.wait; if (n.state !== 'hit') b.bad++; }
    return {all: N.length, hit: hit.length, dead: hit.filter(n => n.dead).length, solid: hit.filter(n => n.how !== 'close').length, best: this.best, off, long: N.filter(n => n.wob).length, swung: N.filter(n => n.wob && n.swung >= WOB).length, hard: keep(worst(Object.values(by))), pair: keep(worst(Object.values(two)))};
  }
}
/* the words of a song, [beat, syllable], in lines short enough for a phone. A line ends where the text does: at a comma or a full stop, or before it gets too long. A dash at the end means the word goes on */
function verses(words, most = 37) {
  const W = [], lone = i => { const [, w] = words[i], inside = i && /.-$/.test(words[i - 1][1]), next = words[i + 1]?.[1]; if (!/.-$/.test(w) || !next) return w; const real = /^a-$/i.test(w) && !inside && /^(go-|going|been|gwine)/.test(next) || /^eyed/i.test(next) || /^ty-$/i.test(w) && inside && /^nin/i.test(next) || next.replace(/\W/g, '') === w.slice(0, -1); /* a-going, Cotton-eyed, forty-niner, day-day keep their dash */ return real ? w : w.slice(0, -1); };
  /* whole words first, each with its syllables */
  words.forEach(([t], i) => { const inside = i && /.-$/.test(words[i - 1][1]), q = {t, w: lone(i)}; if (inside) W.at(-1).S.push(q); else W.push({S: [q]}); }); for (const w of W) { w.text = w.S.map(q => q.w).join(''); w.n = w.text.length; }
  /* a phrase ends at a comma or a full stop. One that's too long for the screen also ends where a capital letter starts the next line of the song */
  const len = L => L.reduce((a, w) => a + w.n + 1, -1), A = [[]]; for (const w of W) { if (/[,.!?;:]$/.test(A.at(-1).at(-1)?.text)) A.push([]); A.at(-1).push(w); }
  const B = A.flatMap(L => { if (len(L) <= most) return [L]; const out = [[]]; for (const w of L) { if (len(out.at(-1)) > 15 && /^[A-Z]/.test(w.text) && !/^I\b/.test(w.text)) out.push([]); out.at(-1).push(w); } return out; });
  /* short ones stand together, like "In a cavern, in a canyon,", and a word like Oh goes along with what follows. From the end back, so a refrain keeps its own lines */
  const P = []; for (const L of B.reverse()) { const next = P[0], end = L.at(-1).text, both = next && len(L) + 1 + len(next), comma = /,$/.test(end), fresh = next && next.length > 1 && /^[A-Z]/.test(next[0].text) /* a new line of the song, and not just a name */; if (next && (comma && (len(L) <= 6 || !fresh && len(L) <= 17 && both <= 30 || len(next) <= 6 && both <= most) || /!$/.test(end) && len(L) <= 6 && both <= 30)) next.unshift(...L); else P.unshift(L); }
  /* one that's too long for the screen is cut near its middle, best in front of a small word */
  const cut = L => { if (len(L) <= most || L.length < 2) return [L]; let k = 1, best = 1e9; for (let i = 1; i < L.length; i++) { const v = Math.max(len(L.slice(0, i)), len(L.slice(i))) - (/^(where|when|and|that|for|with|if|to|in|on|a|the|of|from)$/i.test(L[i].text) ? 5 : 0) + (/^(a|the|of|to|in|on|my|and|where|with|for|from)$/i.test(L[i - 1].text) ? 9 : 0); if (v < best) { best = v; k = i; } } return [...cut(L.slice(0, k)), ...cut(L.slice(k))]; };
  return P.flatMap(cut).map(L => L.flatMap((w, i) => w.S.map((q, k) => ({t: q.t, w: q.w, gap: i > 0 && k === 0}))));
}
/* a mark as a letter */
const GRADES = [[.97, 'A+'], [.9, 'A'], [.85, 'A−'], [.8, 'B+'], [.75, 'B'], [.7, 'B−'], [.63, 'C+'], [.56, 'C'], [.5, 'C−'], [0, 'D']], letter = x => GRADES.find(g => x >= g[0] - 1e-6)[1];
/* how hard a part is on a saw at full speed, 1 to 10. Three things: how quickly the hand has to move (half steps a second, with the hardest fifth left out; the same note again counts as 1.8, because a saw rings on and has to be stopped), how many notes come in the busiest three seconds, and how wide it is. The first 8 notes of the Canon are a 1 */
function teeth(notes, bpm) {
  const beat = 60 / bpm, move = [], S = notes.map(n => n.s); let busy = 0;
  notes.forEach((n, i) => { const b = notes[i + 1]; if (b && b.t > n.t) move.push((Math.abs(b.s - n.s) || 1.8) / Math.max(.08, (b.t - n.t) * beat)); busy = Math.max(busy, notes.filter(x => x.t >= n.t && (x.t - n.t) * beat < 3).length / 3); });
  move.sort((a, b) => a - b); const quick = move.length ? move[Math.floor((move.length - 1) * .8)] : 0, wide = Math.max(...S) - Math.min(...S);
  return clamp(Math.round(.85 * (1 + 2.2 * Math.log2(Math.max(1, quick / 3)) + 1.2 * Math.log2(Math.max(1, busy / 1.6)) + .12 * Math.max(0, wide - 7))), 1, 10);
}
/* ---------- easier and harder ---------- */
/* easier: the tune's own notes, only fewer. Wherever two notes come too fast after each other, the one that matters less goes: the one off the beat, the shorter one, the one that only repeats or passes by. The last note always stays, and each note lasts until the next one that's left.
   It tries for .38 seconds between notes, then .33, then .28, and takes the first where you can still hear which tune it is: two thirds of its pitches are there, its highest and lowest too (in a tune of more than 7 pitches one of those may go), no note is repeated more than in the tune itself, and half of the notes are left (for .28, a third). null when none will do, or when that changes little */
const strings = N => { let run = 1, most = 1; N.forEach((n, i) => { run = i && n.s === N[i - 1].s ? run + 1 : 1; most = Math.max(most, run); }); return most; };
function easier(N, bar, bpm, tries = [.38, .33, .28], any = false) {
  const sec = 60 / bpm, half = bar % 2 ? 0 : bar / 2, beat = t => { const r = mod(t + .01, bar) - .01, on = x => Math.abs(mod(r + .01, x) - .01) < .02; return Math.abs(r) < .02 ? 3 : half && on(half) ? 2.4 : on(1) ? 1.8 : on(.5) ? .8 : 0; }, S = N.map(n => n.s), hi = Math.max(...S), lo = Math.min(...S), pitches = L => new Set(L.map(n => n.s)).size;
  for (const least of tries) {
    const L = N.map(n => ({n, w: beat(n.t) + Math.min(1.5, n.d * sec / least)})), worth = i => { const a = L[i - 1]?.n.s, b = L[i].n.s, z = L[i + 1]?.n.s; return L[i].w + (b === hi || b === lo ? 1.3 : 0) + (a === b || z === b ? -.9 : (b - a) * (z - b) < 0 ? .6 : 0); };
    for (;;) { let g = least - .004, at = -1; for (let i = 1; i < L.length; i++) { const d = (L[i].n.t - L[i - 1].n.t) * sec; if (d < g) { g = d; at = i; } } if (at < 0) break; const a = at - 1, drop = at === L.length - 1 ? a : worth(a) < worth(at) ? a : at; L.splice(drop, 1); }
    /* a note on a bar line that has room again comes back. If the first note or one on a bar line is still missing, this won't do (the fact checker's rule) */
    for (const n of N) if (beat(n.t) === 3 && !L.some(x => x.n === n)) { const i = L.findIndex(x => x.n.t > n.t), a = L[i < 0 ? L.length - 1 : i - 1], z = i < 0 ? null : L[i]; if ((!a || (n.t - a.n.t) * sec >= least - .004) && (!z || (z.n.t - n.t) * sec >= least - .004)) L.splice(i < 0 ? L.length : i, 0, {n, w: 0}); }
    const stay = new Set(L.map(x => x.n)), out = []; if (N.some((n, i) => (!i || beat(n.t) === 3) && !stay.has(n))) continue; for (const n of N) { const l = out.at(-1); if (stay.has(n)) out.push({...n}); else if (l && n.t - l.t - l.d < .05) l.d = n.t + n.d - l.t; } out.end = N.end;
    if (any) return out; if (out.length > N.length * .85) return null; if (out.length > 3 && out.length >= N.length * (least > .3 ? .5 : .3) && pitches(out) >= Math.max(3, pitches(N) * .65) && [hi, lo].filter(s => !out.some(n => n.s === s)).length <= (pitches(N) > 7 ? 1 : 0) && strings(out) <= Math.max(2, strings(N))) return out;
  } return null;
}
/* for a saw: sheets for a piano or a singer strike the same note again and again, a saw rings on. So the quick notes go, the same note again in one bar becomes one long one, and a note lasts until the next, with only short rests filled. null when that changes nothing */
function flow(N, bar, bpm, join = true) {
  const out = []; for (const n of easier(N, bar, bpm, [.24], true) || N) { const l = out.at(-1), end = l && l.t + l.d; if (join && l && l.s === n.s && n.t - end < .51 && Math.floor(l.t / bar + .01) === Math.floor(n.t / bar + .01)) l.d = n.t + n.d - l.t; else { if (l && n.t - end > .01 && n.t - end < 1.01) l.d = n.t - l.t; out.push({...n}); } }
  out.end = N.end; return out.length > 1 && (out.length < N.length || out.some((n, i) => n.d !== N[i].d)) ? out : null;
}
/* harder: every note as written, and the long ones want a wobble (vibrato). Long: over 1.2 seconds, or much longer than the rest. null when there's none */
function harder(N, bpm) { const sec = 60 / bpm, D = N.map(n => n.d).sort((a, b) => a - b), mid = D[D.length >> 1], out = N.map(n => n.d * sec >= 1.2 || n.d >= mid * 2.5 && n.d * sec >= .8 ? {...n, wob: true} : n); out.end = N.end; return out.some(n => n.wob) ? out : null; }
/* is the pitch swaying? The last .7 seconds without their slope: how far it swings, and how often. 2 to 9 a second counts, which is our guess */
class Sway {
  constructor(least) { this.p = []; this.least = least; }
  hear(t, m) { const P = this.p; if (P.length && (t - P.at(-1).t > .15 || Math.abs(m - P.at(-1).m) > 1.5)) P.length = 0; P.push({t, m}); while (P[0].t < t - .7) P.shift(); }
  on(t) {
    const P = this.p, n = P.length; if (n < 12 || t - P.at(-1).t > .15 || P.at(-1).t - P[0].t < .45) return false; let st = 0, sm = 0, stt = 0, stm = 0; for (const x of P) { const u = x.t - P[0].t; st += u; sm += x.m; stt += u * u; stm += u * x.m; } const k = (n * stm - st * sm) / (n * stt - st * st), b = (sm - k * st) / n, R = P.map(x => x.m - b - k * (x.t - P[0].t)), rms = Math.sqrt(R.reduce((s, r) => s + r * r, 0) / n); if (rms < this.least || rms > 1.2) return false;
    let side = 0, turns = 0; for (const r of R) { const s = r > rms * .4 ? 1 : r < -rms * .4 ? -1 : 0; if (s && s !== side) { if (side) turns++; side = s; } } const rate = turns / 2 / (P.at(-1).t - P[0].t); return rate > 2 && rate < 9;
  }
}
/* a person talking is under this pitch: about 330 Hz */
const TALK = 64, C = {TALK, SOFT, LOUD, easier, flow, harder, Sway, read, homeOf, teeth, pick, spell, moved, tonicOf, loud, both, step, keyOf, sign, write, pieces, trios, ladder, seat, lower, TOP, letter, verses, Pitch, Hold, Run, name: m => NAMES[mod(Math.round(m), 12)], sing: s => SING[mod(s, 12)], clamp};
if (typeof window !== 'undefined') window.SmithCore = C; if (typeof module !== 'undefined') module.exports = C;
})();
