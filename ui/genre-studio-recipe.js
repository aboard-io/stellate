// Genre Studio projects the *input* to the composer. No track, scene, clip
// or transport position is used to decide what the musician can edit.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
const {S88C:C,S88:M,S88App:A}=W, msg=W.S88L10n.t;
/** @template T @param {T | null | undefined} x @param {string} what @returns {T} */
function sure(x,what){
  if(x==null) throw Error('Missing '+what);
  return x;
}
const band=()=>sure(M.band,'the composer');
// (a page loads it before this file: ui/room-parts.js)
if(!W.S88GenreStudio.sourceRules&&typeof require==='function') require('./genre-studio-compiler.js');
/** the genre's script as controls (genre-studio-compiler.js) @param {BandGenre} g */
const rulesOf=g=>sure(W.S88GenreStudio.sourceRules,'the script compiler')(g);
/** @param {number} n */
const series=n=>Array.from({length:n},(_,i)=>i);
/** @param {number} value @param {number} min @param {number} max @param {string} [name] @returns {StudioTake[]} */
const number=(value,min,max,name='value')=>[{name,value,min,max,kind:'number',step:1}];
/** @param {string} value @returns {StudioTake[]} */
const text=value=>[{name:'value',kind:'text',required:true,value}];
/** @param {string} name @param {number | string} value @param {StudioChoices} choices @returns {StudioTake} */
const choice=(name,value,choices)=>({name,kind:'choice',value,choices});
/** @param {number} n */
const steps=n=>series(n).map(i=>({value:i+1,label:String(i+1)}));
const pitches=series(18).map(midi=>{
  const n=midi-9;
  return {midi,n,value:n,label:n<0?'−'+(-n):String(n+1),inside:true};
});

/** @param {StudioTheme} theme @param {BandPulse} pulse @returns {StudioMotif} */
function motif(theme,pulse){
  if(theme.lanes) return {len:pulse.steps,notes:Object.values(theme.lanes).flatMap((lane,n)=>
    [...lane].flatMap((x,s)=>/[xX]/.test(x)?[{s,n,l:1}]:[]))};
  const line=band().parseTheme(theme.text,pulse.steps);
  if(line.drums) throw Error('A tune cannot be a drum bar');
  return {len:(line.bars??1)*pulse.steps,notes:line.notes.map(({s,d,l})=>({s,n:d,l}))};
}

// Every gesture, including keyboard resizing, has a bounded command in
// the map. A theme is monophonic and a move cannot erase its neighbour.
/** @param {StudioPutRecipe} put @param {StudioTheme} theme @param {BandPulse} pulse
 * @param {number} t @param {number} k @param {StudioJson} link the section a hit is written in @param {boolean} slides */
function pattern(put,theme,pulse,t,k,link,slides){
  const {lanes}=theme, {len:count,notes}=motif(theme,pulse);
  /** @param {number} column */
  const cell=column=>({count,column,step:column,beat:pulse.starts.includes(column%pulse.steps)});
  if(lanes){
    for(const {lane,name} of A.designGenreParts.lanes) for(const step of series(count)){
      const hit=lanes[lane]?.[step]||'.',value=hit==='x'?'X':hit==='X'?'.':'x';
      put(lane+step,'beat.hit',{k,lane,step,value,...link},name+' · '+(step+1),
        {kind:'pads',...cell(step),row:name,mark:hit==='X'?'✦':hit==='x'?'●':'·',on:hit!=='.'});
    }
    return;
  }
  for(const mark of /** @type {const} */ (['accent','slide'])){
    if(mark==='slide'&&!slides) continue;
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
    /** @param {string} kind @param {string} label @param {Partial<StudioRecipeMeta>} [props]
     * @param {StudioTake[]} [fields] @param {StudioJson} [extra] */
    function edit(kind,label,props={},fields=[],extra={}){
      put(kind+step,'tune.note',{...bind,...extra},label+' · '+(step+1),{...info,kind,...props},fields);
    }
    edit('draw',msg('gs-add'),{pitches,locked:!!note},[choice('n',0,pitches)]);
    if(!note){
      edit('add',msg('gs-add'),{on:false},[],{n:0});
      continue;
    }
    if(note.s!==step){ edit('gate',msg('gs-remove'),{mark:'—',on:true},[],{step:note.s,erase:true}); continue; }
    const midi=note.n+9,mark=sure(pitches[midi],'pitch').label;
    /** @param {StudioMotif['notes'][number] | undefined} x */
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

/** @param {BandGenreSection} sec */
function transitionFields(sec){
  const tx=sec.own?.transition;
  const modes=[{value:'AUTO',label:msg('gs-transition-auto')},{value:'OFF',label:msg('gs-off')},
    ...M.TRANSITIONS.map(q=>({value:q.name,label:q.name}))];
  /** @type {{id:string,field:string,label:string,fields:StudioTake[]}[]} */
  const controls=[{id:'transition',field:'mode',label:msg('gs-transition'),fields:[choice('value',tx?.mode||'AUTO',modes)]}];
  if(tx&&tx.mode!=='OFF'){
    controls.push({id:'length',field:'length',label:msg('gs-transition-length'),
      fields:[choice('value',tx.length||'1 BAR',M.REMIX_LENGTHS.map(value=>({value,label:value})))]});
    for(const field of /** @type {const} */ (['mix','amount']))controls.push({
      id:'transition-'+field,field,label:msg('gs-transition-'+field),fields:number(tx[field]??100,0,100)});
  }
  return controls;
}

/** a mode as the app's scale menus name it @param {string} mode */
const modeName=mode=>W.S88Scale.name(band().scaleLabel(mode));

/** @param {StudioSeat[]} order @param {StudioScore | null} score @returns {StudioMapPlacement[]} */
function project(order,score){
  const B=band(),D=A.designGenreParts,{genre,seed,dirty}=D.current(), g=sure(genre,'genre');
  const S=W.S88GenreSpl, model=rulesOf(g);
  const {seats,players,hasKit,values,said}=model;
  const rolled=B.rollGenre(g,seed), pulse=B.pulse(g.meter), parts=D.partsOf(rolled);
  const form=A.designGenreForm(), sections=g.sections||[], hearing=A.designGenreHearing();
  // Open on the fullest ensemble, even when the arrangement begins with a solo.
  /** @param {BandGenreSection | undefined} q */
  const weight=q=>q?.with?.length??players.length;
  const best=sections.reduce((a,q,j)=>weight(q)>weight(sections[a])?j:a,0);
  const i=D.selSec()<0?best:D.selSec(), sec=sections[i], play=sure(D.playsOf(i),'parts');
  /** @type {StudioMapPlacement[]} */
  const placements=[];
  /** @param {string} group @param {string} title @param {string} [about] @param {string} [accent]
   * @returns {StudioPutRecipe} */
  function panel(group,title,about,accent){
    return (key,id,bind={},label,meta={},fields=[])=>{
      const command='design.genre.'+id;
      if(!C.get(command)) return;
      const source=meta.source||model.origin(group,id,bind);
      const family=model.family(group,source,meta.kind);
      const condition=id==='parameter'?model.condition(source,score):undefined;
      placements.push({key:group+'-'+key,group,command,bind,label,
        ...fields&&{fields:fields.map(f=>({...f,label}))},
        meta:{title,about,accent,kind:'tools',source,family,condition,...meta}});
    };
  }
  const top=panel('studio',g.name+(dirty?' *':''),[pulse.name,M.NOTE_NAMES[rolled.key],modeName(rolled.mode),form?.bpm+' BPM',
    msg('gs-take',{seed,bars:form?.total||0})].filter(Boolean).join(' · '));
  if(hearing) top('stop','hearStop',{},msg('gs-stop'),{icon:'stop'});
  if(hearing?.i!==null) top('hear','hear',{},msg('gs-audition'),{group:'play',icon:'play'});
  top('another','fresh',{},msg('gs-another'),{icon:'dice'});
  for(const id of ['undo','redo']) top(id,id,{},msg('gs-'+id),{icon:id});
  top('make','make',{},msg('gs-build'),{confirm:msg('gs-replace'),exit:true});
  top('save','save',{},msg('gs-save'),{kind:'write',max:24,saved:true},text(g.name));

  /** @param {string} seat */
  const labelOf=seat=>seats.includes(seat)?msg('gs-seat-'+seat):g.extras?.find(x=>x.name.toLowerCase()===seat)?.who||seat;
  for(const seat of players){
    const on=!!g.silent?.includes(seat);
    top('mute-'+seat,'mute',{seat},labelOf(seat),{kind:'monitor',accent:seat,on});
  }
  // Focus only changes which controls are projected. It never installs an
  // effect or resets a patch. Read the *heard* take, including its extra cast.
  const labs=panel('labs',msg('gs-labs'),msg('gs-labs-help'));
  if(!hearing)labs('hear','hear',{},msg('gs-audition'),{icon:'play'});
  else {
    const song=M.song;
    const available=players.filter(p=>A.genreTrack(song,p)>=0);
    const focus=A.genreLab,seat=focus&&available.includes(focus.seat)?focus.seat:available.includes('lead')?'lead':available[0]||'';
    const t=A.genreTrack(song,seat),tr=song.tracks[t];
    if(tr){
      const strip=tr.inserts||[],k=tr.patch?.ops?.findIndex((/** @type {Operator} */ o)=>o.type==='VOICE')??-1;
      const types=M.INSERT_TYPES.map(q=>q.name).filter(l=>M.LABS[l]||l==='LOOPLAB');
      if(k>=0&&tr.mode!==3)types.unshift('VOICE');
      const installed=strip.find(x=>types.includes(x.type))?.type;
      const lab=focus&&types.includes(focus.lab)?focus.lab:k>=0?'VOICE':installed||'DELAYLAB';
      for(const who of available){
        const track=song.tracks[A.genreTrack(song,who)];
        const voice=track?.patch?.ops?.some((/** @type {Operator} */ o)=>o.type==='VOICE');
        labs('seat-'+who,'lab',{seat:who,lab:voice?'VOICE':lab==='VOICE'?'DELAYLAB':lab},labelOf(who),
          {kind:'tile',on:seat===who,accent:who,detail:track?.name||''});
      }
      for(const id of types)labs('open-'+id,'lab',{seat,lab:id},id==='VOICE'?msg('gs-voice-lab'):id,
        {kind:'effect',on:id===lab,detail:strip.some(f=>f.type===id)?msg('gs-active-lab'):''});
      const commands=(g.actions||[]).filter(q=>q.seat===seat&&q.lab===(lab==='VOICE'?undefined:lab));
      const header=labelOf(seat)+' · '+(lab==='VOICE'?msg('gs-voice-lab'):lab);
      if(commands.length)labs('reset','action',{seat,command:'reset',...lab!=='VOICE'&&{lab}},msg('gs-reset-actions'),{kind:'tools',source:'actions'});
      if(lab==='VOICE'){
        const ctx=A.genreContext(song,t),op=tr.patch.ops[k];
        for(const spec of C.all()){
          const command=spec.id,v=spec.value;
          if(!command.startsWith('voice.')||!v)continue;
          const args=spec.args?.k?{k}:{},r=C.range(command,args,ctx);
          const value=Number(W.S88Ops.get(song,v.path(ctx,args))??r.def??0);
          const names=typeof v.choices==='function'?v.choices(ctx,args):v.choices;
          const fields=names?.length?[choice('value',value,names.map((name,index)=>({value:index,label:String(name)})))]:
            [{kind:/** @type {const} */('number'),name:'value',value,min:r.min??0,max:r.max??100,step:r.step}];
          const title=typeof spec.label==='function'?spec.label(ctx,args):spec.label;
          labs(command,'action',{seat,command},String(title||command),
            {kind:'instrument',source:'actions',family:command.includes('.own.')?msg('gs-voice-design'):header,description:spec.when&&!spec.when(ctx,args)?msg('gs-voice-needs-wave'):typeof spec.tip==='string'?spec.tip:command},fields);
        }
        if(op.choir>1)M.choirOf(op).forEach((person,index)=>{
          const family=msg('gs-choir')+' '+(index+1);
          for(const axis of /** @type {const} */ (['sings','voice'])){
            const names=axis==='sings'?M.CHOIR_PARTS.map(value=>({value,label:String(value)})):
              M.SINGERS.map((q,value)=>({value,label:q.name}));
            labs('choir-'+index+'-'+axis,'action',{seat,command:'voice.member',args:{i:index},axis},msg('gs-choir-'+axis),
              {kind:'instrument',family,source:'actions'},[choice('value',person[axis],names)]);
          }
        });
        const x=op.pos||0,y=op.posY||0;
        for(const [axis,value] of /** @type {const} */ ([['x',x],['y',y]])){
          labs('square-'+axis,'action',{seat,command:'voice.square',args:{x,y},axis},msg('gs-vowel')+' '+axis.toUpperCase(),
            {kind:'instrument',source:'actions',family:msg('gs-vowel')},number(value,0,127));
        }
        const path=op.morph?.stages||[];
        if(path.length<8)labs('point','action',{seat,command:'voice.aimPoint',args:{x,y}},msg('gs-point'),{source:'actions'});
        if(path.length){
          for(const cmd of ['pathOn','pathLoop','pathClear'])labs(cmd,'action',{seat,command:'voice.'+cmd,args:{}},
            C.labelOf('voice.'+cmd,{}),{source:'actions'});
          path.forEach((/** @type {{time:number}} */ leg,/** @type {number} */ index)=>labs('leg-'+index,'action',
            {seat,command:'voice.leg',args:{k:index,was:leg.time},axis:'steps'},msg('gs-point-time')+' '+(index+1),
            {kind:'instrument',family:msg('gs-vowel'),source:'actions'},number(leg.time,1,4000)));
        }
      }else{
        const current=strip.find(x=>x.type===lab),fx=current||M.insert({type:lab});
        const presets=M.labBank?.[lab]||[],schema=W.S88D.insertParams(fx,song);
        if(!current)labs('install','action',{seat,lab,command:'insert.type'},msg('gs-install-lab',{lab}),{source:'actions'});
        if(presets.length)labs('preset','action',{seat,lab,command:'insert.lab'},header,
          {kind:'setting',source:'actions'},[choice('value',commands.find(q=>q.command==='insert.lab')?.preset||'',
            [{value:'',label:msg('gs-choose-preset')},...presets.map(p=>({value:p.name,label:p.folder+' · '+p.name}))])]);
        labs('mix','action',{seat,lab,command:'insert.mix'},msg('gs-insert-mix'),
          {kind:'setting',source:'actions'},number(fx.mix??100,0,100));
        labs('follow','action',{seat,lab,command:'auto.points'},msg('gs-wet-follow'),{kind:'setting',source:'actions'},
          [choice('value',commands.find(q=>q.command==='auto.points')?.value||0,
            [0,1,2,3].map(value=>({value,label:msg('gs-wet-follow-'+value)})))]);
        if(lab==='BEATLAB')M.rowsOf(fx).slice(0,7).forEach((row,k)=>labs('row-'+k,'action',
          {seat,lab,command:'insert.row',k,axis:'value'},msg('gs-beat-row')+' '+(k+1),
          {kind:'instrument',family:header,max:480,source:'actions'},text(row)));
        schema.forEach((q,k)=>{
          const value=fx.p?.[k]??q.def??0;
          const fields=q.list?.length?[choice('value',value,q.list.map((name,n)=>({value:n,label:String(name)})))]:
            number(value,q.min??0,q.max??100);
          const id=M.LABS[lab]?.fields[k]?.[0]||q.id||String(k+1);
          const spec=M.LABS[lab];
          const group=!spec?String(q.label||'').split(' ')[0]:k>=spec.matrix?msg('gs-matrix'):
            k>=9+spec.count*spec.stride?msg('gs-modulators'):k<9?msg('gs-input'):String(1+Math.floor((k-9)/spec.stride));
          labs('param-'+k,'action',{seat,lab,command:'insert.param',k},(q.label||id)+' · '+id,
            {kind:'instrument',source:'actions',family:header+' · '+group,description:q.help||id},fields);
        });
      }
    }
  }
  const tiles=panel('transform',msg('gs-tiles'),msg('gs-tiles-help'),'lead');
  const chain=g.transform?.steps||[],library=W.S88TransformTiles;
  const options=library.LIST.filter(q=>q.in==='notes'&&q.out==='notes'&&!['loop','program','sticky'].includes(q.id))
    .map(q=>({value:q.id,label:q.family+' · '+q.id}));
  for(const [i,step] of [...chain,...chain.length<16?[null]:[]].entries()){
    const title=(i+1)+' · '+(step?.tile||msg('gs-tile-add'));
    tiles('tile-'+i,'tile',{i,field:'tile'},title,{kind:'setting',source:'transform.steps',family:title},
      [choice('value',step?.tile||'OFF',[{value:'OFF',label:msg(step?'gs-tile-remove':'gs-tile-add')},...options])]);
    if(!step)continue;
    for(const p of library.get(step.tile)?.params||[]){
      const v=step.params?.[p.key]??p.def;
      /** @type {StudioTake[]} */
      const fields=p.choices?[choice('value',String(v),p.choices.map(q=>({label:String(q),value:String(q)})))]:
        typeof v==='boolean'?[{name:'value',kind:'boolean',value:v}]:typeof v==='string'?text(v):
        [{kind:'number',name:'value',value:v,min:p.min??0,max:p.max??100,step:p.step??1}];
      tiles('param-'+i+'-'+p.key,'tile',{i,field:p.key},p.key,{kind:'setting',source:'transform.steps',family:title},fields);
    }
  }
  // A player can be called Voice and play an oboe. Use the cast, including
  // extra seats, and show the syllables actually assigned by the composer.
  /** @param {string} seat */
  const patchOf=seat=>seats.includes(seat)?B.soundFor(rolled,(seats.indexOf(seat)+1)%4):String(said(seat).sound||'');
  const singers=players.filter(seat=>B.singsWords(patchOf(seat))||score?.bars.some(b=>b.playing[seat]?.notes.some(n=>n.w)));
  /** @param {StudioPutRecipe} put @param {string} key @param {string} id @param {StudioJson} bind @param {string} label
   * @param {GenreValue} value @param {string} source @param {boolean} [optional] */
  const lyric=(put,key,id,bind,label,value,source,optional=false)=>put(key,id,bind,label,
    {kind:'lyrics',source},[{name:'value',kind:'text',required:!optional,value:String(value||'')}]);
  if(singers.length||g.words){
    const words=panel('lyrics',msg('gs-lyrics'),msg('gs-lyric-help'));
    const bank=B.lyricBankOf(g).text;
    for(const part of /** @type {const} */ (['verse','chorus','bridge'])){
      lyric(words,part,'lyrics',{part},msg('gs-words-'+part),(bank[part]||bank.chorus).join('\n'),'words');
    }
    if(sec) lyric(words,'section','parameter',{path:'form.sections',slot:i+'.words'},
      msg('gs-section-words',{name:sec.name||sec.role}),sec.own?.words,'form.sections.words',true);
    for(const seat of model.extras){
      const path=seat+'.words';
      if(S.FIELD(path)&&(singers.includes(seat)||said(seat).words))
        lyric(words,seat,'parameter',{path},msg('gs-own-words',{name:labelOf(seat)}),said(seat).words,path,true);
    }
    top('lyrics','sec.pick',{i:sec?i:-1},msg('gs-lyrics'),{target:'lyrics',icon:'pencil'});
  }
  /** what a player does in the section shown, in the take that is heard @param {string} seat @returns {Partial<StudioRecipeMeta>} */
  function heard(seat){
    if(!score) return {};
    const first=score.bars.find(b=>b.playing[seat]);
    const section=score.bars.filter(b=>!sec||b.index===i);
    const notes=section.flatMap((bar,j)=>(bar.playing[seat]?.notes||[]).map(n=>({...n,s:n.s+j*pulse.steps})));
    return {first:first?.index,detail:notes.length?notes.map(n=>n.w).filter(Boolean).join(' ')||patchOf(seat):
      first?msg('gs-entry',{name:first.section,bar:first.absolute}):msg('gs-resting'),
      motif:{len:section.length*pulse.steps,notes:notes.map(({s,n,l,w})=>({s,n,l,...w&&{w}}))}};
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
    for(const {id,field,label,fields} of transitionFields(sec))
      shape(id,'transition',{i,field},label,{kind:'setting',source:'form.sections.transition'},fields);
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
    for(const by of [-1,1]) shape('move'+by,'sec.move',{i,by},msg(by<0?'gs-earlier':'gs-later'),{icon:by<0?'left':'right'});
    shape('copy','sec.copy',{i},msg('gs-duplicate'));
    shape('remove','sec.remove',{i},msg('gs-remove'));
  }
  shape('add','sec.add',{},msg('gs-add-section'),{icon:'plus'});
  const link=sec?{sec:i}:{};
  const p=Math.max(0,play.prog), harmony=sure(parts.progs[p],'progression'), bpb=B.barBeats(g.meter);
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
  const {patches,kits}=B.presets();
  /** @param {readonly { name: string }[]} list @param {string} prefix */
  const sounds=(list,prefix)=>list.map(({name})=>({value:prefix+name,label:name}))
    .sort((a,b)=>a.label.localeCompare(b.label,'en'));
  const instruments=sounds(patches,'PATCH:'), machines=sounds(kits,'KIT:');
  for(const {seat,t} of order){
    const drum=t===3, m=(t+1)%4, type=drum?'beat':'tune', bind=drum?{}:{c:t};
    if(drum&&!hasKit) continue;
    const first=parts.beats[0], k=Math.max(0,drum?play.beat:play.tunes[t]??0);
    if(drum && k===0 && rolled.beat && first) first.lanes=B.beatSketch(rolled,seed,sec?.role);
    /** @type {(StudioTheme & { name: string })[]} */
    const list=drum?parts.beats:sure(parts.tunes[t],'tunes');
    const current=sure(list[k],'theme'), spec=[g.bassline,g.comping,g.melody,g.beat][t];
    const playing=!sec?.with||sec.with.includes(seat);
    const auto=spec||(drum?g.choose?.drums:g.choose?.themes?.[t]);
    const uses=sections.filter((q,j)=>{
      if(q.with&&!q.with.includes(seat)) return false;
      const parts=sure(D.playsOf(j),'parts');
      return (drum?parts.beat:parts.tunes[t])===k;
    }).length;
    const sound=B.soundFor(rolled,m), who=rolled.who?.[t];
    const header=[msg('gs-seat-'+seat),who,sound,current.name].filter(Boolean).join(' · ');
    top('go-'+seat,'seq',{t,v:0},[who||msg('gs-seat-'+seat),sound].filter(Boolean).join(' · '),
      {kind:'jump',target:seat,accent:seat,motif:motif(current,pulse),detail:current.name,...heard(seat)});
    const section=sec&&(i+1)+' · '+(sec.name||sec.role);
    const put=panel(seat,header,[section&&msg('gs-install',{section}),auto&&msg('gs-generated'),sec&&msg('gs-chord-shared',{count:uses}),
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
      [choice('bars',motif(current,pulse).len/pulse.steps,steps(4))]);
    put('sound','member',{m,pin:true},msg('gs-voice'),{kind:'setting'},
      [choice('sound',(drum?'KIT:':'PATCH:')+sound,drum?machines:instruments)]);
    if(seat==='lead'&&!B.singsWords(sound)){
      put('sing','member',{m,pin:true,sound:'PATCH:Lead singer, sung',who:'SINGER'},msg('gs-sing'));
    }
    if(spec){
      const styles=B.playerStyles(t);
      put('style','playerStyle',{t},msg('gs-style'),{kind:'player'},
        [choice('style',spec.style||styles[0]?.value||'',styles)]);
    }
    // A patch's cyclic modulation is independent of the section automation.
    // Bind all the other settings so the existing colour command preserves them.
    const tone=g.colour?.[m];
    if(tone){
      const [insert,amount,mix,chorus,delay,reverb,lfo,depth,sync,pan]=tone;
      const colour={m,insert,amount,mix,chorus,delay,reverb,lfo,depth,sync,pan};
      /** every other setting as it is @param {string} field */
      const fixed=field=>Object.fromEntries(Object.entries(colour).filter(([key])=>key!==field));
      const inserts=[{value:'OFF',label:msg('gs-off')},...Object.entries(S.WORDS.effect).map(([label,value])=>({value,label}))];
      put('insert','colour',fixed('insert'),msg('gs-insert'),{kind:'player',source:seat+'.effect'},[choice('insert',insert,inserts)]);
      if(insert!=='OFF') for(const [field,value] of Object.entries({amount,mix}))
        put('insert-'+field,'colour',fixed(field),msg('gs-insert-'+field),{kind:'player',source:seat+'.effect',unit:'%'},number(value,0,100,field));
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
    if(motion) for(const field of /** @type {const} */ (['low','high'])){
      put('insert-'+field,'motion',Object.fromEntries(Object.entries(motion).filter(([key])=>key!==field)),motion.type+' · '+msg('gs-'+field),
        {kind:'tone',unit:'%'},number(motion[field],0,100,field));
    }
    for(const {field,label,value} of B.playerControls(g,t)){
      put('player-'+field,'perform',{t,field},msg('gs-field-'+field) || label,
        {kind:'player',unit:'%',description:label},number(value,0,100));
    }
    model.controls(put,seat);
    pattern(put,current,pulse,t,k,link,!!said(seat).slides);
    if(sec){
      const v=sec.use[t]??-1, variations=g.vars?.[t]||[], variation=variations[v-1];
      const rule=msg('gs-transform',{section:sec.name||sec.role});
      /** @param {BandVar} q */
      const preview=q=>motif(current.lanes?
        {lanes:B.lanesOf(B.varDrums(B.drumText(current.lanes),q,pulse.steps))}:
        {text:B.varText(current.text,q,pulse.steps)},pulse);
      put('any','sec.use',{i,t,value:0},msg('gs-any'),{kind:'variation',rule,on:v<0,detail:msg('gs-per-take')});
      put('original','sec.use',{i,t,value:1},msg('gs-original'),
        {kind:'variation',rule,on:v===0,motif:motif(current,pulse)});
      variations.forEach((q,j)=>{
        const name=q.kind==='EDIT'?q.name||'EDIT':msg('gs-'+q.kind.toLowerCase());
        put('variant'+j,'sec.use',{i,t,value:j+2},name,
          {kind:'variation',rule,on:v===j+1,motif:preview(q),detail:q.n==null?'':String(q.n)});
      });
      for(const kind of D.kindsOf(t)){
        if(kind==='EDIT'||variations.length>=6||variations.some(q=>q.kind===kind)) continue;
        put(kind,'var.add',{t,kind,sec:i},msg('gs-'+kind.toLowerCase()),
          {kind:'variation',rule,motif:preview({kind,n:sure(D.ranges[kind],'range')[2]}),on:false});
      }
      if(variation){
        put('chance','var.w',{t,v},msg('gs-weight'),{kind:'rule'},number(variation.w??1,0,9));
        put('discard','var.remove',{t,v},msg('gs-delete-variation'),{kind:'effect'});
      }
      const range=variation && D.ranges[variation.kind];
      if(variation?.n!=null && range){
        const [lo,hi]=range;
        put('amount','var.n',{t,v},msg('gs-amount'),{kind:'rule'},number(variation.n,lo,hi));
      }
    }
  }
  for(const seat of model.extras){
    const view=heard(seat), {plays,sound}=said(seat);
    top('go-'+seat,'sec.pick',{i:sec?(view.motif?.notes.length?i:view.first??i):-1},
      [labelOf(seat),patchOf(seat)].filter(Boolean).join(' · '),
      {kind:'jump',target:seat,accent:seat,detail:String(plays||''),...view});
    const put=panel(seat,labelOf(seat),String(sound||''),seat);
    if(sec) put('play','sec.player',{i,seat},msg('gs-in',{section:sec.name||sec.role}),{on:!sec.with||sec.with.includes(seat)});
    model.controls(put,seat,{patches,kits});
    model.percussion(put,seat,pulse);
  }
  const rules=panel('rules',msg('gs-rules'),msg('gs-rules-help'));
  /** @param {string} key @param {string} id @param {StudioJson} bind @param {string} label @param {number} value
   * @param {number} lo @param {number} hi @param {string} [unit] */
  const slider=(key,id,bind,label,value,lo,hi,unit)=>rules(key,id,bind,label,{kind:'setting',unit},number(value,lo,hi));
  slider('seed','seed',{},msg('gs-seed'),seed,1,9999);
  model.controls(rules);
  rules('tuning','tuning',{},msg('gs-rule-tuning'),{kind:'setting'},null);
  slider('vary','vary',{},msg('gs-vary'),g.vary??50,0,100,'%');
  // Keep original option indices. A cycle can span several bars but must
  // come round with the meter. An incompatible choice breaks every later edit.
  const cycle=said('theory').rhythm;
  const meters=B.meters.flatMap(({steps,name},value)=>cycle&&
    S.FIELD('theory.rhythm')?.ok(cycle,null,{steps,meter:name,theory:values.theory})?[]:[{value,label:name}]);
  rules('meter','pick',{f:'meter'},msg('gs-meter'),{kind:'setting'},
    [choice('value',Math.max(0,B.meters.findIndex(p=>p.id===g.meter)),meters)]);
  for(const f of ['chord','follow','sent']) rules(f,'pick',{f},msg('gs-'+f),{kind:'setting'},null);
  rules('each','each',{},msg('gs-each'),{kind:'setting'},null);
  const amounts=W.S88GenreNetwork.amounts(g);
  const graph=W.S88GenreNetwork.network();
  if(graph){
    const mix=Object.fromEntries(Object.entries(amounts).flatMap(([k,v])=>k.startsWith('@')?[[k.slice(1),v]]:[]));
    const origin=typeof g.parent==='string'?g.parent:g.name;
    top('pull','pull',{},msg('gs-graph'),{kind:'graph',origin},[{name:'mix',kind:'json',required:true,value:mix}]);
    top('visit','open',{listen:true},msg('gs-net-visit'),{kind:'visit'},[{name:'name',kind:'text',required:true,value:origin}]);
  }
  for(const tendency of W.S88GenreNetwork.tendencies()){
    const {id,traits}=tendency;
    const label=traits.slice(0,2).join(' · ')||tendency.examples[0]||id;
    top('pull-'+id,'tendency',{id},label,{kind:'tendency',unit:'%',tendency},number(amounts[id]||0,0,100));
  }
  if(form?.secs.length){
    const timeline=form.secs.map(s=>({bars:s.bars,level:s.level,label:sections[s.gi??-1]?.name||s.role}));
    top('energy','parameter',{path:'form.energy'},msg('gs-song-energy'),
      {kind:'energy',source:'form.energy',timeline},[{name:'value',kind:'json',required:true,value:g.contour?.map(v=>Math.round(v*100))??String(said('form').energy??'auto')}]);
  }
  const base=typeof g.parent==='string'?B.stellateGenre(g.parent):null;
  // Carry the instrument's layout and reference levels in the map so a
  // gesture has the same meaning on the page and in a rehearsal.
  /** @type {{[dial:string]:number}} */
  const levels={};
  // Preserve the composer's order of families and keep each one together,
  // even if a script lists related dials in different places.
  const names=Object.keys({...base?.dials,...g.dials});
  const families=[...new Set(names.map(name=>D.dialOf(name)?.group))];
  names.sort((a,b)=>families.indexOf(D.dialOf(a)?.group)-families.indexOf(D.dialOf(b)?.group));
  for(const name of names){
    const dial=D.dialOf(name);
    if(!dial) continue;
    const value=g.dials?.[name]??dial.rest;
    levels[name]=value;
    rules(name,'dial',{name},dial.label,{kind:'setting',unit:'%',dial:name,dialGroup:dial.group,
      family:msg('gs-axis-'+dial.group.toLowerCase()),description:dial.about,
      initial:base?.dials?.[name]??dial.rest,rest:dial.rest},number(value,0,100));
  }
  if(Object.keys(levels).length) top('contour','contour',{},msg('gs-contour'),{kind:'contour'},
    [{name:'shape',kind:'json',value:levels,required:true}]);
  return placements;
}

/** Meta comes back from the map as JSON @param {StudioMapItem} item @returns {item is StudioRecipeItem} */
function placed(item){
  const {meta}=item;
  return typeof meta==='object' && meta!==null && 'title' in meta && 'kind' in meta &&
    typeof meta.title==='string' && typeof meta.kind==='string';
}
/** The take that is heard, bar by bar: who plays what in each
 * @param {Song} song @param {{ i: number | null }} hearing @returns {StudioScore} */
function timeline(song,hearing){
  const B=band(),{genre,seed}=A.designGenreParts.current(), g=sure(genre,'genre');
  const {seats}=rulesOf(g), autos=[g.bassline,g.comping,g.melody,g.beat];
  const pulse=B.pulse(g.meter),parts=B.genreParts(g);
  /** @type {BandRecord} */
  const made=song.band||{};
  // A loop is compiled as its own form, including its per-bar variations.
  const loop=hearing.i==null?undefined:g.sections?.[hearing.i];
  const form=loop?B.formOf({...g,sections:[{...loop,keep:100,reps:1}]},seed):A.designGenreForm();
  /** @type {StudioBar[]} */
  const bars=[];
  for(const [j,s] of (made.form||[]).entries()){
    const planned=form?.secs[j], index=hearing.i??planned?.gi??j;
    for(let b=0;b<s.bars;b++){
      /** @type {StudioBar['playing']} */
      const playing={};
      /** @param {string} seat @param {number} track @param {string | undefined} name @param {string | undefined} change */
      const enter=(seat,track,name,change,k=0,v=0)=>{
        playing[seat]={track,k,v,name,change,notes:[],sweeping:false,player:undefined,sound:undefined,events:'',mix:undefined};
      };
      seats.forEach((seat,t)=>{
        const m=(t+1)%4,k=s.pt?.[m]||0;
        const v=planned?.vb?.[t]?.[b]??s.vars?.[t]??0;
        const variant=g.vars?.[t]?.[v-1];
        const change=variant?(variant.kind==='EDIT'?variant.name:msg('gs-'+variant.kind.toLowerCase())):msg('gs-original');
        const name=(m?parts.tunes[t]:parts.beats)?.[k]?.name||'A';
        enter(seat,made.members?.[m]??-1,name,autos[t]&&!v?msg('gs-improvising'):change,k,v);
      });
      for(const {seat,track} of made.added||[]) if(seat) enter(seat,track,song.tracks[track]?.name,'');
      bars.push({absolute:bars.length+1,index,section:s.role,...'label' in s&&typeof s.label==='string'&&s.label&&{section:s.label},
        bar:b+1,length:s.bars,playing});
    }
  }
  // Arrangement units count sixteen engine steps. A musical bar can
  // instead last twelve (3/4), or span several units in a compound meter.
  const scenes=new Map(song.scenes.map(s=>[s.id,s]));
  /** how often each pattern has been round @type {Map<Pattern, number>} */
  const passes=new Map();
  const mix=song.tracks.map(({patch,kit,level,pan,depth,height,spaceLfo,eq,sends,inserts,lang,groove,human,shuffle,decay})=>{
    // The band's high pass is dry outside its build. Installing it on a
    // track changes only bars where a MIX lane actually brings it in.
    const chain=inserts||[];
    const hp=chain.findIndex(x=>x.band==='hp'&&x.mix===0);
    const dst='INSERT '+(hp+1)+' MIX';
    const active=chain.filter(x=>x.type!=='OFF');
    /** @param {Insert[]} effects */
    const key=effects=>JSON.stringify([patch,kit,level,pan,depth,height,spaceLfo,eq,sends,effects,lang,groove,human,shuffle,decay]);
    const full=key(active);
    const dry=hp<0||patch?.mod?.some((/** @type {Route} */ r)=>r.dst===dst)?full:key(active.filter(x=>x!==chain[hp]));
    return {full,dry,dst};
  });
  let at=0;
  for(const [j,u] of song.sections.entries()){
    const scene=scenes.get(u.scene),unit=made.units?.[j];
    const count=unit?.bars??Math.round(u.bars*(u.repeat||1)*16/pulse.transport);
    const length=count*pulse.steps;
    if(u.transition){
      const duration=(u.transition.beats??4*(M.REMIX_BARS[M.REMIX_LENGTHS.indexOf(u.transition.length||'1 BAR')]||1))*4;
      const start=u.transition.beat!=null?u.transition.beat*4:Math.max(0,count*pulse.transport-duration);
      for(let j=Math.floor(start/pulse.transport);j<Math.min(count,Math.ceil((start+duration)/pulse.transport));j++){
        const bar=bars[at+j];if(bar)bar.transition=JSON.stringify(u.transition);
      }
    }
    for(const [seat,p] of Object.entries(bars[at]?.playing||{})){
      const tr=song.tracks[p.track], pat=tr?.patterns[scene?.pats[p.track]??-1];
      /** @type {BandPatternNote[][]} */
      const rows=series(count).map(()=>[]);
      if(tr&&pat?.len&&!tr.mute&&tr.level!==0){
        const before=passes.get(pat)||0,loops=Math.ceil(length/pat.len);
        for(let pass=0;pass<loops;pass++) for(const n of passOf(song,tr,pat,pass,before)){
          const s=pass*pat.len+n.s, {w,...held}=n;
          if(s>=length||n.v===0||n.p===0) continue;
          for(let k=Math.floor(s/pulse.steps);k<count&&k*pulse.steps<s+n.l;k++)
            rows[k]?.push({...k*pulse.steps>s?held:n,s:s-k*pulse.steps});
        }
        passes.set(pat,before+loops);
      }
      for(const [k,notes] of rows.entries()){
        const playing=bars[at+k]?.playing, here=playing?.[seat];
        if(!playing) break;
        if(!notes.length||!here||!tr){delete playing[seat];continue;}
        const lanes=(pat?.lanes||[]).filter(l=>l.on!==0).map(({dst,vals})=>
          ({dst,vals:series(pulse.steps).map(t=>vals[(k*pulse.steps+t)%vals.length])}));
        const strip=mix[p.track];
        Object.assign(here,{notes,sweeping:lanes.some(({dst})=>dst==='CUTOFF'),player:tr.name,sound:'sound' in tr&&typeof tr.sound==='string'?tr.sound:undefined,
          events:JSON.stringify([notes,lanes]),mix:strip&&lanes.some(l=>l.dst===strip.dst&&l.vals.some(v=>(v??0)>0))?strip.full:strip?.dry});
      }
    }
    at+=count;
  }
  // (nothing is arranged for these bars)
  for(const bar of bars.slice(at)) bar.playing={};
  const {bpm,swing,swingDiv,meter,tuning,buses,master,stage}=song, fx='fx' in song?song.fx:undefined;
  return {bars,pulse,global:JSON.stringify([bpm,swing,swingDiv,meter,tuning,fx,buses,master,stage]),tempo:song.tempo||[]};
}
/** The band gives every note its length and its velocity @param {Pattern} pat @returns {pat is BandPattern & Pattern} */
const isWritten=pat=>[pat,...(pat.subs||[]).flatMap(u=>u.vars)].every(({notes})=>notes.every(n=>n.l!==undefined&&n.v!==undefined));
/** a pattern's notes on one pass, with their lengths
 * @param {Song} song @param {Track} tr @param {Pattern} pat @param {number} pass @param {number} before @returns {BandPatternNote[]} */
function passOf(song,tr,pat,pass,before){
  return isWritten(pat)?band().notesAtPass(pat,pass,{song,tr,drum:tr.mode===3,before}):[];
}
// Compare played passes, never unused patterns, edit history or console
// restore snapshots. A changed score is evidence of a playback change,
// not a guarantee that a human can perceive it.
/** @param {StudioScore} before @param {StudioScore} after @param {StudioRecipeItem} place @param {number | null} scope
 * @returns {StudioImpact} */
function compare(before,after,place,scope){
  /** @type {StudioImpact['changes']} */
  const changes=[];
  /** the tempo a bar is played at @param {StudioScore} score @param {number} b */
  const tempoAt=(score,b)=>{
    const t=b*score.pulse.transport/16, curve=score.tempo;
    const point=curve.filter(q=>q.bar<=t).at(-1);
    return JSON.stringify([point,point?.to==='LINE'&&curve.find(q=>q.bar>t),curve.filter(q=>q.bar>t&&q.bar<t+score.pulse.transport/16)]);
  };
  for(let b=0;b<Math.max(before.bars.length,after.bars.length);b++){
    const a=before.bars[b],z=after.bars[b],here=sure(z||a,'bar');
    /** @type {StudioImpact['changes'][number]['players']} */
    const players=[];
    for(const seat of new Set([...Object.keys(a?.playing||{}),...Object.keys(z?.playing||{})])){
      const prev=a?.playing[seat],next=z?.playing[seat];
      if(prev?.events!==next?.events||prev?.mix!==next?.mix)
        players.push({seat,name:(next||prev)?.player});
    }
    const global=a?.transition!==z?.transition||before.global!==after.global||tempoAt(before,b)!==tempoAt(after,b);
    if(global||players.length||!a||!z) changes.push({absolute:b+1,index:here.index,bar:here.bar,section:here.section,players,global});
  }
  const {source,condition}=place.meta;
  return {key:place.key,label:place.label,source,condition,scope,changes};
}
// The document is published before the engine takes it. Keep the old
// cursor until the next transport boundary, without rebuilding the map.
/** @param {() => StudioScore | null} score @returns {StudioRecipeMap['now']} */
function clock(score){
  /** @type {StudioScore | null} */
  let current=null;
  /** @type {StudioScore | null} */
  let queued=null;
  /** @type {Song | null} */
  let last=null;
  let edge=0;
  return (position=M.heardSteps?.()??M.transport?.posSteps??0)=>{
    if(!A.designGenreHearing()){last=current=queued=null;return null;}
    const tick=Math.floor(position/16);
    if(queued&&tick!==edge){current=queued;queued=null;}
    if(last!==M.song){
      const next=score();
      if(current&&M.transport?.playing){queued=next;edge=tick;}
      else current=next;
      last=M.song;
    }
    if(!current) return null;
    const {pulse,bars}=current,units=position/pulse.transport;
    const bar=bars[Math.floor(units)%bars.length];
    if(!bar) return null;
    const step=(position%pulse.transport)*pulse.steps/pulse.transport;
    return {...bar,step,steps:pulse.steps,beat:pulse.starts.filter(s=>s<=step).length};
  };
}

// A full take can have thousands of notes. Index the bar addresses once
// per publication, then ask the command graph for one open branch at a time.
function scoreTree(){
  /** @type {Map<string,()=>StudioMapPlacement[]>} */
  const sources=new Map();
  /** @type {Map<string,StudioCommandMap>} */
  const maps=new Map();
  /** @type {StudioScoreNode[]} */
  const roots=[];
  const genre=sure(A.designGenreParts.current().genre,'genre'), song=M.song;
  const D=A.designGenreParts, bank=D.partsOf(band().rollGenre(genre,D.current().seed));
  const sections=genre.sections||[],scope=A.designGenreHearing()?.i;
  /** @param {string} key @param {string} title @param {()=>StudioMapPlacement[]} project */
  function node(key,title,project){
    sources.set(key,project);
    /** @type {StudioScoreNode} */
    const branch={key,title,children:[]};
    return branch;
  }
  /** @param {string} parent @returns {(id:string,command:string,bind:StudioJson,label:string,fields?:StudioField[]|null,detail?:string)=>StudioMapPlacement} */
  function put(parent){
    return (id,command,bind,label,fields=[],detail='')=>({
      key:parent+'/'+id,group:'score',command:'design.genre.'+command,bind,label,
      ...fields&&{fields},meta:{kind:'score',title:label,detail,source:'form.sections',...id==='select'&&{target:'form'}}
    });
  }
  /** @param {string} key @param {number} i */
  function structure(key,i){
    const place=put(key),q=sections[i];
    if(!q)return [];
    const selected=D.playsOf(i)?.prog;
    return [
      ...bank.progs.map((p,value)=>({...place('prog'+value,'sec.prog',{i,value},msg('gs-chords')+' · '+p.name),meta:{kind:'tile',title:p.name,on:value===selected}})),
      ...transitionFields(q).map(({id,field,label,fields})=>place(id,'transition',{i,field},label,fields.map(f=>({...f,label})))),
      place('size','sec.size',{i},msg('gs-size'),[{name:'bars',kind:'number',min:1,max:64,step:1,value:q.bars||genre.secbars||4,label:msg('gs-size')}]),
      ...['role','reps','keep'].map(id=>place(id,'sec.'+id,{i},msg('gs-'+id),null)),
      place('earlier','sec.move',{i,by:-1},msg('gs-earlier')),
      place('later','sec.move',{i,by:1},msg('gs-later')),
      place('copy','sec.copy',{i},msg('gs-duplicate')),
      place('delete','sec.remove',{i},msg('gs-remove')),
      place('select','sec.pick',{i},msg('gs-edit-source')),
    ];
  }
  /** @param {string} key @param {GenreBar} row */
  function events(key,row){
    const place=put(key),{t,source,section,repeat,seat,bar,steps}=row;
    const tr=sure(song.tracks[t],'track'),drum=tr.mode===3,limit=drum?M.padsOf(tr)-1:127;
    const saved=A.genreBarEdit(row),notes=saved?.notes||row.notes;
    const bind={source,section,repeat,seat,bar};
    /** @type {StudioMapPlacement[]} */
    const out=[];
    notes.forEach((note,i)=>{
      const pitch=drum?tr.kit?.[note.n]?.name||msg('gs-pad',{number:note.n+1}):M.noteName(note.n,tr);
      const name=[pitch,note.w].filter(Boolean).join(' · ');
      /** @type {StudioField[]} */
      const fields=[];
      /** @param {string} name @param {string} label @param {number} value @param {number} min @param {number} max */
      function field(name,label,value,min,max,step=1){
        fields.push({name,label:msg(label),value,min,max,step,kind:'number'});
      }
      field('n',drum?'gs-drum-pad':'gs-pitch',note.n,0,limit);
      field('s','gs-onset',note.s,0,steps-1);
      field('l','gs-length',note.l??1,.125,Math.max(steps,note.l??1),.125);
      field('v','gs-velocity',note.v??90,0,127);
      field('p','gs-probability',note.p??100,0,100);
      for(const id of ['a','g'])fields.push({name:id,kind:'choice',label:msg(id==='a'?'gs-accent':'gs-slide'),
        choices:[{value:0,label:msg('gs-off')},{value:1,label:msg('gs-enabled')}],value:id==='a'?note.a||0:note.g||0});
      if(!drum)fields.push({name:'w',kind:'text',label:msg('gs-syllable'),value:note.w||''});
      out.push(place('note-'+i,'event',{...bind,i,op:'edit'},name,fields,
        msg('gs-attack',{step:note.s+1,length:note.l??1,velocity:note.v??90})));
      out.push(place('remove-'+i,'event',{...bind,i,op:'remove'},msg('gs-remove')));
    });
    const empty=series(steps).find(s=>!notes.some(n=>n.s===s))??0;
    out.push(place('add','event',{...bind,op:'add',s:empty,n:notes.at(-1)?.n??(drum?0:60)},msg('gs-new-note')));
    if(notes.length)out.push(place('clear','event',{...bind,op:'clear'},msg('gs-bar-clear')));
    if(saved)out.push(place('reset','event',{...bind,op:'reset'},msg('gs-bar-reset')));
    return out;
  }
  const seen=new Set();
  /** @type {Map<number,StudioScoreNode>} */
  const plays=new Map();
  /** @type {Map<string,StudioScoreNode>} */
  const parts=new Map();
  for(const row of A.genreBars().values()){
    const {source,section,seat,repeat,t,absolute,bar}=row,tr=sure(song.tracks[t],'track');
    const form=song.band?.form?.[section];
    if(!form)continue;
    let play=plays.get(section);
    if(!play){
      const key='score/'+section;
      const name=sections[source]?.name||form.role;
      const title=(section+1)+' · '+name+' · '+msg('gs-bars',{bars:form.bars})+
        (repeat?' · '+msg('gs-pass',{number:repeat+1}):'');
      play=node(key,title,()=>structure(key,source));
      play.first=absolute+1;play.last=absolute+form.bars;
      plays.set(section,play);seen.add(source);roots.push(play);
    }
    const key=play.key+'/'+t;
    let part=parts.get(key);
    if(!part){
      const q=sections[source],on=!q?.with||q.with.includes(seat);
      part=node(key,tr.name+' · '+seat,()=>{
        if(!q||seat.startsWith('@'))return [];
        const place=put(key), i=source, play=D.playsOf(i);
        const c=['bass','chords','lead'].indexOf(seat), drum=seat==='drums';
        const list=drum?bank.beats:bank.tunes[c]||[];
        const selected=drum?play?.beat:play?.tunes[c];
        return [place('join','sec.player',{i,seat},msg(on?'gs-rest-section':'gs-play-section')),
          ...list.map((theme,value)=>({...place('theme'+value,drum?'sec.beat':'sec.tune',
            {i,...!drum&&{c},value},theme.name),meta:{kind:'tile',title:theme.name,on:on&&value===selected,
            motif:motif(theme,band().pulse(genre.meter)),detail:msg(on&&value===selected?'gs-assigned':'gs-assign')}}))];
      });
      parts.set(key,part);play.children.push(part);
    }
    const path=key+'/'+bar;
    const notes=row.notes.map(n=>[tr.mode===3?tr.kit?.[n.n]?.name||String(n.n):M.noteName(n.n,tr),n.w].filter(Boolean).join(' '));
    const title=msg('gs-bar',{number:absolute+1,clip:notes.slice(0,6).join('  ')+(notes.length>6?' …':'')||msg('gs-resting')});
    const child=node(path,title,()=>events(path,row));
    child.first=child.last=absolute+1;
    child.search=notes.join(' ');child.written=!!A.genreBarEdit(row);
    part.children.push(child);
  }
  if(scope==null)sections.forEach((q,i)=>{
    if(seen.has(i))return;
    const key='score/source-'+i;
    roots.push(node(key,(i+1)+' · '+(q.name||q.role)+(plays.size?' · '+msg('gs-skipped'):''),()=>structure(key,i)));
  });
  /** @param {string} key */
  function get(key){
    const project=sources.get(key);
    if(!project)return;
    if(!maps.has(key))maps.set(key,C.surface({placements:project}));
    return maps.get(key);
  }
  return {roots,get};
}

/** @returns {StudioRecipeMap} */
function recipe(){
  // Keep the order stable while the musician writes, including when an
  // individual theme changes from improvised to written.
  const initial=sure(A.designGenreParts.current().genre,'genre');
  const {seats}=rulesOf(initial);
  const order=seats.map((seat,t)=>({seat,t,...W.S88GenreStudio.priority(initial,seat,(t+1)%4)}))
    .sort((a,b)=>b.weight-a.weight);
  /** @type {StudioScore | null} */
  let rendered=null;
  /** the song it was read from @type {Song | null} */
  let publication=null;
  /** @type {StudioImpact | null} */
  let impact=null;
  let revision=0;
  /** @type {Set<() => void>} */
  const listeners=new Set();
  function score(){
    const hearing=A.designGenreHearing();
    if(!hearing) return null;
    if(publication!==M.song){rendered=timeline(M.song,hearing);publication=M.song;}
    return rendered;
  }
  const map=W.S88CommandGraph.compileMap(C.surface,{
    project:()=>project(order,score()),
    views:[{key:'studio',label:initial.name,role:'genre'}]
  });
  const history={
    get canUndo(){return C.when('design.genre.undo');},get canRedo(){return C.when('design.genre.redo');},
    undo(){ return run('studio-undo'); },redo(){ return run('studio-redo'); }
  };
  // Atlas and the mounted controls both ask for the map on a command.
  // Resolve the hundreds of cells only once for the same draft.
  let signature='';
  /** @type {StudioRecipeItem[]} */
  let items=[];
  /** @type {StudioScore | null} */
  let shown=null;
  /** @type {ReturnType<typeof scoreTree>|undefined} */
  let tree;
  function arrangement(){return tree??=scoreTree();}
  /** @param {string} key */
  function expand(key){
    read();
    return arrangement().get(key)?.read().filter(placed).map(item=>item.meta.on===undefined?item:{...item,pressed:item.meta.on})||[];
  }
  function read(){
    const D=A.designGenreParts;
    const current=JSON.stringify([D.current(),A.genreLab,D.selSec(),A.designGenreHearing(),A.designGenreForm(),
      history.canUndo,history.canRedo,W.S88L10n.lang?.(),W.S88State.U.design.gpull?.amounts]);
    const take=score();
    if(current===signature&&shown===take) return items;
    shown=take;tree=undefined;
    items=map.read().filter(placed).map(item=>{
      const {on=item.pressed,locked}=item.meta;
      return {...item,...on!==undefined&&{pressed:on},enabled:item.enabled&&!locked};
    });
    signature=current;
    return items;
  }
  /** @type {StudioRecipeMap['run']} */
  async function run(key,values,how){
    const base=read();
    const nested=key.startsWith('score/')?arrangement().get(key.slice(0,key.lastIndexOf('/'))):undefined;
    const place=(nested?nested.read().filter(placed):base).find(p=>p.key===key);
    if(!place||place.meta.locked) return {ok:false,why:msg('gs-changed')};
    if(place.meta.confirm&&!how?.confirmed) return {ok:false,why:place.meta.confirm};
    const name=String(values?.value||'').trim().toUpperCase();
    if(place.meta.saved&&A.designGenreParts.others(name)){
      if(!how?.confirmed) return {ok:false,why:replaces(place,values)};
      await C.exec(place.command,{...place.bind,...values},{confirmed:true});
      return A.designGenreParts.current().genre?.name===name?{ok:true}:{ok:false,why:msg('gs-save-failed')};
    }
    const hearing=A.designGenreHearing();
    const audition=place.command==='design.genre.hear'||place.command==='design.genre.fresh'||place.meta.kind==='visit';
    const stopping=place.command==='design.genre.hear' && hearing?.i===(place.bind.i??null);
    if(place.meta.confirm){
      const before=M.song;
      await C.exec(place.command,place.bind,{confirmed:true});
      return M.song===before?{ok:false,why:msg('gs-failed')}:{ok:true};
    }
    const before=score(),previous=M.song;
    const result=await (nested||map).run(key,values,how);
    if(result.ok&&(audition||place.command==='design.genre.hearStop')){revision++;impact=null;}
    else if(result.ok&&before&&!place.meta.target&&place.command!=='design.genre.sec.pick'&&!place.meta.saved){
      const token=++revision;
      impact=null;
      void A.designGenreSettled().then(()=>{
        const after=score(),scope=hearing?.i??null;
        if(token!==revision||!after||scope!==A.designGenreHearing()?.i||previous===M.song) return;
        impact=compare(before,after,place,scope);
        for(const notify of listeners) notify();
      });
    }
    if(result.ok && audition && !stopping && !A.designGenreHearing())
      return {ok:false,why:msg('gs-failed')};
    if(result.ok && place.meta.saved && (A.designGenreParts.current().dirty ||
      A.designGenreParts.current().genre?.name!==name))
      return {ok:false,why:msg('gs-save-failed')};
    if(result.ok && A.designGenreParts.current().genre?.code) await A.designGenreRules();
    return result;
  }
  /** @type {StudioRecipeMap['outline']} */
  function outline(){
    /** @type {StudioBranch[]} */
    const branches=[];
    if(A.designGenreHearing()){
      const {tracks,sections,band}=M.song;
      /** @type {GenreCall[]} */
      const calls=band?.performed||[];
      for(const [t,tr] of tracks.entries()){
        const rows=calls.filter(c=>c.t===t&&!c.command.startsWith('section.'));
        /** @type {GenreTransformStep[]} */
        const tiles=band?.transformApplied&&t===band?.members?.[3]?band.transform?.steps||[]:[];
        branches.push({title:(t+1)+' · '+tr.name,group:'labs',entries:[
          ...tiles.map(q=>({label:q.tile,id:'transform.steps',detail:JSON.stringify(q.params||{})})),
          ...rows.map(({command,args,lab,follow,preset})=>{
            const field=command==='insert.param'&&lab?W.S88D.insertParams(M.insert({type:lab}),M.song)[args.k]?.label:'';
            const label=[lab,preset||field||(follow?msg('gs-wet-follow-'+follow):C.labelOf(command,args))].filter(Boolean).join(' · ');
            return {label,id:command,detail:JSON.stringify(args,(_,v)=>Array.isArray(v)&&v.length>6?'× '+v.length:v)};
          })
        ]});
      }
      for(const [i,u] of sections.entries())if(u.transition){
        branches.push({title:(i+1)+' · '+u.transition.mode,group:'form',
          entries:calls.filter(c=>c.command.startsWith('section.')&&c.args.k===i).map(c=>({id:c.command,label:c.command==='section.txLength'?M.REMIX_LENGTHS[c.args.value]||c.command:C.labelOf(c.command,c.args),detail:JSON.stringify(c.args)}))});
      }
    }
    // Retain each placement key in the outline. Many cells can bind the same
    // graph command to different players, notes or effect parameters.
    const groups=new Map();
    for(const p of read()){
      let branch=groups.get(p.group);
      if(!branch){
        branch={title:p.meta.title,group:p.group,entries:[]};
        groups.set(p.group,branch);
      }
      const target=p.command==='design.genre.action'?[p.bind.seat,p.bind.lab,p.bind.command,
        p.bind.k!=null?'k='+p.bind.k:''].filter(Boolean).join(' · '):'';
      branch.entries.push({id:p.command,label:p.label,key:p.key,detail:[target,p.enabled?p.tip:p.why].filter(Boolean).join(' · ')});
    }
    return [{group:'score',title:msg('gs-current-score'),entries:[],children:arrangement().roots},
      ...branches.filter(b=>b.entries.length),...groups.values()];
  }
  const coverage=()=>rulesOf(sure(A.designGenreParts.current().genre,'genre')).coverage(read());
  /** @type {StudioRecipeMap['subscribe']} */
  function subscribe(fn){
    const off=map.subscribe(fn);
    listeners.add(fn);
    return ()=>{listeners.delete(fn);off();};
  }
  return {...map,outline,expand,read,run,subscribe,history,order,network:()=>W.S88GenreNetwork.network(),now:clock(score),coverage,impact:()=>impact,
    voices:()=>score()?.bars||[]};
}
/** what a press would replace, to ask before it is done: a genre of yours that is not the one open ('' nothing)
 * @param {StudioRecipeItem} item @param {StudioJson} [values] */
function replaces(item,values){
  const name=String(values?.value||'').trim().toUpperCase();
  return item.meta.saved&&A.designGenreParts.others(name)?msg('gs-overwrite',{name}):'';
}
Object.assign(W.S88GenreStudio,{recipe,replaces,modeName});
})(window);
