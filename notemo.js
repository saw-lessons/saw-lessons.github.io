/* notemo.js: the Notemometer. A gauge under a looping square that hears the saw through the mic and shows if the note is low, in tune or high.
   It goes by the nearest note, on any clip. It needs no written tune. The sound is measured here and thrown away: nothing is recorded, saved or sent.

   Notemo.slot(el)          put its button in el. Give one to every looping square. Only one gauge is open at a time
   Notemo.at(el, name)      a clip started in the square that el belongs to. An open gauge moves there. A new name starts the tries over
   Notemo.round()           the clip went back to its start: one try is over
   Notemo.playing = () =>   is a clip going? With none, 3 quiet seconds end a try
   Notemo.stop()            mic off
   new SawEar(rate).hear(samples, seconds) is the part that finds the note. It needs no page, so it can be tested on its own */
(() => {
/* ---------- the ear: from sound to a note ---------- */
const LOW = 190, TOP = 3600, NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
class SawEar {
  constructor(rate) {
    this.rate = rate; this.n = rate >= 32000 ? 4096 : rate >= 12000 ? 2048 : 1024;         // about a tenth of a second of sound at a time
    const n = this.n; this.win = Float32Array.from({length: n}, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / n));
    this.cos = Float32Array.from({length: n / 2}, (_, i) => Math.cos(2 * Math.PI * i / n)); this.sin = Float32Array.from({length: n / 2}, (_, i) => -Math.sin(2 * Math.PI * i / n));
    this.re = new Float32Array(n); this.im = new Float32Array(n); this.pow = new Float32Array(n / 2); this.past = []; this.note = null; this.word = ''; this.hold = null; this.held = [];
  }
  fft() {
    const {re, im, n} = this; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) { const half = len >> 1, step = n / len; for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) { const c = this.cos[k * step], s = this.sin[k * step], a = i + k, b = a + half, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  }
  /* the strongest clear tone, or null for quiet, noise and scratch. A saw sings almost one pure tone, so one peak has to hold most of the sound */
  tone(buf) {
    const {n, re, im, pow} = this, hz = this.rate / n; let sum = 0; for (let i = 0; i < n; i++) { const v = buf[i] || 0; sum += v * v; re[i] = v * this.win[i]; im[i] = 0; }
    if (Math.sqrt(sum / n) < .0006) return null; this.fft();
    const a = Math.ceil(LOW / hz), z = Math.min(n / 2 - 3, Math.floor(TOP / hz)), end = Math.min(n / 2 - 1, Math.floor(6000 / hz)); let all = 0, p = a;
    for (let i = a - 2; i <= end; i++) { pow[i] = re[i] * re[i] + im[i] * im[i]; all += pow[i]; } for (let i = a; i <= z; i++) if (pow[i] > pow[p]) p = i;
    if (p <= a || !(pow[p] > pow[p - 1] && pow[p] >= pow[p + 1])) return null;
    const L = Math.log(pow[p - 1] + 1e-20), M = Math.log(pow[p] + 1e-20), R = Math.log(pow[p + 1] + 1e-20), f = (p + .5 * (L - R) / (L - 2 * M + R)) * hz; let own = 0;
    for (const k of [1, 2, 3]) { const at = f * k / hz, w = 2 + at * .02; for (let i = Math.max(a - 2, Math.round(at - w)); i <= Math.min(end, Math.round(at + w)); i++) own += pow[i]; }
    let half = pow[p] / 2, l = p, r = p; while (pow[l] > half) l--; while (pow[r] > half) r++;
    return own / all > .5 && r - l <= 5 + p * .035 ? 69 + 12 * Math.log2(f / 440) : null;
  }
  /* one look at the sound. t = seconds. Gives {live, note, cents, word}: word is '' (nothing clear), 'slide', 'low', 'on' or 'high' */
  hear(buf, t) {
    const m = this.tone(buf), P = this.past; if (m != null) { const last = P.at(-1); if (last && Math.abs(m - last.m) > 3) { this.jumps = (this.jumps || 0) + 1; if (this.jumps < 3) return this.say(t); P.length = 0; } this.jumps = 0; P.push({t, m}); this.seen = t; }
    while (P.length && P[0].t < t - .5) P.shift(); return this.say(t);
  }
  say(t) {
    const P = this.past, none = w => { this.word = w; if (this.hold && (w || t - this.hold.to > .12)) this.drop(); return {word: w, live: w ? P.at(-1).m : null, note: null, up: this.up}; };
    if (!P.length || t - this.seen > .15) { P.length = 0; this.note = null; return none(''); }
    const end = P.at(-1).t; if (end - P[0].t < .22 || P.length < 5) return {word: '', wait: true, live: P.at(-1).m, note: null};
    /* the longest stretch up to now that stays on one note: half a second evens out a wobble, a quarter second is enough in a quick tune */
    let S, fit = null, up = 0; for (const span of [.5, .4, .3, .23]) { const Q = P.filter(p => p.t >= end - span), from = Q[0].t, len = end - from; if (len < span - .1 || len < .19 || Q.length < 5) continue; if (fit) break;
      let W = 0, T = 0, M = 0; const w = Q.map(p => { const x = Math.sin(Math.PI * (p.t - from + .02) / (len + .04)); return x * x; }); Q.forEach((p, i) => { W += w[i]; T += w[i] * p.t; M += w[i] * p.m; }); T /= W; M /= W;      // the middle counts most
      let tt = 0, tm = 0, off = 0; Q.forEach((p, i) => { tt += w[i] * (p.t - T) ** 2; tm += w[i] * (p.t - T) * (p.m - M); }); const slope = tm / tt; Q.forEach((p, i) => off += w[i] * (p.m - M - slope * (p.t - T)) ** 2); off = Math.sqrt(off / W); up = slope;
      const gap = Q.reduce((g, p, i) => i ? Math.max(g, p.t - Q[i - 1].t) : 0, 0); if (gap < .1 && Math.abs(slope) < (span > .45 ? 2.2 : 1.5) && off < (span > .45 ? .95 : .3)) { fit = {len}; S = M; } }
    if (!fit) { this.up = up > 0; this.note = null; return none('slide'); }
    if (this.note == null || Math.abs(S - this.note) > .57) this.note = Math.round(S); const cents = (S - this.note) * 100, was = this.word, edge = was === 'on' ? 23 : 20;
    this.word = Math.abs(cents) <= edge ? 'on' : cents < 0 ? 'low' : 'high';
    if (this.hold && Math.abs(this.hold.m - S) > .7) this.drop(); const h = this.hold ||= {from: t, sum: 0, n: 0, m: S}; const k = fit.len ** 3; h.sum += S * k; h.n += k; h.m = h.sum / h.n; h.to = t;
    return {word: this.word, live: P.at(-1).m, note: this.note, cents, name: NAMES[(this.note % 12 + 12) % 12]};
  }
  /* a note that was held for a moment counts for the try. A passing one does not */
  drop() { const h = this.hold; this.hold = null; if (h && h.to - h.from >= .09) { const n = Math.round(h.m); this.held.push({m: h.m, note: n, cents: (h.m - n) * 100, t: h.to}); } }
  /* the notes held since the last time this was asked */
  take() { this.drop(); return this.held.splice(0); }
}
/* a whole try that sits the same bit off every time: the saw or the clip is just tuned a little differently, and the tune can still be right. Needs 5 held notes */
const allOff = A => { if (!A || A.length < 5) return false; let s = 0, c = 0; for (const x of A) { s += Math.sin(x.cents * Math.PI / 50); c += Math.cos(x.cents * Math.PI / 50); } return Math.hypot(s, c) / A.length > .6 && Math.abs(Math.atan2(s, c) * 50 / Math.PI) > 20; };

/* ---------- the gauge on the page ---------- */
const CSS = `.nmSlot{display:block;margin:8px 0 0}.nmGo{width:100%;min-height:56px;font-size:20px;flex-direction:row;gap:10px}.nmGo svg{width:18px;height:34px;flex:none}
.nm{background:#15181a;color:#f1f3f4;padding:8px;display:grid;grid-template-columns:92px minmax(0,1fr);gap:0 10px;border:3px solid #3b4248}
.nm>svg{width:92px;height:auto;display:block;grid-row:1/3}.nm .nmWord{display:flex;align-items:center;min-height:56px;font:800 46px/.95 var(--display,sans-serif)}.nm .nmWord.sl{font-size:36px;white-space:nowrap}.nm .nmTurn{display:none}@media(orientation:landscape) and (max-height:500px){.nm .nmTurn{display:block}}.nm .nmEnd{grid-column:1/-1;display:flex;align-items:center;gap:10px;margin:6px 0 0}.nm .nmEnd p{flex:1;min-width:0;margin:0}.nm .nmEnd button{flex:none;width:auto;margin:0;min-height:56px;padding:6px 14px}
.nm .nmTries{display:grid;gap:4px;align-content:start}.nm .nmTry{display:grid;grid-template-columns:52px minmax(0,1fr);align-items:center;gap:6px;font-size:14px;font-weight:700;line-height:1.05}.nm .nmTry svg{width:100%;height:34px;display:block;background:#24292d}
.nm p{grid-column:1/-1;margin:6px 0 0;font-size:16px;font-weight:700;line-height:1.25;max-width:none}.nm .nmCmp{grid-column:1/-1;font-size:20px;min-height:1.25em}.nm .nmSmall{font-weight:500;font-size:15px}
.nm .fill{transition:y .09s linear,height .09s linear}.nm.off .fill{opacity:.35}@media(prefers-reduced-motion:reduce){.nm .fill{transition:none}}`;
const COL = {low: '#7fc8f0', on: '#9be27a', high: '#ff7a3c', '': '#7e8a91', slide: '#c3ccd1'}, Y = c => 78 - Math.max(-50, Math.min(50, c)) * 1.28;      // the tube: 50 low at the bottom, 50 high at the top, in tune in the middle
const TUBE = '<rect x="34" y="6" width="28" height="164" rx="14" fill="#24292d" stroke="#7e8a91" stroke-width="3"/><rect x="36" y="52.4" width="24" height="51.2" fill="#3f6b30"/><path d="M66 78h10M66 14h6M66 142h6" stroke="#dde3e6" stroke-width="3"/><rect class="fill" x="40" width="16" y="142" height="30" fill="#7e8a91"/><circle cx="48" cy="180" r="27" fill="#7e8a91" stroke="#dde3e6" stroke-width="3"/><text x="48" y="190" text-anchor="middle" font-family="Barlow,Roboto,sans-serif" font-weight="700" font-size="28" fill="#15181a"></text>';
const ICON = '<svg viewBox="0 0 18 34" aria-hidden="true"><path d="M6 4a3 3 0 0 1 6 0v17a6 6 0 1 1-6 0Z" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M9 10v15" stroke="currentColor" stroke-width="3"/><circle cx="9" cy="26" r="3.4" fill="currentColor"/></svg>';
const make = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const N = {playing: () => false}, S = {slots: [], where: null, on: false, tries: [], name: ''};
const SAY = 'It goes by the nearest piano note, not the song’s or the video’s. Keep headphones on, or it hears the video. Nothing is recorded or sent.', EAR = 'In tune isn’t always the right note. Your ear knows.', SAME = 'All off by the same bit. The tune can still be right.';
let box, word, fill, bulb, letter, tries, cmp, note, ear, ctx, stream, look, buf, timer, begun, lastHeard, lock;
const dress = () => { if (document.getElementById('nm-css')) return; const s = make('style'); s.id = 'nm-css'; s.textContent = CSS; document.head.prepend(s); };
const build = () => { box = make('div', 'nm'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Notemometer');
  box.innerHTML = `<svg viewBox="0 0 92 210" aria-hidden="true">${TUBE}</svg><div class="nmWord"></div><div class="nmTries"></div><p class="nmCmp" role="status"></p><p class="nmTurn">Stand your phone up to see the video too.</p><p class="nmNote" hidden></p><div class="nmEnd"><p class="nmSmall"></p><button class="quiet">Mic off</button></div>`;
  const q = c => box.querySelector(c); word = q('.nmWord'); fill = q('.fill'); bulb = q('circle'); letter = q('text'); tries = q('.nmTries'); cmp = q('.nmCmp'); note = q('.nmNote'); q('.nmSmall').textContent = SAY; q('button').onclick = () => N.stop(); };
const put = el => { S.where?.go && (S.where.go.hidden = false); S.where?.classList.remove('nmOpen'); S.where = el; el.classList.add('nmOpen'); el.go.hidden = true; el.append(box); };
/* what the ear hears, on the thermometer */
const WORD = {low: 'Low', on: 'In tune', high: 'High', '': 'Play a note'};
const face = r => { if (r.wait) return; const w = r.word, c = COL[w]; box.classList.toggle('off', !r.note); word.textContent = w === 'slide' ? r.up ? 'Sliding up' : 'Sliding down' : WORD[w]; word.style.color = w ? c : '#f1f3f4'; word.classList.toggle('sl', w === 'slide'); bulb.setAttribute('fill', c); fill.setAttribute('fill', c); letter.textContent = r.name || '';
  if (r.note != null) { const y = Y((r.live - r.note) * 100); fill.setAttribute('y', y); fill.setAttribute('height', 172 - y); } else if (!w) { fill.setAttribute('y', 142); fill.setAttribute('height', 30); } };
/* a lane for a try: one dot for each held note. In the green is in tune, above it high, under it low */
const lane = (A, name) => { const d = make('div', 'nmTry', ''), n = Math.max(8, A.length), X = i => (i + .5) * 200 / n; d.append(make('span', '', name)); const say = ['on', 'low', 'high'].map(k => A.filter(a => (Math.abs(a.cents) <= 20 ? 'on' : a.cents < 0 ? 'low' : 'high') === k).length);
  const v = make('span'); v.innerHTML = `<svg viewBox="0 0 200 34" preserveAspectRatio="none" role="img" aria-label="${say[0]} in tune, ${say[1]} low, ${say[2]} high"><rect y="11.8" width="200" height="10.4" fill="#3f6b30"/>${A.map((a, i) => { const k = Math.abs(a.cents) <= 20 ? 'on' : a.cents < 0 ? 'low' : 'high'; return `<path d="M${X(i).toFixed(1)} ${(17 - a.cents * .26).toFixed(1)}h.01" stroke="${COL[k]}" stroke-width="9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`; }).join('')}</svg>`; d.append(v.firstChild); return d; };
const draw = () => { const T = S.tries, now = [...(S.now || [])]; tries.replaceChildren(...[[now, 'This time'], [T.at(-1), 'Last time'], [T.at(-2), 'Before']].filter(([A], i) => A && (i === 0 || A.length)).map(([A, n]) => lane(A.slice(-24), n))); const t = allOff(now.length < 5 ? T.at(-1) : now) ? SAME : EAR; if (cmp.textContent !== t) cmp.textContent = t; };
N.round = () => { if (!S.on) return; S.now.push(...ear.take()); if (S.now.length < 2) { draw(); return; } S.tries.push(S.now); if (S.tries.length > 4) S.tries.shift(); S.now = []; draw(); };
const fresh = () => { S.tries = []; S.now = []; ear?.take(); if (box) draw(); };
const tick = () => { if (!S.on) return; look.getFloatTimeDomainData(buf); const t = performance.now() / 1000, r = ear.hear(buf, t); face(r); if (r.word) lastHeard = t; if (ear.held.length) { S.now.push(...ear.held.splice(0)); draw(); }
  if (S.now.length > 1 && t - lastHeard > 3 && !N.playing()) N.round(); if (t - lastHeard > 300) N.stop('It heard nothing for 5 minutes, so the mic is off.'); };
/* the mic: plain sound, with the phone's call clean-up switched off, because that wipes out long steady notes */
const RAW = {echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1}, ask = more => navigator.mediaDevices.getUserMedia({audio: {...RAW, ...more}});
const BT = /bluetooth|airpods|buds|hands.?free|wireless|\bbt\b/i, OWN = /speakerphone|built.?in|internal|phone|bottom|back mic|front mic/i;
const tell = t => { note.textContent = t || ''; note.hidden = !t; };
const stopMic = () => { clearInterval(timer); stream?.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; try { ctx?.close(); } catch {} ctx = look = null; try { lock?.release(); } catch {} lock = null; };
const start = async el => {
  if (!box) build(); if (S.on) { put(el); S.name = el.called?.() || ''; fresh(); return; } const my = begun = {}; put(el); S.name = el.called?.() || ''; fresh(); tell(''); box.classList.add('off'); face({word: ''}); word.textContent = 'Say yes to the mic';
  const A = window.AudioContext || window.webkitAudioContext; if (!navigator.mediaDevices?.getUserMedia || !A) return N.stop('This browser can’t use the mic here.');
  try { ctx = new A(); ctx.resume?.(); } catch { return N.stop('This browser can’t use the mic here.'); }
  let got, extra = ''; try { got = await ask(); if (begun !== my) { got.getTracks().forEach(t => t.stop()); return; }
    const label = got.getAudioTracks()[0]?.label || ''; if (BT.test(label)) { const own = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'audioinput' && !BT.test(d.label) && OWN.test(d.label)); let better = null; if (own) try { got.getTracks().forEach(t => t.stop()); better = await ask({deviceId: {exact: own.deviceId}}); } catch { better = null; }
      if (better) got = better; else { if (own) got = await ask(); extra = 'It hears through your headphones’ mic, which may miss notes. Try headphones with a wire.'; } }
  } catch (e) { if (begun === my) N.stop(e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'Tap Notemometer again and pick Allow. If it doesn’t ask, tap the three dots, then Settings, Site settings, Microphone, and allow it.' : e.name === 'NotFoundError' ? 'No mic found here.' : 'The mic didn’t start. Close any other app that uses it, then tap again.'); return; }
  if (begun !== my) { got.getTracks().forEach(t => t.stop()); return; }
  stream = got; ear = new SawEar(ctx.sampleRate); look = ctx.createAnalyser(); look.fftSize = ear.n; buf = new Float32Array(ear.n); ctx.createMediaStreamSource(stream).connect(look); stream.getAudioTracks()[0].onended = () => N.stop('The mic stopped. Tap to start it again.');
  S.on = true; lastHeard = performance.now() / 1000; tell(extra); face({word: ''}); draw(); clearInterval(timer); timer = setInterval(tick, 33); navigator.wakeLock?.request('screen').then(l => { if (S.on) lock = l; else l.release(); }).catch(() => {});
};
N.stop = why => { begun = null; stopMic(); S.on = false; const w = S.where; S.where = null; if (!w) return; box.remove(); w.classList.remove('nmOpen'); w.go.hidden = false; w.why.textContent = why && typeof why === 'string' ? why : ''; w.why.hidden = !w.why.textContent; };
N.slot = el => { if (el.go) return el; dress(); el.classList.add('nmSlot'); el.go = make('button', 'nmGo'); el.go.innerHTML = ICON + '<span>Notemometer</span>'; el.why = make('p', 'nmWhy'); el.why.hidden = true; el.why.style.cssText = 'margin:6px 0 0;font-weight:700;max-width:none'; el.append(el.go, el.why); el.go.onclick = () => { el.why.hidden = true; if (!box) build(); start(el); N.show?.(el); }; return el; };
N.at = (el, name) => { if (!S.on || !el?.go) return; if (S.where !== el) put(el); else if (S.name === name && S.tries.length) return; S.name = name; fresh(); };
/* the page changed: if the open gauge can't be seen any more, the mic goes off */
N.check = () => { if (S.where?.closest('[hidden]')) N.stop(); };
N.on = () => S.on;
if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', () => { if (document.hidden && (S.on || begun) && S.on) N.stop('The mic went off when you left the page. Tap to start it again.'); }); addEventListener('pagehide', () => N.stop()); window.Notemo = N; window.SawEar = SawEar; }
if (typeof module !== 'undefined') module.exports = {SawEar, allOff};
})();
