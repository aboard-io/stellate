// The alto saxophone as it is drawn, from curves: one cone bent into a neck, a body, a bow and a bell, on a board. Its bow is glass, so the water in it is seen.
// Ten rubber fingers on a rail press its keys, and a pair of rubber lips on a bellows blows it. Which finger is down, where the reed, the breath and the
// water are, is the engine's (src/stellate88/table/Saxophone.h, which has the same measures). What a hand can move is blue.
//
// Seen from +z: its player is at -x, the bell looks up at +x. A place on it is how far along its middle, cm from the tip of the reed. An angle about it is 0 in front, and
// grows towards the bell.
(function () {
'use strict';
const PI = Math.PI, NECK = 9, BODY = 27, BOW = 77, BELL = 93, LONG = 117, FLOOR = 36.8, BRASS = [0.86, 0.61, 0.25], NICKEL = [0.74, 0.75, 0.77], TAP = [22, 82, -7], RAIL = [-8.4, 5.6];
const OCT = 1, L1 = 2, L2 = 4, L3 = 8, R1 = 16, R2 = 32, R3 = 64, GIS = 128, EB = 256, C = 512, CIS = 1024, B = 2048, BB = 4096, SIDE = 8192, PD = 1 << 14, PEB = 1 << 15, PF = 1 << 16, SE = 1 << 17, FIS = 1 << 18;
const mix = (a, b, f) => a + (b - a) * f, bez = (p, f) => { const g = 1 - f, w = [g * g * g, 3 * g * g * f, 3 * g * f * f, f * f * f]; return [0, 1].map(k => p.reduce((s, q, i) => s + q[k] * w[i], 0)); };
/** the middle of it, s cm from the tip: [x, high] */
const way = s => (s < NECK ? [mix(-21, -12.6, s / NECK), mix(92.4, 95.6, s / NECK)] : s < BODY ? bez([[-12.6, 95.6], [-6, 98.2], [0, 100.6], [0, 92]], (s - NECK) / (BODY - NECK)) : s < BOW ? [0, 92 - (s - BODY)]
  : s < BELL ? [5.2 - 5.2 * Math.cos((s - BOW) / (BELL - BOW) * PI), 42 - 5.2 * Math.sin((s - BOW) / (BELL - BOW) * PI)] : bez([[10.4, 42], [10.4, 50], [11.6, 58], [14.6, 66]], (s - BELL) / (LONG - BELL)));
/** how wide it is there, from the middle to the wall */
const wide = s => (s < NECK ? mix(0.75, 1.35, Math.min(1, s / 5)) : s < BODY ? mix(0.75, 1.2, (s - NECK) / (BODY - NECK)) : s < BOW ? mix(1.25, 2.7, (s - BODY) / (BOW - BODY)) : s < BELL ? mix(2.7, 3.2, (s - BOW) / (BELL - BOW)) : 3.2 + 0.9 * (s - BELL) / (LONG - BELL) + 1.9 * Math.pow((s - BELL) / (LONG - BELL), 6));
/** a place on its skin: s along it, a round it, off over it */
const skin = (s, a, off = 0) => { const [x, y] = way(s), r = wide(s) + off; return [x + Math.sin(a) * r, y, Math.cos(a) * r]; };
// the pads: [which finger's bit, along, round, how wide, shuts: it stands open until it is pressed]
const PADS = [[BB, 110, 0.1, 2.3, 1], [B, 103.5, -0.05, 2.2, 1], [CIS, 97, 0.2, 1.7, 0], [C, 86.5, 0, 2.1, 1], [EB, 80.2, 0.15, 1.6, 0], [R3, 74.6, 0.2, 1.85, 1], [R2, 70.6, 0.2, 1.75, 1], [R1, 66.7, 0.2, 1.65, 1], [GIS, 61.6, 0.75, 1.15, 0], [L3, 58, 0.2, 1.5, 1],
  [L2, 53.7, 0.2, 1.3, 1], [SIDE, 51, 1.05, 0.8, 0], [L1, 49, 0.2, 0.95, 1], [L2, 46.2, 0.35, 0.85, 1], [PD, 42.6, 0.9, 0.75, 0], [PEB, 40, 0.5, 0.72, 0], [SE, 37.6, 1.0, 0.7, 0], [PF, 35.2, 0.55, 0.66, 0], [FIS, 33, 1.0, 0.6, 0], [OCT, 21, 0, 0.42, 0]];
// the fingers: what each presses, and where that is touched: [bits, along, round, pearl]
const FINGERS = [[L1, 47.4], [L2, 51.6], [L3, 56.2], [R1, 64.4], [R2, 68.6], [R3, 72.8], [GIS | CIS | B | BB, 60.2], [C | EB, 77], [PD | PEB | PF | SE | FIS | SIDE, 40.5], [OCT, 32]], ROUND = -0.95;
const hurt = t => { const n = t.told.length > 11, d = n ? t.told[11] : 0; return { off: n ? t.told[10] : 0, dent: Math.floor(d), at: (d % 1) / 0.99 * LONG }; }, parts = t => Math.max(Math.round(t.at('PARTS') / 100 * 3), hurt(t).off);
const CUT = [LONG, BOW, BODY, NECK], JOINT = [BELL + 3, BODY + 1.4, NECK + 1.6];

S88TableLook('saxophone', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'winds', player: 'builtin', selfWhy: 'Built-in rubber lips, bellows, and ten key fingers on rail',
    wide: 2.6, range: [49, 80], front: [0, 0, 1], mouth: [-20, 96, 0],
    holes: FINGERS.slice(0, 6).map(([, s], i) => [...skin(s, ROUND, 1.3), .72, i < 3 ? 0 : 1, (i % 3) + 1, i + 1]),
  }) : {}),
  ends: { in: [[-23.6, 100, 3.6], [24, 1.6, 9]], out: [[24, 1.6, 12]] }, front: true,
  shapes(K) {
    /** the tube from s to s, its skin and its inside, as thick as `off` says */
    const tube = (from, to, off = 0, n = 30) => K.sheet((u, v) => {
      const s = mix(from, to, v), e = 0.4, p = way(Math.max(0, s - e)), q = way(Math.min(LONG, s + e)), l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l, a = u * 2 * PI, r = wide(s) + off, c = way(s);
      return [c[0] + nx * Math.cos(a) * r, c[1] + ny * Math.cos(a) * r, -Math.sin(a) * r];
    }, 40, n, 0.05);
    // the water in the bow up to a height: the tube a little smaller, and level where it ends
    const pool = high => {
      const at = (s, a) => { const p = way(s - 0.2), q = way(s + 0.2), l = Math.hypot(q[0] - p[0], q[1] - p[1]), c = way(s), r = wide(s) - 0.2; return [c[0] + (q[1] - p[1]) / l * Math.cos(a) * r, c[1] - (q[0] - p[0]) / l * Math.cos(a) * r, -Math.sin(a) * r]; };
      const all = Array.from({ length: 121 }, (_, i) => mix(BOW + 0.3, BELL - 0.3, i / 120)).filter(s => Math.min(at(s, 0)[1], at(s, PI)[1], way(s)[1]) < high), from = all[0] ?? 85, to = all[all.length - 1] ?? 86;
      return K.sheet((u, v) => { const p = at(mix(from, to, v), u * 2 * PI); return [p[0], Math.min(p[1], high), p[2]]; }, 40, 40, 0.04);
    };
    const out = (s, a, off = 0) => K.mul(K.at(...skin(s, a, off)), K.mul(K.turn(-a), K.roll(PI / 2))), wire = (pts, r = 0.15) => K.tube(pts, r, 8), ball = (r, n = 10) => K.lathe(Array.from({ length: n + 1 }, (_, i) => [Math.max(0.001, r * Math.sin(i / n * PI)), -r * Math.cos(i / n * PI)]), 18);
    // a ring round the tube, where two parts meet or the bell ends
    const band = (s, h, fat) => { const [x, y] = way(s), p = way(s - 0.4), q = way(Math.min(LONG, s + 0.4)), lean = Math.atan2(q[0] - p[0], q[1] - p[1]), r = wide(s); return [K.lathe([[r - 0.05, -h], [r + fat, -h * 0.7], [r + fat, h * 0.7], [r - 0.05, h]], 40), K.mul(K.at(x, y, 0), K.tip(-lean))]; };
    const wells = [], works = [], upper = [], neck = [], group = s => (s < BODY ? neck : s < BOW ? works : wells);
    for (const [, s, a, r] of PADS) {
      const off = r * r / (2 * wide(s) + 0.2) * 0.4; // (the chimney stands on a round tube)
      group(s).push([K.lathe([[r * 0.86, -off - 0.3], [r * 0.86, 0.28], [r * 0.80, 0.28], [r * 0.78, -off - 0.3]], 30), out(s, a)]);
      // the arm that carries the cup, to an axle on the player's side
      if (s > BODY) { const m = skin(s, a, 0.95), e = skin(s, -0.75, 0.9); group(s).push([wire([m, [(m[0] + e[0]) / 2 - 0.1, m[1], Math.max(m[2], e[2]) + 0.35], e], 0.17)], [ball(0.24), K.at(...m)]); }
    }
    // the long axles, and the little posts they turn in
    for (const [from, to] of [[34, 45], [46, 62], [63, 76]]) { works.push([wire([skin(from, -0.75, 0.9), skin(to, -0.75, 0.9)], 0.22)]); for (const s of [from, (from + to) / 2, to]) works.push([wire([skin(s, -0.75, -0.1), skin(s, -0.75, 0.9)], 0.16)], [ball(0.32), K.at(...skin(s, -0.75, 0.9))]); }
    wells.push([wire([skin(96, -0.75, 0.9), skin(112, -0.75, 0.9)], 0.2)]); for (const s of [96, 104, 112]) wells.push([wire([skin(s, -0.75, -0.1), skin(s, -0.75, 0.9)], 0.16)]);
    neck.push([wire([skin(21, 0, 0.8), skin(24, 0, 1.0), skin(28.5, -0.3, 0.9), skin(32, -0.75, 0.9)], 0.16)]);
    // what a finger lies on: a pearl in a cup, on an arm of its own
    FINGERS.forEach(([, s], i) => { const p = skin(s, ROUND, 1.0); works.push([K.lathe([[0.001, -0.12], [0.62, -0.12], [0.72, 0.1], [0.6, 0.12]], 22), out(s, ROUND, 1.0)], [wire([p, skin(s, -0.75, 0.9)], 0.16)]); });
    const brace = [K.lathe([[1.0, -0.12], [1.25, -0.12], [1.25, 0.12], [1.0, 0.12]], 24), K.mul(K.at(6.6, 56, 0), K.roll(PI / 2))];
    const reed = K.box(6.4, 0.16, 1.2, 0.05), lean = Math.atan2(3.2, 8.4);
    return {
      board: K.box(50, 1.8, 28, 0.6), cork: K.lathe([[0.9, -1.4], [1.0, -1.3], [1.0, 1.3], [0.9, 1.4]], 24),
      beak: K.sheet((u, v) => { const s = NECK * v, [x, y] = way(s), r = wide(s), a = u * 2 * PI, top = s < 4.4 ? mix(0.1, 1.35, s / 4.4) : 1.35; return [x, y + (Math.cos(a) > 0 ? top : 1.0) * Math.cos(a) * (Math.cos(a) > 0 ? 1 : 0.62), Math.sin(a) * r]; }, 40, 24, 0.05),
      reed: K.join([reed, K.mul(K.at(-17.5, 92.92, 0), K.tip(lean))]), tie: K.join(...[5.6, 7.2].map(s => { const [x, y] = way(s); return [K.lathe([[1.42, -0.3], [1.55, -0.24], [1.55, 0.24], [1.42, 0.3]], 32), K.mul(K.at(x, y, 0), K.tip(-PI / 2 + lean))]; })),
      neck: tube(NECK, BODY), body: tube(BODY, BOW, 0, 24), bow: tube(BOW, BELL, 0, 40), bell: tube(BELL, LONG, 0, 40), inside: tube(BELL + 1, LONG - 0.1, -0.09, 40),
...Object.fromEntries(Array.from({ length: 9 }, (_, i) => ['fill' + i, pool(FLOOR - 2.4 + i * 0.95)])),
      rim: K.join(band(LONG - 0.15, 0.22, 0.3)), rings: K.join(band(BOW, 0.5, 0.22), band(BELL, 0.5, 0.22)), collar: K.join(band(BODY + 0.4, 0.7, 0.35)), nut: K.lathe([[0.3, 0], [0.9, 0], [0.9, 1.0], [0.3, 1.0]], 20),
      neckworks: K.join(...neck), works: K.join(...works), wells: K.join(...wells), brace: K.join(brace, [wire([[2.4, 56, 0], [5.6, 56, 0]], 0.2)], [wire([[7.7, 56, 0], [9.2, 56, 0]], 0.2)]),
      cup: K.lathe([[1, 0], [1.05, 0.08], [1.0, 0.24], [0.55, 0.34], [0.25, 0.42], [0.001, 0.42]], 32), pad: K.lathe([[0.001, 0], [0.94, 0], [0.94, 0.06]], 28), pearl: K.lathe([[0.62, 0.05], [0.5, 0.2], [0.001, 0.26]], 22),
      stand: K.join([K.lathe([[1.5, 1.8], [1.5, 2.6], [0.8, 3.4], [0.8, 32], [0.001, 32]], 24), K.at(5.2, 0, -5)], [wire([[5.2, 31.5, -5], [5.2, 34.4, -3.4], [5.2, 35.6, -1.6]], 0.6)], ...[-1, 1].map(s => [wire([[5.2 + s * 3.8, 40.2, -3.4], [5.2 + s * 2.6, 36.6, -1.6], [5.2, 35.6, -1.6]], 0.5)]), [wire([[5.2, 30, -5], [1, 60, -6], [0, 80, -5.4], [0, 80.4, -1.8]], 0.5)]),
      rail: K.join([K.lathe([[0.55, 1.8], [0.55, 90], [0.001, 90.4]], 18), K.at(RAIL[0], 0, RAIL[1])], [K.lathe([[1.6, 0], [1.6, 0.8], [0.6, 1.4]], 24), K.at(RAIL[0], 1.8, RAIL[1])]),
      // a finger: a clamp on the rail, a bellows and a rod with a rubber tip, along x from the rail
      clamp: K.box(2, 1.5, 2, 0.3), puff: K.join(...[0, 1, 2].map(i => [K.box(0.5, 1.5 - 0.2 * (i % 2), 1.5 - 0.2 * (i % 2), 0.1), K.at(0.3 + i * 0.5, 0, 0)])), rod: K.join([K.lathe([[0.22, 0], [0.22, 1], [0.001, 1]], 12), K.tip(-PI / 2)]),
      tip: K.join([K.lathe([[0.4, 0], [0.62, 0.3], [0.62, 1.0], [0.4, 1.4], [0.001, 1.5]], 18), K.tip(-PI / 2)]),
      mouth: K.join([K.tube(Array.from({ length: 33 }, (_, i) => { const a = i / 32 * 2 * PI; return [0.15 * Math.cos(2 * a), Math.cos(a) * 1.05, Math.sin(a) * 1.25]; }), 0.55, 14), K.at(0, 0, 0)]), cheek: K.tube([[0, 0, 0], [-2.2, 0, 0], [-3, 1.6, 0], [-3, 4.6, 0]], 1.5, 20),
      lid: K.box(6, 1, 6.4, 0.4), pleat: K.box(4.8, 0.8, 5.2, 0.1), fold: K.box(5.6, 0.3, 6, 0.1), post: K.join([K.lathe([[0.7, 1.8], [0.7, 110], [0.001, 110.4]], 18), K.at(-23.5, 0, -6)], [K.box(1, 1, 6.4, 0.2), K.at(-23.5, 109, -3)], [K.box(1, 1, 5, 0.2), K.at(-23.5, 97, -4)]), guide: K.lathe([[0.4, 0], [0.4, 1]], 14),
      riser: K.join([K.lathe([[0.6, 1.8], [0.6, TAP[1]], [0.001, TAP[1]]], 18), K.at(TAP[0], 0, TAP[2])], [K.tube([[TAP[0], TAP[1] - 3, TAP[2]], [21, TAP[1] - 1, -5], [17, TAP[1] - 1.4, -1.5], [15.2, TAP[1] - 5, 0]], 0.5, 14)]), wheel: K.join([K.lathe([[1.7, -0.35], [2.2, -0.3], [2.2, 0.3], [1.7, 0.35]], 28)], [K.box(4, 0.3, 0.5, 0.1)], [K.box(0.5, 0.3, 4, 0.1)]), drops: K.lathe([[0.28, 0], [0.28, 1]], 12),
      dark: K.lathe([[1, 0], [0.001, 0.02]], 20), oring: K.lathe([[1.0, -0.1], [1.35, -0.1], [1.35, 0.18], [1.0, 0.18]], 24), bash: ball(1, 12), rag: K.lathe([[0.001, -1], [0.8, -0.9], [1, -0.3], [0.94, 0.3], [0.8, 0.9], [0.001, 1]], 22), ball: ball(1),
    };
  },
  more(K, name) {
    const patch = { tornBow: [BOW, BELL, 1], tornBody: [BODY, BOW, 2], tornBoth: [BODY, BOW, 3],
      tornNeck: [NECK, BODY, 2], tornShort: [NECK, BODY, 3] }[name];
    if (!patch) return null;
    const [from, to, ends] = patch;
    return K.torn((a, h, dent) => {
      const s = from + h, p = way(s - 0.4), q = way(s + 0.4), [x, y] = way(s);
      const r = wide(s) + dent, d = r * Math.cos(a) / Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [x + (q[1] - p[1]) * d, y - (q[0] - p[0]) * d, -Math.sin(a) * r];
    }, to - from, 20, ends);
  },
  draw(P, t) {
    const told = t.told.length > 10, harm = hurt(t), gone = parts(t), does = told ? t.told[0] : 0, breath = told ? t.eased(2) : 0, tone = t.still || !told ? 0 : t.told[8], level = told ? t.eased(3) : t.v('WATER'), k = t.keep, soon = t.action?.notes.length ? 1 : Math.min(1, t.dt * 30), go = (id, to) => (k[id] = (k[id] ?? to) + (to - (k[id] ?? to)) * soon), shake = told && !t.still ? t.eased(6) : 0;
    P.part('board', 'wood', 'walnut', { y: 0.9 }); P.part('stand', 'metal', 'steel'); P.part('rail', 'metal', 'steel'); P.part('post', 'metal', 'steel');
    // ---- the horn, and what was taken off it beside the board
    const pads = (from, to) => { for (const [bit, s, a, r, open] of PADS) if (s >= from && s < to) {
      const down = go('p' + bit + s, does & bit ? 1 : 0), up = 0.3 + 0.55 * (open ? 1 - down : down) * Math.min(1, 0.5 + r * 0.35), [x, y, z] = skin(s, a, up);
      P.in({ x, y, z, turn: -a, roll: PI / 2 }, () => { P.part('cup', 'metal', BRASS, { size: [r, 1, r] }); P.part('pad', 'felt', [0.52, 0.40, 0.26], { size: [r, 1, r], y: -0.02 }); });
    } };
    const bell = () => { if (harm.off) P.part('tornBow', 'metal', BRASS); else P.part('bow', 'glass', [0.90, 0.95, 0.96]); P.part('bell', 'metal', BRASS); P.part('inside', 'metal', [0.72, 0.50, 0.20]); P.part('rim', 'metal', BRASS); P.part('rings', 'metal', NICKEL); P.part('wells', 'metal', BRASS); pads(BOW, LONG); };
    const body = () => { P.part(harm.off > 1 ? 'tornBoth' : harm.off ? 'tornBody' : 'body', 'metal', BRASS); P.part('works', 'metal', NICKEL); FINGERS.forEach(([, s]) => { const [x, y, z] = skin(s, ROUND, 1.0); P.in({ x, y, z, turn: -ROUND, roll: PI / 2 }, () => P.part('pearl', 'enamel', [0.9, 0.88, 0.84])); }); pads(BODY, BOW); };
    const neck = () => { P.part(harm.off > 2 ? 'tornShort' : harm.off > 1 ? 'tornNeck' : 'neck', 'metal', BRASS); P.part('neckworks', 'metal', NICKEL); P.part('collar', 'metal', NICKEL); pads(NECK, BODY); };
    P.in({ y: shake * 0.25 }, () => {
      if (gone < 1) { bell(); P.part('brace', 'metal', BRASS); } if (gone < 2) body(); if (gone < 3) neck();
      P.part('beak', 'rubber', [0.03, 0.03, 0.034]); P.part('reed', 'wood', [0.80, 0.63, 0.33], { y: -0.06 * (told ? t.eased(1) : 1) }); P.part('tie', 'metal', BRASS);
      { const s = JOINT[Math.min(2, gone)], [x, y] = way(s), z = wide(s) + 0.2; P.in({ x, y, z, roll: PI / 2 }, () => P.part('nut', 'rubber', 'blue')); }
      if (level > 0.2 && gone < 1) P.part('fill' + Math.min(8, Math.floor(level)), 'enamel', [0.10, 0.40, 0.38], { glow: 0.12 });
      // ---- what was done to it
      if (harm.dent > 4 && harm.at < CUT[gone]) { const [x, y, z] = skin(harm.at, 0.7, -0.35); P.part('bash', 'enamel', [0.30, 0.20, 0.08], { x, y, z, size: [0.5 + harm.dent / 60, 0.7 + harm.dent / 50, 0.5] }); }
      for (const [what, much, where] of t.lies) {
        const s = where / 100 * LONG; if (s > CUT[gone]) continue;
        const [x, y, z] = skin(s, 0.62, 0.03), c = way(s), r = wide(s);
        if (what === 'hole') P.in({ x, y, z, turn: -0.62, roll: PI / 2 }, () => { const w = Math.max(0.3, much / 20); P.part('dark', 'flat', 'black', { size: [w, 1, w] }); P.part('oring', 'rubber', 'blue', { size: [w, 1, w] }); });
        else if (what === 'dent') { P.part('bash', 'enamel', [0.30, 0.20, 0.08], { x, y, z: z - 0.3, size: [0.5 + much / 90, 0.8 + much / 80, 0.5] }); P.in({ x, y: y + 1.2 + much / 80, z, turn: -0.62, roll: PI / 2 }, () => P.part('oring', 'rubber', 'blue', { size: 0.45 })); }
        else P.in({ x: c[0], y: c[1] }, () => { P.part('rag', 'felt', 'red', { size: [r * 1.12, 1.4 + much * 0.16, r * 1.12] }); P.in({ z: r * 1.1, roll: PI / 2 }, () => P.part('oring', 'rubber', 'blue', { size: 0.5 })); });
      }
    });
    if (gone >= 1) P.in({ x: 28, y: -FLOOR + 0.4, z: 14 }, bell); if (gone >= 2) P.in({ x: 30, y: -40, z: -6 }, body); if (gone >= 3) P.in({ x: 28, y: -91, z: 24 }, neck);
    // ---- the fingers: each on its clamp, and out to its pearl
    FINGERS.forEach(([bits, s], i) => {
      const on = go('f' + i, does & bits ? 1 : 0), p = skin(s, ROUND, 1.3), dx = p[0] - RAIL[0], dz = p[2] - RAIL[1], far = Math.hypot(dx, dz) - 1.5 - 0.7 * (1 - on);
      P.in({ x: RAIL[0], y: p[1], z: RAIL[1], turn: Math.atan2(dz, dx) }, () => { P.part('clamp', 'dark', 'black'); P.part('puff', 'rubber', 'black', { x: 0.9, size: [0.7 + 0.35 * on, 1, 1] }); P.part('rod', 'metal', 'steel', { size: [far, 1, 1] }); P.part('tip', 'rubber', 'red', { x: far }); });
    });
    // ---- the player
    const tall = 7.4 - 3 * breath, from = 98.6; P.part('mouth', 'rubber', 'red', { x: -20.2, y: 92.7, size: [1, 1 - 0.06 * breath, 1] }); P.part('cheek', 'rubber', 'red', { x: -20.6, y: 92.7 });
    P.in({ x: -23.6 }, () => { P.part('lid', 'wood', 'beech', { y: from - 1 }); for (let i = 0; i < 5; ++i) { const y = from + tall * (i + 0.5) / 5; P.part('pleat', 'rubber', 'black', { y, size: [1, tall / 4, 1] }); P.part('fold', 'rubber', 'red', { y: y + tall / 10 }); } P.part('lid', 'wood', 'beech', { y: from + tall + 0.4 }); P.part('guide', 'metal', 'steel', { y: from + tall + 0.8, size: [1, 108.6 - from - tall - 0.8, 1] }); });
    // ---- the tap over the bell, and what is blown up through the water
    P.part('riser', 'metal', 'brass'); P.part('wheel', 'rubber', 'blue', { x: TAP[0], y: TAP[1] + 0.6, z: TAP[2], turn: level * 0.4 });
    const want = t.v('WATER'), pours = told && want > t.told[3] + 0.3 && gone < 1; if (pours) P.part('drops', 'steel', [0.80, 0.93, 0.95], { x: 15, y: 60, size: [1, TAP[1] - 65, 1] });
    const n = told ? t.told[7] : 0; if (k.count !== n) { if (k.count != null && n) (k.air ||= []).push({ s: 86, a: t.dice(n) * 2 - 1, r: 0.3 + 0.35 * t.dice(n + 9) }); k.count = n; }
    if (k.air) k.air = k.air.filter(q => { q.s += t.dt * 30; if (q.s > BELL + 1) return false; const c = way(q.s); P.part('ball', 'steel', [0.86, 0.95, 0.97], { x: c[0], y: c[1], z: q.a * 1.5 + 0.8, size: q.r }); return true; });
    P.light(17, 74, 4, 30, 'sound', Math.min(0.5, tone * 0.7));
  },
  /** what a hand can take hold of: the tap, the screw that takes it apart, the horn to be hit, and what was put in it */
  grips(t) {
    const gone = parts(t), j = JOINT[Math.min(2, gone)], [x, y] = way(j), at = s => skin(s, 0.62, 0.2), list = [{ dial: 'WATER', at: [TAP[0], TAP[1] + 0.6, TAP[2]], by: [0, 16, 0] }, { dial: 'PARTS', tap: true, at: [x, y, wide(j) + 1] }];
    if (gone < 2) list.push({ part: 0, along: 0.4, at: skin(66, 0.9, 1), r: 24 });
    t.lies.forEach((q, i) => list.push({ lies: i, at: at(q[2] / 100 * LONG), way: f => at(f / 100 * LONG) }));
    return list;
  },
});
})();
