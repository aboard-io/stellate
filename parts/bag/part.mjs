// Two stopped pipes with single reeds. Both stocks enter the same skin.
import { shell } from '../tube/part.mjs';

export function bag(shop, p, drones, [x, y, z]) {
  const r = p.radius, l = p.length;
  shop.lathe(p.of, [x - l, y, z], [[.002, 0], [r * .8, .02],
    [r, l * .38], [r * .9, l * .72], [.018, l]], 'bag');
  shop.lathe(p.of, [x - l, y, z],
    [[r + p.wall, l * .38], [r * .97 + p.wall, l * .48]], 'bag', 'blue');
  shop.box(p.of, [x - l / 2, y, z], [l, 2 * r, 2 * r]);
  shop.weigh(p.of, 2 * Math.PI * r * l * p.wall);
  for (const [i, tube] of drones.entries()) {
    const at = x - l * (.36 + i * .36), base = y + r * .65;
    const d = tube.bore + 2 * tube.wall;
    shop.rod(p.reed, [at, base, z], d, .05);
    shop.rod(tube.finish, [at, base, z], d / 2, tube.length);
    shop.rod(tube.sleeve, [at, base + tube.length - .03, z], d * .7, .03);
    shop.box(tube.of, [at, base + tube.length / 2, z], [2 * d, tube.length, 2 * d]);
    shop.weigh(tube.of, shell(tube.bore, tube.wall, tube.length));
  }
}
