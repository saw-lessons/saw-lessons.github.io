/* sound.js: the beat, the saw-like tone and the clock. All made on the spot, no sound files, works with no internet.
   const band = new Band();
   await band.start({bpm, rate, bar, beats, from, countIn, notes, beatOn, tuneOn});   // must begin from a tap
   band.pos()   -> beats since the start (negative during the count-in), counting on past the end of the loop
   band.stop();  band.ping(midi)  one short note;  band.hold(midi) / band.release()  a note for as long as a finger is down
   While playing you can change band.notes, band.beatOn, band.clickOn, band.tuneOn and call band.speed(rate). */
class Band {
  constructor() { this.on = false; this.beatOn = true; this.tuneOn = true; this.clickOn = false; this.clickVol = .25; this.notes = []; this.beats = 16; this.bar = 4; this.rate = 1; this.bpm = 96; }
  async wake() {
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext, x = this.ctx = new A();
      this.out = x.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.connect(x.destination);
      this.drums = x.createGain(); this.drums.gain.value = .8; this.drums.connect(this.out);
      this.noise = x.createBuffer(1, x.sampleRate, x.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.tune = this.voice(); this.finger = this.voice();
    }
    if (this.ctx.state !== 'running') await Promise.race([Promise.resolve(this.ctx.resume()).catch(() => {}), new Promise(r => setTimeout(r, 300))]);      // some phones never answer: carry on without sound
  }
  /* the clock: the sound's own while it runs, else the device's, so the beats roll even on a phone that will not play sound */
  get live() { return !!this.ctx && this.ctx.state === 'running' && !this.stuck; }
  get clk() { return this.dead ? performance.now() / 1000 : this.ctx.currentTime; }
  change(dead) { const b = this.raw(); this.dead = dead; this.b0 = b; this.t0 = this.clk; this.next = Math.max(this.next, Math.ceil(b * 2)); }
  watch() {                                      // a clock that says it runs but stands still counts as stopped
    const c = this.ctx?.currentTime, p = performance.now(); if (c !== this.c0) { this.c0 = c; this.p0 = p; this.stuck = false; } else if (p - this.p0 > 400) this.stuck = true;
    if (this.live === this.dead) this.change(!this.live);
  }
  /* a saw sings almost a pure tone, slides into its notes and fades slowly */
  voice() {
    const x = this.ctx, g = x.createGain(), o = x.createOscillator(), o2 = x.createOscillator(), g2 = x.createGain(), wob = x.createOscillator(), wg = x.createGain();
    g.gain.value = 0; g2.gain.value = .16; o2.type = 'triangle'; wob.frequency.value = 5.4; wg.gain.value = 0;
    o.connect(g); o2.connect(g2).connect(g); wob.connect(wg); wg.connect(o.detune); wg.connect(o2.detune); g.connect(this.out);
    for (const n of [o, o2, wob]) n.start();
    return {g: g.gain, f: [o.frequency, o2.frequency], w: wg.gain};
  }
  sing(v, m, t, len, wobble, first) {
    const hz = 440 * 2 ** ((m - 69) / 12);
    for (const f of v.f) first ? f.setValueAtTime(hz, t) : f.setTargetAtTime(hz, t, .022);
    v.g.setTargetAtTime(.32, t, .025); v.w.setTargetAtTime(0, t, .02);
    if (wobble) v.w.setTargetAtTime(26, t + Math.min(.35, len * .3), .12);
    if (len < Infinity) v.g.setTargetAtTime(.0001, t + len * .82, Math.min(.16, len * .2));
  }
  hush(v) { const t = this.ctx.currentTime; v.g.cancelScheduledValues(t); v.g.setTargetAtTime(0, t, .05); for (const f of v.f) f.cancelScheduledValues(t); v.w.cancelScheduledValues(t); }
  async ping(m, len = .5) { await this.wake(); this.hush(this.finger); this.sing(this.finger, m, this.ctx.currentTime + .005, len, false, true); }
  async hold(m) { await this.wake(); this.hush(this.finger); this.sing(this.finger, m, this.ctx.currentTime + .005, Infinity, false, true); }
  release() { if (this.ctx) this.hush(this.finger); }

  puff(t, len, type, hz, vol, q = 1) { const x = this.ctx, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(this.drums); s.start(t, Math.random() * .5, len + .02); }
  thud(t, from, to, len, vol, type = 'sine') { const x = this.ctx, o = x.createOscillator(), g = x.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len * .5); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(this.drums); o.start(t); o.stop(t + len + .02); }
  /* the click: a short soft knock, a little higher on 1. clickVol goes from 0 to 1 */
  tick(t, one) { if (this.clickVol > .01) this.thud(t, one ? 1180 : 880, one ? 1100 : 820, .05, this.clickVol * (one ? .6 : .42)); }
  /* a plain rock beat: boom on 1 and 3, crack on 2 and 4, a tick on every half. Not taken from any song. */
  hit(half, t, count) {
    const b = half / 2, whole = half % 2 === 0;
    if (whole && (count ? this.clickOn || this.beatOn : this.clickOn)) this.tick(t, b === 0);
    if (count) return;
    if (!this.beatOn) return;
    this.puff(t, .045, 'highpass', 7500, whole ? .22 : .14);
    if (!whole) return;
    if (this.bar % 2 ? b === 0 : b % 2 === 0) { this.thud(t, 150, 44, .28, 1); this.puff(t, .02, 'lowpass', 1800, .5); }
    else { this.puff(t, .17, 'bandpass', 1900, .8, .7); this.thud(t, 210, 160, .09, .5, 'triangle'); this.thud(t, 1320, 1250, .12, .07, 'square'); this.thud(t, 1973, 1900, .1, .05, 'square'); }
  }
  async start(o) {
    try { await this.wake(); } catch { this.ctx = null; } this.stop(); this.dead = !this.live; this.c0 = null; Object.assign(this, o); this.on = true; this.bar = o.bar || 4;
    this.first = (o.from || 0) - (o.countIn ?? 4); this.t0 = this.clk + .08; this.b0 = this.first; this.countEnd = o.from || 0;
    this.next = this.first * 2; this.last = null; this.done = new Set();
    this.timer = setInterval(() => this.plan(), 25); this.plan();
  }
  get spb() { return 60 / (this.bpm * this.rate); }
  time(b) { return this.t0 + (b - this.b0) * this.spb; }
  raw() { return this.b0 + (this.clk - this.t0) / this.spb; }
  /* where the ear is, not where the machine is */
  pos() { return this.raw() - (this.dead ? 0 : Math.min(.3, this.ctx.outputLatency || this.ctx.baseLatency || 0) / this.spb); }
  speed(r) { if (this.on) { const b = this.raw(); this.b0 = b; this.t0 = this.clk; } this.rate = r; }
  plan() {
    this.watch(); const until = this.raw() + .14 / this.spb;
    while (this.next / 2 < until) {
      if (this.dead) { this.next++; continue; }
      const b = this.next / 2, t = Math.max(this.ctx.currentTime, this.time(b)), count = b < this.countEnd;
      if (count || this.beatOn || this.clickOn) this.hit(((this.next % (this.bar * 2)) + this.bar * 2) % (this.bar * 2), t, count);
      if (!count && this.tuneOn) for (const n of this.notes) {
        const p = ((b % this.beats) + this.beats) % this.beats; if (n.t >= p - .001 && n.t < p + .499) this.sing(this.tune, n.m, Math.max(this.ctx.currentTime, this.time(b + n.t - p)), n.d * this.spb, n.v ?? n.d >= 3, false);
      }
      this.next++;
    }
  }
  stop() { clearInterval(this.timer); this.on = false; if (this.ctx) { this.hush(this.tune); this.hush(this.finger); } }
}
