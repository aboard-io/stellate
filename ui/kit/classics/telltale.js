// TELLTALE's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): a book in red cloth, and in it a board of discs that a magnet turns over
// (ui/kit/display.js, docs/DISPLAYS.md). What is written stands on the blue tabs, one a step: pulled up and down is its pitch, and a press goes round how
// it is said. What is told is what the discs have: a stroke at the height of the note that is said, one disc thick, two for a hard one, whole as far as the
// next where it is held into it, in two or in three where it is said again. Where a telling has it wrong, the stroke has gone from its tab, and the discs are
// heard to turn. Over them a red line grows as far as the step that is being said, and along the foot one more disc turns for every telling, until KEEP holds it.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const S = root.S88Scene, DP = () => root.S88Display, CLOTH = '#7b2733', PAPER = '#efe6d2', INK = '#2a1216', GOLD = '#f2c744', TELLINGS = 64, ALL = Array.from({ length: 32 }, (_, i) => i);
const YELLOW = [246, 204, 62], CORAL = [255, 98, 66], CREAM = [236, 230, 212];
/** @param {number} v */
const lift = v => (v > 0 ? '+' : '') + Math.round(v);
const NOTE = Array.from({ length: 49 }, (_, i) => lift(i - 24) + ' semitones');
/** the board at SEEN, PER steps to a line of it and LINES lines; a step has CELL discs across and U is from disc to disc. A line is TALL discs: one for the step that is said, one dark, and the rest for the strokes. A note not moved is
 *  MID under the top of those, SEMI for each semitone, and its tab UNDER it. KEEP is where its key stands */
const desk = { SEEN: /** @type {[number, number, number, number]} */ ([8, 8, 800, 333.3]), PER: 16, LINES: 2, CELL: 6, TALL: 18, MID: 54, SEMI: 2.15, UNDER: 25, TAB: 38, KEEP: /** @type {[number, number]} */ ([408, 367]) };
const phone = { SEEN: /** @type {[number, number, number, number]} */ ([10, 8, 360, 570]), PER: 8, LINES: 4, CELL: 6, TALL: 18, MID: 48, SEMI: 1.9, UNDER: 24, TAB: 36, KEEP: /** @type {[number, number]} */ ([190, 611]) };
/** the strokes of a step, by how it is said: the discs across that turn @type {number[][]} */
const STROKE = [[], [0, 1, 2, 3], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 3, 4], [0, 2, 4]];
/** @param {ClassicLayoutG} G */
function scene(G) {
  const D = G.phone ? phone : desk, [SX, SY, SW, SH] = D.SEEN, at = /** @type {[number, number, number, number]} */ ([G.box[0] + SX, G.box[1] + SY, SW, SH]), COLS = D.PER * D.CELL, U = SW / COLS, ROWS = 1 + D.LINES * D.TALL + 3, TALLY = ROWS - 2, one = SW / D.PER;
  /** @param {number} i */ const X = i => SX + one * (i % D.PER + 0.5) - U / 2;
  /** the top of the line step I is on, in discs @param {number} i */ const top = i => 1 + D.TALL * Math.floor(i / D.PER);
  /** the height of a stroke, in the picture's measure @param {number} i @param {number} v */ const high = (i, v) => SY + (top(i) + 2) * U + D.MID - D.SEMI * Math.max(-24, Math.min(24, v));
  /** @param {ClassicSceneReader} V */ const used = V => 1 + Math.round(V.raw('steps'));
  /** @param {ClassicSceneReader} V @param {number} i */ const pitch = (V, i) => V.raw('pitch' + (i + 1));
  /** @param {ClassicSceneReader} V @param {number} i */ const how = (V, i) => Math.round(V.raw('how' + (i + 1)));
  let telling = 0; // (the one that is being told, for KEEP)
  /** @type {ClassicSceneLight} */
  const light = { html: `${DP().screen(at, ' data-tt="board"')}${DP().shine(at, 'is-flat')}${DP().house('window', at)}`, tick(box, track, V) {
    const T = root.S88True, board = DP().view(box.querySelector('[data-tt="board"]'), 'flips', { w: SW, h: SH, cols: COLS, rows: ROWS, inks: Array.from({ length: ROWS }, (_, r) => (r === TALLY ? CREAM : (r - 1) % D.TALL === 0 ? CORAL : YELLOW)) }), U_ = T.units(() => (T.sounds(track) ? { t: track } : null));
    /** @type {((seen: Array<number | null>, held: string | null) => void) & { pause?: () => void }} */
    const each = ([step, nth], held) => {
      const n = used(V), on = Boolean(T.sounds(track) && step != null), said = on ? U_.said('TELLTALE') || U_.said('telltale') : null, kept = Math.round(V.raw('keep')); if (on && nth != null) telling = Math.round(nth);
      const told = ALL.map(i => (i >= n ? [0, 0] : said && said.length > 2 * i + 1 ? [said[2 * i] ?? 0, Math.round(said[2 * i + 1] ?? 0)] : [pitch(V, i), how(V, i)])), now = on && step != null ? Math.round(step) : -1, tally = V.raw('retell') > 0 ? (kept || (on ? telling + 1 : 0)) : 0;
      board.tick([...told.flat(), now, tally, ...ALL.map(i => pitch(V, i))].map(v => (+v).toFixed(1)).join() + (held || ''), false, cells => {
        const set = (/** @type {number} */ c, /** @type {number} */ r, v = 1) => { if (c >= 0 && c < COLS && r >= 0 && r < ROWS) cells[c + r * COLS] = v; };
        told.forEach(([p = 0, h = 0], i) => { const r = Math.round((high(i, p) - SY) / U - 0.5), c0 = (i % D.PER) * D.CELL; for (const c of STROKE[h] || []) { set(c0 + c, r); if (h === 2) set(c0 + c, r - 1); } });
        for (let i = 0; i <= now; ++i) for (let c = 0; c < D.CELL; ++c) set((i % D.PER) * D.CELL + c, top(i)); // (a disc takes as long to turn as a quick step: so they stay turned until the story is told)
        for (let k = 0; k < Math.min(tally, TELLINGS); ++k) { const c = Math.floor((k + 0.5) * COLS / TELLINGS); if (COLS >= TELLINGS) set(c, TALLY); else if (k < COLS) set(k, TALLY); }
        // (each tab has a dark place of its own)
        for (const i of ALL) { const y = (high(i, pitch(V, i)) + D.UNDER - SY) / U - 0.5, x = (X(i) - SX) / U - 0.5, w = (D.TAB / 2 - 3) / U, h = 9 / U; for (let r = Math.ceil(y - h); r <= y + h; ++r) for (let c = Math.ceil(x - w); c <= x + w; ++c) set(c, r, 0); }
      }, !!held);
    };
    each.pause = () => board.pause(); return each;
  } };
  return S.make({ box: G.box, least: G.Z.finger / 2, edge: 15, eyes: ['step', 'telling'], light, art: () => '',
    grips: [...ALL.map(i => /** @type {ClassicSceneGrip} */ ({ id: 'say' + i, say: 'Step ' + (i + 1), y: 'pitch' + (i + 1), step: { ['pitch' + (i + 1)]: 1 }, words: { ['pitch' + (i + 1)]: NOTE }, hit: [20, 18], at: V => [X(i), high(i, pitch(V, i)) + D.UNDER],
      art: V => `<g opacity="${i < used(V) ? 1 : 0.34}">${DP().tab(how(V, i) ? lift(pitch(V, i)) : '–', D.TAB, 18)}</g>`, to: (_px, py) => ({ ['pitch' + (i + 1)]: ((SY + (top(i) + 2) * U + D.MID + D.UNDER - py) / D.SEMI + 24) / 48 }), press: V => ({ ['how' + (i + 1)]: ((how(V, i) + 1) % 6) / 5 }) })),
      { id: 'keep', say: 'Keep this telling', hit: [44, 20], pressed: (/** @type {ClassicSceneReader} */ V) => Math.round(V.raw('keep')) > 0, at: () => D.KEEP, art: V => { const k = Math.round(V.raw('keep')); return DP().cap(96, G.phone ? 44 : 34, k ? 'KEPT ' + k : 'KEEP', k > 0, GOLD, PAPER, INK); }, press: V => ({ keep: Math.round(V.raw('keep')) ? 0 : Math.min(TELLINGS, telling + 1) / TELLINGS }) }] });
}
const KEY = { as: 'key' };
root.S88ClassicLay.define('telltale', { name: 'TELLTALE', face: 'geo', ink: PAPER, knob: PAPER, point: INK, model: 'dome', wheel: PAPER, key: PAPER, keyInk: INK, lit: GOLD, litInk: INK, made: true, scene, eyes: ['step', 'telling'],
  list: 'telltale telltale-gossip telltale-psalm telltale-stammer telltale-porch telltale-needle telltale-tar telltale-lighthouse telltale-elbow telltale-rumour telltale-whistle telltale-hand'.split(' '),
  groups: {
    story: ['STORY', [['retell', 'RETELL', { r: 22, R: 24 }], ['seed', 'TELLER', { r: 18 }], ['steps', 'STEPS'], ['echo', 'ECHO']]],
    turn: ['PLAY', [['run', 'RUN', { as: 'key', lit: GOLD }], ['clock', 'BEAT', { names: ['1/4', '1/8', '1/12', '1/16', '1/24', '1/32'] }], ['swing', 'SWING'], ['gate', 'GATE']]],
    ladder: ['LADDER', [['cutoff', 'CUTOFF', { r: 20, R: 24 }], ['resonance', 'PEAK', { r: 18, R: 24 }], ['env', 'ENVELOPE'], ['keys', 'KEYS'], ['high', 'HIGH', KEY]]],
    osc: ['OSCILLATOR', [['wave', 'WAVE'], ['width', 'WIDTH'], ['sub', 'SUB'], ['noise', 'NOISE'], ['drive', 'DRIVE']]],
    env: ['ENVELOPE', [['attack', 'A'], ['decay', 'D'], ['sustain', 'S'], ['release', 'R'], ['env_pitch', 'PITCH'], ['accent', 'HARD'], ['open', 'OPEN', KEY]]],
    lfo: ['LFO', [['lfo_rate', 'RATE'], ['lfo_shape', 'SHAPE'], ['lfo_pitch', 'PITCH'], ['lfo_width', 'WIDTH'], ['lfo_filter', 'FILTER']]],
    out: ['OUT', [['tune', 'TUNE'], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 18 }]]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 52, 816, 390], areas: [[856, 52, 304, 390, ['story', 'turn', 'ladder', 'out']], [20, 456, 1140, 122, ['wheel osc env lfo']]], keys: { x: 51, y: 596, low: 24, high: 107, white: '#efe6d2', black: '#4a1720' } },
  phone: { h: 644, order: ['story', 'turn', 'ladder', 'osc', 'env', 'lfo', 'out wheel'] },
  body: (P, _face, G) => P.plate(0, 0, G.w, G.h, CLOTH, 'cloth', 6, 'cl-body') + (G.phone ? '' : P.plate(20, 588, 1140, 126, INK, 'satin', 8, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
