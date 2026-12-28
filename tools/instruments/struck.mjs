import { fitted, groups, speed, material } from './core.mjs';
import { shell } from '../../parts/tube/part.mjs';


export function reference(g, parts) {
  const mallets = g.all('mallet');
  const bars = g.all('bar').map(({ of, length, height, after }, i) => ({
    of, length, height, head: (mallets[i % mallets.length] ?? parts[after]).of
  }));
  const pipes = g.all('resonator').map(({ of, radius, wall, length }) =>
    ({ of, opening: radius - wall, length }));
  return { bars, pipes };
}

const degree = [0, .5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];

export const degreeAt = k => degree[k%12] + 7*Math.floor(k/12);

// A frame carries two rows. The same stations locate the keyboard,
// hammers, bars and resonators, whatever the spacing of the naturals.
export function bank(parts, fit, g, shop, keyboard) {
  const [stand] = g.all('frame'), bars = g.all('bar'), pipes = g.all('resonator');
  const { block, plank, box, lathe, weigh, shaft } = shop;
  const { width, height, depth, wall } = stand;
  if (bars.length < 2 || pipes.length !== bars.length) throw Error('Pair each bar with one tube');
  for (const x of [-1, 1]) {
    const at = [x * (width - wall)/2, height/2, 0];
    if (keyboard) {
      plank(stand.of, at, [wall, height, depth]);
      plank(stand.of, [at[0], height + .1, -.104], [wall, .2, .312]);
    }
    else {
      for (const z of [-1, 1]) block(stand.of, [at[0], at[1], z * (depth - wall)/2], [wall, height, wall]);
      block(stand.of, [at[0], height - wall/2, 0], [wall, wall, depth]);
      box(stand.of, at, [wall, height, depth]);
    }
  }
  if (keyboard) {
    plank(stand.of, [0, height + .008, .15], [width, .03, .19]);
    plank(stand.of, [0, height + .12, -.23], [width, .028, wall]);
    plank(stand.of, [0, height + .12, -.01], [width, .022, .016]);
    plank(stand.of, [0, height + .163, -.16], [width, .026, .01]);
  } else {
    for (const z of [-1, 1]) {
      const lift = z < 0 ? .034 : 0;
      plank(stand.of, [0, height + lift/2, z * .056], [width, .064 + lift, wall]);
      plank(stand.of, [0, height - .014, z * .16], [width, wall, .15]);
    }
  }
  const notes = bars.map((b, i) => {
    const pipe = pipes.find(p => parts[p.after] === b);
    if (!pipe) throw Error('Missing resonator ' + i);
    const key = degreeAt(i), sharp = !Number.isInteger(key);
    const x = keyboard ? (i / (bars.length-1) - .5) * (width - .12) :
      (key / degreeAt(bars.length-1) - .5) * (width - .12);
    const keyX = (key / degreeAt(bars.length-1) - .5) * (width - .12);
    const y = height + (keyboard ? .18 : .041 + (sharp ? .034 : 0));
    const z = keyboard ? -.12 : (sharp ? -1 : 1) * b.length/2;
    const hz = 440 * 2 ** ((fit.low + i - 69)/12);
    const nominal = fit.data.pipes[i].length;
    const length = Math.min(nominal, 343 / (4*hz)) * (pipe.length/nominal);
    if (pipe.radius <= pipe.wall || (keyboard && length > .152)) throw Error('Check resonator clearance');
    return { b, pipe, length, x, keyX, y, z, sharp, i };
  });

  // Keep a bank within the breakable member limit, including its action.
  const voices = [], outlets = [], mallets = g.all('mallet');
  if (!keyboard && !mallets.length) throw Error('Supply a mallet');
  groups(notes, 5, group => {
    const corners = [];
    for (const row of group) {
      const { b, pipe, length, x, y, z, i } = row;
      const motion = { channel: i, move: [0, -.14, 0] };
      block(b.of, [x, y, z], [b.width, b.height, b.length], motion);
      const r = pipe.radius, bottom = y - .028 - length;
      lathe(pipe.of, [x, bottom, keyboard ? z - .02 : z], [[.0001, 0], [r, 0], [r, length],
        [r-pipe.wall, length], [r-pipe.wall, pipe.wall], [.0001, pipe.wall]], null, null, 'y');
      weigh(pipe.of, shell(2*(r-pipe.wall), pipe.wall, length) + Math.PI*r*r*pipe.wall);
      outlets.push([x, y, z]);
      corners.push([x-b.width/2, bottom, z-b.length/2], [x+b.width/2, y+b.height/2, z+b.length/2]);
      const stock = fit.data.bars[i], tube = fit.data.pipes[i];
      const ratio = speed(b.of, stock.of) * (stock.length/b.length)**2 * (b.height/stock.height);
      const head = keyboard ? parts[b.after] : mallets[i % mallets.length];
      const opening = (r-pipe.wall) / tube.opening;
      const controls = {
        pos: (material(head.of).hard / material(stock.head).hard) ** .15,
        posZ: opening * (tube.length/pipe.length),
        damp: (material(tube.of).loss / material(pipe.of).loss) ** .12
      };
      voices.push({ note: fit.low + i, part: pipe.after, channel: i, ratio: +ratio.toFixed(12), controls });
      if (keyboard) corners.push(...keyboard(row, parts, shop));
      else if (parts[b.after] !== stand) throw Error('Bar without stand');
    }
    shop.bounds(group[0].b.of, corners, 0);
  });
  for (const [j, p] of mallets.entries()) {
    const at = [p.x, height + .122, p.z], motion = { vector: notes.length + 3*j };
    shaft(p.stick, at, .005, p.length, 'z', motion);
    shaft(p.of, [p.x, at[1] - p.radius, p.z], p.radius, p.radius*2, 'y', motion);
    shop.bounds(p.stick, [at, [p.x, at[1], p.z + p.length]], p.radius);
  }
  return fitted(fit.type, fit.model, { bars: bars.map(b => b.length),
    resonators: notes.map(n => n.length) }, outlets, voices, (note, force) => {
    const k = Math.min(notes.length - 1, Math.max(0, note - fit.low));
    const row = notes[k];
    return [...notes.map(n => n.i === k ? force : 0),
      ...mallets.flatMap((p, j) => k % mallets.length === j ?
        [100*(row.x-p.x), 100*force*(row.y + row.b.height/2 + p.radius - height - .122),
          100*(row.z-p.z)] : [0, 0, 0])];
  });
}

export const compile = (parts, fit, g, shop) => bank(parts, fit, g, shop);
