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
  // Physical string order from bass side (-z) to treble side (+z) keeps re-entrant G4 on the top slot!
  const physical = g.all('string');
  const sorted = courses(g);
  const ref = fit.data;

  const left = nut.x - head.length;
  const dx = -(top.length / 2 + left) / 2;

  // Solid 0 (stays): compact figure-8 walnut ukulele body with cream binding
  const { rim, surface } = hollowSoundbox(shop, { top, back, rib, hole, dx, binding: 'ivorySubstitute' });

  // Breakaway 1: crisp ukulele rosette
  rosette(shop, hole, top, rim, dx, [
    { gap: 0.002, r: 0.11, of: 'ebony' },
    { gap: 0.005, r: 0.16, of: 'ivorySubstitute' },
    { gap: 0.008, r: 0.11, of: 'ebony' },
  ]);

  // Breakaway 2: tapered ukulele neck with heel
  taperedNeck(shop, {
    of: neck.of, dx, xNut: nut.x, xBody: -top.length / 2, yTop: rim,
    wNut: nut.depth, wBody: board.depth, thickNut: 0.016, thickBody: 0.020, heelDepth: 0.050,
  });

  // Breakaway 3: 19-fret rosewood fingerboard with classic 5, 7, 10, 12, 15 markers
  const scale = span(sorted[0], parts);
  fingerboard(shop, {
    of: board.of, dx, xNut: nut.x, xEnd: nut.x + board.width, yBottom: rim,
    thick: board.height, wNut: nut.depth, wEnd: board.depth,
    scale, fretCount: 19, inlays: [5, 7, 10, 12, 15],
  });

  // Breakaway 4: bone nut
  nutBlock(shop, nut, dx);

  // Breakaway 5: 2+2 ukulele headstock
  symmetricHeadstock(shop, head, nut, dx, { perSide: 2, metalOf: 'chrome', buttonOf: 'ivorySubstitute' });

  // Breakaway 6: compact tie-bar rosewood bridge with bone saddle
  acousticBridge(shop, bridge, dx, surface, { style: 'tie', saddleOf: 'bone' });

  // Breakaway 7..10: four nylon strings drawn in true re-entrant physical order (G4-C4-E4-A4)
  // while voices are ordered ascending by MIDI note (60, 64, 67, 69) for fitted().
  const voices = sorted.map((s, voiceIdx) => {
    const slot = physical.indexOf(s);
    const ends = [nut, bridge, tail];
    const pts = ends.map(a => [dx + a.x, a.y + a.height / 2, lapStringZ(a, slot, physical.length, a === bridge ? 0.36 : 0.78)]);
    drawCourse(shop, { of: s.of, diameter: s.diameter, points: pts, channel: voiceIdx });
    const ratio = coursePitch(s, span(s, parts), ref.strings[voiceIdx]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: voiceIdx, ratio };
  });

  // Breakaway 11: blue finger/thumb striker over the soundhole
  const pluckX = dx + bridge.x - player.at * scale;
  bluePickPlayer(shop, player, {
    channel: voices.length, x: pluckX, yStrings: bridge.y + bridge.height / 2,
    zSpan: 0.042, style: 'finger', mountOf: 'brass',
  });

  const snap = plateResponse(plates, ref.plates) * bridgeCoupling(bridge, ref.bridge);
  const damp = decayRatio(sorted[0].of, ref.strings[0].of, top.of, ref.bodyOf) *
    ((ref.stringLoss / averageLoss(sorted)) ** 0.06);
  const controls = { ...strikeControls(player, ref), snap, damp };
  for (const v of voices) v.controls = controls;

  return fitted(
    fit.type, fit.model,
    { notes: voices.map(v => v.note), gauges: sorted.map(s => s.diameter) },
    [[dx + hole.x, rim, 0]],
    voices,
    (note, force) => stringFrame(voices, note, force),
  );
}
