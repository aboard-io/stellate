import { join } from './part.mjs';
import { section } from '../tube/part.mjs';

// Hollow, telescoping legs with ferrules, sockets and rubber feet.
export function legs(shop,{width,depth,height,of,wall},finish='chrome') {
  for (const x of [-width/2,width/2]) for (const z of [-depth/2,depth/2]) {
    const leg = {of,finish,wall};
    shop.shaft('rubber',[x,0,z],.015,.028);
    section(shop,leg,[x,.022,z],[[0,.016],[.21,.016],[.212,.022],[height-.022,.022]]);
    for(const [y,r] of [[.2,.014],[height-.032,.02]])
      shop.shaft('aluminium',[x,y,z],r,height-y<.04 ? .032 : .018);
    join(shop,of);
  }
}
