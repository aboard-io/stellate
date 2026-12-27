// The mallets as they are drawn: a gear with a steel disc on it and a hole for every step under every mallet, as the music box has; a
// post that is drawn out as high as it has to be, a rail across its top, and an arm for each mallet that leans over to where the engine says its note is (Mallets.h, tell).
(function () {
'use strict';
const TOP = 6, RAIL = 43.5, GEARS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2], HEADS = [['felt', [0.74, 0.69, 0.58]], ['rubber', [0.32, 0.05, 0.04]], ['wood', 'beech'], ['metal', 'brass'], ['steel', 'steel']];
const last = r => r - 1, first = 2.35, radius = (r, high) => last(r) - (last(r) - first) * Math.max(0, Math.min(1, high / 100));
const armOf = (n, high) => Math.max(0, Math.min(n - 1, Math.floor(high / 100 * n - 0.005))), middle = (n, k) => (k + 0.5) / n * 100;
S88TableLook('mallets', {
  ring: r => [last(r), TOP], gears: GEARS, radius,
  ends: { out: [[2.2, 24, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    return {
      tower: K.tower(1.3, 41.2), pole: K.lathe([[0.8, 0], [0.8, 1]], 20), rail: K.join([K.box(2.6, 1.2, 23.6, 0.3), K.at(0, 41.8, 0)], [K.box(0.5, 2.6, 23.6, 0.12), K.at(-1.6, 43.6, 0)], ...[-1, 1].map(s => [K.box(2.6, 3.4, 0.7, 0.2), K.at(0, 43.2, s * 11.6)])),
      axle: K.join([K.lathe([[0.3, -11.6], [0.3, 11.6]], 16), K.roll(Math.PI / 2)]), pin: K.lathe([[0.26, 0], [0.26, 0.4], [0.16, 0.66], [0.001, 0.72]], 12),
      eye: K.join([K.lathe([[0.001, -0.5], [0.8, -0.5], [0.8, 0.5], [0.001, 0.5]], 20), K.roll(Math.PI / 2)]), arm: K.join([K.lathe([[0.22, 0], [0.22, 1]], 10), K.tip(-Math.PI / 2)]),
      head: K.lathe([[0.001, 0], [0.7, 0.1], [1.15, 0.6], [1.2, 1.1], [1, 1.8], [0.5, 2.2], [0.001, 2.3]], 24), back: K.join([K.box(2.4, 0.7, 0.7, 0.15), K.at(-1.2, 0, 0)]),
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
    const [of, tint] = HEADS[t.v('HEADS')], roof = Math.min(38, t.told[2] || 0), reach = t.v('REACH'), lift = Math.max(0, (t.told[2] || 0) - 38);
    if (lift > 0) P.part('pole', 'metal', 'steel', { y: 41, size: [1, lift + 1, 1] }); // (it stands as high as what it hits asks for)
    P.in({ y: lift }, () => {
    P.part('rail', 'metal', 'brass'); P.part('axle', 'steel', 'steel', { y: RAIL });
    for (let k = 0; k < many; ++k) {
      const z = (k - (many - 1) / 2) * 2.6, said = t.told[3 + k] || 0, far = (said >> 6 & 255) / 2 || reach, aside = said ? (said >> 14 & 255) / 2 - 64 : z;
      const flat = Math.hypot(far, aside - z), drop = RAIL - roof - 1.6, long = Math.hypot(flat, drop), low = Math.atan2(-drop, flat), was = (said & 63) / 63, falls = soon[k] < 0.09 ? 1 - (soon[k] / 0.09) : 0;
      const down = on && !t.still ? Math.max(falls * falls, was) : 0, tip = low + (on ? 0.42 : 0.9) * (1 - down);
      P.in({ y: RAIL, z, turn: Math.atan2(aside - z, far), tip }, () => {
        P.part('eye', 'metal', 'brass'); P.part('back', 'metal', 'steel'); P.part('arm', 'wood', 'beech', { size: [long, 1, 1] });
        P.in({ x: long, tip: -tip }, () => P.part('head', k === 0 ? 'enamel' : of, k === 0 ? 'blue' : tint, { y: -1.6, how: [was] }));
      });
    }
    });
    P.light(reach, roof + lift + 6, 0, 10, 'sound', t.loud * 0.3);
  },
});
})();
