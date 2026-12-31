// A recording device with one uniform RGB patch per measurement cell.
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
    ?.replace(/\b(int|bool|float) /g,'let ').replaceAll('gl_FragCoord','coord');
  assert.ok(body);
  return Function('src','aux','prior','dry','coord','u_row','u_count','texelFetch','texture','ivec2','vec2','vec4','float','int','abs','sign',
    'let result;'+body+'return result;');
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
  drawArrays(){
    const [src,aux,prior]=slots;
    assert.ok(src);
    /** @param {number} i */
    const run=i=>programs[prog]?.(src,aux,prior,src.rows[0]?.[i],{x:i,xy:i},uniforms.u_row,uniforms.u_count,
      fetch,(/** @type {Texture} */ t)=>t.rows[0]?.[0],
      (/** @type {number} */ x,/** @type {number} */ y)=>[x,y??0],()=>0,(/** @type {number} */ r)=>({r}),Number,Math.floor,Math.abs,Math.sign);
    // Identity transform, opaque input, zero hue drift. Use the actual
    // ping-pong texture and readiness flag for the feedback recurrence.
    if(prog==='feedback'){
      const weight=(uniforms.ready??0)*(uniforms.u_decay??0);
      dest.t.rows[0]=input.map((rgb,i)=>rgb.map((v,k)=>
        byte(weight*(prior?.rows[0]?.[i]?.[k]??0)+(1-weight)*v)));
    }
    if(prog==='layer') dest.t.rows[0]=aux?.rows[0]??input;
    if(prog==='measure') dest.t.rows[row]=(src.rows[0]??[]).map(([r=0,g=0,b=0])=>{
      const [R=0,G=0,B=0]=[r,g,b].map(linear);
      return [byte(.2126*R+.7152*G+.0722*B),byte(R>=4*(G+B)?R-G-B:0)];
    });
    if(prog==='guard') dest.t.rows[0]=[run(0)];
    if(prog==='record'||prog==='final') dest.t.rows[0]=cells(run);
  }
};
const device=new Proxy(gl,{get:(a,k)=>Reflect.get(a,k)??(typeof k==='string'&&k===k.toUpperCase()?1:()=>{})});
const canvas=()=>({width:800,height:450,light:/** @type {Light} */([]),addEventListener:(/** @type {string} */ k,/** @type {Listener} */ f)=>listeners[k]=f,
  getContext(/** @type {string} */ kind){return kind==='webgl2'?device:{canvas:this,fillRect(){},clearRect(){},drawImage:(/** @type {{light:Light}} */ c)=>this.light=c.light};}});
const page={S88VideoLab:V,performance:{now:()=>now},S88:{tempoMap:()=>null}};
/** @typedef {{S88PictureShaders:{keys:object,fragment(k:string):string},
 * S88Pictures:{render(s:object,c:object,b:number,p:boolean,wait?:object[],making?:boolean):void,
 * close(c:object):void,frame(c:object):unknown,seek(c:object):void}}} API */
const W=/** @type {typeof page & API} */(page);
for(const file of ['passes','render','player']) runInNewContext(readFileSync(new URL('../ui/video-'+file+'.js',import.meta.url),'utf8'),
  {window:W,document:{createElement:canvas}});
for(const k of Object.keys(W.S88PictureShaders.keys)) shaders[k]=W.S88PictureShaders.fragment(k);
const programs=Object.fromEntries(['guard','record','final'].map(n=>[n,scalar(n)]));
const track={id:1,signals:[],clips:[],stages:[]},song={bpm:120,videoLab:{shape:'wide',tracks:[track]}};
for(const making of [false,true]) for(const name of ['white','red','wave','feedback','loop','seek','resize','release']){
  const out=canvas(),log=[];
  const scene={...song,videoLab:{...song.videoLab,tracks:[{...track,
    stages:name==='feedback'||name==='seek'?[{kind:'feedback',id:2,on:1,wet:1,cross:0,decay:.35}]:[]}]}};

  for(let n=0;n<150;n++){
    now+=40;
    const frame=name==='loop'?Math.floor((n*2%25)/2):name==='seek'?(n*47)%101:n;
    if(name==='resize') out.width=n%2?640:800;

    input=cells(i=>{
      const k=name==='wave'?Math.floor((n*11+i)/48)%2:
        name==='release'&&n%40>=7?1:frame%2;
      return name==='red'?[k*88/255,0,0]:[k,k,k];
    });
    if(name==='seek') W.S88Pictures.seek(out);
    W.S88Pictures.render({...scene},out,frame*.08,!making,[],making);
    const samples=out.light.map(([r=0,g=0])=>linear(name==='red'?r:g));
    assert.equal(samples.length,48);
    if(name==='feedback' && n===1) assert.ok((samples[0]??0)>.3 && (samples[0]??1)<.5);
    log.push([...samples,samples.reduce((a,b)=>a+b)/48]);
  }
  let transitions=0;
  for(let i=0;i<=48;i++){
    const values=log.map(row=>row[i]??0),threshold=name==='red'?.0625:.1;
    // Search each window independently, including the preceding sample.
    // A ramp is a single edge even if each increment exceeds threshold.
    for(let start=0;start<values.length;start++){
      let lo=Infinity,hi=-Infinity,up=true,down=true,edges=0;
      for(const v of values.slice(start,start+26)){
        lo=Math.min(lo,v);hi=Math.max(hi,v);
        if(up && v-lo>=threshold){edges++;up=false;down=true;hi=v;}
        else if(down && hi-v>=threshold){edges++;down=false;up=true;lo=v;}
      }
      assert.ok(edges<=6,name+' '+start+' cell '+i+' edges '+edges);
      if(start%25===0) transitions+=edges;
    }
  }
  assert.ok(transitions>48*6,name+' must release');
  W.S88Pictures.close(out);
  console.log(making?'export':'live',name,transitions);
}
const target=canvas();
lost=true;listeners.webglcontextlost?.({preventDefault(){}});
assert.throws(()=>W.S88Pictures.render(song,target,0,false,[],true),/WebGL2/);
W.S88Pictures.render(song,target,0,true);
lost=false;listeners.webglcontextrestored?.();
W.S88Pictures.render(song,target,1,true);
assert.equal(target.light.length,48);
W.S88Pictures.render({},target,2,true);
assert.equal(W.S88Pictures.frame(target),undefined);
