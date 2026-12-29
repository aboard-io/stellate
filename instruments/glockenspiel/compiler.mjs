import { fitted, groups, point, material } from '../../tools/instruments/core.mjs';
import { bar } from '../../parts/bar/part.mjs';
import { degreeAt, keyFrame } from '../../parts/key/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';
import { travel } from '../../parts/mallet/part.mjs';

export function reference(g) {
  const mallets = g.all('mallet');
  const bars = g.all('bar').map(({ of, length, height }, i) => ({
    of, length, height, head: mallets[i % mallets.length].of
  }));
  return { bars };
}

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
  shop.hold('stand',{ height:.81,width:.32,span:.57 });
  const [boxCase] = g.all('frame'), mallets = g.all('mallet'), bars = g.all('bar');
  if (!mallets.length) throw Error('Supply a mallet');
  if (bars.length < 2) throw Error('Supply at least two bars');

  const { width, height, depth, wall, of } = boxCase;
  const { block, box, lathe, rod, shaft, weigh } = shop;
  const span = width - .09, halfW = width / 2;
  const bassD = depth, trebD = depth * .54;
  const depthAt = x => bassD + (trebD - bassD) * ((x + halfW) / width);
  const footH = .012;

  // Solid 0 (stays): four rubber feet and trapezoidal case floor panel.
  for (const [sx, d] of [[-1, bassD], [1, trebD]]) {
    const x = sx * (halfW - .035);
    for (const sz of [-1, 1]) shaft('rubber', [x, 0, sz * (d / 2 - .035)], .014, footH, 'y');
  }
  const segs = 6;
  for (let s = 0; s < segs; s++) {
    const um = (s + .5) / segs, x = (um - .5) * width;
    const segW = width / segs + .002, d = depthAt(x);
    block(of, [x, footH + .006, 0], [segW, .012, d]);
  }
  box(of, [0, (footH + .012) / 2, 0], [width, footH + .012, bassD]);

  // Solids 1 & 2: left (bass) and right (treble) case end cheeks with brass clasps.
  const wallY = footH + .012 + (height - footH - .012) / 2;
  const wallH = height - footH - .012;
  for (const [sx, d] of [[-1, bassD], [1, trebD]]) {
    const x = sx * (halfW - wall / 2);
    block(of, [x, wallY, 0], [wall, wallH, d]);
    // Brass corner guards / latches
    for (const sz of [-1, 1])
      block('brass', [x + sx * .003, wallY, sz * (d / 2 - .012)], [.006, wallH * .7, .026]);
    box(of, [x, wallY, 0], [wall + .01, wallH, d]);
  }

  // Solid 3: tapered walnut case walls, red felt bar rails and nodal pins.
  for (let s = 0; s < segs; s++) {
    const um = (s + .5) / segs, x = (um - .5) * (width - 2 * wall);
    const segW = (width - 2 * wall) / segs + .003, d = depthAt(x);
    for (const sz of [-1, 1])
      block(of, [x, wallY, sz * (d / 2 - wall / 2)], [segW, wallH, wall]);
  }
  // Four trapezoidal felt suspension rails (two per row, near bar nodal lines)
  for (const [zBase, zEnd, lift] of [
    [.036, .020, 0], [.185, .085, 0],
    [-.036, -.020, .022], [-.185, -.085, .022]
  ]) {
    for (let s = 0; s < segs; s++) {
      const um = (s + .5) / segs, x = (um - .5) * (width - .06);
      const segW = (width - .06) / segs + .003;
      const z = zBase + (zEnd - zBase) * um;
      block('beech', [x, height - .018 + lift, z], [segW, .022, .012]);
      block('redFelt', [x, height - .004 + lift, z], [segW, .008, .014]);
    }
  }
  // Brass front clasps on the case wall
  for (const sx of [-.24, .24])
    block('brass', [sx, wallY, depthAt(sx) / 2 + .003], [.032, .024, .006]);
  box(of, [0, wallY + .01, 0], [width - 2 * wall, wallH + .02, bassD]);

  // 30 thick tempered spring-steel bars, raised accidentals, no resonators.
  const notes = bars.map((b, i) => {
    if (parts[b.after] !== boxCase) throw Error('Bar without case');
    const { sharp, x } = chromaticX(fit.low, i, bars.length, span);
    const y = height + .006 + (sharp ? .022 : 0);
    const z = (sharp ? -1 : 1) * (b.length / 2 + .006);
    return { b, i, sharp, x, y, z, at: [x, y, z] };
  });

  const outlets = [], voices = [];
  groups(notes, 3, group => {
    const corners = [];
    for (const row of group) {
      const { b, i, at } = row, stock = fit.data.bars[i];
      const { ratio, decay } = bar(shop, b, at, i, stock, corners);
      // Chrome mounting pin on the bar's nodal hole
      rod('chrome', [at[0], at[1] + b.height / 2, at[2] * .62], .0022, .006, 'y', { channel: i, move: [0, -.14, 0] });
      const head = mallets[i % mallets.length];
      const controls = { pos: hardness(head, stock.head), damp: decay };
      voices.push({ note: fit.low + i, part: b.bank + b.index, channel: i, ratio, controls });
      outlets.push(at);
    }
    shop.bounds(group[0].b.of, corners, 0);
  });

  // Two brass glockenspiel mallets (blue heads so what moves is blue)
  mallets.forEach((p, i) => {
    const vector = bars.length + 3 * i;
    const at = [p.x, height + .122, p.z], motion = { vector };
    shaft(p.stick, at, .0032, p.length, 'z', motion);
    const r = p.radius;
    lathe(p.of, [p.x, at[1] - r, p.z],
      [[.001, 0], [r * .85, r * .3], [r, r], [r * .85, r * 1.7], [.001, 2 * r]],
      motion, 'blue', 'y');
    weigh(p.of, (4 / 3) * Math.PI * r * r * r);
    box(p.stick, [p.x, at[1], p.z + (p.length - r) / 2], [2 * r, 2 * r, p.length + r]);
  });

  return fitted(fit.type, fit.model,
    { bars: bars.map(b => b.length) },
    outlets, voices,
    (note, force) => {
      const keys = keyFrame(notes.length, fit.low, note, force);
      const row = notes[Math.max(0, Math.min(notes.length - 1, note - fit.low))];
      return keys.concat(travel(mallets, row, force, height));
    });
}
