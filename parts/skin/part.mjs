import { material } from '../../tools/instruments/core.mjs';

export function membrane(shop, head, r, h, motion, ref) {
  shop.shaft(head.of, [0,h,0], r, head.wall, 'y', motion);
  shop.box(head.of, [0,h+head.wall/2,0], [2*r,head.wall,2*r]);
  return ref.radius/r * Math.sqrt((head.tension/ref.tension) * (ref.wall/head.wall) *
    (material(ref.of).density/material(head.of).density));
}
