import { fitted, point } from '../../tools/instruments/core.mjs';
import { span } from '../../parts/bridge/part.mjs';
import { courses, measure as gauge, stringFrame } from '../../parts/string/part.mjs';
import { openingOf } from '../../parts/soundhole/part.mjs';
import { plateMeasure, bridgeMeasure, plateResponse, bridgeCoupling, decayRatio, strikeControls, coursePitch, averageLoss } from '../../parts/plucked/acoustics.mjs';
import { archRows, halfWidthAt, taperedNeck, fingerboard, nutBlock, drawCourse, bluePickPlayer, lapStringZ } from '../../parts/plucked/shapes.mjs';

export const optional = ['seat'];

export function reference(g, parts) {
  const [player] = g.all('pick');
  const strings = courses(g);
  const plates = g.all('plate');
  return {
    player: player.of,
    at: player.at,
    bridge: bridgeMeasure(parts[strings[0].over]),
    plates: plates.map(plateMeasure),
    strings: strings.map(p => gauge(p, parts)),
    stringLoss: averageLoss(strings),
    bodyOf: plates[0].of,
  };
}

export function compile(parts, fit, g, shop) {
  const plates = g.all('plate');
  const [hole] = g.all('soundhole');
  const [head] = g.all('headstock');
  const [player] = g.all('pick');
  const top = plates[0], back = plates[1];
  const { neck, board, nut, bridge, tail } = parts;
  const strings = courses(g);
  const ref = fit.data;

  // Bent-back pegbox extends horizontally only ~0.075 m behind nut because it angles ~68 deg downward.
  const left = nut.x - 0.095;
  const dx = -(top.length / 2 + left) / 2;

  // Solid 0 (stays): deep pear-shaped multi-stave oud bowl resting cleanly on y = 0 + flat spruce wajh soundboard
  const rim = back.rise + 0.004;
  shop.hold('lap',{grip:[dx,rim/2,0],height:.76,width:rim+top.rise,
    outline:archRows(top).map(([x,w])=>[dx+x/100,w/100])});
  const cut = openingOf(hole);
  const topRows = archRows(top, cut);
  const backRows = archRows({ ...back, outline: top.outline });
  shop.add(top.of, [dx, rim, 0], { arch: topRows, side: 1 });
  shop.add(back.of, [dx, rim - 0.004, 0], { arch: backRows, side: -1 });
  // Dark interior cavity visible through the pierced central rosette
  shop.add('blackLacquer', [dx, rim - 0.045, 0], {
    arch: archRows({ ...top, rise: 0.01 }), side: 1,
  });

  // Contrasting light maple decorative stave ribs arcing along the deep pear bowl!
  for (const frac of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) {
    const stavePts = Array.from({ length: 17 }, (_, i) => {
      const t = i / 16;
      const x = (t - 0.5) * top.length;
      const hw = halfWidthAt(top, x);
      const z = frac * hw;
      const y = (rim - 0.004) - back.rise * Math.sin(Math.PI * t) * (1 - frac * frac);
      return [dx + x, Math.max(0.001, y), z];
    });
    shop.add('maple', [0, 0, 0], { line: stavePts.map(point), radius: 0.18 });
  }
  // Edge binding around the pear soundboard rim
  const edge = archRows(top);
  for (const side of [-1, 1]) {
    const bLine = edge.map(([x, w]) => [dx * 100 + x, rim * 100, side * w]);
    shop.add('rosewood', [0, 0, 0], { line: bLine, radius: 0.18, depth: 0.35 });
  }
  // Realistic lightweight oud bowl & spruce top mass
  const areaFactor = top.outline.reduce((s, v) => s + v, 0) / top.outline.length;
  shop.weigh(top.of, (top.length * top.width * areaFactor - cut.area) * top.wall);
  shop.weigh(back.of, top.length * top.width * areaFactor * 1.45 * back.wall);
  shop.box(back.of, [dx, (rim + top.rise) / 2, 0], [top.length, rim + top.rise, top.width]);

  // Breakaway 1: three pierced soundboard rosettes (large central + 2 smaller upper side rosettes) + dark raqma pickguard!
  const decCorners = [];
  const drawRosette = (cx, cz, r, lattice) => {
    // Outer decorative rings
    for (const [dr, of] of [[0.002, 'rosewood'], [0.0055, 'ivorySubstitute']]) {
      const ring = Array.from({ length: 33 }, (_, i) => {
        const a = i * Math.PI / 16;
        return [dx + cx + (r + dr) * Math.cos(a), rim + 0.0015, cz + (r + dr) * Math.sin(a)];
      });
      shop.add(of, [0, 0, 0], { line: ring.map(point), radius: 0.13 });
    }
    if (lattice) {
      // Dark interior disc for upper side rosettes
      shop.rod('blackLacquer', [dx + cx, rim + 0.0005, cz], r, 0.0008, 'y');
    }
    // Pierced geometric wooden lattice bars (shamsiyya)
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 4;
      const bar = [
        [dx + cx - r * Math.cos(a), rim + 0.0016, cz - r * Math.sin(a)],
        [dx + cx + r * Math.cos(a), rim + 0.0016, cz + r * Math.sin(a)],
      ];
      shop.add('maple', [0, 0, 0], { line: bar.map(point), radius: 0.11 });
    }
    decCorners.push([dx + cx - r - 0.006, rim, cz - r - 0.006], [dx + cx + r + 0.006, rim + 0.004, cz + r + 0.006]);
  };
  drawRosette(hole.x, 0, hole.length / 2, false);
  drawRosette(-0.135, -0.064, 0.022, true);
  drawRosette(-0.135, 0.064, 0.022, true);
  // Traditional dark rosewood pickguard (raqma) between central rosette and bridge
  shop.block('rosewood', [dx + 0.048, rim + 0.0016, 0], [0.062, 0.0016, 0.125]);
  decCorners.push([dx + 0.015, rim, -0.065], [dx + 0.080, rim + 0.004, 0.065]);
  shop.bounds('rosewood', decCorners, 0);

  // Breakaway 2: short traditional walnut oud neck
  taperedNeck(shop, {
    of: neck.of, dx, xNut: nut.x, xBody: -top.length / 2 + 0.010, yTop: rim,
    wNut: nut.depth, wBody: board.depth, thickNut: 0.020, thickBody: 0.025, heelDepth: 0.055,
  });

  // Breakaway 3: smooth FRETLESS ebony fingerboard (fretCount: 0!)
  const scale = span(strings[0], parts);
  fingerboard(shop, {
    of: board.of, dx, xNut: nut.x, xEnd: nut.x + board.width, yBottom: rim,
    thick: board.height, wNut: nut.depth, wEnd: board.depth,
    scale, fretCount: 0, inlays: [],
  });

  // Breakaway 4: bone nut
  nutBlock(shop, nut, dx);

  // Breakaway 5: sharply bent-back pegbox (banjak) with 11 lateral ebony friction pegs (6 + 5)!
  const pegCorners = [];
  const nx = dx + nut.x, ny = rim - 0.004;
  const bendAngle = 1.15; // ~66 degrees downward behind the nut!
  const L = head.length;
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs;
    const bx = nx - L * t * Math.cos(bendAngle);
    const by = Math.max(0.018, ny - L * t * Math.sin(bendAngle));
    // Two parallel pegbox cheeks forming an open slot
    for (const s of [-1, 1]) {
      shop.block(head.of, [bx, by, s * 0.021], [0.022, 0.028, 0.009]);
    }
    pegCorners.push([bx - 0.011, by - 0.014, -0.030], [bx + 0.014, by + 0.016, 0.030]);
  }
  // End cap of pegbox
  const endX = nx - L * Math.cos(bendAngle);
  const endY = Math.max(0.018, ny - L * Math.sin(bendAngle));
  shop.block(head.of, [endX, endY, 0], [0.016, 0.024, 0.050]);
  // 11 turned lateral ebony friction pegs (6 on -z side, 5 on +z side)
  for (let i = 0; i < 11; i++) {
    const side = i < 6 ? -1 : 1;
    const idx = side < 0 ? i : i - 6;
    const frac = 0.14 + (idx / 5) * 0.72;
    const px = nx - L * frac * Math.cos(bendAngle);
    const py = Math.max(0.020, ny - L * frac * Math.sin(bendAngle));
    const pegLen = 0.058;
    const zStart = side > 0 ? 0.016 : -0.016 - pegLen;
    shop.shaft('ebony', [px, py, zStart], 0.0038, pegLen, 'z');
    shop.block('ebony', [px, py, side > 0 ? 0.016 + pegLen : -0.016 - pegLen], [0.008, 0.016, 0.010]);
    pegCorners.push([px - 0.004, py - 0.010, side < 0 ? -0.079 : 0], [px + 0.008, py + 0.010, side > 0 ? 0.079 : 0]);
  }
  pegCorners.push([endX-.008,endY-.012,-.025],[endX+.008,endY+.012,.025]);
  shop.bounds(head.of, pegCorners, 0);

  // Breakaway 6: slender rosewood tie-bridge (faras) glued flat on the spruce soundboard
  const bx = dx + bridge.x;
  shop.block(bridge.of, [bx, rim + bridge.height / 2, 0], [bridge.width, bridge.height, bridge.depth]);
  shop.block('ivorySubstitute', [bx, rim + bridge.height + 0.0006, 0], [0.003, 0.0014, bridge.depth * 0.96]);
  shop.box(bridge.of, [bx, rim + bridge.height / 2, 0], [bridge.width, bridge.height + 0.002, bridge.depth]);

  // Breakaway 7..12: 6 courses = 11 strings (1 single low C2 bass + 5 doubled unison courses!)
  const voices = strings.map((s, i) => {
    const ends = [nut, bridge, tail];
    const pts = ends.map(a => [dx + a.x, a.y + a.height / 2, lapStringZ(a, i, strings.length, a === bridge ? 0.56 : 0.78)]);
    drawCourse(shop, {
      of: s.of, diameter: s.diameter, points: pts, channel: i,
      count: i === 0 ? 1 : 2, spacing: 0.0026,
    });
    const ratio = coursePitch(s, span(s, parts), ref.strings[i]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: i, ratio };
  });

  // Breakaway 13: blue articulated quill/risha player sweeping over the raqma pickguard
  const pluckX = dx + bridge.x - player.at * scale;
  bluePickPlayer(shop, player, {
    channel: voices.length, x: pluckX, yStrings: bridge.y + bridge.height / 2,
    zSpan: 0.068, style: 'risha', mountOf: 'rosewood',
  });

  const snap = plateResponse(plates, ref.plates) * bridgeCoupling(bridge, ref.bridge);
  const damp = decayRatio(strings[3].of, ref.strings[3].of, top.of, ref.bodyOf) *
    ((ref.stringLoss / averageLoss(strings)) ** 0.06);
  const controls = { ...strikeControls(player, ref), snap, damp };
  for (const v of voices) v.controls = controls;

  return fitted(
    fit.type, fit.model,
    { notes: voices.map(v => v.note), gauges: strings.map(s => s.diameter) },
    [[dx + hole.x, rim, 0]],
    voices,
    (note, force) => stringFrame(voices, note, force),
  );
}
