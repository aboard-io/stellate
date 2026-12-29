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

  // Solid 0 (stays): contoured solid body with long upper cutaway horn for 34-inch neck balance
  const horn = {
    pts: [
      [-0.165, -0.098], [-0.215, -0.125], [-0.275, -0.124], [-0.320, -0.104],
    ],
    r: 0.018,
  };
  const { rim, surface } = contouredSolidBody(shop, { top, dx, horn });

  // Breakaway 1: tortoiseshell pickguard + volume/tone chrome knobs + output jack
  const pgY = rim + top.rise + 0.0015;
  const pgCorners = [];
  for (const [x0, x1, z0, z1] of [[-0.16, 0.04, -0.085, 0.090], [0.04, 0.16, -0.04, 0.130]]) {
    shop.block('celluloid', [dx + (x0 + x1) / 2, pgY, (z0 + z1) / 2], [x1 - x0, 0.0028, z1 - z0]);
    pgCorners.push([dx + x0, pgY - 0.002, z0], [dx + x1, pgY + 0.018, z1]);
  }
  for (const [kx, kz] of [[0.085, 0.092], [0.125, 0.110]]) {
    shop.rod('chrome', [dx + kx, pgY + 0.001, kz], 0.012, 0.016, 'y');
  }
  shop.rod('chrome', [dx + 0.155, pgY + 0.001, 0.118], 0.007, 0.005, 'y');
  shop.bounds('celluloid', pgCorners, 0.002);

  // Breakaway 2: staggered split-coil magnetic bass pickup (bass half forward, treble half aft)
  const py = surface(pickup.x) + 0.006;
  const halfD = pickup.depth * 0.48;
  const stag = 0.014;
  const puCorners = [];
  for (const [sx, sz] of [[pickup.x - stag, -halfD * 0.54], [pickup.x + stag, halfD * 0.54]]) {
    shop.block('blackLacquer', [dx + sx, py, sz], [pickup.width, pickup.height, halfD]);
    for (let k = 0; k < 4; k++) {
      const pz = sz + halfD * 0.68 * (k / 3 - 0.5);
      shop.rod('chrome', [dx + sx, py + pickup.height / 2, pz], 0.0028, 0.0022, 'y');
    }
    puCorners.push([dx + sx - pickup.width / 2, py - pickup.height / 2, sz - halfD / 2],
      [dx + sx + pickup.width / 2, py + pickup.height / 2 + 0.003, sz + halfD / 2]);
  }
  shop.bounds('iron', puCorners, 0);

  // Breakaway 3: long tapered maple bass neck
  taperedNeck(shop, {
    of: neck.of, dx, xNut: nut.x, xBody: -0.200, yTop: rim,
    wNut: nut.depth, wBody: board.depth, thickNut: 0.022, thickBody: 0.025, heelDepth: 0.034,
  });

  // Breakaway 4: rosewood 20-fret bass fingerboard
  const scale = span(strings[0], parts);
  fingerboard(shop, {
    of: board.of, dx, xNut: nut.x, xEnd: nut.x + board.width, yBottom: rim,
    thick: board.height, wNut: nut.depth, wEnd: board.depth,
    scale, fretCount: 20, inlays: [3, 5, 7, 9, 12, 15, 17, 19],
  });

  // Breakaway 5: bone nut
  nutBlock(shop, nut, dx);

  // Breakaway 6: large 4-in-line bass headstock with clover-leaf tuners
  inlineHeadstock(shop, head, nut, dx, { count: 4, metalOf: 'chrome', clover: true });

  // Breakaway 7: heavy 4-saddle chrome bass bridge
  metalBridge(shop, bridge, dx, surface, { saddles: 4, metalOf: 'chrome', saddleOf: 'chrome' });

  // Breakaway 8..11: four heavy roundwound bass strings
  const voices = strings.map((s, i) => {
    const ends = [nut, bridge, tail];
    const pts = ends.map(a => [dx + a.x, a.y + a.height / 2, lapStringZ(a, i, strings.length, a === nut ? 0.78 : 0.74)]);
    drawCourse(shop, { of: s.of, diameter: s.diameter, points: pts, channel: i });
    const ratio = coursePitch(s, span(s, parts), ref.strings[i]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: i, ratio };
  });

  // Breakaway 12: blue finger-plucking player over the split pickup
  const pluckX = dx + bridge.x - player.at * scale;
  bluePickPlayer(shop, player, {
    channel: strings.length, x: pluckX, yStrings: bridge.y + bridge.height / 2,
    zSpan: 0.060, style: 'finger', mountOf: 'chrome',
  });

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
