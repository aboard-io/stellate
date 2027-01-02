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
const msg=/** @type {typeof window.S88L10n.t} */ ((id,args)=>window.S88L10n.t(id,args));
/** the ops that put a map of regions on a track @param {CommandCtx} c @param {CommandArgs} a @param {SamplerMap} regions @param {string} [name] @returns {Op[]} */
const mapped=(c,a,regions,name)=>[O.replaceSound(base(c,a),M.patch({name:name||'Sampler',filter:0,slop:0,sampler:regions,
  ops:[{type:'SAMPLE',sample:regions.regions[0]?.sample}]})),O.set(['tracks',a.t??c.t,'mode'],0),
  ...(track(c,a)?.host ? [O.set(['tracks',a.t??c.t,'host'],null)] : [])];
/** a folder that is asked of again is not read again @type {WeakMap<object, Promise<SfzFile[]>>} */
const opened=new WeakMap();
/** An SFZ or SF2 instrument: its recordings in the sampler, and the map of them on a track. What it came to, or what is to be
 * chosen first, is in window.S88App.instrument: { lines, instruments, entry, layers }. That is given too, when nothing was loaded
 * @param {CommandCtx} c @param {CommandArgs} a */
async function load(c,a) {
  const F=window.S88SFZ, t=a.t??c.t, song=c.s.id, tr=c.s.tracks[t];
  const told=/** @type {S88AppApi['instrument']} */ ({lines:[],instruments:[],entry:'',layers:[]});
  window.S88App.instrument=told;
  /** @param {string} why */
  const no=why=>{ told.lines.unshift(why); Host.say(why); return {...told}; };
  /** @type {SfzLayerOption[]} */
  const options=[];
  F.collecting(true);
  try {
    const given=await window.S88L.allHanded(a,['sfz','sf2','zip']), first=given[0];
    if (!first) return false;
    const files=await (opened.get(first) || F.files(given,true));
    if (a.file || a.files) opened.set(first,Promise.resolve(files));
    const maps=files.filter(f=>/\.(sfz|sf2)$/i.test(f.name)).sort((x,y)=>x.path.split('/').length-y.path.split('/').length);
    told.instruments=maps.map(f=>f.path);
    const entry=a.entry ? maps.find(f=>f.path===a.entry) : maps.length<2 ? maps[0] : undefined;
    if (!entry) return no(!maps.length ? msg('sampler-include-sfz') : msg('sampler-choose-instrument'));
    told.entry=entry.path;
    /** @type {InstPlan | null} */
    let plan=null;
    /** @type {unknown} */
    let trouble=null;
    // (too large for the memory, it can still be read one layer at a time: options says which there are)
    try { plan=await F.prepare(files,entry,null,options); } catch (e) { trouble=e; }
    const layer=a.layer ? options.find(o=>o.label===a.layer) : undefined;
    if (a.layer) {
      if (!layer) throw trouble || Error('This instrument has no layer '+a.layer);
      plan=await F.prepare(files,entry,layer.keep);
    } else if (trouble) throw trouble;
    if (!plan?.parts.length) { told.lines=[...plan?.warnings||[]]; return no(msg('sampler-no-playable-regions',{name:entry.name})); }
    const p=await window.S88Inst.load(plan,true);
    if (M.song.id!==song || M.song.tracks[t]!==tr) return no(msg('sampler-track-changed',{name:entry.name}));
    const why=C.whyNot('sample.map',{t,map:p.sampler,name:p.name});
    if (why || p.first<0) return no(msg('sampler-load-failed',{name:entry.name,why:why||msg('sampler-no-playable-recordings')}));
    const keep=layer?.keep, said=[msg('sampler-loaded',{got:p.got,of:p.of}),keep?.label,p.of>p.got?msg('sampler-omitted',{count:p.of-p.got}):''].filter(Boolean).join(' \u00b7 ')+(keep?.warning?' '+keep.warning:'');
    told.lines=[said,...p.warnings];
    return window.S88App.sayOnEdit(mapped(C.ctx(),{t},p.sampler,p.name),said);
  } catch (e) {
    told.layers=options.map(({label,summary,ok})=>({label,summary,ok}));
    return no(e instanceof Error ? e.message : String(e));
  } finally { F.collecting(false); }
}
C.defs('sample',[
  {id:'sample.map',label:'USE REGIONS',icon:'piano',args:{t:'int?',map:'obj',name:'str?'},
    tip:'Play the map on this track',when:(c,a)=>melodic(c,a) && Array.isArray(a.map?.regions) &&
      a.map.regions.length>0 && a.map.regions.length<=window.S88SFZ.maxRegions && a.map.regions.every(valid),
    whyNot:()=> 'Choose a pitched track and a map with valid regions',
    gen:()=>({map:{regions:[{sample:0}]}}),
    run:(c,a)=>mapped(c,a,a.map,a.name)},
  {id:'sample.load',outside:'it may ask for a file',label:'LOAD AN INSTRUMENT',icon:'piano',writes:['tracks.*.patch','tracks.*.mode','tracks.*.host'],args:{t:'int?',file:'str?',data:'str?',name:'str?',files:'list?',entry:'str?',layer:'str?'},
    tip:'An SFZ or SF2 instrument on this track, or on track t, with its recordings. Its files: bytes in base 64 (data) and the path of each in its folder (name), or the key that the folder is held by (file); a zip of it is one file. None: it asks for one. Of several instruments, entry is the path of one. Too large, it takes one layer of it. It gives what there is to choose from',
    examples:[{say:'load the soft layer of this piano',args:{file:'piano',entry:'Piano/piano.sfz',layer:'soft'}}],
    when:(c,a)=>melodic(c,a) && !window.S88L.notHanded(a),whyNot:(c,a)=>!melodic(c,a) ? msg('sampler-choose-pitched-track') : window.S88L.notHanded(a),noGen:'it needs the files of an instrument',run:load},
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
