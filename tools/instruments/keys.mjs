import { bank } from '../../parts/bar/part.mjs';
export { reference } from '../../parts/bar/part.mjs';
import { degreeAt, keyCap } from '../../parts/key/part.mjs';
import { hammer, linkage } from '../../parts/hammer/part.mjs';
import { keyboard } from '../../parts/frame/part.mjs';

export const optional = ['clearance'];

export function compile(parts, fit, g, shop) {
  const [stand] = g.all('frame'), { height, width, clearance = .152 } = stand;
  keyboard(shop,stand,clearance);
  function place(b,i,count) {
    const key = degreeAt(i), sharp = !Number.isInteger(key);
    const x = (i/(count-1)-.5)*(width-.12), y = height+clearance+.028, z = -.12;
    const keyX = (key/degreeAt(count-1)-.5)*Math.min(width-.12,.658);
    return { sharp, pivot:[keyX,y-.15,.07], at:[x,y,z], mouth:[x,y-.028,z-.02], floor:height };
  }
  function action({ b, i, pivot, sharp, at:[x,y,z] }, corners) {
    const h = parts[b.after], k = parts[h.after];
    if (h.type !== 'hammer' || k.type !== 'key' || parts[k.after] !== stand)
      throw Error('Join frame, key, hammer and bar');
    keyCap(shop,k,pivot,i,sharp,corners,.019);
    linkage(shop,h,pivot,x,i,sharp);
    hammer(shop,h,[x,y-.045,z+h.length],i,false,corners);
    return h;
  }
  return bank(shop,parts,fit,g,place,action);
}
