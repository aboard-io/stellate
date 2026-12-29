// Work in the same centimeters and indexed triangles that the Room draws.
import vm from 'node:vm';
import { drawn, Stand, T } from '../table/drawn.mjs';
import { assembleRoom, readParts, lookSource } from '../../tools/instrument.mjs';

const axes = [0,1,2];
const minus = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function limits(points) {
  const lo = [Infinity,Infinity,Infinity], hi = [-Infinity,-Infinity,-Infinity];
  for (const p of points) for (let i=0;i<3;i++) {
    lo[i] = Math.min(lo[i],p[i]);
    hi[i] = Math.max(hi[i],p[i]);
  }
  return {lo,hi};
}
function overlap(a,b,t=0) {
  for (let i=0;i<3;i++) if (a.hi[i]-b.lo[i]<t || b.hi[i]-a.lo[i]<t) return false;
  return true;
}
function triangles(q) {
  const result = [];
  for (let i=0;i<q.faces.length;i+=3) {
    const v = [q.points[q.faces[i]],q.points[q.faces[i+1]],q.points[q.faces[i+2]]];
    const n = cross(minus(v[1],v[0]),minus(v[2],v[0]));
    const len = Math.hypot(...n);
    if (len>1e-10) result.push({...limits(v),v,n:n.map(x=>x/len)});
  }
  return result;
}
// Intersect an edge with the opposite face and check all three half planes.
// A coplanar butt or tangent joint is not a crossing.
function cuts(a,b) {
  const {v,n} = b;
  for (let i=0;i<3;i++) {
    const p = a.v[i], q = a.v[(i+1)%3];
    const u = dot(minus(p,v[0]),n), w = dot(minus(q,v[0]),n);
    if (u*w>=0 || Math.min(Math.abs(u),Math.abs(w))<1e-7) continue;
    const hit = axes.map(j=>p[j]+(q[j]-p[j])*u/(u-w));
    if (axes.every(j=>dot(cross(minus(v[(j+1)%3],v[j]),minus(hit,v[j])),n)>=-1e-8)) return true;
  }
  return false;
}
export function crosses(a,b) {
  if (!overlap(a,b,.1)) return false;
  a.tri ??= triangles(a);
  b.tri ??= triangles(b);
  for (const p of a.tri) if (overlap(p,b))
    for (const q of b.tri) if (overlap(p,q) && (cuts(p,q)||cuts(q,p))) return true;
  return false;
}
export function geometry(id) {
  const s = assembleRoom(readParts(id)), key = id+'-clearance';
  const kind = {...T.kind(id),id:key,dials:T.kind(id)?.dials || []};
  vm.runInNewContext(lookSource(key,s),{ S88TableLook:(_,look)=>{ Stand.LOOKS[key]=look; } });
  function pose(options) {
    T.THINGS.push(kind);
    try {
      const meshes = drawn(key,options).filter(m=>m.name.startsWith("near")).sort((a,b)=>+a.name.slice(4)-b.name.slice(4));
      return meshes.map(m=>{ const i=+m.name.slice(4); return {...m,...limits(m.points),i,q:s.draw[i]}; });
    } finally { T.THINGS.pop(); }
  }
  return {s,pose};
}

// Distance to a triangle, including the three edge Voronoi regions.
function distance(p,{v,n}) {
  let best=Infinity, inside=true;
  for (let i=0;i<3;i++) {
    const u=minus(p,v[i]), d=minus(v[(i+1)%3],v[i]);
    if (dot(cross(d,u),n)<0) inside=false;
    const t=Math.max(0,Math.min(1,dot(u,d)/dot(d,d)));
    best=Math.min(best,Math.hypot(u[0]-t*d[0],u[1]-t*d[1],u[2]-t*d[2]));
  }
  return inside ? Math.abs(dot(minus(p,v[0]),n)) : best;
}
export function gap(a,b,limit) {
  if (!overlap(a,b,-limit)) return limit;
  for (const [x,y] of [[a,b],[b,a]]) {
    y.tri ??= triangles(y);
    for (const p of x.points) {
      const pt={lo:p,hi:p};
      if (!overlap(pt,y,-limit)) continue;
      for (const t of y.tri) if (overlap(pt,t,-limit)) limit=Math.min(limit,distance(p,t));
    }
  }
  for (const x of a.tri) if (overlap(x,b,-limit))
    for (const y of b.tri) if (overlap(x,y,-limit)) limit=edgeGap(x,y,limit);
  return limit;
}

// Two interior edge points can be closer than either endpoint, for
// example where a long flute lies across a short fork.
function edgeGap(a,b,limit) {
  for (let i=0;i<3;i++) for (let j=0;j<3;j++) {
    const p=a.v[i], q=b.v[j], u=minus(a.v[(i+1)%3],p), v=minus(b.v[(j+1)%3],q);
    const w=minus(p,q), x=dot(u,u), y=dot(u,v), z=dot(v,v), d=x*z-y*y;
    if (d<1e-12) continue;
    const s=(y*dot(v,w)-z*dot(u,w))/d, t=(x*dot(v,w)-y*dot(u,w))/d;
    if (s>0 && s<1 && t>0 && t<1)
      limit=Math.min(limit, Math.hypot(...axes.map(k=>w[k]+s*u[k]-t*v[k])));
  }
  return limit;
}
