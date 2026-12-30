// The Drop as it is drawn: a small grand, as movers sling one, its lid left at home. The player would look along x; the bass
// is at -z. True sizes: 148 cm from cheek to cheek, 147 long, the case 30 deep, on legs of 62. Its fall is the engine's
// (src/stellate88/table/TheDrop.h), worked out again here from the time that is left, so that it lands on the sound.
(function () {
'use strict';
const clamp1 = v => Math.max(-1, Math.min(1, v)), DEEP = 30, LEG = 62, LIES = 9, HOOK = 74, G = 981, MID = [-6, -10]; // cm: MID is over what it weighs
// its outline from the bass cheek round the tail to the treble cheek
const EDGE = (() => {
  const p = [[-73, -73], [-30, -73], [18, -73], [44, -72], [60, -67], [70, -55], [74, -39], [71, -22], [62, -7], [48, 6], [32, 17], [17, 30], [5, 46], [-4, 60], [-14, 70], [-28, 73], [-50, 73], [-73, 73]], out = [];
  for (let k = 0; k + 1 < p.length; ++k) for (let i = 0; i < 6; ++i) { const f = i / 6, a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(p.length - 1, k + 2)]; out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f))); }
  out.push(p[p.length - 1]); return out;
})();
/** a place along it, so far inside */
const edge = (u, inside = 0) => {
  const n = EDGE.length - 1, at = Math.max(0, Math.min(n, u * n)), k = Math.min(n - 1, Math.floor(at)), f = at - k, a = EDGE[k], b = EDGE[k + 1], before = EDGE[Math.max(0, k - 1)], after = EDGE[Math.min(n, k + 2)];
  const t = [0, 1].map(j => (b[j] - before[j]) * (1 - f) + (after[j] - a[j]) * f), l = Math.hypot(...t) || 1; return [a[0] + (b[0] - a[0]) * f - t[1] / l * inside, a[1] + (b[1] - a[1]) * f + t[0] / l * inside];
};
/** how far across it reaches at x: [bass side, treble side] */
const across = x => { let lo = 0, hi = 0, z0 = 99, z1 = -99; for (let k = 0; k + 1 < EDGE.length; ++k) { const [a, p] = EDGE[k], [b, q] = EDGE[k + 1]; if ((a - x) * (b - x) > 0 || a === b) continue; const z = p + (q - p) * (x - a) / (b - a); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } if (z0 < 99) { lo = z0; hi = z1; } return [lo, hi]; };
/** and how far back at z, so far inside */
const back = (z, inside) => { let x = 73; while (x > -40 && (across(x)[0] + inside > z || across(x)[1] - inside < z)) x -= 0.5; return x - inside; };
const flat = (K, x0, x1, y, inside, thick) => [K.sheet((u, v) => { const x = x0 + (x1 - x0) * u, [a, b] = across(x); return [x, y, Math.min(a + inside, b) * (1 - v) + Math.max(b - inside, a) * v]; }, 60, 4, thick)];
S88TableLook('the-drop', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'keys', player: 'self', selfWhy: 'Suspended grand piano sounded by drop rigging',
    wide: 2.35, range: [48, 72], front: [-1, 0, 0], up: [0, 1, 0], axis: 'z',
    items: Array.from({ length: 25 }, (_, i) => [48 + i, -52, 24, (i - 12) * 2.2, 14, 2, 2.1, [1, 3, 6, 8, 10].includes((48 + i) % 12) ? 1 : 0, 0]),
  }) : {}),
  /** how far off the floor it hangs now, for its shade there */
  lift: t => (t.told.length ? t.eased(0) : t.v('HEIGHT')),
  ends: { in: [[-18, 1.6, 0]], out: [[18, 1.6, 0]] },
  shapes(K) {
    const white = [], black = [], line = (a, b, r) => [K.tube([a, b], r, 5)], bar = (x, y, z, w, h, d, e = 0.4) => [K.box(w, h, d, e), K.at(x, y, z)];
    for (let k = 0; k < 52; ++k) { const z = -61 + 122 * (k + 0.5) / 52; white.push(bar(-62.5, 18, z, 15, 2.2, 2.18, 0.12)); if (k < 51 && ![1, 4].includes((k + 7) % 7)) black.push(bar(-59.5, 19.7, z + 1.17, 9.6, 1.8, 1.15, 0.15)); }
    const steel = Array.from({ length: 34 }, (_, i) => { const z = -28 + 91 * i / 33; return line([-41, 20.3, z], [Math.max(-22, back(z, 12)), 19.6, z], 0.2); });
    const wound = Array.from({ length: 13 }, (_, i) => { const z = -62 + 2.5 * i; return line([-41, 22.4, z], [back(-52 + 3.4 * i, 11), 21.6, -52 + 3.4 * i], 0.36); });
    const corner = [[-40, -70], [-40, 70], [36, -73], [36, 14]];
    return {
      case: K.join([K.sheet((u, v) => { const [x, z] = edge(u); return [x, 0.4 + v * (DEEP - 0.8), z]; }, 150, 2, 0.5)], [K.sheet((u, v) => { const [x, z] = edge(u, 3.4); return [x, 6 + v * (DEEP - 6.4), z]; }, 150, 2, 0.4)],
        [K.sheet((u, v) => { const [x, z] = edge(u, -0.1 + v * 3.6); return [x, DEEP - 0.3 + 0.28 * Math.sin(v * Math.PI), z]; }, 150, 4, 0.3)], flat(K, -73, 73.6, 0.6, 0, 0.6), bar(-71.6, 11, 0, 3, 11.6, 141), bar(-51, 23.4, 0, 3.6, 11, 141), bar(-62, 17, -66, 19, 8, 9), bar(-62, 17, 66, 19, 8, 9), ...black),
      keys: K.join(...white),
      board: K.join(flat(K, -47, 72, 14, 3, 0.6)),
      plate: K.join([K.sheet((u, v) => { const [x, z] = edge(0.042 + u * 0.878, 3.6 + v * 6.5); return [x, 18.4 - 1.2 * v, z]; }, 130, 3, 1)], bar(-43.4, 19, 0, 10, 2, 138, 0.6), ...[[-31, 62], [-3, 60], [22, 36], [45, 10]].map(([z, x]) => [K.tube([[-40, 22.6, z], [Math.min(x, back(z, 7)), 20.4, z]], 1.05, 10)])),
      strings: K.join(...steel), wound: K.join(...wound),
      felt: K.sheet((u, v) => [(v - 0.5) * 5, 0.55 * Math.sin(u * 126), u * 124], 260, 2, 0.5),
      leg: K.join([K.lathe([[2.1, -LEG + 5], [2.5, -LEG + 7], [4.6, -14], [5.8, -8], [6, -2], [6, 0]], 28)], [K.lathe([[0.001, -LEG], [1.7, -LEG], [2.3, -LEG + 2], [1.7, -LEG + 4.5], [0.9, -LEG + 5.2]], 22)]),
      sling: K.join(...corner.map(([x, z]) => [K.tube([[x, -DEEP - 0.8, z * 0.96], [x, -DEEP * 0.5, z + Math.sign(z) * 1], [x, 0.7, z + Math.sign(z) * 0.4], [x * 0.52 + MID[0] * 0.48, HOOK * 0.48, z * 0.52 + MID[1] * 0.48], [MID[0], HOOK, MID[1]]], 1.25, 10)])),
      hook: K.join([K.tube(Array.from({ length: 22 }, (_, i) => { const a = -2.2 + i / 21 * 4.6; return [Math.sin(a) * 4, -Math.cos(a) * 4, 0]; }), 0.95, 10)], [K.lathe([[0.9, 3], [1.9, 4], [1.9, 8], [1.2, 9.4], [0.001, 9.6]], 24)]),
      rope: K.tube(Array.from({ length: 24 }, (_, i) => [0, i * 26, 0]), 1.7, 12),
      pad: K.join([K.lathe([[17.6, 0], [18, 0.4], [18, 2.2], [17.2, 3], [14.2, 3], [13.6, 2.4]], 60)], ...[-1, 1].map(s => [K.lathe([[1, 0], [1, 1.4], [0.6, 1.4], [0.6, 0.5]], 20), K.mul(K.at(17.6 * s, 1.6, 0), K.tip(-s * Math.PI / 2))])),
      cone: K.lathe([[13.8, 2.5], [12.6, 2.8], [11.6, 2.3], [4.4, 1], [3.6, 1.7], [0.001, 2.1]], 48),
    };
  },
  draw(P, t) {
    const told = t.told, clock = t.goes(2, 3), hangs = t.v('HEIGHT'), state = told.length ? told[1] : t.v('DROP') && !t.v('LANDS') ? 3 : 0;
    const left = told.length ? (0.5 - clock) * 8 : -9, from = state === 1 ? told[0] : told[5] || 0, falls = (state > 1 && told[4]) || Math.sqrt(2 * from / G);
    let z = told.length ? t.eased(0) : hangs, gone = 0;
    if (state && left < falls) { gone = falls - left; z = state === 3 ? t.eased(0) : Math.max(0, from - Math.max(0, from / falls - G * falls / 2) * gone - G * gone * gone / 2); }
    else if (state === 3) z = told.length ? t.eased(0) : 0; else if (state) z = from;
    // the legs give way as it lands. Hoisted, they are under it again
    const down = state && left < 0 ? Math.min(1, -left / 0.11) : state ? 0 : Math.max(0, 1 - z / 12), low = LEG + (LIES - LEG) * down * down;
    const smear = [Math.min(1, t.eased(9) || 0)], sx = t.eased(6), sz = t.eased(7), y = z + low, hot = Math.min(1.1, t.loud * 1.4), at = (state && from) || (state === 3 ? hangs : z);
    P.part('pad', 'enamel', 'green'); P.part('cone', 'paper', [0.10, 0.095, 0.09]); P.light(0, 3, 0, 15, 'sound', t.loud * 0.3 * (1 - down));
    P.in({ x: sx, y, z: sz, roll: (state === 3 ? Math.asin(clamp1(t.eased(11) || 0)) : sz / 420) + 0.035 * down, tip: (state === 3 ? Math.asin(clamp1(t.eased(10) || 0)) : sx / 420) - 0.022 * down }, () => {
      P.part('case', 'enamel', 'black', { how: smear }); P.part('board', 'beech'); P.part('plate', 'brass', null, { how: smear }); P.part('keys', 'enamel', 'cream');
      P.part('strings', 'cord', [0.46, 0.47, 0.50], { glow: hot }); P.part('wound', 'cord', [0.42, 0.22, 0.13], { glow: hot });
      // as much felt as there are notes without a voice
      let mute = 0; for (let k = 0, m = told[8] || 0; k < 12; ++k) mute += m >> k & 1; if (mute) P.part('felt', 'damperFelt', [0.11, 0.18, 0.14], { x: -30, y: 21.4, z: -62, size: [1, 1, mute / 12] });
      for (const [x, s, way] of [[-46, -52, -2.0], [-46, 52, 2.2], [48, -40, -0.7]]) P.part('leg', 'enamel', 'black', { x, y: 1, z: s, turn: way, tip: 1.43 * down });
      P.part('sling', 'cord', [0.36, 0.29, 0.19], { y: DEEP, size: [1, 1 - 0.95 * down, 1] });
      P.part('hook', 'springSteel', null, { x: MID[0], y: DEEP + HOOK * (1 - 0.95 * down) + 3 - down, z: MID[1], tip: 1.45 * down });
      P.light(0, 24, -6, 60, 'sound', t.loud * 0.32);
    });
    // the rope stays where it was, and swings a while when it is let go
    const free = state && gone > 0 ? Math.min(1, gone * 2) : state === 3 ? 1 : 0, swing = t.still || !(gone > 0) ? 0 : free * 3 * Math.exp(-gone * 0.5) * Math.sin(gone * 1.9);
    P.part('rope', 'cord', [0.36, 0.29, 0.19], { x: MID[0] + sx + swing, y: at + LEG + DEEP + HOOK + 11 + free * 9, z: MID[1] + sz });
  },
});
})();
