// THE TABLE as a hand feels it (docs/TABLE.md, "Nothing goes through anything"): what is held goes where the finger goes, unless
// something heavier is in the way; what it runs into is shoved by its weight, tips, rocks, and may fall over. The engine's own physics
// does it (wasm/hand.cpp, ui/table/hand.wasm), fetched when the Table is first opened. It is only ever the picture's: when all is still again, what
// lies is stood up, and the places are given back as plain numbers for a command to write down (tabletop.place), whose own rule
// has the last word (ui/table/solid.js). No sound comes from here: what is heard is moved by src/stellate88/table/Bodies.h.
//
//   S88TableHands.load(bytes?) -> a promise, true when it is there. ready() whether it is
//   S88TableHands.make(T, s, loop, id) -> grip, or null    body `id` of the table s taken hold of: 'g3' a thing, 'm0' a microphone.
//                                                          loop: the solids of the song's tape
//     grip.to(x, y) .turn(degrees)     where the hand wants it
//     grip.let_go()                    the hand is away: it all comes to rest by itself
//     grip.step(seconds) -> whether anything still moves. Fixed steps of 1/120 s: the same moves give the same places
//     grip.places() -> { things: [[slot, x, y, turn]], mics: [[k, x, y]] }   what has moved since it was taken hold of
//     grip.pose(id) -> { x, y, z, q: [x, y, z, w] } or null                  for the picture
//     grip.end()
//   S88TableHands.push(T, s, loop, id, x, y, turn) -> places    all of it at once: what a key does
// Centimetres, grams, seconds. y is the table's, z is up; a turn is the picture's, whose y is up. Defines window.S88TableHands.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const STEP = 1 / 120, MOST = 6, FAST = 220, TALL = 400, HEAVY = 20000, UP = 0.22, SKIN = 0.12;
/** @type {any} */ let R = null, /** @type {any} */ coming = null; // (R: what wasm/hand.cpp exports)
const load = (/** @type {any} */ bytes) => coming || (coming = (async () => {
  try {
    const { module, instance } = await WebAssembly.instantiate(bytes || await fetch(new URL('table/hand.wasm', document.baseURI).href).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }), { env: { emscripten_notify_memory_growth() {} }, wasi_snapshot_preview1: { clock_time_get: () => 0, fd_write: () => 0 } });
    void module; R = { ...instance.exports }; R._initialize?.(); return true;
  } catch { coming = null; return false; }
})());
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
/** turned about the upright by a, as the picture turns: from x towards y */
const about = (/** @type {number} */ a) => ({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(a / 2) });
/** which way a body faces, however it leans */
const facing = (/** @type {any} */ q) => Math.atan2(2 * (q.x * q.z - q.w * q.y), 1 - 2 * (q.y * q.y + q.z * q.z));
/** how far it leans: 1 upright, 0 on its side */
const upright = (/** @type {any} */ q) => 1 - 2 * (q.x * q.x + q.z * q.z);
/** one solid of a thing, given to its body: which, where, how low, and its sizes */
const WHICH = ['box', 'cylinder', 'sphere', 'capsule'];
const solid = (/** @type {number} */ n, /** @type {any[]} */ q) => { const l = q.slice(1).map(v => +v || 0); while (l.length < 8) l.push(0); if (q[0] === 'cylinder') l[4] = Math.min(l[4], TALL); else if (q[0] === 'box') l[5] = Math.min(l[5], TALL); R.solid(n, WHICH.indexOf(q[0]), ...(q[0] === 'capsule' ? [l[0], l[1], l[2], l[3], l[4], 0, l[5], 0] : l)); };
/** how a body is by now: { x, y, z (up), q, v: [x, y, z], w: [x, y, z], moves } */
const is = (/** @type {number} */ n) => { const moves = !!R.is(n), [x, y, z, a, b, c, d, vx, vy, vz, wx, wy, wz] = new Float32Array(R.memory.buffer, R.numbers(), 13); return { x, y, z, q: { x: -a, y: -c, z: -b, w: d }, v: [vx, vy, vz], w: [wx, wy, wz], moves }; };

/** @param {any} T S88Tabletop @param {any} s @param {any[]} loop @param {string} id */
function make(T, s, loop, id) {
  if (!R) return null;
  R.begin(); const list = T.bodies(s, loop), ties = T.belts(s);
  const all = new Map(); let held = /** @type {any} */ (null), spare = 0, rest = 0, home = -1, want = { x: 0, y: 0, turn: 0 };
  for (const b of list) {
    const t = b.id[0] === 'g' ? T.at(s, +b.id.slice(1)) : null, k = t && T.kind(t.kind), grams = k ? k.grams : 2600, mine = b.id === id, fixed = grams > HEAVY || (t && t.kind === 'tape' && loop.length > 0), a = b.turn * Math.PI / 180;
    const n = R.thing(b.x, b.y, a, fixed && !mine ? 1 : 0, mine ? 1 : 0);
    let high = 0; for (const f of b.solids) { solid(n, f); if (loop.includes(f)) continue; high = Math.max(high, Math.min(f[3] + (f[0] === 'sphere' || f[0] === 'capsule' ? 2 * f[4] : f[0] === 'cylinder' ? f[5] : f[6]), 60)); }
    const size = k ? k.size : [10, 10], wide = (size[0] + size[1]) / 4;
    // (its weight is low, as in a thing made to stand: a third of the way up, and spread as a drum of its size has it)
    const m = Math.min(grams, HEAVY), flat = m * (3 * wide * wide + high * high) / 12, round = m * wide * wide / 2;
    if (!fixed || mine) R.weighs(n, m, high * (k ? 0.25 : 0.08), flat, round);
    all.set(b.id, { b, n, m, a, x: b.x, y: b.y, fixed: fixed && !mine });
  }
  held = all.get(id); if (!held) { R.end(); return null; }
  want = { x: held.x, y: held.y, turn: held.a }; R.carried(held.n, 1);
  /** the belts are in the way of all but what they go round: laid again wherever their ends have got to */
  const belts = () => {
    R.unbelt();
    for (const t of ties) {
      const [a, b] = t.ends.map((/** @type {string} */ e) => { const o = all.get(e), p = is(o.n); return { ...o.b, x: p.x, y: p.y, turn: facing(p.q) * 180 / Math.PI }; });
      for (const f of t.line(a, b).solids) { const [p, q] = f.p, long = Math.hypot(p[0] - q[0], p[1] - q[1]); if (long >= 0.1) R.belt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, f.lo, long, 2 * f.r, f.hi - f.lo, Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI); }
      for (const e of t.ends) { const o = all.get(e); if (!o.tied) { o.tied = true; R.tied(o.n); } }
    }
  };
  if (ties.length) belts();
  const once = () => {
    if (held) {
      const p = is(held.n), dx = want.x - p.x, dy = want.y - p.y, l = Math.hypot(dx, dy), v = l * 18 > FAST ? FAST / l : 18; // (as fast as a hand, and no faster)
      let a = want.turn - facing(p.q); a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
      const push = 60 * STEP; R.sends(held.n, p.v[0] + (dx * v - p.v[0]) * push, p.v[1] + (dy * v - p.v[1]) * push, Math.min(p.v[2], 0), clamp(a * 14, -9, 9));
    }
    if (ties.length) belts(); R.step(STEP);
  };
  const moving = () => { let most = 0; for (const o of all.values()) { if (o.fixed) continue; const p = is(o.n); if (p.moves) most = Math.max(most, Math.hypot(...p.v), Math.hypot(...p.w) * 8); } return most > 0.8; };
  const near = () => { if (!held) return false; const p = is(held.n); let a = want.turn - facing(p.q); a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI; return Math.hypot(want.x - p.x, want.y - p.y) < 0.06 && Math.abs(a) < 0.004; };
  // Reserve the feet of grounded bodies first. A flat landing on
  // another thing can look perfectly upright by itself.
  const landing = () => {
    const here = /** @type {any[]} */ ([]), result = new Map();
    const order = [...all.values()].map(o => {
      const p = is(o.n), q = p.q, b = o.b;
      const raised = p.z > 0.5 || upright(q) < 0.99995;
      const turns = b.id[0] === 'g' && T.at(s, +b.id.slice(1)).kind !== 'tape';
      const angle = Math.round(facing(q) * 180 / Math.PI);
      const turn = turns && upright(q) >= 0.5 ? (angle + 360) % 360 : b.turn;
      const moved = o.went || turn !== b.turn || Math.hypot(p.x - b.x, p.y - b.y) >= 0.08;
      const x = moved ? r1(p.x) : b.x, y = moved ? r1(p.y) : b.y;
      const rank = o.fixed ? 0 : raised ? 3 : moved ? 2 : 1;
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
    let_go() { if (held) { R.carried(held.n, 0); R.sends(held.n, 0, 0, 0, 0); } held = null; rest = 0; },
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
      const o = all.get(e); if (!o) return null; const p = is(o.n), r = p.q; let q = [r.x, r.y, r.z, r.w], z = Math.max(0, p.z - 0.02);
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
        p.y += (o.land.y - p.y) * f;
        z *= 1 - down * down * (3 - 2 * down);
      }
      return { x: p.x, y: p.y, z, q };
    },
    end() { R.end(); },
  };
  return grip;
}
/** @param {any} T @param {any} s @param {any[]} loop @param {string} id @param {number} x @param {number} y @param {number} [turn] */
const push = (T, s, loop, id, x, y, turn) => {
  const g = make(T, s, loop, id); if (!g) return null; g.to(x, y); if (turn != null) g.turn(turn);
  for (let i = 0; i < 90 && g.step(STEP); ++i); g.let_go(); for (let i = 0; i < 240 && g.step(STEP); ++i);
  const is = g.places(); g.end(); return is;
};
root.S88TableHands = { load, ready: () => !!R, own: () => R, make, push };
})();
