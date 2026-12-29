import { fitted, groups, point } from '../../tools/instruments/core.mjs';
import { bar, reference } from '../../parts/bar/part.mjs';
import { resonator } from '../../parts/resonator/part.mjs';
import { degreeAt, keyFrame } from '../../parts/key/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';
import { travel } from '../../parts/mallet/part.mjs';

export { reference };

function chromaticX(low, i, count, span) {
  const base = degreeAt(low);
  const top = degreeAt(low + count - 1) - base;
  const deg = degreeAt(low + i) - base;
  return {
    sharp: !Number.isInteger(degreeAt(low + i)),
    x: (deg / top - .5) * span
  };
}

export function compile(parts, fit, g, shop) {
  const [stand] = g.all('frame'), mallets = g.all('mallet');
  const bars = g.all('bar'), pipes = g.all('resonator');
  if (!mallets.length) throw Error('Supply a mallet');
  if (bars.length < 2 || pipes.length !== bars.length) throw Error('Pair each bar with one tube');

  const { width, height, depth, wall, of } = stand;
  const { add, block, box, lathe, shaft, weigh } = shop;
  const tube = (mat, at, size) => {
    add(mat, at, { size: point(size) });
    const [w, h, d] = size, t = .002;
    const len = Math.max(w, h, d), perim = 2 * (w + h + d - len);
    weigh(mat, perim * t * len);
  };
  const span = width - .12, halfW = width / 2;
  const bassD = depth, trebD = depth * .5;
  const depthAt = x => bassD + (trebD - bassD) * ((x + halfW) / width);
  const footH = .048;

  // Solid 0 (stays): caster feet and lower horizontal tie bar.
  tube(of, [0, footH / 2, 0], [width - .04, .032, .04]);
  for (const [sx, d] of [[-1, bassD], [1, trebD]]) {
    const x = sx * (halfW - wall / 2);
    for (const sz of [-1, 1]) {
      const z = sz * (d / 2 - .03);
      shaft('rubber', [x, 0, z], .024, .028, 'y');
      tube(of, [x, footH * .7, z], [.04, .024, .04]);
    }
    tube(of, [x, footH / 2, 0], [.032, .028, d - .04]);
  }
  box(of, [0, footH / 2, 0], [width + .02, footH, bassD]);

  // Solids 1 & 2: left and right end frames with walnut end boards.
  for (const [sx, d] of [[-1, bassD], [1, trebD]]) {
    const x = sx * (halfW - wall / 2), legH = height - footH;
    for (const sz of [-1, 1])
      tube(of, [x, footH + legH / 2, sz * (d / 2 - wall)], [wall, legH, wall]);
    tube(of, [x, footH + legH * .52, 0], [.024, .028, d - 2 * wall]);
    block('walnut', [x, height + .024, 0], [.026, .095, d + .01]);
    box(of, [x, (footH + height + .072) / 2, 0], [.042, height + .072 - footH, d + .01]);
  }

  // Solid 3: tapered walnut side rails and stepped bar suspension rails.
  const segs = 6;
  for (let s = 0; s < segs; s++) {
    const um = (s + .5) / segs, x = (um - .5) * (width - 2 * wall);
    const segW = (width - 2 * wall) / segs + .004, d = depthAt(x);
    for (const sz of [-1, 1])
      block('walnut', [x, height + .01, sz * (d / 2 - .014)], [segW, .064, .018]);
  }
  // Natural rail (front) and raised accidental rail (back) with felt cushions
  for (const [z, lift] of [[.046, 0], [-.046, .032]]) {
    block('walnut', [0, height + .02 + lift, z], [width - .06, .024, .018]);
    block('redFelt', [0, height + .035 + lift, z], [width - .06, .006, .018]);
  }
  box('walnut', [0, height + .02, 0], [width - .05, .10, bassD]);

  // 44 graduated rosewood bars in raised-accidental concert layout + brass resonators.
  const notes = bars.map((b, i) => {
    if (parts[b.after] !== stand) throw Error('Bar without stand');
    const { sharp, x } = chromaticX(fit.low, i, bars.length, span);
    const y = height + .048 + (sharp ? .032 : 0);
    const z = (sharp ? -1 : 1) * (b.length / 2 + .006);
    return { b, i, sharp, x, y, z, at: [x, y, z], mouth: [x, y - .024, z], floor: footH };
  });

  const outlets = [], voices = [], resonators = [];
  groups(notes, 4, group => {
    const corners = [];
    for (const row of group) {
      const { b, i, at, mouth, floor } = row, stock = fit.data.bars[i];
      const pipe = pipes.find(p => parts[p.after] === b);
      if (!pipe) throw Error('Missing resonator ' + i);
      const { ratio, decay } = bar(shop, b, at, i, stock, corners, .42 - .24*i/(bars.length-1));
      const tubeRes = resonator(shop, pipe, mouth, fit.data.pipes[i], fit, i, floor, corners);
      const head = mallets[i % mallets.length];
      const controls = { pos: hardness(head, stock.head), posZ: tubeRes.posZ, damp: decay * tubeRes.damp };
      voices.push({ note: fit.low + i, part: pipe.after, channel: i, ratio, controls });
      resonators.push(tubeRes.length);
      outlets.push(at);
    }
    shop.bounds(group[0].b.of, corners, 0);
  });

  // Two hard concert xylophone mallets with blue ball heads
  mallets.forEach((p, i) => {
    const vector = bars.length + 3 * i;
    const at = [p.x, height + .122, p.z], motion = { vector };
    shaft(p.stick, at, .004, p.length, 'z', motion);
    const r = p.radius;
    lathe(p.of, [p.x, at[1] - r, p.z],
      [[.001, 0], [r * .82, r * .3], [r, r], [r * .82, r * 1.7], [.001, 2 * r]],
      motion, 'blue', 'y');
    weigh(p.of, (4 / 3) * Math.PI * r * r * r);
    box(p.stick, [p.x, at[1], p.z + (p.length - r) / 2], [2 * r, 2 * r, p.length + r]);
  });

  return fitted(fit.type, fit.model,
    { bars: bars.map(b => b.length), resonators },
    outlets, voices,
    (note, force) => {
      const keys = keyFrame(notes.length, fit.low, note, force);
      const row = notes[Math.max(0, Math.min(notes.length - 1, note - fit.low))];
      return keys.concat(travel(mallets, row, force, height));
    });
}
