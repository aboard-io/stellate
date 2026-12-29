import { fitted, point, speed, material } from '../../tools/instruments/core.mjs';
import { section } from '../../parts/tube/part.mjs';
import { degreeAt, keyFrame } from '../../parts/key/part.mjs';
import { hardness } from '../../parts/hammer/part.mjs';

export function reference(g) {
  const [hammer] = g.all('mallet');
  const tubes = g.all('resonator').map(({ of, radius, wall, length }) => ({
    of, radius, wall, length, head: hammer.of
  }));
  return { tubes };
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
  const [rack] = g.all('frame'), [hammer] = g.all('mallet');
  const tubes = g.all('resonator');
  if (!hammer) throw Error('Supply a chime hammer');
  if (tubes.length < 2) throw Error('Supply at least two tubes');

  const { width, depth, wall, of } = rack;
  const height = Math.max(rack.height, ...tubes.map(p => p.length + .25));
  const { add, block, box, rod, shaft, weigh } = shop;
  const heavyTube = (mat, at, size) => {
    add(mat, at, { size: point(size) });
    const [w, h, d] = size, t = .0026;
    const len = Math.max(w, h, d), perim = 2 * (w + h + d - len);
    weigh(mat, perim * t * len);
  };
  const halfW = width / 2, span = width - .18;
  const footH = .085;
  const crownY = height - .12; // top cap of every hanging tube
  const hammerVec = tubes.length;
  const pedalCh = tubes.length + 3;

  // Solid 0 (stays on floor): heavy wheeled H-base frame and four casters.
  heavyTube(of, [0, footH - .02, 0], [width - .04, .046, .064]);
  for (const sx of [-1, 1]) {
    const x = sx * (halfW - wall / 2);
    heavyTube(of, [x, footH - .02, 0], [.054, .048, depth - .04]);
    for (const sz of [-1, 1]) {
      const z = sz * (depth / 2 - .04);
      shaft('rubber', [x, 0, z], .034, .048, 'y');
      block(of, [x, footH - .015, z], [.058, .036, .058]);
    }
  }
  box(of, [0, footH / 2, 0], [width+.026, footH, depth]);

  // Solids 1 & 2: tall vertical steel uprights and rear stabilizer bars.
  const colH = height - footH;
  for (const sx of [-1, 1]) {
    const x = sx * (halfW - wall / 2);
    heavyTube(of, [x, footH + colH / 2, 0], [wall, colH, wall]);
    // Diagonal gusset at bottom of column
    heavyTube(of, [x - sx * .045, footH + .14, 0], [.028, .28, .028]);
    box(of, [x-sx*.019, footH + colH / 2, 0], [wall + .04, colH, wall + .02]);
  }

  // Solids 3 and 4: top suspension bridge, horizontal back brace, and retracting felt damper bar.
  heavyTube(of, [0, height * .46, -.10], [width - 2 * wall, .034, .028]);
  box(of,[0,height*.46,-.10],[width-2*wall,.034,.028]);
  heavyTube(of, [0, height - .028, 0], [width, .056, .16]);
  // Felt damper bar just below the crowns (retracts back when pedal pressed)
  const dampMot = { channel: pedalCh, move: [0, 0, -2.4] };
  block('iron', [0, crownY - .14, -.092], [width - .12, .022, .016], dampMot);
  add('redFelt', [0, crownY - .14, -.078], { size: point([width - .12, .028, .014]) }, dampMot);
  weigh('redFelt', (width - .12) * .028 * .014);
  box(of,[0,height-.137,-.022],[width,.274,.204]);

  // Solid 5: right-side damper foot pedal and vertical pull-rod (blue).
  const pedX = halfW - .16;
  const pedPivot = [pedX, footH + .01, .02];
  const pedMot = { channel: pedalCh, pivot: point(pedPivot), roll: .26 };
  add('springSteel', [pedX, footH + .032, .14], { size: point([.09, .014, .24]) }, pedMot, 'blue');
  weigh('springSteel', .09 * .014 * .24);
  add('rubber', [pedX, footH + .042, .21], { size: point([.095, .010, .09]) }, pedMot, 'blue');
  weigh('rubber', .095 * .010 * .09);
  rod('springSteel', [halfW - .065, footH + .06, -.02], .0055, crownY - footH - .18, 'y',
    { channel: pedalCh, move: [0, -2.2, 0] }, 'blue');
  weigh('springSteel', Math.PI * .0055 * .0055 * (crownY - footH - .18));
  box('springSteel', [pedX + .03, (footH + crownY) / 2, .12], [.16, crownY - footH, .30]);

  // Solids 6..23 (18 individual hanging chime tubes): each breaks away as its own tube!
  const notes = tubes.map((p, i) => {
    if (parts[p.after] !== rack) throw Error('Tube without rack');
    const { sharp, x } = chromaticX(fit.low, i, tubes.length, span);
    const z = sharp ? -.044 : .044;
    return { p, i, sharp, x, z, bottom: crownY - p.length };
  });

  const outlets = [], voices = [];
  for (const row of notes) {
    const { p, i, x, z, bottom } = row, stock = fit.data.tubes[i];
    if (p.radius <= p.wall || bottom < footH + .04) throw Error('Tube clearance');
    const bore = 2 * (p.radius - p.wall);
    const sway = { channel: i, pivot: point([x, height - .05, z]), roll: .035 };
    // Suspension cord from top bridge to tube crown
    rod('nylon', [x, crownY + .008, z], .002, height - .056 - crownY, 'y', sway);
    // Hollow chime tube with solid brass top strike plug
    const outer = section(shop, { ...p, finish: p.of === 'brass' ? 'brassLacquered' : p.of },
      [x, bottom, z], [[0, bore], [p.length, bore]], false);
    shop.draw.at(-1).motion = sway;
    rod(p.of, [x, crownY - .014, z], p.radius + .001, .022, 'y', sway);
    weigh(p.of, Math.PI * p.radius * p.radius * .022);
    box(p.of, [x, (bottom+height-.048)/2, z], [2 * p.radius + .004, height-.048-bottom, 2 * p.radius + .004]);

    const ratio = speed(p.of, stock.of) * (p.radius / stock.radius) * (stock.length / p.length) ** 2;
    const decay = (material(stock.of).loss / material(p.of).loss) ** .12;
    voices.push({
      note: fit.low + i, part: p.bank + p.index, channel: i,
      ratio: +ratio.toFixed(12),
      controls: { pos: hardness(hammer, stock.head), damp: decay }
    });
    outlets.push([x, crownY, z]);
  }

  // The carriage indexes the wrist. At full stroke the shaft is upright
  // and the inner face of the rawhide head meets the crown.
  const { x, z, length:l, radius:r } = hammer;
  const y = crownY-.006, angle = .38;
  const wrist = [x,y-l,z];
  const motion = { vector:hammerVec, channel:pedalCh+1, pivot:point(wrist), roll:-angle, bias:-1 };
  shaft(hammer.stick,wrist,.006,l,'y',motion);
  rod(hammer.of,[x,y,z-.038],r,.076,'z',motion,'blue');
  weigh(hammer.of,Math.PI*r*r*.076);
  const front = l*Math.sin(angle)+.045;
  box(hammer.stick,[x,y-l/2+.002,z+(front-.01)/2],[2*r,l+.02,front+.01]);

  return fitted(fit.type, fit.model,
    { lengths: tubes.map(t => t.length) },
    outlets, voices,
    (note, force) => {
      const keys = keyFrame(notes.length, fit.low, note, force);
      const row = notes[Math.max(0, Math.min(notes.length - 1, note - fit.low))];
      const vec = [
        100 * (row.x - hammer.x),
        0,
        100 * (row.z + row.p.radius + .039 - hammer.z)
      ];
      return keys.concat(vec, [force,force]);
    });
}
