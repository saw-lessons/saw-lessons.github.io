/* loop.js: a real video that goes round and round, with sheet music rolling along under it.
   It uses YouTube's own player and its own controls. Nothing is copied, cut, covered or hidden.
   Needs roll.js only if you give it a sheet.

   <div id="clip"></div>
   const clip = new SawLoop(document.getElementById('clip'), {
     video: 'x2rQzv8OWEY', name: 'Engel',      // YouTube id, and who or what it is
     start: 0, stop: 20,                       // seconds in that video. Leave start out if you don't know it: then it plays from the top and does not loop
     look: 'just whistling',                   // what to watch or listen for
     speed: .75,                               // 1 is full speed
     sheet: {notes: SongRoll.tune('1 2 3 1'), home: 62, scale: 'major', bpm: 60, beats: 4},   // optional. Only tunes that are free to use
     keep: () => document.getElementById('notes'),   // something the small corner video must not cover, like the note strip. Its own sheet is kept clear by itself
     buttons: true,                            // its own Play, Slow, Middle, Full speed
     kind: 'copy',                             // Repeat is remembered on the device for each kind: 'copy' (tunes and songs) starts on, 'watch' (someone talks) starts off
     wait: true});                             // true = load YouTube only when Play is tapped. Use it when a page has many clips
   clip.set({start: 30, stop: 36, look: '...'});   clip.play();   clip.stop();   clip.pace(.5);
   A clip with a start and a stop has a Repeat button. Off, the video plays on past the clip to its own end, and Play goes on from where you stopped. On again, it goes back to the clip.
   A clip that starts later than 0:00 also has From the beginning: the whole video from 0:00, with Repeat off for now.
   Scroll down past a clip that is playing and it follows in a corner, still looping: the same player, moved with CSS only, so nothing loads again. Scroll back, or tap Close, and it is in its place.
   SawLoop.hush() stops whichever clip is playing. A clip that starts sends 'sawplay' on document.
   onTick(seconds since start), onChange(playing or not), onReady() are yours to fill in.
   With <html data-preview> (a preview where YouTube can't run) or no internet it shows a labelled link with the times. */
(() => {
const clock = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const CSS = `.sawloop .tv{position:relative;height:0;padding-top:56.25%;background:#000;color:#f1f3f4;overflow:hidden}
.sawloop .pip{position:absolute;left:0;top:0;width:100%;height:100%;background:#000}
.sawloop .pip iframe{position:absolute;left:0;top:0;width:100%;height:100%;border:0}
.sawloop .top{display:none}
.sawloop .pip.mini{position:fixed;z-index:60;left:auto;right:8px;bottom:8px;top:auto;width:356px;height:248px;box-shadow:0 0 0 3px #3b4248,0 6px 22px #000}
.sawloop .pip.mini.up{top:8px;bottom:auto}
.sawloop .mini .top{display:flex;align-items:center;justify-content:space-between;gap:8px;height:48px;padding:0 0 0 10px;background:#2a2f33;font-weight:700;font-size:17px;line-height:1.1;overflow:hidden}
.sawloop .mini .top span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sawloop .mini .top button{width:auto;margin:0;min-height:48px;padding:0 14px;flex:none}
.sawloop .pip.mini iframe{top:48px;height:200px}
@media(max-width:760px){.sawloop .pip.mini{width:200px}}
.sawloop .rep{display:block;width:100%;min-height:60px;margin:8px 0 0;font:800 28px/48px var(--display,sans-serif);padding:6px}
.rs{font-style:normal}
.sawloop .still{position:absolute;left:0;top:0;width:100%;height:100%;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;text-align:center;padding:12px;background:#0e1011}
.sawloop .still p{margin:0;font-weight:700;font-size:20px;line-height:1.25}
.sawloop .out{display:block;padding:8px 10px;font-size:16px}
.out>.whole{display:inline-flex;box-sizing:border-box;width:auto;max-width:100%;min-height:44px;margin:4px 0 0;padding:4px 14px;font-size:16px}
.sawloop .keys{display:grid;grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,1fr));gap:6px;padding:8px 0}
.sawloop .keys button{min-height:56px;padding:6px 2px}`;
let api = null, one = null; const all = [];
/* Repeat, on or off, remembered on this device for each kind of clip */
const RK = 'sawRepeat', kept = () => { try { return JSON.parse(localStorage.getItem(RK)) || {}; } catch { return {}; } };
const repeats = kind => kept()[kind] ?? kind !== 'watch', keepRepeat = (kind, on) => { try { localStorage.setItem(RK, JSON.stringify({...kept(), [kind]: on})); } catch {} document.dispatchEvent(new Event('sawrepeat')); };
document.addEventListener('sawrepeat', () => { for (const c of all) if (!c.playing && !c.rest) { c.repeat = repeats(c.o.kind); c.face(); } });
const load = () => api ||= new Promise((yes, no) => {
  if (window.YT?.Player) return yes();
  const was = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { was?.(); yes(); };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { s.remove(); api = null; no(); }; document.head.append(s);
});

class SawLoop {
  constructor(el, o = {}) {
    if (!document.getElementById('sawloop-css')) { const s = document.createElement('style'); s.id = 'sawloop-css'; s.textContent = CSS; document.head.prepend(s); }
    this.o = {speed: 1, kind: 'copy', preview: document.documentElement.hasAttribute('data-preview'), ...o}; this.el = el; this.playing = false; this.ready = false; this.bad = false; this.t = 0;
    el.classList.add('sawloop'); el.innerHTML = '<div class="tv"><div class="pip"><div class="top"><span></span><button class="quiet">Close</button></div><div class="spot"></div></div></div><button class="rep quiet" aria-pressed="true"><span>Repeat <i class="rs">on</i></span></button>'; this.tv = el.firstChild; this.pip = this.tv.firstChild; this.rep = el.children[1]; this.repeat = repeats(this.o.kind); this.rest = false; all.push(this);
    this.rep.onclick = () => { this.repeat = !this.repeat; keepRepeat(this.o.kind, this.repeat); this.face(); };
    this.pip.querySelector('button').onclick = () => { this.shut = true; this.small(false); };
    const look = () => { if (!this.wait) this.wait = requestAnimationFrame(() => { this.wait = 0; this.follow(); }); }; addEventListener('scroll', look, {passive: true}); addEventListener('resize', look);
    if (this.o.buttons) {
      this.keys = document.createElement('div'); this.keys.className = 'keys';
      this.keys.innerHTML = '<button class="main">Play</button>' + [[.5, 'Slow'], [.75, 'Middle'], [1, '<span>Full<span class="pcOnly"> speed</span></span>']].map(([r, t]) => `<button class="quiet" data-r="${r}">${t}</button>`).join('');
      this.keys.onclick = e => { const b = e.target.closest('button'); if (!b) return; b.dataset.r ? this.pace(+b.dataset.r) : this.playing ? this.stop() : this.play(); };
      el.append(this.keys);
    }
    if (this.o.sheet) { const d = document.createElement('div'); el.append(d); this.roll = new SongRoll(d, {roller: false}); }
    this.out = document.createElement('div'); this.out.className = 'out'; el.append(this.out);
    this.out.onclick = e => { if (e.target.closest('.whole')) this.whole(); };
    addEventListener('online', () => { if (!this.o.wait) this.open(); this.face(); }); addEventListener('offline', () => this.face());
    this.set({}); if (!this.o.wait) this.open();
  }
  get round() { return this.loops && this.repeat; }
  small(on, up) { this.pip.classList.toggle('mini', on); this.pip.classList.toggle('up', !!(on && up)); if (on) this.pip.querySelector('.top span').textContent = this.o.name; }
  follow() {                                     // scrolled past while playing: into a corner, where it covers neither the notes nor its own buttons
    const on = this.pip.classList.contains('mini'), box = this.tv.getClientRects()[0]; if (!box) { this.small(false); return; }
    if (box.bottom > 60) { this.shut = false; this.small(false); return; }
    if (this.shut || !(this.playing || on)) return;
    const k = (this.o.keep?.() || this.roll?.el)?.getClientRects()[0], H = innerHeight, need = 244, seen = k && k.bottom > 0 && k.top < H, low = !seen || H - k.bottom >= need, high = seen && k.top >= need + (innerWidth < 760 ? 48 : 0), up = this.pip.classList.contains('up');
    if (!low && !high) this.small(false); else this.small(true, on && (up ? high : low) ? up : !low);
  }
  get loops() { return this.o.start != null && this.o.stop != null; }
  set(o) {
    const {video: was, start, stop} = this.o; Object.assign(this.o, o); const other = this.o.video !== was || this.o.start !== start || this.o.stop !== stop;
    if (other) { this.rest = this.zero = false; this.repeat = repeats(this.o.kind); }
    if (this.o.video !== was) { this.stop(); this.bad = false; if (this.ready && this.o.video) this.cue(); else if (this.o.video && !this.o.wait) this.open(); }
    else if (this.playing && this.loops && (other || this.round)) this.jump();
    this.beatLength(); this.face(); this.follow();
  }
  beatLength() { const s = this.o.sheet; if (this.roll && s) { this.roll.set({notes: s.notes, home: s.home, scale: s.scale, beats: s.beats}); this.roll.at(0, false); } }
  cue() { this.on = this.o.video; this.p.cueVideoById({videoId: this.o.video, startSeconds: this.o.start || 0}); }
  link() { return `https://www.youtube.com/watch?v=${this.o.video}` + (this.o.start != null ? `&t=${Math.floor(this.o.start + .05)}s` : ''); }
  linkBtn() { const o = this.o, more = this.loops ? `stop at ${clock(o.upTo ?? o.stop)}${o.look ? ', ' + o.look : ''}` : 'from the start';
    return `<a class="plate" href="${esc(this.link())}" target="_blank" rel="noopener">Open ${esc(o.name)}${o.start != null ? ' at ' + clock(o.start) : ''}<small>${esc(more)}</small></a>`; }
  face() {                                       // what stands in when the video itself can't
    this.tv.querySelector('.still')?.remove(); if (!this.o.video) { this.out.replaceChildren(); return; }
    const off = !navigator.onLine && !this.ready, why = this.o.preview ? (this.loops ? `On your website, ${esc(this.o.name)} loops here, ${clock(this.o.start)} to ${clock(this.o.upTo ?? this.o.stop)}` : `On your website, ${esc(this.o.name)} plays here`)
      : off ? 'The video needs internet. The rest of the page works without it.' : this.bad ? 'YouTube will not play this one here. Watch it on YouTube.' : '';
    if (why) { const d = document.createElement('div'); d.className = 'still'; d.innerHTML = (off ? '<img alt="" src="player.svg" style="height:48%;width:auto">' : '') + `<p>${why}</p>` + (off ? '' : this.linkBtn()); this.tv.append(d); }
    this.out.innerHTML = why ? '' : `<a href="${esc(this.link())}" target="_blank" rel="noopener">Open on YouTube${this.o.start != null ? ' at ' + clock(this.o.start) : ''}</a>${this.loops ? `, stop at ${clock(this.o.upTo ?? this.o.stop)}${this.o.look ? ', ' + esc(this.o.look) : ''}` : ''}${this.loops && this.o.start > 0 ? '<br><button class="quiet whole">From the beginning</button>' : ''}`;
    this.rep.hidden = !!why || !this.loops; this.rep.setAttribute('aria-pressed', this.repeat); this.rep.querySelector('.rs').textContent = this.repeat ? 'on' : 'off';
    if (this.keys) { this.keys.hidden = !!why; const b = this.keys.children; b[0].textContent = this.playing ? 'Stop' : 'Play'; b[0].classList.toggle('stop', this.playing); for (const k of [...b].slice(1)) k.setAttribute('aria-pressed', +k.dataset.r === this.o.speed); }
  }
  open(then) {
    if (this.o.preview || !this.o.video || !navigator.onLine || this.p) return; this.p = 1; if (then) this.then = true;
    load().then(() => { this.on = this.o.video;
      const p = new YT.Player(this.tv.querySelector('.spot'), {width: '100%', height: '100%', videoId: this.o.video, playerVars: {...((this.ccMade = !!this.o.cc) ? {cc_load_policy: 1, cc_lang_pref: 'en'} : {}), playsinline: 1, rel: 0, start: Math.floor(this.o.start || 0)}, events: {
        onReady: () => { if (this.remake && this.ccMade !== !!this.o.cc) { this.remake(p); return; } this.p = p; this.ready = true; if (this.o.video && this.on !== this.o.video) this.cue(); this.face(); this.o.onReady?.(); if (this.then) { this.then = false; this.play(); } },
        onStateChange: e => { this.state = e.data; if (e.data === 1) this.began(); else if (e.data === 0 && this.playing && this.round) { this.jump(); p.playVideo(); } else if (e.data === 2 || e.data === 0) this.halt(); },
        onError: () => { this.bad = true; this.halt(); this.face(); this.o.onReady?.(); }}}); }, () => { this.p = null; this.bad = true; this.face(); });
  }
  play() { if (!this.ready) { this.open(true); return; } if (this.bad || !this.o.video) return; if (this.zero) this.jump(0); else if (this.loops && (this.round || !this.rest)) this.jump(); this.zero = this.rest = false; this.p.playVideo(); this.p.setPlaybackRate(this.o.speed); }
  whole() { this.repeat = false; this.zero = true; this.face(); this.play(); }      // all of the video, from 0:00
  stop() { if (this.playing) { if (this.ready) this.p.pauseVideo(); this.small(false); } this.halt(); }
  pace(r) { this.o.speed = r; if (this.ready) this.p.setPlaybackRate(r); this.face(); }
  jump(to = this.o.start) { this.p.seekTo(to, true); this.t = this.goal = to; this.hold = performance.now() + 1500; }
  began() {                                      // also when someone presses play inside YouTube's own player
    if (this.playing) return; if (one && one !== this) { one.stop(); one.small(false); } one = this; this.playing = true; this.follow(); document.dispatchEvent(new CustomEvent('sawplay', {detail: this})); this.p.setPlaybackRate(this.o.speed);
    const t = this.p.getCurrentTime(); if (this.round && !this.hold && (t < this.o.start - 4 || t > this.o.stop)) this.jump(); else if (!this.hold) this.t = t;
    this.raw = this.last = null; this.face(); this.o.onChange?.(true); cancelAnimationFrame(this.raf); this.frame();
  }
  halt() { this.hold = 0; if (!this.playing) return; this.playing = false; this.rest = this.loops && !this.repeat && this.state !== 0;      // Repeat off: Play goes on from here
    cancelAnimationFrame(this.raf); this.roll?.at(0, false); this.face(); this.o.onChange?.(false); }
  time() {                                       // YouTube tells the time in jumps, so glide between them
    const raw = this.p.getCurrentTime(), now = performance.now(), dt = this.last ? Math.min(.1, (now - this.last) / 1000) : 0; this.last = now;
    if (this.hold) { if (now > this.hold || Math.abs(raw - this.goal) < 1) { this.hold = 0; this.t = raw; } this.raw = raw; this.heard = now; return this.t; }
    if (this.state === 1 && now - (this.heard || 0) < 1000) this.t += dt * this.o.speed;
    if (raw !== this.raw) { const off = raw - this.t; this.t += Math.abs(off) > .3 ? off : off * .25; this.raw = raw; this.heard = now; }
    return this.t;
  }
  frame() {
    if (!this.playing) return; const t = this.time();
    if (this.round && !this.hold && (t >= this.o.stop - .03 || t < this.o.start - 4)) this.jump();
    if (this.loops && (this.round || this.t <= this.o.stop && this.t >= this.o.start - .3)) { const s = Math.max(0, this.t - this.o.start);      // outside the clip the notes wait
      if (this.roll) this.roll.at(s * this.o.sheet.bpm / 60); this.o.onTick?.(s); }
    this.raf = requestAnimationFrame(() => this.frame());
  }
}
SawLoop.clock = clock; SawLoop.repeats = repeats; SawLoop.keepRepeat = keepRepeat; SawLoop.hush = () => { if (one?.playing) one.stop(); one?.small(false); }; window.SawLoop = SawLoop;
})();
