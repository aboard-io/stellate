// An electric clavichord drawn with its lid off and the strip under its keys. It faces along x: the
// keys at one end, the harp behind them, the bass at -z. Each key is a steel channel that turns just behind the anvil, so the harp lies
// open. Under the channel hangs a rubber tip that pins a string to the anvil. The strings run aslant, nearly side by side, from sixty
// machines at the front, round a rail, through a woven band of yarn, over one anvil and past two straight pickups to a bridge of maple, and are hitched
// behind it. Sizes the engine shares: src/stellate88/ClavHarp.h (LONG, SHORT, STEEP, LESS, ANVIL, APART) and table/Clavkeys.h. Where the numbers
// are from: docs/TABLE-MODELS.md. Which keys are down and how far a string swings is the engine's to say. Blue marks what a hand can move.
(function () {
'use strict';
/** @typedef {[RoomMeshData, TableMat4]} Piece */
const LOW = 29, KEYS = 60, FRONT = -18.5, BACK = -5, APART = 1.371, ANVIL = -1, HINGE = 4, OVER = 8.5, TOP = 12.6, LEGS = 60, LONG = 74, SHORT = 14, STEEP = 3.87, LESS = 2.4, WHITE = 2.35, DIP = 0.0386, GAP = 0.07, UNDER = 0.06;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), BLACK = [1, 3, 6, 8, 10], isBlack = (/** @type {number} */ k) => BLACK.includes(k % 12), all = Array.from({ length: KEYS }, (_, i) => LOW + i), HIGH = LOW + KEYS - 1;
const part = (/** @type {number} */ k) => clamp((k - LOW) / (KEYS - 1), 0, 1), steep = (/** @type {number} */ k) => STEEP + (LESS - STEEP) * part(k), slant = (/** @type {number} */ k) => Math.atan(steep(k)), across = (/** @type {number} */ k) => (k - (LOW + HIGH) / 2) * APART;
/** a place on a string, so many cm from its anvil toward the bridge (less than 0: toward the yarn): [x, z] */
const on = /** @returns {TableVec2} */ (/** @type {number} */ k, /** @type {number} */ cm) => { const l = Math.hypot(1, steep(k)); return [ANVIL + cm / l, across(k) + cm * steep(k) / l]; };
/** how far along string k a straight line through a and b crosses it */
const cross = (/** @type {number} */ k, /** @type {TableVec2} */ a, /** @type {TableVec2} */ b) => { const l = Math.hypot(1, steep(k)), /** @type {TableVec2} */ u = [1 / l, steep(k) / l], /** @type {TableVec2} */ d = [b[0] - a[0], b[1] - a[1]]; return ((a[0] - ANVIL) * d[1] - (a[1] - across(k)) * d[0]) / (u[0] * d[1] - u[1] * d[0]); };
const /** @type {[TableVec2, TableVec2]} */ BRIDGE = [on(LOW, LONG), on(HIGH, SHORT)], long = (/** @type {number} */ k) => cross(k, ...BRIDGE);
// the pickups, each a straight bar: how far from the bridge it is over the lowest string and over the highest
const /** @type {[TableVec2, TableVec2]} */ NEARER = [on(LOW, LONG - 4), on(HIGH, SHORT - 4)], /** @type {[TableVec2, TableVec2]} */ MIDDLE = [on(LOW, LONG - 18.5), on(HIGH, SHORT - 6.5)];
const whites = (/** @type {number} */ k) => Math.floor(k / 12) * 7 + Number([0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][k % 12]), /** @type {Record<number, number>} */ SKEW = { 1: -0.28, 3: 0.28, 6: -0.34, 8: 0, 10: 0.34 }, keyAt = (/** @type {number} */ k) => (whites(k) - 34 + (isBlack(k) ? 0.5 : 0)) * WHITE + (SKEW[k % 12] || 0);
const wound = (/** @type {number} */ k) => k < LOW + 23, thick = (/** @type {number} */ k) => (k < 39 ? 0.041 : k < 44 ? 0.036 : k < 52 ? 0.028 : k < 56 ? 0.014 : 0.0115) + 0.012; // (a hair over: they are to be seen)
// (the anvil's top is so far under a string's middle. Each tip is set for its own string: with the key down there is just that string between them)
const SEAT = UNDER + 0.06, hangs = (/** @type {number} */ k) => DIP * (HINGE - ANVIL) - SEAT + 2 * thick(k);
const SWITCH = ['BRILLIANT', 'TREBLE', 'MEDIUM', 'SOFT', 'BOTH', 'OTHER'], bay = /** @returns {TableVec3} */ (/** @type {number} */ i) => [-10.6, 15, -57.4 + i * 2.35 + (i > 3 ? 0.8 : 0)], /** @type {TableVec3} */ VOLUME = [-1.4, 14.85, -50.8], /** @type {TableVec3} */ SLIDE = [-13, 15.35, 50.6], RUN = 13, MUTED = 1.5;
const /** @type {TableVec3[]} */ FEET = [[-16, 0, -58], [-16, 0, 58], [16, 0, -58], [16, 0, 58]];
// what takes the yarn off the strings: a lever on the right-hand panel. Over to the back, and the yarn is down off them
const /** @type {TableVec3} */ LETS = [-9, 14.9, 45.2], leans = (/** @type {Pick<StandThingArg,"at">} */ t) => (t.at('YARN') > 50 ? -0.5 : 0.5);
const slide = (/** @type {Pick<StandThingArg,"at">} */ t) => SLIDE[0] + RUN * t.at('MUTE') / 100;

/** @type {TablePlayMapSpec} */
const CLAV_PLAY = {
  kind: 'keys', player: 'keys', axis: 'z', manuals: 1, wide: WHITE, range: [LOW, HIGH],
  front: [-1, 0, 0], up: [0, 1, 0],
  items: all.map(k => isBlack(k)
    ? [k, BACK - 4.5, LEGS + TOP + 1.1, keyAt(k), 9, 1.5, 1.35, 1, 0]
    : [k, (FRONT + BACK) / 2, LEGS + TOP, keyAt(k), BACK - FRONT, 1.4, WHITE, 0, 0]),
};

S88TableLook('clavkeys', {
  play: CLAV_PLAY, wide: WHITE,
  ends: { out: [[16, LEGS + 9, -60.2]] }, LEGS,
  sits: true, steep: 0.98, // (seen from so far above, one looks in)
  long, across, on, keyAt, isBlack, slant, KEYS_AT: [FRONT, BACK, LEGS + TOP],
  /** of key k: how high its tip hangs over the middle of its string, how far it comes down, how far under that the anvil is, and how thick the string is */ tip: (/** @type {number} */ k) => [hangs(k), DIP * (HINGE - ANVIL), SEAT, 2 * thick(k)],
  /** where a finger goes for a key: [along, high, across] */ spot: (what, key) => { const k = Number(key); if (what === 'string') { const p = on(k, long(k) * 0.35); return [p[0], LEGS + OVER, p[1]]; } return window.S88TablePlayMap ? window.S88TablePlayMap.spot(CLAV_PLAY, what, k) : [isBlack(k) ? BACK - 5 : FRONT + 3, LEGS + TOP + (isBlack(k) ? 1.1 : 0), keyAt(k)]; },
  /** some of it close to: so wide a piece of the keys about there, or of the strings */
  close(what, at, wide) {
    if (what === 'keys' && window.S88TablePlayMap) return window.S88TablePlayMap.close(CLAV_PLAY, what, at, wide);
    const w = wide / 2, mid = (/** @type {number} */ z, /** @type {number} */ most) => clamp(z, -most + Math.min(w, most), most - Math.min(w, most));
    if (!Array.isArray(at)) throw new Error("Expected x and z");
    const z = mid(at[1], 54), x = clamp(at[0], ANVIL + 4, 12); return { pts: [x - 8, x + 8].flatMap(q => [[q, LEGS + OVER, z - w], [q, LEGS + OVER, z + w]]), pitch: 1.12 };
  },
  shapes(K) {
    const at = K.at, M = K.mul, lie = Math.PI / 2, crowd = (/** @type {TableVec3[]} */ list, /** @type {RoomMeshData} */ one) => K.join(...list.map(/** @returns {Piece} */ p => [one, at(...p)]));
    const pan = /** @returns {Piece} */ (/** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ d, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, r = 0.3) => [K.box(w, h, d, r), at(x, y, z)];
    const wire = /** @returns {Piece} */ (/** @type {number} */ k, /** @type {TableVec3[]} */ pts, r = thick(k)) => [K.tube(pts, r, 5), at(0, 0, 0)], string = (/** @type {number} */ k) => { const p = /** @returns {TableVec3} */ (/** @type {number} */ cm, /** @type {number} */ y) => { const q = on(k, cm); return [q[0], y, q[1]]; }, end = p(-3.6 * Math.hypot(1, steep(k)), OVER - 0.1); return [wire(k, [p(long(k), OVER), p(long(k) + 1.7, OVER - 1.1)]), wire(k, [end, [end[0] - 0.5, OVER - 0.3, end[2] - (end[2] - across(k)) * 0.045], [-15.6, 6.1, across(k)]])]; };
    const row = (/** @type {boolean} */ is) => K.join(...all.filter(k => wound(k) === is).flatMap(string)), machine = /** @returns {TableVec2} */ (/** @type {number} */ k) => [-15.6, across(k)], post = /** @returns {TableVec2} */ (/** @type {number} */ k) => { const [x, z] = on(k, -3.6 * Math.hypot(1, steep(k))); return [x - 0.12, z + 0.16]; };
    // a straight bar from a to b, on the picture's floor, longer by `more` at each end
    const lay = (/** @type {TableVec2} */ a, /** @type {TableVec2} */ b) => M(at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2), K.turn(Math.atan2(b[1] - a[1], b[0] - a[0]))), far = (/** @type {TableVec2} */ a, /** @type {TableVec2} */ b) => Math.hypot(b[0] - a[0], b[1] - a[1]), bar = /** @returns {Piece} */ (/** @type {TableVec2} */ a, /** @type {TableVec2} */ b, /** @type {number} */ y, /** @type {number} */ h, /** @type {number} */ w, /** @type {number} */ more, roll = 0, r = 0.15) => [K.box(far(a, b) + more * 2, h, w, r), M(M(lay(a, b), at(0, y, 0)), K.roll(roll))];
    const seats = /** @returns {Piece[]} */ (/** @type {TableVec2} */ a, /** @type {TableVec2} */ b, /** @type {number} */ y, /** @type {number} */ more) => [-1, 1].map(s => [K.join(pan(1.5, 0.22, 2.6, 0, 0, 0, 0.05), pan(0.35, Math.abs(y - 5), 1.1, 0, (5 - y) / 2, 0, 0.05)), M(lay(a, b), at(s * (far(a, b) / 2 + more), y, 0))]), screws = /** @returns {Piece[]} */ (/** @type {TableVec2} */ a, /** @type {TableVec2} */ b, /** @type {number} */ y, /** @type {number} */ more) => [-1, 1].flatMap(s => [-0.85, 0.85].map(/** @returns {Piece} */ z => [K.lathe([[0.26, 0], [0.26, 0.12], [0.001, 0.2]], 10), M(lay(a, b), at(s * (far(a, b) / 2 + more), y, z))]));
    const poles = (/** @type {[TableVec2, TableVec2]} */ line, /** @type {number} */ y, /** @type {boolean} */ down) => crowd(all.map(k => { const p = on(k, cross(k, ...line)); return [p[0], y, p[1]]; }), K.lathe(down ? [[0.001, -0.4], [0.13, -0.4], [0.13, 0], [0.001, 0]] : [[0.001, 0], [0.13, 0], [0.13, 0.4], [0.001, 0.4]], 8));
    // a strand of the woven band, over one string and under the next, the strand beside it the other way
    const strand = /** @returns {Piece} */ (/** @type {number} */ i) => { const x = ANVIL - 1 - i * 0.36; return [K.tube(all.map(k => [x, OVER + 0.13 * ((k + i) & 1 ? 1 : -1), across(k) + (x - ANVIL) * steep(k)]), 0.21, 6), at(0, 0, 0)]; };
    const coil = (/** @type {number} */ r, /** @type {number} */ h, /** @type {number} */ n) => K.tube(Array.from({ length: n * 8 + 1 }, (_, i) => [r * Math.cos(i * Math.PI / 4), h * i / (n * 8), r * Math.sin(i * Math.PI / 4)]), 0.035, 4);
    // a white key, cut away where the black ones beside it stand
    const white = (/** @type {number} */ pc) => { const k = 36 + pc, z = keyAt(k), W = 2.27, l = isBlack(k - 1) ? keyAt(k - 1) + 0.66 - z : -W / 2, r = isBlack(k + 1) ? keyAt(k + 1) - 0.66 - z : W / 2; return K.join(pan(BACK - 9.1 - FRONT, 1.35, W, (FRONT + BACK - 9.1) / 2 - HINGE, -0.68, 0, 0.16), pan(9.4, 1.35, r - l, BACK - 4.7 - HINGE, -0.68, (l + r) / 2, 0.14)); };
    const chan = HINGE - BACK + 2.4, mid = (BACK - 1.6 + HINGE + 0.8) / 2 - HINGE;
    const /** @type {Record<string, RoomMeshData>} */ out = {
      case: K.join(pan(39, 1, 120, 0, 0.9, 0), pan(1.1, 3.4, 118, -18.9, 3, 0), pan(1.1, 13.6, 118, 18.9, 7.6, 0), ...[-1, 1].flatMap(s => [pan(36.9, 13.6, 1, 0, 7.6, s * 58.7), pan(15.2, 5.6, 16.2, -11.6, 11.6, s * 50.5, 0.2)])), facing: K.join(...[-1, 1].map(s => pan(38.6, 13.8, 0.6, 0, 7.7, s * 59.5, 0.15))),
      trim: K.join(pan(1.3, 0.35, 118.6, 18.9, 14.5, 0, 0.1), pan(1.3, 0.35, 118.6, -18.9, 4.8, 0, 0.1), ...[-1, 1].map(s => pan(37, 0.35, 1.3, 0, 14.5, s * 58.9, 0.1))),
      panel: K.join(...[-1, 1].map(s => pan(15.4, 0.4, 16.2, -11.4, 14.6, s * 50.4, 0.1)), ...[-1, 1].map(s => pan(8, 0.4, 16.2, 0.3, 14.6, s * 50.4, 0.1))), prop: K.join(...[-58, -42.8, 42.8, 58].map(z => pan(8, 0.6, 0.5, 0.3, 14.2, z, 0.05))), feet: crowd(FEET, K.lathe([[1.5, 0], [1.7, 0.4], [1.7, 1.6], [0.001, 1.6]], 20)),
      // four legs that screw into plates under its corners, splayed a little
      legs: K.join(...FEET.flatMap(/** @returns {Piece[]} */ ([x, , z]) => { const s = Math.sign(z), e = Math.sign(x); return [[K.tube([[x, 1, z], [x - e * 1.6, LEGS - 0.4, z - s * 4]], 1.25, 16), at(0, 0, 0)], pan(5.4, 0.7, 5.4, x - e * 1.6, LEGS + 0.1, z - s * 4, 0.2), [K.lathe([[1.7, 0], [1.7, 3.4], [1.3, 3.5]], 18), at(x - e * 1.5, LEGS - 3.6, z - s * 3.8)]]; })),
      // what the strings go round on their way to the machines: a rail behind the yarn, and a pin in it for each. And the slip under the keys' fronts
      rail: K.join(pan(0.9, 3, 91, post(LOW)[0] - 0.1, 6.65, (post(LOW)[1] + post(HIGH)[1]) / 2, 0.15)), posts: crowd(all.map(k => { const [x, z] = post(k); return [x, 8.1, z]; }), K.lathe([[0.09, 0], [0.09, 0.62], [0.15, 0.66], [0.15, 0.76], [0.001, 0.8]], 8)), slip: pan(0.8, 2.3, 84.4, -19, 9.9, 0, 0.25)[0],
      // the harp: a plate, ribs, the rail of the machines at the front, and arms from one to the other
      harp: K.join(pan(22.4, 0.5, 115, 7, 4.7, 0, 0.1), pan(1, 1.4, 115, -4, 5.4, 0, 0.1), pan(2.2, 0.5, 83.4, -15.6, 5.4, 0, 0.1), ...[-52, -26, 0, 26, 34].map(z => pan(11, 0.7, 1, -9.8, 4.9, z, 0.1)), ...[-34, -6, 20].map(z => pan(21.5, 0.6, 0.8, 7, 5.1, z, 0.1))),
      anvil: K.join(pan(0.9, OVER - SEAT - 5, 83, ANVIL, (OVER - SEAT + 5) / 2, 0, 0.1)), bridge: K.join(bar(...BRIDGE, (OVER + 4.9) / 2 - 0.05, OVER - 4.95, 0.9, 1.6)), hitch: crowd(all.map(k => { const p = on(k, long(k) + 1.7); return [p[0], 4.9, p[1]]; }), K.lathe([[0.1, 0], [0.1, 2.6], [0.16, 2.7], [0.001, 2.8]], 6)),
      machines: K.join(...all.flatMap(/** @returns {Piece[]} */ k => { const [x, z] = machine(k); return [[K.lathe([[0.2, 0], [0.2, 0.9], [0.13, 1], [0.001, 1]], 7), at(x, 5.6, z)], [K.box(0.7, 0.5, 0.75, 0.08), at(x - 0.9, 5.5, z)], [K.lathe([[0.1, 0], [0.1, 0.7], [0.42, 0.8], [0.42, 1.1], [0.001, 1.15]], 8), M(at(x - 1.1, 5.5, z), K.tip(lie))]]; })),
      wound: row(true), plain: row(false), wire: K.join([K.lathe([[1, 0], [1, 1]], 6), K.tip(-lie)]), yarn: K.join(...[0, 2, 4, 6].map(strand)), wool: K.join(...[1, 3, 5].map(strand)), seat: K.box(3.4, 0.3, 1.5, 0.1), lets: K.lathe([[0.22, 0], [0.22, 2.4]], 10), letgo: K.lathe([[0.001, 2], [0.6, 2.1], [0.75, 2.7], [0.6, 3.3], [0.001, 3.4]], 16),
      // one pickup is over the strings, near the bridge and leaning; the other under them, further in
      pickup: K.join(bar(...NEARER, OVER + 1.35, 1.2, 1.7, 0.8, 0.5), bar(...MIDDLE, OVER - 1.35, 1.2, 1.7, 0.8)), brackets: K.join(...seats(...NEARER, OVER + 1, 1.7), ...seats(...MIDDLE, OVER - 1.6, 1.7)), screws: K.join(...screws(...NEARER, OVER + 1.11, 1.7), ...screws(...MIDDLE, OVER - 1.49, 1.7)), poles: K.join([poles(NEARER, OVER + 0.72, true), at(0, 0, 0)], [poles(MIDDLE, OVER - 0.78, false), at(0, 0, 0)]),
      // (a key turns about its hinge, so it is made with that at 0)
      black: K.join([K.box(8.8, 2.1, 1.12, 0.22), at(BACK - 4.4 - HINGE, 0.1, 0)]), channel: K.join(pan(chan, 0.1, 0.52, mid, -1.45, 0, 0.02), ...[-1, 1].map(s => pan(chan, 0.62, 0.08, mid, -1.75, s * 0.22, 0.02)), pan(0.42, 1.2, 0.36, ANVIL - HINGE, -2.5, 0, 0.05)),
      tip: K.join([K.lathe([[0.001, 0], [0.22, 0], [0.3, 0.12], [0.3, 0.62], [0.001, 0.62]], 12), at(ANVIL - HINGE, OVER + 0.06 + GAP - TOP, 0)]),
      hinge: K.join(pan(0.8, 0.7, 84.6, HINGE + 0.25, TOP - 2.55, 0, 0.08), ...[-42.6, 42.6].map(z => pan(1, 5.4, 0.8, HINGE + 0.25, 7.4, z, 0.08))), springs: crowd(all.map(k => [HINGE + 1, TOP - 2.6, across(k)]), coil(0.17, 1.1, 4)),
      belly: K.sheet((u, v) => [u, 0, (v - 0.5) * 2 * Math.abs(Math.sin(Math.PI * u)) * 0.999 + (v - 0.5) * 0.02], 20, 2, 0.02),
      well: K.box(3.9, 0.3, 2.1, 0.08), rocker: K.join([K.box(3.5, 0.9, 1.75, 0.28), at(0, 0.2, 0)]), mark: K.join([K.box(0.6, 0.06, 1.3, 0.02), at(-0.95, 0.66, 0)]), slot: K.box(RUN + 2.4, 0.2, 0.7, 0.08),
      knob: K.join([K.box(2, 1.5, 3.2, 0.35), at(0, 0.8, 0)]), stripe: K.join([K.box(0.35, 0.08, 2.8, 0.02), at(0, 1.57, 0)]), dial: K.lathe([[1.5, 0], [1.4, 1.3], [1.2, 1.5], [0.001, 1.5]], 28), point: K.join([K.box(1.2, 0.08, 0.28, 0.02), at(0.75, 1.52, 0)]),
      felt: K.join([K.box(1.1, 0.7, 88, 0.12), at(0, 0.35, 0)]), holder: K.join(pan(1.2, 0.2, 89, 0, 0.1, 2.5, 0.03)), rod: K.join([K.lathe([[0.2, 0], [0.2, 1]], 10), K.tip(-lie)]),
    };
    for (const pc of [0, 2, 4, 5, 7, 9, 11]) out['white' + pc] = white(pc); return out;
  },
  draw(P, t) {
    const q = t.keep, ease = (/** @type {string} */ k, /** @type {number} */ to, /** @type {number} */ rate) => { const was = Number(q[k] ?? to); return (q[k] = was + (to - was) * Math.min(1, t.dt * rate)); }, shaken = t.told.length > 3 && !t.still ? t.eased(2) * 0.12 * Math.sin(t.secs * 47) : 0, /** @type {TableVec3} */ ivory = [0.70, 0.665, 0.575];
    P.part('legs', 'springSteel'); P.part('feet', 'rubber');
    P.in({ y: LEGS + shaken }, () => {
      P.part('case', 'rubber', [0.022, 0.022, 0.025]); P.part('facing', 'walnut'); P.part('trim', 'springSteel'); P.part('slip', 'walnut', null, { x: -19, y: 9.9 }); P.part('rail', 'beech'); P.part('posts', 'brass'); P.part('panel', 'enamel', [0.024, 0.024, 0.028]); P.part('prop', 'springSteel');
      P.part('harp', 'oxide', [0.10, 0.105, 0.11]); P.part('bridge', 'beech'); P.part('anvil', 'aluminium', [0.50, 0.51, 0.54]); P.part('machines', 'springSteel'); P.part('hitch', 'springSteel'); P.part('hinge', 'springSteel', [0.42, 0.43, 0.46]); P.part('springs', 'springSteel');
      P.part('wound', 'copper'); P.part('plain', 'springSteel'); const sunk = -1.7 * ease('yarn', t.at('YARN') > 50 ? 0 : 1, 14); P.part('yarn', 'yarn', [0.46, 0.03, 0.04], { y: sunk }); P.part('wool', 'yarn', [0.32, 0.02, 0.03], { y: sunk });
      P.part('seat', 'springSteel', null, { x: LETS[0], y: LETS[1], z: LETS[2] }); P.in({ x: LETS[0], y: LETS[1] + 0.1, z: LETS[2], tip: -ease('lets', leans(t), 14) }, () => { P.part('lets', 'springSteel'); P.part('letgo', 'rubber', 'blue'); }); P.part('pickup', 'enamel', 'black'); P.part('brackets', 'springSteel'); P.part('screws', 'brass'); P.part('poles', 'springSteel');
      const tips = t.at('TIP') / 100, /** @type {TableVec3} */ rubber = [0.05 + 0.20 * tips, 0.05 + 0.11 * tips, 0.052 + 0.03 * tips]; // (black when new, brown and shining when it is old)
      for (let i = 0; i < KEYS; ++i) {
        const k = LOW + i, raw = t.more(i), down = !!(raw & 64), dip = t.action?.down[k] ? 1 : ease('k' + i, down ? 1 : 0, down ? 60 : 24 - 12 * tips), wide = ease('w' + i, (raw & 63) / 63, (raw & 63) / 63 > Number(q['w' + i] || 0) ? 40 : 14), bk = isBlack(k), z = across(k), o = { x: HINGE, y: TOP, tip: dip * DIP };
        P.part(bk ? 'black' : 'white' + k % 12, 'ivorySubstitute', bk ? [0.02, 0.02, 0.023] : ivory, { ...o, z: keyAt(k) });
        P.part('channel', 'aluminium', [0.46, 0.47, 0.50], { ...o, z }); if (!((t.more(KEYS + (i >> 3)) || 0) >> (i & 7) & 1)) P.part('tip', 'rubber', rubber, { ...o, y: TOP + hangs(k) - 0.06 - GAP, z });
        // its string, from the rail to the bridge: straight, until the tip has it down on the anvil
        const thin = thick(k), back = 3.6 * Math.hypot(1, steep(k)), press = Math.max(0, DIP * (HINGE - ANVIL) * dip + thin - hangs(k)), /** @type {[string,null]} */ metal = wound(k) ? ['copper', null] : ['springSteel', null];
        P.in({ x: ANVIL, y: OVER - press, z, turn: slant(k) }, () => { P.part('wire', ...metal, { x: -back, y: press - 0.1, tip: Math.atan2(0.1 - press, back), size: [Math.hypot(back, 0.1 - press), thin, thin] }); P.part('wire', ...metal, { tip: Math.atan2(press, long(k)), size: [Math.hypot(long(k), press), thin, thin] }); });
        if (wide < 0.012) continue; const w = 0.24 * Math.pow(wide, 0.6), l = long(k);
        P.part('belly', 'string', wound(k) ? 'copper' : 'steel', { x: ANVIL, y: OVER + 0.05, z, turn: slant(k), size: [l, 1, w], glow: 0.25 + 1.5 * Math.min(1, wide * 1.6), how: [Math.min(1, 0.1 / w)] });
      }
      // ---- the panel at the left: four switches for the tone and two for the pickups, down at the front when they are on, and how loud it is
      SWITCH.forEach((id, i) => { const [x, y, z] = bay(i), o = { x, y, z, tip: (ease('s' + id, t.at(id) > 50 ? 1 : 0, 24) - 0.5) * 0.34 }; P.part('well', 'flat', 'black', { x, y: y - 0.2, z }); P.part('rocker', 'enamel', ivory, o); P.part('mark', 'enamel', 'blue', o); });
      const v = { x: VOLUME[0], y: VOLUME[1], z: VOLUME[2], turn: Math.PI * (1.25 - 1.5 * t.at('LOUD') / 100) }; P.part('dial', 'enamel', 'black', v); P.part('point', 'enamel', 'blue', v);
      // ---- at the right the mute: the slider, its rod, and the felt that it presses on the strings, squeezed the more the further in
      const m = t.at('MUTE') / 100, tall = 1 - 0.5 * Math.max(0, m - 0.06), low = OVER + 0.04 + 0.5 * (1 - Math.min(1, m / 0.06)) - 0.1 * m, x = slide(t);
      P.part('slot', 'flat', 'black', { x: SLIDE[0] + RUN / 2, y: SLIDE[1] - 0.52, z: SLIDE[2] }); P.part('knob', 'enamel', ivory, { x, y: SLIDE[1] - 0.5, z: SLIDE[2] }); P.part('stripe', 'enamel', 'blue', { x, y: SLIDE[1] - 0.5, z: SLIDE[2] });
      P.part('felt', 'damperFelt', [0.30, 0.29, 0.27], { x: MUTED, y: low, z: 2.5, size: [1, tall, 1] }); P.part('holder', 'springSteel', null, { x: MUTED, y: low + 0.7 * tall, z: 0 });
      const /** @type {TableVec2} */ from = [x, 13.2], /** @type {TableVec2} */ to = [MUTED, low + 0.7 * tall + 0.2]; P.part('rod', 'springSteel', null, { x: from[0], y: from[1], z: 46.6, tip: Math.atan2(to[1] - from[1], to[0] - from[0]), size: [Math.max(0.1, Math.hypot(to[0] - from[0], to[1] - from[1])), 1, 1] });
      P.light(8, OVER + 5, 10, 40, 'sound', t.loud * 0.2);
    });
  },
  /** what is under a finger: up(h) is where it is, h over the floor */
  touch(high_, t, only, ray) {
    const up = (/** @type {number} */ h) => high_(LEGS + h);
    const string = () => { const s = up(OVER); if (!s) return null; let best = null, d = 0.8; for (const k of all) { const a = slant(k), x = s[0] - ANVIL, z = s[1] - across(k), along = (x * Math.cos(a) + z * Math.sin(a)) / long(k) * 100, off = Math.abs(z * Math.cos(a) - x * Math.sin(a)); if (off < d && along > 1 && along < 100.5) { d = off; best = { is: 'string', key: k, near: k, along: Math.min(100, along), x: s[0], z: s[1] }; } } return best; };
    if (only === 'strings') return string();
    const keyHit = window.S88TablePlayMap && window.S88TablePlayMap.touch(CLAV_PLAY, high_, t, only, ray);
    if (keyHit) return keyHit;
    return string();
  },
  /** and what a hand can take hold of: the switches, how loud, the mute, and the case, which is hit */
  grips(t) {
    const lift = /** @returns {TableVec3} */ (/** @type {TableVec3} */ [x, y, z]) => [x, LEGS + y, z];
    return [...SWITCH.map(/** @returns {StandGripRaw} */ (id, i) => ({ dial: id, tap: true, at: lift(bay(i)) })), { dial: 'LOUD', at: [VOLUME[0], LEGS + 16.3, VOLUME[2]], by: [0, 0, 8] }, { dial: 'MUTE', edge: true, at: [slide(t), LEGS + SLIDE[1] + 0.6, SLIDE[2]], by: [RUN, 0, 0] }, { dial: 'YARN', tap: true, at: [LETS[0] + 2.6 * Math.sin(leans(t)), LEGS + LETS[1] + 2.4, LETS[2]] }, { part: 0, along: 0.5, at: [18.9, LEGS + 14.6, 40], r: 30 }];
  },
});
})();
