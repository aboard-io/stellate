import { anchor,span } from '../../parts/bridge/part.mjs';
import { courses,course,measure,stringFrame } from '../../parts/string/part.mjs';
import { skinResponse,strikeControls } from '../../parts/plucked/acoustics.mjs';
import { carve } from '../../parts/bowedneck/shop.mjs';
import { fitted } from '../../tools/instruments/core.mjs';
import { join } from '../../parts/keyboardmanual/part.mjs';

export function reference(g,p) {
  return {strings:courses(g).map(s=>measure(s,p)),player:p.bachi.of,at:p.bachi.at,
    skinOf:p.face.of,skinWall:p.face.wall,tension:p.face.tension,radius:p.body.depth/2};
}

export function compile(p,fit,g,shop) {
  const {body:b,head,nut,bachi:k}=p;
  const {width:w,depth:d,height:h,wall:t}=b;
  const dx=-(nut.x-head.length+p.tail.x+p.tail.width/2)/2;
  shop.hold('lap',{tip:0,seat:[dx-w/2+.013,h/2,d/2],width:h,height:.66});
  for(const s of [-1,1]){
    shop.block(b.of,[dx+s*(w-t)/2,h/2,0],[t,h-2*p.face.wall,d-2*t]);
    shop.block(b.of,[dx,h/2,s*(d-t)/2],[w,h-2*p.face.wall,t]);
  }
  join(shop,b.of);
  for(const skin of [p.face,p.back])
    shop.plank(skin.of,[dx,skin===p.face?h-skin.wall/2:skin.wall/2,0],[w,skin.wall,d]);
  for(const a of g.all('anchor')) anchor(shop,a,dx);
  const x=dx+nut.x;
  carve(shop,head.of,[x-head.length,.05],[x,.074],head.height,[.046,.04,.038,.029]);
  shop.box(head.of,[x-head.length/2,.062,0],[head.length+.005,.052,.046]);
  for(let i=1;i<=3;i++){
    const u=x-i*head.length/4,y=.074-i*.006,s=i===2?-1:1;
    shop.shaft('ivorySubstitute',[u,y,s>0?-.035:-.080],.004,.115,'z');
    shop.shaft('ebony',[u,y,s>0?.04:-.080],.011,.04,'z');
  }
  join(shop,'ebony');
  const controls={...strikeControls(k,fit.data),snap:skinResponse(p.face,d/2,fit.data)};
  const strings=courses(g);
  const voices=strings.map((s,i)=>({...course(shop,s,p,dx,i,3,fit.data.strings[i],true),controls}));
  // Crown the blade across its width and narrow it into a square grip.
  const u=dx+p.bridge.x-k.at*span(p.low,p), tip=.134;
  const split=tip+k.height*.57;
  // The post bears on the outside of the rim. Its square guide captures
  // the grip through the full stroke, without loading the playing skin.
  const a=p.guide, z=-d/2-a.depth/2, y=h-.018+a.height, r=k.wall/2;
  shop.block(a.of,[u,y-a.height/2,z],[a.width,a.height,a.depth]);
  shop.block(a.of,[u,y+a.depth/2,(z-a.depth/2-r-a.wall)/2],[a.width,a.depth,-z+a.depth/2-r-a.wall]);
  const side=r+a.wall/2;
  for(const sign of [-1,1]){
    shop.block('brass',[u+sign*side,y+a.depth/2,0],[a.wall,a.depth,k.wall]);
    shop.block('brass',[u,y+a.depth/2,sign*side],[k.wall+2*a.wall,a.depth,a.wall]);
  }
  join(shop,a.of);
  carve(shop,k.of,[u,tip],[u,split],.008,[k.width,.080,.045,.029,k.wall]);
  for(const q of shop.draw.slice(-2)) q.motion={channel:3,move:[-3.2,0,0]};
  shop.block('rosewood',[u,(split+tip+k.height)/2,0],[k.wall,tip+k.height-split,k.wall],
    {channel:3,move:[0,-3.2,0]});
  shop.box(k.of,[u,tip+(k.height-.032)/2,0],[k.wall,k.height+.032,k.width]);
  const top=a=>a.y+a.height/2;
  const wire=top(p.bridge)+k.at*(top(nut)-top(p.bridge));
  return fitted(fit.type,fit.model,{},[[dx,h,0]],voices,(n,f)=>{
    const row=stringFrame(voices,n,f);
    const i=Math.max(0,row.findIndex(v=>v>0));
    row[3]*=(tip-wire-strings[i].diameter/2-.0006)/.032;
    return row;
  });
}
