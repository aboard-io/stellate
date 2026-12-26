// The tremolo wheel as it is drawn: a small round-backed instrument lies on its back with two pairs of steel strings, and over them a shaft with
// a wheel of quills on it. The shaft is hinged at the belt's end and rests in a fork at the other, so it can be let down. Each quill is as long
// as the engine has it, and is over the strings when it is heard (src/stellate88/table/Quills.h).
(function () {
'use strict';
const T = Math.PI * 2, STRING = 9.6, BRIDGE = -18, LONG = 35.2, BODY = -14, POST = 28.6, PIVOT = 15.2, FORK = -31.5, REACH = 5, APART = 1.96, ROUND = 31.4, OPEN = [55, 62, 69, 76], SCALE = [0, 2, 4, 5, 7, 9, 11];
const wheelAt = t => -15.4 + 15 * t.v('PLACE') / 100;
S88TableLook('quills', {
  ends: { out: [[24, 1, 0]], wheel: [POST, 27, 0, 1.6] },
  shapes(K) {
    const along = K.tip(-Math.PI / 2), pear = a => 11.4 + 1.5 * Math.cos(a) ** 3 * (Math.cos(a) > 0 ? 1 : 0.4);
    return {
      bowl: K.sheet((u, v) => { const a = u * T, s = Math.sin(v * Math.PI / 2), r = pear(a) * s; return [BODY + r * Math.cos(a), 0.9 + 7.2 * (1 - Math.cos(v * Math.PI / 2)), r * Math.sin(a)]; }, 72, 18, 0.2),
      top: K.join([K.plate(pear, 0, 8, 8.35, 96), K.at(BODY, 0, 0)]), hole: K.join([K.lathe([[2.9, 0.02], [0.001, 0.02]], 40), K.at(BODY + 4, 8.35, 0)]), rose: K.join([K.lathe([[2.9, 0.0], [2.9, 0.06], [3.5, 0.06], [3.5, 0]].reverse(), 48), K.at(BODY + 4, 8.35, 0)]),
      board: K.join([K.box(58, 0.9, 4.4, 0.2), K.at(-1.4, 0.45, 0)], [K.box(1.8, 6.4, 4, 0.2), K.at(16, 3.6, 0)]),
      neck: K.join([K.box(22, 1.7, 4, 0.5), K.at(7.5, 7.3, 0)], [K.box(7, 1.2, 5.2, 0.3), K.at(21.4, 7.2, 0)]), finger: K.join([K.box(23.4, 0.45, 3.9, 0.1), K.at(6, 8.35, 0)]),
      frets: K.join(...Array.from({ length: 14 }, (_, i) => [K.box(0.12, 0.14, 3.9, 0.02), K.at(BRIDGE + LONG * Math.pow(2, -(i + 1) / 12), 8.62, 0)]).filter((_, i) => BRIDGE + LONG * Math.pow(2, -(i + 1) / 12) > -5)),
      nut: K.join([K.box(0.4, 1, 3.9, 0.08), K.at(BRIDGE + LONG, 9.05, 0)], [K.box(0.6, 1.25, 5.4, 0.12), K.at(BRIDGE, 8.95, 0)]),
      tail: K.join([K.box(1.6, 1.4, 3.6, 0.2), K.at(-25.2, 7.6, 0)], ...[-1.5, -0.5, 0.5, 1.5].map(z => [K.lathe([[0.2, 0], [0.2, 1.6], [0.45, 1.7], [0.45, 2.3], [0.001, 2.4]], 12), K.at(20.4 + (Math.abs(z) > 1 ? 1.6 : 0), 7.7, z * 1.15)])),
      string: K.join([K.lathe([[0.045, 0], [0.045, 1]], 6), along]), belly: K.sheet((u, v) => [u, 0, (v - 0.5) * 2 * Math.sin(u * Math.PI)], 20, 2, 0.01),
      stop: K.join([K.box(0.7, 0.5, 1.5, 0.12), K.at(0, 0.25, 0)], [K.lathe([[0.18, 0.4], [0.18, 1.1], [0.5, 1.2], [0.5, 1.5], [0.001, 1.6]], 16)]),
      post: K.join([K.box(2.2, 0.9, 9.6, 0.2), K.at(0, 0.45, 0)], ...[-1, 1].map(s => [K.box(1.4, 24.6, 0.7, 0.15), K.at(0, 12.6, s * 1.5)]), [K.box(1.8, 0.7, 3.8, 0.12), K.at(0, 24.6, 0)]),
      pulley: K.lathe([[0.3, -8.8], [0.95, -8.7], [0.35, -8], [0.35, -1.4], [1.75, -1.2], [1.75, -0.8], [1.5, -0.6], [1.5, 0.6], [1.75, 0.8], [1.75, 1.2], [0.001, 1.3]].map(([r, y]) => [r, y + 1.4]), 32),
      fork: K.join([K.lathe([[0.001, 0], [2.3, 0], [2.3, 0.6], [1.6, 0.95], [0.5, 1.2], [0.5, 13], [0.001, 13]], 36)], ...[-1, 1].map(s => [K.box(0.6, 5.4, 0.5, 0.12), K.at(0, 15, s * 0.75)]), [K.box(0.6, 0.6, 2, 0.12), K.at(0, 12.8, 0)]),
      shaft: K.join([K.box(59, 0.55, 0.55, 0.08), K.at(-29.6, 0, 0)], [K.lathe([[0.95, 0.2], [0.3, 0.9]].reverse(), 20), along]),
      crank: K.join([K.box(0.5, 4.2, 0.9, 0.15), K.at(0, 1.8, 0)], [K.lathe([[0.001, 0], [0.5, 0.05], [0.62, 0.5], [0.55, 1.7], [0.001, 1.8]], 20), K.mul(K.at(-0.2, 3.5, 0), K.tip(Math.PI / 2))]),
      hub: K.join([K.lathe([[0.001, -0.7], [2.4, -0.7], [2.6, -0.5], [2.6, 0.5], [2.4, 0.7], [0.001, 0.7]], 48), along], [K.lathe([[0.3, -1.3], [0.9, -1.3], [0.9, 1.3], [0.3, 1.3]], 24), along]),
      quill: K.join([K.box(0.8, 1, 0.16, 0.03), K.at(0, -0.5, 0)]),
    };
  },
  draw(P, t) {
    const told = t.told.length > 8, roll = (told ? t.goes(0, 1) : 0) * T, x = wheelAt(t), down = t.v('DOWN') / 100, n = t.v('QUILLS');
    P.part('board', 'wood', 'walnut'); P.part('bowl', 'wood', [0.27, 0.10, 0.04]); P.part('top', 'wood', [0.62, 0.42, 0.22]); P.part('hole', 'flat', [0.02, 0.012, 0.008], { glow: 1 }); P.part('rose', 'wood', 'walnut');
    P.part('neck', 'wood', 'walnut'); P.part('finger', 'wood', [0.06, 0.035, 0.025]); P.part('frets', 'metal', 'brass'); P.part('nut', 'wood', 'cream'); P.part('tail', 'metal', 'brass');
    for (let c = 0; c < 2; ++c) {
      const z = (c ? -1 : 1) * APART / 2, d = t.v(c ? 'SECOND' : 'FIRST'), note = told ? t.told[7 + c] : d ? 12 * (t.v('OCTAVE') + 1) + SCALE[(d - 1) % 7] + 12 * Math.floor((d - 1) / 7) : -1, hit = told ? t.eased(2 + c) : 0;
      for (const s of [-0.17, 0.17]) P.part('string', 'steel', 'steel', { x: -25, y: STRING, z: z + s, size: [45.6, 1, 1] });
      if (note < 0) continue;
      const open = OPEN.reduce((a, b) => (b <= note ? b : a), OPEN[0]), long = LONG * Math.pow(2, -(note - open) / 12), wide = 0.25 + 0.45 * Math.min(1, hit);
      if (note > open) P.part('stop', 'metal', 'brass', { x: BRIDGE + long + 0.35, y: STRING - 0.1, z });
      if (hit > 0.01) P.part('belly', 'string', 'steel', { x: BRIDGE, y: STRING + 0.02, z, size: [long, 1, wide], glow: 0.5 * Math.min(1, hit), how: [Math.min(1, 0.1 / wide)] });
    }
    P.part('post', 'metal', 'brass', { x: POST }); P.part('fork', 'metal', 'brass', { x: FORK }); P.part('pulley', 'metal', 'brass', { x: POST, y: 25.6, turn: told && Math.abs(t.told[6]) > 1e-4 ? t.secs * t.told[6] * T : 0 });
    // the longest quill just passes over the strings when it is up, and is half a centimetre into them when it is down
    const far = POST - x, lean = Math.atan2(STRING + REACH + 0.45 - 0.95 * down - PIVOT, far);
    P.in({ x: POST, y: PIVOT, tip: -lean }, () => {
      P.part('shaft', 'metal', 'steel', { roll }); P.part('crank', 'enamel', 'blue', { x: -59.4, roll });
      P.in({ x: -far, roll }, () => {
        P.part('hub', 'wood', 'beech');
        for (let q = 0; q < n; ++q) P.part('quill', 'enamel', [0.10, 0.05, 0.03], { roll: -T * (q + 0.2 * (t.dice(q * 53 + 300) - 0.5)) / n - APART / 2 / REACH, ...tip(REACH - 0.55 * t.dice(q * 17 + 60)) });
      });
    });
    P.light(x, STRING + 1, 0, 12, 'sound', t.loud * 0.42);
  },
});
/** a quill: from in the hub out to its own length */
const tip = long => ({ size: [1, long, 1] });
})();
