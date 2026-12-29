// MACHINE BUILDER's metal, and the pens it is drawn with (ui/machine-builder-art.js, ui/machine-builder-struck.js). Lit from the upper
// left, and the light does not turn with the wheels: brass brushed in circles keeps its two bright cones, and each flank of a
// tooth shines as it comes round to the light. Lengths are mm on the plate.
// Defines window.S88MachineMetal.
(function (/** @type {any} */ root) {
'use strict';
/** @typedef {CanvasRenderingContext2D} G */
const TAU = Math.PI * 2, LIGHT = -Math.PI * 0.72;
/** blue is what can be moved, and nothing else is */
const C = { ink: '#1c1e21', move: '#1f6bff', hot: '#ff5a2a', paper: '#f3f4f3' };
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const mix = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number} */ f) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
const rgb = (/** @type {number[]} */ c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** a metal: in shade, plain, lit, and where the light is thrown straight back */
/** @type {Record<string, number[][]>} */
const METAL = {
  brass: [[74, 49, 18], [176, 131, 58], [232, 193, 112], [255, 243, 206]],
  steel: [[42, 47, 54], [128, 137, 146], [205, 213, 219], [255, 255, 255]],
  rose: [[82, 40, 24], [186, 112, 78], [236, 172, 134], [255, 234, 218]],
  bronze: [[62, 40, 12], [168, 112, 34], [240, 190, 88], [255, 242, 196]],
  gold: [[96, 66, 14], [204, 156, 48], [250, 214, 112], [255, 250, 220]],
  dark: [[20, 22, 26], [58, 63, 71], [98, 105, 115], [170, 178, 188]],
  wood: [[52, 28, 12], [126, 74, 36], [186, 124, 70], [236, 196, 148]],
  red: [[58, 10, 14], [142, 30, 34], [206, 74, 66], [255, 190, 170]],
  green: [[10, 40, 28], [28, 98, 66], [86, 164, 122], [206, 244, 222]],
};
/** metal M as bright as V, 0 to 1 */
const tone = (/** @type {string} */ m, /** @type {number} */ v) => {
  const k = METAL[m], x = clamp(v, 0, 0.999) * 3, i = Math.floor(x);
  return mix(k[i], k[i + 1], x - i);
};
const lit = (/** @type {string} */ m, /** @type {number} */ v, a = 1) => rgb(tone(m, v), a);

/** shapes, each made once */
const shapes = new Map();
const once = (/** @type {string} */ key, /** @type {() => any} */ make) => {
  if (!shapes.has(key)) shapes.set(key, make());
  return shapes.get(key);
};

// ---------------------------------------------------------------- the pen
const dot = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); };
const disc = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {any} */ fill) => { g.fillStyle = fill; dot(g, x, y, r); g.fill(); };
const ring = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {any} */ ink, /** @type {number} */ wide) => {
  g.strokeStyle = ink; g.lineWidth = wide; dot(g, x, y, r); g.stroke();
};
const line = (/** @type {G} */ g, /** @type {number[][]} */ ...p) => {
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
/** a flat bar with round ends, its shade under it */
const bar = (/** @type {G} */ g, /** @type {number[][]} */ p, /** @type {number} */ wide, m = 'steel') => {
  g.save(); g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = 'rgba(3,5,8,.45)'; g.lineWidth = wide; line(g, ...p.map(([x, y]) => [x + 0.5, y + 0.65]));
  g.strokeStyle = lit(m, 0.38); line(g, ...p);
  g.strokeStyle = lit(m, 0.82); g.lineWidth = wide * 0.5; line(g, ...p.map(([x, y]) => [x - 0.1, y - 0.12]));
  g.restore();
};
/** metal turned on a lathe: two bright cones that stay where the light is. For a pen that is turned by TURN */
const CONES = [[0, 0.8], [0.045, 0.66], [0.13, 0.4], [0.25, 0.27], [0.38, 0.36], [0.455, 0.54], [0.5, 0.63], [0.545, 0.54], [0.62, 0.36], [0.75, 0.27], [0.87, 0.4], [0.955, 0.66], [1, 0.8]];
const brushed = (/** @type {G} */ g, /** @type {string} */ m, turn = 0, lift = 0) => {
  const c = g.createConicGradient(LIGHT - turn, 0, 0);
  for (const [at, v] of CONES) c.addColorStop(at, lit(m, v + lift));
  return c;
};
/** the shade of something round, Z layers up: down and to the right, softer the higher it is */
const shade = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, z = 0, dark = 0.55) => {
  const off = 0.9 + z * 0.75, soft = 1.6 + z * 0.9, cx = x + off * 0.8, cy = y + off * 1.15;
  const c = g.createRadialGradient(cx, cy, Math.max(0, r - soft), cx, cy, r + soft);
  c.addColorStop(0, `rgba(3,5,8,${dark})`); c.addColorStop(0.55, `rgba(3,5,8,${dark * 0.5})`); c.addColorStop(1, 'rgba(3,5,8,0)');
  disc(g, cx, cy, r + soft, c);
};
/** a ruby in its setting, and the pivot that turns in it */
const jewel = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, r = 1.35, set = true) => {
  if (set) {
    const c = g.createLinearGradient(x - r, y - r, x + r, y + r);
    c.addColorStop(0, rgb(METAL.brass[3])); c.addColorStop(0.5, rgb(METAL.brass[1])); c.addColorStop(1, rgb(METAL.brass[0]));
    disc(g, x, y, r * 1.42, c);
  }
  const c = g.createRadialGradient(x + r * 0.35, y + r * 0.45, r * 0.05, x, y, r);
  c.addColorStop(0, '#ff6f86'); c.addColorStop(0.45, '#d0163f'); c.addColorStop(1, '#5c0519');
  disc(g, x, y, r, c); disc(g, x, y, r * 0.3, '#d9dfe4'); disc(g, x - r * 0.42, y - r * 0.46, r * 0.2, 'rgba(255,255,255,.85)');
};
/** what a hand can take: blue, with a light rim */
const cap = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, r = 1.6, on = false) => {
  disc(g, x + 0.35, y + 0.5, r + 0.3, 'rgba(3,5,8,.5)');
  disc(g, x, y, r + 0.28, on ? '#fff' : '#e9f0ff');
  disc(g, x, y, r, C.move);
  disc(g, x - r * 0.3, y - r * 0.35, r * 0.34, 'rgba(255,255,255,.35)');
};
const screw = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, r = 1.3, at = 0.6) => {
  const a = r * 0.8 * Math.cos(at), b = r * 0.8 * Math.sin(at);
  disc(g, x, y, r * 1.3, 'rgba(0,0,0,.45)');
  g.save(); g.translate(x, y); disc(g, 0, 0, r, brushed(g, 'steel'));
  g.strokeStyle = '#1a1d21'; g.lineWidth = r * 0.32; line(g, [-a, -b], [a, b]); g.restore();
};
/** warm light where something has just sounded */
const glow = (/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {number} */ v, c = [255, 214, 140]) => {
  if (v <= 0.01) return;
  const k = g.createRadialGradient(x, y, 0, x, y, r);
  k.addColorStop(0, rgb(c, 0.85 * v)); k.addColorStop(0.35, rgb(c, 0.35 * v)); k.addColorStop(1, rgb(c, 0));
  g.save(); g.globalCompositeOperation = 'lighter'; disc(g, x, y, r, k); g.restore();
};
/** SHAPE cut from metal M, turned by A about where the pen is: its edge in shade under it, and its lit rim. DIR -1: turned over */
const plateOf = (/** @type {G} */ g, /** @type {Path2D} */ shape, /** @type {string} */ m, /** @type {number} */ a, dir = 1, lift = 0.12) => {
  g.save(); g.translate(0.24, 0.36); g.rotate(a); g.scale(1, dir); g.fillStyle = lit(m, 0.05); g.fill(shape, 'evenodd'); g.restore();
  g.save(); g.rotate(a); g.fillStyle = brushed(g, m, a, lift);
  g.scale(1, dir); g.fill(shape, 'evenodd'); g.lineWidth = 0.2; g.strokeStyle = rgb(METAL[m][3], 0.7); g.stroke(shape); g.restore();
};

// ---------------------------------------------------------------- a gear
/** one opening between two arms of a wheel */
function window_(/** @type {Path2D} */ g, /** @type {number} */ hub, /** @type {number} */ rim, /** @type {number} */ at, /** @type {number} */ wide, /** @type {number} */ arm) {
  const a0 = hub + 0.9, a = Math.asin(Math.min(0.9, arm / 2 / a0)), b = Math.asin(Math.min(0.9, arm / 2 / rim));
  if (wide / 2 - a < 0.05) return;
  g.moveTo(rim * Math.cos(at + b), rim * Math.sin(at + b));
  g.arc(0, 0, rim, at + b, at + wide - b);
  g.lineTo(a0 * Math.cos(at + wide - a), a0 * Math.sin(at + wide - a));
  g.arc(0, 0, a0, at + wide - a, at + a, true); g.closePath();
}
/** a gear of N teeth: its outline, the windows between its arms, and its edges by the way they face. SPOKE from: where windows begin */
const gear = (/** @type {number} */ n) => once('g' + n, () => {
  const p = new Path2D(), pts = root.S88MachineTeeth.outline(n), r = n / 2, inner = r - 3.1, hub = Math.max(2, r * 0.17), WAYS = 28;
  pts.forEach((/** @type {number[]} */ q, /** @type {number} */ i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath();
  const arms = r < 18 ? 5 : 6, holes = new Path2D(), open = inner - hub > 3.2;
  if (open) for (let k = 0; k < arms; ++k) window_(holes, hub, inner, k / arms * TAU, TAU / arms, 1.15 + r * 0.03);
  p.addPath(holes);
  // (the edges, in eight-and-twenty ways to face: a path for each)
  const ways = Array.from({ length: WAYS }, () => new Path2D());
  const seg = (/** @type {number[]} */ a, /** @type {number[]} */ b) => {
    const w = ways[Math.round((Math.atan2(-(b[0] - a[0]), b[1] - a[1]) / TAU + 1) * WAYS) % WAYS];
    w.moveTo(a[0], a[1]); w.lineTo(b[0], b[1]);
  };
  pts.forEach((/** @type {number[]} */ a, /** @type {number} */ i) => seg(a, pts[(i + 1) % pts.length]));
  const rim = (/** @type {number} */ k) => [inner * Math.cos(k / 72 * TAU), inner * Math.sin(k / 72 * TAU)];
  if (open) for (let k = 0; k < 72; ++k) seg(rim(k + 1), rim(k));
  return { p, ways, r, inner, hub, open, arms };
});
/** a gear, turned by A, Z layers up. HOT: where it stands under too much, how much of all there is its teeth carry */
function wheel(/** @type {G} */ g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ n, /** @type {number} */ a, z = 0, m = 'brass', hot = 0, px = 5) {
  const k = gear(n), W = k.ways.length;
  shade(g, x, y, k.r + 0.6, z, 0.5); g.save(); g.translate(x, y);
  // (its thickness, seen past its edge)
  g.save(); g.translate(0.22, 0.34); g.rotate(a); g.fillStyle = lit(m, 0.06); g.fill(k.p, 'evenodd'); g.restore();
  g.rotate(a); g.fillStyle = brushed(g, m, a, z * 0.03); g.fill(k.p, 'evenodd');
  // (each edge by the way it faces, where one is wide enough to be seen)
  if (px > 2.2) {
    g.lineWidth = Math.max(0.16, 0.8 / px);
    k.ways.forEach((/** @type {Path2D} */ p, /** @type {number} */ i) => {
      const c = Math.cos(i / W * TAU + a - LIGHT);
      g.strokeStyle = c > 0 ? rgb(METAL[m][3], 0.12 + 0.88 * c ** 3) : rgb(METAL[m][0], 0.2 + 0.6 * -c); g.stroke(p);
    });
  }
  g.rotate(-a);
  ring(g, 0, 0, k.r - 1.9, 'rgba(0,0,0,.28)', 0.16); ring(g, 0.1, 0.14, k.r - 1.9, rgb(METAL[m][3], 0.35), 0.16);
  if (hot > 0.02) { g.globalAlpha = hot; ring(g, 0, 0, k.r - 0.2, C.hot, 1.5); }
  g.restore(); return k;
}
root.S88MachineMetal = { TAU, LIGHT, C, METAL, clamp, mix, rgb, tone, lit, once, dot, disc, ring, line, bar, brushed, shade, jewel, cap, screw, glow, plateOf, window_, gear, wheel };
})(window);
