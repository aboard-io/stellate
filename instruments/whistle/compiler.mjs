import { pump } from '../../parts/keyboardbellows/part.mjs';
import { lips } from '../../parts/lips/part.mjs';
import { section } from '../../parts/tube/part.mjs';
import { fitted } from '../../tools/instruments/core.mjs';
import { join } from '../../parts/keyboardmanual/part.mjs';

export function reference(g,p) {
  const {mouth:m,slit}=p;
  return {volume:m.length*(m.radius-m.wall)**2,width:slit.width,length:slit.length};
}

export function compile(p,fit,g,shop) {
  const {chest:c,mouth:m,pair:b,slit:j}=p, y=.05;
  shop.hold('cradle',{height:1.42,seat:[0,y-c.height/2,c.depth/2],width:c.depth,span:c.width});
  shop.plank(c.of,[0,y,c.depth/2],[c.width,c.height,c.depth]);
  pump(shop,p.pump,y,0,0,c.of);
  const r=m.radius-m.wall, z=c.depth+m.length;
  section(shop,m,[0,y,c.depth],[[0,2*r],[m.length,2*r]],false,'z');
  for(const s of [-1,1]){
    const w=(b.width-j.width)/2;
    shop.block(j.of,[s*(w+j.width)/2,y,z+j.length/2],[w,.014,j.length]);
    shop.shaft('brass',[s*(c.width/2-.009),y,.012],.004,.002,'z');
  }
  join(shop,m.of);
  lips(shop,b,[2*b.radius,y,0]);
  for(const q of shop.draw.slice(-2)){
    q.mount={turn:Math.PI/2,z:shop.cm(z+j.length)};
    q.motion={channel:1,move:[0,q.motion==='upper'?.24:-.24,0]};
  }
  shop.box(b.of,[0,y,z+j.length+b.radius],[b.width,4*b.radius+b.gap+.0048,2*b.radius]);
  for(const q of shop.draw) delete q.colour;
  const now=reference(g,p),ref=fit.data;
  return fitted(fit.type,fit.model,{},[[0,y,z+j.length+2*b.radius]],
    [{part:'mouth',note:0,channel:0,ratio:Math.sqrt(ref.volume/now.volume),
      controls:{posY:now.width/ref.width,damp:now.length/ref.length}}],(note,f)=>{
      const diameter=.005-.002*Math.max(0,Math.min(1,(note-60)/36));
      const gap=Math.PI*diameter**2/(4*j.width);
      return [f,f*(gap-b.gap)/.0048];
    });
}
