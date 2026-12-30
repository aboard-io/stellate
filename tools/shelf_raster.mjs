// Orthographic CPU path for the Room's draw rows. Positions and normals
// have the same eight-float stride as tape-room. Only the scope has a texture.
import { execFileSync } from 'node:child_process';
import { Stand } from '../tests/table/drawn.mjs';
const { at, mul, size } = Stand.K;
const W = 960, H = 600;

/** @typedef {{v:number[], i:number[]}} Mesh
 * @typedef {(x:number,y:number)=>number[]} Glass
 * @typedef {[Mesh,Float32Array,number,number[],number,Glass?]} Row */

/** @param {Row[]} rows @param {Float32Array} matrix */
export function move(rows,matrix) {
  for (const row of rows) row[1]=mul(matrix,row[1]);
  return rows;
}

/** @param {Row[]} rows */
export function bounds(rows) {
  let left=Infinity, right=-Infinity, bottom=Infinity, top=-Infinity, near=-Infinity, far=Infinity;
  for (const [{v},m] of rows) {
    const [a=0,b=0,c=0,,d=0,e=0,f=0,,g=0,h=0,i=0,,j=0,k=0,l=0]=m;
    for (let n=0;n<v.length;n+=8) {
      const u=v[n]??0,w=v[n+1]??0,t=v[n+2]??0;
      const x=a*u+d*w+g*t+j,y=b*u+e*w+h*t+k,z=c*u+f*w+i*t+l;
      left=Math.min(left,x); right=Math.max(right,x);
      bottom=Math.min(bottom,y); top=Math.max(top,y);
      near=Math.max(near,z); far=Math.min(far,z);
    }
  }
  if (!(right>left && top>bottom && near>=far)) throw Error('Invalid Room model');
  return {w:right-left,h:top-bottom,x:(left+right)/2,y:(top+bottom)/2,z:(near+far)/2};
}

/** @param {Row[]} rows @param {number} w @param {number} h */
export function fit(rows,w,h,x=0,y=0,z=0) {
  const b=bounds(rows);
  return move(rows,mul(at(x,y,z),mul(size(Math.min(w/b.w,h/b.h)),at(-b.x,-b.y,-b.z))));
}

// Same clear colour and response as tape-studio.js.
/** @param {number} x */
function tone(x) {
  const v=Math.min(1,Math.pow(x*(1+.18*x)/(1+x)*1.32,.4545));
  return Math.round(255*(v+(v*v*(3-2*v)-v)*.55));
}
const background=[.075,.092,.112].map(tone);

/** @param {Row[]} rows */
export function webp(rows) {
  fit(rows,W*.855,H*.855,W/2,H/2);
  const pixels=Buffer.alloc(3*W*H), depth=new Float32Array(W*H).fill(-Infinity);
  for (const [{v,i},m,mat,[r=0,g=0,b=0],glow,glass] of rows) {
    const metal=mat===1 || mat===24 || (mat>=46 && mat<=57);
    const wood=mat>=34 && mat<=45;
    const p=new Float64Array(v.length);
    // Inverse transpose for normals on non-uniformly scaled knobs and keys.
    const inv=[0,4,8].map(j=>1/((m[j]??0)**2+(m[j+1]??0)**2+(m[j+2]??0)**2));
    for (let j=0;j<v.length;j+=8) {
      for (let k=0;k<3;k++) {
        let x=m[12+k]??0,n=0;
        for (let l=0;l<3;l++) {
          const a=m[4*l+k]??0;
          x+=a*(v[j+l]??0);
          n+=a*(v[j+l+3]??0)*(inv[l]??0);
        }
        p[j+k]=x; p[j+k+3]=n;
      }
      p[j+6]=v[j]??0; p[j+7]=v[j+1]??0;
    }
    for (let t=0;t<i.length;t+=3) {
      const a=8*(i[t]??0),d=8*(i[t+1]??0),e=8*(i[t+2]??0);
      const ax=p[a]??0,ay=p[a+1]??0,dx=p[d]??0,dy=p[d+1]??0,ex=p[e]??0,ey=p[e+1]??0;
      const det=(dx-ax)*(ey-ay)-(dy-ay)*(ex-ax);
      if (Math.abs(det)<1e-7) continue;
      const right=Math.max(ax,dx,ex),top=Math.max(ay,dy,ey),left=Math.ceil(Math.min(ax,dx,ex));
      for (let y=Math.ceil(Math.min(ay,dy,ey));y<=top;y++) for (let x=left;x<=right;x++) {
        const u=((x-ax)*(ey-ay)-(y-ay)*(ex-ax))/det;
        const q=((dx-ax)*(y-ay)-(dy-ay)*(x-ax))/det;
        if (u<0 || q<0 || u+q>1) continue;
        /** @param {number} j */
        const mix=j=>(1-u-q)*(p[a+j]??0)+u*(p[d+j]??0)+q*(p[e+j]??0);
        const z=mix(2), index=(H-1-y)*W+x;
        if (z<(depth[index]??0)) continue;
        depth[index]=z;
        if (glass) { pixels.set(glass(mix(6),mix(7)),3*index); continue; }
        const X=mix(3),Y=mix(4),Z=mix(5),s=(Z<0?-1:1)/(Math.hypot(X,Y,Z)||1);
        const nx=X*s,ny=Y*s,nz=Z*s;
        const key=Math.max(0,.73*nz+.55*ny-.40*nx);
        const shine=Math.max(0,.91*nz+.34*ny-.23*nx);
        const gloss=(metal?.72:.12)*shine**45+.16*(1-nz)**4;
        // Soft ceiling strip and dark horizon reflected in turned metal.
        const bands=metal?.45+.9*Math.abs(Math.sin(7*ny+3*nx+.4))**6:1;
        const grain=wood?1+.07*Math.sin(mix(7)*13+Math.sin(mix(6)*.24)+Math.sin(mix(7)*5)):1;
        const fill=(.30+.14*ny+key*1.1)*grain*bands+glow;
        pixels[3*index]=tone(r*fill*1.06+gloss);
        pixels[3*index+1]=tone(g*fill+gloss);
        pixels[3*index+2]=tone(b*fill*.94+gloss);
      }
    }
  }
  // Short-range contact shading between adjacent keys, strings and shells.
  const offsets=[3,8,17].flatMap(d=>[-d,d,-d*W,d*W,d*W+d,-d*W-d,d*W-d,-d*W+d].map(step=>({step,d})));
  for (let j=0;j<depth.length;j++) {
    const z=depth[j]??-Infinity;
    if (z===-Infinity) { pixels.set(background,3*j); continue; }
    let light=1;
    for (const {step,d} of offsets) {
      const dz=(depth[j+step]??0)-z;
      if (dz>d*.45 && dz<d*9) light-=.028;
    }
    for (let k=3*j;k<3*j+3;k++) pixels[k]=Math.round((pixels[k]??0)*light);
  }
  const input=Buffer.concat([Buffer.from('P6\n'+W+' '+H+'\n255\n'),pixels]);
  return execFileSync('cwebp',['-quiet','-q','74','-m','6','-resize','480','300','-o','-','--','-'],{input});
}
