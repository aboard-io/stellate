import { material } from '../../tools/instruments/core.mjs';

// The saddle sets the end of the speaking span. Its foot couples the
// string to the board. A tail or nut can use the same anchor geometry.
export const span = (p, parts) => Math.abs(parts[p.over].x - parts[p.from].x);
export const measure = ({ of, width, height, depth }) => ({ of, width, height, depth });

export function coupling(p, ref) {
  if (!ref) return 1;
  const compliance = a => a.height / (material(a.of).along * a.width * a.depth);
  return (compliance(ref)/compliance(p)) ** .125;
}

export function anchor(shop, p, dx, surface) {
  const top = p.y + p.height/2;
  const foot = surface ? surface(p.x) : p.y - p.height/2;
  shop.plank(p.of, [dx+p.x,(top+foot)/2,p.z], [p.width,top-foot,p.depth]);
}
