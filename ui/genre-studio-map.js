// A genre supplies evidence, the band supplies real instruments, and the map
// supplies actions. No genre names, random choices, or DOM in this compiler.
(function(W){
'use strict';
const {S88C:C,S88:M,S88App:A,S88Edits:E}=W, msg=W.S88L10n.t;
const roles=['drums','bass','chords','lead'];
const pads=['K','S','C','H','O','T','R','B'];
const rate=tr=>M._internal.DIV_STEPS[tr.div]||1;
function clock(g,s){
  const pulse=M.band.pulse(s.band.meter||g.meter);
  if(!s.meter) return {label:pulse.name,bar:pulse.transport,beat:pulse.beat,starts:pulse.starts};
  const {num,den,bar,beat}=W.S88Piece.metre(s);
  let start=0;
  const starts=s.meter.groups?.map(n=>{ const at=start; start+=16*n/den; return at; });
  return {label:num+'/'+den,bar,beat,starts:starts||Array.from({length:bar/beat},(_,i)=>i*beat)};
}
function trackOf(song,panel){
  return panel.seat>=0?song.band.members[panel.seat]:song.band.added?.[panel.extra]?.track;
}
// Use the same musical evidence to order the source patterns and the
// resulting tracks. It is all available before the first song is built.
function priority(g,role,seat){
  const sections=g.sections||[], evidence=[];
  const weigh=(source,weight)=>{if(weight) evidence.push({source,weight});};
  weigh('sections.with',sections.filter(x=>!x.with||x.with.includes(role)).length);
  weigh('dials.'+role,Math.ceil((g.dials?.[role]||0)/5));
  const opens=sections.some(x=>x.own?.opens?.includes(role));
  if(opens) weigh('sections.own.opens',12);
  if(seat===0) weigh('drums',pads.filter(token=>g.drums?.[token]).length*2);
  const line=seat===1?g.bassline:seat===3?g.melody:null;
  if(line?.style) weigh((seat===1?'bassline':'melody')+'.style.'+line.style,4);
  if(seat===3 && g.melody?.notes) weigh('melody.notes',5);
  const slides=seat===1&&W.S88GenreSpl.FIELD('bass.slides').read(g);
  if(slides) weigh('bass.slides',15);
  return {evidence,opens,slides,weight:evidence.reduce((sum,e)=>sum+e.weight,0)};
}
function compile(g,s,available=id=>!!C.get(id)){
  const d=g.dials||{}, time=clock(g,s);
  const panels=[], omitted=[];
  function capability(panel,kind,command,props={}){
    if(available(command)) panel.controls.push({kind,command,...props});
    else omitted.push({panel:panel.key,kind,command});
  }
  // The first four seats are only the core band. The arrangement may add
  // several players at the same seat (e.g. two separate counter-melodies).
  /** @type {{key:string,seat:number,role:string,extra?:number}[]} */
  const cast=roles.map((key,seat)=>({key,seat,role:key}));
  for(const [extra,player] of (s.band.added||[]).entries()){
    cast.push({key:'part-'+extra,seat:-1,extra,role:player.seat||player.role});
  }
  const used=new Set();
  for(const member of cast){
    const {key,seat,role}=member,t=trackOf(s,member),tr=s.tracks[t];
    if(!tr || used.has(t) || !s.sections.some((_,k)=>E.sceneOf(s,k).pats[t]>=0)) continue;
    used.add(t);
    const {evidence,opens,slides:bassSlides,weight}=priority(g,role,seat);
    const panel={...member,sound:seat>=0?g.sounds?.[seat]:tr.patch?.name,evidence,weight,controls:[],example:undefined};
    capability(panel,'pattern','cell.set');
    capability(panel,'new','cell.newNotes');
    capability(panel,'copy','cell.copyNotes');
    capability(panel,'steps','pattern.length');
    if(tr.mode===3){
      const rows=seat===0?pads.flatMap((token,pad)=>g.drums?.[token]?[pad]:[]):
        [...new Set(tr.patterns.flatMap(p=>p.notes.map(n=>n.n)))];
      capability(panel,'pads','drum.hit',{rows});
    }else{
      const slides=seat===1?bassSlides:tr.patch?.glide>0;
      // The step commands address just the first note at a step. A nominally
      // mono player can still have grace notes or a simultaneous attack.
      const stacked=tr.patterns.some(p=>new Set(p.notes.map(n=>n.s)).size!==p.notes.length);
      const sequenced=(tr.mode===1||tr.mode===2) && !stacked && slides;
      if(sequenced){
        capability(panel,'gate','step.gate');
        capability(panel,'pitch','step.pitch');
        capability(panel,'accent','step.accent');
        capability(panel,'slide','step.slide');
      }else{
        capability(panel,'add','note.add');
        capability(panel,'pitch','note.edit');
        capability(panel,'remove','note.remove');
      }
      capability(panel,'length','note.edit');
      capability(panel,'move','note.edit');
      capability(panel,'draw','note.add');
      const params=['cut','res'];
      if(sequenced) params.push('fenv','glide');
      if(d.dirt) params.push('drive');
      for(const param of params) if(typeof tr.patch?.[param]==='number')
        capability(panel,'tone','patch.value',{param});
      if(opens) capability(panel,'rise','lane.draw',{dst:'CUTOFF'});
    }
    capability(panel,'level','track.level');
    capability(panel,'mute','track.mute');
    capability(panel,'solo','track.solo');
    if(d.echo && s.buses?.length) capability(panel,'send','track.send',{bus:0});
    panels.push(panel);
  }
  panels.sort((a,b)=>b.weight-a.weight);
  const header={key:'form',controls:[]};
  for(const [kind,id] of Object.entries({clip:'section.select',play:'transport.from',stop:'transport.stop',unsolo:'track.solo',
    progression:'scene.prog',fork:'scene.newProg',write:'prog.write',chord:'chord.select',
    transpose:'chord.semitone',insert:'chord.add',delete:'chord.remove',
    loop:'transport.loopBars',unloop:'transport.loopOff',tempo:'song.bpm',undo:'edit.undo',redo:'edit.redo'}))
    capability(header,kind,id);
  const plan={version:3,goal:'compose',genre:g.name,tempo:[g.bpmLo,g.bpmHi],meter:g.meter,time,
    form:s.band.form.map(({label,bars,with:parts})=>({name:label,bars,parts:parts||panels.map(p=>p.role)})),
    header,panels,omitted};
  // Preserve a few attacks from the band's own performance for optional
  // suggestions when the player clears a part. Never insert a phrase on load.
  const all=clips(s),clip=all[entry(plan,s)];
  plan.music=W.S88StudioMusic.compile(s,all,time,available);
  for(const panel of panels){
    const t=trackOf(s,panel),tr=s.tracks[t],p=tr.patterns[clip.pats[t]];
    if(!p) continue;
    const attacks=new Map();
    for(const q of p.notes){
      if(q.s*rate(tr)>=time.bar) continue;
      const old=attacks.get(q.s);
      if(!old || (q.l||1)>(old.l||1)) attacks.set(q.s,q);
    }
    const hits=[...attacks.values()].sort((a,b)=>a.s-b.s);
    const anchors=time.starts.map((start,j)=>hits.find(q=>q.s*rate(tr)>=start &&
      q.s*rate(tr)<(time.starts[j+1]??time.bar))).filter(Boolean);
    panel.example={clip:clip.k,notes:anchors.slice(0,4).map(({s,n,l,v})=>({s,n,l,v}))};
  }
  return plan;
}
function clips(song){
  let start=0;
  return song.sections.map(({bars,repeat},k)=>{
    bars*=repeat||1;
    const scene=E.sceneOf(song,k), bar=start;
    start+=bars;
    return {k,bar,bars,name:scene.name,pats:scene.pats};
  });
}
function entry(plan,s){
  // Prefer the earliest clip with both of the most important parts.
  const all=clips(s), top=plan.panels.slice(0,2);
  for(let n=top.length;n>0;n--){
    const first=all.find(c=>top.slice(0,n).every(p=>c.pats[trackOf(s,p)]>=0));
    if(first) return first.k;
  }
  return 0;
}
async function prepare(name,seed=88){
  C.get('band.newSong');
  await M.band.ready;
  await W.S88Drawers.ready('genres');
  const song=await A.bandMake(name,seed,true);
  const g=M.band.genre(name);
  const plan=compile(g,song);
  return {plan,song,seed};
}
function start({plan,song},blank=false){
  if(blank){
    song=W.S88Ops.clone(song);
    const t=trackOf(song,plan.panels[0]);
    const pat=song.tracks[t].patterns[E.sceneOf(song,entry(plan,song)).pats[t]];
    pat.notes=[]; pat.lanes=[]; pat.mangles=[];
  }
  if(!A.setSong(song,null,{label:plan.genre,quiet:true})) throw Error(A.songNo);
  C.exec('section.select',{k:entry(plan,M.song)});
}

// Project the pattern through the same chord and tuning readers as Notes.
// The command edits the written key. The player sees what that key sounds like.
function keyboard(song,tr,from){
  const view=W.S88Heard.view(song,tr,from);
  const scale=W.S88World.now(song).scale;
  const cache=new Map();
  function key(n){
    if(!cache.has(n)){
      const cents=W.S88Lock.tuned(song,tr,n);
      const offset=cents==null?0:Math.round(cents-100*n);
      const label=M.noteName(n,tr)+(offset?' '+(offset>0?'+':'')+offset+'¢':'');
      const inside=scale?W.S88World.say(scale,n-song.key).in:M.inScale(n,song,tr);
      cache.set(n,{midi:n,label,offset,inside});
    }
    return cache.get(n);
  }
  const sounding=(s,n,o=0)=>key(view.heard(s,n,o));
  return {sounding};
}

function cells(part,context,add){
  const {panel,tr,pat,first,count}=part;
  const {song,clip,page,steps,time}=context;
  const from=clip.bar*16+page*steps-context.anchor*rate(tr);
  const keys=tr.mode===3?null:keyboard(song,tr,from);
  const example=panel.example?.clip===clip.k?panel.example.notes:[];
  const at=new Map();
  pat.notes.forEach((note,i)=>{
    if(!at.has(note.s)) at.set(note.s,[]);
    at.get(note.s).push({note,i});
  });
  const controls=Object.fromEntries(panel.controls.map(c=>[c.kind,c]));
  const pads=controls.pads?[...new Set([...controls.pads.rows,...pat.notes.map(n=>n.n)])].sort((a,b)=>a-b):[];
  for(let column=0;column<count;column++){
    const s=(first+column)%pat.len;
    const here=at.get(s)||[];
    const hint=example.find(q=>q.s===s);
    const base={column,step:s,beat:time.starts.includes(column*rate(tr)%steps),count};
    if(controls.pads){
      for(const pad of pads){
        const row=A.drumFace(tr,pad).label||msg('gs-pad',{number:pad+1});
        add(controls.pads,'pads-'+pad+'-'+s,{pad,s},row+' '+(s+1),
          {...base,row,on:here.some(x=>x.note.n===pad),suggest:hint?.n===pad});
      }
      continue;
    }
    if(!keys) continue;
    // A vertical coordinate is a sounding key. Store its written key too,
    // since two adjacent columns can follow different chords.
    if(controls.draw && (!here.length || tr.mode===0)){
      const lo=controls.gate?24:0,hi=controls.gate?84:127;
      const pitches=[];
      for(let n=lo;n<=hi;n++){
        const k=keys.sounding(s,n);
        if(!here.some(x=>keys.sounding(s,x.note.n,x.note.o).midi===k.midi))
          pitches.push({...k,n});
      }
      if(pitches.length){
        const note={s,n:pitches[0].n,l:1,v:88};
        add(controls.draw,'draw-'+s+'-'+here.length,{},msg('gs-add')+' '+(s+1),
          {...base,pitches,maxLength:pat.len-s},
          [{name:'notes',kind:'json',value:[note],required:true,label:msg('gs-add')}]);
      }
    }
    if(controls.add && (!here.length || tr.mode===0)){
      const n=hint?.n??pat.notes[0]?.n??60+song.key;
      // Stack another chord tone without doubling a key already there.
      const candidates=[n,...Array.from({length:24},(_,i)=>n+(i%2?-1:1)*(1+(i>>1)))];
      const pitch=candidates.find(v=>v>=0 && v<=127 && !here.some(x=>x.note.n===v) &&
        (v===hint?.n || keys.sounding(s,v).inside));
      if(pitch!=null){
        const note={s,n:pitch,l:hint?.l||1,v:hint?.v||88};
        const row=msg('gs-add'), label=keys.sounding(s,pitch).label;
        add(controls.add,'add-'+s+'-'+here.length,{notes:[note]},row+' '+label+' · '+(s+1),
          {...base,row,mark:'+',suggest:!!hint&&!here.length,pitch:label});
      }
    }
    for(const kind of ['gate','accent','slide']){
      if(!controls[kind]) continue;
      const note=here[0]?.note, row=msg('gs-'+kind);
      const on=kind==='slide'?!!note?.g:kind==='accent'?!!note?.a:!!note;
      add(controls[kind],kind+'-'+s,{s},row+' '+(s+1),{...base,row,on,rest:!note && kind!=='gate'});
    }
    for(const [layer,{note,i}] of here.entries()){
      const id=[s,i,note.n,note.o||0].join('-'), number=layer+1;
      const extra={...base,layer,mark:String(note.l),on:true};
      const rowLabel=kind=>msg('gs-'+kind)+(layer?' '+number:'');
      if(controls.pitch){
        const single=controls.pitch.command==='step.pitch', row=rowLabel('pitch');
        const shown=keys.sounding(s,note.n,note.o);
        const choices=[];
        const lo=single?24:Math.max(0,note.n-18), hi=single?84:Math.min(127,note.n+18);
        for(let n=lo;n<=hi;n++){
          const k=keys.sounding(s,n,note.o);
          choices.push({value:n,midi:k.midi,label:k.label+(k.inside?'':' ·')});
        }
        add(controls.pitch,'pitch-'+id,single?{s}:{i},row+' '+(s+1),
          {...extra,row,mark:shown.label,offset:shown.offset,midi:shown.midi,inside:shown.inside},
          [{name:'n',kind:'choice',label:row,value:note.n,choices,required:true}]);
      }
      if(controls.move){
        const positions=Array.from({length:count},(_,j)=>(first+j)%pat.len)
          .filter(step=>step===s || (step+note.l<=pat.len && (tr.mode===0 || !at.has(step))));
        add(controls.move,'move-'+id,{i},msg('gs-move')+' '+(s+1),
          {...base,layer,offset:note.o||0,positions},[
            {name:'s',kind:'choice',value:s,label:msg('gs-steps'),choices:positions.map(value=>({value,label:String(value+1)}))},
            {name:'n',kind:'number',min:controls.gate?24:0,max:controls.gate?84:127,value:note.n,label:msg('gs-pitch')}
          ]);
      }
      if(controls.length){
        const row=rowLabel('length');
        // Preserve performed durations between grid lines, even shorter
        // than one step. Changing a pitch must never round the release.
        const durations=new Set([note.l,.25,.5,.75]);
        for(let l=1;l<=pat.len-s;l++) durations.add(l);
        const choices=[...durations].sort((a,b)=>a-b).map(value=>({value,label:String(value)}));
        add(controls.length,'length-'+id,{i},row+' '+(s+1),{...extra,row},
          [{name:'l',kind:'choice',label:row,value:note.l,choices,required:true}]);
      }
      if(controls.remove){
        const row=rowLabel('remove');
        add(controls.remove,'remove-'+id,{i},row+' '+(s+1),{...base,layer,row,mark:'×'});
      }
    }
  }
}

function harmony(song,clip,all,controls,head){
  const progs=song.progs||[];
  if(!progs.length) return;
  const scene=E.sceneOf(song,clip.k),k=song.scenes.indexOf(scene);
  const which=sc=>Math.max(0,progs.findIndex(q=>q.id===sc.prog));
  const p=which(scene),prog=progs[p],H=W.S88ChordWhy;
  const uses=all.filter(c=>which(E.sceneOf(song,c.k))===p).length;
  function offer(kind,id,bind,label,extra={},fields=[]){
    const c=controls.find(c=>c.kind===kind);
    if(c) head(c,'harmony-'+k+'-'+p+'-'+id,bind,label,{harmony:true,...extra},fields);
  }
  progs.forEach((q,j)=>offer('progression','prog-'+j,{k,p:j},q.name||String(j+1),{on:p===j,uses}));
  offer('fork','fork',{k,open:false},msg('gs-copy-chords'));
  offer('write','write',{p},msg('gs-write-chords'),{},[
    {name:'text',label:msg('gs-chord-text'),kind:'text',required:true,value:'I'}]);
  prog.chords.forEach((ch,i)=>{
    const title=H.name(ch,song);
    offer('chord','chord-'+i,{p,i},msg('gs-chord-time',{chord:title,beats:ch.beats||4}),{title,beats:ch.beats||4});
    for(const d of [-1,1]) offer('transpose','transpose-'+i+'-'+d,{p,i,d},msg(d>0?'gs-higher':'gs-lower'));
    offer('insert','insert-'+i,{p,i},msg('gs-more-chord'));
    if(prog.chords.length>1) offer('delete','delete-'+i,{p,i},msg('gs-drop-chord'));
  });
}

function surface(plan,{whole=false}={}){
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
      const track=trackOf(song,panel), tr=song.tracks[track];
      const pattern=clip.pats[track], pat=tr?.patterns[pattern];
      return {panel,track,tr,pattern,pat};
    });
    const steps=plan.time.bar;
    const pages=Math.ceil(clip.bars*16/steps);
    page=Math.min(page,pages-1);
    const from=page*steps;
    for(const part of parts){
      if(!part.pat) continue;
      const size=rate(part.tr);
      part.anchor=Math.round(from/size)%part.pat.len;
      part.first=whole?0:part.anchor;
      part.rate=size;
      part.count=whole?part.pat.len:Math.min(part.pat.len,Math.round(Math.min(steps,clip.bars*16-from)/size));
      part.repeats=part.pat.len*size<clip.bars*16;
      part.uses=all.filter(c=>c.pats[part.track]===part.pattern).length;
    }
    return {song,all,clip,parts,pages,page,steps};
  }
  function groups(){
    const pos=position();
    if(!pos) return [];
    const {all,clip,parts,song,page,steps}=pos, list=[];
    function group(panel,at){
      const placements=[];
      const map=C.surface({placements,at});
      list.push({placements,map});
      return (control,id,bind,label,extra={},fields=[])=>{
        const {kind,command}=control;
        const key=panel.key+'-'+(at?[clip.k,page,at.track,at.pattern].join('-')+'-':'')+id;
        const tip=command.startsWith('track.') || kind==='play'?C.tipOf(command,bind):label;
        placements.push({key,command,bind,label,tip,group:panel.key,
          meta:{panel:panel.key,kind,...extra},fields:fields===null?undefined:fields});
      };
    }
    const head=group(plan.header);
    harmony(song,clip,all,plan.header.controls,head);
    for(const c of plan.header.controls){
      if(['progression','fork','write','chord','transpose','insert','delete'].includes(c.kind)) continue;
      const {kind}=c;
      if(kind==='clip'){
        for(const x of all){
          const first=Math.floor(x.bar*16/steps)+1;
          head(c,'clip-'+x.k,{k:x.k},first+' · '+x.name,{on:x.k===clip.k});
          for(let j=0;j*steps<x.bars*16;j++){
            const start=x.bar*16+j*steps, size=Math.min(steps,x.bars*16-j*steps);
            head({...c,kind:'bar'},'bar-'+x.k+'-'+j,{k:x.k},
              msg('gs-bar',{number:first+j,clip:x.name}),{start,size,page:j,on:x.k===clip.k&&page===j});
          }
        }
      }else if(kind==='unsolo'){
        // A solo can outlive its player's clip. Always leave a way back.
        song.tracks.forEach((tr,t)=>{
          if(tr.solo) head(c,'unsolo-'+t,{t},msg('gs-unsolo',{part:tr.name}));
        });
      }else if(kind==='play') head(c,'play',{bar:clip.bar+page*steps/16},msg('gs-play'));
      else if(kind==='loop' || kind==='unloop'){
        if(A.barLoop){
          const range=A.barLoop.on() && A.barLoop.range(), on=!!range && range.from===clip.bar && range.to===clip.bar+clip.bars;
          if(kind==='loop') head(c,kind,{from:clip.bar,to:clip.bar+clip.bars},msg('gs-loop'),{on});
          else if(A.barLoop.on()) head(c,kind,{},msg('gs-unloop'));
        }
      }else head(c,kind,{},msg('gs-'+kind),{},kind==='tempo'?null:[]);
    }
    for(const goal of plan.music||[]){
      const result=W.S88StudioMusic.advice(song,all,goal,steps);
      if(!result) continue;
      const {move,track,pattern,why,evidence}=result;
      const key='music-'+goal.kind;
      const meta={why,evidence,title:msg('gs-name-'+goal.kind)};
      if(plan.header.controls.some(c=>c.kind==='play'))
        head({kind:'listen',command:'transport.from'},key,{bar:evidence.from},
          msg('gs-listen',{bar:evidence.from*16/steps+1}),meta);
      if(!move) continue;
      if(clip.k!==goal.clip){
        if(plan.header.controls.some(c=>c.kind==='clip'))
          head({kind:'phrase',command:'section.select'},key+'-go',{k:goal.clip},msg('gs-find'),meta);
      }else{
        const add=group(plan.header,{track,pattern});
        add({kind:'phrase',command:move.command},key+'-'+move.id+'-'+JSON.stringify([move.args,move.stamp]),
          move.args,msg('gs-try'),meta);
      }
    }
    for(const {panel,track:t,tr,pattern,pat,first,count,anchor} of parts){
      if(!tr) continue;
      const choose=group(panel),k=clip.k,alone=E.sceneSections(song,k).length>1;
      for(const c of panel.controls){
        const put=(id,bind,label,meta={})=>choose(c,'section-'+k+'-'+id,bind,label,{bank:true,...meta});
        if(c.kind==='pattern'){
          put('rest',{k,t,p:-1,alone},msg('gs-no-pattern'),{on:!pat});
          tr.patterns.forEach((q,p)=>put('pattern-'+p,{k,t,p,alone},q.name||String(p+1),{on:p===pattern,len:q.len}));
        }else if(c.kind==='new') put('new',{k,t,alone,open:false,len:Math.max(1,Math.min(256,Math.round(clip.bars*16/rate(tr))))},msg('gs-new-pattern'));
        else if(c.kind==='copy'&&pat) put('copy-'+pattern,{k,t,open:false},msg('gs-own-pattern'));
      }
      if(!pat) continue;
      const add=group(panel,{track:t,pattern});
      for(const c of panel.controls){
        const {kind,param}=c;
        if(kind==='send' && !song.buses?.[c.bus]) continue;
        if(kind==='steps'){
          add(c,kind,{},msg('gs-steps'),{},null);
        }else if(['level','send','mute','solo'].includes(kind)){
          const send=kind==='send';
          add(c,kind,send?{t,k:c.bus}:{t},send?song.buses[c.bus]?.name:msg('gs-'+kind),{},['mute','solo'].includes(kind)?[]:null);
        }else if(kind==='tone'){
          add(c,param,{key:param},msg('gs-'+param),{param},null);
        }else if(kind==='rise'){
          const vals=Array.from({length:pat.len},(_,i)=>Math.round(22+90*i/Math.max(1,pat.len-1)));
          add(c,kind,{dst:c.dst,vals},msg('gs-rise'),{on:pat.lanes.some(l=>l.dst===c.dst)});
        }
      }
      cells({panel,tr,pat,first,count},{song,clip,page,steps,anchor,time:plan.time},add);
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
      if(!place) continue;
      if(place.meta.rest) return {ok:false,why:msg('gs-rest')};
      if(place.meta.kind==='draw'){
        const q=values?.notes?.[0];
        if(values?.notes?.length!==1 || !q || q.s!==place.meta.step ||
            !place.meta.pitches.some(k=>k.n===q.n) || !Number.isInteger(q.l) || q.l<1 || q.l>place.meta.maxLength)
          return {ok:false,why:msg('gs-stale')};
        values={notes:[{s:q.s,n:q.n,l:q.l,v:88}]};
      }
      if(place.meta.kind==='move'){
        const {track,pattern}=position().parts.find(x=>x.panel.key===place.group);
        const pat=M.song.tracks[track].patterns[pattern];
        if(!Number.isInteger(values?.n) || values.n<place.fields[1].min || values.n>place.fields[1].max ||
           !place.meta.positions.includes(values.s) ||
           pat.notes.some((q,i)=>i!==place.bind.i && q.s===values.s && q.n===values.n))
          return {ok:false,why:msg('gs-stale')};
      }
      // Stop rewinds transport. Keep the editor on the phrase being compared.
      const section=C.front().section,was=page;
      const result=map.run(key,values,how);
      if(result.ok && place.meta.kind==='stop'){
        C.front({section});
        lastClip=section;
        page=was;
        for(const fn of listeners) fn();
      }
      if(result.ok && (place.meta.kind==='phrase'||place.meta.kind==='bar')){
        position(); // Reset the old page before revealing the changed bar.
        page=place.meta.page??place.meta.evidence.page;
        for(const fn of listeners) fn();
      }
      return result;
    }
    return {ok:false,why:msg('gs-stale')};
  }
  function views(){
    return [{key:'studio',label:plan.genre},...plan.panels.map(p=>({
      key:p.key,label:M.song.tracks[trackOf(M.song,p)]?.name||p.key,
      select:i=>i.meta.panel===p.key || (i.meta.panel==='form' && (!i.meta.evidence || p.key==='lead'))
    }))];
  }
  // One optional change at a time. Observe the written music again after
  // every edit, including when a player does something else or undoes it.
  function guide(items){
    const primary=plan.panels.find(p=>items.some(i=>i.group===p.key&&!i.meta.bank))?.key;
    const inPart=items.filter(i=>i.meta.panel===primary);
    const of=kind=>inPart.filter(i=>i.meta.kind===kind);
    const gates=of('gate'), notes=gates.filter(i=>i.pressed);
    if(gates.length<2){
      // A musician can pick different pitches. A note at the suggested
      // time is enough, and Undo naturally brings the suggestion back.
      const examples=inPart.filter(i=>i.meta.suggest&&i.enabled&&!i.pressed);
      if(!examples.length) return null;
      const actions=examples.map((i,j)=>({id:i.key,command:i.command,args:i.bind,
        requires:j?['attack-'+(j-1)]:[],gives:['attack-'+j]}));
      const advice=C.goals.recommend({target:actions.at(-1).gives,actions},()=>false,()=>true);
      const item=examples.find(i=>i.key===advice.next?.id);
      if(!item) return null;
      const n=item.bind.notes?.[0];
      return {item,values:{},path:advice.path,why:msg(!n?'gs-try-pad':n.l===1?'gs-try-short':'gs-try-note',
        {step:item.meta.step+1,note:item.meta.pitch||item.meta.row,length:n?.l||1})};
    }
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
  function ideas(items,goal){
    const options=items.filter(i=>i.meta.kind==='listen');
    const listen=options.find(i=>i.meta.evidence.kind===goal)||
      options.find(i=>i.meta.evidence.path?.length)||options[0];
    if(!listen) return null;
    const {why,evidence}=listen.meta;
    const change=items.find(i=>i.meta.kind==='phrase' && i.meta.evidence.kind===evidence.kind);
    return {options,listen,change,why,evidence};
  }
  return {read,run,history,views,position,plan,guide,ideas,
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
W.S88GenreStudio={priority,compile,entry,prepare,start,surface,trackOf};
})(window);
