// The tuning machine as it is drawn: a post on a gear, a rail, and a carriage with a beam that a snail tips down onto the pins (ui/table/works.js).
// At its end a shaft along it turns a wrench, and beyond that a plectrum hangs over the string. Which pin, how far out that is, and how far the
// wrench turns, the engine tells (Tuner.h).
(function () {
'use strict';
const HIGH = 39, SHAFT = 6.6, END = -16.4, FEATHER = 9, SEATS = 0.55, W = window.S88Works, soft = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
S88TableLook('tuner', {
  ends: { out: [[2.2, 22, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const x = m => K.join([m, K.tip(Math.PI / 2)]);
    return {
      ...W.shapes(K), pinion: K.join([K.gear(2, 1.1, -0.35, 0.35), K.roll(Math.PI / 2)]), crown: K.gear(3, 1.35, -0.2, 0.2), bevel: x(K.gear(2, 1, -0.2, 0.2)), shaft: K.join([K.box(1, 0.44, 0.44, 0.05), K.at(0.5, 0, 0)]),
      bearers: K.join(...[-15.2, 15.2].flatMap(z => [[K.box(0.9, 9, 0.8, 0.15), K.at(-6, 41.8, z)], [K.box(7, 1, 0.8, 0.15), K.at(-3, 37.7, z)]])),
      tower: K.tower(1.2, 37), pole: K.lathe([[0.8, 0], [0.8, 1]], 20), rail: K.join([K.box(2.8, 1.4, 29.6, 0.3), K.at(0, 37.7, 0)]), lens: K.join([K.lathe([[1.1, -0.14], [1.35, 0], [1.1, 0.14], [0.95, 0], [1.1, -0.14]], 32), K.tip(Math.PI / 2)]), glass: K.join([K.lathe([[0.001, 0], [1, 0]], 32), K.tip(Math.PI / 2)]),
      carriage: K.join([K.box(3.2, 0.8, 3.4, 0.2), K.at(0, -0.9, 0)], ...[-1, 1].map(s => [K.box(1.6, 2, 0.5, 0.15), K.at(0, -0.1, s * 1.1)]), [K.box(5.6, 0.9, 0.5, 0.12), K.at(-3, -0.9, -1.25)], [K.box(0.9, 3.4, 0.4, 0.1), K.at(-6, 0.8, -1.25)], [K.join([K.lathe([[0.001, -2.4], [0.4, -2.4], [0.4, 1.4], [0.001, 1.4]], 14), K.roll(Math.PI / 2)]), K.at()]), beam: K.join([K.box(1, 0.9, 1.1, 0.2), K.at(0.5, 0, 0)]), chuck: K.lathe([[0.001, -1.3], [0.9, -1.3], [1.1, -0.8], [1.1, 1], [0.6, 1.5], [0.001, 1.5]], 24),
      spindle: K.lathe([[0.28, 0], [0.28, 1]], 12), socket: K.lathe([[0.3, 0], [0.62, 0], [0.62, 1.6], [0.3, 2]], 6), tee: K.join([K.lathe([[0.32, -3.4], [0.32, 3.4]], 12), K.tip(Math.PI / 2)], ...[-1, 1].map(s => [K.lathe([[0.001, -0.6], [0.6, -0.6], [0.6, 0.6], [0.001, 0.6]], 16), K.mul(K.at(s * 3.6, 0, 0), K.tip(Math.PI / 2))])),
      finger: K.join([K.lathe([[0.001, 0], [0.55, 0], [0.7, 0.35], [0.7, 0.9], [0.3, 1.3], [0.001, 1.3]], 16), K.at()]), arm: K.join([K.box(1, 0.6, 0.6, 0.12), K.at(0.5, 0, 0)]), stem: K.lathe([[0.22, 0], [0.22, 1]], 12),
      feather: K.join([K.box(0.12, 1, 0.7, 0.04), K.at(0, -0.5, 0)]),
    };
  },
  more: W.more,
  draw(P, t) {
    const pin = t.told[6] || 0, lift = Math.max(0, pin - 29.5), out = t.told[10] || t.v('REACH'), q = t.keep, l = t.told[2] ?? -1, whole = t.told[3] || 0, seats = Math.min(SEATS, whole > 0 ? whole * 0.5 : SEATS), Y = HIGH + lift;
    if (lift > 0) P.part('pole', 'springSteel', null, { y: 36.5, size: [1, lift + 1, 1] }); P.part('rail', 'walnut', null, { y: lift }); // (it stands as high as the pins ask for, and its beam over the desk before them)
    P.part('tower', 'springSteel'); const gone = W.drive(P, t, [-6, Y + SHAFT], 0, END); P.part('axle', 'springSteel', null, { x: -6, y: Y + SHAFT, z: END - 0.4, size: [1.1, 1.1, 33] }); P.part('bearers', 'springSteel', null, { y: lift });
    // its finger, before all that: on the string's own key, on a rod that slides down out of the rail's end (Tuner.h, finger())
    const f = t.told[11] || 0, under = f >> 16; if (under) {
      const z = (f >> 8 & 255) / 4 - 32, by = Math.min(1, (t.dt || 0) * 12), x = (f >> 1 & 127) / 2, y = Y - 3.4; q.down = (q.down ?? (f & 1)) + ((f & 1) - (q.down ?? (f & 1))) * by; q.over = (q.over ?? z) + (z - (q.over ?? z)) * by;
      const tip = pin - under + 3.6 - 4.6 * q.down; P.part('arm', 'brass', null, { y, z: q.over, size: [x + 0.6, 1, 1] }); P.part('stem', 'springSteel', null, { x, y: tip + 1.2, z: q.over, size: [1, y - tip - 1, 1] }); P.part('finger', 'felt', [0.62, 0.58, 0.48], { x, y: tip, z: q.over });
    }
    // it comes down on a pin, turns that, and only then is the string plucked; and it is off again before it goes on
    t.stroke(seats); const now = l >= 0 ? q.left ?? l : -1, sits = now >= 0 && now < seats, since = whole - now, holds = Math.min(0.12, whole * 0.12), rises = Math.max(0.08, whole * 0.2), falls = Math.min(0.12, seats * 0.3);
    const up = now < 0 ? 1 - Math.max(0, Math.min(1, (t.told[5] || 0) * 1.4)) : sits ? Math.max(0, 1 - ((seats - now) / falls) ** 2) : whole > 0 ? soft((since - holds) / rises) : 1, at = sits ? soft((seats - falls - now) / Math.max(0.05, seats - falls - 0.06)) : 0;
    const c = sits ? 0.89 + 0.17 * Math.min(1, (seats - now) / falls) : W.turned(up, -1, falls, whole), back = now < 0 ? t.told[5] || 0 : since < 0.3 && whole > 0 ? 1 - since / 0.3 : 0, round = ((t.told[8] || 0) + (t.told[9] || 0) / 4 * at) * Math.PI * 2;
    P.in({ y: Y, z: t.eased(7) }, () => {
      P.part('carriage', 'brass'); W.cam(P, 'tuner', up, c, -1.9, [6, 3.3]); P.part('pinion', 'springSteel', null, { x: -6, y: SHAFT, z: -2.75, tip: gone }); if (t.v('WAITS') > 0) W.latch(P, [-1.4, 5.3], -2.75, W.freed(t, seats), t.secs);
      P.in({ tip: W.CAMS.tuner.by * up }, () => {
        P.part('beam', 'springSteel', null, { size: [out + FEATHER, 1, 1] }); P.part('shaft', 'springSteel', null, { x: 1.6, y: 1.15, roll: round, size: [out - 3, 1, 1] }); P.part('bevel', 'brass', null, { x: out - 1.55, y: 1.15, roll: round }); P.part('chuck', 'brass', null, { x: out });
        P.in({ x: out, turn: round }, () => { const long = Y - pin + 1.6; P.part('socket', 'springSteel', null, { y: -long }); P.part('spindle', 'springSteel', null, { y: 1.8 - long, size: [1, long + 1.6, 1] }); P.part('crown', 'brass', null, { y: 2.2 }); P.part('tee', 'enamel', 'blue', { y: 3.4 }); });
        P.part('lens', 'brass', null, { x: out - 3.4, y: 3.6 }); P.part('glass', 'springSteel', null, { x: out - 3.4, y: 3.6 }); // (an eyeglass, though it has no eye either)
        P.part('feather', 'enamel', [0.7, 0.66, 0.55], { x: out + FEATHER - 0.4, y: -0.3, tip: sits ? -0.34 * at : 0.6 * back * Math.cos(back * 30), size: [1, Y - pin - 1.6, 1] });
      });
    });
  },
});
})();
