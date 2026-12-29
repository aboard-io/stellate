import { fitted, groups, cm, point } from '../../tools/instruments/core.mjs';
import { span } from '../../parts/bridge/part.mjs';
import { courses, measure as gauge, stringFrame } from '../../parts/string/part.mjs';
import { plateMeasure, bridgeMeasure, plateResponse, bridgeCoupling, decayRatio, strikeControls, coursePitch, averageLoss } from '../../parts/plucked/acoustics.mjs';
import { archRows, halfWidthAt, bluePickPlayer } from '../../parts/plucked/shapes.mjs';

export function reference(g, parts) {
  const [player] = g.all('pick');
  const strings = courses(g);
  const plates = g.all('plate');
  const bridges = g.all('anchor').filter(a => a.bank === 'ji');
  return {
    player: player.of,
    at: player.at,
    bridge: bridgeMeasure(bridges[0]),
    plates: plates.map(plateMeasure),
    strings: strings.map(p => gauge(p, parts)),
    stringLoss: averageLoss(strings),
    bodyOf: plates[0].of,
  };
}

export function compile(parts, fit, g, shop) {
  const plates = g.all('plate');
  const [rib] = g.all('rib');
  const [player] = g.all('pick');
  const top = parts[rib.after];
  const back = plates.find(p => p !== top);
  const { unkaku, ryukaku } = parts;
  const strings = courses(g);
  const ref = fit.data;

  // Lift body onto traditional wooden koto feet (nekoashi / koto-dai) resting on y = 0.
  const footH = 0.060;
  const base = footH + (back.rise ?? 0);
  const rim = base + rib.height;
  const surfaceAt = (x, z = 0) => {
    const hw = Math.max(0.01, halfWidthAt(top, x));
    const u = Math.min(1, Math.abs(z) / hw);
    return rim + top.rise * Math.sin(Math.PI * Math.max(0, Math.min(1, x / top.length + 0.5))) * (1 - u * u);
  };

  // Solid 0 (stays): arched hollow paulownia-weight koto body + rosewood end trims + two wooden studio feet
  const edge = archRows(top);
  for (const side of [-1, 1]) {
    const line = edge.map(([x, w]) => [x, cm(base + rib.height / 2), side * w]);
    shop.add(rib.of, [0, 0, 0], { line, radius: cm(rib.wall), depth: cm(rib.height) });
    shop.weigh(rib.of, top.length * rib.height * rib.wall);
  }
  shop.add(top.of, [0, rim, 0], { arch: edge, side: 1 });
  shop.add(back.of, [0, base, 0], { arch: archRows({ ...back, outline: top.outline }), side: -1 });
  shop.weigh(top.of, top.length * top.width * 0.94 * top.wall);
  shop.weigh(back.of, top.length * top.width * 0.94 * back.wall);

  // Decorative rosewood & ivory-substitute end caps (ryuzu playing head +x, ryubi curved tail -x)
  for (const [ex, len] of [[0.845, 0.14], [-0.850, 0.13]]) {
    shop.block('rosewood', [ex, rim + 0.012, 0], [len, 0.022, top.width * 0.88]);
    shop.block('ivorySubstitute', [ex, rim + 0.024, 0], [0.008, 0.004, top.width * 0.86]);
  }
  // Two traditional wooden studio legs/feet resting solidly on y = 0
  for (const [fx, fw] of [[-0.68, 0.045], [0.68, 0.055]]) {
    for (const s of [-1, 1]) {
      shop.block('rosewood', [fx, footH / 2, s * 0.088], [fw, footH, 0.024]);
    }
    shop.block('rosewood', [fx, footH - 0.010, 0], [fw, 0.018, 0.210]);
  }
  shop.box(top.of, [0, (rim + top.rise) / 2, 0], [top.length, rim + top.rise, top.width + 2*rib.wall]);

  // Breakaway 1: fixed playing-end bridge (ryukaku) with ivory-substitute crest
  const ryFoot = surfaceAt(ryukaku.x, 0) - 0.004;
  shop.block(ryukaku.of, [ryukaku.x, ryFoot + 0.012, 0], [ryukaku.width, 0.024, ryukaku.depth]);
  shop.block('ivorySubstitute', [ryukaku.x, ryFoot + 0.025, 0], [0.006, 0.005, ryukaku.depth * 0.96]);
  shop.box(ryukaku.of, [ryukaku.x, ryFoot + 0.014, 0], [ryukaku.width, 0.030, ryukaku.depth]);

  // Breakaway 2: fixed tail anchor bridge (unkaku)
  const unFoot = surfaceAt(unkaku.x, 0) - 0.004;
  shop.block(unkaku.of, [unkaku.x, unFoot + 0.010, 0], [unkaku.width, 0.020, unkaku.depth]);
  shop.block('ivorySubstitute', [unkaku.x, unFoot + 0.021, 0], [0.006, 0.004, unkaku.depth * 0.96]);
  shop.box(unkaku.of, [unkaku.x, unFoot + 0.012, 0], [unkaku.width, 0.026, unkaku.depth]);

  // Breakaway 3..15: 13 individual movable inverted-Y ivory-substitute bridges (ji)!
  // Each ji stands on the arched soundboard directly beneath its string and breaks away independently!
  const stringTopY = ryFoot + 0.028;
  const jiTops = [];
  for (let i = 0; i < strings.length; i++) {
    const s = strings[i];
    const ji = parts[s.over];
    const z = -0.096 + (i / (strings.length - 1)) * 0.192;
    const footY = surfaceAt(ji.x, z) - 0.002;
    const h = ji.height;
    const topY = footY + h;
    jiTops.push({ x: ji.x, y: topY, z });
    // Iconic inverted-Y / A-frame two legs + narrow saddle crest
    for (const leg of [-1, 1]) {
      shop.block(ji.of, [ji.x, footY + h * 0.34, z + leg * ji.depth * 0.28], [ji.width * 0.72, h * 0.68, ji.depth * 0.22]);
    }
    shop.block(ji.of, [ji.x, footY + h * 0.78, z], [ji.width, h * 0.44, ji.depth * 0.56]);
    shop.block('rosewood', [ji.x, topY - 0.001, z], [0.004, 0.003, 0.014]);
    shop.box(ji.of, [ji.x, footY + h / 2, z], [ji.width, h, ji.depth]);
  }

  // Breakaway 16..22: 13 silk/nylon strings grouped in pairs (7 solids total, each string keeps its own channel 0..12!)
  const voices = [];
  const rows = strings.map((s, i) => ({ s, i, ji: jiTops[i] }));
  groups(rows, 2, pair => {
    const corners = [];
    for (const { s, i, ji } of pair) {
      const z = ji.z;
      const pts = [
        [unkaku.x, unFoot + 0.024, z],
        [ji.x, ji.y + 0.001, z],
        [ryukaku.x, stringTopY, z],
      ];
      const r = s.diameter / 2;
      shop.add(s.of, [0, 0, 0], { line: pts.map(point), radius: cm(r) }, { channel: i, move: [0, 0.06, 0] });
      const len = Math.hypot(ji.x - unkaku.x, ji.y - (unFoot + 0.024)) + Math.hypot(ryukaku.x - ji.x, stringTopY - ji.y);
      shop.weigh(s.of, Math.PI * r * r * len);
      for (const pt of pts) corners.push([pt[0], pt[1] - r, pt[2] - r], [pt[0], pt[1] + r, pt[2] + r]);
      const ratio = coursePitch(s, span(s, parts), ref.strings[i]);
      voices.push({ note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: i, ratio });
    }
    shop.bounds(pair[0].s.of, corners, 0.001);
  });

  // Breakaway 23: blue three-tsume plucking player positioned over the right playing zone near ryukaku
  const avgSpan = strings.reduce((sum, s) => sum + span(s, parts), 0) / strings.length;
  const pluckX = ryukaku.x - player.at * avgSpan;
  bluePickPlayer(shop, player, {
    channel: voices.length, x: pluckX, yStrings: stringTopY + 0.006,
    zSpan: 0.192, style: 'pick', mountOf: 'rosewood',
  });

  const firstJi = parts[strings[0].over];
  const snap = plateResponse(plates, ref.plates) * bridgeCoupling(firstJi, ref.bridge);
  const damp = decayRatio(strings[0].of, ref.strings[0].of, top.of, ref.bodyOf) *
    ((ref.stringLoss / averageLoss(strings)) ** 0.06);
  const controls = { ...strikeControls(player, ref), snap, damp };
  for (const v of voices) v.controls = controls;

  return fitted(
    fit.type, fit.model,
    { notes: voices.map(v => v.note), gauges: strings.map(s => s.diameter) },
    [[0, rim + top.rise, 0]],
    voices,
    (note, force) => stringFrame(voices, note, force),
  );
}
