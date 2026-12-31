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
function source(f,ctx,ref,beat,clip) {
  const {song,w,h,missing,playing} = f;
  if (ref === 'words' && clip?.words) {
    return W.S88PictureArt.words(f,ctx,clip.words,beat);
  }
  if (ref.startsWith('drawing:')) {
    const scratch=f.drawing ||= sheet(w,h);
    const data=f.pixels ||= scratch.createImageData(w,h);
    const surface=f.surface ||= {width:w,height:h,buffer:new Uint8Array(w*h),rgba:data.data};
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
        image = reel.shot(f.beat,w,h,playing)?.image;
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
    source(f,ctx,c.source,V.sourceBeat(c,local),c);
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
let busy = false;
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
 * @param {boolean} playing @param {Promise<unknown>[]} [missing] @param {boolean} [making] @param {PicturePreview} [preview] */
function render(song,canvas,beat,playing,missing,making=false,preview) {
  const lab = song.videoLab;
  if (!lab?.tracks.length || busy) return;
  let f = streams.get(canvas);
  const limit=f?.limit||1280;
  const width = making ? 1920 : Math.min(limit,Math.max(canvas.width,canvas.height));
  const frame = Math.floor(seconds(song,beat)*25+1e-6);
  if (!f || f.width!==width || f.song !== song || f.original !== lab) {
    const [w=1280,h=720] = size(lab.shape,width);
    if (f) W.S88PictureGPU?.release(f);
    const motion=W.S88PictureMotion?.bind(song,lab);
    f = {song,width,limit,original:lab,motion,lab:motion?.work||lab,w,h,playing,frame,beat,missing,film:canvas,out:sheet(w,h),
      dry:lab.tracks.map(()=>sheet(w,h))};
    f.reduced=!!W.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    streams.set(canvas,f);
  }
  const {w,h}=f;
  // A device without a working guard can display a still. It cannot
  // safely replace guarded playback with a moving unprocessed feed.
  if (f.still || (playing && f.shown && (f.frame===frame || f.reduced))) {
    canvas.getContext('2d')?.drawImage(f.out.canvas,0,0,canvas.width,canvas.height);
    return;
  }
  const start=playing&&!making ? W.performance?.now() : undefined;
  busy = true;
  try {
    f.frame = frame; f.beat = beat; f.playing = playing; f.missing = missing;
    f.preview=preview;
    f.motion?.step(f);
    const out = f.out;
    out.fillStyle = '#000';
    out.fillRect(0,0,w,h);
    let solo = false, i = 0;
    for (const t of f.lab.tracks) {
      if (t.solo && !t.mute) solo = true;
      const c = f.dry[i++];
      if (c) dry(f,c,t);
    }
    const result=W.S88PictureGPU?.draw(f);
    if (result) {
      f.shown=!missing?.length;
      out.drawImage(result,0,0,w,h);
      canvas.getContext('2d')?.drawImage(out.canvas,0,0,canvas.width,canvas.height);
      return;
    }
    f.still=!!W.S88PictureGPU && !missing?.length;
    i = 0;
    for (const t of f.lab.tracks) {
      const c = f.dry[i++];
      if (c && !t.mute && (!solo || t.solo)) layer(f,t,c.canvas);
    }
    canvas.getContext('2d')?.drawImage(out.canvas,0,0,canvas.width,canvas.height);
  } finally {
    busy=false;
    if(start!=null) pace(f,W.performance.now()-start);
  }
}
function close(/** @type {HTMLCanvasElement} */ canvas) {
  const f=streams.get(canvas);
  if(f) W.S88PictureGPU?.release(f);
  streams.delete(canvas);
}
W.S88Pictures = {frame:canvas=>streams.get(canvas),current:canvas=>streams.get(canvas)?.lab,close,render,size,needsFilm,source,dry,seconds,sheet};
})(window);
