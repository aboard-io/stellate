(() => {
'use strict';
// THE DJ DECKS drawn (the decks themselves: os/app/dj.js). Along the top both decks' sound, close, on one time scale
// around now: when their tempos and beats match, their beat lines stand one over the other. Below, deck A, the mixer
// and deck B. A deck: what it holds and its tempo, the whole song small (a click moves there), PLAY, CUE, SYNC, the
// nudges and the PITCH; LOAD, a genre or the song you are writing. The mixer: THE BLEND, a cube (crossfade, bass and
// highs from A to B), and under MORE each deck's HI, MID, LOW and fader, and the crossfader. Reached from STUDIOS (its tile, DJ DECKS); the DJ training draws its own parts of this (v-room-surfaces.js).
const G = window.S88G, K = window.S88K, V = window.S88V, A = window.S88App, C = window.S88C, U = window.S88State.U;
V.add({ key: 'dj', name: 'DJ', icon: 'clipSpin', parent: 'studios', tip: 'Two decks and a mixer: beatmatch, crossfade, swap the bass', draw });

const DECK_COL = /** @type {Colour[]} */ (['mB', 'mO']);
const sign = (/** @type {number} */ v) => (v >= 0 ? '+' : '') + v.toFixed(1);
/** an EQ bar's value in words (a bar fills from its least value, so the bars count the dB up from gone) */
const eqText = (/** @type {number} */ v) => v <= 0 ? 'GONE' : v + A.dj.EQ_MIN === 0 ? 'FULL' : sign(v + A.dj.EQ_MIN);

/** both decks close, one over the other, around now, on the time scale of deck A's tempo (8 of its beats across)
 * @param {number} x @param {number} y @param {number} w @param {number} h */
function close(x, y, w, h) {
  G.fill(x, y, w, h, 'black');
  const a = A.dj.deck(0), secs = 8 * 60 / Math.max(60, a.state === 'READY' ? a.tempo : 120), pps = w / secs, cx = x + w / 2, rh = Math.floor((h - 6) / 2);
  for (let k = 0; k < 2; ++k) {
    const d = A.dj.deck(k), ry = y + 2 + k * (rh + 2), mid = ry + rh / 2;
    K.label('dj.close.n' + k, x + 6, ry + 10, 20, 'AB'[k], DECK_COL[k], 'title');
    if (d.state !== 'READY') { if (d.state === 'LOADING') K.elide('dj.close.s' + k, x, mid, w, 'LOADING ' + Math.round(d.progress * 100) + '%', 'g6', 'ui', 'center'); continue; }
    const perSec = d.tempo / 60; // (its beats a second, as it plays)
    for (let px = 0; px < w; px += 2) {
      const b = d.beat + (px - w / 2) / pps * perSec, i = Math.floor(b * d.fineRate);
      if (i < 0 || i >= d.fine.length) continue;
      const v = d.fine[i] * (rh / 2 - 2); if (v > 0.5) G.fill(x + px, mid - v, 2, v * 2, DECK_COL[k]);
    }
    // the beats: a line each, the bar's first bright
    const first = Math.ceil(d.beat - (w / 2) / pps * perSec);
    for (let b = first; ; ++b) { const bx = cx + (b - d.beat) / perSec * pps; if (bx > x + w) break; if (bx < x || b < 0) continue; G.fill(bx, ry, b % 4 === 0 ? 2 : 1, rh, b % 4 === 0 ? 'white' : 'g8'); }
  }
  G.fill(cx - 1, y, 2, h, 'rec');
}

/** a deck @param {number} k @param {number} x @param {number} y @param {number} w @param {number} h */
function deck(k, x, y, w, h) {
  const d = A.dj.deck(k), col = DECK_COL[k], ready = d.state === 'READY';
  G.fill(x, y, w, h, 'g1'); G.fill(x, y, w, 4, col);
  K.label('dj.deck.n' + k, x + 10, y + 24, 24, 'AB'[k], col, 'big');
  K.label('dj.name' + k, x + 36, y + 22, w - 46, d.name || 'NOTHING LOADED', 'white', 'title');
  if (ready) { K.elide('dj.bpm' + k, x + 10, y + 54, 80, d.tempo.toFixed(1), 'white', 'big'); K.label('dj.bpm.l' + k, x + 92, y + 58, 28, 'BPM', 'g10', 'small'); }
  if (ready) K.label('dj.where' + k, x + 124, y + 54, w - 134 - 84, 'BAR ' + Math.floor(d.beat / 4 + 1) + '.' + (Math.floor(d.beat) % 4 + 1), 'g10', 'ui');
  K.menuButton('dj.load' + k, x + w - 84, y + 45, 74, K.H, { cmd: 'dj.load', args: { deck: k, genre: 'HOUSE' }, label: 'LOAD', font: 'small', menuW: 220,
    items: () => [{ cmd: 'dj.load', args: { deck: k, genre: '' }, label: 'THE SONG YOU ARE WRITING' }, ...A.dj.genres().map(g => ({ cmd: 'dj.load', args: { deck: k, genre: g }, label: g }))] });
  // the whole song, small: where it is, the cue; a click moves there
  const oy = y + 76, oh = Math.max(36, Math.min(120, h - 76 - 120)), ow = w - 20;
  G.fill(x + 10, oy, ow, oh, 'black');
  if (d.state === 'LOADING') { G.fill(x + 10, oy + oh - 6, ow * d.progress, 6, col); K.elide('dj.loading' + k, x + 10, oy + oh / 2, ow, 'LOADING ' + Math.round(d.progress * 100) + '%', 'g10', 'ui', 'center'); }
  if (ready) {
    const n = d.peaks.length, mid = oy + oh / 2;
    for (let i = 0; i < ow; ++i) { const v = (d.peaks[Math.floor(i / ow * n)] || 0) * (oh / 2 - 2); G.fill(x + 10 + i, mid - v, 1, Math.max(1, v * 2), i / ow < d.pos / d.secs ? 'g6' : col); }
    G.fill(x + 10 + ow * d.cue / d.secs, oy, 2, oh, 'amber'); G.fill(x + 10 + ow * d.pos / d.secs, oy, 2, oh, 'white');
    K.region(x + 10, oy, ow, oh, { id: 'dj.overview' + k, cursor: 'hand', cmd: 'dj.seek', args: { deck: k }, tip: 'Move deck ' + 'AB'[k] + ' to here',
      click: () => C.exec('dj.seek', { deck: k, at: (K.mouse.x - x - 10) / ow }) });
  }
  // PLAY big, CUE and SYNC; under them the nudges; then the PITCH
  const by = oy + oh + 10, half = Math.floor((ow - 8) / 2), q = Math.floor((half - 8) / 2);
  K.button('dj.play' + k, x + 10, by, half, 44, { font: 'title', ...onPress('dj.play' + k, 'dj.play', { deck: k }), cmd: 'dj.play', args: { deck: k }, label: d.playing ? 'STOP' : 'PLAY', icon: d.playing ? 'stop' : 'play', primary: !d.playing });
  K.button('dj.cue' + k, x + 10 + half + 8, by, q, 44, { cmd: 'dj.cue', args: { deck: k }, label: 'CUE', icon: null, font: 'small' });
  K.button('dj.sync' + k, x + 10 + half + 8 + q + 8, by, q, 44, { cmd: 'dj.sync', args: { deck: k }, label: 'SYNC', icon: null, font: 'small' });
  K.button('dj.back' + k, x + 10, by + 50, half, K.H, { cmd: 'dj.nudge', args: { deck: k, dir: -1 }, label: 'BACK', icon: 'left', font: 'small' });
  K.button('dj.ahead' + k, x + 10 + half + 8, by + 50, half, K.H, { cmd: 'dj.nudge', args: { deck: k, dir: 1 }, label: 'AHEAD', icon: 'right', font: 'small' });
  K.slider('dj.pitch' + k, x + 10, by + 74, ow, K.H, { inside: true, label: 'PITCH', cmd: 'dj.pitch', args: { deck: k }, get: () => A.dj.deck(k).pitch, set: v => C.exec('dj.pitch', { deck: k, value: v }),
    min: -8, max: 8, def: 0, step: 0.1, mid: true, fmt: v => sign(v) + '%', col, tip: 'The record\'s speed: its tempo and its key' });
}

// ======================================================================= THE BLEND (docs/HIG.md 13): the mixer as one place
// A mix of two records is a place in three axes, each a move a DJ makes from A to B: X the CROSSFADE, Y the BASS (A's
// low alone, both, B's alone), Z the HIGHS the same way. Its corners are mixes with names (A with B's bass ...); a
// drag of the point is the move. The bars it stands for (each deck's HI, MID, LOW and fader, the crossfader) are
// under MORE. Its move is a path: REC and a drag, or WANDER (a blend over to the other side); PLAY MOVE walks it
// again. DJ state is the decks', not the song's: no undo step.
/** a band handed from A to B as one value, 0 (A's alone) .. 50 (both) .. 100 (B's alone) @param {'hi' | 'low'} band */
const handOver = band => {
  const get = () => { const a = A.dj.deck(0).eq[band], b = A.dj.deck(1).eq[band], m = A.dj.EQ_MIN;
    return b < 0 && b <= a ? 50 * (1 - b / m) : a < 0 ? 50 + 50 * (a / m) : 50; };
  const set = (/** @type {number} */ v) => { const f = Math.max(0, Math.min(100, v)) / 100, m = A.dj.EQ_MIN;
    C.exec('dj.eq', { deck: 0, band, value: f <= 0.5 ? 0 : Math.round(m * (f - 0.5) * 2) }); C.exec('dj.eq', { deck: 1, band, value: f >= 0.5 ? 0 : Math.round(m * (0.5 - f) * 2) }); };
  return { cmd: 'dj.eq', args: { deck: 0, band }, get, set, put: set, min: 0, max: 100, step: 1, label: band === 'low' ? 'BASS' : 'HIGHS' };
};
/** whose it is, in words, along one axis @param {number} v 0..127 @param {string} what */
const whose = (v, what) => (v < 32 ? 'A' : v > 95 ? 'B' : 'A+B') + (what ? ' ' + what : '');
/** @returns {CubeDesc} */
const blend = () => ({ dims: [3, 3, 3], axes: ['CROSSFADE', 'BASS', 'HIGHS'],
  point: [{ cmd: 'dj.xfade', args: {}, get: () => A.dj.xf(), set: (/** @type {number} */ v) => C.exec('dj.xfade', { value: v }), min: 0, max: 100, step: 1, label: 'CROSSFADE' }, handOver('low'), handOver('hi')],
  read: (x, y, z) => ({ label: whose(x, '') + ' · BASS ' + whose(y, '') + ' · HIGHS ' + whose(z, '') }),
  // its move: a path (REC and a drag of the point, or WANDER), walked through once when made and by PLAY MOVE
  paths: A.dj.blend().path ? [{ places: /** @type {CubePath} */ (A.dj.blend().path).places, loop: -1, rel: -1, name: 'THE MOVE', live: A.dj.blend().at }] : [],
  wander: { cmd: 'dj.blendWander' }, record: { cmd: 'dj.blendPath' } });

/** the mixer: THE BLEND, a cube; under MORE each deck's EQ and fader, and the crossfader @param {number} x @param {number} y @param {number} w @param {number} h */
function mixer(x, y, w, h) {
  const more = K.isMore('dj.mixer'), bars = more ? 5 * K.ROW + 6 : 0;
  const r = K.panel(x, y, w, h, 'MIXER', { icon: 'clipSpin', own: 'select', right: 64 });
  K.more('dj.mixer', x + w - 60, y + 2, 54, { tip: 'Each deck\'s HI, MID, LOW and fader, and the crossfader, as bars' });
  A.dj.blendTick(K.now()); // (the move, where it is walking: the mixer set there)
  if (A.dj.blend().path) K.button('dj.blend.go', x + w - 136, y + 2, 72, 14, { cmd: 'dj.blendGo', icon: null, font: 'small', flat: true, face: 'faceLo', inkOff: 'white' });
  K.cube('dj.blend', r.x, r.y, r.w, r.h - bars, blend());
  if (more) mixerBars(r, r.y + r.h - bars + 6);
  K.panels.push({ stop: true, at: K.hits.length }); // (deck B, drawn after, is no panel's)
}
/** under MORE: each deck's HI, MID, LOW and fader, two columns, and the crossfader @param {Rect} r @param {number} by */
function mixerBars(r, by) {
  const rh = K.H, cs = K.cols(r.x, r.w, ['1fr', '1fr'], 6);
  for (let k = 0; k < 2; ++k) {
    /** @type {['hi' | 'mid' | 'low', string][]} */ const bands = [['hi', 'HI'], ['mid', 'MID'], ['low', 'LOW']];
    bands.forEach(([b, lab], i) => K.slider('dj.eq' + k + b, cs[k][0], by + i * K.ROW, cs[k][1], rh, { inside: true, label: lab + ' ' + 'AB'[k], cmd: 'dj.eq', args: { deck: k, band: b },
      get: () => A.dj.deck(k).eq[b] - A.dj.EQ_MIN, set: v => C.exec('dj.eq', { deck: k, band: b, value: v + A.dj.EQ_MIN }), min: 0, max: A.dj.EQ_MAX - A.dj.EQ_MIN, def: -A.dj.EQ_MIN, step: 1, col: DECK_COL[k],
      fmt: eqText, tip: 'Deck ' + 'AB'[k] + "'s " + lab + ': all the way down, gone' }));
    K.slider('dj.fader' + k, cs[k][0], by + 3 * K.ROW, cs[k][1], rh, { inside: true, label: 'VOL ' + 'AB'[k], cmd: 'dj.fader', args: { deck: k }, col: DECK_COL[k], get: () => A.dj.deck(k).vol, set: v => C.exec('dj.fader', { deck: k, value: v }), min: 0, max: 100, def: 80, step: 1 });
  }
  K.slider('dj.xf', r.x, by + 4 * K.ROW, r.w, rh, { inside: true, label: 'A', cmd: 'dj.xfade', get: () => A.dj.xf(), set: v => C.exec('dj.xfade', { value: v }), min: 0, max: 100, def: 0, step: 1, fmt: () => 'B' });
}

/** @param {Rect} r */
function draw(r) {
  const c = V.header(r, 'DJ', 'clipSpin', { actions: [{ id: 'dj.leave', cmd: 'studio.leave', label: 'LEAVE' }] });
  G.fill(c.x, c.y - 6, c.w, c.h + 6, 'ink');
  const top = Math.min(130, Math.floor(c.h * 0.26)), mw = Math.min(260, Math.floor(c.w * 0.3)), dw = Math.floor((c.w - 16 - mw - 16) / 2), y = c.y + top + 8, h = c.h - top - 12;
  close(c.x + 8, c.y, c.w - 16, top);
  deck(0, c.x + 8, y, dw, h);
  mixer(c.x + 8 + dw + 8, y, mw, h);
  deck(1, c.x + 8 + dw + 8 + mw + 8, y, dw, h);
}
V.djClose = close; // (the training draws the beats the same way)
// ======================================================================= DJ TRAINING drawn (the room surface "dj")
// One thing at a time: the sentence, both decks' beats close and big, what to do next in a line, and under it only
// the controls this step is about. The records load first (a bar each).
/** a control of the training, as a cell: its width, and its drawing at (x, y) 24 high @type {Record<string, { w: number, name: string, draw: (x: number, y: number, w: number, live: boolean) => void, h?: number }>} */
const CELLS = {};
/** a button that acts as it is pressed, not as it is let go: a record is dropped on the beat (a key or a script that
 * only clicks it still works) @param {string} key the button's id @param {string} cmd @param {any} args */
const pressed = new Set(); // (the buttons whose press has acted and whose click is still to come: drawn anew each frame, so kept here)
const onPress = (key, cmd, args) => { return { down: () => { pressed.add(key); C.exec(cmd, args); }, click: () => { if (!pressed.delete(key)) C.exec(cmd, args); } }; };
const playCell = (/** @type {number} */ k) => ({ w: 320, h: 44, name: 'DECK ' + 'AB'[k], draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {boolean} */ live) => {
  const d = A.dj.deck(k), back = k === 1 && d.playing; // (the record coming in: stopped is back to its start, to drop it again)
  K.button('room.s.play' + k, x, y, w, 44, { font: 'title', ...onPress('room.s.play' + k, back ? 'dj.cue' : 'dj.play', { deck: k }), cmd: back ? 'dj.cue' : 'dj.play', args: { deck: k }, label: back ? 'BACK TO THE START' : d.playing ? 'STOP ' + 'AB'[k] : 'PLAY ' + 'AB'[k], icon: back ? 'left' : d.playing ? 'stop' : 'play', primary: !d.playing, disabled: !live });
} });
const nudgeCell = (/** @type {number} */ k) => ({ w: 330, name: 'NUDGE ' + 'AB'[k], draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {boolean} */ live) => {
  const bw = Math.floor((w - 10) / 2);
  K.button('room.s.back' + k, x, y + 3, bw, K.H, { cmd: 'dj.nudge', args: { deck: k, dir: -1 }, label: 'BACK', icon: 'left', disabled: !live });
  K.button('room.s.ahead' + k, x + bw + 10, y + 3, bw, K.H, { cmd: 'dj.nudge', args: { deck: k, dir: 1 }, label: 'AHEAD', icon: 'right', disabled: !live });
} });
const pitchCell = (/** @type {number} */ k) => ({ w: 420, name: 'PITCH ' + 'AB'[k] + ': SLOWER  ←  →  FASTER', draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {boolean} */ live) => {
  K.slider('room.s.pitch' + k, x, y + 3, w, K.H, { inside: true, label: A.dj.deck(k).tempo.toFixed(1) + ' BPM', cmd: 'dj.pitch', args: { deck: k }, get: () => A.dj.deck(k).pitch, set: v => C.exec('dj.pitch', { deck: k, value: v }),
    min: -8, max: 8, def: 0, step: 0.1, mid: true, fmt: v => sign(v) + '%', col: DECK_COL[k], disabled: !live });
} });
const lowCell = (/** @type {number} */ k) => ({ w: 300, name: 'DECK ' + 'AB'[k] + ': THE LOW (THE BASS)', draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {boolean} */ live) => {
  K.slider('room.s.low' + k, x, y + 3, w, K.H, { inside: true, label: 'LOW ' + 'AB'[k], cmd: 'dj.eq', args: { deck: k, band: 'low' }, get: () => A.dj.deck(k).eq.low - A.dj.EQ_MIN, set: v => C.exec('dj.eq', { deck: k, band: 'low', value: v + A.dj.EQ_MIN }),
    min: 0, max: A.dj.EQ_MAX - A.dj.EQ_MIN, def: -A.dj.EQ_MIN, step: 1, fmt: eqText, col: DECK_COL[k], disabled: !live });
} });
Object.assign(CELLS, { play0: playCell(0), play1: playCell(1), nudge1: nudgeCell(1), nudge0: nudgeCell(0), pitch1: pitchCell(1), pitch0: pitchCell(0), low0: lowCell(0), low1: lowCell(1),
  xf: { w: 460, name: 'THE CROSSFADER:  A  ←  →  B', draw: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {boolean} */ live) => {
    K.slider('room.s.xf', x, y + 3, w, K.H, { inside: true, label: 'A', cmd: 'dj.xfade', get: () => A.dj.xf(), set: v => C.exec('dj.xfade', { value: v }), min: 0, max: 100, def: 0, step: 1, fmt: () => 'B', disabled: !live });
  } } });

/** @param {any} spec @param {number} x @param {number} y @param {number} w @param {number} h */
function training(spec, x, y, w, h) {
  G.fill(x, y - 6, w, h + 6, 'ink');
  const r = A.roomDj(), phase = U.room.phase;
  const ty = V.roomTop(spec, x, y, w);
  if (!r.ready) { // the records, loading
    const cy = y + Math.floor(h / 2);
    K.elide('room.dj.wait', x, cy - 40, w, 'LOADING THE RECORDS', 'white', 'big', 'center');
    r.progress.forEach((p, k) => { const bx = x + Math.floor(w / 2) - 200, by = cy + k * 34; K.label('room.dj.n' + k, bx - 30, by + 9, 24, 'AB'[k], DECK_COL[k], 'title'); G.fill(bx, by, 400, 18, 'g2'); G.fill(bx, by, 400 * p, 18, DECK_COL[k]); });
    return;
  }
  const by = V.roomButtons(spec, x, y, w, h, []);
  // the controls of this step, in rows from the bottom up; the beats take the room left over them
  const all = r.controls.map(c => CELLS[c]).filter(Boolean), gap = 24;
  /** @type {{ w: number, h?: number, name: string, draw: (x: number, y: number, w: number, live: boolean) => void }[][]} */ let rows = [[]];
  for (const scale of [1, 0.8, 0.66, 0.56, 0.48]) { // (many controls, the last step: narrower, until two rows hold them)
    rows = [[]]; let used = 0;
    for (const c0 of all) { const c = Object.assign({}, c0, { w: Math.round(c0.w * scale), name: scale < 1 ? c0.name.split(':')[0] : c0.name }); if (used && used + gap + c.w > w - 40) { rows.push([]); used = 0; } rows[rows.length - 1].push(c); used += (used ? gap : 0) + c.w; }
    if (rows.length <= 2) break;
  }
  const rowHs = rows.map(row => 24 + Math.max(24, ...row.map(c => c.h || 24))), cy0 = by - 14 - rowHs.reduce((n, v) => n + v, 0), live = phase === 'do'; // (a row with PLAY in it is taller: PLAY is big)
  const ay = ty + 14, ah = Math.max(90, Math.min(220, cy0 - 44 - ay));
  V.djClose(x + 20, ay, w - 40, ah);
  // the tempos, big, either side; what to do next, between them
  const a = A.dj.deck(0), b = A.dj.deck(1), hy = ay + ah + 20;
  K.elide('room.dj.a', x + 20, hy, 150, 'A ' + a.tempo.toFixed(1), DECK_COL[0], 'big'); K.elide('room.dj.b', x + w - 170, hy, 150, 'B ' + b.tempo.toFixed(1), DECK_COL[1], 'big', 'right');
  if (phase !== 'show' && !U.room.finished) K.elide('room.dj.hint', x + 180, hy, w - 360, r.hint, r.ok ? 'plus' : 'amber', 'title', 'center');
  rows.forEach((row, i) => {
    const total = row.reduce((n, c) => n + c.w, 0) + gap * (row.length - 1);
    let cx = x + Math.floor((w - total) / 2); const cy = cy0 + rowHs.slice(0, i).reduce((n, v) => n + v, 0), rh = rowHs[i] - 24;
    for (const c of row) { K.elide('room.dj.c.' + c.name, cx, cy + 8, c.w, c.name, live ? 'g12' : 'g6', 'small'); c.draw(cx, cy + 18 + Math.floor((rh - (c.h || 24)) / 2), c.w, live); cx += c.w + gap; }
  });
}
V.roomViews.dj = training;
})();
