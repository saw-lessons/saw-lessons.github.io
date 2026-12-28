/* score.js: the whole tune on the staff, line under line, for the Full pieces page. Needs roll.js.
   Score.show({notes, beats, bar, home, from, to})  draws it, or only the beats from from to to.   Score.at(beat) lights the note that sounds, -1 for none.   Score.say({sing, name, step}, words) spells it out, or shows the words when no note sounds
   Score.onLine = beat => {...}  a line was tapped. Only for tunes that are free to print. */
const Score = (() => {
  const $ = id => document.getElementById(id), NTH = ['1st', '2nd', '3rd', '4th', '5th'];
  let lines = [], had = '', was = null;
  /* step 0 is the bottom line, 1 the space above it */
  const where = s => s < 0 ? s === -1 ? 'just under the lines' : 'below the lines' : s > 8 ? s === 9 ? 'just over the lines' : 'above the lines' : s % 2 ? `${NTH[(s - 1) / 2]} space up` : s === 0 ? 'bottom line' : s === 8 ? 'top line' : s === 4 ? 'middle line' : `${NTH[s / 2]} line up`;
  function show(o) {
    const el = $('score'), w = el.clientWidth; if (!w) return;
    const page = o.notes.filter(n => n.t < (o.to ?? o.beats) - .01 && n.t + n.d > (o.from || 0) + .01), fine = Math.min(...(page.length ? page : o.notes).map(n => n.d)), need = o.print?.px ? o.print.px : fine < .9 ? 54 : fine < 1.9 ? 32 : 18, room = w - (w < 520 ? 122 : 160), most = Math.floor(room / (o.bar * need)), all = Math.round(o.beats / o.bar), from = o.from || 0, to = o.to ?? o.beats, key = JSON.stringify([w, from, to, o.home, o.beats, o.print, o.notes.map(n => [n.t, n.d, n.m])]);
    if (key === had) return; had = key; lines = []; el.replaceChildren();
    const step = most ? o.bar * Math.min(o.bar === 2 ? 6 : 4, most, all) : o.bar / 2;                     // a long bar takes two lines on a phone
    for (let t0 = from; t0 < to - .01; t0 += step) {
      const end = Math.min(to, t0 + step), a = Math.floor(t0 / o.bar) + 1, z = Math.ceil(end / o.bar - .01), row = document.createElement('div'), b = document.createElement('button'), d = document.createElement('div');
      if (!lines.length && !o.notes.some(n => n.t < end - .01)) continue;                                  // nothing to play yet
      row.className = 'scoreLine'; b.className = 'quiet'; const long = step < o.bar ? `Bar ${a}, ${t0 % o.bar ? 'second' : 'first'} half` : z > a ? `Bars ${a} to ${z}` : `Bar ${a}`; b.textContent = '▶ ' + (w < 520 && step < o.bar ? `Bar ${a}${t0 % o.bar ? ', half 2' : ''}` : long); b.setAttribute('aria-label', 'Play from ' + long); b.onclick = () => api.onLine?.(t0);
      row.append(b, d); el.append(row);
      const N = o.notes.filter(n => n.t < end - .01 && n.t + n.d > t0 + .01).map(n => { const s = Math.max(n.t, t0); return {...n, on: n.t < t0 - .01, t: s - t0, d: Math.min(n.t + n.d, end) - s}; }), print = {...o.print, time: lines.length ? null : o.print?.time, marks: (o.print?.marks || []).filter(m => m.t >= t0 && m.t < end).map(m => ({...m, t: m.t - t0}))};
      const R = new SongRoll(d, {still: true, roller: false, spelled: true, saws: false, words: false, last: end >= o.beats - .01, shut: end % o.bar < .01, notes: N, home: o.home, octave: 0, beats: end - t0, bar: o.bar, print, sheetHeight: w < 520 ? 118 : 146}); R.at(-1, false);
      lines.push({R, t0, end, on: null, row});
    }
    was = null;
  }
  function at(beat) { for (const l of lines) { const p = beat - l.t0, n = beat >= 0 && beat < l.end && p >= 0 ? l.R.o.notes.find(n => p >= n.t - .02 && p < n.t + n.d - .04) || null : null; if (n !== l.on) { l.on = n; l.R.at(n ? n.t : -1, !!n); } } }
  function say(n, wait) { const k = n ? n.sing + n.name + n.step : wait || ''; if (k === was) return; was = k; $('lit').classList.toggle('idle', !n); $('litSing').textContent = n ? n.sing : ''; $('litName').textContent = n ? n.name : ''; $('litWhere').textContent = n ? where(n.step) : wait || 'Press Hear it. Each note tells you its name.'; }
  /* the line that holds this beat, and where the lines start and end on the screen */
  const lineAt = beat => lines.find(l => beat >= l.t0 && beat < l.end)?.row, span = () => lines.length ? [lines[0].row.getBoundingClientRect().top, lines.at(-1).row.getBoundingClientRect().bottom] : [1e9, 1e9];
  const api = {show, at, say, where, lineAt, span, onLine: null}; return api;
})();
