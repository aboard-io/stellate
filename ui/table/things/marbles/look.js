// The marble run as it is drawn: a gear with pins of brass on a plate, a tower with a chute over a stair of twelve bars, and glass
// marbles on their way down. Where each marble is follows from how long ago the wheel passed its pin and how long a hop takes, by the
// same fall as the engine's (src/stellate88/table/Marbles.h): up = g t / 2 - h / t.
(function () {
'use strict';
const T = Math.PI * 2, BARS = 6, DROP = 2.4, WIDE = 3.5, G = 981, R = 0.8, OVER = 8, GEARS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2];
const barX = b => 4.6 + b * WIDE, barY = b => 4.2 + (BARS - 1 - b) * DROP, MADE = [['wood', [0.30, 0.10, 0.06]], ['metal', 'steel'], ['glass', [0.55, 0.8, 0.78]]];
const last = r => r - 1;
S88TableLook('marbles', {
  ring: r => [last(r), 6], gears: GEARS,
  ends: { out: [[31, 2, 0]], wheel: [0, 13, 0, 1.6] },
  shapes(K) {
    const ball = K.lathe(Array.from({ length: 19 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 18; return [Math.max(0.0005, Math.cos(a)), Math.sin(a)]; }), 24);
    const rails = K.join(...[-3, 3].flatMap(z => [-0.55, 0.55].map(q => [K.tube([[1.6, barY(0) + OVER + 1.6, z + q], [barX(0), barY(0) + OVER, z + q], [barX(BARS - 1), barY(BARS - 1) + OVER, z + q], [barX(BARS - 1) + 1.6, barY(BARS - 1) + OVER + 0.2, z + q]], 0.16, 8)])));
    const steps = K.join(...Array.from({ length: BARS }, (_, b) => [K.box(WIDE, barY(b) - 0.7, 12.4, 0.12), K.at(barX(b), (barY(b) - 0.7) / 2, 0)]), [K.box(1, 3, 12.4, 0.2), K.at(barX(5) + 2.2, 1.5, 0)]);
    return { foot: K.lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, 4.4]], 48),
      spindle: K.lathe([[0.5, 4], [0.5, 6], [1.3, 6.1], [1.3, 6.5], [0.7, 6.8], [0.7, 12], [1.75, 12.2], [1.5, 12.5], [1.5, 13.3], [1.75, 13.6], [1.75, 14.1], [0.4, 14.3], [0.001, 14.6]], 32),
      steps, rails, tower: K.join([K.box(1.4, 26, 1.4, 0.2), K.at(1.4, 13, 0)], [K.box(1.8, 1, 8.6, 0.25), K.at(1.4, 25.4, 0)], ...[-3, 3].map(z => [K.box(0.7, 7.4, 0.7, 0.12), K.at(1.4, 21.8, z)]), ...[-3, 3].map(z => [K.box(0.6, 8.3, 0.6, 0.1), K.at(barX(5) + 1.3, barY(5) + 4, z)])),
      fork: K.join([K.box(3.4, 1, 0.4, 0.12), K.at(1.7, 0, 0)]), bar: K.box(WIDE - 0.5, 0.8, 5.4, 0.16), felt: K.join([K.box(0.5, 0.5, 11.6, 0.1), K.at(-0.9, 0, 0)], [K.box(0.5, 0.5, 11.6, 0.1), K.at(0.9, 0, 0)]),
      cup: K.join([K.box(3.4, 0.4, 12, 0.12), K.at(0, 0.2, 0)], [K.box(0.4, 3, 12, 0.12), K.at(1.6, 1.5, 0)], [K.box(3.4, 3, 0.4, 0.12), K.at(0, 1.5, 5.9)], [K.box(3.4, 3, 0.4, 0.12), K.at(0, 1.5, -5.9)]),
      pin: K.lathe([[0.42, 0], [0.42, 0.3], [0.3, 0.42], [0.3, 0.9], [0.44, 1], [0.001, 1.06]], 14), ball,
    };
  },
  more(K, name) {
    const [what, a] = name.split('_'), n = +a, r = n * 3.6 / K.TAU; if (what === 'gear') return K.gear(n, r, 4.4, 5.3);
    if (what === 'plate') return K.join([K.plate(() => r - 0.4, 0, 5.32, 6, 96)]);
    if (what === 'holes') return K.join(...Array.from({ length: n }, (_, i) => [K.lathe([[i % 4 ? 0.24 : 0.4, 0.012], [0.001, 0.012]], 14), K.mul(K.turn(i / n * K.TAU), K.at(last(r), 6, 0))]));
    return null;
  },
  draw(P, t) {
    const { steps: n, r, arm, sign, at, teeth, pace } = t.rim, turned = sign * at * T / n, gear = GEARS[t.v('GEAR')], plate = turned * gear, wide = Math.min(1, (r - 0.1) / 3.4), hop = Math.max(0.075, t.told[4] || 0.15), fork = t.v('FORK'), [made, colour] = MADE[t.v('MADE')];
    P.part('foot', 'wood', 'walnut', { size: [wide, 1, wide] }); P.part('spindle', 'metal', 'steel'); P.part('gear_' + n, 'metal', 'brass', { turn: teeth + turned }); P.part('plate_' + n, 'metal', 'brass', { turn: plate }); P.part('holes_' + n, 'flat', [0.05, 0.035, 0.02], { turn: plate, glow: 1 });
    for (const [step, h] of t.pins) if (step < n) { const a = plate - sign * step * T / n; P.part('pin', 'metal', 'blue', { x: Math.cos(a) * last(r), y: 6, z: Math.sin(a) * last(r), size: [1, 0.5 + h / 100 * 2.6, 1] }); }
    const speed = Math.abs(pace) * gear, now = at * gear, glow = {}, balls = [];
    if (speed > 0.02 && t.v('GATE') > 0 && !t.still) t.pins.forEach(([step, h], i) => {
      if (step >= n) return; const first = Math.max(0, Math.min(BARS - 1, BARS - Math.ceil(h / 100 * BARS - 0.005))), side = fork === 2 ? i & 1 : fork, z = side ? 3 : -3, up = hop * G / 2 - DROP / hop;
      let ago = ((((now - step) % n) + n) % n) / speed; const until = (n / speed) - ago, fall = Math.sqrt(2 * (OVER - R) / G);
      if (until < fall + 0.25) { const e = until - fall, on = e > 0 ? e : 0, b = first; balls.push([barX(b) - on / 0.25 * (WIDE * (b + 0.4)), on ? barY(b) + OVER + R * 1.2 + on / 0.25 * (b + 0.4) * DROP : barY(b) + R + (OVER) * (1 - (1 + e / fall) ** 2), z]); }
      for (let b = first; b < BARS; ++b) { const s = ago - (b - first) * hop; if (s < 0) break; if (s < 0.3) glow[side * BARS + b] = Math.max(glow[side * BARS + b] || 0, 1 - s / 0.3); if (s < hop) balls.push([barX(b) + s / hop * WIDE, barY(b) + R + up * s - G / 2 * s * s, z]); }
    });
    P.in({ x: arm + 0.4 }, () => {
      P.part('steps', 'wood', 'walnut'); P.part('tower', 'wood', 'beech'); P.part('rails', 'metal', 'brass');
      P.part('fork', 'enamel', 'blue', { x: 1.6, y: barY(0) + OVER + 3.1, turn: fork === 2 ? 0 : fork ? 0.8 : -0.8 });
      for (let b = 0; b < BARS; ++b) { P.part('felt', 'felt', 'red', { x: barX(b), y: barY(b) - 0.55 }); for (const s of [0, 1]) { const g = glow[s * BARS + b] || 0; P.part('bar', made, colour, { x: barX(b), y: barY(b) - 0.2, z: s ? 3 : -3, how: [g] }); if (g > 0.2) P.light(barX(b), barY(b) + 3, s ? 3 : -3, 6, 'sound', g * 0.3); } }
      if (t.v('CUP') > 0) P.part('cup', 'wood', 'beech', { x: barX(BARS - 1) + 4.5 });
      for (const [x, y, z] of balls.slice(0, 10)) P.part('ball', 'glass', [0.35, 0.62, 0.8], { x, y, z, size: R });
    });
  },
  loose(P, b) { P.part('ball', 'glass', [0.35, 0.62, 0.8], { size: b.r, tip: b.rolled }); },
});
})();
