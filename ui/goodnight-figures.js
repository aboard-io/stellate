// Nell and Bert drawn from a pose (ui/goodnight-poses.js), in ink (ui/goodnight-ink.js). Nell is low, round and lop-eared, with
// a frilled cap: a teapot. Bert is long, thin and upright, with ears to match: a coat stand. They are told apart by that alone.
//   figures.nell(pen, pose, { still }) , figures.bert(pen, pose, { dress, slipper }) -> { left, right, head }   where hands are
// Units, feet at 0, 0, y upwards negative; the caller has moved and scaled the context. Defines window.S88GoodnightFigures.
(function (root) {
'use strict';
const I = root.S88GoodnightInk, { C, INK, clamp, mix, blend } = I;
const NIGHTSHIRT = '#fbf3e0', STRIPE = '#6d93ad', FUR = { nell: '#b47c4c', bert: '#efe6d6' }, MUZZLE = { nell: '#e6c39a', bert: '#fffdf6' };
const at = (o, a, x, y) => [o[0] + x * Math.cos(a) - y * Math.sin(a), o[1] + x * Math.sin(a) + y * Math.cos(a)];

/** where a joint bends between a and b: two bones, side 1 or -1. A reach too far is simply a longer arm */
function joint(a, b, l1, l2, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.01, Math.hypot(dx, dy)), far = d >= l1 + l2;
  const along = far ? d * l1 / (l1 + l2) : (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = far ? 0 : Math.sqrt(Math.max(0, l1 * l1 - along * along)) * side;
  return [a[0] + (dx * along - dy * off) / d, a[1] + (dy * along + dx * off) / d];
}
/** an elbow hangs: of the two ways it could go, the lower, and rather out than in */
function elbow(a, b, l1, l2, out) {
  const p = joint(a, b, l1, l2, 1), q = joint(a, b, l1, l2, -1), good = e => e[1] + e[0] * out * 0.8;
  return good(p) > good(q) ? p : q;
}

// ---------------------------------------------------------------- the head
/** an ear from its root: out and curl in radians, up is 0 */
function earLine(x, y, side, out, curl, len) {
  const p = [[x, y]]; let q = [x, y];
  for (let i = 1; i <= 4; ++i) { const a = side * (out + curl * (i - 0.5) / 4); q = [q[0] + Math.sin(a) * len / 4, q[1] - Math.cos(a) * len / 4]; p.push(q); }
  return p;
}
function face(pen, p, who) {
  const nell = who === 'nell', rx = nell ? 15 : 12.2, ry = nell ? 13 : 14, fur = FUR[who], Y = p.lx * 0.95, ny = p.ly * 4;
  const puff = p.puff * 2.6, side = Math.sign(p.lx) || 1;
  // the outline, with the muzzle pushing it out on the side it is turned to
  const out = Array.from({ length: 14 }, (_, i) => {
    const t = i / 14 * I.TAU, x = Math.cos(t), y = Math.sin(t), low = Math.max(0, y);
    const nose = Math.exp(-(((y * ry - 4 - ny) / 6) ** 2)) * Math.max(0, x * side) * Math.abs(p.lx) * 4.4;
    return [x * rx * (1 + low * 0.08) + side * nose + x * puff * Math.exp(-(((y * ry - 6) / 6) ** 2)), y * ry];
  });
  pen.shape(out, fur, { seed: nell ? 5 : 6, line: 1.9 });
  // muzzle, cheeks, nose
  const mx = rx * 0.72 * Math.sin(Y), my = 5.6 + ny;
  pen.fill(I.oval(mx, my, 6.6 - Math.abs(p.lx) * 1.2 + puff * 0.8, 4.9 + puff * 0.3, 0, 12), MUZZLE[who]);
  for (const s of [-1, 1]) {
    const a = s * 0.98 + Y; if (Math.abs(a) > 1.25) continue;
    pen.dot(rx * 0.92 * Math.sin(a), my - 0.4, 2.7 * Math.cos(a) + 0.4 + puff * 0.4, 1.9 + puff * 0.3, blend(C.pink, C.red, nell ? 0.2 : 0));
  }
  const nx = rx * 0.94 * Math.sin(Y) + side * Math.abs(p.lx) * 2.2, nose = 2 + ny;
  // eyes: white, so that at forty pixels one still sees where they look
  for (const s of [-1, 1]) {
    const a = s * (nell ? 0.52 : 0.5) + Y; if (Math.abs(a) > 1.36) continue;
    const k = Math.max(0.45, Math.cos(a) ** 0.6), big = 1 + p.wide * 0.32, ex = rx * 0.8 * Math.sin(a), ey = -2.6 + ny, w = 3.5 * k * big, h = 4.3 * big;
    if (p.lid > 0.82) pen.line([[ex - w, ey + 0.3], [ex, ey + 2], [ex + w, ey + 0.2]], 1.3, { seed: s + 4 });
    else {
      const eye = I.oval(ex, ey, w, h, 0, 14); pen.fill(eye, C.white);
      pen.inside(eye, () => {
        const px = ex + p.gx * w * 0.48, py = ey + p.gy * h * 0.42;
        pen.dot(px, py, 1.95 * Math.min(1, k + 0.15), 2.3); pen.dot(px + 0.6, py - 0.9, 0.5, 0.5, C.white);
        if (p.lid > 0.03) { const y = ey - h + p.lid * h * 1.9; pen.fill([[ex - w - 1, ey - h - 1], [ex + w + 1, ey - h - 1], [ex + w + 1, y], [ex - w - 1, y]], blend(fur, INK, 0.12)); pen.line([[ex - w - 1, y], [ex, y + 0.3], [ex + w + 1, y]], 1.1, { raw: true }); }
      });
      pen.brush(eye, 1.05, { closed: true, seed: s + 9 });
    }
    if (Math.abs(p.brow) > 0.2) {
      const by = ey - h - 1.7 - p.wide, r = p.brow * 1.7; // worry lifts the inner end
      pen.line([[ex - s * w * 0.95, by - r * 0.9], [ex, by - 0.7], [ex + s * w * 0.95, by + r * 0.8]], 1.15, { seed: s + 2 });
    }
  }
  pen.shape([[nx - 2.3, nose - 1.1], [nx + 2.3, nose - 1.1], [nx, nose + 1.6]], nell ? INK : '#c8604f', { line: 0.9, per: 3, off: 0 });
  const qx = nx * 0.92, qy = my + 1.7;
  if (p.open > 0.12) pen.oval(qx, qy + 1, 1.4 + p.open * 1.6, 0.9 + p.open * 3, C.rust, { line: 1.1, off: 0 });
  else { const w = 3.1, m = p.mouth * 2.2; pen.line([[qx - w, qy - m * 0.75], [qx - w * 0.45, qy + m * 0.35], [qx, qy + 0.1], [qx + w * 0.45, qy + m * 0.35], [qx + w, qy - m * 0.75]], 1.15, { seed: 3 }); }
  for (const s of [-1, 1]) { const x = mx + s * 5.4; pen.hatch([[x, my - 0.6, x + s * 7, my - 2], [x, my + 1, x + s * 6.6, my + 1.8]], 0.55); }
}

// ---------------------------------------------------------------- the arms
function paw(pen, x, y, fur, o = {}) {
  if (o.pinch) { // two fingers, and what is between them
    pen.limb([[x, y], [x + 1.4, y - 3.6], [x + 3.4, y - 6]], 3, 2.2, fur, { line: 1.2 }); pen.limb([[x, y], [x + 4, y - 1.4], [x + 5, y - 4.4]], 3, 2.2, fur, { line: 1.2 });
    pen.oval(x - 0.6, y + 0.6, 3.6, 3.4, fur, { line: 1.3 }); return;
  }
  pen.oval(x, y, 4.1, 3.8, fur, { line: 1.5, seed: 7 });
  if (o.thumb) pen.limb([[x + o.thumb * 1.8, y + 0.4], [x + o.thumb * 4.6, y - 2.2]], 2.6, 2.2, fur, { line: 1.1 });
}
function arm(pen, a, b, l1, l2, out, cloth, fur, o = {}) {
  const e = elbow(a, b, l1, l2, out), w = o.w || 8.4, end = [mix(e[0], b[0], 0.74), mix(e[1], b[1], 0.74)];
  pen.rope([[mix(e[0], b[0], 0.6), mix(e[1], b[1], 0.6)], b], 5, fur, { line: 1.5 });
  const m = [mix(a[0], e[0], 0.5), mix(a[1], e[1], 0.5)], p = pen.rope([a, m, e, end], w, cloth, { line: 1.7 });
  if (o.stripe) for (let i = 2; i < p.length; i += 3) {
    const d = [p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]], l = Math.hypot(...d) || 1, k = (w - 1.6) / 2 / l;
    pen.line([[p[i][0] - d[1] * k, p[i][1] + d[0] * k], [p[i][0] + d[1] * k, p[i][1] - d[0] * k]], 1.5, { raw: true, ink: o.stripe });
  }
  paw(pen, b[0], b[1], fur, o);
}

// ---------------------------------------------------------------- Nell
function nell(pen, p, o = {}) {
  const fur = FUR.nell, gown = C.teal, bob = p.dy, hip = [p.dx, -15 + p.sq * 0.5 + bob], chest = at(hip, p.lean, 0, -19 + p.sq * 0.4), neck = at(chest, p.lean * 0.7, 0, -13);
  // slippers, and the gown over them
  for (const [x, y] of [[p.flx, p.fly], [p.frx, p.fry]]) {
    if (bob < -5) pen.limb([[x * 0.8, bob - 2], [x, y - 4]], 6, 5, fur, { line: 1.5 }); // (picked up: two short legs nobody has seen before)
    pen.shape([[-6, -1], [-3, -5], [3, -5], [8, -2.6], [8, 0.4], [-5, 0.6]].map(q => [x + q[0] * (p.toe < 0 ? -1 : 1), y + q[1]]), C.red, { line: 1.6, seed: 4 });
    pen.dot(x + (p.toe < 0 ? -3 : 3), y - 4.4, 2.2, 2, C.cream);
  }
  const hem = -3.2 + bob, L = (k, w) => at([mix(chest[0], hip[0], k), mix(chest[1], hip[1], k)], p.lean * (1 - k * 0.6), w, 0), spread = Math.max(0, (p.frx - p.flx - 16) * 0.35);
  const body = [L(-0.18, -8), L(-0.18, 8), L(0.15, 14), L(0.75, 19), [p.dx + 24 + spread, hem - 5], [p.dx + 22 + spread, hem], [p.dx + 8, hem + 1.6], [p.dx - 8, hem + 1.6], [p.dx - 22 - spread, hem], [p.dx - 24 - spread, hem - 5], L(0.75, -19), L(0.15, -14)];
  const b = pen.shape(body, gown, { line: 2.1, seed: 11 });
  pen.inside(b, () => {
    for (let i = 0; i < 17; ++i) { const k = 0.2 + Math.floor(i / 4) * 0.36, w = ((i % 4) - 1.5) * (9 + k * 4) + (Math.floor(i / 4) % 2 ? 5 : 0), q = L(k, w); pen.dot(q[0], Math.min(q[1], hem - 3), 1.35, 1.35, C.cream); }
    pen.fill([[p.dx - 30, hem - 3.4], [p.dx + 30, hem - 3.4], [p.dx + 30, hem + 4], [p.dx - 30, hem + 4]], C.cream);
    pen.line([[p.dx - 27, hem - 3.6], [p.dx, hem - 2.4], [p.dx + 27, hem - 3.6]], 1.1);
  });
  // the shawl, tied
  pen.shape([L(-0.3, -7), L(-0.3, 7), L(0, 13.5), L(0.42, 17), L(0.32, 5), L(0.75, 0), L(0.32, -5), L(0.42, -17), L(0, -13.5)], C.gold, { line: 1.7, seed: 12, per: 4 });
  pen.hatch([[...L(0.1, -12), ...L(0.34, -13)], [...L(0.1, -7), ...L(0.34, -8)], [...L(0.1, 12), ...L(0.34, 13)], [...L(0.1, 7), ...L(0.34, 8)]], 0.8, C.rust);
  const shoulder = s => L(0.02, s * 11.5), hands = [[p.hlx + 0, p.hly + (bob < -5 ? bob : 0)], [p.hrx, p.hry + (bob < -5 ? bob : 0)]];
  const limb = i => arm(pen, shoulder(i ? 1 : -1), hands[i], 13, 13, i ? 1 : -1, blend(gown, INK, 0.12), fur, { w: 9, seed: 13 + i, pinch: i && p.p > 0.5 && o.pinch, thumb: i ? -1 : 1 });
  const up = i => hands[i][1] < -38;
  if (!up(0)) limb(0); if (!up(1)) limb(1); // (a hand held low goes under the chin, a raised one before the face)
  // the head
  const g = pen.g, tip = p.tilt + p.lean * 0.45; g.save(); g.translate(neck[0], neck[1]); g.rotate(tip);
  const ear = s => {
    const a = s < 0 ? [p.ea, p.eb] : [p.fa, p.fb], line = earLine(s * 10.5 - p.lx * 2.2, -8.5, s, a[0], a[1], 31), t = I.tube(line, 7, 8, 5);
    pen.shape(t, blend(fur, INK, 0.13), { raw: true, line: 1.8, seed: 20 + s });
    if (a[0] < 0.85) pen.fill(I.tube(line.slice(1), 3, 2.4, 2.4), C.pink); // (lifted, one sees the inside)
    else pen.hatch([[line[2][0], line[2][1], line[3][0], line[3][1]]], 0.8);
  };
  // (the far ear goes behind the head)
  const far = p.lx >= 0 ? -1 : 1; ear(far); face(pen, p, 'nell'); ear(-far);
  const cx = -p.lx * 2.4;
  pen.shape([[cx - 11.5, -8.6], [cx - 12.500, -13.5], [cx - 7, -20], [cx + 1, -21.500], [cx + 8, -19.500], [cx + 12.500, -13], [cx + 11.500, -8.6], [cx + 6, -10.4], [cx, -11], [cx - 6, -10.4]], C.cream, { line: 1.7, seed: 23 });
  const frill = []; for (let i = 0; i <= 12; ++i) frill.push([cx - 13 + i * 26 / 12, -9 - Math.sin(i / 12 * Math.PI) * 1.9 + (i % 2 ? 1.5 : -1)]);
  pen.line(frill, 1.5); pen.line([[cx - 12, -12.4], [cx, -14.6], [cx + 12, -12.2]], 2.1, { ink: C.red });
  pen.shape([[cx, -14.4], [cx - 5, -17.4], [cx - 5, -12]], C.red, { line: 1, per: 3 }); pen.shape([[cx, -14.4], [cx + 5, -17.4], [cx + 5, -12]], C.red, { line: 1, per: 3 });
  g.restore();
  if (up(0)) limb(0); if (up(1)) limb(1);
  return { left: hands[0], right: hands[1], head: neck };
}

// ---------------------------------------------------------------- Bert
const DRESS = ['nightshirt', 'dressing gown', 'scarf', 'trousers', 'waistcoat', 'jacket', 'hat'];
function bert(pen, p, o = {}) {
  const fur = FUR.bert, dress = o.dress || 0, has = k => dress >= k, bob = p.dy;
  const robe = has(1) && !has(4), gown = '#a9503a', suit = '#56617a', grey = '#7d8288';
  const hip = [p.dx, -28 + p.sq + bob], chest = at(hip, p.lean, 0, -21), neck = at(chest, p.lean * 0.6, 0, -15.5);
  const L = (k, w) => at([mix(chest[0], hip[0], k), mix(chest[1], hip[1], k)], p.lean * (1 - k * 0.5), w, 0);
  const sleeve = has(5) ? suit : robe ? gown : NIGHTSHIRT, stripe = has(5) || robe ? null : STRIPE, up = i => (i ? p.hry : p.hly) < -52;
  const hands = [[p.hlx, p.hly + (bob < -5 ? bob : 0)], [p.hrx, p.hry + (bob < -5 ? bob : 0)]], shoulder = s => L(0.06, s * 8.6);
  const limb = i => arm(pen, shoulder(i ? 1 : -1), hands[i], 16, 15, i ? 1 : -1, sleeve, fur, { w: 7.4, stripe, seed: 33 + i, thumb: i ? -1 : 1 });
  const behind = i => (i ? p.br : p.bl) > 0.5;
  if (behind(0)) limb(0); if (behind(1)) limb(1);
  // legs like two bits of string with a knot in, and feet for a larger rabbit
  const leg = (s, x, y) => {
    const a = [hip[0] + s * 4.6, hip[1] + 3], b = [x, y - 4.2], k = joint(a, b, 12, 12.5, p.toe < 0 ? 1 : -1);
    if (has(3)) { pen.rope([[mix(k[0], b[0], 0.8), mix(k[1], b[1], 0.8)], b], 4.6, fur); pen.rope([a, k, [mix(k[0], b[0], 0.84), mix(k[1], b[1], 0.84)]], 9, grey, { line: 1.7 }); }
    else { pen.rope([a, k, b], 5, fur, { line: 1.6 }); pen.line([[k[0] - 1.7, k[1] + 1.3], [k[0], k[1] + 2.2], [k[0] + 1.7, k[1] + 1.2]], 0.9); }
    const way = p.toe < -0.05 ? -1 : p.toe > 0.05 ? 1 : s, long = 0.62 + 0.38 * Math.min(1, Math.abs(p.toe) * 1.6 + 0.35), F = l => l.map(q => [x + q[0] * way * long, y + q[1]]);
    pen.shape(F([[-5, -0.6], [-4.4, -5], [1, -6.6], [8, -5.4], [15, -3], [15.5, 0.2], [4, 0.8]]), fur, { line: 1.7, seed: 44 + s });
    if (s < 0) { // the one slipper he has on
      pen.shape(F([[-0.5, -7.2], [4, -7.4], [11, -5.4], [17, -3], [17, 0.6], [5, 1.4], [-5.5, 1], [-5.4, -0.8], [0, -1.6]]), C.plum, { line: 1.7, per: 4, seed: 45 });
      pen.dot(...F([[8, -7]])[0], 2.3, 2.1, C.gold);
    } else pen.hatch([F([[11, -3.4], [13, -0.4]]).flat(), F([[8.5, -4], [10.4, -0.6]]).flat()], 0.9);
  };
  pen.oval(...at(hip, p.lean * 0.5, (p.lx > 0 ? -1 : 1) * 10, 1), 4.6, 4.4, C.white, { line: 1.5, n: 7 });
  leg(1, p.frx, p.fry); leg(-1, p.flx, p.fly);
  // the underpants. There is a good deal of them
  const low = hip[1] + 14 - p.sq, lift = clamp(p.lift);
  if (lift > 0.02 && !has(3)) {
    const w = [L(0.86, -10.500), L(0.86, 10.500), [hip[0] + 15, hip[1] + 6], [p.frx * 0.6 + hip[0] * 0.4 + 9.5, low], [p.frx * 0.6 + hip[0] * 0.4 - 1.5, low + 1], [hip[0], hip[1] + 8], [p.flx * 0.6 + hip[0] * 0.4 + 1.5, low + 1], [p.flx * 0.6 + hip[0] * 0.4 - 9.5, low], [hip[0] - 15, hip[1] + 6]];
    const q = pen.shape(w, C.white, { line: 2, seed: 51 });
    pen.inside(q, () => { for (let i = 0; i < 18; ++i) pen.dot(hip[0] - 14 + (i % 5) * 7 + (Math.floor(i / 5) % 2) * 3.5, hip[1] - 4 + Math.floor(i / 5) * 5.4, 1.7, 1.7, C.red); });
    for (const s of [p.flx, p.frx]) { const x = s * 0.6 + hip[0] * 0.4 + Math.sign(s) * 4; pen.line([[x - 6.5, low], [x - 4, low + 2.4], [x - 1.5, low + 0.4], [x + 1, low + 2.6], [x + 3.500, low + 0.4], [x + 6, low + 2.2]], 1.3); }
  }
  // the nightshirt. Lifted, its near corner goes with the hand that rubs
  const drop = has(4) ? 6 : 13.5, hemY = hip[1] + drop, flare = has(4) ? 11 : 13.5 + Math.max(0, (p.frx - p.flx - 14) * 0.3), right = p.hry < p.hly;
  const held = [right ? p.hrx + 1 : p.hlx - 1, Math.min(p.hly, p.hry) - 3], loose = [hip[0] + (right ? -13.5 : 13.5), hip[1] - 2], h = (x, to) => [mix(x, to[0], lift), mix(hemY, to[1], lift)];
  const h0 = h(hip[0] - flare, right ? loose : held), h1 = h(hip[0] + flare, right ? held : loose);
  const mid = [mix(hip[0], mix(h0[0], h1[0], 0.45), lift), mix(hemY + 1.4, mix(held[1], loose[1], 0.62) + 6, lift)];
  if (has(3) && lift < 0.5 && !has(4)) pen.shape([L(0.7, -9), L(0.7, 9), [hip[0] + 9.6, hip[1] + 8], [hip[0] - 9.6, hip[1] + 8]], grey, { line: 1.6, per: 3 });
  const shirt = [L(-0.14, -5.5), L(-0.14, 5.5), L(0.08, 9.4), L(0.65, 9.8), L(1, 11), h1, mid, h0, L(1, -11 - lift * 1.5), L(0.65, -9.8), L(0.08, -9.4)];
  const s = pen.shape(shirt, NIGHTSHIRT, { line: 1.9, seed: 52, per: 5 });
  pen.inside(s, () => {
    for (let i = -3; i <= 3; ++i) { const t = (i + 3) / 6; pen.line([L(-0.2, i * 2.7), L(0.65, i * 3.2), [mix(h0[0], h1[0], t), mix(h0[1], h1[1], t) + 2]], 1.55, { ink: STRIPE, seed: i + 60 }); }
  });
  if (!has(4) && !robe) { pen.line([L(-0.1, 0), L(0.45, 0.6)], 1.1, { raw: true }); pen.dot(...L(0.1, 1.8), 0.9, 0.9, C.cream); for (const k of [0.08, 0.28]) pen.dot(...L(k, -1.6), 0.9, 0.9, INK); }
  if (robe) {
    const hem = hip[1] + 17.5 - Math.abs(p.sq) * 0.3, open = 3.4 + lift * 4 + Math.abs(p.lean) * 2;
    for (const e of [-1, 1]) {
      const q = pen.shape([L(-0.18, e * 3.5), L(-0.1, e * 7), L(0.1, e * 10.6), L(0.7, e * 11.6), [hip[0] + e * 15, hem - 4], [hip[0] + e * (14.5 + lift * 3), hem], [hip[0] + e * (open + 3), hem + 1], L(0.98, e * open), L(0.4, e * open * 0.7)], gown, { line: 1.9, seed: 55 + e, per: 5 });
      pen.inside(q, () => pen.hatch([[...L(0.75, e * 9), ...L(1.25, e * 10.500)], [...L(0.8, e * 6.500), ...L(1.3, e * 8)]], 0.9));
      pen.line([L(-0.16, e * 3.6), L(0.25, e * 4), L(0.6, e * open * 0.9)], 2.7, { ink: C.gold });
    }
    pen.line([L(0.74, -11.4), L(0.8, 0), L(0.74, 11.4)], 2.5, { ink: C.gold }); pen.line([L(0.8, 1), [hip[0] + 3.500, hip[1] + 4], [hip[0] + 2, hip[1] + 11]], 1.8, { ink: C.gold }); pen.dot(hip[0] + 2, hip[1] + 11.5, 1.8, 2.2, C.gold);
  }
  if (has(4)) {
    pen.shape([L(-0.1, -7), L(0.3, 0), L(-0.1, 7), L(0.1, 9.8), L(0.95, 11.2), L(1.16, 5), L(1.02, 0), L(1.16, -5), L(0.95, -11.2), L(0.1, -9.8)], C.gold, { line: 1.7, per: 4, seed: 57 });
    for (const k of [0.42, 0.62, 0.82]) pen.dot(...L(k, 0.4), 1.15, 1.15, INK);
    pen.line([L(0.6, 3), L(0.74, 6), L(0.62, 9)], 0.9);
  }
  if (has(5)) for (const e of [-1, 1]) {
    pen.shape([L(-0.18, e * 4), L(0.05, e * 10.4), L(0.7, e * 12), L(1.42, e * 13.4), L(1.45, e * 6.500), L(0.8, e * 5.6), L(0.42, e * 3.6)], suit, { line: 1.9, seed: 58 + e, per: 5 });
    pen.shape([L(-0.18, e * 3.4), L(0.1, e * 8), L(0.4, e * 3.4)], blend(suit, INK, 0.2), { line: 1.2, per: 3 });
  }
  if (has(5)) { pen.shape([L(0.12, -7.4), L(0.02, -4.6), L(0.18, -4.6)], C.red, { line: 0.9, per: 3 }); }
  if (!behind(0) && !up(0)) limb(0); if (!behind(1) && !up(1)) limb(1);
  if (has(2)) {
    const w = p.dx * -0.5 - p.lean * 8; // (its tail hangs, whatever he does)
    const tail = L(0, 5); pen.limb([tail, [tail[0] + 2 + w * 0.3, tail[1] + 11], [tail[0] + 1.5 + w, tail[1] + 24]], 6.6, 7, C.red, { line: 1.6, seed: 61 });
    pen.line([[tail[0] - 1.6 + w * 0.8, tail[1] + 19], [tail[0] + 4.6 + w * 0.8, tail[1] + 19.5]], 1.8, { ink: C.cream });
    pen.limb([L(-0.17, -9), L(-0.02, 0), L(-0.17, 9)], 7.6, 7.6, C.red, { line: 1.7, seed: 62 }); pen.line([L(-0.28, -5), L(0.02, -4)], 1.6, { ink: C.cream }); pen.line([L(-0.22, 3), L(0.06, 3)], 1.6, { ink: C.cream });
  }
  // the head
  const g = pen.g; g.save(); g.translate(neck[0], neck[1]); g.rotate(p.tilt + p.lean * 0.4);
  const ear = s => {
    const a = s < 0 ? [p.ea, p.eb] : [p.fa, p.fb], line = earLine(s * 5.8 - p.lx * 1.8, -10, s, a[0], a[1], 41), t = I.tube(line, 6.4, 5.6, 4);
    pen.shape(t, fur, { raw: true, line: 1.8, seed: 70 + s }); pen.fill(I.tube(line.slice(1), 3.4, 1.8, 1.2), C.pink);
  };
  const far = p.lx >= 0 ? -1 : 1; ear(far); if (far > 0 || far < 0) ear(-far); face(pen, p, 'bert');
  if (has(6)) {
    const tip = o.tip || 0;
    g.save();
    g.translate(-p.lx * 1.5 - 6 * tip, -12.5 - 10 * tip);
    g.rotate(-0.08 - 0.26 * tip);
    pen.shape([[-8.4, 0], [-8, -6], [-4, -10], [2, -10.6], [7, -7.6], [8.4, 0]], '#4a3f3c', { line: 1.7, per: 5, seed: 72 }); pen.line([[-8, -2.2], [0, -1.2], [8.2, -2.2]], 2.4, { ink: C.red });
    pen.shape([[-13.5, -1], [-6, 1.2], [6, 1.2], [13.500, -1], [12, 1.8], [0, 3.6], [-12, 1.8]], '#4a3f3c', { line: 1.5, per: 4 }); g.restore();
  }
  g.restore();
  if (!behind(0) && up(0)) limb(0); if (!behind(1) && up(1)) limb(1);
  return { left: hands[0], right: hands[1], head: neck };
}
/** the slipper he has not got on, where it is */
function slipper(pen, way = 1) {
  const F = l => l.map(q => [q[0] * way, q[1]]);
  pen.shape(F([[-8, -0.6], [-7.5, -4], [-3, -3.4], [0.500, -7], [5, -6.8], [11, -4.4], [12, 0.2], [2, 0.9]]), C.plum, { line: 1.7, per: 4, seed: 45 });
  pen.shape(F([[-6.5, -3], [-3, -2.6], [0, -5.6], [-3, -5]]), INK, { line: 0, off: 0, per: 3 }); pen.dot(4 * way, -7, 2.3, 2.1, C.gold);
}

root.S88GoodnightFigures = { nell, bert, slipper, DRESS };
})(window);
