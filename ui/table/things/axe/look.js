// The axe as it is drawn: a post on a gear, a toothed rail along its top with a carriage on it, and the axe, which turns about the
// carriage. A chain brings the gear's turning up to a shaft along the rail, whose worm turns the snail that lifts the axe and lets it drop
// (ui/table/works.js). How far along the rail it stands, how long until it falls and how high what it falls on is, the engine tells (Axe.h).
(function () {
'use strict';
const HINGE = 47.5, HEAD = 5.5, HALF = 3.2, SHAFT = -3.25, W = window.S88Works, FALLS = 0.36;
S88TableLook('axe', {
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const edge = [[-5.5, 0.3], [-2.8, 0.06], [0, 0], [2.8, 0.06], [5.5, 0.3], [3, 4.2], [2.6, 7.6], [-2.6, 7.6], [-3, 4.2]]; // (the blade from its side, eleven across as Axe.h has it: BLADE)
    const side = z => { const m = { v: [], i: [] }, thin = y => z * (0.03 + 0.16 * Math.max(0, y)); m.v.push(0, 4, thin(4), 0, 0, Math.sign(z), 0, 0); edge.forEach(([x, y]) => m.v.push(x, y, thin(y), 0, 0, Math.sign(z), x / 10, y / 10)); edge.forEach((_, i) => { const a = i + 1, b = (i + 1) % edge.length + 1; m.i.push(0, a, b); }); return m; };
    // (and the narrow face all round it, so that it is a wedge and not two leaves)
    const shut = (() => { const m = { v: [], i: [] }, thin = y => 0.03 + 0.16 * Math.max(0, y); edge.forEach(([x, y], i) => { const [p, q] = edge[(i + 1) % edge.length], l = Math.hypot(p - x, q - y), n = [(q - y) / l, (x - p) / l, 0], k = m.v.length / 8; for (const [a, b, z] of [[x, y, -thin(y)], [p, q, -thin(q)], [p, q, thin(q)], [x, y, thin(y)]]) m.v.push(a, b, z, ...n, 0, 0); m.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }); return m; })();
    return {
      ...W.shapes(K), shaft: K.join([K.box(30, 0.6, 0.6, 0.06), K.at(-1.5, 0, 0)]), hangers: K.join(...[-15.4, 12.4].map(x => [K.box(0.8, 1.6, 4.6, 0.15), K.at(x < 0 ? -12.6 : x, 44.7, -1.7)])),
      // (what stands on the carriage and has the snail on it)
      cheek: K.join([K.box(2, 8.6, 0.5, 0.15), K.at(-2.2, 50, -1.72)], [K.box(4, 1.2, 0.6, 0.15), K.at(-1.2, 46.9, -1.8)], [K.join([K.lathe([[0.001, 0], [0.45, 0], [0.45, 2.4], [0.001, 2.4]], 16), K.roll(-Math.PI / 2)]), K.at(-2.2, HINGE + 3.9, -1.5)]),
      grip: K.join([K.lathe([[0.9, -1.9], [1.05, -1.7], [1.05, 1.7], [0.9, 1.9]], 20), K.tip(Math.PI / 2)]),
      tower: K.tower(1.5, 45.4), pole: K.lathe([[1, 0], [1, 1]], 20), rail: K.join([K.box(26.6, 1.5, 3.4, 0.3), K.at(0, 45.9, 0)], ...Array.from({ length: 24 }, (_, i) => [K.box(0.5, 0.5, 0.5, 0.05), K.at((i - 11.5) * 1.05, 46.7, 1.7)])),
      carriage: K.join([K.box(3, 1.2, 3.4, 0.3), K.at(0, 47, 0)], ...[-1, 1].map(s => [K.box(2, 3, 0.6, 0.2), K.at(0, 47.8, s * 1.4)])),
      eye: K.join([K.lathe([[0.001, -2.9], [0.7, -2.9], [0.7, 1.9], [0.001, 1.9]], 20), K.roll(Math.PI / 2)]),
      haft: K.join([K.box(1, 1.5, 0.95, 0.35), K.at(0.5, 0, 0)]), butt: K.join([K.box(5, 1.7, 1.2, 0.4), K.at(-2.5, 0, 0)]), weight: K.join([K.lathe([[0.001, -1.4], [2, -1.4], [2.2, 0], [2, 1.4], [0.001, 1.4]], 28), K.roll(Math.PI / 2)]),
      blade: K.join([side(1)], [side(-1)], [shut], [K.box(5.2, 2.6, 1.9, 0.3), K.at(0, 6.4, 0)]),
    };
  },
  more: W.more,
  draw(P, t) {
    const reach = t.v('REACH'), lift = Math.max(0, (t.told[8] || 0) - HINGE), roof = (t.told[6] || 0) - lift, axe = t.body(0), along = t.eased(7);
    if (lift > 0) P.part('pole', 'metal', 'steel', { y: 45, size: [1, lift + 1, 1] }); P.part('rail', 'metal', 'brass', { y: lift }); // (it stands as high as what it hits asks for, and as the rim that its haft goes over)
    P.part('tower', 'metal', 'steel'); const gone = W.drive(P, t, [-SHAFT, 44.2 + lift], -Math.PI / 2); // (the chain stands square to the rail, and its shaft lies along it)
    P.in({ y: lift }, () => { P.part('hangers', 'metal', 'steel'); P.part('shaft', 'steel', 'steel', { y: 44.2, z: SHAFT, roll: gone }); });
    // (the axe is a body of the engine's. HALF: from its edge to its middle)
    const at = axe || { x: along + reach * 0.4, y: HINGE + lift + reach * 0.9, tip: 1.15 }, end = [at.x - along - Math.sin(at.tip) * (HEAD - HALF), at.y - HINGE - lift + Math.cos(at.tip) * (HEAD - HALF)], long = Math.hypot(...end), tip = Math.atan2(end[1], end[0]), up = Math.min(1, Math.max(0, at.tip / 1.15)), c = W.turned(up, t.told[2] >= 0 ? t.keep.left ?? -1 : -1, Math.min(FALLS, (t.told[3] || 9) * 0.4), t.told[3] || 0);
    P.in({ x: along, y: lift }, () => {
      P.part('carriage', 'metal', 'steel'); P.part('cheek', 'metal', 'steel'); P.part('worm', 'metal', 'brass', { x: -2.2, y: 44.2, z: SHAFT, roll: gone });
      P.in({ y: HINGE }, () => { W.cam(P, 'axe', up, c, -2.4, [12, 6.55]); if (t.v('WAITS') > 0) W.latch(P, [-9.6, 5.5], SHAFT, W.freed(t, FALLS), t.secs); });
      P.in({ y: HINGE, tip }, () => {
        P.part('eye', 'metal', 'brass'); P.part('butt', 'metal', 'steel'); P.part('weight', 'metal', 'steel', { x: -5.4 }); P.part('haft', 'wood', 'beech', { size: [long, 1, 1] }); P.part('grip', 'rubber', 'blue', { x: long * 0.45 });
        P.in({ x: long, tip: at.tip - tip }, () => P.part('blade', 'steel', 'steel', { y: -HEAD + 0.02, how: [t.told[5] || 0] }));
      });
    });
    P.light(reach + along, roof + lift + 5, 0, 14, 'sound', (t.told[5] || 0) * 0.4);
  },
});
})();
