// One device. Programs live with the context, targets with the viewer.
// A target survives its pass only for a cross, a dry cable or a return.
(function(W){
'use strict';
const S=W.S88PictureShaders;
/** @typedef {{tex:WebGLTexture,fb:WebGLFramebuffer}} Target */
/** @typedef {{now:Target,then:Target}} Pair */
/** @param {PictureLab} lab */
function plan(lab){
  return lab.tracks.map(t=>({
    id:t.id,inputs:t.signals.map(x=>x.source),
    passes:t.stages.filter(s=>t.power!==0 && t.mix!==0 && s.on).map(s=>({id:s.id,kind:s.kind,cross:s.cross,
      history:s.kind==='feedback'||s.kind==='echo'}))
  }));
}
/** @param {WebGL2RenderingContext} gl */
function device(gl){
  /** @param {number} kind @param {string} text */
  function compile(kind,text) {
    const shader=gl.createShader(kind);
    if(!shader) throw Error('WebGL shader');
    gl.shaderSource(shader,text);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader)||'GLSL');
    return shader;
  }
  const vertex=compile(gl.VERTEX_SHADER,S.vertex);
  /** @param {string} name */
  function link(name){
    const program=gl.createProgram();
    const shader=compile(gl.FRAGMENT_SHADER,S.fragment(name));
    gl.attachShader(program,vertex);gl.attachShader(program,shader);
    gl.linkProgram(program);gl.deleteShader(shader);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program)||name);
    gl.useProgram(program);
    /** @param {string} key */
    const u=key=>gl.getUniformLocation(program,key);
    ['src','aux','prior','base'].forEach((key,i)=>gl.uniform1i(u(key),i));
    const settings=(S.keys[name]||[]).map(key=>({key,loc:u('u_'+key)}));
    return {program,settings,res:u('resolution'),beat:u('beat'),tick:u('tick'),
      wet:u('wet'),ready:u('ready'),previous:u('previous')};
  }
  const programs=new Map(Object.keys(S.keys).map(name=>[name,link(name)]));
  gl.deleteShader(vertex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  /** @param {PictureFrame} frame */
  function setup(frame){
    const {w,h,lab}=frame;
    /** @type {Target[]} */
    const allocated=[];
    function target(width=w,height=h){
      const tex=gl.createTexture(),fb=gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('VideoLab framebuffer');
      const result={tex,fb};
      allocated.push(result);
      return result;
    }
    const pair=()=>({now:target(),then:target()});
    /** @param {Pair} p */
    function flip(p){const x=p.now;p.now=p.then;p.then=x;return p.now;}
    const empty=target(1,1),scratch=pair(),mix=pair(),safe=pair(),stats=target(48,32),hold=target(1,1),emitted=target(48,1);
    const media=W.S88Pictures.sheet(w,h),overlay=target();
    const tracks=lab.tracks.map((t,i)=>{
      const retained=new Set(t.stages.map(s=>s.cross));
      return {track:t,dry:target(),sheet:frame.dry[i],index:i,
        history:t.signals.some(s=>s.source==='feedback')?pair():null,
        sockets:t.signals.map(s=>({s,other:lab.tracks.findIndex(o=>'track:'+o.id===s.source),
          upload:!['','self','feedback'].includes(s.source)&&!s.source.startsWith('track:')?target():null,
          image:empty})),
        stages:t.stages.map(s=>({s,prev:s.kind==='feedback'||s.kind==='echo'?pair():null,
          fixed:retained.has(s.id)?target():null,image:empty})),
        blend:['over','add','screen','multiply','difference'].indexOf(t.blend)};
    });
    /** @type {Target | undefined} */
    let inputMix;
    let last=-1,previous=0,row=0,count=0;
    /** @type {number[]} */
    const times=[];
    function checkpoint(){return {w,h,row,times,stats,safe:safe.now,last,previous,tracks,original:frame.original};}
    /** @param {ReturnType<typeof checkpoint>} old */
    function inherit(old){
      row=old.row;
      times.push(...old.times);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old.stats.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,stats.fb);
      gl.blitFramebuffer(0,0,48,32,0,0,48,32,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      /** @param {Target} from @param {Target} to */
      function resize(from,to){
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,from.fb);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,to.fb);
        gl.blitFramebuffer(0,0,old.w,old.h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.LINEAR);
      }
      resize(old.safe,safe.now);
      if(old.original!==frame.original) return;
      last=old.last;previous=old.previous;
      tracks.forEach((track,i)=>{
        const prior=old.tracks[i];
        if(track.history && prior?.history) resize(prior.history.now,track.history.now);
        track.stages.forEach(({prev},j)=>{
          const source=prior?.stages[j]?.prev;
          if(prev && source) resize(source.now,prev.now);
        });
      });
    }
    /** @param {Target} dest @param {HTMLCanvasElement} image */
    function upload(dest,image){
      gl.bindTexture(gl.TEXTURE_2D,dest.tex);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
    }
    /** @param {number} slot @param {Target} t */
    function bind(slot,t){gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,t.tex);}
    /** @param {string} name @param {Target} dest @param {Target} src @param {object} data */
    function pass(name,dest,src,data,aux=empty,prior=empty,base=src,wet=1,blend=0){
      const p=programs.get(name);
      if(!p) throw Error(name);
      gl.bindFramebuffer(gl.FRAMEBUFFER,dest.fb);
      if(name==='measure') gl.viewport(0,row,48,1);
      else if(name==='record') gl.viewport(0,0,48,1);
      else if(name==='guard') gl.viewport(0,0,1,1);
      else gl.viewport(0,0,w,h);
      gl.useProgram(p.program);
      bind(0,src);bind(1,aux);bind(2,prior);bind(3,base);
      gl.uniform2f(p.res,w,h);
      gl.uniform1f(p.beat,frame.beat);gl.uniform1f(p.tick,frame.frame);
      gl.uniform1f(p.previous,previous);gl.uniform1f(p.ready,+(last>=0));
      gl.uniform1f(p.wet,wet);
      for(const {loc,key} of p.settings){
        const value=key==='blend'?blend:key==='row'?row:key==='count'?count:
          key==='mode'?+(Reflect.get(data,key)==='key'):Reflect.get(data,key);
        gl.uniform1f(loc,value);
      }
      gl.drawArrays(gl.TRIANGLES,0,3);
      return dest;
    }
    /** @param {Target} from @param {Target} to */
    function copy(from,to){
      if(from===empty){
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,to.fb);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,from.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,to.fb);
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    }
    function present(){
      const canvas=gl.canvas;
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,safe.now.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
      gl.blitFramebuffer(0,0,w,h,0,h,w,0,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      return canvas;
    }
    function run(){
      if(last===frame.frame && !frame.refresh) return present();
      let solo=false;
      for(const a of tracks){
        if(a.track.solo && !a.track.mute) solo=true;
        if(a.sheet) upload(a.dry,a.sheet.canvas);
        for(const input of a.sockets){
          if(input.upload){
            media.clearRect(0,0,w,h);
            W.S88Pictures.source(frame,media,input.s.source,frame.beat);
            if(frame.preview?.track===a.track.id) frame.preview.show(input.s.source,media.canvas);
            upload(input.upload,media.canvas);
          }
        }
      }
      // A photo on a Paint insert can also be the first slow source.
      // Resolve it before advancing *any* history pointer on an exact frame.
      if(frame.missing){
        for(const a of tracks) for(const {s} of a.stages) if(s.on){
          if(s.kind==='paint') W.S88PictureArt.paint(frame,media,Number(s['sheet']),frame.beat,Number(s['first']),Number(s['period']));
          if(s.kind==='words' && document.fonts && W.S88App.drawings.FONTS.includes(String(s['face']))){
            const font=W.S88App.paint.font(String(s['face']),100);
            if(!document.fonts.check(font)) frame.missing.push(document.fonts.load(font));
          }
        }
        if(frame.missing.length) return null;
      }
      if(last!==frame.frame-1){
        last=-1;
        for(const a of tracks){
          if(a.history) copy(empty,a.history.now);
          for(const {prev} of a.stages) if(prev) copy(empty,prev.now);
        }
      }
      let composite=empty;
      for(const a of tracks){
        const t=a.track;
        if(t.mute || (solo&&!t.solo)) continue;
        let image=empty;
        for(const input of a.sockets){
          const s=input.s;
          input.image=input.upload || tracks[input.other]?.dry || (s.source==='self'?a.dry:
            s.source==='feedback'&&last>=0&&a.history?a.history.now:empty);
          if(s.source) image=pass('signal',flip(scratch),image,s,input.image);
        }
        // Preserve the socket mix only for a partial blend. All tracks
        // share this scratch target, and full wet needs no extra copy.
        const wet=t.power===0?0:t.mix??1;
        if(wet>0 && wet<1) copy(image,inputMix ||= target());
        if(wet>0) for(const stage of a.stages){
          const {s,prev,fixed}=stage;
          if(!s.on){
            // A bypassed tap must still survive scratch reuse downstream.
            if(fixed){copy(image,fixed);stage.image=fixed;}
            else stage.image=image;
            continue;
          }
          let aux=a.sockets[Number(s['signal'])]?.image || empty;
          if(s.kind==='words'||s.kind==='paint'){
            media.clearRect(0,0,w,h);
            if(s.kind==='words') W.S88PictureArt.words(frame,media,s,frame.beat);
            else W.S88PictureArt.paint(frame,media,Number(s['sheet']),frame.beat,Number(s['first']),Number(s['period']));
            upload(overlay,media.canvas);aux=overlay;
          }
          let base=image;
          if(s.cross) for(const other of a.stages) if(other.s.id===s.cross) base=other.image;
          const dest=prev?flip(prev):fixed||flip(scratch);
          image=stage.image=pass(s.kind,dest,image,s,aux,prev?.then,base,s.wet);
        }
        // Preview the return *before* other tracks, placement and opacity.
        // The final pass overwrites this blit before the canvas is presented.
        if(frame.preview?.feedback && frame.preview.track===t.id){
          const canvas=gl.canvas;
          if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER,image.fb);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
          gl.blitFramebuffer(0,0,w,h,0,h,w,0,gl.COLOR_BUFFER_BIT,gl.NEAREST);
          frame.preview.show('feedback',canvas);
        }
        if(a.history) copy(image,flip(a.history));
        composite=pass('layer',flip(mix),composite,t,image,empty,inputMix||empty,wet||1,a.blend);
      }
      last=frame.frame;previous=frame.beat;
      if(frame.replay) return null;
      return protect(composite);
    }
    /** @param {HTMLCanvasElement} source */
    function television(source){
      upload(overlay,source);
      return protect(overlay);
    }
    /** @param {Target} composite */
    function protect(composite){
      // Presentation time never follows a seek. Keep the sample before
      // the window, even across a resize or a change of song.
      const now=frame.making?(times.at(-1)??-40)+40:W.performance?.now()??Date.now();
      while(times.length>1 && (times[1]??now)<now-1000) times.shift();
      frame.deferred=times.length>=32;
      if(frame.deferred) return present();
      times.push(now);
      count=times.length;
      pass('measure',stats,composite,frame,empty,safe.now);
      pass('guard',hold,stats,frame);
      pass('final',flip(safe),composite,frame,hold,safe.then);
      // Replace a rejected candidate with the previous emitted row.
      pass('record',emitted,stats,frame,hold);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,emitted.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,stats.fb);
      gl.blitFramebuffer(0,0,48,1,0,row,48,row+1,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      row=(row+1)%32;
      return present();
    }
    function dispose(){
      for(const a of allocated){gl.deleteTexture(a.tex);gl.deleteFramebuffer(a.fb);}
    }
    return {run,television,dispose,checkpoint,inherit};
  }
  return {setup,programs};
}
/** @type {ReturnType<typeof device>|undefined} */
let gpu;
/** @type {WebGL2RenderingContext|null|undefined} */
let context;
/** @type {WeakMap<PictureFrame,ReturnType<ReturnType<typeof device>['setup']>>} */
let paths=new WeakMap();
function get(){
  if(!context){
    const canvas=document.createElement('canvas');
    context=canvas.getContext('webgl2',{antialias:false,depth:false,alpha:false});
    canvas.addEventListener('webglcontextrestored',()=>{gpu=undefined; W.S88Pictures.restored();});
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gpu=undefined;paths=new WeakMap();});
  }
  if(!context||context.isContextLost()) return;
  return gpu ||= device(context);
}
/** @param {PictureFrame} f */
function pathFor(f){
  const d=get();
  if(!d) return null;
  let path=paths.get(f);
  if(!path) paths.set(f,path=d.setup(f));
  return path;
}
/** @param {PictureFrame} f */
function draw(f){return safely(()=>pathFor(f)?.run())??null;}
/** A device may be evicted between the check and a shader or framebuffer allocation.
 * @template T @param {()=>T} run */
function safely(run){
  try { return run(); }
  catch(e){ if(!context?.isContextLost()) throw e; return undefined; }
}
/** @param {PictureFrame} f @param {HTMLCanvasElement} source */
function television(f,source){
  return safely(()=>pathFor(f)?.television(source));
}
/** @param {PictureFrame} f */
function release(f){paths.get(f)?.dispose(); paths.delete(f);}
/** @param {PictureFrame} old @param {PictureFrame} next */
function transfer(old,next){
  const path=paths.get(old);
  safely(()=>{
    if(!path || !gpu || context?.isContextLost()) return;
    const fresh=gpu.setup(next);
    fresh.inherit(path.checkpoint());
    paths.set(next,fresh);
  });
  release(old);
}
W.S88PictureGPU={television,plan,draw,release,transfer,lost:()=>!!context?.isContextLost(),compile:()=>Array.from(safely(get)?.programs.keys()||[])};
})(window);
