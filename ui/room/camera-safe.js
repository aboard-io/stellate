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
 * floor footprint (`flat.p` expanded by `flat.r`).
 * Returns `{ d, nx, nz }` where `d < 0` means strictly inside the footprint.
 * @param {number} px @param {number} pz @param {TableFlat} flat
 */
function dist2DFlat(px, pz, flat) {
  const pts = flat.p;
  const r = flat.r || 0;
  if (!pts || pts.length <= 1) {
    const cx = pts?.[0]?.[0] ?? flat.x;
    const cz = pts?.[0]?.[1] ?? flat.y;
    const dx = px - cx, dz = pz - cz;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return { d: -r, nx: 1, nz: 0 };
    return { d: len - r, nx: dx / len, nz: dz / len };
  }
  if (pts.length === 2) {
    const a = pts[0], b = pts[1];
    if (!a || !b) return { d: -r, nx: 1, nz: 0 };
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const l2 = ex * ex + ez * ez;
    const t = l2 > 1e-8 ? clamp(((px - a[0]) * ex + (pz - a[1]) * ez) / l2, 0, 1) : 0;
    const dx = px - (a[0] + ex * t), dz = pz - (a[1] + ez * t);
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) {
      const el = Math.sqrt(l2) || 1;
      return { d: -r, nx: -ez / el, nz: ex / el };
    }
    return { d: len - r, nx: dx / len, nz: dz / len };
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
  if (inside) return { d: maxSd - r, nx: inNx, nz: inNz };
  return { d: minEdgeDist - r, nx: outNx, nz: outNz };
}

/**
 * Exact 3D signed distance from eye [ex, ey, ez] to an extruded solid flat.
 * Negative means strictly inside the solid.
 * @param {TableVec3} eye @param {TableFlat} flat
 */
function dist3DFlat(eye, flat) {
  const [ex, ey, ez] = eye;
  const h = dist2DFlat(ex, ez, flat);
  let dY;
  if (ey < flat.lo) dY = flat.lo - ey;
  else if (ey > flat.hi) dY = ey - flat.hi;
  else dY = -Math.min(ey - flat.lo, flat.hi - ey);
  if (h.d > 0 && dY > 0) return Math.hypot(h.d, dY);
  return Math.max(h.d, dY);
}

/**
 * Shortest escape vector [ox, oy, oz] to move eye [ex, ey, ez] outside `flat`
 * by at least `pad` cm, or null if already clear.
 * @param {TableVec3} eye @param {TableFlat} flat @param {number} pad @param {number} [maxY]
 * @returns {TableVec3 | null}
 */
function escapeFlat(eye, flat, pad, maxY = Infinity) {
  const [ex, ey, ez] = eye;
  // Fast bounding-sphere / vertical reject
  if (ey >= flat.hi + pad || ey <= flat.lo - pad) return null;
  const bdx = ex - flat.x, bdz = ez - flat.y;
  const maxR = (flat.far || 0) + pad;
  if (bdx * bdx + bdz * bdz >= maxR * maxR) return null;

  const h = dist2DFlat(ex, ez, flat);
  if (h.d >= pad) return null;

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
    if (dist >= pad) return null;
    const push = pad - dist + 0.05;
    return [(h.nx * h.d / dist) * push, (dirY * dY / dist) * push, (h.nz * h.d / dist) * push];
  }

  const pushH = pad - h.d + 0.05;
  const overTopY = flat.hi + pad + 0.05;
  const pushTop = overTopY - ey;
  // Prefer gliding over low obstacles if already near or above their top; otherwise slide around horizontally.
  if (dY > 0 && dirY > 0 && overTopY <= maxY) {
    return [0, pushTop, 0];
  }
  if (ey >= flat.hi - 6 && pushTop > 0 && pushTop < pushH * 1.1 && overTopY <= maxY) {
    return [0, pushTop, 0];
  }
  return [h.nx * pushH, 0, h.nz * pushH];
}

/** Check whether eye [ex, ey, ez] is inside roomBounds and clear of every obstacle by at least `padFn(obs)`.
 * @param {TableVec3} eye @param {readonly RoomSafeObstacle[]} obstacles @param {RoomSafeBounds | null | undefined} bounds @param {(obs: RoomSafeObstacle) => number} padFn */
function isClear(eye, obstacles, bounds, padFn) {
  const [ex, ey, ez] = eye;
  if (bounds) {
    if (ex < bounds.minX - 1e-4 || ex > bounds.maxX + 1e-4 ||
        ez < bounds.minZ - 1e-4 || ez > bounds.maxZ + 1e-4 ||
        ey < bounds.floorY - 1e-4 || ey > bounds.maxY + 1e-4) return false;
  }
  for (const obs of obstacles) {
    const pad = padFn(obs);
    for (const f of obs.flats || []) {
      if (dist3DFlat(eye, f) < pad - 0.05) return false;
    }
  }
  return true;
}

/** Clamp eye [ex, ey, ez] inside roomBounds (walls, floor, ceiling).
 * @param {TableVec3} eye @param {RoomSafeBounds | null | undefined} bounds @returns {TableVec3} */
function clampBounds(eye, bounds) {
  if (!bounds) return [eye[0], Math.max(18, eye[1]), eye[2]];
  return [
    clamp(eye[0], bounds.minX, bounds.maxX),
    clamp(eye[1], bounds.floorY ?? 18, bounds.maxY),
    clamp(eye[2], bounds.minZ, bounds.maxZ),
  ];
}

/**
 * Push a single point out of all obstacles and room bounds (iterative projection).
 * If two bodies squeeze a corner, searches a clean ring around the point so
 * the returned position is NEVER inside any wall, floor, ceiling, body, or person.
 * @param {TableVec3} eye @param {readonly RoomSafeObstacle[]} obstacles @param {RoomSafeBounds | null | undefined} bounds @param {(obs: RoomSafeObstacle) => number} padFn @param {TableVec3 | null} [fallbackEye]
 */
function projectClear(eye, obstacles, bounds, padFn, fallbackEye = null) {
  const maxY = bounds?.maxY ?? 260;
  let cur = clampBounds(eye, bounds);
  let collided = false;
  /** @type {string | null} */
  let blockedBy = null;

  for (let pass = 0; pass < 8; ++pass) {
    let moved = false;
    for (const obs of obstacles) {
      const pad = padFn(obs);
      for (const f of obs.flats || []) {
        const esc = escapeFlat(cur, f, pad, maxY);
        if (!esc) continue;
        cur[0] += esc[0];
        cur[1] += esc[1];
        cur[2] += esc[2];
        collided = true;
        blockedBy = obs.id;
        moved = true;
      }
    }
    const clamped = clampBounds(cur, bounds);
    if (clamped[0] !== cur[0] || clamped[1] !== cur[1] || clamped[2] !== cur[2]) {
      cur = clamped;
      collided = true;
      moved = true;
    }
    if (!moved) break;
  }

  // Guarantee zero penetration even in squeezed wall+body corners.
  const hardPad = (/** @type {RoomSafeObstacle} */ obs) => Math.min(padFn(obs), obs.person || PERSON_KINDS.has(obs.kind) ? 16 : PHYSICAL_MIN);
  if (!isClear(cur, obstacles, bounds, hardPad)) {
    // Search expanding horizontal + upward rings for the nearest strictly clear point inside bounds.
    /** @type {TableVec3 | null} */
    let best = null;
    let bestD2 = Infinity;
    for (const rad of [14, 24, 38, 56, 80, 115, 160]) {
      for (const dy of [0, 18, 38, 65]) {
        const y = clamp(cur[1] + dy, bounds?.floorY ?? 18, maxY);
        for (let i = 0; i < 16; ++i) {
          const a = (i / 16) * Math.PI * 2;
          const cand = clampBounds([cur[0] + Math.cos(a) * rad, y, cur[2] + Math.sin(a) * rad], bounds);
          if (!isClear(cand, obstacles, bounds, hardPad)) continue;
          const d2 = (cand[0] - eye[0]) ** 2 + (cand[1] - eye[1]) ** 2 + (cand[2] - eye[2]) ** 2;
          if (d2 < bestD2) { bestD2 = d2; best = cand; }
        }
      }
      if (best) break;
    }
    if (best) cur = best;
    else if (fallbackEye && isClear(fallbackEye, obstacles, bounds, hardPad)) cur = [fallbackEye[0], fallbackEye[1], fallbackEye[2]];
  }

  return { eye: cur, collided, blockedBy };
}

/**
 * Resolve camera eye motion from `prevEye` to `targetEye` against all room
 * walls/floor/ceiling and every standing, moving, or thrown body.
 * - Sweeps `prevEye -> targetEye` in substeps (<= 10 cm) so the camera NEVER
 *   tunnels through bodies or people and smoothly slides around them.
 * - On `motion === 'zoom'`, stops cleanly at understanding distance along the
 *   approach ray instead of teleporting to the opposite side of an object.
 * @param {TableVec3 | null | undefined} prevEye @param {TableVec3} targetEye @param {readonly RoomSafeObstacle[] | null | undefined} obstacles @param {RoomSafeBounds | null | undefined} bounds @param {RoomSafeOpts} [opts]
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

  // When zooming straight toward an obstacle, stop at understanding distance along the ray.
  if (opts.motion === 'zoom' && dist > 1e-3 && isClear(start, list, bounds, padFn)) {
    const steps = Math.max(4, Math.min(80, Math.ceil(dist / 6)));
    let lastClear = start;
    for (let i = 1; i <= steps; ++i) {
      const f = i / steps;
      /** @type {TableVec3} */
      const pt = [start[0] + dx * f, start[1] + dy * f, start[2] + dz * f];
      /** @type {string | null} */
      let hit = null;
      for (const obs of list) {
        const pad = padFn(obs);
        for (const fl of obs.flats || []) {
          if (dist3DFlat(pt, fl) < pad) { hit = obs.id; break; }
        }
        if (hit) break;
      }
      if (hit) {
        // Binary refine the exact stop point right at the understanding boundary.
        let lo = (i - 1) / steps, hi = f;
        for (let k = 0; k < 6; ++k) {
          const mid = (lo + hi) * 0.5;
          /** @type {TableVec3} */
          const mp = [start[0] + dx * mid, start[1] + dy * mid, start[2] + dz * mid];
          if (isClear(mp, list, bounds, padFn)) lo = mid; else hi = mid;
        }
        /** @type {TableVec3} */
        const stopped = [start[0] + dx * lo, start[1] + dy * lo, start[2] + dz * lo];
        return { eye: stopped, collided: true, slid: false, blockedBy: hit };
      }
      lastClear = pt;
    }
    return { eye: lastClear, collided: false, slid: false, blockedBy: null };
  }

  // Swept substepping with smooth tangential sliding around bodies.
  const steps = Math.max(1, Math.min(64, Math.ceil(dist / 10)));
  /** @type {TableVec3} */
  let cur = [start[0], start[1], start[2]];
  // First ensure start itself is not trapped inside a newly moved/thrown body.
  const startRes = projectClear(cur, list, bounds, padFn);
  cur = startRes.eye;
  let collided = startRes.collided;
  let blockedBy = startRes.blockedBy;

  if (dist > 1e-4) {
    /** @type {TableVec3} */
    const stepVec = [dx / steps, dy / steps, dz / steps];
    for (let i = 1; i <= steps; ++i) {
      /** @type {TableVec3} */
      const next = [cur[0] + stepVec[0], cur[1] + stepVec[1], cur[2] + stepVec[2]];
      const res = projectClear(next, list, bounds, padFn, cur);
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
  for (const obs of obstacles) {
    if (!obs || obs.id === targetId || !obs.flats?.length) continue;
    let hits = 0;
    for (const pt of targetPts) {
      if (obs.flats.some(f => rayHitsFlat(eye, pt, f))) ++hits;
    }
    if (hits > 0) {
      out.push({ id: obs.id, who: obs.who, fraction: hits / targetPts.length });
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
