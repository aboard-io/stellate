// 3D Room HUD coordinator: heads-up top line, mechanical action ring,
// champagne broadcast Adjust plates (with walnut cheeks, 4-position lid lever,
// phone reframing & brass tether), touring flight case + five emerging studio
// objects, live proof-book WebGL2 thumbnail renderer, procedural material
// sounds, floor placement shadow, parallax, idle fade, and accessible DOM tree.
// Defines window.S88RoomHud. The bar along the bottom is the page's (ui/table/page.js).
(function (root) {
'use strict';

/**
 * @param {number} v
 * @param {number} lo
 * @param {number} hi
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const IDLE_MS = 4500;
const HUD_DEPTH = 48; // cm in front of the camera for foreground 3D plates & case
const msg = root.S88L10n?.t || ((/** @type {string} */ id) => id);
/** @template {object} T @param {() => T} make @returns {T} */
const tbl = make => root.S88L10n?.table ? root.S88L10n.table(make) : make();

const ICONS = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  play: 'M7 5l12 7-12 7z',
  stop: 'M6 6h12v12H6z',
  undo: 'M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2',
  out: 'M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3',
};

/**
 * Pure desk plate placement beside its thing so it never covers its own thing
 * whenever room exists on either side (preferring the left wall side).
 * Returns `{ x, y, side, panPx }`.
 * @param {HudScreenBox} thingBox
 * @param {number} plateW
 * @param {number} plateH
 * @param {HudViewport} vp
 * @param {number} [existingCount]
 */
function placePlate(thingBox, plateW, plateH, vp, existingCount = 0) {
  const margin = 18;
  const gap = 24;
  const offset = existingCount * 24;
  const leftSpace = thingBox.minX - gap - margin;
  const rightSpace = (vp.w - margin) - (thingBox.maxX + gap);

  let side = 'left';
  let x = margin;
  let panPx = 0;

  if (leftSpace >= plateW && (leftSpace >= rightSpace * 0.85 || rightSpace < plateW)) {
    side = 'left';
    x = Math.max(margin, Math.min(thingBox.minX - gap - plateW, margin + offset));
  } else if (rightSpace >= plateW) {
    side = 'right';
    x = Math.min(vp.w - margin - plateW, Math.max(thingBox.maxX + gap, vp.w - margin - plateW - offset));
  } else if (rightSpace > leftSpace) {
    side = 'right';
    x = vp.w - margin - plateW;
    panPx = -Math.max(0, (thingBox.maxX + gap) - x);
  } else {
    side = 'left';
    x = margin;
    panPx = Math.max(0, (x + plateW + gap) - thingBox.minX);
  }

  const midY = (thingBox.minY + thingBox.maxY) * 0.5;
  const y = clamp(Math.round(midY - plateH * 0.48 + offset), 62, Math.max(62, vp.h - plateH - 18));
  return { x: Math.round(x), y, side, panPx: Math.round(panPx) };
}

/**
 * Check whether any two 3D screen-space HUD boxes intersect in both screen XY and depth Z.
 * @param {readonly HudActiveBox[]} boxes
 * @returns {Array<[string, string]>}
 */
function checkOverlap3d(boxes) {
  /** @type {Array<[string, string]>} */
  const hits = [];
  for (let i = 0; i < boxes.length; ++i) {
    for (let j = i + 1; j < boxes.length; ++j) {
      const a = boxes[i], b = boxes[j];
      if (!a || !b) continue;
      const ox = a.x < b.x + b.w - 0.5 && a.x + a.w > b.x + 0.5;
      const oy = a.y < b.y + b.h - 0.5 && a.y + a.h > b.y + 0.5;
      const oz = a.z0 < b.z1 && a.z1 > b.z0;
      if (ox && oy && oz) hits.push([a.tag, b.tag]);
    }
  }
  return hits;
}

/**
 * Safe screen area clear of the top bar, throw belt, and bottom hint/status line.
 * @param {HudViewport | null | undefined} vp
 * @param {boolean} [forPlacement]
 */
function safeAreaFor(vp, forPlacement = false) {
  const vw = Math.max(320, vp?.w || 1440), vh = Math.max(320, vp?.h || 900);
  const phone = vw < 700 || vh < 540;
  if (phone) {
    return { left: 14, top: 58, right: vw - 14, bottom: vh - (forPlacement ? 108 : 66) };
  }
  return { left: 68, top: 60, right: vw - 20, bottom: vh - 56 };
}

/**
 * Exact 3D ray segment `E -> P` (t in (0.01, 0.98)) vs an extruded solid flat `{ p, r, lo, hi, x, y, far }`.
 * @param {HudVec3} E
 * @param {HudVec3} P
 * @param {TableFlat} f
 */
function rayHitsFlat(E, P, f) {
  const dx = P[0] - E[0], dy = P[1] - E[1], dz = P[2] - E[2];
  let t0 = 0.01, t1 = 0.98;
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
  if (d2 >= (f.far + 0.5) ** 2) return false;
  const pts = f.p;
  if (!pts || pts.length <= 1) {
    const cx = pts?.[0]?.[0] ?? f.x, cz = pts?.[0]?.[1] ?? f.y;
    const u0 = l2 > 1e-8 ? clamp(((cx - ax) * sx + (cz - az) * sz) / l2, 0, 1) : 0;
    return (ax + sx * u0 - cx) ** 2 + (az + sz * u0 - cz) ** 2 <= (f.r + 0.25) ** 2;
  }
  if (pts.length === 2) {
    const p0 = pts[0], p1 = pts[1];
    if (!p0 || !p1) return false;
    const ex = p1[0] - p0[0], ez = p1[1] - p0[1], el2 = ex * ex + ez * ez || 1;
    const r2 = (f.r + 0.25) ** 2;
    for (let i = 0; i <= 4; ++i) {
      const qx = ax + sx * (i / 4), qz = az + sz * (i / 4);
      const w = clamp(((qx - p0[0]) * ex + (qz - p0[1]) * ez) / el2, 0, 1);
      if ((qx - (p0[0] + ex * w)) ** 2 + (qz - (p0[1] + ez * w)) ** 2 <= r2) return true;
    }
    return false;
  }
  // Convex polygon Cyrus-Beck clip (expanded by rounding radius f.r)
  let u0 = 0, u1 = 1;
  for (let i = 0; i < pts.length; ++i) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (!a || !b) continue;
    const ex = b[0] - a[0], ez = b[1] - a[1];
    const el = Math.hypot(ex, ez);
    if (el < 1e-6) continue;
    let nx = ez / el, nz = -ex / el;
    if ((f.x - a[0]) * nx + (f.y - a[1]) * nz > 0) { nx = -nx; nz = -nz; }
    const num = (ax - a[0]) * nx + (az - a[1]) * nz - (f.r + 0.2);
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
 * Evaluate visibility of a thing of size `box = [bw, bd, bh]` standing at `(x, y)`
 * under camera view `v`:
 * - casts rays from eye to 9 points of the body (4 top corners, 4 mid corners, middle)
 *   against all existing standing bodies (`flatsList`)
 * - checks safe area (clear of top bar, throw belt, bottom hint) and screen size (`shortSide`).
 * @type {readonly [number, number, number]}
 */
const SYNTH_HORN = [34, 26, 48];

/**
 * Default local `[x, y, turn]` offset of a synth's loudspeaker (`side = +1` right, `-1` left).
 * @param {readonly [number, number, number]} box
 * @param {number} [side]
 * @returns {HudSynthHorn}
 */
function defaultSynthHorn(box, side = 1) {
  const s = side < 0 ? -1 : 1;
  // Leave sight of the rear corner when looking across a deep case.
  const gap = clamp(((box[1] || 38) - SYNTH_HORN[1]) * .5, 6, 15);
  return [
    Math.round((s * ((box[0] || 60) * 0.5 + SYNTH_HORN[0] * 0.5 + gap)) * 10) / 10,
    Math.round((-(box[1] || 38) * 0.5 + SYNTH_HORN[1] * 0.5) * 10) / 10,
    0,
  ];
}

/**
 * Combined tabletop solids for a synth case + its loudspeaker (`horn`).
 * @param {readonly [number, number, number]} box
 * @param {HudSynthHorn | null} horn
 * @returns {TableSolidSpec[]}
 */
function synthSolids(box, horn) {
  const h = horn || defaultSynthHorn(box, 1);
  const T = root.S88Tabletop; // (down to the floor: a new one does not stand astride what is there)
  return [['box', 0, 0, 0, box[0], Math.max(box[1], T.frame(box).foot), T.lift(box) + box[2]], ['box', h[0], h[1], 0, SYNTH_HORN[0], SYNTH_HORN[1], T.TRAY + SYNTH_HORN[2], h[2] || 0]];
}

/**
 * Turn angle in degrees `[0..359]` so a synth's local `+Z` front faces the camera eye `[ex, eh, ez]`.
 * @param {number} x
 * @param {number} y
 * @param {HudVec3 | null | undefined} eye
 */
function facingTurnToEye(x, y, eye) {
  if (!eye) return 0;
  const a = Math.atan2(-(eye[0] - x), eye[2] - y);
  return Math.round(((a * 180 / Math.PI) % 360 + 360) % 360) % 360;
}

/**
 * Angular error in degrees `[0..180]` between a thing's `+Z` front at `turnDeg` and the vector to `eye`.
 * @param {number} x
 * @param {number} y
 * @param {number} turnDeg
 * @param {HudVec3 | null | undefined} eye
 */
function facingErrorDeg(x, y, turnDeg, eye) {
  if (!eye) return 0;
  const dx = eye[0] - x, dz = eye[2] - y;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return 0;
  const rad = (turnDeg || 0) * Math.PI / 180;
  const fx = -Math.sin(rad), fz = Math.cos(rad);
  const c = clamp((fx * dx + fz * dz) / len, -1, 1);
  return Math.acos(c) * 180 / Math.PI;
}

/**
 * Evaluate visibility of a thing of size `box = [bw, bd, bh]` standing at `(x, y)`
 * under camera view `v`:
 * - casts 21 rays across the body (5x3 grid at mid height + 3x2 at top) against `flatsList`
 * - counts thin foreground occluders (e.g. piano leg across the middle of the case -> `midBlocked`)
 * - when `hornOpt` is provided (synth loudspeaker), checks that the horn never blocks the case
 *   (`hornClear`) AND projects BOTH case and horn inside the safe area (`inSafe`)
 * - checks screen size (`shortSide >= 60 px` on phone, `>= 40 px` on desk).
 * @param {number} x
 * @param {number} y
 * @param {readonly [number, number, number]} box
 * @param {TapeRoomInstance | null | undefined} room
 * @param {readonly TableFlat[]} flatsList
 * @param {HudViewport | null | undefined} vp
 * @param {TapeRoomView | null} [viewOpt]
 * @param {boolean} [forPlacement]
 * @param {number} [turnDeg]
 * @param {HudSynthHorn | null} [hornOpt]
 * @returns {HudSpotVisibility}
 */
function spotVisibility(x, y, box, room, flatsList, vp, viewOpt = null, forPlacement = false, turnDeg = 0, hornOpt = null) {
  const vw = Math.max(320, vp?.w || 1440), vh = Math.max(320, vp?.h || 900);
  const phone = vw < 700 || vh < 540;
  const safe = safeAreaFor(vp, forPlacement);
  const minShort = phone ? 60 : 40;
  const bw = Math.max(6, box[0] || 24), bd = Math.max(6, box[1] || 24), bh = Math.max(6, box[2] || 24);
  const hx = bw * 0.44, hz = bd * 0.44;
  const rad = (turnDeg || 0) * Math.PI / 180;
  const ct = Math.cos(rad), st = Math.sin(rad);
  /**
   * @param {number} lx
   * @param {number} lz
   * @returns {[number, number]}
   */
  const rot = (lx, lz) => [x + lx * ct - lz * st, y + lx * st + lz * ct];
  const liftY = (forPlacement ? 4.7 : 0) + (hornOpt ? root.S88Tabletop.lift(box) : 0), hornY = (forPlacement ? 4.7 : 0) + root.S88Tabletop.TRAY;
  const hMid = bh * 0.52 + liftY, hTop = Math.max(hMid + 1, bh * 0.92 + liftY);

  // 21-point body ray grid (5x3 mid + 3x2 top) so thin vertical occluders like a piano leg cannot slip between corners
  /** @type {TableVec3[]} */
  const samplePts = [];
  /** @type {number[]} */
  const centerIdx = [];
  for (const fx of [-1, -0.46, 0, 0.46, 1]) {
    for (const fz of [-1, 0, 1]) {
      const [px, pz] = rot(fx * hx, fz * hz);
      if (fx === 0) centerIdx.push(samplePts.length);
      samplePts.push([px, hMid, pz]);
    }
  }
  for (const fx of [-1, 0, 1]) {
    for (const fz of [-1, 1]) {
      const [px, pz] = rot(fx * hx, fz * hz);
      if (fx === 0) centerIdx.push(samplePts.length);
      samplePts.push([px, hTop, pz]);
    }
  }
  /** @type {Array<[number, number]>} */
  const caseCorners2d = (/** @type {Array<[number, number]>} */ ([[-bw * 0.48, -bd * 0.48], [bw * 0.48, -bd * 0.48], [-bw * 0.48, bd * 0.48], [bw * 0.48, bd * 0.48]])).map(([lx, lz]) => rot(lx, lz));

  if (!room?.projectAt || !room?.eyeAt || (!viewOpt && !room?.state?.vp)) {
    return { openFrac: 1, midBlocked: false, hornClear: true, inSafe: true, shortSide: Math.max(minShort, 80), facingDeg: 0, ok: true, box: null, caseBox: null };
  }
  const eye = room.eyeAt(viewOpt);
  const facingDeg = facingErrorDeg(x, y, turnDeg, eye);

  // Build synth loudspeaker flat & 3D corners when carrying/placing a synth
  /** @type {TableFlat[] | null} */
  let hornFlats = null;
  /** @type {TableVec3[]} */
  const hornPts = [];
  if (hornOpt) {
    const Solid = root.S88TableSolid;
    const [hox, hoy, hot = 0] = hornOpt;
    if (Solid?.flats) {
      hornFlats = Solid.flats({ id: 'horn', x, y, turn: turnDeg || 0, solids: [['box', hox, hoy, hornY, SYNTH_HORN[0], SYNTH_HORN[1], SYNTH_HORN[2], hot]] });
    }
    const hRad = (hot || 0) * Math.PI / 180;
    const hc = Math.cos(hRad), hs = Math.sin(hRad);
    const hwx = SYNTH_HORN[0] * 0.5, hwz = SYNTH_HORN[1] * 0.5;
    for (const sx of [-hwx, hwx]) {
      for (const sz of [-hwz, hwz]) {
        const lx = hox + sx * hc - sz * hs;
        const lz = hoy + sx * hs + sz * hc;
        const [wx, wz] = rot(lx, lz);
        hornPts.push([wx, hornY - root.S88Tabletop.TRAY + 0.5, wz], [wx, hornY + SYNTH_HORN[2], wz]);
      }
    }
  }

  let openCount = 0;
  let hornBlocks = 0;
  let centerHits = 0;
  const centerSet = new Set(centerIdx);
  let cMinX = Infinity, cMaxX = -Infinity, cMinY = Infinity, cMaxY = -Infinity;
  let allInFront = true;

  for (let idx = 0; idx < samplePts.length; ++idx) {
    const pt = samplePts[idx];
    if (!pt) continue;
    const sc = room.projectAt(pt, viewOpt);
    if (!sc || sc[2] <= 5) { allInFront = false; continue; }
    if (sc[0] < cMinX) cMinX = sc[0];
    if (sc[0] > cMaxX) cMaxX = sc[0];
    if (sc[1] < cMinY) cMinY = sc[1];
    if (sc[1] > cMaxY) cMaxY = sc[1];
    let blockedByHorn = false;
    if (hornFlats) {
      for (let i = 0; i < hornFlats.length; ++i) {
        const hf = hornFlats[i];
        if (hf && rayHitsFlat(eye, pt, hf)) { blockedByHorn = true; break; }
      }
    }
    if (blockedByHorn) { hornBlocks++; continue; }
    let blocked = false;
    for (let i = 0; i < flatsList.length; ++i) {
      const fl = flatsList[i];
      if (fl && rayHitsFlat(eye, pt, fl)) { blocked = true; break; }
    }
    if (!blocked) openCount++;
    else if (centerSet.has(idx)) centerHits++;
  }
  for (const [px, pz] of caseCorners2d) {
    for (const py of [liftY + 0.5, liftY + bh]) {
      const sc = room.projectAt([px, py, pz], viewOpt);
      if (!sc || sc[2] <= 5) { allInFront = false; continue; }
      if (sc[0] < cMinX) cMinX = sc[0];
      if (sc[0] > cMaxX) cMaxX = sc[0];
      if (sc[1] < cMinY) cMinY = sc[1];
      if (sc[1] > cMaxY) cMaxY = sc[1];
    }
  }

  // Whole-thing bounds include BOTH case AND loudspeaker (so horn never runs past screen edges!)
  let minX = cMinX, maxX = cMaxX, minY = cMinY, maxY = cMaxY;
  let hMinX = Infinity, hMaxX = -Infinity, hMinY = Infinity, hMaxY = -Infinity;
  let hornNearestDist = Infinity;
  for (const pt of hornPts) {
    const d = Math.hypot(pt[0] - eye[0], pt[1] - eye[1], pt[2] - eye[2]);
    if (d < hornNearestDist) hornNearestDist = d;
    const sc = room.projectAt(pt, viewOpt);
    if (!sc || sc[2] <= 5) { allInFront = false; continue; }
    if (sc[0] < minX) minX = sc[0];
    if (sc[0] > maxX) maxX = sc[0];
    if (sc[1] < minY) minY = sc[1];
    if (sc[1] > maxY) maxY = sc[1];
    if (sc[0] < hMinX) hMinX = sc[0];
    if (sc[0] > hMaxX) hMaxX = sc[0];
    if (sc[1] < hMinY) hMinY = sc[1];
    if (sc[1] > hMaxY) hMaxY = sc[1];
  }

  // Thin foreground occluder check: a piano leg, rod, or post standing in front of the middle of the case is NOT "open"!
  const caseW = Number.isFinite(cMinX) ? Math.max(0, cMaxX - cMinX) : 0;
  const caseH = Number.isFinite(cMinY) ? Math.max(0, cMaxY - cMinY) : 0;
  const caseCenterDist = Math.hypot(x - eye[0], hMid - eye[1], y - eye[2]);
  let midBlocked = centerHits >= 2;
  if (!midBlocked && caseW > 6 && caseH > 6 && flatsList.length) {
    const bandL = cMinX + caseW * 0.28, bandR = cMaxX - caseW * 0.28;
    const bandT = cMinY + caseH * 0.14, bandB = cMaxY - caseH * 0.14;
    for (let i = 0; i < flatsList.length; ++i) {
      const f = flatsList[i];
      if (!f) continue;
      // Only flats strictly closer to the eye than the case's centre can stand in front of it
      const fDist = Math.hypot(f.x - eye[0], (f.lo + f.hi) * 0.5 - eye[1], f.y - eye[2]) - f.far;
      if (fDist >= caseCenterDist - 4) continue;
      let fMinX = Infinity, fMaxX = -Infinity, fMinY = Infinity, fMaxY = -Infinity;
      /** @type {readonly TableVec2[]} */
      const pts = f.p && f.p.length ? f.p : [[f.x, f.y]];
      const padR = f.r || 0;
      for (const [fx, fz] of pts) {
        /** @type {Array<[number, number]>} */
        const offs = padR > 0.2 ? [[-padR, 0], [padR, 0], [0, -padR], [0, padR]] : [[0, 0]];
        for (const [ox, oz] of offs) {
          for (const fy of [f.lo, f.hi]) {
            const sc = room.projectAt([fx + ox, fy, fz + oz], viewOpt);
            if (!sc || sc[2] <= 5) continue;
            if (sc[0] < fMinX) fMinX = sc[0];
            if (sc[0] > fMaxX) fMaxX = sc[0];
            if (sc[1] < fMinY) fMinY = sc[1];
            if (sc[1] > fMaxY) fMaxY = sc[1];
          }
        }
      }
      if (!Number.isFinite(fMinX)) continue;
      const ox = Math.min(bandR, fMaxX) - Math.max(bandL, fMinX);
      const oy = Math.min(bandB, fMaxY) - Math.max(bandT, fMinY);
      if (ox > 1 && oy > Math.max(4, caseH * 0.30)) {
        midBlocked = true;
        break;
      }
    }
  }

  // Also ensure the synth's loudspeaker does NOT stand closer & overlap the case's screen box!
  let hornClear = hornBlocks === 0;
  if (hornClear && hornOpt && Number.isFinite(hMinX) && caseW > 4 && caseH > 4) {
    const ox = Math.max(0, Math.min(cMaxX, hMaxX) - Math.max(cMinX, hMinX));
    const oy = Math.max(0, Math.min(cMaxY, hMaxY) - Math.max(cMinY, hMinY));
    const overlapFrac = (ox * oy) / Math.max(1, caseW * caseH);
    if (hornNearestDist < caseCenterDist - 2 && overlapFrac > 0.08) hornClear = false;
  }

  const openFrac = openCount / samplePts.length;
  const projW = Number.isFinite(minX) ? Math.max(0, maxX - minX) : 0;
  const projH = Number.isFinite(minY) ? Math.max(0, maxY - minY) : 0;
  const shortSide = Math.min(caseW, caseH);
  const inSafe = allInFront && Number.isFinite(minX)
    && minX >= safe.left && maxX <= safe.right && minY >= safe.top && maxY <= safe.bottom;
  const ok = openFrac >= 0.70 && !midBlocked && hornClear && inSafe && shortSide >= minShort;
  return {
    openFrac, midBlocked, hornClear, inSafe, shortSide, minShort, facingDeg, ok,
    box: { minX, maxX, minY, maxY, w: projW, h: projH },
    caseBox: { minX: cMinX, maxX: cMaxX, minY: cMinY, maxY: cMaxY, w: caseW, h: caseH },
  };
}

/**
 * Find a free, SEEN floor spot `[x, y]` for placing a thing:
 * - never inside another thing (S88TableSolid.clear) and inside room walls
 * - for synths, carries & clears BOTH the case AND its loudspeaker (`t.horn`), faces the camera
 *   within 35 deg, and flips the horn to the other side if needed so the speaker never stands before the case
 * - >= 70% of 21 body sample rays open AND no thin foreground occluder (e.g. piano leg) across the middle
 * - whole thing (case + horn) inside the safe area (clear of top bar, throw belt, and hint)
 * - short side >= 60 px on phone (>= 40 px on desk).
 * When `opts.allowCamera` is true and no spot passes in the current view, steps the camera
 * gently back/around (clamped inside the room) and returns `{ x, y, turn, horn, view, vis }`.
 * @param {string} kindId
 * @param {string} synthFace
 * @param {HudVec2 | null | undefined} wantXY
 * @param {TapeRoomInstance | null | undefined} room
 * @param {TableState | null | undefined} tableState
 * @param {S88TabletopApi | null | undefined} T
 * @param {HudViewport | null | undefined} vp
 * @param {HudFindSpotOpts} [opts]
 * @returns {HudSeenSpotResult}
 */
function findSeenSpot(kindId, synthFace, wantXY, room, tableState, T, vp, opts = {}) {
  const Solid = root.S88TableSolid;
  const isSynth = Boolean(synthFace) || kindId === 'synth';
  const k = T?.kind?.(kindId);
  /** @type {TableVec3} */
  const box = (kindId === 'desk' && T) ? T.sizeOf({ kind:kindId }) :
    (synthFace && T?.stands?.faceSize ? T.stands.faceSize(synthFace) : null) || k?.size || [24, 24, 24];
  /** @type {Array<HudSynthHorn | null>} */
  const hornOptions = isSynth
    ? (opts.horn ? [opts.horn] : [defaultSynthHorn(box, 1), defaultSynthHorn(box, -1)])
    : [null];
  /** @param {HudSynthHorn | null} horn @returns {TableSolidSpec[]} */
  const solidsFor = horn => (kindId === 'desk' && T) ? T.solidsOf({ kind:kindId }) :
    (isSynth ? synthSolids(box, horn) : (k?.solids || [['box', 0, 0, 0, box[0], box[1], box[2]]]));
  const turnsNonSynth = Math.abs(box[0] - box[1]) > 20 ? [0, 90] : [0];
  const halfX0 = box[0] * 0.52, halfY0 = box[1] * 0.52;
  const roomW = tableState?.room?.w, roomD = tableState?.room?.d;
  const studioHall = room?.state?.studio?.room?.();

  /**
   * Compute exact world-space [minX, maxX, minY, maxY] extent of a body (case + optional horn) at `turnDeg`
   * @param {number} turnDeg
   * @param {HudSynthHorn | null} horn
   * @returns {[number, number, number, number]}
   */
  const extentsAt = (turnDeg, horn) => {
    const rad = (turnDeg || 0) * Math.PI / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    /**
     * @param {number} bx
     * @param {number} by
     * @param {number} w
     * @param {number} d
     * @param {number} [bt]
     */
    const addBox = (bx, by, w, d, bt = 0) => {
      const br = (bt || 0) * Math.PI / 180, bc = Math.cos(br), bs = Math.sin(br);
      for (const sx of [-w * 0.52, w * 0.52]) {
        for (const sy of [-d * 0.52, d * 0.52]) {
          const lx = bx + sx * bc - sy * bs, ly = by + sx * bs + sy * bc;
          const wx = lx * c - ly * s, wy = lx * s + ly * c;
          if (wx < x0) x0 = wx; if (wx > x1) x1 = wx;
          if (wy < y0) y0 = wy; if (wy > y1) y1 = wy;
        }
      }
    };
    addBox(0, 0, box[0], isSynth ? Math.max(box[1], root.S88Tabletop.frame(box).foot) : box[1], 0);
    if (horn) addBox(horn[0], horn[1], SYNTH_HORN[0], SYNTH_HORN[1], horn[2] || 0);
    return [x0, x1, y0, y1];
  };

  /**
   * @param {number} turnDeg
   * @param {HudSynthHorn | null} horn
   * @returns {[number, number, number, number]}
   */
  const limitOf = (turnDeg, horn) => {
    const [ex0, ex1, ey0, ey1] = extentsAt(turnDeg, horn);
    if (roomW && roomD) {
      const minX = -roomW * 0.5 - ex0 + 4, maxX = roomW * 0.5 - ex1 - 4;
      const minY = -roomD * 0.5 - ey0 + 4, maxY = roomD * 0.5 - ey1 - 4;
      return [Math.max(minX, maxX), Math.max(minY, maxY), Math.min(minX, maxX), Math.min(minY, maxY)];
    }
    const pad = Math.max(box[0], box[1]) >= 180 ? 420 : (isSynth ? 120 : 0);
    if (studioHall) {
      const minX = studioHall[0] - pad - ex0 + 8, maxX = studioHall[2] + pad - ex1 - 8;
      const minY = studioHall[1] - pad - ey0 + 8, maxY = studioHall[3] + pad - ey1 - 8;
      if (maxX > minX + 10 && maxY > minY + 10) return [maxX, maxY, minX, minY];
    }
    return [340, 340, -340, -340];
  };
  const horn0 = hornOptions[0] ?? null;
  const [maxX0, maxY0, minX0, minY0] = limitOf(0, horn0);
  const others = (tableState && T?.bodies) ? T.bodies(tableState) : [];
  const flatsList = Solid?.flats ? others.flatMap(b => Solid.flats(b)) : [];
  const vw = Math.max(320, vp?.w || 1440), vh = Math.max(320, vp?.h || 900);
  const safe = safeAreaFor(vp, true);
  const safeCx = (safe.left + safe.right) * 0.5, safeCy = (safe.top + safe.bottom) * 0.5;
  const hasCam = Boolean(room?.projectAt && room?.eyeAt && room?.state?.vp);

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} [turn]
   * @param {HudSynthHorn | null} [horn]
   */
  const inWalls = (x, y, turn = 0, horn = horn0) => {
    const [x1, y1, x0, y0] = limitOf(turn, horn);
    return x >= x0 && x <= x1 && y >= y0 && y <= y1;
  };
  /**
   * @param {number} x
   * @param {number} y
   * @param {number} [turn]
   * @param {HudSynthHorn | null} [horn]
   * @param {boolean} [wallCheck]
   */
  const isClear = (x, y, turn = 0, horn = horn0, wallCheck = true) => {
    if (wallCheck && !inWalls(x, y, turn, horn)) return false;
    if (!Solid?.clear || !others.length) return true;
    return Solid.clear({ id: 'place', x, y, turn, solids: solidsFor(horn) }, others, 0.5);
  };

  let sx = clamp(wantXY?.[0] ?? 0, minX0, maxX0);
  let sy = clamp(wantXY?.[1] ?? 0, minY0, maxY0);

  // Fast path without a camera (unit tests without WebGL view)
  if (!hasCam || !room) {
    const h0 = horn0;
    const t0 = opts.fixedTurn ?? 0;
    if (isClear(sx, sy, t0, h0)) return { x: Math.round(sx), y: Math.round(sy), turn: t0, horn: h0, view: null, vis: { openFrac: 1, midBlocked: false, hornClear: true, inSafe: true, shortSide: 80, facingDeg: 0, ok: true } };
    /** @type {[number, number] | null} */
    let nearSpot = null;
    if (Solid?.near && others.length) {
      const [nx, ny] = Solid.near({ id: 'place', x: sx, y: sy, turn: t0, solids: solidsFor(h0) }, others);
      nearSpot = [Math.round(nx), Math.round(ny)];
      if (inWalls(nx, ny, t0, h0) && isClear(nx, ny, t0, h0)) return { x: nearSpot[0], y: nearSpot[1], turn: t0, horn: h0, view: null, vis: { openFrac: 1, midBlocked: false, hornClear: true, inSafe: true, shortSide: 80, facingDeg: 0, ok: true } };
    }
    const step = Math.max(12, Math.min(28, Math.max(halfX0, halfY0) * 0.35));
    for (let r = step; r <= Math.max(maxX0 - minX0, maxY0 - minY0) + 80; r += step) {
      for (let i = 0; i < 24; ++i) {
        const a = (i / 24) * Math.PI * 2;
        const cx = sx + Math.cos(a) * r, cy = sy + Math.sin(a) * r;
        for (const horn of hornOptions) {
          if (isClear(cx, cy, t0, horn)) return { x: Math.round(cx), y: Math.round(cy), turn: t0, horn, view: null, vis: { openFrac: 1, midBlocked: false, hornClear: true, inSafe: true, shortSide: 80, facingDeg: 0, ok: true } };
        }
      }
    }
    const fb = nearSpot || [Math.round(sx), Math.round(sy)];
    return { x: fb[0], y: fb[1], turn: t0, horn: h0, view: null, vis: { openFrac: 1, midBlocked: false, hornClear: true, inSafe: true, shortSide: 80, facingDeg: 0, ok: true } };
  }

  /**
   * Search clear candidates under a specific camera view `v`
   * @param {TapeRoomView} v
   * @param {boolean} [strictWant]
   */
  const searchInView = (v, strictWant = false) => {
    const eye = room.eyeAt?.(v);
    /** @type {Array<[number, number, number, HudSynthHorn | null, number]>} */
    const cands = [];
    const seenKey = new Set();
    /**
     * @param {number} x
     * @param {number} y
     */
    const pushCand = (x, y) => {
      const rx = Math.round(x), ry = Math.round(y);
      const tryTurns = isSynth
        ? (opts.fixedTurn != null ? [opts.fixedTurn] : [facingTurnToEye(rx, ry, eye)])
        : (strictWant ? [opts.fixedTurn ?? 0] : turnsNonSynth);
      for (const tn of tryTurns) {
        for (let hi = 0; hi < hornOptions.length; ++hi) {
          const horn = hornOptions[hi] ?? null;
          const key = (rx >> 2) + ',' + (ry >> 2) + ',' + tn + ',' + hi;
          if (seenKey.has(key)) continue;
          seenKey.add(key);
          if (isClear(rx, ry, tn, horn)) cands.push([rx, ry, tn, horn, hi]);
        }
      }
    };

    if (strictWant) {
      pushCand(sx, sy);
      if (Solid?.near && others.length) {
        const tn0 = isSynth ? (opts.fixedTurn != null ? opts.fixedTurn : facingTurnToEye(sx, sy, eye)) : (opts.fixedTurn ?? 0);
        for (const horn of hornOptions) {
          const [nx, ny] = Solid.near({ id: 'place', x: sx, y: sy, turn: tn0, solids: solidsFor(horn) }, others);
          if (inWalls(nx, ny, tn0, horn)) pushCand(nx, ny);
        }
      }
      const step = Math.max(10, Math.min(24, Math.max(halfX0, halfY0) * 0.35));
      for (let r = step; r <= 120; r += step) {
        for (let i = 0; i < 16; ++i) {
          const a = (i / 16) * Math.PI * 2;
          pushCand(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
        }
      }
    } else {
      // Sample screen rays across the safe area -> floor points!
      if (room.floor) {
        for (let gy = 0; gy < 5; ++gy) {
          const syPx = safe.top + ((gy + 0.5) / 5) * (safe.bottom - safe.top);
          for (let gx = 0; gx < 7; ++gx) {
            const sxPx = safe.left + ((gx + 0.5) / 7) * (safe.right - safe.left);
            const fl = room.floor(sxPx, syPx, 0, v);
            if (fl) pushCand(fl[0], fl[1]);
          }
        }
      }
      // Also spiral around desired spot & sample room floor grid
      pushCand(sx, sy);
      const spanX = maxX0 - minX0, spanY = maxY0 - minY0;
      for (let gy = 0; gy <= 4; ++gy) {
        for (let gx = 0; gx <= 4; ++gx) {
          pushCand(minX0 + (gx / 4) * spanX, minY0 + (gy / 4) * spanY);
        }
      }
      const step = Math.max(18, Math.min(48, Math.max(halfX0, halfY0) * 0.55));
      const maxR = Math.min(Math.max(spanX, spanY), 420);
      for (let r = step; r <= maxR; r += step) {
        for (let i = 0; i < 12; ++i) {
          const a = (i / 12) * Math.PI * 2;
          pushCand(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
        }
      }
    }

    /** @typedef {{ x: number; y: number; turn: number; horn: HudSynthHorn | null; vis: HudSpotVisibility; score: number }} ScoredSpot */
    /** @type {ScoredSpot | null} */
    let bestOk = null;
    /** @type {ScoredSpot | null} */
    let bestAny = null;
    for (const [cx, cy, tn, horn, hi] of cands) {
      const vis = spotVisibility(cx, cy, box, room, flatsList, vp, v, true, tn, horn);
      const faceOk = !isSynth || opts.fixedTurn != null || vis.facingDeg <= 35;
      const bcx = vis.box ? (vis.box.minX + vis.box.maxX) * 0.5 : safeCx;
      const bcy = vis.box ? (vis.box.minY + vis.box.maxY) * 0.5 : safeCy;
      const distPref = strictWant
        ? Math.hypot(cx - sx, cy - sy)
        : Math.hypot(bcx - safeCx, bcy - safeCy) * 0.35 + Math.hypot(cx - sx, cy - sy) * 0.15 + hi * 14 + (!isSynth && tn ? 12 : 0);
      const score = vis.openFrac * 1000 - distPref;
      if (vis.ok && faceOk) {
        if (!bestOk || score > bestOk.score) bestOk = { x: cx, y: cy, turn: tn, horn, vis, score };
      }
      const anyScore = (vis.openFrac >= 0.70 && !vis.midBlocked ? 500 : vis.openFrac * 350)
        + (vis.hornClear ? 200 : 0) + (vis.inSafe ? 250 : 0) + Math.min(100, vis.shortSide) - distPref * 0.3;
      if (!bestAny || anyScore > bestAny.score) bestAny = { x: cx, y: cy, turn: tn, horn, vis, score: anyScore };
    }
    return { bestOk, bestAny };
  };

  const baseV = room.state.goal || room.state.view;
  const first = searchInView(baseV, Boolean(opts.strictWant));
  if (first.bestOk) {
    return { x: first.bestOk.x, y: first.bestOk.y, turn: first.bestOk.turn, horn: first.bestOk.horn, view: null, vis: first.bestOk.vis };
  }

  if (opts.allowCamera && room.clampView) {
    const phone = vw < 700 || vh < 540;
    const minPx = phone ? 60 : 40;
    const fovV = phone ? 0.86 : 0.72;
    const tfV = Math.tan(fovV * 0.5);
    const tfH = tfV * (vw / vh);
    const safeWFrac = (safe.right - safe.left) / vw;
    const safeHFrac = (safe.bottom - safe.top) / vh;
    const totalW = isSynth ? (box[0] + 6 + SYNTH_HORN[0]) : Math.max(box[0], box[1]);
    const spanMin = isSynth ? totalW : Math.min(box[0], box[1]);
    const totalH = isSynth ? Math.max(root.S88Tabletop.lift(box) + box[2], root.S88Tabletop.TRAY + SYNTH_HORN[2]) : box[2];
    const rHoriz = Math.hypot(totalW, box[1]) * 0.5;
    // Distance where the whole thing (including synth loudspeaker!) fits comfortably inside safe height AND safe width
    const dNeedV = (totalH * 0.70) / Math.max(0.08, tfV * safeHFrac) + rHoriz * 0.55;
    const dNeedHMin = (spanMin * 0.66) / Math.max(0.08, tfH * safeWFrac) + (isSynth ? box[1] * 0.55 : totalW * 0.52);
    const dNeedHMax = (totalW * 0.64) / Math.max(0.08, tfH * safeWFrac) + rHoriz * 0.52;
    const dIdeal = clamp(Math.max(dNeedV, dNeedHMin), 95, 1100);

    // 1. Gently step the camera back (keeping room walls respected) until a seen free spot appears
    const camFallback = {
      pick: /** @type {(HudSeenSpotResult & { score: number }) | null} */ (null),
    };
    /**
     * @param {number} x
     * @param {number} y
     * @param {number} tn
     * @param {HudSynthHorn | null} horn
     * @param {TapeRoomView} v
     * @param {HudSpotVisibility} vis
     */
    const considerFallback = (x, y, tn, horn, v, vis) => {
      const overflow = vis.box
        ? Math.max(0, safe.left - vis.box.minX) + Math.max(0, vis.box.maxX - safe.right)
          + Math.max(0, safe.top - vis.box.minY) + Math.max(0, vis.box.maxY - safe.bottom)
        : 9999;
      const facePenalty = isSynth && opts.fixedTurn == null && vis.facingDeg > 35 ? (vis.facingDeg - 35) * 15 : 0;
      const sc = (vis.openFrac >= 0.70 && !vis.midBlocked ? 2000 : vis.openFrac * 1200)
        + (vis.hornClear ? 600 : 0)
        + (vis.shortSide >= minPx ? 400 : vis.shortSide * 4)
        - overflow * 2 - facePenalty;
      if (!camFallback.pick || sc > camFallback.pick.score) {
        camFallback.pick = { x, y, turn: tn, horn, view: v, vis, score: sc };
      }
    };
    const pullScales = [1.22, 1.55, 2.0, 2.65, 3.6, 5.0];
    /** @type {[number, number, number, number]} */
    const extraBase = [sx - totalW * 0.6 - 20, sy - halfY0 - 20, sx + totalW * 0.6 + 20, sy + halfY0 + 20];
    for (const mult of pullScales) {
      const vTry = room.clampView({ ...baseV, d: Math.max(baseV.d * mult, dIdeal * (mult * 0.7)), pitch: Math.max(baseV.pitch, 0.44) }, extraBase);
      const res = searchInView(vTry, false);
      if (res.bestOk) return { x: res.bestOk.x, y: res.bestOk.y, turn: res.bestOk.turn, horn: res.bestOk.horn, view: vTry, vis: res.bestOk.vis };
      if (res.bestAny) considerFallback(res.bestAny.x, res.bestAny.y, res.bestAny.turn || 0, res.bestAny.horn || null, vTry, res.bestAny.vis);
    }

    // 2. Collect clear floor spots across the entire room
    const tallYaw = vh > vw ? Math.PI * 0.5 : 0;
    const dList = [dIdeal, dIdeal * 1.35, Math.min(1300, Math.max(dNeedHMax, dIdeal * 1.7)), dIdeal * 0.8, Math.min(1500, dIdeal * 2.3)];
    const pitchList = [clamp(Math.max(baseV.pitch, 0.44), 0.26, 0.82), 0.26, 0.65, 0.95];

    if (isSynth) {
      // For synths: test spots across the floor, orienting the synth to FACE each candidate camera
      // and centring the camera on the combined (case + horn) midpoint so neither runs past screen edges!
      /** @type {Array<[number, number]>} */
      const rawSpots = [];
      const seenSpot = new Set();
      /**
       * @param {number} cx
       * @param {number} cy
       */
      const addSpot = (cx, cy) => {
        const rx = Math.round(cx), ry = Math.round(cy);
        const k = (rx >> 3) + ',' + (ry >> 3);
        if (seenSpot.has(k)) return;
        seenSpot.add(k);
        rawSpots.push([rx, ry]);
      };
      if (first.bestAny) addSpot(first.bestAny.x, first.bestAny.y);
      const spanX = maxX0 - minX0, spanY = maxY0 - minY0;
      for (const gy of [0.5, 0.22, 0.78, 0.04, 0.96]) {
        for (const gx of [0.5, 0.22, 0.78, 0.04, 0.96]) {
          addSpot(minX0 + gx * spanX, minY0 + gy * spanY);
        }
      }
      const baseYaws = [baseV.yaw, -tallYaw, Math.PI - tallYaw, Math.PI * 0.5 - tallYaw, -Math.PI * 0.5 - tallYaw, baseV.yaw + 0.55, baseV.yaw - 0.55];
      for (const pitch of pitchList) {
        for (const [cx, cy] of rawSpots) {
          const roomAngle = Math.atan2(-cx, -cy) - tallYaw;
          const yaws = [baseV.yaw, roomAngle, ...baseYaws];
          for (const yaw of yaws) {
            for (const dTry of dList) {
              // Estimate camera eye first, orient synth directly toward it, then centre view on combined case+horn midpoint!
              const probeV = room.clampView({ x: cx, y: cy, h: 0, d: dTry, yaw, pitch }, [cx - totalW, cy - totalW, cx + totalW, cy + totalW]);
              const tn = opts.fixedTurn != null ? opts.fixedTurn : facingTurnToEye(cx, cy, room.eyeAt?.(probeV));
              for (const horn of hornOptions) {
                if (!isClear(cx, cy, tn, horn)) continue;
                const [ex0, ex1, ey0, ey1] = extentsAt(tn, horn);
                const midX = cx + (ex0 + ex1) * 0.5, midY = cy + (ey0 + ey1) * 0.5;
                /** @type {[number, number, number, number]} */
                const extra = [cx + ex0 - 20, cy + ey0 - 20, cx + ex1 + 20, cy + ey1 + 20];
                const vTry = room.clampView({ x: midX, y: midY, h: 0, d: dTry, yaw, pitch }, extra);
                const finalTurn = opts.fixedTurn != null ? opts.fixedTurn : facingTurnToEye(cx, cy, room.eyeAt?.(vTry));
                const useTurn = isClear(cx, cy, finalTurn, horn) ? finalTurn : tn;
                const vis = spotVisibility(cx, cy, box, room, flatsList, vp, vTry, true, useTurn, horn);
                if (vis.ok && vis.shortSide >= minPx && (opts.fixedTurn != null || vis.facingDeg <= 35)) {
                  return { x: cx, y: cy, turn: useTurn, horn, view: vTry, vis };
                }
                considerFallback(cx, cy, useTurn, horn, vTry, vis);
              }
            }
          }
        }
      }
    } else {
      const perTurn = turnsNonSynth.map(tn => {
        /** @type {Array<[number, number, number]>} */
        const list = [];
        const seenSeed = new Set();
        /**
         * @param {number} cx
         * @param {number} cy
         */
        const add = (cx, cy) => {
          const rx = Math.round(cx), ry = Math.round(cy);
          const k = (rx >> 3) + ',' + (ry >> 3);
          if (seenSeed.has(k) || !isClear(rx, ry, tn, null)) return;
          seenSeed.add(k);
          list.push([rx, ry, tn]);
        };
        if (first.bestAny && (first.bestAny.turn || 0) === tn) add(first.bestAny.x, first.bestAny.y);
        const [x1, y1, x0, y0] = limitOf(tn, null);
        const spanX = x1 - x0, spanY = y1 - y0;
        for (const gy of [0.02, 0.98, 0.5, 0.22, 0.78]) {
          for (const gx of [0.02, 0.98, 0.5, 0.22, 0.78]) {
            add(x0 + gx * spanX, y0 + gy * spanY);
          }
        }
        const step = Math.max(20, Math.min(48, Math.max(halfX0, halfY0) * 0.5));
        for (let r = 0; r <= Math.min(Math.max(spanX, spanY) * 0.7, 360); r += step) {
          const n = r === 0 ? 1 : 8;
          for (let i = 0; i < n; ++i) {
            const a = (i / n) * Math.PI * 2;
            add(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
          }
        }
        return list;
      });
      /** @type {Array<[number, number, number]>} */
      const seedList = [];
      const maxLen = Math.max(...perTurn.map(l => l.length));
      for (let i = 0; i < maxLen && seedList.length < 48; ++i) {
        for (const l of perTurn) {
          const entry = l[i];
          if (entry) seedList.push(entry);
        }
      }
      for (const pitch of pitchList) {
        for (const [cx, cy, tn] of seedList) {
          const [ex0, ex1, ey0, ey1] = extentsAt(tn, null);
          /** @type {[number, number, number, number]} */
          const extra = [cx + ex0 - 20, cy + ey0 - 20, cx + ex1 + 20, cy + ey1 + 20];
          const longAlongX = (tn % 180 === 0) ? (box[0] >= box[1]) : (box[1] > box[0]);
          const axisYaws = longAlongX
            ? [Math.PI * 0.5 - tallYaw, -Math.PI * 0.5 - tallYaw, -tallYaw, Math.PI - tallYaw]
            : [-tallYaw, Math.PI - tallYaw, Math.PI * 0.5 - tallYaw, -Math.PI * 0.5 - tallYaw];
          const roomAngle = Math.atan2(-cx, -cy) - tallYaw;
          const yaws = [...axisYaws, roomAngle, baseV.yaw + 0.55, baseV.yaw - 0.55];
          for (const yaw of yaws) {
            for (const dTry of dList) {
              const vTry = room.clampView({ x: cx, y: cy, h: 0, d: dTry, yaw, pitch }, extra);
              const vis = spotVisibility(cx, cy, box, room, flatsList, vp, vTry, true, tn, null);
              if (vis.ok && vis.shortSide >= minPx) {
                return { x: cx, y: cy, turn: tn, horn: null, view: vTry, vis };
              }
              // After the dolly reaches a wall, widen the lens just enough to
              // fit the projected corners. Recheck occlusion and touch size.
              if (vh > vw && !vis.inSafe && vis.box && vis.openFrac >= 0.70 && !vis.midBlocked) {
                const b = vis.box, x = vw / 2, y = vh / 2;
                const lens = 1.01 * Math.max((x - b.minX) / (x - safe.left), (b.maxX - x) / (safe.right - x),
                  (y - b.minY) / (y - safe.top), (b.maxY - y) / (safe.bottom - y));
                if (lens > 1 && lens <= 4.2 && vis.shortSide >= minPx * lens) {
                  const view = { ...vTry, lens };
                  const framed = spotVisibility(cx, cy, box, room, flatsList, vp, view, true, tn, null);
                  if (framed.ok) return { x: cx, y: cy, turn: tn, horn: null, view, vis: framed };
                }
              }
              considerFallback(cx, cy, tn, null, vTry, vis);
            }
          }
        }
      }
    }
    if (camFallback.pick) {
      return { x: camFallback.pick.x, y: camFallback.pick.y, turn: camFallback.pick.turn, horn: camFallback.pick.horn, view: camFallback.pick.view, vis: camFallback.pick.vis };
    }
  }

  // Fallback: best clear spot found
  if (first.bestAny) return { x: first.bestAny.x, y: first.bestAny.y, turn: first.bestAny.turn || 0, horn: first.bestAny.horn || horn0, view: null, vis: first.bestAny.vis };
  const h0 = horn0;
  /** @type {[number, number]} */
  let nearSpot = [Math.round(sx), Math.round(sy)];
  if (Solid?.near && others.length) {
    const [nx, ny] = Solid.near({ id: 'place', x: sx, y: sy, turn: 0, solids: solidsFor(h0) }, others);
    nearSpot = [Math.round(nx), Math.round(ny)];
  }
  return { x: nearSpot[0], y: nearSpot[1], turn: 0, horn: h0, view: null, vis: spotVisibility(nearSpot[0], nearSpot[1], box, room, flatsList, vp, baseV, true, 0, h0) };
}

/**
 * Convenience wrapper returning `[x, y]` for free-spot callers.
 * @param {string} kindId
 * @param {string} synthFace
 * @param {HudVec2 | null | undefined} wantXY
 * @param {TapeRoomInstance | null | undefined} room
 * @param {TableState | null | undefined} tableState
 * @param {S88TabletopApi | null | undefined} T
 * @param {HudViewport | null | undefined} vp
 * @param {HudFindSpotOpts} [opts]
 * @returns {[number, number]}
 */
function findFreeSpot(kindId, synthFace, wantXY, room, tableState, T, vp, opts = {}) {
  const res = findSeenSpot(kindId, synthFace, wantXY, room, tableState, T, vp, { allowCamera: false, strictWant: true, ...opts });
  return [res.x, res.y];
}

/**
 * Short placement prompt (<= 5 words), different for touch and mouse.
 * @param {boolean} touch
 */
function placePrompt(touch) {
  return msg(touch ? 'hud-place-touch' : 'hud-place-click');
}

/**
 * Case-material palette for the two placement buttons (satin brass & matte dark enamel/felt, >= 4.5:1 even at peak glare, no red).
 * @type {Record<'set' | 'cancel', HudPlaceBtnStyle>}
 */
const PLACE_BTN_STYLE = tbl(() => ({
  set: { mat: 'brass', albedo: [0.78, 0.60, 0.28], ink: '#141518', label: msg('hud-set-down') },
  cancel: { mat: 'damperFelt', albedo: [0.004, 0.0045, 0.0055], ink: '#f6f2e8', label: msg('hud-put-back') },
}));

/**
 * Screen rects for the two small 3D placement buttons (Set down & Put back).
 * @param {{ x: number; y: number }} p
 * @param {TapeRoomInstance | null | undefined} room
 * @param {HudViewport | null | undefined} vp
 * @returns {HudPlaceButton[]}
 */
function placeButtonsLayout(p, room, vp) {
  const vw = Math.max(320, vp?.w || 1440), vh = Math.max(320, vp?.h || 900);
  const pt = (room?.at && room?.state?.vp) ? room.at([p.x, 0, p.y]) : [vw * 0.5, vh * 0.52, 100];
  const bw = 96, bh = 44, gap = 10, total = bw * 2 + gap;
  const cx = clamp(pt && (pt[2] ?? 0) > 5 ? (pt[0] ?? vw * 0.5) : vw * 0.5, total * 0.5 + 12, vw - total * 0.5 - 12);
  const by = clamp((pt && (pt[2] ?? 0) > 5 ? (pt[1] ?? vh * 0.52) : vh * 0.52) + 46, 72, vh - bh - 18);
  const x0 = Math.round(cx - total * 0.5);
  const y0 = Math.round(by);
  return [
    { id: 'place:set', label: msg('hud-set-down'), x: x0, y: y0, w: bw, h: bh, style: 'set' },
    { id: 'place:cancel', label: msg('hud-put-back'), x: x0 + bw + gap, y: y0, w: bw, h: bh, style: 'cancel' },
  ];
}

/**
 * Type guard narrowing generic make options to HudMakeOptions.
 * @param {HudMakeOptions | Record<string, unknown>} raw
 * @returns {raw is HudMakeOptions}
 */
function isHudMakeOptions(raw) {
  return Boolean(raw && typeof raw === 'object');
}

/**
 * Create the 3D HUD bound to a room, stand, stage element, and command runner.
 * @param {HudMakeOptions | Record<string, unknown>} rawOpts
 * @returns {RoomHudController}
 */
function make(rawOpts) {
  if (!isHudMakeOptions(rawOpts)) throw new TypeError('S88RoomHud.make requires options');
  const o = rawOpts;
  const { room, stand, stage, host, run, table, T, C, A, say, startsHere, where, onBack, onLook, onLock, onModal, isPlaying, isRecording } = o;
  const Springs = root.S88HudSprings;
  const Sound = root.S88HudSound;
  const Label = root.S88HudLabel;
  const Slide = root.S88HudSlide;
  const Choice = root.S88HudChoice;
  const Panel = root.S88HudPanel;
  const Ring = root.S88HudRing;
  const Tray = root.S88HudTray;
  const Focus = root.S88HudFocus;

  const doc = stage.ownerDocument;
  const springs = Springs.bank();
  const labels = Label.cache(room);
  const sound = Sound ? Sound.make({
    isPlaying: isPlaying || (() => Boolean(host?.playing?.())),
    isRecording: isRecording || (() => false),
  }) : null;
  const calm = root.matchMedia?.('(prefers-reduced-motion: reduce)');
  const highC = root.matchMedia?.('(prefers-contrast: more)');

  /**
   * @typedef {{ slot: number; x: number; y: number; side: string; page: number; vx: number; vy: number; presetIndex?: number; tieIndex?: number; knobIndex?: number; spkIndex?: number; patIndex?: number }} HudPlateState
   * @typedef {{ kind: 'place'; pointerId: number; startX: number; startY: number; moved: boolean; dx: number; dy: number }
   *   | { kind: 'roomSlide'; item: HudTrayPlacedControl; trayX: number; pointerId: number; merge: string }
   *   | { kind: 'mixSlide'; strip: HudTrayPlacedStrip; trayX: number; pointerId: number; merge: string }
   *   | { kind: 'traySwipe'; pointerId: number; startX: number; startY: number; lastX: number; lastT: number; vx: number; moved: boolean; trayW: number; cell: HudTrayCell | null }
   *   | { kind: 'plate'; moved: boolean; slot: number; pointerId: number; startX: number; startY: number; ox: number; oy: number; lastX: number; lastY: number; lastT: number; vx: number; vy: number }
   *   | { kind: 'lever'; slot: number; item: HudPanelPlacedControl; frame: HudRect; pointerId: number; merge: string; lastStop: number; moved: boolean; startX: number; gesture: number[] | null; t0: number }
   *   | { kind: 'slide'; slot: number; item: HudPanelPlacedControl; frame: HudRect; pointerId: number; merge: string; gesture: number[] | null; t0: number }
   *   | { kind: 'ring'; pointerId: number; originX: number; originY: number; activeTok: HudRingToken | null; direct: boolean }
   * } HudDragState
   */

  // ---- UI state
  const ui = {
    ringSlot: -1,
    plates: /** @type {HudPlateState[]} */ ([]),
    tray: { open: false, section: '', shelf: 'pianos', folder: 'first', mixTab: 'levels', page: 0 },
    keeps: false,         // Keep moves: records Adjust drags into room.gesture
    placing: /** @type {HudPlacingState | null} */ (null),
    addSpot: /** @type {TableVec2 | null} */ (null),
    savedView: /** @type {TapeRoomView | null} */ (null),
    activeBoxes: /** @type {HudActiveBox[]} */ ([]),
    lastPointerType: '',
    hoverId: '',
    hoverChoice: -1,
    focusId: '',
    drag: /** @type {HudDragState | null} */ (null),
    swipePx: 0,
    parallax: /** @type {[number, number]} */ ([0, 0]),
    lastInput: performance.now(),
    drawnInput: /** @type {number | undefined} */ (undefined),
    touchSeq: 0,
    drawnSeq: -1,
    idle: false,
    wasModal: false,
    spin: 0,
    reelTarget: 0,
    dragSeq: 0,
    dirtyThumb: false,
  };

  // ---- Shared WebGL2 primitive meshes for HUD hardware
  const shapes = root.S88TapeRoom?.shapes;
  const K = root.S88TableStand?.K;
  /** @type {Record<string, RoomMeshHandle> | null} */
  let hudMeshes = null;
  function ensureMeshes() {
    if (hudMeshes || !room || !shapes) return hudMeshes;
    const quad = {
      v: [-0.5, -0.5, 0, 0, 0, 1, 0, 1, 0.5, -0.5, 0, 0, 0, 1, 1, 1,
        -0.5, 0.5, 0, 0, 0, 1, 0, 0, 0.5, 0.5, 0, 0, 0, 1, 1, 0],
      i: [0, 1, 2, 2, 1, 3],
    };
    const nut = shapes.lathe([[0.001, 0], [1, 0], [1, 0.7], [0.7, 1], [0.001, 1]], 6);
    const led = shapes.lathe([[0.001, 0], [1, 0], [0.95, 0.6], [0.55, 1], [0.001, 1]], 16);
    const disc = shapes.lathe([[0.001, 0.02], [1, 0.02], [1, 0.06], [0.001, 0.06]], 32);
    const wire = shapes.tube([[0, 0, 0], [0, 1, 0]], 0.065, 8);
    const hornRim = shapes.lathe([[12.4, 0], [12.4, 0.5], [11.9, 0.9], [11, 0.9], [10.8, 0.2]], 36);
    const hornCone = shapes.lathe([[10.8, 0.2], [10.2, 0.75], [9.4, 0.3], [3.2, -3.4], [0.001, -1.6]], 36);
    const hornHigh = shapes.lathe([[4.4, 0], [4.4, 0.4], [4, 0.6], [2.4, 0.1], [1.5, 0.3], [0.7, 0.8], [0.001, 0.9]], 28);
    hudMeshes = {
      box: room.mesh(shapes.box(1, 1, 1, 0.06)),
      quad: room.mesh(quad),
      nut: room.mesh(nut),
      led: room.mesh(led),
      disc: room.mesh(disc),
      wire: room.mesh(wire),
      hornRim: room.mesh(hornRim),
      hornCone: room.mesh(hornCone),
      hornHigh: room.mesh(hornHigh),
    };
    return hudMeshes;
  }

  // ---- Heads-up top line: Menu, Play/Stop, Bar, Undo, Out
  /** @param {string} d */
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  /**
   * @param {string} id
   * @param {string} label
   * @param {string} ic
   * @param {() => void} fn
   */
  const mkBtn = (id, label, ic, fn) => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'rh-sign';
    b.dataset.hud = id;
    b.setAttribute('aria-label', label);
    b.innerHTML = svg(ic) + `<span>${label}</span>`;
    b.addEventListener('click', () => { wake(); fn(); });
    return b;
  };
  const bMenu = mkBtn('menu', msg('hud-menu'), ICONS.menu, () => dispatch('menu'));
  const bPlay = mkBtn('play', msg('app-play'), ICONS.play, () => dispatch('play'));
  const bBar = doc.createElement('span');
  bBar.className = 'rh-bar';
  bBar.setAttribute('aria-label', msg('hud-bar'));
  bBar.textContent = '1.1';
  const bUndo = mkBtn('undo', msg('app-undo'), ICONS.undo, () => dispatch('undo'));
  const bOut = mkBtn('out', msg('hud-out'), ICONS.out, () => dispatch('out'));
  const gap = doc.createElement('span');
  gap.className = 'rh-top-gap';

  const topBar = doc.createElement('header');
  topBar.className = 'rh-top';
  topBar.setAttribute('role', 'toolbar');
  topBar.setAttribute('aria-label', msg('hud-room-controls'));
  const nav = doc.createElement('div');
  nav.className = 'rh-nav';
  const pan = mkBtn('pan', msg('clip-editor-mode-pan'), 'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4', () => {
    closeRing();
    setPan(!panning);
  });
  let panning = false;
  /** @param {boolean} on */
  function setPan(on) {
    panning = on;
    pan.setAttribute('aria-pressed', String(on));
    pan.dataset.on = on ? '1' : '0';
    stage.dataset.pan = pan.dataset.on;
  }
  setPan(false);
  pan.title = msg('hud-pan-tip');
  const fit = mkBtn('overview', msg('hud-whole-room'), 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6', () => {
    closeRing(); setPan(false); onLook?.({ at: 'all' });
  });
  /**
   * @param {string} id
   * @param {string} label
   * @param {string} icon
   * @param {number} by
   */
  const zoom = (id, label, icon, by) => {
    const b = mkBtn(id, label, icon, () => o.zoom?.(by));
    b.title = label;
    return b;
  };
  nav.append(zoom('minus',msg('hud-zoom-out'),'M5 12h14',1/1.4), zoom('plus',msg('hud-zoom-in'),'M5 12h14M12 5v14',1.4), pan, fit);
  topBar.append(bMenu, ...(host?.barred ? [] : [bPlay, bBar]), bUndo, gap, nav, ...(host?.barred ? [] : [bOut]));
  stage.append(topBar);

  // ---- Accessible backing tree
  let face = '';
  /** @type {HudFocusItem[]} */
  let cabinetItems = [];
  /** @param {string} id */
  const cabinetItem = id => cabinetItems.find(it => it.id === id);
  /**
   * @param {TableThing} t
   * @param {HudDeskControl} [q]
   * @returns {HudRect}
   */
  function faceRect(t,q) {
    const p = root.S88RoomDesk.entryOf(t,room)?.panel.pose || { y:80,z:0,roll:0 };
    const z = q?.z || 0, h = q?.kind === 'knob' ? .18+1.2*(q.r ?? 0) : .5;
    const c = Math.cos(p.roll), s = Math.sin(p.roll);
    const at = stand?.spot?.(t.slot,[q?.x || 0,p.y+c*h-s*z,p.z+s*h+c*z]) || /** @type {TableVec3} */ ([0, 0, 0]);
    const [x,y] = room.at(at);
    return { x:clamp(x-22,0,room.state.w-44),y:clamp(y-22,56,room.state.h-44),w:44,h:44 };
  }
  const focusTree = Focus.mount(stage, {
    dispatch,
    onFocus(id,restoring) {
      ui.focusId = id; wake();
      const item = cabinetItem(id);
      if (!restoring && item?.q) o.onControl?.(+(id.split(':')[1] ?? 0),item.q);
    },
    activate: activateProxy,
    nudge: nudgeProxy,
  });

  /** @param {number} px */
  const panForX = px => {
    const w = Math.max(1, stage.clientWidth || 1440);
    return clamp((px / w) * 2 - 1, -1, 1);
  };

  function wake() {
    ui.lastInput = performance.now();
    ++ui.touchSeq;
    if (ui.idle) {
      ui.idle = false;
      stage.dataset.idle = '0';
    }
  }
  const forced = root.matchMedia?.('(forced-colors: active)');
  for (const media of [highC, forced, calm]) media?.addEventListener?.('change', wake);
  const offLoad = stand?.onLoad?.(() => { ui.dirtyThumb = true; wake(); });

  /** @param {PointerEvent} ev */
  const onMoveParallax = ev => {
    const r = stage.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      ui.parallax[0] = clamp(((ev.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      ui.parallax[1] = clamp(((ev.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    }
    wake();
  };
  /** @param {DeviceOrientationEvent} ev */
  const onTilt = ev => {
    if (typeof ev.gamma === 'number' && typeof ev.beta === 'number') {
      ui.parallax[0] = clamp(ev.gamma / 35, -1, 1);
      ui.parallax[1] = clamp((ev.beta - 45) / 35, -1, 1);
    }
  };
  stage.addEventListener('pointermove', onMoveParallax, { passive: true });
  stage.addEventListener('pointerdown', wake, { passive: true });
  root.addEventListener('deviceorientation', onTilt, { passive: true });

  const viewport = () => ({ w: Math.max(320, stage.clientWidth || 1440), h: Math.max(320, stage.clientHeight || 900) });
  const isPhone = () => { const vp = viewport(); return vp.w < 700 || vp.h < 540; };
  const isModal = () => Boolean(ui.tray.open || ui.plates.length > 0);

  /**
   * Projected screen bounding box of a thing on the floor so plates never cover it.
   * @param {number} slot
   * @param {HudViewport} vp
   * @returns {HudScreenBox}
   */
  function thingScreenBox(slot, vp) {
    const s = table();
    const thing = s && T.at(s, slot);
    const k = thing && T.kind(thing.kind);
    const r = k ? Math.max(k.size[0], k.size[1]) * 0.56 : 24;
    const h = k ? Math.max(18, k.size[2]) : 28;
    const m = room?.middle?.('g' + slot);
    const cx = m ? m[0] : (thing?.x || 0);
    const cz = m ? m[2] : (thing?.y || 0);
    if (!room?.at || !room?.state?.vp) {
      return { minX: vp.w * 0.42, maxX: vp.w * 0.58, minY: vp.h * 0.35, maxY: vp.h * 0.65 };
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const dx of [-r, 0, r]) for (const dz of [-r, 0, r]) for (const dy of [0, h]) {
      const p = room.at([cx + dx, dy, cz + dz]);
      if (p && p[2] > 0.5) {
        minX = Math.min(minX, p[0]);
        maxX = Math.max(maxX, p[0]);
        minY = Math.min(minY, p[1]);
        maxY = Math.max(maxY, p[1]);
      }
    }
    if (!Number.isFinite(minX)) {
      return { minX: vp.w * 0.42, maxX: vp.w * 0.58, minY: vp.h * 0.35, maxY: vp.h * 0.65 };
    }
    return {
      minX: clamp(minX, 0, vp.w),
      maxX: clamp(maxX, 0, vp.w),
      minY: clamp(minY, 0, vp.h),
      maxY: clamp(maxY, 0, vp.h),
    };
  }

  // ---- Sync with commands: room.menu, room.adjust, room.look
  const roomUi = /** @type {HudRoomUiState | undefined} */ (A?.roomUi);
  if (roomUi) {
    roomUi.emit = (kind, data) => {
      wake();
      if (kind === 'menu') {
        drawer = null;
        const wasOpen = ui.tray.open;
        const prevSection = ui.tray.section;
        ui.tray.open = Boolean(data.open);
        if (!data.open) ui.addSpot = null;
        ui.tray.section = data.section || '';
        if (data.shelf) ui.tray.shelf = data.shelf;
        if (data.folder) ui.tray.folder = data.folder;
        ui.tray.page = 0;
        ui.swipePx = 0;
        springs.aim('tray:open', ui.tray.open ? 1 : 0, 'lid');
        springs.snap(springs.get('tray:slide', 0, 'lid'), 0);
        springs.aim('tray:slide', 1, 'lid');
        springs.snap(springs.get('tray:swipe', 0, 'lid'), 0);
        if (ui.tray.open && !wasOpen) {
          sound?.play('caseOpen', 0, 1);
          // Ease camera back a fraction as the touring case rises
          if (room?.zoom && room?.state?.vp && !room.farthest) {
            const vp = viewport();
            room.zoom(vp.w * 0.5, vp.h * 0.5, 0.94, false);
          }
        } else if (!ui.tray.open && wasOpen) {
          sound?.play('caseClose', 0, 0.9);
        } else if (ui.tray.open && prevSection !== ui.tray.section) {
          if (!ui.tray.section) sound?.play('catchReturn', -0.4, 0.9);
          else if (ui.tray.section === 'rooms' || ui.tray.section === 'songs') sound?.play('paper', 0, 1);
          else if (ui.tray.section === 'add') sound?.play('drawer', 0, 1);
          else if (ui.tray.section === 'film') {
            ui.reelTarget += Math.PI * 0.5;
            springs.aim('reel:spin', ui.reelTarget, 'crisp');
            sound?.play('reel', 0.25, 1);
          } else sound?.play('detent', 0, 0.85);
        }
        if (ui.tray.open) closeRing();
      } else if (kind === 'adjust') {
        syncPlates(data.plates || []);
      } else if (kind === 'look') {
        onLook?.(data);
      } else if (kind === 'lock') {
        onLock?.(data);
      } else if (kind === 'throw') {
        o.onThrow?.();
      } else if (kind === 'transform') {
        if (data.open === false) closeTransformSheet();
        else openTransformSheet(o.chosen?.());
      }
    };
  }

  /** @type {HTMLElement | null} */
  let txOverlay = null;
  function closeTransformSheet() {
    if (txOverlay) { txOverlay.remove(); txOverlay = null; }
  }
  /** @param {number} [slotArg] */
  function openTransformSheet(slotArg) {
    closeTransformSheet();
    const Grid = root.S88TransformGrid;
    const P = root.S88Plain;
    const s = table();
    if (!Grid || !P || !s || !stage) return;
    const thing = (slotArg != null ? T.at(s, slotArg) : null)
      || (s.chosen != null ? T.at(s, s.chosen) : null)
      || (s.things || []).find(q => Boolean(q.seq || T.kind(q.kind)?.gear))
      || (s.things || [])[0];
    if (!thing) { say?.(msg('hud-add-machine-first')); return; }
    const slot = thing.slot;
    const sheet = P.h('div', {
      class: 'rcard pl',
      role: 'dialog',
      'aria-label': msg('tx-title'),
      'data-k': 'room-tx-dialog',
      style: {
        position: 'absolute',
        left: '12px',
        top: '56px',
        width: 'min(520px, calc(100% - 24px))',
        'max-height': 'calc(100% - 76px)',
        'overflow-y': 'auto',
        padding: '12px',
        background: 'var(--pl-face, #fbfbfa)',
        'border-radius': '12px',
        'box-shadow': '0 0 0 1px rgba(24,30,34,0.08), 0 16px 50px rgba(24,30,34,0.28)',
        'z-index': '30',
      },
    });
    const mountHost = P.h('div', { style: { 'max-width': '100%' } });
    sheet.append(mountHost);
    stage.append(sheet);
    txOverlay = sheet;
    const seqTrack = thing.seq && typeof thing.seq === 'object' && 'track' in thing.seq && typeof thing.seq.track === 'number' ? thing.seq.track : undefined;
    const trkIdx = seqTrack ?? A?.standBy?.(slot)?.[0] ?? root.S88State?.U?.track ?? 0;
    const song = root.S88.song;
    const input = A?.transforms.previewInput(song, trkIdx, song.tracks[trkIdx]?.cur || 0);
    if (!input) return;
    Grid.mount(mountHost, {
      program: thing.transform || A?.transforms?.current || root.S88Transforms?.preset('canon'),
      attached: !!thing.transform,
      allowEmptyApply: true,
      previewOnMount: false,
      sourceNotes: input.notes,
      context: input.context,
      onApply(prog) {
        run('room.transform', { slot, program: prog });
        say?.(msg('hud-transform-on', { name: prog.name || msg('tx-title'), thing: T.called(s, thing) }));
        closeTransformSheet();
      },
      onRemove() {
        run('room.transform', { slot, program: null });
        closeTransformSheet();
      },
      onClose: closeTransformSheet,
    });
  }

  /** @param {readonly number[]} slots */
  function syncPlates(slots) {
    const vp = viewport();
    const phone = isPhone();
    const hadPlates = ui.plates.length > 0;
    const keep = phone ? slots.slice(-1) : slots;
    ui.plates = ui.plates.filter(p => keep.includes(p.slot));
    if (!hadPlates && keep.length && room?.state?.view) {
      ui.savedView = { ...room.state.view };
    }
    for (const slot of keep) {
      if (ui.plates.some(p => p.slot === slot)) continue;
      const p = createPlateState(slot, vp);
      if (p) {
        ui.plates.push(p);
        springs.snap(springs.get('plate:open:' + slot, 0, 'plate'), 0);
        springs.aim('plate:open:' + slot, 1, 'plate');
        sound?.play('detent', panForX(p.x + 140), 0.75);
      }
    }
    if (ui.plates.length) closeRing();
    else {
      room?.clearFraming?.();
      if (hadPlates && ui.savedView && room?.state) {
        room.state.follow = false;
        room.state.quick = true;
        room.state.goal = ui.savedView;
        ui.savedView = null;
      }
    }
  }

  /** @returns {HudPanelSpecCtx} */
  function plateCtx() {
    return {
      worn: o.worn,
      table: table() ?? null,
      song: root.S88?.song,
      A,
      filmList: root.S88RoomFilm?.list?.() || [],
    };
  }

  /**
   * @param {number} ax0
   * @param {number} ay0
   * @param {number} ax1
   * @param {number} ay1
   * @param {number} bx0
   * @param {number} by0
   * @param {number} bx1
   * @param {number} by1
   */
  function overlapArea(ax0, ay0, ax1, ay1, bx0, by0, bx1, by1) {
    const ox = Math.max(0, Math.min(ax1, bx1) - Math.max(ax0, bx0));
    const oy = Math.max(0, Math.min(ay1, by1) - Math.max(ay0, by0));
    return ox * oy;
  }

  /**
   * @param {number} slot
   * @param {HudViewport} vp
   * @returns {HudPlateState | null}
   */
  function createPlateState(slot, vp) {
    const s = table();
    const thing = s && T.at(s, slot);
    if (!thing) return null;
    const spec = Panel.specFor(T.kind(thing.kind), { ...thing, _table: s }, T, plateCtx());
    const lay = Panel.layout(spec, vp, 0);
    const anchorH = lay.stableH || lay.h;
    if (lay.phone) {
      const plateY = Math.round(vp.h - anchorH - 14);
      // Frame the chosen thing in the free area above the plate (>= 60% width or height) and inside the room.
      if (room?.frameSlot) {
        room.frameSlot(slot, { left: 10, top: 56, right: vp.w - 10, bottom: plateY - 10 }, { fill: 0.84, minFill: 0.62 });
      }
      return {
        slot,
        x: Math.round((vp.w - lay.w) * 0.5),
        y: plateY,
        side: 'bottom',
        page: 0,
        vx: 0,
        vy: 0,
      };
    }

    // Desk: pick the side (left vs right) with most free room considering BOTH the chosen thing & neighbours!
    const margin = 18;
    const gap = 24;
    /** @type {[number, number, number, number]} */
    const leftRect = [margin, 58, margin + lay.w, vp.h - 18];
    /** @type {[number, number, number, number]} */
    const rightRect = [vp.w - margin - lay.w, 58, vp.w - margin, vp.h - 18];
    const box = (room?.projectBox && room.projectBox(slot)) || thingScreenBox(slot, vp);
    let leftScore = overlapArea(box.minX, box.minY, box.maxX, box.maxY, ...leftRect) * 3;
    let rightScore = overlapArea(box.minX, box.minY, box.maxX, box.maxY, ...rightRect) * 3;
    for (const other of s.things || []) {
      if (other.slot === slot || T.plain?.(other.kind)) continue;
      const ob = (room?.projectBox && room.projectBox(other.slot)) || thingScreenBox(other.slot, vp);
      leftScore += overlapArea(ob.minX, ob.minY, ob.maxX, ob.maxY, ...leftRect);
      rightScore += overlapArea(ob.minX, ob.minY, ob.maxX, ob.maxY, ...rightRect);
    }
    const leftSpace = box.minX - gap - margin;
    const rightSpace = (vp.w - margin) - (box.maxX + gap);
    let side;
    if (Math.abs(leftScore - rightScore) > 400) side = leftScore < rightScore ? 'left' : 'right';
    else side = leftSpace >= rightSpace ? 'left' : 'right';

    const offset = ui.plates.length * 24;
    const x = side === 'left'
      ? Math.min(vp.w - margin - lay.w, margin + offset)
      : Math.max(margin, vp.w - margin - lay.w - offset);
    const freeRect = side === 'left'
      ? { left: x + lay.w + gap, top: 58, right: vp.w - margin, bottom: vp.h - 20 }
      : { left: margin, top: 58, right: x - gap, bottom: vp.h - 20 };

    // Always move the view aside if the chosen thing overlaps the plate strip OR is occluded (> 10%) by another body.
    let finalBox = box;
    const overlapsPlate = box.minX < x + lay.w + 8 && box.maxX > x - 8;
    const occluded = room?.visibleOcclusion ? room.visibleOcclusion(slot).some(o => o.coverage > 0.10) : false;
    if ((overlapsPlate || occluded) && room?.frameSlot) {
      const framed = room.frameSlot(slot, freeRect, { fill: 0.78 });
      if (framed) finalBox = framed;
    }
    const midY = (finalBox.minY + finalBox.maxY) * 0.5;
    const y = clamp(Math.round(midY - anchorH * 0.48 + offset), 62, Math.max(62, vp.h - anchorH - 18));
    return { slot, x: Math.round(x), y, side, page: 0, vx: 0, vy: 0 };
  }

  // ---- Ring control
  /** @param {number} slot */
  function openRing(slot) {
    wake();
    const s = table();
    const thing = s && T.at(s, slot);
    if (!thing) return;
    if (ui.ringSlot >= 0 && ui.ringSlot !== slot) {
      springs.aim('lift:' + ui.ringSlot, 0, 'lift');
    }
    ui.ringSlot = slot;
    springs.snap(springs.get('ring:open', 0, 'ring'), 0);
    springs.aim('ring:open', 1, 'ring');
    springs.aim('lift:' + slot, 1, 'lift');
    sound?.play('ratchet', 0, 0.7);
    focusTree.announce(T.called(s, thing));
  }

  function closeRing() {
    if (ui.ringSlot >= 0) {
      springs.aim('lift:' + ui.ringSlot, 0, 'lift');
      ui.ringSlot = -1;
    }
    springs.aim('ring:open', 0, 'ring');
  }

  /** @param {number} slot */
  function openPlate(slot) {
    if (slot == null || slot < 0) return;
    const t = T.at(table(),slot);
    if (t?.kind === 'desk' || t?.kind === 'looper') {
      closeRing();
      face = '';
      activateProxy('face:'+slot);
      const el = stage.querySelector(`[data-rh-id="face:${slot}"]`);
      if (el && 'focus' in el && typeof el.focus === 'function') el.focus();
      return;
    }
    run('room.adjust', { slot, open: true });
  }

  /** @param {number | null} [slot] */
  function closePlate(slot) {
    if (slot == null) { run('room.adjust', { open: false }); return; }
    run('room.adjust', { slot, open: false });
    sound?.play('catchReturn', 0, 0.65);
  }

  /**
   * Ensure a standing thing `slot` meets the visibility measure (>= 70% open, no thin foreground leg over middle, horn clear & facing <= 35 deg for synths, in safe area, >= 60 px on phone) for its ring.
   * @param {number} slot
   * @param {boolean} [userTurned]
   */
  function ensureThingSeen(slot, userTurned = false) {
    const s = table(), thing = s && T.at(s, slot);
    if (!thing || !room?.projectAt || !room?.eyeAt || !room?.state?.vp) return;
    stand?.table?.(s);
    const vp = viewport();
    const k = T.kind(thing.kind);
    const isSynth = thing.kind === 'synth';
    const box = thing.kind === 'desk' ? T.sizeOf(thing) :
      (thing.face && T.stands?.faceSize ? T.stands.faceSize(thing.face) : null) || thing.box || k?.size || [24, 24, 24];
    const horn = isSynth ? (thing.horn || defaultSynthHorn(box, 1)) : null;
    const Solid = root.S88TableSolid;
    const others = T.bodies ? T.bodies(s).filter(b => b.id !== 'g' + slot) : [];
    const flatsList = Solid?.flats ? others.flatMap(b => Solid.flats(b)) : [];
    const curV = room.state.goal || room.state.view;
    const turn = thing.turn || 0;
    const vis0 = spotVisibility(thing.x, thing.y, box, room, flatsList, vp, curV, false, turn, horn);
    const faceOk = !isSynth || userTurned || vis0.facingDeg <= 35;
    if (vis0.ok && faceOk) return;

    const safe = safeAreaFor(vp, false);
    if (!isSynth && room.frameSlot) {
      room.frameSlot(slot, safe, { fill: 0.62, minFill: 0.25 });
      const vFramed = room.state.goal || room.state.view;
      if (spotVisibility(thing.x, thing.y, box, room, flatsList, vp, vFramed, false, turn, null).ok) return;
    }
    if (!room.clampView || !room.setView) return;
    const vw = Math.max(320, vp.w || 1440), vh = Math.max(320, vp.h || 900);
    const phone = vw < 700 || vh < 540;
    const tfV = Math.tan((phone ? 0.86 : 0.72) * 0.5), tfH = tfV * (vw / vh);
    const safeWFrac = (safe.right - safe.left) / vw, safeHFrac = (safe.bottom - safe.top) / vh;
    const totalW = isSynth ? (box[0] + 6 + SYNTH_HORN[0]) : Math.max(box[0], box[1]);
    const totalH = isSynth ? Math.max(root.S88Tabletop.lift(box) + box[2], root.S88Tabletop.TRAY + SYNTH_HORN[2]) : box[2];
    const rH = Math.hypot(totalW, box[1]) * 0.5;
    const dNeed = clamp(Math.max(
      (totalH * 0.68) / Math.max(0.08, tfV * safeHFrac) + rH * 0.60,
      ((isSynth ? totalW : Math.min(box[0], box[1])) * 0.68) / Math.max(0.08, tfH * safeWFrac) + (isSynth ? box[1] * 0.55 : Math.max(box[0], box[1]) * 0.52)
    ), 95, 1100);
    const tallYaw = vh > vw ? Math.PI * 0.5 : 0;
    // Aim at combined midpoint (case + horn) for synths so the horn stays clear of the right screen edge
    let aimX = thing.x, aimY = thing.y;
    if (horn) {
      const tr = turn * Math.PI / 180, tc = Math.cos(tr), ts = Math.sin(tr);
      const midLx = (horn[0] + (horn[0] >= 0 ? SYNTH_HORN[0] * 0.5 - box[0] * 0.5 : -SYNTH_HORN[0] * 0.5 + box[0] * 0.5)) * 0.5;
      aimX = thing.x + midLx * tc;
      aimY = thing.y + midLx * ts;
    }
    /** @type {[number, number, number, number]} */
    const extra = [aimX - totalW * 0.6 - 16, aimY - box[1] * 0.6 - 16, aimX + totalW * 0.6 + 16, aimY + box[1] * 0.6 + 16];
    // For synths, try camera yaws that look directly at the synth's front (`turn`) first!
    const frontRad = turn * Math.PI / 180;
    const frontYaw = Math.atan2(-Math.sin(frontRad), Math.cos(frontRad)) - tallYaw;
    const yaws = isSynth && !userTurned
      ? [frontYaw, frontYaw + 0.35, frontYaw - 0.35, frontYaw + 0.52, frontYaw - 0.52, curV.yaw]
      : [curV.yaw, Math.PI * 0.5 - tallYaw, -Math.PI * 0.5 - tallYaw, -tallYaw, Math.PI - tallYaw, curV.yaw + 0.6, curV.yaw - 0.6];
    for (const pitch of [clamp(Math.max(curV.pitch, 0.44), 0.28, 0.82), 0.30, 0.68]) {
      for (const yaw of yaws) {
        for (const dTry of [dNeed, dNeed * 1.35, dNeed * 1.75, dNeed * 0.8]) {
          const vTry = room.clampView({ x: aimX, y: aimY, h: 0, d: dTry, yaw, pitch }, extra);
          const vis = spotVisibility(thing.x, thing.y, box, room, flatsList, vp, vTry, false, turn, horn);
          if (vis.ok && (!isSynth || userTurned || vis.facingDeg <= 35)) {
            room.setView(vTry, true);
            return;
          }
        }
      }
    }
  }

  // ---- Floor placement mode (picking up a thing from Add sample drawer)
  /**
   * the Add shelf, and what is taken from it goes to this place on the floor
   * @param {HudVec2} xy
   */
  function addAt(xy) {
    wake();
    const f = room?.floor?.(xy[0], xy[1]);
    run('room.menu', { open: true, section: 'add' });
    ui.addSpot = f && f.every(Number.isFinite) ? f : null;
  }
  /** @param {HudTrayCell} item */
  function startPlacement(item) {
    wake();
    const spot = ui.addSpot;
    ui.addSpot = null;
    run('room.menu', { open: false });
    // A robot added while a piano stands in the room sits straight down at it (no x/y).
    if (item.id === 'robot' && table()?.things?.some(t => t.kind === 'piano')) {
      const ok = run('room.add', { kind: 'robot' });
      if (ok !== false) {
        sound?.play('drawer', 0, 0.85);
        const added = table()?.things?.at(-1);
        if (added) {
          ensureThingSeen(added.slot);
          openRing(added.slot);
        }
      }
      return;
    }
    const vp = viewport();
    const v = room?.state?.goal || room?.state?.view || { x: 0, y: 0 };
    const centerFloor = (typeof room?.floor === 'function' && room?.state?.vp) ? room.floor(vp.w * 0.5, vp.h * 0.52) : null;
    /** @type {HudVec2} */
    const seed = spot || centerFloor || [v.x, v.y];
    const kind = item.repKind || item.id;
    const synthFace = item.synthFace || '';
    const picked = findSeenSpot(kind, synthFace, seed, room, table(), T, vp, { allowCamera: true, strictWant: Boolean(spot) });
    ui.placing = {
      kind,
      synthFace,
      singer: typeof item.args?.singer === 'number' ? item.args.singer : undefined,
      imgPath: item.imgPath || '',
      title: item.title || '',
      x: picked.x, y: picked.y, turn: picked.turn || 0,
      horn: picked.horn || null,
      userTurned: false,
      playable: item.playable,
    };
    if (picked.view && room?.setView) {
      room.setView(picked.view, true);
    }
    springs.snap(springs.get('place:lift', 0, 'lift'), 0);
    springs.aim('place:lift', 1, 'lift');
    const touch = isPhone() || ui.lastPointerType === 'touch';
    say?.(placePrompt(touch));
  }

  function confirmPlacement() {
    if (!ui.placing) return;
    const p = ui.placing;
    ui.placing = null;
    say?.('');
    const x = Math.round(p.x), y = Math.round(p.y), turn = Math.round(p.turn);
    const hornArg = (p.synthFace || p.kind === 'synth') && Array.isArray(p.horn) ? { horn: p.horn } : {};
    const args = p.synthFace
      ? { kind: 'synth', face: p.synthFace, x, y, turn, ...hornArg }
      : { kind: p.kind, x, y, turn, ...hornArg,
          ...(p.singer != null ? {singer:p.singer} : {}) };
    const res = run('room.add', args);
    if (res === false) return;
    /** @param {unknown} ok */
    const finish = ok => {
      if (ok === false) return;
      sound?.play('drawer', 0, 0.85);
      const added = table()?.things?.at(-1);
      if (added) {
        ensureThingSeen(added.slot, Boolean(p.userTurned));
        openRing(added.slot);
      }
    };
    if (res && typeof res === 'object' && 'then' in res && typeof res.then === 'function') res.then(finish);
    else finish(res);
  }

  function cancelPlacement() {
    if (!ui.placing) return;
    ui.placing = null;
    say?.('');
    sound?.play('catchReturn', 0, 0.7);
  }

  function currentPlaceButtons() {
    if (!ui.placing) return [];
    if (!isPhone() && ui.lastPointerType !== 'touch') return [];
    return placeButtonsLayout(ui.placing, room, viewport());
  }

  // ---- Walls & air + Mix desk command runners
  /**
   * @param {HudTrayPlacedControl} item
   * @param {number} val
   * @param {number} choiceIndex
   * @param {string} [merge]
   */
  function applyRoomControl(item, val, choiceIndex, merge) {
    if (item.id === 'hudSound') {
      const next = !(sound?.enabled !== false);
      sound?.setEnabled(next);
      if (next) sound?.play('detent', 0, 0.9);
      return;
    }
    if (item.id === 'keeps') {
      ui.keeps = !ui.keeps;
      sound?.play('detent', 0, 0.85);
      say?.(msg(ui.keeps ? 'hud-keep-moves-on' : 'hud-keep-moves-off'));
      return;
    }
    const s = table();
    if (!s) return;
    if (item.id === 'listen' && choiceIndex >= 0) {
      run('room.listen', { direct: choiceIndex === 0 });
      return;
    }
    if (item.id === 'style' && choiceIndex >= 0) {
      run('room.style', { value: Tray.STYLE_IDS[choiceIndex] });
      sound?.play('detent', 0, 0.8);
      return;
    }
    if (item.id === 'walls' && choiceIndex >= 0) {
      const wall = Tray.WALL_IDS[choiceIndex];
      if (wall) { run('room.size', { walls: wall }); sound?.play('detent', 0, 0.8); }
      return;
    }
    if (item.id === 'sizePreset' && choiceIndex >= 0) {
      const pr = Tray.ROOM_PRESETS?.[choiceIndex];
      if (pr) { run('room.size', pr.args); sound?.play('detent', 0, 0.85); }
      return;
    }
    if (item.id === 'from' && choiceIndex >= 0) {
      run('room.from', { value: choiceIndex > 0 ? 'KEYS' : 'TRACK' });
      sound?.play('detent', 0, 0.8);
      return;
    }
    if (item.id === 'bars' && choiceIndex >= 0) {
      const b = Tray.BARS_VALUES?.[choiceIndex];
      if (b) { run('room.bars', { value: b }); sound?.play('detent', 0, 0.8); }
      return;
    }
    if (item.id === 'cloth') {
      run('room.cloth', { value: !s.cloth });
      sound?.play('detent', 0, 0.85);
      return;
    }
    if (item.id === 'forget') { run('room.forget', {}); sound?.play('detent', 0, 0.8); return; }
    if (item.id === 'inTime') { run('room.inTime', {}); sound?.play('detent', 0, 0.8); return; }
    if (item.id === 'dry') { run('room.pour', { x: 0, y: 0, grams: 0 }); sound?.play('detent', 0, 0.8); return; }
    if (item.id === 'width') {
      run('room.size', { w: Math.round(300 + (val / 100) * 2100) }, merge);
    } else if (item.id === 'depth') {
      run('room.size', { d: Math.round(300 + (val / 100) * 2100) }, merge);
    } else if (item.id === 'mix') {
      run('room.size', { mix: Math.round(val) }, merge);
    } else if (item.id === 'light') {
      run('room.light', { value: Math.round(val) }, merge);
    } else if (item.id === 'mic0' || item.id === 'mic') {
      const z = Math.round(20 + (val / 100) * 200);
      run('room.mic', { k: 0, z }, merge);
    } else if (item.id === 'mic1') {
      const z = Math.round(20 + (val / 100) * 200);
      run('room.mic', { k: 1, z }, merge);
    } else if (item.id === 'frailty' && C?.get?.('room.frailty')) {
      run('room.frailty', { value: Math.round(clamp(val, 0, 100)) }, merge);
    }
    sound?.play('slide', 0, 0.6);
  }

  /**
   * @param {HudTrayPlacedStrip} strip
   * @param {number} val
   * @param {string} [merge]
   */
  function applyMixLevel(strip, val, merge) {
    const v = Math.round(clamp(val, 0, strip.slide.max));
    if (strip.track < 0) run('room.level', { value: v }, merge);
    else run('track.level', { t: strip.track, value: v }, merge);
    sound?.play('slide', 0, 0.6);
  }

  // ---- Pointer-free logical action dispatcher (gamepad-ready)
  /** @param {string} action */
  function dispatch(action) {
    wake();
    if (action === 'menu') {
      run('room.menu', { open: !ui.tray.open, section: '' });
      return true;
    }
    if (action === 'play') { host?.play?.(); return true; }
    if (action === 'undo') { host?.undo?.(); return true; }
    if (action === 'out') { host?.leave?.(); return true; }
    if (action === 'back') {
      const step = Focus.escapeStep({
        placing: Boolean(ui.placing),
        trayOpen: ui.tray.open,
        traySection: ui.tray.section,
        platesCount: ui.plates.length,
        ringOpen: ui.ringSlot >= 0,
        nearOpen: Boolean(o.isNear?.()),
        selected: Boolean(o.selected?.()),
      });
      if (step === 'cancel-place') cancelPlacement();
      else if (step === 'tray-back') run('room.menu', { open: true, section: '' });
      else if (step === 'tray-close') run('room.menu', { open: false });
      else if (step === 'plate-close') closePlate(ui.plates.at(-1)?.slot);
      else if (step === 'ring-close') closeRing();
      else if (step === 'look-back') onBack?.();
      else if (step === 'deselect') o.deselect?.();
      else say?.(msg(host?.barred ? 'hud-other-views-top' : 'hud-in-room-out'));
      return step !== 'none';
    }
    return false;
  }

  // ---- Backing DOM proxy activation & keyboard nudges
  /** @param {string} id */
  function activateProxy(id) {
    wake();
    if (id.startsWith('face:')) {
      const parts = id.split(':'), slot = +(parts[1] ?? 0);
      if (parts.length === 4) nudgeProxy(id,0);
      else if (parts.length === 3) face = face === id ? 'face:'+slot+':' : id;
      else {
        const desk = T.at(table(),slot)?.kind === 'desk';
        face = face.startsWith(id+':') ? '' : id+(desk ? ':' : ':0');
        if (face) onLook?.({ slot,at:'near' });
      }
      return;
    }
    if (id === 'place:set') { confirmPlacement(); return; }
    if (id === 'place:cancel') { cancelPlacement(); return; }
    if (id === 'tray:back') { run('room.menu', { open: true, section: '' }); return; }
    if (id === 'tray:close') { run('room.menu', { open: false }); return; }
    if (id === 'tray:prev') { stepTrayPage(-1); return; }
    if (id === 'tray:next') { stepTrayPage(1); return; }
    if (id.startsWith('tray:shelf:')) { ui.tray.shelf = id.slice(11); ui.tray.page = 0; sound?.play('drawer', 0, 0.75); return; }
    if (id.startsWith('tray:folder:')) { ui.tray.folder = id.slice(12); ui.tray.page = 0; sound?.play('paper', 0, 0.85); return; }
    if (id.startsWith('tray:mixTab:')) { ui.tray.mixTab = id.slice(12); ui.tray.page = 0; sound?.play('detent', 0, 0.75); return; }
    if (id.startsWith('tray:mix:adj:')) {
      sound?.play('detent', 0, 0.8);
      run('room.menu', { open: false });
      run('room.adjust', { slot: Number(id.slice(13)), open: true });
      return;
    }
    if (id.startsWith('tray:mix:take:')) {
      sound?.play('detent', 0, 0.8);
      run('room.take', { slot: Number(id.slice(14)) });
      return;
    }
    if (id.startsWith('tray:cell:')) {
      const lay = currentTrayLayout();
      const cell = lay?.cells.find(c => c.id === id.slice(10));
      if (cell) runTrayCell(cell);
      return;
    }
    if (id.startsWith('tray:room:')) {
      const parts = id.slice(10).split(':');
      const lay = currentTrayLayout();
      const ctrl = lay?.controls.find(c => c.id === parts[0]);
      if (ctrl) applyRoomControl(ctrl, ctrl.def ?? 50, parts[1] != null ? Number(parts[1]) : -1);
      return;
    }
    if (id.startsWith('tray:mix:mute:')) { sound?.play('detent', 0.3, 0.8); run('track.mute', { t: Number(id.slice(14)) }); return; }
    if (id.startsWith('tray:mix:solo:')) { sound?.play('detent', 0.3, 0.8); run('track.solo', { t: Number(id.slice(14)) }); return; }
    if (id.startsWith('tray:part:')) {
      sound?.play('paper', 0, 0.7);
      run('section.select', { k: Number(id.slice(10)) });
      return;
    }
    if (id.startsWith('tray:act:')) {
      const lay = currentTrayLayout();
      const act = lay?.actions?.find(a => a.id === id.slice(9));
      if (act) { sound?.play('detent', 0, 0.8); run('room.menu', { open: false }); run(act.command, act.args || {}); }
      return;
    }
    if (id.startsWith('tray:cam:look:')) {
      sound?.play('detent', 0, 0.8);
      run('room.menu', { open: false });
      run('room.look', { slot: Number(id.slice(14)), at: 'near' });
      return;
    }
    if (id.startsWith('tray:cam:adj:')) {
      sound?.play('detent', 0, 0.8);
      run('room.menu', { open: false });
      run('room.adjust', { slot: Number(id.slice(13)), open: true });
      return;
    }
    if (id.startsWith('ring:')) {
      const tok = currentRingTokens().find(t => t.id === id.slice(5));
      if (tok) runRingAction(tok);
      return;
    }
    const pm = /^plate:(\d+):(head|tab|ctrl):(.+)$/.exec(id);
    if (!pm) return;
    const slot = Number(pm[1]), kind = pm[2] || '', rest = pm[3] || '';
    const plate = ui.plates.find(p => p.slot === slot);
    if (!plate) return;
    if (kind === 'head') runPlateHead(plate, rest);
    else if (kind === 'tab') { plate.page = Number(rest); sound?.play('detent', panForX(plate.x + 120), 0.7); }
    else if (kind === 'ctrl') {
      const s = table(), thing = s && T.at(s, slot);
      if (!thing) return;
      const spec = Panel.specFor(T.kind(thing.kind), { ...thing, _table: s }, T, plateCtx());
      const allItems = spec.groups.flatMap(g => g.items);
      const exact = allItems.find(it => it.id === rest);
      if (exact) {
        if (exact.type === 'action') { runPlateAction(plate, exact); return; }
        if (exact.type === 'switch') {
          sound?.play('detent', panForX(plate.x + 120), 0.9);
          const on = (exact.value ?? 0) > 0;
          if (exact.id === 'sw:hear') run('stand.hear', { slot, value: !on });
          else if (exact.id.startsWith('ins:byp:')) run('insert.bypass', { t: exact.fxTrack, slot: exact.fxSlot });
          else run('room.set', { slot, key: exact.id, value: on ? 0 : 100 });
          return;
        }
        if (exact.type === 'slide' && exact.stringIndex == null) {
          run('room.set', { slot, key: exact.id, value: exact.def ?? 50 });
          return;
        }
      }
      const lastColon = rest.lastIndexOf(':');
      if (lastColon > 0) {
        const itemId = rest.slice(0, lastColon);
        const cIdx = Number(rest.slice(lastColon + 1));
        const ch = allItems.find(it => it.id === itemId);
        if (ch && ch.type === 'choice' && Number.isFinite(cIdx)) {
          sound?.play('detent', panForX(plate.x + 120), 0.85);
          if (ch.part && ch.ofList?.[cIdx]) run('room.make', { slot, part: ch.part, of: ch.ofList[cIdx] });
          else if (ch.labTypes?.[cIdx]) run('insert.add', { t: ch.fxTrack, type: ch.labTypes[cIdx] });
          else if (ch.marks?.[cIdx]) run('room.set', { slot, key: ch.id, value: ch.marks[cIdx][0] });
        }
      }
    }
  }

  /**
   * @param {string} id
   * @param {number} delta
   */
  function nudgeProxy(id, delta) {
    if (id.startsWith('face:')) {
      const item = cabinetItem(id);
      if (item?.q) o.onControl?.(+(id.split(':')[1] ?? 0),item.q,delta);
      return;
    }
    if (id.startsWith('tray:room:')) {
      const ctrlId = id.slice(10);
      const lay = currentTrayLayout();
      const ctrl = lay?.controls.find(c => c.id === ctrlId);
      if (ctrl) applyRoomControl(ctrl, clamp((ctrl.value ?? 0) + delta, 0, 100), -1, 'key:room:' + ctrlId);
      return;
    }
    if (id.startsWith('tray:mix:slide:')) {
      const sid = id.slice(15);
      const lay = currentTrayLayout();
      const st = lay?.strips.find(s => s.id === sid);
      if (st) applyMixLevel(st, st.level + delta, 'key:mix:' + sid);
      return;
    }
    const pm = /^plate:(\d+):ctrl:([^:]+)$/.exec(id);
    if (!pm) return;
    const slot = Number(pm[1]), dialId = pm[2] || '';
    const s = table(), thing = s && T.at(s, slot);
    if (!thing) return;
    const next = clamp(Math.round((T.value(thing, dialId) + delta) * 10) / 10, 0, 100);
    run('room.set', { slot, key: dialId, value: next }, 'key:' + slot + ':' + dialId);
  }

  /**
   * @param {number} delta
   * @param {number} [fromPx]
   */
  function stepTrayPage(delta, fromPx = 0) {
    const lay = currentTrayLayout();
    const maxPage = Math.max(0, (lay?.pager?.pageCount || 1) - 1);
    const next = clamp(ui.tray.page + delta, 0, maxPage);
    if (next !== ui.tray.page) {
      ui.tray.page = next;
      const start = fromPx || (delta > 0 ? 90 : -90);
      springs.snap(springs.get('tray:swipe', 0, 'lid'), start);
      springs.aim('tray:swipe', 0, 'lid');
      sound?.play(lay?.kind === 'add' ? 'drawer' : 'paper', delta > 0 ? 0.3 : -0.3, 0.9);
    } else {
      springs.snap(springs.get('tray:swipe', 0, 'lid'), fromPx);
      springs.aim('tray:swipe', 0, 'lid');
    }
    ui.swipePx = 0;
  }

  /** @param {HudTrayCell} cell */
  function runTrayCell(cell) {
    if (cell.kind === 'section') {
      if (cell.ready) {
        run(cell.command, cell.id === 'throw' ? { section: 'throw' } : cell.args || {});
      } else {
        run('room.menu', { open: false });
        run(cell.command, cell.args || {});
      }
    } else if (cell.kind === 'thing') {
      if (cell.available === false) {
        say?.(C.whyNot?.(cell.command, cell.args) || cell.title || '');
        return;
      }
      sound?.play('drawer', 0, 0.8);
      if (cell.bring) {
        run('room.menu', { open: false });
        run('room.bring', { preset: cell.presetId });
      } else {
        startPlacement(cell);
      }
    } else if (cell.kind === 'room') {
      sound?.play('paper', 0, 0.9);
      if (cell.command === 'room.use' && (host?.playing?.() || root.S88?.status?.playing)) {
        if (root.S88?.stop) root.S88.stop();
        else host?.play?.();
      }
      closeRing();
      cancelPlacement();
      ui.drag = null;
      ui.plates = [];
      ui.savedView = null;
      if (roomUi) roomUi.plates = [];
      room?.clearFraming?.();
      run('room.menu', { open: false });
      run(cell.command, cell.args);
    }
  }

  /** @param {HudRingToken} tok */
  function runRingAction(tok) {
    sound?.play('detent', panForX(tok.cx), 0.9);
    closeRing();
    if (tok.id === 'patch') { o.patch?.(Number(tok.args.from)); return; }
    if (tok.id === 'transform') { openTransformSheet(typeof tok.args?.slot === 'number' ? tok.args.slot : undefined); return; }
    run(tok.command, tok.args || {});
  }

  /**
   * @param {HudPlateState} plate
   * @param {string} btnId
   */
  function runPlateHead(plate, btnId) {
    const s = table(), thing = s && T.at(s, plate.slot);
    if (btnId === 'instrument' && thing) {
      const t = A?.standBy?.(plate.slot)?.[0];
      if (t != null) {
        const name = document.querySelector('[data-rh-id="plate:' + plate.slot + ':head:instrument"]');
        void (root.parent || root).S88InstrumentName?.open(t, name instanceof HTMLElement ? name : null);
      }
      return;
    }
    if (btnId === 'close') { closePlate(plate.slot); return; }
    if (btnId === 'mend' && thing) { sound?.play('detent', 0, 0.85); run('room.mend', { slot: thing.slot }); return; }
    if (btnId === 'preset' && thing) {
      const spec = Panel.specFor(T.kind(thing.kind), { ...thing, _table: s }, T, plateCtx());
      if (!spec.presets.length) return;
      plate.presetIndex = ((plate.presetIndex ?? -1) + 1) % spec.presets.length;
      const p = spec.presets[plate.presetIndex];
      if (!p) return;
      sound?.play('detent', 0, 0.85);
      if (thing.kind === 'scope') run('scope.preset', { name: p.name });
      else run('room.preset', { slot: thing.slot, name: p.name });
      say?.(spec.title + ': ' + p.label);
    }
  }

  /**
   * @param {HudPlateState} plate
   * @param {HudPanelControl} item
   */
  function runPlateAction(plate, item) {
    const s = table(), thing = s && T.at(s, plate.slot);
    if (!thing) return;
    const slot = thing.slot;
    const k = T.kind(thing.kind);
    sound?.play('detent', panForX(plate.x + 120), 0.85);
    if (item.id === 'act:mend') { run('room.mend', { slot }); return; }
    if (item.id === 'act:scars') { run('room.scars', { slot }); return; }
    if (item.id === 'act:pour') { run('room.pour', { x: Math.round(thing.x), y: Math.round(thing.y), grams: 20 }); return; }
    if (item.id === 'act:dry') { run('room.pour', { x: 0, y: 0, grams: 0 }); return; }
    if (item.id.startsWith('ins:rem:')) { run('insert.remove', { t: item.fxTrack, slot: item.fxSlot }); return; }
    if (item.id.startsWith('act:untie:')) { run('room.untie', { string: item.stringIndex }); return; }
    if (item.id === 'act:tie') {
      const belt = Boolean(k.belt && !k.outs?.length);
      const targets = (s.things || []).filter(o => {
        if (o.slot === slot) return false;
        const ok = T.kind(o.kind);
        return belt ? Boolean(ok?.belt) : Boolean(ok?.ins?.length);
      });
      if (!targets.length) { say?.(msg('hud-nothing-to-connect')); return; }
      plate.tieIndex = ((plate.tieIndex ?? -1) + 1) % targets.length;
      const to = targets[plate.tieIndex];
      if (to) run('room.tie', { from: slot, to: to.slot, ...(belt ? { belt: true } : {}) });
      return;
    }
    if (item.id === 'act:player') {
      const standing = A?.standBy ? A.standBy(slot) : [];
      const tracks = root.S88?.song?.tracks || [];
      const hostIdx = A?.tabletopTrack ? A.tabletopTrack() : -1;
      const avail = tracks.map((_, i) => i).filter(i => i !== hostIdx && (!tracks[i]?.host || tracks[i].host.id === 'stand'));
      if (!standing.length) {
        if (avail.length) run('stand.by', { slot, track: avail[0] });
        else run('stand.by', { slot, fresh: true });
      } else {
        const idx = standing[0] != null ? avail.indexOf(standing[0]) : -1;
        if (idx >= 0 && idx + 1 < avail.length) run('stand.by', { slot, track: avail[idx + 1] });
        else run('stand.by', { slot });
      }
      return;
    }
    if (item.id === 'act:playerNew') { run('stand.by', { slot, fresh: true }); return; }
    if (item.id === 'act:knob') {
      const knobCmd = C?.get?.('stand.knob');
      const opts = knobCmd && typeof knobCmd.opts === 'function'
        ? /** @type {Array<{ value: unknown }>} */ (knobCmd.opts(C.ctx(), {}) || [])
        : [];
      if (!opts.length) return;
      plate.knobIndex = ((plate.knobIndex ?? -1) + 1) % opts.length;
      const opt = opts[plate.knobIndex];
      if (opt) run('stand.knob', { slot, knob: opt.value });
      return;
    }
    if (item.id === 'act:rack') {
      const standing = A?.standBy ? A.standBy(slot) : [];
      const trIdx = item.fxTrack != null ? item.fxTrack : (standing[0] != null ? standing[0] : (A?.tabletopTrack?.() ?? -1));
      if (trIdx >= 0) {
        const surf = /** @type {{ page?: { enter?(view: string): void; g?: { U?: { t: number } } } } | undefined} */ (root.parent?.S88Surface || root.S88Surface);
        if (surf?.page?.enter) {
          if (surf.page.g?.U) surf.page.g.U.t = trIdx;
          surf.page.enter('room:face');
        }
        root.dispatchEvent?.(new CustomEvent('room:face', { detail: { track: trIdx, slot } }));
      }
      return;
    }
    if (item.id === 'act:speaker') {
      const spkCmd = C?.get?.('stand.speaker');
      const opts = spkCmd && typeof spkCmd.opts === 'function'
        ? /** @type {Array<{ value: unknown }>} */ (spkCmd.opts(C.ctx(), {}) || [])
        : [];
      if (!opts.length) return;
      plate.spkIndex = ((plate.spkIndex ?? -1) + 1) % opts.length;
      const opt = opts[plate.spkIndex];
      if (opt) run('stand.speaker', { slot, kind: opt.value });
      return;
    }
    if (item.id === 'act:pattern') {
      const beats = A?.tabletopBeats ? A.tabletopBeats() : [];
      if (!beats.length) return;
      plate.patIndex = ((plate.patIndex ?? -1) + 1) % beats.length;
      const beat = beats[plate.patIndex];
      if (beat) run('room.pattern', { name: beat.name });
      return;
    }
    if (item.id === 'act:learn') {
      const tracks = root.S88?.song?.tracks || [];
      const dt = tracks.findIndex(tr => tr?.mode === 3 && tr.patterns?.some(p => p.notes?.length));
      if (dt >= 0) run('room.learn', { track: dt });
      else say?.(msg('hud-no-drum-track'));
      return;
    }
    if (item.id === 'act:clearPegs') { run('room.pins', { slot, list: [] }); return; }
    if (item.id === 'act:print') { run('room.print', { slot }); return; }
    if (item.id === 'act:printAll') { run('room.printAll', {}); return; }
    if (item.id === 'act:clip') { run('room.clip', { slot }); return; }
    if (item.id.startsWith('act:watch:')) {
      run('videosynth.source',{slot:Number(item.id.slice(10)),key:'clip',value:'camera:'+slot});
      return;
    }
    if (item.id === 'act:channel') { root.S88Host.picturePanel(thing.kind==='glitch'?undefined:slot); return; }
    if (item.id === 'act:panel') {
      if (thing.kind === 'scope') run('scope.open', { scope: slot });
      else {
        root.S88RoomParts.need('videoPanel').then(() => {
          if (T.at(table(), slot)?.kind === thing.kind) root.S88VideoPanel.open(slot, run);
        }).catch(e => say?.(e instanceof Error ? e.message : String(e)));
      }
      return;
    }
    if (item.command && item.command.startsWith('room.tape.')) {
      run(item.command, {});
    }
  }

  // ---- Live layout helpers
  // Focus, pointer picking and drawing share one Add page. The song is
  // immutable, so placement permissions live until the next edit or undo.
  /** @type {{ key: string; song: Song | undefined; layout: HudTrayLayout } | null} */
  let drawer = null;
  function currentTrayLayout() {
    if (!ui.tray.open && springs.value('tray:open', 0) < 0.02) return null;
    if (ui.tray.section === 'add') {
      const vp = viewport(), song = root.S88?.song;
      const key = [vp.w, vp.h, ui.tray.shelf, ui.tray.page, root.S88Wholes?.ALL?.length].join('|');
      if (drawer?.key !== key || drawer.song !== song) {
        drawer = { key, song, layout: Tray.layout(ui.tray, vp, T, C) };
      }
      return drawer.layout;
    }
    drawer = null;
    return Tray.layout(ui.tray, viewport(), T, C, startsHere?.(), {
      tableState: table(),
      song: root.S88?.song,
      A,
      playing: Boolean(host?.playing?.()),
      keeps: ui.keeps,
      soundEnabled: sound?.enabled !== false,
    });
  }

  function currentRingTokens() {
    const open = springs.value('ring:open', 0);
    if (ui.ringSlot < 0 || open < 0.05) return [];
    const s = table(), thing = s && T.at(s, ui.ringSlot);
    if (!thing) return [];
    const actions = Ring.actionsFor(thing, T, C, A, stand);
    const m = room?.middle?.('g' + thing.slot);
    const proj = m ? room.at([m[0], m[1], m[2]]) : [viewport().w * 0.5, viewport().h * 0.5, 100];
    return Ring.layout(actions, proj[0] ?? 0, proj[1] ?? 0, viewport(), open);
  }

  function currentPlates() {
    const s = table(), vp = viewport();
    if (!s) return [];
    /** @type {Array<{ state: HudPlateState; slot: number; spec: HudPanelSpec; layout: HudPanelLayout; frame: HudRect }>} */
    const out = [];
    for (const p of ui.plates) {
      const thing = T.at(s, p.slot);
      if (!thing) continue;
      const spec = Panel.specFor(T.kind(thing.kind), { ...thing, _table: s }, T, plateCtx());
      const lay = Panel.layout(spec, vp, p.page);
      const anchorH = lay.stableH || lay.h;
      if (lay.phone) {
        p.x = Math.round((vp.w - lay.w) * 0.5);
        p.y = Math.round(vp.h - anchorH - 14);
        p.side = 'bottom';
      } else {
        p.x = clamp(p.x, 12, Math.max(12, vp.w - lay.w - 12));
        p.y = clamp(p.y, 58, Math.max(58, vp.h - anchorH - 14));
      }
      out.push({ state: p, slot: p.slot, spec, layout: lay, frame: { x: p.x, y: p.y, w: lay.w, h: lay.h } });
    }
    return out;
  }

  // ---- Pointer hit-testing & drag handling
  /**
   * @param {PointerEvent} ev
   * @param {TableVec2} xy
   */
  function onPointerDown(ev, xy) {
    if (ev?.pointerType) ui.lastPointerType = ev.pointerType;
    wake();
    if (ui.placing) {
      for (const b of currentPlaceButtons()) {
        if (xy[0] >= b.x && xy[0] <= b.x + b.w && xy[1] >= b.y && xy[1] <= b.y + b.h) {
          if (b.id === 'place:set') confirmPlacement();
          else cancelPlacement();
          return true;
        }
      }
      const touch = isPhone() || ev?.pointerType === 'touch';
      const f = room?.floor?.(xy[0], xy[1]);
      if (f && !touch) {
        const res = findSeenSpot(ui.placing.kind, ui.placing.synthFace, f, room, table(), T, viewport(), {
          allowCamera: false, strictWant: true, fixedTurn: ui.placing.userTurned ? ui.placing.turn : undefined,
        });
        ui.placing.x = res.x; ui.placing.y = res.y;
        if (!ui.placing.userTurned && (ui.placing.synthFace || ui.placing.kind === 'synth')) ui.placing.turn = res.turn;
        if (res.horn) ui.placing.horn = res.horn;
      }
      ui.drag = {
        kind: 'place', pointerId: ev.pointerId,
        startX: xy[0], startY: xy[1], moved: false,
        dx: f ? ui.placing.x - f[0] : 0, dy: f ? ui.placing.y - f[1] : 0,
      };
      return true;
    }

    // 1. Touring case & five emerging studio objects (tapping past closes ONE layer, like Escape)
    const trayLay = ui.tray.open ? currentTrayLayout() : null;
    if (trayLay) {
      const u = xy[0] - trayLay.x, v = xy[1] - trayLay.y;
      const hit = Tray.hit(trayLay, u, v);
      if (!hit) { dispatch('back'); return true; }
      if (hit.kind === 'close') { run('room.menu', { open: false }); return true; }
      if (hit.kind === 'back') { run('room.menu', { open: true, section: '' }); return true; }
      if (hit.kind === 'shelf') { ui.tray.shelf = hit.shelf; ui.tray.page = 0; sound?.play('drawer', panForX(xy[0]), 0.8); return true; }
      if (hit.kind === 'folder') { ui.tray.folder = hit.folder; ui.tray.page = 0; sound?.play('paper', panForX(xy[0]), 0.85); return true; }
      if (hit.kind === 'mixTab') { ui.tray.mixTab = hit.mixTab; ui.tray.page = 0; sound?.play('detent', panForX(xy[0]), 0.8); return true; }
      if (hit.kind === 'roomThingAdjust') {
        sound?.play('detent', panForX(xy[0]), 0.8);
        run('room.menu', { open: false });
        run('room.adjust', { slot: hit.thing.slot, open: true });
        return true;
      }
      if (hit.kind === 'roomThingTake') {
        sound?.play('detent', panForX(xy[0]), 0.8);
        run('room.take', { slot: hit.thing.slot });
        return true;
      }
      if (hit.kind === 'page') { stepTrayPage(hit.delta); return true; }
      if (hit.kind === 'roomCtrl') {
        const it = hit.item;
        if (it.type === 'switch' || it.type === 'action') {
          applyRoomControl(it, (it.value ?? 0) > 0 ? 0 : 100, -1);
        } else if (it.type === 'choice' && hit.choiceIndex >= 0) {
          const mk = it.marks?.[hit.choiceIndex];
          if (mk) applyRoomControl(it, mk[0], hit.choiceIndex);
        } else if (it.type === 'slide') {
          const merge = 'hudr' + (++ui.dragSeq);
          const val = Slide.valueFrom(it, u, 0, 100);
          applyRoomControl(it, val, -1, merge);
          ui.drag = { kind: 'roomSlide', item: it, trayX: trayLay.x, pointerId: ev.pointerId, merge };
        }
        return true;
      }
      if (hit.kind === 'mixMute') { sound?.play('detent', panForX(xy[0]), 0.8); run('track.mute', { t: hit.strip.track }); return true; }
      if (hit.kind === 'mixSolo') { sound?.play('detent', panForX(xy[0]), 0.8); run('track.solo', { t: hit.strip.track }); return true; }
      if (hit.kind === 'mixSlide') {
        const merge = 'hudm' + (++ui.dragSeq);
        const val = Slide.valueFrom(hit.strip.slide, u, 0, hit.strip.slide.max);
        applyMixLevel(hit.strip, val, merge);
        ui.drag = { kind: 'mixSlide', strip: hit.strip, trayX: trayLay.x, pointerId: ev.pointerId, merge };
        return true;
      }
      if (hit.kind === 'filmAct') {
        sound?.play('detent', panForX(xy[0]), 0.8);
        run('room.menu', { open: false });
        run(hit.action.command, hit.action.args || {});
        return true;
      }
      if (hit.kind === 'camLook') {
        sound?.play('detent', panForX(xy[0]), 0.8);
        run('room.menu', { open: false });
        run('room.look', { slot: hit.camera.slot, at: 'near' });
        return true;
      }
      if (hit.kind === 'camAdjust') {
        sound?.play('detent', panForX(xy[0]), 0.8);
        run('room.menu', { open: false });
        run('room.adjust', { slot: hit.camera.slot, open: true });
        return true;
      }
      if (hit.kind === 'songPart') {
        sound?.play('paper', panForX(xy[0]), 0.7);
        run('section.select', { k: hit.part.index });
        say?.(msg('hud-part-selected', { name: hit.part.label }));
        return true;
      }
      if (trayLay.swipeable && (hit.kind === 'cell' || hit.kind === 'case')) {
        ui.drag = {
          kind: 'traySwipe', pointerId: ev.pointerId,
          startX: xy[0], startY: xy[1], lastX: xy[0], lastT: performance.now(),
          vx: 0, moved: false, trayW: trayLay.w, cell: hit.kind === 'cell' ? hit.cell : null,
        };
        return true;
      }
      if (hit.kind === 'cell') runTrayCell(hit.cell);
      return true;
    }

    // 2. Adjust plates (front-most first)
    const plates = currentPlates();
    for (let i = plates.length - 1; i >= 0; --i) {
      const p = plates[i];
      if (!p) continue;
      const u = xy[0] - p.frame.x, v = xy[1] - p.frame.y;
      const h = Panel.hit(p.layout, u, v);
      if (!h) continue;
      ui.plates = [...ui.plates.filter(q => q.slot !== p.slot), p.state];
      if (h.kind === 'head') { runPlateHead(p.state, h.id); return true; }
      if (h.kind === 'tab') {
        p.state.page = h.index;
        sound?.play('detent', panForX(xy[0]), 0.75);
        return true;
      }
      if (h.kind === 'drag') {
        ui.drag = {
          kind: 'plate', moved: false, slot: p.slot, pointerId: ev.pointerId,
          startX: xy[0], startY: xy[1], ox: p.state.x, oy: p.state.y,
          lastX: xy[0], lastY: xy[1], lastT: performance.now(), vx: 0, vy: 0,
        };
        return true;
      }
      if (h.kind === 'control') {
        const it = h.item;
        if (it.type === 'action') {
          runPlateAction(p.state, it);
          return true;
        }
        if (it.type === 'switch') {
          const next = (it.value ?? 0) > 0 ? 0 : 100;
          if (it.id === 'sw:hear') run('stand.hear', { slot: p.slot, value: next > 0 });
          else if (it.id.startsWith('ins:byp:')) run('insert.bypass', { t: it.fxTrack, slot: it.fxSlot });
          else run('room.set', { slot: p.slot, key: it.id, value: next });
          springs.aim('sw:' + it.id, next > 0 ? 1 : 0, 'crisp');
          sound?.play('detent', panForX(xy[0]), 0.95);
          return true;
        }
        if (it.type === 'choice' && it.lever && Choice) {
          // 4-position mechanical lever: click jumps to stop, drag moves live 3D part smoothly!
          const merge = 'hudl' + (++ui.dragSeq);
          const marks = it.marks || [];
          const initIdx = h.choiceIndex >= 0 ? h.choiceIndex : Choice.activeIndex(marks, Choice.leverValueFrom(it, marks, u));
          const val = marks[initIdx]?.[0] ?? 0;
          run('room.set', { slot: p.slot, key: it.id, value: val }, merge);
          sound?.play('detent', panForX(xy[0]), 0.9);
          ui.drag = {
            kind: 'lever', slot: p.slot, item: it, frame: p.frame,
            pointerId: ev.pointerId, merge, lastStop: initIdx, moved: false, startX: xy[0],
            gesture: ui.keeps ? [0, val] : null, t0: performance.now(),
          };
          return true;
        }
        if (it.type === 'choice' && h.choiceIndex >= 0) {
          if (it.part && it.ofList?.[h.choiceIndex]) {
            run('room.make', { slot: p.slot, part: it.part, of: it.ofList[h.choiceIndex] });
            sound?.play('detent', panForX(xy[0]), 0.85);
          } else if (it.labTypes?.[h.choiceIndex]) {
            run('insert.add', { t: it.fxTrack, type: it.labTypes[h.choiceIndex] });
            sound?.play('detent', panForX(xy[0]), 0.85);
          } else {
            const mark = it.marks?.[h.choiceIndex];
            if (mark) {
              run('room.set', { slot: p.slot, key: it.id, value: mark[0] });
              sound?.play('detent', panForX(xy[0]), 0.85);
            }
          }
          return true;
        }
        if (it.type === 'slide') {
          const merge = 'hud' + (++ui.dragSeq);
          const val = Slide.valueFrom(it, u, it.min, it.max);
          if (it.stringIndex != null) run('room.string', { string: it.stringIndex, value: val }, merge);
          else run('room.set', { slot: p.slot, key: it.id, value: val }, merge);
          sound?.play('slide', panForX(xy[0]), 0.7);
          ui.drag = {
            kind: 'slide', slot: p.slot, item: it, frame: p.frame, pointerId: ev.pointerId, merge,
            gesture: ui.keeps && it.stringIndex == null ? [0, val] : null, t0: performance.now(),
          };
          return true;
        }
      }
      return true;
    }
    // Tapping past an open Adjust plate closes it (one layer), like Escape
    if (plates.length) {
      dispatch('back');
      return true;
    }

    // 3. Mechanical action ring (supports both direct tap AND press-drag-release ritual!)
    const ring = currentRingTokens();
    if (ring.length) {
      const tok = Ring.hit(ring, xy[0], xy[1]);
      if (tok) {
        ui.drag = {
          kind: 'ring', pointerId: ev.pointerId,
          originX: tok.anchorX ?? xy[0], originY: tok.anchorY ?? xy[1],
          activeTok: tok, direct: true,
        };
        ui.hoverId = tok.id;
        sound?.play('ratchet', panForX(tok.cx), 0.8);
        return true;
      }
      // Pressing outside the ring's buttons but ON the same chosen thing (e.g. far piano strings/keys):
      // close the ring and let the press pass straight through to the thing's hand so it goes straight close!
      const slot = ui.ringSlot;
      const onSameThing = slot >= 0 && (
        Boolean(stand?.touch?.(slot, xy[0], xy[1]))
        || Boolean(stand?.sees?.(slot, xy[0], xy[1]))
        || room?.pick?.(xy[0], xy[1], isPhone() ? 18 : 10)?.id === 'g' + slot
      );
      if (onSameThing) {
        closeRing();
        return false;
      }
      const firstTok = ring[0];
      const cx = firstTok?.anchorX ?? xy[0], cy = firstTok?.anchorY ?? xy[1];
      if (Math.hypot(xy[0] - cx, xy[1] - cy) < 110) {
        ui.drag = { kind: 'ring', pointerId: ev.pointerId, originX: cx, originY: cy, activeTok: null, direct: false };
        return true;
      }
      closeRing();
      return true;
    }
    return false;
  }

  // room.gesture takes a flat sequence of time/value pairs.
  /** @param {Extract<HudDragState, {kind: 'slide' | 'lever'}>} drag
   * @param {number} value */
  function recordMove(drag, value) {
    if (!drag.gesture) return;
    const bars = Math.max(1, table()?.bars || 4);
    const bpm = root.S88?.song?.bpm || 120;
    const elapsed = (performance.now() - drag.t0) / 1000;
    const at = clamp(elapsed / (bars * 240 / bpm), 0, 0.99);
    drag.gesture.push(Math.round(at * 1000) / 1000, value);
  }

  /**
   * @param {PointerEvent} ev
   * @param {TableVec2} xy
   */
  function onPointerMove(ev, xy) {
    if (ev?.pointerType) ui.lastPointerType = ev.pointerType;
    if (ui.placing) {
      wake();
      if (ui.drag?.kind === 'place' && ui.drag.pointerId === ev.pointerId) {
        if (Math.hypot(xy[0] - ui.drag.startX, xy[1] - ui.drag.startY) > 10) ui.drag.moved = true;
        const f = room?.floor?.(xy[0], xy[1]);
        if (f) {
          const res = findSeenSpot(ui.placing.kind, ui.placing.synthFace, [f[0] + ui.drag.dx, f[1] + ui.drag.dy], room, table(), T, viewport(), {
            allowCamera: false, strictWant: true, fixedTurn: ui.placing.userTurned ? ui.placing.turn : undefined,
          });
          ui.placing.x = res.x; ui.placing.y = res.y;
          if (!ui.placing.userTurned && (ui.placing.synthFace || ui.placing.kind === 'synth')) ui.placing.turn = res.turn;
          if (res.horn) ui.placing.horn = res.horn;
        }
        return true;
      }
      if (ev?.pointerType !== 'touch') {
        const f = room?.floor?.(xy[0], xy[1]);
        if (f) {
          const res = findSeenSpot(ui.placing.kind, ui.placing.synthFace, f, room, table(), T, viewport(), {
            allowCamera: false, strictWant: true, fixedTurn: ui.placing.userTurned ? ui.placing.turn : undefined,
          });
          ui.placing.x = res.x; ui.placing.y = res.y;
          if (!ui.placing.userTurned && (ui.placing.synthFace || ui.placing.kind === 'synth')) ui.placing.turn = res.turn;
          if (res.horn) ui.placing.horn = res.horn;
        }
      }
      return true;
    }
    if (ui.drag && ui.drag.pointerId === ev.pointerId) {
      wake();
      if (ui.drag.kind === 'slide') {
        const u = xy[0] - ui.drag.frame.x;
        const val = Slide.valueFrom(ui.drag.item, u, ui.drag.item.min, ui.drag.item.max);
        if (ui.drag.item.stringIndex != null) run('room.string', { string: ui.drag.item.stringIndex, value: val }, ui.drag.merge);
        else run('room.set', { slot: ui.drag.slot, key: ui.drag.item.id, value: val }, ui.drag.merge);
        recordMove(ui.drag, val);
        sound?.play('slide', panForX(xy[0]), 0.55);
        return true;
      }
      if (ui.drag.kind === 'lever' && Choice) {
        const u = xy[0] - ui.drag.frame.x;
        if (Math.abs(xy[0] - ui.drag.startX) > 4) ui.drag.moved = true;
        const marks = ui.drag.item.marks || [];
        const val = Choice.leverValueFrom(ui.drag.item, marks, u);
        const stop = Choice.activeIndex(marks, val);
        if (stop !== ui.drag.lastStop) {
          ui.drag.lastStop = stop;
          sound?.play('detent', panForX(xy[0]), 0.9);
        }
        if (ui.drag.moved) recordMove(ui.drag, val);
        run('room.set', { slot: ui.drag.slot, key: ui.drag.item.id, value: val }, ui.drag.merge);
        return true;
      }
      if (ui.drag.kind === 'ring') {
        const ring = currentRingTokens();
        const picked = Ring.pickByDrag(ring, ui.drag.originX, ui.drag.originY, xy[0], xy[1]);
        const prevId = ui.drag.activeTok?.id || '';
        const nextId = picked?.id || '';
        if (picked && nextId && nextId !== prevId) {
          sound?.play('ratchet', panForX(picked.cx), 0.85);
        }
        ui.drag.activeTok = picked;
        ui.hoverId = nextId;
        return true;
      }
      if (ui.drag.kind === 'roomSlide') {
        const u = xy[0] - ui.drag.trayX;
        applyRoomControl(ui.drag.item, Slide.valueFrom(ui.drag.item, u, 0, 100), -1, ui.drag.merge);
        return true;
      }
      if (ui.drag.kind === 'mixSlide') {
        const u = xy[0] - ui.drag.trayX;
        applyMixLevel(ui.drag.strip, Slide.valueFrom(ui.drag.strip.slide, u, 0, ui.drag.strip.slide.max), ui.drag.merge);
        return true;
      }
      if (ui.drag.kind === 'traySwipe') {
        const dx = xy[0] - ui.drag.startX;
        const now = performance.now();
        const dt = Math.max(0.008, (now - ui.drag.lastT) / 1000);
        ui.drag.vx = (xy[0] - ui.drag.lastX) / dt;
        ui.drag.lastX = xy[0]; ui.drag.lastT = now;
        if (Math.abs(dx) > 10) ui.drag.moved = true;
        if (ui.drag.moved) ui.swipePx = clamp(dx, -ui.drag.trayW * 0.48, ui.drag.trayW * 0.48);
        return true;
      }
      if (ui.drag.kind === 'plate') {
        if (!ui.drag.moved && Math.hypot(xy[0] - ui.drag.startX, xy[1] - ui.drag.startY) < 6) return true;
        ui.drag.moved = true;
        const slot = ui.drag.slot;
        const plate = ui.plates.find(p => p.slot === slot);
        if (!plate) return true;
        const now = performance.now();
        const dt = Math.max(0.008, (now - ui.drag.lastT) / 1000);
        ui.drag.vx = (xy[0] - ui.drag.lastX) / dt;
        ui.drag.vy = (xy[1] - ui.drag.lastY) / dt;
        ui.drag.lastX = xy[0]; ui.drag.lastY = xy[1]; ui.drag.lastT = now;
        plate.x = ui.drag.ox + (xy[0] - ui.drag.startX);
        plate.y = ui.drag.oy + (xy[1] - ui.drag.startY);
        plate.side = plate.x + 150 < viewport().w * 0.5 ? 'left' : 'right';
        return true;
      }
    }
    // Hover highlight + gentle film-reel twitch when touching Film in the case
    const prevHover = ui.hoverId;
    ui.hoverId = '';
    ui.hoverChoice = -1;
    const trayLay = ui.tray.open ? currentTrayLayout() : null;
    if (trayLay) {
      const h = Tray.hit(trayLay, xy[0] - trayLay.x, xy[1] - trayLay.y);
      if (h?.kind === 'cell') {
        ui.hoverId = h.cell.id;
        if (trayLay.kind === 'lid' && h.cell.id === 'film' && prevHover !== 'film') {
          ui.reelTarget += Math.PI * 0.5;
          springs.aim('reel:spin', ui.reelTarget, 'crisp');
          sound?.play('reel', panForX(xy[0]), 0.75);
        }
      } else if (h?.kind === 'roomCtrl') { ui.hoverId = h.item.id; ui.hoverChoice = h.choiceIndex ?? -1; }
      else if (h?.kind === 'mixSlide') ui.hoverId = h.strip.id;
      return true;
    }
    for (const p of currentPlates()) {
      const h = Panel.hit(p.layout, xy[0] - p.frame.x, xy[1] - p.frame.y);
      if (h?.kind === 'control') { ui.hoverId = h.item.id; ui.hoverChoice = h.choiceIndex ?? -1; }
    }
    for (const tok of currentRingTokens()) {
      if (Ring.hit([tok], xy[0], xy[1])) {
        ui.hoverId = tok.id;
        if (prevHover !== tok.id) sound?.play('ratchet', panForX(tok.cx), 0.55);
      }
    }
    return false;
  }

  /** @param {PointerEvent} ev */
  function onPointerUp(ev) {
    if (!ui.drag || ui.drag.pointerId !== ev.pointerId) return false;
    const d = ui.drag;
    ui.drag = null;
    if (d.kind === 'place') {
      if (!d.moved) confirmPlacement();
      return true;
    }
    if (d.kind === 'ring') {
      if (d.activeTok) runRingAction(d.activeTok);
      else closeRing();
      return true;
    }
    if (d.kind === 'slide' && d.gesture && d.gesture.length >= 4) {
      run('room.gesture', { slot: d.slot, key: d.item.id, list: d.gesture });
      return true;
    }
    if (d.kind === 'lever' && Choice) {
      // Snap cleanly onto the nearest detent stop on release
      const stopVal = d.item.marks?.[d.lastStop]?.[0];
      if (stopVal != null) run('room.set', { slot: d.slot, key: d.item.id, value: stopVal }, d.merge);
      if (d.gesture && d.gesture.length >= 4) {
        if (stopVal != null) recordMove(d, stopVal);
        run('room.gesture', { slot: d.slot, key: d.item.id, list: d.gesture });
      }
      return true;
    }
    if (d.kind === 'traySwipe') {
      if (!d.moved) {
        ui.swipePx = 0;
        if (d.cell) runTrayCell(d.cell);
        return true;
      }
      const dx = d.lastX - d.startX;
      if (dx < -58 || d.vx < -340) stepTrayPage(1, clamp(dx + d.trayW * 0.35, 30, 140));
      else if (dx > 58 || d.vx > 340) stepTrayPage(-1, clamp(dx - d.trayW * 0.35, -140, -30));
      else stepTrayPage(0, dx);
      return true;
    }
    if (d.kind === 'plate') {
      const speed = Math.hypot(d.vx, d.vy);
      const flickDown = isPhone() && d.vy > 480;
      const flickAway = !isPhone() && speed > 950;
      if (flickDown || flickAway) closePlate(d.slot);
    }
    return true;
  }

  /** @param {KeyboardEvent} ev */
  function onKeyDown(ev) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return false;
    wake();
    if (ui.placing) {
      if (ev.key === '[' || ev.key === 'ArrowLeft') { ui.placing.turn = (ui.placing.turn - 15 + 360) % 360; ui.placing.userTurned = true; return true; }
      if (ev.key === ']' || ev.key === 'ArrowRight') { ui.placing.turn = (ui.placing.turn + 15) % 360; ui.placing.userTurned = true; return true; }
      if (ev.key === 'Enter' || ev.key === ' ') { confirmPlacement(); return true; }
      if (ev.key === 'Escape') { cancelPlacement(); return true; }
    }
    if (ev.key === 'Escape') {
      if (txOverlay) { closeTransformSheet(); return true; }
      dispatch('back');
      return true;
    }
    if (ev.key === 'm' || ev.key === 'M') {
      return dispatch('menu');
    }
    return false;
  }

  /**
   * Exact screen-to-camera-space projection for foreground 3D plates & case
   * @typedef {{ S: TapeRoomState; fov: number; right: TableVec3; up: TableVec3; dir: TableVec3; forward: TableVec3; eye: TableVec3; px: number; py: number }} HudCamBasis
   * @returns {HudCamBasis}
   */
  function cameraBasis() {
    const S = room.state;
    const fov = S.unit ? 2 * Math.atan(S.h / (2 * S.unit)) : (S.w / S.h < 0.95 ? 0.86 : 0.72);
    /** @type {TableVec3} */
    const right = S.right || [1, 0, 0];
    /** @type {TableVec3} */
    const up = S.up || [0, 1, 0];
    /** @type {TableVec3} */
    const dir = S.dir || [0, 0, 1];
    /** @type {TableVec3} */
    const eye = S.eye || [0, 50, 100];
    /** @type {TableVec3} */
    const forward = [-dir[0], -dir[1], -dir[2]];
    const px = (calm?.matches ? 0 : ui.parallax[0]) * 0.04;
    const py = (calm?.matches ? 0 : ui.parallax[1]) * 0.028;
    return { S, fov, right, up, dir, forward, eye, px, py };
  }

  /**
   * @param {HudCamBasis} B
   * @param {number} [zOff]
   */
  function scaleAt(B, zOff = 0) {
    const dist = HUD_DEPTH - zOff;
    return (Math.tan(B.fov * 0.5) * dist * 2) / Math.max(1, B.S.h);
  }

  /**
   * @param {HudCamBasis} B
   * @param {number} sx
   * @param {number} sy
   * @param {number} [zOff]
   * @returns {TableVec3}
   */
  function screenToCam(B, sx, sy, zOff = 0) {
    const sc = scaleAt(B, zOff);
    const dx = (sx - B.S.w * 0.5) * sc;
    const dy = (B.S.h * 0.5 - sy) * sc;
    const dist = HUD_DEPTH - zOff;
    return [
      B.eye[0] + B.forward[0] * dist + B.right[0] * dx + B.up[0] * dy,
      B.eye[1] + B.forward[1] * dist + B.right[1] * dx + B.up[1] * dy,
      B.eye[2] + B.forward[2] * dist + B.right[2] * dx + B.up[2] * dy,
    ];
  }

  /**
   * @param {HudCamBasis} B
   * @param {number} cx
   * @param {number} cy
   * @param {number} zOff
   * @param {number} [tiltX]
   * @param {number} [tiltY]
   * @returns {Float32Array}
   */
  function frameMatrix(B, cx, cy, zOff, tiltX = 0, tiltY = 0) {
    const pos = screenToCam(B, cx, cy, zOff);
    const R = B.right, U = B.up, Z = B.dir;
    const base = new Float32Array([
      R[0], R[1], R[2], 0,
      U[0], U[1], U[2], 0,
      Z[0], Z[1], Z[2], 0,
      pos[0], pos[1], pos[2], 1,
    ]);
    if (!tiltX && !tiltY) return base;
    return K.mul(K.mul(base, K.turn(tiltX)), K.roll(tiltY));
  }

  /**
   * @param {RoomDrawRow[]} out
   * @param {Float32Array} rootMat
   * @param {string} ownKind
   * @param {number} ownId
   * @returns {HudEmitFn}
   */
  function makeEmitter(out, rootMat, ownKind, ownId) {
    const M = ensureMeshes();
    /** @type {Record<string, number>} */
    const MAT = root.S88TableStand?.MATERIAL || { aluminium: 56, walnut: 38, beech: 36, brass: 50, damperFelt: 59, ivorySubstitute: 71, blackLacquer: 74, dark: 3, enamel: 21, paper: 23, lamp: 6, wood: 20 };
    return (meshName, matName, col, t = {}, glow = 0, tex = null) => {
      const m = M?.[meshName];
      if (!m) return;
      let mat = rootMat;
      if (t.x || t.y || t.z) mat = K.mul(mat, K.at(t.x || 0, t.y || 0, t.z || 0));
      if (t.turn) mat = K.mul(mat, K.turn(t.turn));
      if (t.tip) mat = K.mul(mat, K.tip(t.tip));
      if (t.roll) mat = K.mul(mat, K.roll(t.roll));
      if (t.size) mat = K.mul(mat, Array.isArray(t.size) ? K.size(t.size[0], t.size[1], t.size[2]) : K.size(/** @type {number} */ (t.size)));
      const matNum = matName === 'print' ? 100 : matName === 'printAlpha' ? 101 : (MAT[matName] ?? 21);
      /** @type {TableRgb} */
      const rgb = col ? [col[0] ?? 1, col[1] ?? 1, col[2] ?? 1] : [1, 1, 1];
      out.push([m, mat, matNum, rgb, glow, tex, { kind: tex ? ownKind + '.' + ownId + '.tx' : ownKind, one: ownId, id: -1 }]);
    };
  }

  // ---- Per-frame step & WebGL2 HUD geometry provider
  /**
   * @param {number} dt
   * @param {number} ms
   */
  function step(dt, ms) {
    const reduced = Boolean(calm?.matches);
    const moving = springs.step(dt, reduced);


    const playing = Boolean(host?.playing?.());
    if (bPlay.dataset.on !== (playing ? '1' : '0')) bPlay.innerHTML = svg(playing ? ICONS.stop : ICONS.play) + `<span>${playing ? 'Stop' : 'Play'}</span>`;
    bPlay.dataset.on = playing ? '1' : '0';
    const bar = where?.() || '1.1';
    if (bBar.textContent !== bar) bBar.textContent = bar;
    bBar.dataset.playing = playing ? '1' : '0';
    bUndo.style.display = host?.barred && root.innerWidth >= 821 ? 'none' : ''; // (a phone's bar has no place for it)
    bUndo.disabled = host?.canUndo ? !host.canUndo() : false;
    bMenu.dataset.on = ui.tray.open ? '1' : '0';

    const modal = isModal();
    nav.hidden = modal || !!ui.placing;
    if (nav.hidden && panning) setPan(false);
    stage.dataset.modal = modal ? '1' : '0';
    if (modal !== ui.wasModal) {
      ui.wasModal = modal;
      onModal?.(modal);
    }

    const wantIdle = !modal && ui.ringSlot < 0 && !ui.placing && !ui.drag && (ms - ui.lastInput > IDLE_MS);
    if (wantIdle !== ui.idle) {
      ui.idle = wantIdle;
      stage.dataset.idle = wantIdle ? '1' : '0';
    }

    cabinetItems = modal || ui.placing || ui.ringSlot >= 0 || !room.state.vp || !stand?.spot ? []
      : Focus.cabinets(table()?.things || [],face,faceRect,room);
    focusTree.sync({
      cabinets:cabinetItems,
      playing,
      canUndo: !bUndo.disabled, barred: !!host?.barred,
      tray: ui.tray.open ? currentTrayLayout() : null,
      plates: ui.tray.open ? [] : currentPlates(),
      ring: (ui.tray.open || ui.plates.length) ? [] : currentRingTokens(),
      placeButtons: currentPlaceButtons(),
    });
    labels.sweep();

    const thumbDirty = ui.dirtyThumb;
    ui.dirtyThumb = false;
    // The room rests after two still seconds. A press, key, or command may change only what a face says,
    // with nothing moving: monotonic `touchSeq` guarantees a draw even inside the same millisecond.
    const touched = ui.touchSeq !== ui.drawnSeq || ui.lastInput !== ui.drawnInput;
    ui.drawnSeq = ui.touchSeq;
    ui.drawnInput = ui.lastInput;
    return moving || touched || thumbDirty || Boolean(ui.placing);
  }

  /** Build world-space & foreground-space 3D solids for `ui/tape-room.js`. */
  function drawSolids() {
    /** @type {RoomDrawRow[]} */
    const world = [];
    /** @type {RoomDrawRow[]} */
    const front = [];
    const M = ensureMeshes();
    if (!room || !M) return { world, front };
    const B = cameraBasis();
    const hc = Boolean(highC?.matches || forced?.matches);

    // 1. Immediate carried placement preview (lifted with shadow + synth case & loudspeaker together + cropped front + touch 3D buttons)
    if (ui.placing) {
      const p = ui.placing;
      const X = B.S.view.x, Z = B.S.view.y;
      const k = T.kind(p.kind);
      const isSynth = Boolean(p.synthFace) || p.kind === 'synth';
      /** @type {TableVec3} */
      const box = (p.synthFace && T.stands?.faceSize ? T.stands.faceSize(p.synthFace) : null) || k?.size || [24, 24, 24];
      const r = Math.max(box[0], box[1]) * 0.52;
      const liftY = calm?.matches ? 0.4 : (0.5 + springs.value('place:lift', 1) * 4.2);
      // Soft grounded floor shadow directly beneath the lifted carried thing
      if (M.disc) world.push([M.disc, K.mul(K.at(p.x - X, 0.05, p.y - Z), K.size(r, 1, r)), 3, [0.015, 0.015, 0.02], 0, null, { kind: 'hud.place', one: 0, id: -1 }]);
      const ghostMat = K.mul(K.at(p.x - X, liftY, p.y - Z), K.turn(p.turn * Math.PI / 180));
      /** @type {Record<string, number>} */
      const MAT = root.S88TableStand?.MATERIAL || { walnut: 38, dark: 3, aluminium: 11, paper: 1 };
      const cheek = 2.0;
      const faceAspect = (box[0] - cheek * 2.1) / Math.max(8, box[1] * 0.94);
      const frontPic = p.imgPath
        ? (labels.shelfThumbCropped
          ? labels.shelfThumbCropped(p.imgPath, faceAspect, () => { ui.dirtyThumb = true; wake(); })
          : labels.shelfThumb(p.imgPath, () => { ui.dirtyThumb = true; wake(); }))
        : null;
      const Table = root.S88Tabletop, caseMat = isSynth ? K.mul(ghostMat, K.at(0, Table.lift(box), 0)) : ghostMat;
      if (p.synthFace && frontPic?.tex && M.box && M.quad) {
        const [bw, bd, bh] = box;
        // Dark case body + walnut end cheeks + the synth's OWN margin-cropped front panel fitted to case proportions
        world.push([M.box, K.mul(caseMat, K.mul(K.at(0, bh * 0.46, 0), K.size(bw - cheek * 2, bh * 0.88, bd))), MAT.dark ?? 3, [0.04, 0.042, 0.048], 0, null, { kind: 'hud.place', one: 1, id: -1 }]);
        for (const s of [-1, 1]) {
          world.push([M.box, K.mul(caseMat, K.mul(K.at(s * (bw * 0.5 - cheek * 0.5), bh * 0.5, 0), K.size(cheek, bh, bd + 0.8))), MAT.walnut ?? 38, [0.20, 0.10, 0.052], 0, null, { kind: 'hud.place', one: 2, id: -1 }]);
        }
        const slopeMat = K.mul(caseMat, K.mul(K.mul(K.at(0, bh * 0.94, 0), K.roll(-Math.PI * 0.5 + 0.24)), K.size(bw - cheek * 2.1, bd * 0.94, 1)));
        world.push([M.quad, slopeMat, 100, [1, 1, 1], 0.15, frontPic.tex, { kind: 'hud.place.face', one: 3, id: -1 }]);
      } else if (stand?.miniature) {
        stand.miniature(p.kind, ghostMat, 1, world,{ singer:p.singer });
      }
      // Carry the synth's loudspeaker (`t.horn`) together with the case — exact same size & look as ui/room/synth.js!
      if (isSynth && M.box && M.disc && M.hornRim && M.hornCone && M.hornHigh) {
        const h = p.horn || defaultSynthHorn(box, 1);
        // The stands of both: every solid but the case and the loudspeaker
        for (const spec of Table.cased({ box, horn: h }).slice(1, -1)) {
          const is = spec[0], x = spec[1], y = spec[2], low = spec[3], a = spec[4], b = spec[5] ?? 0, c = spec[6] ?? 0;
          const [wide, deep, high] = is === 'box' ? [a, b, c] : [a * 1.8, a * 1.8, b];
          world.push([M.box, K.mul(ghostMat, K.mul(K.at(x, low + high / 2, y), K.size(wide, high, deep))), MAT.dark ?? 3, [0.02, 0.02, 0.023], 0, null, { kind: 'hud.place.stand', one: 2, id: -1 }]);
        }
        const [hw, hd, hh] = SYNTH_HORN;
        const tr = (p.turn || 0) * Math.PI / 180, tc = Math.cos(tr), ts = Math.sin(tr);
        const hwx = p.x + h[0] * tc - h[1] * ts, hwz = p.y + h[0] * ts + h[1] * tc;
        world.push([M.disc, K.mul(K.at(hwx - X, 0.05, hwz - Z), K.size(hw * 0.62, 1, hd * 0.62)), 3, [0.015, 0.015, 0.02], 0, null, { kind: 'hud.place.horn', one: 4, id: -1 }]);
        const hMat = K.mul(ghostMat, K.mul(K.at(h[0], Table.TRAY, h[1]), K.turn((h[2] || 0) * Math.PI / 180)));
        const fz = hd * 0.5 + 0.12;
        const frontRoll = K.roll(Math.PI * 0.5);
        world.push([M.box, K.mul(hMat, K.mul(K.at(0, hh * 0.5, 0), K.size(hw, hh, hd))), MAT.walnut ?? 38, [0.20, 0.10, 0.052], 0, null, { kind: 'hud.place.horn', one: 5, id: -1 }]);
        world.push([M.box, K.mul(hMat, K.mul(K.at(0, hh * 0.5, hd * 0.5 - 0.4), K.size(hw - 2.8, hh - 2.8, 1))), MAT.dark ?? 3, [0.03, 0.03, 0.033], 0, null, { kind: 'hud.place.horn', one: 6, id: -1 }]);
        world.push([M.hornRim, K.mul(hMat, K.mul(K.at(0, 17, fz), frontRoll)), MAT.aluminium ?? 11, [0.62, 0.63, 0.65], 0, null, { kind: 'hud.place.horn', one: 7, id: -1 }]);
        world.push([M.hornCone, K.mul(hMat, K.mul(K.at(0, 17, fz), frontRoll)), MAT.paper ?? 1, [0.035, 0.034, 0.034], 0, null, { kind: 'hud.place.horn', one: 8, id: -1 }]);
        world.push([M.hornHigh, K.mul(hMat, K.mul(K.at(0, 36.5, fz), frontRoll)), MAT.dark ?? 3, [0.05, 0.05, 0.055], 0, null, { kind: 'hud.place.horn', one: 9, id: -1 }]);
      }
      // On phone/touch, draw two small 3D buttons in the case's own materials (satin brass & dark enamel, >= 4.5:1)
      const pBtns = currentPlaceButtons();
      if (pBtns.length) {
        const scBtn = scaleAt(B, 0.6);
        const rootM = frameMatrix(B, B.S.w * 0.5, B.S.h * 0.5, 0.6, B.px * 0.3, B.py * 0.3);
        const emit = makeEmitter(front, rootM, 'hud.placeBtn', 0);
        for (const b of pBtns) {
          const st = PLACE_BTN_STYLE[b.style] || PLACE_BTN_STYLE.cancel;
          const cx = (b.x + b.w * 0.5 - B.S.w * 0.5) * scBtn;
          const cy = (B.S.h * 0.5 - (b.y + b.h * 0.5)) * scBtn;
          const bw3 = b.w * scBtn, bh3 = b.h * scBtn;
          // Crisp dark rim/shadow + satin brass (Set down) or dark enamel (Put back) body
          emit('box', 'dark', [0.015, 0.016, 0.020], { x: cx + 0.05, y: cy - 0.07, z: -0.22, size: [bw3 + 0.14, bh3 + 0.14, 0.10] }, 0);
          emit('box', st.mat, st.albedo, { x: cx, y: cy, z: 0, size: [bw3, bh3, 0.34] }, 0);
          const pic = labels.badge('place:' + b.id, b.label, '', b.w, b.h, { ink: st.ink, highContrast: hc });
          if (pic?.tex) emit('quad', 'printAlpha', [1, 1, 1], { x: cx, y: cy, z: 0.21, size: [bw3, bh3, 1] }, 1.0, pic.tex);
        }
      }
    }

    const trayOpen = springs.value('tray:open', 0);
    const caseBlocksPlates = ui.tray.open || trayOpen > 0.08;
    ui.activeBoxes = [];

    // 2. Thin taut gleaming brass tether wire + machined brass clip on the thing
    const plates = caseBlocksPlates ? [] : currentPlates();
    for (const p of plates) {
      const prog = springs.value('plate:open:' + p.slot, 1);
      if (prog < 0.05 || p.layout.phone) continue;
      const s = table(), thing = s && T.at(s, p.slot), k = thing && T.kind(thing.kind);
      const m = room.middle('g' + p.slot);
      if (!m) continue;
      const rad = k ? Math.max(k.size[0], k.size[1]) * 0.36 : 12;
      const edgeX = p.state.side === 'left' ? (p.frame.x + p.frame.w) : p.frame.x;
      const edgeY = p.frame.y + p.frame.h * 0.44;
      const b = screenToCam(B, edgeX, edgeY, 0.3);
      const cx = m[0] - B.S.view.x, cy = m[1], cz = m[2] - B.S.view.y;
      const vx = b[0] - cx, vz = b[2] - cz, vl = Math.hypot(vx, vz) || 1;
      /** @type {TableVec3} */
      const a = [cx + (vx / vl) * rad, cy + 4, cz + (vz / vl) * rad];
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const len = Math.hypot(dx, dy, dz);
      if (len > 1 && M.wire && M.nut) {
        const ux = dx / len, uy = dy / len, uz = dz / len;
        const tx = Math.abs(uy) < 0.9 ? -uz : 1, tz = Math.abs(uy) < 0.9 ? ux : 0;
        const tl = Math.hypot(tx, tz) || 1;
        const rx = tx / tl, rz = tz / tl;
        const fx = uy * rz, fy = uz * rx - ux * rz, fz = -uy * rx;
        const tm = new Float32Array([
          rx, 0, rz, 0,
          dx, dy, dz, 0,
          fx, fy, fz, 0,
          a[0], a[1], a[2], 1,
        ]);
        world.push([M.wire, tm, 50, [0.88, 0.68, 0.32], 0.16, null, { kind: 'hud.wire', one: p.slot, id: -1 }]);
        world.push([M.nut, K.mul(K.at(a[0], a[1], a[2]), K.size(1.5, 1.5, 1.5)), 50, [0.88, 0.68, 0.32], 0.18, null, { kind: 'hud.clip', one: p.slot, id: -1 }]);
      }
    }

    // 3. Mechanical action ring: six enamelled tool heads + single active verb
    const ringTokens = (!caseBlocksPlates && !plates.length) ? currentRingTokens() : [];
    if (ringTokens.length) {
      const scRing = scaleAt(B, 0);
      const rootM = frameMatrix(B, B.S.w * 0.5, B.S.h * 0.5, 0, B.px * 0.4, B.py * 0.4);
      const emit = makeEmitter(front, rootM, 'hud.ring', 0);
      const dragId = ui.drag?.kind === 'ring' ? (ui.drag.activeTok?.id || '') : '';
      Ring.emit3d(emit, ringTokens, (sx, sy) => ({
        x: (sx - B.S.w * 0.5) * scRing,
        y: (B.S.h * 0.5 - sy) * scRing,
        z: 0,
        scale: scRing,
      }), labels, {
        dragId,
        hoverId: ui.hoverId,
        focusId: ui.focusId.replace(/^ring:/, ''),
        highContrast: hc,
        spring: (k, target) => { springs.aim(k, target, 'crisp'); return springs.value(k, target); },
      });
      for (const tok of ringTokens) ui.activeBoxes.push({ tag: 'ring:' + tok.id, x: tok.x, y: tok.y, w: tok.w, h: tok.h, z0: -0.3, z1: 0.3 });
    }

    // 4. Vintage broadcast Adjust plates (step aside while touring case is open!)
    const scPlate = scaleAt(B, 0.5);
    const activeDragItemId = (ui.drag && (ui.drag.kind === 'slide' || ui.drag.kind === 'lever' || ui.drag.kind === 'roomSlide')) ? ui.drag.item.id : '';
    const activeDragSlot = (ui.drag && (ui.drag.kind === 'slide' || ui.drag.kind === 'lever' || ui.drag.kind === 'plate')) ? ui.drag.slot : -1;
    const activeTrayDragId = (ui.drag?.kind === 'roomSlide') ? ui.drag.item.id : (ui.drag?.kind === 'mixSlide' ? ui.drag.strip.id : '');
    for (const p of plates) {
      const prog = springs.value('plate:open:' + p.slot, 1);
      if (prog < 0.02) continue;
      const dropY = (1 - prog) * (p.layout.phone ? 120 : 26);
      const cx = p.frame.x + p.frame.w * 0.5;
      const cy = p.frame.y + p.frame.h * 0.5 + dropY;
      const sideTurn = p.layout.phone ? 0 : (p.state.side === 'left' ? 0.14 : -0.14);
      const tiltX = sideTurn + B.px + (1 - prog) * 0.14;
      const tiltY = B.py;
      const plateM = frameMatrix(B, cx, cy, 0.5, tiltX, tiltY);
      const sig = [
        p.spec.title, p.spec.chooseInstrument, p.layout.page, p.layout.h, activeDragItemId, ui.focusId,
        ...p.layout.items.map(it => it.id + ':' + it.shown + ':' + Math.round(it.value ?? 0)),
      ].join('|');
      const pic = labels.draw('plate:' + p.slot, sig, p.layout.w, p.layout.h, (ctx, w, h, pal) => {
        const localFocus = ui.focusId.startsWith('plate:' + p.slot + ':')
          ? ui.focusId.slice(('plate:' + p.slot + ':').length).replace(/^ctrl:/, '')
          : '';
        Panel.paintFace(ctx, w, h, pal, p.spec, p.layout, {
          dragId: activeDragSlot === p.slot ? activeDragItemId : '',
          focusId: localFocus,
        });
      }, hc);
      const keyPic = p.layout.hasChoices ? labels.draw('plate-keys:' + p.slot, sig, p.layout.w, p.layout.h, (ctx, w, h, pal) => {
        Panel.paintKeyOverlay(ctx, w, h, pal, p.layout);
      }, hc) : null;
      const emit = makeEmitter(front, plateM, 'hud.plate', p.slot);
      Panel.emit3d(emit, p.layout, scPlate, pic?.tex || null, keyPic?.tex || null, {
        hoverId: ui.hoverId,
        hoverChoice: ui.hoverChoice,
        dragId: activeDragSlot === p.slot ? activeDragItemId : '',
        focusId: ui.focusId.replace(/^plate:\d+:ctrl:/, ''),
        spring: (k, def) => springs.value(k, def),
      });
      ui.activeBoxes.push({ tag: 'plate:' + p.slot, x: p.frame.x, y: p.frame.y, w: p.frame.w, h: p.frame.h, z0: 0.0, z1: 1.0 });
    }

    // 5. Touring flight case (front door) & five emerging studio objects
    const trayLay = trayOpen > 0.02 ? currentTrayLayout() : null;
    if (trayLay) {
      const scTray = scaleAt(B, 1.5);
      const traySlide = springs.value('tray:slide', 1);
      const swipeOffset = ui.swipePx + springs.value('tray:swipe', 0);
      const dropY = (1 - trayOpen) * 150;
      const cx = trayLay.x + trayLay.w * 0.5;
      const cy = trayLay.y + trayLay.h * 0.5 + dropY;
      const caseM = frameMatrix(B, cx, cy, 1.5, B.px * 0.65, B.py * 0.65 + (1 - trayOpen) * 0.24);
      const sig = [
        trayLay.kind, trayLay.shelf || '', trayLay.folder || '', trayLay.mixTab || '', trayLay.pager?.page || 0, ui.focusId,
        sound?.enabled !== false ? 1 : 0, ui.keeps ? 1 : 0,
        trayLay.cells.map(c => c.id + (c.available === false ? '!' : '')).join(','),
        trayLay.controls.map(c => c.id + ':' + c.shown).join(','),
        trayLay.strips.map(s => s.id + ':' + s.level + ':' + (s.mute ? 1 : 0) + ':' + (s.solo ? 1 : 0)).join(','),
        (trayLay.roomThings || []).map(th => th.id + ':' + th.label).join(','),
        trayLay.cameras.map(c => c.id + ':' + c.lens).join(','),
        trayLay.parts.map(p => p.label + (p.active ? '*' : '')).join(','),
      ].join('|');
      const pic = labels.draw('tray:face', sig, trayLay.w, trayLay.h, (ctx, w, h, pal) => {
        Tray.paintFace(ctx, w, h, pal, trayLay, {
          focusId: ui.focusId,
          dragId: activeTrayDragId,
        });
      }, hc);
      const keyPic = trayLay.hasChoices ? labels.draw('tray:keys', sig, trayLay.w, trayLay.h, (ctx, w, h, pal) => {
        Tray.paintKeyOverlay(ctx, w, h, pal, trayLay);
      }, hc) : null;
      const emit = makeEmitter(front, caseM, 'hud.tray', 0);
      /** @type {HudEmitMiniFn | null} */
      const emitMini = stand?.miniature ? (kind, mx, my, mz, sc, angle, tilt = 0.24, crop = null, singer = null) => {
        const localM = K.mul(K.mul(K.at(mx, my, mz), K.roll(tilt)), K.turn(angle));
        stand.miniature(kind, K.mul(caseM, localM), sc, front, { ...(crop ? { crop } : {}), singer });
      } : null;
      const onThumb = () => { ui.dirtyThumb = true; wake(); };
      /** @param {string} id */
      const thumbFor = id => (String(id || '').startsWith('kit/')
        ? labels.shelfThumb(id, onThumb)
        : id === '@song' ? null : labels.roomThumb(id, onThumb));
      Tray.emit3d(emit, trayLay, scTray, trayOpen, traySlide, ui.spin, pic?.tex || null, keyPic?.tex || null, emitMini, thumbFor, {
        hoverId: ui.hoverId,
        hoverChoice: ui.hoverChoice,
        dragId: activeTrayDragId,
        focusId: ui.focusId.replace(/^tray:cell:/, ''),
        swipePx: swipeOffset,
        reelSpin: springs.value('reel:spin', 0),
        miniBounds: stand?.miniatureBounds || null,
      });
      ui.activeBoxes.push({ tag: 'tray:' + trayLay.kind, x: trayLay.x, y: trayLay.y, w: trayLay.w, h: trayLay.h, z0: 0.2, z1: 2.6 });
    }

    return { world, front };
  }

  /** Dim/soften factor (0..1) for the room behind an open plate or touring case. */
  function dim() {
    const t = springs.value('tray:open', 0);
    let p = 0;
    for (const q of ui.plates) p = Math.max(p, springs.value('plate:open:' + q.slot, 0));
    return Math.max(t * 0.80, p * 0.38);
  }

  /** @param {number} slot */
  function liftOf(slot) {
    return springs.value('lift:' + slot, 0) * 5.5;
  }

  if (room?.hud) {
    room.hud({
      active: () => Boolean(ui.placing || ui.ringSlot >= 0 || ui.plates.length || ui.tray.open || springs.active()),
      dim,
      solids: drawSolids,
      placeBounds: () => {
        if (!ui.placing) return null;
        const p = ui.placing;
        const k = T.kind(p.kind);
        const box = (p.synthFace && T.stands?.faceSize ? T.stands.faceSize(p.synthFace) : null) || k?.size || [24, 24, 24];
        const reach = Math.max(box[0], box[1]) * 0.55 + (p.horn ? Math.hypot(p.horn[0], p.horn[1]) + SYNTH_HORN[0] * 0.5 : 0) + 20;
        return [p.x - reach, p.y - reach, p.x + reach, p.y + reach];
      },
    });
  }
  const offRenewed = room?.renewed ? room.renewed(() => { hudMeshes = null; labels.clear(); }) : null;

  function off() {
    offRenewed?.();
    offLoad?.();
    for (const media of [highC, forced, calm]) media?.removeEventListener?.('change', wake);
    stage.removeEventListener('pointermove', onMoveParallax);
    stage.removeEventListener('pointerdown', wake);
    root.removeEventListener('deviceorientation', onTilt);
    ui.ringSlot = -1;
    ui.plates = [];
    ui.placing = null;
    ui.drag = null;
    ui.tray.open = false;
    ui.savedView = null;
    if (stage.dataset) {
      delete stage.dataset.modal;
      delete stage.dataset.idle;
    }
    topBar.remove();
    focusTree.off();
    labels.end();
    sound?.off();
    closeTransformSheet();
    if (roomUi) {
      roomUi.emit = null;
      roomUi.menu = { open: false, section: '', shelf: '' };
      roomUi.throwing = false;
      roomUi.plates = [];
    }
    room?.clearFraming?.();
    if (room?.hud) room.hud(null);
  }

  return {
    step,
    openRing,
    addAt,
    closeRing,
    openPlate,
    closePlate,
    dispatch,
    panning: () => panning, setPan,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onKeyDown,
    liftOf,
    isModal,
    sound,
    announce: focusTree.announce,
    activeBoxes: () => ui.activeBoxes || [],
    bar: topBar,
    ringSlot: () => ui.ringSlot,
    placing: () => (ui.placing ? { ...ui.placing, buttons: currentPlaceButtons() } : null),
    openPlates: () => ui.plates.map(p => p.slot),
    plateRects: () => currentPlates().map(p => ({ slot: p.slot, x: p.frame.x, y: p.frame.y, w: p.frame.w, h: p.frame.h })),
    busy: () => Boolean(ui.drag || ui.placing || ui.dirtyThumb || springs.active() || (ui.tray.open && ui.tray.section === '')),
    off,
  };
}

root.S88RoomHud = {
  make, placePlate, checkOverlap3d,
  safeAreaFor, spotVisibility, findSeenSpot, findFreeSpot,
  SYNTH_HORN, defaultSynthHorn, facingTurnToEye, facingErrorDeg,
  placePrompt, placeButtonsLayout, PLACE_BTN_STYLE,
};
})(typeof window !== 'undefined' ? window : globalThis);
