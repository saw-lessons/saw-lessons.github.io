/* ear.js: hears a hum or a saw through the mic and turns it into notes. Runs on the device; nothing is recorded or sent.
   const ear = new Ear(ctx); await ear.open();   // asks for the mic, so call it from a tap
   ear.hear() -> {m, clear, loud}  m = pitch as a MIDI number with decimals, or null
   Ear.notes(frames, {beats, home, scale, grid, tidy}) -> {notes, home}   frames = [{t, m}] */
class Ear {
  constructor(ctx) { this.ctx = ctx; this.buf = new Float32Array(2048); }
  async open() {
    this.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
    this.src = this.ctx.createMediaStreamSource(this.stream); this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.src.connect(this.an);
  }
  close() { this.stream?.getTracks().forEach(t => t.stop()); this.src?.disconnect(); this.stream = null; }
  hear() { this.an.getFloatTimeDomainData(this.buf); return Ear.pitch(this.buf, this.ctx.sampleRate); }
  /* McLeod's method: slide the sound over itself and find where it matches */
  static pitch(x, rate) {
    const N = x.length, W = N / 2; let e = 0; for (let i = 0; i < N; i++) e += x[i] * x[i];
    const loud = Math.sqrt(e / N); if (loud < .006) return {m: null, clear: 0, loud};
    const lo = Math.floor(rate / 1700), hi = Math.min(W - 1, Math.ceil(rate / 70)), n = new Float32Array(hi + 2);
    for (let k = 0; k <= hi + 1; k++) { let a = 0, m = 0; for (let i = 0; i < W; i++) { const p = x[i], q = x[i + k]; a += p * q; m += p * p + q * q; } n[k] = m ? 2 * a / m : 0; }
    const peaks = []; let k = 1; while (k < hi && n[k] > 0) k++;
    while (k < hi) { while (k < hi && n[k] <= 0) k++; let b = k; while (k < hi && n[k] > 0) { if (n[k] > n[b]) b = k; k++; } if (b >= lo && b < hi && n[b] > .5) peaks.push(b); }
    if (!peaks.length) return {m: null, clear: 0, loud};
    const top = Math.max(...peaks.map(p => n[p])), p = peaks.find(q => n[q] >= top * .9), a = n[p - 1], b = n[p], c = n[p + 1], d = a - 2 * b + c, at = p + (d ? (a - c) / (2 * d) : 0);
    return {m: top > .85 ? 69 + 12 * Math.log2(rate / at / 440) : null, clear: top, loud};
  }
  static notes(frames, {beats = 16, home = 62, scale = 'major', grid = .5, tidy = true} = {}) {
    const S = SongRoll.SCALES[scale], mod = (a, n) => ((a % n) + n) % n, F = frames.filter(f => f.m != null); if (F.length < 4) return {notes: [], home};
    /* people hum between the keys: find how far off, and take it away */
    let s = 0, c = 0; for (const f of F) { s += Math.sin(f.m * 2 * Math.PI); c += Math.cos(f.m * 2 * Math.PI); } const off = Math.atan2(s, c) / (2 * Math.PI);
    /* one steady pitch at a time */
    const runs = []; let r = null;
    for (const f of frames) {
      const m = f.m == null ? null : f.m - off;
      if (r && m != null && Math.abs(m - r.mid) < .62 && f.t - r.end < .35) { r.all.push(m); r.end = f.t; r.mid += (m - r.mid) * .15; }
      else if (m != null) { r = {t: f.t, end: f.t, mid: m, all: [m]}; runs.push(r); }
    }
    let N = runs.filter(q => q.end - q.t > grid * .4).map(q => { const a = [...q.all].sort((x, y) => x - y); return {t: q.t, e: q.end, m: Math.round(a[a.length >> 1])}; });
    const out = [];
    for (const q of N) { const t = Math.round(q.t / grid) * grid, e = Math.max(t + grid, Math.round(q.e / grid) * grid), z = out.at(-1); if (t >= beats) continue; if (z && z.t === t) { if (e - t > z.d) Object.assign(z, {d: e - t, m: q.m}); continue; } if (z && z.t + z.d > t) z.d = t - z.t; out.push({t, d: Math.min(e, beats) - t, m: q.m}); }
    if (!out.length) return {notes: [], home};
    /* a low voice counts: move everything by whole octaves onto the bar */
    const avg = out.reduce((a, n) => a + n.m, 0) / out.length, up = 12 * Math.round((home + 6 - avg) / 12); for (const n of out) n.m += up;
    /* hummed in another key? find the home note that fits best, nearest first */
    const fit = h => out.reduce((a, n) => a + (S.includes(mod(n.m - h, 12)) ? n.d : 0), 0), all = out.reduce((a, n) => a + n.d, 0); let H = home;
    if (fit(home) < all * .8) for (const k of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6]) if (fit(home + k) > fit(H) + .01) H = home + k;
    if (tidy) for (const n of out) if (!S.includes(mod(n.m - H, 12))) n.m += S.includes(mod(n.m - H - 1, 12)) ? -1 : 1;
    return {notes: out, home: H};
  }
}
