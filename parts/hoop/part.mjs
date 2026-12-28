import { material } from '../../tools/instruments/core.mjs';
import { shell } from '../tube/part.mjs';

// Both fittings share the shell's solid. Leave room for the opposite lug.
export function hardware(shop, hoop, r, bottom, h) {
  const { of, wall, height, lugs } = hoop;
  if (!Number.isInteger(lugs) || lugs > 32) throw Error('Check tension rods');
  const edge = r + wall;
  const metal = material(of).is === 'metal' ? of : 'nickelSilver';
  const span = h-bottom, heightUsed = Math.min(height, span/3);
  const inset = Math.min(.05, span/4), half = Math.min(.015, inset*.9);
  for (const y of [bottom, h - heightUsed + Math.min(.004, heightUsed/2)]) {
    shop.lathe(of, [0,y,0], [[r,0],[edge,0],[edge,heightUsed],[r,heightUsed],[r,0]], null, null, 'y');
    shop.weigh(of, shell(2*r, wall, heightUsed));
    for (let i = 0; i < lugs; i++) {
      const a = 2*Math.PI*i/lugs, x = Math.sin(a), z = Math.cos(a);
      const lug = y === bottom ? bottom + inset : h - inset;
      shop.shaft(metal, [edge*x,lug-half,edge*z], .007, 2*half);
      shop.shaft(metal, [edge*x,Math.min(y,lug),edge*z], .0025, Math.abs(y-lug)+heightUsed);
      shop.shaft(metal, [edge*x,y,edge*z], .005, heightUsed);
    }
  }
}

// A lossy rim takes energy out at the boundary. Scale by its cross section.
export function rimLoss(p, ref) {
  return (material(p.of).loss / material(ref.of).loss * (p.wall/ref.wall) * (p.height/ref.height)) ** .25;
}
