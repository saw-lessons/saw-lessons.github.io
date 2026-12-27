/* snip.js: a short bit of one of the songs, to close a lesson step. Hear it loops the real video, Try it goes quiet and scrolls the same bars in at the same speed.
   Load these first, in this order: roll.js, sound.js, loop.js, songs-data.js, then snip.js. No other files, and no CSS to add (it uses look.css).

   <div id="snip"></div>
   const snip = new SongSnip(document.getElementById('snip'), {song: 'engel', start: 0, stop: 20});
     song   its id in songs-data.js. Video, speed and key come from there
     start, stop   seconds in that song's video, as in songs-data.js
     part   instead of start and stop: one of the song's parts, by id. The only way to show written notes (Carol of the Bells, Ode to Joy)
     video  another band's video, with its own start and stop. Then the page's bar rolls only for Try it
     bars   '9 to 12', the bars of the song's sheet that match, when songs-data.js can't work them out
     look   what to listen for.   say   one line over it, like 'That slide, in Engel.'   Both can be left out
   snip.set({song: 'auslaender', start: 88, stop: 95, say: '...'});   use the same one again for the next step. It stops by itself
   snip.stop();   call it when you leave the step.   el.hidden = true   when a step has none.
   YouTube loads only when Hear it is tapped. Only one thing plays at a time, with every other SawLoop on the page counted in.
   In a preview copy (<html data-preview>) the video is a labelled link and Try it works. */
(() => {
const slug = t => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/* a song in songs-data.js can be very short: this fills in the rest. songs.js uses it too */
const tapped = (s, p, from, beats) => { try { return (JSON.parse(localStorage.getItem('sawsongs.v1'))?.notes?.[s.id + '/' + p.id] || []).filter(n => n.t >= from && n.t < from + beats).map(n => ({...n, t: n.t - from, d: Math.min(n.d, from + beats - n.t)})); } catch { return []; } };
const doOf = key => { const [, note, sign, how] = /^([A-G])([#b]?)\s*(m|minor|dorian)?/.exec(key || 'D'), n = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11}[note] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);
  const own = 66 + ((n + 6) % 12 + 12) % 12, up = own + 3, home = how === 'dorian' ? own - 2 : how ? up > 74 ? up - 12 : up : own;          // home = its do. A minor song uses the notes of the major key 3 higher
  return home; };
const fill = s => { const home = doOf(s.key); return {by: '', lag: 0, bar: 4, bpm0: s.bpm, ...s, id: s.id || slug(s.name), home, home0: home, scale: 'major', parts: s.parts.map(p => ({look: '', ...p, home: p.key ? doOf(p.key) : home, keyRough: p.keyRough ?? s.keyRough, id: p.id || slug(p.name)}))}; };
/* how many beats a part has, rounded to whole bars */
const beatsOf = (p, s) => p.bars ? p.bars * s.bar : p.start == null || p.stop == null ? s.bar * 8 : Math.max(s.bar, Math.round((p.stop - p.start) * (p.bpm || s.bpm) / 60 / s.bar) * s.bar);
window.SawSongs = {fill, beatsOf, all: () => (window.SONGS || []).map(fill)};

const CSS = `.songsnip{background:var(--iron-2,#2a2f33)}
.songsnip h3{font-size:32px;padding:12px 10px 0}.songsnip .snipsay{margin:4px 0 0;padding:0 10px 10px;font-weight:700;max-width:none}
.songsnip .sniptwo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;padding:8px 10px}.songsnip .sniptwo.one{grid-template-columns:minmax(0,1fr)}
.songsnip .sniptwo button{width:100%;padding:6px}.songsnip .snipkeys{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:8px 10px 6px}
.songsnip .snipkeys button{width:100%;padding:6px 2px;font-size:16px;min-height:48px}.songsnip .vol{padding:0 10px 8px}
.vol{display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;min-height:44px}.vol input{flex:1;min-width:0;width:auto;height:44px;margin:0;padding:0;background:none;border:0;accent-color:var(--spark,#ffe7a3)}
.songsheet .sheetscale{display:none!important}.songsheet p{margin:0;padding:8px 10px;font-weight:700;font-size:17px;line-height:1.25;max-width:none}.songsheet .credit{font-weight:500;font-size:15px;padding:6px 10px}
.songsheet iframe{display:block;width:100%;height:300px;height:clamp(230px,calc(100svh - 410px),440px);border:0;background:#fff}
.songsheet .still{min-height:150px;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;text-align:center;padding:16px;background:var(--paper,#e9ecec);color:var(--ink,#15181a);font-weight:700}.songsheet .still p{margin:0}`;
const dress = () => { if (!document.getElementById('songsnip-css')) { const s = document.createElement('style'); s.id = 'songsnip-css'; s.textContent = CSS; document.head.prepend(s); } };
let band = null, now = null;                                                               // one sound maker for the whole page
/* The click, on or off and how loud, for the whole site. It is remembered on the device. new SawClick(button, slider, onChange) */
const CK = 'sawclick.v1', click = {on: true, vol: .25}; try { Object.assign(click, JSON.parse(localStorage.getItem(CK))); } catch {}
class SawClick {
  constructor(button, slider, tell) { dress(); this.b = button; this.s = slider; this.tell = tell; slider.innerHTML = '<span>Click volume</span><input type="range" min="0" max="100" step="5" aria-label="Click volume">'; this.r = slider.lastChild; SawClick.all.push(this);
    button.onclick = () => SawClick.set({on: !click.on}); this.r.oninput = () => SawClick.set({vol: this.r.value / 100, on: this.r.value > 0}); this.show(); }
  show() { this.b.setAttribute('aria-pressed', click.on); this.r.value = Math.round(click.vol * 100); this.tell(click); }
  static set(o) { Object.assign(click, o); try { localStorage.setItem(CK, JSON.stringify(click)); } catch {} SawClick.all.forEach(c => c.show()); }
}
SawClick.all = []; window.SawClick = SawClick;
/* Under the rolling strip: one line on what rolls by, and the song's sheet in MuseScore's own window, with the bars to set.
   MuseScore's window can't be steered from here and nothing in it is copied. show({song, part, beats, rate, bars, own, skip}). own = the strip shows real notes, not the scale. skip = bars into the part */
class SongSheet {
  constructor(el) {
    dress(); this.el = el; this.preview = document.documentElement.hasAttribute('data-preview'); el.classList.add('songsheet');
    el.innerHTML = '<div class="sheetscale"><h3></h3><p></p></div><div class="sheetscore"><p></p><div class="win"></div><p class="credit"></p></div>'; [this.scale, this.score] = el.children;
  }
  show({song, part, beats, rate, bars, own, skip = 0}) {
    const not = song.score?.not?.includes(part.id), s = not ? null : song.score, live = !this.preview, [line, win, credit] = this.score.children; this.el.hidden = !!part.watch || !!part.tune; if (this.el.hidden) { win.replaceChildren(); this.at = ''; return; }
    const what = own === 'mine' ? 'Green is what you tapped in. Grey is the scale.' : own ? '' : `${song.keyRough || part.keyRough ? 'Our best guess at the scale' : 'The scale'} ${song.name} mostly uses, not its tune.`;
    credit.hidden = win.hidden = !s; if (!s) { line.textContent = what && what + (not ? ' This part is not on the free sheet.' : ' There is no sheet for this song here yet.'); win.replaceChildren(); this.at = ''; return; }
    const page = `https://musescore.com/${/^\d/.test(s.at) ? 'user/' : ''}${s.at}`, long = Math.max(1, Math.round(beats / (s.bar || song.bar))), run = (n, most = 1e9) => `${n} to ${Math.min(most, n + long - 1)}`;
    const same = part.video ? null : song.parts.find(p => !p.video && p.start != null && Math.abs(p.start - part.start) < .6 && s.bars?.[p.id] != null); let known = s.bars?.[part.id] ?? s.bars?.[same?.id];
    if (typeof known === 'string') { const [a, z] = known.match(/\d+/g).map(Number); if (same?.stop != null && z - a + 1 === beatsOf(same, song) / (s.bar || song.bar)) known = a; }      // as long as the part: any stretch of it can be named
    const set = bars || (Array.isArray(known) ? run(known[0] + skip, known[1]) : typeof known === 'number' ? run(known + skip) : known || '') || (s.first != null && part.start != null && !part.video ? run(Math.round((part.start - s.first) * song.bpm / 60 / (s.bar || song.bar)) + 1 + skip) : ''), pace = Math.round(song.bpm * (rate || .75) * (s.pulse || 1) / 5) * 5;
    line.textContent = [what, `The tune is on the sheet below${live ? ': press its Play too' : ''}.`, set ? `This part is bars ${set}.${live ? ` Loop them, BPM ${pace}.` : ''}` : 'We have not matched its bars to this part.'].filter(Boolean).join(' ');
    credit.innerHTML = `Sheet by ${esc(s.by)} on <a href="${page}" target="_blank" rel="noopener">MuseScore</a>.${s.key ? ` It is in ${s.key}, so its letters differ. Same tune.` : ''}${s.low ? ' It uses the low clef, so its notes sit in other places than ours.' : ''}`;
    const at = s.at + navigator.onLine; if (this.at === at) return; this.at = at;
    win.innerHTML = this.preview ? `<div class="still"><p>On your website, MuseScore's player rolls the real tune here</p><a class="plate" href="${page}" target="_blank" rel="noopener">Open it on MuseScore</a></div>`
      : navigator.onLine ? `<iframe src="${page}/embed" title="${esc(song.name)} sheet music on MuseScore" loading="lazy" allow="autoplay; fullscreen" allowfullscreen></iframe>` : '<div class="still"><p>MuseScore needs internet.</p></div>';
  }
}
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
/* the rolling strip: beats on top, the staff under them, do re mi and the bend under each note, all on one clock */
const ROLL = {pulse: true, spelled: true, saws: true, sheetHeight: (w, o) => o.notes.length && !o.mine ? w < 520 ? 136 : 170 : w < 520 ? 118 : 130, barHeight: (w, o) => o.notes.length && !o.mine ? w < 520 ? 160 : 190 : w < 520 ? 76 : 88}; window.SawStrip = ROLL;
class SongSnip {
  constructor(el, o) {
    dress();
    band ||= new Band(); this.el = el; this.mode = ''; this.rate = .75; el.classList.add('songsnip');
    el.innerHTML = '<h3></h3><p class="snipsay"></p><div class="sniploop"></div><div class="sniptwo"><button class="main">Hear it</button><button class="main">Try it</button></div><div class="sniproll"></div><div class="snipsheet"></div><div class="snipkeys" role="group" aria-label="Speed"></div><label class="vol"></label>';
    const q = c => el.querySelector(c); [this.hearBtn, this.tryBtn] = q('.sniptwo').children; this.keys = q('.snipkeys');
    this.keys.innerHTML = [[.5, 'Slow'], [.75, 'Middle'], [1, '<span>Full<span class="pcOnly"> speed</span></span>']].map(([r, t]) => `<button class="quiet" data-r="${r}">${t}</button>`).join('') + '<button class="quiet">Click</button>'; new SawClick(this.keys.children[3], q('.vol'), c => { band.clickVol = c.vol; if (this.mode === 'try') band.clickOn = c.on; });
    this.loop = new SawLoop(q('.sniploop'), {wait: true, keep: () => q('.sniproll'), speed: this.rate,
      onReady: () => { const s = this.song; if (this.loop.bad && !this.loose && s.film && this.video === s.video) { this.video = s.film; this.lag = s.filmLag ?? null; this.aim(); } this.show(); },
      onTick: s => { if (this.mode === 'video' && !this.loose) this.roll.at(s * this.song.bpm / 60); },
      onChange: on => { if (on) { if (this.mode && this.mode !== 'video') this.quiet(); now?.stop(); now = this; this.mode = 'video'; } else if (this.mode === 'video') { this.mode = ''; if (now === this) now = null; this.roll.at(0, false); } this.show(); }});
    this.roll = new SongRoll(q('.sniproll'), ROLL);
    this.sheet = new SongSheet(q('.snipsheet'));
    this.hearBtn.onclick = () => { if (this.mode === 'video' || this.mode === 'hear') this.stop(); else if (this.canFilm()) this.loop.play(); else this.sound('hear'); };
    this.tryBtn.onclick = () => this.mode === 'try' ? this.stop() : this.sound('try');
    this.keys.onclick = e => { const b = e.target.closest('button'); if (!b?.dataset.r) return; { this.rate = +b.dataset.r; this.loop.pace(this.rate); if (this.mode === 'try' || this.mode === 'hear') band.speed(this.rate); } this.show(); };
    document.addEventListener('sawplay', e => { if (e.detail !== this.loop && (this.mode === 'try' || this.mode === 'hear')) this.stop(); });
    addEventListener('online', () => this.show()); addEventListener('offline', () => this.show());
    this.set(o);
  }
  set(o) {
    this.stop(); const S = SawSongs.all(), s = S.find(x => x.id === o.song || x.name === o.song); this.el.classList.toggle('none', !s); if (!s) { console.warn('SongSnip: no song', o.song); this.el.hidden = true; return; } this.el.hidden = false;
    const p = s.parts.find(x => x.id === o.part) || s.parts.find(x => x.start === o.start && x.stop === o.stop) || {look: ''};
    this.bars = o.bars; const at = p.id ? p : s.parts.find(x => !o.video && x.start <= o.start && x.stop > o.start) || {}; this.song = {...s, bpm: at.bpm || s.bpm, home: at.home || s.home, keyRough: at.keyRough ?? s.keyRough}; this.part = {...p, ...(o.start != null && {start: o.start, stop: o.stop}), look: o.look ?? p.look}; this.loose = !!o.video; this.video = o.video || p.video || s.video || null; this.lag = o.video || p.video ? 0 : s.lag; this.beats = beatsOf(this.part, s);
    const ears = p.tune || o.video || !at.id ? [] : tapped(this.song, at, Math.round(((this.part.start ?? 0) - (at.start ?? 0)) * this.song.bpm / 60), this.beats); this.mine = !!ears.length;      // what the person tapped in on the song page, on this device
    this.notes = p.tune ? SongRoll.tune(p.tune, {home: s.home, scale: s.scale}) : ears;       // only tunes that are free to use have any
    this.el.children[0].textContent = s.name; this.el.children[1].textContent = o.say || ''; this.el.children[1].hidden = !o.say;
    this.roll.set({notes: this.notes, mine: this.mine, guide: SongRoll.guide(s.home, s.scale, this.beats), home: s.home, scale: s.scale, beats: this.beats, bar: this.line = this.part.uneven ? this.beats : s.bar}); this.roll.at(0, false); this.aim(); this.show();
  }
  aim() { const a = this.lag == null || this.part.start == null ? null : this.part.start + this.lag; this.loop.set({video: this.video, name: this.song.name, start: a, stop: a == null || this.part.stop == null ? null : this.loose ? this.part.stop : a + this.beats * 60 / this.song.bpm, look: this.part.look, upTo: a == null || this.part.stop == null ? null : this.part.stop + this.lag}); this.loop.el.hidden = !this.video || this.part.start == null; }
  canFilm() { return !this.loop.el.hidden && !this.loop.o.preview && !this.loop.bad && navigator.onLine; }
  async sound(as) {                                                                        // the page's own clock: beats, or the notes of a free tune
    now?.stop(); SawLoop.hush(); this.stop(); now = this; this.mode = as; this.show(); const s = this.song;
    band.clickOn = click.on && as === 'try'; if (as === 'try') inView(this.hearBtn.parentNode, this.roll.el); band.beatOn = false; band.tuneOn = as === 'hear';
    try { await band.start({bpm: s.bpm, rate: this.rate, bar: this.line, beats: this.beats, notes: this.notes, from: 0, countIn: s.bar}); } catch { this.stop(); return; }
    if (this.mode !== as) { if (!now) band.stop(); return; }
    cancelAnimationFrame(this.raf); const go = () => { if (this.mode !== as) return; this.roll.at(band.pos()); this.raf = requestAnimationFrame(go); }; go();
  }
  quiet() { cancelAnimationFrame(this.raf); if (now === this) now = null; band.stop(); }
  stop() { const was = this.mode; if (!was) return; this.mode = ''; if (was === 'video') { if (now === this) now = null; this.loop.stop(); } else this.quiet(); this.roll.at(0, false); this.show(); }
  show() {
    if (!this.song) return; const h = this.mode === 'video' || this.mode === 'hear', t = this.mode === 'try', B = [...this.keys.querySelectorAll('button')];
    this.sheet.show({song: this.song, part: this.part, beats: this.beats, rate: this.rate, bars: this.bars, own: this.mine ? 'mine' : !!this.notes.length});
    this.hearBtn.hidden = !h && !this.canFilm() && !this.notes.length; this.hearBtn.parentNode.classList.toggle('one', this.hearBtn.hidden);
    this.hearBtn.textContent = h ? 'Stop' : 'Hear it'; this.hearBtn.classList.toggle('stop', h); this.tryBtn.textContent = t ? 'Stop' : 'Try it'; this.tryBtn.classList.toggle('stop', t);
    B.forEach(b => b.setAttribute('aria-pressed', b.dataset.r ? +b.dataset.r === this.rate : click.on));
  }
}
/* Try it: bring the buttons to the top when the strip would start off screen */
const inView = (top, strip) => { if (strip.getBoundingClientRect().bottom > innerHeight) top.scrollIntoView?.({block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); };
SongSnip.inView = inView; window.SongSnip = SongSnip; window.SongSheet = SongSheet;
})();
