import { manual, join, run, stringVoice } from '../../parts/keyboardmanual/part.mjs';
import { hammer } from '../../parts/hammer/part.mjs';
import { wire } from '../../parts/string/part.mjs';
export { stringStock as reference } from '../../parts/keyboardmanual/part.mjs';
export const optional=['length','setback'];

export function compile(p,fit,g,shop) {
  const {block,shaft,point}=shop;
  const {action:a,case:c,harp:h,legs,latch}=p;
  const base=legs.height, seam=base+a.height, front=.5225, rear=front-1.045;
  const start=rear+c.depth, y=seam+.11;
  // Lower flight case, keybed and four removable tube legs.
  block(a.of,[0,base+a.wall/2,front-a.depth/2],[a.width,a.wall,a.depth]);
  block('beech',[0,base+.043,.27],[a.width-2*a.wall,.044,.46]);
  block('blackLacquer',[0,base+.041,front-.01],[a.width-2*a.wall,.04,.02]);
  for(const s of [-1,1]){
    block(a.of,[s*(a.width-a.wall)/2,base+(a.height+a.wall)/2,front-a.depth/2],
      [a.wall,a.height-a.wall,a.depth]);
    block('blackLacquer',[s*.566,.70875,.425],[.109,.0475,.155]);
  }
  join(shop,a.of);
  for(const s of [-1,1]) for(const side of [-1,1]){
    const x=s*legs.width/2,z=side*legs.depth/2;
    const height=side<0?seam:base;
    shaft('rubber',[x,0,z],.024,.026);
    const r=.019,t=legs.wall;
    shop.lathe(legs.of,[x,.026,z],[[r-t,0],[r,0],[r,height-.054],[r-t,height-.054]],null,null,'y');
    shop.weigh('iron',Math.PI*t*(2*r-t)*(height-.054));
    shaft('iron',[x,height-.028,z],.022,.028);
    if(side<0) block('beech',[x-.022*s,height+.021,z],[.074,.042,.076]);
    join(shop,legs.of);
  }
  // Upper case has an open center. The casting takes the string tension.
  for(const s of [-1,1]){
    block(c.of,[s*(c.width-c.wall)/2,seam+c.height/2,(start+rear)/2],[c.wall,c.height,c.depth]);
    block('aluminium',[s*(c.width/2-c.wall-.0045),seam+.005,(start+rear+c.wall)/2],[.009,.01,c.depth-c.wall]);
  }
  block(c.of,[0,seam+c.height/2,rear+c.wall/2],[c.width-2*c.wall,c.height,c.wall]);
  // The front rail leaves the hammer shanks free to rise.
  block(c.of,[0,seam+c.height-.031,start-c.wall/2],[c.width-2*c.wall,.062,c.wall]);
  join(shop,c.of);
  const z0=.263;
  for(const z of [z0+.022,z0-h.depth+.024])
    block(h.of,[0,y+.024,z],[h.width,h.height,h.wall]);
  for(const x of [-1,1]) block(h.of,[x*(h.width-h.wall)/2,y+.024,z0-h.depth/2+.023],
    [h.wall,h.height,h.depth-2*h.wall]);
  const cheek=(c.width-h.width)/2-c.wall, edge=(h.width+cheek)/2;
  for(const s of [-1,1]){
    block('beech',[s*edge,seam+.059,(start+rear)/2],[cheek,.098,.82]);
    block('blackLacquer',[s*edge,seam+.141,(start+rear)/2],[cheek,.066,.82]);
  }
  // A slotted casting supports the pickups beneath the tapered scale.
  for(let k=0;k<6;k++)
    block(h.of,[(k-2.5)*.19,y-.052,-.154],[.016,.026,.698]);
  for(const z of [-.49,.181])
    block(h.of,[0,y-.078,z],[1.206,.026,.019]);
  block('maple',[0,y-.011,z0],[h.width,.006,.024]);
  join(shop,h.of);
  const handles=[];
  for(const s of [-1,1]){
    const x=s*a.width/2,z=.24;
    for(const sign of [-1,1]) block(latch.of,[x+s*latch.depth/2,seam+sign*.02,z],
      [latch.depth,latch.height,latch.width]);
    const motion={dial:'LATCH',factor:1,move:[0,-4,0]};
    block(latch.of,[x+s*(latch.depth+.0025),seam,z],[.005,.045,.019],motion);
    handles.push({dial:'LATCH',at:point([x+s*.01,seam,z]),by:motion.move,motion});
    join(shop,latch.of);
  }
  const strings=g.all('string');
  // Staggered pickup shoes sit on a curved bridge, carried by the webs.
  run(shop,'maple',strings.map((w,i)=>[(i-(strings.length-1)/2)*.0138,y-.032,z0-w.length]),
    .012,undefined,.014);
  join(shop,'maple');
  const result=manual(shop,p,fit,({i,count,pivot,sharp,stock})=>{
    const w=strings[i], head=p[w.after], pickup=p['pickups'+i];
    const x=(i-(count-1)/2)*.0138, end=z0-w.length;
    const root=[x,y-head.radius-head.length*Math.sin(.3043)-.002,z0+.071];
    hammer(shop,head,root,i,false,[]);
    // Fan out from the evenly spaced stickers to the natural and sharp heels.
    // Bear on the underside of the round shank, allowing for both beveled edges.
    const contact=root[2]-.0082, heel=pivot[2]-(sharp ? .0065 : 0);
    const lift=(pivot[2]-contact)*Math.sin(.06);
    shaft('maple',[x,pivot[1]+.002,contact],.0028,root[1]-pivot[1]-.00438,'y',
      {channel:i,move:point([0,lift,0])});
    run(shop,'maple',[[x,pivot[1],contact],[pivot[0],pivot[1],heel-.004],[pivot[0],pivot[1],heel]],
      .002,{channel:i,pivot:point(pivot),roll:.06});
    shaft('iron',[x,y,z0+.006],.0016,.024);
    const radius=w.diameter/2;
    block('brass',[x,y-.004-radius/2,z0],[.01,.008-radius,.006]);
    shaft(pickup.of,[x,y-pickup.length,end],pickup.radius,pickup.length-radius);
    block(h.of,[x,y-.020,end],[.0138,.010,.020]);
    block('damperFelt',[x,y+.0055,z0-.017],[.009,.008,.012],{channel:i,move:[0,1.3,0]});
    const line=u=>[[u,y,z0],[u,y,(z0+end)/2],[u,y,end]];
    if(i>=15) wire(shop,w,line(x+.0023),i,stock,[]);
    return stringVoice(shop,w,head,line(i<15?x:x-.0023),i,stock);
  },7);
  for(const q of shop.draw) if(!q.motion?.dial) delete q.colour;
  return {...result,handles};
}
