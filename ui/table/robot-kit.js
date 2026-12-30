// SHARED ROBOT PLAYER KIT for every hand-played instrument in the Room.
// Reuses the visual craft of ui/table/things/robot/look.js (brassLacquered, brassTarnished,
// walnut, springSteel, redFelt, leather) with ONE shared set of lightweight meshes compiled
// once per Room. Reads each instrument's shared S88TablePlayMap so hands meet the exact
// keys, manuals, strings, fingerboards, bows, holes, valves, slide, bars, skins, and pedals.
//   - Stands poised at the instrument as soon as it is in the Room
//   - Asleep (zero redraw requests) when idle
// Defines window.S88TableRobot.
(function (/** @type {typeof globalThis} */ root) {
'use strict';

/** @typedef {readonly [number, number, number]} Vec3Read */
/** @typedef {{ part(name: string, material: string, colour?: string | TableRgb | null, o?: StandTransformOpts): void, in(o: Pick<StandTransformOpts, 'x' | 'y' | 'z' | 'turn' | 'tip' | 'roll'>, fn: () => void): void }} RobotPen */
/** @typedef {{ userTouching?: (slot: number) => boolean, liveNotes?: (slot: number) => Iterable<number> | null }} RobotCtx */
/** @typedef {{ channels: Float32Array, read: (i: number) => number, notes: number[], next: number[], seen: Map<number, number>, pending: Uint8Array, down: Uint8Array, version: number, pose: number, alt: number, tracks?: number[], state?: TableState, song?: Song, slot?: number, chosen?: number, touching?: boolean }} RobotAction */

const PI = Math.PI, HALF = PI / 2;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @param {Vec3Read} a @param {Vec3Read} b @returns {TableVec3} */
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** @param {Vec3Read} a @param {Vec3Read} b @returns {TableVec3} */
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** @param {Vec3Read} a @param {number} s @returns {TableVec3} */
const mul3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
/** @param {Vec3Read} a @param {Vec3Read} b */
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** @param {Vec3Read} a @param {Vec3Read} b @returns {TableVec3} */
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** @param {Vec3Read} a */
const len3 = a => Math.hypot(a[0], a[1], a[2]);
/** @param {Vec3Read} a @returns {TableVec3} */
const norm3 = a => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** @param {Vec3Read} a @param {Vec3Read} b @param {number} t @returns {TableVec3} */
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const BRASS = 'brassLacquered', AGED = 'brassTarnished', WALNUT = 'walnut', STEEL = 'springSteel', FELT = 'redFelt', LEATHER = 'leather';
/** @type {TableRgb} */
const HIDE = [0.14, 0.045, 0.025];

/** Build the compact shared robot mesh kit ONCE per WebGL room.
 * @param {StandShapeKit} K @returns {Record<string, RoomMeshData>} */
function shapes(K) {
  const { lathe, box, at, join } = K;
  return {
    shaft: lathe([[0.72, 0], [1, 0.05], [1, 0.14], [0.74, 0.18], [0.62, 0.80], [0.92, 0.85], [0.92, 0.96], [0.68, 1]], 10),
    rod: lathe([[0.82, 0], [1, 0.14], [0.92, 0.86], [0.75, 1]], 8),
    steel: lathe([[1, 0], [1, 1], [0.01, 1]], 10),
    joint: lathe([[0.01, -0.6], [0.78, -0.6], [1, -0.35], [1, 0.35], [0.78, 0.6], [0.01, 0.6]], 12),
    palm: box(5.8, 2.2, 7.6, 0.65),
    cuff: box(2.6, 1.8, 3.8, 0.45),
    pad: box(1.5, 1.25, 1.5, 0.42),
    mallet: lathe([[0.01, -1.6], [1.1, -1.5], [1.65, -0.7], [1.65, 0.7], [1.1, 1.5], [0.01, 1.6]], 14),
    stick: lathe([[0.01, 0], [0.58, 0.02], [0.52, 0.72], [0.28, 0.94], [0.42, 0.97], [0.01, 1]], 10),
    bellows: join(
      [box(5.6, 3.4, 5.6, 0.55), at(0, 0, 0)],
      [box(6.4, 0.6, 6.4, 0.2), at(0, 1.9, 0)],
      [box(6.4, 0.6, 6.4, 0.2), at(0, -1.9, 0)]
    ),
    lips: join(
      [box(2.4, 0.95, 1.6, 0.38), at(0, 0.55, 0)],
      [box(2.4, 0.95, 1.6, 0.38), at(0, -0.55, 0)]
    ),
    shoe: join(
      [box(16, 1.8, 6.6, 0.55), at(0, 0.9, 0)],
      [box(8, 3.2, 6.2, 0.6), at(-3.5, 2.5, 0)]
    ),
    rail: lathe([[1.1, -0.5], [1.1, 0.5], [0.01, 0.5]], 10),
    collar: lathe([[0.01, 0], [2.6, 0], [2.6, 0.8], [2.1, 1.4], [1.8, 3.2], [0.01, 3.2]], 12),
  };
}

/** Draw a tapered shaft/rod connecting point a to point b with radius r.
 * @param {RobotPen} P @param {Vec3Read} a @param {Vec3Read} b @param {number} r @param {string} [mat] @param {string} [name] @param {TableRgb | null} [col] */
function link(P, a, b, r, mat = BRASS, name = 'shaft', col = null) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const l = Math.hypot(dx, dy, dz);
  if (l < 0.05) return;
  P.part(name, mat, col, {
    x: a[0], y: a[1], z: a[2],
    size: [r, l, r],
    tip: Math.atan2(-dx, dy),
    roll: Math.atan2(dz, Math.hypot(dx, dy)),
  });
}

/** @param {RobotPen} P @param {Vec3Read} a @param {number} [r] @param {string} [mat] @param {TableRgb | null} [col] */
function joint(P, a, r = 1.6, mat = AGED, col = null) {
  P.part('joint', mat, col, { x: a[0], y: a[1], z: a[2], size: r, roll: HALF });
}

/** Two-segment IK elbow from shoulder S to wrist W, bowing toward hint H.
 * @param {Vec3Read} S @param {Vec3Read} W @param {number} upperLen @param {number} foreLen @param {Vec3Read} hint @returns {TableVec3} */
function solveElbow(S, W, upperLen, foreLen, hint) {
  const d = sub3(W, S), dist = Math.max(0.1, len3(d));
  const maxR = Math.max(1, upperLen + foreLen - 0.5);
  const clamped = Math.min(dist, maxR);
  const dir = mul3(d, 1 / dist);
  const cosA = clamp((upperLen * upperLen + clamped * clamped - foreLen * foreLen) / (2 * upperLen * clamped), -1, 1);
  const along = upperLen * cosA;
  const perpH = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));
  const hProj = sub3(hint, mul3(dir, dot3(hint, dir)));
  /** @type {TableVec3} */
  const hDir = len3(hProj) > 0.01 ? norm3(hProj) : [0, -1, 0];
  return add3(add3(S, mul3(dir, along)), mul3(hDir, perpH));
}

/** Draw an articulated arm: shoulder -> elbow -> wrist -> palm cuff.
 * @param {RobotPen} P @param {Vec3Read} S @param {Vec3Read} W @param {Vec3Read} hint @param {number} [upperLen] @param {number} [foreLen] @param {number} [r] @returns {TableVec3} */
function drawArm(P, S, W, hint, upperLen = 28, foreLen = 26, r = 1.25) {
  const E = solveElbow(S, W, upperLen, foreLen, hint);
  joint(P, S, r * 1.45, AGED);
  link(P, S, E, r, BRASS, 'shaft');
  joint(P, E, r * 1.3, AGED);
  link(P, E, W, r * 0.88, BRASS, 'shaft');
  joint(P, W, r * 1.05, AGED);
  return E;
}

/** Draw one articulated finger from knuckle K to tip T, bowing toward archDir.
 * @param {RobotPen} P @param {Vec3Read} K @param {Vec3Read} T @param {Vec3Read} archDir @param {boolean} pressed @param {number} [thin] */
function drawFinger(P, K, T, archDir, pressed, thin = 0.44) {
  const mid = add3(lerp3(K, T, 0.52), mul3(archDir, pressed ? 1.6 : 2.3));
  link(P, K, mid, thin, BRASS, 'rod');
  joint(P, mid, thin * 1.15, AGED);
  link(P, mid, T, thin * 0.86, BRASS, 'rod');
  P.part('pad', FELT, null, { x: T[0], y: T[1], z: T[2], size: pressed ? [0.95, 0.72, 0.95] : [0.85, 0.85, 0.85] });
}

/** Draw a palm box oriented along forward (toward tips) and right (across knuckles).
 * @param {RobotPen} P @param {Vec3Read} W @param {Vec3Read} forward @param {Vec3Read} up @param {TableVec3} [scale] */
function drawPalm(P, W, forward, up, scale = [1, 1, 1]) {
  const fwd = norm3(forward);
  const yaw = Math.atan2(fwd[2], fwd[0]);
  const pitch = Math.asin(clamp(fwd[1], -0.98, 0.98));
  P.in({ x: W[0], y: W[1], z: W[2], turn: yaw, tip: pitch }, () => {
    P.part('cuff', AGED, null, { x: -0.6, size: scale });
    P.part('palm', WALNUT, null, { x: 2.8 * scale[0], size: scale });
    void up;
  });
}

// Held keys are authoritative. A bounded history from the SAME note-on
// dispatch preserves a gate that opened and closed between two pictures.
// Never walk the score here: it cannot tell us which transforms fired.
/** @returns {RobotAction} */
function newAction() {
  const channels = new Float32Array(256);
  return { channels, read: (/** @type {number} */ i) => channels[i] || 0, notes: [], next: [],
    seen: new Map(), pending: new Uint8Array(128), down: new Uint8Array(128),
    version: 0, pose: -1, alt: 0 };
}
/** @param {unknown} v @returns {v is RobotAction} */
function isRobotAction(v) {
  return typeof v === 'object' && v !== null && 'channels' in v && 'pending' in v;
}
/** @type {number[]} */
const empty = [];
/** @param {TableThing} t @param {StandThingArg} g @param {TableLookSpec | null | undefined} look @param {TableState} state @param {EngineStatus | null | undefined} status @param {RobotCtx} [ctx] @returns {boolean} */
function prepare(t, g, look, state, status, ctx) {
  const p = look?.play;
  if (!p) return false;
  const existing = isRobotAction(g.keep.action) ? g.keep.action : null;
  const k = existing || newAction();
  if (!existing) g.keep.action = k;
  if (g.action === k) return false;
  const A = root.S88App, song = root.S88?.song;
  if (!k.tracks || song !== k.song || state.chosen !== k.chosen || k.slot !== t.slot || k.state !== state) {
    const old = k.tracks;
    k.tracks = A?.standBy?.(t.slot) || empty;
    const own = A?.tabletopTrack?.() ?? -1;
    if (!k.tracks.length && state.chosen === t.slot && own >= 0) k.tracks = [own];
    if (old && (old.length !== k.tracks.length || old.some((tr, i) => tr !== k.tracks?.[i]))) {
      k.pending.fill(0);
      k.seen.clear();
    }
    k.state = state; k.song = song; k.slot = t.slot; k.chosen = state.chosen;
  }
  const incoming = k.next;
  incoming.length = 0;
  let changed = !k.version, more = false;
  for (let i = 0; i < k.tracks.length; ++i) {
    /** @type {number | undefined} */
    const tr = k.tracks[i];
    if (tr === undefined) continue;
    const held = status?.heldNotes?.[tr] || empty;
    /** @type {readonly number[] | undefined} */
    const row = status?.tabletop?.attacks?.[tr];
    if (row) {
      const count = row[0] ?? 0;
      /** @type {number} */
      const capacity = row.length - 1;
      const last = k.seen.get(tr) ?? count;
      for (let j = Math.max(last, count - capacity); j < count; ++j) {
        const n = row[1 + j % capacity];
        const cur = n !== undefined ? (k.pending[n] ?? 0) : 16;
        if (n !== undefined && cur < 16) k.pending[n] = cur + 1;
      }
      k.seen.set(tr, count);
    }
    for (let j = 0; j < held.length; ++j) {
      const hn = held[j];
      if (hn !== undefined && !incoming.includes(hn)) incoming.push(hn);
    }
  }
  // An older engine can report only gates. Physical counters (marimba,
  // snare, kick) still drive their own mechanisms independently.
  if (!status?.tabletop?.attacks) {
    const live = ctx?.liveNotes?.(t.slot);
    if (live) for (const n of live) if (!incoming.includes(n)) incoming.push(n);
  }
  for (let n = 0; n < 128; ++n) {
    const pend = k.pending[n] ?? 0;
    if (!pend) continue;
    more = true;
    const i = incoming.indexOf(n);
    if (k.down[n]) {
      // One clear frame of lift between attacks on the same key.
      if (i >= 0) incoming.splice(i, 1);
    } else {
      if (i < 0) incoming.push(n);
      k.pending[n] = pend - 1;
    }
  }
  if (incoming.length !== k.notes.length) changed = true;
  for (let i = 0; i < incoming.length; ++i) if (incoming[i] !== k.notes[i]) changed = true;
  if (p.player === 'winds' && p.holes && !look.frames) {
    for (let i = 0; i < p.holes.length; ++i) {
      /** @type {readonly (number | null)[] | undefined} */
      const h = p.holes[i];
      if (!h) continue;
      const h6 = h[6], h7 = h[7];
      if (h6 == null || h7 == null) continue;
      const v = +((g.told[h7] ?? 0) >= h6);
      if (k.channels[h6] !== v) changed = true;
      k.channels[h6] = v;
    }
  }
  if (p.valves && !look.frames) {
    for (let i = 0; i < p.valves.length; ++i) {
      const vt = p.valveTold?.[i];
      const v = (vt != null ? g.told[vt] : 0) || 0;
      if (k.channels[i + 1] !== Math.fround(v)) changed = true;
      k.channels[i + 1] = v;
    }
  }
  const touching = !!ctx?.userTouching?.(t.slot);
  if (touching !== k.touching) { k.touching = touching; changed = true; }
  if (changed) {
    ++k.version;
    k.next = k.notes; k.notes = incoming;
    k.down.fill(0);
    if (look.frames) k.channels.fill(0);
    for (let i = 0; i < incoming.length; ++i) {
      const note = incoming[i];
      if (note === undefined) continue;
      k.down[note] = 1;
      const frame = look.frames?.[note];
      if (frame) for (let j = 0; j < frame.length; j += 2) {
        const ch = frame[j], v = frame[j + 1];
        if (ch === undefined || v === undefined) continue;
        // Left-hand buttons also carry the bellows displacement.
        if (t.kind === 'bandoneon' && ch >= 72 && ch < 105 && (k.channels[ch] ?? 0) > v) continue;
        k.channels[ch] = v;
      }
    }
    if (incoming.length) k.alt ^= 1;
  }
  g.action = k;
  if (look.frames && p.player !== 'self' && k.tracks.length) {
    g.channels = k.channels;
    g.more = k.read;
  }
  return more;
}

// ============================================================================
// FAMILY-SPECIFIC ROBOT RIGS
// ============================================================================

/** 1. KEYBOARD ROBOT (1 or 2 manuals: harpsichord, tonewheel-organ, upright-piano, clavkeys, piano, celesta, etc.)
 * @param {RobotPen} P @param {TableThing} t @param {StandThingArg} g @param {TablePlayMapSpec} play @param {readonly number[]} notes @param {number} retreat */
function drawKeyboardRobot(P, t, g, play, notes, retreat) {
  const PM = root.S88TablePlayMap;
  const b = PM.bounds(play);
  const alongZ = play.axis === 'z';
  // Direction FROM keys TOWARD player: +z for generated keyboards, -x for piano/clavkeys
  /** @type {TableVec3} */
  const playerDir = alongZ ? [-1, 0, 0] : [0, 0, 1];
  /** @type {TableVec3} */
  const rightDir = alongZ ? [0, 0, 1] : [1, 0, 0];
  /** @type {TableVec3} */
  const upDir = [0, 1, 0];

  const assigned = PM.assign(play, notes, g.action || undefined);
  const [lo, hi] = play.range || [36, 84];
  /** @type {Map<TablePlayMapHandHit, readonly number[] | undefined>} */
  const caps = new Map();
  const items = play.items || [];
  for (const hand of [assigned.left, assigned.right]) for (const x of hand)
    caps.set(x, items.find(it => it[0] === x.note && it[8] === x.manual) || items[0]);
  const mid = Math.round((lo + hi) / 2);
  const twoMan = (play.manuals || 1) >= 2;
  const leftHome = PM.spot(play, 'key', Math.max(lo, mid - 9), twoMan ? 1 : undefined);
  const rightHome = PM.spot(play, 'key', Math.min(hi, mid + 7), twoMan ? 0 : undefined);
  const railCenter = add3(add3(b.c, mul3(playerDir, (alongZ ? b.s[0] : b.s[2]) * 0.5 + 24 + retreat * 18)), [0, -14, 0]);
  const railSpan = Math.min(96, Math.max(36, (alongZ ? b.s[2] : b.s[0]) * 0.72));
  // Low sleek horizontal rail + two thin brass floor posts positioned behind/below keybed (never blocks camera!)
  const rA = add3(railCenter, mul3(rightDir, -railSpan * 0.5));
  const rB = add3(railCenter, mul3(rightDir, railSpan * 0.5));
  link(P, rA, rB, 1.15, STEEL, 'steel');
  for (const end of [rA, rB]) {
    /** @type {TableVec3} */
    const floor = [end[0], 0, end[2]];
    P.part('collar', AGED, null, { x: floor[0], y: 0, z: floor[2], size: 0.9 });
    link(P, floor, end, 1.3, BRASS, 'shaft');
    joint(P, end, 1.6, AGED);
  }

  for (let h = 0; h < 2; ++h) {
    const side = h ? 1 : -1;
    const handNotes = h ? assigned.right : assigned.left;
    const home = h ? rightHome : leftHome;
    // Average active note spot, or rest smoothly over home keys
    /** @type {TableVec3} */
    let target = home;
    if (handNotes.length) {
      /** @type {TableVec3} */
      const sum = [0, 0, 0];
      for (const x of handNotes) { sum[0] += x.at[0]; sum[1] += x.at[1]; sum[2] += x.at[2]; }
      target = mul3(sum, 1 / handNotes.length);
    }
    const retreatOff = add3(mul3(playerDir, 15 + retreat * 20), add3(mul3(rightDir, side * retreat * 12), [0, 6.5 + retreat * 6, 0]));
    const wantW = add3(target, retreatOff);
    const W = wantW;
    const S = add3(railCenter, mul3(rightDir, clamp(dot3(sub3(W, railCenter), rightDir) * 0.72 + side * 8, -railSpan * 0.48, railSpan * 0.48)));
    const hint = add3(mul3(playerDir, 0.55), add3(mul3(rightDir, side * 0.45), [0, -0.7, 0]));
    drawArm(P, S, W, hint, 22, 20, 1.15);
    const palmFwd = norm3(sub3(target, W));
    drawPalm(P, W, palmFwd, upDir, [0.95, 0.92, 0.95]);

    // 5 articulated fingers per hand aligned to actual key spacing (play.wide)
    const keyW = clamp(play.wide || 2.35, 1.6, 2.8);
    for (let f = 0; f < 5; ++f) {
      const fOffset = (f - 2) * keyW * 0.92;
      const kn = add3(W, add3(mul3(palmFwd, 5.2), mul3(rightDir, fOffset * 0.72)));
      const active = handNotes.find(x => x.finger === f);
      const outer = handNotes.length && !active ? (h ? handNotes.at(-1) : handNotes[0]) : null;
      const restTip = add3(outer ? outer.at : target, add3(mul3(rightDir, outer ? (f - (outer.finger ?? 0)) * keyW : fOffset), add3(mul3(playerDir, retreat * 18 + (twoMan && h === 1 ? 2.8 : 0) + (f === 0 || f === 4 ? 1.8 : 0)), [0, 1.9 + retreat * 5, 0])));
      // Link the outer knuckles too, including when the wrist turns.
      const rootPt = add3(W, mul3(palmFwd, 3.4));
      link(P, rootPt, kn, .52, AGED, 'rod');
      joint(P, kn, .63);
      const dip = alongZ ? (t.kind === 'clavkeys' ? 4 : -108) - (active?.at[0] || 0) : 0;
      const activeCap = active ? caps.get(active) : undefined;
      const travel = alongZ ? dip * Math.sin(t.kind === 'clavkeys' ? .0386 : .041) :
        active && activeCap ? (active.at[2] - (activeCap[3] ?? 0) + (activeCap[6] ?? 0) / 2) * Math.sin(.06) : 0;
      const tipTarget = active ? add3(active.at, [0, .45 - travel, 0]) : restTip;

      drawFinger(P, kn, tipTarget, upDir, !!active, 0.42);
    }
  }
}

/** 2. BOWED STRING ROBOT (violin, viola, fiddle, bowed-cello, double-bass, bass-viol, erhu, sarangi)
 *  BOTH HANDS: Left stopping hand on fingerboard AND Right bowing hand holding the bow frog!
 * @param {RobotPen} P @param {TableThing} _t @param {StandThingArg} g @param {TablePlayMapSpec} play @param {readonly number[]} notes @param {number} retreat */
function drawBowedRobot(P, _t, g, play, notes, retreat) {
  const PM = root.S88TablePlayMap;
  const strings = play.strings || [];
  if (!strings.length) return;
  const midS = strings[Math.floor(strings.length / 2)];
  if (!midS) return;
  /** @type {TableVec3} */
  const nut = [midS[1] ?? 0, midS[2] ?? 0, midS[3] ?? 0];
  /** @type {TableVec3} */
  const bridge = [midS[4] ?? 0, midS[5] ?? 0, midS[6] ?? 0];
  /** @type {TableVec3} */
  const contact0 = [midS[7] ?? 0, midS[8] ?? 0, midS[9] ?? 0];
  const neckDir = norm3(sub3(bridge, nut)); // from nut toward bridge
  const front = norm3(play.front || [0, 0, 1]);
  const sideDir = norm3(cross3(front, neckDir)); // across the fingerboard
  const upright = Math.abs(neckDir[1]) > 0.65; // double-bass / bowed-cello / erhu vs horizontal violin / viola / fiddle

  const assigned = PM.assign(play, notes, g.action || undefined);
  const leftHit = assigned.left[0];
  const isPlaying = notes.length > 0 && retreat < 0.4;


  // Left stopping hand.
  const stopFrac = leftHit?.frac ?? 0.16; // rest gracefully in 1st position
  const activeS = (leftHit?.string != null ? strings[leftHit.string] : undefined) || midS;
  /** @type {TableVec3} */
  const sNut = [activeS[1] ?? 0, activeS[2] ?? 0, activeS[3] ?? 0];
  /** @type {TableVec3} */
  const sBridge = [activeS[4] ?? 0, activeS[5] ?? 0, activeS[6] ?? 0];
  const stopPt = lerp3(sNut, sBridge, stopFrac);

  // Left hand approaches cleanly without piercing the neck:
  // on upright cello/bass from the fingerboard side (+sideDir); on horizontal violin/viola/fiddle from the player-facing side (-sideDir).
  const leftSide = upright ? 1 : -1;
  const lWristWant = add3(stopPt, add3(
    mul3(sideDir, leftSide * ((upright ? 8.5 : 7.2) + retreat * 14)),
    add3(mul3(front, (upright ? 1.5 : -0.6) - retreat * 6), mul3(neckDir, upright ? -3.0 : -1.5))
  ));

  const lW = lWristWant;
  const lShoulder = add3(nut, add3(mul3(sideDir, leftSide * (upright ? 26 : 22)), add3(mul3(front, upright ? -14 : -22), [0, upright ? -28 : 0, 0])));
  drawArm(P, lShoulder, lW, add3(mul3(sideDir, leftSide * 0.6), [0, -0.8, 0]), 26, 24, 1.05);
  // Subtle brass floor post supporting left shoulder
  link(P, [lShoulder[0], 0, lShoulder[2]], lShoulder, 0.9, STEEL, 'steel');
  P.part('collar', AGED, null, { x: lShoulder[0], y: 0, z: lShoulder[2], size: 0.75 });
  drawPalm(P, lW, norm3(sub3(stopPt, lW)), front, [0.85, 0.85, 0.85]);

  // Thumb cradling underside of neck + 4 arched stopping fingers over the fingerboard!
  const thumbTip = add3(stopPt, add3(mul3(front, -2.2), add3(mul3(sideDir, leftSide * 0.8), mul3(neckDir, -1.6))));
  drawFinger(P, add3(lW, mul3(front, -1.0)), thumbTip, mul3(front, -1), false, 0.42);
  const activeFinger = leftHit?.finger ?? 1;
  const palmDir = norm3(sub3(stopPt, lW));
  for (let f = 1; f <= 4; ++f) {
    const fAlong = (f - activeFinger) * 2.1;
    const kn = upright
      ? add3(lW, add3(mul3(palmDir, 4.2), mul3(neckDir, fAlong * 0.7)))
      : add3(lW, add3(mul3(palmDir, 3.8), add3(mul3(front, 2.2), mul3(neckDir, fAlong * 0.7))));
    const isDown = Boolean(isPlaying && leftHit && (leftHit.semi ?? 0) > 0 && f === activeFinger);
    const tipWant = add3(
      add3(stopPt, mul3(neckDir, fAlong)),
      mul3(front, (isDown ? 0.35 : 2.1) + retreat * 8)
    );

    drawFinger(P, kn, tipWant, front, isDown, 0.38);
  }

  // ---- RIGHT HAND (holding the bow frog & tracking bow stroke across strings!)
  const bow = play.bow;
  const bowBase = bow ? bow.frog : add3(contact0, mul3(sideDir, -leftSide * 18));
  const bowAxis = bow ? bow.dir : mul3(sideDir, -leftSide);
  const bowStroke = (bow?.travel || 0) * g.more(strings.length);
  const frogAt = add3(bowBase, mul3(bowAxis, bowStroke));
  if (bow?.offset) {
    const bowStrokeAngle = g.more(strings.length);
    const [x, y, z] = bow.offset, c = Math.cos(bowStrokeAngle), s = Math.sin(bowStrokeAngle);
    moveGrip(frogAt, bow, g, [x, y * c - z * s, z * c + y * s]);
  }

  const rW = add3(frogAt, add3(mul3(bowAxis, 3.2), add3(mul3(front, 2.4), [0, upright ? -2.5 : 1.5, 0])));
  const rShoulder = add3(bridge, add3(mul3(sideDir, -leftSide * 30), add3(mul3(front, -10), [0, -18, 0])));
  drawArm(P, rShoulder, rW, add3(mul3(sideDir, -leftSide * 0.5), [0, -0.85, 0]), 28, 26, 1.05);
  link(P, [rShoulder[0], 0, rShoulder[2]], rShoulder, 0.9, STEEL, 'steel');
  P.part('collar', AGED, null, { x: rShoulder[0], y: 0, z: rShoulder[2], size: 0.75 });
  drawPalm(P, rW, norm3(sub3(frogAt, rW)), front, [0.85, 0.85, 0.85]);
  // 4 fingers curled onto the bow frog!
  for (let f = 0; f < 4; ++f) {
    const kn = add3(rW, mul3(bowAxis, (f - 1.5) * 1.4));
    const tip = add3(frogAt, mul3(bowAxis, (f - 1.5) * 1.5));
    drawFinger(P, kn, tip, front, isPlaying, 0.36);
  }
}

/** 3. PLUCKED STRINGS ROBOT (guitars, basses, banjo, mandolin, ukulele, oud, sitar, shamisen)
 *  BOTH HANDS: Left fretting hand on neck + Right plucking/strumming hand at soundhole/bridge!
 * @param {RobotPen} P @param {TableThing} _t @param {StandThingArg} g @param {TablePlayMapSpec} play @param {readonly number[]} notes @param {number} retreat */
function drawPluckedRobot(P, _t, g, play, notes, retreat) {
  const PM = root.S88TablePlayMap;
  const strings = play.strings || [];
  if (!strings.length) return;
  const midS = strings[Math.floor(strings.length / 2)];
  if (!midS) return;
  /** @type {TableVec3} */
  const nut = [midS[1] ?? 0, midS[2] ?? 0, midS[3] ?? 0];
  /** @type {TableVec3} */
  const bridge = [midS[4] ?? 0, midS[5] ?? 0, midS[6] ?? 0];
  /** @type {TableVec3} */
  const contact0 = [midS[7] ?? 0, midS[8] ?? 0, midS[9] ?? 0];
  const neckDir = norm3(sub3(bridge, nut));
  const front = norm3(play.front || [0, 0, 1]);
  const acrossDir = norm3(cross3(front, neckDir));
  const assigned = PM.assign(play, notes, g.action || undefined);
  const isPlaying = notes.length > 0 && retreat < 0.4;

  // Left fretting hand
  const lHit = assigned.left[0];
  const sL = (lHit?.string != null ? strings[lHit.string] : undefined) || midS;
  const stopPt = lerp3([sL[1] ?? 0, sL[2] ?? 0, sL[3] ?? 0], [sL[4] ?? 0, sL[5] ?? 0, sL[6] ?? 0], lHit?.frac ?? 0.14);
  const lWristWant = add3(stopPt, add3(mul3(acrossDir, -8 - retreat * 12), add3(mul3(front, -2 - retreat * 6), mul3(neckDir, -2))));

  const lW = lWristWant;
  const lShoulder = add3(nut, add3(mul3(acrossDir, -22), add3(mul3(front, -14), [0, -24, 0])));
  drawArm(P, lShoulder, lW, [0, -1, 0], 26, 24, 1.05);
  link(P, [lShoulder[0], 0, lShoulder[2]], lShoulder, 0.9, STEEL, 'steel');
  drawPalm(P, lW, norm3(sub3(stopPt, lW)), front, [0.88, 0.88, 0.88]);
  for (let f = 1; f <= 4; ++f) {
    const off = (f - 2.5) * 2.2;
    const kn = add3(lW, add3(mul3(norm3(sub3(stopPt, lW)), 4.2), mul3(neckDir, off * 0.7)));
    const stop = assigned.left[f - 1];
    const isDown = Boolean(isPlaying && stop && (stop.semi ?? 0) > 0);
    const tip = isDown && stop ? add3(stop.at, mul3(front, .36))
      : add3(add3(stopPt, mul3(neckDir, off)), mul3(front, 2 + retreat * 8));
    drawFinger(P, kn, tip, front, isDown, 0.38);
  }

  // Right plucking / strumming hand
  const rHit = assigned.right[0];
  const pluckPt = rHit ? rHit.at : contact0;
  const rWristWant = add3(pluckPt, add3(mul3(front, 9 + retreat * 14), mul3(neckDir, 6)));

  const rW = rWristWant;
  const rShoulder = add3(bridge, add3(mul3(neckDir, 18), add3(mul3(front, -10), [0, -22, 0])));
  drawArm(P, rShoulder, rW, [0, -1, 0.3], 26, 24, 1.05);
  link(P, [rShoulder[0], 0, rShoulder[2]], rShoulder, 0.9, STEEL, 'steel');
  drawPalm(P, rW, norm3(sub3(pluckPt, rW)), front, [0.88, 0.88, 0.88]);
  for (let f = 0; f < 4; ++f) {
    const kn = add3(rW, mul3(acrossDir, (f - 1.5) * 1.4));
    const hit = assigned.right[f];
    const tip = hit ? add3(hit.at, mul3(front, .36)) : add3(pluckPt, add3(mul3(acrossDir, (f - 1.5) * 1.4), mul3(front, 2.2)));
    drawFinger(P, kn, tip, front, !!hit, 0.38);
  }
}

/** 4. HARP / KOTO ROBOT (2 plucking hands across open strings)
 * @param {RobotPen} P @param {TableThing} _t @param {StandThingArg} g @param {TablePlayMapSpec} play @param {readonly number[]} notes @param {number} retreat */
function drawHarpRobot(P, _t, g, play, notes, retreat) {
  const PM = root.S88TablePlayMap;
  const strings = play.strings || [];
  if (!strings.length) return;
  const assigned = PM.assign(play, notes, g.action || undefined);
  const s0 = strings[0];
  if (!s0) return;
  const upright = Math.abs((s0[5] ?? 0) - (s0[2] ?? 0)) > Math.abs((s0[6] ?? 0) - (s0[3] ?? 0));
  for (let h = 0; h < 2; ++h) {
    const side = h ? 1 : -1;
    const hits = h ? assigned.right : assigned.left;
    const homeS = strings[Math.floor(strings.length * (h ? 0.68 : 0.32))] || s0;
    const firstHit = hits[0];
    /** @type {TableVec3} */
    const target = firstHit ? firstHit.at : [homeS[7] ?? 0, homeS[8] ?? 0, homeS[9] ?? 0];
    /** @type {TableVec3} */
    const off = upright
      ? [side * 4, -2, side * (11 + retreat * 16)]
      : [side * 4, 10 + retreat * 12, side * (8 + retreat * 8)];
    const wantW = add3(target, off);
    const W = wantW;
    /** @type {TableVec3} */
    const S = upright
      ? [target[0] + side * 14, Math.max(45, target[1] - 28), side * 30]
      : [target[0] + side * 12, target[1] + 4, side * 26];
    drawArm(P, S, W, [side * 0.4, -0.8, side * 0.4], 28, 26, 1.05);
    link(P, [S[0], 0, S[2]], S, 0.9, STEEL, 'steel');
    drawPalm(P, W, norm3(sub3(target, W)), [0, 1, 0], [0.88, 0.88, 0.88]);
    for (let f = 0; f < 5; ++f) {
      const kn = add3(W, [0, (f - 2) * 1.4, 0]);
      const hit = hits[f];
      const tip = hit ? hit.at : add3(target, [(f - 2) * 1.6, upright ? 0 : 2, upright ? side * 2 : 0]);
      drawFinger(P, kn, tip, [0, 1, 0], !!hit, 0.36);
    }
  }
}

/** 5. WOODWIND & BREATH ROBOT (bellows/lips at mouth + LEFT upper hand + RIGHT lower hand on holes/pads)
 * @param {RobotPen} P @param {TableThing} _t @param {StandThingArg} g @param {TablePlayMapSpec} play @param {readonly number[]} notes @param {number} retreat */
function drawWindRobot(P, _t, g, play, notes, retreat) {
  const PM = root.S88TablePlayMap;
  const b = PM.bounds(play);
  /** @type {Vec3Read} */
  const mouth = play.mouth || [b.c[0], b.hi[1], b.c[2]];
  const isPlaying = notes.length > 0 && retreat < 0.4;

  // Breath bellows & rubber lips at mouthpiece (slides across pan-pipes/harmonica!)
  const activeAt = notes.length && play.items ? PM.spot(play, 'key', notes[notes.length - 1]) : mouth;

  const M = activeAt;
  const pulse = isPlaying ? .14 : 0;
  const belAt = add3(M, [0, 1.0, -5.8 - retreat * 10]);
  P.part('lips', LEATHER, HIDE, { x: M[0], y: M[1], z: M[2] - 1.5 - retreat * 8, size: [0.85, 0.85 + pulse, 0.85] });
  P.part('bellows', LEATHER, [0.36, 0.14, 0.08], { x: belAt[0], y: belAt[1], z: belAt[2], size: [0.72 + pulse * 0.5, 0.72 - pulse * 0.5, 0.72] });
  link(P, [belAt[0], 0, belAt[2] - 3], [belAt[0], belAt[1], belAt[2] - 2], 0.9, STEEL, 'steel');

  const holes = play.holes || [];
  if (holes.length) {
    const assigned = PM.assign(play, notes, g.action || undefined);
    const stateByHole = new Map();
    for (let h = 0; h < 2; ++h) {
      const src = holes.filter(x => x[4] === h);
      const act = h ? assigned.right : assigned.left;
      src.forEach((hl, i) => stateByHole.set(hl, !!act[i]?.down));
    }
    // Partition holes spatially along the tube's longest span so left and right hands never cross.
    const axis = b.s[0] >= b.s[1] ? 0 : 1;
    const ordered = holes.slice().sort((a, c) => (axis === 0 ? (a[0] ?? 0) - (c[0] ?? 0) : (c[1] ?? 0) - (a[1] ?? 0)));
    const split = Math.ceil(ordered.length / 2);
    const hands = [ordered.slice(0, split), ordered.slice(split)];
    for (let h = 0; h < 2; ++h) {
      const side = h ? 1 : -1;
      const myHoles = hands[h];
      if (!myHoles?.length) continue;
      /** @type {TableVec3} */
      const avg = [0, 0, 0];
      for (const x of myHoles) { avg[0] += x[0] ?? 0; avg[1] += x[1] ?? 0; avg[2] += x[2] ?? 0; }
      avg[0] /= myHoles.length; avg[1] /= myHoles.length; avg[2] /= myHoles.length;
      const W = add3(avg, [side * (9 + retreat * 12), -2, 6 + retreat * 10]);
      const S = add3(avg, [side * 24, -18, -10]);
      drawArm(P, S, W, [side * 0.6, -0.8, 0], 22, 20, 0.95);
      drawPalm(P, W, norm3(sub3(avg, W)), [0, 1, 0], [0.8, 0.8, 0.8]);
      const shown = myHoles;
      shown.forEach((hl, idx) => {
        const down = Boolean(isPlaying && stateByHole.get(hl));
        /** @type {TableVec3} */
        const tip = [hl[0] ?? 0, hl[1] ?? 0, (hl[2] ?? 0) + (down ? 0.3 : 1.9) + retreat * 8];
        const h6 = hl[6];
        if (down && hl.length >= 11 && h6 != null) {
          const mv = g.more(h6);
          tip[0] += (hl[8] ?? 0) * mv;
          tip[1] += (hl[9] ?? 0) * mv;
          tip[2] += (hl[10] ?? 0) * mv;
        }
        const kn = add3(W, [0, (1 - idx / Math.max(1, shown.length - 1) * 2) * 2.6, 0]);
        drawFinger(P, kn, tip, [0, 0, 1], down, 0.34);
      });
    }
  } else {
    // Pan-pipes / blown-bottle / harmonica: two supporting hands at the ends
    for (let h = 0; h < 2; ++h) {
      const side = h ? 1 : -1;
      /** @type {TableVec3} */
      const end = [side > 0 ? b.hi[0] + 2 : b.lo[0] - 2, b.c[1], b.c[2] + 3 + retreat * 10];
      /** @type {TableVec3} */
      const S = [end[0] + side * 16, Math.max(40, end[1] - 24), end[2] - 12];
      drawArm(P, S, end, [side * 0.5, -0.8, 0], 22, 20, 0.95);
      drawPalm(P, end, [-side, 0, 0], [0, 1, 0], [0.8, 0.8, 0.8]);
    }
  }
}

/** 6. BRASS & SLIDE ROBOT (breath at mouth + LEFT support hand + RIGHT valve fingers or slide hand!)
 * @param {RobotPen} P @param {TableThing} _t @param {StandThingArg} g @param {TablePlayMapSpec} play @param {readonly number[]} notes @param {number} retreat */
function drawBrassRobot(P, _t, g, play, notes, retreat) {
  const PM = root.S88TablePlayMap;
  /** @type {Vec3Read} */
  const mouth = play.mouth || [0, 145, 0];
  const isPlaying = notes.length > 0 && retreat < 0.4;

  // Breath bellows & lips at mouthpiece
  const pulse = isPlaying ? .14 : 0;
  P.part('lips', LEATHER, HIDE, { x: mouth[0] - 1.6 - retreat * 6, y: mouth[1], z: mouth[2], size: [0.82, 0.82 + pulse, 0.82] });
  P.part('bellows', LEATHER, [0.36, 0.14, 0.08], { x: mouth[0] - 6.2 - retreat * 8, y: mouth[1], z: mouth[2], size: [0.72 - pulse * 0.4, 0.72 + pulse * 0.4, 0.72] });

  const assigned = PM.assign(play, notes, g.action || undefined);
  // Left hand supports horn / leadpipe
  /** @type {Vec3Read} */
  const hold = play.hold || [mouth[0] + 15, mouth[1] - 6, mouth[2]];
  const lW = add3(hold, [0, -5 - retreat * 6, 4 + retreat * 8]);
  const lS = add3(hold, [-14, -24, -14]);
  drawArm(P, lS, lW, [-0.4, -0.85, 0], 22, 20, 0.95);
  drawPalm(P, lW, norm3(sub3(hold, lW)), [0, 1, 0], [0.82, 0.82, 0.82]);

  // Right hand: trombone slide OR piston valves!
  if (play.slide) {
    const target = assigned.right[0]?.at || play.slide.at;

    const grip = add3(target, [0, -1, 2.5 + retreat * 10]);
    const rS = add3(play.slide.at, [18, -24, 18]);
    drawArm(P, rS, grip, [0.3, -0.85, 0.4], 28, 28, 1.0);
    drawPalm(P, grip, norm3(sub3(target, grip)), [0, 1, 0], [0.82, 0.82, 0.82]);
    for (let f = 0; f < 3; ++f) drawFinger(P, add3(grip, [0, (f - 1) * 1.2, 0]), add3(target, [0, (f - 1) * 1.3, retreat * 8]), [0, 0, 1], true, 0.36);
  } else if (play.valves && play.valves.length) {
    const vs = play.valves;
    const midV = vs[Math.floor(vs.length / 2)];
    if (!midV) return;
    const mv0 = midV[0] ?? 0, mv1 = midV[1] ?? 0, mv2 = midV[2] ?? 0;
    /** @type {TableVec3} */
    const rW = [mv0, mv1 + 5 + retreat * 10, mv2 + 8 + retreat * 10];
    /** @type {TableVec3} */
    const rS = [mv0 + 18, mv1 - 18, mv2 + 18];
    drawArm(P, rS, rW, [0.4, -0.8, 0.4], 24, 22, 0.95);
    drawPalm(P, rW, norm3(sub3([mv0, mv1, mv2], rW)), [0, 1, 0], [0.82, 0.82, 0.82]);
    vs.forEach((v, i) => {
      const down = Boolean(isPlaying && assigned.right[i]?.down);
      const chVal = g.action?.channels?.[i + 1] ?? 0;
      /** @type {TableVec3} */
      const tip = [v[0] ?? 0, (v[1] ?? 0) + (down ? .45 - (v[3] ?? 0) * chVal : 1.4) + retreat * 8, v[2] ?? 0];
      if (down && v[4]) {
        // A horn's thumb lever traces an arc around its hinge.
        const angle = (v[5] ?? 0) * chVal;
        tip[1] = (v[1] ?? 0) + .45 + v[4] * (Math.cos(angle) - 1);
        tip[2] += v[4] * Math.sin(angle);
      }
      const kn = add3(rW, [(i - 1) * 2.1, 0, -2.5]);
      drawFinger(P, kn, tip, [0, 1, 0], down, 0.38);
    });
  }
}

// A control vector is expressed in the moving member's mount.
/** @param {TableVec3} at @param {{ vector?: number, basis?: ReadonlyArray<readonly [number, number, number]> }} tool @param {StandThingArg} g @param {Vec3Read} [offset] */
function moveGrip(at, tool, g, offset) {
  const vec = tool.vector ?? 0;
  for (let i = 0; i < 3; ++i) {
    const d = g.more(vec + i) + (offset?.[i] || 0);
    if (tool.basis) {
      const row = tool.basis[i];
      if (row) { at[0] += d * row[0]; at[1] += d * row[1]; at[2] += d * row[2]; }
    } else if (i === 0) at[0] += d;
    else if (i === 1) at[1] += d;
    else at[2] += d;
  }
}

/** 7. MALLETS / STICKS / HANDS / THUMBS / PEDAL ROBOT (struck bars, bells, drums, cymbals, kalimba, kick)
 * @param {RobotPen} P @param {TableThing} _t @param {StandThingArg} g @param {TablePlayMapSpec} play @param {readonly number[]} notes @param {number} retreat */
function drawStruckRobot(P, _t, g, play, notes, retreat) {
  const PM = root.S88TablePlayMap;
  const b = PM.bounds(play);
  const mode = play.player; // 'mallets' | 'sticks' | 'hands' | 'thumbs' | 'pedal'
  const isPlaying = notes.length > 0 && retreat < 0.4;

  // Kick drum pedal foot!
  if (mode === 'pedal') {
    /** @type {Vec3Read} */
    const ped = play.pedal || [b.lo[0] - 18, 6, 0];
    // Both kick pedals pivot at the heel of a 21 x .8 cm board.
    const tip = .09 * (1 - g.more(0)), c = Math.cos(tip), s = Math.sin(tip);
    const x = ped[0] - 10.5 + 10.5 * c - .4 * s - retreat * 14;
    const y = ped[1] + 10.5 * s + .4 * c + retreat * 4;
    /** @type {TableVec3} */
    const ankle = [x - 4 * c - 4 * s, y - 4 * s + 4 * c, ped[2]];
    P.part('shoe', WALNUT, null, { x, y, z: ped[2], tip });
    link(P, [ankle[0] - 8, 38, ankle[2]], ankle, 1.4, BRASS, 'shaft');
    joint(P, ankle, 1.8, AGED);
    return;
  }

  // Where the drawing has its own tools, grip those very shafts.
  if (play.grips) {
    for (let i = 0; i < play.grips.length; ++i) {
      const tool = play.grips[i];
      if (!tool) continue;
      const { at, vector, channel } = tool;
      /** @type {TableVec3} */
      const grip = [at[0], at[1], at[2]];
      if (vector != null) moveGrip(grip, tool, g);
      const side = at[0] < 0 ? -1 : 1;
      const small = mode === 'thumbs';
      const W = add3(grip, [side * (small ? 4 : 6), 2, 4]);
      const S = add3(at, [side * 13, -18, 13]);
      drawArm(P, S, W, [side, -.8, 0], 20, 18, small ? .68 : .95);
      link(P, [S[0], 0, S[2]], S, .85, STEEL, 'steel');
      drawPalm(P, W, sub3(grip, W), [0, 1, 0], small ? [.55, .55, .55] : [.78, .78, .78]);
      for (let f = -1; f <= 1; ++f) {
        drawFinger(P, add3(W, [0, 0, f]), add3(grip, [0, .55, f]), [0, 1, 0], channel != null && !!g.more(channel), .34);
      }
    }
    return;
  }
  const dip = +isPlaying;
  const assigned = PM.assign(play, notes, g.action || undefined);
  const alongZ = play.axis === 'z';
  const uprightFace = play.up && Math.abs(play.up[1]) < 0.5;
  /** @type {TableVec3} */
  const playerDir = alongZ ? [-1, 0, 0] : [0, 0, 1];
  /** @type {TableVec3} */
  const rightDir = alongZ ? [0, 0, 1] : [1, 0, 0];

  const [lo, hi] = play.range || [48, 84];
  const mid = Math.round((lo + hi) / 2);
  const leftHome = play.heads?.length === 1
    ? add3(PM.spot(play, 'key', lo), mul3(rightDir, -4.5))
    : PM.spot(play, 'key', Math.max(lo, mid - 5));
  const rightHome = play.heads?.length === 1
    ? add3(PM.spot(play, 'key', lo), mul3(rightDir, 4.5))
    : PM.spot(play, 'key', Math.min(hi, mid + 5));

  for (let h = 0; h < 2; ++h) {
    const side = h ? 1 : -1;
    const hits = h ? assigned.right : assigned.left;
    const firstHit = hits[0];
    const target = firstHit ? firstHit.at : (h ? rightHome : leftHome);
    const active = hits.length > 0 && retreat < 0.4;
    const lift = (mode === 'mallets' ? 1.52 : 0) + (active ? (1 - dip) * 4.5 : 6.5);

    const headWant = uprightFace
      ? add3(target, add3(mul3(playerDir, 3 + lift + retreat * 16), [0, 0, 0]))
      : add3(target, add3([0, lift + retreat * 10, 0], mul3(playerDir, retreat * 14)));
    const H = headWant;

    const isThumb = mode === 'thumbs';
    const wristOff = mode === 'mallets' || mode === 'sticks'
      ? add3(mul3(playerDir, 24 + retreat * 12), add3(mul3(rightDir, side * 7), [0, uprightFace ? -6 : 6, 0]))
      : isThumb
        ? add3(mul3(playerDir, 4 + retreat * 10), add3(mul3(rightDir, side * 8.5), [0, 1.2, 0]))
        : add3(mul3(playerDir, 9 + retreat * 12), add3(mul3(rightDir, side * 4), [0, 4, 0]));
    const W = add3(H, wristOff);
    const S = add3(W, add3(mul3(playerDir, 10), add3(mul3(rightDir, side * 12), [0, -24, 0])));
    drawArm(P, S, W, add3(mul3(rightDir, side * 0.5), [0, -0.85, 0]), 24, 22, isThumb ? 0.78 : 1.05);
    link(P, [S[0], 0, S[2]], S, 0.9, STEEL, 'steel');
    P.part('collar', AGED, null, { x: S[0], y: 0, z: S[2], size: 0.75 });
    /** @type {TableVec3} */
    const pSc = isThumb ? [0.55, 0.55, 0.55] : [0.85, 0.85, 0.85];
    drawPalm(P, W, norm3(sub3(H, W)), [0, 1, 0], pSc);

    if (mode === 'mallets') {
      link(P, W, H, 0.42, WALNUT, 'rod');
      P.part('mallet', FELT, null, { x: H[0], y: H[1], z: H[2], size: 0.95 });
    } else if (mode === 'sticks') {
      link(P, W, H, 0.52, WALNUT, 'stick');
    } else {
      // Hand drums (bongo, conga, tabla, dhol, kendang, mridangam, tambourine) or kalimba thumbs
      const nF = mode === 'thumbs' ? 1 : 4;
      for (let f = 0; f < nF; ++f) {
        const off = (f - (nF - 1) / 2) * 1.5;
        drawFinger(P, add3(W, mul3(rightDir, off)), add3(H, mul3(rightDir, off)), [0, 1, 0], active, mode === 'thumbs' ? 0.55 : 0.42);
      }
    }
  }
}

/** 8. ACCORDION / BANDONEON ROBOT (left hand on bass strap/buttons + right hand on treble keys/buttons)
 * @param {RobotPen} P @param {TableThing} t @param {StandThingArg} g @param {TablePlayMapSpec} play @param {readonly number[]} notes @param {number} retreat */
function drawAccordionRobot(P, t, g, play, notes, retreat) {
  const PM = root.S88TablePlayMap;
  const assigned = PM.assign(play, notes, g.action || undefined);
  const [lo, hi] = play.range || [48, 90];
  const rTarget = assigned.right[0]?.at || PM.spot(play, 'key', Math.round((lo + hi) * 0.6));
  /** @type {Vec3Read} */
  const lTarget = typeof play.bass === 'object' && play.bass ? play.bass : (assigned.left[0]?.at || PM.spot(play, 'key', Math.round((lo + hi) * 0.35)));

  for (let h = 0; h < 2; ++h) {
    const side = h ? -1 : 1; // right keys are at -x on accordion, left bass at +x (or opposite on bandoneon)
    const target = h ? rTarget : lTarget;
    const xDir = target[0] < 0 ? -1 : 1;
    /** @type {TableVec3} */
    const wantW = [target[0] + xDir * (9 + retreat * 14), target[1], target[2] + 6 + retreat * 10];
    const W = wantW;
    /** @type {TableVec3} */
    const S = [W[0] + xDir * 14, Math.max(38, W[1] - 24), W[2] - 10];
    drawArm(P, S, W, [xDir * 0.6, -0.8, 0], 24, 22, 1.0);
    link(P, [S[0], 0, S[2]], S, 0.9, STEEL, 'steel');
    drawPalm(P, W, norm3(sub3(target, W)), [0, 1, 0], [0.85, 0.85, 0.85]);
    const hits = h ? assigned.right : assigned.left;
    for (let f = 0; f < 5; ++f) {
      const hit = hits[f];
      const tip = hit ? hit.at : add3(target, [xDir * 2.2, (f - 2) * 2.1, 2]);
      if (hit && hit.note != null && t.kind === 'bandoneon') {
        const i = hit.note - lo;
        tip[0] += (i < 33 ? -10.98 : .48) * g.more(72 + i) + Math.sign(tip[0]) * .71;
      }
      drawFinger(P, add3(W, [0, (f - 2) * 1.3, 0]), tip, [xDir, 0, 1], !!hit, 0.38);
    }
    void side;
  }
}

/** Decide whether a Room thing should receive our shared robot player.
 * @param {TableThing} t @param {TableLookSpec | null | undefined} look @param {TableState} state */
function wantsRobot(t, look, state) {
  const play = look?.play;
  if (!play || !play.player || play.player === 'self' || play.player === 'builtin') return false;
  // If an explicit standalone robot thing is already in the Room next to a piano, let that robot play it!
  if (t.kind === 'piano') for (const x of state.things) {
    if (x.kind === 'robot' && root.S88?.status?.tabletop?.things?.[x.slot]?.[14] === t.slot) return false;
  }
  return true;
}

/** Draw the shared robot player for thing `t` inside `stand.js`'s `solids()` pass.
 *  Called only on a change of pose.
 * @param {RobotPen} P @param {TableThing} t @param {StandThingArg} g @param {TableLookSpec | null | undefined} look @param {TableState} state */
function draw(P, t, g, look, state) {
  if (!wantsRobot(t, look, state) || !look?.play || !g.action) return false;
  const play = look.play;
  const k = g.action;
  const notes = k.notes;
  const retreat = k.touching && !notes.length ? 1 : 0;
  const p = play.player;
  if (p === 'keys') drawKeyboardRobot(P, t, g, play, notes, retreat);
  else if (p === 'accordion') drawAccordionRobot(P, t, g, play, notes, retreat);
  else if (p === 'bowed') drawBowedRobot(P, t, g, play, notes, retreat);
  else if (p === 'plucked') drawPluckedRobot(P, t, g, play, notes, retreat);
  else if (p === 'harp') drawHarpRobot(P, t, g, play, notes, retreat);
  else if (p === 'winds') drawWindRobot(P, t, g, play, notes, retreat);
  else if (p === 'brass' || p === 'slide') drawBrassRobot(P, t, g, play, notes, retreat);
  else drawStruckRobot(P, t, g, play, notes, retreat);
  return true;
}

root.S88TableRobot = { shapes, draw, prepare, wantsRobot };
})(typeof window !== 'undefined' ? window : globalThis);
