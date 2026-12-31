// Build bindings once per edit. A frame moves only the private working copy.
(function(W){
'use strict';
/** @param {string} by @param {number} index @param {number} beat */
function wave(by,index,beat) {
  const phase=beat/2**((index%8)-2);
  if(by==='beat') return 1-(beat%1);
  if(by==='envelope') return Math.exp(-5*(phase%1));
  return Math.sin(phase*2*Math.PI);
}
/** @param {Song} song @param {PictureLab} lab */
function bind(song,lab,work=structuredClone(lab)) {
  const auto=W.S88Automation;
  // Keep the track, stage and socket objects already bound to the GPU.
  // Reset last frame's modulation before computing each new base value.
  if(work!==lab) for(const t of work.tracks){
    const source=lab.tracks.find(x=>x.id===t.id);
    if(!source) continue;
    for(const lane of [...t.routes.map(r=>r.target),...(song.automation||[]).map(l=>l.target.param)]){
      const dest=W.S88VideoLab.control(t,lane),original=W.S88VideoLab.control(source,lane);
      if(dest && original) Reflect.set(dest.owner,dest.key,Reflect.get(original.owner,original.key));
    }
  }
  const entries=work.tracks.flatMap(t=>{
    const lanes=(song.automation||[]).filter(l=>l.target.param.startsWith('vid.lab.'+t.id+'.')&&auto.on(l));
    const targets=new Set([...t.routes.map(r=>r.target),...lanes.map(l=>l.target.param)]);
    return Array.from(targets).flatMap(target=>{
      const d=W.S88VideoLab.control(t,target);
      if(!d || typeof d.spec[0]!=='number') return [];
      const lo=d.spec[0],span=Number(d.spec[1])-lo;
      return [{target,d,lo,span,v:((Reflect.get(d.owner,d.key)??Number(d.spec[2]))-lo)/span,
        routes:t.routes.filter(r=>r.target===target),lane:lanes.find(l=>l.target.param===target)}];
    });
  });
  /** @type {PictureFrame|undefined} */
  let now;
  /** @param {Promise<unknown>} p */
  const wait=p=>now?.missing?.push(p);
  /** @param {PictureRoute} r @param {PictureFrame} f */
  function sample(r,f) {
    if(r.by==='level'||r.by==='band'){
      const block=W.S88VideoListen.read(song,f.frame,r.track,wait);
      return (r.by==='level'?block?.level:block?.bands?.[r.index%3])||0;
    }
    if(r.by==='note'||r.by==='envelope'&&r.track>=0){
      const note=W.S88NewSchool.clock(song,f.beat/4).read(Math.max(0,r.track))[0];
      if(!note) return 0;
      return r.by==='note'?(note.pitch||0)/127:
        (note.velocity||0)*wave('envelope',r.index,(note.age||0)/4);
    }
    return wave(r.by,r.index,f.beat);
  }
  /** @param {PictureFrame} f */
  function step(f){
    now=f;
    for(const {lane,routes,d,lo,span,v} of entries) {
      let value=lane?auto.place(lane,f.beat/4,v):v;
      for(const route of routes) value+=sample(route,f)*route.depth;
      value=lo+Math.min(1,Math.max(0,value))*span;
      Reflect.set(d.owner,d.key,d.spec[3]?Math.round(value):value);
    }
  }
  return {work,step};
}
W.S88PictureMotion={bind,wave};
})(window);
