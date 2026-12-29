// BASEMENT's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): one oscillator and all it can be at once, on a white tube that is
// written in lines (ui/kit/display.js, docs/DISPLAYS.md). A line for each of the noise, the saw, the pulse and the sub, four turns of the oscillator long,
// as high as its level; the sub turns once in two of them, or once in all four. The line under them is what comes out: the four added up and put
// through four stages where the filter is now, as the unit says, with those of the moments before behind it. Each level is a handle on a scale beside its line, and the
// pulse's width one under it.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const S = root.S88Scene, { clamp } = S, DP = () => root.S88Display, WALL = '#4a4d4a', INK = '#1d1f1e', LIT = '#ffcf6b', BONE = '#e9e4d6', PALE = 'rgba(240, 236, 224, 0.94)', DOWN = ['-1 OCT', '-2 OCT', '-2 THIN'], NAMES = ['noise', 'saw', 'pulse', 'sub'];
/** SEEN the glass; WAVE where the lines begin and end, BY where the scales do; ROW the middle of each line, WIDE that of the width's scale, OUT and TALL the sum's; KEY the sub's octave. In the glass's units */
const desk = { SEEN: /** @type {[number, number, number, number]} */ ([13, 13, 474, 274]), WAVE: /** @type {[number, number]} */ ([88, 336]), BY: /** @type {[number, number]} */ ([364, 448]), ROW: /** @type {[number, number, number, number]} */ ([27, 71, 115, 177]), WIDE: 147, OUT: 238, TALL: 23, KEY: /** @type {[number, number]} */ ([46, 205]), NAME: 16, dot: 1.7 }, phone = { SEEN: /** @type {[number, number, number, number]} */ ([13, 13, 354, 262]), WAVE: /** @type {[number, number]} */ ([66, 240]), BY: /** @type {[number, number]} */ ([264, 330]), ROW: /** @type {[number, number, number, number]} */ ([25, 69, 113, 175]), WIDE: 145, OUT: 230, TALL: 20, KEY: /** @type {[number, number]} */ ([37, 204]), NAME: 12, dot: 1.5 };
const TURNS = 4, N = 240, OLD = 4, EVERY = 0.09;
/** @param {number} q */
const LAW = q => q * q * (0.5 + 0.5 * q), GAIN = [0.9, 0.62, 0.55, 0.62];
/** a line's own noise, the same each time it is asked for the same SEED @param {number} seed */
const hiss = seed => { let r = (seed + 1) * 7919 >>> 0; return () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 2147483648) - 1; };
/** the four, P turns after the start, W how much of its turn the pulse is up and SHAPE the sub's (src/stellate88/UnitBasement.cpp) */
/** @param {number} p */ const saw = p => 2 * (p % 1) - 1;
/** @param {number} p @param {number} w */ const pulse = (p, w) => (p % 1 < w ? 1 : -1);
/** @param {number} p @param {number} shape */ const sub = (p, shape) => { const q = p / (shape ? 4 : 2) % 1; return q < (shape === 2 ? 0.25 : 0.5) ? 1 : -1; };
/** what comes out: four stages in a row and what is fed back round them, FC the cutoff over the pitch; run until it has settled
 * @param {ClassicSceneReader} V @param {number} w @param {number} fc @param {number} seed */
function filtered(V, w, fc, seed) {
  const l = NAMES.map((k, i) => (GAIN[i] ?? 0) * LAW(V.raw(k))), shape = Math.round(V.raw('sub_shape')), M = 960, g = 1 - Math.exp(-2 * Math.PI * fc * TURNS / M), k = 4.6 * V.raw('resonance') ** 1.3 * clamp(1.5 - 1.3 * g), s = /** @type {[number, number, number, number]} */ ([0, 0, 0, 0]), out = new Float32Array(N + 1), r = hiss(seed), l0 = l[0] ?? 0, l1 = l[1] ?? 0, l2 = l[2] ?? 0, l3 = l[3] ?? 0; let n = 0;
  for (let i = -M; i <= M; ++i) { const p = ((i + M) % M) / M * TURNS; if (i % 4 === 0) n = r(); let x = Math.tanh(l0 * n + l1 * saw(p) + l2 * pulse(p, w) + l3 * sub(p, shape) - k * Math.tanh(s[3])); for (let j = 0; j < 4; ++j) x = s[j] = (s[j] ?? 0) + g * (x - (s[j] ?? 0)); if (i >= 0 && i % 4 === 0) out[i / 4] = Math.tanh(2.6 * x); }
  return out;
}
/** @param {ClassicLayoutG} G */
function scene(G) {
  const D = G.phone ? phone : desk, [SX, SY, SW, SH] = D.SEEN, [A, B] = D.WAVE, [C, E] = D.BY, at = /** @type {[number, number, number, number]} */ ([G.box[0] + SX, G.box[1] + SY, SW, SH]);
  /** @param {number} i */ const x = i => A + (B - A) * i / N;
  const FAR = Math.floor((SW - 26 - A) / (B - A) * N);
  /** @param {number} v */ const level = v => C + (E - C) * v;
  /** @param {number} v */ const wide = v => A + 14 + (B - A - 28) * v;
  /** @type {ClassicSceneLight} */
  const light = { html: `${DP().screen(at, ' data-bs-tube')}${DP().shine(at)}${DP().house('tube', at)}`, tick(box, track, V) {
    const T = root.S88True, voices = T.voices(() => (T.sounds(track) ? { t: track } : null)), lit = DP().view(box.querySelector('[data-bs-tube]'), 'raster', { w: SW, h: SH, dot: D.dot, fades: 0.05, tint: [0.80, 0.90, 0.84], hot: [0.5, 0.5, 0.5] });
    /** @type {Array<{ s: Float32Array; loud: number }>} */
    const old = []; let due = 0, still = 0, seed = 0;
    /** @type {((seen: Array<number | null>, held: string | null) => void) & { was?: string; pause?: () => void }} */
    const each = ([env, lfo, where], held) => {
      /** @type {TrueVoiceSlot | null} */ let best = null;
      if (T.sounds(track)) for (let i = 0; i < 6; ++i) { const s = voices.slot(i); if (s && s.level > 0.004 && (!best || s.level > best.level)) best = s; }
      const live = Boolean(best && where != null), by = Math.round(V.raw('width_by')), w = 0.5 - 0.45 * V.raw('width') * (!live || !by ? 1 : by === 1 ? 0.5 + 0.5 * clamp(lfo || 0, -1, 1) : clamp(env || 0)), hz = 440 * 2 ** (((live && best ? best.note : 45) + V.raw('tune') - 69) / 12 + Math.round(V.raw('range')) - 1), fc = (live && where != null ? 16 * 2 ** (where * 11 - 0.5) : V.raw('cutoff')) / hz, loud = live && best ? clamp(Math.sqrt(best.level)) : 0;
      const key = [...NAMES, 'width', 'sub_shape', 'cutoff', 'resonance', 'range'].map(k => V.raw(k).toFixed(3)).join() + (held || '');
      if (!live && key !== each.was) old.length = 0; each.was = key;
      lit.tick(key, live || still > 0, (pen, secs) => {
        if (live) ++seed; const now = { s: filtered(V, w, fc, live ? seed : 1), loud }; due += secs; if (due >= EVERY) { due = 0; old.unshift(now); old.length = Math.min(old.length, OLD); still = live ? OLD + 1 : Math.max(0, still - 1); } if (!live && !still) old.length = 0;
        const put = (/** @type {number} */ y, /** @type {(i: number) => number} */ of, /** @type {number} */ bright, wide = 0.55, end = N) => { const line = new Float32Array(2 * end + 2); for (let i = 0; i <= end; ++i) { line[2 * i] = x(i); line[2 * i + 1] = y - of(i); } pen.line(line, bright, { wide: D.dot * wide }); };
        const r = hiss(live ? seed : 1), shape = Math.round(V.raw('sub_shape')), of = /** @type {Array<(i: number) => number>} */ ([() => r(), i => saw(i / N * TURNS), i => pulse(i / N * TURNS, w), i => sub(i / N * TURNS, shape)]);
        NAMES.forEach((k, j) => { const v = V.raw(k), mine = !held || held === k || k === 'pulse' && held === 'width' || k === 'sub' && held === 'down', fn = of[j]; if (!fn) return; put(D.ROW[j] ?? 0, i => 14 * v * fn(i), (v < 0.01 ? 0.22 : (live ? 0.62 + 0.5 * loud : 0.62)) * (mine ? 1 : 0.55)); });
        // (what comes out goes on across the glass; behind it, and a little higher, what came out just before)
        for (let i = old.length - 1; i >= 0; --i) { const q = old[i]; if (!q) continue; const up = 4.6 * (i + 0.6); put(D.OUT - up, n => D.TALL * (0.25 + 0.75 * (q.loud || 0)) * (q.s[n % N] ?? 0), 0.34 * (1 - i / (OLD + 1)), 0.44, FAR); }
        const high = live ? D.TALL * (0.25 + 0.75 * loud) : D.TALL * 0.8; put(D.OUT, n => high * (now.s[n % N] ?? 0), live ? 1.2 + 0.8 * loud : 0.9, 0.6, FAR);
        pen.keep('names', 0, () => { NAMES.forEach((k, j) => pen.word(k, D.NAME, (D.ROW[j] ?? 0) + 3.5 * D.dot, 0.85)); pen.word('OUT', D.NAME, D.OUT + 3.5 * D.dot, 1.1); });
        // the scales, dark where a handle stands
        pen.keep('scales', key, () => { const dots = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ y, /** @type {number} */ h) => { for (let i = 0; i <= 20; ++i) { const q = a + (b - a) * i / 20; if (Math.abs(q - h) > 14) pen.point(q, y, i % 10 ? 0.45 : 0.9, D.dot * 0.45); } }; NAMES.forEach((k, j) => dots(C, E, D.ROW[j] ?? 0, level(V.raw(k)))); dots(wide(0), wide(1), D.WIDE, wide(V.raw('width'))); });
      }, !!held);
    };
    each.was = ''; each.pause = () => { voices.stop(); lit.pause(); }; return each;
  } };
  return S.make({ box: G.box, least: G.Z.finger / 2, edge: 30, eyes: ['env', 'lfo', 'at'], light, art: () => '',
    grips: [...(/** @type {Array<[string, string]>} */ ([['noise', 'Noise'], ['saw', 'Saw'], ['pulse', 'Pulse'], ['sub', 'Sub']])).map(([k, say], j) => /** @type {ClassicSceneGrip} */ ({ id: k, say, x: k, hit: [22, 22], at: V => [SX + level(V.raw(k)), SY + (D.ROW[j] ?? 0)], art: () => DP().ring('h'), to: px => ({ [k]: (px - SX - C) / (E - C) }) })),
      // (with no pulse nobody would hear it: the first pull brings it in)
      { id: 'width', say: 'Pulse width', x: 'width', hit: [22, 18], always: V => (V.raw('pulse') > 0.02 ? {} : { pulse: 0.7 }), at: V => [SX + wide(V.raw('width')), SY + D.WIDE], art: () => DP().ring('h'), to: px => ({ width: (px - SX - wide(0)) / (wide(1) - wide(0)) }) },
      { id: 'down', say: 'How far down the sub is', y: 'sub_shape', step: { sub_shape: 1 }, words: { sub_shape: ['an octave', 'two octaves', 'two octaves, narrow'] }, hit: [26, 22], at: () => [SX + D.KEY[0], SY + D.KEY[1]], art: V => DP().tab(DOWN[Math.round(V.raw('sub_shape'))] ?? '', 52, 20), press: V => ({ sub_shape: ((Math.round(V.raw('sub_shape')) + 1) % 3) / 2 }) }] });
}
const CAPS = { note: '#d9d2c3', accent: '#e8553a', on: '#ffcf6b', off: '#5a544a', rest: '#6a645a' }, line = { low: 24, octaves: 4, caps: CAPS };
root.S88ClassicLay.define('basement', { name: 'BASEMENT', face: 'geo', ink: PALE, laneInk: PALE, knob: BONE, point: INK, model: 'dome', wheel: BONE, key: BONE, keyInk: INK, lit: LIT, litInk: INK, made: true, scene, eyes: ['env', 'lfo', 'at'],
  list: 'basement basement-stairs basement-damp basement-boiler basement-attic basement-lift basement-fuse basement-pipes basement-lodger basement-rain basement-stilts basement-party'.split(' '),
  groups: {
    filter: ['FILTER', [['cutoff', 'CUTOFF', { r: 18, R: 24 }], ['resonance', 'PEAK', { r: 18 }], ['env', 'ENVELOPE', { r: 18 }], ['lfo', 'LFO'], ['keys', 'KEYS']]],
    out: ['OUT', [['volume', 'VOLUME', { r: 18 }]]],
    env: ['ENVELOPE', [['attack', 'ATTACK'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'], ['release', 'RELEASE'], ['start', 'STARTS', { names: ['KEY', 'FIRST', 'LFO'] }], ['amp_gate', 'GATE', { as: 'key' }]]],
    osc: ['OSCILLATOR', [['range', 'FEET', { names: ['16', '8', '4', '2'] }], ['width_by', 'WIDTH BY', { names: ['HAND', 'LFO', 'ENV'] }], ['tune', 'TUNE'], ['glide', 'GLIDE'], ['external', 'EXT']]],
    slow: ['LFO', [['rate', 'RATE'], ['lfo_wave', 'WAVE', { names: ['TRI', 'SQUARE', 'DICE', 'NOISE'] }], ['pitch_lfo', 'PITCH']]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 636, draw: [20, 50, 500, 300], areas: [[540, 50, 620, 300, ['filter out', 'env', 'osc slow']], [24, 374, 56, 130, ['wheel']]], bands: [[20, 360, 1140, 270, PALE]], line: { ...line, form: 'desk', x: 170, y: 366, col: 61, h: 94 } },
  phone: { h: 288, room: 566, line: G => ({ ...line, form: 'phone', x: 10, y: (G.room ?? 0) + 10, col: 45, h: 112 }), order: ['filter', 'env', 'osc', 'slow', 'out wheel'] },
  body: (P, _face, G) => P.plate(0, 0, G.w, G.h, WALL, 'moulded', 2, 'cl-body') + (G.phone ? P.plate(4, G.room ?? 0, 372, 566, INK, 'satin', 5, 'cl-inset') : P.plate(20, 360, 1140, 270, INK, 'satin', 5, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
