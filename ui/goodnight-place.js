// The place of A very long goodnight (docs/GOODNIGHT.md): one small hill with a door in each end, the meadow before it, and
// what stands about: the wheels, the washing line and its pegs, the loudspeaker on its pram, the microphone on its stick.
// Two scales. Along the hill, centimetres are made to fit the width; everything that stands is in units of the figures, so
// that on a narrow screen the hill is squeezed and not the rabbits. Depth is squashed: what comes nearer never leaves the page.
//   const L = S88GoodnightPlace.layout(w, h)      L.x(cm), L.y(z), L.cm(x), L.z(y), L.hill(cm) -> y of the turf, L.u, ...
//   .background(pen, L, look)                     all that keeps still: made once, kept by the caller
//   .door .wheel .peg .pram .mic .basket .clock   what moves, each in units about its own foot
// Defines window.S88GoodnightPlace.
(function (root) {
'use strict';
const I = root.S88GoodnightInk, { C, INK, TAU, clamp, mix, hash, wob, blend, smooth } = I;
const HILL = 150, DOOR = 97, DW = 21, DH = 67; // cm to each end, cm to each door; half a door and its height in units
const NEAR = 80;

function layout(w, h) {
  const u = Math.max(0.3, Math.min(h / 300, w / 325)), slack = Math.max(0, h - 300 * u), fore = 62 * u + slack * 0.36, base = h - fore;
  const k = Math.min((w / 2 - 36 * u) / 160, 1.62 * u), tall = 126 * u + slack * 0.08, edge = (w / 2 - 27 * u) / k;
  const L = {
    w, h, u, base, k, tall, edge, mid: w / 2,
    x: cm => w / 2 + clamp(cm, -edge, edge) * k,
    cm: x => clamp((x - w / 2) / k, -edge, edge),
    y: z => { const q = Math.max(0, z) / (Math.max(0, z) + NEAR); return base + 6 * u + (fore - 13 * u) * q; },
    z: y => { const q = clamp((y - base - 6 * u) / (fore - 13 * u), 0, 0.85); return Math.round(NEAR * q / (1 - q)); },
    /** the turf's height: steep at its ends, as there has to be room for a door */
    hill: cm => { const a = Math.min(1, Math.abs(cm) / HILL); return base - tall * (1 - a ** 2.5) ** 0.62 - (a < 1 ? wob(cm / 21, 3) * 1.6 * u * (1 - a) : 0); },
  };
  return L;
}

// ---------------------------------------------------------------- the hour
/** the sky through the night. Never so dark that ink cannot be read on it: minutes past eight, above, below, how much night */
const HOURS = [
  [0, '#a8cbc8', '#f7dfb8', 0], [70, '#a3c0c6', '#f3c7a2', 0.15], [150, '#93adbd', '#c3c1c0', 0.75], [230, '#8ba5b8', '#a9b9c1', 1],
  [430, '#8ba5b8', '#a9b9c1', 1], [495, '#9dbac3', '#e9cdb2', 0.5], [540, '#b4d2cd', '#fbdc9a', 0],
];
function hour(m) {
  let i = 0; while (i < HOURS.length - 2 && m > HOURS[i + 1][0]) ++i;
  const a = HOURS[i], b = HOURS[i + 1], t = clamp((m - a[0]) / (b[0] - a[0]));
  return { top: blend(a[1], b[1], t), low: blend(a[2], b[2], t), dark: mix(a[3], b[3], t) };
}

// ---------------------------------------------------------------- what keeps still
/** a tint: dots on a slanted grid, as large as much(x, y) says, 0 none to 1 almost solid */
function tint(pen, x0, y0, x1, y1, step, color, much) {
  const { g } = pen, full = Math.PI / 4; g.fillStyle = color; // (squares standing on a corner: at this size they are dots, and cost a tenth)
  for (let r = 0, y = y0; y < y1 + step; y += step / 2, ++r) {
    g.beginPath(); // (a row at a time: one path of thirty thousand takes a second to fill)
    for (let x = x0 + (r % 2) * step / 2; x < x1 + step; x += step) {
      const k = much(x, y); if (k <= 0.03) continue; const d = Math.sqrt(k) * step * 0.52 / Math.sqrt(full) * 0.99;
      g.moveTo(x + d, y); g.lineTo(x, y + d); g.lineTo(x - d, y); g.lineTo(x, y - d);
    }
    g.fill();
  }
}
function background(pen, L, o) {
  const { g } = pen, { w, h, u, base } = L, sky = hour(o.clock), night = c => blend(c, '#5d7488', sky.dark * 0.34);
  // the sky: one flat ink on cream paper, thinned towards the hills into dots, as a printer had to
  const step = Math.max(4, 2.9 * u), paper = blend(sky.low, C.cream, 0.25);
  g.fillStyle = sky.top; g.fillRect(0, 0, w, h);
  tint(pen, 0, 0, w, base + 4 * u, step, paper, (x, y) => clamp((y / base - 0.3) / 0.62) ** 1.25 * 1.12);
  if (sky.dark > 0.4) for (let i = 0; i < 26; ++i) {
    const x = hash(i, 5) * w, y = hash(i, 9) * base * 0.62, r = (0.5 + hash(i, 2) * 0.7) * u;
    g.globalAlpha = (sky.dark - 0.4) * 1.5; pen.dot(x, y, r, r, C.cream); g.globalAlpha = 1;
  }
  // the moon comes up on one side and goes down on the other. In between it is overhead, out of the way of the words
  const m = (o.clock - 45) / 430;
  if (m > 0 && m < 1) {
    const x = w / 2 - Math.cos(m * Math.PI) * w * 0.4, y = base - 40 * u - Math.sin(m * Math.PI) * base, r = 11 * u;
    if (y > -r * 2) { pen.oval(x, y, r, r, '#fdf1cb', { line: 1.4 * u, off: 1 * u, n: 14 }); pen.hatch([[x + r * 0.2, y - r * 0.5, x + r * 0.5, y - r * 0.1], [x - r * 0.4, y + r * 0.2, x - r * 0.1, y + r * 0.5]], 0.8 * u, '#cdb98a'); }
  }
  const cloud = (x, y, k, c) => { const p = [[-30, 5], [-26, -3], [-14, -5], [-8, -13], [6, -13], [12, -6], [24, -7], [32, 0], [30, 5]].map(q => [x + q[0] * k, y + q[1] * k]); pen.shape(p, c, { line: 0, off: 0, per: 6 }); };
  const cc = blend(C.cream, sky.top, 0.12 + sky.dark * 0.35);
  cloud(w * 0.11, base * 0.2, 0.9 * u, cc); cloud(w * 0.9, base * 0.33, 0.75 * u, cc); if (w > h * 1.5) cloud(w * 0.27, base * 0.42, 0.5 * u, cc);
  // the empty countryside
  const ridge = (y, a, seed, c, line) => { const p = []; for (let i = 0; i <= 30; ++i) p.push([w * i / 30, y - a * (1 + wob(i / 4.2, seed)) * 0.5]); pen.fill([...p, [w, h], [0, h]], night(c)); pen.line(p, line * u, { seed, raw: true, ink: blend(INK, c, 0.45) }); return x => { const t = clamp(x / w) * 30, i = Math.min(29, Math.floor(t)); return mix(p[i][1], p[i + 1][1], t - i); }; };
  const r1 = ridge(base - 20 * u, 26 * u, 12, '#b9c6a2', 0.7), r2 = ridge(base - 6 * u, 17 * u, 31, '#a9ba83', 0.8);
  const tree = (x, y, k, c) => { pen.line([[x, y + 1], [x, y - 7 * k]], 1.5 * k, { raw: true }); pen.oval(x, y - 11 * k, 5.4 * k, 6.4 * k, night(c), { line: 0.9 * k, off: 0.5 * k, n: 8 }); };
  for (let i = 0; i < 9; ++i) { const x = (0.02 + i * 0.115 + hash(i, 3) * 0.05) * w; if (Math.abs(x - w / 2) < HILL * L.k * 0.86) continue; tree(x, r1(x) + 1.5 * u, (0.55 + hash(i, 8) * 0.35) * u, i % 3 ? '#7f9a5f' : '#98a34f'); }
  // somebody else lives here, and has to be up as well
  const hx = w * (w > h * 1.3 ? 0.03 : 0.955), hy = r2(hx) + 2 * u; L.cottage = [hx, hy];
  pen.shape([[hx - 9 * u, hy], [hx - 9 * u, hy - 8 * u], [hx + 9 * u, hy - 8 * u], [hx + 9 * u, hy]], night(C.cream), { raw: true, line: 0.9 * u, off: 0 });
  pen.shape([[hx - 11 * u, hy - 8 * u], [hx - 6 * u, hy - 14 * u], [hx + 6 * u, hy - 14 * u], [hx + 11 * u, hy - 8 * u]], night(C.rust), { raw: true, line: 0.9 * u, off: 0.4 * u });

  // the meadow
  const near = night('#b3be7c'), lawn = []; for (let i = 0; i <= 24; ++i) lawn.push([w * i / 24, base + (wob(i / 3, 8) * 1.6 - 1) * u]);
  pen.fill([...lawn, [w, h], [0, h]], near); pen.line(lawn, 0.9 * u, { raw: true, ink: blend(INK, near, 0.4) });
  tint(pen, 0, base + 8 * u, w, h, step, night('#a2b069'), (x, y) => clamp((y - base) / (h - base)) ** 2 * 0.75);
  // the hill
  const turf = [], n = 60; for (let i = 0; i <= n; ++i) { const cm = -HILL + 2 * HILL * i / n; turf.push([L.x(cm), L.hill(cm)]); }
  const green = night('#8ea54c'), foot = [[L.x(HILL * 0.6), base + 5 * u], [L.mid, base + 7 * u], [L.x(-HILL * 0.6), base + 5 * u]], hillside = [...turf, ...foot];
  pen.fill(hillside.map(q => [q[0] + 1.2 * u, q[1] - 0.6 * u]), green);
  pen.inside(hillside, () => {
    // (the light comes from the left, where the sun went down)
    const dim = night('#74903f'), left = L.x(-HILL), wide = L.x(HILL) - left;
    tint(pen, left, base - L.tall, L.x(HILL), base + 8 * u, step, dim, (x, y) => clamp((x - left) / wide * 1.25 - 0.42) * 0.62 + clamp((y - base + 26 * u) / (34 * u)) * 0.22);
    // its shade, a second ink laid over the first in strokes
    for (let i = 0; i < 90; ++i) {
      const a = hash(i, 21) * 2 - 1, cm = a * HILL, top = L.hill(cm), y = mix(top, base + 4 * u, 0.12 + hash(i, 22) * 0.85), l = (4 + hash(i, 23) * 6) * u, d = a * 3 * u;
      pen.line([[L.x(cm), y], [L.x(cm) + d * 0.4 + u, y - l * 0.5], [L.x(cm) + d, y - l]], (0.7 + hash(i, 24) * 0.6) * u, { ink: night(i % 3 ? '#6f8a3d' : '#a9bb62'), seed: i });
    }
  });
  pen.line(turf, 2 * u, { raw: true, seed: 6 });
  for (let i = 0; i < 40; ++i) { const cm = (hash(i, 41) * 2 - 1) * HILL * 0.97, x = L.x(cm), y = L.hill(cm) + 0.6 * u, l = (2.4 + hash(i, 42) * 2.6) * u, a = cm / HILL * 0.7; pen.line([[x, y], [x + Math.sin(a) * l, y - Math.cos(a) * l]], 0.8 * u, { seed: i }); }
  // the chimney they share
  const cx = L.x(19), cy = L.hill(19) + 3 * u; L.chimney = [cx, cy - 25 * u];
  pen.shape([[-7, 0], [-6.5, -19], [6.5, -19], [7, 1]].map(q => [cx + q[0] * u, cy + q[1] * u]), night('#c4573a'), { raw: true, line: 1.6 * u, off: 0.7 * u });
  pen.hatch([[-5, -5, -1, -5], [1, -9, 5, -9], [-4, -13, 1, -13], [2, -4, 5, -4]].map(q => [cx + q[0] * u, cy + q[1] * u, cx + q[2] * u, cy + q[3] * u]), 0.8 * u);
  pen.shape([[-8.5, -18.5], [-8.5, -21.5], [8.5, -21.5], [8.5, -18.5]].map(q => [cx + q[0] * u, cy + q[1] * u]), night('#c4573a'), { raw: true, line: 1.3 * u, off: 0.5 * u });
  for (const e of [-3.8, 3.8]) pen.shape([[e - 2.6, -21.5], [e - 2, -26], [e + 2, -26], [e + 2.6, -21.5]].map(q => [cx + q[0] * u, cy + q[1] * u]), night(C.wood), { raw: true, line: 1.2 * u, off: 0.4 * u });
  // the way they walk: grass, then thin grass, then earth
  if (o.path > 0) for (const e of [-1, 1]) {
    const a = [L.x(e * DOOR), base + 5 * u], b = [L.x(e * 146), L.y(4) + 2 * u], c = [L.x(e * 52), L.y(46)], worn = clamp(o.path), far = clamp(o.path * 1.4 - 0.4);
    const track = (p, q, amount, seed) => {
      if (amount <= 0) return; const d = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.ceil(d / (3 * u)), T = Array.from({ length: m + 1 }, (_, i) => { const t = i / m; return [mix(p[0], q[0], t), mix(p[1], q[1], t) + Math.sin(t * Math.PI) * 4 * u + wob(i / 3, seed) * u]; });
      for (let i = 0; i <= m; ++i) if (hash(i, seed) < 0.35 + amount * 0.75) pen.fill(I.oval(T[i][0], T[i][1], (3 + 3.4 * amount * hash(i, 7)) * u, (0.9 + 1.7 * amount) * u, 0, 8), night(blend('#b3be7c', '#dcbf8c', 0.45 + amount * 0.55)));
      if (amount > 0.5) pen.hatch(T.filter((_, i) => i % 4 === 1).map(q => [q[0] - 1.5 * u, q[1] + 1.4 * u, q[0] + 1.5 * u, q[1] + 1.2 * u]), 0.6 * u, night(C.bark));
    };
    track(a, b, worn, 3 + e); track(a, c, far, 13 + e);
  }
  for (let i = 0; i < 34; ++i) {
    const x = hash(i, 61) * w, y = mix(base + 12 * u, h - 3 * u, hash(i, 62)), l = (3 + hash(i, 63) * 3.4) * u;
    pen.hatch([[x, y, x - 1.6 * u, y - l], [x + 1.5 * u, y, x + 1.8 * u, y - l * 1.25], [x + 3 * u, y, x + 5 * u, y - l * 0.9]], 0.9 * u, night(i % 4 ? '#7d9047' : '#63793a'));
    if (i % 5 === 0) { pen.dot(x + 9 * u, y - 2 * u, 1.5 * u, 1.3 * u, night(C.cream)); pen.dot(x + 9 * u, y - 2 * u, 0.6 * u, 0.6 * u, C.gold); }
  }
  // the paving stone she put down, so that he would at least be standing on something
  if (o.stone != null) {
    const x = L.x(o.stone), y = L.y(38); pen.shape([[-17, 0], [-13, -4.6], [2, -5.6], [15, -4.4], [18, 0.4], [12, 4.2], [-4, 5], [-15, 3.4]].map(q => [x + q[0] * u, y + q[1] * u]), night('#c9c2b2'), { line: 1.6 * u, per: 4, off: 0.7 * u });
    pen.hatch([[-8, -1, -3, 1], [4, -2, 9, 0], [-1, 2, 5, 2.4]].map(q => [x + q[0] * u, y + q[1] * u, x + q[2] * u, y + q[3] * u]), 0.7 * u);
  }
  for (const e of [-1, 1]) { g.save(); g.translate(L.x(e * DOOR), base + 4 * u); g.scale(u * e, u); frame(pen, night); g.restore(); }
  g.save(); g.translate(L.x(-16), L.hill(-16) + 35 * u); g.scale(u, u); pane(pen, night, sky.dark); g.restore();
  // the paper's grain, over all of it
  g.globalAlpha = 0.07; const count = Math.min(9000, w * h / 40);
  for (let i = 0; i < count; ++i) { g.fillStyle = i % 2 ? '#fff' : '#3a2a1c'; const r = 0.6 + hash(i, 73) * 0.9; g.fillRect(hash(i, 71) * w, hash(i, 72) * h, r, r); }
  g.globalAlpha = 1;
}

// ---------------------------------------------------------------- a door. Drawn as Bert's: its hinge on the right
const arch = (w, h, x = 0) => { const p = [[x - w, 0], [x - w, -h + w]]; for (let i = 1; i < 10; ++i) { const a = Math.PI * (1 - i / 10); p.push([x + Math.cos(a) * w, -h + w - Math.sin(a) * w]); } p.push([x + w, -h + w], [x + w, 0]); return p; };
function frame(pen, night) {
  pen.shape(arch(DW + 4.6, DH + 4.6), night('#d9cdb4'), { raw: true, line: 1.7 });
  for (let i = 0; i < 9; ++i) { const a = Math.PI * i / 8, c = Math.cos(a), s = Math.sin(a), y = -DH + DW; pen.line([[c * DW, y - s * DW], [c * (DW + 4.4), y - s * (DW + 4.4)]], 0.9, { raw: true }); }
  for (const x of [-1, 1]) for (const y of [-12, -25, -38]) pen.line([[x * DW, y], [x * (DW + 4.4), y]], 0.9, { raw: true });
  // indoors: a warm wall, and the stairs up to bed
  const hall = arch(DW, DH); pen.fill(hall, '#e9b45c');
  pen.inside(hall, () => {
    pen.fill([[-30, 0], [30, 0], [30, -4], [-30, -4]], C.bark);
    const st = []; for (let i = 0; i < 7; ++i) st.push([-6 + i * 5, -4 - i * 7], [-6 + i * 5, -11 - i * 7]); pen.fill([...st, [40, -53], [40, -4]], '#b9733f'); pen.line(st, 1.1, { raw: true });
    pen.line([[-8, -27], [22, -69]], 1.8, { raw: true }); for (let i = 0; i < 5; ++i) pen.line([[-6 + i * 5, -11 - i * 7], [-6 + i * 5, -30 - i * 7]], 0.8, { raw: true });
  });
  pen.brush(hall, 1.5, { closed: true });
  pen.shape([[-DW - 7, 0], [-DW - 5, -3.6], [DW + 5, -3.6], [DW + 7, 0], [DW + 6, 3], [-DW - 6, 3]], night('#cfc3aa'), { raw: true, line: 1.5 });
}
/** where its free edge is */
const edge = open => DW - 2 * DW * Math.cos(open * Math.PI * 0.74);
/** the leaf, 0 shut to 1 right back. knock: how far the knocker is up */
function door(pen, open, o = {}) {
  const a = open * Math.PI * 0.74, cos = Math.cos(a), sin = Math.sin(a), k = 0.1 * sin;
  const P = (x, y) => [DW - (DW - x) * cos, y * (1 + k * (DW - x) / (2 * DW)) - 3.6 + 3.2 * sin * (DW - x) / (2 * DW)]; // (its free edge comes nearer, and is a little taller)
  const leaf = arch(DW, DH - 3.6).map(q => P(q[0], q[1])), back = cos < 0;
  pen.shape(leaf, back ? '#b33d25' : C.red, { raw: true, line: 1.7, seed: 81 });
  for (const x of [-11, 0, 11]) pen.line([P(x, -2), P(x, x ? -55 : -61)], 0.9, { raw: true });
  if (back) return;
  if (o.knocker) {
    const [x, y] = P(0, -41), lift = o.knock || 0; pen.dot(x, y - 4, 2.7 * cos, 2.7, C.brass); pen.brush(I.oval(x, y - 4, 2.7 * cos, 2.7), 1, { closed: true });
    const ring = I.oval(x, y + 0.6 - lift * 2.6, 4.8 * cos, 5.2 * (1 - lift * 0.55), 0, 14); pen.brush(ring, 3.6, { closed: true }); pen.brush(ring, 1.9, { closed: true, ink: C.brass });
  }
  const [hx, hy] = P(-15, -27); pen.dot(hx, hy, 2.5 * Math.max(0.4, cos), 2.5, INK); pen.dot(hx, hy, 1.7 * Math.max(0.4, cos), 1.7, C.brass);
}

// ---------------------------------------------------------------- the kitchen window, and the clock in it
function pane(pen, night, dark) {
  pen.oval(0, 0, 19, 19, night('#d9cdb4'), { line: 1.6, n: 14 });
  pen.fill(I.oval(0, 0, 15.5, 15.5, 0, 24), blend('#f0cf86', '#f6c963', dark)); pen.brush(I.oval(0, 0, 15.5, 15.5, 0, 24), 1.4, { closed: true });
}
function clock(pen, minutes, swing) {
  const h = (8 + minutes / 60) / 12 * TAU, m = (minutes % 60) / 60 * TAU;
  pen.oval(0, -0.5, 10.4, 10.4, C.white, { line: 1.7, off: 0.4, n: 16 });
  for (let i = 0; i < 12; ++i) { const a = i / 12 * TAU, r = i % 3 ? 8 : 7; pen.line([[Math.sin(a) * r, -0.5 - Math.cos(a) * r], [Math.sin(a) * 9, -0.5 - Math.cos(a) * 9]], i % 3 ? 0.7 : 1.3, { raw: true }); }
  pen.line([[0, -0.5], [Math.sin(h) * 5, -0.5 - Math.cos(h) * 5]], 2.3, { raw: true }); pen.line([[0, -0.5], [Math.sin(m) * 7.8, -0.5 - Math.cos(m) * 7.8]], 1.5, { raw: true }); pen.dot(0, -0.5, 1.2, 1.2, C.red);
  const s = swing * 0.32, x = Math.sin(s) * 4.4, y = 9.6 + Math.cos(s) * 4; pen.line([[0, 9.6], [x, y]], 0.9, { raw: true }); pen.dot(x, y, 1.7, 1.7, INK); pen.dot(x, y, 1, 1, C.brass);
}

// ---------------------------------------------------------------- what stands about
const WHEEL = 66, RIM = 10;
function wheel(pen, turn) {
  pen.limb([[0, 1], [0.6, -30], [0, -WHEEL]], 5.4, 4.4, C.wood, { line: 1.6, seed: 91 }); pen.hatch([[-0.8, -12, -0.4, -22], [0.8, -34, 0.6, -46]], 0.7, C.bark);
  pen.oval(0, -WHEEL, RIM, RIM, C.wood, { line: 1.8, n: 14 }); pen.brush(I.oval(0, -WHEEL, RIM - 3, RIM - 3, 0, 14), 0.9, { closed: true });
  for (let i = 0; i < 3; ++i) { const a = turn + i * TAU / 6, c = Math.cos(a) * 6.6, s = Math.sin(a) * 6.6; pen.line([[-c, -WHEEL - s], [c, -WHEEL + s]], 1.3, { raw: true }); }
  pen.dot(0, -WHEEL, 2.2, 2.2, INK); pen.dot(0, -WHEEL, 1.2, 1.2, C.brass);
}
const KIND = { RECORD: C.red, PLAY: C.gold, ERASE: C.pink, LOSS: C.plum, OFF: C.shade };
/** a dolly peg astride the tape, at 0, 0. Its cap says what it does */
function peg(pen, o) {
  const c = KIND[o.kind] || C.wood, on = o.on && o.kind !== 'OFF', up = on ? 0 : -7;
  if (o.chosen) pen.brush(I.oval(0, -2 + up, 10.5, 15.5, 0, 18), 1.6, { closed: true, ink: C.red });
  pen.shape([[-3.4, -9], [3.4, -9], [4.3, 0], [3.8, 10.5], [1.4, 10.5], [0.6, 0], [-0.6, 0], [-1.4, 10.5], [-3.8, 10.5], [-4.3, 0]].map(q => [q[0], q[1] + up]), on ? C.wood : C.shade, { raw: true, line: 1.5, seed: 95 });
  pen.oval(0, -12.5 + up, 4.3, 4.2, c, { line: 1.5, n: 8 });
  if (o.kind === 'RECORD') pen.dot(0, -12.5 + up, 1.3, 1.3, C.cream);
  if (o.kind === 'LOSS') pen.line([[-2, -12 + up], [2, -13 + up]], 1.2, { raw: true, ink: C.cream });
  if (o.kind === 'PLAY') pen.fill([[-1.2, -14.6 + up], [2, -12.5 + up], [-1.2, -10.4 + up]], INK);
  const v = clamp(o.level || 0); if (on && v > 0.12) for (const s of [-1, 1]) for (const a of [-0.5, 0.1, 0.7]) { const r = 7.5, l = 2 + v * 5; pen.line([[s * r * Math.cos(a), -11 - r * Math.sin(a)], [s * (r + l) * Math.cos(a), -11 - (r + l) * Math.sin(a)]], 1.2, { raw: true, ink: blend(INK, c, 0.35) }); }
}
/** a wastebasket, for tape. half: 0 all of it, 1 only what is in front of an ear */
function basket(pen, half) {
  if (!half) {
    pen.shape([[-9, -17], [9, -17], [7.5, 0], [-7.5, 0]], '#8c5b33', { raw: true, line: 1.5 });
    for (let i = 0; i < 5; ++i) pen.line([[-8 + i * 3.4, -15], [-9 + i * 4, -20 - hash(i, 3) * 6], [-5 + i * 3.4, -21 - hash(i, 5) * 5], [-5 + i * 3, -15]], 2, { ink: i % 2 ? C.tape : C.bark });
    return;
  }
  const p = pen.shape([[-10, -16], [10, -16], [7.8, 0.5], [-7.8, 0.5]], C.wood, { raw: true, line: 1.7 });
  pen.inside(p, () => { for (let y = -12.5; y < 0; y += 4) pen.line([[-11, y], [11, y]], 0.9, { raw: true, ink: C.bark }); for (let x = -8; x < 10; x += 4) pen.line([[x, -16], [x * 0.8, 1]], 0.9, { raw: true, ink: C.bark }); });
  pen.line([[-10.5, -16.5], [0, -15.8], [10.5, -16.5]], 2.6);
}

/** the loudspeaker on its pram. turn: 0 faces right, 90 us, 180 left. out: how loud. Returns the middle of the bell */
function pram(pen, o) {
  const a = o.turn / 180 * Math.PI, dx = Math.cos(a), dz = Math.sin(a), side = clamp(dx * 3, -1, 1), v = clamp(o.out || 0);
  const roll = o.roll || 0, w = (x, y, r) => { pen.oval(x, y, r, r, C.shade, { line: 2, n: 12, off: 0 }); for (let i = 0; i < 3; ++i) { const q = roll / r + i * TAU / 6; pen.line([[x - Math.cos(q) * r * 0.8, y - Math.sin(q) * r * 0.8], [x + Math.cos(q) * r * 0.8, y + Math.sin(q) * r * 0.8]], 0.8, { raw: true }); } pen.dot(x, y, 1.5, 1.5, C.brass); };
  // the handle is always at the back of the horn
  pen.line([[-side * 15, -16], [-side * 25, -25], [-side * 31, -31]], 2.4); pen.line([[-side * 28.5, -33.5], [-side * 33, -28.5]], 4, { raw: true });
  const drawBody = () => {
    pen.shape([[-19, -23], [19, -23], [18, -13], [11, -7], [-11, -7], [-18, -13]], C.plum, { line: 1.8, per: 4, seed: 101 }); pen.line([[-19.5, -22.5], [0, -21], [19.5, -22.5]], 2.2); pen.line([[-17, -16], [0, -13.5], [17, -16]], 1, { ink: C.cream });
    w(-11.5, -5, 6); w(11.5, -5, 6);
  };
  const puff = 1 + v * 0.1 * (0.55 + 0.45 * Math.sin((o.beat || 0) * TAU)), len = 25, bell = [dx * len, -35.5 + dz * 5 - Math.abs(dx) * 3], R = 15 * puff, tilt = dx * -0.2;
  const horn = () => {
    const root_ = [-dx * 9, -25], n = [-(bell[1] - root_[1]), bell[0] - root_[0]], l = Math.hypot(...n) || 1, W = (t, k) => [mix(root_[0], bell[0], t) + n[0] / l * k, mix(root_[1], bell[1], t) + n[1] / l * k];
    if (Math.abs(dx) > 0.2) pen.shape([W(0, 2.4), W(0.45, 3.6), W(0.75, 6.5), W(1, R * 0.96), W(1, -R * 0.96), W(0.75, -6.5), W(0.45, -3.6), W(0, -2.4)], C.brass, { line: 1.8, per: 5, seed: 103 });
    else pen.line([root_, bell], 5, { raw: true, ink: C.brass });
    const rx = Math.max(R * 0.3, R * Math.abs(dz)), mouth = I.oval(bell[0], bell[1], rx, R, tilt, 20);
    pen.shape(mouth, dz >= -0.2 ? '#b9782b' : C.brass, { raw: true, line: 1.9, seed: 104 });
    if (dz >= -0.2) { pen.fill(I.oval(bell[0] - dx * 1.5, bell[1], rx * 0.52, R * 0.52, tilt, 14), '#5a3518'); pen.brush(I.oval(bell[0], bell[1], rx * 0.82, R * 0.84, tilt, 20), 0.9, { closed: true, ink: C.gold }); }
    // it speaks: a few strokes thrown out, more and farther the louder it is
    if (v > 0.03) for (let i = -2; i <= 2; ++i) {
      const q = i * 0.34, base_ = Math.atan2(dz * 0.42, dx), b = base_ + q * (Math.abs(dz) > 0.6 ? 1.5 : 1), t = o.still ? 0.4 : (I.fract((o.beat || 0) * 2 + (i & 1) * 0.5)), r = 11 + t * (6 + v * 12) + (Math.abs(dz) > 0.6 ? 7 : 0), l2 = (2.5 + v * 7) * (1 - t * 0.5);
      pen.line([[bell[0] + Math.cos(b) * r, bell[1] + Math.sin(b) * r * 0.9], [bell[0] + Math.cos(b) * (r + l2), bell[1] + Math.sin(b) * (r + l2) * 0.9]], (1 + v * 1.6) * (1 - t * 0.5), { raw: true });
    }
  };
  if (dz < -0.3) { horn(); drawBody(); } else { drawBody(); horn(); }
  return bell;
}
/** the microphone's own end: a round wire head, held off the ground by a forked twig */
function mic(pen, o) {
  const y = -37 - (o.lift || 0) * 6;
  if (o.twig !== 0) { pen.line([[1, 1], [0.5, -16], [0, -26]], 2.8, { ink: C.bark }); pen.line([[0, -25], [-4, -31]], 2.2, { ink: C.bark }); pen.line([[0, -25], [4.5, -31]], 2.2, { ink: C.bark }); }
  return [0, y];
}
function micHead(pen, x, y, level) {
  const p = pen.oval(x, y, 7.6, 7.8, '#c3c0b8', { line: 1.8, n: 12 });
  pen.inside(p, () => { for (let i = -2; i <= 2; ++i) { pen.line([[x - 9, y + i * 3 - 2], [x + 9, y + i * 3 + 2]], 0.7, { raw: true }); pen.line([[x + i * 3 - 2, y + 9], [x + i * 3 + 2, y - 9]], 0.7, { raw: true }); } });
  pen.line([[x - 7.5, y + 1], [x, y + 2.4], [x + 7.5, y + 1]], 2.4, { ink: C.red });
  if (level > 0.1) for (const s of [-1, 1]) pen.line([[x + s * 10.5, y - 4], [x + s * 12.5, y], [x + s * 10.5, y + 4]], 1 + level, {});
}
/** a loud place on the tape that has got off it for a moment: a gold moth */
function moth(pen, x, y, flap) {
  const a = 0.35 + 0.65 * Math.abs(flap);
  for (const s of [-1, 1]) pen.shape([[x, y - 0.5], [x + s * 6 * a, y - 5], [x + s * 7.5 * a, y - 1], [x + s * 3 * a, y + 1.5], [x + s * 5 * a, y + 4], [x + s * 1, y + 2.5]], C.gold, { line: 1.1, per: 4, off: 0.3 });
  pen.line([[x, y - 3], [x, y + 3]], 1.8, { raw: true });
}
/** what is in his hand at five o'clock */
function lunch(pen, x, y) {
  pen.shape([[x - 7.5, y + 3], [x + 7.5, y + 3], [x + 7.5, y + 13], [x - 7.5, y + 13]], C.teal, { raw: true, line: 1.6 }); pen.line([[x - 7.5, y + 6.5], [x + 7.5, y + 6.5]], 1); pen.line([[x - 3.5, y + 3], [x - 3, y - 0.5], [x + 3, y - 0.5], [x + 3.5, y + 3]], 1.6, {}); pen.dot(x, y + 7, 1.2, 1.2, C.brass);
}

root.S88GoodnightPlace = { layout, hour, background, arch, door, edge, clock, wheel, peg, basket, pram, mic, micHead, moth, lunch, DOOR, DW, DH, WHEEL, RIM, HILL };
})(window);
