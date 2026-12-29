import { material } from '../../tools/instruments/core.mjs';
import { shell } from '../tube/part.mjs';
import { hardware, rimLoss } from '../hoop/part.mjs';

export function drumShell(shop, p, bottom, hoop, ref) {
  const { radius: r, height, wall, of } = p, inside = r-wall;
  if (inside <= 0) throw Error('Shell thicker than its radius');
  shop.lathe(of, [0,bottom,0], [[r,0],[r,height],[inside,height],[inside,0],[r,0]], null, null, 'y');
  shop.weigh(of, shell(2*inside, wall, height));
  if (hoop) hardware(shop, hoop, r, bottom, bottom+height);
  const width = 2*(r + (hoop ? hoop.wall + (hoop.collar ? .019 : .007) : 0));
  if (hoop?.collar) {
    // Hardwood reinforcing rings at both bearing edges.
    for (const y of [bottom,bottom+height-.032]) {
      shop.lathe(of,[0,y,0],[[inside,0],[inside-.009,0],[inside-.009,.032],[inside,.032]],null,null,'y');
      shop.weigh(of,shell(2*(inside-.009),.009,.032));
    }
  }
  shop.box(of, [0,bottom+height/2,0], [width,height+(hoop?.collar ? .008 : 0),width]);
  return (material(of).loss/material(ref.shell).loss) * (height/ref.height) *
    (ref.thickness/wall) * (hoop && ref.hoop ? rimLoss(hoop,ref.hoop) : 1);
}
