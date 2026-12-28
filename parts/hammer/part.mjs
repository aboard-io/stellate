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

export function linkage(shop, h, pivot, x, channel) {
  const [keyX] = pivot;
  shop.block(h.stick, [keyX, pivot[1], -.008], [.008, .008, .156],
    { channel, pivot: point(pivot), roll: .06 });
  shop.block(h.stick, [(x+keyX)/2, pivot[1], -.086], [Math.abs(x-keyX)+.006, .006, .006],
    { channel, move: [0, 1, 0] });
  shop.shaft(h.stick, [x, pivot[1], -.086], .002, .102, 'y', { channel, move: [0, 2.35, 0] });
}
