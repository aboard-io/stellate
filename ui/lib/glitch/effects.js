// @ts-check
// Sixteen data-authentic video glitch effects built on real JPEG DCT/Huffman
// stages, 16x16 half-pixel motion fields, YCbCr chroma timing, and bounded
// frame histories (<= 32 frames). Pure RGBA Uint8ClampedArray, no DOM. MIT
(function (root) {
'use strict';

/** @typedef {{ data: Uint8ClampedArray, w: number, h: number }} Frame */
/** @typedef {{ id: string, label: string, min?: number, max?: number, step?: number,
 *   unit: string, default: number | string, choices?: string[], words: string }} ControlSpec */
/** @typedef {{ id: string, name: string, category: string, history: number,
 *   about: string, controls: ControlSpec[] }} EffectSpec */

const Jpeg =
  (typeof module === 'object' && module.exports && require('./jpeg.js')) ||
  root.S88GlitchJpeg;
const Motion =
  (typeof module === 'object' && module.exports && require('./motion.js')) ||
  root.S88GlitchMotion;

const MAX_HISTORY = 32;

/** Deterministic 32-bit hash returning unsigned int. */
function hash32(a, b, c) {
  let h = (a ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (b >>> 0), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (c >>> 0), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}

/** Deterministic float in [0, 1). */
function rand01(a, b, c) {
  return hash32(a, b, c) / 4294967296;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

/** Normalize effect ID or display name to canonical kebab-case ID. */
function normId(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** @type {EffectSpec[]} */
const SPECS = [
  {
    id: 'jpeg-crush',
    name: 'JPEG crush',
    category: 'JPEG',
    history: 0,
    about: 'Quantize and decode actual 8x8 frequency coefficients across multiple passes.',
    controls: [
      { id: 'quality', label: 'Quality', min: 1, max: 95, step: 1, unit: '', default: 12,
        words: 'Lower values strip finer 8x8 frequencies and sharpen ringing.' },
      { id: 'passes', label: 'Passes', min: 1, max: 8, step: 1, unit: '', default: 3,
        words: 'How many times the picture is re-encoded through the 8x8 DCT.' },
      { id: 'chroma', label: 'Chroma', unit: '', default: '420', choices: ['444', '422', '420'],
        words: 'Colour subsampling format: 4:4:4 full, 4:2:2 half-wide, 4:2:0 quarter.' },
    ],
  },
  {
    id: 'broken-tables',
    name: 'Broken tables',
    category: 'JPEG',
    history: 0,
    about: 'Decode 8x8 DCT coefficients through mismatched quantization tables.',
    controls: [
      { id: 'tableScale', label: 'Table scale', min: 0.25, max: 8, step: 0.05, unit: 'x', default: 3.2,
        words: 'Multiplier applied to the decoder quantization table entries.' },
      { id: 'entries', label: 'Entries', min: 1, max: 64, step: 1, unit: '', default: 28,
        words: 'How many zigzag frequency bins receive the wrong table scale.' },
      { id: 'colour', label: 'Colour', min: 0, max: 100, step: 1, unit: '%', default: 65,
        words: 'How strongly chroma tables are mismatched relative to brightness.' },
    ],
  },
  {
    id: 'dc-drift',
    name: 'DC drift',
    category: 'JPEG',
    history: 0,
    about: 'Bias successive block brightness or chroma DC differences until reset.',
    controls: [
      { id: 'bias', label: 'Bias', min: -64, max: 64, step: 1, unit: '', default: 28,
        words: 'Signed step added to differential DC prediction along each run.' },
      { id: 'run', label: 'Run', min: 1, max: 128, step: 1, unit: 'blocks', default: 16,
        words: 'Number of consecutive 8x8 blocks that accumulate drift before reset.' },
      { id: 'channel', label: 'Channel', unit: '', default: 'Cb', choices: ['Y', 'Cb', 'Cr'],
        words: 'Component whose DC predictor drifts: Y brightness, Cb blue, Cr red.' },
    ],
  },
  {
    id: 'wrong-order',
    name: 'Wrong order',
    category: 'JPEG',
    history: 0,
    about: 'Permute coded 8x8 DCT blocks within a bounded scan distance before IDCT.',
    controls: [
      { id: 'distance', label: 'Distance', min: 1, max: 64, step: 1, unit: 'blocks', default: 16,
        words: 'Maximum block distance a coded block can jump in scan order.' },
      { id: 'affected', label: 'Affected', min: 0, max: 100, step: 1, unit: '%', default: 22,
        words: 'Share of coded blocks displaced from their true position.' },
      { id: 'hold', label: 'Hold', min: 1, max: 16, step: 1, unit: 'f', default: 4,
        words: 'Frames each block permutation holds before re-shuffling.' },
    ],
  },
  {
    id: 'restart-loss',
    name: 'Restart loss',
    category: 'JPEG',
    history: 8,
    about: 'Drop real JPEG Huffman entropy segments and recover cleanly at the next RST marker.',
    controls: [
      { id: 'interval', label: 'Interval', min: 1, max: 64, step: 1, unit: 'blocks', default: 16,
        words: 'MCUs between JPEG restart markers (DRI).' },
      { id: 'loss', label: 'Loss', min: 0, max: 100, step: 1, unit: '%', default: 18,
        words: 'Share of restart intervals whose entropy stream is damaged.' },
      { id: 'conceal', label: 'Conceal', min: 0, max: 8, step: 1, unit: 'f', default: 3,
        words: 'Frames back to borrow concealed pixels from; 0 shifts or greys.' },
    ],
  },
  {
    id: 'datamosh',
    name: 'Datamosh',
    category: 'Motion',
    history: 32,
    about: 'Apply measured 16x16 motion vectors to a stale reference picture with suppressed residuals.',
    controls: [
      { id: 'vectorGain', label: 'Vector gain', min: 0, max: 4, step: 0.05, unit: 'x', default: 1.8,
        words: 'Scale factor on measured block motion vectors.' },
      { id: 'residual', label: 'Residual', min: 0, max: 100, step: 1, unit: '%', default: 10,
        words: 'How much true prediction residual returns each frame.' },
      { id: 'reset', label: 'Reset', min: 1, max: 64, step: 1, unit: 'f', default: 24,
        words: 'Frames between clean I-frame resets.' },
    ],
  },
  {
    id: 'lost-p-frames',
    name: 'Lost P frames',
    category: 'Motion',
    history: 32,
    about: 'Omit predicted block updates in bursts and decode against stale references.',
    controls: [
      { id: 'loss', label: 'Loss', min: 0, max: 100, step: 1, unit: '%', default: 55,
        words: 'Likelihood of entering a dropped-update burst.' },
      { id: 'burst', label: 'Burst', min: 1, max: 12, step: 1, unit: 'f', default: 6,
        words: 'Consecutive frames affected by each prediction drop.' },
      { id: 'refresh', label: 'Refresh', min: 2, max: 64, step: 1, unit: 'f', default: 24,
        words: 'Frames between full reference refreshes.' },
    ],
  },
  {
    id: 'vector-freeze',
    name: 'Vector freeze',
    category: 'Motion',
    history: 32,
    about: 'Capture one measured motion field and keep driving later frames with it.',
    controls: [
      { id: 'hold', label: 'Hold', min: 1, max: 32, step: 1, unit: 'f', default: 12,
        words: 'Frames to hold the captured motion field before re-measuring.' },
      { id: 'gain', label: 'Gain', min: -3, max: 3, step: 0.05, unit: 'x', default: 1.5,
        words: 'Signed multiplier on the held motion vectors.' },
      { id: 'residual', label: 'Residual', min: 0, max: 100, step: 1, unit: '%', default: 14,
        words: 'Residual detail blended back over the warped reference.' },
    ],
  },
  {
    id: 'interlace',
    name: 'Interlace',
    category: 'Signal',
    history: 6,
    about: 'Weave alternate scanlines from two different moments in time.',
    controls: [
      { id: 'gap', label: 'Gap', min: 1, max: 6, step: 1, unit: 'f', default: 2,
        words: 'Frames between the even and odd fields.' },
      { id: 'field', label: 'Field', unit: '', default: 'odd', choices: ['odd', 'even'],
        words: 'Which set of scanlines comes from the earlier frame.' },
      { id: 'mix', label: 'Mix', min: 0, max: 100, step: 1, unit: '%', default: 90,
        words: 'Strength of the woven field relative to the live frame.' },
    ],
  },
  {
    id: 'head-switch',
    name: 'Head switch',
    category: 'Tape',
    history: 0,
    about: 'Displace lower scanlines horizontally at the rotary tape head switching seam.',
    controls: [
      { id: 'height', label: 'Height', min: 1, max: 25, step: 1, unit: '%', default: 12,
        words: 'Share of the bottom of the frame below the head-switching seam.' },
      { id: 'slip', label: 'Slip', min: -96, max: 96, step: 1, unit: 'px', default: 58,
        words: 'Horizontal pixel shift of the switched lower band.' },
      { id: 'jitter', label: 'Jitter', min: 0, max: 24, step: 1, unit: 'px', default: 18,
        words: 'Per-line timing jitter inside the head-switching band.' },
    ],
  },
  {
    id: 'chroma-delay',
    name: 'Chroma delay',
    category: 'Signal',
    history: 0,
    about: 'Delay and soften Cb and Cr colour channels separately from sharp Y brightness.',
    controls: [
      { id: 'cb', label: 'Cb', min: -32, max: 32, step: 1, unit: 'px', default: -9,
        words: 'Horizontal shift of the blue-difference chroma channel.' },
      { id: 'cr', label: 'Cr', min: -32, max: 32, step: 1, unit: 'px', default: 11,
        words: 'Horizontal shift of the red-difference chroma channel.' },
      { id: 'blur', label: 'Blur', min: 0, max: 12, step: 1, unit: 'px', default: 4,
        words: 'Horizontal low-pass smear on chroma channels only.' },
    ],
  },
  {
    id: 'sync-loss',
    name: 'Sync loss',
    category: 'Signal',
    history: 0,
    about: 'Slip horizontal line starts and roll the vertical raster when sync lock drops.',
    controls: [
      { id: 'drift', label: 'Drift', min: -64, max: 64, step: 1, unit: 'px', default: 30,
        words: 'Peak horizontal line-start slip during unlocked bands.' },
      { id: 'roll', label: 'Roll', min: -2, max: 2, step: 0.05, unit: 'screens/s', default: 0.35,
        words: 'Vertical raster roll rate in screens per second.' },
      { id: 'lock', label: 'Lock', min: 0, max: 100, step: 1, unit: '%', default: 58,
        words: 'How strongly the sync loop holds straight regions steady.' },
    ],
  },
  {
    id: 'buffer-reuse',
    name: 'Buffer reuse',
    category: 'Memory',
    history: 32,
    about: 'Read persistent stale tiles from older decoded frames in the ring buffer.',
    controls: [
      { id: 'age', label: 'Age', min: 1, max: 32, step: 1, unit: 'f', default: 10,
        words: 'How many frames back reused tiles are fetched from.' },
      { id: 'tile', label: 'Tile', min: 8, max: 128, step: 8, unit: 'px', default: 32,
        words: 'Square tile size in pixels.' },
      { id: 'reuse', label: 'Reuse', min: 0, max: 100, step: 1, unit: '%', default: 24,
        words: 'Share of tiles reading stale memory from the earlier frame.' },
    ],
  },
  {
    id: 'pixel-sort',
    name: 'Pixel sort',
    category: 'Pixel',
    history: 0,
    about: 'Sort only contiguous pixel runs whose brightness falls inside [low, high].',
    controls: [
      { id: 'low', label: 'Low', min: 0, max: 255, step: 1, unit: '', default: 42,
        words: 'Minimum luma threshold that begins a sortable run.' },
      { id: 'high', label: 'High', min: 0, max: 255, step: 1, unit: '', default: 255,
        words: 'Maximum luma threshold that stays inside a sortable run.' },
      { id: 'axis', label: 'Axis', unit: '', default: 'X', choices: ['X', 'Y'],
        words: 'Direction of pixel runs: X horizontal, Y vertical.' },
      { id: 'length', label: 'Length', min: 2, max: 512, step: 1, unit: 'px', default: 320,
        words: 'Maximum pixel length of any single sorted run.' },
    ],
  },
  {
    id: 'feedback',
    name: 'Feedback',
    category: 'Signal',
    history: 32,
    about: 'Zoom, rotate, and blend the delayed output back into the input without blowing out.',
    controls: [
      { id: 'return', label: 'Return', min: 0, max: 99, step: 1, unit: '%', default: 68,
        words: 'Amount of delayed output fed back into the current frame.' },
      { id: 'zoom', label: 'Zoom', min: 90, max: 110, step: 0.5, unit: '%', default: 103.5,
        words: 'Scale applied to the feedback frame each tap.' },
      { id: 'turn', label: 'Turn', min: -15, max: 15, step: 0.25, unit: 'deg', default: 2.5,
        words: 'Rotation angle applied to the feedback frame each tap.' },
      { id: 'delay', label: 'Delay', min: 1, max: 8, step: 1, unit: 'f', default: 2,
        words: 'Frame delay in the feedback loop.' },
    ],
  },
  {
    id: 'dropout',
    name: 'Dropout',
    category: 'Tape',
    history: 0,
    about: 'Compensate damaged magnetic tape runs by repeating earlier scanlines.',
    controls: [
      { id: 'length', label: 'Length', min: 2, max: 256, step: 1, unit: 'px', default: 128,
        words: 'Maximum horizontal pixel length of each tape dropout streak.' },
      { id: 'density', label: 'Density', min: 0, max: 100, step: 1, unit: '%', default: 36,
        words: 'How frequently dropouts strike across the frame.' },
      { id: 'lineOffset', label: 'Line offset', min: 1, max: 12, step: 1, unit: 'px', default: 5,
        words: 'How many scanlines above to copy compensation pixels from.' },
    ],
  },
];

/** @typedef {{ name: string, level: 'mild'|'strong'|'ruined', settings: Record<string, any> }} Preset */
/** Three plain-word menu presets beyond default (mild, strong, ruined) for every effect.
 * @type {Record<string, Preset[]>} */
const PRESETS = {
  'jpeg-crush': [
    { name: 'Soft web', level: 'mild', settings: { quality: 32, passes: 2, chroma: '420' } },
    { name: 'Heavy re-save', level: 'strong', settings: { quality: 7, passes: 4, chroma: '420' } },
    { name: 'Deep fried', level: 'ruined', settings: { quality: 2, passes: 7, chroma: '420' } },
  ],
  'broken-tables': [
    { name: 'Ringing edges', level: 'mild', settings: { tableScale: 1.8, entries: 18, colour: 35 } },
    { name: 'Wrong matrix', level: 'strong', settings: { tableScale: 4.5, entries: 40, colour: 80 } },
    { name: 'Shattered grid', level: 'ruined', settings: { tableScale: 7.5, entries: 60, colour: 100 } },
  ],
  'dc-drift': [
    { name: 'Slight hue slip', level: 'mild', settings: { bias: 14, run: 10, channel: 'Cb' } },
    { name: 'Neon bands', level: 'strong', settings: { bias: 38, run: 28, channel: 'Cr' } },
    { name: 'Runaway luma', level: 'ruined', settings: { bias: 58, run: 64, channel: 'Y' } },
  ],
  'wrong-order': [
    { name: 'Loose tiles', level: 'mild', settings: { distance: 6, affected: 10, hold: 6 } },
    { name: 'Torn blocks', level: 'strong', settings: { distance: 26, affected: 36, hold: 3 } },
    { name: 'Scrambled deck', level: 'ruined', settings: { distance: 56, affected: 72, hold: 2 } },
  ],
  'restart-loss': [
    { name: 'Single drop', level: 'mild', settings: { interval: 24, loss: 8, conceal: 4 } },
    { name: 'Broken stream', level: 'strong', settings: { interval: 12, loss: 32, conceal: 2 } },
    { name: 'Lost signal', level: 'ruined', settings: { interval: 6, loss: 65, conceal: 0 } },
  ],
  'datamosh': [
    { name: 'Soft melt', level: 'mild', settings: { vectorGain: 1.1, residual: 35, reset: 16 } },
    { name: 'Heavy bloom', level: 'strong', settings: { vectorGain: 2.4, residual: 5, reset: 28 } },
    { name: 'Total smear', level: 'ruined', settings: { vectorGain: 3.8, residual: 0, reset: 32 } },
  ],
  'lost-p-frames': [
    { name: 'Brief stutter', level: 'mild', settings: { loss: 25, burst: 3, refresh: 16 } },
    { name: 'Dropped beats', level: 'strong', settings: { loss: 65, burst: 7, refresh: 24 } },
    { name: 'Starved feed', level: 'ruined', settings: { loss: 95, burst: 11, refresh: 32 } },
  ],
  'vector-freeze': [
    { name: 'Short glide', level: 'mild', settings: { hold: 6, gain: 0.9, residual: 35 } },
    { name: 'Locked drift', level: 'strong', settings: { hold: 18, gain: 2.1, residual: 8 } },
    { name: 'Reverse pull', level: 'ruined', settings: { hold: 28, gain: -2.6, residual: 2 } },
  ],
  'interlace': [
    { name: 'Fine comb', level: 'mild', settings: { gap: 1, field: 'odd', mix: 55 } },
    { name: 'Broadcast weave', level: 'strong', settings: { gap: 3, field: 'odd', mix: 95 } },
    { name: 'Wide double', level: 'ruined', settings: { gap: 6, field: 'even', mix: 100 } },
  ],
  'head-switch': [
    { name: 'Worn VCR', level: 'mild', settings: { height: 8, slip: 26, jitter: 8 } },
    { name: 'Bent bottom', level: 'strong', settings: { height: 14, slip: 72, jitter: 20 } },
    { name: 'Chewed ribbon', level: 'ruined', settings: { height: 22, slip: 94, jitter: 24 } },
  ],
  'chroma-delay': [
    { name: 'Old cable', level: 'mild', settings: { cb: -4, cr: 5, blur: 2 } },
    { name: 'Third copy VHS', level: 'strong', settings: { cb: -16, cr: 18, blur: 6 } },
    { name: 'Colour spill', level: 'ruined', settings: { cb: -28, cr: 30, blur: 11 } },
  ],
  'sync-loss': [
    { name: 'Shaky lock', level: 'mild', settings: { drift: 14, roll: 0.1, lock: 78 } },
    { name: 'Rolling hold', level: 'strong', settings: { drift: 42, roll: 0.65, lock: 42 } },
    { name: 'No sync', level: 'ruined', settings: { drift: 62, roll: 1.5, lock: 12 } },
  ],
  'buffer-reuse': [
    { name: 'Memory echo', level: 'mild', settings: { age: 5, tile: 32, reuse: 12 } },
    { name: 'Stale patches', level: 'strong', settings: { age: 14, tile: 24, reuse: 42 } },
    { name: 'Ghost frame', level: 'ruined', settings: { age: 26, tile: 16, reuse: 72 } },
  ],
  'pixel-sort': [
    { name: 'Bright fringes', level: 'mild', settings: { low: 135, high: 235, axis: 'X', length: 96 } },
    { name: 'Long streaks', level: 'strong', settings: { low: 55, high: 242, axis: 'X', length: 320 } },
    { name: 'Melting rain', level: 'ruined', settings: { low: 35, high: 248, axis: 'Y', length: 480 } },
  ],
  'feedback': [
    { name: 'Soft trail', level: 'mild', settings: { return: 48, zoom: 101.5, turn: 1.0, delay: 1 } },
    { name: 'Spinning echo', level: 'strong', settings: { return: 78, zoom: 105, turn: 4.5, delay: 3 } },
    { name: 'Deep vortex', level: 'ruined', settings: { return: 92, zoom: 108, turn: 10, delay: 5 } },
  ],
  'dropout': [
    { name: 'Dusty tape', level: 'mild', settings: { length: 56, density: 16, lineOffset: 3 } },
    { name: 'Comet storm', level: 'strong', settings: { length: 168, density: 52, lineOffset: 6 } },
    { name: 'Shedding oxide', level: 'ruined', settings: { length: 248, density: 84, lineOffset: 10 } },
  ],
};

/** @type {Record<string, EffectSpec & { presets: Preset[] }>} */
const SPEC_BY_ID = Object.create(null);
for (const s of SPECS) {
  /** @type {any} */ (s).presets = PRESETS[s.id] || [];
  SPEC_BY_ID[s.id] = /** @type {any} */ (s);
}

/** Resolve merged numeric/choice control values with optional scalar or map `drive`. */
function resolveParams(spec, settings, drive) {
  /** @type {Record<string, any>} */
  const out = {};
  const isMap = drive && typeof drive === 'object';
  const scalar = typeof drive === 'number' && Number.isFinite(drive) ? clamp(drive, 0, 2) : 1;
  for (const c of spec.controls) {
    let v = settings && settings[c.id] != null ? settings[c.id] : c.default;
    if (c.choices) {
      out[c.id] = c.choices.includes(String(v)) ? String(v) : c.default;
    } else {
      v = Number(v);
      if (!Number.isFinite(v)) v = Number(c.default);
      if (isMap && drive[c.id] != null) {
        const dv = Number(drive[c.id]);
        if (Number.isFinite(dv)) v = dv;
      }
      out[c.id] = clamp(v, c.min, c.max);
    }
  }
  out._drive = scalar;
  return out;
}

/** Bounded ring buffer of RGBA frames (reuses typed arrays, zero per-frame alloc). */
function createRing(capacity) {
  const cap = Math.max(1, Math.min(MAX_HISTORY + 1, capacity | 0));
  let w = 0;
  let h = 0;
  /** @type {Uint8ClampedArray[]} */
  let slots = [];
  let head = 0;
  let count = 0;

  const ensure = (fw, fh) => {
    if (w === fw && h === fh && slots.length === cap) return;
    w = fw;
    h = fh;
    slots = new Array(cap);
    for (let i = 0; i < cap; i++) {
      slots[i] = new Uint8ClampedArray(w * h * 4);
    }
    head = 0;
    count = 0;
  };

  const push = data => {
    slots[head].set(data);
    head = (head + 1) % cap;
    if (count < cap) count++;
  };

  /** Get frame `age` steps ago (age=1 is most recently pushed). */
  const get = age => {
    if (count === 0) return null;
    const a = Math.max(1, Math.min(count, age | 0));
    const idx = (head - a + cap) % cap;
    return slots[idx];
  };

  const reset = () => {
    head = 0;
    count = 0;
  };

  return { ensure, push, get, reset };
}

/** Fast horizontal box blur on a Uint8Array plane (in-place via scratch row). */
function blurPlaneX(plane, w, h, radius, rowBuf) {
  if (radius <= 0) return;
  const r = Math.min(radius | 0, w - 1);
  const span = r * 2 + 1;
  const inv = Math.round(65536 / span);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = plane[row] * (r + 1);
    for (let x = 1; x <= r; x++) {
      sum += plane[row + (x < w ? x : w - 1)];
    }
    for (let x = 0; x < w; x++) {
      rowBuf[x] = (sum * inv + 32768) >> 16;
      const addX = x + r + 1;
      const subX = x - r;
      sum += plane[row + (addX < w ? addX : w - 1)];
      sum -= plane[row + (subX >= 0 ? subX : 0)];
    }
    plane.set(rowBuf.subarray(0, w), row);
  }
}

/**
 * Create a deterministic, stateful glitch effect instance.
 * @param {string} name
 * @param {Record<string, any>} [settings]
 * @param {number} [seed]
 */
function make(name, settings, seed) {
  const id = normId(name);
  const spec = SPEC_BY_ID[id];
  if (!spec) {
    throw new Error('Unknown glitch effect: ' + name);
  }
  const baseSeed = ((seed == null ? 1337 : seed) | 0) >>> 0;
  const baseSettings = settings ? Object.assign({}, settings) : {};

  let w = 0;
  let h = 0;
  let out = new Uint8ClampedArray(0);
  let tmp = new Uint8ClampedArray(0);
  let jpegSc = null;
  let motSc = null;
  let ring = null;
  let refBuf = null;
  let prevSrcBuf = null;
  let frozenMv = null;
  let workY = null;
  let workCb = null;
  let workCr = null;
  let rowBuf = null;
  let lumaBuf = null;
  let sortVals = null;
  let sortIdx = null;
  let bucketCounts = null;
  let bucketOff = null;
  let tmpOrder = null;
  let permMap = null;
  let permY = null;
  let permCb = null;
  let permCr = null;
  let blockMask = null;
  let prevFrameKey = -1e9;
  let hasRef = false;
  let hasPrevSrc = false;

  const ensureSize = (fw, fh) => {
    if (w === fw && h === fh) return;
    w = fw;
    h = fh;
    const n = w * h;
    out = new Uint8ClampedArray(n * 4);
    tmp = new Uint8ClampedArray(n * 4);
    if (
      id === 'jpeg-crush' ||
      id === 'broken-tables' ||
      id === 'dc-drift' ||
      id === 'wrong-order' ||
      id === 'restart-loss'
    ) {
      jpegSc = Jpeg.createScratch(w, h);
    }
    if (id === 'datamosh' || id === 'lost-p-frames' || id === 'vector-freeze') {
      motSc = Motion.createScratch(w, h);
      refBuf = new Uint8ClampedArray(n * 4);
      prevSrcBuf = new Uint8ClampedArray(n * 4);
      blockMask = new Uint8Array(motSc.mbCount);
      frozenMv = {
        cols: motSc.cols,
        rows: motSc.rows,
        w,
        h,
        vx: new Int16Array(motSc.mbCount),
        vy: new Int16Array(motSc.mbCount),
        sad: new Uint32Array(motSc.mbCount),
      };
    }
    if (id === 'chroma-delay') {
      workY = new Uint8Array(n);
      workCb = new Uint8Array(n);
      workCr = new Uint8Array(n);
      rowBuf = new Uint8Array(Math.max(w, h));
    }
    if (id === 'pixel-sort') {
      const maxDim = Math.max(w, h);
      lumaBuf = new Uint8Array(maxDim);
      sortVals = new Uint8Array(512);
      sortIdx = new Int32Array(512);
      bucketCounts = new Int32Array(256);
      bucketOff = new Int32Array(256);
      tmpOrder = new Int32Array(512);
    }
    if (id === 'interlace') ring = createRing(7);
    else if (id === 'restart-loss') ring = createRing(9);
    else if (id === 'buffer-reuse') ring = createRing(MAX_HISTORY + 1);
    else if (id === 'feedback') ring = createRing(9);
    if (ring) ring.ensure(w, h);
    hasRef = false;
    hasPrevSrc = false;
    prevFrameKey = -1e9;
  };

  const reset = () => {
    if (ring) ring.reset();
    hasRef = false;
    hasPrevSrc = false;
    prevFrameKey = -1e9;
  };

  // Compute concrete history depth for this instance's settings (bounded <= 32).
  const initP = resolveParams(spec, baseSettings, 1);
  let history = spec.history;
  if (id === 'restart-loss') history = Math.min(MAX_HISTORY, initP.conceal | 0);
  else if (id === 'interlace') history = Math.min(MAX_HISTORY, initP.gap | 0);
  else if (id === 'buffer-reuse') history = Math.min(MAX_HISTORY, initP.age | 0);
  else if (id === 'datamosh') history = Math.min(MAX_HISTORY, initP.reset | 0);
  else if (id === 'lost-p-frames') history = Math.min(MAX_HISTORY, initP.refresh | 0);
  else if (id === 'vector-freeze') history = Math.min(MAX_HISTORY, initP.hold | 0);
  else if (id === 'feedback') history = MAX_HISTORY;

  /**
   * Process one RGBA frame deterministically.
   * @param {Frame} input
   * @param {number} [t] frame index (0, 1, 2, ...)
   * @param {number | Record<string, number>} [drive]
   * @returns {Frame}
   */
  const frame = (input, t, drive) => {
    const fw = input.w | 0;
    const fh = input.h | 0;
    ensureSize(fw, fh);
    const p = resolveParams(spec, baseSettings, drive);
    const d = p._drive;
    const fIdx = Math.round(t == null ? 0 : t) | 0;

    if (d <= 0.0001) {
      out.set(input.data);
      if (ring && (id === 'interlace' || id === 'restart-loss' || id === 'buffer-reuse')) {
        ring.push(input.data);
      } else if (ring && id === 'feedback') {
        ring.push(out);
      }
      if (refBuf) {
        refBuf.set(input.data);
        prevSrcBuf.set(input.data);
        hasRef = true;
        hasPrevSrc = true;
      }
      return { data: out, w, h };
    }

    // ---- 1. JPEG CRUSH ----
    if (id === 'jpeg-crush') {
      const qEff = clamp(Math.round(95 - (95 - p.quality) * clamp(d, 0, 1.2)), 1, 95);
      const passes = Math.max(1, Math.min(8, Math.round(p.passes)));
      return Jpeg.crushPasses(input, qEff, passes, p.chroma, jpegSc, out);
    }

    // ---- 2. BROKEN TABLES ----
    if (id === 'broken-tables') {
      const enc = Jpeg.encode(input, 55, { chroma: '420', skipBytes: true, scratch: jpegSc });
      const badY = new Uint8Array(enc.tables.y);
      const badC = new Uint8Array(enc.tables.c);
      const entries = Math.max(1, Math.min(64, Math.round(p.entries)));
      const scale = 1 + (p.tableScale - 1) * d;
      const colMix = (p.colour / 100) * clamp(d, 0, 1.5);
      // Keep DC (zig 0) intact so overall luminance stays anchored; mismatch AC bins!
      for (let zi = 1; zi < entries; zi++) {
        const ni = Jpeg.ZIGZAG[zi];
        const j = 0.75 + 0.5 * rand01(baseSeed, fIdx >> 2, zi);
        const sy = Math.round(badY[ni] * scale * j);
        badY[ni] = sy < 1 ? 1 : (sy > 255 ? 255 : sy);
        const scScale = 1 + (scale * 1.35 * j - 1) * colMix;
        const sc = Math.round(badC[ni] * scScale);
        badC[ni] = sc < 1 ? 1 : (sc > 255 ? 255 : sc);
      }
      Jpeg.decodeCoeffs(enc.coeffs, {
        tables: { y: badY, c: badC },
        scratch: jpegSc,
        out,
      });
      return { data: out, w, h };
    }

    // ---- 3. DC DRIFT ----
    if (id === 'dc-drift') {
      const enc = Jpeg.encode(input, 68, { chroma: '420', skipBytes: true, scratch: jpegSc });
      const runLen = Math.max(1, Math.min(128, Math.round(p.run)));
      const bias = p.bias * d;
      const ch = p.channel;
      const arr = ch === 'Y' ? enc.coeffs.y : (ch === 'Cr' ? enc.coeffs.cr : enc.coeffs.cb);
      const blocks = ch === 'Y' ? enc.coeffs.blocksY : enc.coeffs.blocksC;
      const bandSeed = hash32(baseSeed, fIdx >> 1, 71);
      const numRuns = Math.max(1, Math.ceil(blocks / runLen));
      const guaranteed = Math.abs(bias) >= 1 ? (hash32(baseSeed, fIdx >> 1, 13) % numRuns) : -1;
      let acc = 0;
      let active = false;
      for (let b = 0; b < blocks; b++) {
        const posInRun = b % runLen;
        if (posInRun === 0) {
          acc = 0;
          const runIdx = Math.floor(b / runLen);
          // Trigger drift on ~36% of runs (localized horizontal bands, never whole-frame tint).
          active = runIdx === guaranteed || rand01(bandSeed, runIdx, 19) < 0.36;
        }
        if (active) {
          const step = Math.round((bias * (posInRun + 1)) / Math.max(4, runLen * 0.42));
          acc = clamp(step, -180, 180);
          arr[b * 64] = clamp(arr[b * 64] + acc, -2047, 2047);
        }
      }
      Jpeg.decodeCoeffs(enc.coeffs, { tables: enc.tables, scratch: jpegSc, out });
      return { data: out, w, h };
    }

    // ---- 4. WRONG ORDER ----
    if (id === 'wrong-order') {
      const enc = Jpeg.encode(input, 72, { chroma: '420', skipBytes: true, scratch: jpegSc });
      const hold = Math.max(1, Math.min(16, Math.round(p.hold)));
      const phase = Math.floor(fIdx / hold);
      const dist = Math.max(1, Math.min(64, Math.round(p.distance)));
      const aff = clamp((p.affected / 100) * d, 0, 1);
      const blocksC = enc.coeffs.blocksC;
      const yPerMcu = enc.coeffs.sx * enc.coeffs.sy;
      if (!permMap || permMap.length < blocksC) permMap = new Int32Array(blocksC);
      for (let i = 0; i < blocksC; i++) permMap[i] = i;

      // Permute short contiguous strips (2..3 MCUs) within `dist` matching `affected`%.
      let m = 0;
      const trig = aff * 0.16;
      while (m < blocksC) {
        const r = rand01(baseSeed, phase, m);
        if (r < trig) {
          const strip = 2 + (hash32(baseSeed, phase, m + 9) & 1);
          const jump = (hash32(baseSeed, phase, m + 31) % (dist * 2 + 1)) - dist;
          const target = clamp(m + (jump === 0 ? 1 : jump), 0, blocksC - strip);
          for (let s = 0; s < strip && m + s < blocksC && target + s < blocksC; s++) {
            const a = m + s;
            const b = target + s;
            const tmpIdx = permMap[a];
            permMap[a] = permMap[b];
            permMap[b] = tmpIdx;
          }
          m += strip;
        } else {
          m++;
        }
      }

      // Copy permuted MCU blocks using preallocated scratch arrays (zero per-frame alloc).
      const yLen = enc.coeffs.y.length;
      const cLen = enc.coeffs.cb.length;
      if (!permY || permY.length < yLen) {
        permY = new Int16Array(yLen);
        permCb = new Int16Array(cLen);
        permCr = new Int16Array(cLen);
      }
      permY.set(enc.coeffs.y);
      permCb.set(enc.coeffs.cb);
      permCr.set(enc.coeffs.cr);
      const yStride = yPerMcu * 64;
      for (let i = 0; i < blocksC; i++) {
        const srcM = permMap[i];
        if (srcM === i) continue;
        enc.coeffs.y.set(permY.subarray(srcM * yStride, srcM * yStride + yStride), i * yStride);
        enc.coeffs.cb.set(permCb.subarray(srcM * 64, srcM * 64 + 64), i * 64);
        enc.coeffs.cr.set(permCr.subarray(srcM * 64, srcM * 64 + 64), i * 64);
      }
      Jpeg.decodeCoeffs(enc.coeffs, { tables: enc.tables, scratch: jpegSc, out });
      return { data: out, w, h };
    }

    // ---- 5. RESTART LOSS ----
    if (id === 'restart-loss') {
      const interval = Math.max(1, Math.min(64, Math.round(p.interval)));
      const lossFrac = clamp((p.loss / 100) * d, 0, 1);
      const concealAge = Math.max(0, Math.min(8, Math.round(p.conceal)));
      const concealFrame = concealAge > 0 ? ring.get(concealAge) : null;
      const enc = Jpeg.encode(input, 62, {
        chroma: '420',
        restartInterval: interval,
        scratch: jpegSc,
      });
      const bytes = enc.bytes;
      const rst = enc.marks.rst;
      const segCount = rst.length + 1;
      const sosDataStart = enc.marks.sos + 14;
      const eoiPos = enc.marks.eoi;

      for (let seg = 0; seg < segCount; seg++) {
        if (rand01(baseSeed, fIdx, seg * 13 + 5) >= lossFrac) continue;
        const segStart = seg === 0 ? sosDataStart : rst[seg - 1] + 2;
        const segEnd = seg < rst.length ? rst[seg] : eoiPos;
        const segLen = segEnd - segStart;
        if (segLen < 6) continue;
        // Corrupt real entropy bytes inside this restart interval without touching RST markers!
        const hitAt = segStart + Math.floor(rand01(baseSeed, fIdx, seg * 29 + 1) * (segLen * 0.45));
        const corruptLen = Math.min(segEnd - hitAt, Math.max(4, Math.floor(segLen * 0.35)));
        for (let k = 0; k < corruptLen; k++) {
          const val = (bytes[hitAt + k] ^ (0x5a + ((k * 37) & 0x7f))) & 0xff;
          // Never synthesize accidental 0xFF markers so real RST marker sync is preserved.
          bytes[hitAt + k] = val === 0xff ? 0xfe : val;
        }
      }

      const dec = Jpeg.decode(bytes, {
        conceal: concealFrame,
        concealMode: concealFrame ? 'hold' : 'shift',
        scratch: jpegSc,
        out,
      });
      ring.push(input.data);
      return { data: dec ? dec.data : out, w, h };
    }

    // ---- 6. DATAMOSH ----
    if (id === 'datamosh') {
      const resetEvery = Math.max(1, Math.min(MAX_HISTORY, Math.round(p.reset)));
      const gain = p.vectorGain * d;
      const rMix = clamp(p.residual / 100, 0, 1);
      const isI = !hasRef || !hasPrevSrc || fIdx % resetEvery === 0 || fIdx <= prevFrameKey;
      if (isI) {
        refBuf.set(input.data);
        prevSrcBuf.set(input.data);
        out.set(input.data);
        hasRef = true;
        hasPrevSrc = true;
        prevFrameKey = fIdx;
        return { data: out, w, h };
      }
      const mv = Motion.estimate({ data: prevSrcBuf, w, h }, input, { range: 16, scratch: motSc });
      Motion.warp({ data: refBuf, w, h }, mv, { gain, out });
      if (rMix > 0) {
        const pred = Motion.warp({ data: prevSrcBuf, w, h }, mv, { gain: 1, out: motSc.pred });
        const rm = Math.round(rMix * 256);
        const cur = input.data;
        const pr = pred.data;
        const n = w * h * 4;
        for (let i = 0; i < n; i += 4) {
          out[i] = out[i] + (((cur[i] - pr[i]) * rm) >> 8);
          out[i + 1] = out[i + 1] + (((cur[i + 1] - pr[i + 1]) * rm) >> 8);
          out[i + 2] = out[i + 2] + (((cur[i + 2] - pr[i + 2]) * rm) >> 8);
          out[i + 3] = 255;
        }
      }
      refBuf.set(out);
      prevSrcBuf.set(input.data);
      prevFrameKey = fIdx;
      return { data: out, w, h };
    }

    // ---- 7. LOST P FRAMES ----
    if (id === 'lost-p-frames') {
      const refresh = Math.max(2, Math.min(MAX_HISTORY, Math.round(p.refresh)));
      const burst = Math.max(1, Math.min(12, Math.round(p.burst)));
      const lossFrac = clamp((p.loss / 100) * d, 0, 1);
      const isI = !hasRef || !hasPrevSrc || fIdx % refresh === 0 || fIdx <= prevFrameKey;
      if (isI) {
        refBuf.set(input.data);
        prevSrcBuf.set(input.data);
        out.set(input.data);
        hasRef = true;
        hasPrevSrc = true;
        prevFrameKey = fIdx;
        return { data: out, w, h };
      }
      const burstId = Math.floor(fIdx / burst);
      const inBurst =
        lossFrac > 0 &&
        (rand01(baseSeed, burstId, 43) < lossFrac || (lossFrac >= 0.45 && (burstId & 1) === 1));
      const mv = Motion.estimate({ data: prevSrcBuf, w, h }, input, { range: 16, scratch: motSc });
      if (!inBurst) {
        // Decode P-frame residual against stale reference so error trails persist until refresh.
        const pred = Motion.warp({ data: prevSrcBuf, w, h }, mv, { gain: 1, out: motSc.pred });
        Motion.warp({ data: refBuf, w, h }, mv, { gain: 1, out });
        const cur = input.data;
        const pr = pred.data;
        const n = w * h * 4;
        for (let i = 0; i < n; i += 4) {
          out[i] = out[i] + (cur[i] - pr[i]);
          out[i + 1] = out[i + 1] + (cur[i + 1] - pr[i + 1]);
          out[i + 2] = out[i + 2] + (cur[i + 2] - pr[i + 2]);
          out[i + 3] = 255;
        }
      } else {
        // Selective block drop: ~65% of macroblocks omit residual updates (decoding against stale ref),
        // while remaining macroblocks update cleanly so it never looks like a simple pause!
        const mbCount = motSc.mbCount;
        const cols = motSc.cols;
        const rows = motSc.rows;
        for (let i = 0; i < mbCount; i++) {
          blockMask[i] = rand01(baseSeed, burstId, i + 101) < 0.65 ? 1 : 0;
        }
        Motion.warp({ data: refBuf, w, h }, mv, { gain: 1.5, out });
        const cur = input.data;
        for (let my = 0; my < rows; my++) {
          const by = my << 4;
          const limY = Math.min(16, h - by);
          for (let mx = 0; mx < cols; mx++) {
            if (blockMask[my * cols + mx]) continue;
            const bx = mx << 4;
            const limX = Math.min(16, w - bx);
            for (let y = 0; y < limY; y++) {
              const row = ((by + y) * w + bx) << 2;
              out.set(cur.subarray(row, row + (limX << 2)), row);
            }
          }
        }
      }
      refBuf.set(out);
      prevSrcBuf.set(input.data);
      prevFrameKey = fIdx;
      return { data: out, w, h };
    }

    // ---- 8. VECTOR FREEZE ----
    if (id === 'vector-freeze') {
      const hold = Math.max(1, Math.min(MAX_HISTORY, Math.round(p.hold)));
      const gain = p.gain * d;
      const rMix = clamp(p.residual / 100, 0, 1);
      const slot = ((fIdx % hold) + hold) % hold;
      if (!hasRef || !hasPrevSrc || slot === 0 || fIdx <= prevFrameKey) {
        if (hasPrevSrc && fIdx > prevFrameKey) {
          const mv = Motion.estimate({ data: prevSrcBuf, w, h }, input, { range: 16, scratch: motSc });
          frozenMv.vx.set(mv.vx);
          frozenMv.vy.set(mv.vy);
        } else {
          frozenMv.vx.fill(0);
          frozenMv.vy.fill(0);
        }
        refBuf.set(input.data);
        prevSrcBuf.set(input.data);
        out.set(input.data);
        hasRef = true;
        hasPrevSrc = true;
        prevFrameKey = fIdx;
        return { data: out, w, h };
      }
      if (slot === 1) {
        // Measure the real motion field right after reset and freeze it for the remaining hold frames.
        const mv = Motion.estimate({ data: prevSrcBuf, w, h }, input, { range: 16, scratch: motSc });
        frozenMv.vx.set(mv.vx);
        frozenMv.vy.set(mv.vy);
      }
      Motion.warp({ data: refBuf, w, h }, frozenMv, { gain, out });
      if (rMix > 0) {
        const pred = Motion.warp({ data: prevSrcBuf, w, h }, frozenMv, { gain: 1, out: motSc.pred });
        const rm = Math.round(rMix * 256);
        const cur = input.data;
        const pr = pred.data;
        const n = w * h * 4;
        for (let i = 0; i < n; i += 4) {
          out[i] = out[i] + (((cur[i] - pr[i]) * rm) >> 8);
          out[i + 1] = out[i + 1] + (((cur[i + 1] - pr[i + 1]) * rm) >> 8);
          out[i + 2] = out[i + 2] + (((cur[i + 2] - pr[i + 2]) * rm) >> 8);
          out[i + 3] = 255;
        }
      }
      refBuf.set(out);
      prevSrcBuf.set(input.data);
      prevFrameKey = fIdx;
      return { data: out, w, h };
    }

    // ---- 9. INTERLACE ----
    if (id === 'interlace') {
      const gap = Math.max(1, Math.min(6, Math.round(p.gap)));
      const parity = p.field === 'even' ? 0 : 1;
      const mix = Math.round(clamp((p.mix / 100) * d, 0, 1) * 256);
      const prev = ring.get(gap);
      const cur = input.data;
      if (!prev || mix === 0) {
        out.set(cur);
      } else {
        const rowBytes = w * 4;
        const inv = 256 - mix;
        for (let y = 0; y < h; y++) {
          const row = y * rowBytes;
          if ((y & 1) !== parity) {
            out.set(cur.subarray(row, row + rowBytes), row);
          } else if (mix >= 256) {
            out.set(prev.subarray(row, row + rowBytes), row);
          } else {
            for (let x = 0; x < rowBytes; x += 4) {
              const idx = row + x;
              out[idx] = (cur[idx] * inv + prev[idx] * mix) >> 8;
              out[idx + 1] = (cur[idx + 1] * inv + prev[idx + 1] * mix) >> 8;
              out[idx + 2] = (cur[idx + 2] * inv + prev[idx + 2] * mix) >> 8;
              out[idx + 3] = 255;
            }
          }
        }
      }
      ring.push(cur);
      return { data: out, w, h };
    }

    // ---- 10. HEAD SWITCH ----
    if (id === 'head-switch') {
      const cur = input.data;
      const bandH = Math.max(2, Math.round((h * clamp(p.height, 1, 25)) / 100));
      const seamY = h - bandH;
      const rowBytes = w * 4;
      // Top region stays 100% untouched (never whole-screen shake!).
      out.set(cur.subarray(0, seamY * rowBytes), 0);
      const slipBase = p.slip * d;
      const jitter = p.jitter * d;
      const seamNoiseRows = Math.max(3, Math.round(bandH * 0.45));
      for (let y = seamY; y < h; y++) {
        const rel = y - seamY;
        const norm = rel / Math.max(1, bandH - 1);
        // Strong curved bend right at the switching seam tapering through the lower band.
        const bend = 1.9 * (1 - norm) * (1 - norm) + 0.55;
        const jit = (rand01(baseSeed, fIdx, y * 7 + 3) - 0.5) * 2 * jitter;
        const dx = Math.round(slipBase * bend + jit);
        const shift = ((dx % w) + w) % w;
        const dstRow = y * rowBytes;
        const srcRow = y * rowBytes;
        if (shift === 0) {
          out.set(cur.subarray(srcRow, srcRow + rowBytes), dstRow);
        } else {
          const splitBytes = (w - shift) * 4;
          out.set(cur.subarray(srcRow + shift * 4, srcRow + rowBytes), dstRow);
          out.set(cur.subarray(srcRow, srcRow + shift * 4), dstRow + splitBytes);
        }
        // Authentic noisy VHS RF head-switch tear along the seam and lower band.
        const noiseEnv = rel < seamNoiseRows ? 1 - rel / seamNoiseRows : 0.25;
        if (noiseEnv > 0.1 && (jitter > 0 || Math.abs(slipBase) > 2)) {
          const rowSeed = hash32(baseSeed, fIdx * 31 + y, 97);
          let st = rowSeed;
          let runLeft = 0;
          let runVal = 0;
          for (let x = 0; x < w; x++) {
            if (runLeft <= 0) {
              st = (Math.imul(st, 1664525) + 1013904223) >>> 0;
              if ((st >>> 24) < Math.round(noiseEnv * 44)) {
                runLeft = 2 + ((st >>> 16) & 7);
                runVal = (st & 1) ? 185 + ((st >>> 8) & 63) : 14 + ((st >>> 8) & 31);
              }
            }
            if (runLeft > 0) {
              const p4 = dstRow + (x << 2);
              const mix = rel <= 1 ? 210 : 145;
              const inv = 256 - mix;
              out[p4] = (out[p4] * inv + runVal * mix) >> 8;
              out[p4 + 1] = (out[p4 + 1] * inv + runVal * mix) >> 8;
              out[p4 + 2] = (out[p4 + 2] * inv + runVal * mix) >> 8;
              runLeft--;
            }
          }
        }
      }
      return { data: out, w, h };
    }

    // ---- 11. CHROMA DELAY ----
    if (id === 'chroma-delay') {
      Jpeg.rgbaToYCbCr(input.data, w, h, workY, workCb, workCr);
      const cbShift = Math.round(p.cb * d);
      const crShift = Math.round(p.cr * d);
      const blurR = Math.round(p.blur * clamp(d, 0, 1.5));
      if (blurR > 0) {
        blurPlaneX(workCb, w, h, blurR, rowBuf);
        blurPlaneX(workCr, w, h, blurR, rowBuf);
      }
      const shiftPlane = (plane, dx) => {
        if (dx === 0) return;
        for (let y = 0; y < h; y++) {
          const row = y * w;
          for (let x = 0; x < w; x++) {
            const sx = clamp(x - dx, 0, w - 1);
            rowBuf[x] = plane[row + sx];
          }
          plane.set(rowBuf.subarray(0, w), row);
        }
      };
      shiftPlane(workCb, cbShift);
      shiftPlane(workCr, crShift);
      // Y plane is untouched -> luminance edges stay razor-sharp!
      Jpeg.yCbCrToRgba(workY, workCb, workCr, w, h, out);
      return { data: out, w, h };
    }

    // ---- 12. SYNC LOSS ----
    if (id === 'sync-loss') {
      const cur = input.data;
      const rowBytes = w * 4;
      const rollOff = Math.round(((fIdx / 30) * p.roll * h * d)) | 0;
      const vShift = ((rollOff % h) + h) % h;
      const lockFrac = clamp(p.lock / 100, 0, 1);
      const driftMax = p.drift * d;
      const blankBand = Math.abs(p.roll * d) > 0.02 ? Math.max(4, Math.round(h * 0.025)) : 0;

      // Damped horizontal sync PLL: locked regions stay straight; unlocked bands slip and snap back.
      let hErr = 0;
      let unlockedLeft = 0;
      let slope = 0;
      const bandH = Math.max(8, Math.round(h / 18));
      for (let y = 0; y < h; y++) {
        const sy = (y + vShift) % h;
        const dstRow = y * rowBytes;
        if (blankBand > 0 && sy < blankBand) {
          // Vertical blanking interval bar during vertical roll.
          out.fill(10, dstRow, dstRow + rowBytes);
          for (let x = 3; x < rowBytes; x += 4) out[dstRow + x] = 255;
          continue;
        }
        if (y % bandH === 0 && unlockedLeft <= 0) {
          const r = rand01(baseSeed, fIdx, y * 11 + 3);
          if (r > lockFrac) {
            const span = 0.55 + rand01(baseSeed, fIdx, y * 17 + 7) * 0.85;
            unlockedLeft = Math.max(4, Math.round(bandH * span));
            const sign = rand01(baseSeed, fIdx, y * 23 + 1) < 0.5 ? -1 : 1;
            slope = (sign * driftMax) / Math.max(3, unlockedLeft * 0.45);
          }
        }
        if (unlockedLeft > 0) {
          hErr = clamp(hErr + slope, -Math.abs(driftMax) * 1.35, Math.abs(driftMax) * 1.35);
          unlockedLeft--;
        } else {
          hErr *= 0.52;
          if (Math.abs(hErr) < 0.8) hErr = 0;
        }
        const dx = Math.round(hErr);
        const shift = ((dx % w) + w) % w;
        const srcRow = sy * rowBytes;
        if (shift === 0) {
          out.set(cur.subarray(srcRow, srcRow + rowBytes), dstRow);
        } else {
          const splitBytes = (w - shift) * 4;
          out.set(cur.subarray(srcRow + shift * 4, srcRow + rowBytes), dstRow);
          out.set(cur.subarray(srcRow, srcRow + shift * 4), dstRow + splitBytes);
        }
      }
      return { data: out, w, h };
    }

    // ---- 13. BUFFER REUSE ----
    if (id === 'buffer-reuse') {
      const age = Math.max(1, Math.min(MAX_HISTORY, Math.round(p.age)));
      const tile = Math.max(8, Math.min(128, Math.round(p.tile)));
      const reuseFrac = clamp((p.reuse / 100) * d, 0, 1);
      const old = ring.get(age);
      const cur = input.data;
      out.set(cur);
      if (old && reuseFrac > 0) {
        // Persistent tile selection (updates slowly every 6 frames, never flickering every frame!).
        const epoch = Math.floor(fIdx / 6);
        const cols = Math.ceil(w / tile);
        const rows = Math.ceil(h / tile);
        for (let ty = 0; ty < rows; ty++) {
          const by = ty * tile;
          const limY = Math.min(tile, h - by);
          for (let tx = 0; tx < cols; tx++) {
            const tid = ty * cols + tx;
            if (rand01(baseSeed, epoch, tid * 19 + 7) >= reuseFrac) continue;
            const bx = tx * tile;
            const limX = Math.min(tile, w - bx);
            for (let y = 0; y < limY; y++) {
              const row = ((by + y) * w + bx) << 2;
              out.set(old.subarray(row, row + (limX << 2)), row);
            }
          }
        }
      }
      ring.push(cur);
      return { data: out, w, h };
    }

    // ---- 14. PIXEL SORT ----
    if (id === 'pixel-sort') {
      const cur = input.data;
      out.set(cur);
      const lo = Math.min(p.low, p.high) | 0;
      const hi = Math.max(p.low, p.high) | 0;
      const maxLen = Math.max(2, Math.min(512, Math.round(p.length * clamp(d, 0, 1.5))));
      const vertical = p.axis === 'Y';

      // Counting sort of a single contiguous run [start..end) along a line (O(runLen + 256)).
      const sortRunX = (y, x0, x1) => {
        const len = x1 - x0;
        if (len < 2) return;
        const row = y * w;
        let minL = 255;
        let maxL = 0;
        for (let i = 0; i < len; i++) {
          const lv = lumaBuf[x0 + i];
          sortVals[i] = lv;
          if (lv < minL) minL = lv;
          if (lv > maxL) maxL = lv;
        }
        if (minL === maxL) return;
        for (let b = minL; b <= maxL; b++) bucketCounts[b] = 0;
        for (let i = 0; i < len; i++) bucketCounts[sortVals[i]]++;
        let acc = 0;
        for (let b = minL; b <= maxL; b++) {
          bucketOff[b] = acc;
          acc += bucketCounts[b];
        }
        for (let i = 0; i < len; i++) {
          const pos = bucketOff[sortVals[i]]++;
          tmpOrder[pos] = x0 + i;
        }
        for (let i = 0; i < len; i++) {
          const s = (row + tmpOrder[i]) << 2;
          const dst = (row + x0 + i) << 2;
          out[dst] = cur[s];
          out[dst + 1] = cur[s + 1];
          out[dst + 2] = cur[s + 2];
          out[dst + 3] = cur[s + 3];
        }
      };

      const sortRunY = (x, y0, y1) => {
        const len = y1 - y0;
        if (len < 2) return;
        let minL = 255;
        let maxL = 0;
        for (let i = 0; i < len; i++) {
          const lv = lumaBuf[y0 + i];
          sortVals[i] = lv;
          if (lv < minL) minL = lv;
          if (lv > maxL) maxL = lv;
        }
        if (minL === maxL) return;
        for (let b = minL; b <= maxL; b++) bucketCounts[b] = 0;
        for (let i = 0; i < len; i++) bucketCounts[sortVals[i]]++;
        let acc = 0;
        for (let b = minL; b <= maxL; b++) {
          bucketOff[b] = acc;
          acc += bucketCounts[b];
        }
        for (let i = 0; i < len; i++) {
          const pos = bucketOff[sortVals[i]]++;
          tmpOrder[pos] = y0 + i;
        }
        for (let i = 0; i < len; i++) {
          const s = (tmpOrder[i] * w + x) << 2;
          const dst = ((y0 + i) * w + x) << 2;
          out[dst] = cur[s];
          out[dst + 1] = cur[s + 1];
          out[dst + 2] = cur[s + 2];
          out[dst + 3] = cur[s + 3];
        }
      };

      if (!vertical) {
        for (let y = 0; y < h; y++) {
          const row = y * w;
          for (let x = 0; x < w; x++) {
            const p4 = (row + x) << 2;
            lumaBuf[x] = (77 * cur[p4] + 150 * cur[p4 + 1] + 29 * cur[p4 + 2] + 128) >> 8;
          }
          let x = 0;
          while (x < w) {
            if (lumaBuf[x] < lo || lumaBuf[x] > hi) {
              x++;
              continue;
            }
            const x0 = x;
            const lim = Math.min(w, x0 + maxLen);
            while (x < lim && lumaBuf[x] >= lo && lumaBuf[x] <= hi) x++;
            sortRunX(y, x0, x);
          }
        }
      } else {
        for (let x = 0; x < w; x++) {
          for (let y = 0; y < h; y++) {
            const p4 = (y * w + x) << 2;
            lumaBuf[y] = (77 * cur[p4] + 150 * cur[p4 + 1] + 29 * cur[p4 + 2] + 128) >> 8;
          }
          let y = 0;
          while (y < h) {
            if (lumaBuf[y] < lo || lumaBuf[y] > hi) {
              y++;
              continue;
            }
            const y0 = y;
            const lim = Math.min(h, y0 + maxLen);
            while (y < lim && lumaBuf[y] >= lo && lumaBuf[y] <= hi) y++;
            sortRunY(x, y0, y);
          }
        }
      }
      return { data: out, w, h };
    }

    // ---- 15. FEEDBACK ----
    if (id === 'feedback') {
      const delay = Math.max(1, Math.min(8, Math.round(p.delay)));
      const ret = clamp((p.return / 100) * d, 0, 0.99);
      const prev = ring.get(delay);
      const cur = input.data;
      if (!prev || ret <= 0.001) {
        out.set(cur);
        ring.push(out);
        return { data: out, w, h };
      }
      const scale = 100 / clamp(p.zoom, 90, 110);
      const rad = (-p.turn * Math.PI) / 180;
      const cosA = Math.cos(rad) * scale;
      const sinA = Math.sin(rad) * scale;
      const cx = (w - 1) * 0.5;
      const cy = (h - 1) * 0.5;
      const ret256 = Math.min(253, Math.round(ret * 256));
      const inv256 = 256 - ret256;
      const maxX = w - 1;
      const maxY = h - 1;

      // Fixed-point affine step per pixel for speed (< 12 ms at 1280x720).
      const dux = Math.round(cosA * 65536);
      const dvx = Math.round(sinA * 65536);
      const duy = Math.round(-sinA * 65536);
      const dvy = Math.round(cosA * 65536);
      const uOrigin = Math.round((cx - cx * cosA + cy * sinA) * 65536);
      const vOrigin = Math.round((cy - cx * sinA - cy * cosA) * 65536);

      for (let y = 0; y < h; y++) {
        let u = uOrigin + y * duy;
        let v = vOrigin + y * dvy;
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const sx = u >> 16;
          const sy = v >> 16;
          u += dux;
          v += dvx;
          const idx = (row + x) << 2;
          if (sx < 0 || sx >= maxX || sy < 0 || sy >= maxY) {
            out[idx] = cur[idx];
            out[idx + 1] = cur[idx + 1];
            out[idx + 2] = cur[idx + 2];
            out[idx + 3] = 255;
            continue;
          }
          // Convex energy-preserving blend (prevents white-out!).
          const sp = (sy * w + sx) << 2;
          out[idx] = (cur[idx] * inv256 + prev[sp] * ret256) >> 8;
          out[idx + 1] = (cur[idx + 1] * inv256 + prev[sp + 1] * ret256) >> 8;
          out[idx + 2] = (cur[idx + 2] * inv256 + prev[sp + 2] * ret256) >> 8;
          out[idx + 3] = 255;
        }
      }
      ring.push(out);
      return { data: out, w, h };
    }

    // ---- 16. DROPOUT ----
    if (id === 'dropout') {
      const cur = input.data;
      out.set(cur);
      const maxLen = Math.max(2, Math.min(256, Math.round(p.length)));
      const density = clamp((p.density / 100) * d, 0, 1);
      const lineOff = Math.max(1, Math.min(12, Math.round(p.lineOffset)));
      const clusterRate = density * 0.24;

      const drawComet = (y, x0, runLen, bright) => {
        if (y < 0 || y >= h || runLen < 2) return;
        const len = Math.min(w - x0, runLen);
        if (len < 2) return;
        const srcY = y >= lineOff ? y - lineOff : 0;
        const dstRow = (y * w + x0) << 2;
        const shiftX = Math.min(w - len, Math.max(0, x0 - 2));
        const srcRow = (srcY * w + shiftX) << 2;
        // Real DOC compensation from earlier scanline + bright RF comet head & tapering tail.
        out.set(cur.subarray(srcRow, srcRow + (len << 2)), dstRow);
        const headLen = Math.min(len, Math.max(3, Math.round(len * 0.14)));
        for (let s = 0; s < len; s++) {
          const p4 = dstRow + (s << 2);
          const l = (77 * out[p4] + 150 * out[p4 + 1] + 29 * out[p4 + 2] + 128) >> 8;
          if (s < headLen) {
            const k = 1 - s / headLen;
            const v = bright
              ? Math.min(255, Math.round(l * (1 - k * 0.7) + 250 * k))
              : Math.round(l * (1 - k * 0.6));
            out[p4] = v;
            out[p4 + 1] = v;
            out[p4 + 2] = v;
          } else {
            // Long tapering desaturated comet tail.
            const tail = 1 - (s - headLen) / Math.max(1, len - headLen);
            const desat = Math.round(tail * 170);
            const keep = 256 - desat;
            const target = bright
              ? Math.min(255, l + Math.round(tail * 48))
              : Math.max(0, l - Math.round(tail * 54));
            out[p4] = (out[p4] * keep + target * desat) >> 8;
            out[p4 + 1] = (out[p4 + 1] * keep + target * desat) >> 8;
            out[p4 + 2] = (out[p4 + 2] * keep + target * desat) >> 8;
          }
        }
      };

      for (let y = 0; y < h; y++) {
        const r = rand01(baseSeed, fIdx, y * 37 + 11);
        if (r >= clusterRate) continue;
        const x0 = Math.floor(rand01(baseSeed, fIdx, y * 53 + 17) * Math.max(1, w - 8));
        const baseLen = Math.max(
          10,
          Math.floor((0.35 + 0.65 * rand01(baseSeed, fIdx, y * 71 + 3)) * maxLen)
        );
        const bright = rand01(baseSeed, fIdx, y * 19 + 5) < 0.78;
        // Oxide dropout cluster: 1..3 adjacent scanlines with staggered comet tails.
        const clusterH = 1 + (hash32(baseSeed, fIdx, y * 29) % 3);
        for (let dy = 0; dy < clusterH; dy++) {
          const sx = clamp(x0 + (dy === 0 ? 0 : (dy * 7 - 4)), 0, w - 4);
          const sl = Math.max(6, Math.round(baseLen * (1 - dy * 0.28)));
          drawComet(y + dy, sx, sl, bright);
        }
      }
      return { data: out, w, h };
    }

    out.set(input.data);
    return { data: out, w, h };
  };

  return {
    id: spec.id,
    name: spec.name,
    spec,
    history,
    frame,
    reset,
  };
}

const api = {
  SPECS,
  SPEC_BY_ID,
  PRESETS,
  MAX_HISTORY,
  make,
  normId,
};

root.S88GlitchEffects = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
