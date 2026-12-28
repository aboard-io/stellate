import { material, speed } from '../../tools/instruments/core.mjs';

export function disc(shop, p, h, motion, ref) {
  const { radius:r, rise, of } = p;
  shop.lathe(of, [0,h,0], [[.002,rise],[r*.2,rise],[r*.3,rise/2],[r,0]], motion, null, 'y');
  shop.weigh(of, Math.PI*r*r*p.wall);
  shop.box(of, [0,h+rise/2,0], [2*r,rise,2*r]);
  return { ratio: speed(of,ref.of) * (ref.radius/r)**2 * (p.wall/ref.wall),
    loss: material(of).loss/material(ref.of).loss };
}
