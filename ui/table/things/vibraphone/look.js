// The vibraphone as it is drawn: six aluminium bars on two cords, and under each a tube as long as a quarter of its note's wave. Through
// the glass at the top of the tubes goes the shaft with the vanes, and the engine says how far round it is (src/stellate88/table/Vibraphone.h).
(function () {
'use strict';
const T = Math.PI * 2, HIGH = 74, SHAFT = 69.6, MOUTH = 72, APART = 5.6, MANY = 6, SCALE = [0, 2, 4, 5, 7, 9, 11], FIVE = [0, 1, 2, 4, 5], CHORD = [0, 2, 4];
const hertz = (t, k) => { const how = t.v('TUNED'), d = t.v('DEGREE') - 1 + (how === 0 ? k : how === 1 ? FIVE[k % 5] + 7 * Math.floor(k / 5) : CHORD[k % 3] + 7 * Math.floor(k / 3)); return 440 * Math.pow(2, (12 * (t.v('OCTAVE') + 1) + SCALE[d % 7] + 12 * Math.floor(d / 7) - 69) / 12); };
const bar = hz => Math.max(16, Math.min(36.5, 36 * Math.pow(175 / hz, 0.28))), tube = hz => Math.max(6, Math.min(65, 34800 / (4 * hz) - 1.2)); // (its open end counts for a little more than it is long)
S88TableLook('vibraphone', {
  accessories: ['head', 'stick', 'rail'],
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'bars', player: 'builtin', selfWhy: 'Six hinged mallets on the rail', wide: APART, range: [60, 72], front: [0, 0, 1], up: [0, 1, 0],
    items: [0, 2, 4, 7, 9, 12].map((s, k) => [60 + s, 0, HIGH, (k - (MANY - 1) / 2) * APART, bar(440 * 2 ** ((60+s-69)/12)), 1.15, 4.7, 0, 0]),
    axis: 'z',
  }) : {}),
  ends: { out: [[17, 1, 0]], wheel: [21.6, HIGH - 2, 0, 1.6] },
  shapes(K) {
    const along = K.roll(Math.PI / 2), ends = [-1, 1];
    return {
      frame: K.join(...ends.flatMap(s => [
        ...ends.map(e => [K.box(1.9, 67, 1.9, 0.3), K.at(e * 17.2, 33.5, s * 13.9)]), [K.box(1.5, 1.8, 26.4, 0.2), K.at(s * 17.2, 16, 0)], [K.box(1.6, 3.4, 37, 0.3), K.at(s * 17.2, 67.8, 0)], [K.box(35, 3.4, 1.4, 0.25), K.at(0, 67.8, s * 17.8)]])),
      pegs: K.join(...ends.flatMap(s => ends.map(e => [K.lathe([[0.3, 0], [0.3, 4], [0.45, 4.1], [0.001, 4.4]], 12), K.at(s * 17.2, 69.4, e * 17.6)]))),
      bar: K.join([K.box(1, 1.15, 4.7, 0.02), K.at(0, 0, 0)]),
      tube: K.lathe([[1.75, 0], [1.95, 0], [1.95, 1], [1.75, 1], [1.75, 0]], 30), foot: K.lathe([[0.001, 0], [1.95, 0], [2.05, 0.12], [2.05, 0.6], [1.95, 0.7]], 30),
      glass: K.lathe([[1.8, -5.4], [1.95, -5.4], [1.95, 0], [1.8, 0]], 30), ring: K.join([K.lathe([[1.8, -5.6], [2.1, -5.5], [2.1, -5.1], [1.8, -5]], 30)], [K.lathe([[1.8, -0.3], [2.1, -0.25], [2.1, 0.05], [1.8, 0.1]], 30)]),
      shaft: K.join([K.lathe([[0.001, -18.6], [0.24, -18.6], [0.24, 18.6], [0.001, 18.6]], 14), along], [K.lathe([[0.24, 0.5], [0.85, 1.1], [0.24, 1.1]], 20), along]),
      vane: K.join([K.lathe([[0.001, -0.06], [1.62, -0.06], [1.62, 0.06], [0.001, 0.06]], 32)]),
      drive: K.join([K.lathe([[0.001, 0.4], [0.24, 0.5], [0.24, 20.4], [0.9, 20.4], [0.24, 21]], 16), K.tip(-Math.PI / 2)], [K.lathe([[0.24, 0.5], [0.85, 1.1], [0.24, 1.1]], 20), K.tip(-Math.PI / 2)]),
      motor: K.join([K.lathe([[0.001, 60.3], [2.2, 60.3], [2.6, 60.7], [2.6, 66.6], [2.2, 67.2], [0.6, 67.4], [0.6, 68], [0.001, 68]], 40)], [K.box(4.6, 1.4, 2.4, 0.2), K.at(-2.2, 63.6, 0)]),
      pulley: K.lathe([[0.3, 67.6], [0.3, 68.8], [1, 68.9], [0.4, 69.6], [0.4, 70.6], [1.75, 70.8], [1.75, 71.2], [1.5, 71.4], [1.5, 72.6], [1.75, 72.8], [1.75, 73.2], [0.001, 73.3]], 32),
      wheel: K.join([K.lathe([[2.1, -0.3], [2.6, -0.3], [2.7, 0], [2.6, 0.3], [2.1, 0.3], [2.1, -0.3]], 40), along], [K.box(4.6, 0.5, 0.4, 0.1)], [K.box(0.5, 4.6, 0.4, 0.1)], [K.lathe([[0.4, 0], [0.45, 1.6], [0.001, 1.8]], 14), K.mul(K.at(2.2, 0, 0.2), along)]),
      rail: K.join([K.lathe([[0.001, -17.6], [0.32, -17.6], [0.32, 17.6], [0.001, 17.6]], 12), along], ...ends.map(s => [K.box(0.7, 7.2, 0.7, 0.12), K.at(0, -3.3, s * 17.6)])),
      stick: K.join([K.lathe([[0.001, 0], [0.2, 0.05], [0.16, 15.2], [0.001, 15.3]], 10), K.tip(-Math.PI / 2)]), head: K.lathe([[0.001, -1.1], [0.8, -0.95], [1.15, -0.3], [1.15, 0.3], [0.8, 0.95], [0.001, 1.1]], 26),
      cord: K.lathe([[0.13, 0], [0.13, 1]], 8),
    };
  },
  draw(P, t) {
    const told = t.told.length > 11, turn = (told ? t.goes(0, 1) : 0) * T + (t.v('SHAFT') / 100) * T, shake = told && !t.still ? t.eased(11) : 0, hits = Array.from({ length: MANY }, (_, k) => (told ? Math.max(t.told[4 + k] ?? 0, t.eased(4 + k)) : 0));
    P.part('frame', 'walnut'); P.part('pegs', 'brass'); P.part('motor', 'enamel', 'teal', { x: 21.6 }); P.part('pulley', 'brass', null, { turn: told ? t.goes(2, 3) * T : 0, x: 21.6 });
    P.in({ y: SHAFT }, () => { P.part('shaft', 'springSteel', null, { tip: turn }); P.part('drive', 'springSteel', null, { roll: turn }); P.part('wheel', 'enamel', 'blue', { z: 18.9, tip: turn }); });
    const first = bar(hertz(t, 0)), last = bar(hertz(t, MANY - 1));
    for (let k = 0; k < MANY; ++k) {
      const hz = hertz(t, k), long = bar(hz), z = (k - (MANY - 1) / 2) * APART, deep = tube(hz);
      if (told && t.told[12] >> k & 1) P.part('bar', 'aluminium', [0.95, 0.87, 0.66], { x: 2 * (t.dice(k + 7) - 0.5), y: HIGH + 0.8, z: z + 1.2 * (t.dice(k + 9) - 0.5), turn: 0.5 * (t.dice(k + 3) - 0.5), tip: 0.16 * (t.dice(k + 5) - 0.5), roll: 0.35, size: [long, 1, 1] }); // (torn off its cords, it lies across those beside it)
      else P.part('bar', 'aluminium', [0.95, 0.87, 0.66], { y: HIGH + shake * 0.2 * Math.sin(t.secs * 40 + k), z, size: [long, 1, 1], how: [Math.min(1, hits[k])] });
      P.part('tube', 'aluminium', [0.70, 0.71, 0.74], { y: MOUTH - deep, z, size: [1, Math.max(0.5, deep - 5.4), 1] }); P.part('foot', 'brass', null, { y: MOUTH - deep - 0.5, z });
      P.part('glass', 'glass', [0.80, 0.90, 0.92], { y: MOUTH, z }); P.part('ring', 'brass', null, { y: MOUTH, z });
      P.part('vane', 'bronze', 'copper', { y: SHAFT, z, tip: turn + Math.PI / 2 + (t.dice(k + 40) - 0.5) * 0.012 * T });
      // its mallet: it falls when it is heard, and is taken up again
      P.in({ x: -16.4, y: HIGH + 2.9, z, tip: 0.17 * (1 - Math.min(1, hits[k] * 2.2)) - 0.082 }, () => { P.part('stick', 'beech'); P.part('head', 'damperFelt', [0.36, 0.05, 0.035], { x: 15, }); });
      if (hits[k] > 0.02) P.light(0, MOUTH - 3, z, 7, 'sound', Math.min(1, hits[k]) * 0.5 * (0.2 + 0.8 * Math.abs(Math.cos(turn))));
    }
    P.part('rail', 'brass', null, { x: -16.4, y: HIGH + 2.9 });
    // the cords lie where a bar does not move, 0.22 of its length from its end
    const lie = Math.atan2(0.276 * (first - last), (MANY - 1) * APART); for (const s of [-1, 1]) P.in({ x: s * 0.276 * (first + last) / 2, y: HIGH - 0.72, turn: -s * lie }, () => P.part('cord', 'cord', 'white', { z: -17, roll: Math.PI / 2, size: [1, 34, 1] }));
  },
});
})();
