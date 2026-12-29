// The clarinet as it is drawn, from curves: it stands on its bell in a glass jar, a pair of rubber lips on a small bellows over it, and is played
// by nine rubber fingers on hinged arms, each with a bellows of its own. Which key is down, where the reed, the breath and the water are, and where
// the air gets out, is the engine's (src/stellate88/table/Clarinet.h, which has the same measures and the fingerings). What a hand can move is blue.
//
// The front of it looks along z, as its player holds it: the reed, the thumb and the register key are behind, the player's left hand (the upper one)
// comes from +x and the right hand from -x. A place on it is an angle about the pipe (0 in front) and a height.
(function () {
'use strict';
const PI = Math.PI, LOW = 4, TOP = 70, LONG = TOP - LOW, JAR = 9.6, H = 62, TAP = [-12.2, H + 5, 0];
// the joints, from the bell up: where the bell, the lower joint, the upper joint and the barrel end
const JOINT = [LOW, 14.4, 34.9, 56.1, 62.7];
// what a key is told by, a bit each (Clarinet.h Does)
const TH = 1, L1 = 2, L2 = 4, L3 = 8, R1 = 16, R2 = 32, R3 = 64, REG = 128, A = 256, GIS = 512, SIDE = 1024, CIS = 2048, E = 4096, F = 8192, FIS = 16384, DIS = 32768,
  SLIVER = 1 << 16, FORK = 1 << 17, SIDE2 = 1 << 18, SIDE3 = 1 << 19, SIDE4 = 1 << 20;
const wide = y => (y < 14.4 ? 1.62 + 1.95 * Math.pow((14.4 - y) / 10.4, 2.3) : y < 34.9 ? 1.5 : y < 56.1 ? 1.38 : 1.45);
const place = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], along = (/** @type {number} */ f) => [0, LOW + LONG * (1 - f), 0], minus = (p, q) => p.map((v, i) => v - q[i]);
// the seven holes that a finger closes itself, with how wide
/** @type {Record<number, number[]>} */
const HOLES = { [TH]: [PI, 46, 0.40], [L1]: [0, 44.8, 0.40], [L2]: [0, 41.8, 0.38], [L3]: [0, 39, 0.42], [R1]: [0, 32.5, 0.42], [R2]: [0, 30.2, 0.42], [R3]: [0, 27.5, 0.46] };
// the keys that turn on a rod beside the pipe: where the rod stands and how long it is; pads [angle, height, size]; rings; plates [angle, height, width, height of it, how far out]
// up: it stands open until it is pressed. down: which of what the fingers do presses it
const RODS = {
  ringL: { on: 2, ha: 0.95, rod: [40.4, 47.2], rings: [[0, 44.8]], pads: [[0.35, 43.2, 0.42]], up: true, down: L1 },
  ringM: { on: 2, ha: 0.95, rod: [36.6, 39.9], rings: [[0, 39]], pads: [[-0.45, 37.6, 0.42]], up: true, down: L3 },
  ringT: { on: 2, ha: PI + 0.95, rod: [43.6, 48.6], rings: [[PI, 46]], pads: [[PI + 0.35, 44.3, 0.42]], up: true, down: TH },
  ringR: { on: 1, ha: -0.95, rod: [26.2, 34.4], rings: [[0, 32.5], [0, 30.2], [0, 27.5]], pads: [[-0.1, 34.05, 0.40]], up: true, down: R1 | R2 | R3 },
  sliver: { on: 2, ha: -0.72, rod: [39.8, 43.4], pads: [[-1.2, 43, 0.42]], plates: [[-0.4, 40.4, 0.5, 1.9, 0.5]], down: SLIVER, open: true },
  fork: { on: 1, ha: 0.8, rod: [27.6, 31.6], pads: [[1.2, 28.2, 0.45]], plates: [[0.42, 28.9, 0.5, 1.9, 0.5]], down: FORK, open: true },
  low: { on: 1, ha: 1.12, rod: [15.4, 33.9], pads: [[0.4, 16.5, 1.12]], plates: [[1.42, 33.3, 1.5, 1.0, 1.15]], up: true, down: E },
  lowF: { on: 1, ha: 1.62, rod: [18.6, 32.6], pads: [[0.55, 19.6, 1.05]], plates: [[1.5, 31.9, 1.5, 1.0, 1.15]], up: true, down: E | F, by: F },
  lowG: { on: 1, ha: 2.12, rod: [22, 31.3], pads: [[1.0, 23, 0.88]], plates: [[1.58, 30.5, 1.5, 1.0, 1.15]], up: true, down: E | F | FIS, by: FIS },
  dis: { on: 1, ha: -1.95, rod: [23.6, 26.2], pads: [[-0.62, 25.1, 0.80]], plates: [[-1.22, 24.6, 1.0, 1.9, 1.0]], down: DIS, open: true },
  tableF: { on: 1, ha: -1.95, rod: [20.9, 23.2], plates: [[-1.22, 22.3, 1.0, 1.9, 1.0]], arc: [19.6, 0.1], down: F }, tableE: { on: 1, ha: -1.4, rod: [16, 23.2], plates: [[-0.62, 22.7, 0.9, 1.7, 1.0]], arc: [16.6, -0.1], down: E },
  cis: { on: 2, ha: 1.05, rod: [35.5, 38.4], pads: [[0.42, 36.7, 0.48]], plates: [[1.42, 35.9, 1.5, 0.9, 1.15]], down: CIS, open: true },
};
// and those that rock on a pin across it: the pin's height, the pad's, the plate's, and how far aside that is
const ROCKS = {
  reg: { a: PI, y: 50.6, pad: [54.5, 0.36], plate: [-2.9, 0.75, 1.5, 0], down: REG }, throatA: { a: -0.16, y: 48.4, pad: [50.3, 0.45], plate: [-1.5, 0.8, 1.3, 0], down: A }, throatG: { a: 0.75, y: 48.0, pad: [49.6, 0.42], plate: [-1.7, 0.6, 1.5, -0.45], down: GIS },
  side1: { a: -1.22, y: 38.4, pad: [40.5, 0.42], plate: [-2.4, 0.55, 1.7, 0], down: SIDE }, side2: { a: -1.62, y: 40.2, pad: [43.4, 0.42], plate: [-3.6, 0.55, 1.7, 0], down: SIDE2 }, side3: { a: -2.02, y: 43, pad: [50.4, 0.40], plate: [-5.8, 0.55, 1.7, 0], down: SIDE3 }, side4: { a: -2.42, y: 44, pad: [52.1, 0.40], plate: [-6.2, 0.55, 1.7, 0], down: SIDE4 },
};
// the fingers. post: the upright each hangs from; to: what it presses, and where: [bits, angle, height, how far out]. The first is where it waits.
// Where one lies on two at once (the thumb rolls onto the register key and stays on its hole) that is a place of its own, after both
const POST = { L: [6.4, 4.6], R: [-6.4, 4.6], T: [4.6, -4.8] }, ring = 0.2, PLATE = 1.25;
const FINGERS = [
  { post: 'T', to: [[TH, PI, 46, ring], [REG, PI, 47.4, 0.95], [TH | REG, PI, 46.5, 0.62]] }, { post: 'L', to: [[L1, 0, 44.8, ring], [A, -0.16, 46.7, 0.75], [GIS, 0.4, 46.2, 0.75]] }, { post: 'L', to: [[L2, 0, 41.8, 0.02]] }, { post: 'L', to: [[L3, 0, 39, ring], [SLIVER, -0.4, 40.4, 0.62]] },
  { post: 'R', to: [[R1, 0, 32.5, ring]] }, { post: 'R', to: [[R2, 0, 30.2, ring]] }, { post: 'R', to: [[R3, 0, 27.5, ring], [FORK, 0.42, 28.9, 0.62]] },
  { post: 'L', little: 1.45, to: [[CIS, 1.45, 35.9, PLATE], [E, 1.45, 33.3, PLATE], [FIS, 1.45, 30.5, PLATE]] }, { post: 'R', little: -1.1, to: [[DIS, -1.1, 24.6, 1.1], [F, -1.1, 22.3, 1.1]] }, { post: 'R', little: -1.22, to: [[SIDE, -1.22, 36, 0.85], [SIDE | SIDE2, -1.42, 36.3, 0.85], [SIDE3, -2.02, 37.2, 0.85], [SIDE3 | SIDE4, -2.22, 37.5, 0.85]] },
];
/** how far a thing at p turns about its rod, to be so much further out along n */
const swing = (p, n, far) => far / (-p[2] * n[0] + p[0] * n[2]), hinge = q => place(q.ha, wide(q.rod[0] + 2) + 0.55, 0);
// what the engine says of a dial's part. While it rests (the song stands still, so it says the same again) it is where a hand has just put it
const live = (t, id, i, most, speed) => {
  const to = Math.min(most, t.v(id)), q = (t.keep.live ||= {})[id] ||= { to, quiet: 0 }; if (!t.told.length) return to;
  const said = t.told.join(); if (to !== q.to) { q.to = to; q.hand = true; } if (said !== q.said) { q.said = said; q.quiet = 0; } else q.quiet += t.dt;
  if (Math.abs(t.told[i] - to) < 0.3) q.hand = false; if (!q.hand || q.quiet < 0.3) { q.at = null; return t.eased(i); }
  q.at ??= t.eased(i); return (q.at += Math.max(-speed * t.dt, Math.min(speed * t.dt, to - q.at)));
};
// what blows have done to it, as the engine says it (Clarinet.h, tell): the joint that broke, the hole in the jar, the worst crack
const hurt = t => { const n = t.told.length > 11 ? t.told[10] : 0, c = t.told.length > 11 ? t.told[11] : 0; return { off: n & 3, leak: n >> 2 ? (n >> 2) * 8 - 4 : 0, crack: Math.floor(c), at: (c % 1) / 0.99 }; };
const parts = t => Math.max(Math.round(t.at('PARTS') / 100 * 3), hurt(t).off), face = t => LOW + live(t, 'WATER', 3, 60, 60);

S88TableLook('clarinet', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'winds', player: 'builtin', selfWhy: 'Built-in rubber lips, bellows, and nine hinged key fingers',
    wide: 2.4, range: [50, 91], front: [0, 0, 1], mouth: [0, TOP, 0],
    holes: [L1, L2, L3, R1, R2, R3].map((bit, i) => { const [a, y, r] = HOLES[bit] ?? [0, 0, 0]; const p = place(a, wide(y) + 0.3, y); return [p[0], p[1], p[2], Math.max(0.8, r * 2), i < 3 ? 0 : 1, (i % 3) + 1, i + 1]; }),
  }) : {}),
  ends: { in: [[-6, 84, 0], [10.5, 1, -4]], out: [[10.5, 1, 4]] }, front: true,
  shapes(K) {
    const made = {}, out = (a, r, y) => K.mul(K.at(...place(a, r, y)), K.mul(K.turn(-a), K.roll(PI / 2))), band = (r, y, h, fat = 0.12) => [[r, y - h], [r + fat, y - h + 0.06], [r + fat, y + h - 0.06], [r, y + h]];
    const pipe = (from, to) => K.lathe([[0.75, from], [wide(from), from], ...Array.from({ length: 21 }, (_, i) => { const y = from + 0.02 + (to - from - 0.04) * i / 20; return [wide(Math.min(y, to - 0.01)), y]; }), [0.75, to]], 40);
    const cup = r => K.lathe([[r * 0.98, 0], [r * 1.06, 0.1], [r * 0.98, 0.24], [r * 0.5, 0.36], [0.001, 0.38]], 28), hoop = r => K.lathe([[r, 0], [r + 0.2, 0], [r + 0.22, 0.08], [r + 0.16, 0.16], [r, 0.16], [r, 0]], 28), wire = (pts, r = 0.15) => K.tube(pts, r, 8), sphere = (r, n = 10) => K.lathe(Array.from({ length: n + 1 }, (_, i) => { const a = -PI / 2 + PI * i / n; return [Math.max(0.0005, Math.cos(a) * r), Math.sin(a) * r]; }), n + 4);
    // ---- the keys on rods, each about its own rod
    const posts = { 1: [], 2: [] }, stud = (on, a, y, r) => posts[on].push([wire([place(a, wide(y) - 0.1, y), place(a, wide(y) + r, y)], 0.17)], [sphere(0.3), K.at(...place(a, wide(y) + r, y))], [K.lathe([[0.32, 0], [0.32, 0.12], [0.17, 0.16]], 14), out(a, wide(y), y)]);
    for (const [name, q] of Object.entries(RODS)) {
      const h = hinge(q), from = K.at(-h[0], 0, -h[2]), put = m => K.mul(from, m), list = [[K.lathe([[0.2, q.rod[0] + 0.3], [0.2, q.rod[1] - 0.3]], 12)]];
      const arm = (a, y, r0, thick) => { const m = (a + q.ha) / 2, lift = 0.55 + 0.35 * Math.abs(a - q.ha); list.push([wire([place(a, r0, y), place(a + (m - a) * 0.6, wide(y) + lift, y), place(m + (q.ha - m) * 0.4, wide(y) + lift, y), [h[0], y, h[2]]].map(p => minus(p, [h[0], 0, h[2]])), thick)]); };
      for (const [a, y, r] of q.pads || []) { list.push([cup(r), put(out(a, wide(y) + 0.16, y))]); arm(a, y, wide(y) + 0.45, 0.17); }
      for (const [a, y] of q.rings || []) { list.push([hoop(0.5), put(out(a, wide(y) + 0.05, y))]); const s = a + Math.sign(q.ha - a) * 0.42; arm(s, y, wide(y) + 0.14, 0.15); }
      for (const [a, y, w, high, far] of q.plates || []) { list.push([K.box(w, 0.2, high, 0.09), put(out(a, wide(y) + far, y))]); arm(a, y, wide(y) + far - 0.05, 0.17); }
      if (q.arc) { const [y, to] = q.arc; list.push([wire(Array.from({ length: 9 }, (_, i) => minus(place(q.ha + (to - q.ha) * i / 8, wide(y) + 0.5, y + 0.7), [h[0], 0, h[2]])), 0.13)]); if (y < q.rod[0]) list.push([K.lathe([[0.2, y + 0.5], [0.2, q.rod[0] + 0.4]], 12)]); }
      made['rod_' + name] = K.join(...list); for (const y of q.rod) stud(q.on, q.ha, y, wide(q.rod[0] + 2) + 0.55 - wide(y));
    }
    // ---- the keys on pins
    for (const [name, q] of Object.entries(ROCKS)) {
      const pad = q.pad[0] - q.y, [ty, w, high, aside] = q.plate;
      made['rock_' + name] = K.join([K.lathe([[0.2, -0.5], [0.2, 0.5]], 12), K.tip(PI / 2)], [cup(q.pad[1]), K.mul(K.at(0, pad, -0.34), K.roll(PI / 2))], [wire([[0, pad, 0], [0, pad * 0.85, 0.16], [0, 0, 0.12], [aside * 0.5, ty * 0.6, 0.12], [aside, ty, 0.05]], 0.16)], [K.box(w, high, 0.18, 0.08), K.at(aside, ty, 0.14)]);
      for (const s of [-1, 1]) posts[2].push([wire([place(q.a + s * 0.36, wide(q.y) - 0.1, q.y), place(q.a + s * 0.36, wide(q.y) + 0.5, q.y)], 0.15)], [sphere(0.24), K.at(...place(q.a + s * 0.36, wide(q.y) + 0.5, q.y))]);
    }
    // ---- what stands still on the joints: the holes, each with its rim, and the bigger wells under the pads
    const holes = { 1: [], 2: [] }, rims = { 1: [], 2: [] }, hole = (a, y, r, on) => { holes[on].push([K.lathe([[r, 0.13], [0.001, 0.13]], 22), out(a, wide(y), y)]); rims[on].push([K.lathe([[r + 0.13, -0.12], [r + 0.13, 0.10], [r + 0.05, 0.16], [r, 0.12]], 24), out(a, wide(y), y)]); };
    for (const [a, y, r] of Object.values(HOLES)) hole(a, y, r, y < 34.9 ? 1 : 2); for (const q of Object.values(RODS)) for (const [a, y, r] of q.pads || []) hole(a, y, r * 0.78, q.on); for (const q of Object.values(ROCKS)) hole(q.a, q.pad[0], q.pad[1] * 0.7, 2);
    // ---- the mouthpiece: a round tube that is cut to a wedge in front and quite flat behind, where the reed lies
    const from = JOINT[4], front = y => (y < 65.6 ? 1.38 : 1.38 - 2.42 * Math.pow((y - 65.6) / (TOP - 65.6), 0.92)), half = y => 1.38 - 0.68 * Math.pow(Math.max(0, (y - 65) / 5), 1.3);
    const beak = K.sheet((u, v) => { const y = from + (TOP - from) * v, a = u * 2 * PI, f = front(y), b = -1.38, z = (f + b) / 2 + (f - b) / 2 * Math.sin(a); return [Math.cos(a) * half(y), y, Math.max(z, y > 63.4 ? -1.1 : -1.1 - (63.4 - y))]; }, 56, 40, 0.02);
    // the reed: as thick as a coin at its heel and as a hair at its tip, and cut round like a thumb nail there
    const reed = K.sheet((u, v) => { const y = 7 * v, th = v < 0.42 ? 0.30 : 0.30 * Math.pow(Math.max(0, 1 - (v - 0.42) / 0.58), 1.25) + 0.012, w = 0.58 + 0.10 * v, s = u * 4, x = s < 1 ? -w + 2 * w * s : s < 2 ? w : s < 3 ? w - 2 * w * (s - 2) : -w, k = Math.abs(x) / w, z = s < 1 ? 0 : s < 2 ? -(s - 1) * th * 0.75 : s < 3 ? -th * (1 - 0.25 * k * k) : -(4 - s) * th * 0.75; return [x, y - 0.18 * k * k * v, z]; }, 48, 24, 0.004);
    const ringAt = (y, r) => [K.lathe(band(r, y, 0.32, 0.1), 36), K.at(0, 0, 0)], screw = y => [K.join([K.lathe([[0.13, -0.9], [0.13, 1.1], [0.32, 1.1], [0.32, 1.6], [0.001, 1.62]], 14), K.tip(PI / 2)]), K.at(0, y, -1.62)];
    // ---- fingers: an arm to an elbow over the place, a rubber tip that points at it. Made as it lies when it is pressed
    FINGERS.forEach((f, i) => {
      const [, a, y, far] = f.to[0], [px, pz] = POST[f.post], n = place(a, 1, 0), p = place(a, wide(y) + far, 0), rel = [p[0] - px, 0, p[2] - pz], end = rel.map((v, k) => v + n[k] * 1.9), knee = f.little ? [end[0] * 0.75, 0, end[2] * 0.35] : f.post === 'T' ? [end[0] * 0.5, 0, end[2] * 0.8] : [end[0] * 0.55, 0, end[2] + (end[2] > 0 ? 0.3 : 0.1)];
      const turned = K.mul(K.at(...rel), K.mul(K.turn(-a), K.roll(PI / 2)));
      made['arm' + i] = K.join([wire([[0, 0, 0], knee, end], 0.26)], [K.lathe([[0.36, -0.75], [0.62, -0.7], [0.62, 0.7], [0.36, 0.75]], 20)], [K.lathe([[0.42, 1.7], [0.5, 1.75], [0.5, 2.25], [0.3, 2.35], [0.001, 2.35]], 16), turned]); made['tip' + i] = K.join([K.lathe([[0.001, 0], [0.42, 0.04], [0.64, 0.26], [0.70, 0.7], [0.62, 1.6], [0.45, 1.8], [0.001, 1.8]], 24), turned]);
    });
    const bar = (a, b, h = 1) => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [K.box(l + h, h, h, 0.2), K.mul(K.at((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2), K.turn(Math.atan2(b[2] - a[2], b[0] - a[0])))]; }, Y = H + 3.4;
    return { ...made, posts1: K.join(...posts[1]), posts2: K.join(...posts[2]), holes1: K.join(...holes[1]), holes2: K.join(...holes[2]), rims1: K.join(...rims[1]), rims2: K.join(...rims[2]),
      foot: K.lathe([[0.001, 0], [11, 0], [11.4, 0.5], [11.4, 1.4], [11, 1.8], [0.001, 1.8]], 60), jar: K.lathe([[JAR, 1.8], [JAR, H], [JAR + 0.25, H + 0.3], [JAR + 0.5, H], [JAR + 0.5, H - 0.6]], 60), water: K.lathe([[JAR + 0.12, 0], [JAR + 0.12, 1]], 60), face: K.lathe([[JAR - 0.1, 0], [0.001, 0.02]], 60),
      feet: K.join(...[0, 1, 2].map(i => [K.box(1, LOW - 1.4, 1, 0.2), K.at(Math.cos(i * 2.094) * 3, (LOW + 1.8) / 2, Math.sin(i * 2.094) * 3)])),
      bell: pipe(LOW, JOINT[1]), lip: K.lathe([[3.45, LOW + 0.5], [3.72, LOW + 0.42], [3.78, LOW + 0.1], [3.6, LOW - 0.02], [3.3, LOW]], 44), lower: pipe(JOINT[1], JOINT[2]), upper: pipe(JOINT[2], JOINT[3]),
      barrel: K.lathe([[0.75, JOINT[3]], [1.62, JOINT[3]], [1.68, JOINT[3] + 0.8], [1.5, JOINT[3] + 3.3], [1.66, JOINT[4] - 0.8], [1.6, JOINT[4]], [0.75, JOINT[4]]], 40), ferrule: K.lathe(band(1.5, 0, 0.55, 0.22), 40), narrow: K.lathe(band(1.38, 0, 0.55, 0.22), 40),
      beak, reed, bark: K.box(1.1, 2.6, 0.06, 0.02), tie: K.join(ringAt(63.9, 1.40), ringAt(65.3, 1.38), [K.box(0.5, 2, 0.14, 0.05), K.at(0, 64.6, -1.47)], screw(63.9), screw(65.3)), nut: K.lathe([[1.7, -0.9], [2.0, -0.7], [2.0, 0.7], [1.7, 0.9]], 28),
      under: K.lathe([[0.001, 0], [1, 0], [1, 0.12]], 22),
      // the mouth: two lips that meet round the tip, the cheek over them, the chest
      mouth: K.tube(Array.from({ length: 33 }, (_, i) => { const a = i / 32 * 2 * PI; return [Math.cos(a) * 1.25, 0.28 * Math.cos(2 * a), Math.sin(a) * 1.02]; }), 0.58, 14), skin: K.lathe([[1.5, -0.1], [2.1, 0.7], [2.9, 1.6], [3.0, 2.4]], 32), cheek: K.box(8, 1.1, 8, 0.4), pleat: K.box(6.4, 0.8, 6.4, 0.1), fold: K.box(7.4, 0.3, 7.4, 0.1),
      crack: K.join(...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = i * 0.698 + 0.3 * Math.sin(i * 5), l = 2.2 + 1.8 * Math.abs(Math.sin(i * 7)); return [K.box(l, 0.16, 0.12, 0.03), K.mul(K.tip(a), K.at(0.9 + l / 2, 0, 0))]; })), guide: K.lathe([[0.45, 0], [0.45, 1]], 14), split: K.sheet((u, v) => [Math.sin(v * 9) * 0.10 + (u - 0.5) * 0.16 * Math.sin(v * PI), v - 0.5, 0], 2, 14, 0.01),
      post: K.join([K.lathe([[0.7, 1.8], [0.7, 88], [0.001, 88.4]], 18), K.at(0, 0, -11.6)], [K.box(1, 1, 9, 0.25), K.at(0, 86, -7.4)]),
      // three uprights in the jar for the fingers, and what holds them over its rim to the post
      stand: K.join(...Object.values(POST).map(([x, z]) => [K.lathe([[0.34, 1.8], [0.34, Y + 0.6], [0.001, Y + 0.7]], 14), K.at(x, 0, z)]), bar([POST.L[0], Y, POST.L[1]], [POST.T[0], Y, POST.T[1]], 0.7), bar([POST.R[0], Y, POST.R[1]], [-4.6, Y, -11.6], 0.7), bar([POST.T[0], Y, POST.T[1]], [4.6, Y, -11.6], 0.7), bar([-4.6, Y, -11.6], [4.6, Y, -11.6], 0.9)),
      puff: K.join(...[0, 1, 2, 3].map(i => [K.box(1.5 - 0.1 * (i % 2), 1.1, 0.16, 0.05), K.at(0, 0, 0.12 + i * 0.25)])), paddle: K.box(1.7, 1.2, 0.2, 0.06),
      riser: K.lathe([[0.6, 0], [0.6, H + 6], [0.001, H + 6.2]], 18), spout: K.tube([[0, H + 3, 0], [1.6, H + 4.4, 0], [3.6, H + 4.2, 0], [4.2, H + 2.4, 0]], 0.5, 14), wheel: K.join([K.lathe([[1.7, -0.35], [2.2, -0.3], [2.2, 0.3], [1.7, 0.35]], 28)], [K.box(4, 0.3, 0.5, 0.1)], [K.box(0.5, 0.3, 4, 0.1)]),
      ball: sphere(1, 16), oring: K.join([K.lathe([[1.0, -0.16], [1.3, -0.16], [1.3, 0.16], [1.0, 0.16]], 24), K.roll(PI / 2)]), dark: K.join([K.lathe([[1, 0], [0.001, 0.02]], 20), K.roll(PI / 2)]), sight: K.lathe([[1.6, -1], [1.6, 1]], 24), collar: K.lathe([[1.4, -0.5], [1.95, -0.35], [1.95, 0.35], [1.4, 0.5]], 24), rag: K.lathe([[0.3, -1], [1.2, -0.9], [1.35, -0.4], [1.2, 0], [1.35, 0.5], [1.1, 0.95], [0.3, 1]], 20),
    };
  },
  draw(P, t) {
    const harm = hurt(t), whole = parts(t), told = t.told.length > 9, high = Math.max(1.9, face(t)), does = told ? t.told[0] : 0, shake = told && !t.still ? t.eased(6) : 0, breath = told ? t.eased(2) : 0, tone = t.still || !told ? 0 : t.told[8], k = t.keep, soon = t.action?.notes.length ? 1 : Math.min(1, t.dt * 30), go = (id, to) => (k[id] = (k[id] ?? to) + (to - (k[id] ?? to)) * soon);
    P.part('foot', 'walnut'); P.part('post', 'springSteel'); P.part('feet', 'rubber'); P.part('stand', 'springSteel');
    // ---- a joint, with all that is on it. now: what is pressed there
    const joint = (n, now) => {
      if (n === 0) { P.part('bell', 'grenadilla'); P.part('lip', 'springSteel'); P.part('ferrule', 'springSteel', null, { y: JOINT[1] - 0.6 }); return; }
      if (n === 3) { P.part('barrel', 'grenadilla'); for (const y of [JOINT[3] + 0.5, JOINT[4] - 0.5]) P.part('ferrule', 'springSteel', null, { y }); return; }
      P.part(n === 1 ? 'lower' : 'upper', 'grenadilla'); P.part('rims' + n, 'grenadilla'); P.part('holes' + n, 'flat', 'black'); P.part('posts' + n, 'silver'); P.part(n === 1 ? 'ferrule' : 'narrow', 'springSteel', null, { y: JOINT[n + 1] - 0.5 }); if (n === 1) P.part('ferrule', 'springSteel', null, { y: JOINT[1] + 0.5 });
      for (const [name, q] of Object.entries(RODS)) if (q.on === n) {
        const pressed = go(name, now & q.down ? 1 : 0), h = hinge(q), [a, y] = (q.pads || q.plates)[0], p = minus(place(a, wide(y) + 0.3, 0), [h[0], 0, h[2]]), off = q.up ? 1 - pressed : q.open ? pressed : -pressed; // (a plate goes in, and what it is joined to with it)
        P.in({ x: h[0], z: h[2], turn: swing(p, place(a, 1, 0), 0.34) * off }, () => { P.part('rod_' + name, 'silver'); for (const [a, y, r] of q.pads || []) if (r > 0.6) { const c = minus(place(a, wide(y) + 0.17, y), [h[0], 0, h[2]]); P.part('under', 'leather', [0.62, 0.55, 0.42], { x: c[0], y, z: c[2], turn: -a, roll: PI / 2, size: [r * 0.95, 1, r * 0.95] }); } });
      }
      if (n === 2) for (const [name, q] of Object.entries(ROCKS)) { const c = place(q.a, wide(q.y) + 0.5, q.y); P.in({ x: c[0], y: c[1], z: c[2], turn: -q.a, roll: 0.34 / (q.pad[0] - q.y) * go(name, now & q.down ? 1 : 0) }, () => P.part('rock_' + name, 'silver')); }
    };
    // ---- the pipe, and what was taken off it beside the jar
    P.in({ y: shake * 0.3 }, () => {
      for (let n = whole; n < 4; ++n) if (!(whole === 3 && n === 3)) joint(n, does);
      P.in({ y: 62.95, z: -1.13, roll: -0.012 * (told ? 0.4 + 1.6 * t.eased(1) : 1) }, () => { P.part('reed', 'cane'); P.part('bark', 'cane', [0.62, 0.43, 0.18], { y: 1.5, z: -0.29 }); });
      P.part('tie', 'springSteel'); P.part('beak', 'glass', [0.90, 0.95, 0.97]); // (a crystal one, as some players have: the reed is seen through it from the front)
      P.part('nut', 'rubber', 'blue', { y: whole === 3 ? JOINT[4] : JOINT[whole + 1] });
      // ---- what hands have done to it
      if (harm.crack) { const y = along(harm.at)[1]; if (y > (whole === 3 ? JOINT[4] : JOINT[whole]) + 0.5) P.part('split', 'grenadilla', [0.62, 0.40, 0.24], { x: wide(y) + 0.06, y, turn: -PI / 2, size: [0.5 + harm.crack * 0.5, 3 + harm.crack, 1] }); }
      for (const [what, much, where] of t.lies) {
        const y = along(where / 100)[1], r = wide(y); if (y < (whole === 3 ? JOINT[4] : JOINT[whole]) + 0.5) continue;
        if (what === 'hole') { P.part('dark', 'flat', 'black', { x: r + 0.03, y, turn: -PI / 2, size: [much / 20, much / 20, 1] }); P.part('oring', 'rubber', 'blue', { x: r + 0.05, y, turn: -PI / 2, size: Math.max(0.5, much / 20) }); }
        else {
          const long = 1.2 + much * 0.35; P.part('sight', 'glass', [0.85, 0.92, 0.95], { y, size: [1, long, 1] }); for (const s of [-1, 1]) P.part('collar', 'rubber', 'blue', { y: y + s * long });
          if (what === 'rag') P.part('rag', 'damperFelt', 'red', { y, size: [1.25, long * 0.92, 1.25] }); else for (let i = 0; i < Math.min(12, much); ++i) P.part('ball', 'enamel', [[0.1, 0.35, 0.3], [0.45, 0.06, 0.05], [0.75, 0.6, 0.2], [0.85, 0.86, 0.9]][i % 4], { x: 0.5 * (i % 2 ? 1 : -1), z: 1.25, y: y - long + 0.7 + (2 * long - 1.4) * (i + 0.5) / Math.min(12, Math.ceil(much)), size: 0.62 });
        }
      }
    });
    // (a joint that was taken off stands on its end)
    if (whole >= 1) P.in({ x: 17, y: -LOW + 0.1 }, () => joint(0, 0)); if (whole >= 2) P.in({ x: 19, z: 8, y: -JOINT[1] + 0.1 }, () => joint(1, 0)); if (whole >= 3) { P.in({ x: 17, z: -8, y: -JOINT[2] + 0.1 }, () => joint(2, 0)); P.in({ x: 24, z: 0, y: -JOINT[3] + 0.1 }, () => joint(3, 0)); }
    // ---- the fingers: over what each has to press next, and down on it
    FINGERS.forEach((f, i) => {
      const at = f.to.filter(q => (does & q[0]) === q[0]).pop(), home = f.to[0], q = at || f.to.find(o => o[0] === k['was' + i]) || home; k['was' + i] = q[0];
      const down = go('f' + i, at ? 1 : 0), y = go('y' + i, q[2]), [px, pz] = POST[f.post], n = place(home[1], 1, 0), p = place(home[1], wide(home[2]) + home[3], 0), rel = [p[0] - px, 0, p[2] - pz];
      // (it goes round the pipe to where that is: turned on its upright, and as much longer as its joint lets it)
      const g = place(go('a' + i, q[1]), wide(q[2]) + q[3], 0), to = [g[0] - px, g[2] - pz], round = Math.atan2(to[1], to[0]) - Math.atan2(rel[2], rel[0]), reach = go('l' + i, Math.max(0.8, Math.min(1.3, Math.hypot(...to) / Math.hypot(rel[0], rel[2]))));
      P.in({ x: px, y, z: pz, turn: swing(rel, n, (1 - down) * 1.0) - Math.atan2(Math.sin(round), Math.cos(round)) }, () => { const size = [reach, 1, reach]; P.part('arm' + i, 'springSteel', null, { size }); P.part('tip' + i, 'rubber', 'red', { size }); });
      // (its bellows sits between the arm and a paddle that stands still, and fills to push it)
      const e = [rel[0] + n[0] * 2.4, 0, rel[2] + n[2] * 2.4], a = Math.atan2(n[0], n[2]); if (!f.little && f.post !== 'T') { const c = [px + e[0] * 0.3, y, pz + e[2] * 0.3 + 0.45]; P.in({ x: c[0], y: c[1], z: c[2], turn: -a }, () => { P.part('puff', 'rubber', null, { size: [1, 1, 0.75 + 0.6 * down] }); P.part('paddle', 'beech', null, { z: 1.3 }); }); }
    });
    // ---- the player
    const tall = 9 - 4 * breath, lipsAt = 68.5, from = 71.2; P.part('mouth', 'rubber', 'red', { y: lipsAt, z: -0.52, size: [1 - 0.03 * breath, 1, 1 - 0.05 * breath] }); P.part('skin', 'rubber', 'red', { y: lipsAt + 0.2, z: -0.4 });
    P.part('cheek', 'beech', null, { y: from }); for (let i = 0; i < 5; ++i) { const y = from + 0.7 + tall * (i + 0.5) / 5; P.part('pleat', 'rubber', null, { y, size: [1, tall / 4, 1] }); P.part('fold', 'rubber', 'red', { y: y + tall / 10 }); }
    P.part('cheek', 'beech', null, { y: from + 1.2 + tall }); P.part('guide', 'springSteel', null, { y: from + 1.7 + tall, size: [1, 85.6 - from - 1.7 - tall, 1] }); // (its lid is held from above, and slides there)
    // ---- the water and its tap. Its bubbles come out of the hole that is open
    P.in({ x: TAP[0] }, () => { P.part('riser', 'brass'); P.part('spout', 'brass'); P.part('wheel', 'rubber', 'blue', { y: TAP[1] + 2.2, turn: high * 0.35 }); });
    const gone = told ? t.told[7] : 0; if (k.count !== gone) { if (k.count != null && gone) (k.air ||= []).push({ a: t.dice(gone) * 1.4 - 0.7, y: LOW + Math.max(t.told[9], whole === 1 ? 10.4 : whole === 2 ? 30.9 : 0), out: 2.2, r: 0.32 + 0.4 * t.dice(gone + 9) }); k.count = gone; }
    if (k.air) k.air = k.air.filter(q => { q.y += t.dt * 26; q.out = Math.min(8, q.out + t.dt * 9); if (q.y > high - q.r) return false; const a = q.a + 0.12 * Math.sin(q.y * 1.1); P.part('ball', 'springSteel', [0.86, 0.95, 0.97], { x: Math.sin(a) * q.out, z: Math.cos(a) * q.out, y: q.y, size: [q.r * 1.2, q.r * 0.8, q.r * 1.2] }); return true; });
    P.light(0, Math.max(LOW + 8, high), 7, 30, 'sound', Math.min(0.45, tone * 0.6));
    if (harm.leak) { P.in({ y: harm.leak, z: JAR + 0.6 }, () => P.part('crack', 'enamel', [0.92, 0.97, 0.98])); if (high > harm.leak + 0.6) P.part('guide', 'steel', [0.80, 0.93, 0.95], { y: 1.7, z: JAR + 1.4, size: [0.8, harm.leak - 1.7, 0.8] }); }
    P.part('jar', 'glass', [0.90, 0.95, 0.94]); P.part('water', 'blur', [0.05, 0.42, 0.46], { glow: 0.25, y: 1.9, size: [1, Math.max(0.01, high - 1.9), 1] }); P.part('face', 'water', [0.30, 0.95, 1], { y: high, how: [0, 0, 12] });
  },
  /** what a hand can take hold of: the tap, the ring that takes it apart, the pipe to be hit, and what was put in it */
  grips(t) {
    const whole = parts(t), list = [{ dial: 'WATER', at: [TAP[0], TAP[1] + 2.2, 0], by: [0, 20, 0] }, { dial: 'PARTS', tap: true, at: [0, whole === 3 ? JOINT[4] : JOINT[whole + 1], 2] }];
    if (whole < 3) list.push({ part: 0, along: 0.3, at: [0, LOW + LONG * 0.7, 2], r: 24 });
    t.lies.forEach((q, i) => list.push({ lies: i, at: along(q[2] / 100), way: f => along(f / 100) }));
    return list;
  },
});
})();
