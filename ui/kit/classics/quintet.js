// QUINTET's panel (ui/kit/classic-panel.js): bottle-green enamel, ivory buttons that light, envelopes drawn by their faders, and
// four filter chips on show, of which the one that glows is heard. Five jewels are its five voices, each lit while it
// sounds, as the engine says; pointed at, it names the key it has. The sound is the five-voice machine's of 1978; the look is its own (docs/CLASSICS.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 1290, H = 634, GREEN = '#14483b', DEEP = '#0c2c25', CREAM = '#efe4c8', AMBER = '#ffb245', INK = 'rgba(244, 235, 212, 0.95)', RED = '#c8452b', R1 = 172, R2 = 366, TENS = [[0, '0'], [0.5, '5'], [1, '10']], KEYS = [[0, '0'], [0.5, '1/2'], [1, '1']];
/** @param {string} k @param {number} x @param {number} y @param {string} label @param {Record<string, unknown>} [more] */
const knob = (k, x, y, label, more) => ({ k, x, y, r: 17, model: 'knurl', cap: CREAM, point: '#241a10', label, w: 66, nums: TENS, ...more });
/** @param {string} k @param {number} x @param {number} y @param {string} label @param {Record<string, unknown>} [more] */
const sw = (k, x, y, label, more) => ({ k, x, y, as: 'press', cap: CREAM, lit: AMBER, label, ...more });
/** @param {string} k @param {number} x @param {number} y @param {string} word @param {number} h @param {string} [cap] */
const fade = (k, x, y, word, h, cap = CREAM) => ({ k, x, y, as: 'fader', w: 30, h, cap, label: '', word });
const SAW = 'M-6,4L5,-4V4', TRI = 'M-7,4L0,-4L7,4', PULSE = 'M-7,4V-4H0V4H7V-4', PITCH = [[0, '0'], [0.5, '2'], [1, '4']];
/** @type {Array<[string, string]>} */
const WHEEL_SW = [['wheel_freq_a', 'A PITCH'], ['wheel_width_a', 'A WIDTH'], ['wheel_freq_b', 'B PITCH'], ['wheel_width_b', 'B WIDTH'], ['wheel_filter', 'FILTER']];
/** @type {Array<{ x: number; y: number; h?: number; word?: string; [key: string]: unknown }>} */
const controls = [
  knob('freq_a', 62, R1 - 26, 'PITCH', { r: 22, w: 80, nums: PITCH }), sw('saw_a', 124, R1 - 26, 'SAW', { glyph: SAW }), sw('pulse_a', 168, R1 - 26, 'PULSE', { glyph: PULSE }), knob('width_a', 168, R1 + 48, 'WIDTH'), sw('sync_a', 124, R1 + 48, 'SYNC'),
  knob('freq_b', 240, R1 - 26, 'PITCH', { r: 22, w: 80, nums: PITCH }), sw('saw_b', 302, R1 - 26, 'SAW', { glyph: SAW }), sw('tri_b', 346, R1 - 26, 'TRI', { glyph: TRI }), sw('pulse_b', 390, R1 - 26, 'PULSE', { glyph: PULSE }), knob('fine', 240, R1 + 48, 'FINE'), sw('low_b', 302, R1 + 48, 'SLOW'), sw('keyed_b', 346, R1 + 48, 'KEYS'), knob('width_b', 394, R1 + 48, 'WIDTH'),
  fade('mix_a', 466, R1 + 6, 'A', 118), fade('mix_b', 502, R1 + 6, 'B', 118), fade('noise', 538, R1 + 6, 'NOISE', 118),
  { k: 'chip', x: 784, y: 141, as: 'chips', cap: '#17181b', by: 96, chips: ['CLEAN', 'ROUND', 'SWEEP', 'BAND'], tips: ['Four poles, clean until it clips', 'Four poles, one volt and no further: round, and it loses its bottom as it rings', 'Two poles: SHAPE goes from low, through the notch, to high', 'Two poles: the middle'] },
  { k: 'cutoff', x: 1036, y: R1 + 4, r: 42, model: 'ribs', cap: CREAM, point: '#241a10', label: 'CUTOFF', w: 150, nums: [[0, '0'], [0.25, '2'], [0.5, '5'], [0.75, '7'], [1, '10']] },
  knob('resonance', 640, R1 + 52, 'RESONANCE'), knob('shape', 736, R1 + 52, 'SHAPE', { nums: [[0, 'LO'], [0.5, 'NOTCH'], [1, 'HI']] }), knob('env_amount', 832, R1 + 52, 'ENVELOPE'), { k: 'follow', x: 928, y: R1 + 52, r: 15, model: 'selector', label: 'KEYS', w: 66, nums: KEYS }, knob('spread', 1132, R1 - 26, 'UNLIKE'), knob('wide', 1210, R1 - 26, 'APART'), knob('glide', 1132, R1 + 48, 'GLIDE'), sw('unison', 1210, R1 + 48, 'UNISON', { mono: true }),
  knob('poly_env', 62, R2 - 26, 'ENVELOPE'), knob('poly_b', 62, R2 + 44, 'B'), sw('poly_freq_a', 126, R2 - 26, 'A PITCH'), sw('poly_width_a', 172, R2 - 26, 'A WIDTH'), sw('poly_filter', 126, R2 + 44, 'FILTER'),
  knob('lfo', 240, R2 - 26, 'SPEED', { nums: undefined }), sw('lfo_saw', 302, R2 - 26, 'SAW', { glyph: SAW }), sw('lfo_tri', 346, R2 - 26, 'TRI', { glyph: TRI }), sw('lfo_square', 390, R2 - 26, 'SQUARE', { glyph: PULSE }), knob('wheel_mix', 240, R2 + 44, '', { nums: [[0, 'LFO'], [1, 'NOISE']] }),
  ...WHEEL_SW.map(([k, t], i) => sw(k, 302 + 48 * i, R2 + 44, t)),
  ...['attack', 'decay', 'sustain', 'let_go'].map((k, i) => fade(k, 622 + 40 * i, R2, 'ADSR'[i] ?? '', 122, AMBER)), ...['loud_attack', 'loud_decay', 'loud_sustain', 'loud_let_go'].map((k, i) => fade(k, 826 + 40 * i, R2, 'ADSR'[i] ?? '', 122, RED)), sw('release', 1006, R2 + 44, 'RELEASE'),
  knob('volume', 1210, R2 - 6, 'VOLUME', { r: 27, w: 90 }), knob('tune', 1132, R2 - 6, 'TUNE', { nums: [[0, '-2'], [0.5, '0'], [1, '2']] }),
];
// five banks: the best, pads and strings, brass and leads, keys and pipes, metal and motion
const PROGRAMS = 'quintet ember eddy tines sinew ribbon chime fanfare haze dawn dusk strings shiver frost vowel weather parade fifths galleon octaves tear flare swarm pack felt drawbar nave wire bellows quill flutes glass clang knell sleet cellar growl knock morse meteor'.split(' ').map(n => (n === 'quintet' ? n : 'quintet-' + n));
/** @param {ClassicPartsKit} P @param {string} t @param {number} x0 @param {number} x1 @param {number} y */
const head = (P, t, x0, x1, y) => P.word(t, (x0 + x1) / 2, y, { size: 6.8, track: 0.3 }) + P.line(x0, y + 7, x1, y + 7);
root.S88Classics.define('quintet', { face: 'slab', w: W, h: H, ink: INK, controls,
  body: P => P.plate(0, 0, W, H, DEEP, 'satin', 1, 'cl-body') + P.plate(14, 14, W - 28, 62, DEEP, 'satin', 4, 'cl-inset') + P.plate(14, 84, W - 28, 372, GREEN, 'satin', 5, 'cl-raised') + P.plate(14, 466, W - 28, 156, '#1a1511', 'satin', 7, 'cl-inset') + P.plate(196, 476, 1066, 136, '#0b0a09', 'satin', 3, 'cl-inset'),
  print: P => P.word('QUINTET', 40, 53, { size: 17, track: 0.5, wide: 1.2, pen: 2, anchor: 'start' }) + head(P, 'OSCILLATOR A', 34, 196, 104) + head(P, 'OSCILLATOR B', 212, 428, 104) + head(P, 'MIX', 446, 558, 104) + head(P, 'FILTER', 592, 1082, 104) + head(P, 'FIVE VOICES', 1098, 1256, 104)
    + head(P, 'BENDING A', 34, 196, 294) + head(P, 'WHEEL', 212, 556, 294) + head(P, 'FILTER', 596, 768, 294) + head(P, 'LOUDNESS', 800, 1032, 294) + head(P, 'OUT', 1098, 1256, 294)
    + controls.filter(c => c.word).map(c => P.word(c.word ?? '', c.x, c.y + (c.h ?? 0) / 2 + 11)).join('') + PROGRAMS.slice(0, 8).map((_, i) => P.word(String(i + 1), 1000 + 32 * i, 67, { size: 4.6 })).join('') + P.word('BANK', 972, 67, { size: 4.6 }) + P.word('PITCH', 72, 602) + P.word('WHEEL', 136, 602),
  over: P => Array.from({ length: 5 }, (_, i) => P.jewel(520 + 42 * i, 45, ` data-cl-voice-lamp="${i}"`, ['#ff4a2c', '#ffa21f', '#ffe14a', '#5fe07a', '#59b8ff'][i])).join(''),
  // (UNISON is all five on the one key, which the engine plays as one voice)
  tick(box, track) { const lamps = /** @type {HTMLElement[]} */ ([...box.querySelectorAll('[data-cl-voice-lamp]')]), T = root.S88True, V = T.voices(() => (T.sounds(track) ? { t: track } : null)); let was = -1, had = ''; const see = () => {
    const keys = lamps.map((_, i) => { const v = V.slot(i); return v ? root.S88.noteName(v.note) + (v.held ? '' : ', let go') : ''; }), key = keys.join('|'); if (key !== had) { had = key; lamps.forEach((l, i) => { l.title = keys[i] ?? ''; }); }
    const all = !!box.querySelector('[data-rk-node$="i_unison"].is-on') && T.sounds(track); let now = 0; for (let i = 0; i < 5; ++i) if (all || T.sounds(track, i)) now |= 1 << i;
    if (now !== was) { was = now; lamps.forEach((l, i) => l.classList.toggle('is-lit', !!(now >> i & 1))); } }; see.pause = V.stop; return see; },
  programs: { x: 900, first: 1000, by: 32, y: 50, cap: CREAM, list: PROGRAMS },
  wheels: [{ k: 'bend', x: 72, y: 540, back: true, name: 'pitch wheel', cap: CREAM }, { k: 'wheel', x: 136, y: 540, name: 'modulation wheel', cap: AMBER }],
  keys: { x: 223, y: 485, low: 24, high: 101, white: '#f3ead2', black: '#14312a' },
});
})(typeof window !== 'undefined' ? window : globalThis);
