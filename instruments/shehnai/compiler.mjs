import { bell } from '../../parts/bell/part.mjs';
import { section } from '../../parts/tube/part.mjs';
import { mouth } from '../../parts/reed/part.mjs';
import { fingers } from '../../parts/windfinger/part.mjs';
import { finish } from '../../parts/windkeys/part.mjs';
import { collar } from '../../parts/windbow/part.mjs';
import { join } from '../../parts/keyboardmanual/part.mjs';
export { reference } from '../../parts/windkeys/part.mjs';
export const optional=['length','outlet','wall'];

export function compile(p,fit,g,shop) {
  const {bore:b,flare:f,cane}=p;
  const base=f.span+f.bead/2, top=base+b.length;
  const r=at=>b.wall+(b.bore+(b.outlet-b.bore)*at/b.length)/2;
  const y=at=>top-at;
  shop.hold('reed',{height:1.46,grip:[0,top+cane.staple+cane.length,0],
    seat:[0,y(.154),0],radius:r(.154)});
  section(shop,b,[0,base,0],[[0,b.outlet],[b.length,b.bore]]);
  for(const at of [0,.011,.262,.272]) collar(shop,f.of,0,y(at)-.006,r(at),.006);
  join(shop,b.of);
  const flare=bell(f,{bore:b.outlet,wall:f.wall},f.span);
  shop.lathe(f.finish,[0,base,0],flare.rings.map(([a,h])=>[a,-h]).reverse(),null,null,'y');
  shop.weigh(f.of,flare.volume);
  join(shop,f.of);
  mouth(shop,cane,top,r(0));
  const result=finish(shop,g,fit,b,cane,[0,0,0],fingers(shop,g,p,y,r));
  for(const q of shop.draw) delete q.colour;
  return result;
}
