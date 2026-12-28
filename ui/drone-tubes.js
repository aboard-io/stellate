// THE EFFECTS AS TUBES: each effect of the Drone Lab's machine is a length of glass tube shaped like what it does, with the sound
// passing through it as a line. A line cut: black on white, no greys, shade made of ruled lines that swell and thin.
// Also the engraver's tools the machine (ui/drone-machine.js) draws with. Defines window.S88Engrave.
// What is drawn of an effect is a picture of what it does and stands still: the engine does not say where its insides have come to.
// Two things in it move, and both are true: the sound's line, as high as the engine says it comes out of the effect, and what turns
// for as long as the machine runs (the reels of a tape, a record).
//   draw(g, type, c): c = { w: half its length, turn: how far its reels have gone round, amp: 0..1, val(x): the sound at x, -1..1, on };
//   the origin is its middle
'use strict';
(function (root) {
const TAU = 2 * Math.PI, INK = '#0E0D0C', WHITE = '#FFFFFF', R = 11, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), mix = (a, b, x) => a + (b - a) * x;
const LX = -0.6, LY = -0.8; // (the light comes from up and to the left, over everything)
const E = { INK, WHITE, R };

// ---------------------------------------------------------------- the tools
/** points with round corners between them, close enough together to be drawn along */
E.bend = (pts, r = 18, close = 4) => {
  const out = [], go = (x, y) => { const p = out[out.length - 1]; if (!p) { out.push([x, y]); return; } const d = Math.hypot(x - p[0], y - p[1]), n = Math.max(1, Math.ceil(d / close)); for (let i = 1; i <= n; ++i) out.push([mix(p[0], x, i / n), mix(p[1], y, i / n)]); };
  pts.forEach((p, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) { go(...p); return; } const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(r, da / 2, db / 2); if (q < 1) { go(...p); return; } const s = [p[0] + (a[0] - p[0]) / da * q, p[1] + (a[1] - p[1]) / da * q], e = [p[0] + (b[0] - p[0]) / db * q, p[1] + (b[1] - p[1]) / db * q]; go(...s); for (let j = 1; j <= 7; ++j) { const u = j / 7, v = 1 - u; out.push([v * v * s[0] + 2 * u * v * p[0] + u * u * e[0], v * v * s[1] + 2 * u * v * p[1] + u * u * e[1]]); } });
  return out;
};
const norms = P => P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; });
E.line = (g, P, w = 1.2, ink = INK) => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.strokeStyle = ink; g.lineWidth = w; g.stroke(); };
/** a glass tube along points: two walls, and ruled shade down whichever side is away from the light */
E.glass = (g, P, r = R) => {
  g.lineJoin = 'round'; g.lineCap = 'butt'; E.line(g, P, 2 * r + 2.6); E.line(g, P, 2 * r - 0.4, WHITE); const n = norms(P);
  for (const [o, w] of [[0.8, 1.5], [0.6, 1], [0.42, 0.55]]) for (const s of [1, -1]) { g.beginPath(); let on = false; P.forEach((p, i) => { const lit = -(n[i][0] * s * LX + n[i][1] * s * LY); if (lit < 0.35) { on = false; return; } const x = p[0] + n[i][0] * s * r * o, y = p[1] + n[i][1] * s * r * o; g[on ? 'lineTo' : 'moveTo'](x, y); on = true; }); g.strokeStyle = INK; g.lineWidth = w; g.stroke(); }
};
/** the sound along points: how far it swings is `amp` (units), what it is val(distance) */
E.sound = (g, P, val, amp, from = 0, w = 1.15) => { const n = norms(P), Q = []; let d = from; P.forEach((p, i) => { if (i) { const a = P[i - 1], len = Math.hypot(p[0] - a[0], p[1] - a[1]), k = Math.max(1, Math.round(len / 1.3)); for (let j = 1; j <= k; ++j) { const u = j / k, v = val(d + len * u) * amp; Q.push([mix(a[0], p[0], u) + n[i][0] * v, mix(a[1], p[1], u) + n[i][1] * v]); } d += len; } else Q.push([p[0], p[1]]); }); g.lineJoin = 'round'; E.line(g, Q, w); return d; };
/** ruled lines inside whatever is clipped */
E.rule = (g, x, y, w, h, step = 3, thick = 1, a = Math.PI / 4) => { const cx = x + w / 2, cy = y + h / 2, d = Math.hypot(w, h) / 2 + step, c = Math.cos(a), s = Math.sin(a); g.beginPath(); for (let q = -d; q <= d; q += step) { g.moveTo(cx - s * q - c * d, cy + c * q - s * d); g.lineTo(cx - s * q + c * d, cy + c * q + s * d); } g.strokeStyle = INK; g.lineWidth = thick; g.stroke(); };
const kept = new Map();
/** turned metal: rings that swell away from the light and break off where it strikes */
E.rings = (g, x, y, r0, r1, step = 2.8, lo = 0.02, hi = 0.72, ball = false) => {
  const key = [r0, r1, step, lo, hi, ball].map(v => (+v).toFixed(1)).join(); let path = kept.get(key);
  if (!path) { if (kept.size > 400) kept.clear(); path = new Path2D(); const at = Math.atan2(LY, LX), n = Math.max(40, Math.min(120, Math.round(r1 * 1.2)));
    for (let r = r0 + step / 2; r < r1 - step * 0.2; r += step) { let run = []; const flush = () => { if (run.length > 1) { run.forEach(([a, w], i) => path[i ? 'lineTo' : 'moveTo']((r + w / 2) * Math.cos(a), (r + w / 2) * Math.sin(a))); for (let i = run.length - 1; i >= 0; --i) { const [a, w] = run[i]; path.lineTo((r - w / 2) * Math.cos(a), (r - w / 2) * Math.sin(a)); } path.closePath(); } run = []; };
      for (let i = 0; i <= n; ++i) { const a = i / n * TAU, d = a - at, shade = ball ? Math.pow(0.5 - 0.5 * Math.cos(d), 1.2) * Math.pow(r / r1, 0.8) : Math.pow(Math.abs(Math.sin(d)), 1.25) * (Math.sin(d) > 0 ? 1 : 0.72), w = step * (lo + (hi - lo) * shade); if (w < 0.24) flush(); else run.push([a, w]); } flush(); }
    kept.set(key, path); }
  g.save(); g.translate(x, y); g.fillStyle = INK; g.fill(path); g.restore();
};
E.disc = (g, x, y, r, fill = WHITE, w = 1.3) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); } };
/** the shadow something throws on the paper: ruled, below it and to its right */
E.shade = (g, x, y, r, by = 9) => { g.save(); g.beginPath(); g.arc(x + by * 0.75, y + by, r, 0, TAU); g.clip(); E.rule(g, x + by * 0.75 - r, y + by - r, 2 * r, 2 * r, 2.7, 1.05, -Math.PI / 4); g.restore(); };
E.ball = (g, x, y, r) => { E.disc(g, x, y, r, WHITE, 0); g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); E.rings(g, x - r * 0.36, y - r * 0.44, r * 0.5, r * 1.75, Math.max(1.5, r * 0.17), 0, 0.92, true); g.restore(); E.disc(g, x, y, r, null, 1.3); };
E.box = (g, x, y, w, h, fill = WHITE, line = 1.3) => { if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); } g.strokeStyle = INK; g.lineWidth = line; g.strokeRect(x, y, w, h); };
E.path = (g, d, fill, w = 1.3) => { const p = d instanceof Path2D ? d : new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (w) { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(p); } return p; };
/** a joint between two lengths of tube */
E.joint = (g, x, y, up = false, r = R) => { g.save(); g.translate(x, y); if (up) g.rotate(Math.PI / 2); E.box(g, -3.5, -r - 4, 7, 2 * r + 8); g.beginPath(); for (const [a, b] of [[0.15, 1], [0.45, 1.3], [0.72, 1.6]]) { g.moveTo(-3.5, a * (r + 4)); g.lineTo(3.5, a * (r + 4)); g.lineWidth = b; } g.stroke(); g.restore(); };

// ---------------------------------------------------------------- what an effect is made with
// (h: a hand that draws at the effect's own place) run: the sound from a to b, changed by f(value, 0..1 along, x)
const hand = (g, c) => {
  const h = { g, ...c, A: c.amp * 7.5, straight: (a = -c.w, b = c.w, y = 0, r = R) => E.glass(g, [[a, y], [b, y]], r), tube: (pts, r = R, k = 14) => { const P = E.bend(pts, k, 3); E.glass(g, P, r); return P; },
    run: (a = -c.w, b = c.w, f, y = 0, a1 = 1) => { g.beginPath(); for (let x = a; x <= b; x += 1.1) { const u = (x - a) / (b - a), v = f ? f(c.val(x), u, x) : c.val(x); g[x > a ? 'lineTo' : 'moveTo'](x, y + v * h.A * a1); } g.strokeStyle = INK; g.lineWidth = 1.15; g.lineJoin = 'round'; g.stroke(); }, along: (P, a1 = 1, off = 0) => E.sound(g, P, x => c.val(x - c.w + off), h.A * a1),
    room: (d, step = 3.2) => { const p = E.path(g, d, WHITE, 0); g.save(); g.clip(p); g.save(); g.translate(-4, -4.5); g.lineWidth = 9; g.restore(); g.restore(); E.path(g, d, null, 1.7); return p; }, ends: (b = c.w - 9) => { h.straight(-c.w, -b); h.straight(b, c.w); } };
  return h;
};
/** a chamber on the tube, open to it at both ends, with its far walls in shade */
const chamber = (h, d, x, y, w, hh, inside) => { h.straight(); const { g } = h, p = E.path(g, d, WHITE, 2.6); g.save(); g.clip(p); g.save(); g.beginPath(); g.rect(x, y, w, hh); g.clip(); inside(); g.restore(); g.strokeStyle = INK; g.save(); g.translate(LX * 2.6, LY * 2.6); g.lineWidth = 2.2; g.stroke(p); g.restore(); g.restore(); g.fillStyle = WHITE; g.fillRect(x - 3, -R + 0.6, 6, 2 * R - 1.2); g.fillRect(x + w - 3, -R + 0.6, 6, 2 * R - 1.2); };
const rays = (g, pts) => { g.setLineDash([4, 2.4]); E.line(g, pts, 0.9); g.setLineDash([]); };
const reels = (h, y = -27, turn = h.turn || 0) => { const { g } = h, d = Math.min(17, h.w * 0.42), r = Math.min(11, d * 0.8); for (const x of [-d, d]) { E.disc(g, x, y, r); E.rings(g, x, y, r * 0.5, r, 2, 0.05, 0.6); for (let i = 0; i < 3; ++i) E.disc(g, x + r * 0.45 * Math.cos(turn + i * TAU / 3), y + r * 0.45 * Math.sin(turn + i * TAU / 3), r * 0.17, WHITE, 0.8); E.disc(g, x, y, 1.4, INK, 0); } E.line(g, [[-d - r, y + 1], [-5, -R - 3], [5, -R - 3], [d + r, y + 1]], 1.1); E.box(g, -5, -R - 5, 10, 6, INK); };
const domed = (w, hi, lo) => `M${-w} ${lo}V${-hi * 0.45}Q${-w} ${-hi} 0 ${-hi}Q${w} ${-hi} ${w} ${-hi * 0.45}V${lo}Z`;
const wheelOf = (h, x, y, r, slots, turn) => { const { g } = h, p = new Path2D(); for (let i = 0; i < slots; ++i) { const a = turn + i * TAU / slots; p.moveTo(x, y); p.arc(x, y, r, a, a + Math.PI / slots); p.closePath(); } E.disc(g, x, y, r); g.fillStyle = INK; g.fill(p); E.disc(g, x, y, r, null, 1.6); E.disc(g, x, y, r * 0.2); };
const grains = (h, x, y, w, hh, n) => { const { g } = h; let q = 11; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; g.fillStyle = INK; for (let i = 0; i < n; ++i) { const u = rnd(), v = rnd(), r = 0.7 + rnd() * 1.5; g.beginPath(); g.arc(x + u * w, y + v * hh, r, 0, TAU); g.fill(); } };
const split = (h, offs, f) => { const { g, w } = h, b = Math.max(6, w - 12); const P = offs.map((o, i) => h.tube([[-w, 0], [-b, 0], [-b * 0.72, o], [b * 0.72, o], [b, 0], [w, 0]], offs.length > 2 ? 5.2 : 6.5, 10)); P.forEach((p, i) => h.along(p, f ? f(i) : 0.55, i * 17)); h.straight(-w, -b + 2); h.straight(b - 2, w); h.run(-w, -b); h.run(b, w); void g; };
const bulbs = (h, n) => { const { w } = h, d = 2 * w / n; h.straight(); for (let i = 0; i < n; ++i) { const x = -w + d * (i + 0.5), r = Math.min(R + 7, d * 0.46); E.ball(h.g, x, 0, r); E.disc(h.g, x, 0, r * 0.66, WHITE, 0.9); } };

const FX = {
  // the level moved
  CHOPPER: h => { h.straight(); const n = Math.max(2, Math.round(h.w / 13)); h.run(-h.w, h.w, (v, u) => (Math.floor(u * n * 2) & 1 ? 0 : v)); for (let i = 0; i < n; ++i) { const x = -h.w + (i + 0.5) * 2 * h.w / n, y = -R - 14 + (i & 1) * 13; E.path(h.g, `M${x - 4} ${y - 8}H${x + 4}V${y + 9}L${x - 4} ${y + 4}Z`, WHITE, 1.2); E.path(h.g, `M${x} ${y - 8}H${x + 4}V${y + 9}L${x} ${y + 6.5}Z`, INK, 0); } },
  'TRANCE GATE': h => { h.straight(); h.run(-h.w, h.w, (v, u) => (u > 0.5 && Math.floor(u * 12) & 1 ? 0 : v)); wheelOf(h, 0, -R - 12, 19, 8, 0); },
  MODLAB: h => split(h, [-17, 0, 17], () => 0.5), DOUBLER: h => split(h, [-11, 11]),
  // the tone
  FILTERLAB: h => { h.straight(); const n = 3; h.run(-h.w, h.w, (v, u, x) => { const s = Math.min(n, Math.floor(u * (n + 1))); let q = 0; for (let i = -s * 3; i <= s * 3; ++i) q += h.val(x + i * 1.6); return q / (s * 6 + 1); }); for (let i = 1; i <= n; ++i) { const x = -h.w + 2 * h.w * i / (n + 1); E.box(h.g, x - 3, -R - 5, 6, 2 * R + 10); h.g.beginPath(); for (let y = -R; y <= R; y += 3) { h.g.moveTo(x - 3, y); h.g.lineTo(x + 3, y); } for (const q of [-1, 1]) { h.g.moveTo(x + q, -R); h.g.lineTo(x + q, R); } h.g.lineWidth = 0.8; h.g.stroke(); } },
  FREQLAB: h => { h.straight(); h.run(); const y = -R - 24, p = 10; E.box(h.g, -8, y, 16, 25); h.g.fillStyle = WHITE; h.g.fillRect(-7.2, -R - 3, 14.4, 5); E.box(h.g, -7, y + p, 14, 5, INK); E.line(h.g, [[0, y - 8], [0, y + p]], 2); E.disc(h.g, 0, y - 10, 3); E.line(h.g, [[4.5, y + p + 6], [4.5, -R]], 0.9); },
  RESONATOR: h => { h.straight(); h.run(); const n = Math.max(1, Math.min(4, Math.round(h.w / 15))); for (let i = 0; i < n; ++i) { const x = (i - (n - 1) / 2) * 2 * h.w / n, r = 11 - i * 2; E.box(h.g, x - 3, -R - 8, 6, 9); E.ball(h.g, x, -R - 6 - r, r); h.g.fillStyle = WHITE; h.g.fillRect(x - 2.2, -R - 8, 4.4, 9); } },
  // broken up
  FUZZLAB: h => { const w = h.w, d = `M${-w} ${-R}C${-w * 0.3} ${-R} ${-w * 0.35} -3.6 0 -3.6S${w * 0.3} ${-R} ${w} ${-R}V${R}C${w * 0.3} ${R} ${w * 0.35} 3.6 0 3.6S${-w * 0.3} ${R} ${-w} ${R}Z`; for (const s of [-1, 1]) { E.path(h.g, `M-13 ${s * (R + 6)}H13L4 ${s * 5}H-4Z`, WHITE, 1.3); h.g.save(); h.g.clip(new Path2D(`M-13 ${s * (R + 6)}H13L4 ${s * 5}H-4Z`)); E.rule(h.g, -14, -18, 28, 36, 2.6, 1.1); h.g.restore(); } const p = E.path(h.g, d, WHITE, 2.4); h.g.save(); h.g.clip(p); h.g.translate(LX * 2, LY * 2.4); E.path(h.g, d, null, 1.5); h.g.restore(); h.g.fillStyle = WHITE; for (const x of [-w, w]) h.g.fillRect(x - 1.6, -R + 1, 3.2, 2 * R - 2); h.run(-w, w, (v, u) => { const gap = u < 0.5 ? mix(1, 0.32, u * 2) : 1; return u < 0.5 ? v * gap : clamp(v * 1.9, -0.72, 0.72); }); },
  // the pitch
  HARMONIZER: h => { const b = Math.max(8, h.w - 12); h.straight(-h.w, -b + 3); h.straight(b - 3, h.w); const a = h.tube([[-b, 0], [-b, 14], [b, 14], [b, 0]], 7.5, 9), c = h.tube([[-b, 0], [-b, -16], [b, -16], [b, 0]], 4.6, 9); h.straight(-h.w, -b + 6); h.straight(b - 6, h.w); h.run(-h.w, -b); h.run(b, h.w); h.along(a, 0.65); E.sound(h.g, c, x => h.val(x * 1.5 * 1.5), h.A * 0.42); },
  // spaces
  VERBLAB: h => { const w = h.w - 5; chamber(h, domed(w, 46, R + 8), -w, -46, 2 * w, 46 + R + 8, () => { rays(h.g, [[-w, 0], [-w * 0.45, -40], [w * 0.1, R + 6], [w * 0.55, -36], [w, 0]]); rays(h.g, [[-w, 0], [w * 0.05, -44], [w, 0]]); }); h.run(); },
  GRANULAR: h => { const w = h.w - 5; h.straight(); E.path(h.g, `M${-w} ${-R - 32}H${w}L5 ${-R}H-5Z`, WHITE, 1.6); h.g.save(); h.g.clip(new Path2D(`M${-w + 2} ${-R - 24}H${w - 2}L5 ${-R}H-5Z`)); grains(h, -w, -R - 26, 2 * w, 26, 90); h.g.restore(); h.g.save(); h.g.beginPath(); h.g.rect(0, -R + 1, h.w, 2 * R - 2); h.g.clip(); grains(h, 0, -R, h.w, 2 * R, 46); h.g.restore(); h.run(-h.w, 0); },
  // echoes
  DELAYLAB: h => { const b = Math.min(h.w - 2, 24), P = h.tube([[-b, 0], [b, 0], [b, -30], [-b, -30], [-b, -2]], 5, 12); E.sound(h.g, P, h.val, h.A * 0.4); h.straight(); h.run(-h.w, h.w, (v, u, x) => v * 0.75 + 0.35 * h.val(x - 38)); },
  // held in
};
E.kinds = Object.keys(FX);
E.draw = (g, type, c) => { const h = hand(g, c); g.save(); if (!c.on || !FX[type]) { h.straight(); h.run(); if (!c.on) { g.setLineDash([3, 3]); E.box(g, -c.w + 5, -R - 6, 2 * c.w - 10, 2 * R + 12, null, 1); g.setLineDash([]); } } else FX[type](h); g.restore(); };
root.S88Engrave = E;
if (typeof module !== 'undefined' && module.exports) module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
