// Unmounted wind instruments for the panel. Use the same centimetre
// meshes and materials as the Room. Its mechanical lips and fingers stay
// with the player, so the player can still operate the original devices.
import { Stand } from '../tests/table/drawn.mjs';
const { lathe, box, tube, join, at, tip, roll, mul, size } = Stand.K;
function study(build) {
  const parts = [];
  build((material,shape,...transforms) => {
    const mesh = join([shape,transforms.reduce(mul)]), { v, i } = mesh;
    const points = [];
    for (let j=0;j<v.length;j+=8) points.push(v.slice(j,j+3));
    parts.push({name:material, material, mesh, points, faces:i});
  });
  return parts;
}

export function tinWhistle() {
  return study(add => {
    add('brass',lathe([[.57,0],[.68,0],[.68,27],[.57,27],[.57,0]],40),at());
    add('ebony',lathe([[.01,25.7],[.76,25.7],[.78,26],[.78,29.1],[.68,29.6],[.01,29.6]],36),at());
    add('brass',lathe([[.76,26],[.8,26],[.8,26.22],[.76,26.22]],32),at());
    add('ebony',box(1.24,2.2,.68,.16),at(0,30.1,-.2),roll(-.16));
    add('brass',box(.88,1.32,.09,.04),at(0,28.25,.77));
    add('ebony',box(.78,.7,.1,.02),at(0,28.42,.8));
    for (const [y,r] of [[3,.23],[5.28,.31],[7.56,.28],[10.36,.32],[12.55,.27],[14.5,.25]]) {
      add('ebony',lathe([[.001,0],[r,0],[r,.13],[.001,.13]],20),at(0,y,.56),roll(Math.PI/2));
    }
  });
}

// Transverse clay flute. Leave the two thumb holes behind the vessel.
// The pairs of small subholes sit beside the middle fingers.
export function clayFlute() {
  return study(add => {
    const radius = t => 3.7*Math.sin(Math.PI*t)**.46*(1.28-.65*t);
    const profile = Array.from({length:49},(_,i)=>[Math.max(.01,radius(i/48)),i*17/48]);
    add('firedClay',lathe(profile,52),at(-8.5,0,0),tip(-Math.PI/2));
    add('firedClay',lathe([[2.1,0],[1.86,1],[1.1,4],[1,5],[.01,5]],36),
      at(-2,0,2.4),roll(Math.PI/2),tip(-.46),size(1,1,.59));
    add('ebony',box(1.38,.24,.08,.03),at(.23,0,6.88),roll(Math.PI/2),tip(-.46));
    for (const [x,z,r] of [[-6.1,.6,.46],[-4.6,-.3,.53],[-3,-.95,.56],[-1.3,-1,.54],
      [.65,-.44,.61],[2.3,.05,.55],[4,.44,.52],[5.6,.62,.41],[-3.3,.43,.25],[2.22,1.36,.24]]) {
      const t = x/17+.5, a = Math.asin(z/radius(t));
      const slope = Math.atan((radius(t+.001)-radius(t-.001))/.034);
      add('ebony',lathe([[.001,0],[r,0],[r,.37],[.001,.37]],28),
        at(x,0,0),roll(a),at(0,radius(t)-.32,0),tip(slope));
    }
  });
}

export function pipes(all) {
  // Arrange the drones over the shoulder, with the blowpipe forward
  // and the chanter below. Pivot at the stocks, never at a pipe end.
  const parts = all.filter(p=>p.name !== 'near1' && (+p.name.slice(4)<28 || p.material === 'ebony'));
  const trim = study(add => {
    // Turned projecting mounts and the cord that keeps the three drones spaced.
    const cord = [];
    for (const [i,x] of [5.33,-3.235,-11.8].entries()) {
      const a=.1+.19*i, top=i===2 ? 94 : 47;
      for (const y of [7,18,top-7,top-3])
        add('ivorySubstitute',lathe([[1,y],[2,y+.4],[2,y+1.2],[1,y+1.7]],22),at(x,129.2,0),tip(a));
      add('grenadilla',lathe([[1,top-6],[2,top-4],[1.85,top-2],[1,top-2]],20),at(x,129.2,0),tip(a));
      cord.push([x-31*Math.sin(a),129.2+31*Math.cos(a),0]);
    }
    const [x,y] = cord[2];
    add('brass',tube([...cord,[x-4,y-7,0],[x-4.5,y-15,0]],.44,10),at());
    add('redFelt',lathe([[.01,0],[1.9,0],[.9,5],[1.3,6],[.01,7]],18),at(x-4.5,y-21,0));
  });
  const swing = (x,y,a) => ([u,v,z]) => [
    x+(u-x)*Math.cos(a)-(v-y)*Math.sin(a),
    y+(u-x)*Math.sin(a)+(v-y)*Math.cos(a),z];
  for (const p of parts) {
    const i=+p.name.slice(4);
    if (i<2) {
      if (!i) p.points = p.points.map(([x,y,z]) => [x,y-3.2*Math.sin(Math.PI*(28.3-x)/58.4),z]);
      continue;
    }
    const drone = i<14 ? Math.floor((i-2)/4) : Math.min(2,Math.floor((i-14)/2));
    const pivot = i>=24 ? [28.3,122.5,.33] : i>=22 ? [17.2,127.4,-.45] :
      [5.33-8.565*drone,129.2,.1+.19*drone];
    p.points = p.points.map(swing(...pivot));
  }
  return [...parts,...trim];
}
