// GLASS AND CAMERAS IN THE ROOM (docs/ROOM-PLAN.md, 2): what is worked out, with no picture. Where a camera stands and looks at a beat of
// the song, how far a wheel has turned by then, where an LFO of the song has taken a dial, what a colour of glass lets through, how a lens
// gathers the light and a prism parts it, and how the bits in a kaleidoscope lie. All of it is a function of the song and the beat alone,
// so a film is the same played, jumped to and exported. ui/room/optics-gl.js draws it, ui/room/optics-film.js makes films of it.
//
// A thing of glass, of which there may be many, says with put(P, item) in its look.js that light goes through it: an item is
//   { is: 'pane' | 'lens' | 'prism' | 'mirror' | 'screen', shape: one of SHAPES, x, y, z, turn, tip, roll, size, ... }
// WHAT BREAKING WILL ASK (for ui/table/throw.js, once its engine is in): a blow on a thing whose kind is in BREAKS comes with its place on
// the pane, its grams and its cm/s. shards(seed, at, hard) cuts the pane into flat pieces round that place, as [[x, y], ...] in cm, always
// the same for the same blow. The engine is to be given each as a thin convex plate of glass (2.5 g/cm3) and to give back where each lies;
// the song keeps the blow, not the pieces. Until then glass stands.
// Defines window.S88RoomOptics.
(function (root) {
'use strict';
const TAU = Math.PI * 2, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), fract = v => v - Math.floor(v), mix = (a, b, f) => a + (b - a) * f, soft = f => f * f * (3 - 2 * f);
const T = () => root.S88Tabletop, unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, sub = (a, b) => a.map((v, i) => v - b[i]);
/** chance that is always the same: 0..1 for a number and another */
const dice = (a, b = 0) => { let x = (Math.imul(a | 0, 7919) + Math.imul(b | 0, 104729) + 12345) >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16; return (x >>> 0) / 4294967296; };

// ======================================================================= glass
/** what 4 mm of each lets through, red green and blue, and how its face is worked, so that each is told from the others without its colour */
const GLASS = [
  { id: 'ruby', through: [0.78, 0.035, 0.045], face: 1 }, { id: 'amber', through: [0.96, 0.50, 0.05], face: 2 }, { id: 'green', through: [0.09, 0.62, 0.22], face: 3 }, { id: 'sea', through: [0.30, 0.80, 0.80], face: 4 },
  { id: 'cobalt', through: [0.045, 0.13, 0.86], face: 5 }, { id: 'violet', through: [0.44, 0.10, 0.70], face: 6 }, { id: 'rose', through: [0.93, 0.36, 0.44], face: 7 }, { id: 'smoke', through: [0.36, 0.35, 0.34], face: 0 }];
/** twice as thick lets through the square of it */
const through = (which, deep = 1) => GLASS[((which | 0) % GLASS.length + GLASS.length) % GLASS.length].through.map(v => Math.pow(v, deep));
/** panes that go by faster than this many a second are seen as one, as an eye does it, long before they could flash */
const OWN = ['camera', 'pane', 'panewheel', 'mirror', 'prism', 'lens', 'kaleidoscope', 'screen'], STEADY = 2.4, blend = (passes) => soft(clamp((Math.abs(passes) - STEADY * 0.5) / (STEADY * 0.5), 0, 1));

// ---------------------------------------------------------------- its shapes, each of size 1: a pane faces along z, or lies
const flat = list => { const m = { v: [], i: [] }; for (const [pts, n] of list) { const b = m.v.length / 8; for (const p of pts) m.v.push(...p, ...n, p[0] + 0.5, p[1] + 0.5); for (let k = 1; k + 1 < pts.length; ++k) m.i.push(b, b + k, b + k + 1); } return m; };
const SHAPES = {
  slab: () => flat([0, 1, 2].flatMap(a => [1, -1].map(side => { const u = (a + 1) % 3, w = (a + 2) % 3, n = [0, 0, 0]; n[a] = side; return [[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => { const q = [0, 0, 0]; q[a] = side / 2; q[u] = i / 2; q[w] = k / 2; return q; }), n]; }))),
  /** one of n parts of a disc, with a little between them */
  part(n) { const half = Math.PI / n - 0.022, N = 14, at_ = (i, r, y) => { const a = -half + 2 * half * i / N; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, list = [], r0 = 0.13; for (const y of [0.5, -0.5]) for (let i = 0; i < N; ++i) list.push([[at_(i, r0, y), at_(i, 1, y), at_(i + 1, 1, y), at_(i + 1, r0, y)], [0, y * 2, 0]]); for (let i = 0; i < N; ++i) { const a = -half + 2 * half * (i + 0.5) / N; list.push([[at_(i, 1, -0.5), at_(i + 1, 1, -0.5), at_(i + 1, 1, 0.5), at_(i, 1, 0.5)], [Math.cos(a), 0, Math.sin(a)]]); } for (const [i, k] of [[0, -1], [N, 1]]) { const a = k * half; list.push([[at_(i, r0, -0.5), at_(i, 1, -0.5), at_(i, 1, 0.5), at_(i, r0, 0.5)], [-Math.sin(a) * k, 0, Math.cos(a) * k]]); } return flat(list); },
  disc: (_, K) => K.lathe([[1, -0.5], [1, 0.5], [0.001, 0.5]], 64),
  /** fat in the middle: along z, so that a lens faces as a pane does. Its depth is a fifth of its width when its size is 1 1 1 */
  lens: (_, K) => { const N = 16, out = Array.from({ length: N + 1 }, (_q, i) => { const a = -Math.PI / 2 + Math.PI * i / N, r = Math.cos(a); return [Math.max(0.001, r), Math.sign(a) * (0.02 + 0.18 * (1 - r * r))]; }); return K.join([K.lathe(out, 72), K.roll(Math.PI / 2)]); },
  /** three equal sides, one unit long, its middle a unit from none of them: 0.5 to each */
  prism: () => { const c = [0, 1, 2].map(i => { const a = -Math.PI / 2 + i * TAU / 3; return [Math.sin(a), Math.cos(a)]; }), P3 = c.map(([y, z]) => [y, z]); const faces = [0, 1, 2].map(i => { const a = Math.PI / 2 + i * TAU / 3, n = [0, Math.sin(a), Math.cos(a)], on = P3.filter(([y, z]) => y * n[1] + z * n[2] > 0.2); return [[[-0.5, ...on[0]], [0.5, ...on[0]], [0.5, ...on[1]], [-0.5, ...on[1]]], n]; }); return flat([...faces, ...[1, -1].map(s => [P3.map(([y, z]) => [s / 2, y, z]), [s, 0, 0]])]); },
};
/** what is on this frame's picture, given by the looks, taken by optics-gl.js */
const items = [];
const put = (P, item) => {
  const K = root.S88TableStand.K; let M = P.M; const o = item;
  if (o.x || o.y || o.z) M = K.mul(M, K.at(o.x || 0, o.y || 0, o.z || 0)); if (o.turn) M = K.mul(M, K.turn(o.turn)); if (o.tip) M = K.mul(M, K.tip(o.tip)); if (o.roll) M = K.mul(M, K.roll(o.roll)); if (o.size != null) M = K.mul(M, K.size(...[].concat(o.size)));
  items.push({ ...o, M, slot: P.own.one });
};

// ======================================================================= a dial at a beat
/** an LFO of the song at a beat, -1..1 (0..1 if it only goes up), as if it had run since the song began */
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function lfo(L, beat, bpm) {
  const M = root.S88, beats = M._internal.LFO_DIV_BEATS[L.div || 0], hz = 0.02 * 2 ** (clamp(L.rate ?? 64, Math.min(0, L.rate ?? 64), 127) / 127 * 12), at = (L.div ? beat / beats : beat * 60 / bpm * hz) + (L.phase || 0) / 360, p = fract(at), n = Math.floor(at), held = k => dice(k, 77) * 2 - 1, s = L.shape | 0;
  const y = s === 6 ? held(n) : s === 7 ? mix(held(n - 1), held(n), soft(p)) : s === 12 ? mix(held(n - 1), held(n), L.glide > 0 ? clamp(p / (L.glide / 100), 0, 1) : 1) : M.lfoShapeAt(s, p || 0.0001, L) || 0;
  return (L.uni ? (y + 1) / 2 : y) * (L.depth ?? 100) / 100;
}
/** a lane as the engine reads it (Tabletop.cpp, laneAt) */
function lane(l, pos, before) {
  let i = 0; while (i < l.length && l[i] <= pos) i += 2; if (!i) return before; const a = l[i - 2], v = l[i - 1]; if (i >= l.length || l[i] - a > 1) return v; return v + (l[i + 1] - v) * (pos - a) / Math.max(1e-9, l[i] - a);
}
/** what is needed to say where all is at a place in the song: at(song) and then .value(t, id, pos16), .train(slot, pos16), .pose(...) */
function at(song) {
  const X = T(), k = song?.tracks?.findIndex(q => q.host?.id === 'tabletop') ?? -1; if (k < 0) return null;
  return from(X.state(song.tracks[k].host.state, X.loop?.(song)), { bpm: Number(song.bpm) || 120, lfos: song.tracks[k].patch?.lfo || [], sways: song.optics?.sways || [], routes: song.tracks[k].patch?.mod || [] });
}
function from(s, { bpm = 120, lfos = [], sways = [], routes = [] } = {}) {
  const X = T(), kind = t => X.kind(t.kind), trains = X.trains(s), thing = slot => X.at(s, slot), hands = s.things.filter(t => kind(t).main).slice(0, 8);
  const ways = t => sways.filter(q => q[0] === t.slot).concat(routes.flatMap(r => { const m = /^INSERT 1 P(\d)$/.exec(r.dst || ''), l = /^LFO ?(\d)$/.exec(String(root.S88?.MOD_SRCS?.[r.src] ?? r.src ?? '')); return m && l && hands[m[1] - 1] === t ? [[t.slot, kind(t).main, +l[1], r.amt]] : []; }));
  const moves = new Map(s.things.map(t => [t.slot, { lanes: (s.gestures || []).filter(g => g[0] === t.slot), ways: ways(t) }]));
  /** a dial, 0..100, with all that moves it. pos: sixteenths from the song's beginning, null: nothing plays */
  const raw = (t, id, pos, own) => {
    let v = own ?? X.value(t, id); const m = pos == null ? null : moves.get(t.slot); if (!m) return v;
    for (const g of m.lanes) if (g[1] === id) v = lane(g[2], pos, v);
    for (const [, key, n, amount] of m.ways) if (key === id && lfos[n - 1]) v = clamp(v + lfo(lfos[n - 1], pos / 4, bpm) * amount, 0, 100);
    return v;
  };
  const value = (t, id, pos, own) => X.meant(X.dial(kind(t), id), raw(t, id, pos, own));
  /** where the first wheel of a train is, in steps of its rim, and how many a second (Mainspring.h) */
  const drive = (t, pos) => {
    if (t.kind !== 'mainspring' || pos == null) return [0, 0]; const clock = value(t, 'CLOCK', pos), hand = value(t, 'HAND', pos), late = value(t, 'BEAT', pos) / 100, speed = clock === 1 ? value(t, 'SPEED', pos) : clock === 0 ? bpm : 0, p = pos * speed / bpm;
    const n = Math.floor(p * 0.5), u = p * 0.5 - n; return [2 * (n + (u < late ? u / late * 0.5 : 0.5 + (u - late) / (1 - late) * 0.5)) + hand, speed / 15];
  };
  /** how often a wheel of a train has gone round, and goes a second */
  const turned = (slot, pos) => { const q = trains[slot], t = thing(slot); if (!q || !t) return [0, 0]; const [a, v] = drive(thing(q.root), pos), n = q.sign * q.ratio / X.steps(t); return [a * n, v * n]; };
  const spot = (t, p) => { const a = t.turn * Math.PI / 180, c = Math.cos(a), z = Math.sin(a); return [t.x + p[0] * c - p[2] * z, t.y + p[0] * z + p[2] * c, p[1]]; };
  /** the middle of a thing, [x, y, how high]: what is looked at */
  const middle = t => (X.dial(kind(t), 'HIGH')?.unit && OWN.includes(t.kind) ? spot(t, [0, value(t, 'HIGH', null), 0]) : [t.x, t.y, kind(t).size[2] * 0.55]);
  const aimed = (t, pos) => { const n = Math.round(value(t, 'AIM', pos)) - 1, o = n >= 0 && n !== t.slot ? thing(n) : null; return o; };
  /** where a camera or a kaleidoscope is and what it looks at, at once */
  const now = (t, pos) => {
    const high = value(t, 'HIGH', pos); let eye, face = t.turn * Math.PI / 180;
    if (t.kind === 'camera') { const boom = value(t, 'BOOM', pos), a = face + (value(t, 'ROUND', pos) * Math.PI / 180) + turned(t.slot, pos)[0] * TAU / value(t, 'GEARED', pos); eye = [t.x + Math.cos(a) * boom, t.y + Math.sin(a) * boom, high]; }
    else eye = [t.x, t.y, high];
    const o = aimed(t, pos), to = o ? middle(o) : [t.x + Math.cos(face) * 60, t.y + Math.sin(face) * 60, high * 0.7]; return { eye, to, on: o };
  };
  const still = t => { const m = moves.get(t.slot); return !m.lanes.length && !m.ways.length && !(trains[t.slot] && trains[t.slot].root !== t.slot); };
  /** where it is and looks at a beat. What it looks at it follows as lazily as LAZY says: where its aim has been over the last while, less
   *  and less of it. That is asked of the song and not remembered, so a jump finds it the same */
  const pose = (t, pos) => {
    const q = now(t, pos), lazy = t.kind === 'camera' && pos != null ? value(t, 'LAZY', pos) : 0; let to = q.to;
    if (lazy > 0.05 && !still(t)) { const N = 24; let sum = 0; to = [0, 0, 0]; for (let i = 0; i < N; ++i) { const f = (i + 0.5) / N, w = Math.exp(-3 * f) * (1 - f), p = now(t, Math.max(0, pos - f * lazy * 3)).to; sum += w; to = to.map((v, j) => v + p[j] * w); } to = to.map(v => v / sum); }
    const far = Math.max(1, Math.hypot(...sub(to, q.eye))), d = unit(sub(to, q.eye));
    if (t.kind === 'camera') { const pan = value(t, 'PAN', pos) * Math.PI / 180, tilt = value(t, 'TILT', pos) * Math.PI / 180, yaw = Math.atan2(d[1], d[0]) + pan, up = clamp(Math.asin(clamp(d[2], -1, 1)) + tilt, -1.5, 1.5); to = [q.eye[0] + Math.cos(yaw) * Math.cos(up) * far, q.eye[1] + Math.sin(yaw) * Math.cos(up) * far, q.eye[2] + Math.sin(up) * far]; }
    return { eye: q.eye, to, far, on: q.on };
  };
  /** how far a lens of so many millimetres sees up and down */
  const lens = mm => 2 * Math.atan(12 / mm);
  /** which films there are: every camera, and every kaleidoscope by itself */
  const films = () => s.things.filter(t => t.kind === 'camera' || t.kind === 'kaleidoscope');
  /** what a screen shows: the camera it is told, or the first there is */
  const shows = (t, pos) => { const n = Math.round(value(t, 'SHOWS', pos)) - 1, l = films(); return (l.find(q => q.slot === n) || l[0])?.slot ?? -1; };
  /** what the engine would tell of it all, for ui/table/stand.js: only what the song alone can say, its wheels */
  const told = pos => ({ exact: true, pos: pos || 0, loose: [], things: Array.from({ length: Math.max(0, ...s.things.map(t => t.slot + 1)) }, (_, i) => { const t = thing(i), d = t && kind(t).gear ? drive(t, pos) : [0, 0]; return [0, 0, 0, d[0], d[1] || 0.01]; }) }); // (never quite still: with a long step after it every wheel is then set where it is, and not led there)
  return { state: s, bpm, value, raw, turned, pose, middle, aimed, lens, films, shows, told, thing, spot, still };
}

// ======================================================================= light through a lens and a prism
/** the light of the lamp that a lens of radius R and focal length F gathers on what is `down` below it: how wide the spot is, and how bright.
 *  It is as much light as fell on the lens, less a tenth; and no brighter than 14 times, for the lamp itself is not a point */
const gather = (R, F, down) => { const r = Math.max(R * Math.abs(1 - down / F), R / 3.9), light = 0.9 * (R / r) ** 2; return { r, light: Math.min(14, light) }; };
const cauchy = nm => 0.0130 * ((1 / (nm / 1000) ** 2) - 1 / 0.5893 ** 2); // (a heavy flint: how much more it bends each colour than yellow)
/** a prism of three equal sides, its middle line along y, turned by `roll` about it: the way out, [across, up], of light that comes the way d
 *  ([across, up], the third part left alone). null: it does not get out */
function bends(d, roll, nm, spread = 1) {
  const n = 1.62 + cauchy(nm) * spread, faces = [0, 1, 2].map(i => { const a = roll + Math.PI / 2 + i * TAU / 3; return [Math.cos(a), Math.sin(a)]; }), dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const go = (v, face, eta) => { let c = -dot(v, face), m = face; if (c < 0) { c = -c; m = [-face[0], -face[1]]; } const k = 1 - eta * eta * (1 - c * c); return k < 0 ? null : unit([0, 1].map(i => eta * v[i] + (eta * c - Math.sqrt(k)) * m[i])); };
  const first = faces.reduce((a, b) => (dot(d, b) < dot(d, a) ? b : a)), inside = go(d, first, 1 / n); if (!inside) return null;
  const last = faces.filter(f => f !== first).reduce((a, b) => (dot(inside, b) > dot(inside, a) ? b : a)); return go(inside, last, n);
}
/** how a prism lies that bends the light least, and so parts it best, throwing it to the side `way` (1, -1) */
function least(d, way = 1) { let best = null; for (let i = 0; i < 240; ++i) { const roll = i / 240 * TAU / 3, o = bends(d, roll, 560); if (!o || o[1] > -0.05) continue; const by = d[0] * o[1] - d[1] * o[0]; if (by * way <= 0) continue; const a = Math.abs(Math.asin(clamp(by, -1, 1))); if (!best || a < best.a) best = { a, roll }; } return best ? best.roll : 0; }
/** a colour of light by its length, nm: as an eye sees it, all of them together white */
const colourOf = nm => { const g = (m, a, b) => Math.exp(-0.5 * ((nm - m) / (nm < m ? a : b)) ** 2); return [Math.max(0, g(605, 38, 42) + 0.28 * g(440, 18, 22)), g(545, 34, 38), g(452, 22, 32)]; };

// ======================================================================= the bits in a kaleidoscope
/** where the bits lie when the tube has been turned so many times: [[x, y, angle, size, sides, glass], ...], the tube's inside being 1.
 *  Each is carried up the wall as the tube turns, and slides back when it is too steep, one now and one then, never in a jump */
const bits = (n, turns, seed = 1) => Array.from({ length: n }, (_, i) => {
  const own = dice(seed, i * 5), often = 3 + Math.floor(dice(seed, i * 5 + 1) * 3), p = fract(turns * often + own), up = p < 0.72 ? p / 0.72 : 1 - soft((p - 0.72) / 0.28), lay = -Math.PI / 2 + (dice(seed, i * 5 + 2) - 0.5) * 2.3 + (up - 0.45) * 1.25 * Math.sign(turns || 1);
  const r = 0.12 + 0.72 * Math.sqrt(dice(seed, i * 5 + 3)); return [Math.cos(lay) * r, Math.sin(lay) * r * 0.9 + 0.22, dice(seed, i * 5 + 4) * TAU + turns * TAU + up * 1.4, 0.16 + 0.20 * dice(seed, i * 5 + 6), 3 + i % 3, i * 3 % 7];
});
/** a place seen down the tube, brought back between the mirrors: { x, y, times: how many mirrors it met, flips: a matrix for ways }.
 *  how: 2 (a wedge of half a turn over `points`), 3 (three equal ones), 4 (a square). The shader has the same (optics-gl.js, FOLD) */
function fold(x, y, how, points = 6) {
  let m = [1, 0, 0, 1], times = 0; const back = (nx, ny, off) => { const d = x * nx + y * ny - off; if (d <= 1e-9) return false; x -= 2 * d * nx; y -= 2 * d * ny; m = [m[0] - 2 * nx * (nx * m[0] + ny * m[2]), m[1] - 2 * nx * (nx * m[1] + ny * m[3]), m[2] - 2 * ny * (nx * m[0] + ny * m[2]), m[3] - 2 * ny * (nx * m[1] + ny * m[3])]; ++times; return true; };
  const h = Math.PI / points / 2, walls = how === 2 ? [[-Math.sin(h), Math.cos(h), 0], [-Math.sin(h), -Math.cos(h), 0]] : how === 3 ? [0, 1, 2].map(i => { const a = -Math.PI / 2 + i * TAU / 3; return [Math.cos(a), Math.sin(a), 0.5]; }) : [[1, 0, 0.7071], [-1, 0, 0.7071], [0, 1, 0.7071], [0, -1, 0.7071]];
  for (let i = 0; i < 24; ++i) { let any = false; for (const [a, b, o] of walls) any = back(a, b, o) || any; if (!any) break; }
  return { x, y, times, flips: m };
}

// ======================================================================= a pane in pieces
const BREAKS = ['pane', 'panewheel', 'mirror', 'lens', 'prism'];
/** a pane of w by h struck at [x, y] from its middle, hard 0..1: its pieces, each a flat shape with no hollow. Cracks go out from the place and
 *  others across them, closer near it. (Not used yet: see above) */
function shards(seed, w, h, [x, y], hard) {
  const n = 5 + Math.round(hard * 6), rays = Array.from({ length: n }, (_, i) => (i + dice(seed, i) * 0.7) / n * TAU), edge = a => { const c = Math.cos(a), s = Math.sin(a); return Math.min(c > 1e-9 ? (w / 2 - x) / c : c < -1e-9 ? (-w / 2 - x) / c : 1e9, s > 1e-9 ? (h / 2 - y) / s : s < -1e-9 ? (-h / 2 - y) / s : 1e9); }, out = [];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * w / 2, b * h / 2]).map(p => ({ p, a: ((Math.atan2(p[1] - y, p[0] - x) % TAU) + TAU) % TAU }));
  rays.forEach((a, i) => { const b = i + 1 < n ? rays[i + 1] : rays[0] + TAU, ea = edge(a), eb = edge(b), k = (0.25 + 0.3 * dice(seed, i + 50)) * (1 - 0.4 * hard), p = (q, r) => [x + Math.cos(q) * r, y + Math.sin(q) * r]; out.push([[x, y], p(a, ea * k), p(b, eb * k)], [p(a, ea * k), p(a, ea), ...corners.map(c => ({ p: c.p, a: c.a < a ? c.a + TAU : c.a })).filter(c => c.a > a && c.a < b).sort((c, d) => c.a - d.a).map(c => c.p), p(b, eb), p(b, eb * k)]); });
  return out;
}

const Optics = root.S88RoomOptics = { GLASS, SHAPES, through, blend, STEADY, items, put, lfo, lane, at, from, gather, bends, least, colourOf, bits, fold, BREAKS, shards, dice, unit, sub, clamp,
  /** what a look asks of itself: its dials at this moment, in this room. (live: ui/room/optics-film.js or the page's own song) */
  scene: null, here: null,
  live() { const w = root, song = w.S88?.song, n = w.S88?.status?.tabletop; if (!song) return null; const key = [song.tracks, song.optics, song.bpm]; if (!Optics.key || key.some((v, i) => v !== Optics.key[i])) { Optics.key = key; Optics.its = at(song); } return Optics.its && { on: Optics.its, pos: n && w.S88App?.playing?.() ? n.pos : null }; },
  dials(t) { const q = Optics.scene || Optics.live(), o = q && q.on.thing(t.slot); return id => (o ? q.on.value(o, id, q.pos, t.at(id)) : t.v(id)); },
  /** where it looks from and to, on the thing itself: { eye, to } as its own [x, y, z], or null @param {any} t */
  looks(t) { const q = Optics.scene || Optics.live(), o = q && q.on.thing(t.slot); if (!o) return null; const p = q.on.pose(o, q.pos), a = o.turn * Math.PI / 180, c = Math.cos(a), z = Math.sin(a), own = ([x, y, h]) => { const u = x - o.x, w = y - o.y; return [u * c + w * z, h, w * c - u * z]; }; return { eye: own(p.eye), to: own(p.to) }; },
  /** how a prism lies whose bar lies across a thing that stands as M does, for the lamp to go through it best. way 1: the colours fall nearest, -1: to the other side, further off @param {any} M @param {number} way */
  prismRoll(M, way) { const s = Optics.lamp || [-0.247, 0.875, 0.361], side = [M[0], M[1], M[2]], d = unit([-dot3(s, side), -s[1], 0]); return least(d, (d[0] > 0 ? -1 : 1) * way); },
  unseen: -1,
  /** how a wheel stands and how fast it goes round, in turns: as the engine says it, or in a film as the song does @param {any} t */
  goes: t => (Optics.scene && Optics.scene.on.thing(t.slot) ? Optics.scene.on.turned(t.slot, Optics.scene.pos) : t.rim ? [t.rim.sign * t.rim.at / t.rim.steps, t.rim.sign * (t.rim.pace || 0) / t.rim.steps] : [0, 0]),
  /** whose picture a screen shows @param {any} t */
  shown(t) { const q = Optics.scene || Optics.live(), o = q && q.on.thing(t.slot); return o ? q.on.shows(o, q.pos) : -1; },
  gl: null };
if (root.S88TapeRoom) root.S88TapeRoom.optics = Optics;
})(typeof window !== 'undefined' ? window : globalThis);
