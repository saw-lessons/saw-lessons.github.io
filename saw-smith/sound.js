/* sound.js: everything Saw Smith can hear and play. Made on the spot, no sound files. Nothing the mic hears is recorded, saved or sent.
   The beat has no singing tones in it, so the game doesn't take it for a saw when it comes out of the phone's speaker. */
class Forge {
  wake() {
    if (!this.x) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const x = this.x = new A();
      this.out = x.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.connect(x.destination);
      this.noise = x.createBuffer(1, x.sampleRate, x.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      /* a saw sings almost a pure tone, slides into its notes and fades slowly */
      const g = x.createGain(), a = x.createOscillator(), b = x.createOscillator(), bg = x.createGain(), w = x.createOscillator(), wg = x.createGain();
      g.gain.value = 0; bg.gain.value = .14; b.type = 'triangle'; w.frequency.value = 5.4; wg.gain.value = 0; a.connect(g); b.connect(bg).connect(g); w.connect(wg); wg.connect(a.detune); wg.connect(b.detune); const s = x.createGain(); g.connect(s); s.connect(this.out); for (const o of [a, b, w]) o.start();
      this.v = {g: g.gain, f: [a.frequency, b.frequency], w: wg.gain, s: s.gain};
    }
    if (this.x.state !== 'running') this.x.resume?.()?.catch?.(() => {});
  }
  get now() { return this.x ? this.x.currentTime : 0; }
  get late() { return this.x ? Math.min(.3, this.x.outputLatency || this.x.baseLatency || 0) : 0; }
  sing(m, t, len, first, wob) { if (!this.x) return; const {v} = this, hz = 440 * 2 ** ((m - 69) / 12); for (const f of v.f) first ? f.setValueAtTime(hz, t) : f.setTargetAtTime(hz, t, .025); v.g.setTargetAtTime(.3, t, .03); v.w.setTargetAtTime(0, t, .02); if (len > .7) v.w.setTargetAtTime(wob ? 48 : 24, t + (wob ? .2 : .3), .12); v.g.setTargetAtTime(.0001, t + len * .85, Math.min(.15, len * .18)); }
  /* louder or softer, also in the middle of a note */
  swell(to) { if (this.x) this.v.s.setTargetAtTime(to, this.now, .06); }
  hush() { if (!this.x) return; const {v} = this, t = this.now; for (const p of [v.g, v.w, ...v.f]) p.cancelScheduledValues(t); v.g.setTargetAtTime(0, t, .05); }
  /* one note to listen to. Gives back how long the mic should ignore it */
  ping(m) { this.wake(); if (!this.x) return 0; this.hush(); this.sing(m, this.now + .02, .9, true); return 1.35; }
  puff(t, len, type, hz, vol) { const {x} = this, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = hz; f.Q.value = .7; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * .5, len + .02); }
  thud(t, vol) { const {x} = this, o = x.createOscillator(), g = x.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(44, t + .14); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g).connect(this.out); o.start(t); o.stop(t + .3); }
  /* half = half beats since the start. A plain rock beat, not from any song: boom, tick, crack, tick. Threes go boom, crack, crack, and a bar of six is two of those. A count-in is ticks alone. soft = no low drum, because the ear for a voice would hear it */
  beat(half, t, bar, count, soft) { if (!this.x) return; const whole = half % 2 === 0, b = (((half / 2) % bar) + bar) % bar; if (count) { if (whole) this.puff(t, .05, 'highpass', 5000, .5); return; } this.puff(t, .045, 'highpass', 7500, whole ? .2 : .12); if (!whole) return; if (b % (bar % 3 ? 2 : 3) === 0) soft ? this.puff(t, .09, 'bandpass', 700, .8) : this.thud(t, .95); else this.puff(t, .16, 'bandpass', 1900, .75); }
}
/* the mic: plain sound, with the phone's call clean-up switched off, because that wipes out long steady notes */
class Mic {
  static RAW = {echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1};
  /* a voice: the phone may turn itself up, as it does for a call. The other two stay off, because they take a long steady note for noise. Some phones only give silence that way, so there's a second try with the first one on */
  get want() { return this.voice ? {...Mic.RAW, autoGainControl: true, echoCancellation: !!this.plain} : Mic.RAW; }
  /* start() gives '' when it works, 'late' when stop() or another start() came first, or what went wrong in plain words */
  async start(forge, gone) {
    if (this.on) return ''; const my = this.my = {}, drop = s => { s.getTracks().forEach(t => t.stop()); return 'late'; }; const ask = more => navigator.mediaDevices.getUserMedia({audio: {...this.want, ...more}}), BT = /bluetooth|airpods|buds|hands.?free|wireless|\bbt\b/i, OWN = /speakerphone|built.?in|internal|phone|bottom|back mic|front mic/i;
    if (!navigator.mediaDevices?.getUserMedia) return 'This browser can’t use the mic here. Open this page in Chrome.'; try { forge.wake(); } catch { forge.x = null; } if (!forge.x) return 'This browser can’t use sound here.';
    let s; try {
      s = await ask(); if (this.my !== my) return drop(s); const label = s.getAudioTracks()[0]?.label || '';
      if (BT.test(label)) { const own = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'audioinput' && !BT.test(d.label) && OWN.test(d.label)); if (own) { s.getTracks().forEach(t => t.stop()); s = await ask({deviceId: {exact: own.deviceId}}).catch(() => ask()); if (this.my !== my) return drop(s); } }
    } catch (e) { return e.name === 'NotAllowedError' || e.name === 'SecurityError' ? /firefox/i.test(navigator.userAgent) ? 'Tap Play again and pick the one that starts with Allow. If it doesn’t ask, tap Firefox’s three dots, then Settings, Site settings, and allow the mic. Still no? In your phone’s own Settings, tap Apps, Firefox, Permissions, Microphone, Allow.' : 'Tap Play again and pick the one that starts with Allow. If it doesn’t ask, tap the three dots, then Settings, Site settings, Microphone, and allow it.' : e.name === 'NotFoundError' ? 'No mic found here.' : 'The mic didn’t start. Close any other app that uses it, then tap Play again.'; }
    try { this.s = s; this.ear = new SawEar(forge.x.sampleRate); this.throat = new VoiceEar(forge.x.sampleRate); this.apart = new Apart(forge.x.sampleRate); this.a = forge.x.createAnalyser(); this.a.fftSize = this.ear.n; this.buf = new Float32Array(this.ear.n); this.from = forge.x.createMediaStreamSource(s); this.from.connect(this.a); s.getAudioTracks()[0].onended = () => { this.stop(); gone?.(); }; this.on = true; this.mute = 0; this.at = performance.now(); return ''; } catch { this.s = s; this.stop(); return 'The mic didn’t start. Tap Play to try again.'; }
  }
  /* dead = more than a second of nothing at all, not even the hiss every mic has. tones = what the game itself is playing out loud, to be left out. top = nothing over this pitch is a person talking */
  hear(tones, top) { if (!this.on) return null; this.a.getFloatTimeDomainData(this.buf); const t = performance.now(), none = this.buf.every(v => Math.abs(v) < 1e-7); this.mute = none ? this.mute + Math.min(200, t - this.at) : 0; this.at = t; const ear = this.voice ? this.throat : this.ear; return tones?.length ? this.apart.real(ear.tone(this.apart.clean(this.buf, tones)), tones, top) : ear.tone(this.buf); }
  /* what the phone says it really does with the sound */
  get set() { try { return this.s.getAudioTracks()[0].getSettings() || {}; } catch { return {}; } }
  get dead() { return this.on && this.mute > 1200; }
  get level() { return this.throat ? this.throat.level : 0; }
  /* is something singing under the lowest note the ear can follow? Call it right after hear() gave null. The hum of the mains (60, 120, 180 and 50, 100, 150) doesn't count */
  low() {
    const e = this.ear, b = this.buf; if (!this.on || this.voice) return false; let s = 0; for (const v of b) s += v * v; if (Math.sqrt(s / b.length) < .003) return false; const hz = e.rate / e.n; let all = 0, top = 0, at = 0;
    for (let i = Math.floor(40 / hz); i < 1500 / hz; i++) { const p = e.re[i] ** 2 + e.im[i] ** 2; all += p; if (p > top) { top = p; at = i; } } let own = 0; for (let i = at - 2; i <= at + 2; i++) own += e.re[i] ** 2 + e.im[i] ** 2;
    const f = at * hz; return f > 85 && f < 205 && own / all > .6 && ![100, 120, 150, 180].some(h => Math.abs(f - h) < hz * .6);
  }
  stop() { this.my = null; this.on = false; this.s?.getTracks().forEach(t => { t.onended = null; t.stop(); }); try { this.from?.disconnect(); } catch {} this.s = this.a = null; }
}
if (typeof window !== 'undefined') { window.Forge = Forge; window.Mic = Mic; }
