import { mouth } from '../reed/part.mjs';
import { cm } from '../../tools/instruments/core.mjs';

// Local y follows the staple. Keep the two blades on the same joint.
export function blades(shop,p,[x,y,z],tip) {
  const first=shop.draw.length;
  mouth({...shop,box(){}},p,0,0);
  for (const q of shop.draw.slice(first)) q.mount={x:cm(x),y:cm(y),z:cm(z),tip};
  const l=p.length+p.staple;
  shop.bounds(p.of,[[x,y,z],[x-l*Math.sin(tip),y+l*Math.cos(tip),z]],p.width/2);
}
