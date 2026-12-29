import { fitted, groups, material, point } from '../../tools/instruments/core.mjs';
import { degreeAt, keyCap, keyFrame } from '../key/part.mjs';
import { hardness } from '../hammer/part.mjs';
import { wire } from '../string/part.mjs';

// Close a rail, case panel or section of action around its actual mesh dimensions.
// Rod and lathe stations start at the foot, blocks at the center.
export function join(shop, of) {
  const corners = [];
  for (let i = shop.draw.length-1; i >= 0; i--) {
    const q = shop.draw[i];
    if (q.piece !== shop.solids.length-1) break;
    if (q.motion) q.colour ??= 'blue';
    function include(at, half) {
      const m = q.motion;
      for (const side of [-1,1]) {
        const corner = at.map((v,k)=>v+side*half[k]);
        corners.push(corner.map(v=>v/100));
        if (m?.move) corners.push(corner.map((v,k)=>(v+m.move[k])/100));
        if (m?.roll) {
          const [,y,z] = m.pivot, c = Math.cos(m.roll), s = Math.sin(m.roll);
          const dy = corner[1]-y;
          for (const dz of [at[2]-z-half[2],at[2]-z+half[2]])
            corners.push([corner[0]/100,(y+c*dy-s*dz)/100,(z+s*dy+c*dz)/100]);
        }
      }
    }
    if (q.size) include(q.at,q.size.map(v => v/2));
    else if (q.line) {
      for (const p of q.line) include(p,[q.radius,q.depth/2 || q.radius,q.radius]);
    } else {
      const axis = 'xyz'.indexOf(q.axis ?? 'y');
      for (const [r,h] of q.rings ?? [[q.rod[0],0],q.rod]) {
        include(q.at.map((v,j) => j === axis ? v+h : v),q.at.map((_,j) => j === axis ? 0 : r));
      }
    }
  }
  shop.bounds(of,corners,0);
}

export function run(shop, of, line, radius, motion, depth=2*radius) {
  shop.add(of,[0,0,0],{line:line.map(point), radius:shop.cm(radius),depth:shop.cm(depth)},motion);
  for (let i=1;i<line.length;i++)
    shop.weigh(of,Math.PI*radius*depth/2*Math.hypot(...line[i].map((v,j)=>v-line[i-1][j])));
}

export function manual(shop, parts, fit, play, groupSize=6, extra=0) {
  const keys = Object.values(parts).filter(p=>p.type==='key');
  const rail = parts[keys[0].after], low = fit.low, count = keys.length;
  const center = (degreeAt(low)+degreeAt(low+count-1))/2;
  const voices = [], outlets = [];
  groups(keys,groupSize,group=>{
    const first = voices.length;
    for (const key of group) {
      if (rail.type!=='keyboardmanual' || parts[key.after]!==rail) throw Error('Join keys to manual');
      const i = voices.length, note = low+i, degree = degreeAt(note);
      const sharp = !Number.isInteger(degree);
      const x = rail.x+(degree-center)*rail.spacing;
      const pivot = [x,rail.y,rail.z-(sharp ? rail.setback || 0 : 0)];
      keyCap(shop,key,pivot,i,sharp,[]);
      // Pale blue naturals keep the raised dark blue accidentals legible.
      if (!sharp) shop.draw.at(-1).colour = [.55,.73,.96];
      // The raised sharps have a narrow heel behind the naturals.
      if (sharp) shop.block(key.sharp,[x,rail.y+.002,pivot[2]-.003],
        [key.width*.47,rail.setback ? .016 : .021,.007],{channel:i,pivot:point(pivot),roll:.06});
      const { part, at, ratio, controls } = play({i,key,pivot,sharp,count,stock:fit.data[i]});
      outlets.push(at);
      voices.push({note,part,channel:i,ratio,controls});
    }
    const step = rail.spacing*7/12, w = step*group.length;
    shop.block(rail.of,[rail.x+(first-count/2)*step+w/2,rail.y-rail.height/2-.006,rail.z-(rail.setback ? rail.width/2 : 0)],
      [w,rail.height,rail.width]);
    join(shop,rail.of);
  });
  return fitted(fit.type,fit.model,{},outlets,voices,(note,force)=>
    keyFrame(count,low,note,force).concat(Array(extra).fill(force)));
}

export function stringStock(g,parts) {
  return g.all('string').map(({of,length,diameter,after})=>({of,length,diameter,tip:parts[after].of}));
}

export function stringVoice(shop,p,head,line,i,stock) {
  const ratio = wire(shop,p,line,i,stock,[]);
  const a = material(p.of), b = material(stock.of);
  const span = p.length/stock.length, loss = b.loss/a.loss;
  const stiffness = (a.along/b.along)*(p.diameter/stock.diameter)**4/span**2;
  return {part:p.bank+p.index,at:line[0],ratio,controls:{
    pos: hardness(head,stock.tip)*loss**.06/span**.18,
    posZ: stiffness**.18, damp: loss**.12*span**.25
  }};
}
