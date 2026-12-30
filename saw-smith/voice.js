/* voice.js: the ear for a voice, sung, hummed or spoken. The Notemometer's ear looks for one pure tone, which is what a saw makes. A voice is many tones at once, so this one looks for the time it takes the sound to repeat itself.
   How loud it is doesn't matter: a phone takes in a soft hum at a hundredth of the level of a shout, and it's still a hum. What counts is how clearly the sound repeats, once the rumble under a voice and the hiss over it are taken out.
   new VoiceEar(rate).tone(samples) gives the pitch (69 is A 440), or null for quiet, noise and hiss. .level = how loud, .clear = how clearly it repeats, 0 to 1. Nothing is kept. */
class VoiceEar {
  constructor(rate) {
    this.rate = rate; this.n = rate >= 32000 ? 4096 : 2048; this.cut = Math.max(1, Math.round(rate / 12000)); this.hz = rate / this.cut; this.len = Math.floor(this.n / this.cut); this.far = Math.ceil(this.hz / 65); this.x = new Float32Array(this.len); this.nsd = new Float32Array(this.far + 2);
    this.up = Math.exp(-2 * Math.PI * 75 / this.hz); this.soft = 1 - Math.exp(-2 * Math.PI * 1300 / this.hz); this.level = 0; this.clear = 0; this.last = null; this.gone = 9; this.same = 0; this.need = .62;      // need = how clear a new note has to be. One that goes on may be less clear
  }
  tone(buf) {
    const {x, cut, len, far, nsd} = this, late = Math.floor(len * .6); this.clear = 0; for (let i = 0; i < len; i++) { let s = 0; for (let k = 0; k < cut; k++) s += buf[i * cut + k] || 0; x[i] = s / cut; }
    /* rumble out under 75 Hz, hiss out over 1300, twice each */
    let a = 0, b = 0, c = 0, d = 0, p = x[0], q = 0; for (let i = 0; i < len; i++) { a = this.up * (a + x[i] - p); p = x[i]; b = this.up * (b + a - q); q = a; c += this.soft * (b - c); d += this.soft * (c - d); x[i] = d; }
    let e = 0; for (let i = late; i < len; i++) e += x[i] * x[i]; this.level = Math.sqrt(e / (len - late)); if (this.level < .00012) return this.lost();      // the newest part of the sound says how loud it is now. Under this there is nothing but the mic itself
    const sq = this.sq ||= new Float64Array(len + 1); for (let i = 0; i < len; i++) sq[i + 1] = sq[i] + x[i] * x[i];
    for (let lag = 1; lag <= far + 1; lag++) { let s = 0; for (let i = 0; i < len - lag; i++) s += x[i] * x[i + lag]; const w = sq[len - lag] + sq[len] - sq[lag]; nsd[lag] = w ? 2 * s / w : 0; }
    let i = 1, top = 0; while (i <= far && nsd[i] > 0) i++; const from = Math.max(2, i), peak = i => nsd[i] > nsd[i - 1] && nsd[i] >= nsd[i + 1]; for (i = from; i <= far; i++) if (peak(i)) top = Math.max(top, nsd[i]); this.clear = Math.max(0, top); if (top < this.need - .14) return this.lost();
    /* every repeat of the repeat is a peak as well, so a shorter time is worth a bit more, or in noise the ear would fall an octave or more */
    let at = 0, best = -9; for (i = from; i <= far; i++) if (peak(i)) { const v = nsd[i] - .06 * Math.log2(i); if (v > best) { best = v; at = i; } }
    const pitch = i => { const a = nsd[i - 1], b = nsd[i], c = nsd[i + 1]; return 69 + 12 * Math.log2(this.hz / (i + .5 * (a - c) / (a - 2 * b + c)) / 440); }; let m = pitch(at); if (m > 84.9) return this.lost();
    /* a note that goes on stays in its octave. Going down to it takes a clearly better repeat, or a jump up a fifth would be held as a note far below */
    if (this.last != null && Math.min(Math.abs(Math.abs(m - this.last) - 12), Math.abs(Math.abs(m - this.last) - 19)) < 1.4) for (i = from; i <= far; i++) if (peak(i) && nsd[i] >= (i > at ? nsd[at] + .05 : top * .75) && Math.abs(pitch(i) - this.last) < 1.4) { m = pitch(i); break; }
    const goes = this.last != null && Math.abs(m - this.last) < 1.2; this.same = goes ? this.same + 1 : 0; this.last = m; this.gone = 0; return top >= this.need || goes && this.same > 1 ? m : null;
  }
  lost() { if (++this.gone > 3) this.last = null; this.same = 0; return null; }
}
/* takes the game's own tune out of what the mic hears, when it comes out of the phone's speaker. Out loud the tune plays an octave or more above the person, and those tones are cut out here before the ear looks. What a small speaker adds of its own lies higher still, so a pitch up there only counts when it's strong. So the game can't score its own tune, and a person under it is still heard.
   clean(samples, tones) gives the samples without the tones (as pitches, 69 is A 440). real(m, tones, gap) gives m, or null when it's only what is left of the tune. gap = how far under the tune a person is sure to be */
class Apart {
  constructor(rate) { this.rate = rate; this.own = this.left = 0; }
  clean(buf, tones) {
    const n = buf.length, y = this.y ||= new Float32Array(n); y.set(buf);
    for (const m of tones) for (const h of [1, 2, 3]) { const f = 440 * 2 ** ((m - 69) / 12) * h; if (h > 1 && f > 5000) break; const w = 2 * Math.PI * f / this.rate, a = Math.sin(w) / 3, c = -2 * Math.cos(w), g = 1 / (1 + a), k = (1 - a) * g; for (let twice = 0; twice < 2; twice++) { let p = 0, q = 0, r = 0, s = 0; for (let i = 0; i < n; i++) { const x = y[i], v = g * (x + c * p + q) - g * c * r - k * s; q = p; p = x; s = r; r = v; y[i] = v; } } }
    /* how loud each is, without the rumble of the room */ const N = n - (n >> 2), up = Math.exp(-2 * Math.PI * 300 / this.rate), loud = b => { let h = 0, p = b[0], s = 0; for (let i = 0; i < n; i++) { h = up * (h + b[i] - p); p = b[i]; if (i >= n - N) s += h * h; } return s; }, all = loud(buf), rest = loud(y); this.left = Math.sqrt(rest / N); this.own = Math.sqrt(Math.max(0, all - rest) / N); return y;
  }
  /* how loud the person is against the game's own tune */
  get over() { return this.own > 1e-6 ? this.left / this.own : 9; }
  real(m, tones, top) { return m != null && tones.length && (this.left < this.own * .006 /* only what the notes leave behind as they slide */ || m > (top ?? Math.min(...tones) - 5) && this.left < this.own * .25) ? null : m; }
}
/* hears when a new word starts: the voice comes in after a gap or a dip. It can't tell which word */
class Talk {
  constructor() { this.peak = 0; this.dip = 9; this.quiet = 9; this.since = 9; }
  hear(dt, m, level) {
    this.since += dt; if (m == null) { this.quiet += dt; this.dip = Math.min(this.dip, level); return false; }
    const gap = this.quiet > .06; this.quiet = 0; this.dip = Math.min(this.dip, level); const start = this.since > .2 && (gap || (this.dip < this.peak * .5 && level > this.dip * 1.7)); this.peak = start ? level : Math.max(level, this.peak * (1 - dt * 1.5)); if (start) this.since = 0; if (start || level >= this.peak) this.dip = level; return start;      // still getting louder is the same word
  }
}
/* what the mic is getting right now, in plain terms. kind: 'quiet', 'sound' (something, but no steady note) or 'note'. bar: how loud, 0 to 1, for the picture. forr: how long it has been this kind, in seconds. It learns how loud the empty room is as it goes */
class Hearing {
  constructor() { this.kind = 'quiet'; this.bar = 0; this.forr = 0; this.room = null; this.note = null; this.noteAt = this.soundAt = -9; this.t = null; }
  hear(t, m, level) {
    const dt = this.t == null ? .03 : Math.min(.2, t - this.t); this.t = t; if (this.room == null) this.room = Math.max(level, .0002); else if (m == null) this.room = Math.max(.0002, this.room + (level - this.room) * Math.min(1, dt / (level < this.room ? .3 : 8)));
    if (m != null) { this.note = m; this.noteAt = t; } if (level > this.room * 2) this.soundAt = t; const kind = t - this.noteAt < .25 ? 'note' : t - this.soundAt < .3 ? 'sound' : 'quiet'; this.forr = kind === this.kind ? this.forr + dt : 0; this.kind = kind;
    const to = Math.max(0, Math.min(1, Math.log10(Math.max(level, 1e-6) / .0002) / 2.4)); this.bar += (to - this.bar) * Math.min(1, dt / (to > this.bar ? .05 : .2)); return this;
  }
}
if (typeof window !== 'undefined') { window.Hearing = Hearing; window.VoiceEar = VoiceEar; window.Talk = Talk; window.Apart = Apart; } if (typeof module !== 'undefined') module.exports = {VoiceEar, Talk, Hearing, Apart};
