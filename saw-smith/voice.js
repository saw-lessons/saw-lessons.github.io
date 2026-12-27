/* voice.js: the ear for a voice. The Notemometer's ear looks for one pure tone, which is what a saw makes. A voice is many tones at once, so this one looks for the time it takes the sound to repeat itself.
   new VoiceEar(rate).tone(samples) gives the pitch (69 is A 440), or null for quiet, noise and hiss. .level = how loud. Nothing is kept. */
class VoiceEar {
  constructor(rate) { this.rate = rate; this.n = rate >= 32000 ? 4096 : 2048; this.cut = Math.max(1, Math.round(rate / 12000)); this.hz = rate / this.cut; this.len = Math.floor(this.n / this.cut); this.x = new Float32Array(this.len); this.far = Math.ceil(this.hz / 65); this.nsd = new Float32Array(this.far + 2); this.level = 0; this.need = .72; }      // need = how even the sound has to be. Talking slides about, so it's lower for that
  tone(buf) {
    const {x, cut, len, far, nsd} = this; let mean = 0; for (let i = 0; i < len; i++) { let s = 0; for (let k = 0; k < cut; k++) s += buf[i * cut + k] || 0; mean += x[i] = s / cut; } mean /= len; let e = 0; for (let i = 0; i < len; i++) { x[i] -= mean; } const late = Math.floor(len * .6); for (let i = late; i < len; i++) e += x[i] * x[i];
    this.level = Math.sqrt(e / (len - late)); if (this.level < .0035) return null;      // the newest part of the sound says how loud it is now
    let top = 0; for (let lag = 1; lag <= far + 1; lag++) { let a = 0, b = 0; for (let i = 0; i < len - lag; i++) { a += x[i] * x[i + lag]; b += x[i] * x[i] + x[i + lag] * x[i + lag]; } nsd[lag] = b ? 2 * a / b : 0; }
    /* the first strong peak after the curve has been below zero. A later one would be an octave too low */
    let i = 1; while (i <= far && nsd[i] > 0) i++; const from = i; for (; i <= far; i++) if (nsd[i] > nsd[i - 1] && nsd[i] >= nsd[i + 1]) top = Math.max(top, nsd[i]); if (top < this.need) return null;
    for (i = Math.max(2, from); i <= far; i++) if (nsd[i] >= top * .88 && nsd[i] > nsd[i - 1] && nsd[i] >= nsd[i + 1]) { const a = nsd[i - 1], b = nsd[i], c = nsd[i + 1], f = this.hz / (i + .5 * (a - c) / (a - 2 * b + c)); return f > 1100 ? null : 69 + 12 * Math.log2(f / 440); }
    return null;
  }
}
/* hears when a new word starts: the voice comes in after a gap or a dip. It can't tell which word */
class Talk {
  constructor() { this.peak = 0; this.dip = 9; this.quiet = 9; this.since = 9; }
  hear(dt, m, level) {
    this.since += dt; if (m == null) { this.quiet += dt; this.dip = Math.min(this.dip, level); return false; }
    const gap = this.quiet > .06; this.quiet = 0; this.dip = Math.min(this.dip, level); const start = this.since > .2 && (gap || (this.dip < this.peak * .5 && level > this.dip * 1.7)); this.peak = start ? level : Math.max(level, this.peak * (1 - dt * 1.5)); if (start) this.since = 0; if (start || level >= this.peak) this.dip = level; return start;      // still getting louder is the same word
  }
}
if (typeof window !== 'undefined') { window.VoiceEar = VoiceEar; window.Talk = Talk; } if (typeof module !== 'undefined') module.exports = {VoiceEar, Talk};
