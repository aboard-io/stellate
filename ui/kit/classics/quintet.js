// QUINTET's panel (ui/kit/classic-panel.js): a black panel ruled in white between two cheeks of wood, small black keys with red
// lamps, and its programs in two red figures. Studied from the five-voice machine of 1978 (docs/CLASSICS.md).
(function (root) {
'use strict';
const W = 1080, H = 540, WOOD = '#8a5226', BLACK = '#17181b', KEY = '#3a3c42', R1 = 86, R2 = 197, R3 = 308, A = 44, B = 284, C = 692, D = 940, E = 1036;
const TENS = [[0, '0'], [0.5, '5'], [1, '10']], knob = (k, x, y, label, more) => ({ k, x, y, r: 15, model: 'tall', cap: '#1d1e22', label, w: 62, nums: TENS, ...more }), sw = (k, x, y, label, more) => ({ k, x, y: y + 4, as: 'lamp', cap: KEY, label, ...more });
const box = (P, x0, y, x1, t) => P.path(`M${x0 + 5},${y - 42}H${x1 - 5}V${y + 42}H${x0 + 5}Z`) + P.word(t, (x0 + x1) / 2, y - 52, { size: 5.8, track: 0.3 });
// a wave under its switch, as it is drawn on the machine
const wave = (P, d, x, y) => `<g transform="translate(${x - 4.5},${y + 23})">${P.path(d)}</g>`, SAW = 'M0,3L8,-3V3', PULSE = 'M0,3V-3H4.5V3H9V-3', TRI = 'M0,3L4.5,-3L9,3';
root.S88Classics.define('quintet', { face: 'slab',
  w: W, h: H, ink: 'rgba(240, 240, 236, 0.9)',
  body: P => P.plate(0, 0, W, H, '#101113', 'satin', 1, 'cl-body') + P.plate(0, 0, 34, H, WOOD, 'wood', 3, 'cl-raised cl-cheek') + P.plate(W - 34, 0, 34, H, WOOD, 'wood', 8, 'cl-raised cl-cheek') + P.plate(34, 6, W - 68, 382, BLACK, 'satin', 5, 'cl-raised') + P.plate(34, 392, W - 68, 142, '#0c0c0d', 'satin', 7, 'cl-inset'),
  print: P => box(P, A, R1, B, 'POLY-MOD') + box(P, B, R1, 528, 'OSCILLATOR A') + box(P, 528, R1, C, 'MIXER') + box(P, C, R1, D, 'FILTER') + box(P, D, R1, E, 'TUNE')
    + box(P, A, R2, B, 'LFO') + box(P, B, R2, C, 'OSCILLATOR B') + box(P, C, R2, D, 'FILTER ENVELOPE') + box(P, D, R2, E, 'OUTPUT') + box(P, A, R3, B, 'WHEEL-MOD') + box(P, B, R3, 392, 'KEYS') + box(P, 392, R3, C, 'PROGRAMMER')
    + box(P, C, R3, D, 'AMPLIFIER ENVELOPE') + box(P, D, R3, E, 'VOICES') + wave(P, SAW, 368, R1) + wave(P, PULSE, 400, R1) + wave(P, SAW, 432, R2) + wave(P, TRI, 464, R2) + wave(P, PULSE, 496, R2) + wave(P, SAW, 146, R2) + wave(P, TRI, 190, R2) + wave(P, PULSE, 234, R2)
    + ['BANK', '1', '2', '3', '4', '5', '6', '7', '8'].map((t, i) => P.word(t, i ? 502 + 24.5 * (i - 1) : 474, R3 + 21, { size: 4.6 })).join('') + P.word('QUINTET', 540, 376, { pen: 1.5, size: 10, track: 0.5, wide: 1.2 }) + P.word('PITCH', 82, 526) + P.word('MOD', 138, 526),
  controls: [
    knob('poly_env', 80, R1, 'FILT ENV'), knob('poly_b', 138, R1, 'OSC B'), sw('poly_freq_a', 186, R1, 'FREQ A'), sw('poly_width_a', 222, R1, 'PW A'), sw('poly_filter', 256, R1, 'FILTER'),
    knob('freq_a', 322, R1, 'FREQUENCY', { nums: [[0, '0'], [0.5, '2'], [1, '4']] }), sw('saw_a', 368, R1, ''), sw('pulse_a', 400, R1, ''), knob('width_a', 446, R1, 'PULSE WIDTH'), sw('sync_a', 498, R1, 'SYNC'),
    knob('mix_a', 558, R1, 'OSC A', { w: 54 }), knob('mix_b', 610, R1, 'OSC B', { w: 54 }), knob('noise', 662, R1, 'NOISE', { w: 54 }),
    knob('cutoff', 724, R1, 'CUTOFF', { w: 54 }), knob('resonance', 778, R1, 'RESONANCE', { w: 54 }), knob('env_amount', 832, R1, 'ENV AMT', { w: 54 }), { k: 'follow', x: 880, y: R1, r: 12, model: 'selector', label: 'KEYS', w: 46, nums: [[0, '0'], [0.5, '1/2'], [1, '1']] }, sw('old', 916, R1, 'OLDER'),
    knob('tune', 988, R1, 'MASTER', { nums: [[0, '-2'], [0.5, '0'], [1, '2']] }),
    knob('lfo', 92, R2, 'FREQUENCY'), sw('lfo_saw', 146, R2, ''), sw('lfo_tri', 190, R2, ''), sw('lfo_square', 234, R2, ''),
    knob('freq_b', 322, R2, 'FREQUENCY', { nums: [[0, '0'], [0.5, '2'], [1, '4']] }), knob('fine', 380, R2, 'FINE'), sw('saw_b', 432, R2, ''), sw('tri_b', 464, R2, ''), sw('pulse_b', 496, R2, ''), knob('width_b', 546, R2, 'PULSE WIDTH'), sw('low_b', 602, R2, 'LO FREQ'), sw('keyed_b', 650, R2, 'KEYBOARD'),
    knob('attack', 726, R2, 'ATTACK', { w: 54 }), knob('decay', 786, R2, 'DECAY', { w: 54 }), knob('sustain', 846, R2, 'SUSTAIN', { w: 54 }), knob('let_go', 906, R2, 'RELEASE', { w: 54 }), knob('volume', 966, R2, 'VOLUME', { w: 50 }), sw('release', 1012, R2, 'RELEASE'),
    knob('wheel_mix', 82, R3, 'SOURCE MIX', { nums: [[0, 'LFO'], [1, 'NSE']] }), sw('wheel_freq_a', 128, R3, 'FREQ A'), sw('wheel_freq_b', 161, R3, 'FREQ B'), sw('wheel_width_a', 194, R3, 'PW A'), sw('wheel_width_b', 226, R3, 'PW B'), sw('wheel_filter', 258, R3, 'FILTER'),
    knob('glide', 318, R3, 'GLIDE'), sw('unison', 366, R3, 'UNISON', { mono: true }),
    knob('loud_attack', 726, R3, 'ATTACK', { w: 54 }), knob('loud_decay', 786, R3, 'DECAY', { w: 54 }), knob('loud_sustain', 846, R3, 'SUSTAIN', { w: 54 }), knob('loud_let_go', 906, R3, 'RELEASE', { w: 54 }), knob('spread', 988, R3, 'SPREAD'),
  ],
  programs: { x: 402, first: 502, by: 24.5, y: R3 + 4, cap: KEY, list: ['quintet', 'quintet-strings', 'quintet-tines', 'quintet-flutes', 'quintet-quill', 'quintet-tear', 'quintet-drawbar', 'quintet-pack', 'quintet-fifths', 'quintet-clang', 'quintet-glass', 'quintet-haze', 'quintet-knock', 'quintet-vowel', 'quintet-weather', 'quintet-octaves'] },
  wheels: [{ k: 'bend', x: 82, y: 460, back: true, name: 'pitch wheel' }, { k: 'wheel', x: 138, y: 460, name: 'modulation wheel' }],
  keys: { x: 214, y: 404, low: 36, high: 96 },
});
})(typeof window !== 'undefined' ? window : globalThis);
