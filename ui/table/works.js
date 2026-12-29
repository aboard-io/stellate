// THE WORKS OF THE MACHINES, drawn: what goes from a wheel on the table to the tool that it moves. Each machine's own look
// (ui/table/things/{axe,tuner,anvil,boot}/look.js) says where these stand and how large they are; here is how they go together.
//
//   the drive   pegs on the lying gear, a lantern pinion that they turn, and a chain from there up to where the work is done
//   the cam     a snail: its follower rides up it, slowly, and at its cliff drops off. That drop is the blow. The snail is made from the
//               way its follower goes, so the roller lies on it, and does not nearly
//   the latch   for one that waits: a hook in the wheel, with a lead on a wire that a knock on the table shakes out
//
// A mechanism is drawn in its own plane, x along and y up, with its axles along z. Defines window.S88Works.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const TAU = Math.PI * 2, LINK = 0.9, SPROCKET = LINK * 8 / TAU, PEGS = 24, PEG = 5.6, LANTERN = 1.4; // cm: a link; a sprocket of eight; the pegs of the gear, and how far out
const RISES = 0.06, TOP = 0.89, CLIFF = 0.955, LOW = 0.985; // of a turn of the cam: where it begins to rise, where it is up, and where it lets go
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), smooth = (/** @type {number} */ u) => u * u * (3 - 2 * u), back = (/** @type {number} */ v) => 0.5 - Math.sin(Math.asin(1 - 2 * clamp(v, 0, 1)) / 3);

/** a flat bar in the plane, from a to b @param {RoomMeshData} m @param {TableVec2} a @param {TableVec2} b @param {number} wide @param {number} z0 @param {number} z1 */
const bar = (m, a, b, wide, z0, z1) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * wide, (b[0] - a[0]) / l * wide];
  /** @type {TableVec2[]} */
  const c = [[a[0] + (n[0] ?? 0), a[1] + (n[1] ?? 0)], [b[0] + (n[0] ?? 0), b[1] + (n[1] ?? 0)], [b[0] - (n[0] ?? 0), b[1] - (n[1] ?? 0)], [a[0] - (n[0] ?? 0), a[1] - (n[1] ?? 0)]];
  /** @param {TableVec3[]} p @param {TableVec3} q */
  const face = (p, q) => { const k = m.v.length / 8; for (const e of p) m.v.push(e[0], e[1], e[2], q[0], q[1], q[2], 0, 0); m.i.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  face(c.map(p => /** @type {TableVec3} */ ([p[0], p[1], z1])), [0, 0, 1]);
  face([...c].reverse().map(p => /** @type {TableVec3} */ ([p[0], p[1], z0])), [0, 0, -1]);
  c.forEach((p, i) => { const q = c[(i + 1) % 4]; if (!q) return; const e0 = q[1] - p[1], e1 = p[0] - q[0], f = Math.hypot(e0, e1) || 1; face([[p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1]], [e0 / f, e1 / f, 0]); });
};
/** a run of chain along x, so many links: every other one is the narrow one @param {number} n @returns {RoomMeshData} */
const strand = n => { /** @type {RoomMeshData} */ const m = { v: [], i: [] }; for (let i = 0; i < n; ++i) { const x = i * LINK, w = i % 2 ? 0.2 : 0.3; for (const s of [-1, 1]) bar(m, [x - 0.14, 0], [x + LINK + 0.14, 0], 0.21, s > 0 ? w - 0.05 : -w - 0.05, s > 0 ? w + 0.05 : -w + 0.05); bar(m, [x - 0.12, 0], [x + 0.12, 0], 0.12, -0.2, 0.2); } return m; };

// ---------------------------------------------------------------- the snail
/** how high its follower is where the cam has turned so far @param {number} c */
const height = c => { c -= Math.floor(c); return c < RISES ? 0 : c < TOP ? smooth((c - RISES) / (TOP - RISES)) : c < CLIFF ? 1 : c < LOW ? 1 - (c - CLIFF) / (LOW - CLIFF) : 0; };
/** a cam: its follower's arm is b long about the joint at 0, 0, at the angle `from` when it is down and `by` further when it is up; centre: where the cam turns; roller: how thick that is @type {Record<string, WorksCamSpec>} */
const CAMS = {
  axe: { b: 2.8, from: Math.PI - 0.97, by: 1.95, at: [-2.2, 3.9], roller: 0.5 },
  boot: { b: 4.4, from: Math.PI / 2, by: -0.5, at: [-2.1, 4.4], roller: 0.6 },
  tuner: { b: 6, from: Math.PI, by: 0.1, at: [-6, 2.2], roller: 0.5 },
};
/** @param {WorksCamSpec} q @param {number} up @returns {TableVec2} */
const rollerAt = (q, up) => { const a = q.from + q.by * up; return [q.b * Math.cos(a), q.b * Math.sin(a)]; };
/** its edge: how far out at each of 360 places about it, as it lies when it has not turned @type {Map<string, Float64Array>} */
const edges = new Map();
/** @param {string} name @returns {Float64Array} */
const edge = name => {
  const cached = edges.get(name); if (cached) return cached; const q = CAMS[name]; if (!q) return new Float64Array(360);
  const N = 2880, far = new Float64Array(360).fill(1e9);
  // (what every place of the roller leaves of it: a round tool cuts it out, as one is cut)
  for (let i = 0; i < N; ++i) { const c = i / N, [x, y] = rollerAt(q, height(c)), px = x - q.at[0], py = y - q.at[1], d = Math.hypot(px, py), a = Math.atan2(py, px) + TAU * c; for (let k = 0; k < 360; ++k) { let e = k / 360 * TAU - a; e -= Math.round(e / TAU) * TAU; const s = d * Math.sin(e); if (Math.abs(e) < 1 && Math.abs(s) < q.roller) far[k] = Math.min(far[k] ?? 1e9, d * Math.cos(e) - Math.sqrt(q.roller * q.roller - s * s)); } }
  edges.set(name, far); return far;
};
/** @param {string} name @param {number} a */
const out = (name, a) => { const l = edge(name), k = ((a / TAU * 360) % 360 + 360) % 360, i = Math.floor(k), li = l[i] ?? 0; return li + ((l[(i + 1) % 360] ?? 0) - li) * (k - i); };
/** where a machine's cam is, of a turn: it creeps up with the arm, and once it has let go it goes on to where it takes hold again. l: seconds until the blow; falls: how many of them it is falling */
const turned = (/** @type {number} */ up, /** @type {number} */ l, /** @type {number} */ falls, /** @type {number} */ whole) => (l >= 0 && l < falls ? TOP + (LOW - TOP) * (falls - l) / falls : l >= 0 && whole > 0 && up <= 0 ? LOW + (1 + RISES - LOW) * clamp((whole - l) / Math.max(0.05, Math.min(0.2, whole * 0.15)), 0, 1) : RISES + (TOP - RISES) * back(up));

/** @param {StandShapeKit} K @param {string} name @returns {RoomMeshData | null} */
const more = (K, name) => {
  const [what, a = '', b = ''] = name.split('_'), n = +a;
  if (what === 'gear') { const r = n * 3.6 / TAU; return K.join([K.gear(n, r, 4.4, 5.3), K.at()], ...(r > PEG + 1 ? Array.from({ length: PEGS }, (_, i) => /** @type {[RoomMeshData, TableMat4]} */ ([K.lathe([[0.2, 5.2], [0.2, 6.3], [0.12, 6.4], [0.001, 6.4]], 10), K.at(Math.cos(i / PEGS * TAU) * PEG, 0, Math.sin(i / PEGS * TAU) * PEG)])) : [])); }
  if (what === 'strand') return strand(n);
  if (what === 'snail') return K.join([K.plate(e => out(a, -e), 0, -0.4, 0.4, 360), K.roll(Math.PI / 2)], [K.join([K.lathe([[0.001, -0.75], [0.8, -0.75], [0.8, 0.75], [0.001, 0.75]], 20), K.roll(Math.PI / 2)])]);
  if (what === 'upright') return K.join([K.gear(n, +b, -0.25, 0.25, 6), K.roll(Math.PI / 2)]);
  return null;
};
/** @param {StandShapeKit} K @returns {Record<string, RoomMeshData>} */
const shapes = K => {
  const rod = (/** @type {number} */ r, /** @type {number} */ z0, /** @type {number} */ z1, n = 14) => K.join([K.lathe([[0.001, z0], [r, z0], [r, z1], [0.001, z1]], n), K.roll(Math.PI / 2)]);
  /** @type {TableVec2[]} */
  const corners4 = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  return {
    lantern: K.join(...[-0.75, 0.75].map(z => /** @type {[RoomMeshData, TableMat4]} */ ([K.lathe([[0.001, -0.1], [1.75, -0.1], [1.75, 0.1], [0.001, 0.1]], 28), K.mul(K.at(0, 0, z), K.roll(Math.PI / 2))])), ...Array.from({ length: 6 }, (_, i) => /** @type {[RoomMeshData, TableMat4]} */ ([rod(0.2, -0.8, 0.8, 8), K.at(Math.cos(i / 6 * TAU) * LANTERN, Math.sin(i / 6 * TAU) * LANTERN, 0)]))),
    sprocket: K.join([K.plate(a => { const f = ((a / TAU * 8) % 1 + 1) % 1; return SPROCKET + (Math.abs(f - 0.5) < 0.25 ? 0.22 : -0.22); }, 0, -0.14, 0.14, 128), K.roll(Math.PI / 2)], [rod(0.55, -0.4, 0.4)], ...[0, 1, 2].map(i => /** @type {[RoomMeshData, TableMat4]} */ ([K.box(0.36, 0.36, 0.5, 0.05), K.mul(K.tip(i / 3 * TAU), K.at(0.6, 0, 0))]))),
    axle: rod(0.3, 0, 1), rod: K.join([K.lathe([[0.001, 0], [0.24, 0], [0.24, 1], [0.001, 1]], 10), K.tip(-Math.PI / 2)]), roller: rod(1, -0.5, 0.5, 24), strap: K.join([K.box(1, 0.9, 0.5, 0.12), K.at(0.5, 0, 0)]),
    worm: K.join([K.tube(Array.from({ length: 73 }, (_, i) => { const a = i / 72 * 4 * TAU; return /** @type {TableVec3} */ ([i / 72 * 3.8 - 1.9, Math.cos(a) * 0.55, Math.sin(a) * 0.55]); }), 0.17, 6)], [K.lathe([[0.001, -2.3], [0.45, -2.3], [0.45, 2.3], [0.001, 2.3]], 16), K.tip(Math.PI / 2)]),
    works: K.join([K.box(3.4, 3.4, 2, 0.35)], ...corners4.map(([x, y]) => /** @type {[RoomMeshData, TableMat4]} */ ([rod(0.2, 0.9, 1.15, 8), K.at(x * 1.3, y * 1.3, 0)]))),
    hook: K.join([K.box(4.2, 0.5, 0.5, 0.12), K.at(-2.1, 0, 0)], [K.box(0.5, 1, 0.5, 0.1), K.at(-4, -0.45, 0)], [rod(0.45, -0.5, 0.5), K.at()], [K.box(1.8, 0.5, 0.5, 0.12), K.at(0.9, 0, 0)]), hooked: K.lathe([[0.001, -0.75], [0.6, -0.45], [0.7, 0], [0.6, 0.45], [0.001, 0.75]], 18),
    wire: K.lathe([[0.05, 0], [0.05, 1]], 6), lead: K.lathe([[0.001, -2.4], [0.7, -2.2], [0.75, -1], [0.35, 0], [0.001, 0]], 18),
  };
};

// ---------------------------------------------------------------- put where they go
/** a run between two places, by one shape that is 1 long @param {StandDrawPen} P @param {string} name @param {string} material @param {string | TableRgb | null} colour @param {TableVec2} a @param {TableVec2} b @param {number} z @param {number} [thick] */
const between = (P, name, material, colour, a, b, z, thick = 1) => P.part(name, material, colour, { x: a[0], y: a[1], z, tip: Math.atan2(b[1] - a[1], b[0] - a[0]), size: [Math.hypot(b[0] - a[0], b[1] - a[1]), thick, thick] });
/** a chain about two sprockets, which have gone round so far @param {StandDrawPen} P @param {TableVec2} a @param {TableVec2} b @param {number} z @param {number} gone */
const chain = (P, a, b, z, gone) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), tip = Math.atan2(dy, dx), n = Math.max(2, Math.round(l / LINK / 4) * 4), ox = dy / l * SPROCKET, oy = -dx / l * SPROCKET, stretch = l / (n * LINK);
  for (const p of [a, b]) P.part('sprocket', 'springSteel', null, { x: p[0], y: p[1], z, tip: gone });
  for (const s of [1, -1]) { let by = (s * gone * SPROCKET) % (2 * LINK); by = by - (by > 0 ? 2 : 0) * LINK; // (it goes on by two links and is the same again; its ends are behind the sprockets)
    P.part('strand_' + n, 'metal', [0.30, 0.29, 0.28], { x: a[0] + ox * s + dx / l * (by + LINK), y: a[1] + oy * s + dy / l * (by + LINK), z, tip, size: [stretch * (1 - LINK / l), 1, 1] }); }
};
/** from the gear on the table up to `to`: the gear, what its pegs turn, and the chain. Gives how far that has gone round. turn: about the post; plane: how far beside it the chain goes up @param {StandDrawPen} P @param {StandThingArg} t @param {TableVec2} to @param {number} [turn] @param {number} [plane] */
const drive = (P, t, to, turn = 0, plane = -PEG + 1.7) => {
  if (!t.rim) return 0;
  const { steps: n, sign, at, teeth } = t.rim, a = teeth + sign * at * TAU / n; P.part('gear_' + n, 'brass', null, { turn: a });
  const gone = PEGS / 6 * a; P.in({ turn }, () => {
    P.in({ y: 7.3, z: -PEG }, () => { P.part('lantern', 'brass', null, { tip: gone }); const low = Math.min(-1.3, plane + PEG - 0.6); P.part('axle', 'springSteel', null, { z: low, size: [1, 1, PEG - 0.7 - low] }); }); chain(P, [0, 7.3], to, plane, gone);
  }); return gone;
};
/** the cam and its follower about a joint: name: which; up: how far the arm is; c: where the cam is. The wheel it stands on, behind it, has r and so many steps of teeth @param {StandDrawPen} P @param {string} name @param {number} up @param {number} c @param {number} z @param {[number, number]} wheel */
const cam = (P, name, up, c, z, wheel) => {
  const q = CAMS[name]; if (!q) return; const [x, y] = rollerAt(q, up), s = z < 0 ? -1 : 1;
  P.in({ x: q.at[0], y: q.at[1], z }, () => { P.part('snail_' + name, 'springSteel', null, { tip: -c * TAU }); P.part(`upright_${wheel[0]}_${wheel[1]}`, 'brass', null, { z: s * 0.85, tip: -c * TAU }); });
  between(P, 'strap', 'metal', 'steel', [0, 0], [x, y], z + (s < 0 ? 0.75 : -0.75), 0.9); P.part('roller', 'brass', null, { x, y, z, size: [q.roller, q.roller, 1.3] });
};
/** the hook of one that waits. at: its joint; free: 0 it holds, 1 it is out @param {StandDrawPen} P @param {TableVec2} at @param {number} z @param {number} free @param {number} secs */
const latch = (P, at, z, free, secs) => { P.in({ x: at[0], y: at[1], z, tip: -0.45 * free }, () => { P.part('hook', 'springSteel'); P.part('hooked', 'enamel', 'blue', { x: 1.8 }); }); const sway = free * 0.5 * Math.sin(secs * 21); P.in({ x: at[0] + 1.8 * Math.cos(0.45 * free), y: at[1] - 1.8 * Math.sin(0.45 * free), z, roll: sway }, () => { P.part('wire', 'springSteel', null, { y: -4, size: [1, 4, 1] }); P.part('lead', 'metal', [0.25, 0.26, 0.28], { y: -4 }); }); };
/** how far out its hook is: shaken out when the blow comes, and back in while it is wound @param {StandThingArg} t @param {number} falls */
const freed = (t, falls) => { const l = t.told[2] ?? -1; return l >= 0 && l < falls ? 1 : clamp((t.told[5] || 0) * 3, 0, 1); };
// ---------------------------------------------------------------- the players' limbs (Player.h: Slide, Sticks, Foot, Bow, Fingers, Picks)
/** a round bar between any two places, by a shape that is 1 high @param {StandDrawPen} P @param {string} name @param {string} material @param {string | TableRgb | null} colour @param {TableVec3} a @param {TableVec3} b @param {number} [thick] */
const beam = (P, name, material, colour, a, b, thick = 1) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1e-3;
  P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-dx, dy) }, () => P.part(name, material, colour, { roll: Math.atan2(dz, Math.hypot(dx, dy)), size: [thick, l, thick] }));
};
/** @param {StandDrawPen} P @param {string} material @param {string | TableRgb | null} colour @param {TableVec3} at @param {number} [r] */
const ball = (P, material, colour, at, r = 1) => P.part('ball', material, colour, { x: at[0], y: at[1], z: at[2], size: [r, r, r] });
/** two bars and the joint between them, from a to b. bend: which way the joint goes out; long: both of them. Farther than that, they are straight. Gives where the joint is @param {StandDrawPen} P @param {TableVec3} a @param {TableVec3} b @param {number} long @param {TableVec3} [bend] @param {number} [thick] @param {string} [material] @returns {TableVec3} */
const limb = (P, a, b, long, bend = /** @type {TableVec3} */ ([0, 1, 0]), thick = 1, material = 'springSteel') => {
  const d0 = b[0] - a[0], d1 = b[1] - a[1], d2 = b[2] - a[2], l = Math.hypot(d0, d1, d2) || 1e-3;
  const u0 = d0 / l, u1 = d1 / l, u2 = d2 / l, k = bend[0] * u0 + bend[1] * u1 + bend[2] * u2;
  const s0 = bend[0] - k * u0, s1 = bend[1] - k * u1, s2 = bend[2] - k * u2, m = Math.hypot(s0, s1, s2) || 1, h = Math.sqrt(Math.max(0, long * long / 4 - l * l / 4));
  /** @type {TableVec3} */
  const e = [a[0] + d0 / 2 + s0 / m * h, a[1] + d1 / 2 + s1 / m * h, a[2] + d2 / 2 + s2 / m * h];
  beam(P, 'pole', material, null, a, e, thick); beam(P, 'pole', material, null, e, b, thick * 0.85); ball(P, 'brass', null, e, 0.75 * thick); return e;
};
/** the i-th number of two bytes that a player tells (Player.h, put), and a place: as the look has it, its height in the middle @param {StandThingArg} t @param {number} i */
const far = (t, i) => (t.more(i) * 256 + t.more(i + 1)) / 64 - 500;
/** @param {StandThingArg} t @param {number} i @returns {TableVec3 | null} */
const place = (t, i) => {
  /** @type {TableVec3} */
  const p = [far(t, i), far(t, i + 4), far(t, i + 2)];
  return t.more(i) || t.more(i + 1) ? p : null;
};
/** seconds until its next stroke, -1 not known, and since the last: told now and then, and counted on between @param {StandThingArg} t @returns {[number, number]} */
const due = t => {
  const l = t.told[2] ?? -1, a = t.told[3] ?? 9;
  const k = /** @type {{ l0?: number, a0?: number, l?: number, a?: number }} */ (t.keep);
  if (t.still || !t.told.length) return [-1, 9];
  if (k.l0 !== l || k.a0 !== a) { k.l0 = l; k.a0 = a; k.l = l; k.a = a; }
  else { k.l = l < 0 ? -1 : Math.max(0, (k.l ?? 0) - t.dt); k.a = (k.a ?? 0) + t.dt; }
  return [k.l ?? -1, k.a ?? 9];
};
/** what they are made of besides @param {StandShapeKit} K @returns {Record<string, RoomMeshData>} */
const player = K => {
  const rod = (/** @type {number} */ r, /** @type {number} */ z0, /** @type {number} */ z1, n = 14) => K.join([K.lathe([[0.001, z0], [r, z0], [r, z1], [0.001, z1]], n), K.roll(Math.PI / 2)]);
  return { pole: K.lathe([[0.001, 0], [0.5, 0], [0.5, 1], [0.001, 1]], 14), ball: K.lathe(Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 12; return /** @type {TableVec2} */ ([Math.max(0.001, Math.cos(a)), Math.sin(a)]); }), 20), pin: rod(0.45, -1, 1),
    disc: K.join([rod(1, -0.5, 0.5, 40)], [rod(0.3, -1.2, 1.2)]), nut: K.join([K.lathe([[0.001, -0.9], [1, -0.9], [1.1, -0.6], [1.1, 0.6], [1, 0.9], [0.001, 0.9]], 6)], ...[1, -1].map(s => /** @type {[RoomMeshData, TableMat4]} */ ([K.box(1.6, 1, 0.4, 0.18), K.at(s * 1.6, 0, 0)]))),
    coil: K.tube(Array.from({ length: 121 }, (_, i) => { const a = i / 120 * 11 * TAU; return /** @type {TableVec3} */ ([Math.cos(a), i / 120, Math.sin(a)]); }), 0.16, 6), block: K.box(1, 1, 1, 0.08) };
};
root.S88Works = { beam, ball, limb, far, place, due, player, CAMS, rollerAt, height, turned, out, more, shapes, between, chain, drive, cam, latch, freed };
})();
