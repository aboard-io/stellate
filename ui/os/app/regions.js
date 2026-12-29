// Edits are ordinary document steps. A drag sends just its final coordinates.
(function () {
'use strict';
const {S88:M,S88C:C,S88Ops:O,S88Host:Host}=window;
const track=(c,a)=>c.s.tracks[a.t??c.t];
const map=(c,a)=>track(c,a)?.patch?.sampler;
const row=(c,a)=>map(c,a)?.regions[a.i];
const base=(c,a)=>['tracks',a.t??c.t,'patch'];
const place=(c,a)=>base(c,a).concat('sampler','regions',a.i);
const selected=(c,a)=>!!row(c,a);
const whyNot=()=>'Choose a region in the sampler';
const edit=(c,a,values)=>[O.set(place(c,a),{...row(c,a),...values})];
const valid=r=>r && Number.isInteger(r.sample) && r.sample>=-1 &&
  ((r.lokey??0)>=0 && (r.hikey??127)>=0 || r.lokey===-1 && r.hikey===-1 && (r.on_locc64!=null || r.on_hicc64!=null)) && (r.hikey??127)<=127 && (r.lokey??0)<=(r.hikey??127) &&
  (r.lovel??0)>=0 && (r.hivel??127)<=127 && (r.lovel??0)<=(r.hivel??127) &&
  (!r.loop_mode?.startsWith('loop_') || (r.loop_start??0)>=0 && (r.loop_end==null || r.loop_end>(r.loop_start??0))) &&
  (r.loop_crossfade??0)>=0;
const melodic=(c,a)=>track(c,a)?.mode<3;
const gen=()=>({i:0});
C.defs('sample',[
  {id:'sample.map',label:'USE REGIONS',icon:'piano',args:{t:'int?',map:'obj',name:'str?'},
    tip:'Play the map on this track',when:(c,a)=>melodic(c,a) && Array.isArray(a.map?.regions) &&
      a.map.regions.length>0 && a.map.regions.length<=window.S88SFZ.maxRegions && a.map.regions.every(valid),
    whyNot:()=> 'Choose a pitched track and a map with valid regions',
    gen:()=>({map:{regions:[{sample:0}]}}),
    run:(c,a)=>[O.set(base(c,a),M.patch({name:a.name||'Sampler',filter:0,slop:0,sampler:a.map,
      ops:[{type:'SAMPLE',sample:a.map.regions[0].sample}]})),O.set(['tracks',a.t??c.t,'mode'],0)]},
  {id:'sample.region',label:'EDIT REGION',noIcon:'drag',args:{t:'int?',i:'int',values:'obj'},
    tip:'Set the keys, velocities or sound of one region',gen:()=>({i:0,values:{lovel:1}}),
    when:(c,a)=>selected(c,a) && !!a.values && valid({...row(c,a),...a.values}),
    whyNot:()=> 'Choose a region and keep its low edge below its high edge',
    run:(c,a)=>edit(c,a,a.values)},
  {id:'sample.regionLoop',label:'MOVE LOOP',icon:'loop',args:{t:'int?',i:'int',start:'int',end:'int',fade:'num?',mode:'str?'},
    tip:'Set inclusive loop frames and fade time in seconds',gen:()=>({i:0,start:0,end:255}),
    when:(c,a)=>selected(c,a) && a.start>=0 && a.end>a.start && a.end<(M.samples[row(c,a).sample]?.len??Infinity) &&
      (a.fade??0)>=0 && ['no_loop','one_shot','loop_continuous','loop_sustain'].includes(a.mode??'loop_continuous'),
    whyNot:()=> 'Keep both ends in the recording with at least two frames between them',
    run:(c,a)=>edit(c,a,{loop_start:a.start,loop_end:a.end,loop_crossfade:a.fade??0,loop_mode:a.mode??'loop_continuous'})},
  {id:'sample.regionFind',label:'FIND A LOOP',icon:'loop',args:{t:'int?',i:'int'},tip:'Match the wave at rising zero crossings',
    when:(c,a)=>selected(c,a) && row(c,a).sample>=0,whyNot,gen,
    run:async(c,a)=>{
      const s=M.samples[row(c,a).sample], d=s&&(s.data||await M.sampleData(s));
      const q=d&&window.S88App.loopFind(d,undefined,undefined,1)[0];
      if (!q) { Host.say('No matching zero crossings'); return null; }
      return edit(c,a,{loop_start:q.start,loop_end:q.end-1,loop_mode:'loop_continuous'});
    }},
  {id:'sample.sfz',label:'EXPORT SFZ',icon:'save',args:{t:'int?',keys:'list?',velocities:'list?',render:'int?'},
    tip:'Save this sound as an SFZ and WAV files in a zip',when:(c,a)=>!!track(c,a) && track(c,a).mode!==4,
    whyNot:()=> 'Choose an instrument or drum track',gen:()=>({keys:[60],velocities:[100]}),
    run:async(c,a)=>{
      const tr=track(c,a),F=window.S88SFZ,L=window.S88L,cap=L.downloadsCapability();
      try {
        const active=tr.patch?.ops?.filter(x=>x.type!=='OFF')||[];
        const source=!a.render && tr.mode!==3 && (map(c,a) || (active.length===1 && active[0].type==='SAMPLE' && F.operator(active[0])));
        const bytes=source?await F.write(tr.name,source):await F.capture(tr,a.keys||[36,48,60,72,84],a.velocities||[64,112]);
        const r=await L.exportFile((tr.name||'Sampler').replace(/[^\w -]/g,'_')+'.zip',bytes,'application/zip',cap);
        Host.say(r.ok?'Saved SFZ':r.error||'Export cancelled');
      } catch(e) { Host.say(String(e.message||e)); }
      return null;
    }}
]);
})();
