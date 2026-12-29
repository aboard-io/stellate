// Camera safety & soft occlusion for the 3D Room (NEVER INSIDE).
// Pure geometry (runs in browser and Node property tests with zero DOM/WebGL).
// Guarantees the camera eye never enters or passes through any wall, floor,
// ceiling, body, person, or moving/thrown object; stops at an understanding
// distance scaled by the object's size; slides smoothly around obstacles; and
// finds bodies standing between the eye and the chosen/locked target so they
// can fade softly out of sight. Defines window.S88RoomSafe.
(function (/** @type {typeof globalThis} */ root) {
'use strict';

/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const PHYSICAL_MIN = 12; // cm hard skin clearance so near-clip never enters any solid
const PERSON_KINDS = new Set(['singer', 'baritone', 'choristers', 'giant', 'automaton', 'robot']);

/** Characteristic size (cm) of an obstacle from its size vector or flats.
 * @param {RoomSafeObstacle} obs */
function obstacleSpan(obs) {
  if ((obs.span ?? 0) > 0) return obs.span ?? 0;
  if (obs.size && obs.size.length >= 3) return Math.max(obs.size[0], obs.size[1], obs.size[2]);
  let maxR = 8, maxH = 8;
  for (const f of obs.flats || []) {
    maxR = Math.max(maxR, (f.far || 0) * 2);
    maxH = Math.max(maxH, (f.hi || 0) - (f.lo || 0));
  }
  return Math.max(maxR, maxH);
}

/**
 * Desired clearance distance (cm) outside an obstacle's solid surface.
 * - Always >= PHYSICAL_MIN so the camera never penetrates or clips inside.
 * - Scales with the thing's size ("understanding distance") during general
 *   navigation so zooming stops where the thing is still understood.
 * - Uses a tighter (still strictly outside) clearance for the focused/locked
 *   panel itself so 44 px touch targets fit comfortably on phones.
 * @param {RoomSafeObstacle} obs
 * @param {RoomSafeOpts} [opts]
 */
function clearance(obs, opts = {}) {
  const span = obstacleSpan(obs);
  const isPerson = obs.person || PERSON_KINDS.has(obs.kind);
  if (obs.dynamic) return Math.max(16, Math.min(26, span * 0.25));
  if (opts.focusId && obs.id === opts.focusId) {
    if (opts.locked) return Math.max(PHYSICAL_MIN, Math.min(18, span * 0.12));
    return Math.max(14, Math.min(28, span * 0.18));
  }
  if (isPerson) return clamp(span * 0.22, 22, 44);
  return clamp(span * 0.24, 14, 38);
}

/**
 * Exact 2D signed distance & outward normal from point (px, pz) to a flat's
 * floor footprint (`flat.p` expanded by `flat.r`), written into `out` with
 * zero per-call allocation. `out.d < 0` means strictly inside the footprint.
 */
/** @type {{ d: number, nx: number, nz: number }} */
const _d2 = { d: 0, nx: 1, nz: 0 };
/** @type {TableVec3} */
const _pt = [0, 0, 0];
/** @type {TableVec3} */
const _esc = [0, 0, 0];
/** @type {TableVec3} */
const _cand = [0, 0, 0];

/** @param {number} px @param {number} pz @param {TableFlat} flat @param {{ d: number, nx: number, nz: number }} out */
function dist2DFlatInto(px, pz, flat, out) {
  const pts = flat.p;
  const r = flat.r || 0;
  if (!pts || pts.length <= 1) {
    const cx = pts?.[0]?.[0] ?? flat.x;
    const cz = pts?.[0]?.[1] ?? flat.y;
    const dx = px - cx, dz = pz - cz;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) { out.d = -r; out.nx = 1; out.nz = 0; return out; }
    out.d = len - r; out.nx = dx / len; out.nz = dz / len;
    return out;
  }
  if (pts.length === 2) {
    const a = pts[0], b = pts[1];
    if (!a || !b) { out.d = -r; out.nx = 1; out.nz = 0; return out; }
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const l2 = ex * ex + ez * ez;
    const t = l2 > 1e-8 ? clamp(((px - a[0]) * ex + (pz - a[1]) * ez) / l2, 0, 1) : 0;
    const dx = px - (a[0] + ex * t), dz = pz - (a[1] + ez * t);
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) {
      const el = Math.sqrt(l2) || 1;
      out.d = -r; out.nx = -ez / el; out.nz = ex / el;
      return out;
    }
    out.d = len - r; out.nx = dx / len; out.nz = dz / len;
    return out;
  }
  // Convex polygon: check each edge's outward half-plane (oriented away from flat.x, flat.y).
  let inside = true;
  let maxSd = -Infinity, inNx = 1, inNz = 0;
  let minEdgeDist = Infinity, outNx = 1, outNz = 0;
  const n = pts.length;
  for (let i = 0; i < n; ++i) {
    const a = pts[i], b = pts[(i + 1) % n];
    if (!a || !b) continue;
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const el = Math.hypot(ex, ez);
    if (el < 1e-7) continue;
    let nx = ez / el, nz = -ex / el;
    if ((flat.x - a[0]) * nx + (flat.y - a[1]) * nz > 0) { nx = -nx; nz = -nz; }
    const sd = (px - a[0]) * nx + (pz - a[1]) * nz;
    if (sd > 0) inside = false;
    if (sd > maxSd) { maxSd = sd; inNx = nx; inNz = nz; }
    const t = clamp(((px - a[0]) * ex + (pz - a[1]) * ez) / (el * el), 0, 1);
    const dx = px - (a[0] + ex * t), dz = pz - (a[1] + ez * t);
    const d = Math.hypot(dx, dz);
    if (d < minEdgeDist) {
      minEdgeDist = d;
      outNx = d > 1e-6 ? dx / d : nx;
      outNz = d > 1e-6 ? dz / d : nz;
    }
  }
  if (inside) { out.d = maxSd - r; out.nx = inNx; out.nz = inNz; return out; }
  out.d = minEdgeDist - r; out.nx = outNx; out.nz = outNz;
  return out;
}

/** @param {number} px @param {number} pz @param {TableFlat} flat */
function dist2DFlat(px, pz, flat) {
  const o = dist2DFlatInto(px, pz, flat, _d2);
  return { d: o.d, nx: o.nx, nz: o.nz };
}

/**
 * Exact 3D signed distance from eye [ex, ey, ez] to an extruded solid flat.
 * Negative means strictly inside the solid.
 * @param {TableVec3} eye @param {TableFlat} flat
 */
function dist3DFlat(eye, flat) {
  const ex = eye[0], ey = eye[1], ez = eye[2];
  const h = dist2DFlatInto(ex, ez, flat, _d2);
  let dY;
  if (ey < flat.lo) dY = flat.lo - ey;
  else if (ey > flat.hi) dY = ey - flat.hi;
  else dY = -Math.min(ey - flat.lo, flat.hi - ey);
  if (h.d > 0 && dY > 0) return Math.hypot(h.d, dY);
  return Math.max(h.d, dY);
}

/**
 * Shortest escape vector written into `out` to move eye [ex, ey, ez] outside `flat`
 * by at least `pad` cm, or false if already clear.
 * @param {TableVec3} eye @param {TableFlat} flat @param {number} pad @param {number} maxY @param {TableVec3} out
 */
function escapeFlatInto(eye, flat, pad, maxY, out) {
  const ex = eye[0], ey = eye[1], ez = eye[2];
  // Fast bounding-sphere / vertical reject
  if (ey >= flat.hi + pad || ey <= flat.lo - pad) return false;
  const bdx = ex - flat.x, bdz = ez - flat.y;
  const maxR = (flat.far || 0) + pad;
  if (bdx * bdx + bdz * bdz >= maxR * maxR) return false;

  const h = dist2DFlatInto(ex, ez, flat, _d2);
  if (h.d >= pad) return false;

  let dY, dirY;
  if (ey < flat.lo) { dY = flat.lo - ey; dirY = -1; }
  else if (ey > flat.hi) { dY = ey - flat.hi; dirY = 1; }
  else {
    const toTop = flat.hi - ey, toBot = ey - flat.lo;
    dY = -Math.min(toTop, toBot);
    dirY = toTop <= toBot ? 1 : -1;
  }

  if (h.d > 0 && dY > 0) {
    const dist = Math.hypot(h.d, dY);
    if (dist >= pad) return false;
    const push = pad - dist + 0.05;
    out[0] = (h.nx * h.d / dist) * push;
    out[1] = (dirY * dY / dist) * push;
    out[2] = (h.nz * h.d / dist) * push;
    return true;
  }

  const pushH = pad - h.d + 0.05;
  const overTopY = flat.hi + pad + 0.05;
  const pushTop = overTopY - ey;
  // Prefer gliding over low obstacles if already near or above their top; otherwise slide around horizontally.
  if (dY > 0 && dirY > 0 && overTopY <= maxY) {
    out[0] = 0; out[1] = pushTop; out[2] = 0;
    return true;
  }
  if (ey >= flat.hi - 6 && pushTop > 0 && pushTop < pushH * 1.1 && overTopY <= maxY) {
    out[0] = 0; out[1] = pushTop; out[2] = 0;
    return true;
  }
  out[0] = h.nx * pushH; out[1] = 0; out[2] = h.nz * pushH;
  return true;
}

/** @param {TableVec3} eye @param {TableFlat} flat @param {number} pad @param {number} [maxY] @returns {TableVec3 | null} */
function escapeFlat(eye, flat, pad, maxY = Infinity) {
  return escapeFlatInto(eye, flat, pad, maxY, _esc) ? [_esc[0], _esc[1], _esc[2]] : null;
}

/** Check whether eye [ex, ey, ez] is inside roomBounds and clear of every obstacle by at least `padFn(obs)`.
 * @param {TableVec3} eye @param {readonly RoomSafeObstacle[]} obstacles @param {RoomSafeBounds | null | undefined} bounds @param {(obs: RoomSafeObstacle) => number} padFn */
function isClear(eye, obstacles, bounds, padFn) {
  const ex = eye[0], ey = eye[1], ez = eye[2];
  if (bounds) {
    if (ex < bounds.minX - 1e-4 || ex > bounds.maxX + 1e-4 ||
        ez < bounds.minZ - 1e-4 || ez > bounds.maxZ + 1e-4 ||
        ey < bounds.floorY - 1e-4 || ey > bounds.maxY + 1e-4) return false;
  }
  for (let i = 0; i < obstacles.length; ++i) {
    const obs = obstacles[i];
    if (!obs) continue;
    const flats = obs.flats;
    if (!flats || !flats.length) continue;
    const pad = padFn(obs);
    const lim = pad - 0.05;
    for (let j = 0; j < flats.length; ++j) {
      const f = flats[j];
      if (!f) continue;
      if (ey >= f.hi + pad || ey <= f.lo - pad) continue;
      const bdx = ex - f.x, bdz = ez - f.y;
      const maxR = (f.far || 0) + pad;
      if (bdx * bdx + bdz * bdz >= maxR * maxR) continue;
      if (dist3DFlat(eye, f) < lim) return false;
    }
  }
  return true;
}

/** Clamp eye [ex, ey, ez] inside roomBounds (walls, floor, ceiling) into `out`.
 * @param {TableVec3} eye @param {RoomSafeBounds | null | undefined} bounds @param {TableVec3} out @returns {TableVec3} */
function clampBoundsInto(eye, bounds, out) {
  if (!bounds) {
    out[0] = eye[0];
    out[1] = Math.max(18, eye[1]);
    out[2] = eye[2];
    return out;
  }
  out[0] = clamp(eye[0], bounds.minX, bounds.maxX);
  out[1] = clamp(eye[1], bounds.floorY ?? 18, bounds.maxY);
  out[2] = clamp(eye[2], bounds.minZ, bounds.maxZ);
  return out;
}

/** @param {TableVec3} eye @param {RoomSafeBounds | null | undefined} bounds @returns {TableVec3} */
function clampBounds(eye, bounds) {
  return clampBoundsInto(eye, bounds, [0, 0, 0]);
}

/**
 * Exact first intersection along segment `start -> dest` (`t in [0, 1]`) with any
 * obstacle flat expanded by `padFn(obs)`. Since every flat is convex in 3D,
 * `dist3DFlat(start + t * d, f)` is convex in `t`, so analytic bounding-cylinder
 * clipping + golden-section minimum + binary entry refinement never tunnels over
 * even sub-centimetre microphone poles across room-wide diagonal zooms.
 * @param {TableVec3} start @param {TableVec3} dest @param {readonly RoomSafeObstacle[]} obstacles @param {(obs: RoomSafeObstacle) => number} padFn
 */
function firstHitOnRay(start, dest, obstacles, padFn) {
  const sx = start[0], sy = start[1], sz = start[2];
  const dx = dest[0] - sx, dy = dest[1] - sy, dz = dest[2] - sz;
  const h2 = dx * dx + dz * dz;
  let bestT = Infinity;
  /** @type {string | null} */
  let hitId = null;
  const PHI = 0.6180339887498949;

  for (let i = 0; i < obstacles.length; ++i) {
    const obs = obstacles[i];
    if (!obs) continue;
    const flats = obs.flats;
    if (!flats || !flats.length) continue;
    const pad = padFn(obs);
    const tCap = bestT < 1 ? bestT : 1;
    for (let j = 0; j < flats.length; ++j) {
      const f = flats[j];
      if (!f) continue;
      // 1. Exact vertical slab [f.lo - pad, f.hi + pad]
      let t0 = 0, t1 = tCap;
      if (Math.abs(dy) < 1e-8) {
        if (sy <= f.lo - pad || sy >= f.hi + pad) continue;
      } else {
        const ta = (f.lo - pad - sy) / dy;
        const tb = (f.hi + pad - sy) / dy;
        if (ta < tb) {
          if (ta > t0) t0 = ta;
          if (tb < t1) t1 = tb;
        } else {
          if (tb > t0) t0 = tb;
          if (ta < t1) t1 = ta;
        }
        if (t0 > t1) continue;
      }

      // 2. Exact horizontal bounding cylinder radius R = f.far + pad
      const R = (f.far || 0) + pad;
      const ox = sx - f.x, oz = sz - f.y;
      if (h2 < 1e-10) {
        if (ox * ox + oz * oz >= R * R) continue;
      } else {
        const b = ox * dx + oz * dz;
        const c = ox * ox + oz * oz - R * R;
        const disc = b * b - h2 * c;
        if (disc < 0) continue;
        const sq = Math.sqrt(disc);
        const qa = (-b - sq) / h2;
        const qb = (-b + sq) / h2;
        if (qa > t0) t0 = qa;
        if (qb < t1) t1 = qb;
        if (t0 > t1) continue;
      }

      // 3. Convex distance minimization on [t0, t1]
      const evalAt = (/** @type {number} */ t) => {
        _pt[0] = sx + dx * t;
        _pt[1] = sy + dy * t;
        _pt[2] = sz + dz * t;
        return dist3DFlat(_pt, f);
      };

      let hitT = -1;
      if (evalAt(t0) < pad) {
        hitT = t0;
      } else {
        let a = t0, b = t1;
        let c = b - (b - a) * PHI, d = a + (b - a) * PHI;
        let fc = evalAt(c), fd = evalAt(d);
        if (fc < pad) hitT = c;
        else if (fd < pad) hitT = d;
        else if (evalAt(t1) < pad) hitT = t1;
        else {
          for (let k = 0; k < 18; ++k) {
            if (fc < fd) {
              b = d; d = c; fd = fc;
              c = b - (b - a) * PHI; fc = evalAt(c);
              if (fc < pad) { hitT = c; break; }
            } else {
              a = c; c = d; fc = fd;
              d = a + (b - a) * PHI; fd = evalAt(d);
              if (fd < pad) { hitT = d; break; }
            }
          }
          if (hitT < 0) {
            const tm = (a + b) * 0.5;
            if (evalAt(tm) < pad) hitT = tm;
          }
        }
      }

      if (hitT >= 0) {
        // Binary refine the exact boundary entry in [t0, hitT] (or [0, hitT])
        let lo = t0 > 0 ? t0 : 0, hi = hitT;
        if (evalAt(lo) < pad) {
          lo = 0;
        }
        if (evalAt(0) < pad) {
          lo = 0;
        } else {
          for (let k = 0; k < 14; ++k) {
            const mid = (lo + hi) * 0.5;
            if (evalAt(mid) < pad) hi = mid; else lo = mid;
          }
        }
        if (lo < bestT) {
          bestT = lo;
          hitId = obs.id;
        }
      }
    }
  }
  return hitId ? { t: bestT, id: hitId } : null;
}

/**
 * Search upward and outward across the entire room bounds for the nearest point
 * to `origin` that satisfies `isClear(..., padFn)`.
 * @param {TableVec3} origin @param {TableVec3} center @param {readonly RoomSafeObstacle[]} obstacles @param {RoomSafeBounds | null | undefined} bounds @param {(obs: RoomSafeObstacle) => number} padFn @returns {TableVec3 | null}
 */
function findNearestFree(origin, center, obstacles, bounds, padFn) {
  const floorY = bounds?.floorY ?? 18;
  const maxY = bounds?.maxY ?? 260;
  /** @type {TableVec3 | null} */
  let best = null;
  let bestD2 = Infinity;

  const tryPoint = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    _cand[0] = x; _cand[1] = y; _cand[2] = z;
    clampBoundsInto(_cand, bounds, _cand);
    const ddx = _cand[0] - origin[0], ddy = _cand[1] - origin[1], ddz = _cand[2] - origin[2];
    const d2 = ddx * ddx + ddy * ddy + ddz * ddz;
    if (d2 >= bestD2) return;
    if (!isClear(_cand, obstacles, bounds, padFn)) return;
    bestD2 = d2;
    if (!best) best = [_cand[0], _cand[1], _cand[2]];
    else { best[0] = _cand[0]; best[1] = _cand[1]; best[2] = _cand[2]; }
  };

  // Build candidate heights: current, stepped upward, ceiling, floor, and directly above blocking tops.
  const ys = [center[1]];
  const addY = (/** @type {number} */ y) => {
    const cy = clamp(y, floorY, maxY);
    for (let i = 0; i < ys.length; ++i) if (Math.abs((ys[i] ?? 0) - cy) < 2) return;
    ys.push(cy);
  };
  for (let i = 0; i < obstacles.length; ++i) {
    const obs = obstacles[i];
    if (!obs) continue;
    const pad = padFn(obs);
    const flats = obs.flats;
    if (!flats) continue;
    for (let j = 0; j < flats.length; ++j) {
      const f = flats[j];
      if (!f) continue;
      const dx = center[0] - f.x, dz = center[2] - f.y;
      const r = (f.far || 0) + pad + 4;
      if (dx * dx + dz * dz <= r * r && f.hi + pad + 0.25 <= maxY) addY(f.hi + pad + 0.25);
    }
  }
  for (const dy of [18, 38, 65, 100, 145]) addY(center[1] + dy);
  addY(maxY);
  addY(floorY);

  // 1. Check directly above/below both `origin` and `center` first (rad = 0)
  for (let yi = 0; yi < ys.length; ++yi) {
    const y = ys[yi];
    if (y === undefined) continue;
    tryPoint(origin[0], y, origin[2]);
    tryPoint(center[0], y, center[2]);
  }

  // 2. Expanding rings all the way out to the room boundary, stopping once no farther ring can beat `bestD2`.
  const maxReach = bounds
    ? Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) + 40
    : 800;
  const radii = [14, 24, 38, 56, 80, 115, 160, 215, 280, 360, 450, 560];
  for (let r = 680; r <= maxReach; r += 120) radii.push(r);

  const oxOff = center[0] - origin[0], ozOff = center[2] - origin[2];
  const centerShift = Math.hypot(oxOff, ozOff);
  for (let ri = 0; ri < radii.length; ++ri) {
    const rad = radii[ri];
    if (rad === undefined) continue;
    const minPossible = Math.max(0, rad - centerShift);
    if (best && minPossible * minPossible >= bestD2) break;
    const spokes = rad >= 160 ? 24 : 16;
    for (let yi = 0; yi < ys.length; ++yi) {
      const y = ys[yi];
      if (y === undefined) continue;
      for (let i = 0; i < spokes; ++i) {
        const a = (i / spokes) * Math.PI * 2;
        tryPoint(center[0] + Math.cos(a) * rad, y, center[2] + Math.sin(a) * rad);
      }
    }
  }

  // 3. Always test room corners & wall midpoints at ceiling/current/floor if still not found
  if (!best && bounds) {
    const xs = [bounds.minX, (bounds.minX + bounds.maxX) * 0.5, bounds.maxX];
    const zs = [bounds.minZ, (bounds.minZ + bounds.maxZ) * 0.5, bounds.maxZ];
    for (const y of [maxY, center[1], floorY]) {
      for (const x of xs) for (const z of zs) tryPoint(x, y, z);
    }
  }

  return best;
}

/**
 * Push a single point out of all obstacles and room bounds (iterative projection).
 * If two bodies or a crowded room squeeze a corner, searches upward and outward
 * across the room so the returned position is NEVER inside any wall, floor,
 * ceiling, body, or person.
 * @param {TableVec3} eye @param {readonly RoomSafeObstacle[]} obstacles @param {RoomSafeBounds | null | undefined} bounds @param {(obs: RoomSafeObstacle) => number} padFn @param {TableVec3 | null} [fallbackEye] @returns {{ eye: TableVec3, collided: boolean, blockedBy: string | null }}
 */
function projectClear(eye, obstacles, bounds, padFn, fallbackEye = null) {
  const maxY = bounds?.maxY ?? 260;
  const cur = clampBounds(eye, bounds);
  let collided = cur[0] !== eye[0] || cur[1] !== eye[1] || cur[2] !== eye[2];
  /** @type {string | null} */
  let blockedBy = null;

  for (let pass = 0; pass < 8; ++pass) {
    let moved = false;
    for (let i = 0; i < obstacles.length; ++i) {
      const obs = obstacles[i];
      if (!obs) continue;
      const flats = obs.flats;
      if (!flats || !flats.length) continue;
      const pad = padFn(obs);
      for (let j = 0; j < flats.length; ++j) {
        const f = flats[j];
        if (!f || !escapeFlatInto(cur, f, pad, maxY, _esc)) continue;
        cur[0] += _esc[0];
        cur[1] += _esc[1];
        cur[2] += _esc[2];
        collided = true;
        blockedBy = obs.id;
        moved = true;
      }
    }
    const prevX = cur[0], prevY = cur[1], prevZ = cur[2];
    clampBoundsInto(cur, bounds, cur);
    if (cur[0] !== prevX || cur[1] !== prevY || cur[2] !== prevZ) {
      collided = true;
      moved = true;
    }
    if (!moved) break;
  }

  // Guarantee zero penetration even in squeezed wall+body corners or dense 36/49/64-cabinet rooms.
  const hardPad = (/** @type {RoomSafeObstacle} */ obs) => Math.min(padFn(obs), obs.person || PERSON_KINDS.has(obs.kind) ? 16 : PHYSICAL_MIN);
  if (!isClear(cur, obstacles, bounds, hardPad)) {
    collided = true;
    let best = findNearestFree(eye, cur, obstacles, bounds, hardPad);
    if (!best && fallbackEye && isClear(fallbackEye, obstacles, bounds, hardPad)) {
      best = [fallbackEye[0], fallbackEye[1], fallbackEye[2]];
    }
    if (!best) {
      const strictPad = () => 0.5;
      best = findNearestFree(eye, cur, obstacles, bounds, strictPad);
    }
    if (best) {
      cur[0] = best[0]; cur[1] = best[1]; cur[2] = best[2];
    } else if (fallbackEye && isClear(fallbackEye, obstacles, bounds, () => 0.5)) {
      cur[0] = fallbackEye[0]; cur[1] = fallbackEye[1]; cur[2] = fallbackEye[2];
    }
  }

  return { eye: cur, collided, blockedBy };
}

/**
 * Resolve camera eye motion from `prevEye` to `targetEye` against all room
 * walls/floor/ceiling and every standing, moving, or thrown body.
 * - On `motion === 'zoom'`, uses exact convex-distance ray intersection so even
 *   long diagonal zooms stop cleanly at thin microphone poles.
 * - On unobstructed non-zoom moves, proves the entire segment clear in O(obstacles)
 *   with zero stepping; when obstructed, advances to the contact and slides smoothly.
 * @param {TableVec3 | null | undefined} prevEye @param {TableVec3} targetEye @param {readonly RoomSafeObstacle[] | null | undefined} obstacles @param {RoomSafeBounds | null | undefined} bounds @param {RoomSafeOpts} [opts] @returns {{ eye: TableVec3, collided: boolean, slid: boolean, blockedBy: string | null }}
 */
function resolveEye(prevEye, targetEye, obstacles, bounds, opts = {}) {
  const list = obstacles || [];
  const padFn = (/** @type {RoomSafeObstacle} */ obs) => clearance(obs, opts);
  const start = prevEye ? clampBounds(prevEye, bounds) : clampBounds(targetEye, bounds);
  const dest = clampBounds(targetEye, bounds);

  if (!list.length) {
    const wallHit = dest[0] !== targetEye[0] || dest[1] !== targetEye[1] || dest[2] !== targetEye[2];
    return { eye: dest, collided: wallHit, slid: false, blockedBy: null };
  }

  const dx = dest[0] - start[0], dy = dest[1] - start[1], dz = dest[2] - start[2];
  const dist = Math.hypot(dx, dy, dz);
  const startClear = isClear(start, list, bounds, padFn);

  // Fast exact ray test when starting clear: proves unobstructed path in O(obstacles)
  // and catches ANY thin obstacle (e.g. microphone pole) on long diagonal moves.
  if (dist > 1e-4 && startClear) {
    const hit = firstHitOnRay(start, dest, list, padFn);
    if (!hit) {
      const wallHit = dest[0] !== targetEye[0] || dest[1] !== targetEye[1] || dest[2] !== targetEye[2];
      return { eye: dest, collided: wallHit, slid: false, blockedBy: null };
    }
    if (opts.motion === 'zoom') {
      /** @type {TableVec3} */
      const stopped = [start[0] + dx * hit.t, start[1] + dy * hit.t, start[2] + dz * hit.t];
      return { eye: stopped, collided: true, slid: false, blockedBy: hit.id };
    }
    // Non-zoom move hit an obstacle: jump cleanly to the contact point, then slide smoothly over remaining distance.
    /** @type {TableVec3} */
    let cur = [start[0] + dx * hit.t, start[1] + dy * hit.t, start[2] + dz * hit.t];
    const rem = (1 - hit.t) * dist;
    const steps = Math.max(1, Math.min(48, Math.ceil(rem / 10)));
    const sdx = (dest[0] - cur[0]) / steps, sdy = (dest[1] - cur[1]) / steps, sdz = (dest[2] - cur[2]) / steps;
    let blockedBy = hit.id;
    for (let i = 1; i <= steps; ++i) {
      _pt[0] = cur[0] + sdx; _pt[1] = cur[1] + sdy; _pt[2] = cur[2] + sdz;
      const res = projectClear(_pt, list, bounds, padFn, cur);
      if (res.blockedBy) blockedBy = res.blockedBy;
      cur = res.eye;
    }
    const slid = Math.hypot(cur[0] - start[0], cur[1] - start[1], cur[2] - start[2]) > 0.5;
    return { eye: cur, collided: true, slid, blockedBy };
  }

  // Starting trapped (or zero-distance check): push clear first, then sweep if moving.
  /** @type {TableVec3} */
  let cur = [start[0], start[1], start[2]];
  let collided = false;
  /** @type {string | null} */
  let blockedBy = null;
  if (!startClear) {
    const startRes = projectClear(cur, list, bounds, padFn);
    cur = startRes.eye;
    collided = startRes.collided;
    blockedBy = startRes.blockedBy;
  }

  if (dist > 1e-4) {
    const rdx = dest[0] - cur[0], rdy = dest[1] - cur[1], rdz = dest[2] - cur[2];
    const remDist = Math.hypot(rdx, rdy, rdz);
    const steps = Math.max(1, Math.min(64, Math.ceil(remDist / 10)));
    const sdx = rdx / steps, sdy = rdy / steps, sdz = rdz / steps;
    for (let i = 1; i <= steps; ++i) {
      _pt[0] = cur[0] + sdx; _pt[1] = cur[1] + sdy; _pt[2] = cur[2] + sdz;
      const res = projectClear(_pt, list, bounds, padFn, cur);
      if (res.collided) {
        collided = true;
        if (res.blockedBy) blockedBy = res.blockedBy;
      }
      cur = res.eye;
    }
  }

  const slid = collided && Math.hypot(cur[0] - start[0], cur[1] - start[1], cur[2] - start[2]) > 0.5;
  return { eye: cur, collided, slid, blockedBy };
}

/**
 * Exact 3D segment E -> P (t in (0.02, 0.96)) vs extruded flat { p, r, lo, hi, x, y, far }.
 * @param {TableVec3} E @param {TableVec3} P @param {TableFlat} f
 */
function rayHitsFlat(E, P, f) {
  const dx = P[0] - E[0], dy = P[1] - E[1], dz = P[2] - E[2];
  let t0 = 0.02, t1 = 0.96;
  if (Math.abs(dy) < 1e-6) {
    if (E[1] < f.lo || E[1] > f.hi) return false;
  } else {
    const ta = (f.lo - E[1]) / dy, tb = (f.hi - E[1]) / dy;
    t0 = Math.max(t0, Math.min(ta, tb));
    t1 = Math.min(t1, Math.max(ta, tb));
    if (t0 > t1) return false;
  }
  const ax = E[0] + dx * t0, az = E[2] + dz * t0;
  const bx = E[0] + dx * t1, bz = E[2] + dz * t1;
  const sx = bx - ax, sz = bz - az, l2 = sx * sx + sz * sz;
  const uNear = l2 > 1e-8 ? clamp(((f.x - ax) * sx + (f.y - az) * sz) / l2, 0, 1) : 0;
  const d2 = (ax + sx * uNear - f.x) ** 2 + (az + sz * uNear - f.y) ** 2;
  if (d2 >= ((f.far || 0) + 0.5) ** 2) return false;
  const pts = f.p;
  if (!pts || pts.length <= 1) {
    const cx = pts?.[0]?.[0] ?? f.x, cz = pts?.[0]?.[1] ?? f.y;
    const u0 = l2 > 1e-8 ? clamp(((cx - ax) * sx + (cz - az) * sz) / l2, 0, 1) : 0;
    return (ax + sx * u0 - cx) ** 2 + (az + sz * u0 - cz) ** 2 <= ((f.r || 0) + 0.25) ** 2;
  }
  if (pts.length === 2) {
    const p0 = pts[0], p1 = pts[1];
    if (!p0 || !p1) return false;
    const ex = p1[0] - p0[0], ez = p1[1] - p0[1], el2 = ex * ex + ez * ez || 1;
    const r2 = ((f.r || 0) + 0.25) ** 2;
    for (let i = 0; i <= 4; ++i) {
      const qx = ax + sx * (i / 4), qz = az + sz * (i / 4);
      const w = clamp(((qx - p0[0]) * ex + (qz - p0[1]) * ez) / el2, 0, 1);
      if ((qx - (p0[0] + ex * w)) ** 2 + (qz - (p0[1] + ez * w)) ** 2 <= r2) return true;
    }
    return false;
  }
  let u0 = 0, u1 = 1;
  for (let i = 0; i < pts.length; ++i) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (!a || !b) continue;
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const el = Math.hypot(ex, ez);
    if (el < 1e-6) continue;
    let nx = ez / el, nz = -ex / el;
    if ((f.x - a[0]) * nx + (f.y - a[1]) * nz > 0) { nx = -nx; nz = -nz; }
    const num = (ax - a[0]) * nx + (az - a[1]) * nz - ((f.r || 0) + 0.2);
    const den = sx * nx + sz * nz;
    if (Math.abs(den) < 1e-8) {
      if (num > 0) return false;
    } else if (den > 0) {
      u1 = Math.min(u1, -num / den);
    } else {
      u0 = Math.max(u0, -num / den);
    }
    if (u0 > u1) return false;
  }
  return u0 <= u1;
}

/**
 * Find every obstacle standing strictly between camera `eye` [x, h, y] and the
 * chosen/locked target (`targetId`, represented by world points `targetPts` [x, h, y]).
 * Returns array of `{ id, who, fraction }`.
 * @param {TableVec3 | null | undefined} eye @param {readonly TableVec3[] | null | undefined} targetPts @param {string | null | undefined} targetId @param {readonly RoomSafeObstacle[] | null | undefined} obstacles
 */
function occludersBetween(eye, targetPts, targetId, obstacles) {
  if (!eye || !targetPts?.length || !obstacles?.length) return [];
  const out = [];
  const nPts = targetPts.length;
  for (let i = 0; i < obstacles.length; ++i) {
    const obs = obstacles[i];
    if (!obs || obs.id === targetId) continue;
    const flats = obs.flats;
    if (!flats || !flats.length) continue;
    let hits = 0;
    for (let p = 0; p < nPts; ++p) {
      const pt = targetPts[p];
      if (!pt) continue;
      for (let j = 0; j < flats.length; ++j) {
        const f = flats[j];
        if (f && rayHitsFlat(eye, pt, f)) { ++hits; break; }
      }
    }
    if (hits > 0) {
      out.push({ id: obs.id, who: obs.who, fraction: hits / nPts });
    }
  }
  return out;
}

/** Minimum signed 3D distance from `eye` to all obstacles (useful for tests & diagnostics).
 * @param {TableVec3} eye @param {readonly RoomSafeObstacle[] | null | undefined} obstacles */
function minDistance(eye, obstacles) {
  let best = Infinity;
  /** @type {string | null} */
  let nearestId = null;
  for (const obs of obstacles || []) {
    for (const f of obs.flats || []) {
      const d = dist3DFlat(eye, f);
      if (d < best) { best = d; nearestId = obs.id; }
    }
  }
  return { distance: best, id: nearestId };
}

root.S88RoomSafe = {
  PHYSICAL_MIN, PERSON_KINDS,
  obstacleSpan, clearance, dist2DFlat, dist3DFlat, escapeFlat,
  isClear, clampBounds, projectClear, resolveEye, rayHitsFlat, occludersBetween, minDistance,
};
})(typeof window !== 'undefined' ? window : globalThis);
