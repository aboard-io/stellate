// A range is half open, in song sixteenths. The render host owns only PCM
// and file I/O. All choices about the song and its history live here.
(function () {
'use strict';
const M=window.S88, C=window.S88C, A=window.S88App, E=window.S88Edits;
const O=window.S88Ops, H=window.S88Host, K=window.S88Clips, U=window.S88State.U;
const busy=new Set();
const takes={
  rate:(/** @type {number} */ id)=>M.takes.find(x=>x.id===id)?.rate || 48000,
  len:(/** @type {number} */ id)=>M.takes.find(x=>x.id===id)?.frames || 0
};
/** @param {Song} s @param {number} bus */
function members(s,bus) {
  const paths=new Set([bus+1]);
  for(let n=0;n<s.buses.length;n++) s.buses.forEach((b,i)=>{
    if(paths.has(b.out)) paths.add(i+1);
  });
  return s.tracks.flatMap((tr,i)=>paths.has(tr.out || 0) ? [i] : []);
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function plan(c,a,part=false) {
  const s=c.s, t=Number(a.t ?? c.t), tr=s.tracks[t], bus=Number(a.bus ?? 0);
  const what=String(a.what ?? (a.k!=null?'clip':a.from!=null?'selection':'track'));
  const song=what==='song', group=what==='group', single=!song&&!group;
  const to=String(a.to ?? (song?'file':'inPlace')), tap=String(a.tap ?? (song?'master':'postFx'));
  const raw=tap==='raw', master=tap==='master', sends=a.sends ?? master;
  const tail=String(a.tail ?? 'auto'), freeze=to==='freeze', file=to==='file', sampler=to==='sampler';
  const total=E.songBars(s)*16, clock=K.clock(s,M.tempoMap(s));
  const k=Number(a.k ?? U.audio?.clip ?? 0), clip=tr?.clips?.[k];
  const comp=tr?.comps?.find(x=>x.id===a.comp);
  let from=Number(a.from ?? 0), end=Number(a.end ?? total);
  if(!['clip','selection','track','song','group'].includes(what)) throw Error('Choose a clip, selection, track, group or song');
  if(!['raw','postFx','postFader','master'].includes(tap)) throw Error('Choose a signal tap');
  if(!['inPlace','newTrack','file','sampler','freeze'].includes(to)) throw Error('Choose a destination');
  if(!['auto','none','fixed','wrap'].includes(tail)) throw Error('Choose a tail');
  if(a.format && (!file || !['16','24','32f'].includes(a.format))) throw Error('Choose WAV 16, 24 or 32f for a file');
  if(a.rate!=null && ![44100,48000,96000].includes(a.rate)) throw Error('Choose 44100, 48000 or 96000 Hz');
  if(a.stems && (!file || !song || !master || tail==='wrap')) throw Error('Choose song and master to export stems without wrapping');
  if(!tr) throw Error('Choose a track');
  if(what==='selection' && !a.comp && (a.from==null || a.end==null)) throw Error('Give the start and end of the selection');
  if((a.audioOnly||a.comp) && tr.mode!==4) throw Error('Choose an audio track');
  if(tr.freeze && (what==='clip'||what==='selection')) throw Error('Unfreeze the track first');
  if(group && !s.buses?.[bus]) throw Error('Choose a bus in this song');
  if(single) {
    const no=A.printRules.whyNot(c,a);
    if(no) throw Error(no);
  }
  if(single && sends && (tap==='postFx'||raw)) throw Error('Choose After fader or Master to include sends');
  if(freeze && (what!=='track'||from||end!==total||tap!=='postFx'||sends)) throw Error('Freeze the whole track after effects without sends');
  if(a.comp!=null && !comp) throw Error('Choose a comp first');
  if(comp) {
    if(!comp.parts.length || comp.parts.some(p=>{
      const lane=comp.lanes[p.lane];
      return !lane || takes.len(lane.media)<=lane.from;
    }))
      throw Error('The recording is missing');
    from=comp.at; end=from+comp.len;
  }
  else if(what==='clip') {
    if(tr.mode!==4 || !clip) throw Error('Choose an audio clip first');
    if(clip.comp) throw Error('Flatten the comp first');
    if(!takes.len(clip.media)) throw Error('The recording is missing');
    from=clip.at; end=K.geo(clip,takes,clock).end;
  }
  if(!(from>=0 && from<end && end<=total+1e-6)) throw Error('Choose a range inside the song');
  if(tail!=='fixed' && (a.seconds!=null || a.bars!=null)) throw Error('Choose a fixed tail to specify seconds or bars');
  if(tail==='fixed' && (a.seconds==null)===(a.bars==null)) throw Error('Give a fixed tail in seconds or bars');
  const seconds=tail==='none'?0:tail!=='fixed'?a.maxTail ?? 30:
    a.seconds ?? clock.secs(end+16*a.bars)-clock.secs(end);
  if(!(seconds>=0 && seconds<=60)) throw Error('Choose a tail up to 60 seconds');
  const ids=group?members(s,bus):song?s.tracks.map((_,i)=>i):[t];
  const mute=to==='inPlace'||(to==='newTrack' && a.mute);
  const replace=to==='inPlace' && raw && !sends && tr.mode===4 && (what==='clip'||what==='selection');
  const add=!part&&!replace&&!file&&!sampler&&!freeze;
  if(add && s.tracks.length>=A.maxTracks()) throw Error('Make room for another track');
  if(group && !ids.length && mute) throw Error('Choose a group with an output routed to it');
  if(replace && what==='selection' && !comp && tr.clips?.some(x=>x.comp && x.at<end && K.geo(x,takes,clock).end>from))
    throw Error('Flatten the comp before replacing a selection');
  const live=single && (tap==='postFx'||raw);
  const moveLanes=live && mute && what!=='clip' && what!=='selection';
  if(add && live && !moveLanes && s.automation) {
    const rules=A.printRules, n=s.automation.filter(l=>rules.belongs(l,t)&&rules.mixer(l)).length;
    if(s.automation.length+n>64) throw Error('Make room for the mixer automation');
  }
  if(mute && !(comp && tr.bounce?.comps) && ids.some(i=>s.tracks[i]?.bounce)) throw Error('Unbounce the source first');
  if(busy.has(t)) throw Error('This track is already bouncing');
  const name=String(a.name || comp?.name || (song?s.name:group?s.buses[bus]?.name:what==='clip'&&clip?.name||tr.name.slice(0,17)+' audio') || 'Audio').slice(0,24);
  return {s,t,tr,k,comp,what,to,tap,raw,master,sends,freeze,file,sampler,tail,seconds,from,end,
    group,bus,song,single,ids,mute,replace,add,live,moveLanes,name,clock,format:a.format,rate:a.rate,stems:a.stems};
}
/** @typedef {ReturnType<typeof plan>} Plan */
/** @param {Plan} p */
function source(p) {
  const {s,t,ids,tap,sends,group,bus,single}=p;
  const src=single && (tap==='postFx'||(p.raw && sends)) ? A.printSource(s,t) : s;
  const isolate=!p.song && (sends||p.master);
  const keep=new Set(ids.flatMap(i=>[i,...E.handsOf(s,i)]));
  const needed=new Set(keep);
  for(const i of needed) {
    const dep=s.tracks[i];
    if(dep) for(const key of A.printRules.keys(dep,s,i)) needed.add(key);
  }
  // Preserve slot indices, which also seed voices. A direct stem can
  // skip unrelated strips, recordings, returns and the master chain.
  // Warp scheduling is shared between active audio tracks. Leave that
  // set intact when printing a recording against other recordings.
  const stem=single && !sends && !p.master && !p.tr.host && !s.stage &&
    !(p.tr.mode===4 && s.tracks.some((x,i)=>i!==t && x.mode===4 && x.clips?.length));
  const busLive=group && !sends && (tap==='postFx'||p.raw);
  const automation=src.automation?.filter(({target:x})=>{
    if(busLive && x.module==='bus' && x.k===bus && /^(level|pan|send[A-H]?)$/.test(x.param)) return false;
    return x.track==null || keep.has(x.track) || !isolate ||
      (needed.has(x.track) && !/^(level|send[A-H]?)$/.test(x.param));
  });
  const tracks=src.tracks.map((tr,i)=>{
    if(stem && !needed.has(i)) {
      // A note on another track still divides a block. Keep the sequencer
      // and plugin latency graph unchanged, skipping only the unused DSP.
      return {...tr,skipStem:1,solo:0,sends:[],clips:[]};
    }
    if(isolate && !keep.has(i)) {
      if(needed.has(i)) return {...tr,solo:0,level:0,sends:[],out:0,patterns:A.printRules.lanes(tr,false)};
      return {...tr,mute:1,solo:0,sends:[]};
    }
    if(!keep.has(i)) return tr.solo ? {...tr,solo:0} : tr;
    const x={...tr};
    if(!p.song) { x.solo=0; if(single) x.mute=0; }
    if(single && i===t) {
      if(p.comp) x.clips=K.compClips(p.comp,takes,p.clock);
      else if(p.what==='clip') x.clips=[{...p.tr.clips?.[p.k],mute:0}];
      if(p.comp || p.what==='clip') delete x.freeze;
    }
    if(!sends && (p.song||p.master||stem)) x.sends=[];
    if(tap==='raw' && !group && (sends||p.song)) { x.inserts=[]; delete x.insert; delete x.eq; }
    return x;
  });
  const buses=(src.buses||[]).map((b,i)=>{
    const x={...b};
    if(!p.song) x.solo=0;
    if(p.song && p.raw) { x.inserts=[]; delete x.eq; }
    if(group && i===bus) {
      x.mute=0;
      if(tap==='postFx'||p.raw) { x.level=100; x.pan=0; }
      if(p.raw) { x.inserts=[]; delete x.eq; }
    }
    if(!sends && (p.song||p.master||stem)) x.sends=[];
    return x;
  });
  return {...src,tracks,buses,automation,...(isolate||stem?{loops:[],loss:undefined,tapeTable:undefined}:{})};
}
/** @param {Plan} p @param {number} media @returns {Op[]} */
function install(p,media,delay=0) {
  const {s,tr,t,from,end,comp,what,k,clock,ids,name}=p;
  const clip={media,at:from,lock:0,name};
  const rules=A.printRules;
  /** @type {Op[]} */
  const ops=[];
  if(p.freeze) return [O.set(['tracks',t,'freeze'],{media})];
  // Keep unaffected clips and any portion of a clip outside the selection.
  if(p.replace) {
    const clips=(tr.clips||[]).flatMap((x,i)=>{
      if(comp) return x.comp===comp.id?[]:[x];
      if(what==='clip') return i===k?[]:[x];
      const last=K.geo(x,takes,clock).end;
      if(x.at>=end || last<=from) return [x];
      if(x.comp) throw Error('Flatten the comp before replacing a selection');
      return [from,end].reduce((parts,pos)=>parts.flatMap(y=>K.split(y,pos,takes,clock)),[x])
        .filter(y=>y.at>=end-1e-6||K.geo(y,takes,clock).end<=from+1e-6);
    });
    clips.push(clip);
    if(clips.length>256) throw Error('A track holds 256 clips');
    // Consecutive comp prints share one Unbounce back to the original lanes.
    const original=comp && tr.bounce?.comps ? tr.bounce : tr;
    ops.push(O.set(['tracks',t,'bounce'],{media,clips:original.clips,...(comp?{comps:original.comps}:{})}),
      O.set(['tracks',t,'clips'],clips.sort((a,b)=>a.at-b.at)));
    if(comp) ops.push(O.set(['tracks',t,'comps'],tr.comps?.filter(x=>x!==comp)));
    return ops;
  }
  const {live,moveLanes}=p;
  const n=s.tracks.length;
  const mix=live ? rules.mixOf(tr) : {level:100,pan:0,out:p.single && !p.master ? tr.out : 0};
  const busLive=p.group && !p.sends && (p.tap==='postFx'||p.raw);
  const bus=s.buses?.[p.bus];
  if(busLive && bus) Object.assign(mix,{level:bus.level??100,pan:bus.pan??0,out:bus.out??0,sends:bus.sends||[],sendPre:bus.sendPre||[]});
  const added=E.addTrack(s,{patch:M.patch({filter:0}),...mix,
    ...(live ? { clock:tr.clock } : {}),
    ...(p.sends || (!p.single && !busLive) ? {sends:[],out:0}:{}),
    ...(live ? {patterns:rules.lanes(tr,true).map(x=>({...x,notes:[]})),cur:tr.cur,div:tr.div,shuffle:tr.shuffle,groove:tr.groove}:{}),
    mode:4,mute:0,solo:p.single && p.mute && tr.solo ? 1 : 0,name,clips:[clip],...(p.mute?{bounce:{media,added:1,...(moveLanes && !p.raw && delay ? {delay} : {})}}:{})});
  if(!added.length) throw Error('No room for another track');
  ops.push(...added);
  if(p.mute) for(const i of new Set(ids.flatMap(j=>[j,...E.handsOf(s,j)]))) {
    const x=s.tracks[i], path=['tracks',i];
    if(!x) continue;
    if(what==='selection') {
      if(i===t) ops.push(O.set([...path,'bounce'],{media,from,end}));
    } else if(what==='clip' && i===t) {
      ops.push(O.set([...path,'bounce'],{media,clips:x.clips}),O.set([...path,'clips',k,'mute'],1));
    } else {
      ops.push(O.set([...path,'bounce'],{media,mute:x.mute,solo:x.solo,...(moveLanes && i===t ? {moved:1} : {})}),
        O.set([...path,'mute'],1),O.set([...path,'solo'],0));
    }
  }
  if(busLive) {
    let count=s.automation?.length||0;
    for(const l of s.automation||[]) {
      const x=l.target;
      if(x.module!=='bus'||x.k!==p.bus||!/^(level|pan|send[A-H]?)$/.test(x.param)) continue;
      if(count>=64) throw Error('Make room for the group automation');
      ops.push(O.insert(['automation'],count++,{...l,id:M.newId(),target:{track:n,param:x.param}}));
    }
  }
  if(live) {
    let count=s.automation?.length||0;
    s.automation?.forEach((l,i)=>{
      if(!rules.belongs(l,t)||!rules.mixer(l)) return;
      if(moveLanes) ops.push(O.set(['automation',i,'target','track'],n));
      else ops.push(O.insert(['automation'],count++,{...l,id:M.newId(),target:{...l.target,track:n}}));
    });
  }
  return p.single && t+1<n ? ops.concat(E.moveTrack(O.applyAll(s,ops),n,t+1)) : ops;
}
/** @param {Plan} p @param {PrintTakeIo} [io] @param {(n:number)=>void} [delay] */
function render(p,io=A.printRules.watch?.(p.t),delay=undefined) {
  const {t,from,end}=p;
  return A.printTake(source(p),t,1+from/16,end/16,{
      io,delay,raw:p.raw&&!p.sends&&!p.song, master:p.master, preMaster:!p.master&&(p.song||p.sends),
      bus:p.group?p.bus:undefined,tail:p.mute&&p.what==='selection'&&p.tail!=='wrap'?0:p.seconds,fixed:p.tail==='fixed',wrap:p.tail==='wrap',
      file:p.file,sampler:p.sampler,name:p.name,format:p.format,rate:p.rate,stems:p.stems
    });
}
A.capturePart=(s,t,bar,bars)=>render(plan({...C.ctx(),s,t},{t,what:'selection',from:(bar-1)*16,end:(bar-1+bars)*16,to:'newTrack',tail:'none'},true));
/** @param {CommandCtx} c @param {CommandArgs} a */
async function run(c,a) {
  const p=plan(c,a), {s,t}=p, gen=A.printRules.generation();
  const io=A.printRules.watch?.(t);
  busy.add(t);
  try {
    let delay=0;
    const out=await render(p,io,n=>{delay=n;});
    if(io?.signal.aborted) return false;
    if(!out) throw Error('The render made no sound file');
    if(p.file) return true;
    if(typeof out==='object' && 'sample' in out) {
      const samp=M.samples[out.sample];
      if(samp) U.sample.sel=samp.name;
      U.sample.cat='USER';
      return out;
    }
    if(typeof out!=='number' || out<1) throw Error('No room for the recording');
    const nowTrack=M.song.tracks[t];
    if(gen!==A.printRules.generation() || s!==M.song && (!p.single || !nowTrack ||
       A.printRules.sourceChanged(s,M.song,t) || (!p.live && !O.equal(s.tracks[t],nowTrack))))
      throw Error('The source changed while bouncing. Try again');
    if(!nowTrack) throw Error('The source changed while bouncing. Try again');
    return install({...p,s:M.song,tr:nowTrack},out,delay);
  } catch(e) {
    if(!io?.signal.aborted) {
      const reason=e instanceof Error?e.message:String(e);
      io?.error?.(reason);
      H.say(reason);
    }
    return false;
  }
  finally { busy.delete(t); }
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function restorable(c,a) {
  const tr=c.s.tracks[a.t??c.t], b=tr?.bounce;
  return b ? c.s.tracks.some(x=>x.bounce?.media===b.media && !x.bounce.added) : !!tr?.freeze;
}
/** @param {CommandCtx} c @param {CommandArgs} a */
function restore(c,a) {
  if(!restorable(c,a)) return false;
  const t=a.t??c.t, s=c.s, media=s.tracks[t]?.bounce?.media;
  if(!media) return [O.set(['tracks',t,'freeze'],undefined)];
  /** @type {Op[]} */
  const ops=[];
  let added=-1, moved=-1;
  s.tracks.forEach((tr,i)=>{
    const b=tr.bounce;
    if(b?.media!==media) return;
    if(b.added) { added=i; return; }
    if(b.moved) moved=i;
    const path=['tracks',i];
    ops.push(O.set([...path,'bounce'],undefined));
    if(b.clips) ops.push(O.set([...path,'clips'],b.clips));
    else if(b.from==null) ops.push(O.set([...path,'mute'],b.mute),O.set([...path,'solo'],b.solo));
    if(b.comps) ops.push(O.set([...path,'comps'],b.comps));
  });
  if(added>=0 && moved>=0) s.automation?.forEach((l,i)=>{
    if(A.printRules.belongs(l,added)&&A.printRules.mixer(l))
      ops.push(O.set(['automation',i,'target','track'],moved));
  });
  if(added>=0) ops.push(...E.removeTrack(O.applyAll(s,ops),added));
  return ops;
}
/** @param {(c:CommandCtx,a:CommandArgs)=>CommandArgs} preset */
function action(preset) {
  /** @param {CommandCtx} c @param {CommandArgs} a */
  function why(c,a) {
    try { plan(c,preset(c,a)); return ''; }
    catch(e) { return e instanceof Error?e.message:String(e); }
  }
  return {when:(/** @type {CommandCtx} */ c,/** @type {CommandArgs} */ a)=>!why(c,a),whyNot:why,
    run:(/** @type {CommandCtx} */ c,/** @type {CommandArgs} */ a)=>run(c,preset(c,a)),gen:()=>null,
    writes:E.removeTrackWrites}; // (a print goes beside its track: what names the tracks after it follows)
}
A.captureAudio=action((_c,a)=>({t:a.t,what:'track',from:(a.bar??0)*16,to:'newTrack'}));
const track={t:'int?'};
C.defs('audio',[
  {id:'bounce.run',outside: 'it waits for the sound engine', label:'Bounce',icon:'bake',tip:'Print a clip, selection, track, bus or song. From and end count sixteenths.',
    args:{...track,k:'int?',bus:'int?',what:'str?',tap:'str?',sends:'bool?',tail:'str?',maxTail:'num?',seconds:'num?',bars:'num?',
      to:'str?',from:'num?',end:'num?',mute:'bool?',name:'str?',format:'str?',rate:'int?',stems:'bool?'},...action((_c,a)=>a)},
  {id:'bounce.unbounce',label:'Unbounce',icon:'undo',tip:'Restore the source of this print.',args:track,writes:E.removeTrackWrites,
    when:restorable,whyNot:'Choose a frozen track or a bounce with its source',run:restore,gen:()=>null},
  {id:'clip.consolidate',label:'Consolidate',icon:'bake',args:{...track,from:'num',end:'num',name:'str?'},
    tip:'Join the clips in this range before effects. Keep the originals for Unbounce.',
    ...action((_c,a)=>({...a,what:'selection',tap:'raw',tail:'none',audioOnly:true}))},
  {id:'comp.flatten',label:'Flatten comp',icon:'bake',args:{...track,id:'str'},tip:'Render the chosen takes as one clip.',
    ...action((_c,a)=>({...a,comp:a.id,what:'selection',tap:'raw',tail:'none'}))},
  {id:'sample.resample',outside: 'it waits for the sound engine', label:'Resample',icon:'rec',args:{from:'num?',end:'num?'},tip:'Keep the mix as a sample. Defaults to the first two bars.',
    ...action((c,a)=>({what:'song',to:'sampler',tail:'none',from:a.from,end:a.end??Math.min(E.songBars(c.s),2)*16}))}
]);
C.defs('track',[
  {id:'track.freeze',outside: 'it waits for the sound engine', label:'Freeze track',icon:'mAUDIO',args:track,tip:'Render the instrument and effects. Keep level, pan and sends live.',
    ...action((_c,a)=>({...a,what:'track',to:'freeze'}))},
  {id:'track.unfreeze',label:'Unfreeze track',icon:'mAUDIO',args:track,tip:'Play the original instrument and effects again.',writes:['tracks'],
    when:(c,a)=>!!c.s.tracks[a.t??c.t]?.freeze,whyNot:'Freeze this track first.',run:(c,a)=>[O.set(['tracks',a.t??c.t,'freeze'],undefined)],gen:()=>({})},
  {id:'track.bounceInPlace',outside: 'it waits for the sound engine', label:'Bounce in place',icon:'mAUDIO',args:{...track,from:'int?',to:'int?'},
    tip:'Print a track or range of bars beside it and mute the original.',
    ...action((c,a)=>({t:a.t,what:'track',from:16*((a.from??1)-1),end:16*(a.to??E.songBars(c.s))}))}
]);
})();
