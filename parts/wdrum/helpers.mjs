// Shared geometry, weighing and acoustic helpers for world drums.
// Metres and kilograms in; centimetres out via workshop().
import { material, point, speed } from '../../tools/instruments/core.mjs';

const TAU = 2 * Math.PI;

/** Hollow curved or tapered shell from [u, outerR] stations along axis ('y' or 'x'). */
export function profileShell(shop, of, at, stations, wall, opts = {}) {
  const { axis = 'y', capBottom = false, finish = of, motion = null, colour = null } = opts;
  const outer = stations.map(([u, r]) => [r, u]);
  const inner = stations.map(([u, r]) => [Math.max(0.002, r - wall), u]);
  let rings;
  if (capBottom) {
    const u0 = stations[0][0];
    const rIn0 = Math.max(0.002, stations[0][1] - wall);
    const botOuter = [[0.001, u0], ...outer];
    const botInner = [...inner];
    botInner[0] = [rIn0, u0 + wall];
    botInner.unshift([0.001, u0 + wall]);
    rings = [...botOuter, ...botInner.reverse()];
    shop.weigh(of, Math.PI * rIn0 * rIn0 * wall);
  } else {
    rings = [...outer, ...inner.reverse(), outer[0]];
  }
  shop.lathe(finish, at, rings, motion, colour, axis);
  let vol = 0;
  for (let i = 1; i < stations.length; i++) {
    const [u0, R0] = stations[i - 1], [u1, R1] = stations[i];
    const du = Math.abs(u1 - u0);
    const r0 = Math.max(0.002, R0 - wall), r1 = Math.max(0.002, R1 - wall);
    vol += (Math.PI / 3) * du * ((R0 * R0 + R0 * R1 + R1 * R1) - (r0 * r0 + r0 * r1 + r1 * r1));
  }
  shop.weigh(of, vol);
  return vol;
}

export function radiusAtHeight(stations,u) {
  const i = stations.findIndex(([x])=>x>=u);
  if (i<0) return stations.at(-1)[1];
  if (!i) return stations[0][1];
  const [x,r]=stations[i-1],[y,t]=stations[i];
  return r+(t-r)*(u-x)/(y-x);
}

// Support a horizontal shell on the inboard edge of each cushion.
export function cradleHeight(center,radius,z,width,pad) {
  return center-Math.sqrt(radius**2-(z-width/2)**2)-pad;
}

/** Ellipsoidal / barrel stations [u, r] from 0..length with end radii r0, r1 and belly rMid at midFrac. */
export function barrelStations(length, r0, rMid, r1, n = 16, midFrac = 0.5) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    let r;
    if (t <= midFrac) {
      const s = t / midFrac;
      r = r0 + (rMid - r0) * Math.sin(s * Math.PI / 2);
    } else {
      const s = (t - midFrac) / (1 - midFrac);
      r = r1 + (rMid - r1) * Math.cos(s * Math.PI / 2);
    }
    out.push([t * length, r]);
  }
  return out;
}

/** Membrane drumhead with optional rolled collar, braided rim ring, and syahi loading paste. */
export function drumHead(shop, head, at, r, axis = 'y', motion = null, opts = {}) {
  const { dir = 1, collar = 0, rimRing = 0, rimOf = 'leather', syahi = null, kinar = false } = opts;
  const w = head.wall;
  const sign = dir >= 0 ? 1 : -1;
  // Flat stretched playing surface
  const baseAt = [...at];
  if (sign < 0) baseAt['xyz'.indexOf(axis)] -= w;
  shop.shaft(head.of, baseAt, r, w, axis, motion);
  // Rolled tucked collar around shell rim
  if (collar > 0) {
    const cAt = [...at];
    const idx = 'xyz'.indexOf(axis);
    cAt[idx] += sign > 0 ? -collar : 0;
    const t = Math.max(0.002, w * 2);
    shop.lathe(head.of, cAt, [
      [r + t, 0], [r + t, collar + w], [r - 0.002, collar + w], [r - 0.002, collar], [r, collar], [r, 0], [r + t, 0]
    ], motion, null, axis);
    shop.weigh(head.of, TAU * r * t * collar);
  }
  // Braided skin border ring (gajara / braid)
  if (rimRing > 0) {
    const rAt = [...at];
    const idx = 'xyz'.indexOf(axis);
    rAt[idx] += sign > 0 ? -rimRing * 0.6 : -rimRing * 0.4;
    const rings = [
      [r - rimRing * 0.3, 0], [r + rimRing * 0.5, 0],
      [r + rimRing * 0.7, rimRing * 0.5], [r + rimRing * 0.5, rimRing],
      [r - rimRing * 0.3, rimRing], [r - rimRing * 0.3, 0]
    ];
    shop.lathe(rimOf, rAt, rings, motion, null, axis);
    shop.weigh(rimOf, TAU * r * rimRing * rimRing * 0.7);
  }
  // Outer tonal flap (kinar/chanti) for Indian drums
  if (kinar) {
    const kAt = [...at];
    const idx = 'xyz'.indexOf(axis);
    kAt[idx] += sign > 0 ? w : -w * 1.8;
    shop.lathe(head.of, kAt, [
      [r * 0.98, 0], [r * 0.98, w * 0.8], [r * 0.72, w * 0.8], [r * 0.72, 0], [r * 0.98, 0]
    ], motion, null, axis);
    shop.weigh(head.of, Math.PI * (0.98 * 0.98 - 0.72 * 0.72) * r * r * w * 0.8);
  }
  // Black loaded paste patch (syahi / soru)
  if (syahi) {
    const sAt = [...at];
    const idx = 'xyz'.indexOf(axis);
    sAt[idx] += sign > 0 ? w : -(w + syahi.wall);
    if (syahi.offset) {
      for (let k = 0; k < 3; k++) sAt[k] += syahi.offset[k] || 0;
    }
    const sr = syahi.radius, sw = syahi.wall;
    // Slight dome profile of hand-applied layered paste
    const rings = [
      [0.001, 0], [sr, 0], [sr * 0.95, sw * 0.55], [sr * 0.6, sw * 0.9], [0.001, sw]
    ];
    shop.lathe(syahi.of, sAt, sign > 0 ? rings : rings.map(([rr, uu]) => [rr, sw - uu]), motion, null, axis);
    shop.weigh(syahi.of, Math.PI * sr * sr * sw * 0.75);
  }
}

/** Pitch ratio for an unloaded or syahi-loaded membrane. */
export function headPitchRatio(head, r, refHead, syahi = null, refSyahi = null) {
  const areal = (h, rr, s) => {
    let m = material(h.of).density * h.wall;
    if (s) m += ((s.radius / rr) ** 2) * material(s.of).density * s.wall * 0.75;
    return m;
  };
  const cur = areal(head, r, syahi);
  const base = areal(refHead, refHead.radius, refSyahi);
  return (refHead.radius / r) * Math.sqrt((head.tension / refHead.tension) * (base / cur));
}

/** Relative shell damping loss factor. */
export function shellLoss(shell, refShell) {
  return (material(shell.of).loss / material(refShell.of).loss) *
    (shell.height / refShell.height) * (refShell.wall / shell.wall);
}

/** Relative hoop boundary loss factor. */
export function hoopLoss(hoop, refHoop) {
  if (!hoop || !refHoop) return 1;
  return ((material(hoop.of).loss / material(refHoop.of).loss) *
    (hoop.wall / refHoop.wall) * (hoop.height / refHoop.height)) ** 0.25;
}

/** Strike brightness & damping controls from beater hardness and total resonator loss. */
export function strikeControls(beaterOf, refBeaterOf, loss) {
  return {
    pos: ((material(beaterOf).hard / material(refBeaterOf).hard) ** 0.2) / (loss ** 0.1),
    damp: Math.sqrt(loss)
  };
}

/** Draw a 3D tube along points (in metres) with accurate weighing. */
export function tubeLine(shop, of, points, r, opts = {}) {
  const { motion = null, colour = null, inlet = null, at = [0, 0, 0] } = opts;
  const rel = points.map(p => [p[0] - at[0], p[1] - at[1], p[2] - at[2]]);
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]);
  }
  const shape = { line: rel.map(point), radius: shop.cm(r) };
  if (inlet != null) shape.inlet = shop.cm(inlet);
  shop.add(of, at, shape, motion, colour);
  const rAvg = inlet != null ? (r + inlet) / 2 : r;
  shop.weigh(of, Math.PI * rAvg * rAvg * len);
  return len;
}

/** Crisscross V/W-pattern or parallel leather/rope lacing around a vertical ('y') or horizontal ('x') shell. */
export function drawLacing(shop, of, center, stations, nStrands, opts = {}) {
  const { axis = 'y', strandR = 0.003, twist = 0.5, dowels = 0, dowelOf = 'maple',
    dowelR = 0.012, dowelL = 0.055, rings = 0, ringOf = 'brass', ringR = 0.011 } = opts;
  const [cx, cy, cz] = center;
  const radiusAt = frac => {
    const f = Math.max(0, Math.min(1, frac)) * (stations.length - 1);
    const i = Math.min(stations.length - 2, Math.floor(f));
    const t = f - i;
    return [
      stations[i][0] + (stations[i + 1][0] - stations[i][0]) * t,
      stations[i][1] + (stations[i + 1][1] - stations[i][1]) * t
    ];
  };
  const pt = (frac, angle, extra = 0.003) => {
    const [u, rr] = radiusAt(frac);
    const R = rr + extra;
    if (axis === 'y') return [cx + R * Math.cos(angle), cy + u, cz + R * Math.sin(angle)];
    return [cx + u, cy + R * Math.cos(angle), cz + R * Math.sin(angle)];
  };
  const step = TAU / nStrands;
  for (let i = 0; i < nStrands; i++) {
    const a0 = i * step;
    const a1 = a0 + twist * step;
    const pts = [];
    const segs = 6;
    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      pts.push(pt(f, a0 + (a1 - a0) * f, strandR + 0.002));
    }
    tubeLine(shop, of, pts, strandR);
  }
  // Wooden tuning dowels (gatta) tucked under straps
  if (dowels > 0) {
    const [uMid, rMid] = radiusAt(0.45);
    for (let i = 0; i < dowels; i++) {
      const a = (i + 0.25) * TAU / dowels;
      const R = rMid + dowelR * 0.85;
      if (axis === 'y') {
        shop.shaft(dowelOf, [cx + R * Math.cos(a), cy + uMid - dowelL / 2, cz + R * Math.sin(a)], dowelR, dowelL, 'y');
      } else {
        shop.shaft(dowelOf, [cx + uMid - dowelL / 2, cy + R * Math.cos(a), cz + R * Math.sin(a)], dowelR, dowelL, 'x');
      }
    }
  }
  // Sliding tension rings (dhol / kendang)
  if (rings > 0) {
    const [uMid, rMid] = radiusAt(0.48);
    for (let i = 0; i < rings; i++) {
      const a = (i + 0.5) * TAU / rings;
      const R = rMid + strandR * 2 + 0.004;
      if (axis === 'y') {
        shop.shaft(ringOf, [cx + R * Math.cos(a), cy + uMid - 0.005, cz + R * Math.sin(a)], ringR, 0.01, 'y');
      } else {
        shop.shaft(ringOf, [cx + uMid - 0.005, cy + R * Math.cos(a), cz + R * Math.sin(a)], ringR, 0.01, 'x');
      }
    }
  }
}

/** Single-sided or double-sided metal drum hoop + lugs + tension rods. */
export function drawHoopRing(shop, hoop, center, r, yHoop, opts = {}) {
  const { rodLen = 0.08, rodDir = -1, metal = null, bottom = false } = opts;
  const { of, wall, height, lugs } = hoop;
  const [cx, , cz] = center;
  const edge = r + wall;
  const hw = metal || (material(of).is === 'metal' ? of : 'chrome');
  // Rounded counterhoop profile
  shop.lathe(of, [cx, yHoop, cz], [
    [r, 0], [edge, 0], [edge + 0.002, height * 0.85], [edge, height], [r, height], [r, 0]
  ], null, null, 'y');
  shop.weigh(of, TAU * (r + wall / 2) * wall * height);
  for (let i = 0; i < lugs; i++) {
    const a = TAU * i / lugs + Math.PI / lugs;
    const x = cx + (edge + 0.005) * Math.cos(a), z = cz + (edge + 0.005) * Math.sin(a);
    const yRod0 = rodDir < 0 ? yHoop - rodLen : yHoop;
    // Tension rod
    shop.shaft(hw, [x, yRod0, z], 0.0025, rodLen + height, 'y');
    // Ear / claw on hoop
    shop.shaft(hw, [x, yHoop + height * 0.15, z], 0.006, height * 0.7, 'y');
    // Lug casing on shell
    const yLug = rodDir < 0 ? yHoop - rodLen : yHoop + rodLen;
    shop.shaft(hw, [cx + (r + 0.004) * Math.cos(a), yLug - 0.012, cz + (r + 0.004) * Math.sin(a)], 0.008, 0.024, 'y');
    if (bottom) {
      shop.shaft(hw, [x, yHoop - 0.008, z], 0.005, 0.008, 'y');
    }
  }
}

/** Studio tripod stand base with center tube, collar, 3 angled legs, and rubber feet. */
export function tripodBase(shop, of, { x = 0, z = 0, height = 0.65, spread = 0.24, hubY = 0.20, tubeR = 0.011, footR = 0.014 } = {}) {
  const footH = footR * 1.4;
  // Center vertical column
  shop.shaft(of, [x, hubY * 0.5, z], tubeR, height - hubY * 0.5, 'y');
  // Hub collars
  shop.shaft('rubber', [x, hubY - 0.015, z], tubeR * 1.8, 0.032, 'y');
  shop.shaft('rubber', [x, height - 0.03, z], tubeR * 1.6, 0.028, 'y');
  // 3 splayed legs + braces + rubber feet
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + Math.PI / 6;
    const ca = Math.cos(a), sa = Math.sin(a);
    const footPos = [x + spread * ca, footR, z + spread * sa];
    tubeLine(shop, of, [[x, hubY, z], [x + spread * 0.55 * ca, hubY * 0.52, z + spread * 0.55 * sa], footPos], 0.007);
    // Strut brace
    tubeLine(shop, of, [[x, hubY * 0.55, z], [x + spread * 0.55 * ca, hubY * 0.52, z + spread * 0.55 * sa]], 0.005);
    // Rubber foot sitting at y = 0
    shop.shaft('rubber', [footPos[0], 0, footPos[2]], footR, footH, 'y');
  }
  shop.box(of, [x, height / 2, z - spread / 4], [Math.sqrt(3) * spread + 2 * footR, height, 1.5 * spread + 2 * footR]);
}

/** Vertical studio striker/mallet swinging down in the Y-Z plane (tip at [x, yHit+lift, zHit], pivot at z = zHit + L).
 *  What moves is blue: moving actuator yoke/collar is blue; stick keeps its real material (or felt/yarn head). */
export function topBeater(shop, p, hitAt, channel, opts = {}) {
  const { lift = 0.055, dirZ = 1, malletR = 0, malletOf = null, handPad = false, padR = 0.028 } = opts;
  const [hx, hy, hz] = hitAt;
  const L = p.length;
  const d = p.radius;
  const zPivot = hz + dirZ * L;
  const yRest = hy + lift + (handPad ? 0.012 : malletR || d);
  const pivot = [hx, yRest, zPivot];
  const angle = Math.asin(Math.min(0.85, lift / L));
  // If dirZ = +1, tip is at -L in Z relative to pivot -> negative roll moves tip DOWN (-Y).
  // If dirZ = -1, tip is at +L in Z relative to pivot -> positive roll moves tip DOWN (-Y).
  const motion = { channel, pivot: point(pivot), roll: -dirZ * angle };

  if (handPad) {
    // Blue moving striker arm + palm/finger pad for hand drums
    const startZ = dirZ > 0 ? hz : zPivot;
    shop.rod('rubber', [hx, yRest, startZ], 0.0085, L, 'z', motion, 'blue');
    shop.weigh('rubber', Math.PI * 0.0085 * 0.0085 * L);
    // Striker pad (flattened ellipsoid disc facing down onto the head)
    const rings = [
      [0.001, -0.012], [padR * 0.85, -0.011], [padR, -0.004],
      [padR * 0.9, 0.008], [padR * 0.4, 0.014], [0.001, 0.015]
    ];
    shop.lathe('rubber', [hx, yRest, hz], rings, motion, 'blue', 'y');
    shop.weigh('rubber', Math.PI * padR * padR * 0.022);
    // Blue pivot hub
    shop.rod('rubber', [hx - 0.016, yRest, zPivot], 0.012, 0.032, 'x', motion, 'blue');
    shop.weigh('rubber', Math.PI * 0.012 * 0.012 * 0.032);
  } else {
    // Stick shaft in its real wood/cane material
    const tipAt = [hx, yRest, dirZ > 0 ? hz : zPivot];
    let rings = [[0.0002, -d], [d, 0], [d * 0.65, d], [d * 0.55, 2.2 * d], [d, L * 0.35], [d, L], [0.0002, L]];
    if (dirZ < 0) rings = rings.reverse().map(([rr, uu]) => [rr, L - uu]);
    shop.lathe(p.of, tipAt, rings, motion, null, 'z');
    shop.weigh(p.of, Math.PI * d * d * L * 0.85);
    // Optional felt/yarn mallet head
    if (malletR > 0 && malletOf) {
      const mRings = [
        [0.001, -malletR], [malletR * 0.72, -malletR * 0.75], [malletR, -malletR * 0.2],
        [malletR, malletR * 0.25], [malletR * 0.72, malletR * 0.75], [0.001, malletR]
      ];
      shop.lathe(malletOf, [hx, yRest, hz], mRings, motion, null, 'y');
      shop.weigh(malletOf, (4 / 3) * Math.PI * malletR ** 3);
    }
    // Blue moving grip collar & pivot yoke so what moves is unmistakably blue
    const gripL = Math.min(0.085, L * 0.28);
    const gripZ = dirZ > 0 ? zPivot - gripL : zPivot;
    shop.rod('rubber', [hx, yRest, gripZ], d + 0.005, gripL, 'z', motion, 'blue');
    shop.weigh('rubber', Math.PI * ((d + 0.005) ** 2 - d * d) * gripL);
    shop.rod('rubber', [hx - 0.016, yRest, zPivot], 0.012, 0.032, 'x', motion, 'blue');
    shop.weigh('rubber', Math.PI * 0.012 * 0.012 * 0.032);
  }
  const rBound = Math.max(d + 0.006, malletR, handPad ? padR : 0);
  shop.bounds(handPad ? 'rubber' : p.of, [-1,1].flatMap(s => [[hx+s*rBound, yRest+s*rBound, hz+s*rBound],
    [hx+s*.016, yRest+s*.012, zPivot+s*.012]]), 0);
  return motion;
}

/** Sideways swinging beater/hand for horizontal drums whose heads face -X and +X.
 *  side = -1 (left head facing -X) or +1 (right head facing +X).
 *  Pivot is below at y = pivotY, beater rises vertically to y = hitY and swings inward along X! */
export function sideBeater(shop, p, hitAt, side, channel, opts = {}) {
  const { lift = 0.055, handPad = false, padR = 0.028, curved = false, malletR = 0, malletOf = null } = opts;
  const [hx, hy, hz] = hitAt;
  const L = Math.min(p.length, Math.max(0.16, hy - 0.03));
  const d = p.radius;
  const xRest = hx + side * (lift + (handPad ? 0.012 : malletR || d));
  const yPivot = Math.max(0.025, hy - L);
  const pivot = [xRest, yPivot, hz];
  const angle = Math.asin(Math.min(0.85, lift / L));
  // tip is at (0, +L, 0) relative to pivot -> across = -L*sin(tip).
  // If side = +1 (right), we want tip to move LEFT (-X) -> POSITIVE tip!
  // If side = -1 (left), we want tip to move RIGHT (+X) -> NEGATIVE tip!
  const motion = { channel, pivot: point(pivot), tip: side * angle };

  if (handPad) {
    // Blue arm rising from pivot to head center + blue hand striker pad facing the head
    shop.rod('rubber', [xRest, yPivot, hz], 0.008, L, 'y', motion, 'blue');
    const rings = [
      [0.001, -0.012], [padR * 0.85, -0.011], [padR, -0.004],
      [padR * 0.9, 0.008], [padR * 0.4, 0.014], [0.001, 0.015]
    ];
    shop.lathe('rubber', [xRest, hy, hz], side > 0 ? rings : rings.map(([rr, uu]) => [rr, -uu]), motion, 'blue', 'x');
    shop.weigh('rubber', Math.PI * padR * padR * 0.022);
    shop.rod('rubber', [xRest, yPivot, hz - 0.016], 0.012, 0.032, 'z', motion, 'blue');
  } else if (curved) {
    // Curved Punjabi dhol dagga stick (hooked tip bending toward the bass head!)
    const pts = [
      [xRest, yPivot, hz],
      [xRest, yPivot + L * 0.65, hz],
      [xRest - side * 0.012, yPivot + L * 0.88, hz],
      [xRest - side * 0.028, hy, hz]
    ];
    tubeLine(shop, p.of, pts, d, { motion, at: pivot });
    // Blue moving grip sleeve at lower shaft + pivot hub
    shop.rod('rubber', [xRest, yPivot, hz], d + 0.005, L * 0.28, 'y', motion, 'blue');
    shop.rod('rubber', [xRest, yPivot, hz - 0.016], 0.012, 0.032, 'z', motion, 'blue');
  } else {
    // Straight stick (e.g., thin cane tilli)
    const rings = [[0.0002, 0], [d, 0.004], [d, L * 0.7], [d * 0.65, L - d], [d * 0.85, L], [0.0002, L + d]];
    shop.lathe(p.of, [xRest, yPivot, hz], rings, motion, null, 'y');
    shop.weigh(p.of, Math.PI * d * d * L * 0.85);
    if (malletR > 0 && malletOf) {
      const mRings = [
        [0.001, -malletR], [malletR * 0.72, -malletR * 0.75], [malletR, 0],
        [malletR * 0.72, malletR * 0.75], [0.001, malletR]
      ];
      shop.lathe(malletOf, [xRest, hy, hz], mRings, motion, null, 'x');
      shop.weigh(malletOf, (4 / 3) * Math.PI * malletR ** 3);
    }
    shop.rod('rubber', [xRest, yPivot, hz], d + 0.005, L * 0.28, 'y', motion, 'blue');
    shop.rod('rubber', [xRest, yPivot, hz - 0.016], 0.012, 0.032, 'z', motion, 'blue');
  }
  const rBound = Math.max(d + 0.006, malletR, handPad ? padR : curved ? 0.032 : 0);
  shop.bounds(handPad ? 'rubber' : p.of, [-1,1].flatMap(s => [[xRest+s*Math.max(.012,malletR), yPivot+s*.012, hz+s*.016],
    [xRest-side*(curved ? .028 : 0)+s*Math.max(.015,malletR,d), hy+s*rBound, hz+s*rBound]]), 0);
  return motion;
}

/** Cushion ring (bida / ring pad) for resting Indian drums on the studio floor. */
export function cushionRing(shop, of, center, outerR, innerR, height) {
  const [cx, cy, cz] = center;
  const rMid = (outerR + innerR) / 2, tube = (outerR - innerR) / 2;
  const rings = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const a = TAU * i / n;
    rings.push([rMid + tube * Math.cos(a), height / 2 + (height / 2) * Math.sin(a)]);
  }
  shop.lathe(of, [cx, cy, cz], rings, null, null, 'y');
  shop.weigh(of, TAU * rMid * Math.PI * tube * (height / 2));
}

/** Compute 3D bounding box corners around a horizontal or vertical drum shell. */
export function shellBounds(center, rMax, length, axis = 'y') {
  const [cx, cy, cz] = center;
  if (axis === 'y') {
    return [[cx, cy + length / 2, cz], [2 * rMax, length, 2 * rMax]];
  }
  return [[cx + length / 2, cy, cz], [length, 2 * rMax, 2 * rMax]];
}

export { speed };
