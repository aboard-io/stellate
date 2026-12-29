import { fitted, groups, point, speed, material } from '../../tools/instruments/core.mjs';
import { degreeAt, keyFrame } from '../../parts/key/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export function reference(g) {
  const mallets = g.all('mallet');
  const discs = g.all('cymbal').map(({ of, radius, wall }, i) => ({
    of, radius, wall, head: mallets[i % mallets.length].of
  }));
  return { discs };
}

export function compile(parts, fit, g, shop) {
  const [stand] = g.all('frame'), mallets = g.all('mallet'), discs = g.all('cymbal');
  if (!mallets.length) throw Error('Supply mallets');
  if (discs.length < 2) throw Error('Supply at least two crotales');

  // Graduate the pitch of the posts with the castings. A fixed keyboard
  // spacing made neighbouring bass discs intersect by half their diameter.
  const { height, depth, of } = stand;
  const naturals = discs.filter((_,i) => Number.isInteger(degreeAt(fit.low+i)));
  const centres = [];
  let run = 0;
  for (const c of naturals) { centres.push(run+c.radius); run += 2*c.radius+.006; }
  const width = Math.max(stand.width,run+.012);
  const { add, block, box, lathe, rod, shaft, weigh } = shop;
  const halfW = width / 2;
  const postX = halfW - .14;
  const footH = .036;

  // Solid 0 (stays on floor): twin steel T-base feet & lower tie rail with rubber caps.
  for (const sx of [-1, 1]) {
    const x = sx * postX;
    add('chrome', [x, footH / 2, 0], { size: point([.032, .024, depth]) });
    weigh('iron', 2 * (.032 + .024) * .002 * depth);
    for (const sz of [-1, 1])
      shaft('rubber', [x, 0, sz * (depth / 2 - .02)], .014, .016, 'y');
  }
  add('chrome', [0, footH / 2, 0], { size: point([2 * postX, .022, .026]) });
  weigh('iron', 2 * (.022 + .026) * .002 * 2 * postX);
  box(of, [0, footH / 2, 0], [width - .18, footH, depth]);

  // Solids 1 & 2: left and right vertical telescoping chrome stand posts.
  const colH = height - footH - .03;
  for (const sx of [-1, 1]) {
    const x = sx * postX;
    rod('chrome', [x, footH, 0], .012, colH, 'y');
    weigh('iron', Math.PI * .022 * .0018 * colH);
    rod('blackLacquer', [x, footH + colH * .55, 0], .018, .036, 'y');
    box('chrome', [x, footH + colH / 2, 0], [.04, colH, .04]);
  }

  // Solid 3: tiered dual-row orchestral crotale mounting bars (naturals front, accidentals raised back).
  const natY = height - .02, shpY = height + .024;
  const natZ = .068, shpZ = -.068;
  block('aluminium', [0, natY, natZ], [width, .012, .022]);
  block('aluminium', [0, shpY, shpZ], [width, .012, .022]);
  // Cross brackets connecting front and raised rear bars at each stand post
  for (const sx of [-1, 1]) {
    const x = sx * postX;
    block('aluminium', [x, natY, 0], [.022, .016, .15]);
    block('aluminium', [x, (natY + shpY) / 2, shpZ], [.022, shpY - natY + .016, .024]);
  }
  box('aluminium', [0, (natY + shpY) / 2, 0], [width, .072, .16]);

  // 25 cast bell-bronze crotale discs with thick flat rims, central hubs, and felt washers.
  const notes = discs.map((c, i) => {
    if (parts[c.after] !== stand) throw Error('Crotale without stand');
    const degree = degreeAt(fit.low+i)-Math.ceil(degreeAt(fit.low));
    const sharp = !Number.isInteger(degree);
    const a = Math.floor(degree);
    const x = (sharp ? (centres[a]+centres[a+1])/2 : centres[a])-run/2;
    const y = (sharp ? shpY : natY) + .022;
    const z = sharp ? shpZ : natZ;
    return { c, i, sharp, x, y, z, at: [x, y, z] };
  });

  const outlets = [], voices = [];
  groups(notes, 2, group => {
    const corners = [];
    for (const row of group) {
      const { c, i, x, y, z } = row, stock = fit.data.discs[i];
      const r = c.radius, h = c.wall, hubR = r * .24, hubH = c.rise;
      const mot = { channel: i, pivot: point([x, y, z]), roll: .04 };
      // Mounting bolt & red felt cushion washer beneath the disc
      rod('chrome', [x, y - .015, z], .0035, .026 + hubH, 'y');
      rod('redFelt', [x, y - .005, z], hubR * .95, .005, 'y');
      // Characteristic thick crotale profile: flat heavy outer disc + solid central stump hub
      lathe(c.of, [x, y, z], [
        [.004, 0], [r, 0], [r, h * .85], [r * .88, h],
        [hubR * 1.15, h], [hubR, hubH], [.004, hubH]
      ], mot, null, 'y');
      weigh(c.of, Math.PI * r * r * h + Math.PI * hubR * hubR * (hubH - h));
      // Chrome top nut
      rod('chrome', [x, y + hubH, z], .005, .005, 'y', mot);
      corners.push([x - r, y - .015, z - r], [x + r, y + hubH + .006, z + r]);

      const ratio = speed(c.of, stock.of) * (stock.radius / r) ** 2 * (h / stock.wall);
      const decay = (material(stock.of).loss / material(c.of).loss) ** .12;
      const head = mallets[i % mallets.length];
      voices.push({
        note: fit.low + i, part: c.bank + c.index, channel: i,
        ratio: +ratio.toFixed(12),
        controls: { pos: hardness(head, stock.head), damp: decay }
      });
      outlets.push([x, y + h, z]);
    }
    shop.bounds(group[0].c.of, corners, 0);
  });

  // Two hard brass crotale mallets (blue heads so what moves is blue)
  mallets.forEach((p, idx) => {
    const vector = notes.length + 3 * idx;
    const at = [p.x, height + .13, p.z], mot = { vector };
    shaft(p.stick, at, .0032, p.length, 'z', mot);
    const r = p.radius;
    lathe(p.of, [p.x, at[1] - r, p.z],
      [[.001, 0], [r * .85, r * .3], [r, r], [r * .85, r * 1.7], [.001, 2 * r]],
      mot, 'blue', 'y');
    weigh(p.of, (4 / 3) * Math.PI * r * r * r);
    box(p.stick, [p.x, at[1], p.z + (p.length - r) / 2], [2 * r, 2 * r, p.length + r]);
  });

  return fitted(fit.type, fit.model,
    { radii: discs.map(d => d.radius) },
    outlets, voices,
    (note, force) => {
      const keys = keyFrame(notes.length, fit.low, note, force);
      const row = notes[Math.max(0, Math.min(notes.length - 1, note - fit.low))];
      const active = row.i % mallets.length;
      const vecs = mallets.flatMap((p, j) => j === active ? [
        100 * (row.x - p.x),
        100 * force * (row.y + row.c.wall + p.radius - (height + .13)),
        100 * (row.z + row.c.radius * .6 - p.z)
      ] : [0, 0, 0]);
      return keys.concat(vecs);
    });
}
