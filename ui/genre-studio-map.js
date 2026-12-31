// A genre supplies evidence, the band supplies real instruments, and the map
// supplies actions. No genre names, random choices, or DOM in this compiler.
(function(W){
'use strict';
const {S88C:C,S88:M,S88App:A,S88Edits:E}=W, msg=W.S88L10n.t;
const roles=['drums','bass','chords','lead'];
const pads=['K','S','C','H','O','T','R','B'];
const steps=16; // A page is always 16 steps, independent of clip length.

function compile(g,s,available=id=>!!C.get(id)){
  const sections=g.sections||[], d=g.dials||{};
  const panels=[], omitted=[];
  function capability(panel,kind,command,props={}){
    if(available(command)) panel.controls.push({kind,command,...props});
    else omitted.push({panel:panel.key,kind,command});
  }
  for(const [seat,key] of roles.entries()){
    const t=s.band.members[seat], tr=s.tracks[t];
    if(!tr) continue;
    const evidence=[];
    const weigh=(source,weight)=>{ if(weight) evidence.push({source,weight}); };
    weigh('sections.with',sections.filter(x=>!x.with || x.with.includes(key)).length);
    const opens=sections.some(x=>x.own?.opens?.includes(key));
    if(opens) weigh('sections.own.opens',12);
    const panel={key,seat,sound:g.sounds?.[seat],evidence,controls:[]};
    if(tr.mode===3){
      const rows=pads.flatMap((token,pad)=>g.drums?.[token]?[pad]:[]);
      weigh('drums',rows.length*2);
      capability(panel,'pads','drum.hit',{rows});
    }else if(tr.mode===1 || tr.mode===2){
      const line=seat===1?g.bassline:g.melody;
      const slides=line?.style==='acid' || (seat===1 && (d.acid>0 || g.flags?.includes('ACID')));
      if(line?.style) weigh((seat===1?'bassline':'melody')+'.style.'+line.style,4);
      if(slides && seat===1) weigh('dials.acid',Math.ceil((d.acid||0)/5));
      capability(panel,'gate','step.gate');
      capability(panel,'pitch','step.pitch');
      capability(panel,'accent','step.accent');
      if(slides) capability(panel,'slide','step.slide');
      const params=['cut','res'];
      if(slides) params.push('fenv','glide');
      if(d.dirt) params.push('drive');
      for(const param of params) if(typeof tr.patch?.[param]==='number')
        capability(panel,'tone','patch.value',{param});
      if(opens) capability(panel,'rise','lane.draw',{dst:'CUTOFF'});
    }
    capability(panel,'level','track.level');
    capability(panel,'mute','track.mute');
    if(d.echo && s.buses?.length) capability(panel,'send','track.send',{bus:0});
    panel.weight=evidence.reduce((sum,e)=>sum+e.weight,0);
    panels.push(panel);
  }
  panels.sort((a,b)=>b.weight-a.weight || a.seat-b.seat);
  const header={key:'form',controls:[]};
  for(const [kind,id] of Object.entries({clip:'section.select',play:'transport.from',stop:'transport.stop',
    loop:'transport.loopBars',unloop:'transport.loopOff',tempo:'song.bpm',undo:'edit.undo',redo:'edit.redo'}))
    capability(header,kind,id);
  return {version:1,goal:'compose',genre:g.name,tempo:[g.bpmLo,g.bpmHi],meter:g.meter,
    form:sections.map(({name,bars,with:parts})=>({name,bars,parts:parts||roles})),
    header,panels,omitted};
}
function clips(song){
  let start=0;
  return song.sections.map(({bars},k)=>{
    const scene=E.sceneOf(song,k), bar=start;
    start+=bars;
    return {k,bar,bars,name:scene.name,pats:scene.pats};
  });
}
function entry(plan,s){
  // Prefer the earliest clip with both of the most important parts.
  const all=clips(s), top=plan.panels.slice(0,2);
  for(let n=top.length;n>0;n--){
    const first=all.find(c=>top.slice(0,n).every(p=>c.pats[s.band.members[p.seat]]>=0));
    if(first) return first.k;
  }
  return 0;
}
async function prepare(name,seed=88){
  C.get('band.newSong');
  await M.band.ready;
  await W.S88Drawers.ready('genres');
  const song=await A.bandMake(name,seed,true);
  const plan=compile(M.band.genre(name),song);
  return {plan,song,seed};
}
function start({plan,song},blank=false){
  if(blank){
    song=W.S88Ops.clone(song);
    const t=song.band.members[plan.panels[0].seat];
    const pat=song.tracks[t].patterns[E.sceneOf(song,entry(plan,song)).pats[t]];
    pat.notes=[]; pat.lanes=[]; pat.mangles=[];
  }
  if(!A.setSong(song,null,{label:plan.genre,quiet:true})) throw Error(A.songNo);
  C.exec('section.select',{k:entry(plan,M.song)});
}

function surface(plan){
  const current=()=>M.song.band?.genre===plan.genre && !!M.song.band.members;
  const history=C.surface({placements:[]}).history;
  const listeners=new Set();
  let page=0, lastClip=-1;
  function position(){
    if(!current()) return null;
    const song=M.song, all=clips(song), clip=all[C.front().section]||all[0];
    if(!clip) return null;
    if(lastClip!==clip.k){ page=0; lastClip=clip.k; }
    const parts=plan.panels.map(panel=>{
      const track=song.band.members[panel.seat], tr=song.tracks[track];
      const pattern=clip.pats[track], pat=tr?.patterns[pattern];
      return {panel,track,tr,pattern,pat};
    });
    const pages=Math.max(1,...parts.map(x=>Math.ceil((x.pat?.len||0)/steps)));
    page=Math.min(page,pages-1);
    return {song,all,clip,parts,pages,page,steps};
  }
  function groups(){
    const pos=position();
    if(!pos) return [];
    const {all,clip,parts,song,page}=pos, list=[];
    function group(panel,at){
      const placements=[];
      const map=C.surface({placements,at});
      list.push({placements,map});
      return (control,id,bind,label,extra={},fields=[])=>{
        const {kind,command}=control;
        const key=panel.key+'-'+(at?[clip.k,at.track,at.pattern].join('-')+'-':'')+id;
        const tip=command.startsWith('track.') || kind==='play'?C.tipOf(command,bind):label;
        placements.push({key,command,bind,label,tip,group:panel.key,
          meta:{panel:panel.key,kind,...extra},fields:fields===null?undefined:fields});
      };
    }
    const head=group(plan.header);
    for(const c of plan.header.controls){
      const {kind}=c;
      if(kind==='clip'){
        for(const x of all) head(c,'clip-'+x.k,{k:x.k},(x.bar+1)+' · '+x.name,{on:x.k===clip.k});
      }else if(kind==='play') head(c,'play',{bar:clip.bar},msg('gs-play'));
      else if(kind==='loop' || kind==='unloop'){
        if(A.barLoop){
          const range=A.barLoop.on() && A.barLoop.range(), on=!!range && range.from===clip.bar && range.to===clip.bar+clip.bars;
          if(kind==='loop') head(c,kind,{from:clip.bar,to:clip.bar+clip.bars},msg('gs-loop'),{on});
          else if(A.barLoop.on()) head(c,kind,{},msg('gs-unloop'));
        }
      }else head(c,kind,{},msg('gs-'+kind),{},kind==='tempo'?null:[]);
    }
    for(const {panel,track:t,tr,pattern,pat} of parts){
      if(!pat) continue; // A rest in this section has no editing target.
      const add=group(panel,{track:t,pattern}), first=page*steps;
      for(const c of panel.controls){
        const {kind,param}=c;
        if(kind==='send' && !song.buses?.[c.bus]) continue;
        if(kind==='level'||kind==='send'||kind==='mute'){
          const send=kind==='send';
          add(c,kind,send?{t,k:c.bus}:{t},send?song.buses[c.bus]?.name:msg('gs-'+kind),{},kind==='mute'?[]:null);
        }else if(kind==='tone'){
          add(c,param,{key:param},msg('gs-'+param),{param},null);
        }else if(kind==='rise'){
          const vals=Array.from({length:pat.len},(_,i)=>Math.round(22+90*i/Math.max(1,pat.len-1)));
          add(c,kind,{dst:c.dst,vals},msg('gs-rise'),{on:pat.lanes.some(l=>l.dst===c.dst)});
        }else{
          const rows=kind==='pads'?[...new Set([...c.rows,...pat.notes.map(n=>n.n)])].sort((a,b)=>a-b):[null];
          for(const pad of rows){
            const row=pad===null?msg('gs-'+kind):A.drumFace(tr,pad).label||msg('gs-pad',{number:pad+1});
            for(let s=first;s<Math.min(first+steps,pat.len);s++){
              const note=pat.notes.find(n=>n.s===s && (pad===null || n.n===pad));
              const on=kind==='slide'?!!note?.g:kind==='accent'?!!note?.a:!!note;
              const label=row+' '+(s+1), cell={row,on,column:s-first,rest:!note && ['pitch','accent','slide'].includes(kind)};
              if(kind==='pitch') cell.note=note?M.noteName(note.n,tr):'–';
              add(c,[kind,pad,s].join('-'),pad===null?{s}:{pad,s},label,cell,kind==='pitch'?
                [{name:'n',kind:'number',label,value:note?.n??36,min:24,max:84,step:1,required:true}]:[]);
            }
          }
        }
      }
    }
    return list;
  }
  function read(){
    return groups().flatMap(({map})=>map.read().map(item=>{
      if(item.meta.rest) return {...item,enabled:false,why:msg('gs-rest')};
      return item.meta.on==null?item:{...item,pressed:item.meta.on};
    }));
  }
  function run(key,values,how){
    for(const {placements,map} of groups()){
      const place=placements.find(p=>p.key===key);
      if(place) return place.meta.rest?{ok:false,why:msg('gs-rest')}:map.run(key,values,how);
    }
    return {ok:false,why:msg('gs-stale')};
  }
  function views(){
    return [{key:'studio',label:plan.genre},...plan.panels.map(p=>({
      key:p.key,label:M.song.tracks[M.song.band.members[p.seat]]?.name||p.key,
      select:i=>i.meta.panel===p.key || i.meta.panel==='form'
    }))];
  }
  // One optional change at a time. Observe the written music again after
  // every edit, including when a player does something else or undoes it.
  function guide(items){
    const primary=plan.panels[0]?.key;
    const inPart=items.filter(i=>i.meta.panel===primary);
    const of=kind=>inPart.filter(i=>i.meta.kind===kind);
    const gates=of('gate'), notes=gates.filter(i=>i.pressed);
    if(gates.length<2) return null;
    const actions=[], known=[], target=[];
    function aim(fact,holds,item,requires=[],values={}){
      if(!item) return;
      target.push(fact);
      if(holds) known.push(fact);
      actions.push({id:item.key,command:item.command,args:{...item.bind,...values},requires,gives:[fact]});
    }
    const rests=gates.filter(i=>!i.pressed);
    aim('first',notes.length>0,notes[0]||rests[0]);
    aim('second',notes.length>1,notes[1]||rests.find(i=>i.meta.column>=3)||rests.at(-1),['first']);
    const pitched=of('pitch').filter(i=>!i.meta.rest);
    if(pitched.length>=2){
      const root=pitched[0].fields[0].value;
      aim('octave',pitched[1].fields[0].value!==root,pitched[1],['second'],{n:root+(root>72?-12:12)});
    }
    for(const [kind,n] of [['accent',0],['slide',1]]){
      const cells=of(kind);
      aim(kind,cells.some(i=>i.pressed),cells.find(i=>i.bind.s===notes[n]?.bind.s),n?target.slice():['first']);
    }
    const rise=of('rise')[0];
    if(rise) aim('rise',rise.pressed,rise,target.slice());
    const advice=C.goals.recommend({target,actions},f=>known.includes(f),
      a=>inPart.some(i=>i.key===a.id && i.enabled));
    if(!advice.next) return null;
    const item=inPart.find(i=>i.key===advice.next.id);
    const values=item.command==='step.pitch'?{n:advice.next.args.n}:{};
    return {item,values,path:advice.path,why:msg('gs-try-'+advice.next.gives[0],{step:(item.bind.s||0)+1})};
  }
  return {read,run,history,views,position,plan,guide,
    turn(n){
      const pos=position();
      if(!pos || !Number.isInteger(n) || n<0 || n>=pos.pages) return;
      page=n; for(const fn of listeners) fn();
    },
    subscribe(fn){
      listeners.add(fn);
      const off=C.heard(()=>fn());
      return ()=>{off(); listeners.delete(fn);};
    }
  };
}
W.S88GenreStudio={compile,entry,prepare,start,surface};
})(window);
