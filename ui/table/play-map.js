// ONE SHARED PLAY MAP for every playable instrument in the Room.
// Generated from each instrument's own parts (tools/play-map.mjs) or declared by hand-written looks.
// Both your finger (piano-hand.js, page.js) and the shared robot kit (robot-kit.js) read this map:
//   touch(play, up, t, only, ray) -> hit record { is, key, how, vel, deep, x, y, z, manual, mode, ... } | null
//   spot(play, what, k)           -> [x, y, z] in local instrument centimetres where note k is played
//   close(play, what, at, wide)   -> { pts, pitch, turn } camera framing facing the playing surface
//   assign(play, notes, opts)     -> { left, right, bow, breath, pedal } hand & finger assignments
//   notes(play)                   -> ordered playable MIDI notes for keyboard & screen readers
//   bind(play, extra)             -> { play, wide, spot, close, touch } mixin for S88TableLook
// Defines window.S88TablePlayMap.
(function (/** @type {typeof globalThis} */ root) {
'use strict';

/** @typedef {{ from: TableVec3, dir: TableVec3 }} PlayMapRay */
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const PI = Math.PI;
/** @param {readonly [number, number, number]} a @param {readonly [number, number, number]} b @returns {TableVec3} */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** @param {readonly [number, number, number]} a @param {readonly [number, number, number]} b */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** @param {readonly [number, number, number]} a @param {readonly [number, number, number]} b @param {number} t @returns {TableVec3} */
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Ray-AABB intersection. Returns entry t > 0 and hit point, or null.
 * @param {PlayMapRay} ray @param {number} cx @param {number} cy @param {number} cz @param {number} hx @param {number} hy @param {number} hz @returns {{ t: number, p: TableVec3 } | null} */
function rayBox(ray, cx, cy, cz, hx, hy, hz) {
  let tmin = -1e9, tmax = 1e9;
  const o = ray.from, d = ray.dir;
  /** @type {TableVec3} */
  const c = [cx, cy, cz];
  /** @type {TableVec3} */
  const h = [hx, hy, hz];
  for (let i = 0; i < 3; ++i) {
    const di = d[i] ?? 0, oi = o[i] ?? 0, ci = c[i] ?? 0, hi = h[i] ?? 0;
    if (Math.abs(di) < 1e-8) {
      if (oi < ci - hi || oi > ci + hi) return null;
    } else {
      let t1 = (ci - hi - oi) / di, t2 = (ci + hi - oi) / di;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  if (tmax < 0) return null;
  const t = tmin > 0 ? tmin : tmax;
  return { t, p: [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t] };
}

/** Closest approach between 3D ray (from, dir) and line segment [a, b]. Returns { dist, u, t, p }.
 * @param {PlayMapRay} ray @param {readonly [number, number, number]} a @param {readonly [number, number, number]} b @returns {{ dist: number, u: number, t: number, p: TableVec3 }} */
function raySegment(ray, a, b) {
  const u = ray.dir, v = sub(b, a), w = sub(ray.from, a);
  const A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w);
  const denom = A * C - B * B;
  let sc, tc;
  if (denom < 1e-8) {
    sc = 0;
    tc = C > 1e-8 ? clamp(E / C, 0, 1) : 0;
  } else {
    sc = (B * E - C * D) / denom;
    tc = (A * E - B * D) / denom;
    if (tc < 0) { tc = 0; sc = A > 1e-8 ? -D / A : 0; }
    else if (tc > 1) { tc = 1; sc = A > 1e-8 ? (B - D) / A : 0; }
  }
  if (sc < 0) {
    sc = 0;
    tc = C > 1e-8 ? clamp(E / C, 0, 1) : 0;
  }
  /** @type {TableVec3} */
  const rp = [ray.from[0] + u[0] * sc, ray.from[1] + u[1] * sc, ray.from[2] + u[2] * sc];
  const sp = lerp3(a, b, tc);
  return { dist: Math.hypot(rp[0] - sp[0], rp[1] - sp[1], rp[2] - sp[2]), u: tc, t: sc, p: sp };
}

/** Closest distance from 3D ray to point q. Returns { dist, t }.
 * @param {PlayMapRay} ray @param {readonly [number, number, number]} q */
function rayPoint(ray, q) {
  const d = ray.dir, dd = dot(d, d) || 1;
  const t = Math.max(0, dot(sub(q, ray.from), d) / dd);
  /** @type {TableVec3} */
  const rp = [ray.from[0] + d[0] * t, ray.from[1] + d[1] * t, ray.from[2] + d[2] * t];
  return { dist: Math.hypot(rp[0] - q[0], rp[1] - q[1], rp[2] - q[2]), t };
}

/** Ray-plane intersection for a disc centered at c with normal n.
 * @param {PlayMapRay} ray @param {readonly [number, number, number]} c @param {readonly [number, number, number]} n @returns {{ t: number, p: TableVec3 } | null} */
function rayPlane(ray, c, n) {
  const denom = dot(ray.dir, n);
  if (Math.abs(denom) < 1e-6) return null;
  const t = dot(sub(c, ray.from), n) / denom;
  if (t < 0) return null;
  return { t, p: [ray.from[0] + ray.dir[0] * t, ray.from[1] + ray.dir[1] * t, ray.from[2] + ray.dir[2] * t] };
}

/** Bounding box of all playable elements in play map.
 * @param {TablePlayMapSpec} play @returns {TablePlayMapBounds} */
function bounds(play) {
  /** @type {TableVec3} */
  const lo = [1e9, 1e9, 1e9];
  /** @type {TableVec3} */
  const hi = [-1e9, -1e9, -1e9];
  const add = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, rx = 0, ry = 0, rz = 0) => {
    if (x - rx < lo[0]) lo[0] = x - rx;
    if (y - ry < lo[1]) lo[1] = y - ry;
    if (z - rz < lo[2]) lo[2] = z - rz;
    if (x + rx > hi[0]) hi[0] = x + rx;
    if (y + ry > hi[1]) hi[1] = y + ry;
    if (z + rz > hi[2]) hi[2] = z + rz;
  };
  if (play.items) for (const it of play.items) add(it[1] ?? 0, it[2] ?? 0, it[3] ?? 0, (it[4] ?? 0) / 2, (it[5] ?? 0) / 2, (it[6] ?? 0) / 2);
  if (play.strings) for (const s of play.strings) { add(s[1] ?? 0, s[2] ?? 0, s[3] ?? 0, 1, 1, 1); add(s[4] ?? 0, s[5] ?? 0, s[6] ?? 0, 1, 1, 1); }
  if (play.holes) for (const h of play.holes) { const hr = (h[3] ?? 0) + 1; add(h[0] ?? 0, h[1] ?? 0, h[2] ?? 0, hr, hr, hr); }
  if (play.valves) for (const v of play.valves) add(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, 2, 2, 2);
  if (play.slide) {
    const s = play.slide;
    add(s.at[0], s.at[1], s.at[2], 4, 4, 4);
    add(s.at[0] + s.dir[0] * s.span, s.at[1] + s.dir[1] * s.span, s.at[2] + s.dir[2] * s.span, 4, 4, 4);
  }
  if (play.heads) for (const h of play.heads) { const hr = h[4] ?? 0; add(h[1] ?? 0, h[2] ?? 0, h[3] ?? 0, hr, hr * 0.4, hr); }
  if (lo[0] > hi[0]) return { lo: [-15, 65, -15], hi: [15, 85, 15], c: [0, 75, 0], s: [30, 20, 30] };
  return {
    lo, hi,
    c: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2],
    s: [Math.max(4, hi[0] - lo[0]), Math.max(4, hi[1] - lo[1]), Math.max(4, hi[2] - lo[2])],
  };
}

/** Standard brass 3-valve fingering table by semitone below open harmonic (0..6). */
const VALVE_COMBO = [[], [2], [1], [1, 2], [2, 3], [1, 3], [1, 2, 3]];

/** Choose the best string and stop fraction for MIDI note k on a string map.
 * @param {TablePlayMapSpec} play @param {number} k */
function pickString(play, k) {
  const list = play.strings;
  if (!list || !list.length) return null;
  if (!play.frets) {
    // Open strings (harp, koto, dulcimer): nearest note
    let best = 0, bestD = 1e9;
    for (let i = 0; i < list.length; ++i) {
      const s = list[i];
      if (!s) continue;
      const d = Math.abs((s[0] ?? 0) - k);
      if (d < bestD) { bestD = d; best = i; }
    }
    const bestS = list[best];
    return bestS ? { index: best, s: bestS, semi: 0, frac: 0.35 } : null;
  }
  // Prefer the highest open string <= k (lowest comfortable fret position!)
  let best = -1, bestSemi = 1e9;
  for (let i = 0; i < list.length; ++i) {
    const s = list[i];
    if (!s) continue;
    const semi = k - (s[0] ?? 0);
    if (semi >= 0 && semi <= play.frets && semi < bestSemi) {
      bestSemi = semi; best = i;
    }
  }
  if (best < 0) {
    // Clamp to nearest string
    best = k < (list[0]?.[0] ?? 0) ? 0 : list.length - 1;
    bestSemi = clamp(k - (list[best]?.[0] ?? 0), 0, play.frets);
  }
  const bestS = list[best];
  if (!bestS) return null;
  const frac = bestSemi === 0 ? 0 : 1 - Math.pow(2, -bestSemi / 12);
  return { index: best, s: bestS, semi: bestSemi, frac };
}

/** Where a MIDI note is played in instrument local space: [x, y, z].
 * @param {TablePlayMapSpec | null | undefined} play @param {string} what @param {number | string} [k] @param {number | null} [manual] @returns {TableVec3} */
function spot(play, what, k, manual) {
  if (!play) return [0, 75, 0];
  const note = typeof k === 'number' ? k : (play.range ? Math.round((play.range[0] + play.range[1]) / 2) : 60);
  if (play.items && play.items.length) {
    let best = play.items[0], bestD = 1e9;
    if (!best) return [0, 75, 0];
    for (const it of play.items) {
      const mPen = manual != null ? (it[8] === manual ? 0 : 100) : (it[8] ? 0.01 : 0);
      const d = Math.abs((it[0] ?? 0) - note) + mPen;
      if (d < bestD) { bestD = d; best = it; }
    }
    /** @type {readonly [number, number, number]} */
    const up = play.up || [0, 1, 0];
    const b1 = best[1] ?? 0, b2 = best[2] ?? 0, b3 = best[3] ?? 0, b4 = best[4] ?? 0, b5 = best[5] ?? 0, b6 = best[6] ?? 0, b7 = best[7] ?? 0;
    const isSharp = (b7 & 1) !== 0;
    // For piano/clavkeys white keys (axis === 'z'), place the touch spot on the front pad clear of adjacent sharps
    const white = play.kind === 'keys' && !isSharp;
    const shift = white && play.axis === 'z' ? -b4 * .28 : 0;
    const front = white && play.player === 'keys' && !play.axis ? b6 * .29 : 0;
    /** @type {readonly [number, number, number]} */
    const normal = play.player === 'accordion' && (b7 & 2) ? [Math.sign(b1), 0, 0] : up;
    return [b1 + shift + normal[0] * b4 / 2, b2 + (play.axis === 'z' && play.player === 'keys' ? 0 : normal[1] * b5 / 2), b3 + front + normal[2] * b6 / 2];
  }
  if (play.strings && play.strings.length) {
    const hit = pickString(play, note);
    if (!hit) return bounds(play).c;
    const s = hit.s;
    if (what === 'contact') return [s[7] ?? 0, s[8] ?? 0, s[9] ?? 0];
    /** @type {TableVec3} */
    const nut = [s[1] ?? 0, s[2] ?? 0, s[3] ?? 0];
    /** @type {TableVec3} */
    const bridge = [s[4] ?? 0, s[5] ?? 0, s[6] ?? 0];
    return lerp3(nut, bridge, play.frets ? hit.frac : 0.35);
  }
  if (play.slide) {
    const [lo, hi] = play.range || [40, 72];
    const f = clamp((hi - note) / Math.max(1, hi - lo), 0, 1);
    const sl = play.slide;
    const travel = sl.span * f;
    return [sl.at[0] + sl.dir[0] * travel, sl.at[1] + sl.dir[1] * travel, sl.at[2] + sl.dir[2] * sl.span * f];
  }
  if (play.valves && play.valves.length) {
    const combo = VALVE_COMBO[((note % 7) + 7) % 7] || [];
    const v = play.valves[Math.min(play.valves.length - 1, (combo[0] || 1) - 1)];
    return v ? [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0] : bounds(play).c;
  }
  if (play.holes && play.holes.length) {
    const [lo, hi] = play.range || [60, 84];
    const f = clamp((hi - note) / Math.max(1, hi - lo), 0, 1);
    const idx = Math.min(play.holes.length - 1, Math.round(f * (play.holes.length - 1)));
    const h = play.holes[idx];
    return h ? [h[0] ?? 0, h[1] ?? 0, h[2] ?? 0] : bounds(play).c;
  }
  if (play.heads && play.heads.length) {
    let best = play.heads[0], bestD = 1e9;
    if (!best) return bounds(play).c;
    for (const h of play.heads) {
      const d = Math.abs((h[0] ?? 0) - note);
      if (d < bestD) { bestD = d; best = h; }
    }
    return [best[1] ?? 0, best[2] ?? 0, best[3] ?? 0];
  }
  return bounds(play).c;
}

/** Hit-test the playable surface from a 3D local ray (and/or horizontal plane callback up(h)).
 * @param {TablePlayMapSpec | null | undefined} play @param {(h: number) => TableVec2 | null} up @param {StandTouchContext | null | undefined} t @param {string} [only] @param {PlayMapRay | null} [ray] @returns {StandTouchHit | null} */
function touch(play, up, t, only, ray) {
  if (!play || only === 'strings') return null;
  const px = Math.max(0.5, t?.px || 6);
  const pad = clamp(5 / px, 0.25, 2.2);

  // ---- 1. KEYS / BARS / BELLS / BUTTONS / TINES
  if (play.items && play.items.length) {
    const items = play.items;
    const isAlongZ = play.axis === 'z';
    const isVert = play.up && Math.abs(play.up[1]) < 0.5;
    if (ray) {
      // Pass 1: sharps / black / upper row first (with slight priority so black keys win over white)
      for (const pass of [1, 0]) {
        /** @type {{ it: readonly number[], p: TableVec3 } | null} */
        let best = null;
        let bestT = 1e9;
        for (let i = 0; i < items.length; ++i) {
          const it = items[i];
          if (!it) continue;
          const isSharp = ((it[7] ?? 0) & 1) !== 0;
          if (pass === 1 ? !isSharp : isSharp) continue;
          const kPad = isSharp ? Math.min(0.12, pad * 0.15) : Math.min(0.45, pad * 0.35);
          const hx = (it[4] ?? 0) / 2 + (isAlongZ ? kPad * 0.5 : kPad);
          const hy = Math.max(0.7, (it[5] ?? 0) / 2) + pad * 0.35;
          const hz = (it[6] ?? 0) / 2 + (isAlongZ ? kPad : kPad * 0.5);
          const h = rayBox(ray, it[1] ?? 0, it[2] ?? 0, it[3] ?? 0, hx, hy, hz);
          if (h && h.t < bestT) {
            bestT = h.t;
            best = { it, p: h.p };
          }
        }
        if (best) {
          const { it, p } = best;
          const i0 = it[0] ?? 0, i1 = it[1] ?? 0, i2 = it[2] ?? 0, i3 = it[3] ?? 0, i4 = it[4] ?? 0, i5 = it[5] ?? 0, i6 = it[6] ?? 0;
          // Velocity ("how"): front of key/bar = louder (1.0), back = softer (0.25)
          let how = 0.72, deep = 0.8;
          if (isAlongZ) {
            how = clamp((i1 + i4 / 2 - p[0]) / Math.max(2, i4), 0.15, 1);
            deep = i6 / 2 - Math.abs(p[2] - i3);
          } else if (isVert) {
            how = clamp(0.5 + (p[2] - i3) / Math.max(2, i6), 0.2, 1);
            deep = Math.max(i4, i5) / 2 - Math.min(Math.abs(p[0] - i1), Math.abs(p[1] - i2));
          } else {
            how = clamp(0.5 + (p[2] - i3) / Math.max(2, i6), 0.15, 1);
            deep = i4 / 2 - Math.abs(p[0] - i1);
          }
          return {
            is: 'key', mode: play.kind === 'keys' ? 'key' : 'bar',
            key: i0, how, vel: Math.round(36 + 88 * how),
            deep: Math.max(0, deep + 0.35),
            x: p[0], y: p[1], z: isAlongZ ? p[2] : p[0],
            manual: it[8] || 0,
          };
        }
      }
      return null;
    }
    // Fallback without 3D ray (horizontal plane up(h))
    for (const pass of [1, 0]) {
      /** @type {readonly number[] | null} */
      let best = null;
      let bestD = 1e9;
      /** @type {TableVec2 | null} */
      let hitP = null;
      for (const it of items) {
        const isSharp = ((it[7] ?? 0) & 1) !== 0;
        if (pass === 1 ? !isSharp : isSharp) continue;
        const i1 = it[1] ?? 0, i2 = it[2] ?? 0, i3 = it[3] ?? 0, i4 = it[4] ?? 0, i5 = it[5] ?? 0, i6 = it[6] ?? 0;
        const p = up(i2 + i5 / 2);
        if (!p) continue;
        const kPad = isSharp ? 0.08 : clamp(6 / px, 0.25, 1.4);
        const dx = Math.abs(p[0] - i1) - i4 / 2;
        const dz = Math.abs(p[1] - i3) - i6 / 2;
        const xOk = dx < (isAlongZ ? 0.45 : kPad), zOk = dz < (isAlongZ ? kPad : 0.45);
        if (xOk && zOk) {
          const d = isAlongZ ? dz : dx;
          if (d < bestD) { bestD = d; best = it; hitP = p; }
        }
      }
      if (best && hitP) {
        const b0 = best[0] ?? 0, b1 = best[1] ?? 0, b2 = best[2] ?? 0, b3 = best[3] ?? 0, b4 = best[4] ?? 0, b5 = best[5] ?? 0, b6 = best[6] ?? 0;
        const how = isAlongZ
          ? clamp((b1 + b4 / 2 - hitP[0]) / Math.max(2, b4), 0.15, 1)
          : clamp(0.5 + (hitP[1] - b3) / Math.max(2, b6), 0.15, 1);
        return {
          is: 'key', mode: play.kind === 'keys' ? 'key' : 'bar',
          key: b0, how, vel: Math.round(36 + 88 * how),
          deep: Math.max(0.4, -bestD + 0.35),
          x: hitP[0], y: b2 + b5 / 2, z: isAlongZ ? hitP[1] : hitP[0],
          manual: best[8] || 0,
        };
      }
    }
    return null;
  }

  // ---- 2. STRINGS (bowed, guitars, basses, harp, koto, dulcimer, sitar, oud, etc.)
  if (play.strings && play.strings.length && ray) {
    const tol = clamp(12 / px, 1.3, 3.6);
    /** @type {{ i: number, s: readonly number[], h: { dist: number, u: number, t: number, p: TableVec3 } } | null} */
    let best = null;
    let bestScore = 1e9;
    for (let i = 0; i < play.strings.length; ++i) {
      const s = play.strings[i];
      if (!s) continue;
      /** @type {TableVec3} */
      const nut = [s[1] ?? 0, s[2] ?? 0, s[3] ?? 0];
      /** @type {TableVec3} */
      const bridge = [s[4] ?? 0, s[5] ?? 0, s[6] ?? 0];
      const h = raySegment(ray, nut, bridge);
      if (h.dist < tol) {
        const score = h.dist + h.t * 0.002;
        if (score < bestScore) { bestScore = score; best = { i, s, h }; }
      }
    }
    if (!best) return null;
    const { i, s, h } = best;
    let note = s[0] ?? 0, fret = 0;
    if ((play.frets ?? 0) > 0 && h.u < 0.78) {
      fret = clamp(Math.round(-12 * Math.log2(Math.max(0.15, 1 - h.u))), 0, play.frets ?? 0);
      note = (s[0] ?? 0) + fret;
    }
    const how = clamp(0.45 + 0.55 * Math.sin(h.u * PI), 0.3, 1);
    return {
      is: 'key', mode: 'string', key: note, string: i, fret, along: Math.round(h.u * 100),
      how, vel: Math.round(38 + 86 * how), deep: Math.max(0.5, tol - h.dist),
      x: h.p[0], y: h.p[1], z: h.p[0],
    };
  }

  // ---- 3. WOODWINDS (holes / keys along tube)
  if (play.holes && play.holes.length && ray) {
    const [lo, hi] = play.range || [60, 84];
    const holes = play.holes;
    const tol = clamp(14 / px, 2.2, 6.0);
    // Check direct hit on holes or the tube line from first to last hole
    let bestIdx = -1, bestDist = 1e9;
    /** @type {TableVec3 | null} */
    let hitP = null;
    for (let i = 0; i < holes.length; ++i) {
      const h = holes[i];
      if (!h) continue;
      /** @type {TableVec3} */
      const pt = [h[0] ?? 0, h[1] ?? 0, h[2] ?? 0];
      const q = rayPoint(ray, pt);
      const r = Math.max(tol, (h[3] ?? 0) + 1.5);
      if (q.dist < r && q.dist < bestDist) {
        bestDist = q.dist; bestIdx = i; hitP = pt;
      }
    }
    if (bestIdx < 0 && holes.length >= 2) {
      const h0 = holes[0], hLast = holes[holes.length - 1];
      if (h0 && hLast) {
        /** @type {TableVec3} */
        const a = [h0[0] ?? 0, h0[1] ?? 0, h0[2] ?? 0];
        /** @type {TableVec3} */
        const b = [hLast[0] ?? 0, hLast[1] ?? 0, hLast[2] ?? 0];
        const seg = raySegment(ray, a, b);
        if (seg.dist < tol * 1.15) {
          const note = Math.round(hi - seg.u * (hi - lo));
          return {
            is: 'key', mode: 'hole', key: clamp(note, lo, hi),
            how: 0.78, vel: 96, deep: 1, x: seg.p[0], y: seg.p[1], z: seg.p[0],
          };
        }
      }
    }
    if (bestIdx >= 0 && hitP) {
      const frac = holes.length > 1 ? bestIdx / (holes.length - 1) : 0.5;
      const note = Math.round(hi - frac * (hi - lo));
      return {
        is: 'key', mode: 'hole', key: clamp(note, lo, hi),
        how: 0.8, vel: 98, deep: 1, x: hitP[0], y: hitP[1], z: hitP[0],
      };
    }
    return null;
  }

  // ---- 4. BRASS (valves or trombone slide)
  if (play.slide && ray) {
    const sl = play.slide, [lo, hi] = play.range || [40, 72];
    const a = sl.at;
    /** @type {TableVec3} */
    const b = [a[0] + sl.dir[0] * sl.span, a[1] + sl.dir[1] * sl.span, a[2] + sl.dir[2] * sl.span];
    const tol = clamp(16 / px, 4.5, 10);
    const seg = raySegment(ray, a, b);
    if (seg.dist < tol) {
      const note = Math.round(hi - seg.u * (hi - lo));
      return {
        is: 'key', mode: 'slide', key: clamp(note, lo, hi),
        how: 0.82, vel: 100, deep: 1, x: seg.p[0], y: seg.p[1], z: seg.p[0],
      };
    }
    return null;
  }
  if (play.valves && play.valves.length && ray) {
    const [lo, hi] = play.range || [54, 84];
    const tol = clamp(14 / px, 3.0, 7.5);
    const v0 = play.valves[0], vLast = play.valves[play.valves.length - 1];
    if (!v0 || !vLast) return null;
    /** @type {TableVec3} */
    const a = [v0[0] ?? 0, v0[1] ?? 0, v0[2] ?? 0];
    /** @type {TableVec3} */
    const b = [vLast[0] ?? 0, vLast[1] ?? 0, vLast[2] ?? 0];
    const seg = play.valves.length > 1 ? raySegment(ray, a, b) : { ...rayPoint(ray, a), u: 0.5, p: a };
    if (seg.dist < tol) {
      // Map across valves + slight pitch span
      const mid = Math.round((lo + hi) / 2);
      const scale = [0, 2, 4, 5, 7, 9, 11, 12];
      const idx = clamp(Math.round(seg.u * (scale.length - 1)), 0, scale.length - 1);
      const note = clamp(mid - 5 + (scale[idx] ?? 0), lo, hi);
      return {
        is: 'key', mode: 'valve', key: note,
        how: 0.82, vel: 100, deep: 1, x: seg.p[0], y: seg.p[1], z: seg.p[0],
      };
    }
    return null;
  }

  // ---- 5. DRUMS & CYMBALS (skins with radial zones)
  if (play.heads && play.heads.length) {
    const extra = clamp(8 / px, 1.0, 4.0);
    /** @type {StandTouchHit | null} */
    let best = null;
    let bestT = 1e9;
    for (let i = 0; i < play.heads.length; ++i) {
      const h = play.heads[i];
      if (!h) continue;
      /** @type {TableVec3} */
      const c = [h[1] ?? 0, h[2] ?? 0, h[3] ?? 0];
      const r = h[4] ?? 0;
      /** @type {TableVec3} */
      const n = [h[5] ?? 0, h[6] ?? 0, h[7] ?? 0];
      /** @type {{ t: number, p: TableVec3 } | null} */
      let hit = null;
      if (ray) hit = rayPlane(ray, c, n);
      else if (Math.abs(n[1]) > 0.5) {
        const p2 = up(c[1]);
        if (p2) hit = { t: 1, p: [p2[0], c[1], p2[1]] };
      }
      if (!hit) continue;
      const dist = Math.hypot(hit.p[0] - c[0], hit.p[1] - c[1], hit.p[2] - c[2]);
      if (dist <= r + extra && hit.t < bestT) {
        bestT = hit.t;
        const frac = clamp(dist / Math.max(1, r), 0, 1);
        // Center hit = fuller/harder (0.95), rim hit = lighter/crisper (0.45)
        const how = clamp(0.96 - 0.5 * frac, 0.35, 1);
        const zone = frac < 0.42 ? 'center' : frac < 0.78 ? 'mid' : 'rim';
        best = {
          is: 'key', mode: 'head', key: h[0] ?? 0, head: i, zone,
          how, vel: Math.round(42 + 85 * how), deep: Math.max(0.5, r - dist + 1),
          x: hit.p[0], y: hit.p[1], z: hit.p[0],
        };
      }
    }
    return best;
  }
  return null;
}

/** Camera close-up view facing the playing surface, finger-wide on desk & phone.
 * @param {TablePlayMapSpec} play @param {string} _what @param {number | TableVec2 | null | undefined} at @param {number} wide @returns {StandCloseView} */
function close(play, _what, at, wide) {
  const b = bounds(play);
  const w = Math.min(Math.max(20, wide || 60), Math.max(26, b.s[0] + 12, b.s[2] + 12));
  const hw = w / 2;
  // Horizontal keyboards & bars along X, player standing at +Z looking toward -Z
  if (play.axis === 'z') {
    const cz = typeof at === 'number' ? clamp(at, b.lo[2] + hw * 0.5, b.hi[2] - hw * 0.5) : b.c[2];
    const x0 = b.lo[0] - 4, x1 = b.hi[0] + 8, y = b.c[1] + 2;
    return { pts: [[x0, y, cz - hw], [x0, y, cz + hw], [x1, y, cz - hw], [x1, y, cz + hw]], pitch: 0.96, turn: 0 };
  }
  // Kick drum faces -X
  if (play.front && play.front[0] < -0.5) {
    const cy = b.c[1], cz = b.c[2], x = b.c[0];
    return { pts: [[x, cy - hw * 0.6, cz - hw], [x, cy - hw * 0.6, cz + hw], [x, cy + hw * 0.6, cz - hw], [x, cy + hw * 0.6, cz + hw]], pitch: 0.35, turn: 0 };
  }
  // Upright / tilted instruments (harp, violin, guitar, cello, flute, trumpet, trombone, accordion, bells)
  const flatTop = play.kind === 'keys' && (!play.up || play.up[1] > 0.5) || play.kind === 'bars' && (!play.up || play.up[1] > 0.5) || play.kind === 'drums';
  const spanX = b.hi[0] - b.lo[0];
  const cx = typeof at === 'number' && spanX > w * 0.8 ? clamp(at, b.lo[0] + hw * 0.6, b.hi[0] - hw * 0.6) : b.c[0];
  if (flatTop) {
    const z0 = b.lo[2] - 6, z1 = b.hi[2] + 8, y = b.hi[1] + 1;
    return {
      pts: [[cx - hw, y, z1], [cx + hw, y, z1], [cx - hw, y, z0], [cx + hw, y, z0]],
      pitch: play.kind === 'drums' ? 0.82 : 0.94,
      turn: -PI / 2,
    };
  }
  // Front-facing upright/horizontal instrument viewed from +Z looking toward -Z
  const hh = Math.max(14, Math.min(b.s[1] * 0.58 + 6, hw * 0.9));
  const y0 = b.c[1] - hh, y1 = b.c[1] + hh, z = b.hi[2] + 2;
  return {
    pts: [[cx - hw, y0, z], [cx + hw, y0, z], [cx - hw, y1, z], [cx + hw, y1, z]],
    pitch: play.kind === 'strings' && (play.front?.[1] ?? 0) > 0.7 ? 0.72 : 0.28,
    turn: -PI / 2,
  };
}

/** Ordered playable MIDI notes for keyboard & screen-reader access.
 * @param {TablePlayMapSpec | null | undefined} play @returns {number[]} */
function notes(play) {
  if (!play) return [];
  if (play.items && play.items.length) {
    return [...new Set(play.items.map(it => it[0] ?? 0))].sort((a, b) => a - b);
  }
  if (play.heads && play.heads.length) {
    return [...new Set(play.heads.map(h => h[0] ?? 0))].sort((a, b) => a - b);
  }
  const [lo, hi] = play.range || [60, 72];
  /** @type {number[]} */
  const out = [];
  for (let n = lo; n <= hi; ++n) out.push(n);
  return out;
}

/**
 * Assign active MIDI notes to left & right hands, fingers, bow, breath, and pedal.
 * Shared by robot players and accessibility indicators.
 * @param {TablePlayMapSpec} play @param {readonly number[]} [activeNotes] @param {{ channels?: ArrayLike<number>, alt?: number }} [opts] @returns {TablePlayMapAssign}
 */
function assign(play, activeNotes, opts = {}) {
  const list = (activeNotes || []).slice().sort((a, b) => a - b);
  const [lo, hi] = play.range || [48, 84];
  const mid = Math.round((lo + hi) / 2);
  /** @type {TablePlayMapAssign} */
  const out = { left: [], right: [], bow: null, breath: list.length > 0, pedal: false };

  if (play.player === 'keys' || play.player === 'accordion' || play.player === 'harp') {
    // Choose a gap between hands, reserving enough free fingers on both
    // sides even for a ten-note cluster entirely above middle C.
    const count = Math.min(list.length, 10);
    let split = clamp(list.filter(n => n < mid).length, Math.max(0, count - 5), Math.min(5, count));
    if (play.bass) split = Math.max(0, count - 5);
    for (let i = 0; i < count; ++i) {
      const n = list[i];
      if (n === undefined) continue;
      const left = i < split;
      const manual = (play.manuals ?? 0) > 1 ? +left : 0;
      const at = spot(play, play.strings ? 'contact' : 'key', n, manual);
      (left ? out.left : out.right).push({ note: n, at, manual, finger: left ? 5 - split + i : i - split });
    }
    return out;
  }

  if (play.player === 'bowed') {
    const n = list[list.length - 1];
    if (n != null) {
      const pick = pickString(play, n);
      if (pick) {
        const s = pick.s;
        /** @type {TableVec3} */
        const nut = [s[1] ?? 0, s[2] ?? 0, s[3] ?? 0];
        /** @type {TableVec3} */
        const bridge = [s[4] ?? 0, s[5] ?? 0, s[6] ?? 0];
        /** @type {TableVec3} */
        const contact = [s[7] ?? 0, s[8] ?? 0, s[9] ?? 0];
        out.left.push({ note: n, string: pick.index, semi: pick.semi, frac: pick.frac, at: lerp3(nut, bridge, pick.frac), finger: clamp((pick.semi % 4) + 1, 1, 4) });
        out.bow = { string: pick.index, contact, active: true };
      }
    }
    return out;
  }

  if (play.player === 'plucked') {
    for (const n of list.slice(-4)) {
      const pick = pickString(play, n);
      if (!pick) continue;
      const s = pick.s;
      /** @type {TableVec3} */
      const nut = [s[1] ?? 0, s[2] ?? 0, s[3] ?? 0];
      /** @type {TableVec3} */
      const bridge = [s[4] ?? 0, s[5] ?? 0, s[6] ?? 0];
      /** @type {TableVec3} */
      const contact = [s[7] ?? 0, s[8] ?? 0, s[9] ?? 0];
      out.left.push({ note: n, string: pick.index, semi: pick.semi, frac: pick.frac, at: lerp3(nut, bridge, pick.frac) });
      out.right.push({ note: n, string: pick.index, at: contact });
    }
    return out;
  }

  if (play.player === 'winds') {
    const n = list[list.length - 1];
    const holes = play.holes || [];
    if (n != null && holes.length) {
      // Lower notes close more holes from top down
      const closeCount = Math.round(clamp((hi - n) / Math.max(1, hi - lo), 0, 1) * holes.length);
      for (let i = 0; i < holes.length; ++i) {
        const h = holes[i];
        if (!h) continue;
        const h5 = h[5], h6 = h[6];
        /** @type {TablePlayMapHandHit} */
        const entry = {
          hole: i,
          down: opts.channels && h6 != null ? (opts.channels[h6] ?? 0) > .5 : i < closeCount,
          at: [h[0] ?? 0, h[1] ?? 0, h[2] ?? 0],
          ...(h5 != null ? { finger: h5 } : {}),
        };
        (h[4] === 0 ? out.left : out.right).push(entry);
      }
    }
    return out;
  }

  if (play.player === 'brass' || play.player === 'slide') {
    const n = list[list.length - 1];
    if (play.hold) out.left.push({ at: [play.hold[0], play.hold[1], play.hold[2]] });
    if (play.slide) {
      const f = n != null ? clamp((hi - n) / Math.max(1, hi - lo), 0, 1) : 0;
      const sl = play.slide;
      const travel = opts.channels ? (opts.channels[1] ?? 0) : sl.span * f;
      out.right.push({ at: [sl.at[0] + sl.dir[0] * travel, sl.at[1] + sl.dir[1] * travel, sl.at[2] + sl.dir[2] * travel], frac: travel / sl.span });
    } else if (play.valves) {
      const combo = n != null ? (VALVE_COMBO[((n % 7) + 7) % 7] || []) : [];
      play.valves.forEach((v, i) => out.right.push({ valve: i, down: opts.channels ? (opts.channels[i + 1] ?? 0) > .5 : combo.includes(i + 1), at: [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0], travel: v[3] || 1.5 }));
    }
    return out;
  }

  if (play.player === 'pedal') {
    out.pedal = list.length > 0;
    return out;
  }

  // mallets / sticks / hands / thumbs
  const alt = opts.alt || 0;
  for (let i = 0; i < list.length; ++i) {
    const n = list[i];
    if (n === undefined) continue;
    const at = spot(play, play.strings ? 'contact' : 'key', n);
    if (play.heads && play.heads.length === 1) {
      ((i + alt) % 2 === 0 ? out.right : out.left).push({ note: n, at });
    } else {
      (n < mid ? out.left : out.right).push({ note: n, at });
    }
  }
  return out;
}

/** Bind a play-map specification onto a look object ({ play, wide, spot, close, touch }).
 * @param {TablePlayMapSpec} play @param {Partial<Pick<TableLookSpec, 'wide' | 'spot' | 'close' | 'touch'>>} [extra] */
function bind(play, extra = {}) {
  return {
    play,
    wide: extra.wide ?? play.wide ?? 2.35,
    spot: extra.spot || ((what, k) => spot(play, what, k)),
    close: extra.close || ((what, at, wide) => close(play, what, at, wide)),
    touch: extra.touch || ((up, t, only, ray) => touch(play, up, t, only, ray)),
  };
}

root.S88TablePlayMap = { touch, spot, close, assign, notes, bounds, bind, pickString };
})(typeof window !== 'undefined' ? window : globalThis);
