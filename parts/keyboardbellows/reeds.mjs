import { manual } from '../keyboardmanual/part.mjs';
import { drive } from '../reed/part.mjs';
import { material } from '../../tools/instruments/core.mjs';

export function reference(g) {
  const [b] = g.all('keyboardbellows');
  return g.all('reed').map(r=>({player:r.of,length:r.length,width:r.width,thickness:r.wall,stroke:b.travel}));
}

// Two tongues on a plate, one key lifts their valve. The accordion
// pairs push and pull. The harmonium adds the lower octave instead.
export function reeds(shop,p,fit,g,y,z,octave) {
  const list=g.all('reed'), {block,shaft}=shop;
  return manual(shop,p,fit,({i,key,stock,count,pivot})=>{
    const r=list[i], x=(i-(count-1)/2)*p.manual.spacing*7/12;
    if(p[r.after]!==key) throw Error('Join reed plate to key');
    const lift = {channel:i,move:[0,.52,0]};
    const span = octave ? r.length*Math.SQRT2 : r.length;
    const center = z+(span-r.length)/2;
    block('aluminium',[x,y,center],[.0105,.002,span+.009]);
    for(const s of [-1,1]) {
      const l = r.length*(octave && s<0?Math.SQRT2:1);
      block(r.of,[x+s*.0025,y+.0015,z+l/2-r.length/2],[r.width,r.wall,l],
        {channel:i,pivot:shop.point([x,y+.0015,z-r.length/2]),roll:s*.038});
    }
    block('leather',[x,y+.006,center],[.01,.003,span],lift);
    shaft('brass',[x,y+.006,z],.0014,pivot[1]-y-.006,'y',lift);
    block('beech',[(x+pivot[0])/2,pivot[1],(pivot[2]+z)/2],[Math.abs(x-pivot[0])+.005,.006,pivot[2]-z],
      {channel:i,pivot:shop.point(pivot),roll:.06});
    const loss = material(stock.player).loss/material(r.of).loss;
    const {damp:ratio,posY}=drive(r,stock);
    return {part:r.bank+i,at:[x,y,z],ratio,controls:{
      pos:(p.wind.travel/stock.stroke)**.5*loss**.06*(stock.length/r.length)**.25/posY,
      posY:(r.length/stock.length)**.5*(stock.thickness/r.wall)**.25
    }};
  },5,1);
}
