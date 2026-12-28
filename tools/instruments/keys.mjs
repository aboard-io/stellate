export { reference, degreeAt } from './struck.mjs';
import { bank } from './struck.mjs';
import { point } from './core.mjs';

export function keyCap(shop, k, pivot, channel, sharp) {
  const [keyX,y,z] = pivot;
  const length = k.length * (sharp ? .62 : 1);
  shop.block(sharp ? k.sharp : k.of, [keyX, y + (sharp ? .016 : 0), z + length/2],
    [k.width * (sharp ? .52 : 1), k.height, length], { channel, pivot: point(pivot), roll: .06 });
  return length;
}

function action({ b, x, keyX, y, z, i, sharp }, parts, shop) {
  const h = parts[b.after], k = parts[h.after];
  if (h.type !== 'hammer' || k.type !== 'key' || parts[k.after]?.type !== 'frame')
    throw Error('Join frame, key, hammer and bar');
  const pivot = [keyX, y - .15, .07], channel = i;
  const length = keyCap(shop, k, pivot, channel, sharp);
  shop.block(h.stick, [keyX, pivot[1], -.008], [.008, .008, .156],
    { channel, pivot: point(pivot), roll: .06 });
  shop.block(h.stick, [(x+keyX)/2, pivot[1], -.086], [Math.abs(x-keyX)+.006, .006, .006],
    { channel, move: [0, 1, 0] });
  shop.shaft(h.stick, [x, pivot[1], -.086], .002, .102, 'y', { channel, move: [0, 2.35, 0] });
  // Front hinge. The far corner just touches the descending bar at full travel.
  const root = [x, y - .045, z + h.length];
  const strike = { channel, pivot: point(root), roll: .3043 };
  shop.shaft(h.stick, [x, root[1], z], .0025, h.length, 'z', strike);
  shop.block(h.of, [x, root[1], z], [.011, 2*h.radius, .016], strike);
  return [[keyX - k.width/2, pivot[1] - k.height, z - .01],
    [keyX + k.width/2, y, .07 + length]];
}

export const compile = (parts, fit, graph, shop) => bank(parts, fit, graph, shop, action);
