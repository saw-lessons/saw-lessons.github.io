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
    this.size(); const {c, h} = this, {run, look} = o, beside = h <= 330 && this.w >= 540, under = !beside && h > 330, box = beside ? {x: Math.round(this.w - Math.min(this.w * .4, (h - 48) * 1.24)), y: 0, w: Math.round(Math.min(this.w * .4, (h - 48) * 1.24)), h} : under ? {x: 0, y: h - Math.round(clamp(h * .37, 140, 270)), w: this.w, h: Math.round(clamp(h * .37, 140, 270))} : null,
      w = beside ? box.x : this.w, wordH = box ? 0 : 38, laneH = under ? box.y : h - wordH, line = Math.round(clamp(w * .27, 88, 190)), ppb = Math.max(62, w / 7, 25 / Math.min(...run.notes.map(n => n.d))), X = b => line + (b - run.pos) * ppb;
    const end = laneH - 20, ms = run.notes.map(n => n.m), top = Math.max(...ms) + 1.6, low = Math.min(...ms) - 1.6, foot = 20, step = (laneH - foot) / (top - low), Y = m => (top - m) * step, bh = clamp(step * 1.7, 22, 40);
    /* the forge: dark steel, a glow where the work happens */
    let g = c.createLinearGradient(0, 0, 0, laneH); g.addColorStop(0, '#15181a'); g.addColorStop(1, '#2b1a17'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    const heat = look?.on ? 1 : .45; g = c.createRadialGradient(line, laneH * .95, 10, line, laneH * .95, laneH * .9); g.addColorStop(0, `rgba(255,122,60,${.5 * heat})`); g.addColorStop(.45, `rgba(179,42,23,${.32 * heat})`); g.addColorStop(1, 'rgba(179,42,23,0)'); c.fillStyle = g; c.fillRect(0, 0, w, laneH);
    /* one thin rail for each note in the tune, named at the left */
    const rails = [...new Map(run.notes.map(n => [n.m, n])).values()], goal = look?.n; for (const n of rails) { const y = Y(n.m), me = goal && goal.m === n.m; c.fillStyle = me ? 'rgba(255,231,163,.5)' : 'rgba(170,180,186,.16)'; c.fillRect(0, y - (me ? 1.5 : .75), w, me ? 3 : 1.5); }
    /* beats */
    for (let b = Math.ceil(run.pos - line / ppb); X(b) < w; b++) { if (b < 0 || b > run.end) continue; const one = b % o.bar === 0; c.fillStyle = one ? 'rgba(221,227,230,.34)' : 'rgba(221,227,230,.12)'; c.fillRect(X(b) - 1, 0, one ? 2 : 1, laneH - foot); }
    /* the floor: a rivet for every beat */
    c.fillStyle = K.rust; c.fillRect(0, laneH - foot, w, foot); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, laneH - 5, w, 5); for (let b = Math.ceil(run.pos - line / ppb) - 1; X(b) < w + 8; b++) { const near = Math.max(0, 1 - Math.abs(b - run.pos) * 3.2), one = ((b % o.bar) + o.bar) % o.bar === 0; c.beginPath(); c.arc(X(b), laneH - foot / 2 - 1, (one ? 5 : 3.2) + near * 4, 0, 7); c.fillStyle = near > .1 ? K.spark : one ? '#e8a08f' : '#7d1d10'; c.fill(); }
    /* the way the pitch travels: a wide soft band to stay inside, with an easy slide from note to note */
    const way = new Path2D(); for (let x = -8; x <= w + 8; x += 5) { const y = Y(run.way(run.pos + (x - line) / ppb)); x < -7 ? way.moveTo(x, y) : way.lineTo(x, y); } c.lineJoin = c.lineCap = 'round'; c.lineWidth = clamp(step * 2.2, bh + 14, 84); c.strokeStyle = 'rgba(255,190,130,.13)'; c.stroke(way); c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,231,163,.5)'; c.setLineDash?.([2, 7]); c.stroke(way); c.setLineDash?.([]);
    /* the name of the note that was just landed, big in the middle and behind the notes, so the chart stays readable */
    if (o.name) { const N = o.name, a = N.age, px = Math.min(end * .44, (w - line) * .4, 170), tall = px * (N.sub ? 1.35 : 1), z = this.calm ? 1 : a < .1 ? .55 + 5.5 * a : a < .2 ? 1.1 - (a - .1) : 1, cx = line + (w - line) * .54;
      /* it goes where the fewest notes will pass while it shows, the middle if it can */
      if (this.nameAt !== N.at) { this.nameAt = N.at; let best = 1e9; for (const f of [.5, .36, .64, .24, .76]) { const y = clamp(end * f, tall / 2 + 4, end - tall / 2 - 4); let s = Math.abs(f - .5) * 20; for (const n of run.notes) { const x0 = X(n.t) - run.bps * ppb * .5, x1 = X(n.t + n.d); if (x1 < cx - px * .5 || x0 > cx + px * .5) continue; s += Math.max(0, Math.min(Y(n.m) + bh / 2, y + tall / 2) - Math.max(Y(n.m) - bh / 2, y - tall / 2)); } if (s < best) { best = s; this.nameY = y; } } }
      c.save(); c.globalAlpha = .85 * clamp((N.life - a) / .45, 0, 1); c.translate(cx, this.nameY - (tall - px) / 2); c.scale(z, z); this.say(N.t, 0, 0, px, N.c); if (N.sub) this.say(N.sub, 0, px * .58, clamp(px * .2, 16, 26), K.text, SMALL, 700); c.restore(); }
    /* the notes */
    for (const n of run.notes) { const x = X(n.t) + 2, bw = Math.max(20, n.d * ppb - 4), y = Y(n.m) - bh / 2; if (x > w || x + bw < 0) continue; const done = n.state === 'hit', gone = n.state === 'miss' || n.state === 'skip', now = goal === n && !n.state && x <= line + 3;
      c.save(); this.bar(x, y, bw, bh); if (gone) { c.fillStyle = K.iron3; c.fill(); c.strokeStyle = '#59636a'; c.lineWidth = 1.5; c.stroke(); } else {
        g = c.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, K.hi); g.addColorStop(.48, K.steel); g.addColorStop(.52, '#98a3a9'); g.addColorStop(1, K.lo); c.fillStyle = g; c.fill(); c.clip(); const f = done ? 1 : Math.min(1, n.heat / n.need); if (f > 0) { g = c.createLinearGradient(0, y, 0, y + bh); const cool = done ? clamp((line - x - bw) / 140, 0, 1) : 0; g.addColorStop(0, cool < .5 ? K.spark : '#ffb070'); g.addColorStop(.6, cool < .5 ? '#ff9d4f' : '#e0562c'); g.addColorStop(1, cool < .5 ? K.hot : K.rust); c.fillStyle = g; c.fillRect(x, y, bw * f, bh); } }
      c.restore(); if (now) { const p = this.calm ? 1 : .6 + .4 * Math.sin(run.t * 7); this.bar(x - 3, y - 3, bw + 6, bh + 6, 6); c.strokeStyle = K.spark; c.globalAlpha = p; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1; }
      this.say(n.label, Math.min(x + bw / 2, x + 17), y + bh / 2 + 1, Math.min(27, bh * .84, n.label.length > 1 ? 21 : 99), gone ? '#8b969d' : K.ink); if (n.low) { c.fillStyle = gone ? '#8b969d' : K.ink; c.beginPath(); c.arc(Math.min(x + bw / 2, x + 17), y + bh - 3.5, 2, 0, 7); c.fill(); } }
    /* the line is a saw blade standing up */
    g = c.createLinearGradient(line - 9, 0, line + 3, 0); g.addColorStop(0, K.hi); g.addColorStop(1, K.lo); c.beginPath(); c.moveTo(line - 9, 0); c.lineTo(line - 1, 0); const tooth = 11; for (let y = 0; y < end; y += tooth) { c.lineTo(line + 5, Math.min(end, y + tooth * .8)); c.lineTo(line - 1, Math.min(end, y + tooth)); } c.lineTo(line - 9, end); c.closePath(); c.globalAlpha = .92; c.fillStyle = g; c.fill(); c.globalAlpha = 1;
    /* names on the rails, at the left edge. Only as many as fit */
    let last = -99; for (const n of rails.sort((a, b) => b.m - a.m)) { const y = Y(n.m), me = goal && goal.m === n.m; if (!me && (y - last < 17 || (goal && Math.abs(Y(goal.m) - y) < 17))) continue; last = y; c.fillStyle = me ? K.spark : 'rgba(21,24,26,.8)'; this.bar(4, y - 9, 24, 18, 3); c.fill(); this.say(n.label, 16, y + 1, n.label.length > 1 ? 15 : 17, me ? K.ink : K.soft); if (n.low) { c.beginPath(); c.fillStyle = me ? K.ink : K.soft; c.arc(16, y + 7.5, 1.4, 0, 7); c.fill(); } }
    /* you */
    const T = this.trail; T.push({p: run.pos, t: run.t, m: look?.m ?? null, on: look?.on}); while (T.length && T[0].t < run.t - 1.6) T.shift();
    c.lineWidth = 4; c.lineCap = 'round'; const back = q => line - (run.t - q.t) * Math.min(46, line / 1.7); for (let i = 1, k = 0, open = null; i <= T.length; i++) { const a = T[i - 1], b = T[i], gap = !b || a.m == null || b.m == null || Math.abs(a.m - b.m) > 2; if (open && (gap || b.on !== open.on || ++k > 14)) { c.globalAlpha = clamp(1 - (run.t - a.t) / 1.6, .05, 1) * .8; c.strokeStyle = open.on ? K.on : K.soft; c.stroke(); open = null; } if (gap) continue; if (!open) { open = b; k = 0; c.beginPath(); c.moveTo(back(a), clamp(Y(a.m), 8, end - 8)); } c.lineTo(back(b), clamp(Y(b.m), 8, end - 8)); } c.globalAlpha = 1;
    let col = K.text; if (look && look.m != null) { const y0 = Y(look.m), y = clamp(y0, 12, end - 12), out = y0 !== y, off = look.off; col = look.on || off == null ? K.on : look.travel ? K.spark : off < 0 ? K.low : K.high;
      if (!look.on && goal && look.m != null) { const gy = Y(goal.m), up = gy < y; c.strokeStyle = col; c.lineWidth = 3; c.setLineDash?.([4, 5]); c.beginPath(); c.moveTo(line, y); c.lineTo(line, gy); c.stroke(); c.setLineDash?.([]); if (Math.abs(gy - y) > 22) { c.beginPath(); c.moveTo(line, gy + (up ? 4 : -4)); c.lineTo(line - 10, gy + (up ? 18 : -18)); c.lineTo(line + 10, gy + (up ? 18 : -18)); c.closePath(); c.fillStyle = col; c.fill(); } }
      if (look.on) { g = c.createRadialGradient(line, y, 2, line, y, 34); g.addColorStop(0, 'rgba(255,231,163,.9)'); g.addColorStop(1, 'rgba(255,122,60,0)'); c.fillStyle = g; c.fillRect(line - 34, y - 34, 68, 68); this.burst(line, y, Math.random() < .7 ? 1 : 0, .8); }
      c.beginPath(); c.arc(line, y, 11, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = K.ink; c.stroke(); if (out) this.say(y0 < y ? '▲' : '▼', line, y, 10, K.ink, SMALL, 700); }
    for (const n of look?.done || []) if (n.state === 'hit') this.burst(line, Y(n.m), n.dead ? 34 : n.how === 'close' ? 9 : 18, n.dead ? 1.25 : 1); c.restore();
    /* the player and the big word */
    if (box) this.player(o, box, goal, look, col, dt); else { c.fillStyle = K.ink; c.fillRect(0, laneH, w, wordH); let px = Math.min(44, wordH * .84); c.font = `800 ${px}px ${BIG}`; const wide = c.measureText(o.word.t).width; if (wide > w - 24) px *= (w - 24) / wide; this.say(o.word.t, w / 2, laneH + wordH / 2 + 1, px, o.word.c || K.text); }
    /* sparks on top of everything */
    for (const s of this.sparks) { s.t += dt; s.vy += 620 * dt; s.x += s.vx * dt; s.y += s.vy * dt; } this.sparks = this.sparks.filter(s => s.t < s.life); c.lineWidth = 2; for (const s of this.sparks) { c.globalAlpha = 1 - s.t / s.life; c.strokeStyle = s.t < s.life * .4 ? K.spark : K.hot; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * .025, s.y - s.vy * .025); c.stroke(); } c.globalAlpha = 1;
    if (o.count) { c.fillStyle = 'rgba(21,24,26,.45)'; c.fillRect(line + 8, 0, w - line - 8, end); this.say(o.count, (w + line) / 2, end / 2, Math.min(150, end * .55), K.spark); }
  }
  /* words in a box, as big as fits, on up to three lines */
  words(t, x, y, w, h, col, most = 44) { const {c} = this, W = t.split(' '); if (!t) return; for (let px = most; ; px -= 2) { c.font = `800 ${px}px ${BIG}`; const L = []; for (const q of W) { const s = L.length ? L.at(-1) + ' ' + q : q; if (L.length && c.measureText(s).width <= w) L[L.length - 1] = s; else L.push(q); } if (px > 18 && (L.length > 3 || L.length * px * 1.02 > h || L.some(l => c.measureText(l).width > w))) continue; L.forEach((l, i) => this.say(l, x, y + (i - (L.length - 1) / 2) * px * 1.02, px, col)); return; } }
  /* our own saw player: the arm, the hand and the saw, bent for the note that's asked for, sliding over to the next one.
     Only rough: every saw is different. It goes by where the note sits between the lowest and the highest note of this saw */
  player(o, box, goal, look, col, dt) {
    const {c} = this, {run, saw} = o, tall = box.w < box.h * 1.5 && box.y === 0, S = Player.SEE, picH = tall ? box.h - 48 : box.h, k = picH / S.h, picW = Math.min(box.w, S.w * k), bend = m => (m - saw.lo) / Math.max(4, saw.hi - saw.lo);
    c.fillStyle = K.iron2; c.fillRect(box.x, box.y, box.w, box.h);
    /* in a rolling tune the hand follows the notes themselves and gets there as they do. When the game waits, it slides over as soon as a note is done */
    const m = run.mode === 'roll' ? run.way(Math.max(0, run.pos)) : goal ? goal.m : run.notes.at(-1).m, to = clamp(bend(m), 0, 1); this.b = this.b == null || this.calm ? to : this.b + (to - this.b) * Math.min(1, dt / (run.mode === 'roll' ? .03 : .11));
    const live = goal && (look?.on || o.mode === 'watch'), along = goal ? clamp(o.mode === 'wait' ? goal.heat / goal.need : (run.pos - goal.t) / goal.d, 0, 1) : 0, soon = goal && run.notes[goal.i + 1];
    this.saw({x: box.x + (tall ? (box.w - picW) / 2 : 0), y: box.y, w: picW, h: picH, k}, this.b, {glow: !!goal, hot: live, stroke: this.calm || !live ? 0 : (goal.i % 2 ? 1 : -1) * (along * 2 - 1), next: soon && soon.m !== goal.m ? bend(soon.m) : null, you: look?.m != null ? bend(look.m) : null, col});
    const tx = tall ? box.x : box.x + picW, tw = tall ? box.w : box.w - picW; c.fillStyle = K.ink; tall ? c.fillRect(tx, picH, tw, 48) : c.fillRect(tx, box.y, tw, box.h); c.fillStyle = K.iron3; box.y ? c.fillRect(0, box.y, box.w, 2) : c.fillRect(box.x, 0, 2, box.h);
    if (tall) this.words(o.word.t, tx + tw / 2, picH + 25, tw - 12, 46, o.word.c || K.text, 40); else { this.words(o.word.t, tx + tw / 2, box.y + (box.h - 26) / 2 + 2, tw - 16, box.h - 40, o.word.c || K.text, clamp(tw * .3, 36, 60)); this.say(o.word.sub || 'Bow at the glow', tx + tw / 2, box.y + box.h - 16, o.word.sub ? 19 : 15, o.word.sub ? K.text : K.soft, SMALL, 700); }
  }
  /* the drawing itself, in the box p. b = how far it's bent, 0 to 1. The dashed curve is the way the hand goes; 45 degrees is where it starts from */
  saw(p, b, {glow, hot, stroke = 0, next, you, col, full, got}) {
    const {c} = this, S = Player.SEE, k = p.k, F = b => Player.f(b), A = b => Player.arc(F(b)); c.save(); c.beginPath(); c.rect(p.x, p.y, p.w, p.h); c.clip(); c.translate(p.x, p.y); c.scale(k, k); c.translate(-S.x, -S.y);
    Player.draw(c, F(b)); const s = Player.spot(F(b));
    if (glow) { const r = hot ? 58 : 46, g = c.createRadialGradient(s[0], s[1], 3, s[0], s[1], r); g.addColorStop(0, hot ? 'rgba(255,231,163,1)' : 'rgba(255,122,60,.95)'); g.addColorStop(.4, 'rgba(255,122,60,.75)'); g.addColorStop(1, 'rgba(255,122,60,0)'); c.fillStyle = g; c.beginPath(); c.arc(s[0], s[1], r, 0, 7); c.fill();
      c.save(); c.translate(s[0], s[1]); c.rotate(-.27); c.translate(6, stroke * 46); const l = 150; c.fillStyle = K.ink; c.fillRect(-8, -l - 6, 25, l * 2 + 12); c.fillStyle = '#f7f3e6'; c.fillRect(-4, -l, 7, l * 2); c.fillStyle = '#8a4a24'; c.fillRect(7, -l, 7, l * 2); c.fillStyle = K.iron3; c.fillRect(-4, -l, 14, 26); c.restore(); }
    /* the curve of the hand */
    c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 24; i++) { const q = A(i / 24); c[i ? 'lineTo' : 'moveTo'](q.x, q.y); } c.lineWidth = 5; c.strokeStyle = K.soft; c.globalAlpha = .75; c.setLineDash?.([1, 13]); c.stroke(); c.setLineDash?.([]); c.globalAlpha = 1;
    { const q = A(0); this.say('45°', q.x + 14, q.y + 2, 32, K.soft, SMALL, 700, 'left'); }
    const dot = (b, r, fill, edge = K.ink, w = 5) => { const q = A(clamp(b, -.04, 1.04)); c.beginPath(); c.arc(q.x, q.y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } c.lineWidth = w; c.strokeStyle = edge; c.stroke(); return q; };
    if (next != null) dot(next, 9, null, K.spark, 4); if (glow) dot(b, 15, null, K.hot, 7); if (got != null) dot(got, 19, null, K.spark, 6); if (you != null) { const q = dot(you, 11, col); if (full) { c.lineWidth = 8; c.strokeStyle = K.hot; c.beginPath(); c.arc(q.x, q.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * full); c.stroke(); } } c.restore();
  }
  /* finding the lowest or the highest note: the same player, big. It shows the bend that's asked for, and follows the sound once there is one. A ring closes round the dot while the note is held. got = the best so far */
  find({m, side, full, got}, t, dt) {
    this.size(); const {c, w, h} = this, S = Player.SEE, k = Math.min(h / S.h, w / S.w), bend = m => (m - 52) / 40, to = m != null ? clamp(bend(m), 0, 1) : side === 'lo' ? .04 : .96; this.b = this.b == null || this.calm ? to : this.b + (to - this.b) * Math.min(1, dt / .14); c.fillStyle = K.iron2; c.fillRect(0, 0, w, h);
    this.saw({x: 0, y: h - S.h * k, w: S.w * k, h: S.h * k, k}, this.b, {glow: true, hot: m != null, stroke: this.calm ? 0 : Math.sin(t * 2.6), you: m != null ? bend(m) : null, got: got != null ? bend(got) : null, col: K.on, full});
  }
}
if (typeof window !== 'undefined') { window.Stage = Stage; window.SmithInk = K; }
})();
