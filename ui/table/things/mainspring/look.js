// The spring drive as it is drawn: a toothed great wheel lying flat, and on it a tower of brass plates with the barrel, the
// escapement and, on top, a governor of two balls. What moves is moved by the engine's own numbers (src/stellate88/table/Mainspring.h):
// the great wheel by where the train is, the anchor by the tick, the balls by how fast it goes.
(function () {
'use strict';
const STEPS = 10, R = STEPS * 3.6 / (Math.PI * 2);
S88TableLook('mainspring', {
  ends: { out: [[4, 7.4, 0]], wheel: [0, 15, 0, 1.6] },
  shapes(K) {
    const T = K.TAU, ball = K.lathe(Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 20; return [Math.max(0.0005, Math.cos(a) * 1.05), Math.sin(a) * 1.05]; }), 28);
    const three = (s, r, y = 0) => K.join(...[0, 1, 2].map(i => [s, K.mul(K.turn((i + 0.5) / 3 * T), K.at(r, y, 0))]));
    // a spring seen from its edge: a blued ribbon wound eleven times
    const spring = K.join(...[0].map(() => [K.sheet((u, v) => { const a = u * 11 * T, r = 0.7 + 1.45 * u; return [Math.cos(a) * r, 9.5 + (v - 0.5) * 2.3, Math.sin(a) * r]; }, 330, 2, 0.05)]));
    const escape = K.plate(a => { const f = ((a / T * 15) % 1 + 1) % 1; return 1.45 + 0.5 * Math.pow(f, 2.2); }, 1.1, -0.12, 0.12, 15 * 14);
    return {
      foot: K.lathe([[0.001, 0.05], [5.1, 0], [5.1, 0.8], [4.4, 1.5], [2, 2.2], [1.4, 3.2], [1.4, 4.4]], 56),
      great: K.join([K.gear(STEPS, R, 4.4, 5.6)], [K.lathe([[0.3, 5.5], [0.3, 6.5]], 14), K.at(4.75, 0, 0)]),
      grip: K.join([K.lathe([[0.42, 6.1], [0.62, 6.5], [0.66, 7.3], [0.5, 7.8], [0.001, 7.95]], 24), K.at(4.75, 0, 0)]),
      plates: K.join([K.lathe([[0.001, 6.55], [3.9, 6.55], [3.95, 6.7], [3.9, 6.95], [0.001, 6.95]], 56)], [K.plate(a => 3.9 - 0.5 * Math.pow(Math.abs(Math.cos(a * 1.5)), 6), 0.9, 13.3, 13.65, 120)], [three(K.lathe([[0.32, 6.9], [0.32, 7.3], [0.22, 7.6], [0.22, 12.7], [0.32, 13], [0.32, 13.7], [0.42, 13.7], [0.42, 14], [0.001, 14.1]], 16), 3.35)]),
      barrel: K.join([K.lathe([[2.25, 8.1], [2.45, 8.1], [2.45, 8.7], [2.3, 8.8], [2.3, 8.3], [0.001, 8.3]], 48)], [K.lathe([[2.3, 10.6], [2.45, 10.65], [2.45, 10.9], [2.28, 10.9]], 48)], [K.lathe([[0.42, 7], [0.42, 12.9]], 16)]),
      spring, escape: K.join([escape], ...[0, 1, 2].map(i => [K.box(1.2, 0.16, 0.22, 0.04), K.mul(K.turn(i / 3 * T), K.at(0.6, 0, 0))])),
      anchor: K.join([K.tube(Array.from({ length: 13 }, (_, i) => { const a = -1.05 + 2.1 * i / 12; return [Math.cos(a) * 2 - 0.1, 0, Math.sin(a) * 2]; }), 0.16, 8)], [K.box(0.5, 0.34, 0.24, 0.05), K.at(0.95, 0, 1.75)], [K.box(0.5, 0.34, 0.24, 0.05), K.at(0.95, 0, -1.75)], [K.lathe([[0.3, -0.4], [0.3, 0.4], [0.001, 0.42]], 16), K.at(1.9, 0, 0)]),
      axle: K.join([K.lathe([[0.24, 13.4], [0.24, 26.2], [0.5, 26.3], [0.5, 26.7], [0.001, 26.95]], 18)], [K.lathe([[1.75, 14.1], [1.75, 14.5], [1.5, 14.7], [1.5, 15.3], [1.75, 15.5], [1.75, 15.9], [0.24, 16]], 32)]),
      link: K.box(1, 0.2, 0.3, 0.05), collar: K.lathe([[0.28, -0.3], [0.75, -0.3], [0.85, 0], [0.75, 0.3], [0.28, 0.3]], 24), ball,
    };
  },
  draw(P, t) {
    const T = Math.PI * 2, { at, teeth, sign, pace } = t.rim, shake = t.still ? 0 : t.eased(3), tick = Math.floor(at + 1e-3), into = at - tick;
    P.part('foot', 'wood', 'walnut'); const a = teeth + sign * at * T / STEPS;
    P.part('great', 'metal', 'brass', { turn: a }); P.part('grip', 'enamel', 'blue', { turn: a });
    P.part('plates', 'metal', 'brass'); P.part('barrel', 'metal', 'brass', { turn: a / 4 }); P.part('spring', 'metal', 'blue', { turn: a / 4 });
    // the escapement: the wheel goes on by half a tooth at each tick, and the anchor rocks over
    const s = Math.min(1, into * 5), gone = tick - 1 + s * s * (3 - 2 * s), rock = 0.13 * Math.sin(Math.PI * (gone + 0.5));
    P.part('escape', 'metal', 'steel', { y: 12.1, turn: gone * T / 30 }); P.in({ x: 1.9, y: 12.1, turn: rock }, () => P.part('anchor', 'metal', 'steel', { x: -1.9 }));
    // the governor: a turn to two steps, and its balls out as far as they fly at that speed
    const fast = Math.min(1, Math.abs(t.eased(1)) / 14), g = 0.24 + 0.95 * Math.sqrt(fast) + 0.05 * shake * Math.sin(t.secs * 21), turn = at * Math.PI, top = 25.4, L = 4.1, x = Math.sin(g) * L, y = top - Math.cos(g) * L, low = top - 2 * Math.cos(g) * L * 0.86;
    P.part('axle', 'metal', 'steel', { turn });
    P.in({ turn }, () => {
      P.part('collar', 'metal', 'brass', { y: top }); P.part('collar', 'metal', 'brass', { y: low });
      for (const q of [0, Math.PI]) P.in({ turn: q }, () => {
        P.part('link', 'metal', 'steel', { x: x / 2, y: (top + y) / 2, tip: g - Math.PI / 2, size: [L, 1, 1] });
        const dx = x * 0.86, dy = top - Math.cos(g) * L * 0.86 - low; P.part('link', 'metal', 'steel', { x: dx / 2, y: low + dy / 2, tip: Math.atan2(dy, dx), size: [Math.hypot(dx, dy), 1, 1] });
        P.part('ball', 'metal', 'brass', { x, y });
      });
    });
    P.light(0, 11, 0, 10, 'sound', t.loud * 0.3); void pace;
  },
});
})();
