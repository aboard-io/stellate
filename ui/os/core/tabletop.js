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
const root = typeof window !== 'undefined' ? window : globalThis;
const g_ = (/** @type {object} */ o, /** @type {string} */ k) => Reflect.get(o, k);
/** @type {S88TableSolidApi} */
const Solid = g_(root, 'S88TableSolid');
const MOST = 64, HANDS = 8, FAR = 40000, VERSION = 1;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const num = (/** @type {unknown} */ v, /** @type {number} */ d) => (typeof v === 'number' || typeof v === 'string' ? (Number.isFinite(+v) && v !== '' ? +v : d) : d);
const r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
/** @template T @param {T} x @returns {T} */
const clone = x => JSON.parse(JSON.stringify(x));
const msg = (/** @type {string} */ id, /** @type {Record<string, string | number>} */ a = {}) => (root.S88L10n ? root.S88L10n.t(id, a) : id);
const why = (/** @type {string} */ id) => msg('tabletop-why-' + id, { most: MOST });

/** @typedef {{ id: string, name: string, unit?: string, curve?: string, lo: number, hi: number, rest: number, marks?: [number, string][] }} TDial */
/** @typedef {{ part: string, of: string[], many?: number }} TMadePart */
/** @typedef {{ what: string, lo: number, hi: number }} TTake */
/** @typedef {{ steps: number | string, step: number, high: number, drives?: boolean, alone?: boolean, reach?: number, rim: number[], arbors: [number, number, number][] }} TGear */
/** @typedef {{ slot?: number, count?: number, depth?: number, indexed?: number }} TWearRule */
/** @typedef {{ id: string, title: string, shelf?: string, plain?: boolean, one?: boolean, faces?: number, price: number, grams: number, native?: string, nativeCount?: number, main?: string, mod?: string[], lever?: number, belt?: [number, number, number, number], ins: string[], outs: string[], handles: [string, ...string[]][], presets: [string, Record<string, number>][], dials: TDial[], size: [number, number, number], solids: TableSolidSpec[], gear?: TGear, pins?: boolean, pegs?: [number, number][], lays?: string[], takes?: TTake[], wears?: boolean, breaks?: boolean, wear?: Record<string, TWearRule>, bodies?: unknown[], made?: TMadePart[], roll?: boolean, holder?: { shift?: [number, number, number] } }} TKind */
/** @typedef {{ name?: string, length: number, from: number, again: number, notes: number[], tears?: [number, number, number][] }} TRoll */
/** @typedef {[string, number, number] | [string, number, number, number]} TLie */
/** @typedef {[string, number, number]} TWorn */
/** @typedef {{ track: number, page: number, rows: number, dir: number, start: number, end: number, divNum: number, divDen: number, rowMode: number, pad: number, follow?: boolean, auto?: boolean }} TSeq */
/** @typedef {[number, number, number, number, string]} TCable */
/** @typedef {[number, number, number, number, number, number]} TString */
/** @typedef {[string, number, number, number, number, number, number, number, number]} TThrown */
/** @typedef {[number, number, ...(number | null)[]]} TFling */
/** @typedef {{ channel?: string, clip?: string }} TVideo */
/** @typedef {{ slot: number, kind: string, x: number, y: number, turn: number, set: Record<string, number>, side?: number, pins?: [number, number][], lies?: TLie[], worn?: TWorn[], broken?: number[][], mends?: number, roll?: TRoll | null, made?: Record<string, string>, box?: [number, number, number], horn?: [number, number, number], knob?: string, hears?: number, seq?: TSeq, patched?: number[], video?: TVideo | undefined, transform?: TransformProgram }} TThing */
/** @typedef {{ v?: number | undefined, from: string, things: TThing[], strings: TString[], cables?: TCable[] | undefined, chosen: number, mics: [number, number, number][], pour?: [number, number, number] | undefined, bars: number, level: number, knocks?: number | undefined, cloth: number, seed: number, light: number, style?: string | undefined, direct?: number | undefined, gestures?: [number, string, number[]][] | undefined, thrown?: TThrown[] | undefined, flings?: TFling[] | undefined, flingVersion?: number | undefined, walk?: [number, number, number, number][][] | undefined, room?: TableRoomBox | null | undefined }} TState */
/** @typedef {{ root: number, ratio: number, sign: number, by: number, on?: [number, number], belt?: boolean, jam: boolean }} TTrain */
/** @typedef {{ x: number, y: number, r: number, k: number }} TRim */
/** @typedef {{ off: number, i: number, j: number, p: TRim, q: TRim }} TBite */
/** @typedef {{ of: TString, ends: [string, string], line(a: TableBody, b: TableBody): TableBody }} TBeltTie */
/** @typedef {{ id: string, name: string, folder?: string, from?: string, things: Partial<TThing>[], strings?: number[][] }} TStart */

// ======================================================================= the kinds of thing there are
/** @type {TKind[]} */
const THINGS = (() => {
  const make = () => {
    /** @type {TKind[]} */ const raw = g_(root, 'S88TableThings') || [];
    return raw.filter(k => k.id !== 'machine');
  };
  const L = root.S88L10n, tbl = L ? g_(L, 'table') : null;
  return typeof tbl === 'function' ? Reflect.apply(tbl, L, [make]) : make();
})();
/** @param {string} id @returns {TKind | null} */
const kind = id => THINGS.find(t => t.id === id) || null;
/** @param {TKind | null | undefined} k @param {string} id @returns {TDial | null} */
const dial = (k, id) => k?.dials.find(d => d.id === id) || null;
/** what 0..100 on a dial means, in its own unit; the engine's own rule is in src/stellate88/table/Thing.h @param {TDial} d @param {number} at */
const meant = (d, at) => {
  const f = clamp(at, 0, 100) / 100;
  if (d.curve === 'switch') return at > 0 ? 1 : 0;
  if (d.curve === 'choice') return Math.floor(d.lo + (d.hi - d.lo) * f + 0.5);
  return d.curve === 'exp' ? d.lo * Math.pow(d.hi / d.lo, f) : d.lo + (d.hi - d.lo) * f;
};
/** and back @param {TDial} d @param {number} v */
const asked = (d, v) => {
  if (d.curve === 'switch') return v > 0 ? 100 : 0;
  const f = d.curve === 'exp' ? Math.log(Math.max(1e-9, v) / d.lo) / Math.log(d.hi / d.lo) : (v - d.lo) / (d.hi - d.lo);
  return clamp(Math.round(f * 1000) / 10, 0, 100);
};
/** a dial's value as it is shown @param {TDial} d @param {number} at */
const shown = (d, at) => {
  if (d.curve === 'switch') return msg(at > 0 ? 'tabletop-on' : 'tabletop-off');
  if (d.marks && d.marks.length) return d.marks.reduce((a, b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a))[1];
  const v = meant(d, at), n = d.curve === 'choice' || Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2;
  return String(+v.toFixed(n)) + (d.unit ? (/^[%°]/.test(d.unit) ? '' : ' ') + d.unit : '');
};

// ======================================================================= a table, read
/** Use the song's precision before looking for room.
 * @param {string} id @param {unknown} angle */
const facing = (id, angle) => id === 'tape' ? 0 : ((Math.round(num(angle, 0)) % 360) + 360) % 360;
/** how much room a thing takes about its middle @param {TKind} k @param {TThing} [t] */
const reach = (k, t) => { const [w, d] = t ? sizeOf(t) : k.size; return Math.hypot(w, d) * 0.44; };

// ----------------------------------------------------------------------- toothed wheels (thing.spl's `gear`): one step of a rim is a
// sixteenth wherever it is, so wheels that touch pass the same step, and wheels on one belt turn as often as each other
const requiredKind = (/** @type {string} */ id) => { const k = kind(id); if (!k) throw new TypeError('Unknown kind ' + id); return k; };
/** how many steps round a gear is @param {Pick<TThing, 'kind' | 'set'>} t */
const steps = t => { const k = requiredKind(t.kind), g = k.gear; if (!g) return 0; if (typeof g.steps === 'number') return g.steps; const d = dial(k, g.steps); return d ? meant(d, value(t, g.steps)) : 0; };
/** how far its teeth are from its middle @param {Pick<TThing, 'kind' | 'set'>} t */
const rim = t => { const g = requiredKind(t.kind).gear; return g ? steps(t) * g.step / (2 * Math.PI) : 0; };
/** how far out what stands at its rim is: a small wheel has a long arm, so drums stand in line. World.h has it too @param {Pick<TThing, 'kind' | 'set'>} t */
const arm = t => Math.max(requiredKind(t.kind).gear?.reach ?? 9.2, rim(t));
/** a television is as large and as high as it was made: its pole, and its case as it leans (ui/table/things/screen/look.js draws it so) @param {Pick<TThing, 'kind' | 'set'>} t @returns {{ solids: TableSolidSpec[], size: [number, number, number] }} */
const screened = t => {
  const k = kind(t.kind), v = (/** @type {string} */ id) => { const d = dial(k, id); return d ? meant(d, value(t, id)) : 0; }, w = v('SIZE'), h = w * 9 / 16, y = Math.max(v('RISE'), h / 2 + 5), deep = t.kind === 'cloth' ? 3 : Math.min(19, w * 0.42) + 3.4, s = clamp(w / 44, 0.75, 2), a = Math.abs(v('LEAN')) * Math.PI / 180;
  const up = (h + 4) / 2 * Math.cos(a) + deep / 2 * Math.sin(a), far = deep * Math.cos(a) + (h + 4) * Math.sin(a), low = Math.max(0, y - up);
  if (t.kind==='cloth') {
    /** @type {TableSolidSpec[]} */ const legs = [];
    for (const x of [-w*.38, w*.38]) legs.push(['box',x,0,0,4,24,2], ['cylinder',x,0,1,1,y]);
    return {solids:[...legs,['box',0,0,low,w+4,far,y+up-low]],size:[w+4,Math.max(24,far),y+up]};
  }
  return { solids: [['cylinder', 0, 0, 0, 9 * s, 1.6], ['cylinder', 0, 0, 1.6, 1.6 * s, Math.max(0.1, y - 1.6)], ['box', 0, 0, low, w + 4, far, y + up - low, 0, 0]], size: [Math.max(w + 4, 18 * s), Math.max(far, 18 * s), y + up] };
};
// Enclose the tilting barrel as well as the stand.
/** @param {Pick<TThing, 'kind' | 'set'>} t @returns {{ solids: TableSolidSpec[], size: [number, number, number] }} */
function projected(t) {
  const v = (/** @type {string} */ key) => { const d = dial(kind(t.kind), key); return d ? meant(d, value(t, key)) : 0; };
  const pan = v('PAN') * Math.PI / 180, tilt = v('TILT') * Math.PI / 180;
  const c = Math.cos(pan), s = Math.sin(pan), a = Math.cos(tilt), b = Math.sin(tilt);
  // Project the case and round lens onto each side of the floor footprint.
  /** @param {number} x @param {number} z @param {number} foot @returns {[number, number, number]} */
  function span(x, z, foot) {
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
/** a synth (ui/table/things/synth): its case, as large as its rack is, and its loudspeaker, which stands where it was put. World.h, Put, has it too */
const HORN = /** @type {const} */ ([34, 26, 48]), TRAY = 70;
/** how high the stand under a case is: its middle at 95 cm, so a keyboard is at the hands and a tall cabinet lower @param {readonly [number, number, number]} box */
const lift = box => clamp(95 - box[2] / 2, 40, 76);
/** the two frames under a case: how far from its middle, and how long their feet are @param {readonly [number, number, ...number[]]} box */
const frame = ([w, d]) => ({ leg: Math.max(2, w / 2 - Math.min(12, w * 0.15)), foot: Math.max(44, d * 0.9) });
/** @param {{ box: [number, number, number], horn?: [number, number, number] }} t @returns {TableSolidSpec[]} */
const cased = t => {
  const up = lift(t.box), { leg, foot } = frame(t.box), [x, y, turn] = t.horn || [0, 0, 0];
  /** @type {TableSolidSpec[]} */
  const legs = [];
  for (const q of [-leg, leg]) {
    legs.push(['box', q, 0, 0, 4, foot, 4], ['box', q, 0, 4, 4, 6, up - 4]);
  }
  return [['box', 0, 0, up, t.box[0], t.box[1], t.box[2]], ...legs,
    ['cylinder', x, y, 0, 15, 3], ['cylinder', x, y, 3, 2, TRAY - 3], ['box', x, y, TRAY, HORN[0], HORN[1], HORN[2], turn]];
};
// Only the position is stored. Derive the bank width for the hand and
// for the engine independently of the saved room.
const deskWidth = (/** @type {Song | undefined} */ song = root.S88?.song) => {
  const stands = root.S88Tabletop?.stands;
  return song && stands?.deskWidth ? stands.deskWidth(song) : 120;
};
/** @param {TKind} k @returns {TableSolidSpec[]} */
const consoleParts = k => {
  const extra = deskWidth() - k.size[0];
  return !extra ? k.solids : k.solids.map(q => {
    if (q[0] === 'box') {
      const x = q[1] ? q[1] + Math.sign(q[1]) * extra / 2 : q[1];
      const w = q[1] ? q[4] : q[4] + extra;
      /** @type {TableSolidSpec} */
      const out = q[7] !== undefined && q[8] !== undefined ? ['box', x, q[2], q[3], w, q[5], q[6], q[7], q[8]] : q[7] !== undefined ? ['box', x, q[2], q[3], w, q[5], q[6], q[7]] : ['box', x, q[2], q[3], w, q[5], q[6]];
      return out;
    }
    if (q[0] === 'cylinder') return ['cylinder', q[1] ? q[1] + Math.sign(q[1]) * extra / 2 : q[1], q[2], q[3], q[1] ? q[4] : q[4] + extra, q[5]];
    return q;
  });
};
/** its solids: those that stand at its rim, and the wheel itself @param {Pick<TThing, 'kind' | 'set' | 'box' | 'horn'>} t @returns {TableSolidSpec[]} */
const solidsOf = t => {
  const k = requiredKind(t.kind);
  const g = k.gear;
  if (t.kind === 'desk') return consoleParts(k);
  if (t.kind === 'robot') return k.solids.slice(0, 4);
  if (t.kind === 'projector') return projected(t).solids;
  if (t.kind === 'screen' || t.kind === 'cloth') return screened(t).solids;
  if (t.box) return cased({ box: t.box, ...(t.horn ? { horn: t.horn } : {}) });
  if (!g) return k.solids;
  const r = rim(t), a = arm(t);
  /** @type {TableSolidSpec[]} */
  const shifted = k.solids.map((q, i) => {
    if (!g.rim.includes(i)) return q;
    /** @type {TableSolidSpec} */
    const moved = q[0] === 'box'
      ? (q[7] !== undefined && q[8] !== undefined ? ['box', q[1] + a, q[2], q[3], q[4], q[5], q[6], q[7], q[8]] : q[7] !== undefined ? ['box', q[1] + a, q[2], q[3], q[4], q[5], q[6], q[7]] : ['box', q[1] + a, q[2], q[3], q[4], q[5], q[6]])
      : q[0] === 'cylinder' ? ['cylinder', q[1] + a, q[2], q[3], q[4], q[5]]
      : q[0] === 'sphere' ? ['sphere', q[1] + a, q[2], q[3], q[4]]
      : (q[6] !== undefined ? ['capsule', q[1] + a, q[2], q[3], q[4], q[5], q[6]] : ['capsule', q[1] + a, q[2], q[3], q[4], q[5]]);
    return moved;
  });
  return [...shifted, ['cylinder', 0, 0, 0, Math.max(0.5, r - 0.15), g.high]];
};
/** how large it stands, about its middle @param {Pick<TThing, 'kind' | 'set' | 'box' | 'horn'>} t @returns {[number, number, number]} */
const sizeOf = t => {
  const k = requiredKind(t.kind);
  if (t.kind === 'desk') return [deskWidth(), k.size[1], k.size[2]];
  if (t.kind === 'projector') return projected(t).size;
  if (t.kind === 'screen' || t.kind === 'cloth') return screened(t).size;
  if (t.box) { const h = t.horn || [0, 0, 0]; return [2 * Math.max(t.box[0] / 2, Math.abs(h[0]) + HORN[0] / 2), Math.max(frame(t.box).foot, t.box[1], 2 * Math.abs(h[1]) + HORN[1]), Math.max(lift(t.box) + t.box[2], TRAY + HORN[2])]; }
  if (!k.gear || k.gear.arbors.length) return k.size;
  const r = rim(t), far = Math.max(r, ...k.gear.rim.map(i => { const q = k.solids[i]; return q ? arm(t) + q[1] + (q[0] === 'box' ? q[4] / 2 : q[4]) : r; }));
  return [2 * far, Math.max(2 * r, k.gear.rim.length ? 16 : 0), k.size[2]];
};
const MESH = 0.25, NEAR = 2.2; // cm: how far from just touching two rims still turn each other, and from where one put down falls into the other's teeth
const geared = (/** @type {TState} */ s) => s.things.filter(t => !!requiredKind(t.kind).gear);
/** its rims: { x, y (the middle, on the table), r, k (how far it goes for a step of the thing's own) }. A gear has one, a set of step gears
 *  (thing.spl's `arbor`) one on each arbor, and all of those turn the same way @param {TThing} t @returns {TRim[]} */
const rims = t => { const g = requiredKind(t.kind).gear, r = rim(t); if (!g) return []; if (!g.arbors.length) return [{ x: t.x, y: t.y, r, k: 1 }]; const a = t.turn * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return g.arbors.map(q => ({ x: t.x + q[0] * c - q[1] * n, y: t.y + q[0] * n + q[1] * c, r, k: q[2] })); };
/** every rim of one against every rim of the other, the nearest to touching first: { off (cm between them), i, j, p, q } @param {TThing} a @param {TThing} b @returns {TBite[]} */
const bites = (a, b) => { const other = rims(b); return rims(a).flatMap((p, i) => other.map((q, j) => ({ off: Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r, i, j, p, q }))).sort((m, n) => Math.abs(m.off) - Math.abs(n.off)); };
/** what turns what: slot -> { root, ratio (how far its rim goes for a step of the root's), sign (which way round), by (the wheel it has it from), on (which rim of its own, in which of that one's), jam }.
 *  A ring of wheels that would each have to turn both ways stands still, all of it, as it would @param {TState} s @returns {Record<number, TTrain>} */
const trains = s => {
  /** @type {Record<number, TTrain>} */ const out = {};
  const g = geared(s);
  const drives = (/** @type {TThing} */ t) => {
    const gr = requiredKind(t.kind).gear;
    return gr?.drives ? 0 : s.strings.some(q => { const src = at(s, q[0]); return !!q[5] && q[2] === t.slot && !!src && !kind(src.kind)?.gear; }) ? 1 : gr?.alone ? 2 : 3;
  }; // (a machine with a weight inside turns the plain wheels it touches)
  for (const first of [...g].sort((a, b) => drives(a) - drives(b) || a.slot - b.slot)) {
    if (out[first.slot]) continue;
    const all = [first]; let jam = false;
    /** @type {TTrain} */ const firstT = { root: first.slot, ratio: 1, sign: 1, by: -1, jam: false };
    out[first.slot] = firstT;
    for (const a of all) for (const b of g) {
      if (a === b) continue;
      const oa = out[a.slot]; if (!oa) continue;
      const belt = s.strings.some(q => !!q[5] && ((q[0] === a.slot && q[2] === b.slot) || (q[0] === b.slot && q[2] === a.slot)));
      const touch = bites(a, b).filter(q => Math.abs(q.off) <= MESH);
      /** @type {[boolean, number, number, [number, number] | null][]} */
      const links = [];
      for (const q of touch) links.push([true, -oa.sign, oa.ratio * q.p.k / q.q.k, [q.j, q.i]]);
      links.push([belt, oa.sign, oa.ratio * steps(b) / steps(a), null]);
      for (const [on, sign, ratio, teeth] of links) {
        if (!on) continue; const had = out[b.slot];
        if (!had) { out[b.slot] = { root: first.slot, ratio, sign, by: a.slot, on: teeth || [0, 0], belt: !teeth, jam: false }; all.push(b); } else if (had.sign !== sign || Math.abs(had.ratio - ratio) > 1e-6) jam = true;
      }
    }
    if (all.filter(t => requiredKind(t.kind).gear?.drives).length > 1) jam = true; // (two that each want to turn the other hold one another fast)
    if (jam) for (const t of all) { const ot = out[t.slot]; if (ot) Object.assign(ot, { jam: true, ratio: 0 }); }
    if (!all.some(t => requiredKind(t.kind).gear?.drives)) { // (what no drive turns stands the way round it last did: `sided`)
      const way = first.side || (all.length === 1 ? -1 : 1);
      if (way !== firstT.sign) for (const t of all) { const ot = out[t.slot]; if (ot) ot.sign *= -1; }
    }
  }
  return out;
};
/** a table after something was done to it, whose wheels stand the way round they did: one taken out of a train is not suddenly its
 *  own mirror image. Only a drive says which way a wheel goes; the first of those without one keeps what is to be kept
 *  @param {TState} was @param {TState} now @returns {TState} */
const sided = (was, now) => {
  if (!was.things.some(t => t.side || requiredKind(t.kind).gear)) return now;
  const bare = { ...now, things: now.things.map(t => { if (!t.side) return t; const { side, ...rest } = t; void side; return rest; }) }, before = trains(was), after = trains(bare);
  return { ...bare, things: bare.things.map(t => { const a = after[t.slot], b = at(was, t.slot)?.kind === t.kind ? before[t.slot] : undefined; return !a || !b || a.root !== t.slot || requiredKind(t.kind).gear?.drives || a.sign === b.sign ? t : (({ pins, ...rest }) => ({ ...rest, side: b.sign, ...(pins ? { pins } : {}) }))(t); }) /* (in the order `state` writes it, so that the same table is the same text) */ };
};
/** a wheel put down close to others: the place where its teeth are in theirs, or where it is @param {TState} s @param {TThing} t @param {readonly TableSolidSpec[]} loop @returns {[number, number]} */
const meshed = (s, t, loop) => {
  const k = kind(t.kind); if (!k?.gear) return [t.x, t.y];
  const near = geared(s).filter(o => o.slot !== t.slot).flatMap(o => bites(t, o)).filter(q => Math.abs(q.off) < NEAR).sort((a, b) => Math.abs(a.off) - Math.abs(b.off));
  /** @type {[number, number][]} */ const tries = [];
  /** @param {TRim} m its rim's middle, so that its own is where that asks @param {[number, number]} at_ @returns {[number, number]} */
  const by = (m, at_) => [t.x + at_[0] - m.x, t.y + at_[1] - m.y];
  const turn = (/** @type {TBite} */ { p, q }) => { const l = Math.hypot(p.x - q.x, p.y - q.y) || 1, d = p.r + q.r; return by(p, [q.x + (p.x - q.x) / l * d, q.y + (p.y - q.y) / l * d]); };
  const n0 = near[0], n1 = near[1];
  if (n0 && n1 && n0.i === n1.i) { // (between two of them: where both rims touch its own)
    const p = n0.p, a = n0.q, b = n1.q, ra = p.r + a.r, rb = p.r + b.r, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), u = (ra * ra - rb * rb + d * d) / (2 * d), h2 = ra * ra - u * u;
    if (d > 0 && h2 >= 0) { const h = Math.sqrt(h2); tries.push(...[h, -h].map(q => by(p, [a.x + (dx * u - dy * q) / d, a.y + (dy * u + dx * q) / d])).sort((m, n) => Math.hypot(m[0] - t.x, m[1] - t.y) - Math.hypot(n[0] - t.x, n[1] - t.y)).slice(0, 1)); }
  }
  tries.push(...near.map(turn));
  const others = bodies(s, loop).filter(b => b.id !== 'g' + t.slot);
  for (const [x, y] of tries) if (Math.hypot(x - t.x, y - t.y) < NEAR * 1.6 && Solid.clear({ id: 'g' + t.slot, x: r1(x), y: r1(y), turn: t.turn, solids: solidsOf(t) }, others)) return [r1(x), r1(y)];
  return [t.x, t.y];
};
/** the table after some of it has moved, every moved wheel in the teeth it was put against @param {TState} s @param {number[]} slots @param {readonly TableSolidSpec[]} loop @returns {TState} */
const tooth = (s, slots, loop) => {
  for (const slot of slots) { const t = at(s, slot); if (!t || !requiredKind(t.kind).gear) continue; const [x, y] = meshed(s, t, loop); if (x !== t.x || y !== t.y) s = state({ ...s, things: s.things.map(o => (o.slot === slot ? { ...o, x, y } : o)) }, loop); }
  return s;
};
/** a wheel of another size in the same train: it and all beyond it move in or out along the lines they stood on @param {TState} was @param {TState} s @param {readonly TableSolidSpec[]} loop @returns {TState} */
const resized = (was, s, loop) => {
  const train = trains(was);
  /** @type {Map<number, [number, number, number]>} */ const go = new Map();
  const old = (/** @type {number} */ k) => at(was, k), here = bodies(s, loop), free_ = here.filter(b => b.id[0] !== 'g' || !train[+b.id.slice(1)]);
  /** @type {TableBody[]} */ const down = [];
  const body = (/** @type {TThing} */ t, /** @type {[number, number, number]} */ p) => ({ id: 'g' + t.slot, x: p[0], y: p[1], turn: p[2], solids: solidsOf(t) });
  const stands = (/** @type {TThing} */ t, /** @type {[number, number, number]} */ p) => { go.set(t.slot, p); down.push(body(t, p)); };
  // (nor in the teeth of another wheel than the one that turns it, which might lock them all)
  const lone = (/** @type {TThing} */ t, /** @type {[number, number, number]} */ p, /** @type {number} */ by) => [...go].every(([k, o]) => { const other = at(s, k); return k === by || !other || bites({ ...t, x: p[0], y: p[1], turn: p[2] }, { ...other, x: o[0], y: o[1], turn: o[2] }).every(q => Math.abs(q.off) > 2 * MESH); });
  for (const t of geared(s).sort((a, b) => depth(train, a.slot) - depth(train, b.slot))) {
    const q = train[t.slot]; if (!q || q.by < 0) { stands(t, [t.x, t.y, t.turn]); continue; }
    const a = old(t.slot), b = old(q.by), byNow = at(s, q.by);
    if (!a || !b || !byNow) { stands(t, [t.x, t.y, t.turn]); continue; }
    /** @type {[number, number, number]} */
    const p = go.get(q.by) || [b.x, b.y, b.turn];
    const on = q.on || [0, 0], own = rims(a)[on[0]], its = rims(b)[on[1]], now = rims({ ...byNow, x: p[0], y: p[1], turn: p[2] })[on[1]];
    if (!own || !its || !now) { stands(t, [t.x, t.y, t.turn]); continue; }
    const d = rim(t) + now.r, way = Math.atan2(own.y - its.y, own.x - its.x);
    /** @param {number} w @returns {[number, number]} */
    const out = w => (q.belt ? [r1(p[0] + a.x - b.x), r1(p[1] + a.y - b.y)] : [r1(now.x + Math.cos(w) * d + a.x - own.x), r1(now.y + Math.sin(w) * d + a.y - own.y)]);
    const o0 = out(way);
    /** @type {[number, number, number]} */
    let put_ = [o0[0], o0[1], t.turn]; let found = false;
    // (where its hammer would stand in something it looks another way, and where that does not help it goes round the wheel it is turned by)
    for (const w of [0, 15, -15, 30, -30, 45, -45, 60, -60, 90, -90, 120, -120, 150, -150, 180]) {
      for (const u of [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]) {
        const ot = out(way + w * Math.PI / 180);
        /** @type {[number, number, number]} */
        const tryIt = [ot[0], ot[1], (t.turn + u + 360) % 360];
        if (Solid.clear(body(t, tryIt), [...free_, ...down]) && lone(t, tryIt, q.by)) { put_ = tryIt; found = true; break; }
      }
      if (found) break;
    }
    stands(t, put_);
  }
  return state({ ...s, things: s.things.map(t => { const p = go.get(t.slot); return p ? { ...t, x: p[0], y: p[1], turn: p[2] } : t; }) }, loop);
};
const depth = (/** @type {Record<number, TTrain>} */ train, /** @type {number} */ slot) => { let n = 0; for (let q = train[slot]; q && q.by >= 0 && n < MOST; q = train[q.by]) ++n; return n; };
/** pegs as they can be: sorted, no two in one hole, each [step, height] @param {unknown} list @param {number} [most] @returns {[number, number][]} */
const pegs = (list, most = 32) => {
  /** @type {[number, number][]} */ const out = [];
  const raw = Array.isArray(list) ? list : [];
  /** @type {[number, number][]} */
  const clean = [];
  for (const q of raw) {
    if (!Array.isArray(q)) continue;
    const stp = num(q[0], -1);
    if (stp >= 0 && stp < most) clean.push([Math.round(stp * 100) / 100, Math.round(clamp(num(q[1], 80), 1, 100))]);
  }
  clean.sort((a, b) => a[0] - b[0]);
  for (const q of clean) {
    const prev = out[out.length - 1];
    if (out.length < PINS && (!prev || q[0] - prev[0] >= 0.2)) out.push(q);
  }
  return out;
};
const PINS = 48;
/** the drummer's lanes (kick, snare, clap, hat, open hat, tom, rim, bell) that each thing under a hammer would play, best first; and what to stand there for a lane */
const WANTS = ['K', 'SC', 'CS', 'H', 'O', 'T', 'RT', 'BR', 'B', 'BT', 'H', 'OH', 'KT'];
/** @type {Record<string, number>} */
const GIVES = { K: 0, S: 1, C: 2, H: 3, O: 4, T: 5, R: 6, B: 8 };
const GEARS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2];
/** how a microphone on its stand is solid: foot, pole, and the head whichever way it looks @param {number} z @returns {TableSolidSpec[]} */
const stand = z => [['cylinder', 0, 0, 0, 5.2, 1.6], ['cylinder', 0, 0, 1.6, 0.5, Math.max(0.1, z - 1.6)], ['cylinder', 0, 0, z - 3.5, 9.6, 6]];
/** a table as bodies (ui/table/solid.js): 'g3' a thing, 'm0' a microphone. loop: the solids of the tape about its machine @param {TState} s @param {readonly TableSolidSpec[]} [loop] @returns {TableBody[]} */
const bodies = (s, loop = []) => [...s.things.map(t => ({ id: 'g' + t.slot, x: t.x, y: t.y, turn: t.turn, solids: t.kind === 'tape' ? [...(kind(t.kind)?.solids || []), ...loop] : solidsOf(t) })),
  ...s.mics.map((m, i) => ({ id: 'm' + i, x: m[0], y: m[1], turn: 0, solids: stand(m[2]) }))];
/** where a thing's wheel is: [x, y, height, how wide] @param {TableBody} b @param {[number, number, number, number]} w @returns {[number, number, number, number]} */
const wheelAt = (b, w) => { const a = b.turn * Math.PI / 180; return [b.x + w[0] * Math.cos(a) - w[1] * Math.sin(a), b.y + w[0] * Math.sin(a) + w[1] * Math.cos(a), w[2], w[3]]; };
/** its belts, which touch only what they go round @param {TState} s @returns {TBeltTie[]} */
const belts = s => s.strings.filter(q => !!q[5]).flatMap(q => {
  const ta = at(s, q[0]), tb = at(s, q[2]), v = ta && kind(ta.kind)?.belt, w = tb && kind(tb.kind)?.belt;
  if (!v || !w) return [];
  const id = 'b' + q[0] + '.' + q[2];
  /** @type {TBeltTie} */
  const tie = { of: q, ends: ['g' + q[0], 'g' + q[2]], line: (a, b) => {
    const p = wheelAt(a, v), o = wheelAt(b, w);
    /** @type {TableVec3[]} */
    const points = Array.from({ length: 7 }, (_, i) => [p[0] + (o[0] - p[0]) * i / 6, p[1] + (o[1] - p[1]) * i / 6, p[2] + (o[2] - p[2]) * i / 6]);
    return { id, x: 0, y: 0, turn: 0, solids: Solid.line(points, Math.max(p[3], o[3]) + 0.4, 0.4) };
  } };
  return [tie];
});
/** wheels in each other's teeth that something is in the way of go aside together, all as they stood, where there is room for that @param {TState} s @param {TableBody[]} was @param {TableBody[]} now @returns {TableBody[]} */
const together = (s, was, now) => {
  const gone = s.things.filter((t, i) => !!requiredKind(t.kind).gear && now[i] !== was[i]); if (!gone.length) return now;
  const train = trains(s), out = now.slice(), after = trains({ ...s, things: s.things.map((t, i) => { const ni = now[i]; return ni ? { ...t, x: r1(ni.x), y: r1(ni.y) } : t; }) });
  /** @type {Set<number>} */ const roots = new Set();
  for (const t of gone) { const tr = train[t.slot]; if (tr) roots.add(tr.root); }
  for (const rSlot of roots) {
    const all = s.things.flatMap((t, i) => (train[t.slot]?.root === rSlot ? [i] : [])), rest = out.filter((_, i) => !all.includes(i)); if (all.length < 2) continue;
    if (all.every(i => { const th = s.things[i]; return !!th && after[th.slot]?.root === train[th.slot]?.root; })) continue; // (still in gear: nothing is broken)
    if (all.some((i, k) => all.slice(k + 1).some(j => { const wi = was[i], wj = was[j]; return !!wi && !!wj && Solid.gap(wi, wj) < -0.05; }))) continue; // (they stood in one another: not as they were)
    /** @type {[number, number][]} */
    const ways = [];
    for (const i of all) if (now[i] !== was[i]) { const ni = now[i], wi = was[i]; ways.push([ni && wi ? ni.x - wi.x : 0, ni && wi ? ni.y - wi.y : 0]); }
    ways.sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]));
    /** @type {[number, number][]} */
    const tries = [];
    for (const f of [1, 1.25, 1.6, 2, 2.5, 3.2, 4]) for (const [x, y] of ways) tries.push([r1(x * f), r1(y * f)]);
    const by = tries.find(([x, y]) => all.every(i => { const wi = was[i]; return !wi || Solid.clear({ ...wi, flat: undefined, x: wi.x + x, y: wi.y + y }, rest); }));
    if (by) for (const i of all) { const wi = was[i]; if (wi) out[i] = { ...wi, flat: undefined, x: r1(wi.x + by[0]), y: r1(wi.y + by[1]) }; }
  }
  return out;
};
/** nothing in anything else: what stands where another already does is put beside it, and a belt that something is in the way of
 *  comes off @param {TState} s @param {readonly TableSolidSpec[]} loop @returns {TState} */
const settled = (s, loop) => {
  const was = bodies(s, loop), ties = belts(s), n = s.things.length;
  /** the belts that something is in the way of @param {TableBody[]} l */
  const lost = l => ties.filter(t => {
    const a = l.find(q => q.id === t.ends[0]), b = l.find(q => q.id === t.ends[1]);
    return !a || !b || !Solid.clear(t.line(a, b), l.filter(q => q !== a && q !== b));
  }).map(t => t.of);
  const apart = Solid.settle(was, ties), whole = together(s, was, apart), offApart = lost(apart), offWhole = whole === apart ? offApart : lost(whole);
  // (wheels kept in gear are not worth a belt)
  const [now, off] = offWhole.length > offApart.length ? [apart, offApart] : [whole, offWhole];
  return { ...s, strings: s.strings.filter(q => !off.includes(q)), things: s.things.map((t, i) => { const ni = now[i]; return ni === was[i] || !ni ? t : { ...t, x: ni.x, y: ni.y }; }),
    mics: s.mics.map((m, i) => { const ni = now[n + i]; return ni === was[n + i] || !ni ? m : [ni.x, ni.y, m[2]]; }) };
};
/** what lies on a piano's strings: [[what, key, along]], clear of the hammers and the dampers at one end and of the bridge at the other */
const LAID = 12;
/** @type {[number, number]} */ const LAY = [14, 96];
/** @type {[number, number]} */ const KEYS = [21, 108];
/** how near to the keys a thing may lie: behind the hammer and the damper. The top keys have no damper @param {number} key */
const nearest = key => {
  /** @type {[number, number][]} */
  const l = [[21, 18], [48, 19], [60, 24], [72, 31], [84, 40], [90, 49]];
  if (key > 89) return LAY[0];
  const i = Math.max(0, l.findIndex(q => key <= q[0]) - 1), a = l[i], b = l[i + 1];
  return a && b ? Math.round(a[1] + (b[1] - a[1]) * (key - a[0]) / (b[0] - a[0])) : LAY[0];
};
/** the same of an instrument (thing.spl's `takes`): [[what, how much of it, where 0 to 100, and
 *  its place among its like, where that is not the one it stands at in the list: which strings a screw is between]]
 * @param {TKind} k @param {unknown[]} q @returns {TLie} */
const taken = (k, q) => {
  const what = String(q[0] || ''), f = k.takes?.find(o => o.what === what) || { lo: 0, hi: 100 };
  const a = r1(clamp(num(q[1], (f.lo + f.hi) / 2), f.lo, f.hi)), b = r1(clamp(num(q[2], 50), 0, 100));
  return typeof q[3] === 'number' && Number.isInteger(q[3]) ? [what, a, b, clamp(q[3], 0, LAID - 1)] : [what, a, b];
};
/** the place of each among its like: what is taken out leaves its own free, and no other goes there @param {TLie[]} list @returns {number[]} */
const seats = list => list.map((q, i) => q[3] ?? list.slice(0, i).filter(o => o[0] === q[0]).length);
/** @param {TLie[]} list @param {number[]} at_ @returns {TLie[]} */
const seated = (list, at_) => {
  /** @type {TLie[]} */ const trimmed = list.map(q => [q[0], q[1], q[2]]);
  const now = seats(trimmed);
  return list.map((q, i) => (at_[i] === now[i] || at_[i] === undefined ? [q[0], q[1], q[2]] : [q[0], q[1], q[2], at_[i]]));
};
/** @param {TKind} k @param {unknown} list @returns {TLie[]} */
const lying = (k, list) => (Array.isArray(list) ? list : []).filter(q => Array.isArray(q) && typeof q[0] === 'string' && !!k.lays?.includes(q[0])).slice(0, LAID).map(q => {
  if (k.takes) return taken(k, q);
  const key = clamp(Math.round(num(q[1], 60)), KEYS[0], KEYS[1]);
  return [String(q[0]), key, r1(clamp(num(q[2], 40), nearest(key), LAY[1]))];
});
/** how worn a piano is when the song begins: [[what, which key or leg, how]]. The engine's order (src/stellate88/PianoWear.h) */
const BREAKS = ['jaw', 'bellows', 'flap', 'ring'], SINGER_BREAKS = ['leak', 'split', 'hang', 'turned'];
const WORN = ['string', 'tune', 'fray', 'felt', 'damper', 'hammer', 'crack', 'leg', 'wire', 'tune1', 'tune2', 'tune3', ...BREAKS, 'finger', 'arm', ...SINGER_BREAKS, 'key', 'dent', 'joint'], LEGS = 3, WORST = 800;
/** how much one may say of each: strings gone (1 to 3 so many of them; from 8 on which: 8, and a bit for each), cents (of all of a key's strings, or of its first, second or third), percent, or whether @type {Record<string, [number, number]>} */
const HOW = { dent: [.1, 95], joint: [3, 4], key: [1, 1], finger: [1, 1], arm: [1, 1], jaw: [1, 1], bellows: [1, 1], flap: [1, 1], ring: [1, 1], leak: [1, 1], split: [1, 1], hang: [1, 1], turned: [1, 1], string: [1, 15], tune: [-1300, 1300], tune1: [-900, 400], tune2: [-900, 400], tune3: [-900, 400], fray: [0.1, 99.6], felt: [0.1, 100], damper: [1, 1], hammer: [1, 1], crack: [0.1, 100], leg: [0.1, 100], wire: [1, 255] }, FINE = new Set(['fray', 'felt', 'crack', 'leg']);
const BEARS = ['crack', 'leg']; // (what holds it up is said first: it is never what there is no room for)
/** @param {unknown} list @param {Record<string, TWearRule> | null} [wear] @returns {TWorn[]} */
const wearing = (list, wear = null) => {
  /** @type {TWorn[]} */ const out = [];
  /** @type {Set<string | number>} */ const seen = new Set();
  const all = (Array.isArray(list) ? list : []).filter(Array.isArray), sorted = all.length > WORST ? [...all.filter(q => BEARS.includes(String(q[0]))), ...all.filter(q => !BEARS.includes(String(q[0])))] : all;
  for (const q of sorted) {
    const what = typeof q[0] === 'string' ? q[0] : '';
    const lim = Object.hasOwn(HOW, what) ? HOW[what] : undefined;
    if (wear) {
      const rule = Object.hasOwn(wear, what) ? wear[what] : undefined;
      if (!rule || !lim) continue;
      const [lo, hi] = lim, atVal = num(q[1], 0), depth = q[2];
      if (rule.indexed) {
        const index = clamp(atVal | 0, 0, rule.indexed - 1);
        if (!seen.has(index)) out.push([what, index, r1(clamp(num(depth, 1), lo, hi))]);
        seen.add(index);
        continue;
      }
      if (out.filter(row => row[0] === what).length < (rule.count || 1))
        out.push([what, rule.count ? clamp(atVal | 0, 0, 100) : 0,
          rule.count ? r1(clamp(num(depth, 1), lo, hi)) : depth === hi ? hi : lo]);
      continue;
    }
    if (what === 'dent' || what === 'joint') continue;
    if (!lim || out.length >= WORST) continue;
    const which = what === 'finger' || what === 'arm' ? clamp(num(q[1], 0) | 0, 0, what === 'finger' ? 9 : 1) : what === 'crack' || SINGER_BREAKS.includes(what) ? 0 : (what === 'leg' ? clamp(Math.round(num(q[1], 60)), 0, LEGS - 1) : clamp(Math.round(num(q[1], 60)), KEYS[0], KEYS[1]));
    const fine = FINE.has(what) ? 10 : 1, how = clamp(Math.round(num(q[2], 1) * fine) / fine, lim[0], lim[1]);
    if (how && !seen.has(what + which)) { seen.add(what + which); out.push([what, which, how]); }
  }
  return out;
};
const SHARDS = 240;
/** what of it is broken: [[which of its forms or -1, its parts, its broken bonds, and the rest of them, and if it lies about: x, y, z and how, x y z w]], as the engine
 * has it (Spec::broken: src/stellate88/table/Bodies.h) and in the thing's own place @param {TKind} k @param {unknown} list */
const broken_ = (k, list) => {
  /** @type {number[][]} */ const l = [];
  for (const q of Array.isArray(list) ? list : []) {
    if (!Array.isArray(q) || !q.every(v => typeof v === 'number' && Number.isFinite(v)) || (q[0] ?? -2) < -1 || (q[0] ?? 0) >= (k.bodies || []).length) continue;
    const frame = q[0] === -1 && (q.length === 7 || q.length === 14);
    if (!frame && q.length !== 4 && q.length !== 11) continue;
    const row = q.slice(0, frame ? -3 : q.length).map((v, i) =>
      i < 4 ? Math.max(i ? 0 : -1, Math.floor(v)) :
      i < 7 ? r2(clamp(v, -900, 900)) : Math.round(clamp(v, -1, 1) * 1e4) / 1e4);
    if (frame) row.push(clamp(q.at(-3) ?? 0, 0, k.grams), clamp(q.at(-2) ?? 0, 0, 1e9), clamp(q.at(-1) ?? 0, 0, 1e9));
    l.push(row);
    if (l.length === SHARDS) break;
  }
  return l.length ? { broken: l } : {};
};
/** A -2 row supplies the preceding frame's grams, peak joules and ground work. @param {number[] | null | undefined} l @returns {number[][]} */
const shards = l => {
  /** @type {number[][]} */ const out = [];
  if (!l) return out;
  for (let i = 0; i + 11 < l.length; i += 12) {
    const prev = out.at(-1);
    if (l[i] === -2 && prev?.[0] === -1) prev.push(l[i + 1] ?? 0, l[i + 2] ?? 0, l[i + 3] ?? 0);
    else out.push([...l.slice(i, i + 4), ...(l[i + 4] ? l.slice(i + 5, i + 12) : [])]);
  }
  return out;
};
/** the small numbers that a thing has more of (Thing::more), out of the engine's status: `more` is [slot, ...] of the first that has any, `also` [slot, how many, ...] of
 * each of the others. null: it has none @param {{ more?: ArrayLike<number>, also?: ArrayLike<number> } | null | undefined} status its `tabletop` @param {number} slot @returns {number[] | null} */
const more = (status, slot) => {
  if (status?.more?.[0] === slot) return Array.from(status.more).slice(1);
  const l = status?.also;
  if (!l) return null;
  for (let i = 0; i < l.length; i += 2 + (l[i + 1] ?? 0)) if (l[i] === slot) return Array.from(l).slice(i + 2, i + 2 + (l[i + 1] ?? 0));
  return null;
};
// Silent preview of the automaton. Story's diameter modes (TractData.h)
// and the five resting cams with their jaw and back directions (Tract.h).
const diameter = [
  [0.79788,0.82823,0.85751,0.93034,1.05119,1.15867,1.29304,1.41672,1.525,1.6063,1.66138,1.70022,1.71218,1.72279,1.72763,1.73566,1.73952,1.75973,1.78335,1.79231,1.79154,1.7865,1.77938,1.76717,1.75078,1.73043,1.71478,1.71479,1.7101,1.72227,1.73385,1.72571,1.72694,1.72306,1.71315,1.72378,1.74626,1.76185,1.7421,1.72065,1.69964,1.67293,1.63256,1.57894],
  [-0.0,-0.0,-0.0,-0.00636,-0.01917,-0.0298,-0.06812,-0.10438,-0.13316,-0.14951,-0.16168,-0.17408,-0.18573,-0.19651,-0.20085,-0.20231,-0.19856,-0.19062,-0.18164,-0.16424,-0.14234,-0.11701,-0.0861,-0.04838,-0.00852,0.03269,0.07515,0.1107,0.14365,0.16622,0.18915,0.21098,0.21787,0.21941,0.22232,0.22416,0.21286,0.19656,0.18186,0.16661,0.14909,0.13288,0.11823,0.10634],
  [-0.0,-0.0,-0.0,0.01534,0.04489,0.06846,0.07436,0.07907,0.08597,0.10071,0.12316,0.14098,0.14109,0.14199,0.14661,0.15154,0.16116,0.15602,0.13992,0.08442,0.02777,-0.03025,-0.08055,-0.12069,-0.16326,-0.20746,-0.23816,-0.20349,-0.14929,-0.06318,0.03568,0.12432,0.19683,0.25473,0.29455,0.30088,0.27467,0.23267,0.16748,0.09777,0.02155,-0.0583,-0.14258,-0.24758]
];
/** @type {[number, number, number, number, number, number][]} */
const cams = [
  [5.44, 2.32, 0.3873, -0.922, -0.8549, -0.5188],
  [-0.34, -0.42, 0.9994, -0.034, -0.983, -0.1838],
  [-4.46, 0.44, 0.9805, 0.1964, -0.6583, -0.7527],
  [4.04, 4.48, 0.4726, -0.8813, -0.0586, -0.9983],
  [-0.58, 4.96, 0.5749, -0.8182, 0.0386, -0.9993]
];
/** a worn piano as its engine half would tell it (PreparedPiano's tell() and more()), for while no engine does: nothing has sounded yet @param {TThing} t @returns {TableWornInfo} */
const asWorn = t => {
  const k = requiredKind(t.kind), wear = k.wear;
  if (wear) {
    /** @type {number[]} */ const told = Array(15).fill(0);
    /** @type {Map<string, number>} */ const next = new Map();
    for (const [what, atVal, how] of t.worn || []) {
      const rule = wear[what];
      if (!rule || rule.indexed) continue;
      let i = next.get(what) ?? (rule.slot ?? 0);
      if (rule.count) told[i++] = atVal / 100;
      told[i++] = how;
      next.set(what, i);
    }
    return { told, more: [] };
  }
  if (k?.shelf === 'singers') {
    /** @type {number[]} */ const told = Array(12).fill(0);
    for (const [what] of t.worn || []) if (SINGER_BREAKS.includes(what)) told[6] = (told[6] ?? 0) | (1 << SINGER_BREAKS.indexOf(what));
    told[0] = (told[6] ?? 0) & 4 ? .92 : 0;
    told[7] = (told[6] ?? 0) & 8 ? 1.35 : 0;
    return { told, more: [] };
  }
  if (t.kind === 'robot') {
    const told = [-15,9,0,0,0,0,0,1,1,0,184,-1];
    for (const [what, which] of t.worn || []) told[6] = (told[6] ?? 0) | (1 << (which + (what === 'arm' ? 10 : 0)));
    return { told, more: [] };
  }
  if (t.kind === 'automaton') {
    /** @type {number[]} */ const told = Array(12).fill(0); told[2] = 1;
    for (const [what] of t.worn || []) if (BREAKS.includes(what)) told[6] = (told[6] ?? 0) | (1 << BREAKS.indexOf(what));
    const t6 = told[6] ?? 0;
    const setting = (/** @type {string} */ id) => { const d = dial(k, id); return d ? meant(d, value(t, id)) : 0; };
    const jaw = told[7] = t6 & 1 ? 1 : setting('JAW'), back = told[8] = setting('BACK');
    const tip = told[9] = setting('TIP')/100, lips = told[10] = setting('LIPS')/100;
    told[3] = t6 & 4 ? .65 : setting('NOSE')*.0065;
    const cam = cams[t6 & 1 ? 0 : setting('VOWEL')] || cams[0] || [0, 0, 0, 0, 0, 0];
    const [q,r,a,b,c,d] = cam;
    const flare = t6 & 1 ? 0 : Math.max(0,jaw)*clamp((q-2)/3,0,1), swing = t6 & 1 ? 0 : jaw-flare;
    const u = clamp(q+3*(swing*a+back*c),-6.5051,7.1733), v = clamp(r+3*(swing*b+back*d),-5.9836,6.7324);
    const d0 = diameter[0] || [], d1 = diameter[1] || [], d2 = diameter[2] || [];
    const moreArr = d0.map((x,j) => {
      let area = Math.PI/4*Math.max(.5,x+u*(d1[j] ?? 0)+v*(d2[j] ?? 0))**2;
      if (j>36) area *= 1+.16*(j-36)*flare;
      if (j>39) area *= 1-.85*lips*(j-39)/4;
      const pinch = (/** @type {number} */ px) => (1-clamp((Math.abs(px)-.45)/.55,0,1)**2)**2;
      area *= 1-clamp((lips-.85)/.15,0,1)*pinch((j/43-1)/.08);
      area -= Math.max(0,area-.04)*tip*pinch((j/43-.89)/.05);
      if (t6 & 8 && j>=27 && j<=30) area *= .12;
      return Math.min(255, Math.round(64*Math.sqrt(area)));
    });
    return { told, more: moreArr };
  }
  const many = KEYS[1] - KEYS[0] + 1, at_ = many + LAID + 3 + 11 /* (its pedals, and a bit for each key's blows: PreparedPiano.h) */;
  /** @type {number[]} */ const told = Array(15).fill(0);
  /** @type {number[]} */ const moreArr = Array(at_ + 3 * many + 11 + 4 * 46 + 1).fill(0);
  const lidD = dial(k, 'LID'), lid = lidD ? meant(lidD, value(t, 'LID')) : 0;
  moreArr[moreArr.length - 1] = [1,57,158,255][Math.round(lid)] ?? 1;
  for (let i = 90 - KEYS[0]; i < many; ++i) moreArr[at_ + 2 * many + i] = 15 << 4; // (after the wear, how far each key is down and its damper up: the top ones have none)
  for (const [what, which, how] of t.worn || []) {
    const a = at_ + which - KEYS[0], b = a + many, n = which < 29 ? 1 : which < 34 ? 2 : 3, to = Math.floor(how * 2.55 + 0.5), many_ = 2 ** n - 1;
    if (what === 'crack') told[1] = how / 100; else if (what === 'leg') told[2] = (told[2] ?? 0) | (to >= 255 ? 1 << which : 0);
    else if (what === 'string') { const went = (how >= 8 ? how & 7 : 2 ** Math.min(3, how) - 1) & many_; moreArr[a] = (moreArr[a] ?? 0) | (went & 3); moreArr[b] = (moreArr[b] ?? 0) | ((went & 4) << 1); } else if (what === 'damper') { moreArr[a] = (moreArr[a] ?? 0) | 4; moreArr[b + many] = 15 << 4; } else if (what === 'hammer') moreArr[a] = (moreArr[a] ?? 0) | 8; else if (what === 'key') { const ki = at_ + 3 * many + (which - KEYS[0] >> 3); moreArr[ki] = (moreArr[ki] ?? 0) | (1 << (which - KEYS[0] & 7)); }
    else if (what === 'fray') moreArr[a] = (moreArr[a] ?? 0) | ((to < 40 ? 0 : to < 110 ? 1 : to < 190 ? 2 : 3) << 4);
    else if (what.startsWith('tune')) { const far = Math.abs(how) * (what === 'tune' ? 0.7 + 0.3 * (n - 1) : Number(what[4]) <= n ? 1 : 0), as = far < 12 ? 0 : far < 50 ? 1 : far < 160 ? 2 : 3; const cur = moreArr[a] ?? 0; if (as > cur >> 6) moreArr[a] = (cur & 63) | as << 6; }
    else if (what === 'felt') moreArr[b] = (moreArr[b] ?? 0) | (to >> 5); else if (what === 'wire') moreArr[b] = (moreArr[b] ?? 0) | (how & 128) | ((1 + Math.floor((how & 127) * 6 / 127)) << 4);
  }
  // (how it hangs without a leg, and what of its lid is there: PianoLife::builds)
  const t2 = told[2] ?? 0;
  if (t2) { const g = [0, 1, 2].map(i => t2 >> i & 1), y = [11, 11, 50].map((d, i) => g[i] ? -0.97 * d * (i < 2 && g[0] && g[1] ? 0.5 : 1) : 0), y0 = y[0] ?? 0, y1 = y[1] ?? 0, y2 = y[2] ?? 0, c = (y1 - y0) / 134.8, b = (y2 - y0 - c * 41.4) / 213; told[3] = y0 + b * 114 + c * 67.4; told[13] = b; told[14] = c; }
  for (const q of t.broken || []) if (q.length === 4 && (q[0] === 0 || q[0] === 1)) told[12] = (told[12] ?? 0) + (q[0] ? (31 & ~(q[1] ?? 0)) * 2 ** 18 : 0x3ffff & ~(q[1] ?? 0));
  return { told, more: moreArr };
};
// ----------------------------------------------------------------------- a roll of paper: { name, length, from (in sixteenths of the song), again
// (it goes round), notes: [at, note, long, how hard, ...] in one list, tears: [[where in the paper, over which key, how large 1..100]] }.
// Notes 0 and 1 are the holes at its edge, for the loud pedal and the soft one
const HOLES = 4000, TEARS = 24, clean = new WeakSet(), r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
/** @param {unknown} raw @returns {TRoll | null} */
const paper = raw => {
  if (!raw || typeof raw !== 'object') return null;
  const rNotes = g_(raw, 'notes');
  if (!Array.isArray(rNotes) || rNotes.length < 4) return null;
  if (clean.has(raw)) { /** @type {TRoll} */ const kept = g_({ x: raw }, 'x'); return kept; }
  /** @type {[number, number, number, number][]} */ const all = [];
  for (let i = 0; i + 3 < rNotes.length; i += 4) { const at_ = Number(rNotes[i]), n = Number(rNotes[i + 1]), l = Number(rNotes[i + 2]), v = Number(rNotes[i + 3]); if (at_ >= 0 && at_ < 65536 && n >= 0 && n < 128 && l > 0) all.push([r2(at_), Math.round(n), r2(clamp(l, 0.05, 256)), Math.round(clamp(num(v, 90), 0, 127))]); }
  if (!all.length) return null; all.sort((a, b) => a[0] - b[0] || a[1] - b[1]); all.length = Math.min(all.length, HOLES);
  const length = r2(clamp(num(g_(raw, 'length'), 0) || Math.ceil(Math.max(...all.map(q => q[0] + q[2])) / 16) * 16, 1, 65536));
  const rawTears = g_(raw, 'tears');
  /** @type {[number, number, number][] | undefined} */
  let tears;
  if (Array.isArray(rawTears) && rawTears.length) {
    tears = [];
    for (const q of rawTears.slice(0, TEARS)) if (Array.isArray(q)) tears.push([r2(clamp(num(q[0], 0), 0, length)), clamp(Math.round(num(q[1], 60)), KEYS[0], KEYS[1]), Math.round(clamp(num(q[2], 30), 1, 100))]);
  }
  /** @type {TRoll} */
  const out = { name: String(g_(raw, 'name') || '').slice(0, 60), length, from: r2(clamp(num(g_(raw, 'from'), 0), 0, 65536)), again: g_(raw, 'again') ? 1 : 0, notes: all.flat(), ...(tears ? { tears } : {}) };
  clean.add(out); return out;
};
/** the parts of a score (S88Score, S88MidiFile) as holes: its times are quarters, the paper's are sixteenths. pedal: the loud pedal as
 *  the file has it, or, for notes that have none, down through each bar and up as the next begins
 * @param {{ drums?: boolean, notes?: { t: number, n: number, d: number, v?: number }[], pedal?: [number, number][] }[]} parts
 * @param {{ name?: string, from?: number, again?: boolean | number, pedal?: boolean }} [o] @returns {TRoll} */
const punched = (parts, o = {}) => {
  /** @type {number[]} */ const out = []; let end = 0;
  for (const p of parts) if (!p.drums) {
    for (const n of p.notes || []) { out.push(n.t * 4, n.n, Math.max(0.2, n.d * 4), n.v ?? 90); end = Math.max(end, (n.t + n.d) * 4); }
    const l = p.pedal || [];
    for (let i = 0; i < l.length; ++i) {
      const li = l[i], prev = i ? l[i - 1] : undefined;
      if (li && li[1] && !(prev && prev[1])) {
        let k = i + 1; while (k < l.length && l[k]?.[1]) ++k;
        const to = k < l.length ? (l[k]?.[0] ?? end / 4) : end / 4;
        if (to > li[0]) out.push(li[0] * 4, 0, (to - li[0]) * 4, 100);
      }
    }
  }
  if (o.pedal && !parts.some(p => p.pedal?.length)) for (let b = 0; b < end - 1; b += 16) out.push(b + 0.4, 0, 15, 100);
  return { name: o.name || '', length: Math.max(16, Math.ceil(end / 16 - 1e-6) * 16), from: o.from || 0, again: o.again ? 1 : 0, notes: out };
};
/** the holes as the piano reads them: its own keys, no hole running into the next one over the same pipe, and what is torn open besides @param {TRoll} r */
const holes = r => {
  /** @type {[number, number, number, number][]} */ const all = [];
  const some = (/** @type {number} */ x) => { x = Math.imul(x ^ x >>> 16, 0x7feb352d); x = Math.imul(x ^ x >>> 15, 0x846ca68b); return ((x ^ x >>> 16) >>> 8) / 16777216; }; let parts = -1;
  for (let i = 0; i + 3 < r.notes.length; i += 4) { let n = r.notes[i + 1] ?? 0; if (n > 1) { while (n < KEYS[0]) n += 12; while (n > KEYS[1]) n -= 12; } all.push([r.notes[i] ?? 0, n, r.notes[i + 2] ?? 0, r.notes[i + 3] ?? 0]); }
  for (const [at_, key, size] of r.tears || []) {
    if (size >= 96) { parts = parts < 0 ? at_ : Math.min(parts, at_); continue; }
    const wide = 1.5 + size * 0.24, deep = 0.4 + size * 0.05; // (ragged, and widest in its middle)
    for (let n = Math.ceil(key - wide); n <= key + wide; ++n) { if (n < KEYS[0] || n > KEYS[1]) continue; const u = (n - key) / wide, c = some(n * 911 + Math.round(at_ * 100)), l = deep * (1 - u * u) * (0.55 + 0.6 * c); if (l > 0.08) all.push([Math.max(0, at_ - l / 2 + (c - 0.5) * 0.7), n, l, 54 + 40 * c]); }
  }
  all.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  /** @type {Record<number, [number, number, number, number]>} */ const last = {};
  /** @type {[number, number, number, number][]} */ const out = [];
  for (const q of all) { const p = last[q[1]]; if (p && p[0] + p[2] > q[0] - 0.12) { p[2] = q[0] - p[0] - 0.12; if (p[2] < 0.08) { p[2] = Math.max(p[0] + p[2], q[0] + q[2]) - p[0]; if (p[2] < 0.08) p[2] = 0.08; continue; } } out.push(last[q[1]] = q); }
  return { length: r.length, from: r.from, again: r.again, parts, holes: out.slice(0, 4096).map(q => { /** @type {[number, number, number, number]} */ const row = [r2(q[0]), q[1], r2(q[2]), Math.round(q[3])]; return row; }) };
};
// ----------------------------------------------------------------------- what was thrown and lies about: [what, on which thing or -1, x, y, z of its
// middle, as that thing has it, and how it lies: x y z w]. How it came there is ui/table/throw.js
const THROWS = ['brick', 'ball', 'coin', 'mallet', 'axe', 'shot'], ABOUT = 12;
/** @type {Record<string, [number, number, number, number]>} */
const SIZES = { brick: [21.5, 6.5, 10.2, 2300], ball: [2, 6.6, 2, 58], coin: [2.5, 0.2, 2.5, 9], mallet: [30, 5.8, 10.5, 430], axe: [52, 2.6, 17, 1720], shot: [2, 6.6, 2, 400] };
/** @param {unknown} l @param {(slot: number) => TThing | undefined} at_ @returns {TThrown[]} */
const thrown_ = (l, at_) => {
  /** @type {TThrown[]} */ const out = [];
  for (const q of Array.isArray(l) ? l : []) {
    if (!Array.isArray(q) || q.length !== 9 || typeof q[0] !== 'string' || !THROWS.includes(q[0])) continue;
    const ns = q.slice(1);
    if (!ns.every(v => typeof v === 'number' && Number.isFinite(v))) continue;
    const s1 = Number(ns[0]);
    if ((s1 === -1 || at_(s1)) && Math.hypot(Number(ns[4]), Number(ns[5]), Number(ns[6]), Number(ns[7])) > 0.5) {
      out.push([q[0], s1, Number(ns[1]), Number(ns[2]), Number(ns[3]), Number(ns[4]), Number(ns[5]), Number(ns[6]), Number(ns[7])]);
    }
  }
  return out.slice(-ABOUT);
};
/** one that lies there, as it is in the room: { x, y (its height), z, q }, as the picture has it. null: what it lay on is gone @param {TState} s @param {TThrown} q @returns {ThrowPlaced | null} */
const lyingAt = (s, q) => {
  const t = q[1] >= 0 ? at(s, q[1]) : null; if (q[1] >= 0 && !t) return null; const a = t ? t.turn * Math.PI / 180 : 0, c = Math.cos(a), n = Math.sin(a), y = Math.sin(-a / 2), w = Math.cos(a / 2);
  return { x: (t ? t.x : 0) + q[2] * c - q[3] * n, y: q[4], z: (t ? t.y : 0) + q[2] * n + q[3] * c, q: { x: w * q[5] + y * q[7], y: w * q[6] + y * q[8], z: w * q[7] - y * q[5], w: w * q[8] - y * q[6] } };
};
/** all of them, for the engine (Spec::thrown): which, where, and how it lies as the engine has it @param {TState} s */
const lain = s => (s.thrown || []).flatMap(q => { const p = lyingAt(s, q); return p ? [[THROWS.indexOf(q[0]), p.x, p.z, p.y, -p.q.x, -p.q.z, -p.q.y, p.q.w]] : []; });
/** those that lie on this one, for the engine (Put::rests): x, y, how high their underside is, half as long, half as wide, which way, grams @param {TState} s @param {number} slot */
const rests = (s, slot) => (s.thrown || []).filter(q => q[1] === slot).map(q => {
  const sz = SIZES[q[0]] || [2, 2, 2, 100], [w, h, d, grams] = sz;
  const x = q[5], y = q[6], z = q[7], o = q[8];
  /** @type {[number, number, number]} */ const X = [1 - 2 * (y * y + z * z), 2 * (x * y + o * z), 2 * (x * z - o * y)];
  /** @type {[number, number, number]} */ const Y = [2 * (x * y - o * z), 1 - 2 * (x * x + z * z), 2 * (y * z + o * x)];
  /** @type {[number, number, number]} */ const Z = [2 * (x * z + o * y), 2 * (y * z - o * x), 1 - 2 * (x * x + y * y)];
  const c = Math.hypot(X[0], X[2]) > 0.3 ? X : Z, a = Math.atan2(c[2], c[0]);
  /** @type {[[number, number, number], number][]} */
  const axes = [[X, w], [Y, h], [Z, d]];
  const over = (/** @type {number} */ p, /** @type {number} */ r) => axes.reduce((n, [v, l]) => n + Math.abs(v[0] * p + v[2] * r) * l / 2, 0);
  return [q[2], q[3], q[4] - (Math.abs(X[1]) * w + Math.abs(Y[1]) * h + Math.abs(Z[1]) * d) / 2, over(Math.cos(a), Math.sin(a)), over(-Math.sin(a), Math.cos(a)), a, grams, (s.thrown || []).indexOf(q)].map(v => Math.round(v * 1000) / 1000);
});
/** whether it can be ruined, in the engine's bodies or in its own way */
const hurts = (/** @type {TKind | null | undefined} */ k) => { if (!k) throw new TypeError('Missing kind'); return !!(k.wears || k.breaks); };
/** @param {TKind} k @param {Partial<TThing>} t */
const worn_ = (k, t) => { if (!hurts(k)) return {}; const l = k.wears ? wearing(t.worn, k.wear || null) : [], m = clamp(num(t.mends, 0) | 0, 0, 1e6); return { ...(l.length ? { worn: l } : {}), ...broken_(k, t.broken), ...(m ? { mends: m } : {}) }; };
/** what is made of something else than usual: { PART: material, 'PART.3': material of the third one alone } @param {TKind} k @param {Partial<TThing>} t */
const madeOf = (k, t) => {
  if (!k.made || !t.made || typeof t.made !== 'object') return {};
  /** @type {Record<string, string>} */ const l = {};
  const tm = t.made;
  for (const q of k.made) {
    const ok = (/** @type {string} */ id) => { const v = tm[id]; return typeof v === 'string' && q.of.includes(v) ? v : null; };
    const first = q.of[0] || '', all = ok(q.part) || first;
    if (all && all !== first) l[q.part] = all;
    if ((q.many ?? 1) > 1) for (let i = 0; i < (q.many ?? 1); ++i) { const one = ok(q.part + '.' + i); if (one && one !== all) l[q.part + '.' + i] = one; }
  }
  return Object.keys(l).length ? { made: l } : {};
};
/** the material of a part, of the one by this number if there are several @param {TThing} t @param {string} part @param {number} [one] @returns {string} */
const material = (t, part, one) => (one != null && t.made?.[part + '.' + one]) || t.made?.[part] || requiredKind(t.kind).made?.find(q => q.part === part)?.of[0] || '';
/** @param {TKind} k @param {Partial<TThing>} t */
const rolled = (k, t) => { const r = k.roll ? paper(t.roll) : null; return r ? { roll: r } : {}; };
/** the room about it (docs/ROOM.md): how wide, deep and high in cm, what its walls are, and how much of it is heard: 0 the near microphones alone, 100 the pair alone. null: there is none @param {unknown} q @returns {TableRoomBox | null} */
const roomOf = q => {
  if (!q || typeof q !== 'object') return null;
  const walls = g_(q, 'walls');
  return { w: clamp(Math.round(num(g_(q, 'w'), 800)), 200, 4000), d: clamp(Math.round(num(g_(q, 'd'), 600)), 200, 4000), h: clamp(Math.round(num(g_(q, 'h'), 300)), 200, 1500), walls: typeof walls === 'string' && WALLS.includes(walls) ? walls : 'WOOD', mix: clamp(num(g_(q, 'mix'), 50), 0, 100) };
};
const WALLS = Object.keys(g_(root, 'S88RoomFinishes') || {});
/** A lab socket, or a synth's case [wide, deep, high] in cm, and its loudspeaker [x, y, degrees] from the middle of it: beside it if nobody put it elsewhere */
const seqKinds = ['stepseq', 'drumgrid'];
/** @type {Record<string, [number, number]>} */
const seqLimits = { page:[0,15], rows:[0,1], dir:[0,3], start:[0,255], end:[1,256],
  divNum:[1,16], divDen:[1,16], rowMode:[0,2], pad:[0,15] };
/** @param {unknown} raw @returns {TSeq} */
function sequence(raw = {}) {
  const q = raw && typeof raw === 'object' ? raw : {};
  const track = clamp(num(g_(q, 'track'), -1) | 0, -1, 31);
  const lim = (/** @type {string} */ k) => { const b = seqLimits[k] || [0, 0]; return clamp(num(g_(q, k), k === 'end' ? 256 : b[0]) | 0, b[0], b[1]); };
  const start = lim('start'), end = Math.max(start + 1, lim('end'));
  /** @type {TSeq} */
  const seq = {
    track, page: lim('page'), rows: lim('rows'), dir: lim('dir'), start, end, divNum: lim('divNum'), divDen: lim('divDen'), rowMode: lim('rowMode'), pad: lim('pad'),
    ...(g_(q, 'follow') === true ? { follow: true } : {}),
    ...(track >= 0 && g_(q, 'auto') === true ? { auto: true } : {}),
  };
  return seq;
}
// Patch leads have no audio bypass. Clock inputs take one plug, with no feedback.
/** @param {(slot: number) => TThing | undefined} atFn @param {TCable[]} cables @param {unknown[]} row */
function cableError(atFn, cables, row) {
  const from = Number(row[0]), port = Number(row[1]), to = Number(row[2]), input = Number(row[3]), kindStr = row[4];
  const a = atFn(from), b = atFn(to);
  if (!a || !b || (kindStr !== 'mod' && input !== 0) || !Number.isInteger(port) || port < 0) return 'ports';
  if (from === to) return 'loop';
  if (kindStr === 'note') {
    if (!a.seq || port || !(b.kind === 'synth' || b.kind === 'speaker' || root.S88Tabletop?.stands?.PLAYED.includes(b.kind))) return 'ports';
  } else if (kindStr === 'mod') {
    if (a.kind !== 'stepseq' || !a.seq || a.seq.track < 0 || port || b.kind !== 'synth' ||
        !Number.isInteger(input) || input < 0 || input > 3) return 'ports';
    return cables.some(c => c[4] === kindStr && c[2] === to && c[3] === input) ? 'duplicate' : '';
  } else if (kindStr === 'clock') {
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
  return cables.some(c => c[4] === kindStr && c[2] === to && (kindStr === 'clock' || c[0] === from)) ? 'duplicate' : '';
}
/** @param {TKind} k @param {object} t */
const fittingOf = (k, t) => {
  const tx = g_(t, 'transform');
  const txSlot = tx && typeof tx === 'object' && root.S88Transforms ? { transform: root.S88Transforms.normalize(tx) } : {};
  if (seqKinds.includes(k.id)) return { seq: sequence(g_(t, 'seq') || {}), ...txSlot };
  if (k.id !== 'synth') return txSlot;
  const n = (/** @type {unknown} */ q, /** @type {number} */ i, /** @type {number} */ d, /** @type {number} */ lo, /** @type {number} */ hi) => r1(clamp(num(Array.isArray(q) ? q[i] : undefined, d), lo, hi));
  const rawBox = g_(t, 'box'), rawHorn = g_(t, 'horn'), rawKnob = g_(t, 'knob'), rawHears = g_(t, 'hears');
  /** @type {[number, number, number]} */
  const box = [n(rawBox, 0, k.size[0], 5, 600), n(rawBox, 1, k.size[1], 5, 300), n(rawBox, 2, k.size[2], 2, 300)];
  /** @type {[number, number, number]} */
  const horn = [n(rawHorn, 0, box[0] / 2 + HORN[0] / 2 + 6, -FAR, FAR), n(rawHorn, 1, -box[1] / 2 + HORN[1] / 2, -FAR, FAR), n(rawHorn, 2, 0, -180, 180)];
  return { box, horn, ...(typeof rawKnob === 'string' && rawKnob ? { knob: rawKnob.slice(0, 80) } : {}), ...(rawHears ? { hears: 1 } : {}), ...txSlot };
};
/** any object, as a table it can be @param {unknown} raw @param {readonly TableSolidSpec[]} [loop] the tape's solids, about its machine @returns {TState} */
const state = (raw, loop) => {
  const s = raw && typeof raw === 'object' ? raw : {};
  const rawThings = g_(s, 'things');
  /** @type {Set<number>} */ const used = new Set();
  /** @type {Set<string>} */ const one = new Set();
  /** @type {TThing[]} */
  const things = [];
  for (const item of Array.isArray(rawThings) ? rawThings : []) {
    if (!item || typeof item !== 'object') continue;
    /** @type {Partial<TThing>} */ const t = item;
    const k = typeof t.kind === 'string' ? kind(t.kind) : null;
    const slot = typeof t.slot === 'number' ? t.slot : -1;
    if (!k || used.size >= MOST || used.has(slot) || !(slot >= 0 && slot < MOST) || (k.one && one.has(k.id))) continue;
    used.add(slot); one.add(k.id);
    /** @type {Record<string, number>} */ const set = {};
    for (const d of k.dials) if (t.set && t.set[d.id] != null) set[d.id] = clamp(num(t.set[d.id], d.rest), 0, 100);
    const video = (k.id === 'screen' || k.id === 'projector' || k.id === 'monitor' || k.id === 'scope' || k.id === 'videosynth') && t.video;
    things.push({
      ...(video ? { video } : {}), slot: slot | 0, kind: k.id,
      x: r1(clamp(num(t.x, 0), -FAR, FAR)), y: r1(clamp(num(t.y, 0), -FAR, FAR)), turn: facing(k.id, t.turn), set,
      ...(k.gear && typeof t.side === 'number' && Math.abs(t.side) === 1 ? { side: t.side } : {}),
      ...(k.pins ? { pins: pegs(t.pins || k.pegs || [0, 4, 8, 12].map(q => [q, 80])) } : {}),
      ...(k.lays ? { lies: lying(k, t.lies) } : {}),
      ...worn_(k, t), ...rolled(k, t), ...madeOf(k, t), ...fittingOf(k, t),
      ...(Array.isArray(t.patched) ? { patched: t.patched.filter(x => typeof x === 'number') } : {}),
    });
  }
  const atFn = (/** @type {number} */ slot) => things.find(t => t.slot === slot);
  /** @type {TCable[]} */ const cables = [];
  const rawCables = g_(s, 'cables');
  if (Array.isArray(rawCables)) for (const row of rawCables) {
    if (Array.isArray(row) && !cableError(atFn, cables, row)) cables.push([Number(row[0]), Number(row[1]), Number(row[2]), Number(row[3]), String(row[4])]);
  }
  for (const t of things) if (t.patched) {
    t.patched = [...new Set(t.patched.filter(slot => !!atFn(slot)?.seq))];
    if (!t.patched.length) delete t.patched;
  }
  /** @type {Set<string>} */ const seen = new Set();
  /** @type {TString[]} */ const strings = [];
  const rawStrings = g_(s, 'strings');
  for (const q of Array.isArray(rawStrings) ? rawStrings : []) {
    if (!Array.isArray(q)) continue;
    const s0 = Number(q[0]), s1 = Number(q[1]) | 0, s2 = Number(q[2]), s3 = Number(q[3]) | 0;
    const a = atFn(s0), b = atFn(s2); if (!a || !b || a === b) continue;
    const A = kind(a.kind), B = kind(b.kind), belt = !!q[5], key = [s0, s1, s2, s3].join() + belt;
    if (!A || !B || seen.has(key) || (belt ? !A.belt || !B.belt : !(s1 >= 0 && s1 < A.outs.length) || !(s3 >= 0 && s3 < B.ins.length))) continue;
    seen.add(key);
    strings.push([s0, s1, s2, s3, clamp(num(q[4], 100), 0, 100), belt ? 1 : 0]);
  }
  // Keep a new solo Table's default stereo pair with the lifted outlet.
  // Existing placements and a band's room pair are world coordinates.
  const shift = (things.length === 1 && things[0] && kind(things[0].kind)?.holder?.shift) || [0, 0, 0];
  const [mx, my, mh] = shift;
  const rawMics = g_(s, 'mics');
  /** @type {[number, number, number][]} */
  const mics = [0, 1].map(i => {
    const m = (Array.isArray(rawMics) && Array.isArray(rawMics[i]) ? rawMics[i] : null) || [mx + (i ? 22 : -22), 62 + my, 45 + mh];
    return [r1(num(m[0], 0)), r1(num(m[1], 60)), r1(clamp(num(m[2], 45), 5, 220))];
  });
  const rawPour = g_(s, 'pour');
  /** @type {[number, number, number] | null} */
  const pour = Array.isArray(rawPour) && rawPour.length === 3 && rawPour.every(v => typeof v === 'number' && Number.isFinite(v))
    && Number(rawPour[2]) > 0 ? [Number(rawPour[0]), Number(rawPour[1]), Math.min(1000, Number(rawPour[2]))] : null;
  const thrown = thrown_(g_(s, 'thrown'), atFn), flings = flung(g_(s, 'flings'), atFn, s, strings), walk = walked(g_(s, 'walk'));
  const rawGestures = g_(s, 'gestures');
  /** @type {[number, string, number[]][]} */ const gestures = [];
  for (const g of Array.isArray(rawGestures) ? rawGestures : []) {
    if (!Array.isArray(g)) continue;
    const t = typeof g[0] === 'number' ? atFn(g[0]) : undefined;
    if (t && typeof g[1] === 'string' && dial(kind(t.kind), g[1]) && Array.isArray(g[2]) && g[2].length > 1 && g[2].every(v => typeof v === 'number' && Number.isFinite(v))) {
      gestures.push([g[0], g[1], g[2]]);
    }
  }
  const rawChosen = g_(s, 'chosen');
  const ears = things.find(t => t.slot === rawChosen && playable(t.kind));
  const rawBars = Number(g_(s, 'bars'));
  const rawStyle = g_(s, 'style');
  const rawKnocks = g_(s, 'knocks');
  const rawRoom = g_(s, 'room');
  /** @type {TState} */
  const base = {
    v: VERSION, ...(pour ? { pour } : {}), from: g_(s, 'from') === 'KEYS' ? 'KEYS' : 'TRACK', things,
    ...(cables.length ? { cables } : {}), strings,
    chosen: ears ? ears.slot : (things.find(t => playable(t.kind))?.slot ?? -1),
    ...(g_(s, 'flingVersion') === 1 ? { flingVersion: 1 } : {}),
    ...(g_(s, 'direct') ? { direct: 1 } : {}), mics,
    bars: [1, 2, 4, 8, 16, 32, 64].includes(rawBars) ? rawBars : 4,
    level: clamp(num(g_(s, 'level'), 100), 0, 200),
    ...(rawKnocks == null ? {} : { knocks: clamp(num(rawKnocks, 100), 0, 100) }),
    cloth: g_(s, 'cloth') ? 1 : 0, seed: clamp(num(g_(s, 'seed'), 1) | 0, 1, 9999),
    light: clamp(num(g_(s, 'light'), 80), 0, 100),
    ...(typeof rawStyle === 'string' && STYLES.indexOf(rawStyle) > 0 ? { style: rawStyle } : {}),
    ...(gestures.length ? { gestures } : {}), ...(thrown.length ? { thrown } : {}),
    ...(flings.length ? { flings } : {}), ...(walk.some(q => q.length) ? { walk } : {}),
    ...(rawRoom ? { room: roomOf(rawRoom) } : {}),
  };
  return settled(base, loop || []);
};
/** how the room is drawn: as in a photograph (left out of a state), or by hand. The renderer knows each by its place in this list */
const STYLES = ['PHOTO', 'MODEL', 'CARTOON', 'PRINT', 'PEN', 'LITHO'];
/** the ends of strings that stand on the table as things do, and are no instrument */
const plain = (/** @type {string} */ id) => id === 'in' || id === 'out';
/** can the notes go to it? Not to a way in or out, a screen or a cabinet @param {string} id */
const playable = id => !plain(id) && !['screen','projector','cloth','glitch'].includes(id) && id !== 'rack' && id !== 'baffle' && id !== 'desk' && id !== 'looper' && !seqKinds.includes(id);
const r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000, FLINGS = 512, WALK = 64;
/** A place left blank means release it where it stands. @param {TThing | null | undefined} t */
const throwable = t => {
  const k = t && kind(t.kind);
  return !!t && !!k && !['fan', 'airbed', 'the-drop'].includes(t.kind) && !!k.native && k.grams > 0 && k.outs.length > 0 && k.solids.length > 0 && k.solids.length <= 64;
};
/** @param {object} s @param {TThing | null | undefined} t @param {unknown[]} q @param {TString[]} strings */
const launch = (s, t, q, strings) => {
  const k = t ? kind(t.kind) : null;
  if (!t || !k || !throwable(t) || ![2, 5, 8, 11].includes(q.length) ||
      strings.some(a => !!a[5] && (a[0] === t.slot || a[2] === t.slot))) return false;
  const q0 = q[0];
  const bars = num(g_(s, 'bars'), 4) || 4;
  if (typeof q0 !== 'number' || !Number.isFinite(q0) || q0 < 0 || r3(q0) >= bars * 16 ||
      !q.slice(5).every(v => typeof v === 'number' && Number.isFinite(v))) return false;
  const way = q.slice(5, 8).map(v => r3(Number(v))), spin = q.slice(8).map(v => r3(Number(v)));
  if (Math.hypot(...way) > 1200 || Math.hypot(...spin) > (k.grams >= 300000 ? 8 : 24)) return false;
  const from = q.slice(2, 5);
  const standPos = from.every(v => v === null);
  if (!standPos && !from.every(v => typeof v === 'number' && Number.isFinite(v))) return false;
  const rawRoom = g_(s, 'room'), room = rawRoom ? roomOf(rawRoom) : null;
  const x = standPos ? t.x : r3(Number(from[0])), y = standPos ? t.y : r3(Number(from[1])), z = standPos ? 0 : r3(Number(from[2]));
  return Math.abs(x) < Math.min(1800, (room?.w || 3600) / 2) &&
    Math.abs(y) < Math.min(1800, (room?.d || 3600) / 2) && z >= 0 && z <= (room?.h || 1800);
};
/** @param {unknown} l @param {(i: number) => TThing | undefined} find @param {object} s @param {TString[]} strings @returns {TFling[]} */
const flung = (l, find, s, strings) => {
  /** @type {Set<number>} */ const used = new Set();
  /** @type {TFling[]} */ const kept = [];
  for (const q of Array.isArray(l) ? l : []) {
    if (!Array.isArray(q) || typeof q[1] !== 'number' || !Number.isInteger(q[1]) || typeof q[0] !== 'number' || !Number.isFinite(q[0])) continue;
    const ok = THROWS[q[1]] ? (q.length >= 8 && q.every(v => typeof v === 'number' && Number.isFinite(v))) : (q[1] >= 100 && launch(s, find(q[1] - 100), q, strings));
    if (!ok) continue;
    /** @type {(number | null)[]} */
    const rest = q.slice(2, 11).map(v => (v === null ? null : r3(Number(v))));
    kept.push([r3(Math.max(0, q[0])), q[1], ...rest]);
  }
  return kept.sort((a, b) => a[0] - b[0]).filter(q => q[1] < 100 || (!used.has(q[1]) && !!used.add(q[1]))).slice(0, FLINGS);
};
/** where each microphone is carried: two lists of [when in sixteenths, x, y, z] @param {unknown} w @returns {[number, number, number, number][][]} */
const walked = w => [0, 1].map(m => {
  const src = Array.isArray(w) && Array.isArray(w[m]) ? w[m] : [];
  /** @type {[number, number, number, number][]} */ const out = [];
  for (const q of src) {
    if (Array.isArray(q) && q.length === 4 && q.every(v => typeof v === 'number' && Number.isFinite(v))) {
      out.push([r3(Math.max(0, Number(q[0]))), r1(clamp(Number(q[1]), -FAR, FAR)), r1(clamp(Number(q[2]), -FAR, FAR)), r1(clamp(Number(q[3]), 5, 220))]);
    }
  }
  return out.sort((a, b) => a[0] - b[0]).slice(0, WALK);
});
/** @param {TState} s @param {number} slot @returns {TThing | null} */
const at = (s, slot) => s.things.find(t => t.slot === slot) || null;
// Number like names in floor order once for all the rows of a view.
/** @type {WeakMap<object, { tracks: Track[] | undefined, names: Map<number, string> }>} */
const labels = new WeakMap();
/** @param {TThing} t */
const titleOf = t => {
  const k = requiredKind(t.kind);
  const d = k.pins ? dial(k, 'STRIKES') : null;
  if ((t.kind === 'singer' || t.kind === 'baritone') && root.S88Tabletop?.stands) {
    const stands = root.S88Tabletop.stands;
    /** @type {((kind: string, fig: number | undefined) => string) | undefined} */
    const calledAs = g_(stands, 'calledAs');
    if (calledAs && typeof stands.figure === 'function') return calledAs(t.kind, stands.figure(t.slot));
  }
  return d ? shown(d, value(t, 'STRIKES')) : k.title;
};
/** @param {TState} s @returns {Map<number, string>} */
const namesOf = s => {
  // A voice card can change on its track without replacing the room.
  const tracks = root.S88?.song?.tracks, cached = labels.get(s.things);
  if (cached && cached.tracks === tracks) return cached.names;
  /** @type {Map<number, string>} */ const names = new Map();
  /** @type {Map<string, { first: number, count: number }>} */ const groups = new Map();
  for (const t of s.things) {
    const title = titleOf(t), key = t.kind + ':' + title;
    const group = groups.get(key) || { first: t.slot, count: 0 };
    if (++group.count === 2) names.set(group.first, title + ' 1');
    names.set(t.slot, group.count > 1 ? title + ' ' + group.count : title);
    groups.set(key, group);
  }
  labels.set(s.things, { tracks, names });
  return names;
};
/** @param {TState} s @param {TThing} t @returns {string} */
const called = (s, t) => {
  // The HUD also asks about a preview that is not on the floor.
  const own = titleOf(t);
  const same = s.things.filter(x => x.kind === t.kind && titleOf(x) === own);
  return same.length > 1 ? own + ' ' + (same.findIndex(x => x.slot === t.slot) + 1) : own;
};
/** the slot of a thing said by its number or its name; null: there is none @param {TState} s @param {unknown} said @returns {number | null} */
const slotFor = (s, said) => { if (typeof said !== 'string' || /^\d+$/.test(said.trim())) return Number(said); const n = said.trim().toLowerCase(), l = s.things.filter(t => [called(s, t), kind(t.kind)?.title || '', t.kind].some(x => x.toLowerCase() === n)); return l[0] ? l[0].slot : null; };
const value = (/** @type {Pick<TThing, 'kind' | 'set'>} */ t, /** @type {string} */ id) => { const d = dial(kind(t.kind), id); return d ? t.set[id] ?? d.rest : 0; };

/** The case on its castors, for the drawing and the next throw.
 * @param {TThing | undefined} t @param {TableStatus | null | undefined} now */
const onCastors = (t, now) => {
  const p = t?.kind === 'piano' ? now?.things?.[t.slot] : undefined;
  if (!t || !p || !(p[13] || p[14])) return t;
  const a = t.turn * Math.PI / 180;
  return { ...t, x: t.x + (p[13] ?? 0) * Math.cos(a), y: t.y + (p[13] ?? 0) * Math.sin(a), turn: t.turn + (p[14] ?? 0) * 180 / Math.PI };
};

/** where microphone M is by then (sixteenths into the Room's own round): as the engine carries it (Tabletop.cpp, micAt) @param {TState} s @param {number} m @param {number | null | undefined} pos @returns {[number, number, number]} */
const carried = (s, m, pos) => {
  const fallback = s.mics[m] || [0, 60, 45];
  const l = s.walk?.[m]; if (!l?.length || pos == null) return fallback;
  const p = pos % (16 * s.bars), k = l.findIndex(q => q[0] > p);
  if (k === 0) { const q0 = l[0]; return q0 ? [q0[1], q0[2], q0[3]] : fallback; }
  if (k < 0) { const ql = l[l.length - 1]; return ql ? [ql[1], ql[2], ql[3]] : fallback; }
  const a = l[k - 1], b = l[k];
  if (!a || !b) return fallback;
  const f = (p - a[0]) / (b[0] - a[0]), e = f * f * (3 - 2 * f);
  return [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e, a[3] + (b[3] - a[3]) * e];
};
// ======================================================================= placing
/** the place nearest to where a body of the table is to go, clear of all the others: [x, y] @param {TState} s @param {TableBody} b @param {readonly TableSolidSpec[]} loop */
const free = (s, b, loop, automatic = false) =>
  Solid.near(b, bodies(s, loop).filter(q => q.id !== b.id), belts(s), automatic ? 12 : undefined);
/** a thing or a microphone put somewhere, as near as there is room @param {TState} s @param {string} id @param {number} x @param {number} y @param {readonly TableSolidSpec[]} loop */
const to = (s, id, x, y, loop) => {
  const b = bodies(s, loop).find(q => q.id === id) || { id, x: 0, y: 0, turn: 0, solids: [] };
  return free(s, { ...b, x: clamp(x, -FAR, FAR), y: clamp(y, -FAR, FAR) }, loop);
};
/** the ends a string from here may go to: [[slot, end]] @param {TState} s @param {number} slot @param {boolean} belt @returns {[number, number][]} */
const fits = (s, slot, belt) => {
  /** @type {[number, number][]} */ const out = [];
  for (const t of s.things) {
    if (t.slot === slot) continue;
    const k = kind(t.kind); if (!k) continue;
    if (belt) { if (k.belt) out.push([t.slot, 0]); }
    else for (let e = 0; e < k.ins.length; e++) out.push([t.slot, e]);
  }
  return out;
};

// ======================================================================= what is done to it. Each gives a new table, or says why not
/** @param {TState} s @param {number} slot @param {Partial<TThing>} more @param {readonly TableSolidSpec[]} [loop] */
const put = (s, slot, more, loop = []) => state({ ...s, things: s.things.map(t => (t.slot === slot ? { ...t, ...more } : t)) }, loop);
/** the same, for what may change the size of a wheel: the train closes up again @param {TState} s @param {number} slot @param {Partial<TThing>} more @param {readonly TableSolidSpec[]} loop */
const grown = (s, slot, more, loop) => {
  const t = at(s, slot); if (!t) return state(s, loop);
  const next = { ...s, things: s.things.map(o => (o === t ? { ...t, ...more } : o)) }, now = at(next, slot);
  return requiredKind(t.kind).gear && now && steps(now) !== steps(t) ? resized(s, next, loop) : state(next, loop);
};
/** what the rod of a cam leans on: { slot, key (the dial it moves), x, y (its end) }, or with no slot when nothing stands there. null for what has no rod @param {TState} s @param {TThing} t */
const leans = (s, t) => {
  const k = requiredKind(t.kind); if (!k.lever) return null;
  const a = t.turn * Math.PI / 180, d = arm(t) + k.lever, x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d;
  /** @type {TThing | null} */ let best = null; let near = LEANS;
  for (const o of s.things) {
    if (o.slot === t.slot || !kind(o.kind)?.dials.length) continue; const b = o.turn * Math.PI / 180, X = (x - o.x) * Math.cos(b) + (y - o.y) * Math.sin(b), Y = (y - o.y) * Math.cos(b) - (x - o.x) * Math.sin(b);
    for (const q of solidsOf(o)) { const box = q[0] === 'box', w = box ? q[4] / 2 : 0, h = box ? q[5] / 2 : 0, far = Math.hypot(Math.max(0, Math.abs(X - q[1]) - w), Math.max(0, Math.abs(Y - q[2]) - h)) - (box ? 0 : q[4]); if (far < near) { near = far; best = o; } }
  }
  if (!best) return { slot: -1, key: '', x, y };
  if (best.knob) return { slot: best.slot, key: best.knob, knob: true, x, y }; // (a synth's: a knob of its rack)
  const o = kind(best.kind); if (!o) return { slot: -1, key: '', x, y };
  const rawKeys = [o.main, ...o.handles.map(q => q[0]), ...o.dials.map(q => q.id)].filter(id => typeof id === 'string');
  const keys = [...new Set(rawKeys)].filter(id => { const q = dial(o, id); return q && (q.curve === 'linear' || q.curve === 'exp') && o.gear?.steps !== id; });
  const pushD = dial(k, 'PUSHES'), pushIdx = pushD ? meant(pushD, value(t, 'PUSHES')) : 0;
  const key = keys[Math.min(keys.length - 1, pushIdx)]; return key ? { slot: best.slot, key, x, y } : { slot: -1, key: '', x, y };
};
/** the racks in the room whose knob a rod turns, and those that hear the room: [{ t: whose rack, key, ear, room: the room's track }] @param {SongData} song */
const rods = song => {
  const raw = song.tracks.find(x => x?.host?.id === 'tabletop')?.host?.state;
  const rawThings = raw && typeof raw === 'object' ? g_(raw, 'things') : null;
  if (!Array.isArray(rawThings) || !rawThings.some(o => o && typeof o === 'object' && (g_(o, 'knob') || g_(o, 'hears')))) return [];
  const room = song.tracks.findIndex(x => x?.host?.id === 'tabletop'), s = state(raw);
  /** @type {{ t: number, key: string, ear?: boolean, room: number }[]} */ const out = [];
  for (const o of s.things) { const on = leans(s, o), t = on?.knob ? song.tracks.findIndex(x => x.stands === on.slot) : -1; if (t >= 0 && on && !out.some(q => q.t === t)) out.push({ t, key: on.key, room }); }
  for (const o of s.things) if (o.hears) { const t = song.tracks.findIndex(x => x.stands === o.slot), had = out.find(q => q.t === t); if (had) had.ear = true; else if (t >= 0) out.push({ t, key: '', ear: true, room }); }
  return out;
};
const LEANS = 5; // cm: from how near the end of a rod reaches what it pushes
/** what a pin of so high a place on a comb plays, as a note; null for a wheel that lifts a hammer (Comb.h, noteOf) @param {TThing} t @param {number} high @param {SongData | null | undefined} song */
const noteAt = (t, high, song) => {
  const k = requiredKind(t.kind);
  const v = (/** @type {string} */ id) => { const d = dial(k, id); return d ? meant(d, value(t, id)) : 0; };
  if (!k?.pins || !dial(k, 'TEETH')) return null;
  const n = v('TEETH'), toothIdx = clamp(Math.floor(high / 100 * n - 0.005), 0, n - 1), l = root.S88?.scaleSteps?.(song?.scale || '') || [0, 2, 4, 5, 7, 9, 11], d = v('DEGREE') - 1 + toothIdx;
  return 12 * (v('OCTAVE') + 1 + Math.floor(d / l.length)) + ((song?.key ?? 0) | 0) + (l[d % l.length] ?? 0);
};
/** how many holes a wheel has, or why it has none @param {TState} s @param {number} slot */
const wheel = (s, slot) => { const t = at(s, slot); return !t ? why('not-there') : kind(t.kind)?.pins ? steps(t) : why('no-pegs'); };
// These dials store slot + 1. Keep a camera pointed and its clutches
// connected to the same things when a whole machine changes slots.
const references = (/** @type {string} */ id) => id==='screen' ? ['SHOWS'] : id==='camera'
  ? ['AIM', ...(kind(id)?.dials || []).filter(d => d.id.endsWith('FROM')).map(d => d.id)] : [];

/** @typedef {{ slot?: number, kind?: string, preset?: string, x?: number, y?: number, z?: number, turn?: number, value?: unknown, key?: string, name?: string, set?: Record<string, number>, step?: number, to?: number, high?: number, list?: unknown, wheels?: Record<number, { pins?: unknown, count?: number, set?: Record<string, number> }>, lanes?: Record<string, (number | number[])[]>, count?: number, over?: number, swing?: number, what?: string, along?: number, part?: string, of?: string, one?: number, which?: number, how?: number, broken?: unknown, roll?: unknown, at?: number, size?: number, when?: number, from?: unknown, way?: unknown, spin?: unknown, lies?: unknown[], instead?: number | string, belt?: boolean, fromEnd?: number, toEnd?: number, level?: number, string?: number, k?: number, grams?: number, direct?: boolean, off?: boolean, w?: number, d?: number, h?: number, walls?: string, mix?: number, things?: [number, number, number, number][], mics?: [number, number, number][], held?: boolean }} TActArgs */
/** @typedef {(s: TState, a: TActArgs, loop?: readonly TableSolidSpec[]) => TState | string} TActFn */
/** @type {Record<string, TActFn>} */
const ACTS = {
  /** a new thing, where there is room for it, tied to the way out if there is one */
  add(s, a, loop = []) {
    const k = typeof a.kind === 'string' ? kind(a.kind) : null; if (!k) return why('no-thing');
    if (k.one && s.things.some(t => t.kind === k.id)) return why('one-only');
    let slot = 0; while (at(s, slot)) ++slot;
    if (slot >= MOST) return why('full');
    const grand = k.id === 'robot' ? s.things.find(t => t.kind === 'piano') : undefined;
    const turn = facing(k.id, a.turn ?? grand?.turn ?? k.faces);
    const angle = grand ? grand.turn * Math.PI / 180 : 0;
    const automatic = a.x == null && a.y == null;
    const [x, y] = free(s, {
      id: 'g' + slot, turn,
      x: clamp(num(a.x, grand ? grand.x - 184 * Math.cos(angle) : 0), -FAR, FAR),
      y: clamp(num(a.y, grand ? grand.y - 184 * Math.sin(angle) : 0), -FAR, FAR),
      solids: k.id === 'tape' ? [...k.solids, ...loop] : solidsOf({ kind: k.id, set: {}, ...fittingOf(k, a) }),
    }, loop, automatic);
    const out = s.things.find(t => t.kind === 'out');
    /** @type {TString[]} */
    const strings = out && k.id !== 'looper' && k.outs.length && !k.plain && k.shelf !== 'singers' ? [...s.strings, [slot, 0, out.slot, 0, 100, 0]] : s.strings;
    const placed = state({ ...s, things: [...s.things, { slot, kind: k.id, x, y, turn, set: a.set || {}, ...fittingOf(k, a) }], strings, chosen: plain(k.id) || ['tape','rack','baffle','desk','looper',...seqKinds,'screen','projector','cloth','glitch','monitor','videosynth','scope'].includes(k.id) ? s.chosen : slot }, loop);
    return automatic ? placed : tooth(placed, [slot], loop);
  },
  /** all the things of a whole table to start from, put beside what is here: a machine added at one go */
  bring(s, a, loop = []) {
    const p = START.find(q => q.id === a.preset); if (!p) return why('no-preset');
    const more = state(p), things = more.things.filter(t => !plain(t.kind) && !(kind(t.kind)?.one && s.things.some(o => o.kind === t.kind)));
    if (!things.length) return why('no-preset'); if (s.things.length + things.length > MOST) return why('full');
    const used = new Set(s.things.map(t => t.slot));
    /** @type {Map<number, number>} */ const slots = new Map();
    let next = 0; for (const t of things) { while (used.has(next)) ++next; used.add(next); slots.set(t.slot, next); }
    const edge = (/** @type {TThing[]} */ l, /** @type {number} */ way) => Math.max(0, ...l.map(t => way * t.x + Math.max(...sizeOf(t).slice(0, 2)) / 2 + 2)), dx = s.things.some(t => !plain(t.kind)) ? r1(edge(s.things, 1) + edge(things, -1)) : 0;
    // what was led to the way out of its own table is led to this one's
    const ends = new Map(slots); for (const t of more.things) if (plain(t.kind)) { const o = s.things.find(q => q.kind === t.kind); if (o) ends.set(t.slot, o.slot); }
    const brought = (/** @type {TThing} */ t) => {
      for(const key of references(t.kind)) {
        const atIdx=Math.round(value(t,key)*.64)-1;
        const mapped = slots.get(atIdx);
        if(mapped !== undefined) t={...t,set:{...t.set,[key]:(mapped+1)*100/64}};
      }
      const ch = t.video?.channel || '';
      const m=/^(camera|synth|scope):(\d+)$/.exec(ch);
      if (m) { const ms = slots.get(Number(m[2])); t={...t,video:{channel:ms !== undefined ? m[1]+':'+ms : ''}}; }
      return t;
    };
    const firstSlot = things[0] ? slots.get(things[0].slot) : s.chosen;
    return state({
      ...s,
      things: [...s.things, ...things.map(brought).map(t => {
        const clip = t.video?.clip || '', clipMatch = /^(synth|scope):/.test(clip), clipTarget = slots.get(+clip.slice(6));
        const nextVideo = clipMatch ? (clipTarget !== undefined ? { ...t.video, clip: clip.slice(0, 6) + clipTarget } : (() => { const { clip: _c, ...restV } = t.video || {}; void _c; return restV; })()) : undefined;
        return { ...t, slot: slots.get(t.slot) ?? t.slot, x: t.x + dx, ...(nextVideo ? { video: nextVideo } : {}) };
      })],
      chosen: firstSlot ?? s.chosen,
      strings: [...s.strings, ...more.strings.filter(q => ends.has(q[0]) && ends.has(q[2]) && (slots.has(q[0]) || slots.has(q[2]))).map(q => [ends.get(q[0]) ?? q[0], q[1], ends.get(q[2]) ?? q[2], q[3], q[4], q[5]])],
    }, loop);
  },
  /** a thing taken off, and its strings with it. What led in is led on, so the sound is not lost */
  take(s, a) {
    const slot = a.slot ?? -1;
    if (!at(s, slot)) return why('not-there');
    const into = s.strings.filter(q => q[2] === slot && !q[5]), on = s.strings.filter(q => q[0] === slot && !q[5]);
    const past = into.flatMap(q => on.map(o => [q[0], q[1], o[2], o[3], Math.min(q[4], o[4]), 0]));
    return state({ ...s, things: s.things.filter(t => t.slot !== slot).map(t => {
      for(const key of references(t.kind)) if(Math.round(value(t,key)*.64)===slot+1)
        t={...t,set:{...t.set,[key]:0}};
      const refs = ['camera:' + slot, 'synth:' + slot, 'scope:' + slot];
      if (t.video?.channel && refs.includes(t.video.channel)) { const next = { ...t }; delete next.video; return next; }
      if (!t.video?.clip || !refs.includes(t.video.clip)) return t;
      const { clip: _clip, ...video } = t.video; void _clip;
      return { ...t, video };
    }), strings: [...s.strings.filter(q => q[0] !== slot && q[2] !== slot), ...past] });
  },
  move(s, a, loop = []) {
    const t = at(s, a.slot ?? -1); if (!t) return why('not-there');
    const [x, y] = to(s, 'g' + t.slot, num(a.x, t.x), num(a.y, t.y), loop);
    return tooth(put(s, t.slot, { x, y }, loop), [t.slot], loop);
  },
  /** a wheel and all that turns with it, moved together as far as there is room */
  shift(s, a, loop = []) {
    const t = at(s, a.slot ?? -1); if (!t) return why('not-there');
    const train = trains(s), mine = train[t.slot], go = new Set(s.things.filter(o => o === t || (mine && train[o.slot]?.root === mine.root)).map(o => o.slot)), all = bodies(s, loop), rest = all.filter(b => !go.has(+b.id.slice(1)) || b.id[0] !== 'g'), own = all.filter(b => !rest.includes(b));
    const dx = clamp(num(a.x, t.x), -FAR, FAR) - t.x, dy = clamp(num(a.y, t.y), -FAR, FAR) - t.y;
    /** @param {number} f @returns {[number, number]} */
    const by = f => [r1(dx * f), r1(dy * f)];
    const fits_ = (/** @type {number} */ f) => { const [u, v] = by(f); return own.every(b => Solid.clear({ ...b, flat: undefined, x: b.x + u, y: b.y + v }, rest)); };
    let f = 1; while (f > 0.01 && !fits_(f)) f *= 0.8; if (f <= 0.01) return s; const [u, v] = by(f);
    return state({ ...s, things: s.things.map(o => (go.has(o.slot) ? { ...o, x: o.x + u, y: o.y + v } : o)) }, loop);
  },
  /** it turns, and gives way if it turned into something */
  turn(s, a, loop = []) {
    const t = at(s, a.slot ?? -1); if (!t) return why('not-there');
    const q = { ...s, things: s.things.map(e => (e === t ? { ...t, turn: Math.round(num(a.value, 0)) } : e)) }, [x, y] = to(q, 'g' + t.slot, t.x, t.y, loop);
    return tooth(put(q, t.slot, { x, y }, loop), [t.slot], loop);
  },
  /** many put down at once, where a hand's shove left them (ui/table/hands.js) */
  place(s, a, loop = []) {
    /** @type {Map<number, [number, number, number, number]>} */
    const go = new Map((a.things || []).map(q => [q[0], q]));
    /** @type {Map<number, [number, number, number]>} */
    const mics = new Map((a.mics || []).map(q => [q[0], q]));
    return tooth(state({ ...s, things: s.things.map(t => { const q = go.get(t.slot); return q ? { ...t, x: q[1], y: q[2], turn: q[3] } : t; }), mics: s.mics.map((m, i) => { const q = mics.get(i); return q ? [q[1], q[2], m[2]] : m; }), ...(s.walk ? { walk: s.walk.map((l, i) => (mics.has(i) ? [] : l)) } : {}) }, loop), a.held ? [] : [...go.keys()], loop);
  },
  set(s, a, loop = []) {
    const t = at(s, a.slot ?? -1), d = t && typeof a.key === 'string' ? dial(kind(t.kind), a.key) : null; if (!t || !d) return why('no-dial');
    return grown(s, t.slot, { ...(t.kind==='screen' && d.id==='SHOWS' ? { video:undefined } : {}), set: { ...t.set, [d.id]: clamp(num(a.value, d.rest), 0, 100) } }, loop);
  },
  preset(s, a, loop = []) {
    const t = at(s, a.slot ?? -1), p = t && kind(t.kind)?.presets.find(x => x[0] === a.name); if (!t || !p) return why('no-preset');
    return grown(s, t.slot, { set: { ...p[1] } }, loop);
  },
  /** a peg put in at a step, or one there already raised or lowered */
  pin(s, a) {
    const slot = a.slot ?? -1, t = at(s, slot), n = wheel(s, slot); if (!t || typeof n === 'string') return typeof n === 'string' ? n : why('not-there');
    const step = num(a.step, -1); if (!(step >= 0 && step < n)) return why('no-hole');
    const had = (t.pins || []).filter(q => Math.abs(q[0] - step) >= 0.2); if (had.length >= PINS) return why('pegs-full');
    return put(s, t.slot, { pins: pegs([...had, [step, num(a.high, 80)]]) });
  },
  unpin(s, a) {
    const slot = a.slot ?? -1, t = at(s, slot), n = wheel(s, slot); if (!t || typeof n === 'string') return typeof n === 'string' ? n : why('not-there');
    const cur = t.pins || [], left = cur.filter(q => Math.abs(q[0] - num(a.step, -1)) >= 0.2);
    return left.length === cur.length ? why('no-peg') : put(s, t.slot, { pins: left });
  },
  /** a peg slid round to another place, over none that stands between */
  slide(s, a) {
    const slot = a.slot ?? -1, t = at(s, slot), n = wheel(s, slot); if (!t || typeof n === 'string') return typeof n === 'string' ? n : why('not-there');
    const cur = t.pins || [], stp = num(a.step, -1);
    /** @type {[number, number] | null} */
    const one = cur.reduce((/** @type {[number, number] | null} */ b, q) => (Math.abs(q[0] - stp) < (b ? Math.abs(b[0] - stp) : 0.2) ? q : b), null);
    if (!one) return why('no-peg');
    const to_ = ((num(a.to, one[0]) % n) + n) % n;
    if (cur.some(q => q !== one && (Math.abs(q[0] - to_) < 0.2 || Math.abs(Math.abs(q[0] - to_) - n) < 0.2))) return why('peg-there');
    return put(s, t.slot, { pins: pegs([...cur.filter(q => q !== one), [to_, a.high == null ? one[1] : a.high]]) });
  },
  /** all of a wheel's pegs at once */
  pins(s, a) { const slot = a.slot ?? -1, n = wheel(s, slot); return typeof n === 'string' ? n : put(s, slot, { pins: pegs(a.list) }); },
  /** many wheels' pegs at once, and how many steps each has: { slot: { pins, count } } */
  pegs(s, a, loop = []) {
    const go = a.wheels || {}, next = { ...s, things: s.things.map(t => { const q = go[t.slot], k = kind(t.kind); if (!q || !k?.pins) return t; const d = k.gear && typeof k.gear.steps === 'string' && q.count ? dial(k, k.gear.steps) : null; return { ...t, pins: pegs(q.pins), set: { ...t.set, ...(d && q.count ? { [d.id]: asked(d, clamp(q.count, d.lo, d.hi)) } : {}), ...(q.set || {}) } }; }) };
    return resized(s, next, loop);
  },
  /** a drummer's bar on the wheels: lanes { K: [[step, height]] }, how many steps it has, how far the rims go meanwhile (a sixteenth is
   *  one), and how late every second step is, in percent of two. Each wheel takes the lane of what it strikes. A lane that is left
   *  over goes to a wheel that has none, and what stands under that hammer is changed for what the lane wants */
  beat(s, a, loop = []) {
    const all = s.things.filter(t => { const k = kind(t.kind); return !!k?.pins && !!dial(k, 'STRIKES'); }); if (!all.length || !all[0]) return why('no-pegs');
    const cnt = a.count ?? 16;
    /** @type {Record<string, [number, number][]>} */
    const lanes = {};
    for (const [k, l] of Object.entries(a.lanes || {})) {
      const p = pegs(l, cnt);
      if (p.length) lanes[k] = p;
    }
    if (!Object.keys(lanes).length) return why('no-beat');
    const k0 = kind(all[0].kind), D = dial(k0, 'STRIKES'), G = dial(k0, 'GEAR'), ratio = cnt / (a.over || cnt), g = GEARS.findIndex(q => Math.abs(q - ratio) < 1e-3);
    /** @type {Record<string, number>} */
    const set = g >= 0 && G ? { GEAR: asked(G, g) } : {};
    /** @type {Record<number, { pins: [number, number][], count: number, set: Record<string, number> }>} */
    const go = {};
    /** @type {Set<string>} */ const given_ = new Set();
    /** @type {TThing[]} */ const left = [];
    const give = (/** @type {TThing} */ t, /** @type {string} */ k, /** @type {Record<string, number>} */ more = {}) => { given_.add(k); go[t.slot] = { count: cnt, pins: lanes[k] || [], set: { ...set, HAMMER: 100, ...more } }; };
    for (const t of all) { const idx = D ? Math.round(meant(D, value(t, 'STRIKES'))) : 0; const k = (WANTS[idx] || '').split('').find(q => lanes[q] && !given_.has(q)); if (k) give(t, k); else left.push(t); }
    const rest = 'KSCHOTRB'.split('').filter(k => lanes[k] && !given_.has(k)); // (as a drummer would sooner have them)
    for (const t of left) { const k = rest.shift(); const gv = k ? GIVES[k] : undefined; if (k && D && gv !== undefined) give(t, k, { STRIKES: asked(D, gv) }); else go[t.slot] = { count: cnt, pins: [], set }; }
    const pegsAct = ACTS.pegs;
    const next = pegsAct ? pegsAct(s, { wheels: go }, loop) : s;
    if (typeof next === 'string') return next;
    const late = clamp(num(a.swing, 50), 50, 75);
    return state({ ...next, things: next.things.map(t => { const tk = kind(t.kind), b = tk?.gear?.drives ? dial(tk, 'BEAT') : null; return b ? { ...t, set: { ...t.set, BEAT: asked(b, late) } } : t; }) }, loop);
  },
  /** something laid on a piano's strings, what lies there moved, and taken off again */
  lay(s, a) {
    const t = at(s, a.slot ?? -1), k = t && kind(t.kind); if (!t) return why('not-there'); if (!k?.lays) return why('no-strings'); if (typeof a.what !== 'string' || !k.lays.includes(a.what)) return why('no-thing');
    const cur = t.lies || [];
    if (cur.length >= LAID) return why('strings-full');
    const at_ = seats(cur), used = at_.filter((_, i) => cur[i]?.[0] === a.what);
    /** @type {TLie[]} */
    const all = [...cur, [a.what, num(a.key, 60), num(a.along, 40)]];
    let freeSeat = 0; while (used.includes(freeSeat)) ++freeSeat;
    return put(s, t.slot, { lies: k.takes ? seated(all, [...at_, freeSeat]) : all });
  },
  /** a part of another material: all of them, or the one by its number */
  make(s, a) {
    const t = at(s, a.slot ?? -1), q = t && requiredKind(t.kind).made?.find(x => x.part === a.part); if (!t) return why('not-there'); if (!q || typeof a.of !== 'string' || !q.of.includes(a.of) || (a.one != null && !(a.one >= 0 && a.one < (q.many ?? 1)))) return why('not-made');
    const rest = Object.fromEntries(Object.entries(t.made || {}).filter(([k]) => a.one != null ? k !== q.part + '.' + a.one : k !== q.part && !k.startsWith(q.part + '.')));
    return put(s, t.slot, { made: { ...rest, [q.part + (a.one != null ? '.' + a.one : '')]: a.of } });
  },
  carry(s, a) {
    const t = at(s, a.slot ?? -1), oneIdx = a.one ?? -1, q = t?.lies?.[oneIdx]; if (!t || !q) return why('nothing-lies');
    /** @type {TLie} */
    const nextQ = q.length > 3 && q[3] !== undefined ? [q[0], num(a.key, q[1]), num(a.along, q[2]), q[3]] : [q[0], num(a.key, q[1]), num(a.along, q[2])];
    return put(s, t.slot, { lies: (t.lies || []).map(o => (o === q ? nextQ : o)) });
  },
  lift(s, a) {
    const t = at(s, a.slot ?? -1); if (!t?.lies?.length || (a.one != null && !t.lies[a.one])) return why('nothing-lies');
    const stay = (/** @type {TLie[]} */ l) => l.filter((_, i) => i !== a.one), left = stay(t.lies);
    const staySeats = seats(t.lies).filter((_, i) => i !== a.one);
    return put(s, t.slot, { lies: a.one == null ? [] : kind(t.kind)?.takes ? seated(left, staySeats) : left });
  },
  /** one thing about how worn it is as the song begins; how: 0 is whole again */
  wear(s, a) {
    const t = at(s, a.slot ?? -1); if (!t) return why('not-there');
    const k = kind(t.kind); if (!k?.wears) return why('no-wear');
    const what = typeof a.what === 'string' ? a.what : '';
    if (k.wear ? !k.wear[what]?.depth : ['dent', 'joint'].includes(what)) return why('no-thing');
    if (!HOW[what] || (what === 'finger' || what === 'arm') !== (t.kind === 'robot') || BREAKS.includes(what) !== (t.kind === 'automaton') || SINGER_BREAKS.includes(what) !== (k.shelf === 'singers')) return why('no-thing');
    const indexed = k.wear?.[what]?.indexed;
    const which = indexed ? clamp((a.which ?? 0)|0, 0, indexed - 1) : t.kind === 'robot' ? clamp((a.which ?? 0)|0, 0, what === 'arm' ? 1 : 9) : t.kind === 'automaton' ? 60 : what === 'crack' || SINGER_BREAKS.includes(what) ? 0 : num(a.which, 60), left = (t.worn || []).filter(q => q[0] !== what || q[1] !== which);
    return put(s, t.slot, { worn: a.how ? [...left, [what, which, a.how]] : left });
  },
  /** all of it, as the engine says it is now */
  scars(s, a) {
    const t = at(s, a.slot ?? -1);
    if (!t) return why('not-there');
    if (!hurts(kind(t.kind))) return why('no-wear');
    /** @type {Partial<TThing>} */ const patch = {};
    if (Array.isArray(a.list)) patch.worn = wearing(a.list, kind(t.kind)?.wear || null);
    if (Array.isArray(a.broken)) { const k = kind(t.kind); if (k) Object.assign(patch, broken_(k, a.broken)); } else patch.broken = [];
    return put(s, t.slot, patch);
  },
  /** one press, and all of it is whole: strings, hammers, legs and paper */
  mend(s, a) {
    const go = s.things.filter(t => hurts(kind(t.kind)) && (a.slot == null || t.slot === a.slot)); if (!go.length) return why('no-wear');
    return state({ ...s, things: s.things.map(t => { if (!go.includes(t)) return t; const { worn, broken, roll, ...rest } = t; void worn; void broken; return { ...rest, mends: (t.mends || 0) + 1, ...(roll ? { roll: { ...roll, tears: [] } } : {}) }; }) });
  },
  /** a roll put in, taken out (none), and torn */
  roll(s, a) { const t = at(s, a.slot ?? -1), r = a.roll ? paper(a.roll) : null; return !t ? why('not-there') : !kind(t.kind)?.roll ? why('no-roll') : !r ? why('no-notes') : put(s, t.slot, { roll: r }); },
  unroll(s, a) { const t = at(s, a.slot ?? -1); return !t?.roll ? why('no-paper') : put(s, t.slot, { roll: null }); },
  tear(s, a) {
    const t = at(s, a.slot ?? -1); if (!t?.roll) return why('no-paper'); const l = t.roll.tears || []; if (l.length >= TEARS) return why('all-torn');
    return put(s, t.slot, { roll: { ...t.roll, tears: [...l, [num(a.at, 0), num(a.key, 60), num(a.size, 30)]] } });
  },
  /** thrown, and it lies there now; one: it lay about already, and is thrown again. Too many: the first one is gone */
  throw(s, a, loop = []) {
    const what = typeof a.what === 'string' ? a.what : '';
    if (/^slot:\d+$/.test(what)) {
      const slot = Number(what.slice(5)), t = at(s, slot), list = s.flings || [];
      if (!t) return why('not-there');
      if (!throwable(t)) return why('cannot-throw');
      if (list.some(q => q[1] === 100 + slot)) return why('already-thrown');
      if (list.length >= FLINGS) return why('throws-full');
      const when = a.when ?? 0;
      if (![a.from, a.way, a.spin].every(q => q == null || (Array.isArray(q) && q.length === 3 && q.every(v => typeof v === 'number' && Number.isFinite(v)))) ||
          !Number.isFinite(when) || !(when >= 0 && when < s.bars * 16)) return why('bad-throw');
      const fromArr = Array.isArray(a.from) ? a.from : [null, null, null];
      const wayArr = Array.isArray(a.way) ? a.way : [0, 0, 200];
      const spinArr = Array.isArray(a.spin) ? a.spin : [0, 0, 0];
      const row = [when, 100 + slot, ...fromArr, ...wayArr, ...spinArr];
      if (!launch(s, t, row, s.strings)) return why('bad-throw');
      return state({ ...s, flings: [...list, row] }, loop);
    }
    if (!THROWS.includes(what)) return why('no-thing'); if (a.slot != null && !at(s, a.slot)) return why('not-there'); if (a.one != null && !s.thrown?.[a.one]) return why('nothing-lies');
    return state({ ...s, thrown: [...(s.thrown || []).filter((_, i) => i !== a.one), ...(a.lies ? [[what, ...a.lies]] : [])] }, loop);
  },
  /** what was thrown is taken away again: all of it, or one */
  gather(s, a, loop = []) {
    if (!s.thrown?.length || (a.one != null && !s.thrown[a.one])) return why('nothing-lies'); return state({ ...s, thrown: s.thrown.filter((_, i) => a.one != null && i !== a.one) }, loop);
  },
  tie(s, a, loop = []) {
    const fromSlot = typeof a.from === 'number' ? a.from : -1, toSlot = typeof a.to === 'number' ? a.to : -1;
    const old = a.instead == null ? null : typeof a.instead === 'string' ? s.strings.find(q => q[2] === toSlot && q[0] === slotFor(s, a.instead)) : s.strings[a.instead];
    const f = at(s, fromSlot), toT = at(s, toSlot), belt = !!(a.belt ?? old?.[5]); if (a.instead != null && !old) return why('no-string'); if (!f || !toT) return why('two-ends');
    if (f === toT) return why('itself');
    const fk = kind(f.kind);
    if (!fk || !fits(s, fromSlot, belt).some(e => e[0] === toSlot && (belt || e[1] === ((a.toEnd ?? 0) | 0))) || (belt ? !fk.belt : !(((a.fromEnd ?? 0) | 0) < fk.outs.length))) return why('no-fit');
    /** @type {TString} */
    const q = [fromSlot, (a.fromEnd ?? 0) | 0, toSlot, (a.toEnd ?? 0) | 0, num(a.level, old ? old[4] : 100), belt ? 1 : 0];
    const same = (/** @type {TString} */ o) => o[0] === q[0] && o[1] === q[1] && o[2] === q[2] && o[3] === q[3] && o[5] === q[5];
    const next = { ...s, strings: old ? s.strings.filter(o => o === old || !same(o)).map(o => (o === old ? q : o)) : [...s.strings.filter(o => !same(o)), q] }; // (INSTEAD: a string's end moved)
    if (toT.kind === 'scope') next.strings = next.strings.filter(x => x === q || x[2] !== q[2] || x[3] !== q[3]);
    if (belt) {
      const all = bodies(s, loop), end = all.find(b => b.id === 'g' + fromSlot), other = all.find(b => b.id === 'g' + toSlot);
      const tie = end && other ? belts(next).find(e => e.ends[0] === end.id && e.ends[1] === other.id) : undefined;
      if (!end || !other || !tie || !Solid.clear(tie.line(end, other), all.filter(b => b !== end && b !== other))) return why('belt-way');
    }
    return state(next, loop);
  },
  untie(s, a) {
    const idx = a.string ?? -1;
    if (!s.strings[idx]) return why('no-string');
    return state({ ...s, strings: s.strings.filter((_, i) => i !== idx) });
  },
  string: (s, a) => { const idx = a.string ?? -1; return s.strings[idx] ? state({ ...s, strings: s.strings.map((q, i) => (i === idx ? [q[0], q[1], q[2], q[3], num(a.value, q[4]), q[5]] : q)) }) : why('no-string'); },
  choose: (s, a) => { const t = at(s, a.slot ?? -1); return !t ? why('not-there') : !playable(t.kind) ? why('no-notes-in') : state({ ...s, chosen: t.slot }); },
  mic(s, a, loop = []) {
    const k = a.k ?? -1, m = s.mics[k]; if (!m) return why('two-mics');
    /** @type {[number, number, number][]} */
    const nextMics = [];
    for (const o of s.mics) nextMics.push(o === m ? [o[0], o[1], clamp(num(a.z, m[2]), 5, 220)] : o);
    /** @type {TState} */
    const q = { ...s, mics: nextMics };
    const [x, y] = to(q, 'm' + k, num(a.x, m[0]), num(a.y, m[1]), loop);
    return state({ ...q, mics: q.mics.map((o, i) => (i === k ? [x, y, o[2]] : o)), ...(s.walk ? { walk: s.walk.map((l, i) => (i === k ? [] : l)) } : {}) }, loop);
  },
  pour: (s, a, loop = []) => state({ ...s, pour: [a.x, a.y, a.grams] }, loop),
  cloth: (s, a) => state({ ...s, cloth: a.value == null ? !s.cloth : a.value }),
  bars: (s, a) => state({ ...s, bars: a.value }),
  listen: (s, a) => state({ ...s, direct: a.direct ?? !s.direct }),
  level: (s, a) => state({ ...s, level: a.value }),
  /** the room: any of w, d, h, walls and mix; off: none */
  room: (s, a) => state({ ...s, room: a.off ? null : { ...(s.room || {}), ...Object.fromEntries(['w', 'd', 'h', 'walls', 'mix'].filter(k => g_(a, k) != null).map(k => [k, g_(a, k)])) } }),
  light: (s, a) => state({ ...s, light: a.value }),
  style: (s, a) => (STYLES.includes(String(a.value).toUpperCase()) ? state({ ...s, style: String(a.value).toUpperCase() }) : why('no-style')),
  from: (s, a) => state({ ...s, from: a.value }),
  /** moves of a dial, made while the song played: kept with their places in it, over what was there between them */
  gesture(s, a) {
    const slot = a.slot ?? -1, t = at(s, slot), l = a.list;
    if (!t || typeof a.key !== 'string' || !dial(kind(t.kind), a.key) || !Array.isArray(l) || l.length < 2 || !l.every(v => typeof v === 'number' && Number.isFinite(v))) return why('no-gesture');
    const had = (s.gestures || []).find(g => g[0] === slot && g[1] === a.key), from = l[0] ?? 0, toPos = l[l.length - 2] ?? 0;
    /** @type {number[]} */ const keep = [];
    /** @type {number[]} */ const after = [];
    if (had) for (let i = 0; i < had[2].length; i += 2) { const hi = had[2][i] ?? 0, hv = had[2][i + 1] ?? 0; if (hi < from) keep.push(hi, hv); else if (hi > toPos) after.push(hi, hv); }
    return state({ ...s, gestures: [...(s.gestures || []).filter(g => g !== had), [slot, a.key, [...keep, ...l.map(v => Math.round(v * 1000) / 1000), ...after]]] });
  },
  forget: (s, a) => state({ ...s, gestures: (s.gestures || []).filter(g => a.slot != null && (g[0] !== a.slot || (a.key && g[1] !== a.key))) }),
};

// ======================================================================= whole tables to start from
const T = (/** @type {number} */ slot, /** @type {string} */ kind_, /** @type {number} */ x, /** @type {number} */ y, /** @type {Record<string, number>} */ set = {}, turn = 0) => ({ slot, kind: kind_, x, y, turn, set });
const starts = () => {
  /** @type {TStart[]} */ const extra = g_(root, 'S88TableStarts') || [];
  /** @type {TStart[]} */
  const list = [
    // (a cord to the way out: this one is there to show what a string does. The same fan in the open is the next)
    { id: 'first', name: msg('tabletop-start-first'), folder: 'first', from: 'TRACK', things: [T(0, 'in', -46, 0), T(1, 'fan', 0, 0, { SPEED: 30, SWEEP: 50 }, 90), T(2, 'out', 44, 0)], strings: [[0, 0, 1, 0], [1, 0, 2, 0]] },
    { id: 'air', name: msg('tabletop-start-air'), folder: 'first', from: 'TRACK', things: [T(0, 'in', -90, -40), T(1, 'fan', 30, -20, { SPEED: 16, NEAR: 100 }, 90), T(2, 'out', 60, 60)], strings: [[0, 0, 1, 0]] },
    ...extra, // (and what each thing brings: ui/table/things/NAME/start.json)
  ];
  return list.filter(p => p.things.every(t => typeof t.kind === 'string' && kind(t.kind)));
};
/** @type {TStart[]} */
const START = (() => {
  const L = root.S88L10n, tbl = L ? g_(L, 'table') : null;
  return typeof tbl === 'function' ? Reflect.apply(tbl, L, [starts]) : starts();
})();
const fresh = () => state(START[0]);

// ======================================================================= what the engine is given
/** the table as text. Something lies in the way in while the track sounds there, so that what stands by knows it: a drum is not struck by the notes of
 * a saxophone (`sung`, src/stellate88/table/Rung.h) @param {TState} s @param {Song} [song] */
const spec = (s, song) => {
  const M = root.S88, scale = song && M?.scaleSteps?.(song.scale || '');
  // Visual controls are song data. Never send their values or lanes to
  // the native processor (its dial indices and lane budget stay fixed).
  /** @type {Map<number, Set<string>>} */
  const visual = new Map();
  for(const t of s.things) {
    const k=kind(t.kind);
    if(k && k.nativeCount!=null) visual.set(t.slot,new Set(k.dials.slice(k.nativeCount).map(d=>d.id)));
  }
  if(visual.size) s={...s,things:s.things.map(t=>visual.has(t.slot)
    ? {...t,set:Object.fromEntries(Object.entries(t.set).filter(([id])=>!visual.get(t.slot)?.has(id)))} : t),
    ...(s.gestures ? { gestures:s.gestures.filter(g=>!visual.get(g[0])?.has(g[1])) } : {})};
  // Extra destinations follow the main dial in thing.spl. The eight TABLE slots run in order of assembly.
  /** @type {[number, string][]} */
  const hands = [];
  for (const t of s.things) {
    const k = kind(t.kind);
    if (!k?.main) continue;
    for (const id of [k.main, ...(k.mod || [])]) {
      if (hands.length < HANDS) hands.push([t.slot, id]);
    }
  }
  const train = trains(s);
  /** @type {Set<number>} */
  const linked = new Set();
  const tracks = song?.tracks?.flatMap(tr => {
    const standsSlot = tr.stands;
    if (standsSlot == null || standsSlot < 0 || tr.host?.id === 'builder') return [];
    // Cabinets wired into a Room machine still use its microphone path.
    // A panel placed by stand.all just follows the song.
    const o = at(s, standsSlot);
    const wired = o?.patched?.some(slot => !at(s,slot)?.seq?.follow);
    if (o && ['speaker','synth'].includes(o.kind)) {
      if (!s.direct && wired) return [];
      if (o.set?.LEVEL === (tr.level ?? 80) / 2) linked.add(o.slot);
    }
    return [standsSlot];
  });
  // Band already applies the strip fader to the microphones. Its linked LEVEL is the same gain.
  if (linked.size) s = { ...s, things: s.things.map(o =>
    linked.has(o.slot) ? { ...o, set: { ...o.set, LEVEL: 50 } } : o) };
  return JSON.stringify({
    ...(s.direct ? { direct: 1 } : {}), ...(tracks?.length ? { tracks } : {}),
    things: s.things.map(o => {
      const { video: _video, ...body } = o; void _video;
      const ok = kind(o.kind);
      const t = {
        ...body,
        ...(o.kind === 'desk' ? { deskWidth: deskWidth(song) } : {}),
        ...(o.made && ok?.made ? { made: Object.entries(o.made).map(([id, of]) => { const [part, one] = id.split('.'); return [ok.made?.findIndex(q => q.part === part) ?? -1, one == null ? -1 : +one, of]; }) } : {}),
        ...(o.lies && ok?.lays ? { lies: o.lies.map(q => [ok.lays?.indexOf(q[0]) ?? -1, q[1], q[2], ...q.slice(3)]) } : {}),
        ...(o.kind === 'in' && s.from === 'TRACK' ? { lies: [[0, 1, 0]] } : {}),
        ...(o.worn ? { worn: o.worn.map(q => [WORN.indexOf(q[0]), q[1], q[2]]) } : {}),
        ...(o.roll ? { roll: holes(o.roll) } : {}),
        ...((ok?.lays || o.kind === 'automaton' || o.kind === 'robot') && s.thrown ? { rests: rests(s, o.slot) } : {}),
      };
      const on = leans(s, o), trn = train[t.slot];
      return trn ? { ...t, train: [trn.root, trn.ratio, trn.sign], ...(on && on.slot >= 0 ? { push: [on.slot, on.knob ? '*' : on.key] } : {}) } : t;
    }),
    ...(s.cables ? { cables: s.cables } : {}), strings: s.strings, chosen: s.chosen, mics: s.mics, pour: s.pour, bars: s.bars, level: s.level, knocks: s.knocks, cloth: s.cloth, seed: s.seed,
    ...(s.room ? { room: s.room } : {}), ...(s.thrown ? { thrown: lain(s) } : {}),
    ...(s.flingVersion === 1 ? { flingVersion: 1 } : {}), ...(s.flings ? { flings: s.flings } : {}), ...(s.walk ? { walk: s.walk } : {}),
    hands: hands.map((pair, i) => [i, ...pair]), gestures: s.gestures || [], key: song ? (song.key ?? 0) | 0 : 0,
    scale: scale ? scale.reduce((b, n) => b | (1 << (n % 12)), 0) : 0xFFF,
  });
};
for (const [name, act] of Object.entries(ACTS)) ACTS[name] = (s, a, loop) => { const next = act(s, a, loop); return typeof next === 'string' || !next?.things ? next : sided(s, next); };

/** the insert that is the table @param {TState} s @param {Song} [song] */
const insert = (s, song) => { const M = root.S88; return Object.assign(M.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog: -1, tabletop: spec(s, song) }); };
/** what it all costs, in hundredths of one core @param {TState} s */
const price = s => Math.round(s.things.reduce((n, t) => n + (kind(t.kind)?.price ?? 0), 0.2) * 10) / 10;

/** @type {{ define(d: object): unknown } | undefined} */
const H = g_(root, 'S88Hosts');
if (H) H.define({ id: 'tabletop', v: VERSION, title: 'THE TABLE', about: msg('tabletop-about'), face: 'frame', frame: { kind: 'lab', id: 'table' }, parts: 1, ownMod: true,
  fresh, presets: () => START.map(p => ({ name: p.name, state: state(p) })),
  params: (/** @type {unknown} */ raw) => { const s = state(raw); return s.things.flatMap(t => { const k = kind(t.kind); return k ? k.dials.map(d => ({ key: t.slot + '.' + d.id, name: k.title + ' ' + d.name, unit: '%', min: 0, max: 100, def: d.rest, value: value(t, d.id) })) : []; }); },
  set: (/** @type {object} */ s, /** @type {string} */ key, /** @type {number} */ v) => { const [slot, id] = key.split('.'), setAct = ACTS.set, to = setAct ? setAct(state(s), { slot: +(slot ?? -1), ...(id !== undefined ? { key: id } : {}), value: v }) : ''; if (typeof to !== 'string') Object.assign(s, to); },
  slots: Array.from({ length: HANDS }, (_, i) => ({ name: 'TABLE ' + (i + 1), dst: 'INSERT 1 P' + (i + 1) })),
  build: (/** @type {unknown} */ raw, /** @type {{ song: Song, t: number }} */ o) => {
    const s = state(raw, root.S88Tabletop?.loop?.(o.song)), M = root.S88, was = o.song.tracks[o.t], table = insert(s, o.song), own = (was?.inserts || []).filter((/** @type {Insert | null | undefined} */ x) => x && x.type && x.type !== 'OFF').slice(0, 2);
    /** @type {Track} */ let tr;
    if (s.from === 'TRACK' && was) { tr = { ...was, level: 80, pan: 0 }; delete tr.host; } // (its own sound, played into the table)
    else { const env = { a: 0, d: 100, s: 100, r: 60 }; tr = M.newTrack(o.t, { name: was?.name || 'TABLE', mode: 1, patch: M.patch({ name: 'TABLE', filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [M.op({ type: 'OSC', level: 0, vel: 0, env })] }), out: 0, follow: 'OFF' }); tr.level = 80; tr.pan = 0; }
    tr.inserts = [table, ...own];
    return { tracks: [tr], keys: [(/** @type {number} */ n) => n] };
  } });

/** of a kit that has one, only the snare is played on the snare in the room, and only the kick on the kick @type {Record<string, RegExp>} */
const HEADS = { snare: /SNARE|CAIXA|\bSD\b/i, kick: /KICK|BASS DRUM|\bBD\b/i };
// a track that stands at one thing of the song's Table and plays it: a player in the room (docs/ROOM.md). Its sound is what the near
// microphone hears, which the engine puts where the track's own would be: so it has none of its own here, only its notes and its effects
if (H) H.define({ id: 'stand', v: 1, title: 'IN THE ROOM', about: msg('room-about'), face: 'frame', frame: { kind: 'lab', id: 'table' }, parts: 1, ownMod: true,
  fresh: () => ({ slot: 0 }), presets: () => [],
  params: (/** @type {{ slot?: number, patch?: boolean } | null | undefined} */ raw, /** @type {Song | undefined} */ song) => {
    const rt = song?.tracks?.findIndex(x => x.host?.id === 'tabletop') ?? -1;
    if (rt < 0 || !song) return [];
    const s = song.tracks[rt]?.host?.state;
    if (!s || typeof s !== 'object') return [];
    const ts = state(s), x = at(ts, (raw?.slot ?? 0) | 0);
    if (!x || (raw?.patch && ts.direct)) return [];
    // Band::source / radiate: a plain seat trims the patch. Prepared bodies play their model.
    const k = kind(x.kind); if (!k) return [];
    const model = !raw?.patch || !!x.lies?.length || !!x.worn?.length || Object.keys(x.made || {}).length > 0 ||
      !!(x.roll && holes(x.roll).length) || rests(ts, x.slot).length > 0;
    return k.dials.filter(d => model || d.id === 'LOUD' || d.id === 'LEVEL' || (k.shelf === 'singers' && d.id === 'CHEST')).map(d => ({
      rate: 'control', slot: -1,
      key: d.id, name: d.name, label: d.name, unit: d.unit || '', min: 0, max: 100,
      def: d.rest, value: x.set?.[d.id] ?? d.rest, curve: d.curve, marks: d.marks, roomSlot: x.slot, dial: d,
    }));
  },
  set() {},
  setOps: (/** @type {Song} */ song, /** @type {number} */ t, /** @type {string} */ key, /** @type {number} */ v) => {
    const O = root.S88Ops, rt = song?.tracks?.findIndex(x => x.host?.id === 'tabletop') ?? -1;
    if (rt < 0) return { ops: [], error: 'No room' };
    const tr = song.tracks[t], rtState = song.tracks[rt]?.host?.state;
    if (!tr) return { ops: [], error: 'No track' };
    const slot = tr.host?.id === 'stand' ? tr.host.state?.slot : tr.stands;
    const setAct = ACTS.set;
    const to = setAct ? setAct(state(rtState, root.S88Tabletop?.loop?.(song)), { slot, key, value: v }) : '';
    return typeof to === 'string' ? { ops: [], error: to } : { ops: [O.set(['tracks', rt, 'host', 'state'], to)], error: '' };
  },
  slots: [],
  build: (/** @type {{ slot?: number } | null | undefined} */ raw, /** @type {{ song: Song, t: number }} */ o) => {
    // (where there is no such thing, or no Table, it plays its own sound; and where somebody stands already it plays as a second hand)
    const slot = (raw?.slot ?? 0) | 0, all = o.song.tracks, there = all.find(x => x.host?.id === 'tabletop')?.host?.state;
    /** @type {TThing[] | undefined} */ const thList = there && typeof there === 'object' ? g_(there, 'things') : undefined;
    const found = Array.isArray(thList) ? thList.find(x => x.slot === slot) : undefined;
    if (!found) return null;
    const M = root.S88, was = all[o.t], env = { a: 0, d: 100, s: 100, r: 60 }, own = (was?.inserts || []).filter((/** @type {Insert | null | undefined} */ x) => x && x.type && x.type !== 'OFF');
    const first = all.findIndex(x => x.host?.id === 'stand' && ((x.host.state?.slot ?? 0) | 0) === slot), head = HEADS[found.kind], one = !!(head && was?.mode === 3 && was.kit?.some((/** @type {Patch | null | undefined} */ p) => p?.name && head.test(p.name)));
    const tr = M.newTrack(o.t, { name: was?.name || 'PLAYER', mode: 1, patch: M.patch({ name: 'PLAYER', filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [M.op({ type: 'OSC', level: 0, vel: 0, env })] }), out: 0, follow: 'OFF' });
    return { tracks: [{ ...tr, level: 80, pan: 0, ...(first < o.t ? { playsInto: first } : { stands: slot }), inserts: own.length ? own : tr.inserts }], keys: [was?.mode === 3 ? (/** @type {number} */ n) => (one && head && !head.test(was.kit?.[n]?.name || '') ? null : 36 + n) : (/** @type {number} */ n) => n] };
  } });

const setTransform = (/** @type {TState} */ s, /** @type {number} */ slot, /** @type {TransformProgram | null} */ prog) => {
  const things = (s.things || []).map(x => {
    if (x.slot !== slot) return x;
    const next = { ...x };
    if (prog && root.S88Transforms) next.transform = root.S88Transforms.normalize(prog);
    else delete next.transform;
    return next;
  });
  return { ...s, things };
};
const runTransform = (/** @type {TThing | null | undefined} */ thing, /** @type {TransformNote[]} */ notes, /** @type {TransformCtxInput} */ ctx) => {
  if (!thing?.transform || !root.S88Transforms) return notes;
  return root.S88Transforms.run(thing.transform, notes, ctx).notes;
};
// loop(song): the solids of the song's tape about its machine; ui/os/app/tabletop.js, which can lay a tape, gives it
/** @type {{ S88Tabletop: Pick<S88TabletopApi, 'MOST' | 'LAID' | 'HOLES' | 'clamp' | 'near'> }} */
const g = root;
const api = { STYLES, seqKinds, seqLimits, cableError, shards, hurts, carried, lying: lyingAt, finishes: g_(root, 'S88RoomFinishes'), loop: null, near: Solid.near, ID: 'tabletop', MOST, THINGS, START, kind, dial, meant, asked, shown, state, bodies, belts, at, namesOf, value, reach, steps, rim, rims, leans, rods, noteAt, arm, onCastors, solidsOf, sizeOf, cased, lift, frame, TRAY, trains, sided, pegs, clamp, LAID, LAY, KEYS, WORN, BREAKS, SINGER_BREAKS, LEGS, HOLES, THROWS, rests, paper, holes, punched, more, asWorn, WANTS, fits, plain, playable, called, slotFor, material, acts: ACTS, WALLS, fresh, spec, insert, price, clone, setTransform, runTransform };
g.S88Tabletop = api;
})();
