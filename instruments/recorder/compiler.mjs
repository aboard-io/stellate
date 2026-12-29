import { shell } from '../../parts/tube/part.mjs';
import { fingers } from '../../parts/windfinger/part.mjs';
import { finish } from '../../parts/windkeys/part.mjs';
import { cm } from '../../tools/instruments/core.mjs';
export { reference } from '../../parts/windkeys/part.mjs';
export const optional=['length','bell','outlet','rings','angle'];

export function compile(parts,fit,g,shop) {
  const { stand:s,bore:b,lip:p }=parts;
  const { plank,box,block,lathe,weigh,add,point }=shop;
  const h=s.height, top=h+b.length, y=at=>top-at;
  const shoulder=y(b.rings), foot=h+b.bell;
  if (!shop.hold('reed',{ height:1.46 })) plank(s.of,[0,h/2,0],[s.width,h,s.depth]);
  const bore=at=>b.bore+(b.outlet-b.bore)*at/b.length;
  const r=at=>bore(at)/2+b.wall;
  if (shop.support) Object.assign(shop.support,{ grip:[0,top,0],seat:[0,y(b.length*.53),0],radius:r(b.length*.53) });
  // Turn the beads and sockets with the joint they reinforce.
  function joint(lo,hi,profile) {
    const a=bore(top-lo), c=bore(top-hi), l=hi-lo;
    weigh(b.of,shell((a+c)/2,b.wall,l));
    const edge=profile.map(([f,t])=>[r(top-lo-l*f)+t,l*f]);
    lathe(b.of,[0,lo,0],[...edge,[c/2,l],[a/2,0],edge[0]],null,null,'y');
    for (let i=1;i<edge.length;i++) {
      const [u,x]=edge[i-1], [v,y]=edge[i];
      weigh(b.of,Math.PI*(((u+v)/2)**2-r(top-lo-(x+y)/2)**2)*(y-x));
    }
    const w=2*Math.max(...edge.map(q=>q[0]));
    box(b.of,[0,(lo+hi)/2,0],[w,l,w]);
  }
  joint(h,foot,[[0,.005],[.08,.006],[.16,.005],[.32,.001],[.54,0],[.81,0],[.87,.002],[.94,.002],[1,.001]]);
  joint(foot,shoulder,[[0,.001],[.025,.002],[.06,0],[.92,0],[.97,.002],[1,.001]]);
  joint(shoulder,top-.027,[[0,.002],[.07,.004],[.13,.002],[.2,.001],[.84,.001],[1,.0005]]);
  // Flatten the tip of the beak across the windway.
  add(b.of,[0,0,0],{line:[0,.0055,.015,.028].map(x=>point([x,0,0])),
    radius:cm(r(0)),inlet:cm(.008),depth:cm(.0112)});
  shop.draw.at(-1).mount={y:cm(top),tip:-Math.PI/2,turn:Math.PI/2};
  weigh(b.of,.027*.018*.009);
  block('ebony',[0,top,0],[p.width,.0005,p.wall]);
  block(p.of,[0,y(p.at),r(0)+.001],[p.width+.003,p.length*2,.0015]);
  block('ebony',[0,y(p.at),r(0)+.0019],[p.width,p.length,.0006]);
  box(b.of,[0,top-.024,0],[.027,.049,.03]);
  return finish(shop,g,fit,b,p,[0,h,0],fingers(shop,g,parts,y,r));
}
