// Unmounted wind instruments for the panel. Use the same centimetre
// meshes and materials as the Room. Its mechanical lips and fingers stay
// with the player, so the player can still operate the original devices.
import { Stand } from '../tests/table/drawn.mjs';
const { lathe, box, tube, join, at, tip, roll, mul, size } = Stand.K;
/** @typedef {{ v: number[], i: number[] }} PartMesh
 * @typedef {{ name: string, material: string, mesh: PartMesh, points: [number, number, number][], faces: number[] }} StudyPart
 * @typedef {(material: string, shape: PartMesh, ...transforms: Float32Array[]) => void} AddPart */
/** @param {(add: AddPart) => void} build @returns {StudyPart[]} */
function study(build) {
  /** @type {StudyPart[]} */
  const parts = [];
  build((material,shape,...transforms) => {
    const mesh = join([shape,transforms.reduce(mul)]), { v, i } = mesh;
    /** @type {[number, number, number][]} */
    const points = [];
    for (let j=0;j<v.length;j+=8) points.push([v[j] ?? 0, v[j + 1] ?? 0, v[j + 2] ?? 0]);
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
    const radius = (/** @type {number} */ t) => 3.7*Math.sin(Math.PI*t)**.46*(1.28-.65*t);
    const profile = Array.from({length:49},(_,i)=>[Math.max(.01,radius(i/48)),i*17/48]);
    add('firedClay',lathe(profile,52),at(-8.5,0,0),tip(-Math.PI/2));
    add('firedClay',lathe([[2.1,0],[1.86,1],[1.1,4],[1,5],[.01,5]],36),
      at(-2,0,2.4),roll(Math.PI/2),tip(-.46),size(1,1,.59));
    add('ebony',box(1.38,.24,.08,.03),at(.23,0,6.88),roll(Math.PI/2),tip(-.46));
    for (const [x = 0, z = 0, r = 0] of [[-6.1,.6,.46],[-4.6,-.3,.53],[-3,-.95,.56],[-1.3,-1,.54],
      [.65,-.44,.61],[2.3,.05,.55],[4,.44,.52],[5.6,.62,.41],[-3.3,.43,.25],[2.22,1.36,.24]]) {
      const t = x/17+.5, a = Math.asin(z/radius(t));
      const slope = Math.atan((radius(t+.001)-radius(t-.001))/.034);
      add('ebony',lathe([[.001,0],[r,0],[r,.37],[.001,.37]],28),
        at(x,0,0),roll(a),at(0,radius(t)-.32,0),tip(slope));
    }
  });
}

/** @param {StudyPart[]} all */
export function pipes(all) {
  // Arrange the drones over the shoulder, with the blowpipe forward
  // and the chanter below. Pivot at the stocks, never at a pipe end.
  const parts = all.filter(p=>p.name !== 'near1' && (+p.name.slice(4)<28 || p.material === 'ebony'));
  const trim = study(add => {
    // Turned projecting mounts and the cord that keeps the three drones spaced.
    /** @type {[number, number, number][]} */
    const cord = [];
    for (const [i,x] of [5.33,-3.235,-11.8].entries()) {
      const a=.1+.19*i, top=i===2 ? 94 : 47;
      for (const y of [7,18,top-7,top-3])
        add('ivorySubstitute',lathe([[1,y],[2,y+.4],[2,y+1.2],[1,y+1.7]],22),at(x,129.2,0),tip(a));
      add('grenadilla',lathe([[1,top-6],[2,top-4],[1.85,top-2],[1,top-2]],20),at(x,129.2,0),tip(a));
      cord.push([x-31*Math.sin(a),129.2+31*Math.cos(a),0]);
    }
    const [x = 0, y = 0] = cord[2] || [];
    add('brass',tube([...cord,[x-4,y-7,0],[x-4.5,y-15,0]],.44,10),at());
    add('redFelt',lathe([[.01,0],[1.9,0],[.9,5],[1.3,6],[.01,7]],18),at(x-4.5,y-21,0));
  });
  /** @param {number} x @param {number} y @param {number} a @returns {(pt: number[]) => [number, number, number]} */
  const swing = (x,y,a) => ([u = 0, v = 0, z = 0]) => [
    x+(u-x)*Math.cos(a)-(v-y)*Math.sin(a),
    y+(u-x)*Math.sin(a)+(v-y)*Math.cos(a),z];
  for (const p of parts) {
    const i=+p.name.slice(4);
    if (i<2) {
      if (!i) p.points = p.points.map(([x = 0, y = 0, z = 0]) => [x,y-3.2*Math.sin(Math.PI*(28.3-x)/58.4),z]);
      continue;
    }
    const drone = i<14 ? Math.floor((i-2)/4) : Math.min(2,Math.floor((i-14)/2));
    /** @type {[number, number, number]} */
    const pivot = i>=24 ? [28.3,122.5,.33] : i>=22 ? [17.2,127.4,-.45] :
      [5.33-8.565*drone,129.2,.1+.19*drone];
    p.points = p.points.map(swing(...pivot));
  }
  return [...parts,...trim];
}

// Unmounted panel studies. Dimensions in centimetres, Y up.
/** @param {string} id @returns {StudyPart[] | null} */
export function worldPanel(id) {
  if (id === 'gyil') return study(add => {
    for (const z of [-11,11]) {
      add('walnut',box(125,3,3),at(0,30,z));
      for(const x of [-58,58]) add('walnut',box(3,34,3),at(x,17,z));
    }
    for(let i=0;i<14;i++){
      const x=(i-6.5)*8.5;
      add(i%3?'maple':'walnut',box(7.8,2.6,46-i*1.35,.45),at(x,34,0));
      add('wood',lathe([[0,0],[5,1],[7,6],[6,11],[3,14],[3,16],[0,16]],20),
        at(x,6+i*.64,i%2?6:-6),size(.84,1.56-i*.04,.84));
      add('skin',box(2.1,2,.35,.15),at(x,16+i*.45,i%2?11.8:-.2));
    }
  });
  if(id === 'santur') return study(add=>{
    // Trapezoidal box, two offset bridge banks and four wires per course.
    for(let i=0;i<40;i++) add('wood',box(60+i*.8,6,1.04),at(0,0,i-20));
    for(const x of [-19,19]) add('walnut',lathe([[0,0],[3.5,0],[3.5,.3],[0,.3]],24),at(x,3,-3));
    for(let i=0;i<18;i++){
      const z=-18+2*i, x=28+i*.8;
      add('walnut',box(1.1,2,1.65),at((i%2?-1:1)*x*.48,4,z));
      for(let k=0;k<4;k++) add(i<9?'silver':'brass',box(2*x,.12,.12),at(0,5,z-.6+k*.4));
    }
  });
  if(id === 'gayageum') return study(add=>{
    add('wood',box(144,8,29,2),at());
    for(const x of [-66,66]) add('walnut',box(7,11,29,.65),at(x,0,0));
    for(let i=0;i<12;i++){
      const z=2.15*i-12, x=-39+7*i;
      for(const side of [-1,1]) add('maple',tube([[x+2*side,4,z],[x,9,z]],.72,8),at());
      add('skin',tube([[-70,5.6,z],[x,9,z],[70,5.6,z]],.17,6),at());
    }
  });
  if(id === 'haegeum') return study(add=>{
    add('walnut',lathe([[0,-8],[5,-8],[5,67],[0,67]],20),at(-3,0,0),size(.25,1,.25));
    add('maple',lathe([[0,0],[8,0],[8,13],[0,13]],36),at(0,0,-7),roll(Math.PI/2));
    add('wood',lathe([[0,0],[7.5,0],[7.5,.4],[0,.4]],36),at(0,0,6),roll(Math.PI/2));
    add('walnut',box(3,1,3),at(0,0,7.5));
    for(const s of [-1,1]){
      add('walnut',box(20,2.5,2,.5),at(2,55+4*s,0));
      add('skin',tube([[0,-8,6],[s,0,9],[2+s,46,1],[4,55+4*s,1]],.18,6),at());
    }
  });
  return null;
}
