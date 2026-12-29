(()=>{
'use strict';
// Stereo peak tiles. Every tile starts at a multiple of 65,536 frames.
// Keep sample data only near the hand. Overview memory is independent of zoom.
/** @typedef {{readonly frames:number, readonly read:(part:number)=>Promise<Float32Array>}} WaveSource */
/** @typedef {{readonly first:number, readonly last:number, readonly reverse:boolean, readonly ink:string, readonly spectrum?:boolean}} WaveRange */
class S88WaveView {
  /** @param {WaveSource} source */
  constructor(source) {
    this.source=source;
    /** @type {Map<number,Float32Array>} */
    this.parts=new Map();
    /** @type {Map<number,Promise<void>>} */
    this.pending=new Map();
    /** @type {Map<number,Int8Array[]>} */
    this.peaks=new Map();
    /** @type {Map<number,HTMLCanvasElement>} */
    this.bands=new Map();
    /** @type {HTMLCanvasElement|null} */
    this.overview=null;
    this.summarized=new Set();
  }

  /** A one-way overview for a looper or tape outside the document's take library.
   * @param {number} frames @param {(start:number,end:number)=>Promise<string>} pcm
   * @param {()=>boolean} current */
  static async overview(frames,pcm,current) {
    const view=new S88WaveView({frames,read:async k=>{
      const data=await pcm(k*65536,Math.min(frames,(k+1)*65536));
      return new Float32Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
    }});
    for(let k=0;k*65536<frames;k++) {
      if(!current()) return null;
      await view.load(k,false);
    }
    return view;
  }

  /** @param {number} k @param {Uint8Array} levels */
  remember(k,levels) {
    const tile=document.createElement('canvas');
    tile.width=levels.length/192;
    tile.height=192;
    const ctx=tile.getContext('2d');
    if(!ctx) return;
    const img=ctx.createImageData(tile.width,192);
    for(let i=0;i<levels.length;i++) {
      const v=levels[i]??0;
      const p=4*((95-i%96+96*(Math.floor(i/96)%2))*tile.width+Math.floor(i/192));
      img.data[p]=v;
      img.data[p+1]=Math.max(0,v-90);
      img.data[p+2]=145-v/2;
      img.data[p+3]=v;
    }
    ctx.putImageData(img,0,0);
    // Keep a reduced stereo image of the whole take (at most 1.5 MiB).
    // Evicting a full tile must not erase that section at Fit zoom.
    const count=Math.ceil(this.source.frames/65536);
    if(count>32) {
      if(!this.overview) {
        this.overview=document.createElement('canvas');
        this.overview.width=Math.min(4096,count*8);
        this.overview.height=96;
      }
      const w=this.overview.width/count;
      this.overview.getContext('2d')?.drawImage(tile,k*w,0,w,96);
      this.summarized.add(k);
    }
    this.bands.delete(k);
    this.bands.set(k,tile);
    const oldest=this.bands.keys().next();
    if(this.bands.size>32 && !oldest.done) this.bands.delete(oldest.value);
  }

  /** @param {Float32Array} pair @param {number} size */
  static outline(pair,size) {
    const bins=new Int8Array(Math.ceil(pair.length/(2*size))*4);
    for(let i=0;i<pair.length;i+=2) {
      const j=4*Math.floor(i/(2*size));
      for(let ch=0;ch<2;ch++) {
        const p=j+2*ch;
        const v=Math.round(127*Math.max(-1,Math.min(1,pair[i+ch]??0)));
        if(v<(bins[p]??0)) bins[p]=v;
        if(v>(bins[p+1]??0)) bins[p+1]=v;
      }
    }
    return bins;
  }

  /** @param {number} k @param {boolean} detail */
  async load(k,detail) {
    if(k<0 || k*65536>=this.source.frames || this.parts.has(k) || (!detail&&this.peaks.has(k))) return;
    const job=this.pending.get(k);
    if(job) return job;
    const fetch=this.source.read(k).then(pair=>{
      if(!this.peaks.has(k)) this.peaks.set(k,[64,512,4096].map(n=>S88WaveView.outline(pair,n)));
      if(this.parts.size>=12) {
        const first=this.parts.keys().next();
        if(!first.done) this.parts.delete(first.value);
      }
      this.parts.set(k,pair);
    });
    this.pending.set(k,fetch);
    try {await fetch;} finally {this.pending.delete(k);}
  }

  /** @param {number} f @param {number} ch */
  sample(f,ch=0) {
    return this.parts.get(Math.floor(f/65536))?.[2*(f%65536)+ch]??0;
  }

  /** @param {number} f @param {number} radius */
  async crossing(f,radius) {
    const lo=Math.max(1,f-radius), hi=Math.min(this.source.frames-1,f+radius);
    for(let k=Math.floor((lo-1)/65536);k<=Math.floor(hi/65536);k++) await this.load(k,true);
    let best=Infinity, at=f;
    for(let i=lo;i<=hi;i++) {
      const a=this.sample(i), b=this.sample(i,1);
      if(a*this.sample(i-1)>0 && b*this.sample(i-1,1)>0) continue;
      const score=Math.abs(a)+Math.abs(b)+Math.abs(i-f)/radius;
      if(score<best) {best=score;at=i;}
    }
    return at;
  }

  /** Paint available tiles immediately. Missing tiles arrive in playback order.
   * @param {CanvasRenderingContext2D} ctx @param {WaveRange} range
   * @param {number} width @param {number} height */
  draw(ctx,range,width,height) {
    const span=range.last-range.first, step=span/width;
    const level=step>=4096?2:step>=512?1:step>=64?0:-1;
    const stride=level<0?1:64*8**level;
    if(range.spectrum) {
      ctx.save();
      if(range.reverse) {ctx.translate(width,0);ctx.scale(-1,1);}
      for(let k=Math.floor(range.first/65536);k*65536<range.last;k++) {
        const tile=this.bands.get(k);
        if(tile) {this.bands.delete(k);this.bands.set(k,tile);}
        const x=(k*65536-range.first)/step;
        if(tile) ctx.drawImage(tile,x,0,tile.width*1024/step,height);
        else if(this.overview && this.summarized.has(k)) {
          const w=this.overview.width/Math.ceil(this.source.frames/65536);
          ctx.drawImage(this.overview,k*w,0,w,96,x,0,Math.min(65536,this.source.frames-k*65536)/step,height);
        }
      }
      ctx.restore();
      ctx.globalAlpha=.67;
    }
    ctx.fillStyle=ctx.strokeStyle=range.ink;
    for(let ch=0;ch<2;ch++) {
      const amp=height*.23, mid=height*(.25+.5*ch);
      ctx.beginPath();
      for(let x=0;x<width;x++) {
        const a=range.reverse?range.last-(x+1)*step:range.first+x*step;
        const from=Math.floor(a/stride)*stride;
        if(step<1) {
          const f=Math.floor(a+step/2);
          const y=mid-this.sample(f,ch)*amp;
          const px=(range.reverse?range.last-f-.5:f+.5-range.first)/step;
          if(x===0) ctx.moveTo(px,y);
          else ctx.lineTo(px,y);
          if(step<=.18 && Math.abs(px-x)<.5) ctx.fillRect(px-2,y-2,4,4);
          continue;
        }
        let lo=0,hi=0;
        for(let f=from;f<a+step;f+=stride) {
          if(level<0) {
            const v=this.sample(f,ch);
            lo=Math.min(lo,v);hi=Math.max(hi,v);
          } else {
            const p=this.peaks.get(Math.floor(f/65536))?.[level];
            const j=4*Math.floor((f%65536)/stride)+ch*2;
            lo=Math.min(lo,(p?.[j]??0)/127);hi=Math.max(hi,(p?.[j+1]??0)/127);
          }
        }
        ctx.fillRect(x,mid-hi*amp,1,Math.max(1,(hi-lo)*amp));
      }
      ctx.stroke();
    }
    if(range.spectrum) ctx.globalAlpha=1;
  }
}
Object.assign(window,{S88WaveView});
})();
