// The gong over the water as it is drawn: a bossed bronze gong and its beater hang from one bar, and a crank lets that bar down on two
// cords into a glass tank. How far down it is, where the beater is and how the water stands is the engine's (src/stellate88/table/Gong.h).
// It is as large as its note asks: 48 cm across for 98 swings a second, and a higher one smaller.
(function () {
'use strict';
const T = Math.PI * 2, WATER = 31, MIDDLE = 60, YOKE = 90, ROLLER = 98, POST = 33, ARM = YOKE - MIDDLE, W = 29, D = 62, H = 38, SCALE = [0, 2, 4, 5, 7, 9, 11];
const half = t => { if (t.told.length > 7) return t.told[7]; const d = t.v('DEGREE') - 1, note = 12 * (t.v('OCTAVE') + 1) + SCALE[d % 7]; return Math.max(12, Math.min(27, 24 * Math.sqrt(98 / (440 * Math.pow(2, (note - 69) / 12))))); };
S88TableLook('gong', {
  accessories: ['head', 'stick'],
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'drums', player: 'builtin', selfWhy: 'Built-in hanging felt beater',
    wide: 24, range: [55, 57], front: [1, 0, 0],
    heads: [[55, 0, MIDDLE, 0, 24, 1, 0, 0]],
  }) : {}),
  ends: { out: [[14.6, 1, 0]], wheel: [0, 104, POST, 1.6] },
  shapes(K) {
    const flat = K.tip(-Math.PI / 2), side = K.roll(Math.PI / 2), wall = [-1, 1].flatMap(s => [[K.box(W, H, 0.5, 0.12), K.at(0, H / 2, s * D / 2)], [K.box(0.5, H, D, 0.12), K.at(s * W / 2, H / 2, 0)]]);
    return {
      frame: K.join(...[-1, 1].flatMap(s => [[K.box(3.6, 102, 2.2, 0.35), K.at(0, 51, s * POST)], [K.box(26, 1.8, 2.4, 0.35), K.at(0, 0.9, s * POST)]])),
      tank: K.join(...wall), water: K.box(W - 0.8, 1, D - 0.8, 0.02), face: K.box(W - 0.9, 0.1, D - 0.9, 0.02),
      roller: K.join([K.lathe([[0.001, -POST - 2.2], [0.6, -POST - 2.2], [0.6, -POST + 1.4], [1.6, -POST + 1.7], [1.6, POST - 1.7], [0.6, POST - 1.4], [0.6, POST - 1], [0.001, POST - 1]], 32), side], [K.box(1, 6, 0.8, 0.2), K.at(0, 2.4, -POST - 2.4)]),
      crank: K.join([K.lathe([[0.001, 0], [0.8, 0.05], [1.05, 0.9], [0.9, 3], [0.001, 3.1]], 24), K.mul(K.at(0, 4.6, -POST - 2.6), K.roll(-Math.PI / 2))]),
      rope: K.lathe([[0.14, -1], [0.14, 0]], 8), yoke: K.join([K.box(1.4, 1.4, 2 * POST - 8, 0.25)], [K.lathe([[0.45, -POST + 5], [0.45, POST - 5]], 14), K.mul(K.at(5.6, 0, 0), side)], ...[-1, 1].map(s => [K.box(6.4, 0.8, 1, 0.15), K.at(2.8, 0, s * (POST - 5.4))])),
      gong: K.join([K.lathe([[0.001, 0.15], [0.05, 0.148], [0.08, 0.125], [0.17, 0.095], [0.2, 0.04], [0.235, 0.03], [0.7, 0.042], [0.87, 0.02], [0.965, -0.075], [1, -0.24], [0.985, -0.24], [0.945, -0.08], [0.855, 0], [0.7, 0.02], [0.23, 0.008], [0.18, 0.024], [0.145, 0.08], [0.001, 0.125]].reverse(), 88), flat]),
      stick: K.join([K.lathe([[0.45, -ARM], [0.4, 0.4], [0.001, 0.6]], 14)], [K.lathe([[0.7, -1], [0.7, 1]], 16), side]), head: K.join([K.lathe([[0.001, -1.8], [1.5, -1.7], [2.2, -0.8], [2.2, 0.8], [1.5, 1.7], [0.001, 1.8]], 32), K.mul(K.at(0, -ARM, 0), flat)]),
      pulley: K.lathe([[0.4, 101.8], [0.4, 102.9], [1.75, 103], [1.75, 103.3], [1.5, 103.5], [1.5, 104.5], [1.75, 104.7], [1.75, 105], [0.001, 105.1]], 32), cam: K.plate(a => 0.8 + 1.7 * (((a / T) % 1 + 1) % 1), 0, 102.1, 102.7, 60),
    };
  },
  draw(P, t) {
    const told = t.told.length > 6, r = half(t), low = (told ? t.eased(0) : (1 - t.at('UP') / 100) * 31) + 27 - r, // (a small one hangs lower, 2 cm over the water like a large one)
      wave = told ? t.eased(1) : 0, high = WATER + Math.min(6, told ? t.eased(2) : 0), y = told ? t.eased(3) : 0.12, loud = t.still ? 0 : t.loud;
    P.part('frame', 'walnut'); P.in({ y: ROLLER, tip: low / 1.7 }, () => { P.part('roller', 'beech'); P.part('crank', 'enamel', 'blue'); });
    P.in({ z: POST, turn: told ? t.goes(4, 5) * T : 0 }, () => { P.part('pulley', 'brass'); P.part('cam', 'springSteel'); });
    for (const z of [-24, 24]) P.part('rope', 'cord', 'white', { x: 0, y: ROLLER - 1.4, z, size: [1, ROLLER - 2 - YOKE + low, 1] });
    P.in({ y: YOKE - low }, () => {
      P.part('yoke', 'springSteel'); P.part('gong', 'bronze', [0.52, 0.30, 0.12], { y: MIDDLE - YOKE, size: r, how: [Math.min(1, loud * 1.3)] });
      for (const s of [-1, 1]) P.part('rope', 'cord', 'white', { x: -0.05 * r, y: 0.4, z: s * 0.62 * r, size: [1, ARM - 0.76 * r, 1] }); // (through two holes near its edge)
      // the beater strikes where it is told to: it slides along its rod, from before the boss to the rim
      const off = 1 - t.at('PLACE') / 100, x = 1.9 + r * (off < 0.08 ? 0.15 : 0.045);
      P.in({ x: 5.6, z: 0.88 * r * off, tip: (x - 5.6) / ARM + 0.24 * Math.max(0, y) }, () => { P.part('stick', 'beech'); P.part('head', 'damperFelt', 'blue'); });
    });
    P.light(-9, MIDDLE - low, 0, 30, 'sound', t.loud * 0.5);
    P.part('tank', 'glass', [0.80, 0.90, 0.88]);
    P.part('water', 'glass', [0.10, 0.62, 0.66], { y: 0.3 + high / 2, size: [1, high, 1] });
    P.part('face', 'water', [0.30, 0.95, 1], { y: 0.35 + high, tip: Math.max(-0.06, Math.min(0.06, wave * 0.03)), how: told ? [Math.min(3, Math.max(0, 1 - t.told[6]) * 2), 0.5 * Math.min(1, Math.abs(wave)), 28] : [0, 0, 28] });
  },
});
})();
