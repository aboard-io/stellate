import { fitted } from '../../tools/instruments/core.mjs';
import { fingers } from '../../parts/windfinger/part.mjs';
import { section } from '../../parts/tube/part.mjs';
import { join } from '../../parts/keyboardmanual/part.mjs';

export const optional=['angle'];
export function reference(g,p) {
  const {vessel:v,windway:j}=p;
  return {volume:v.length*(v.radius-v.wall)**2,width:j.width,length:j.length};
}

export function compile(p,fit,g,shop) {
  const {vessel:v,windway:j}=p, h=.055, l=v.length;
  const r=t=>v.wall+(v.radius-v.wall)*Math.sin(Math.PI*t/l)**.47*(1+.19*(.5-t/l));
  const rows=Array.from({length:19},(_,i)=>[l*i/18,2*Math.max(.0001,r(l*i/18)-v.wall)]);
  section(shop,v,[-l/2,h,0],rows,true,'x');
  join(shop,v.of);
  shop.hold('cradle',{seat:[0,h-v.radius,0],height:1.41,span:.043,width:.016});
  // Leave a narrow slot between the two cheeks, ending at the labium.
  const x=-.006, z=v.radius-.003, t=j.wall;
  for(const side of [-1,1]){
    shop.block(j.of,[x,h+side*(.001+t/2),z+j.length/2],[j.width,t,j.length]);
    shop.block(j.of,[x+side*(j.width-t)/2,h,z+j.length/2],[t,.002,j.length]);
  }
  shop.block('ebony',[x,h+.004,z+.006],[.009,.0006,.007]);
  join(shop,j.of);
  shop.across(l/2,h);
  const holes=fingers(shop,g,p,at=>l-at,r);
  const ref=fit.data, now=reference(g,p);
  const ratio=Math.sqrt(ref.volume/now.volume);
  // Closed holes in bank order. The subholes lower C5 to A4.
  const masks=[
    4095,2047,3071, // A4 through B4
    1023,959,895,863,831,799,815,783,779,775,773,771,
    769,641,513,257,1,0 // C6 through F6
  ];
  return fitted(fit.type,fit.model,{},[[x,h,z]],[
    {part:'vessel',note:0,channel:0,ratio,controls:{damp:j.length/ref.length,posY:j.width/ref.width}}
  ],(n,f)=>{
    let k=n-69;
    while(k<0) k+=12;
    while(k>=masks.length) k-=12;
    return [f,...holes.map((_,i)=>masks[k]>>i&1?f:0)];
  });
}
