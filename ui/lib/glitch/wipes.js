// @ts-check
// Ten data-authentic glitch wipes (JPEG collapse, Table swap, DC flood,
// Restart tear, Motion theft, Decoder catch-up, Field change, Tape splice,
// Colour arrives first, Feedback tunnel). Exact A at t=0, exact B at t=1,
// both pictures keep moving, damage peaks mid-wipe. Pure RGBA, no DOM. MIT
(function (root) {
'use strict';

/** @typedef {{ data: Uint8ClampedArray, w: number, h: number }} Frame */
/** @typedef {{ id: string, label: string, min?: number, max?: number, step?: number,
 *   unit: string, default: number | string, choices?: string[], words: string }} ControlSpec */
/** @typedef {{ id: string, name: string, category: string, history: number,
 *   about: string, controls: ControlSpec[] }} WipeSpec */

const Jpeg =
  (typeof module === 'object' && module.exports && require('./jpeg.js')) ||
  root.S88GlitchJpeg;
const Motion =
  (typeof module === 'object' && module.exports && require('./motion.js')) ||
  root.S88GlitchMotion;

const MAX_HISTORY = 32;

function hash32(a, b, c) {
  let h = (a ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (b >>> 0), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (c >>> 0), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}

function rand01(a, b, c) {
  return hash32(a, b, c) / 4294967296;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function normId(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** @type {WipeSpec[]} */
const SPECS = [
  {
    id: 'jpeg-collapse',
    name: 'JPEG collapse',
    category: 'JPEG',
    history: 0,
    about: 'Re-encode A harder, substitute B coded 8x8 DCT blocks, then restore clean B quality.',
    controls: [
      { id: 'floor', label: 'Floor', min: 1, max: 40, step: 1, unit: '', default: 7,
        words: 'Lowest JPEG quality reached at the middle of the wipe.' },
      { id: 'passes', label: 'Passes', min: 1, max: 6, step: 1, unit: '', default: 3,
        words: 'Re-encoding passes at peak compression.' },
      { id: 'scatter', label: 'Scatter', min: 0, max: 100, step: 1, unit: '%', default: 38,
        words: 'How scattered the order of B block substitution is across the frame.' },
    ],
  },
  {
    id: 'table-swap',
    name: 'Table swap',
    category: 'JPEG',
    history: 0,
    about: 'Decode A through B mismatched quantization tables before replacing coded blocks.',
    controls: [
      { id: 'mismatch', label: 'Mismatch', min: 1, max: 8, step: 0.1, unit: 'x', default: 4.2,
        words: 'Peak quantization table multiplier mismatch mid-wipe.' },
      { id: 'band', label: 'Band', min: 1, max: 64, step: 1, unit: '', default: 36,
        words: 'Number of zigzag DCT frequency entries affected by the table swap.' },
      { id: 'spread', label: 'Spread', min: 0, max: 100, step: 1, unit: '%', default: 42,
        words: 'Spatial randomness of blocks switching from A to B.' },
    ],
  },
  {
    id: 'dc-flood',
    name: 'DC flood',
    category: 'JPEG',
    history: 0,
    about: 'B block DC averages invade A with DC drift before B AC detail arrives.',
    controls: [
      { id: 'bias', label: 'Bias', min: -64, max: 64, step: 1, unit: '', default: 26,
        words: 'Differential DC drift injected as B averages sweep across A.' },
      { id: 'run', label: 'Run', min: 1, max: 64, step: 1, unit: 'blocks', default: 20,
        words: 'Block run length of each DC drift band before reset.' },
      { id: 'detailLag', label: 'Detail lag', min: 0, max: 100, step: 1, unit: '%', default: 48,
        words: 'How far B high-frequency AC detail trails behind its DC averages.' },
    ],
  },
  {
    id: 'restart-tear',
    name: 'Restart tear',
    category: 'JPEG',
    history: 0,
    about: 'Switch real JPEG entropy streams at restart markers while skipping intervals at the seam.',
    controls: [
      { id: 'interval', label: 'Interval', min: 1, max: 64, step: 1, unit: 'blocks', default: 12,
        words: 'MCUs per JPEG restart interval.' },
      { id: 'skips', label: 'Skips', min: 0, max: 8, step: 1, unit: '', default: 2,
        words: 'Restart intervals damaged near the moving A/B seam.' },
      { id: 'scatter', label: 'Scatter', min: 0, max: 100, step: 1, unit: '%', default: 36,
        words: 'Scatter in the order restart intervals switch from A to B.' },
    ],
  },
  {
    id: 'motion-theft',
    name: 'Motion theft',
    category: 'Motion',
    history: 16,
    about: 'B measured 16x16 motion vectors carry A pixels until B residuals return.',
    controls: [
      { id: 'gain', label: 'Gain', min: 0, max: 4, step: 0.05, unit: 'x', default: 2.0,
        words: 'Multiplier on B motion vectors stealing A pixels.' },
      { id: 'residual', label: 'Residual', min: 0, max: 100, step: 1, unit: '%', default: 35,
        words: 'How quickly B true residual detail replaces warped A.' },
      { id: 'refresh', label: 'Refresh', min: 1, max: 32, step: 1, unit: 'f', default: 12,
        words: 'Frames over which stolen A pixels accumulate before refresh.' },
    ],
  },
  {
    id: 'decoder-catch-up',
    name: 'Decoder catch-up',
    category: 'Motion',
    history: 12,
    about: 'Stale A macroblocks recover progressively from B in motion-driven bursts.',
    controls: [
      { id: 'burst', label: 'Burst', min: 1, max: 12, step: 1, unit: 'f', default: 4,
        words: 'Frames each group of stale tiles holds before catching up.' },
      { id: 'tile', label: 'Tile', min: 8, max: 64, step: 8, unit: 'px', default: 24,
        words: 'Tile size of recovering decoder regions.' },
      { id: 'recovery', label: 'Recovery', min: 0, max: 100, step: 1, unit: '%', default: 55,
        words: 'Preference for high-motion areas of B to break through first.' },
    ],
  },
  {
    id: 'field-change',
    name: 'Field change',
    category: 'Signal',
    history: 8,
    about: 'Replace one interlaced scanline field with B ahead of the other with edge combing.',
    controls: [
      { id: 'gap', label: 'Gap', min: 1, max: 8, step: 1, unit: 'f', default: 3,
        words: 'Field lag between the first and second interlaced fields.' },
      { id: 'field', label: 'Field', unit: '', default: 'odd', choices: ['odd', 'even'],
        words: 'Which interlaced field switches to B first.' },
      { id: 'comb', label: 'Comb', min: 0, max: 100, step: 1, unit: '%', default: 45,
        words: 'Horizontal field-comb displacement at the transition peak.' },
    ],
  },
  {
    id: 'tape-splice',
    name: 'Tape splice',
    category: 'Tape',
    history: 0,
    about: 'Rolling VHS head-switch boundary sweeps across the frame switching A to B.',
    controls: [
      { id: 'slip', label: 'Slip', min: -96, max: 96, step: 1, unit: 'px', default: 48,
        words: 'Horizontal pixel slip inside the rolling splice band.' },
      { id: 'band', label: 'Band', min: 1, max: 30, step: 1, unit: '%', default: 14,
        words: 'Vertical height of the active head-switch disturbance band.' },
      { id: 'jitter', label: 'Jitter', min: 0, max: 32, step: 1, unit: 'px', default: 12,
        words: 'Per-line horizontal jitter inside the splice band.' },
    ],
  },
  {
    id: 'colour-arrives-first',
    name: 'Colour arrives first',
    category: 'Signal',
    history: 0,
    about: 'B chroma channels replace A chroma before B brightness arrives, with chroma lag.',
    controls: [
      { id: 'lead', label: 'Lead', min: 0, max: 100, step: 1, unit: '%', default: 55,
        words: 'How far ahead of brightness B colour channels arrive.' },
      { id: 'delay', label: 'Delay', min: -32, max: 32, step: 1, unit: 'px', default: 14,
        words: 'Horizontal chroma offset peaking mid-wipe.' },
      { id: 'blur', label: 'Blur', min: 0, max: 16, step: 1, unit: 'px', default: 6,
        words: 'Horizontal chroma blur peaking mid-wipe.' },
    ],
  },
  {
    id: 'feedback-tunnel',
    name: 'Feedback tunnel',
    category: 'Signal',
    history: 16,
    about: 'Recirculate zooming, rotating A while admitting a growing tunnel of B.',
    controls: [
      { id: 'return', label: 'Return', min: 0, max: 98, step: 1, unit: '%', default: 76,
        words: 'Feedback return strength at the peak of the wipe.' },
      { id: 'zoom', label: 'Zoom', min: 90, max: 115, step: 0.5, unit: '%', default: 105,
        words: 'Zoom factor per feedback tap.' },
      { id: 'turn', label: 'Turn', min: -20, max: 20, step: 0.5, unit: 'deg', default: 5,
        words: 'Rotation angle per feedback tap.' },
    ],
  },
];

/** @typedef {{ name: string, settings: Record<string, number | string> }} Preset */
/** Menu presets beside the default, for every wipe. Each has a look of its own and not just more
 * of the same: which way it goes, how coarse it is, and what is seen of A and B on the way.
 * @type {Record<string, Preset[]>} */
const PRESETS = {
  'jpeg-collapse': [
    { name: 'Soft sweep', settings: { floor: 30, passes: 1, scatter: 0 } },
    { name: 'Loose blocks', settings: { floor: 14, passes: 2, scatter: 100 } },
    { name: 'Crushed sweep', settings: { floor: 1, passes: 6, scatter: 0 } },
    { name: 'Falls to bits', settings: { floor: 1, passes: 6, scatter: 100 } },
  ],
  'table-swap': [
    { name: 'Soft ripple', settings: { mismatch: 2, band: 6, spread: 0 } },
    { name: 'Hard edges', settings: { mismatch: 8, band: 12, spread: 0 } },
    { name: 'Static', settings: { mismatch: 8, band: 64, spread: 100 } },
    { name: 'Patchwork', settings: { mismatch: 2, band: 64, spread: 100 } },
  ],
  'dc-flood': [
    { name: 'Dark flood', settings: { bias: -60, run: 48, detailLag: 80 } },
    { name: 'Bright flood', settings: { bias: 60, run: 48, detailLag: 80 } },
    { name: 'Fine stripes', settings: { bias: 64, run: 4, detailLag: 20 } },
    { name: 'Blocks first', settings: { bias: 0, run: 1, detailLag: 100 } },
  ],
  'restart-tear': [
    { name: 'Clean tear', settings: { interval: 24, skips: 0, scatter: 0 } },
    { name: 'Ragged edge', settings: { interval: 6, skips: 8, scatter: 0 } },
    { name: 'Long strips', settings: { interval: 40, skips: 3, scatter: 80 } },
    { name: 'Scraps', settings: { interval: 2, skips: 8, scatter: 100 } },
  ],
  'motion-theft': [
    { name: 'Double picture', settings: { gain: 1, residual: 0, refresh: 1 } },
    { name: 'Slow ghost', settings: { gain: 1, residual: 0, refresh: 8 } },
    { name: 'Long smear', settings: { gain: 4, residual: 0, refresh: 12 } },
    { name: 'Quick settle', settings: { gain: 2, residual: 100, refresh: 4 } },
  ],
  'decoder-catch-up': [
    { name: 'Fine grain', settings: { burst: 2, tile: 8, recovery: 0 } },
    { name: 'Big tiles', settings: { burst: 8, tile: 64, recovery: 20 } },
    { name: 'Movement first', settings: { burst: 4, tile: 16, recovery: 100 } },
  ],
  'field-change': [
    { name: 'Soft fade', settings: { gap: 1, field: 'odd', comb: 0 } },
    { name: 'Wide comb', settings: { gap: 1, field: 'odd', comb: 100 } },
    { name: 'One field late', settings: { gap: 8, field: 'even', comb: 0 } },
    { name: 'Torn fields', settings: { gap: 8, field: 'odd', comb: 100 } },
  ],
  'tape-splice': [
    { name: 'Clean splice', settings: { slip: 8, band: 3, jitter: 0 } },
    { name: 'Long bend', settings: { slip: 96, band: 30, jitter: 0 } },
    { name: 'Rough tape', settings: { slip: 0, band: 30, jitter: 32 } },
    { name: 'Kink', settings: { slip: -90, band: 8, jitter: 6 } },
  ],
  'colour-arrives-first': [
    { name: 'Tint first', settings: { lead: 90, delay: 0, blur: 0 } },
    { name: 'Split colours', settings: { lead: 90, delay: 32, blur: 0 } },
    { name: 'Worn cable', settings: { lead: 90, delay: -32, blur: 8 } },
    { name: 'Faded colour', settings: { lead: 0, delay: 0, blur: 16 } },
  ],
  'feedback-tunnel': [
    { name: 'Straight in', settings: { return: 98, zoom: 115, turn: 0 } },
    { name: 'Falling away', settings: { return: 98, zoom: 90, turn: 0 } },
    { name: 'Whirlpool', settings: { return: 98, zoom: 100, turn: 20 } },
  ],
};

/** @type {Record<string, WipeSpec & { presets: Preset[] }>} */
const SPEC_BY_ID = Object.create(null);
for (const s of SPECS) {
  /** @type {any} */ (s).presets = PRESETS[s.id] || [];
  SPEC_BY_ID[s.id] = s;
}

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

/** Fast exact 32-bit comparison of two RGBA frame buffers. */
function sameRgba(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  const ua = new Uint32Array(a.buffer, a.byteOffset, a.byteLength >> 2);
  const ub = new Uint32Array(b.buffer, b.byteOffset, b.byteLength >> 2);
  for (let i = 0; i < ua.length; i++) {
    if (ua[i] !== ub[i]) return false;
  }
  return true;
}

/**
 * Create a deterministic glitch wipe instance.
 * `frame(a, b, t, drive)` (or `frame([a, b], t, drive)`): exact A at t<=0, exact B at t>=1.
 * @param {string} name
 * @param {Record<string, any>} [settings]
 * @param {number} [seed]
 * @param {{ slow?: boolean }} [opts]
 */
function make(name, settings, seed, opts) {
  const id = normId(name);
  const spec = SPEC_BY_ID[id];
  if (!spec) {
    throw new Error('Unknown glitch wipe: ' + name);
  }
  const baseSeed = ((seed == null ? 4242 : seed) | 0) >>> 0;
  const baseSettings = settings ? Object.assign({}, settings) : {};
  const slowMode = !!(opts && opts.slow);

  let w = 0;
  let h = 0;
  let out = new Uint8ClampedArray(0);
  let jpegScA = null;
  let jpegScB = null;
  let cacheAData = null;
  let cacheAY = null;
  let cacheACb = null;
  let cacheACr = null;
  let cacheAValid = null;
  let cacheAKey = '';
  let cacheTablesA = null;
  let motSc = null;
  let prevB = null;
  let carryA = null;
  let fbBuf = null;
  let yA = null;
  let cbA = null;
  let crA = null;
  let yB = null;
  let cbB = null;
  let crB = null;
  let rowBuf = null;
  let hasPrevB = false;
  let hasCarry = false;
  let hasFb = false;
  let stepCount = 0;

  const ensureSize = (fw, fh) => {
    if (w === fw && h === fh) return;
    w = fw;
    h = fh;
    const n = w * h;
    out = new Uint8ClampedArray(n * 4);
    if (id === 'jpeg-collapse' || id === 'table-swap' || id === 'dc-flood' || id === 'restart-tear') {
      jpegScA = Jpeg.createScratch(w, h);
      jpegScB = Jpeg.createScratch(w, h);
      const mcuCount = Math.ceil(w / 16) * Math.ceil(h / 16);
      cacheAData = new Uint8ClampedArray(n * 4);
      cacheAY = new Int16Array(mcuCount * 256);
      cacheACb = new Int16Array(mcuCount * 64);
      cacheACr = new Int16Array(mcuCount * 64);
      cacheAValid = new Uint8Array(mcuCount);
      cacheAKey = '';
      cacheTablesA = null;
    }
    if (id === 'motion-theft' || id === 'decoder-catch-up') {
      motSc = Motion.createScratch(w, h);
      prevB = new Uint8ClampedArray(n * 4);
      carryA = new Uint8ClampedArray(n * 4);
    }
    if (id === 'feedback-tunnel') {
      fbBuf = new Uint8ClampedArray(n * 4);
    }
    if (id === 'colour-arrives-first') {
      yA = new Uint8Array(n);
      cbA = new Uint8Array(n);
      crA = new Uint8Array(n);
      yB = new Uint8Array(n);
      cbB = new Uint8Array(n);
      crB = new Uint8Array(n);
      rowBuf = new Uint8Array(Math.max(w, h));
    }
    hasPrevB = false;
    hasCarry = false;
    hasFb = false;
    stepCount = 0;
  };

  const reset = () => {
    hasPrevB = false;
    hasCarry = false;
    hasFb = false;
    stepCount = 0;
    cacheAKey = '';
    if (cacheAValid) cacheAValid.fill(0);
  };

  const initP = resolveParams(spec, baseSettings, 1);
  let history = spec.history;
  if (id === 'motion-theft') history = Math.min(MAX_HISTORY, initP.refresh | 0);
  else if (id === 'decoder-catch-up') history = Math.min(MAX_HISTORY, (initP.burst | 0) * 2);
  else if (id === 'field-change') history = Math.min(MAX_HISTORY, initP.gap | 0);
  else if (id === 'feedback-tunnel') history = 16;

  /**
   * Render one transition frame at progress `t` in [0, 1].
   * Accepts `(a, b, t, drive)` or `([a, b], t, drive)` or `({ a, b }, t, drive)`.
   * @param {Frame | [Frame, Frame] | { a: Frame, b: Frame }} arg0
   * @param {Frame | number} arg1
   * @param {number} [arg2]
   * @param {number | Record<string, number>} [arg3]
   * @returns {Frame}
   */
  const frame = (arg0, arg1, arg2, arg3) => {
    /** @type {Frame} */
    let a;
    /** @type {Frame} */
    let b;
    let tRaw;
    let drive;
    if (Array.isArray(arg0)) {
      a = arg0[0];
      b = arg0[1];
      tRaw = Number(arg1);
      drive = arg2;
    } else if (arg0 && arg0.a && arg0.b) {
      a = arg0.a;
      b = arg0.b;
      tRaw = Number(arg1);
      drive = arg2;
    } else {
      a = /** @type {Frame} */ (arg0);
      b = /** @type {Frame} */ (arg1);
      tRaw = Number(arg2);
      drive = arg3;
    }

    const fw = a.w | 0;
    const fh = a.h | 0;
    ensureSize(fw, fh);
    const t = Number.isFinite(tRaw) ? clamp(tRaw, 0, 1) : 0;

    // Exact endpoint guarantee: clean A at 0, clean B at 1.
    if (t <= 0) {
      out.set(a.data);
      if (prevB) {
        prevB.set(b.data);
        hasPrevB = true;
      }
      if (carryA) {
        carryA.set(a.data);
        hasCarry = true;
      }
      if (fbBuf) {
        fbBuf.set(a.data);
        hasFb = true;
      }
      stepCount++;
      return { data: out, w, h };
    }
    if (t >= 1) {
      out.set(b.data);
      if (prevB) {
        prevB.set(b.data);
        hasPrevB = true;
      }
      if (carryA) {
        carryA.set(b.data);
        hasCarry = true;
      }
      if (fbBuf) {
        fbBuf.set(b.data);
        hasFb = true;
      }
      stepCount++;
      return { data: out, w, h };
    }

    const p = resolveParams(spec, baseSettings, drive);
    const d = p._drive;
    // Smooth damage envelope peaking at t=0.5 and vanishing at 0 and 1.
    const env = 4 * t * (1 - t);
    const fKey = Math.round(t * 240);

    // ---- 1. JPEG COLLAPSE ----
    if (id === 'jpeg-collapse') {
      const floor = Math.max(1, Math.min(40, Math.round(p.floor)));
      const q = Math.max(1, Math.round(92 - (92 - floor) * clamp(env * d, 0, 1)));
      const passes = Math.max(1, Math.min(6, Math.round(1 + (p.passes - 1) * env * d)));
      const scatter = clamp(p.scatter / 100, 0, 1);

      if (slowMode) {
        let encA = Jpeg.encode(a, q, { chroma: '420', skipBytes: true, scratch: jpegScA });
        for (let k = 1; k < passes; k++) {
          Jpeg.decodeCoeffs(encA.coeffs, { tables: encA.tables, scratch: jpegScA, out });
          encA = Jpeg.encode({ data: out, w, h }, Math.max(1, q - k), {
            chroma: '420',
            skipBytes: true,
            scratch: jpegScA,
          });
        }
        const encB = Jpeg.encode(b, q, { chroma: '420', skipBytes: true, scratch: jpegScB });
        const cols = encA.coeffs.mcuCols;
        const rows = encA.coeffs.mcuRows;
        const yStride = encA.coeffs.sx * encA.coeffs.sy * 64;
        for (let my = 0; my < rows; my++) {
          for (let mx = 0; mx < cols; mx++) {
            const m = my * cols + mx;
            const sweep = (mx + 0.5) / cols;
            const thr = sweep * (1 - scatter) + rand01(baseSeed, m, 17) * scatter;
            if (thr <= t) {
              encA.coeffs.y.set(encB.coeffs.y.subarray(m * yStride, m * yStride + yStride), m * yStride);
              encA.coeffs.cb.set(encB.coeffs.cb.subarray(m * 64, m * 64 + 64), m * 64);
              encA.coeffs.cr.set(encB.coeffs.cr.subarray(m * 64, m * 64 + 64), m * 64);
            }
          }
        }
        Jpeg.decodeCoeffs(encA.coeffs, { tables: encA.tables, scratch: jpegScA, out });
        return { data: out, w, h };
      }

      // Fast path: encode only chosen source per MCU and reuse A coeffs while A is still.
      const cols = Math.ceil(w / 16);
      const rows = Math.ceil(h / 16);
      const key = q + ':' + passes;
      const aStill = cacheAKey === key && sameRgba(cacheAData, a.data);
      if (!aStill) {
        cacheAData.set(a.data);
        cacheAValid.fill(0);
        cacheAKey = key;
      }

      const passTabs = [];
      const passFmulY = [];
      const passFmulC = [];
      const passIscY = [];
      const passIscC = [];
      for (let k = 0; k < passes; k++) {
        const tab = Jpeg.makeTables(Math.max(1, q - k));
        passTabs.push(tab);
        passFmulY.push(Jpeg.makeFdctMul(tab.y));
        passFmulC.push(Jpeg.makeFdctMul(tab.c));
        passIscY.push(Jpeg.makeIdctScale(tab.y));
        passIscC.push(Jpeg.makeIdctScale(tab.c));
      }
      const finIscY = passIscY[passes - 1];
      const finIscC = passIscC[passes - 1];
      const fmulYB = passFmulY[0];
      const fmulCB = passFmulC[0];
      const mY = jpegScA.mcuOutY;
      const mCb = jpegScA.mcuOutCb;
      const mCr = jpegScA.mcuOutCr;

      for (let my = 0; my < rows; my++) {
        for (let mx = 0; mx < cols; mx++) {
          const m = my * cols + mx;
          const sweep = (mx + 0.5) / cols;
          const thr = sweep * (1 - scatter) + rand01(baseSeed, m, 17) * scatter;
          if (thr <= t) {
            Jpeg.encodeMcu420(b.data, w, h, mx, my, fmulYB, fmulCB, mY, 0, mCb, mCr, 0, jpegScB);
            Jpeg.decodeMcu420(mY, 0, mCb, mCr, 0, w, h, mx, my, finIscY, finIscC, out, jpegScB);
          } else if (cacheAValid[m]) {
            Jpeg.decodeMcu420(
              cacheAY, m * 256, cacheACb, cacheACr, m * 64, w, h, mx, my, finIscY, finIscC, out, jpegScA
            );
          } else {
            Jpeg.encodeMcu420(
              a.data, w, h, mx, my, passFmulY[0], passFmulC[0],
              cacheAY, m * 256, cacheACb, cacheACr, m * 64, jpegScA
            );
            const interior = ((mx << 4) + 16 <= w) && ((my << 4) + 16 <= h);
            for (let k = 1; k < passes; k++) {
              if (interior) {
                Jpeg.decodeMcu420(
                  cacheAY, m * 256, cacheACb, cacheACr, m * 64,
                  16, 16, 0, 0, passIscY[k - 1], passIscC[k - 1], jpegScA.mcuRgba, jpegScA
                );
                Jpeg.encodeMcu420(
                  jpegScA.mcuRgba, 16, 16, 0, 0, passFmulY[k], passFmulC[k],
                  cacheAY, m * 256, cacheACb, cacheACr, m * 64, jpegScA
                );
              } else {
                Jpeg.decodeMcu420(
                  cacheAY, m * 256, cacheACb, cacheACr, m * 64,
                  w, h, mx, my, passIscY[k - 1], passIscC[k - 1], out, jpegScA
                );
                Jpeg.encodeMcu420(
                  out, w, h, mx, my, passFmulY[k], passFmulC[k],
                  cacheAY, m * 256, cacheACb, cacheACr, m * 64, jpegScA
                );
              }
            }
            cacheAValid[m] = 1;
            Jpeg.decodeMcu420(
              cacheAY, m * 256, cacheACb, cacheACr, m * 64, w, h, mx, my, finIscY, finIscC, out, jpegScA
            );
          }
        }
      }
      return { data: out, w, h };
    }

    // ---- 2. TABLE SWAP ----
    if (id === 'table-swap') {
      const mismatch = 1 + (p.mismatch - 1) * env * d;
      const band = Math.max(1, Math.min(64, Math.round(p.band)));
      const spread = clamp(p.spread / 100, 0, 1);

      if (slowMode) {
        const encA = Jpeg.encode(a, 60, { chroma: '420', skipBytes: true, scratch: jpegScA });
        const encB = Jpeg.encode(b, 60, { chroma: '420', skipBytes: true, scratch: jpegScB });
        const swapY = new Uint8Array(encA.tables.y);
        const swapC = new Uint8Array(encA.tables.c);
        for (let zi = 1; zi < band; zi++) {
          const ni = Jpeg.ZIGZAG[zi];
          const mod = 0.7 + 0.6 * rand01(baseSeed, zi, 31);
          swapY[ni] = clamp(Math.round(encB.tables.y[ni] * mismatch * mod), 1, 255);
          swapC[ni] = clamp(Math.round(encB.tables.c[ni] * mismatch * mod), 1, 255);
        }
        const cols = encA.coeffs.mcuCols;
        const rows = encA.coeffs.mcuRows;
        const yStride = encA.coeffs.sx * encA.coeffs.sy * 64;
        for (let my = 0; my < rows; my++) {
          for (let mx = 0; mx < cols; mx++) {
            const m = my * cols + mx;
            const base = (my + 0.5) / rows;
            const thr = base * (1 - spread) + rand01(baseSeed, m, 59) * spread;
            if (thr <= t) {
              encA.coeffs.y.set(encB.coeffs.y.subarray(m * yStride, m * yStride + yStride), m * yStride);
              encA.coeffs.cb.set(encB.coeffs.cb.subarray(m * 64, m * 64 + 64), m * 64);
              encA.coeffs.cr.set(encB.coeffs.cr.subarray(m * 64, m * 64 + 64), m * 64);
            }
          }
        }
        Jpeg.decodeCoeffs(encA.coeffs, { tables: { y: swapY, c: swapC }, scratch: jpegScA, out });
        return { data: out, w, h };
      }

      // Fast path: selective per-MCU encode + cached A coeffs while A is still.
      const tab = Jpeg.makeTables(60);
      const swapY = new Uint8Array(tab.y);
      const swapC = new Uint8Array(tab.c);
      for (let zi = 1; zi < band; zi++) {
        const ni = Jpeg.ZIGZAG[zi];
        const mod = 0.7 + 0.6 * rand01(baseSeed, zi, 31);
        swapY[ni] = clamp(Math.round(tab.y[ni] * mismatch * mod), 1, 255);
        swapC[ni] = clamp(Math.round(tab.c[ni] * mismatch * mod), 1, 255);
      }
      Jpeg.makeFdctMul(tab.y, jpegScA.fdctMulY);
      Jpeg.makeFdctMul(tab.c, jpegScA.fdctMulC);
      Jpeg.makeIdctScale(swapY, jpegScA.idctScaleY);
      Jpeg.makeIdctScale(swapC, jpegScA.idctScaleC);

      const cols = Math.ceil(w / 16);
      const rows = Math.ceil(h / 16);
      const aStill = cacheAKey === 'ts60' && sameRgba(cacheAData, a.data);
      if (!aStill) {
        cacheAData.set(a.data);
        cacheAValid.fill(0);
        cacheAKey = 'ts60';
      }
      const mY = jpegScB.mcuOutY;
      const mCb = jpegScB.mcuOutCb;
      const mCr = jpegScB.mcuOutCr;

      for (let my = 0; my < rows; my++) {
        for (let mx = 0; mx < cols; mx++) {
          const m = my * cols + mx;
          const base = (my + 0.5) / rows;
          const thr = base * (1 - spread) + rand01(baseSeed, m, 59) * spread;
          if (thr <= t) {
            Jpeg.encodeMcu420(
              b.data, w, h, mx, my, jpegScA.fdctMulY, jpegScA.fdctMulC, mY, 0, mCb, mCr, 0, jpegScB
            );
            Jpeg.decodeMcu420(
              mY, 0, mCb, mCr, 0, w, h, mx, my, jpegScA.idctScaleY, jpegScA.idctScaleC, out, jpegScB
            );
          } else {
            if (!cacheAValid[m]) {
              Jpeg.encodeMcu420(
                a.data, w, h, mx, my, jpegScA.fdctMulY, jpegScA.fdctMulC,
                cacheAY, m * 256, cacheACb, cacheACr, m * 64, jpegScA
              );
              cacheAValid[m] = 1;
            }
            Jpeg.decodeMcu420(
              cacheAY, m * 256, cacheACb, cacheACr, m * 64,
              w, h, mx, my, jpegScA.idctScaleY, jpegScA.idctScaleC, out, jpegScA
            );
          }
        }
      }
      return { data: out, w, h };
    }

    // ---- 3. DC FLOOD ----
    if (id === 'dc-flood') {
      const bias = p.bias * env * d;
      const runLen = Math.max(1, Math.min(64, Math.round(p.run)));
      const lag = clamp(p.detailLag / 100, 0, 0.85);
      const tDc = clamp(t / Math.max(0.15, 1 - lag * 0.7), 0, 1);
      const tAc = clamp((t - lag * 0.55) / Math.max(0.15, 1 - lag * 0.55), 0, 1);

      if (slowMode) {
        const encA = Jpeg.encode(a, 70, { chroma: '420', skipBytes: true, scratch: jpegScA });
        const encB = Jpeg.encode(b, 70, { chroma: '420', skipBytes: true, scratch: jpegScB });
        const blocksY = encA.coeffs.blocksY;
        const blocksC = encA.coeffs.blocksC;
        const acMix = Math.round(tAc * 256);
        const acInv = 256 - acMix;
        for (let i = 0; i < blocksY; i++) {
          const off = i * 64;
          const pos = i / Math.max(1, blocksY - 1);
          const jitter = (rand01(baseSeed, i, 7) - 0.5) * 0.28;
          if (pos + jitter <= tDc) {
            const drift = Math.round((bias * ((i % runLen) + 1)) / Math.max(4, runLen));
            encA.coeffs.y[off] = clamp(encB.coeffs.y[off] + (tAc < 0.9 ? drift : 0), -2047, 2047);
          }
          if (acMix > 0) {
            for (let k = 1; k < 64; k++) {
              const av = encA.coeffs.y[off + k];
              const bv = encB.coeffs.y[off + k];
              encA.coeffs.y[off + k] = (av * acInv + bv * acMix) >> 8;
            }
          }
        }
        for (let i = 0; i < blocksC; i++) {
          const off = i * 64;
          const pos = i / Math.max(1, blocksC - 1);
          const jitter = (rand01(baseSeed, i, 13) - 0.5) * 0.28;
          if (pos + jitter <= tDc) {
            encA.coeffs.cb[off] = encB.coeffs.cb[off];
            encA.coeffs.cr[off] = encB.coeffs.cr[off];
          }
          if (acMix > 0) {
            for (let k = 1; k < 64; k++) {
              encA.coeffs.cb[off + k] =
                (encA.coeffs.cb[off + k] * acInv + encB.coeffs.cb[off + k] * acMix) >> 8;
              encA.coeffs.cr[off + k] =
                (encA.coeffs.cr[off + k] * acInv + encB.coeffs.cr[off + k] * acMix) >> 8;
            }
          }
        }
        Jpeg.decodeCoeffs(encA.coeffs, { tables: encA.tables, scratch: jpegScA, out });
        return { data: out, w, h };
      }

      // Fast path: reuse cached A coefficients while A is still; encode B once per MCU and blend inline.
      const cols = Math.ceil(w / 16);
      const rows = Math.ceil(h / 16);
      const mcuCount = cols * rows;
      const blocksY = mcuCount * 4;
      const blocksC = mcuCount;
      const tab = Jpeg.makeTables(70);
      Jpeg.makeFdctMul(tab.y, jpegScA.fdctMulY);
      Jpeg.makeFdctMul(tab.c, jpegScA.fdctMulC);
      Jpeg.makeIdctScale(tab.y, jpegScA.idctScaleY);
      Jpeg.makeIdctScale(tab.c, jpegScA.idctScaleC);

      const aStill = cacheAKey === 'dc70' && sameRgba(cacheAData, a.data);
      if (!aStill) {
        cacheAData.set(a.data);
        cacheAValid.fill(0);
        cacheAKey = 'dc70';
      }

      const acMix = Math.round(tAc * 256);
      const acInv = 256 - acMix;
      const byDenom = Math.max(1, blocksY - 1);
      const bcDenom = Math.max(1, blocksC - 1);
      const runDiv = Math.max(4, runLen);
      const addDrift = tAc < 0.9;
      const mY = jpegScB.mcuOutY;
      const mCb = jpegScB.mcuOutCb;
      const mCr = jpegScB.mcuOutCr;
      const mixY = jpegScA.mcuOutY;
      const mixCb = jpegScA.mcuOutCb;
      const mixCr = jpegScA.mcuOutCr;

      for (let my = 0; my < rows; my++) {
        for (let mx = 0; mx < cols; mx++) {
          const m = my * cols + mx;
          const cOff = m * 64;
          const yBase = m * 256;
          if (!cacheAValid[m]) {
            Jpeg.encodeMcu420(
              a.data, w, h, mx, my, jpegScA.fdctMulY, jpegScA.fdctMulC,
              cacheAY, yBase, cacheACb, cacheACr, cOff, jpegScA
            );
            cacheAValid[m] = 1;
          }
          // Check if any block in this MCU needs B at all (either DC switch or AC blend).
          let needB = acMix > 0;
          const cPos = m / bcDenom + (rand01(baseSeed, m, 13) - 0.5) * 0.28;
          const cDcIn = cPos <= tDc;
          if (cDcIn) needB = true;
          let yMask = 0;
          for (let bIdx = 0; bIdx < 4; bIdx++) {
            const yi = m * 4 + bIdx;
            const yPos = yi / byDenom + (rand01(baseSeed, yi, 7) - 0.5) * 0.28;
            if (yPos <= tDc) {
              yMask |= 1 << bIdx;
              needB = true;
            }
          }
          if (!needB) {
            Jpeg.decodeMcu420(
              cacheAY, yBase, cacheACb, cacheACr, cOff,
              w, h, mx, my, jpegScA.idctScaleY, jpegScA.idctScaleC, out, jpegScA
            );
            continue;
          }
          Jpeg.encodeMcu420(
            b.data, w, h, mx, my, jpegScA.fdctMulY, jpegScA.fdctMulC, mY, 0, mCb, mCr, 0, jpegScB
          );
          for (let bIdx = 0; bIdx < 4; bIdx++) {
            const yi = m * 4 + bIdx;
            const aOff = yBase + bIdx * 64;
            const bOff = bIdx * 64;
            if ((yMask >> bIdx) & 1) {
              const drift = addDrift ? Math.round((bias * ((yi % runLen) + 1)) / runDiv) : 0;
              mixY[bOff] = clamp(mY[bOff] + drift, -2047, 2047);
            } else {
              mixY[bOff] = cacheAY[aOff];
            }
            if (acMix > 0) {
              for (let k = 1; k < 64; k++) {
                const av = cacheAY[aOff + k];
                const bv = mY[bOff + k];
                mixY[bOff + k] = (av === 0 && bv === 0) ? 0 : ((av * acInv + bv * acMix) >> 8);
              }
            } else {
              for (let k = 1; k < 64; k++) mixY[bOff + k] = cacheAY[aOff + k];
            }
          }
          mixCb[0] = cDcIn ? mCb[0] : cacheACb[cOff];
          mixCr[0] = cDcIn ? mCr[0] : cacheACr[cOff];
          if (acMix > 0) {
            for (let k = 1; k < 64; k++) {
              const avb = cacheACb[cOff + k];
              const bvb = mCb[k];
              mixCb[k] = (avb === 0 && bvb === 0) ? 0 : ((avb * acInv + bvb * acMix) >> 8);
              const avr = cacheACr[cOff + k];
              const bvr = mCr[k];
              mixCr[k] = (avr === 0 && bvr === 0) ? 0 : ((avr * acInv + bvr * acMix) >> 8);
            }
          } else {
            for (let k = 1; k < 64; k++) {
              mixCb[k] = cacheACb[cOff + k];
              mixCr[k] = cacheACr[cOff + k];
            }
          }
          Jpeg.decodeMcu420(
            mixY, 0, mixCb, mixCr, 0, w, h, mx, my, jpegScA.idctScaleY, jpegScA.idctScaleC, out, jpegScA
          );
        }
      }
      return { data: out, w, h };
    }

    // ---- 4. RESTART TEAR ----
    if (id === 'restart-tear') {
      const interval = Math.max(1, Math.min(64, Math.round(p.interval)));
      const skips = Math.max(0, Math.min(8, Math.round(p.skips * env * d)));
      const scatter = clamp(p.scatter / 100, 0, 1);

      if (slowMode) {
        const encA = Jpeg.encode(a, 62, { chroma: '420', restartInterval: interval, scratch: jpegScA });
        const encB = Jpeg.encode(b, 62, { chroma: '420', restartInterval: interval, scratch: jpegScB });
        const rstA = encA.marks.rst;
        const rstB = encB.marks.rst;
        const segCount = rstA.length + 1;
        const sosDataA = encA.marks.sos + 14;
        const sosDataB = encB.marks.sos + 14;
        const chunks = [encA.bytes.subarray(0, sosDataA)];
        let totalLen = sosDataA;
        let skipped = 0;

        for (let seg = 0; seg < segCount; seg++) {
          const basePos = (seg + 0.5) / segCount;
          const thr = basePos * (1 - scatter) + rand01(baseSeed, seg, 83) * scatter;
          const useB = thr <= t;
          const nearSeam = Math.abs(thr - t) < Math.max(0.08, 1.5 / segCount);
          const srcBytes = useB ? encB.bytes : encA.bytes;
          const rst = useB ? rstB : rstA;
          const sosD = useB ? sosDataB : sosDataA;
          const eoi = useB ? encB.marks.eoi : encA.marks.eoi;
          const s0 = seg === 0 ? sosD : rst[seg - 1] + 2;
          const s1 = seg < rst.length ? rst[seg] : eoi;

          if (nearSeam && skipped < skips && s1 - s0 > 6) {
            const damaged = srcBytes.slice(s0, s1);
            const half = Math.max(2, Math.floor(damaged.length * 0.4));
            for (let k = 0; k < half; k++) {
              const v = (damaged[k] ^ (0xa5 + ((k * 29) & 0x7f))) & 0xff;
              damaged[k] = v === 0xff ? 0xfe : v;
            }
            chunks.push(damaged);
            totalLen += damaged.length;
            skipped++;
          } else {
            const slice = srcBytes.subarray(s0, s1);
            chunks.push(slice);
            totalLen += slice.length;
          }
          if (seg < segCount - 1) {
            const marker = new Uint8Array([0xff, 0xd0 + (seg & 7)]);
            chunks.push(marker);
            totalLen += 2;
          }
        }
        chunks.push(new Uint8Array([0xff, 0xd9]));
        totalLen += 2;
        const spliced = new Uint8Array(totalLen);
        let off = 0;
        for (const c of chunks) {
          spliced.set(c, off);
          off += c.length;
        }
        const dec = Jpeg.decode(spliced, {
          conceal: a.data,
          concealMode: 'shift',
          scratch: jpegScA,
          out,
        });
        return { data: dec ? dec.data : out, w, h };
      }

      // Fast path: skip entropy coder on undamaged intervals; run real Huffman corrupt+decode
      // ONLY on the `skips` damaged seam intervals! Byte-for-byte identical to slowMode!
      const cols = Math.ceil(w / 16);
      const rows = Math.ceil(h / 16);
      const mcuCount = cols * rows;
      const segCount = Math.ceil(mcuCount / interval);
      const tab = Jpeg.makeTables(62);
      Jpeg.makeFdctMul(tab.y, jpegScA.fdctMulY);
      Jpeg.makeFdctMul(tab.c, jpegScA.fdctMulC);
      Jpeg.makeIdctScale(tab.y, jpegScA.idctScaleY);
      Jpeg.makeIdctScale(tab.c, jpegScA.idctScaleC);

      const aStill = cacheAKey === 'rt62' && sameRgba(cacheAData, a.data);
      if (!aStill) {
        cacheAData.set(a.data);
        cacheAValid.fill(0);
        cacheAKey = 'rt62';
      }
      const mY = jpegScB.mcuOutY;
      const mCb = jpegScB.mcuOutCb;
      const mCr = jpegScB.mcuOutCr;
      let skipped = 0;
      let lastGoodMcu = -1;

      for (let seg = 0; seg < segCount; seg++) {
        const mStart = seg * interval;
        const mCount = Math.min(interval, mcuCount - mStart);
        const basePos = (seg + 0.5) / segCount;
        const thr = basePos * (1 - scatter) + rand01(baseSeed, seg, 83) * scatter;
        const useB = thr <= t;
        const nearSeam = Math.abs(thr - t) < Math.max(0.08, 1.5 / segCount);

        if (nearSeam && skipped < skips) {
          // Encode MCUs of this interval into jpegScB coeff buffers, then run real Huffman corrupt+decode.
          const yBuf = jpegScB.yCoeffs;
          const cbBuf = jpegScB.cbCoeffs;
          const crBuf = jpegScB.crCoeffs;
          for (let i = 0; i < mCount; i++) {
            const m = mStart + i;
            const mx = m % cols;
            const my = Math.floor(m / cols);
            if (useB) {
              Jpeg.encodeMcu420(
                b.data, w, h, mx, my, jpegScA.fdctMulY, jpegScA.fdctMulC,
                yBuf, m * 256, cbBuf, crBuf, m * 64, jpegScB
              );
            } else {
              if (!cacheAValid[m]) {
                Jpeg.encodeMcu420(
                  a.data, w, h, mx, my, jpegScA.fdctMulY, jpegScA.fdctMulC,
                  cacheAY, m * 256, cacheACb, cacheACr, m * 64, jpegScA
                );
                cacheAValid[m] = 1;
              }
              yBuf.set(cacheAY.subarray(m * 256, m * 256 + 256), m * 256);
              cbBuf.set(cacheACb.subarray(m * 64, m * 64 + 64), m * 64);
              crBuf.set(cacheACr.subarray(m * 64, m * 64 + 64), m * 64);
            }
          }
          let didCorrupt = false;
          lastGoodMcu = Jpeg.corruptInterval420(
            yBuf, cbBuf, crBuf, mStart, mCount, tab, w, h, cols, lastGoodMcu,
            raw => {
              if (raw.length > 6) {
                const half = Math.max(2, Math.floor(raw.length * 0.4));
                for (let k = 0; k < half; k++) {
                  const v = (raw[k] ^ (0xa5 + ((k * 29) & 0x7f))) & 0xff;
                  raw[k] = v === 0xff ? 0xfe : v;
                }
                didCorrupt = true;
              }
            },
            out, jpegScA
          );
          if (didCorrupt) skipped++;
          continue;
        }

        // Undamaged interval: skip entropy coder completely, encode only the chosen source per MCU!
        for (let i = 0; i < mCount; i++) {
          const m = mStart + i;
          const mx = m % cols;
          const my = Math.floor(m / cols);
          if (useB) {
            Jpeg.encodeMcu420(
              b.data, w, h, mx, my, jpegScA.fdctMulY, jpegScA.fdctMulC, mY, 0, mCb, mCr, 0, jpegScB
            );
            Jpeg.decodeMcu420(
              mY, 0, mCb, mCr, 0, w, h, mx, my, jpegScA.idctScaleY, jpegScA.idctScaleC, out, jpegScB
            );
          } else {
            if (!cacheAValid[m]) {
              Jpeg.encodeMcu420(
                a.data, w, h, mx, my, jpegScA.fdctMulY, jpegScA.fdctMulC,
                cacheAY, m * 256, cacheACb, cacheACr, m * 64, jpegScA
              );
              cacheAValid[m] = 1;
            }
            Jpeg.decodeMcu420(
              cacheAY, m * 256, cacheACb, cacheACr, m * 64,
              w, h, mx, my, jpegScA.idctScaleY, jpegScA.idctScaleC, out, jpegScA
            );
          }
          lastGoodMcu = m;
        }
      }
      return { data: out, w, h };
    }

    // ---- 5. MOTION THEFT ----
    if (id === 'motion-theft') {
      const gain = p.gain * env * d;
      const resRate = clamp(p.residual / 100, 0, 1);
      const refresh = Math.max(1, Math.min(32, Math.round(p.refresh)));
      if (!hasCarry || stepCount % refresh === 0) {
        carryA.set(a.data);
        hasCarry = true;
      }
      const refB = hasPrevB ? { data: prevB, w, h } : a;
      const mvB = Motion.estimate(refB, b, { range: 16, scratch: motSc });
      // Steal B's real motion vectors to carry A's pixels!
      Motion.warp({ data: carryA, w, h }, mvB, { gain: Math.max(0.25, gain), out });
      // Admit B's residuals progressively until clean B at t=1.
      const bWeight = clamp(t * (0.4 + 0.6 * resRate) + t * t * 0.6, 0, 1);
      const bw256 = Math.round(bWeight * 256);
      const aw256 = 256 - bw256;
      const bd = b.data;
      const n = w * h * 4;
      for (let i = 0; i < n; i += 4) {
        out[i] = (out[i] * aw256 + bd[i] * bw256) >> 8;
        out[i + 1] = (out[i + 1] * aw256 + bd[i + 1] * bw256) >> 8;
        out[i + 2] = (out[i + 2] * aw256 + bd[i + 2] * bw256) >> 8;
        out[i + 3] = 255;
      }
      carryA.set(out);
      prevB.set(b.data);
      hasPrevB = true;
      stepCount++;
      return { data: out, w, h };
    }

    // ---- 6. DECODER CATCH-UP ----
    if (id === 'decoder-catch-up') {
      const burst = Math.max(1, Math.min(12, Math.round(p.burst)));
      const tile = Math.max(8, Math.min(64, Math.round(p.tile)));
      const recBias = clamp(p.recovery / 100, 0, 1);
      const cols = Math.ceil(w / tile);
      const rows = Math.ceil(h / tile);
      const ad = a.data;
      const bd = b.data;
      const refB = hasPrevB ? prevB : a.data;
      const epoch = Math.floor(fKey / Math.max(1, burst * 3));

      for (let ty = 0; ty < rows; ty++) {
        const by = ty * tile;
        const limY = Math.min(tile, h - by);
        for (let tx = 0; tx < cols; tx++) {
          const bx = tx * tile;
          const limX = Math.min(tile, w - bx);
          // Measure local change energy in B so active B blocks recover earlier.
          let energy = 0;
          for (let y = 0; y < limY; y += 4) {
            const row = ((by + y) * w + bx) << 2;
            for (let x = 0; x < limX; x += 4) {
              const p4 = row + (x << 2);
              const diff = Math.abs(bd[p4] - refB[p4]) + Math.abs(bd[p4 + 1] - refB[p4 + 1]);
              energy += diff;
            }
          }
          const eNorm = Math.min(1, energy / Math.max(1, limX * limY * 1.5));
          const tid = ty * cols + tx;
          const rnd = rand01(baseSeed, tid, 41);
          const thr = clamp(rnd * (1 - recBias * 0.35) + (1 - eNorm) * recBias * 0.35, 0.04, 0.96);
          const recovered = thr <= t;
          const src = recovered ? bd : (hasCarry && (tid + epoch) % 3 === 0 ? carryA : ad);
          for (let y = 0; y < limY; y++) {
            const row = ((by + y) * w + bx) << 2;
            out.set(src.subarray(row, row + (limX << 2)), row);
          }
        }
      }
      if (!hasCarry || stepCount % burst === 0) {
        carryA.set(a.data);
        hasCarry = true;
      }
      prevB.set(b.data);
      hasPrevB = true;
      stepCount++;
      return { data: out, w, h };
    }

    // ---- 7. FIELD CHANGE ----
    if (id === 'field-change') {
      const gapFrac = clamp(p.gap / 12, 0.08, 0.7);
      const parity = p.field === 'even' ? 0 : 1;
      const combShift = Math.round((p.comb / 100) * 18 * env * d);
      // First field switches over [0 .. 1 - gapFrac/2], second over [gapFrac/2 .. 1].
      const tFirst = clamp(t / (1 - gapFrac * 0.45), 0, 1);
      const tSecond = clamp((t - gapFrac * 0.45) / (1 - gapFrac * 0.45), 0, 1);
      const ad = a.data;
      const bd = b.data;
      const rowBytes = w * 4;

      for (let y = 0; y < h; y++) {
        const isFirst = (y & 1) === parity;
        const tf = isFirst ? tFirst : tSecond;
        const m256 = Math.round(tf * 256);
        const i256 = 256 - m256;
        const dx = isFirst ? combShift : -combShift;
        const dstRow = y * rowBytes;
        const srcRow = y * rowBytes;
        if (m256 <= 0 && dx === 0) {
          out.set(ad.subarray(srcRow, srcRow + rowBytes), dstRow);
        } else if (m256 >= 256 && dx === 0) {
          out.set(bd.subarray(srcRow, srcRow + rowBytes), dstRow);
        } else {
          for (let x = 0; x < w; x++) {
            const sx = clamp(x + dx, 0, w - 1);
            const sp = srcRow + (sx << 2);
            const dp = dstRow + (x << 2);
            out[dp] = (ad[sp] * i256 + bd[sp] * m256) >> 8;
            out[dp + 1] = (ad[sp + 1] * i256 + bd[sp + 1] * m256) >> 8;
            out[dp + 2] = (ad[sp + 2] * i256 + bd[sp + 2] * m256) >> 8;
            out[dp + 3] = 255;
          }
        }
      }
      return { data: out, w, h };
    }

    // ---- 8. TAPE SPLICE ----
    if (id === 'tape-splice') {
      const bandH = Math.max(2, Math.round((h * clamp(p.band, 1, 30)) / 100));
      const seamY = Math.round((1 - t) * h);
      const slipPeak = p.slip * env * d;
      const jitPeak = p.jitter * env * d;
      const ad = a.data;
      const bd = b.data;
      const rowBytes = w * 4;

      for (let y = 0; y < h; y++) {
        const src = y >= seamY ? bd : ad;
        const dist = Math.abs(y - seamY);
        const dstRow = y * rowBytes;
        if (dist >= bandH) {
          out.set(src.subarray(dstRow, dstRow + rowBytes), dstRow);
          continue;
        }
        const falloff = 1 - dist / bandH;
        const jit = (rand01(baseSeed, fKey, y * 13 + 7) - 0.5) * 2 * jitPeak * falloff;
        const dx = Math.round(slipPeak * falloff + jit);
        const shift = ((dx % w) + w) % w;
        if (shift === 0) {
          out.set(src.subarray(dstRow, dstRow + rowBytes), dstRow);
        } else {
          const splitBytes = (w - shift) * 4;
          out.set(src.subarray(dstRow + shift * 4, dstRow + rowBytes), dstRow);
          out.set(src.subarray(dstRow, dstRow + shift * 4), dstRow + splitBytes);
        }
        if (dist <= 1) {
          for (let x = 0; x < rowBytes; x += 4) {
            out[dstRow + x] = Math.min(255, out[dstRow + x] + Math.round(32 * env));
            out[dstRow + x + 1] = Math.min(255, out[dstRow + x + 1] + Math.round(32 * env));
            out[dstRow + x + 2] = Math.min(255, out[dstRow + x + 2] + Math.round(32 * env));
          }
        }
      }
      return { data: out, w, h };
    }

    // ---- 9. COLOUR ARRIVES FIRST ----
    if (id === 'colour-arrives-first') {
      const lead = clamp(p.lead / 100, 0.05, 0.9);
      const tChroma = clamp(t / Math.max(0.15, 1 - lead * 0.6), 0, 1);
      const tLuma = clamp((t - lead * 0.45) / Math.max(0.15, 1 - lead * 0.45), 0, 1);
      const dx = Math.round(p.delay * env * d);
      const blurR = Math.round(p.blur * env * d);

      Jpeg.rgbaToYCbCr(a.data, w, h, yA, cbA, crA);
      Jpeg.rgbaToYCbCr(b.data, w, h, yB, cbB, crB);

      const cM = Math.round(tChroma * 256);
      const cI = 256 - cM;
      const yM = Math.round(tLuma * 256);
      const yI = 256 - yM;
      const n = w * h;
      for (let i = 0; i < n; i++) {
        yA[i] = (yA[i] * yI + yB[i] * yM) >> 8;
        cbA[i] = (cbA[i] * cI + cbB[i] * cM) >> 8;
        crA[i] = (crA[i] * cI + crB[i] * cM) >> 8;
      }
      if (blurR > 0) {
        blurPlaneX(cbA, w, h, blurR, rowBuf);
        blurPlaneX(crA, w, h, blurR, rowBuf);
      }
      if (dx !== 0) {
        for (let y = 0; y < h; y++) {
          const row = y * w;
          for (let x = 0; x < w; x++) {
            rowBuf[x] = cbA[row + clamp(x - dx, 0, w - 1)];
          }
          cbA.set(rowBuf.subarray(0, w), row);
          for (let x = 0; x < w; x++) {
            rowBuf[x] = crA[row + clamp(x + dx, 0, w - 1)];
          }
          crA.set(rowBuf.subarray(0, w), row);
        }
      }
      Jpeg.yCbCrToRgba(yA, cbA, crA, w, h, out);
      return { data: out, w, h };
    }

    // ---- 10. FEEDBACK TUNNEL ----
    if (id === 'feedback-tunnel') {
      if (!hasFb) {
        fbBuf.set(a.data);
        hasFb = true;
      }
      const ret = clamp((p.return / 100) * env * d, 0, 0.96);
      const scale = 100 / clamp(100 + (p.zoom - 100) * env, 90, 115);
      const rad = (-p.turn * env * Math.PI) / 180;
      const cosA = Math.cos(rad) * scale;
      const sinA = Math.sin(rad) * scale;
      const cx = (w - 1) * 0.5;
      const cy = (h - 1) * 0.5;
      const maxR = Math.hypot(cx, cy) || 1;
      const ret256 = Math.round(ret * 256);
      const inv256 = 256 - ret256;
      const maxX = w - 1;
      const maxY = h - 1;
      const dux = Math.round(cosA * 65536);
      const dvx = Math.round(sinA * 65536);
      const duy = Math.round(-sinA * 65536);
      const dvy = Math.round(cosA * 65536);
      const uOrigin = Math.round((cx - cx * cosA + cy * sinA) * 65536);
      const vOrigin = Math.round((cy - cx * sinA - cy * cosA) * 65536);

      const ad = a.data;
      const bd = b.data;
      const tunnelR = t * 1.18;
      const feather = 0.16;

      for (let y = 0; y < h; y++) {
        let u = uOrigin + y * duy;
        let v = vOrigin + y * dvy;
        const dy = (y - cy) / maxR;
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const sx = u >> 16;
          const sy = v >> 16;
          u += dux;
          v += dvx;
          const dx = (x - cx) / maxR;
          const rNorm = Math.sqrt(dx * dx + dy * dy);
          const idx = (row + x) << 2;

          let ar = ad[idx];
          let ag = ad[idx + 1];
          let ab = ad[idx + 2];
          if (ret256 > 0 && sx >= 0 && sx < maxX && sy >= 0 && sy < maxY) {
            const sp = (sy * w + sx) << 2;
            ar = (ar * inv256 + fbBuf[sp] * ret256) >> 8;
            ag = (ag * inv256 + fbBuf[sp + 1] * ret256) >> 8;
            ab = (ab * inv256 + fbBuf[sp + 2] * ret256) >> 8;
          }

          // Growing circular/tunnel opening admits clean B from center outward.
          const edge = clamp((tunnelR - rNorm) / feather, 0, 1);
          const bm = Math.round(edge * 256);
          const bi = 256 - bm;
          out[idx] = (ar * bi + bd[idx] * bm) >> 8;
          out[idx + 1] = (ag * bi + bd[idx + 1] * bm) >> 8;
          out[idx + 2] = (ab * bi + bd[idx + 2] * bm) >> 8;
          out[idx + 3] = 255;
        }
      }
      fbBuf.set(out);
      stepCount++;
      return { data: out, w, h };
    }

    out.set(t < 0.5 ? a.data : b.data);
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

root.S88GlitchWipes = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
