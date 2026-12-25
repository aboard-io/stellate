// THE TABLE as a hand feels it (docs/TABLE.md, "Nothing goes through anything"): what is held goes where the finger goes, unless
// something heavier is in the way; what it runs into is shoved by its weight, tips, rocks, and may fall over. Rapier does the
// physics (ui/lib/rapier), fetched when the Table is first opened. It is only ever the picture's: when all is still again, what
// lies is stood up, and the places are given back as plain numbers for a command to write down (tabletop.place), whose own rule
// has the last word (ui/table/solid.js). No sound comes from here: the physics that is heard is src/stellate88/table/World.h.
//
//   S88TableHands.load() -> a promise, true when it is there. ready() whether it is
//   S88TableHands.make(T, s, loop, id) -> grip, or null    body `id` of the table s taken hold of: 'g3' a thing, 'm0' a microphone.
//                                                          loop: the solids of the song's tape
//     grip.to(x, y) .turn(degrees)     where the hand wants it
//     grip.let_go()                    the hand is away: it all comes to rest by itself
//     grip.step(seconds) -> whether anything still moves. Fixed steps of 1/120 s: the same moves give the same places
//     grip.places() -> { things: [[slot, x, y, turn]], mics: [[k, x, y]] }   what has moved since it was taken hold of
//     grip.pose(id) -> { x, y, z, q: [x, y, z, w] } or null                  for the picture
//     grip.end()
//   S88TableHands.push(T, s, loop, id, x, y, turn) -> places    all of it at once: what a key does
// Centimetres, grams, seconds. y is the table's, z is up; Rapier's own y is up. Defines window.S88TableHands.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const STEP = 1 / 120, MOST = 6, FAST = 220, TALL = 400, HEAVY = 20000, UP = 0.22, SKIN = 0.12;
/** @type {any} */ let R = null, /** @type {any} */ coming = null;
const load = () => coming || (coming = (root.S88RapierModule || import(new URL('lib/rapier/rapier.js', document.baseURI).href)).then((/** @type {any} */ m) => m.init().then(() => { R = m; return true; })).catch(() => { coming = null; return false; }));
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
/** turned about the upright by a, as the picture turns: from x towards y */
const about = (/** @type {number} */ a) => ({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(a / 2) });
/** which way a body faces, however it leans */
const facing = (/** @type {any} */ q) => Math.atan2(2 * (q.x * q.z - q.w * q.y), 1 - 2 * (q.y * q.y + q.z * q.z));
/** how far it leans: 1 upright, 0 on its side */
const upright = (/** @type {any} */ q) => 1 - 2 * (q.x * q.x + q.z * q.z);
/** one solid of a thing, as Rapier has it */
const shape = (/** @type {any[]} */ q) => {
  const [what, x, y, low] = q; let c, h;
  if (what === 'cylinder') { h = Math.min(q[5], TALL) / 2; c = R.ColliderDesc.cylinder(h, q[4]); }
  else if (what === 'sphere') { h = q[4]; c = R.ColliderDesc.ball(h); }
  else if (what === 'capsule') { h = q[4]; const a = (q[6] || 0) * Math.PI / 180, t = about(a), s = Math.SQRT1_2; c = R.ColliderDesc.capsule(q[5] / 2, h).setRotation({ x: t.y * s, y: t.y * s, z: t.w * s, w: t.w * s }); }
  else { const d = Math.min(q[6], TALL), t = (q[8] || 0) * Math.PI / 180, a = about((q[7] || 0) * Math.PI / 180), n = { z: Math.sin(t / 2), w: Math.cos(t / 2) }; h = (Math.abs(q[4] * Math.sin(t)) + Math.abs(d * Math.cos(t))) / 2; c = R.ColliderDesc.cuboid(q[4] / 2, d / 2, q[5] / 2).setRotation({ x: a.y * n.z, y: a.y * n.w, z: a.w * n.z, w: a.w * n.w }); }
  return c.setTranslation(x, low + h, y).setContactSkin(SKIN).setFriction(0.45).setRestitution(0.05).setDensity(0);
};

/** @param {any} T S88Tabletop @param {any} s @param {any[]} loop @param {string} id */
function make(T, s, loop, id) {
  if (!R) return null;
  const list = T.bodies(s, loop), world = new R.World({ x: 0, y: -981, z: 0 }), ties = T.belts(s); world.lengthUnit = 100; world.timestep = STEP;
  const wood = world.createCollider(R.ColliderDesc.cuboid(5000, 10, 5000).setTranslation(0, -10, 0).setFriction(0.5)); void wood;
  const all = new Map(); let held = /** @type {any} */ (null), spare = 0, rest = 0, home = -1, want = { x: 0, y: 0, turn: 0 }, belted = /** @type {any[]} */ ([]);
  for (const b of list) {
    const t = b.id[0] === 'g' ? T.at(s, +b.id.slice(1)) : null, k = t && T.kind(t.kind), grams = k ? k.grams : 2600, mine = b.id === id, fixed = grams > HEAVY || (t && t.kind === 'tape' && loop.length > 0), a = b.turn * Math.PI / 180;
    const d = fixed && !mine ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic();
    const body = world.createRigidBody(d.setTranslation(b.x, 0.02, b.y).setRotation(about(a)).setLinearDamping(mine ? 0 : 1.2).setAngularDamping(mine ? 0 : 2.5).setCcdEnabled(true));
    let wide = 0, high = 0; for (const f of b.solids) { world.createCollider(shape(f), body); if (loop.includes(f)) continue; high = Math.max(high, Math.min(f[3] + (f[0] === 'sphere' || f[0] === 'capsule' ? 2 * f[4] : f[0] === 'cylinder' ? f[5] : f[6]), 60)); }
    const size = k ? k.size : [10, 10]; wide = (size[0] + size[1]) / 4;
    // (its weight is low, as in a thing made to stand: a third of the way up, and spread as a drum of its size has it)
    const m = Math.min(grams, HEAVY), flat = m * (3 * wide * wide + high * high) / 12, round = m * wide * wide / 2;
    body.setAdditionalMassProperties(m, { x: 0, y: high * (k ? 0.25 : 0.08), z: 0 }, { x: flat, y: round, z: flat }, { x: 0, y: 0, z: 0, w: 1 }, true);
    all.set(b.id, { b, body, m, a, x: b.x, y: b.y });
  }
  held = all.get(id); if (!held) { world.free(); return null; }
  want = { x: held.x, y: held.y, turn: held.a }; held.body.setEnabledRotations(false, true, false, true);
  /** it is carried, not dragged: the floor does not hold it back */
  const slides = (/** @type {boolean} */ on) => { for (let i = 0; i < held.body.numColliders(); ++i) { const c = held.body.collider(i); c.setFriction(on ? 0 : 0.45); c.setFrictionCombineRule(on ? R.CoefficientCombineRule.Min : R.CoefficientCombineRule.Average); } };
  slides(true);
  /** the belts are in the way of all but what they go round: laid again wherever their ends have got to */
  const belts = () => {
    for (const c of belted) world.removeCollider(c, false); belted = [];
    for (const t of ties) {
      const [a, b] = t.ends.map((/** @type {string} */ e) => { const o = all.get(e), p = o.body.translation(); return { ...o.b, x: p.x, y: p.z, turn: facing(o.body.rotation()) * 180 / Math.PI }; });
      for (const f of t.line(a, b).solids) { const [p, q] = f.p, long = Math.hypot(p[0] - q[0], p[1] - q[1]); if (long < 0.1) continue; belted.push(world.createCollider(R.ColliderDesc.cuboid(long / 2, (f.hi - f.lo) / 2, f.r).setTranslation((p[0] + q[0]) / 2, (f.lo + f.hi) / 2, (p[1] + q[1]) / 2).setRotation(about(Math.atan2(q[1] - p[1], q[0] - p[0]))).setCollisionGroups(0x00020001))); }
      for (const e of t.ends) { const o = all.get(e); if (!o.tied) { o.tied = true; for (let i = 0; i < o.body.numColliders(); ++i) o.body.collider(i).setCollisionGroups(0x0001FFFD); } }
    }
  };
  if (ties.length) belts();
  const once = () => {
    if (held) {
      const p = held.body.translation(), dx = want.x - p.x, dy = want.y - p.z, l = Math.hypot(dx, dy), v = l * 18 > FAST ? FAST / l : 18; // (as fast as a hand, and no faster)
      let a = want.turn - facing(held.body.rotation()); a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
      const was = held.body.linvel(), push = 60 * STEP, next = { x: was.x + (dx * v - was.x) * push, y: Math.min(was.y, 0), z: was.z + (dy * v - was.z) * push };
      held.body.setLinvel(next, true); held.body.setAngvel({ x: 0, y: -clamp(a * 14, -9, 9), z: 0 }, true);
    }
    if (ties.length) belts(); world.step();
  };
  const moving = () => { let most = 0; for (const o of all.values()) { if (o.body.isFixed() || o.body.isSleeping()) continue; const v = o.body.linvel(), w = o.body.angvel(); most = Math.max(most, Math.hypot(v.x, v.y, v.z), Math.hypot(w.x, w.y, w.z) * 8); } return most > 0.8; };
  const near = () => { if (!held) return false; const p = held.body.translation(); let a = want.turn - facing(held.body.rotation()); a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI; return Math.hypot(want.x - p.x, want.y - p.z) < 0.06 && Math.abs(a) < 0.004; };
  // Reserve the feet of grounded bodies first. A flat landing on
  // another thing can look perfectly upright to Rapier.
  const landing = () => {
    const here = /** @type {any[]} */ ([]), result = new Map();
    const order = [...all.values()].map(o => {
      const p = o.body.translation(), q = o.body.rotation(), b = o.b;
      const raised = p.y > 0.5 || upright(q) < 0.99995;
      const turns = b.id[0] === 'g' && T.at(s, +b.id.slice(1)).kind !== 'tape';
      const angle = Math.round(facing(q) * 180 / Math.PI);
      const turn = turns && upright(q) >= 0.5 ? (angle + 360) % 360 : b.turn;
      const moved = o.went || turn !== b.turn || Math.hypot(p.x - b.x, p.z - b.y) >= 0.08;
      const x = moved ? r1(p.x) : b.x, y = moved ? r1(p.z) : b.y;
      const rank = o.body.isFixed() ? 0 : raised ? 3 : moved ? 2 : 1;
      return { b: { ...b, x, y, turn }, rank, raised };
    });
    for (const { b, raised } of order.sort((a, b) => a.rank - b.rank)) {
      const [x, y] = T.near(b, here, ties, 0);
      const land = { ...b, x, y, raised, shifted: b.x !== x || b.y !== y };
      here.push(land);
      result.set(b.id, land);
    }
    return result;
  };
  const grip = {
    to(/** @type {number} */ x, /** @type {number} */ y) { want.x = x; want.y = y; rest = 0; }, turn(/** @type {number} */ d) { want.turn = d * Math.PI / 180; rest = 0; },
    let_go() { if (held) { slides(false); held.body.setEnabledRotations(true, true, true, true); held.body.setLinvel({ x: 0, y: 0, z: 0 }, true); held.body.setAngvel({ x: 0, y: 0, z: 0 }, true); } held = null; rest = 0; },
    step(/** @type {number} */ dt) {
      if (home >= 0) { home = Math.min(1, home + dt / UP); return home < 1; }
      if (rest > 0.12 && (!held || near() || rest > 0.6)) {
        if (held) return false;
        const feet = landing();
        let moves = false;
        for (const [e, o] of all) {
          o.land = feet.get(e);
          if (o.land.raised || o.land.shifted) moves = true;
        }
        home = moves ? 0 : 1;
        return moves;
      }
      spare = Math.min(spare + dt, MOST * STEP); while (spare >= STEP - 1e-9) { spare -= STEP; once(); rest = moving() ? 0 : rest + STEP; }
      return true;
    },
    places() {
      // A keyboard shove may time out before the last physics step.
      const feet = home < 0 ? landing() : null;
      const things = [], mics = [];
      for (const [e, o] of all) {
        const { x, y, turn: d } = feet ? feet.get(e) : o.land;
        if (!o.went && x === o.x && y === o.y && d === o.b.turn) continue;
        o.went = true;
        if (e[0] === 'g') things.push([+e.slice(1), x, y, (d + 360) % 360]); else mics.push([+e.slice(1), x, y]);
      }
      return { things, mics };
    },
    pose(/** @type {string} */ e) {
      const o = all.get(e); if (!o) return null; const p = o.body.translation(), r = o.body.rotation(); let q = [r.x, r.y, r.z, r.w], z = Math.max(0, p.y - 0.02);
      if (home > 0) { // stood up again
        // Clear the edge before lowering a thing off its perch.
        const across = o.land.shifted ? Math.min(1, home * 1.7) : home;
        const down = o.land.shifted ? Math.max(0, (home * 1.7 - 1) / 0.7) : home;
        const f = across * across * (3 - 2 * across);
        const u = about(o.land.turn * Math.PI / 180);
        const sign = u.y * r.y + u.w * r.w < 0 ? -1 : 1;
        const m = [r.x * (1 - f), r.y * (1 - f) + sign * u.y * f,
          r.z * (1 - f), r.w * (1 - f) + sign * u.w * f];
        const l = Math.hypot(...m) || 1;
        q = m.map(v => v / l);
        p.x += (o.land.x - p.x) * f;
        p.z += (o.land.y - p.z) * f;
        z *= 1 - down * down * (3 - 2 * down);
      }
      return { x: p.x, y: p.z, z, q };
    },
    end() { world.free(); },
  };
  return grip;
}
/** @param {any} T @param {any} s @param {any[]} loop @param {string} id @param {number} x @param {number} y @param {number} [turn] */
const push = (T, s, loop, id, x, y, turn) => {
  const g = make(T, s, loop, id); if (!g) return null; g.to(x, y); if (turn != null) g.turn(turn);
  for (let i = 0; i < 90 && g.step(STEP); ++i); g.let_go(); for (let i = 0; i < 240 && g.step(STEP); ++i);
  const is = g.places(); g.end(); return is;
};
root.S88TableHands = { load, ready: () => !!R, make, push };
})();
