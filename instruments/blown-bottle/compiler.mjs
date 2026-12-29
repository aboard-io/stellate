import { fitted,material } from '../../tools/instruments/core.mjs';
import { section } from '../../parts/tube/part.mjs';
import { join } from '../../parts/keyboardmanual/part.mjs';

export const optional=['length','fill'];
// Integrate the cylindrical body, shoulder and throat as truncated cones.
function measure(b) {
  const r=b.radius-b.wall;
  const profile=[[0,2*r],[.116,2*r],[.129,2*r-.005],[.164,.019],[b.length,.017]];
  const volume=profile.slice(1).reduce((sum,[h,d],i)=>{
    const [y,a]=profile[i];
    return sum+Math.PI*(h-y)*(a*a+a*d+d*d)/12;
  },-Math.PI*r*r*b.wall);
  return {profile,volume,r};
}
export function reference(g) {
  return g.all('resonator').map(b=>measure(b).volume-b.fill/1e6);
}
export function compile(p,fit,g,shop) {
  const {shelf:s,rail,nozzle:j}=p, list=g.all('resonator'), n=list.length;
  const x=i=>s.width*((i+.5)/n-.5), top=s.height+list[0].length;
  shop.hold('stand',{height:.93,width:s.depth,span:s.width});
  shop.plank(s.of,[0,s.height/2,0],[s.width,s.height,s.depth]);
  const voices=list.map((b,i)=>{
    const {profile,r,volume}=measure(b), water=b.fill/1e6;
    section(shop,b,[x(i),s.height,0],profile,true);
    const lip=.014;
    shop.lathe(b.of,[x(i),top-.007,0],[[.0111,0],[lip,.002],[lip,.006],[.0111,.007]],null,null,'y');
    shop.weigh(b.of,.005*Math.PI*(lip**2-.0111**2));
    const height=water/(Math.PI*r*r);
    if(height>.116-b.wall) throw Error('Fill reaches the shoulder');
    const level=s.height+b.wall;
    shop.rod('glass',[x(i),level,0],r-.0001,height,'y',null,[.09,.49,.42]);
    // Water has a Room shader, but is carried by the glass solid.
    shop.draw.at(-1).of='water';
    shop.weigh('glass',water*1000/material('glass').density);
    shop.box(b.of,[x(i),s.height+b.length/2,0],[b.radius*2,b.length,b.radius*2]);
    return {part:'bottles'+i,note:fit.low+i,channel:i,ratio:Math.sqrt(fit.data[i]/(volume-water))};
  });
  const z=-.048, h=top+.006;
  for(const sgn of [-1,1]) shop.shaft('brass',[sgn*rail.length/2,s.height,z],.005,h-s.height);
  section(shop,rail,[-rail.length/2,h,z],[[0,rail.bore],[rail.length,rail.bore]],false,'x');
  join(shop,rail.of);
  const motion={channel:n,move:[shop.cm(x(n-1)),0,0]};
  shop.shaft('rubber',[-.011,h,z],.009,.022,'x',motion);
  for(const sign of [-1,1])
    shop.block(j.of,[0,h+sign*.002,z+.008+j.length/2],[j.width,j.wall,j.length],motion);
  shop.box(j.of,[0,h,z+.018],[x(n-1)*2+.024,.018,.06]);
  return fitted(fit.type,fit.model,{},list.map((_,i)=>[x(i),top,0]),voices,(note,f)=>{
    const i=Math.max(0,Math.min(n-1,note-fit.low));
    const row=Array(n+1).fill(0);
    row[i]=f;
    row[n]=f*x(i)/x(n-1);
    return row;
  });
}
