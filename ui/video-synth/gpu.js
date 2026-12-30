// One offscreen WebGL2 device for the entire video signal. Texture row zero
// is the top of the picture, including at upload and readback.
(function(/** @type {typeof globalThis} */ root) {
'use strict';
const S=root.S88Signal;
/** @param {VideoParamMap} p @param {string} k @returns {number} */
const param=(p,k)=>p[k]??0;
const vertex=`void main(){
  gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
}`;
const header=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D A,B,C;
uniform vec2 size;
const float tau=6.28318530718;
float mono(vec3 x){return dot(x,vec3(.299,.587,.114));}
vec3 quant(vec3 x){return roundEven(clamp(x,0.,1.)*255.)/255.;}
vec3 rotateColour(vec3 x,vec2 cs){
  float y=mono(x),u=(x.b-y)*.493,v=(x.r-y)*.877;
  float r=(v*cs.x+u*cs.y)/.877,b=(u*cs.x-v*cs.y)/.493;
  return y+vec3(r,-(.299*r+.114*b)/.587,b);
}
`;
const source=`
layout(location=0) out vec4 first;
layout(location=1) out vec4 second;
layout(location=2) out vec4 mixed;
layout(location=3) out vec4 colour;
uniform vec4 osc[2];
uniform ivec4 path;
uniform vec2 cs;
float wave(vec4 o,float fm){
  vec2 uv=gl_FragCoord.xy/size, q=(gl_FragCoord.xy-.5*size)/size.y;
  int lock=int(o.x)/4, form=int(o.x)%4;
  float z=lock==0?uv.x:lock==1?uv.y:lock==2?uv.y/25.+uv.x/15625.:
    lock==3?length(q):atan(q.y,q.x)/tau;
  float v=fract(o.y+o.z*z+fm);
  return form==0?.5+.5*sin(tau*v):form==1?1.-abs(2.*v-1.):form==2?float(v<.5):v;
}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  vec3 a=path.x==0?quant(vec3(wave(osc[0],0.))):texelFetch(A,at,0).rgb;
  float z=wave(osc[1],BEND*.016*mono(a));
  vec3 b=quant(vec3(mix(z,step(WIDTH*.01,z),GATE*.01)));
  vec3 f=path.y==0?a:b, g=path.z==0?a:b;
  int mode=int(floor(MODE*.06+.5));
  float depth=MIX*.01;
  if(mode>=4){
    float chroma=clamp((max(max(f.r,f.g),f.b)-min(min(f.r,f.g),f.b))*255./32.,0.,1.);
    float hue=chroma==0.?0.:atan(1.732*(f.g-f.b),2.*f.r-f.g-f.b)/tau;
    float gate=mode==4?gl_FragCoord.x/size.x:mode==5?mono(f):chroma*(1.-2.*abs(fract(hue-KEY*.01+.5)-.5));
    depth*=smoothstep(0.,1.,.5+(gate-CUT*.01)/(.002+SOFT*.01));
  }
  vec3 v=mode==0?f+g:mode==1?f*g:mode==2?abs(f-g):mode==3?
    vec3(ivec3(round(f*255.))^ivec3(round(g*255.)))/255.:g;
  vec3 m=quant(mix(f,v,depth)), feed=path.w==0?a:path.w==1?b:m;
  vec3 dye=quant(rotateColour(feed,cs));
  first=vec4(a,1.); second=vec4(b,1.); mixed=vec4(m,1.);
  colour=vec4(SLICES>=12.5?texelFetch(B,ivec2(int(floor(mono(feed)*255.+.5)),0),0).rgb:
    mix(dye,1.-dye,NEG*.01),1.);
}`;
const echo=`
out vec4 result;
uniform vec3 spin;
uniform vec2 turn;
uniform float gain;
void main(){
  vec2 q=gl_FragCoord.xy-size*(.5+(vec2(X,Y)-50.)*.005);
  ivec2 dest=ivec2(floor(.5*size+mat2(turn.x,turn.y,-turn.y,turn.x)*q));
  vec3 x=texelFetch(A,ivec2(gl_FragCoord.xy),0).rgb;
  if(all(greaterThanEqual(dest,ivec2(0))) && all(lessThan(dest,ivec2(size)))){
    vec3 y=texelFetch(B,dest,0).rgb;
    x=x*(1.-.82*gain)+gain*(spin.x*y+spin.y*y.yzx+spin.z*y.zxy);
  }
  result=vec4(x,1.);
}`;
const beam=`
flat out vec2 start;
flat out vec2 delta;
flat out vec3 energy;
uniform int spacing;
vec2 sweep(ivec2 k){
  if(SOUND>=75.) return size*(.5+vec2(SWING,-HEAVE)*.0092*texelFetch(C,ivec2(k.x,0),0).rg);
  vec2 q=vec2(k)-.5*size;
  float a=(TWIST-50.)*.12*dot(q,q)/(size.y*size.y);
  float z=mono(texelFetch(B,k,0).rgb)-.5;
  float bend=SOUND>=25.?texelFetch(C,ivec2(int(240.*float(k.x)/size.x),0),0).b*.24:0.;
  return .5*size+vec2(q.x*cos(a)*(1.+(PINCH-50.)*.04*q.y/size.y)-q.y*sin(a),
    q.x*sin(a)+q.y*cos(a))+size.y*(z*(vec2(SWING,HEAVE)-50.)*.009+
    vec2(0.,bend-LIFT*.003*(mono(texelFetch(A,k,0).rgb)-.35)));
}
void main(){
  int row=SOUND>=75.?239:int(size.x)-1;
  ivec2 k=ivec2(gl_InstanceID%row,gl_InstanceID/row*spacing);
  start=sweep(k);
  k.x++;
  delta=sweep(k)-start;
  vec3 ink=SOUND>=75.?vec3(103.,255.,185.)*2.8/255.:texelFetch(A,k,0).rgb*(spacing==1?.57:.92);
  float len=length(delta);
  energy=ink/sqrt(max(.25,len));
  vec2 along=len<.00001?vec2(1.,0.):delta/len;
  vec2 pos=start+.5+along*((gl_VertexID&1)==0?-1.:len+1.)+
    vec2(-along.y,along.x)*(gl_VertexID<2?-1.:1.);
  gl_Position=vec4(pos*2./size-1.,0.,1.);
}`;
const pen=`
flat in vec2 start;
flat in vec2 delta;
flat in vec3 energy;
out vec4 result;
void main(){
  vec2 q=gl_FragCoord.xy-.5-start;
  float t=clamp(dot(q,delta)/max(dot(delta,delta),.00001),0.,1.);
  result=vec4(energy*max(0.,1.-length(q-delta*t)),1.);
}`;
const faults=`
out vec4 result;
void main(){
  ivec2 k=ivec2(gl_FragCoord.xy);
  int w=int(size.x);
  vec4 info=texelFetch(B,ivec2(k.y,0),0);
  int row=int(info.x)/w, x=k.x+w-int(info.x)%w;
  vec3 rgb=texelFetch(A,ivec2(x%w,row),0).rgb;
  if(BLEED>0.){
    rgb=vec3(mono(rgb));
    float a=BLEED*.0097, weight=1.-a;
    for(int i=0;i<16 && i<=k.x;i++){
      vec3 c=texelFetch(A,ivec2((x-i)%w,row),0).rgb;
      rgb+=weight*(c-mono(c)); weight*=a;
    }
  }
  vec3 ghost=texelFetch(A,ivec2((x-int(floor(size.x*.059+.5)))%w,row),0).rgb;
  bool drop=float(k.x)>info.y && float(k.x)<info.y+size.x*.29;
  result=vec4(drop?vec3(texelFetch(B,ivec2(k.x,0),0).w):info.z*mix(rgb,ghost,GHOST*.005),1.);
}`;
const tube=`
uniform vec2 cs;
uniform vec3 screenSet;
out vec4 result;
void main(){
  ivec2 k=ivec2(gl_FragCoord.xy);
  k.y=(k.y+int(screenSet.z))%int(size.y);
  vec3 x=vec3(0.);
  if(screenSet.z==0. || k.y>=2){
    x=quant(.78*rotateColour(texelFetch(A,k,0).rgb,cs));
    x=quant(x+.17*rotateColour(texelFetch(B,k,0).rgb,cs));
    x=quant(x+.05*rotateColour(texelFetch(C,k,0).rgb,cs));
  }
  result=vec4((x-128./255.)*screenSet.x+128./255.+screenSet.y,1.);
}`;

/** @typedef {WebGLTexture & { width?: number; height?: number }} SizedTexture */
/** @typedef {{ pr: WebGLProgram; u(name: string): WebGLUniformLocation | null }} CompiledProgram */
/** @param {WebGL2RenderingContext} gl @returns {S88SynthGPUDevice} */
function device(gl) {
  const keys=root.S88VideoScore.modules.flatMap(q=>q[1].map(r=>r[0]));
  const pre=header+'uniform float knobs['+keys.length+'];\n'+keys.map((k,i)=>'#define '+k+' knobs['+i+']\n').join('');
  /** @param {string} fragment @param {string} [vert] @returns {CompiledProgram} */
  function program(fragment,vert=vertex) {
    const pr=/** @type {WebGLProgram} */ (gl.createProgram());
    for(const [kind,code] of /** @type {const} */ ([[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,fragment]])) {
      const sh=/** @type {WebGLShader} */ (gl.createShader(kind));
      gl.shaderSource(sh,pre+code); gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh)??'shader compile failed');
      gl.attachShader(pr,sh);gl.deleteShader(sh);
    }
    gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)??'program link failed');
    /** @type {Map<string, WebGLUniformLocation | null>} */
    const locations=new Map();
    return {pr,u(name){
      if(!locations.has(name)) locations.set(name,gl.getUniformLocation(pr,name));
      return locations.get(name)??null;
    }};
  }
  const src=program(source), ret=program(echo), scan=program(pen,beam), tape=program(faults), tv=program(tube);
  const fb=gl.createFramebuffer();
  /** @type {Array<SizedTexture | undefined>} */
  const tex=[];
  /** @type {Map<VideoPatchState, number>} */
  const cache=new Map();
  /** @type {Array<SizedTexture | null>} */
  const targets=[];
  let w=0,h=0;
  /** @type {Uint8Array | null} */
  let rgba=null;
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.disable(gl.DITHER);
  /** @param {number} i @param {number} [x] @param {number} [y] @param {ArrayBufferView | HTMLCanvasElement | null} [data] @param {boolean} [float] @returns {SizedTexture} */
  function texture(i,x=w,y=h,data=null,float=false) {
    let t=tex[i];
    if(!t){
      t=/** @type {SizedTexture} */ (gl.createTexture());
      tex[i]=t;
      gl.bindTexture(gl.TEXTURE_2D,t);
      for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D,filter,gl.NEAREST);
    } else gl.bindTexture(gl.TEXTURE_2D,t);
    if(data && 'getContext' in data) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return t;
    }
    gl.texImage2D(gl.TEXTURE_2D,0,float?gl.RGBA32F:data?gl.RGB8:gl.RGBA8,x,y,0,
      float||!data?gl.RGBA:gl.RGB,float?gl.FLOAT:gl.UNSIGNED_BYTE,data);
    return t;
  }
  /** @param {number} width @param {number} height */
  function size(width,height){
    if(w===width && h===height) return;
    w=width;h=height; cache.clear();
    gl.viewport(0,0,w,h);
    rgba=new Uint8Array(w*h*4);
    for(let i=0;i<8;i++) texture(i);
    texture(8,1,1);
  }
  /** @param {...number} ids */
  function target(...ids) {
    for(let i=0;i<Math.max(ids.length,targets.length);i++) {
      const id=ids[i];
      const t=id!==undefined?(tex[id]??null):null;
      if(targets[i]!==t) gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0);
      targets[i]=t;
    }
    targets.length=ids.length;
    gl.drawBuffers(ids.map((_,i)=>gl.COLOR_ATTACHMENT0+i));
  }
  /** @param {CompiledProgram} prog @param {VideoParamMap | null} p @param {...number} inputs */
  function use(prog,p,...inputs) {
    const {pr,u}=prog;
    gl.useProgram(pr);
    gl.uniform2f(u('size'),w,h);
    if(p) gl.uniform1fv(u('knobs[0]'),keys.map(k=>param(p,k)));
    inputs.forEach((id,i)=>{
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[id]??null);
      gl.uniform1i(u('ABC'[i]??'A'),i);
    });
    return u;
  }
  const run=()=>gl.drawArrays(gl.TRIANGLES,0,3);
  /** @param {number} id @returns {Uint8ClampedArray} */
  function read(id) {
    target(id);
    if(!rgba) rgba=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    const rgb=new Uint8ClampedArray(3*w*h);
    for(let i=0,j=0;i<rgb.length;i+=3,j+=4) {
      rgb[i]=rgba[j]??0;rgb[i+1]=rgba[j+1]??0;rgb[i+2]=rgba[j+2]??0;
    }
    return rgb;
  }
  /** @type {S88SynthGPUDevice['draw']} */
  function draw(width,height,n,get,names=['Out']) {
    size(width,height);
    /** @type {Record<string, number>} */
    const stage={In:0,Shape:1,Mix:2,Colour:3};
    /** @type {number | undefined} */
    let last;
    /** @type {VideoParamMap | undefined} */
    let p;
    /** @type {VideoWireMap | undefined} */
    let wire;
    /** @type {VideoSoundSample | null | undefined} */
    let sound;
    for(const entry of S.history(n,get)){
      ({p,wire}=entry);
      const {f,patch}=entry;
      sound=patch.sound;
      let feed=cache.get(patch);
      if(feed==null || f===n) {
        const input=patch.input;
        if(input) texture(9,w,h,input);
        texture(10,256,1,S.dyes(p));
        target(0,1,2,3);
        const u=use(src,p,input?9:8,10);
        /** @param {number} sync @param {number} form @param {number} rate @param {number} offset @param {number} drift @returns {[number, number, number, number]} */
        const osc=(sync,form,rate,offset,drift)=>{
          const lock=Math.round(sync*.04), hz=15625*(.2+rate*.19);
          return [4*lock+Math.round(form*.03),offset/100+(drift-50)*f/625+
            (lock===2?(hz*(f/25))%1:0),lock===2?hz:S.cycles(rate),0];
        };
        gl.uniform4fv(u('osc[0]'),[...osc(param(p,'LOCK'),param(p,'WAVE'),param(p,'RATE'),param(p,'PHASE'),param(p,'DRIFT')),
          ...osc(param(p,'SYNC'),param(p,'FORM'),param(p,'FREQ'),param(p,'OFFSET'),param(p,'SLIP'))]);
        gl.uniform4i(u('path'),+!!input,stage[wire['Mix']??'In']??0,stage[wire['Key']??'Shape']??1,stage[wire['Colour']??'Mix']??2);
        const a=Math.PI*param(p,'HUE')/50;
        gl.uniform2f(u('cs'),Math.cos(a)*param(p,'CHROMA')/100,Math.sin(a)*param(p,'CHROMA')/100);
        run();
        feed=stage[wire['Feedback']??'Colour']??3;
        if(!cache.has(patch)){
          let id=12+cache.size;
          if(cache.size>=52){
            const oldest=cache.keys().next().value;
            if(oldest!==undefined) { id=cache.get(oldest)??id; cache.delete(oldest); }
          }
          gl.readBuffer(gl.COLOR_ATTACHMENT0+feed);
          let slot=tex[id];
          if(!slot || slot.width!==w || slot.height!==h) { slot=texture(id); slot.width=w; slot.height=h; }
          gl.bindTexture(gl.TEXTURE_2D,slot);
          gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
          gl.readBuffer(gl.COLOR_ATTACHMENT0);
          cache.set(patch,id);
          // The next MRT draw overwrites each of the four outputs.
          if(f!==n) feed=id;
        }
      }
      if(last==null || !entry.gain) last=feed;
      else {
        const next=last===4?5:4;
        target(next);
        const u=use(ret,p,feed,last);
        gl.uniform3fv(u('spin'),entry.spin);gl.uniform2fv(u('turn'),entry.transform);
        gl.uniform1f(u('gain'),entry.gain);run();last=next;
      }
    }
    if(!p || !wire) return {Out:new Uint8ClampedArray(3*w*h)};
    stage['Feedback']=last??3;
    stage['Scan']=stage[wire['Scan']??'Feedback']??stage['Feedback'];
    if(!S.straight(p) && (wire['Out']==='Scan'||names.includes('Scan'))){
      const data=new Float32Array(960);
      if(sound?.left && sound.right && sound.line) for(let i=0;i<240;i++) data.set([sound.left[i]??0,sound.right[i]??0,sound.line[i]??0],4*i);
      texture(11,240,1,data,true);
      target(6);
      const u=use(scan,p,stage['Scan'],stage[wire['Deflect']??'Shape']??1,11), spacing=1+Math.round(param(p,'LINES')*.06);
      gl.uniform1i(u('spacing'),spacing);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,param(p,'SOUND')>=75?(sound?.level?239:0):(w-1)*Math.ceil(h/spacing));
      gl.disable(gl.BLEND);
      stage['Scan']=6;
    }
    stage['Out']=stage[wire['Out']??'Scan']??stage['Scan'];
    if(param(p,'SYNCLOSS')+param(p,'TEAR')+param(p,'DROP')+param(p,'HUM')+param(p,'BLEED')+param(p,'GHOST')){
      texture(11,Math.max(w,h),1,S.rows(w,h,p,n/25),true);
      target(7);use(tape,p,stage['Out'],11);run();stage['Out']=7;
    }
    /** @type {Map<number, Uint8ClampedArray>} */
    const copies=new Map();
    return /** @type {VideoStages} */ (Object.fromEntries(names.map(name=>{
      const id=stage[name]??stage['Out']??0;
      let buf=copies.get(id);
      if(!buf) { buf=read(id); copies.set(id,buf); }
      return [name,buf];
    })));
  }
  /** @type {S88SynthGPUDevice['monitor']} */
  function monitor(width,height,frames,v,roll){
    size(width,height);
    frames.forEach((a,i)=>texture(9+i,w,h,a||new Uint8Array(w*h*3)));
    target(7);
    const u=use(tv,null,9,10,11),phi=(param(v,'HUE')-50)*Math.PI/50;
    gl.uniform2f(u('cs'),Math.cos(phi),Math.sin(phi));
    gl.uniform3f(u('screenSet'),param(v,'CONTRAST')*.02,(param(v,'BRIGHT')-50)*3/255,roll?roll%h+h:0);
    run();return read(7);
  }
  function sleep() {
    if(gl.isContextLost()) return;
    for(const t of tex) if(t) gl.deleteTexture(t);
    tex.length=targets.length=0;
    cache.clear(); w=h=0;rgba=null;
  }
  return {draw,monitor,sleep,clear:()=>cache.clear()};
}
/** @type {WebGL2RenderingContext | null | undefined} */
let gl;
/** @type {S88SynthGPUDevice | null} */
let card=null;
let attempted=false;
/** @type {unknown} */
let failed;
function shared() {
  if(!attempted){
    attempted=true;
    const canvas=root.document?.createElement('canvas');
    gl=canvas?.getContext('webgl2',{antialias:false,depth:false});
    if(gl && canvas){
      const reset=()=>{card=null;failed=null;root.S88VideoPlay.invalidate();};
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();reset();});
      canvas.addEventListener('webglcontextrestored',reset);
    }
  }
  if(!gl || gl.isContextLost() || failed) return null;
  try {return card ||= device(gl);}
  catch(e){failed=e;console.warn('Video synth',e);return null;}
}
root.S88SynthGPU = {shared,get context(){return gl;},get error(){return failed;}};
})(window);
