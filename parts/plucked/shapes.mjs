// Shared 3D geometry and blue-player builders for plucked string instruments.
// Uses only existing parts/look.js primitives (arch, line, rings, rod, size, turn, angle, motion, colour).
import { cm, point, material } from '../../tools/instruments/core.mjs';
import { openingOf } from '../soundhole/part.mjs';
import { shell } from '../tube/part.mjs';

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Sample a plate outline (and optional soundhole opening) for look.js arch meshes.
export function archRows(p, cut) {
  const edge = p.outline.map((_, i) => i / (p.outline.length - 1));
  if (cut) {
    for (let i = 0; i <= 40; i++) {
      const t = 0.5 + (cut.x + cut.length * (i / 40 - 0.5)) / p.length;
      if (t >= 0 && t <= 1) edge.push(t);
    }
  }
  return [...new Set(edge)].sort((a, b) => a - b).map(t => {
    const u = t * (p.outline.length - 1), i = Math.floor(u);
    const w = p.outline[i] * (1 - u + i) + (p.outline[i + 1] ?? 0) * (u - i);
    const x = (t - 0.5) * p.length;
    const row = [x, Math.max(0.0005, w * p.width / 2), p.rise * Math.sin(Math.PI * t)];
    if (cut) row.push(...cut.gap((x - cut.x) * 2 / cut.length));
    return point(row);
  });
}

// Compute the outline width at local x in [-length/2, +length/2].
export function halfWidthAt(plate, x) {
  const t = Math.max(0, Math.min(1, x / plate.length + 0.5));
  const u = t * (plate.outline.length - 1), i = Math.floor(u);
  const w = plate.outline[i] * (1 - u + i) + (plate.outline[i + 1] ?? 0) * (u - i);
  return w * plate.width / 2;
}

// Draw a hollow acoustic soundbox (top, curved ribs, back, binding, dark interior).
// Closes into one solid (solid 0, stays on frame).
export function hollowSoundbox(shop, { top, back, rib, hole, dx, binding = 'ivorySubstitute', interior = true, turn = 0 }) {
  const cut = openingOf(hole);
  const base = back.rise ?? 0;
  const rim = base + rib.height;
  const edge = archRows(top);

  // Curved side ribs (left and right sides)
  for (const side of [-1, 1]) {
    const line = edge.map(([x, w]) => [cm(dx) + x, cm(base + rib.height / 2), side * w]);
    shop.add(rib.of, [0, 0, 0], { line, radius: cm(rib.wall), depth: cm(rib.height), ...(turn ? { turn } : {}) });
    if (binding) {
      for (const by of [base + 0.002, rim - 0.002]) {
        const bLine = edge.map(([x, w]) => [cm(dx) + x, cm(by), side * (w + cm(rib.wall * 0.45))]);
        shop.add(binding, [0, 0, 0], { line: bLine, radius: 0.16, depth: 0.28, ...(turn ? { turn } : {}) });
      }
    }
    shop.weigh(rib.of, top.length * 1.24 * rib.height * rib.wall);
  }

  // Top & back arched plates
  const topRows = archRows(top, cut);
  const backRows = archRows({ ...back, outline: top.outline });
  shop.add(top.of, [dx, rim, 0], { arch: topRows, side: 1, ...(turn ? { turn } : {}) });
  shop.add(back.of, [dx, base, 0], { arch: backRows, side: -1, ...(turn ? { turn } : {}) });

  if (interior && cut) {
    shop.add('blackLacquer', [dx, base + 0.0005, 0], {
      arch: backRows.map(([x, w, h]) => [x, w, -h]), side: 1, ...(turn ? { turn } : {})
    });
  }

  // Area factor from outline average
  const areaFactor = top.outline.reduce((s, v) => s + v, 0) / top.outline.length;
  const topArea = top.length * top.width * areaFactor - (cut ? cut.area : 0);
  const backArea = back.length * back.width * areaFactor;
  shop.weigh(top.of, Math.max(0.001, topArea) * top.wall);
  shop.weigh(back.of, Math.max(0.001, backArea) * back.wall);
  // Neck and tail blocks fit the local rib width.
  for (const sign of [-1,1]) {
    const x=sign*top.length*.42;
    shop.block(rib.of,[dx+x,base+rib.height/2,0],[.025,rib.height,halfWidthAt(top,x)*.55]);
  }

  const h = rim + top.rise;
  if (turn) {
    shop.box(rib.of, [0, h / 2, dx], [top.width, h, top.length]);
  } else {
    shop.box(rib.of, [dx, h / 2, 0], [top.length, h, top.width]);
  }
  return {
    base,
    rim,
    surface: x => rim + top.rise * Math.cos(Math.PI * x / top.length),
  };
}

// Draw a contoured solid body (electric guitar / finger bass) with NO boxy block!
// Uses arched top, arched back, and curved full-thickness side walls + optional asymmetric horn.
export function contouredSolidBody(shop, { top, dx, horn = null, binding = null }) {
  const thick = top.wall;
  const rise = top.rise;
  const base = rise;
  const rim = base + thick - 2 * rise;
  const edge = archRows(top);
  const topRows = archRows(top);
  const backRows = archRows({ ...top, rise });

  // Full-thickness curved perimeter side wall
  for (const side of [-1, 1]) {
    const line = edge.map(([x, w]) => [cm(dx) + x, cm(base + (rim - base) / 2), side * w]);
    shop.add(top.of, [0, 0, 0], { line, radius: cm(0.006), depth: cm(rim - base + 0.004) });
    if (binding) {
      const bLine = edge.map(([x, w]) => [cm(dx) + x, cm(rim), side * (w + 0.12)]);
      shop.add(binding, [0, 0, 0], { line: bLine, radius: 0.18, depth: 0.32 });
    }
  }
  shop.add(top.of, [dx, rim, 0], { arch: topRows, side: 1 });
  shop.add(top.of, [dx, base, 0], { arch: backRows, side: -1 });

  // Optional asymmetric extended bass-side cutaway horn (authentic electric guitar & bass silhouette!)
  if (horn) {
    const { pts, r = 0.016 } = horn;
    const midY = (base + rim) / 2;
    const hLine = pts.map(([hx, hz]) => [cm(dx + hx), cm(midY), cm(hz)]);
    shop.add(top.of, [0, 0, 0], { line: hLine, radius: cm(r), depth: cm(thick * 0.92) });
    const tip = pts.at(-1);
    shop.rod(top.of, [dx + tip[0], base + 0.002, tip[1]], r * 0.95, thick * 0.88, 'y');
  }

  // Strap buttons at tail and upper horn/bout
  shop.rod('chrome', [dx + top.length / 2, (base + rim) / 2, 0], 0.006, 0.012, 'x');
  if (horn) {
    const tip = horn.pts.at(-1);
    shop.rod('chrome', [dx + tip[0] - 0.012, (base + rim) / 2, tip[1]], 0.005, 0.012, 'x');
  }

  const areaFactor = top.outline.reduce((s, v) => s + v, 0) / top.outline.length;
  const vol = top.length * top.width * areaFactor * thick * 0.92;
  shop.weigh(top.of, vol);
  const totalH = rim + rise;
  shop.box(top.of, [dx, totalH / 2, 0], [top.length, totalH, top.width]);
  return {
    base,
    rim,
    surface: x => rim + rise * Math.cos(Math.PI * Math.max(-0.5, Math.min(0.5, x / top.length))),
    volume: vol,
  };
}

// Draw a rich multi-ring rosette around a round or oval soundhole.
export function rosette(shop, hole, top, rim, dx, rings = [
  { gap: 0.0025, r: 0.14, of: 'ebony' },
  { gap: 0.0065, r: 0.22, of: 'rosewood' },
  { gap: 0.0105, r: 0.14, of: 'ivorySubstitute' },
  { gap: 0.0135, r: 0.12, of: 'ebony' },
]) {
  if (!hole || hole.offset) return;
  for (const ring of rings) {
    const line = Array.from({ length: 49 }, (_, i) => {
      const a = i * Math.PI / 24;
      const x = hole.x + (hole.length / 2 + ring.gap) * Math.cos(a);
      const z = (hole.width / 2 + ring.gap) * Math.sin(a);
      const u = Math.min(1, Math.abs(z) / Math.max(0.01, halfWidthAt(top, x)));
      const y = top.rise * Math.cos(Math.PI * Math.max(-0.5, Math.min(0.5, x / top.length))) * (1 - u * u);
      return [dx + x, rim + y + 0.0006, z];
    });
    shop.add(ring.of, [0, 0, 0], { line: line.map(point), radius: ring.r });
  }
  shop.box(top.of, [dx + hole.x, rim + top.rise, 0], [hole.length + 0.032, 0.004, hole.width + 0.032]);
}

// Draw a smoothly tapered neck with sculpted heel joining the body.
export function taperedNeck(shop, { of, dx, xNut, xBody, yTop, wNut, wBody, thickNut = 0.021, thickBody = 0.026, heelDepth = 0.055, heel = true }) {
  const segs = 10;
  const len = xBody - xNut;
  const corners = [];
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs, tm = (t0 + t1) / 2;
    const xm = dx + xNut + len * tm;
    const w = wNut + (wBody - wNut) * tm;
    const th = thickNut + (thickBody - thickNut) * tm;
    const segLen = len / segs + 0.001;
    const ym = yTop - th / 2;
    shop.block(of, [xm, ym, 0], [segLen, th, w]);
    corners.push([xm - segLen / 2, ym - th / 2, -w / 2], [xm + segLen / 2, ym + th / 2, w / 2]);
  }
  if (heel && heelDepth > thickBody) {
    const heelLen = Math.min(0.055, len * 0.2);
    const hx = dx + xBody - heelLen / 2;
    const hy = yTop - heelDepth / 2;
    const hw = wBody * 0.85;
    shop.block(of, [hx, hy, 0], [heelLen, heelDepth, hw]);
    corners.push([hx - heelLen / 2, Math.max(0, hy - heelDepth / 2), -hw / 2], [hx + heelLen / 2, yTop, hw / 2]);
  }
  shop.bounds(of, corners, 0);
}

// Draw a tapered fingerboard with equal-temperament frets and subtle inlay dots.
export function fingerboard(shop, { of, dx, xNut, xEnd, yBottom, thick = 0.006, wNut, wEnd, scale, fretCount = 19, inlays = [3, 5, 7, 9, 12, 15, 17], fretOf = 'nickelSilver', inlayOf = 'ivorySubstitute' }) {
  if (shop.bareFingerboard) fretCount = 0;
  const segs = 10;
  const len = xEnd - xNut;
  const yMid = yBottom + thick / 2;
  const yTop = yBottom + thick;
  const corners = [];
  for (let i = 0; i < segs; i++) {
    const tm = (i + 0.5) / segs;
    const xm = dx + xNut + len * tm;
    const w = wNut + (wEnd - wNut) * tm;
    const segLen = len / segs + 0.0008;
    shop.block(of, [xm, yMid, 0], [segLen, thick, w]);
    corners.push([xm - segLen / 2, yBottom, -w / 2], [xm + segLen / 2, yTop + 0.002, w / 2]);
  }
  for (let i = 1; i <= fretCount; i++) {
    const fx = xNut + scale * (1 - 2 ** (-i / 12));
    if (fx > xEnd - 0.003) break;
    const t = Math.max(0, Math.min(1, (fx - xNut) / len));
    const w = wNut + (wEnd - wNut) * t;
    shop.block(fretOf, [dx + fx, yTop + 0.0008, 0], [0.0014, 0.0016, w * 0.96]);
  }
  if (fretCount > 0 && inlays.length) {
    for (const f of inlays) {
      if (f > fretCount) continue;
      const fx0 = xNut + scale * (1 - 2 ** (-(f - 1) / 12));
      const fx1 = xNut + scale * (1 - 2 ** (-f / 12));
      const fx = (fx0 + fx1) / 2;
      if (fx > xEnd - 0.004) continue;
      const t = (fx - xNut) / len;
      const w = wNut + (wEnd - wNut) * t;
      if (f === 12) {
        for (const s of [-1, 1]) shop.rod(inlayOf, [dx + fx, yTop + 0.0002, s * w * 0.22], 0.0025, 0.0006, 'y');
      } else {
        shop.rod(inlayOf, [dx + fx, yTop + 0.0002, 0], 0.0028, 0.0006, 'y');
      }
    }
  }
  shop.bounds(of, corners, 0);
}

// Draw a nut with subtle string slots.
export function nutBlock(shop, nut, dx) {
  shop.plank(nut.of, [dx + nut.x, nut.y, nut.z], [nut.width, nut.height, nut.depth]);
}

// Slotted classical guitar headstock (3+3 rollers inside two open slots).
export function slottedHeadstock(shop, p, nut, dx, { buttonOf = 'ivorySubstitute', plateOf = 'brass' } = {}) {
  const x = dx + nut.x, y = nut.y - p.height / 2 - 0.004;
  const L = p.length, W = p.width, H = p.height;
  // Outer cheeks, center spine, top & bottom crossbars creating two real open slots!
  const cheekW = W * 0.22, spineW = W * 0.20;
  const slotLen = L * 0.56, slotStart = x - L * 0.16;
  const corners = [];
  // Nut transition & top crown
  shop.block(p.of, [x - L * 0.08, y, 0], [L * 0.16, H, W * 0.92]);
  shop.block(p.of, [x - L * 0.86, y, 0], [L * 0.28, H, W]);
  // Two cheeks and center spine flanking the two open slots
  for (const s of [-1, 1]) {
    shop.block(p.of, [slotStart - slotLen / 2, y, s * (W - cheekW) / 2], [slotLen, H, cheekW]);
    // Side brass tuner plates
    shop.block(plateOf, [slotStart - slotLen / 2, y, s * (W / 2 + 0.0015)], [slotLen * 1.05, H * 0.72, 0.002]);
  }
  shop.block(p.of, [slotStart - slotLen / 2, y, 0], [slotLen, H, spineW]);
  // 3+3 horizontal rollers spanning each slot + buttons protruding downward/sideways
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const u = slotStart - slotLen * (0.18 + i * 0.32);
      // Roller barrel across the slot
      shop.shaft(buttonOf, [u, y, s > 0 ? spineW / 2 : -(W / 2 - cheekW)], 0.0048, (W - spineW) / 2 - cheekW, 'z');
      // Tuning worm shaft & button extending outward
      shop.shaft(plateOf, [u, y - 0.016, s * (W / 2 + 0.006)], 0.0028, 0.018, 'y');
      shop.block(buttonOf, [u, y - 0.022, s * (W / 2 + 0.008)], [0.017, 0.012, 0.006]);
    }
  }
  corners.push([x - L, Math.max(0, y - 0.028), -W / 2 - 0.014], [x, y + H / 2, W / 2 + 0.014]);
  shop.bounds(p.of, corners, 0);
}

// Solid paddle/symmetric headstock with nPerSide tuners on each side (e.g. 2+2, 3+3, 4+4, 6+6).
export function symmetricHeadstock(shop, p, nut, dx, { perSide = 3, metalOf = 'chrome', buttonOf = 'chrome', crown = true } = {}) {
  const x = dx + nut.x, y = nut.y - p.height / 2 - 0.003;
  const L = p.length, W = p.width, H = p.height;
  // Slightly tapered silhouette (narrower at nut, wider at crown)
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.5) / 4;
    const w = W * (0.76 + 0.24 * t);
    shop.block(p.of, [x - L * t, y, 0], [L / 4 + 0.001, H, w]);
  }
  if (crown) {
    shop.block(p.of, [x - L - 0.004, y, 0], [0.008, H, W * 0.72]);
  }
  const btnW = Math.min(0.016, (L * 0.72) / Math.max(1, perSide) * 0.65);
  for (const side of [-1, 1]) {
    for (let i = 0; i < perSide; i++) {
      const u = x - L * (0.16 + 0.70 * (i / Math.max(1, perSide - 1)));
      const edgeZ = W * (0.76 + 0.24 * (0.16 + 0.70 * (i / Math.max(1, perSide - 1)))) / 2;
      shop.shaft(metalOf, [u, y, side * edgeZ * 0.62], 0.004, 0.022, 'y');
      shop.shaft(metalOf, [u, y, side * edgeZ - (side > 0 ? 0.004 : 0.016)], 0.0026, 0.02, 'z');
      shop.block(buttonOf, [u, y, side * (edgeZ + 0.012)], [btnW, 0.012, 0.0055]);
    }
  }
  shop.box(p.of, [x - L / 2, y + 0.005, 0], [L + 0.01, Math.max(0.032, H + 0.02), W + 0.036]);
}

// Asymmetric N-in-line headstock (6-in-line electric guitar, 4-in-line finger bass).
export function inlineHeadstock(shop, p, nut, dx, { count = 6, metalOf = 'chrome', clover = false } = {}) {
  const x = dx + nut.x, y = nut.y - p.height / 2 - 0.003;
  const L = p.length, W = p.width, H = p.height;
  // Asymmetric contour: straighter along bass side (-z), curved sweep on treble side (+z), rounded tip
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const zMin = -W * (0.55 + 0.12 * Math.sin(Math.PI * t));
    const zMax = W * (0.38 - 0.28 * t + 0.22 * Math.sin(Math.PI * t));
    shop.block(p.of, [x - L * t, y, (zMin + zMax) / 2], [L / steps + 0.002, H, zMax - zMin]);
  }
  // Rounded scroll tip
  shop.rod(p.of, [x - L + 0.022, y - H / 2, -W * 0.14], W * 0.34, H, 'y');

  // N tuning posts in a single row along bass edge (-z)
  const postR = clover ? 0.0065 : 0.004;
  const keyW = clover ? 0.028 : 0.016;
  const keyH = clover ? 0.020 : 0.012;
  for (let i = 0; i < count; i++) {
    const frac = 0.14 + 0.72 * (i / Math.max(1, count - 1));
    const u = x - L * frac;
    const postZ = -W * 0.34;
    shop.shaft(metalOf, [u, y, postZ], postR, 0.025, 'y');
    shop.shaft(metalOf, [u, y, postZ - 0.024], 0.003, 0.024, 'z');
    shop.block(metalOf, [u, y, postZ - 0.026], [keyW, keyH, 0.005]);
  }
  // String tree retainer on treble side
  shop.rod(metalOf, [x - L * 0.38, y + H / 2, W * 0.05], 0.004, 0.006, 'y');
  shop.box(p.of, [x - L / 2 - .003, y + 0.006, -W * 0.15], [L + .010, .036, W + .036]);
}

// Draw one or more strings belonging to a single course (1 = single, 2 = paired octave/unison, 3 = triple dulcimer).
// Grouped into one breakable solid per course!
export function drawCourse(shop, { of, diameter, points, channel, count = 1, spacing = 0.003, octaveDiameter = null }) {
  const corners = [];
  const motion = { channel, move: [0, 0.06, 0] };
  for (let k = 0; k < count; k++) {
    const dz = count === 1 ? 0 : (k - (count - 1) / 2) * spacing;
    const d = k === 1 && octaveDiameter ? octaveDiameter : diameter;
    const r = d / 2;
    const line = points.map(([x, y, z]) => [x, y, z + dz]);
    shop.add(of, [0, 0, 0], { line: line.map(point), radius: cm(Math.max(0.00025, r)) }, motion);
    const len = line.slice(1).reduce((s, b, i) => s + dist3(line[i], b), 0);
    shop.weigh(of, Math.PI * r * r * len);
    for (const pt of line) corners.push([pt[0], pt[1] - r, pt[2] - r], [pt[0], pt[1] + r, pt[2] + r]);
  }
  shop.bounds(of, corners, 0.001);
}

// Blue studio plucking player: a mounted guide + blue pivoted arm & contoured plectrum/finger that sweeps the strings!
export function bluePickPlayer(shop, pick, { channel, x, yStrings, zSpan = 0.055, style = 'pick', mountOf = 'brass' }) {
  // Pivot arm positioned just behind the bass string (-z), sweeping across the strings (+z) when played.
  const pivotZ = -(zSpan * 0.65 + 0.025);
  if (shop.fingerTravel && style === 'finger') {
    const height = yStrings + .034, r = pick.width * .32;
    const end = zSpan / 2;
    shop.shaft(mountOf,[x,yStrings-.012,pivotZ],.004,.044);
    shop.block(mountOf,[x,height,(end+pivotZ)/2],[.005,.004,end-pivotZ]);
    // The leather extends by the downward stroke, keeping its top on the rail.
    const length = pick.height - .002;
    shop.shaft(pick.of,[x,height-pick.height,0],r,length,'y',
      {vector:channel+1,channel:channel+2,scale:[0,-1/cm(length),0]});
    shop.bounds(pick.of,[[x-.005,yStrings-.012,pivotZ],[x+.005,height,end]],r);
    return;
  }
  const armLen = Math.abs(pivotZ) + zSpan * 0.15;
  const pivotY = yStrings + 0.032;
  const pivot = [x, pivotY, pivotZ];
  const sweep = style === 'finger' ? 0.34 : 0.42;
  const motion = { channel, pivot: point(pivot), roll: -sweep };

  // Compact studio actuator post/collar (fixed to player piece, neutral metal)
  shop.rod(mountOf, [x, Math.max(0.002, yStrings - 0.012), pivotZ], 0.006, 0.046, 'y');
  // Blue moving hinge hub
  shop.rod('rubber', [x - 0.007, pivotY, pivotZ], 0.0075, 0.014, 'x', motion, 'blue');
  // Blue articulated plucking arm reaching over the strings
  shop.add('rubber', [x, pivotY, pivotZ + armLen / 2], { size: point([0.007, 0.007, armLen]) }, motion, 'blue');
  shop.weigh('rubber', 0.007 * 0.007 * armLen);

  // Contoured blue plectrum/finger tip hanging down to meet the strings!
  const tipZ = pivotZ + armLen;
  const tipH = pick.height;
  const tipW = pick.width;
  const tipY = yStrings + tipH * 0.35;
  if (style === 'risha') {
    // Long curved oud quill plectrum
    shop.add(pick.of, [x, tipY + 0.008, tipZ], { size: point([tipW * 0.5, tipH * 1.4, pick.wall * 2.2]) }, motion, 'blue');
  } else if (style === 'finger') {
    // Rounded finger/thumb striker tip
    shop.rod(pick.of, [x, yStrings + 0.002, tipZ], tipW * 0.42, tipH * 0.85, 'y', motion, 'blue');
  } else {
    // Classic tapered teardrop plectrum (wider top, pointed tip at string!)
    shop.add(pick.of, [x, tipY + tipH * 0.25, tipZ], { size: point([tipW, tipH * 0.52, Math.max(0.0018, pick.wall * 1.6)]) }, motion, 'blue');
    shop.add(pick.of, [x, yStrings + tipH * 0.16, tipZ], { size: point([tipW * 0.55, tipH * 0.34, Math.max(0.0015, pick.wall * 1.4)]) }, motion, 'blue');
  }
  shop.weigh(pick.of, tipW * tipH * pick.wall);

  shop.bounds(pick.of, [
    [x - tipW, Math.max(0.002, yStrings - 0.012), pivotZ - 0.01],
    [x + tipW, pivotY + 0.012, tipZ + 0.015],
  ], 0);
}

// Helper for computing string spacing across nut/bridge/tail
export function stringZ(anchor, slot, count, spread = 0.78) {
  return anchor.z + anchor.depth * spread * (0.5 - slot / Math.max(1, count - 1));
}

// In a lap mount the quarter roll puts negative z at the upper edge.
export function lapStringZ(anchor, slot, count, spread = .78) {
  return stringZ(anchor,slot,count,-spread);
}

// Acoustic bridge with wings, angled bone saddle, and tie-block or pins.
export function acousticBridge(shop, bridge, dx, surface, { style = 'tie', pins = 6, saddleOf = 'bone', pinOf = 'ivorySubstitute' } = {}) {
  const topY = bridge.y + bridge.height / 2;
  const footY = surface ? surface(bridge.x) : bridge.y - bridge.height / 2;
  const h = Math.max(0.006, topY - footY);
  const bx = dx + bridge.x;
  const W = bridge.width, D = bridge.depth;
  const corners = [];

  // Main wings
  const wingH = h * 0.55;
  shop.block(bridge.of, [bx, footY + wingH / 2, bridge.z], [W, wingH, D]);
  // Center raised tie-block or belly
  shop.block(bridge.of, [bx + W * 0.08, footY + h * 0.44, bridge.z], [W * 0.72, h * 0.88, D * 0.58]);
  // Bone saddle ridge where strings break
  shop.block(saddleOf, [bx - W * 0.14, topY - 0.001, bridge.z], [0.0032, 0.005, D * 0.52]);

  if (style === 'pins') {
    for (let i = 0; i < pins; i++) {
      const z = bridge.z + D * 0.44 * (i / Math.max(1, pins - 1) - 0.5);
      const stagger = (i % 2) * 0.004;
      shop.rod(pinOf, [bx + W * 0.18 + stagger, footY + h * 0.88, z], 0.0022, 0.004, 'y');
    }
  } else if (style === 'tie') {
    // Ivory-substitute tie-block trim strip
    shop.block(pinOf, [bx + W * 0.38, footY + h * 0.86, bridge.z], [0.0025, 0.002, D * 0.56]);
  }
  corners.push([bx - W / 2, Math.max(0, footY), bridge.z - D / 2], [bx + W / 2, topY + 0.003, bridge.z + D / 2]);
  shop.bounds(bridge.of, corners, 0);
}

// Electric guitar / finger bass metal bridge with individual adjustable saddles.
export function metalBridge(shop, bridge, dx, surface, { saddles = 6, metalOf = 'chrome', saddleOf = 'brass' } = {}) {
  const topY = bridge.y + bridge.height / 2;
  const footY = surface ? surface(bridge.x) : bridge.y - bridge.height / 2;
  const h = Math.max(0.008, topY - footY);
  const bx = dx + bridge.x;
  const W = bridge.width, D = bridge.depth;
  // Base plate + rear lip
  shop.block(metalOf, [bx + W * 0.15, footY + 0.0025, bridge.z], [W * 1.4, 0.005, D]);
  shop.block(metalOf, [bx + W * 0.8, footY + h * 0.5, bridge.z], [0.004, h, D]);
  // Individual saddles slightly staggered for intonation
  for (let i = 0; i < saddles; i++) {
    const z = bridge.z + D * 0.74 * (i / Math.max(1, saddles - 1) - 0.5);
    const stag = (saddles - 1 - i) * 0.0012;
    shop.block(saddleOf, [bx - stag, topY - 0.003, z], [0.010, 0.007, (D * 0.72) / saddles * 0.78]);
    shop.rod(metalOf, [bx + 0.004, topY - 0.003, z], 0.0015, W * 0.75, 'x');
  }
  shop.box(metalOf, [bx + W * 0.15, (footY + topY) / 2, bridge.z], [W * 1.5, h + 0.003, D]);
}

export function pluckedSupport(shop,parts,g) {
  if (parts.spike) return;
  const body = shop.boxes[0], [x,y,z] = body.at.map(v=>v/100);
  const [w,h,d] = body.size.map(v=>v/100);
  if (parts.pot) shop.hold('lap',{tip:0,seat:[x,y,parts.pot.radius+g.all('hoop')[0].wall],width:h,height:.62});
  else if (parts.gourd) shop.hold('knee',{seat:[shop.draw[0].at[0]/100,0,0],height:.5,span:.08,width:.09});
  else if (parts.top && g.all('mallet').length) shop.hold('stand',{height:.68,span:w,width:d});
  else if (parts.top && parts.neck)
    shop.hold('lap',{grip:[x,y,z],height:.76,width:h,seat:[x,y,d/2]});
}
