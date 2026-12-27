// The anvil as it is drawn: a tall post on a gear, a chain to a drum, and a rope from that up over a wheel, along the jib, over another and
// down to the anvil, which is as large as it is heavy. A pawl holds the drum until it is knocked out. How far up it is wound, and what is under
// it, the engine tells (Anvil.h).
(function () {
'use strict';
const JIB = 103, DRUM = [-5, 18.4], ROUND = 1.86, WHEEL = 1.66, PAWL = [-9.4, 20.6], W = window.S88Works; // cm: how high the jib is at least; the drum, and how far out the rope lies on it and on the two wheels; where the pawl turns
S88TableLook('anvil', {
  ends: { out: [[2.4, 30, 0]], wheel: [0, 11, 0, 1.6] },
  shapes(K) {
    const horn = [[-1.6, 0.7], [-0.2, 0.62], [0.8, 0.44], [1.5, 0.2], [1.8, 0.04]];
    const flat = (m, z = 0) => [K.join([m, K.roll(Math.PI / 2)]), K.at(0, 0, z)];
    return {
      ...W.shapes(K), line: K.join([K.lathe([[0.16, 0], [0.16, 1]], 8), K.tip(-Math.PI / 2)]), bend: K.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI / 2; return [Math.cos(a) * WHEEL, Math.sin(a) * WHEEL, 0]; }), 0.16, 8),
      turnsOn: K.tube(Array.from({ length: 121 }, (_, i) => { const a = i / 120 * 5 * K.TAU; return [Math.cos(a) * ROUND, Math.sin(a) * ROUND, i / 120 * 1.7 - 0.85]; }), 0.16, 6),
      ratchet: K.join(flat(K.plate(a => 3.1 - 0.5 * (((-a / K.TAU * 18) % 1 + 1) % 1), 0, -0.2, 0.2, 144))), pawl: K.join([K.box(2, 0.5, 0.5, 0.12), K.mul(K.tip(-0.15), K.at(1, 0, 0))], [K.box(2.4, 0.5, 0.5, 0.12), K.mul(K.tip(-0.75), K.at(-1.2, 0, 0))], flat(K.lathe([[0.001, -0.5], [0.45, -0.5], [0.45, 0.5], [0.001, 0.5]], 16))),
      trip: K.join(flat(K.plate(() => 1.9, 0, -0.2, 0.2, 48)), [K.box(1.5, 0.7, 0.4, 0.1), K.at(2.4, 0, 0)], flat(K.lathe([[0.001, -0.6], [0.4, -0.6], [0.4, 0.6], [0.001, 0.6]], 14))),
      cheeks: K.join(...[-1, 1].map(s => [K.box(1.6, 6.4, 0.5, 0.2), K.at(-5, 17.4, s * 1.45 + 1)]), [K.box(5, 1, 3.4, 0.2), K.at(-2.6, 14.6, 1)], [K.box(1, 9.4, 0.5, 0.15), K.at(-9.4, 18.6, -1.2)], [K.box(8.4, 0.9, 0.5, 0.15), K.at(-9.4, 14.7, -1.2)], [K.box(0.9, 2.2, 0.5, 0.15), K.at(-13.4, 15.6, -1.2)]),
      jibEnd: K.join(...[-1, 1].map(s => [K.box(1.4, 4.4, 0.4, 0.12), K.at(-0.1, 1.4, s * 0.95)]), [K.box(1.6, 1, 2.2, 0.2), K.at(-1, -0.2, 0)]),
      tower: K.tower(1.7, 104.6, 11), pole: K.lathe([[1.2, 0], [1.2, 1]], 20), jib: K.join([K.box(1, 1.6, 1.8, 0.3), K.at(0.5, 0, 0)]), stay: K.join([K.lathe([[0.4, 0], [0.4, 1]], 12), K.tip(-Math.PI / 2)]), tail: K.join([K.box(5.4, 1.6, 1.8, 0.3), K.at(-3, 0, 0)], ...[-1, 1].map(s => [K.box(1.4, 4, 0.4, 0.12), K.at(-5, 1.4, s * 0.95)])),
      drum: K.join([K.lathe([[0.001, -1.3], [2.6, -1.3], [2.6, -1], [1.7, -1], [1.7, 1], [2.6, 1], [2.6, 1.3], [0.001, 1.3]], 32), K.roll(Math.PI / 2)], [K.box(0.4, 0.4, 3.2, 0.1), K.at(1.2, 0, 0)]),
      pulley: K.join([K.lathe([[0.001, -0.6], [2, -0.6], [1.5, 0], [2, 0.6], [0.001, 0.6]], 32), K.roll(Math.PI / 2)], ...[0, 1, 2].map(i => [K.box(3.2, 0.3, 1.5, 0.1), K.tip(i * Math.PI / 3)])),
      // (one long: from its foot, 0, to its face, 1)
      anvil: K.join([K.box(1.5, 0.22, 0.95, 0.05), K.at(0, 0.11, 0)], [K.box(1.1, 0.2, 0.7, 0.05), K.at(0, 0.3, 0)], [K.box(0.75, 0.3, 0.5, 0.05), K.at(0, 0.5, 0)], [K.box(1.7, 0.36, 0.66, 0.05), K.at(-0.1, 0.82, 0)], [K.join([K.lathe(horn.map(([y, r]) => [r * 0.42, y]), 20), K.tip(-Math.PI / 2)]), K.at(0.85, 0.84, 0)]),
      ring: K.join([K.lathe([[0.5, -0.1], [0.62, 0], [0.5, 0.1], [0.38, 0], [0.5, -0.1]], 20), K.tip(Math.PI / 2)]),
    };
  },
  more: W.more,
  draw(P, t) {
    const roof = t.told[6] || 0, reach = t.v('REACH'), high = t.v('HIGH'), big = 2.9 * Math.cbrt(t.v('WEIGHT')), TOP = Math.max(JIB, roof + high + big + 2.6), lift = TOP - JIB; // (the anvil hangs clear under its jib, wound right up)
    P.part('tower', 'springSteel'); P.part('tail', 'springSteel', null, { y: TOP }); if (lift > 0) P.part('pole', 'springSteel', null, { y: JIB, size: [1, lift + 1, 1] });
    const gone = W.drive(P, t, [DRUM[0], DRUM[1]]), arm = reach - WHEEL; P.part('works', 'brass', null, { x: DRUM[0], y: DRUM[1], z: -2.9, size: [1, 1, 0.6] }); void gone;
    P.part('jib', 'springSteel', null, { y: TOP, size: [arm - 1.2, 1, 1] }); P.part('jibEnd', 'springSteel', null, { x: arm, y: TOP }); const long = Math.hypot(reach * 0.6, 14); P.part('stay', 'springSteel', null, { y: TOP - 14, tip: Math.atan2(14, reach * 0.6), size: [long, 1, 1] });
    // it falls as things fall, and is there when the blow is
    const left = t.told[2], fall = Math.sqrt(2 * high / 981); t.stroke(fall); const l = t.keep.left ?? -1, falling = left >= 0 && l < fall && !t.still, top = t.keep.most = falling ? t.keep.most ?? 1 : t.eased(7), up = falling ? top * (1 - ((fall - l) / fall) ** 2) : top, y = roof + high * Math.max(0, up);
    // the rope: off the drum, up behind the post, over both wheels, and down to the ring. What the drum takes of it the anvil goes up
    const wound = y - roof, turns = wound / ROUND, over = -wound / WHEEL, tied = y + big * 1.02 + 0.55, wheel = TOP + 2.6, cord = [0.42, 0.32, 0.18], out = DRUM[0] - ROUND;
    P.part('cheeks', 'springSteel'); P.part('drum', 'walnut', null, { x: DRUM[0], y: DRUM[1], tip: turns }); P.part('ratchet', 'springSteel', null, { x: DRUM[0], y: DRUM[1], z: -1.9, tip: turns });
    // a pawl clicks over the ratchet, and a finger on a wheel that goes round once from blow to blow knocks it out
    const whole = t.told[3] || 0, waits = t.v('WAITS') > 0, free = W.freed(t, fall), click = (((turns / (Math.PI * 2) * 18) % 1) + 1) % 1, trip = waits ? 0 : l >= 0 && whole > 0 ? (l + (whole - fall)) / whole % 1 : 0;
    P.part('pawl', 'springSteel', null, { x: PAWL[0], y: PAWL[1], z: -1.9, tip: free > 0.1 ? 0.55 * free : 0.12 * click }); if (waits) W.latch(P, [PAWL[0] - 0.6, PAWL[1] + 4.4], -1.9, free, t.secs); else P.part('trip', 'brass', null, { x: PAWL[0] - 4.2, y: PAWL[1] - 4.6, z: -1.9, tip: 0.9 + trip * Math.PI * 2 });
    W.between(P, 'line', 'cord', cord, [out, DRUM[1]], [DRUM[0] - WHEEL, wheel], 0); W.between(P, 'line', 'cord', cord, [DRUM[0], wheel + WHEEL], [arm, wheel + WHEEL], 0); P.part('line', 'cord', cord, { x: arm + WHEEL, y: tied, tip: Math.PI / 2, size: [Math.max(0.1, wheel - tied), 1, 1] });
    P.part('bend', 'cord', cord, { x: DRUM[0], y: wheel, tip: Math.PI / 2 }); P.part('bend', 'cord', cord, { x: arm, y: wheel }); P.part('turnsOn', 'cord', cord, { x: DRUM[0], y: DRUM[1], tip: turns });
    P.part('pulley', 'walnut', null, { x: DRUM[0], y: wheel, tip: over }); P.part('pulley', 'walnut', null, { x: arm, y: wheel, tip: over });
    P.part('ring', 'metal', 'blue', { x: reach, y: y + big + 0.5 }); P.part('anvil', 'iron', [0.17, 0.175, 0.19], { x: reach, y, turn: Math.PI / 2, size: big, how: [t.told[5] || 0] });
    P.light(reach, roof + 6, 0, 22, 'sound', (t.told[5] || 0) * 0.5);
  },
});
})();
