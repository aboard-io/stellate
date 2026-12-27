// THE FOURTH HAND's plate (docs/FOURTH-HAND.md): from where its gears are, what turns what, which way and how fast. Only shapes and
// counting: no movement. The engine is given what this finds (spec), and the page draws by the same numbers.
// A part is kept as what drives it and the direction it lies in from there, so two gears are always the sum of their radii apart:
//   { id, kind, teeth, by: ID, at: DEGREES } a gear set against ID's; { on: ID } on the same arbor; { x, y } standing by itself
// ID 1 is the first wheel, 16 teeth on the escapement's side of the train: one tooth a sixteenth. Lengths are mm, y goes down.
// Five kinds have a second wheel OUT: what meshes with one of these meshes with that (its rim). A cross, two ovals and a chain have
// it off to a side (to, degrees; a chain FAR mm away); an adder and a clutch have it above their own.
// Defines window.S88FourthPlate { W, H, FIRST, LIMIT, plate(state), fit(state, part, x, y), room(state, part), turns(plate, at), spec(state) }.
(function (/** @type {any} */ root) {
'use strict';
const W = 256, H = 128, FIRST = { id: 1, x: 17, y: 25, teeth: 16 }, ARM = 14, SPROCKET = 5, TAU = Math.PI * 2;
/** how far a disc or a cam reaches, and what a part has standing beside it: from its middle, and how large */
const DISC = 27, CAM = 10, OVAL = ARM / 2, AIR = { far: 24, r: 9 }, ROD = { far: 21, r: 5 };
/** the most turns of an arbor for one of the first: a turn a sixteenth. What would be driven faster stands (Works.h, QUICK) */
const QUICK = 16;
const LIMIT = { parts: 32, arbors: 40, box: 1, hammer: 8, bellows: 2, rod: 1, cross: 4, adder: 4, chain: 6, oval: 4, clutch: 4 };
/** what a hammer can fall on: how large it is drawn, mm */
const BODY = /** @type {Record<string, number>} */ ({ skin: 11, tom: 9, snare: 9, hat: 8.5, openhat: 8.5, crash: 12, ride: 12, cowbell: 7, block: 7, bell: 7, tambourine: 8 });
/** what the movement's own parts take of the plate: the escape wheel, the balance, the weight on its chain */
const FIXED = [{ x: 31.4, y: 17, r: 7.5 }, { x: 47, y: 11.5, r: 10 }, { x: 8, y: 62, r: 6 }, { x: 8, y: 71, r: 6 }];
const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; }, rad = (/** @type {number} */ d) => d * Math.PI / 180;
/** a rate, turns a sixteenth, as a whole number over another: nothing is ever rounded */
const over = (/** @type {number} */ n, /** @type {number} */ d) => { const g = gcd(n, d); return d < 0 ? { n: -n / g, d: -d / g } : { n: n / g, d: d / g }; };
const times = (/** @type {any} */ r, /** @type {number} */ n, /** @type {number} */ d) => over(r.n * n, r.d * d), plus = (/** @type {any} */ a, /** @type {any} */ b) => over(a.n * b.d + b.n * a.d, a.d * b.d);
const mod = (/** @type {number} */ v, /** @type {number} */ m) => ((v % m) + m) % m;

/** THE CROSS: how far the star has turned when its driver has made X turns, with a step at every whole one (fourth/Train.h, star) */
const star = (/** @type {number} */ x, /** @type {number} */ slots) => {
  const k = Math.floor(x + 0.5), a = TAU * (x - k), own = Math.PI / slots, q = Math.sin(own);
  return Math.abs(a) >= Math.PI / 2 - own ? (k + (a < 0 ? -0.5 : 0.5)) / slots : k / slots + Math.atan2(q * Math.sin(a), 1 - q * Math.cos(a)) / TAU;
};
/** OVALS: two alike, each turning about a point LEAN of its half length off its middle. A turn for a turn, now quicker, now slower */
const oval = (/** @type {number} */ x, /** @type {number} */ lean) => {
  const k = Math.floor(x + 0.5), a = Math.PI * (x - k);
  return k + Math.atan2((1 + lean) / (1 - lean) * Math.sin(a), Math.cos(a)) / Math.PI;
};
/** A CLUTCH: of every N turns it holds the first HOLD, and what it drives stands for the rest */
const clutch = (/** @type {number} */ x, /** @type {number} */ n, /** @type {number} */ hold) => {
  const c = Math.floor(x / n);
  return c * hold + Math.min(x - c * n, hold);
};
/** what is driven by a way of its own, and not by a ratio: where it stands when its driver has made X turns, from the start on */
const way = (/** @type {any} */ w, /** @type {number} */ x) => {
  const f = (/** @type {number} */ v) => (w.kind === 'oval' ? oval(v, w.lean) : w.kind === 'clutch' ? clutch(v, w.n, w.hold) : star(v, w.n));
  return f(x - w.when) - f(-w.when);
};
/** a tooth of one stands in a gap of the other: the child's turn, from its driver's and the way from one to the other */
const meshed = (/** @type {number} */ turn, /** @type {number} */ teeth, /** @type {number} */ way, /** @type {number} */ other) => way + Math.PI - TAU / other * (0.5 - (way - turn) * teeth / TAU);

/** the whole plate: { parts: id -> what each is and where, arbors: what turns, links, all: every shape on it, order }
 * @param {any} s @param {any} [but] a part not to be counted */
function plate(s, but) {
  const list = (s.parts || []).filter((/** @type {any} */ p) => p !== but), byId = new Map(list.map((/** @type {any} */ p) => [p.id, p]));
  /** @type {any[]} */ const arbors = [], links = [], all = [], order = []; /** @type {Map<number, any>} */ const parts = new Map(), busy = new Set();
  const arbor = (/** @type {any} */ o) => {
    const fast = !!o.rate && Math.abs(o.rate.n) * FIRST.teeth > QUICK * o.rate.d;
    arbors.push({ i: arbors.length, teeth: [], dir: 1, even: true, zero: 0, ...o, rate: fast ? null : o.rate || null, fast });
    return arbors.length - 1;
  };
  const shape = (/** @type {any} */ v, /** @type {any} */ o) => { const q = { id: v.id, ...o }; v.shapes.push(q); all.push(q); return q; };
  const a0 = arbor({ rate: over(1, 16), x: FIRST.x, y: FIRST.y }); arbors[a0].teeth.push(16);
  const one = { id: 1, kind: 'first', x: FIRST.x, y: FIRST.y, z: 0, teeth: 16, arbor: a0, out: a0, shapes: [] }; one.rim = { ...FIRST, r: 8, z: 0, turn: 0, arbor: a0 }; parts.set(1, one); shape(one, { what: 'gear', x: FIRST.x, y: FIRST.y, z: 0, r: 8 });
  /** @param {number} id @returns {any} */
  const make = id => {
    if (parts.has(id)) return parts.get(id); const p = byId.get(id); if (!p || busy.has(id)) return null; busy.add(id);
    const r = p.teeth / 2, d = p.on != null ? make(p.on) : p.by != null ? make(p.by) : null, v = /** @type {any} */ ({ id, p, kind: p.kind, teeth: p.teeth, parent: d ? d.id : null, shapes: [] });
    let turn = 0;
    if (d && p.on != null) { Object.assign(v, { x: d.ox ?? d.x, y: d.oy ?? d.y, z: d.top + 1, arbor: d.out }); turn = 0; }
    else if (d) {
      const g = d.rim, way = rad(p.at || 0), far = g.r + r, up = arbors[g.arbor]; v.x = g.x + Math.cos(way) * far; v.y = g.y + Math.sin(way) * far; v.z = g.z; turn = meshed(g.turn, g.teeth, way, p.teeth);
      v.arbor = arbor({ x: v.x, y: v.y, dir: -up.dir, rate: up.rate && times(up.rate, g.teeth, p.teeth), even: up.even }); links.push({ kind: 'teeth', a: g.arbor, to: v.arbor, ra: g.r, rb: r, from: d.id, part: id, x: g.x + Math.cos(way) * g.r, y: g.y + Math.sin(way) * g.r, z: g.z });
    } else { v.x = p.x ?? W / 2; v.y = p.y ?? H / 2; v.z = 0; v.arbor = arbor({ x: v.x, y: v.y }); }
    const own = arbors[v.arbor], to = rad(p.to || 0), wheel = (/** @type {number} */ z, /** @type {number} */ r) => shape(v, { what: 'gear', x: v.x, y: v.y, z, r });
    own.teeth.push(p.teeth); v.out = v.arbor; v.top = v.z;
    v.rim = { x: v.x, y: v.y, r, z: v.z, turn, teeth: p.teeth, arbor: v.arbor }; v.gear = { ...v.rim }; wheel(v.z, r);
    /** a disc or a cam on it, and what stands beside that */
    const carries = (/** @type {number} */ r, /** @type {{ far: number, r: number }} */ side) => {
      v.top = v.z + 1; shape(v, { what: 'disc', x: v.x, y: v.y, z: v.top, r });
      if (side) { v.sounder = { x: v.x + Math.cos(to) * side.far, y: v.y + Math.sin(to) * side.far, r: side.r }; shape(v, { what: 'sounder', ...v.sounder, z: v.top }); }
    };
    /** its second arbor, FAR mm off, and the wheel that is on it */
    const gives = (/** @type {number} */ far, /** @type {any} */ o, /** @type {number} */ z) => {
      v.ox = v.x + Math.cos(to) * far; v.oy = v.y + Math.sin(to) * far;
      v.out = arbor({ x: v.ox, y: v.oy, ...o }); arbors[v.out].teeth.push(p.out);
      v.rim = { x: v.ox, y: v.oy, r: p.out / 2, z, turn: 0, teeth: p.out, arbor: v.out }; shape(v, { what: 'gear', x: v.ox, y: v.oy, z, r: p.out / 2 });
      return v.out;
    };
    const rate = (/** @type {number} */ n, /** @type {number} */ d) => own.rate && times(own.rate, n, d), a = v.arbor;
    if (p.kind === 'box') carries(DISC, /** @type {any} */ (null));
    else if (p.kind === 'hammer') { const size = BODY[p.what] || 9; carries(CAM, { far: 15 + size, r: size }); }
    else if (p.kind === 'bellows') carries(CAM, AIR);
    else if (p.kind === 'rod') carries(CAM, ROD);
    else if (p.kind === 'cross') {
      const n = p.slots; v.top = v.z + 2; gives(ARM, { dir: -own.dir, rate: rate(1, n), even: false, way: { a, kind: 'cross', n, when: p.when } }, v.z + 1);
      links.push({ kind: 'cross', a, to: v.out, slots: n, when: p.when, part: id, x: (v.x + v.ox) / 2, y: (v.y + v.oy) / 2, z: v.top });
      shape(v, { what: 'disc', x: v.x, y: v.y, z: v.top, r: ARM * Math.sin(Math.PI / n) + 1.2 }); shape(v, { what: 'star', x: v.ox, y: v.oy, z: v.top, r: ARM * Math.cos(Math.PI / n) });
    } else if (p.kind === 'oval') {
      const lean = p.lean / 100; v.top = v.z + 2; gives(ARM, { dir: -own.dir, rate: own.rate, even: false, way: { a, kind: 'oval', lean, when: p.when } }, v.z + 1);
      links.push({ kind: 'oval', a, to: v.out, lean, when: p.when, part: id, x: (v.x + v.ox) / 2, y: (v.y + v.oy) / 2, z: v.top });
      for (const x of [[v.x, v.y], [v.ox, v.oy]]) shape(v, { what: 'oval', x: x[0], y: x[1], z: v.top, r: OVAL * (1 + lean) - 0.6 });
    } else if (p.kind === 'chain') {
      v.top = v.z + 1; gives(p.far, { dir: own.dir, rate: own.rate, even: own.even }, v.z);
      links.push({ kind: 'chain', a, to: v.out, ra: SPROCKET, rb: SPROCKET, part: id, x: v.x, y: v.y, x2: v.ox, y2: v.oy, z: v.top });
      for (const x of [[v.x, v.y], [v.ox, v.oy]]) shape(v, { what: 'gear', x: x[0], y: x[1], z: v.top, r: SPROCKET });
    } else if (p.kind === 'clutch') {
      v.top = v.z + 2; gives(0, { dir: own.dir, rate: rate(p.hold, p.of), even: false, way: { a, kind: 'clutch', n: p.of, hold: p.hold, when: p.from } }, v.z + 2);
      links.push({ kind: 'clutch', a, to: v.out, n: p.of, hold: p.hold, when: p.from, grip: p.grip, part: id, x: v.x, y: v.y, z: v.z + 1 }); shape(v, { what: 'disc', x: v.x, y: v.y, z: v.z + 1, r: CAM - 2 });
    } else if (p.kind === 'adder') {
      const b = p.chain != null ? make(p.chain) : null, up = b && arbors[b.out]; v.top = v.z + 3;
      v.second = null;
      if (b) {
        v.second = arbor({ x: v.x, y: v.y, dir: up.dir, rate: up.rate && times(up.rate, 16, p.teeth2), even: up.even }); arbors[v.second].teeth.push(p.teeth2);
        links.push({ kind: 'chain', a: b.out, to: v.second, ra: 8, rb: p.teeth2 / 2, from: b.id, part: id, x: b.ox ?? b.x, y: b.oy ?? b.y, x2: v.x, y2: v.y, z: v.z + 1 });
      }
      const B = b ? arbors[v.second] : null, half = (/** @type {any} */ x) => (x && x.rate ? times(x.rate, x.dir, 2) : over(0, 1)), sum = own.rate || (B && B.rate) ? plus(half(own), half(B)) : null, dir = sum && sum.n < 0 ? -1 : 1;
      const adds = { a, b: v.second, ka: own.dir * dir / 2, kb: B ? B.dir * dir / 2 : 0 };
      gives(0, { dir, rate: sum && (sum.n ? over(Math.abs(sum.n), sum.d) : null), still: !!sum && !sum.n, even: own.even && (!B || B.even), adds }, v.z + 2);
      links.push({ kind: 'adder', a, b: v.second, to: v.out, ka: adds.ka, kb: adds.kb, part: id, x: v.x, y: v.y, z: v.z + 2 }); wheel(v.z + 1, p.teeth2 / 2);
    }
    busy.delete(id); parts.set(id, v); order.push(v); return v;
  };
  for (const p of list) make(p.id);
  return { parts, arbors, links, all, order, first: one };
}
/** where every arbor is at a place of the song, in turns the way it goes, with no load on it. A wheel that nothing drives is where it was */
const turns = (/** @type {any} */ P, /** @type {number} */ at) => {
  /** @type {number[]} */ const out = [];
  for (const a of P.arbors) out.push(a.way ? (a.rate ? way(a.way, out[a.way.a]) : 0) : a.adds && !a.even ? out[a.adds.a] * a.adds.ka + (a.adds.b != null ? out[a.adds.b] * a.adds.kb : 0)
    : !a.rate ? 0 : !a.even ? out[P.links.find((/** @type {any} */ l) => l.to === a.i).a] * ratio(P, a.i) : Math.floor(at / a.rate.d) * a.rate.n + (at - Math.floor(at / a.rate.d) * a.rate.d) * a.rate.n / a.rate.d);
  return out;
};
const ratio = (/** @type {any} */ P, /** @type {number} */ i) => { const l = P.links.find((/** @type {any} */ x) => x.to === i); return l ? l.ra / l.rb : 1; };
/** how many sixteenths a part's arbor takes to come round, or 0 where nothing turns it */
const round = (/** @type {any} */ P, /** @type {any} */ v) => { const r = P.arbors[v.out].rate; return r ? r.d / r.n : 0; };

/** every arbor by whose it is, so that a plate and one with a part more agree on which is which */
const names = (/** @type {any} */ P) => {
  if (P.names) return P.names;
  const l = P.names = P.arbors.map(() => '');
  l[0] = '1';
  for (const v of P.order) {
    l[v.out] ||= v.id + 'out';
    if (v.second != null) l[v.second] = v.id + 'b';
    if (!l[v.arbor] || l[v.arbor] === v.id + 'out') l[v.arbor] = v.id + 'in';
  }
  return l;
};

// ---------------------------------------------------------------- does it go there
/** how far two shapes on one layer must be apart, middle to middle. Teeth reach 1 mm past their pitch circle */
const apart = (/** @type {any} */ a, /** @type {any} */ b) => a.r + b.r + (a.what === 'gear' && b.what === 'gear' ? 2.3 : a.what === 'gear' || b.what === 'gear' ? 1.4 : 0.6);
/** what is in the way of part V, or null: another part's id, 0 for the clock's own, -1 for the edge */
const clash = (/** @type {any} */ P, /** @type {any} */ v) => {
  for (const q of v.shapes) {
    const e = q.r + (q.what === 'gear' ? 1.2 : 0.4); if (q.x < e || q.y < e || q.x > W - e || q.y > H - e) return -1;
    for (const f of FIXED) if (Math.hypot(q.x - f.x, q.y - f.y) < q.r + f.r + (q.what === 'gear' ? 1.2 : 0.4)) return 0;
    for (const o of P.all) {
      if (o.id === v.id || o.z !== q.z || Math.hypot(q.x - o.x, q.y - o.y) >= apart(q, o) - 1e-6) continue;
      const w = P.parts.get(o.id), meets = (/** @type {any} */ c, /** @type {any} */ d, /** @type {any} */ cs, /** @type {any} */ ds) => c.parent === d.id && c.p && c.p.by != null && cs.what === 'gear' && ds.what === 'gear' && cs === c.shapes[0] && ds.r === d.rim.r && ds.x === d.rim.x && ds.y === d.rim.y;
      if (meets(v, w, q, o) || meets(w, v, o, q)) continue; return o.id;
    }
  }
  return null;
};
/** the parts that hang on ID, itself first */
const under = (/** @type {any} */ s, /** @type {number} */ id) => { const out = [id]; for (let i = 0; i < out.length; ++i) for (const p of s.parts) if ((p.by === out[i] || p.on === out[i]) && !out.includes(p.id)) out.push(p.id); return out; };
/** what is in the way of part ID, or of anything that hangs on it: null when it all fits */
const room = (/** @type {any} */ s, /** @type {number} */ id) => {
  const P = plate(s); for (const k of under(s, id)) { const v = P.parts.get(k), c = v ? clash(P, v) : null; if (c != null) return { part: k, by: c }; }
  if (P.arbors.length > LIMIT.arbors) return { part: id, by: -2 };
  const quick = under(s, id).some(k => { const v = P.parts.get(k); return v && [v.arbor, v.out, v.second].some(a => a != null && P.arbors[a].fast); });
  return quick ? { part: id, by: -3 } : null;
};
const placed = (/** @type {any} */ s, /** @type {any} */ p) => { const list = s.parts.slice(), i = list.findIndex((/** @type {any} */ q) => q.id === p.id); if (i < 0) list.push(p); else list[i] = p; return { ...s, parts: list }; };
const bare = (/** @type {any} */ p) => { const q = { ...p }; for (const k of ['by', 'on', 'at', 'x', 'y']) delete q[k]; return q; };
/** a hammer is turned to where there is room for what it strikes; so is all that a part has to a side */
const swings = (/** @type {any} */ p) => (['hammer', 'bellows', 'rod', 'cross', 'oval', 'chain'].includes(p.kind) ? Array.from({ length: 24 }, (_, i) => mod((p.to || 0) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15, 360)) : [null]);
/** what a hand lifts with part ID: itself, and what stands on its arbor. What its teeth drive stays where it is */
const held = (/** @type {any} */ s, /** @type {number} */ id) => { const out = [id]; for (let i = 0; i < out.length; ++i) for (const p of s.parts) if (p.on === out[i] && !out.includes(p.id)) out.push(p.id); return out; };
const r100 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
/** the plate with part ID lifted off its arbor: what it drove stands still, where it stood */
const lifted = (/** @type {any} */ s, /** @type {number} */ id) => {
  const mine = held(s, id), P = plate(s);
  return { ...s, parts: s.parts.map((/** @type {any} */ q) => { if (mine.includes(q.id) || !mine.includes(q.by)) return q; const v = P.parts.get(q.id); return { ...bare(q), x: r100(v.x), y: r100(v.y) }; }) };
};
/** a wheel whose own rim is what it is driven by and drives with: it can be turned from either side */
const plain = (/** @type {any} */ v) => v.out === v.arbor, TOL = 1.8;
/** TEETH THAT MEET TURN EACH OTHER: whatever stands free with its teeth in a wheel that is driven is set against it, and all it drives with it
 * @param {any} s */
function joined(s) {
  for (let again = true; again;) {
    again = false; const P = plate(s), from = (/** @type {any} */ v) => { while (v.parent != null) v = P.parts.get(v.parent); return v.id; }; /** @type {any[]} */ const ways = [];
    for (const v of P.order) {
      if (from(v) === 1) continue;
      for (const d of P.parts.values()) { if (from(d) !== 1) continue; const g = v.gear, off = Math.abs(Math.hypot(g.x - d.rim.x, g.y - d.rim.y) - g.r - d.rim.r); if (off < TOL) ways.push({ v, d, off }); }
    }
    ways.sort((a, b) => a.off - b.off);
    for (const { v, d } of ways) {
      // (the way from it to what it hung on is turned about, wheel by wheel)
      /** @type {any[]} */ const chain = []; let ok = true;
      for (let k = v; k.parent != null; k = P.parts.get(k.parent)) { if (k.p.by == null || !plain(k) || !plain(P.parts.get(k.parent))) { ok = false; break; } chain.push(k); }
      if (!ok) continue; const way = (/** @type {any} */ a, /** @type {any} */ b) => +mod(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, 360).toFixed(3), next = new Map([[v.id, { ...bare(v.p), by: d.id, at: way(d.rim, v.gear) }]]);
      for (const k of chain) { const up = P.parts.get(k.parent); next.set(up.id, { ...bare(up.p), by: k.id, at: way(k.gear, up.gear) }); }
      const to = { ...s, parts: s.parts.map((/** @type {any} */ q) => next.get(q.id) || q) }; if (room(to, v.id)) continue; s = to; again = true; break;
    }
  }
  return s;
}
/** part P (new, or one of S) set down as it says, and the teeth that meet joined: the whole plate @param {any} s @param {any} p */
const set = (s, p) => joined(placed(s, p));
/** WHERE PART P CANNOT BE, told without building the plate again: what P and all that stands on it reach, against what is there. It
 * says no only where the whole check (room) would; where teeth may mesh it says yes, and the whole check is made. Most places are
 * told so, and a search that looks at thousands builds only a few plates
 * @param {any} s with P's own group in it or not @param {any} p @param {Set<number>} mine that group @param {any} P the plate without it */
function probe(s, p, mine, P) {
  const on = s.parts.filter((/** @type {any} */ q) => q.id !== p.id && mine.has(q.id));
  /** @type {Map<any, any[]>} */ const made = new Map();
  // (a train that stands free is taken along once its teeth are in P's, on to P's layer: where it stands then, only the whole check says)
  const root_ = (/** @type {any} */ v) => { while (v.parent != null) v = P.parts.get(v.parent); return v.id; };
  const loose = new Map([...P.parts.values()].map(v => /** @type {[any, any]} */ ([v.id, root_(v)])).filter(([, r]) => r !== 1));
  const shapes = (/** @type {any} */ to) => {
    let l = made.get(to);
    if (!l) made.set(to, l = plate({ parts: [{ ...bare(p), ...(to == null ? {} : { to }), x: 0, y: 0 }, ...on] }).all.filter((/** @type {any} */ q) => q.id !== 1));
    return l;
  };
  const near = (/** @type {any} */ q, /** @type {any} */ o, /** @type {number} */ d) =>
    q.what === 'gear' && o.what === 'gear' && Math.abs(d - q.r - o.r) < TOL + 0.05;
  return (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {any} */ to) => {
    const comes = new Set();
    if (loose.size) for (const q of shapes(to)) for (const o of P.all)
      if (loose.has(o.id) && near(q, o, Math.hypot(q.x + x - o.x, q.y + y - o.y))) comes.add(loose.get(o.id));
    for (const q of shapes(to)) {
      const a = q.x + x, b = q.y + y, gear = q.what === 'gear', e = q.r + (gear ? 1.2 : 0.4) - 0.02; // (a place is kept to a hundredth)
      if (a < e || b < e || a > W - e || b > H - e) return false;
      for (const f of FIXED) if (Math.hypot(a - f.x, b - f.y) < e + f.r) return false;
      for (const o of P.all) {
        if (o.z !== q.z + z || comes.has(loose.get(o.id) ?? 0)) continue;
        const d = Math.hypot(a - o.x, b - o.y);
        if (d < apart(q, o) - 0.05 && !near(q, o, d)) return false;
      }
    }
    return true;
  };
}
/** at most so many whole plates are built to find one place */
const TRIES = 200;
/** the plate without part P and what stands on it, and who those are @param {any} s0 @param {any} p */
const without = (s0, p) => {
  const known = s0.parts.some((/** @type {any} */ q) => q.id === p.id), s = known ? lifted(s0, p.id) : s0;
  const mine = new Set(known ? held(s, p.id) : [p.id]);
  return { s, mine, P: plate({ ...s, parts: s.parts.filter((/** @type {any} */ q) => !mine.has(q.id)) }) };
};
/** THE NEAREST PLACE where part P fits, for a hand that holds it at X, Y: { part, how: 'by' | 'on' | 'free', near, x, y } or null.
 * Between two wheels that it reaches it goes where its teeth are in both. O.was, the place it had a moment ago, is kept to
 * unless another is clearly nearer; O.far is how far from the hand it may stand by itself
 * @param {any} s0 @param {any} p @param {number} x @param {number} y @param {number} [ease] mm it will go to meet a rim @param {{ was?: any, far?: number }} [o] */
function fit(s0, p, x, y, ease = 6, o = {}) {
  const { s, mine, P } = without(s0, p), r = p.teeth / 2, may = probe(s, p, mine, P);
  /** @type {any[]} */ const ways = [], kept = bare(p), rims = [], was = o.was || {};
  const stay = (/** @type {any} */ q) => (q.by != null && q.by === was.by || q.on != null && q.on === was.on ? 1.5 : 0);
  // (a wheel that turns rather than one that stands)
  const idle = (/** @type {any} */ q) => q.by != null && !P.arbors[P.parts.get(q.by).rim.arbor].rate;
  const add = (/** @type {string} */ how, /** @type {number} */ near, /** @type {any} */ part, /** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ z) =>
    ways.push({ how, near: near + (idle(part) ? 3 : -stay(part)), part, x: px, y: py, z });
  for (const v of P.parts.values()) {
    const g = v.rim, cx = v.ox ?? v.x, cy = v.oy ?? v.y, d = Math.hypot(x - g.x, y - g.y), top = Math.hypot(x - cx, y - cy);
    // (on an arbor: nothing else may be on it already, and the first wheel's own arbor is full)
    if (v.id !== 1 && top < 5 && !s.parts.some((/** @type {any} */ q) => q.on === v.id && !mine.has(q.id))) add('on', top * 0.6, { ...kept, on: v.id }, cx, cy, v.top + 1);
    const off = Math.abs(d - g.r - r);
    if (off < ease + 3) rims.push(g);
    if (off >= ease || d <= 1) continue;
    const at = Math.atan2(y - g.y, x - g.x) * 180 / Math.PI;
    for (let k = 0; k <= 60; ++k) for (const e of k ? [-1, 1] : [1]) {
      const way = at + e * k * 1.5, px = g.x + Math.cos(rad(way)) * (g.r + r), py = g.y + Math.sin(rad(way)) * (g.r + r), moved = Math.hypot(px - x, py - y);
      if (moved < 14) add('by', 0.2 * off + moved, { ...kept, by: v.id, at: +mod(way, 360).toFixed(2) }, px, py, g.z);
    }
  }
  // (its teeth in two wheels at once: where the two circles cross)
  for (let i = 0; i < rims.length; ++i) for (let j = i + 1; j < rims.length; ++j) {
    const a = rims[i], b = rims[j], A = a.r + r, B = b.r + r, d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d < 1e-6 || d > A + B || d < Math.abs(A - B)) continue;
    const u = (d * d + A * A - B * B) / (2 * d), h = Math.sqrt(Math.max(0, A * A - u * u)), ex = (b.x - a.x) / d, ey = (b.y - a.y) / d;
    for (const e of [-1, 1]) {
      const px = a.x + ex * u - e * ey * h, py = a.y + ey * u + e * ex * h, moved = Math.hypot(px - x, py - y);
      if (moved >= ease + 3) continue;
      for (const g of [a, b]) {
        const own = [...P.parts.values()].find(v => v.rim === g);
        add('by', moved * 0.35, { ...kept, by: own.id, at: +mod(Math.atan2(py - g.y, px - g.x) * 180 / Math.PI, 360).toFixed(3) }, px, py, g.z);
      }
    }
  }
  ways.sort((a, b) => a.near - b.near);
  let tries = 0;
  const turns = swings(p), goes = (/** @type {any} */ q) => ++tries <= TRIES && !room(set(s, q), p.id);
  for (const w of ways) for (const to of turns) {
    if (tries >= TRIES || !may(w.x, w.y, w.z, to)) continue;
    const q = to == null ? w.part : { ...w.part, to };
    if (goes(q)) return { how: w.how, near: w.near, part: q, x: w.x, y: w.y };
  }
  // by itself, where there is room for it: near the hand
  const far = o.far ?? 120;
  tries = 0;
  for (let k = 0; k * 1.5 <= far && k < 80 && tries < TRIES; ++k) {
    for (let a = 0; a < (k ? 12 : 1); ++a) {
      const px = +(x + Math.cos(a / 12 * TAU) * k * 1.5).toFixed(2), py = +(y + Math.sin(a / 12 * TAU) * k * 1.5).toFixed(2);
      for (const to of turns) {
        if (!may(px, py, 0, to)) continue;
        const q = { ...kept, x: px, y: py, ...(to == null ? {} : { to }) };
        if (goes(q)) return { how: 'free', near: k, part: q, x: px, y: py };
      }
    }
    if (k > 14 && k % 3) break;
  }
  return null;
}
/** WHERE A NEW PART GOES that nobody has shown a place: where it turns, by the part in hand (NEAR, its id) or near X, Y; else on
 * an arbor over what is there; else by itself. As fit says it, or null
 * @param {any} s0 @param {any} p @param {number} x @param {number} y @param {number | null} [near] */
function drop(s0, p, x, y, near = null) {
  const { s, mine, P } = without(s0, p), r = p.teeth / 2, may = probe(s, p, mine, P), kept = bare(p), turns = swings(p);
  /** @type {any[]} */ const ways = [], all = [...P.parts.values()];
  for (const v of all) {
    const g = v.rim, cost = (P.arbors[g.arbor].rate ? 0 : 40) + (v.id === near ? 0 : 6);
    for (let at = 0; at < 360; at += 10) {
      const px = g.x + Math.cos(rad(at)) * (g.r + r), py = g.y + Math.sin(rad(at)) * (g.r + r);
      ways.push({ how: 'by', near: cost + Math.hypot(px - x, py - y) * 0.1, part: { ...kept, by: v.id, at }, x: px, y: py, z: g.z });
    }
    if (v.id === 1 || s.parts.some((/** @type {any} */ q) => q.on === v.id)) continue;
    const cx = v.ox ?? v.x, cy = v.oy ?? v.y;
    ways.push({ how: 'on', near: cost + 60 + Math.hypot(cx - x, cy - y) * 0.1, part: { ...kept, on: v.id }, x: cx, y: cy, z: v.top + 1 });
  }
  ways.sort((a, b) => a.near - b.near);
  let tries = 0;
  for (const w of ways) for (const to of turns) {
    if (tries >= TRIES || !may(w.x, w.y, w.z, to)) continue;
    const q = to == null ? w.part : { ...w.part, to };
    if (++tries && !room(set(s, q), p.id)) return { how: w.how, near: w.near, part: q, x: w.x, y: w.y };
  }
  return fit(s, p, x, y);
}
/** how a pin or a step stands: V as a note has it, 1 to 127, in mm */
const high = (/** @type {number} */ v) => Math.max(0.04, Math.min(0.4, 0.4 * v / 127));
/** what the engine is told: arbors, links, and what each arbor carries (src/stellate88/FourthHand.h, read).
 * @param {any} s @param {(p: any) => any} plays what a part plays: { to: the track, drum }, or null for its own voice */
function spec(s, plays) {
  const P = plate(s), of = (/** @type {string} */ k) => P.order.filter((/** @type {any} */ v) => v.kind === k), q = (/** @type {number} */ v) => +v.toFixed(7);
  const box = of('box')[0], rod = of('rod')[0], turn = (/** @type {any} */ p, /** @type {any} */ n) => q(mod((n.s + (n.o || 0) / 100) / p.len, 1));
  const link = (/** @type {any} */ l) => (l.kind === 'cross' ? ['cross', l.a, l.to, l.slots, q(l.when)] : l.kind === 'oval' ? ['oval', l.a, l.to, q(l.lean), q(l.when)] : l.kind === 'clutch' ? ['clutch', l.a, l.to, l.n, l.hold, l.when, l.grip]
    : l.kind === 'adder' ? ['adder', l.a, l.b ?? -1, l.to, l.ka, l.kb] : [l.kind, l.a, l.to, l.ra, l.rb]);
  /** (a key past the comb's ends is on the same tongue an octave or more in) */
  const lane = (/** @type {number} */ n) => { let k = n - box.p.low; while (k < 0) k += 12; while (k > 48) k -= 12; return k; };
  return {
    arbors: P.arbors.map((/** @type {any} */ a) => a.teeth), names: names(P), links: P.links.map(link),
    ...(box ? { box: { arbor: box.arbor, low: box.p.low, ...plays(box.p), pins: box.p.notes.filter((/** @type {any} */ n) => n.s < box.p.len).map((/** @type {any} */ n) => [turn(box.p, n), q(high(n.v)), lane(n.n), q(Math.min(1, n.l / box.p.len))]) } } : {}),
    cams: of('hammer').map((/** @type {any} */ v) => ({ name: String(v.id), arbor: v.arbor, what: v.p.what === 'tom' ? 'skin' : v.p.what, hz: v.p.hz, pad: v.p.pad, spring: v.p.spring, note: v.p.note, ...plays(v.p), falls: v.p.notes.map((/** @type {any} */ n) => [turn(v.p, n), q(high(n.v))]) })),
    bellows: of('bellows').map((/** @type {any} */ v) => ({ name: String(v.id), arbor: v.arbor, low: v.p.low, voices: v.p.voices, ...plays(v.p), falls: v.p.notes.map((/** @type {any} */ n) => [turn(v.p, n), q(high(n.v)), q(n.l / v.p.len)]) })),
    ...(rod ? { rod: { arbor: rod.arbor, when: q(rod.p.when) } } : {}),
  };
}
root.S88FourthPlate = { W, H, QUICK, FIRST, FIXED, LIMIT, DISC, CAM, OVAL, SPROCKET, BODY, ARM, plate, turns, round, names, fit, drop, room, under, held, lifted, joined, set, clash, star, oval, clutch, way, high, spec, over, mod };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88FourthPlate;
})(typeof window !== 'undefined' ? window : globalThis);
