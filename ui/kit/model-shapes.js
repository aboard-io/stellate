// The modelled instruments as things: how big each is, where it is played and where its sound leaves
// it. In metres, seen from the microphones (a piano from above, a fiddle from the front, lying on its side).
//   S88ModelShapes.of(op)            the instrument of an operator {type, wave}, or null
//     {w, d, deep, name, k, hi, lo, heard, touch(c), facts(c)}
//     lay        true: it may be drawn on its side where the page is wide
//     w, d       the area the microphones are placed over; deep, how thick the instrument is behind it
//     hi, lo     where the attack and the edge leave it, and where the body does: [at its lowest key, at its highest]
//     more(c)    what else on it can be moved, by hand (a lid, a pickup): moves() has it all
//     touch(c)   where it is played: {kind, field, at(0..1) -> [x, y], say(0..1), key}; c is S88ModelShapes.look(op, key)
//   S88ModelShapes.rows()            hi, lo and the area of all of them, for the engine: tools/model_shapes.mjs writes
//                                    src/stellate88/CaptureTable.h from it, so the pictures and the microphones agree
// The strings, plucks, pickups and strike points are the engine's own numbers (GuitarTables.h, Bowed.cpp, Piano.cpp,
// StruckKeysTables.inc). The bodies are common sizes: the engine has no bodies in metres.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
/** @typedef {[number, number]} P */
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.min(b, Math.max(a, v)), mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;
const cm = (/** @type {number} */ m) => (m < .1 ? (m * 100).toFixed(1) : Math.round(m * 100)) + ' cm';

// ================================================================== the strings that are plucked: Guitar.cpp's placeOf and pluck
// open strings, scale (m), frets, the pluck (m from the bridge), how it follows a shorter string, the pickup (m), strings a course
/** @type {[string, number[], number, number, number, number, number, number][]} */
const PLUCKED = [['Nylon guitar', [40, 45, 50, 55, 59, 64], .65, 19, .1328, .5, 0, 1], ['Steel guitar', [40, 45, 50, 55, 59, 64], .645, 20, .084, -.01, 0, 1], ['Electric guitar', [40, 45, 50, 55, 59, 64], .648, 22, .0914, .47, .0416, 1],
  ['Bass guitar', [28, 33, 38, 43], .864, 20, .1286, .72, .1527, 1], ['Bass guitar, picked', [28, 33, 38, 43], .864, 20, .1193, .23, .0611, 1], ['Upright bass', [24, 31, 38, 45], 1.06, 24, .2106, .47, 0, 1], ['Harp', [28, 41, 54, 67, 80, 101], .65, 0, .022, .72, 0, 1],
  ['Ukulele', [67, 60, 64, 69], .43, 19, .1009, .23, 0, 1], ['Banjo', [40, 45, 50, 55, 59, 64], .63, 20, .0493, .64, 0, 1], ['Sitar', [36, 43, 48, 55, 60], .88, 20, .1124, .23, 0, 1], ['Mandolin', [55, 62, 69, 76], .352, 20, .075, -.01, 0, 2],
  ['Oud', [36, 41, 45, 50, 55, 60], .585, 16, .1195, .31, 0, 2], ['Koto', [50, 57, 64, 71, 78, 86], .65, 0, .0168, -.1, 0, 1], ['Hammered dulcimer', [43, 52, 61, 70, 79, 90], .65, 0, .0445, .89, 0, 3]];
PLUCKED.push(PLUCKED[2], PLUCKED[2], PLUCKED[3], PLUCKED[3], PLUCKED[3]); // (muted, in harmonics, fretless, slapped, popped: the guitar and the bass)
PLUCKED.push(['Shamisen', [48, 53, 60], .79, 26, .11, .64, 0, 1], ['Pipa', [45, 50, 52, 57], .7, 31, .07, 0, 0, 1], ['Biwa', [40, 47, 52, 57], .8, 5, .12, 0, 0, 1], ['Guqin', [36, 38, 41, 43, 45, 48], 1.1, 0, .1, -.23, 0, 1],
  ['Guzheng', [38, 50, 62, 69, 74, 86], 1.1, 0, .05, -.23, 0, 1], ['Qanun', [45, 55, 64, 72, 79, 88], .88, 0, .05, -.23, 0, 3], ['Bouzouki', [48, 53, 57, 62], .67, 26, .075, 0, 0, 2], ['Tres', [55, 60, 64], .56, 20, .065, 0, 0, 2],
  ['Cavaquinho', [62, 67, 71, 74], .335, 17, .06, .23, 0, 1], ['Charango', [67, 72, 76, 69, 76], .37, 18, .09, .23, 0, 2], ['Saz', [57, 50, 55], .8, 25, .1, 0, 0, 2], ['Theorbo', [41, 45, 50, 55, 59, 64], .89, 10, .13, .5, 0, 1],
  ['Cello, plucked', [36, 43, 50, 57], .69, 28, .17, .47, 0, 1], ['Resonator guitar', [43, 47, 50, 55, 59, 62], .635, 26, .075, .64, 0, 1], ['Pedal steel', [47, 52, 56, 59, 64, 68], .61, 30, .09, .47, .03, 1], ['Tumbi', [60], .5, 16, .07, .64, 0, 1]);
const LEN = /** @type {Record<number, number[]>} */ ({ 6: [1.42, 1.05, .66, .36, .19, .075], 12: [1.25, .98, .72, .52, .38, .26], 13: [.86, .74, .56, .41, .29, .17],
  22: [1.1, 1.1, 1.1, 1.1, 1.1, 1.1], 23: [1.1, .92, .68, .55, .45, .25], 24: [.88, .7, .5, .36, .26, .16] });
/** a key's own string (a harp's, a koto's): its length */
function lenOf(/** @type {number} */ m, /** @type {number} */ key) { const o = PLUCKED[m][1], l = LEN[m], k = clamp(key, o[0], o[5]); let i = 0; while (i < 4 && k > o[i + 1]) ++i; const x = (k - o[i]) / (o[i + 1] - o[i]); return Math.exp(Math.log(l[i]) * (1 - x) + Math.log(l[i + 1]) * x); }
/** the string and fret a key is played at, and that string's length from there */
function fretOf(/** @type {number} */ m, /** @type {number} */ key, /** @type {number} */ neck) {
  const [, open, scale, frets] = PLUCKED[m], at = neck * frets; let best = -1, bd = 1e9; open.forEach((o, s) => { const q = key - o, d = Math.abs(q - at); if (q >= 0 && q <= frets && d <= bd) { bd = d; best = s; } });
  if (best < 0) best = key < open[0] ? 0 : open.length - 1; const fret = key - open[best]; return { string: best, fret, len: scale * Math.pow(2, -fret / 12) };
}
const pluckM = (/** @type {number} */ m, /** @type {number} */ L, /** @type {number} */ t) => { const [, , , , p, follow] = PLUCKED[m]; return clamp(p * Math.pow(L / .4, follow) * Math.pow(2, (t - .5) * 2.4) / L, .015, .5) * L; };

/** Body length, half width, bridge position and neck half width.
 * @type {Record<number, [number,number,number,number]>} */
const BODIES = { 0: [.49, .185, .74, .026], 1: [.505, .2, .68, .022], 2: [.4, .165, .74, .021], 3: [.46, .17, .82, .022], 4: [.46, .17, .82, .022], 5: [1.12, .34, .56, .025],
  7: [.27, .1, .74, .018], 8: [.28, .14, .72, .022], 9: [.32, .16, .7, .045], 10: [.34, .125, .7, .016], 11: [.48, .18, .84, .02],
  19: [.2, .095, .8, .014], 20: [.52, .15, .86, .02], 21: [.6, .2, .84, .018], 25: [.4, .16, .8, .015], 26: [.4, .15, .74, .02],
  27: [.24, .085, .74, .015], 28: [.24, .08, .74, .021], 29: [.42, .13, .84, .012], 30: [.52, .19, .82, .03], 31: [.755, .22, .56, .018],
  32: [.5, .19, .68, .024], 33: [.3, .13, .8, .04], 34: [.13, .065, .6, .011] };
for (const [m, of] of [[14, 2], [15, 2], [16, 3], [17, 3], [18, 3]]) BODIES[m] = BODIES[of];
/** which of them have an upright's shape, and which a skin or a cone of metal where the others have wood */
const TALL = new Set([5, 31]), SKIN = new Set([8, 34]);
function guitar(/** @type {number} */ m) {
  const [name, open, S, frets, , , pick, course] = PLUCKED[m], [B, H, at, nw] = BODIES[m], amp = pick > 0, tall = TALL.has(m), head = m === 30 ? .2 : tall ? .22 : m === 9 ? .2 : m === 11 ? .16 : .16, mx = .1;
  const nut = mx + head + (m === 30 ? .55 : 0), br = nut + S, x0 = br - at * B, d = Math.max(.42, H * 2 + .14), cy = d / 2, CAB = .44, end = Math.max(x0 + B, br + .05), w = end + mx + (amp ? CAB + .06 : 0), n = open.length;
  const sy = (/** @type {number} */ s, /** @type {number} */ x) => cy - (s - (n - 1) / 2) * mix(nw * 1.5, nw * 2.1, clamp((x - nut) / S, 0, 1)) / Math.max(1, n - 1) * (tall ? 1.7 : 1); // (the lowest string nearest the player's chin: at the bottom of the picture)
  const cx = end + .06, spot = /** @type {P} */ ([cx + CAB / 2, cy]);
  return { name, w, d, deep: tall ? .2 : amp ? .3 : [9, 11, 25, 29, 30].includes(m) ? .18 : .1, k: [Math.min(...open), Math.max(...open) + frets], hi: amp ? [spot, spot] : [[br - .12 * S, cy], [br - .12 * S, cy]], lo: amp ? [[spot[0], cy + CAB * .28], [spot[0], cy + CAB * .28]] : [[x0 + B * (tall ? .5 : .62), cy], [x0 + B * (tall ? .5 : .62), cy]], heard: amp ? 'speaker' : '',
    touch(/** @type {any} */ c) { const on = fretOf(m, c.key, c.v('posZ')); return { kind: c.v('pos') < .45 || tall || m === 3 ? 'finger' : 'pick', field: 'posY', at: (/** @type {number} */ t) => { const x = br - pluckM(m, on.len, t); return [x, sy(on.string, x)]; }, say: (/** @type {number} */ t) => 'Plucked ' + cm(pluckM(m, on.len, t)) + ' from the bridge', size: .16 }; },
    more: () => [
      frets && m !== 30 && m !== 34 && { id: 'neck', name: 'Hand', field: 'posZ',
        at: (/** @type {number} */ t) => /** @type {P} */ ([nut + S * (1 - Math.pow(2, -t * frets / 12)), cy - nw * 1.4]),
        say: (/** @type {number} */ t) => (t * frets < .5 ? 'The hand at the nut' : 'The hand at fret ' + Math.round(t * frets)) },
      amp && { id: 'pickup', name: 'Pickup', field: 'snap',
        at: (/** @type {number} */ t) => /** @type {P} */ ([br - pick * Math.pow(8, t - .5), cy + nw * 1.5]),
        say: (/** @type {number} */ t) => 'Pickup ' + cm(pick * Math.pow(8, t - .5)) + ' from the bridge' }].filter(Boolean),
    facts: (/** @type {any} */ c) => [cm(S) + ' strings', ...(amp ? ['pickup ' + cm(pick * Math.pow(8, c.v('snap') - .5)) + ' from the bridge'] : [])] };
}

/** the bowed ones: body, half width, string, open strings; Bowed.cpp puts the bow 3 to 25 % of the string from the bridge */
function fiddle(/** @type {string} */ name, /** @type {number} */ B, /** @type {number} */ H, /** @type {number} */ S, /** @type {number[]} */ open, /** @type {number} */ deep) {
  const mx = B * .2 + .04, head = S * .32, nut = mx + head, br = nut + S, x0 = br - .56 * B, w = x0 + B + mx, d = H * 2 + B * .5, cy = d / 2, nw = B * .034, sy = (/** @type {number} */ s, /** @type {number} */ x) => cy - (s - (open.length - 1) / 2) * nw * mix(.42, .8, clamp((x - nut) / S, 0, 1));
  const on = (/** @type {number} */ key) => { let s = 0; open.forEach((o, i) => { if (key >= o) s = i; }); return { s, len: S * Math.pow(2, -Math.max(0, key - open[s]) / 12), fret: key - open[s] }; }, bow = (/** @type {number} */ L, /** @type {number} */ t) => L * clamp(.03 + .22 * t, .025, .3);
  return { name, w, d, deep, k: [open[0], open[open.length - 1] + 24], hi: [[br - S * .1, cy], [br - S * .1, cy]], lo: [[x0 + B * .52, cy], [x0 + B * .52, cy]], heard: '',
    touch(/** @type {any} */ c) { const o = on(c.key); return { kind: 'bow', field: 'posY', at: (/** @type {number} */ t) => { const x = br - bow(o.len, t); return [x, sy(o.s, x)]; }, say: (/** @type {number} */ t) => 'Bowed ' + cm(bow(o.len, t)) + ' from the bridge', size: H * 1.15 }; }, facts: () => [cm(S) + ' strings'] };
}

/** a fiddle on a spike: a skin over a tube or a box, no board under the string, and a bow that stays between the strings */
function spike(/** @type {string} */ name, /** @type {number} */ S, /** @type {number} */ B, /** @type {number} */ H, /** @type {number[]} */ open, box = false) {
  const mx = .1, head = .16, nut = mx + head, br = nut + S, x0 = br - B * .5, w = x0 + B + mx, d = Math.max(.4, H * 2 + .2), cy = d / 2, n = open.length, nw = box ? .035 : .009;
  const on = (/** @type {number} */ key) => { let s = 0; open.forEach((o, i) => { if (key >= o) s = i; }); return { s, len: S * Math.pow(2, -Math.max(0, key - open[s]) / 12), fret: key - open[s] }; }, bow = (/** @type {number} */ L, /** @type {number} */ t) => L * clamp(.03 + .22 * t, .025, .3);
  const sy = (/** @type {number} */ s) => cy - (s - (n - 1) / 2) * nw * .7;
  return { name, w, d, deep: H * 2, k: [open[0], open[n - 1] + 24], hi: [[br - S * .1, cy], [br - S * .1, cy]], lo: [[br, cy], [br, cy]], heard: '',
    touch(/** @type {any} */ c) { const o = on(c.key); return { kind: 'bow', field: 'posY', at: (/** @type {number} */ t) => [br - bow(o.len, t), sy(o.s)], say: (/** @type {number} */ t) => 'Bowed ' + cm(bow(o.len, t)) + ' from the bridge', size: .2 }; }, facts: () => [cm(S) + ' strings'] };
}
/** a mouth organ: bamboo pipes by twos in a cup, or in a long raft */
function bamboo(/** @type {string} */ name, /** @type {number} */ n, /** @type {number} */ L, /** @type {boolean} */ raft, /** @type {number[]} */ k) {
  const w = .5, y0 = .09, gap = raft ? .02 : .0125, x0 = w / 2 - n * gap / 2, l = (/** @type {number} */ i) => L * (raft ? 1 : 1 - .45 * Math.abs(i / (n - 1) - .5) * 2), foot = y0 + L, d = foot + .14, cup = raft ? foot - L * .3 : foot;
  return reeds(name, w, d, .08,
    [w / 2, foot - L * .4], [w / 2, foot - L * .75], [w / 2, cup + .045], 'Blown in and out through free reeds', .1, k);
}

// ================================================================== pianos and the rest with strings a key
// Piano.cpp's string lengths by key, and where its hammers meet them
const GRAND_L = [[21, 2], [33, 1.85], [45, 1.3], [60, .62], [72, .33], [84, .17], [96, .09], [108, .05]], GRAND_X = [[21, .1246], [28, .1085], [36, .08733], [45, .05995], [54, .05504], [63, .07575], [72, .1022], [81, .1038], [90, .08486], [99, .07064], [108, .0681]];
const knots = (/** @type {number[][]} */ t, /** @type {number} */ k, log = false) => { k = clamp(k, t[0][0], t[t.length - 1][0]); let i = 0; while (i < t.length - 2 && k > t[i + 1][0]) ++i; const x = (k - t[i][0]) / (t[i + 1][0] - t[i][0]); return log ? Math.exp(mix(Math.log(t[i][1]), Math.log(t[i + 1][1]), x)) : mix(t[i][1], t[i + 1][1], x); };
/** a wing-shaped one from above: width, depth, its keys, the longest string against the grand's, where it is struck, a lid */
function wing(/** @type {string} */ name, /** @type {number} */ W, /** @type {number} */ D, /** @type {number} */ k0, /** @type {number} */ k1, /** @type {number} */ by, /** @type {(k: number, t: number) => number} */ strike, /** @type {string} */ how, lid = false) {
  const m = .08, w = W + m * 2, d = D + m * 2, front = m + D - .4, kx = (/** @type {number} */ k) => m + .1 + (W - .2) * clamp((k - k0) / (k1 - k0), 0, 1), L = (/** @type {number} */ k) => Math.min(front - m - .1, knots(GRAND_L, k, true) * by);
  const end = (/** @type {number} */ k) => /** @type {P} */ ([kx(k) + (k < 48 ? (48 - k) * .012 : 0), front - L(k)]), on = (/** @type {number} */ k, /** @type {number} */ q) => { const e = end(k); return /** @type {P} */ ([mix(kx(k), e[0], q), mix(front, e[1], q)]); }, x0 = (/** @type {number} */ k, /** @type {number} */ t) => clamp(strike(k, t), .02, .5), mid = m + D * .5;
  return { name, w, d, deep: .3, lay: true, k: [k0, k1], hi: [on(k0, x0(k0, .5)), on(k1, x0(k1, .5))], lo: [[mix(end(k0)[0], m + W * .45, .5), (end(k0)[1] + mid) / 2], [mix(end(k1)[0], m + W * .45, .5), (end(k1)[1] + mid) / 2]], heard: '',
    touch(/** @type {any} */ c) { const key = clamp(c.key, k0, k1); return { kind: how, field: 'posY', at: (/** @type {number} */ t) => on(key, x0(key, t)), say: (/** @type {number} */ t) => (how === 'pick' ? 'Plucked ' : 'Struck ') + cm(L(key) * x0(key, t)) + ' along a ' + cm(L(key)) + ' string', size: .42 }; },
    more: () => (lid ? [{ id: 'lid', name: 'Lid', field: 'sub',
      at: (/** @type {number} */ t) => /** @type {P} */ ([m + W * Math.cos((1 - t) * .66), m + D * .7]),
      say: (/** @type {number} */ t) => (t < .02 ? 'Lid open' : t > .98 ? 'Lid shut' : 'Lid ' + Math.round((1 - t) * 100) + '% open') }] : []),
    facts: (/** @type {any} */ c) => (lid ? ['lid ' + (c.v('sub') < .02 ? 'open' : c.v('sub') > .98 ? 'shut' : Math.round((1 - c.v('sub')) * 100) + '% open')] : []) };
}
const line6 = (/** @type {number[]} */ v, /** @type {number} */ a, /** @type {number} */ b) => (/** @type {number} */ k, /** @type {number} */ t) => knots(v.map((x, i) => [mix(a, b, i / 5), x]), k) * Math.pow(1.8, t * 2 - 1);
/** a piano that stands up, from the front with its panel off */
function upright() { const W = 1.5, H = 1.25, m = .1, k0 = 21, k1 = 109, w = W + .2, d = H + .2, top = m + .1, kx = (/** @type {number} */ k) => m + .08 + (W - .16) * clamp((k - k0) / 88, 0, 1), L = (/** @type {number} */ k) => Math.min(.98, knots(GRAND_L, k, true) * .62), e = (/** @type {number} */ k) => /** @type {P} */ ([kx(k) + (k < 50 ? (50 - k) * .014 : 0), top + L(k)]), st = line6([.119, .0985, .0962, .112, .146, .199], 21, 109), on = (/** @type {number} */ k, /** @type {number} */ t) => { const q = clamp(st(k, t), .02, .5), z = e(k); return /** @type {P} */ ([mix(kx(k), z[0], q), mix(top, z[1], q)]); };
  return { name: 'Upright piano', w, d, deep: .6, k: [k0, k1], hi: [on(k0, .5), on(k1, .5)], lo: [[m + W * .4, m + H * .6], [m + W * .6, m + H * .45]], heard: '',
    touch(/** @type {any} */ c) { const k = clamp(c.key, k0, k1); return { kind: 'hammer', field: 'posY', at: (/** @type {number} */ t) => on(k, t), say: (/** @type {number} */ t) => 'Struck ' + cm(L(k) * clamp(st(k, t), .02, .5)) + ' along a ' + cm(L(k)) + ' string', size: .3 }; }, facts: () => [] }; }
/** a stage keyboard with its works in view, heard through a speaker: tines, reeds, or strings */
function stage(/** @type {string} */ name, /** @type {number} */ W, /** @type {number} */ D, /** @type {number} */ k0, /** @type {number} */ k1, /** @type {string} */ what, /** @type {number} */ long, /** @type {number} */ short) {
  const m = .08, CAB = .5, w = W + CAB + m * 3, d = Math.max(D, CAB) + m * 2, y = (d - D) / 2, base = y + D - .24, kx = (/** @type {number} */ k) => m + .07 + (W - .14) * clamp((k - k0) / (k1 - k0), 0, 1), L = (/** @type {number} */ k) => mix(long, short, clamp((k - k0) / (k1 - k0), 0, 1)), cx = m * 2 + W, st = line6([.03, .03, .03, .0425, .0912, .158], 36, 84), strings = what === 'string', q = (/** @type {number} */ k, /** @type {number} */ t) => (strings ? clamp(st(k, t), .02, .5) : mix(.8, .25, t)), spot = /** @type {P} */ ([cx + CAB / 2, d / 2]);
  return { name, w, d, deep: .2, k: [k0, k1], hi: [spot, spot], lo: [[spot[0], spot[1] + CAB * .28], [spot[0], spot[1] + CAB * .28]], heard: 'speaker',
    touch(/** @type {any} */ c) { const k = clamp(c.key, k0, k1); return { kind: 'hammer', field: 'posY', at: (/** @type {number} */ t) => [kx(k), base - L(k) * q(k, t)], say: (/** @type {number} */ t) => (strings ? 'Tapped ' : 'Struck ') + cm(L(k) * q(k, t)) + ' along a ' + cm(L(k)) + ' ' + what, size: .2 }; }, facts: () => [what === 'string' ? 'heard by its pickups' : 'a pickup at every ' + what] };
}

// ================================================================== bars, tubes, discs
const BLACK = new Set([1, 3, 6, 8, 10]);
/** bars in two rows as a keyboard's: longest and shortest, resonators under them */
function bars(/** @type {string} */ name, /** @type {number} */ W, /** @type {number} */ k0, /** @type {number} */ k1, /** @type {number} */ long, /** @type {number} */ short, /** @type {string} */ c0, pipes = false) {
  const whites = /** @type {number[]} */ ([]); for (let k = k0; k <= k1; ++k) if (!BLACK.has(k % 12)) whites.push(k); const m = Math.max(.06, W * .05), step = W / whites.length, L = (/** @type {number} */ k) => mix(long, short, (k - k0) / (k1 - k0)), d = long * 2 + m * 2.6, y1 = m + long * 1.5 + m * .4, y0 = m + long * .5;
  const at = (/** @type {number} */ k) => { const b = BLACK.has(k % 12), i = whites.filter(q => q < k).length; return /** @type {P} */ ([m + step * (b ? i : i + .5), b ? y0 + (long - L(k)) * .3 : y1 - (long - L(k)) * .3]); };
  return { name, w: W + m * 2, d, deep: pipes ? long * 1.1 : .08, k: [k0, k1], hi: [at(k0), at(k1)], lo: [at(k0), at(k1)], heard: '',
    touch(/** @type {any} */ c) { const k = clamp(Math.round(c.key), k0, k1), [x, y] = at(k); return { kind: 'mallet', field: 'posY', at: (/** @type {number} */ t) => [x, y + L(k) * .42 * (1 - t)], say: (/** @type {number} */ t) => (t > .97 ? 'Struck at the middle of a ' : 'Struck ' + cm(L(k) * .42 * (1 - t)) + ' from the middle of a ') + cm(L(k)) + ' bar', size: Math.max(.12, long * .6) }; }, facts: () => [] };
}
function chimes() { const k0 = 60, k1 = 77, W = .78, m = .14, L = (/** @type {number} */ k) => mix(1.55, .98, (k - k0) / 17), x = (/** @type {number} */ k) => m + .04 + (W - .08) * (k - k0) / 17;
  return { name: 'Tubular bells', w: W + m * 2, d: 1.95, deep: .4, k: [k0, k1], hi: [[x(k0), .3], [x(k1), .3]], lo: [[x(k0), 1], [x(k1), .75]], heard: '',
    touch(/** @type {any} */ c) { const k = clamp(Math.round(c.key), k0, k1); return { kind: 'mallet', field: 'posY', at: (/** @type {number} */ t) => [x(k), .215 + .5 * t], say: (/** @type {number} */ t) => 'Struck ' + cm(.015 + .5 * t) + ' from the top of a ' + (L(k)).toFixed(2) + ' m tube', size: .3 }; }, facts: () => [] }; }
function discs() { const k0 = 84, k1 = 108, m = .08, st = .13, at = (/** @type {number} */ k) => { const i = k - k0; return /** @type {P} */ ([m + .07 + (i % 13) * st + (i > 12 ? st / 2 : 0), i > 12 ? m + .07 : m + .21]); }, r = (/** @type {number} */ k) => mix(.062, .038, (k - k0) / 24);
  return { name: 'Crotales', w: m * 2 + 13 * st + .07, d: .44, deep: .05, k: [k0, k1], hi: [at(k0), at(k1)], lo: [at(k0), at(k1)], heard: '',
    touch(/** @type {any} */ c) { const k = clamp(Math.round(c.key), k0, k1), p = at(k); return { kind: 'mallet', field: 'posY', at: (/** @type {number} */ t) => [p[0], p[1] + r(k) * (1 - t)], say: (/** @type {number} */ t) => 'Struck ' + cm(r(k) * (1 - t)) + ' from the middle of an ' + cm(r(k) * 2) + ' disc', size: .14 }; }, facts: () => [] }; }
/** small boxes with tongues: a music box's comb, a kalimba */
function tongues(/** @type {string} */ name, /** @type {number} */ k0, /** @type {number} */ k1, /** @type {boolean} */ box) { const w = box ? .34 : .4, d = box ? .26 : .34, W = box ? .15 : .19, H = box ? .09 : .16, x0 = (w - W) / 2, y0 = (d - H) / 2, n = k1 - k0 + 1, st = W * .86 / n, order = (/** @type {number} */ k) => (box ? k - k0 : (n - 1) / 2 + (Math.ceil((k - k0) / 2)) * ((k - k0) % 2 ? -1 : 1)), x = (/** @type {number} */ k) => x0 + W * .07 + st * (clamp(order(k), 0, n - 1) + .5), L = (/** @type {number} */ k) => mix(H * .62, H * .34, (k - k0) / (n - 1)), y = y0 + H * .16;
  return { name, w, d, deep: box ? .06 : .03, k: [k0, k1], hi: [[x(k0), y + .04], [x(k1), y + .04]], lo: [[w / 2, d / 2], [w / 2, d / 2]], heard: '',
    touch(/** @type {any} */ c) { const k = clamp(Math.round(c.key), k0, k1); return { kind: box ? 'pick' : 'finger', field: 'posY', at: (/** @type {number} */ t) => [x(k), y + L(k) * (1 - .4 * t)], say: () => 'Plucked at the end of a ' + cm(L(k)) + ' tongue', size: box ? .05 : .09 }; }, facts: () => [] }; }
function pan() { const k0 = 60, k1 = 83, R = .29, c0 = .4, rings = [[12, .225, .062, .045], [8, .135, .036, .028], [4, .055, .024, .02]], at = (/** @type {number} */ k) => { let i = clamp(k - k0, 0, 23), r = 0; while (r < 2 && i >= rings[r][0]) i -= rings[r++][0]; const a = i * 7 % rings[r][0] / rings[r][0] * 6.2832 + Math.PI / 2, q = rings[r]; return { x: c0 + Math.cos(a) * q[1], y: c0 + Math.sin(a) * q[1], a: q[2], b: q[3], t: a }; };
  return { name: 'Steel pan', w: .8, d: .8, deep: .2, k: [k0, k1], hi: [[at(k0).x, at(k0).y], [at(k1).x, at(k1).y]], lo: [[c0, c0], [c0, c0]], heard: '',
    touch(/** @type {any} */ c) { const q = at(clamp(Math.round(c.key), k0, k1)); return { kind: 'mallet', field: 'posY', at: (/** @type {number} */ t) => [q.x, q.y + q.b * .85 * (1 - t)], say: (/** @type {number} */ t) => 'Struck ' + cm(q.b * .85 * (1 - t)) + ' from the middle of the note', size: .2 }; }, facts: () => [cm(R * 2) + ' across'] }; }

// ================================================================== drums, and what else is hit
/** a drum from its head (placed: the engine hears where it is struck): across, how deep, and what it stands beside (its own shape from the side) */
function drum(/** @type {string} */ name, /** @type {number} */ D, /** @type {number} */ deep, /** @type {P[]} */ shell, c0 = 'w', extra = '', placed = true) { const side = Math.max(...shell.map(p => p[1])), m = Math.max(.08, D * .3), w = D + side * D * 2 * 0 + m * 3 + deep, d = Math.max(D, side * D) + m * 2, cx = m + D / 2, cy = d / 2, sx = m * 2 + D, R = D / 2, key = 60;
  return { name, w, d, deep, k: [key - 24, key + 24], hi: [[cx, cy + R * .5], [cx, cy + R * .5]], lo: [[cx, cy], [cx, cy]], heard: '',
    touch() { return { kind: extra === 'lugs' ? 'mallet' : 'hand', field: extra === 'jingles' || !placed ? '' : 'posY', at: (/** @type {number} */ t) => [cx, cy + R * .93 * (1 - t)], say: (/** @type {number} */ t) => (t > .97 ? 'Struck in the middle of a ' : 'Struck ' + cm(R * (1 - t)) + ' from the middle of a ') + cm(D) + ' head', size: Math.max(.16, D * .55) }; }, facts: () => [] }; }
/** something hit that is not a drum: drawn by its own hand, struck along a line */
function thing(/** @type {string} */ name, /** @type {number} */ w, /** @type {number} */ d, /** @type {number} */ deep, /** @type {P} */ a, /** @type {P} */ b, /** @type {string} */ kind, /** @type {(t: number, c: ReturnType<typeof look>) => string} */ say, /** @type {number} */ size, /** @type {P} */ lo = [w / 2, d / 2], field = 'posY', heard = '', /** @type {P | null} */ hi = null) {
  return { name, w, d, deep, k: [36, 84], hi: [hi || b, hi || b], lo: [lo, lo], heard, touch: (/** @type {ReturnType<typeof look>} */ c) => ({ kind, field, at: (/** @type {number} */ t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], say: (/** @type {number} */ t) => say(t, c), size }), facts: () => [] }; }
const blown = (/** @type {string} */ name, /** @type {number} */ w, /** @type {number} */ d, /** @type {P} */ mouth, /** @type {P} */ hi, /** @type {P} */ lo, /** @type {number[]} */ k, /** @type {number} */ size, /** @type {string[]} */ facts, say = 'Blown through a reed', deep = .1) => ({ name, w, d, deep, k, hi: [hi, hi], lo: [lo, lo], heard: '', touch: () => ({ kind: 'breath', field: '', at: () => mouth, say: () => say, size }), facts: () => facts });
/** a straight one: its length, its radius at the reed and the bell, the bell */
function pipe(/** @type {string} */ name, /** @type {number} */ L, /** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ bell, /** @type {string} */ c0, /** @type {string} */ kind, /** @type {number[]} */ k, say = 'Blown through a reed') { const m = Math.max(.09, L * .16), w = L + m * 2, d = Math.max(.34, L * .42), y = d / 2, z = L * .09; const side = kind === 'side';
  return blown(name, w, d,
    side ? [m + L * .1, y - .012] : [m, y], kind === 'side' || kind === 'fipple' || kind === 'notch' ? [m + L * (side ? .1 : kind === 'notch' ? .01 : .15), y] : [m + L, y], [m + L * .62, y], k, L * .22, [(L * 100).toFixed(0) + ' cm long'], say); }
/** a saxophone on its side: its size against an alto */
function sax(/** @type {string} */ name, /** @type {number} */ z, /** @type {number[]} */ k, /** @type {number} */ tubeM) { const o = .1, X = (/** @type {number} */ x) => o + x * z, Y = (/** @type {number} */ y) => .1 + y * z, w = .74 * z + o * 2, d = .37 * z + .2, line_ = /** @type {P[]} */ ([[0, .1], [.05, .05], [.11, .06], [.17, .1], [.3, .1], [.5, .1], [.63, .105], [.705, .15], [.69, .225], [.6, .25], [.48, .25], [.39, .26]].map(p => [X(p[0]), Y(p[1])]));
  return blown(name, w, d, [X(-.045), Y(.118)], [X(.375), Y(.262)], [X(.45), Y(.12)], k, .17 * z, [tubeM.toFixed(2) + ' m of tube']); }
const winds = [
  () => pipe('Soprano saxophone', .65, .006, .021, .046, 'b', 'reed', [56, 88]), () => sax('Alto saxophone', 1, [49, 81], 1.05), () => sax('Tenor saxophone', 1.27, [44, 76], 1.45), () => sax('Baritone saxophone', 1.62, [36, 69], 2.2),
  () => pipe('Oboe', .65, .005, .011, .02, 'k', 'reed2', [58, 91], 'Blown through a double reed'), () => pipe('English horn', .81, .005, .013, .022, 'k', 'reed2', [52, 84], 'Blown through a double reed'), () => bassoon('Bassoon', 1, [34, 72], 2.54), () => bassoon('Contrabassoon', 1.35, [22, 58], 5.5),
  () => pipe('Clarinet', .66, .0095, .0105, .03, 'k', 'reed', [50, 91]), () => bassClarinet(), () => pipe('Flute', .67, .0105, .0105, .0105, 'm', 'side', [60, 96], 'Blown across the edge'), () => pipe('Piccolo', .32, .0075, .006, .006, 'k', 'side', [74, 108], 'Blown across the edge'),
  () => pipe('Recorder', .33, .012, .0085, .011, 'w', 'fipple', [72, 98], 'Blown against the edge'), () => pans(), () => pipe('Shakuhachi', .545, .018, .017, .023, 'w', 'notch', [62, 91], 'Blown across the edge'), () => ocarina(),
  () => pipe('Bagpipe chanter', .36, .002, .010, .022, 'k', 'reed2', [68, 82], 'Blown from the bag through a double reed'), () => pipe('Shehnai', .42, .004, .014, .05, 'w', 'reed2', [57, 86], 'Blown through a double reed'),
  () => pipe('Bass drone', .8, .004, .012, .03, 'k', 'reed', [36, 60], 'Blown from the bag through a single reed'), () => bottle(), () => lips(),
  () => pipe('Ney', .68, .0095, .0095, .0095, 'w', 'notch', [57, 93], 'Blown across the rim'), () => pipe('Kaval', .7, .009, .009, .009, 'w', 'notch', [60, 96], 'Blown across the rim'),
  () => pipe('Quena', .38, .0115, .0105, .0105, 'w', 'notch', [67, 100], 'Blown across a notch'), () => pipe('Tin whistle', .3, .007, .0065, .0065, 'm', 'fipple', [74, 98], 'Blown against the edge'),
  () => pipe('Uilleann chanter', .36, .002, .0055, .008, 'k', 'reed2', [62, 86], 'Blown by a bellows through a double reed')];
function bassoon(/** @type {string} */ name, /** @type {number} */ z, /** @type {number[]} */ k, /** @type {number} */ tubeM) { const X = (/** @type {number} */ x) => .12 + x * z, y = .24, a = .022 * z; return blown(name, 1.38 * z + .24, .48,
  [X(.27), y - .131 * z], [X(0), y + a * .85], [X(.75), y], k, .16 * z, [tubeM.toFixed(2) + ' m of tube, folded'], 'Blown through a double reed'); }
function bassClarinet() { const o = .12, y = .2; return blown('Bass clarinet', 1.2, .5, [o - .03, y + .11], [o + .83, y + .15], [o + .5, y], [34, 77], .16, ['1.20 m of tube']); }
function pans() { const n = 15, W = .3, x0 = .1, L = (/** @type {number} */ i) => .31 * Math.pow(2, -i * 1.75 / 12 * .8), X = (/** @type {number} */ i) => x0 + (i + .47) * W / n; return { ...blown('Pan pipes', W + .2, .52, [.25, .08], [.25, .09], [.25, .2], [60, 87], .1, []), hi: [[X(0), .09], [X(n - 1), .09]], lo: [[X(0), .09 + L(0)], [X(n - 1), .09 + L(n - 1)]], touch: (/** @type {ReturnType<typeof look>} */ c) => ({ kind: 'breath', field: '', at: () => [X(clamp(Math.round((c.key - 60) / 27 * (n - 1)), 0, n - 1)), .075], say: () => 'Blown across the edge', size: .1 }) }; }
function bottle() { return blown('Bottle', .42, .3, [.055, .135], [.06, .15], [.2, .15], [38, 76], .06, [], 'Blown across the neck'); }
function lips() { return blown('Whistling lips', .3, .24, [.15, .12], [.15, .12], [.15, .13], [67, 105], .05, [], 'Whistled between the lips'); }
function ocarina() { return blown('Ocarina', .4, .32, [.2, .092], [.2, .14], [.21, .17], [69, 89], .06, [], 'Blown against the edge'); }

// Brass.cpp's lengths of tube and radii of bell
const HORN = [[1.48, .062], [1.48, .076], [2.74, .108], [3.7, .155], [5.5, .215]];
const muted = (/** @type {number} */ v) => ['open', 'straight mute', 'cup mute', 'harmon mute', 'a plunger'][v < .25 ? 0 : v < .5 ? 1 : v < .75 ? 2 : v < .92 ? 3 : 4];
function trumpet(/** @type {number} */ m) { const [len, r] = HORN[m], fat = m ? 1.6 : 1, X = .1, y = .16, B = X + .5;
  return { ...blown(m ? 'Flugelhorn' : 'Trumpet', .86, .4, [X - .03, y + .03], [B, y + .005], [B - .05, y + .005], [52, 84], .13, [], 'Blown by the lips'), facts: (/** @type {ReturnType<typeof look>} */ c) => [len.toFixed(2) + ' m of tube', muted(c.v('snap'))] }; }
const cornett = () => pipe('Cornett', .58, .004, .012, .013, 'k', 'notch', [57, 86], 'The lips buzz in a small cup');
function trombone() { const [len, r] = HORN[2], X = .14, y = .2; return { ...blown('Trombone', 1.42, .46, [X + .24, y + .08], [X + .74, y], [X + .66, y], [40, 77], .14, [], 'Blown by the lips'), facts: (/** @type {ReturnType<typeof look>} */ c) => [len.toFixed(2) + ' m of tube', muted(c.v('snap'))] }; }
function horn() { const [len, r] = HORN[3], x = .3, y = .26; return { ...blown('French horn', .8, .56, [x - .23, y - .175], [x + .3, y + .08], [x + .24, y + .11], [35, 77], .14, [], 'Blown by the lips'), facts: (/** @type {ReturnType<typeof look>} */ c) => [len.toFixed(2) + ' m of tube', 'hand ' + (c.v('snap') < .05 ? 'out' : c.v('snap') > .85 ? 'stopping the bell' : 'in the bell')] }; }
function tuba() { const [len, r] = HORN[4], x = .4, y = .34; return { ...blown('Tuba', 1.3, .68, [x + .12, y - .28], [x + .74, y + .06], [x + .6, y + .1], [26, 65], .16, [], 'Blown by the lips', .3), facts: (/** @type {ReturnType<typeof look>} */ c) => [len.toFixed(2) + ' m of tube', muted(c.v('snap'))] }; }

// ================================================================== keyboards that blow, and the organs
function reeds(/** @type {string} */ name, /** @type {number} */ w, /** @type {number} */ d, /** @type {number} */ deep, /** @type {P} */ hi, /** @type {P} */ lo, /** @type {P} */ mouth, /** @type {string} */ say, /** @type {number} */ size, /** @type {number[]} */ k) { return blown(name, w, d, mouth, hi, lo, k, size, [], say, deep); }
const PHYS = [
  () => pipe('Reed and tube', .5, .008, .012, .012, 'm', 'reed', [36, 84]), () => pipe('Jet and tube', .5, .012, .012, .012, 'm', 'notch', [48, 96], 'Blown across the edge'),
  () => mono('Bowed string', .6, 'bow', t => .05 + .45 * t), () => thing('Bell', .5, .46, .3, [.17, .345], [.215, .17], 'mallet', () => 'Struck on the side', .18, [.25, .25]),
  () => plank('Bar', .4, .05, 'm'), () => plank('Wooden bar', .4, .06, 'w'), () => thing('Disc', .6, .5, .04, [.3, .42], [.3, .25], 'mallet', t => 'Struck ' + cm(.17 * (1 - t)) + ' from the middle', .2), () => plank('Tube', .5, .036, 'b'),
  () => thing('Ring of masses and springs', .6, .5, .05, [.3, .42], [.42, .37], 'mallet', () => 'Set moving here', .16),
  () => fiddle('Violin', .356, .104, .328, [55, 62, 69, 76], .06), () => fiddle('Viola', .41, .12, .37, [48, 55, 62, 69], .065), () => fiddle('Cello', .755, .22, .69, [36, 43, 50, 57], .2), () => fiddle('Double bass', 1.12, .34, 1.06, [28, 33, 38, 43], .3),
  () => reeds('Accordion', .78, .56, .2, [.22, .28], [.56, .28], [.39, .5], 'Air from the bellows on steel reeds', .14, [41, 89]),
  () => reeds('Harmonica', .36, .26, .03, [.18, .11], [.18, .142], [.18, .128], 'Blown through brass reeds', .05, [60, 96]),
  () => reeds('Reed organ', 1.3, 1.16, .5, [.65, .3], [.65, .75], [.65, .86], 'Air from the pedals on brass reeds', .2, [36, 89]),
  () => drum('Conga', .28, .74, [[0, 1], [.1, 1.05], [.38, 1.2], [.8, .92], [1, .8]], 'w', 'lugs '), () => drum('Bongo', .18, .17, [[0, 1], [.15, 1.03], [1, .9]]), () => drum('Dayan', .14, .26, [[0, 1], [.2, 1.12], [1, 1.4]], 'w', 'spot'), () => drum('Bayan', .23, .25, [[0, 1], [.25, 1.12], [.7, .95], [1, .5]], 'm', 'spotB'), () => drum('Djembe', .32, .6, [[0, 1], [.2, .95], [.48, .44], [.6, .42], [1, .72]], 'w', 'rope'), () => drum('Frame drum', .4, .06, [[0, 1], [1, 1]]),
  () => thing('Shaker', .5, .4, .07, [.12, .195], [.12, .195], 'hand', () => 'Shaken', .16, [.25, .195], ''), () => drum('Tambourine', .25, .05, [[0, 1], [1, 1]], 'w', 'jingles'),
  () => thing('Plate of material', .7, .5, .02, [.25, .2], [.35, .25], 'mallet', () => 'Struck here', .2, [.35, .25], ''),
  () => drum('Timpani', .66, .5, [[0, 1], [.1, 1], [.5, .86], [.85, .5], [1, .18]], 'b', 'lugs', false), () => drum('Darbuka', .22, .42, [[0, 1], [.25, .98], [.45, .5], [.6, .46], [1, .95]], 'm'),
  () => thing('Cajon', .56, .68, .3, [.28, .13], [.28, .34], 'hand', t => 'Struck ' + cm(.03 + .21 * t) + ' from the top edge', .22, [.28, .36]),
  () => thing('Claves', .44, .3, .03, [.13, .148], [.22, .148], 'mallet', t => 'Struck ' + cm(.01 + .09 * t) + ' from the end', .12, [.22, .148], ''), () => thing('Woodblock', .44, .32, .06, [.13, .14], [.22, .14], 'mallet', t => 'Struck ' + cm(.01 + .09 * t) + ' from the end', .14, [.2, .17], ''),
  () => thing('Cowbell', .44, .38, .07, [.22, .262], [.22, .16], 'mallet', t => 'Struck ' + cm(.01 + .1 * t) + ' from the mouth', .15, [.22, .27]), () => thing('Triangle', .44, .4, .01, [.14, .29], [.27, .2], 'mallet', () => 'Struck with a steel beater', .13, [.22, .22], ''),
  () => reeds('Melodica', .66, .36, .05, [.34, .14], [.34, .2], [.08, .174], 'Blown through brass reeds', .09, [53, 89]),
  () => thing('Tonewheel organ and rotary speaker', 2.1, 1.2, .5, [.7, .44], [.7, .44], 'finger', () => 'The horn and the drum of the speaker turn', .16, [1.72, .87], '', 'speaker', [1.72, .29]),
  () => { /* (the pipes stand left and right by turns: the engine has them all in the middle) */ const W = 3, n = 36, m = .1, k0 = 36, k1 = 96, L = (/** @type {number} */ k) => 2.45 * Math.pow(2, -(k - k0) / 12 * .62), at = (/** @type {number} */ k) => { const i = clamp((k - k0) / (k1 - k0), 0, 1) * (n - 1), q = Math.round(i), s = q % 2 ? -1 : 1; return m + W / 2 + s * (W / 2 - .05) * (1 - q / n); }; return { ...blown('Pipe organ', W + m * 2, 3, [at(60), 2.6], [at(60), 2.5], [at(60), 1.6], [k0, k1], .4, [], 'Wind from the chest on the lip of each pipe', .8), hi: [[m + W / 2, 2.5], [m + W / 2, 2.5]], lo: [[m + W / 2, 2.52 - L(k0)], [m + W / 2, 2.52 - L(k1)]], touch: (/** @type {ReturnType<typeof look>} */ c) => ({ kind: 'breath', field: '', at: () => [at(clamp(Math.round((clamp(c.key, k0, k1) - k0) / (k1 - k0) * (n - 1)), 0, n - 1) / (n - 1) * (k1 - k0) + k0), 2.7], say: () => 'Wind from the chest on the lip of each pipe', size: .4 }) }; },
  ...['bow', 'finger'].flatMap(by => [['Violins', .356, .104, .328, [55, 62, 69, 76], .06], ['Violas', .41, .12, .37, [48, 55, 62, 69], .065], ['Cellos', .755, .22, .69, [36, 43, 50, 57], .2], ['Double basses', 1.12, .34, 1.06, [28, 33, 38, 43], .3]]
    .map(a => () => { const s = /** @type {any} */ (fiddle)(...a), touch = s.touch; return by === 'bow' ? s : { ...s, name: a[0] + ', plucked', touch: (/** @type {any} */ c) => ({ ...touch(c), kind: by, size: .2, say: () => 'Plucked by the finger' }) }; })), // (a section: one of its players)
  () => thing('Agogo', .5, .42, .06, [.32, .28], [.32, .16], 'mallet', t => 'Struck ' + cm(.01 + .12 * t) + ' from the mouth', .15, [.32, .28], ''),
  () => drum('Taiko', .55, .6, [[0, 1], [.25, 1.12], [.5, 1.16], [.75, 1.12], [1, 1]], 'W', 'lugs', false), () => drum('Tom', .33, .3, [[0, 1], [1, 1]], 'red', 'lugs', false),
  () => fiddle('Bass viol', .67, .19, .69, [38, 43, 48, 52, 57, 62], .13), () => spike('Sarangi', .4, .26, .08, [48, 55, 60], true), () => spike('Jinghu', .31, .06, .028, [69, 76]), () => spike('Erhu', .4, .1, .045, [62, 69]),
  () => bamboo('Sho', 17, .5, false, [69, 90]), () => bamboo('Khaen', 8, .8, true, [57, 81])];
/** one string over a board, or a bar or tube on two supports: the models that are parts, not instruments */
function mono(/** @type {string} */ name, /** @type {number} */ S, /** @type {string} */ kind, /** @type {(t: number) => number} */ q, extra = '', field = 'posY') { const x = .12, y = .2, amp = extra === 'pickup', w = S + .24 + (amp ? .46 : extra === 'mouth' ? .16 : 0), cx = x + S + .16, on = (/** @type {number} */ t) => /** @type {P} */ ([x + S * (1 - q(t)), y]), sp = /** @type {P} */ ([cx + .17, y]);
  return { name, w, d: .4, deep: .08, k: [36, 84], hi: amp ? [sp, sp] : [on(.5), on(.5)], lo: amp ? [[sp[0], y + .1], [sp[0], y + .1]] : [[x + S * .62, y + .01], [x + S * .62, y + .01]], heard: amp ? 'speaker' : '',
    touch: () => ({ kind, field, at: on, say: (/** @type {number} */ t) => ({ bow: 'Bowed ', hammer: 'Struck ', pick: 'Plucked ', breath: 'Blown ', mallet: 'Struck ' }[kind] || '') + cm(S * q(t)) + ' from the bridge', size: kind === 'bow' ? .14 : .13 }), facts: () => [] }; }
function plank(/** @type {string} */ name, /** @type {number} */ L, /** @type {number} */ H, /** @type {string} */ c0, kind = 'mallet', field = 'posY') { const x = .13, y = .19; return thing(name, L + .26, .38, .05, [x + L * .03, y], [x + L * .5, y], kind, t => (kind === 'bow' ? 'Bowed ' : 'Struck ') + cm(L * (.03 + .47 * t)) + ' from the end', .14, [x + L / 2, y], field); }
const BUILT = [() => mono('Struck string', .6, 'hammer', t => .05 + .25 * t), () => mono('Plucked string', .6, 'pick', t => .04 + .4 * t), () => mono('Tangent string', .5, 'hammer', () => .06, '', ''), () => plank('Bowed bar', .4, .05, 'm', 'bow', 'posZ'), () => pipe('Reed pipe', .5, .008, .012, .012, 'm', 'reed', [36, 84]), () => mono('Flute and strings', .6, 'breath', () => .5, '', ''), () => mono('Struck vowel', .5, 'hammer', () => .12, 'mouth', ''),
  () => pipe('Lip-blown pipe', .8, .008, .014, .03, 'b', 'reed', [28, 72], 'Blown by the lips'), () => pipe('Reed flute', .6, .009, .011, .011, 'm', 'side', [48, 90], 'Blown at a reed and an edge'), () => drum('Kettle drum', .66, .5, [[0, 1], [.1, 1], [.5, .86], [.85, .5], [1, .18]], 'b', 'lugs'), () => mono('String and pickup', .7, 'pick', t => .04 + .4 * t, 'pickup'),
  () => thing('Slap tubes', 1.2, 1, .1, [.55, .12], [.55, .12], 'hand', () => 'Slapped at the mouth with a paddle', .3, [.55, .6], ''),
  () => thing('Bowed plate', .7, .56, .03, [.56, .28], [.56, .28], 'bow', () => 'Bowed at the edge', .16, [.35, .28], ''), () => mono('Wind harp', .8, 'breath', () => .5, 'wind', ''), () => mono('Prepared piano string', .7, 'hammer', () => .12, 'bolts', '')];

/** a harp from the side, a koto and a dulcimer from above: a string for every key */
function harp() { const k0 = 24, k1 = 103, m = .1, D = 1.78, foot = /** @type {P} */ ([m + .2, m + D - .12]), top = /** @type {P} */ ([m + .78, m + .42]), on = (/** @type {number} */ k) => { const t = clamp((k - k0) / (k1 - k0), 0, 1); return /** @type {P} */ ([mix(foot[0], top[0], t), mix(foot[1], top[1], t)]); }, L = (/** @type {number} */ k) => lenOf(6, k), hit = (/** @type {number} */ k, /** @type {number} */ t) => { const l = L(k), p = on(k); return /** @type {P} */ ([p[0], p[1] - pluckM(6, l, t) * 1]); };
  return { name: 'Harp', w: 1.12, d: D + m * 2, deep: .4, k: [28, 101], hi: [hit(28, .5), hit(101, .5)], lo: [[foot[0] + .1, foot[1] - .2], [top[0] - .05, top[1] + .1]], heard: '',
    touch(/** @type {any} */ c) { const k = clamp(Math.round(c.key), k0, k1); return { kind: 'finger', field: 'posY', at: (/** @type {number} */ t) => hit(k, t), say: (/** @type {number} */ t) => 'Plucked ' + cm(pluckM(6, L(k), t)) + ' up a ' + cm(L(k)) + ' string', size: .3 }; }, facts: () => [] }; }
const BOARDS = /** @type {Record<number, number[]>} */ ({ 12: [13, 1.82, .25], 13: [14, 1.05, .42], 22: [7, 1.24, .19], 23: [21, 1.63, .3], 24: [26, .98, .4] }); // (strings, how long, how wide)
function board(/** @type {number} */ m) { const koto = m !== 13 && m !== 24, still = m === 22, o = PLUCKED[m][1], [n, W, H] = BOARDS[m], mx = .1, w = W + mx * 2, d = Math.max(.5, H + .2), cy = d / 2, br = mx + W - .16, y = (/** @type {number} */ k) => { const t = clamp((k - o[0]) / (o[5] - o[0]), 0, 1); return koto ? cy + H * .42 - H * .84 * t : cy + H * .43 - H * .86 * t; }, L = (/** @type {number} */ k) => lenOf(m, k), mid = mx + W / 2;
  const ends = (/** @type {number} */ k) => (koto ? [br - L(k), br] : [mid - L(k) / 2, mid + L(k) / 2]), hit = (/** @type {number} */ k, /** @type {number} */ t) => /** @type {P} */ ([ends(k)[1] - pluckM(m, L(k), t), y(k)]);
  return { name: PLUCKED[m][0], w, d, deep: .08, k: [o[0], o[5] + (still ? 24 : 0)], hi: [hit(o[0], .5), hit(o[5], .5)], lo: [[mid, cy + H * .1], [mid, cy - H * .1]], heard: '',
    touch(/** @type {any} */ c) { const k = clamp(Math.round(c.key), o[0], o[5]); return { kind: still ? 'finger' : m === 13 ? 'mallet' : 'pick', field: 'posY', at: (/** @type {number} */ t) => hit(k, t), say: (/** @type {number} */ t) => (m === 13 ? 'Struck ' : 'Plucked ') + cm(pluckM(m, L(k), t)) + ' from the bridge', size: .16 }; }, facts: (/** @type {any} */ c) => [cm(L(clamp(c.key, o[0], o[5]))) + ' string'] }; }

const piano3 = () => wing('Grand piano', 1.5, 2.74, 21, 108, 1, (k, t) => clamp(knots(GRAND_X, k) * Math.pow(2, (t - .5) * 1.18), .03, .3), 'hammer', true);
const STRUCK = [() => stage('Tine piano', 1.12, .55, 29, 96, 'tine', .155, .03), () => stage('Reed piano', 1.0, .5, 33, 92, 'reed', .1, .03), () => stage('Sticky-pad reed piano', 1.0, .45, 29, 88, 'reed', .1, .035), () => stage('Electric clavichord', 1.1, .55, 36, 84, 'string', .3, .08), () => wing('Harpsichord', .95, 2.3, 29, 89, .85, line6([.123, .153, .185, .22, .258, .298], 29, 89), 'pick'), () => wing('Stage grand', 1.45, 1.95, 27, 107, .66, line6([.143, .115, .0967, .0886, .0906, .103], 27, 107), 'hammer'),
  () => bars('Marimba', 2.6, 36, 96, .58, .2, 'W', true), () => bars('Vibraphone', 1.42, 48, 89, .38, .2, 'm', true), () => bars('Xylophone', 1.4, 65, 108, .38, .13, 'W', true), () => bars('Glockenspiel', .75, 72, 112, .22, .09, 'm'), () => bars('Celesta', .95, 60, 108, .24, .07, 'm'), discs, chimes, () => tongues('Music box', 60, 88, true), () => tongues('Kalimba', 53, 73, false), pan, upright, () => wing('Grand piano', 1.5, 2.74, 21, 108, 1, line6([.13, .12, .116, .119, .13, .146], 21, 108), 'hammer')];
// ================================================================== struck, scraped and shaken by hand: HAND's models in its order (docs/HANDS.md)
/** a drum with a head at either end, seen from the side it lies on: both across, how long, how much fatter in the middle, and a black spot of paste on each */
function barrel(/** @type {string} */ name, /** @type {number} */ low, /** @type {number} */ high, /** @type {number} */ L, /** @type {number} */ fat, /** @type {number[]} */ paste, tool = 'hand') {
  const m = .1, w = L + low + high + m * 3, wide = Math.max(low, high) * fat, d = Math.max(.42, wide + .16), y = d / 2, a = m + low, b = a + L, cx = m + low * .5 - .01, hx = b + .03 + high / 2, R = high / 2;
  return { name, w, d, deep: wide, k: [36, 84], hi: [[hx, y], [hx, y]], lo: [[cx, y], [cx, y]], heard: '',
    touch() { return { kind: tool, field: 'posY', at: (/** @type {number} */ t) => [hx, y + R * .93 * (1 - t)], say: (/** @type {number} */ t) => (t > .97 ? 'Struck in the middle' : 'Struck ' + cm(R * (1 - t)) + ' from the middle'), size: .16 }; }, facts: () => [cm(low) + ' and ' + cm(high) + ' heads'] };
}
const still = (/** @type {string} */ name, /** @type {number} */ w, /** @type {number} */ d, /** @type {P} */ at, /** @type {string} */ say, tool = 'hand', size = .14) => thing(name, w, d, .08, at, at, tool, () => say, size, at, '');
const BY_HAND = [
  () => still('Clapping hands', .5, .4, [.25, .22], 'A palm on a palm', 'hand', .02), () => still('Snapping fingers', .4, .4, [.2, .2], 'The middle finger lands on the palm', 'finger', .1),
  () => still('Tap shoes', .6, .42, [.3, .2], 'Plates of metal under the toe and the heel', 'hand', .02),
  () => still('Guiro', .56, .36, [.28, .14], 'A stick across the ridges', 'mallet'), () => still('Washboard', .5, .66, [.25, .3], 'Thimbles across the ridges', 'finger'),
  () => still('Sleigh bells', .5, .32, [.25, .16], 'A strap of bells', 'hand', .02),
  () => drum('Surdo', .56, .6, [[0, 1], [1, 1]], 'm', 'lugs'), () => { const s = drum('Timbales', .355, .165, [[0, 1], [1, 1]], 'm', 'lugs'); return { ...s, w: s.w + .4 }; },
  () => barrel('Dhol', .32, .3, .5, 1.25, [0, 0], 'mallet'), () => { const s = drum('Tabla', .14, .26, [[0, 1], [.2, 1.12], [1, 1.4]], 'w', 'spot'); return { ...s, w: s.w + .34, d: .42 }; },
  () => barrel('Pakhawaj', .24, .17, .6, 1.2, [0, .5]), () => barrel('Mridangam', .2, .16, .58, 1.3, [.4, .5]), () => barrel('Kendang', .3, .22, .6, 1.12, [0, 0]),
  () => still('Saron', .9, .42, [.45, .21], 'A wooden mallet on a bar of bronze', 'mallet'), () => still('Kenong', .6, .6, [.3, .3], 'A wound stick on the boss', 'mallet'),
  () => thing('Gong ageng', 1.3, 1.2, .16, [.35, .62], [.95, .62], 'mallet', t => (Math.abs(t - .5) < .04 ? 'Struck on the boss' : 'Struck ' + cm(Math.abs(t - .5) * .6) + ' off the boss'), .3, [.65, .62]),
  () => still('Cuica', .7, .42, [.44, .21], 'A wet cloth draws along the stick inside', 'hand', .1), () => still('Jaw harp', .4, .3, [.285, .12], 'A finger plucks the tongue, and the mouth is the box', 'finger', .08)];
// ================================================================== what has a panel in Model Lab and is not one instrument's body:
// heard through a cabinet, sung by a choir, or made by a machine, a crowd or a whole orchestra. Nothing on them is moved by hand
/** hi, lo: at the lowest key and at the highest, so a choir's basses and an orchestra's stand apart from its sopranos and violins
 * @param {string} name @param {number} w @param {number} d @param {number} deep @param {[P, P]} hi @param {[P, P]} lo @param {string} say */
const standing = (name, w, d, deep, hi, lo, say, heard = '', k = [36, 84]) => ({ name, w, d, deep, k, hi, lo, heard,
  touch: () => ({ kind: 'hand', field: '', at: () => lo[0], say: () => say, size: .14 }), facts: () => [] });
/** the same, for one whose sound leaves it at the same places at every key
 * @param {string} name @param {number} w @param {number} d @param {number} deep @param {P} hi @param {P} lo @param {string} say */
const fixed = (name, w, d, deep, hi, lo, say) => () => standing(name, w, d, deep, [hi, hi], [lo, lo], say);
const cabinet = () => standing('Speaker cabinet', .9, .9, .3, [[.45, .4], [.45, .4]], [[.45, .56], [.45, .56]], 'Heard through its speaker', 'speaker');
const choir = () => standing('Choir', 3, 1.6, .8, [[2.5, .45], [.5, .45]], [[2.4, .85], [.6, .85]], 'Basses at the right, sopranos at the left', '', [36, 84]);
const NETS = Array.from({ length: 9 }, () => cabinet), CHOIRS = Array.from({ length: 5 }, () => choir);
const WILDS = [
  fixed('Shout', .6, .8, .25, [.3, .28], [.3, .6], 'From the mouth and the chest'), () => standing('Crowd', 3, 1.8, 1, [[2.4, .5], [.6, .5]], [[2.2, 1.1], [.8, 1.1]], 'Many throats'),
  fixed('Answering voice', .6, .8, .25, [.3, .28], [.3, .6], 'From the mouth and the chest'), fixed('Bird', .3, .3, .1, [.17, .09], [.14, .17], 'From the beak and the breast'),
  fixed('Gears', .8, .6, .3, [.55, .22], [.35, .35], 'Teeth on teeth'), fixed('Press', 1.2, 1.4, .6, [.6, .95], [.6, .5], 'The plates meet'),
  fixed('Steam', 1, 1, .4, [.75, .2], [.4, .6], 'From the valve'), fixed('Brake', .8, .6, .3, [.55, .3], [.35, .3], 'A shoe on a wheel'),
  fixed('Swarm', 1.2, 1, .8, [.8, .35], [.45, .6], 'All round it'), fixed('Scraped metal', .8, .5, .1, [.6, .2], [.35, .25], 'An edge along a plate'),
  fixed('Ice', 2.4, 1.6, .3, [1.8, .5], [.8, 1], 'A crack runs through the sheet'), fixed('Whistler', 2, 1.4, .4, [1.4, .4], [.7, .9], 'Heard on a long wire'),
  fixed('Strange body', 1, .8, .4, [.7, .25], [.4, .5], 'Struck, and rings'), () => standing('Sea', 3.2, 1.8, 1, [[2.6, 1.3], [.6, 1.3]], [[1.6, .6], [1.6, .6]], 'Breaks at the front'),
  fixed('Helicopter', 1.2, 1, .5, [.55, .2], [.6, .6], 'The rotor, and the engine under it'), fixed('Shot', 1, .6, .2, [.85, .25], [.35, .32], 'From the muzzle'),
  () => standing('Clapping crowd', 3, 1.8, 1, [[2.4, .6], [.6, .6]], [[2.2, 1], [.8, 1]], 'Many hands'), fixed('Telephone', .4, .36, .14, [.27, .12], [.2, .22], 'A hammer between two bells'),
  fixed('Fret', .9, .42, .1, [.35, .21], [.66, .21], 'A finger along the string'), fixed('Breath', .4, .4, .15, [.2, .14], [.2, .28], 'From the mouth'),
  fixed('Cymbal', .6, .6, .06, [.46, .3], [.3, .3], 'The edge and the bell'), () => standing('Orchestra', 3.2, 2, 1.6, [[2.6, .7], [.6, 1.2]], [[2.4, .9], [.9, 1.1]], 'Violins at the left, basses at the right')];
/** @type {Record<string, (() => any)[]>} */
const ALL = { PIANO: [piano3, piano3, upright], PHYS, GUITAR: PLUCKED.map((_, m) => (m === 6 ? harp : BOARDS[m] ? () => board(m) : () => guitar(m))), STRUCK, BRASS: [() => trumpet(0), () => trumpet(1), trombone, horn, tuba, cornett], WIND: winds, HAND: BY_HAND, BUILT, NET: NETS, FORMANT: CHOIRS, WILD: WILDS };
/** these have a place for microphones only as an instrument with a panel: a raw operator of the kind is not a thing one can stand before */
const PANELS = new Set(['NET', 'FORMANT', 'WILD']);

const kept = new Map();
/** the instrument of an operator, or null: a wave table has no body */
function of(/** @type {any} */ op) { const list = op && ALL[op.type]; if (!list || (op.type === 'BUILT' && op.inst) || (PANELS.has(op.type) && !op.instrument)) return null; const w = clamp(Math.round(op.wave || 0), 0, list.length - 1), k = op.type + w; if (!kept.has(k)) kept.set(k, list[w]()); return kept.get(k); }
const MOST = /** @type {Record<string, number>} */ ({ pos: 127, posY: 127, posZ: 127, dens: 127 }), START = /** @type {Record<string, number>} */ ({ pos: 64, posY: 64, posZ: 0, damp: 50, snap: 0, sub: 0 });
/** what a picture looks at: a key, and the settings 0 to 1 */
const look = (/** @type {any} */ op, /** @type {number} */ key) => ({ op, key, v: (/** @type {string} */ name) => clamp(Number(op[name] ?? START[name] ?? 0) / (MOST[name] || 100), 0, 1) });
/** what plays it, as a word on its grip */
const TOOLS = /** @type {Record<string, string>} */ ({ bow: 'Bow', pick: 'Pick', finger: 'Finger', hammer: 'Hammer', mallet: 'Mallet', hand: 'Hand', breath: 'Air' });
/** Everything on an instrument that can be taken and moved, what plays it first. Each has a setting of the sound, `field`, and
 * goes from at(0) to at(1). What is not in this list stays where it is, and must not be drawn as if it moved */
function moves(/** @type {any} */ s, /** @type {any} */ c) {
  const t = s.touch(c), a = t.at(0), b = t.at(1), goes = t.field && Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-4;
  return [goes && { id: 'touch', name: TOOLS[t.kind], field: t.field, at: t.at, say: t.say }, ...(s.more ? s.more(c) : [])].filter(Boolean);
}
/** the most a setting goes to */
const most = (/** @type {string} */ field) => MOST[field] || 100;
/** a key it can play, when no note says which */
const middle = (/** @type {any} */ s) => Math.round(mix(s.k[0], s.k[1], .4));
/** where a source is for a key, as the engine has it: Capture.h goes straight from the lowest key's to the highest's */
const source = (/** @type {any} */ s, /** @type {'hi' | 'lo'} */ which, /** @type {number} */ key) => { const t = clamp((key - s.k[0]) / (s.k[1] - s.k[0]), 0, 1), q = s[which]; return /** @type {P} */ ([mix(q[0][0], q[1][0], t), mix(q[0][1], q[1][1], t)]); };
const rows = () => Object.entries(ALL).map(([type, list]) => ({ type, rows: list.map((_, wave) => { const s = of({ type, wave, instrument: type }); return { name: s.name, n: [s.k[0], s.k[1], s.w, s.d, ...s.hi.flat(), ...s.lo.flat()] }; }) }));
root.S88ModelShapes = { of, look, moves, most, middle, source, rows, cm, TYPES: Object.keys(ALL).filter(k => !PANELS.has(k)) };
})();
