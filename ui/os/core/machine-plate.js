// MACHINE BUILDER plate: from where its gears are, what turns what, which way and how fast. Only shapes and
// counting: no movement. The engine is given what this finds (spec), and the page draws by the same numbers.
// A part is kept as what drives it and the direction it lies in from there, so two gears are always the sum of their radii apart:
//   { id, kind, teeth, by: ID, at: DEGREES } a gear set against ID's; { on: ID } on the same arbor; { x, y } standing by itself
// ID 1 is the first wheel, 16 teeth on the escapement's side of the train: one tooth a sixteenth. Lengths are mm, y goes down.
// Five kinds have a second wheel OUT: what meshes with one of these meshes with that (its rim). A cross, two ovals and a chain have
// it off to a side (to, degrees; a chain FAR mm away); an adder and a clutch have it above their own.
// Defines window.S88MachinePlate { W, H, FIRST, LIMIT, plate(state), fit(state, part, x, y), room(state, part), turns(plate, at), spec(state) }.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const W = 256, H = 128, FIRST = { id: 1, x: 17, y: 25, teeth: 16 }, ARM = 14, SPROCKET = 5, TAU = Math.PI * 2;
/** how far a disc or a cam reaches, and what a part has standing beside it: from its middle, and how large */
const DISC = 27, CAM = 10, OVAL = ARM / 2, AIR = { far: 24, r: 9 }, ROD = { far: 21, r: 5 };
/** the most turns of an arbor for one of the first: a turn a sixteenth. What would be driven faster stands (Works.h, QUICK) */
const QUICK = 16;
/** @type {Record<string, number> & { parts: number, arbors: number }} */
const LIMIT = { parts: 32, arbors: 40, box: 1, hammer: 8, bellows: 2, rod: 1, cross: 4, adder: 4, chain: 6, oval: 4, clutch: 4 };
/** what a hammer can fall on: how large it is drawn, mm @type {Record<string, number>} */
const BODY = { skin: 11, tom: 9, snare: 9, hat: 8.5, openhat: 8.5, crash: 12, ride: 12, cowbell: 7, block: 7, bell: 7, tambourine: 8 };
/** what the movement's own parts take of the plate: the escape wheel, the balance, the weight on its chain */
const FIXED = [{ x: 31.4, y: 17, r: 7.5 }, { x: 47, y: 11.5, r: 10 }, { x: 8, y: 62, r: 6 }, { x: 8, y: 71, r: 6 }];
const gcd = (/** @type {number} */ a, /** @type {number} */ b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const rad = (/** @type {number} */ d) => d * Math.PI / 180;
/** a rate, turns a sixteenth, as a whole number over another: nothing is ever rounded @param {number} n @param {number} d @returns {PlateRate} */
const over = (n, d) => { const g = gcd(n, d); return d < 0 ? { n: -n / g, d: -d / g } : { n: n / g, d: d / g }; };
const times = (/** @type {PlateRate} */ r, /** @type {number} */ n, /** @type {number} */ d) => over(r.n * n, r.d * d);
const plus = (/** @type {PlateRate} */ a, /** @type {PlateRate} */ b) => over(a.n * b.d + b.n * a.d, a.d * b.d);
const mod = (/** @type {number} */ v, /** @type {number} */ m) => ((v % m) + m) % m;

/** THE CROSS: how far the star has turned when its driver has made X turns, with a step at every whole one */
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
/** what is driven by a way of its own, and not by a ratio: where it stands when its driver has made X turns, from the start on @param {PlateWay} w @param {number} x */
const way = (w, x) => {
  const f = (/** @type {number} */ v) => (w.kind === 'oval' ? oval(v, w.lean ?? 0) : w.kind === 'clutch' ? clutch(v, w.n ?? 1, w.hold ?? 1) : star(v, w.n ?? 4));
  return f(x - w.when) - f(-w.when);
};
/** a tooth of one stands in a gap of the other: the child's turn, from its driver's and the way from one to the other */
const meshed = (/** @type {number} */ turn, /** @type {number} */ teeth, /** @type {number} */ dir, /** @type {number} */ other) => dir + Math.PI - TAU / other * (0.5 - (dir - turn) * teeth / TAU);

/** the whole plate: { parts: id -> what each is and where, arbors: what turns, links, all: every shape on it, order }
 * @param {PlateState} s @param {BuilderPart} [but] a part not to be counted @returns {PlateResult} */
function plate(s, but) {
  const list = (s.parts || []).filter(p => p !== but);
  /** @type {Map<number, BuilderPart>} */ const byId = new Map(list.map(p => [p.id, p]));
  /** @type {PlateArbor[]} */
  const arbors = [];
  /** @type {PlateLink[]} */
  const links = [];
  /** @type {PlateShape[]} */
  const all = [];
  /** @type {PlateBuiltPart[]} */
  const order = [];
  /** @type {Map<number, PlateBuiltPart>} */
  const parts = new Map();
  /** @type {Set<number>} */
  const busy = new Set();
  /** @param {Partial<PlateArbor> & { x: number, y: number }} o */
  const arbor = o => {
    const fast = !!o.rate && Math.abs(o.rate.n) * FIRST.teeth > QUICK * o.rate.d;
    arbors.push({ i: arbors.length, teeth: [], dir: 1, even: true, zero: 0, ...o, rate: fast ? null : o.rate || null, fast });
    return arbors.length - 1;
  };
  /** @param {PlateBuiltPart} v @param {Omit<PlateShape, 'id'>} o */
  const shape = (v, o) => { const q = { id: v.id, ...o }; v.shapes.push(q); all.push(q); return q; };
  const a0 = arbor({ rate: over(1, 16), x: FIRST.x, y: FIRST.y }); arbors[a0]?.teeth.push(16);
  const rim1 = { x: FIRST.x, y: FIRST.y, r: 8, z: 0, turn: 0, teeth: 16, arbor: a0 };
  /** @type {PlateBuiltPart} */
  const one = { id: 1, kind: 'first', x: FIRST.x, y: FIRST.y, z: 0, teeth: 16, arbor: a0, out: a0, top: 0, rim: rim1, shapes: [] };
  parts.set(1, one); shape(one, { what: 'gear', x: FIRST.x, y: FIRST.y, z: 0, r: 8 });
  /** @param {number} id @returns {PlateBuiltPart | null} */
  const make = id => {
    const had = parts.get(id); if (had) return had;
    const p = byId.get(id); if (!p || busy.has(id)) return null; busy.add(id);
    const r = p.teeth / 2, d = p.on != null ? make(p.on) : p.by != null ? make(p.by) : null;
    let x = p.x ?? W / 2, y = p.y ?? H / 2, z = 0, arb = 0, turn = 0;
    if (d && p.on != null) { x = d.ox ?? d.x; y = d.oy ?? d.y; z = d.top + 1; arb = d.out; }
    else if (d) {
      const g = d.rim, w = rad(p.at || 0), far = g.r + r, up = arbors[g.arbor];
      x = g.x + Math.cos(w) * far; y = g.y + Math.sin(w) * far; z = g.z; turn = meshed(g.turn, g.teeth, w, p.teeth);
      arb = arbor({ x, y, dir: -(up?.dir ?? 1), rate: up?.rate ? times(up.rate, g.teeth, p.teeth) : null, even: up?.even ?? true });
      links.push({ kind: 'teeth', a: g.arbor, to: arb, ra: g.r, rb: r, from: d.id, part: id, x: g.x + Math.cos(w) * g.r, y: g.y + Math.sin(w) * g.r, z: g.z });
    } else { arb = arbor({ x, y }); }
    const rim = { x, y, r, z, turn, teeth: p.teeth, arbor: arb };
    /** @type {PlateBuiltPart} */
    const v = { id, p, kind: p.kind, teeth: p.teeth, parent: d ? d.id : null, x, y, z, arbor: arb, out: arb, top: z, rim, gear: { ...rim }, shapes: [] };
    const own = arbors[arb]; if (!own) { busy.delete(id); return null; }
    const to = rad(p.to || 0), wheel = (/** @type {number} */ wz, /** @type {number} */ wr) => shape(v, { what: 'gear', x: v.x, y: v.y, z: wz, r: wr });
    own.teeth.push(p.teeth); wheel(v.z, r);
    /** a disc or a cam on it, and what stands beside that @param {number} cr @param {{ far: number, r: number } | null} side */
    const carries = (cr, side) => {
      v.top = v.z + 1; shape(v, { what: 'disc', x: v.x, y: v.y, z: v.top, r: cr });
      if (side) { v.sounder = { x: v.x + Math.cos(to) * side.far, y: v.y + Math.sin(to) * side.far, r: side.r }; shape(v, { what: 'sounder', ...v.sounder, z: v.top }); }
    };
    /** its second arbor, FAR mm off, and the wheel that is on it @param {number} far @param {Partial<PlateArbor>} o @param {number} oz */
    const gives = (far, o, oz) => {
      const outTeeth = p.out ?? 16;
      v.ox = v.x + Math.cos(to) * far; v.oy = v.y + Math.sin(to) * far;
      v.out = arbor({ x: v.ox, y: v.oy, ...o }); arbors[v.out]?.teeth.push(outTeeth);
      v.rim = { x: v.ox, y: v.oy, r: outTeeth / 2, z: oz, turn: 0, teeth: outTeeth, arbor: v.out }; shape(v, { what: 'gear', x: v.ox, y: v.oy, z: oz, r: outTeeth / 2 });
      return v.out;
    };
    const rate = (/** @type {number} */ n, /** @type {number} */ den) => (own.rate ? times(own.rate, n, den) : null), a = v.arbor;
    if (p.kind === 'box') carries(DISC, null);
    else if (p.kind === 'hammer') { const size = BODY[p.what || ''] || 9; carries(CAM, { far: 15 + size, r: size }); }
    else if (p.kind === 'bellows') carries(CAM, AIR);
    else if (p.kind === 'rod') carries(CAM, ROD);
    else if (p.kind === 'cross') {
      const n = p.slots ?? 4, wh = p.when ?? 0; v.top = v.z + 2; gives(ARM, { dir: -own.dir, rate: rate(1, n), even: false, way: { a, kind: 'cross', n, when: wh } }, v.z + 1);
      links.push({ kind: 'cross', a, to: v.out, slots: n, when: wh, part: id, x: (v.x + (v.ox ?? v.x)) / 2, y: (v.y + (v.oy ?? v.y)) / 2, z: v.top });
      shape(v, { what: 'disc', x: v.x, y: v.y, z: v.top, r: ARM * Math.sin(Math.PI / n) + 1.2 }); shape(v, { what: 'star', x: v.ox ?? v.x, y: v.oy ?? v.y, z: v.top, r: ARM * Math.cos(Math.PI / n) });
    } else if (p.kind === 'oval') {
      const lean = (p.lean ?? 20) / 100, wh = p.when ?? 0; v.top = v.z + 2; gives(ARM, { dir: -own.dir, rate: own.rate, even: false, way: { a, kind: 'oval', lean, when: wh } }, v.z + 1);
      links.push({ kind: 'oval', a, to: v.out, lean, when: wh, part: id, x: (v.x + (v.ox ?? v.x)) / 2, y: (v.y + (v.oy ?? v.y)) / 2, z: v.top });
      /** @type {[number, number][]} */ const pts = [[v.x, v.y], [v.ox ?? v.x, v.oy ?? v.y]];
      for (const [px, py] of pts) shape(v, { what: 'oval', x: px, y: py, z: v.top, r: OVAL * (1 + lean) - 0.6 });
    } else if (p.kind === 'chain') {
      v.top = v.z + 1; gives(p.far ?? 40, { dir: own.dir, rate: own.rate, even: own.even }, v.z);
      links.push({ kind: 'chain', a, to: v.out, ra: SPROCKET, rb: SPROCKET, part: id, x: v.x, y: v.y, x2: v.ox ?? v.x, y2: v.oy ?? v.y, z: v.top });
      /** @type {[number, number][]} */ const pts = [[v.x, v.y], [v.ox ?? v.x, v.oy ?? v.y]];
      for (const [px, py] of pts) shape(v, { what: 'gear', x: px, y: py, z: v.top, r: SPROCKET });
    } else if (p.kind === 'clutch') {
      const of = p.of ?? 4, hd = p.hold ?? 1, fr = p.from ?? 0, gr = p.grip ?? 50;
      v.top = v.z + 2; gives(0, { dir: own.dir, rate: rate(hd, of), even: false, way: { a, kind: 'clutch', n: of, hold: hd, when: fr } }, v.z + 2);
      links.push({ kind: 'clutch', a, to: v.out, n: of, hold: hd, when: fr, grip: gr, part: id, x: v.x, y: v.y, z: v.z + 1 }); shape(v, { what: 'disc', x: v.x, y: v.y, z: v.z + 1, r: CAM - 2 });
    } else if (p.kind === 'adder') {
      const b = p.chain != null ? make(p.chain) : null, up = b ? arbors[b.out] : undefined, t2 = p.teeth2 ?? 16; v.top = v.z + 3;
      v.second = null;
      if (b && up) {
        v.second = arbor({ x: v.x, y: v.y, dir: up.dir, rate: up.rate ? times(up.rate, 16, t2) : null, even: up.even }); arbors[v.second]?.teeth.push(t2);
        links.push({ kind: 'chain', a: b.out, to: v.second, ra: 8, rb: t2 / 2, from: b.id, part: id, x: b.ox ?? b.x, y: b.oy ?? b.y, x2: v.x, y2: v.y, z: v.z + 1 });
      }
      const B = v.second != null ? arbors[v.second] ?? null : null;
      const half = (/** @type {PlateArbor | null} */ x) => (x && x.rate ? times(x.rate, x.dir, 2) : over(0, 1));
      const sum = own.rate || (B && B.rate) ? plus(half(own), half(B)) : null, dir = sum && sum.n < 0 ? -1 : 1;
      const adds = { a, b: v.second, ka: own.dir * dir / 2, kb: B ? B.dir * dir / 2 : 0 };
      gives(0, { dir, rate: sum && (sum.n ? over(Math.abs(sum.n), sum.d) : null), still: !!sum && !sum.n, even: own.even && (!B || B.even), adds }, v.z + 2);
      links.push({ kind: 'adder', a, b: v.second, to: v.out, ka: adds.ka, kb: adds.kb, part: id, x: v.x, y: v.y, z: v.z + 2 }); wheel(v.z + 1, t2 / 2);
    }
    busy.delete(id); parts.set(id, v); order.push(v); return v;
  };
  for (const p of list) make(p.id);
  return { parts, arbors, links, all, order, first: one };
}
/** where every arbor is at a place of the song, in turns the way it goes, with no load on it. A wheel that nothing drives is where it was @param {PlateResult} P @param {number} at */
const turns = (P, at) => {
  /** @type {number[]} */ const out = [];
  for (const a of P.arbors) {
    let v = 0;
    if (a.way) v = a.rate ? way(a.way, out[a.way.a] ?? 0) : 0;
    else if (a.adds && !a.even) v = (out[a.adds.a] ?? 0) * a.adds.ka + (a.adds.b != null ? (out[a.adds.b] ?? 0) * a.adds.kb : 0);
    else if (!a.rate) v = 0;
    else if (!a.even) { const lk = P.links.find(l => l.to === a.i); v = lk ? (out[lk.a] ?? 0) * ratio(P, a.i) : 0; }
    else v = Math.floor(at / a.rate.d) * a.rate.n + (at - Math.floor(at / a.rate.d) * a.rate.d) * a.rate.n / a.rate.d;
    out.push(v);
  }
  return out;
};
const ratio = (/** @type {PlateResult} */ P, /** @type {number} */ i) => { const l = P.links.find(x => x.to === i); return l && l.ra && l.rb ? l.ra / l.rb : 1; };
/** how many sixteenths a part's arbor takes to come round, or 0 where nothing turns it @param {PlateResult} P @param {PlateBuiltPart} v */
const round = (P, v) => { const r = P.arbors[v.out]?.rate; return r ? r.d / r.n : 0; };

/** every arbor by whose it is, so that a plate and one with a part more agree on which is which @param {PlateResult} P */
const names = P => {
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
/** how far two shapes on one layer must be apart, middle to middle. Teeth reach 1 mm past their pitch circle @param {PlateShape} a @param {PlateShape} b */
const apart = (a, b) => a.r + b.r + (a.what === 'gear' && b.what === 'gear' ? 2.3 : a.what === 'gear' || b.what === 'gear' ? 1.4 : 0.6);
/** what is in the way of part V, or null: another part's id, 0 for the clock's own, -1 for the edge @param {PlateResult} P @param {PlateBuiltPart} v */
const clash = (P, v) => {
  for (const q of v.shapes) {
    const e = q.r + (q.what === 'gear' ? 1.2 : 0.4); if (q.x < e || q.y < e || q.x > W - e || q.y > H - e) return -1;
    for (const f of FIXED) if (Math.hypot(q.x - f.x, q.y - f.y) < q.r + f.r + (q.what === 'gear' ? 1.2 : 0.4)) return 0;
    for (const o of P.all) {
      if (o.id === v.id || o.z !== q.z || Math.hypot(q.x - o.x, q.y - o.y) >= apart(q, o) - 1e-6) continue;
      const w = P.parts.get(o.id);
      const meets = (/** @type {PlateBuiltPart} */ c, /** @type {PlateBuiltPart} */ d, /** @type {PlateShape} */ cs, /** @type {PlateShape} */ ds) => c.parent === d.id && !!c.p && c.p.by != null && cs.what === 'gear' && ds.what === 'gear' && cs === c.shapes[0] && ds.r === d.rim.r && ds.x === d.rim.x && ds.y === d.rim.y;
      if (w && (meets(v, w, q, o) || meets(w, v, o, q))) continue;
      return o.id;
    }
  }
  return null;
};
/** the parts that hang on ID, itself first @param {PlateState} s @param {number} id */
const under = (s, id) => { const out = [id]; for (let i = 0; i < out.length; ++i) for (const p of s.parts) if ((p.by === out[i] || p.on === out[i]) && !out.includes(p.id)) out.push(p.id); return out; };
/** what is in the way of part ID, or of anything that hangs on it: null when it all fits @param {PlateState} s @param {number} id */
const room = (s, id) => {
  const P = plate(s); for (const k of under(s, id)) { const v = P.parts.get(k), c = v ? clash(P, v) : null; if (c != null) return { part: k, by: c }; }
  if (P.arbors.length > LIMIT.arbors) return { part: id, by: -2 };
  const quick = under(s, id).some(k => { const v = P.parts.get(k); return !!v && [v.arbor, v.out, v.second].some(a => a != null && !!P.arbors[a]?.fast); });
  return quick ? { part: id, by: -3 } : null;
};
/** @template {PlateState} S @param {S} s @param {BuilderPart} p @returns {S} */
const placed = (s, p) => { const list = s.parts.slice(), i = list.findIndex(q => q.id === p.id); if (i < 0) list.push(p); else list[i] = p; return { ...s, parts: list }; };
/** @param {BuilderPart} p @returns {BuilderPart} */
const bare = p => { const q = { ...p }; delete q.by; delete q.on; delete q.at; delete q.x; delete q.y; return q; };
/** a hammer is turned to where there is room for what it strikes; so is all that a part has to a side @param {BuilderPart} p @returns {(number | null)[]} */
const swings = p => (['hammer', 'bellows', 'rod', 'cross', 'oval', 'chain'].includes(p.kind) ? Array.from({ length: 24 }, (_, i) => mod((p.to || 0) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15, 360)) : [null]);
/** what a hand lifts with part ID: itself, and what stands on its arbor. What its teeth drive stays where it is @param {PlateState} s @param {number} id */
const held = (s, id) => { const out = [id]; for (let i = 0; i < out.length; ++i) for (const p of s.parts) if (p.on === out[i] && !out.includes(p.id)) out.push(p.id); return out; };
const r100 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
/** the plate with part ID lifted off its arbor: what it drove stands still, where it stood @template {PlateState} S @param {S} s @param {number} id @returns {S} */
const lifted = (s, id) => {
  const mine = held(s, id), P = plate(s);
  return { ...s, parts: s.parts.map(q => { if (mine.includes(q.id) || q.by == null || !mine.includes(q.by)) return q; const v = P.parts.get(q.id); return v ? { ...bare(q), x: r100(v.x), y: r100(v.y) } : q; }) };
};
/** a wheel whose own rim is what it is driven by and drives with: it can be turned from either side */
const plain = (/** @type {PlateBuiltPart} */ v) => v.out === v.arbor, TOL = 1.8;
/** TEETH THAT MEET TURN EACH OTHER: whatever stands free with its teeth in a wheel that is driven is set against it, and all it drives with it
 * @template {PlateState} S @param {S} s @returns {S} */
function joined(s) {
  for (let again = true; again;) {
    again = false;
    const P = plate(s);
    const from = (/** @type {PlateBuiltPart} */ v) => { let cur = v; while (cur.parent != null) { const up = P.parts.get(cur.parent); if (!up) break; cur = up; } return cur.id; };
    /** @type {{ v: PlateBuiltPart, d: PlateBuiltPart, off: number }[]} */ const ways = [];
    for (const v of P.order) {
      if (from(v) === 1 || !v.gear) continue;
      for (const d of P.parts.values()) { if (from(d) !== 1) continue; const g = v.gear, off = Math.abs(Math.hypot(g.x - d.rim.x, g.y - d.rim.y) - g.r - d.rim.r); if (off < TOL) ways.push({ v, d, off }); }
    }
    ways.sort((a, b) => a.off - b.off);
    for (const { v, d } of ways) {
      /** @type {PlateBuiltPart[]} */ const chain = []; let ok = true;
      for (let k = v; k.parent != null;) {
        const up = P.parts.get(k.parent);
        if (!up || !k.p || k.p.by == null || !plain(k) || !plain(up)) { ok = false; break; }
        chain.push(k); k = up;
      }
      if (!ok || !v.p || !v.gear) continue;
      const dir = (/** @type {{ x: number, y: number }} */ a, /** @type {{ x: number, y: number }} */ b) => +mod(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, 360).toFixed(3);
      /** @type {Map<number, BuilderPart>} */
      const next = new Map([[v.id, { ...bare(v.p), by: d.id, at: dir(d.rim, v.gear) }]]);
      for (const k of chain) {
        const up = k.parent != null ? P.parts.get(k.parent) : undefined;
        if (up && up.p && k.gear && up.gear) next.set(up.id, { ...bare(up.p), by: k.id, at: dir(k.gear, up.gear) });
      }
      const to = { ...s, parts: s.parts.map(q => next.get(q.id) || q) }; if (room(to, v.id)) continue; s = to; again = true; break;
    }
  }
  return s;
}
/** part P (new, or one of S) set down as it says, and the teeth that meet joined: the whole plate @template {PlateState} S @param {S} s @param {BuilderPart} p @returns {S} */
const set = (s, p) => joined(placed(s, p));
/** WHERE PART P CANNOT BE, told without building the plate again.
 * @param {PlateState} s @param {BuilderPart} p @param {Set<number>} mine @param {PlateResult} P */
function probe(s, p, mine, P) {
  const on = s.parts.filter(q => q.id !== p.id && mine.has(q.id));
  /** @type {Map<number | null, PlateShape[]>} */ const made = new Map();
  const root_ = (/** @type {PlateBuiltPart} */ v) => { let cur = v; while (cur.parent != null) { const up = P.parts.get(cur.parent); if (!up) break; cur = up; } return cur.id; };
  /** @type {Map<number, number>} */
  const loose = new Map();
  for (const v of P.parts.values()) { const r = root_(v); if (r !== 1) loose.set(v.id, r); }
  const shapes = (/** @type {number | null} */ to) => {
    let l = made.get(to);
    if (!l) made.set(to, l = plate({ parts: [{ ...bare(p), ...(to == null ? {} : { to }), x: 0, y: 0 }, ...on] }).all.filter(q => q.id !== 1));
    return l;
  };
  const near = (/** @type {PlateShape} */ q, /** @type {PlateShape} */ o, /** @type {number} */ d) =>
    q.what === 'gear' && o.what === 'gear' && Math.abs(d - q.r - o.r) < TOL + 0.05;
  return (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, /** @type {number | null} */ to) => {
    const comes = new Set();
    if (loose.size) for (const q of shapes(to)) for (const o of P.all)
      if (loose.has(o.id) && near(q, o, Math.hypot(q.x + x - o.x, q.y + y - o.y))) comes.add(loose.get(o.id));
    for (const q of shapes(to)) {
      const a = q.x + x, b = q.y + y, gear = q.what === 'gear', e = q.r + (gear ? 1.2 : 0.4) - 0.02;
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
const TRIES = 200;
const without = (/** @type {PlateState} */ s0, /** @type {BuilderPart} */ p) => {
  const known = s0.parts.some(q => q.id === p.id), s = known ? lifted(s0, p.id) : s0;
  const mine = new Set(known ? held(s, p.id) : [p.id]);
  return { s, mine, P: plate({ ...s, parts: s.parts.filter(q => !mine.has(q.id)) }) };
};
/** THE NEAREST PLACE where part P fits, for a hand that holds it at X, Y
 * @param {PlateState} s0 @param {BuilderPart} p @param {number} x @param {number} y @param {number} [ease] @param {{ was?: Partial<BuilderPart>, far?: number }} [o] @returns {PlateFitResult | null} */
function fit(s0, p, x, y, ease = 6, o = {}) {
  const { s, mine, P } = without(s0, p), r = p.teeth / 2, may = probe(s, p, mine, P);
  /** @type {{ how: string, near: number, part: BuilderPart, x: number, y: number, z: number }[]} */ const ways = [];
  const kept = bare(p); /** @type {PlateRim[]} */ const rims = []; const was = o.was || {};
  const stay = (/** @type {BuilderPart} */ q) => (q.by != null && q.by === was.by || q.on != null && q.on === was.on ? 1.5 : 0);
  const idle = (/** @type {BuilderPart} */ q) => { const bp = q.by != null ? P.parts.get(q.by) : undefined; return !!bp && !P.arbors[bp.rim.arbor]?.rate; };
  const add = (/** @type {string} */ how, /** @type {number} */ near, /** @type {BuilderPart} */ part, /** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ z) =>
    ways.push({ how, near: near + (idle(part) ? 3 : -stay(part)), part, x: px, y: py, z });
  for (const v of P.parts.values()) {
    const g = v.rim, cx = v.ox ?? v.x, cy = v.oy ?? v.y, d = Math.hypot(x - g.x, y - g.y), top = Math.hypot(x - cx, y - cy);
    if (v.id !== 1 && top < 5 && !s.parts.some(q => q.on === v.id && !mine.has(q.id))) add('on', top * 0.6, { ...kept, on: v.id }, cx, cy, v.top + 1);
    const off = Math.abs(d - g.r - r);
    if (off < ease + 3) rims.push(g);
    if (off >= ease || d <= 1) continue;
    const at = Math.atan2(y - g.y, x - g.x) * 180 / Math.PI;
    for (let k = 0; k <= 60; ++k) for (const e of k ? [-1, 1] : [1]) {
      const w = at + e * k * 1.5, px = g.x + Math.cos(rad(w)) * (g.r + r), py = g.y + Math.sin(rad(w)) * (g.r + r), moved = Math.hypot(px - x, py - y);
      if (moved < 14) add('by', 0.2 * off + moved, { ...kept, by: v.id, at: +mod(w, 360).toFixed(2) }, px, py, g.z);
    }
  }
  for (let i = 0; i < rims.length; ++i) for (let j = i + 1; j < rims.length; ++j) {
    const a = rims[i], b = rims[j]; if (!a || !b) continue;
    const A = a.r + r, B = b.r + r, d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d < 1e-6 || d > A + B || d < Math.abs(A - B)) continue;
    const u = (d * d + A * A - B * B) / (2 * d), h = Math.sqrt(Math.max(0, A * A - u * u)), ex = (b.x - a.x) / d, ey = (b.y - a.y) / d;
    for (const e of [-1, 1]) {
      const px = a.x + ex * u - e * ey * h, py = a.y + ey * u + e * ex * h, moved = Math.hypot(px - x, py - y);
      if (moved >= ease + 3) continue;
      for (const g of [a, b]) {
        const own = [...P.parts.values()].find(v => v.rim === g);
        if (own) add('by', moved * 0.35, { ...kept, by: own.id, at: +mod(Math.atan2(py - g.y, px - g.x) * 180 / Math.PI, 360).toFixed(3) }, px, py, g.z);
      }
    }
  }
  ways.sort((a, b) => a.near - b.near);
  let tries = 0;
  const sw = swings(p), goes = (/** @type {BuilderPart} */ q) => ++tries <= TRIES && !room(set(s, q), p.id);
  for (const w of ways) for (const to of sw) {
    if (tries >= TRIES || !may(w.x, w.y, w.z, to)) continue;
    const q = to == null ? w.part : { ...w.part, to };
    if (goes(q)) return { how: w.how, near: w.near, part: q, x: w.x, y: w.y };
  }
  const far = o.far ?? 120;
  tries = 0;
  for (let k = 0; k * 1.5 <= far && k < 80 && tries < TRIES; ++k) {
    for (let a = 0; a < (k ? 12 : 1); ++a) {
      const px = +(x + Math.cos(a / 12 * TAU) * k * 1.5).toFixed(2), py = +(y + Math.sin(a / 12 * TAU) * k * 1.5).toFixed(2);
      for (const to of sw) {
        if (!may(px, py, 0, to)) continue;
        const q = { ...kept, x: px, y: py, ...(to == null ? {} : { to }) };
        if (goes(q)) return { how: 'free', near: k, part: q, x: px, y: py };
      }
    }
    if (k > 14 && k % 3) break;
  }
  return null;
}
/** WHERE A NEW PART GOES that nobody has shown a place
 * @param {PlateState} s0 @param {BuilderPart} p @param {number} x @param {number} y @param {number | null} [near] @returns {PlateFitResult | null} */
function drop(s0, p, x, y, near = null) {
  const { s, mine, P } = without(s0, p), r = p.teeth / 2, may = probe(s, p, mine, P), kept = bare(p), sw = swings(p);
  /** @type {{ how: string, near: number, part: BuilderPart, x: number, y: number, z: number }[]} */ const ways = [];
  const all = [...P.parts.values()];
  for (const v of all) {
    const g = v.rim, cost = (P.arbors[g.arbor]?.rate ? 0 : 40) + (v.id === near ? 0 : 6);
    for (let at = 0; at < 360; at += 10) {
      const px = g.x + Math.cos(rad(at)) * (g.r + r), py = g.y + Math.sin(rad(at)) * (g.r + r);
      ways.push({ how: 'by', near: cost + Math.hypot(px - x, py - y) * 0.1, part: { ...kept, by: v.id, at }, x: px, y: py, z: g.z });
    }
    if (v.id === 1 || s.parts.some(q => q.on === v.id)) continue;
    const cx = v.ox ?? v.x, cy = v.oy ?? v.y;
    ways.push({ how: 'on', near: cost + 60 + Math.hypot(cx - x, cy - y) * 0.1, part: { ...kept, on: v.id }, x: cx, y: cy, z: v.top + 1 });
  }
  ways.sort((a, b) => a.near - b.near);
  let tries = 0;
  for (const w of ways) for (const to of sw) {
    if (tries >= TRIES || !may(w.x, w.y, w.z, to)) continue;
    const q = to == null ? w.part : { ...w.part, to };
    if (++tries && !room(set(s, q), p.id)) return { how: w.how, near: w.near, part: q, x: w.x, y: w.y };
  }
  return fit(s, p, x, y);
}
/** how a pin or a step stands: V as a note has it, 1 to 127, in mm */
const high = (/** @type {number} */ v) => Math.max(0.04, Math.min(0.4, 0.4 * v / 127));
/** what the engine is told: arbors, links, and what each arbor carries (src/stellate88/FourthHand.h, read).
 * @param {PlateState} s @param {(p: BuilderPart) => object} plays what a part plays: { to: the track, drum }, or null for its own voice @returns {PlateSpec} */
function spec(s, plays) {
  const P = plate(s), of = (/** @type {string} */ k) => P.order.filter(v => v.kind === k), q = (/** @type {number} */ v) => +v.toFixed(7);
  const box = of('box')[0], rod = of('rod')[0];
  const turn = (/** @type {BuilderPart} */ p, /** @type {BuilderNote} */ n) => q(mod((n.s + (n.o || 0) / 100) / (p.len || 16), 1));
  /** @param {PlateLink} l @returns {(string | number)[]} */
  const link = l => (l.kind === 'cross' ? ['cross', l.a, l.to, l.slots ?? 4, q(l.when ?? 0)]
    : l.kind === 'oval' ? ['oval', l.a, l.to, q(l.lean ?? 0), q(l.when ?? 0)]
    : l.kind === 'clutch' ? ['clutch', l.a, l.to, l.n ?? 4, l.hold ?? 1, l.when ?? 0, l.grip ?? 50]
    : l.kind === 'adder' ? ['adder', l.a, l.b ?? -1, l.to, l.ka ?? 0, l.kb ?? 0]
    : [l.kind, l.a, l.to, l.ra ?? 1, l.rb ?? 1]);
  const lane = (/** @type {number} */ low, /** @type {number} */ n) => { let k = n - low; while (k < 0) k += 12; while (k > 48) k -= 12; return k; };
  return {
    arbors: P.arbors.map(a => a.teeth), names: names(P), links: P.links.map(link),
    ...(box && box.p ? { box: { arbor: box.arbor, low: box.p.low ?? 48, ...plays(box.p), pins: (box.p.notes || []).filter(n => n.s < (box.p?.len ?? 16)).map(n => [turn(box.p || { id: 0, kind: 'box', teeth: 16 }, n), q(high(n.v)), lane(box.p?.low ?? 48, n.n ?? 60), q(Math.min(1, n.l / (box.p?.len ?? 16)))]) } } : {}),
    cams: of('hammer').flatMap(v => {
      const p = v.p; if (!p) return [];
      return [{ name: String(v.id), arbor: v.arbor, what: p.what === 'tom' ? 'skin' : p.what, hz: p.hz, pad: p.pad, spring: p.spring, note: p.note, ...plays(p), falls: (p.notes || []).map(n => [turn(p, n), q(high(n.v))]) }];
    }),
    bellows: of('bellows').flatMap(v => {
      const p = v.p; if (!p) return [];
      return [{ name: String(v.id), arbor: v.arbor, low: p.low, voices: p.voices, ...plays(p), falls: (p.notes || []).map(n => [turn(p, n), q(high(n.v)), q(n.l / (p.len || 16))]) }];
    }),
    ...(rod && rod.p ? { rod: { arbor: rod.arbor, when: q(rod.p.when ?? 0) } } : {}),
  };
}
/** @type {S88MachinePlateApi} */
const api = { W, H, QUICK, FIRST, FIXED, LIMIT, DISC, CAM, OVAL, SPROCKET, BODY, ARM, plate, turns, round, names, fit, drop, room, under, held, lifted, joined, set, clash, star, oval, clutch, way, high, spec, over, mod };
Reflect.set(root, 'S88MachinePlate', api);
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
