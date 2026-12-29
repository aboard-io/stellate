import { folds } from '../../parts/keyboardbellows/part.mjs';
import { join,run } from '../../parts/keyboardmanual/part.mjs';
import { fitted } from '../../tools/instruments/core.mjs';
import { keyFrame } from '../../parts/key/part.mjs';
export { reference } from '../../parts/reed/free.mjs';
import { drive } from '../../parts/reed/part.mjs';

const tongues=g=>g.all('reed').sort((a,b)=>a.bank.localeCompare(b.bank)||a.index-b.index);

export function compile(p,fit,g,shop) {
  const {block,shaft}=shop, f=p.wind, y=p.treble.height/2;
  const order=g.all('reed'), reeds=tongues(g), n=reeds.length, voices=[];
  // Individual tongue lifts, shared pump, combined button strokes, then bass translation.
  const translation=2*n+1;
  shop.hold('knee',{roll:90,tip:-90,seat:[y,y,f.length/2+.04],height:.55,span:.085,width:.19});
  const move={channel:n,move:[0,0,shop.cm(f.travel)]};
  for(const s of [1,-1]){
    const b=s>0?p.treble:p.bass, {width:w,height:h,depth:d,wall:t}=b;
    const a=s*f.length/2, z=a+s*d, mid=(a+z)/2, motion=s<0?move:undefined;
    for(const sign of [-1,1]){
      block(b.of,[0,y,mid+sign*(d-t)/2],[w-2*t,h-2*t,t],motion);
      block('blackLacquer',[sign*(w-t)/2,y,mid],[t,h,d],motion);
      block(b.of,[0,y+sign*(h-t)/2,mid],[w-2*t,t,d],motion);
      block('brass',[sign*(w/2-t),y,z+s*.0006],[.003,h-.008,.0012],motion);
      block('brass',[0,y+sign*(h/2-t),z+s*.0006],[w-.015,.003,.0012],motion);
    }
    run(shop,'leather',[[-.102,y+.103,z],[-.08,y+.103,z+s*.048],
      [0,y+.103,z+s*.06],[.08,y+.103,z+s*.048],[.102,y+.103,z]],.004,motion,.026);
    for(let j=-3;j<=3;j++)
      block('ebony',[j*.014,y-.099,z+s*.0006],[.006,.009+.021/(1+j*j),.0012],motion);
    for(let j=-3;j<=3;j++){
      block('maple',[j*.029,y,a+s*.017],[.023,.210,.022],motion);
      block('brass',[j*.029,y,a+s*.030],[.021,.21,.003],motion);
    }
    join(shop,b.of);
    // A button on the moving end shares the case translation and adds its own stroke.
    const bank=s<0?'left':'right';
    for(const r of reeds.filter(q=>q.bank===bank)){
      const key=p[r.after], i=reeds.indexOf(r), j=r.index;
      const u=(j%7-3)*.029+(Math.floor(j/7)%2-.5)*.012;
      const v=y+(Math.floor(j/7)-2.25)*.028;
      const act={channel:n+1+i,move:[0,0,-s*.48]};
      if(s<0) act.move[2]+=move.move[2];
      shaft(key.of,[u,v,z+(s<0?-key.height:0)],key.width/2,key.height,'z',act);
      shaft('brass',[u,v,z+(s>0?-key.length:0)],.002,key.length,'z',act);
      block('leather',[u,v,z-s*key.length],[.019,.016,.003],act);

      for(const sign of [-1,1]){
        // Each column carries two ranks an octave apart on a common plate.
        const length=sign<0?r.length:r.length/Math.SQRT2;
        const x=(j%7-3)*.029+sign*.005;
        const foot=.018+Math.floor(j/7)*(s<0?.041:.034);
        const face=a+s*(.0315+r.wall/2);
        const lift={channel:i,roll:s*.045,pivot:shop.point([x,foot,face])};
        if(s<0) lift.vector=translation;
        block(r.of,[x,foot+length/2,face],[r.width,length,r.wall],lift);
        shaft('brass',[x,foot,face-.0005],.001,.001,'z',motion);
      }
      const ref=fit.data[order.indexOf(r)];
      voices[i]={part:bank+j,note:fit.low+i,channel:i,ratio:drive(r,ref).damp};
    }
    join(shop,'brass');
  }
  folds(shop,f,y,f.length/2,n);
  shop.box(f.of,[0,y,0],[f.width+.008,f.depth+.008,f.length+.002]);
  for(const q of shop.draw) delete q.colour;
  return fitted(fit.type,fit.model,{},[[0,y,f.length/2],[0,y,-f.length/2]],voices,(note,force)=>{
    const row=keyFrame(n,fit.low,note,force);
    return [...row,force,...row.map((v,i)=>reeds[i].bank==='left'?
      (force*move.move[2]+v*.48)/(move.move[2]+.48):v),0,0,force*move.move[2]];
  });
}
