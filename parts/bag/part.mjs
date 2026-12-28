// Stopped pipes with single reeds seated inside the stocks.
import { shell } from '../tube/part.mjs';

export function bag(shop, p, drones, [x, y, z]) {
  const r = p.radius, l = p.length;
  shop.lathe(p.of, [x - l, y, z], [[.002, 0], [r * .8, .02],
    [r, l * .38], [r * .9, l * .72], [.018, l]], 'bag');
  shop.lathe(p.of, [x - l, y, z],
    [[r + p.wall, l * .38], [r * .97 + p.wall, l * .48]], 'bag', 'blue');
  shop.box(p.of, [x - l / 2, y, z], [l, 2 * r, 2 * r]);
  shop.weigh(p.of, 2 * Math.PI * r * l * p.wall);
  // The stocks share a support. Keep it one breakable member even
  // for a bank of drones (a Room body has at most 24 members).
  const ends = [];
  for (const [i, tube] of drones.entries()) {
    const at = x - l * (.32 + .44 * (i + .5) / drones.length), base = y + r * .65;
    const d = tube.bore + 2 * tube.wall;
    shop.rod(p.reed, [at, base - .025, z], tube.bore * .38, .032);
    shop.rod(tube.sleeve, [at, base, z], d * .78, .042);
    shop.rod(tube.finish, [at, base, z], d / 2, tube.length);
    shop.rod(tube.sleeve, [at, base + tube.length - .03, z], d * .7, .03);
    ends.push([at - .78*d, base, z - .78*d], [at + .78*d, base + tube.length, z + .78*d]);
    shop.weigh(tube.of, shell(tube.bore, tube.wall, tube.length));
  }
  if (ends.length) shop.bounds(drones[0].of, ends, 0);
}
