/* game.js: the screens of Saw Smith, and the loop that ties the mic, the rules and the picture together */
{
const C = window.SmithCore, K = window.SmithInk, $ = id => document.getElementById(id), forge = new Forge(), mic = new Mic(), calm = !!window.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
/* what this device remembers: the saw's lowest and highest note, and the last choices */
const ZOOM = [1, 1.5, 2, 3], KEY = 'sawsmith.v1', S = {saw: null, voice: null, by: 'saw', tune: 'ode', part: {}, nudge: {}, mode: 'wait', rate: .5, zoom: 1, beat: true}; try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
if (!(S.saw && S.saw.hi - S.saw.lo >= 3)) S.saw = null; if (!(S.voice && S.voice.hi - S.voice.lo >= 3)) S.voice = null; delete S.skipped; if (!['saw', 'sing', 'say'].includes(S.by)) S.by = 'saw'; if (!['wait', 'roll'].includes(S.mode)) S.mode = 'wait'; if (![.25, .5, .75, 1].includes(S.rate)) S.rate = .5; if (!ZOOM.includes(S.zoom)) S.zoom = 1; if (typeof S.nudge !== 'object' || !S.nudge) S.nudge = {}; if (typeof S.part !== 'object' || !S.part) S.part = {};
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
let tune = TUNES.find(t => t.id === S.tune) || TUNES.find(t => t.id === 'ode'); const part = () => tune.parts.find(p => p.id === S.part[tune.id]) || tune.parts[0], shift = () => S.by === 'saw' ? S.nudge[tune.id] || 0 : 0;
const USUAL = {lo: 65, hi: 86};      // only for the drawing, until the saw is set up
/* saws get swapped, so the first song of every visit starts with the lowest note. A visit is over after 45 minutes with no playing */
let tunedAt = -1e9; const VISIT = 45 * 60, tuned = () => S.by !== 'saw' || performance.now() / 1000 - tunedAt < VISIT, stamp = () => { if (S.by === 'saw') tunedAt = performance.now() / 1000; };
let talk = null, heardAt = 0, screen = 'home', run = null, stage = null, last = 0, watch = false, deaf = 0, nextHalf = 0, sung = 0, pop = null, lock = null, asking = 0;

const show = (id, deepAs) => { screen = id; for (const s of document.querySelectorAll('.scr')) s.hidden = s.id !== id; $(id).scrollTop = 0; window.SawBar?.show(id !== 'play' && id !== 'saw'); level(deepAs ?? LEVEL[id]); };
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
const trouble = t => { $('trouble').textContent = t; $('trouble').hidden = !t; $('tune').classList.toggle('stuck', !!t); };

/* ---------- the tune ---------- */
const CATS = [['easy', 'Easy first ones'], ['christmas', 'Christmas'], ['classical', 'Classical'], ['custom', 'Custom']].filter(([id]) => TUNES.some(t => t.cat === id));
/* difficulty in saw teeth, 1 to 10. A tune shows the teeth of its hardest part, and the numbers from its easiest to its hardest */
const toothy = n => `<svg class="teeth10" viewBox="0 0 104 20" role="img" aria-label="${n} of 10 teeth">${Array.from({length: 10}, (_, i) => `<path class="${i < n ? 't' : ''}" fill="${i < n ? '#ff7a3c' : '#1c2124'}" d="M${i * 10.4 + .5} 20V9L${i * 10.4 + 9.9} 0V20Z"/>`).join('')}</svg>`, rated = (t, p) => p.teeth ||= C.teeth(C.pick(t, p), p.bpm), span = t => { const a = t.parts.map(p => rated(t, p)); return [Math.min(...a), Math.max(...a)]; }, many = t => { const [a, b] = span(t); return `<span class="many">${toothy(b)}<span>${a === b ? a : a + ' to ' + b}</span></span>`; };
$('cats').innerHTML = CATS.map(([id, name]) => { const n = TUNES.filter(t => t.cat === id).length; return `<button data-v="${id}">${name}<small>${n} ${n === 1 ? 'song' : 'songs'}</small></button>`; }).join('');
const cat = () => CATS.some(c => c[0] === S.cat) ? S.cat : 'christmas', middle = (v, how) => { const b = [...$('cats').children].find(b => b.dataset.v === v); if (b) $('cats').scrollTo?.({left: b.offsetLeft - ($('cats').clientWidth - b.offsetWidth) / 2, behavior: how}); };
const drawList = () => { press($('cats'), cat()); $('list').innerHTML = TUNES.filter(t => t.cat === cat()).map(t => `<button data-v="${t.id}" class="${t.id === tune.id ? 'on' : ''}"><span class="top">${t.name}<small>${t.id === 'ode' ? 'Beethoven. Start here.' : t.game ? 'aka ' + t.game.replace(/ in (Pump It Up|DDR)/g, '') : t.by || ''}</small></span>${many(t)}</button>`).join(''); };
const pickCat = (v, move) => { if (v !== cat()) { S.cat = v; keep(); drawList(); } if (move) middle(v, calm ? 'auto' : 'smooth'); };
$('cats').onclick = e => { const b = e.target.closest('button'); if (b) pickCat(b.dataset.v, true); };
/* whichever card is nearest the middle when the swipe comes to rest is the open one */
let resting = 0; $('cats').addEventListener('scroll', () => { clearTimeout(resting); resting = setTimeout(() => { if (screen !== 'tunes') return; const box = $('cats'), mid = box.scrollLeft + box.clientWidth / 2; pickCat([...box.children].sort((a, b) => Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) - Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid))[0].dataset.v); }, 90); }, {passive: true});
/* a sideways swipe over the songs turns the page too */
let from = null; $('list').addEventListener('touchstart', e => { const t = e.touches[0]; from = e.touches.length === 1 ? [t.clientX, t.clientY] : null; }, {passive: true}); $('list').addEventListener('touchend', e => { if (!from) return; const t = e.changedTouches[0], x = t.clientX - from[0], y = t.clientY - from[1]; from = null; if (Math.abs(x) < 60 || Math.abs(x) < 2 * Math.abs(y)) return; const i = CATS.findIndex(c => c[0] === cat()) + (x < 0 ? 1 : -1); if (CATS[i]) pickCat(CATS[i][0], true); });
$('list').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.tune = b.dataset.v; tune = TUNES.find(t => t.id === S.tune); S.cat = tune.cat; keep(); openTune(); };
const openList = () => { halt(); drawList(); show('tunes'); middle(cat(), 'auto'); };
/* all parts of a tune keep one place on the saw. Only a tune wider than the saw is placed part by part */
const letters = (notes, home) => { const to = C.tonicOf(tune, part()), k = home - C.homeOf(tune, part()); for (const n of notes) n.name = C.moved(n.letter, to, k); };
const place = () => {
  const notes = C.pick(tune, part()), base = C.homeOf(tune, part()), every = tune.parts.flatMap(p => C.pick(tune, p).map(n => ({s: n.s + C.homeOf(tune, p) - tune.home}))); let home, over = false, under = false;
  if (S.by === 'saw') { const all = C.fit(every, S.saw, tune.home); home = (all.ok ? all.home + base - tune.home : C.fit(notes, S.saw, base).home) + shift(); }
  /* a voice: written around the middle of the staff. When singing, the tune then moves to the note the person starts on */
  else home = S.by === 'sing' ? 60 + base % 12 : base;
  /* with the lowest and highest note known, it goes where the whole tune sits best between them. The printed key stays if it fits in any octave */
  if (S.by === 'sing' && S.voice) { const s = every.map(n => n.s), a = Math.min(...s), z = Math.max(...s), mid = (S.voice.lo + S.voice.hi - a - z) / 2, same = tune.home + 12 * Math.round((mid - tune.home) / 12), fits = same + a >= S.voice.lo - .5 && same + z <= S.voice.hi + .5; home = 60 + (((fits ? same : Math.round(mid)) + base - tune.home) % 12 + 12) % 12; if (home === 66) home = 65; }
  if (S.by === 'saw' && ((home % 12) + 12) % 12 === 6) home += S.saw && !S.saw.guess && Math.max(...notes.map(n => n.s)) + home + 1 > S.saw.hi + .4 ? -1 : 1;      // do on F♯ needs six sharps and an E♯. Right next to it is easier to read
  if (S.by === 'saw' && S.saw) { const s = notes.map(n => home + n.s); over = !S.saw.guess && Math.max(...s) > S.saw.hi + .5; under = Math.min(...s) < S.saw.lo - .5; }
  letters(notes, home); return {notes, home, over, under};
};
/* how many rows the parts take on a 360 wide phone, a bit over 7 across for each letter. More than two, and they become one row to swipe */
const rows = P => { let n = 1, x = 0; for (const p of P) { const w = p.name.length * 7.2 + 23; if (x && x + w > 332) { n++; x = 0; } x += w + 6; } return n; };
const drawTune = () => {
  const P = tune.parts, p = place(), n = p.notes[0], fast = Math.min(...p.notes.map(n => n.d)) * 60 / part().bpm / S.rate;
  if ($('lines').dataset.t !== tune.id) { $('lines').dataset.t = tune.id; $('lines').innerHTML = P.map(p => `<button data-v="${p.id}">${p.name}</button>`).join(''); } $('lines').classList.toggle('swipe', rows(P) > 2); $('parts').hidden = P.length < 2;
  $('tuneName').textContent = tune.name; press($('lines'), part().id); press($('how'), S.mode); $('howNote').textContent = S.mode === 'wait' ? 'Each note stops until you hit it.' : 'The notes never stop. Early or late is fine.'; press($('speeds'), S.rate); press($('zooms'), S.zoom); $('starts').innerHTML = `Starts on <b>${n.name}</b>. Move it:`;
  const hard = rated(tune, part()); $('rate').innerHTML = toothy(hard) + `<span>How hard: ${hard}</span>`; press($('by'), S.by); $('startRow').hidden = S.by !== 'saw'; $('mySaw').hidden = S.by === 'say'; $('mySaw').textContent = S.by === 'sing' ? 'My range' : 'Retune'; $('sayNote').hidden = S.by === 'saw'; $('sayNote').textContent = S.by === 'sing' ? 'Hum or sing. Start on any note you like, and the tune moves to you.' : 'Say each letter name as it comes. The mic hears you speak, not which letter.';
  $('also').hidden = !(S.by !== 'sing' && p.notes.some(n => n.letter === 'E♯') && (p.home - C.homeOf(tune, part())) % 12 === 0);
  $('quick').hidden = !(S.mode === 'roll' && fast < QUICK); $('quick').textContent = 'The quickest notes here go by too fast for the mic. Slower catches them.';
  $('tooWide').hidden = !p.over && !p.under; if (!$('tooWide').hidden) $('quick').hidden = true;      // one line of advice at a time
  $('tooWide').textContent = p.over && p.under ? S.mode === 'wait' ? 'This is wider than your saw. You can skip a note you can’t reach.' : 'This is wider than your saw. Some notes will pass you by.' : p.over ? 'It goes too high for your saw here. Tap Lower.' : 'It goes too low for your saw here. Tap Higher.';
};
const QUICK = .23;      // seconds. Shorter notes than this are often missed in the tests
const choose = (box, f) => box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; f(b.dataset.v); keep(); drawTune(); });
choose($('lines'), v => S.part[tune.id] = v); choose($('how'), v => S.mode = v); choose($('by'), v => S.by = v); choose($('speeds'), v => S.rate = +v); choose($('zooms'), v => S.zoom = +v); $('toList').onclick = openList;
const nudge = d => { const was = place().home; for (let i = 0; i < 2 && place().home === was; i++) S.nudge[tune.id] = C.clamp(shift() + d, -12, 12); keep(); drawTune(); const p = place(); forge.ping(p.home + p.notes[0].s); }; $('down').onclick = () => nudge(-1); $('up').onclick = () => nudge(1);
const openTune = why => { halt(); trouble(why || ''); drawTune(); show('tune'); const on = $('lines').querySelector('[aria-pressed=true]'); if (on) $('lines').scrollLeft = on.offsetLeft - 60; };
/* a link can open a tune: saw-smith/index.html#mountain-king. The names are the ones Full pieces uses */
const linked = () => { const h = decodeURIComponent(location.hash.slice(1)).split('/'), t = TUNES.find(t => t.link === h[0]); if (!t) return false; tune = t; S.tune = t.id; S.cat = t.cat; if (t.parts.some(p => p.id === h[1])) S.part[t.id] = h[1]; keep(); return true; };
addEventListener('hashchange', () => { if (linked()) openTune(); });

/* ---------- finding the ends of the saw, or of a voice ---------- */
const voiced = () => S.by === 'sing', mine = () => voiced() ? S.voice : S.saw; let ears = new Hearing(), voiceAsked = false;
let side, hold, got, hush = 0, armed = false, first = null, fresh = false, rings = 0;
const ASK = {lo: ['Your lowest note', 'Play the lowest note that feels comfortable, and hold it.'], hi: ['Your highest note', 'Push the tip down and bow nearer to it. Hold the note.']}, SING = {lo: ['Your lowest note', 'Hum or sing as low as feels easy, and hold it.'], hi: ['Your highest note', 'Now go as high as feels easy, and hold it.']};
let pic = null, heard = 0, deep = 0, sawLast = 0; const tell = t => { if ($('sawGot').textContent !== t) $('sawGot').textContent = t; };
const gotIt = () => `Got ${C.both(got[side])}. ${side === 'lo' ? 'Tap Next, or try lower.' : 'Tap Done, or try higher.'}`, near = () => mine() && !mine().guess && Math.abs(got.lo - mine().lo) <= 2;
const askSaw = s => { side = s; hold = new C.Hold(.5, voiced() ? 1.5 : 1); hush = rings = 0; armed = fresh = voiced(); ears = new Hearing(); $('sawNote').hidden = voiced(); $('micCheck').hidden = !voiced(); $('cowin').hidden = voiced(); if (!voiced()) $('micLine').hidden = true; $('sawPic').setAttribute('aria-label', voiced() ? 'A ball that grows when the mic hears you, and goes up and down with your note' : 'The saw player bending the saw. A dot shows where your note sits'); first = null; sawLast = performance.now() / 1000; [$('sawAsk').textContent, $('sawHow').textContent] = (voiced() ? SING : ASK)[s]; tell(''); $('sawNote').textContent = ''; heard = performance.now() / 1000; deep = 0; $('sawNext').disabled = true; $('sawNext').textContent = s === 'lo' ? 'Next' : 'Done'; $('sawSkip').textContent = (s === 'lo' ? mine() : near()) ? 'Same as last time' : 'Skip this'; if (pic) pic.b = null; };
const opening = b => { for (const i of ['go', 'goVoice', 'mySaw', 'start', 'again', 'resaw']) $(i).disabled = b; };
/* opens the mic. Gives true when the page can go on: not when it failed, and not when the person has moved on meanwhile */
const openMic = async () => { const my = ++asking; mic.voice = S.by !== 'saw'; opening(true); const why = await mic.start(forge, () => openTune('The mic stopped. Tap Play to start it again.')).catch(() => 'The mic didn’t start. Tap Play to try again.'); if (my !== asking) return false; opening(false); if (why === 'late') return false; if (why || document.hidden) { openTune(why); return false; } return true; };
/* a phone that gives only silence gets one more try, with its call setting on */
const revive = async () => { if (!mic.dead || !mic.voice || mic.plain) return; mic.plain = true; const my = asking; mic.stop(); const why = await mic.start(forge, () => openTune('The mic stopped. Tap Play to start it again.')).catch(() => ''); if (why && why !== 'late' && my === asking) openTune(why); };
const openSaw = async () => { if (!await openMic()) return; got = {}; if (voiced()) { voiceAsked = true; mic.throat.need = .62; } askSaw('lo'); show('saw', after === 'first' ? 1 : 3); awake(true); tick(); };
/* the same for a voice. The ball shows at every moment what the mic gets, and the words say what's missing */
const voiceLook = t => {
  const m = mic.hear(), h = hold.hear(t, m); ears.hear(t, m, mic.level); pic ||= new Stage($('sawPic'), calm); pic.voice({ear: ears, name: ears.note == null ? '' : C.name(ears.note), side, full: hold.full || 0, got}, t, t - sawLast); if (ears.kind === 'quiet') fresh = true; sawLast = t; $('sawNote').textContent = '';
  if (h != null && (fresh || got[side] == null || (side === 'lo' ? h < got.lo - .3 : h > got.hi + .3 || h <= got.lo - 4))) { got[side] = h; fresh = false; }
  if (side === 'hi' && got.hi != null && got.hi <= got.lo - 4) [got.lo, got.hi] = [got.hi, got.lo];      // the low one came second
  const close = side === 'hi' && got.hi != null && got.hi - got.lo < 4, has = got[side] != null && !close; $('sawNext').disabled = !has;
  tell(ears.kind === 'note' && !has ? close ? 'That’s very close to your lowest. Go higher.' : 'I hear you. Keep holding.' : has ? gotIt() : ears.kind === 'sound' ? ears.forr > .6 ? 'I hear you. Now hold one steady note.' : 'I hear you.' : ears.forr > 3 ? 'Too quiet for me. Hum louder, or bring the phone closer.' : 'I’m listening. Go ahead.');
  if (!$('micLine').hidden) { const s = mic.set, on = b => b == null ? '?' : b ? 'on' : 'off'; $('micLine').textContent = `level ${mic.level.toFixed(4)} | room ${ears.room.toFixed(4)} | clear ${mic.throat.clear.toFixed(2)} | note ${m == null ? 'none' : m.toFixed(1) + ' ' + C.name(m)} | boost ${on(s.autoGainControl)}, echo ${on(s.echoCancellation)}, noise ${on(s.noiseSuppression)} | ${s.sampleRate || forge.x.sampleRate} Hz${mic.plain ? ' | second try' : ''}`; }
};
$('micCheck').onclick = () => { $('micLine').hidden = !$('micLine').hidden; };
const sawLook = t => {
  /* a saw rings on. What was already sounding when the page asked doesn't count: it waits for a moment of quiet, or for the pitch to move. After each quiet moment a new note replaces the one before, so a wrong one is easy to fix */
  if (voiced()) return voiceLook(t);
  let m = mic.hear(); hush = m == null ? hush + t - sawLast : 0; if (hush > .25) { armed = true; fresh = true; } if (!armed && m != null) { first ??= m; if (Math.abs(m - first) > 1.5) armed = true; else m = null; }
  const ringing = !armed && first != null; rings = ringing ? rings + t - sawLast : 0; const h = hold.hear(t, m), now = m ?? (hold.p.length ? hold.p.at(-1).m : null); pic ||= new Stage($('sawPic'), calm); pic.find({m: now, side, full: hold.full, got: got[side]}, t, t - sawLast); sawLast = t; if (now != null) $('sawNote').textContent = C.name(now);
  if (m != null || ringing) { heard = t; if (deep < 4 && /^(Can|That’s too|Let)/.test($('sawGot').textContent)) tell(got[side] == null ? '' : gotIt()); } deep = m == null && mic.low() ? deep + 1 : Math.max(0, deep - (m != null ? 3 : .2)); if (deep > 12) { heard = t; tell('That’s too low for the game to hear. Bend a bit more.'); } else if (rings > 1.5) tell('Let the saw go quiet, then play your note.'); else if (t - heard > 5) tell('Can’t hear you. Come closer.'); if (h == null) return;
  if (fresh || got[side] == null || (side === 'lo' ? h < got.lo - .3 : h > got.hi + .3)) { got[side] = h; fresh = false; }
  if (side === 'hi' && got.hi - got.lo < 5) { tell('That’s very close to your lowest. Bend it more.'); $('sawNext').disabled = true; return; }
  tell(gotIt()); $('sawNext').disabled = false;
};
/* the lowest note is what a tune is placed by. In a song the highest is only asked for on a new saw: the first time, or when the lowest has moved by more than two half steps. Retune on the tune screen always asks both */
const newSaw = saw => { if (voiced()) { S.voice = {lo: saw.lo, hi: saw.hi}; keep(); return sawDone(); } if (!S.saw || Math.abs(saw.lo - S.saw.lo) > 1) S.nudge = {}; S.saw = saw; keep(); sawDone(); };
$('sawNext').onclick = () => { if (side === 'hi') return newSaw({lo: got.lo, hi: got.hi}); if (!voiced() && after === 'play' && near() && S.saw.hi - got.lo >= 5) return newSaw({lo: got.lo, hi: S.saw.hi}); askSaw('hi'); };
$('sawOver').onclick = () => { got = {}; askSaw('lo'); };
$('sawSkip').onclick = () => { if (side === 'hi' && voiced() && !near()) return sawDone(); if (side === 'hi') return newSaw(near() ? {lo: got.lo, hi: mine().hi} : {lo: got.lo, hi: got.lo + 19, guess: true}); sawDone(); };
/* after = where the set-up goes when it's done. first: the first time ever, on to the easiest line, ready to play. tune: back to the tune. play: straight into the song */
let after = 'first'; const sawDone = () => { stamp(); if (after === 'play') return begin(false); if (after === 'first') { tune = TUNES.find(t => t.id === 'ode'); S.tune = tune.id; S.part[tune.id] = tune.parts[0].id; keep(); } openTune(); };
$('mySaw').onclick = () => { after = 'tune'; openSaw(); }; 
/* the first question: a saw or a voice. Each asks for its lowest and highest note the first time */
$('go').onclick = () => { S.by = 'saw'; keep(); after = 'first'; S.saw || tuned() ? openList() : openSaw(); }; $('goVoice').onclick = () => { S.by = 'sing'; keep(); after = 'first'; S.voice || voiceAsked ? openList() : openSaw(); };
/* Retune in the middle of a song: the song stops, the mic stays on, and after the lowest note the same song starts over */
$('retune').onclick = $('resaw').onclick = () => { const was = watch; cancelAnimationFrame(halt.id); run = null; forge.hush(); if (S.by !== 'saw') return begin(false, true); after = was ? 'tune' : 'play'; openSaw(); };

/* ---------- playing ---------- */
const begin = async (listen, wary = false) => {
  if (!listen && (!tuned() || voiced() && !S.voice && !voiceAsked)) { after = 'play'; return openSaw(); }
  trouble(''); try { forge.wake(); } catch {} if (listen) { asking++; opening(false); mic.stop(); } else if (!await openMic()) return;
  const p = place(); watch = listen; run = new C.Run({notes: p.notes, home: p.home, bpm: part().bpm, rate: S.rate, mode: listen ? 'roll' : S.mode, by: listen ? 'saw' : S.by, wary}); talk = new Talk(); heardAt = 0; if (mic.throat) mic.throat.need = S.by === 'say' ? .55 : .62; if (!listen) stamp(); landing = null; stage ||= new Stage($('stage'), calm); stage.fresh(); nextHalf = Math.ceil(run.pos * 2); sung = 0; deaf = 0; pop = null; last = 0;
  $('ping').hidden = $('skip').hidden = listen || S.mode === 'roll'; if (S.by === 'say') $('ping').hidden = true; if (S.by === 'sing' && !listen) $('ping').hidden = $('skip').hidden = false; ears = new Hearing(); $('hear').hidden = listen || S.by === 'saw'; $('retune').hidden = $('resaw').hidden = S.by === 'say'; $('beat').hidden = !listen && S.mode === 'wait'; drawBeat(); drawZoom(); $('said').textContent = said = ''; show('play'); awake(true); tick();
};
const drawBeat = () => { $('beat').textContent = S.beat ? 'Beat is on' : 'Beat is off'; };
$('start').onclick = () => begin(false); $('listen').onclick = () => begin(true); $('again').onclick = () => begin(watch); $('other').onclick = () => openTune(); $('stop').onclick = () => openTune();
/* how far apart the notes are, which is how fast they come in. The song itself stays as fast as it was */
const drawZoom = () => { $('zoom').textContent = `Scroll ${S.zoom}x`; }; $('zoom').onclick = () => { S.zoom = ZOOM[(ZOOM.indexOf(S.zoom) + 1) % ZOOM.length]; keep(); drawZoom(); };
$('beat').onclick = () => { S.beat = !S.beat; keep(); drawBeat(); };
$('ping').onclick = () => { const n = run?.target; if (n) { run.ear.p.length = 0; deaf = performance.now() / 1000 + forge.ping(n.m + run.own); pop = {t: 'Listen', c: K.spark, till: deaf}; } };
let skipAt = 0; $('skip').onclick = () => { const now = performance.now(); if (now - skipAt < 350) return; skipAt = now; run?.skip(); };
const halt = () => { asking++; opening(false); cancelAnimationFrame(halt.id); halt.id = 0; run = null; forge.hush(); mic.stop(); awake(false); };

/* the sounds a moment ahead of the picture, so they land together */
const sounds = () => {
  const ahead = .16 * run.bps, late = forge.late, at = b => Math.max(forge.now, forge.now + (b - run.pos) / run.bps - late);
  if (run.mode === 'roll' && !run.finding) while (nextHalf / 2 < run.pos + ahead && nextHalf / 2 < run.end) { const b = nextHalf / 2; if (S.beat || b < 0) forge.beat(nextHalf, at(b), tune.bar, b < 0, !watch && S.by !== 'saw'); nextHalf++; }
  if (watch) while (sung < run.notes.length && run.notes[sung].t < run.pos + ahead) { const n = run.notes[sung++]; forge.sing(n.m, at(n.t), n.d / run.bps, sung === 1); }
};
/* what the mic gets, all through the song */
/* the letter for what's sung, as this tune's own staff writes it, counted from the singer's own tuning */
const heardName = () => { const m = Math.round(ears.note - (run.own || 0)), n = run.notes.find(n => (n.m - m) % 12 === 0); if (n) return n.name; const from = C.homeOf(tune, part()), tonic = C.tonicOf(tune, part()); return C.spell(m, {home: run.home, tonic: C.moved(tonic, tonic, run.home - from)}); };
const drawHear = deafNow => { const h = $('hear'), k = deafNow ? '' : ears.kind; if (h.dataset.k !== k) { h.dataset.k = k; h.className = 'hear ' + (k === 'quiet' ? 'hush' : k); } $('hearBar').style.transform = `scaleX(${deafNow ? 0 : ears.bar.toFixed(3)})`; const t = deafNow ? 'Playing you the note' : k === 'note' && S.by === 'sing' ? 'I hear ' + heardName() : k === 'quiet' ? ears.forr > 2.5 ? 'Too quiet for me' : 'Listening' : S.by === 'sing' ? ears.forr > .6 ? 'I hear you. Hold one note' : 'I hear you' : 'I hear you'; if ($('hearSay').textContent !== t) $('hearSay').textContent = t; };
const lost = () => S.by === 'saw' ? {t: 'Can’t hear you. Come closer.'} : ears.kind === 'sound' ? {t: 'I hear you', sub: 'Hold one steady note'} : {t: S.by === 'sing' ? 'Hum a bit louder' : 'A bit louder'};
const word = (look, now) => {
  if (look.finding) return look.wary ? {t: 'Stop for a moment'} : run.quiet > (S.by === 'saw' ? 10 : 5) ? lost() : look.full > .05 ? {t: 'Keep holding', c: K.on} : now < deaf ? {t: 'Listen'} : {t: 'Hum your first note', sub: 'Any note is fine'};
  if (pop && pop.till > now) return pop; pop = null; const n = look.n; if (run.pos < 0 && run.mode === 'roll') return {t: 'Get ready'}; if (watch) return {t: 'Listen'}; if (!n) return {t: ''}; if (look.early) return {t: 'Get ready'}; if (run.quiet > (S.by === 'saw' ? 10 : 5)) return lost();
  if (S.by === 'say') return look.on ? {t: 'Got it', c: K.on} : {t: `Say ${n.name}`}; if (S.by === 'sing') { if (look.on) return {t: 'Hold it', c: K.on}; if (look.m == null) return {t: `Hum or sing ${n.name}`}; if (look.travel) return {t: 'Keep going', c: K.spark}; return look.off < 0 ? {t: 'Go higher', c: K.low} : {t: 'Go lower', c: K.high}; }
  if (look.on) return {t: n.again ? 'One stroke each' : 'Hold it', c: K.on}; if (look.m == null) return run.mode === 'wait' ? {t: `Play ${n.low ? 'low ' : ''}${n.label}, ${n.name}`} : {t: ''}; if (look.travel) return {t: 'Keep going', c: K.spark}; return look.off < 0 ? {t: 'Go higher', c: K.low, sub: 'Bend more'} : {t: 'Go lower', c: K.high, sub: 'Bend less'};
};
/* no glow when it was only close, because then it may have been its neighbour */
const GRADE = {dead: {t: 'Dead on', c: K.spark}, good: {t: 'Good', c: K.on}, close: {t: 'Close', c: K.soft}}; let landing = null;
const callOut = (n, now) => { landing = {n, now}; };
/* the letter name of the note is always there, big and faint. It comes up a moment before its note, and glows when the note is landed */
const bigName = now => {
  const lit = landing && now - landing.now < .5, row = !watch && run.streak > 3; let n = null; if (run.mode === 'wait') n = run.target || run.notes.at(-1); else for (const x of run.notes) if (x.t - .4 <= run.pos) n = x; else break; n = lit ? landing.n : n || run.notes[0]; const glow = landing?.n === n && (watch || n.how !== 'close') ? Math.max(0, 1 - (now - landing.now) / .9) : 0;
  return {t: n.name, sub: /[♯♭]/.test(n.name) ? C.loud(n.name) : row ? run.streak + ' in a row' : '', at: n.i, glow, c: S.by === 'saw' && !watch && glow && !n.dead ? K.on : K.spark};
};
const tick = () => { cancelAnimationFrame(halt.id); halt.id = requestAnimationFrame(frame); };
let odd = false, said = '', saidAt = 0;
const frame = ms => {
  const now = performance.now() / 1000; if (screen === 'saw') { revive(); if (odd = !odd) sawLook(now); return tick(); } if (screen !== 'play' || !run) return;
  const dt = Math.min(.1, last ? (ms - last) / 1000 : 0); last = ms;
  if (watch) { const n = run.notes.find(n => run.pos >= n.t - .02 && run.pos < n.t + n.d * .92); run.hear(n ? n.m : null); } else if (revive(), odd = !odd) { const m = now < deaf ? null : mic.hear(); run.hear(m); if (S.by === 'say' && talk.hear(heardAt ? now - heardAt : .03, m, mic.level)) run.said(); if (S.by !== 'saw') { ears.hear(now, m, now < deaf ? 0 : mic.level); drawHear(now < deaf); } heardAt = now; }
  sounds(); const look = run.step(dt, now < deaf || watch); if (run.found) { run.found = false; letters(run.notes, run.home); nextHalf = Math.ceil(run.pos * 2); if (run.mode === 'roll') { $('ping').hidden = $('skip').hidden = true; forge.sing(run.notes[0].m + run.own, forge.now + .05, 2 / run.bps, true); } } if (watch) look.on = look.m != null, look.n = run.notes.find(n => n.t + n.d > run.pos) || null;
  for (const n of look.done) { if (n.state !== 'hit') continue; if (!watch && !n.more && S.by !== 'say') pop = {...GRADE[n.how], till: now + .5}; if (watch || S.by === 'say' || n.how !== 'close') callOut(n, now); }
  const say = word(look, now), s = run.pos < 0 && run.mode === 'roll' && !run.finding ? String(Math.ceil(-run.pos)) : ''; if (say.t !== said && now > saidAt + .8) { $('said').textContent = said = say.t; saidAt = now; } stage.show({run, look, bar: tune.bar, mode: watch ? 'watch' : run.mode, saw: S.saw || USUAL, zoom: S.zoom, word: say, count: s, voice: S.by !== 'saw', value: part().value, hint: S.by === 'saw' ? '' : S.by === 'sing' ? watch ? 'Sing along' : 'Sing high or low' : watch ? 'Say it along' : 'Say it in time', name: bigName(now)}, dt);
  $('far').style.width = C.clamp(run.pos / run.end, 0, 1) * 100 + '%'; const hit = run.notes.filter(n => n.state === 'hit').length; $('tally').textContent = watch ? '' : run.streak > 3 && run.mode === 'roll' ? run.streak + ' in a row' : hit + ' of ' + run.notes.length;
  if (run.finding) $('skip').disabled = false; else if (run.mode === 'wait') $('skip').disabled = !run.target || run.pos < run.target.t - .3;
  if (run.over) return finish(); tick();
};
const num = n => (n.low ? 'low ' : '') + n.label, finish = () => {
  const r = run.sum(), N = run.notes, w = watch; if (w) return openTune(); halt(); const all = r.hit === r.all;
  $('endSay').textContent = all && r.solid > r.all * .6 ? r.dead > r.all * .8 ? 'White hot' : 'All forged' : r.solid / r.all > .6 ? 'Red hot' : r.solid / r.all > .25 ? 'Warming up' : 'Still cold';      // goes by the notes that were better than close
  $('nums').style.gridTemplateColumns = S.by === 'say' ? '1fr 1fr' : ''; $('nums').innerHTML = [[`${r.hit} of ${r.all}`, 'notes hit'], ...(S.by === 'say' ? [] : [[r.dead, 'dead on']]), [r.best, 'longest run']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
  $('strip').innerHTML = N.map(n => `<i class="${n.state === 'hit' ? n.dead ? 'dead' : 'hit' : ''}"></i>`).join(''); $('strip').setAttribute('aria-label', `${r.hit} of ${r.all} notes hit, ${r.dead} dead on`);
  const lean = r.hit > 4 && Math.abs(r.off) > 18 ? ` You sit a little ${r.off < 0 ? 'low' : 'high'}${S.by === 'sing' ? '' : r.off < 0 ? '. Bend a touch more' : '. Bend a touch less'}.` : '';
  $('tip').textContent = S.by === 'say' && r.hit ? 'The mic hears you speak, not which letter. That part is up to you.' : r.hit ? (r.pair ? `Trickiest bit: ${r.pair.a.name} to ${r.pair.b.name} (${num(r.pair.a)} to ${num(r.pair.b)}).` : r.hard ? `Trickiest note: ${r.hard.n.name} (${num(r.hard.n)}).` : r.hit === r.all ? 'No note gave you trouble.' : '') + lean : 'If the mic didn’t hear you, get the phone closer'  + (S.by === 'saw' ? ' to the saw.' : '.'); show('end');
};
/* leaving the page turns the mic off */
document.addEventListener('visibilitychange', () => { if (document.hidden && (screen === 'play' || screen === 'saw')) openTune(watch ? '' : 'The mic went off when you left the page.'); }); addEventListener('pagehide', () => { if (screen === 'play' || screen === 'saw') openTune(); });
/* where to open: the tune in the link, or, after a reload, about where it was */
try { const st = history.state; if (st?.smith > 0) { at = st.smith; floor = st.floor || 0; at > 1 ? openTune() : openList(); } else if (linked()) { at = floor = 2; history.replaceState(mark(), ''); openTune(); } else history.replaceState(mark(), ''); } catch { if (linked()) openTune(); }
window.SawSmith = {S, mic, forge, get run() { return run; }, get screen() { return screen; }};
}
