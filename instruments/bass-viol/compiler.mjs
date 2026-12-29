import { compile as build } from '../../parts/bowedneck/part.mjs';
import { stroke } from '../../parts/bowedneck/shop.mjs';
export { reference } from '../../parts/bowedneck/part.mjs';

function slots(rows,hole) {
  // Curl both ends toward the centerline, leaving the middle open.
  for (const row of rows) {
    if (!row[4]) continue;
    const t = (row[0]/100-hole.x)*2/hole.length;
    const z = 100*(hole.offset+.014*Math.sqrt(Math.max(0,1-t*t)));
    const w = 100*hole.width*(.45+.65*Math.abs(t)**8);
    row[3] = z-w;
    row[4] = z+w;
  }
}

function ties(s,p,g,floor,slope,run) {
  for (const q of g.all('stick')) {
    const u = run*(1-2**(-(q.index+1)/12));
    const x = p.nut.x+u, y = floor+slope*u;
    const w = (p.nut.depth+(p.board.depth-p.nut.depth)*u/p.board.width)/2;
    const path = Array.from({length:21},(_,i)=>{
      const a = i*Math.PI/10, h = Math.sin(a);
      return [x,y+(h>0 ? p.board.height*.47 : p.neck.height+p.board.height*.54)*h,w*Math.cos(a)];
    });
    stroke(s,q.of,path,q.radius);
  }
}

export function compile(p,fit,g,shop) {
  return build(p,fit,g,shop,{slots,ties,spread:.34});
}
export const optional = ['arch'];
