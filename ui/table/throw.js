// THROWN AT THE TABLE (docs/TABLE.md): a brick, a tennis ball, a coin, a mallet and the axe, picked up and thrown at whatever stands there.
// Each is a body of the engine's (src/stellate88/table/Thrown.h), which says what it hits and how, where it is by now (status.tabletop.bodies)
// and, once it lies still, where that is. The song writes that down (room.throw), and from then on it lies there for everyone to run into.
//
//   S88TableThrow.throws(call, T, s, { what, from: [x, y, z], way: [x, y, z] cm a second, spin, one }) -> a promise of where it comes to
//       rest, as the song has it: [slot, x, y, z, q...]; null when it went off the table. call: what asks the engine, and says no without one
//   .aim(T, s, { slot, to }) -> { from, way }: what hits that
//   .roof(T, s, x, y) how high what stands there is
// Centimetres, grams, seconds; x and y the table's, z up. Quaternions are the picture's, whose y is up. Defines window.S88TableThrow.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100, r4 = (/** @type {number} */ v) => Math.round(v * 1e4) / 1e4;
/** @typedef {{ x: number, w: number, h: number, d: number, z: number }} ThrowBox */
/** @typedef {{ solids?: ThrowBox[], ball?: number, disc?: [number, number] }} ThrowShape */
// how large each is about its own middle, for a finger to find it: as Thrown.h has them, and in that order
const box = (/** @type {number} */ x, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ d, z = 0) => ({ x, w, h, d, z });
/** @type {Record<TableThrowKind, ThrowShape>} */
const WHAT = {
  brick: { solids: [box(0, 21.5, 6.5, 10.2)] }, ball: { ball: 3.3 }, coin: { disc: [1.25, 0.2] },
  mallet: { solids: [box(-6, 26, 1.5, 1.5), box(8.5, 6.4, 5.8, 10.5)] }, axe: { solids: [box(-7, 46, 2.2, 3), box(18, 7.6, 2.6, 11.6, 0.3), box(18, 12.4, 0.5, 2.4, 7.3)] },
  shot: { ball: 3.3 },
};
const KINDS = /** @type {TableThrowKind[]} */ (Object.keys(WHAT));
const about = (/** @type {number} */ a) => ({ x: 0, y: Math.sin(-a / 2), z: 0, w: Math.cos(a / 2) });
const times = (/** @type {TableQuat} */ a, /** @type {TableQuat} */ b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
/** @param {TableQuat} q @param {TableVec3} v @returns {TableVec3} */
const spun = (q, v) => { const p = times(times(q, { w: 0, x: v[0], y: v[1], z: v[2] }), { w: q.w, x: -q.x, y: -q.y, z: -q.z }); return [p.x, p.y, p.z]; };
/** a way to lie, from the picture's to the engine's, and the other way round @param {TableQuat} q @returns {TableQuat} */
const turned = q => ({ x: -q.x, y: -q.z, z: -q.y, w: q.w });
/** how it is held: a brick along the table, an axe with its edge down @param {string} what @returns {TableQuat} */
const poseOf = what => (what === 'axe' ? { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 } : { x: 0, y: 0, z: 0, w: 1 });
/** its corners, about its middle @param {ThrowShape} k @returns {TableVec3[]} */
const corners = k => {
  if (k.ball) return [[0, 0, 0]];
  const disc = k.disc;
  if (disc) return Array.from({ length: 12 }, (_, i) => /** @type {TableVec3} */ ([Math.cos(i * Math.PI / 6) * disc[0], (i % 2 ? 1 : -1) * disc[1] / 2, Math.sin(i * Math.PI / 6) * disc[0]]));
  return (k.solids || []).flatMap(q => [-1, 1].flatMap(a => [-1, 1].flatMap(b => [-1, 1].map(c => /** @type {TableVec3} */ ([q.x + a * q.w / 2, b * q.h / 2, q.z + c * q.d / 2])))));
};
/** @param {S88TabletopApi} T @param {TableState} s @param {number} x @param {number} y */
const roofOf = (T, s, x, y) => {
  let top = 0; for (const b of T.bodies(s)) for (const f of root.S88TableSolid.flats(b)) { if (f.hi <= top || Math.hypot(x - f.x, y - f.y) > f.far) continue; const p = f.p; let in_ = true;
    if (p.length > 2) for (let i = 0; i < p.length; ++i) { const a = p[i], c = p[(i + 1) % p.length]; if (a && c && (c[0] - a[0]) * (y - a[1]) - (c[1] - a[1]) * (x - a[0]) < 0) { in_ = false; break; } } if (in_) top = f.hi; }
  return top;
};

/** throws it, and waits until it lies @param {(cmd: string, ...args: unknown[]) => Promise<unknown>} call @param {S88TabletopApi} T @param {TableState} s @param {{ what: string, from: TableVec3, way: TableVec3, spin?: number, one?: number }} o @returns {Promise<number[] | null>} */
async function throws(call, T, s, o) {
  const [vx, vy, vz] = o.way, u = Math.hypot(vx, vy) || 1, l = Math.hypot(vx, vy, vz), n = o.spin ?? (o.what === 'ball' || o.what === 'shot' || o.what === 'axe' ? 0 : l / 120), prev = o.one != null ? s.thrown?.[o.one] : undefined, was = prev ? placed(T, s, prev)?.q : null, q = turned(was || poseOf(o.what));
  const it = await call('tabletopThrow', KINDS.indexOf(/** @type {TableThrowKind} */ (o.what)), o.from, o.way, [-vy / u * n, vx / u * n, 0], [q.x, q.y, q.z, q.w], o.one ?? -1); if (!it) return null;
  for (let k = 0; k < 200; ++k) {
    const at = /** @type {number[] | null | undefined} */ (await call('tabletopLies', it)); if (!at) { await new Promise(r => setTimeout(r, 60)); continue; } if (!at.length) return null;
    const [on = -1, x = 0, y = 0, z = 0, qx = 0, qy = 0, qz = 0, qw = 1] = at, t = on >= 0 ? T.at(s, on) : null, a = t ? t.turn * Math.PI / 180 : 0, dx = x - (t ? t.x : 0), dy = y - (t ? t.y : 0), p = times(about(-a), turned({ x: qx, y: qy, z: qz, w: qw }));
    return [t ? on : -1, r2(dx * Math.cos(a) + dy * Math.sin(a)), r2(dy * Math.cos(a) - dx * Math.sin(a)), r2(z), r4(p.x), r4(p.y), r4(p.z), r4(p.w)];
  }
  return null;
}
/** where to throw it from, and how, to hit a thing or a place: from the side one looks from, over what is in the way @param {S88TabletopApi} T @param {TableState} s @param {{ what?: string, slot?: number | null, to?: TableVec2 }} o @returns {ThrowAimResult} */
const aim = (T, s, o) => {
  const status = /** @type {TableStatus | null | undefined} */ (root.S88?.status?.tabletop);
  const t = o.slot != null ? T.onCastors(T.at(s, o.slot), status) : null, grand = !!t && !o.to && t.kind === 'piano', keys = grand && (o.what === 'brick' || o.what === 'coin'); let [x, y] = o.to || [t ? t.x : 0, t ? t.y : 0];
  // The open piano's centre is under its 7 m crosshead. Drop onto the
  // front half of the keybed, clear of the tall bank of vertical wires.
  if (t?.kind === 'open-piano' && !o.to) {
    const a = t.turn * Math.PI / 180;
    x -= 40 * Math.sin(a);
    y += 40 * Math.cos(a);
    return { from: [x, y, roofOf(T, s, x, y) + 40], way: [0, 0, -10] };
  }
  // A tipped box's highest corner can be a metre from its centreline.
  // Strike the column just under the clamp, or the side of a drum.
  const holder = t && !o.to && o.what === 'brick' ? T.kind(t.kind).holder : undefined;
  if (holder && t) {
    const [u, v, h] = holder.target, a = t.turn * Math.PI / 180;
    x += u * Math.cos(a) - v * Math.sin(a);
    y += u * Math.sin(a) + v * Math.cos(a);
    // Short cradles give the throw less leverage.
    const speed = holder.type === 'lap' || h < 50 ? 1400 : 900, fall = 490 * (100 / speed) ** 2;
    return { from: [x, y + 100, h + fall], way: [0, -speed, 0] };
  }
  if (grand && t) { const a = t.turn * Math.PI / 180, p = keys ? -127 : -48, q = keys ? 6 : -4; x += p * Math.cos(a) - q * Math.sin(a); y += p * Math.sin(a) + q * Math.cos(a); } // (what is flat onto its keys, the rest at its strings)
  const z = grand ? (keys ? 78 : 92) : roofOf(T, s, x, y), secs = keys ? 0.3 : grand ? 0.2 : 0.36;
  /** @type {TableVec3} */
  const from = [x, y, z + (keys ? 40 : grand ? 42 : 62)];
  // Drop flat onto a cabinet. A long sideways throw skips off its top.
  if (!o.to && o.what === 'brick' && (t?.kind === 'desk' || t?.kind === 'machine'))
    return { from, way: [0, 0, -10] };
  // (under its lid, from the side that opens)
  if (grand && t && !keys) { const a = t.turn * Math.PI / 180; from[0] -= Math.sin(a) * 72; from[1] += Math.cos(a) * 72; } else if (!keys) { from[0] += 20; from[1] += 62; } return { from, way: [(x - from[0]) / secs, (y - from[1]) / secs, (z - from[2]) / secs + 490 * secs] };
};

/** Pick up a brick where it is now, even after a forearm has swept it away.
 * @param {S88TabletopApi} T @param {TableState} s @param {TableThrown} q @returns {ThrowPlaced | null} */
const placed = (T, s, q) => {
  const i = s.thrown ? s.thrown.indexOf(q) : -1;
  const status = /** @type {TableStatus | null | undefined} */ (root.S88?.status?.tabletop);
  const row = i >= 0 ? status?.bodies?.find(b => {
    const k = b[2];
    return b[1] === -2 - i && k != null && KINDS[k] === q[0];
  }) : undefined;
  if (!row) return T.lying(s, q);
  return { x: row[3] ?? 0, y: row[5] ?? 0, z: row[4] ?? 0,
    q: turned({ x: row[6] ?? 0, y: row[7] ?? 0, z: row[8] ?? 0, w: row[9] ?? 1 }) };
};

root.S88TableThrow = Object.assign(root.S88TableThrow || {}, { KINDS, placed, throws, aim, roof: roofOf, turned, corners: (/** @type {string} */ w) => { const shape = WHAT[/** @type {TableThrowKind} */ (w)]; return shape ? corners(shape) : []; }, spun, poseOf });
})();
