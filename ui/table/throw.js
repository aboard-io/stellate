// THROWN AT THE TABLE (docs/TABLE.md): a brick, a tennis ball, a coin, a mallet and the axe, picked up and thrown at whatever stands there.
// Rapier (ui/lib/rapier) works out all of its way at once, before it is let go: every blow on the way there, each with its place, its
// weight and its speed, goes to the engine (tabletopThrown), which says what is heard; where it comes to rest is the song's
// (room.throw writes it down); and the picture goes along the same way as the seconds go by. So the three agree.
//
//   S88TableThrow.load(module?) -> a promise, true when Rapier is there. ready()
//   .fly(T, s, loop, { what, from: [x, y, z], way: [x, y, z] cm a second, spin }) -> { blows, rest: [slot, x, y, z, q...], path, secs }
//   .aim(T, s, { slot, to }) -> { from, way }: what hits that
//   .roof(T, s, x, y) how high what stands there is
//   .roofs(t) -> what of a thing hangs over it, as boxes, and .hangs(t) -> { lean: [up, along, across], gone(solid) }, how it stands by now: whoever draws it says so. The picture and the hand are ui/table/throw-hand.js's
// Centimetres, grams, seconds; x and y the table's, z up. Quaternions are the picture's, whose y is up. Defines window.S88TableThrow.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const STEP = 1 / 240, MOST = 7, BLOWS = 40, SOFT = 14, FAST = 1100;
/** @type {any} */ let R = null, /** @type {any} */ coming = null;
const load = (/** @type {any} */ from) => coming || (coming = (from || import(new URL('lib/rapier/rapier.js', document.baseURI).href)).then((/** @type {any} */ m) => m.init().then(() => { R = m; return true; })).catch(() => { coming = null; return false; }));
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100, r4 = (/** @type {number} */ v) => Math.round(v * 1e4) / 1e4;
// what each is made of: its solids about its own middle, and as the engine hears it: how sharp, and with what (tabletop::With)
const RUBBER = 1, WOOD = 2, STONE = 3, STEEL = 4; // (burnt clay is as hard to it as brass)
const box = (/** @type {number} */ x, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ d, /** @type {number} */ grams, /** @type {any} */ o = {}) => ({ x, w, h, d, grams, z: 0, ...o });
const WHAT = /** @type {Record<string, any>} */ ({
  brick: { solids: [box(0, 21.5, 6.5, 10.2, 2300)], sharp: 0.45, with: STONE, bounce: 0.08, rub: 0.75, calm: 0.4 },
  ball: { ball: 3.3, grams: 58, sharp: 0.05, with: RUBBER, bounce: 0.78, rub: 0.5, calm: 3 },
  coin: { disc: [1.25, 0.2], grams: 9, sharp: 0.7, with: STEEL, bounce: 0.45, rub: 0.3, calm: 0.3 },
  mallet: { solids: [box(-6, 26, 1.5, 1.5, 70), box(8.5, 6.4, 5.8, 10.5, 360)], sharp: 0.3, with: WOOD, bounce: 0.3, rub: 0.5, calm: 0.4 },
  // (its handle, the back of its head, and its edge: only that cuts)
  axe: { solids: [box(-7, 46, 2.2, 3, 420, { with: WOOD, sharp: 0.2 }), box(18, 7.6, 2.6, 11.6, 1200, { z: 0.3, sharp: 0.3 }), box(18, 12.4, 0.5, 2.4, 100, { z: 7.3, sharp: 0.95 })], sharp: 0.3, with: STEEL, bounce: 0.12, rub: 0.5, calm: 0.4 },
});
const KINDS = Object.keys(WHAT), grams = (/** @type {any} */ k) => k.grams || k.solids.reduce((/** @type {number} */ n, /** @type {any} */ q) => n + q.grams, 0);
const about = (/** @type {number} */ a) => ({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(a / 2) });
const times = (/** @type {any} */ a, /** @type {any} */ b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
const spun = (/** @type {any} */ q, /** @type {number[]} */ v) => { const p = times(times(q, { w: 0, x: v[0], y: v[1], z: v[2] }), { w: q.w, x: -q.x, y: -q.y, z: -q.z }); return [p.x, p.y, p.z]; };
/** how it is held: a brick along the table, an axe with its edge down */
const poseOf = (/** @type {string} */ what) => (what === 'axe' ? { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 } : { x: 0, y: 0, z: 0, w: 1 });
/** its corners, about its middle */
const corners = (/** @type {any} */ k) => (k.ball ? [[0, 0, 0]] : k.disc ? Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6) * k.disc[0], (i % 2 ? 1 : -1) * k.disc[1] / 2, Math.sin(i * Math.PI / 6) * k.disc[0]]) : k.solids.flatMap((/** @type {any} */ q) => [-1, 1].flatMap(a => [-1, 1].flatMap(b => [-1, 1].map(c => [q.x + a * q.w / 2, b * q.h / 2, q.z + c * q.d / 2])))));

/** a place and a way it lies on something that hangs over, as its look has it: { at(x, up, y), q } (a piano on the legs it has left) */
const hung = (/** @type {number[] | null} */ l) => { if (!l) return null; const [up, a, b] = l, p = Math.atan(a) / 2, r = -Math.atan(b) / 2, q = times({ x: 0, y: 0, z: Math.sin(p), w: Math.cos(p) }, { x: Math.sin(r), y: 0, z: 0, w: Math.cos(r) }); return { q, at: (/** @type {number} */ x, /** @type {number} */ h, /** @type {number} */ y) => { const v = spun(q, [x, h, y]); return [v[0], v[1] + up, v[2]]; } }; };
/** one solid of a thing that stands there @param {any} world @param {any[]} q @param {any} b @param {number} slot @param {Map<number, number>} of @param {any} [lean] */
const stands = (world, q, b, slot, of, lean) => {
  const [what, x, y, low] = q, a = b.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); let d, h, turn = 0;
  if (what === 'cylinder') { h = q[5] / 2; d = R.ColliderDesc.cylinder(h, q[4]); } else if (what === 'sphere') { h = q[4]; d = R.ColliderDesc.ball(h); }
  else if (what === 'capsule') { h = q[4]; turn = (q[6] || 0) * Math.PI / 180; d = R.ColliderDesc.cuboid(q[5] / 2 + h * 0.8, h, h); } else { h = q[6] / 2; turn = (q[7] || 0) * Math.PI / 180; d = R.ColliderDesc.cuboid(q[4] / 2, h, q[5] / 2); }
  let r = about(turn); if (what === 'box' && q[8]) { const t = q[8] * Math.PI / 360; r = times(r, { x: 0, y: 0, z: Math.sin(t), w: Math.cos(t) }); }
  const p = lean ? lean.at(x, low + h, y) : [x, low + h, y]; r = times(about(a), lean ? times(lean.q, r) : r);
  of.set(world.createCollider(d.setTranslation(b.x + p[0] * c - p[2] * s, p[1], b.y + p[0] * s + p[2] * c).setRotation(r).setFriction(0.5).setRestitution(0.05)).handle, slot);
};
const roofOf = (/** @type {any} */ T, /** @type {any} */ s, /** @type {number} */ x, /** @type {number} */ y) => {
  let top = 0; for (const b of T.bodies(s)) for (const f of root.S88TableSolid.flats(b)) { if (f.hi <= top || Math.hypot(x - f.x, y - f.y) > f.far) continue; const p = f.p; let in_ = true;
    if (p.length > 2) for (let i = 0; i < p.length; ++i) { const a = p[i], c = p[(i + 1) % p.length]; if ((c[0] - a[0]) * (y - a[1]) - (c[1] - a[1]) * (x - a[0]) < 0) { in_ = false; break; } } if (in_) top = f.hi; }
  return top;
};

/** @param {any} T S88Tabletop @param {any} s @param {any[]} loop @param {any} o */
function fly(T, s, loop, o) {
  const k = WHAT[o.what]; if (!R || !k) return null;
  const world = new R.World({ x: 0, y: -981, z: 0 }), of = new Map(); world.lengthUnit = 10; world.timestep = STEP;
  of.set(world.createCollider(R.ColliderDesc.cuboid(5000, 10, 5000).setTranslation(0, -10, 0).setFriction(0.6).setRestitution(0.1)).handle, -1);
  for (const b of T.bodies(s, loop)) {
    const slot = b.id[0] === 'g' ? +b.id.slice(1) : -2, t = slot >= 0 && T.at(s, slot), state = t && t.kind === 'piano' ? root.S88TableThrow.hangs?.(t) : null, lean = hung(state && state.lean);
    const now = root.S88?.status?.tabletop, arms = t && t.kind === 'robot' && root.S88TableStand?.LOOKS.robot;
    if (t?.kind === 'piano') {
      const p = T.onCastors(t, now);
      b.x = p.x; b.y = p.y; b.turn = p.turn;
    }
    const pose = arms && now?.things?.[slot];
    const solids = pose && arms.catches ? b.solids.slice(0,4).concat(arms.catches(pose.slice(3),T.more(now,slot)||[],T.meant(T.dial(T.kind(t.kind),'REACH'),T.value(t,'REACH')))) : b.solids;
    for (const q of solids) if (!state?.gone(q)) stands(world, q, b, slot, of, lean);
    if (t && t.kind === 'piano') { // (its lid, as it stands open)
      const a = b.turn * Math.PI / 180; for (const [x, y, z, w, h, d, open] of root.S88TableThrow.roofs?.(t) || []) { const p = lean ? lean.at(x, y, z) : [x, y, z], r = { x: Math.sin(open / 2), y: 0, z: 0, w: Math.cos(open / 2) }; of.set(world.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(b.x + p[0] * Math.cos(a) - p[2] * Math.sin(a), p[1], b.y + p[0] * Math.sin(a) + p[2] * Math.cos(a)).setRotation(times(about(a), lean ? times(lean.q, r) : r)).setFriction(0.35)).handle, slot); }
    }
  }
  // (what lies about already is in the way, as it lies)
  const made = (/** @type {any} */ k_, /** @type {any} */ body) => { for (const q of k_.solids || [k_]) { const d = k_.ball ? R.ColliderDesc.ball(k_.ball) : k_.disc ? R.ColliderDesc.roundCylinder(k_.disc[1] / 2 - 0.02, k_.disc[0] - 0.02, 0.02) : R.ColliderDesc.cuboid(q.w / 2, q.h / 2, q.d / 2).setTranslation(q.x, 0, q.z); const c = world.createCollider(d.setMass(q.grams).setFriction(k_.rub).setRestitution(k_.bounce).setRestitutionCombineRule(R.CoefficientCombineRule.Max), body); if (body.isFixed()) of.set(c.handle, -2); } };
  (s.thrown || []).forEach((/** @type {any} */ q, /** @type {number} */ i) => { if (i === o.one) return; const p = placed(T, s, q); if (p) made(WHAT[q[0]], world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z).setRotation(p.q))); });
  const from = o.from, way = o.way, l = Math.hypot(...way), keep = Math.min(1, FAST / Math.max(1, l)), body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(from[0], from[2], from[1]).setRotation(o.q || poseOf(o.what)).setLinvel(way[0] * keep, way[2] * keep, way[1] * keep).setCcdEnabled(true).setAngularDamping(k.calm).setLinearDamping(k.ball ? 0.12 : 0.02));
  made(k, body); { const n = o.spin ?? (k.ball || o.what === 'axe' ? 0 : l / 120); if (n) { const u = Math.hypot(way[0], way[1]) || 1; body.setAngvel({ x: way[1] / u * n, y: 0, z: -way[0] / u * n }, true); } }
  const blows = /** @type {any[]} */ ([]), path = /** @type {number[]} */ ([]), last = new Map(), m = grams(k), own = Array.from({ length: body.numColliders() }, (_, i) => body.collider(i)); let still = 0, n = 0, lies = -1;
  const mark = () => { const p = body.translation(), q = body.rotation(); path.push(p.x, p.y, p.z, q.x, q.y, q.z, q.w); }; mark();
  for (; n < MOST / STEP && still < 0.25; ++n) {
    const v = body.linvel(), w = body.angvel(), p0 = body.worldCom(), hit = /** @type {Map<number, any>} */ (new Map()); world.step(); const at = (n + 1) * STEP;
    own.forEach((c, part) => world.contactPairsWith(c, (/** @type {any} */ c2) => { const slot = of.get(c2.handle); if (slot === undefined) return; world.contactPair(c, c2, (/** @type {any} */ f, /** @type {boolean} */ flip) => {
      const many = f.numSolverContacts(); if (!many) return; const N = f.normal(), g = flip ? 1 : -1; for (let i = 0; i < many; ++i) { const p = f.solverContactPoint(i); if (!p) continue; const r = [p.x - p0.x, p.y - p0.y, p.z - p0.z], u = [v.x + w.y * r[2] - w.z * r[1], v.y + w.z * r[0] - w.x * r[2], v.z + w.x * r[1] - w.y * r[0]], fast = -(u[0] * N.x + u[1] * N.y + u[2] * N.z) * g; const e = hit.get(slot) || { pts: [], fast: 0, u: null, r: null, N: null, part: 0 }; e.pts.push([p.x, p.y, p.z, part]); if (fast > e.fast) Object.assign(e, { fast, u, r, N: [N.x, N.y, N.z], part }); hit.set(slot, e); } // (how fast they come together. What goes away from it hits nothing)
    }); }));
    for (const [slot, e] of hit) {
      lies = slot >= 0 ? slot : lies; const fresh = !(at - (last.get(slot) ?? -1) < 0.03); last.set(slot, at); if (!fresh || e.fast < SOFT || blows.length >= BLOWS || slot === -2) continue;
      // (struck off its middle, it turns away, and less of its weight is behind the blow)
      const mid = [0, 1, 2].map(i => e.pts.reduce((/** @type {number} */ a, /** @type {any} */ q) => a + q[i], 0) / e.pts.length), l = [mid[0] - p0.x, mid[1] - p0.y, mid[2] - p0.z], c = [l[1] * e.N[2] - l[2] * e.N[1], l[2] * e.N[0] - l[0] * e.N[2], l[0] * e.N[1] - l[1] * e.N[0]], size = k.ball || k.disc?.[0] || 9, behind = m / (1 + (c[0] ** 2 + c[1] ** 2 + c[2] ** 2) / (size * size * 0.55)), t = slot >= 0 ? T.at(s, slot) : null, a = t ? t.turn * Math.PI / 180 : 0;
      const side = e.pts.map((/** @type {any} */ q) => -q[0] * Math.sin(a) + q[2] * Math.cos(a)), wide = clamp(Math.max(...side) - Math.min(...side), k.ball ? 2.4 : k.disc ? 0.6 : 1.6, 30), ul = Math.hypot(...e.u) || 1, q = body.rotation(), blade = spun(q, [1, 0, 0]), edge = spun(q, [0, 0, 1]), of_ = k.solids?.[e.part] || k, cuts = !(of_.sharp > 0.9) || Math.abs(edge[0] * e.N[0] + edge[1] * e.N[1] + edge[2] * e.N[2]) > 0.5, sharp = cuts ? of_.sharp ?? k.sharp : 0.3; // (its edge, and not the flat of it)
      // (a blade is as long as it is: whoever is hit knows how it lies across him)
      const mine = e.pts.filter((/** @type {any} */ q) => q[3] === e.part), long = sharp > 0.5 ? clamp(Math.max(...mine.flatMap((/** @type {any} */ q) => mine.map((/** @type {any} */ r) => Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2])))), k.disc ? 0.6 : 1.6, 12.4) : wide;
      blows.push([r4(at), slot, r2(mid[0]), r2(mid[2]), r2(Math.max(0.5, mid[1])), r4(e.u[0] / ul), r4(e.u[2] / ul), r4(e.u[1] / ul), r2(behind), r2(e.fast), sharp, r2(long), r4(Math.atan2(blade[2], blade[0])), of_.with ?? k.with]);
    }
    if (n % 4 === 3) mark(); const v2 = body.linvel(), w2 = body.angvel(); still = Math.hypot(v2.x, v2.y, v2.z) < 3 && Math.hypot(w2.x, w2.y, w2.z) < 0.25 ? still + STEP : 0;
  }
  // where it lies, as whoever it lies on would say it: it goes along when that is moved
  mark(); const p = body.translation(), q = body.rotation(); { lies = -1; for (const c of own) world.contactPairsWith(c, (/** @type {any} */ c2) => { const s2 = of.get(c2.handle); if (s2 >= 0) world.contactPair(c, c2, (/** @type {any} */ f) => { if (f.numSolverContacts()) lies = s2; }); }); } world.free();
  const t = lies >= 0 ? T.onCastors(T.at(s, lies), root.S88?.status?.tabletop) : null, a = t ? t.turn * Math.PI / 180 : 0, dx = p.x - (t ? t.x : 0), dz = p.z - (t ? t.y : 0), lq = times(about(-a), q);
  return { what: o.what, blows, path, secs: n * STEP, rest: [t ? lies : -1, r2(dx * Math.cos(a) + dz * Math.sin(a)), r2(dz * Math.cos(a) - dx * Math.sin(a)), r2(p.y), r4(lq.x), r4(lq.y), r4(lq.z), r4(lq.w)] };
}
/** one that lies there, as it is in the room: { x, y (its height), z, q } */
// The forearm pushes a brick towards the player, then gravity takes it.
// Both picking and drawing use its position in this performance.
const placed = (/** @type {any} */ T, /** @type {any} */ s, /** @type {any[]} */ q) => {
  const t = q[1] >= 0 ? T.onCastors(T.at(s, q[1]), root.S88?.status?.tabletop) : null;
  if (q[1] >= 0 && !t) return null;
  const a = t ? t.turn * Math.PI / 180 : 0, c = Math.cos(a), n = Math.sin(a);
  let x = q[2], y = q[4];
  const now = root.S88?.status?.tabletop;
  if (now && t?.kind === 'piano' && q[0] === 'brick') {
    const i = s.thrown.filter((/** @type {any[]} */ p) => p[1] === q[1]).indexOf(q);
    let furthest = 0;
    for (const r of s.things) if (r.kind === 'robot' && now.things?.[r.slot]?.[14] === q[1]) {
      const m = T.more(now,r.slot);
      if (!m || i < 0) continue;
      const u = m[35] === i+1 ? m[37]/255 : ((m[33]+256*m[34])>>i)&1;
      furthest = Math.max(furthest,u);
    }
    x -= 32*Math.min(1,Math.max(0,(furthest-.31)*2.8));
    y = Math.max(3.25,y-490*Math.pow(Math.max(0,furthest-.48)/1.25,2));
  }
  return { x: (t ? t.x : 0) + x*c - q[3]*n, y, z: (t ? t.y : 0) + x*n + q[3]*c, q: times(about(a), { x:q[5], y:q[6], z:q[7], w:q[8] }) };
};
/** where to throw it from, and how, to hit a thing or a place: from the side one looks from, over what is in the way */
const aim = (/** @type {any} */ T, /** @type {any} */ s, /** @type {any} */ o) => {
  const t = o.slot != null ? T.onCastors(T.at(s, o.slot), root.S88?.status?.tabletop) : null, grand = t && !o.to && t.kind === 'piano', keys = grand && (o.what === 'brick' || o.what === 'coin'); let [x, y] = o.to || [t ? t.x : 0, t ? t.y : 0];
  if (grand) { const a = t.turn * Math.PI / 180, p = keys ? -127 : -48, q = keys ? 6 : -4; x += p * Math.cos(a) - q * Math.sin(a); y += p * Math.sin(a) + q * Math.cos(a); } // (what is flat onto its keys, the rest at its strings)
  const z = grand ? (keys ? 78 : 92) : roofOf(T, s, x, y), secs = keys ? 0.3 : grand ? 0.2 : 0.36, from = [x, y, z + (keys ? 40 : grand ? 42 : 62)];
  // (under its lid, from the side that opens)
  if (grand && !keys) { const a = t.turn * Math.PI / 180; from[0] -= Math.sin(a) * 72; from[1] += Math.cos(a) * 72; } else if (!keys) { from[0] += 20; from[1] += 62; } return { from, way: [(x - from[0]) / secs, (y - from[1]) / secs, (z - from[2]) / secs + 490 * secs] };
};

root.S88TableThrow = { load, ready: () => !!R, KINDS, WHAT, fly, aim, roof: roofOf, placed, corners: (/** @type {string} */ w) => corners(WHAT[w]), spun, poseOf, grams: (/** @type {string} */ w) => grams(WHAT[w]) };
})();
