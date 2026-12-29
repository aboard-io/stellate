import { section } from '../../parts/tube/part.mjs';
import { mouth } from '../../parts/reed/part.mjs';
import { collar } from '../../parts/windbow/part.mjs';
import { keys,finish } from '../../parts/windkeys/part.mjs';
export { reference,enums } from '../../parts/windkeys/part.mjs';
export { optional } from '../../tools/instruments/woodwind.mjs';

export function compile(parts,fit,g,shop) {
  const { stand:s,bore:b,lip:p }=parts;
  const h=s.height, top=b.length, join=top-b.rings;
  const r=b.bore/2+b.wall;
  const mounted = shop.hold('flute',{ grip:[0,h+s.lift+r,0],height:1.46,seat:[.086-top/2,h+s.lift,0],width:2*r });
  if (!mounted) shop.plank(s.of,[0,h/2,0],[s.width,h,s.depth]);
  if (!mounted) for (const x of [-s.width*.37,s.width*.37]) {
    shop.shaft('rubber',[x,h,0],.006,s.lift+.002);
    shop.box('rubber',[x,h+s.lift/2,0],[.012,s.lift+.004,.012]);
  }
  const place=shop.across(top/2,h+s.lift+r);
  const d=y=>b.outlet+(b.bore-.0008-b.outlet)*y/join;
  for (const [a,end] of [[0,join],[join,top]]) {
    section(shop,b,[0,a,0],[[0,a?b.bore:d(a)],[end-a,a?b.bore:d(end)]]);
    collar(shop,'silver',0,a,a?r:d(0)/2+b.wall,a?.012:.004);
    shop.box(b.of,[0,(a+end)/2,0],[2*r+.003,end-a,2*r+.003]);
  }
  mouth(shop,p,top,r);
  const ports=keys(shop,g,parts,at=>({x:0,y:top-at,r:d(top-at)/2+b.wall}));
  return finish(shop,g,fit,b,p,place([0,0,0]),ports);
}
