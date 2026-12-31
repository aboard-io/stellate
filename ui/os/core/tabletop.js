// STELLATE 88 core: THE TABLE (docs/TABLE.md), with no screen in it. What stands on it, where, and which strings are drawn.
// The song keeps it as a track's instrument, track.host { id: 'tabletop', state }; the engine is given it as text
// (src/stellate88/Tabletop.h). What a kind of thing is comes from its own folder: ui/table/things/NAME/thing.spl, read into
// ui/table/things.js by tools/table-things.mjs.
//
//   state = { from: TRACK | KEYS,         what is played into it: the track's own sound, or nothing but its notes
//             things: [{ slot, kind, x, y, turn, set: { DIAL: 0..100 } }],
//             strings: [[from, end, to, end, level, belt]],     (a wheel of pegs also has pins: [[at which step, how high 1..100]];
//             a piano also has lies: [[what, over which key, how far along its strings 0..100]], worn, mends, and a roll of paper: see `wearing` and `paper`)
//             chosen, mics: [[x, y, z] twice], bars, level, cloth, seed, gestures: [[slot, DIAL, [at, to, ...]]] }
// Nothing in it stands in anything else (ui/table/solid.js): state() sees to it, whatever it is given.
// A thing keeps its slot for as long as it stands there. Centimetres; x to the right, y towards you, z up; turn in degrees.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const Solid = root.S88TableSolid, MOST = 64, HANDS = 8, FAR = 40000, VERSION = 1;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const num = (/** @type {any} */ v, /** @type {number} */ d) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d);
const r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const msg = (/** @type {string} */ id, /** @type {any} */ a = {}) => (root.S88L10n ? root.S88L10n.t(id, a) : id);
const why = (/** @type {string} */ id) => msg('tabletop-why-' + id, { most: MOST });

// ======================================================================= the kinds of thing there are
const THINGS = (() => {
  const make = () => (root.S88TableThings || []).filter((/** @type {{id:string}} */ k) => k.id !== 'machine');
  return root.S88L10n?.table ? root.S88L10n.table(make) : make();
})();
/** @param {string} id */
const kind = id => THINGS.find((/** @type {{ id: string }} */ t) => t.id === id) || null;
/** @param {any} k @param {string} id */
const dial = (k, id) => k?.dials.find((/** @type {any} */ d) => d.id === id) || null;
/** what 0..100 on a dial means, in its own unit; the engine's own rule is in src/stellate88/table/Thing.h @param {any} d @param {number} at */
const meant = (d, at) => {
  const f = clamp(at, 0, 100) / 100;
  if (d.curve === 'switch') return at > 0 ? 1 : 0;
  if (d.curve === 'choice') return Math.floor(d.lo + (d.hi - d.lo) * f + 0.5);
  return d.curve === 'exp' ? d.lo * Math.pow(d.hi / d.lo, f) : d.lo + (d.hi - d.lo) * f;
};
/** and back @param {any} d @param {number} v */
const asked = (d, v) => {
  if (d.curve === 'switch') return v > 0 ? 100 : 0;
  const f = d.curve === 'exp' ? Math.log(Math.max(1e-9, v) / d.lo) / Math.log(d.hi / d.lo) : (v - d.lo) / (d.hi - d.lo);
  return clamp(Math.round(f * 1000) / 10, 0, 100);
};
/** a dial's value as it is shown @param {any} d @param {number} at */
const shown = (d, at) => {
  if (d.curve === 'switch') return msg(at > 0 ? 'tabletop-on' : 'tabletop-off');
  if (d.marks) return d.marks.reduce((/** @type {any} */ a, /** @type {any} */ b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a))[1];
  const v = meant(d, at), n = d.curve === 'choice' || Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2;
  return String(+v.toFixed(n)) + (d.unit ? (/^[%°]/.test(d.unit) ? '' : ' ') + d.unit : '');
};

// ======================================================================= a table, read
/** Use the song's precision before looking for room.
 * @param {string} id @param {any} angle */
const facing = (id, angle) => id === 'tape' ? 0 : ((Math.round(num(angle, 0)) % 360) + 360) % 360;
/** how much room a thing takes about its middle @param {any} k @param {any} [t] */
const reach = (k, t) => { const [w, d] = t ? sizeOf(t) : k.size; return Math.hypot(w, d) * 0.44; };

// ----------------------------------------------------------------------- toothed wheels (thing.spl's `gear`): one step of a rim is a
// sixteenth wherever it is, so wheels that touch pass the same step, and wheels on one belt turn as often as each other
/** how many steps round a gear is @param {any} t */
const steps = t => { const g = kind(t.kind).gear; return !g ? 0 : typeof g.steps === 'number' ? g.steps : meant(dial(kind(t.kind), g.steps), value(t, g.steps)); };
/** how far its teeth are from its middle @param {any} t */
const rim = t => { const g = kind(t.kind).gear; return g ? steps(t) * g.step / (2 * Math.PI) : 0; };
/** how far out what stands at its rim is: a small wheel has a long arm, so drums stand in line. World.h has it too @param {any} t */
const arm = t => Math.max(kind(t.kind).gear?.reach ?? 9.2, rim(t));
/** a television is as large and as high as it was made: its pole, and its case as it leans (ui/table/things/screen/look.js draws it so) @param {any} t */
const screened = t => {
  const k = kind(t.kind), v = (/** @type {string} */ id) => meant(dial(k, id), value(t, id)), w = v('SIZE'), h = w * 9 / 16, y = Math.max(v('RISE'), h / 2 + 5), deep = t.kind === 'cloth' ? 3 : Math.min(19, w * 0.42) + 3.4, s = clamp(w / 44, 0.75, 2), a = Math.abs(v('LEAN')) * Math.PI / 180;
  const up = (h + 4) / 2 * Math.cos(a) + deep / 2 * Math.sin(a), far = deep * Math.cos(a) + (h + 4) * Math.sin(a), low = Math.max(0, y - up);
  if (t.kind==='cloth') {
    const legs=[-w*.38,w*.38].flatMap(x=>[['box',x,0,0,4,24,2],['cylinder',x,0,1,1,y]]);
    return {solids:[...legs,['box',0,0,low,w+4,far,y+up-low]],size:[w+4,Math.max(24,far),y+up]};
  }
  return { solids: [['cylinder', 0, 0, 0, 9 * s, 1.6], ['cylinder', 0, 0, 1.6, 1.6 * s, Math.max(0.1, y - 1.6)], ['box', 0, 0, low, w + 4, far, y + up - low, 0, 0]], size: [Math.max(w + 4, 18 * s), Math.max(far, 18 * s), y + up] };
};
// Enclose the tilting barrel as well as the stand.
/** @param {any} t */
function projected(t) {
  const v = (/** @type {string} */ key) => meant(dial(kind(t.kind),key),value(t,key));
  const pan = v('PAN') * Math.PI / 180, tilt = v('TILT') * Math.PI / 180;
  const c = Math.cos(pan), s = Math.sin(pan), a = Math.cos(tilt), b = Math.sin(tilt);
  // Project the case and round lens onto each side of the floor footprint.
  function span(/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ foot) {
    const shell = 15.5*Math.abs(x) + (16*a + 9.25*Math.abs(b))*Math.abs(z);
    const barrel = 6*Math.hypot(x,b*z);
    const side = (/** @type {number} */ d) => Math.max(foot,shell,barrel+23*d*a);
    const hi = side(z), lo = side(-z);
    return [(hi-lo)/2,hi+lo,2*Math.max(hi,lo)];
  }
  const [x,w,width] = span(c,-s,16), [z,d,depth] = span(s,c,18);
  const h = v('HIGH') + Math.max(9.25*a+16*Math.abs(b),6*a+23*b);
  return {solids:[['box',x,z,0,w,d,h]],size:[width,depth,h]};
}
/** a synth (ui/table/things/synth): its case, as large as its rack is, and its loudspeaker, which stands where it was put. World.h, Put, has it too @param {any} t */
const HORN = [34, 26, 48], TRAY = 70;
/** how high the stand under a case is: its middle at 95 cm, so a keyboard is at the hands and a tall cabinet lower @param {readonly [number, number, number]} box */
const lift = box => clamp(95 - box[2] / 2, 40, 76);
/** the two frames under a case: how far from its middle, and how long their feet are @param {readonly [number, number, ...number[]]} box */
const frame = ([w, d]) => ({ leg: Math.max(2, w / 2 - Math.min(12, w * 0.15)), foot: Math.max(44, d * 0.9) });
const cased = t => {
  const up = lift(t.box), { leg, foot } = frame(t.box), [x, y, turn] = t.horn;
  return [['box', 0, 0, up, ...t.box], ...[-leg, leg].flatMap(q => [['box', q, 0, 0, 4, foot, 4], ['box', q, 0, 4, 4, 6, up - 4]]),
    ['cylinder', x, y, 0, 15, 3], ['cylinder', x, y, 3, 2, TRAY - 3], ['box', x, y, TRAY, ...HORN, turn]];
};
// Only the position is stored. Derive the bank width for the hand and
// for the engine independently of the saved room.
const deskWidth = (song = root.S88?.song) => song && root.S88Tabletop?.stands
  ? root.S88Tabletop.stands.deskWidth(song) : 120;
/** @param {any} k */
const consoleParts = k => {
  const extra = deskWidth() - k.size[0];
  return !extra ? k.solids : k.solids.map((/** @type {any[]} */ q) => {
    const box = q.slice();
    if (box[1]) box[1] += Math.sign(box[1]) * extra / 2;
    else box[4] += extra;
    return box;
  });
};
/** its solids: those that stand at its rim, and the wheel itself @param {any} t */
const solidsOf = t => { const k = kind(t.kind), g = k.gear; if (t.kind === 'desk') return consoleParts(k); if (t.kind === 'robot') return k.solids.slice(0, 4); if (t.kind==='projector') return projected(t).solids; if (t.kind === 'screen' || t.kind === 'cloth') return screened(t).solids; if (t.box) return cased(t); if (!g) return k.solids; const r = rim(t); return [...k.solids.map((/** @type {any[]} */ q, /** @type {number} */ i) => (g.rim.includes(i) ? [q[0], q[1] + arm(t), ...q.slice(2)] : q)), ['cylinder', 0, 0, 0, Math.max(0.5, r - 0.15), g.high]]; };
/** how large it stands, about its middle @param {any} t */
const sizeOf = t => { const k = kind(t.kind); if (t.kind === 'desk') return [deskWidth(), ...k.size.slice(1)]; if (t.kind==='projector') return projected(t).size; if (t.kind === 'screen' || t.kind === 'cloth') return screened(t).size; if (t.box) return [2 * Math.max(t.box[0] / 2, Math.abs(t.horn[0]) + HORN[0] / 2), Math.max(frame(t.box).foot, t.box[1], 2 * Math.abs(t.horn[1]) + HORN[1]), Math.max(lift(t.box) + t.box[2], TRAY + HORN[2])]; if (!k.gear || k.gear.arbors.length) return k.size; const r = rim(t), far = Math.max(r, ...k.gear.rim.map((/** @type {number} */ i) => { const q = k.solids[i]; return arm(t) + q[1] + (q[0] === 'box' ? q[4] / 2 : q[4]); })); return [2 * far, Math.max(2 * r, k.gear.rim.length ? 16 : 0), k.size[2]]; };
const MESH = 0.25, NEAR = 2.2; // cm: how far from just touching two rims still turn each other, and from where one put down falls into the other's teeth
const geared = (/** @type {any} */ s) => s.things.filter((/** @type {any} */ t) => kind(t.kind).gear);
/** its rims: { x, y (the middle, on the table), r, k (how far it goes for a step of the thing's own) }. A gear has one, a set of step gears
 *  (thing.spl's `arbor`) one on each arbor, and all of those turn the same way @param {any} t @returns {any[]} */
const rims = t => { const g = kind(t.kind).gear, r = rim(t); if (!g) return []; if (!g.arbors.length) return [{ x: t.x, y: t.y, r, k: 1 }]; const a = t.turn * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return g.arbors.map((/** @type {number[]} */ q) => ({ x: t.x + q[0] * c - q[1] * n, y: t.y + q[0] * n + q[1] * c, r, k: q[2] })); };
/** every rim of one against every rim of the other, the nearest to touching first: { off (cm between them), i, j, p, q } @param {any} a @param {any} b @returns {any[]} */
const bites = (a, b) => { const other = rims(b); return rims(a).flatMap((p, i) => other.map((q, j) => ({ off: Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r, i, j, p, q }))).sort((m, n) => Math.abs(m.off) - Math.abs(n.off)); };
/** what turns what: slot -> { root, ratio (how far its rim goes for a step of the root's), sign (which way round), by (the wheel it has it from), on (which rim of its own, in which of that one's), jam }.
 *  A ring of wheels that would each have to turn both ways stands still, all of it, as it would @param {any} s */
const trains = s => {
  const out = /** @type {Record<number, any>} */ ({}), g = geared(s), drives = (/** @type {any} */ t) => (kind(t.kind).gear.drives ? 0 : s.strings.some((/** @type {any} */ q) => q[5] && q[2] === t.slot && !kind(at(s, q[0]).kind).gear) ? 1 : kind(t.kind).gear.alone ? 2 : 3); // (a machine with a weight inside turns the plain wheels it touches)
  for (const first of [...g].sort((a, b) => drives(a) - drives(b) || a.slot - b.slot)) {
    if (out[first.slot]) continue;
    const all = [first]; let jam = false; out[first.slot] = { root: first.slot, ratio: 1, sign: 1, by: -1, jam: false };
    for (const a of all) for (const b of g) {
      if (a === b) continue; const belt = s.strings.some((/** @type {any} */ q) => q[5] && ((q[0] === a.slot && q[2] === b.slot) || (q[0] === b.slot && q[2] === a.slot))), touch = bites(a, b).filter(q => Math.abs(q.off) <= MESH);
      for (const [on, sign, ratio, teeth] of [...touch.map(q => [true, -out[a.slot].sign, out[a.slot].ratio * q.p.k / q.q.k, [q.j, q.i]]), [belt, out[a.slot].sign, out[a.slot].ratio * steps(b) / steps(a)]]) {
        if (!on) continue; const had = out[b.slot];
        if (!had) { out[b.slot] = { root: first.slot, ratio, sign, by: a.slot, on: teeth || [0, 0], belt: !teeth, jam: false }; all.push(b); } else if (had.sign !== sign || Math.abs(had.ratio - ratio) > 1e-6) jam = true;
      }
    }
    if (all.filter(t => kind(t.kind).gear.drives).length > 1) jam = true; // (two that each want to turn the other hold one another fast)
    if (jam) for (const t of all) Object.assign(out[t.slot], { jam: true, ratio: 0 });
    if (!all.some(t => kind(t.kind).gear.drives)) { // (what no drive turns stands the way round it last did: `sided`)
      const way = first.side || (all.length === 1 ? -1 : 1); if (way !== out[first.slot].sign) for (const t of all) out[t.slot].sign *= -1;
    }
  }
  return out;
};
/** a table after something was done to it, whose wheels stand the way round they did: one taken out of a train is not suddenly its
 *  own mirror image. Only a drive says which way a wheel goes; the first of those without one keeps what is to be kept
 *  @param {any} was @param {any} now */
const sided = (was, now) => {
  if (!was.things.some((/** @type {any} */ t) => t.side || kind(t.kind).gear)) return now;
  const bare = { ...now, things: now.things.map((/** @type {any} */ t) => { if (!t.side) return t; const { side, ...rest } = t; void side; return rest; }) }, before = trains(was), after = trains(bare);
  return { ...bare, things: bare.things.map((/** @type {any} */ t) => { const a = after[t.slot], b = at(was, t.slot)?.kind === t.kind && before[t.slot]; return !b || a.root !== t.slot || kind(t.kind).gear.drives || a.sign === b.sign ? t : (({ pins, ...rest }) => ({ ...rest, side: b.sign, ...(pins ? { pins } : {}) }))(t); }) /* (in the order `state` writes it, so that the same table is the same text) */ };
};
/** a wheel put down close to others: the place where its teeth are in theirs, or where it is @param {any} s @param {any} t @param {any[]} loop */
const meshed = (s, t, loop) => {
  const k = kind(t.kind); if (!k.gear) return [t.x, t.y];
  const near = geared(s).filter((/** @type {any} */ o) => o.slot !== t.slot).flatMap((/** @type {any} */ o) => bites(t, o)).filter((/** @type {any} */ q) => Math.abs(q.off) < NEAR).sort((/** @type {any} */ a, /** @type {any} */ b) => Math.abs(a.off) - Math.abs(b.off)), tries = [];
  /** @param {any} m its rim's middle, so that its own is where that asks */ const by = (m, /** @type {number[]} */ at_) => [t.x + at_[0] - m.x, t.y + at_[1] - m.y];
  const turn = (/** @type {any} */ { p, q }) => { const l = Math.hypot(p.x - q.x, p.y - q.y) || 1, d = p.r + q.r; return by(p, [q.x + (p.x - q.x) / l * d, q.y + (p.y - q.y) / l * d]); };
  if (near.length > 1 && near[0].i === near[1].i) { // (between two of them: where both rims touch its own)
    const p = near[0].p, a = near[0].q, b = near[1].q, ra = p.r + a.r, rb = p.r + b.r, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), u = (ra * ra - rb * rb + d * d) / (2 * d), h2 = ra * ra - u * u;
    if (d > 0 && h2 >= 0) { const h = Math.sqrt(h2); tries.push(...[h, -h].map(q => by(p, [a.x + (dx * u - dy * q) / d, a.y + (dy * u + dx * q) / d])).sort((m, n) => Math.hypot(m[0] - t.x, m[1] - t.y) - Math.hypot(n[0] - t.x, n[1] - t.y)).slice(0, 1)); }
  }
  tries.push(...near.map(turn));
  const others = bodies(s, loop).filter(b => b.id !== 'g' + t.slot);
  for (const [x, y] of tries) if (Math.hypot(x - t.x, y - t.y) < NEAR * 1.6 && Solid.clear({ id: 'g' + t.slot, x: r1(x), y: r1(y), turn: t.turn, solids: solidsOf(t) }, others)) return [r1(x), r1(y)];
  return [t.x, t.y];
};
/** the table after some of it has moved, every moved wheel in the teeth it was put against @param {any} s @param {number[]} slots @param {any[]} loop */
const tooth = (s, slots, loop) => {
  for (const slot of slots) { const t = at(s, slot); if (!t || !kind(t.kind).gear) continue; const [x, y] = meshed(s, t, loop); if (x !== t.x || y !== t.y) s = state({ ...s, things: s.things.map((/** @type {any} */ o) => (o.slot === slot ? { ...o, x, y } : o)) }, loop); }
  return s;
};
/** a wheel of another size in the same train: it and all beyond it move in or out along the lines they stood on @param {any} was @param {any} s @param {any[]} loop */
const resized = (was, s, loop) => {
  const train = trains(was), go = new Map(), old = (/** @type {number} */ k) => at(was, k), here = bodies(s, loop), free_ = here.filter(b => b.id[0] !== 'g' || !train[+b.id.slice(1)]), down = /** @type {any[]} */ ([]);
  const body = (/** @type {any} */ t, /** @type {number[]} */ p) => ({ id: 'g' + t.slot, x: p[0], y: p[1], turn: p[2], solids: solidsOf(t) }), stands = (/** @type {any} */ t, /** @type {number[]} */ p) => { go.set(t.slot, p); down.push(body(t, p)); };
  // (nor in the teeth of another wheel than the one that turns it, which might lock them all)
  const lone = (/** @type {any} */ t, /** @type {number[]} */ p, /** @type {number} */ by) => [...go].every(([k, o]) => k === by || bites({ ...t, x: p[0], y: p[1], turn: p[2] }, { ...at(s, k), x: o[0], y: o[1], turn: o[2] }).every(q => Math.abs(q.off) > 2 * MESH));
  for (const t of geared(s).sort((/** @type {any} */ a, /** @type {any} */ b) => depth(train, a.slot) - depth(train, b.slot))) {
    const q = train[t.slot]; if (!q || q.by < 0) { stands(t, [t.x, t.y, t.turn]); continue; }
    const a = old(t.slot), b = old(q.by), p = go.get(q.by) || [b.x, b.y, b.turn], own = rims(a)[q.on[0]], its = rims(b)[q.on[1]], now = rims({ ...at(s, q.by), x: p[0], y: p[1], turn: p[2] })[q.on[1]], d = rim(t) + now.r, way = Math.atan2(own.y - its.y, own.x - its.x);
    const out = (/** @type {number} */ w) => (q.belt ? [r1(p[0] + a.x - b.x), r1(p[1] + a.y - b.y)] : [r1(now.x + Math.cos(w) * d + a.x - own.x), r1(now.y + Math.sin(w) * d + a.y - own.y)]);
    let put_ = [...out(way), t.turn], found = false;
    // (where its hammer would stand in something it looks another way, and where that does not help it goes round the wheel it is turned by)
    for (const w of [0, 15, -15, 30, -30, 45, -45, 60, -60, 90, -90, 120, -120, 150, -150, 180]) { for (const u of [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]) { const tryIt = [...out(way + w * Math.PI / 180), (t.turn + u + 360) % 360]; if (Solid.clear(body(t, tryIt), [...free_, ...down]) && lone(t, tryIt, q.by)) { put_ = tryIt; found = true; break; } } if (found) break; }
    stands(t, put_);
  }
  return state({ ...s, things: s.things.map((/** @type {any} */ t) => { const p = go.get(t.slot); return p ? { ...t, x: p[0], y: p[1], turn: p[2] } : t; }) }, loop);
};
const depth = (/** @type {any} */ train, /** @type {number} */ slot) => { let n = 0; for (let q = train[slot]; q && q.by >= 0 && n < MOST; q = train[q.by]) ++n; return n; };
/** pegs as they can be: sorted, no two in one hole, each [step, height] @param {any} list @param {number} [most] */
const pegs = (list, most = 32) => {
  const out = /** @type {number[][]} */ ([]);
  for (const q of (Array.isArray(list) ? list : []).filter(q => Array.isArray(q) && num(q[0], -1) >= 0 && +q[0] < most).map(q => [Math.round(+q[0] * 100) / 100, Math.round(clamp(num(q[1], 80), 1, 100))]).sort((a, b) => a[0] - b[0])) if (out.length < PINS && (!out.length || q[0] - out[out.length - 1][0] >= 0.2)) out.push(q);
  return out;
};
const PINS = 48;
/** the drummer's lanes (kick, snare, clap, hat, open hat, tom, rim, bell) that each thing under a hammer would play, best first; and what to stand there for a lane */
const WANTS = ['K', 'SC', 'CS', 'H', 'O', 'T', 'RT', 'BR', 'B', 'BT', 'H', 'OH', 'KT'], GIVES = /** @type {Record<string, number>} */ ({ K: 0, S: 1, C: 2, H: 3, O: 4, T: 5, R: 6, B: 8 }), GEARS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2];
/** how a microphone on its stand is solid: foot, pole, and the head whichever way it looks @param {number} z */
const stand = z => [['cylinder', 0, 0, 0, 5.2, 1.6], ['cylinder', 0, 0, 1.6, 0.5, Math.max(0.1, z - 1.6)], ['cylinder', 0, 0, z - 3.5, 9.6, 6]];
/** a table as bodies (ui/table/solid.js): 'g3' a thing, 'm0' a microphone. loop: the solids of the tape about its machine @param {any} s @param {any[]} [loop] */
const bodies = (s, loop = []) => [...s.things.map((/** @type {any} */ t) => ({ id: 'g' + t.slot, x: t.x, y: t.y, turn: t.turn, solids: t.kind === 'tape' ? [...kind(t.kind).solids, ...loop] : solidsOf(t) })),
  ...s.mics.map((/** @type {number[]} */ m, /** @type {number} */ i) => ({ id: 'm' + i, x: m[0], y: m[1], turn: 0, solids: stand(m[2]) }))];
/** where a thing's wheel is: [x, y, height, how wide] @param {any} b @param {number[]} w */
const wheelAt = (b, w) => { const a = b.turn * Math.PI / 180; return [b.x + w[0] * Math.cos(a) - w[1] * Math.sin(a), b.y + w[0] * Math.sin(a) + w[1] * Math.cos(a), w[2], w[3]]; };
/** its belts, which touch only what they go round @param {any} s */
const belts = s => s.strings.filter((/** @type {any} */ q) => q[5]).map((/** @type {any} */ q) => {
  const [v, w] = [q[0], q[2]].map(k => kind(at(s, k).kind).belt), id = 'b' + q[0] + '.' + q[2];
  return { of: q, ends: ['g' + q[0], 'g' + q[2]], line: (/** @type {any} */ a, /** @type {any} */ b) => {
    const p = wheelAt(a, v), o = wheelAt(b, w), points = Array.from({ length: 7 }, (_, i) => [0, 1, 2].map(e => p[e] + (o[e] - p[e]) * i / 6));
    return { id, x: 0, y: 0, turn: 0, solids: Solid.line(points, Math.max(p[3], o[3]) + 0.4, 0.4) };
  } };
});
/** wheels in each other's teeth that something is in the way of go aside together, all as they stood, where there is room for that @param {any} s @param {any[]} was @param {any[]} now */
const together = (s, was, now) => {
  const gone = s.things.filter((/** @type {any} */ t, /** @type {number} */ i) => kind(t.kind).gear && now[i] !== was[i]); if (!gone.length) return now;
  const train = trains(s), out = now.slice(), after = trains({ ...s, things: s.things.map((/** @type {any} */ t, /** @type {number} */ i) => ({ ...t, x: r1(now[i].x), y: r1(now[i].y) })) });
  for (const root of new Set(gone.map((/** @type {any} */ t) => train[t.slot].root))) {
    const all = s.things.flatMap((/** @type {any} */ t, /** @type {number} */ i) => (train[t.slot]?.root === root ? [i] : [])), rest = out.filter((_, i) => !all.includes(i)); if (all.length < 2) continue;
    if (all.every(i => { const t = s.things[i].slot; return after[t]?.root === train[t].root; })) continue; // (still in gear: nothing is broken)
    if (all.some((i, k) => all.slice(k + 1).some(j => Solid.gap(was[i], was[j]) < -0.05))) continue; // (they stood in one another: not as they were)
    const ways = all.filter(i => now[i] !== was[i]).map(i => [now[i].x - was[i].x, now[i].y - was[i].y]).sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]));
    const by = [1, 1.25, 1.6, 2, 2.5, 3.2, 4].flatMap(f => ways.map(([x, y]) => [r1(x * f), r1(y * f)])).find(([x, y]) => all.every(i => Solid.clear({ ...was[i], flat: undefined, x: was[i].x + x, y: was[i].y + y }, rest)));
    if (by) for (const i of all) out[i] = { ...was[i], flat: undefined, x: r1(was[i].x + by[0]), y: r1(was[i].y + by[1]) };
  }
  return out;
};
/** nothing in anything else: what stands where another already does is put beside it, and a belt that something is in the way of
 *  comes off @param {any} s @param {any[]} loop */
const settled = (s, loop) => {
  const was = bodies(s, loop), ties = belts(s), n = s.things.length;
  /** the belts that something is in the way of @param {any[]} l */
  const lost = l => ties.filter((/** @type {any} */ t) => {
    const [a, b] = t.ends.map((/** @type {string} */ e) => l.find((/** @type {any} */ q) => q.id === e));
    return !Solid.clear(t.line(a, b), l.filter((/** @type {any} */ q) => q !== a && q !== b));
  }).map((/** @type {any} */ t) => t.of);
  const apart = Solid.settle(was, ties), whole = together(s, was, apart), offApart = lost(apart), offWhole = whole === apart ? offApart : lost(whole);
  // (wheels kept in gear are not worth a belt)
  const [now, off] = offWhole.length > offApart.length ? [apart, offApart] : [whole, offWhole];
  return { ...s, strings: s.strings.filter((/** @type {any} */ q) => !off.includes(q)), things: s.things.map((/** @type {any} */ t, /** @type {number} */ i) => (now[i] === was[i] ? t : { ...t, x: now[i].x, y: now[i].y })),
    mics: s.mics.map((/** @type {any} */ m, /** @type {number} */ i) => (now[n + i] === was[n + i] ? m : [now[n + i].x, now[n + i].y, m[2]])) };
};
/** what lies on a piano's strings: [[what, key, along]], clear of the hammers and the dampers at one end and of the bridge at the other */
const LAID = 12, LAY = [14, 96], KEYS = [21, 108];
/** how near to the keys a thing may lie: behind the hammer and the damper. The top keys have no damper @param {number} key */
const nearest = key => { const l = [[21, 18], [48, 19], [60, 24], [72, 31], [84, 40], [90, 49]]; if (key > 89) return LAY[0]; const i = Math.max(0, l.findIndex(q => key <= q[0]) - 1), [a, b] = [l[i], l[i + 1]]; return Math.round(a[1] + (b[1] - a[1]) * (key - a[0]) / (b[0] - a[0])); };
/** the same of an instrument (thing.spl's `takes`): [[what, how much of it, where 0 to 100, and
 *  its place among its like, where that is not the one it stands at in the list: which strings a screw is between]] */
const taken = (/** @type {any} */ k, /** @type {any} */ q) => { const f = k.takes.find((/** @type {any} */ o) => o.what === q[0]); return [q[0], r1(clamp(num(q[1], (f.lo + f.hi) / 2), f.lo, f.hi)), r1(clamp(num(q[2], 50), 0, 100)), ...(Number.isInteger(q[3]) ? [clamp(q[3], 0, LAID - 1)] : [])]; };
/** the place of each among its like: what is taken out leaves its own free, and no other goes there @param {any[]} list @returns {number[]} */
const seats = list => list.map((q, i) => q[3] ?? list.slice(0, i).filter(o => o[0] === q[0]).length);
const seated = (/** @type {any[]} */ list, /** @type {number[]} */ at) => { const now = seats(list.map(q => q.slice(0, 3))); return list.map((q, i) => (at[i] === now[i] ? q.slice(0, 3) : [q[0], q[1], q[2], at[i]])); };
const lying = (/** @type {any} */ k, /** @type {any} */ list) => (Array.isArray(list) ? list : []).filter(q => q && k.lays.includes(q[0])).slice(0, LAID).map(q => k.takes ? taken(k, q) : [q[0], clamp(Math.round(num(q[1], 60)), KEYS[0], KEYS[1]), r1(clamp(num(q[2], 40), nearest(clamp(Math.round(num(q[1], 60)), KEYS[0], KEYS[1])), LAY[1]))]);
/** how worn a piano is when the song begins: [[what, which key or leg, how]]. The engine's order (src/stellate88/PianoWear.h) */
const BREAKS = ['jaw', 'bellows', 'flap', 'ring'], SINGER_BREAKS = ['leak', 'split', 'hang', 'turned'];
const WORN = ['string', 'tune', 'fray', 'felt', 'damper', 'hammer', 'crack', 'leg', 'wire', 'tune1', 'tune2', 'tune3', ...BREAKS, 'finger', 'arm', ...SINGER_BREAKS, 'key', 'dent', 'joint'], LEGS = 3, WORST = 800;
/** how much one may say of each: strings gone (1 to 3 so many of them; from 8 on which: 8, and a bit for each), cents (of all of a key's strings, or of its first, second or third), percent, or whether @type {Record<string, number[]>} */
const HOW = { dent: [.1, 95], joint: [3, 4], key: [1, 1], finger: [1, 1], arm: [1, 1], jaw: [1, 1], bellows: [1, 1], flap: [1, 1], ring: [1, 1], leak: [1, 1], split: [1, 1], hang: [1, 1], turned: [1, 1], string: [1, 15], tune: [-1300, 1300], tune1: [-900, 400], tune2: [-900, 400], tune3: [-900, 400], fray: [0.1, 99.6], felt: [0.1, 100], damper: [1, 1], hammer: [1, 1], crack: [0.1, 100], leg: [0.1, 100], wire: [1, 255] }, FINE = new Set(['fray', 'felt', 'crack', 'leg']);
const BEARS = ['crack', 'leg']; // (what holds it up is said first: it is never what there is no room for)
const wearing = (/** @type {any} */ list, /** @type {any} */ wear = null) => {
  const out = /** @type {any[]} */ ([]), seen = new Set();
  const all = (Array.isArray(list) ? list : []).filter(Array.isArray), sorted = all.length > WORST ? [...all.filter(q => BEARS.includes(q[0])), ...all.filter(q => !BEARS.includes(q[0]))] : all;
  for (const q of sorted) {
    if (wear) {
      const [what, at, depth] = q, rule = wear[what];
      if (!Object.hasOwn(wear, what) || !Object.hasOwn(HOW, what)) continue;
      const [lo, hi] = HOW[what];
      if (rule.indexed) {
        const index = clamp(at|0, 0, rule.indexed - 1);
        if (!seen.has(index)) out.push([what, index, r1(clamp(num(depth, 1), lo, hi))]);
        seen.add(index);
        continue;
      }
      if (out.filter(row => row[0] === what).length < (rule.count || 1))
        out.push([what, rule.count ? clamp(at|0, 0, 100) : 0,
          rule.count ? r1(clamp(num(depth, 1), lo, hi)) : depth === hi ? hi : lo]);
      continue;
    }
    if (q[0] === 'dent' || q[0] === 'joint') continue;
    if (!HOW[q[0]] || out.length >= WORST) continue; const which = q[0] === 'finger' || q[0] === 'arm' ? clamp(q[1]|0, 0, q[0] === 'finger' ? 9 : 1) : q[0] === 'crack' || SINGER_BREAKS.includes(q[0]) ? 0 : (q[0] === 'leg' ? clamp(Math.round(num(q[1], 60)), 0, LEGS - 1) : clamp(Math.round(num(q[1], 60)), KEYS[0], KEYS[1])), fine = FINE.has(q[0]) ? 10 : 1, how = clamp(Math.round(num(q[2], 1) * fine) / fine, HOW[q[0]][0], HOW[q[0]][1]);
    if (how && !seen.has(q[0] + which)) { seen.add(q[0] + which); out.push([q[0], which, how]); }
  }
  return out;
};
/** what of it is broken: [[which of its forms or -1, its parts, its broken bonds, and the rest of them, and if it lies about: x, y, z and how, x y z w]], as the engine
 * has it (Spec::broken: src/stellate88/table/Bodies.h) and in the thing's own place @param {any} k @param {any} list */
const SHARDS = 240, broken_ = (k, list) => {
  const l = [];
  for (const q of Array.isArray(list) ? list : []) {
    if (!Array.isArray(q) || !q.every(Number.isFinite) || q[0] < -1 || q[0] >= (k.bodies || []).length) continue;
    const frame = q[0] === -1 && (q.length === 7 || q.length === 14);
    if (!frame && q.length !== 4 && q.length !== 11) continue;
    const row = q.slice(0, frame ? -3 : q.length).map((v, i) =>
      i < 4 ? Math.max(i ? 0 : -1, Math.floor(v)) :
      i < 7 ? r2(clamp(v, -900, 900)) : Math.round(clamp(v, -1, 1) * 1e4) / 1e4);
    if (frame) row.push(clamp(q.at(-3), 0, k.grams), clamp(q.at(-2), 0, 1e9), clamp(q.at(-1), 0, 1e9));
    l.push(row);
    if (l.length === SHARDS) break;
  }
  return l.length ? { broken: l } : {};
};
/** A -2 row supplies the preceding frame's grams, peak joules and ground work. @param {any} l */
const shards = l => {
  const out = [];
  for (let i = 0; i + 11 < (l?.length || 0); i += 12) {
    if (l[i] === -2 && out.at(-1)?.[0] === -1) out.at(-1).push(l[i + 1], l[i + 2], l[i + 3]);
    else out.push([...l.slice(i, i + 4), ...(l[i + 4] ? l.slice(i + 5, i + 12) : [])]);
  }
  return out;
};
/** the small numbers that a thing has more of (Thing::more), out of the engine's status: `more` is [slot, ...] of the first that has any, `also` [slot, how many, ...] of
 * each of the others. null: it has none @param {any} status its `tabletop` @param {number} slot @returns {number[] | null} */
const more = (status, slot) => {
  if (status?.more?.[0] === slot) return Array.from(status.more).slice(1);
  const l = status?.also || []; for (let i = 0; i < l.length; i += 2 + l[i + 1]) if (l[i] === slot) return Array.from(l).slice(i + 2, i + 2 + l[i + 1]);
  return null;
};
// Silent preview of the automaton. Story's diameter modes (TractData.h)
// and the five resting cams with their jaw and back directions (Tract.h).
const diameter = [
  [0.79788,0.82823,0.85751,0.93034,1.05119,1.15867,1.29304,1.41672,1.525,1.6063,1.66138,1.70022,1.71218,1.72279,1.72763,1.73566,1.73952,1.75973,1.78335,1.79231,1.79154,1.7865,1.77938,1.76717,1.75078,1.73043,1.71478,1.71479,1.7101,1.72227,1.73385,1.72571,1.72694,1.72306,1.71315,1.72378,1.74626,1.76185,1.7421,1.72065,1.69964,1.67293,1.63256,1.57894],
  [-0.0,-0.0,-0.0,-0.00636,-0.01917,-0.0298,-0.06812,-0.10438,-0.13316,-0.14951,-0.16168,-0.17408,-0.18573,-0.19651,-0.20085,-0.20231,-0.19856,-0.19062,-0.18164,-0.16424,-0.14234,-0.11701,-0.0861,-0.04838,-0.00852,0.03269,0.07515,0.1107,0.14365,0.16622,0.18915,0.21098,0.21787,0.21941,0.22232,0.22416,0.21286,0.19656,0.18186,0.16661,0.14909,0.13288,0.11823,0.10634],
  [-0.0,-0.0,-0.0,0.01534,0.04489,0.06846,0.07436,0.07907,0.08597,0.10071,0.12316,0.14098,0.14109,0.14199,0.14661,0.15154,0.16116,0.15602,0.13992,0.08442,0.02777,-0.03025,-0.08055,-0.12069,-0.16326,-0.20746,-0.23816,-0.20349,-0.14929,-0.06318,0.03568,0.12432,0.19683,0.25473,0.29455,0.30088,0.27467,0.23267,0.16748,0.09777,0.02155,-0.0583,-0.14258,-0.24758]
], cams = [
  [5.44, 2.32, 0.3873, -0.922, -0.8549, -0.5188],
  [-0.34, -0.42, 0.9994, -0.034, -0.983, -0.1838],
  [-4.46, 0.44, 0.9805, 0.1964, -0.6583, -0.7527],
  [4.04, 4.48, 0.4726, -0.8813, -0.0586, -0.9983],
  [-0.58, 4.96, 0.5749, -0.8182, 0.0386, -0.9993]
];
/** a worn piano as its engine half would tell it (PreparedPiano's tell() and more()), for while no engine does: nothing has sounded yet @param {any} t */
const asWorn = t => {
  const wear = kind(t.kind).wear;
  if (wear) {
    const told = Array(15).fill(0), next = new Map();
    for (const [what, at, how] of t.worn || []) {
      const rule = wear[what];
      if (!rule || rule.indexed) continue;
      let i = next.get(what) ?? rule.slot;
      if (rule.count) told[i++] = at / 100;
      told[i++] = how;
      next.set(what, i);
    }
    return { told, more: [] };
  }
  if (kind(t.kind).shelf === 'singers') {
    const told = Array(12).fill(0);
    for (const [what] of t.worn || []) if (SINGER_BREAKS.includes(what)) told[6] |= 1 << SINGER_BREAKS.indexOf(what);
    told[0] = told[6] & 4 ? .92 : 0;
    told[7] = told[6] & 8 ? 1.35 : 0;
    return { told, more: [] };
  }
  if (t.kind === 'robot') {
    const told = [-15,9,0,0,0,0,0,1,1,0,184,-1];
    for (const [what, which] of t.worn || []) told[6] |= 1 << (which + (what === 'arm' ? 10 : 0));
    return { told, more: [] };
  }
  if (t.kind === 'automaton') {
    const told = Array(12).fill(0); told[2] = 1;
    for (const [what] of t.worn || []) if (BREAKS.includes(what)) told[6] |= 1 << BREAKS.indexOf(what);
    const setting = (/** @type {string} */ id) => meant(dial(kind(t.kind), id), value(t, id));
    const jaw = told[7] = told[6]&1 ? 1 : setting('JAW'), back = told[8] = setting('BACK');
    const tip = told[9] = setting('TIP')/100, lips = told[10] = setting('LIPS')/100;
    told[3] = told[6]&4 ? .65 : setting('NOSE')*.0065;
    const [q,r,a,b,c,d] = cams[told[6]&1 ? 0 : setting('VOWEL')];
    const flare = told[6]&1 ? 0 : Math.max(0,jaw)*clamp((q-2)/3,0,1), swing = told[6]&1 ? 0 : jaw-flare;
    const u = clamp(q+3*(swing*a+back*c),-6.5051,7.1733), v = clamp(r+3*(swing*b+back*d),-5.9836,6.7324);
    const more = diameter[0].map((x,j) => {
      let area = Math.PI/4*Math.max(.5,x+u*diameter[1][j]+v*diameter[2][j])**2;
      if (j>36) area *= 1+.16*(j-36)*flare;
      if (j>39) area *= 1-.85*lips*(j-39)/4;
      const pinch = (/** @type {number} */ x) => (1-clamp((Math.abs(x)-.45)/.55,0,1)**2)**2;
      area *= 1-clamp((lips-.85)/.15,0,1)*pinch((j/43-1)/.08);
      area -= Math.max(0,area-.04)*tip*pinch((j/43-.89)/.05);
      if (told[6]&8 && j>=27 && j<=30) area *= .12;
      return Math.min(255, Math.round(64*Math.sqrt(area)));
    });
    return { told, more };
  }
  const many = KEYS[1] - KEYS[0] + 1, at_ = many + LAID + 3 + 11 /* (its pedals, and a bit for each key's blows: PreparedPiano.h) */, told = Array(15).fill(0), more = Array(at_ + 3 * many + 11 + 4 * 46 + 1).fill(0);
  const lid = meant(dial(kind(t.kind), 'LID'), value(t, 'LID'));
  more[more.length - 1] = [1,57,158,255][Math.round(lid)];
  for (let i = 90 - KEYS[0]; i < many; ++i) more[at_ + 2 * many + i] = 15 << 4; // (after the wear, how far each key is down and its damper up: the top ones have none)
  for (const [what, which, how] of t.worn || []) {
    const a = at_ + which - KEYS[0], b = a + many, n = which < 29 ? 1 : which < 34 ? 2 : 3, to = Math.floor(how * 2.55 + 0.5), many_ = 2 ** n - 1;
    if (what === 'crack') told[1] = how / 100; else if (what === 'leg') told[2] |= to >= 255 ? 1 << which : 0;
    else if (what === 'string') { const went = (how >= 8 ? how & 7 : 2 ** Math.min(3, how) - 1) & many_; more[a] |= went & 3; more[b] |= (went & 4) << 1; } else if (what === 'damper') { more[a] |= 4; more[b + many] = 15 << 4; } else if (what === 'hammer') more[a] |= 8; else if (what === 'key') more[at_ + 3 * many + (which - KEYS[0] >> 3)] |= 1 << (which - KEYS[0] & 7);
    else if (what === 'fray') more[a] |= (to < 40 ? 0 : to < 110 ? 1 : to < 190 ? 2 : 3) << 4;
    else if (what.startsWith('tune')) { const far = Math.abs(how) * (what === 'tune' ? 0.7 + 0.3 * (n - 1) : +what[4] <= n ? 1 : 0), as = far < 12 ? 0 : far < 50 ? 1 : far < 160 ? 2 : 3; if (as > more[a] >> 6) more[a] = (more[a] & 63) | as << 6; }
    else if (what === 'felt') more[b] |= to >> 5; else if (what === 'wire') more[b] |= (how & 128) | (1 + Math.floor((how & 127) * 6 / 127)) << 4;
  }
  // (how it hangs without a leg, and what of its lid is there: PianoLife::builds)
  if (told[2]) { const g = [0, 1, 2].map(i => told[2] >> i & 1), y = [11, 11, 50].map((d, i) => g[i] ? -0.97 * d * (i < 2 && g[0] && g[1] ? 0.5 : 1) : 0), c = (y[1] - y[0]) / 134.8, b = (y[2] - y[0] - c * 41.4) / 213; told[3] = y[0] + b * 114 + c * 67.4; told[13] = b; told[14] = c; }
  for (const q of t.broken || []) if (q.length === 4 && (q[0] === 0 || q[0] === 1)) told[12] += q[0] ? (31 & ~q[1]) * 2 ** 18 : 0x3ffff & ~q[1];
  return { told, more };
};
// ----------------------------------------------------------------------- a roll of paper: { name, length, from (in sixteenths of the song), again
// (it goes round), notes: [at, note, long, how hard, ...] in one list, tears: [[where in the paper, over which key, how large 1..100]] }.
// Notes 0 and 1 are the holes at its edge, for the loud pedal and the soft one
const HOLES = 4000, TEARS = 24, clean = new WeakSet(), r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
/** @param {any} r */
const paper = r => {
  if (!r || !Array.isArray(r.notes) || r.notes.length < 4) return null; if (clean.has(r)) return r;
  const all = /** @type {number[][]} */ ([]); for (let i = 0; i + 3 < r.notes.length; i += 4) { const [at_, n, l, v] = r.notes.slice(i, i + 4).map(Number); if (at_ >= 0 && at_ < 65536 && n >= 0 && n < 128 && l > 0) all.push([r2(at_), Math.round(n), r2(clamp(l, 0.05, 256)), Math.round(clamp(num(v, 90), 0, 127))]); }
  if (!all.length) return null; all.sort((a, b) => a[0] - b[0] || a[1] - b[1]); all.length = Math.min(all.length, HOLES);
  const length = r2(clamp(num(r.length, 0) || Math.ceil(Math.max(...all.map(q => q[0] + q[2])) / 16) * 16, 1, 65536));
  const out = { name: String(r.name || '').slice(0, 60), length, from: r2(clamp(num(r.from, 0), 0, 65536)), again: r.again ? 1 : 0, notes: all.flat(),
    ...(r.tears?.length ? { tears: r.tears.slice(0, TEARS).filter(Array.isArray).map((/** @type {any} */ q) => [r2(clamp(num(q[0], 0), 0, length)), clamp(Math.round(num(q[1], 60)), KEYS[0], KEYS[1]), Math.round(clamp(num(q[2], 30), 1, 100))]) } : {}) };
  clean.add(out); return out;
};
/** the parts of a score (S88Score, S88MidiFile) as holes: its times are quarters, the paper's are sixteenths. pedal: the loud pedal as
 *  the file has it, or, for notes that have none, down through each bar and up as the next begins */
const punched = (/** @type {any[]} */ parts, /** @type {any} */ o = {}) => {
  const out = /** @type {number[]} */ ([]); let end = 0;
  for (const p of parts) if (!p.drums) {
    for (const n of p.notes || []) { out.push(n.t * 4, n.n, Math.max(0.2, n.d * 4), n.v ?? 90); end = Math.max(end, (n.t + n.d) * 4); }
    const l = p.pedal || []; for (let i = 0; i < l.length; ++i) if (l[i][1] && !(i && l[i - 1][1])) { let k = i + 1; while (k < l.length && l[k][1]) ++k; const to = k < l.length ? l[k][0] : end / 4; if (to > l[i][0]) out.push(l[i][0] * 4, 0, (to - l[i][0]) * 4, 100); }
  }
  if (o.pedal && !parts.some(p => p.pedal?.length)) for (let b = 0; b < end - 1; b += 16) out.push(b + 0.4, 0, 15, 100);
  return { name: o.name || '', length: Math.max(16, Math.ceil(end / 16 - 1e-6) * 16), from: o.from || 0, again: o.again ? 1 : 0, notes: out };
};
/** the holes as the piano reads them: its own keys, no hole running into the next one over the same pipe, and what is torn open besides @param {any} r */
const holes = r => {
  const all = /** @type {number[][]} */ ([]), some = (/** @type {number} */ x) => { x = Math.imul(x ^ x >>> 16, 0x7feb352d); x = Math.imul(x ^ x >>> 15, 0x846ca68b); return ((x ^ x >>> 16) >>> 8) / 16777216; }; let parts = -1;
  for (let i = 0; i < r.notes.length; i += 4) { let n = r.notes[i + 1]; if (n > 1) { while (n < KEYS[0]) n += 12; while (n > KEYS[1]) n -= 12; } all.push([r.notes[i], n, r.notes[i + 2], r.notes[i + 3]]); }
  for (const [at_, key, size] of r.tears || []) {
    if (size >= 96) { parts = parts < 0 ? at_ : Math.min(parts, at_); continue; }
    const wide = 1.5 + size * 0.24, deep = 0.4 + size * 0.05; // (ragged, and widest in its middle)
    for (let n = Math.ceil(key - wide); n <= key + wide; ++n) { if (n < KEYS[0] || n > KEYS[1]) continue; const u = (n - key) / wide, c = some(n * 911 + Math.round(at_ * 100)), l = deep * (1 - u * u) * (0.55 + 0.6 * c); if (l > 0.08) all.push([Math.max(0, at_ - l / 2 + (c - 0.5) * 0.7), n, l, 54 + 40 * c]); }
  }
  all.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const last = /** @type {Record<number, number[]>} */ ({}), out = /** @type {number[][]} */ ([]);
  for (const q of all) { const p = last[q[1]]; if (p && p[0] + p[2] > q[0] - 0.12) { p[2] = q[0] - p[0] - 0.12; if (p[2] < 0.08) { p[2] = Math.max(p[0] + p[2], q[0] + q[2]) - p[0]; if (p[2] < 0.08) p[2] = 0.08; continue; } } out.push(last[q[1]] = q); }
  return { length: r.length, from: r.from, again: r.again, parts, holes: out.slice(0, 4096).map(q => [r2(q[0]), q[1], r2(q[2]), Math.round(q[3])]) };
};
// ----------------------------------------------------------------------- what was thrown and lies about: [what, on which thing or -1, x, y, z of its
// middle, as that thing has it, and how it lies: x y z w]. How it came there is ui/table/throw.js
const THROWS = ['brick', 'ball', 'coin', 'mallet', 'axe', 'shot'], ABOUT = 12, SIZES = /** @type {Record<string, number[]>} */ ({ brick: [21.5, 6.5, 10.2, 2300], ball: [2, 6.6, 2, 58], coin: [2.5, 0.2, 2.5, 9], mallet: [30, 5.8, 10.5, 430], axe: [52, 2.6, 17, 1720], shot: [2, 6.6, 2, 400] });
const thrown_ = (/** @type {any} */ l, /** @type {(slot: number) => any} */ at_) => (Array.isArray(l) ? l : []).filter(q => Array.isArray(q) && THROWS.includes(q[0]) && q.length === 9 && q.slice(1).every(Number.isFinite) && (q[1] === -1 || at_(q[1])) && Math.hypot(...q.slice(5)) > 0.5).slice(-ABOUT);
/** one that lies there, as it is in the room: { x, y (its height), z, q }, as the picture has it. null: what it lay on is gone @param {any} s @param {any[]} q */
const lyingAt = (s, q) => {
  const t = q[1] >= 0 ? at(s, q[1]) : null; if (q[1] >= 0 && !t) return null; const a = t ? t.turn * Math.PI / 180 : 0, c = Math.cos(a), n = Math.sin(a), y = Math.sin(-a / 2), w = Math.cos(a / 2);
  return { x: (t ? t.x : 0) + q[2] * c - q[3] * n, y: q[4], z: (t ? t.y : 0) + q[2] * n + q[3] * c, q: { x: w * q[5] + y * q[7], y: w * q[6] + y * q[8], z: w * q[7] - y * q[5], w: w * q[8] - y * q[6] } };
};
/** all of them, for the engine (Spec::thrown): which, where, and how it lies as the engine has it @param {any} s */
const lain = s => (s.thrown || []).map((/** @type {any} */ q) => { const p = lyingAt(s, q); return p ? [THROWS.indexOf(q[0]), p.x, p.z, p.y, -p.q.x, -p.q.z, -p.q.y, p.q.w] : null; }).filter(Boolean);
/** those that lie on this one, for the engine (Put::rests): x, y, how high their underside is, half as long, half as wide, which way, grams @param {any} s @param {number} slot */
const rests = (s, slot) => (s.thrown || []).filter((/** @type {any} */ q) => q[1] === slot).map((/** @type {any} */ q) => {
  const [w, h, d, grams] = SIZES[q[0]], [x, y, z, o] = q.slice(5), X = [1 - 2 * (y * y + z * z), 2 * (x * y + o * z), 2 * (x * z - o * y)], Y = [2 * (x * y - o * z), 1 - 2 * (x * x + z * z), 2 * (y * z + o * x)], Z = [2 * (x * z + o * y), 2 * (y * z - o * x), 1 - 2 * (x * x + y * y)];
  const c = Math.hypot(X[0], X[2]) > 0.3 ? X : Z, a = Math.atan2(c[2], c[0]), over = (/** @type {number} */ p, /** @type {number} */ r) => [[X, w], [Y, h], [Z, d]].reduce((n, [v, l]) => n + Math.abs(/** @type {number[]} */ (v)[0] * p + /** @type {number[]} */ (v)[2] * r) * /** @type {number} */ (l) / 2, 0);
  return [q[2], q[3], q[4] - (Math.abs(X[1]) * w + Math.abs(Y[1]) * h + Math.abs(Z[1]) * d) / 2, over(Math.cos(a), Math.sin(a)), over(-Math.sin(a), Math.cos(a)), a, grams, s.thrown.indexOf(q)].map(v => Math.round(v * 1000) / 1000);
});
/** whether it can be ruined, in the engine's bodies or in its own way */
const hurts = (/** @type {any} */ k) => !!(k.wears || k.breaks);
const worn_ = (/** @type {any} */ k, /** @type {any} */ t) => { if (!hurts(k)) return {}; const l = k.wears ? wearing(t.worn, k.wear) : [], m = clamp(num(t.mends, 0) | 0, 0, 1e6); return { ...(l.length ? { worn: l } : {}), ...broken_(k, t.broken), ...(m ? { mends: m } : {}) }; };
/** what is made of something else than usual: { PART: material, 'PART.3': material of the third one alone } @param {any} k @param {any} t @returns {any} */
const madeOf = (k, t) => {
  if (!k.made || !t.made) return {}; const l = /** @type {Record<string, string>} */ ({});
  for (const q of k.made) {
    const ok = (/** @type {string} */ id) => (q.of.includes(t.made[id]) ? t.made[id] : null), all = ok(q.part) || q.of[0]; if (all !== q.of[0]) l[q.part] = all;
    if (q.many > 1) for (let i = 0; i < q.many; ++i) { const one = ok(q.part + '.' + i); if (one && one !== all) l[q.part + '.' + i] = one; }
  }
  return Object.keys(l).length ? { made: l } : {};
};
/** the material of a part, of the one by this number if there are several @param {any} t @param {string} part @param {number} [one] @returns {string} */
const material = (t, part, one) => (one != null && t.made?.[part + '.' + one]) || t.made?.[part] || kind(t.kind).made.find((/** @type {any} */ q) => q.part === part).of[0];
const rolled = (/** @type {any} */ k, /** @type {any} */ t) => { const r = k.roll ? paper(t.roll) : null; return r ? { roll: r } : {}; };
/** any object, as a table it can be @param {any} s @param {any[]} [loop] the tape's solids, about its machine */
/** the room about it (docs/ROOM.md): how wide, deep and high in cm, what its walls are, and how much of it is heard: 0 the near microphones alone, 100 the pair alone. null: there is none @param {any} q */
const roomOf = q => (q && typeof q === 'object' ? { w: clamp(Math.round(num(q.w, 800)), 200, 4000), d: clamp(Math.round(num(q.d, 600)), 200, 4000), h: clamp(Math.round(num(q.h, 300)), 200, 1500), walls: WALLS.includes(q.walls) ? q.walls : 'WOOD', mix: clamp(num(q.mix, 50), 0, 100) } : null);
const WALLS = Object.keys(root.S88RoomFinishes || {});
/** A lab socket, or a synth's case [wide, deep, high] in cm, and its loudspeaker [x, y, degrees] from the middle of it: beside it if nobody put it elsewhere @param {any} k @param {any} t */
const seqKinds = ['stepseq', 'drumgrid'];
const seqLimits = { page:[0,15], rows:[0,1], dir:[0,3], start:[0,255], end:[1,256],
  divNum:[1,16], divDen:[1,16], rowMode:[0,2], pad:[0,15] };
function sequence(q = {}) {
  const track = clamp(num(q.track,-1)|0,-1,31);
  const seq = { track, start:0, end:256, ...(q.follow === true && {follow:true}), ...(track >= 0 && q.auto === true && {auto:true}) };
  for (const [key,[lo,hi]] of Object.entries(seqLimits))
    seq[key] = clamp(num(q[key], key === 'end' ? 256 : lo)|0,lo,hi);
  seq.end = Math.max(seq.start+1,seq.end);
  return seq;
}
// Patch leads have no audio bypass. Clock inputs take one plug, with no feedback.
function cableError(at, cables, row) {
  const [from,port,to,input,kind] = row;
  const a = at(from), b = at(to);
  if (!a || !b || (kind !== 'mod' && input !== 0) || !Number.isInteger(port) || port < 0) return 'ports';
  if (from === to) return 'loop';
  if (kind === 'note') {
    if (!a.seq || port || !(b.kind === 'synth' || b.kind === 'speaker' || root.S88Tabletop?.stands?.PLAYED.includes(b.kind))) return 'ports';
  } else if (kind === 'mod') {
    if (a.kind !== 'stepseq' || a.seq.track < 0 || port || b.kind !== 'synth' ||
        !Number.isInteger(input) || input < 0 || input > 3) return 'ports';
    return cables.some(c => c[4] === kind && c[2] === to && c[3] === input) ? 'duplicate' : '';
  } else if (kind === 'clock') {
    if (!b.seq || !(a.seq || ['stepgears','mainspring'].includes(a.kind)) ||
        port >= (a.kind === 'stepgears' ? 6 : 1)) return 'ports';
    let slot = from;
    for (let i=0; i<=cables.length; ++i) {
      const prev = cables.find(c => c[4] === 'clock' && c[2] === slot);
      if (!prev) break;
      slot = prev[0];
      if (slot === to) return 'loop';
    }
  } else return 'ports';
  return cables.some(c => c[4] === kind && c[2] === to && (kind === 'clock' || c[0] === from)) ? 'duplicate' : '';
}
const fittingOf = (k, t) => {
  const txSlot = t && t.transform && typeof t.transform === 'object' && root.S88Transforms ? { transform: root.S88Transforms.normalize(t.transform) } : {};
  if (seqKinds.includes(k.id)) return { seq:sequence(t.seq || {}), ...txSlot };
  if (k.id !== 'synth') return txSlot; const n = (/** @type {any} */ q, /** @type {number} */ i, /** @type {number} */ d, /** @type {number} */ lo, /** @type {number} */ hi) => r1(clamp(num(q?.[i], d), lo, hi));
  const box = [n(t.box, 0, k.size[0], 5, 600), n(t.box, 1, k.size[1], 5, 300), n(t.box, 2, k.size[2], 2, 300)], h = t.horn;
  return { box, horn: [n(h, 0, box[0] / 2 + HORN[0] / 2 + 6, -FAR, FAR), n(h, 1, -box[1] / 2 + HORN[1] / 2, -FAR, FAR), n(h, 2, 0, -180, 180)], ...(typeof t.knob === 'string' && t.knob ? { knob: t.knob.slice(0, 80) } : {}), ...(t.hears ? { hears: 1 } : {}), ...txSlot };
};
const state = (s, loop) => {
  s = s || {};
  const used = new Set(), one = new Set();
  const things = (s.things || []).filter((/** @type {any} */ t) => {
    const k = t && kind(t.kind);
    if (!k || used.size >= MOST || used.has(t.slot) || !(t.slot >= 0 && t.slot < MOST) || (k.one && one.has(k.id))) return false;
    used.add(t.slot); one.add(k.id);
    return true;
  }).map((/** @type {any} */ t) => {
    const k = kind(t.kind), set = /** @type {Record<string, number>} */ ({});
    for (const d of k.dials) if (t.set && t.set[d.id] != null) set[d.id] = clamp(num(t.set[d.id], d.rest), 0, 100);
    const video = (k.id === 'screen' || k.id === 'projector' || k.id === 'monitor' || k.id === 'scope' || k.id === 'videosynth') && t.video;
    return { ...(video ? { video } : {}), slot: t.slot | 0, kind: t.kind, x: r1(clamp(num(t.x, 0), -FAR, FAR)), y: r1(clamp(num(t.y, 0), -FAR, FAR)), turn: facing(k.id, t.turn), set, ...(k.gear && Math.abs(t.side) === 1 ? { side: t.side } : {}), ...(k.pins ? { pins: pegs(t.pins || k.pegs || [0, 4, 8, 12].map(q => [q, 80])) } : {}), ...(k.lays ? { lies: lying(k, t.lies) } : {}), ...worn_(k, t), ...rolled(k, t), ...madeOf(k, t), ...fittingOf(k, t), ...(Array.isArray(t.patched) && { patched:t.patched }) };
  });
  const at = (/** @type {number} */ slot) => things.find((/** @type {any} */ t) => t.slot === slot);
  const cables = [];
  if (Array.isArray(s.cables)) for (const row of s.cables) {
    if (Array.isArray(row) && !cableError(at,cables,row)) cables.push(row.slice(0,5));
  }
  for (const t of things) if (t.patched) {
    t.patched = [...new Set(t.patched.filter(slot => at(slot)?.seq))];
    if (!t.patched.length) delete t.patched;
  }
  const seen = new Set();
  const strings = (s.strings || []).filter((/** @type {any} */ q) => {
    const a = q && at(q[0]), b = q && at(q[2]); if (!a || !b || a === b) return false;
    const A = kind(a.kind), B = kind(b.kind), belt = !!q[5], key = q.slice(0, 4).join() + belt;
    if (seen.has(key) || (belt ? !A.belt || !B.belt : !(q[1] < A.outs.length) || !(q[3] < B.ins.length))) return false;
    seen.add(key); return true;
  }).map((/** @type {any} */ q) => [q[0], q[1] | 0, q[2], q[3] | 0, clamp(num(q[4], 100), 0, 100), q[5] ? 1 : 0]);
  // Keep a new solo Table's default stereo pair with the lifted outlet.
  // Existing placements and a band's room pair are world coordinates.
  const [mx, my, mh] = things.length === 1 && kind(things[0].kind).holder?.shift || [0,0,0];
  const mics = [0, 1].map(i => { const m = (s.mics || [])[i] || [mx + (i ? 22 : -22), 62 + my, 45 + mh]; return [r1(num(m[0], 0)), r1(num(m[1], 60)), r1(clamp(num(m[2], 45), 5, 220))]; });
  const pour = Array.isArray(s.pour) && s.pour.length === 3 && s.pour.every(Number.isFinite)
    && s.pour[2] > 0 ? [s.pour[0], s.pour[1], Math.min(1000, s.pour[2])] : null;
  const thrown = thrown_(s.thrown, at), flings = flung(s.flings, at, s, strings), walk = walked(s.walk);
  const gestures = (s.gestures || []).filter((/** @type {any} */ g) => { const t = g && at(g[0]); return t && dial(kind(t.kind), g[1]) && Array.isArray(g[2]) && g[2].length > 1 && g[2].every(Number.isFinite); });
  const ears = things.find((/** @type {any} */ t) => t.slot === s.chosen && playable(t.kind));
  return settled({ v: VERSION, ...(pour ? { pour } : {}), from: s.from === 'KEYS' ? 'KEYS' : 'TRACK', things, ...(cables.length && { cables }), strings, chosen: ears ? ears.slot : (things.find((/** @type {any} */ t) => playable(t.kind)) || { slot: -1 }).slot,
    ...(s.flingVersion === 1 ? { flingVersion: 1 } : {}),
    ...(s.direct ? { direct:1 } : {}), mics, bars: [1, 2, 4, 8, 16, 32, 64].includes(s.bars) ? s.bars : 4, level: clamp(num(s.level, 100), 0, 200),
    ...(s.knocks == null ? {} : { knocks: clamp(num(s.knocks, 100), 0, 100) }), cloth: s.cloth ? 1 : 0, seed: clamp(num(s.seed, 1) | 0, 1, 9999), light: clamp(num(s.light, 80), 0, 100), ...(STYLES.indexOf(s.style) > 0 ? { style: s.style } : {}), ...(gestures.length ? { gestures } : {}), ...(thrown.length ? { thrown } : {}), ...(flings.length ? { flings } : {}), ...(walk.some(q => q.length) ? { walk } : {}), ...(s.room ? { room: roomOf(s.room) } : {}) }, loop || []);
};
/** how the room is drawn: as in a photograph (left out of a state), or by hand. The renderer knows each by its place in this list */
const STYLES = ['PHOTO', 'MODEL', 'CARTOON', 'PRINT', 'PEN', 'LITHO'];
/** the ends of strings that stand on the table as things do, and are no instrument */
const plain = (/** @type {string} */ id) => id === 'in' || id === 'out';
/** can the notes go to it? Not to a way in or out, a screen or a cabinet @param {string} id */
const playable = id => !plain(id) && !['screen','projector','cloth','glitch'].includes(id) && id !== 'rack' && id !== 'baffle' && id !== 'desk' && id !== 'looper' && !seqKinds.includes(id);
const r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000, FLINGS = 512, WALK = 64;
/** A place left blank means release it where it stands. @param {any} t */
const throwable = t => {
  const k = t && kind(t.kind);
  return !['fan', 'airbed', 'the-drop'].includes(t?.kind) && k?.native && k.grams > 0 && k.outs.length && k.solids.length && k.solids.length <= 64;
};
/** @param {any} s @param {any} t @param {any[]} q @param {any[]} strings */
const launch = (s, t, q, strings) => {
  if (!throwable(t) || ![2, 5, 8, 11].includes(q.length) ||
      strings.some(a => a[5] && (a[0] === t.slot || a[2] === t.slot))) return false;
  if (!Number.isFinite(q[0]) || q[0] < 0 || r3(q[0]) >= (s.bars || 4) * 16 ||
      !q.slice(5).every(Number.isFinite)) return false;
  const way = q.slice(5, 8).map(r3), spin = q.slice(8).map(r3);
  if (Math.hypot(...way) > 1200 || Math.hypot(...spin) > (kind(t.kind).grams >= 300000 ? 8 : 24)) return false;
  const from = q.slice(2, 5);
  const stand = from.every(v => v === null);
  if (!stand && !from.every(Number.isFinite)) return false;
  const room = s.room && roomOf(s.room);
  const [x, y, z] = stand ? [t.x, t.y, 0] : from.map(r3);
  return Math.abs(x) < Math.min(1800, (room?.w || 3600) / 2) &&
    Math.abs(y) < Math.min(1800, (room?.d || 3600) / 2) && z >= 0 && z <= (room?.h || 1800);
};
/** @param {any} l @param {(i:number)=>any} find @param {any} s @param {any[]} strings */
const flung = (l, find, s, strings) => {
  const used = new Set();
  return (Array.isArray(l) ? l : []).filter(q => {
    if (!Array.isArray(q) || !Number.isInteger(q[1]) || !Number.isFinite(q[0])) return false;
    if (THROWS[q[1]]) return q.length >= 8 && q.every(Number.isFinite);
    return q[1] >= 100 && launch(s, find(q[1] - 100), q, strings);
  }).map(q => [r3(Math.max(0, q[0])), ...q.slice(1, 11).map((/** @type {number} */ v) => v === null ? null : r3(v))])
    .sort((a, b) => a[0] - b[0]).filter(q => q[1] < 100 || (!used.has(q[1]) && used.add(q[1]))).slice(0, FLINGS);
};
/** where each microphone is carried: two lists of [when in sixteenths, x, y, z] @param {any} w */
const walked = w => [0, 1].map(m => (Array.isArray(w?.[m]) ? w[m] : []).filter((/** @type {any} */ q) => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite))
  .map((/** @type {number[]} */ q) => [r3(Math.max(0, q[0])), r1(clamp(q[1], -FAR, FAR)), r1(clamp(q[2], -FAR, FAR)), r1(clamp(q[3], 5, 220))]).sort((/** @type {number[]} */ a, /** @type {number[]} */ b) => a[0] - b[0]).slice(0, WALK));
const at = (/** @type {any} */ s, /** @type {number} */ slot) => s.things.find((/** @type {any} */ t) => t.slot === slot) || null;
// Number like names in floor order once for all the rows of a view.
const labels = new WeakMap();
/** @param {any} t */
const titleOf = t => {
  const k = kind(t.kind), d = k.pins && dial(k,'STRIKES');
  if ((t.kind === 'singer' || t.kind === 'baritone') && root.S88Tabletop.stands?.figure) {
    const { figure, calledAs } = root.S88Tabletop.stands;
    return calledAs(t.kind, figure(t.slot));
  }
  return d ? shown(d,value(t,'STRIKES')) : k.title;
};
/** @param {any} s @returns {Map<number,string>} */
const namesOf = s => {
  // A voice card can change on its track without replacing the room.
  const tracks = root.S88?.song?.tracks, cached = labels.get(s.things);
  if (cached && cached.tracks === tracks) return cached.names;
  const names = new Map(), groups = new Map();
  for (const t of s.things) {
    const title = titleOf(t), key = t.kind + ':' + title;
    const group = groups.get(key) || {first:t.slot,count:0};
    if (++group.count === 2) names.set(group.first,title + ' 1');
    names.set(t.slot,group.count > 1 ? title + ' ' + group.count : title);
    groups.set(key,group);
  }
  labels.set(s.things,{tracks,names});
  return names;
};
/** @param {any} s @param {any} t @returns {string} */
const called = (s,t) => {
  // The HUD also asks about a preview that is not on the floor.
  const own = titleOf(t);
  const same = s.things.filter((/** @type {any} */ x) => x.kind === t.kind && titleOf(x) === own);
  return same.length > 1 ? own + ' ' + (same.findIndex((/** @type {any} */ x) => x.slot === t.slot) + 1) : own;
};
/** the slot of a thing said by its number or its name; null: there is none @param {any} s @param {unknown} said */
const slotFor = (s, said) => { if (typeof said !== 'string' || /^\d+$/.test(said.trim())) return Number(said); const n = said.trim().toLowerCase(), l = s.things.filter((/** @type {any} */ t) => [called(s, t), kind(t.kind).title, t.kind].some(x => x.toLowerCase() === n)); return l.length ? l[0].slot : null; };
const value = (/** @type {any} */ t, /** @type {string} */ id) => { const d = dial(kind(t.kind), id); return d ? t.set[id] ?? d.rest : 0; };

/** The case on its castors, for the drawing and the next throw.
 * @param {any} t @param {any} now */
const onCastors = (t, now) => {
  const p = t?.kind === 'piano' && now?.things?.[t.slot];
  if (!p || !(p[13] || p[14])) return t;
  const a = t.turn * Math.PI / 180;
  return { ...t, x: t.x + p[13] * Math.cos(a), y: t.y + p[13] * Math.sin(a), turn: t.turn + p[14] * 180 / Math.PI };
};

/** where microphone M is by then (sixteenths into the Room's own round): as the engine carries it (Tabletop.cpp, micAt) @param {any} s @param {number} m @param {number | null | undefined} pos */
const carried = (s, m, pos) => {
  const l = s.walk?.[m]; if (!l?.length || pos == null) return s.mics[m];
  const p = pos % (16 * s.bars), k = l.findIndex((/** @type {number[]} */ q) => q[0] > p); if (k === 0) return l[0].slice(1); if (k < 0) return l[l.length - 1].slice(1);
  const a = l[k - 1], b = l[k], f = (p - a[0]) / (b[0] - a[0]), e = f * f * (3 - 2 * f); return [1, 2, 3].map(i => a[i] + (b[i] - a[i]) * e);
};
// ======================================================================= placing
/** the place nearest to where a body of the table is to go, clear of all the others: [x, y] @param {any} s @param {any} b @param {any[]} loop */
const free = (s, b, loop, automatic = false) =>
  Solid.near(b, bodies(s, loop).filter(q => q.id !== b.id), belts(s), automatic ? 12 : undefined);
/** a thing or a microphone put somewhere, as near as there is room @param {any} s @param {string} id @param {number} x @param {number} y @param {any[]} loop */
const to = (s, id, x, y, loop) => free(s, { ...bodies(s, loop).find(b => b.id === id), x: clamp(x, -FAR, FAR), y: clamp(y, -FAR, FAR) }, loop);
/** the ends a string from here may go to: [[slot, end]] @param {any} s @param {number} slot @param {boolean} belt */
const fits = (s, slot, belt) => s.things.filter((/** @type {any} */ t) => t.slot !== slot).flatMap((/** @type {any} */ t) => { const k = kind(t.kind); return belt ? (k.belt ? [[t.slot, 0]] : []) : k.ins.map((/** @type {any} */ _, /** @type {number} */ e) => [t.slot, e]); });

// ======================================================================= what is done to it. Each gives a new table, or says why not
const put = (/** @type {any} */ s, /** @type {number} */ slot, /** @type {any} */ more, /** @type {any[]} */ loop = []) => state({ ...s, things: s.things.map((/** @type {any} */ t) => (t.slot === slot ? { ...t, ...more } : t)) }, loop);
/** the same, for what may change the size of a wheel: the train closes up again @param {any} s @param {number} slot @param {any} more @param {any[]} loop */
const grown = (s, slot, more, loop) => { const t = at(s, slot), next = { ...s, things: s.things.map((/** @type {any} */ o) => (o === t ? { ...t, ...more } : o)) }; return kind(t.kind).gear && steps(at(next, slot)) !== steps(t) ? resized(s, next, loop) : state(next, loop); };
/** what the rod of a cam leans on: { slot, key (the dial it moves), x, y (its end) }, or with no slot when nothing stands there. null for what has no rod @param {any} s @param {any} t */
const leans = (s, t) => {
  const k = kind(t.kind); if (!k.lever) return null; const a = t.turn * Math.PI / 180, d = arm(t) + k.lever, x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d; let best = null, near = LEANS;
  for (const o of s.things) {
    if (o.slot === t.slot || !kind(o.kind).dials.length) continue; const b = o.turn * Math.PI / 180, X = (x - o.x) * Math.cos(b) + (y - o.y) * Math.sin(b), Y = (y - o.y) * Math.cos(b) - (x - o.x) * Math.sin(b);
    for (const q of solidsOf(o)) { const box = q[0] === 'box', w = box ? q[4] / 2 : 0, h = box ? q[5] / 2 : 0, far = Math.hypot(Math.max(0, Math.abs(X - q[1]) - w), Math.max(0, Math.abs(Y - q[2]) - h)) - (box ? 0 : q[4]); if (far < near) { near = far; best = o; } }
  }
  if (!best) return { slot: -1, key: '', x, y };
  if (best.knob) return { slot: best.slot, key: best.knob, knob: true, x, y }; // (a synth's: a knob of its rack)
  const o = kind(best.kind), keys = [...new Set([o.main, ...o.handles.map((/** @type {any[]} */ q) => q[0]), ...o.dials.map((/** @type {any} */ q) => q.id)])].filter(id => { const q = dial(o, id); return q && (q.curve === 'linear' || q.curve === 'exp') && o.gear?.steps !== id; });
  const key = keys[Math.min(keys.length - 1, meant(dial(k, 'PUSHES'), value(t, 'PUSHES')))]; return key ? { slot: best.slot, key, x, y } : { slot: -1, key: '', x, y };
};
/** the racks in the room whose knob a rod turns, and those that hear the room: [{ t: whose rack, key, ear, room: the room's track }] @param {any} song */
const rods = song => {
  const raw = song.tracks.find((/** @type {any} */ x) => x?.host?.id === 'tabletop')?.host.state; if (!raw?.things?.some((/** @type {any} */ o) => o.knob || o.hears)) return []; const room = song.tracks.findIndex((/** @type {any} */ x) => x?.host?.id === 'tabletop'), s = state(raw), out = /** @type {any[]} */ ([]);
  for (const o of s.things) { const on = leans(s, o), t = on?.knob ? song.tracks.findIndex((/** @type {any} */ x) => x.stands === on.slot) : -1; if (t >= 0 && !out.some(q => q.t === t)) out.push({ t, key: /** @type {any} */ (on).key, room }); }
  for (const o of s.things) if (o.hears) { const t = song.tracks.findIndex((/** @type {any} */ x) => x.stands === o.slot), had = out.find(q => q.t === t); if (had) had.ear = true; else if (t >= 0) out.push({ t, key: '', ear: true, room }); }
  return out;
};
const LEANS = 5; // cm: from how near the end of a rod reaches what it pushes
/** what a pin of so high a place on a comb plays, as a note; null for a wheel that lifts a hammer (Comb.h, noteOf) @param {any} t @param {number} high @param {any} song */
const noteAt = (t, high, song) => {
  const k = kind(t.kind), v = (/** @type {string} */ id) => meant(dial(k, id), value(t, id)); if (!k.pins || !dial(k, 'TEETH')) return null;
  const n = v('TEETH'), tooth = clamp(Math.floor(high / 100 * n - 0.005), 0, n - 1), l = root.S88?.scaleSteps?.(song?.scale) || [0, 2, 4, 5, 7, 9, 11], d = v('DEGREE') - 1 + tooth;
  return 12 * (v('OCTAVE') + 1 + Math.floor(d / l.length)) + (song?.key | 0) + l[d % l.length];
};
/** how many holes a wheel has, or why it has none @param {any} s @param {number} slot */
const wheel = (s, slot) => { const t = at(s, slot); return !t ? why('not-there') : kind(t.kind).pins ? steps(t) : why('no-pegs'); };
// These dials store slot + 1. Keep a camera pointed and its clutches
// connected to the same things when a whole machine changes slots.
const references = (/** @type {string} */ id) => id==='screen' ? ['SHOWS'] : id==='camera'
  ? ['AIM', ...kind(id).dials.filter((/** @type {S88BenchDial} */ d)=>d.id.endsWith('FROM')).map((/** @type {S88BenchDial} */ d)=>d.id)] : [];

const ACTS = {
  /** a new thing, where there is room for it, tied to the way out if there is one */
  add(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const k = kind(a.kind); if (!k) return why('no-thing');
    if (k.one && s.things.some((/** @type {any} */ t) => t.kind === k.id)) return why('one-only');
    let slot = 0; while (at(s, slot)) ++slot;
    if (slot >= MOST) return why('full');
    const grand = k.id === 'robot' && s.things.find((/** @type {any} */ t) => t.kind === 'piano');
    const turn = facing(k.id, a.turn ?? grand?.turn ?? k.faces);
    const angle = grand ? grand.turn * Math.PI / 180 : 0;
    const automatic = a.x == null && a.y == null;
    const [x, y] = free(s, {
      id: 'g' + slot, turn,
      x: clamp(num(a.x, grand ? grand.x - 184 * Math.cos(angle) : 0), -FAR, FAR),
      y: clamp(num(a.y, grand ? grand.y - 184 * Math.sin(angle) : 0), -FAR, FAR),
      solids: k.id === 'tape' ? [...k.solids, ...loop] : solidsOf({ kind: k.id, set: {}, ...fittingOf(k, a) }),
    }, loop, automatic);
    const out = s.things.find((/** @type {any} */ t) => t.kind === 'out');
    const strings = out && k.id !== 'looper' && k.outs.length && !k.plain && k.shelf !== 'singers' ? [...s.strings, [slot, 0, out.slot, 0, 100, 0]] : s.strings;
    const placed = state({ ...s, things: [...s.things, { slot, kind: k.id, x, y, turn, set: a.set || {}, ...fittingOf(k, a) }], strings, chosen: plain(k.id) || ['tape','rack','baffle','desk','looper',...seqKinds,'screen','projector','cloth','glitch','monitor','videosynth','scope'].includes(k.id) ? s.chosen : slot }, loop);
    return automatic ? placed : tooth(placed, [slot], loop);
  },
  /** all the things of a whole table to start from, put beside what is here: a machine added at one go */
  bring(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const p = START.find((/** @type {any} */ q) => q.id === a.preset); if (!p) return why('no-preset');
    const more = state(p), things = more.things.filter((/** @type {any} */ t) => !plain(t.kind) && !(kind(t.kind).one && s.things.some((/** @type {any} */ o) => o.kind === t.kind)));
    if (!things.length) return why('no-preset'); if (s.things.length + things.length > MOST) return why('full');
    const used = new Set(s.things.map((/** @type {any} */ t) => t.slot)), slots = new Map(); let next = 0; for (const t of things) { while (used.has(next)) ++next; used.add(next); slots.set(t.slot, next); }
    const edge = (/** @type {any[]} */ l, /** @type {number} */ way) => Math.max(0, ...l.map(t => way * t.x + Math.max(...sizeOf(t).slice(0, 2)) / 2 + 2)), dx = s.things.some((/** @type {any} */ t) => !plain(t.kind)) ? r1(edge(s.things, 1) + edge(things, -1)) : 0;
    // what was led to the way out of its own table is led to this one's
    const ends = new Map(slots); for (const t of more.things) if (plain(t.kind)) { const o = s.things.find((/** @type {any} */ q) => q.kind === t.kind); if (o) ends.set(t.slot, o.slot); }
    const brought = (/** @type {any} */ t) => {
      for(const key of references(t.kind)) {
        const at=Math.round(value(t,key)*.64)-1;
        if(slots.has(at)) t={...t,set:{...t.set,[key]:(slots.get(at)+1)*100/64}};
      }
      const m=/^(camera|synth|scope):(\d+)$/.exec(t.video?.channel);
      if (m) t={...t,video:{channel:slots.has(+m[2]) ? m[1]+':'+slots.get(+m[2]) : ''}};
      return t;
    };
    return state({ ...s, things: [...s.things, ...things.map(brought).map((/** @type {any} */ t) => ({ ...t, slot: slots.get(t.slot), x: t.x + dx,
      ...(/^(synth|scope):/.test(t.video?.clip) ? { video: { ...t.video, clip: slots.has(+t.video.clip.slice(6)) ? t.video.clip.slice(0,6) + slots.get(+t.video.clip.slice(6)) : undefined } } : {}) }))], chosen: slots.get(things[0].slot),
      strings: [...s.strings, ...more.strings.filter((/** @type {any} */ q) => ends.has(q[0]) && ends.has(q[2]) && (slots.has(q[0]) || slots.has(q[2]))).map((/** @type {any} */ q) => [ends.get(q[0]), q[1], ends.get(q[2]), ...q.slice(3)])] }, loop);
  },
  /** a thing taken off, and its strings with it. What led in is led on, so the sound is not lost */
  take(/** @type {any} */ s, /** @type {any} */ a) {
    if (!at(s, a.slot)) return why('not-there');
    const into = s.strings.filter((/** @type {any} */ q) => q[2] === a.slot && !q[5]), on = s.strings.filter((/** @type {any} */ q) => q[0] === a.slot && !q[5]);
    const past = into.flatMap((/** @type {any} */ q) => on.map((/** @type {any} */ o) => [q[0], q[1], o[2], o[3], Math.min(q[4], o[4]), 0]));
    return state({ ...s, things: s.things.filter((/** @type {any} */ t) => t.slot !== a.slot).map((/** @type {any} */ t) => {
      for(const key of references(t.kind)) if(Math.round(value(t,key)*.64)===a.slot+1)
        t={...t,set:{...t.set,[key]:0}};
      const refs = ['camera:' + a.slot, 'synth:' + a.slot, 'scope:' + a.slot];
      if (refs.includes(t.video?.channel)) return {...t,video:undefined};
      if (!refs.includes(t.video?.clip)) return t;
      const { clip, ...video } = t.video;
      return { ...t, video };
    }), strings: [...s.strings.filter((/** @type {any} */ q) => q[0] !== a.slot && q[2] !== a.slot), ...past] });
  },
  move(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const t = at(s, a.slot); if (!t) return why('not-there');
    const [x, y] = to(s, 'g' + t.slot, num(a.x, t.x), num(a.y, t.y), loop);
    return tooth(put(s, t.slot, { x, y }, loop), [t.slot], loop);
  },
  /** a wheel and all that turns with it, moved together as far as there is room */
  shift(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const t = at(s, a.slot); if (!t) return why('not-there');
    const train = trains(s), mine = train[t.slot], go = new Set(s.things.filter((/** @type {any} */ o) => o === t || (mine && train[o.slot]?.root === mine.root)).map((/** @type {any} */ o) => o.slot)), all = bodies(s, loop), rest = all.filter(b => !go.has(+b.id.slice(1)) || b.id[0] !== 'g'), own = all.filter(b => !rest.includes(b));
    const dx = clamp(num(a.x, t.x), -FAR, FAR) - t.x, dy = clamp(num(a.y, t.y), -FAR, FAR) - t.y, by = (/** @type {number} */ f) => [r1(dx * f), r1(dy * f)], fits_ = (/** @type {number} */ f) => { const [u, v] = by(f); return own.every(b => Solid.clear({ ...b, flat: undefined, x: b.x + u, y: b.y + v }, rest)); };
    let f = 1; while (f > 0.01 && !fits_(f)) f *= 0.8; if (f <= 0.01) return s; const [u, v] = by(f);
    return state({ ...s, things: s.things.map((/** @type {any} */ o) => (go.has(o.slot) ? { ...o, x: o.x + u, y: o.y + v } : o)) }, loop);
  },
  /** it turns, and gives way if it turned into something */
  turn(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const t = at(s, a.slot); if (!t) return why('not-there');
    const q = { ...s, things: s.things.map((/** @type {any} */ e) => (e === t ? { ...t, turn: Math.round(num(a.value, 0)) } : e)) }, [x, y] = to(q, 'g' + t.slot, t.x, t.y, loop);
    return tooth(put(q, t.slot, { x, y }, loop), [t.slot], loop);
  },
  /** many put down at once, where a hand's shove left them (ui/table/hands.js) */
  place(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const go = new Map((a.things || []).map((/** @type {any} */ q) => [q[0], q])), mics = new Map((a.mics || []).map((/** @type {any} */ q) => [q[0], q]));
    return tooth(state({ ...s, things: s.things.map((/** @type {any} */ t) => { const q = go.get(t.slot); return q ? { ...t, x: q[1], y: q[2], turn: q[3] } : t; }), mics: s.mics.map((/** @type {any} */ m, /** @type {number} */ i) => { const q = mics.get(i); return q ? [q[1], q[2], m[2]] : m; }), ...(s.walk ? { walk: s.walk.map((/** @type {any} */ l, /** @type {number} */ i) => (mics.has(i) ? [] : l)) } : {}) }, loop), a.held ? [] : [...go.keys()], loop);
  },
  set(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const t = at(s, a.slot), d = t && dial(kind(t.kind), a.key); if (!d) return why('no-dial');
    return grown(s, t.slot, { ...(t.kind==='screen' && d.id==='SHOWS' ? { video:undefined } : {}), set: { ...t.set, [d.id]: clamp(num(a.value, d.rest), 0, 100) } }, loop);
  },
  preset(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const t = at(s, a.slot), p = t && kind(t.kind).presets.find((/** @type {any} */ x) => x[0] === a.name); if (!p) return why('no-preset');
    return grown(s, t.slot, { set: { ...p[1] } }, loop);
  },
  /** a peg put in at a step, or one there already raised or lowered */
  pin(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), n = wheel(s, a.slot); if (typeof n === 'string') return n; const step = num(a.step, -1); if (!(step >= 0 && step < n)) return why('no-hole');
    const had = t.pins.filter((/** @type {number[]} */ q) => Math.abs(q[0] - step) >= 0.2); if (had.length >= PINS) return why('pegs-full');
    return put(s, t.slot, { pins: pegs([...had, [step, num(a.high, 80)]]) });
  },
  unpin(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), n = wheel(s, a.slot); if (typeof n === 'string') return n;
    const left = t.pins.filter((/** @type {number[]} */ q) => Math.abs(q[0] - num(a.step, -1)) >= 0.2); return left.length === t.pins.length ? why('no-peg') : put(s, t.slot, { pins: left });
  },
  /** a peg slid round to another place, over none that stands between */
  slide(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), n = wheel(s, a.slot); if (typeof n === 'string') return n;
    const one = t.pins.reduce((/** @type {any} */ b, /** @type {any} */ q) => (Math.abs(q[0] - num(a.step, -1)) < (b ? Math.abs(b[0] - a.step) : 0.2) ? q : b), null); if (!one) return why('no-peg');
    const to_ = ((num(a.to, one[0]) % n) + n) % n; if (t.pins.some((/** @type {any} */ q) => q !== one && (Math.abs(q[0] - to_) < 0.2 || Math.abs(Math.abs(q[0] - to_) - n) < 0.2))) return why('peg-there');
    return put(s, t.slot, { pins: pegs([...t.pins.filter((/** @type {any} */ q) => q !== one), [to_, a.high == null ? one[1] : a.high]]) });
  },
  /** all of a wheel's pegs at once */
  pins(/** @type {any} */ s, /** @type {any} */ a) { const n = wheel(s, a.slot); return typeof n === 'string' ? n : put(s, a.slot, { pins: pegs(a.list) }); },
  /** many wheels' pegs at once, and how many steps each has: { slot: { pins, count } } */
  pegs(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const go = a.wheels || {}, next = { ...s, things: s.things.map((/** @type {any} */ t) => { const q = go[t.slot], k = kind(t.kind); if (!q || !k.pins) return t; const d = typeof k.gear.steps === 'string' && q.count ? dial(k, k.gear.steps) : null; return { ...t, pins: pegs(q.pins), set: { ...t.set, ...(d ? { [d.id]: asked(d, clamp(q.count, d.lo, d.hi)) } : {}), ...(q.set || {}) } }; }) };
    return resized(s, next, loop);
  },
  /** a drummer's bar on the wheels: lanes { K: [[step, height]] }, how many steps it has, how far the rims go meanwhile (a sixteenth is
   *  one), and how late every second step is, in percent of two. Each wheel takes the lane of what it strikes. A lane that is left
   *  over goes to a wheel that has none, and what stands under that hammer is changed for what the lane wants */
  beat(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const all = s.things.filter((/** @type {any} */ t) => kind(t.kind).pins && dial(kind(t.kind), 'STRIKES')); if (!all.length) return why('no-pegs');
    const lanes = Object.fromEntries(Object.entries(a.lanes || {}).map(([k, l]) => [k, pegs(l, a.count)]).filter(([, l]) => l.length)); if (!Object.keys(lanes).length) return why('no-beat');
    const D = dial(kind(all[0].kind), 'STRIKES'), G = dial(kind(all[0].kind), 'GEAR'), ratio = a.count / (a.over || a.count), g = GEARS.findIndex(q => Math.abs(q - ratio) < 1e-3), set = g >= 0 ? { GEAR: asked(G, g) } : {};
    const go = /** @type {Record<number, any>} */ ({}), given_ = new Set(), left = [], give = (/** @type {any} */ t, /** @type {string} */ k, /** @type {any} */ more = {}) => { given_.add(k); go[t.slot] = { count: a.count, pins: lanes[k], set: { ...set, HAMMER: 100, ...more } }; };
    for (const t of all) { const k = (WANTS[Math.round(meant(D, value(t, 'STRIKES')))] || '').split('').find(q => lanes[q] && !given_.has(q)); if (k) give(t, k); else left.push(t); }
    const rest = 'KSCHOTRB'.split('').filter(k => lanes[k] && !given_.has(k)); // (as a drummer would sooner have them)
    for (const t of left) { const k = rest.shift(); if (k) give(t, k, { STRIKES: asked(D, GIVES[k]) }); else go[t.slot] = { count: a.count, pins: [], set }; }
    const next = ACTS.pegs(s, { wheels: go }, loop), late = clamp(num(a.swing, 50), 50, 75);
    return state({ ...next, things: next.things.map((/** @type {any} */ t) => { const b = kind(t.kind).gear?.drives && dial(kind(t.kind), 'BEAT'); return b ? { ...t, set: { ...t.set, BEAT: asked(b, late) } } : t; }) }, loop);
  },
  /** something laid on a piano's strings, what lies there moved, and taken off again */
  lay(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), k = t && kind(t.kind); if (!t) return why('not-there'); if (!k.lays) return why('no-strings'); if (!k.lays.includes(a.what)) return why('no-thing');
    if (t.lies.length >= LAID) return why('strings-full'); const at_ = seats(t.lies), used = at_.filter((/** @type {any} */ _, /** @type {number} */ i) => t.lies[i][0] === a.what), all = [...t.lies, [a.what, a.key, a.along]];
    let free = 0; while (used.includes(free)) ++free; return put(s, t.slot, { lies: k.takes ? seated(all, [...at_, free]) : all });
  },
  /** a part of another material: all of them, or the one by its number */
  make(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), q = t && kind(t.kind).made?.find((/** @type {any} */ x) => x.part === a.part); if (!t) return why('not-there'); if (!q || !q.of.includes(a.of) || (a.one != null && !(a.one >= 0 && a.one < q.many))) return why('not-made');
    const rest = Object.fromEntries(Object.entries(t.made || {}).filter(([k]) => a.one != null ? k !== q.part + '.' + a.one : k !== q.part && !k.startsWith(q.part + '.')));
    return put(s, t.slot, { made: { ...rest, [q.part + (a.one != null ? '.' + a.one : '')]: a.of } });
  },
  carry(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), q = t?.lies?.[a.one]; if (!q) return why('nothing-lies');
    return put(s, t.slot, { lies: t.lies.map((/** @type {any} */ o) => (o === q ? [q[0], num(a.key, q[1]), num(a.along, q[2]), ...q.slice(3)] : o)) });
  },
  lift(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot); if (!t?.lies?.length || (a.one != null && !t.lies[a.one])) return why('nothing-lies');
    const stay = (/** @type {any[]} */ l) => l.filter((_, i) => i !== a.one), left = stay(t.lies);
    return put(s, t.slot, { lies: a.one == null ? [] : kind(t.kind).takes ? seated(left, stay(seats(t.lies))) : left });
  },
  /** one thing about how worn it is as the song begins; how: 0 is whole again */
  wear(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot); if (!t) return why('not-there');
    const k = kind(t.kind); if (!k.wears) return why('no-wear');
    if (k.wear ? !k.wear[a.what]?.depth : ['dent', 'joint'].includes(a.what)) return why('no-thing');
    if (!HOW[a.what] || (a.what === 'finger' || a.what === 'arm') !== (t.kind === 'robot') || BREAKS.includes(a.what) !== (t.kind === 'automaton') || SINGER_BREAKS.includes(a.what) !== (kind(t.kind).shelf === 'singers')) return why('no-thing');
    const indexed = k.wear?.[a.what]?.indexed;
    const which = indexed ? clamp(a.which|0, 0, indexed - 1) : t.kind === 'robot' ? clamp(a.which|0, 0, a.what === 'arm' ? 1 : 9) : t.kind === 'automaton' ? 60 : a.what === 'crack' || SINGER_BREAKS.includes(a.what) ? 0 : num(a.which, 60), left = (t.worn || []).filter((/** @type {any[]} */ q) => q[0] !== a.what || q[1] !== which);
    return put(s, t.slot, { worn: a.how ? [...left, [a.what, which, a.how]] : left });
  },
  /** all of it, as the engine says it is now */
  scars(/** @type {any} */ s, /** @type {any} */ a) { const t = at(s, a.slot); return !t ? why('not-there') : !hurts(kind(t.kind)) ? why('no-wear') : put(s, t.slot, { worn: a.list, broken: a.broken || null }); },
  /** one press, and all of it is whole: strings, hammers, legs and paper */
  mend(/** @type {any} */ s, /** @type {any} */ a) {
    const go = s.things.filter((/** @type {any} */ t) => hurts(kind(t.kind)) && (a.slot == null || t.slot === a.slot)); if (!go.length) return why('no-wear');
    return state({ ...s, things: s.things.map((/** @type {any} */ t) => { if (!go.includes(t)) return t; const { worn, broken, roll, ...rest } = t; void worn; void broken; return { ...rest, mends: (t.mends || 0) + 1, ...(roll ? { roll: { ...roll, tears: [] } } : {}) }; }) });
  },
  /** a roll put in, taken out (none), and torn */
  roll(/** @type {any} */ s, /** @type {any} */ a) { const t = at(s, a.slot), r = a.roll && paper(a.roll); return !t ? why('not-there') : !kind(t.kind).roll ? why('no-roll') : !r ? why('no-notes') : put(s, t.slot, { roll: r }); },
  unroll(/** @type {any} */ s, /** @type {any} */ a) { const t = at(s, a.slot); return !t?.roll ? why('no-paper') : put(s, t.slot, { roll: null }); },
  tear(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot); if (!t?.roll) return why('no-paper'); const l = t.roll.tears || []; if (l.length >= TEARS) return why('all-torn');
    return put(s, t.slot, { roll: { ...t.roll, tears: [...l, [num(a.at, 0), num(a.key, 60), num(a.size, 30)]] } });
  },
  /** thrown, and it lies there now; one: it lay about already, and is thrown again. Too many: the first one is gone */
  throw(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    if (/^slot:\d+$/.test(a.what)) {
      const slot = Number(a.what.slice(5)), t = at(s, slot), list = s.flings || [];
      if (!t) return why('not-there');
      if (!throwable(t)) return why('cannot-throw');
      if (list.some((/** @type {number[]} */ q) => q[1] === 100 + slot)) return why('already-thrown');
      if (list.length >= FLINGS) return why('throws-full');
      const when = a.when ?? 0;
      if (![a.from, a.way, a.spin].every(q => q == null || (Array.isArray(q) && q.length === 3 && q.every(Number.isFinite))) ||
          !Number.isFinite(when) || !(when >= 0 && when < s.bars * 16)) return why('bad-throw');
      const row = [when, 100 + slot, ...(a.from || [null, null, null]), ...(a.way || [0, 0, 200]), ...(a.spin || [0, 0, 0])];
      if (!launch(s, t, row, s.strings)) return why('bad-throw');
      return state({ ...s, flings: [...list, row] }, loop);
    }
    if (!THROWS.includes(a.what)) return why('no-thing'); if (a.slot != null && !at(s, a.slot)) return why('not-there'); if (a.one != null && !s.thrown?.[a.one]) return why('nothing-lies');
    return state({ ...s, thrown: [...(s.thrown || []).filter((/** @type {any} */ _, /** @type {number} */ i) => i !== a.one), ...(a.lies ? [[a.what, ...a.lies]] : [])] }, loop);
  },
  /** what was thrown is taken away again: all of it, or one */
  gather(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    if (!s.thrown?.length || (a.one != null && !s.thrown[a.one])) return why('nothing-lies'); return state({ ...s, thrown: s.thrown.filter((/** @type {any} */ _, /** @type {number} */ i) => a.one != null && i !== a.one) }, loop);
  },
  tie(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const old = a.instead == null ? null : typeof a.instead === 'string' ? s.strings.find((/** @type {any} */ q) => q[2] === a.to && q[0] === slotFor(s, a.instead)) : s.strings[a.instead], f = at(s, a.from), to = at(s, a.to), belt = !!(a.belt ?? old?.[5]); if (a.instead != null && !old) return why('no-string'); if (!f || !to) return why('two-ends');
    if (f === to) return why('itself');
    if (!fits(s, a.from, belt).some((/** @type {any} */ e) => e[0] === a.to && (belt || e[1] === (a.toEnd | 0))) || (belt ? !kind(f.kind).belt : !((a.fromEnd | 0) < kind(f.kind).outs.length))) return why('no-fit');
    const q = [a.from, a.fromEnd | 0, a.to, a.toEnd | 0, num(a.level, old ? old[4] : 100), belt ? 1 : 0], same = (/** @type {any} */ o) => o[0] === q[0] && o[1] === q[1] && o[2] === q[2] && o[3] === q[3] && o[5] === q[5];
    const next = { ...s, strings: old ? s.strings.filter((/** @type {any} */ o) => o === old || !same(o)).map((/** @type {any} */ o) => (o === old ? q : o)) : [...s.strings.filter((/** @type {any} */ o) => !same(o)), q] }; // (INSTEAD: a string's end moved)
    if (to.kind === 'scope') next.strings = next.strings.filter((/** @type {any} */ x) => x === q || x[2] !== q[2] || x[3] !== q[3]);
    if (belt) { const all = bodies(s, loop), [end, other] = [a.from, a.to].map(k => all.find(b => b.id === 'g' + k)), it = belts(next).find((/** @type {any} */ e) => e.ends[0] === end.id && e.ends[1] === other.id).line(end, other); if (!Solid.clear(it, all.filter(b => b !== end && b !== other))) return why('belt-way'); }
    return state(next, loop);
  },
  untie(/** @type {any} */ s, /** @type {any} */ a) {
    if (!s.strings[a.string]) return why('no-string');
    return state({ ...s, strings: s.strings.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== a.string) });
  },
  string: (/** @type {any} */ s, /** @type {any} */ a) => (s.strings[a.string] ? state({ ...s, strings: s.strings.map((/** @type {any} */ q, /** @type {number} */ i) => (i === a.string ? [...q.slice(0, 4), a.value, q[5]] : q)) }) : why('no-string')),
  choose: (/** @type {any} */ s, /** @type {any} */ a) => (!at(s, a.slot) ? why('not-there') : !playable(at(s, a.slot).kind) ? why('no-notes-in') : state({ ...s, chosen: a.slot })),
  mic(/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) {
    const m = s.mics[a.k]; if (!m) return why('two-mics');
    const q = { ...s, mics: s.mics.map((/** @type {any} */ o) => (o === m ? [o[0], o[1], clamp(num(a.z, m[2]), 5, 220)] : o)) }, [x, y] = to(q, 'm' + a.k, num(a.x, m[0]), num(a.y, m[1]), loop);
    return state({ ...q, mics: q.mics.map((/** @type {any} */ o, /** @type {number} */ i) => (i === a.k ? [x, y, o[2]] : o)), ...(s.walk ? { walk: s.walk.map((/** @type {any} */ l, /** @type {number} */ i) => (i === a.k ? [] : l)) } : {}) }, loop);
  },
  pour: (/** @type {any} */ s, /** @type {any} */ a, /** @type {any[]} */ loop = []) =>
    state({ ...s, pour: [a.x, a.y, a.grams] }, loop),
  cloth: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, cloth: a.value == null ? !s.cloth : a.value }),
  bars: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, bars: a.value }),
  listen: (/** @type {TableState} */ s, /** @type {{ direct?: boolean }} */ a) => state({ ...s, direct: a.direct ?? !s.direct }),
  level: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, level: a.value }),
  /** the room: any of w, d, h, walls and mix; off: none */
  room: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, room: a.off ? null : { ...(s.room || {}), ...Object.fromEntries(['w', 'd', 'h', 'walls', 'mix'].filter(k => a[k] != null).map(k => [k, a[k]])) } }),
  light: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, light: a.value }),
  style: (/** @type {any} */ s, /** @type {any} */ a) => (STYLES.includes(String(a.value).toUpperCase()) ? state({ ...s, style: String(a.value).toUpperCase() }) : why('no-style')),
  from: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, from: a.value }),
  /** moves of a dial, made while the song played: kept with their places in it, over what was there between them */
  gesture(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), l = a.list; if (!t || !dial(kind(t.kind), a.key) || !Array.isArray(l) || l.length < 2 || !l.every(Number.isFinite)) return why('no-gesture');
    const had = (s.gestures || []).find((/** @type {any} */ g) => g[0] === a.slot && g[1] === a.key), from = l[0], to = l[l.length - 2], keep = /** @type {number[]} */ ([]), after = /** @type {number[]} */ ([]);
    if (had) for (let i = 0; i < had[2].length; i += 2) if (had[2][i] < from) keep.push(had[2][i], had[2][i + 1]); else if (had[2][i] > to) after.push(had[2][i], had[2][i + 1]);
    return state({ ...s, gestures: [...(s.gestures || []).filter((/** @type {any} */ g) => g !== had), [a.slot, a.key, [...keep, ...l.map((/** @type {number} */ v) => Math.round(v * 1000) / 1000), ...after]]] });
  },
  forget: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, gestures: (s.gestures || []).filter((/** @type {any} */ g) => a.slot != null && (g[0] !== a.slot || (a.key && g[1] !== a.key))) }),
};

// ======================================================================= whole tables to start from
const T = (/** @type {number} */ slot, /** @type {string} */ kind_, /** @type {number} */ x, /** @type {number} */ y, /** @type {any} */ set = {}, turn = 0) => ({ slot, kind: kind_, x, y, turn, set });
const starts = () => [
  // (a cord to the way out: this one is there to show what a string does. The same fan in the open is the next)
  { id: 'first', name: msg('tabletop-start-first'), folder: 'first', from: 'TRACK', things: [T(0, 'in', -46, 0), T(1, 'fan', 0, 0, { SPEED: 30, SWEEP: 50 }, 90), T(2, 'out', 44, 0)], strings: [[0, 0, 1, 0], [1, 0, 2, 0]] },
  { id: 'air', name: msg('tabletop-start-air'), folder: 'first', from: 'TRACK', things: [T(0, 'in', -90, -40), T(1, 'fan', 30, -20, { SPEED: 16, NEAR: 100 }, 90), T(2, 'out', 60, 60)], strings: [[0, 0, 1, 0]] },
  ...(root.S88TableStarts || []), // (and what each thing brings: ui/table/things/NAME/start.json)
].filter(p => p.things.every((/** @type {any} */ t) => kind(t.kind)));
const START = root.S88L10n?.table ? root.S88L10n.table(starts) : starts();
const fresh = () => state(START[0]);

// ======================================================================= what the engine is given
/** the table as text. Something lies in the way in while the track sounds there, so that what stands by knows it: a drum is not struck by the notes of
 * a saxophone (`sung`, src/stellate88/table/Rung.h) @param {any} s @param {any} [song] */
const spec = (s, song) => {
  const M = root.S88, scale = song && M?.scaleSteps?.(song.scale);
  // Visual controls are song data. Never send their values or lanes to
  // the native processor (its dial indices and lane budget stay fixed).
  const visual=new Map();
  for(const t of s.things) {
    const k=kind(t.kind);
    if(k.nativeCount!=null) visual.set(t.slot,new Set(k.dials.slice(k.nativeCount).map((/** @type {S88BenchDial} */ d)=>d.id)));
  }
  if(visual.size) s={...s,things:s.things.map((/** @type {TableThing} */ t)=>visual.has(t.slot)
    ? {...t,set:Object.fromEntries(Object.entries(t.set).filter(([id])=>!visual.get(t.slot).has(id)))} : t),
    gestures:s.gestures?.filter((/** @type {[number,string,number[]]} */ g)=>!visual.get(g[0])?.has(g[1]))};
  // Extra destinations follow the main dial in thing.spl. The eight TABLE slots run in order of assembly.
  const hands = s.things.flatMap((/** @type {any} */ t) => {
    const k = kind(t.kind);
    return k.main ? [k.main, ...(k.mod || [])].map(id => [t.slot, id]) : [];
  }).slice(0, HANDS);
  const train = trains(s);
  /** @type {Set<number>} */
  const linked = new Set();
  const tracks = song?.tracks?.flatMap((/** @type {Track} */ tr) => {
    const standsSlot = tr.stands;
    if (standsSlot == null || standsSlot < 0 || tr.host?.id === 'builder') return [];
    // Cabinets wired into a Room machine still use its microphone path.
    // A panel placed by stand.all just follows the song.
    const o = at(s, standsSlot);
    const wired = o?.patched?.some((/** @type {number} */ slot) => !at(s,slot)?.seq?.follow);
    if (o && ['speaker','synth'].includes(o.kind)) {
      if (!s.direct && wired) return [];
      if (o.set?.LEVEL === tr.level / 2) linked.add(o.slot);
    }
    return [standsSlot];
  });
  // Band already applies the strip fader to the microphones. Its linked LEVEL is the same gain.
  if (linked.size) s = { ...s, things: s.things.map((/** @type {TableThing} */ o) =>
    linked.has(o.slot) ? { ...o, set: { ...o.set, LEVEL: 50 } } : o) };
  return JSON.stringify({ ...(s.direct && { direct:1 }), ...(tracks?.length && { tracks }), things: s.things.map((/** @type {any} */ o) => { const { video, ...body } = o; const t = { ...body, ...(o.kind === 'desk' && { deskWidth: deskWidth(song) }), ...(o.made ? { made: Object.entries(o.made).map(([id, of]) => { const [part, one] = id.split('.'); return [kind(o.kind).made.findIndex((/** @type {any} */ q) => q.part === part), one == null ? -1 : +one, of]; }) } : {}), ...(o.lies ? { lies: o.lies.map((/** @type {any} */ q) => [kind(o.kind).lays.indexOf(q[0]), q[1], q[2], ...q.slice(3)]) } : {}), ...(o.kind === 'in' && s.from === 'TRACK' ? { lies: [[0, 1, 0]] } : {}), ...(o.worn ? { worn: o.worn.map((/** @type {any} */ q) => [WORN.indexOf(q[0]), q[1], q[2]]) } : {}), ...(o.roll ? { roll: holes(o.roll) } : {}), ...((kind(o.kind).lays || o.kind === 'automaton' || o.kind === 'robot') && s.thrown ? { rests: rests(s, o.slot) } : {}) }, on = leans(s, o); return train[t.slot] ? { ...t, train: [train[t.slot].root, train[t.slot].ratio, train[t.slot].sign], ...(on && on.slot >= 0 ? { push: [on.slot, on.knob ? '*' : on.key] } : {}) } : t; }), ...(s.cables && { cables:s.cables }), strings: s.strings, chosen: s.chosen, mics: s.mics, pour: s.pour, bars: s.bars, level: s.level, knocks: s.knocks, cloth: s.cloth, seed: s.seed, ...(s.room ? { room: s.room } : {}), ...(s.thrown ? { thrown: lain(s) } : {}), ...(s.flingVersion === 1 ? { flingVersion: 1 } : {}), ...(s.flings ? { flings: s.flings } : {}), ...(s.walk ? { walk: s.walk } : {}),
    hands: hands.map((/** @type {any[]} */ pair, /** @type {number} */ i) => [i, ...pair]), gestures: s.gestures || [], key: song ? song.key | 0 : 0, scale: scale ? scale.reduce((/** @type {number} */ b, /** @type {number} */ n) => b | (1 << (n % 12)), 0) : 0xFFF });
};
for (const [name, act] of Object.entries(ACTS)) /** @type {any} */ (ACTS)[name] = (/** @type {any} */ s, /** @type {any[]} */ ...more) => { const next = /** @type {any} */ (act)(s, ...more); return typeof next === 'string' || !next?.things ? next : sided(s, next); };

/** the insert that is the table @param {any} s @param {any} [song] */
const insert = (s, song) => { const M = root.S88; return Object.assign(M.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog: -1, tabletop: spec(s, song) }); };
/** what it all costs, in hundredths of one core @param {any} s */
const price = s => Math.round(s.things.reduce((/** @type {number} */ n, /** @type {any} */ t) => n + kind(t.kind).price, 0.2) * 10) / 10;

const H = root.S88Hosts;
if (H) H.define({ id: 'tabletop', v: VERSION, title: 'THE TABLE', about: msg('tabletop-about'), face: 'frame', frame: { kind: 'lab', id: 'table' }, parts: 1, ownMod: true,
  fresh, presets: () => START.map(p => ({ name: p.name, state: state(p) })),
  params: (/** @type {any} */ raw) => { const s = state(raw); return s.things.flatMap((/** @type {any} */ t) => kind(t.kind).dials.map((/** @type {any} */ d) => ({ key: t.slot + '.' + d.id, name: kind(t.kind).title + ' ' + d.name, unit: '%', min: 0, max: 100, def: d.rest, value: value(t, d.id) }))); },
  set: (/** @type {any} */ s, /** @type {string} */ key, /** @type {number} */ v) => { const [slot, id] = key.split('.'), to = ACTS.set(state(s), { slot: +slot, key: id, value: v }); if (typeof to !== 'string') Object.assign(s, to); },
  slots: Array.from({ length: HANDS }, (_, i) => ({ name: 'TABLE ' + (i + 1), dst: 'INSERT 1 P' + (i + 1) })),
  build: (/** @type {any} */ raw, /** @type {any} */ o) => {
    const s = state(raw, root.S88Tabletop.loop?.(o.song)), M = root.S88, was = o.song.tracks[o.t] || {}, table = insert(s, o.song), own = (was.inserts || []).filter((/** @type {any} */ x) => x && x.type && x.type !== 'OFF').slice(0, 2);
    let tr;
    if (s.from === 'TRACK') { tr = { ...was, level: 80, pan: 0 }; delete tr.host; } // (its own sound, played into the table)
    else { const env = { a: 0, d: 100, s: 100, r: 60 }; tr = M.newTrack(o.t, { name: was.name || 'TABLE', mode: 1, patch: M.patch({ name: 'TABLE', filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [M.op({ type: 'OSC', level: 0, vel: 0, env })] }), out: 0, follow: 'OFF' }); tr.level = 80; tr.pan = 0; }
    tr.inserts = [table, ...own];
    return { tracks: [tr], keys: [(/** @type {number} */ n) => n] };
  } });

/** of a kit that has one, only the snare is played on the snare in the room, and only the kick on the kick */
const HEADS = /** @type {Record<string, RegExp>} */ ({ snare: /SNARE|CAIXA|\bSD\b/i, kick: /KICK|BASS DRUM|\bBD\b/i });
// a track that stands at one thing of the song's Table and plays it: a player in the room (docs/ROOM.md). Its sound is what the near
// microphone hears, which the engine puts where the track's own would be: so it has none of its own here, only its notes and its effects
if (H) H.define({ id: 'stand', v: 1, title: 'IN THE ROOM', about: msg('room-about'), face: 'frame', frame: { kind: 'lab', id: 'table' }, parts: 1, ownMod: true,
  fresh: () => ({ slot: 0 }), presets: () => [],
  params: (/** @type {any} */ raw, /** @type {any} */ song) => {
    const rt = song?.tracks?.findIndex((/** @type {any} */ x) => x.host?.id === 'tabletop') ?? -1;
    if (rt < 0) return [];
    const s = song.tracks[rt].host.state, x = at(s, raw?.slot | 0);
    if (!x || (raw?.patch && s.direct)) return [];
    // Band::source / radiate: a plain seat trims the patch. Prepared bodies play their model.
    const k = kind(x.kind), model = !raw?.patch || x.lies?.length || x.worn?.length || Object.keys(x.made || {}).length ||
      (x.roll && holes(x.roll).length) || rests(s,x.slot).length;
    return k.dials.filter((/** @type {S88BenchDial} */ d) => model || d.id === 'LOUD' || d.id === 'LEVEL' || (k.shelf === 'singers' && d.id === 'CHEST')).map((/** @type {S88BenchDial} */ d) => ({
      rate: 'control', slot: -1,
      key: d.id, name: d.name, label: d.name, unit: d.unit || '', min: 0, max: 100,
      def: d.rest, value: x.set?.[d.id] ?? d.rest, curve: d.curve, marks: d.marks, roomSlot: x.slot, dial: d,
    }));
  },
  set() {},
  setOps: (/** @type {any} */ song, /** @type {number} */ t, /** @type {string} */ key, /** @type {number} */ v) => {
    const O = root.S88Ops, rt = song?.tracks?.findIndex((/** @type {any} */ x) => x.host?.id === 'tabletop') ?? -1;
    if (rt < 0) return { ops: [], error: 'No room' };
    const tr = song.tracks[t], slot = tr.host?.id === 'stand' ? tr.host.state.slot : tr.stands;
    const to = ACTS.set(state(song.tracks[rt].host.state, root.S88Tabletop?.loop?.(song)), { slot, key, value: v });
    return typeof to === 'string' ? { ops: [], error: to } : { ops: [O.set(['tracks', rt, 'host', 'state'], to)], error: '' };
  },
  slots: [],
  build: (/** @type {any} */ raw, /** @type {any} */ o) => {
    // (where there is no such thing, or no Table, it plays its own sound; and where somebody stands already it plays as a second hand)
    const slot = raw?.slot | 0, all = o.song.tracks, there = all.find((/** @type {any} */ x) => x.host?.id === 'tabletop')?.host.state; if (!there?.things?.some((/** @type {any} */ x) => x.slot === slot)) return null;
    const M = root.S88, was = all[o.t] || {}, env = { a: 0, d: 100, s: 100, r: 60 }, own = (was.inserts || []).filter((/** @type {any} */ x) => x && x.type && x.type !== 'OFF');
    const first = all.findIndex((/** @type {any} */ x) => x.host?.id === 'stand' && (x.host.state?.slot | 0) === slot), head = HEADS[there.things.find((/** @type {any} */ x) => x.slot === slot).kind], one = head && was.mode === 3 && was.kit?.some((/** @type {any} */ p) => head.test(p?.name));
    const tr = M.newTrack(o.t, { name: was.name || 'PLAYER', mode: 1, patch: M.patch({ name: 'PLAYER', filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [M.op({ type: 'OSC', level: 0, vel: 0, env })] }), out: 0, follow: 'OFF' });
    return { tracks: [{ ...tr, level: 80, pan: 0, ...(first < o.t ? { playsInto: first } : { stands: slot }), inserts: own.length ? own : tr.inserts }], keys: [was.mode === 3 ? (/** @type {number} */ n) => (one && !head.test(was.kit[n]?.name) ? null : 36 + n) : (/** @type {number} */ n) => n] };
  } });

const setTransform = (/** @type {TableState} */ s, /** @type {number} */ slot, /** @type {TransformProgram | null} */ prog) => {
  const things = (s.things || []).map((/** @type {TableThing} */ x) => {
    if (x.slot !== slot) return x;
    const next = { ...x };
    if (prog && root.S88Transforms) next.transform = root.S88Transforms.normalize(prog);
    else delete next.transform;
    return next;
  });
  return { ...s, things };
};
const runTransform = (/** @type {TableThing | null | undefined} */ thing, /** @type {TransformNote[]} */ notes, /** @type {TransformCtxInput} */ ctx) => {
  if (!thing?.transform || !root.S88Transforms) return notes;
  return root.S88Transforms.run(thing.transform, notes, ctx).notes;
};
// loop(song): the solids of the song's tape about its machine; ui/os/app/tabletop.js, which can lay a tape, gives it
root.S88Tabletop = { STYLES, seqKinds, seqLimits, cableError, shards, hurts, carried, lying: lyingAt, finishes: root.S88RoomFinishes, loop: null, near: Solid.near, ID: 'tabletop', MOST, THINGS, START, kind, dial, meant, asked, shown, state, bodies, belts, at, namesOf, value, reach, steps, rim, rims, leans, rods, noteAt, arm, onCastors, solidsOf, sizeOf, cased, lift, frame, TRAY, trains, sided, pegs, clamp, LAID, LAY, KEYS, WORN, BREAKS, SINGER_BREAKS, LEGS, HOLES, THROWS, rests, paper, holes, punched, more, asWorn, WANTS, fits, plain, playable, called, slotFor, material, acts: ACTS, WALLS, fresh, spec, insert, price, clone, setTransform, runTransform };
})();
