// The picture bus. Texture row zero is the top of the picture, including the return.
(function (/** @type {typeof globalThis} */ W) {
'use strict';
const R=W.S88PictureBus,M=W.S88;
const vertex=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D feed,matte,past,before;
uniform vec4 sweep,keyer,tape,store,loop,tube;
uniform vec2 finish;
uniform float time,limit;
uniform bool first,crt,returnA,returnB;
out vec4 color;
const float tau=6.2831853;
float y(vec3 c){return dot(c,vec3(.299,.587,.114));}
float dice(vec2 p){return fract(sin(dot(mod(p,817.),vec2(19.7,47.1)))*4375.7);}
vec3 readA(vec2 q){return returnA?texture(past,q).rgb:texture(feed,q).rgb;}
// Match a block in the preceding input. Apply its displacement to the stored
// output without sending the new residual, so even a cut carries old pixels.
vec2 motion(vec2 q){
  vec2 p=(floor(q*vec2(40,24))+.5)/vec2(40,24),best=vec2(0.);
  float least=9.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 d=vec2(i,j)/vec2(48,27);
    float e=length(d)*.16;
    for(int k=-1;k<=1;k++){
      vec2 a=p+vec2(.006,.009)*float(k);
      e+=abs(y(readA(a))-y(texture(before,a+d).rgb));
    }
    if(e<least){least=e;best=d;}
  }
  return best;
}
vec3 sorted(vec2 p){
  float w=float(textureSize(feed,0).x);
  int rank=int(mod(floor(p.x*w),12.));
  vec3 row[12];
  for(int i=0;i<12;i++){
    vec3 c=readA(p+vec2(float(i-rank)/w,0.));
    int j=i;
    for(int k=0;k<11;k++){
      if(j==0||y(row[j-1])<=y(c)) break;
      row[j]=row[j-1];j--;
    }
    row[j]=c;
  }
  return row[rank];
}
void main(){
  vec2 q=uv;
  if(crt) q.y=fract(q.y+time*(tube.w-.5)*2.);
  vec3 dry=readA(q);
  float line=floor(q.y*576.),field=floor(time*25.);
  float a=tau*(q.x*(1.+floor(sweep.x*48.))+time*sweep.z);
  float b=tau*(q.y*(1.+floor(sweep.y*48.))-time*sweep.z*2.);
  q+=sweep.w*vec2(.16*sin(b+y(dry)*5.),.10*sin(a+sin(b)*2.));
  if(finish.x>.25) q.x=abs(2.*q.x-1.);
  if(finish.x>.75) q.y=abs(2.*q.y-1.);
  q.x+=tape.x*(.044*sin(q.y*24.+time*6.)+.045*(dice(vec2(line,field))-.5));
  q.y+=tape.y*(time*.63+.03*sin(q.y*5.+time));
  q.x+=tape.y*.32*smoothstep(.88,1.,fract(q.y));
  q=fract(q);
  vec3 c=readA(q);
  if(tape.w>0.) c=mix(c,sorted(q),tape.w);
  vec3 under=returnB?texture(past,q).rgb:texture(matte,q).rgb;
  c=mix(c,under,keyer.z*smoothstep(keyer.x-.005-keyer.y*.5,keyer.x+.005+keyer.y*.5,y(c)));
  float l=y(c);
  vec3 dye=.5+.5*cos(tau*(vec3(0.,-.333,.333)+finish.y+l*1.35));
  c=mix(c,dye*sqrt(l)*1.34,keyer.w);
  float noise=dice(vec2(line,field));
  c.b=mix(c.b,readA(q+vec2(tape.z*.026,0.)).b,tape.z);
  c+=tape.z*(dice(gl_FragCoord.xy+field)-.5)*.32;
  if(noise<loop.w*.14) c=mix(c,vec3(.74),step(.36,fract(q.x+noise*14.))*.7);
  if(!first) {
    vec3 last=texture(past,uv).rgb;
    if(store.y>0.) c=mix(c,texture(past,uv+motion(uv)).rgb,store.y*.987);
    float angle=(loop.x-.5)*1.2;
    vec2 spin=(uv-.5)*vec2(textureSize(past,0));
    spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*spin;
    vec2 back=.5+spin*exp2((.5-store.w)*1.6)/vec2(textureSize(past,0));
    c=mix(c,texture(past,back).rgb,loop.y*.97);
    if(abs(fract(uv.x-time*.37)-.5)>.025) c=mix(c,last,store.x);
    if(store.z>=.5) c=last;
  }
  c=mix(dry,c,loop.z);
  if(crt){
    c=(mix(vec3(y(c)),c,tube.z*2.)-.5)*tube.y*2.+tube.x;
    if(!first) c=max(c,texture(past,uv).rgb*vec3(.45,.62,.51));
  }
  if(!first) {
    vec3 was=texture(past,uv).rgb;
    c=clamp(c,was-limit,was+limit);
  }
  color=vec4(clamp(c,0.,1.),1.);
}`;
/** @typedef {{ p: WebGLProgram; u(k: string): WebGLUniformLocation | null; fb: WebGLFramebuffer | null; paths: Map<string, S88VisionPath> }} VisionDevice */
/** @type {WeakMap<WebGL2RenderingContext, VisionDevice>} */
const devices=new WeakMap();
/** @param {WebGL2RenderingContext} gl @returns {VisionDevice} */
function device(gl) {
  let d=devices.get(gl);
  if(d) return d;
  const p=/** @type {WebGLProgram} */ (gl.createProgram());
  for(const [type,code] of /** @type {const} */ ([[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]])){
    const shader=/** @type {WebGLShader} */ (gl.createShader(type));
    gl.shaderSource(shader,code);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader)??'shader compile failed');
    gl.attachShader(p,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)??'program link failed');
  /** @type {Record<string, WebGLUniformLocation | null>} */
  const names={};
  /** @param {string} k @returns {WebGLUniformLocation | null} */
  const u=k=>names[k]??=gl.getUniformLocation(p,k);
  d={p,u,fb:gl.createFramebuffer(),paths:new Map()};
  devices.set(gl,d);
  gl.canvas.addEventListener('webglcontextlost',()=>{for(const path of d.paths.values()) W.S88Pictures?.close(path.a);devices.delete(gl);},{once:true});
  return d;
}
/** @param {WebGL2RenderingContext} gl @param {number} w @param {number} h @returns {WebGLTexture} */
function texture(gl,w,h) {
  const t=/** @type {WebGLTexture} */ (gl.createTexture()),T=gl.TEXTURE_2D;
  gl.bindTexture(T,t);
  gl.texImage2D(T,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(T,k,gl.LINEAR);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(T,k,gl.CLAMP_TO_EDGE);
  return t;
}
/** @type {S88VisionApi['release']} */
function release(gl,id) {
  const d=devices.get(gl);
  if(!d) return;
  for(const [k,path] of d.paths) if(id==null||k===id) {
    for(const t of path.textures) gl.deleteTexture(t);
    W.S88Pictures?.close(path.a);
    d.paths.delete(k);
  }
  if(id==null) {
    gl.deleteFramebuffer(d.fb);gl.deleteProgram(d.p);devices.delete(gl);
  }
}
/** @param {Song} s @param {number} t @returns {number} */
const barAt=(s,t)=>{const tm=M.tempoMap(s); return (tm?tm.step(t)/16:0) || t*(s.bpm||120)/240;};
function time(){
  const q=W.S88RoomCamera?.taking;
  if(q) return q.pos*15/q.on.bpm;
  const step=M.heardSteps?.()||0;
  return M.tempoMap(M.song)?.at(step) || step*15/(M.song.bpm||120);
}
/** @param {number} v @returns {number} */
const safe=v=>Number.isFinite(v)?Math.max(0,Math.min(100,v)):0;
/** @type {S88VisionApi['settings']} */
function settings(s,sec,wait){
  const d=R.read(s),set={...R.defaults,...d.set},bar=barAt(s,sec);
  const autoApi=/** @type {{ on(lane: unknown): boolean; place(lane: unknown, bar: number, cur: number): number }} */ (W.S88Automation);
  for(const lane of s.automation||[]) {
    const match=/^vid\.glitch\.(\w+)$/i.exec(String(lane.target?.param??''));
    const key=match?.[1]?.toUpperCase();
    if(key && Object.hasOwn(R.defaults,key) && autoApi.on(lane))
      set[key]=safe(autoApi.place(lane,bar,(set[key]??0)/100)*100);
  }
  for(const [k,m] of Object.entries(d.moves||{})){
    const trackIdx=m?.track;
    const t=trackIdx!=null?s.tracks[trackIdx]:undefined;
    if(!t||trackIdx==null||!Object.hasOwn(R.defaults,k)) continue;
    const lfoList=/** @type {{ lfo?: unknown[] } | undefined} */ (/** @type {unknown} */ (t.patch))?.lfo;
    const f=m.lfo!=null?lfoList?.[m.lfo-1]:undefined;
    const v=m.by==='LFO'?(f && W.S88RoomCamera?W.S88RoomCamera.lfo(f,bar*4,s.bpm):0):
      m.by==='PITCH'?(W.S88NewSchool.clock(s,bar).read(trackIdx)[0]?.pitch||0)/127:
      W.S88VideoListen.read(s,Math.floor(sec*25),trackIdx,wait)?.level;
    set[k]=safe((set[k]??0)+(v||0)*m.deep);
  }
  return set;
}
/** @param {number} width @param {number} height @returns {HTMLCanvasElement} */
const sheet=(width,height)=>Object.assign(W.document.createElement('canvas'),{width,height});
/** @type {Set<Song>} */
const dryBusy=new Set();
/** @type {Promise<void> | null} */
let ready=null;
/** @type {Song | null} */
let filmSong=null;
/** @type {VideoFilmProject | null} */
let project=null;
/** @type {WeakMap<HTMLCanvasElement, { buffers: Record<string, unknown>; a?: HTMLCanvasElement; b?: HTMLCanvasElement }>} */
const scratch=new WeakMap();
/** @type {S88VisionApi['source']} */
function source(s,ref,sec,out,wait,dry,printing=false) {
  if(dry && (ref==='dry'||ref==='film')) return dry;
  const E=W.S88VideoEngine,g=out.getContext('2d'),w=out.width,h=out.height;
  if(!g) return out;
  /** @param {CanvasImageSource | null | undefined} image */
  const draw=image=>{if(image) g.drawImage(image,0,0,w,h);};
  g.fillStyle='#000';g.fillRect(0,0,w,h);
  if(ref==='dry'||ref==='film'){
    if(dryBusy.has(s)) return out;
    if(!W.S88Video && W.S88Surface?.page?.g?.X){
      wait(ready ||= W.S88Surface.page.g.X.videoReady().catch(()=>{ready=null;}));return out;
    }
    // The editor can have a default film before its first saved cut.
    const edit=s===M.song && W.S88Video?.project?.();
    if(!edit && filmSong!==s){project=E.filmProject(s);filmSong=s;}
    const film=edit||project;
    if(!film?.scenes?.length) return out;
    E.setShape(film.shape||'WIDE');
    const bar=barAt(s,sec),at=E.resolveAtBar(film,bar),cv=W.S88NewSchool.clock(s,bar);
    const pool=scratch.get(out)||{buffers:{}};
    scratch.set(out,pool);
    /** @param {HTMLCanvasElement} c @param {number} i @param {number} f */
    const paint=(c,i,f)=>{
      const ctx=c.getContext('2d');
      if(!ctx) return;
      ctx.save();ctx.scale(w/E.W,h/E.H);
      try {
        E.still(c,film.scenes[i],f,sec,cv,{level:cv.level(),film,song:s,bpm:s.bpm,wait,buffers:pool.buffers,
          liveCamera:!printing,beat:bar*4,
          lyrics:W.S88Video?.lyrics?.(s,bar),clock:{start:at.start,secs:(/** @type {number} */ b)=>M.tempoMap(s)?.at(b*16)??b*240/s.bpm}});
      } finally {ctx.restore();}
    };
    dryBusy.add(s);
    try {
      paint(out,at.sceneIdx,at.localFrac);
      if(at.inTrans){
        const a=pool.a ||= sheet(w,h),b=pool.b ||= sheet(w,h);
        for (const c of [a,b]) if (c.width!==w || c.height!==h) Object.assign(c,{width:w,height:h});
        paint(a,at.prevIdx??0,at.prevFrac??0);
        E.change(b,a,out,at.trans,at.transProg??0);draw(b);
      }
    } finally {dryBusy.delete(s);}
  } else if(R.valid(s,ref)){
    const [kind,num='']=ref.split(':'),n=Math.floor(sec*25+1e-6);
    if(kind==='field') {g.fillStyle='#'+num;g.fillRect(0,0,w,h);}
    if(kind==='photo') {
      const img=E.getPhoto(num);
      if(img?.naturalWidth) draw(img);
      else if(img&&!img.complete) wait(img.decode().catch(()=>{}));
    }
    if(kind==='track'){
      const sample=W.S88VideoListen.read(s,n,[0,+num,-1,0,1],wait);
      g.lineWidth=2;g.strokeStyle='#95ffe0';g.beginPath();
      const trace=sample?.trace;
      if(trace) trace[0].forEach((x,i)=>g.lineTo(w*(.5+x*.47),h*(.5+(trace[1][i]??0)*.47)));
      g.stroke();
    }
    if(kind==='scope'||kind==='synth') {
      /** @type {Promise<unknown>[]} */
      const missing=[];
      draw(W.S88VideoPlay.frame(+num,n,missing,s)?.image);missing.forEach(wait);
    }
    if(kind==='camera'||kind==='clip'){
      const footage=/** @type {{ film(id: string): { state: string; opened: Promise<unknown>; secs: number; camera?: boolean; shot(beat: number, w: number, h: number, live: boolean): { image: CanvasImageSource } | null; waits(): boolean; at(t: number): { image: CanvasImageSource } | null; has(t: number): boolean; exact(t: number): Promise<unknown> } }} */ (W.S88Footage);
      const f=footage.film(kind==='clip'?ref.slice(5):ref);
      if(f.state==='opening') wait(f.opened);
      else if(f.state!=='lost'){
        const at=sec%(f.secs||1);
        if(f.camera) {
          const shot=f.shot(barAt(s,sec)*4,w,h,!printing);
          draw(shot?.image);
          if(!W.S88RoomCamera?.taking && f.waits()) wait(new Promise(done=>setTimeout(done,40)));
        }
        else {
          draw(f.at(at)?.image);
          if(!f.has(at)) wait(f.exact(at));
        }
      }
    }
  }
  return out;
}
/** @param {number} px @returns {number} */
function width(px){
  return Math.min(W.innerWidth<600?384:896,Math.max(128,128*Math.ceil(px/128)));
}
/** @param {WebGL2RenderingContext} gl @param {string} id @param {number} w @param {number} h @returns {S88VisionPath} */
function pathFor(gl,id,w,h) {
  const d=device(gl);
  let a=d.paths.get(id);
  if(!a||a.w!==w||a.h!==h){
    const picture=sheet(w,h);
    if(a){
      W.S88Pictures?.move(a.a,picture);
      release(gl,id);
    }
    const textures=[texture(gl,w,h),texture(gl,w,h),texture(gl,w,h),texture(gl,w,h),texture(gl,w,h)];
    const [feed,matte,last,prev,next]=/** @type {[WebGLTexture, WebGLTexture, WebGLTexture, WebGLTexture, WebGLTexture]} */ (textures);
    a={textures,w,h,feed,matte,last,prev,next,a:picture,b:sheet(w,h)};
    d.paths.set(id,a);
  }
  return a;
}
/** @param {string} ref @returns {boolean} */
const returning=ref=>ref==='glitch'||ref==='film';
/** @type {S88VisionApi['render']} */
function render(gl,id,w,h,ref,sec,options={}){
  try { return picture(gl,id,w,h,ref,sec,options); }
  catch(e){ if(!gl?.isContextLost()) throw e; return null; }
}
/** @type {S88VisionApi['render']} */
function picture(gl,id,w,h,ref,sec,options={}){
  if(!gl || gl.isContextLost() || !(w>0 && h>0)) return null;
  const {dry,song:s=M.song,tube,missing,reset}=options;
  const lab=!dry && !options.tape && returning(ref) ? s.videoLab : undefined;
  const pictures=!!lab?.tracks.length;
  const desk=R.read(s),wet=!pictures && returning(ref) && !!desk.on;
  const d=device(gl),{p,u}=d;
  const a=pathFor(gl,id,w,h);
  const n=Math.floor(sec*25+1e-6),stamp=[ref,n,tube,options.stamp].join();
  if(!reset && !W.S88RoomCamera?.taking && a.song===s && a.stamp===stamp && !a.pending) return a;
  /** @type {Promise<unknown>[]} */
  const tasks=[];
  /** @param {Promise<unknown>} q */
  const wait=q=>{if(q) tasks.push(q);};
  const set=wet?settings(s,sec,wait):R.defaults;
  const left=wet?desk.in||'dry':returning(ref)?'dry':ref;
  const right=wet?desk.key||'field:ff8438':'';
  /** @param {string} k @param {HTMLCanvasElement} c @returns {HTMLCanvasElement} */
  const give=(k,c)=>returning(k)?c:source(s,k,sec,c,wait,dry,options.printing);
  const image=options.tape||(pictures && lab && !W.S88Pictures.needsFilm(lab)?a.a:give(left,a.a)), other=set['KEY']?give(right,a.b):null;
  if (pictures) {
    if(reset) W.S88Pictures.seek(image);
    W.S88Pictures.render(s,image,barAt(s,sec)*4,!options.printing && W.S88App.playing(),tasks,!!options.printing);
  } else W.S88Pictures?.close(a.a);
  if(tasks.length&&missing){missing.push(...tasks);return null;}
  // A decoder can still be seeking the exact picture while it has a useful
  // nearby one. Show it live. Only the printer must wait for every input.
  const pending=tasks.length>0;
  if(pending && a.pending && a.song===s && a.stamp===stamp) return a;
  const stopped=!W.S88App.playing() && !options.printing && !W.S88RoomCamera?.taking;
  const standing=/** @type {{ standing?(): { song?: unknown } }} */ (/** @type {unknown} */ (M)).standing;
  const sId=/** @type {{ id?: unknown }} */ (/** @type {unknown} */ (s)).id;
  const documentId=s===M.song ? standing?.().song ?? sId : sId;
  const prevSec=a.sec??0;
  const first=!!reset || a.n==null ||
    (!!W.S88RoomCamera?.taking?.still && (sec<=prevSec || sec-prevSec>.5 || a.documentId!==documentId)) ||
    stopped &&
    (a.documentId!==documentId || !!a.pending || sec<prevSec || sec-prevSec>.5);
  a.pending=pending;
  // Fade large steps over several fields, including a change of source.
  const limit=desk.fast===true?1:Math.min(.16,Math.max(1,n-(a.n??n)||1)*1.45/25);
  const framebuffer=/** @type {WebGLFramebuffer | null} */ (gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING));
  const viewport=/** @type {Int32Array} */ (gl.getParameter(gl.VIEWPORT));
  const depth=gl.isEnabled(gl.DEPTH_TEST),blend=gl.isEnabled(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
  gl.useProgram(p);gl.bindVertexArray(null);
  const ctx=gl;
  const T=ctx.TEXTURE_2D;
  /** @param {string} name @param {number} index @param {WebGLTexture} t @param {HTMLCanvasElement | null} [img] */
  function input(name,index,t,img){
    ctx.activeTexture(ctx.TEXTURE0+index);ctx.bindTexture(T,t);
    if(img) ctx.texImage2D(T,0,ctx.RGBA8,ctx.RGBA,ctx.UNSIGNED_BYTE,img);
    ctx.uniform1i(u(name),index);
  }
  input('feed',0,a.feed,image);input('matte',1,a.matte,other);
  input('past',2,a.last);input('before',3,a.prev);
  gl.uniform1i(u('first'),+first);
  gl.uniform1i(u('returnA'),+returning(left));gl.uniform1i(u('returnB'),+returning(right));
  gl.uniform1f(u('time'),sec);
  gl.uniform1f(u('limit'),limit);
  /** @param {string} k @param {...string} names */
  const knobs=(k,...names)=>gl.uniform4fv(u(k),names.map(nm=>safe(set[nm]??0)/100));
  knobs('sweep','LINE','FRAME','DRIFT','BEND');knobs('keyer','CUT','SOFT','KEY','DYE');
  knobs('tape','JITTER','SYNC','WEAR','SORT');knobs('store','SLIT','MOSH','HOLD','ZOOM');
  knobs('loop','TURN','ECHO','MIX','DROP');
  gl.uniform2f(u('finish'),(set['MIRROR']??0)/100,(set['HUE']??0)/100);
  gl.uniform1i(u('crt'),+!!tube);gl.uniform4fv(u('tube'),tube||[.5,.5,.5,.5]);
  gl.bindFramebuffer(gl.FRAMEBUFFER,d.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,a.next,0);
  gl.viewport(0,0,w,h);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(viewport[0]??0,viewport[1]??0,viewport[2]??w,viewport[3]??h);
  if(depth) gl.enable(gl.DEPTH_TEST);
  if(blend) gl.enable(gl.BLEND);
  gl.activeTexture(gl.TEXTURE0);
  [a.feed,a.prev]=[a.prev,a.feed];[a.next,a.last]=[a.last,a.next];
  Object.assign(a,{documentId,stamp:W.S88RoomCamera?.taking?'':stamp,n,sec,song:s});
  return a;
}
/** @param {number} slot @param {string} [fallback] @returns {string} */
const channel=(slot,fallback='film')=>W.S88VideoPatch.find(M.song,slot)?.video?.channel||fallback;
/** @type {S88VisionApi['tuned']} */
function tuned(slot,ch) {
  if(ch==null) {
    const t=W.S88VideoPatch.find(M.song,slot);
    if(t?.kind==='screen') ch=Math.round(W.S88Tabletop.value(t,'SHOWS')*.64);
  }
  return channel(slot,ch?'camera:'+(ch-1):'film');
}
/** @type {S88VisionApi['tv']} */
function tv(gl,t,px,tape){
  const ref=tape?'dry':tuned(t.slot,Math.round(t.v?.('SHOWS')??0));
  const tube=['BRIGHT','CONTRAST','COLOR','HOLD'].map(k=>(t.at?.(k)??50)/100);
  const w=width(px),sec=time();
  const a=render(gl,'tv'+t.slot,w,w*9/16,ref,sec,{tube,...(tape?{tape:tape.canvas, ...(tape.stamp!==undefined?{stamp:tape.stamp}:{})}:{})});
  if(!a) return null;
  return {tex:a.last,on:true,pending:a.pending,roll:sec*((tube[3]??.5)-.5)*2};
}
// A film outside the Room has no scene framebuffer. Blit the same pass to
// its canvas, reversing rows once at the boundary with the encoder.
/** @type {WebGL2RenderingContext | null} */
let output=null;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let timer;
/** @type {S88VisionApi['master']} */
function master(canvas,sec,opts={},missing) {
  const song=opts.song||M.song;
  if(!canvas||(!R.read(song).on&&!opts.force)) return;
  const w=canvas.width,h=canvas.height;
  if(!(w>0 && h>0)) return;
  if(output?.isContextLost()) output=null;
  const gl=output ||= sheet(w,h).getContext('webgl2',{alpha:false,antialias:false});
  if(!gl && opts.making) throw Error('Glitch needs WebGL2 to make a movie.');
  if(!gl) return;
  const ctx=gl;
  clearTimeout(timer);
  timer=setTimeout(()=>{
    release(ctx);
    ctx.getExtension('WEBGL_lose_context')?.loseContext();
    output=null;
  },30000);
  if(ctx.canvas.width!==w||ctx.canvas.height!==h) {ctx.canvas.width=w;ctx.canvas.height=h;}
  const a=render(ctx,opts.making?'export':opts.panel?'panel':'preview',w,h,opts.force?'glitch':'film',sec,
    {dry:canvas,song,...(missing?{missing}:{}),...(opts.reset!==undefined?{reset:opts.reset}:{}),...(opts.making!==undefined?{printing:opts.making}:{})});
  if(!a) return;
  ctx.bindFramebuffer(ctx.READ_FRAMEBUFFER,device(ctx).fb);
  ctx.framebufferTexture2D(ctx.READ_FRAMEBUFFER,ctx.COLOR_ATTACHMENT0,ctx.TEXTURE_2D,a.last,0);
  ctx.blitFramebuffer(0,0,w,h,0,h,w,0,ctx.COLOR_BUFFER_BIT,ctx.NEAREST);
  ctx.bindFramebuffer(ctx.READ_FRAMEBUFFER,null);
  canvas.getContext('2d')?.drawImage(ctx.canvas,0,0);
  if(a.pending) return false;
}
W.S88Vision={time,settings,width,channel,tuned,tv,render,release,master,source};
})(window);
