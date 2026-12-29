import { section } from '../../parts/tube/part.mjs';
import { bell } from '../../parts/bell/part.mjs';
import { collar } from '../../parts/windbow/part.mjs';
import { keys,finish } from '../../parts/windkeys/part.mjs';
import { blades } from '../../parts/windkeys/double.mjs';
export { reference,enums } from '../../parts/windkeys/part.mjs';
export { optional } from '../../parts/windbow/part.mjs';

export function compile(parts,fit,g,shop) {
  const { stand:s,bore:b,crook:c,cane:p,flare:f }=parts;
  const { plank,pipe,shaft,lathe,draw,bounds,box,weigh }=shop;
  const h=s.height, r=b.bend, foot=h+s.lift+r, curve=Math.PI*r;
  const run=(b.length-b.bocal-f.span)/4-curve, top=foot+run;
  const length=b.bocal-p.length-p.staple;
  const x=i=>(2*i-3)*r;
  const diameter=at=>b.bore+(b.outlet-b.bore)*at/(b.length-f.span);
  const mounted = shop.hold('peg',{ grip:[0,top-length*.22+(p.length+p.staple)*Math.cos(2.22),0],height:1.46,
    seat:[2*r,foot-r-diameter(b.bocal+3*(run+curve)-curve/2)/2-g.all('windbow')[2].wall,0] });
  if (!mounted) plank(s.of,[0,h/2,0],[s.width,h,s.depth]);
  if (!mounted) for (const u of [-2*r,2*r]) {
    shaft('iron',[u,h,0],.006,s.lift);
    shaft('rubber',[u,h+s.lift-.034,0],.02,.03);
    box('iron',[u,h+s.lift/2,0],[.04,s.lift,.04]);
  }
  const line=Array.from({length:25},(_,i)=>{
    const t=i/24;
    return [x(0)-length*.74*t*t,top+length*(.29*Math.sin(t*Math.PI)-.22*t*t),0];
  });
  pipe({...c,inlet:diameter(b.bocal),bore:b.bore},line,length);
  bounds(c.of,line,.006);
  blades(shop,p,line.at(-1),2.22);

  for (const [i,turn] of g.all('windbow').entries()) {
    const a=b.bocal+(run+curve)*i, d=diameter(a), e=diameter(a+run);
    const up=i%2, u=x(i);
    section(shop,b,[u,foot,0],[[0,up?d:e],[run,up?e:d]]);
    collar(shop,b.sleeve,u,foot,(up?d:e)/2+b.wall,.022);
    collar(shop,b.sleeve,u,top-.022,(up?e:d)/2+b.wall,.022);
    const w=e+2*b.wall+.004;
    box(b.of,[u,foot+run/2,0],[w,run,w]);
    const path=Array.from({length:21},(_,j)=>{
      const t=j*Math.PI/20;
      return [u+r*(1-Math.cos(t)),up?top+r*Math.sin(t):foot-r*Math.sin(t),0];
    });
    const bore=diameter(a+run+curve);
    pipe({...turn,inlet:e,bore},path,curve);
    bounds(turn.of,path,bore/2+turn.wall);
  }
  for (const y of [foot+.13,top-.14]) {
    shaft(b.sleeve,[x(0),y,0],.004,6*r,'x');
    bounds(b.sleeve,[[x(0),y,0],[x(3),y,0]],.005);
  }
  const flare=bell(f,{bore:b.outlet,wall:f.wall},f.span);
  lathe(f.finish,[x(4),top,0],flare.rings);
  draw.at(-1).angle=-Math.PI/2;
  weigh(f.of,flare.volume);
  box(f.of,[x(4),top-f.span/2,0],[2*f.rim,f.span+f.bead,2*f.rim]);
  const ports=keys(shop,g,parts,at=>{
    const distance=(at-b.bocal)*(b.length-b.bocal-f.span)/(fit.data.span-b.bocal-f.span);
    const i=Math.floor(distance/(run+curve)), a=distance-i*(run+curve);
    if (a>run || i<0 || i>3) throw Error('Key on bend');
    return {x:x(i),y:i%2?foot+a:top-a,r:diameter(b.bocal+distance)/2+b.wall};
  });
  return finish(shop,g,fit,b,p,[x(4),top-f.span,0],ports);
}
