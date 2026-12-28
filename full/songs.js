/* songs.js: the song practice page. Needs roll.js, sound.js, ear.js, loop.js, midi.js, songs-data.js and snip.js. */
{
const FULL = document.documentElement.hasAttribute('data-full');                         // the Full pieces page: old tunes that are free to print (classical.js), with their whole sheet (score.js)
const SONGS = FULL ? window.CLASSICAL.map(s => { const f = SawSongs.fill(s); return {...f, home: s.home, home0: s.home, parts: s.parts.map((q, i) => ({...f.parts[i], home: q.home || s.home}))}; }) : SawSongs.all();                                      // snip.js fills in what a short entry leaves out
const $ = id => document.getElementById(id);                         // a piece is 4 bars. piece -1 is the whole part
const PREVIEW = document.documentElement.hasAttribute('data-preview');                    // a preview copy: no video, no mic
const clock = SawLoop.clock;
const BAR = 44;                                                    // how tall the top bar is (topbar.js). The strip lands right under it
const TOP = FULL || document.querySelector('.sawBar') ? BAR : 0
const KEEP = FULL ? 'sawfull.v1' : 'sawsongs.v1';
let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch {}
kept = {notes: {}, home: {}, ...kept};
const phone = () => innerWidth <= 760;                                                       // songs.css has the phone layout under the same width
const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(kept)); } catch {} };

let song = SONGS.find(s => s.id === kept.song) || SONGS[0], part = song.parts.find(p => p.id === kept.part) || song.parts[0], piece = -1;
let len = 1, cursor = 0, sel = -1, mode = '', linked = '', fewer = false, clip = 0, raf = 0, live = null, back = {}, fwd = {}, frames = [], vb = 0, recVideo = false, clickOn = true, drumsOn = false, tuneOn = false;
const band = new Band(), roll = new SongRoll($('roll'), {...SawStrip, onTap: pick, onScrub: b => { if (!mode) { sel = -1; cursor = Math.round(b * 2) / 2; show(); } }});

/* ---- the notes ---- */
const beatsOf = p => SawSongs.beatsOf(p, song), PIECE = () => song.bar * 4;
const pieces = () => part.uneven ? 1 : Math.ceil(beatsOf(part) / PIECE()), line = () => part.uneven ? beatsOf(part) : song.bar;      // uneven = its bars are not all the same length: no bar lines, and beats are counted
const at0 = () => piece < 0 ? 0 : piece * PIECE();                                           // the beat of this part where the view starts
const size = () => piece < 0 ? beatsOf(part) : Math.min(PIECE(), beatsOf(part) - piece * PIECE());
const long = () => part.uneven ? `${size()} beats` : `${size() / song.bar} bars`;
const key = () => song.id + '/' + part.id;                                                // notes are kept for the whole part
const turn = () => song.home - song.home0, home = () => (kept.home[song.id] ?? song.home0) + turn();      // turn = this part is in another key than the song
/* notes from a MIDI file the person opened. Beat 1 of the file is lined up with the record's beat 1; the first part's nudge counts for every part that has none of its own */
const fileOf = () => kept.file?.[song.id], movedBy = f => f.shift[part.id] ?? f.shift[song.parts[0].id] ?? 0;
const fromFile = () => { const f = fileOf(); if (!f || part.start == null) return []; const up = home() - song.home + f.up, a = Math.round(part.start * song.bpm / 60) + movedBy(f), z = a + beatsOf(part);
  return f.notes.filter(n => n[0] + n[1] > a && n[0] < z).map(([t, d, m]) => { const s = Math.max(t, a); return {t: s - a, d: Math.min(t + d, z) - s, m: m + up}; }); };
const all = () => kept.notes[key()] || (part.tune ? SongRoll.tune(part.tune, {home: home(), scale: song.scale}) : fromFile());
/* ---- beginner, medium, full (levels.js) ---- */
const LEVELS = [['beginner', 'Beginner', '4 bars, slow'], ['medium', 'Medium', 'the whole part'], ['full', 'Full', FULL ? 'every bar' : 'full speed']], level = () => linked || kept.level || 'beginner', plan = () => Levels.plan(song, level());
const ears = () => !song.free && !!kept.notes[key()]?.length;                              // notes the person tapped in themselves: green, never thinned out, only on this device
/* Full pieces: always the real notes. Beginner is slow and short, and Fewer notes thins them out. Everything 5 bars or shorter opens whole */
const startOf = p => FULL && !p.sections && plan().bars && beatsOf(p) / song.bar > 5 ? 0 : -1, signs = () => !fewer;
const shown = () => FULL ? fewer ? Levels.make(all(), 'beginner', {bar: song.bar, bpm: song.bpm}) : all() : level() === 'full' || ears() ? all() : Levels.make(all(), level(), {bar: song.bar, bpm: song.bpm});
const toLevel = l => { if (mode) stop(); linked = ''; kept.level = l; save(); go(song, part, FULL ? startOf(part) : plan().bars && pieces() > 1 ? 0 : -1); $('speeds').querySelector(`[data-r="${plan().rate}"]`)?.click(); };
const toFull = () => { if (FULL || level() === 'full' || ears() || !all().length) return; kept.level = 'full'; save(); show(); };            // changing a note always changes the full version
const inView = n => n.t >= at0() && n.t < at0() + size();
const notes = () => shown().filter(inView).map(n => ({...n, t: n.t - at0(), d: Math.min(n.d, size() - n.t + at0())}));
const write = N => { const k = key(), a = at0(); (back[k] ||= []).push(kept.notes[k]); fwd[k] = []; if (N) kept.notes[k] = [...all().filter(n => !inView(n)), ...N.map(n => ({...n, t: n.t + a}))].sort((x, y) => x.t - y.t); else delete kept.notes[k]; save(); show(); };
const place = (N, n) => [...N.flatMap(o => o.t >= n.t && o.t < n.t + n.d ? [] : o.t < n.t && o.t + o.d > n.t ? [{...o, d: n.t - o.t}] : [o]), n];
const film = () => FULL ? reel().video : part.video || song.video, reel = () => (clip && part.more?.[clip - 1]) || part, lag = () => part.video ? 0 : song.lag;
const timed = () => part.start != null, matched = () => !part.apart && timed() && part.stop != null && lag() != null && !!film();   // matched = we know where this part sits in the video
const time = () => (part.start || 0) + (lag() || 0) + at0() * 60 / song.bpm;                        // seconds in the video

const printOf = L => ({...part.print, time: null, marks: signs() ? (part.print?.marks || []).filter(m => m.t >= at0() && m.t < at0() + L).map(m => ({...m, t: m.t - at0()})) : []});          // how the old print shows it
/* a full song has named sections, to jump in at. It never stops at them. The sheet under it shows the section that plays */
let sect = 0, began = 0;
const headOf = i => { const s = part.sections[i]; return s.from ?? s.at; };      // a small note or two before the bar line belong to the section, so it starts with those
const sectionOf = b => part.sections ? Math.max(0, part.sections.findLastIndex(s => (s.from ?? s.at) <= b + .02)) : 0;
function sheetPage() { const S = part.sections, a = S?.[sect]; $('scoreBand').querySelector('h2').textContent = S ? `The sheet: ${a.name}` : 'The whole sheet'; $('scoreBand').querySelector('p').textContent = S ? 'It turns the page by itself. Tap a line to hear it from there.' : 'Tap a line to hear it. Each note lights up as it plays.';
  Score.show({notes: shown(), beats: beatsOf(part), from: a && (a.from != null ? a.at - song.bar : a.at), to: S?.[sect + 1]?.at, bar: song.bar, home: home(), print: {...part.print, marks: signs() ? part.print?.marks : []}}); }
function listSections() { const S = part.sections || [], el = $('sections'); el.hidden = !S.length; if (el.dataset.k !== key()) { el.dataset.k = key(); el.innerHTML = S.map((s, i) => `<button class="quiet" data-i="${i}">${s.name}</button>`).join(''); }
  el.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', i === sect); b.setAttribute('aria-pressed', i === sect); }); el.style.setProperty('--cols', S.length > 4 ? Math.min(4, Math.ceil(S.length / 2)) : S.length); el.classList.toggle('rows2', S.length > 4); }
/* ---- drawing ---- */
function show() {
  const N = notes(), L = size();
  roll.set({notes: N, octave: FULL ? 0 : undefined, print: FULL ? printOf(L) : part.print, mine: ears(), guide: mode === 'mic' ? null : SongRoll.guide(home(), song.scale, L), home: home(), scale: song.scale, beats: L, bar: line()}); band.notes = N; band.beats = L; roll.select(sel);
  if (!mode) roll.at(cursor, false);
  face();
  $('songs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === song.id));
  $('parts').hidden = song.parts.length < 2;
  $('parts').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === part.id));
  for (const id of ['tapBand', 'right', 'speeds2']) $(id).hidden = !!part.watch; $('stage').classList.toggle('nofilm', !!part.watch || !film()); $('piece').hidden = (!!part.tune && !FULL) || pieces() < 2 || !!part.sections; $('now').textContent = [song.name, song.game].filter(Boolean).join(': '); $('by').textContent = [song.goal ? 'The goal' : '', part.by || song.by, part.watch ? '' : `${Math.round(song.bpm)} ${FULL ? 'clicks' : 'beats'} a minute`].filter(Boolean).join(', '); $('pieceName').textContent = part.tune && !FULL ? '' : `${part.name}, ${piece < 0 ? `all ${long()}` : `bars ${at0() / song.bar + 1} to ${(at0() + size()) / song.bar}`}`;
  pickName(); $('beat').hidden = !!part.uneven; $('prev').disabled = piece < 0; $('next').disabled = piece >= pieces() - 1;
  $('undo').disabled = !(back[key()] || []).length; $('redo').disabled = !(fwd[key()] || []).length;
  $('wob').disabled = sel < 0; $('wob').setAttribute('aria-pressed', !!(N[sel] && (N[sel].v ?? N[sel].d >= 3)));
  $('padHead').textContent = sel < 0 ? 'Fine-tune your notes' : 'Change this note';
  $('levels').hidden = !!part.watch || !!part.sections; $('levels').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.l === level()); b.setAttribute('aria-pressed', b.dataset.l === level()); });
  if (FULL) { if (!mode) sect = sectionOf(cursor); listSections(); sheetPage(); lit(); extras(); } mineBox(); tvText(); sheetText(); scoreText(); buttons(); if (phone() && !mode) { const was = roll.ha + roll.hb; fitRoll(); if (roll.w && was !== tallNow()) roll.size(); }
}
function face() {                                   // the big number on the saw blade
  const n = live || (mode ? roll.now() : notes()[sel] || notes().find(n => n.t >= cursor) || null), p = mode && band.on ? band.pos() : 0;
  if (mode && band.on && p < band.countEnd - .02) { $('nowNum').textContent = Math.max(1, Math.ceil(band.countEnd - p)); $('nowName').textContent = 'get ready'; return; }
  const l = n && SongRoll.number(n.m, home(), song.scale);
  $('nowNum').textContent = l ? l.n : ''; $('nowName').textContent = l ? (l.low ? 'low ' : '') + SongRoll.spell(n.m, SongRoll.keyOf(home(), song.scale), 0, n.bend).name : '';
}
/* the note to name at this beat. Its name stays up until the next note starts. null = a real rest, a quarter of a beat or more */
function sounding(p) {
  const N = mode ? band.notes : notes(), i = N.findLastIndex(n => n.t <= p + .001), n = N[i], end = n ? n.t + n.d : 0, next = N[i + 1]?.t ?? size();
  return n && p < end - .001 ? n : next - end >= .25 - .001 ? null : n || N[0] || null;
}
/* the sheet scrolls along while it plays, for reading ahead. Only when you are at the sheet: the strip is off the screen, the middle of the screen is on the sheet's lines (or the page still stands where this put it), and How to read it is not open in view. It waits 4 seconds after you touch the page */
let touched = -1e9, row0 = null, looked = 0, turned = false, led = null;
for (const e of ['pointerdown', 'touchmove', 'wheel', 'keydown']) addEventListener(e, () => { touched = performance.now(); led = null; turned = false; }, {passive: true});
const reading = () => { const h = $('read'), r = h.getBoundingClientRect(); return h.open && r.bottom > BAR && r.top < innerHeight; };
const atSheet = () => { const a = $('roll').getBoundingClientRect(), [top, end] = Score.span(), mid = innerHeight / 2; return !(a.bottom > BAR + 60 && a.top < innerHeight - 60) && !reading() && (top <= mid && end >= mid || led != null && Math.abs(scrollY - led) < 3); };
function follow(b) {
  const row = Score.lineAt(b), now = performance.now(); if (!row || now - touched < 4000 || row === row0 && now - looked < 500) return; row0 = row; looked = now; const was = turned; turned = false; if (!atSheet() && !(was && !reading())) return;      // turned: you were at the sheet when its page turned, and the new page can be shorter
  const r = row.getBoundingClientRect(), [top, end] = Score.span();
  if (r.top >= BAR && r.bottom <= innerHeight * .6) return; const to = Math.round(scrollY + Math.max(top - BAR - 8, Math.min(r.top - BAR - 8, end - innerHeight + 8)));      // never past the last line
  if (Math.abs(to - scrollY) > 4) { led = Math.max(0, to); scrollTo({top: led, behavior: soft()}); }
}
/* Full pieces: the note that sounds now, spelled out, and lit on the whole sheet */
function lit() {
  if (!FULL) return; const on = mode === 'hear' || mode === 'try', b = on && band.on ? band.pos() : -1, go = b >= began - .02, n = on ? go ? sounding(((b % size()) + size()) % size()) : null : notes()[sel] || null; if (on && part.sections) { const s = sectionOf(Math.max(b, began) % size()); if (s !== sect) { turned = atSheet(); sect = s; listSections(); sheetPage(); } } Score.at(go ? ((b % size()) + size()) % size() + at0() : -1);
  if (go) follow(((b % size()) + size()) % size() + at0());
  const k = SongRoll.keyOf(home(), song.scale), s = n && SongRoll.spell(n.m, k, 0, n.bend); Score.say(n && {sing: SongRoll.sing(n.m, home(), n.bend), name: s.name, step: s.step}, on ? go ? 'Silence. Keep counting.' : 'Get ready' : '');
}
function frame() {
  if (!mode) return;
  let b;
  if (mode === 'video') { b = vb; if (!matched()) return; } else b = band.pos();
  if (live) { const d = Math.max(.5, Math.round((b - live.b0) * 2) / 2); if (d !== live.d) { live.d = d; } }
  if (mode === 'mic') { const h = ear.hear(), t = b - .09 / band.spb; if (t >= 0) { frames.push({t, m: h.m}); if (h.m != null) roll.o.trace.push({t, m: h.m + 12 * Math.round((home() + 6 - h.m) / 12)}); } if (b >= size() + .2) { stop(); return; } }
  roll.at(b); face(); lit(); $('blade').style.transform = `rotate(${b * 22}deg)`;
  if (mode !== 'video') raf = requestAnimationFrame(frame);
}
let msg = ''; const say = t => { msg = t; $('say').textContent = t; mineBox(); };

/* ---- playing ---- */
async function play(as, stay) {
  if (mode) { const same = mode === as; stop(); if (same) return; }
  SawLoop.hush(); sel = -1; mode = as; buttons(); if (stay) {} else if (FULL) bring(); else if (phone() && !(kept.open && !song.free)) backUp(); else if (as === 'try') kept.open && !song.free ? SongSnip.inView($('roll'), $('mineBox')) : SongSnip.inView($('two'), $('roll')); if (as === 'taps' || as === 'mic') show();
  try {
    /* a section that starts just before the bar line: the count runs through that bar, up to its first note */
    const early = part.sections?.some(s => s.from === cursor), from = as !== 'hear' && as !== 'try' || cursor >= size() - .5 ? 0 : early ? Math.floor(cursor) : Math.floor(cursor / line()) * line(); roll.o.wait = began = early ? cursor : from;
    band.clickOn = clickOn && as !== 'hear'; band.beatOn = drumsOn && !part.uneven; band.tuneOn = tuneOn || as === 'hear';
    if (as === 'mic') { await band.wake(); ear = new Ear(band.ctx); await ear.open(); frames = []; roll.o.trace = []; }
    await band.start({bpm: song.bpm, rate: band.rate, bar: line(), beats: size(), notes: as === 'mic' ? [] : notes(), from, countIn: early ? from % song.bar || song.bar : FULL ? song.bar % 3 ? 4 : 3 : song.bar});
  } catch (e) { mode = ''; buttons(); say(as === 'mic' ? 'The mic is off. Allow it in your browser, then try again.' : 'Sound would not start. Tap the button again.'); return; }
  try { lock = await navigator.wakeLock?.request('screen'); } catch {}
  if (as === 'taps') say('Tap the numbers in time. It goes round until you stop.');
  if (as === 'mic') say('Hum, or play. One time through.');
  cancelAnimationFrame(raf); frame();
}
let ear = null, lock = null;
function stop() {
  const was = mode; if (!was) return; if (live) up();
  mode = ''; roll.o.wait = undefined; cancelAnimationFrame(raf); band.stop(); lock?.release?.().catch?.(() => {}); lock = null; recVideo = false; if (was === 'video') loop.stop();
  if (was === 'mic') {
    ear.close(); const r = Ear.notes(frames, {beats: size(), home: home(), scale: song.scale}); roll.o.trace = [];
    if (r.notes.length) { if (r.home !== home() && !notes().length) { kept.home[song.id] = r.home - turn(); } write(r.notes); say('That is what I heard. Tap a block to fix it.'); } else say('I heard no clear notes. Try closer to the mic.');
  } else if (was === 'taps') say('Kept. Tap a block to fix it.');
  cursor = part.sections ? headOf(sect) : 0; buttons(); show();
}
function buttons() {
  const h = mode === 'video' || mode === 'hear', t = mode === 'try';
  $('hear').hidden = !filmReady() && !notes().length; $('try').hidden = !!part.watch; $('hear').textContent = h ? 'Stop' : !filmReady() && ears() ? 'Hear yours' : 'Hear it'; mineBox(); $('hear').classList.toggle('stop', h); $('hear').classList.toggle('long', $('hear').textContent === 'Hear yours'); $('try').textContent = t ? 'Stop' : 'Try it'; $('try').classList.toggle('stop', t); $('two').classList.toggle('one', $('hear').hidden || !!part.watch); if (FULL) $('litStop').hidden = !h && !t;
  $('pace').hidden = !!part.watch;
  const r = mode === 'taps' || recVideo; $('rec').textContent = r ? 'Stop' : 'Record my taps'; $('rec').classList.toggle('on', r);
  $('mic').textContent = mode === 'mic' ? 'Stop' : 'Hum it in'; $('mic').classList.toggle('on', mode === 'mic');
}

/* ---- tapping in ---- */
function openMine(on) { const was = kept.open; kept.open = on; save(); mineBox(); if (on && !was) SongSnip.inView($('roll'), $('mineBox')); }
/* a song with your own notes in it can be played in Saw Smith too. The button is only on the website's page: the game reads the notes from the same browser */
const toGame = () => { const a = $('sawSmith'), has = p => kept.notes[song.id + '/' + p.id]?.length; if (FULL || !a) return; a.hidden = !!song.free || !song.parts.some(has); a.href = `../saw-smith/index.html#${song.id}${has(part) ? '/' + part.id : ''}`; };
function mineBox() { toGame(); $('mineBox').hidden = !kept.open; $('addMine').setAttribute('aria-expanded', !!kept.open); $('addMine').textContent = song.free ? 'Change the notes' : ears() ? 'Your green notes' : 'Add your own notes in green'; $('mineGo').textContent = mode ? 'Stop' : 'Try it'; $('mineGo').classList.toggle('stop', !!mode);
  $('mineSay').textContent = msg || (song.free ? 'Tap a note on the strip, then a number to change it.' : (filmReady() && matched() ? 'Tap Hear it, then tap along with the song.' : 'Tap Try it. Hum the song and tap its notes, on the beat.') + ' They stay on this device.'); }
$('mineGo').onclick = () => mode ? stop() : play('try');
$('addMine').onclick = () => openMine(!kept.open);
function down(m) {
  const film = mode === 'video' && matched(); if (mode === 'taps' || film || (mode === 'try' && !song.free)) { const b = Math.round((film ? vb : band.pos()) * 2) / 2; if (b < 0) { band.hold(m); return; } band.hold(m); live = {b0: b, m, d: .5}; return; }
  if (mode) { band.hold(m); return; }
  band.ping(m, Math.min(1.2, len * 60 / song.bpm)); const N = notes();
  if (sel >= 0) { const n = {...N[sel], m, bend: 0}; write(N.map((o, i) => i === sel ? n : o)); return; }
  if (ears() && cursor === 0 && N.length) cursor = Math.max(...N.map(n => n.t + n.d));      // carry on after your last note. To change one, tap it on the strip first
  if (cursor >= size()) { say('This piece is full. Tap Try it to play it.'); return; }
  const d = Math.min(len, size() - cursor), at = cursor; cursor = at + d; write(place(N, {t: at, d, m})); say('');
}
function up() {
  band.release(); if (!live) return; const L = size(), t = ((live.b0 % L) + L) % L, n = {t, d: Math.min(live.d, L - t), m: live.m}; live = null; write(place(notes(), n));
}
function pick(i) { if (mode) return; if (FULL) { sel = i; if (i >= 0) { const n = notes()[i]; cursor = n.t; band.ping(n.m); } show(); return; } if (level() !== 'full' && !ears() && all().length) { toFull(); return; } if (i >= 0) openMine(true); if (i < 0) { sel = -1; show(); return; } sel = sel === i ? -1 : i; if (sel >= 0) { const n = notes()[i]; cursor = n.t; band.ping(n.m); say('Tap a number to change it, or how long it lasts.'); } else say(''); show(); }

const loop = new SawLoop($('loop'), {keep: () => FULL ? {getClientRects: () => { const a = $('roll').getClientRects()[0], z = $('meter').getClientRects()[0] || $('lit').getClientRects()[0]; return a && z ? [{top: a.top - (innerWidth < 760 ? 0 : BAR), bottom: z.bottom}] : []; }} : $('mineBox').hidden ? $('roll') : {getClientRects: () => { const a = $('roll').getClientRects()[0], z = $('mineBox').getClientRects()[0]; return a && z ? [{top: a.top, bottom: z.bottom}] : []; }},      // the corner video stays off the strip and the green buttons
  speed: kept.rate || .75,
  onReady: () => { if (loop.bad && !part.video && song.film && song.video !== song.film) { song.video = song.film; song.lag = song.filmLag ?? null; go(song, part, piece); } else if (mode !== 'video') { buttons(); show(); } },
  onTick: s => { if (mode === 'video') { vb = s * song.bpm / 60; frame(); } },
  onChange: on => { if (on) { if (mode && mode !== 'video') stop(); mode = 'video'; vb = 0; sel = -1; buttons(); show(); } else if (mode === 'video') stop(); }});
const filmReady = () => !part.apart && !!film() && loop.ready && !loop.bad;

const PADS = [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
function pads() {
  const k = SongRoll.keyOf(home(), song.scale);
  $('pads').innerHTML = PADS.map(n => { const m = SongRoll.midi(n, home(), song.scale); return `<button data-m="${m}" class="${n < 1 ? 'low' : ''} ${n === 1 || n === 8 ? 'home' : ''}"><b>${n < 1 ? n + 7 : n}</b><i>${SongRoll.sing(m, home())}</i><small>${n < 1 ? 'low ' : ''}${SongRoll.spell(m, k).name}</small></button>`; }).join('');
}
$('pads').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} b.classList.add('down'); down(+b.dataset.m); });
for (const t of ['pointerup', 'pointercancel']) $('pads').addEventListener(t, e => { const b = e.target.closest('button'); if (!b) return; b.classList.remove('down'); if (mode) up(); });
$('pads').addEventListener('click', e => { if (e.detail === 0) { const b = e.target.closest('button'); if (b) { down(+b.dataset.m); if (mode) up(); } } });   // keyboard and screen readers

const LENS = [[.5, '½', 'short'], [1, '1', 'beat'], [2, '2', 'beats'], [4, '4', 'long']];
$('lens').innerHTML = LENS.map(([d, t, u]) => `<button class="quiet" data-d="${d}" aria-pressed="${d === 1}">${t}<small>${u}</small></button>`).join('');
$('lens').onclick = e => { const b = e.target.closest('button'); if (!b) return; len = +b.dataset.d; $('lens').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); if (sel >= 0) { const N = notes(), n = {...N[sel], d: Math.min(len, size() - N[sel].t)}; const M = place(N.filter((_, i) => i !== sel), n).sort((a, b) => a.t - b.t); sel = M.findIndex(o => o === n); write(M); } };
$('rest').onclick = () => { if (mode) return; sel = -1; cursor = Math.min(size(), cursor + len); show(); };
$('del').onclick = () => { if (mode) return; const N = notes(); let i = sel; if (i < 0) i = N.findLastIndex(n => n.t < cursor); if (i < 0) return; cursor = N[i].t; sel = -1; write(N.filter((_, j) => j !== i)); };
$('wob').onclick = () => { const N = notes(); if (sel < 0) return; const on = N[sel].v ?? N[sel].d >= 3; write(N.map((n, i) => i === sel ? {...n, v: !on} : n)); };
$('clear').onclick = () => { if (mode) stop(); sel = -1; cursor = 0; write(part.tune ? null : []); say(part.tune ? 'Back to how it was.' : 'Cleared. Undo brings it back.'); };
const hop = (from, to) => () => { if (mode) stop(); const k = key(), a = (from[k] ||= []); if (!a.length) return; (to[k] ||= []).push(kept.notes[k]); sel = -1; const was = a.pop(); if (was) kept.notes[k] = was; else delete kept.notes[k]; save(); show(); };
$('undo').onclick = hop(back, fwd); $('redo').onclick = hop(fwd, back);
$('hear').onclick = () => { if (mode === 'video') stop(); else if (filmReady()) { if (mode) stop(); loop.play(); } else play('hear'); };
$('try').onclick = () => { play('try'); if (mode === 'try' && !FULL && !phone()) $('roll').scrollIntoView?.({block: 'nearest', behavior: 'smooth'}); };                                                     // the song goes quiet, the bar rolls the same bars at the same speed
new SawClick($('click'), $('vol'), c => { clickOn = c.on; band.clickVol = c.vol; band.clickOn = c.on && mode !== 'hear'; });
$('beat').onclick = () => { drumsOn = !drumsOn; band.beatOn = drumsOn && !part.uneven; $('beat').setAttribute('aria-pressed', drumsOn); };
$('tune').onclick = () => { tuneOn = !tuneOn; band.tuneOn = tuneOn || mode === 'hear'; $('tune').setAttribute('aria-pressed', tuneOn); };
$('rec').onclick = () => { if (recVideo) { stop(); return; } if (!(filmReady() && matched())) { play('taps'); return; } if (mode) stop(); band.wake(); recVideo = true; loop.play(); buttons(); say('Tap the numbers along with the song. It goes round until you stop.'); };
$('mic').onclick = () => play('mic');
const fits = d => { if (!FULL) return true; const M = song.parts.flatMap(p => SongRoll.tune(p.tune, {home: p.home + (kept.home[song.id] ?? song.home0) - song.home0, scale: song.scale})).map(n => n.m); return d < 0 ? Math.min(...M) + d >= 62 : Math.max(...M) + d <= 91; };      // no note may leave the saw
const shift = d => () => { const h = home() + d; if (h < 60 || h > 84 || !fits(d)) return; if (mode) stop(); for (const k in kept.notes) if (k.startsWith(song.id + '/')) kept.notes[k] = kept.notes[k].map(n => ({...n, m: n.m + d})); kept.home[song.id] = h - turn(); for (const o of [back, fwd]) for (const k in o) delete o[k]; save(); pads(); show(); band.ping(h); };
$('lower').onclick = shift(-1); $('higher').onclick = shift(1);

$('speeds').innerHTML = [[.5, 'Slow'], [.75, 'Middle'], [1, 'Full speed']].map(([r, t]) => `<button class="quiet" data-r="${r}" aria-pressed="${r === (kept.rate || .75)}">${t}</button>`).join('');
band.rate = kept.rate || .75;
/* on a phone one button goes round the three speeds */
const PACE = [[.5, 'Slow'], [.75, 'Middle'], [1, 'Full']], paceFace = () => { const t = PACE.find(p => p[0] === (kept.rate || .75))[1]; $('pace').innerHTML = `<small>Speed</small>${t}`; $('pace').setAttribute('aria-label', `Speed: ${t}. Tap to change`); };
$('pace').onclick = () => { const i = PACE.findIndex(p => p[0] === (kept.rate || .75)); $('speeds').querySelector(`[data-r="${PACE[(i + 1) % 3][0]}"]`).click(); }; paceFace();
$('speeds').onclick = e => { const b = e.target.closest('button'); if (!b) return; kept.rate = +b.dataset.r; save(); band.speed(kept.rate); loop.pace(kept.rate); scoreText(); $('speeds').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); paceFace(); };

$('levels').innerHTML = LEVELS.map(([l, t, u]) => `<button data-l="${l}">${t}<small>${u}</small></button>`).join('');
$('levels').onclick = e => { const b = e.target.closest('button'); if (b) toLevel(b.dataset.l); };
for (const id of ['pads', 'lens', 'rest', 'wob', 'del', 'undo', 'redo', 'clear', 'rec', 'mic']) for (const t of ['pointerdown', 'click']) $(id).parentNode.addEventListener(t, e => { if ($(id).contains(e.target)) toFull(); }, true);
/* ---- choosing ---- */
const tuneButton = s => `<button data-id="${s.id}" lang="${s.by === 'Rammstein' ? 'de' : 'en'}">${s.name}${s.goal ? '<small class="goal">The goal</small>' : ''}${s.game ? `<small>${s.game.replace(/ in (Pump It Up|DDR)/g, '')}</small>` : ''}</button>`;
$('songs').innerHTML = FULL ? [...new Set(SONGS.map(s => s.group))].map(g => `<h3>${g}</h3>` + SONGS.filter(s => s.group === g).map(tuneButton).join('')).join('') : SONGS.map(tuneButton).join('');
const listParts = () => { $('parts').innerHTML = song.parts.map(p => `<button data-id="${p.id}">${p.name}<small>${p.role ? p.role + (p.tune ? '' : ', ') : ''}${p.by ? p.by + ', ' : ''}${p.tune ? '' : p.start == null ? 'times coming' : (p.rough ? 'about ' : '') + (song.lag == null && !p.video ? 'album ' : '') + (p.stop == null ? 'from ' : '') + clock(p.start + (p.video ? 0 : song.lag || 0)) + (p.stop == null ? '' : ' to ' + clock(p.stop + (p.video ? 0 : song.lag || 0)))}</small></button>`).join(''); };
/* on a phone the parts are one row, with All in front of it to open them all. A pick closes it again */
const allParts = on => { const P = $('parts'), b = $('allParts'), n = song.parts.length; P.classList.toggle('all', on); b.hidden = true; b.hidden = !phone() || n < 2 || !(n > 2 || P.scrollWidth > P.clientWidth + 1); b.textContent = on ? 'One row' : `All ${n}`; b.setAttribute('aria-expanded', on); b.setAttribute('aria-label', on ? 'Back to one row' : `See all ${n} parts`); };
const showPart = () => { allParts(false); const P = $('parts'), b = phone() && P.querySelector(`[data-id="${part.id}"]`); if (b) P.scrollLeft = b.offsetLeft - P.offsetLeft - (P.clientWidth - b.offsetWidth) / 2; };      // the swipe row shows the part you picked
const go = (s, p, i = -1) => { if (mode) stop(); if (s !== song || p !== part) { fewer = false; clip = 0; } song = s; song.bpm = p.bpm || s.bpm0; song.home = p.home; part = p; piece = i; sel = -1; cursor = 0; kept.song = s.id; kept.part = p.id; save(); listParts(); showPart(); pads(); aim(); say(p.tune ? 'This one is filled in. Press Hear it and watch.' : notes().length ? '' : 'Want to see one filled in first? Tap Ode to Joy.'); msg = ''; show(); };
$('songs').onclick = e => { const b = e.target.closest('button'); if (b) { linked = ''; fold(true); const s = SONGS.find(x => x.id === b.dataset.id); go(s, Levels.plan(s, level()).part); toLevel(level()); land(true); } };
$('parts').onclick = e => { const b = e.target.closest('button'); if (b) { const p = song.parts.find(p => p.id === b.dataset.id); go(song, p, startOf(p)); } };
$('prev').onclick = () => go(song, part, piece - 1); $('next').onclick = () => go(song, part, piece + 1);

/* ---- the real song on repeat, in YouTube's own player (loop.js) ---- */
const shiftOf = () => kept.shift?.[song.id] || 0;                                         // seconds you moved the sheet for this song
function aim() {                                                                          // point the loop at this piece
  const a = matched() ? Math.max(0, time() - (part.video ? 0 : shiftOf())) : timed() && lag() != null ? time() : null;
  loop.set({video: film() || null, name: part.by ? `${song.name}, ${part.by}` : song.name, start: part.apart ? reel().start : a, stop: part.apart ? reel().stop : !matched() ? null : part.watch ? part.stop : a + size() * 60 / song.bpm, look: part.look || '', upTo: part.apart ? reel().stop : a == null || piece >= 0 || part.stop == null ? null : a + part.stop - part.start});
}
function tvText() {
  const known = part.tune || part.watch ? '' : timed() ? matched() || !film() ? '' : part.stop == null ? 'Nobody has found where this part stops yet, so the video plays on.' : `On the album: ${clock(part.start)} to ${clock(part.stop)}, ${part.look}. This video is cut differently, so it does not loop.` : 'Times are coming, so this part does not loop yet. The drums and your notes work now.';
  $('tvSay').textContent = [known || (part.tune || part.watch ? '' : PREVIEW ? `Try it rolls ${long()}, for you to play. The song itself loops on your website.` : `Hear it loops the song. Try it goes quiet and rolls the same ${long()}, for you to play.`), !part.watch && !part.tune && (part.rough ? 'The times for this part are about right, not exact.' : song.rough && 'Times for this one are rough.'), part.tune || film() ? '' : 'There is no video for this one.'].filter(Boolean).join(' ');
  $('loop').hidden = !film();
  $('tvTools').hidden = !(filmReady() && matched()) || !!part.watch; $('noteBand').hidden = $('tvTools').hidden && !$('tvSay').textContent;
}
const nudge = d => () => { kept.shift = {...kept.shift, [song.id]: Math.round((shiftOf() + d) * 10) / 10}; save(); aim(); const v = shiftOf(); $('tvSay').textContent = v ? `Sheet moved ${Math.abs(v)} seconds ${v < 0 ? 'later' : 'sooner'}.` : 'Sheet back where it was.'; };
$('early').onclick = nudge(.1); $('late').onclick = nudge(-.1);

/* ---- your own notes file: the strip shows it, and the video's clock rolls it ---- */
let sayFile = ''; const tracks = {};                                                                        // every instrument of the file, until the page is closed
const FILE_SAY = 'A MIDI file is a song\'s notes saved as a file. If you have one for this song, open it and the sheet rolls with the video. It stays on this device.';
function sheetText() {
  const f = fileOf(); $('fileBand').hidden = !!song.free || !!part.watch; if ($('fileBand').hidden) return;
  $('openFile').textContent = f ? 'Open another file' : 'Open a notes file'; $('tracks').hidden = $('moves').hidden = !f;
  if (f) { $('tracks').replaceChildren(...f.names.map((n, i) => new Option(n, i))); $('tracks').value = f.pick; $('tracks').disabled = !tracks[song.id]; }
  const v = f && movedBy(f); $('fileSay').textContent = sayFile || (!f ? FILE_SAY : notes().length ? v ? `Notes moved ${Math.abs(v)} ${Math.abs(v) === 1 ? 'beat' : 'beats'} ${v > 0 ? 'earlier' : 'later'}.` : 'Too soon or too late? Move the notes until they fit what you hear.' : 'No notes in this part. Try another instrument, or move the notes.');
}
/* ---- the scale spelled out, and a score in MuseScore's own window (snip.js) ---- */
const sheet = new SongSheet($('sheet'));
function scoreText() { sheet.show({song: {...song, score: plan().score}, part, skip: at0() / song.bar, beats: size(), rate: kept.rate || .75, own: ears() ? 'mine' : !!notes().length}); }
function useTrack(i) {
  const F = tracks[song.id], T = F.tracks, by = F.bpm / song.bpm > 1.6 ? .5 : F.bpm / song.bpm < .62 ? 2 : 1, N = topLine(T[i].notes, by), m = N.map(n => n.m).sort((a, b) => a - b)[N.length >> 1];
  if (mode) stop(); sel = -1; cursor = 0; const first = song.parts[0], old = fileOf()?.shift;
  const lead = first.start === 0 ? Math.floor(F.first * by / song.bar) * song.bar : 0;                   // a silent count-in before bar 1, skipped where the record starts with a tune
  kept.file = {...kept.file, [song.id]: {names: T.map(x => x.name), pick: i, up: 12 * Math.round((song.home + 5 - m) / 12), shift: old || (lead ? {[first.id]: lead} : {}), notes: N.map(n => [n.t, n.d, n.m])}};
  for (const k in kept.notes) if (k.startsWith(song.id + '/') && !kept.notes[k].length) delete kept.notes[k];
  save(); show();
}
$('openFile').onclick = () => $('file').click();
$('file').onchange = async () => { const f = $('file').files[0]; $('file').value = ''; if (!f) return; sayFile = '';
  try { const F = readMidi(await f.arrayBuffer()); if (!F.tracks.length) throw 0; tracks[song.id] = F; if (kept.file) delete kept.file[song.id]; useTrack(likelyTune(F.tracks)); }
  catch { sayFile = 'That file did not open. It has to be a MIDI file, ending in .mid or .midi.'; sheetText(); sayFile = ''; } };
$('tracks').onchange = () => useTrack(+$('tracks').value);
$('moves').onclick = e => { const b = e.target.closest('button'), f = fileOf(); if (!b || !f) return; if (mode) stop(); f.shift[part.id] = movedBy(f) + (Math.abs(b.dataset.b) === 4 ? Math.sign(b.dataset.b) * song.bar : +b.dataset.b); save(); show(); };   // notes earlier = start further into the file

/* ---- copy out, paste in ---- */
const told = (t, ...b) => $('boxSay').replaceChildren(t, ...b);
if ($('copy')) $('copy').onclick = async () => { if (!Object.values(kept.notes).some(n => n?.length)) { told('No notes of your own here yet.'); return; } const t = JSON.stringify({saw: 1, notes: kept.notes, home: kept.home}); $('box').value = t; try { await navigator.clipboard.writeText(t); told('Copied.'); } catch { $('box').select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} told(ok ? 'Copied.' : 'Hold your finger on the text, then copy it.'); } };
/* what comes in is added. A part that has other notes here already is left alone until you say which to keep */
if ($('paste')) $('paste').onclick = async () => {
  let t = $('box').value.trim(); if (!t) { told('If your browser asks, tap Allow. Or hold your finger in the box and paste.'); try { t = (await navigator.clipboard.readText()).trim(); } catch {} } if (!t) { told('Hold your finger in the box and paste. Then press Paste my notes again.'); $('box').focus(); return; }
  const N = {}, H = {}, same = (a, b) => a.length === b.length && a.every((n, i) => ['t', 'd', 'm'].every(k => Math.abs(n[k] - b[i][k]) < 1e-6) && (n.v ?? n.d >= 3) === (b[i].v ?? b[i].d >= 3)), ok = n => n && [n.t, n.d, n.m].every(Number.isFinite) && n.t >= 0 && n.d > 0 && n.d <= 64 && n.t < 600 && n.m > 30 && n.m < 110, where = k => { const [s, p] = k.split('/'), a = SONGS.find(x => x.id === s), b = a?.parts.find(x => x.id === p); return b && [a, b]; };
  try { const d = JSON.parse(t); if (d.saw !== 1) throw 0;
    for (const k in d.notes) if (where(k) && Array.isArray(d.notes[k])) { const g = d.notes[k].filter(ok).map(n => ({t: n.t, d: n.d, m: Math.round(n.m), ...(typeof n.v === 'boolean' && {v: n.v})})); if (g.length) N[k] = g; } for (const k in d.home) if (d.home[k] >= 48 && d.home[k] <= 90) H[k] = Math.round(d.home[k]);
  } catch { told('That is not a copy from this page. Nothing changed.'); return; }
  if (mode) stop(); const mineIn = id => Object.keys(kept.notes).some(k => k.startsWith(id + '/') && kept.notes[k]?.length), put = k => { if (kept.notes[k]) (back[k] ||= []).push(kept.notes[k]); kept.notes[k] = N[k]; };
  for (const id of new Set(Object.keys(N).map(k => k.split('/')[0]))) if (mineIn(id)) { const d0 = SONGS.find(x => x.id === id).home0, up = (kept.home[id] ?? d0) - (H[id] ?? d0); if (up) for (const k in N) if (k.startsWith(id + '/')) N[k] = N[k].map(n => ({...n, m: n.m + up})); } else if (H[id]) kept.home[id] = H[id]; else delete kept.home[id];      // the song is in one key here: the pasted notes come over into it
  const fresh = Object.keys(N).filter(k => !kept.notes[k]?.length), clash = Object.keys(N).filter(k => kept.notes[k]?.length && !same(kept.notes[k], N[k]));
  fresh.forEach(put); save(); go(song, part, piece); $('box').value = '';
  const parts = n => `${n} part${n === 1 ? '' : 's'}`, did = fresh.length ? `Added: your notes for ${parts(fresh.length)}. ` : ''; if (!clash.length) { told(did || (Object.keys(N).length ? 'These notes are here already.' : 'There are no notes in that copy.')); return; }
  const b = (x, f) => { const e = document.createElement('button'); e.className = 'quiet'; e.textContent = x; e.onclick = f; return e; }, row = document.createElement('span'); row.className = 'row'; row.append(b('Keep the ones here', () => told(did + 'Kept the ones here.')), b('Use the pasted ones', () => { clash.forEach(put); save(); go(song, part, piece); told(did + `Changed: ${parts(clash.length)}.`); }));
  told(`${did}These already have other notes here: ${clash.map(k => where(k).map(x => x.name).join(', ')).join('; ')}.`, row); };

/* ---- the saw blade behind the big number ---- */
{ let d = ''; const T = 20; for (let i = 0; i < T; i++) { const a = i / T * 2 * Math.PI, b = (i + .72) / T * 2 * Math.PI, c = (i + 1) / T * 2 * Math.PI, p = (r, t) => (r * Math.cos(t)).toFixed(1) + ' ' + (r * Math.sin(t)).toFixed(1); d += `${i ? 'L' : 'M'}${p(82, a)}L${p(98, b)}L${p(82, c)}`; }
  $('blade').innerHTML = `<defs><linearGradient id="bl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef2f4"/><stop offset=".45" stop-color="#aab4ba"/><stop offset=".55" stop-color="#c9d1d5"/><stop offset="1" stop-color="#7e8a91"/></linearGradient></defs><path d="${d}Z" fill="url(#bl)"/><circle r="66" fill="none" stroke="#7e8a91" stroke-width="1.5"/>${[0, 1, 2, 3].map(i => `<path d="M${(74 * Math.cos(i * 1.5708 + .4)).toFixed(1)} ${(74 * Math.sin(i * 1.5708 + .4)).toFixed(1)}L${(84 * Math.cos(i * 1.5708 + .46)).toFixed(1)} ${(84 * Math.sin(i * 1.5708 + .46)).toFixed(1)}" stroke="#2a2f33" stroke-width="3" stroke-linecap="round"/>`).join('')}`; }

$('src').innerHTML = '<p>Speeds and keys: each song\'s page on karaoke-version.com. Hooktheory calls Engel\'s notes D Dorian, a dark scale. Every song starts where a saw sings well, so some sit higher than the record. Lower and Higher move it.</p><p>Part times: worked out from Songsterr\'s bar numbers, right to about 2 seconds, rougher for Freak on a Leash and Mein Herz brennt. Videos: the bands\' own YouTube channels. Many music videos are cut differently from the record, so those songs play the album sound. Do-Re-Mi is the film clip from Rodgers and Hammerstein\'s channel, with times from its transcript.</p><p>In-A-Gadda-Da-Vida, Bohemian Rhapsody and Jingle Bell Rock: speeds and keys come from Hooktheory and from fans\' sheets on MuseScore. Part times were worked out from those sheets, study guides, video captions and fans\' line times, so they are about right, not exact. In-A-Gadda-Da-Vida is on Rhino\'s channel, and Jingle Bell Rock is on a channel called Christmas Music.</p><p>Ode to Joy is by Beethoven and free to use. The drum beat is a plain one made by this page. The notes of the other songs are never on this page: only the ones you put in, and they stay on your device.</p>';
if (PREVIEW) {
  $('mic').hidden = true; $('recs').className = 'g2 one'; $('humStill').hidden = false;
  const T = SongRoll.tune('1 2 3:2 5 3 1:2', {home: 74, scale: 'major'}), tr = T.flatMap(n => Array.from({length: n.d * 7}, (_, i) => ({t: n.t + i / 7, m: n.m + Math.sin(i * 1.3) * .35 - (i ? 0 : .8)})));
  new SongRoll($('humRoll'), {notes: T, home: 74, scale: 'major', beats: 8, trace: tr, words: false, sparks: false}).at(-.2, false);
}
/* ---- only on the Full pieces page ---- */
function extras() {                                 // what to listen for, the second clip, the starting note, fewer notes
  const c = reel(), key = SongRoll.keyOf(home(), song.scale);
  $('tvOwn').textContent = film() ? `${c.hear} The video plays on its own. Hear it plays the notes below.` : 'No video of this on a saw yet.'; if (song.also) { const a = document.createElement('a'); a.href = song.also.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = song.also.text; $('tvOwn').append(' More: ', a, `. ${song.also.say}`); }
  $('sawSmith').hidden = !window.SAW_SMITH || (window.NOT_IN_GAME || []).includes(song.id); $('sawSmith').href = `../saw-smith/index.html#${song.link || song.id}`;
  $('clips').hidden = !part.more; if (part.more) $('clips').innerHTML = [part, ...part.more].map((m, i) => `<button class="quiet" data-i="${i}" aria-pressed="${i === clip}">${m.tab}</button>`).join('');
  $('doIs').textContent = `do is ${SongRoll.spell(home(), key).name}`; $('lower').disabled = home() <= 60 || !fits(-1); $('higher').disabled = home() >= 84 || !fits(1);
  const same = N => JSON.stringify(N.map(n => [n.t, n.d, n.m])); $('fewer').setAttribute('aria-pressed', fewer); $('fewer').disabled = !fewer && same(Levels.make(all(), 'beginner', {bar: song.bar, bpm: song.bpm})) === same(all());
}
/* on a phone the list of tunes is folded behind one button with the tune's name. On a wide screen only Full pieces folds */
function fold(shut) { const p = phone(); if (!FULL && !p) shut = false; $('songs').hidden = shut; $('allTunes').hidden = !p && (!FULL || !shut); $('allTunes').setAttribute('aria-expanded', !shut); }
function pickName() { const b = $('allTunes'); if (phone()) { b.innerHTML = `<span>${song.name}${song.game ? ` <small>${song.game.replace(/ in (Pump It Up|DDR)/g, '')}</small>` : ''}</span><i aria-hidden="true">▾</i>`; b.setAttribute('aria-label', `${song.name}. Tap to pick another`); } else if (b.firstElementChild) { b.textContent = 'All tunes'; b.removeAttribute('aria-label'); } }
/* on a phone the other videos, the level and the maker's name go under the strip, so the first screen is: tune, parts, video, buttons, notes */
function settle() { const p = phone(); if (p && $('levels').parentNode !== $('right')) { $('right').append($('levels'), $('by')); if ($('clips')) $('meter').after($('clips')); } else if (!p && $('levels').parentNode === $('right')) { $('parts').after($('levels')); $('now').after($('by')); if ($('clips')) $('loop').after($('clips')); } }
const soft = () => matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
const land = slow => { if (phone()) scrollTo({top: 0, behavior: slow ? soft() : 'auto'}); else $('now').scrollIntoView?.({block: 'start', behavior: slow ? soft() : 'auto'}); };
/* the whole first screen again, if the notes are not all in view */
const backUp = quick => { if (!$('songs').hidden || $('parts').classList.contains('all')) { fold(true); showPart(); fitRoll(); roll.size(); } const a = $('roll').getBoundingClientRect(); if (a.top < TOP || a.bottom > innerHeight + 1) scrollTo({top: 0, behavior: quick ? 'auto' : soft()}); };
/* the strip, the note's name and the Notemometer share one screen: the strip gives up height first, then the small saws */
const tallNow = () => [roll.o.barHeight, roll.o.sheetHeight].reduce((a, h) => a + (typeof h === 'function' ? h(roll.w, roll.o) : h), 0) + roll.under();
/* on a phone the strip takes what is left under the video and the buttons. The note's name (or the green button) joins the first screen when there is room */
let top0 = 0;
function fitPhone() {
  if ($('songs').hidden && !$('parts').classList.contains('all')) top0 = $('roll').getBoundingClientRect().top + (window.scrollY || 0) || top0; const H = Math.min(innerHeight, document.documentElement.clientHeight || innerHeight), room = H - (top0 || 390) - 6, tall = Math.max(part.sections?.length > 4 ? 172 : 200, Math.min(400, room - 44 >= (part.sections ? part.sections.length > 4 ? 185 : 210 : 230) ? room - 44 : room));
  roll.o.saws = tall >= 250; roll.o.sawH = tall >= 330 ? 68 : 44; const left = tall - 56 - (roll.o.saws ? roll.o.sawH : 0), sheet = Math.min(136, Math.round(left * .58)); roll.o.sheetHeight = sheet; roll.o.barHeight = Math.min(160, left - sheet);
}
function fitRoll() {
  $('stage').classList.toggle('gauge', !!$('meter')?.classList.contains('nmOpen')); if (phone() && !$('stage').classList.contains('gauge')) { fitPhone(); return; }
  roll.o.sawH = 0; if (!FULL) { roll.o.saws = SawStrip.saws; roll.o.sheetHeight = SawStrip.sheetHeight; roll.o.barHeight = SawStrip.barHeight; return; }
  const o = $('meter').classList.contains('nmOpen'), small = roll.w < 520, room = innerHeight - BAR - (small ? 50 : 66) - ($('meter').hidden ? 0 : o ? 222 : 60), most = small ? [160, 136] : [190, 170];
  roll.o.saws = room >= (small ? 330 : 370); const left = room - (roll.o.saws ? 124 : 56), sheet = Math.max(small ? 104 : 126, Math.min(most[1], Math.round(left * .55)));
  roll.o.sheetHeight = sheet; roll.o.barHeight = Math.max(84, Math.min(most[0], left - sheet));
}
const bring = quick => { fitRoll(); roll.size(); if (phone() && !$('stage').classList.contains('gauge')) { backUp(quick); return; } const a = $('roll').getBoundingClientRect(), z = ($('meter').hidden ? $('lit') : $('meter')).getBoundingClientRect(); if (quick || a.top < BAR || z.bottom > innerHeight) $('roll').scrollIntoView?.({block: 'start', behavior: quick || matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); };
$('allParts').onclick = () => allParts(!$('parts').classList.contains('all'));
$('allTunes').onclick = () => { fold(!$('songs').hidden); if (!$('songs').hidden) $('songs').scrollIntoView?.({block: 'nearest'}); };
if (FULL) {
  $('src').innerHTML = SONGS.map(s => `<p><b>${s.name}.</b> ${s.src}</p>`).join('') + '<p>Speeds are ours. The videos loop by themselves, on the players\' own channels. Nobody here has timed them by ear.</p>';
  Score.onLine = t => { if (mode) stop(); if (piece >= 0) go(song, part, -1); cursor = part.sections ? Math.max(t, headOf(sect)) : t; play('hear', true); };
  $('sections').onclick = e => { const b = e.target.closest('button'), as = mode; if (!b) return; if (mode) stop(); cursor = headOf(b.dataset.i); show(); if (as === 'hear' || as === 'try') play(as, true); };
  $('litStop').onclick = () => stop(); 
  $('fewer').onclick = () => { if (mode) stop(); fewer = !fewer; sel = -1; show(); };
  $('clips').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (mode) stop(); clip = +b.dataset.i; aim(); show(); if (phone()) land(true); };
  const m = $('meter'); if (window.Notemo && !PREVIEW) { Notemo.slot(m); m.tv = () => $('roll'); m.called = () => key(); Notemo.playing = () => !!mode; new MutationObserver(() => { fitRoll(); show(); if (mode) bring(); }).observe(m, {attributes: true, attributeFilter: ['class']}); } else { m.hidden = true; $('stage').classList.add('noGauge'); }
}
addEventListener('resize', () => { settle(); fold(phone() ? $('songs').hidden || !$('allTunes').firstElementChild : FULL && $('songs').hidden); if (!$('parts').classList.contains('all') || !phone()) showPart(); fitRoll(); show(); roll.size(); }); settle(); fold(phone() || !!kept.song); fitRoll();
/* songs.html#sonne opens that song at its intro, #sonne/chorus at that part. On the Full pieces page a named part opens whole, with every sign, on Full, slowly, in its own key */
let named = false;
const fromHash = () => { const [id, bit] = location.hash.slice(1).split('/'), s = SONGS.find(x => x.id === id || x.link === id); if (s) { song = s; const p = s.parts.find(p => p.id === bit) || (bit === 'whole' && s.parts.find(p => p.id === 'full')); named = !!p; part = p || s.parts[0]; } return !!s; };
const toHash = () => { if (FULL) { fold(true); delete kept.home[song.id]; linked = named ? 'full' : ''; } go(song, part, FULL ? named ? -1 : startOf(part) : -1); if (FULL && named) $('speeds').querySelector('[data-r="0.5"]')?.click(); if (FULL && part.strip && named) bring(true); else land(); };
if (fromHash()) { if (FULL) { toHash(); addEventListener('load', toHash, {once: true}); } else { go(song, part); toLevel(level()); land(); } } else { go(song, part); toLevel(level()); }
addEventListener('hashchange', () => { if (fromHash()) toHash(); });
}
