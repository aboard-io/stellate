// The needle plate as it is drawn: a brass wheel low down, a wooden drum on it that does not turn, and on the drum a disc of
// smoked glass. A post beside it carries two arms, the second at the end of the first, and a needle that scratches the smoke off.
// Where it has been is worked out from how far the wheel has gone, by the engine's own rule (src/stellate88/table/Needleplate.h).
(function () {
'use strict';
const TOP = 11, WIDE = 7.6, MARKS = 420, EVERY = 0.11;
const place = (t, at) => { const a = at / t.rim.steps * Math.PI * 2, times = t.v('TIMES') + 0.0006 * t.v('SLIP') * 1.618, s = t.v('SECOND') / 100; return [(1 - s) * Math.cos(a), (1 - s) * Math.sin(a), s * Math.cos(a * times), s * Math.sin(a * times)]; };
S88TableLook('needleplate', {
  ends: { in: [[-8.6, 8, 0]], out: [[8.6, 8, 0]] },
  shapes(K) {
    return {
      foot: K.lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, 4.4]], 48),
      drum: K.lathe([[0.001, 6.6], [8, 6.6], [8.3, 6.8], [8.3, 9.6], [8.6, 9.8], [8.6, 10.5], [8.2, 10.7], [0.001, 10.7]], 80),
      hoop: K.lathe([[8.05, 10.6], [8.5, 10.6], [8.5, 11.1], [8.3, 11.3], [8.05, 11.2]], 80),
      glass: K.lathe([[8.1, 10.75], [8.1, 10.95], [0.001, 10.97]], 80),
      arm: K.join([K.box(1, 0.22, 0.42, 0.06)]), joint: K.lathe([[0.001, -0.3], [0.42, -0.3], [0.42, 0.2], [0.3, 0.32], [0.001, 0.34]], 20),
      column: K.lathe([[0.55, 10.9], [0.55, 11.2], [0.22, 11.5], [0.22, 14.6], [0.5, 14.7], [0.5, 15.1], [0.001, 15.3]], 20),
      needle: K.lathe([[0.001, 0], [0.09, 0.7], [0.16, 1.3], [0.16, 3], [0.36, 3.1], [0.36, 3.5], [0.001, 3.6]], 14),
      mark: K.box(1, 0.012, 1, 0.004),
    };
  },
  more(K, name) { const n = +name.slice(4); return name.startsWith('gear') ? K.gear(n, n * 3.6 / K.TAU, 4.4, 5.4) : null; },
  draw(P, t) {
    const T = Math.PI * 2, { steps: n, r, sign, at, teeth } = t.rim, jump = t.still ? 0 : t.eased(2), wide = Math.min(1, (r - 0.1) / 3.4);
    P.part('foot', 'wood', 'walnut', { size: [wide, 1, wide] }); P.part('gear' + n, 'metal', 'brass', { turn: teeth + sign * at * T / n });
    P.part('drum', 'wood', 'walnut'); P.part('hoop', 'metal', 'brass'); P.part('glass', 'flat', [0.012, 0.012, 0.014], { glow: 0.02 });
    // what is scratched: the older, the more smoke has settled on it again
    let old = place(t, at); const spot = q => [(q[0] + q[2]) * WIDE, (q[1] + q[3]) * WIDE];
    let a = spot(old); const tight = Math.max(0.02, EVERY * n / 16);
    for (let i = 1; i <= MARKS && at - i * tight > -tight; ++i) { const b = spot(place(t, Math.max(0, at - i * tight))), dx = a[0] - b[0], dz = a[1] - b[1], l = Math.hypot(dx, dz), f = 1 - i / MARKS; if (l > 1e-3) P.part('mark', 'flat', [0.85, 0.74, 0.52], { x: (a[0] + b[0]) / 2, y: TOP - 0.03, z: (a[1] + b[1]) / 2, turn: Math.atan2(dz, dx), size: [l + 0.03, 1, 0.05 + 0.1 * f], glow: 0.12 + 0.75 * f * f }); a = b; }
    // the arms, the second a little above the first
    const [x1, z1, x2, z2] = old.map(v => v * WIDE), s = Math.hypot(x2, z2), l = Math.hypot(x1, z1), up = 14.4 + jump * 0.8;
    P.part('column', 'metal', 'steel');
    if (l > 0.05) P.part('arm', 'metal', 'brass', { x: x1 / 2, y: up, z: z1 / 2, turn: Math.atan2(z1, x1), size: [l + 0.5, 1, 1] });
    P.part('joint', 'metal', 'steel', { x: x1, y: up + 0.2, z: z1 });
    if (s > 0.05) P.part('arm', 'metal', 'steel', { x: x1 + x2 / 2, y: up + 0.35, z: z1 + z2 / 2, turn: Math.atan2(z2, x2), size: [s + 0.3, 1, 0.8] });
    P.part('needle', 'metal', 'blue', { x: x1 + x2, y: TOP + jump * 0.8, z: z1 + z2 });
    P.light(x1 + x2, 12, z1 + z2, 7, 'sound', t.loud * 0.45);
  },
});
})();
