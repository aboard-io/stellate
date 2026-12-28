import { bend, shell } from '../tube/part.mjs';

export function valve(shop, p, tube, x, y) {
  const { rod, pipe, weigh, box } = shop;
  const i = p.number - 1, length = p.add[i], r = p.bend[i];
  const leg = (length - Math.PI * r) / 2;
  const a = p.height / 2, d = p.casing / 2;
  const top = y + a, button = top + p.travel + p.rise;
  rod(p.of, [x, y - a, 0], d, p.height);
  weigh(p.of, shell(p.piston, d - p.piston / 2, p.height));
  weigh(p.sleeve, shell(p.piston, tube.wall, p.height - p.travel));
  for (const h of [y - a, top - p.stem])
    rod(p.sleeve, [x, h, 0], d + tube.wall, p.stem);
  rod(p.of, [x, top, 0], p.piston * .42, p.rise - p.stem);
  rod(p.stop, [x, top + p.rise - p.stem, 0], p.button * .4, p.stem / 3);
  rod(p.sleeve, [x, top - p.travel, 0], p.stem / 2,
    button - top + p.travel, 'y', i);
  rod(p.sleeve, [x, button, 0], p.button / 2, p.stem / 2, 'y', i);
  rod('rubber', [x, button + p.stem / 2, 0], p.button / 2,
    p.stem, 'y', i, 'blue');
  rod(p.spring, [x, button + p.stem, 0], p.stem / 2,
    shop.rail - button - p.stem + .006, 'y', i);
  box(p.of, [x, (shop.rail + y - a) / 2, 0],
    [2 * d, shop.rail - y + a, 2 * d]);
  shop.buttons[i] = [x, button + p.stem, 0];

  // The short loop comes out towards us. Its first leg is inside the port.
  const dir = i ? 1 : -1;
  const h = i === 1 ? y : y - 2 * r - tube.ferrule * 1.25;
  const start = i === 1 ? 0 : x, end = start + dir * leg;
  const path = [[start, h, 0], ...bend(end, h, 0, r, dir, 0),
    [start, h + 2 * r, 0]];
  const points = i === 1 ? path.map(([z, y]) => [x, y, z]) : path;
  pipe(tube, points, length);
  for (const height of [h, h + 2 * r]) {
    if (i !== 1) rod(p.sleeve, [x + dir * (leg - .006) - .006, height, 0],
      tube.ferrule / 2, .012, 'x');
  }
  const span = leg + r + tube.ferrule / 2;
  box(tube.of, [x + (i === 1 ? 0 : dir * span / 2), h + r, i === 1 ? span / 2 : 0],
    [i === 1 ? tube.ferrule : span, 2 * r + tube.ferrule, i === 1 ? span : tube.ferrule]);
}
