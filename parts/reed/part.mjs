import { cm, speed } from '../../tools/instruments/core.mjs';

export function mouth(shop, p, top, radius) {
  const { box, block, shaft } = shop;
  if (p.type === 'jet') {
    if (p.crown) {
      const d = radius*1.16;
      shaft(p.of, [0,top-p.crown,0], d, p.crown);
      shaft(p.of, [0,top-.002,0], d*1.1, .002);
      box(p.of, [0,top-p.crown/2,0], [2.2*d,p.crown,2.2*d]);
    }
    const at = [0, top - p.at, radius + p.wall];
    const size = [p.width, p.length, p.wall];
    block(p.of, at, size);
    shaft('ebony', [0, at[1], radius + p.wall], p.length*.35, p.wall, 'z');
    box(p.of, at, size);
    return;
  }
  if (![1, 2].includes(p.blades)) throw Error('One or two blades');
  top -= p.seat || 0;
  const pair = p.blades === 2, bottom = pair ? top + p.staple : top - p.length;
  if (pair) shaft('brass', [0, top, 0], p.width*.45, p.staple, 'y');
  for (const side of pair ? [-1, 1] : [-1]) {
    const z = side * (pair ? p.wall*.65 : radius);
    block(p.of, [0, bottom + p.length/2, z], [p.width, p.length, p.wall],
      { channel: 0, pivot: [0, cm(bottom), cm(z)], roll: -side * .008 });
  }
  const height = pair ? p.length + p.staple : p.length;
  box(p.of, [0, bottom + p.length - height/2, pair ? 0 : -radius],
    [p.width, height, pair ? p.width : p.wall]);
}

export function drive(player,ref) {
  return {
    posY: (player.width/ref.width) ** .5,
    damp: player.type === 'jet' ? player.length/ref.length :
      speed(player.of, ref.player) * player.wall/ref.thickness * (ref.length/player.length)**2
  };
}
