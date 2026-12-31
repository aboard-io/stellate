// Compile the resolved SPL field schema into placements. The controller
// supplies the panel and the map supplies availability, dispatch and undo.
// The generator names below identify engines, never individual genres.
(function(W){
'use strict';
const {S88:M,S88L10n:L}=W, msg=L.t;
const option=value=>({value,label:String(value)});
const names=o=>Object.keys(o).map(option);
const toggle=()=>[false,true].map(value=>({value,label:msg(value?'gs-on':'gs-off')}));
const number=(value,min,max,step=1)=>({name:'value',kind:'number',value,min,max,step});
const choice=(value,choices)=>({name:'value',kind:'choice',value,choices});
const title=key=>key[0].toUpperCase()+key.slice(1).replaceAll('_',' ');
const reference=new Set(['from','name','group','about','year','place','dated','tags','style.like','style.mix','style.sound','console','score','blend']);
const specialized=new Set(['meter','tuning','harmony.voicing','harmony.follow','lead.phrases','form.sections']);
// Match the specialized, direct-manipulation controls to their script
// fields. The same source path can have hundreds of placements.
function origin(S,maker,seat,id,b){
  switch(id){
    case 'save':return 'name';
    case 'tuning':return 'tuning';
    case 'dial':return 'dials.'+b.name;
    case 'member':return seat+(b.m?'.sound':'.kit');
    case 'playerStyle':return maker[seat]+'.style';
    case 'perform':return maker[seat]+'.'+b.field;
    case 'motion':return seat+'.grows';
    case 'colour':return seat+'.moves';
    case 'beat.hit':return 'drums.'+Object.keys(S.LANES).find(k=>S.LANES[k]===b.lane);
    case 'tune.note':return seat+'.line';
    case 'prog.set':return ['harmony.verse','harmony.chorus','harmony.bridge'][b.p];
    case 'pick':return {meter:'meter',chord:'harmony.voicing',follow:'harmony.follow',sent:'lead.phrases'}[b.f];
    case 'sweep':return 'form.sections.opens';
    case 'sec.player':return 'form.sections.with';
    case 'sec.role':return 'form.sections.role';
    case 'sec.size':return 'form.sections.bars';
    case 'sec.reps':return 'form.sections.times';
    case 'sec.keep':return 'form.sections.chance';
  }
}
// Account for every resolved source field once, including section
// overrides. A path with no live binding needs a reason or fails audit.
function coverage(values,items,hasKit){
  const S=W.S88GenreSpl, active=new Map(), rows=[];
  for(const item of items) if(item.enabled&&item.meta.source&&!active.has(item.meta.source))
    active.set(item.meta.source,item.key);
  function record(path,value){
    const [group,field]=path.split('.'),key=active.get(path);
    function report(status,reason=''){rows.push({path,status,reason,key});}
    if(!hasKit&&group==='drums') return report('derived','No drum part');
    if(key){
      if(field==='line'&&Array.isArray(value[0]?.[0])) return report('partial','Pin a take from a bank of lines');
      if(['verse','chorus','bridge'].includes(field)&&Array.isArray(value[0])) return report('partial','Pin a take from a bank of changes');
      if((field==='sound'||field==='kit')&&typeof value==='object') return report('partial','Pin one preset from a weighted bank');
      if(group==='drums'&&S.LANES[field]&&value.some(h=>typeof h==='object')) return report('partial','Hit positions and accents only');
      if(field==='steps'&&Object.hasOwn(S.EXTRAS,group)) return report('partial','Existing lanes, hits and accents');
      if(field==='grows') return report('partial','The two endpoints of the effect');
      return report('editable');
    }
    if(field==='plays'&&value==='as written'&&values[group]?.line)
      return report('derived','The written part exceeds the four-bar pattern range');
    if(reference.has(path)||field==='player'&&group!=='theory') return report('hidden','Catalog or player identity');
    if(path==='form.plan'&&values.form.sections?.length) return report('derived','Explicit sections replace the default form');
    if(path==='lead.sings') return report('hidden','No voice catalog loaded');
    if(['harmony.verse','harmony.chorus','harmony.bridge'].includes(path)) return report('derived','Select the progression in the bank to edit');
    if(path==='form.sections.opens') return report('derived','Select the section with the player');
    if(['line','steps'].includes(field)&&Object.hasOwn(S.EXTRAS,group)) return report('hidden','Independent written part');
    if(['figures','rhythms','phrases'].includes(field)&&Object.hasOwn(S.MAKERS,group)) return report('hidden','Generator vocabulary');
    if(['drums.then','drums.always','drums.never','drums.grooves','timeline.steps','chant.words','voice.words','words','form.length'].includes(path))
      return report('hidden','Structured list');
    if(['calls','into','meter','chords','comping','bassline','melody','groove','line','lead','words'].includes(path.split('.')[2])&&path.startsWith('form.sections.'))
      return report('hidden','Section-specific score');
    return report('missing','No binding');
  }
  for(const [group,v] of Object.entries(values)){
    if(!S.GROUPS.includes(group)){record(group,v);continue;}
    for(const [field,value] of Object.entries(v)){
      if(group==='form'&&field==='sections'){
        for(const name of new Set(value.flatMap(q=>Object.keys(q)))) record('form.sections.'+name,null);
      }else record(group+'.'+field,value);
    }
  }
  return rows;
}
function sourceRules(g){
  const S=W.S88GenreSpl, values=W.S88App.designGenreParts.fieldsOf(g);
  const maker=Object.fromEntries(Object.entries({...S.WRITTEN,beat:S.MEMBERS[0]}).map(([id,seat])=>[seat,id]));
  const seats=[...S.MEMBERS.slice(1),S.MEMBERS[0]];
  const extras=(g.extras||[]).map(x=>x.name.toLowerCase());
  const hasKit=!!(g.beat||Object.keys(g.drums||{}).length||g.sections?.some(q=>q.with?.includes('drums'))||!g.parent);
  const players=[...seats.filter(seat=>seat!=='drums'||hasKit),...extras];
  // Conditions are properties of the rule and the current ensemble.
  // They travel with the placement, including in non-visual clients.
  function condition(path,score){
    if(!path) return;
    const [seat,field]=path.split('.');
    if(seats.includes(seat)&&g.sections?.length&&g.sections.every(q=>q.with&&!q.with.includes(seat)))
      return msg('gs-needs-seat');
    const rule={
      'lead.hers':'voice','lead.his':'voice','lead.sings':'voice','bass.walks':'walk',
      'drums.steady':'fill','drums.with_bass':'hats','chords.plays':'chord',
      'harmony.held':'held','harmony.settle':'settle','harmony.major_home':'home',
      'harmony.lean':'lean','harmony.split':'split','form.sections.scale':'scale',
      'form.key_change':'key-change','scale':'degrees','melody.by':'take','melody.notes':'take',
      'played.room':'room','played.repeats':'repeat'
    }[path];
    if(g.sections?.length&&['form.bars','form.even'].includes(path)) return msg('gs-needs-form');
    if(score&&players.includes(seat)&&!score.bars.some(b=>b.playing[seat]))
      return msg('gs-needs-notes');
    if(rule) return msg('gs-needs-'+rule);
    if(field==='chorus'||path==='style.air') return msg('gs-needs-space');
  }
  function family(seat,path,kind){
    const [group,field]=(path||'').split('.');
    if(kind==='player') return msg(group===maker[seat]?'gs-player':
      ['effect','level','pan','dark','echo','reverb','chorus','mute'].includes(field)?'gs-family-mix':'gs-family-technique');
    if(seat!=='rules'||kind!=='setting') return;
    if(!path||group==='dials') return msg('gs-family-take');
    if(['tempo','meter','feel'].includes(group)) return msg('gs-family-pulse');
    if(['key','tune_scale','scale','tuning','theory'].includes(group)) return msg('gs-family-pitch');
    if(group==='harmony') return msg('gs-family-harmony');
    if(group==='form'||group==='returns') return msg('gs-family-form');
    return msg('gs-family-band');
  }
  function sweep(q,seat){
    if(!S.FIELD(seat+'.opens') || (q.with&&!q.with.includes(seat))) return null;
    const bars=q.own?.sweepBars?.[seat]??(q.own?.opens?.includes(seat)?0:-2);
    const global=values[seat]?.opens;
    const build=S.MEMBERS.includes(seat)&&M.band.buildSweep(q)&&!M.band.isChant(g);
    return {bars,global,build,active:bars>=0||(bars===-2&&(build||!!global))};
  }
  function section(put,i){
    const q=values.form.sections[i];
    put('title','parameter',{path:'form.sections',slot:i+'.name'},msg('gs-section-name'),
      {kind:'write',source:'form.sections.name',max:16},[{kind:'text',name:'value',value:q.name||q.role}]);
    const curve=Array.isArray(q.tempo);
    [].concat(q.tempo??100).forEach((n,j)=>{
      put('tempo'+j,'parameter',{path:'form.sections',slot:i+'.tempo'+(curve?'.'+j:'')},
        msg('gs-section-tempo')+(curve?' · '+(j+1):''),{kind:'setting',source:'form.sections.tempo',unit:'%'},
        [number(n,20,300)]);
    });
    for(const [field,words] of [['key',S.WORDS.away],['scale',S.WORDS.tune_scale],['riser',null]]){
      const v=q[field]??(words?'':false);
      const choices=words?[{value:'',label:msg('gs-inherit')},...names(words)]:toggle();
      if(!choices.some(c=>c.value===v)) choices.push(option(v));
      put(field,'parameter',{path:'form.sections',slot:i+'.'+field},msg('gs-section-'+field),
        {kind:'setting',source:'form.sections.'+field,description:S.SECTION[field][0]},[choice(v,choices)]);
    }
  }
  // Independent percussion parts have their own cycle. Edit one lane
  // while preserving chance and accents on every other stroke.
  function percussion(put,seat,pulse){
    const part=values[seat];
    if(!part?.steps||S.EXTRAS[seat]!=='DRUMS') return;
    const at=hit=>hit.at??hit;
    const last=Math.max(0,...Object.values(part.steps).flat().map(at));
    const count=pulse.steps*Math.max(part.bars||1,Math.floor(last/pulse.steps)+1);
    for(const [lane,hits] of Object.entries(part.steps)){
      const row=W.S88App.designGenreParts.lanes.find(l=>l.lane===S.LANES[lane])?.name||lane;
      for(let step=0;step<count;step++){
        const hit=hits.find(h=>at(h)===step);
        const value=hits.filter(h=>at(h)!==step);
        if(hit===undefined) value.push(step);
        else if(!hit.hard) value.push({...hit,at:step,hard:true});
        value.sort((a,b)=>at(a)-at(b));
        const path=seat+'.steps';
        put(lane+step,'parameter',{path,slot:lane,value},row+' · '+(step+1),
          {source:path,kind:'pads',count,step,column:step,row,beat:pulse.starts.includes(step%pulse.steps),
            mark:hit===undefined?'·':hit.hard?'✦':'●',on:hit!==undefined});
      }
    }
  }
  function controls(put,seat,sounds){
    const generator=maker[seat];
    for(const f of S.FIELDS){
      const path=f.path,[group,key]=path.split('.'), extra=Object.hasOwn(S.EXTRAS,group);
      const part=extra||seats.includes(group);
      const owner=part?group:S.WRITTEN[group]||(group==='beat'?'drums':undefined);
      if(owner!==seat||(path==='form.plan'&&values.form.sections?.length)||specialized.has(path)||reference.has(path)||group==='dials') continue;
      const v=S.get(values,path);
      if(v==null || (part&&key==='player') || (part&&!extra&&['sound','kit','player','moves','grows','effect'].includes(key))) continue;
      const engine=S.MAKERS[group], [type,,limits]=engine?.FIELDS[key]||[];
      if(generator===group && (type==='style'||type==='percent')) continue;
      const labelKey='gs-rule-'+(key||group).replaceAll('_','-');
      const name=L.has(labelKey)?msg(labelKey):title(key||group);
      const label=group==='returns'?msg('gs-on-return',{player:name}):name;
      const meta={kind:seat&&!extra?'player':'setting',source:path,description:f.about};
      function emit(field,slot,caption=label){
        const bind=slot===undefined?{path}:{path,slot:String(slot)};
        put(path==='tempo'&&slot===undefined?'bpm':'rule-'+path+(slot===undefined?'':'-'+slot),'parameter',bind,caption,meta,[field]);
      }
      const bounds=type==='pair'?[...limits,1]:f.ok.bounds;
      if(bounds){
        const [lo,hi,step]=bounds;
        if(Array.isArray(v)) v.forEach((n,j)=>emit(number(n,j?v[0]:lo,j?hi:v[1],step),j,label+' · '+msg(j?'gs-most':'gs-least')));
        else emit(number(v,lo,hi,step));
      }else if(typeof v==='boolean') emit(choice(v,toggle()));
      else if(extra&&key==='sound'){
        const options=(S.EXTRAS[group]==='DRUMS'?sounds.kits:sounds.patches).map(p=>option(p.name));
        if(!options.some(c=>c.value===v)) options.unshift(option(v));
        emit(choice(v,options));
      }else if(type==='degrees'){
        v.forEach((n,j)=>{
          const choices=Array.from({length:31},(_,i)=>i-14).filter(x=>!engine.check(key,v.map((d,k)=>k===j?x:d),16)).map(option);
          emit(choice(n,choices),j,label+' · '+(j+1));
        });
      }else if(f.words==='voice'){
        const options=names(M.band.cast()?.voices||{});
        if(!options.some(c=>c.value===v)) options.unshift(option(v));
        if(options.length>1) emit(choice(v,options));
      }else if((group==='returns'||group==='played')&&typeof v==='object'){
        for(const [slot,word] of Object.entries(v)) emit(choice(word,names(f.words)),slot,label+' · '+(Array.isArray(v)?+slot+1:slot));
      }else if((path==='scale'||path==='tune_scale')&&Array.isArray(v)){
        // Only offer steps accepted by the scale validator. Two pitches
        // cannot share the same key on the engine's tuning table.
        v.forEach((n,j)=>{
          if(!j) return;
          const choices=Array.from({length:48},(_,i)=>i/4).filter(x=>!f.ok(v.map((d,k)=>k===j?x:d))).map(option);
          if(!choices.some(c=>c.value===n)) choices.unshift(option(n));
          emit(choice(n,choices),j,label+' · '+msg('gs-degree-offset',{degree:j+1}));
        });
      }else if(path==='form.energy'&&Array.isArray(v)){
        v.forEach((n,j)=>emit(number(n,0,100),j,label+' · '+(j+1)));
      }else if(path==='turns'){
        v.forEach((n,j)=>emit(number(n,1,8),j,msg(j?'gs-answer-bars':'gs-call-bars')));
      }else if(path==='form.wait'){
        if(Array.isArray(v)) v.forEach((n,j)=>emit(number(n,0,4,0.25),j,label+' · '+(j+1)));
        else emit(number(v,0,4,0.25));
      }else if(path==='key'&&Array.isArray(v)){
        v.forEach((n,j)=>emit(choice(n,names(f.words)),j,label+' · '+(j+1)));
      }else if(f.words&&typeof f.words==='object'&&!Array.isArray(f.words)&&typeof v!=='object'){
        const choices=Object.keys(path==='scale'?S.WORDS.tune_scale:f.words).map(x=>typeof v==='number'?Number(x):x)
          .filter(x=>!f.ok(x,f,{steps:M.band.pulse(g.meter).steps,lined:who=>!!values[who]?.line,theory:values.theory})).map(option);
        if(extra&&key==='plays'&&v==='as written'&&values[group].line){
          const steps=M.band.pulse(g.meter).steps;
          if(values[group].line.some(([s,d,l])=>s+l>steps*4||!Number.isInteger(d)||Math.abs(d)>9)) continue;
        }
        if(!choices.some(c=>c.value===v)) choices.unshift(option(v));
        if(choices.length>1) emit(choice(v,choices));
      }else if((type==='words'||type==='phrases')&&typeof v==='object'){
        for(const [k,w] of Object.entries(v)) if(Number.isInteger(w)&&w>0)
          emit(number(w,1,Math.max(16,w)),k,label+' · '+k);
      }else if(type==='percent') emit(number(v,0,100));
    }
  }
  return {values,maker,seats,extras,hasKit,players,controls,condition,section,sweep,percussion,family,
    origin:(seat,id,b)=>origin(S,maker,seat,id,b),
    coverage:items=>coverage(values,items,hasKit)};
}
W.S88GenreStudio.sourceRules=sourceRules;
})(window);
