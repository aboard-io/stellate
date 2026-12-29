import { section } from '../../parts/tube/part.mjs';
import { collar } from '../../parts/windbow/part.mjs';
import { keys,finish } from '../../parts/windkeys/part.mjs';
import { blades } from '../../parts/windkeys/double.mjs';
export { reference,enums } from '../../parts/windkeys/part.mjs';
export { optional } from '../../tools/instruments/woodwind.mjs';

export function compile(parts,fit,g,shop) {
  const { stand:s,bore:b,cane:p,crook:c }=parts;
  const { plank,box,bounds,pipe }=shop;
  const h=s.height, tip=.83, len=b.length-c.length-p.staple-p.length;
  const top=h+len, span=len-b.bell;
  if (!shop.hold('reed',{ height:1.46 })) plank(s.of,[0,h/2,0],[s.width,h,s.depth]);
  // Turn the pear back in toward the opening.
  const pear=[[0,.54],[.06,.72],[.17,.92],[.29,1],[.4,.98],[.53,.85],[.7,.59],[.83,.49],[1,b.outlet/b.flare]];
  section(shop,b,[0,h,0],pear.map(([u,v])=>[u*b.bell,v*b.flare]));
  collar(shop,'ivorySubstitute',0,h,b.flare*.31+b.wall,.004);
  const d=b.flare+2*b.wall;
  box(b.of,[0,h+b.bell/2,0],[d,b.bell,d]);
  const bore=y=>b.outlet+(b.bore-b.outlet)*(y-h-b.bell)/span;
  let y=h+b.bell;
  for (const end of [h+b.rings,top]) {
    section(shop,b,[0,y,0],[[0,bore(y)],[end-y,bore(end)]]);
    collar(shop,'silver',0,y,bore(y)/2+b.wall,.006);
    const w=bore(y)+2*b.wall+.003;
    box(b.of,[0,(y+end)/2,0],[w,end-y,w]);
    y=end;
  }
  collar(shop,'silver',0,top-.014,b.bore/2+b.wall,.014);
  const r=c.length/tip;
  const line=Array.from({length:13},(_,i)=>[r*(Math.cos(tip*i/12)-1),top+r*Math.sin(tip*i/12),0]);
  pipe({...c,inlet:b.bore},line,c.length);
  bounds(c.of,[[0,top-.014,0],...line],.009);
  if (shop.support) Object.assign(shop.support,{ grip:[line.at(-1)[0]-(p.length+p.staple)*Math.sin(tip),line.at(-1)[1]+(p.length+p.staple)*Math.cos(tip),0],
    seat:[0,h+len*.48,0],radius:bore(h+len*.48)/2+b.wall });
  blades(shop,p,line.at(-1),tip);
  const ports=keys(shop,g,parts,at=>{
    const y=h+b.length-at;
    return {x:0,y,r:bore(y)/2+b.wall};
  });
  return finish(shop,g,fit,b,p,[0,h,0],ports);
}
