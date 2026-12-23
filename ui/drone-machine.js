// THE DRONE LAB AS A MACHINE: the same sound as its panel (ui/drone-lab.js), drawn as an engraved plate and moved by hand.
//   A wheel is a voice. Its size is the ratio (larger is lower), its rim is the wave it sounds, one tooth a cycle, and wheels in
//   mesh turn with one rim speed. Pressed into its neighbour, that voice feeds it (a line of the feedback circle).
//   The disc inside a wheel is its rhythm: it moves on by one hole at each tick, and a peg lifts the felt damper as it passes.
//   The pendulum is the clock: longer is slower. The hanging weight is how long any change takes, the spiral is the note.
//   The sound falls through the plates (the inserts) and the louvres (the filter bank) into the room, where the voices stand
//   or go round you; the room's wall is SPACE, the board in it the delay.
// The light is fixed: a wheel's shading is drawn over it as it turns, never turned with it. Everything is drawn on one canvas;
// what the hand can take is found by place (grasp), and each has a slider of its own for the keyboard (keys).
// Defines window.S88DroneMachine {mount(parent, api), state}.
'use strict';
(function (root) {
const D = root.S88DroneVoices, T = root.S88DroneTunings, TAU = 2 * Math.PI, N = 96;
const PAPER = '#F5EFE1', INK = '43,36,30', TINT = [[58, 94, 172], [186, 62, 48], [52, 128, 88], [112, 72, 148]];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), ink = a => `rgba(${INK},${a})`, tint = (k, a) => `rgba(${TINT[k]},${a})`, mix = (a, b, x) => a + (b - a) * x, ease = x => x * x * (3 - 2 * x);
const calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
/** what the plate remembers between two drawings of the page */
const m = { api: null, box: null, cvs: null, was: 0, soft: new Map(), wheels: [0, 1, 2, 3].map(() => ({ wave: new Float32Array(N), ver: 0, theta: 0, x: 0, y: 0, r: 1 })), beat: 0, run: 0, drag: null, hot: null, sel: 0, wide: null, still: null, keys: [], paths: new Map() };

// ---------------------------------------------------------------- what moves slowly: v goes to where it is told, over `secs`
function slow(id, to, dt, secs) {
  let q = m.soft.get(id); if (!q) m.soft.set(id, q = { v: to, d: 0 }); if (!(dt > 0)) return q.v;
  const w = 6 / Math.max(0.2, secs), x = q.v - to, e = Math.exp(-w * dt), b = q.d + w * x; q.v = to + (x + b * dt) * e; q.d = (q.d - w * b * dt) * e; return q.v;
}

// ---------------------------------------------------------------- where things stand
const WIDE = { W: 1320, H: 800, note: [116, 124, 84], pend: [116, 268, 60, 420], train: [232, 62, 600, 372], tray1: 482, bank: [250, 560, 570, 62], tray2: 672, out: [535, 744], hang: [884, 26, 360], room: [1106, 330, 188] };
const TALL = { W: 560, H: 1290, note: [112, 116, 80], pend: [312, 34, 46, 176], train: [24, 262, 512, 330], tray1: 634, bank: [40, 704, 480, 60], tray2: 806, out: [280, 866], hang: [500, 14, 176], room: [280, 1080, 176] };
const OCT = r => Math.log2(r), SIZE = oct => 100 * Math.pow(2, -0.35 * oct), OCT_OF = r => -Math.log2(r / 100) / 0.35;
const tieOf = (s, k) => s.ties.reduce((a, t) => (t.from === 'v' + k && t.to === 'v' + (k + 1) || t.to === 'v' + k && t.from === 'v' + (k + 1) ? Math.max(a, t.amt) : a), 0);
/** the four in mesh, each at its angle from the one before; one that would lie on an earlier one comes round until it clears */
function train(R, turn, bite) {
  const P = [[0, 0]];
  for (let k = 1; k < 4; ++k) {
    const d = R[k - 1] + R[k] + 3 - bite[k] * 13, p = P[k - 1]; let a = turn[k] * Math.PI / 180, at = null;
    for (let i = 0; i < 60; ++i) { at = [p[0] + d * Math.cos(a), p[1] + d * Math.sin(a)]; if (P.every((q, j) => j === k - 1 || Math.hypot(at[0] - q[0], at[1] - q[1]) > R[j] + R[k] + 16)) break; a *= 0.93; }
    P.push(at);
  }
  return P;
}

// ---------------------------------------------------------------- the engraver's hand
const conic = (g, x, y, lo, hi, rgb = INK) => { const c = g.createConicGradient(-Math.PI * 0.75, x, y), at = (t, a) => c.addColorStop(t, `rgba(${rgb},${a})`); at(0, lo); at(0.09, mix(lo, hi, 0.45)); at(0.24, hi); at(0.36, mix(lo, hi, 0.5)); at(0.48, mix(lo, hi, 0.12)); at(0.6, mix(lo, hi, 0.75)); at(0.76, hi); at(0.92, mix(lo, hi, 0.4)); at(1, lo); return c; };
const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); };
/** turned metal between two radii: a wash, and the lathe's fine lines, both lit from the upper left */
function turned(g, x, y, r0, r1, { wash = 0.3, line = 0.5, step = 2.6 } = {}) {
  g.beginPath(); g.arc(x, y, r1, 0, TAU); if (r0 > 0) g.arc(x, y, r0, 0, TAU, true); g.fillStyle = conic(g, x, y, 0, wash); g.fill();
  g.strokeStyle = conic(g, x, y, line * 0.08, line); g.lineWidth = 0.55; g.beginPath(); for (let r = r0 + step / 2; r < r1; r += step) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.stroke();
}
const shadow = (g, x, y, r, by = 9) => { const c = g.createRadialGradient(x + by, y + by * 1.3, r * 0.82, x + by, y + by * 1.3, r + 10); c.addColorStop(0, ink(0.3)); c.addColorStop(0.55, ink(0.13)); c.addColorStop(1, ink(0)); g.fillStyle = c; circle(g, x + by, y + by * 1.3, r + 10); g.fill(); };
/** a cut through solid matter: ruled at 45 degrees */
function hatch(g, x, y, w, h, step = 4, a = 0.5) { g.strokeStyle = ink(a); g.lineWidth = 0.6; g.beginPath(); for (let i = -h; i < w; i += step) { g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); } g.stroke(); }
function ball(g, x, y, r, k, a = 1) {
  shadow(g, x, y, r * 0.9, r * 0.35); const c = g.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.05, x, y, r * 1.05); c.addColorStop(0, '#FFFDF6'); c.addColorStop(0.35, tint(k, 0.45 * a)); c.addColorStop(0.8, tint(k, 0.95 * a)); c.addColorStop(1, tint(k, 0.8 * a));
  circle(g, x, y, r); g.fillStyle = PAPER; g.fill(); g.fillStyle = c; g.fill(); g.strokeStyle = ink(0.85); g.lineWidth = 0.9; g.stroke();
  g.save(); g.clip(); g.strokeStyle = ink(0.42); g.lineWidth = 0.55; g.beginPath(); for (let i = 0; i < 6; ++i) { g.moveTo(x + r * 2, y); g.arc(x - r * (0.95 - i * 0.02), y - r * (0.95 - i * 0.02), r * (1.72 + i * 0.13), 0, Math.PI / 2); } g.stroke(); g.restore();
}
function words(g, text, x, y, size = 14, align = 'center', a = 0.9, style = 'italic ') { g.font = `${style}${size}px Georgia, 'Times New Roman', serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = ink(a); g.fillText(text, x, y); }
/** a rod or a tube: dark at its edges, light along its upper left */
function tube(g, path, w, cap = 'butt') { g.lineCap = cap; g.lineJoin = 'round'; for (const [q, c] of [[w, ink(0.9)], [w - 1.8, '#A89C84'], [w * 0.72, '#CDC2A9'], [w * 0.4, '#EDE5D0'], [w * 0.14, '#FFFCF2']]) { g.strokeStyle = c; g.lineWidth = Math.max(0.6, q); g.save(); if (q < w * 0.75) g.translate(-w * 0.07, -w * 0.07); g.stroke(path); g.restore(); } g.lineCap = 'butt'; }

/** the paper, and what never moves on it: drawn once for each size */
function sheet(L, k) {
  const key = L.W + 'x' + k.toFixed(3); if (m.still && m.still.key === key) return m.still.cvs;
  const cvs = document.createElement('canvas'); cvs.width = Math.round(L.W * k); cvs.height = Math.round(L.H * k); const g = cvs.getContext('2d'); g.scale(k, k);
  g.fillStyle = PAPER; g.fillRect(0, 0, L.W, L.H); const age = g.createRadialGradient(L.W / 2, L.H / 2, Math.min(L.W, L.H) * 0.3, L.W / 2, L.H / 2, Math.max(L.W, L.H) * 0.62); age.addColorStop(0, 'rgba(255,252,240,.55)'); age.addColorStop(1, 'rgba(176,150,104,.20)'); g.fillStyle = age; g.fillRect(0, 0, L.W, L.H);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < L.W * L.H / 190; ++i) { g.fillStyle = rnd() < 0.5 ? 'rgba(110,86,52,.07)' : 'rgba(255,255,250,.35)'; const w = rnd() * 2.2 + 0.4; g.fillRect(rnd() * L.W, rnd() * L.H, w, 0.7); }
  // the note's spiral: four turns, an octave each, twelve holes round
  const [x, y, r] = L.note; shadow(g, x, y, r, 6); circle(g, x, y, r); g.fillStyle = '#EDE4CD'; g.fill(); turned(g, x, y, 25, r, { wash: 0.3, line: 0.12, step: 2.2 }); g.strokeStyle = ink(0.9); g.lineWidth = 1.2; circle(g, x, y, r); g.stroke();
  for (const [w, c] of [[8, ink(0.6)], [6.8, '#D3C5A4'], [3, 'rgba(255,250,232,.35)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = -2; i <= 47 * 6 + 2; ++i) { const p = spiral(L, i / 6); g[i > -2 ? 'lineTo' : 'moveTo'](p[0], p[1]); } g.stroke(); }
  for (let i = 0; i < 48; ++i) { const p = spiral(L, i), white = !D.NOTES[i % 12].includes('#'); circle(g, p[0], p[1], white ? 1.9 : 1.1); g.fillStyle = ink(white ? 0.8 : 0.5); g.fill(); }
  for (let i = 0; i < 12; ++i) if (!D.NOTES[i].includes('#')) { const a = i / 12 * TAU - Math.PI / 2; words(g, D.NOTES[i], x + (r + 13) * Math.cos(a), y + (r + 13) * Math.sin(a), 13, 'center', 0.75); }
  circle(g, x, y, 24); g.fillStyle = PAPER; g.fill(); g.strokeStyle = ink(0.8); g.lineWidth = 0.9; g.stroke();
  m.still = { key, cvs }; return cvs;
}
const spiral = (L, i) => { const [x, y, r] = L.note, u = i / 12, a = u * TAU - Math.PI / 2, q = mix(33, r - 8, u / 3.92); return [x + q * Math.cos(a), y + q * Math.sin(a)]; };

/** a rim: one tooth is one cycle of the wave */
function rim(k, r, teeth, high) {
  const w = m.wheels[k], key = r.toFixed(1) + '|' + teeth + '|' + w.ver + '|' + high.toFixed(1), was = m.paths.get(k); if (was && was.key === key) return was.path;
  const path = new Path2D(), n = Math.max(12, Math.min(32, Math.round(TAU * r / teeth * 1.6))); for (let i = 0; i < teeth * n; ++i) { const at = (i % n) / n * N, j = at | 0, v = mix(w.wave[j], w.wave[(j + 1) % N], at - j), q = r + v * high, a = i / (teeth * n) * TAU; path[i ? 'lineTo' : 'moveTo'](q * Math.cos(a), q * Math.sin(a)); }
  path.closePath(); m.paths.set(k, { key, path }); return path;
}
function wheel(g, k, s, live) {
  const w = m.wheels[k], v = s.voices[k], { x, y, r } = w, high = w.high, path = rim(k, r, w.teeth, high), on = w.on, inner = w.inner;
  g.save(); g.globalAlpha = 0.35 + 0.65 * on; shadow(g, x, y, r + high * 0.4, 5 + 5 * on); g.translate(x, y); g.rotate(w.theta);
  g.fillStyle = '#F1E9D6'; g.fill(path); g.fillStyle = tint(k, 0.5); g.fill(path); g.rotate(-w.theta);
  // the light, which stays: inside the rim's own outline
  g.save(); g.rotate(w.theta); g.clip(path); g.rotate(-w.theta); turned(g, 0, 0, inner, r + high + 2, { wash: 0.46, line: 0.5, step: 2.1 }); g.lineWidth = 2.2; g.strokeStyle = 'rgba(255,252,238,.75)'; g.translate(1.1, 1.1); g.rotate(w.theta); g.stroke(path); g.restore();
  g.save(); g.rotate(w.theta); g.strokeStyle = ink(0.95); g.lineWidth = m.sel === k ? 1.7 : 1.05; g.lineJoin = 'round'; g.stroke(path); g.restore();
  // the recess, and the disc in it
  circle(g, 0, 0, inner); g.fillStyle = '#C9BD9F'; g.fill(); g.strokeStyle = ink(0.95); g.lineWidth = 1.1; g.stroke();
  const c = g.createRadialGradient(-2, -3, inner * 0.86, -2, -3, inner * 1.04); c.addColorStop(0, ink(0)); c.addColorStop(1, ink(0.5)); circle(g, 0, 0, inner); g.fillStyle = c; g.fill();
  const out = inner - 3, band = w.band, hub = w.hub, arms = r > 74 ? 6 : 5, spin = w.disc;
  g.beginPath(); g.arc(0, 0, out, 0, TAU); const gap = band - 1, low = hub + 6; // (the crossings, cut away)
  if (gap - low > 7) for (let i = 0; i < arms; ++i) { const a = spin + i / arms * TAU, t = 4.4 * Math.max(0.7, r / 110), a0 = a + t / gap, a1 = a + TAU / arms - t / gap, b0 = a + t / low, b1 = a + TAU / arms - t / low; g.moveTo(gap * Math.cos(a1), gap * Math.sin(a1)); g.arc(0, 0, gap, a1, a0, true); if (b1 > b0) g.arc(0, 0, low, b0, b1); else g.lineTo(low * Math.cos((b0 + b1) / 2), low * Math.sin((b0 + b1) / 2)); g.closePath(); }
  g.save(); g.shadowColor = ink(0.45); g.shadowBlur = 3; g.shadowOffsetX = 2; g.shadowOffsetY = 2.6; g.fillStyle = '#EFE6CF'; g.fill('evenodd'); g.restore(); g.strokeStyle = ink(0.85); g.lineWidth = 0.8; g.stroke();
  g.save(); g.clip('evenodd'); turned(g, 0, 0, 0, out, { wash: 0.3, line: 0.36, step: 2.4 }); g.restore();
  // its holes and pegs
  const beats = v.shut > 0.5; for (let i = 0; i < v.holes; ++i) { const a = spin - Math.PI / 2 + i / v.holes * TAU, px = w.ring * Math.cos(a), py = w.ring * Math.sin(a), peg = beats ? v.pegs[i] / 100 : 0, q = w.hole;
    circle(g, px, py, q); g.fillStyle = ink(beats ? 0.62 : 0.3); g.fill(); g.strokeStyle = 'rgba(255,252,238,.8)'; g.lineWidth = 0.8; g.beginPath(); g.arc(px, py, q + 0.3, 0.1, Math.PI * 0.6); g.stroke();
    if (peg > 0.01) { const z = q * (0.75 + 0.55 * peg), d = 1.5 + 2.5 * peg; circle(g, px + d * 0.7, py + d, z); g.fillStyle = ink(0.35); g.fill(); const b = g.createRadialGradient(px - z * 0.4, py - z * 0.4, 0.3, px, py, z); b.addColorStop(0, '#FFF6DC'); b.addColorStop(0.45, '#D9AE5E'); b.addColorStop(1, '#7E5A22'); circle(g, px, py, z); g.fillStyle = b; g.fill(); g.strokeStyle = ink(0.9); g.lineWidth = 0.8; g.stroke(); } }
  // the arbor
  circle(g, 1.6, 2.2, hub); g.fillStyle = ink(0.35); g.fill(); circle(g, 0, 0, hub); g.fillStyle = PAPER; g.fill(); turned(g, 0, 0, hub - 4, hub, { wash: 0.5, line: 0.6, step: 1.6 }); g.strokeStyle = ink(0.95); g.lineWidth = 1; circle(g, 0, 0, hub); g.stroke(); circle(g, 0, 0, hub - 4); g.lineWidth = 0.5; g.stroke(); words(g, String(k + 1), 0, 0.5, hub * 1.05, 'center', 0.95, '');
  g.restore(); words(g, D.ratio(s, v)[0], x + 10, y - r - high - 29, 15, 'left', 0.35 + 0.55 * on);
}
/** the felt over a disc's topmost hole: down on it, or up off a peg */
function damper(g, k, s, live) {
  const w = m.wheels[k], v = s.voices[k], open = live && live.open ? live.open[k] || 0 : 0, shut = w.shut, y = w.y - w.ring - w.hole - 3 - (1 - shut) * 24 - (shut > 0.02 ? open * 9 : 0), x = w.x, wide = 7 + v.fall * 0.13, top = w.y - w.r - w.high - 30; w.felt = [x, y, wide];
  g.save(); g.globalAlpha = 0.4 + 0.6 * w.on; const rod = new Path2D(); rod.moveTo(x, top); rod.lineTo(x, y - 8); tube(g, rod, 4.2);
  g.fillStyle = ink(0.28); g.fillRect(x - wide + 3, y - 4, wide * 2, 10); const c = g.createLinearGradient(x - wide, 0, x + wide, 0); c.addColorStop(0, '#F3EAD5'); c.addColorStop(0.35, '#D8C9A8'); c.addColorStop(1, '#8F7E5C'); g.fillStyle = c; g.fillRect(x - wide, y - 9, wide * 2, 5); g.fillStyle = tint(k, 0.55); g.fillRect(x - wide, y - 4, wide * 2, 6); g.strokeStyle = ink(0.35); g.lineWidth = 0.5; g.beginPath(); for (let i = -wide + 1.5; i < wide; i += 2.2) { g.moveTo(x + i, y - 4); g.lineTo(x + i - 0.8, y + 2); } g.stroke();
  g.strokeStyle = ink(0.95); g.lineWidth = 0.9; g.strokeRect(x - wide, y - 9, wide * 2, 11); circle(g, x, top, 4.5); g.fillStyle = '#EFE6CF'; g.fill(); g.stroke(); g.restore();
}

// ---------------------------------------------------------------- the sound falling: each line is the wave itself
function thread(g, a, b, wave, k, amp, t) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(8, Math.round(len / 1.4)); g.beginPath(); for (let i = 0; i <= n; ++i) { const u = i / n, x = mix(a[0], b[0], ease(u)), y = mix(a[1], b[1], u), at = (((u * len / 21 - t) % 1) + 1) % 1 * N, q = (wave ? wave[at | 0] : Math.sin(at / N * TAU)) * amp * Math.min(1, u * 8, (1 - u) * 8); g[i ? 'lineTo' : 'moveTo'](x + q, y); }
  g.strokeStyle = k >= 0 ? tint(k, 0.85) : ink(0.7); g.lineWidth = 1.15; g.lineJoin = 'round'; g.stroke();
}
function louvres(g, L, s, bank) {
  const [x, y, w, h] = L.bank, n = bank.length, d = w / n; g.fillStyle = ink(0.16); g.fillRect(x + 6, y + 8, w, h); g.fillStyle = '#5E5340'; g.fillRect(x, y, w, h); const back = g.createLinearGradient(0, y, 0, y + h); back.addColorStop(0, ink(0.65)); back.addColorStop(1, ink(0.2)); g.fillStyle = back; g.fillRect(x, y, w, h);
  for (let i = 0; i < n; ++i) { const o = bank[i], cx = x + (i + 0.5) * d, half = Math.max(1.6, d * 0.5 * Math.cos(o * Math.PI / 2 * 0.95)), lit = 1 - o * 0.55; if (o > 0.02) { g.fillStyle = `rgba(255,238,190,${0.22 * o})`; g.fillRect(cx - d / 2, y + 1, d, h - 2); }
    g.fillStyle = ink(0.3 * o); g.fillRect(cx + half, y + 1, Math.min(4, d / 2 - half), h - 2); const c = g.createLinearGradient(cx - half, 0, cx + half, 0); c.addColorStop(0, '#FBF4E2'); c.addColorStop(0.25, '#E2D5B6'); c.addColorStop(1, lit > 0.8 ? '#B7A681' : '#8C7B58'); g.fillStyle = c; g.fillRect(cx - half, y + 1, half * 2, h - 2);
    g.strokeStyle = ink(0.28); g.lineWidth = 0.45; g.beginPath(); for (let q = -half + 2.4; q < half; q += 3.1) { g.moveTo(cx + q, y + 2); g.lineTo(cx + q, y + h - 2); } g.stroke(); g.strokeStyle = ink(0.85); g.lineWidth = 0.8; g.strokeRect(cx - half, y + 1, half * 2, h - 2); }
  for (const q of [y - 7, y + h]) { const r = new Path2D(); r.moveTo(x - 8, q + 3.5); r.lineTo(x + w + 8, q + 3.5); tube(g, r, 7); } words(g, 'low', x - 14, y + h / 2, 13, 'right', 0.7); words(g, 'high', x + w + 14, y + h / 2, 13, 'left', 0.7);
}
/** an insert is a sheet of glass the sound falls through: as wide as its mix */
const plates = (L, s, tray) => { const list = s.inserts.filter(x => D.tray(x.id) === tray), [bx, , bw] = L.bank, n = list.length, y = tray === 1 ? L.tray1 : L.tray2, d = bw / Math.max(1, n + 0.5); return { y, add: [bx + bw - 14, y], list: list.map((x, i) => ({ x, cx: bx + d * (i + 0.5), full: Math.min(150, d - 16), half: Math.max(9, Math.min(150, d - 16) / 2 * mix(0.25, 1, slowly('mix' + x.id, x.mix / 100))), y })) }; };
function glass(g, p) {
  const { cx, y, half } = p, h = 13, lean = 9; g.save(); g.globalAlpha = p.x.on ? 1 : 0.4; g.fillStyle = ink(0.14); g.fillRect(cx - half + 7, y + 9, half * 2, h);
  g.beginPath(); g.moveTo(cx - half, y); g.lineTo(cx - half + lean, y - 9); g.lineTo(cx + half + lean, y - 9); g.lineTo(cx + half, y); g.closePath(); g.fillStyle = 'rgba(222,234,228,.75)'; g.fill(); g.strokeStyle = ink(0.8); g.lineWidth = 0.9; g.stroke();
  const c = g.createLinearGradient(cx - half, 0, cx + half, 0); c.addColorStop(0, 'rgba(150,176,170,.75)'); c.addColorStop(0.3, 'rgba(240,247,242,.8)'); c.addColorStop(0.42, 'rgba(176,198,190,.75)'); c.addColorStop(1, 'rgba(110,138,132,.8)'); g.fillStyle = c; g.fillRect(cx - half, y, half * 2, h); g.strokeRect(cx - half, y, half * 2, h);
  g.beginPath(); g.moveTo(cx + half, y); g.lineTo(cx + half + lean, y - 9); g.lineTo(cx + half + lean, y + h - 9); g.lineTo(cx + half, y + h); g.closePath(); g.fillStyle = 'rgba(92,118,112,.8)'; g.fill(); g.stroke(); words(g, p.x.type.toLowerCase(), cx, y + h + 11, 12.5, 'center', 0.85); g.restore();
}

// ---------------------------------------------------------------- the room, from above
const METRE = (s, R) => (R - 20) / Math.max(1.5, ...s.voices.filter(v => v.orbit).map(v => D.metres(v.size) * (1 + v.stretch / 100)));
function standing(L, s, k, live) { const [x, y] = L.room, v = s.voices[k], R = m.R, p = live && live.place && live.place[k]; if (v.orbit) { const q = p && (p[0] || p[1]) ? p : D.orbitAt(v, D.sweep(v.start / 360, v.stretch / 100)), z = METRE(s, R); return [x + q[0] * z, y - q[1] * z]; } const a = slowly('pan' + k, v.pan) / 100 * 1.35, q = R * (0.5 + 0.09 * k); return [x + q * Math.sin(a), y - q * Math.cos(a)]; }
function room(g, L, s, live) {
  const [x, y] = L.room, R = m.R, wall = 13; shadow(g, x, y, R + wall, 8); circle(g, x, y, R + wall); g.fillStyle = '#EADFC6'; g.fill(); g.save(); g.clip(); hatch(g, x - R - wall, y - R - wall, 2 * (R + wall), 2 * (R + wall), 4.2, 0.6); g.restore(); g.strokeStyle = ink(0.95); g.lineWidth = 1.4; circle(g, x, y, R + wall); g.stroke();
  const f = g.createRadialGradient(x + R * 0.25, y + R * 0.3, R * 0.2, x, y, R); f.addColorStop(0, '#FBF6E9'); f.addColorStop(0.8, '#EFE6D0'); f.addColorStop(1, '#CDBF9F'); circle(g, x, y, R); g.fillStyle = f; g.fill(); g.lineWidth = 1.1; g.stroke();
  g.strokeStyle = ink(0.13); g.lineWidth = 0.6; for (let q = 34; q < R - 6; q += 26) { circle(g, x, y, q); g.stroke(); }
  g.save(); circle(g, x, y, R); g.clip(); g.strokeStyle = ink(0.22); g.lineWidth = 0.5; g.beginPath(); for (let i = 0; i < 90; ++i) { const a = Math.PI + (i / 90) * Math.PI * 1.02 - 0.3, d = 8 + 9 * Math.sin(i / 90 * Math.PI); g.moveTo(x + R * Math.cos(a), y + R * Math.sin(a)); g.lineTo(x + (R - d) * Math.cos(a), y + (R - d) * Math.sin(a)); } g.stroke(); g.restore();
  s.voices.forEach((v, k) => { if (!v.orbit) return; const z = METRE(s, R); g.strokeStyle = tint(k, 0.75); g.lineWidth = 0.9; g.setLineDash([5, 3]); g.beginPath(); for (let i = 0; i <= 72; ++i) { const q = D.orbitAt(v, i / 72 * TAU); g[i ? 'lineTo' : 'moveTo'](x + q[0] * z, y - q[1] * z); } g.stroke(); g.setLineDash([]); const q = D.orbitAt(v, Math.PI), e = [x + q[0] * z, y - q[1] * z]; m.wheels[k].end = e; g.fillStyle = PAPER; g.strokeStyle = tint(k, 1); g.lineWidth = 1.3; g.fillRect(e[0] - 4.5, e[1] - 4.5, 9, 9); g.strokeRect(e[0] - 4.5, e[1] - 4.5, 9, 9); });
  // the board that sends it back: further is later, wider is more of it, and FEEDBACK as the lines behind it
  const far = m.far = mix(34, R - 22, slowly('time', s.delay.div ? 60 : s.delay.time) / 100), half = m.half = 15 + slowly('dmix', s.delay.mix) * 0.72, quiet = s.delay.mix < 0.5; g.save(); circle(g, x, y, R - 1); g.clip(); g.translate(x, y + far); g.globalAlpha = quiet ? 0.5 : 1; g.fillStyle = ink(0.2); g.fillRect(-half + 4, 5, half * 2, 11); const b = g.createLinearGradient(0, 0, 0, 11); b.addColorStop(0, '#E6CFA0'); b.addColorStop(1, '#A98650'); g.fillStyle = b; g.fillRect(-half, 0, half * 2, 11); g.strokeStyle = ink(0.4); g.lineWidth = 0.5; g.beginPath(); for (let i = 2.4; i < 11; i += 2.3) { g.moveTo(-half, i); g.bezierCurveTo(-half * 0.3, i - 1.6, half * 0.3, i + 1.6, half, i); } g.stroke(); g.strokeStyle = ink(0.9); g.lineWidth = 1; g.strokeRect(-half, 0, half * 2, 11);
  if (!quiet) for (let i = 1, a = 0.6; i < 6 && a > 0.05; ++i) { g.strokeStyle = ink(a); g.lineWidth = 0.7; g.beginPath(); g.arc(0, 40, 40 + i * 8, -Math.PI / 2 - half / 70, -Math.PI / 2 + half / 70); g.stroke(); a *= 0.25 + s.delay.feedback / 135; } g.restore();
  // you: a head from above, facing up the page
  g.save(); g.translate(x, y); shadow(g, 0, 0, 13, 3); const skin = g.createRadialGradient(-5, -6, 1, 0, 0, 18); skin.addColorStop(0, '#FFFBEF'); skin.addColorStop(1, '#BBAA87'); g.fillStyle = skin; g.strokeStyle = ink(0.95); g.lineWidth = 1; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(q * 13.4, 1, 2.8, 5, q * 0.25, 0, TAU); g.fill(); g.stroke(); } g.beginPath(); g.moveTo(-4, -14); g.quadraticCurveTo(0, -23, 4, -14); g.fill(); g.stroke(); g.beginPath(); g.ellipse(0, 0, 12.5, 16, 0, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = ink(0.5); g.lineWidth = 0.5; g.beginPath(); for (let i = -9; i <= 9; i += 1.8) { g.moveTo(i * 0.35, -7); g.quadraticCurveTo(i * 1.1, 2, i * 0.8, 13.5 - Math.abs(i) * 0.5); } g.stroke(); g.restore();
  s.voices.forEach((v, k) => { const w = m.wheels[k], p = w.at = standing(L, s, k, live), r = w.big = 6 + slowly('level' + k, v.level) * 0.12, e = live ? clamp(Math.sqrt(live.node[k] || 0), 0, 1) : 0; if (e > 0.02) { g.strokeStyle = tint(k, 0.5 * e); g.lineWidth = 0.8; for (const q of [5, 10, 16]) { circle(g, p[0], p[1], r + q * (0.5 + e)); g.stroke(); } } g.save(); g.globalAlpha = 0.35 + 0.65 * w.on; ball(g, p[0], p[1], r, k); words(g, String(k + 1), p[0], p[1] + 0.5, Math.max(11, r), 'center', 0.95, ''); g.restore(); });
}

// ---------------------------------------------------------------- the clock and the weight
function pendulum(g, L, s) {
  const [x, y, lo, hi] = L.pend, c = s.pulse, per = m.rate, len = m.len = mix(hi, lo, slowly('len', c.div ? D.rateFor(clamp(per, 5, 300)) : c.rate) / 100), swing = m.swing = slowly('swing', c.swing), a = m.run * 0.2 * Math.min(1, 0.45 + len / hi) * Math.cos(Math.PI * m.beat), p = m.bob = [x + len * Math.sin(a), y + len * Math.cos(a)];
  const rod = new Path2D(); rod.moveTo(x, y); rod.lineTo(...p); tube(g, rod, 4); const bar = new Path2D(); bar.moveTo(x - 62, y); bar.lineTo(x + 62, y); tube(g, bar, 7, 'round'); g.strokeStyle = ink(0.6); g.lineWidth = 0.6; g.beginPath(); for (let i = 0; i <= 10; ++i) { g.moveTo(x + i * 5.4, y - 5); g.lineTo(x + i * 5.4, y - (i % 5 ? 8 : 11)); } g.stroke();
  const q = x + swing * 0.54; m.rider = [q, y]; g.beginPath(); g.moveTo(q - 6, y - 7); g.lineTo(q + 6, y - 7); g.lineTo(q + 6, y + 6); g.lineTo(q, y + 12); g.lineTo(q - 6, y + 6); g.closePath(); const b = g.createLinearGradient(q - 6, 0, q + 6, 0); b.addColorStop(0, '#FFF3D2'); b.addColorStop(0.4, '#D9AE5E'); b.addColorStop(1, '#7E5A22'); g.fillStyle = b; g.fill(); g.strokeStyle = ink(0.95); g.lineWidth = 0.9; g.stroke();
  shadow(g, p[0], p[1], 23, 5); circle(g, p[0], p[1], 24); g.fillStyle = '#EBDDB9'; g.fill(); turned(g, p[0], p[1], 0, 24, { wash: 0.42, line: 0.5, step: 2 }); g.strokeStyle = ink(0.95); g.lineWidth = 1.1; circle(g, p[0], p[1], 24); g.stroke(); circle(g, p[0], p[1], 15.5); g.fillStyle = PAPER; g.fill(); g.lineWidth = 0.6; g.stroke(); const n = per < 20 ? per.toFixed(1) : String(Math.round(per)); words(g, n, p[0], p[1] + 0.5, n.length > 3 ? 11.5 : 13.5, 'center', 0.95, ''); if (c.div) words(g, root.S88.LFO_DIVS[c.div] + ' in time', p[0], p[1] + 36, 12.5, 'center', 0.8);
}
function weight(g, L, s) {
  const [x, y, h] = L.hang, u = Math.pow(clamp(s.weight / D.HEAVIEST, 0, 1), 0.25), at = m.low = y + 26 + u * (h - 90), big = 0.8 + 0.35 * u; g.strokeStyle = ink(0.85); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 8); g.lineTo(x, at); g.stroke(); g.strokeStyle = PAPER; g.lineWidth = 0.5; g.setLineDash([2, 2.4]); g.stroke(); g.setLineDash([]);
  g.save(); g.translate(x, at); g.scale(big, big); g.strokeStyle = ink(0.95); g.lineWidth = 1.4; circle(g, 0, 4, 4.5); g.stroke(); const w = new Path2D('M-9 9H9L20 50Q0 56 -20 50Z'); g.save(); g.translate(6, 7); g.fillStyle = ink(0.16); g.fill(w); g.restore(); const c = g.createLinearGradient(-20, 0, 20, 0); c.addColorStop(0, '#8F826A'); c.addColorStop(0.22, '#FBF4E2'); c.addColorStop(0.5, '#C2B496'); c.addColorStop(1, '#5F533F'); g.fillStyle = c; g.fill(w); g.save(); g.clip(w); g.strokeStyle = ink(0.4); g.lineWidth = 0.5; g.beginPath(); for (let i = 1; i < 17; ++i) { g.moveTo(1 + i * 0.5, 9); g.lineTo(1 + i * 1.25, 56); } g.stroke(); g.restore(); g.lineWidth = 1.1; g.stroke(w); g.restore(); words(g, D.span(s.weight).toLowerCase(), x, at + 68 * big, 14, 'center', 0.85);
}

// ---------------------------------------------------------------- one drawing
let clock = 0, heavy = 0; const slowly = (id, to) => slow(id, to, clock, m.drag ? Math.max(0.2, heavy) : Math.max(0.35, heavy));
function draw(t) {
  const api = m.api, cvs = m.cvs; if (!cvs || !cvs.isConnected || !cvs.clientWidth) return; const wide = m.box.clientWidth >= 760, L = m.L = wide ? WIDE : TALL; if (m.wide !== wide) { m.wide = wide; cvs.style.aspectRatio = `${L.W} / ${L.H}`; m.soft.clear(); }
  const dpr = Math.min(2, root.devicePixelRatio || 1), k = cvs.clientWidth * dpr / L.W, W = Math.round(L.W * k), H = Math.round(L.H * k); if (cvs.width !== W || cvs.height !== H) { cvs.width = W; cvs.height = H; } m.scale = cvs.clientWidth / L.W;
  const dt = clamp((t - m.was) / 1000, 0, 0.1), live = api.now(), s = api.shown(), M = root.S88; m.was = t; clock = dt; heavy = live ? api.st().weight : 0; m.run += ((live ? 1 : 0) - m.run) * (1 - Math.exp(-dt / 0.6));
  // the clock: the engine's, and between two of its reports our own
  const c = s.pulse; m.rate = c.div ? api.bpm() / M._internal.LFO_DIV_BEATS[c.div] : D.ticks(slow('rate', c.rate, dt, Math.max(0.2, heavy))); if (live) { m.beat += m.rate / 60 * dt; const off = (live.tick || 0) - m.beat; m.beat += Math.abs(off) > 0.6 ? off : off * 0.12; }
  const late = c.swing / 200, whole = Math.floor(m.beat), when = i => i + (i % 2 ? late : 0), i0 = m.beat < when(whole) ? whole - 1 : whole, step = i0 + ease(clamp(1 - (when(i0 + 1) - m.beat) / 0.42, 0, 1));
  // the wheels: how large, where, and how far round
  const R = [], turn = [], bite = []; s.voices.forEach((v, i) => { const w = m.wheels[i]; R.push(SIZE(slowly('oct' + i, OCT(D.ratio(s, v)[1]) + v.fine / 1200))); turn.push(slow('turn' + i, s.arrange[i], dt, 0.4)); bite.push(i ? slowly('bite' + i, tieOf(s, i) / 100) : 0); w.on = slow('on' + i, D.heard(s, v) ? 1 : 0, dt, Math.max(1.2, heavy)); w.shut = slowly('shut' + i, v.shut / 100);
    const at = (live && live.cube && live.cube[i]) || [v.x / 127, v.y / 127, v.z / 127], key = v.cube + at.map(q => q.toFixed(3)) + M.TABLE_ROM.length; if (w.key !== key) { w.key = key; const raw = Float32Array.from({ length: N }, (_, j) => M.cubeAt(v.cube, at[0] * 127, at[1] * 127, j / N, at[2] * 127)); let mean = 0, top = 0.05; for (const q of raw) mean += q / N; for (const q of raw) top = Math.max(top, Math.abs(q - mean)); w.want = raw.map(q => (q - mean) / top); w.move = true; }
    if (w.move) { let far = 0; const q = w.ver ? 1 - Math.exp(-dt / 0.16) : 1; for (let j = 0; j < N; ++j) { const x = w.want[j] - w.wave[j]; w.wave[j] += x * q; far = Math.max(far, Math.abs(x)); } w.ver++; w.move = far > 0.01; } });
  const P = train(R, turn, bite), [bx, by, bw, bh] = L.train, lo = [0, 1].map(q => Math.min(...P.map((p, i) => p[q] - R[i] - 9))), hi = [0, 1].map(q => Math.max(...P.map((p, i) => p[q] + R[i] + 9))), z = slow('fit', Math.min(1.25, bw / (hi[0] - lo[0]), bh / (hi[1] - lo[1] + 16)), dt, 0.5), ox = bx + bw / 2 - (lo[0] + hi[0]) / 2 * z, oy = by + bh / 2 - (lo[1] + hi[1]) / 2 * z; m.z = z;
  const speed = calm ? 0 : 13 * m.run * dt; let before = null; m.wheels.forEach((w, i) => { w.x = ox + P[i][0] * z; w.y = oy + P[i][1] * z; w.R = R[i]; w.r = R[i] * z; w.high = 5.6 * z; w.teeth = Math.max(7, Math.round(TAU * R[i] / 17));
    if (!before) w.theta = (w.theta + speed / R[i]) % TAU; else { const a = Math.atan2(w.y - before.y, w.x - before.x), u = before.teeth * (a - before.theta) / TAU; w.theta = (a + Math.PI - TAU * (0.5 - u) / w.teeth) % TAU; } before = w;
    const thin = clamp(w.r * 0.1, 6, 11); w.inner = w.r - w.high - thin; w.hole = clamp(w.r * 0.052, 3, 6.5); w.ring = w.inner - w.hole - 6; w.band = w.ring - w.hole - 4; w.hub = clamp(w.r * 0.17, 10, 18); const v = s.voices[i], n = v.holes, d = -(v.shut > 0.5 || w.shut > 0.02 ? step : 0) / n * TAU; w.disc = d; });
  m.R = 112 + slowly('space', s.space) * (L.room[2] - 112) / 100;
  const g = cvs.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(sheet(L, k), 0, 0, W, H); g.setTransform(k, 0, 0, k, 0, 0);
  // the way through: every line of the wiring, as it is
  const one = plates(L, s, 1), two = plates(L, s, 2), [qx, qy, qw, qh] = L.bank, put = new Map(); for (const p of [...one.list, ...two.list]) put.set('i' + p.x.id, p); const tick = calm ? 0 : t / 1000 * 0.9 * m.run, amp = e => 0.7 + 4.4 * clamp(e, 0, 1) * m.run;
  const pipe = new Path2D(); pipe.moveTo(L.out[0], L.out[1] - 6); if (wide) { pipe.lineTo(L.out[0], L.out[1] + 6); pipe.quadraticCurveTo(L.out[0], L.H - 30, L.out[0] + 26, L.H - 30); pipe.lineTo(L.room[0] - 26, L.H - 30); pipe.quadraticCurveTo(L.room[0], L.H - 30, L.room[0], L.H - 58); } pipe.lineTo(L.room[0], L.room[1] + m.R + 10); g.save(); g.translate(6, 8); g.strokeStyle = ink(0.13); g.lineWidth = 16; g.stroke(pipe); g.restore(); tube(g, pipe, 16);
  const into = (id, i) => { if (id === 'bank') return [qx + qw * (i + 1) / 5, qy - 8]; if (id === 'out') return [L.out[0] + (i - 1.5) * 9, L.out[1] - 16]; const p = put.get(id); return p && [p.cx + (i - 1.5) * Math.min(9, p.half / 3), p.y - 5]; };
  for (const w of D.wires(s)) { if (w.amt < 1 || w.from === 'fb' || w.to === 'fb') continue; const i = w.from[0] === 'v' ? +w.from[1] - 1 : -1, f = put.get(w.from), a = i >= 0 ? [m.wheels[i].x, m.wheels[i].y + m.wheels[i].r * 0.5] : w.from === 'bank' ? [qx + qw / 2, qy + qh + 8] : f && [f.cx + f.half * 0.6, f.y + 13], b = i >= 0 && m.drag && m.drag.h.line === i && m.drag.to ? m.drag.to : into(w.to, i < 0 ? 1.5 : i); if (!a || !b) continue; if (i >= 0) m.wheels[i].line = [a, b]; const e = i >= 0 ? m.wheels[i].on * (live ? Math.sqrt(live.node[i] || 0) : 0) : live ? clamp(live.out * 1.6, 0, 1) : 0; g.globalAlpha = (0.3 + 0.7 * w.amt / 100) * (i >= 0 ? 0.25 + 0.75 * m.wheels[i].on : 1); thread(g, a, b, i >= 0 ? m.wheels[i].wave : null, i, amp(e), tick); g.globalAlpha = 1; }
  const [fx, fy] = L.out, cone = new Path2D(`M${fx - 34} ${fy - 24}Q${fx} ${fy - 32} ${fx + 34} ${fy - 24}L${fx + 8} ${fy + 2}H${fx - 8}Z`), sheen = g.createLinearGradient(fx - 34, 0, fx + 34, 0); sheen.addColorStop(0, '#8F826A'); sheen.addColorStop(0.3, '#FBF4E2'); sheen.addColorStop(1, '#6F624B'); g.fillStyle = sheen; g.fill(cone); g.strokeStyle = ink(0.95); g.lineWidth = 1; g.stroke(cone); g.beginPath(); g.ellipse(fx, fy - 25, 34, 5, 0, 0, TAU); g.fillStyle = '#6B5F49'; g.fill(); g.stroke();
  louvres(g, L, s, s.bank.map((v, i) => slowly('bank' + i, v / 100))); for (const p of [...one.list, ...two.list]) glass(g, p); m.plates = [one, two];
  for (const q of [one, two]) { const [ax, ay] = q.add; g.strokeStyle = ink(0.55); g.lineWidth = 0.8; g.setLineDash([3, 3]); g.strokeRect(ax - 15, ay - 5, 30, 18); g.setLineDash([]); words(g, '+', ax, ay + 4, 17, 'center', 0.75, ''); }
  m.wheels.forEach((_, i) => wheel(g, i, s, live)); m.wheels.forEach((_, i) => damper(g, i, s, live)); room(g, L, s, live); pendulum(g, L, s); weight(g, L, s);
  const st = api.st(), n = slow('note', (st.oct - 1) * 12 + st.root, dt, live ? Math.max(0.25, st.glide) : 0.25), p = spiral(L, clamp(n, 0, 47)); shadow(g, p[0], p[1], 5, 2); const b = g.createRadialGradient(p[0] - 2, p[1] - 2.5, 0.4, p[0], p[1], 7); b.addColorStop(0, '#FFF6DC'); b.addColorStop(0.45, '#D9AE5E'); b.addColorStop(1, '#7E5A22'); circle(g, p[0], p[1], 6.5); g.fillStyle = b; g.fill(); g.strokeStyle = ink(0.95); g.lineWidth = 1; g.stroke(); words(g, D.NOTES[st.root] + st.oct, L.note[0], L.note[1] + 0.5, 17, 'center', 0.95, '');
  if (t - (m.told || 0) > 200) { m.told = t; for (const q of m.keys) q.lay(); }
}

// ---------------------------------------------------------------- the hand. grasp: what is under it, as { say, cur, id?, move?, tap?, up? }
const near = (x, y, p, r) => p && Math.hypot(x - p[0], y - p[1]) < r;
const set = (id, v) => { const s = m.api.st(), c = D.control(s, id); if (!c) return; if (id.startsWith('pulse.rate')) s.pulse.div = 0; if (id === 'delay.time') s.delay.div = 0; c.set(c.step >= 1 ? Math.round(v) : v); m.api.push(); };
const read = id => { const c = D.control(m.api.st(), id); return c.show(c.get()); }, NAME = k => 'Voice ' + (k + 1);
const peg = (k, i, v) => { D.peg(m.api.st().voices[k], i, v); m.api.push(); };
const pegsOf = k => { const o = m.api.st().voices[k]; return o.shut < 1 ? 'sounds on, no pegs' : o.pegs.slice(0, o.holes).filter(q => q > 0).length + ' of ' + o.holes + ' holes pegged'; };
/** all of what one thing sends down goes to another */
function fall(s, from, to) { for (const w of s.wires.filter(q => q.from === from && q.to !== 'fb')) D.unwire(s, from, w.to); D.wire(s, from, to, 100); m.api.push(); }
/** a new plate goes in the way of whatever fell straight past its tray */
function through(s, x) { const me = 'i' + x.id, to = D.onward(me), old = D.wires(s).filter(w => w.to === to && w.from !== me && w.from !== 'fb' && (D.tray(x.id) === 2 || w.from !== 'bank')).map(w => [w.from, w.amt]); for (const [from, amt] of old) { D.unwire(s, from, to); D.wire(s, from, me, amt); } if (old.length) D.wire(s, me, to, 100); }
function press(k, amt) { const s = m.api.st(), a = 'v' + k, b = 'v' + (k + 1); if (amt < 1) { D.untie(s, a, b); D.untie(s, b, a); } else D.tie(s, a, b, Math.round(amt)); }
const NOTE = () => { const s = m.api.st(); return { get: () => (s.oct - 1) * 12 + s.root, set: v => { v = clamp(Math.round(v), 0, 47); s.oct = 1 + Math.floor(v / 12); s.root = v % 12; m.api.push(); }, text: () => D.NOTES[s.root] + s.oct }; };
function grasp(x, y, fat = 0) {
  const L = m.L, s = m.api.st(), W = m.wheels; if (!L) return null;
  const [nx, ny, nr] = L.note, [rx, ry] = L.room, dr = Math.hypot(x - rx, y - ry);
  if (Math.hypot(x - nx, y - ny) < nr + 16) { const go = (px, py) => { let best = 0, d = 1e9; for (let i = 0; i < 48; ++i) { const p = spiral(L, i), q = Math.hypot(px - p[0], py - p[1]); if (q < d) { d = q; best = i; } } NOTE().set(best); }; return { cur: 'pointer', say: () => 'The note, ' + NOTE().text() + '. Round the spiral, an octave a turn', move: go, tap: go, abs: true }; }
  if (dr < m.R + 26) {
    for (let k = 3; k >= 0; --k) { const v = s.voices[k], w = W[k]; if (v.orbit && near(x, y, w.end, 11 + fat)) return { sel: k, cur: 'move', say: () => NAME(k) + ', far end of its way round: ' + read('v' + (k + 1) + '.size'), move: (px, py) => { const z = m.drag.scale || (m.drag.scale = METRE(s, m.R)), q = [(px - rx) / z, (ry - py) / z], e = v.stretch / 100; v.size = Math.round(D.sizeOf(Math.hypot(...q) / (1 + e)) * 2) / 2; v.turn = Math.round((Math.atan2(q[0], q[1]) * 180 / Math.PI + 360) % 360); m.api.push(); } };
      if (near(x, y, w.at, w.big + 3)) return { sel: k, cur: 'grab', say: () => NAME(k) + (v.orbit ? ' goes round you, ' + read('v' + (k + 1) + '.period') + ' a turn. Tap to stop it' : ', ' + read('v' + (k + 1) + '.pan') + '. Move it left or right; throw it and it goes round you; its edge is its level'),
        move: (px, py) => { if (v.orbit) return; v.pan = Math.round(clamp(Math.atan2(px - rx, Math.max(1, ry - py)) / 1.35 * 100, -100, 100)); m.api.push(); }, tap: () => { if (v.orbit) { v.orbit = 0; m.api.push(); } },
        flung: (vx, vy) => { const q = [x - rx, ry - y], cross = (m.drag.x - rx) * vy - (m.drag.y - ry) * vx; v.orbit = 1; v.back = cross < 0 ? 1 : 0; v.start = 0; v.turn = Math.round((Math.atan2(q[0], q[1]) * 180 / Math.PI + 180 + 360) % 360); v.period = clamp(Math.round(D.periodOf(clamp(42000 / Math.hypot(vx, vy), 4, 240))), 0, 100); m.api.push(); } };
      if (near(x, y, w.at, w.big + 11 + fat)) { const id = 'v' + (k + 1) + '.level', c = v.level, d0 = Math.hypot(x - w.at[0], y - w.at[1]); return { sel: k, cur: 'nesw-resize', say: () => NAME(k) + ', level ' + read(id), move: (px, py) => set(id, c + (Math.hypot(px - w.at[0], py - w.at[1]) - d0) * 1.6) }; } }
    if (Math.abs(x - rx) < m.half + 12 && Math.abs(y - ry - m.far - 5) < 13 + fat && dr < m.R) { const end = Math.abs(x - rx) > m.half - 9, c = s.delay.mix, x0 = Math.abs(x - rx); return end ? { cur: 'ew-resize', say: () => 'The echo, how much: ' + read('delay.mix'), move: px => set('delay.mix', c + (Math.abs(px - rx) - x0) / 0.72) } : { cur: 'ns-resize', say: () => 'The echo comes ' + read('delay.time') + ' later. Pull an end to hear more of it', move: (_, py) => set('delay.time', clamp((py - ry - 5 - 34) / (m.R - 56), 0, 1) * 100) }; }
    if (dr > m.R - 7) { const c = s.space, span = (L.room[2] - 112) / 100; return { cur: 'nwse-resize', say: () => 'The room, ' + read('space') + '. Pull its wall: larger rings longer', move: (px, py) => set('space', c + (Math.hypot(px - rx, py - ry) - dr) / span) }; }
    return null;
  }
  for (let k = 3; k >= 0; --k) { const w = W[k], v = s.voices[k], id = 'v' + (k + 1), d = Math.hypot(x - w.x, y - w.y), f = w.felt;
    if (f && Math.abs(x - f[0]) < f[2] + 5 + fat && y > f[1] - (v.shut > 1 ? 34 : 22) && y < f[1] + (v.shut > 1 ? 1 : 6)) { const a = v.shut, b = v.fall; let way = ''; return { sel: k, cur: 'move', say: () => NAME(k) + ', damper ' + read(id + '.shut') + ' down, falls in ' + read(id + '.fall') + '. Up or down, or wider', move: (px, py) => { way = way || (Math.abs(px - x) > Math.abs(py - y) ? 'x' : 'y'); if (way === 'y') { if (v.shut < 1 && py > y && !v.pegs.slice(0, v.holes).some(q => q > 0)) v.pegs[0] = 100; set(id + '.shut', a + (py - y) * 2.4); } else set(id + '.fall', b + (px - x) * (x < w.x ? -1 : 1) * 1.4); } }; }
    if (d < w.hub + 3) { const c = v.holes; return { sel: k, cur: 'ns-resize', say: () => NAME(k) + ', ' + v.holes + ' holes. Up or down for more or fewer; tap to ' + (v.mute ? 'start' : 'stop') + ' the wheel', move: (_, py) => { const n = clamp(Math.round(c + (y - py) / 9), 1, D.HOLES); if (n !== v.holes) { v.holes = n; if (v.shut > 0 && !v.pegs.slice(0, n).some(q => q > 0)) v.pegs[0] = 100; m.api.push(); } }, tap: () => { v.mute = v.mute ? 0 : 1; m.api.push(); m.api.voice(k); } }; }
    if (Math.abs(d - w.ring) < w.hole + 5 + fat) { const a = Math.atan2(y - w.y, x - w.x) + Math.PI / 2 - w.disc, q = a / TAU * v.holes, i = ((Math.round(q) % v.holes) + v.holes) % v.holes, off = Math.abs(q - Math.round(q)) / v.holes * TAU * w.ring; if (off < w.hole + 5 + fat) { const c = v.shut < 1 ? 0 : v.pegs[i]; return { sel: k, cur: 'pointer', say: () => NAME(k) + ', hole ' + (i + 1) + ' of ' + v.holes + (v.shut > 0 && v.pegs[i] > 0 ? ': a peg, ' + v.pegs[i] + '% high' : ': empty') + '. ' + (v.shut > 0 ? 'Tap for a peg, pull up for its height' : 'A peg here makes it beat'), tap: () => peg(k, i), move: (_, py) => peg(k, i, (c || 100) + (y - py) * 1.6) }; } }
    if (d < w.r + w.high + 5 + fat && d > w.inner - 2) { const tn = D.tuning(s), c = w.R; return { sel: k, cur: 'nwse-resize', say: () => NAME(k) + ', ' + D.ratio(s, v)[0] + ' of the note, ' + D.noteName(D.pitch(s, v).hz).name + '. Pull the rim: larger is lower', move: (px, py) => { const r = clamp(c + (Math.hypot(px - w.x, py - w.y) - d) / m.z, 45, 170), at = T.nearest(tn, Math.pow(2, OCT_OF(r))); if (at !== v.ratio) { v.ratio = at; m.api.push(); } } }; }
    if (d <= w.inner) { const p = k ? W[k - 1] : null, a0 = p && Math.atan2(w.y - p.y, w.x - p.x), d0 = p && Math.hypot(w.x - p.x, w.y - p.y), c = k ? tieOf(s, k) : 0, dx = w.x - x, dy = w.y - y; return { sel: k, cur: k ? 'grab' : 'default', say: () => NAME(k) + (k ? tieOf(s, k) ? ', pressed into voice ' + k + ' by ' + Math.round(tieOf(s, k)) + '%' : ', in mesh with voice ' + k + '. Swing it round, or press it in and that voice feeds it' : ', ' + pegsOf(k)), move: k ? (px, py) => { const qx = px + dx - p.x, qy = py + dy - p.y; let a = Math.atan2(qy, qx) * 180 / Math.PI, amt = c + (d0 - Math.hypot(qx, qy)) * 2.4; if (Math.abs(amt - c) < 14) amt = c; else amt -= Math.sign(amt - c) * 14; a = clamp(a, -100, 100); s.arrange[k] = Math.round(a); if (Math.round(clamp(amt, 0, 100)) !== Math.round(tieOf(s, k))) press(k, clamp(amt, 0, 100)); m.api.push(); } : null }; } }
  for (let k = 3; k >= 0; --k) { const q = W[k].line; if (!q || y < q[0][1] + 10 || y > q[1][1]) continue; const u = (y - q[0][1]) / (q[1][1] - q[0][1]); if (Math.abs(x - mix(q[0][0], q[1][0], ease(u))) > 9 + fat) continue; return { sel: k, cur: 'grab', say: () => NAME(k) + ' falls here. Drop its line on a plate or on the louvres', line: k, move: (px, py) => { m.drag.to = [px, py]; }, drop: (px, py) => { const p = m.plates.flatMap(z => z.list).find(z => Math.abs(px - z.cx) < z.half + 20 && Math.abs(py - z.y) < 40), to = p ? 'i' + p.x.id : px > L.bank[0] && px < L.bank[0] + L.bank[2] && Math.abs(py - L.bank[1] - 30) < 50 ? 'bank' : ''; if (to) fall(s, 'v' + (k + 1), to); } }; }
  if (near(x, y, m.rider, 15 + fat)) { const c = s.pulse.swing; return { cur: 'ew-resize', say: () => 'Swing, ' + read('pulse.swing') + ': every second tick comes late', move: px => set('pulse.swing', c + (px - x) / 0.54) }; }
  if (near(x, y, m.bob, 32 + fat)) { const len = m.len, [, , lo, hi] = L.pend; return { cur: 'ns-resize', say: () => (s.pulse.div ? 'The pulse keeps the song\'s time, ' + root.S88.LFO_DIVS[s.pulse.div] + '. Tap to free it' : 'The pulse, ' + read('pulse.rate') + '. Pull down for slower; tap to keep the song\'s time'), move: (_, py) => set('pulse.rate', clamp((hi - len - (py - y)) / (hi - lo), 0, 1) * 100), tap: () => { s.pulse.div = s.pulse.div ? 0 : 9; m.api.push(); } }; }
  const [hx, hy, hh] = L.hang; if (Math.abs(x - hx) < 34 && y < m.low + 80) { const c = m.low; return { cur: 'ns-resize', say: () => (s.weight ? 'The weight: any change takes ' + D.span(s.weight).toLowerCase() : 'The weight: pull it down and every change takes longer'), move: (_, py) => { const u = clamp((c + py - y - hy - 26) / (hh - 90), 0, 1), v = D.HEAVIEST * Math.pow(u, 4); s.weight = v < 0.05 ? 0 : v < 10 ? Math.round(v * 10) / 10 : Math.round(v); m.api.push(); } }; }
  const [bx, by, bw, bh] = L.bank; if (x > bx - 4 && x < bx + bw + 4 && y > by - 10 && y < by + bh + 12) { const n = s.bank.length, at = px => clamp(Math.floor((px - bx) / bw * n), 0, n - 1), i0 = at(x), c = s.bank[i0]; let i = i0, way = ''; return { cur: 'ns-resize', say: () => 'Louvre at ' + D.bandName(i, true).toLowerCase().replace('hz', 'Hz') + ', ' + Math.round(s.bank[i]) + '% open. Up opens it; across sets its neighbours', move: (px, py) => { way = way || (Math.abs(px - x) > 14 ? 'x' : ''); const v = clamp(Math.round(c + (y - py) * 1.3), 0, 100); i = way ? at(px) : i0; s.bank[i] = v; m.api.push(); } }; }
  for (const q of m.plates || []) { const tray = q === m.plates[0] ? 1 : 2; if (near(x, y, [q.add[0], q.add[1] + 4], 17 + fat)) return { cur: 'pointer', say: () => 'Add a plate the sound falls through', tap: () => m.api.add(tray, x * m.scale, y * m.scale) };
    for (const p of q.list) if (Math.abs(x - p.cx) < p.half + 12 && Math.abs(y - p.y - 4) < 17 + fat) { const o = p.x, c = o.mix, x0 = Math.abs(x - p.cx); return { cur: 'ew-resize', say: () => o.type[0] + o.type.slice(1).toLowerCase() + ', ' + (o.on ? Math.round(o.mix) + '%' : 'off') + '. Pull it wider for more; tap to take it ' + (o.on ? 'out' : 'in'), move: px => { o.mix = clamp(Math.round(c + (Math.abs(px - p.cx) - x0) / (p.full / 2) * 133), 0, 100); m.api.push(); }, tap: () => { o.on = o.on ? 0 : 1; m.api.push(); } }; } }
  return null;
}
const say = text => { if (m.said && m.said.textContent !== text) m.said.textContent = text; };
const REST = 'Take hold of anything. A rim sets the pitch, a hole takes a peg, a plate grows wider.';
const pt = e => { const r = m.cvs.getBoundingClientRect(); return [(e.clientX - r.left) / m.scale, (e.clientY - r.top) / m.scale]; };
function hands(cvs) {
  const fat = e => (e.pointerType === 'touch' ? 6 / Math.max(0.5, m.scale) : 0);
  cvs.addEventListener('pointerdown', e => { if (e.button) return; const [x, y] = pt(e), h = grasp(x, y, fat(e)); if (!h) return; e.preventDefault(); cvs.setPointerCapture(e.pointerId); if (h.sel != null && h.sel !== m.sel) { m.sel = h.sel; m.pick = true; } m.drag = { h, x, y, past: [[e.timeStamp, x, y]] }; if (h.abs) h.move(x, y); say(h.say()); cvs.style.cursor = h.cur === 'grab' ? 'grabbing' : h.cur; });
  cvs.addEventListener('pointermove', e => { const [x, y] = pt(e), d = m.drag; if (!d) { const h = grasp(x, y, 0); cvs.style.cursor = h ? h.cur : 'default'; say(h ? h.say() : REST); return; } d.past.push([e.timeStamp, x, y]); if (d.past.length > 12) d.past.shift(); if (!d.on && Math.hypot(x - d.x, y - d.y) < 4) return; d.on = true; if (d.h.move) d.h.move(x, y); say(d.h.say()); });
  cvs.addEventListener('touchstart', e => { const q = e.touches[0], r = cvs.getBoundingClientRect(); if (e.touches.length === 1 && grasp((q.clientX - r.left) / m.scale, (q.clientY - r.top) / m.scale, fat({ pointerType: 'touch' }))) e.preventDefault(); }, { passive: false }); // (a part taken hold of moves; the paper between scrolls the page)
  const up = e => { const d = m.drag; if (!d) return; if (e.type === 'pointerup') { if (!d.on) { if (d.h.tap && !d.h.abs) d.h.tap(d.x, d.y); } else if (d.h.drop) d.h.drop(...pt(e)); else if (d.h.flung) { const b = d.past[d.past.length - 1], a = d.past.find(q => b[0] - q[0] < 110), t = (b[0] - a[0]) / 1000; if (t > 0.012 && e.timeStamp - b[0] < 70) { const vx = (b[1] - a[1]) / t, vy = (b[2] - a[2]) / t; if (Math.hypot(vx, vy) > 420) d.h.flung(vx, vy); } } say(d.h.say()); } m.drag = null; if (m.pick) { m.pick = false; m.api.voice(m.sel); } };
  cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up); cvs.addEventListener('pointerleave', () => { if (!m.drag) say(REST); });
}
/** the same by keyboard: a slider for each part, where it stands */
function keys(over) {
  m.keys = []; const add = (name, at, c, extra) => { const e = document.createElement('div'); e.className = 'dm-key'; e.tabIndex = 0; e.setAttribute('role', extra ? 'group' : 'slider'); e.setAttribute('aria-label', name); e.dataset.part = name; over.append(e);
    const lay = () => { const p = at(); if (p && m.L) { e.style.left = p[0] / m.L.W * 100 + '%'; e.style.top = p[1] / m.L.H * 100 + '%'; } const q = c(); if (!extra) { e.setAttribute('aria-valuemin', q.lo); e.setAttribute('aria-valuemax', q.hi); e.setAttribute('aria-valuenow', Math.round(q.get() * 100) / 100); } e.setAttribute(extra ? 'aria-description' : 'aria-valuetext', q.text()); }; m.keys.push({ lay });
    e.addEventListener('focus', () => say(name + ', ' + c().text())); e.addEventListener('keydown', ev => { const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key], go = ev.key === 'Enter' || ev.key === ' '; if (!by && !(go && c().press)) return; ev.preventDefault(); ev.stopPropagation(); const q = c(); if (by) q.set(clamp(q.get() + by * (q.step || 1), q.lo, q.hi)); else q.press(); lay(); say(name + ', ' + c().text()); }); };
  const ctl = (id, name, at) => add(name, at, () => { const c = D.control(m.api.st(), id); return { lo: c.lo, hi: c.hi, step: c.step, get: c.get, set: v => set(id, v), text: () => c.show(c.get()) }; });
  add('Note', () => m.L && m.L.note, () => ({ lo: 0, hi: 47, ...NOTE() })); ctl('pulse.rate', 'Tempo of the pulse', () => m.bob); ctl('pulse.swing', 'Swing', () => m.rider);
  add('Weight', () => m.L && [m.L.hang[0], m.low + 30], () => { const s = m.api.st(); return { lo: 0, hi: 100, get: () => 100 * Math.pow(s.weight / D.HEAVIEST, 0.25), set: v => { const q = D.HEAVIEST * Math.pow(v / 100, 4); s.weight = q < 0.05 ? 0 : q < 10 ? Math.round(q * 10) / 10 : Math.round(q); m.api.push(); }, step: 2, text: () => D.span(s.weight) }; });
  for (let k = 0; k < 4; ++k) { const w = m.wheels[k], id = 'v' + (k + 1), n = NAME(k); let hole = 0; ctl(id + '.ratio', n + ', wheel', () => [w.x + w.r, w.y]); ctl(id + '.holes', n + ', holes', () => [w.x, w.y]);
    add(n + ', pegs', () => [w.x - w.ring, w.y], () => { const v = m.api.st().voices[k]; hole = Math.min(hole, v.holes - 1); return { lo: 0, hi: v.holes - 1, get: () => hole, set: q => { hole = q; }, press: () => peg(k, hole), text: () => 'hole ' + (hole + 1) + (v.shut > 0 && v.pegs[hole] > 0 ? ', a peg' : ', empty') + '. Arrows choose, Enter puts a peg in or takes it out' }; }, true);
    ctl(id + '.shut', n + ', damper', () => w.felt); ctl(id + '.fall', n + ', how it falls', () => w.felt); ctl(id + '.level', n + ', level', () => w.at); ctl(id + '.pan', n + ', left to right', () => w.at); }
  ctl('space', 'The room', () => m.L && [m.L.room[0] + m.R, m.L.room[1]]); ctl('delay.time', 'The echo, how late', () => m.L && [m.L.room[0], m.L.room[1] + m.far]); ctl('delay.mix', 'The echo, how much', () => m.L && [m.L.room[0] + m.half, m.L.room[1] + m.far]);
}
/** api: { st(), shown() (on its way, during a move), now() (what the engine says), push(), bpm(), voice(k) (its card), add(tray, x, y) } */
function mount(parent, api) {
  m.api = api; m.drag = null; if (!m.box) { const box = m.box = document.createElement('div'); box.className = 'dm'; const cvs = m.cvs = document.createElement('canvas'); cvs.className = 'dm-plate'; cvs.setAttribute('role', 'img'); cvs.setAttribute('aria-label', 'The drone as a machine'); const over = document.createElement('div'); over.className = 'dm-keys'; const said = m.said = document.createElement('p'); said.className = 'dm-say'; said.setAttribute('role', 'status'); said.textContent = REST; const frame = document.createElement('div'); frame.className = 'dm-frame'; frame.append(cvs, over); box.append(said, frame); keys(over); hands(cvs); }
  parent.append(m.box); return draw;
}
root.S88DroneMachine = { mount, through, state: m };
})(typeof window !== 'undefined' ? window : globalThis);
