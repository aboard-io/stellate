import { fitted } from '../../tools/instruments/core.mjs';
import { span } from '../../parts/bridge/part.mjs';
import { courses, measure as gauge, stringFrame } from '../../parts/string/part.mjs';
import { plateMeasure, bridgeMeasure, plateResponse, bridgeCoupling, decayRatio, strikeControls, coursePitch, averageLoss } from '../../parts/plucked/acoustics.mjs';
import { hollowSoundbox, taperedNeck, fingerboard, nutBlock, symmetricHeadstock, drawCourse, bluePickPlayer, lapStringZ } from '../../parts/plucked/shapes.mjs';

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

  // Solid 0 (stays): carved arched teardrop spruce/maple mandolin box with f-holes & ivory-substitute binding
  const { rim, surface } = hollowSoundbox(shop, { top, back, rib, hole, dx, binding: 'ivorySubstitute' });

  // Breakaway 1: elevated tortoiseshell pickguard hovering over treble bout (+z)
  const pgY = surface(0.01) + 0.008;
  shop.block('celluloid', [dx - 0.010, pgY, 0.068], [0.150, 0.0022, 0.056]);
  shop.block('ivorySubstitute', [dx - 0.010, pgY, 0.096], [0.150, 0.0024, 0.002]);
  shop.shaft('brass', [dx + 0.030, rim + 0.002, 0.092], 0.002, pgY - rim - 0.002, 'y');
  shop.bounds('celluloid', [
    [dx - 0.088, rim, 0.038],
    [dx + 0.068, pgY + 0.003, 0.100],
  ], 0);

  // Breakaway 2: tapered maple neck
  taperedNeck(shop, {
    of: neck.of, dx, xNut: nut.x, xBody: -top.length / 2 + 0.015, yTop: rim + 0.015,
    wNut: nut.depth, wBody: board.depth, thickNut: 0.018, thickBody: 0.022, heelDepth: 0.044,
  });

  // Breakaway 3: 20-fret cantilevered ebony fingerboard with markers
  const scale = span(strings[0], parts);
  fingerboard(shop, {
    of: board.of, dx, xNut: nut.x, xEnd: nut.x + board.width, yBottom: rim + 0.016,
    thick: board.height, wNut: nut.depth, wEnd: board.depth,
    scale, fretCount: 20, inlays: [5, 7, 10, 12, 15],
  });

  // Breakaway 4: bone nut
  nutBlock(shop, nut, dx);

  // Breakaway 5: 4+4 open-gear mandolin headstock with 8 brass tuners
  symmetricHeadstock(shop, head, nut, dx, { perSide: 4, metalOf: 'brass', buttonOf: 'ivorySubstitute' });

  // Breakaway 6: floating two-piece ebony mandolin bridge with twin brass thumbwheels
  const bx = dx + bridge.x;
  const footY = surface(bridge.x);
  const topY = bridge.y + bridge.height / 2;
  const bh = Math.max(0.010, topY - footY);
  shop.block(bridge.of, [bx, footY + bh * 0.22, 0], [bridge.width, bh * 0.44, bridge.depth]);
  shop.block(bridge.of, [bx, topY - bh * 0.24, 0], [bridge.width * 0.72, bh * 0.44, bridge.depth * 0.76]);
  for (const s of [-1, 1]) {
    shop.rod('brass', [bx, footY + bh * 0.42, s * bridge.depth * 0.30], 0.005, 0.003, 'y');
  }
  shop.box(bridge.of, [bx, footY + bh / 2, 0], [bridge.width, bh, bridge.depth]);

  // Breakaway 7: engraved brass tailpiece at tail end
  const tx = dx + tail.x;
  const tFoot = surface(Math.min(top.length / 2 - 0.005, tail.x));
  shop.block('brass', [tx, tFoot + 0.008, 0], [tail.width, 0.008, tail.depth]);
  shop.block('brass', [dx + top.length / 2 + 0.003, rim - 0.008, 0], [0.005, 0.026, tail.depth * 0.6]);
  shop.bounds('brass', [
    [tx - tail.width / 2, Math.max(0, rim - 0.022), -tail.depth / 2],
    [dx + top.length / 2 + 0.006, tFoot + 0.014, tail.depth / 2],
  ], 0);

  // Breakaway 8..11: four doubled unison courses (8 strings total!)
  const voices = strings.map((s, i) => {
    const ends = [nut, bridge, tail];
    const pts = ends.map(a => [dx + a.x, a.y + a.height / 2, lapStringZ(a, i, strings.length, a === bridge ? 0.44 : 0.76)]);
    drawCourse(shop, { of: s.of, diameter: s.diameter, points: pts, channel: i, count: 2, spacing: 0.0024 });
    const ratio = coursePitch(s, span(s, parts), ref.strings[i]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: i, ratio };
  });

  // Breakaway 12: blue pivoted mandolin pick sweeping across the 4 paired courses
  const pluckX = dx + bridge.x - player.at * scale;
  bluePickPlayer(shop, player, {
    channel: voices.length, x: pluckX, yStrings: bridge.y + bridge.height / 2,
    zSpan: 0.044, style: 'pick', mountOf: 'brass',
  });

  const snap = plateResponse(plates, ref.plates) * bridgeCoupling(bridge, ref.bridge);
  const damp = decayRatio(strings[0].of, ref.strings[0].of, top.of, ref.bodyOf) *
    ((ref.stringLoss / averageLoss(strings)) ** 0.06);
  const controls = { ...strikeControls(player, ref), snap, damp };
  for (const v of voices) v.controls = controls;

  return fitted(
    fit.type, fit.model,
    { notes: voices.map(v => v.note), gauges: strings.map(s => s.diameter) },
    [[dx + hole.x, rim + top.rise, 0]],
    voices,
    (note, force) => stringFrame(voices, note, force),
  );
}
