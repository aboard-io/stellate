// WHAT HAPPENS IN THE YARD (docs/YARD.md): its things as solid bodies in Rapier (ui/lib/rapier), 120 steps to a beat of its own, so the
// same start gives the same notes however fast it is played. Nothing here says how a thing moves: the engine is told what is there
// and what holds it (a joint, a spring, an axle), and says what has touched what. A second is two beats: the speed it goes at at 120.
//   W.ready()              a promise: the engine is there (1.65 MB, fetched the first time). W.on: it is
//   W.make(state)          a world. .step(); .out: what has sounded, [{ b: when, in beats, id, d: step of the scale, v: 1 to 127, len, low, x, y }]
//                          .change(state) while it runs, .hold(id, x, y), .drop(id), .strum(id, power), .poses(), .still(), .free()
//   W.tape(state, beats)   what sounds in the first so many beats from the start, kept while the state stays
//   W.warm(state, beats, then)   the same, got ready a little at a time
//   W.notes(state, e, events, len)  those as a pattern of a track has them (e: S88SeqKit.env)
//   W.value(state, key, b) a setting with its LFO, at beat b
// Defines window.S88YardWorld.
(function (/** @type {any} */ root) {
'use strict';
const Y = root.S88Yard, K = root.S88SeqKit; if (!Y) return; const { KINDS, FIELDS, WORLD } = Y, STEPS = 120, DT = 1 / 240, WIDE = Y.WIDE / 10, HIGH = Y.HIGH / 10, QUIET = 0.5, APART = 10, LOOSE = 12, TOGETHER = 6, SOFT = 0.4, HARD_BLOW = 13, USUAL_BLOW = 9, AGAIN = 180;
/** @type {any} */ let R = null; /** @type {Promise<boolean> | null} */ let coming = null;
// (it is a module and it waits for its own WebAssembly: a page with none of these things asks for nothing)
const ready = () => coming || (coming = import(root.location?.href ? new URL('lib/rapier/rapier.js', root.location.href).href : '../../lib/rapier/rapier.js') // (with no page, from beside this file)
  .then((/** @type {any} */ m) => m.init().then(() => { R = m; W.on = true; return true; })).catch((/** @type {any} */ e) => { coming = null; throw e; }));
// what meets what
const LAND = 1, BALL = 2, BOB = 4, FLY = 8, HARD = 16, HEAD = 32, SCENT = 64, NEEDLE = 128, MARK = 256, meets = (/** @type {number} */ is, /** @type {number} */ what) => (is << 16) | what;
const { hash } = K, clamp = K.clamp, near = (/** @type {number} */ v, /** @type {number} */ s) => Math.round(v / s) * s;
/** where an LFO is, -1 to 1: the song's shapes, and the two that are chance by a number of their own */
const wave = (/** @type {any} */ l, /** @type {number} */ b, /** @type {number} */ seed) => { const c = b / l.rate, n = Math.floor(c), p = c - n, r = (/** @type {number} */ k) => hash(seed, l.shape, k) * 2 - 1; return l.shape === 6 ? r(n) : l.shape === 7 ? r(n) + (r(n + 1) - r(n)) * p * p * (3 - 2 * p) : root.S88.lfoShapeAt(l.shape, p || 1e-4, {}); };
const swung = (/** @type {any} */ s, /** @type {string} */ k, /** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ b) => { const l = s.lfos.find((/** @type {any} */ q) => q.to === k); return l ? clamp(v + wave(l, b, s.seed) * l.depth / 100 * (hi - lo) / 2, lo, hi) : v; };
const value = (/** @type {any} */ s, /** @type {string} */ k, /** @type {number} */ b) => { if (WORLD[k]) return swung(s, k, s[k], WORLD[k][0], WORLD[k][1], b); const [id, f] = k.split('.'), t = s.things.find((/** @type {any} */ q) => q.id === +id); return t && FIELDS[f] ? swung(s, k, t[f], FIELDS[f][0], FIELDS[f][1], b) : 0; };
/** the steps of a turn that a planet sounds: as evenly as they go, the first one always */
const marks = (/** @type {number} */ hits, /** @type {number} */ steps) => { const out = []; for (let i = 0; i < steps; ++i) if ((i * hits) % steps < hits) out.push(i); return out; };
const turned = (/** @type {number} */ a) => ({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) }), angle = (/** @type {any} */ q) => 2 * Math.atan2(q.z, q.w);

/** @param {any} first */
const make = first => {
  let s = first, n = 0, loose = 0; const w = new R.World({ x: 0, y: -9.81, z: 0 }), queue = new R.EventQueue(true); w.timestep = DT; w.numSolverIterations = 8;
  /** what a collider is a part of: { q, part } @type {Map<number, any>} */ const parts = new Map();
  /** the things that are there: { t, body, ... } @type {Map<string, any>} */ const all = new Map();
  /** @type {any[]} */ const out = []; /** @type {string[]} */ let leave = []; /** @type {any[]} */ let come = []; /** @type {any} */ let hand = null;
  const val = (/** @type {any} */ t, /** @type {string} */ f) => (s.lfos.length ? swung(s, t.id + '.' + f, t[f], FIELDS[f][0], FIELDS[f][1], n / STEPS) : t[f]), own = (/** @type {string} */ k) => (s.lfos.length ? value(s, k, n / STEPS) : s[k]);
  const put = (/** @type {any} */ q, /** @type {string} */ part, /** @type {any} */ body, /** @type {any} */ desc, /** @type {number} */ groups, /** @type {any} */ more = {}) => { desc.setCollisionGroups(groups).setFriction(0); if (more.sensor) desc.setSensor(true).setActiveCollisionTypes(R.ActiveCollisionTypes.ALL); if (more.tells) desc.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS); const c = w.createCollider(desc, body); parts.set(c.handle, { q, part }); return c; };
  /** how much a ball gives back when it lands is the ball's own: everything else gives back all */
  const springy = (/** @type {any} */ d) => d.setRestitution(own('bounce') / 100).setRestitutionCombineRule(R.CoefficientCombineRule.Multiply);
  const flat = () => R.RigidBodyDesc.dynamic().enabledTranslations(true, true, false).lockRotations().setCanSleep(false).setLinearDamping(own('air') / 60), axle = (/** @type {number} */ x, /** @type {number} */ y) => w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, 0));
  const land = { t: { id: 0, kind: 'land' }, key: 'land' }; { const g = w.createRigidBody(R.RigidBodyDesc.fixed()), side = (/** @type {string} */ part, /** @type {number[]} */ [x, y, a, b]) => put(land, part, g, R.ColliderDesc.cuboid(a, b, 3).setTranslation(x, y, 0).setRestitution(1), meets(LAND, BALL | BOB | FLY | HEAD)); side('floor', [WIDE / 2, -1, WIDE, 1]); side('wall', [WIDE / 2, HIGH + 1, WIDE, 1]); side('wall', [-1, HIGH / 2, 1, HIGH * 2]); side('wall', [WIDE + 1, HIGH / 2, 1, HIGH * 2]); }

  // ---------------------------------------------------------------- what each kind is made of
  const round = (/** @type {any} */ q, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ vx, /** @type {number} */ vy) => { q.body = w.createRigidBody(flat().setTranslation(clamp(x, 0.3, WIDE - 0.3), clamp(y, 0.3, HIGH - 0.3), 0).setLinvel(vx, vy, 0).setCcdEnabled(true)); put(q, 'ball', q.body, springy(R.ColliderDesc.ball(q.r)), meets(BALL, LAND | BALL | BOB | HARD | HEAD), { tells: true }); q.falls = true; };
  const BUILD = /** @type {Record<string, (q: any, was: any) => void>} */ ({
    ball: (q, was) => { const { t } = q; q.r = 0.28; round(q, was ? was.x : val(t, 'x') / 10, was ? was.y : val(t, 'y') / 10, was ? was.vx : val(t, 'vx') / 10, was ? was.vy : val(t, 'vy') / 10); q.again = n; },
    // a bob on a rod: an axle and a joint. It sounds where it hangs when it is at rest
    swing: (q, was) => { const { t } = q, x = val(t, 'x') / 10, y = val(t, 'y') / 10, long = q.long = Math.max(0.5, Math.min(val(t, 'long') / 10, y - 0.45)), a = was ? was.a : t.lean * Math.PI / 180;
      q.axle = axle(x, y); q.at = [x, y]; q.body = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x + long * Math.sin(a), y - long * Math.cos(a), 0).setRotation(turned(a)).setCanSleep(false).setLinearDamping(own('air') / 60)); q.r = 0.34;
      put(q, 'bob', q.body, springy(R.ColliderDesc.ball(q.r)).setDensity(4), meets(BOB, LAND | BALL | BOB | HARD | HEAD), { tells: true }); put(q, 'needle', q.body, R.ColliderDesc.ball(0.01).setDensity(0), meets(NEEDLE, MARK), { sensor: true, tells: true }); put(q, 'low', q.axle, R.ColliderDesc.cuboid(0.05, 0.4, 1).setTranslation(0, -long, 0), meets(MARK, NEEDLE), { sensor: true });
      w.createImpulseJoint(R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: long, z: 0 }, { x: 0, y: 0, z: 1 }), q.axle, q.body, true); if (was) { q.body.setAngvel({ x: 0, y: 0, z: was.w }, true); q.body.setLinvel({ x: was.w * long * Math.cos(a), y: was.w * long * Math.sin(a), z: 0 }, true); } q.falls = true; },
    // a wheel that turns, a planet on its rim, and marks that stand still for it to meet. (The weight is at the axle, or it would turn about the planet)
    planet: (q, was) => { const { t } = q, x = val(t, 'x') / 10, y = val(t, 'y') / 10, wide = q.wide = val(t, 'wide') / 10, steps = Math.round(val(t, 'steps')), hits = Math.min(steps, Math.round(val(t, 'hits'))); q.axle = axle(x, y); q.at = [x, y]; q.r = 0.3; q.steps = steps; q.marks = marks(hits, steps);
      q.body = w.createRigidBody(R.RigidBodyDesc.kinematicVelocityBased().setAdditionalMassProperties(1, { x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }, turned(0)).setTranslation(x, y, 0).setRotation(turned(was ? was.a : 0))); q.count = was ? was.count : 0; spin(q); put(q, 'needle', q.body, R.ColliderDesc.ball(0.01).setTranslation(0, wide, 0), meets(NEEDLE, MARK), { sensor: true, tells: true });
      // (it goes round as a clock does, from the top. A mark begins where the planet should sound, and is deeper than a step at its fastest)
      const deep = Math.min(0.115, 2 * Math.PI / steps * 0.6); q.marks.forEach((/** @type {number} */ k) => { const a = -k / steps * 2 * Math.PI - deep / 2; put(q, 'mark', q.axle, R.ColliderDesc.cuboid(wide * deep / 2, 0.15, 0.5).setTranslation(-wide * Math.sin(a), wide * Math.cos(a), 0).setRotation(turned(a)), meets(MARK, NEEDLE), { sensor: true }); }); },
    fly: (q, was) => { const { t } = q, a = (0.12 + 0.76 * hash(s.seed, t.id)) * 2 * Math.PI, f = val(t, 'fast') / 10; q.r = 0.14; q.body = w.createRigidBody(flat().setTranslation(clamp(was ? was.x : val(t, 'x') / 10, 0.2, WIDE - 0.2), clamp(was ? was.y : val(t, 'y') / 10, 0.2, HIGH - 0.2), 0).setGravityScale(0).setLinearDamping(0).setLinvel(was ? was.vx : f * Math.cos(a), was ? was.vy : f * Math.sin(a), 0)); put(q, 'fly', q.body, R.ColliderDesc.ball(q.r).setRestitution(1), meets(FLY, LAND | HARD | SCENT), { tells: true }); },
    // a head on a stem that springs back
    flower: q => { const { t } = q, x = val(t, 'x') / 10, y = Math.max(0.6, val(t, 'y') / 10); q.axle = axle(x, 0); q.at = [x, y]; q.long = y; q.r = 0.42; q.body = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, 0).setCanSleep(false).setGravityScale(0.1)); put(q, 'head', q.body, R.ColliderDesc.ball(q.r).setRestitution(1).setDensity(0.6), meets(HEAD, LAND | BALL | BOB)); put(q, 'scent', q.body, R.ColliderDesc.ball(0.6).setDensity(0), meets(SCENT, FLY), { sensor: true });
      const j = w.createImpulseJoint(R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: -y, z: 0 }, { x: 0, y: 0, z: 1 }), q.axle, q.body, true); j.configureMotorModel(R.MotorModel.AccelerationBased); j.configureMotorPosition(0, 60, 2); j.setLimits(-1.1, 1.1); },
    stone: q => { const { t } = q, x = val(t, 'x') / 10, y = val(t, 'y') / 10; q.axle = q.body = axle(x, y); q.at = [x, y]; q.r = 0.5; put(q, 'hard', q.axle, R.ColliderDesc.ball(q.r).setRestitution(1), meets(HARD, BALL | BOB | FLY)); },
    string: q => { const { t } = q, x = val(t, 'x') / 10, y = val(t, 'y') / 10; q.axle = q.body = axle(x, y); q.at = [x, y]; q.long = val(t, 'long') / 10; q.axle.setRotation(turned(val(t, 'tilt') * Math.PI / 180), false); put(q, 'hard', q.axle, R.ColliderDesc.cuboid(q.long / 2, 0.07, 1).setRestitution(1), meets(HARD, BALL | BOB | FLY)); },
  });
  const spin = (/** @type {any} */ q) => { q.body.setAngvel({ x: 0, y: 0, z: -4 * Math.PI / val(q.t, 'turn') }, true); };
  const build = (/** @type {any} */ t, /** @type {any} */ was = null, key = String(t.id)) => { const q = /** @type {any} */ ({ t, key, v: [0, 0], last: -APART, rings: -1e9 }); BUILD[t.kind](q, was); all.set(key, q); q.like = like(t); q.v = speedOf(q); return q; };
  const away = (/** @type {string} */ key) => { const q = all.get(key); if (!q) return; for (const b of new Set([q.body, q.axle])) if (b) { for (let i = 0; i < b.numColliders(); ++i) parts.delete(b.collider(i).handle); w.removeRigidBody(b); } all.delete(key); if (hand?.key === key) hand = null; };
  const speedOf = (/** @type {any} */ q) => { const v = q.body.linvel(); return [v.x, v.y]; };
  /** how it goes now, for what is made anew in its place */
  const going = (/** @type {any} */ q) => { const p = q.body.translation(), [vx, vy] = speedOf(q); return { x: p.x, y: p.y, vx, vy, a: angle(q.body.rotation()), w: q.body.angvel().z, count: q.count }; };
  // (what a thing is made of: one of these changed, and it is made anew. The rest is asked for as it goes)
  const MADE = /** @type {Record<string, string[]>} */ ({ ball: [], swing: ['long'], planet: ['wide', 'hits', 'steps'], fly: [], flower: ['y'], stone: [], string: ['long'] }), like = (/** @type {any} */ t) => MADE[t.kind].map(f => near(val(t, f), 1)).join();

  // ---------------------------------------------------------------- what is heard
  const sound = (/** @type {any} */ q, /** @type {number} */ power, more = 0, /** @type {any} */ at = null, hand = false) => {
    if (n - q.last < (q.t.kind === 'planet' ? 2 : APART)) return; q.last = n; const p = at || q.body.translation(), loud = val(q.t, 'loud') / 100 * own('loud') * (0.3 + 0.7 * Math.min(1, power / HARD_BLOW)); q.rings = n; if (loud < 1) return;
    out.push({ b: n / STEPS, id: q.t.id, d: Math.round(val(q.t, 'note')) + more, v: clamp(Math.round(loud), 1, 127), len: own('len') / 100, low: Math.round(own('low')), x: p.x, y: p.y, ...(hand && { hand }), ...(q.t.kind === 'planet' && { grid: true }) });
  };
  const hit = (/** @type {any} */ a, /** @type {any} */ b) => {
    if (b.part === 'fly' || b.part === 'needle' || (b.part === 'ball' || b.part === 'bob') && a.part !== 'ball' && a.part !== 'bob') [a, b] = [b, a]; // (a is what moves)
    if (a.part === 'needle') { if (a.q !== b.q) return; if (b.part === 'low') sound(a.q, Math.hypot(...a.q.v)); else if (b.part === 'mark') met(a.q); return; }
    if (a.part === 'fly') { if (b.part === 'scent' || b.part === 'hard') sound(b.q, USUAL_BLOW); return; }
    // (how hard: what the blow did to how it goes)
    const v = speedOf(a.q), u = b.q.v ? speedOf(b.q) : [0, 0], blow = Math.max(Math.hypot(v[0] - a.q.v[0], v[1] - a.q.v[1]), b.part === 'ball' || b.part === 'bob' ? Math.hypot(u[0] - b.q.v[0], u[1] - b.q.v[1]) : 0) / 1.6; if (blow < QUIET) return;
    if (b.part === 'hard' || b.part === 'head') sound(b.q, blow); else if (b.part === 'ball' || b.part === 'bob') { sound(a.q, blow); sound(b.q, blow); }
    else if (b.part === 'floor' && s.ground !== 'quiet') { const x = a.q.body.translation().x; sound(a.q, blow, s.ground === 'place' ? Math.round(x / WIDE * 14) - Math.round(val(a.q.t, 'note')) : 0); }
  };
  const rim = (/** @type {any} */ q) => { const p = q.body.translation(), a = angle(q.body.rotation()); return { x: p.x - q.wide * Math.sin(a), y: p.y + q.wide * Math.cos(a) }; };
  const met = (/** @type {any} */ q) => { const at = rim(q), i = q.count++, up = (i % Math.round(val(q.t, 'chord'))) * 2, each = Math.round(val(q.t, 'drops')); sound(q, USUAL_BLOW, up, at); if (each && i % each === 0) come.push({ q, at, up, a: angle(q.body.rotation()) }); };

  // ---------------------------------------------------------------- a step
  const tend = () => {
    const g = own('gravity') / 100 * 9.81, x = own('wind') / 100 * 8; w.gravity = { x, y: -g, z: 0 };
    if (s.lfos.length) for (const q of all.values()) {
      if (q.falls) { q.body.setLinearDamping(own('air') / 60); q.body.collider(0).setRestitution(own('bounce') / 100); }
      // (a ball that a planet has let fall has its planet's number and is no thing of the yard: it is never made anew)
      const { t } = q; if (q.born != null || !s.lfos.some((/** @type {any} */ l) => l.to.startsWith(t.id + '.'))) continue;
      if (like(t) !== q.like) { const was = going(q); away(q.key); build(t, was, q.key); continue; }
      if (q.at) { const to = { x: val(t, 'x') / 10, y: t.kind === 'flower' ? 0 : val(t, 'y') / 10, z: 0 }; q.axle.setNextKinematicTranslation(to); if (t.kind === 'planet') { q.body.setTranslation(to, true); spin(q); } if (t.kind === 'string') q.axle.setNextKinematicRotation(turned(val(t, 'tilt') * Math.PI / 180)); q.at = [to.x, t.kind === 'flower' ? q.at[1] : to.y]; }
    }
    for (const [key, q] of all) {
      const { t } = q; if (t.kind === 'fly') { const v = speedOf(q), f = val(t, 'fast') / 10, is = Math.hypot(v[0], v[1]), a = hash(s.seed, t.id, n) * 2 * Math.PI, m = q.body.mass(); if (Math.abs(is - f) > 0.01 * f && hand?.key !== key) q.body.applyImpulse(is < 0.01 ? { x: f * m * Math.cos(a), y: f * m * Math.sin(a), z: 0 } : { x: v[0] / is * (f - is) * m, y: v[1] / is * (f - is) * m, z: 0 }, true); }
      // (dropped again: from where it starts, as it was thrown)
      else if (t.kind === 'ball' && !q.born) { const e = val(t, 'every'); if (e >= 1 && n - q.again >= Math.round(e * STEPS) && hand?.key !== key) { q.again = n; q.body.setTranslation({ x: clamp(val(t, 'x') / 10, 0.3, WIDE - 0.3), y: clamp(val(t, 'y') / 10, 0.3, HIGH - 0.3), z: 0 }, true); q.body.setLinvel({ x: val(t, 'vx') / 10, y: val(t, 'vy') / 10, z: 0 }, true); q.last = n - APART; } }
      else if (q.born != null && n - q.born > 16 * STEPS) leave.push(key);
    }
    // (a hand pulls as a stretched band does. So what it holds still knocks against things, and flies on when it is let go)
    if (hand) { const q = all.get(hand.key); if (q) { const p = q.body.translation(), v = speedOf(q), m = q.body.mass() * DT, k = 900, c = 55; q.body.applyImpulse({ x: (k * (hand.x - p.x) - c * v[0]) * m, y: (k * (hand.y - p.y) - c * v[1]) * m, z: 0 }, true); } }
  };
  const step = () => {
    tend(); for (const q of all.values()) if (q.body.isDynamic()) q.v = speedOf(q);
    w.step(queue); ++n; queue.drainCollisionEvents((/** @type {number} */ a, /** @type {number} */ b, /** @type {boolean} */ on) => { const p = on && parts.get(a), q = on && parts.get(b); if (p && q) hit(p, q); });
    if (come.length) { for (const { q, at, up, a } of come) { const key = 'loose ' + loose++, f = 4 * Math.PI / val(q.t, 'turn') * q.wide * 0.25, d = { t: { id: q.t.id, kind: 'ball', note: q.t.note + up, loud: q.t.loud }, key, r: 0.2, v: [0, 0], last: n - APART, rings: -1e9, born: n }; round(d, at.x, at.y, f * Math.cos(a), f * Math.sin(a)); all.set(key, d); } come = []; const l = [...all.values()].filter(q => q.born != null); for (const q of l.slice(0, Math.max(0, l.length - LOOSE))) leave.push(q.key); }
    if (leave.length) { for (const key of leave) away(key); leave = []; }
  };
  for (const t of s.things) build(t);

  return {
    out, step, get beat() { return n / STEPS; }, get state() { return s; },
    /** the state is another now, and it goes on: what is the same goes on as it was going */
    change(/** @type {any} */ next) {
      const was = s; s = next; /* (what an LFO has let go of goes back to where it is set) */ const freed = new Set(was.lfos.filter((/** @type {any} */ l) => !s.lfos.some((/** @type {any} */ x) => x.to === l.to)).map((/** @type {any} */ l) => l.to.split('.')[0])); const there = new Set(s.things.map((/** @type {any} */ t) => String(t.id))); for (const [key, q] of [...all]) if (q.born == null && !there.has(key)) away(key);
      for (const t of s.things) { const key = String(t.id), q = all.get(key); if (!q || q.t.kind !== t.kind) { away(key); build(t); continue; } const old = q.t, free = freed.has(key); if (!free && Object.keys(t).every(f => t[f] === old[f])) continue; q.t = t; if (like(t) !== q.like || t.kind === 'swing' && t.lean !== old.lean) { const g = going(q); away(key); build(t, t.kind === 'swing' && t.lean !== old.lean ? null : g); continue; }
        if (t.kind === 'fly' && (t.x !== old.x || t.y !== old.y)) q.body.setTranslation({ x: t.x / 10, y: t.y / 10, z: 0 }, true); if (q.at && (free || t.x !== old.x || t.y !== old.y)) { const x = val(t, 'x') / 10, y = val(t, 'y') / 10, dx = x - q.at[0], dy = y - q.at[1], p = q.body.translation(); if (t.kind === 'swing') { const g = going(q); away(key); build(t, g); continue; } q.axle.setTranslation({ x, y: t.kind === 'flower' ? 0 : y, z: 0 }, true); if (q.body !== q.axle) q.body.setTranslation({ x: p.x + dx, y: p.y + dy, z: 0 }, true); q.at = [x, y]; }
        if (t.kind === 'planet') spin(q); if (t.kind === 'string') q.axle.setRotation(turned(val(t, 'tilt') * Math.PI / 180), true); }
      if (was.bounce !== s.bounce || was.air !== s.air || was.lfos !== s.lfos) for (const q of all.values()) if (q.falls) { q.body.setLinearDamping(own('air') / 60); q.body.collider(0).setRestitution(own('bounce') / 100); }
    },
    /** what can be held: { key }, where a hand is in metres */
    hold(/** @type {string} */ key, /** @type {number} */ x, /** @type {number} */ y) { hand = all.has(key) && all.get(key).body.isDynamic() ? { key, x: clamp(x, 0, WIDE), y: clamp(y, 0, HIGH) } : null; return !!hand; }, drop() { hand = null; },
    strum(/** @type {string | number} */ id, power = USUAL_BLOW) { const q = all.get(String(id)); if (q) sound(q, power, 0, q.t.kind === 'planet' ? rim(q) : null, true); },
    /** where everything is, for a picture: metres and radians. since: beats since it was last heard */
    poses: () => [...all.values()].map(q => { const p = q.t.kind === 'planet' ? rim(q) : q.body.translation(), a = angle(q.body.rotation()); return { key: q.key, id: q.t.id, kind: q.born != null ? 'loose' : q.t.kind, t: q.t, x: p.x, y: p.y, a, at: q.at || null, long: q.long, wide: q.wide, r: q.r, v: q.body.isDynamic() ? speedOf(q) : [0, 0], since: (n - q.rings) / STEPS }; }),
    /** nothing moves, and nothing will */
    still: () => !hand && !s.lfos.length && ![...all.values()].some(q => q.t.kind === 'planet' || q.t.kind === 'fly' || q.t.every || q.body.isDynamic() && (Math.hypot(...speedOf(q)) > 0.06 || q.falls && q.t.kind === 'ball' && n - q.last < 240)),
    free() { queue.free(); w.free(); },
  };
};

// ---------------------------------------------------------------- from the start, and kept
/** @type {{ name: string, w: any }[]} */ let kept = []; const QUIETLY = new Set(['near', 'most', 'tempo', 'follow', 'bars', 'track', 'voice', 'stand', 'lock', 'preset', 'tight']);
const taped = (/** @type {any} */ s) => {
  const name = JSON.stringify(Object.entries(s).filter(([k]) => !QUIETLY.has(k))); let is = kept.find(q => q.name === name); if (!is) { is = { name, w: make(s) }; kept.unshift(is); for (const q of kept.splice(3)) q.w.free(); } else if (kept[0] !== is) kept = [is, ...kept.filter(q => q !== is)];
  return is.w;
};
const tape = (/** @type {any} */ s, /** @type {number} */ beats) => { const w = taped(s); while (w.beat < beats) w.step(); return w.out.filter((/** @type {any} */ q) => q.b < beats); };
/** has the tape come so far? If not it is worked out a little at a time, so that nothing waits for it, and THEN is called. Only the last one asked for */
let job = 0; const warm = (/** @type {any} */ s, /** @type {number} */ beats, /** @type {() => void} */ then) => {
  if (taped(s).beat >= beats) return true; const mine = ++job, some = () => { if (mine !== job) return; const w = taped(s), until = root.performance.now() + 6; for (let k = 0; k < 240 && w.beat < beats && root.performance.now() < until; ++k) w.step(); if (w.beat < beats) setTimeout(some, 4); else then(); }; setTimeout(some, 0); return false;
};
/** when a note that falls at b is played: the next place of the grid, when there is one */
const tight = (/** @type {any} */ s, /** @type {number} */ b) => (s.tight ? Math.ceil((b - 0.03) * s.tight) / s.tight : b);
/** what is heard of all that is struck. It is a function that is given the notes in their order, each at q.at, with how long a beat is in ms: the
 * note, or null for one that is left out. A hand's own are always played, as it plays them. Of the others:
 * - A note struck again within AGAIN is the ring of the one before, however long the rattle goes on. A hop that takes 180 ms leaves the ground at
 *   0.9 m/s and rises 4 cm, a seventh of the ball that makes it: nobody sees it leave, and under 1% is left of what it fell with from 5 m.
 *   A planet's own marks are not that: they are where they were put
 * - Of two so close that they sound like a mistake (near), and not together, the second is soft; a third is left out
 * - No more are held at once than it is set to (most) */
const shaper = () => {
  /** @type {number[]} */ let held = []; /** @type {any[]} */ let close = []; const rang = /** @type {Map<number, any>} */ (new Map());
  // (planets come to their marks a step or two late: two of them that close are on one place)
  const together = (/** @type {any} */ a, /** @type {any} */ b, /** @type {number} */ ms) => (b.at - a.at) * ms <= TOGETHER || b.at - a.at <= 0.025 && a.grid && b.grid;
  return (/** @type {any} */ s, /** @type {any} */ q, /** @type {number} */ ms) => {
    const before = rang.get(q.d); rang.set(q.d, q); held = held.filter(end => end > q.at + 1e-6); close = close.filter(x => (q.at - x.at) * ms < s.near);
    if (!q.hand) {
      if (before && (q.at - before.at) * ms < AGAIN && !(q.grid && before.grid && q.id === before.id)) return null;
      if (held.length >= s.most) return null;
    }
    const apart = close.filter(x => !together(x, q, ms)); if (!q.hand && apart.some((x, i) => i && !together(apart[0], x, ms))) return null;
    held.push(q.at + q.len); close.push(q); return q.hand || !apart.length ? q : { ...q, v: Math.max(1, Math.round(q.v * SOFT)) };
  };
};
/** steps of the pattern to a beat @param {any} e @param {any} song */
const perBeat = (e, song) => e.beat * ((song.meter && song.meter.den) || 4) / 4;
/** @param {any} s @param {any} e @param {any[]} events @param {number} len in steps @param {any} song @param {(step: number, key: number) => any} [lock] */
const notes = (s, e, events, len, song, lock) => { const per = perBeat(e, song), bent = new Map(); const keep = shaper(), ms = 60000 / ((s.follow && song.bpm) || s.tempo); /* (on a pattern's steps nothing is nearly together) */ return K.finish(events.filter(q => keep({ ...s, near: 0 }, { ...q, at: tight(s, q.b) }, ms)).map(q => { const at = Math.floor(tight(s, q.b) * per + 0.5), k = K.key(e, q.d, q.low); const to = lock ? lock(at, k) : { n: k }; if (to.x) bent.set(at + '/' + to.n, to.x); return { s: at, l: Math.max(0.25, q.len * per), v: q.v, n: to.n }; }), e, len).map((/** @type {any} */ q) => (bent.has(q.s + '/' + q.n) ? { ...q, x: bent.get(q.s + '/' + q.n) } : q)); };
/** @type {any} */ const W = { on: false, ready, make: (/** @type {any} */ s) => make(s), tape, warm, notes, tight, shaper, perBeat, value, marks, STEPS }; root.S88YardWorld = W;
if (typeof module !== 'undefined' && module.exports) module.exports = W;
})(typeof window !== 'undefined' ? window : globalThis);
