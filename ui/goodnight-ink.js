// The print of A very long goodnight (docs/GOODNIGHT.md): flat colour a little off its line, as cheap printing left it in
// 1960, and a brush line that swells and thins. Everything is made of points and drawn on a 2D canvas, so it is sharp at any
// size and the same each time. The line's wobble goes with the shape and not with the clock: a limb that moves does not boil.
//   const pen = S88GoodnightInk.pen(g)     g: a 2D context, or anything that takes its calls
//   pen.unit(u)                            how many pixels a unit is now: lines never get thinner than a pen's
//   pen.shape(points, fill, { line, seed, raw }), .line(points, w), .limb(points, w0, w1, fill), .oval(x, y, rx, ry, fill)
// Defines window.S88GoodnightInk.
(function (root) {
'use strict';
const INK = '#2a201b', PAPER = '#f5ecd6';
const C = {
  red: '#d8492c', gold: '#e9ab2e', brass: '#e2a63a', leaf: '#93a552', moss: '#5c7a43', teal: '#3d8a88', pink: '#eca596',
  rust: '#a8502b', bark: '#8a5a38', wood: '#dcae70', cream: '#fff8e8', fawn: '#c08a58', brown: '#a56f45', grey: '#a7a199',
  tape: '#6e3a1e', worn: '#c9a27c', plum: '#7d5570', blue: '#5f86a3', slate: '#5a5d6b', white: '#fffdf6', shade: '#e6d6b8',
};
const TAU = Math.PI * 2, LINE = 0.82; // how heavy the whole drawing's line is
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const fract = x => x - Math.floor(x);
/** a number from 0 to 1 that is always the same for the same two */
const hash = (a, b = 0) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
/** smooth noise along a line, -1 to 1 */
const wob = (x, seed) => {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return (hash(i, seed) * (1 - u) + hash(i + 1, seed) * u) * 2 - 1;
};
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };

const rgb = {};
const parts = c => rgb[c] || (rgb[c] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
/** one ink into another */
const blend = (a, b, t) => {
  const p = parts(a), q = parts(b);
  return '#' + p.map((v, i) => Math.round(mix(v, q[i], clamp(t))).toString(16).padStart(2, '0')).join('');
};

/** points on a smooth line through the points */
function spline(p, closed, per = 6) {
  const n = p.length, out = [];
  const at = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); ++i) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (let k = 0; k < per; ++k) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const w0 = -t + 2 * t2 - t3, w1 = 2 - 5 * t2 + 3 * t3, w2 = t + 4 * t2 - 3 * t3, w3 = t3 - t2;
      out.push([
        0.5 * (a[0] * w0 + b[0] * w1 + c[0] * w2 + d[0] * w3),
        0.5 * (a[1] * w0 + b[1] * w1 + c[1] * w2 + d[1] * w3),
      ]);
    }
  }
  if (!closed) out.push(p[n - 1]);
  return out;
}
const oval = (x, y, rx, ry = rx, a = 0, n = 10) => Array.from({ length: n }, (_, i) => {
  const t = i / n * TAU, c = Math.cos(a), s = Math.sin(a), u = Math.cos(t) * rx, v = Math.sin(t) * ry;
  return [x + u * c - v * s, y + u * s + v * c];
});
/** the two sides of a line of width w(t) along the points */
function sides(p, closed, width) {
  const n = p.length, L = [], R = [];
  for (let i = 0; i < n; ++i) {
    const s = closed ? p[(i - 1 + n) % n] : p[Math.max(0, i - 1)];
    const e = closed ? p[(i + 1) % n] : p[Math.min(n - 1, i + 1)];
    const dx = e[0] - s[0], dy = e[1] - s[1], l = Math.hypot(dx, dy) || 1, w = width(i / (n - 1 || 1), i) / 2;
    L.push([p[i][0] - dy / l * w, p[i][1] + dx / l * w]);
    R.push([p[i][0] + dy / l * w, p[i][1] - dx / l * w]);
  }
  return [L, R];
}
/** a soft tube through the points, w0 wide at its start and w1 at its end, both round. belly: how much fatter in between */
function tube(pts, w0, w1, belly = 0) {
  const p = pts.length > 2 ? spline(pts, false, 6) : pts;
  const [L, R] = sides(p, false, t => mix(w0, w1, t) + belly * Math.sin(Math.PI * t));
  const cap = (a, b) => [0.25, 0.5, 0.75].map(t => {
    const q = Math.PI * t, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], h = [(a[0] - b[0]) / 2, (a[1] - b[1]) / 2];
    return [m[0] + h[0] * Math.cos(q) + h[1] * Math.sin(q), m[1] + h[1] * Math.cos(q) - h[0] * Math.sin(q)];
  });
  const n = p.length - 1;
  return L.concat(cap(L[n], R[n]), R.slice().reverse(), cap(R[0], L[0]));
}

/** @param {CanvasRenderingContext2D} g */
function pen(g) {
  let thin = 0.5;
  const trace = (p, closed) => {
    g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; ++i) g.lineTo(p[i][0], p[i][1]);
    if (closed) g.closePath();
  };
  const fill = (p, c) => { g.fillStyle = c; g.beginPath(); trace(p, true); g.fill(); };
  /** the brush: never quite even, thinner where it starts and stops */
  function brush(p, w, o = {}) {
    const seed = o.seed || 1, thick = Math.max(w * LINE, thin), n = p.length;
    const [L, R] = sides(p, o.closed, (t, i) => {
      const end = o.closed ? 1 : Math.min(1, 0.4 + 2.4 * Math.min(t, 1 - t));
      return thick * end * (1 + 0.36 * wob(i * 9 / n + 0.3, seed));
    });
    g.fillStyle = o.ink || INK; g.beginPath();
    if (o.closed) { trace(L, true); trace(R.reverse(), true); g.fill('evenodd'); }
    else { trace(L.concat(R.reverse()), true); g.fill(); }
  }
  const me = {
    g, fill, brush,
    unit(u) { thin = 1.15 / u; },
    get thin() { return thin; },
    /** a flat shape: paper under it, its colour a little off, and its line. line 0 for none */
    shape(pts, color, o = {}) {
      const p = o.raw ? pts : spline(pts, true, o.per || 6), off = o.off ?? 0.7;
      if (color) {
        if (off) { fill(p, o.under || C.cream); fill(p.map(q => [q[0] + off, q[1] - off * 0.6]), color); }
        else fill(p, color);
      }
      if (o.line !== 0) brush(p, o.line || 1.7, { closed: true, seed: o.seed, ink: o.ink });
      return p;
    },
    line(pts, w = 1.6, o = {}) { brush(pts.length > 2 && !o.raw ? spline(pts, false, o.per || 6) : pts, w, o); },
    limb(pts, w0, w1, color, o = {}) { return me.shape(tube(pts, w0, w1, o.belly), color, { ...o, raw: true }); },
    oval(x, y, rx, ry, color, o = {}) { return me.shape(oval(x, y, rx, ry, o.turn, o.n || 9), color, { per: 4, ...o }); },
    dot(x, y, rx, ry = rx, color = INK) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); },
    /** an arm or a leg: one width all along and round at its joints, so that it can fold right up without a crease */
    rope(pts, w, color, o = {}) {
      const p = pts.length > 2 && !o.raw ? spline(pts, false, 5) : pts, l = Math.max((o.line || 1.5) * LINE, thin);
      g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = w + l; g.beginPath(); trace(p); g.stroke();
      g.strokeStyle = color; g.lineWidth = Math.max(0.5, w - l); g.beginPath(); trace(p); g.stroke();
      return p;
    },
    /** short strokes side by side: fur, grass, the shade of a round thing. each [x0, y0, x1, y1] */
    hatch(l, w = 1, ink = INK) { l.forEach((q, i) => brush([[q[0], q[1]], [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2], [q[2], q[3]]], w, { seed: i + 3, ink })); },
    /** draw only inside a shape */
    inside(p, go) { g.save(); g.beginPath(); trace(p, true); g.clip(); go(); g.restore(); },
  };
  return me;
}

root.S88GoodnightInk = { INK, PAPER, C, TAU, clamp, mix, fract, hash, wob, smooth, blend, spline, oval, tube, pen };
})(window);
