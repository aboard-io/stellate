import { fitted, cm, point } from '../../tools/instruments/core.mjs';
import { span } from '../../parts/bridge/part.mjs';
import { courses, measure as gauge, stringFrame } from '../../parts/string/part.mjs';
import { plateMeasure, bridgeMeasure, plateResponse, bridgeCoupling, decayRatio, strikeControls, coursePitch, averageLoss } from '../../parts/plucked/acoustics.mjs';
import { archRows, drawCourse, bluePickPlayer, stringZ } from '../../parts/plucked/shapes.mjs';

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
  const [top] = g.all('plate');
  const [gourd] = g.all('shell');
  const [player] = g.all('pick');
  const { neck, nut, bridge, tail } = parts;
  const strings = courses(g);
  const ref = fit.data;

  const r = gourd.radius;
  const headEnd = nut.x - 0.21;
  const dx = -(r + headEnd) / 2;

  // Solid 0 (stays): hemispherical seasoned calabash gourd (kaddu) + flat spruce tabli soundboard + gulu collar
  const gourdH = gourd.height;
  const domeRings = [];
  const segs = 18;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * (Math.PI / 2);
    const rad = Math.max(0.002, r * Math.sin(a));
    const y = gourdH * (1 - Math.cos(a));
    domeRings.push([rad, y]);
  }
  shop.lathe(gourd.of, [dx, 0, 0], domeRings, null, null, 'y');
  // Surface area of hemisphere = 2 * pi * r^2
  shop.weigh(gourd.of, 2 * Math.PI * r * r * gourd.wall);

  // Flat carved spruce soundboard (tabli) capping the gourd + ivory-substitute edge trim
  const topRows = archRows(top);
  shop.add(top.of, [dx, gourdH, 0], { arch: topRows, side: 1 });
  const rimPts = Array.from({ length: 37 }, (_, i) => {
    const a = i * Math.PI / 18;
    return [dx + r * Math.cos(a), gourdH + 0.001, r * Math.sin(a)];
  });
  shop.add('ivorySubstitute', [0, 0, 0], { line: rimPts.map(point), radius: 0.22 });
  shop.weigh(top.of, Math.PI * r * r * top.wall);

  // Carved transition collar (gulu) joining gourd to neck
  shop.block(neck.of, [dx - r - 0.025, gourdH - 0.032, 0], [0.090, 0.072, 0.115]);
  shop.box(gourd.of, [dx - 0.035, (gourdH + top.rise) / 2, 0], [2 * r + 0.07, gourdH + top.rise, 2 * r]);

  // Breakaway 1: iconic upper spherical resonator gourd (tumba) beneath the upper neck (also stabilizes studio rest!)
  const tumbaR = 0.064;
  const tumbaX = dx - 0.72;
  const tumbaRings = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    const rad = Math.max(0.0015, tumbaR * Math.sin(a));
    const y = tumbaR * (1 - Math.cos(a));
    tumbaRings.push([rad, y]);
  }
  shop.lathe(gourd.of, [tumbaX, 0.002, 0], tumbaRings, null, null, 'y');
  // Mounting stem from upper gourd to neck underside
  shop.rod('bone', [tumbaX, 2 * tumbaR + .002, 0], 0.012, 0.007, 'y');
  shop.weigh(gourd.of, 4 * Math.PI * tumbaR * tumbaR * 0.004);
  shop.box(gourd.of, [tumbaX, tumbaR + 0.002, 0], [2 * tumbaR, 2 * tumbaR, 2 * tumbaR]);

  // Breakaway 2: long hollow tapered cedar neck (dand) with decorative ivory-substitute side binding
  const xNeckStart = headEnd;
  const xNeckEnd = -r + 0.015;
  const neckY = gourdH - 0.016;
  const neckSegs = 10;
  const neckCorners = [];
  for (let i = 0; i < neckSegs; i++) {
    const tm = (i + 0.5) / neckSegs;
    const xm = dx + xNeckStart + (xNeckEnd - xNeckStart) * tm;
    const w = 0.072 + (0.092 - 0.072) * tm;
    const segL = (xNeckEnd - xNeckStart) / neckSegs;
    const wall=.007;
    for (const sign of [-1,1]) {
      shop.block(neck.of,[xm,neckY+sign*(.044-wall)/2,0],[segL,wall,w]);
      shop.block(neck.of,[xm,neckY,sign*(w-wall)/2],[segL,.044-2*wall,wall]);
    }
    for (const s of [-1, 1]) {
      shop.block('ivorySubstitute', [xm, neckY + 0.022, s * (w / 2 - 0.002)], [segL, 0.002, 0.004]);
    }
    neckCorners.push([xm - segL / 2, neckY - 0.022, -w / 2], [xm + segL / 2, neckY + 0.024, w / 2]);
  }
  shop.bounds(neck.of, neckCorners, 0);

  // Breakaway 3: 20 iconic curved arched brass frets (parda) raised above the neck for sympathetic strings underneath!
  const scale = span(strings[0], parts);
  const fretCorners = [];
  const neckTopY = neckY + 0.022;
  for (let i = 1; i <= 20; i++) {
    const fx = nut.x + scale * (1 - 2 ** (-i / 12));
    if (fx > -r + 0.02) break;
    const t = (fx - xNeckStart) / (xNeckEnd - xNeckStart);
    const halfW = (0.072 + 0.020 * t) * 0.48;
    const archPts = Array.from({ length: 9 }, (_, j) => {
      const u = j / 4 - 1; // -1..1
      return [dx + fx, neckTopY + 0.015 * (1 - u * u) + 0.003, u * halfW];
    });
    shop.add('brass', [0, 0, 0], { line: archPts.map(point), radius: 0.24 });
    // Dark tie cords on each side of the arched fret
    for (const s of [-1, 1]) shop.block('ebony', [dx + fx, neckTopY + 0.002, s * halfW], [0.004, 0.005, 0.004]);
    fretCorners.push([dx + fx - 0.003, neckTopY, -halfW], [dx + fx + 0.003, neckTopY + 0.020, halfW]);
  }
  shop.weigh('brass', 20 * 0.08 * Math.PI * 0.0024 * 0.0024);
  shop.bounds('brass', fretCorners, 0);

  // Breakaway 4: bone nut (tar-gahan), ornate peghead, 5 large turned khunti pegs, and 11 side sympathetic pegs!
  const pegCorners = [];
  shop.block(nut.of, [dx + nut.x, nut.y, 0], [nut.width, nut.height, nut.depth]);
  pegCorners.push([dx + nut.x - 0.01, neckTopY, -0.04], [dx + nut.x + 0.01, nut.y + 0.01, 0.04]);
  // 5 large turned rosewood tuning pegs (khunti) with ivory-substitute finials
  for (let i = 0; i < 5; i++) {
    const px = dx + nut.x - 0.035 - i * 0.036;
    const side = i % 2 === 0 ? -1 : 1;
    const pegLen = 0.095;
    const zStart = side > 0 ? 0.032 : -0.032 - pegLen;
    shop.shaft('rosewood', [px, neckY + 0.006, zStart], 0.0065, pegLen, 'z');
    shop.rod('ivorySubstitute', [px, neckY + 0.006, side > 0 ? 0.032 + pegLen : -0.032 - pegLen - 0.012], 0.011, 0.012, 'z');
    pegCorners.push([px - 0.012, neckY - 0.012, -0.145], [px + 0.012, neckY + 0.022, 0.145]);
  }
  // 11 smaller sympathetic tuning pegs (taraf khunti) along the treble edge (+z) of the neck!
  const tarafCount = 11;
  for (let i = 0; i < tarafCount; i++) {
    const tx = dx + nut.x + 0.09 + i * 0.042;
    const zEdge = 0.042 + i * 0.0008;
    shop.shaft('rosewood', [tx, neckY + 0.002, zEdge], 0.0038, 0.052, 'z');
    shop.rod('ivorySubstitute', [tx, neckY + 0.002, zEdge + 0.052], 0.006, 0.007, 'z');
    pegCorners.push([tx - 0.006, neckY - 0.006, zEdge], [tx + 0.006, neckY + 0.010, zEdge + 0.062]);
  }
  shop.bounds('rosewood', pegCorners, 0);

  // Breakaway 5: wide flat-topped bone jawari bridge (bada ghurch) + small sympathetic bridge (chota ghurch)
  const bx = dx + bridge.x;
  const bh = bridge.y + bridge.height / 2 - gourdH;
  // Two carved legs + wide curved jawari table on top
  for (const s of [-1, 1]) {
    shop.block(bridge.of, [bx, gourdH + bh * 0.35, s * bridge.depth * 0.34], [bridge.width * 0.85, bh * 0.70, bridge.depth * 0.24]);
  }
  shop.block(bridge.of, [bx, gourdH + bh * 0.82, 0], [bridge.width, bh * 0.36, bridge.depth]);
  // Smaller sympathetic bridge (chota ghurch) nestled just ahead of main bridge
  const sbx = dx + bridge.x - 0.036;
  shop.block(bridge.of, [sbx, gourdH + 0.009, 0.008], [0.012, 0.018, 0.052]);
  shop.bounds(bridge.of, [
    [sbx - 0.008, gourdH, -bridge.depth / 2],
    [bx + bridge.width / 2, gourdH + bh + 0.002, bridge.depth / 2],
  ], 0);

  // Breakaway 6: bone tailpiece (langot) at gourd rim
  shop.plank(tail.of, [dx + tail.x, tail.y, 0], [tail.width, tail.height, tail.depth]);

  // Breakaway 7..11: five main melodic & chikari strings over the arched frets and jawari bridge
  const voices = strings.map((s, i) => {
    const ends = [nut, bridge, tail];
    const pts = ends.map(a => [dx + a.x, a.y + a.height / 2, stringZ(a, i, strings.length, 0.72)]);
    drawCourse(shop, { of: s.of, diameter: s.diameter, points: pts, channel: i });
    const ratio = coursePitch(s, span(s, parts), ref.strings[i]);
    return { note: s.note, part: Object.keys(parts).find(id => parts[id] === s), channel: i, ratio };
  });

  // Breakaway 12: eleven sympathetic taraf strings running UNDER the arched brass frets to chota ghurch!
  const tarafCorners = [];
  const tarafMotion = { channel: voices.length, move: [0, 0.03, 0] };
  for (let i = 0; i < tarafCount; i++) {
    const xStart = dx + nut.x + 0.09 + i * 0.042;
    const zPeg = 0.038;
    const zMid = -0.018 + (i / (tarafCount - 1)) * 0.044;
    const pts = [
      [xStart, neckTopY + 0.003, zPeg],
      [sbx, gourdH + 0.018, zMid],
      [dx + tail.x, tail.y, zMid * 0.85],
    ];
    shop.add('springSteel', [0, 0, 0], { line: pts.map(point), radius: 0.014 }, tarafMotion);
    for (const pt of pts) tarafCorners.push(pt);
  }
  shop.weigh('springSteel', tarafCount * 0.70 * Math.PI * 0.00012 * 0.00012);
  shop.bounds('springSteel', tarafCorners, 0.002);

  // Breakaway 13: blue articulated wire mizrab player sweeping across the main strings
  const pluckX = dx + bridge.x - player.at * scale;
  bluePickPlayer(shop, player, {
    channel: voices.length, x: pluckX, yStrings: bridge.y + bridge.height / 2,
    zSpan: 0.056, style: 'pick', mountOf: 'brass',
  });

  const snap = plateResponse([top], ref.plates) * bridgeCoupling(bridge, ref.bridge);
  const damp = decayRatio(strings[0].of, ref.strings[0].of, top.of, ref.bodyOf) *
    ((ref.stringLoss / averageLoss(strings)) ** 0.06);
  const cons = bridgeCoupling(bridge, ref.bridge);
  const controls = { ...strikeControls(player, ref), snap, damp, cons };
  for (const v of voices) v.controls = controls;

  return fitted(
    fit.type, fit.model,
    { notes: voices.map(v => v.note), gauges: strings.map(s => s.diameter) },
    [[dx, gourdH + top.rise, 0]],
    voices,
    (note, force) => stringFrame(voices, note, force),
  );
}
