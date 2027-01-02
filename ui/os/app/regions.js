// Edits are ordinary document steps. A drag sends just its final coordinates.
(function () {
'use strict';
const {S88:M,S88C:C,S88Ops:O,S88Host:Host}=window;
/** @param {CommandCtx} c @param {CommandArgs} a */
const track=(c,a)=>c.s.tracks[a.t??c.t];
/** @param {CommandCtx} c @param {CommandArgs} a */
const map=(c,a)=>track(c,a)?.patch?.sampler;
/** @param {CommandCtx} c @param {CommandArgs} a */
const row=(c,a)=>map(c,a)?.regions[a.i];
/** @param {CommandCtx} c @param {CommandArgs} a @returns {(string | number)[]} */
const base=(c,a)=>['tracks',a.t??c.t,'patch'];
/** @param {CommandCtx} c @param {CommandArgs} a @returns {(string | number)[]} */
const place=(c,a)=>base(c,a).concat('sampler','regions',a.i);
/** @param {CommandCtx} c @param {CommandArgs} a */
const selected=(c,a)=>!!row(c,a);
const whyNot=()=>'Choose a region in the sampler';
/** @param {CommandCtx} c @param {CommandArgs} a @param {Record<string, string | number | undefined>} values */
const edit=(c,a,values)=>[O.set(place(c,a),{...row(c,a),...values})];
/** @param {SampleRegion} r */
const valid=r=>{
  if (!r || !Number.isInteger(r.sample) || r.sample<-1) return false;
  const lokey = typeof r.lokey === 'number' ? r.lokey : 0;
  const hikey = typeof r.hikey === 'number' ? r.hikey : 127;
  const lovel = typeof r.lovel === 'number' ? r.lovel : 0;
  const hivel = typeof r.hivel === 'number' ? r.hivel : 127;
  const loopMode = typeof r.loop_mode === 'string' ? r.loop_mode : undefined;
  const loopStart = typeof r.loop_start === 'number' ? r.loop_start : 0;
  const loopEnd = typeof r.loop_end === 'number' ? r.loop_end : undefined;
  const loopFade = typeof r.loop_crossfade === 'number' ? r.loop_crossfade : 0;
  return ((lokey>=0 && hikey>=0) || (lokey===-1 && hikey===-1 && (r.on_locc64!=null || r.on_hicc64!=null)))
    && hikey<=127 && lokey<=hikey
    && lovel>=0 && hivel<=127 && lovel<=hivel
    && (!loopMode?.startsWith('loop_') || (loopStart>=0 && (loopEnd==null || loopEnd>loopStart)))
    && loopFade>=0;
};
/** @param {CommandCtx} c @param {CommandArgs} a */
const melodic=(c,a)=>{ const tr = track(c,a); return tr !== undefined && tr.mode<3; };
const gen=()=>({i:0});
C.defs('sample',[
  {id:'sample.map',label:'USE REGIONS',icon:'piano',args:{t:'int?',map:'obj',name:'str?'},
    tip:'Play the map on this track',when:(c,a)=>melodic(c,a) && Array.isArray(a.map?.regions) &&
      a.map.regions.length>0 && a.map.regions.length<=window.S88SFZ.maxRegions && a.map.regions.every(valid),
    whyNot:()=> 'Choose a pitched track and a map with valid regions',
    gen:()=>({map:{regions:[{sample:0}]}}),
    run:(c,a)=>[O.replaceSound(base(c,a),M.patch({name:a.name||'Sampler',filter:0,slop:0,sampler:a.map,
      ops:[{type:'SAMPLE',sample:a.map.regions[0].sample}]})),O.set(['tracks',a.t??c.t,'mode'],0),
      ...(track(c,a)?.host ? [O.set(['tracks',a.t??c.t,'host'],null)] : [])]},
  {id:'sample.region',label:'EDIT REGION',noIcon:'drag',args:{t:'int?',i:'int',values:'obj'},
    tip:'Set the keys, velocities or sound of one region',gen:()=>({i:0,values:{lovel:1}}),
    when:(c,a)=>selected(c,a) && !!a.values && valid({...row(c,a),...a.values}),
    whyNot:()=> 'Choose a region and keep its low edge below its high edge',
    run:(c,a)=>edit(c,a,a.values)},
  {id:'sample.regionLoop',label:'MOVE LOOP',icon:'loop',args:{t:'int?',i:'int',start:'int',end:'int',fade:'num?',mode:'str?'},
    tip:'Set inclusive loop frames and fade time in seconds',gen:()=>({i:0,start:0,end:255}),
    when:(c,a)=>{
      const r = row(c,a);
      return !!r && a.start>=0 && a.end>a.start && a.end<(M.samples[r.sample]?.len??Infinity) &&
        (a.fade??0)>=0 && ['no_loop','one_shot','loop_continuous','loop_sustain'].includes(a.mode??'loop_continuous');
    },
    whyNot:()=> 'Keep both ends in the recording with at least two frames between them',
    run:(c,a)=>edit(c,a,{loop_start:a.start,loop_end:a.end,loop_crossfade:a.fade??0,loop_mode:a.mode??'loop_continuous'})},
  {id:'sample.regionFind',label:'FIND A LOOP',icon:'loop',args:{t:'int?',i:'int'},tip:'Match the wave at rising zero crossings',
    when:(c,a)=>{ const r = row(c,a); return !!r && r.sample>=0; },whyNot,gen,
    run:async(c,a)=>{
      const r = row(c,a);
      if (!r) return null;
      const s=M.samples[r.sample], d=s&&(s.data||await M.sampleData(s));
      const q=d&&window.S88App.loopFind(d,undefined,undefined,1)[0];
      if (!q) { Host.say('No matching zero crossings'); return null; }
      return edit(c,a,{loop_start:q.start,loop_end:q.end-1,loop_mode:'loop_continuous'});
    }},
  {id:'sample.sfz',outside:'it hands over a file',label:'EXPORT SFZ',icon:'save',args:{t:'int?',keys:'list?',velocities:'list?',render:'int?'},
    tip:'Save this sound as an SFZ and WAV files in a zip',when:(c,a)=>{ const tr = track(c,a); return !!tr && tr.mode!==4; },
    whyNot:()=> 'Choose an instrument or drum track',gen:()=>({keys:[60],velocities:[100]}),
    run:async(c,a)=>{
      const tr=track(c,a),F=window.S88SFZ,L=window.S88L,cap=L.downloadsCapability();
      if (!tr) return null;
      try {
        const active=tr.patch?.ops?.filter((/** @type {Operator} */ x)=>x.type!=='OFF')||[];
        const op0 = active[0];
        const source=!a.render && tr.mode!==3 && (map(c,a) || (active.length===1 && op0?.type==='SAMPLE' && F.operator(op0)));
        const bytes=source?await F.write(tr.name,source):await F.capture(tr,a.keys||[36,48,60,72,84],a.velocities||[64,112]);
        const r=await L.exportFile((tr.name||'Sampler').replace(/[^\w -]/g,'_')+'.zip',bytes,'application/zip',cap);
        Host.say(r.ok?'Saved SFZ':r.error||'Export cancelled');
      } catch(e) { Host.say(e instanceof Error ? e.message : String(e)); }
      return null;
    }}
]);
})();
