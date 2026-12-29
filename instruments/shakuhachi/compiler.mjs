import { shell } from '../../parts/tube/part.mjs';
import { fingers } from '../../parts/windfinger/part.mjs';
import { finish } from '../../parts/windkeys/part.mjs';
export { reference } from '../../parts/windkeys/part.mjs';
export { optional } from '../../tools/instruments/woodwind.mjs';

export function compile(parts,fit,g,shop) {
  const { stand:s,bore:b,edge:p }=parts;
  const { plank,box,lathe,weigh,rod,pipe }=shop;
  const h=s.height, top=h+b.length, join=b.length*.49;
  const bore=y=>b.outlet+(b.bore-b.outlet)*y/b.length;
  const outer=y=>{
    const r=bore(y)/2+b.wall;
    return r+(b.flare/2-r)*Math.exp(-y/.069);
  };
  if (!shop.hold('reed',{ height:1.46 })) plank(s.of,[0,h/2,0],[s.width,h,s.depth]);
  if (shop.support) Object.assign(shop.support,{ grip:[0,top,0],seat:[0,h+join,0],radius:outer(join) });
  for (const [lo,hi] of [[0,join],[join,b.length]]) {
    const nodes=b.rings.filter(y=>y>lo && y<hi);
    const profile=[[outer(lo),0]];
    for (const y of nodes) {
      const r=outer(y);
      for (const [u,v] of [[-.006,0],[-.002,.0007],[0,.0018],[.002,.001],[.005,0]])
        profile.push([r+v,y+u-lo]);
      if (y<.1) {
        // The cut roots leave a row of dark eyes just below each node.
        for (let i=0;i<14;i++) {
          rod('walnut',[0,h+y-.004,r-.001],.0017,.0028,'z');
          shop.draw.at(-1).turn=i*Math.PI/7+y*30;
        }
      }
    }
    const l=hi-lo;
    profile.push([outer(hi),l]);
    for (let i=1;i<profile.length;i++) {
      const [r,u]=profile[i-1], [q,v]=profile[i], d=bore(lo+(u+v)/2);
      weigh(b.of,shell(d,(r+q-d)/2,v-u));
    }
    lathe(b.of,[0,h+lo,0],[...profile,[bore(hi)/2,l],[bore(lo)/2,0],profile[0]],null,null,'y');
    if (lo) {
      const r=outer(join);
      lathe('blackLacquer',[0,h+join,0],[[r,0],[r+.001,0],[r+.001,.012],[r,.012]],null,null,'y');
      weigh('blackLacquer',shell(2*r,.001,.012));
    }
    const d=2*outer(lo)+.004;
    box(b.of,[0,h+(lo+hi)/2,0],[d,l,d]);
  }
  const r=outer(b.length);
  const lip=[[-p.width/2,top,r-.001],[0,top-p.length,r],[p.width/2,top,r-.001]];
  pipe({...p,finish:p.of,bore:.001},lip,2*Math.hypot(p.width/2,p.length));
  shop.bounds(p.of,lip,.0016);
  return finish(shop,g,fit,b,p,[0,h,0],fingers(shop,g,parts,at=>top-at,at=>outer(b.length-at)));
}
