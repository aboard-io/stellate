// The plain gear as it is drawn: a brass wheel with spokes on a walnut foot, and a groove over it for a belt.
(function () {
'use strict';
S88TableLook('cog', {
  ends: { wheel: [0, 11, 0, 1.6] },
  shapes: K => ({ foot: K.lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, 4.4]], 48),
    spindle: K.lathe([[0.45, 4], [0.45, 9.6], [1.75, 9.9], [1.75, 10.3], [1.5, 10.5], [1.5, 11.4], [1.75, 11.7], [1.75, 12.1], [0.4, 12.3], [0.4, 12.9], [0.001, 13.1]], 32) }),
  more(K, name) { const [what, a] = name.split('_'), n = +a, r = n * 3.6 / K.TAU; return what === 'gear' ? K.gear(n, r, 4.4, 5.3) : null; },
  draw(P, t) {
    const { steps: n, r, sign, at, teeth } = t.rim, wide = Math.min(1, (r - 0.1) / 3.4), a = teeth + sign * at * Math.PI * 2 / n;
    P.part('foot', 'wood', 'walnut', { size: [wide, 1, wide] }); P.part('spindle', 'metal', 'steel', { turn: a }); P.part('gear_' + n, 'metal', 'brass', { turn: a });
  },
});
})();
