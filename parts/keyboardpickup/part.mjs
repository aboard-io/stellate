import { material, speed } from '../../tools/instruments/core.mjs';
import { hammer, hardness } from '../hammer/part.mjs';
import { manual, join } from '../keyboardmanual/part.mjs';

export function reference(g,parts) {
  return g.all('keyboardpickup').map(({after,offset,gap})=>{
    const b = parts[after];
    return {of:b.of,length:b.length,height:b.height,head:parts[b.after].of,offset,gap};
  });
}

// Clamped rod or flat reed, struck from below. Place each pickup just
// beyond its free end. The tine carries a spring and a companion tone bar.
export function electric(shop,p,fit,g,at,tine) {
  const pickups = g.all('keyboardpickup'), {shaft,block} = shop;
  const [y,z] = at;
  return manual(shop,p,fit,({i,pivot,key,count,stock})=>{
    const pickup = pickups[i], b = p[pickup.after], head = p[b.after];
    if (p[head.after]!==key) throw Error('Pair key, hammer, beam and pickup');
    const x = (i-(count-1)/2)*p.manual.spacing*7/12;
    const hit = z-Math.min(.018,b.length*.45);
    const root = [x,y-head.radius-head.length*Math.sin(.3043)-b.height/2,
      hit+head.length*Math.cos(.3043)];
    hammer(shop,head,root,i,false,[]);
    block(head.stick,[(x+pivot[0])/2,pivot[1],(root[2]+pivot[2])/2],
      [Math.abs(x-pivot[0])+.007,.008,pivot[2]-root[2]],{channel:i,pivot:shop.point(pivot),roll:.06});
    shaft(head.stick,[x,pivot[1],root[2]],.0025,root[1]-pivot[1],'y',{channel:i,move:[0,.6,0]});
    block('aluminium',[x,y,z+.007],[.012,.018,.014]);
    const tip = z-b.length, move = {channel:i,pivot:shop.point([x,y,z]),roll:.014};
    if (tine) {
      shaft(b.of,[x,y,tip],b.height/2,b.length,'z',move);
      shaft('springSteel',[x,y,tip+.003],.0027,.007,'z',move);
      block(b.of,[x,y+.012,z-b.length/2],[b.width,.005,b.length+.022],move);
    } else {
      block(b.of,[x,y,z-b.length/2],[b.width,b.height,b.length],move);
      block('brass',[x,y,tip+.003],[b.width,.004,.006],move);
    }
    const nose = tip-pickup.gap, axis = y+pickup.offset;
    shaft(pickup.of,[x,axis,nose-pickup.length],pickup.radius,pickup.length,'z');
    block('beech',[x,y+.01,nose-pickup.length],[.012,.016,.012]);
    const span = b.length/stock.length, loss = material(stock.of).loss/material(b.of).loss;
    const ratio = speed(b.of,stock.of)*(stock.length/b.length)**2*(b.height/stock.height);
    return {part:pickup.after,at:[x,y,tip],ratio,controls:{
      pos:hardness(head,stock.head)*loss**.06/span**.2,
      posZ:(pickup.offset/stock.offset)*(stock.gap/pickup.gap)**.5,
      damp:loss**.12*span**.25
    }};
  },7);
}

// The wrap is a thin parabolic sheet over shaped end cheeks.
export function hood(shop,of,w,y,z,r,rise,wall) {
  const arch = [-w/2,w/2].map(x=>shop.point([x,r,rise]));
  shop.add(of,[0,y,z],{arch,side:1});
  shop.weigh(of,w*2*r*wall*(1+.66*(rise/r)**2));
  for(const s of [-1,1]) for(let i=0;i<20;i++) {
    const u = (i+.5)/10-1, h = rise*(1-u*u);
    shop.block(of,[s*(w-wall)/2,y+h/2,z+r*u],[wall,h,r/10]);
  }
  shop.box(of,[0,y+rise/2,z],[w,rise,2*r]);
}

export function pedal(shop,height) {
  shop.block('rubber',[0,.012,.13],[.084,.024,.23]);
  shop.block('chrome',[0,.034,.155],[.047,.02,.18]);
  shop.shaft('iron',[0,.024,.064],.006,height-.024);
  join(shop,'iron');
}
