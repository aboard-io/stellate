import { fitted, material } from '../../tools/instruments/core.mjs';
import { span } from '../../parts/bridge/part.mjs';
import { courses, measure as gauge, stringFrame } from '../../parts/string/part.mjs';
import { bridgeMeasure, bridgeCoupling, decayRatio, strikeControls, coursePitch, averageLoss } from '../../parts/plucked/acoustics.mjs';
import { contouredSolidBody, taperedNeck, fingerboard, nutBlock, inlineHeadstock, metalBridge, drawCourse, bluePickPlayer, lapStringZ } from '../../parts/plucked/shapes.mjs';

export const optional = ['seat'];

export function reference(g, parts) {
  const [player] = g.all('pick');
  const strings = courses(g);
  const [top] = g.all('plate');
  const { bridge, pickup } = parts;
  return {
    player: player.of,
    at: player.at,
    bridge: bridgeMeasure(bridge),
    pickupDist: Math.abs(bridge.x - pickup.x),
    bodyOf: top.of,
    bodyWall: top.wall,
    bodyMass: top.length * top.width * top.wall * material(top.of).density,
    strings: strings.map(p => gauge(p, parts)),
    stringLoss: averageLoss(strings),
  };
}

export function compile(parts, fit, g, shop) {
  const [top] = g.all('plate');
  const [head] = g.all('headstock');
  const [player] = g.all('pick');
  const { neck, board, nut, pickup, bridge, tail } = parts;
  const strings = courses(g);
  const ref = fit.data;

  const left = nut.x - head.length;
  const dx = -(top.length / 2 + left) / 2;

  // Solid 0 (stays): contoured solid walnut body with asymmetric longer upper bass horn
  const horn = {
    pts: [
      [-0.145, -0.095], [-0.185, -0.118], [-0.230, -0.118], [-0.268, -0.102],
    ],
    r: 0.017,
  };
  const { rim, surface } = contouredSolidBody(shop, { top, dx, horn });

  // Breakaway 1: contoured cream pickguard + volume/tone knobs + 5-way blade switch + jack plate
  const pgY = rim + top.rise + 0.0015;
  const pgCorners = [];
  const pgSlices = [
    [-0.08, 0.06, -0.085, 0.085],
    [0.06, 0.14, -0.06, 0.125],
    [-0.14, -0.08, -0.075, 0.075],
  ];
  for (const [x0, x1, z0, z1] of pgSlices) {
    shop.block('ivorySubstitute', [dx + (x0 + x1) / 2, pgY, (z0 + z1) / 2], [x1 - x0, 0.0025, z1 - z0]);
    pgCorners.push([dx + x0, pgY - 0.002, z0], [dx + x1, pgY + 0.016, z1]);
  }
  // 3 control knobs on treble lower bout (+z)
  for (const [kx, kz] of [[0.085, 0.082], [0.118, 0.102], [0.150, 0.114]]) {
    shop.rod('ivorySubstitute', [dx + kx, pgY + 0.001, kz], 0.011, 0.013, 'y');
    shop.rod('chrome', [dx + kx, pgY + 0.013, kz], 0.009, 0.002, 'y');
  }
  // 5-way selector switch blade
  shop.block('blackLacquer', [dx + 0.095, pgY + 0.008, 0.056], [0.022, 0.014, 0.005]);
  // Chrome jack boat on treble lower bout
  shop.block('chrome', [dx + 0.175, pgY + 0.002, 0.082], [0.044, 0.005, 0.018]);
  shop.bounds('ivorySubstitute', pgCorners, 0.002);

  // Breakaway 2: three single-coil magnetic pickups (bridge, middle, neck) with 6 pole pieces each
  const puPositions = [pickup.x, pickup.x - 0.055, pickup.x - 0.110];
  const puCorners = [];
  for (const px of puPositions) {
    const py = surface(px) + 0.006;
    shop.block('blackLacquer', [dx + px, py, 0], [pickup.width, pickup.height, pickup.depth]);
    for (let s = 0; s < 6; s++) {
      const pz = pickup.depth * 0.72 * (s / 5 - 0.5);
      shop.rod('chrome', [dx + px, py + pickup.height / 2, pz], 0.0024, 0.002, 'y');
    }
    puCorners.push([dx + px - pickup.width / 2, py - pickup.height / 2, -pickup.depth / 2],
      [dx + px + pickup.width / 2, py + pickup.height / 2 + 0.002, pickup.depth / 2]);
  }
  shop.bounds('iron', puCorners, 0);

  // Breakaway 3: bolt-on tapered maple neck
  taperedNeck(shop, {
    of: neck.of, dx, xNut: nut.x, xBody: -0.175, yTop: rim,
    wNut: nut.depth, wBody: board.depth, thickNut: 0.020, thickBody: 0.023, heelDepth: 0.032,
  });

  // Breakaway 4: rosewood 22-fret fingerboard with position markers
  const scale = span(strings[0], parts);
  fingerboard(shop, {
    of: board.of, dx, xNut: nut.x, xEnd: nut.x + board.width, yBottom: rim,
    thick: board.height, wNut: nut.depth, wEnd: board.depth,
    scale, fretCount: 22, inlays: [3, 5, 7, 9, 12, 15, 17, 19, 21],
  });

  // Breakaway 5: bone nut
  nutBlock(shop, nut, dx);

  // Breakaway 6: iconic 6-in-line asymmetric headstock
  inlineHeadstock(shop, head, nut, dx, { count: 6, metalOf: 'chrome', clover: false });

  // Breakaway 7: chrome 6-saddle electric bridge
  metalBridge(shop, bridge, dx, surface, { saddles: 6, metalOf: 'chrome', saddleOf: 'brass' });

  // Breakaway 8..13: six steel strings
  const voices = strings.map((s, i) => {
    const ends = [nut, bridge, tail];
    const pts = ends.map(a => [dx + a.x, a.y + a.height / 2, lapStringZ(a, i, strings.length, a === nut ? 0.80 : 0.72)]);
    drawCourse(shop, { of: s.of, diameter: s.diameter, points: pts, channel: i });
    const ratio = coursePitch(s, span(s, parts), ref.strings[i]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: i, ratio };
  });

  // Breakaway 14: blue pivoted teardrop plectrum sweeping across the strings
  const pluckX = dx + bridge.x - player.at * scale;
  bluePickPlayer(shop, player, {
    channel: strings.length, x: pluckX, yStrings: bridge.y + bridge.height / 2,
    zSpan: 0.056, style: 'pick', mountOf: 'chrome',
  });

  // For electric GUITAR models (pickupM > 0), op.snap shifts pickup distance from bridge.
  const pickupDist = Math.abs(bridge.x - pickup.x);
  const snap = (pickupDist / ref.pickupDist) * bridgeCoupling(bridge, ref.bridge);
  const curMass = top.length * top.width * top.wall * material(top.of).density;
  const damp = decayRatio(strings[0].of, ref.strings[0].of, top.of, ref.bodyOf, curMass / ref.bodyMass) *
    ((ref.stringLoss / averageLoss(strings)) ** 0.06);
  const controls = { ...strikeControls(player, ref), snap, damp };
  for (const v of voices) v.controls = controls;

  return fitted(
    fit.type, fit.model,
    { notes: voices.map(v => v.note), gauges: strings.map(s => s.diameter) },
    [[dx + pickup.x, rim + top.rise, 0]],
    voices,
    (note, force) => stringFrame(voices, note, force),
  );
}
