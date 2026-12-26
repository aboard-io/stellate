// The cam as it is drawn: on a gear a brass plate that is not round, and a steel rod held to its edge by a spring in a wooden
// guide. How far out the plate is at each part of a turn is the engine's own curve (src/stellate88/table/Cam.h, high), and where
// the rod is is what the engine tells, so that one sees it leave the cam when it goes too fast.
(function () {
'use strict';
const T = Math.PI * 2, ramp = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const high = (what, u) => { const x = u - Math.floor(u); return what === 1 ? (x < 0.95 ? ramp(x / 0.95) : 1 - ramp((x - 0.95) / 0.05)) : what === 2 ? 0.5 - 0.5 * Math.cos(T * 2 * x) : what === 3 ? 0.5 - 0.5 * Math.cos(T * 4 * x) : what === 4 ? (x < 0.5 ? ramp(x / 0.07) : 1 - ramp((x - 0.5) / 0.07)) : (0.5 - 0.5 * Math.cos(T * x)) ** 2; };
const LOW = 2.6, GOES = 2.4;
S88TableLook('cam', {
  ends: { out: [[12, 1.4, 0]], wheel: [0, 11, 0, 1.6] },
  shapes(K) {
    return { foot: K.lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, 4.4]], 48),
      spindle: K.lathe([[0.45, 4], [0.45, 9.6], [1.75, 9.9], [1.75, 10.3], [1.5, 10.5], [1.5, 11.4], [1.75, 11.7], [1.75, 12.1], [0.4, 12.3], [0.001, 12.4]], 32),
      guide: K.join([K.box(3, 5.6, 4.6, 0.25), K.at(0, 2.8, 0)], [K.box(0.6, 5, 4.2, 0.12), K.at(-1.1, 7.6, 0)], [K.box(0.6, 5, 4.2, 0.12), K.at(1.1, 7.6, 0)], [K.box(2.8, 0.5, 4.2, 0.12), K.at(0, 10.2, 0)]),
      rod: K.join([K.lathe([[0.42, 0], [0.42, 1]], 16), K.tip(-Math.PI / 2)]), wheel: K.lathe([[0.001, -0.35], [0.9, -0.35], [0.95, 0], [0.9, 0.35], [0.001, 0.35]], 28),
      pad: K.join([K.lathe([[0.001, 0], [1.1, 0], [1.2, 0.2], [1.2, 0.9], [0.8, 1.3], [0.001, 1.4]], 28), K.tip(-Math.PI / 2)]),
      coil: K.join([K.tube(Array.from({ length: 73 }, (_, i) => { const a = i / 72 * 6 * K.TAU; return [i / 72, Math.cos(a) * 0.8, Math.sin(a) * 0.8]; }), 0.11, 6)]), stop: K.join([K.lathe([[0.001, -0.15], [1.1, -0.15], [1.1, 0.15], [0.001, 0.15]], 24), K.tip(Math.PI / 2)]),
    };
  },
  more(K, name) {
    const [what, a] = name.split('_'), n = +a, r = n * 3.6 / K.TAU;
    if (what === 'gear') return K.gear(n, r, 4.4, 5.3);
    if (what === 'camA' || what === 'camB') { const s = what === 'camA' ? -1 : 1; return K.plate(q => LOW - 0.95 + GOES * high(n, s * q / K.TAU), 0.4, 7.2, 8.5, 240); }
    return null;
  },
  draw(P, t) {
    const { steps: n, r, arm, sign, at, teeth } = t.rim, turned = sign * at * T / n, what = t.v('SHAPE'), place = t.v('PLACE') / 100, wide = Math.min(1, (r - 0.1) / 3.4);
    P.part('foot', 'wood', 'walnut', { size: [wide, 1, wide] }); P.part('spindle', 'metal', 'steel'); P.part('gear_' + n, 'metal', 'brass', { turn: teeth + turned });
    P.part((sign > 0 ? 'camA_' : 'camB_') + what, 'metal', 'copper', { turn: turned + sign * place * T });
    // (the finger lies at the cam's edge, unless it has left it)
    const y = Math.max(high(what, at / n + place), t.told.length > 2 && !t.still ? t.eased(2) : 0), x = LOW + GOES * y, X = arm + 4.6;
    P.part('wheel', 'metal', 'steel', { x: x + 0.02, y: 7.85 });
    P.part('rod', 'metal', 'steel', { x: x + 0.6, y: 7.85, size: [arm + 11.6 - LOW, 1, 1] }); P.part('pad', 'enamel', 'blue', { x: x + arm + 11.8 - LOW, y: 7.85 });
    P.part('guide', 'wood', 'beech', { x: X }); const from = x + 1.9, to = X - 1.5; P.part('stop', 'metal', 'brass', { x: from, y: 7.85 }); P.part('coil', 'metal', 'steel', { x: from, y: 7.85, size: [Math.max(0.6, to - from), 1, 1] });
  },
});
})();
