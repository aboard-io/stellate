import { material } from '../../tools/instruments/core.mjs';
import { shell } from '../tube/part.mjs';

// Both fittings share the shell's solid. Leave room for the opposite lug.
export function hardware(shop, hoop, r, bottom, h) {
  const { of, wall, height, lugs } = hoop;
  if (!Number.isInteger(lugs) || lugs > 32) throw Error('Check tension rods');
  const edge = r + wall;
  const metal = material(of).is === 'metal' ? of : 'nickelSilver';
  const span = h-bottom, heightUsed = Math.min(height, span/3);
  const inset = Math.min(.05, span/4), half = Math.min(hoop.collar ? .018 : .015, inset*.9);
  // Kick hoops carry a bent maple collar under the metal claws.
  if (hoop.collar) for (const y of [bottom,h-.038]) {
    shop.lathe('maple',[0,y,0],[[edge,0],[edge+.009,0],[edge+.009,.038],[edge,.038],[edge,0]],null,null,'y');
    shop.weigh('maple',shell(2*edge,.009,.038));
  }
  const post = hoop.collar ? edge+.009 : edge;
  for (const y of [bottom, h - heightUsed + Math.min(.004, heightUsed/2)]) {
    shop.lathe(of, [0,y,0], [[r,0],[edge,0],[edge,heightUsed],[r,heightUsed],[r,0]], null, null, 'y');
    shop.weigh(of, shell(2*r, wall, heightUsed));
    for (let i = 0; i < lugs; i++) {
      const a = 2*Math.PI*(i+(hoop.phase || 0))/lugs, x = Math.sin(a), z = Math.cos(a);
      const lug = y === bottom ? bottom + inset : h - inset;
      shop.shaft(metal, [post*x,lug-half,post*z], hoop.collar ? .0115 : .007, 2*half);
      shop.shaft(metal, [post*x,Math.min(y,lug),post*z], .0025, Math.abs(y-lug)+heightUsed);
      shop.shaft(metal, [post*x,y,post*z], hoop.collar ? .007 : .005, heightUsed);
    }
  }
}

// A lossy rim takes energy out at the boundary. Scale by its cross section.
export function rimLoss(p, ref) {
  return (material(p.of).loss / material(ref.of).loss * (p.wall/ref.wall) * (p.height/ref.height)) ** .25;
}
