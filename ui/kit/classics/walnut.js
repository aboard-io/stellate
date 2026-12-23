// WALNUT's panel (ui/kit/classic-panel.js): a black panel standing in a walnut case, black knobs with silver tops, coloured
// rockers, two wheels and five octaves of keys. Studied from the three-oscillator machine of 1970 (docs/CLASSICS.md).
(function (root) {
'use strict';
const W = 1290, H = 762, WOOD = '#74431f', BLACK = '#1b1c1f', ORANGE = '#e06a25', BLUE = '#2f6fb3', WHITE = '#e4e1d8', TOP = '#c9ccd0', R1 = 88, R2 = 180, R3 = 272;
const tall = (k, x, y, label, more) => ({ k, x, y, r: 18, model: 'tall', cap: TOP, label, w: 76, ...more }), turn = (k, x, y, label, nums) => ({ k, x, y, r: 17, model: 'selector', label, w: 90, nums });
const FEET = ['LO', '32', '16', '8', '4', '2'].map((t, i) => [i / 5, t]), TENS = [[0, '0'], [0.5, '5'], [1, '10']], rock = (k, x, y, label, cap) => ({ k, x, y, as: 'rocker', cap, label });
// the six waves, drawn round their selector: as they are, and the third oscillator's second one the other way up
const WAVES = ['M0,3L3,-3L9,3', 'M0,3L4,-2L5.5,-3V3H9', 'M0,3L8,-3V3', 'M0,3V-3H4.5V3H9V-3', 'M0,3V-3H2.8V3H9', 'M0,3V-3H1.4V3H9'], BACK = 'M0,3V-3L8,3';
const glyphs = (P, cx, cy, third) => WAVES.map((d, i) => { const a = (-135 + 54 * i) * Math.PI / 180, x = cx + 29 * Math.sin(a) - 4.5, y = cy - 28 * Math.cos(a); return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">${P.path(third && i === 1 ? BACK : d)}</g>`; }).join('');
const title = (P, t, x, y) => P.word(t, x, y, { size: 7, track: 0.3 });
root.S88Classics.define('walnut', { face: 'geo',
  w: W, h: H, ink: 'rgba(240, 240, 236, 0.94)',
  body: P => P.plate(0, 0, W, H, WOOD, 'wood', 2, 'cl-body') + P.plate(22, 18, W - 44, 330, BLACK, 'satin', 4, 'cl-raised') + P.plate(22, 362, 232, 134, BLACK, 'satin', 8, 'cl-raised') + P.plate(262, 362, 796, 134, '#0c0c0d', 'satin', 6, 'cl-inset') + P.plate(1074, 408, 176, 42, '#c2c5c9', 'brushed', 5, 'cl-raised') + P.plate(22, 510, W - 44, 236, BLACK, 'satin', 9, 'cl-inset'),
  print: P => title(P, 'CONTROLLERS', 110, 40) + title(P, 'OSCILLATOR BANK', 368, 40) + title(P, 'MIXER', 640, 40) + title(P, 'MODIFIERS', 925, 40) + title(P, 'OUTPUT', 1185, 40) + P.word('ON', 640, 62, { size: 4.8 })
    + [198, 538, 742, 1104].map(x => P.line(x, 26, x, 340)).join('') + ['1', '2', '3'].map((n, i) => P.word('OSCILLATOR ' + n, 368, [R1, R2, R3][i] - (i ? 42 : 0) + (i ? 0 : -14), { size: 4.8 })).join('')
    + [R1, R2, R3].map((y, i) => glyphs(P, 480, y, i === 2)).join('') + P.word('FILTER CONTOUR', 955, R2 - 38, { size: 4.8 }) + P.word('LOUDNESS CONTOUR', 955, R3 - 38, { size: 4.8 }) + P.word('FILTER', 1010, R1 - 36, { size: 4.8 })
    + `<g style="--pt-ink:#1d1e21">${P.word('WALNUT', 1162, 434, { size: 15, track: 0.34, wide: 1.1, pen: 1.7 })}</g>` + P.word('PITCH', 68, 490) + P.word('MOD', 126, 490),
  controls: [
    tall('tune', 110, R1, 'TUNE', { nums: [[0, '-2'], [0.5, '0'], [1, '2']] }), tall('glide', 70, R2, 'GLIDE', { nums: TENS }), tall('mod_mix', 152, R2, 'MODULATION MIX', { nums: [[0, 'OSC 3'], [1, 'NOISE']] }), rock('osc_mod', 70, R3, 'OSC MOD', ORANGE), rock('free3', 152, R3, 'OSC 3 FREE', ORANGE),
    turn('range1', 262, R1, 'RANGE', FEET), turn('range2', 262, R2, 'RANGE', FEET), turn('range3', 262, R3, 'RANGE', FEET),
    tall('freq2', 370, R2, 'FREQUENCY', { r: 21, nums: [[0, '-7'], [0.5, '0'], [1, '7']] }), tall('freq3', 370, R3, 'FREQUENCY', { r: 21, nums: [[0, '-7'], [0.5, '0'], [1, '7']] }),
    turn('wave1', 480, R1, 'WAVE'), turn('wave2', 480, R2, 'WAVE'), turn('wave3', 480, R3, 'WAVE'),
    tall('vol1', 584, R1, 'VOLUME', { nums: TENS }), tall('vol2', 584, R2, 'VOLUME', { nums: TENS }), tall('vol3', 584, R3, 'VOLUME', { nums: TENS }), rock('on1', 640, R1, '', BLUE), rock('feedback_on', 640, 134, '', BLUE), rock('on2', 640, R2, '', BLUE), rock('noise_on', 640, 226, '', BLUE), rock('on3', 640, R3, '', BLUE),
    tall('feedback', 698, 134, 'FEEDBACK', { nums: TENS }), tall('noise', 698, 226, 'NOISE', { nums: TENS }), rock('pink', 698, 300, 'PINK', BLUE),
    rock('filter_mod', 786, R1, 'FILTER MOD', ORANGE), turn('keys', 792, R2 + 6, 'KEYS', [[0, '0'], [1 / 3, '1/3'], [2 / 3, '2/3'], [1, '1']]),
    tall('cutoff', 876, R1, 'CUTOFF', { r: 21, nums: [[0, '-5'], [0.5, '0'], [1, '5']] }), tall('emphasis', 958, R1, 'EMPHASIS', { r: 21, nums: TENS }), tall('contour', 1040, R1, 'CONTOUR', { r: 21, nums: TENS }),
    tall('attack', 876, R2, 'ATTACK'), tall('decay', 958, R2, 'DECAY'), tall('sustain', 1040, R2, 'SUSTAIN', { nums: TENS }), tall('loud_attack', 876, R3, 'ATTACK'), tall('loud_decay', 958, R3, 'DECAY'), tall('loud_sustain', 1040, R3, 'SUSTAIN', { nums: TENS }),
    tall('volume', 1185, R1, 'VOLUME', { r: 21, nums: TENS }), tall('external', 1185, R2, 'EXTERNAL', { nums: TENS }), rock('let_go', 196, 424, 'DECAY', WHITE),
  ],
  wheels: [{ k: 'bend', x: 68, y: 426, back: true, name: 'pitch wheel' }, { k: 'wheel', x: 126, y: 426, name: 'modulation wheel' }],
  keys: { x: 264, y: 368, low: 29, high: 89 },
  line: { x: 126, y: 524, low: 24, octaves: 4, col: 68, h: 82, caps: { note: '#d4d7da', accent: '#e06a25', on: '#2f6fb3', off: '#4a4e55', rest: '#5a5f67' } },
});
})(typeof window !== 'undefined' ? window : globalThis);
