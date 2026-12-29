import { fitted } from '../../tools/instruments/core.mjs';
import { join,run } from '../../parts/keyboardmanual/part.mjs';
import { tongue } from '../../parts/reed/free.mjs';
export { reference } from '../../parts/reed/free.mjs';

export function compile(p,fit,g,shop) {
  const {block,shaft}=shop, {comb:c,rack:b,shuttle:m}=p;
  const y=b.height, z=c.depth/2, step=.008, x=i=>(i-4.5)*step;
  const rail=b.height-.021;
  shop.hold('cradle',{height:1.42,seat:[0,rail-b.wall,0],width:.018,span:.083});
  shaft(b.of,[-b.width/2,rail,0],b.wall,b.width,'x');
  for(const s of [-1,1]){
    const a=s*b.width/2;
    run(shop,b.of,[[a,rail,0],[a,.025,-.074],[a,.014,-b.depth],
      [s*.058,.021,-b.depth-.018],[0,.025,-b.depth-.018]],b.wall);
    shaft('rubber',[a-.006,.025,-.074],.007,.012,'x');
    shaft(b.of,[s*.046,rail,0],.002,.011);
  }
  join(shop,b.of);
  block(c.of,[0,y,-z+.002],[c.width,c.height,.004]);
  for(let i=0;i<=10;i++) {
    const w=i===0||i===10?(c.width-10*step+c.wall)/2:c.wall;
    block(c.of,[(i-5)*step+Math.sign(i-5)*(w-c.wall)/2,y,.002],[w,c.height,c.depth-.004]);
  }
  join(shop,c.of);
  const voices=[],notes=[60,62,64,67,67,71,72,74,76,77,79,81,84,83,88,86,91,89,96,93];
  for(const [k,a] of g.all('plate').filter(q=>q.bank==='plates').entries()){
    const s=1-2*k, h=y+s*(c.height/2+a.wall);
    block(a.of,[0,h-s*a.wall/2,0],[a.width,a.wall,a.length]);
    for(let i=0;i<10;i++){
      const j=2*i+k, part='tongues'+j;
      const ratio=tongue(shop,p[part],fit.data[j],[x(i),h+s*.0001,-z+.002],j,s);
      // The third hole blow and second draw share G.
      if(j!==4) voices.push({note:notes[j],part,channel:j,ratio});
    }
    join(shop,a.of);
    const cover=p['covers'+k], t=cover.wall;
    block(cover.of,[0,y+s*(.010-t/2),-.002],[cover.width,t,cover.length]);
    block(cover.of,[0,y+s*.007,.008],[cover.width,.006,t]);
    for(const side of [-1,1]){
      block(cover.of,[side*.05,y+s*.007,-.002],[t,.006,cover.length]);
      shaft('chrome',[side*.046,y+s*.010-.0005,0],.002,.001);
    }
    join(shop,cover.of);
  }
  const motion={channel:20,move:[step*450,0,0]};
  shaft(m.of,[0,y,z],.004,m.length,'z',motion);
  shaft('brass',[0,y,z+.005],.005,.003,'z',motion);
  shop.box(m.of,[0,y,z+m.length/2],[step*9+.01,.01,m.length]);
  voices.sort((a,b)=>a.note-b.note);
  const result=fitted(fit.type,fit.model,{},[[0,y,-z]],voices,(n,f)=>{
    const i=(voices.findLast(v=>n>=v.note)??voices[0]).channel;
    const row=Array(21).fill(0);
    row[i]=f;
    row[20]=f*x(i>>1)/(4.5*step);
    return row;
  });
  for(const q of shop.draw) delete q.colour;
  return result;
}
