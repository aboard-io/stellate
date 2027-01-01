// The same performance runs in a room and in the page-free command map.
// Only the room knows about pointer events. The song clock owns all timing.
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
  const G=W.S88GenreStudio,net=G.network?.(),groups=G.tendencies?.()||[],B=bank(),{kits,patches}=B.presets();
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
  const modes=genres.map(g=>B.MODES[/** @type {BandModeName} */ (g.mode)]||[]);
  const candidates=Object.entries(B.MODES).filter(([,notes])=>notes.length===5&&notes[0]===0)
    .map(([name,notes])=>({name,notes,score:modes.reduce((sum,m)=>sum+notes.filter(n=>m.includes(n)).length,0)}));
  const best=candidates.sort((a,b)=>b.score-a.score)[0];
  if(!best)throw Error('Missing pentatonic scales');
  const scale=best.notes;
  /** @param {number} d */
  const pitch=d=>48+12*Math.floor(d/5)+(scale[(d%5+5)%5]||0);
  return {pitch,bpm,scale:B.SCALE_NAME[/** @type {BandModeName} */ (best.name)]||scale.join(' ')};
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
      const level=/** @type {number[]} */ ([]),pan=/** @type {number[]} */ ([]);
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
    if(ops.length)W.S88Doc.dispatch(ops,{history:false,label:msg('pg-title')});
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
  /** @returns {StudioMapPlacement[]} */
  function project(){
    const buttons=['play','stop','undo','again',writing?'finish':'record','listen','keep'];
    return [
      ...(review?recordedVoices:voices).map((voice,i)=>({key:'tug-'+i,command:'playground.tug',group:'playground',label:voice.name,
        bind:{i},meta:{...voice},fields:/** @type {StudioField[]} */ ([
          {name:'x',label:'x',kind:'number',min:-1,max:1,value:points[i]?.x??0,required:true},
          {name:'y',label:'y',kind:'number',min:-1,max:1,value:points[i]?.y??0,required:true},
          {name:'begin',label:'begin',kind:'boolean',value:false}
        ])})),
      ...buttons.map(id=>({key:id,command:id==='keep'?'playground.keep':'playground.action',bind:id==='keep'?{}:{id},group:'playground',label:msg('pg-'+id)}))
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
// Shape is playable area. Colour follows the same voice through the strip.
const colors=['#ffb86c','#77dfc5','#a9adff','#ff8d9b','#f5df79','#82cbff'];
/** @type {(()=>void)|undefined} */
let close;
let generation=0;
function unmount(){generation++;close?.();close=undefined;}
/** @type {Window['S88Playground']['mount']} */
async function mount(container,host,back){
  unmount();
  const token=generation,P=W.S88Plain,h=P.h;
  C.get('band.newSong');C.get('design.genre.open');
  const B=bank();await B.ready;
  await Promise.all(['genres','kits','patches'].map(k=>W.S88Drawers.ready(k)));
  if(generation!==token)return;
  const live=create(),map=live.map;
  const canvas=h('canvas',{'aria-hidden':'true'}),trace=h('canvas',{'aria-hidden':'true'});
  const field=h('div',{class:'pg-field'},canvas);
  const status=h('output',{class:'pg-status',role:'status'});
  const info=h('div',{class:'pg-info'},msg('pg-how'));
  const title=h('strong',{},msg('pg-start'));
  const top=h('header',{},back&&P.action(msg('pg-back'),{onclick:()=>{unmount();back();}},{symbol:'left'}),title);
  const footer=h('footer',{},h('div',{class:'pg-trace'},trace,status));
  const root=h('section',{class:'pg pl'},top,field,info,footer);
  container.replaceChildren(root);
  const items=map.read();
  /** @param {string} key @param {StudioJson} [values] */
  function run(key,values){
    if(key==='keep'&&!W.confirm(msg('pg-replace')))return;
    if(key==='record'&&live.length()&&!W.confirm(msg('pg-erase')))return;
    const r=map.run(key,values,{confirmed:key==='keep'});
    /** @param {StudioRan} result */
    function done(result){
      if(!result.ok)info.textContent=result.why;
      else if(key==='keep')host?.openArrange?.();
      else if(['again','undo','listen','stop','finish'].includes(key)){
        lastTouch=-1;info.textContent=msg('pg-how');
      }
    }
    if('then' in r)void r.then(done);else done(r);
  }
  const buttons=new Map();
  for(const id of ['play','stop','undo','again','record','finish','listen','keep']){
    const symbol=({play:'play',stop:'stop',undo:'undo',again:'dice',finish:'stop',listen:'play',keep:'right'})[id];
    const b=P.action(msg('pg-'+id),{onclick:()=>run(id)},{...symbol&&{symbol},...id==='keep'&&{variant:'primary'}});
    b.dataset.pg=id;buttons.set(id,b);
    (id==='listen'||id==='keep'?footer:top).append(b);
  }
  const size=()=>{const w=field.clientWidth,h=field.clientHeight;
    return {w,h,rx:Math.max(1,w/2-(w<580?50:70)),ry:Math.max(1,h/2-(w<580?56:76))};};
  let lastTouch=-1;
  /** @param {number} i @param {number} x @param {number} y @param {boolean} begin */
  function move(i,x,y,begin){
    if(!live.can('tug'))return;
    run('tug-'+i,{x:clamp(x),y:clamp(y),begin});
    const v=live.voices[i];
    if(v&&begin){
      lastTouch=i;
      info.textContent=[v.name,v.source,v.traits.filter(t=>t!==v.name).join(' · ')].filter(Boolean).join('   —   ');
    }
  }
  const handles=live.voices.map((voice,i)=>{
    const text=h('b',{}),source=h('small',{}),b=h('button',{class:'pg-node',type:'button','data-pg':'tug-'+i,
      title:msg('pg-key'),'aria-label':items.find(p=>p.key==='tug-'+i)?.label||voice.name},h('span',{},text,source));
    b.style.setProperty('--pg-ink',colors[i]||'white');
    field.append(b);
    b.addEventListener('pointerdown',e=>{
      const p=live.points[i];if(!p||e.button>0||!live.can('tug'))return;
      const {rx,ry}=size(),{x,y}=p;
      const grab=e.pointerId;
      b.setPointerCapture(grab);
      b.classList.add('pg-held');b.style.zIndex='3';
      move(i,x,y,true);
      /** @param {PointerEvent} q */
      function slide(q){
        if(q.pointerId===grab)move(i,x+(q.clientX-e.clientX)/rx,y+(q.clientY-e.clientY)/ry,false);
      }
      /** @param {PointerEvent} q */
      function release(q){
        if(q.pointerId!==grab)return;
        b.classList.remove('pg-held');b.style.zIndex='';
        b.removeEventListener('pointermove',slide);
        b.removeEventListener('lostpointercapture',release);
      }
      b.addEventListener('pointermove',slide);b.addEventListener('lostpointercapture',release);
    });
    b.addEventListener('keydown',e=>{
      const p=live.points[i];if(!p)return;
      const d=e.shiftKey ? .24 : .08;
      const dx=e.key==='ArrowLeft'?-d:e.key==='ArrowRight'?d:0,dy=e.key==='ArrowUp'?-d:e.key==='ArrowDown'?d:0;
      if(!dx&&!dy)return;
      e.preventDefault();e.stopPropagation();move(i,p.x+dx,p.y+dy,!e.repeat);
    });
    b.addEventListener('click',e=>{
      const p=live.points[i];if(e.detail===0&&p)move(i,p.x,p.y,true);
    });
    return {b,text,source};
  });
  /** @param {HTMLCanvasElement} el */
  function paint(el){
    const w=el.clientWidth,h=el.clientHeight,dpr=Math.min(2,W.devicePixelRatio||1);
    if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){
      el.width=Math.round(w*dpr);el.height=Math.round(h*dpr);
    }
    const ctx=el.getContext('2d');
    if(!ctx)throw Error('Missing canvas');
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    return ctx;
  }
  const reduced=W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf=0,stamp='',oldTrace='',idle='';
  function draw(){
    raf=requestAnimationFrame(draw);
    const recording=live.recording(),playing=live.playing(),listening=live.replaying(),length=live.length();
    const time=playing?(M.heardSteps?.()??M.transport?.posSteps??0):0;
    const phase=reduced?0:time/4;
    const now=[recording,playing,listening,length>0,live.can('undo'),live.voices.map(v=>v.sound+v.source),
      Math.ceil(length/16),Math.floor(time/16)].join('/');
    if(stamp!==now){
      stamp=now;
      for(const [id,b] of buttons){
        b.hidden=(id==='play'&&playing)||(id==='stop'&&(!playing||recording))||(id==='record'&&recording)||
          (id==='finish'&&!recording)||(id==='listen'&&listening);
        b.disabled=!live.can(id);
      }
      title.textContent=playing?msg('pg-bar',{n:1+Math.floor(time/16)}):msg('pg-start');
      status.textContent=(recording?msg('pg-recording'):listening?msg('pg-listening'):length?msg('pg-recorded'):msg('pg-ready'))+
        (length?'  ·  '+msg('pg-bar',{n:Math.ceil(length/16)}):'');
      handles.forEach(({b,text,source},i)=>{
        const v=live.voices[i];if(!v)return;
        text.textContent=v.name;source.textContent=v.source||'';b.setAttribute('aria-label',v.name);b.toggleAttribute('disabled',listening);
      });
    }
    const {w,h,rx,ry}=size();
    const idleKey=[now,w,h,trace.clientWidth,trace.clientHeight,W.devicePixelRatio].join('/');
    if(!playing&&idle===idleKey)return;
    idle=playing?'':idleKey;
    const ctx=paint(/** @type {HTMLCanvasElement} */ (canvas));
    ctx.translate(w/2,h/2);
    for(const r of [.25,.5,.75,1]){
      ctx.beginPath();ctx.ellipse(0,0,rx*r,ry*r,0,0,2*Math.PI);
      ctx.strokeStyle='#d4ffff26';ctx.setLineDash([2,5]);ctx.stroke();
    }
    ctx.setLineDash([]);
    const pulse=playing&&!reduced?1-phase%1:0;
    ctx.fillStyle='#d4fff482';ctx.beginPath();ctx.arc(0,0,3+pulse*3,0,Math.PI*2);ctx.fill();
    const frames=live.frames();
    let frame;
    if(listening)for(let i=frames.length-1;i>=0;i--){
      const f=frames[i];if(f&&f.step<=time){frame=f;break;}
    }
    const locations=frame?frame.points:live.points;
    // Keep both members of a duet reachable, even at identical coordinates.
    // The fine stem points back to each exact mix position.
    const handlesAt=locations.map(p=>({x:p.x*rx,y:p.y*ry}));
    const spacing=w<580?54:82;
    for(let pass=0;pass<6;pass++){
      for(const [i,a] of handlesAt.entries())for(let j=0;j<i;j++){
        const b=handlesAt[j];if(!b)continue;
        const dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
        if(d>=spacing)continue;
        const push=(spacing-d)/2,ux=d?dx/d:1,uy=d?dy/d:0;
        a.x+=ux*push;a.y+=uy*push;b.x-=ux*push;b.y-=uy*push;
      }
    }
    for(const [i,p] of locations.entries()){
      const pos=handlesAt[i],c=colors[i]||'#ffffff',node=handles[i];if(!node||!pos)continue;
      const x=clamp(pos.x/rx)*rx,y=clamp(pos.y/ry)*ry;
      node.source.hidden=locations.some((q,j)=>j!==i&&Math.abs(q.x-p.x)*rx<125&&Math.abs(q.y-p.y)*ry<115);
      if(Math.hypot(x-p.x*rx,y-p.y*ry)>1){
        ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(p.x*rx,p.y*ry);ctx.lineTo(x,y);ctx.stroke();
      }
      node.b.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
      ctx.strokeStyle=c+'55';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(x,y);ctx.stroke();
      for(let j=0;j<i;j++){
        const q=locations[j];if(!q||Math.hypot(p.x-q.x,p.y-q.y)>=.24)continue;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(handlesAt[j]?.x??0,handlesAt[j]?.y??0);ctx.lineWidth=3;ctx.strokeStyle=c;ctx.stroke();ctx.lineWidth=1;
      }
      const tr=playing&&M.song.tracks[i],step=Math.floor(time);
      const hit=tr&&tr.patterns[listening?Math.floor(step/period):0]?.notes.some(n=>n.s===step%period);
      const r=(w<580?18:26)+(1-distance(p))*6+(!reduced&&hit?5:0);
      ctx.save();ctx.translate(x,y);
      const glow=ctx.createRadialGradient(0,0,2,0,0,r*2.6);
      glow.addColorStop(0,c+(!reduced&&hit?'8c':lastTouch===i?'59':'36'));glow.addColorStop(1,c+'00');ctx.fillStyle=glow;
      ctx.fillRect(-r*3,-r*3,6*r,6*r);
      ctx.strokeStyle=c+'99';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();
      for(let k=0;k<18;k++){
        const a=(k/18+phase*.014*(i%2?1:-1))*Math.PI*2;
        const d=r*(.62+.48*Math.sin(a*(i+2)+i+phase*.26));
        ctx.beginPath();ctx.arc(Math.cos(a)*d,Math.sin(a)*d,k%3?2:3.5,0,Math.PI*2);
        ctx.fillStyle=c+(k%3?'aa':'ff');ctx.fill();
      }
      ctx.restore();
    }
    const key=[frames.length,length,trace.clientWidth,trace.clientHeight,recording?time:0,listening?time:0].join('/');
    if(oldTrace===key)return;oldTrace=key;
    const pen=paint(/** @type {HTMLCanvasElement} */ (trace)),tw=trace.clientWidth,th=trace.clientHeight;
    const end=Math.max(64,Math.ceil(length/64)*64);
    frames.forEach((f,k)=>{
      const x=f.step*tw/end,width=((frames[k+1]?.step??length)-f.step)*tw/end;
      for(const [i,m] of f.mix.entries()){
        pen.globalAlpha=m.level/85;pen.fillStyle=colors[i]||'#fff';
        pen.fillRect(x,i*th/6,width+.25,th/6-1);
      }
    });
    if(listening||recording){pen.globalAlpha=1;pen.fillStyle='white';pen.fillRect((recording?length:time)*tw/end,0,2,th);}
  }
  close=()=>{cancelAnimationFrame(raf);live.dispose();container.replaceChildren();};
  draw();
}
W.S88Playground={create,stop:unmount,mount};
})(window);
