/* draw.js: the picture while you play. Notes are bars of steel. They come in from the right, and the right pitch on your saw heats them up at the line.
   new Stage(canvas).show({run, look, mode, saw, word, ...}) draws one moment. It keeps only sparks and the trail of your pitch */
(() => {
const K = {low: '#7fc8f0', on: '#9be27a', high: '#ff7a3c', hot: '#ff7a3c', spark: '#ffe7a3', rust: '#b32a17', ink: '#15181a', text: '#f1f3f4', soft: '#c3ccd1', steel: '#aab4ba', hi: '#dde3e6', lo: '#7e8a91', iron: '#1d2023', iron2: '#2a2f33', iron3: '#3b4248'};
const BIG = '"Big Shoulders Display","Arial Narrow",Impact,sans-serif', SMALL = 'Barlow,Roboto,"Segoe UI",sans-serif', clamp = (x, a, b) => Math.max(a, Math.min(b, x));
class Stage {
  constructor(canvas, calm) { this.el = canvas; this.c = canvas.getContext('2d'); this.calm = calm; this.fresh(); }
  fresh() { this.sparks = []; this.trail = []; this.pop = 0; this.beatAt = null; }
  size() { const r = this.el.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1); this.w = r.width || 360; this.h = r.height || 480; const W = Math.round(this.w * d), H = Math.round(this.h * d); if (this.el.width !== W || this.el.height !== H) { this.el.width = W; this.el.height = H; } this.c.setTransform(d, 0, 0, d, 0, 0); }
  burst(x, y, n, wild = 1) { if (this.calm) return; for (let i = 0; i < n; i++) { const a = -Math.PI * (.1 + .9 * Math.random()), v = (60 + 220 * Math.random()) * wild; this.sparks.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .35 + .5 * Math.random()}); } if (this.sparks.length > 240) this.sparks.splice(0, this.sparks.length - 240); }
  bar(x, y, w, h, r = 4) { const {c} = this; c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.lineTo(x + w, y + r); c.lineTo(x + w, y + h - r); c.lineTo(x + w - r, y + h); c.lineTo(x + r, y + h); c.lineTo(x, y + h - r); c.lineTo(x, y + r); c.closePath(); }
  say(t, x, y, px, col, font = BIG, w = 800, align = 'center') { const {c} = this; c.font = `${w} ${px}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); }
  show(o, dt) {
    this.size(); const {c, w, h} = this, {run, look} = o, blade = h > 330 ? clamp(h * .24, 92, 150) : 0, wordH = h > 300 ? 50 : 38, laneH = h - blade - wordH, line = Math.round(clamp(w * .27, 88, 190)), ppb = Math.max(62, w / 7, 25 / Math.min(...run.notes.map(n => n.d))), X = b => line + (b - run.pos) * ppb;
    const ms = run.notes.map(n => n.m), top = Math.max(...ms) + 1.6, low = Math.min(...ms) - 1.6, foot = 20, step = (laneH - foot) / (top - low), Y = m => (top - m) * step, bh = clamp(step * 1.7, 22, 40);
    /* the forge: dark steel, a glow where the work happens */
    let g = c.createLinearGradient(0, 0, 0, laneH); g.addColorStop(0, '#15181a'); g.addColorStop(1, '#2b1a17'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const heat = look?.on ? 1 : .45; g = c.createRadialGradient(line, laneH * .95, 10, line, laneH * .95, laneH * .9); g.addColorStop(0, `rgba(255,122,60,${.5 * heat})`); g.addColorStop(.45, `rgba(179,42,23,${.32 * heat})`); g.addColorStop(1, 'rgba(179,42,23,0)'); c.fillStyle = g; c.fillRect(0, 0, w, laneH);
    /* one thin rail for each note in the tune, named at the left */
    const rails = [...new Map(run.notes.map(n => [n.m, n])).values()], goal = look?.n; for (const n of rails) { const y = Y(n.m), me = goal && goal.m === n.m; c.fillStyle = me ? 'rgba(255,231,163,.5)' : 'rgba(170,180,186,.16)'; c.fillRect(0, y - (me ? 1.5 : .75), w, me ? 3 : 1.5); }
    /* beats */
    for (let b = Math.ceil(run.pos - line / ppb); X(b) < w; b++) { if (b < 0 || b > run.end) continue; const one = b % o.bar === 0; c.fillStyle = one ? 'rgba(221,227,230,.34)' : 'rgba(221,227,230,.12)'; c.fillRect(X(b) - 1, 0, one ? 2 : 1, laneH - foot); }
    /* the floor: a rivet for every beat */
    c.fillStyle = K.rust; c.fillRect(0, laneH - foot, w, foot); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, laneH - 5, w, 5); for (let b = Math.ceil(run.pos - line / ppb) - 1; X(b) < w + 8; b++) { const near = Math.max(0, 1 - Math.abs(b - run.pos) * 3.2), one = ((b % o.bar) + o.bar) % o.bar === 0; c.beginPath(); c.arc(X(b), laneH - foot / 2 - 1, (one ? 5 : 3.2) + near * 4, 0, 7); c.fillStyle = near > .1 ? K.spark : one ? '#e8a08f' : '#7d1d10'; c.fill(); }
    /* the notes */
    for (const n of run.notes) { const x = X(n.t) + 2, bw = Math.max(20, n.d * ppb - 4), y = Y(n.m) - bh / 2; if (x > w || x + bw < 0) continue; const done = n.state === 'hit', gone = n.state === 'miss' || n.state === 'skip', now = goal === n && !n.state && x <= line + 3;
      c.save(); this.bar(x, y, bw, bh); if (gone) { c.fillStyle = K.iron3; c.fill(); c.strokeStyle = '#59636a'; c.lineWidth = 1.5; c.stroke(); } else {
        g = c.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, K.hi); g.addColorStop(.48, K.steel); g.addColorStop(.52, '#98a3a9'); g.addColorStop(1, K.lo); c.fillStyle = g; c.fill(); c.clip(); const f = done ? 1 : Math.min(1, n.heat / n.need); if (f > 0) { g = c.createLinearGradient(0, y, 0, y + bh); const cool = done ? clamp((line - x - bw) / 140, 0, 1) : 0; g.addColorStop(0, cool < .5 ? K.spark : '#ffb070'); g.addColorStop(.6, cool < .5 ? '#ff9d4f' : '#e0562c'); g.addColorStop(1, cool < .5 ? K.hot : K.rust); c.fillStyle = g; c.fillRect(x, y, bw * f, bh); } }
      c.restore(); if (now) { const p = this.calm ? 1 : .6 + .4 * Math.sin(run.t * 7); this.bar(x - 3, y - 3, bw + 6, bh + 6, 6); c.strokeStyle = K.spark; c.globalAlpha = p; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1; }
      this.say(n.label, Math.min(x + bw / 2, x + 17), y + bh / 2 + 1, Math.min(27, bh * .84, n.label.length > 1 ? 21 : 99), gone ? '#8b969d' : K.ink); if (n.low) { c.fillStyle = gone ? '#8b969d' : K.ink; c.beginPath(); c.arc(Math.min(x + bw / 2, x + 17), y + bh - 3.5, 2, 0, 7); c.fill(); } }
    /* the line is a saw blade standing up */
    g = c.createLinearGradient(line - 9, 0, line + 3, 0); g.addColorStop(0, K.hi); g.addColorStop(1, K.lo); c.beginPath(); c.moveTo(line - 9, 0); c.lineTo(line - 1, 0); const tooth = 11, end = laneH - foot; for (let y = 0; y < end; y += tooth) { c.lineTo(line + 5, Math.min(end, y + tooth * .8)); c.lineTo(line - 1, Math.min(end, y + tooth)); } c.lineTo(line - 9, end); c.closePath(); c.globalAlpha = .92; c.fillStyle = g; c.fill(); c.globalAlpha = 1;
    /* names on the rails, at the left edge. Only as many as fit */
    let last = -99; for (const n of rails.sort((a, b) => b.m - a.m)) { const y = Y(n.m), me = goal && goal.m === n.m; if (!me && (y - last < 17 || (goal && Math.abs(Y(goal.m) - y) < 17))) continue; last = y; c.fillStyle = me ? K.spark : 'rgba(21,24,26,.8)'; this.bar(4, y - 9, 24, 18, 3); c.fill(); this.say(n.label, 16, y + 1, n.label.length > 1 ? 15 : 17, me ? K.ink : K.soft); if (n.low) { c.beginPath(); c.fillStyle = me ? K.ink : K.soft; c.arc(16, y + 7.5, 1.4, 0, 7); c.fill(); } }
    /* you */
    const T = this.trail; T.push({p: run.pos, t: run.t, m: look?.m ?? null, on: look?.on}); while (T.length && T[0].t < run.t - 1.6) T.shift();
    c.lineWidth = 4; c.lineCap = 'round'; for (let i = 1; i < T.length; i++) { const a = T[i - 1], b = T[i]; if (a.m == null || b.m == null || Math.abs(a.m - b.m) > 2) continue; const back = q => line - (run.t - q.t) * Math.min(46, line / 1.7); c.globalAlpha = clamp(1 - (run.t - b.t) / 1.6, 0, 1) * .8; c.strokeStyle = b.on ? K.on : K.soft; c.beginPath(); c.moveTo(back(a), clamp(Y(a.m), 8, end - 8)); c.lineTo(back(b), clamp(Y(b.m), 8, end - 8)); c.stroke(); } c.globalAlpha = 1;
    let col = K.text; if (look && look.m != null) { const y0 = Y(look.m), y = clamp(y0, 12, end - 12), out = y0 !== y, off = look.off; col = look.on || off == null ? K.on : off < 0 ? K.low : K.high;
      if (!look.on && goal && look.m != null) { const gy = Y(goal.m), up = gy < y; c.strokeStyle = col; c.lineWidth = 3; c.setLineDash?.([4, 5]); c.beginPath(); c.moveTo(line, y); c.lineTo(line, gy); c.stroke(); c.setLineDash?.([]); if (Math.abs(gy - y) > 22) { c.beginPath(); c.moveTo(line, gy + (up ? 4 : -4)); c.lineTo(line - 10, gy + (up ? 18 : -18)); c.lineTo(line + 10, gy + (up ? 18 : -18)); c.closePath(); c.fillStyle = col; c.fill(); } }
      if (look.on) { g = c.createRadialGradient(line, y, 2, line, y, 34); g.addColorStop(0, 'rgba(255,231,163,.9)'); g.addColorStop(1, 'rgba(255,122,60,0)'); c.fillStyle = g; c.fillRect(line - 34, y - 34, 68, 68); this.burst(line, y, Math.random() < .7 ? 1 : 0, .8); }
      c.beginPath(); c.arc(line, y, 11, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = K.ink; c.stroke(); if (out) this.say(y0 < y ? '▲' : '▼', line, y, 10, K.ink, SMALL, 700); }
    for (const n of look?.done || []) if (n.state === 'hit') this.burst(line, Y(n.m), n.dead ? 34 : 18, n.dead ? 1.25 : 1);
    /* the big word */
    const wy = laneH + wordH / 2; c.fillStyle = K.ink; c.fillRect(0, laneH, w, wordH); let px = Math.min(44, wordH * .84); c.font = `800 ${px}px ${BIG}`; const wide = c.measureText(o.word.t).width; if (wide > w - 24) px *= (w - 24) / wide; this.say(o.word.t, w / 2, wy + 1, px, o.word.c || K.text);
    if (blade) this.blade(o, laneH + wordH, blade, goal, look, col);
    /* sparks on top of everything */
    for (const s of this.sparks) { s.t += dt; s.vy += 620 * dt; s.x += s.vx * dt; s.y += s.vy * dt; } this.sparks = this.sparks.filter(s => s.t < s.life); c.lineWidth = 2; for (const s of this.sparks) { c.globalAlpha = 1 - s.t / s.life; c.strokeStyle = s.t < s.life * .4 ? K.spark : K.hot; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * .025, s.y - s.vy * .025); c.stroke(); } c.globalAlpha = 1;
    if (o.count) { c.fillStyle = 'rgba(21,24,26,.45)'; c.fillRect(line + 8, 0, w - line - 8, end); this.say(o.count, (w + line) / 2, end / 2, Math.min(150, end * .55), K.spark); }
  }
  /* finding the lowest or the highest note: the saw, big, with a dot where the sound sits. A ring closes round the dot while the note is held. got = the best so far */
  find({m, side, full, got}, t, dt) {
    this.size(); const {c, w, h} = this, saw = {lo: 50, hi: 98}, n = {m: side === 'lo' ? 57 : 93, i: Math.floor(t / 1.2), t: 0, d: 1, heat: 0, need: 1}; c.fillStyle = K.iron2; c.fillRect(0, 0, w, h);
    const P = this.blade({saw, mode: 'watch', run: {pos: (t / 1.2) % 1}}, 0, h, n, null, K.on, true);
    if (got != null) { const p = P(got); c.strokeStyle = K.spark; c.lineWidth = 5; c.beginPath(); c.arc(p.x, p.y, 15, 0, 7); c.stroke(); }
    if (m != null) { const p = P(m); c.beginPath(); c.arc(p.x, p.y, 13, 0, 7); c.fillStyle = K.on; c.fill(); c.lineWidth = 3; c.strokeStyle = K.ink; c.stroke(); c.lineWidth = 7; c.strokeStyle = K.hot; c.beginPath(); c.arc(p.x, p.y, 23, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (full || 0)); c.stroke(); }
  }
  /* the saw, bent in its S, and about where this note sits on it. Only rough: every blade is different */
  blade(o, y0, h, goal, look, col, big) {
    const {c, w} = this, k = clamp(h / 137, 1, 1.7), L = Math.min(w - 40, 560), x0 = (w - L) / 2, a = y0 + h * .74, rise = h * .42, amp = h * .15; c.fillStyle = K.iron2; c.fillRect(0, y0, w, h); c.fillStyle = K.iron3; c.fillRect(0, y0, w, 2);
    const P = u => { const x = x0 + 34 + (L - 40) * u, y = a - rise * u + amp * Math.sin(2 * Math.PI * u); return {x, y}; }, th = u => (26 - 13 * u) * k, N = 60;
    c.beginPath(); for (let i = 0; i <= N; i++) { const p = P(i / N); c[i ? 'lineTo' : 'moveTo'](p.x, p.y + th(i / N) / 2); } for (let i = N; i >= 0; i--) { const p = P(i / N), y = p.y - th(i / N) / 2; c.lineTo(p.x, y - (i % 2 ? 5 : 0)); } c.closePath(); let g = c.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, K.hi); g.addColorStop(1, '#8f9aa1'); c.fillStyle = g; c.fill(); c.strokeStyle = K.ink; c.lineWidth = 2; c.stroke();
    c.save(); c.translate(x0 + 4 + 20 * k, a + 4); c.rotate(.2); c.scale(k, k); this.bar(-26, -19, 46, 38, 9); c.fillStyle = '#c98a2e'; c.fill(); c.strokeStyle = K.ink; c.lineWidth = 2; c.stroke(); c.fillStyle = K.ink; for (const [x, y] of [[12, -9], [12, 9]]) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); } this.bar(-16, -8, 17, 16, 6); c.fillStyle = K.iron2; c.fill(); c.stroke(); c.restore();
    const {lo, hi} = o.saw, U = m => clamp(.3 + .56 * (m - lo) / Math.max(1, hi - lo), .16, .95);
    if (goal) { const u = U(goal.m), p = P(u), slope = (P(u + .01).y - P(u - .01).y) / (P(u + .01).x - P(u - .01).x), going = look?.on || o.mode === 'watch', /* one stroke of the bow for each note, down then up */ along = clamp(o.mode === 'wait' ? goal.heat / goal.need : (o.run.pos - goal.t) / goal.d, 0, 1), sway = this.calm || !going ? 0 : (goal.i % 2 ? 1 : -1) * (along * 2 - 1) * -12; g = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30); g.addColorStop(0, 'rgba(255,122,60,.95)'); g.addColorStop(1, 'rgba(255,122,60,0)'); c.fillStyle = g; c.fillRect(p.x - 30, p.y - 30, 60, 60);
      c.save(); c.translate(p.x, p.y); c.rotate(Math.atan(slope) + .1); c.translate(0, sway); const bl = h * .35; c.fillStyle = '#f7f3e6'; c.fillRect(-1, -bl, 3, bl * 2); c.fillStyle = '#6b3517'; c.fillRect(3, -bl - 3, 5, bl * 2 + 6); c.fillStyle = K.ink; c.fillRect(-2, -bl - 5, 10, 12); c.restore(); }
    if (look?.m != null) { const p = P(U(look.m)); c.beginPath(); c.arc(p.x, p.y, 7 * k, 0, 7); c.fillStyle = col; c.fill(); c.strokeStyle = K.ink; c.lineWidth = 2.5; c.stroke(); }
    if (goal) this.say('Bow about here', Math.min(P(U(goal.m)).x + (big ? 62 : 16), w - (big ? 122 : 108)), y0 + h - (big ? 16 : 11), big ? 16 : 14, K.soft, SMALL, 700, 'left'); return m => P(U(m));
  }
}
if (typeof window !== 'undefined') { window.Stage = Stage; window.SmithInk = K; }
})();
