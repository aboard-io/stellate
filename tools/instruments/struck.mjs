import { bank } from '../../parts/bar/part.mjs';
export { reference } from '../../parts/bar/part.mjs';
import { degreeAt } from '../../parts/key/part.mjs';
import { mallet, travel } from '../../parts/mallet/part.mjs';
import { rails } from '../../parts/frame/part.mjs';

export function compile(parts, fit, g, shop) {
  const [stand] = g.all('frame'), mallets = g.all('mallet');
  if (!mallets.length) throw Error('Supply a mallet');
  rails(shop, stand);
  function place(b,i,count) {
    if (parts[b.after] !== stand) throw Error('Bar without stand');
    const key = degreeAt(i), sharp = !Number.isInteger(key);
    const x = (key/degreeAt(count-1)-.5)*(stand.width-.12);
    const y = stand.height+.041+(sharp ? .034 : 0), z = (sharp ? -1 : 1)*b.length/2;
    return { x,y,z, at:[x,y,z], suspend:true, mouth:[x,y-.028,z], floor:0 };
  }
  const result = bank(shop,parts,fit,g,place,({ i }) => mallets[i % mallets.length],
    (row,force) => travel(mallets,row,force,stand.height));
  mallets.forEach((p,i) => mallet(shop,p,stand.height,result.voices.length+3*i));
  return result;
}
