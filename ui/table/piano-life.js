// WHAT BECOMES OF THE PIANO, drawn (src/stellate88/table/PianoLife.h): the paper that it plays, and what is worn, broken or gone. How the
// piano itself looks is ui/table/things/piano/look.js, which hands its picture over to stand(), and is asked here for every measure.
//
//   stand(look, P, t)       draws it on the legs it has; look.body(P, t, life) draws the rest of it, and asks life.key(k) how a key's parts are
//   more(K, name, given)    a shape: one of these here, or a part of one of the look's own without what is gone. given(name): that one whole
//   level(slot, up)         up() of a piano that hangs over: a place on the piano, not in the room
//   paper(up)               where on its paper a finger is: { is: 'roll', at, key, across }, or null
// Defines window.S88PianoLife.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), LOW = 21, KEYS = 88, WORN = KEYS + 12 + 3 + 11, WORSE = WORN + KEYS, KEY_GONE = WORSE + 2 * KEYS, ENDS = KEY_GONE + 11, WHIPS = 4, POINTS = 7, SAID = 4 + POINTS * 6; // (as the engine tells them: PreparedPiano::more)
/** @type {TableVec2[]} */
const FEET = [[-114, -67.4], [-114, 67.4], [99, -26]];
const LEG = 62;
/** @type {Record<number, TableVec3 | null>} */
const lean = {};
/** the paper: its middle [along, high], how it leans, how far apart its holes are (nine to an inch, as on any roll of eighty-eight notes), how wide it is, how far it goes from the bar to a spool, and how thick a spool is empty and full @type {TableVec2} */
const DESK = [-97.6, 101.4];
const TIP = 1, APART = 0.2822, WIDE = 28.6, SIDE = WIDE / 2, over = (/** @type {number} */ k) => (k > 1 ? (k - LOW - (KEYS - 1) / 2) * APART : k ? -13.5 : 13.5), HALF = 6.4, CORE = 1.1, FULL = 2.6;
/** a spool with so much paper on it, of so long a roll: how thick it is, and how far round it has gone to get it @param {number} much @param {number} all @returns {TableVec2} */
const wound = (much, all) => { const k = (FULL * FULL - CORE * CORE) / Math.max(1, all), r = Math.sqrt(CORE * CORE + k * clamp(much, 0, all)); return [r, 2 / k * (r - CORE)]; };
/** @type {TableRgb} */
const PAPER = [0.80, 0.71, 0.52];

// ---------------------------------------------------------------- shapes
// A seam triangle belongs to one side, even when only one corner crosses it.
/** @param {RoomMeshData} m @param {(x: number, y: number, z: number) => boolean} keep @param {boolean} [anyCorner] @returns {RoomMeshData | null} */
function part(m, keep, anyCorner = false) {
  /** @type {number[]} */
  const v = [];
  /** @type {number[]} */
  const i = [];
  /** @type {Map<number, number>} */
  const to = new Map();
  const at = (/** @type {number} */ n) => {
    let idx = to.get(n);
    if (idx === undefined) {
      idx = v.length / 8;
      to.set(n, idx);
      v.push(...m.v.slice(n * 8, n * 8 + 8));
    }
    return idx;
  };
  const inside = (/** @type {number} */ n) => keep(m.v[n * 8] ?? 0, m.v[n * 8 + 1] ?? 0, m.v[n * 8 + 2] ?? 0);
  for (let k = 0; k < m.i.length; k += 3) {
    const face = [m.i[k] ?? 0, m.i[k + 1] ?? 0, m.i[k + 2] ?? 0];
    if (anyCorner ? face.some(inside) : face.every(inside)) i.push(...face.map(at));
  }
  return i.length ? { v, i } : null;
}
/** @param {number} x @param {number} y @param {number} z */
const isLeg = (x, y, z) => { if (y > LEG + 0.6) return -1; return FEET.findIndex(f => Math.hypot(x - f[0], z - f[1]) < 11); };
/** a shape that is so many tubes alike, one after the other: some of them @param {RoomMeshData} m @param {number} many @param {number[]} which @returns {RoomMeshData | null} */
const some = (m, many, which) => {
  const a = m.v.length / many, b = m.i.length / many;
  /** @type {number[]} */
  const v = [];
  /** @type {number[]} */
  const i = [];
  which.forEach((n, k) => { for (let q = 0; q < a; ++q) v.push(m.v[n * a + q] ?? 0); for (let q = 0; q < b; ++q) i.push((m.i[n * b + q] ?? 0) + (k - n) * a / 8); });
  return which.length ? { v, i } : null;
};
/** a loose end so many centimetres long: it lies along where it was, comes up, and curls the more the nearer its end @param {StandShapeKit} K @param {number} long @returns {RoomMeshData} */
const curl = (K, long) => { const n = Math.round(30 + long * 1.6); return K.tube(Array.from({ length: n }, (_, i) => { const u = i / (n - 1), a = u * long * 0.62, r = 1.3 * u * u; return /** @type {TableVec3} */ ([u * long * 0.94, 0.7 + 1.7 * Math.sin(u * 2.6) + r * (1 + Math.sin(a)), u * u * (3 + long * 0.07) + r * Math.cos(a)]); }), 0.075, 5); };
/** the loose ends of a string that has just gone, as the engine has them (Whip.h): each a chain of points from its own pin, a smooth line through them @param {StandThingArg} t @param {TableLookSpec} look */
const ends = (t, look) => {
  /** @type {Array<{ i: number, k: number, goes: boolean, lines: TableVec3[][] }>} */
  const out = [];
  if (!look.STRINGS || !look.place) return out;
  const placeAt = look.place;
  for (let w = 0; w < WHIPS; ++w) {
    const o = ENDS + w * SAID, i = (t.more(o) || 0) - 1; if (i < 0) continue; const k = LOW + i, s = look.STRINGS[i]; if (!s) continue; const l = Math.hypot(s.x1 - s.x0, s.z1 - s.z0) || 1, ux = (s.x1 - s.x0) / l, uz = (s.z1 - s.z0) / l;
    /** @param {number} n @returns {TableVec3} */
    const at = n => { const q = o + 4 + n * 3, a = (t.more(q) - 20) / 215, y = (t.more(q + 1) - 128) / 2, p = placeAt(k, a); return [p[0] - uz * y, p[1] + (t.more(q + 2) - 24) / 4, p[2] + ux * y]; };
    out.push({ i, k, goes: t.more(o + 3) === 2, lines: [0, 1].map(e => { const p = Array.from({ length: POINTS }, (_, n) => at(e * POINTS + n)), line = [p[0] || /** @type {TableVec3} */ ([0, 0, 0])]; for (let n = 1; n < POINTS; ++n) { const a = p[Math.max(0, n - 2)], b = p[n - 1], c = p[n], d = p[Math.min(POINTS - 1, n + 1)]; if (!a || !b || !c || !d) continue; line.push([(9 * (b[0] + c[0]) - a[0] - d[0]) / 16, (9 * (b[1] + c[1]) - a[1] - d[1]) / 16, (9 * (b[2] + c[2]) - a[2] - d[2]) / 16], c); } return line; }) });
  } return out;
};
/** @param {StandDrawPen} P @param {string} m @param {string | TableRgb | null} c @param {TableVec3} a @param {TableVec3} b @param {number} thick */
const link = (P, m, c, a, b, thick) => { const d0 = b[0] - a[0], d1 = b[1] - a[1], d2 = b[2] - a[2], l = Math.hypot(d0, d1, d2); if (l > 1e-3) P.in({ x: a[0], y: a[1], z: a[2], tip: Math.atan2(-d0, d1) }, () => P.part('link', m, c, { roll: Math.atan2(d2, Math.hypot(d0, d1)), size: [thick, l, thick] })); };
/** @type {Map<string, RoomMeshData>} */
const whole = new Map();
/** @param {string} name @param {(name: string) => RoomMeshData | 'wait' | null | undefined} given */
const once = (name, given) => { if (!whole.has(name)) { const m = given(name); if (!m || m === 'wait') return m; whole.set(name, m); } return whole.get(name); };
/** @type {Record<string, (K: StandShapeKit) => RoomMeshData>} */
const shapes = {
  link: K => K.tube([[0, 0, 0], [0, 1, 0]], 0.5, 6),
  tuft: K => K.join(...Array.from({ length: 7 }, (_, i) => /** @type {[RoomMeshData, TableMat4]} */ ([K.box(0.05, 0.75, 0.05, 0.01), K.mul(K.at((i - 3) * 0.12, 0.2, 0), K.mul(K.tip((i - 3) * 0.32), K.roll(Math.sin(i * 4) * 0.7)))]))),
  dent: K => K.lathe([[.001, -.06], [.46, -.02], [.5, .03], [.4, .05], [.001, .015]], 13),
  chip: K => K.sheet((u, v) => [u, .22 * u * u, (v - .5) * (1 - u) * .24], 4, 1, .035),
  crack: K => K.sheet((u, v) => [u, 0, (u * 7.3 % 1 < 0.5 ? u * 7.3 % 1 : 1 - u * 7.3 % 1) * 0.12 - 0.03 + (v - 0.5) * 0.09 * Math.sin(Math.PI * Math.min(1, u * 1.02))], 60, 1, 0.02),
  // the paper goes from the upper spool over a brass bar with a hole for every key, down to the lower one
  desk: K => K.join([K.box(9.2, 0.6, WIDE + 1.4, 0.2), K.at(0, -1, 0)], ...[-1, 1].flatMap(q => /** @type {Array<[RoomMeshData, TableMat4]>} */ ([[K.box(19.6, 1.3, 0.9, 0.3), K.at(0, -1.7, q * (SIDE + 1.5))], [K.box(2.6, 5, 1.2, 0.2), K.at(-6.4, -4, q * (SIDE + 1.5))], [K.box(2.2, 2.4, 0.9, 0.2), K.at(-6.4, -1.5, q * (SIDE + 1.5))], [K.box(2.2, 2.4, 0.9, 0.2), K.at(6.4, -1.5, q * (SIDE + 1.5))]]))),
  // what winds it: a wheel on the lower spool, one on a shaft under the desk that turns it, and the crank it all goes by
  wheel: K => K.join([K.gear(6, 1.9, -0.25, 0.25), K.roll(Math.PI / 2)]), pinion: K => K.join([K.gear(3, 0.95, -0.25, 0.25), K.roll(Math.PI / 2)], [K.join([K.lathe([[0.3, -1.2], [0.3, 1.2]], 12), K.roll(Math.PI / 2)]), K.at(0, 0, -0.8)]),
  bar: K => K.box(0.9, 0.5, WIDE, 0.15), pipes: K => K.join(...[0, 1, ...Array.from({ length: KEYS }, (_, i) => LOW + i)].map(k => /** @type {[RoomMeshData, TableMat4]} */ ([K.box(0.34, 0.02, 0.16, 0.005), K.at(0, 0, over(k))]))), sheetOf: K => K.box(1, 0.03, 1, 0.01), hole: K => K.box(1, 0.012, 1, 0.004),
  rag: K => K.sheet((u, v) => [u * (1 + 0.5 * Math.sin(v * 41) * Math.sin(v * 17)), 0.02 + 0.5 * u * u, v - 0.5], 3, 70, 0.04),
  spool: K => K.join([K.lathe([[1, -0.5], [1, 0.5]], 32), K.roll(Math.PI / 2)]),
  flange: K => K.join(...[-1, 1].map(q => /** @type {[RoomMeshData, TableMat4]} */ ([K.join([K.lathe([[0.001, -0.12], [3, -0.12], [3.1, 0], [3, 0.12], [0.001, 0.12]], 40), K.roll(Math.PI / 2)], [K.join([K.lathe([[0.35, -1.3], [0.35, 1.3]], 14), K.roll(Math.PI / 2)]), K.at(0, 0, q * 1)], ...[0, 1, 2, 3].map(i => /** @type {[RoomMeshData, TableMat4]} */ ([K.box(0.7, 0.32, 0.7, 0.1), K.at(2 * Math.cos(i * Math.PI / 2), 2 * Math.sin(i * Math.PI / 2), 0)]))), K.at(0, 0, q * (SIDE + 0.35))]))),
  knob: K => K.join([K.lathe([[0.001, -0.8], [1, -0.8], [1.15, -0.6], [1.15, 0.6], [1, 0.8], [0.001, 0.8]], 10), K.mul(K.at(0, 0, SIDE + 3), K.roll(Math.PI / 2))]),
};
/** @param {StandShapeKit} K @param {string} name @param {(name: string) => RoomMeshData | 'wait' | null | undefined} given */
const more = (K, name, given) => {
  const shapeFn = shapes[name];
  if (shapeFn) return shapeFn(K); if (name.startsWith('loose_')) return curl(K, +name.slice(6)); const [what = '', a, b = '0'] = name.split('-'); if (a === undefined) return given(name);
  const m = once(what, given); if (!m || m === 'wait') return m;
  // The pedal frame is part of the case mesh. Take the triangles
  // crossing its mounting line with it so none are lost at the seam.
  const lyre = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => y < 61.7 && Math.abs(x + 99) < 7 && Math.abs(z) < 20;
  if (a === 'lyre') return part(m, lyre, true);
  if (a === 'open' || a === 'rim') return part(m, (x, y, z) =>
    !lyre(x, y, z) && isLeg(x, y, z) < 0 && (x >= -117 && x <= 75 && z < -67 && y > 61.5) === (a === 'rim'));
  if (a === 'body') return part(m, (x, y, z) => isLeg(x, y, z) < 0); if (a.startsWith('leg')) return part(m, (x, y, z) => isLeg(x, y, z) === +(a[3] ?? 0));
  // eight keys' strings, those of each that there still are: three bits a key for which went
  const look = root.S88TableStand.LOOKS.piano;
  if (!look?.STRINGS || !look.wound || !look.strings) return null;
  const woundFn = look.wound, stringsFn = look.strings;
  const one = what.endsWith('One'), copper = what.startsWith('copper'), mine = look.STRINGS.filter(s => !copper || woundFn(s.k)), all = mine.flatMap(s => Array.from({ length: one ? 1 : stringsFn(s.k) }, (_, j) => /** @type {[number, number, number]} */ ([s.k - LOW, j, stringsFn(s.k)])));
  return some(m, all.length, all.flatMap(([i, j, n], at) => { const went = Math.floor(+b / 8 ** (i % 8)) % 8; return (i >> 3) === +a && (one ? went < 2 ** n - 1 : !(went >> j & 1)) ? [at] : []; }));
};

// ---------------------------------------------------------------- on what legs
/** which legs are gone, and the plane it hangs in: how much higher or lower its middle is, and how that goes along it and across. The engine says it (PianoLife::stands) @param {StandThingArg} t @returns {TableVec3} */
const stands = t => { const up = (/** @type {number} */ i) => (t.eased ? t.eased(i) : 0) || t.told[i] || 0; return t.told[2] ? [up(3), up(13), up(14)] : [0, 0, 0]; };
/** @param {number} slot @param {(h: number) => TableVec2 | null} up @returns {(h: number) => TableVec2 | null} */
const level = (slot, up) => { const l = lean[slot]; return !l ? up : h => { const a = up(h); return a && up(h + l[0] + l[1] * a[0] + l[2] * a[1]); }; };

/** which of a key's strings went, a bit each; and how many */
const lost = (/** @type {number} */ a, /** @type {number} */ b) => (a & 3) | (b & 8) >> 1, many = (/** @type {number} */ v) => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1);
/** @type {PianoLifeKeyInfo} */
const whole_ = { off: false, hammer: true, damper: true, gone: 0, went: 0, bare: 0 };
// Contact positions are in the case or hinge frame. Match a mark to
// its board even after the board has parted from the others.
/** @param {StandDrawPen} P @param {StandThingArg} t @param {number} form @param {number} [parts] */
function marks(P, t, form, parts = 0) {
  const start = ENDS + WHIPS * SAID + 1, count = Math.min(24, t.more(start) || 0);
  if (!count) return;
  const boards = form >= 0 ? root.S88Tabletop.kind('piano').bodies?.[form] : undefined;
  for (let i = 0; i < count; ++i) {
    const at = start + 1 + 4 * i, code = t.more(at + 3);
    if (!!(code & 128) !== !!boards) continue;
    const x = (t.more(at) - 128) / .9, z = t.more(at + 1) - (boards ? 0 : 90);
    if (boards) {
      const board = boards.findIndex((b, j) => j > 0 && typeof b !== 'string' && Math.abs(b[1] - x) <= b[4] / 2 + .55 && Math.abs(b[2] - z) <= (b[5] ?? 0) / 2 + .5);
      if (board < 1 || !(parts >> (board - 1) & 1)) continue;
    }
    const y = boards ? 2.08 : t.more(at + 2) * .5 + .25;
    const d = code & 127, r = .54 + d * .086, turn = i * 2.4;
    P.part('dent', 'flat', [.13, .068, .034], { x, y, z, turn, size: [r, 1, r * .72] });
    if (d < 36) continue;
    P.part('crack', 'flat', [.024, .012, .007], { x, y: y + .06, z, turn, size: [r * (1 + 4 * (t.told[1] ?? 0)), 1, r] });
    for (let j = 0; j < 3; ++j) P.part('chip', 'maple', null, { x, y, z, turn: turn + j * 2.1, size: r * (.5 + j * .23) });
  }
}
/** @param {TableLookSpec} look @param {StandDrawPen} P @param {StandThingArg} t */
function stand(look, P, t) {
  const q = /** @type {{ of?: TableRoll | null, holes?: TableRollHoles, at?: number }} */ (t.keep);
  const l = stands(t), gone = (t.told[2] ?? 0) | 0, worn = (/** @type {number} */ i) => t.more(WORN + i), worse = (/** @type {number} */ i) => t.more(WORSE + i), went = (/** @type {number} */ i) => lost(worn(i), worse(i));
  lean[t.slot] = l[0] || l[1] || l[2] ? l : null; let anyGone = false; for (let i = 0; i < KEYS && !anyGone; ++i) anyGone = went(i) > 0;
  // The castor can come off alone. A leg that has since split again may
  // occupy several loose bodies, each with its own subset of the three bits.
  const rim = t.detached?.(8) || 0, missing = FEET.map((_, i) => t.detached?.(2 + i) || (gone >> i & 1 ? 7 : 0));
  /** what is drawn whole while it is whole @type {StandDrawPen} */
  const own = Object.create(P);
  own.part = (name, material, colour, o) => {
    if ((name === 'case' || name === 'brass') && (missing.some(Boolean) || rim)) {
      P.part(name + (rim && name === 'case' ? '-open' : '-body'), material, colour, o);
      if (name === 'case' && rim) P.part('case-lyre', material, colour, o);
      if (name === 'case' && rim && rim !== 7) P.cut('rim', ~rim);
      missing.forEach((mask, i) => {
        if (!mask) P.part(name + '-leg' + i, material, colour, o);
        else if (mask !== 7 && name === 'case') P.cut('leg' + i, ~mask);
      });
      return;
    }
    if (anyGone && /^(steel|copper)(One)?$/.test(name)) { for (let g = 0; g < 11; ++g) { if (name[0] === 'c' && g > 2) break; let mask = 0; for (let i = 0; i < 8; ++i) mask += went(g * 8 + i) * 8 ** i; P.part(name + '-' + g + '-' + mask, material, colour, o); } return; }
    P.part(name, material, colour, o);
  };
  own.in = (o, f) => P.in(o, f); own.light = (...a) => P.light(...a);
  /** @type {PianoLifeApi} */
  const life = {
    /** what is left of a key: its hammer, its damper, how many strings are gone, how bare its felt is */
    key: k => { const w = worn(k - LOW), b = worse(k - LOW) & 15, out = t.more(KEY_GONE + (k - LOW >> 3)) >> (k - LOW & 7) & 1; return w || b || out ? { off: !!out, hammer: !(w & 8) && !out, damper: !(w & 4), gone: many(lost(w, b)), went: lost(w, b), bare: (b & 7) / 7 } : whole_; },
    /** all that is there only when something is broken, and the paper */
    rest(px) {
      marks(P, t, -1);
      const crack = t.told[1] || 0;
      /** @type {Array<[number, number, number, number]>} */
      const cracks = [[-34, -44, 92, 0.10], [6, -30, 78, -0.2], [-20, 4, 60, 0.30], [-52, -20, 88, 0.55]];
      if (crack > 0.01) cracks.forEach(([x, z, long, a], i) => { const u = Math.min(1, crack * 2.2 - i * 0.35); if (u > 0) P.part('crack', 'flat', [0.02, 0.012, 0.008], { x, y: 85.1, z, turn: a, size: [long * u, 1, 16 * (0.4 + crack)] }); });
      const loose = ends(t, look), flies = new Set(loose.map(e => e.i));
      for (const { k, lines, goes } of loose) { const isWound = !!look.wound?.(k), [m, c] = isWound ? ['copper', null] : ['steel', 'steel'], thick = Math.max(look.thick?.(k) ?? 0.08, (goes ? 2.6 : 1.6) / Math.max(1, px)); for (const line of lines) { for (let n = 1; n < line.length; ++n) { const prev = line[n - 1], cur = line[n]; if (prev && cur) link(P, m, c, prev, cur, thick); } if (isWound && px > 2.4) { const tail = line[line.length - 1]; if (tail) P.part('tuft', m, c, { x: tail[0], y: tail[1], z: tail[2], turn: tail[0], size: 1.4 }); } } } // (a wound one comes undone a little at its end)
      if (px > 2.4 && look.STRINGS && look.place) for (let i = 0; i < KEYS; ++i) {
        const wire = flies.has(i) ? 0 : worse(i) >> 4, fray = worn(i) >> 4 & 3; if (!wire && !fray) continue; const k = LOW + i, s = look.STRINGS[i]; if (!s) continue; const a = Math.atan2(s.z1 - s.z0, s.x1 - s.x0), [m, c] = look.wound?.(k) ? ['copper', null] : ['steel', 'steel'];
        if (wire) P.part('loose_' + Math.max(1, Math.round(s.L * (0.25 + (wire & 7) / 11) / 8)) * 8, m, c, { x: s.x0 + 0.4, y: look.place(k, 0)[1], z: s.z0, turn: a, size: [1, 1, wire & 8 ? 1 : -1] });
        if (fray && px > 6.5) { const [x, y, z] = look.place(k, 0.2 + t.dice(k) * 0.4); P.part('tuft', m, c, { x, y, z, turn: a, size: 0.6 + fray * 0.3 }); }
      }
      if (t.roll && t.at('LID') > 16) paper(P, t, q);
    },
  };
  P.in({ y: l[0], tip: Math.atan(l[1]), roll: -Math.atan(l[2]) }, () => look.body?.(own, t, life));
}

// ---------------------------------------------------------------- the paper. A centimetre is a sixteenth
/** @param {StandDrawPen} P @param {StandThingArg} t @param {{ of?: TableRoll | null, holes?: TableRollHoles, at?: number }} q */
function paper(P, t, q) {
  if (!t.roll) return;
  const T = root.S88Tabletop, r = q.of === t.roll && q.holes ? q.holes : (q.of = t.roll, q.holes = T.holes(t.roll)); let at = t.told[4] || 0; const goes = t.told[5] || 0;
  if (q.at == null || Math.abs(q.at - at) > 3 || t.still) q.at = at; else q.at += (at - q.at) * Math.min(1, t.dt * 24); at = q.at; const endsAt = r.again || r.parts < 0 ? 9 : r.parts - at, off = (t.told[6] ?? 0) > 0;
  P.in({ x: DESK[0], y: DESK[1], tip: TIP }, () => {
    // (each spool goes round as fast as the paper leaves it or comes to it: the thin one faster. The paper lies on the top of both)
    P.part('desk', 'blackLacquer'); const all = Math.max(1, r.length), [low, on_] = wound(at, all), [high, from_] = wound(all - at, all);
    /** @type {Array<[number, number, number]>} */
    const spools = [[-HALF, low, on_], [HALF, high, -from_]];
    for (const [x, w, a] of spools) P.in({ x, y: 0.1 - w, tip: a }, () => { P.part('flange', 'brass'); P.part('knob', 'enamel', 'blue'); P.part('spool', 'paper', [0.72, 0.62, 0.42], { size: [w, w, WIDE - 0.4] }); });
    P.in({ x: -HALF, y: 0.1 - low, z: -SIDE - 2.2 }, () => { P.part('wheel', 'brass', null, { tip: on_ }); P.part('pinion', 'springSteel', null, { x: 2.02, y: -2.02, tip: -on_ * 2 + 0.13 }); });
    P.part('bar', 'brass', null, { y: -0.2 }); P.part('pipes', 'flat', [0.03, 0.02, 0.02], { y: 0.05 });
    const top = Math.min(HALF, endsAt), bottom = off ? HALF : -HALF; if (top > bottom) { P.part('sheetOf', 'paper', PAPER, { x: (top + bottom) / 2, y: 0.1, size: [top - bottom, 1, WIDE] }); if (top < HALF) P.part('rag', 'paper', PAPER, { x: top - 0.1, y: 0.1, size: [0.7, 1, WIDE] }); }
    if (off && Math.abs(goes) > 0.05) P.part('rag', 'paper', PAPER, { x: -HALF, y: 0.1, tip: 1.2 + Math.sin(at * 3.7) * 0.9, size: [2.6, 1, WIDE] });
    const l = r.holes, show = (/** @type {number} */ by) => {
      let lo = 0, hi = l.length; while (lo < hi) { const m = (lo + hi) >> 1; if ((l[m]?.[0] ?? 0) < at + by - HALF - 64) lo = m + 1; else hi = m; }
      for (let i = lo, n = 0; i < l.length && n < 200; ++i) { const row = l[i]; if (!row) continue; const [a, k, long, v] = row, from = Math.max(-HALF, a - at - by), to = Math.min(top, a + long - at - by); if (from >= HALF) break; if (to - from < 0.05) continue; ++n; const on = from <= 0 && to > 0; P.part('hole', 'flat', on ? [0.9, 0.42, 0.12] : [0.05, 0.03, 0.025], { x: (from + to) / 2, y: 0.122, z: over(k), size: [to - from, 1, k > 1 ? 0.15 + 0.08 * v / 127 : 0.36], glow: on ? 1.6 : 1 }); }
    };
    if (!off) { show(0); if (r.again) { show(r.length); show(-r.length); } }
  });
}
/** @param {(h: number) => TableVec2 | null} up @returns {{ is: 'roll', at: number, key: number, across: number } | null} */
const under = up => { // (where the line of sight goes through the slope of the desk)
  const a = up(DESK[1]), b = up(DESK[1] + 10); if (!a || !b) return null; const sx = (b[0] - a[0]) / 10, sz = (b[1] - a[1]) / 10, u = (a[0] - DESK[0]) / (Math.cos(TIP) - sx * Math.sin(TIP)), z = a[1] + sz * u * Math.sin(TIP);
  return Math.abs(u) < 9.6 && Math.abs(z) < SIDE + 4 ? { is: 'roll', at: u, key: clamp(Math.round(z / APART + LOW + (KEYS - 1) / 2), LOW, LOW + KEYS - 1), across: z } : null;
};

root.S88PianoLife = { gone: (moreArr, i) => many(lost(moreArr[WORN + i] || 0, moreArr[WORSE + i] || 0)), stand, marks, more, level, paper: under, WORN, WORSE, desk: DESK, over };
})();
