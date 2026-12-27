// The cube every wave cube is drawn and dragged as: X and Y a point on a sheet, Z how high the sheet stands. One geometry,
// one drawing and one hand for the Sound page, the LFO's window, the Drone Lab and the documents.
//   S88Cube.shape(w, h, o)     where the cube stands in a box: { at(x, y, z) -> [px, py], cx, cy, sx, sy, sz }
//   S88Cube.draw(g, S, o)      the cube with its point: { point, color, ghost, trail, cross, size, thin }
//   S88Cube.move(S, was, px, py, lastY, o)   the point under a pointer, as [x, y, z]. A pull on past the sheet's upper or
//                              lower edge takes the sheet with it (Z); any move back is X and Y again, from where it is
//   S88Cube.rail(g, S, z, o)   the slider at its side, which moves Z alone; S88Cube.railAt(h, py, o) reads it
// All values are 0..1. Defines window.S88Cube; the geometry runs in node (tests/cube-drag.test.mjs).
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const RAIL = { top: 14, foot: 8 };

function shape(w, h, o = {}) {
  const pad = o.pad ?? 14, sz = Math.max(14, Math.min((w - pad) / 1.732, (h - (o.padY ?? 24)) / 2)), sx = sz * 0.866, sy = sz * 0.5, cx = w / 2, cy = h * (o.mid ?? 0.5);
  return { w, h, cx, cy, sx, sy, sz, at: (x, y, z) => [cx + (x - y) * sx, cy + (x + y - 1) * sy - (z - 0.5) * sz] };
}

/** the point for a pointer at px, py. lastY: where the pointer was, null as it goes down. o.z, o.y false: the set has no Z, no Y */
function move(S, was, px, py, lastY, o = {}) {
  if (o.y === false) return [clamp((px - S.cx) / S.sx / 2 + 0.5, 0, 1), was[1], was[2]]; // (a set that is one row: across, all of it)
  const a = clamp((px - S.cx) / S.sx, -1, 1), half = (1 - Math.abs(a)) * S.sy, mid = z => S.cy - (z - 0.5) * S.sz;
  let z = was[2], y = py;
  const past = py - clamp(py, mid(z) - half, mid(z) + half);
  if (o.z !== false && lastY != null && past) { // (only the part of the pull that goes outward: a hand coming back, or going along the edge, leaves Z)
    const by = py - lastY;
    if (by * past > 0) z = clamp(z - Math.sign(by) * Math.min(Math.abs(by), Math.abs(past)) / S.sz, 0, 1);
  }
  y = clamp(py, mid(z) - half, mid(z) + half);
  const b = half < 1e-9 ? 0 : (y - mid(z)) / S.sy;
  return [clamp((1 + b + a) / 2, 0, 1), clamp((1 + b - a) / 2, 0, 1), z];
}

function draw(g, S, o) {
  const P = S.at, color = o.color || '#1D5BFF', ink = o.ink || '#111', [x, y, z] = o.one ? [o.point[0], 0.5, 0.5] : o.point, r = (o.size || 8) / 2;
  const c = [P(0, 0, 0), P(1, 0, 0), P(1, 1, 0), P(0, 1, 0), P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)];
  const line = (a, b) => { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); };
  // the three far edges, which everything stands before
  g.strokeStyle = o.back || '#B8B4A8'; g.lineWidth = 1.2; g.setLineDash([2, 2]);
  for (const [a, b] of [[0, 1], [0, 3], [0, 4]]) line(c[a], c[b]);
  g.setLineDash([]);
  if (o.one) {
    g.strokeStyle = color; g.lineWidth = 2;
    line(P(0, y, z), P(1, y, z));
  } else {
    g.beginPath(); [P(0, 0, z), P(1, 0, z), P(1, 1, z), P(0, 1, z)].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath();
    g.globalAlpha = 0.2; g.fillStyle = color; g.fill(); g.globalAlpha = 1; g.strokeStyle = color; g.lineWidth = o.thin ? 1.4 : 1.8; g.stroke();
    if (o.cross) { line(P(x, 0, z), P(x, 1, z)); line(P(0, y, z), P(1, y, z)); }
  }
  if (o.trail && o.trail.length > 1) { g.beginPath(); o.trail.forEach((q, i) => { const p = P(q[0], q[1], q[2]); g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); g.strokeStyle = o.trailColor || '#1D5BFF'; g.lineWidth = 1.6; g.stroke(); }
  const at = P(x, y, z); g.strokeStyle = '#4A4A44'; g.lineWidth = 1; g.setLineDash([2, 2]); line(at, P(x, y, 0)); g.setLineDash([]);
  if (o.ghost) { const s = o.one ? P(o.ghost[0], y, z) : P(...o.ghost); g.strokeStyle = ink; g.lineWidth = 1.4; g.strokeRect(s[0] - r, s[1] - r, 2 * r, 2 * r); }
  g.fillStyle = '#FFB800'; g.strokeStyle = ink; g.lineWidth = o.thin ? 1.4 : 1.8; g.fillRect(at[0] - r, at[1] - r, 2 * r, 2 * r); g.strokeRect(at[0] - r, at[1] - r, 2 * r, 2 * r);
  // the point is inside the box and the box is seen from above its nearest corner, so all nine other edges pass before it
  g.strokeStyle = ink; g.lineWidth = o.thin ? 1.2 : 1.8;
  for (const [a, b] of [[1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [7, 4], [1, 5], [2, 6], [3, 7]]) line(c[a], c[b]);
  return c;
}

/** the slider for the height, `w` wide at `x` */
function rail(g, x, w, h, v, o = {}) {
  const mid = x + w / 2, top = o.top ?? RAIL.top, foot = h - (o.foot ?? RAIL.foot), y = foot - v * Math.max(1, foot - top);
  g.fillStyle = '#E8E5DC'; g.fillRect(x, 0, w, h); g.strokeStyle = '#111111'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
  g.strokeStyle = '#8C887C'; g.lineWidth = 2; g.beginPath(); g.moveTo(mid, top); g.lineTo(mid, foot); g.stroke();
  g.fillStyle = '#FFB800'; g.strokeStyle = '#111111'; g.lineWidth = 1.6; g.fillRect(mid - 5, y - 4, 10, 8); g.strokeRect(mid - 5, y - 4, 10, 8);
  if (o.name) { g.font = '700 11px "Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif'; g.fillStyle = '#111111'; g.fillText(o.name, mid - 3, 11); }
}
const railAt = (h, py, o = {}) => { const top = o.top ?? RAIL.top, foot = h - (o.foot ?? RAIL.foot); return clamp((foot - py) / Math.max(1, foot - top), 0, 1); };

const api = { shape, move, draw, rail, railAt };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.S88Cube = api;
})(typeof window !== 'undefined' ? window : globalThis);
