// The mallets as they are drawn: a gear with a steel disc on it and a hole for every step under every mallet, as the music box has; a
// post that is drawn out as high as it has to be, a rail across its top, and an arm for each mallet that leans over to where the engine says its
// note is and as low as that lies (Mallets.h, tell). A shoe for each stands on the disc where a pin is due, and a rod goes from it to the arm.
(function () {
'use strict';
const TOP = 6, RAIL = 43.5, EYE = 4, SHORT = 2.1, WIDE = [2.4, 1.8, 1.6, 1.4, 1.2], LOWER = [0, 0.5, 1, 1.75, 3, 5, 9, 16], // (EYE: how far before its post the arms turn; WIDE, LOWER: Mallets.h)
   GEARS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2], HEADS = [['felt', [0.74, 0.69, 0.58]], ['rubber', [0.32, 0.05, 0.04]], ['wood', 'beech'], ['metal', 'brass'], ['steel', 'steel']];
const last = r => r - 1, first = 2.35, radius = (r, high) => last(r) - (last(r) - first) * Math.max(0, Math.min(1, high / 100));
const armOf = (n, high) => Math.max(0, Math.min(n - 1, Math.floor(high / 100 * n - 0.005))), middle = (n, k) => (k + 0.5) / n * 100;
S88TableLook('mallets', {
  ring: r => [last(r), TOP], gears: GEARS, radius,
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    return {
      tower: K.tower(1.3, 41.2), pole: K.lathe([[0.8, 0], [0.8, 1]], 20), rail: K.join([K.box(1.4, 1.2, 23.6, 0.3), K.at(EYE + 0.9, 41.6, 0)], ...[-1, 1].map(s => [K.box(2.2, 3.4, 0.7, 0.2), K.at(EYE + 0.3, 43, s * 11.6)]), ...[-1, 1].map(s => [K.box(EYE + 1.4, 1, 0.8, 0.2), K.at(EYE / 2, 41.6, s * 11.6)]), [K.box(1.6, 1, 23.8, 0.2), K.at(0, 41.6, 0)]),
      // (the shoes go up and down in this)
      comb: K.join([K.box(8.6, 0.35, 0.3, 0.05), K.at(5, 8.6, -0.55)], [K.box(8.6, 0.35, 0.3, 0.05), K.at(5, 8.6, 0.55)], [K.box(1.2, 0.35, 1.4, 0.05), K.at(1.2, 8.6, 0)], [K.box(0.4, 0.35, 1.4, 0.05), K.at(9.2, 8.6, 0)]), lever: K.join([K.box(1.4, 0.7, 1.2, 0.2), K.at(10, 8.6, 0)]),
      shoe: K.join([K.lathe([[0.001, 0], [0.3, 0.12], [0.3, 0.5], [0.14, 0.6], [0.14, 1], [0.001, 1]], 12), K.at()]), sticker: K.join([K.lathe([[0.001, 0], [0.12, 0], [0.12, 1], [0.001, 1]], 8), K.tip(-Math.PI / 2)]),
      axle: K.join([K.lathe([[0.3, -11.6], [0.3, 11.6]], 16), K.roll(Math.PI / 2)]), pin: K.lathe([[0.26, 0], [0.26, 0.5], [0.16, 0.82], [0.001, 0.9]], 12),
      eye: K.join([K.lathe([[0.001, -0.5], [0.8, -0.5], [0.8, 0.5], [0.001, 0.5]], 20), K.roll(Math.PI / 2)]), arm: K.join([K.lathe([[0.22, 0], [0.22, 1]], 10), K.tip(-Math.PI / 2)]),
      head: K.lathe([[0.001, 0], [0.7, 0.1], [1.15, 0.6], [1.2, 1.1], [1, 1.8], [0.5, 2.2], [0.001, 2.3]], 24), back: K.join([K.box(2.4, 0.7, 0.7, 0.15), K.at(-1.1, 0, 0)]),
    };
  },
  more(K, name) {
    const [what, a, b] = name.split('_'), n = +a, r = n * 3.6 / K.TAU, k = +b;
    if (what === 'gear') return K.gear(n, r, 4.4, 5.3);
    if (what === 'disc') return K.plate(() => r - 0.45, 0, 5.32, TOP, 96);
    if (what === 'holes') return K.join(...Array.from({ length: n }, (_, i) => Array.from({ length: k }, (_, j) => [K.lathe([[0.17, 0.012], [0.001, 0.012]], 8), K.mul(K.turn(i / n * K.TAU), K.at(radius(r, middle(k, j)), TOP, 0))])).flat());
    if (what === 'beats') return K.join(...Array.from({ length: Math.ceil(n / 4) }, (_, i) => [K.box(last(r) - first + 0.9, 0.02, 0.09, 0.004), K.mul(K.turn((i * 4 - 0.5) / n * K.TAU), K.at((last(r) + first) / 2, TOP, 0))]));
    return null;
  },
  draw(P, t) {
    const T = Math.PI * 2, { steps: n, r, sign, at, teeth, pace } = t.rim, turned = sign * at * T / n, goes = GEARS[t.v('GEAR')], plate = turned * goes, many = t.v('TEETH'), wide = Math.min(1, (r - 0.1) / 3.4), on = t.v('HAMMER') > 0;
    P.part('tower', 'metal', 'steel', { size: [wide, 1, wide] });
    P.part('gear_' + n, 'metal', 'brass', { turn: teeth + turned }); P.part('disc_' + n, 'metal', 'steel', { turn: plate });
    P.part('holes_' + n + '_' + many, 'flat', [0.035, 0.03, 0.03], { turn: plate, glow: 1 }); P.part('beats_' + n, 'metal', 'brass', { turn: plate + (sign > 0 ? 0 : T / n) });
    const soon = Array(many).fill(9), rate = Math.abs((pace || 0) * goes), now = (at * goes % n + n) % n;
    for (const [step, high] of t.pins) if (step < n) {
      const a = plate - sign * step * T / n, k = armOf(many, high), R = radius(r, middle(many, k)); P.part('pin', 'metal', 'blue', { x: Math.cos(a) * R, y: TOP, z: Math.sin(a) * R });
      if (rate > 0.05) soon[k] = Math.min(soon[k], (step - now + n) % n / rate); // (seconds until it is let go: the arm comes down before the note, not after)
    }
    // each pin lifts a shoe as it goes by under it; a rod from that shoe pushes up the short end of its mallet's arm, and the long one comes down
    const [of, tint] = HEADS[t.v('HEADS')], high = ((t.told[2] || 0) % 4096) / 32, rail = Math.floor((t.told[2] || 0) / 4096) / 4, reach = t.v('REACH'), lift = Math.max(0, high - 38, rail - RAIL), size = WIDE[t.v('HEADS')] / WIDE[0], low_ = t.told[11] || 0, off = on ? 0 : 1.7;
    if (lift > 0) P.part('pole', 'metal', 'steel', { y: 41, size: [1, lift + 1, 1] }); // (it stands as high as what it hits asks for, and as the rim that its arms go over)
    P.part('rail', 'metal', 'brass', { y: lift }); P.part('axle', 'steel', 'steel', { x: EYE, y: RAIL + lift });
    P.in({ z: off }, () => { P.part('comb', 'metal', 'steel'); P.part('lever', 'enamel', 'blue'); });
    for (let k = 0; k < many; ++k) {
      const z = (k - (many - 1) / 2) * 2.6, said = t.told[3 + k] || 0, far = ((said >> 6 & 255) / 2 || reach) - EYE, aside = said ? (said >> 14 & 255) / 2 - 64 : z, roof = high - LOWER[low_ >> 3 * k & 7];
      const flat = Math.hypot(far, aside - z), drop = RAIL + lift - roof - 1.6 * size, long = Math.hypot(flat, drop), low = Math.atan2(-drop, flat), was = (said & 63) / 63, falls = soon[k] < 0.09 ? 1 - (soon[k] / 0.09) : 0;
      const down = on && !t.still ? Math.max(falls * falls, was) : 0, tip = low + 0.42 * (1 - down), way = Math.atan2(aside - z, far), end = a => [EYE - Math.cos(way) * Math.cos(a) * SHORT, RAIL + lift - Math.sin(a) * SHORT, z - Math.sin(way) * Math.cos(a) * SHORT];
      P.in({ x: EYE, y: RAIL + lift, z, turn: way, tip }, () => {
        P.part('eye', 'metal', 'brass'); P.part('back', 'metal', 'steel'); P.part('arm', 'wood', 'beech', { size: [long, 1, 1] });
        P.in({ x: long, tip: -tip }, () => P.part('head', of, tint, { y: -1.6 * size, size, how: [was] }));
      });
      const b = end(tip), foot = [radius(r, middle(many, k)), TOP + 0.1 + Math.max(0, b[1] - end(low + 0.42)[1]), off], d = b.map((v, i) => v - foot[i]); d[1] -= 0.9; const l = Math.hypot(...d);
      P.part('shoe', 'metal', 'brass', { x: foot[0], y: foot[1], z: foot[2] }); P.in({ x: foot[0], y: foot[1] + 0.9, z: foot[2], turn: Math.atan2(d[2], d[0]), tip: Math.atan2(d[1], Math.hypot(d[0], d[2])) }, () => P.part('sticker', 'wood', 'beech', { size: [l, 1, 1] }));
    }
    P.light(reach, high + 6, 0, 10, 'sound', t.loud * 0.3);
  },
});
})();
