// THE SYNTH BOOK'S MONOSYNTHS: six pages after those of ui/synthbook-pages.js, in the same form, each one of our own
// instruments (docs/CLONES.md) with the controls that make it what it is. What a control sets is in `wire`, as there.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const INK = '#141311', RED = '#d9381e', BLUE = '#1d6bff', GREEN = '#0b9e68', AMBER = '#e07a00', PLUM = '#7b2cbf', EDGE = [92, 422, 752];
/** @type {Record<string, string>} */
const LEGEND = {
  tune: 'synthbook-legend-tune', 'osc-2': 'synthbook-legend-osc-2', overdrive: 'synthbook-legend-overdrive',
  ring: 'synthbook-legend-ring', hpf: 'synthbook-legend-hpf', reso: 'synthbook-legend-reso', lpf: 'synthbook-legend-lpf',
  'env-mod': 'synthbook-legend-env-mod', decay: 'synthbook-legend-decay', noiz: 'synthbook-legend-noiz',
  saw: 'synthbook-legend-saw', square: 'synthbook-legend-square', sub: 'synthbook-legend-sub', pwm: 'synthbook-legend-pwm',
  cutoff: 'synthbook-legend-cutoff', 'two-down': 'synthbook-legend-two-down', octave: 'synthbook-legend-octave',
  battery: 'synthbook-legend-battery', 'freq-b': 'synthbook-legend-freq-b', env: 'synthbook-legend-env',
  'chain-ring': 'synthbook-legend-chain-ring', sync: 'synthbook-legend-sync', over: 'synthbook-legend-over',
  level: 'synthbook-legend-level', 'fm-index': 'synthbook-legend-fm-index', pitch: 'synthbook-legend-pitch',
  fall: 'synthbook-legend-fall',
};
/** @type {Record<string, string>} */
const MONO_SUB = { snapper: 'synthbook-snapper-subtitle', basement: 'synthbook-basement-subtitle', cricket: 'synthbook-cricket-subtitle', tandem: 'synthbook-tandem-subtitle', taproot: 'synthbook-taproot-subtitle', triphammer: 'synthbook-triphammer-subtitle' };
/** @type {Record<string, string>} */
const MONO_ABOUT = { snapper: 'synthbook-snapper-about', basement: 'synthbook-basement-about', cricket: 'synthbook-cricket-about', tandem: 'synthbook-tandem-about', taproot: 'synthbook-taproot-about', triphammer: 'synthbook-triphammer-about' };
/** @type {Record<string, string>} */
const MONO_BADGE = { snapper: 'synthbook-snapper-badge', basement: 'synthbook-basement-badge', cricket: 'synthbook-cricket-badge', tandem: 'synthbook-tandem-badge', taproot: 'synthbook-taproot-badge', triphammer: 'synthbook-triphammer-badge' };
/** @type {Record<string, string>} */
const MONO_BOX = {
  'snapper-1': 'synthbook-snapper-box-1', 'snapper-2': 'synthbook-snapper-box-2', 'snapper-3': 'synthbook-snapper-box-3',
  'basement-1': 'synthbook-basement-box-1', 'basement-2': 'synthbook-basement-box-2', 'basement-3': 'synthbook-basement-box-3',
  'cricket-1': 'synthbook-cricket-box-1', 'cricket-2': 'synthbook-cricket-box-2', 'cricket-3': 'synthbook-cricket-box-3',
  'tandem-1': 'synthbook-tandem-box-1', 'tandem-2': 'synthbook-tandem-box-2', 'tandem-3': 'synthbook-tandem-box-3',
  'taproot-1': 'synthbook-taproot-box-1', 'taproot-2': 'synthbook-taproot-box-2', 'taproot-3': 'synthbook-taproot-box-3',
  'triphammer-1': 'synthbook-triphammer-box-1', 'triphammer-2': 'synthbook-triphammer-box-2', 'triphammer-3': 'synthbook-triphammer-box-3',
};
/** @type {Record<string, string>} */
const MONO_NOTE = { snapper: 'synthbook-snapper-note', basement: 'synthbook-basement-note', cricket: 'synthbook-cricket-note', tandem: 'synthbook-tandem-note', taproot: 'synthbook-taproot-note', triphammer: 'synthbook-triphammer-note' };
/** @type {Record<string, string>} */
const MONO_WRONG = { snapper: 'synthbook-snapper-crossed-out', basement: 'synthbook-basement-crossed-out', cricket: 'synthbook-cricket-crossed-out', tandem: 'synthbook-tandem-crossed-out', taproot: 'synthbook-taproot-crossed-out', triphammer: 'synthbook-triphammer-crossed-out' };
/** @type {Record<string, string>} */
const MONO_RIGHT = { snapper: 'synthbook-snapper-instead', basement: 'synthbook-basement-instead', cricket: 'synthbook-cricket-instead', tandem: 'synthbook-tandem-instead', taproot: 'synthbook-taproot-instead', triphammer: 'synthbook-triphammer-instead' };
// a knob or a switch: its name on the page, which third it is in, its place there (0 to 2), its row, where it stands, its colour, what it says
const at = (box, col, row) => ({ x: EDGE[box] + 62 + 104 * col, y: row ? 326 : 208 });
const knob = (id, box, col, row, val, color, label, r = 23) => ({ id, ...at(box, col, row), r, val, color, get label() { return msg((Object.hasOwn(LEGEND, label) && LEGEND[label]) || 'synthbook-legend-tune'); } });
const rocker = (id, box, col, row, on, color, label) => ({ id, ...at(box, col, row), on, color, get label() { return msg((Object.hasOwn(LEGEND, label) && LEGEND[label]) || 'synthbook-legend-sync'); } });
/** page NUM: id, year, what of it, its three boxes' names, colour, and the drawing's own things */
const page = (num, id, year, accent, o, spec) => ({
  id, num, chapter: 'analog', title: id.toUpperCase(), year, get subtitle() { return msg((Object.hasOwn(MONO_SUB, id) && MONO_SUB[id]) || 'synthbook-snapper-subtitle'); }, rackPath: `spl/racks/${id}.spl`, mono: true, accent, get about() { return msg((Object.hasOwn(MONO_ABOUT, id) && MONO_ABOUT[id]) || 'synthbook-snapper-about'); },
  ...o, wire: Object.fromEntries(Object.entries(o.wire).map(([k, w]) => [k, `${id}.i_${w.replace(' ', '/v ')}`])), fixed: Object.fromEntries(Object.entries(o.fixed || {}).map(([k, v]) => [/\//.test(k) ? k : `${id}.i_${k}/v`, v])),
  spec: { seed: 326 + num, get badge() { return msg((Object.hasOwn(MONO_BADGE, id) && MONO_BADGE[id]) || 'synthbook-snapper-badge'); },
    boxes: EDGE.map((x, i) => ({ x, y: 114, w: 330, h: 352, get title() { const bk = `${id}-${i + 1}`; return msg((Object.hasOwn(MONO_BOX, bk) && MONO_BOX[bk]) || 'synthbook-snapper-box-1'); } })),
    whiteouts: [{ x: 124, y: 404, w: 260, h: 30, get text() { return msg((Object.hasOwn(MONO_NOTE, id) && MONO_NOTE[id]) || 'synthbook-snapper-note'); }, stroke: accent }],
    crossouts: [{ x: 452, y: 430, get wrong() { return msg((Object.hasOwn(MONO_WRONG, id) && MONO_WRONG[id]) || 'synthbook-snapper-crossed-out'); }, get right() { return msg((Object.hasOwn(MONO_RIGHT, id) && MONO_RIGHT[id]) || 'synthbook-snapper-instead'); }, rx: 600, ry: 428 }],
    keys: { x: 96, y: 536, w: 992, h: 174, low: o.low || 36, high: o.high || 60 }, ...spec } });

root.S88SynthbookMonos = () => [
  page(27, 'snapper', '1978', RED, {
    riff: [36, 36, 48, 36, 39, 43, 36, 46], bpm: 112, fixed: { 'patch/gain': 1, wave1: 1, wave2: 0, sustain: 0.3 },
    wire: { tune2: 'freq2 -12 12', level2: 'vol2 0 1', drive: 'drive 0 1', low: 'hp_cutoff 20 2000 log', lowPeak: 'hp_peak 0 1', cutoff: 'lp_cutoff 60 12000 log', res: 'lp_peak 0 1', env: 'lp_env 0 1', decay: 'decay 0.03 2 log', ring: 'ring 0 1' } }, {
    stains: [{ kind: 'coffee', x: 1010, y: 92, r: 40 }],
    knobs: [knob('tune2', 0, 0, 0, 0.5, INK, 'tune'), knob('level2', 0, 1, 0, 0.36, INK, 'osc-2'), knob('drive', 0, 2, 0, 0.62, AMBER, 'overdrive'), knob('ring', 0, 0, 1, 0, PLUM, 'ring'),
      knob('low', 1, 0, 0, 0.76, BLUE, 'hpf', 27), knob('lowPeak', 1, 0, 1, 0.62, BLUE, 'reso'), knob('cutoff', 1, 2, 0, 0.42, RED, 'lpf', 27), knob('res', 1, 2, 1, 0.74, RED, 'reso'),
      knob('env', 2, 0, 0, 0.45, GREEN, 'env-mod'), knob('decay', 2, 1, 0, 0.5, GREEN, 'decay')],
    plots: [{ kind: 'filter', x: 790, y: 296, w: 254, h: 100, color: RED, get label() { return msg('synthbook-snapper-plot'); } }] }),
  page(28, 'basement', '1982', BLUE, {
    riff: [36, 36, 48, 36, 43, 39, 46, 36], bpm: 120, fixed: { 'patch/gain': 2, sustain: 0.1 },
    wire: { saw: 'saw 0 1', pulse: 'pulse 0 1', sub: 'sub 0 1', noise: 'noise 0 1', down: 'sub_shape 0 1 int', cutoff: 'cutoff 60 9000 log', res: 'resonance 0 1', env: 'env 0 1', decay: 'decay 0.03 2 log', width: 'width 0 1' } }, {
    stains: [{ kind: 'tape', x: 94, y: 90, w: 56, h: 18, angle: -22 }],
    knobs: [knob('noise', 0, 0, 0, 0, INK, 'noiz'), knob('saw', 0, 1, 0, 0.75, AMBER, 'saw'), knob('pulse', 0, 2, 0, 0.7, GREEN, 'square'), knob('sub', 0, 0, 1, 0.9, BLUE, 'sub', 27), knob('width', 0, 1, 1, 0.3, GREEN, 'pwm'),
      knob('cutoff', 1, 0, 0, 0.36, RED, 'cutoff', 27), knob('res', 1, 1, 0, 0.5, RED, 'reso'), knob('env', 2, 0, 0, 0.5, PLUM, 'env-mod'), knob('decay', 2, 1, 0, 0.45, PLUM, 'decay')],
    rockers: [rocker('down', 0, 2, 1, false, BLUE, 'two-down')],
    plots: [{ kind: 'filter', x: 460, y: 296, w: 254, h: 100, color: BLUE, get label() { return msg('synthbook-basement-plot'); } }] }),
  page(29, 'cricket', '1978', GREEN, {
    riff: [48, 48, 60, 55, 48, 51, 58, 46], bpm: 116, low: 48, high: 72, fixed: { 'patch/gain': -7, vol1: 0.85 },
    wire: { file: 'foot1 0 4 int', tune2: 'freq2 -12 12', level2: 'vol2 0 1', noise: 'noise 0 1', cutoff: 'cutoff 80 9000 log', peak: 'peak 0 1', battery: 'battery 0 1', env: 'env 0 1', decay: 'decay1 0.03 2 log', pulse: 'wave1 0 1' } }, {
    stains: [{ kind: 'coffee', x: 170, y: 84, r: 36 }],
    knobs: [knob('file', 0, 0, 0, 0.5, GREEN, 'octave'), knob('tune2', 0, 1, 0, 0.5, INK, 'tune'), knob('level2', 0, 2, 0, 0.5, INK, 'osc-2'), knob('noise', 0, 0, 1, 0, INK, 'noiz'),
      knob('cutoff', 1, 0, 0, 0.4, AMBER, 'cutoff', 27), knob('peak', 1, 1, 0, 0.7, AMBER, 'reso'), knob('battery', 1, 2, 0, 0.25, RED, 'battery', 27), knob('env', 2, 0, 0, 0.35, PLUM, 'env-mod'), knob('decay', 2, 1, 0, 0.5, PLUM, 'decay')],
    rockers: [rocker('pulse', 0, 1, 1, false, GREEN, 'square')],
    plots: [{ kind: 'filter', x: 460, y: 296, w: 254, h: 100, color: GREEN, get label() { return msg('synthbook-cricket-plot'); } }] }),
  page(30, 'tandem', '1972', AMBER, {
    riff: [[48, 55], [48, 58], [44, 51], [46, 53]], beat: 4, bpm: 104, low: 48, high: 72, fixed: { 'patch/gain': 0, vol1: 0.7 },
    wire: { tune2: 'freq2 -24 24', level2: 'vol2 0 1', lock: 'lock 0 1', sweep: 'sync_env 0 1', ring: 'third 0 1', which: 'version 0 2 int', cutoff: 'cutoff 80 12000 log', res: 'resonance 0 1', env: 'env 0 1', decay: 'decay 0.03 3 log' } }, {
    stains: [{ kind: 'tape', x: 1040, y: 92, w: 56, h: 18, angle: 24 }],
    knobs: [knob('tune2', 0, 0, 0, 0.62, BLUE, 'freq-b'), knob('level2', 0, 1, 0, 0.7, BLUE, 'osc-2'), knob('ring', 0, 2, 0, 0, PLUM, 'ring'), knob('sweep', 0, 1, 1, 0.4, GREEN, 'env'),
      knob('which', 1, 0, 0, 0.5, AMBER, 'chain-ring'), knob('cutoff', 1, 1, 0, 0.44, RED, 'cutoff', 27), knob('res', 1, 2, 0, 0.5, RED, 'reso'), knob('env', 2, 0, 0, 0.4, PLUM, 'env-mod'), knob('decay', 2, 1, 0, 0.55, PLUM, 'decay')],
    rockers: [rocker('lock', 0, 0, 1, true, RED, 'sync')],
    plots: [{ kind: 'filter', x: 460, y: 296, w: 254, h: 100, color: AMBER, get label() { return msg('synthbook-tandem-plot'); } }] }),
  page(31, 'taproot', '2020', PLUM, {
    riff: [60, 60, 56, 58], beat: 8, bpm: 104, low: 48, high: 72, fixed: { 'patch/gain': 0, run: 0, root3_vol: 0, root4_vol: 0, loud_decay: 1.2, vol1: 0.7 },
    wire: { tree2: 'vol2 0 1', tune2: 'freq2 -12 12', root1: 'root1 1 15 int', deep1: 'root1_vol 0 1', root2: 'root2 1 15 int', deep2: 'root2_vol 0 1', cutoff: 'cutoff 80 9000 log', res: 'resonance 0 1', env: 'env 0 1', decay: 'filter_decay 0.03 2 log' } }, {
    stains: [{ kind: 'coffee', x: 960, y: 88, r: 42 }],
    knobs: [knob('tree2', 0, 0, 0, 0.7, GREEN, 'osc-2'), knob('tune2', 0, 1, 0, 0.5, GREEN, 'tune'), knob('root1', 1, 0, 0, 0.08, AMBER, 'over'), knob('deep1', 1, 0, 1, 0.8, AMBER, 'level'), knob('root2', 1, 1, 0, 0.16, BLUE, 'over'), knob('deep2', 1, 1, 1, 0.7, BLUE, 'level'),
      knob('cutoff', 2, 0, 0, 0.42, RED, 'cutoff', 27), knob('res', 2, 1, 0, 0.35, RED, 'reso'), knob('env', 0, 0, 1, 0.45, PLUM, 'env-mod'), knob('decay', 0, 1, 1, 0.5, PLUM, 'decay')],
    plots: [{ kind: 'filter', x: 790, y: 296, w: 254, h: 100, color: PLUM, get label() { return msg('synthbook-taproot-plot'); } }] }),
  page(32, 'triphammer', '2018', INK, {
    riff: [48, 48, 43, 50], beat: 4, bpm: 116, low: 36, high: 60, fixed: { 'patch/gain': 3, run: 0, noise: 0.05, vol1: 0.8, ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].flatMap(i => [['pitch' + i, 0], ['force' + i, 1]])) },
    wire: { tune2: 'freq2 -12 36', level2: 'vol2 0 1', bent: 'fm 0 1', noise: 'noise 0 0.6', drop: 'env1 0 1; triphammer.i_env2/v 0 1', fall: 'pitch_decay 0.01 0.6 log', cutoff: 'cutoff 80 9000 log', res: 'resonance 0 0.7', env: 'filter_env 0 1', decay: 'decay 0.05 2 log' } }, {
    stains: [{ kind: 'smudge', x: 960, y: 92, r: 30 }],
    knobs: [knob('tune2', 0, 0, 0, 0.55, BLUE, 'freq-b'), knob('level2', 0, 1, 0, 0.55, BLUE, 'osc-2'), knob('bent', 0, 2, 0, 0.8, PLUM, 'fm-index'), knob('noise', 0, 0, 1, 0.05, INK, 'noiz'), knob('drop', 1, 0, 0, 0.8, AMBER, 'pitch', 27), knob('fall', 1, 1, 0, 0.6, AMBER, 'fall'),
      knob('cutoff', 2, 0, 0, 0.78, RED, 'cutoff', 27), knob('res', 2, 1, 0, 0.1, RED, 'reso'), knob('env', 1, 0, 1, 0.4, GREEN, 'env-mod'), knob('decay', 1, 1, 1, 0.55, GREEN, 'decay')],
    plots: [{ kind: 'filter', x: 790, y: 296, w: 254, h: 100, color: INK, get label() { return msg('synthbook-triphammer-plot'); } }] }),
];
})(typeof window !== 'undefined' ? window : globalThis);
