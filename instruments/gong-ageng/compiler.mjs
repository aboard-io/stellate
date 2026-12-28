import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export function reference(g) {
  const [gong] = g.all('cymbal'), [tabuh] = g.all('mallet');
  return { of: gong.of, radius: gong.radius, wall: gong.wall, rise: gong.rise, head: tabuh.of };
}

export function compile(parts, fit, g, shop) {
  const [gayor] = g.all('frame'), [gong] = g.all('cymbal'), [tabuh] = g.all('mallet');
  if (!gong || parts[gong.after] !== gayor) throw Error('Hang gong from gayor');
  if (!tabuh) throw Error('Supply a tabuh beater');

  const { width, height, depth, wall, of } = gayor;
  const { radius: R, wall: t, rise: bossH } = gong;
  const { add, block, box, lathe, rod, shaft, weigh } = shop;
  const ref = fit.data;
  const halfW = width / 2;
  const postX = halfW - .09;
  const baseH = .068;
  const barY = height - .10;
  const gongY = barY - .14 - R;

  // Solid 0 (stays on floor): twin wide wooden sled feet and lower cross-tie.
  for (const sx of [-1, 1]) {
    const x = sx * postX;
    block(of, [x, baseH / 2, 0], [.095, baseH, depth]);
    block(of, [x, baseH + .022, 0], [.082, .044, depth * .76]);
    block('brass', [x, baseH + .046, 0], [.086, .006, depth * .78]);
  }
  block(of, [0, .026, -.12], [2 * postX, .036, .048]);
  box(of, [0, (baseH + .05) / 2, 0], [width, baseH + .05, depth]);

  // Solids 1 & 2: left and right carved wooden upright pillars with flared corbels.
  const colBot = baseH + .046, colH = barY - colBot;
  for (const sx of [-1, 1]) {
    const x = sx * postX;
    block(of, [x, colBot + colH / 2, 0], [wall, colH, wall]);
    // Decorative brass bands at bottom and top of pillar
    block('brass', [x, colBot + .08, 0], [wall + .008, .016, wall + .008]);
    block('brass', [x, barY - .08, 0], [wall + .008, .016, wall + .008]);
    // Carved side corbel brackets supporting the top beam
    block(of, [x - sx * .055, barY - .055, 0], [.075, .075, wall * .85]);
    box(of, [x - sx * .02, colBot + colH / 2, 0], [.13, colH, wall + .02]);
  }

  // Solid 3: heavy Javanese arched crossbar and gilded crown crest.
  block(of, [0, barY + .028, 0], [width + .06, .068, .072]);
  // Stepped Javanese decorative crest above the main beam
  block(of, [0, barY + .082, 0], [width * .56, .042, .054]);
  block(of, [0, barY + .118, 0], [width * .28, .032, .042]);
  block('brass', [0, barY + .138, 0], [width * .30, .008, .046]);
  for (const sx of [-1, 1]) {
    // Up-curved dragon-tail beam finials at both ends
    block(of, [sx * (halfW + .045), barY + .052, 0], [.055, .065, .058]);
    block('brass', [sx * (halfW + .055), barY + .088, 0], [.042, .010, .060]);
  }
  box(of, [0, barY + .07, 0], [width + .16, .16, .08]);

  // Solid 4: Hanging bossed bronze gong ageng + braided suspension cords!
  const rimD = Math.min(.18, R * .40);
  const bossR = R * .175;
  const gongMot = { channel: 0, pivot: point([0, barY, 0]), roll: -.038 };
  // Twin braided hanging cords from the top crossbar down to rim suspension holes
  const cordX = R * .34;
  for (const sx of [-1, 1]) {
    const x = sx * cordX;
    rod('gut', [x, gongY + R * .88, -.035], .0065, barY - (gongY + R * .88) + .02, 'y', gongMot);
    rod('brass', [x, barY + .018, 0], .014, .055, 'z');
  }
  // Gong ageng body: deep turned-in rim -> shoulder -> recessed face -> hemispherical central boss (pencu)
  // Along axis='z' (+y in lathe becomes +z forward toward the player).
  const profile = [
    [R * .86, -rimD],
    [R, -rimD * .72],
    [R, -rimD * .12],
    [R * .94, 0],
    [R * .68, -.010],
    [R * .30, -.004],
    [bossR * 1.15, .006],
    [bossR, bossH * .45],
    [bossR * .72, bossH * .86],
    [bossR * .35, bossH * .98],
    [.003, bossH],
    // Inner shell wall thickness return
    [.003, bossH - t * 1.5],
    [bossR * .92, .002 - t],
    [R * .68, -.010 - t],
    [R * .93 - t, -t],
    [R - t, -rimD * .72],
    [R * .86, -rimD + t]
  ];
  lathe(gong.of, [0, gongY, 0], profile, gongMot, null, 'z');
  // Polished golden boss cap highlight on the pencu
  lathe(gong.of === 'bronze' ? 'brassLacquered' : gong.of, [0, gongY, .002], [
    [bossR * 1.02, .008],
    [bossR * .95, bossH * .48],
    [bossR * .68, bossH * .88],
    [.003, bossH + .001]
  ], gongMot, null, 'z');
  // Realistic mass of heavy cast/forged bronze gong (face + deep rim + thick boss)
  const gongArea = Math.PI * R * R * 1.15 + 2 * Math.PI * R * rimD;
  weigh(gong.of, gongArea * t * 1.15);
  box(gong.of, [0, gongY, -rimD / 2 + bossH / 2], [2 * R + .01, 2 * R + .01, rimD + bossH + .02]);

  // Solid 5: Large padded spherical gong beater (tabuh gong) with blue striking head!
  const bAt = [tabuh.x, gongY, tabuh.z];
  const pivot = [tabuh.x, gongY - tabuh.length, tabuh.z + .04];
  // Swings straight forward into the boss!
  const strikeTravel = tabuh.z - (bossH + tabuh.radius);
  const bMot = { channel: 0, pivot: point(pivot), roll: -Math.asin(Math.min(.85, strikeTravel / tabuh.length)) };
  shaft(tabuh.stick, [tabuh.x, gongY - tabuh.length, tabuh.z], .012, tabuh.length, 'y', bMot);
  // Large spherical yarn/cloth beater head (blue)
  const r = tabuh.radius;
  lathe(tabuh.of, [tabuh.x, gongY - r, tabuh.z],
    [[.002, 0], [r * .75, r * .25], [r, r], [r * .75, r * 1.75], [.002, 2 * r]],
    bMot, 'blue', 'y');
  weigh(tabuh.of, (4 / 3) * Math.PI * r * r * r);
  box(tabuh.stick, [tabuh.x, gongY - tabuh.length / 2, tabuh.z],
    [2 * r, tabuh.length + r, 2 * r]);

  const ratio = +(speed(gong.of, ref.of) * (ref.radius / R) ** 2 * (t / ref.wall)).toFixed(12);
  // HAND (Struck.cpp): higher material loss -> higher damp (shorter decay).
  const damp = (material(gong.of).loss / material(ref.of).loss) ** .15;
  const controls = { pos: hardness(tabuh, ref.head), damp };

  return fitted(fit.type, fit.model,
    { radius: [R] },
    [[0, gongY, bossH]],
    [{ note: 0, part: 'gong', channel: 0, ratio, controls }],
    (_, force) => [force]);
}
