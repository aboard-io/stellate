// TRIPHAMMER's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): eight steps, each a blow with a pitch and a force. In a window of
// light-emitting dies (ui/kit/display.js, docs/DISPLAYS.md) each has a mark as high as its pitch and as bright as its force, and the one that is struck
// throws a front outward that dies away as the sound does; over the mark, green, is how far the pitch's own envelope still has it bent. A small lamp
// burns over the step that is heard, and under the lamps a fader is the force of each: all the way down, it is left out.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const S = root.S88Scene, { clamp } = S, DP = () => root.S88Display, IRON = '#4f5963', FIRE = '#ff9a4d', PALE = '#efe9dc', DARK = '#1b1d21', EIGHT = [0, 1, 2, 3, 4, 5, 6, 7];
/** @param {ClassicSceneReader} V */
const used = V => 1 + Math.round(V.raw('cams'));
/** @param {number} v */
const lift = v => (v > 0 ? '+' : '') + Math.round(v);
const NOTE = Array.from({ length: 49 }, (_, i) => lift(i - 24) + ' semitones');
/** SEEN the glass, in whole columns of COLS dies by ROWS; a mark is at MID with its pitch not moved, SEMI for each semitone, and its handle UNDER it. LAMPS the line of the lamps, STEP the middle of the faders and TALL how far they go, PRINT the numbers */
const desk = { SEEN: /** @type {[number, number, number, number]} */ ([13, 13, 720, 232]), COLS: 96, ROWS: 28, MID: 106, SEMI: 3.1, UNDER: 27, TAB: 44, LAMPS: 272, STEP: 328, TALL: 32, PRINT: 387 };
const phone = { SEEN: /** @type {[number, number, number, number]} */ ([10, 11, 360, 214]), COLS: 48, ROWS: 28, MID: 94, SEMI: 2.6, UNDER: 26, TAB: 38, LAMPS: 248, STEP: 306, TALL: 34, PRINT: 367 };
/** @param {ClassicLayoutG} G */
function scene(G) {
  const D = G.phone ? phone : desk, [SX, SY, SW, SH] = D.SEEN, at = /** @type {[number, number, number, number]} */ ([G.box[0] + SX, G.box[1] + SY, SW, SH]), one = SW / 8;
  /** @param {number} i */
  const X = i => SX + one * (i + 0.5);
  /** @param {number} v */
  const mark = v => SY + D.MID - D.SEMI * v;
  const up = D.LAMPS - 34, wide = one * 7 + 80;
  /** @param {ClassicSceneReader} V @param {number} i */
  const pitch = (V, i) => V.raw('pitch' + (i + 1));
  /** @param {ClassicSceneReader} V @param {number} i */
  const force = (V, i) => V.raw('force' + (i + 1));
  /** @type {ClassicSceneLight} */
  const light = { html: `${DP().screen(at, ' data-tr="field"')}${DP().shine(at, 'is-flat')}${DP().house('window', at)}${DP().screen([G.box[0] + X(0) - 40, G.box[1] + up, wide, 68], ' data-tr="lamps"')}`, tick(box, track, V) {
    const T = root.S88True, el = (/** @type {string} */ n) => /** @type {HTMLElement | null} */ (box.querySelector(`[data-tr="${n}"]`)), field = DP().view(el('field'), 'leds', { w: SW, h: SH, cols: D.COLS, rows: D.ROWS }), glow = el('lamps'), lamps = DP().bulbs(glow, { w: wide, h: 68, size: 32, at: EIGHT.map(i => [40 + one * i, 34]) }), pace = T.pace(box); let warm = true, from = 1, was = 0, shown = '', step = -1, struck = -1; lamps.there.then(() => { warm = true; });
    /** @type {((seen: Array<number | null>, held: string | null) => void) & { pause?: () => void }} */
    const each = ([cam, blow, bent], held) => {
      const on = Boolean(T.sounds(track) && cam != null && blow != null && blow > 0.004), blowVal = blow ?? 0, i = on && cam != null ? Math.round(cam) : -1; if (on) { const hit = force(V, i) > 0.001; if (hit && i !== step || struck < 0) struck = i; /* (one that is left out is passed over: what still sounds is the last one that was struck) */ if (hit && i !== step || blowVal > was * 1.15) from = Math.max(blowVal, 0.02); else from = Math.max(from, blowVal); was = blowVal; } else struck = -1; step = i;
      const key = [...EIGHT.flatMap(i => [pitch(V, i), force(V, i)]), used(V), V.raw('env1')].map(v => v.toFixed(3)).join() + (held || '');
      field.tick(key, on, cells => {
        const { COLS, ROWS } = D, own = COLS / 8, n = used(V), set = (/** @type {number} */ c, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ b) => { if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return; const j = 2 * (c + r * COLS); cells[j] = Math.max(cells[j] ?? 0, a); cells[j + 1] = Math.max(cells[j + 1] ?? 0, b); }, row = (/** @type {number} */ y) => Math.round((y - SY) / SH * ROWS - 0.5), mid = (/** @type {number} */ j) => own * (j + 0.5) - 0.5, zero = row(mark(0));
        for (let c = 0; c < COLS; c += 2) set(c, zero, 0.16, 0);
        EIGHT.forEach(j => { const v = force(V, j), r = row(mark(pitch(V, j))), l = j >= n ? 0 : v < 0.01 ? 0 : 0.24 + 0.6 * v, half = Math.floor(own * 0.34); for (let c = Math.ceil(mid(j) - half); c <= mid(j) + half; ++c) { set(c, r, l || 0.14, l * 0.42); if (l) set(c, r + 1, l * 0.6, l * 0.2); } });
        if (on) {
          // the blow: hot in the middle, and a front that has gone as far as the sound has died away
          const e = Math.sqrt(clamp(blowVal)), gone = Math.min(1, Math.log(Math.max(1, from / blowVal)) / 4), R = 1 + (own * 1.7) * gone, cx = mid(struck), cy = row(mark(pitch(V, struck))), much = own * 1.9;
          for (let r = 0; r < ROWS; ++r) for (let c = Math.max(0, Math.floor(cx - much)); c <= Math.min(COLS - 1, cx + much); ++c) { const d = Math.hypot(c - cx, r - cy), hot = e * Math.exp(-((d / 2.4) ** 2)), front = Math.sqrt(e) * (1 - gone) * Math.exp(-(((d - R) / 1.1) ** 2)); const v = Math.max(hot, 0.95 * front); if (v > 0.05) set(c, r, Math.min(1, v), hot * 0.7); }
          const over = Math.round(60 * V.raw('env1') * clamp(bent || 0) * D.SEMI / SH * ROWS); for (let q = 1; q <= Math.abs(over); ++q) for (const c of [Math.floor(cx), Math.ceil(cx)]) set(c, cy - Math.sign(over) * (q + 1), 0, 0.75);
        }
        // (each handle has a dark place of its own)
        const half = D.TAB / 2 / SW * COLS, tall = 12 / SH * ROWS; EIGHT.forEach(j => { const r = (mark(pitch(V, j)) + D.UNDER - SY) / SH * ROWS - 0.5; for (let q = Math.ceil(r - tall); q <= r + tall; ++q) for (let c = Math.ceil(mid(j) - half); c <= mid(j) + half; ++c) if (q >= 0 && q < ROWS) cells[2 * (c + q * COLS)] = cells[2 * (c + q * COLS) + 1] = 0; });
      }, !!held);
      const now = String(i); if (now !== shown) { shown = now; warm = true; } if (warm) { const secs = pace.due(root.performance.now()); if (secs) { lamps.still = T.still(); warm = lamps.show(EIGHT.map(j => (j === i ? 1 : 0)), secs); if (glow) glow.dataset.dpFrames = String(lamps.frames); } }
    };
    each.pause = () => field.pause(); return each;
  } };
  return S.make({ box: G.box, least: G.Z.finger / 2, edge: 15, eyes: ['cam', 'blow', 'pitch_blow'], light,
    art: V => EIGHT.map(i => DP().slot(X(i), D.STEP, D.TALL, PALE) + S.word(String(i + 1), X(i), D.PRINT, i < used(V) ? PALE : 'rgba(239, 233, 220, 0.6)', 9.8)).join(''),
    grips: [...EIGHT.map(i => /** @type {ClassicSceneGrip} */ ({ id: 'bar' + i, say: 'Pitch of step ' + (i + 1), y: 'pitch' + (i + 1), step: { ['pitch' + (i + 1)]: 1 }, words: { ['pitch' + (i + 1)]: NOTE }, hit: [22, 22], at: V => [X(i), mark(pitch(V, i)) + D.UNDER], art: V => DP().tab(lift(pitch(V, i)), D.TAB - 4, 20), to: (_px, py) => ({ ['pitch' + (i + 1)]: ((SY + D.MID + D.UNDER - py) / D.SEMI + 24) / 48 }) })),
      ...EIGHT.map(i => /** @type {ClassicSceneGrip} */ ({ id: 'cam' + i, say: 'Force of step ' + (i + 1), y: 'force' + (i + 1), hit: [22, 22], at: V => [X(i), D.STEP + D.TALL - 2 * D.TALL * force(V, i)], art: () => DP().slide(DARK), to: (_px, py) => ({ ['force' + (i + 1)]: (D.STEP + D.TALL - py) / (2 * D.TALL) }), press: V => ({ ['force' + (i + 1)]: force(V, i) > 0.02 ? 0 : 0.8 }) }))] });
}
const KEY = { as: 'key' };
root.S88ClassicLay.define('triphammer', { name: 'TRIPHAMMER', face: 'geo', ink: PALE, knob: PALE, point: DARK, model: 'dome', wheel: PALE, key: PALE, keyInk: DARK, lit: FIRE, litInk: DARK, made: true, scene, eyes: ['cam', 'blow', 'pitch_blow'],
  list: 'triphammer triphammer-anvil triphammer-nails triphammer-boiler triphammer-gong triphammer-spark triphammer-mill triphammer-drip triphammer-rail triphammer-coal triphammer-ghost triphammer-chain'.split(' '),
  groups: {
    ladder: ['LADDER', [['cutoff', 'CUTOFF', { r: 20, R: 24 }], ['resonance', 'PEAK', { r: 18, R: 24 }], ['noise_mod', 'NOISE'], ['keys', 'KEYS']]],
    blow: ['FILTER ENVELOPE', [['filter_decay', 'DECAY'], ['filter_env', 'AMOUNT'], ['force_mod', 'BY FORCE'], ['high', 'HIGH', KEY]]],
    loud: ['LOUDNESS', [['decay', 'DECAY', { r: 18 }], ['slowly', 'SOFT', KEY], ['volume', 'VOLUME', { r: 18 }]]],
    one: ['OSCILLATOR 1', [['freq1', 'TUNE'], ['vol1', 'LEVEL'], ['env1', 'PITCH ENV'], ['wave1', 'SQUARE', KEY]]],
    two: ['OSCILLATOR 2', [['freq2', 'TUNE'], ['vol2', 'LEVEL'], ['env2', 'PITCH ENV'], ['fm', 'FM'], ['wave2', 'SQUARE', KEY], ['lock', 'SYNC', KEY]]],
    both: ['PITCH ENV', [['pitch_decay', 'DECAY']]], noise: ['NOISE', [['noise', 'LEVEL']]],
    anvil: ['ANVIL', [['anvil', 'LEVEL'], ['size', 'TUNE'], ['metal', 'METAL'], ['ring', 'RING'], ['bounce', 'BOUNCE']]],
    turn: ['STEPS', [['run', 'RUN', { as: 'key', lit: '#a9c77a' }], ['clock', 'BEAT', { names: ['1/4', '1/8', '1/12', '1/16', '1/32'] }], ['cams', 'HOW MANY', { names: ['1', '2', '3', '4', '5', '6', '7', '8'] }], ['forces', 'FORCES', { names: ['1', '2', '3', '4', '5', '6', '7', '8'] }], ['tune', 'TUNE']]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 52, 746, 390], areas: [[784, 52, 376, 390, ['turn', 'ladder noise', 'blow both', 'loud']], [20, 456, 1140, 122, ['wheel one two anvil']]], keys: { x: 51, y: 596, low: 24, high: 107, white: '#efe9dc', black: '#c2532a' } },
  phone: { h: 380, order: ['turn', 'ladder', 'blow', 'loud', 'one', 'two', 'anvil', 'noise both wheel'] },
  body: (P, _face, G) => P.plate(0, 0, G.w, G.h, IRON, 'hammered', 6, 'cl-body') + (G.phone ? '' : P.plate(20, 588, 1140, 126, DARK, 'satin', 8, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
