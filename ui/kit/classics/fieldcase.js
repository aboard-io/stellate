// FIELD CASE's panel (ui/kit/classic-panel.js): two dark cases of wrinkled cloth, a grey steel face lettered in white, sliders for
// everything, and under each a jack with a box saying what is in it already. Studied from the machine of 1971 (docs/CLASSICS.md).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 1262, H = 716, STEEL = '#59626b', DARK = '#23262a', WHITE = '#e9e7df', BLUE = '#3f7fc4', RED = '#d2452f', C = 31;
const ENV = 'the ADSR', KBD = 'the keyboard', SINE = 'oscillator 2\'s sine', NOISE = 'the noise';
// a section's columns: each a slider over a jack, [slider, cap, jack, what is written, what is behind it]
const Y = { title: 36, a: 58, b: 84, c: 110, fader: 178, jack: 246, out: 298 };
/** @typedef {{ t: string; x: number; across?: Array<[string, string]>; cols: Array<[string | null, string | number, string?, string?, string?]>; outs?: Array<[string, string]>; sw?: Array<[string, string, number]>; w?: number; step?: number }} FieldSection */
/** @type {FieldSection[]} */
const S = [
  { t: 'PREAMP', x: 22, cols: [[null, 0, 'in', 'IN'], ['follow', WHITE, 'follow_in', 'PREAMP', 'the preamplifier']], outs: [['preamp', 'PREAMP'], ['follower', 'FOLLOW']] },
  { t: 'RING MOD', x: 96, cols: [['ring_a', WHITE, 'ring_a_in', 'VCO 1', 'oscillator 1\'s saw'], ['ring_b', WHITE, 'ring_b_in', 'VCO 2', SINE]], outs: [['ring', 'RING']], sw: [['ring_dc', 'DC', 47]] },
  { t: 'VCO 1', x: 170, across: [['freq1', 'FREQUENCY'], ['fine1', 'FINE']], cols: [[null, 0, 'key1_in', 'KEYS', KBD], ['fm1_sh', BLUE, 'fm1_sh_in', 'S/H', 'the sample and hold'], ['fm1_env', BLUE, 'fm1_env_in', 'ADSR', ENV], ['fm1_sine', BLUE, 'fm1_sine_in', 'VCO 2', SINE]], outs: [['saw1', 'SAW'], ['square1', 'SQUARE']], sw: [['low1', 'LOW', 108]] },
  { t: 'VCO 2', x: 306, across: [['freq2', 'FREQUENCY'], ['fine2', 'FINE'], ['width2', 'WIDTH']], cols: [[null, 0, 'key2_in', 'KEYS', KBD], ['fm2_sh', BLUE, 'fm2_sh_in', 'S/H', 'the sample and hold'], ['fm2_env', BLUE, 'fm2_env_in', 'ADSR', ENV], ['fm2_square', BLUE, 'fm2_square_in', 'VCO 1', 'oscillator 1\'s square'], ['pwm2', BLUE, 'pwm2_in', 'NOISE', NOISE]], outs: [['triangle2', 'TRI'], ['saw2', 'SAW'], ['sine2', 'SINE'], ['pulse2', 'PULSE']], sw: [['low2', 'LOW', 139]] },
  { t: 'VCO 3', x: 473, across: [['freq3', 'FREQUENCY'], ['fine3', 'FINE'], ['width3', 'WIDTH']], cols: [[null, 0, 'key3_in', 'KEYS', KBD], ['fm3_noise', BLUE, 'fm3_noise_in', 'NOISE', NOISE], ['fm3_env', BLUE, 'fm3_env_in', 'ADSR', ENV], ['fm3_sine', BLUE, 'fm3_sine_in', 'VCO 2', SINE]], outs: [['saw3', 'SAW'], ['pulse3', 'PULSE']], sw: [['low3', 'LOW', 108]] },
  { t: 'FILTER', x: 609, across: [['cutoff', 'FREQUENCY'], ['fine_cutoff', 'FINE'], ['resonance', 'RESONANCE']], cols: [['vcf_ring', WHITE, 'vcf_ring_in', 'RING', 'the ring modulator'], ['vcf_square', WHITE, 'vcf_square_in', 'VCO 1', 'oscillator 1\'s square'], ['vcf_pulse', WHITE, 'vcf_pulse_in', 'VCO 2', 'oscillator 2\'s pulse'], ['vcf_saw', WHITE, 'vcf_saw_in', 'VCO 3', 'oscillator 3\'s saw'], ['vcf_noise', WHITE, 'vcf_noise_in', 'NOISE', NOISE], [null, 0, 'vcf_key_in', 'KEYS', KBD], ['vcf_env', BLUE, 'vcf_env_in', 'ADSR', ENV], ['vcf_sine', BLUE, 'vcf_sine_in', 'VCO 2', SINE]], outs: [['vcf', 'FILTER']], sw: [['early', 'EARLY', 201]] },
  { t: 'ENVELOPES', x: 869, cols: [], w: 4 },
  { t: 'AMPLIFIER', x: 1005, across: [['initial', 'OPEN']], cols: [['vca_vcf', WHITE, 'vca_vcf_in', 'FILTER', 'the filter'], ['vca_ring', WHITE, 'vca_ring_in', 'RING', 'the ring modulator'], ['vca_ar', BLUE, 'vca_ar_in', 'AR', 'the AR'], ['vca_env', BLUE, 'vca_env_in', 'ADSR', ENV]], outs: [['vca', 'AMP']] },
  { t: 'MIXER', x: 1141, across: [['pan', 'PAN']], cols: /** @type {FieldSection['cols']} */ ([['mix_vcf', WHITE, 'mix_vcf_in', 'FILTER', 'the filter'], ['mix_vca', WHITE, 'mix_vca_in', 'AMP', 'the amplifier'], ['spring_l', RED], ['spring_r', RED]]).slice(0, 4), outs: [['left', 'LEFT'], ['right', 'RIGHT'], ['springs', 'SPRINGS']], step: 25 },
];
/** @type {Array<Record<string, unknown>>} */ const controls = [];
/** @type {Array<Record<string, unknown>>} */ const jacks = [];
/** @type {Array<(P: ClassicPartsKit) => string>} */ const ink = [];
/** @type {number[]} */ const cut = [];
/** @param {FieldSection} s */
const step = s => s.step || C;
/** @param {FieldSection} s */
const wide = s => (s.w || s.cols.length) * step(s) + (s.cols.length === 2 ? 4 : 6);
for (const s of S) {
  const x0 = s.x, w = wide(s), mid = x0 + w / 2;
  /** @param {number} i */
  const at = i => x0 + 3 + step(s) * (i + 0.5);
  ink.push(P => P.word(s.t, mid, Y.title, { size: 7, track: 0.2, face: 'stencil', pen: 1.3 })); if (s.x > 22) cut.push(x0 - 3);
  (s.across || []).forEach(([k, label], i) => { const y = [Y.a, Y.b, Y.c][i] ?? Y.a, lw = s.t === 'MIXER' || s.t === 'AMPLIFIER' ? w - 14 : w - 58; controls.push({ k, x: x0 + 7 + lw / 2, y, w: lw, as: 'across', cap: i ? WHITE : RED, label: '' }); ink.push(P => (lw > w - 20 ? P.word(label, mid, y + 19, { size: 4.6 }) : P.word(label, x0 + lw + 12, y + 2, { size: 4.4, anchor: 'start', track: 0.14 }))); });
  s.cols.forEach(([k, cap, jack, label, from], i) => { const x = at(i); if (k) controls.push({ k, x, y: Y.fader, as: 'fader', w: 28, h: 96, cap, label: '' }); if (jack) jacks.push({ k: jack.replace(/_in$/, ''), x, y: Y.jack, label, from }); if (jack && !k && from) ink.push(P => P.line(x, Y.jack - 10, x, Y.fader + 34)); });
  s.outs && s.outs.forEach(([o, label], i) => jacks.push({ o, x: x0 + 18 + 32 * i, y: Y.out, label }));
  for (const [k, label, x] of s.sw || []) { controls.push({ k, x: x0 + x + 4, y: Y.out + 1, as: 'switch', cap: RED, label }); ink.push(P => P.word(label, x0 + x + 4, Y.out + 21.4, { size: 4.2 })); }
}
// the envelopes: the ADSR over the AR, and what opens them
(/** @type {Array<[string, string]>} */ ([['attack', 'A'], ['decay', 'D'], ['sustain', 'S'], ['let_go', 'R']])).forEach(([k, t], i) => { controls.push({ k, x: 888 + C * i, y: 96, as: 'fader', w: 28, h: 88, cap: BLUE, label: '' }); ink.push(P => P.word(t, 888 + C * i, 148, { size: 5.2 })); });
(/** @type {Array<[string, string]>} */ ([['rise', 'A'], ['fall', 'R']])).forEach(([k, t], i) => { controls.push({ k, x: 888 + C * i, y: 200, as: 'fader', w: 28, h: 76, cap: BLUE, label: '' }); ink.push(P => P.word(t, 888 + C * i, 246, { size: 5.2 })); });
controls.push({ k: 'clocked', x: 950, y: 182, as: 'switch', cap: RED, label: 'CLOCK' }, { k: 'start', x: 983, y: 182, as: 'switch', cap: RED, label: 'START' });
jacks.push({ k: 'gate', x: 950, y: 222, label: 'GATE', from: 'the keys, or the clock' }, { k: 'trig', x: 983, y: 222, label: 'TRIG', from: KBD }, { o: 'adsr', x: 888, y: Y.out, label: 'ADSR' }, { o: 'ar', x: 922, y: Y.out, label: 'AR' });
ink.push(P => P.word('ADSR', 934, 50, { size: 4.6 }) + P.word('AR', 903, 158, { size: 4.6 }) + P.word('CLOCK', 950, 204, { size: 4.2 }) + P.word('START', 983, 204, { size: 4.2 }) + P.word('SPRINGS', 1219, 240, { size: 4.2 }));
// the lower case: noise, inverters, the lag, the sampler with its clock and switch
const LY = 416, LJ = 480;
/** @param {string | null} k @param {number} x @param {string | number} cap @param {string} [jack] @param {string} [label] @param {string} [from] */
const low = (k, x, cap, jack, label, from) => { if (k) controls.push({ k, x, y: LY, as: 'fader', w: 28, h: 84, cap, label: '' }); if (jack) jacks.push({ k: jack, x, y: LJ, label, from }); };
/** @param {string} o @param {number} x @param {number} y @param {string} label */
const out = (o, x, y, label) => jacks.push({ o, x, y, label });
/** @param {string} t @param {number} x */
const name = (t, x) => ink.push(P => P.word(t, x, 363, { size: 6.4, track: 0.18, face: 'stencil', pen: 1.2 }));
name('KEYS', 206); out('keys', 206, 386, 'KEYS'); out('gate', 206, 433, 'GATE'); out('trigger', 206, LJ, 'TRIG');
name('NOISE', 268); low('colour', 252, WHITE); low('noise', 284, WHITE); out('hiss', 268, LJ, 'NOISE'); ink.push(P => P.word('COLOUR', 251, 465, { size: 3.8 }) + P.word('LEVEL', 285, 465, { size: 3.8 }));
name('INVERTERS', 432); low('inv_a', 326, BLUE, 'inv_a', '-10 V', '-10 volts'); low('inv_b', 357, BLUE, 'inv_b', 'KEYS', KBD); low(null, 388, 0, 'inv_c', 'IN'); low(null, 419, 0, 'inv_d', 'IN'); out('inv_1', 404, 400, 'OUT 1'); low('inv_e', 465, BLUE, 'inv_e', '+10 V', '+10 volts'); low(null, 496, 0, 'inv_f', 'IN'); out('inv_2', 496, 400, 'OUT 2');
name('LAG', 555); low('lag', 540, BLUE, 'lag', 'ADSR', ENV); out('lagged', 573, LJ, 'LAG');
name('SAMPLE AND HOLD', 672); low('sample', 616, BLUE, 'sample', 'NOISE', NOISE); low('rate', 647, RED, 'strike', 'CLOCK', 'the clock'); out('held', 692, LJ, 'S/H'); out('clock', 726, LJ, 'CLOCK'); ink.push(P => P.word('LEVEL', 616, 465, { size: 3.8 }) + P.word('RATE', 647, 465, { size: 3.8 }));
name('SWITCH', 800); jacks.push({ k: 'way_a', x: 772, y: 400, label: 'A IN' }, { k: 'way_b', x: 772, y: LJ, label: 'B IN' }, { k: 'way_c', x: 832, y: 440, label: 'C IN' }); out('way_c', 800, 440, 'C'); out('way_a', 864, 400, 'A'); out('way_b', 864, LJ, 'B');
ink.push(P => P.path('M782,406L793,432M782,474L793,448M842,436L856,408M842,444L856,474'));
name('VOLUME', 918); low('volume', 918, RED);
controls.push({ k: 'gain', x: 41, y: Y.fader, as: 'fader', w: 28, h: 96, cap: RED, label: '' });
/** @param {ClassicPartsKit} P @param {number} x @param {number} y @param {number} w @param {number} h */
const grille = (P, x, y, w, h) => P.plate(x, y, w, h, '#1a1b1d', 'cloth', 3, 'cl-inset');
root.S88Classics.define('fieldcase', { face: 'din', pen: 0.7,
  w: W, h: H, ink: 'rgba(245, 243, 236, 0.95)',
  body: P => P.plate(0, 0, W, 528, DARK, 'wrinkle', 1, 'cl-body') + P.plate(12, 14, W - 24, 324, STEEL, 'satin', 4, 'cl-raised') + P.plate(12, 344, W - 24, 172, STEEL, 'satin', 9, 'cl-raised') + grille(P, 24, 356, 150, 148) + grille(P, 962, 356, 150, 148) + P.plate(0, 536, W, 180, DARK, 'wrinkle', 6, 'cl-body') + P.plate(12, 548, W - 24, 156, STEEL, 'satin', 2, 'cl-raised')
    + P.screw(20, 22, 0) + P.screw(W - 20, 22, 1) + P.screw(20, 330, 2) + P.screw(W - 20, 330, 3) + P.screw(20, 556, 1) + P.screw(W - 20, 556, 2),
  print: P => ink.map(f => f(P)).join('') + cut.map(x => P.line(x, 26, x, 326)).join('') + [231, 305, 523, 594, 748, 886, 950].map(x => P.line(x, 354, x, 506)).join('') + P.word('FIELD CASE', 1180, 434, { size: 14, track: 0.16, wide: 1.1, face: 'stencil', pen: 2.4 }) + ['A CORD TAKES THE PLACE', 'OF WHAT IS IN THE BOX'].map((line,i) =>
    P.word(line, 1180, 450+i*12, { size: 6, track: 0.12, width: 120 })).join('') + P.word('BEND', 60, 694, { size: 4.8 }),
  controls: [...controls, ...(/** @type {Array<[string, string, number]>} */ ([['glide', 'GLIDE', 128], ['tune', 'TUNE', 178], ['interval', 'INTERVAL', 228]])).map(([k, label, x]) => ({ k, x, y: 612, r: 15, model: 'tall', cap: WHITE, label, w: 50 }))],
  jacks,
  wheels: [{ k: 'bend', x: 60, y: 622, back: true, name: 'pitch wheel' }],
  keys: { x: 276, y: 566, low: 36, high: 96 },
});
})(typeof window !== 'undefined' ? window : globalThis);
