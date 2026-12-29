import { bag } from '../../parts/bag/part.mjs';
import { section } from '../../parts/tube/part.mjs';
import { fingers } from '../../parts/windfinger/part.mjs';
import { finish } from '../../parts/windkeys/part.mjs';
import { collar } from '../../parts/windbow/part.mjs';
import { join } from '../../parts/keyboardmanual/part.mjs';
export { reference } from '../../parts/windkeys/part.mjs';
export const optional=['length','outlet','angle'];

export function compile(p,fit,g,shop) {
  const {bore:b,reservoir:a,blow}=p, y=b.length+.012;
  const drones=[p.tenor0,p.tenor1,p.bass];
  shop.hold('cradle',{height:1.12,seat:[-.62*a.length,y-a.radius-a.wall,0],width:.086,span:.074});
  bag(shop,a,drones,[0,y,0]);
  // The cover follows the hide. Keep the hide's mass and contact material.
  for(const q of shop.draw) if(q.motion==='bag') {
    q.of='redFelt';
    q.motion={channel:0,scale:[0,0,-.14]};
  }
  // Ferrules on the tuning joints, one more on the long drone.
  for(const [i,t] of drones.entries()){
    const x=-a.length*(.32+.44*(i+.5)/drones.length);
    const r=t.bore/2+t.wall;
    for(const f of i===2?[1/3,2/3]:[.5]){
      const h=y+a.radius*.65+t.length*f;
      shop.shaft(t.sleeve,[x,h,0],r+.002,.012);
      shop.shaft('silver',[x,h+.012,0],r+.001,.002);
    }
    const d=2*r;
    shop.weigh(t.sleeve,Math.PI*(.78**2-.25)*d*d*.042+Math.PI*(.7**2-.25)*d*d*.03);
  }
  join(shop,'ivorySubstitute');
  const stem=[-a.length*.19,y+a.radius*.48,0];
  section(shop,blow,stem,[[0,blow.bore],[blow.length,blow.bore]]);
  shop.shaft('rubber',[stem[0],stem[1]+blow.length,0],.009,.034);
  join(shop,blow.of);
  const r=at=>b.wall+(b.bore+(b.outlet-b.bore)*at/b.length)/2;
  section(shop,b,[0,0,0],[[0,b.outlet],[b.length,b.bore]]);
  collar(shop,'ivorySubstitute',0,0,r(b.length),.016);
  collar(shop,'silver',0,b.length-.027,r(0),.017);
  shop.shaft('ebony',[0,b.length-.01,0],.018,.039);
  join(shop,b.of);
  const ports=fingers(shop,g,p,at=>b.length-at,r);
  const result=finish(shop,g,fit,b,p.cane,[0,0,0],ports);
  for(const q of shop.draw) delete q.colour;
  return result;
}
