import { cm, fitted } from '../../tools/instruments/core.mjs';
import { windFit } from '../tube/part.mjs';
import { vents } from '../hole/part.mjs';
import { drive } from '../reed/part.mjs';

export { reference, enums } from '../../tools/instruments/woodwind.mjs';
// Use a little less drive for a longer or lossier path. Preserve the
// model's own bore, reed, noise and jet maps at the frozen reference.
export function voice(b,ref,player,vent,playerRef=ref) {
  const { ratio,...air } = windFit(b,ref,vent);
  air.pos *= (ratio/air.breath)**.08;
  return { ratio,controls:{ ...air,...drive(player,playerRef) } };
}

export function finish(shop,g,fit,b,player,end,ports) {
  const ref = fit.data;
  const sound=voice(b,ref,player,ports.length ? vents(ports)/ref.vent : 1);
  const tables = ports.length ? { holes:ports.map(p=>p.at), diameters:ports.map(p=>p.diameter),
    registerKey:ports.map(p=>+(p.role==='register')) } : {};
  if (ports.length!==ref.masks.length || ref.grips.length<12) throw Error('Check fingering');
  for (const q of shop.draw) if (q.motion) q.colour='blue';
  return fitted(fit.type,fit.model,tables,[end],
    [{note:0,part:player.after,channel:0,...sound}],(note,force)=>{
      let n = note-ref.low;
      while (n<0) n+=12;
      while (n>=ref.grips.length) n-=12;
      return [force,...ref.masks.map(mask=>+(!!(mask&ref.grips[n]))*force)];
    });
}

// One axle per row. Work in the plane of the open cups and rotate the
// assembly about its own tube. A pad carries its leather, arm and touch.
export function keys(shop,g,parts,port) {
  const { shaft, block, bounds, draw, lathe, weigh } = shop;
  const ports = g.all('pad');
  for (const row of g.all('windkeys')) {
    const pads = ports.filter(p=>parts[p.after]===row);
    const seats = pads.map(p=>port(p.at,row));
    const first = draw.length, a = row.angle*Math.PI/180, x = -Math.max(row.lever, ...pads.map(p=>p.diameter/2+.003+row.axle));
    const z = Math.max(...seats.map(s=>s.r))+.009;
    const low = Math.min(...seats.map(s=>s.y))-.009;
    const high = Math.max(...seats.map(s=>s.y))+.009;
    shaft(row.of,[x,low,z],row.axle,high-low);
    const ends = [];
    // A second shaft carries the linked keys. Bridge both ends to the posts.
    const bar = x-.006;
    shaft(row.of,[bar,low,z],row.axle*.85,high-low);
    for (const y of [low,high])
      shaft(row.of,[bar,y,z],row.axle*1.3,.006,'x');
    const world = (u,y,v) => [seats[0].x+u*Math.cos(a)+v*Math.sin(a),y,v*Math.cos(a)-u*Math.sin(a)];
    for (const y of [low,high]) {
      const foot = seats.reduce((a,b)=>Math.abs(a.y-y)<Math.abs(b.y-y)?a:b);
      const reach = Math.hypot(x,z);
      const at = draw.length;
      shaft(row.of,[0,y,foot.r-.003],row.axle*1.25,reach-foot.r+.003,'z');
      draw[at].turn = -Math.atan2(x,z);
      shaft(row.of,[x,y-.0025,z],row.axle*1.7,.005);
      ends.push(world(bar,y,z),world(0,y,foot.r));
    }
    for (const [i,p] of pads.entries()) {
      const {y,r} = seats[i], d = p.diameter/2, seat = r+.002, lift = Math.min(.005,d*.65);
      // Open from a flat seal. A pre-lifted cup tilts its far edge into the bore.
      const turn = Math.asin(lift/x);
      const motion = { channel:ports.indexOf(p)+1,pivot:[cm(x),cm(y),cm(z)],bias:-1,turn };
      shaft('ebony',[0,y,r-.001],d,.0028,'z');
      lathe(row.of,[0,y,r-.001],[[d,0],[d+.001,0],[d+.001,.003],[d,.003]],null,null,'z');
      weigh(row.of,Math.PI*(2*d+.001)*.001*.003);
      shaft(p.of,[0,y,seat],d+.0008,.002,'z',motion);
      shaft(row.of,[0,y,seat+.002],d+.0015,.0016,'z',motion);
      if (row.of === 'brass') {
        const outer=d+.003, h=.0045;
        lathe(row.of,[0,y,seat],[[d+.0015,0],[outer,0],[outer,h],[d+.0015,h]],motion,null,'z');
        weigh(row.of,Math.PI*(outer**2-(d+.0015)**2)*h);
        shaft(row.of,[0,y,seat+.0036],d+.0015,.0016,'z',motion);
      }
      const h = seat+.004;
      if (d>.01) {
        lathe(row.of,[0,y,seat],[[d+.0008,0],[d+.0015,0],[d+.0015,.002],[d+.0008,.002]],motion,null,'z');
        weigh(row.of,Math.PI*(2*d+.0023)*.0007*.002);
      }
      block(row.of,[x/2,y,h],[-x+.002,.004,.002],motion);
      shaft(row.of,[x,y,Math.min(z,h)-.001],.0018,Math.abs(z-h)+.002,'z',motion);
      shaft(row.of,[x,y-.006,z],row.axle+.0007,.012,'y',motion);
      if (p.bank==='left' || p.bank==='right')
        shaft('ivorySubstitute',[0,y,h+.0007],row.pearl,.002,'z',motion);
      for (const u of [-d,d]) for (const v of [-d,d]) ends.push(world(u,y+v,h),world(u,y+v,r-.001));
    }
    for (const q of draw.slice(first)) {
      q.turn = (q.turn||0)-a;
      q.offset = cm(seats[0].x);
    }
    bounds(row.of,ends,Math.max(.005,row.axle*1.7));
  }
  return ports;
}
