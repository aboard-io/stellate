import { fitted,cm } from '../../tools/instruments/core.mjs';
import { section } from '../../parts/tube/part.mjs';
import { voice } from '../../parts/windkeys/part.mjs';
export { optional } from '../../tools/instruments/woodwind.mjs';

export function reference(g,{lip:p}) {
  const pipes=g.all('tube').map(({of,length:span,bore,wall})=>({of,span,bore,outlet:bore,wall}));
  return { pipes,low:65,length:p.length,width:p.width };
}

export function compile(parts,fit,g,shop) {
  const { stand:s,lip:p }=parts, ref=fit.data;
  const { plank,shaft,box,lathe,block,weigh,draw }=shop;
  const h=s.height, pipes=g.all('tube'), width=b=>b.bore+2*b.wall;
  const binding=.0009;
  const span=pipes.reduce((a,b)=>a+width(b)+2*binding,0);
  const top=h+s.lift+Math.max(...pipes.map(b=>b.length));
  const radius=Math.max(...pipes.map(width))/2;
  const mounted = shop.hold('cradle',{ grip:[0,top,0],height:1.46,seat:[0,top-.093,-radius-.013],span:span*.55,width:.024 });
  if (!mounted) plank(s.of,[0,h/2,0],[s.width,h,s.depth]);
  if (!mounted) for (const x of [-span*.4,span*.4]) {
    shaft('walnut',[x,h,-radius-.005],.004,top+.021-h);
    box('walnut',[x,(h+top+.021)/2,-radius-.005],[.008,top+.021-h,.008]);
  }
  // Two pairs of splints with a separate binding around each pipe.
  const ties=[top-.026,top-.089];
  for (const y of ties) for (const sign of [-1,1])
    plank('walnut',[0,y,sign*(radius+.001)],[span,.008,.003]);
  const ends=[],voices=[];
  let edge=-span/2;
  for (const [i,b] of pipes.entries()) {
    const r=width(b)/2,x=edge+binding+r,base=top-b.length;
    edge+=2*(r+binding);
    section(shop,b,[x,base,0],[[0,b.bore],[b.length,b.bore]],true);
    for (const y of ties) {
      lathe('yarn',[x,y,0],[[r,0],[r+binding,0],[r+binding,.005],[r,.005]],null,null,'y');
      weigh('yarn',2*Math.PI*r*binding*.005);
    }
    shaft('cork',[x,base+b.wall,0],b.bore/2,.005);
    box(b.of,[x,top-b.length/2,0],[2*(r+binding),b.length,2*(r+binding)]);
    ends.push([x,top,0]);
    const part=Object.keys(parts).find(k=>parts[k]===b);
    voices.push({note:ref.low+i,part,channel:0,...voice(b,ref.pipes[i],p,1,ref)});
  }
  const rail=top+.021;
  shaft('nickelSilver',[-span/2,rail,-radius-.005],.002,span,'x');
  const slide={channel:1,move:[1,0,0]};
  shaft('brass',[0,rail,-radius-.005],.004,.015,'z',slide);
  block(p.of,[0,rail-.007,0],[p.width,.015,p.length],slide);
  block('rubber',[0,rail-.015,0],[p.width,p.wall+.004,.004],{vector:1});
  for (const q of draw) if (q.motion) q.colour='blue';
  box('nickelSilver',[0,rail-.005,-radius/2],[span,.026,.027]);
  return fitted(fit.type,fit.model,{},ends,voices,(note,force)=>{
    const i=Math.max(0,Math.min(ends.length-1,note-ref.low));
    return [force,force*cm(ends[i][0]),-force*.2,0];
  });
}
