import { fitted } from '../../tools/instruments/core.mjs';
import { span } from '../../parts/bridge/part.mjs';
import { courses, measure as gauge, stringFrame } from '../../parts/string/part.mjs';
import { shell as cylVol } from '../../parts/tube/part.mjs';
import { bridgeMeasure, bridgeCoupling, decayRatio, strikeControls, skinResponse, coursePitch, averageLoss } from '../../parts/plucked/acoustics.mjs';
import { taperedNeck, fingerboard, nutBlock, symmetricHeadstock, drawCourse, bluePickPlayer, lapStringZ } from '../../parts/plucked/shapes.mjs';

export function reference(g, parts) {
  const [pot] = g.all('shell');
  const [head] = g.all('skin');
  const [player] = g.all('pick');
  const strings = courses(g);
  return {
    player: player.of,
    at: player.at,
    bridge: bridgeMeasure(parts[strings[0].over]),
    radius: pot.radius,
    skinOf: head.of,
    skinWall: head.wall,
    tension: head.tension,
    strings: strings.map(p => gauge(p, parts)),
    stringLoss: averageLoss(strings),
  };
}

export function compile(parts, fit, g, shop) {
  const [pot] = g.all('shell');
  const [hoop] = g.all('hoop');
  const [skinHead] = g.all('skin');
  const [peghead] = g.all('headstock');
  const [player] = g.all('pick');
  const { neck, board, nut, pip, bridge, tail } = parts;
  const physical = g.all('string');
  const sorted = courses(g);
  const ref = fit.data;

  const r = pot.radius;
  const left = nut.x - peghead.length;
  const right = Math.max(r + 0.02, tail.x + tail.width / 2);
  const dx = -(right + left) / 2;

  // Solid 0 (stays): circular laminated maple rim + brass tone ring + chrome tension hoop & 18 J-hooks
  const inside = r - pot.wall;
  shop.lathe(pot.of, [dx, 0, 0], [[r, 0], [r, pot.height], [inside, pot.height], [inside, 0], [r, 0]], null, null, 'y');
  shop.weigh(pot.of, cylVol(2 * inside, pot.wall, pot.height));
  // Brass rolled tone ring crowning the maple rim
  shop.lathe('brass', [dx, pot.height - 0.008, 0], [[r, 0], [r, 0.011], [r - 0.009, 0.011], [r - 0.009, 0], [r, 0]], null, null, 'y');
  shop.weigh('brass', cylVol(2 * (r - 0.009), 0.009, 0.011));
  // Chrome tension hoop & 18 J-hook brackets around the pot
  const edge = r + hoop.wall;
  const hoopY = pot.height - hoop.height * 0.55;
  shop.lathe(hoop.of, [dx, hoopY, 0], [[r, 0], [edge, 0], [edge, hoop.height], [r, hoop.height], [r, 0]], null, null, 'y');
  shop.weigh(hoop.of, cylVol(2 * r, hoop.wall, hoop.height));
  for (let i = 0; i < hoop.lugs; i++) {
    const a = 2 * Math.PI * i / hoop.lugs;
    const x = dx + (edge + 0.0025) * Math.cos(a);
    const z = (edge + 0.0025) * Math.sin(a);
    // J-hook tension rod + bracket shoe + hex nut
    shop.shaft(hoop.of, [x, 0.010, z], 0.0018, pot.height - 0.004, 'y');
    shop.block(hoop.of, [x, pot.height * 0.42, z], [0.007, 0.012, 0.007]);
    shop.shaft(hoop.of, [x, 0.006, z], 0.0034, 0.010, 'y');
  }
  // Coordinator rod across the open pot interior
  shop.shaft('chrome', [dx - inside, pot.height * 0.5, 0], 0.0045, 2 * inside, 'x');
  const outerW = 2 * (edge + 0.007);
  shop.box(pot.of, [dx, pot.height / 2 + 0.003, 0], [outerW, pot.height + 0.006, outerW]);

  // Breakaway 1: stretched calfskin head sitting flush on the tone ring!
  const headY = pot.height + 0.003;
  const headMotion = { channel: sorted.length, move: [0, -0.04, 0] };
  shop.shaft(skinHead.of, [dx, headY, 0], r - 0.001, Math.max(0.0012, skinHead.wall), 'y', headMotion);
  shop.box(skinHead.of, [dx, headY + 0.001, 0], [2 * r, 0.0025, 2 * r]);

  // Breakaway 2: slender maple banjo neck + iconic 5th-string geared tuner protruding at 5th fret (-z)!
  taperedNeck(shop, {
    of: neck.of, dx, xNut: nut.x, xBody: -r + 0.002, yTop: headY,
    wNut: nut.depth, wBody: board.depth, thickNut: 0.018, thickBody: 0.022, heelDepth: 0.056,
  });

  // Breakaway 3: 22-fret ebony fingerboard + 5th-fret side tuner peg & button
  const scale = span(sorted[0], parts);
  fingerboard(shop, {
    of: board.of, dx, xNut: nut.x, xEnd: nut.x + board.width, yBottom: headY,
    thick: board.height, wNut: nut.depth, wEnd: board.depth,
    scale, fretCount: 22, inlays: [3, 5, 7, 10, 12, 15, 17, 19],
  });

  // Breakaway 4: bone nut + 5th-string pip + protruding 5th-string geared tuner at 5th fret (-z)!
  const fifthZ = -nut.depth * 0.60;
  shop.block(nut.of, [dx + nut.x, nut.y, 0], [nut.width, nut.height, nut.depth]);
  shop.block(pip.of, [dx + pip.x, pip.y, fifthZ * 0.78], [pip.width, pip.height, 0.006]);
  shop.shaft('chrome', [dx + pip.x - 0.008, headY - 0.004, fifthZ - 0.020], 0.0035, 0.026, 'z');
  shop.block('ivorySubstitute', [dx + pip.x - 0.008, headY - 0.004, fifthZ - 0.022], [0.015, 0.010, 0.005]);
  // finishPlucked mirrors the side tuner and armrest across the strings.
  shop.bounds(nut.of, [
    [dx + nut.x - 0.005, headY - 0.014, -nut.depth / 2],
    [dx + pip.x + 0.005, nut.y + nut.height, -fifthZ + 0.026],
  ], 0);

  // Breakaway 5: 2+2 paddle banjo headstock with 4 ivory-substitute buttons
  symmetricHeadstock(shop, peghead, nut, dx, { perSide: 2, metalOf: 'chrome', buttonOf: 'ivorySubstitute' });

  // Breakaway 6: iconic 3-footed maple banjo bridge with thin ebony cap sitting on the skin head!
  const bx = dx + bridge.x;
  const bh = bridge.y + bridge.height / 2 - headY;
  const bw = bridge.width, bd = bridge.depth;
  // Three feet resting on the skin head
  for (const fz of [-bd * 0.38, 0, bd * 0.38]) {
    shop.block(bridge.of, [bx, headY + bh * 0.28, fz], [bw, bh * 0.56, bd * 0.17]);
  }
  // Upper maple web + thin ebony saddle cap
  shop.block(bridge.of, [bx, headY + bh * 0.70, 0], [bw * 0.75, bh * 0.36, bd]);
  shop.block('ebony', [bx, headY + bh - 0.0012, 0], [bw * 0.55, 0.0025, bd]);
  shop.box(bridge.of, [bx, headY + bh / 2, 0], [bw, bh, bd]);

  // Breakaway 7: clamshell chrome tailpiece + chrome armrest on lower treble edge (+z)
  const tx = dx + tail.x;
  shop.block('chrome', [tx, headY + 0.006, 0], [tail.width, 0.007, tail.depth]);
  shop.block('chrome', [dx + r + 0.004, headY - 0.012, 0], [0.006, 0.028, tail.depth * 0.5]);
  // Curved chrome armrest along the +z edge of the rim
  const armPts = Array.from({ length: 9 }, (_, i) => {
    const a = 0.35 + i * 0.11;
    return [dx + (r + 0.002) * Math.cos(a), headY + 0.010, (r + 0.002) * Math.sin(a)];
  });
  shop.add('chrome', [0, 0, 0], { line: armPts.map(shop.point), radius: 0.65, depth: 0.45 });
  shop.bounds('chrome', [
    [dx + r * 0.3, headY - 0.028, -r - 0.010],
    [tx + tail.width / 2, headY + 0.014, tail.depth / 2],
  ], 0);

  // Breakaway 8..12: five strings (short 5th drone string from 5th-fret pip + four full-length strings!)
  const voices = sorted.map((s, voiceIdx) => {
    const slot = physical.indexOf(s);
    const startAnchor = parts[s.from];
    const startZ = startAnchor === pip ? fifthZ * 0.78 : lapStringZ(nut, slot - 1, 4, 0.78);
    const pts = [
      [dx + startAnchor.x, startAnchor.y + startAnchor.height / 2, startZ],
      [dx + bridge.x, bridge.y + bridge.height / 2, lapStringZ(bridge, slot, physical.length, 0.78)],
      [dx + tail.x, tail.y + tail.height / 2, lapStringZ(tail, slot, physical.length, 0.72)],
    ];
    drawCourse(shop, { of: s.of, diameter: s.diameter, points: pts, channel: voiceIdx });
    const ratio = coursePitch(s, span(s, parts), ref.strings[voiceIdx]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: voiceIdx, ratio };
  });

  // Breakaway 13: blue articulated metal fingerpick player near the bridge
  const pluckX = dx + bridge.x - player.at * scale;
  bluePickPlayer(shop, player, {
    channel: voices.length, x: pluckX, yStrings: bridge.y + bridge.height / 2,
    zSpan: 0.052, style: 'pick', mountOf: 'chrome',
  });

  const snap = skinResponse(skinHead, r, ref) * bridgeCoupling(bridge, ref.bridge);
  const damp = decayRatio(sorted[0].of, ref.strings[0].of, skinHead.of, ref.skinOf) *
    ((ref.stringLoss / averageLoss(sorted)) ** 0.06);
  const controls = { ...strikeControls(player, ref), snap, damp };
  for (const v of voices) v.controls = controls;

  return fitted(
    fit.type, fit.model,
    { notes: voices.map(v => v.note), gauges: sorted.map(s => s.diameter), radius: [r] },
    [[dx, headY, 0]],
    voices,
    (note, force) => stringFrame(voices, note, force),
  );
}
