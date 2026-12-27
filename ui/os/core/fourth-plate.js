// THE FOURTH HAND's plate (docs/FOURTH-HAND.md): from where its gears are, what turns what, which way and how fast. Only shapes and
// counting: no movement. The engine is given what this finds (spec), and the page draws by the same numbers.
// A part is kept as what drives it and the direction it lies in from there, so two gears are always the sum of their radii apart:
//   { id, kind, teeth, by: ID, at: DEGREES } a gear set against ID's; { on: ID } on the same arbor; { x, y } standing by itself
// ID 1 is the first wheel, 16 teeth on the escapement's side of the train: one tooth a sixteenth. Lengths are mm, y goes down.
// Defines window.S88FourthPlate { SIZE, FIRST, LIMIT, plate(state), fit(state, part, x, y), room(state, part), turns(plate, at), spec(state) }.
(function (/** @type {any} */ root) {
'use strict';
const SIZE = 112, FIRST = { id: 1, x: 17, y: 25, teeth: 16 }, DISC = 16.4, CAM = 10, SOUNDER = 8, REACH = 23, ARM = 14, TAU = Math.PI * 2;
const LIMIT = { parts: 16, arbors: 20, pins: 4, cam: 4, snail: 1, cross: 2, adder: 2 };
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
/** a tooth of one stands in a gap of the other: the child's turn, from its driver's and the way from one to the other */
const meshed = (/** @type {number} */ turn, /** @type {number} */ teeth, /** @type {number} */ way, /** @type {number} */ other) => way + Math.PI - TAU / other * (0.5 - (way - turn) * teeth / TAU);

/** the whole plate: { parts: id -> what each is and where, arbors: what turns, links, all: every shape on it, order }
 * @param {any} s @param {any} [but] a part not to be counted */
function plate(s, but) {
  const list = (s.parts || []).filter((/** @type {any} */ p) => p !== but), byId = new Map(list.map((/** @type {any} */ p) => [p.id, p]));
  /** @type {any[]} */ const arbors = [], links = [], all = [], order = []; /** @type {Map<number, any>} */ const parts = new Map(), busy = new Set();
  const arbor = (/** @type {any} */ o) => { arbors.push({ i: arbors.length, teeth: [], dir: 1, rate: null, even: true, zero: 0, ...o }); return arbors.length - 1; };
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
    } else { v.x = p.x ?? SIZE / 2; v.y = p.y ?? SIZE / 2; v.z = 0; v.arbor = arbor({ x: v.x, y: v.y }); }
    const own = arbors[v.arbor]; own.teeth.push(p.teeth); v.out = v.arbor; v.top = v.z; v.rim = { x: v.x, y: v.y, r, z: v.z, turn, teeth: p.teeth, arbor: v.arbor }; v.gear = { ...v.rim }; shape(v, { what: 'gear', x: v.x, y: v.y, z: v.z, r });
    if (p.kind === 'pins') { v.top = v.z + 1; shape(v, { what: 'disc', x: v.x, y: v.y, z: v.top, r: DISC }); }
    else if (p.kind === 'cam') { v.top = v.z + 1; shape(v, { what: 'disc', x: v.x, y: v.y, z: v.top, r: CAM }); const to = rad(p.to || 0); v.sounder = { x: v.x + Math.cos(to) * REACH, y: v.y + Math.sin(to) * REACH, r: SOUNDER }; shape(v, { what: 'sounder', ...v.sounder, z: v.top }); }
    else if (p.kind === 'snail') { v.top = v.z + 1; shape(v, { what: 'disc', x: v.x, y: v.y, z: v.top, r: CAM }); }
    else if (p.kind === 'cross') {
      const to = rad(p.to || 0), n = p.slots, when = p.when; v.ox = v.x + Math.cos(to) * ARM; v.oy = v.y + Math.sin(to) * ARM; v.top = v.z + 2;
      v.out = arbor({ x: v.ox, y: v.oy, dir: -own.dir, rate: own.rate && times(own.rate, 1, n), even: false, cross: { a: v.arbor, n, when, zero: star(-when, n) } });
      links.push({ kind: 'cross', a: v.arbor, to: v.out, slots: n, when, part: id, x: (v.x + v.ox) / 2, y: (v.y + v.oy) / 2, z: v.top }); arbors[v.out].teeth.push(p.out);
      v.rim = { x: v.ox, y: v.oy, r: p.out / 2, z: v.z + 1, turn: 0, teeth: p.out, arbor: v.out }; shape(v, { what: 'gear', x: v.ox, y: v.oy, z: v.z + 1, r: p.out / 2 }); shape(v, { what: 'disc', x: v.x, y: v.y, z: v.top, r: ARM * Math.sin(Math.PI / n) + 1.2 }); shape(v, { what: 'star', x: v.ox, y: v.oy, z: v.top, r: ARM * Math.cos(Math.PI / n) });
    } else if (p.kind === 'adder') {
      const b = p.chain != null ? make(p.chain) : null, up = b && arbors[b.out]; v.top = v.z + 3;
      v.second = b ? arbor({ x: v.x, y: v.y, dir: up.dir, rate: up.rate && times(up.rate, 16, p.teeth2), even: up.even }) : null; if (b) { arbors[v.second].teeth.push(p.teeth2); links.push({ kind: 'chain', a: b.out, to: v.second, ra: 8, rb: p.teeth2 / 2, from: b.id, part: id, x: b.ox ?? b.x, y: b.oy ?? b.y, x2: v.x, y2: v.y, z: v.z + 1 }); }
      const A = own, B = b ? arbors[v.second] : null, sum = A.rate || (B && B.rate) ? plus(A.rate ? times(A.rate, A.dir, 2) : over(0, 1), B && B.rate ? times(B.rate, B.dir, 2) : over(0, 1)) : null, dir = sum && sum.n < 0 ? -1 : 1;
      v.out = arbor({ x: v.x, y: v.y, dir, rate: sum && (sum.n ? over(Math.abs(sum.n), sum.d) : null), still: !!sum && !sum.n, even: A.even && (!B || B.even), adds: { a: v.arbor, b: v.second, ka: A.dir * dir / 2, kb: B ? B.dir * dir / 2 : 0 } });
      links.push({ kind: 'adder', a: v.arbor, b: v.second, to: v.out, ka: A.dir * dir / 2, kb: B ? B.dir * dir / 2 : 0, part: id, x: v.x, y: v.y, z: v.z + 2 }); arbors[v.out].teeth.push(p.out);
      v.rim = { x: v.x, y: v.y, r: p.out / 2, z: v.z + 2, turn: 0, teeth: p.out, arbor: v.out }; shape(v, { what: 'gear', x: v.x, y: v.y, z: v.z + 1, r: p.teeth2 / 2 }); shape(v, { what: 'gear', x: v.x, y: v.y, z: v.z + 2, r: p.out / 2 });
    }
    busy.delete(id); parts.set(id, v); order.push(v); return v;
  };
  for (const p of list) make(p.id);
  return { parts, arbors, links, all, order, first: one };
}
/** where every arbor is at a place of the song, in turns the way it goes, with no load on it. A wheel that nothing drives is where it was */
const turns = (/** @type {any} */ P, /** @type {number} */ at) => {
  /** @type {number[]} */ const out = [];
  for (const a of P.arbors) out.push(a.cross ? (a.rate ? star(out[a.cross.a] - a.cross.when, a.cross.n) - a.cross.zero : 0) : a.adds && !a.even ? out[a.adds.a] * a.adds.ka + (a.adds.b != null ? out[a.adds.b] * a.adds.kb : 0)
    : !a.rate ? 0 : !a.even ? out[P.links.find((/** @type {any} */ l) => l.to === a.i).a] * ratio(P, a.i) : Math.floor(at / a.rate.d) * a.rate.n + (at - Math.floor(at / a.rate.d) * a.rate.d) * a.rate.n / a.rate.d);
  return out;
};
const ratio = (/** @type {any} */ P, /** @type {number} */ i) => { const l = P.links.find((/** @type {any} */ x) => x.to === i); return l ? l.ra / l.rb : 1; };
/** how many sixteenths a part's arbor takes to come round, or 0 where nothing turns it */
const round = (/** @type {any} */ P, /** @type {any} */ v) => { const r = P.arbors[v.out].rate; return r && v.kind !== 'cross' ? r.d / r.n : r ? r.d / r.n : 0; };

// ---------------------------------------------------------------- does it go there
/** how far two shapes on one layer must be apart, middle to middle. Teeth reach 1 mm past their pitch circle */
const apart = (/** @type {any} */ a, /** @type {any} */ b) => a.r + b.r + (a.what === 'gear' && b.what === 'gear' ? 2.3 : a.what === 'gear' || b.what === 'gear' ? 1.4 : 0.6);
/** what is in the way of part V, or null: another part's id, 0 for the clock's own, -1 for the edge */
const clash = (/** @type {any} */ P, /** @type {any} */ v) => {
  for (const q of v.shapes) {
    const e = q.r + (q.what === 'gear' ? 1.2 : 0.4); if (q.x < e || q.y < e || q.x > SIZE - e || q.y > SIZE - e) return -1;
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
const room = (/** @type {any} */ s, /** @type {number} */ id) => { const P = plate(s); for (const k of under(s, id)) { const v = P.parts.get(k), c = v ? clash(P, v) : null; if (c != null) return { part: k, by: c }; } return P.arbors.length > LIMIT.arbors ? { part: id, by: -2 } : null; };
const placed = (/** @type {any} */ s, /** @type {any} */ p) => { const list = s.parts.slice(), i = list.findIndex((/** @type {any} */ q) => q.id === p.id); if (i < 0) list.push(p); else list[i] = p; return { ...s, parts: list }; };
const bare = (/** @type {any} */ p) => { const q = { ...p }; for (const k of ['by', 'on', 'at', 'x', 'y']) delete q[k]; return q; };
/** a cam's hammer is turned to where there is room for what it strikes, a cross's star likewise */
const swings = (/** @type {any} */ p) => (p.kind === 'cam' || p.kind === 'cross' ? Array.from({ length: 24 }, (_, i) => mod((p.to || 0) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15, 360)) : [null]);
/** what a hand lifts with part ID: itself, and what stands on its arbor. What its teeth drive stays where it is */
const held = (/** @type {any} */ s, /** @type {number} */ id) => { const out = [id]; for (let i = 0; i < out.length; ++i) for (const p of s.parts) if (p.on === out[i] && !out.includes(p.id)) out.push(p.id); return out; };
const r100 = (/** @type {number} */ v) => Math.round(v * 100) / 100;
/** the plate with part ID lifted off its arbor: what it drove stands still, where it stood */
const lifted = (/** @type {any} */ s, /** @type {number} */ id) => {
  const mine = held(s, id), P = plate(s);
  return { ...s, parts: s.parts.map((/** @type {any} */ q) => { if (mine.includes(q.id) || !mine.includes(q.by)) return q; const v = P.parts.get(q.id); return { ...bare(q), x: r100(v.x), y: r100(v.y) }; }) };
};
/** a wheel whose own rim is what it is driven by and drives with: it can be turned from either side */
const plain = (/** @type {any} */ v) => v.kind !== 'cross' && v.kind !== 'adder', TOL = 1.8;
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
/** THE NEAREST PLACE where part P fits, for a hand that holds it at X, Y: { part, how: 'by' | 'on' | 'free', near, x, y } or null.
 * Between two wheels that it reaches it goes where its teeth are in both. O.was, the place it had a moment ago, is kept to
 * unless another is clearly nearer; O.far is how far from the hand it may stand by itself
 * @param {any} s0 @param {any} p @param {number} x @param {number} y @param {number} [ease] mm it will go to meet a rim @param {{ was?: any, far?: number }} [o] */
function fit(s0, p, x, y, ease = 6, o = {}) {
  const known = s0.parts.some((/** @type {any} */ q) => q.id === p.id), s = known ? lifted(s0, p.id) : s0, mine = new Set(known ? held(s, p.id) : [p.id]), P = plate(known ? { ...s, parts: s.parts.filter((/** @type {any} */ q) => !mine.has(q.id)) } : s), r = p.teeth / 2;
  /** @type {any[]} */ const ways = [], kept = bare(p), rims = [], was = o.was || {}, stay = (/** @type {any} */ q) => (q.by != null && q.by === was.by || q.on != null && q.on === was.on ? 1.5 : 0);
  const add = (/** @type {string} */ how, /** @type {number} */ near, /** @type {any} */ part, /** @type {number} */ px, /** @type {number} */ py) => ways.push({ how, near: near + /* (a wheel that turns rather than one that stands) */ (part.by != null && !P.arbors[P.parts.get(part.by).rim.arbor].rate ? 3 : -stay(part)), part, x: px, y: py });
  for (const v of P.parts.values()) {
    const g = v.rim, cx = v.ox ?? v.x, cy = v.oy ?? v.y, d = Math.hypot(x - g.x, y - g.y), top = Math.hypot(x - cx, y - cy);
    // (on an arbor: nothing else may be on it already, and the first wheel's own arbor is full)
    if (v.id !== 1 && top < 5 && !s.parts.some((/** @type {any} */ q) => q.on === v.id && !mine.has(q.id))) add('on', top * 0.6, { ...kept, on: v.id }, cx, cy);
    if (Math.abs(d - g.r - r) < ease + 3) rims.push(g);
    const off = Math.abs(d - g.r - r); if (off < ease && d > 1) { const at = Math.atan2(y - g.y, x - g.x) * 180 / Math.PI; for (let k = 0; k <= 60; ++k) for (const e of k ? [-1, 1] : [1]) { const way = at + e * k * 1.5, px = g.x + Math.cos(rad(way)) * (g.r + r), py = g.y + Math.sin(rad(way)) * (g.r + r), moved = Math.hypot(px - x, py - y); if (moved < 14) add('by', 0.2 * off + moved, { ...kept, by: v.id, at: +mod(way, 360).toFixed(2) }, px, py); } }
  }
  // (its teeth in two wheels at once: where the two circles cross)
  for (let i = 0; i < rims.length; ++i) for (let j = i + 1; j < rims.length; ++j) {
    const a = rims[i], b = rims[j], A = a.r + r, B = b.r + r, d = Math.hypot(b.x - a.x, b.y - a.y); if (d < 1e-6 || d > A + B || d < Math.abs(A - B)) continue; const u = (d * d + A * A - B * B) / (2 * d), h = Math.sqrt(Math.max(0, A * A - u * u)), ex = (b.x - a.x) / d, ey = (b.y - a.y) / d;
    for (const e of [-1, 1]) { const px = a.x + ex * u - e * ey * h, py = a.y + ey * u + e * ex * h, moved = Math.hypot(px - x, py - y); if (moved < ease + 3) for (const g of [a, b]) { const own = [...P.parts.values()].find(v => v.rim === g); add('by', moved * 0.35, { ...kept, by: own.id, at: +mod(Math.atan2(py - g.y, px - g.x) * 180 / Math.PI, 360).toFixed(3) }, px, py); } }
  }
  ways.sort((a, b) => a.near - b.near);
  for (const w of ways) for (const to of swings(p)) { const q = to == null ? w.part : { ...w.part, to }; if (!room(set(s, q), p.id)) return { ...w, part: q }; }
  // by itself, where there is room for it: near the hand
  const far = o.far ?? 120;
  for (let k = 0; k * 1.5 <= far && k < 80; ++k) for (let a = 0; a < (k ? 12 : 1); ++a) { const q = { ...kept, x: +(x + Math.cos(a / 12 * TAU) * k * 1.5).toFixed(2), y: +(y + Math.sin(a / 12 * TAU) * k * 1.5).toFixed(2) }; for (const to of swings(p)) { const t = to == null ? q : { ...q, to }; if (!room(set(s, t), p.id)) return { how: 'free', near: k, part: t, x: q.x, y: q.y }; } if (k > 14 && !(k % 3 === 0)) break; }
  return null;
}
/** how far round a snail's lever stands from its first stair at the start of the song, in turns. On a cross, the step just before the first beat has been made */
const stood = (/** @type {any} */ P, /** @type {any} */ v) => { const c = P.arbors[v.arbor].cross; return v.p.start + (c ? c.zero + (c.when ? 1 / c.n : 0) : 0); };
/** what the engine is told: arbors, links, and what each arbor carries (src/stellate88/FourthHand.h, read) @param {any} s @param {(p: any) => number[]} notes a comb's keys */
function spec(s, notes) {
  const P = plate(s), of = (/** @type {string} */ k) => P.order.filter((/** @type {any} */ v) => v.kind === k), snail = of('snail')[0], q = (/** @type {number} */ v) => +v.toFixed(7);
  return {
    arbors: P.arbors.map((/** @type {any} */ a) => a.teeth), links: P.links.map((/** @type {any} */ l) => (l.kind === 'cross' ? ['cross', l.a, l.to, l.slots, q(l.when)] : l.kind === 'adder' ? ['adder', l.a, l.b ?? -1, l.to, l.ka, l.kb] : [l.kind, l.a, l.to, l.ra, l.rb])),
    discs: of('pins').map((/** @type {any} */ v) => ({ arbor: v.arbor, notes: notes(v.p), pins: v.p.pins.map((/** @type {any} */ p) => [q(mod(p.turn - v.p.start, 1)), p.high, p.tongue]) })),
    cams: of('cam').map((/** @type {any} */ v) => ({ arbor: v.arbor, what: v.p.what, hz: v.p.hz, pad: v.p.pad, spring: v.p.spring, falls: v.p.falls.map((/** @type {any} */ f) => [q(mod(f.turn - v.p.start, 1)), f.high]) })),
    ...(snail ? { snail: { arbor: snail.arbor, start: q(mod(stood(P, snail), 1)), stairs: snail.p.stairs } } : {}),
  };
}
root.S88FourthPlate = { SIZE, FIRST, FIXED, LIMIT, DISC, CAM, SOUNDER, REACH, ARM, plate, turns, round, fit, room, under, held, lifted, joined, set, clash, star, stood, spec, over, mod };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88FourthPlate;
})(typeof window !== 'undefined' ? window : globalThis);
