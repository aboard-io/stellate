import {scenes,fixture,bands,peaks} from './video-light-scenes.mjs';
// Execute the shipped scalar GLSL loops, including the final and record
// selections. Inspect the blit into the destination, never the candidate.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const V=createRequire(import.meta.url)('../ui/os/doc/video-lab.js');
/** @typedef {number[][]} Light */
/** @typedef {{rows:Light[]}} Texture */
/** @typedef {{t:Texture}} Frame */
/** @typedef {{name:string}} Program */
/** @typedef {(e?:object)=>void} Listener */
/** @type {Record<string,Listener>} */
const listeners={};
/** @type {Record<string,number>} */
const uniforms={};
/** @type {Record<string,string>} */
const shaders={};
/** @type {Texture[]} */
const slots=[];
/** @type {Light} */
let input=[];
const {w,h}=fixture('white');
/** @type {{light:Light}} */
const screen={light:[]};
/** @type {Frame} */
let dest={t:{rows:[]}},read=dest;
let now=0,lost=false,prog='',slot=0,row=0;
/** @param {(i:number)=>number[]} fn */
const cells=fn=>Array.from({length:48},(_,i)=>fn(i));
/** @param {number} x */
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
/** @param {number} x */
const byte=x=>Math.round(x*255)/255;
/** @param {Texture} t @param {[number,number]} xy */
const fetch=(t,[i,y])=>t.rows[y]?.[i];
/** @param {string} name */
const scalar=(name)=>{
  const body=shaders[name]?.split('result=dry;')[1]?.split('pixel=')[0]
    ?.replace("result=texelFetch(src,ivec2(i,(row+31)%32),0);","result=texelFetch(src,ivec2(i,(row+31)%32),0).slice();")
    .replace('vec2 cell=vec2(j%8,j/8);','').replace(/vec2 size=.*;/,'let pixels=resolution.x*resolution.y/48;')
    .replace('size.x*size.y','pixels').replace('max(lit,red)','Math.max(lit,red)')
    .replace(/\b(int|bool|float) /g,'let ').replaceAll('gl_FragCoord','coord');
  assert.ok(body);
  return Function('src','aux','prior','dry','coord','u_row','u_count','texelFetch','texture','ivec2','vec2','vec4','float','int','abs','sign',
    'let result;const resolution={x:64,y:36};'+body+'return result;');
};
/** @typedef {{shaderSource(s:Program,v:string):void;attachShader(p:Program,s:Program):void;
 * useProgram(p:Program):void;getUniformLocation(p:Program,k:string):string;uniform1f(k:string,v:number):void;
 * activeTexture(i:number):void;bindTexture(k:number,t:Texture):void;bindFramebuffer(k:number,f:Frame):void;
 * framebufferTexture2D(a:number,b:number,c:number,t:Texture):void;viewport(x:number,y:number):void;
 * blitFramebuffer(...args:number[]):void; [k:string]:unknown}} Device */
/** @type {Device} */
const gl={
  TEXTURE0:0,READ_FRAMEBUFFER:2,canvas:screen,
  createShader:()=>({}),createProgram:()=>({}),createFramebuffer:()=>({}),createTexture:()=>({rows:[]}),
  getShaderParameter:()=>true,getProgramParameter:()=>true,isContextLost:()=>lost,
  checkFramebufferStatus:()=>1,shaderSource:(s,v)=>s.name=Object.keys(shaders).find(n=>shaders[n]===v)??'',
  attachShader:(p,s)=>p.name=s.name,useProgram:p=>prog=p.name,
  getUniformLocation:(_,k)=>k,uniform1f:(k,v)=>uniforms[k]=v,
  activeTexture:i=>slot=i,bindTexture:(_,t)=>slots[slot]=t,
  bindFramebuffer:(k,f)=>{if(k===2)read=f;else dest=f;},
  framebufferTexture2D:(_a,_b,_c,t)=>dest.t=t,viewport:(_,y)=>row=y,
  blitFramebuffer(_x,y,_w,h,_a,to){
    if(!dest) screen.light=read.t.rows[0]??[];
    else if(h===1) dest.t.rows[to]=read.t.rows[y]??[];
    else dest.t.rows=read.t.rows.slice();
  },
  texSubImage2D(){
    const t=slots[slot];if(t)t.rows[0]=input;
  },
  drawArrays(){
    const [src,aux,prior]=slots;
    assert.ok(src);
    /** @param {number} i */
    const run=i=>programs[prog]?.(src,aux,prior,src.rows[0]?.[i],{x:i,xy:i},uniforms.u_row,uniforms.u_count,
      fetch,(/** @type {Texture} */ t)=>t.rows[0]?.[0],
      (/** @type {number} */ x,/** @type {number} */ y)=>[x,y??0],()=>0,(/** @type {number} */ r)=>({r}),Number,Math.floor,Math.abs,Math.sign);
    // Identity transform, opaque input, zero hue drift. Use the actual
    // ping-pong texture and readiness flag for the feedback recurrence.
    if(prog==='signal') dest.t.rows[0]=aux?.rows[0]??[];
    if(prog==='feedback'){
      const weight=(uniforms.ready??0)*(uniforms.u_decay??0);
      dest.t.rows[0]=(src.rows[0]??[]).map((rgb,i)=>rgb.map((v,k)=>
        byte(weight*(prior?.rows[0]?.[i]?.[k]??0)+(1-weight)*v)));
    }
    if(prog==='layer') dest.t.rows[0]=(aux?.rows[0]??[]).map((rgb,i)=>{
      const a=(rgb[3]??1)*(uniforms.u_opacity??1);
      return rgb.slice(0,3).map((v,k)=>byte(v*a+(1-a)*(src.rows[0]?.[i]?.[k]??0)));
    });
    if(prog==='measure') dest.t.rows[row]=cells(j=>{
      const sum=[0,0],area=[0,0];
      for(let y=0;y<h/6;y++) for(let x=0;x<w/8;x++){
        const i=(Math.floor(j/8)*h/6+y)*w+j%8*w/8+x;
        const next=bands(src.rows[0]?.[i]??[]),last=bands(prior?.rows[0]?.[i]??[]);
        next.forEach((v,k)=>{
          sum[k]=(sum[k]??0)+v;
          if(Math.abs(v-(last[k]??0))>=(k?.0624:.0999)) area[k]=(area[k]??0)+1;
        });
      }
      return [...sum.map(v=>byte(v*48/(w*h))),...area.map(v=>Math.ceil(v*255*48/(w*h))/255)];
    });
    if(prog==='guard') dest.t.rows[0]=[run(0)];
    if(prog==='record') dest.t.rows[0]=cells(run);
    if(prog==='final') dest.t.rows[0]=Array.from({length:w*h},(_,i)=>run(i));
  }
};
const device=new Proxy(gl,{get:(a,k)=>Reflect.get(a,k)??(typeof k==='string'&&k===k.toUpperCase()?1:()=>{})});
/** @returns {Light} */
const blank=()=>[];
const canvas=()=>({width:800,height:450,light:blank(),addEventListener:(/** @type {string} */ k,/** @type {Listener} */ f)=>listeners[k]=f,
  getContext(/** @type {string} */ kind){return kind==='webgl2'?device:{canvas:this,fillRect(){},clearRect(){},drawImage:(/** @type {{light:Light}} */ c)=>this.light=c.light};}});
let source=fixture('white'),step=0;
const page={S88Footage:{film:(/** @type {string} */ ref)=>({shot(){
  input=Array.from({length:w*h},(_,i)=>source.pixel(step,Number(ref.slice(7)),i).map(v=>v/255));
  return {image:canvas()};
}})},S88VideoLab:V,performance:{now:()=>now},S88:{tempoMap:()=>null}};
/** @typedef {{S88PictureShaders:{keys:object,fragment(k:string):string},
 * S88Pictures:{render(s:object,c:object,b:number,p:boolean,wait?:object[],making?:boolean):void,
 * close(c:object):void,frame(c:object):unknown,seek(c:object):void}}} API */
/** @param {unknown} w @returns {asserts w is API} */
function loaded(w){
  assert.ok(w && typeof w==='object' && 'S88PictureShaders' in w && 'S88Pictures' in w);
}
const W=page;
for(const file of ['passes','render','player']) runInNewContext(readFileSync(new URL('../ui/video-'+file+'.js',import.meta.url),'utf8'),
  {window:W,document:{createElement:canvas}});
loaded(W);
for(const k of Object.keys(W.S88PictureShaders.keys)) shaders[k]=W.S88PictureShaders.fragment(k);
const programs=Object.fromEntries(['guard','record','final'].map(n=>[n,scalar(n)]));
const song={bpm:120,videoLab:fixture('white').lab};
for(const making of [false,true]) for(const name of scenes){
  source=fixture(name);
  const out=canvas(),log=[],times=[];
  const scene={...song,videoLab:source.lab};
  for(step=0;step<125;step++){
    now+=40;
    if(name==='resize') out.width=step%2?640:800;
    if(name==='seek') W.S88Pictures.seek(out);
    W.S88Pictures.render(scene,out,source.frame(step)*.08,!making,[],making);
    assert.equal(out.light.length,w*h);
    if(name==='feedback' && step===1) assert.ok(Math.abs(linear(out.light[0]?.[0]??0)-.38)<.02);
    log.push(out.light.map(bands));times.push(now);
  }
  const results=peaks(log,times);
  for(const q of results) assert.ok(q.edges<=6,name+' edges '+q.edges);
  assert.ok(results.some(q=>q.total>w*h),name+' must release');
  W.S88Pictures.close(out);
  console.log(making?'export':'live',name,...results.map(q=>q.edges));
}
// Repeated stopped edits at display cadence. A final refresh must be
// retried even if the user lets go while the timestamp ring is full.
source=fixture('white');
for(const hz of [60,120]){
  const out=canvas(),log=[],times=[];
  for(step=0;step<2*hz;step++){
    now+=1000/hz;
    W.S88Pictures.render({...song},out,0,false);
    log.push(out.light.slice(0,1).map(bands));times.push(now);
  }
  for(const q of peaks(log,times)) assert.ok(q.edges<=6);
  now+=1100;step=1;
  W.S88Pictures.render(song,out,0,false);
  assert.equal(out.light[0]?.[0],1);
  W.S88Pictures.close(out);
}
const target=canvas();
lost=true;listeners.webglcontextlost?.({preventDefault(){}});
assert.throws(()=>W.S88Pictures.render(song,target,0,false,[],true),/WebGL2/);
W.S88Pictures.render(song,target,0,true);
lost=false;listeners.webglcontextrestored?.();
W.S88Pictures.render(song,target,1,true);
assert.equal(target.light.length,w*h);
W.S88Pictures.render({},target,2,true);
assert.equal(W.S88Pictures.frame(target),undefined);
