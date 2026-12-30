/* read.js: reads the notes off a picture of sheet music, on this device. Nothing is sent. Loaded only when somebody opens a picture or a PDF.
   1. finds the staffs (five even lines), also when the picture is a bit crooked or bent, 2. cuts each one out straight, 3. a small network (read-net.js, trained by us on made-up sheets) says what stands at each spot,
   4. puts it together: clef, key, signs, ties and lengths, and uses the bar lines to check the lengths. */
{
const node = typeof module !== 'undefined', clamp = (x, a, b) => x < a ? a : x > b ? b : x;

/* ---------- the picture ---------- */
/* gray (0 to 255, w by h) to ink, 0 paper to 1 black, with the light evened out */
function inkOf(gray, w, h) {
  const B = Math.max(8, Math.round(Math.min(w, h) / 40)), bw = Math.ceil(w / B) + 1, bh = Math.ceil(h / B) + 1, hi = new Float32Array(bw * bh), hist = new Uint32Array(256);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { hist.fill(0); let n = 0; for (let y = Math.max(0, j * B - B); y < Math.min(h, j * B + B); y += 2) for (let x = Math.max(0, i * B - B); x < Math.min(w, i * B + B); x += 2) { hist[gray[y * w + x]]++; n++; } let k = 255, s = 0; while (k > 0 && (s += hist[k]) < n * .2) k--; hi[j * bw + i] = n ? k : 255; }
  /* a patch with no paper in it (a black edge, a thick beam) takes its light from around it */
  const S = Float32Array.from(hi).sort(), mid = S[S.length >> 1]; const off = new Uint8Array(hi.length); for (let i = 0; i < hi.length; i++) if (hi[i] < mid * .42) { hi[i] = mid; off[i] = 1; }      // the table under the sheet
  const ink = new Float32Array(w * h); for (let y = 0; y < h; y++) { const v = y / B, j = Math.min(bh - 2, v | 0), f = v - j; for (let x = 0; x < w; x++) { const u = x / B, i = Math.min(bw - 2, u | 0), g = u - i, p = j * bw + i, L = (hi[p] * (1 - g) + hi[p + 1] * g) * (1 - f) + (hi[p + bw] * (1 - g) + hi[p + bw + 1] * g) * f; ink[y * w + x] = off[p] || off[p + 1] || off[p + bw] || off[p + bw + 1] ? 0 : clamp(1 - gray[y * w + x] / L, 0, 1); } }
  /* how dark is black here? */
  const H = new Uint32Array(101); let n = 0; for (let i = 0; i < ink.length; i += 3) { const k = Math.round(ink[i] * 100); if (k > 25) { H[k]++; n++; } } let k = 100, s = 0; while (k > 25 && (s += H[k]) < n * .15) k--; const top = Math.max(.3, k / 100); for (let i = 0; i < ink.length; i++) ink[i] = Math.min(1, ink[i] / top); return ink;
}
/* the distance between two staff lines: the most common black + white run, top to bottom */
function pitchOf(ink, w, h) {
  const H = new Float32Array(200), T = new Float32Array(60); for (let x = 2; x < w; x += Math.max(1, w >> 9)) { let last = -1, run = 0; for (let y = 0; y < h; y++) { const b = ink[y * w + x] > .5; if (b) { if (!run) { if (last >= 0 && y - last < 200) H[y - last]++; last = y; } run++; } else { if (run && run < 60) T[run]++; if (run > 30) last = -1; run = 0; } } }
  /* beams and text have an even beat too, so a few guesses go on to the next test */
  const V = [...H.keys()].map(k => k < 5 || k > 198 ? 0 : H[k - 1] * .6 + H[k] + H[k + 1] * .6), out = []; while (out.length < 5) { let k = 0; for (let i = 0; i < 200; i++) if (V[i] > V[k]) k = i; if (V[k] < 30 || out.length && V[k] < V.first * .08) break; V.first ||= V[k]; let a = 0, b = 0; for (let i = k - 1; i <= k + 1; i++) { a += H[i] * i; b += H[i]; } out.push(a / b); for (let i = k - 1; i <= k + 1; i++) V[i] = 0; } return out;
}
/* turns by a small angle, as a shift of each column and each row: fine for a few degrees */
function turn(ink, w, h, slope) { const o = new Float32Array(w * h), c = w / 2, d = h / 2, k = 1 / Math.sqrt(1 + slope * slope); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = c + (x - c - (y - d) * slope) * k, Y = d + (y - d + (x - c) * slope) * k, i = X | 0, j = Y | 0; if (X < 0 || Y < 0 || i >= w - 1 || j >= h - 1) continue; const f = X - i, g = Y - j, p = j * w + i; o[y * w + x] = (ink[p] * (1 - f) + ink[p + 1] * f) * (1 - g) + (ink[p + w] * (1 - f) + ink[p + w + 1] * f) * g; } return o; }
function slopeOf(ink, w, h, P) {
  /* only thin level strokes count: dark here, light a bit above or below */
  const q = Math.max(1, Math.round(P / 6)), W = Math.floor(w / 4), pts = []; for (let i = 0; i < W; i++) { const x = i * 4; for (let y = q; y < h - q; y++) { const v = ink[y * w + x]; if (v > .5 && ink[(y - 1) * w + x] <= v && ink[(y + 1) * w + x] < v && ink[(y - q) * w + x] < .6 * v + .1 | ink[(y + q) * w + x] < .6 * v + .1) pts.push(x - w / 2, y); } }
  const N = pts.length / 2, step = Math.max(1, Math.floor(N / 60000)); const score = s => { const b = new Float32Array(h * 2 + 4); for (let i = 0; i < N; i += step) { const y = pts[i * 2 + 1] - pts[i * 2] * s + h / 2; if (y >= 0 && y < b.length - 1) { b[y | 0]++; } } let r = 0; for (const v of b) r += v * v; return r; };
  let best = 0, top = -1; for (let s = -.2; s <= .2001; s += .004) { const v = score(s); if (v > top) { top = v; best = s; } } for (const d of [.002, .001, .0005]) for (const s of [best - d, best + d]) { const v = score(s); if (v > top) { top = v; best = s; } } return best;
}
/* smaller by a whole number and a bit, each new spot the mean of what it covers */
function shrink(ink, w, h, k) { const W = Math.floor(w / k), H = Math.floor(h / k), t = new Float32Array(W * h), o = new Float32Array(W * H); for (let x = 0; x < W; x++) { const a = x * k, z = a + k, i0 = a | 0, i1 = Math.min(w - 1, Math.ceil(z) - 1); for (let y = 0; y < h; y++) { let s = 0; for (let i = i0; i <= i1; i++) s += ink[y * w + i] * (Math.min(z, i + 1) - Math.max(a, i)); t[y * W + x] = s / k; } } for (let y = 0; y < H; y++) { const a = y * k, z = a + k, i0 = a | 0, i1 = Math.min(h - 1, Math.ceil(z) - 1); for (let x = 0; x < W; x++) { let s = 0; for (let i = i0; i <= i1; i++) s += t[i * W + x] * (Math.min(z, i + 1) - Math.max(a, i)); o[y * W + x] = s / k; } } return {ink: o, w: W, h: H}; }

/* ---------- the staffs ---------- */
/* every staff as {x0, x1, at(x): y of the top line, p: line distance} */
/* keeps only what runs level for a while: staff lines, and a few beams */
function level(ink, w, h, P) { const L = Math.round(P * 1.6), q = Math.max(2, Math.round(P * .32)), lev = new Float32Array(w * h); for (let y = 1; y < h - 1; y++) { let run = 0, hole = 0; const dark = x => { const v = ink[y * w + x]; return v > .12 && v + Math.max(ink[(y - 1) * w + x], ink[(y + 1) * w + x]) > .36; }; for (let x = 0; x <= w; x++) { if (x < w && dark(x)) { run += 1 + hole; hole = 0; } else if (x < w && run && hole < 2) hole++; else { x -= hole; hole = 0; if (run >= L) for (let i = x - run; i < x; i++) { const a = y >= q ? ink[(y - q) * w + i] : 0, b = y < h - q ? ink[(y + q) * w + i] : 0; if (a < .6 && b < .6) { const v = ink[y * w + i], n = Math.max(ink[(y - 1) * w + i], ink[(y + 1) * w + i]); lev[y * w + i] = Math.min(1, 1.6 * (v + n)) * (v >= n ? 1 : .8); } } run = 0; } } } return lev; }
/* the line distance again, from level strokes only: the shift at which the lines fall on each other four times over */
function pitchBy(ink, lev, w, h, P) { let best = P, top = -1; const cols = []; for (let x = 0; x < w; x += Math.max(4, w >> 7)) cols.push(x); for (let p = P * .92; p <= P * 1.08; p += .05) { let s = 0; for (const x of cols) for (let y = 0; y < h - 4 * p - 2; y++) { const a = lev[y * w + x]; if (a < .3) continue; let m = a; for (let k = 1; k < 5 && m > .1; k++) { const Y = y + k * p, j = Y | 0, f = Y - j; m = Math.min(m, lev[j * w + x] * (1 - f) + lev[(j + 1) * w + x] * f); } if (m <= .1) continue; let g = 0; for (let k = -1; k < 5; k++) { const j = Math.round(y + (k + .5) * p); if (j >= 0 && j < h) g += ink[j * w + x]; } s += Math.max(0, m - g / 6 * 2); } if (s > top) { top = s; best = p; } } return [best, top / cols.length]; }
function staffs(ink, lev, w, h, P) {
  const BW = Math.max(3, Math.round(P * 2)), n = Math.floor(w / BW), col = new Float32Array(n * h); for (let b = 0; b < n; b++) for (let y = 0; y < h; y++) { let s = 0; for (let x = b * BW; x < (b + 1) * BW; x++) s += lev[y * w + x]; col[b * h + y] = s / BW; }
  const at = (b, y) => { const j = Math.floor(y), f = y - j; if (j < 0 || j >= h - 1) return 0; return col[b * h + j] * (1 - f) + col[b * h + j + 1] * f; }, line = (b, y) => Math.max(at(b, y - .6), at(b, y), at(b, y + .6));
  /* how much five lines from y down look like a staff */
  const comb = (b, y, p) => { let s = 0, low = 9; for (let k = 0; k < 5; k++) { const v = Math.min(.8, line(b, y + k * p)); s += v; low = Math.min(low, v); } let g = 0; for (let k = 0; k < 4; k++) g += at(b, y + (k + .5) * p); return s / 5 + low * .5 - g / 4 * .8 - (line(b, y - p) + line(b, y + 5 * p)) * .25; };
  const used = new Uint8Array(n * h), out = [], cand = []; for (let b = 0; b < n; b++) for (let y = 1; y < h - 4 * P - 1; y++) { const s = comb(b, y, P); if (s > .3) cand.push([s, b, y]); } cand.sort((a, b) => b[0] - a[0]);
  for (const [s0, b0, y0] of cand) {
    if (used[b0 * h + y0]) continue; let p = P, y = y0, top = s0; for (const dp of [-.04, -.02, 0, .02, .04]) for (let d = -1; d <= 1; d += .5) { const s = comb(b0, y0 + d, P * (1 + dp)); if (s > top) { top = s; p = P * (1 + dp); y = y0 + d; } }
    const path = new Map([[b0, [y, p, top]]]); for (const dir of [-1, 1]) { let yy = y, pp = p, v = 0, miss = 0; for (let b = b0 + dir; b >= 0 && b < n && miss < 7; b += dir) { let best = -9, by = yy, bp = pp; const R = P * (.22 + .08 * miss); for (let d = -R; d <= R; d += .5) for (const dp of [-.015, 0, .015]) { const q = clamp(pp * (1 + dp), P * .8, P * 1.2), s = comb(b, yy + v + d, q) - Math.abs(d) / P * .25; if (s > best) { best = s; by = yy + v + d; bp = q; } } if (best > .2) { v = clamp(v * .6 + (by - yy) * .4, -P * .3, P * .3); yy = by; pp = pp * .7 + bp * .3; path.set(b, [yy, pp, best]); miss = 0; } else { yy += v; miss++; } } }
    const B = [...path.keys()].sort((a, b) => a - b); for (const b of B) { const [yy, pp] = path.get(b); for (let q = Math.max(0, Math.round(yy - pp * 4)); q < Math.min(h, yy + pp * 4.6); q++) used[b * h + q] = 1; } const good = B.filter(b => path.get(b)[2] > .3).length; if (B.length < 5 || good < B.length * .5) continue;
    out.push({B, path});
  }
  /* smooth, and find where the lines begin and end */
  return out.map(({B, path}) => {
    const med = (i, k, r) => { const v = B.slice(Math.max(0, i - r), i + r + 1).map(b => path.get(b)[k]).sort((a, b) => a - b); return v[v.length >> 1]; }, xs = B.map(b => (b + .5) * BW), ps = B.map((_, i) => med(i, 1, 6));
    let ys = B.map((b, i) => { /* a straight line through the neighbours */ let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; for (let j = Math.max(0, i - 3); j <= Math.min(B.length - 1, i + 3); j++) { const W = path.get(B[j])[2] + .05, x = xs[j] - xs[i], y = path.get(B[j])[0]; n += W; sx += W * x; sy += W * y; sxx += W * x * x; sxy += W * x * y; } const d = n * sxx - sx * sx; return d > 1e-6 ? (sy * sxx - sx * sxy) / d : sy / n; });
    const seg = x => { let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++; const j = Math.min(xs.length - 1, i + 1), f = j === i ? 0 : (x - xs[i]) / (xs[j] - xs[i]); return [i, j, f]; }, top = x => { const [i, j, f] = seg(x); return ys[i] + (ys[j] - ys[i]) * f; }, gap = x => { const [i, j, f] = seg(clamp(x, xs[0], xs.at(-1))); return ps[i] + (ps[j] - ps[i]) * f; };
    const on = x => { const y = top(x), p = gap(x); let s = 0; for (let k = 0; k < 5; k++) { const c = Math.round(y + k * p); let v = 0; for (let q = -1; q <= 1; q++) if (c + q >= 0 && c + q < h - 1) v = Math.max(v, ink[(c + q) * w + x] + ink[(c + q + 1) * w + x]); if (v > .36) s++; } return s >= 4; };
    let x0 = Math.round(xs[0]), x1 = Math.round(xs.at(-1)), gapN = 0, x; for (x = x0; x >= 0 && gapN < P * .7; x--) if (on(x)) { x0 = x; gapN = 0; } else gapN++; gapN = 0; for (x = x1; x < w && gapN < P * .7; x++) if (on(x)) { x1 = x; gapN = 0; } else gapN++;
    let full = 0; for (x = x0; x <= x1; x++) if (on(x)) full++; return {x0, x1, top, gap, full: full / (x1 - x0 + 1), y: top((x0 + x1) / 2), p: ps.reduce((a, b) => a + b, 0) / ps.length};
  }).filter(s => s.x1 - s.x0 > P * 9 && s.full > .55).sort((a, b) => b.x1 - b.x0 - a.x1 + a.x0).reduce((K, s) => { /* the longest ones win: ledger lines over a staff can look like a short one */ if (!K.some(k => { const a = Math.max(k.x0, s.x0), z = Math.min(k.x1, s.x1), x = (a + z) / 2; return z > a && Math.abs(k.top(x) - s.top(x)) < P * 5.6; })) K.push(s); return K; }, []).sort((a, b) => a.y - b.y);
}
/* a soloist's staff over a piano part is often printed smaller. What's left of the page is looked through again for staffs of another size, as long as the ones already found */
function others(ink, w, h, P, S) {
  if (!S.length) return S; const rest = Float32Array.from(ink); for (const s of S) for (let x = 0; x < w; x++) { const X = clamp(x, s.x0, s.x1), y = s.top(X), a = Math.max(0, Math.round(y - s.p * .7)), z = Math.min(h, Math.round(y + s.p * 4.7)); for (let q = a; q < z; q++) rest[q * w + x] = 0; }
  const wide = S.map(s => s.x1 - s.x0).sort((a, b) => a - b)[S.length >> 1]; let best = null; for (const k of [.64, .72, .8, .88, 1.14, 1.26]) { const lev = level(rest, w, h, P * k), [p, v] = pitchBy(rest, lev, w, h, P * k); if (Read.log) Read.log('other', (P * k).toFixed(1), p.toFixed(2), v.toFixed(3)); if (v > .05 && (!best || v > best.v)) best = {v, p, lev}; } if (!best) return S;
  const more = staffs(rest, best.lev, w, h, best.p).filter(s => s.x1 - s.x0 > wide * .55 && s.full > .6 && !S.some(k => Math.abs(k.y - s.y) < P * 4)); return [...S, ...more].sort((a, b) => a.y - b.y);
}
/* one staff cut out straight: 128 rows, 8 to a space, the top line on row 48 */
const ROWS = 128, UP = 48, PAD = 12;
function strip(ink, w, h, s) { const k = s.p / 8, W = Math.ceil((s.x1 - s.x0) / k) + PAD * 2, o = new Float32Array(ROWS * W), sub = Math.max(1, Math.round(k)); for (let u = 0; u < W; u++) { for (let a = 0; a < sub; a++) { const X = s.x0 + (u - PAD + (a + .5) / sub) * k - .5, i = Math.floor(X), f = X - i; if (i < 0 || i >= w - 1) continue; const y0 = s.top(X), g = s.gap(X) / 8; for (let v = 0; v < ROWS; v++) for (let c = 0; c < sub; c++) { const Y = y0 + (v - UP + (c + .5) / sub - .5) * g, j = Math.floor(Y), q = Y - j; if (j < 0 || j >= h - 1) continue; const p = j * w + i; o[v * W + u] += ((ink[p] * (1 - f) + ink[p + 1] * f) * (1 - q) + (ink[p + w] * (1 - f) + ink[p + w + 1] * f) * q) / (sub * sub); } } } return {d: o, w: W, k}; }
/* staffs joined at the left by a line belong together: a piano's two hands, a choir */
function groups(ink, w, h, S) { const G = []; S.forEach((s, i) => { const a = S[i - 1]; let joined = false; if (a && Math.abs(a.x0 - s.x0) < s.p * 3 && s.y - a.y < s.p * 26) { for (let x = Math.round(Math.min(a.x0, s.x0) - s.p * .6); x <= Math.max(a.x0, s.x0) + s.p * 2.6 && !joined; x++) { let n = 0, d = 0; for (let y = Math.round(a.top(x) + a.p * 4.2); y < s.top(x) - s.p * .2; y++) { n++; let v = 0; for (let q = -1; q <= 1; q++) if (x + q >= 0 && x + q < w && y >= 0 && y < h) v = Math.max(v, ink[y * w + x + q]); if (v > .35) d++; } if (n > 3 && d > n * .8) joined = true; } } if (joined) G.at(-1).push(s); else G.push([s]); });
  /* where the joining line has faded: pieces that together make a line of music like most others on the page, just as far apart */
  const n = {}; for (const g of G) n[g.length] = (n[g.length] || 0) + g.length; const usual = +Object.keys(n).sort((a, b) => n[b] - n[a])[0], step = (g, i) => (g[i].y - g[i - 1].y) / g[i].p; if (usual < 2) return G;
  const like = G.filter(g => g.length === usual), gap = Array.from({length: usual}, (_, i) => i ? Math.max(...like.map(g => step(g, i))) : 0), out = []; for (let i = 0; i < G.length; i++) { let j = i, m = [...G[i]]; while (m.length < usual && j + 1 < G.length && G[j + 1].length < usual) m.push(...G[++j]); if (j > i && m.length === usual && m.every((_, q) => !q || step(m, q) < gap[q] * 1.3)) { out.push(m); i = j; } else out.push(G[i]); } return out; }

/* a small picture made bigger, smoothly: lines thinner than a dot are hard to follow, and whole staffs would be passed over */
const GROW = 8.8, TINY = 7.4;      // dots between two lines. Under the second, lines of music may still get lost, so the page says so
function grow(ink, w, h, k) { const W = Math.round(w * k), H = Math.round(h * k), at = (n, N, k) => { const I = new Int32Array(N * 4), F = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const x = (i + .5) / k - .5, a = Math.floor(x), t = x - a, q = [((2 - t) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2, ((4 - 3 * t) * t + 1) * t / 2, (t - 1) * t * t / 2]; for (let j = 0; j < 4; j++) { I[i * 4 + j] = clamp(a - 1 + j, 0, n - 1); F[i * 4 + j] = q[j]; } } return [I, F]; }, [X, Fx] = at(w, W, k), [Y, Fy] = at(h, H, k), mid = new Float32Array(W * h), out = new Float32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0, j = 0; x < W; x++) { let s = 0; for (let e = j + 4; j < e; j++) s += ink[y * w + X[j]] * Fx[j]; mid[y * W + x] = s; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let j = y * 4, e = j + 4; j < e; j++) s += mid[Y[j] * W + x] * Fy[j]; out[y * W + x] = clamp(s, 0, 1); } return {ink: out, w: W, h: H}; }
/* ---------- the whole page ---------- */
function page(gray, w, h, grown) {
  let ink = grown || inkOf(gray, w, h); const none = {ink, w, h, staffs: [], groups: []}, small = !grown && w * h < 2e6, bigger = k => { const g = grow(ink, w, h, k), r = page(null, g.w, g.h, g.ink); r.tiny = r.p / k < TINY; return r; }; let P = 0, G = pitchOf(ink, w, h); if (!G.length) return small ? bigger(2) : none; const flat = ink, sl = slopeOf(ink, w, h, G[0]); if (Math.abs(sl) > .0015) { ink = turn(ink, w, h, sl); G = [...G, ...pitchOf(ink, w, h)]; }
  let top = 0; G.sort((a, b) => a - b); G = G.filter((g, i) => g < w / 10 /* a staff is a lot wider than it's high */ && (!i || g - G[i - 1] > g * .05)); for (const g of G) { const [p, s] = pitchBy(ink, level(ink, w, h, g), w, h, g); if (Read.log) Read.log(g.toFixed(1), p.toFixed(2), s.toFixed(3)); if (s > top) { top = s; P = p; } } if (small && P < GROW) { ink = flat; return bigger(P ? 11 / P : 2); } if (!P) return none;
  if (P > 13) { const r = shrink(ink, w, h, P / 10); ({ink, w, h} = r); P = 10; } const lev = level(ink, w, h, P), S = others(ink, w, h, P, staffs(ink, lev, w, h, pitchBy(ink, lev, w, h, P)[0])); if (small && !S.length) { ink = flat; return bigger(2); } return {ink, w, h, p: P, slope: sl, staffs: S, groups: groups(ink, w, h, S)};
}
/* ---------- the network ---------- */
class Net {
  constructor(N) { const s = atob(N.data), q = new Int8Array(s.length); for (let i = 0; i < s.length; i++) q[i] = s.charCodeAt(i) << 24 >> 24; this.heads = N.heads; this.L = N.layers.map(l => { const n = l.shape.reduce((a, b) => a * b), per = n / l.shape[0], w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = q[l.at + i] * l.scale[i / per | 0]; return {...l, w, bias: Float32Array.from(l.bias)}; }); }
  /* x: 1 picture of h by w. Each weight is one pass along a row, which browsers do fast */
  static conv(x, h, w, {w: W, bias, shape: [O, I, k], stride: [sy, sx]}) { const p = k >> 1, H = Math.ceil(h / sy), V = Math.ceil(w / sx), o = new Float32Array(O * H * V); for (let c = 0; c < O; c++) { const at = c * H * V; o.fill(bias[c], at, at + H * V); for (let i = 0; i < I; i++) for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const v = W[((c * I + i) * k + a) * k + b]; if (!v) continue; const dx = b - p, u0 = Math.max(0, Math.ceil(-dx / sx)), u1 = Math.min(V, Math.floor((w - 1 - dx) / sx) + 1); for (let y = 0; y < H; y++) { const j = y * sy + a - p; if (j < 0 || j >= h) continue; const from = (i * h + j) * w + dx, to = at + y * V; if (sx === 1) for (let u = u0; u < u1; u++) o[to + u] += v * x[from + u]; else for (let u = u0; u < u1; u++) o[to + u] += v * x[from + u * 2]; } } for (let q = at; q < at + H * V; q++) if (o[q] < 0) o[q] = 0; } return [o, H, V]; }
  static line(x, n, {w: W, bias, shape: [O, I, k = 1], dil = 1}, relu = true) { const o = new Float32Array(O * n), p = k >> 1; for (let c = 0; c < O; c++) { const at = c * n; o.fill(bias[c], at, at + n); for (let i = 0; i < I; i++) for (let b = 0; b < k; b++) { const v = W[(c * I + i) * k + b], d = (b - p) * dil, u0 = Math.max(0, -d), u1 = Math.min(n, n - d), from = i * n + d; for (let u = u0; u < u1; u++) o[at + u] += v * x[from + u]; } if (relu) for (let q = at; q < at + n; q++) if (o[q] < 0) o[q] = 0; } return o; }
  /* what stands at each 4 px of a strip: {kind: [n lists of chances], step: ...} */
  run(d, w) { let x = d, h = ROWS, n = w; for (const l of this.L) { if (l.n === 'c') [x, h, n] = Net.conv(x, h, n, l); else if (l.n === 'f') x = Net.line(x, n, l); else if (l.n === 't') { const y = Net.line(x, n, l); for (let i = 0; i < x.length; i++) x[i] += y[i]; } else x = Net.line(x, n, l, false); } const out = {n}; let at = 0; for (const [k, m] of Object.entries(this.heads)) { const a = new Float32Array(n * m); for (let u = 0; u < n; u++) { let top = -1e9, s = 0; for (let c = 0; c < m; c++) top = Math.max(top, x[(at + c) * n + u]); for (let c = 0; c < m; c++) s += a[u * m + c] = Math.exp(x[(at + c) * n + u] - top); for (let c = 0; c < m; c++) a[u * m + c] /= s; } out[k] = u => a.subarray(u * m, u * m + m); at += m; } return out; }
}

/* ---------- from marks to notes ---------- */
const K = {note: 1, rest: 2, bar: 3, clef: 4, key: 5, time: 6}, NUM = [2, 3, 4, 5, 6, 7, 9, 12, 4, 2], DEN = [2, 4, 8, 16], LOW = [30, 23, 18, 24], PC = [0, 2, 4, 5, 7, 9, 11], LET = 'CDEFGAB', SHARP = [3, 0, 4, 1, 5, 2, 6], ALT = [null, 1, -1, 0, 2, -2], SIGN = {'-1': '♭', 0: '', 1: '♯'};
const top = p => { let k = 0; for (let i = 1; i < p.length; i++) if (p[i] > p[k]) k = i; return k; };
/* what the network saw on one strip, left to right: [{x, k, ...}] */
function marks(o) {
  const A = []; for (let u = 0; u < o.n; u++) { const p = o.kind(u); if (p[0] > .5) continue; let k = 1; for (let i = 2; i < p.length; i++) if (p[i] > p[k]) k = i; A.push({u, k, p: 1 - p[0]}); }
  /* one mark can light up two spots side by side: the surer one stays */
  const keep = []; for (const a of A) { const l = keep.at(-1); if (l && a.u - l.u < 2 && a.k === l.k || l && a.u - l.u < 2 && a.k !== K.bar && l.k !== K.bar) { if (a.p > l.p) keep[keep.length - 1] = a; } else keep.push(a); }
  return keep.map(({u, k, p}) => { const m = {x: u * 4 + 2, k, p}; if (k === K.note || k === K.rest) Object.assign(m, {dur: o.dur(u), dots: o.dots(u), tup: o.tup(u)}); if (k === K.note) Object.assign(m, {step: top(o.step(u)) - 13, sure: Math.max(...o.step(u)) * Math.max(...o.acc(u)) * Math.max(...o.tie(u)), acc: top(o.acc(u)), as: Array.from(o.acc(u)), tie: o.tie(u)[1] > .5}); if (k === K.clef) { m.cs = Array.from(o.clef(u)); m.v = top(m.cs); } if (k === K.key) { m.ks = Array.from(o.key(u)); m.v = top(m.ks) - 7; } if (k === K.time) { const t = top(o.time(u)); m.num = NUM[t >> 2]; m.den = DEN[t & 3]; if (t >> 2 === 8) m.den = 4; if (t >> 2 === 9) m.den = 2; } if (k === K.bar) m.v = top(o.bar(u)); return m; });
}
const U = 96, lens = (d, k, t) => Math.round(U * 4 / 2 ** d * (2 - 1 / 2 ** k) * (t ? 2 / 3 : 1));
/* every length a mark could have, the likeliest first */
/* the network is always very sure of itself. A dot that has faded is a likelier slip than a head of the wrong kind, so nothing gets a chance of nought */
const FD = .002, FK = .03, soft = (p, n, f) => (p + f) / (1 + n * f), ways = m => { const W = []; for (let d = 0; d < 6; d++) for (let k = 0; k < 3; k++) for (let t = 0; t < 2; t++) { const p = soft(m.dur[d], 6, FD) * soft(m.dots[k], 3, k === 2 ? .001 : FK) * soft(m.tup[t], 2, .003); if (p > 2e-5) W.push({l: lens(d, k, t), c: -Math.log(p), t}); } W.sort((a, b) => a.c - b.c); return W.slice(0, 10); };
/* a note that starts off the beat and runs over the next one is rare */
const cross = (s, l, L) => L % 288 === 0 || s % U === 0 || l < U ? s % U && s % U + l > U && L % 288 ? .8 : 0 : 1.2;
/* the likeliest lengths that fill the bar exactly. null when that would go against what the network is sure of */
const SHORT = 4.2, LONG = 7;
function fill(M, L, edge) {
  const W = M.map(ways); let best = [new Map([[0, [0, null, null]]])]; W.forEach((w, i) => { const next = new Map(); for (const [s, [c]] of best[i]) for (const x of w) { if (!x.t && s % 12) continue; /* threes come in threes */ const z = s + x.l, q = c + x.c + cross(s, x.l, L); if (z > L) continue; const o = next.get(z); if (!o || q < o[0]) next.set(z, [q, s, x]); } best.push(next); });
  const end = best.at(-1).get(L); if (!end) return null; const easy = W.reduce((s, w) => s + w[0].c, 0), plain = W.reduce((s, w) => s + w[0].l, 0); if (end[0] - easy > (edge ? 1.6 : plain < L ? SHORT : LONG) + M.length * .15) return null; /* a bar that's too short may just have lost a rest, and the first and the last may be short */ const out = []; let s = L; for (let i = M.length; i > 0; i--) { const [, from, x] = best[i].get(s); out.unshift({...x}); s = from; }
  /* how close is the next best way to fill the bar in which this one is another length? */
  let back = new Map([[L, 0]]); for (let i = M.length - 1; i >= 0; i--) { const b = new Map(); let other = Infinity; for (const [s, [c]] of best[i]) for (const x of W[i]) { if (!x.t && s % 12) continue; const r = back.get(s + x.l); if (r == null) continue; const q = x.c + cross(s, x.l, L) + r; if (!(b.get(s) <= q)) b.set(s, q); if (x.l !== out[i].l) other = Math.min(other, c + q); } out[i].gap = other - end[0]; back = b; } return out;
}
/* only one clef can stand at the start of a line. A time sign can look like a second one: the surer mark stays */
const opening = M => { const i = M.findIndex(m => m.k === K.note || m.k === K.rest), C = M.filter((m, j) => m.k === K.clef && (i < 0 || j < i)); if (C.length < 2) return M; const best = C.reduce((a, b) => b.p > a.p ? b : a); return M.filter(m => m === best || !C.includes(m)); };
/* what stands at the start of a line, its clef and its sharps or flats, is easily missed or misread, and then every note of the line is wrong. It rarely changes from line to line, so the lines vote: the likeliest row of signs for the whole piece, where a change costs. E[line][sign] = how likely, as logs. -> for each line the sign, the runner-up and the gap between the two */
function settle(E, cost) {
  const pass = (E, cost) => { const F = [E[0]]; for (let l = 1; l < E.length; l++) { const m = Math.max(...F[l - 1]) - cost(l); F.push(E[l].map((e, k) => e + Math.max(F[l - 1][k], m))); } return F; };
  const A = pass(E, cost), n = E.length, B = pass([...E].reverse(), l => cost(n - l)).reverse();
  return E.map((e, l) => { const s = e.map((x, k) => A[l][k] + B[l][k] - x), r = s.map((x, k) => k).sort((a, b) => s[b] - s[a]); return {v: r[0], or: r[1], gap: s[r[0]] - s[r[1]]}; });
}
const FLAT = .02, CHANGE = 5, DOUBTFUL = 3, soften = P => P.map(p => Math.log((p + FLAT) / (1 + P.length * FLAT))), NONE = Array.from({length: 15}, (_, i) => i === 7 ? .7 : .3 / 14), startOf = M => { const i = M.findIndex(m => m.k === K.note || m.k === K.rest); return i < 0 ? M.length : i; }, late = (M, k) => M.slice(startOf(M)).some(m => m.k === k);
/* puts what was settled at the start of the line, after the marks of kind `after` */
const head = (q, k, r, after) => { const n = startOf(q.M), was = q.M.slice(0, n).filter(m => m.k === k).sort((a, b) => b.p - a.p)[0], M = q.M.filter((m, j) => m.k !== k || j >= n), c = M.findIndex(m => m.k === after); M.splice(c >= 0 && c < startOf(M) ? c + 1 : 0, 0, {x: 0, p: 1, ...was, k, v: r.v, ...(r.gap < DOUBTFUL ? {or: r.or} : {})}); q.M = M; };
/* the sharps or flats: the staffs of a line of music mostly have the same ones, so they vote together */
function agree(G) {
  const mark = q => q.M.slice(0, startOf(q.M)).filter(m => m.k === K.key).sort((a, b) => b.p - a.p)[0], P = G.map(g => g.map(q => { const n = startOf(q.M), k = mark(q); return !k && (n === q.M.length || !q.M.slice(0, n).some(m => m.k === K.clef)) ? null /* song books often print clef and signs on the first line only */ : soften(k ? k.ks || NONE.map((_, i) => +(i === k.v + 7)) : NONE); }));
  const most = Math.max(...G.map(g => g.length)), part = (g, i) => i - g.length + most, said = (l, i) => { const k = mark(G[l][i]); return k ? k.v + 7 : 7; };
  const vote = use => settle(P.map(g => NONE.map((_, k) => g.reduce((s, x, i) => s + (x && use(part(g, i)) ? x[k] : 0), 0))), l => G[l - 1].some((q, i) => use(part(G[l - 1], i)) && late(q.M, K.key)) ? .5 : CHANGE);
  /* an instrument that is written in another key keeps its own signs, or its having none: it says something else than the vote on most of its lines, three at least. On fewer lines it's more often signs that were missed than another key, so there the vote wins and the notes are orange */
  const lines = i => G.flatMap((g, l) => { const j = i - most + g.length; return j >= 0 && P[l][j] ? [[l, j]] : []; }), first = vote(() => true), odd = Array.from({length: most}, (_, i) => { const L = lines(i), D = L.filter(([l, j]) => said(l, j) !== first[l].v).length; return most > 1 && D > 2 && D >= L.length * .75 ? (D === L.length ? 2 : 1) : 0; }); if (odd.every(Boolean)) odd.fill(0);
  const all = vote(i => !odd[i]), alone = odd.map((o, i) => o ? vote(k => k === i) : null), seen = new Set([0]); for (const g of G) for (const q of g) for (const m of q.M) if (m.k === K.key) { seen.add(m.v); m.ks?.forEach((p, i) => p > .1 && seen.add(i - 7)); }
  /* overruled: the vote says something else than what stands there. It's orange when a sign was read there, when the whole line says so, or when this part never says what the others do. A row of signs that was only missed, once, isn't */
  const over = (l, i, v) => { if (!P[l][i] || said(l, i) === v) return false; const g = G[l]; return !!mark(g[i]) || g.length > 1 && g.every((q, j) => P[l][j] && said(l, j) !== v) || !lines(part(g, i)).some(([a, b]) => said(a, b) === v); };
  const R = G.map((g, l) => g.map((q, i) => { const o = odd[part(g, i)], r = (o ? alone[part(g, i)] : all)[l]; return over(l, i, r.v) ? {v: r.v - 7, or: said(l, i) - 7, gap: 0} : o === 1 ? {v: r.v - 7, or: all[l].v - 7, gap: 0} : {v: r.v - 7, or: r.or - 7, gap: seen.has(r.or - 7) ? r.gap : 9}; }));
  G.forEach((g, l) => g.forEach((q, i) => head(q, K.key, R[l][i], K.clef)));
  return G;
}
/* the clefs of one part: treble, treble with a little 8, bass, alto. The second and the last are rare, so they need more to be believed */
const RARE = [0, 1.5, .3, 1.5];
function clefs(L) {
  const E = L.map(q => { const n = startOf(q.M), c = q.M.slice(0, n).find(m => m.k === K.clef); return soften(c ? c.cs || RARE.map((_, i) => +(i === c.v)) : RARE.map(() => 1 / 4)).map((x, i) => x - RARE[i]); });
  settle(E, l => late(L[l - 1].M, K.clef) ? .5 : DOUBTFUL).forEach((r, l) => head(L[l], K.clef, r)); return L;
}
/* the strips of one part, one after the other, as marks -> {notes, bar, key, odd: bars that don't add up} */
/* signs that hardly ever stand there: F♭, C♭, E♯ and B♯ outside the keys that use them, and doubles. Only an unsure look is changed by that, like a natural in brackets */
const odd = (m, c) => [1, c === 2 && m.sig < 2 || c === 6 && m.sig < 3 ? .05 : 1, c === 3 && m.sig > -4 || c === 0 && m.sig > -3 ? .05 : 1, 1, .15, .15], weigh = m => { if (!m.as) return m; const W = odd(m, (((LOW[m.clef] + m.step) % 7) + 7) % 7), q = m.as.map((p, i) => p * W[i]), s = q.reduce((a, b) => a + b, 0), acc = top(q); return {...m, acc, pa: q[acc] / s, sure: m.sure * Math.min(1.6, q[acc] / s / Math.max(...m.as))}; };
function build(lines) {
  let clef = 0, key = 0, or = null, shaky = false, first = null, keys = {}; const starts = []; const bars = []; let cur = {M: [], L: null, end: 0};
  lines.forEach((M, li) => { let fresh = true; for (const m of M) { if (m.k === K.clef) { clef = m.v; shaky = m.or != null; } else if (m.k === K.key) { key = m.v; or = m.or ?? null; } else if (m.k === K.time) { cur.time = m.num * 4 / m.den * U; } else if (m.k === K.bar) { if (cur.M.length) { cur.end = m.v; bars.push(cur); cur = {M: [], end: 0}; } } else { starts[li] ??= clef; cur.M.push(weigh({...m, ...(shaky && m.k === K.note ? {sure: Math.min(m.sure, .3)} : {}), clef, sig: key, or, line: li})); } if (m.k === K.note) keys[key] = (keys[key] || 0) + 1; } });
  if (cur.M.length) bars.push(cur);
  /* a line that starts with another clef than most of its part does happen, but a clef that was read wrong puts every note of it wrong. So the whole line counts as not sure */
  const nc = {}; for (const c of starts) if (c != null) nc[c] = (nc[c] || 0) + 1; const mostC = Math.max(0, ...Object.values(nc)), usual = Object.keys(nc).filter(c => nc[c] === mostC), strange = li => usual.length > 1 || +usual[0] !== starts[li]; for (const b of bars) for (const m of b.M) if (m.k === K.note && strange(m.line)) m.sure = Math.min(m.sure, .3);
  /* the bars themselves say how long a bar is: when most of them, up to the next time sign, agree on another length than the sign that was read, they win */
  const sum = b => b.M.reduce((s, m) => s + ways(m)[0].l, 0); for (let i = 0; i < bars.length;) { let j = i + 1; while (j < bars.length && !bars[j].time) j++; const n = {}; let all = 0; for (const b of bars.slice(i, j)) { if (b.M.length < 2) continue; const s = sum(b); n[s] = (n[s] || 0) + 1; all++; } const s = +Object.keys(n).sort((a, b) => n[b] - n[a])[0], T = bars[i].time; if (s && (!T && !i || T && s !== T && n[s] >= 2 && n[s] > (n[T] || 0) * 2 && n[s] >= all * .4)) bars[i].time = s; i = j; }
  first = bars[0]?.time || 4 * U;
  let L = first, last = null; const out = bars.map((b, i) => {
    if (b.time) L = b.time; const lone = b.M.length === 1 && b.M[0].k === K.rest && top(b.M[0].dur) === 0, l = lone ? [{l: L, c: 0}] : fill(b.M, L, i === 0 || i === bars.length - 1) || b.M.map(m => { const w = ways(m); return {...w[0], gap: (w.find(x => x.l !== w[0].l)?.c ?? 9) - w[0].c}; }), acc = {}, un = {};
    return {L, end: b.end, items: b.M.map((m, j) => { const at = [m.line, m.x], /* how sure: that it's there, its height and signs (they run high, so .78 counts as half), its length, and how far off the next best length is */ w = {l: l[j].l, sure: +Math.min(m.p * Math.min(1, Math.exp(-l[j].c) / .5) * (m.sure ?? 1), (m.sure ?? 1) * .79, Math.min(1, (l[j].gap ?? 9) / 4)).toFixed(3), at}; if (m.k !== K.note) { last = null; return {...w, r: 1}; } const d = LOW[m.clef] + m.step, c = d % 7, o = Math.floor(d / 7), nth = SHARP.indexOf(c), by = k => k > 0 ? nth < k ? 1 : 0 : k < 0 ? 6 - nth < -k ? -1 : 0 : 0, sig = by(m.sig); if (m.or != null && !m.acc && by(m.or) !== sig) w.sure = Math.min(w.sure, .3); if (m.acc) { acc[d] = ALT[m.acc]; un[d] = (m.pa ?? 1) < .6; } else if (un[d]) w.sure = Math.min(w.sure, .5); const tied = m.tie && last?.d === d, a = tied && !m.acc && !(d in acc) ? last.a : acc[d] ?? sig; at.push(m.step, LOW[m.clef]); const it = {...w, m: 12 * (o + 1) + PC[c] + a, name: a in SIGN ? LET[c] + SIGN[a] : null}; if (tied && last.a === a) it.tie = 1; last = {d, a}; return it; })};
  });
  const k = Object.keys(keys).sort((a, b) => keys[b] - keys[a])[0]; return {bar: first / U, key: k == null ? 0 : +k, bars: out};
}
/* the bars one after the other, as notes with a start and a length in quarter beats. Done again after every change by hand. odd: the bars that don't add up */
function lay(score) {
  let at = 0, last = null; const notes = [], odd = [], B = score.bars; B.forEach((b, i) => {
    const s = b.items.reduce((a, m) => a + m.l, 0), short = s < b.L, pick = i === 0 && short; if (pick) at = b.L - s; else if (s !== b.L && !(short && (b.end || i === B.length - 1))) odd.push(i); let t = at;
    /* a bit too much in a bar, less than a beat: something in it was misread. Then the longest rest gives way, or else the last note, or the whole song after it would be off the beat */
    const more = s - b.L, len = b.items.map(m => m.l), rest = b.items.reduce((k, m, j) => m.r && (k < 0 || m.l > b.items[k].l) ? j : k, -1), give = more > 0 && more < U ? rest >= 0 && len[rest] > more ? rest : len.at(-1) > more ? len.length - 1 : -1 : -1; if (give >= 0) len[give] -= more;
    b.items.forEach((m, j) => { if (m.r) last = null; else if (m.tie && last?.m === m.m) { last.d += len[j] / U; last.of.push([i, j]); } else notes.push(last = {t: t / U, d: len[j] / U, m: m.m, name: m.name, of: [[i, j]]}); t += len[j]; }); at += pick || short && b.end ? s : give >= 0 ? b.L : Math.max(b.L, s);
  });
  for (const n of notes) { n.t = +n.t.toFixed(4); n.d = +n.d.toFixed(4); } return {notes, odd};
}
/* a page: every staff read, then the parts put together. Staffs with no clef and hardly any notes are text or a stray line */
function readPage(net, gray, w, h, tell, only) {
  const P = page(gray, w, h); if (only && P.staffs.length > only) { P.staffs = P.staffs.slice(0, only); P.groups = P.staffs.map(s => [s]); } const S = P.staffs.map((s, i) => { const c = strip(P.ink, P.w, P.h, s), M = marks(net.run(c.d, c.w)); tell?.((i + 1) / P.staffs.length); return {s, M, cut: c, ...(P.tiny ? {tiny: true} : {})}; }), ok = S.map(q => q.M.some(m => m.k === K.clef) || q.M.filter(m => m.k === K.note).length > 3); return {page: P, lines: P.groups.map(g => g.map(s => S[P.staffs.indexOf(s)]).filter((q) => ok[S.indexOf(q)])).filter(g => g.length)};
}
/* a page as the game wants it: [lines of music][staffs from the top] = {M: marks, img: the strip as a small gray picture, w} */
const quarter = (g, w, h, n) => { if (!n) return [g, w, h]; const o = new Uint8Array(w * h), W = n === 2 ? w : h, H = n === 2 ? h : w; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [X, Y] = n === 1 ? [h - 1 - y, x] : n === 2 ? [w - 1 - x, h - 1 - y] : [y, w - 1 - x]; o[Y * W + X] = g[y * w + x]; } return [o, W, H]; };
/* does it stand upright? Then its lines start with a clef, and the network is sure of the notes: 0 to 2 */
const upright = L => { const S = L.flat(); if (!S.length) return 0; const N = S.flatMap(q => q.M.filter(m => m.k === K.note)); return S.filter(q => q.M.slice(0, 2).some(m => m.k === K.clef && m.p > .8 && m.x < q.cut.w * .2)).length / S.length + (N.length ? N.reduce((s, m) => s + m.sure, 0) / N.length : 0); };
/* a photo can lie on its side or on its head. When nothing on it starts like a line of music, it's tried the other ways round: two staffs of each, then all of the best one */
function anyWay(net, gray, w, h, tell) {
  const first = readPage(net, gray, w, h, tell).lines, was = upright(first); if (first.flat().some(q => q.M.slice(0, 2).some(m => m.k === K.clef && m.p > .8 && m.x < q.cut.w * .2))) return first;
  let best = null; for (const n of [1, 3, 2]) { const v = upright(readPage(net, ...quarter(gray, w, h, n), null, 2).lines); if (v > Math.max(was, best?.v ?? .8)) best = {n, v}; } return best ? readPage(net, ...quarter(gray, w, h, best.n), tell).lines : first;
}
const sheet = (net, gray, w, h, tell) => anyWay(net, gray, w, h, tell).map(g => g.map(({M, cut, tiny}) => ({M, ...(tiny ? {tiny} : {}), w: cut.w, img: Uint8Array.from(cut.d, v => 255 - 255 * Math.min(1, v))})));
const Read = {K, sheet, opening, agree, clefs, quarter, upright, marks, build, lay, U, fill, readPage, Net, level, pitchBy, inkOf, pitchOf, slopeOf, turn, shrink, staffs, strip, groups, page, ROWS, UP, PAD}; if (node) module.exports = Read; else self.SmithRead = Read;
}
