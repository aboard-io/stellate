// S88 SKETCH PAPER & SPL BRIDGE — Shared reusable hand-drawn schematic kit
// (thick scribbly felt-tip vector handwriting with zero SVG <text> tags, crooked
// boxes, wood cheeks) plus a clean live bridge mounting real .spl racks onto
// s88_engine (song.micro). Exports window.S88Sketch.
(function (root) {
'use strict';

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function f1(n) {
  return (Math.round(n * 10) / 10).toString();
}

function seededRng(seed) {
  let s = (Math.floor(seed * 9301 + 49297) % 233280 + 233280) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return (s / 233280) * 2 - 1;
  };
}

function freehandLineD(x1, y1, x2, y2, amp, seed, overshoot) {
  if (S88Sketch.plain) return `M ${f1(x1)} ${f1(y1)} L ${f1(x2)} ${f1(y2)}`;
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

function crookedBoxPaths(corners, seed, cls, ghostCls, fillCls) {
  if (S88Sketch.plain) { // (the corners are crooked already: a box again)
    const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y, at = `x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="6"`;
    return `<rect class="${fillCls || 'md-chassis-fill'}" ${at}/><rect class="${cls}" ${at}/>`;
  }
  const [c0, c1, c2, c3] = corners;
  const s1 = freehandLineD(c0[0], c0[1], c1[0], c1[1], 4.4, seed + 1, 5);
  const s2 = freehandLineD(c1[0], c1[1], c2[0], c2[1], 4.0, seed + 2, 4.5);
  const s3 = freehandLineD(c2[0], c2[1], c3[0], c3[1], 4.6, seed + 3, 5);
  const s4 = freehandLineD(c3[0], c3[1], c0[0], c0[1], 4.0, seed + 4, 4.5);
  const g1 = freehandLineD(c0[0] + 1.5, c0[1] - 2.0, c1[0] - 2.0, c1[1] + 2.2, 5.0, seed + 11, 2);
  const g2 = freehandLineD(c1[0] - 1.8, c1[1] + 1.6, c2[0] + 2.1, c2[1] - 1.8, 4.6, seed + 12, 2);
  const g3 = freehandLineD(c2[0] + 2.0, c2[1] - 1.5, c3[0] - 1.5, c3[1] + 2.4, 4.8, seed + 13, 2);
  const g4 = freehandLineD(c3[0] - 1.6, c3[1] + 1.5, c0[0] + 2.0, c0[1] - 1.8, 4.4, seed + 14, 2);
  const fCls = fillCls || (cls && cls.startsWith('wd-') ? 'wd-chassis-fill' : 'md-chassis-fill');
  const fillPoly = `<polygon class="${fCls}" points="${corners.map(c => f1(c[0]) + ',' + f1(c[1])).join(' ')}"/>`;
  return fillPoly
    + `<path class="${cls}" d="${s1} ${s2} ${s3} ${s4}"/>`
    + (ghostCls ? `<path class="${ghostCls}" d="${g1} ${g2} ${g3} ${g4}"/>` : '');
}

function sketchCircleD(cx, cy, r, seed, wobble, overlap) {
  if (S88Sketch.plain) return `M ${f1(cx - r)} ${f1(cy)} a ${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0 a ${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0`;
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
  "'": [[[0.48,0.06],[0.40,0.36]]],
  '>': [[[0.18,0.22],[0.78,0.52],[0.18,0.84]]],
  '+': [[[0.50,0.22],[0.48,0.82]], [[0.18,0.52],[0.80,0.50]]],
  '=': [[[0.18,0.40],[0.80,0.38]], [[0.18,0.66],[0.80,0.64]]],
  '&': [[[0.74,0.88],[0.24,0.34],[0.38,0.08],[0.64,0.18],[0.22,0.68],[0.42,0.94],[0.82,0.56]]],
  '–': [[[0.16,0.54],[0.84,0.50]]],
  '—': [[[0.04,0.54],[0.96,0.50]]],
  '!': [[[0.50,0.04],[0.46,0.70]], [[0.45,0.92],[0.48,0.97]]],
  '?': [[[0.18,0.24],[0.44,0.04],[0.76,0.18],[0.72,0.40],[0.46,0.56],[0.46,0.72]], [[0.45,0.92],[0.48,0.97]]],
  '%': [[[0.80,0.06],[0.16,0.96]], [[0.28,0.08],[0.12,0.20],[0.24,0.36],[0.40,0.22],[0.28,0.08]], [[0.72,0.64],[0.56,0.78],[0.70,0.96],[0.86,0.80],[0.72,0.64]]],
  '#': [[[0.40,0.10],[0.28,0.92]], [[0.72,0.10],[0.60,0.92]], [[0.14,0.38],[0.88,0.34]], [[0.10,0.68],[0.84,0.64]]],
  '×': [[[0.22,0.34],[0.72,0.82]], [[0.70,0.32],[0.24,0.84]]],
  '°': [[[0.46,0.06],[0.30,0.18],[0.44,0.32],[0.60,0.18],[0.46,0.06]]],
  '"': [[[0.36,0.06],[0.32,0.30]], [[0.62,0.06],[0.58,0.30]]],
  '·': [[[0.46,0.56],[0.50,0.58]]],
  '→': [[[0.06,0.54],[0.90,0.52]], [[0.62,0.30],[0.92,0.52],[0.62,0.78]]],
  '’': [[[0.48,0.06],[0.40,0.30]]],
};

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
  // (a pen as thick as a tenth of a letter, whatever its size: strokeWidth only leans on it a little. The rooms inside an e or an 8 are a
  // third of a letter wide, and stay open)
  const sw = size * 0.098 * Math.max(0.85, Math.min(1.2, o.strokeWidth != null ? o.strokeWidth / (size * 0.11) : 1));
  const opacity = o.opacity != null ? o.opacity : 0.95;
  const align = o.align || 'start';
  const pfx = o.classPrefix || 'md';
  if (S88Sketch.plain && !o.hand) {
    const turn = o.rotate && Math.abs(o.rotate) > 10 ? ` rotate(${f1(o.rotate)})` : '';
    return `<text class="${pfx}-plain-writing" transform="translate(${f1(x)},${f1(y)})${turn}" font-size="${f1(size * (isSmall ? 1.12 : 1.04))}" fill="${esc(stroke)}" opacity="${opacity.toFixed(2)}" text-anchor="${align}">${esc(text)}</text>`;
  }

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
      const bow = rng() * Math.max(jitterAmp, len * 0.05);
      pList.splice(1, 0, [(x0 + x1) * 0.5 + nx * bow, (y0 + y1) * 0.5 + ny * bow]);
    }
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

  const advs = [];
  let totalW = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    let a;
    if (ch === ' ') a = 0.48;
    else if (/[ilI.,:;()\/']/.test(ch)) a = 0.46;
    else if (/[mwMW]/.test(ch)) a = 0.92;
    else a = 0.74;
    const jit = 0.88 + (rng() * 0.5 + 0.5) * 0.26;
    const w = size * a * (tracking / 0.72) * jit;
    advs.push(w);
    totalW += w;
  }

  let curX = align === 'middle' ? -totalW * 0.5 : (align === 'end' ? -totalW : 0);
  let walkY = 0;
  const dParts = [];
  const ptJit = size * (isSmall ? 0.018 : 0.028);
  const flickAmp = size * 0.03;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const glyph = HAND_GLYPHS[ch] || HAND_GLYPHS[bare(ch)] || HAND_GLYPHS[bare(ch).toUpperCase()] || null;
    walkY = Math.max(-size * 0.07, Math.min(size * 0.07, walkY + rng() * (size * 0.04)));
    if (glyph) {
      const chH = size * (0.93 + (rng() * 0.5 + 0.5) * 0.14);
      const chW = advs[i] * (0.96 + rng() * 0.08);
      const baseOff = walkY + rng() * (size * (isSmall ? 0.03 : 0.05));
      const chRot = rng() * (isSmall ? 0.05 : 0.09);
      const cosR = Math.cos(chRot);
      const sinR = Math.sin(chRot);
      for (const strokePts of glyph) {
        dParts.push(scribblePath(strokePts.map(([gx, gy]) => {
          const lx = (gx - 0.5) * chW;
          const ly = (gy - 1.0) * chH;
          const rx = lx * cosR - ly * sinR + (1 - gy) * (-slant * chH);
          const ry = lx * sinR + ly * cosR;
          return [curX + advs[i] * 0.5 + rx + rng() * ptJit, baseOff + ry + rng() * ptJit];
        }), ptJit, flickAmp));
      }
    }
    curX += advs[i];
  }

  const rot = o.rotate != null ? o.rotate : rng() * (isSmall ? 0.8 : 1.6);
  const tf = `translate(${f1(x)},${f1(y)}) rotate(${rot.toFixed(2)})`;
  // (how it is drawn stands in the drawing itself. It used to wait for a style sheet to say fill: none, and none did: every letter was
  // filled in, as a shape is that nobody says anything of)
  return `<path class="${pfx}-hand-stroke" transform="${tf}" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round" d="${dParts.join(' ')}" stroke="${esc(stroke)}" stroke-width="${sw.toFixed(2)}" opacity="${opacity.toFixed(2)}"/>`;
}
/** a letter without its accent */
const bare = ch => ch.normalize('NFD')[0];

function woodCheek(x, y, w, h, seed) {
  const rng = seededRng(seed);
  const poly = [[x, y + rng() * 2], [x + w, y + rng() * 2], [x + w, y + h + rng() * 2], [x, y + h + rng() * 2]];
  let grains = '';
  for (let i = 0; i < 6; i++) {
    const gx = x + 4 + (i / 5.4) * (w - 8) + rng() * 2.5;
    grains += `<path class="md-wood-grain" d="${freehandLineD(gx, y + 6, gx + rng() * 3, y + h - 6, 3.0, seed + 20 + i, 0)}"/>`;
  }
  return `<polygon class="md-wood-fill" points="${poly.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}"/>`
    + grains
    + crookedBoxPaths(poly, seed, 'md-chassis', 'md-chassis-ghost', 'md-chassis-fill');
}

// ================================================================ SPL-to-s88_engine Live Bridge
function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

function resolveNode(graph, key) {
  if (!graph || !Array.isArray(graph.nodes)) return null;
  const k = String(key || '');
  let hit = graph.nodes.find((n) => n.id === k);
  if (hit) return hit;
  hit = graph.nodes.find((n) => n.id.endsWith('.' + k));
  if (hit) return hit;
  const low = k.toLowerCase();
  return graph.nodes.find((n) => n.id.toLowerCase().endsWith(low)) || null;
}

function createSplHost(opts) {
  const o = opts || {};
  const rackPath = o.rackPath || '';
  const title = o.title || 'SPL RACK';
  const host = o.host || null;
  let track = o.track != null ? o.track : 1;
  let mounted = null; // { track, design, name, nodes, cost }
  let pendingEdits = new Map();
  let flushTimer = 0;
  let press = ''; // the press of the pointer a change is made in: a turn of a knob is one step of undo
  const pressNow = () => { const g = root.S88Host && root.S88Host.gesture; return (press = String((g && g()) || '')); };

  const S88 = () => root.S88;
  const R = () => root.S88Racks;
  const Doc = () => root.S88Doc;
  const RS = () => o.rack || host?.rackSource;
  const H = () => root.S88Hosts;

  function available() {
    return !!(S88() && S88().song && Doc() && root.S88Spl && RS());
  }

  function currentAt() {
    if (!available() || !R()) return null;
    const at = R().rackAt(S88().song, track);
    if (!at) return null;
    const entry = (S88().song.micro || [])[at.design];
    return entry && entry.graph ? { at, entry } : null;
  }

  async function load() {
    if (!available() || !rackPath) return { ok: false, error: 'SPL runtime unavailable' };
    try {
      if (RS().ready) await RS().ready();
      if (!R()) return { ok: false, error: 'S88Racks unavailable after ready()' };
      const src = await RS().fetchText(rackPath);
      if (!src) return { ok: false, error: `Missing ${rackPath}` };
      const res = await R().run(src, { lib: RS().lib });
      if (!res.ok || !res.built || !res.built.length) {
        return { ok: false, error: res.error || 'SPL rack produced no voice' };
      }
      const built = res.built[0];
      const tracks = S88().song.tracks || [];
      let t = built.t != null && tracks[built.t] && tracks[built.t].mode !== 3 && tracks[built.t].mode !== 4
        ? built.t
        : track;
      if (!tracks[t] || tracks[t].mode === 3 || tracks[t].mode === 4) {
        const idx = tracks.findIndex((tr) => tr && tr.mode !== 3 && tr.mode !== 4);
        t = idx >= 0 ? idx : 0;
      }
      track = t;
      const ops = R().mountOps(S88().song, track, built, { notes: false });
      if (!ops.length) return { ok: false, error: 'Could not mount rack onto track' };
      change(ops, 'Load ' + title);
      if (S88().start) { try { await S88().start(); } catch {} }
      const info = currentAt();
      const nodes = info ? info.entry.graph.nodes.length : (built.graph ? built.graph.nodes.length : 0);
      const cost = info ? (info.entry.cost || 0) : (built.entry ? (built.entry.cost || 0) : 0);
      mounted = {
        track,
        design: info ? info.at.design : -1,
        name: info ? info.entry.name : title,
        nodes,
        cost,
      };
      return { ok: true, ...mounted };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  /** the song changed through its commands (docs/GRAPH.md) */
  const change = (ops, label, merge) => root.S88App.editBy(ops, label, merge);

  function flushEdits() {
    flushTimer = 0;
    if (!pendingEdits.size) return;
    const cur = currentAt();
    if (!cur) { pendingEdits.clear(); return; }
    const g = clone(cur.entry.graph);
    let changed = false;
    for (const { nodeKey, param, value } of pendingEdits.values()) {
      const n = resolveNode(g, nodeKey);
      if (!n) continue;
      R().param(g, root.S88Micro.NODES, { id: n.id, name: param, value });
      changed = true;
    }
    const names = [...pendingEdits.keys()].join(); // (a knob's turn is one step of undo, and the next knob's another)
    pendingEdits.clear();
    if (!changed) return;
    const res = R().editOps(S88().song, cur.at, g, { quick: true, gain: true });
    if (!res.error && res.ops && res.ops.length) {
      change(res.ops, title + ' param', 'sketch ' + track + ' ' + names + press);
    }
  }

  /** a knob on a macro set: the hosts take its value as they show it, a percentage for 0 to 1 */
  function macroOps(song, key, value) {
    const p = H().params(song, track).find((x) => x.key === key);
    return (p && H().setOps(song, track, key, value * p.scale).ops) || [];
  }

  function setParam(nodeKey, param, value) {
    const cur = currentAt();
    if (!cur) return false;
    const node = resolveNode(cur.entry.graph, nodeKey);
    if (!node) return false;
    const fullKey = node.id + '.' + param;
    const isRidden = (cur.entry.graph.moves || []).some((m) => m.node === node.id && m.param === param);
    if (isRidden && H()) {
      const ops = macroOps(S88().song, fullKey, value);
      if (ops.length) change(ops, title + ' ' + param, 'sketch-fast ' + track + ' ' + fullKey + pressNow());
      return true;
    }
    pressNow();
    pendingEdits.set(fullKey, { nodeKey: node.id, param, value });
    if (!flushTimer) flushTimer = root.setTimeout(flushEdits, 60);
    return true;
  }

  function setParamsBatch(entries) {
    const cur = currentAt();
    if (!cur || !Array.isArray(entries) || !entries.length) return false;
    if (flushTimer) { root.clearTimeout(flushTimer); flushTimer = 0; }
    pendingEdits.clear();
    const g = clone(cur.entry.graph);
    // (the macros are one list on the track: each is set over the last, or only the last of them would be)
    const fastOps = new Map(), song = { ...S88().song, tracks: S88().song.tracks.slice() };
    song.tracks[track] = clone(song.tracks[track]);
    let dirtyGraph = false;
    for (const [nodeKey, param, value] of entries) {
      const node = resolveNode(g, nodeKey);
      if (!node) continue;
      const isRidden = (cur.entry.graph.moves || []).some((m) => m.node === node.id && m.param === param);
      if (isRidden && H()) {
        for (const op of macroOps(song, node.id + '.' + param, value)) {
          fastOps.set(op.path.join('/'), op);
          op.path.slice(2, -1).reduce((x, k) => x[k], song.tracks[track])[op.path[op.path.length - 1]] = clone(op.value);
        }
      } else {
        R().param(g, root.S88Micro.NODES, { id: node.id, name: param, value });
        dirtyGraph = true;
      }
    }
    const ops = [];
    if (dirtyGraph) {
      const res = R().editOps(S88().song, cur.at, g, { quick: true, gain: true });
      if (!res.error && res.ops && res.ops.length) ops.push(...res.ops);
    }
    ops.push(...fastOps.values());
    if (ops.length) change(ops, title + ' preset');
    return ops.length > 0;
  }

  const down = new Set();
  function noteOn(midi, vel) {
    down.add(midi);
    return available() && root.S88C.exec('keys.hear', { t: track, notes: [midi], vel: vel ?? 100, on: true }) !== false;
  }

  function noteOff(midi) {
    down.delete(midi);
    return available() && root.S88C.exec('keys.hear', { t: track, notes: [midi], on: false }) !== false;
  }

  function allOff() {
    for (const n of [...down]) noteOff(n);
  }

  function openSource() {
    if (host && host.openInIde) {
      host.openInIde(rackPath, title, 'racks');
      return true;
    }
    if (root.location) {
      root.location.hash = '#/open/room/' + encodeURIComponent(rackPath.replace(/^spl\/racks\/|\.spl$/g, ''));
      return true;
    }
    return false;
  }

  function info() {
    return mounted;
  }

  function dispose() {
    if (flushTimer) { root.clearTimeout(flushTimer); flushTimer = 0; }
    pendingEdits.clear();
  }

  return { available, load, setParam, setParamsBatch, noteOn, noteOff, allOff, openSource, info, dispose, rackPath };
}

// ================================================================ Geometric-to-Distort Page Compiler
// Turns a clean declarative geometric spec into distorted hand-drawn SVG (zero <text> tags)
// with white-out smears, crossed-out mistakes, masking tape, spiral spine & interactive widgets.

function whiteoutSvg(x, y, w, h, text, opts) {
  const o = opts || {};
  const seed = o.seed || Math.round(x * 7 + y * 13);
  const rng = seededRng(seed);
  const pts = [];
  const steps = 6;
  for (let i = 0; i <= steps; i++) pts.push([x + (i / steps) * w + rng() * 3.5, y + rng() * 3.2]);
  for (let i = 0; i <= steps; i++) pts.push([x + w - (i / steps) * w + rng() * 3.5, y + h + rng() * 3.2]);
  const blobD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${f1(p[0])} ${f1(p[1])}`).join(' ') + ' Z';
  return `<g class="sb-whiteout" aria-hidden="true">
    <path d="${blobD}" fill="#f6f3ec" stroke="#d4ccbc" stroke-width="1.2" opacity="0.96"/>
    <path d="${blobD}" fill="#fbf9f4" stroke="none" transform="translate(${f1(rng() * 1.5)}, ${f1(-rng() * 1.2)}) scale(0.97, 0.88)" style="transform-origin:${f1(x + w * 0.5)}px ${f1(y + h * 0.5)}px" opacity="0.88"/>
    ${text ? handWrite(text, x + w * 0.5, y + h * 0.72, { size: o.size || 9.8, align: 'middle', italic: o.italic !== false, stroke: o.stroke || '#181410', rotate: o.rotate || -1.2, classPrefix: 'sb', seed: seed + 31 }) : ''}
  </g>`;
}

function crossoutSvg(x, y, wrongText, rightText, opts) {
  const o = opts || {};
  const seed = o.seed || Math.round(x * 11 + y * 5);
  const size = o.size || 9.6;
  const w = Math.max(24, wrongText.length * size * 0.62);
  const s1 = freehandLineD(x - 3, y - size * 0.25, x + w + 4, y - size * 0.62, 2.2, seed + 1, 2);
  const s2 = freehandLineD(x - 2, y - size * 0.68, x + w + 3, y - size * 0.14, 2.0, seed + 2, 2);
  const rx = o.rx != null ? o.rx : x + w + 10;
  const ry = o.ry != null ? o.ry : y - 2;
  return `<g class="sb-crossout" aria-hidden="true">
    ${handWrite(wrongText, x, y, { size, italic: true, opacity: 0.68, classPrefix: 'sb', seed })}
    <path d="${s1} ${s2}" fill="none" stroke="${esc(o.slashColor || '#9e2411')}" stroke-width="2.1" stroke-linecap="round" opacity="0.9"/>
    ${rightText ? handWrite(rightText, rx, ry, { size: o.rightSize || size + 0.6, italic: true, stroke: o.rightColor || '#9e2411', rotate: o.rotate || -2.2, classPrefix: 'sb', seed: seed + 19 }) : ''}
  </g>`;
}

function tapeSvg(x, y, w, h, angle, seed) {
  const rng = seededRng(seed);
  const pts = [
    [x, y + rng() * 2], [x + w, y + rng() * 2],
    [x + w + rng() * 2.5, y + h + rng() * 2], [x + rng() * 2.5, y + h + rng() * 2],
  ];
  return `<g transform="rotate(${f1(angle)} ${f1(x + w * 0.5)} ${f1(y + h * 0.5)})" aria-hidden="true">
    <polygon class="sb-tape" points="${pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}"/>
  </g>`;
}

function arrowSvg(x1, y1, cx, cy, x2, y2, color, seed) {
  const ang = Math.atan2(y2 - cy, x2 - cx);
  const ah = 7;
  const hx1 = x2 - Math.cos(ang - 0.5) * ah, hy1 = y2 - Math.sin(ang - 0.5) * ah;
  const hx2 = x2 - Math.cos(ang + 0.5) * ah, hy2 = y2 - Math.sin(ang + 0.5) * ah;
  const d = `M ${f1(x1)} ${f1(y1)} Q ${f1(cx)} ${f1(cy)}, ${f1(x2)} ${f1(y2)} M ${f1(x2)} ${f1(y2)} L ${f1(hx1)} ${f1(hy1)} M ${f1(x2)} ${f1(y2)} L ${f1(hx2)} ${f1(hy2)}`;
  return `<path d="${d}" fill="none" stroke="${esc(color || '#1b1712')}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity="0.86" data-seed="${seed || 0}"/>`;
}

function spiralSpineSvg(h) {
  const rings = [];
  for (let y = 26; y < h - 18; y += 36) {
    rings.push(`<circle cx="20" cy="${y}" r="5.2" fill="#2c251d" opacity="0.72"/>`
      + `<path d="M 4 ${y + 3} C 4 ${y - 6}, 26 ${y - 8}, 26 ${y + 2}" fill="none" stroke="#1c1813" stroke-width="2.4" stroke-linecap="round"/>`
      + `<path d="M 5 ${y + 4} C 8 ${y - 4}, 24 ${y - 5}, 25 ${y + 2}" fill="none" stroke="#78716c" stroke-width="0.9" opacity="0.7"/>`);
  }
  return `<g class="sb-spine-svg" aria-hidden="true">${rings.join('')}</g>`;
}

function knobAngle(v) {
  return -135 + Math.max(0, Math.min(1, Number(v || 0))) * 270;
}

function compilePage(spec, state) {
  const s = state || {};
  const vb = spec.viewBox || [0, -24, 1180, 770];
  const [vbX, vbY, vbW, vbH] = vb;
  const parts = [];
  const hw = (str, x, y, opts) => handWrite(str, x, y, { ...(opts || {}), classPrefix: 'sb' });

  // Spiral notebook binding. (Without sketching the sheet is a plain one: no binding, no stains, nothing crossed out)
  const paper = !S88Sketch.plain;
  if (paper) parts.push(spiralSpineSvg(vbH + vbY));

  // Background stains & masking tape
  for (let i = 0; paper && i < (spec.stains || []).length; i++) {
    const st = spec.stains[i];
    if (st.kind === 'coffee') {
      parts.push(`<circle class="sb-coffee" cx="${f1(st.x)}" cy="${f1(st.y)}" r="${f1(st.r || 48)}"/>`);
    } else if (st.kind === 'smudge') {
      parts.push(`<ellipse class="sb-smudge" cx="${f1(st.x)}" cy="${f1(st.y)}" rx="${f1(st.rx || 44)}" ry="${f1(st.ry || 20)}"/>`);
    } else if (st.kind === 'tape') {
      parts.push(tapeSvg(st.x, st.y, st.w || 58, st.h || 18, st.angle != null ? st.angle : -28, 300 + i * 17));
    }
  }

  // Page heading & year badge
  if (spec.title) {
    parts.push(hw(`${spec.chapter ? spec.chapter + '. ' : ''}${spec.title}${spec.year ? ' (' + spec.year + ')' : ''}`, 56, 14, { size: 15.2, italic: true, rotate: -1.4, seed: 11 + (spec.seed || 0) }));
  }
  if (spec.subtitle) {
    parts.push(hw(spec.subtitle, 56, 36, { size: 9.8, italic: true, stroke: '#52493d', rotate: -0.7, seed: 29 + (spec.seed || 0) }));
  }
  if (spec.badge) {
    parts.push(hw(spec.badge, vbW - 38, 16, { size: 10.6, align: 'end', stroke: spec.accent || '#9e2411', rotate: 1.5, seed: 47 + (spec.seed || 0) }));
  }

  // Walnut wood cheeks & crooked panel boxes
  (spec.woods || []).forEach((wd, i) => {
    parts.push(woodCheek(wd.x, wd.y, wd.w, wd.h, (spec.seed || 100) + 50 + i * 11));
  });
  (spec.boxes || []).forEach((b, i) => {
    const { x, y, w, h } = b;
    const rng = seededRng((spec.seed || 200) + i * 19);
    const j = b.skew || 2.5;
    const corners = [
      [x + rng() * j, y + rng() * j],
      [x + w + rng() * j, y + rng() * j],
      [x + w + rng() * j, y + h + rng() * j],
      [x + rng() * j, y + h + rng() * j],
    ];
    parts.push(crookedBoxPaths(corners, (spec.seed || 200) + i * 23, 'sb-chassis', 'sb-chassis-ghost', b.dark ? 'sb-chassis-dark' : 'sb-chassis-fill'));
    if (b.title) {
      parts.push(hw(b.title, x + w * 0.5, y + 22, { size: b.titleSize || 11.4, align: 'middle', wide: true, stroke: b.titleColor || '#16130f', rotate: rng() * 1.4, seed: 500 + i * 7 }));
    }
  });

  // Panel dividers
  (spec.dividers || []).forEach((d, i) => {
    parts.push(`<path class="sb-divider" d="${freehandLineD(d.x1, d.y1, d.x2, d.y2, 2.8, 600 + i, 2)}"/>`);
  });

  // Live colored-marker signal wires
  (spec.wires || []).forEach((w, i) => {
    const d = w.d || (w.cx != null
      ? `M ${f1(w.x1)} ${f1(w.y1)} Q ${f1(w.cx)} ${f1(w.cy)}, ${f1(w.x2)} ${f1(w.y2)}`
      : freehandLineD(w.x1, w.y1, w.x2, w.y2, 3.6, 700 + i, 0));
    parts.push(`<path class="sb-wire-base" d="${d}"${w.dashed ? ' stroke-dasharray="5 4"' : ''}/>`
      + `<path class="sb-wire-live" data-sb-bus="${esc(w.bus || 'main')}" d="${d}" stroke="${esc(w.color || spec.accent || '#1d6bff')}"/>`);
  });

  // Live plots (scope, vu, filter, wavestack, fmalgo, phasewarp, tapemeter)
  (spec.plots || []).forEach((pl, i) => {
    const { x, y, w, h, kind } = pl;
    const frame = `<polygon fill="rgba(248,244,234,0.68)" points="${x},${y} ${x + w},${y - 1} ${x + w + 1},${y + h} ${x - 1},${y + h + 1}"/>`
      + `<path class="sb-thin" d="${freehandLineD(x, y, x + w, y - 1, 2.0, 800 + i * 4, 1)} ${freehandLineD(x + w, y - 1, x + w + 1, y + h, 1.8, 801 + i * 4, 1)} ${freehandLineD(x + w + 1, y + h, x - 1, y + h + 1, 2.0, 802 + i * 4, 1)} ${freehandLineD(x - 1, y + h + 1, x, y, 1.8, 803 + i * 4, 1)}"/>`;
    if (kind === 'scope') {
      parts.push(`<g class="sb-plot">${frame}<line class="sb-thin" x1="${x + 2}" y1="${f1(y + h * 0.5)}" x2="${x + w - 2}" y2="${f1(y + h * 0.5)}" stroke-dasharray="3 3"/><path class="sb-curve" data-sb-plot="scope" data-x="${x}" data-y="${y}" data-w="${w}" data-h="${h}" d="M ${x + 4} ${f1(y + h * 0.5)} L ${x + w - 4} ${f1(y + h * 0.5)}" stroke="${esc(pl.color || '#16130f')}"/></g>`);
    } else if (kind === 'vu') {
      const cx = x + w * 0.5, by = y + h - 4;
      parts.push(`<g class="sb-plot">${frame}<path class="sb-thin" d="M ${f1(x + 12)} ${f1(by - 14)} Q ${f1(cx)} ${f1(y + 10)}, ${f1(x + w - 12)} ${f1(by - 14)}"/>`
        + `<line data-sb-plot="vu" data-cx="${f1(cx)}" data-by="${f1(by)}" data-len="${f1(Math.min(w * 0.44, h - 12))}" x1="${f1(cx)}" y1="${f1(by)}" x2="${f1(cx - 22)}" y2="${f1(y + 16)}" stroke="#16130f" stroke-width="2.1" stroke-linecap="round"/>`
        + `${hw('VU', cx, y + 20, { size: 8.6, align: 'middle', opacity: 0.65, seed: 840 + i })}</g>`);
    } else if (['filter', 'envelope', 'stages'].includes(kind)) {
      parts.push(`<g class="sb-plot">${frame}<path class="sb-curve" data-sb-plot="${kind}" data-x="${x}" data-y="${y}" data-w="${w}" data-h="${h}" d="M ${x + 4} ${y + h - 6} L ${x + w - 4} ${y + h - 6}" stroke="${esc(pl.color || '#c81d4e')}"/></g>`);
    } else if (kind === 'wavestack') {
      let slices = '';
      for (let k = 0; k < 5; k++) {
        const sy = y + h - 16 - k * (h - 28) / 4;
        const sx = x + 14 + k * 8;
        const sw = w - 58;
        slices += `<path class="sb-thin" d="M ${f1(sx)} ${f1(sy)} Q ${f1(sx + sw * 0.28)} ${f1(sy - 12 + k * 2)}, ${f1(sx + sw * 0.5)} ${f1(sy)} T ${f1(sx + sw)} ${f1(sy)}" stroke="${k === 2 ? (pl.color || '#1d6bff') : '#2b251e'}"/>`;
      }
      parts.push(`<g class="sb-plot">${frame}${slices}<path class="sb-curve" data-sb-plot="wavestack" data-x="${x}" data-y="${y}" data-w="${w}" data-h="${h}" d="M ${x + 18} ${y + h - 16} L ${x + w - 24} ${y + h - 16}" stroke="${esc(pl.color || '#1d6bff')}"/></g>`);
    } else if (kind === 'fmalgo') {
      // Hand-drawn FM algorithm 5: three pairs, each even operator pushing the odd one under it, 6 pushing itself too
      const ops = [
        { id: 2, x: x + w * 0.24, y: y + 26 },
        { id: 4, x: x + w * 0.52, y: y + 26 },
        { id: 6, x: x + w * 0.80, y: y + 26 },
        { id: 1, x: x + w * 0.24, y: y + h - 28 },
        { id: 3, x: x + w * 0.52, y: y + h - 28 },
        { id: 5, x: x + w * 0.80, y: y + h - 28 },
      ];
      let diag = '';
      diag += arrowSvg(ops[0].x, ops[0].y + 14, ops[0].x, y + h * 0.5, ops[3].x, ops[3].y - 16, '#1d6bff', 901);
      diag += arrowSvg(ops[1].x, ops[1].y + 14, ops[1].x, y + h * 0.5, ops[4].x, ops[4].y - 16, '#0b9e68', 902);
      diag += arrowSvg(ops[2].x, ops[2].y + 14, ops[2].x, y + h * 0.5, ops[5].x, ops[5].y - 16, '#d9381e', 903);
      diag += `<path d="M ${f1(ops[2].x + 18)} ${f1(ops[2].y - 6)} C ${f1(ops[2].x + 36)} ${f1(ops[2].y - 26)}, ${f1(ops[2].x + 36)} ${f1(ops[2].y + 20)}, ${f1(ops[2].x + 18)} ${f1(ops[2].y + 8)}" fill="none" stroke="#d9381e" stroke-width="1.6"/>`;
      ops.forEach((op, k) => {
        diag += `<rect x="${f1(op.x - 16)}" y="${f1(op.y - 13)}" width="32" height="26" fill="${k >= 3 ? 'rgba(29,107,255,0.16)' : 'rgba(248,244,234,0.85)'}" stroke="#16130f" stroke-width="1.6"/>`
          + hw(String(op.id), op.x, op.y + 5, { size: 10.4, align: 'middle', seed: 910 + op.id });
      });
      parts.push(`<g class="sb-plot">${frame}${diag}</g>`);
    } else if (kind === 'phasewarp') {
      parts.push(`<g class="sb-plot">${frame}<path class="sb-curve" data-sb-plot="phasewarp" data-x="${x}" data-y="${y}" data-w="${w}" data-h="${h}" d="M ${x + 8} ${y + h - 8} L ${x + w - 8} ${y + 8}" stroke="${esc(pl.color || '#7b2cbf')}"/></g>`);
    } else if (kind === 'tapemeter') {
      // Elapsed time fills a strip. There is no playhead to take hold of.
      parts.push(`<g class="sb-plot">${frame}
        <rect x="${x + 12}" y="${y + h / 2 - 4}" width="${w - 24}" height="8" fill="#16130f" opacity=".14"/>
        <rect data-sb-plot="tapemeter" data-w="${w - 24}" x="${x + 12}" y="${y + h / 2 - 4}"
          width="0" height="8" fill="${esc(pl.color || '#e07a00')}"/>`
        + `${hw('0s', x + 16, y + h - 8, { size: 8.2, seed: 930 })}${hw('8s REWIND!', x + w - 14, y + h - 8, { size: 8.2, align: 'end', stroke: '#9e2411', seed: 931 })}</g>`);
    }
    if (pl.label) parts.push(hw(pl.label, x + w * 0.5, y - 6, { size: 8.8, align: 'middle', opacity: 0.85, seed: 940 + i }));
  });

  // 2D XY Pads (an arena of two aerials, a joystick, a diamond of four waves)
  (spec.xys || []).forEach((xy, i) => {
    const val = (s.xys && s.xys[xy.id]) || { x: xy.x0 != null ? xy.x0 : 0.5, y: xy.y0 != null ? xy.y0 : 0.5 };
    const px = xy.x + val.x * xy.w;
    const py = xy.y + (1 - val.y) * xy.h;
    const col = xy.color || spec.accent || '#1d6bff';
    let inner = '';
    if (xy.diamond) {
      const mx = xy.x + xy.w * 0.5, my = xy.y + xy.h * 0.5;
      inner = `<polygon points="${mx},${xy.y + 8} ${xy.x + xy.w - 8},${my} ${mx},${xy.y + xy.h - 8} ${xy.x + 8},${my}" fill="rgba(123,44,191,0.08)" stroke="${col}" stroke-width="1.6"/>`
        + hw('A', mx, xy.y + 22, { size: 9.5, align: 'middle', stroke: col, seed: 950 + i })
        + hw('B', xy.x + xy.w - 18, my + 4, { size: 9.5, align: 'middle', stroke: col, seed: 951 + i })
        + hw('C', mx, xy.y + xy.h - 14, { size: 9.5, align: 'middle', stroke: col, seed: 952 + i })
        + hw('D', xy.x + 18, my + 4, { size: 9.5, align: 'middle', stroke: col, seed: 953 + i });
    } else {
      inner = `<line class="sb-thin" x1="${xy.x + xy.w * 0.5}" y1="${xy.y + 4}" x2="${xy.x + xy.w * 0.5}" y2="${xy.y + xy.h - 4}" stroke-dasharray="4 4"/>`
        + `<line class="sb-thin" x1="${xy.x + 4}" y1="${xy.y + xy.h * 0.5}" x2="${xy.x + xy.w - 4}" y2="${xy.y + xy.h * 0.5}" stroke-dasharray="4 4"/>`;
    }
    parts.push(`<g class="sb-xy" data-sb-xy="${esc(xy.id)}" data-x="${xy.x}" data-y="${xy.y}" data-w="${xy.w}" data-h="${xy.h}">
      <polygon fill="rgba(248,244,234,0.62)" points="${xy.x},${xy.y} ${xy.x + xy.w},${xy.y - 1} ${xy.x + xy.w + 1},${xy.y + xy.h} ${xy.x - 1},${xy.y + xy.h + 1}"/>
      ${crookedBoxPaths([[xy.x, xy.y], [xy.x + xy.w, xy.y - 1], [xy.x + xy.w, xy.y + xy.h], [xy.x, xy.y + xy.h]], 960 + i * 11, 'sb-chassis', null, 'sb-chassis-fill')}
      ${inner}
      <path class="sb-xy-trail" data-sb-xy-trail="${esc(xy.id)}" d="" stroke="${col}" fill="none" stroke-width="2.4" opacity="0.55"/>
      <circle class="sb-xy-puck" data-sb-xy-puck="${esc(xy.id)}" cx="${f1(px)}" cy="${f1(py)}" r="9" fill="${col}" fill-opacity="0.34" stroke="#16130f" stroke-width="1.9"/>
      ${xy.label ? hw(xy.label, xy.x + xy.w * 0.5, xy.y + xy.h + 18, { size: 9.2, align: 'middle', seed: 970 + i }) : ''}
    </g>`);
  });

  // Pin matrix
  (spec.matrices || []).forEach((mx, i) => {
    const rows = mx.rows || 8, cols = mx.cols || 8;
    const cw = mx.w / cols, ch = mx.h / rows;
    const pins = (s.matrices && s.matrices[mx.id]) || {};
    let grid = '';
    for (let r = 0; r <= rows; r++) grid += `<line class="sb-thin" x1="${mx.x}" y1="${f1(mx.y + r * ch)}" x2="${mx.x + mx.w}" y2="${f1(mx.y + r * ch)}"/>`;
    for (let c = 0; c <= cols; c++) grid += `<line class="sb-thin" x1="${f1(mx.x + c * cw)}" y1="${mx.y}" x2="${f1(mx.x + c * cw)}" y2="${mx.y + mx.h}"/>`;
    (mx.rowLabels || []).forEach((lbl, r) => {
      grid += hw(lbl, mx.x - 8, mx.y + (r + 0.65) * ch, { size: 7.4, align: 'end', seed: 1000 + r });
    });
    (mx.colLabels || []).forEach((lbl, c) => {
      grid += hw(lbl, mx.x + (c + 0.5) * cw, mx.y - 6, { size: 7.4, align: 'middle', seed: 1020 + c });
    });
    let cells = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const key = `${r}:${c}`;
        const on = !!pins[key];
        const cx = mx.x + (c + 0.5) * cw, cy = mx.y + (r + 0.5) * ch;
        cells += `<g class="sb-pin ${on ? 'is-on' : ''}" data-sb-pin="${esc(mx.id)}:${r}:${c}">
          <rect x="${f1(mx.x + c * cw)}" y="${f1(mx.y + r * ch)}" width="${f1(cw)}" height="${f1(ch)}" fill="transparent"/>
          <circle cx="${f1(cx)}" cy="${f1(cy)}" r="2.6" fill="none" stroke="#3a332a" stroke-width="1"/>
          <path class="sb-pin-x" d="M ${f1(cx - 6)} ${f1(cy - 6)} L ${f1(cx + 6)} ${f1(cy + 6)} M ${f1(cx + 6)} ${f1(cy - 6)} L ${f1(cx - 6)} ${f1(cy + 6)}" stroke="${esc(mx.color || '#d9381e')}" stroke-width="2.4" stroke-linecap="round"/>
        </g>`;
      }
    }
    parts.push(`<g class="sb-matrix">${grid}${cells}</g>`);
  });

  // Paintable/draggable bars (harmonics, or a waveform drawn with a light pen)
  (spec.bars || []).forEach((br, i) => {
    const count = br.count || 16;
    const vals = (s.bars && s.bars[br.id]) || Array.from({ length: count }, (_, k) => Math.max(0.08, 1 - k / count));
    const bw = br.w / count;
    let barEls = `<polygon fill="rgba(248,244,234,0.62)" points="${br.x},${br.y} ${br.x + br.w},${br.y} ${br.x + br.w},${br.y + br.h} ${br.x},${br.y + br.h}"/>`;
    for (let k = 0; k < count; k++) {
      const v = Math.max(0.04, Math.min(1, vals[k] != null ? vals[k] : 0.3));
      const bh = v * (br.h - 14);
      const bx = br.x + k * bw + 3;
      const by = br.y + br.h - 6 - bh;
      barEls += `<g class="sb-bar" data-sb-bar="${esc(br.id)}:${k}" data-y="${br.y + 6}" data-h="${br.h - 12}">
        <rect x="${f1(br.x + k * bw)}" y="${br.y}" width="${f1(bw)}" height="${br.h}" fill="transparent"/>
        <rect class="sb-bar-fill" x="${f1(bx)}" y="${f1(by)}" width="${f1(Math.max(4, bw - 6))}" height="${f1(bh)}" fill="${esc(br.color || '#1d6bff')}" fill-opacity="0.48" stroke="#16130f" stroke-width="1.4"/>
      </g>`;
    }
    parts.push(`<g class="sb-bars">${barEls}${br.label ? hw(br.label, br.x + br.w * 0.5, br.y - 6, { size: 9.0, align: 'middle', seed: 1100 + i }) : ''}</g>`);
  });

  // Knobs
  (spec.knobs || []).forEach((k, i) => {
    const val = (s.params && s.params[k.id] != null) ? s.params[k.id] : (k.val != null ? k.val : 0.5);
    const r = k.r || 20;
    const rad = (knobAngle(val) - 90) * Math.PI / 180;
    const x1 = k.x + Math.cos(rad) * (r * 0.24), y1 = k.y + Math.sin(rad) * (r * 0.24);
    const x2 = k.x + Math.cos(rad) * (r * 0.88), y2 = k.y + Math.sin(rad) * (r * 0.88);
    const col = k.color || spec.accent || '#1d6bff';
    parts.push(`<g class="sb-knob" data-sb-knob="${esc(k.id)}" data-cx="${f1(k.x)}" data-cy="${f1(k.y)}" data-r="${f1(r)}" ${k.steps ? `data-steps="${k.steps}"` : ''}>
      <circle fill="rgba(255,255,255,0.001)" cx="${f1(k.x)}" cy="${f1(k.y)}" r="${f1(r + 8)}"/>
      <path class="sb-knob-glow" data-sb-glow="${esc(k.id)}" d="${sketchCircleD(k.x, k.y, r + 3.5, 1200 + i * 7, 0.12, 0.55)}" stroke="${esc(col)}"/>
      <path class="sb-knob-ring" d="${sketchCircleD(k.x, k.y, r, 1205 + i * 7, 0.10, 0.55)}"/>
      <line class="sb-knob-ptr" data-sb-ptr="${esc(k.id)}" x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}"/>
      ${k.label ? hw(k.label, k.x, k.y + r + 13, { size: k.labelSize || 8.3, align: 'middle', strokeWidth: 0.92, seed: 1220 + i * 7 }) : ''}
    </g>`);
  });

  // Vertical sliders & organ drawbars
  (spec.sliders || []).forEach((sl, i) => {
    const val = (s.params && s.params[sl.id] != null) ? s.params[sl.id] : (sl.val != null ? sl.val : 0.5);
    const h = sl.h || 96;
    const x = sl.x, y = sl.y;
    const thumbY = sl.drawbar ? y + val * (h - 14) : y + (1 - val) * (h - 14);
    const col = sl.color || spec.accent || '#1d6bff';
    parts.push(`<g class="sb-slider" data-sb-slider="${esc(sl.id)}" data-y="${y}" data-h="${h}" data-drawbar="${sl.drawbar ? '1' : '0'}">
      <rect x="${x - 14}" y="${y - 4}" width="28" height="${h + 8}" fill="transparent"/>
      <line class="sb-thin" x1="${x}" y1="${y}" x2="${x}" y2="${y + h}" stroke-width="2.4"/>
      <rect class="sb-slider-cap" data-sb-scap="${esc(sl.id)}" x="${x - 11}" y="${f1(thumbY)}" width="22" height="14" fill="${esc(col)}" fill-opacity="${sl.drawbar ? '0.82' : '0.38'}" stroke="#16130f" stroke-width="1.6"/>
      ${sl.label ? hw(sl.label, x, y + h + 15, { size: 7.9, align: 'middle', seed: 1400 + i * 5 }) : ''}
    </g>`);
  });

  // Rocker / push switches
  (spec.rockers || []).forEach((rk, i) => {
    const on = !!(s.rockers && s.rockers[rk.id] != null ? s.rockers[rk.id] : rk.on);
    const w = rk.w || 20, h = rk.h || 24;
    const x0 = rk.x - w * 0.5, y0 = rk.y - h * 0.5;
    const barY = on ? y0 + 7 : y0 + h - 7;
    const col = rk.color || '#1d6bff';
    parts.push(`<g class="sb-rocker ${on ? 'is-on' : ''}" data-sb-rocker="${esc(rk.id)}" role="switch" aria-checked="${on ? 'true' : 'false'}">
      <rect class="sb-rocker-body" x="${f1(x0)}" y="${f1(y0)}" width="${w}" height="${h}" fill="rgba(235,230,218,0.65)" stroke="#16130f" stroke-width="1.5"/>
      <rect class="sb-rocker-wash" x="${f1(x0)}" y="${f1(y0)}" width="${w}" height="${h}" fill="${esc(col)}"/>
      <line class="sb-rocker-bar" data-sb-rbar="${esc(rk.id)}" x1="${f1(x0 + 3)}" y1="${f1(barY)}" x2="${f1(x0 + w - 3)}" y2="${f1(barY)}" stroke="#16130f" stroke-width="2"/>
      ${rk.label ? hw(rk.label, rk.x, y0 + h + 12, { size: 7.9, align: 'middle', seed: 1500 + i * 5 }) : ''}
    </g>`);
  });

  // 16-step sequencer bar (steps in four colours, an acid line, a page of steps)
  (spec.steps || []).forEach((stRow, ri) => {
    const n = stRow.count || 16;
    const sw = stRow.w / n;
    const pat = (s.steps && s.steps[stRow.id]) || stRow.def || Array(n).fill(false);
    const FOURS = ['#cf3a2a', '#e8802c', '#e9c53c', '#ebe7dc'];
    let els = '';
    for (let k = 0; k < n; k++) {
      const on = !!pat[k];
      const fill = stRow.fours ? FOURS[Math.floor(k / 4) % 4] : (stRow.color || '#d9381e');
      const bx = stRow.x + k * sw + 2.5;
      els += `<g class="sb-step ${on ? 'is-on' : ''}" data-sb-step="${esc(stRow.id)}:${k}">
        <rect x="${f1(bx)}" y="${stRow.y}" width="${f1(Math.max(10, sw - 5))}" height="${stRow.h || 34}" fill="${fill}" fill-opacity="${on ? '0.86' : '0.24'}" stroke="#16130f" stroke-width="1.5"/>
        <circle class="sb-step-led" data-sb-sled="${esc(stRow.id)}:${k}" cx="${f1(bx + (sw - 5) * 0.5)}" cy="${stRow.y + 8}" r="3" fill="${on ? '#ff2a1c' : '#3a332a'}"/>
        ${ri === 0 ? hw(String(k + 1), bx + (sw - 5) * 0.5, stRow.y + (stRow.h || 34) + 12, { size: 7.4, align: 'middle', opacity: 0.72, seed: 1600 + k }) : ''}
      </g>`;
    }
    parts.push(`<g class="sb-steps">${stRow.label ? hw(stRow.label, stRow.x - 8, stRow.y + (stRow.h || 34) * 0.62, { size: 8.4, align: 'end', seed: 1650 + ri }) : ''}${els}</g>`);
  });

  // The continuous ribbon strip
  if (spec.ribbon) {
    const rb = spec.ribbon;
    parts.push(`<g class="sb-ribbon" data-sb-ribbon="1" data-x="${rb.x}" data-w="${rb.w}" data-low="${rb.low || 48}" data-high="${rb.high || 79}">
      ${crookedBoxPaths([[rb.x, rb.y], [rb.x + rb.w, rb.y], [rb.x + rb.w, rb.y + rb.h], [rb.x, rb.y + rb.h]], 1700, 'sb-chassis', 'sb-chassis-ghost', 'sb-chassis-fill')}
      <line x1="${rb.x + 8}" y1="${f1(rb.y + rb.h * 0.5)}" x2="${rb.x + rb.w - 8}" y2="${f1(rb.y + rb.h * 0.5)}" stroke="#b8338a" stroke-width="2.6" opacity="0.65"/>
      <circle data-sb-ribbon-ring cx="${f1(rb.x + rb.w * ((s.params && s.params[rb.id]) || 0))}" cy="${f1(rb.y + rb.h * 0.5)}" r="11" fill="rgba(244,241,234,0.6)" stroke="#16130f" stroke-width="2.2"/>
      ${hw('RIBBON RING (slide anywhere)', rb.x + rb.w * 0.5, rb.y + rb.h + 18, { size: 9.0, align: 'middle', italic: true, seed: 1710 })}
    </g>`);
  }

  // Playable hand-drawn keyboard
  if (spec.keys) {
    const kb = spec.keys;
    const low = kb.low || 48, high = kb.high || 72;
    const KB = root.S88Keybed, { keys } = KB.lay(low, high);
    const one = (k, cls, h) => `<rect class="${cls}" data-sb-midi="${k.n}" x="${f1(kb.x + k.x * kb.w)}" y="${kb.y}" width="${f1(k.w * kb.w)}" height="${f1(h)}"/>`;
    const wEls = keys.filter(k => !k.black).map(k => one(k, 'sb-key-w', kb.h)).join('');
    const bEls = keys.filter(k => k.black).map(k => one(k, 'sb-key-b', kb.h * KB.LONG)).join('');
    parts.push(`<g class="sb-keys">${wEls}${bEls}${crookedBoxPaths([[kb.x, kb.y], [kb.x + kb.w, kb.y], [kb.x + kb.w, kb.y + kb.h], [kb.x, kb.y + kb.h]], 1800, 'sb-chassis', 'sb-chassis-ghost', 'sb-chassis-fill')}</g>`);
  }

  // White-out smears, cross-outs, margin notes & curved arrows (drawn on top like real corrections!)
  if (paper) (spec.whiteouts || []).forEach((wo, i) => parts.push(whiteoutSvg(wo.x, wo.y, wo.w, wo.h, wo.text, { ...wo, seed: 1900 + i * 17 })));
  if (paper) (spec.crossouts || []).forEach((co, i) => parts.push(crossoutSvg(co.x, co.y, co.wrong, co.right, { ...co, seed: 2000 + i * 17 })));
  (spec.notes || []).forEach((nt, i) => {
    parts.push(hw(nt.text, nt.x, nt.y, { size: nt.size || 9.8, italic: true, stroke: nt.color || '#2a241c', rotate: nt.rotate || -1.5, align: nt.align || 'start', seed: 2100 + i * 13 }));
    if (nt.arrow) {
      const [x1, y1, cx, cy, x2, y2] = nt.arrow;
      parts.push(arrowSvg(x1, y1, cx, cy, x2, y2, nt.color || '#1b1712', 2150 + i));
    }
  });

  return `<svg class="sb-svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" role="img" aria-label="${esc(spec.title || 'Synthbook page')}">${parts.join('')}</svg>`;
}

const S88Sketch = root.S88Sketch = {
  /** true: clean lines, and the app's own type (synthbook.sketch) */
  plain: false,
  esc,
  f1,
  seededRng,
  freehandLineD,
  crookedBoxPaths,
  sketchCircleD,
  HAND_GLYPHS,
  handWrite,
  woodCheek,
  whiteoutSvg,
  crossoutSvg,
  tapeSvg,
  arrowSvg,
  compilePage,
  createSplHost,
};
})(typeof window !== 'undefined' ? window : globalThis);
