// STELLATE 88: LO-RES THE DJ DECKS (os/app/dj.js; HI-RES's page os/hires/pages/v-dj.js), a card of MORE. One thing at
// a time: DECK A, DECK B, or the MIXER. Over each, both decks' beats close, one over the other (when the tempos and the
// beats match, the lines stand one over the other). A deck: what it holds, PLAY, CUE and SYNC, the nudges, the PITCH,
// the whole song small (a tap moves there) and LOAD. A deck with nothing on it shows LOAD and nothing else. The mixer:
// the crossfader, then each deck's fader and its HI, MID and LOW.
(function () {
'use strict';
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, LO = /** @type {S88LoRes} */ (V.lo);
if (!LO || !LO.add || !A.dj) return;
const DECK_COL = /** @type {Colour[]} */ (['mB', 'mO']);
const sign = (/** @type {number} */ v) => (v >= 0 ? '+' : '') + v.toFixed(1);
const eqText = (/** @type {number} */ v) => v <= 0 ? 'GONE' : v + A.dj.EQ_MIN === 0 ? 'FULL' : sign(v + A.dj.EQ_MIN);
/** @type {LoBtnCell} */
const B = (cmd, args, label, icon, o) => ({ btn: Object.assign({ cmd, args, label, icon: icon || null }, o || {}) });
/** a value of a deck as a bar (the decks' commands take a value; they keep none in the song)
 * @param {string} id @param {string} cmd @param {CommandArgs} args @param {string} label @param {Colour | undefined} col @param {any} o */
const bar = (id, cmd, args, label, col, o) => ({ wide: !!o.wide, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) =>
  LO.bar(id, x, y, w, h, Object.assign({ cmd, args, step: 1, tip: C.tipOf(cmd, args), disabled: !C.can(cmd, args) }, o), label, col) });
/** @type {any} */ (LO).djBars = {
  pitch: (/** @type {number} */ k, /** @type {string} */ id, /** @type {any} */ o = {}) => bar(id, 'dj.pitch', { deck: k }, 'PITCH ' + 'AB'[k], DECK_COL[k], Object.assign({ get: () => A.dj.deck(k).pitch, set: (/** @type {number} */ v) => C.exec('dj.pitch', { deck: k, value: v }), min: -8, max: 8, def: 0, step: 0.1, mid: true, fmt: (/** @type {number} */ v) => sign(v) + '%' }, o)),
  eq: (/** @type {number} */ k, /** @type {'hi' | 'mid' | 'low'} */ band, /** @type {string} */ id, /** @type {any} */ o = {}) => bar(id, 'dj.eq', { deck: k, band }, band.toUpperCase() + ' ' + 'AB'[k], DECK_COL[k], Object.assign({ get: () => A.dj.deck(k).eq[band] - A.dj.EQ_MIN, set: (/** @type {number} */ v) => C.exec('dj.eq', { deck: k, band, value: v + A.dj.EQ_MIN }), min: 0, max: A.dj.EQ_MAX - A.dj.EQ_MIN, def: -A.dj.EQ_MIN, fmt: eqText }, o)),
  fader: (/** @type {number} */ k, /** @type {string} */ id) => bar(id, 'dj.fader', { deck: k }, 'FADER ' + 'AB'[k], DECK_COL[k], { get: () => A.dj.deck(k).vol, set: (/** @type {number} */ v) => C.exec('dj.fader', { deck: k, value: v }), min: 0, max: 100, def: 80 }),
  xf: (/** @type {string} */ id, /** @type {any} */ o = {}) => bar(id, 'dj.xfade', {}, 'A', undefined, Object.assign({ wide: true, get: () => A.dj.xf(), set: (/** @type {number} */ v) => C.exec('dj.xfade', { value: v }), min: 0, max: 100, def: 0, fmt: () => 'B' }, o)),
  /** both decks' beats, close: a picture (HI-RES's own drawing, no targets of its own) */
  close: (/** @type {number} */ h = 44) => ({ h, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ hh) => LO.look(() => V.djClose(x, y, w, hh)) }),
};
const BARS = /** @type {any} */ (LO).djBars;
// LOAD: the song you are writing, or a genre's band
LO.SHEETS.djLoad = s => { const k = s.i === 1 ? 1 : 0; return { title: 'LOAD DECK ' + 'AB'[k], items: [{ label: 'THE SONG YOU ARE WRITING', cmd: 'dj.load', args: { deck: k, genre: '' } }].concat(A.dj.genres().map((/** @type {string} */ g) => ({ label: g, cmd: 'dj.load', args: { deck: k, genre: g } }))) }; };

/** @param {number} k @returns {any[]} */
function deckRows(k) {
  const d = A.dj.deck(k), ready = d.state === 'READY', load = B('lo.sheet', { kind: 'djLoad', i: k }, ready ? 'LOAD' : 'LOAD DECK ' + 'AB'[k], 'open', { leads: ['dj.load'], primary: !ready && d.state !== 'LOADING' });
  if (d.state === 'LOADING') return [{ text: 'LOADING ' + (d.name || '') + ' ' + Math.round(d.progress * 100) + '%', col: 'ink' }];
  if (!ready) return [load]; // (nothing on it: the one button that loads the first)
  return [
    BARS.close(),
    { text: d.name + ' · ' + d.tempo.toFixed(1) + ' BPM · BAR ' + Math.floor(d.beat / 4 + 1) + '.' + (Math.floor(d.beat) % 4 + 1), col: 'ink' },
    { row: [B('dj.play', { deck: k }, d.playing ? 'STOP' : 'PLAY', d.playing ? 'stop' : 'play', { primary: !d.playing, w: '2fr' }), B('dj.cue', { deck: k }, 'CUE', null), B('dj.sync', { deck: k }, 'SYNC', null)] },
    { row: [B('dj.nudge', { deck: k, dir: -1 }, 'BACK', 'left'), B('dj.nudge', { deck: k, dir: 1 }, 'AHEAD', 'right')] },
    BARS.pitch(k, 'lo.dj.pitch' + k, { wide: true }),
    // the whole song, small: where it is (white), the cue (amber); a tap moves there
    { h: 34, draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
      G.fill(x, y, w, h, 'black'); const n = d.peaks.length, mid = y + h / 2;
      for (let i = 0; i < w; ++i) { const v = (d.peaks[Math.floor(i / w * n)] || 0) * (h / 2 - 2); G.fill(x + i, mid - v, 1, Math.max(1, v * 2), i / w < d.pos / d.secs ? 'g6' : DECK_COL[k]); }
      G.fill(x + w * d.cue / d.secs, y, 2, h, 'amber'); G.fill(x + w * d.pos / d.secs, y, 2, h, 'white');
      K.region(x, y, w, h, { id: 'lo.dj.over' + k, cursor: 'finger', cmd: 'dj.seek', args: { deck: k }, tip: 'Move deck ' + 'AB'[k] + ' to here', click: (/** @type {number} */ mx) => C.exec('dj.seek', { deck: k, at: K.clamp((mx - x) / w, 0, 1) }) }); } },
    load,
  ];
}
function mixerRows() {
  const rows = /** @type {any[]} */ ([BARS.close(), BARS.xf('lo.dj.xf')]);
  for (let k = 0; k < 2; ++k) rows.push({ head: 'DECK ' + 'AB'[k] }, BARS.fader(k, 'lo.dj.vol' + k), BARS.eq(k, 'hi', 'lo.dj.hi' + k), BARS.eq(k, 'mid', 'lo.dj.mid' + k), BARS.eq(k, 'low', 'lo.dj.low' + k));
  return rows;
}
const wide = (/** @type {any} */ rw) => rw.row ? Object.assign(rw, { row: rw.row.map((/** @type {any} */ c) => c && c.btn && c.btn.w ? Object.assign({ w: c.btn.w }, c) : c) }) : rw;
LO.add({ key: 'dj', name: 'DJ DECKS', icon: 'clipSpin', tab: 'more', hi: 'dj', tip: 'Two decks and a mixer: beatmatch, crossfade, swap the bass',
  views: [{ key: 'a', name: 'DECK A', covers: ['dj.load', 'dj.play', 'dj.cue', 'dj.seek', 'dj.pitch', 'dj.nudge', 'dj.sync', 'lo.sheet'] }, { key: 'b', name: 'DECK B' }, { key: 'mixer', name: 'MIXER', covers: ['dj.eq', 'dj.fader', 'dj.xfade'] }],
  draw(r, p) { const b = LO.header(r, p), v = LO.viewOf('dj'); LO.form('lo.dj.' + v, b, (v === 'mixer' ? mixerRows() : deckRows(v === 'b' ? 1 : 0)).map(wide)); } });
// what a finger does first (the touch walk follows it): a record on the deck; SYNC wants one on each
LO.PATHS = LO.PATHS || {};
const LOADED = /** @type {LoStep[]} */ ([['dj.load', { deck: 0 }]]);
['dj.play', 'dj.cue', 'dj.seek', 'dj.pitch', 'dj.nudge', 'dj.eq'].forEach(id => { LO.PATHS[id] = LO.PATHS[id] || LOADED; });
LO.PATHS['dj.sync'] = LOADED.concat([['lo.view', { page: 'dj', v: 'b' }], ['dj.load', { deck: 1 }], ['lo.view', { page: 'dj', v: 'a' }]]);
})();
