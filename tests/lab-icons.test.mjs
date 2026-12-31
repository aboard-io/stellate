import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const scope={window:{}};
vm.runInNewContext(readFileSync(new URL('../ui/kit/fx-labs.js',import.meta.url),'utf8'),scope);
const B=Reflect.get(scope.window,'S88Labs');

// Bounds of the Lab glyphs, including smooth Béziers and axis-aligned arcs.
// With round caps and joins the stroke extends half its width in each direction.
/** @param {string} d @returns {[number,number]} */
function bounds(d) {
  const words=d.match(/[a-z]|-?(?:\d*\.)?\d+/ig);
  assert.ok(words);
  /** @type {number[][]} */
  const points=[];
  let i=0,x=0,y=0,cmd='';
  /** @type {[number,number]} */
  let start=[0,0];
  /** @type {[number,number]|null} */
  let control=null;
  while(i<words.length) {
    if(/[a-z]/i.test(String(words[i]))) cmd=String(words[i++]);
    const op=cmd.toLowerCase(),rel=op===cmd;
    /** @returns {number} */
    const n=()=>Number(words[i++]);
    /** @returns {[number,number]} */
    const pair=()=>[n()+(rel?x:0),n()+(rel?y:0)];
    /** @type {[number,number]} */
    const reflect=control?[2*x-control[0],2*y-control[1]]:[x,y];
    control=null;
    if(op==='m'||op==='l') {
      [x,y]=pair();
      if(op==='m') {start=[x,y];cmd=rel?'l':'L';}
    } else if(op==='z') [x,y]=start;
    else if(op==='h') x=n()+(rel?x:0);
    else if(op==='v') y=n()+(rel?y:0);
    else if(op==='a') {
      let rx=n(),ry=n();
      assert.equal(n(),0);
      const large=n(),sweep=n(),[u,v]=pair();
      const dx=(x-u)/(2*rx),dy=(y-v)/(2*ry),r=dx*dx+dy*dy;
      const scale=Math.sqrt(Math.max(1,r)),k=(large===sweep?-1:1)*Math.sqrt(Math.max(0,1/r-1));
      const cx=(x+u)/2+rx*k*dy,cy=(y+v)/2-ry*k*dx;
      rx*=scale;ry*=scale;
      const turn=2*Math.PI,angle=(/** @type {number} */ a,/** @type {number} */ b)=>Math.atan2((b-cy)/ry,(a-cx)/rx);
      const delta=(/** @type {number} */ a)=>((a-angle(x,y))*(sweep?1:-1)+turn)%turn;
      for(const t of [0,Math.PI/2,Math.PI,3*Math.PI/2])
        if(delta(t)<=delta(angle(u,v))) points.push([cx+rx*Math.cos(t),cy+ry*Math.sin(t)]);
      x=u;y=v;
    } else {
      assert.ok(['c','s','q','t'].includes(op));
      const cubic=op==='c'||op==='s',a=op==='s'||op==='t'?reflect:pair(),b=cubic?pair():a,end=pair();
      control=b;
      const begin=[x,y];
      for(let j=0;j<2;j++) {
        const p=Number(begin[j]),q=Number(a[j]),r=Number(b[j]),s=Number(end[j]);
        const A=cubic?s-3*r+3*q-p:0,B=cubic?2*(p-2*q+r):p-2*q+s,C=q-p;
        const root=Math.sqrt(B*B-4*A*C);
        for(const t of A?[(-B+root)/(2*A),(-B-root)/(2*A)]:[-C/B]) if(t>0&&t<1) {
          const u=1-t;
          const value=cubic?u**3*p+3*u*u*t*q+3*u*t*t*r+t**3*s:u*u*p+2*u*t*q+t*t*s;
          points.push(j?[x,value]:[value,y]);
        }
      }
      [x,y]=end;
    }
    points.push([x,y]);
  }
  return [Math.min(...points.flat())-.75,Math.max(...points.flat())+.75];
}
for(const [name,d] of Object.entries(B.glyphs)) {
  assert.equal(typeof d,"string");
  const [lo,hi]=bounds(String(d));
  assert.ok(lo>=0 && hi<=16, name+" stroke spans "+lo+" to "+hi);
}
console.log("ok  ",Object.keys(B.glyphs).length,"Lab icons fit the 16 px square");
