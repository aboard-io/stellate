// The gong over the water as it is drawn: a bossed bronze gong and its beater hang from one bar, and a crank lets that bar down on two
// cords into a glass tank. How far down it is, where the beater is and how the water stands is the engine's
// (src/stellate88/table/Gong.h: the gong is 20 cm across, hangs 2 cm over the water and goes 22 cm down).
(function () {
'use strict';
const T = Math.PI * 2, ROLLER = 57, YOKE = 49, MIDDLE = 35.5, WATER = 23.5, ARM = 12.6;
S88TableLook('gong', {
  ends: { out: [[13.6, 1, 0]], wheel: [0, 62, 15.8, 1.6] },
  shapes(K) {
    const flat = K.tip(-Math.PI / 2), side = K.roll(Math.PI / 2), H = 30.6, wall = [[K.box(27, H, 0.35, 0.1), K.at(0, H / 2, -13.6)], [K.box(27, H, 0.35, 0.1), K.at(0, H / 2, 13.6)], [K.box(0.35, H, 27, 0.1), K.at(-13.4, H / 2, 0)], [K.box(0.35, H, 27, 0.1), K.at(13.4, H / 2, 0)]];
    return {
      frame: K.join([K.box(3, 60, 1.8, 0.3), K.at(0, 30, -15.8)], [K.box(3, 60, 1.8, 0.3), K.at(0, 30, 15.8)], [K.box(14, 1.4, 1.9, 0.3), K.at(0, 0.7, -15.8)], [K.box(14, 1.4, 1.9, 0.3), K.at(0, 0.7, 15.8)]),
      tank: K.join(...wall), water: K.box(26.4, 1, 26.6, 0.02), face: K.box(26.3, 0.1, 26.5, 0.02),
      roller: K.join([K.lathe([[0.001, -17.6], [0.5, -17.6], [0.5, -14.6], [1.3, -14.4], [1.3, 14.4], [0.5, 14.6], [0.5, 15], [0.001, 15]], 32), side], [K.box(0.8, 5, 0.6, 0.15), K.at(0, 2, -17.8)]),
      crank: K.join([K.lathe([[0.001, 0], [0.75, 0.05], [0.95, 0.8], [0.8, 2.3], [0.001, 2.4]], 24), K.mul(K.at(0, 3.9, -18), K.roll(-Math.PI / 2))]),
      rope: K.lathe([[0.1, -1], [0.1, 0]], 8), yoke: K.join([K.box(1, 1, 23, 0.2)], [K.box(5.6, 0.6, 0.8, 0.12), K.at(2.6, 0, 0)], [K.lathe([[0.4, -1.1], [0.4, 1.1]], 16), K.mul(K.at(5, 0, 0), side)]),
      ears: K.join(...[-1, 1].map(s => [K.tube([[0, -0.4, s * 5.4], [0, -4.6, s * 5.4]], 0.1, 6)])),
      gong: K.join([K.lathe([[0.001, 1.9], [0.8, 1.8], [1.7, 1.2], [2.1, 0.5], [2.6, 0.4], [6.8, 0.5], [8.6, 0.2], [9.7, -0.9], [10, -2.2], [9.8, -2.2], [9.4, -1], [8.4, -0.05], [6.7, 0.2], [2.5, 0.12], [1.8, 0.3], [1.4, 0.95], [0.001, 1.5]].reverse(), 80), flat]),
      stick: K.join([K.lathe([[0.32, -ARM], [0.32, 0.4], [0.001, 0.5]], 14)]), head: K.join([K.lathe([[0.001, -1.4], [1.1, -1.3], [1.45, -0.6], [1.45, 0.6], [1.1, 1.3], [0.001, 1.4]], 28), K.mul(K.at(0, -ARM, 0), flat)]),
      pulley: K.lathe([[0.4, 59.8], [0.4, 60.9], [1.75, 61], [1.75, 61.3], [1.5, 61.5], [1.5, 62.5], [1.75, 62.7], [1.75, 63], [0.001, 63.1]], 32), cam: K.plate(a => 0.8 + 1.7 * (((a / T) % 1 + 1) % 1), 0, 60.1, 60.7, 60),
    };
  },
  draw(P, t) {
    const told = t.told.length > 6, low = told ? t.eased(0) : (1 - t.at('UP') / 100) * 22, wave = told ? t.eased(1) : 0, high = WATER + Math.min(5, told ? t.eased(2) : 0), y = told ? t.eased(3) : 0.12, loud = t.still ? 0 : t.loud;
    P.part('frame', 'wood', 'walnut'); P.in({ y: ROLLER, tip: low / 1.4 }, () => { P.part('roller', 'wood', 'beech'); P.part('crank', 'enamel', 'blue'); });
    P.in({ z: 15.8, turn: told ? t.goes(4, 5) * T : 0 }, () => { P.part('pulley', 'metal', 'brass'); P.part('cam', 'metal', 'steel'); });
    for (const z of [-10.4, 10.4]) P.part('rope', 'cord', 'white', { x: 0, y: ROLLER - 1, z, size: [1, ROLLER - 1.5 - YOKE + low, 1] });
    P.in({ y: YOKE - low }, () => {
      P.part('yoke', 'metal', 'steel'); P.part('ears', 'cord', 'white'); P.part('gong', 'metal', [0.52, 0.30, 0.12], { y: MIDDLE - YOKE, how: [Math.min(1, loud * 1.3)] });
      P.in({ x: 3.5, tip: 0.02 + 0.44 * Math.max(0, y) }, () => { P.part('stick', 'wood', 'beech', { y: 0 }); P.part('head', 'felt', 'blue', { y: 0 }); });
    });
    P.light(-6, MIDDLE - low, 0, 16, 'sound', t.loud * 0.5);
    P.part('tank', 'glass', [0.80, 0.90, 0.88]);
    P.part('water', 'glass', [0.10, 0.62, 0.66], { y: 0.2 + high / 2, size: [1, high, 1] });
    P.part('face', 'water', [0.30, 0.95, 1], { y: 0.25 + high, tip: Math.max(-0.06, Math.min(0.06, wave * 0.03)), how: told ? [Math.min(3, Math.max(0, 1 - t.told[6]) * 2), 0.5 * Math.min(1, Math.abs(wave)), 13] : [0, 0, 13] });
  },
});
})();
