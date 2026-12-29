// CRICKET's panel (ui/kit/classic-lay.js, ui/kit/scene.js; docs/CLONES.md): two counters, on a field of light-emitting dies (ui/kit/display.js,
// docs/DISPLAYS.md). Five rows that count, each half as fast as the one over it, which is all a divider is: the first counter's are red and the
// second one's green, and amber where both are on. The row each oscillator listens to, its octave, is the bright one. Under them is what it makes of that: a saw, which
// is the four rows over its own added up, sixteen steps, or a pulse. It runs while it sounds, as bright as it is loud. The battery is the column
// beside them, and all of it goes dim with it.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const S = root.S88Scene, { clamp } = S, DP = () => root.S88Display, LEAF = '#5f6f4d', BARK = '#1d2119', RUST = '#e0713f', STRAW = '#ece5c4', PALE = 'rgba(243, 240, 220, 0.95)', FEET = ['32', '16', '8', '4', '2'];
/** SEEN the glass; END the last column that counts, and U how many are half a turn of the fastest row; HIGH how many dies a row is, and GAP to the next; WAVE the rows of what they make. HAND the line of the
 *  oscillators' handles, GO how far up and down of it they go, FROM where each one's level is nothing and LONG how far it is to all of it; LEVEL the battery's handle, METER its columns */
const desk = { SEEN: /** @type {[number, number, number, number]} */ ([11, 11, 718, 352]), cols: 80, rows: 39, END: 65, U: 2, HIGH: 3, GAP: 1, WAVE: /** @type {[number, number]} */ ([22, 29]), HAND: 314, GO: 26, FROM: /** @type {[number, number]} */ ([48, 338]), LONG: 220, LEVEL: 636, METER: /** @type {[number, number]} */ ([74, 77]), PRINT: 385 };
const phone = { SEEN: /** @type {[number, number, number, number]} */ ([11, 11, 358, 262]), cols: 48, rows: 35, END: 34, U: 1, HIGH: 2, GAP: 1, WAVE: /** @type {[number, number]} */ ([16, 22]), HAND: 229, GO: 21, FROM: /** @type {[number, number]} */ ([38, 172]), LONG: 80, LEVEL: 301, METER: /** @type {[number, number]} */ ([43, 45]), PRINT: 295 };
/** @param {ClassicLayoutG} G */
function scene(G) {
  const D = G.phone ? phone : desk, [SX, SY, SW, SH] = D.SEEN, at = /** @type {[number, number, number, number]} */ ([G.box[0] + SX, G.box[1] + SY, SW, SH]), { HAND, GO, FROM, LONG } = D;
  /** @param {number} n */
  const foot = n => HAND + GO - 2 * GO * n / 4, top = SY + 22, tall = SH - 44;
  /** @param {number} v */
  const level = v => top + tall * (1 - v);
  /** @param {number} n */
  const row = n => 1 + (4 - n) * (D.HIGH + D.GAP);
  /** @type {ClassicSceneLight} */
  const light = { html: `${DP().screen(at, ' data-ck-field')}${DP().shine(at, 'is-flat')}${DP().house('window', at)}`, tick(box, track, V) {
    const field = DP().view(box.querySelector('[data-ck-field]'), 'leds', { w: SW, h: SH, cols: D.cols, rows: D.rows }); let run = 0, soft = 0;
    /** @type {((seen: Array<number | null>, held: string | null) => void) & { pause?: () => void }} */
    const each = ([, env], held) => {
      const on = Boolean(root.S88True.sounds(track) && env != null && env > 0.006), key = ['foot1', 'foot2', 'vol1', 'vol2', 'wave1', 'wave2', 'width', 'freq2', 'battery'].map(k => V.raw(k).toFixed(3)).join() + (held || '');
      field.tick(key, on, (cells, _, secs) => {
        soft += ((on ? Math.sqrt(clamp(env ?? 0)) : 0) - soft) * Math.min(1, secs * 14); if (on) run += secs * 9 * D.U; const b = V.raw('battery'), power = 0.34 + 0.66 * b, half = D.U, lit = on ? 0.4 + 0.6 * soft : 0.62;
        const set = (/** @type {number} */ c, /** @type {number} */ r, /** @type {number} */ o, /** @type {number} */ v) => { const i = 2 * (c + r * D.cols) + o; if (r >= 0 && r < D.rows && v > (cells[i] ?? 0)) cells[i] = v; };
        for (let o = 0; o < 2; ++o) {
          // (the second counter has a clock of its own, a little apart by its tuning, so the two drift)
          const pace = o ? 2 ** (V.raw('freq2') / 12) : 1, own = Math.round(V.raw('foot' + (o + 1))), vol = V.raw('vol' + (o + 1)), mine = !held || held === 'battery' || held === 's' + (o + 1) ? 1 : 0.45, turn = half * 2 ** (5 - own), high = D.WAVE[1] - D.WAVE[0], pulse = V.raw('wave' + (o + 1)) >= 0.5, wide = o ? 0.5 : 0.5 - 0.44 * V.raw('width'); let was = -1;
          for (let c = 1; c <= D.END; ++c) {
            const t = (c + run) * pace; for (let n = 0; n < 5; ++n) { const up = Math.floor(t / (half * 2 ** (4 - n))) & 1; if (!up) continue; const v = (n === own ? 0.24 + 0.76 * vol * lit : 0.17) * power * mine; for (let r = 0; r < D.HIGH; ++r) set(c, row(n) + r, o, v); }
            if (vol < 0.02) continue; const p = t / turn % 1, y = pulse ? (p < wide ? 1 : 0) : Math.floor(p * 16) / 15, r = D.WAVE[1] - Math.round(high * vol * y), v = (0.3 + 0.7 * lit) * power * mine;
            if (was < 0) was = r; for (let q = Math.min(r, was); q <= Math.max(r, was); ++q) set(c, q, o, v * (q === r ? 1 : 0.6)); was = r;
          }
        }
        // the battery: green, and red when it is nearly flat
        const least = Math.floor((level(0) - SY) / SH * D.rows), most = Math.floor((level(1) - SY) / SH * D.rows); for (let r = most; r <= least; ++r) { const v = (least - r) / (least - most); for (let c = D.METER[0]; c <= D.METER[1]; ++c) { if (v <= b + 1e-3) { if (b < 0.25) set(c, r, 0, 0.85); else { set(c, r, 1, 0.75); if (b < 0.5) set(c, r, 0, 0.7); } } else if (r % 4 === least % 4) set(c, r, 1, 0.14); } }
        // (and a mark at each octave a handle may stand at)
        for (let o = 0; o < 2; ++o) for (let k = 0; k <= 10; ++k) set(Math.round(((FROM[o] ?? 0) + LONG * k / 10 - SX) / SW * D.cols - 0.5), D.rows - 1, o, k % 5 ? 0.16 : 0.34);
      }, !!held);
    };
    each.pause = () => field.pause(); return each;
  } };
  return S.make({ box: G.box, least: G.Z.finger / 2, edge: 26, eyes: ['env1', 'env2', 'lfo'], light,
    art: () => [1, 2].map(n => S.word('OSC ' + n, (FROM[n - 1] ?? 0) + LONG / 2, D.PRINT, PALE, 9.4)).join('') + S.word('BATTERY', G.phone ? 324 : 672, D.PRINT, PALE, 9.4, { track: 0.06 }),
    // (each in a dark half of its own under the rows: up for its octave, across for its level)
    grips: [...[1, 2].map(n => { const fromX = FROM[n - 1] ?? 0; return /** @type {ClassicSceneGrip} */ ({ id: 's' + n, say: 'Oscillator ' + n + ': its octave, and its level', x: 'vol' + n, y: 'foot' + n, step: { ['foot' + n]: 1 }, words: { ['foot' + n]: FEET.map(t => t + ' feet') }, hit: [24, 24], at: V => [fromX + LONG * V.raw('vol' + n), foot(Math.round(V.raw('foot' + n)))],
      art: V => DP().tab(FEET[Math.round(V.raw('foot' + n))] ?? '', 30, 20, 'sc-bead', 'x'), to: (px, py) => ({ ['vol' + n]: clamp((px - fromX) / LONG), ['foot' + n]: Math.round(4 * clamp((HAND + GO - py) / (2 * GO))) / 4 }) }); }),
    { id: 'battery', say: 'Battery', y: 'battery', hit: [22, 22], at: V => [D.LEVEL, level(V.raw('battery'))], art: () => DP().ring('v'), to: (_px, py) => ({ battery: clamp((top + tall - py) / tall) }) }] });
}
const AGAIN = { as: 'key', cap: STRAW, lit: RUST };
root.S88ClassicLay.define('cricket', { name: 'CRICKET', face: 'geo', ink: PALE, knob: STRAW, point: BARK, model: 'dome', wheel: STRAW, key: STRAW, keyInk: BARK, lit: RUST, litInk: BARK, made: true, scene, eyes: ['env1', 'env2', 'lfo'],
  list: 'cricket cricket-rasp cricket-meadow cricket-march cricket-flat cricket-dusk cricket-bottle cricket-swarm cricket-reed cricket-static cricket-hop cricket-lullaby'.split(' '),
  groups: {
    filter: ['FILTER', [['cutoff', 'CUTOFF', { r: 24, R: 24 }], ['peak', 'PEAK', { r: 20, R: 24 }], ['env', 'ENVELOPE', { r: 18, R: 24 }], ['lfo', 'LFO'], ['keys', 'KEYS']]],
    mode: ['', [['mode', '', { as: 'pick', words: ['LOW', 'BAND', 'HIGH', 'BOTH'], tips: ['What is under the cutoff', 'What is about it', 'What is over it', 'Low and high, and not the middle'], each: 78, lit: '#cfe27a' }]]],
    counters: ['COUNTERS', [['width', 'WIDTH 1'], ['freq2', 'TUNE 2'], ['noise', 'NOISE'], ['external', 'EXT']]],
    waves: ['', [['wave1', 'PULSE 1', AGAIN], ['wave2', 'PULSE 2', AGAIN]]],
    env1: ['ENVELOPE 1', [['attack1', 'ATTACK'], ['decay1', 'DECAY'], ['sustain1', 'SUSTAIN'], ['again1', 'LOOP', AGAIN]]],
    env2: ['ENVELOPE 2', [['attack2', 'ATTACK'], ['decay2', 'DECAY'], ['sustain2', 'SUSTAIN'], ['release2', 'RELEASE'], ['again2', 'LOOP', AGAIN]]],
    slow: ['LFO', [['rate', 'RATE'], ['lfo_wave', 'WAVE', { names: ['SINE', 'SAW', 'RAMP', 'SQUARE', 'NOISE', 'RANDOM'] }], ['pitch_lfo', 'PITCH']]],
    play: ['PLAY', [['tune', 'TUNE'], ['glide', 'GLIDE'], ['volume', 'VOLUME', { r: 18 }]]],
    wheel: ['', [['bend', 'PITCH', { as: 'wheel', back: true, name: 'pitch wheel' }]]],
  },
  desk: { w: 1180, h: 724, draw: [20, 52, 740, 390], areas: [[782, 52, 378, 390, ['filter', 'mode', 'counters', 'waves']], [20, 456, 1140, 122, ['wheel env1 env2 slow play']]], keys: { x: 51, y: 596, low: 24, high: 107, white: '#ece5c4', black: '#39442c' } },
  phone: { h: 304, order: ['filter mode', 'counters waves', 'env1', 'env2', 'slow', 'play wheel'] },
  body: (P, _face, G) => P.plate(0, 0, G.w, G.h, LEAF, 'moulded', 5, 'cl-body') + (G.phone ? '' : P.plate(20, 588, 1140, 126, BARK, 'satin', 8, 'cl-inset')) });
})(typeof window !== 'undefined' ? window : globalThis);
