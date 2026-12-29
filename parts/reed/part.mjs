import { cm, speed } from '../../tools/instruments/core.mjs';

export function mouth(shop, p, top, radius) {
  const { box, block, shaft } = shop;
  if (p.type === 'jet') {
    if (p.crown) {
      const d = radius*1.16;
      const cap = radius < .0095 ? 'grenadilla' : p.of;
      shaft(cap, [0,top-p.crown,0], d, p.crown);
      shaft(cap, [0,top-.002,0], d*1.1, .002);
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
  if (!pair) {
    const r=radius, l=p.length;
    shop.lathe('ebony',[0,bottom,0],[[r,0],[r,l*.44],[r*.68,l*.85],[r*.49,l],
      [r*.24,l],[r*.52,0],[r,0]],null,null,'y');
    shop.weigh('ebony',Math.PI*l*r*r*(.44+.56*(1+.49+.49**2)/3-.4**2));
    for (const u of [.14,.32]) {
      const h=bottom+l*u, a=r+p.wall;
      shop.lathe('nickelSilver',[0,h,0],[[a,0],[a+.001,0],[a+.001,.005],[a,.005],[a,0]],null,null,'y');
      shop.weigh('nickelSilver',Math.PI*(2*a+.001)*.001*.005);
      shaft('nickelSilver',[-.008,h+.0025,a],.0018,.016,'x');
    }
  }
  if (pair) shaft('brass', [0, top, 0], p.width*.45, p.staple, 'y');
  for (const side of pair ? [-1, 1] : [-1]) {
    const z = side * (pair ? p.wall*.65 : radius+p.wall/2);
    block(p.of, [0, bottom + p.length/2, z], [p.width, p.length, p.wall],
      { channel: 0, pivot: [0, cm(bottom), cm(z)], roll: -side * .008 });
  }
  const height = pair ? p.length + p.staple : p.length;
  box(p.of, [0, bottom + p.length - height/2, 0],
    pair ? [p.width,height,p.width] : [2*radius+.007,height,2*radius+.01]);
}

export function drive(player,ref) {
  return {
    posY: (player.width/ref.width) ** .5,
    damp: player.type === 'jet' ? player.length/ref.length :
      speed(player.of, ref.player) * player.wall/ref.thickness * (ref.length/player.length)**2
  };
}
