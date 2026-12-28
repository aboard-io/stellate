// A depth-buffered proof of the actual Table display list when Chromium isn't available.
// S88_ENGINE_DIR=build/mine node tests/table/draw-pieces.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { display, Stand } from './drawn.mjs';
import { scenes } from './piece-scenes.mjs';

const dir = process.env.SHOTS || 'build/shots';
mkdirSync(dir, { recursive: true });
function png(w,h,pixels) {
  const number = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
  const chunk = (name,data) => {
    const bytes = Buffer.concat([Buffer.from(name),data]);
    return Buffer.concat([number(data.length),bytes,number(crc32(bytes))]);
  };
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([number(w),number(h),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',deflateSync(pixels)), chunk('IEND',Buffer.alloc(0))]);
}
function render(list, view, width) {
  const phone = width === 390, height = phone ? 844 : 800, W = width * 2, H = height * 2;
  const [X,Y,Z,far,small,yaw,pitch] = view, D = phone ? small : far, f = H/2/Math.tan(phone ? .43 : .36);
  const a = Math.sin(yaw), b = Math.cos(yaw), c = Math.sin(pitch), d = Math.cos(pitch);
  const zbuf = new Float32Array(W*H), pixels = new Uint8ClampedArray(3*W*H);
  for (let i=0;i<W*H;++i) {
    const k = .88 + .12 * (i/W/H) + .025*Math.sin(Math.floor(i/W)*1.61 + Math.sin(i%W*.002));
    pixels[3*i]=124*k; pixels[3*i+1]=100*k; pixels[3*i+2]=79*k;
  }
  for (const shadow of [true,false]) for (const [{v,i},M,mat,col] of list) {
    const scale = [0,4,8].map(j => 1/(M[j]**2+M[j+1]**2+M[j+2]**2));
    const vertices = [], shiny = [Stand.MATERIAL.blackLacquer,Stand.MATERIAL.shellac,Stand.MATERIAL.brass,Stand.MATERIAL.springSteel].includes(mat);
    for(let j=0;j<v.length;j+=8) {
      let x=M[0]*v[j]+M[4]*v[j+1]+M[8]*v[j+2]+M[12], y=M[1]*v[j]+M[5]*v[j+1]+M[9]*v[j+2]+M[13], z=M[2]*v[j]+M[6]*v[j+1]+M[10]*v[j+2]+M[14];
      if(shadow) { x+=y*.46; z-=y*.32; y=0; }
      const t=(x-X)*a+(z-Z)*b, depth=D-(y-Y)*c-t*d;
      const [nx,ny,nz]=[0,1,2].map(k=>M[k]*v[j+3]*scale[0]+M[k+4]*v[j+4]*scale[1]+M[k+8]*v[j+5]*scale[2]);
      const l=Math.hypot(nx,ny,nz)||1, diffuse=(-.46*nx+ny+.32*nz)/l/1.146, facing=(a*d*nx+c*ny+b*d*nz)/l;
      const light=.34+.83*Math.max(0,diffuse)+.17*Math.abs(facing);
      const gloss=shiny ? .22*Math.max(0,2*diffuse*facing-(-.46*a*d+c+.32*b*d)/1.146)**16 : 0;
      vertices.push([W/2+f*((x-X)*b-(z-Z)*a)/depth,H/2-f*((y-Y)*d-t*c)/depth,1/depth,light,gloss]);
    }
    for(let j=0;j<i.length;j+=3) {
      const p=vertices[i[j]],q=vertices[i[j+1]],r=vertices[i[j+2]];
      if(Math.min(p[2],q[2],r[2])<0) continue;
      const ax=q[0]-p[0],ay=q[1]-p[1],bx=r[0]-p[0],by=r[1]-p[1],det=ax*by-bx*ay;
      if(Math.abs(det)<1e-10) continue;
      const left=Math.max(0,Math.ceil(Math.min(p[0],q[0],r[0]))),right=Math.min(W-1,Math.max(p[0],q[0],r[0]));
      const top=Math.max(0,Math.ceil(Math.min(p[1],q[1],r[1]))),bottom=Math.min(H-1,Math.max(p[1],q[1],r[1]));
      for(let y=top;y<=bottom;++y) for(let x=left;x<=right;++x) {
        const u=((x-p[0])*by-(y-p[1])*bx)/det, v=((y-p[1])*ax-(x-p[0])*ay)/det,w=1-u-v;
        if(u<0||v<0||w<0) continue;
        const at=y*W+x, z=w*p[2]+u*q[2]+v*r[2];
        if(z<=zbuf[at]) continue;
        zbuf[at]=z;
        const light=w*p[3]+u*q[3]+v*r[3],gloss=w*p[4]+u*q[4]+v*r[4];
        for(let k=0;k<3;++k) pixels[at*3+k]=shadow ? 64-9*k : 242*Math.sqrt(col[k]*light+gloss);
      }
    }
  }
  const buf=Buffer.alloc((width*3+1)*height);
  for(let y=0;y<height;++y) for(let x=0;x<width*3;++x) {
    const at=6*y*W+6*Math.floor(x/3)+x%3;
    buf[y*(width*3+1)+1+x]=(pixels[at]+pixels[at+3]+pixels[at+W*3]+pixels[at+W*3+3])/4;
  }
  return png(width,height,buf);
}
const draw=display();
for(const kind of ['cello','guitar','piano']) for(const {name,state,now,view} of await scenes(kind)) {
  const list=draw(state,now);
  for(const w of [1280,390]) writeFileSync(dir+'/'+name+'-'+w+'.png',render(list,view,w));
}
