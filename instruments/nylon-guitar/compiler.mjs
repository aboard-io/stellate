import { fitted } from '../../tools/instruments/core.mjs';
import { span } from '../../parts/bridge/part.mjs';
import { courses, measure as gauge, stringFrame } from '../../parts/string/part.mjs';
import { plateMeasure, bridgeMeasure, plateResponse, bridgeCoupling, decayRatio, strikeControls, coursePitch, averageLoss } from '../../parts/plucked/acoustics.mjs';
import { hollowSoundbox, rosette, taperedNeck, fingerboard, nutBlock, slottedHeadstock, acousticBridge, drawCourse, bluePickPlayer, lapStringZ } from '../../parts/plucked/shapes.mjs';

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

  // Solid 0 (stays): hollow soundbox with cedar top, rosewood back/sides, ivory-substitute binding
  const { rim, surface } = hollowSoundbox(shop, { top, back, rib, hole, dx, binding: 'ivorySubstitute' });

  // Breakaway 1: inlaid multi-ring rosette
  rosette(shop, hole, top, rim, dx);

  // Breakaway 2: tapered classical neck with heel block
  const xBody = -top.length / 2;
  taperedNeck(shop, {
    of: neck.of, dx, xNut: nut.x, xBody, yTop: rim,
    wNut: nut.depth, wBody: board.depth, thickNut: 0.021, thickBody: 0.025, heelDepth: 0.068,
  });

  // Breakaway 3: wide flat ebony fingerboard with 19 frets (12 frets clear of body)
  const scale = span(strings[0], parts);
  const xBoardEnd = nut.x + board.width;
  fingerboard(shop, {
    of: board.of, dx, xNut: nut.x, xEnd: xBoardEnd, yBottom: rim,
    thick: board.height, wNut: nut.depth, wEnd: board.depth,
    scale, fretCount: 19, inlays: [],
  });

  // Breakaway 4: bone nut
  nutBlock(shop, nut, dx);

  // Breakaway 5: slotted classical headstock with 3+3 horizontal rollers
  slottedHeadstock(shop, head, nut, dx, { buttonOf: 'ivorySubstitute', plateOf: 'brass' });

  // Breakaway 6: rosewood tie-block bridge with bone saddle
  acousticBridge(shop, bridge, dx, surface, { style: 'tie', saddleOf: 'bone' });

  // Breakaway 7..12: six nylon & wound-copper strings (one piece per string)
  const voices = strings.map((s, i) => {
    const ends = [nut, bridge, tail];
    const pts = ends.map(a => [dx + a.x, a.y + a.height / 2, lapStringZ(a, i, strings.length, a === bridge ? 0.32 : 0.78)]);
    drawCourse(shop, { of: s.of, diameter: s.diameter, points: pts, channel: i });
    const ratio = coursePitch(s, span(s, parts), ref.strings[i]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: i, ratio };
  });

  // Breakaway 13: blue finger-plucking player positioned over the soundhole edge
  const pluckX = dx + bridge.x - player.at * scale;
  bluePickPlayer(shop, player, {
    channel: strings.length, x: pluckX, yStrings: bridge.y + bridge.height / 2,
    zSpan: 0.058, style: 'finger', mountOf: 'brass',
  });

  const snap = plateResponse(plates, ref.plates) * bridgeCoupling(bridge, ref.bridge);
  const damp = decayRatio(
    strings[3].of, ref.strings[3].of, top.of, ref.bodyOf
  ) * ((ref.stringLoss / averageLoss(strings)) ** 0.06);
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
