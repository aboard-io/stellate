import { fitted } from '../../tools/instruments/core.mjs';
import { join } from '../../parts/keyboardmanual/part.mjs';
import { drumHead, profileShell, cushionRing } from '../../parts/wdrum/helpers.mjs';
import { disc } from '../../parts/cymbal/part.mjs';
import { section } from '../../parts/tube/part.mjs';
import { bell } from '../../parts/bell/part.mjs';
import { wire } from '../../parts/string/part.mjs';

export const optional=['length'];
export function compile(p,fit,g,shop) {
  const {rack:a,kettle:k,splash:c,lever:l}=p;
  const {shaft,block,point}=shop, y=.215, pivot=[0,.274,-.16];
  shop.hold('stand',{height:.81,width:a.depth,span:a.width});
  shop.plank(a.of,[0,a.height/2,0],[a.width,a.height,a.depth]);
  for(const s of [-1,1]){
    shaft('iron',[s*.437,a.height,pivot[2]],.008,pivot[1]-a.height);
    shaft('brass',[s*.437-.014,pivot[1],pivot[2]],.006,.028,'x');
  }
  join(shop,'iron');
  const dx=-.309, base=y-k.height;
  cushionRing(shop,'redFelt',[dx,a.height,0],.065,.032,base-a.height);
  profileShell(shop,k.of,[dx,base,0],[[0,.048],[.023,.081],[.065,.109],
    [.119,k.radius],[k.height,k.radius]],k.wall,{capBottom:true});
  join(shop,k.of);
  drumHead(shop,p.head,[dx,y,0],k.radius,'y',{channel:0,move:[0,-.07,0]},{rimRing:.005});
  join(shop,p.head.of);
  const cx=-.060;
  shaft('iron',[cx,a.height,0],.005,y-a.height);
  shaft('redFelt',[cx,y-.004,0],.013,.009);
  join(shop,'iron');
  // Put the cymbal on its own spindle. Strike halfway out, below the cup.
  const tilt={channel:0,pivot:point([cx,y+.008,0]),roll:.036};
  disc({...shop,lathe:(of,[,h],...args)=>shop.lathe(of,[cx,h,0],...args),
    box:()=>shop.box(c.of,[cx,y+.004,0],[2*c.radius,.027,2*c.radius])},c,y-.004,tilt,c);

  const horns=[],strings=[];
  for(const t of g.all('tube')){
    const i=t.index, x=.091+i*.071, b=p['bells'+i], v=p['pistons'+i];
    horns.push(x);
    const z=.109-t.length, h=.117;
    section(shop,t,[x,h,z],[[0,t.bore],[t.length,t.bore]],false,'z');
    const flare=bell(b,t,b.span);
    shop.lathe(b.finish,[x,h,.109],flare.rings,null,null,'z');
    shop.weigh(b.of,flare.volume);
    shaft('brass',[x,a.height,.053],v.casing/2,h-a.height+v.height);
    const press={channel:0,move:[0,-shop.cm(v.travel),0]};
    shaft(v.sleeve,[x,h+v.height,.053],.003,y-h-v.height-.004,'y',press);
    shaft('ivorySubstitute',[x,y-.004,.053],.011,.004,'y',press);
    join(shop,t.of);
  }
  for(const t of g.all('string')){
    const x=.307+t.index*.044, z=.173-t.length;
    strings.push(x);
    for(const end of [z,.173]){
      block('maple',[x,(y+a.height)/2,end],[.019,y-a.height,.013]);
      shaft('brass',[x,y,end],.003,.006);
    }
    wire(shop,t,[[x,y,z],[x,y,.053],[x,y,.173]],0,t,[]);
    join(shop,'maple');
  }

  // All eight strikers turn about one shaft. Set their reach from the contact plane.
  const action={channel:0,pivot:point(pivot),roll:.186};
  block(l.of,pivot,[l.width,l.height,l.depth],action);
  const handle=.038;
  block(l.of,[handle,pivot[1],.018],[.024,.023,.356],action);
  block('ebony',[handle,pivot[1],.168],[.037,.030,.056],action);
  const targets=[dx,cx,...horns,...strings];
  targets.forEach((x,i)=>{
    const tip=i===0?p.drum:i===1?p.metal:p['taps'+(i-2)];
    const z=pivot[2]+tip.length;
    const down=i>=2&&i<5?p['pistons'+(i-2)].travel:0;
    const depth=(pivot[1]-y+down-tip.length*Math.sin(action.roll))/Math.cos(action.roll);
    shaft(tip.stick??'maple',[x,pivot[1],pivot[2]],.004,tip.length,'z',action);
    shaft(tip.of,[x,pivot[1]-depth,z],tip.radius,depth,'y',action);
  });
  join(shop,l.of);
  for(const q of shop.draw) delete q.colour;
  return fitted(fit.type,fit.model,{},[[0,y,0]],[{part:'lever',note:0,ratio:1,channel:0}],(_,f)=>[f]);
}
