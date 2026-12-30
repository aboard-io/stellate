// SYNTHBOOK PAGES — 37 Hand-Drawn Historical Synthesizers (1920–1990)
// Organized chronologically across 5 Chapters; compiled via S88Sketch.compilePage()
// with real native SPL rack paths running on s88_engine.
// Beside each drawing, what its controls set: wire { control: 'place lo hi curve' }, fixed, more(v), notes(v), and the effects the
// page brings (fx): the words are in ui/os/core/lab-synthbook.js, which reads them. A control with no line here does nothing, so
// there is none (tests/synthbook-real.test.mjs plays every one). riff: its notes, or chords, each `beat` steps long at `bpm`.
// Exports window.S88SynthbookPages = { CHAPTERS, PAGES }.
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;

const CHAPTERS = [
  { id: 'prehistory', num: 'I',   get title() { return msg('synthbook-chapter-prehistory'); }, years: '1920–1963' },
  { id: 'modular',    num: 'II',  get title() { return msg('synthbook-chapter-modular'); },    years: '1964–1971' },
  { id: 'analog',     num: 'III', get title() { return msg('synthbook-chapter-analog'); },     years: '1970–1985' },
  { id: 'digital',    num: 'IV',  get title() { return msg('synthbook-chapter-digital'); },    years: '1981–1988' },
  { id: 'sampling',   num: 'V',   get title() { return msg('synthbook-chapter-sampling'); },   years: '1963–1990' },
];

// a matrix of pins as wires: each crossing 0 or its own depth
const pinWires = (id, depth, rows, cols, place) => Object.fromEntries(Array.from({ length: rows * cols }, (_, i) => [1 + Math.floor(i / cols), 1 + i % cols]).map(([r, c]) => [`${id}.${r}.${c}`, `${place(r, c)} 0 ${depth(r, c)}`]));
const stepsOn = (v, id, n = 16) => Array.from({ length: n }, (_, k) => k).filter(k => v[`${id}.${k + 1}`]);
// the drum machine's rows: its name on the page, the pad that plays it in the kit, and its circuit's name (drum-machines.js)
const TR = [['bd', 0, 'KICK'], ['sd', 1, 'SNARE'], ['lt', 5, 'LOW TOM'], ['mt', 8, 'MID TOM'], ['ht', 9, 'HIGH TOM'], ['rs', 6, 'RIM'], ['cp', 2, 'CLAP'], ['cb', 7, 'COWBELL'], ['cy', 15, 'CYMBAL'], ['oh', 4, 'OPEN HAT'], ['ch', 3, 'CLOSED HAT']];
// what the twelve voices' rows move and its columns are, by the engine's own numbers (orrery_movers, orrery_moved in classics.spl), and how far
const MOVERS = [1, 2, 6, 7, 21], MOVED = [[2, 0.4], [3, 0.4], [4, 1], [10, 0.6], [11, 1], [9, 1], [14, 1], [13, -0.9]];
// a drawn wave's first LOOP of its 24 points as eleven harmonics, a sine and a cosine of each, about as loud whatever is drawn
const drawn = v => {
  const n = Math.max(3, Math.round(24 * (0.12 + 0.88 * v.loop))), x = Array.from({ length: n }, (_, i) => v['wave.' + (i + 1)] * 2 - 1), out = {}; let sum = 0;
  for (let k = 1; k <= 11; k++) for (const [q, f] of [['s', Math.sin], ['c', Math.cos]]) { const a = 2 * k <= n ? x.reduce((s, y, i) => s + y * f(2 * Math.PI * k * i / n), 0) * 2 / n : 0; sum += a * a; out[`wavebuffer.${q}${k}/amt`] = a; }
  const to = 0.75 / Math.max(0.25, Math.sqrt(sum)); for (const k in out) out[k] *= to; return out;
};

const kbStd = (low = 48, high = 72) => ({ x: 96, y: 536, w: 992, h: 174, low, high });

const PAGES = [
  // ================================================================ CHAPTER I — PREHISTORY
  {
    id: 'theremin', num: 1, chapter: 'prehistory', title: 'THEREMIN', year: '1920',
    subtitle: 'heterodyne dual-RF oscillators & aerial hand capacitance',
    rackPath: 'spl/racks/sb-theremin.spl', mono: true, accent: '#1d6bff',
    get about() { return msg('synthbook-theremin-about'); },
    riff: [64, 67, 71, 69, 64, 62, 64, 71], bpm: 92, drone: 64,
    fixed: { 'patch/gain': -0.5 },
    wire: { 'field.x': 'pitchrod.hand/v -1 1', 'field.y': 'volumeloop.hand/v 0 1', vibRate: 'vibrato.rate/hz 2 9 log', vibDepth: 'vibrato.depth/amt 0 0.12 sq', tone: 'valve.warm/x 0 1', vol: 'vca.lvl/amt 0 1.6 sq' },
    spec: {
      seed: 101, badge: 'CH. I · NO TOUCH',
      stains: [{ kind: 'coffee', x: 180, y: 62, r: 52 }, { kind: 'tape', x: 86, y: 92, w: 56, h: 18, angle: -34 }],
      woods: [{ x: 78, y: 112, w: 32, h: 356 }, { x: 1054, y: 112, w: 32, h: 356 }],
      boxes: [{ x: 110, y: 114, w: 944, h: 352, get title() { return msg('synthbook-theremin-box-heterodyne-cabinet'); } }],
      xys: [{ id: 'field', x: 158, y: 176, w: 468, h: 244, x0: 0.5, y0: 0.72, color: '#1d6bff', get label() { return msg('synthbook-legend-pitch-x-volume-y-drag-like'); } }],
      plots: [
        { kind: 'scope', x: 678, y: 176, w: 326, h: 102, color: '#1d6bff', get label() { return msg('synthbook-legend-heterodyne-beat-wave'); } },
        { kind: 'vu', x: 678, y: 316, w: 156, h: 86, get label() { return msg('synthbook-legend-signal'); } },
      ],
      knobs: [
        { id: 'vibRate', x: 888, y: 342, r: 22, val: 0.52, color: '#b8338a', get label() { return msg('synthbook-legend-vib-rate'); } },
        { id: 'vibDepth', x: 966, y: 342, r: 22, val: 0.36, color: '#b8338a', get label() { return msg('synthbook-legend-vib-depth'); } },
        { id: 'tone', x: 888, y: 422, r: 20, val: 0.62, color: '#e07a00', get label() { return msg('synthbook-legend-warmth'); } },
        { id: 'vol', x: 966, y: 422, r: 20, val: 0.76, color: '#141311', get label() { return msg('synthbook-legend-level'); } },
      ],
      wires: [
        { x1: 626, y1: 230, x2: 678, y2: 228, bus: 'osc1', color: '#1d6bff' },
        { x1: 626, y1: 358, x2: 678, y2: 358, bus: 'env', color: '#b8338a' },
      ],
      whiteouts: [{ x: 148, y: 492, w: 290, h: 32, get text() { return msg('synthbook-theremin-note-rf-beats-f1-f2-audible'); }, stroke: '#1d6bff' }],
      crossouts: [{ x: 520, y: 516, get wrong() { return msg('synthbook-theremin-crossed-out'); }, get right() { return msg('synthbook-theremin-instead'); }, rx: 675, ry: 514 }],
      notes: [
        { get text() { return msg('synthbook-theremin-note-vertical-rod-pitch-antenna'); }, x: 162, y: 164, color: '#1d6bff', arrow: [354, 160, 410, 152, 464, 182] },
        { get text() { return msg('synthbook-theremin-note-left-loop-volume-down-loud'); }, x: 678, y: 454, color: '#9e2411', size: 9.0 },
      ],
      keys: { x: 140, y: 552, w: 912, h: 120, low: 52, high: 76 },
    },
  },
  {
    id: 'ondes', num: 2, chapter: 'prehistory', title: 'RING AND RIBBON', year: '1928',
    subtitle: 'pull-ring ribbon, touche d’intensite & resonant diffuseurs',
    rackPath: 'spl/racks/sb-ondes.spl', mono: true, accent: '#b8338a',
    get about() { return msg('synthbook-ondes-about'); },
    riff: [60, 63, 67, 62, 60, 58, 60, 67], bpm: 84, fx: ['VERBLAB'], fixed: { 'fx0/p4': 55, 'patch/gain': 2.2, 'fx0/mix': 38 },
    wire: { spPrincipal: 'diffuseurs.principal/amt 0 0.8', spPalme: 'diffuseurs.palme/amt 0 0.16', spMetal: 'diffuseurs.metal/amt 0 2.8', spReson: 'fx0/on 0 1', touche: 'touche.press/v 0 1', cutoff: 'timbre.cut/b 0.8 40 log', vib: 'vibrato.depth/amt 0 0.04 sq', vol: 'level.g/amt 0 1.6 sq', ring: 'ribbon.at/v 0 2.583333' },
    spec: {
      seed: 102, badge: 'CH. I · RIBBON',
      stains: [{ kind: 'tape', x: 1018, y: 92, w: 58, h: 18, angle: 28 }, { kind: 'smudge', x: 220, y: 446, rx: 54, ry: 18 }],
      woods: [{ x: 76, y: 112, w: 30, h: 356 }, { x: 1058, y: 112, w: 30, h: 356 }],
      boxes: [
        { x: 106, y: 114, w: 454, h: 352, get title() { return msg('synthbook-ondes-box-diffuseur-speakers'); } },
        { x: 560, y: 114, w: 498, h: 352, get title() { return msg('synthbook-ondes-box-touche-timbre'); } },
      ],
      plots: [
        { kind: 'scope', x: 146, y: 166, w: 374, h: 116, color: '#b8338a', get label() { return msg('synthbook-legend-palme-metallique-resonance'); } },
        { kind: 'filter', x: 604, y: 166, w: 410, h: 112, color: '#c81d4e', get label() { return msg('synthbook-legend-formant-contour'); } },
      ],
      rockers: [
        { id: 'spPrincipal', x: 184, y: 344, on: true, color: '#1d6bff', get label() { return msg('synthbook-legend-principal'); } },
        { id: 'spPalme', x: 286, y: 344, on: true, color: '#e07a00', get label() { return msg('synthbook-legend-palme'); } },
        { id: 'spMetal', x: 388, y: 344, on: false, color: '#b8338a', get label() { return msg('synthbook-legend-metal'); } },
        { id: 'spReson', x: 490, y: 344, on: true, color: '#0b9e68', get label() { return msg('synthbook-legend-reson'); } },
      ],
      knobs: [
        { id: 'touche', x: 644, y: 362, r: 26, val: 0.72, color: '#b8338a', get label() { return msg('synthbook-legend-touche'); } },
        { id: 'cutoff', x: 748, y: 362, r: 24, val: 0.62, color: '#c81d4e', get label() { return msg('synthbook-legend-timbre'); } },
        { id: 'vib', x: 852, y: 362, r: 22, val: 0.44, color: '#7b2cbf', get label() { return msg('synthbook-legend-vibrato'); } },
        { id: 'vol', x: 956, y: 362, r: 24, val: 0.78, color: '#141311', get label() { return msg('synthbook-legend-level'); } },
      ],
      ribbon: { id: 'ring', x: 110, y: 500, w: 944, h: 48, low: 48, high: 79 },
      keys: { x: 110, y: 578, w: 944, h: 122, low: 48, high: 72 },
      whiteouts: [{ x: 152, y: 406, w: 320, h: 32, get text() { return msg('synthbook-ondes-note-12-tuned-strings-in-the-palme'); }, stroke: '#b8338a' }],
      crossouts: [{ x: 610, y: 432, get wrong() { return msg('synthbook-ondes-crossed-out'); }, get right() { return msg('synthbook-ondes-instead'); }, rx: 760, ry: 430 }],
    },
  },
  {
    id: 'tonewheel', num: 3, chapter: 'prehistory', title: 'TONEWHEEL ORGAN', year: '1935',
    subtitle: '91 spinning steel discs, 9 harmonic drawbars & rotary horn',
    rackPath: 'spl/racks/sb-tonewheel.spl', accent: '#e07a00',
    get about() { return msg('synthbook-tonewheel-about'); },
    riff: [[48, 55, 64], [48, 57, 65], [46, 53, 62], [48, 55, 60]], beat: 8, bpm: 126, fx: ['MODLAB'],
    fixed: { 'fx0/p9': 58, 'fx0/p16': 0, 'fx0/mix': 65, 'patch/gain': -6.0 },
    wire: { ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => ['db' + i, `drawbars.bar${i + 1}/depth 0 1 sq`])), percOn: 'percussion.level/amt 0 0.6', perc3rd: 'percussion.tone/hz 2 2.9966', rotFast: 'fx0/p11 25 68', drive: 'fx0/p1 12 45; preamp.tube/drive 0.5 9 log; preamp.back/amt 1.15 0.5', click: 'keyclick.level/amt 0 2 sq', vol: 'swell.lvl/amt 0 1.6 sq' },
    spec: {
      seed: 103, badge: 'CH. I · ADDITIVE',
      stains: [{ kind: 'coffee', x: 960, y: 78, r: 44 }],
      woods: [{ x: 76, y: 112, w: 34, h: 356 }, { x: 1054, y: 112, w: 34, h: 356 }],
      boxes: [
        { x: 110, y: 114, w: 584, h: 352, get title() { return msg('synthbook-tonewheel-box-harmonic-drawbars-pull-down'); } },
        { x: 694, y: 114, w: 360, h: 352, get title() { return msg('synthbook-tonewheel-box-rotary-percussion'); } },
      ],
      sliders: ["16'", "5⅓'", "8'", "4'", "2⅔'", "2'", "1⅗'", "1⅓'", "1'"].map((lbl, i) => ({
        id: 'db' + i, x: 158 + i * 58, y: 174, h: 204, drawbar: true,
        val: [0.78, 0.42, 0.92, 0.64, 0.25, 0.48, 0.14, 0.18, 0.32][i],
        color: i === 0 || i === 1 ? '#6e3d21' : (i === 2 || i === 3 || i === 5 || i === 8 ? '#f4f1ea' : '#231f1b'),
        label: lbl,
      })),
      plots: [
        { kind: 'scope', x: 734, y: 170, w: 280, h: 98, color: '#e07a00', get label() { return msg('synthbook-legend-drawbar-sum-wave'); } },
      ],
      rockers: [
        { id: 'percOn', x: 768, y: 318, on: true, color: '#e07a00', get label() { return msg('synthbook-legend-perc'); } },
        { id: 'perc3rd', x: 856, y: 318, on: true, color: '#1d6bff', get label() { return msg('synthbook-legend-3rd'); } },
        { id: 'rotFast', x: 944, y: 318, on: false, color: '#d9381e', get label() { return msg('synthbook-legend-fast'); } },
      ],
      knobs: [
        { id: 'drive', x: 778, y: 404, r: 22, val: 0.42, color: '#d9381e', get label() { return msg('synthbook-legend-overdrive'); } },
        { id: 'click', x: 874, y: 404, r: 22, val: 0.54, color: '#e07a00', get label() { return msg('synthbook-legend-click'); } },
        { id: 'vol', x: 970, y: 404, r: 22, val: 0.78, color: '#141311', get label() { return msg('synthbook-legend-master'); } },
      ],
      whiteouts: [{ x: 140, y: 422, w: 320, h: 28, get text() { return msg('synthbook-tonewheel-note-888000000-jimmy-smith-recipe'); }, stroke: '#6e3d21' }],
      crossouts: [{ x: 486, y: 444, get wrong() { return msg('synthbook-tonewheel-crossed-out'); }, get right() { return msg('synthbook-tonewheel-instead'); }, rx: 560, ry: 442 }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'radiophonic', num: 4, chapter: 'prehistory', title: 'RADIOPHONIC BENCH', year: '1958',
    subtitle: 'twin test oscillators, ring modulator & spliced tape loops',
    rackPath: 'spl/racks/sb-radiophonic.spl', accent: '#0b9e68',
    get about() { return msg('synthbook-radiophonic-about'); },
    riff: [57, 64, 60, 52, 57, 63, 64, 57], bpm: 100, fx: ['DELAYLAB', 'VERBLAB'], fixed: { 'fx0/p5': 50, 'fx1/p4': 55, 'fx0/mix': 42, 'fx0/p1': 48, 'patch/gain': 2.6 },
    wire: { oscA: 'gena.osc/hz 0.5 2 log', oscB: 'genb.osc/hz 0.5 8 log', ringAmt: 'ringmodulator.depth/x 0 1', shift: 'shifter.by/v 0 400 sq', tapeSpd: 'fx0/p0 95 8', spring: 'fx1/mix 0 85' },
    spec: {
      seed: 104, badge: 'CH. I · TAPE LAB',
      stains: [{ kind: 'coffee', x: 320, y: 120, r: 46 }, { kind: 'tape', x: 90, y: 88, w: 58, h: 18, angle: -22 }],
      boxes: [
        { x: 92, y: 112, w: 300, h: 354, get title() { return msg('synthbook-radiophonic-box-test-oscillators'); } },
        { x: 416, y: 112, w: 300, h: 354, get title() { return msg('synthbook-radiophonic-box-ring-modulator'); } },
        { x: 740, y: 112, w: 336, h: 354, get title() { return msg('synthbook-radiophonic-box-tape-loop-tank'); } },
      ],
      knobs: [
        { id: 'oscA', x: 174, y: 224, r: 34, val: 0.5, color: '#1d6bff', get label() { return msg('synthbook-legend-gen-a'); } },
        { id: 'oscB', x: 310, y: 224, r: 34, val: 0.4, color: '#0b9e68', get label() { return msg('synthbook-legend-gen-b'); } },
        { id: 'ringAmt', x: 566, y: 238, r: 36, val: 0.58, color: '#d9381e', get label() { return msg('synthbook-legend-ring-depth'); } },
        { id: 'shift', x: 566, y: 366, r: 24, val: 0.2, color: '#e07a00', get label() { return msg('synthbook-legend-shift'); } },
        { id: 'tapeSpd', x: 834, y: 356, r: 24, val: 0.52, color: '#0b9e68', get label() { return msg('synthbook-legend-varispeed'); } },
        { id: 'spring', x: 976, y: 356, r: 24, val: 0.62, color: '#7b2cbf', get label() { return msg('synthbook-legend-spring'); } },
      ],
      plots: [
        { kind: 'tapemeter', x: 774, y: 172, w: 268, h: 78, color: '#0b9e68', get label() { return msg('synthbook-legend-spliced-1-4-loop'); } },
        { kind: 'scope', x: 132, y: 332, w: 220, h: 86, color: '#0b9e68', get label() { return msg('synthbook-legend-sum-diff-sidebands'); } },
      ],
      wires: [
        { x1: 392, y1: 226, x2: 416, y2: 238, bus: 'osc1', color: '#1d6bff' },
        { x1: 716, y1: 238, x2: 740, y2: 212, bus: 'osc2', color: '#d9381e' },
      ],
      whiteouts: [{ x: 438, y: 422, w: 254, h: 28, get text() { return msg('synthbook-radiophonic-note-sidebands-a-b-and-a-b'); }, stroke: '#9e2411' }],
      crossouts: [{ x: 770, y: 436, get wrong() { return msg('synthbook-radiophonic-crossed-out'); }, get right() { return msg('synthbook-radiophonic-instead'); }, rx: 890, ry: 434 }],
      keys: kbStd(45, 69),
    },
  },

  // ================================================================ CHAPTER II — MODULAR
  {
    id: 'modular3', num: 5, chapter: 'modular', title: '3 OSCILLATOR MODULAR', year: '1964',
    subtitle: '3 oscillators, ladder filter, envelopes & 8-step sequencer',
    rackPath: 'spl/racks/sb-modular3.spl', mono: true, accent: '#1d6bff',
    get about() { return msg('synthbook-modular3-about'); },
    riff: [36, 48, 39, 46, 36, 43, 41, 34],
    fixed: { 'patch/gain': 3.8 },
    wire: { osc1: '921bosc1.fine/v -2 2', osc2: '921bosc2.fine/v -2 2', osc3: '921bosc3.fine/v -2 2', mix: 'cp3output.g/amt 0 1.7 sq', cutoff: '904alowpass.cut/b 0.6 50 log', regen: '904alowpass.ladder/res 0 1.05', atk: '911envelope.a/v 1 1500 log', dec: '911envelope.d/v 20 4000 log', sus: '911envelope.s/v 0 1', rate: 'song/bpm 60 180' },
    // the 960: eight steps, an eighth each, the row's own pitches where a step is lit
    notes: v => stepsOn(v, 's960', 8).map(k => ({ s: k * 2, n: [36, 48, 39, 46, 36, 43, 41, 34][k], l: 1.6, v: 100 })),
    spec: {
      seed: 201, badge: 'CH. II · EAST COAST',
      stains: [{ kind: 'tape', x: 86, y: 92, w: 62, h: 18, angle: -24 }, { kind: 'smudge', x: 860, y: 420, rx: 64, ry: 22 }],
      boxes: [
        { x: 92, y: 112, w: 300, h: 356, get title() { return msg('synthbook-modular3-box-921b-oscillators'); } },
        { x: 416, y: 112, w: 300, h: 356, get title() { return msg('synthbook-modular3-box-904a-ladder-filter'); } },
        { x: 740, y: 112, w: 336, h: 356, get title() { return msg('synthbook-modular3-box-911-envs-960-seq'); } },
      ],
      knobs: [
        { id: 'osc1', x: 168, y: 206, r: 24, val: 0.5, color: '#1d6bff', get label() { return msg('synthbook-legend-osc-1'); } },
        { id: 'osc2', x: 246, y: 206, r: 24, val: 0.502, color: '#0b9e68', get label() { return msg('synthbook-legend-osc-2'); } },
        { id: 'osc3', x: 324, y: 206, r: 24, val: 0.25, color: '#e07a00', get label() { return msg('synthbook-legend-osc-3'); } },
        { id: 'mix', x: 246, y: 318, r: 26, val: 0.78, color: '#141311', get label() { return msg('synthbook-legend-mix'); } },
        { id: 'cutoff', x: 492, y: 318, r: 30, val: 0.44, color: '#c81d4e', get label() { return msg('synthbook-legend-cutoff'); } },
        { id: 'regen', x: 628, y: 318, r: 26, val: 0.56, color: '#c81d4e', get label() { return msg('synthbook-legend-regen'); } },
        { id: 'atk', x: 786, y: 224, r: 20, val: 0.12, color: '#7b2cbf', get label() { return msg('synthbook-legend-atk'); } },
        { id: 'dec', x: 864, y: 224, r: 20, val: 0.56, color: '#7b2cbf', get label() { return msg('synthbook-legend-dec'); } },
        { id: 'sus', x: 942, y: 224, r: 20, val: 0.26, color: '#7b2cbf', get label() { return msg('synthbook-legend-sus'); } },
        { id: 'rate', x: 1024, y: 224, r: 20, val: 0.45, color: '#e07a00', get label() { return msg('synthbook-legend-960-rate'); } },
      ],
      plots: [
        { kind: 'envelope', x: 766, y: 270, w: 288, h: 60, color: '#7b2cbf' },
        { kind: 'filter', x: 446, y: 162, w: 240, h: 102, color: '#c81d4e', get label() { return msg('synthbook-legend-904a-24db-slope'); } },
      ],
      steps: [{ id: 's960', x: 766, y: 344, w: 288, h: 36, count: 8, color: '#e07a00', get label() { return msg('synthbook-legend-steps'); }, def: [1, 0, 1, 0, 1, 1, 0, 1] }],
      wires: [
        { x1: 392, y1: 318, x2: 416, y2: 214, bus: 'osc1', color: '#1d6bff' },
        { x1: 716, y1: 214, x2: 740, y2: 224, bus: 'filter', color: '#c81d4e' },
      ],
      whiteouts: [{ x: 438, y: 406, w: 254, h: 30, get text() { return msg('synthbook-modular3-note-4-matched-transistors'); }, stroke: '#c81d4e' }],
      crossouts: [{ x: 112, y: 428, get wrong() { return msg('synthbook-modular3-crossed-out'); }, get right() { return msg('synthbook-modular3-instead'); }, rx: 224, ry: 426 }],
      keys: kbStd(36, 60),
    },
  },
  {
    id: 'west-distributor', num: 6, chapter: 'modular', title: 'WEST DISTRIBUTOR', year: '1966',
    subtitle: 'dual 12-input mixer, 4x5 spatial matrix & quad voltage source',
    rackPath: 'spl/racks/west-distributor.spl', accent: '#1d6bff',
    customMount: 'west-distributor',
    get about() { return msg('synthbook-west-distributor-about'); },
  },
  {
    id: 'pinmatrix', num: 7, chapter: 'modular', title: 'PIN MATRIX SYNTH', year: '1969',
    subtitle: '3 oscs, ring mod, trapezoid env, joystick & 8x8 patch pin grid',
    rackPath: 'spl/racks/sb-pinmatrix.spl', mono: true, accent: '#d9381e',
    get about() { return msg('synthbook-pinmatrix-about'); },
    riff: [48, 55, 62, 51, 58, 50, 48, 60], bpm: 96,
    fixed: { 'patch/gain': 1.5 },
    wire: { osc1: 'osc1.fine/v -2 2', osc2: 'osc2.fine/v -2 2', osc3: 'osc3.fine/v -7 1', ring: 'ringmod.level/amt 0 2.4', cutoff: 'filter.cut/b 0.6 50 log', res: 'filter.ladder/res 0 1.1', trap: 'trapezoid.d/v 40 4000 log', 'joy.x': 'joystick.x/v -1 1', 'joy.y': 'joystick.y/v -1 1',
      // (noise is soft, and the third oscillator slow: each is pushed further)
      ...pinWires('pins', (r, c) => +([0.6, 0.8, 0.8, 0.5, 0.5, 0.35, 1.2, 0.8][c - 1] * (r === 4 && c > 4 ? 3 : 1)).toFixed(3), 8, 8, (r, c) => `matrix.r${r}c${c}/b`) },
    spec: {
      seed: 203, badge: 'CH. II · PIN MATRIX',
      stains: [{ kind: 'coffee', x: 964, y: 80, r: 42 }],
      woods: [{ x: 76, y: 112, w: 28, h: 358 }, { x: 1060, y: 112, w: 28, h: 358 }],
      boxes: [
        { x: 104, y: 114, w: 392, h: 354, get title() { return msg('synthbook-pinmatrix-box-oscs-ring-trapezoid'); } },
        { x: 516, y: 114, w: 300, h: 354, get title() { return msg('synthbook-pinmatrix-box-patch-pin-matrix'); } },
        { x: 836, y: 114, w: 224, h: 354, get title() { return msg('synthbook-pinmatrix-box-xy-joystick'); } },
      ],
      knobs: [
        { id: 'osc1', x: 168, y: 204, r: 22, val: 0.5, color: '#1d6bff', get label() { return msg('synthbook-legend-osc-1'); } },
        { id: 'osc2', x: 262, y: 204, r: 22, val: 0.502, color: '#0b9e68', get label() { return msg('synthbook-legend-osc-2'); } },
        { id: 'osc3', x: 356, y: 204, r: 22, val: 0.25, color: '#e07a00', get label() { return msg('synthbook-legend-osc-3'); } },
        { id: 'ring', x: 444, y: 204, r: 20, val: 0.48, color: '#b8338a', get label() { return msg('synthbook-legend-ring'); } },
        { id: 'cutoff', x: 192, y: 318, r: 24, val: 0.56, color: '#c81d4e', get label() { return msg('synthbook-legend-filter'); } },
        { id: 'res', x: 300, y: 318, r: 24, val: 0.64, color: '#c81d4e', get label() { return msg('synthbook-legend-resp'); } },
        { id: 'trap', x: 412, y: 318, r: 24, val: 0.46, color: '#7b2cbf', get label() { return msg('synthbook-legend-trap'); } },
      ],
      matrices: [{
        id: 'pins', x: 560, y: 174, w: 232, h: 232, rows: 8, cols: 8, color: '#d9381e',
        rowLabels: ['O1', 'O2', 'O3', 'NZ', 'RM', 'TR', 'JX', 'JY'],
        colLabels: ['FL', 'RA', 'RB', 'OUT', 'O1', 'O2', 'O3', 'CUT'],
        def: [[1, 1], [2, 1], [1, 2], [3, 3], [5, 4], [6, 8], [7, 8], [8, 6]],
      }],
      xys: [{ id: 'joy', x: 862, y: 178, w: 172, h: 172, x0: 0.5, y0: 0.5, color: '#d9381e', get label() { return msg('synthbook-legend-joystick'); } }],
      plots: [{ kind: 'scope', x: 134, y: 388, w: 328, h: 60, color: '#d9381e' }],
      whiteouts: [{ x: 538, y: 422, w: 256, h: 28, get text() { return msg('synthbook-pinmatrix-note-no-patch-cords-just-pins'); }, stroke: '#d9381e' }],
      crossouts: [{ x: 856, y: 432, get wrong() { return msg('synthbook-pinmatrix-crossed-out'); }, get right() { return msg('synthbook-pinmatrix-instead'); }, rx: 938, ry: 430 }],
      keys: kbStd(45, 69),
    },
  },
  {
    id: 'fieldcase', num: 8, chapter: 'modular', title: 'FIELD CASE', year: '1971',
    subtitle: 'semi-modular sliders, normalled arrows & spring reverb',
    rackPath: 'spl/racks/field-case.spl', mono: true, accent: '#0b9e68',
    get about() { return msg('synthbook-fieldcase-about'); },
    riff: [40, 47, 52, 43, 45, 52, 40, 55], bpm: 104, fixed: { 'patch/gain': 12.2, 'fieldcase.i_vcf_env/v': 0.42 },
    wire: { v1: 'fieldcase.i_vcf_square/v 0 1', v2: 'fieldcase.i_vcf_pulse/v 0 1', v3: 'fieldcase.i_vcf_saw/v 0 1', nz: 'fieldcase.i_vcf_noise/v 0 1', cut: 'fieldcase.i_cutoff/v 20 12000 log', res: 'fieldcase.i_resonance/v 0 1', atk: 'fieldcase.i_attack/v 0.001 2 log; fieldcase.i_rise/v 0.001 2 log', rel: 'fieldcase.i_let_go/v 0.01 8 log; fieldcase.i_fall/v 0.01 8 log', spr: 'fieldcase.i_spring_l/v 0 0.8; fieldcase.i_spring_r/v 0 0.8' },
    spec: {
      seed: 204, badge: 'CH. II · SEMI-MOD',
      stains: [{ kind: 'tape', x: 998, y: 92, w: 60, h: 18, angle: 26 }],
      boxes: [
        { x: 92, y: 112, w: 320, h: 356, get title() { return msg('synthbook-fieldcase-box-vco-1-2-3'); } },
        { x: 430, y: 112, w: 296, h: 356, get title() { return msg('synthbook-fieldcase-box-vcf-ar-adsr'); } },
        { x: 744, y: 112, w: 332, h: 356, get title() { return msg('synthbook-fieldcase-box-spring-spkr'); } },
      ],
      sliders: [
        { id: 'v1', x: 138, y: 180, h: 162, val: 0.72, color: '#1d6bff', get label() { return msg('synthbook-legend-vco1'); } },
        { id: 'v2', x: 202, y: 180, h: 162, val: 0.64, color: '#0b9e68', get label() { return msg('synthbook-legend-vco2'); } },
        { id: 'v3', x: 266, y: 180, h: 162, val: 0.36, color: '#e07a00', get label() { return msg('synthbook-legend-vco3'); } },
        { id: 'nz', x: 330, y: 180, h: 162, val: 0.14, color: '#78716c', get label() { return msg('synthbook-legend-noiz'); } },
        { id: 'cut', x: 478, y: 180, h: 162, val: 0.52, color: '#c81d4e', get label() { return msg('synthbook-legend-cut'); } },
        { id: 'res', x: 542, y: 180, h: 162, val: 0.44, color: '#c81d4e', get label() { return msg('synthbook-legend-res'); } },
        { id: 'atk', x: 606, y: 180, h: 162, val: 0.08, color: '#7b2cbf', get label() { return msg('synthbook-legend-atk'); } },
        { id: 'rel', x: 670, y: 180, h: 162, val: 0.58, color: '#7b2cbf', get label() { return msg('synthbook-legend-rel'); } },
        { id: 'spr', x: 806, y: 180, h: 162, val: 0.46, color: '#0b9e68', get label() { return msg('synthbook-legend-spr'); } },
      ],
      plots: [{ kind: 'scope', x: 866, y: 192, w: 186, h: 96, color: '#0b9e68', get label() { return msg('synthbook-legend-monitor'); } }],
      wires: [
        { x1: 138, y1: 374, x2: 478, y2: 374, dashed: true, bus: 'osc1', color: '#1d6bff' },
        { x1: 478, y1: 392, x2: 806, y2: 392, dashed: true, bus: 'filter', color: '#0b9e68' },
      ],
      whiteouts: [{ x: 768, y: 406, w: 280, h: 30, get text() { return msg('synthbook-fieldcase-note-normalling-dotted-arrows'); }, stroke: '#0b9e68' }],
      crossouts: [{ x: 118, y: 432, get wrong() { return msg('synthbook-fieldcase-crossed-out'); }, get right() { return msg('synthbook-fieldcase-instead'); }, rx: 278, ry: 430 }],
      keys: kbStd(40, 64),
    },
  },

  // ================================================================ CHAPTER III — ANALOG
  {
    id: 'mono3', num: 9, chapter: 'analog', title: '3 OSCILLATOR MONO', year: '1970',
    subtitle: '3 oscillators, 24dB ladder & red phones->ext-in overload loop',
    rackPath: 'spl/racks/mono3.spl', accent: '#d9381e',
    customMount: 'mono3',
    get about() { return msg('synthbook-mono3-about'); },
  },
  {
    id: 'ensemble', num: 10, chapter: 'analog', title: 'STRING ENSEMBLE', year: '1974',
    subtitle: 'divide-down octave ranks & triple-BBD ensemble shimmer',
    rackPath: 'spl/racks/sb-ensemble.spl', accent: '#7b2cbf',
    get about() { return msg('synthbook-ensemble-about'); },
    riff: [[57, 60, 64, 69], [53, 57, 60, 65], [55, 60, 64, 67], [55, 59, 62, 67]], beat: 8, bpm: 92, held: 0.97, fx: ['MODLAB'],
    fixed: { 'patch/gain': -5.3 },
    wire: { ...Object.fromEntries(['violin', 'viola', 'cello', 'brass', 'horn'].map(k => [k, `stops.${k}/amt 0 1`])), swell: 'crescendo.a/v 8 2500 log', sus: 'crescendo.r/v 30 5000 log', mod: 'fx0/mix 0 100; fx0/p1 0 100', vol: 'vca.lvl/amt 0 1.6 sq' },
    spec: {
      seed: 301, badge: 'CH. III · ENSEMBLE',
      stains: [{ kind: 'coffee', x: 162, y: 430, r: 44 }],
      woods: [{ x: 76, y: 112, w: 30, h: 356 }, { x: 1058, y: 112, w: 30, h: 356 }],
      boxes: [
        { x: 106, y: 114, w: 586, h: 352, get title() { return msg('synthbook-ensemble-box-divide-down-stops'); } },
        { x: 692, y: 114, w: 366, h: 352, get title() { return msg('synthbook-ensemble-box-triple-bbd-chorus'); } },
      ],
      rockers: [
        { id: 'violin', x: 184, y: 242, on: true, color: '#7b2cbf', get label() { return msg('synthbook-legend-violin'); } },
        { id: 'viola', x: 288, y: 242, on: true, color: '#1d6bff', get label() { return msg('synthbook-legend-viola'); } },
        { id: 'cello', x: 392, y: 242, on: true, color: '#0b9e68', get label() { return msg('synthbook-legend-cello'); } },
        { id: 'brass', x: 496, y: 242, on: false, color: '#e07a00', get label() { return msg('synthbook-legend-brass'); } },
        { id: 'horn', x: 600, y: 242, on: false, color: '#d9381e', get label() { return msg('synthbook-legend-horn'); } },
      ],
      sliders: [
        { id: 'swell', x: 196, y: 312, h: 112, val: 0.42, color: '#7b2cbf', get label() { return msg('synthbook-legend-cresc'); } },
        { id: 'sus', x: 316, y: 312, h: 112, val: 0.72, color: '#7b2cbf', get label() { return msg('synthbook-legend-sustain'); } },
        { id: 'mod', x: 436, y: 312, h: 112, val: 0.6, color: '#b8338a', get label() { return msg('synthbook-legend-ensemble'); } },
        { id: 'vol', x: 556, y: 312, h: 112, val: 0.78, color: '#141311', get label() { return msg('synthbook-legend-level'); } },
      ],
      plots: [{ kind: 'scope', x: 734, y: 176, w: 282, h: 122, color: '#7b2cbf', get label() { return msg('synthbook-legend-3-phase-bbd-shimmer'); } }],
      whiteouts: [{ x: 736, y: 344, w: 276, h: 32, get text() { return msg('synthbook-ensemble-note-3-detuned-lfo-delay-lines'); }, stroke: '#7b2cbf' }],
      crossouts: [{ x: 738, y: 416, get wrong() { return msg('synthbook-ensemble-crossed-out'); }, get right() { return msg('synthbook-ensemble-instead'); }, rx: 820, ry: 414 }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'polymod', num: 11, chapter: 'analog', title: '5 VOICE POLY-MOD', year: '1978',
    subtitle: 'five voices, poly-mod matrix & microprocessor patch memory',
    rackPath: 'spl/racks/quintet.spl', accent: '#1d6bff',
    get about() { return msg('synthbook-polymod-about'); },
    riff: [[48, 55, 64, 71], [45, 52, 60, 67], [41, 57, 60, 64], [43, 55, 59, 62]], beat: 8, bpm: 100, fixed: { 'patch/gain': 2.1, 'quintet.i_pulse_a/v': 1, 'quintet.i_env_amount/v': 0.4 },
    wire: { fEnv: 'quintet.i_poly_env/v 0 1', oscB: 'quintet.i_poly_b/v 0 1 sq', freqA: 'quintet.i_freq_a/v 0 48 int', freqB: 'quintet.i_freq_b/v 0 48 int', cutoff: 'quintet.i_cutoff/v 30 14000 log', res: 'quintet.i_resonance/v 0 1',
      pmFreq: 'quintet.i_poly_freq_a/v 0 1', pmPw: 'quintet.i_poly_width_a/v 0 1', pmFlt: 'quintet.i_poly_filter/v 0 1', unison: 'quintet.i_unison/v 0 1; track/mode 0 1' },
    spec: {
      seed: 302, badge: 'CH. III · 5-VOICE POLY',
      stains: [{ kind: 'tape', x: 96, y: 92, w: 56, h: 18, angle: -26 }],
      woods: [{ x: 76, y: 112, w: 34, h: 356 }, { x: 1054, y: 112, w: 34, h: 356 }],
      boxes: [
        { x: 110, y: 114, w: 274, h: 352, get title() { return msg('synthbook-polymod-box-poly-mod'); } },
        { x: 384, y: 114, w: 332, h: 352, get title() { return msg('synthbook-polymod-box-osc-a-b'); } },
        { x: 716, y: 114, w: 338, h: 352, get title() { return msg('synthbook-polymod-box-filter-envs'); } },
      ],
      knobs: [
        { id: 'fEnv', x: 184, y: 214, r: 22, val: 0.42, color: '#b8338a', get label() { return msg('synthbook-legend-filt-env'); } },
        { id: 'oscB', x: 298, y: 214, r: 22, val: 0.28, color: '#e07a00', get label() { return msg('synthbook-legend-osc-b'); } },
        { id: 'freqA', x: 468, y: 214, r: 22, val: 0.5, color: '#1d6bff', get label() { return msg('synthbook-legend-freq-a'); } },
        { id: 'freqB', x: 618, y: 214, r: 22, val: 0.5, color: '#0b9e68', get label() { return msg('synthbook-legend-freq-b'); } },
        { id: 'cutoff', x: 800, y: 214, r: 26, val: 0.46, color: '#c81d4e', get label() { return msg('synthbook-legend-cutoff'); } },
        { id: 'res', x: 938, y: 214, r: 24, val: 0.36, color: '#c81d4e', get label() { return msg('synthbook-legend-res'); } },
      ],
      rockers: [
        { id: 'pmFreq', x: 168, y: 318, on: false, color: '#b8338a', get label() { return msg('synthbook-legend-freq-a'); } },
        { id: 'pmPw', x: 248, y: 318, on: false, color: '#1d6bff', get label() { return msg('synthbook-legend-pw-a'); } },
        { id: 'pmFlt', x: 328, y: 318, on: true, color: '#c81d4e', get label() { return msg('synthbook-legend-filter'); } },
        { id: 'unison', x: 540, y: 318, on: false, color: '#d9381e', get label() { return msg('synthbook-legend-unison'); } },
      ],
      plots: [{ kind: 'filter', x: 752, y: 290, w: 264, h: 100, color: '#1d6bff', get label() { return msg('synthbook-legend-24db-curtis-ssm'); } }],
      whiteouts: [{ x: 138, y: 404, w: 222, h: 32, get text() { return msg('synthbook-polymod-note-40-patch-slots-saved'); }, stroke: '#1d6bff' }],
      crossouts: [{ x: 422, y: 428, get wrong() { return msg('synthbook-polymod-crossed-out'); }, get right() { return msg('synthbook-polymod-instead'); }, rx: 560, ry: 426 }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'boom', num: 12, chapter: 'analog', title: '16 VOICE DRUM MACHINE', year: '1980',
    subtitle: 'bridged-T sine boom, snappy snare, 6 metallic squares & 16 steps',
    rackPath: 'spl/examples/drum-circuits.spl', kit: 'Boom machine kit', accent: '#cf3a2a',
    get about() { return msg('synthbook-boom-about'); },
    isDrum: true,
    fixed: { 'patch/gain': -0.2 },
    wire: {
      ...Object.fromEntries(TR.flatMap(([id, , name]) => [[id + 'Lvl', `kit/${name}.LEVEL 0 10`], [id === 'sd' ? 'sdSnap' : id + 'Dec', `kit/${name}.${id === 'sd' ? 'SNAP' : 'DECAY'} 0 10`], ['lt', 'mt', 'ht', 'rs', 'cb'].includes(id) ? [id + 'Tun', `kit/${name}.TUNE 2.5 7.5`] : [id + 'Tone', `kit/${name}.TONE 0 10`]])),
      accent: 'kit/ACCENT.LEVEL 0 10', tempo: 'song/bpm 60 180', master: 'track/level 0 100',
    },
    // the cymbal's TONE turns its sizzle, which is short, and with it the top of its long ring
    more: v => ({ 'strip/CYMBAL.high': 64 + (v.cyTone - 0.5) * 76 }),
    // an accented step is every drum on it, louder by ACCENT
    notes: v => TR.flatMap(([id, pad]) => stepsOn(v, id).map(k => ({ s: k, n: pad, l: 1, v: 100, ...(v['ac.' + (k + 1)] ? { a: 1 } : {}) }))),
    spec: {
      seed: 303, badge: 'CH. III · DRUM MACHINE', viewBox: [0, -24, 1180, 960],
      stains: [{ kind: 'coffee', x: 966, y: 74, r: 44 }, { kind: 'tape', x: 90, y: 88, w: 58, h: 18, angle: -24 }],
      boxes: [
        { x: 92, y: 112, w: 984, h: 326, get title() { return msg('synthbook-boom-box-eleven-drum-circuits'); } },
        { x: 92, y: 458, w: 984, h: 428, get title() { return msg('synthbook-boom-box-16-step-rhythm-composer'); } },
      ],
      knobs: [
        ...TR.flatMap(([id], i) => { const x = 134 + i * 77, U = id.toUpperCase(), tuned = ['lt', 'mt', 'ht', 'rs', 'cb'].includes(id), color = ['#cf3a2a', '#e8802c', '#e9c53c', '#e9c53c', '#e9c53c', '#78716c', '#d9381e', '#1d6bff', '#0b9e68', '#141311', '#141311'][i];
          return [{ id: id + 'Lvl', x, y: 190, r: 17, val: [0.92, 0.78, 0.7, 0.7, 0.7, 0.66, 0.76, 0.58, 0.6, 0.62, 0.62][i], color, get label() { return msg('synthbook-legend-drum-level', { drum: U }); }, name: U + ' LEVEL' },
            { id: id + (tuned ? 'Tun' : 'Tone'), x, y: 274, r: 17, val: [0.42, 0.5, 0.32, 0.56, 0.78, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5][i], color, get label() { return tuned ? msg('synthbook-legend-tune') : msg('synthbook-legend-tone'); }, name: U + (tuned ? ' TUNE' : ' TONE') },
            { id: id === 'sd' ? 'sdSnap' : id + 'Dec', x, y: 358, r: 17, val: [0.7, 0.62, 0.5, 0.5, 0.5, 0.4, 0.5, 0.5, 0.55, 0.5, 0.42][i], color, get label() { return id === 'sd' ? msg('synthbook-legend-snappy') : msg('synthbook-legend-decay'); }, name: U + (id === 'sd' ? ' SNAPPY' : ' DECAY') }]; }),
        { id: 'tempo', x: 1010, y: 190, r: 20, val: 0.42, color: '#e07a00', get label() { return msg('synthbook-legend-tempo'); } },
        { id: 'accent', x: 1010, y: 274, r: 20, val: 0.74, color: '#cf3a2a', get label() { return msg('synthbook-legend-accent'); } },
        { id: 'master', x: 1010, y: 358, r: 20, val: 0.5, color: '#141311', get label() { return msg('synthbook-legend-master'); } },
      ],
      steps: Object.entries({
        ac: 'x.....x...x.....', bd: 'x.....x...x.....', sd: '....x.......x...', lt: '..............x.', mt: '.............x..', ht: '................', rs: '...x......x.....',
        cp: '............x...', cb: '..x..x..x..x..x.', cy: '................', oh: '......x.......x.', ch: 'x.xxx...x.xxx...',
      }).map(([id, row], i) => ({ id, x: 162, y: 496 + i * 31 + (i ? 8 : 0), w: 880, h: 25, count: 16, fours: true, get label() { return id === 'ac' ? msg('synthbook-legend-accnt') : id.toUpperCase(); }, def: [...row].map(c => +(c === 'x')) })),
      crossouts: [{ x: 140, y: 420, get wrong() { return msg('synthbook-boom-crossed-out'); }, get right() { return msg('synthbook-boom-instead'); }, rx: 286, ry: 418 }],
    },
  },
  {
    id: 'chorus6', num: 13, chapter: 'analog', title: '6 VOICE + CHORUS', year: '1982',
    subtitle: 'rock-solid DCO, sub-osc, HPF, 4-pole VCF & Chorus I / II',
    rackPath: 'spl/racks/sb-chorus6.spl', accent: '#1d6bff',
    get about() { return msg('synthbook-chorus6-about'); },
    riff: [[41, 57, 60, 64, 67], [43, 59, 62, 65, 69], [40, 55, 59, 62, 67], [45, 57, 60, 64, 67]], beat: 8, bpm: 108, fx: ['MODLAB'],
    // One bucket line per side, 3.46 ms at rest. Opposite clocks widen a centred DCO.
    fixed: { 'patch/gain': -1.3, 'fx0/mix': 70, 'fx0/p1': 60, 'fx0/p2': 100, 'fx0/p3': 50, 'fx0/p11': 6.93, 'fx0/p14': 0, 'fx0/p16': 100, 'fx0/p17': 100 },
    wire: { lfoRate: 'lfo.rate/hz 0.1 20 log', pwm: 'pwm.g/amt 0 0.46', saw: 'mix.g1/amt 0 0.9', sub: 'mix.g3/amt 0 0.9', noise: 'mix.g4/amt 0 0.7 sq', hpf: 'hpf.hp/hz 10 1000 log', cutoff: 'vcf.cut/b 0.5 70 log', res: 'vcf.ladder/res 0 1.02', envAmt: 'vcf.a1/b 0 60 sq', atk: 'env.a/v 1 3000 log', dec: 'env.d/v 10 6000 log', sus: 'env.s/v 0 1', rel: 'env.r/v 10 6000 log' },
    // the two chorus buttons: neither, I (slow), II (faster), or both, which is a third setting of the same chip
    more: (/** @type {{ chI: number, chII: number }} */ v) => {
      const both = v.chI && v.chII, hz = both ? 8 : v.chII ? .83 : .5;
      return { 'fx0/on': v.chI || v.chII ? 1 : 0, 'fx0/p0': 100 * Math.log(hz / .02) / Math.log(1000), 'fx0/p12': both ? 3 : v.chII ? 36 : 24 };
    },
    spec: {
      seed: 304, badge: 'CH. III · DCO + CHORUS',
      stains: [{ kind: 'tape', x: 1004, y: 92, w: 58, h: 18, angle: 30 }],
      woods: [{ x: 76, y: 112, w: 30, h: 356 }, { x: 1058, y: 112, w: 30, h: 356 }],
      boxes: [
        { x: 106, y: 114, w: 222, h: 352, get title() { return msg('synthbook-chorus6-box-lfo-dco'); } },
        { x: 328, y: 114, w: 232, h: 352, get title() { return msg('synthbook-chorus6-box-sub-hpf'); } },
        { x: 560, y: 114, w: 274, h: 352, get title() { return msg('synthbook-chorus6-box-vcf-env'); } },
        { x: 834, y: 114, w: 224, h: 352, get title() { return msg('synthbook-chorus6-box-chorus'); } },
      ],
      sliders: [
        { id: 'lfoRate', x: 146, y: 184, h: 148, val: 0.34, color: '#b8338a', get label() { return msg('synthbook-legend-rate'); } },
        { id: 'pwm', x: 206, y: 184, h: 148, val: 0.52, color: '#1d6bff', get label() { return msg('synthbook-legend-pwm'); } },
        { id: 'saw', x: 266, y: 184, h: 148, val: 0.86, color: '#1d6bff', get label() { return msg('synthbook-legend-saw'); } },
        { id: 'sub', x: 376, y: 184, h: 148, val: 0.56, color: '#d9381e', get label() { return msg('synthbook-legend-sub'); } },
        { id: 'noise', x: 438, y: 184, h: 148, val: 0.08, color: '#78716c', get label() { return msg('synthbook-legend-noiz'); } },
        { id: 'hpf', x: 500, y: 184, h: 148, val: 0.3, color: '#0b9e68', get label() { return msg('synthbook-legend-hpf'); } },
        { id: 'cutoff', x: 582, y: 184, h: 148, val: 0.46, color: '#c81d4e', get label() { return msg('synthbook-legend-freq'); } },
        { id: 'res', x: 618, y: 184, h: 148, val: 0.3, color: '#c81d4e', get label() { return msg('synthbook-legend-res'); } },
        { id: 'envAmt', x: 654, y: 184, h: 148, val: 0.45, color: '#c81d4e', get label() { return msg('synthbook-legend-env'); } },
        { id: 'atk', x: 700, y: 184, h: 148, val: 0.3, color: '#7b2cbf', get label() { return msg('synthbook-legend-a'); } },
        { id: 'dec', x: 738, y: 184, h: 148, val: 0.62, color: '#7b2cbf', get label() { return msg('synthbook-legend-d'); } },
        { id: 'sus', x: 776, y: 184, h: 148, val: 0.6, color: '#7b2cbf', get label() { return msg('synthbook-legend-s'); } },
        { id: 'rel', x: 814, y: 184, h: 148, val: 0.6, color: '#7b2cbf', get label() { return msg('synthbook-legend-r'); } },
      ],
      rockers: [
        { id: 'chI', x: 904, y: 212, on: true, color: '#e07a00', get label() { return msg('synthbook-legend-ch-i'); } },
        { id: 'chII', x: 990, y: 212, on: false, color: '#d9381e', get label() { return msg('synthbook-legend-ch-ii'); } },
      ],
      plots: [{ kind: 'scope', x: 862, y: 288, w: 168, h: 98, color: '#1d6bff', get label() { return msg('synthbook-legend-stereo-bbd'); } }],
      whiteouts: [{ x: 138, y: 404, w: 280, h: 30, get text() { return msg('synthbook-chorus6-note-i-ii-instant-1982-magic'); }, stroke: '#d9381e' }],
      crossouts: [{ x: 586, y: 428, get wrong() { return msg('synthbook-chorus6-crossed-out'); }, get right() { return msg('synthbook-chorus6-instead'); }, rx: 690, ry: 426 }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'filter12', num: 14, chapter: 'analog', title: '12 VOICE FILTERED', year: '1985',
    subtitle: '12 voices, 15-mode filter & 20-slot modulation web',
    rackPath: 'spl/racks/orrery.spl', accent: '#7b2cbf',
    get about() { return msg('synthbook-filter12-about'); },
    riff: [[36, 55, 60, 64, 71], [33, 52, 60, 64, 67], [41, 53, 60, 64, 69], [31, 53, 59, 62, 69]], beat: 16, bpm: 104, held: 0.95, fixed: { 'patch/gain': -9.1, 'orrery.i_fm_to/v': 1, 'orrery.i_saw1/v': 0, 'orrery.i_pulse1/v': 1, 'orrery.i_vol1/v': 1, 'orrery.i_vol2/v': 0.65, 'orrery.i_env1_attack/v': 0.05, 'orrery.i_env1_sustain/v': 0.2, 'orrery.i_env2_attack/v': 0.02, 'orrery.i_lfo1_rate/v': 2.6, 'orrery.i_lfo1_depth/v': 1, 'orrery.i_lfo2_rate/v': 0.7, 'orrery.i_lfo2_wave/v': 0, 'orrery.i_lfo1_start/v': 1 },
    wire: { cutoff: 'orrery.i_cutoff/v 30 14000 log', res: 'orrery.i_resonance/v 0 1', fm: 'orrery.i_fm/v 0 1 sq', detune: 'orrery.i_detune/v 0 1; orrery.i_fine2/v 0 0.4; orrery.i_wide/v 0 1' },
    // the web's pins, row by row, in the machine's twenty routes (it has no more: the page puts in no twenty-first)
    more: v => { const out = {}; let n = 0; MOVERS.forEach((from, r) => MOVED.forEach(([to, much], c) => { if (v[`modweb.${r + 1}.${c + 1}`] && n < 20) { n++; out[`orrery.i_m${n}_from/v`] = from; out[`orrery.i_m${n}_to/v`] = to; out[`orrery.i_m${n}_amount/v`] = much; } })); for (let k = n + 1; k <= 20; k++) for (const q of ['from', 'to', 'amount']) out[`orrery.i_m${k}_${q}/v`] = 0; return out; },
    spec: {
      seed: 305, badge: 'CH. III · MOD MATRIX',
      boxes: [
        { x: 92, y: 112, w: 460, h: 356, get title() { return msg('synthbook-filter12-box-15-mode-filter-voices'); } },
        { x: 572, y: 112, w: 504, h: 356, get title() { return msg('synthbook-filter12-box-20-route-modulation-web'); } },
      ],
      plots: [{ kind: 'filter', x: 126, y: 168, w: 392, h: 124, color: '#7b2cbf', get label() { return msg('synthbook-legend-multimode-curve'); } }],
      knobs: [
        { id: 'cutoff', x: 174, y: 368, r: 24, val: 0.48, color: '#7b2cbf', get label() { return msg('synthbook-legend-cutoff'); } },
        { id: 'res', x: 284, y: 368, r: 24, val: 0.42, color: '#c81d4e', get label() { return msg('synthbook-legend-res'); } },
        { id: 'fm', x: 394, y: 368, r: 24, val: 0.06, color: '#e07a00', get label() { return msg('synthbook-legend-filter-fm'); } },
        { id: 'detune', x: 492, y: 368, r: 20, val: 0.36, color: '#1d6bff', get label() { return msg('synthbook-legend-spread'); } },
      ],
      matrices: [{
        id: 'modweb', most: 20, def: [[1, 4], [3, 3], [4, 7]], x: 628, y: 178, w: 412, h: 204, rows: 5, cols: 8, color: '#7b2cbf',
        rowLabels: ['E1', 'E2', 'L1', 'L2', 'VL'],
        colLabels: ['P1', 'P2', 'PW', 'CT', 'RS', 'FM', 'PN', 'LV'],
      }],
      whiteouts: [{ x: 616, y: 406, w: 316, h: 28, get text() { return msg('synthbook-filter12-note-12-voices-20-routes'); }, stroke: '#7b2cbf' }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'acid', num: 15, chapter: 'analog', title: 'ACID BASS LINE', year: '1982',
    subtitle: 'single saw/square, diode ladder filter, accent & slide steps',
    rackPath: 'spl/racks/silverfish.spl', mono: true, accent: '#0b9e68',
    get about() { return msg('synthbook-acid-about'); },
    isDrum: true,
    fixed: { 'patch/gain': 6.8 },
    wire: { tune: 'silverfish.i_tune/v -12 12', cutoff: 'silverfish.i_cutoff/v 150 2600 log', res: 'silverfish.i_resonance/v 0 1', envMod: 'silverfish.i_env/v 0 1', decay: 'silverfish.i_decay/v 0.2 2.5 log', accent: 'silverfish.i_accent/v 0 1', tempo: 'song/bpm 60 180', wave: 'silverfish.i_wave/v 0 1' },
    // a step: its pitch the bar over it, a semitone each up to two octaves; accented; slid into, the step before held until it
    notes: v => { const out = []; for (const k of stepsOn(v, 'note')) { const o = { s: k, n: 33 + Math.round(v['pitch.' + (k + 1)] * 24), l: 0.58, v: 96 }, was = out[out.length - 1]; if (v['acc.' + (k + 1)]) o.a = 1; if (v['sld.' + (k + 1)] && was) { o.g = 1; was.l = k - was.s; } out.push(o); }
      const a = out[0], z = out[out.length - 1]; if (a && v['sld.' + (a.s + 1)]) { a.g = 1; z.l = 16 + a.s - z.s; } return out; // (the first slides from the last, as it comes round)
    },
    spec: {
      seed: 306, viewBox: [0, -24, 1180, 850], badge: 'CH. III · ACID BASS',
      stains: [{ kind: 'coffee', x: 208, y: 80, r: 44 }],
      boxes: [
        { x: 92, y: 112, w: 984, h: 286, get title() { return msg('synthbook-acid-box-silverfish-diode-bassline'); } },
        { x: 92, y: 422, w: 984, h: 350, get title() { return msg('synthbook-acid-box-16-step-acid-pattern'); } },
      ],
      knobs: [
        { id: 'tune', x: 172, y: 246, r: 24, val: 0.5, color: '#141311', get label() { return msg('synthbook-legend-tuning'); } },
        { id: 'cutoff', x: 294, y: 246, r: 30, val: 0.34, color: '#0b9e68', get label() { return msg('synthbook-legend-cutoff'); } },
        { id: 'res', x: 426, y: 246, r: 30, val: 0.78, color: '#d9381e', get label() { return msg('synthbook-legend-reso'); } },
        { id: 'envMod', x: 558, y: 246, r: 28, val: 0.72, color: '#e07a00', get label() { return msg('synthbook-legend-env-mod'); } },
        { id: 'decay', x: 688, y: 246, r: 26, val: 0.44, color: '#7b2cbf', get label() { return msg('synthbook-legend-decay'); } },
        { id: 'accent', x: 810, y: 246, r: 26, val: 0.68, color: '#d9381e', get label() { return msg('synthbook-legend-accent'); } },
        { id: 'tempo', x: 960, y: 344, r: 22, val: 0.5, color: '#141311', get label() { return msg('synthbook-legend-tempo'); } },
      ],
      rockers: [{ id: 'wave', x: 172, y: 344, on: false, color: '#1d6bff', get label() { return msg('synthbook-legend-square'); } }],
      plots: [{ kind: 'filter', x: 874, y: 176, w: 176, h: 116, color: '#0b9e68', get label() { return msg('synthbook-legend-diode-18db'); } }],
      bars: [{ id: 'pitch', get label() { return msg('synthbook-legend-pitch'); }, x: 162, y: 484, w: 880, h: 70, count: 16, color: '#0b9e68', name: 'PITCH', def: [0, 0, 12, 3, 0, 7, 10, 0, 0, 0, 12, 3, 0, 7, 10, 12].map(n => n / 24) }],
      steps: [
        { id: 'note', x: 162, y: 574, w: 880, h: 36, count: 16, color: '#0b9e68', get label() { return msg('synthbook-legend-gate'); }, def: [1,0,1,1,0,1,0,1,1,0,1,0,1,1,0,1] },
        { id: 'acc',  x: 162, y: 640, w: 880, h: 34, count: 16, color: '#d9381e', get label() { return msg('synthbook-legend-accnt'); }, def: [1,0,0,1,0,0,0,0,1,0,0,0,0,1,0,0] },
        { id: 'sld',  x: 162, y: 700, w: 880, h: 34, count: 16, color: '#1d6bff', get label() { return msg('synthbook-legend-slide'); }, def: [0,0,1,0,0,0,0,1,0,0,0,0,1,0,0,0] },
      ],
      crossouts: [{ x: 300, y: 368, get wrong() { return msg('synthbook-acid-crossed-out'); }, get right() { return msg('synthbook-acid-instead'); }, rx: 520, ry: 366 }],
    },
  },

  // ================================================================ CHAPTER IV — DIGITAL
  {
    id: 'wavetable', num: 16, chapter: 'digital', title: 'WAVETABLE + FILTER', year: '1981',
    subtitle: '8-bit digital wavetable stack into warm analog lowpass',
    rackPath: 'spl/racks/sb-wavetable.spl', accent: '#1d6bff',
    get about() { return msg('synthbook-wavetable-about'); },
    riff: [55, 62, 60, 58, 55, 67, 62, 60], bpm: 108,
    fixed: { 'patch/gain': 1.1 },
    wire: { index: 'waveposition.at/v 0 5', scan: 'waveposition.scan/amt 0 2.5', fold: 'waveposition.throw/amt 0 4', cutoff: 'vcf.cut/b 0.6 60 log', res: 'vcf.ladder/res 0 1.02', vol: 'vca.lvl/amt 0 1.6 sq' },
    spec: {
      seed: 401, badge: 'CH. IV · WAVETABLE',
      boxes: [
        { x: 92, y: 112, w: 486, h: 356, get title() { return msg('synthbook-wavetable-box-digital-wavetable'); } },
        { x: 598, y: 112, w: 478, h: 356, get title() { return msg('synthbook-wavetable-box-analog-filter-hybrid'); } },
      ],
      plots: [
        { kind: 'wavestack', x: 132, y: 174, w: 406, h: 176, color: '#1d6bff', get label() { return msg('synthbook-legend-wave-index-scan'); } },
        { kind: 'filter', x: 642, y: 174, w: 390, h: 118, color: '#c81d4e', get label() { return msg('synthbook-legend-analog-24db-vcf'); } },
      ],
      knobs: [
        { id: 'index', x: 214, y: 406, r: 24, val: 0.42, color: '#1d6bff', get label() { return msg('synthbook-legend-wave-pos'); } },
        { id: 'scan', x: 344, y: 406, r: 24, val: 0.34, color: '#0b9e68', get label() { return msg('synthbook-legend-scan-lfo'); } },
        { id: 'fold', x: 474, y: 406, r: 24, val: 0.4, color: '#e07a00', get label() { return msg('synthbook-legend-env-scan'); } },
        { id: 'cutoff', x: 716, y: 374, r: 26, val: 0.54, color: '#c81d4e', get label() { return msg('synthbook-legend-cutoff'); } },
        { id: 'res', x: 848, y: 374, r: 26, val: 0.38, color: '#c81d4e', get label() { return msg('synthbook-legend-emph'); } },
        { id: 'vol', x: 974, y: 374, r: 24, val: 0.78, color: '#141311', get label() { return msg('synthbook-legend-level'); } },
      ],
      whiteouts: [{ x: 646, y: 432, w: 332, h: 28, get text() { return msg('synthbook-wavetable-note-cold-digital-warm-analog'); }, stroke: '#1d6bff' }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'fm6', num: 17, chapter: 'digital', title: '6 OPERATOR FM', year: '1983',
    subtitle: 'phase-modulation operator stacks, feedback loop & glassy envelopes',
    rackPath: 'spl/racks/sb-fm6.spl', accent: '#0b9e68',
    get about() { return msg('synthbook-fm6-about'); },
    riff: [[53, 60, 64, 69], [52, 59, 62, 67], [50, 57, 60, 65], [48, 55, 59, 64]], beat: 8, bpm: 92,
    fixed: { 'patch/gain': -3.9 },
    wire: { ratio: 'op2.ph/hz 1 16 int', index: 'panel.index/v 0 1.6', fb: 'op6.fb/amt 0 0.5', decay: 'panel.decay/v 0.08 6 log' },
    spec: {
      seed: 402, badge: 'CH. IV · 6-OP FM',
      stains: [{ kind: 'tape', x: 98, y: 92, w: 58, h: 18, angle: -24 }],
      boxes: [
        { x: 92, y: 112, w: 486, h: 356, get title() { return msg('synthbook-fm6-box-algorithm-diagram-ops-1-6'); } },
        { x: 598, y: 112, w: 478, h: 356, get title() { return msg('synthbook-fm6-box-ratios-index-feedback'); } },
      ],
      plots: [
        { kind: 'fmalgo', x: 132, y: 170, w: 406, h: 188, color: '#0b9e68', get label() { return msg('synthbook-legend-modulators-to-carriers'); } },
        { kind: 'scope', x: 642, y: 170, w: 390, h: 102, color: '#0b9e68', get label() { return msg('synthbook-legend-fm-sideband-wave'); } },
      ],
      knobs: [
        { id: 'ratio', x: 688, y: 344, r: 24, val: 0.86, color: '#1d6bff', get label() { return msg('synthbook-legend-op2-ratio'); } },
        { id: 'index', x: 788, y: 344, r: 26, val: 0.4, color: '#0b9e68', get label() { return msg('synthbook-legend-fm-index'); } },
        { id: 'fb', x: 888, y: 344, r: 24, val: 0.34, color: '#d9381e', get label() { return msg('synthbook-legend-op6-fb'); } },
        { id: 'decay', x: 988, y: 344, r: 24, val: 0.62, color: '#7b2cbf', get label() { return msg('synthbook-legend-env-dec'); } },
      ],
      whiteouts: [{ x: 140, y: 394, w: 376, h: 32, get text() { return msg('synthbook-fm6-note-zero-filter-pure-sidebands'); }, stroke: '#0b9e68' }],
      crossouts: [{ x: 660, y: 426, get wrong() { return msg('synthbook-fm6-crossed-out'); }, get right() { return msg('synthbook-fm6-instead'); }, rx: 816, ry: 424 }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'phase', num: 18, chapter: 'digital', title: 'PHASE DISTORTION', year: '1984',
    subtitle: 'phase distortion waveshaping & DCW brightness contour',
    rackPath: 'spl/racks/sb-phase.spl', accent: '#7b2cbf',
    get about() { return msg('synthbook-phase-about'); },
    riff: [52, 55, 59, 64, 57, 60, 64, 67], bpm: 104,
    fixed: { 'patch/gain': 0.0 },
    wire: { dcw: 'dcw.amt/amt 0 1.1', detune: 'line2.ph/hz 1 1.03 sq', ring: 'ring.mix/x 0 1', st0: 'dcwenvelope.r1/v 0.002 2 log', st1: 'dcwenvelope.l1/v 0 1', st2: 'dcwenvelope.r2/v 0.02 4 log', st3: 'dcwenvelope.l2/v 0 1', st4: 'dcwenvelope.r3/v 0.05 8 log', st5: 'dcwenvelope.l3/v 0 1' },
    spec: {
      seed: 403, badge: 'CH. IV · PHASE DISTORTION',
      boxes: [
        { x: 92, y: 112, w: 486, h: 356, get title() { return msg('synthbook-phase-box-phase-readout-warp-dcw'); } },
        { x: 598, y: 112, w: 478, h: 356, get title() { return msg('synthbook-phase-box-dcw-envelope-times-levels'); } },
      ],
      plots: [
        { kind: 'stages', x: 630, y: 151, w: 390, h: 66, color: '#7b2cbf' },
        { kind: 'phasewarp', x: 132, y: 174, w: 406, h: 176, color: '#7b2cbf', get label() { return msg('synthbook-legend-transfer-curve'); } },
      ],
      knobs: [
        { id: 'dcw', x: 222, y: 408, r: 24, val: 0.72, color: '#7b2cbf', get label() { return msg('synthbook-legend-dcw-amt'); } },
        { id: 'detune', x: 352, y: 408, r: 24, val: 0.28, color: '#1d6bff', get label() { return msg('synthbook-legend-detune'); } },
        { id: 'ring', x: 482, y: 408, r: 24, val: 0.1, color: '#d9381e', get label() { return msg('synthbook-legend-ring'); } },
      ],
      sliders: [0.12, 0.9, 0.5, 0.56, 0.6, 0.22].map((v, i) => ({
        id: 'st' + i, x: 662 + i * 64, y: 240, h: 126, val: v, color: '#7b2cbf', label: ['T1', 'L1', 'T2', 'L2', 'T3', 'L3'][i],
      })),
      whiteouts: [{ x: 650, y: 408, w: 326, h: 30, get text() { return msg('synthbook-phase-note-phase-bend-mimics-vcf'); }, stroke: '#7b2cbf' }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'vector', num: 19, chapter: 'digital', title: '4 CORNER VECTOR', year: '1986',
    subtitle: '4-corner A/B/C/D vector diamond mixing digital waves into analog VCF',
    rackPath: 'spl/racks/sb-vector.spl', accent: '#7b2cbf',
    get about() { return msg('synthbook-vector-about'); },
    riff: [[50, 57, 62, 65], [46, 53, 62, 65], [48, 55, 60, 64], [45, 52, 60, 64]], beat: 8, bpm: 96,
    fixed: { 'patch/gain': -4.3 },
    wire: { cutoff: 'vcf.cut/b 0.6 60 log', res: 'vcf.ladder/res 0 1.02', vol: 'vca.lvl/amt 0 1.6 sq' },
    // how much of each corner: all of it there, a quarter of each in the middle
    more: v => { const hold = x => Math.max(0, Math.min(1, x)), x = v['vec.x'] * 2 - 1, y = v['vec.y'] * 2 - 1, s = hold((x + y + 1) / 2), t = hold((y - x + 1) / 2); return { 'vector.g1/amt': s * t, 'vector.g2/amt': s * (1 - t), 'vector.g3/amt': (1 - s) * (1 - t), 'vector.g4/amt': (1 - s) * t }; },
    spec: {
      seed: 404, badge: 'CH. IV · VECTOR DIAMOND',
      boxes: [
        { x: 92, y: 112, w: 486, h: 356, get title() { return msg('synthbook-vector-box-a-b-c-d-vector-joystick'); } },
        { x: 598, y: 112, w: 478, h: 356, get title() { return msg('synthbook-vector-box-corner-mix-curtis-vcf'); } },
      ],
      xys: [{ id: 'vec', x: 184, y: 158, w: 300, h: 274, x0: 0.5, y0: 0.5, diamond: true, color: '#7b2cbf', get label() { return msg('synthbook-legend-morph-a-b-c-d'); } }],
      knobs: [
        { id: 'cutoff', x: 702, y: 348, r: 26, val: 0.58, color: '#c81d4e', get label() { return msg('synthbook-legend-cutoff'); } },
        { id: 'res', x: 836, y: 348, r: 24, val: 0.36, color: '#c81d4e', get label() { return msg('synthbook-legend-res'); } },
        { id: 'vol', x: 968, y: 348, r: 24, val: 0.78, color: '#141311', get label() { return msg('synthbook-legend-level'); } },
      ],
      plots: [{ kind: 'scope', x: 642, y: 174, w: 390, h: 110, color: '#7b2cbf', get label() { return msg('synthbook-legend-morphed-vector-out'); } }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'additive', num: 20, chapter: 'digital', title: '16 HARMONIC ADDITIVE', year: '1987',
    subtitle: 'paintable 16-harmonic Fourier spectrum drawn straight in ink',
    rackPath: 'spl/racks/sb-additive.spl', accent: '#1d6bff',
    get about() { return msg('synthbook-additive-about'); },
    riff: [48, 55, 60, 52, 55, 59, 64, 48], bpm: 100,
    fixed: { 'patch/gain': -0.4 },
    wire: { vol: 'vca.lvl/amt 0 1.6 sq' },
    // each bar a harmonic, by its square; TILT leans the row, 9 dB an octave at either end
    more: v => Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`harmonics.h${i + 1}/depth`, Math.min(4, v['harm.' + (i + 1)] ** 2 * Math.pow(i + 1, (v.tilt - 0.5) * 3))])),
    spec: {
      seed: 405, badge: 'CH. IV · FOURIER BARS',
      boxes: [{ x: 92, y: 112, w: 984, h: 356, get title() { return msg('synthbook-additive-box-drag-across-16-harmonic-partials-1f'); } }],
      bars: [{ id: 'harm', x: 140, y: 184, w: 620, h: 224, count: 16, def: Array.from({ length: 16 }, (_, i) => Math.max(0.08, 0.92 * Math.pow(0.84, i))), name: 'HARMONIC', color: '#1d6bff', get label() { return msg('synthbook-legend-partial-amplitudes-draw'); } }],
      plots: [{ kind: 'scope', x: 794, y: 184, w: 242, h: 114, color: '#1d6bff', get label() { return msg('synthbook-legend-summed-wave'); } }],
      knobs: [
        { id: 'tilt', x: 856, y: 374, r: 24, val: 0.5, color: '#e07a00', get label() { return msg('synthbook-legend-tilt'); } },
        { id: 'vol', x: 974, y: 374, r: 24, val: 0.78, color: '#141311', get label() { return msg('synthbook-legend-level'); } },
      ],
      whiteouts: [{ x: 146, y: 422, w: 320, h: 26, get text() { return msg('synthbook-additive-note-every-timbre-sum-of-sines'); }, stroke: '#1d6bff' }],
      keys: kbStd(48, 72),
    },
  },

  // ================================================================ CHAPTER V — SAMPLING
  {
    id: 'tapekeys', num: 21, chapter: 'sampling', title: 'TAPE KEYBOARD', year: '1963',
    subtitle: '35 magnetic tape strips — 8 seconds max before snap-rewind!',
    rackPath: 'spl/racks/sb-tapekeys.spl', accent: '#e07a00',
    get about() { return msg('synthbook-tapekeys-about'); },
    riff: [60, 59, 57, 64, 62, 60, 59, 57], bpm: 84,
    fixed: { 'patch/gain': -7.1 },
    wire: { flute: 'tracks.g1/amt 0 0.8', strings: 'tracks.g2/amt 0 0.8', choir: 'tracks.g3/amt 0 0.8', pitch: 'capstan.speed/v -0.5 0.5', tone: 'head.hz/hz 500 9000 log', wow: 'capstan.wow/v 0 0.05 sq' },
    spec: {
      seed: 501, badge: 'CH. V · TAPE REPLAY',
      stains: [{ kind: 'coffee', x: 196, y: 74, r: 44 }, { kind: 'tape', x: 1004, y: 92, w: 58, h: 18, angle: 28 }],
      woods: [{ x: 76, y: 112, w: 30, h: 356 }, { x: 1058, y: 112, w: 30, h: 356 }],
      boxes: [
        { x: 106, y: 114, w: 508, h: 352, get title() { return msg('synthbook-tapekeys-box-3-track-tape-frame-a-b'); } },
        { x: 614, y: 114, w: 444, h: 352, get title() { return msg('synthbook-tapekeys-box-8-second-strip-heads'); } },
      ],
      rockers: [
        { id: 'flute', x: 204, y: 244, on: true, color: '#0b9e68', get label() { return msg('synthbook-legend-a-flute'); } },
        { id: 'strings', x: 360, y: 244, on: false, color: '#d9381e', get label() { return msg('synthbook-legend-b-strings'); } },
        { id: 'choir', x: 516, y: 244, on: false, color: '#7b2cbf', get label() { return msg('synthbook-legend-c-choir'); } },
      ],
      knobs: [
        { id: 'pitch', x: 214, y: 374, r: 24, val: 0.5, color: '#141311', get label() { return msg('synthbook-legend-pitch'); } },
        { id: 'tone', x: 360, y: 374, r: 24, val: 0.44, color: '#e07a00', get label() { return msg('synthbook-legend-tone'); } },
        { id: 'wow', x: 506, y: 374, r: 24, val: 0.48, color: '#b8338a', get label() { return msg('synthbook-legend-wow-flt'); } },
      ],
      plots: [
        { kind: 'tapemeter', x: 660, y: 188, w: 350, h: 86, color: '#e07a00', get label() { return msg('synthbook-legend-tape-position-no-loop'); } },
        { kind: 'scope', x: 660, y: 318, w: 350, h: 98, color: '#e07a00', get label() { return msg('synthbook-legend-capstan-output'); } },
      ],
      crossouts: [{ x: 146, y: 432, get wrong() { return msg('synthbook-tapekeys-crossed-out'); }, get right() { return msg('synthbook-tapekeys-instead'); }, rx: 320, ry: 430 }],
      keys: kbStd(55, 79),
    },
  },
  {
    id: 'sampler', num: 22, chapter: 'sampling', title: 'LIGHT-PEN SAMPLER', year: '1979–88',
    subtitle: 'sketched waveform, 5-bit crunch & a page of steps',
    rackPath: 'spl/racks/sb-sampler.spl', accent: '#d9381e',
    get about() { return msg('synthbook-sampler-about'); },
    fixed: { 'patch/gain': 1.9 },
    wire: { clock: 'converter.clock/hz 1200 22000 log', cutoff: 'lpf.cut/b 0.6 60 log', vol: 'output.lvl/amt 0 1.6 sq', tempo: 'song/bpm 60 180' },
    more: drawn,
    // two tracks of the one sound: the second a fifth over an octave up
    notes: v => [['pr1', 41], ['pr2', 60]].flatMap(([id, n]) => stepsOn(v, id).map(k => ({ s: k, n, l: 1.5, v: 100 }))),
    spec: {
      seed: 502, badge: 'CH. V · 8/12-BIT SAMPLER',
      stains: [{ kind: 'tape', x: 96, y: 92, w: 56, h: 18, angle: -24 }],
      boxes: [
        { x: 92, y: 112, w: 620, h: 288, get title() { return msg('synthbook-sampler-box-light-pen-waveform-buffer'); } },
        { x: 730, y: 112, w: 346, h: 288, get title() { return msg('synthbook-sampler-box-clock-crunch-filter'); } },
        { x: 92, y: 422, w: 984, h: 248, get title() { return msg('synthbook-sampler-box-page-r-step-table'); } },
      ],
      bars: [{ id: 'wave', x: 124, y: 176, w: 556, h: 188, count: 24, def: [0.5, 0.82, 0.97, 0.9, 0.7, 0.62, 0.74, 0.8, 0.66, 0.44, 0.35, 0.46, 0.55, 0.42, 0.22, 0.12, 0.2, 0.36, 0.38, 0.22, 0.06, 0.05, 0.2, 0.38], name: 'POINT', color: '#0b9e68', get label() { return msg('synthbook-legend-draw-sample-with-light-pen'); } }],
      knobs: [
        { id: 'clock', x: 800, y: 218, r: 24, val: 0.48, color: '#d9381e', get label() { return msg('synthbook-legend-clock'); } },
        { id: 'loop', x: 902, y: 218, r: 24, val: 1, color: '#0b9e68', get label() { return msg('synthbook-legend-loop-len'); } },
        { id: 'cutoff', x: 800, y: 326, r: 24, val: 0.64, color: '#c81d4e', get label() { return msg('synthbook-legend-lpf'); } },
        { id: 'vol', x: 902, y: 326, r: 24, val: 0.80, color: '#141311', get label() { return msg('synthbook-legend-output'); } },
        { id: 'tempo', x: 1008, y: 272, r: 22, val: 0.42, color: '#141311', get label() { return msg('synthbook-legend-tempo'); } },
      ],
      steps: [
        { id: 'pr1', x: 162, y: 484, w: 880, h: 38, count: 16, color: '#d9381e', get label() { return msg('synthbook-legend-trk-1'); }, def: [1,0,0,1,0,0,1,0,1,0,0,0,1,0,1,0] },
        { id: 'pr2', x: 162, y: 554, w: 880, h: 38, count: 16, color: '#1d6bff', get label() { return msg('synthbook-legend-trk-2'); }, def: [0,0,1,0,1,0,0,0,0,1,0,1,0,0,0,1] },
      ],
      whiteouts: [{ x: 130, y: 616, w: 332, h: 28, get text() { return msg('synthbook-sampler-note-orch5-hit-heard-on-every-record'); }, stroke: '#9e2411' }],
      crossouts: [{ x: 540, y: 636, get wrong() { return msg('synthbook-sampler-crossed-out'); }, get right() { return msg('synthbook-sampler-instead'); }, rx: 690, ry: 634 }],
    },
  },
  // ================================================================ OURS, AFTER POLYPHONICS OF THE SAME YEARS (docs/CLONES.md)
  {
    id: 'chandelier', num: 23, chapter: 'analog', title: 'CHANDELIER', year: '1982',
    subtitle: 'eighteen oscillators, six ladders & no two arms alike',
    rackPath: 'spl/racks/chandelier.spl', accent: '#9e2411',
    get about() { return msg('synthbook-chandelier-about'); },
    riff: [[48, 55, 60, 64], [46, 53, 58, 62], [45, 53, 57, 60], [43, 55, 59, 62]], beat: 8, bpm: 84, fixed: { 'patch/gain': -6, 'chandelier.i_attack/v': 0.09, 'chandelier.i_decay/v': 1.1, 'chandelier.i_octave3/v': 0, 'chandelier.i_loud_sustain/v': 0.9, 'chandelier.i_voice_filter/v': 1 },
    wire: { osc1: 'chandelier.i_mix1/v 0 1', osc2: 'chandelier.i_mix2/v 0 1', osc3: 'chandelier.i_mix3/v 0 1', cutoff: 'chandelier.i_cutoff/v 40 8000 log', res: 'chandelier.i_emphasis/v 0 1', fEnv: 'chandelier.i_contour/v 0 1', unwell: 'chandelier.i_unwell/v 0 1', mod3: 'chandelier.i_voice3/v 0 1 sq', unison: 'chandelier.i_unison/v 0 1; track/mode 0 1', sync: 'chandelier.i_sync2/v 0 1' },
    spec: {
      seed: 323, badge: 'CH. III · 6 VOICES OF 3',
      stains: [{ kind: 'tape', x: 96, y: 92, w: 56, h: 18, angle: -26 }],
      woods: [{ x: 76, y: 112, w: 34, h: 356 }, { x: 1054, y: 112, w: 34, h: 356 }],
      boxes: [
        { x: 110, y: 114, w: 274, h: 352, get title() { return msg('synthbook-chandelier-box-1'); } },
        { x: 384, y: 114, w: 332, h: 352, get title() { return msg('synthbook-chandelier-box-2'); } },
        { x: 716, y: 114, w: 338, h: 352, get title() { return msg('synthbook-chandelier-box-3'); } },
      ],
      knobs: [
        { id: 'osc1', x: 184, y: 214, r: 22, val: 0.8, color: '#1d6bff', get label() { return msg('synthbook-legend-osc-1'); } },
        { id: 'osc2', x: 298, y: 214, r: 22, val: 0.75, color: '#0b9e68', get label() { return msg('synthbook-legend-osc-2'); } },
        { id: 'osc3', x: 240, y: 318, r: 22, val: 0.7, color: '#e07a00', get label() { return msg('synthbook-legend-osc-3'); } },
        { id: 'cutoff', x: 468, y: 214, r: 22, val: 0.42, color: '#c81d4e', get label() { return msg('synthbook-legend-cutoff'); } },
        { id: 'res', x: 618, y: 214, r: 22, val: 0.2, color: '#c81d4e', get label() { return msg('synthbook-legend-emph'); } },
        { id: 'fEnv', x: 468, y: 318, r: 22, val: 0.5, color: '#b8338a', get label() { return msg('synthbook-legend-filt-env'); } },
        { id: 'unwell', x: 800, y: 214, r: 22, val: 0.35, color: '#7b2cbf', get label() { return msg('synthbook-legend-unwell'); } },
        { id: 'mod3', x: 938, y: 214, r: 22, val: 0, color: '#e07a00', get label() { return msg('synthbook-legend-osc-3-bends'); } },
      ],
      rockers: [
        { id: 'unison', x: 618, y: 318, on: false, color: '#d9381e', get label() { return msg('synthbook-legend-unison'); } },
        { id: 'sync', x: 168, y: 404, on: false, color: '#0b9e68', get label() { return msg('synthbook-legend-lock-2-to-1'); } },
      ],
      plots: [{ kind: 'filter', x: 752, y: 290, w: 264, h: 100, color: '#9e2411', get label() { return msg('synthbook-legend-filter'); } }],
      whiteouts: [{ x: 138, y: 478, w: 300, h: 32, get text() { return msg('synthbook-chandelier-note'); }, stroke: '#9e2411' }],
      crossouts: [{ x: 470, y: 502, get wrong() { return msg('synthbook-chandelier-crossed-out'); }, get right() { return msg('synthbook-chandelier-instead'); }, rx: 690, ry: 500 }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'promenade', num: 24, chapter: 'analog', title: 'PROMENADE', year: '1981',
    subtitle: 'six plain voices & the walkers who follow them',
    rackPath: 'spl/racks/promenade.spl', accent: '#0b7a75',
    get about() { return msg('synthbook-promenade-about'); },
    riff: [[48, 55, 60, 64], [45, 52, 60, 64], [41, 53, 57, 60], [43, 50, 59, 62]], beat: 8, bpm: 92, fixed: { 'patch/gain': -5.2, 'promenade.i_attack/v': 0.05, 'promenade.i_decay/v': 1.6, 'promenade.i_sustain/v': 0.65 },
    wire: { sub: 'promenade.i_sub/v 0 1', width: 'promenade.i_pulse/v 0 1', cutoff: 'promenade.i_cutoff/v 60 12000 log', res: 'promenade.i_resonance/v 0 1', fEnv: 'promenade.i_env_amount/v 0 0.6', late: 'promenade.i_late/v 1 20 log', stride: 'promenade.i_stride/v 0 7', pace: 'promenade.i_pace/v 0.05 8 log', walkers: 'promenade.i_walkers/v 0 2' },
    spec: {
      seed: 324, badge: 'CH. III · 6 VOICES + CHORUS',
      stains: [{ kind: 'tape', x: 96, y: 92, w: 56, h: 18, angle: -26 }],
      woods: [{ x: 76, y: 112, w: 34, h: 356 }, { x: 1054, y: 112, w: 34, h: 356 }],
      boxes: [
        { x: 110, y: 114, w: 274, h: 352, get title() { return msg('synthbook-promenade-box-1'); } },
        { x: 384, y: 114, w: 332, h: 352, get title() { return msg('synthbook-promenade-box-2'); } },
        { x: 716, y: 114, w: 338, h: 352, get title() { return msg('synthbook-promenade-box-3'); } },
      ],
      knobs: [
        { id: 'sub', x: 184, y: 214, r: 22, val: 0.6, color: '#1d6bff', get label() { return msg('synthbook-legend-sub'); } },
        { id: 'width', x: 298, y: 214, r: 22, val: 0, color: '#1d6bff', get label() { return msg('synthbook-legend-pwm'); } },
        { id: 'cutoff', x: 468, y: 214, r: 22, val: 0.52, color: '#c81d4e', get label() { return msg('synthbook-legend-cutoff'); } },
        { id: 'res', x: 618, y: 214, r: 22, val: 0.1, color: '#c81d4e', get label() { return msg('synthbook-legend-res'); } },
        { id: 'fEnv', x: 468, y: 318, r: 22, val: 0.4, color: '#b8338a', get label() { return msg('synthbook-legend-filt-env'); } },
        { id: 'late', x: 800, y: 214, r: 22, val: 0.5, color: '#0b9e68', get label() { return msg('synthbook-legend-late'); } },
        { id: 'stride', x: 938, y: 214, r: 22, val: 0.25, color: '#0b9e68', get label() { return msg('synthbook-legend-stride'); } },
        { id: 'pace', x: 938, y: 318, r: 22, val: 0.47, color: '#0b9e68', get label() { return msg('synthbook-legend-pace'); } },
      ],
      rockers: [
        { id: 'walkers', x: 800, y: 318, on: true, color: '#0b9e68', get label() { return msg('synthbook-legend-walkers'); } },
      ],
      plots: [{ kind: 'filter', x: 752, y: 372, w: 264, h: 76, color: '#0b7a75', get label() { return msg('synthbook-legend-filter'); } }],
      whiteouts: [{ x: 138, y: 478, w: 300, h: 32, get text() { return msg('synthbook-promenade-note'); }, stroke: '#0b7a75' }],
      crossouts: [{ x: 470, y: 502, get wrong() { return msg('synthbook-promenade-crossed-out'); }, get right() { return msg('synthbook-promenade-instead'); }, rx: 690, ry: 500 }],
      keys: kbStd(48, 72),
    },
  },
  {
    id: 'turnstile', num: 25, chapter: 'analog', title: 'TURNSTILE', year: '1981',
    subtitle: 'four oscillators, many keys & a single way out',
    rackPath: 'spl/racks/turnstile.spl', accent: '#a3301c',
    get about() { return msg('synthbook-turnstile-about'); },
    riff: [[36, 48, 55, 60], [36, 46, 53, 60], [33, 45, 52, 60], [31, 43, 50, 59]], beat: 8, bpm: 104, fixed: { 'patch/gain': -0.8, 'turnstile.i_sustain/v': 0.3, 'turnstile.i_octave1/v': 2, 'turnstile.i_octave2/v': 2, 'turnstile.i_octave3/v': 2, 'turnstile.i_freq3/v': 7, 'turnstile.i_octave4/v': 3 },
    wire: { osc1: 'turnstile.i_mix1/v 0 1', osc2: 'turnstile.i_mix2/v 0 1', osc3: 'turnstile.i_mix3/v 0 1', osc4: 'turnstile.i_mix4/v 0 1', cutoff: 'turnstile.i_cutoff/v 40 8000 log', res: 'turnstile.i_emphasis/v 0 1', drive: 'turnstile.i_drive/v 0 1', fEnv: 'turnstile.i_contour/v 0 0.9', decay: 'turnstile.i_decay/v 0.03 5 log', share: 'turnstile.i_share/v 0 1' },
    spec: {
      seed: 325, badge: 'CH. III · PARAPHONIC',
      stains: [{ kind: 'tape', x: 96, y: 92, w: 56, h: 18, angle: -26 }],
      woods: [{ x: 76, y: 112, w: 34, h: 356 }, { x: 1054, y: 112, w: 34, h: 356 }],
      boxes: [
        { x: 110, y: 114, w: 274, h: 352, get title() { return msg('synthbook-turnstile-box-1'); } },
        { x: 384, y: 114, w: 332, h: 352, get title() { return msg('synthbook-turnstile-box-2'); } },
        { x: 716, y: 114, w: 338, h: 352, get title() { return msg('synthbook-turnstile-box-3'); } },
      ],
      knobs: [
        { id: 'osc1', x: 168, y: 214, r: 22, val: 0.7, color: '#d9381e', get label() { return msg('synthbook-legend-osc-1'); } },
        { id: 'osc2', x: 248, y: 214, r: 22, val: 0.6, color: '#e07a00', get label() { return msg('synthbook-legend-osc-2'); } },
        { id: 'osc3', x: 328, y: 214, r: 22, val: 0.65, color: '#0b9e68', get label() { return msg('synthbook-legend-osc-3'); } },
        { id: 'osc4', x: 168, y: 318, r: 22, val: 0.2, color: '#7b2cbf', get label() { return msg('synthbook-legend-osc-4'); } },
        { id: 'cutoff', x: 468, y: 214, r: 22, val: 0.46, color: '#c81d4e', get label() { return msg('synthbook-legend-cutoff'); } },
        { id: 'res', x: 618, y: 214, r: 22, val: 0.28, color: '#c81d4e', get label() { return msg('synthbook-legend-emph'); } },
        { id: 'drive', x: 618, y: 318, r: 22, val: 0.3, color: '#141311', get label() { return msg('synthbook-legend-overdrive'); } },
        { id: 'fEnv', x: 800, y: 214, r: 22, val: 0.5, color: '#b8338a', get label() { return msg('synthbook-legend-filt-env'); } },
        { id: 'decay', x: 938, y: 214, r: 22, val: 0.55, color: '#b8338a', get label() { return msg('synthbook-legend-decay'); } },
      ],
      rockers: [
        { id: 'share', x: 248, y: 318, on: true, color: '#1d6bff', get label() { return msg('synthbook-legend-share'); } },
      ],
      plots: [{ kind: 'filter', x: 752, y: 290, w: 264, h: 100, color: '#a3301c', get label() { return msg('synthbook-legend-filter'); } }],
      whiteouts: [{ x: 138, y: 478, w: 300, h: 32, get text() { return msg('synthbook-turnstile-note'); }, stroke: '#a3301c' }],
      crossouts: [{ x: 470, y: 502, get wrong() { return msg('synthbook-turnstile-crossed-out'); }, get right() { return msg('synthbook-turnstile-instead'); }, rx: 690, ry: 500 }],
      keys: kbStd(36, 72),
    },
  },
  {
    id: 'vespers', num: 26, chapter: 'analog', title: 'VESPERS', year: '1979',
    subtitle: 'every key at once, two choirs & ten shutters',
    rackPath: 'spl/racks/vespers.spl', accent: '#5b4b8a',
    get about() { return msg('synthbook-vespers-about'); },
    riff: [[36, 48, 55, 60, 64], [41, 53, 57, 60, 65], [43, 50, 59, 62, 67], [36, 48, 55, 60, 64]], beat: 16, bpm: 76, fixed: { 'patch/gain': 1, 'vespers.i_strings8/v': 0.7 },
    wire: { s16: 'vespers.i_strings16/v 0 1', s4: 'vespers.i_strings4/v 0 1', tone: 'vespers.i_tone/v 200 16000 log', swell: 'vespers.i_attack/v 0.002 3 log', men: 'vespers.i_men/v 0 1', women: 'vespers.i_women/v 0 1', chant: 'vespers.i_chant/v 0 1; vespers.i_through/v 0 1', mod: 'vespers.i_ensemble/v 0 1', rate: 'vespers.i_ensemble_rate/v 0.2 3 log' },
    spec: {
      seed: 326, badge: 'CH. III · STRINGS & VOICES',
      stains: [{ kind: 'tape', x: 96, y: 92, w: 56, h: 18, angle: -26 }],
      woods: [{ x: 76, y: 112, w: 34, h: 356 }, { x: 1054, y: 112, w: 34, h: 356 }],
      boxes: [
        { x: 110, y: 114, w: 274, h: 352, get title() { return msg('synthbook-vespers-box-1'); } },
        { x: 384, y: 114, w: 332, h: 352, get title() { return msg('synthbook-vespers-box-2'); } },
        { x: 716, y: 114, w: 338, h: 352, get title() { return msg('synthbook-vespers-box-3'); } },
      ],
      knobs: [
        { id: 's16', x: 184, y: 214, r: 22, val: 0.45, color: '#1d6bff', get label() { return msg('synthbook-legend-strings-16'); } },
        { id: 's4', x: 298, y: 214, r: 22, val: 0.3, color: '#1d6bff', get label() { return msg('synthbook-legend-strings-4'); } },
        { id: 'tone', x: 184, y: 318, r: 22, val: 0.72, color: '#e07a00', get label() { return msg('synthbook-legend-tone'); } },
        { id: 'swell', x: 298, y: 318, r: 22, val: 0.64, color: '#7b2cbf', get label() { return msg('synthbook-legend-cresc'); } },
        { id: 'men', x: 468, y: 214, r: 22, val: 0, color: '#7b2cbf', get label() { return msg('synthbook-legend-men'); } },
        { id: 'women', x: 618, y: 214, r: 22, val: 0.35, color: '#7b2cbf', get label() { return msg('synthbook-legend-women'); } },
        { id: 'chant', x: 618, y: 318, r: 22, val: 0, color: '#d9381e', get label() { return msg('synthbook-legend-chant'); } },
        { id: 'mod', x: 800, y: 214, r: 22, val: 0.85, color: '#b8338a', get label() { return msg('synthbook-legend-ensemble'); } },
        { id: 'rate', x: 938, y: 214, r: 22, val: 0.6, color: '#b8338a', get label() { return msg('synthbook-legend-rate'); } },
      ],
      plots: [{ kind: 'scope', x: 752, y: 290, w: 264, h: 100, color: '#5b4b8a', get label() { return msg('synthbook-legend-summed-wave'); } }],
      whiteouts: [{ x: 138, y: 478, w: 300, h: 32, get text() { return msg('synthbook-vespers-note'); }, stroke: '#5b4b8a' }],
      crossouts: [{ x: 470, y: 502, get wrong() { return msg('synthbook-vespers-crossed-out'); }, get right() { return msg('synthbook-vespers-instead'); }, rx: 690, ry: 500 }],
      keys: kbStd(36, 72),
    },
  },
];

// (the monosynths and the drum machines, each in a file of its own)
root.S88SynthbookPages = { CHAPTERS, PAGES: [...PAGES, ...root.S88SynthbookMonos(), ...root.S88SynthbookDrums()] };
})(typeof window !== 'undefined' ? window : globalThis);
