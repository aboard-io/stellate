// The rubbed drum as it is drawn: a crank pin on a gear, a rod from it to a block of wet cloth, and the stick that the cloth runs along, out of
// a brass shell with its skin at the far end and a thumb on the skin. How far out the cloth is, is what the engine has
// (src/stellate88/table/Rubdrum.h): the crank's own circle seen from the side.
(function () {
'use strict';
const T = Math.PI * 2, HIGH = 8.8, FACE = 24.6;
S88TableLook('rubdrum', {
  ends: { out: [[27, 1.4, 5]], wheel: [0, 11, 0, 1.6] },
  shapes(K) {
    const side = K.tip(-Math.PI / 2);
    return { foot: K.lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, 4.4]], 48),
      spindle: K.lathe([[0.45, 4], [0.45, 9.6], [1.75, 9.9], [1.75, 10.3], [1.5, 10.5], [1.5, 11.4], [1.75, 11.7], [1.75, 12.1], [0.001, 12.3]], 32), crank: K.lathe([[0.5, 5.2], [0.5, 6.4], [0.36, 6.5], [0.36, 7.7], [0.6, 7.8], [0.6, 8.1], [0.001, 8.2]], 20),
      rod: K.join([K.box(1, 0.4, 0.9, 0.1), K.at(0.5, 0, 0)]), cloth: K.join([K.box(2.8, 2.6, 2.6, 0.7)]), clip: K.join([K.box(1.4, 3, 0.5, 0.12), K.at(0, 0, 1.4)], [K.box(1.4, 3, 0.5, 0.12), K.at(0, 0, -1.4)]),
      stick: K.join([K.lathe([[0.001, 0], [0.32, 0.1], [0.32, 1], [0.001, 1]], 14), side]),
      shell: K.join([K.lathe([[6.5, 0], [6.8, 0], [6.8, 11.6], [6.5, 11.6]], 64), side]), hoop: K.join([K.lathe([[6.6, 10.6], [7.3, 10.7], [7.3, 11.9], [6.9, 12.1], [6.4, 12]], 64), side], [K.lathe([[6.6, 0], [7, 0], [7, 0.6], [6.6, 0.7]], 64), side]), skin: K.join([K.lathe([[6.6, -0.1], [0.001, 0]], 56), side]),
      cradle: K.join([K.box(1.4, 3, 12, 0.3), K.at(-8.6, 1.5, 0)], [K.box(1.4, 3, 12, 0.3), K.at(-2.6, 1.5, 0)], [K.box(8, 0.9, 2, 0.2), K.at(-5.6, 0.5, 4)], [K.box(8, 0.9, 2, 0.2), K.at(-5.6, 0.5, -4)]),
      thumb: K.join([K.lathe([[0.001, -0.6], [1, -0.4], [1.3, 0.3], [1, 1], [0.4, 1.1], [0.4, 3.4], [0.001, 3.5]], 28), side]), post: K.join([K.box(1, 9.6, 1.4, 0.2), K.at(0, 4.8, 0)], [K.box(3, 0.9, 5, 0.2), K.at(0, 0.45, 0)]),
    };
  },
  more(K, name) { const [what, a] = name.split('_'), n = +a, r = n * 3.6 / K.TAU; if (what === 'gear') return K.gear(n, r, 4.4, 5.3); return null; },
  draw(P, t) {
    const { steps: n, r, arm, sign, at, teeth } = t.rim, turned = sign * at * T / n, rc = Math.min(2.7, r * 0.7), u = at / n * T, wide = Math.min(1, (r - 0.1) / 3.4);
    P.part('foot', 'wood', 'walnut', { size: [wide, 1, wide] }); P.part('spindle', 'metal', 'steel'); P.part('gear_' + n, 'metal', 'brass', { turn: teeth + turned });
    // the pin of the crank, a quarter behind, so that the cloth goes fastest where the engine's does
    const q = sign * (u - Math.PI / 2), px = Math.cos(q) * rc, pz = Math.sin(q) * rc, long = arm + 5.4, on = t.v('TOUCHES') > 0 ? 0 : 1.8, cx = px + Math.sqrt(long * long - pz * pz), H = 7.2;
    P.part('crank', 'metal', 'steel', { x: px, z: pz }); P.in({ x: px, y: H, z: pz, turn: Math.atan2(-pz, cx - px) }, () => P.part('rod', 'metal', 'steel', { size: [long, 1, 1] }));
    P.part('stick', 'wood', 'beech', { x: arm + 1.6, y: HIGH, size: [FACE - 1.6, 1, 1] }); P.part('cloth', 'felt', 'blue', { x: cx, y: HIGH + on }); P.part('clip', 'metal', 'brass', { x: cx, y: HIGH + on - 0.6 });
    const F = arm + FACE; P.part('cradle', 'wood', 'walnut', { x: F }); P.in({ x: F - 12, y: HIGH }, () => { P.part('shell', 'metal', 'brass', { how: [t.loud] }); P.part('hoop', 'metal', 'steel'); });
    P.part('skin', 'skin', 'paper', { x: F, y: HIGH, how: [Math.min(1, t.loud), 6.6, 1] });
    const press = t.v('THUMB') / 14; P.part('thumb', 'enamel', 'blue', { x: F + 1.1 - 0.6 * press, y: HIGH + 1.6, z: 1.4 }); P.part('post', 'wood', 'beech', { x: F + 4, z: 1.4, size: [1, 1.12, 1] });
    P.light(F - 14, HIGH, 0, 12, 'sound', t.loud * 0.45);
  },
});
})();
