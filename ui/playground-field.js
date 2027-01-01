// Genre territory belongs to a part. The map, the sound engine and Arrange
// all read the same assignments. Only the last section of this file draws.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
const {S88:M,S88App:A,S88C:C}=W,msg=W.S88L10n.t;
/** @type {FieldRole[]} */
const roles=['drums','bass','harmony','melody','voice','production'];
const cycle=8,limit=64;
/** @param {FieldRole} r */
const label=r=>msg('pg-'+r);
const network=()=>{const net=W.S88GenreStudio.network?.();if(!net)throw Error('Missing genre network');return net;};
const bank=()=>{if(!M.band)throw Error('Missing composer');return M.band;};
/** @param {number} n @param {number} lo @param {number} hi */
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
/** @param {number} n */
const pc=n=>((n%12)+12)%12;

// Use a stable order for tied choices, even when the pointer crosses
// the bisector or a pair is approached from the opposite side.
/** @param {FieldBlend} pair */
function ordered({from,to,amount}){
  return from<to?{from,to,amount}:{from:to,to:from,amount:100-amount};
}
/** @param {FieldBlend} pair */
function dominant(pair){
  const {from,to,amount}=ordered(pair);
  return amount>50?to:from;
}
/** @param {number} a @param {number} b @param {number} t */
const mix=(a,b,t)=>Math.round(a+(b-a)*t);
/** @param {FieldBlend} pair */
const describe=({from,to,amount})=>from+' '+(100-amount)+'% · '+to+' '+amount+'%';

function conductor(){
  const B=bank(),presets=B.presets();
  // Limit resident scores. Extracted bars and patches cost far less than
  // retaining the whole catalogue of arrangements while crossing the field.
  /** @type {Map<string,BandBuiltSong>} */
  const scores=new Map();
  /** @param {string} genre */
  function score(genre){
    const old=scores.get(genre);if(old)return old;
    const song=B.build(null,{genre,seed:88});
    if(scores.size>=12)scores.delete(String(scores.keys().next().value));
    scores.set(genre,song);
    return song;
  }
  /** @type {Map<string,FieldPart>} */
  const parts=new Map();
  /** @param {FieldSeat} seat @returns {FieldPart} */
  function part({genre,role,copy}){
    const key=role+'/'+genre+(copy?'/2':''),cached=parts.get(key);if(cached)return cached;
    const song=score(genre),drum=role==='drums',singer=role==='voice';
    const chair=drum?0:role==='bass'?1:role==='harmony'?2:3;
    // A lead can itself be a singer. Find the actual instrumentalist among
    // the additional players before borrowing another player's contour.
    const ranked=song.tracks.map((tr,i)=>{
      const vocal=B.singsWords(tr.patch?.name||'')||tr.role==='VOICE';
      const rank=(i===song.band.members[chair]?8:0)+(singer&&vocal?16:0)+
        (role==='melody'&&tr.role==='LEAD'?12:0)+(!singer&&vocal?-15:0);
      return {tr,i,rank,vocal};
    }).filter(({tr})=>(tr.mode===3)===drum).sort((a,b)=>b.rank-a.rank);
    if(copy&&ranked.length>1)ranked.push(/** @type {typeof ranked[number]} */ (ranked.shift()));
    let pick=ranked[0];
    /** @type {BandNote[][]} */
    let rows=[];
    for(const candidate of ranked){
      const bars=B.flatten(song,candidate.i).filter(b=>b?.some(n=>n.v>0));
      if(!bars.length)continue;
      pick=candidate;rows=bars.slice(0,cycle);break;
    }
    const steps=B.pulse(song.band.meter||'44').steps;
    let tr=pick?.tr,patch=tr?.patch,kit=tr?.kit;
    if(singer){
      // One sung vowel. Keep the source's own vocal rhythm and inflections.
      patch=presets.patches.find(p=>p.name==='Soprano, sung')?.patch;
    }else if(!drum&&(!patch||pick?.vocal)){
      patch=presets.patches.find(p=>p.name==='Violin, model')?.patch;
    }
    if(drum&&!kit){
      // Even an unaccompanied genre has phrasing. Let its attacks play
      // percussion in place of inventing a stock beat.
      kit=presets.kits.find(p=>p.name==='Room kit, model')?.kit;
      patch=kit?.[0];
      const from=song.tracks.findIndex(t=>t.patterns.some(p=>p.notes.length));
      if(from>=0)rows=B.flatten(song,from).filter(b=>b?.length).slice(0,cycle)
        .map(b=>b.map(n=>({...n,n:n.s===0?0:n.v>85?1:3})));
    }
    if(!patch||!rows.length)throw Error(msg('pg-no-part',{name:genre}));
    const level=drum?95:role==='bass'?80:singer?36:role==='melody'?60:29;
    const part={role,source:genre,name:drum?tr?.sound?.replace(/^KIT:/,'')||tr?.name||'Kit':patch.name||label(role),patch,
      kit:kit||null,rows,steps,key:song.key,sourceTempo:song.bpm,
      level:Math.round(.91*level+.09*(tr?.level||level)),pan:role==='melody'?-14:role==='harmony'?19:0};
    if(parts.size>=96)parts.delete(String(parts.keys().next().value));
    parts.set(key,part);return part;
  }
  /** @param {FieldSeat[]} seats @param {FieldRole} role */
  const source=(seats,role)=>score(seats.find(s=>s.role===role)?.genre||'');
  /** @param {FieldSeat[]} seats */
  function context(seats){
    const melody=source(seats,'melody'),rhythm=source(seats,'drums'),desk=source(seats,'production');
    const key=melody.key,scale=melody.scale,steps=M.scaleSteps(scale)||[0,7];
    const beat=seats.find(s=>s.role==='drums')?.blend;
    const left=beat?score(beat.from):rhythm,right=beat?score(beat.to):rhythm,t=(beat?.amount||0)/100;
    const bpm=clamp(mix(left.bpm,right.bpm,t),40,240),swing=mix(left.swing,right.swing,t);
    return {key,scale,steps,bpm,swing,rhythm,melody,desk};
  }
  /** @param {FieldPart} part @param {ReturnType<typeof context>} ctx @param {number} bar */
  function notes(part,ctx,bar){
    const {role,source,rows,steps,key}=part;
    const drums=role==='drums',voice=role==='voice',solo=role==='melody'||voice;
    const stretch=solo&&ctx.bpm>part.sourceTempo*1.48?2:1;
    const row=rows[Math.floor(bar/stretch)%rows.length]||[];
    const ratio=16*stretch/steps;
    const used=new Set();
    const home=ctx.key;
    // Keep a melodic gesture intact when it supplies the mode. Otherwise
    // transpose by the shortest interval and land on a compatible degree.
    const shift=pc(home-key+6)-6;
    const allowed=ctx.steps;
    /** @param {number} n */
    function tune(n){
      let target=n+shift;
      if(voice){while(target<60)target+=12;while(target>81)target-=12;}
      if(role==='bass'){while(target<29)target+=12;while(target>50)target-=12;}
      if(role==='melody'&&score(source)===ctx.melody)return target;
      // For bass behind a retuned melody, favour octave and fifth
      // anchors over sustained notes on displaced scale degrees.
      if(role==='bass'&&ctx.melody.tuning&&allowed.includes(7)){
        const offset=pc(target-home);
        return target-offset+(offset<4?0:offset<10?7:12);
      }
      if(!allowed.includes(pc(target-home))){
        for(let j=1;j<=6;j++){
          if(allowed.includes(pc(target-home-j)))return target-j;
          if(allowed.includes(pc(target-home+j)))return target+j;
        }
      }
      return target;
    }
    /** @type {Note[]} */
    const line=[];
    for(const a of row){
      const start=Math.floor(a.s*ratio)-16*(bar%stretch);
      if(start>=16||start<0)continue;
      const n=drums?a.n:tune(a.n);
      const addr=start+'/'+(solo||role==='bass'?'one':n);
      if(used.has(addr))continue;
      used.add(addr);
      const l=drums?1:clamp(Math.round(a.l*ratio),1,16-start);
      const note=M.note({s:start,n:clamp(n,0,127),l,v:clamp(a.v,1,127),o:a.o||0,a:a.a||0,g:a.g||0});
      if(voice)note.w='ah';
      line.push(note);
    }
    line.sort((a,b)=>a.s-b.s);
    if(solo)line.forEach((n,i)=>{n.l=Math.min(n.l||1,(line[i+1]?.s??16)-n.s);});
    return line;
  }
  // Merge in musical time, after transposition and meter conversion. A
  // shared attack keeps its strength. Unique attacks enter as ghost notes.
  // On pitched collisions keep a whole voicing or syllable together, handing
  // more attacks to the second player as its share grows. Stable across takes.
  /** @param {FieldSeat} seat @param {ReturnType<typeof context>} ctx @param {number} bar */
  function phrase(seat,ctx,bar){
    const pair=seat.blend;
    if(!pair||pair.amount===0||pair.amount===100)return notes(part(seat),ctx,bar);
    const {from,to,amount}=ordered(pair),t=amount/100;
    const drum=seat.role==='drums';
    /** @param {string} genre */
    function attacks(genre){
      /** @type {Map<number,Note[]>} */
      const out=new Map();
      for(const n of notes(part({...seat,genre}),ctx,bar)){
        const k=drum?n.s*128+n.n:n.s;
        const group=out.get(k)||[];group.push(n);out.set(k,group);
      }
      return out;
    }
    const a=attacks(from),b=attacks(to);
    /** @type {Note[]} */
    const line=[];
    for(const k of [...new Set([...a.keys(),...b.keys()])].sort((x,y)=>x-y)){
      const left=a.get(k),right=b.get(k);
      if(!left||!right){
        for(const n of left||right||[]){
          const v=Math.round((n.v??100)*(left?1-t:t));
          if(v>=4)line.push({...n,v});
        }
        continue;
      }
      // A low-discrepancy sequence avoids the same decision on every beat.
      const useRight=((bar*16+k)*.61803398875+.25)%1<t;
      const primary=useRight?right:left,secondary=useRight?left:right;
      for(const [i,n] of primary.entries()){
        const m=secondary[i%secondary.length];if(!m)continue;
        const x=useRight?m:n,y=useRight?n:m;
        line.push({...n,v:mix(x.v??100,y.v??100,t),l:mix(x.l??1,y.l??1,t),o:mix(x.o??0,y.o??0,t)});
      }
    }
    if(!drum)for(let i=0;i<line.length;i++){
      const n=line[i];if(!n)continue;
      const next=line.slice(i+1).find(other=>other.s>n.s);
      if(next)n.l=Math.min(n.l||1,next.s-n.s);
    }
    return line;
  }
  // Both live and recorded playback compile the same bar snapshots. Use
  // ordinary sections, editable patterns, native sound changes and tempo.
  /** @param {FieldSpan[]} spans @param {boolean} [loop] @param {number} [tonic] */
  function build(spans,loop=false,tonic){
    const first=spans[0];if(!first)throw Error('Empty journey');
    const ctx=context(first.seats),song=M.initSong(1);
    song.name=msg('pg-title');song.key=tonic??ctx.key;song.scale=ctx.scale;song.bpm=ctx.bpm;
    song.swing=ctx.swing;song.swingDiv=ctx.rhythm.swingDiv||16;
    song.master=79;song.tempo=[];song.scenes=[];song.sections=[];song.buses=[];
    Object.assign(song.mix,structuredClone(ctx.desk.mix||{}));
    const changingDesk=spans.some(x=>x.seats.some(s=>s.role==='production'&&s.blend));
    const oneTone=spans.every(x=>source(x.seats,'melody')===ctx.melody);
    if(oneTone&&ctx.melody.tuning)song.tuning=structuredClone(ctx.melody.tuning);
    /** @type {Map<string,number>} */
    const tracks=new Map(),returns=new Map();
    /** @type {string[][]} */
    const sounds=[];
    const template=song.tracks[0];if(!template)throw Error('Missing track');
    song.tracks=[];
    let elapsed=0,bpm=ctx.bpm;
    for(const [k,span] of spans.entries()){
      const {seats,start,bars}=span,c=context(seats),id='s'+(k+1);
      if(c.bpm!==bpm){if(!song.tempo.length)song.tempo.push({bar:0,bpm});bpm=c.bpm;song.tempo.push({bar:elapsed,bpm});}
      const production=seats.find(s=>s.role==='production');
      const desk=production?.mute?null:c.desk;
      const pair=desk&&production?.blend&&ordered(production.blend);
      const desks=pair?[{name:pair.from,weight:1-pair.amount/100},{name:pair.to,weight:pair.amount/100}]:
        desk&&production?[{name:production.genre,weight:1}]:[];
      const routing=desks.filter(d=>d.weight>0).flatMap(({name,weight})=>(score(name).buses||[]).slice(0,3).map((bus,j)=>{
        const key=name+'/'+j;
        let dest=returns.get(key);
        if(dest==null){
          if(song.buses.length>=16)throw Error(msg('pg-cap'));
          dest=song.buses.length;returns.set(key,dest);song.buses.push(structuredClone(bus));
        }
        return {dest,j,weight,source:score(name)};
      }));
      const pats=song.tracks.map(()=>-1),program=song.tracks.map(()=>-1),vowel=song.tracks.map(()=>'');
      for(const [i,seat] of seats.entries()){
        if(seat.role==='production')continue;
        const v=part(seat),drum=seat.role==='drums';
        const tuning=drum?null:c.melody.tuning||null;
        const channel=[i,seat.role,production?.mute?'dry':production?.genre,JSON.stringify(tuning)].join('/');
        const chair=Math.min(3,roles.indexOf(seat.role));
        const sends=routing.map(({dest,j,weight,source})=>{
          const ref=source.tracks[source.band.members[chair]??-1];
          return {dest,value:Math.round(weight*Math.min(68,ref?.sends?.[j]??(drum?8:25)))};
        });
        let t=tracks.get(channel);
        if(t==null){
          t=song.tracks.length;
          if(t>=32)throw Error(msg('pg-cap'));
          tracks.set(channel,t);sounds.push([seat.genre]);
          const tr=structuredClone(template);
          tr.name=(label(seat.role)+(seat.copy?' 2':'')).slice(0,24);
          tr.mode=drum?3:seat.role==='harmony'?0:1;tr.follow='OFF';tr.color=M.COLORS[i%8]||'GREEN';
          tr.patch=structuredClone(v.patch);tr.kit=structuredClone(v.kit||null);
          tr.pan=seat.copy?34:v.pan;tr.level=seat.copy?Math.round(v.level*.72):v.level;
          tr.patterns=[];tr.sounds=[];tr.sends=[];
          if(!oneTone&&tuning)tr.tuning=structuredClone(tuning);
          const member=desk?.band.members[chair]??-1;
          const ref=desk?.tracks[member];
          // Inherit the desk's dynamics and colour, leaving any sidechain
          // that addresses an unrelated source arrangement behind.
          tr.inserts=structuredClone((ref?.inserts||[]).filter(f=>(f.key??-1)<0&&f.on&&f.mix));
          if(loop||!changingDesk)for(const {dest,value} of sends){
            while(tr.sends.length<=dest)tr.sends.push(0);
            tr.sends[dest]=value;
          }
          song.tracks.push(tr);
        }
        const tr=song.tracks[t],list=sounds[t];if(!tr||!list)continue;
        let slot=list.indexOf(seat.genre);
        if(slot<0){
          if(list.length>=16)throw Error(msg('pg-cap'));
          slot=list.push(seat.genre)-1;
          tr.sounds?.push({name:seat.genre.slice(0,24),patch:structuredClone(v.patch),kit:structuredClone(v.kit||null)});
        }
        program[t]=slot;vowel[t]=seat.role==='voice'?'AH':'';
        const pattern=M.newPattern((seat.blend?describe(seat.blend):seat.genre).slice(0,24),bars*16);
        if(changingDesk&&!loop)pattern.lanes=sends.map(({dest,value})=>({
          dst:'SEND '+String.fromCharCode(65+dest),vals:Array(bars*16).fill(Math.round(value*127/100))
        }));
        if(!seat.mute)for(let j=0;j<bars;j++){
          for(const note of phrase(seat,c,(start+j)%cycle)){
            note.s+=j*16;
            if(!drum)note.n=clamp(note.n+pc(song.key-c.key+6)-6,0,127);
            pattern.notes.push(note);
          }
        }
        pats[t]=tr.patterns.push(pattern)-1;
      }
      song.scenes.push({id,name:msg('pg-part',{n:k+1}),color:M.COLORS[k%8]||'GREEN',pats,prog:'p1'});
      song.sections.push({scene:id,bars:loop?256:bars,pc:program,vowel});
      elapsed+=bars;
    }
    // Channels may be introduced halfway through a take.
    for(const tr of song.tracks)if(!tr.patterns.length)tr.patterns=[M.newPattern('–',16)];
    for(const scene of song.scenes)while(scene.pats.length<song.tracks.length)scene.pats.push(-1);
    return song;
  }
  return {build,part,context};
}

/** @param {()=>number} [clock] @returns {FieldSession} */
function create(clock=()=>M.heardSteps?.()??M.transport?.posSteps??0){
  C.get('design.genre.open');
  A.field?.close();A.playground?.dispose();
  const net=network(),band=conductor();
  const genres=new Map(net.points.map(p=>[p.name,p]));
  const choices=net.points.map(p=>({value:p.name,label:[p.name,p.tradition,p.tone].join(' · ')}));
  /** @type {FieldSession['find']} */
  function find(query,lens='all'){
    const q=words(query),dots=net.field(lens);
    if(!q)return dots;
    const terms=query.toLowerCase().split(/[^\p{Letter}\p{Number}]+/u).map(words).filter(Boolean);
    const rank=(/** @type {FieldPoint} */ p)=>words(p.name)===q?0:words(p.name).startsWith(q)?1:2;
    return dots.filter(p=>{
      const fields=[p.name,p.tradition,p.tag,p.tone,p.tuning];
      if(fields.some(t=>words(t).includes(q)))return true;
      // Match a longer adjective against its root and allow terms to span fields.
      const tokens=fields.join(' ').split(/[^\p{Letter}\p{Number}]+/u).map(words);
      return terms.every(t=>tokens.some(k=>k.startsWith(t)||k.length>=4&&t.startsWith(k)));
    }).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));
  }
  const first=net.points[net.groups[0]?.[0]??0],initial=first?.name||'';
  // Show a few distinct destinations right away, all in the same mode.
  const starts=[initial];
  for(const p of net.field('all')){
    if(p.tone!==first?.tone||p.meter!==first.meter||starts.length>=roles.length)continue;
    if(starts.every(name=>{const a=genres.get(name);return a&&Math.hypot(p.x-a.x,p.y-a.y)>.22;}))starts.push(p.name);
  }
  /** @type {FieldSeat[]} */
  const seats=roles.map((role,i)=>({role,genre:starts[i]||initial,pin:false,mute:role==='voice',linked:false}));
  /** @type {FieldSeat[][]} */
  const undo=[];
  /** @type {FieldFrame[]} */
  let frames=[];
  /** @type {{i:number;at:number;names:string[]}|null} */
  let path=null;
  let owned='',writing=false,review=false,start=0,length=0,message='',phase=0;
  const playing=()=>!!owned&&M.song.id===owned&&!!A.designGenreHearing();
  const bar=()=>Math.max(0,Math.floor(clock()/16));
  function view(){
    if(review){
      const at=bar();
      for(let i=frames.length-1;i>=0;i--){const f=frames[i];if(f&&f.bar<=at)return f.seats;}
    }
    return seats;
  }
  /** @param {FieldSeat[]} next */
  function play(next){
    const tonic=writing&&frames[0]?band.context(frames[0].seats).key:undefined;
    const song=band.build([{start:0,bars:cycle,seats:next}],true,tonic);
    A.playgroundHear(song,false);owned=String(M.song.id);review=false;
  }
  function stop(){
    if(playing())C.exec('design.genre.hearStop');
    owned='';writing=false;review=false;path=null;
  }
  /** @param {number} total @param {FieldFrame[]} take */
  function recorded(total,take){
    const spans=take.flatMap((f,k)=>{
      const bars=Math.min(total,take[k+1]?.bar??total)-f.bar;
      return bars>0?[{start:phase+f.bar,bars,seats:f.seats}]:[];
    });
    // Work in short, independently editable patterns even if no one moved.
    return band.build(spans.flatMap(s=>Array.from({length:Math.ceil(s.bars/4)},(_,i)=>({
      start:s.start+i*4,bars:Math.min(4,s.bars-i*4),seats:s.seats
    }))));
  }
  /** @param {FieldSeat[]} next @param {boolean} [remember] @param {boolean} [sound] */
  function commit(next,remember=true,sound=true){
    const due=Math.max(0,bar()+1-start);
    let take=frames;
    if(writing&&sound&&due<limit){
      take=frames.filter(f=>f.bar<due);
      take.push({bar:due,seats:structuredClone(next)});
      // Reject a move that cannot be saved before affecting playback.
      recorded(due+1,take);
    }
    if(sound)play(next);
    if(remember){undo.push(structuredClone(seats));if(undo.length>96)undo.shift();}
    seats.splice(0,seats.length,...next);frames=take;
  }
  let gesture='',lastGesture='';
  /** @param {number} i @param {string} name @param {boolean} [remember] @param {FieldBlend} [pair] */
  function place(i,name,remember=true,pair){
    const next=structuredClone(seats);
    for(const [j,s] of next.entries()){
      if(!s.pin&&(j===i||i===-1||(next[i]?.linked&&s.linked))){
        s.genre=name;
        if(pair)s.blend=pair;else delete s.blend;
        if(j===i)s.mute=false;
      }
    }
    commit(next,remember);
  }
  /** @type {FieldSession['blend']} */
  function blend(i,pair){
    tick();
    if(!can('place',i,pair.from)||!can('place',i,pair.to)||!Number.isInteger(pair.amount)||pair.amount<0||pair.amount>100)return;
    message='';path=null;
    place(i,dominant(pair),!gesture||gesture!==lastGesture,pair.from===pair.to?undefined:pair);
    lastGesture=gesture;
  }
  function tick(){
    if(!playing()){writing=false;review=false;path=null;return;}
    if(writing){
      length=clamp(Math.ceil(clock()/16-start),0,limit);
      if(length>=limit){writing=false;path=null;message=msg('pg-full');}
    }
    if(path&&bar()>=path.at){
      const {i,names}=path,name=names.shift();
      if(name&&!seats[i]?.pin){
        try{place(i,name,false);}catch{message=msg('pg-failed');path=null;return;}
      }
      if(!names.length)path=null;else path.at=bar()+1;
    }
  }
  /** @type {FieldSession['can']} */
  function can(action,i,value){
    const s=seats[i];
    switch(action){
      case 'play':return !playing();
      case 'stop':return playing();
      case 'record':return !writing&&!review;
      case 'finish':return writing;
      case 'listen':case 'keep':return !writing&&length>0&&!!frames.length;
      case 'undo':return !review&&!!undo.length;
      case 'place':return !review&&(i===-1?seats.some(p=>!p.pin):!!s&&!s.pin)&&genres.has(value);
      case 'route':return !review&&!!s&&!s.pin&&value.split('|').length<=32&&value.split('|').every(n=>genres.has(n));
      case 'clone':return !review&&!!s&&!s.pin&&s.role!=='production'&&!seats.some(p=>p.role===s.role&&p.copy)&&seats.length<10;
      case 'remove':return !review&&!!s?.copy&&!s.pin;
      case 'lasso':return !review&&value.split(',').every(j=>/^\d+$/.test(j)&&!!seats[Number(j)]);
      case 'pin':case 'join':case 'mute':return !!s&&!review;
      default:return false;
    }
  }
  /** @type {FieldSession['edit']} */
  function edit(action,i,value){
    tick();
    if(!can(action,i,value))return;
    lastGesture='';
    message='';
    if(action==='stop'||action==='finish'){
      if(writing)length=Math.max(1,length);
      stop();return;
    }
    if(action==='keep'||action==='listen'){
      const song=recorded(length,frames);stop();
      A.playgroundHear(song,action==='keep');
      if(action==='listen'){owned=String(M.song.id);review=true;}
      return;
    }
    if(action==='play'){play(seats);return;}
    if(action==='record'){
      const running=playing();
      if(!running)play(seats);
      start=running?Math.ceil(clock()/16):0;phase=start%cycle;
      frames=[{bar:0,seats:structuredClone(seats)}];length=0;writing=true;return;
    }
    path=null;
    if(action==='lasso'){
      const indices=new Set(value.split(',').map(Number));
      commit(seats.map((s,j)=>({...s,linked:indices.has(j)})),true,false);
    }else if(action==='route'){
      const names=value.split('|');
      place(i,String(names.shift()));
      if(names.length)path={i,names,at:bar()+1};
    }else if(action==='place')place(i,value);
    else if(action==='undo'){
      const prior=undo.at(-1);if(prior){commit(prior,false);undo.pop();}
    }else{
      const next=structuredClone(seats),seat=next[i];if(!seat)return;
      if(action==='pin')seat.pin=!seat.pin;
      if(action==='join')seat.linked=!seat.linked;
      if(action==='mute')seat.mute=!seat.mute;
      if(action==='clone')next.push({...seat,linked:false,copy:true});
      if(action==='remove')next.splice(i,1);
      commit(next,true,!['pin','join'].includes(action));
    }
  }
  /** @returns {StudioMapPlacement[]} */
  function project(){
    const out=/** @type {StudioMapPlacement[]} */ ([]);
    const seats=view(),ctx=band.context(seats);
    /** @param {string} id @param {number} i @param {string} text */
    const command=(id,i,text)=>out.push({key:i<0?id:id+'-'+i,command:id==='keep'?'playground.keep':'playground.field',
      bind:id==='keep'?{}:{action:id,i},group:'playground',label:text});
    for(let j=0;j<=seats.length;j++){
      const i=j===seats.length?-1:j,s=seats[i];
      const p=s?genres.get(s.genre):undefined;
      const what=s?label(s.role):msg('pg-all');
      const part=s&&s.role!=='production'?band.part(s):null;
      const meta={...s,source:s?.genre||'',group:p?.group??-1,tradition:p?.tradition||'',tone:p?.tone||'',
        instrument:part?.name||ctx.desk.buses?.map(b=>b.name).join(' · ')||'',
        bpm:ctx.bpm,key:ctx.key,scale:ctx.scale,tuning:ctx.melody.tuning?.name||'',nextBar:playing()?bar()+2:1};
      const genre=s?.genre||seats[0]?.genre||initial;
      out.push({key:i<0?'everyone':'place-'+i,command:'playground.place',group:'playground',bind:{i},meta,
        label:s?msg('pg-move',{role:what}):msg('pg-all-roles'),
        fields:[{kind:'choice',name:'genre',label:msg('pg-genre'),required:true,value:genre,choices}]});
      const pair=s?.blend;
      out.push({key:i<0?'blend':'blend-'+i,command:'playground.blend',group:'playground',bind:{i},meta,
        label:msg('pg-blend')+' · '+what,fields:[
          {kind:'choice',name:'from',label:msg('pg-from'),required:true,value:pair?.from||genre,choices},
          {kind:'choice',name:'to',label:msg('pg-to'),required:true,value:pair?.to||genre,choices},
          {kind:'number',name:'amount',label:msg('pg-share'),required:true,value:pair?.amount??50,min:0,max:100,step:1}
        ]});
      if(!s)continue;
      for(const id of ['pin','join','mute',s.copy?'remove':'clone']){
        const on=id==='pin'&&s.pin||id==='join'&&s.linked||id==='mute'&&s.mute;
        command(id,i,msg('pg-'+(on?'un':'')+id)+' · '+what);
      }
      out.push({key:'route-'+i,command:'playground.field',group:'playground',bind:{i,action:'route'},label:msg('pg-route')+' · '+what,
        fields:[{kind:'text',label:msg('pg-path-list'),name:'value',required:true,value:genre}]});
    }
    out.push({key:'lasso',command:'playground.field',group:'playground',bind:{action:'lasso',i:-1},label:msg('pg-lasso'),
      fields:[{kind:'text',label:msg('pg-indices'),name:'value',required:true,value:'0,1'}]});
    for(const id of ['play','stop','undo',writing?'finish':'record','listen','keep'])command(id,-1,msg('pg-'+id));
    return out;
  }
  const compiled=W.S88CommandGraph.compileMap(C.surface,{project});
  /** @type {FieldSession['map']} */
  const map={...compiled,run(key,values,how){
    if(A.field!==session)return {ok:false,why:msg('pg-unavailable')};
    try{
      if(key!=='keep'){
        gesture=how?.group?key+'/'+how.group:'';
        try{return compiled.run(key,values,how);}finally{gesture='';}
      }
      if(!how?.confirmed||!can('keep',-1,''))return {ok:false,why:msg('pg-replace')};
      const before=M.song;C.exec('playground.keep',{},{confirmed:true});
      return before===M.song||playing()?{ok:false,why:msg('pg-replace')}:{ok:true};
    }catch(err){
      message=err instanceof Error?err.message:msg('pg-failed');
      return {ok:false,why:message};
    }
  }};
  const session={map,seats,find,view,blend,edit,can,tick,status:()=>({playing:playing(),recording:writing,review,bar:bar(),length,queued:path?.names.length||0,message}),
    close(){stop();if(A.field===session)delete A.field;}};
  A.field=session;
  return session;
}
const inks=['#ffb87a','#75e4bc','#c4a4ff','#82d3ff','#ff92ae','#f1dc78','#c7ec7c','#b7e9ff','#f0c1be','#8bb4ef'];
/** @param {number} i */
const ink=i=>inks[i%inks.length]||'#fff';
/** @param {string} v */
const words=v=>v.toLowerCase().normalize('NFD').replace(/\p{Mark}/gu,'').replace(/\band\b|[^\p{Letter}\p{Number}]/gu,'');
/** @type {(()=>void)|undefined} */
let dispose;
let generation=0;
function stop(){generation++;dispose?.();dispose=undefined;W.S88Playground.stop();}
/** @type {Window['S88Field']['mount']} */
async function mount(box,host,back){
  stop();const token=generation;
  C.get('band.newSong');C.get('design.genre.open');
  await bank().ready;
  await Promise.all(['genres','patches','kits'].map(k=>W.S88Drawers.ready(k)));
  if(token!==generation)return;
  const live=create(),net=network(),P=W.S88Plain,h=P.h;
  let active=0,zoom=1,cx=.5,cy=.5,drawing=false,frame=0,stamp='',last='',dirty=true;
  /** @type {'focus'|'all'|'world'|'tone'} */
  let lens='all';
  let dots=net.field('all');
  /** @type {FieldPoint|undefined} */
  let hover;
  /** @type {FieldPoint[]} */
  let trail=[];
  let lasso=false,pairing=false,serial=0;
  const projection=()=>lens==='focus'?seat()?.role||'all':lens;
  const pairFor=()=>active<0?live.view().find(s=>!s.pin)?.blend:seat()?.blend;
  /** @type {PlayPoint[]} */
  let polygon=[];
  const buttons=new Map();
  const title=h('strong',{},msg('pg-map'));
  const transport=h('header',{},back&&P.action(msg('pg-back'),{onclick:()=>{stop();back();}},{symbol:'left'}),title);
  const search=/** @type {HTMLInputElement} */(h('input',{type:'search',placeholder:msg('pg-search'),'aria-label':msg('pg-search')}));
  const results=h('div',{class:'pf-results'}),lenses=h('div',{class:'pf-lenses'});
  const picker=h('div',{class:'pf-picker'},search,results);
  const canvas=/** @type {HTMLCanvasElement} */(h('canvas',{'aria-label':msg('pg-intro')}));
  const hint=h('output',{class:'pf-hint',role:'status'},msg('pg-intro'));
  const rack=h('div',{class:'pf-roles'}),tools=h('div',{class:'pf-tools'});
  const readout=h('div',{class:'pf-readout'}),scale=h('div',{class:'pf-scale'});
  const fromName=h('span'),toName=h('span');
  const slider=/** @type {HTMLInputElement} */(h('input',{type:'range',min:'0',max:'100',step:'1','aria-label':msg('pg-share')}));
  const half=P.action('50/50',{onclick:()=>{const p=pairFor();if(p)void send(active,{...p,amount:50});},'aria-label':msg('pg-even')},{compact:true});
  const strip=h('div',{class:'pf-blend'},fromName,slider,toName,half);
  const surface=h('div',{class:'pf-surface'},canvas,scale,hint,strip);
  const footer=h('footer',{},readout);
  const root=h('section',{class:'pl pf'},transport,h('div',{class:'pf-picker-bar'},picker,lenses),
    h('div',{class:'pf-body'},rack,surface),tools,footer);
  box.replaceChildren(root);
  const seat=()=>live.view()[active];
  /** @param {string} key @param {StudioJson} [args] @param {string} [group] */
  async function run(key,args,group){
    if(key==='listen')pairing=drawing=lasso=false;
    if(!group)clearTimeout(timer);
    if(key==='keep'&&!W.confirm(msg('pg-replace')))return;
    if(key==='record'&&live.status().length&&!W.confirm(msg('pg-erase')))return;
    const result=await live.map.run(key,args,{confirmed:key==='keep',...group&&{group}});
    if(token!==generation)return;
    if(!result.ok){strip.hidden=true;hint.hidden=false;hint.textContent=result.why;return;}
    if(key==='keep'){host?.openArrange?.();return;}
    if(key.startsWith('clone-'))active=live.view().length-1;
    active=Math.min(active,live.view().length-1);
    if(key.startsWith('route-'))drawing=false;
    stamp='';dirty=true;refresh();
  }
  /** @param {number} i @param {FieldBlend} pair @param {string} [group] */
  const send=(i,pair,group)=>run(i<0?'blend':'blend-'+i,pair,group);
  // Submit only the latest position
  // during a rapid sweep, then flush the release. One drag = one undo.
  let timer=0;
  function drag(){
    const group='drag-'+(++serial);
    let lastAt=-Infinity,sent='';
    /** @param {number} i @param {FieldBlend} p @param {boolean} [finish] */
    return (i,p,finish=false)=>{
      clearTimeout(timer);
      const id=JSON.stringify([i,p]);
      if(id===sent)return;
      const publish=()=>{
        if(token!==generation)return;
        sent=id;lastAt=performance.now();
        void send(i,p,group);
      };
      const delay=175-(performance.now()-lastAt);
      if(finish||delay<=0)publish();else timer=W.setTimeout(publish,delay);
    };
  }
  let scrub=drag();
  slider.addEventListener('input',()=>{
    const p=pairFor();if(p)scrub(active,{...p,amount:Number(slider.value)});
  });
  slider.addEventListener('change',()=>{
    const p=pairFor();if(p)scrub(active,{...p,amount:Number(slider.value)},true);
    scrub=drag();
  });
  const home=()=>{cx=cy=.5;zoom=1;dirty=true;};
  function refocus(){
    dots=net.field(projection());
    hover=undefined;trail=[];home();refresh();
  }
  /** @param {number} i */
  function select(i){
    if(active===i)return;
    active=i;pairing=drawing=lasso=false;stamp='';
    if(lens==='focus')refocus();else refresh();
  }
  /** @param {FieldPoint} p */
  function choose(p){
    if(seat()?.pin){hint.textContent=msg('pg-locked');return;}
    search.value='';results.replaceChildren();hover=p;
    const from=seat()?.genre||live.view().find(s=>!s.pin)?.genre;
    if(pairing&&from){
      pairing=false;void send(active,{from,to:p.name,amount:50});
    }else void run(active<0?'everyone':'place-'+active,{genre:p.name});
  }
  /** @param {string} id @param {()=>void} fn @param {boolean} [on] */
  const button=(id,fn,on=false)=>P.action(msg('pg-'+id),{onclick:fn,'aria-pressed':String(on)},{compact:true});
  for(const id of ['play','stop','undo','record','finish','listen','keep']){
    const symbol=({play:'play',stop:'stop',undo:'undo',finish:'stop',listen:'play',keep:'right'})[id];
    const b=P.action(msg('pg-'+id),{onclick:()=>run(id)},{...symbol&&{symbol},...id==='keep'&&{variant:'primary'},compact:true});
    b.dataset.pg=id;buttons.set(id,b);
    (id==='keep'||id==='listen'?footer:transport).append(b);
  }
  transport.append(button('mixer',()=>{if(live.status().length&&!W.confirm(msg('pg-leave')))return;stop();void W.S88Playground.mount(box,host,()=>{void mount(box,host,back);});}));
  for(const id of /** @type {const} */ (['all','focus','tone','world'])){
    const b=button(id,()=>{lens=id;refocus();});b.dataset.lens=id;lenses.append(b);
  }
  /** @param {number} factor @param {number} [x] @param {number} [y] */
  function magnify(factor,x=0,y=0){
    const next=clamp(zoom*factor,1,18);
    cx=clamp(cx+x*(1/zoom-1/next),0,1);cy=clamp(cy+y*(1/zoom-1/next),0,1);
    zoom=next;if(zoom===1)home();dirty=true;
  }
  for(const [sym,fn] of /** @type {[string,()=>void][]} */ ([['−',()=>magnify(.67)],['1×',home],['+',()=>magnify(1.5)]])){
    scale.append(P.action(sym,{onclick:fn},{compact:true}));
  }
  function searchResults(){
    results.replaceChildren();if(!words(search.value))return;
    const match=live.find(search.value,projection());
    if(!match.length)results.append(h('p',{},msg('pg-none')));
    for(const p of match)results.append(h('button',{type:'button',onclick:()=>choose(p),onfocus:()=>{hover=p;dirty=true;}},
      h('b',{},p.name),h('small',{},[p.tradition,p.tone,p.bpm+' BPM'].join(' · '))));
  }
  search.addEventListener('input',searchResults);
  search.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){results.replaceChildren();search.blur();}
    if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click();}
  });
  search.addEventListener('focus',searchResults);
  root.addEventListener('pointerdown',e=>{if(!picker.contains(/** @type {Node} */(e.target)))results.replaceChildren();});
  function refresh(){
    const state=live.status(),items=live.map.read();
    if(active>=live.view().length)active=0;
    const item=(/** @type {string} */ id)=>items.find(p=>p.key===id);
    for(const [id,b] of buttons){
      b.hidden=(id==='play'&&state.playing)||(id==='stop'&&(!state.playing||state.recording))||
        (id==='record'&&state.recording)||(id==='finish'&&!state.recording)||(id==='listen'&&state.review);
      b.disabled=!item(id)?.enabled;
    }
    for(const el of lenses.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.lens===lens));
    rack.replaceChildren();
    for(const [i,s] of live.view().entries()){
      const b=h('button',{type:'button',class:'pf-role','aria-pressed':String(i===active),onclick:()=>select(i)},
        h('b',{},label(s.role)+(s.copy?' 2':'')+(s.pin?' ◈':'')+(s.linked?' ↔':'')+(s.mute?' · '+msg('pg-off'):'')),
        h('span',{title:s.blend?describe(s.blend):s.genre},s.blend?describe(s.blend):s.genre));
      b.style.setProperty('--ink',ink(i));b.dataset.role=String(i);
      b.addEventListener('pointerdown',e=>grab(e,i));rack.append(b);
    }
    rack.append(button('all-roles',()=>select(-1),active===-1));
    tools.replaceChildren();
    const current=seat();
    if(!state.review){
      const blend=button(pairing?'cancel':'blend',()=>{pairing=!pairing;lasso=drawing=false;refresh();},pairing);
      blend.disabled=!item(active<0?'blend':'blend-'+active)?.enabled;tools.append(blend);
    }
    if(current&&!state.review){
      for(const [id,on] of /** @type {[string,boolean][]} */ ([['pin',current.pin],['join',current.linked],['mute',current.mute],[current.copy?'remove':'clone',false]])){
        const key=id+'-'+active,b=button((on?'un':'')+id,()=>run(key),on);
        b.disabled=!item(key)?.enabled;tools.append(b);
      }
      tools.append(button(drawing?'last':'path',()=>{drawing=!drawing;pairing=lasso=false;refresh();},drawing));
    }
    if(!state.review)tools.append(button('lasso',()=>{lasso=!lasso;pairing=drawing=false;refresh();},lasso));
    const meta=/** @type {StudioJson} */ (item(active<0?'everyone':'place-'+active)?.meta||{});
    readout.textContent=[meta.instrument,meta.tuning||meta.scale,msg('pg-pulse',{bpm:Number(meta.bpm)})].filter(Boolean).join('  ·  ');
    const p=pairFor();
    strip.hidden=!p||!!state.message||!!current?.pin||pairing||drawing||lasso;
    hint.hidden=!strip.hidden;
    if(p){
      fromName.textContent=p.from+' '+(100-p.amount)+'%';
      toName.textContent=p.to+' '+p.amount+'%';
      slider.value=String(p.amount);slider.setAttribute('aria-valuetext',describe(p));
      slider.disabled=half.disabled=state.review;
    }
    hint.textContent=state.message||(pairing?msg('pg-pair'):state.review?msg('pg-listening'):lasso?msg('pg-circle'):drawing?msg('pg-path-help'):current?.pin?msg('pg-locked'):msg('pg-intro'));
    dirty=true;
  }
  // Let people grab a name as well as its small dot. A cluster caption
  // selects a representative that actually carries that tag.
  /** @type {{left:number;top:number;width:number;point:FieldPoint}[]} */
  const captions=[];
  const rect=()=>canvas.getBoundingClientRect();
  /** @param {number} w @param {number} h */
  function positions(w,h){
    const dx=(w-54)*zoom,dy=(h-96)*zoom;
    return dots.map(p=>({p,x:w/2+dx*(p.x-cx),y:h/2+dy*(p.y-cy)}));
  }
  /** @param {FieldSeat} s @param {Map<string,ReturnType<typeof positions>[number]>} points */
  function marker(s,points){
    const d=points.get(s.genre);
    if(!s.blend||!d)return d;
    const a=points.get(s.blend.from),b=points.get(s.blend.to),t=s.blend.amount/100;
    return a&&b?{...d,x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)}:d;
  }
  /** @param {number} x @param {number} y */
  function closest(x,y){
    const r=rect();let best=Infinity;
    for(const c of captions){
      if(x>=r.left+c.left&&x<=r.left+c.left+c.width&&y>=r.top+c.top&&y<=r.top+c.top+20)return {hit:c.point,best:0};
    }
    /** @type {FieldPoint|undefined} */
    let hit;
    for(const d of positions(r.width,r.height)){
      const dist=Math.hypot(d.x-x+r.left,d.y-y+r.top);
      if(dist<best){best=dist;hit=d.p;}
    }
    return {hit,best};
  }
  /** @param {PointerEvent} e @param {number} [from] */
  function grab(e,from){
    if(e.button!==0||live.status().review)return;
    const b=root;
    const r=rect(),startX=cx,startY=cy,near=closest(e.clientX,e.clientY);
    const group=lasso&&from==null;
    const points=new Map(positions(r.width,r.height).map(d=>[d.p.name,d]));
    const update=drag(),lensAtStart=projection();
    let moving=false,player=from??active;
    const hit=live.view().map(s=>{
      const d=marker(s,points);
      return !!d&&Math.hypot(e.clientX-r.left-d.x,e.clientY-r.top-d.y)<12;
    });
    if(from==null&&active>=0&&!hit[active]&&hit.includes(true))player=hit.indexOf(true);
    const pan=from==null&&!group&&!drawing&&!pairing&&!hit.includes(true)&&near.best>22&&zoom>1;
    // Scrub a selected pair directly along its segment, even where another
    // cluster crosses it. Pull sideways to return to free exploration.
    const pair=from==null&&hit[player]?live.seats[player]?.blend:undefined;
    const a=pair&&points.get(pair.from),z=pair&&points.get(pair.to);
    let along=!!pair;
    const route=drawing&&from==null&&active>=0;
    const trace=/** @type {FieldPoint[]} */ ([]);
    b.setPointerCapture(e.pointerId);
    /** @param {PointerEvent} q */
    function slide(q){
      if(q.pointerId!==e.pointerId)return;
      dirty=true;
      if(group){
        polygon.push({x:q.clientX-r.left,y:q.clientY-r.top});return;
      }
      if(pan){
        cx=clamp(startX-(q.clientX-e.clientX)/((r.width-54)*zoom),0,1);
        cy=clamp(startY-(q.clientY-e.clientY)/((r.height-96)*zoom),0,1);return;
      }
      const over=q.clientX>=r.left&&q.clientX<=r.right&&q.clientY>=r.top&&q.clientY<=r.bottom;
      if(!route&&!pairing&&(moving||Math.hypot(q.clientX-e.clientX,q.clientY-e.clientY)>3)){
        if(!moving){
          moving=true;
          if(player!==active){active=player;refresh();}
        }
        if(over&&!seat()?.pin){
          const w=r.width-54,h=r.height-96;
          const x=q.clientX-r.left,y=q.clientY-r.top;
          let p=net.between(lensAtStart,cx+(x-r.width/2)/(w*zoom),cy+(y-r.height/2)/(h*zoom),w/h);
          if(along&&pair&&a&&z){
            const dx=z.x-a.x,dy=z.y-a.y;
            const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
            along=Math.hypot(x-a.x-t*dx,y-a.y-t*dy)<16;
            if(along)p={...pair,amount:Math.round(t*100)};
          }
          update(player,p,q.type==='pointerup');
          hover=undefined;trail=[];
        }
        return;
      }
      hover=over?closest(q.clientX,q.clientY).hit:undefined;
      if(hover){
        hint.textContent=[hover.name,hover.tradition,hover.tone,hover.bpm+' BPM'].join(' · ');
        const prev=trace.at(-1);
        if(route&&trace.length<16&&(!prev||Math.hypot((hover.x-prev.x)*r.width,(hover.y-prev.y)*r.height)*zoom>58))trace.push(hover);
      }
      trail=trace;
    }
    /** @param {PointerEvent} q */
    function end(q){
      if(q.pointerId!==e.pointerId)return;
      b.removeEventListener('pointermove',slide);b.removeEventListener('pointerup',end);b.removeEventListener('lostpointercapture',end);
      if(q.type!=='pointerup'||pan){clearTimeout(timer);trail=[];polygon=[];dirty=true;return;}
      if(group){
        const path=new Path2D(),ctx=canvas.getContext('2d');
        for(const p of polygon)path.lineTo(p.x,p.y);
        path.closePath();
        const indices=live.seats.flatMap((s,i)=>{
          const d=marker(s,points);
          return !s.pin&&d&&ctx?.isPointInPath(path,d.x*canvas.width/r.width,d.y*canvas.height/r.height)?[i]:[];
        });
        polygon=[];dirty=true;
        if(indices[0]!=null){
          active=indices[0];lasso=false;
          void run('lasso',{value:indices.join(',')});
          if(lens==='focus')refocus();
        }else hint.textContent=msg('pg-empty');
        return;
      }
      slide(q);
      if(moving){
        if(lens==='focus'&&projection()!==lensAtStart)refocus();
        return;
      }
      const pick=hover;
      if(from!=null)select(from);
      if(route&&trace.length)void run('route-'+active,{value:trace.map(p=>p.name).join('|')});
      else if(pick)choose(pick);
      dirty=true;
    }
    slide(e);b.addEventListener('pointermove',slide);b.addEventListener('pointerup',end);b.addEventListener('lostpointercapture',end);
  }
  canvas.addEventListener('pointerdown',e=>grab(e));
  canvas.addEventListener('pointermove',e=>{
    if(e.buttons||lasso||drawing||pairing||live.status().review)return;
    const {hit,best}=closest(e.clientX,e.clientY);
    hover=best<24?hit:undefined;dirty=true;
    if(hover)hint.textContent=[hover.name,hover.tradition,hover.tone,hover.bpm+' BPM'].join(' · ');
  });
  canvas.addEventListener('pointerleave',()=>{hover=undefined;dirty=true;});
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();const r=rect();
    magnify(Math.exp(-e.deltaY*.002),(e.offsetX-r.width/2)/(r.width-54),(e.offsetY-r.height/2)/(r.height-96));
  },{passive:false});
  function paint(){
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(W.devicePixelRatio||1,2);
    if(!w||!h)return;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.scale(dpr,dpr);
    captions.length=0;
    const layout=positions(w,h);
    const points=new Map(layout.map(d=>[d.p.name,d]));
    ctx.strokeStyle='#a3dbe41a';ctx.lineWidth=.75;ctx.beginPath();
    for(const e of net.links){
      const a=layout[e.i],b=layout[e.j];
      if(!a||!b||a.p.cluster!==b.p.cluster)continue;
      ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
    }
    ctx.stroke();
    /** @type {Map<number,typeof layout>} */
    const groups=new Map();
    for(const d of layout){
      const {p,x,y}=d;
      if(x<0||x>w||y<0||y>h)continue;
      const peers=groups.get(p.cluster)||[];peers.push(d);groups.set(p.cluster,peers);
      const c=ink(p.cluster);
      const glow=ctx.createRadialGradient(x,y,1,x,y,21);
      glow.addColorStop(0,c+'23');glow.addColorStop(1,c+'00');
      ctx.fillStyle=glow;ctx.fillRect(x-21,y-21,42,42);
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,zoom>2?3.7:2.6,0,Math.PI*2);ctx.fill();
    }
    ctx.font='600 '+(w<500?10:12)+'px system-ui';ctx.textBaseline='middle';
    /** @param {typeof layout[number]} dot @param {string} text @param {string} color @param {boolean} [force] */
    function tag({x,y,p},text,color,force=false){
      if(!ctx||x<0||y<0||x>w||y>h)return;
      const len=ctx.measureText(text).width+13;
      const left=clamp(x-len/2,1,w-len-1),top=y<35?y+14:y-32;
      if(!force&&captions.some(c=>Math.abs(c.top-top)<25&&c.left<left+len+10&&c.left+c.width+10>left))return;
      captions.push({left,top,width:len,point:p});
      ctx.fillStyle='#0e2029ee';ctx.beginPath();ctx.roundRect(left,top,len,20,5);ctx.fill();
      ctx.fillStyle=color;ctx.fillText(text,left+6,top+10);
    }
    const color=ink(active<0?0:active);
    if(trail.length){
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
      for(const p of trail){const d=points.get(p.name);if(d)ctx.lineTo(d.x,d.y);}
      ctx.stroke();
    }
    const current=seat();
    const pair=pairFor(),selected=points.get(current?.genre||'');
    if(pair){
      const a=points.get(pair.from),b=points.get(pair.to);
      if(a&&b){
        ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
        tag(a,a.p.name,color,true);tag(b,b.p.name,color);
      }
    }else if(selected)tag(selected,selected.p.name,color,true);
    const others=live.view().map((s,i)=>({s,i})).sort((a,b)=>Number(a.i===active)-Number(b.i===active));
    const seen=new Map();
    for(const {s,i} of others){
      const d=marker(s,points);if(!d)continue;
      const key=s.blend?describe(s.blend):s.genre;
      const count=seen.get(key)||0;seen.set(key,count+1);
      ctx.lineWidth=i===active?3:1.5;ctx.strokeStyle=ink(i)+(s.mute?'70':'ff');
      ctx.beginPath();ctx.arc(d.x,d.y,7+count*3,0,Math.PI*2);ctx.stroke();
      if(!s.blend&&i!==active&&current?.genre!==s.genre&&!count)tag(d,s.genre,ink(i));
    }
    if(hover){
      const d=points.get(hover.name);
      if(d){ctx.strokeStyle='white';ctx.beginPath();ctx.arc(d.x,d.y,9,0,Math.PI*2);ctx.stroke();}
    }
    if(polygon.length){
      ctx.strokeStyle=color;ctx.fillStyle=color+'25';ctx.lineWidth=2;ctx.beginPath();
      for(const p of polygon)ctx.lineTo(p.x,p.y);
      ctx.closePath();ctx.fill();ctx.stroke();
    }
    const used=new Set();
    for(const list of [...groups.values()].sort((a,b)=>b.length-a.length)){
      if(zoom<2&&list.length<5)continue;
      const counts=new Map();
      for(const {p} of list){const name=p.tag||p.tradition;counts.set(name,(counts.get(name)||0)+1);}
      const popular=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0];
      const candidates=list.filter(d=>(d.p.tag||d.p.tradition)===popular);
      const d=candidates[Math.floor(candidates.length/2)];
      if(d&&popular&&!used.has(popular)&&zoom<2.5){
        tag(d,popular,ink(d.p.cluster));used.add(popular);
      }
      if(zoom>=2)for(const pt of list)tag(pt,pt.p.name,ink(pt.p.cluster));
    }
  }
  function draw(){
    frame=requestAnimationFrame(draw);
    live.tick();
    const s=live.status();
    const key=[s.review,s.playing,s.recording,s.recording?0:s.length,s.queued,s.message,live.view().map(v=>(v.blend?describe(v.blend):v.genre)+v.mute+v.pin+v.linked)].join('/');
    if(stamp!==key){stamp=key;refresh();}
    const titleText=s.playing?(s.recording?msg('pg-recording')+' · ':'')+msg('pg-bar',{n:s.bar+1})+(s.queued?' → '+s.queued:''):
      s.length?msg('pg-take',{n:s.length}):msg('pg-map');
    if(title.textContent!==titleText)title.textContent=titleText;
    const dims=[canvas.clientWidth,canvas.clientHeight,W.devicePixelRatio].join('/');
    if(dirty||dims!==last){paint();dirty=false;last=dims;}
  }
  dispose=()=>{clearTimeout(timer);cancelAnimationFrame(frame);live.close();box.replaceChildren();};
  draw();
}
W.S88Field={create,stop,mount};
})(window);
