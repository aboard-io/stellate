import { point, material } from '../../tools/instruments/core.mjs';

export const hardness = (head, ref) => (material(head.of).hard/material(ref).hard)**.15;

// One shank and felt head. The hinge faces either a vertical wire or
// the underside of a bar. The hammer and key share one travel channel.
export function hammer(shop, h, root, channel, upright, corners) {
  const [x,y,z] = root, { radius:r, length:l } = h;
  const at = upright ? [x,y+l,z] : [x,y,z-l];
  const motion = { channel, pivot: point(root),
    roll: upright ? -Math.asin((z-r)/l) : .3043 };
  shop.shaft(h.stick, upright ? root : at, upright ? .002 : .0025, l, upright ? 'y' : 'z', motion);
  const size = upright ? [.011,.02,2*r] : [.011,2*r,.016];
  shop.block(h.of, at, size, motion);
  corners.push(root, at.map((v,i) => v-size[i]/2), at.map((v,i) => v+size[i]/2));
}

export function linkage(shop, h, pivot, x, channel, sharp) {
  // Fan out directly from each balance pin. The ordered endpoints
  // keep adjacent trackers separate, even with one key down.
  const [keyX,y,z] = pivot, back = -.04;
  const reach = z-back, r = .002;
  const motion = {channel,pivot:point(pivot),roll:.06};
  if (sharp) shop.block(h.stick,[keyX,y+.009,z-.004],[.006,.022,.006],motion);
  shop.add(h.stick,[0,0,0],{line:[point([keyX,y,z-(sharp ? .004 : 0)]),point([x,y,back])],radius:shop.cm(r)},motion);
  shop.weigh(h.stick,Math.PI*r*r*Math.hypot(x-keyX,reach));
  const lift = reach*Math.sin(.06);
  const travel = (back+.12-h.length)*-Math.tan(.3043);
  // The two sections telescope as the back of the key lifts the jack.
  shop.shaft(h.stick,[x,y,back],.0025,.055,'y',{channel,move:[0,100*lift,0]});
  shop.shaft(h.stick,[x,y+.05,back],.002,.052,'y',{channel,move:[0,100*travel,0]});
}
