/* player.js: draws the saw player's arm, hand and saw from bend.js, at any bend. f = 0 is the first drawing (tip high, about 45 degrees), 2 the last (tip pushed down). */
const Player = (() => {
const mix = (A, f) => A.length < 3 ? A[0] : A[0].map((a, i) => a * (f - 1) * (f - 2) / 2 - A[1][i] * f * (f - 2) + A[2][i] * f * (f - 1) / 2);      // a smooth curve through the three drawings
const still = new Map(), line = (p, z) => { const L = new Path2D(); L.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) L.lineTo(p[i], p[i + 1]); if (z) L.closePath(); return L; };
const shape = (i, f) => { if (i.p && !i.m && i.p.length === 3) return line(mix(i.p, f), i.z); let L = still.get(i); if (L) return L; if (i.m) { L = new Path2D(); for (const p of i.p) { L.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) L.lineTo(p[k], p[k + 1]); if (i.z) L.closePath(); } } else if (i.p) L = line(i.p[0], i.z);
  else if (i.c) { L = new Path2D(); const [x, y, a, b, t] = i.c; L.ellipse(x, y, a, b, t * Math.PI / 180, 0, 7); } else { const [x, y, w, h, r] = i.q; L = line([x + r, y, x + w - r, y, x + w, y + r, x + w, y + h - r, x + w - r, y + h, x + r, y + h, x, y + h - r, x, y + r], 1); } still.set(i, L); return L; };
/* the part of the drawing that is shown, and how far the bend goes: the lowest note a little under the first drawing, the highest a little past the last */
const SEE = {x: 438, y: 296, w: 500, h: 396}, LOW = -.15, HIGH = 2.3, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
return {
  SEE, f: b => LOW + (HIGH - LOW) * clamp(b, -.06, 1.04),
  /* the curve the hand moves along, drawn just outside the fingers */
  arc: f => { const a = mix(BEND.at.hand, f - .02), b = mix(BEND.at.hand, f + .02), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return {x: (a[0] + b[0]) / 2 + dy / L * 64, y: (a[1] + b[1]) / 2 - dx / L * 64}; },
  hand: f => mix(BEND.at.hand, f), spot: f => mix(BEND.spot, f), edge: f => mix(BEND.shapes.find(i => i.n === 'edge').p, f),
  draw(c, f) { c.lineJoin = c.lineCap = 'round'; for (const i of BEND.shapes) { c.save(); if (i.t) { const [x, y, a, s] = mix(BEND.at[i.t], f); c.translate(x, y); c.rotate(a * Math.PI / 180); c.scale(s, s); } const L = shape(i, f); if (i.f !== 'none') { c.fillStyle = i.f; c.fill(L, 'evenodd'); } if (i.s !== 'none' && i.w) { c.strokeStyle = i.s; c.lineWidth = i.w; c.stroke(L); } c.restore(); } }
};
})();
