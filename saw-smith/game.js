/* game.js: the screens of Saw Smith, and the loop that ties the mic, the rules and the picture together */
{
const C = window.SmithCore, K = window.SmithInk, $ = id => document.getElementById(id), forge = new Forge(), mic = new Mic(), calm = !!window.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
/* what this device remembers: the saw's lowest and highest note, and the last choices */
const KEY = 'sawsmith.v1', S = {saw: null, tune: 'ode', part: {}, nudge: {}, mode: 'wait', rate: .5, beat: true}; try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
if (!(S.saw && S.saw.hi - S.saw.lo >= 3)) S.saw = null; delete S.skipped; if (!['wait', 'roll'].includes(S.mode)) S.mode = 'wait'; if (![.25, .5, .75, 1].includes(S.rate)) S.rate = .5; if (typeof S.nudge !== 'object' || !S.nudge) S.nudge = {}; if (typeof S.part !== 'object' || !S.part) S.part = {};
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
let tune = TUNES.find(t => t.id === S.tune) || TUNES[0]; const part = () => tune.parts.find(p => p.id === S.part[tune.id]) || tune.parts[0], shift = () => S.nudge[tune.id] || 0;
const USUAL = {lo: 65, hi: 86};      // only for the drawing, until the saw is set up
/* saws get swapped, so the first song of every visit starts with the lowest note. A visit is over after 45 minutes with no playing */
let tunedAt = -1e9; const VISIT = 45 * 60, tuned = () => performance.now() / 1000 - tunedAt < VISIT, stamp = () => { tunedAt = performance.now() / 1000; };
let screen = 'home', run = null, stage = null, last = 0, watch = false, deaf = 0, nextHalf = 0, sung = 0, pop = null, lock = null, asking = 0;

const show = (id, deepAs) => { screen = id; for (const s of document.querySelectorAll('.scr')) s.hidden = s.id !== id; $(id).scrollTop = 0; level(deepAs ?? LEVEL[id]); };
/* the phone's Back button goes one screen back. at = how deep the page is in the browser's history now, floor = the first level this visit has, goal = the level the screen belongs on.
   Moving back in history takes the browser a moment, so only one move runs at a time */
const LEVEL = {home: 0, tunes: 1, tune: 2, saw: 3, play: 3, end: 3}; let at = 0, floor = 0, goal = 0, going = 0;
const mark = () => ({smith: at, floor}), level = want => { goal = want; if (!going) sync(); }, sync = () => { try {
  while (at < goal) { at++; history.pushState(mark(), ''); }
  if (goal < floor) { floor = at = goal; history.replaceState(mark(), ''); } else if (goal < at) { going = setTimeout(landed, 600); history.go(goal - at); } } catch {} };
const landed = () => { clearTimeout(going); going = 0; const st = history.state; if (st?.smith != null) { at = st.smith; floor = st.floor || 0; } sync(); };
addEventListener('popstate', () => { if (history.state?.smith == null) return; if (going) return landed(); at = goal = history.state.smith; floor = history.state.floor || 0; if (at >= 2) openTune(); else if (at === 1) openList(); else { halt(); show('home'); } });
const awake = on => { if (on) navigator.wakeLock?.request('screen').then(l => { if (screen === 'play' || screen === 'saw') lock = l; else l.release(); }).catch(() => {}); else { try { lock?.release(); } catch {} lock = null; } };
const press = (box, v) => { for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.v === String(v))); };
const trouble = t => { $('trouble').textContent = t; $('trouble').hidden = !t; };

/* ---------- the tune ---------- */
$('list').innerHTML = TUNES.map(t => `<button data-v="${t.id}">${t.name}<small>${t.id === 'ode' ? 'Beethoven. A good one to start with.' : t.game || 'For a party'}</small></button>`).join('');
$('list').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.tune = b.dataset.v; tune = TUNES.find(t => t.id === S.tune); keep(); openTune(); };
const openList = () => { halt(); for (const b of $('list').children) b.classList.toggle('on', b.dataset.v === tune.id); show('tunes'); };
/* all parts of a tune keep one place on the saw. Only a tune wider than the saw is placed part by part */
const place = () => { const notes = C.pick(tune, part()), all = C.fit(tune.parts.flatMap(p => C.pick(tune, p)), S.saw, tune.home), home = (all.ok ? all : C.fit(notes, S.saw, tune.home)).home + shift(), s = notes.map(n => home + n.s), over = S.saw && !S.saw.guess ? Math.max(...s) > S.saw.hi + .5 : false, under = S.saw ? Math.min(...s) < S.saw.lo - .5 : false; const to = C.tonicOf(tune); for (const n of notes) n.name = C.moved(n.letter, to, home - tune.home); return {notes, home, over, under}; };
const drawTune = () => {
  const P = tune.parts, p = place(), n = p.notes[0], fast = Math.min(...p.notes.map(n => n.d)) * 60 / part().bpm / S.rate;
  if ($('lines').dataset.t !== tune.id) { $('lines').dataset.t = tune.id; $('lines').innerHTML = P.map(p => `<button data-v="${p.id}">${p.name}</button>`).join(''); } $('lines').classList.toggle('many', P.length > 4); $('parts').hidden = P.length < 2;
  $('tuneName').textContent = tune.name; press($('lines'), part().id); press($('how'), S.mode); press($('speeds'), S.rate); $('starts').innerHTML = `Starts on <b>${n.name}</b>. Move it:`;
  $('quick').hidden = !(S.mode === 'roll' && fast < QUICK); $('quick').textContent = 'The quickest notes here go by too fast for the mic. Slower catches them.';
  $('tooWide').hidden = !p.over && !p.under; $('tooWide').textContent = p.over && p.under ? S.mode === 'wait' ? 'This is wider than your saw. You can skip a note you can’t reach.' : 'This is wider than your saw. Some notes will pass you by.' : p.over ? 'It goes too high for your saw here. Tap Lower.' : 'It goes too low for your saw here. Tap Higher.';
};
const QUICK = .23;      // seconds. Shorter notes than this are often missed in the tests
const choose = (box, f) => box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; f(b.dataset.v); keep(); drawTune(); });
choose($('lines'), v => S.part[tune.id] = v); choose($('how'), v => S.mode = v); choose($('speeds'), v => S.rate = +v); $('toList').onclick = openList;
const nudge = d => { S.nudge[tune.id] = C.clamp(shift() + d, -12, 12); keep(); drawTune(); const p = place(); forge.ping(p.home + p.notes[0].s); }; $('down').onclick = () => nudge(-1); $('up').onclick = () => nudge(1);
const openTune = why => { halt(); trouble(why || ''); drawTune(); show('tune'); };
/* a link can open a tune: saw-smith/index.html#mountain-king. The names are the ones the Full lesson page uses */
const linked = () => { const h = decodeURIComponent(location.hash.slice(1)).split('/'), t = TUNES.find(t => t.link === h[0]); if (!t) return false; tune = t; S.tune = t.id; if (t.parts.some(p => p.id === h[1])) S.part[t.id] = h[1]; keep(); return true; };
addEventListener('hashchange', () => { if (linked()) openTune(); });

/* ---------- finding the ends of the saw ---------- */
let side, hold, got, hush = 0, armed = false, first = null, fresh = false, rings = 0;
const ASK = {lo: ['Your lowest note', 'Play the lowest note that feels comfortable, and hold it.'], hi: ['Your highest note', 'Push the tip down and bow nearer to it. Hold the note.']};
let pic = null, heard = 0, deep = 0, sawLast = 0; const tell = t => { if ($('sawGot').textContent !== t) $('sawGot').textContent = t; };
const gotIt = () => `Got ${C.both(got[side])}. ${side === 'lo' ? 'Tap Next, or try lower.' : 'Tap Done, or try higher.'}`, near = () => S.saw && !S.saw.guess && Math.abs(got.lo - S.saw.lo) <= 2;
const askSaw = s => { side = s; hold = new C.Hold(); hush = rings = 0; armed = fresh = false; first = null; sawLast = performance.now() / 1000; [$('sawAsk').textContent, $('sawHow').textContent] = ASK[s]; tell(''); $('sawNote').textContent = ''; heard = performance.now() / 1000; deep = 0; $('sawNext').disabled = true; $('sawNext').textContent = s === 'lo' ? 'Next' : 'Done'; $('sawSkip').textContent = (s === 'lo' ? S.saw : near()) ? 'Same as last time' : 'Skip this'; if (pic) pic.b = null; };
const opening = b => { for (const i of ['go', 'mySaw', 'start', 'again', 'resaw']) $(i).disabled = b; };
/* opens the mic. Gives true when the page can go on: not when it failed, and not when the person has moved on meanwhile */
const openMic = async () => { const my = ++asking; opening(true); const why = await mic.start(forge, () => openTune('The mic stopped. Tap Play to start it again.')).catch(() => 'The mic didn’t start. Tap Play to try again.'); if (my !== asking) return false; opening(false); if (why === 'late') return false; if (why || document.hidden) { openTune(why); return false; } return true; };
const openSaw = async () => { if (!await openMic()) return; got = {}; askSaw('lo'); show('saw', after === 'first' ? 1 : 3); awake(true); tick(); };
const sawLook = t => {
  /* a saw rings on. What was already sounding when the page asked doesn't count: it waits for a moment of quiet, or for the pitch to move. After each quiet moment a new note replaces the one before, so a wrong one is easy to fix */
  let m = mic.hear(); hush = m == null ? hush + t - sawLast : 0; if (hush > .25) { armed = true; fresh = true; } if (!armed && m != null) { first ??= m; if (Math.abs(m - first) > 1.5) armed = true; else m = null; }
  const ringing = !armed && first != null; rings = ringing ? rings + t - sawLast : 0; const h = hold.hear(t, m), now = m ?? (hold.p.length ? hold.p.at(-1).m : null); pic ||= new Stage($('sawPic'), calm); pic.find({m: now, side, full: hold.full, got: got[side]}, t, t - sawLast); sawLast = t; if (now != null) $('sawNote').textContent = C.name(now);
  if (m != null || ringing) { heard = t; if (/^(Can|That’s too|Let)/.test($('sawGot').textContent)) tell(got[side] == null ? '' : gotIt()); } deep = m == null && mic.low() ? deep + 1 : m != null ? 0 : Math.max(0, deep - .2); if (deep > 12) { heard = t; tell('That’s too low for the game to hear. Bend a bit more.'); } else if (rings > 1.5) tell('Let the saw go quiet, then play your note.'); else if (t - heard > 5) tell('Can’t hear you. Come closer.'); if (h == null) return;
  if (fresh || got[side] == null || (side === 'lo' ? h < got.lo - .3 : h > got.hi + .3)) { got[side] = h; fresh = false; }
  if (side === 'hi' && got.hi - got.lo < 5) { tell('That’s very close to your lowest. Bend it more.'); $('sawNext').disabled = true; return; }
  tell(gotIt()); $('sawNext').disabled = false;
};
/* the lowest note is what a tune is placed by. In a song the highest is only asked for on a new saw: the first time, or when the lowest has moved by more than two half steps. Retune on the tune screen always asks both */
const newSaw = saw => { if (!S.saw || Math.abs(saw.lo - S.saw.lo) > 1) S.nudge = {}; S.saw = saw; keep(); sawDone(); };
$('sawNext').onclick = () => { if (side === 'hi') return newSaw({lo: got.lo, hi: got.hi}); if (after === 'play' && near() && S.saw.hi - got.lo >= 5) return newSaw({lo: got.lo, hi: S.saw.hi}); askSaw('hi'); };
$('sawOver').onclick = () => { got = {}; askSaw('lo'); };
$('sawSkip').onclick = () => { if (side === 'hi') return newSaw(near() ? {lo: got.lo, hi: S.saw.hi} : {lo: got.lo, hi: got.lo + 19, guess: true}); sawDone(); };
/* after = where the set-up goes when it's done. first: the first time ever, on to the easiest line, ready to play. tune: back to the tune. play: straight into the song */
let after = 'first'; const sawDone = () => { stamp(); if (after === 'play') return begin(false); if (after === 'first') { tune = TUNES[0]; S.tune = tune.id; S.part[tune.id] = tune.parts[0].id; keep(); } openTune(); };
$('mySaw').onclick = () => { after = 'tune'; openSaw(); }; $('go').onclick = () => { after = 'first'; S.saw || tuned() ? openList() : openSaw(); };
/* Retune in the middle of a song: the song stops, the mic stays on, and after the lowest note the same song starts over */
$('retune').onclick = $('resaw').onclick = () => { const was = watch; cancelAnimationFrame(halt.id); run = null; forge.hush(); after = was ? 'tune' : 'play'; openSaw(); };

/* ---------- playing ---------- */
const begin = async listen => {
  if (!listen && !tuned()) { after = 'play'; return openSaw(); }
  trouble(''); try { forge.wake(); } catch {} if (listen) { asking++; opening(false); mic.stop(); } else if (!await openMic()) return;
  const p = place(); watch = listen; run = new C.Run({notes: p.notes, home: p.home, bpm: part().bpm, rate: S.rate, mode: listen ? 'roll' : S.mode}); if (!listen) stamp(); landing = null; stage ||= new Stage($('stage'), calm); stage.fresh(); nextHalf = Math.ceil(run.pos * 2); sung = 0; deaf = 0; pop = null; last = 0;
  $('ping').hidden = $('skip').hidden = listen || S.mode === 'roll'; $('beat').hidden = !listen && S.mode === 'wait'; drawBeat(); show('play'); awake(true); tick();
};
const drawBeat = () => { $('beat').textContent = S.beat ? 'Beat is on' : 'Beat is off'; };
$('start').onclick = () => begin(false); $('listen').onclick = () => begin(true); $('again').onclick = () => begin(watch); $('other').onclick = () => openTune(); $('stop').onclick = () => openTune();
$('beat').onclick = () => { S.beat = !S.beat; keep(); drawBeat(); };
$('ping').onclick = () => { const n = run?.target; if (n) { run.ear.p.length = 0; deaf = performance.now() / 1000 + forge.ping(n.m); pop = {t: 'Listen', c: K.spark, till: deaf}; } };
let skipAt = 0; $('skip').onclick = () => { const now = performance.now(); if (now - skipAt < 350) return; skipAt = now; run?.skip(); };
const halt = () => { asking++; opening(false); cancelAnimationFrame(halt.id); halt.id = 0; run = null; forge.hush(); mic.stop(); awake(false); };

/* the sounds a moment ahead of the picture, so they land together */
const sounds = () => {
  const ahead = .16 * run.bps, late = forge.late, at = b => Math.max(forge.now, forge.now + (b - run.pos) / run.bps - late);
  if (run.mode === 'roll') while (nextHalf / 2 < run.pos + ahead && nextHalf / 2 < run.end) { const b = nextHalf / 2; if (S.beat || b < 0) forge.beat(nextHalf, at(b), tune.bar, b < 0); nextHalf++; }
  if (watch) while (sung < run.notes.length && run.notes[sung].t < run.pos + ahead) { const n = run.notes[sung++]; forge.sing(n.m, at(n.t), n.d / run.bps, sung === 1); }
};
const word = (look, now) => {
  if (pop && pop.till > now) return pop; pop = null; const n = look.n; if (run.pos < 0 && run.mode === 'roll') return {t: 'Get ready'}; if (watch) return {t: 'Listen'}; if (!n) return {t: ''}; if (look.early) return {t: 'Get ready'}; if (run.quiet > 10) return {t: 'Can’t hear you. Come closer.'};
  if (look.on) return {t: n.again ? 'One stroke each' : 'Hold it', c: K.on}; if (look.m == null) return run.mode === 'wait' ? {t: `Play ${n.low ? 'low ' : ''}${n.label}, ${n.name}`} : {t: ''}; if (look.travel) return {t: 'Keep going', c: K.spark}; return look.off < 0 ? {t: 'Go higher', c: K.low, sub: 'Bend more'} : {t: 'Go lower', c: K.high, sub: 'Bend less'};
};
/* the name of each note pops up as it's landed: that was a C, that was a C sharp. Not when it was only close, because then it may have been its neighbour */
const GRADE = {dead: {t: 'Dead on', c: K.spark}, good: {t: 'Good', c: K.on}, close: {t: 'Close', c: K.soft}}; let landing = null;
const callOut = (n, now) => { landing = {t: n.name, sub: /[♯♭]/.test(n.name) ? C.loud(n.name) : !watch && run.streak > 3 ? run.streak + ' in a row' : '', c: n.dead || watch ? K.spark : K.on, at: now, life: C.clamp(n.d / run.bps + .35, .8, 1.5)}; };
const tick = () => { cancelAnimationFrame(halt.id); halt.id = requestAnimationFrame(frame); };
let odd = false, said = '', saidAt = 0;
const frame = ms => {
  const now = performance.now() / 1000; if (screen === 'saw') { if (odd = !odd) sawLook(now); return tick(); } if (screen !== 'play' || !run) return;
  const dt = Math.min(.1, last ? (ms - last) / 1000 : 0); last = ms;
  if (watch) { const n = run.notes.find(n => run.pos >= n.t - .02 && run.pos < n.t + n.d * .92); run.hear(n ? n.m : null); } else if (odd = !odd) run.hear(now < deaf ? null : mic.hear());
  sounds(); const look = run.step(dt, now < deaf || watch); if (watch) look.on = look.m != null, look.n = run.notes.find(n => n.t + n.d > run.pos) || null;
  for (const n of look.done) { if (n.state !== 'hit') continue; if (!watch && !n.more) pop = {...GRADE[n.how], till: now + .5}; if (watch || n.how !== 'close') callOut(n, now); }
  const say = word(look, now), s = run.pos < 0 && run.mode === 'roll' ? String(Math.ceil(-run.pos)) : ''; if (say.t !== said && now > saidAt + .8) { $('said').textContent = said = say.t; saidAt = now; } stage.show({run, look, bar: tune.bar, mode: watch ? 'watch' : run.mode, saw: S.saw || USUAL, word: say, count: s, name: landing && now - landing.at < landing.life ? {...landing, age: now - landing.at} : null}, dt);
  $('far').style.width = C.clamp(run.pos / run.end, 0, 1) * 100 + '%'; const hit = run.notes.filter(n => n.state === 'hit').length; $('tally').textContent = watch ? '' : run.streak > 3 && run.mode === 'roll' ? run.streak + ' in a row' : hit + ' of ' + run.notes.length;
  if (run.mode === 'wait') $('skip').disabled = !run.target || run.pos < run.target.t - .3;
  if (run.over) return finish(); tick();
};
const num = n => (n.low ? 'low ' : '') + n.label, finish = () => {
  const r = run.sum(), N = run.notes, w = watch; if (w) return openTune(); halt(); const all = r.hit === r.all;
  $('endSay').textContent = all && r.solid > r.all * .6 ? r.dead > r.all * .8 ? 'White hot' : 'All forged' : r.solid / r.all > .6 ? 'Red hot' : r.solid / r.all > .25 ? 'Warming up' : 'Still cold';      // goes by the notes that were better than close
  $('nums').innerHTML = [[`${r.hit} of ${r.all}`, 'notes hit'], [r.dead, 'dead on'], [r.best, 'longest run']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
  $('strip').innerHTML = N.map(n => `<i class="${n.state === 'hit' ? n.dead ? 'dead' : 'hit' : ''}"></i>`).join(''); $('strip').setAttribute('aria-label', `${r.hit} of ${r.all} notes hit, ${r.dead} dead on`);
  const lean = r.hit > 4 && Math.abs(r.off) > 18 ? ` You sit a little ${r.off < 0 ? 'low. Bend a touch more' : 'high. Bend a touch less'}.` : '';
  $('tip').textContent = r.hit ? (r.pair ? `Trickiest bit: ${r.pair.a.name} to ${r.pair.b.name} (${num(r.pair.a)} to ${num(r.pair.b)}).` : r.hard ? `Trickiest note: ${r.hard.n.name} (${num(r.hard.n)}).` : r.hit === r.all ? 'No note gave you trouble.' : '') + lean : 'If the mic didn’t hear you, get the phone closer to the saw.'; show('end');
};
/* leaving the page turns the mic off */
document.addEventListener('visibilitychange', () => { if (document.hidden && (screen === 'play' || screen === 'saw')) openTune(watch ? '' : 'The mic went off when you left the page.'); }); addEventListener('pagehide', () => { if (screen === 'play' || screen === 'saw') openTune(); });
/* where to open: the tune in the link, or, after a reload, about where it was */
try { const st = history.state; if (st?.smith > 0) { at = st.smith; floor = st.floor || 0; at > 1 ? openTune() : openList(); } else if (linked()) { at = floor = 2; history.replaceState(mark(), ''); openTune(); } else history.replaceState(mark(), ''); } catch { if (linked()) openTune(); }
window.SawSmith = {S, mic, forge, get run() { return run; }, get screen() { return screen; }};
}
