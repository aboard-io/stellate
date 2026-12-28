// Stopped pipes with single reeds seated inside the stocks.
import { drone } from '../tube/part.mjs';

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
    shop.rod(p.reed, [at, base - .025, z], tube.bore * .38, .032);
    drone(shop,tube,[at,base,z],ends);
  }
  if (ends.length) shop.bounds(drones[0].of, ends, 0);
}
