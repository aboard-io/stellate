import { fitted } from '../../tools/instruments/core.mjs';
import { span } from '../../parts/bridge/part.mjs';
import { courses, measure as gauge, stringFrame } from '../../parts/string/part.mjs';
import { plateMeasure, bridgeMeasure, plateResponse, bridgeCoupling, decayRatio, strikeControls, coursePitch, averageLoss } from '../../parts/plucked/acoustics.mjs';
import { hollowSoundbox, rosette, taperedNeck, fingerboard, nutBlock, symmetricHeadstock, acousticBridge, drawCourse, bluePickPlayer, lapStringZ } from '../../parts/plucked/shapes.mjs';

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
  const [rib] = g.all('rib');
  const [hole] = g.all('soundhole');
  const [head] = g.all('headstock');
  const [player] = g.all('pick');
  const top = parts[rib.after];
  const back = plates.find(p => p !== top);
  const { neck, board, nut, bridge, tail } = parts;
  const strings = courses(g);
  const ref = fit.data;

  const left = nut.x - head.length;
  const dx = -(top.length / 2 + left) / 2;

  // Solid 0 (stays): jumbo hollow spruce/rosewood soundbox with ivory-substitute binding
  const { rim, surface } = hollowSoundbox(shop, { top, back, rib, hole, dx, binding: 'ivorySubstitute' });

  // Breakaway 1: inlaid multi-ring rosette
  rosette(shop, hole, top, rim, dx);

  // Breakaway 2: teardrop tortoiseshell pickguard below the soundhole (+z)
  const pgY = surface(-0.04) + 0.0012;
  const pgCorners = [];
  for (const [x0, x1, z0, z1] of [[-0.125, -0.055, 0.052, 0.105], [-0.055, 0.025, 0.042, 0.132], [0.025, 0.065, 0.058, 0.118]]) {
    shop.block('celluloid', [dx + (x0 + x1) / 2, pgY, (z0 + z1) / 2], [x1 - x0, 0.0016, z1 - z0]);
    pgCorners.push([dx + x0, pgY - 0.001, z0], [dx + x1, pgY + 0.002, z1]);
  }
  shop.bounds('celluloid', pgCorners, 0.001);

  // Breakaway 3: reinforced wider maple neck for 12-string tension
  taperedNeck(shop, {
    of: neck.of, dx, xNut: nut.x, xBody: -top.length / 2, yTop: rim,
    wNut: nut.depth, wBody: board.depth, thickNut: 0.022, thickBody: 0.026, heelDepth: 0.082,
  });

  // Breakaway 4: 20-fret rosewood fingerboard with inlays
  const scale = span(strings[0], parts);
  fingerboard(shop, {
    of: board.of, dx, xNut: nut.x, xEnd: nut.x + board.width, yBottom: rim,
    thick: board.height, wNut: nut.depth, wEnd: board.depth,
    scale, fretCount: 20, inlays: [3, 5, 7, 9, 12, 15, 17],
  });

  // Breakaway 5: bone nut
  nutBlock(shop, nut, dx);

  // Breakaway 6: extended 6+6 headstock (12 chrome tuning machines!)
  symmetricHeadstock(shop, head, nut, dx, { perSide: 6, metalOf: 'chrome', buttonOf: 'chrome' });

  // Breakaway 7: 12-pin acoustic belly bridge with staggered pins
  acousticBridge(shop, bridge, dx, surface, { style: 'pins', pins: 12, saddleOf: 'bone' });

  // Breakaway 8..13: 6 paired courses = 12 strings (bass 4 courses have thinner octave partner)
  const octaveGauges = [0.00066, 0.00046, 0.00036, 0.00025, 0.00036, 0.00025];
  const voices = strings.map((s, i) => {
    const ends = [nut, bridge, tail];
    const pts = ends.map(a => [dx + a.x, a.y + a.height / 2, lapStringZ(a, i, strings.length, a === bridge ? 0.36 : 0.78)]);
    drawCourse(shop, {
      of: s.of, diameter: s.diameter, points: pts, channel: i,
      count: 2, spacing: 0.0028, octaveDiameter: octaveGauges[i],
    });
    const ratio = coursePitch(s, span(s, parts), ref.strings[i]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: i, ratio };
  });

  // Breakaway 14: blue pivoted plectrum sweeping across the 6 paired courses
  const pluckX = dx + bridge.x - player.at * scale;
  bluePickPlayer(shop, player, {
    channel: strings.length, x: pluckX, yStrings: bridge.y + bridge.height / 2,
    zSpan: 0.064, style: 'pick', mountOf: 'chrome',
  });

  const snap = plateResponse(plates, ref.plates) * bridgeCoupling(bridge, ref.bridge);
  const damp = decayRatio(strings[0].of, ref.strings[0].of, top.of, ref.bodyOf) *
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
