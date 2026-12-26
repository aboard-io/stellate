// The Geneva wheel as it is drawn. The gear and its ring of pegs are the peg wheel's. A cord from its spindle turns a crank beside a cage of
// six bars, and the crank's pin takes the star on the cage's shaft a sixth round and lets it go. Where the cage stands is worked out from the
// gear by the engine's own rule (src/stellate88/table/Geneva.h: cage), so a bar lies still when the hammer falls on it.
(function () {
'use strict';
const T = Math.PI * 2, TOP = 6, EARLY = 0.075, AXLE = 13, FLAT = 8, CAGE = 15, CRANK = 7, REACH = 4, STAR = 23.2, HINGE = 26, PIVOT = 25.2, LIES = 23.9, SCALE = [0, 2, 4, 5, 7, 9, 11], BARS = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX'];
const CLIFF = 0.12, RAMP = 0.8, rise = high => 0.5 + 1.5 * high / 100, ring = r => Math.max(1.9, r - 1.35);
/** where the cage stands after so many turns of the gear, in bars: a half when the first lies flat on top */
const cage = (turns, pins) => { const u = (turns + EARLY) * pins, i = Math.floor(u + 0.5), a = (u - i) * T / pins, third = Math.PI / 3; return a <= -third ? i - 0.5 : a >= third ? i + 0.5 : i + Math.atan2(Math.sin(a) * 0.5, 1 - Math.cos(a) * 0.5) / third; };
/** how high the nose is over the ring: up the next peg's ramp, and off its cliff */
const nose = t => { const n = t.rim.steps, at = t.rim.at, back = t.rim.pace < -0.01; let up = 0; for (const [step, high] of t.pins) { if (step >= n) continue; const h = rise(high), to = (((back ? at - step : step - at) % n) + n) % n; if (to < RAMP) up = Math.max(up, to > CLIFF ? h * (RAMP - to) / (RAMP - CLIFF) : h * (1 - ((CLIFF - to) / CLIFF) ** 2)); } return up; };
const long = (t, k) => { const d = t.v(BARS[k]) - 1, note = 12 * (t.v('OCTAVE') + 1) + SCALE[d % 7] + 12 * Math.floor(d / 7); return Math.max(14, Math.min(44, 22 * Math.pow(2, (72 - note) / 24))); };
const STUFF = [['wood', [0.17, 0.045, 0.028]], ['metal', [0.74, 0.75, 0.77]], ['metal', 'steel']];
S88TableLook('geneva', {
  ring: r => [ring(r), TOP], ends: { out: [[20, 2.2, 0]], wheel: [0, 11, 0, 1.6] },
  shapes(K) {
    const along = K.roll(Math.PI / 2), up = K.mul(K.at(0, 0, 0), along); // (from lying flat to standing across)
    const lock = 3.25, arc = 7.08, star = a => { const slot = ((a + Math.PI / 6) % (T / 6) + T / 6) % (T / 6), d = Math.min(slot, T / 6 - slot), e = Math.PI / 6 - d, across = 6.93 * Math.sin(d); if (d < 0.6 && Math.abs(across) < 0.42) return Math.max(3.55, 0); const in_ = lock + 0.1; return Math.abs(8 * Math.sin(e)) < in_ ? Math.min(6.93, 8 * Math.cos(e) - Math.sqrt(in_ * in_ - (8 * Math.sin(e)) ** 2)) : 6.93; };
    const shoulder = pins => a => { let r = lock; for (let k = 0; k < pins; ++k) { const d = Math.atan2(Math.sin(a - k * T / pins), Math.cos(a - k * T / pins)), q = arc * arc - (8 * Math.sin(d)) ** 2; if (Math.cos(d) > 0 && q > 0) r = Math.min(r, Math.max(0.8, 8 * Math.cos(d) - Math.sqrt(q))); } return r; };
    const crank = pins => K.join([K.plate(() => 4.7, 0, 0.35, 0.75, 72), along], [K.plate(shoulder(pins), 0, -0.45, 0.35, 160), along], [K.lathe([[0.001, -1], [0.4, -1], [0.4, 2.2], [0.001, 2.2]], 16), along], [K.lathe([[0.4, 0.9], [1.75, 1], [1.75, 1.2], [1.5, 1.35], [1.5, 1.75], [1.75, 1.9], [1.75, 2.1], [0.4, 2.2]], 28), along], ...Array.from({ length: pins }, (_, k) => [K.lathe([[0.001, -0.6], [0.34, -0.6], [0.34, 0.4], [0.001, 0.4]], 16), K.mul(K.at(REACH * Math.cos(k * T / pins), REACH * Math.sin(k * T / pins), 0), along)]));
    const peg = s => { const top = K.sheet((u, v) => [(v - 0.5) * 0.95, Math.max(0.02, Math.min(1, u * 1.35)), s * (2.35 * (1 - u) - 0.1)], 12, 2, 0.02), side = z => K.sheet((u, v) => [z, v * Math.max(0.02, Math.min(1, u * 1.35)), s * (2.35 * (1 - u) - 0.1)], 12, 2, 0.02); return K.join([top], [side(0.475)], [side(-0.475)], [K.sheet((u, v) => [(u - 0.5) * 0.95, v, -s * 0.1], 2, 2, 0.02)]); };
    return {
      foot: K.lathe([[0.001, 0.05], [3.4, 0], [3.4, 0.7], [2.6, 1.3], [1.2, 2], [0.8, 3], [0.8, 4.4]], 48),
      spindle: K.lathe([[0.5, 4], [0.5, 7.2], [1.7, 7.4], [1.7, 7.7], [1.5, 7.9], [1.5, 8.5], [1.7, 8.7], [1.7, 9], [0.6, 9.2], [0.6, 9.6], [1.75, 9.8], [1.75, 10.1], [1.5, 10.4], [1.5, 11.6], [1.75, 11.9], [1.75, 12.2], [0.4, 12.4], [0.001, 12.5]], 32),
      pegA: peg(1), pegB: peg(-1),
      stand: K.join([K.box(22, 1.4, 4.4, 0.3), K.at(CAGE, 0.7, 22.4)], [K.box(22, 1.4, 4.4, 0.3), K.at(CAGE, 0.7, -22.4)], [K.box(4, 1.2, 42, 0.25), K.at(CAGE + 9, 0.7, 0)], ...[-1, 1].map(s => [K.box(2, AXLE + 1, 1, 0.2), K.at(CAGE, AXLE / 2 + 0.6, s * 22.4)]), [K.box(1.6, AXLE + 0.8, 0.8, 0.18), K.at(CRANK, AXLE / 2 + 0.6, 22.3)]),
      hinge: K.join([K.box(1.1, PIVOT, 0.6, 0.14), K.at(0, PIVOT / 2 + 0.8, 1.2)], [K.box(1.1, PIVOT, 0.6, 0.14), K.at(0, PIVOT / 2 + 0.8, -1.2)], [K.lathe([[0.26, -1.7], [0.26, 1.7], [0.001, 1.72]], 14), K.mul(K.at(0, PIVOT, 0), along)]),
      drum: K.join([K.plate(a => 6.5 / Math.cos(((a + Math.PI / 2) % (T / 6) + T / 6) % (T / 6) - Math.PI / 6), 0, -14, 14, 96), along]), axle: K.join([K.lathe([[0.001, -23.4], [0.45, -23.4], [0.45, 24], [0.001, 24]], 16), along], ...[-1, 1].map(s => [K.lathe([[0.45, 13.9], [2, 14.05], [2, 14.4], [0.45, 14.5]], 28), K.mul(K.roll(s * Math.PI / 2), K.at())])),
      star: K.join([K.plate(star, 0, -0.4, 0.3, 720), up]), crank1: crank(1), crank2: crank(2),
      bar: K.box(5.6, 0.95, 1, 0.015), post: K.lathe([[0.42, 0], [0.42, 1.15], [0.001, 1.2]], 12),
      arm: K.box(1, 0.6, 0.9, 0.05), rod: K.lathe([[0.001, 0], [0.24, 0.08], [0.24, 1], [0.001, 1]], 14), tip: K.lathe([[0.001, 0], [0.32, 0.12], [0.42, 0.42], [0.42, 1.2], [0.001, 1.22]], 16),
      head: K.lathe([[0.001, 0], [0.8, 0.04], [1.25, 0.3], [1.35, 0.9], [1.2, 1.5], [0.5, 1.7], [0.3, 1.8], [0.3, 2.6], [0.001, 2.6]], 30), cord: K.lathe([[0.13, 0], [0.13, 1]], 8),
    };
  },
  more(K, name) {
    const n = +name.slice(4), r = n * 3.6 / T, p = ring(r);
    if (name.startsWith('gear')) return K.gear(n, r, 4.4, 5.3);
    if (name.startsWith('ring')) return K.plate(() => Math.max(1.9, r - 0.4), r > 4.4 ? r - 2.4 : 0, 5.32, TOP, 96);
    if (name.startsWith('hole')) return K.join(...Array.from({ length: n }, (_, i) => [K.lathe([[0.34, 0.012], [0.001, 0.012]], 12), K.mul(K.turn(i / n * T), K.at(p, TOP, 0))]));
    if (name.startsWith('beat')) return K.join(...Array.from({ length: Math.ceil(n / 4) }, (_, i) => [i ? K.lathe([[0.17, 0.012], [0.13, 0.05], [0.001, 0.05]], 12) : K.box(0.24, 0.06, 0.24, 0.02), K.mul(K.turn(i * 4 / n * T), K.at(p - 0.72, TOP + (i ? 0 : 0.02), 0))]));
    return null;
  },
  draw(P, t) {
    const { steps: n, r, arm, sign, at, teeth } = t.rim, plate = sign * at * T / n, pins = t.v('PINS'), on = t.v('HAMMER') > 0, wide = Math.min(1, (r - 0.1) / 3.4), hit = t.told.length > 5 ? t.eased(2) : 0, last = t.told[5] || 0;
    P.part('foot', 'wood', 'walnut', { size: [wide, 1, wide] }); P.part('spindle', 'metal', 'steel');
    P.part('gear' + n, 'metal', 'brass', { turn: teeth + plate }); P.part('ring' + n, 'wood', 'beech', { turn: plate }); P.part('hole' + n, 'flat', [0.035, 0.022, 0.014], { turn: plate, glow: 1 }); P.part('beat' + n, 'metal', 'brass', { turn: plate });
    for (const [step, high] of t.pins) if (step < n) { const a = plate - sign * step * T / n, p = ring(r); P.part(sign > 0 ? 'pegA' : 'pegB', 'metal', 'blue', { x: Math.cos(a) * p, y: TOP, z: Math.sin(a) * p, turn: a, size: [1, rise(high), Math.min(1, p / 2.6)] }); }
    const stands = cage(at / n, pins), round = -(stands - 0.5) * T / 6, theta = (at / n + EARLY) * T, face = stands - Math.floor(stands) - 0.5;
    P.in({ x: arm }, () => {
      P.part('stand', 'wood', 'walnut'); P.part('hinge', 'metal', 'brass', { x: HINGE });
      P.in({ x: CAGE, y: AXLE, tip: round }, () => {
        P.part('drum', 'wood', 'beech'); P.part('axle', 'metal', 'steel'); P.part('star', 'metal', 'brass', { z: STAR });
        const [stuff, colour] = STUFF[t.v('MADE')] || STUFF[0];
        for (let k = 0; k < 6; ++k) { const l = long(t, k); P.in({ tip: k * T / 6 }, () => {
          P.part('bar', stuff, colour, { y: FLAT - 0.05, size: [1, 1, l], how: [k === last ? Math.min(1, hit) : 0] });
          for (const s of [-1, 1]) P.part('post', 'rubber', 'black', { y: 6.4, z: s * Math.min(13.2, 0.276 * l) });
        }); }
      });
      P.part(pins > 1 ? 'crank2' : 'crank1', 'metal', 'steel', { x: CRANK, y: AXLE, z: STAR + 0.1, tip: theta });
    });
    // the cord, which turns a quarter on its way
    const tie = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], flat = Math.hypot(d[0], d[2]), l = Math.hypot(flat, d[1]); P.in({ x: a[0], y: a[1], z: a[2], turn: Math.atan2(d[2], d[0]) }, () => P.part('cord', 'cord', 'white', { tip: Math.atan2(d[1], flat) - Math.PI / 2, size: [1, l, 1] })); };
    const way = Math.atan2(STAR + 1.6, arm + CRANK), e = [Math.sin(way) * 1.5, Math.cos(way) * 1.5]; tie([e[0], 8.2, -e[1]], [arm + CRANK - 0.3, AXLE - 1.5, STAR + 1.7]); tie([-e[0], 8.2, e[1]], [arm + CRANK - 0.3, AXLE + 1.5, STAR + 1.7]);
    // the hammer: hinged beyond the cage. Its nose stands on the ring on a long rod, and that holds its head a little off the bar. A corner of the cage lifts it by
    const nx = ring(r), far = arm + HINGE - nx, corner = FLAT * (1 / Math.cos(face * T / 6) - 1), up = Math.max(on ? nose(t) : 3, corner * 1.5) - (t.still ? 0 : Math.min(0.5, hit * 0.9)) * (Math.abs(face) < 0.02 ? 1 : 0), a = Math.asin(Math.min(0.5, (LIES - PIVOT + up + 1.3) / far));
    P.in({ x: arm + HINGE, y: PIVOT, tip: -a }, () => {
      P.part('arm', 'wood', 'beech', { x: -far / 2, size: [far + 1.2, 1, 1] }); P.part('rod', 'metal', 'steel', { x: -far, y: TOP - PIVOT + 0.6, size: [1, PIVOT - TOP - 0.6, 1] }); P.part('tip', 'metal', 'steel', { x: -far, y: TOP - PIVOT });
      P.part('head', 'felt', [0.36, 0.05, 0.035], { x: CAGE - HINGE, y: AXLE + FLAT + 0.42 + 0.55 - PIVOT });
    });
    P.light(arm + CAGE, AXLE + FLAT + 2, 0, 13, 'sound', t.loud * 0.42);
  },
});
})();
