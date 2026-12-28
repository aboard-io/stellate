// DECKS, as a room: two songs, each on a deck, and a fader between them (ui/os/app/dj.js, the commands dj.*). The two waves run
// past one line, the beat now, so how close the decks are can be seen as well as heard. A deck plays a song made ready beforehand,
// beside the song that is open and never in it, so nothing here changes the song. Fills S88Rooms.made.decks.
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const M = window.S88, A = window.S88App, C = window.S88C, P = window.S88Plain, { h, icon, menu } = P, knob = window.S88Controls.control;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), HUE = ['#c64e1c', '#1b7d90'], AB = 'AB', BEATS = 16; // (beats across the window)
let index = null, kept = [];
window.S88Rooms.made.decks = async (el, g) => {
  await window.S88Rooms.need('room-decks.css');
  const { nice } = g, D = A.dj, deck = k => D.deck(k), act = (id, a) => { if (M.start) M.start(); return C.exec(id, a); };
  if (!index) try { index = (await (await fetch('songs/index.json')).json()).filter(x => x.kind !== 'template' && x.kind !== 'extra'); } catch (e) { index = []; }
  kept = ((await window.S88L.api('listSongs').catch(() => null)) || []).map(x => x.name);
  if (!el.isConnected) return {};
  if (g.playing()) g.play();
  const waves = [0, 1].map(k => h('canvas', { class: 'dk-wave', 'data-deck': k, 'aria-hidden': 'true', title: msg('decks-drag-it-to-move-the-song') })), sides = [0, 1].map(k => h('section', { class: 'rcard dk-deck', 'aria-label': msg('decks-deck', { value: AB[k] }), style: { '--c': HUE[k] } })), mid = h('section', { class: 'rcard dk-mid', 'aria-label': msg('decks-between-the-decks') });
  const near = h('p', { class: 'dk-near', role: 'status' }), clocks = [0, 1].map(() => h('output')), views = [null, null];
  el.append(h('div', { class: 'rbar' }, window.S88Rooms.title(msg('decks-decks')), h('p', { class: 'dk-tip' }, msg('decks-play-one-song-match-the-other'))), h('div', { class: 'dk-waves' }, ...waves), h('div', { class: 'dk-row' }, sides[0], mid, sides[1]));

  // ======================================================================= the songs
  const load = (k, id, a, name) => { act(id, { deck: k, ...a }); if (name) g.say(msg('decks-getting-ready', { name })); draw(); };
  const songs = (at, k) => menu(at, [{ label: nice(M.song.name), note: msg('decks-the-song-that-is-open'), go: () => load(k, 'dj.load', { genre: '' }) }, { label: msg('decks-a-new-song-by-genre'), note: D.genres().length, go: () => menu(at, [{ head: msg('decks-written-for-this-deck') }, ...D.genres().map(x => ({ label: nice(x), go: () => load(k, 'dj.load', { genre: x }, nice(x)) }))], { label: msg('decks-genres') }) },
    ...(kept.length ? [{ head: msg('decks-yours') }, ...kept.map(n => ({ label: nice(n), go: () => load(k, 'dj.kept', { deck: k, name: n }, nice(n)) }))] : []),
    { head: msg('decks-songs-by-tempo') }, ...index.slice().sort((a, b) => a.bpm - b.bpm).map(x => ({ label: nice(x.name), note: msg('app-bpm', { n: x.bpm }), go: () => load(k, 'dj.song', { file: x.file, name: x.name }, nice(x.name)) }))], { label: msg('decks-a-song-for-deck', { value: AB[k] }) });

  // ======================================================================= a deck's panel, made again when what it says changes
  const stateOf = k => { const d = deck(k), o = deck(1 - k); return [d.state, d.name, d.playing, d.pitch, o.state, o.tempo, d.eq.low, d.eq.mid, d.eq.hi, d.vol].join('|'); }, was = ['', ''];
  const gain = v => v <= D.EQ_MIN ? msg('decks-off') : Units.db(v);
  function side(k) {
    const d = deck(k), o = deck(1 - k), ready = d.state === 'READY', need = ready && o.state === 'READY' ? (o.tempo / d.bpm - 1) * 100 : null, far = need != null && Math.abs(need) > 8, same = need != null && Math.abs(d.tempo - o.tempo) < 0.05, n = 'deck' + k;
    const eq = (label, band) => knob({ id: n + band, k: n + band, label, min: D.EQ_MIN, max: D.EQ_MAX, def: 0, mid: 0, value: d.eq[band], hue: 'tone', format: gain, set: v => act('dj.eq', { deck: k, band, value: v }) });
    const over = h('canvas', { class: 'dk-over', role: 'slider', tabindex: 0, 'data-k': n + 'over', 'aria-label': msg('decks-place-in-the-song-deck', { value: AB[k] }), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(d.secs ? d.pos / d.secs * 100 : 0), title: msg('decks-press-to-go-there') });
    const to = e => { if (deck(k).state !== 'READY') return; const r = over.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width, 0, 0.999), beat = 4 * 60 / d.bpm; act('dj.seek', { deck: k, at: Math.floor(x * d.secs / beat) * beat / d.secs }); };
    over.onpointerdown = to; over.onkeydown = e => { const q = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!q || !ready) return; e.preventDefault(); e.stopPropagation(); const now = deck(k), at = now.pos + q * 4 * 60 / d.bpm; act('dj.seek', { deck: k, at: clamp(at / d.secs, 0, 0.999) }); };
    views[k] = over;
    return [h('header', null, h('b', { class: 'dk-ab' }, AB[k]), h('button', { type: 'button', class: 'dk-song', 'data-k': n + 'song', 'aria-haspopup': 'menu', onclick: e => songs(e.currentTarget, k) }, h('span', null, d.state === 'EMPTY' ? msg('decks-choose-a-song') : nice(d.name)), icon('down', 14)), clocks[k]), over,
      h('div', { class: 'dk-go' }, h('button', { type: 'button', class: 'pl-b dk-play', 'data-k': n + 'play', 'aria-label': d.playing ? msg('decks-stop-deck', { deck: AB[k] }) : msg('decks-play-deck', { deck: AB[k] }), 'aria-pressed': String(d.playing), disabled: !ready, onclick: () => play(k) }, h('span', { style: { display: 'contents' }, html: d.playing ? '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/></svg>' : '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5L20 12L7 19.5Z" fill="currentColor"/></svg>' })),
        h('button', { type: 'button', class: 'pl-b', 'data-k': n + 'cue', disabled: !ready, title: d.playing ? msg('decks-stop-and-go-back-to-the') : msg('decks-playing-starts-from-here-and-comes'), onclick: () => { act('dj.cue', { deck: k }); if (!d.playing) g.say(msg('decks-the-cue-is-here')); draw(); } }, d.playing ? msg('decks-back-to-cue') : msg('decks-set-cue')),
        h('button', { type: 'button', class: 'pl-b', 'data-k': n + 'match', disabled: need == null || far || same, title: far ? msg('decks-the-two-tempos-are-too-far') : msg('decks-this-song-at-the-other-s'), onclick: () => { act('dj.sync', { deck: k }); draw(); } }, same ? msg('decks-tempo-matched') : msg('decks-match-tempo')),
        h('span', { class: 'dk-push' }, [[-1, msg('decks-hold-it-back-a-little'), 'back1'], [1, msg('decks-push-it-on-a-little'), 'fwd']].map(([dir, words, ic]) => h('button', { type: 'button', class: 'pl-b', disabled: !ready, 'data-k': n + 'push' + dir, 'aria-label': words, title: words, onclick: () => act('dj.nudge', { deck: k, dir }) }, icon(ic, 15))))),
      h('div', { class: 'rg-lines fill dk-knobs' }, eq(msg('decks-low'), 'low'), eq(msg('decks-middle'), 'mid'), eq(msg('decks-high'), 'hi'), knob({ id: n + 'pitch', k: n + 'pitch', label: msg('decks-speed'), min: -8, max: 8, step: 0.1, def: 0, mid: true, value: d.pitch, hue: 'time', format: v => Units.percent(+v, { places: 1, sign: true }), about: msg('decks-faster-is-higher-too-as-on'), set: v => ready && act('dj.pitch', { deck: k, value: v }) }), knob({ id: n + 'vol', k: n + 'vol', label: msg('decks-level'), min: 0, max: 100, def: 80, value: d.vol, hue: 'level', set: v => act('dj.fader', { deck: k, value: v }) }))];
  }
  const play = k => { if (deck(k).state !== 'READY') return; if (g.playing()) g.play(); act('dj.play', { deck: k }); draw(); };
  const draw = () => { if (P.dragging) return; for (const k of [0, 1]) { const now = stateOf(k); if (now === was[k]) continue; was[k] = now; g.keep(() => sides[k].replaceChildren(...side(k))); } };
  const cross = P.range({ id: 'xf', bare: true, mid: true, label: msg('decks-from-deck-a-to-deck-b'), min: 0, max: 100, value: D.xf(), def: 50, color: '#1c1e21', set: v => act('dj.xfade', { value: v }) });
  mid.append(near, h('div', { class: 'dk-x' }, h('b', { style: { color: HUE[0] } }, S88L10n.t('ui-room-decks-a-label')), cross, h('b', { style: { color: HUE[1] } }, S88L10n.t('ui-room-decks-b-label'))), h('span', { class: 'dk-word' }, msg('decks-crossfader')));

  // ======================================================================= the waves
  function wave(k, cv) {
    const { c, w, ht } = fit(cv), d = deck(k); c.clearRect(0, 0, w, ht); const mx = w / 2, bw = w / BEATS;
    if (d.state === 'READY' && d.secs) { const R = d.fineRate, f = d.fine, n = f.length, at = d.beat; c.lineWidth = 1;
      for (let b = Math.ceil(at - BEATS / 2); b <= at + BEATS / 2; ++b) { const x = mx + (b - at) * bw, bar = ((b % 4) + 4) % 4 === 0; c.fillStyle = bar ? 'rgba(28,30,33,.34)' : 'rgba(28,30,33,.11)'; c.fillRect(Math.round(x), 0, bar ? 2 : 1, ht); }
      c.fillStyle = HUE[k]; const px = 3; for (let x = 0; x < w; x += px) { const q = Math.floor((at + (x - mx) / bw) * R), v = n ? f[((q % n) + n) % n] : 0, y = Math.max(1, Math.min(1, v * 1.15) * (ht / 2 - 5)); c.globalAlpha = x < mx ? 0.42 : 1; c.fillRect(x, ht / 2 - y, px - 1, y * 2); } c.globalAlpha = 1; }
    else if (d.state === 'LOADING') {
      c.fillStyle = '#60666b'; c.font = '600 14px "Avenir Next", system-ui, sans-serif'; c.textAlign = 'center';
      c.fillText(msg('decks-getting-it-ready', { value: Math.round(d.progress * 100) }), mx, ht / 2 + 5);
      c.fillStyle = HUE[k]; c.fillRect(0, ht - 5, w * d.progress, 5);
      return;
    } else {
      // (no song: the wave is a flat line)
      c.globalAlpha = 0.42; c.fillStyle = HUE[k]; c.fillRect(0, Math.round(ht / 2) - 1, w, 2); c.globalAlpha = 1;
    }
    c.fillStyle = '#1c1e21'; c.fillRect(Math.round(mx) - 1, 0, 3, ht);
  }
  const fit = cv => { const w = cv.clientWidth, ht = cv.clientHeight, z = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * z) || cv.height !== Math.round(ht * z)) { cv.width = Math.round(w * z); cv.height = Math.round(ht * z); } const c = cv.getContext('2d'); c.setTransform(z, 0, 0, z, 0, 0); return { c, w, ht }; };
  function whole(k) { const cv = views[k]; if (!cv || !cv.isConnected) return; const { c, w, ht } = fit(cv), d = deck(k), n = d.peaks.length, at = d.secs ? d.pos / d.secs : 0; c.clearRect(0, 0, w, ht); if (d.state !== 'READY') return; for (let x = 0; x < w; x += 2) { const v = n ? d.peaks[Math.floor(x / w * n)] : 0, y = Math.max(1, Math.min(1, v * 1.1) * (ht / 2 - 2)); c.fillStyle = x / w < at ? HUE[k] : '#b4bcbd'; c.fillRect(x, ht / 2 - y, 1.5, y * 2); } c.fillStyle = '#d23b1e'; c.fillRect(at * w - 1, 0, 2.5, ht); if (d.cue && d.secs) { c.fillStyle = '#1c1e21'; const x = d.cue / d.secs * w; c.beginPath(); c.moveTo(x - 5, 0); c.lineTo(x + 5, 0); c.lineTo(x, 7); c.fill(); } }
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  /** how the two stand, in words: what a DJ does next */
  function words() { const a = deck(0), b = deck(1); if (a.state !== 'READY' || b.state !== 'READY') return msg('decks-put-a-song-on-each'); if (!a.playing && !b.playing) return msg('decks-press-play-on-a-deck'); if (!a.playing || !b.playing) return Math.abs(a.tempo - b.tempo) > 0.05 ? msg('decks-match-the-tempo-of-the-other') : msg('decks-play-the-other-deck-on-the');
    const q = D.apart(); if (Math.abs(q.tempo) > 0.05) return msg('decks-tempo-difference', { n: Units.number(Math.abs(q.tempo), { places: 1 }) }); if (Math.abs(q.beat) < 0.06) return Math.abs(q.bar) < 0.3 ? msg('decks-in-time-bar-on-bar') : msg('decks-in-time-but-not-on-the'); return q.beat > 0 ? msg('decks-b-is-ahead-of-a-hold') : msg('decks-b-is-behind-a-push-it'); }
  let alive = true, said = '', song = false; const tick = () => { if (!alive) return; const on = g.playing(); if (on && !song) D.stopAll(); song = on; draw(); // (the song started from the bar: the decks give way to it)
    for (const k of [0, 1]) { wave(k, waves[k]); whole(k); const d = deck(k); clocks[k].textContent = d.state === 'READY' ? msg('decks-bpm-of', { tempo: Units.number(d.tempo, { places: 1 }), time: mmss(d.pos), length: mmss(d.secs) }) : d.state === 'LOADING' ? Units.percent(d.progress * 100) : ''; } const w = words(); if (w !== said) near.textContent = said = w; requestAnimationFrame(tick); };
  // a wave dragged is the record moved by hand: it stands still under the hand, and plays on when let go
  waves.forEach((cv, k) => { cv.onpointerdown = e => { const d = deck(k); if (e.button || d.state !== 'READY') return; const x0 = e.clientX, at0 = d.pos, on = d.playing, beat = 60 / d.bpm; cv.setPointerCapture(e.pointerId); if (on) act('dj.play', { deck: k }); cv.onpointermove = q => { const s = at0 - (q.clientX - x0) / (cv.clientWidth / BEATS) * beat; act('dj.seek', { deck: k, at: clamp((((s % d.secs) + d.secs) % d.secs) / d.secs, 0, 0.9999) }); }; cv.onpointerup = cv.onpointercancel = () => { cv.onpointermove = cv.onpointerup = cv.onpointercancel = null; if (on) act('dj.play', { deck: k }); }; }; });
  D.reopen();
  if (deck(0).state === 'EMPTY') load(0, 'dj.load', { genre: '' }); draw(); requestAnimationFrame(tick);
  return { paint: () => draw(), close: () => { alive = false; D.release(); }, keys: e => { if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.pl-pop')) return false; const c = e.key.toLowerCase(), k = c === 'a' ? 0 : c === 'b' ? 1 : e.key === ' ' && !(e.target.closest && e.target.closest('button')) ? (D.xf() > 50 ? 1 : 0) : -1; if (k < 0 || e.repeat) return false; play(k); return true; } };
};
})();
