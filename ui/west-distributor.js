// WEST DISTRIBUTOR — Hand-Drawn Creased-Paper West Coast Modular Synth UI
// Renders the full interactive schematic (dual 12-input MIXER, 4x5 spatial
// DISTRIBUTOR, quad VOLTAGE SOURCE with 4x5 quincunx pots & 4 circular compass
// dials, sweeping control leads, and top-right Power Supply / VU meter box).
// Living color lights every active cable, quadrant, arrow & meter at 60fps.
// Exports window.S88WestDistributor = { mount, stop, runtime }.
(function (root) {
'use strict';

const DSP = () => root.S88WestDistributorDsp;
const NS = 'http://www.w3.org/2000/svg';

const isNative = () => !!(root.__JUCE__ && root.__JUCE__.backend);
const _wdJuceCalls = new Map();
let _wdJuceNextId = 3e9;
let _wdJuceBound = false;
function nativeCall(cmd, ...args) {
  if (!isNative()) return Promise.resolve(null);
  const backend = root.__JUCE__.backend;
  if (!_wdJuceBound) {
    _wdJuceBound = true;
    backend.addEventListener('__juce__complete', ({ promiseId, result }) => {
      const done = _wdJuceCalls.get(promiseId);
      if (done) { _wdJuceCalls.delete(promiseId); done(result); }
    });
  }
  return new Promise((resolve) => {
    const id = _wdJuceNextId++;
    _wdJuceCalls.set(id, resolve);
    backend.emitEvent('__juce__invoke', { name: 's88', params: [cmd, ...args], resultId: id });
  });
}
let nativeSyncTimer = 0;
function pushNativeState() {
  if (!isNative() || !runtime.state) return;
  if (nativeSyncTimer) return;
  nativeSyncTimer = root.setTimeout(() => {
    nativeSyncTimer = 0;
    if (runtime.state) nativeCall('wdSetState', JSON.stringify(runtime.state));
  }, 16);
}

const runtime = {
  state: null,
  rt: null,
  audio: null,
  box: null,
  host: null,
  raf: 0,
  lastTs: 0,
  selectedSrc: null, // { fromCh, fromOut } while repatching a control lead
  dom: null,
  statusMsg: 'Click POWER to energize leads and start West Coast synthesis.',
  keyHandler: null,
};

// Geometry constants matching uploaded drawing proportions inside 1160x760 viewBox
const MIX_COLS_X = [166, 260, 358, 434];
const MIX_ROWS_Y = [248, 306, 364];
const MIX_JACK_X = [148, 170, 192, 236, 258, 280, 336, 358, 380, 416, 438, 460];
const MIX_JACK_Y = 202;

const DIST_KNOB_X = 562;
const DIST_ROWS_Y = [226, 270, 314, 358];
const DIST_COLS_X = [644, 676, 708, 740, 772];

const VS_BAY_CX = [188, 312, 436, 560];
const VS_QUIN_Y = 556;
const VS_QUIN_OFF = [
  [-24, -22], // A top-left
  [ 24, -22], // B top-right
  [ 24,  22], // C bottom-right
  [-24,  22], // D bottom-left
  [  0,   0], // E center
];
const VS_COMPASS_Y = 650;
const VS_COMPASS_R = 44;

const RATE_X = [644, 644, 644, 644];
const RATE_Y = [528, 574, 620, 666];

const VS_MAT_X = [690, 712, 734, 756, 778];
const VS_MAT_Y = [528, 574, 620, 666];

const PWR_RED_X = 966, PWR_BLK_X = 992, PWR_TERM_Y = 260;

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function f1(n) {
  return (Math.round(n * 10) / 10).toString();
}

// Deterministic pseudo-random generator for organic hand-drawn jitter
function seededRng(seed) {
  let s = (Math.floor(seed * 9301 + 49297) % 233280 + 233280) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return (s / 233280) * 2 - 1; // -1..1
  };
}

// Multi-knot bowed freehand line: subdivides long lines so they visibly wander like real ink
function freehandLineD(x1, y1, x2, y2, amp, seed, overshoot) {
  const rng = seededRng(seed);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const ov = overshoot != null ? overshoot : 0;
  const sx = x1 - (dx / len) * ov + rng() * amp * 0.35;
  const sy = y1 - (dy / len) * ov + rng() * amp * 0.35;
  const ex = x2 + (dx / len) * ov + rng() * amp * 0.35;
  const ey = y2 + (dy / len) * ov + rng() * amp * 0.35;
  const segs = Math.max(3, Math.min(9, Math.round(len / 85) + 2));
  const bow = rng() * amp * 0.85;
  const pts = [[sx, sy]];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const arch = Math.sin(t * Math.PI) * bow;
    const tremor = rng() * amp * 0.65;
    pts.push([sx + (ex - sx) * t + nx * (arch + tremor), sy + (ey - sy) * t + ny * (arch + tremor)]);
  }
  pts.push([ex, ey]);
  let d = `M ${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const mx = (p0[0] + p1[0]) * 0.5;
    const my = (p0[1] + p1[1]) * 0.5;
    d += ` Q ${f1(p0[0])} ${f1(p0[1])}, ${f1(mx)} ${f1(my)}`;
  }
  d += ` L ${f1(ex)} ${f1(ey)}`;
  return d;
}

// Crooked, non-90° freehand box from 4 skewed corners [[tl],[tr],[br],[bl]] + broken retrace pass
function crookedBoxPaths(corners, seed, cls, ghostCls) {
  const [c0, c1, c2, c3] = corners;
  const s1 = freehandLineD(c0[0], c0[1], c1[0], c1[1], 4.6, seed + 1, 5);
  const s2 = freehandLineD(c1[0], c1[1], c2[0], c2[1], 4.2, seed + 2, 4.5);
  const s3 = freehandLineD(c2[0], c2[1], c3[0], c3[1], 4.8, seed + 3, 5);
  const s4 = freehandLineD(c3[0], c3[1], c0[0], c0[1], 4.2, seed + 4, 4.5);
  const g1 = freehandLineD(c0[0] + 1.5, c0[1] - 2.0, c1[0] - 2.0, c1[1] + 2.2, 5.2, seed + 11, 2);
  const g2 = freehandLineD(c1[0] - 1.8, c1[1] + 1.6, c2[0] + 2.1, c2[1] - 1.8, 4.8, seed + 12, 2);
  const g3 = freehandLineD(c2[0] + 2.0, c2[1] - 1.5, c3[0] - 1.5, c3[1] + 2.4, 5.0, seed + 13, 2);
  const g4 = freehandLineD(c3[0] - 1.6, c3[1] + 1.5, c0[0] + 2.0, c0[1] - 1.8, 4.6, seed + 14, 2);
  const fillPoly = `<polygon class="wd-chassis-fill" points="${corners.map(c => f1(c[0]) + ',' + f1(c[1])).join(' ')}"/>`;
  return fillPoly +
         `<path class="${cls}" d="${s1} ${s2} ${s3} ${s4}"/>` +
         (ghostCls ? `<path class="${ghostCls}" d="${g1} ${g2} ${g3} ${g4}"/>` : '');
}

// Single-stroke rough vector handwriting glyph table (0..1 width x 0..1 height, y=0 top, y=1 baseline)
const HAND_GLYPHS = {
  A: [[[0.06,1],[0.48,0.02],[0.90,1]], [[0.24,0.62],[0.76,0.58]]],
  B: [[[0.14,0.04],[0.12,1]], [[0.14,0.05],[0.68,0.08],[0.78,0.28],[0.56,0.48],[0.14,0.50],[0.76,0.56],[0.82,0.82],[0.56,0.98],[0.12,0.98]]],
  C: [[[0.84,0.18],[0.56,0.04],[0.24,0.16],[0.10,0.52],[0.22,0.88],[0.58,0.98],[0.86,0.84]]],
  D: [[[0.14,0.04],[0.12,0.98]], [[0.12,0.06],[0.62,0.08],[0.86,0.34],[0.84,0.72],[0.56,0.96],[0.12,0.98]]],
  E: [[[0.80,0.06],[0.18,0.05],[0.14,0.98],[0.84,0.96]], [[0.16,0.50],[0.66,0.48]]],
  F: [[[0.80,0.06],[0.16,0.05],[0.14,0.98]], [[0.16,0.50],[0.68,0.48]]],
  G: [[[0.84,0.20],[0.58,0.04],[0.22,0.18],[0.10,0.56],[0.24,0.90],[0.62,0.98],[0.84,0.76],[0.82,0.52],[0.50,0.54]]],
  H: [[[0.16,0.04],[0.12,0.98]], [[0.82,0.06],[0.78,0.98]], [[0.14,0.50],[0.82,0.48]]],
  I: [[[0.26,0.06],[0.66,0.05]], [[0.46,0.06],[0.44,0.96]], [[0.24,0.98],[0.68,0.96]]],
  J: [[[0.72,0.05],[0.68,0.78],[0.52,0.98],[0.24,0.94],[0.12,0.74]]],
  K: [[[0.16,0.04],[0.14,0.98]], [[0.82,0.08],[0.16,0.56],[0.84,0.96]]],
  L: [[[0.18,0.04],[0.14,0.96],[0.82,0.94]]],
  M: [[[0.08,0.98],[0.14,0.05],[0.48,0.56],[0.82,0.06],[0.86,0.98]]],
  N: [[[0.14,0.98],[0.16,0.05],[0.80,0.96],[0.82,0.04]]],
  O: [[[0.48,0.05],[0.18,0.18],[0.08,0.54],[0.20,0.88],[0.52,0.98],[0.82,0.82],[0.88,0.44],[0.74,0.14],[0.44,0.06]]],
  P: [[[0.16,0.98],[0.14,0.05],[0.68,0.08],[0.84,0.28],[0.72,0.52],[0.16,0.54]]],
  Q: [[[0.48,0.05],[0.18,0.18],[0.08,0.54],[0.22,0.88],[0.54,0.98],[0.82,0.80],[0.86,0.42],[0.72,0.14],[0.44,0.06]], [[0.56,0.70],[0.92,1.06]]],
  R: [[[0.16,0.98],[0.14,0.05],[0.68,0.08],[0.82,0.26],[0.68,0.48],[0.16,0.52]], [[0.46,0.50],[0.86,0.98]]],
  S: [[[0.80,0.16],[0.56,0.04],[0.22,0.12],[0.14,0.34],[0.42,0.48],[0.76,0.58],[0.84,0.82],[0.56,0.98],[0.20,0.92],[0.10,0.80]]],
  T: [[[0.06,0.06],[0.90,0.04]], [[0.48,0.06],[0.44,0.98]]],
  U: [[[0.16,0.05],[0.14,0.72],[0.30,0.96],[0.66,0.96],[0.82,0.72],[0.82,0.05]]],
  V: [[[0.10,0.05],[0.48,0.98],[0.88,0.04]]],
  W: [[[0.06,0.06],[0.24,0.96],[0.48,0.44],[0.72,0.96],[0.92,0.05]]],
  X: [[[0.12,0.06],[0.86,0.96]], [[0.84,0.05],[0.10,0.98]]],
  Y: [[[0.12,0.06],[0.48,0.52],[0.86,0.04]], [[0.48,0.52],[0.44,0.98]]],
  Z: [[[0.12,0.08],[0.86,0.05],[0.12,0.96],[0.88,0.94]]],
  a: [[[0.72,0.44],[0.46,0.34],[0.20,0.46],[0.14,0.78],[0.36,0.96],[0.64,0.82],[0.74,0.42],[0.78,0.96]]],
  b: [[[0.18,0.02],[0.16,0.98]], [[0.18,0.56],[0.44,0.36],[0.74,0.48],[0.78,0.78],[0.54,0.98],[0.18,0.92]]],
  c: [[[0.76,0.46],[0.50,0.34],[0.20,0.48],[0.14,0.78],[0.36,0.98],[0.74,0.88]]],
  d: [[[0.76,0.02],[0.74,0.98]], [[0.74,0.52],[0.46,0.34],[0.18,0.50],[0.16,0.82],[0.42,0.98],[0.74,0.84]]],
  e: [[[0.14,0.66],[0.78,0.60],[0.72,0.38],[0.42,0.34],[0.16,0.52],[0.18,0.86],[0.48,0.98],[0.78,0.88]]],
  f: [[[0.68,0.08],[0.46,0.02],[0.34,0.22],[0.30,1.00]], [[0.12,0.42],[0.66,0.38]]],
  g: [[[0.76,0.42],[0.44,0.34],[0.18,0.50],[0.18,0.82],[0.46,0.94],[0.74,0.74],[0.74,0.38],[0.70,1.18],[0.44,1.32],[0.18,1.20]]],
  h: [[[0.18,0.02],[0.14,0.98]], [[0.16,0.56],[0.42,0.36],[0.70,0.46],[0.74,0.98]]],
  i: [[[0.44,0.38],[0.40,0.96]], [[0.46,0.12],[0.48,0.18]]],
  j: [[[0.56,0.38],[0.50,1.16],[0.30,1.30],[0.14,1.18]], [[0.58,0.12],[0.60,0.18]]],
  k: [[[0.18,0.02],[0.16,0.98]], [[0.72,0.38],[0.18,0.70],[0.78,0.98]]],
  l: [[[0.44,0.02],[0.40,0.86],[0.56,0.98]]],
  m: [[[0.08,0.98],[0.12,0.38]], [[0.12,0.50],[0.32,0.36],[0.46,0.52],[0.46,0.96]], [[0.46,0.50],[0.68,0.36],[0.84,0.52],[0.86,0.96]]],
  n: [[[0.16,0.98],[0.18,0.38]], [[0.18,0.52],[0.46,0.34],[0.74,0.48],[0.76,0.98]]],
  o: [[[0.46,0.36],[0.18,0.50],[0.14,0.80],[0.38,0.98],[0.70,0.88],[0.78,0.56],[0.56,0.36],[0.40,0.38]]],
  p: [[[0.18,0.38],[0.14,1.32]], [[0.18,0.50],[0.48,0.34],[0.76,0.50],[0.72,0.84],[0.42,0.96],[0.18,0.88]]],
  q: [[[0.74,0.38],[0.70,1.32]], [[0.72,0.50],[0.42,0.34],[0.16,0.52],[0.20,0.86],[0.50,0.96],[0.72,0.80]]],
  r: [[[0.22,0.98],[0.24,0.38]], [[0.24,0.54],[0.48,0.36],[0.74,0.40]]],
  s: [[[0.72,0.44],[0.48,0.34],[0.20,0.42],[0.22,0.58],[0.66,0.70],[0.74,0.88],[0.44,0.98],[0.16,0.90]]],
  t: [[[0.42,0.10],[0.38,0.90],[0.60,0.98]], [[0.14,0.40],[0.68,0.36]]],
  u: [[[0.18,0.38],[0.16,0.82],[0.38,0.98],[0.68,0.86],[0.76,0.38],[0.78,0.98]]],
  v: [[[0.12,0.38],[0.46,0.96],[0.80,0.36]]],
  w: [[[0.06,0.38],[0.26,0.96],[0.48,0.54],[0.68,0.96],[0.90,0.36]]],
  x: [[[0.14,0.38],[0.78,0.96]], [[0.76,0.36],[0.12,0.98]]],
  y: [[[0.16,0.38],[0.46,0.94]], [[0.78,0.36],[0.46,0.94],[0.24,1.32]]],
  z: [[[0.16,0.40],[0.78,0.36],[0.14,0.96],[0.82,0.94]]],
  '0': [[[0.48,0.06],[0.18,0.24],[0.14,0.72],[0.36,0.98],[0.70,0.88],[0.82,0.44],[0.66,0.10],[0.42,0.08]]],
  '1': [[[0.26,0.26],[0.48,0.04],[0.44,0.98]], [[0.24,0.98],[0.68,0.96]]],
  '2': [[[0.16,0.24],[0.44,0.04],[0.76,0.18],[0.74,0.46],[0.12,0.96],[0.82,0.94]]],
  '3': [[[0.16,0.14],[0.52,0.04],[0.78,0.22],[0.62,0.48],[0.34,0.50],[0.72,0.58],[0.82,0.82],[0.52,0.98],[0.16,0.90]]],
  '4': [[[0.20,0.06],[0.14,0.58],[0.84,0.54]], [[0.66,0.06],[0.62,0.98]]],
  '5': [[[0.78,0.06],[0.22,0.06],[0.16,0.46],[0.58,0.42],[0.82,0.62],[0.72,0.92],[0.36,0.98],[0.14,0.88]]],
  '6': [[[0.72,0.10],[0.38,0.06],[0.16,0.36],[0.16,0.84],[0.46,0.98],[0.78,0.82],[0.74,0.54],[0.42,0.48],[0.16,0.62]]],
  '7': [[[0.14,0.08],[0.84,0.04],[0.36,0.98]]],
  '8': [[[0.48,0.48],[0.20,0.30],[0.26,0.08],[0.68,0.08],[0.78,0.30],[0.48,0.48],[0.14,0.72],[0.28,0.98],[0.72,0.96],[0.82,0.70],[0.48,0.48]]],
  '9': [[[0.74,0.34],[0.52,0.06],[0.20,0.18],[0.18,0.46],[0.46,0.56],[0.76,0.36],[0.70,0.98]]],
  '(': [[[0.62,0.02],[0.36,0.32],[0.34,0.74],[0.60,1.08]]],
  ')': [[[0.34,0.02],[0.62,0.32],[0.64,0.74],[0.36,1.08]]],
  ';': [[[0.46,0.36],[0.48,0.42]], [[0.48,0.72],[0.42,0.98],[0.28,1.12]]],
  ',': [[[0.50,0.78],[0.42,1.06],[0.30,1.16]]],
  '.': [[[0.44,0.88],[0.48,0.94]]],
  '-': [[[0.18,0.54],[0.78,0.50]]],
  '/': [[[0.74,0.04],[0.20,1.02]]],
  ':': [[[0.46,0.36],[0.48,0.42]], [[0.46,0.82],[0.48,0.88]]],
};

// Render string as genuine thick, scribbly felt-tip vector pen strokes (zero SVG font glyphs!)
function handWrite(str, x, y, opts) {
  const o = opts || {};
  const text = String(str || '');
  const size = o.size || 13;
  const isSmall = size <= 9.6;
  const seed = o.seed || (text.length * 37 + Math.round(x + y));
  const rng = seededRng(seed);
  const slant = o.slant != null ? o.slant : (o.italic ? -0.28 : -0.14);
  const tracking = o.tracking != null ? o.tracking : (o.wide ? 0.94 : 0.72);
  const stroke = o.stroke || '#16130f';
  const rawSw = o.strokeWidth != null ? o.strokeWidth * 1.62 : Math.max(1.9, size * 0.175);
  const sw = isSmall ? Math.min(rawSw, 1.85) : rawSw;
  const opacity = o.opacity != null ? o.opacity : 0.95;
  const align = o.align || 'start';

  // Helper: convert polyline points to curved quadratic Bezier scribbles with slight pen overshoot
  const scribblePath = (pts, jitterAmp, flickAmp) => {
    if (!pts.length) return '';
    const pList = pts.map(([px, py]) => [px, py]);
    if (pList.length === 1) {
      const [px, py] = pList[0];
      return `M ${f1(px - jitterAmp * 0.3)} ${f1(py)} Q ${f1(px)} ${f1(py + jitterAmp * 0.45)}, ${f1(px + jitterAmp * 0.55)} ${f1(py - jitterAmp * 0.25)}`;
    }
    if (pList.length === 2) {
      const [x0, y0] = pList[0];
      const [x1, y1] = pList[1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const bow = rng() * Math.max(jitterAmp * 1.35, len * 0.085);
      pList.splice(1, 0, [(x0 + x1) * 0.5 + nx * bow, (y0 + y1) * 0.5 + ny * bow]);
    }
    // Slight entry/exit overshoot flicks along first & last segment tangents
    if (flickAmp > 0) {
      const [ax, ay] = pList[0];
      const [bx, by] = pList[1];
      const l0 = Math.hypot(bx - ax, by - ay) || 1;
      const f0 = rng() * flickAmp;
      pList[0] = [ax - ((bx - ax) / l0) * f0, ay - ((by - ay) / l0) * f0];

      const n = pList.length - 1;
      const [cx, cy] = pList[n - 1];
      const [dx, dy] = pList[n];
      const l1 = Math.hypot(dx - cx, dy - cy) || 1;
      const f1a = (rng() * 0.5 + 0.5) * flickAmp;
      pList[n] = [dx + ((dx - cx) / l1) * f1a, dy + ((dy - cy) / l1) * f1a];
    }

    let d = `M ${f1(pList[0][0])} ${f1(pList[0][1])}`;
    for (let i = 1; i < pList.length - 1; i++) {
      const mx = (pList[i][0] + pList[i + 1][0]) * 0.5;
      const my = (pList[i][1] + pList[i + 1][1]) * 0.5;
      d += ` Q ${f1(pList[i][0])} ${f1(pList[i][1])}, ${f1(mx)} ${f1(my)}`;
    }
    const last = pList[pList.length - 1];
    d += ` T ${f1(last[0])} ${f1(last[1])}`;
    return d;
  };

  // Compute approximate advance width per character
  const advs = [];
  let totalW = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    let a;
    if (ch === ' ') a = 0.48;
    else if (/[ilI.,:;()\/]/.test(ch)) a = 0.46;
    else if (/[mwMW]/.test(ch)) a = 0.92;
    else a = 0.74;
    const jit = 0.88 + (rng() * 0.5 + 0.5) * 0.26;
    const w = size * a * (tracking / 0.72) * jit;
    advs.push(w);
    totalW += w;
  }

  let curX = align === 'middle' ? -totalW * 0.5 : (align === 'end' ? -totalW : 0);
  let walkY = 0;
  let prevEnd = null;
  let prevLower = false;
  const dParts = [];
  const d2Parts = [];
  const ptJit = size * (isSmall ? 0.036 : 0.056);
  const bleedJit = size * (isSmall ? 0.032 : 0.058);
  const flickAmp = size * (isSmall ? 0.032 : 0.048);

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const isLower = ch >= 'a' && ch <= 'z';
    const glyph = HAND_GLYPHS[ch] || HAND_GLYPHS[ch.toUpperCase()] || null;
    walkY = Math.max(-size * 0.14, Math.min(size * 0.14, walkY + rng() * (size * 0.06)));
    let curStart = null;
    let curEnd = null;

    if (glyph) {
      const chH = size * (0.86 + (rng() * 0.5 + 0.5) * 0.28);
      const chW = advs[i] * (0.94 + rng() * 0.16);
      const baseOff = walkY + rng() * (size * (isSmall ? 0.06 : 0.10));
      const chRot = rng() * (isSmall ? 0.10 : 0.17);
      const cosR = Math.cos(chRot);
      const sinR = Math.sin(chRot);
      for (const strokePts of glyph) {
        const pts1 = [];
        const pts2 = [];
        for (let p = 0; p < strokePts.length; p++) {
          const lx = (strokePts[p][0] - 0.5) * chW;
          const ly = (strokePts[p][1] - 1.0) * chH;
          const rx = lx * cosR - ly * sinR + (1 - strokePts[p][1]) * (-slant * chH);
          const ry = lx * sinR + ly * cosR;
          const px = curX + advs[i] * 0.5 + rx + rng() * ptJit;
          const py = baseOff + ry + rng() * ptJit;
          pts1.push([px, py]);
          pts2.push([px + rng() * bleedJit, py + rng() * bleedJit]);
        }
        if (!curStart && pts1.length) curStart = pts1[0];
        if (pts1.length) curEnd = pts1[pts1.length - 1];
        dParts.push(scribblePath(pts1, ptJit, flickAmp));
        d2Parts.push(scribblePath(pts2, bleedJit, flickAmp * 1.15));
      }

      // Fast curved cursive connector tail between adjacent lowercase letters in italic scrawl
      if (o.italic && prevLower && isLower && prevEnd && curStart) {
        const mx = (prevEnd[0] + curStart[0]) * 0.5 + rng() * (size * 0.04);
        const my = Math.max(prevEnd[1], curStart[1]) + size * (0.04 + (rng() * 0.5 + 0.5) * 0.08);
        d2Parts.push(`M ${f1(prevEnd[0])} ${f1(prevEnd[1])} Q ${f1(mx)} ${f1(my)}, ${f1(curStart[0])} ${f1(curStart[1])}`);
      }
      prevEnd = curEnd;
    } else {
      prevEnd = null;
    }
    prevLower = isLower;
    curX += advs[i];
  }

  const rot = o.rotate || (rng() * 2.8);
  const tf = `translate(${f1(x)},${f1(y)}) rotate(${rot.toFixed(2)})`;
  return `<g class="wd-hand-writing" transform="${tf}" aria-hidden="true">`
    + `<path class="wd-hand-stroke" d="${dParts.join(' ')}" stroke="${esc(stroke)}" stroke-width="${sw.toFixed(2)}" opacity="${opacity.toFixed(2)}"/>`
    + `<path class="wd-hand-stroke wd-hand-bleed" d="${d2Parts.join(' ')}" stroke="${esc(stroke)}" stroke-width="${(sw * 0.64).toFixed(2)}" opacity="${(opacity * 0.44).toFixed(2)}"/>`
    + `</g>`;
}

// Lopsided, egg-shaped, slightly over-stroked hand-drawn pencil loop
function sketchCircleD(cx, cy, r, seed, wobble, overlap) {
  const rng = seededRng(seed);
  const segs = 13;
  const a0 = rng() * Math.PI * 2;
  const total = Math.PI * 2 + (overlap != null ? overlap : 0.62);
  const wb = wobble || 0.14;
  const rx = r * (1 + rng() * wb);
  const ry = r * (1 + rng() * wb);
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = a0 + t * total;
    const jitter = 1 + rng() * wb;
    pts.push([cx + Math.cos(a) * rx * jitter, cy + Math.sin(a) * ry * jitter]);
  }
  let d = `M ${f1(pts[0][0])} ${f1(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const mx = (p0[0] + p1[0]) * 0.5;
    const my = (p0[1] + p1[1]) * 0.5;
    d += ` Q ${f1(p0[0])} ${f1(p0[1])}, ${f1(mx)} ${f1(my)}`;
  }
  return d;
}

// Procedural stains, coffee rings, dark smudges, crease grime & blotches on lighter vellum
function renderStainsSvg() {
  return `<g class="wd-stains" aria-hidden="true" pointer-events="none">
    <!-- Full-sheet seamless paper crinkle/tooth texture -->
    <rect x="-20" y="-30" width="1200" height="800" fill="#e6dfd0" opacity="0.20" filter="url(#wd-paper-grain)" style="mix-blend-mode:multiply"/>
    <!-- Heavy ink/toner blotch behind top speaker arrows (matches photo!) -->
    <ellipse cx="708" cy="126" rx="46" ry="22" fill="#231c13" opacity="0.26" filter="url(#wd-smudge)" transform="rotate(-12 708 126)"/>
    <ellipse cx="690" cy="116" rx="22" ry="14" fill="#18120c" opacity="0.22" filter="url(#wd-smudge)"/>
    <!-- Coffee ring stain upper-left -->
    <circle cx="152" cy="108" r="78" fill="none" stroke="#6c4d28" stroke-width="5.5" opacity="0.16" filter="url(#wd-smudge)"/>
    <circle cx="156" cy="110" r="76" fill="none" stroke="#4f3618" stroke-width="2.0" opacity="0.13"/>
    <!-- Dark grime/water stain along vertical center-right fold (x ~ 748) -->
    <ellipse cx="748" cy="392" rx="18" ry="170" fill="#3a2f1e" opacity="0.15" filter="url(#wd-smudge)"/>
    <ellipse cx="752" cy="542" rx="16" ry="110" fill="#2b2114" opacity="0.18" filter="url(#wd-smudge)"/>
    <!-- Eraser/graphite smudges inside bottom Voltage Source & upper-right -->
    <ellipse cx="322" cy="598" rx="64" ry="38" fill="#4e402c" opacity="0.14" filter="url(#wd-smudge)"/>
    <ellipse cx="566" cy="636" rx="48" ry="34" fill="#635034" opacity="0.14" filter="url(#wd-smudge)"/>
    <ellipse cx="1010" cy="196" rx="58" ry="42" fill="#735834" opacity="0.12" filter="url(#wd-smudge)"/>
    <!-- Scattered dark foxing blotches & pencil specks -->
    <circle cx="44" cy="488" r="14" fill="#524026" opacity="0.15" filter="url(#wd-smudge)"/>
    <circle cx="242" cy="462" r="22" fill="#665034" opacity="0.14" filter="url(#wd-smudge)"/>
    <circle cx="888" cy="660" r="32" fill="#524228" opacity="0.15" filter="url(#wd-smudge)"/>
    <circle cx="1096" cy="502" r="26" fill="#58462c" opacity="0.13" filter="url(#wd-smudge)"/>
    <circle cx="428" cy="238" r="16" fill="#3b3020" opacity="0.12" filter="url(#wd-smudge)"/>
    <!-- Stray graphite scribble ticks & eraser crumbs -->
    <path d="M 412 292 L 424 304 M 426 296 L 434 302 M 268 136 L 284 139 M 514 684 Q 528 692, 544 682 M 844 622 L 856 618" fill="none" stroke="#2c2419" stroke-width="1" opacity="0.28"/>
    <path d="M 94 264 L 96 266 M 618 430 L 622 434 M 804 416 L 809 412 M 368 446 L 382 444" fill="none" stroke="#362b1c" stroke-width="1.3" opacity="0.32"/>
  </g>`;
}

function knobAngle(val) {
  const v = Math.max(0, Math.min(1, Number(val || 0)));
  return -135 + v * 270;
}

function knobPtrCoords(cx, cy, r, val) {
  const rad = (knobAngle(val) - 90) * Math.PI / 180;
  return {
    x1: cx + Math.cos(rad) * (r * 0.25),
    y1: cy + Math.sin(rad) * (r * 0.25),
    x2: cx + Math.cos(rad) * (r * 0.88),
    y2: cy + Math.sin(rad) * (r * 0.88),
  };
}

function targetCoords(ld) {
  if (ld.toKind === 'mix') {
    const ch = Math.max(0, Math.min(3, ld.toCh | 0));
    const idx = Math.max(0, Math.min(2, ld.toIdx | 0));
    return { x: MIX_JACK_X[ch * 3 + idx], y: MIX_JACK_Y };
  }
  const ch = Math.max(0, Math.min(3, ld.toCh | 0));
  const o = Math.max(0, Math.min(4, ld.toIdx | 0));
  return { x: DIST_COLS_X[o], y: DIST_ROWS_Y[ch] };
}

function controlLeadPath(ld, idx) {
  const sx = VS_MAT_X[ld.fromOut];
  const sy = VS_MAT_Y[ld.fromCh];
  const dst = targetCoords(ld);
  if (ld.toKind === 'mix') {
    const bendX = 835 + (idx % 5) * 6;
    return `M ${sx} ${sy} C ${bendX} ${sy}, ${bendX} 448, ${dst.x} 448 S ${dst.x} 225, ${dst.x} ${dst.y}`;
  }
  // Sweep out to the right margin and arch gracefully into the Distributor matrix
  const lane = 804 + (ld.fromOut * 11) + (ld.fromCh * 4.5);
  const midY = (sy + dst.y) * 0.5;
  return `M ${sx} ${sy} C ${lane} ${sy - 6}, ${lane + 14} ${midY + 24}, ${lane + 8} ${midY} C ${lane + 2} ${dst.y + 34}, ${dst.x + 36} ${dst.y + 18}, ${dst.x} ${dst.y}`;
}

function renderKnobSvg(id, cx, cy, r, val, title, dataAttrs, showDots) {
  const ptr = knobPtrCoords(cx, cy, r, val);
  const seed = id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const mainLoop = sketchCircleD(cx, cy, r, seed, 0.16, 0.85);
  const ghostLoop = sketchCircleD(cx + 1.3, cy - 1.0, r * 0.95, seed + 19, 0.18, 0.55);
  let dots = '';
  if (showDots) {
    const rng = seededRng(seed + 5);
    for (let i = 0; i < 5; i++) {
      const a = (-150 + i * 28) * Math.PI / 180;
      const dx = cx + Math.cos(a) * (r + 7.5 + rng() * 1.6);
      const dy = cy + Math.sin(a) * (r + 7.5 + rng() * 1.6);
      dots += `<circle cx="${f1(dx)}" cy="${f1(dy)}" r="1.35" fill="#231e16" opacity="0.78"/>`;
    }
  }
  return `<g class="wd-knob" data-wd-knob="${esc(id)}" ${dataAttrs || ''} role="slider" aria-label="${esc(title)}" aria-valuemin="0" aria-valuemax="1" aria-valuenow="${f1(val)}">
    <title>${esc(title)}</title>
    ${dots}
    <circle class="wd-knob-hit" cx="${cx}" cy="${cy}" r="${r + 4}"/>
    <circle class="wd-knob-glow" cx="${cx}" cy="${cy}" r="${r + 3.8}" data-wd-kglow="${esc(id)}"/>
    <path class="wd-knob-ring" d="${mainLoop}" filter="url(#wd-pencil)"/>
    <path class="wd-knob-ghost" d="${ghostLoop}"/>
    <line class="wd-knob-ptr" x1="${f1(ptr.x1)}" y1="${f1(ptr.y1)}" x2="${f1(ptr.x2)}" y2="${f1(ptr.y2)}" data-wd-kptr="${esc(id)}"/>
  </g>`;
}

function renderSvgMarkup(state) {
  const D = DSP();
  const chs = D.CHANNELS;
  const outs = D.OUTPUTS;
  const qLabels = D.QUINCUNX_LABELS;

  // 1. 12 Mixer input jacks + 4 chunky hand-sketched jumper cables into Distributor
  const mixJacks = [];
  for (let ch = 0; ch < 4; ch++) {
    for (let k = 0; k < 3; k++) {
      const idx = ch * 3 + k;
      const jx = MIX_JACK_X[idx];
      const jy = MIX_JACK_Y + ((idx % 3) - 1) * 0.9;
      mixJacks.push(`<g class="wd-jack" data-wd-target="mix:${ch}:${k}">
        <title>Ch ${ch + 1} (${chs[ch].name}) — ${chs[ch].inputs[k]} jack</title>
        <circle class="wd-knob-hit" cx="${jx}" cy="${jy}" r="8"/>
        <path class="wd-jack-ring" d="${sketchCircleD(jx, jy, 4.8, 300 + idx, 0.14, 0.4)}"/>
        <circle class="wd-jack-dot" cx="${jx}" cy="${jy}" r="2.8" fill="${chs[ch].color}" data-wd-mjdot="${ch}:${k}"/>
      </g>`);
    }
  }

  // 4 bundled curved multi-stroke jumper cables bridging Mixer top jacks -> Distributor channel knobs
  const jumpers = chs.map((ch, i) => {
    const sx = MIX_JACK_X[i * 3];
    const sy = MIX_JACK_Y - 5;
    const tx = DIST_KNOB_X - 24;
    const ty = DIST_ROWS_Y[i] - 4;
    const archY = 126 + i * 8;
    const d = `M ${sx} ${sy} C ${sx - 4} ${archY - 2}, ${tx - 58} ${archY + 4}, ${tx} ${ty}`;
    const d2 = `M ${sx + 1.5} ${sy + 1} C ${sx + 2} ${archY + 3.5}, ${tx - 62} ${archY - 1.5}, ${tx - 1} ${ty + 2.5}`;
    return `<g filter="url(#wd-pencil)">
      <path class="wd-lead-base" d="${d}" style="stroke-width:2.5;stroke-opacity:0.58"/>
      <path class="wd-lead-base" d="${d2}" style="stroke-width:1.2;stroke-opacity:0.42"/>
      <path class="wd-lead-glow" d="${d}" stroke="${ch.color}" data-wd-jumper="${i}"/>
      <path class="wd-lead-flow" d="${d}" stroke="${ch.color}" data-wd-jflow="${i}"/>
    </g>`;
  }).join('');

  // 2. 12 Mixer rotary knobs (4 channels x 3 inputs)
  const mixKnobs = [];
  for (let ch = 0; ch < 4; ch++) {
    for (let k = 0; k < 3; k++) {
      const label = `Ch ${ch + 1} ${chs[ch].name} · ${chs[ch].inputs[k]}`;
      const rng = seededRng(500 + ch * 11 + k * 3);
      const kx = MIX_COLS_X[ch] + rng() * 2.2;
      const ky = MIX_ROWS_Y[k] + rng() * 2.0;
      mixKnobs.push(renderKnobSvg(
        `mix:${ch}:${k}`, kx, ky, 17, state.mixer[ch][k],
        label, `data-wd-mix="${ch}:${k}"`, false
      ));
      mixKnobs.push(handWrite(chs[ch].inputs[k], kx, ky + 30, { size: 9.2, align: 'middle', italic: true, strokeWidth: 1.0, opacity: 0.72, seed: 510 + ch * 7 + k }));
    }
  }

  // 3. Distributor channel knobs (1..4) + 4x5 matrix jacks + 5 speaker arrows
  const distEls = [];
  for (let ch = 0; ch < 4; ch++) {
    const ry = DIST_ROWS_Y[ch];
    distEls.push(handWrite(String(ch + 1), DIST_KNOB_X - 30, ry + 5, { size: 13.5, align: 'end', strokeWidth: 1.4, seed: 600 + ch }));
    distEls.push(renderKnobSvg(
      `dist:${ch}`, DIST_KNOB_X, ry, 13.5, state.distLevel[ch],
      `Distributor Ch ${ch + 1} (${chs[ch].name}) Level`, `data-wd-dist="${ch}"`, false
    ));
    for (let o = 0; o < 5; o++) {
      const ox = DIST_COLS_X[o];
      distEls.push(`<g class="wd-jack" data-wd-target="dist:${ch}:${o}" data-wd-pin="${ch}:${o}">
        <title>Distributor ${ch + 1} → ${outs[o].code} (${outs[o].label}) — click to pin or complete repatch</title>
        <circle class="wd-knob-hit" cx="${ox}" cy="${ry}" r="8.5"/>
        <path class="wd-jack-ring" d="${sketchCircleD(ox, ry, 5.2, 620 + ch * 9 + o, 0.17, 0.65)}"/>
        <circle class="wd-jack-dot" cx="${ox}" cy="${ry}" r="3.2" data-wd-djdot="${ch}:${o}"/>
      </g>`);
    }
  }
  for (let o = 0; o < 5; o++) {
    const ox = DIST_COLS_X[o];
    const spreadX = ox + (o - 2) * 8;
    const tipY = 76 + Math.abs(o - 2) * 4;
    distEls.push(handWrite(outs[o].code, ox, 200, { size: 10.5, align: 'middle', strokeWidth: 1.35, seed: 690 + o }));
    distEls.push(`<g filter="url(#wd-pencil)">
      <path class="wd-speaker-shaft" d="M ${ox} 162 Q ${ox + (o - 2) * 5} 122, ${spreadX} ${tipY + 10}" data-wd-outshaft="${o}"/>
      <polygon class="wd-speaker-head" points="${spreadX},${tipY} ${spreadX - 6},${tipY + 13} ${spreadX + 6},${tipY + 12}" data-wd-outhead="${o}"/>
      ${handWrite(outs[o].label, spreadX + 3, tipY - 6, { size: 10.8, rotate: -56 + (o % 2 ? 3 : -2.5), italic: true, strokeWidth: 1.15, seed: 695 + o })}
    </g>`);
  }

  // 4. Bottom VOLTAGE SOURCE: 4 bays of quincunx (A/B/C/D/E) knobs + double-sketched compass dials
  const vsEls = [];
  for (let ch = 0; ch < 4; ch++) {
    const cx = VS_BAY_CX[ch];
    // Quincunx 5 knobs
    for (let q = 0; q < 5; q++) {
      const rng = seededRng(700 + ch * 13 + q);
      const kx = cx + VS_QUIN_OFF[q][0] + rng() * 1.8;
      const ky = VS_QUIN_Y + VS_QUIN_OFF[q][1] + rng() * 1.8;
      vsEls.push(renderKnobSvg(
        `vs:${ch}:${q}`, kx, ky, 10.5, state.vsKnobs[ch][q],
        `Voltage Source ${ch + 1} (${chs[ch].name}) · ${qLabels[q]}`, `data-wd-vs="${ch}:${q}"`, false
      ));
      if (ch === 0) {
        const lx = kx + (q === 0 || q === 3 ? -20 : (q === 1 || q === 2 ? 20 : 0));
        const ly = ky + (q === 4 ? -15 : 4);
        vsEls.push(handWrite(qLabels[q], lx, ly, { size: 10.5, align: 'middle', strokeWidth: 1.35, seed: 760 + q }));
      }
    }
    // Hand-drawn double-loop circular quadrant compass dial with skewed crosshairs
    const cy = VS_COMPASS_Y;
    const r = VS_COMPASS_R;
    const sk = (ch % 2 ? 1 : -1) * 2.8;
    vsEls.push(`<g class="wd-compass" data-wd-compass="${ch}" role="application" aria-label="Compass ${ch + 1} ${chs[ch].name}">
      <title>Drag inside compass ${ch + 1} (${chs[ch].name}) to steer A/B/C/D/E spatial voltages</title>
      <circle class="wd-knob-hit" cx="${cx}" cy="${cy}" r="${r + 4}"/>
      <path class="wd-compass-quad" d="M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx - r} ${cy} Z" fill="${chs[ch].color}" data-wd-cquad="${ch}:0"/>
      <path class="wd-compass-quad" d="M ${cx} ${cy} L ${cx + r} ${cy} A ${r} ${r} 0 0 0 ${cx} ${cy - r} Z" fill="${chs[ch].color}" data-wd-cquad="${ch}:1"/>
      <path class="wd-compass-quad" d="M ${cx} ${cy} L ${cx} ${cy + r} A ${r} ${r} 0 0 0 ${cx + r} ${cy} Z" fill="${chs[ch].color}" data-wd-cquad="${ch}:2"/>
      <path class="wd-compass-quad" d="M ${cx} ${cy} L ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${cx} ${cy + r} Z" fill="${chs[ch].color}" data-wd-cquad="${ch}:3"/>
      <path class="wd-compass-ring" d="${sketchCircleD(cx, cy, r, 800 + ch * 17, 0.13, 0.92)}" filter="url(#wd-pencil)"/>
      <path class="wd-compass-ghost" d="${sketchCircleD(cx + 2.2, cy - 1.8, r * 0.94, 850 + ch * 19, 0.16, 0.72)}"/>
      <path class="wd-thin" d="${sketchCircleD(cx, cy, r * 0.42, 880 + ch * 13, 0.16, 0.72)}"/>
      <path class="wd-thin" d="${freehandLineD(cx - r - 3, cy + sk, cx + r + 2, cy - sk, 3.0, 900 + ch, 1)}"/>
      <path class="wd-thin" d="${freehandLineD(cx - sk, cy - r - 2, cx + sk, cy + r + 3, 3.0, 910 + ch, 1)}"/>
      <polyline class="wd-compass-trail" points="" stroke="${chs[ch].color}" data-wd-ctrail="${ch}"/>
      <circle class="wd-compass-puck" cx="${cx + state.compass[ch].x * (r * 0.78)}" cy="${cy + state.compass[ch].y * (r * 0.78)}" r="6" data-wd-cpuck="${ch}"/>
    </g>`);
    vsEls.push(handWrite(chs[ch].name, cx, cy + r + 13, { size: 9.0, align: 'middle', stroke: chs[ch].color, strokeWidth: 1.05, opacity: 0.85, seed: 920 + ch }));
  }

  // 4 Rate knobs with dotted left arcs
  const rateEls = [];
  for (let ch = 0; ch < 4; ch++) {
    rateEls.push(renderKnobSvg(
      `rate:${ch}`, RATE_X[ch], RATE_Y[ch], 12.5, state.rates[ch],
      `Orbit Rate ${ch + 1} (${chs[ch].name}) — 0 = manual XY`, `data-wd-rate="${ch}"`, true
    ));
  }

  // 4x5 Voltage Source control-lead output matrix
  const vsMatEls = [];
  for (let o = 0; o < 5; o++) {
    vsMatEls.push(handWrite(outs[o].code, VS_MAT_X[o], 514, { size: 10.5, align: 'middle', strokeWidth: 1.35, seed: 950 + o }));
  }
  for (let ch = 0; ch < 4; ch++) {
    vsMatEls.push(handWrite(String(ch + 1), 676, VS_MAT_Y[ch] + 5, { size: 13.5, align: 'end', strokeWidth: 1.4, seed: 960 + ch }));
    for (let o = 0; o < 5; o++) {
      const mx = VS_MAT_X[o];
      const my = VS_MAT_Y[ch];
      vsMatEls.push(`<g class="wd-jack" data-wd-src="${ch}:${o}">
        <title>Voltage Source ${ch + 1}·${outs[o].code} — click then click any top Distributor or Mixer jack to repatch</title>
        <circle class="wd-knob-hit" cx="${mx}" cy="${my}" r="8"/>
        <path class="wd-jack-ring" d="${sketchCircleD(mx, my, 4.6, 980 + ch * 7 + o, 0.17, 0.65)}"/>
        <circle class="wd-jack-dot" cx="${mx}" cy="${my}" r="2.7" fill="${chs[ch].color}" data-wd-vsdot="${ch}:${o}"/>
      </g>`);
    }
  }

  // 5. Sweeping curved control leads (bottom VS -> top Distributor/Mixer)
  const leadsHtml = state.leads.map((ld, i) => {
    const d = controlLeadPath(ld, i);
    const col = chs[ld.fromCh].color;
    return `<g>
      <path class="wd-lead-base" d="${d}" data-wd-lbase="${i}"/>
      <path class="wd-lead-glow" d="${d}" stroke="${col}" data-wd-lglow="${i}"/>
      <path class="wd-lead-flow" d="${d}" stroke="${col}" data-wd-lflow="${i}"/>
    </g>`;
  }).join('');

  // 6. Power leads (Red & Black) sweeping from Power Supply unit to Distributor & Voltage Source
  const pwrLeads = `
    <path class="wd-power-lead is-red" d="M ${PWR_RED_X} ${PWR_TERM_Y + 6} C 950 380, 880 280, 825 182 C 805 148, 795 148, 782 155"/>
    <path class="wd-power-lead is-black" d="M ${PWR_BLK_X} ${PWR_TERM_Y + 6} C 986 420, 898 310, 825 190 C 808 160, 794 156, 774 162"/>
    <path class="wd-power-lead is-red" d="M ${PWR_RED_X} ${PWR_TERM_Y + 6} C 995 450, 912 465, 766 492"/>
    <path class="wd-power-lead is-black" d="M ${PWR_BLK_X} ${PWR_TERM_Y + 6} C 1020 480, 932 490, 750 492"/>
  `;

  return `<svg class="wd-svg" viewBox="0 -30 1160 772" width="1160" height="772" role="img" aria-label="West Distributor quadraphonic modular synthesizer schematic">
    <defs>
      <filter id="wd-paper-grain" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.032" numOctaves="5" seed="17" result="noise"/>
        <feDiffuseLighting in="noise" lighting-color="#f5eedb" surfaceScale="1.9">
          <feDistantLight azimuth="46" elevation="54"/>
        </feDiffuseLighting>
      </filter>
      <filter id="wd-pencil" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="3" seed="9" result="turb"/>
        <feDisplacementMap in="SourceGraphic" in2="turb" scale="2.1" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="wd-smudge" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="8.5"/>
      </filter>
    </defs>

    <!-- Aged stains, blotches, coffee ring & crease grime -->
    ${renderStainsSvg()}

    <!-- Top-left handwritten annotations (genuine vector pen strokes) -->
    ${handWrite('inputs (12 total;', 42, 138, { size: 12.5, italic: true, rotate: -3.2, seed: 11 })}
    ${handWrite('3 per channel)', 64, 158, { size: 12.5, italic: true, rotate: -2.0, seed: 12 })}
    <path class="wd-ink-arrow" d="M 88 164 Q 88 199, 138 202" filter="url(#wd-pencil)"/>
    <polyline class="wd-ink-arrow" points="131,197 139,202 132,207" filter="url(#wd-pencil)"/>

    ${handWrite('to power amplifiers', 332, 84, { size: 12.2, italic: true, rotate: -2.0, seed: 15 })}
    ${handWrite('(microphone or other', 322, 102, { size: 11.4, italic: true, rotate: -1.4, seed: 16 })}
    ${handWrite('low level inputs)', 330, 120, { size: 11.4, italic: true, rotate: -1.8, seed: 17 })}
    <path class="wd-ink-arrow" d="M 526 98 Q 570 94, 610 112" filter="url(#wd-pencil)"/>
    <polyline class="wd-ink-arrow" points="601,114 611,112 604,104" filter="url(#wd-pencil)"/>

    <!-- Top-left Chassis: MIXER | MIXER | DISTRIBUTOR (visibly crooked freehand non-90° box) -->
    <g filter="url(#wd-pencil)">
      ${crookedBoxPaths([[116, 158], [798, 150], [791, 406], [122, 401]], 100, 'wd-chassis', 'wd-chassis-ghost')}
      <path class="wd-divider" d="${freehandLineD(310, 153, 315, 406, 4.4, 121, 2)}"/>
      <path class="wd-divider" d="${freehandLineD(486, 151, 481, 406, 4.6, 122, 2)}"/>
    </g>
    ${handWrite('MIXER', 214, 178, { size: 12.5, align: 'middle', wide: true, strokeWidth: 1.45, rotate: -2.4, seed: 131 })}
    ${handWrite('MIXER', 398, 177, { size: 12.5, align: 'middle', wide: true, strokeWidth: 1.45, rotate: 1.8, seed: 132 })}
    ${handWrite('DISTRIBUTOR', 638, 177, { size: 12.5, align: 'middle', wide: true, strokeWidth: 1.45, rotate: -1.6, seed: 133 })}

    <!-- Bottom Chassis: VOLTAGE SOURCE (bowed & crooked freehand box) -->
    <g filter="url(#wd-pencil)">
      ${crookedBoxPaths([[121, 495], [792, 488], [797, 712], [116, 717]], 200, 'wd-chassis', 'wd-chassis-ghost')}
      <path class="wd-divider" d="${freehandLineD(615, 488, 620, 716, 4.6, 221, 2)}"/>
      <path class="wd-divider" d="${freehandLineD(670, 489, 665, 715, 4.2, 222, 2)}"/>
    </g>
    ${handWrite('VOLTAGE SOURCE', 366, 517, { size: 12.5, align: 'middle', wide: true, strokeWidth: 1.45, rotate: -1.5, seed: 231 })}

    <!-- Top-right Power Supply / Monitor unit (tilted slightly left like the photo!) -->
    <g filter="url(#wd-pencil)">
      ${crookedBoxPaths([[939, 34], [1106, 42], [1114, 278], [932, 282]], 300, 'wd-chassis', 'wd-chassis-ghost')}
      <polygon class="wd-meter-win" points="956,54 1088,59 1091,141 954,138"/>
      ${crookedBoxPaths([[956, 54], [1088, 59], [1091, 141], [954, 138]], 310, 'wd-chassis', 'wd-chassis-ghost')}
      <path class="wd-divider" d="${freehandLineD(933, 213, 1112, 216, 3.8, 321, 2)}"/>
      <path class="wd-divider" d="${freehandLineD(932, 249, 1113, 246, 3.6, 322, 2)}"/>
    </g>
    <!-- VU scale arc & ticks -->
    <path class="wd-thin" d="M 974 126 A 64 64 0 0 1 1072 126" filter="url(#wd-pencil)"/>
    ${handWrite('VU', 1023, 114, { size: 9.8, align: 'middle', strokeWidth: 1.05, opacity: 0.65, rotate: 2.0, seed: 330 })}
    <line class="wd-meter-needle" x1="1023" y1="136" x2="982" y2="78" data-wd-needle="1"/>
    <circle cx="1023" cy="136" r="4" fill="#201b14"/>

    ${renderKnobSvg('master', 1023, 178, 22, state.master, 'Master Output Level', 'data-wd-master="1"', false)}
    ${handWrite('MASTER', 1023, 210, { size: 8.8, align: 'middle', strokeWidth: 1.0, opacity: 0.72, rotate: -1.8, seed: 331 })}
    ${renderKnobSvg('spring', 1023, 232, 12.5, state.spring, 'Spring Reverb Send', 'data-wd-spring="1"', false)}
    ${handWrite('SPR', 1064, 236, { size: 9.0, align: 'middle', strokeWidth: 1.0, opacity: 0.70, rotate: 2.4, seed: 332 })}

    <!-- Twin power banana terminals -->
    <circle cx="${PWR_RED_X}" cy="${PWR_TERM_Y}" r="5.5" fill="#c82e18" stroke="#1e1912" stroke-width="1.5"/>
    <circle cx="${PWR_BLK_X}" cy="${PWR_TERM_Y}" r="5.5" fill="#201b14" stroke="#1e1912" stroke-width="1.5"/>

    <!-- 3 pilot switches on bottom right of Power Supply unit -->
    <g class="wd-switch" data-wd-btn="power" role="button" aria-label="Power on or off">
      <title>POWER — energize West Distributor & audio engine</title>
      <circle class="wd-switch-body" cx="1040" cy="264" r="6.5"/>
      <circle class="wd-switch-led" cx="1040" cy="264" r="3" data-wd-led="power"/>
    </g>
    <g class="wd-switch" data-wd-btn="orbit" role="button" aria-label="Pause or run orbits">
      <title>ORBIT — run or freeze quadrature voltage orbits</title>
      <circle class="wd-switch-body" cx="1064" cy="264" r="6.5"/>
      <circle class="wd-switch-led" cx="1064" cy="264" r="3" data-wd-led="orbit"/>
    </g>
    <g class="wd-switch" data-wd-btn="strike" role="button" aria-label="Strike all low pass gates">
      <title>STRIKE — ping all 4 vactrol low-pass gates</title>
      <circle class="wd-switch-body" cx="1088" cy="264" r="6.5"/>
      <circle class="wd-switch-led" cx="1088" cy="264" r="3" data-wd-led="strike"/>
    </g>

    <!-- Power leads & Control leads callouts -->
    <g filter="url(#wd-pencil)">${pwrLeads}</g>
    ${handWrite('POWER LEADS', 984, 424, { size: 12.2, italic: true, strokeWidth: 1.35, rotate: -2.2, seed: 340 })}
    ${handWrite('(RED, BLACK)', 984, 444, { size: 11.4, italic: true, strokeWidth: 1.25, rotate: -1.6, seed: 341 })}
    <path class="wd-ink-arrow" d="M 976 420 Q 946 410, 922 390" filter="url(#wd-pencil)"/>
    <polyline class="wd-ink-arrow" points="925,399 921,389 931,391" filter="url(#wd-pencil)"/>

    ${handWrite('control leads', 964, 558, { size: 12.6, italic: true, strokeWidth: 1.35, rotate: 2.2, seed: 342 })}
    <path class="wd-ink-arrow" d="M 956 550 Q 890 546, 858 552" filter="url(#wd-pencil)"/>
    <polyline class="wd-ink-arrow" points="866,547 857,552 866,557" filter="url(#wd-pencil)"/>

    <!-- Signal cable layers -->
    <g data-wd-leads="1" filter="url(#wd-pencil)">${leadsHtml}</g>
    <g>${jumpers}</g>

    <!-- Interactive hardware overlays -->
    <g>${mixJacks.join('')}</g>
    <g>${mixKnobs.join('')}</g>
    <g>${distEls.join('')}</g>
    <g>${vsEls.join('')}</g>
    <g>${rateEls.join('')}</g>
    <g>${vsMatEls.join('')}</g>
  </svg>`;
}

function renderMarginHtml(state) {
  const D = DSP();
  const presetBtns = Object.values(D.PRESETS).map(p =>
    `<button type="button" class="wd-mbtn${state.preset === p.id ? ' is-active' : ''}" data-wd-preset="${p.id}">${esc(p.name)}</button>`
  ).join('');
  const scaleOpts = Object.keys(D.SCALES).map(sc =>
    `<option value="${sc}"${state.scale === sc ? ' selected' : ''}>${sc}</option>`
  ).join('');
  const plates = [0, 2, 4, 5, 7].map((semi, i) =>
    `<button type="button" class="wd-mbtn" data-wd-plate="${state.rootMidi + semi}">T${i + 1}</button>`
  ).join('');
  const legend = D.CHANNELS.map(ch =>
    `<span><i class="wd-leg-dot" style="background:${ch.color}"></i>${ch.short}</span>`
  ).join('');
  return `
    <div class="wd-margin">
      <div class="wd-mgroup">
        <button type="button" class="wd-mbtn is-pwr${state.power ? ' is-active' : ''}" data-wd-btn="power">${state.power ? '● POWER ON' : '○ POWER'}</button>
        <button type="button" class="wd-mbtn${state.running ? ' is-active' : ''}" data-wd-btn="orbit">${state.running ? 'ORBIT ON' : 'PAUSED'}</button>
        <button type="button" class="wd-mbtn" data-wd-btn="strike">STRIKE</button>
        <button type="button" class="wd-mbtn" data-wd-btn="reset">RESET LEADS</button>
      </div>
      <div class="wd-mgroup">
        <span class="wd-mlbl">PATCH</span>${presetBtns}
      </div>
      <div class="wd-mgroup">
        <span class="wd-mlbl">KEYS</span>${plates}
        <select class="wd-mbtn" data-wd-scale="1" aria-label="Quantizer scale">${scaleOpts}</select>
        <button type="button" class="wd-mbtn" data-wd-btn="export">→ WEST 200 RACK</button>
      </div>
      <div class="wd-mgroup">
        <div class="wd-legend">${legend}</div>
        <span class="wd-status" data-wd-status="1">${esc(runtime.statusMsg)}</span>
      </div>
    </div>`;
}

function setStatus(msg) {
  runtime.statusMsg = msg;
  if (runtime.box) {
    const el = runtime.box.querySelector('[data-wd-status]');
    if (el) el.textContent = msg;
  }
}

function cacheDom() {
  if (!runtime.box) { runtime.dom = null; return; }
  const b = runtime.box;
  runtime.dom = {
    sheet: b.querySelector('.wd-sheet'),
    needle: b.querySelector('[data-wd-needle]'),
    pwrBtn: b.querySelector('.wd-mbtn.is-pwr'),
    orbitBtn: b.querySelector('.wd-mbtn[data-wd-btn="orbit"]'),
    ledPower: b.querySelector('[data-wd-led="power"]'),
    ledOrbit: b.querySelector('[data-wd-led="orbit"]'),
    ledStrike: b.querySelector('[data-wd-led="strike"]'),
    leadsWrap: b.querySelector('[data-wd-leads]'),
    kptrs: {},
    kglows: {},
    jumpers: [0,1,2,3].map(i => b.querySelector(`[data-wd-jumper="${i}"]`)),
    jflows: [0,1,2,3].map(i => b.querySelector(`[data-wd-jflow="${i}"]`)),
    outShafts: [0,1,2,3,4].map(o => b.querySelector(`[data-wd-outshaft="${o}"]`)),
    outHeads: [0,1,2,3,4].map(o => b.querySelector(`[data-wd-outhead="${o}"]`)),
    cpucks: [0,1,2,3].map(ch => b.querySelector(`[data-wd-cpuck="${ch}"]`)),
    ctrails: [0,1,2,3].map(ch => b.querySelector(`[data-wd-ctrail="${ch}"]`)),
    cquads: [0,1,2,3].map(ch => [0,1,2,3].map(q => b.querySelector(`[data-wd-cquad="${ch}:${q}"]`))),
    djdots: [0,1,2,3].map(ch => [0,1,2,3,4].map(o => b.querySelector(`[data-wd-djdot="${ch}:${o}"]`))),
    vsdots: [0,1,2,3].map(ch => [0,1,2,3,4].map(o => b.querySelector(`[data-wd-vsdot="${ch}:${o}"]`))),
    mjdots: [0,1,2,3].map(ch => [0,1,2].map(k => b.querySelector(`[data-wd-mjdot="${ch}:${k}"]`))),
    lbases: [],
    lglows: [],
    lflows: [],
  };
  b.querySelectorAll('[data-wd-kptr]').forEach(el => { runtime.dom.kptrs[el.getAttribute('data-wd-kptr')] = el; });
  b.querySelectorAll('[data-wd-kglow]').forEach(el => { runtime.dom.kglows[el.getAttribute('data-wd-kglow')] = el; });
  cacheLeadDom();
}

function cacheLeadDom() {
  if (!runtime.dom || !runtime.box) return;
  runtime.dom.lbases = [...runtime.box.querySelectorAll('[data-wd-lbase]')];
  runtime.dom.lglows = [...runtime.box.querySelectorAll('[data-wd-lglow]')];
  runtime.dom.lflows = [...runtime.box.querySelectorAll('[data-wd-lflow]')];
}

function updateKnobVisual(id, cx, cy, r, val, glowColor, glowOpacity) {
  const d = runtime.dom;
  if (!d) return;
  const ptr = d.kptrs[id];
  if (ptr) {
    const p = knobPtrCoords(cx, cy, r, val);
    ptr.setAttribute('x1', f1(p.x1));
    ptr.setAttribute('y1', f1(p.y1));
    ptr.setAttribute('x2', f1(p.x2));
    ptr.setAttribute('y2', f1(p.y2));
  }
  const gl = d.kglows[id];
  if (gl) {
    if (glowOpacity > 0.02 && glowColor) {
      gl.setAttribute('stroke', glowColor);
      gl.style.opacity = f1(Math.min(1, glowOpacity));
    } else {
      gl.style.opacity = '0';
    }
  }
}

function paintFrame() {
  const d = runtime.dom;
  const st = runtime.state;
  const rt = runtime.rt;
  const D = DSP();
  if (!d || !st || !rt) return;

  d.sheet.classList.toggle('is-powered', !!st.power);
  if (d.pwrBtn) {
    d.pwrBtn.classList.toggle('is-active', !!st.power);
    d.pwrBtn.textContent = st.power ? '● POWER ON' : '○ POWER';
  }
  if (d.orbitBtn) {
    d.orbitBtn.classList.toggle('is-active', !!st.running);
    d.orbitBtn.textContent = st.running ? 'ORBIT ON' : 'PAUSED';
  }
  if (d.ledPower) d.ledPower.style.fill = st.power ? '#d9381e' : '#5a544a';
  if (d.ledOrbit) d.ledOrbit.style.fill = (st.power && st.running) ? '#0b9e68' : '#5a544a';
  if (d.ledStrike) d.ledStrike.style.fill = Math.max(...rt.pulseFlash) > 0.25 ? '#e07a00' : '#5a544a';

  // Mixer knobs & input dots
  for (let ch = 0; ch < 4; ch++) {
    const col = D.CHANNELS[ch].color;
    const lv = rt.chLevel[ch];
    for (let k = 0; k < 3; k++) {
      updateKnobVisual(`mix:${ch}:${k}`, MIX_COLS_X[ch], MIX_ROWS_Y[k], 17, st.mixer[ch][k], col, st.power ? lv * st.mixer[ch][k] : 0);
      const md = d.mjdots[ch][k];
      if (md) md.style.opacity = st.power ? f1(0.15 + st.mixer[ch][k] * 0.85) : '0';
    }
    // Distributor channel knob + jumper cable glow
    updateKnobVisual(`dist:${ch}`, DIST_KNOB_X, DIST_ROWS_Y[ch], 13.5, st.distLevel[ch], col, st.power ? lv * 0.95 : 0);
    const jg = d.jumpers[ch];
    const jf = d.jflows[ch];
    if (jg) {
      jg.style.strokeOpacity = st.power ? f1(0.16 + lv * 0.82) : '0';
      jg.style.strokeWidth = f1(1.8 + lv * 3.8);
    }
    if (jf) {
      jf.style.opacity = st.power && lv > 0.04 ? f1(0.35 + lv * 0.65) : '0';
    }
    // Compass puck, trail & glowing active quadrants
    const cx = VS_BAY_CX[ch];
    const cy = VS_COMPASS_Y;
    const puck = d.cpucks[ch];
    if (puck) {
      puck.setAttribute('cx', f1(cx + st.compass[ch].x * (VS_COMPASS_R * 0.78)));
      puck.setAttribute('cy', f1(cy + st.compass[ch].y * (VS_COMPASS_R * 0.78)));
      puck.setAttribute('fill', st.power ? col : '#e7e1d1');
    }
    const trail = d.ctrails[ch];
    if (trail) {
      const pts = rt.trails[ch].map(pt => `${f1(cx + pt[0] * (VS_COMPASS_R * 0.78))},${f1(cy + pt[1] * (VS_COMPASS_R * 0.78))}`).join(' ');
      trail.setAttribute('points', pts);
      trail.style.opacity = st.power ? '0.68' : '0';
    }
    const qw = D.computeCompassWeights(st.compass[ch].x, st.compass[ch].y, st.vsKnobs[ch]);
    for (let q = 0; q < 4; q++) {
      const qe = d.cquads[ch][q];
      if (qe) qe.style.opacity = st.power ? f1(qw[q] * 0.34) : '0';
    }
    for (let q = 0; q < 5; q++) {
      updateKnobVisual(`vs:${ch}:${q}`, cx + VS_QUIN_OFF[q][0], VS_QUIN_Y + VS_QUIN_OFF[q][1], 10.5, st.vsKnobs[ch][q], col, st.power ? qw[q] * 0.9 : 0);
    }
    // Rate knob flashes on quadrant strike
    updateKnobVisual(`rate:${ch}`, RATE_X[ch], RATE_Y[ch], 12.5, st.rates[ch], col, st.power ? Math.max(0.15, rt.pulseFlash[ch]) : 0);

    // Bottom VS matrix dots & top Distributor matrix dots
    for (let o = 0; o < 5; o++) {
      const vd = d.vsdots[ch][o];
      if (vd) vd.style.opacity = st.power ? f1(0.1 + qw[o] * 0.9) : '0';
      const dg = rt.distGain[ch][o];
      const dd = d.djdots[ch][o];
      if (dd) {
        dd.setAttribute('fill', col);
        dd.style.opacity = st.power ? f1(0.08 + dg * 0.92) : '0';
      }
    }
  }

  // Sweeping control leads glow & flow
  for (let i = 0; i < st.leads.length; i++) {
    const v = rt.leadVolt[i] || 0;
    const lg = d.lglows[i];
    const lf = d.lflows[i];
    if (lg) {
      lg.style.strokeOpacity = st.power ? f1(0.1 + v * 0.85) : '0';
      lg.style.strokeWidth = f1(1.3 + v * 3.1);
    }
    if (lf) {
      lf.style.opacity = (st.power && v > 0.14) ? f1(Math.min(1, v * 0.95)) : '0';
    }
  }

  // 5 upward speaker arrows: blend colors & scale width by output RMS
  for (let o = 0; o < 5; o++) {
    const lv = rt.outLevel[o];
    const col = st.power && lv > 0.03 ? rt.outColor[o] : '#24211c';
    const sh = d.outShafts[o];
    const hd = d.outHeads[o];
    if (sh) {
      sh.style.stroke = col;
      sh.style.strokeWidth = f1(2.2 + lv * 3.8);
    }
    if (hd) {
      hd.style.fill = col;
    }
  }

  // Master & Spring knobs + Analog VU meter needle
  updateKnobVisual('master', 1023, 178, 22, st.master, '#d9381e', st.power ? rt.vu * 0.8 : 0);
  updateKnobVisual('spring', 1023, 232, 12.5, st.spring, '#0b9e68', st.power ? st.spring * 0.55 : 0);
  if (d.needle) {
    const rms = (runtime.audio && st.power) ? runtime.audio.readRms() : 0;
    const level = Math.max(rt.vu, rms);
    const deg = -38 + Math.min(1, level) * 76;
    const rad = (deg - 90) * Math.PI / 180;
    const nx = 1023 + Math.cos(rad) * 64;
    const ny = 136 + Math.sin(rad) * 64;
    d.needle.setAttribute('x2', f1(nx));
    d.needle.setAttribute('y2', f1(ny));
  }
}

function redrawLeads() {
  if (!runtime.dom || !runtime.dom.leadsWrap || !runtime.state) return;
  const D = DSP();
  runtime.dom.leadsWrap.innerHTML = runtime.state.leads.map((ld, i) => {
    const d = controlLeadPath(ld, i);
    const col = D.CHANNELS[ld.fromCh].color;
    return `<g>
      <path class="wd-lead-base" d="${d}" data-wd-lbase="${i}"/>
      <path class="wd-lead-glow" d="${d}" stroke="${col}" data-wd-lglow="${i}"/>
      <path class="wd-lead-flow" d="${d}" stroke="${col}" data-wd-lflow="${i}"/>
    </g>`;
  }).join('');
  cacheLeadDom();
}

function tick(ts) {
  if (!runtime.box || !runtime.box.isConnected) { stop(); return; }
  const dt = runtime.lastTs ? Math.min(0.05, (ts - runtime.lastTs) / 1000) : 0.016;
  runtime.lastTs = ts;
  DSP().stepControlTick(runtime.state, runtime.rt, dt);
  if (isNative()) {
    if (runtime.state) pushNativeState();
    nativeCall('wdTelemetry').then(raw => {
      if (!raw || !runtime.state || !runtime.state.power) return;
      try {
        const t = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (Array.isArray(t.leadVolt)) runtime.rt.leadVolt = t.leadVolt;
        if (Array.isArray(t.outLevel)) runtime.rt.outLevel = t.outLevel;
        if (Array.isArray(t.lpg)) runtime.rt.lpg = t.lpg;
        if (Array.isArray(t.pulseFlash)) runtime.rt.pulseFlash = t.pulseFlash;
        if (typeof t.vu === 'number') runtime.rt.vu = t.vu;
      } catch (_) {}
    });
  } else if (runtime.audio && runtime.state.power) {
    runtime.audio.sync(runtime.state, runtime.rt);
  }
  paintFrame();
  runtime.raf = root.requestAnimationFrame(tick);
}

function bindEvents() {
  const box = runtime.box;
  if (!box) return;
  const st = runtime.state;
  const D = DSP();

  // Button actions (Power, Orbit, Strike, Reset, Export)
  box.addEventListener('click', ev => {
    const btn = ev.target.closest('[data-wd-btn]');
    if (btn) {
      const act = btn.getAttribute('data-wd-btn');
      if (act === 'power') {
        st.power = !st.power;
        if (isNative()) {
          nativeCall('wdSetState', JSON.stringify(st));
          setStatus(st.power ? 'POWER ON (Native C++ DSP) — drag compasses, knobs, or repatch.' : 'POWER OFF — monochrome schematic standby.');
        } else if (st.power) {
          if (!runtime.audio) runtime.audio = D.createAudioEngine();
          runtime.audio.start();
          D.stepControlTick(st, runtime.rt, 0.016);
          runtime.audio.sync(st, runtime.rt);
          setStatus('POWER ON — drag compasses, knobs, or repatch control leads.');
        } else {
          if (runtime.audio) runtime.audio.stop();
          setStatus('POWER OFF — monochrome schematic standby.');
        }
        paintFrame();
      } else if (act === 'orbit') {
        st.running = !st.running;
        pushNativeState();
        setStatus(st.running ? 'Quadrature orbits running.' : 'Orbits paused — drag compass dials manually.');
        paintFrame();
      } else if (act === 'strike') {
        if (!st.power) {
          st.power = true;
          if (!isNative()) {
            if (!runtime.audio) runtime.audio = D.createAudioEngine();
            runtime.audio.start();
          }
        }
        if (isNative()) {
          nativeCall('wdSetState', JSON.stringify(st));
          for (let ch = 0; ch < 4; ch++) nativeCall('wdStrike', ch, Math.round(runtime.rt.pitch[ch]));
        } else {
          for (let ch = 0; ch < 4; ch++) runtime.audio.strikeChannel(ch, runtime.rt.pitch[ch], runtime.rt);
        }
        setStatus('Struck all 4 vactrol low-pass gates.');
        paintFrame();
      } else if (act === 'reset') {
        D.resetLeads(st);
        pushNativeState();
        runtime.selectedSrc = null;
        box.querySelectorAll('.wd-jack.is-selected').forEach(el => el.classList.remove('is-selected'));
        redrawLeads();
        setStatus('Restored 20 default 1:1 control leads.');
      } else if (act === 'export') {
        const script = D.buildWestSplScript(st);
        if (runtime.host && runtime.host.runSplCode) {
          runtime.host.runSplCode(script);
          setStatus('Sent patch to native Stellate WEST 200 rack.');
        } else if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
          root.navigator.clipboard.writeText(script).catch(() => {});
          setStatus('Copied WEST 200 SPL script to clipboard.');
        } else {
          setStatus('Generated WEST 200 SPL script.');
        }
      }
      return;
    }

    const pBtn = ev.target.closest('[data-wd-preset]');
    if (pBtn) {
      const pid = pBtn.getAttribute('data-wd-preset');
      D.applyPreset(st, pid);
      pushNativeState();
      box.querySelectorAll('[data-wd-preset]').forEach(el => el.classList.toggle('is-active', el.getAttribute('data-wd-preset') === pid));
      const scEl = box.querySelector('[data-wd-scale]');
      if (scEl) scEl.value = st.scale;
      setStatus(`Loaded ${D.PRESETS[pid].name}.`);
      paintFrame();
      return;
    }

    const plBtn = ev.target.closest('[data-wd-plate]');
    if (plBtn) {
      const midi = Number(plBtn.getAttribute('data-wd-plate'));
      if (!st.power) {
        st.power = true;
        if (!isNative()) {
          if (!runtime.audio) runtime.audio = D.createAudioEngine();
          runtime.audio.start();
        }
      }
      if (isNative()) nativeCall('wdNote', midi, 0.88);
      else runtime.audio.triggerNote(midi, runtime.rt);
      setStatus(`Touch plate MIDI ${midi}.`);
      paintFrame();
      return;
    }

    // Repatching: click bottom VS jack to pick lead source
    const srcJack = ev.target.closest('[data-wd-src]');
    if (srcJack) {
      const [ch, o] = srcJack.getAttribute('data-wd-src').split(':').map(Number);
      box.querySelectorAll('.wd-jack.is-selected').forEach(el => el.classList.remove('is-selected'));
      if (runtime.selectedSrc && runtime.selectedSrc.fromCh === ch && runtime.selectedSrc.fromOut === o) {
        runtime.selectedSrc = null;
        setStatus('Cancelled lead repatch.');
      } else {
        runtime.selectedSrc = { fromCh: ch, fromOut: o };
        srcJack.classList.add('is-selected');
        setStatus(`Lead ${ch + 1}·${D.OUTPUTS[o].code} in hand — click any top Distributor or Mixer jack.`);
      }
      return;
    }

    // Complete repatch OR toggle manual Distributor pin bias
    const tgtJack = ev.target.closest('[data-wd-target]');
    if (tgtJack) {
      const [kind, chS, idxS] = tgtJack.getAttribute('data-wd-target').split(':');
      const ch = Number(chS), idx = Number(idxS);
      if (runtime.selectedSrc) {
        D.repatchLead(st, runtime.selectedSrc.fromCh, runtime.selectedSrc.fromOut, kind, ch, idx);
        box.querySelectorAll('.wd-jack.is-selected').forEach(el => el.classList.remove('is-selected'));
        const lbl = kind === 'mix' ? `Mixer Ch ${ch + 1} ${D.CHANNELS[ch].inputs[idx]}` : `Distributor ${ch + 1}·${D.OUTPUTS[idx].code}`;
        setStatus(`Patched ${runtime.selectedSrc.fromCh + 1}·${D.OUTPUTS[runtime.selectedSrc.fromOut].code} → ${lbl}.`);
        runtime.selectedSrc = null;
        redrawLeads();
        pushNativeState();
        paintFrame();
      } else if (kind === 'dist') {
        const next = D.toggleMatrixPin(st, ch, idx);
        pushNativeState();
        setStatus(`Matrix pin ${ch + 1}·${D.OUTPUTS[idx].code} bias → ${Math.round(next * 100)}%.`);
        paintFrame();
      }
    }
  });

  const scSel = box.querySelector('[data-wd-scale]');
  if (scSel) {
    scSel.addEventListener('change', () => {
      st.scale = scSel.value;
      setStatus(`Quantizer scale set to ${st.scale}.`);
    });
  }

  // Pointer drag for all 42 knobs & 4 circular compass dials
  const svg = box.querySelector('.wd-svg');
  if (svg) {
    svg.addEventListener('pointerdown', ev => {
      const knob = ev.target.closest('[data-wd-knob]');
      if (knob) {
        ev.preventDefault();
        const id = knob.getAttribute('data-wd-knob');
        const readVal = () => {
          if (id === 'master') return st.master;
          if (id === 'spring') return st.spring;
          const [kind, a, b] = id.split(':');
          if (kind === 'mix') return st.mixer[+a][+b];
          if (kind === 'dist') return st.distLevel[+a];
          if (kind === 'vs') return st.vsKnobs[+a][+b];
          if (kind === 'rate') return st.rates[+a];
          return 0.5;
        };
        const writeVal = v => {
          const nv = Math.max(0, Math.min(1, v));
          if (id === 'master') st.master = nv;
          else if (id === 'spring') st.spring = nv;
          else {
            const [kind, a, b] = id.split(':');
            if (kind === 'mix') st.mixer[+a][+b] = nv;
            else if (kind === 'dist') st.distLevel[+a] = nv;
            else if (kind === 'vs') st.vsKnobs[+a][+b] = nv;
            else if (kind === 'rate') st.rates[+a] = nv;
          }
          knob.setAttribute('aria-valuenow', f1(nv));
        };
        const startY = ev.clientY;
        const startV = readVal();
        const onMove = mv => {
          const sens = mv.shiftKey ? 340 : 130;
          writeVal(startV + (startY - mv.clientY) / sens);
          pushNativeState();
          paintFrame();
        };
        const onUp = () => {
          root.removeEventListener('pointermove', onMove);
          root.removeEventListener('pointerup', onUp);
        };
        root.addEventListener('pointermove', onMove);
        root.addEventListener('pointerup', onUp);
        return;
      }

      const comp = ev.target.closest('[data-wd-compass]');
      if (comp) {
        ev.preventDefault();
        const ch = Number(comp.getAttribute('data-wd-compass'));
        const cx = VS_BAY_CX[ch];
        const cy = VS_COMPASS_Y;
        const updateFromEvent = e => {
          const pt = svg.createSVGPoint();
          pt.x = e.clientX;
          pt.y = e.clientY;
          const loc = pt.matrixTransform(svg.getScreenCTM().inverse());
          let dx = (loc.x - cx) / (VS_COMPASS_R * 0.85);
          let dy = (loc.y - cy) / (VS_COMPASS_R * 0.85);
          const mag = Math.hypot(dx, dy);
          if (mag > 1) { dx /= mag; dy /= mag; }
          st.compass[ch].x = dx;
          st.compass[ch].y = dy;
          runtime.rt.angle[ch] = Math.atan2(dy, dx);
          runtime.rt.trails[ch].push([dx, dy]);
          if (runtime.rt.trails[ch].length > 18) runtime.rt.trails[ch].shift();
          pushNativeState();
          paintFrame();
        };
        updateFromEvent(ev);
        const onUp = () => {
          root.removeEventListener('pointermove', updateFromEvent);
          root.removeEventListener('pointerup', onUp);
        };
        root.addEventListener('pointermove', updateFromEvent);
        root.addEventListener('pointerup', onUp);
      }
    });
  }

  // Typing keyboard plays touch plates (A S D F G H J K)
  const KEYS = { a: 0, s: 2, d: 4, f: 5, g: 7, h: 9, j: 11, k: 12 };
  if (runtime.keyHandler) root.removeEventListener('keydown', runtime.keyHandler);
  runtime.keyHandler = ev => {
    if (!runtime.box || !runtime.box.isConnected) return;
    const tag = (ev.target && ev.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const semi = KEYS[String(ev.key || '').toLowerCase()];
    if (semi == null || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (!st.power) {
      st.power = true;
      if (!isNative()) {
        if (!runtime.audio) runtime.audio = D.createAudioEngine();
        runtime.audio.start();
      }
    }
    if (isNative()) nativeCall('wdNote', st.rootMidi + semi, 0.88);
    else runtime.audio.triggerNote(st.rootMidi + semi, runtime.rt);
    paintFrame();
  };
  root.addEventListener('keydown', runtime.keyHandler);
}

function mount(container, host) {
  if (!container || !DSP()) return;
  stop();
  runtime.box = container;
  runtime.host = host || null;
  if (!runtime.state) runtime.state = DSP().createState('sf1966');
  if (!runtime.rt) runtime.rt = DSP().createRuntime();
  runtime.selectedSrc = null;

  container.innerHTML = `<div class="wd-root">
    <div class="wd-sheet${runtime.state.power ? ' is-powered' : ''}">
      ${renderSvgMarkup(runtime.state)}
      ${renderMarginHtml(runtime.state)}
    </div>
  </div>`;
  if (isNative()) {
    nativeCall('wdGetState').then(raw => {
      if (!raw) return;
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        Object.assign(runtime.state, parsed);
        redrawLeads();
        paintFrame();
      } catch (_) {}
    });
  }
  cacheDom();
  bindEvents();
  paintFrame();
  runtime.lastTs = 0;
  runtime.raf = root.requestAnimationFrame(tick);
}

function stop() {
  if (runtime.raf) { root.cancelAnimationFrame(runtime.raf); runtime.raf = 0; }
  if (runtime.keyHandler) { root.removeEventListener('keydown', runtime.keyHandler); runtime.keyHandler = null; }
  if (runtime.audio) runtime.audio.stop();
  if (runtime.state) runtime.state.power = false;
  runtime.dom = null;
}

root.S88WestDistributor = { mount, stop, runtime };
})(typeof window !== 'undefined' ? window : globalThis);
