// STELLATE 88 core: Playground's mixer: six communities of genres, pulled toward the middle and played by hand. It draws nothing
// (ui/playground.js does), and its commands are in ui/os/app/playground.js. The song clock owns all timing.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
const {S88:M,S88App:A,S88C:C}=W,msg=W.S88L10n.t;
const period=64,limit=128*16;
const bank=()=>{if(!M.band)throw Error('Missing composer');return M.band;};
/** @param {number} x */
const clamp=x=>Math.max(-1,Math.min(1,x));
/** @param {PlayPoint} p */
const distance=p=>Math.hypot(p.x,p.y);
/** @param {PlayPoint[]} points */
function balance(points){
  return points.map(p=>({level:Math.round(85*Math.pow(1-Math.min(1,distance(p)),.65)),pan:Math.round(p.x*85)}));
}
// Choose contrasting communities by their weighted connections, preferring
// representative playable sounds. The six chairs share a register and rhythm
// contract, but no genre, instrument name or cluster number is prescribed.
/** @param {number} seed */
function ensemble(seed){
  const net=W.S88GenreNetwork.network(),groups=W.S88GenreNetwork.tendencies(),B=bank(),{kits,patches}=B.presets();
  if(!net||!groups.length)throw Error('Missing genre graph');
  const ties=groups.map(()=>groups.map(()=>0));
  for(const e of net.links){
    const a=net.points[e.i]?.group,b=net.points[e.j]?.group;
    if(a==null||b==null)continue;
    const x=ties[a],y=ties[b];
    if(x&&y){x[b]=(x[b]||0)+e.w;y[a]=(y[a]||0)+e.w;}
  }
  /** @type {PlayVoice[]} */
  const chosen=[];
  for(const [role,part] of [0,1,2,3,2,3].entries()){
    const pool=groups.flatMap((g,j)=>{
      const sound=g.sounds[part],name=sound?.split(',')[0];
      if(!sound||!name||chosen.some(v=>v.group===j||v.name===name)||B.singsWords(sound))return [];
      if(!(part?patches:kits).some(p=>p.name===sound))return [];
      const row=ties[j]||[],near=chosen.reduce((sum,v)=>sum+(row[v.group]||0),0);
      const score=Math.sqrt(g.count)*(g.traits.includes(name)?1.7:1)/(1+near/Math.max(1,g.count));
      return [{group:j,name,examples:g.examples,traits:g.traits,sound,part,role,score}];
    }).sort((a,b)=>b.score-a.score);
    const voice=pool[seed%pool.length];
    if(!voice)throw Error('Missing playable community');
    chosen.push(voice);
  }
  return chosen;
}
// Render each community through Stellate's own composer. Read sounding
// measures (including generated parts and chord following), then fit their
// attacks, accents and melodic contours to a common pulse and pitch set.
/** @param {PlayVoice[]} voices @param {number} seed */
function commonGround(voices,seed){
  const B=bank();
  const genres=voices.flatMap(v=>B.stellateGenre(v.examples[seed%v.examples.length]||'')||[]);
  const tempi=genres.map(g=>g.bpm).sort((a,b)=>a-b);
  const bpm=Math.min(144,Math.max(80,tempi[Math.floor(tempi.length/2)]||112));
  // Prefer the five-note collection with the most pitches in common.
  /** @type {Partial<Record<string,number[]>>} */
  const notesOf=B.MODES;
  const modes=genres.map(g=>notesOf[g.mode]||[]);
  /** @type {Partial<Record<string,string>>} */
  const said=B.SCALE_NAME;
  const candidates=Object.entries(B.MODES).filter(([,notes])=>notes.length===5&&notes[0]===0)
    .map(([name,notes])=>({name,notes,score:modes.reduce((sum,m)=>sum+notes.filter(n=>m.includes(n)).length,0)}));
  const best=candidates.sort((a,b)=>b.score-a.score)[0];
  if(!best)throw Error('Missing pentatonic scales');
  const scale=best.notes;
  /** @param {number} d */
  const pitch=d=>48+12*Math.floor(d/5)+(scale[(d%5+5)%5]||0);
  return {pitch,bpm,scale:said[best.name]||scale.join(' ')};
}
/** @param {PlayVoice} v @param {number} seed @param {(degree:number)=>number} pitch */
function phrase(v,seed,pitch){
  const B=bank(),p=M.newPattern(v.name,period);
  const examples=v.examples;
  /** @type {BandNote[][]} */
  let bars=[];
  let beats=16;
  for(let i=0;i<examples.length&&!bars.length;i++){
    const genre=examples[(seed+i)%examples.length];if(!genre)continue;
    const song=B.build(null,{genre,seed:88+seed,bars:8});
    const t=song.band.members[v.part];
    if(t==null||t<0)continue;
    beats=B.pulse(song.band.meter||'44').steps;
    bars=B.flatten(song,t).filter(b=>b?.length).slice(0,4);
    if(bars.length)v.source=genre;
  }
  for(let bar=0;bar<4;bar++){
    const at=bar*16,root=[0,-2,1,-1][(bar+seed)%4]||0;
    const row=bars[bar%bars.length]||[];
    const first=row[0]?.n??0;
    const seen=new Set();
    /** @param {number} s @param {number} n @param {number} l @param {number} velocity */
    function add(s,n,l,velocity){
      const key=s+'/'+n;if(seen.has(key))return;
      seen.add(key);
      p.notes.push(M.note({s:at+s,n,l:Math.min(16-s,l),v:Math.round(velocity)}));
    }
    if(!v.part){
      add(0,0,1,105);
      for(let k=2;k<16;k+=4)add(k,3,1,54);
    }
    const onsets=new Set();
    for(const note of row){
      const s=Math.min(15,Math.round(note.s*16/beats));
      if(!v.part){
        if(note.n<8)add(s,note.n,1,note.v);
        continue;
      }
      if(onsets.has(s)||onsets.size>=6)continue;
      onsets.add(s);
      const delta=Math.round(clamp((note.n-first)/12)*5);
      const d=([0,-5,0,5,3,8][v.role]||0)+root+delta;
      const l=Math.max(1,Math.round(note.l*16/beats)),vel=32+note.v*(v.part===1 ? .63 : .45);
      add(s,pitch(d),l,vel);
      if(v.role===2)add(s,pitch(d+3),l,vel*.8);
    }
    // A community can have a distinctive patch but no written solo.
    if(v.part&&!onsets.size)add(0,pitch(root+(v.part-2)*5),6,84);
  }
  p.notes.sort((a,b)=>a.s-b.s||a.n-b.n);
  return p;
}
/** @param {PlayVoice[]} voices @param {number} seed */
function score(voices,seed){
  const song=M.initSong(voices.length),{kits,patches}=bank().presets();
  const {pitch,scale,bpm}=commonGround(voices,seed);
  song.name=msg('pg-title');song.bpm=bpm;song.key=0;song.scale=scale;song.master=78;
  song.sections=[{scene:'s1',bars:256}];
  for(const [i,tr] of song.tracks.entries()){
    const v=voices[i];if(!v)continue;
    tr.name=v.name.length>16?v.name.slice(0,15)+'…':v.name;tr.follow='OFF';
    if(v.part){
      const patch=patches.find(p=>p.name===v.sound);
      if(!patch)throw Error(v.sound);
      tr.patch=structuredClone(patch.patch);
    }else{
      const kit=kits.find(k=>k.name===v.sound);
      if(!kit)throw Error(v.sound);
      tr.mode=3;tr.kit=structuredClone(kit.kit);
    }
    tr.patterns=[phrase(v,seed,pitch)];
  }
  return {base:song,pitch};
}
// Each span owns editable patterns and automation. Preserve the phase at
// Record, including a recording begun in the middle of the backing phrase.
/** @param {Song} base @param {PlayTake} take */
function arrange(base,take){
  const out=structuredClone(base);
  out.id=M.newId();out.scenes=[];out.sections=[];
  for(const tr of out.tracks)tr.patterns=[];
  const length=16*Math.ceil(take.length/16);
  let f=0;
  for(let start=0;start<length;start+=period){
    const k=out.scenes.length,len=Math.min(period,length-start),id='s'+(k+1);
    const title=msg('pg-part',{n:k+1});
    out.scenes.push({id,name:title,color:M.COLORS[k%8]||'GREEN',pats:out.tracks.map(()=>k),prog:'p1'});
    out.sections.push({scene:id,bars:len/16});
    const strips=out.tracks.map((tr,t)=>{
      const p=M.newPattern(title,len),src=base.tracks[t]?.patterns[0];
      for(const note of src?.notes||[]){
        const s=(note.s-take.phase%period+period)%period;
        if(s<len)p.notes.push({...note,s,l:Math.min(note.l||1,len-s)});
      }
      for(const hit of take.hits){
        const s=hit.step-start;
        if(hit.t!==t||s<0||s>=len)continue;
        const same=p.notes.find(n=>n.s===s&&n.n===hit.n);
        if(same)same.v=Math.max(same.v??0,hit.v);
        else p.notes.push(M.note({s,n:hit.n,v:hit.v,l:1}));
      }
      p.notes.sort((a,b)=>a.s-b.s||a.n-b.n);
      /** @type {number[]} */
      const level=[];
      /** @type {number[]} */
      const pan=[];
      p.lanes=[{dst:'LEVEL',vals:level},{dst:'PAN',vals:pan}];tr.patterns.push(p);
      return {level,pan};
    });
    for(let s=0;s<len;s++){
      while((take.frames[f+1]?.step??Infinity)<=start+s)f++;
      take.frames[f]?.mix.forEach((m,t)=>{
        strips[t]?.level.push(Math.round(m.level*127/100));
        strips[t]?.pan.push(Math.round((m.pan+100)*127/200));
      });
    }
  }
  return out;
}
/** @param {()=>number} [clock] @returns {PlaygroundSession} */
function create(clock=()=>M.heardSteps?.()??M.transport?.posSteps??0){
  C.get('design.genre.open');
  A.playground?.dispose();
  let seed=0;
  const voices=ensemble(seed);
  let {base,pitch}=score(voices,seed);
  const initial=()=>voices.map((_,i)=>{
    const angle=(i/voices.length)*Math.PI*2-Math.PI/2,r=[.66,.48,.64,.73,.82,.85][i]||.5;
    return {x:Math.cos(angle)*r,y:Math.sin(angle)*r};
  });
  const points=initial();
  /** @type {PlayTake|null} */
  let take=null;
  let writing=false,review=false,owned='',last=0,elapsed=0;
  /** @type {PlayPoint[][]} */
  const history=[];
  /** @type {Map<string,ReturnType<typeof setTimeout>>} */
  const notes=new Map();
  const playing=()=>!!owned&&owned===M.song.id&&!!A.designGenreHearing();
  // A close pair trades a short answer exactly one bar later. Clock reads
  // can skip steps when a tab sleeps. Never dump a backlog of live notes.
  /** @type {PlayHit[]} */
  const answers=[];
  function tick(){
    if(!playing()){writing=false;review=false;answers.length=0;return;}
    const now=Math.floor(clock());
    if(writing&&take){
      // The web bridge may still report the previous song's stopped
      // position for one frame after Play locates the preview at its start.
      if(now<last&&elapsed===0)take.phase=now;
      if(now>=last)elapsed+=now-last;
      last=now;
      take.length=Math.min(limit,Math.max(take.length,elapsed));
      if(elapsed>=limit)writing=false;
    }
    while(answers[0]&&answers[0].step<=now){
      const a=answers.shift();
      if(a&&a.step===now)sound(a.t,a.n,a.v);
    }
  }
  function clearNotes(){
    answers.length=0;
    for(const [key,id] of notes){
      clearTimeout(id);
      const [t,n]=key.split('/');
      if(playing())M.liveNoteOff?.(Number(t),Number(n));
    }
    notes.clear();
    struck.fill(-1);
  }
  function stop(){
    tick();writing=false;
    clearNotes();
    if(playing())C.exec('design.genre.hearStop');
    owned='';review=false;
  }
  function play(replace=false){
    if(playing()&&!review&&!replace)return;
    if(review)stop();
    balance(points).forEach((m,t)=>Object.assign(base.tracks[t]||{},m));
    A.playgroundHear(base,false);
    owned=String(M.song.id);last=Math.floor(clock());review=false;
  }
  function move(){
    const mix=balance(points);
    const ops=mix.flatMap((m,t)=>Object.entries(m).flatMap(([key,value])=>
      Reflect.get(M.song.tracks[t]||{},key)===value?[]:[W.S88Ops.set(['tracks',t,key],value)]));
    if(ops.length)A.editBy(ops,msg('pg-title'),null,{history:false});
    tick();
    if(writing&&take){
      if(take.frames.at(-1)?.step===elapsed)take.frames.pop();
      take.length=Math.max(take.length,elapsed+1);
      take.frames.push({step:elapsed,mix,points:structuredClone(points)});
    }
  }
  const struck=voices.map(()=>-1);
  /** @param {number} i @param {number} n @param {number} v */
  function sound(i,n,v){
    const key=i+'/'+n,was=notes.get(key);
    if(was)clearTimeout(was);
    M.liveNoteOn?.(i,n,v);
    notes.set(key,setTimeout(()=>{if(playing())M.liveNoteOff?.(i,n);notes.delete(key);},15000/base.bpm));
    if(writing&&take){
      take.length=Math.max(take.length,elapsed+1);
      // Live keys start at MIDI 36. Pattern notes address pads from zero.
      take.hits.push({step:elapsed,t:i,n:i===0?n-36:n,v});
    }
  }
  /** @param {number} i @param {PlayPoint} p */
  const keyAt=(i,p)=>i===0?36+Math.round((p.x+1)*2):pitch(([0,0,5,10,5,10][i]||0)+Math.round((1-p.y)*2));
  /** @type {PlaygroundSession['tug']} */
  function tug(i,x,y,begin){
    const p=points[i];if(!p)return;
    if(begin){
      history.push(structuredClone(points));if(history.length>64)history.shift();
    }
    const radius=Math.max(1,Math.hypot(x,y));
    p.x=x/radius;p.y=y/radius;
    play();move();
    const now=Math.floor(clock());
    if(!begin&&struck[i]===now)return;
    struck[i]=now;sound(i,keyAt(i,p),104);
    for(const [j,q] of points.entries()){
      if(j===i||Math.hypot(q.x-p.x,q.y-p.y)>=.24)continue;
      if(!answers.some(a=>a.step===now+16&&a.t===j))
        answers.push({step:now+16,t:j,n:keyAt(j,p),v:94});
    }
  }
  /** @param {string} id */
  function can(id){
    tick();
    switch(id){
      case 'tug':return !review||!playing();
      case 'play':return !playing();
      case 'stop':return playing();
      case 'record':return !writing;
      case 'finish':return writing;
      case 'undo':return !!history.length&&!review;
      case 'again':return !writing;
      case 'listen':case 'keep':return !!take&&!writing;
      default:return false;
    }
  }
  /** @param {string} id */
  function action(id){
    if(!can(id))return;
    if(id==='stop'||id==='finish'){stop();return;}
    if(id==='again'){
      const next=ensemble(++seed);
      ({base,pitch}=score(next,seed));voices.splice(0,voices.length,...next);points.splice(0,points.length,...initial());
      history.length=0;clearNotes();play(true);return;
    }
    if(id==='undo'){const prev=history.pop();if(prev){points.splice(0,points.length,...prev);play();move();}return;}
    if((id==='keep'||id==='listen')&&take){
      const song=arrange(recordedBase,take);
      stop();A.playgroundHear(song,id==='keep');
      if(id==='listen'){owned=String(M.song.id);review=true;}
      return;
    }
    play();
    if(id==='record'){
      last=Math.floor(clock());elapsed=0;writing=true;recordedBase=structuredClone(base);recordedVoices=voices.slice();
      take={phase:last,length:1,frames:[{step:0,mix:balance(points),points:structuredClone(points)}],hits:[]};
    }
  }
  let recordedBase=base,recordedVoices=voices.slice();
  /** @param {{x:number,y:number}|undefined} at @returns {StudioField[]} */
  const pulled=at=>[
    {name:'x',label:'x',kind:'number',min:-1,max:1,value:at?.x??0,required:true},
    {name:'y',label:'y',kind:'number',min:-1,max:1,value:at?.y??0,required:true},
    {name:'begin',label:'begin',kind:'boolean',value:false},
  ];
  /** @returns {StudioMapPlacement[]} */
  function project(){
    const buttons=['play','stop','undo','again',writing?'finish':'record','listen','keep'];
    return [
      ...(review?recordedVoices:voices).map((voice,i)=>({key:'tug-'+i,command:'playground.tug',group:'playground',label:voice.name,
        bind:{i},meta:{...voice},fields:pulled(points[i])})),
      ...buttons.map(id=>({key:id,command:'playground.'+id,group:'playground',label:msg('pg-'+id)}))
    ];
  }
  const compiled=W.S88CommandGraph.compileMap(C.surface,{project});
  // Use the same confirmation boundary as Genre Studio's Compile to Arrange.
  /** @type {PlaygroundSession['map']} */
  const map={...compiled,run(key,values,how){
    if(key!=='keep')return compiled.run(key,values,how);
    if(!how?.confirmed||!can(key))return {ok:false,why:msg('pg-replace')};
    const before=M.song;
    C.exec('playground.keep',{},{confirmed:true});
    return M.song===before||playing()?{ok:false,why:msg('pg-replace')}:{ok:true};
  }};
  const session={map,points,get voices(){return review?recordedVoices:voices;},frames:()=>take?.frames||[],can,playing,tug,action,recording:()=>{tick();return writing;},replaying:()=>review&&playing(),
    length:()=>{tick();return take?.length||0;},
    dispose(){stop();if(A.playground===session)delete A.playground;}};
  A.playground=session;
  return session;
}
A.playgroundMixer=create;
})(window);
