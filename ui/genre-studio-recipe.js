// Genre Studio projects the *input* to the composer. No track, scene, clip
// or transport position is used to decide what the musician can edit.
(function(W){
'use strict';
const {S88C:C,S88:M,S88App:A}=W, msg=W.S88L10n.t;

const series=n=>Array.from({length:n},(_,i)=>i);
const number=(value,min,max,name='value')=>[{name,value,min,max,kind:'number',step:1}];
const text=value=>[{name:'value',kind:'text',required:true,value}];
const choice=(name,value,choices)=>({name,kind:'choice',value,choices});
const steps=n=>series(n).map(i=>({value:i+1,label:String(i+1)}));
const pitches=series(18).map(midi=>{
  const n=midi-9;
  return {midi,n,value:n,label:n<0?'−'+(-n):String(n+1),inside:true};
});

function motif(theme,pulse){
  if(theme.lanes) return {len:pulse.steps,notes:Object.values(theme.lanes).flatMap((lane,n)=>
    [...lane].flatMap((x,s)=>/[xX]/.test(x)?[{s,n,l:1}]:[]))};
  const line=/** @type {BandLineTheme} */ (M.band.parseTheme(theme.text,pulse.steps));
  return {len:line.bars*pulse.steps,notes:line.notes.map(({s,d,l})=>({s,n:d,l}))};
}

// Every gesture, including keyboard resizing, has a bounded command in
// the map. A theme is monophonic and a move cannot erase its neighbour.
function pattern(put,theme,pulse,t,k,link,slides){
  const drum=t===3, {len:count,notes}=motif(theme,pulse);
  const cell=column=>({count,column,step:column,beat:pulse.starts.includes(column%pulse.steps)});
  if(drum){
    for(const {lane,name} of A.designGenreParts.lanes) for(const step of series(count)){
      const hit=theme.lanes[lane]?.[step]||'.',value=hit==='x'?'X':hit==='X'?'.':'x';
      put(lane+step,'beat.hit',{k,lane,step,value,...link},name+' · '+(step+1),
        {kind:'pads',...cell(step),row:name,mark:hit==='X'?'✦':hit==='x'?'●':'·',on:hit!=='.'});
    }
    return;
  }
  for(const mark of slides?['accent','slide']:['accent']){
    const label=msg('gs-'+mark);
    const row=theme[mark]?label:msg('gs-auto-row',{label});
    for(const note of notes){
      const step=note.s,on=theme[mark]?.[step]==='x';
      put(mark+step,'tune.mark',{c:t,k,step,mark},label+' · '+(step+1),
        {kind:'mark',...cell(step),row,mark:on?'●':theme[mark]?'·':'–',on});
    }
    if(theme[mark]) put(mark+'-auto','tune.mark',{c:t,k,mark,step:-1},msg('gs-auto-reset',{label}),{kind:'effect'});
  }
  const filled=series(count).map(s=>notes.find(x=>s>=x.s&&s<x.s+x.l));
  for(const step of series(count)){
    const bind={c:t,k,step},info={...cell(step),layer:0,row:msg('gs-gate')},note=filled[step];
    function edit(kind,label,props={},fields=[],extra={}){
      put(kind+step,'tune.note',{...bind,...extra},label+' · '+(step+1),{...info,kind,...props},fields);
    }
    edit('draw',msg('gs-add'),{pitches,locked:!!note},[choice('n',0,pitches)]);
    if(!note){
      edit('add',msg('gs-add'),{on:false},[],{n:0});
      continue;
    }
    if(note.s!==step){ edit('gate',msg('gs-remove'),{mark:'—',on:true},[],{step:note.s,erase:true}); continue; }
    const midi=note.n+9,mark=pitches[midi].label;
    const free=x=>!x||x===note;
    const positions=series(count-note.l+1).filter(s=>filled.slice(s,s+note.l).every(free));
    const next=filled.findIndex((x,s)=>s>step&&!free(x));
    const pitch=choice('n',note.n,pitches);
    edit('pitch',msg('gs-pitch'),{midi,mark,inside:true,on:true},[pitch]);
    edit('move',msg('gs-move'),{positions},[choice('s',step,positions.map(value=>({value,label:String(value+1)}))),pitch]);
    edit('length',msg('gs-length'),{},[choice('l',note.l,steps((next<0?count:next)-step))]);
    edit('gate',msg('gs-remove'),{mark,on:true},[],{erase:true});
  }
}

function project(order){
  const D=A.designGenreParts,{genre:g,seed,dirty}=D.current();
  const S=W.S88GenreSpl, model=W.S88GenreStudio.sourceRules(g);
  const {seats,players,hasKit,values,maker}=model;
  const rolled=M.band.rollGenre(g,seed), pulse=M.band.pulse(g.meter), parts=D.partsOf(rolled);
  const form=A.designGenreForm(), sections=g.sections||[], hearing=A.designGenreHearing();
  // Open on the fullest ensemble, even when the arrangement begins with a solo.
  const weight=q=>q.with?.length??players.length;
  const best=sections.reduce((a,q,j)=>weight(q)>weight(sections[a])?j:a,0);
  const i=D.selSec()<0?best:D.selSec(), sec=sections[i], play=D.playsOf(i);
  const placements=[];
  function panel(group,title,about,accent){
    return (key,id,bind={},label,meta={},fields=[])=>{
      const command='design.genre.'+id;
      if(!C.get(command)) return;
      const source=meta.source||model.origin(group,id,bind);
      const family=model.family(group,source,meta.kind);
      placements.push({key:group+'-'+key,group,command,bind,label,fields:fields===null?undefined:fields,
        meta:{title,about,accent,kind:'tools',source,family,...meta}});
    };
  }
  const top=panel('studio',g.name+(dirty?' *':''),[pulse.name,M.NOTE_NAMES[rolled.key],rolled.mode,form?.bpm+' BPM',
    msg('gs-take',{seed,bars:form?.total||0})].filter(Boolean).join(' · '));
  if(hearing) top('stop','hearStop',{},msg('gs-stop'),{icon:'stop'});
  if(hearing?.i!==null) top('hear','hear',{},msg('gs-audition'),{group:'play',icon:'play'});
  top('another','fresh',{},msg('gs-another'),{icon:'dice'});
  for(const id of ['undo','redo']) top(id,id,{},msg('gs-'+id),{icon:id});
  top('make','make',{},msg('gs-build'),{confirm:msg('gs-replace'),exit:true});
  top('save','save',{},msg('gs-save'),{kind:'write',max:24,saved:true},text(g.name));

  const labelOf=seat=>seats.includes(seat)?msg('gs-seat-'+seat):g.extras?.find(x=>x.name.toLowerCase()===seat)?.who||seat;
  for(const seat of players){
    const on=!!g.silent?.includes(seat);
    top('mute-'+seat,'mute',{seat},labelOf(seat),{kind:'monitor',accent:seat,on});
  }
  const shape=panel('form',msg('gs-structure'),msg('gs-form-help'));
  if(!sec) shape('fill','sec.fill',{},msg('gs-customize'));
  sections.forEach((q,j)=>{
    const bars=form?.secs.filter(s=>s.gi===j).reduce((sum,s)=>sum+s.bars,0);
    const cues=players.filter(seat=>model.sweep(q,seat)?.active).map(seat=>'↗ '+labelOf(seat));
    shape('part'+j,'sec.pick',{i:j},(j+1)+' · '+(q.name||q.role),{kind:'tile',on:j===i,index:j,
      detail:[bars?msg('gs-bars',{bars}):msg('gs-skipped'),...cues].join(' · ')});
  });
  if(sec){
    shape('listen','hear',{i},msg(hearing?.i===i?'gs-stop':'gs-hear-one'),{icon:hearing?.i===i?'stop':'play'});
    for(const id of ['role','reps','keep']) shape(id,'sec.'+id,{i},msg('gs-'+id),{kind:'setting'},null);
    shape('bars','sec.size',{i},msg('gs-size'),{kind:'setting'},number(sec.bars||g.secbars||4,1,64,'bars'));
    model.section(shape,i);
    for(const seat of players){
      const sweep=model.sweep(sec,seat);
      if(!sweep) continue;
      const {bars,global,build}=sweep;
      const auto=global?global===1?msg('gs-one-bar'):msg('gs-bars',{bars:global}):msg(build?'gs-build-rise':'gs-no-rise');
      const durations=[...new Set([1,2,4,8,16,bars])].filter(n=>n>0 && (n<=(sec.bars||g.secbars||4)||n===bars));
      shape('sweep-'+seat,'sweep',{i,seat},msg('gs-sweep',{player:labelOf(seat)}),{kind:'sweep'},
        [choice('bars',bars,[{value:-2,label:msg('gs-default-rise',{auto})},{value:-1,label:msg('gs-off')},{value:0,label:msg('gs-whole')},
          ...durations.map(value=>({value,label:value===1?msg('gs-one-bar'):msg('gs-bars',{bars:value})}))])]);
    }
    for(const player of g.extras||[]){
      const seat=player.name.toLowerCase();
      shape('seat-'+seat,'sec.player',{i,seat},player.who||player.name,{kind:'effect',on:!sec.with||sec.with.includes(seat)});
    }
    for(const by of [-1,1]) shape('move'+by,'sec.move',{i,by},msg(by<0?'gs-earlier':'gs-later'));
    shape('copy','sec.copy',{i},msg('gs-duplicate'));
    shape('remove','sec.remove',{i},msg('gs-remove'));
  }
  shape('add','sec.add',{},msg('gs-add-section'),{icon:'plus'});
  const link=sec?{sec:i}:{};
  const p=Math.max(0,play.prog), harmony=parts.progs[p], bpb=M.band.barBeats(g.meter);
  const chords=panel('harmony',msg('gs-chords'),msg('gs-degrees'));
  if(sec) parts.progs.forEach((q,value)=>chords('prog'+value,'sec.prog',{i,value},q.name,
    {kind:'tile',detail:D.chordsText(q.chords,bpb),on:p===value}));
  harmony.chords.forEach((ch,j)=>chords('chord'+j,'prog.chord',{p,i:j,deg:(ch.deg+1)%7},
    D.chordsText([ch],bpb),{kind:'chord',detail:msg('gs-chord-time',{chord:j+1,beats:ch.beats})}));
  chords('type','prog.set',{p},msg('gs-write-chords'),{kind:'write',max:80},text(D.chordsText(harmony.chords,bpb)));
  chords('plus','prog.chordAdd',{p},msg('gs-more-chord'));
  chords('minus','prog.chordRemove',{p,i:harmony.chords.length-1},msg('gs-drop-chord'));
  if(sec) chords('copy','prog.add',{from:p,...link},msg('gs-duplicate'));

  // Bind a preset by name. A legacy engine label can resolve to the
  // player's default and numeric positions change as drawers are loaded.
  const {patches,kits}=M.band.presets();
  const sounds=(list,prefix)=>list.map(({name})=>({value:prefix+name,label:name}))
    .sort((a,b)=>a.label.localeCompare(b.label,'en'));
  const instruments=sounds(patches,'PATCH:'), machines=sounds(kits,'KIT:');
  for(const {seat,t} of order){
    const drum=t===3, m=(t+1)%4, type=drum?'beat':'tune', bind=drum?{}:{c:t};
    if(drum&&!hasKit) continue;
    const list=drum?parts.beats:parts.tunes[t], k=Math.max(0,drum?play.beat:play.tunes[t]);
    if(drum && k===0 && rolled.beat) parts.beats[0].lanes=M.band.beatSketch(rolled,seed,sec?.role);
    const playing=!sec?.with||sec.with.includes(seat);
    const auto=drum?g.beat||g.choose?.drums:g[maker[seat]]||g.choose?.themes?.[t];
    const uses=sections.filter((q,j)=>{
      if(q.with&&!q.with.includes(seat)) return false;
      const parts=D.playsOf(j);
      return (drum?parts.beat:parts.tunes[t])===k;
    }).length;
    const sound=M.band.soundFor(rolled,m);
    const header=[msg('gs-seat-'+seat),sound,list[k].name].filter(Boolean).join(' · ');
    top('go-'+seat,'seq',{t,v:0},sound||msg('gs-seat-'+seat),
      {kind:'jump',target:seat,accent:seat,motif:motif(list[k],pulse),detail:list[k].name});
    const section=sec&&(i+1)+' · '+(sec.name||sec.role);
    const put=panel(seat,header,[sec&&msg('gs-install',{section}),auto&&msg('gs-generated'),sec&&msg('gs-chord-shared',{count:uses}),
      sec&&!playing&&msg('gs-out',{section:sec.name||sec.role})].filter(Boolean).join(' · '),seat);
    if(sec){
      put('play','sec.player',{i,seat},msg('gs-in',{section:sec.name||sec.role}),{on:playing});
      list.forEach((theme,value)=>put('theme'+value,'sec.'+type,{i,...bind,value},theme.name,
        {kind:'tile',motif:motif(theme,pulse),on:playing&&k===value,
          detail:msg(playing&&k===value?'gs-assigned':'gs-assign')}));
      put('new',type+'.add',{...bind,...link,value:'.'},msg('gs-new-pattern'),{icon:'plus'});
      put('copy',type+'.add',{...bind,...link,from:k},msg('gs-own-pattern'));
      if(list.length>1) put('remove',type+'.remove',{...bind,k},msg('gs-remove'));
    }
    if(!drum) put('bars','tune.length',{...bind,k},msg('gs-size'),{kind:'setting'},
      [choice('bars',motif(list[k],pulse).len/pulse.steps,steps(4))]);
    put('sound','member',{m,pin:true},msg('gs-voice'),{kind:'setting'},
      [choice('sound',(drum?'KIT:':'PATCH:')+sound,drum?machines:instruments)]);
    const spec=g[maker[seat]];
    if(spec){
      const styles=M.band.playerStyles(t);
      put('style','playerStyle',{t},msg('gs-style'),{kind:'player'},
        [choice('style',spec.style||styles[0].value,styles)]);
    }
    // A patch's cyclic modulation is independent of the section automation.
    // Bind all the other settings so the existing colour command preserves them.
    if(g.colour?.[m]){
      const [insert,amount,mix,chorus,delay,reverb,lfo,depth,sync,pan]=g.colour[m];
      const colour={m,insert,amount,mix,chorus,delay,reverb,lfo,depth,sync,pan};
      const fixed=field=>Object.fromEntries(Object.entries(colour).filter(([key])=>key!==field));
      const inserts=[{value:'OFF',label:msg('gs-off')},...Object.entries(S.WORDS.effect).map(([label,value])=>({value,label}))];
      put('insert','colour',fixed('insert'),msg('gs-insert'),{kind:'player',source:seat+'.effect'},[choice('insert',insert,inserts)]);
      if(insert!=='OFF') for(const field of ['amount','mix'])
        put('insert-'+field,'colour',fixed(field),msg('gs-insert-'+field),{kind:'player',source:seat+'.effect',unit:'%'},number(colour[field],0,100,field));
      const ways=['NONE',...Object.values(S.WORDS.wave)].map(value=>({value,label:msg('gs-lfo-'+value.toLowerCase())}));
      if(!drum) put('motion','colour',fixed('lfo'),msg('gs-motion'),{kind:'tone'},[choice('lfo',lfo,ways)]);
      if(!drum&&lfo!=='NONE'){
        const vib=lfo==='VIB';
        put('depth','colour',fixed('depth'),msg('gs-depth'),{kind:'tone',unit:vib?'':'%'},number(depth,vib?1:5,vib?3:60,'depth'));
        if(!vib) put('period','colour',fixed('sync'),msg('gs-period'),{kind:'tone'},[choice('sync',sync,
          Object.entries(S.EVERY).map(([value,label])=>({value,label:value==='FREE'?msg('gs-free'):label})))]);
      }
    }
    const motion=g.motion?.find(x=>x.m===m);
    if(motion) for(const field of ['low','high']){
      put('insert-'+field,'motion',Object.fromEntries(Object.entries(motion).filter(([key])=>key!==field)),motion.type+' · '+msg('gs-'+field),
        {kind:'tone',unit:'%'},number(motion[field],0,100,field));
    }
    for(const {field,label,value} of M.band.playerControls(g,t)){
      put('player-'+field,'perform',{t,field},msg('gs-field-'+field) || label,
        {kind:'player',unit:'%',description:label},number(value,0,100));
    }
    model.controls(put,seat);
    pattern(put,list[k],pulse,t,k,link,values[seat]?.slides);
    if(sec){
      const v=sec.use[t]??-1, variations=g.vars?.[t]||[], variation=variations[v-1];
      const rule=msg('gs-transform',{section:sec.name||sec.role});
      const preview=q=>motif(drum?
        {lanes:M.band.lanesOf(M.band.varDrums(M.band.drumText(parts.beats[k].lanes),q,pulse.steps))}:
        {text:M.band.varText(parts.tunes[t][k].text,q,pulse.steps)},pulse);
      put('any','sec.use',{i,t,value:0},msg('gs-any'),{kind:'variation',rule,on:v<0,detail:msg('gs-per-take')});
      put('original','sec.use',{i,t,value:1},msg('gs-original'),
        {kind:'variation',rule,on:v===0,motif:motif(list[k],pulse)});
      variations.forEach((q,j)=>{
        const name=q.kind==='EDIT'?q.name:msg('gs-'+q.kind.toLowerCase());
        put('variant'+j,'sec.use',{i,t,value:j+2},name,
          {kind:'variation',rule,on:v===j+1,motif:preview(q),detail:q.n==null?'':String(q.n)});
      });
      for(const kind of D.kindsOf(t)){
        if(kind==='EDIT'||variations.length>=6||variations.some(q=>q.kind===kind)) continue;
        put(kind,'var.add',{t,kind,sec:i},msg('gs-'+kind.toLowerCase()),
          {kind:'variation',rule,motif:preview({kind,n:D.ranges[kind][2]}),on:false});
      }
      if(variation){
        put('chance','var.w',{t,v},msg('gs-weight'),{kind:'rule'},number(variation.w??1,0,9));
        put('discard','var.remove',{t,v},msg('gs-delete-variation'),{kind:'effect'});
      }
      if(variation?.n!=null && D.ranges[variation.kind]){
        const [lo,hi]=D.ranges[variation.kind];
        put('amount','var.n',{t,v},msg('gs-amount'),{kind:'rule'},number(variation.n,lo,hi));
      }
    }
  }
  for(const seat of model.extras){
    const put=panel(seat,labelOf(seat),values[seat].sound,seat);
    if(sec) put('play','sec.player',{i,seat},msg('gs-in',{section:sec.name||sec.role}),{on:!sec.with||sec.with.includes(seat)});
    model.controls(put,seat,{patches,kits});
    model.percussion(put,seat,pulse);
  }
  const rules=panel('rules',msg('gs-rules'),msg('gs-rules-help'));
  const slider=(key,id,bind,label,value,lo,hi,unit)=>rules(key,id,bind,label,{kind:'setting',unit},number(value,lo,hi));
  slider('seed','seed',{},msg('gs-seed'),seed,1,9999);
  model.controls(rules);
  rules('tuning','tuning',{},msg('gs-rule-tuning'),{kind:'setting'},null);
  slider('vary','vary',{},msg('gs-vary'),g.vary??50,0,100,'%');
  for(const f of ['meter','chord','follow','sent']) rules(f,'pick',{f},msg('gs-'+f),{kind:'setting'},null);
  rules('each','each',{},msg('gs-each'),{kind:'setting'},null);
  const base=typeof g.parent==='string'?M.band.stellateGenre(g.parent):null;
  for(const name of Object.keys({...base?.dials,...g.dials})){
    const dial=D.dialOf(name);
    if(dial) slider(name,'dial',{name},dial.label,g.dials?.[name]??dial.rest,0,100,'%');
  }
  return placements;
}

function timeline(song,hearing){
  const {genre:g,seed}=A.designGenreParts.current();
  const {seats,maker}=W.S88GenreStudio.sourceRules(g);
  const pulse=M.band.pulse(g.meter),parts=M.band.genreParts(g);
  // A loop is compiled as its own form, including its per-bar variations.
  const loop=g.sections?.[hearing.i];
  const form=loop?M.band.formOf({...g,sections:[{...loop,keep:100,reps:1}]},seed):A.designGenreForm();
  const bars=[];
  for(const [j,s] of (song.band?.form||[]).entries()){
    const planned=form?.secs[j], index=hearing.i??planned?.gi??j;
    for(let b=0;b<s.bars;b++){
      const playing={};
      seats.forEach((seat,t)=>{
        const m=(t+1)%4,k=s.pt?.[m]||0;
        const v=planned?.vb?.[t]?.[b]??s.vars?.[t]??0;
        const variant=g.vars?.[t]?.[v-1];
        const change=variant?(variant.kind==='EDIT'?variant.name:msg('gs-'+variant.kind.toLowerCase())):msg('gs-original');
        const name=(m?parts.tunes[t]:parts.beats)[k]?.name||'A';
        const auto=g[maker[seat]];
        playing[seat]={track:song.band.members[m],k,v,name,change:auto&&!v?msg('gs-improvising'):change};
      });
      for(const {seat,track} of song.band.added||[]) if(seat){
        playing[seat]={track,k:0,v:0,name:song.tracks[track]?.name,change:''};
      }
      bars.push({index,section:s.label||s.role,bar:b+1,length:s.bars,playing});
    }
  }
  // Arrangement units count sixteen engine steps. A musical bar can
  // instead last twelve (3/4), or span several units in a compound meter.
  const scenes=new Map(song.scenes.map(s=>[s.id,s]));
  let at=0;
  for(const u of song.sections){
    const scene=scenes.get(u.scene);
    const n=Math.round(u.bars*(u.repeat||1)*16/pulse.transport);
    for(let b=0;b<n&&at<bars.length;b++,at++){
      const here=bars[at];
      for(const [seat,p] of Object.entries(here.playing)){
        const tr=song.tracks[p.track], pat=tr?.patterns[scene?.pats[p.track]];
        const start=b*pulse.steps;
        if(!pat||tr.mute||!pat.notes?.some(x=>{
          const offset=(start-x.s+pat.len)%pat.len;
          return offset<(x.l||1)||pat.len-offset<pulse.steps;
        })) delete here.playing[seat];
        else p.sweeping=pat.lanes?.some(l=>l.dst==='CUTOFF');
      }
    }
    if(at>=bars.length) break;
  }
  return {bars,pulse};
}
// The document is published before the engine takes it. Keep the old
// cursor until the next transport boundary, without rebuilding the map.
function clock(){
  let last,current,queued,edge;
  return (position=M.heardSteps?.()??M.transport?.posSteps??0)=>{
    const hearing=A.designGenreHearing();
    if(!hearing){last=current=queued=null;return null;}
    const tick=Math.floor(position/16);
    if(queued&&tick!==edge){current=queued;queued=null;}
    if(last!==M.song){
      const next=timeline(M.song,hearing);
      if(current&&M.transport?.playing){queued=next;edge=tick;}
      else current=next;
      last=M.song;
    }
    const {pulse,bars}=current,units=position/pulse.transport;
    const bar=Math.floor(units)%bars.length;
    if(!bars[bar]) return null;
    const step=(position%pulse.transport)*pulse.steps/pulse.transport;
    return {...bars[bar],absolute:bar+1,step,steps:pulse.steps,beat:pulse.starts.filter(s=>s<=step).length};
  };
}

function recipe(){
  // Keep the order stable while the musician writes, including when an
  // individual theme changes from improvised to written.
  const initial=A.designGenreParts.current().genre;
  const {seats}=W.S88GenreStudio.sourceRules(initial);
  const order=seats.map((seat,t)=>({seat,t,...W.S88GenreStudio.priority(initial,seat,(t+1)%4)}))
    .sort((a,b)=>b.weight-a.weight);
  const map=W.S88CommandGraph.compileMap(C.surface,{
    project:()=>project(order),
    views:[{key:'studio',label:initial.name,role:'genre'}]
  });
  const history={
    get canUndo(){return C.when('design.genre.undo');},get canRedo(){return C.when('design.genre.redo');},
    undo:()=>run('studio-undo'),redo:()=>run('studio-redo')
  };
  // Atlas and the mounted controls both ask for the map on a command.
  // Resolve the hundreds of cells only once for the same draft.
  let signature,items;
  function read(){
    const D=A.designGenreParts;
    const current=JSON.stringify([D.current(),D.selSec(),A.designGenreHearing(),A.designGenreForm(),
      history.canUndo,history.canRedo,W.S88L10n.lang()]);
    if(current===signature) return items;
    items=map.read().map(item=>{
      const {on,locked}=/** @type {Record<string,unknown>} */ (item.meta);
      return {...item,pressed:on??item.pressed,enabled:item.enabled&&!locked};
    });
    signature=current;
    return items;
  }
  /** @returns {Promise<import('./lib/command-graph/index.js').Ran>} */
  async function run(key,values,how){
    const place=read().find(p=>p.key===key);
    if(!place||place.meta.locked) return {ok:false,why:msg('gs-changed')};
    if(place.meta.confirm&&!how?.confirmed) return {ok:false,why:place.meta.confirm};
    const hearing=A.designGenreHearing();
    const audition=place.command==='design.genre.hear'||place.command==='design.genre.fresh';
    const stopping=place.command==='design.genre.hear' && hearing?.i===(place.bind.i??null);
    if(place.meta.confirm){
      const before=M.song;
      await C.exec(place.command,place.bind,{confirmed:true});
      return M.song===before?{ok:false,why:msg('gs-failed')}:{ok:true};
    }
    const result=await map.run(key,values,how);
    if(result.ok && audition && !stopping && !A.designGenreHearing())
      return {ok:false,why:msg('gs-failed')};
    if(result.ok && place.meta.saved && (A.designGenreParts.current().dirty ||
      A.designGenreParts.current().genre.name!==String(values?.value||'').trim().toUpperCase()))
      return {ok:false,why:msg('gs-save-failed')};
    if(result.ok && A.designGenreParts.current().genre?.code) await A.designGenreRules();
    return result;
  }
  const coverage=()=>W.S88GenreStudio.sourceRules(A.designGenreParts.current().genre).coverage(read());
  return {...map,read,run,history,order,now:clock(),coverage};
}
W.S88GenreStudio.recipe=recipe;
})(window);
