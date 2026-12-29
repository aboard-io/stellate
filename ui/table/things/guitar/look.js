// Dimensions used by the drawing. These reference values came from product listings and need physical verification.
// Guitar string, nut to saddle — 65 cm — [65 cm](https://usa.yamaha.com/musical-instruments/guitars-basses-amps/products/classical-nylon-guitars/c-cx/specs.html)
// Guitar strings, low E to high E — 1.09, 0.89, 0.74, 1.02, 0.82, 0.71 mm — [.043, .035, .029, .0403, .0322, .028 inch](https://reverb.com/item/32869110-d-addario-classical-guitar-strings-pro-arte-normal-tension), which is the same
// The guitar as it is drawn, from curves: on a stand, six rubber fingertips on a rail over its strings, and two rails along its neck with a finger
// for each string. Where they are is the engine's (src/stellate88/table/Guitar.h). What a hand can move is blue.
// Its measures are a classical guitar's.
(function () {
'use strict';
const PI = Math.PI, LOW = 7, TALL = 49, BRIDGE = 23, SCALE = 65, NUT = BRIDGE + SCALE, FRONT = 4.6, HOLE = 39, WAY = 4.25;
const TOP = [0.62, 0.36, 0.13], ROSE = [0.12, 0.035, 0.018], EBONY = [0.035, 0.03, 0.03], CEDAR = [0.22, 0.09, 0.035], INSIDE = [0.10, 0.055, 0.03], SILVER = [0.72, 0.70, 0.66], BONE = [0.86, 0.82, 0.70];
const PEGS = ['PEG1', 'PEG2', 'PEG3', 'PEG4', 'PEG5', 'PEG6'], NAMES = ['E', 'A', 'D', 'G', 'B', 'E'], OPEN = [40, 45, 50, 55, 59, 64];
/** how thick each string is, cm: three wound with silvered copper, three of nylon alone. (The G is thicker than the D. It is so on the real one: it has no metal) */
const THICK = [0.109, 0.089, 0.074, 0.102, 0.082, 0.071];
const ease = (a, b, f) => a + (b - a) * (0.5 - 0.5 * Math.cos(PI * Math.max(0, Math.min(1, f)))), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** half as wide as it is, so far up */
const wide = f => (f < 0.28 ? 18.5 * Math.pow(Math.max(0, 1 - Math.pow(1 - f / 0.28, 2.3)), 0.5) : f < 0.6 ? ease(18.5, 12, (f - 0.28) / 0.32) : f < 0.78 ? ease(12, 14, (f - 0.6) / 0.18)
  : 14 * Math.pow(Math.max(0, 1 - Math.pow((f - 0.78) / 0.22, 2.4)), 0.5));
const fretAt = n => BRIDGE + SCALE * Math.pow(2, -n / 12), across = (i, y) => (i - 2.5) * (1.16 - 0.3 * (y - BRIDGE) / SCALE), over = y => FRONT + 1.25 - 0.1 * (y - BRIDGE) / SCALE;
const lies = f => { const y = NUT - SCALE * f; return [0, y, over(y)]; }, front = f => [0, LOW + TALL * (1 - f), FRONT + 0.2];
/** a rod from a to b, so thick */
const beam = (P, name, material, colour, a, b, thick = 1) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
  P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-d[0], d[1]) }, () => P.part(name, material, colour, { roll: Math.atan2(d[2], Math.hypot(d[0], d[1])), size: [thick, l, thick] }));
};
const placeAt = t => BRIDGE + 13.28 * Math.pow(2, (t.v('PLACE') / 100 - 0.5) * 2.4), capo = t => Math.round(t.at('CAPO') / 100 * 9), capoAt = t => fretAt(capo(t)) + 0.9, OFF = [0, 1.95, 6]; // (OFF: on the stand's foot, when it is not on the neck)
/** the head leans back, and has a roller for each string: E, A, D up its left side and high E, B, G up its right */
const LEAN = 0.2, SLOT = 1.72, row = i => (i < 3 ? i : 5 - i), side = i => (i < 3 ? -1 : 1), up = i => 5.2 + 3.6 * row(i), head = (x, y, z) => [x, NUT + y * Math.cos(LEAN) - z * Math.sin(LEAN) * -1, FRONT + 0.1 - y * Math.sin(LEAN) + z * Math.cos(LEAN)];
const rollAt = i => side(i) * (2.45 - 0.62 * row(i)), peg = i => head(side(i) * 4.15, up(i), -3.7); // (a button stands behind the head, on the worm beside its plate)
/** which two strings a screw is stuck between: the first between D and G, the next to one side of them and then to the other. The engine's (Guitar.h) */
const GAPS = [2, 3, 1, 4, 0], gapOf = n => GAPS[n % 5];
/** where the fingers that pluck stand: at PLACE, and no farther up than the middle of the shortest string (Guitar.cpp plucks no farther either) */
const standsAt = t => { let y = placeAt(t); for (let i = 0; i < 6; ++i) { const held = t.told.length > 11 ? t.told[i] % 32 : 0; if (held > 1) y = Math.min(y, (BRIDGE + fretAt(held - 1)) / 2); } const k = t.keep; return (k.stands = k.stands == null || t.still ? y : k.stands + (y - k.stands) * Math.min(1, t.dt * 30)); };
/** how the finger goes when it plucks, 0 to 1: across, and the string with it until it slips off */
const SLIP = 0.3, REST = 0.27, RAIL = 4.4; // (it is heard as it slips off. REST: how far beside its string it waits, so that no finger is in the next one. RAIL: how far under them their rail is)
/** the rails of the fingers that stop the strings: one for each, a higher one for a string farther in, so that they pass each other */
const railAt = i => [side(i) * (4.9 + 0.95 * row(i)), 7.1 + 0.75 * row(i)], RUNS = [44, 88.6];
/** its box, open: the boards as thing.spl's `box` has them, a bit each in what the engine says is off */
const BOX = () => S88Tabletop.kind('guitar').bodies[0].slice(1).map(([, ...q]) => q), RAW = [0.60, 0.40, 0.20];
function fittings(P, t, parts, slack) {
  if (parts & 2) {
    const bridge = () => {
      P.part('bridge', 'rosewood'); P.part('saddle', 'bone');
      P.part('tiesWound', 'silver'); P.part('tiesPlain', t.made('STRINGS'));
    };
    if (t.told[3] >> 10 & 1) P.in({ x: 0.8, y: -3.4, z: 0.5, turn: 0.02 }, bridge);
    else bridge();
  }
  if (parts >> 7 & 1) P.part('label', 'card', [0.42, 0.36, 0.24], { x: 0, y: HOLE - 1.6, z: 0.45 - FRONT });
  if (parts >> 13 & 1) {
    P.part('neck', 'cedar'); P.part('board', 'ebony'); P.part(slack ? 'wire' : 'frets', 'nickelSilver'); P.part('nut', 'bone'); P.part('plates', 'brass');
    for (let i = 0; i < 6; ++i) {
      const r = head(rollAt(i), up(i), -0.9);
      P.in({ x: side(i) * 2.9, y: r[1], z: r[2] }, () => { P.part('roller', 'bone', null, { x: -side(i) * 0.95, roll: -t.v(PEGS[i]) * 0.9 }); P.part('gear', 'brass', null, { x: side(i) * 1.05, roll: -t.v(PEGS[i]) * 0.9 }); });
      const b = peg(i), taken = t.taken === PEGS[i]; P.in({ x: b[0], y: b[1], z: b[2], roll: -LEAN }, () => { P.part('worm', 'brass'); P.part('button', 'lacquer', taken ? [0.45, 0.68, 1] : 'blue', { tip: t.v(PEGS[i]) * 1.2 }); });
      if (slack) beam(P, 'string', i < 3 ? 'metal' : t.made('STRINGS'), i < 3 ? SILVER : null,
        [across(i, NUT), NUT, over(NUT)], head(rollAt(i), up(i) - 0.12, -0.36), THICK[i]);
    }
  }
  if (slack) for (let i = 0; i < 6; ++i) {
    const curl = o => P.part(i < 3 ? 'curl' : 'curlPlain', i < 3 ? 'metal' : t.made('STRINGS'), i < 3 ? SILVER : null, o);
    if (parts & 2) curl({ x: across(i, BRIDGE), y: BRIDGE, z: FRONT + 1, turn: i });
    if (parts >> 13 & 1) curl({ x: across(i, NUT), y: NUT, z: over(NUT), tip: PI - 0.12 * (i - 2.5), turn: i });
  }
}
function opened(P, parts) {
  P.cut('box', parts);
  for (let i = 0; i < 12; ++i) if (parts >> i & 1) P.part('brace' + i, 'spruce', RAW);
  for (const k of [0, 1]) if (parts >> (12 + k) & 1) P.part('block' + k, 'cedar');
}
S88TableLook('guitar', {
  ...(window.S88TablePlayMap ? window.S88TablePlayMap.bind({
    kind: 'strings', player: 'builtin', selfWhy: 'Built-in six-finger plucking rail and six-finger fretting rails',
    frets: 19, fretless: false, wide: 2.2, range: [40, 83], front: [0, 0, 1],
    strings: OPEN.map((n, i) => [n, across(i, NUT), NUT, over(NUT), across(i, BRIDGE), BRIDGE, over(BRIDGE), across(i, BRIDGE + 13), BRIDGE + 13, over(BRIDGE + 13)]),
  }) : {}),
  ends: { out: [[8, 9, 0]] }, front: true,
  shapes(K) {
    const flat = K.roll(PI / 2), ring = (r0, r1, h) => K.lathe([[r0, 0], [r1, 0], [r1, h], [r0, h]], 60);
    // the outline as it goes round, and the front between it and the sound hole
    const rim = u => { const s = u < 0.5 ? 1 : -1, f = 0.5 - 0.5 * Math.cos(PI * (u < 0.5 ? u * 2 : 2 - u * 2)); return [s * (wide(f) + 0.15 * Math.min(1, 40 * f, 40 * (1 - f))), LOW + TALL * f]; };
    const holed = K.sheet((u, v) => { const p = rim(u), a = Math.atan2(p[1] - HOLE, p[0]), h = [Math.cos(a) * WAY, HOLE + Math.sin(a) * WAY]; return [h[0] + (p[0] - h[0]) * v, h[1] + (p[1] - h[1]) * v, FRONT]; }, 220, 10, 0.26);
    const whole = K.sheet((u, v) => { const w = v * 2 - 1; return [w * (wide(u) + 0.15), LOW + TALL * u, -FRONT]; }, 96, 12, 0.24), wall = s => K.sheet((u, v) => [s * wide(u), LOW + TALL * u, -FRONT + 2 * FRONT * v], 100, 2, 0.24);
    const edge = [1, -1].map(s => [K.tube(Array.from({ length: 81 }, (_, i) => [s * wide(i / 80), LOW + TALL * i / 80, FRONT + 0.05]), 0.24, 6)]);
    const frets = Array.from({ length: 19 }, (_, i) => [K.box(5.6 + 0.02 * i, 0.16, 0.2, 0.04), K.at(0, fretAt(i + 1), FRONT + 0.86)]);
    const lean = K.mul(K.at(0, NUT, FRONT + 0.1), K.roll(-LEAN)), onHead = list => list.map(([s, m]) => [s, K.mul(lean, m)]);
    const tied = list => K.join(...list.map(i => { const x = across(i, BRIDGE), z = FRONT; return [K.tube([[x, BRIDGE - 1.1, z + 0.62], [x, BRIDGE - 2.35, z + 0.66], [x + 0.1, BRIDGE - 2.5, z + 1.05], [x + 0.12, BRIDGE - 1.7, z + 1.3], [x + 0.02, BRIDGE - 1.02, z + 1.12], [x - 0.12, BRIDGE - 1.3, z + 1.3], [x - 0.2, BRIDGE - 2.2, z + 1.3], [x - 0.3, BRIDGE - 2.9, z + 0.9]], THICK[i] / 2, 3)]; }));
    return {
      base: K.join([K.box(30, 1.4, 20, 0.5), K.at(0, 0.7, -2)], [K.box(1.8, 94, 1.8, 0.4), K.at(0, 47, -10)], [K.box(1.8, 1.8, 9, 0.4), K.at(0, 90, -6)],
        ...[-1, 1].map(s => [K.box(2, 2, 13, 0.6), K.at(s * 9, 6.4, -3)]), ...[-1, 1].map(s => [K.box(1.6, 6, 1.6, 0.4), K.at(s * 9, 3.4, -8)])),
      top: holed, back: whole, ribs: K.join([wall(1)], [wall(-1)]), edge: K.join(...edge),
      rose: K.join([ring(4.5, 6.3, 0.1), K.mul(K.at(0, HOLE, FRONT + 0.1), flat)], [ring(WAY - 0.12, WAY + 0.06, 0.34), K.mul(K.at(0, HOLE, FRONT - 0.17), flat)]),
      inlay: K.join([ring(4.75, 4.95, 0.12), K.mul(K.at(0, HOLE, FRONT + 0.12), flat)], [ring(5.85, 6.05, 0.12), K.mul(K.at(0, HOLE, FRONT + 0.12), flat)]),
      // what is seen through the hole: the back from inside, dark, with a brace across it, and a paper label
      inside: K.join([K.box(22, 24, 0.2, 0.05), K.at(0, HOLE - 1, 0.3 - FRONT)], [K.box(22, 0.8, 1.4, 0.2), K.at(0, HOLE + 3.4, 1 - FRONT)]), label: K.box(6.4, 4.4, 0.06, 0.02),
      // the bridge: two wings, the saddle's bed and the block that the strings are tied to
      bridge: K.join([K.box(19, 2.9, 0.4, 0.15), K.at(0, BRIDGE - 0.9, FRONT + 0.3)], [K.box(8.4, 0.95, 0.85, 0.12), K.at(0, BRIDGE, FRONT + 0.5)], [K.box(8.2, 1, 1.05, 0.12), K.at(0, BRIDGE - 1.78, FRONT + 0.6)]),
      saddle: K.join([K.box(7.8, 0.26, 0.6, 0.08), K.at(0, BRIDGE, FRONT + 0.93)], ...[-1.3, -2.25].map(y => [K.box(8.1, 0.12, 0.08, 0.02), K.at(0, BRIDGE + y, FRONT + 1.13)])),
      tiesWound: tied([0, 1, 2]), tiesPlain: tied([3, 4, 5]),
      neck: K.join([K.sheet((u, v) => { const a = PI * v; return [Math.cos(a) * (2.9 - 0.3 * u), 53 + 36 * u, FRONT - 0.2 - Math.sin(a) * 2.2]; }, 1, 14, 0.3)], [K.box(5.4, 4, 6.5, 0.8), K.at(0, 55, 1)],
        // the head: its foot, two sides and a middle with the slots between them, and its end
        ...onHead([[K.box(5.6, 3.6, 1.9, 0.3), K.at(0, 1.2, -0.95)], [K.box(7.4, 1.4, 1.9, 0.3), K.at(0, 3, -0.95)], ...[-1, 1].map(s => [K.box(1.05, 12.4, 1.9, 0.2), K.at(s * 3.17, 8.8, -0.95)]), [K.box(1.5, 12.4, 1.9, 0.2), K.at(0, 8.8, -0.95)],
          [K.box(7.4, 2.6, 1.9, 0.3), K.at(0, 15.6, -0.95)], [K.box(4.4, 1, 1.9, 0.4), K.at(0, 17.1, -0.95)]])),
      plates: K.join(...onHead([-1, 1].map(s => [K.box(0.16, 11, 1.3, 0.05), K.at(s * 3.8, 8.8, -0.95)]))), roller: K.join([K.lathe([[0.001, -1.35], [0.5, -1.35], [0.5, 1.35], [0.001, 1.35]], 8), K.tip(PI / 2)]),
      board: K.join([K.box(5.7, NUT - HOLE - 5, 0.8, 0.1), K.at(0, (NUT + HOLE + 5) / 2, FRONT + 0.4)]), frets: K.join(...frets), nut: K.join([K.box(5.6, 0.5, 1.2, 0.1), K.at(0, NUT + 0.2, FRONT + 0.6)]),
      string: K.lathe([[0.5, 0], [0.5, 1]], 8), button: K.box(1.9, 2.1, 0.95, 0.42), worm: K.join([K.lathe([[0.2, 0.3], [0.2, 1.7], [0.3, 1.8], [0.3, 3.6], [0.2, 3.7]], 6), flat]), gear: K.join([K.lathe([[0.001, -0.14], [0.62, -0.14], [0.62, 0.14], [0.001, 0.14]], 8), K.tip(PI / 2)]),
      rail: K.join([K.box(16, 1.3, 1.3, 0.3)], ...[-1, 1].map(s => [K.box(1, 1, 5, 0.2), K.at(s * 7.8, 0, -2.4)])), feet: K.join(...[-1, 1].map(s => [K.box(1.7, 1.7, 0.45, 0.15), K.at(s * 7.8, 0, -5)])),
      // a finger that plucks: rubber, bent over its string from below, with a narrow nose that reaches a little past it
      tip: K.join([K.tube([[0, -RAIL, 3.9], [0, 0.9 - RAIL, 4.1], [0, -1.5, 3.4], [0, -0.35, 2.1], [0, 0, 0.8]], 0.25, 12)], [K.lathe([[0.001, -0.22], [0.13, -0.17], [0.2, 0], [0.21, 0.4], [0.25, 0.8], [0.001, 1.0]], 18), flat]),
      runs: K.join(...[0, 1, 2, 3, 4, 5].flatMap(i => { const [x, z] = railAt(i), s = side(i), leg = (y, from) => [K.box(0.5, 0.9, z - from, 0.1), K.at(x, y, (z + from) / 2)]; return [[K.lathe([[0.001, RUNS[0] - 0.6], [0.28, RUNS[0] - 0.5], [0.28, RUNS[1]], [0.001, RUNS[1] + 0.1]], 12), K.at(x, 0, z)], leg(RUNS[0], FRONT + 0.3), leg(57.6, 3.6), leg(88, 3.6)]; }),
        ...[-1, 1].flatMap(s => [[K.box(2.9, 1.3, 0.35, 0.1), K.at(s * 5.85, RUNS[0], FRONT + 0.3)], ...[88, 57.6].map(y => [K.box(4.6, 0.9, 0.7, 0.2), K.at(s * 4.9, y, 3.6)])])),
      knob: K.join([K.lathe([[0.001, -1.4], [1.0, -1.3], [1.1, 0], [1.0, 1.3], [0.001, 1.4]], 22), K.tip(PI / 2)]),
      sleeve: K.lathe([[0.28, -0.6], [0.42, -0.5], [0.42, 0.5], [0.28, 0.6]], 18), arm: K.lathe([[0.3, 0], [0.3, 1]], 10),
      // Six half-centimetre pads share one rail when the stand breaks.
      cap: K.lathe(Array.from({ length: 7 }, (_, i) => {
        const a = -PI / 2 + PI * i / 6;
        return [Math.max(0.001, Math.cos(a) * 0.5), Math.sin(a) * 0.6];
      }), 12),
      capo: K.join([K.box(7.4, 1.1, 1, 0.35), K.at(0, 0, 0.9)], [K.box(1, 1.1, 5, 0.3), K.at(3.7, 0, -1.4)], [K.box(6, 1, 0.9, 0.3), K.at(1, 0, -3.6)]), lever: K.join([K.box(0.8, 3.4, 1.4, 0.3), K.at(4.5, -1.1, 0.4)]), head: K.join([K.lathe([[0.001, 0.86], [0.64, 1.06], [0.64, 1.56], [0.001, 1.66]], 16), flat]), tag: K.join([K.box(1.6, 1.3, 1, 0.3), K.at(4.4, 0, 0)]),
      screw: K.join([K.lathe([[0.001, -1.8], [0.2, -1.4], [0.2, 0.9], [0.6, 1.1], [0.6, 1.5], [0.001, 1.6]], 16), flat], ...[0, 1, 2, 3, 4].map(i => [K.lathe([[0.2, 0], [0.34, 0.09], [0.2, 0.18]], 12), K.mul(K.at(0, 0, -1.2 + i * 0.4), flat)])),
      block0: K.join([K.plate(() => 1, 0, 0.25 - FRONT, FRONT - 0.25, 24), K.mul(K.at(0, LOW + 1.1, 0), K.mul(flat, K.size(4, 1, 1.1)))]), block1: K.join([K.box(7, 3, 2 * FRONT - 0.5, 0.5), K.at(0, LOW + TALL - 1.8, 0)]),
      crack: K.tube([[0, 0, 0], [0.7, 1.9, 0], [0.1, 3.8, 0], [0.9, 6, 0], [0.4, 8.1, 0], [1, 10, 0]], 0.15, 5), ...Object.fromEntries([['curl', 0.045], ['curlPlain', 0.042]].map(([k, r]) => [k, K.tube(Array.from({ length: 10 }, (_, i) => { const u = i / 9, a = u * 8; return [Math.sin(a) * 1.4 * u, u * 8, 0.6 + 3.4 * u + Math.cos(a) * 1.4 * u]; }), r, 3)])),
      cloth: K.box(8, 1, 0.8, 0.3), dark: K.join([K.lathe([[1, 0], [1, 0.06], [0.001, 0.07]], 48), flat]), oring: K.join([ring(0.94, 1.1, 0.24), flat]), brick: K.box(6, 2.2, 2.6, 0.18), band: K.box(1.4, 2.3, 2.7, 0.1),
    };
  },
  surfaces(form) {
    if (form !== 'box') return []; // the stand and neck use their own solid sections
    const front = { ids: [0,1,2,3,4,5], axes: [1,0], grain: 1 };
    return [
      { ...front, name: 'top', material: 'spruce', colour: TOP, skin: 0.35, side: 1, stride: [4,10], wood: 'spruce' },
      { ...front, name: 'rose', material: 'rosewood' }, { ...front, name: 'inlay', material: 'bone' },
      { ...front, name: 'edge', material: 'rosewood' },
      { name: 'back', material: 'rosewood', ids: [6,7], axes: [1,0], grain: 1, skin: 0.35, side: -1, stride: [2,12] },
      { name: 'ribs', rib: true, stride: [2,2], material: 'rosewood', ids: [8,9,10,11], axes: [1,0], grain: 1, skin: 0.3, how: [48,9.5,1] },
    ];
  },
  piece(P, b, t) { opened(P, b.parts); fittings(P, t, b.parts, true); },
  more(K, name) {
    if (name === 'wire') return { transient: true, ...K.join(...Array.from({ length: 19 }, (_, i) => {
      const x = 2.8 + 0.01 * i, y = fretAt(i + 1);
      return [K.tube([[-x, y, FRONT + 0.86], [x, y, FRONT + 0.86]], 0.1, 4)];
    })) };
    if (!name.startsWith('brace')) return null;
    const even = Array.from({ length: 101 }, (_, i) => LOW + TALL * (0.5 - 0.5 * Math.cos(PI * i / 100))), half = y => wide((y - LOW) / TALL);
    const line = (s, from, to, z) => K.tube(even.filter((y, i) => !(i % 2) && y > from && y < to).map(y => [s * (half(y) - 0.4), y, z]), 0.32, 4), bar = (a, b, z) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d); return [K.box(0.6, l, 1.1, 0.2), K.mul(K.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z), K.tip(Math.atan2(-d[0], d[1])))]; };
    // under the front five braces that spread like a fan, and one over and one under the hole; across the back three; and round the sides the strips that both are glued to
    const braces = i => {
      const [x, , z, w, , h] = BOX()[i], a = x - w / 2, b = x + w / 2, bars = (list, at) => list.filter(y => y > z && y < z + h).map(y => bar([Math.max(a, 0.5 - half(y)), y], [Math.min(b, half(y) - 0.5), y], at));
      if (i < 6) return [...bars([33.4, 45.2], FRONT - 0.65), ...(i < 3 ? [-2, -1, 0, 1, 2].filter(k => Math.abs(k * 5 - x) < w / 2).map(k => bar([k * 5, 12 + Math.abs(k)], [k * 3.9, 31.5], FRONT - 0.6)) : [])];
      return i < 8 ? bars([16, 29, 45], 0.65 - FRONT) : i < 12 ? [[line(Math.sign(x), z + 0.5, z + h - 0.5, FRONT - 0.5)], [line(Math.sign(x), z + 0.5, z + h - 0.5, 0.5 - FRONT)]] : null;
    };
    const list = braces(+name.slice(5));
    return list?.length ? { ...K.join(...list), transient: true } : null;
  },
  draw(P, t) {
    const told = t.told.length > 11 && !t.still, k = t.keep; k.s ||= PEGS.map(() => ({ plucks: null, go: 1, way: 1, fret: 0, on: 0, by: false }));
    const lost = Math.round(t.told[12] || 0) | (t.detached?.(0) || 0), has = i => !(lost / 2 ** i & 1), frontAt = (x, y) => { const k = BOX().findIndex(([a, , z, w, , h], i) => i < 6 && y >= z && y < z + h && Math.abs(x - a) <= w / 2); return k < 0 || has(k); };
    const slack = !has(1) || !has(13);
    fittings(P, t, ~lost, slack);
    P.part('base', 'walnut'); if (!lost) { P.part('rose', 'rosewood'); P.part('inlay', 'bone'); }
    if (!lost) { P.part('back', 'rosewood'); P.part('ribs', 'rosewood', null, { how: [48, 9.5, 1] }); P.part('top', 'spruce', TOP); P.part('edge', 'rosewood'); P.part('inside', 'rosewood', INSIDE); }
    else opened(P, ~lost);
    P.part('runs', 'springSteel');
    const at = capo(t), y0 = standsAt(t), screws = t.lies.filter(q => q[0] === 'screw').map(([, much, where, nth], n) => ({ much, y: lies(where / 100)[1], gap: gapOf(nth ?? n), r: 0.34 * (0.7 + much / 9) })); let sum = 0;
    for (let i = 0; i < 6; ++i) {
      const q = k.s[i], raw = t.told.length > 11 ? t.told[i] : 0, held = raw % 32, gone = (raw >> 9 & 1) > 0, plucks = Math.floor(raw / 32) % 8, swing = told ? t.told[6 + i] : 0; sum += swing;
      if (plucks !== q.plucks) { if (q.plucks != null) { q.by = (raw >> 8 & 1) > 0; q.go = SLIP - 1e-3; if (!q.by) q.way = -q.way; } q.plucks = plucks; } else q.go = Math.min(1, q.go + t.dt * 6.5);
      if (held > 1) q.fret += (held - 1 - q.fret) * Math.min(1, t.dt * 40); q.on += ((held > 1 && held - 1 > at ? 1 : 0) - q.on) * Math.min(1, t.dt * 30);
      const wound = i < 3, material = wound ? 'metal' : t.made('STRINGS'), colour = wound ? SILVER : null, thick = THICK[i], stop = held > 1 ? held - 1 : at, end = stop ? fretAt(stop) : NUT, line = (a, b) => beam(P, 'string', material, colour, a, b, thick);
      // ---- the finger that plucks: from one side of its string to the other, the string along with it until it slips off its nose
      const stands = y0 + (i % 2 ? 0.6 : -0.6), aside = q.by ? q.way * REST : q.way * (q.go < SLIP ? -REST + (REST + 0.12) * q.go / SLIP : 0.12 + (REST - 0.12) * Math.min(1, (q.go - SLIP) / 0.3));
      const pulled = !q.by && q.go < SLIP && plucks === q.plucks ? Math.max(0, aside * q.way + 0.2 + thick / 2) * q.way : 0;
      // ---- the string: tied, over the saddle, past the screws beside it, to the fret or the nut, and to its roller
      const marks = [[BRIDGE, 0, 0]], shakes = pulled ? 0 : Math.min(0.42, swing * 1.4), free = end - BRIDGE; if (pulled && stands < end) marks.push([stands, pulled, 0.05]);
      for (const s of screws) if ((s.gap === i || s.gap === i - 1) && s.y < end) { const mid = (across(s.gap, s.y) + across(s.gap + 1, s.y)) / 2, w = s.gap === i ? -1 : 1; marks.push([s.y, mid + w * (0.2 * (0.7 + s.much / 9) + thick / 2) - across(i, s.y), 0]); }
      if (shakes > 0.004) for (const f of [0.25, 0.5, 0.75]) marks.push([BRIDGE + free * f, shakes * Math.sin(PI * f) * Math.sin(t.secs * 77 + i), 0]);
      marks.sort((a, b) => a[0] - b[0]); marks.push([end, 0, stop ? -0.3 : 0]); if (stop) marks.push([NUT, 0, 0]);
      if (!slack) {
        if (gone) { P.part(i < 3 ? 'curl' : 'curlPlain', material, colour, { x: across(i, BRIDGE), y: BRIDGE + 0.2, z: FRONT + 1, turn: i }); P.part(i < 3 ? 'curl' : 'curlPlain', material, colour, { x: across(i, NUT), y: NUT, z: over(NUT) - 0.5, tip: PI - 0.12 * (i - 2.5), turn: i }); } // (it snapped)
        const pts = marks.map(([y, dx, dz]) => [across(i, y) + dx, y, over(y) + dz]); line([across(i, BRIDGE), BRIDGE - 1.1, FRONT + 0.62], pts[0]); if (!gone) for (let j = 1; j < pts.length; ++j) line(pts[j - 1], pts[j]);
        const over_ = head(rollAt(i), up(i) - 0.12, -0.36); line(pts[pts.length - 1], over_);
      }
      P.part('tip', 'rubber', 'red', { x: across(i, stands) + aside, y: stands, z: over(stands) + 0.1 + (q.by ? 0 : 0.5 * Math.sin(PI * Math.max(0, (q.go - 0.6) / 0.4))) });
      // ---- and the one that stops it
      const f = fretAt(Math.max(1, q.fret)) + 0.8, z = over(f) + 0.35 + (1 - q.on) * 1.6, [x, rz] = railAt(i), top = rz + 1.1 + (1 - q.on) * 0.6; P.part('sleeve', 'brass', null, { x, y: f, z: rz });
      beam(P, 'arm', 'springSteel', null, [x, f, rz], [x, f, top]); beam(P, 'arm', 'springSteel', null, [x, f, top], [across(i, f), f, z + 0.3]); P.part('cap', 'rubber', 'red', { x: across(i, f), y: f, z: z + 0.1 });
    }
    P.in({ y: y0 - RAIL, z: FRONT + 5.4 }, () => { P.part('rail', 'beech'); P.part('feet', 'felt', [0.14, 0.13, 0.13]); P.part('knob', 'rubber', 'blue', { x: 9.4 }); });
    { const how = at ? { y: capoAt(t), z: over(NUT) - 0.4 } : { y: OFF[1], z: OFF[2], tip: PI }; P.part('capo', 'rubber', 'black', how); P.part('lever', 'rubber', 'blue', how); }
    for (const s of screws) { const how = { x: (across(s.gap, s.y) + across(s.gap + 1, s.y)) / 2, y: s.y, z: over(s.y) + 0.3, size: 0.7 + s.much / 9 }; P.part('screw', 'springSteel', null, how); P.part('head', 'enamel', 'blue', how); }
    for (let i = 0; told && i < 3; ++i) { const c = Math.floor(t.told[i] / 1024) % 256, h = c % 128; if (!h) continue; const y = Math.max(LOW + 3, Math.min(LOW + TALL - 13, h - 5)), x = (c > 127 ? 1 : -1) * Math.max(6.5, wide((y + 5 - LOW) / TALL) * 0.36); if (frontAt(x, y + 5)) P.part('crack', 'flat', 'black', { x, y, z: FRONT + 0.2 }); }
    let bricks = 0; for (const [what, much, where] of t.lies) {
      if (what === 'cloth') { const p = lies(where / 100); const how = { y: p[1], z: p[2] - 0.45, size: [1, Math.max(0.5, much / 10), 0.8] }; P.part('cloth', 'felt', 'grey', how); P.part('tag', 'felt', 'blue', { ...how, size: [1, 1, 1] }); }
      else if (what === 'hole') { const p = front(where / 100), r = Math.min(much / 20, wide(1 - where / 100) * 0.9); if (!frontAt(-7, p[1])) continue; P.part('dark', 'flat', 'black', { x: -7, y: p[1], z: p[2], size: [r, r, 1] }); P.part('oring', 'rubber', 'blue', { x: -7, y: p[1], z: p[2] - 0.05, size: [r, r, 1] }); }
      else if (what === 'brick') bricks += Math.round(much);
    }
    // (they lie on the back, inside, and are seen through the hole)
    for (let i = 0; i < Math.min(7, bricks); ++i) P.in({ x: (i % 2 ? 0.7 : -0.7) * 0.6, y: HOLE - 3 + (i % 3) * 2.35, z: FRONT - 2.3 + 0.3 * (i % 2) - (i > 2 ? 2.7 : 0) }, () => { P.part('brick', 'paper', [0.40, 0.11, 0.06]); if (i === 0) P.part('band', 'rubber', 'blue', { x: 2.2 }); });
    P.light(0, HOLE, 18, 30, 'sound', told ? Math.min(0.18, sum * 0.2) : 0);
  },
  /** what a hand can take hold of: the plucking rail, the capo, the pegs, the box, and what lies on it */
  parts: () => [{ part: 'STRINGS', at: [0, BRIDGE + 22, over(BRIDGE + 22)], r: 60 }],
  grips(t) {
    const list = [{ dial: 'PLACE', at: [9.4, standsAt(t) - RAIL, FRONT + 5.4], by: [0, 24.7, 0] }, { dial: 'CAPO', tap: true, at: capo(t) ? [4.5, capoAt(t) - 1.1, FRONT + 1] : [OFF[0] - 4.5, OFF[1] + 1.1, OFF[2] + 1] }, { part: 0, along: 0.2, at: [-11, LOW + 11, FRONT], r: 30 }];
    PEGS.forEach((dial, i) => list.push({ dial, at: peg(i), by: [0, 14, 0], r: 18 }));
    let n = 0; t.lies.forEach((q, i) => { const nth = q[0] === 'screw' ? q[3] ?? n : 0; n += q[0] === 'screw';
      if (q[0] === 'brick') return list.push({ lies: i, at: [2, HOLE - 3, FRONT + 1], way: () => [2, HOLE - 3, FRONT + 1] });
      const gap = gapOf(nth), way = q[0] === 'hole' ? f => { const p = front(f / 100); return [-7, p[1], p[2]]; } : q[0] === 'screw' ? f => { const p = lies(f / 100); return [(across(gap, p[1]) + across(gap + 1, p[1])) / 2, p[1], p[2] + 1]; } : f => lies(f / 100);
      list.push({ lies: i, at: way(q[2]), way });
    });
    return list;
  },
  /** its strings, for a finger: from the saddle to the middle, as far as the engine has it (Guitar.h hand) */
  wires: () => OPEN.map((key, i) => ({ key, name: NAMES[i], a: [across(i, BRIDGE), BRIDGE, over(BRIDGE)], b: [across(i, BRIDGE + SCALE / 2), BRIDGE + SCALE / 2, over(BRIDGE + SCALE / 2)] })),
});
})();
