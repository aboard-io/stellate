import { section, shell } from '../tube/part.mjs';
import { bell } from '../bell/part.mjs';
import { keys, finish } from '../windkeys/part.mjs';
import { cm } from '../../tools/instruments/core.mjs';
export { reference, enums } from '../windkeys/part.mjs';
export const optional = ['length','outlet','bocal','fold','rise','wall','lift','rings'];

function arc(x,y,r,start,angle) {
  return Array.from({length:17},(_,i)=>{
    const a = start+angle*i/16;
    return [x+r*Math.cos(a),y+r*Math.sin(a),0];
  });
}

function beak(shop,p,at,up) {
  const { lathe, shaft, block, weigh, box } = shop;
  const [x,y] = at, l=p.length, r=p.width*.8, axis=up?'y':'x';
  const along = (u,z=0)=>[x+(up?0:u),y+(up?u:0),z];
  const profile = [[.003,0],[.006,0],[r,l*.48],[r,l*.87],[r*.87,l],[.006,l],[.003,0]];
  lathe('rubber',at,up ? profile.map(([v,u])=>[v,l-u]).reverse() : profile,null,null,axis);
  weigh('rubber',Math.PI*r*r*l*.62);
  block(p.of,along(l/2,-r),up?[p.width,l,p.wall]:[l,p.width,p.wall],
    {channel:0,pivot:along(up?l*.3:l*.7,-r).map(cm),[up?'roll':'turn']:up?.025:-.025});
  for (const f of [.58,.76]) {
    const u = l*(up?1-f:f);
    lathe('brass',along(u),[[r,0],[r+.001,0],[r+.001,.005],[r,.005]],null,null,axis);
    weigh('brass',shell(2*r,.001,.005));
    shaft('brass',along(u,r),.0018,.005,'z');
  }
  box('rubber',along(l/2),up?[2*r,l,2*r+.007]:[l,2*r,2*r+.007]);
}

export function collar(shop,of,x,y,r,width=.009) {
  shop.lathe(of,[x,y,0],[[r-.0002,0],[r+.0015,0],[r+.0015,width],[r-.0002,width]],null,null,'y');
  shop.weigh(of,shell(2*r,.0015,width));
}

export function compile(parts,fit,g,shop) {
  const { stand,bore:b,cane:p,bow,flare:f,neck } = parts;
  const { bounds, shaft, plank, pipe, box, draw, weigh, lathe } = shop;
  const h=stand.height, R=bow?.radius||0, x=-R, bx=R;
  const angle=bow?.tilt||0, curve=R*Math.PI;
  const bottom=bow?h+stand.lift+R:h+f.span+f.bead/2, top=bottom+b.length-b.bocal-curve-f.span;
  const split=b.length-f.span;
  const diameter = at=>b.bore+(b.outlet-b.bore)*at/split;
  const radius = at=>diameter(at)/2+b.wall;
  const y = at=>top+b.bocal-at;
  // A strap takes the load at a ring on the upper stack. A floor
  // peg instead bears on the underside of the return bend.
  const mounted = shop.hold('strap',{ height:1.46,
    grip:bow ? [x-4*(neck.fold||0)-neck.length-p.length,top+neck.rise,0] : [0,top+b.bocal,0] });
  if (!mounted) plank(stand.of,[0,h/2,0],[stand.width,h,stand.depth]);
  else if (shop.support.type === 'peg') {
    shop.support.seat = [0,bottom-R-diameter(split-curve/2)/2-bow.wall,0];
  } else {
    const at = b.bocal+.33*(top-bottom);
    Object.assign(shop.support,{ seat:[x,y(at),0], radius:radius(at), offset:f.rim+.015 });
  }
  if (bow) {
    if (!mounted) {
      shaft('iron',[0,h,0],.005,stand.lift);
      shaft('rubber',[0,h+stand.lift-b.outlet*.6,0],b.outlet*.53,b.outlet*.35);
      box('iron',[0,h+stand.lift/2,0],[b.outlet*1.1,stand.lift,b.outlet*1.1]);
    }
    const turn=arc(0,bottom,R,Math.PI,Math.PI);
    pipe({...bow,inlet:diameter(split-curve),bore:b.outlet},turn,curve);
    bounds(bow.of,turn,b.outlet/2+bow.wall);
    const end=bottom+stand.lift*.95;
    shaft(b.sleeve,[x,end,0],.004,2*R,'x');
    bounds(b.sleeve,[[x,end,0],[bx,end,0]],.005);
  }
  const metal = b.sleeve;
  const start = split-curve;
  const joints=[start,...[b.rings??[]].flat().sort((a,b)=>b-a),b.bocal];
  for (let i=1;i<joints.length;i++) {
    const a=joints[i-1], c=joints[i], l=a-c;
    section(shop,b,[x,y(a),0],[[0,diameter(a)],[l,diameter(c)]]);
    collar(shop,metal,x,y(a),radius(a));
    const w=2*radius(a)+.003;
    box(b.of,[x,y(a)+l/2,0],[w,l,w]);
  }

  const bellX = bx;
  const stem = bow?f.span*.46:0, flareLength=f.span-stem;
  if (stem) {
    section(shop,f,[bx,bottom,0],[[0,b.outlet],[stem,b.outlet*1.12]]);
    collar(shop,metal,bx,bottom,b.outlet/2+f.wall);
    // A ferrule covers the miter between the bell and the upright.
    const overlap=b.outlet*.56*Math.sin(angle)+.002;
    collar(shop,metal,bx,bottom+stem-overlap,b.outlet*.56+f.wall,2*overlap);
    const w=b.outlet*1.12+2*f.wall+.003;
    box(f.of,[bx,bottom+stem/2,0],[w,stem+2*overlap,w]);
  }
  const throat=b.outlet*(stem?1.12:1), lip=f.rim-f.bead;
  const profile=bell({...f,distance:[.25,.5,.72,.86,.95,.99],
    radius:[.05,.13,.26,.43,.65,.85].map(v=>throat/2+(lip-throat/2)*v)},
    {bore:throat,wall:f.wall},flareLength);
  const base=bottom+stem;
  const tilt=bow?Math.PI/2-angle:-Math.PI/2;
  lathe(f.finish,[bellX,base,0],profile.rings);
  draw.at(-1).angle=tilt;
  weigh(f.of,profile.volume);
  const end=[bellX+flareLength*Math.cos(tilt),base+flareLength*Math.sin(tilt),0];
  box(f.of,[(bellX+end[0])/2,(base+end[1])/2,0],
    [2*f.rim+Math.abs(end[0]-bellX),Math.abs(end[1]-base)+2*f.rim*Math.sin(angle)+f.bead,2*f.rim]);

  if (bow) {
    // The neck centerline is a cubic, with a horizontal tenon at the mouth.
    const l=b.bocal-p.length, rise=neck.rise, run=neck.length;
    const loop=neck.fold||0;
    const points=Array.from({length:21},(_,i)=>{
      const t=i/20,u=1-t;
      return [x-4*loop-run*(u**3+3*u*u*t*.47),top+rise*(u**3+3*u*u*t)+3*u*t*t*neck.lead,0];
    });
    if (loop) {
      const drop=(l-run-2*Math.PI*loop)/2;
      points.push(...arc(x-3*loop,top-drop,loop,Math.PI,Math.PI),
        ...arc(x-loop,top,loop,Math.PI,-Math.PI));
      points.push([x,top-.003,0]);
    }
    pipe({...neck,inlet:b.bore,bore:diameter(b.bocal)},points,l);
    collar(shop,metal,x,top-.013,radius(b.bocal),.02);
    const [u,v]=points[0];
    shaft('cork',[u,v,0],b.bore*.6,.022,'x');
    bounds(neck.of,points,radius(b.bocal)+.003);
    beak(shop,p,[u-p.length,v,0],false);
  } else {
    const l=b.bocal-p.length;
    section(shop,b,[0,top,0],[[0,diameter(b.bocal)],[l,b.bore]]);
    collar(shop,metal,0,top,radius(b.bocal));
    bounds(b.of,[[0,top,0],[0,top+l,0]],radius(b.bocal)+.002);
    beak(shop,p,[0,top+l,0],true);
  }
  if (stem && g.all('pad').some(p=>parts[p.after].after==='flare')) {
    // Wire cage over the large cups, with felt bump stops.
    const z=throat/2+.022;
    for (const side of [-1,1]) {
      const u=bx+side*throat*.37;
      shaft(metal,[u,bottom,z],.0025,stem);
      for (const v of [bottom,bottom+stem]) {
        shaft(metal,[u,v,.012],.0025,z-.012,'z');
        shaft(metal,[Math.min(u,bx),v,z],.0025,Math.abs(u-bx),'x');
      }
    }
    for (const p of g.all('pad').filter(p=>parts[p.after].after==='flare')) {
      const v=bottom+p.at-fit.data.span+f.span;
      shaft(metal,[bx-throat*.37,v,z],.0025,throat*.74,'x');
      shaft('redFelt',[bx,v,z-.006],.004,.006,'z');
    }
    box(metal,[bx,bottom+stem/2,z/2],[throat,stem+.006,z+.006]);
  }
  if (g.all('pad').some(p=>p.bank==='bottom')) {
    // Long low-note rods run from the left pinky table down to the bow.
    const z = -radius(start)-.006;
    const lo=bottom+.026, hi=bottom+(top-bottom)*.56;
    for (const v of [lo,hi]) {
      shaft(metal,[x,v,z],.003,-z,'z');
      shaft(metal,[x-.012,v,z],.003,.024,'x');
    }
    const bass=g.all('pad').filter(p=>['bottom','bell'].includes(p.bank));
    for (let i=0;i<4;i++) {
      const u=x+(i-1.5)*.007;
      shaft(metal,[u,lo,z],.00135,hi-lo);
      const motion={channel:g.all('pad').indexOf(bass[i])+1,move:[0,0,.32]};
      shop.block(metal,[u,hi-.008,z-.004],[.006,.019,.003],motion);
      shaft('rubber',[u-.003,hi-.014,z-.006],.002,.006,'x',motion);
    }
    box(metal,[x,(lo+hi)/2,z/2],[.033,hi-lo+.01,-z+.02]);
  }
  const ports=keys(shop,g,parts,(at,row)=>{
    if (row.after==='flare') at+=b.length-fit.data.span;
    else at=b.bocal+(at-b.bocal)*((start-b.bocal)/(fit.data.span-f.span-curve-b.bocal));
    if (at>=split && at<split+stem) return {x:bx,y:bottom+at-split,r:b.outlet/2*(1+.12*(at-split)/stem)+f.wall};
    if (at<b.bocal || at>start) throw Error('Key outside straight run: '+at);
    return {x,y:y(at),r:radius(at)};
  });
  return finish(shop,g,fit,b,p,end,ports);
}
