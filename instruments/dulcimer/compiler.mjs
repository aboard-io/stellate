import { fitted, cm, point, material } from '../../tools/instruments/core.mjs';
import { courses } from '../../parts/string/part.mjs';
import { plateMeasure, bridgeMeasure, plateResponse, bridgeCoupling, decayRatio, coursePitch, averageLoss } from '../../parts/plucked/acoustics.mjs';
import { archRows, drawCourse } from '../../parts/plucked/shapes.mjs';

// Compute half-span along x at front-to-back coordinate z in [-depth/2, +depth/2].
// Wide bass rail at +z (width), narrow treble rail at -z (0.45 * width).
function trapezoidHalfX(top, z) {
  const t = Math.max(0, Math.min(1, z / top.length + 0.5));
  const lo = top.outline[0], hi = top.outline.at(-1);
  return (lo + (hi - lo) * t) * top.width / 2;
}

// Speaking length of course i (from bass c0 at +z wide side to treble c11 at -z narrow side).
function courseSpan(s, i, count, top, parts) {
  const z = (0.5 - i / Math.max(1, count - 1)) * (top.length * 0.78);
  const hx = trapezoidHalfX(top, z) - 0.045;
  const bridge = parts[s.over];
  if (s.over === 'bass') {
    // Bass courses span from left hitch rail (-hx) across to the bass bridge (+x)
    return Math.max(0.15, Math.min(hx, bridge.x) - (-hx));
  }
  // Treble courses cross the central treble bridge: speaking span is from bridge to right pinblock (+hx)
  return Math.max(0.15, hx - bridge.x);
}

export function reference(g, parts) {
  const mallets = g.all('mallet');
  const strings = courses(g);
  const plates = g.all('plate');
  const [top] = plates;
  return {
    mallet: mallets[0].of,
    bridge: bridgeMeasure(parts.treble),
    plates: plates.map(plateMeasure),
    strings: strings.map((s, i) => ({
      of: s.of,
      diameter: s.diameter,
      length: courseSpan(s, i, strings.length, top, parts),
    })),
    stringLoss: averageLoss(strings),
    bodyOf: top.of,
  };
}

export function compile(parts, fit, g, shop) {
  const plates = g.all('plate');
  const [rib] = g.all('rib');
  const mallets = g.all('mallet');
  const top = parts[rib.after];
  const back = plates.find(p => p !== top);
  const { treble, bass } = parts;
  const strings = courses(g);
  const ref = fit.data;

  // Lift trapezoidal soundbox onto four walnut tabletop studio feet resting cleanly on y = 0.
  const footH = 0.042;
  const base = footH + (back.rise ?? 0);
  const rim = base + rib.height;
  const turn = Math.PI / 2;

  // Solid 0 (stays): trapezoidal hollow spruce/walnut soundbox + slanted pinblocks + studio feet + tuning pins!
  const edge = archRows(top);
  // Slanted left & right side walls + front & rear rails
  for (const side of [-1, 1]) {
    const line = edge.map(([x, w]) => [x, cm(base + rib.height / 2), side * w]);
    shop.add(rib.of, [0, 0, 0], { line, radius: cm(rib.wall / 2), depth: cm(rib.height), turn });
    shop.weigh(rib.of, top.length * rib.height * rib.wall * 1.15);
  }
  // Wide front bass rail (+z) and narrow rear treble rail (-z)
  const frontW = top.width, backW = top.width * top.outline[0];
  shop.block(rib.of, [0, base + rib.height / 2, top.length / 2 - 0.010], [frontW, rib.height, 0.020]);
  shop.block(rib.of, [0, base + rib.height / 2, -top.length / 2 + 0.010], [backW, rib.height, 0.020]);

  // Trapezoidal spruce top & walnut back (rotated +90 deg so wide end is +z, narrow end is -z!)
  shop.add(top.of, [0, rim, 0], { arch: edge, side: 1, turn });
  shop.add(back.of, [0, base, 0], { arch: archRows({ ...back, outline: top.outline }), side: -1, turn });
  const area = 0.5 * (frontW + backW) * top.length;
  shop.weigh(top.of, area * top.wall);
  shop.weigh(back.of, area * back.wall);

  // Heavy internal maple pinblocks & chrome/steel tuning pins along slanted left/right edges!
  for (let i = 0; i < strings.length; i++) {
    const z = (0.5 - i / (strings.length - 1)) * (top.length * 0.78);
    const hx = trapezoidHalfX(top, z) - 0.026;
    for (let k = -1; k <= 1; k++) {
      const pz = z + k * 0.004;
      shop.rod('nickelSilver', [hx, rim, pz], 0.0018, 0.018, 'y');
      shop.rod('nickelSilver', [-hx, rim, pz], 0.0016, 0.014, 'y');
    }
  }
  shop.weigh('maple', 2 * 0.45 * 0.045 * 0.040); // solid maple pinblocks under the rails

  // Four walnut studio feet resting solidly on y = 0
  for (const [fx, fz] of [[-0.36, 0.16], [0.36, 0.16], [-0.18, -0.16], [0.18, -0.16]]) {
    shop.rod('walnut', [fx, 0, fz], 0.018, footH, 'y');
  }
  shop.box(rib.of, [0, (rim + top.rise) / 2, 0], [frontW + .015, rim + top.rise, top.length + .015]);

  // Breakaway 1: twin decorative circular rosettes carved into the spruce soundboard
  const rosCorners = [];
  for (const rx of [-0.175, 0.105]) {
    const rz = 0.045, rr = 0.034;
    shop.rod('blackLacquer', [rx, rim + top.rise + 0.0004, rz], rr, 0.0008, 'y');
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 4;
      const bar = [
        [rx - rr * Math.cos(a), rim + top.rise + 0.0014, rz - rr * Math.sin(a)],
        [rx + rr * Math.cos(a), rim + top.rise + 0.0014, rz + rr * Math.sin(a)],
      ];
      shop.add('maple', [0, 0, 0], { line: bar.map(point), radius: 0.12 });
    }
    const ring = Array.from({ length: 25 }, (_, j) => {
      const a = j * Math.PI / 12;
      return [rx + (rr + 0.003) * Math.cos(a), rim + top.rise + 0.0014, rz + (rr + 0.003) * Math.sin(a)];
    });
    shop.add('rosewood', [0, 0, 0], { line: ring.map(point), radius: 0.16 });
    rosCorners.push([rx - rr - 0.005, rim, rz - rr - 0.005], [rx + rr + 0.005, rim + 0.005, rz + rr + 0.005]);
  }
  shop.bounds('rosewood', rosCorners, 0);

  // Breakaway 2: treble bridge rail (maple chessmen posts + brass rod cap!)
  const bridgeTopY = rim + top.rise + treble.height;
  const drawBridgeRail = (b, z0, z1) => {
    const len = z1 - z0, zMid = (z0 + z1) / 2;
    const h = b.height;
    const footY = rim + top.rise;
    // Lower rail + upper bridge bar + shiny brass string-bearing rod on top
    shop.block(b.of, [b.x, footY + h * 0.45, zMid], [b.width, h * 0.90, len]);
    shop.shaft('brass', [b.x, footY + h - 0.001, z0], 0.0024, len, 'z');
    shop.box(b.of, [b.x, footY + h / 2, zMid], [b.width, h + 0.002, len]);
  };
  drawBridgeRail(treble, -0.175, 0.165);
  // Breakaway 3: bass bridge rail on the right side
  drawBridgeRail(bass, -0.020, 0.178);

  // Breakaway 4..15: 12 multi-string courses (3 strings per course = 36 strings total!)
  const stringY = bridgeTopY + 0.001;
  const pinY = rim + 0.014;
  const strikeTargets = [];
  const voices = strings.map((s, i) => {
    const z = (0.5 - i / (strings.length - 1)) * (top.length * 0.78);
    const hx = trapezoidHalfX(top, z) - 0.032;
    const bridge = parts[s.over];
    const bx = Math.min(hx - 0.03, bridge.x);
    const pts = [
      [-hx, pinY, z],
      [bx, stringY, z],
      [hx, pinY, z],
    ];
    // Draw 3 closely spaced parallel strings per course!
    drawCourse(shop, { of: s.of, diameter: s.diameter, points: pts, channel: i, count: 3, spacing: 0.0028 });
    // Target strike point for the hammer: just beside the active bridge on the speaking side!
    const strikeX = s.over === 'bass' ? bx - 0.045 : bx + 0.045;
    strikeTargets.push({ x: strikeX, y: stringY, z, i });
    const ratio = coursePitch(s, courseSpan(s, i, strings.length, top, parts), ref.strings[i]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: i, ratio };
  });

  // Breakaway 16..17: TWO slender wooden dulcimer hammers (left & right) with BLUE moving heads & striker tips!
  const hoverY = stringY + 0.075;
  mallets.forEach((m, j) => {
    const vector = voices.length + 3 * j;
    const motion = { vector };
    const at = [m.x, hoverY, m.z];
    // Slender curved-style maple handle extending toward the player (+z)
    shop.shaft(m.stick, at, 0.0035, m.length, 'z', motion);
    // Blue moving hammer head & striking blade/collar (clearly visible blue moving player!)
    shop.add(m.of, [m.x, hoverY - 0.006, m.z - 0.004], { size: point([0.012, 0.016, 0.028]) }, motion, 'blue');
    shop.rod('rubber', [m.x, hoverY - 0.012, m.z - 0.006], m.radius * 0.72, 0.006, 'y', motion, 'blue');
    shop.weigh(m.of, 0.012 * 0.016 * 0.028);
    shop.bounds(m.stick, [
      [m.x - 0.014, hoverY - 0.018, m.z - 0.020],
      [m.x + 0.014, hoverY + 0.014, m.z + m.length],
    ], 0);
  });

  // Sound controls: hammer hardness -> pos (brightness), plate & bridge -> snap, material loss -> damp!
  const snap = plateResponse(plates, ref.plates) * bridgeCoupling(treble, ref.bridge);
  const damp = decayRatio(strings[0].of, ref.strings[0].of, top.of, ref.bodyOf) *
    ((ref.stringLoss / averageLoss(strings)) ** 0.06);
  const pos = (material(mallets[0].of).hard / material(ref.mallet).hard) ** 0.2;
  const controls = { pos, snap, damp };
  for (const v of voices) v.controls = controls;

  // Frame: active string vibrates AND alternating left/right blue hammer flies to strike that exact course!
  const frame = (note, force) => {
    const activeIdx = Math.max(0, voices.findLastIndex(v => v.note <= note));
    const target = strikeTargets[activeIdx] || strikeTargets[0];
    const stringCh = voices.map((_, idx) => idx === activeIdx ? force : 0);
    const malletCh = mallets.flatMap((m, j) => {
      if (activeIdx % mallets.length !== j) return [0, 0, 0];
      return [
        cm(target.x - m.x),
        cm(force * (target.y + 0.012 - hoverY)),
        cm(target.z - m.z),
      ];
    });
    return [...stringCh, ...malletCh];
  };

  return fitted(
    fit.type, fit.model,
    { notes: voices.map(v => v.note), gauges: strings.map(s => s.diameter) },
    [[0, rim + top.rise, 0]],
    voices,
    frame,
  );
}
