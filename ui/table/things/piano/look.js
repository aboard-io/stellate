// The piano as it is drawn: a concert grand, 274 cm long and 156 wide, in its real measures. x goes from the keys (-137) to the tail
// (137), y up from the floor, z from the bass (-78) to the treble (78). Whoever plays it sits at the end of -x.
//   the case     the wood, the soundboard, the plate's rim, the lid, the prop and a pedal are cut from a model that anybody may use
//                (tools/piano_case.py, docs/TABLE-MODELS.md) and come in case.bin when a piano is first drawn, not before
//   the scale    keys, hammers, dampers, strings, pins, bridges and bars are made here, out of the measures of a concert grand's
//                strings: STRINGS below. tools/piano-scale.mjs writes the same for the engine (src/stellate88/table/PianoScale.h)
// A key goes down, a hammer rises, a damper is off its strings and a pedal is down when the engine says so (t.more), and a string is
// drawn as wide as it swings. From far off fewer strings are drawn, for a hundred lines closer than two pixels only shimmer.
(function () {
'use strict';
const LOW = 21, KEYS = 88, LAST_DAMPER = 89, WHITE = 2.35, FRONT = -133, BACK = -118, HINGE = -108, LAP = 74, STRIKE = -81.3, OVER = 89.2, BOARD = 84.6;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), all = Array.from({ length: KEYS }, (_, i) => LOW + i);
const isBlack = k => [1, 3, 6, 8, 10].includes(k % 12), OBJECTS = ['bolt', 'screw', 'eraser', 'felt', 'coin', 'paper', 'chain', 'ball'];

// ---------------------------------------------------------------- the strings
/** between knots, straight; or evenly in ratio */
const lin = (l, k) => { let i = 0; while (i + 2 < l.length && k > l[i + 1][0]) ++i; const [a, b] = [l[i], l[i + 1]], t = clamp((k - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * t; };
const even = (l, k) => Math.exp(lin(l.map(([a, b]) => [a, Math.log(b)]), k)), soft = (l, k) => (lin(l, k - 1.5) + lin(l, k) * 2 + lin(l, k + 1.5)) / 4;
const BASS = [201, 200.9, 200.8, 200.7, 199.7, 198.1, 196.5, 193.8, 191.1, 187.9, 184.2, 180.5, 176.2, 170.9, 165.5, 160.2, 154.8, 149.5, 144.2, 137.8];
/** how long a key's strings speak, cm */
const long = k => (k < 41 ? BASS[k - LOW] : even([[41, 183.7], [48, 125.9], [60, 65.7], [72, 34.4], [84, 18], [96, 9.5], [108, 4.9]], k));
/** how many strings a key has, how many windings are on them, and how thick they are, cm: 243 in all */
const strings = k => (k < 29 ? 1 : k < 34 ? 2 : 3), wound = k => (k < 34 ? 2 : k < 41 ? 1 : 0);
const thick = k => (k < 41 ? lin([[21, 4.5], [23, 4.1], [24, 3.95], [28, 3.05], [29, 2.6], [33, 2.15], [34, 1.9], [36, 1.7], [37, 1.65], [40, 1.4]], k) : lin([[41, 1.2], [48, 1.125], [60, 1.025], [72, 0.95], [84, 0.9], [96, 0.825], [108, 0.775]], k)) / 10;
const beside = k => (k < 41 ? 0.36 : 0.27); // (from one string of a key to the next)
/** where they lie: from the agraffe or the bar in front to the bridge. All hammers strike on one line, about an eighth along */
const STRINGS = all.map(k => {
  // (the bass begins farther to the left than its keys and the tenor farther to the right, so that they cross behind the dampers and not before the hammers)
  const L = long(k), apart = k < 41 ? lin([[21, -2.5], [40, -4]], k) : lin([[41, 3.5], [73, 0]], k), z0 = -59.9 + 1.318 * (k - LOW) + (k > 40 ? 1.7 : 0) + (k > 73 ? 1.7 : 0) + (k > 91 ? 1.7 : 0) + apart;
  const aside = (k < 41 ? soft([[21, 24], [24, 26.9], [33, 28.8], [36, 28.4], [40, 26.7]], k) : soft([[41, -15.6], [48, -6.6], [60, -0.1], [72, 0.7], [91, 1], [108, 0.6]], k)) - apart;
  const run = Math.sqrt(L * L - aside * aside), x0 = STRIKE - lin([[21, 0.12], [73, 0.12], [91, 0.09], [108, 0.07]], k) * run;
  return { k, L, x0, z0, x1: x0 + run, z1: z0 + aside };
});
const string = k => STRINGS[clamp(Math.round(k), LOW, LOW + KEYS - 1) - LOW];
/** how high it lies, so far along: the bass goes over the others */
const high = (k, a) => (k < 41 ? 90.1 + 1.5 * a : OVER);
/** a place on a key's strings, so far along (0..1), as [x, height, z] */
const place = (k, a) => { const s = string(k); return [s.x0 + (s.x1 - s.x0) * a, high(k, a), s.z0 + (s.z1 - s.z0) * a]; };
const lies = s => Math.atan2(s.z1 - s.z0, s.x1 - s.x0), struck = k => { const s = string(k); return (STRIKE - s.x0) / (s.x1 - s.x0); };

// ---------------------------------------------------------------- the keys
const whites = k => Math.floor(k / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][k % 12], SKEW = { 1: -0.15, 3: 0.15, 6: -0.2, 8: 0, 10: 0.2 };
const keyAt = k => (whites(k) - whites(LOW) - 25.5 + (isBlack(k) ? 0.5 : 0)) * WHITE + (SKEW[k % 12] || 0);
// The action's dimensions never change. Only the pose of a key, its
// hammer and damper varies. Keep separate descriptors for each mesh.
const action = STRINGS.map(s => {
  const k = s.k, i = k-LOW, a = struck(k), dark = isBlack(k);
  const suffix = k === LOW ? 'Low' : k === LOW + KEYS - 1 ? 'Top' : String(k % 12);
  const l = lin([[21,6.8],[40,5.6],[60,4.2],[90,2.2]],k);
  const x = STRIKE + 1.6 + l/2, b = (x-s.x0)/(s.x1-s.x0);
  const taper = Math.max(0,k-60)*.008;
  const felt = [0.75,beside(k),strings(k)];
  /** @type {StandTransformOpts} */
  const head = {x:12.7*taper,size:[1-taper,1,1],how:felt};
  return {
    dark, name:dark ? 'black' : 'w'+suffix, under:'u'+suffix,
    z:keyAt(k), key:{x:HINGE,y:LAP,z:0,tip:0}, wood:{},
    hammerZ:place(k,a)[2], hammer:{x:STRIKE-12.7,y:high(k,a)-4.72,z:0,tip:0},
    felt, head,
    shank:{}, damperY:high(k,b)+thick(k)/2,
    damper:{x,y:0,z:s.z0+(s.z1-s.z0)*b,turn:lies(s)},
    block:{size:[l,1,1]}, pad:{size:[l,1,1]}, wire:{z:k<34 ? .45 : k<41 ? .18 : .135},
    down:'k'+i, swing:'w'+i, hit:'b'+i, rise:'r'+i, lift:'d'+i
  };
});
/** Other pens (model measurements and loose pieces) use the same local transforms.
 * @param {StandDrawPen} P @param {string} name @param {string} material
 * @param {TableRgb | null} colour @param {StandTransformOpts} pose @param {StandTransformOpts} [child] */
function joint(P,name,material,colour,pose,child) {
  if (P.joint) P.joint(name,material,colour,pose,child);
  else if (child) P.in(pose,()=>P.part(name,material,colour,child));
  else P.part(name,material,colour,pose);
}
const PEDALS = [['SOFT', -7], ['SOSTENUTO', 0], ['PEDAL', 7]], PEDAL_X = -103.4;

// ---------------------------------------------------------------- the case
/** the treble side of the case from above, every 9 cm from x = -115 (tools/piano_case.py says them) */
const BEND = [78, 78, 78, 78, 77.8, 76.2, 72.5, 66.9, 60.2, 52.9, 45.6, 39.2, 34.2, 30.2, 27.2, 24.7, 22.4, 20.4, 18.6, 16.9, 15.2, 13.4, 11.5, 9.4, 7.2, 4.4, 0.4, -6.7, -30];
const bend = x => { const f = clamp((x + 115) / 9, 0, BEND.length - 1), i = Math.min(BEND.length - 2, Math.floor(f)); return BEND[i] + (BEND[i + 1] - BEND[i]) * (f - i); };
const inside = (x, z) => x > -137 && x < 137 && z > -78 && z < bend(x);
/** the lid: it turns about its bass edge. Shut, on the short prop, on the long one, off */
const LID = [0, 0.227, 0.628, 0], EDGE = [-78.4, 100.1], LEAF = -86.1, HOLD = [-71, 73.4], PROP = [-34, 47.5], BAYS = 8, SHELF = [-106.6, 93], bay = i => [SHELF[0], (i - 3.5) * 9.4];
const lidAt = v => clamp(Math.round(v / 100 * 3), 0, 3);
/** a place on the lid as it stands: [x, height, z], out so far from its hinge */
const onLid = (x, out, a) => [x, EDGE[1] + 0.8 + Math.sin(a) * out, EDGE[0] + Math.cos(a) * out];

// ---------------------------------------------------------------- what is made of it
/** where the soundboard begins, behind the hammers and the dampers: farther back where those are long */
const belly = z => -74.6 - z / 73 * 4;
let case_ = null;
/** case.bin, once it is there: { name: shape } */
function read(buffer) {
  const d = new DataView(buffer), n = d.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, n))), out = {}; let o = 8 + n;
  for (const [name, [many, edges, lo, hi]] of Object.entries(head)) {
    const v = [], i = [], N = o + many * 6, E = N + many * 4;
    for (let k = 0; k < many; ++k) {
      const p = [0, 1, 2].map(e => lo[e] + (hi[e] - lo[e]) * d.getUint16(o + k * 6 + e * 2, true) / 65535), q = [0, 1, 2].map(e => d.getInt8(N + k * 4 + e) / 127), l = Math.hypot(...q) || 1;
      // (the grain goes along x: u is the way it runs)
      const flat = Math.abs(q[1]) > 0.6 ? p[2] : p[1]; v.push(...p, ...q.map(e => e / l), ...(name === 'board' ? [(p[0] * 0.79 + p[2] * 0.62) / 60, (p[2] * 0.79 - p[0] * 0.62) / 60] : [p[0] / 60, flat / 60])); // (the board's runs aslant, along the long bridge)
    }
    for (let k = 0; k < edges; ++k) i.push(d.getUint16(E + k * 2, true));
    out[name] = { v, i }; o = E + edges * 2; o += (4 - o % 4) % 4;
  }
  // the board lies just under the bridges, and begins behind the hammers; the leaf and the lid turn about their own hinges
  const each = (name, f) => { const m = out[name]; for (let k = 0; k < m.v.length; k += 8) f(m.v, k); };
  each('board', (v, k) => { v[k] = Math.max(v[k], belly(v[k + 2])); v[k + 1] += BOARD - 82; });
  each('lid', (v, k) => { v[k + 1] -= EDGE[1]; v[k + 2] -= EDGE[0]; }); each('leaf', (v, k) => { v[k] -= LEAF; v[k + 1] -= 102.2; v[k + 2] -= EDGE[0]; });
  each('shelf', (v, k) => { v[k] = SHELF[0] + (v[k] + 105.9) * 1.7; v[k + 1] = SHELF[1] + (v[k + 1] - 102.4) * 0.6; });
  each('pedal', (v, k) => { v[k] -= PEDAL_X; v[k + 1] -= 7; });
  return out;
}

/** a rail that follows a line on the floor plan: [[x, z], ...], half as wide each way, from y0 to y1 */
const rail = (line, half, y0, y1) => {
  const m = { v: [], i: [] }, side = line.map((_, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [z / l, -x / l]; });
  const add = (p, y, n, u, v) => { m.v.push(p[0], y, p[1], ...n, u, v); return m.v.length / 8 - 1; }, at = (i, s) => [line[i][0] + side[i][0] * half * s, line[i][1] + side[i][1] * half * s];
  const low = i => (typeof y0 === 'function' ? y0(i / (line.length - 1)) : y0), up = i => (typeof y1 === 'function' ? y1(i / (line.length - 1)) : y1);
  for (const [p, q, n] of [[i => [at(i, 1), up(i)], i => [at(i, -1), up(i)], () => [0, 1, 0]], [i => [at(i, 1), low(i)], i => [at(i, 1), up(i)], i => [side[i][0], 0, side[i][1]]], [i => [at(i, -1), low(i)], i => [at(i, -1), up(i)], i => [-side[i][0], 0, -side[i][1]]]])
    line.forEach((_, i) => { const [a, ya] = p(i), [b, yb] = q(i); add(a, ya, n(i), i / 8, 0); const k = add(b, yb, n(i), i / 8, 1); if (i) m.i.push(k - 3, k - 2, k - 1, k - 1, k - 2, k); });
  for (const i of [0, line.length - 1]) { const s = i ? 1 : -1, n = [-side[i][1] * -s, 0, side[i][0] * -s], b = m.v.length / 8; add(at(i, 1), low(i), n, 0, 0); add(at(i, 1), up(i), n, 0, 1); add(at(i, -1), low(i), n, 1, 0); add(at(i, -1), up(i), n, 1, 1); m.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  return m;
};
/** a box that is narrower above than below: the top's share of the width, and how far its front leans back */
const taper = (m, share, lean, x) => { for (let k = 0; k < m.v.length; k += 8) if (m.v[k + 1] > 0) { m.v[k + 2] *= share; if (m.v[k] < 0) m.v[k] += lean; } void x; return m; };
/** the bars of the plate: between the bass and the tenor, and at the two places above where the scale has a gap */
const GAPS = [40, 73, 91], BARS = GAPS.map(k => {
  const a = string(k), b = string(k + 1), x0 = b.x0 - 2, z0 = k === 40 ? (a.z0 + b.z0) / 2 + 3.35 /* (between the hammers of E2 and F2) */ : (a.z0 + b.z0) / 2, way = k === 40 ? (b.z1 - b.z0) / (b.x1 - b.x0) : 0.012; let x = x0; while (x < 124 && bend(x) - 10.5 > z0 + (x - x0) * way) x += 1;
  return { k, line: Array.from({ length: 49 }, (_, i) => { const u = i / 48; return [x0 + (x - x0) * u, z0 + (x - x0) * u * way]; }) };
});
const front = k => STRINGS[k - LOW], agraffe = (z, off = 0) => { const l = STRINGS; if (z <= l[0].z0) return l[0].x0 + off; for (let i = 1; i < l.length; ++i) if (z <= l[i].z0) { const t = (z - l[i - 1].z0) / (l[i].z0 - l[i - 1].z0); return l[i - 1].x0 + (l[i].x0 - l[i - 1].x0) * t + off; } return l.at(-1).x0 + off; };
/** where a string's tuning pin stands */
const tail = (k, s) => (k < 41 ? 8 : clamp(string(k).L * 0.18, 4, 11)) + (s % 2) * 0.75; // (how far behind the bridge a string is hitched: two rows)
const FAN = 0.44; // (from pin to pin of one key: wider than the strings. With the rows below, every string goes past every other pin with 3.4 mm to its middle)
const pinAt = (k, s) => { const q = string(k); return [q.x0 - 3.4 - s * 1.5 - (k % 2) * 0.4, q.z0 + (s - (strings(k) - 1) / 2) * FAN]; };
const each = f => all.flatMap(k => Array.from({ length: strings(k) }, (_, s) => f(k, s, (s - (strings(k) - 1) / 2) * beside(k)))).filter(Boolean);
const LONG = STRINGS.slice(41 - LOW), SHORT = STRINGS.slice(0, 41 - LOW), over = (l, off) => { const e = l.map(s => [s.x1 + off, s.z1]), a = e[0], b = e.at(-1), c = e[1], d = e.at(-2); return [[a[0] * 2 - c[0] + (a[0] - c[0]), a[1] * 2 - c[1] + (a[1] - c[1])], ...e, [b[0] + (b[0] - d[0]) * 3, b[1] + (b[1] - d[1]) * 3]]; };

const more = {
  // ---- the action. A white key is its head, and what the black ones beside it leave of its tail
  ...Object.fromEntries([...[0, 2, 4, 5, 7, 9, 11].map(n => ['w' + n, 60 + n]), ['wLow', LOW], ['wTop', LOW + KEYS - 1]].map(([name, k]) => [name, K => {
    const z = keyAt(k), l = isBlack(k - 1) && k > LOW ? keyAt(k - 1) + 0.61 - z : -1.135, r = isBlack(k + 1) && k < LOW + KEYS - 1 ? keyAt(k + 1) - 0.61 - z : 1.135;
    return K.join([K.box(5.3, 0.3, 2.27, 0.08), K.at(FRONT + 2.65 - HINGE, -0.15, 0)], [K.box(10.1, 0.3, r - l, 0.06), K.at(FRONT + 5.25 + 4.95 - HINGE, -0.15, (l + r) / 2)], [K.box(0.16, 1.7, 2.22, 0.05), K.at(FRONT + 0.1 - HINGE, -1.05, 0)]);
  }])),
  // (and the wood under it, which one sees beside a key that is down)
  ...Object.fromEntries([...[0, 2, 4, 5, 7, 9, 11].map(n => ['u' + n, 60 + n]), ['uLow', LOW], ['uTop', LOW + KEYS - 1]].map(([name, k]) => [name, K => {
    const z = keyAt(k), l = isBlack(k - 1) && k > LOW ? keyAt(k - 1) + 0.61 - z : -1.135, r = isBlack(k + 1) && k < LOW + KEYS - 1 ? keyAt(k + 1) - 0.61 - z : 1.135;
    return K.join([K.box(5.1, 1.6, 2.2, 0.05), K.at(FRONT + 2.75 - HINGE, -1.1, 0)], [K.box(10.1, 1.6, r - l - 0.06, 0.05), K.at(FRONT + 5.25 + 4.95 - HINGE, -1.1, (l + r) / 2)]);
  }])),
  lever: K => K.join([K.box(26.6, 1.65, 1.08, 0.14), K.at(-104.6, 73, 0)], [K.box(2.2, 0.25, 1.08, 0.06), K.at(-92.5, 73.9, 0)]),
  black: K => K.join([taper(K.box(9.6, 2.5, 1.14, 0.2), 0.84, 0.75), K.at(-127.5 + 4.8 - HINGE, 0.02, 0)]),
  head: K => K.join([K.lathe([[0.001, 0], [0.42, 0.05], [0.95, 0.7], [1.28, 1.7], [1.15, 2.6], [0.62, 3.3], [0.001, 3.55]], 14), K.mul(K.at(12.7, 1.1, 0), K.size(1, 1, 0.42))]),
  shank: K => K.join([K.box(13.4, 0.5, 0.52, 0.1), K.at(6.3, 0.45, 0)], [K.box(1.1, 1.6, 0.62, 0.12), K.at(12.7, 0.9, 0)], [K.box(1.6, 0.9, 0.9, 0.12), K.at(0.4, 0.3, 0)]),
  damper: K => K.join([K.box(1, 0.72, 0.7, 0.1), K.at(0, 0.92, 0)]), pad: K => K.join([K.box(1, 0.56, 0.96, 0.08), K.at(0, 0.28, 0)]),
  wire: K => K.join([K.lathe([[0.06, -5.5], [0.06, 0.6]], 5)]),
  rods: K => K.join(...PEDALS.map(([, z]) => [K.tube([[PEDAL_X + 2.5, 8, z], [PEDAL_X + 2.5, 61.8, z]], 0.4, 8)])), stays: K => K.join(...[-9, 9].map(z => [K.tube([[-101, 10, z], [-78, 61.8, z * 1.4]], 0.55, 8)])),
  cloth: K => K.box(0.5, 0.6, 123, 0.1), rest: K => K.join([K.box(24, 1, 124.4, 0.1), K.at(-119, 69.8, 0)], [K.box(1.2, 8, 3.4, 0.1), K.at(-117.6, 72, -63.1)], [K.box(1.2, 8, 3.4, 0.1), K.at(-117.6, 72, 63.1)], ...[-1, 1].map(s => [K.box(17, 9, 2.4, 0.2), K.at(-126.2, 69.6, s * 62.3)])),
  hollow: K => K.join([K.box(38, 0.8, 146, 0.1), K.at(-88, 71, 0)]), rail: K => K.join([rail([[belly(-73) + 1.4, -73], [belly(73) + 1.4, 73]], 1.4, BOARD - 17, BOARD - 0.2)], [K.box(5, 2.2, 122, 0.2), K.at(-95, OVER - 9.6, 0)]),
  // ---- iron: the plate over the pins as far as the strings begin, the bars, the bar the treble goes under, a stud for every key below it
  web: K => { const m = { v: [], i: [] }, n = 72; for (let i = 0; i <= n; ++i) { const z = -73 + 146 * i / n, x = Math.min(agraffe(z, 0.9), STRIKE - 1.4); /* (clear of the hammers) */ for (const [p, y, N] of [[-114, 87, [0, 1, 0]], [x, 87, [0, 1, 0]], [x, 87, [1, 0, 0]], [x, 85.6, [1, 0, 0]]]) m.v.push(p, y, z, ...N, p / 40, z / 40); if (i) for (const e of [0, 2]) { const b = (i - 1) * 4 + e; m.i.push(b, b + 4, b + 1, b + 1, b + 4, b + 5); } } return m; },
  bars: K => K.join(...BARS.map(b => [rail(b.line, b.k === 40 ? 0.85 : 0.95, u => { const [x, z] = b.line[Math.round(u * 48)]; return STRINGS.some(s => Math.hypot(s.x1 + 0.9 - x, s.z1 - z) < 3.4) ? OVER + 0.2 : BOARD + 1.6; }, u => (b.k === 40 ? OVER + 0.3 : OVER + 0.6 + 2 * Math.sin(Math.PI * clamp(u * 1.15, 0, 1)))) ]), [rail([...LONG.slice(74 - 41).map(s => [s.x0 - 0.45, s.z0]), [STRINGS.at(-1).x0 - 0.45, 66]], 0.5, OVER + 0.1, OVER + 1.9)]),
  holds: K => K.join(...all.filter(k => k < 74).map(k => { const up = k < 41 ? 1.05 : 0.15; return [K.lathe([[0.55, 0], [0.55, 1.4 + up], [0.42, 2.5 + up], [0.001, 2.5 + up]], 8), K.at(front(k).x0, 87, front(k).z0)]; })),
  pins: K => K.join(...each((k, s) => { const [x, z] = pinAt(k, s); return [K.lathe([[0.33, 0], [0.33, 2.3], [0.24, 2.35], [0.24, 2.9], [0.001, 2.9]], 7), K.at(x, 86.9, z)]; })),
  // (what the strings are hitched to, behind the bridges: iron, clear of the board)
  apron: K => K.join(...[[LONG, 86.7], [SHORT, 88.8]].map(([l, y]) => {
    const m = { v: [], i: [] }, e = over(l, 0), at = (i, off) => { const s = l[clamp(i - 1, 0, l.length - 1)], d = lies(s); return [e[i][0] + Math.cos(d) * off(s.k), e[i][1] + Math.sin(d) * off(s.k)]; };
    e.forEach((_, i) => { const a = at(i, () => 2.9), b = at(i, k => tail(k, 1) + 1.6); for (const [p, h, n] of [[a, y, [0, 1, 0]], [b, y, [0, 1, 0]], [a, y, [-1, 0, 0]], [a, y - 1, [-1, 0, 0]], [b, y, [1, 0, 0]], [b, y - 1, [1, 0, 0]]]) m.v.push(p[0], h, p[1], ...n, p[0] / 40, p[1] / 40); if (i) for (const f of [0, 2, 4]) { const c = (i - 1) * 6 + f; m.i.push(...(f === 2 ? [c, c + 1, c + 6, c + 6, c + 1, c + 7] : [c, c + 6, c + 1, c + 1, c + 6, c + 7])); } }); return [m];
  })),
  hitch: K => K.join(...each((k, s, off) => { const q = string(k), e = tail(k, s), d = lies(q); return [K.lathe([[0.13, 0], [0.13, 1.7], [0.001, 1.8]], 6), K.at(q.x1 + Math.cos(d) * e, (k < 41 ? 88.6 : 86.4), q.z1 + Math.sin(d) * e + off)]; })),
  // ---- the bridges, of maple with a dark cap, and the pins that hold the strings on them
  bridges: K => K.join([rail(over(LONG, 0.9), 1.5, BOARD - 0.2, OVER - 0.55)], [rail(over(SHORT, 1.1), 1.8, BOARD - 0.2, 90.9)]), caps: K => K.join([rail(over(LONG, 0.9), 1.42, OVER - 0.6, OVER - 0.05)], [rail(over(SHORT, 1.1), 1.7, 90.8, 91.53)]),
  studs: K => K.join(...each((k, s, off) => { const q = string(k), one = K.lathe([[0.09, 0], [0.09, 0.75], [0.001, 0.8]], 5); return [K.join([one, K.at(0, 0, 0.13 + thick(k) / 4)], [one, K.at(2, 0, Math.tan(lies(q)) * 2 - 0.13 - thick(k) / 4)]), K.at(q.x1 + 0.1, high(k, 1) - 0.35, q.z1 + off)]; })),
  // ---- the strings: near, every one as thick as it is; farther off one line for each key; and from right across the room every third
  ...Object.fromEntries([['copper', k => wound(k) > 0], ['steel', k => !wound(k)]].flatMap(([name, mine]) => [
    // (copper is wound on what sounds and no farther: a steel core goes on from there to its pins)
    [name, K => K.join(...each((k, s, off) => {
      const q = string(k), d = lies(q), e = tail(k, s), [px, pz] = pinAt(k, s), bass = wound(k) > 0; if (name === 'copper' && !bass) return null;
      const on = a => [q.x0 + (q.x1 - q.x0) * a, high(k, a), q.z0 + (q.z1 - q.z0) * a + off], u = 1.5 / (q.x1 - q.x0); if (name === 'copper') return [K.tube([on(u), on(1 - u)], thick(k) / 2, 6)];
      return [K.tube([[px, 88.4, pz], on(0), on(1), [q.x1 + 2.1 * Math.cos(d), high(k, 1), q.z1 + 2.1 * Math.sin(d) + off], [q.x1 + Math.cos(d) * e, k < 41 ? 89.9 : 87.8, q.z1 + Math.sin(d) * e + off]], bass ? 0.06 : thick(k) / 2, 5)];
    }))],
    [name + 'One', K => K.join(...all.filter(k => name === 'steel' || mine(k)).map(k => {
      const q = string(k), d = lies(q); if (name === 'copper') return [K.tube([place(k, 0.01), place(k, 0.99)], 0.17, 4)];
      return [K.tube([[q.x0 - 4, 88.4, q.z0], [q.x0, high(k, 0), q.z0], [q.x1, high(k, 1), q.z1], [q.x1 + Math.cos(d) * 6, high(k, 1) - 1.4, q.z1 + Math.sin(d) * 6]], 0.1, 4)];
    }))],
    [name + 'Few', K => K.join(...all.filter(k => mine(k) && k % 3 === (name === 'copper' ? 0 : 1)).map(k => { const q = string(k); return [K.tube([[q.x0 - 3, 88.6, q.z0], [q.x0, high(k, 0), q.z0], [q.x1, high(k, 1), q.z1]], wound(k) ? 0.3 : 0.2, 4)]; }))],
  ])),
};

/** @type {TablePlayMapSpec} */
const PIANO_PLAY = {
  kind: 'keys', player: 'keys', axis: 'z', manuals: 1, wide: 2.35, range: [LOW, LOW + KEYS - 1],
  front: [-1, 0, 0], up: [0, 1, 0],
  items: all.map(k => isBlack(k)
    ? [k, (BACK - 127.4) / 2, LAP + 1.2, keyAt(k), BACK - (-127.4), 1.6, 1.32, 1, 0]
    : [k, (FRONT + BACK) / 2, LAP, keyAt(k), BACK - FRONT, 1.4, 2.35, 0, 0]),
};

const visibleKeys = new Map();
/** @param {number} slot @param {[number, number] | null} range */
const setVisibleKeys = (slot, range) => { if (!range) visibleKeys.delete(slot); else visibleKeys.set(slot, [clamp(Math.floor(range[0]), LOW, LOW + KEYS - 1), clamp(Math.ceil(range[1]), LOW, LOW + KEYS - 1)]); };
S88TableLook('piano', {
  play: PIANO_PLAY,
  setVisibleKeys,
  ends: { in: [[-20, 84, -78]], out: [[136.5, 84, -30]] },
  sits: true, view: [-0.62, 0.44], // (one sits before the keys; but at first it is seen from the treble, a little to the right, where the lid opens)
  LOW, KEYS, OVER, STRINGS, BARS, long, strings, wound, thick, place, keyAt, isBlack, struck, inside, bend, LAID: OBJECTS, bay, LAST_DAMPER, model: 'case.bin', take: b => { case_ = b ? read(b) : {}; },
  /** a string's place across the room, for what still asks for one number: where it lies at the hammers */ across: k => place(k, struck(k))[2],
  /** where a finger goes: a key [along, high, across]; a pedal; the lid's edge */
  spot(what, k, set = {}) {
    if (what === 'pedal') { const p = PEDALS.find(q => q[0] === k); return [PEDAL_X - 10.5, 7.6, p[1]]; }
    if (what === 'lid') { const n = lidAt(set.LID ?? 66.7); return n === 3 ? [HOLD[0], EDGE[1] + 0.8, EDGE[0]] : onLid(HOLD[0], HOLD[1] - EDGE[0], LID[n]); }
    if (what === 'string') return place(k, set.along ?? 0.3);
    return window.S88TablePlayMap ? window.S88TablePlayMap.spot(PIANO_PLAY, what, k) : [isBlack(k) ? -123 : FRONT + 3, LAP + (isBlack(k) ? 1.2 : 0), keyAt(k)];
  },
  /** its outermost places, with the lid as it is */
  hull(value) {
    const n = lidAt(value('LID')), pts = [[-137, 0, -72], [-137, 0, 72], [118, 0, -40]]; for (const y of [64, 101]) for (const [x, z] of [[-137, -78], [-137, 78], [-60, 78], [100, -78], [137, -45], [128, -6], [60, 17]]) pts.push([x, y, z]);
    if (n === 1 || n === 2) for (const [x, z] of [[-86, 78], [-55, 75], [0, 32], [60, 17]]) pts.push(onLid(x, z - EDGE[0], LID[n])); return pts;
  },
  /** where a second look is to look, over the keys around z: at the hammers, dampers and strings that belong to them. null when the lid is shut */
  works(value, z) { if (lidAt(value('LID')) === 0) return null; const k = clamp(62 + (z - keyAt(62)) / 1.371, LOW + 3, LOW + KEYS - 4); let off = 0; for (let i = -3; i <= 3; ++i) { const n = Math.round(k) + i; if (n >= LOW && n < LOW + KEYS) off += (place(n, struck(n))[2] - keyAt(n)) / 7; } return { at: [STRIKE + 1.2, high(k, 0.1) - 1.5, z + off], pitch: 0.86 }; },
  /** what to look at to have a part of it close: { pts: [[x, high, z]], pitch }. wide: how many centimetres fit */
  close(what, at, wide) {
    const w = wide / 2, mid = (z, most) => clamp(z, -most + Math.min(w, most), most - Math.min(w, most));
    if (what === 'keys') { const z = mid(at, 62); return { pts: [[-135, LAP, z - w], [-135, LAP, z + w], [-120, LAP, z - w], [-120, LAP, z + w], [-115, 81.5, z]], pitch: 0.95 }; }
    if (what === 'pedals') return { pts: [[-120, 0, -w], [-120, 0, w], [-100, 26, -w], [-100, 26, w]], pitch: 0.3 };
    const z = mid(at[1], 70), x = clamp(at[0], -96 + w * 0.6, 100); return { pts: [[x - w * 0.6, OVER, z - w], [x - w * 0.6, OVER, z + w], [x + w * 0.6, OVER, z - w], [x + w * 0.6, OVER, z + w]], pitch: 1.12 };
  },
  shapes(K) {
    const at = K.at, M = K.mul, hex = (r, y0, y1) => K.lathe([[0.001, y0], [r, y0], [r, y1], [r * 0.86, y1 + 0.12], [0.001, y1 + 0.12]], 6);
    const link = K.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * K.TAU; return [0, Math.sin(a) * 0.34, Math.cos(a) * 0.52]; }), 0.12, 6);
    return {
      belly: K.sheet((u, v) => [u, 0, (v - 0.5) * 2 * Math.abs(Math.sin(Math.PI * u)) * 0.999 + (v - 0.5) * 0.02], 20, 2, 0.02),
      grip: K.join([K.tube([[-13, 0, 0], [13, 0, 0]], 0.95, 12)], [K.box(1.4, 1.6, 2.4, 0.3), at(-10, 0.1, -1)], [K.box(1.4, 1.6, 2.4, 0.3), at(10, 0.1, -1)]), knuckle: K.join([K.tube([[-3.6, 0, 0], [3.6, 0, 0]], 0.8, 12)]),
      // what one lays on the strings, each about the place where it touches them
      bolt: K.join([hex(0.72, 1.3, 1.95)], [K.lathe([[0.001, -1.8], [0.24, -1.8], [0.3, -1.6], ...Array.from({ length: 22 }, (_, i) => [i % 2 ? 0.3 : 0.24, -1.5 + i * 0.13]), [0.3, 1.4]], 12)]),
      screw: K.join([K.lathe([[0.16, 1.3], [0.3, 1.45], [0.62, 1.75], [0.62, 1.86], [0.1, 1.86], [0.001, 1.74]], 20)], [K.lathe([[0.001, -1.9], ...Array.from({ length: 26 }, (_, i) => [i % 2 ? 0.2 : 0.14, -1.7 + i * 0.12])], 10)]), nut: K.lathe([[0.22, 0], [0.5, 0], [0.5, 0.42], [0.22, 0.42], [0.22, 0]], 6),
      eraser: K.join([K.box(2.4, 2.6, 0.95, 0.22), at(0, 0.5, 0)]), sleeve: K.join([K.box(1.5, 1.7, 1.04, 0.12), at(0, 1.1, 0)]),
      felt: K.sheet((u, v) => [(v - 0.5) * 2.4, 0.12 + 0.26 * Math.cos((u - 0.5) * 5 * 2 * Math.PI), (u - 0.5) * 7.4], 60, 3, 0.34),
      coin: K.lathe([[0.001, 0], [1.1, 0], [1.18, 0.04], [1.18, 0.17], [1.1, 0.21], [1, 0.21], [0.96, 0.17], [0.001, 0.17]], 40),
      paper: K.sheet((u, v) => [(v - 0.5) * 4.6, 0.05 + 0.55 * Math.pow(Math.abs(u - 0.5) * 2, 3) + 0.12 * Math.sin(v * 5) * (u - 0.5), (u - 0.5) * 6.2], 20, 10, 0.05),
      chain: K.join(...Array.from({ length: 9 }, (_, i) => [link, M(at(Math.sin(i * 1.1) * 0.35, 0.18, (i - 4) * 0.72), M(K.turn(Math.sin(i * 1.7) * 0.5), K.tip(i % 2 ? 1.32 : 0.2)))])),
      ball: K.lathe(Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 20; return [Math.max(0.0005, Math.cos(a) * 1.95), 1.95 + Math.sin(a) * 1.95]; }), 32),
    };
  },
  /** what is made when it is first drawn. 'wait': the case is on its way */
  more(K, name) { return window.S88PianoLife.more(K, name, n => (more[n] ? more[n](K) : case_ ? case_[n] || null : 'wait')); },
  /** one of the things that lie, at 0 0 0 or standing so. All that a hand can take is blue */
  put(P, what, o) {
    const B = 'blue';
    P.in(o, () => {
      if (what === 'bolt') P.part('bolt', 'enamel', B); else if (what === 'screw') { P.part('screw', 'enamel', B); P.part('nut', 'brass', null, { y: 0.25 + (o.jump || 0) }); }
      else if (what === 'eraser') { P.part('eraser', 'rubber', 'cream'); P.part('sleeve', 'paper', B); } else if (what === 'felt') P.part('felt', 'felt', B);
      else if (what === 'coin') P.part('coin', 'enamel', B); else if (what === 'paper') P.part('paper', 'paper', [0.20, 0.32, 0.58]); else if (what === 'chain') P.part('chain', 'enamel', B); else P.part('ball', 'enamel', B);
    });
  },
  parts: () => [36, 48, 60, 72, 84, 96].map(k => ({ part: 'HAMMERS', at: [STRIKE, high(k, struck(k)) - 4, place(k, struck(k))[2]], r: 46 })),
  draw(P, t) { window.S88PianoLife.stand(this, P, t); }, // (on the legs it has: ui/table/piano-life.js)
  body(P, t, life) {
    if (!('more' in t) || !('key' in life)) return;
    const q = t.keep;
    /** @param {string} k @param {number} to @param {number} rate */
    const ease = (k, to, rate) => { const was = Number(q[k] ?? to); return (q[k] = was + (to - was) * Math.min(1, t.dt * rate)); };
    const px = t.px ?? 8, near = px > 6.5, mid = px > 2.4; // (px: how many pixels a centimetre of it is)
    const split = t.detached?.(9);
    if (split) {
      P.cut('tail', 8);
      if (!t.detached?.(10)) P.part('case-lyre', 'blackLacquer');
    } else {
      P.part('case', 'blackLacquer'); P.part('brass', 'brassLacquered'); P.part('inside', 'maplePly', [0.36, 0.185, 0.082], { how: [60, 60, 1] }); P.part('board', 'spruce', null, { how: [0.665] }); P.part('plate', 'castIron'); P.part('fall', 'blackLacquer');
      P.part('web', 'castIron'); P.part('bars', 'castIron'); P.part('apron', 'castIron'); P.part('bridges', 'maple', null, { how: [8, 5, 1] }); P.part('caps', 'maple', [0.05, 0.043, 0.038], { how: [8, 3, 1] }); P.part('hollow', 'dark', [0.02, 0.018, 0.016]); P.part('rail', 'spruce', [0.42, 0.26, 0.12]); P.part('rest', 'blackLacquer');
      P.part('cloth', 'redFelt', null, { x: BACK + 0.2, y: LAP + 0.4 });
      if (mid) P.part('pins', 'springSteel');
      if (near) { P.part('holds', 'brass'); P.part('hitch', 'castIron'); P.part('studs', 'springSteel'); }
      const which = near ? '' : mid ? 'One' : 'Few'; P.part('copper' + which, 'copper', near ? null : [0.52, 0.235, 0.12]); P.part('steel' + which, 'springSteel');
    }
    if (!t.detached?.(10)) { P.part('rods', 'brass'); P.part('stays', 'blackLacquer'); }
    const foot = [0, 1, 2].map(i => ease('foot' + i, t.more(KEYS + 12 + i) / 255, 24)), over_ = foot[0] * 0.28; // (the soft pedal moves keys and hammers to the right)
    const ACTION = KEYS + 26 + 2 * KEYS; // (PreparedPiano.h: how far down each key is, and how high its damper stands)
    const cover = t.made('HAMMERS');
    const rawVis = ('visibleKeys' in t && t.visibleKeys) || ('slot' in t && typeof t.slot === 'number' ? visibleKeys.get(t.slot) : null);
    const vis = Array.isArray(rawVis) && typeof rawVis[0] === 'number' && typeof rawVis[1] === 'number' ? rawVis : null;
    const iLo = vis ? clamp(Math.floor(vis[0]) - LOW, 0, KEYS - 1) : 0;
    const iHi = vis ? clamp(Math.ceil(vis[1]) - LOW, 0, KEYS - 1) : KEYS - 1;
    for (let i = iLo; i <= iHi; ++i) {
      const k = LOW+i, bad = life.key(k), swing = t.more(i)&63, s = STRINGS[i], part = action[i];
      if (!part || !s) continue;
      const act = t.more(ACTION+i) || 0;
      const dip = bad.off ? 0 : t.action?.down[k] ? 1 : ease(part.down,(act&15)/15,40);
      const wide_ = ease(part.swing,swing/63,swing/63 > (Number(q[part.swing]) || 0) ? 40 : 14);
      if (!bad.off) {
        part.key.z = part.z+over_;
        part.key.tip = dip*.041;
        joint(P,part.name,part.dark?'ebony':'ivorySubstitute',null,part.key);
        if (mid && !part.dark) joint(P,part.under,'spruce',null,part.key,part.wood);
      }
      // The hammer meets the string for one frame, then is caught below it.
      const hit = t.more(KEYS+15+(i>>3)) >> (i&7) & 1;
      const met = q[part.hit] !== undefined && q[part.hit] !== hit;
      q[part.hit] = hit;
      if (mid && (near || !('shut' in t && t.shut)) && bad.hammer) {
        const rise = met ? 1 : .67*(act&15)/15, was = Number(q[part.rise]) || 0;
        const height = q[part.rise] = was+(rise-was)*(met?1:Math.min(1,t.dt*28));
        part.hammer.z = part.hammerZ+over_;
        part.hammer.tip = -.37*(1-height);
        const felt = bad.bare<=.6 && cover==='hammerFelt';
        part.head.how = felt ? part.felt : null;
        const wear = felt && bad.bare;
        joint(P,'head',bad.bare>.6?'maple':cover,wear ? [.66-.24*wear,.605-.36*wear,.485-.38*wear] : null,part.hammer,part.head);
        joint(P,'shank','maple',null,part.hammer,part.shank);
      }
      if (k<=LAST_DAMPER && bad.damper) {
        part.damper.y = part.damperY+ease(part.lift,(act>>4)/15,40)*.7;
        joint(P,'damper','blackLacquer',null,part.damper,part.block);
        if (near) {
          joint(P,'pad','damperFelt',null,part.damper,part.pad);
          joint(P,'wire','springSteel',null,part.damper,part.wire);
        }
      }
      if (wide_ < 0.012) continue; const w = Math.max(0.24 * Math.pow(wide_, 0.6), 1.7 / px * Math.min(1, wide_ * 6)), n = near ? strings(k) : 1, fine = thick(k);
      for (let j = 0; j < n; ++j) if (!(near && bad.went >> j & 1)) P.part('belly', 'string', wound(k) ? 'copper' : 'steel', { x: s.x0, y: high(k, 0.5) + 0.05 + j * 0.01, z: s.z0 + (j - (n - 1) / 2) * beside(k), turn: lies(s), size: [s.L, 1, w], glow: 0.2 + 0.8 * Math.min(1, wide_ * 1.6), how: [Math.min(1, fine / w)] });
    }
    life.rest(px);
    const loft = i => t.more(KEYS + i) / 20;
    t.lies.forEach(([what, k, a], i) => { const h = ease('o' + i, loft(i), 30), free = what === 'coin' || what === 'paper' || what === 'chain' || what === 'ball', [x, y, z] = place(k, a / 100); this.put(P, what, { x, y: y + 0.06 + (free ? Math.min(3, h) : 0), z: z + (what === 'bolt' || what === 'screw' ? beside(k) / 2 : 0), turn: what === 'coin' ? 0.4 : what === 'bolt' ? k : 0, roll: free ? Math.min(0.12, h * 0.1) : what === 'eraser' ? 0.05 : 0.03, jump: Math.min(1, h) }); });

    // ---- the lid. Follows the lever while it is dragged (0 shut, 1 half, 2 open, 3 off); one that is thrown is fixed as it fell
    const fixed = t.flight && t.more(ACTION + KEYS + 11 + 4 * (4 + 7 * 6));
    const lv = clamp(t.at('LID') / 100 * 3, 0, 3), n = fixed ? (fixed === 255 ? 3 : fixed === 1 ? 0 : fixed < 106 ? 1 : 2) : lidAt(t.at('LID'));
    const open = lv <= 1 ? LID[0] + (LID[1] - LID[0]) * lv : lv <= 2 ? LID[1] + (LID[2] - LID[1]) * (lv - 1) : LID[2];
    const a = fixed && n !== 3 ? (fixed - 1) / 250 : ease('lid', open, 14);
    const leaf = ease('leaf', fixed ? +(n !== 0) : clamp(lv * 2.2, 0, 1), 12), away = ease('away', fixed ? +(n === 3) : Math.max(0, lv - 2), 12);
    P.part('shelf', 'blackLacquer'); if (n !== 0 || a > 0.05) { // (the shelf of the music desk, with one of each thing on it)
      OBJECTS.forEach((what, i) => { const [x, z] = bay(i), lie = what === 'bolt' || what === 'screw'; this.put(P, what, { x, z, y: SHELF[1] + (what === 'eraser' ? 0.8 : lie ? 0.7 : 0.12), turn: what === 'felt' || what === 'paper' ? 0 : 0.5 + i * 0.7, roll: lie ? Math.PI / 2 : 0, jump: 0 }); });
    }
    const less = t.told[12] || 0, lidless = less & 0x3ffff, leafless = less >> 18;
    if (away < 0.97 && (lidless !== 0x3ffff || leafless !== 31)) P.in({ y: EDGE[1] + away * 60, z: EDGE[0] - away * 40, roll: -a }, () => {
      const eye = t.eye || [0, 0, 300], seen = Math.cos(a) * (eye[1] - EDGE[1]) - Math.sin(a) * (eye[2] - EDGE[0]) > 0 && n !== 0 && px > 3.6, m = seen || away > 0.03 ? 'glass' : 'blackLacquer', c = seen ? [0.16, 0.17, 0.19] : null;
      if (lidless) P.cut('lid', ~lidless, { material: m, colour: c }); else P.part('lid', m, c);
      window.S88PianoLife.marks(P, t, 0, ~lidless);
      if (leafless !== 31) P.in({ x: LEAF, y: 2.1 + 0.1 * leaf, tip: -Math.PI * leaf }, () => {
        if (!leafless) P.part('leaf', m, c);
        P.in({ x: -LEAF, y: -2.1 }, () => {
          if (leafless) P.cut('leaf', ~leafless, { material: m, colour: c });
          window.S88PianoLife.marks(P, t, 1, ~leafless);
        });
      });
      if (away < 0.03 && !(lidless & 4)) P.part('grip', 'enamel', 'blue', { x: HOLD[0], y: 0.8, z: HOLD[1] - EDGE[0] + 1.2, turn: -0.27 });
    });
    if (!fixed && !lidless && (n === 1 || n === 2)) { const l = (PROP[1] - EDGE[0]) * Math.sin(a); if (l > 6) P.part('prop', 'blackLacquer', null, { x: PROP[0], y: 99.4, z: PROP[1], roll: -a, size: [1.1, l / 69.2, 1.1] }); }
    if (n === 3) [-60, 0, 70].forEach(x => P.part('knuckle', 'enamel', 'blue', { x: x + (x === 0 ? HOLD[0] : 0), y: EDGE[1] + 0.8, z: EDGE[0] - 0.4 })); else P.part('hinge', 'brass', null, { y: 0 });
    if (!t.detached?.(10)) PEDALS.forEach(([, z], i) => P.part('pedal', 'enamel', 'blue', { x: PEDAL_X, y: 7, z, tip: foot[i] * 0.17 }));
  },
  surfaces(form) {
    if (form === 'tail') {
      // The soundboard goes with the casting as the bent rim peels away.
      const fixed = [-57, 77, 0, 160, 30, 155];
      return ['case-open', 'inside', 'board', 'plate', 'bars', 'web', 'apron', 'steelFew', 'copperFew'].map((name, i) => ({
        name, fixed, ids: i < 2 ? [0, 1, 3] : [2, 3], axes: [0, 2], grain: 0, pitch: 5, cap: i < 3 ? 77 : 86,
        material: ['blackLacquer', 'maplePly', 'spruce'][i] || (i < 7 ? 'castIron' : i === 7 ? 'springSteel' : 'copper')
      }));
    }
    if (form === 'rim') return [{ name: 'case-rim', material: 'blackLacquer', axes: [0,1], grain: 0, cap: 'panel' }];
    if (form === 'lid' || form === 'leaf') return [{ name: form, material: 'blackLacquer', axes: [0,2], grain: 0,
      cap: 'panel', move: form === 'leaf' ? [LEAF, 2.1, 0] : null }];
    return [{ name: 'case-' + form, material: 'blackLacquer', ids: [1,2], axes: [1,0], grain: 1, cap: 'leg' },
      { name: 'brass-' + form, material: 'brassLacquered', ids: [0] }];
  },
  piece(P, b, t) {
    const has = i => b.parts >> i & 1;
    if (b.form === 'key' || b.form === 'black') {
      // The loose form gives the colour but no key number. Use the middle C notch.
      const at = { x: HINGE, y: LAP };
      if (b.form === 'black') P.part('black', 'ebony', null, at);
      else { P.part('w0', 'ivorySubstitute', null, at); P.part('u0', 'spruce', null, at); }
      P.part('lever', 'spruce');
    } else if (b.form === 'lyre') {
      if (has(0)) {
        P.part('case-lyre', 'blackLacquer');
        P.part('rods', 'brass');
        for (const [, z] of PEDALS) P.part('pedal', 'enamel', 'blue', { x: PEDAL_X, y: 7, z });
      }
      if (has(1)) P.part('stays', 'blackLacquer');
    } else if (b.form === 'hammer') {
      const at = { x: -93.3, y: 83.8 };
      if (has(0)) P.part('shank', 'maple', null, at);
      if (has(1)) P.part('head', t.made('HAMMERS'), null, at);
    } else {
      P.cut(b.form, b.parts);
      if (b.form === 'lid' || b.form === 'leaf') window.S88PianoLife.marks(P, t, b.form === 'lid' ? 0 : 1, b.parts);
      if (b.form === 'lid' && has(2)) P.part('grip', 'enamel', 'blue', { x: HOLD[0], y: 0.8, z: HOLD[1] - EDGE[0] + 1.2, turn: -0.27 });
    }
  },
  /** what is under a finger. up(h): where it is, h over the floor, as [x, z]; t.px: pixels to a centimetre there */
  touch(up_, t, only) {
    const up = window.S88PianoLife.level(t.slot, up_);
    const px = t.px || 8, aside = (t.at ? t.at('SOFT') || 0 : 0) * 0.0028 /* (the soft pedal has moved the keys) */, n = lidAt(t.at ? t.at('LID') : 66.7), slack = 20 / px, off = (p, h) => { const o = up(p[1]); return o ? Math.hypot(o[0] - p[0], (o[1] - p[2]) * (h || 1)) : 1e9; };
    const on = () => {
      if (n === 0) return null;
      for (const [list, h] of [[SHORT, 90.8], [LONG, OVER]]) { // (the bass lies over the tenor, and is met first)
        const s = up(h); if (!s) continue; let best = null, d = 1.1;
        for (const o of list) { const a = (s[0] - o.x0) / (o.x1 - o.x0); if (a < 0.01 || a > 1.01) continue; const w = Math.abs(s[1] - o.z0 - (o.z1 - o.z0) * a); if (w < d) { d = w; best = { is: 'string', key: o.k, near: o.k, along: a * 100, x: s[0], z: s[1] }; } }
        if (best) return best;
      }
      return null;
    };
    if (only === 'strings') return on();
    const hold = this.spot('lid', 0, { LID: n / 3 * 100 }); { const p = up(hold[1]); if (p && Math.abs(p[0] - hold[0]) < 13 + slack * 0.4 && Math.abs(p[1] - hold[2] - (n === 3 ? 0 : 3)) < Math.max(3, slack)) return { is: 'lid', now: n, h: hold[1] }; }
    if (n !== 0) {
      const roll = t.roll && window.S88PianoLife.paper(up); if (roll) return roll;
      let best = null, d = Math.max(2.4, Math.min(slack, 5)); t.lies.forEach(([, k, a], i) => { const l = off(place(k, a / 100)); if (l < d) { d = l; best = i; } }); if (best != null) return { is: 'lies', one: best };
      const b = up(SHELF[1]); if (b && Math.abs(b[0] - SHELF[0]) < 5.6 && Math.abs(b[1]) < 38) return { is: 'tray', what: OBJECTS[clamp(Math.floor((b[1] + 37.6) / 9.4), 0, BAYS - 1)] };
    }
    const f = up(8), wide = clamp(slack, 3.5, 12); if (f && f[0] > -137 && f[0] < PEDAL_X + 3 && Math.abs(f[1]) < 7 + wide) { const near = PEDALS.map(p => [Math.abs(f[1] - p[1]), p[0]]).sort((a, b) => a[0] - b[0])[0], under = up(66); if (!under || under[0] < -136.5 || Math.abs(under[1]) > 78) return { is: 'pedal', key: near[1] }; }
    const keyHit = window.S88TablePlayMap && window.S88TablePlayMap.touch(PIANO_PLAY, h => { const p = up(h); return p ? [p[0], p[1] - aside] : null; }, t, only);
    if (keyHit) return { ...keyHit, z: (keyHit.z ?? 0) + aside };
    const hit = on(); if (hit) return hit;
    const w = up(99); return w && inside(w[0], w[1]) ? { is: 'wood' } : null;
  },
});
})();
