// The same clip clock and layer stack serve the desk, displays and printer.
(function (W) {
'use strict';
const V = W.S88VideoLab;
/** @param {string} shape @param {number} [width] */
function size(shape, width = 1920) {
  const h = Math.round(width * 9 / 16);
  return shape === 'wide' ? [width,h] : shape === 'tall' ? [h,width] : [h,h];
}
/** @param {number} w @param {number} h */
function sheet(w,h) {
  const canvas = Object.assign(document.createElement('canvas'), {width:w,height:h});
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas 2D');
  return ctx;
}
/** @type {WeakMap<Song,TempoMap|null>} */
const clocks=new WeakMap();
/** @param {Song} song @param {number} beat */
function seconds(song,beat) {
  let clock=clocks.get(song);
  if(clock===undefined) clocks.set(song,clock=W.S88.tempoMap(song));
  return clock?.at(beat*4) ?? beat*60/song.bpm;
}
/** @param {PictureFrame} f @param {CanvasRenderingContext2D} ctx @param {string} ref
 * @param {number} beat @param {PictureClip} [clip] */
function source(f,ctx,ref,beat,clip,key=false) {
  const {song,w,h,missing,playing} = f;
  if (ref === 'words' && clip?.words) {
    return W.S88PictureArt.words(f,ctx,clip.words,beat);
  }
  if (ref.startsWith('drawing:')) {
    const drawing=+ref.slice(8);
    const scene=song.drawings?.motion.find(sc=>sc?.slot===drawing);
    if(scene && document.fonts) for(const shape of scene.shapes){
      if(shape.kind!=='TEXT' || (shape.face??0)<3) continue;
      const name=W.S88App.drawings.FONTS[(shape.face??0)-3]||'SANS';
      const font=W.S88App.paint.font(name,100);
      if(!document.fonts.check(font)) missing?.push(document.fonts.load(font));
    }
    const scratch=f.drawing ||= sheet(w,h);
    const data=f.pixels ||= scratch.createImageData(w,h);
    const surface=f.surface ||= {width:w,height:h,buffer:new Uint8Array(w*h),rgba:data.data};
    if(missing?.length) return;
    surface.key=key;
    if(!W.S88App.drawings.picture(song,+ref.slice(8),beat*4,surface)) return;
    scratch.putImageData(data,0,0);
    ctx.drawImage(scratch.canvas,0,0,w,h);
    return;
  }
  if (ref.startsWith('paint:')) return W.S88PictureArt.paint(f,ctx,+ref.slice(6),beat);
  /** @type {CanvasImageSource | null | undefined} */
  let image;
  if (ref === 'film') image = f.film;
  else if (ref.startsWith('photo:')) {
    const photo = W.S88VideoEngine.getPhoto(ref.slice(6));
    if (photo?.naturalWidth) image = photo;
    else if (photo && !photo.complete) missing?.push(photo.decode().catch(()=>{}));
  } else if (ref.startsWith('synth:') || ref.startsWith('scope:')) {
    image = W.S88VideoPlay.frame(+ref.slice(6),f.frame,missing,song)?.image;
  } else {
    const camera = ref.startsWith('camera:');
    const reel = W.S88Footage.film(camera ? ref : ref.slice(5));
    if (reel.state === 'opening') missing?.push(reel.opened);
    else if (reel.state !== 'lost') {
      if (camera) {
        const shot = reel.shot(f.beat,w,h,playing || !f.making);
        if(shot){
          // All viewers share the wide negative. Centre-crop for portrait and square.
          const scale=Math.max(w/shot.w,h/shot.h);
          ctx.drawImage(shot.image,(w-shot.w*scale)/2,(h-shot.h*scale)/2,shot.w*scale,shot.h*scale);
        }
        if (!W.S88RoomCamera?.taking && reel.waits?.()) missing?.push(new Promise(ok=>setTimeout(ok,40)));
      } else {
        const t = seconds(song,beat);
        if (t < 0 || t >= reel.secs) return;
        const key = 'lab'+(clip?.id ?? ref);
        if (!playing && missing && !reel.has(t,reel.secs)) missing.push(reel.exact(t,1,key,reel.secs));
        image = reel.at(t,playing?1:0,key,reel.secs)?.image;
      }
    }
  }
  if (image) ctx.drawImage(image,0,0,w,h);
}
/** @param {PictureFrame} f @param {CanvasRenderingContext2D} ctx @param {PictureTrack} track */
function dry(f,ctx,track) {
  ctx.clearRect(0,0,f.w,f.h);
  for (const c of track.clips) {
    const local = f.beat-c.at, gain = V.opacity(c,local);
    if (!gain) continue;
    ctx.save();
    ctx.globalAlpha = gain;
    if (c.fadeIn && gain < 1) ctx.globalCompositeOperation = 'lighter';
    source(f,ctx,c.source,V.sourceBeat(c,local),c,c.key===1);
    ctx.restore();
  }
}
/** @type {Record<string,GlobalCompositeOperation>} */
const modes = {over:'source-over',add:'lighter',screen:'screen',multiply:'multiply',difference:'difference'};
/** @param {PictureFrame} f @param {PictureTrack} t @param {CanvasImageSource} image */
function layer(f,t,image) {
  const {out,w,h} = f;
  out.save();
  out.globalAlpha = t.opacity;
  out.globalCompositeOperation = modes[t.blend] || 'source-over';
  out.translate(t.x*w,t.y*h);
  out.rotate(t.turn*Math.PI/180);
  out.scale(t.size,t.size);
  out.drawImage(image,-w/2,-h/2,w,h);
  out.restore();
}
/** @type {WeakMap<HTMLCanvasElement,PictureFrame>} */
const streams = new WeakMap();
/** @type {PictureFrame|undefined} */
let busy;
let generation=0;
function restored(){generation++;}
/** @param {HTMLCanvasElement} canvas */
function seek(canvas){const f=streams.get(canvas);if(f) f.shown=false;}
/** @param {HTMLCanvasElement} from @param {HTMLCanvasElement} to */
function move(from,to){
  const f=streams.get(from);
  if(f){streams.delete(from);streams.set(to,f);f.film=to;}
}
/** @param {PictureLab} lab */
function needsFilm(lab) {
  for(const t of lab.tracks) {
    for(const c of t.clips) if(c.source==='film') return true;
    for(const s of t.signals) if(s.source==='film') return true;
  }
  return false;
}
// Change resolution only after sustained pressure. A cold program compile
// or a still does not decide the playing size. Printing never uses pacing.
/** @param {PictureFrame} f @param {number} ms */
function pace(f,ms) {
  f.slow = ms>24 ? (f.slow||0)+1 : Math.max(0,(f.slow||0)-1);
  f.quick = ms<7 ? (f.quick||0)+1 : 0;
  if((f.slow||0)>7) f.limit=Math.max(384,Math.floor((f.limit||1280)*.75));
  if((f.quick||0)>300) f.limit=Math.min(1280,Math.ceil((f.limit||1280)*4/3));
}

/** @param {Song} song @param {HTMLCanvasElement} canvas @param {number} beat
 * @param {boolean} playing @param {Promise<unknown>[]} [missing] @param {boolean} [making] @param {PicturePreview} [preview] @param {number} [printWidth] */
function render(song,canvas,beat,playing,missing,making=false,preview,printWidth=1920) {
  const lab = song.videoLab;
  if (!lab?.tracks.length) return close(canvas);
  /** @param {PictureFrame} viewer */
  const show=viewer=>canvas.getContext('2d')?.drawImage(viewer.out.canvas,0,0,canvas.width,canvas.height);
  // A Room camera sees the last finished frame, never this frame's work.
  if(busy){show(busy);return;}
  let f=streams.get(canvas);
  const limit=f?.limit||1280;
  const width=making?printWidth:Math.min(limit,Math.max(canvas.width,canvas.height));
  const frame=Math.floor(seconds(song,beat)*25+1e-6);
  const gpu=W.S88PictureGPU;
  if(!f || f.width!==width || f.original!==lab || f.making!==making){
    const [w=1280,h=720]=size(lab.shape,width);
    const motion=W.S88PictureMotion?.bind(song,lab);
    const old=f;
    f={song,width,limit,original:lab,motion,lab:motion?.work||lab,w,h,playing,frame,beat,missing,
      making,generation,film:canvas,out:sheet(w,h),dry:lab.tracks.map(()=>sheet(w,h))};
    f.out.fillStyle='#000';f.out.fillRect(0,0,w,h);
    if(old){
      f.out.drawImage(old.out.canvas,0,0,w,h);
      if(old.making===making) gpu?.transfer?.(old,f);
      else gpu?.release(old);
      if(old.original===lab && old.making===making){
        f.shown=!!old.shown;
        f.still=!!old.still;
        if(old.presented!=null) f.presented=old.presented;
      }
    }
    streams.set(canvas,f);
  }else if(f.song!==song){
    f.song=song;
    if(f.motion) f.motion=W.S88PictureMotion.bind(song,lab,f.lab);
    f.refresh=true;
  }
  if(f.generation!==generation){
    f.generation=generation; f.shown=f.still=false;
  }
  f.reduced=!making && !!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(!making && (f.still || f.shown && (f.reduced || playing && f.presented===frame && !f.refresh))){
    show(f);return;
  }
  const start=playing&&!making ? W.performance?.now() : undefined;
  const {w,h,out}=f;
  busy=f;
  try {
    const clock=clocks.get(song);
    const last=f.presented;
    const history=lab.tracks.some(t=>t.signals.some(x=>x.source==='feedback') ||
      t.stages.some(x=>x.kind==='feedback'||x.kind==='echo'));
    // Warm returns on a discontinuity, without sending intermediate
    // pictures to the monitor or counting them in its flash window.
    let first=frame;
    if(history && last!=null && frame!==last && frame!==last+1 && !needsFilm(lab))
      first=Math.max(0,frame-25,last<frame?last+1:0);
    for(let n=first;n<=frame;n++){
      f.frame=n;f.beat=clock?clock.step(n/25)/4:n*song.bpm/1500;
      f.playing=playing;f.missing=missing??[];f.replay=n!==frame;
      f.preview=f.replay?undefined:preview;
      f.motion?.step(f);
      let solo=false,i=0;
      for(const t of f.lab.tracks){
        if(t.solo&&!t.mute) solo=true;
        const c=f.dry[i++];
        if(c) dry(f,c,t);
      }
      const result=gpu?.draw(f);
      if(gpu?.lost?.()){
        if(making) throw Error('VideoLab lost WebGL2 during export');
        show(f);return;
      }
      if(f.missing.length){f.shown=false;show(f);return;}
      f.refresh=!!f.deferred;
      if(f.replay) continue;
      if(!result && making) throw Error('VideoLab export requires WebGL2');
      f.shown=!!result;
      f.presented=frame;
      if(result) out.drawImage(result,0,0,w,h);
      else{
        f.still=!!gpu;
        out.fillStyle='#000';out.fillRect(0,0,w,h);
        i=0;
        for(const t of f.lab.tracks){
          const c=f.dry[i++];
          if(c && !t.mute && (!solo || t.solo)) layer(f,t,c.canvas);
        }
      }
      show(f);
    }
  } finally {
    busy=undefined;
    if(start!=null) pace(f,W.performance.now()-start);
  }
}
function close(/** @type {HTMLCanvasElement} */ canvas) {
  const f=streams.get(canvas);
  if(f) W.S88PictureGPU?.release(f);
  streams.delete(canvas);
}
// One output path per physical screen. Input changes (including snow
// and the tape head) do not reset this final presentation history.
/** @param {Song} song @param {HTMLCanvasElement} canvas @param {HTMLCanvasElement} source @param {boolean} jump */
function television(song,canvas,source,jump){
  let f=streams.get(canvas);
  if(!f){
    const {width:w,height:h}=canvas;
    f={song,w,h,film:canvas,frame:0,beat:0,playing:false,missing:undefined,
      lab:{shape:'wide',next:1,tracks:[]},dry:[],out:sheet(w,h),generation};
    streams.set(canvas,f);
  }
  f.song=song;
  if(f.shown && !jump && W.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  f.out.drawImage(source,0,0,f.w,f.h);
  const image=W.S88PictureGPU?.television(f,f.out.canvas);
  if(image || !f.shown){
    canvas.getContext('2d')?.drawImage(image||f.out.canvas,0,0);
    f.shown=true;
  }
}
W.S88Pictures = {television,move,restored,seek,frame:canvas=>streams.get(canvas),current:canvas=>streams.get(canvas)?.lab,close,render,size,needsFilm,source,dry,seconds,sheet};
})(window);
