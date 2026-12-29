import { point } from '../../tools/instruments/core.mjs';

const degree = [0, .5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];

export const degreeAt = k => degree[k%12] + 7*Math.floor(k/12);

export function keyCap(shop, k, pivot, channel, sharp, corners, step = .016) {
  const [keyX,y,z] = pivot;
  const length = k.length * (sharp ? .62 : 1);
  shop.block(sharp ? k.sharp : k.of, [keyX, y + (sharp ? step : 0), z + length/2],
    [k.width * (sharp ? .52 : 1), k.height, length], { channel, pivot: point(pivot), roll: .06 });
  corners.push([keyX-k.width/2,y-k.height,z], [keyX+k.width/2,y+step+k.height,z+length]);
  return length;
}

export function keyFrame(count, low, note, force) {
  const active = Math.max(0, Math.min(count-1, note-low));
  return Array.from({ length: count }, (_, i) => i === active ? force : 0);
}

export function chromaticX(low, i, count, span) {
  const base = degreeAt(low);
  const top = degreeAt(low + count - 1) - base;
  const deg = degreeAt(low + i) - base;
  return {
    sharp: !Number.isInteger(degreeAt(low + i)),
    x: (deg / top - .5) * span
  };
}
