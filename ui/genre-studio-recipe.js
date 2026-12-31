// Genre Studio projects the *input* to the composer. No track, scene, clip
// or transport position is used to decide what the musician can edit.
(function(W){
'use strict';
const {S88C:C,S88:M,S88App:A}=W, msg=W.S88L10n.t;
const seats=['bass','chords','lead','drums'];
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
function pattern(put,theme,pulse,t,k){
  const drum=t===3, {len:count,notes}=motif(theme,pulse);
  const cell=column=>({count,column,step:column,beat:pulse.starts.includes(column%pulse.steps)});
  if(drum){
    for(const {lane,name} of A.designGenreParts.lanes) for(const step of series(count)){
      const hit=theme.lanes[lane]?.[step]||'.',value=hit==='x'?'X':hit==='X'?'.':'x';
      put(lane+step,'beat.hit',{k,lane,step,value},name+' · '+(step+1),
        {kind:'pads',...cell(step),row:name,mark:hit==='X'?'✦':hit==='x'?'●':'·',on:hit!=='.'});
    }
    return;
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

/** a mode as the app's scale menus name it @param {string} mode */
const modeName=mode=>W.S88Scale.name(M.band.scaleLabel(mode));

function project(order){
  const D=A.designGenreParts,{genre:g,seed,dirty}=D.current();
  const rolled=M.band.rollGenre(g,seed), pulse=M.band.pulse(g.meter), parts=D.partsOf(rolled);
  const form=A.designGenreForm(), sections=g.sections||[], hearing=A.designGenreHearing();
  // Open on the fullest ensemble, even when the arrangement begins with a solo.
  const weight=q=>q.with?.length??4;
  const best=sections.reduce((a,q,j)=>weight(q)>weight(sections[a])?j:a,0);
  const i=D.selSec()<0?best:D.selSec(), sec=sections[i], play=D.playsOf(i);
  const placements=[];
  function panel(group,title,about,accent){
    return (key,id,bind={},label,meta={},fields=[])=>{
      const command='design.genre.'+id;
      if(!C.get(command)) return;
      placements.push({key:group+'-'+key,group,command,bind,label,fields:fields===null?undefined:fields,
        meta:{title,about,accent,kind:'tools',...meta}});
    };
  }
  const top=panel('studio',g.name+(dirty?' *':''),[pulse.name,M.NOTE_NAMES[rolled.key],modeName(rolled.mode),form?.bpm+' BPM',
    msg('gs-take',{seed,bars:form?.total||0})].filter(Boolean).join(' · '));
  if(hearing) top('stop','hearStop',{},msg('gs-stop'),{icon:'stop'});
  if(hearing?.i!==null) top('hear','hear',{},msg('gs-audition'),{group:'play',icon:'play'});
  top('another','reseed',{},msg('gs-another'),{icon:'dice'});
  for(const id of ['undo','redo']) top(id,id,{},msg('gs-'+id),{icon:id});
  top('make','make',{},msg('gs-build'),{confirm:msg('gs-replace'),exit:true});
  top('save','save',{},msg('gs-save'),{kind:'write',max:24,saved:true},text(g.name));

  const shape=panel('form',msg('gs-structure'),msg('gs-form-help'));
  if(!sec) shape('fill','sec.fill',{},msg('gs-customize'));
  sections.forEach((q,j)=>{
    const bars=form?.secs.filter(s=>s.gi===j).reduce((sum,s)=>sum+s.bars,0);
    shape('part'+j,'sec.pick',{i:j},q.name||q.role,{kind:'tile',on:j===i,
      detail:bars?msg('gs-bars',{bars}):msg('gs-skipped')});
  });
  if(sec){
    shape('listen','hear',{i},msg(hearing?.i===i?'gs-stop':'gs-hear-one'),{icon:hearing?.i===i?'stop':'play'});
    for(const id of ['role','reps','keep']) shape(id,'sec.'+id,{i},msg('gs-'+id),{kind:'setting'},null);
    shape('bars','sec.size',{i},msg('gs-size'),{kind:'setting'},number(sec.bars||g.secbars||4,1,64,'bars'));
    for(const player of g.extras||[]){
      const seat=player.name.toLowerCase();
      shape('seat-'+seat,'sec.player',{i,seat},player.who||player.name,{kind:'effect',on:!sec.with||sec.with.includes(seat)});
    }
    for(const by of [-1,1]) shape('move'+by,'sec.move',{i,by},msg(by<0?'gs-earlier':'gs-later'),{icon:by<0?'left':'right'});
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
    if(drum && !g.beat && !Object.keys(g.drums||{}).length && !sections.some(q=>q.with?.includes(seat)) && g.parent) continue;
    const list=drum?parts.beats:parts.tunes[t], k=Math.max(0,drum?play.beat:play.tunes[t]);
    const playing=!sec?.with||sec.with.includes(seat);
    const auto=drum?g.beat||g.choose?.drums:g[['bassline','comping','melody'][t]]||g.choose?.themes?.[t];
    const uses=sections.filter((q,j)=>{
      if(q.with&&!q.with.includes(seat)) return false;
      const parts=D.playsOf(j);
      return (drum?parts.beat:parts.tunes[t])===k;
    }).length;
    const sound=M.band.soundFor(rolled,m);
    const header=[msg('gs-seat-'+seat),sound,list[k].name].filter(Boolean).join(' · ');
    top('go-'+seat,'seq',{t,v:0},sound||msg('gs-seat-'+seat),
      {kind:'jump',target:seat,accent:seat,motif:motif(list[k],pulse),detail:list[k].name});
    const put=panel(seat,header,[auto&&msg('gs-generated'),sec&&msg('gs-chord-shared',{count:uses}),
      sec&&!playing&&msg('gs-out',{section:sec.name||sec.role})].filter(Boolean).join(' · '),seat);
    if(sec){
      put('play','sec.player',{i,seat},msg('gs-in',{section:sec.name||sec.role}),{on:playing});
      list.forEach((theme,value)=>put('theme'+value,'sec.'+type,{i,...bind,value},theme.name,
        {kind:'tile',motif:motif(theme,pulse),on:k===value}));
      put('new',type+'.add',{...bind,...link,value:'.'},msg('gs-new-pattern'),{icon:'plus'});
      put('copy',type+'.add',{...bind,...link,from:k},msg('gs-own-pattern'));
      if(list.length>1) put('remove',type+'.remove',{...bind,k},msg('gs-remove'));
    }
    if(!drum) put('bars','tune.length',{...bind,k},msg('gs-size'),{kind:'setting'},
      [choice('bars',motif(list[k],pulse).len/pulse.steps,steps(4))]);
    put('sound','member',{m,pin:true},msg('gs-voice'),{kind:'setting'},
      [choice('sound',(drum?'KIT:':'PATCH:')+sound,drum?machines:instruments)]);
    pattern(put,list[k],pulse,t,k);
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
      if(variation?.n!=null && D.ranges[variation.kind]){
        const [lo,hi]=D.ranges[variation.kind];
        put('amount','var.n',{t,v},msg('gs-amount'),{kind:'rule'},number(variation.n,lo,hi));
      }
    }
  }
  const rules=panel('rules',msg('gs-rules'),msg('gs-rules-help'));
  const slider=(key,id,bind,label,value,lo,hi,unit)=>rules(key,id,bind,label,{kind:'setting',unit},number(value,lo,hi));
  slider('seed','seed',{},msg('gs-seed'),seed,1,9999);
  slider('bpm','num',{f:'bpm'},msg('gs-tempo'),g.bpm,40,240,' BPM');
  slider('swing','num',{f:'swing'},msg('gs-swing'),g.swing||0,0,90,'%');
  slider('vary','vary',{},msg('gs-vary'),g.vary??50,0,100,'%');
  for(const f of ['meter','chord','follow','sent']) rules(f,'pick',{f},msg('gs-'+f),{kind:'setting'},null);
  const base=typeof g.parent==='string'?M.band.stellateGenre(g.parent):null;
  for(const name of Object.keys({...base?.dials,...g.dials})){
    const dial=D.dialOf(name);
    if(dial) slider(name,'dial',{name},dial.label,g.dials?.[name]??dial.rest,0,100,'%');
  }
  return placements;
}

function recipe(){
  // Keep the order stable while the musician writes, including when an
  // individual theme changes from improvised to written.
  const initial=A.designGenreParts.current().genre;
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
    const name=String(values?.value||'').trim().toUpperCase();
    if(place.meta.saved&&A.designGenreParts.others(name)){
      if(!how?.confirmed) return {ok:false,why:replaces(place,values)};
      await C.exec(place.command,{...place.bind,...values},{confirmed:true});
      return A.designGenreParts.current().genre?.name===name?{ok:true}:{ok:false,why:msg('gs-save-failed')};
    }
    const hearing=A.designGenreHearing();
    const audition=place.command==='design.genre.hear'||place.command==='design.genre.reseed';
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
      A.designGenreParts.current().genre.name!==name))
      return {ok:false,why:msg('gs-save-failed')};
    if(result.ok && A.designGenreParts.current().genre?.code) await A.designGenreRules();
    return result;
  }
  return {...map,read,run,history,order};
}
/** what a press would replace, to ask before it is done: a genre of yours that is not the one open ('' nothing)
 * @param {{meta: Record<string, any>}} item @param {Record<string, any>} [values] */
function replaces(item,values){
  const name=String(values?.value||'').trim().toUpperCase();
  return item.meta.saved&&A.designGenreParts.others(name)?msg('gs-overwrite',{name}):'';
}
Object.assign(W.S88GenreStudio,{recipe,replaces,modeName});
})(window);
