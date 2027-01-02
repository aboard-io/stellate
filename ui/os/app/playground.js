// STELLATE 88 core: Playground: a band whose players each stand somewhere on the map of genres (docs/CREATIVE-GOALS.md), and
// its commands. It draws nothing: ui/playground-field.js does. The map, the sound and Arrange all read the same seats.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
const {S88:M,S88App:A,S88C:C}=W,msg=W.S88L10n.t;
/** @type {FieldRole[]} */
const roles=['drums','bass','harmony','melody','voice','production'];
/** @param {FieldRole} role */
const panOf=role=>role==='melody'?-14:role==='harmony'?19:0;
const excerpt=8,patternLimit=16,previewBars=256,limit=64;
const relationships=()=>['off','auto',...W.S88FieldRelations.modes];
const defaults={mode:'off',amount:68,leader:-1,partner:-1,form:false,shared:false,meet:false};
// Normalized stage coordinates. One linear segment per measure, including
// the return to the first dot. The renderer and automation share this clock.
/** @param {FieldMotion} motion @param {number} at */
function follow({start,points},at){
  const t=Math.max(0,at-start)%points.length;
  const i=Math.floor(t),a=points[i],b=points[(i+1)%points.length];
  if(!a||!b)throw Error('Empty motion');
  return {x:a.x+(b.x-a.x)*(t-i),y:a.y+(b.y-a.y)*(t-i)};
}
/** @param {unknown} points @returns {points is PlayPoint[]} */
function validLoop(points){
  return Array.isArray(points)&&points.length!==1&&points.length<=16&&points.every(p=>
    p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=1&&Math.abs(p.y)<=1);
}
class TakeFull extends Error {}
class ChannelsFull extends TakeFull {}
/** @param {FieldRole} r */
const label=r=>msg('pg-'+r);
const network=()=>{const net=W.S88GenreNetwork.network();if(!net)throw Error('Missing genre network');return net;};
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
// Folding before transposition or scale correction can push a singer (or
// bass) outside their register again. Fold only the final sounding pitch.
/** @param {FieldRole} role @param {number} n */
function register(role,n){
  const low=role==='voice'?60:role==='bass'?29:0,high=low?low+21:127;
  while(n<low)n+=12;
  while(n>high)n-=12;
  return n;
}
/** @param {FieldBlend} pair */
const describe=({from,to,amount})=>from+' '+(100-amount)+'% · '+to+' '+amount+'%';

/** @param {FieldSpan} s @param {number} size */
function split(s,size){
  return Array.from({length:Math.ceil(s.bars/size)},(_,i)=>({
    ...s,start:s.start+i*size,bars:Math.min(size,s.bars-i*size)
  }));
}
// A sparse count-in can make a busy drummer sound like a metronome for
// the whole journey. Compare only with this player's own active bars.
// Keep the opening unless a majority of it has under a third of the
// usual hits. Prefer the first established phrase over the busiest fill.
/** @param {BandNote[][]} bars @param {boolean} drum @param {number} period */
function opening(bars,drum,period){
  const size=windowSize(period);
  const active=bars.filter(b=>b?.some(n=>n.v>0));
  const first=active.slice(0,size);
  if(!drum||active.length<=size)return first;
  const hits=(/** @type {BandNote[]} */ b)=>b.filter(n=>n.v>0).length;
  const counts=active.map(hits).sort((a,b)=>a-b);
  const typical=counts[Math.floor((counts.length-1)/2)]??0;
  if(first.filter(b=>hits(b)*3<typical).length<=size/2)return first;
  // Stay on drum cycle boundaries in the original score, including rests.
  for(let i=0;i+size<=bars.length;i+=period){
    const phrase=bars.slice(i,i+size);
    if(phrase.filter(b=>b&&hits(b)*2>=typical).length>=size-1)return phrase;
  }
  return first;
}

// Take enough complete phrases to fill the preview. Pattern boundaries
// belong to the writer and never decide when a musician starts over.
/** @param {number} period */
function windowSize(period){
  return period?Math.ceil(excerpt/period)*period:excerpt;
}
/** @param {number} a @param {number} b @returns {number} */
function gcd(a,b){return b?gcd(b,a%b):a;}
/** Require at least two occurrences with contrasting bars. Never infer a
 * long sentence just because a player repeats one ostinato.
 * @param {BandNote[][]} rows */
function recurrence(rows){
  const masks=rows.map(row=>new Set(row.filter(n=>n.v>0).map(n=>n.s)));
  for(let lag=2;lag*2<=masks.length;lag++){
    let same=0,total=0,contrast=0;
    for(let i=lag;i<masks.length;i++){
      const a=masks[i],b=masks[i-lag],prev=masks[i-1];
      if(!a||!b||!prev)continue;
      for(const s of new Set([...a,...b])){total++;if(a.has(s)&&b.has(s))same++;}
      for(const s of new Set([...a,...prev]))if(a.has(s)!==prev.has(s))contrast++;
    }
    if(total&&same>=.8*total&&contrast>2*(total-same))return lag;
    // Ornamentation may obscure a repeated phrase except for its
    // sparse, identical closing bar. Require all expected returns.
    const end=masks[lag-1];
    if(end?.size&&end.size*masks.length<.75*masks.reduce((n,m)=>n+m.size,0)&&
       masks.every((m,i)=>(m.size===end.size&&[...m].every(s=>end.has(s)))===((i+1)%lag===0)))return lag;
  }
  return 0;
}
/** @param {BandGenre|null} g @param {BandPulse} pulse @param {BandNote[][]} rows @param {number} chair */
function timing(g,pulse,rows,chair){
  const {steps,starts}=pulse,shelfCycle=g?.cycle,free=!!g?.free||!!shelfCycle?.meter?.unmetered;
  const drumBars=(g?.then?.length||0)+1;
  const loop=Math.round((g?.loops?.[chair]||0)*(pulse.id==='128'?3:4));
  const rhythmSteps=free?0:loop||shelfCycle?.steps||steps*(chair===0?drumBars:1);
  const rhythmBars=rhythmSteps?rhythmSteps/gcd(steps,rhythmSteps):0;
  const turns=free?null:g?.turns??null;
  const harmony=g?.cycles[0]||[];
  const repeat=recurrence(rows);
  let bars=0,basis='open';
  if(free)basis='free';
  else if(turns){bars=turns[0]+turns[1];basis='turns';}
  else if(loop||shelfCycle?.meter&&rhythmSteps>steps){bars=rhythmBars;basis=loop?'loop':'cycle';}
  else if(g?.sent==='AABB'){bars=2;basis='pairs';}
  else if(repeat){bars=repeat;basis='attacks';}
  else if(new Set(harmony).size>1){bars=harmony.length;basis='harmony';}
  // In an uneven meter an answer can begin on a group, not necessarily
  // halfway through the bar. Keep the native offsets for map readers.
  return {meter:pulse.name,steps,transport:pulse.transport,loopSteps:loop,starts:free?[]:starts,free,basis,bars,turns,
    rhythm:g?.theory?.rhythm||'',rhythmSteps,rhythmBars,drumBars,
    groups:shelfCycle?.meter?.groups||[],ends:!!shelfCycle?.meter?.turned};
}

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
  /** @type {WeakMap<BandBuiltSong,BandGenre|null>} */
  const recipes=new WeakMap();
  /** @type {Map<string,FieldPart>} */
  const parts=new Map();
  /** @param {Pick<FieldSeat,'genre'|'role'|'copy'>} seat @returns {FieldPart} */
  function part({genre,role,copy}){
    const key=role+'/'+genre+(copy?'/2':''),cached=parts.get(key);if(cached)return cached;
    const song=score(genre),drum=role==='drums',singer=role==='voice';
    if(!recipes.has(song)){
      const recipe=B.genre(genre);
      recipes.set(song,recipe?B.rollGenre(recipe,song.band.seed,song.band.takes):null);
    }
    const g=recipes.get(song)??null,pulse=B.pulse(song.band.meter||'44');
    const chair=drum?0:role==='bass'?1:role==='harmony'?2:3;
    // A lead can itself be a singer. Find the actual instrumentalist among
    // the additional players before borrowing another player's contour.
    const base=timing(g,pulse,[],chair);
    const period=drum?base.drumBars:base.bars||1;
    const ranked=song.tracks.map((tr,i)=>{
      const vocal=B.singsWords(tr.patch?.name||'')||tr.role==='VOICE';
      // If the band's lead sings, play their line instrumentally rather
      // than taking the first non-singer (usually the bass).
      const preferred=role==='melody'?tr.role==='LEAD':role==='harmony'?['KEYS','PAD'].includes(tr.role||''):role==='bass'&&tr.role==='BASS';
      const rank=(i===song.band.members[chair]?8:0)+(singer&&vocal?16:0)+
        (preferred?12:0)+(!singer&&vocal?(role==='melody'?-4:-15):0);
      return {tr,i,rank,vocal};
    }).filter(({tr})=>(tr.mode===3)===drum).sort((a,b)=>b.rank-a.rank);
    const first=copy&&ranked.length>1?ranked.shift():undefined;
    if(first)ranked.push(first);
    let pick=ranked[0];
    /** @type {BandNote[][]} */
    let rows=[];
    /** @type {BandNote[][]} */
    let written=[];
    for(const candidate of ranked){
      const source=B.flatten(song,candidate.i,true);
      const bars=opening(source,drum,period);
      if(!bars.length)continue;
      // Do not pull the next call forward over the group's resting bars.
      // Retain a playable fallback for a solo or a disabled exchange.
      if(base.loopSteps){
        // looped() starts at the section, including any pickup rests.
        const first=source.findIndex(row=>row===bars[0]);
        const section=song.band.form.find(f=>first>=f.start&&first<f.start+f.bars);
        const start=section&&(first-section.start)*pulse.steps<base.loopSteps?section.start:first;
        rows=Array.from({length:Math.ceil(base.loopSteps/pulse.steps)},(_,j)=>source[start+j]||[]);
      }else if(base.turns&&chair===3){
        const start=source.findIndex(row=>row===bars[0]);
        rows=bars.map((fallback,j)=>{
          const written=source[start+j];
          return written?.some(n=>n.v>0)?written:fallback;
        });
      }else rows=bars;
      // The short loop is a sketch. Long form uses the actual takes,
      // including variations and rests. Enter on the established phrase
      // and keep whole cycles, including the rest after a closing note.
      const offset=source.findIndex(row=>row===rows[0]);
      if(offset>=0&&!base.loopSteps){
        const total=song.band.form.at(-1);
        const end=total?total.start+total.bars:source.length;
        const span=Math.min(previewBars,Math.max(rows.length,end-offset));
        const size=Math.ceil(span/period)*period;
        written=Array.from({length:size},(_,j)=>source[offset+j]||[]);
      }
      pick=candidate;break;
    }
    const steps=pulse.steps;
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
      patch=kit?.[0];written=[];
      const from=song.tracks.findIndex(t=>t.patterns.some(p=>p.notes.length));
      if(from>=0)rows=B.flatten(song,from,true).filter(b=>b?.length).slice(0,windowSize(period))
        .map(b=>b.map(n=>({...n,n:n.s===0?0:n.v>85?1:3})));
    }
    if(!patch||!rows.length)throw Error(msg('pg-no-part',{name:genre}));
    const level=drum?95:role==='bass'?80:singer?36:role==='melody'?60:29;
    const part={written:written.length?written:rows,timing:timing(g,pulse,rows,chair),track:pick?.i??-1,role,source:genre,name:drum?tr?.sound?.replace(/^KIT:/,'')||tr?.name||'Kit':patch.name||label(role),patch,
      kit:kit||null,rows,steps,key:song.key,sourceTempo:song.bpm,
      level:Math.round(.91*level+.09*(tr?.level||level)),pan:panOf(role)};
    if(parts.size>=96)parts.delete(String(parts.keys().next().value));
    parts.set(key,part);return part;
  }
  /** Keep the source voices together on one reel. Rank contiguous bars before
   * normalizing the meter, so holes, chord changes and pickups stay aligned.
   * @param {FieldBlend} pair */
  async function print({from,to}){
    const raw=score(from),s=M.initSong(1),lead=part({genre:from,role:'melody'});
    const keys=part({genre:from,role:'harmony'}),N=lead.steps;
    const players=[lead,...keys.track===lead.track?[]:[keys]];
    const rows=players.map(p=>B.flatten(raw,p.track,true));
    const bass=raw.band.members[1]??-1,roots=bass<0?[]:B.flatten(raw,bass,true);
    let first=0,best=-1;
    for(let i=0;i<(rows[0]?.length||1);i+=4){
      let weight=0;
      for(let j=0;j<4;j++)rows.forEach((list,k)=>{
        if(list[i+j]?.length)weight+=k?1:4;
      });
      if(weight>best){best=weight;first=i;}
    }
    s.bpm=clamp(Math.round(setup(to).bpm*N/16),40,240);
    s.key=raw.key;s.scale=raw.scale;if(raw.tuning)s.tuning=structuredClone(raw.tuning);
    s.master=87;s.buses=[];s.tempo=[];
    s.scenes=[{id:'s1',name:from.slice(0,24),color:'GREEN',pats:players.map(()=>0),prog:'p1'}];
    s.sections=[{scene:'s1',bars:N/4}];
    s.tracks=players.map((p,k)=>{
      const tr=M.newTrack(k,{name:p.name.slice(0,24),mode:0,patch:structuredClone(p.patch),kit:null});
      tr.follow='OFF';tr.level=k?49:78;tr.pan=k?12:-8;tr.sends=[];
      const pat=M.newPattern('Source',N*4);
      for(let j=0;j<4;j++){
        const row=rows[k]?.[first+j];
        for(const n of row?.length?row:k?[]:lead.rows[j%lead.rows.length]||[]){
          const at=j*N+n.s;
          if(at>=0&&at<4*N)pat.notes.push(M.note({s:at,n:n.n,l:Math.min(n.l,4*N-at),v:n.v,o:n.o||0}));
        }
      }
      tr.patterns=[pat];return tr;
    });
    // Colour the print itself. A fresh rhythm section never goes through this pass.
    const filter=structuredClone(setup(to).mix?.inserts?.find(f=>f.type==='FILTERLAB'));
    if(filter&&filter.p){filter.p[0]=76;filter.mix=100;filter.on=1;s.mix.inserts=[filter];}
    s.mix.tape=24;s.mix.glue=20;
    const cues=Array.from({length:4},(_,j)=>{
      const row=rows[0]?.[first+j],low=roots[first+j]?.[0]||rows[1]?.[first+j]?.[0]||row?.[0];
      return {root:low?.n??raw.key,starts:[...new Set((row||[]).map(n=>n.s*16/N))]};
    });
    const media=await A.printTake(s,0,1,N/4,{master:true,tail:0,rate:48000,name:from.slice(0,24)});
    const take=M.takes?.find(t=>t.id===media);
    if(!take?.frames)throw Error(msg('pg-failed'));
    return {media:take.id,frames:take.frames,rate:take.rate,cues};
  }

  /** Up to four slices per bar (the song holds 256 clips). Cuts follow the
   * destination kit, source offsets follow the nearest played attack.
   * @param {FieldPrint} reel @param {number} amount @param {Note[]} hits
   * @param {number} bar @param {number} at @param {number} shift */
  function slices(reel,amount,hits,bar,at,shift){
    const {media,frames,rate,cues}=reel,points=[0];
    const count=1+Math.round(3*amount/100);
    for(const h of [...hits].sort((a,b)=>(b.v??0)-(a.v??0))){
      if(points.length>=count)break;
      if(h.s<=14&&points.every(x=>Math.abs(x-h.s)>=2))points.push(h.s);
    }
    points.sort((a,b)=>a-b);
    return points.map((x,i)=>{
      const duration=(points[i+1]??16)-x;
      const repeat=amount>=60&&i===points.length-1&&i>0&&bar%2;
      const pos=repeat?points[i-1]??0:x;
      const src=bar%4,cue=cues[src];
      const attack=cue?.starts.filter(n=>n<=16-duration).reduce((a,b)=>Math.abs(pos-b)<Math.abs(pos-a)?b:a,0)??pos;
      const offset=pos+(attack-pos)*amount/100;
      const from=Math.round((src+offset/16)*frames/4);
      const len=Math.min(frames-from,Math.round(duration*frames/64));
      return {media,at:at+x,from,len,lock:1,bpm:rate*15*duration/len,mode:'FULL',
        pitch:shift-(repeat&&amount>=85?12:0),fadeIn:Math.round(rate*.004),fadeOut:Math.round(rate*.016),gain:repeat?4:6};
    });
  }

  /** @param {FieldSeat} seat */
  function player(seat){
    const v=part(seat.transfer?.mode==='translate'?{...seat,genre:seat.transfer.to}:seat);
    if(!seat.sound)return v;
    if(seat.role==='drums'){
      const kit=presets.kits.find(p=>p.name===seat.sound)?.kit;
      if(kit?.[0])return {...v,name:seat.sound,patch:kit[0],kit:kit.concat(v.kit?.slice(kit.length)||[])};
    }
    const patch=presets.patches.find(p=>p.name===seat.sound)?.patch;
    return patch?{...v,name:seat.sound,patch}:v;
  }
  /** @param {FieldSeat} seat */
  function reroll(seat){
    const v=player(seat);
    const pool=seat.role==='drums'?presets.kits.filter(p=>p.kit.length):
      presets.patches.filter(p=>seat.role==='voice'?['Soprano, sung','Tenor, sung'].includes(p.name):
        seat.role==='bass'?p.cat==='Bass':['Keys','Guitar','Strings','Mallets','Synth','Woodwind','Brass'].includes(p.cat||''));
    const options=pool.filter(p=>p.name!==v.name);
    const pick=options[Math.floor(Math.random()*options.length)];
    if(pick)seat.sound=pick.name;
  }
  // Sizing a take only needs pad counts. Don't bring back a complete
  // arrangement for every old drum kit on each movement of the pointer.
  /** @type {Map<string,number>} */
  const pads=new Map();
  // Keep just the nominal faders alongside the pad counts. Capacity
  // checks must not load every old patch as a long take fills up.
  /** @type {Map<string,number>} */
  const faders=new Map();
  /** @param {FieldSeat} seat */
  function fader(seat){
    const key=seat.role+'/'+seat.genre+'/'+!!seat.copy;
    let level=faders.get(key);
    if(level==null){level=part(seat).level;faders.set(key,level);}
    return level;
  }
  /** @param {FieldSeat} seat */
  function padCount(seat){
    const key=seat.genre+'/'+!!seat.copy;
    let count=pads.get(key);
    if(count==null){count=part(seat).kit?.length||0;pads.set(key,count);}
    return count;
  }
  // Rechecking a long recording must not rebuild every arrangement once
  // the score cache rolls over. Keep only what the conductor still needs.
  /** @param {BandBuiltSong} s */
  const settings=(s,/** @type {string} */ name)=>({
    balance:B.smartMixOpts(name).profile.roleDb,
    key:s.key,scale:s.scale,tuning:s.tuning,bpm:s.bpm,swing:s.swing,swingDiv:s.swingDiv,
    buses:s.buses,mix:s.mix,micro:s.micro,members:s.band.members.map(i=>{
      const tr=s.tracks[i];
      return {sends:tr?.sends,inserts:(tr?.inserts||[]).filter(f=>(f.key??-1)<0&&f.on&&f.mix)};
    })
  });
  /** @type {Map<string,ReturnType<typeof settings>>} */
  const desks=new Map();
  /** @param {string} name */
  function setup(name){
    let d=desks.get(name);
    if(!d){d=settings(score(name),name);desks.set(name,d);}
    return d;
  }
  // The desk can lean modern without moving any musician, tempo or tuning.
  // A direct drag of Production sets its own exact proportions.
  const years=new Map(network().points.map(g=>[g.name,g.year]));
  /** @param {FieldBlend} pair */
  function producer(pair){
    const {from,to,amount}=pair,a=years.get(from)||0,b=years.get(to)||0;
    return amount===50&&a&&b&&a!==b?(a>b?from:to):dominant(pair);
  }
  /** @param {FieldBlend} pair */
  function productionPair(pair){
    const {from,to,amount}=ordered(pair);
    const share=B.productionShare(years.get(from)||0,years.get(to)||0,amount);
    return {...pair,amount:pair.from===from?share:100-share};
  }
  /** @param {FieldSeat} seat */
  function production(seat){
    const desk=setup(seat.genre),master={...desk.mix};
    const pair=seat.blend&&ordered(seat.blend);
    if(pair){
      const left=setup(pair.from).mix,right=setup(pair.to).mix;
      for(const key of /** @type {const} */ (['glue','tape','monoHz'])){
        const a=left?.[key],b=right?.[key];
        if(a!=null&&b!=null)master[key]=mix(a,b,pair.amount/100);
      }
    }
    const finish=(master.inserts||[]).map(x=>x.type==='USER'?desk.micro?.[x.prog]?.name||x.type:x.type);
    const labs=[...finish,
      ...desk.members.flatMap(m=>m.inserts.map(x=>x.type)),
      ...(desk.buses||[]).flatMap(b=>(b.inserts||[]).map(x=>x.type))];
    return {year:years.get(seat.genre)||0,master,finish,labs:[...new Set(labs)]};
  }
  /** @param {FieldSeat[]} seats @param {FieldRole} role */
  const source=(seats,role)=>seats.find(s=>s.role===role)?.genre||'';
  /** Compare intervals in cents relative to each player's own tonic.
   * Identical MIDI labels can be different sounding scale degrees.
   * @param {ReturnType<typeof setup>} desk @param {number} degree */
  function interval(desk,degree){
    const root=60+desk.key;
    const pitch=(/** @type {number} */ n)=>desk.tuning?W.S88TuningLine.keyPitch(desk.tuning,desk.key,n):n;
    const a=pitch(root),b=pitch(root+degree);
    return a==null||b==null?NaN:100*(b-a);
  }
  /** @param {FieldSeat[]} seats @param {FieldEnsemble} [ensemble] */
  function context(seats,ensemble=defaults){
    const lead=source(seats,'melody'),melody=setup(lead),rhythm=setup(source(seats,'drums')),desk=setup(source(seats,'production'));
    const key=melody.key,scale=melody.scale,steps=M.scaleSteps(scale)||[0,7];
    const blend=seats.find(s=>s.role==='drums')?.blend,beat=blend&&ordered(blend);
    const left=beat?setup(beat.from):rhythm,right=beat?setup(beat.to):rhythm,t=(beat?.amount||0)/100;
    const bpm=clamp(mix(left.bpm,right.bpm,t),40,240),swing=mix(left.swing,right.swing,t);
    // Different accompaniment sources can have different common tones.
    // A third lost in one chord part needn't be lost in every other part.
    /** @type {Map<string,number[]>} */
    const anchors=new Map();
    if(ensemble.shared)for(const seat of seats){
      if(!['bass','harmony'].includes(seat.role))continue;
      for(const name of seat.blend?[seat.blend.from,seat.blend.to]:[seat.genre]){
        if(anchors.has(name))continue;
        const other=setup(name),degrees=M.scaleSteps(other.scale)||[0,7];
        const common=steps.filter(d=>degrees.some(k=>Math.abs(interval(melody,d)-interval(other,k))<=22));
        anchors.set(name,common.length?common:[0]);
      }
    }
    return {key,scale,steps,bpm,swing,rhythm,melody,lead,desk,ensemble,anchors};
  }
  /** @param {FieldPart} part @param {number} bpm */
  const stretchOf=(part,bpm)=>(part.role==='voice'||part.role==='melody')&&
    bpm>part.sourceTempo*1.48?2:1;
  /** Read a half-open slice of a player's repeating score. A quarter is
   * four transport steps. Only subdivision changes (e.g. triplets) need
   * conversion. Never resize a bar to fit the other players.
   * @param {FieldPart} part @param {ReturnType<typeof context>} ctx @param {number} start @param {number} width */
  function notes(part,ctx,start,width){
    const {role,source,steps,key}=part;
    const rows=ctx.ensemble.form?part.written:part.rows;
    const drums=role==='drums',voice=role==='voice',solo=role==='melody'||voice;
    const {barSteps,cycleSteps}=clockFor(part,ctx);
    const ratio=barSteps/steps;
    const used=new Set();
    const home=ctx.key;
    // Keep a melodic gesture intact when it supplies the mode. Otherwise
    // transpose by the shortest interval and land on a compatible degree.
    const shift=pc(home-key+6)-6;
    const shared=ctx.anchors.get(source);
    const allowed=shared&&(role==='bass'||role==='harmony')?shared:ctx.steps;
    /** @param {number} n */
    function tune(n){
      const target=n+shift;
      if(role==='melody'&&source===ctx.lead)return target;
      // For bass behind a retuned melody, favour octave and fifth
      // anchors over sustained notes on displaced scale degrees.
      if(!shared&&role==='bass'&&ctx.melody.tuning&&allowed.includes(7)){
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
    for(let base=start-start%cycleSteps;base<start+width;base+=cycleSteps){
      const until=Math.min(rows.length,Math.ceil((start+width-base)/barSteps));
      for(let j=Math.max(0,Math.floor((start-base)/barSteps));j<until;j++){
        for(const a of rows[j]||[]){
          const at=a.s*ratio,step=clamp(Math.round(at),0,barSteps-1);
          const pos=j*barSteps+step,s=base+pos-start;
          if(pos>=cycleSteps||s<0||s>=width)continue;
          const n=drums?a.n:tune(a.n);
          const addr=s+'/'+(solo||role==='bass'?'one':n);
          if(used.has(addr))continue;
          used.add(addr);
          const l=drums?1:clamp(Math.round(a.l*ratio),1,Math.min(barSteps-step,cycleSteps-pos));
          const o=clamp(Math.round((at-step)*100+(a.o||0)*ratio),-45,45);
          const note=M.note({s,n:clamp(n,0,127),l,v:clamp(a.v,1,127),o,a:a.a||0,g:a.g||0});
          if(voice)note.w='ah';
          line.push(note);
        }
      }
    }
    line.sort((a,b)=>a.s-b.s);
    if(solo)line.forEach((n,i)=>{
      const next=line[i+1];
      if(next)n.l=Math.min(n.l||1,next.s-n.s);
    });
    return line;
  }
  // Merge in musical time, after transposition and meter conversion. A
  // shared attack keeps its strength. Unique attacks enter as ghost notes.
  // On pitched collisions keep a whole voicing or syllable together, handing
  // more attacks to the second player as its share grows. Stable across takes.
  /** @param {FieldSeat} seat @param {ReturnType<typeof context>} ctx @param {number} start @param {number} width */
  function phrase(seat,ctx,start,width){
    if(seat.transfer?.mode==='translate'){
      const source=notes(part(seat),ctx,start,width),target=notes(player(seat),ctx,start,width);
      const share=seat.transfer.amount/100;
      // Keep every pitch and the order of attacks. Lean toward the nearest
      // accent in the destination performance, including its microtiming.
      for(const n of source){
        const h=target.reduce((a,b)=>Math.abs(b.s-n.s)<Math.abs(a.s-n.s)?b:a,target[0]||n);
        n.v=mix(n.v??90,h.v??90,share);
        n.o=mix(n.o||0,clamp((h.s-n.s)*24+(h.o||0),-10,10),share);
        n.l=clamp(mix(n.l??1,h.l??1,share),1,width-n.s);
      }
      return source;
    }
    const pair=seat.blend;
    if(!pair||pair.amount===0||pair.amount===100)return notes(part(seat),ctx,start,width);
    const {from,to,amount}=ordered(pair),t=amount/100;
    const drum=seat.role==='drums';
    /** @param {string} genre */
    function attacks(genre){
      /** @type {Map<number,Note[]>} */
      const out=new Map();
      for(const n of notes(part({...seat,genre}),ctx,start,width)){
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
      const useRight=((start+k)*.61803398875+.25)%1<t;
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
  /** @param {FieldPart} p @param {ReturnType<typeof context>} ctx */
  function clockFor(p,ctx){
    const stretch=stretchOf(p,ctx.bpm),barSteps=p.timing.transport*stretch;
    const cycleSteps=p.timing.loopSteps?Math.round(p.timing.loopSteps*barSteps/p.steps):(ctx.ensemble.form?p.written:p.rows).length*barSteps;
    return {...p.timing,stretch,barSteps,cycleSteps};
  }
  /** @param {FieldSeat} seat @param {ReturnType<typeof context>} ctx */
  function clockOf(seat,ctx){return clockFor(part(seat),ctx);}
  /** The lead sets the conversation windows. Find the first common
   * return in elapsed steps, including both sides of a crossfade. For
   * longer coincidences render the full live horizon without a restart.
   * @param {FieldSeat[]} seats @param {ReturnType<typeof context>} ctx */
  function layout(seats,ctx){
    const singer=seats.find(s=>s.role==='voice'&&!s.mute);
    const melody=seats.find(s=>s.role==='melody');
    const lead=singer||melody;
    const width=lead?clockOf(lead,ctx).transport:16;
    let steps=16;
    /** @param {number} duration */
    function include(duration){
      if(duration&&steps<previewBars*16)steps=steps/gcd(steps,duration)*duration;
    }
    const cycles=[];
    let independent=false;
    for(const s of seats){
      if(s.role==='production'||s.transfer?.audio)continue;
      const b=s.blend;
      for(const genre of b&&b.amount>0&&b.amount<100?[b.from,b.to]:[s.genre]){
        const time=clockOf({...s,genre},ctx);
        if(s===lead&&genre===s.genre)include(time.bars*time.barSteps);
        if(s.role==='drums')include(time.drumBars*time.barSteps);
        if((s===lead||s.role==='drums')&&genre===s.genre)include(time.rhythmBars*time.barSteps);
        if(time.loopSteps||time.transport!==16)independent=true;
        cycles.push(time.cycleSteps);
      }
    }
    // In a shared meter the conductor can repeat a backing excerpt
    // with the phrase. Across meters even that backing has its own phase.
    if(independent)cycles.forEach(include);
    const phrase=lead?clockOf(lead,ctx).bars*clockOf(lead,ctx).stretch:0;
    // Land near three minutes at this tempo, at a complete phrase
    // and storage boundary even when those are different lengths.
    const sentence=width*(phrase||1);
    const block=sentence/gcd(16,sentence);
    const target=block*Math.max(1,Math.round(.75*ctx.bpm/block));
    return {width,phrase,bars:Math.min(previewBars,ctx.ensemble.form?target:windowSize(steps/16))};
  }
  /** @param {FieldSeat[]} seats @param {ReturnType<typeof context>} ctx */
  function period(seats,ctx){return layout(seats,ctx).bars;}
  // Arrange in the lead's meter. Every pitch, drum pad, voicing and
  // syllable belongs to its own player.
  /** @param {FieldSeat[]} seats @param {ReturnType<typeof context>} ctx @param {number} bar @param {boolean} dialogue @param {number} width */
  function arrange(seats,ctx,bar,dialogue,width){
    const players=seats.map((seat,i)=>{
      const line=seat.mute||seat.role==='production'||seat.transfer?.audio?[]:phrase(seat,ctx,bar*width,width);
      const starts=[...new Set(line.map(n=>n.s))];
      return {i,role:seat.role,line,starts};
    });
    // Two sources can write a break at the same time. Only a single
    // live player needs a fallback during an extended solo rest.
    if(ctx.ensemble.form&&players.every(p=>!p.line.length)){
      const solo=seats.flatMap((s,i)=>!s.mute&&s.role!=='production'&&!s.transfer?.audio?[i]:[]);
      const index=solo[0],seat=index==null?null:seats[index],p=index==null?null:players[index];
      if(solo.length===1&&seat&&p){
        p.line=phrase(seat,{...ctx,ensemble:{...ctx.ensemble,form:false}},bar*width,width);
        p.starts=[...new Set(p.line.map(n=>n.s))];
      }
    }
    const active=players.filter(p=>p.line.length);
    const pulse=active.find(p=>p.role==='drums')||active.find(p=>p.role==='bass');
    // Prefer the singer or tune. Within a role, let the part with more
    // independent attacks ask the question, rather than counting chord tones.
    const order=['voice','melody','harmony','bass'];
    const pitched=active.filter(p=>p.role!=='drums').sort((a,b)=>
      order.indexOf(a.role)-order.indexOf(b.role)||b.starts.length-a.starts.length);
    const [first,second]=pitched;
    /** @type {number[]} */
    const echo=[];
    const turn={pulse:pulse?.i??-1,lead:first?.i??-1,answer:-1,step:-1,echo,
      basis:'open',bars:0,position:0};
    const seat=first&&seats[first.i];
    if(!seat||!first||first.role==='bass')return {players,turn};
    const time=clockOf(seat,ctx);
    turn.basis=time.basis;
    turn.bars=time.bars*time.stretch;
    turn.position=turn.bars?Math.floor(bar*width/time.transport)%turn.bars:0;
    if(!dialogue||!second)return {players,turn};
    if(time.turns){
      // A written group answer owns whole bars. Keep the lead audible
      // when there's nobody above the bass to take the response.
      if(turn.position>=time.turns[0]*time.stretch&&second.role!=='bass'){
        turn.answer=second.i;turn.step=second.starts[0]??0;
        first.line=[];
      }
      return {players,turn};
    }
    const closing=turn.bars>0&&turn.position===turn.bars-1;
    const middle=turn.bars>2&&turn.position+1===Math.ceil(turn.bars/2);
    if(turn.bars>1&&!turn.position)return {players,turn};
    const starts=time.starts.map(s=>Math.round(s*width/time.steps));
    const landing=starts.filter(s=>s>0).reduce((x,y)=>Math.abs(y-width/2)<Math.abs(x-width/2)?y:x,starts[1]??width/2);
    // Let the accompaniment pose the question at a phrase ending.
    const held=first.line.some(n=>n.s>=landing&&(n.l||1)>=4);
    if(closing&&held&&second.role!=='bass'&&second.starts.some(s=>s<landing)){
      pitched[0]=second;pitched[1]=first;
    }
    const lead=pitched[0];if(!lead)return {players,turn};

    // Look for a real entrance near a breath or accent. Prefer an upper
    // voice. The bass can answer too, without losing the groove underneath.
    const partners=pitched.slice(1).flatMap(p=>{
      const doubles=p.starts.filter(s=>p.line.some(a=>a.s===s&&lead.line.some(b=>b.s===s&&!pc(a.n-b.n)))).length;
      const parallel=doubles>=2&&doubles*3>=2*Math.max(p.starts.length,lead.starts.length);
      // Leave the opening statement intact. Trade on phrase endings;
      // separate parallel lines earlier if they shadow one another.
      if(turn.bars&&!closing&&!middle&&(!parallel||p.role==='bass'))return [];
      return p.starts.filter(s=>s>=Math.max(1,landing-2)&&s<width-1).map(step=>{
        const before=lead.line.filter(n=>n.s<step);
        if(!before.length||!lead.line.some(n=>n.s+(n.l||1)>step))return null;
        const attacks=p.starts.filter(s=>s>=step).length;
        if(p.role==='bass'&&attacks<2)return null;
        const end=Math.max(...before.map(n=>n.s+(n.l||1)));
        const gap=step-end;
        // No reliable period? Only enter at an audible breath. In free
        // time never impose a recurring cutoff on a sustained phrase.
        if(!turn.bars&&gap<2)return null;
        // Prefer a landing on the other genre's strongest local beat.
        const accent=Math.max(0,...(pulse?.line||[]).filter(n=>n.s===step).map(n=>n.v??90));
        const strength=Math.max(...p.line.filter(n=>n.s===step).map(n=>n.v??90));
        const score=(p.role==='bass'?-8:0)+Math.min(3,attacks)+(strength+accent)/64+
          (gap>=0?2:0)-Math.abs(gap)*.4-Math.abs(step-landing)*.45+(starts.includes(step) ? .5 : 0);
        return {p,step,score};
      });
    });
    const choice=partners.filter(x=>x!==null).sort((a,b)=>b.score-a.score)[0];
    if(!choice)return {players,turn};
    const {p,step}=choice;
    turn.lead=lead.i;turn.answer=p.i;turn.step=step;
    // Keep the call, then clear the floor. Don't cut through a chord
    // note by note. Preserve a bass player's opening and the whole kit.
    lead.line=lead.line.filter(n=>n.s<step);
    for(const n of lead.line)n.l=Math.min(n.l||1,step-n.s);
    if(p.role!=='bass')p.line=p.line.filter(n=>n.s>=step);
    // When the reply has room, repeat the call's opening rhythm on
    // its own pitches. Move whole attacks together, including chord
    // tones. Leave cadences, bass patterns and later ornaments intact.
    if(p.role!=='bass'&&!held&&(middle||closing)){
      const call=lead.starts.filter(s=>s<step);
      const reply=p.starts.filter(s=>s>=step);
      const count=Math.min(3,call.length,reply.length);
      const echo=call.slice(0,count).map(s=>step+s-(call[0]??0));
      if(count>=2&&(echo.at(-1)??width)<(reply[count]??width)&&echo.some((s,i)=>s!==reply[i])){
        turn.echo=echo;
        for(const n of p.line){
          const i=reply.indexOf(n.s),at=echo[i];
          if(at==null)continue;
          n.s=at;
          n.l=Math.min(n.l||1,(echo[i+1]??reply[i+1]??width)-at);
        }
      }
    }
    for(const n of p.line)if(n.s>=step)n.v=clamp(Math.round((n.v??90)*(n.s===step?1.32:1.17)),1,127);
    return {players,turn};
  }
  /** Pack the attacks into Stellate storage bars only after all players
   * have performed. A sustained note can ring over any packing boundary.
   * @param {FieldSeat[]} seats @param {ReturnType<typeof context>} ctx @param {boolean} trade */
  function makeChart(seats,ctx,trade){
    const {width,bars,phrase}=layout(seats,ctx);
    const config=ctx.ensemble;
    const scale=ctx.steps.map(step=>pc(ctx.key+step));
    const practices=seats.map(s=>B.genre(s.genre)?.practice||'');
    const count=Math.ceil(bars*16/width);
    const shape=config.form?W.S88FieldForm.create({bars:count,width,phrase,scale,
      sections:score(ctx.lead).band.form.map(f=>({name:f.label||f.role,role:f.role,bars:f.bars,level:f.level,with:f.with}))}):null;
    /** @returns {Note[][][]} */
    const empty=()=>seats.map(()=>Array.from({length:bars},()=>[]));
    const lines=empty(),original=shape||config.mode!=='off'?empty():lines;
    /** @param {Note[][][]} dest @param {ReturnType<typeof arrange>} frame @param {number} i */
    function pack(dest,frame,i){
      for(const player of frame.players)for(const n of player.line){
        const at=i*width+n.s;
        dest[player.i]?.[Math.floor(at/16)]?.push({...n,s:at%16});
      }
    }
    // Rank a chosen duet over its whole cycle. Use one response through
    // the rests and phrase boundaries, including on replay and export.
    const frames=Array.from({length:count},(_,i)=>arrange(seats,ctx,i,trade,width));
    const scales=seats.map(s=>s.role==='harmony'||s.role==='bass'?
      ctx.anchors.get(s.genre)?.map(d=>pc(ctx.key+d)):undefined);
    const silent=[config.leader,config.partner].some(i=>{
      const seat=seats[i];
      return seat&&seat.role!=='production'&&(seat.motion?
        seat.motion.points.every(p=>p.y===1):nominal(seat,seats).y===1);
    });
    const options={silent,mode:config.mode,amount:config.amount,from:config.leader,to:config.partner,
      bar:0,width,practices,scale,scales,register};
    const ranking=W.S88FieldRelations.rank(frames,options);
    const best=ranking[0];
    const mode=config.mode==='auto'&&best?(best.changed?best.mode:'off'):config.mode;
    const turns=frames.map((frame,i)=>{
      if(original!==lines)pack(original,frame,i);
      const link=mode==='off'?null:W.S88FieldRelations.apply(frame,{...options,mode,bar:i});
      const memory=shape?.(frame,i);
      // An ornament, imitation or recalled motif must obey the player's
      // register and common-tone policy too.
      if(shape||link?.changed)for(const p of frame.players){
        const seat=seats[p.i];
        if(!seat||p.role==='drums')continue;
        const shared=ctx.anchors.get(seat.genre);
        for(const n of p.line){
          if(shared&&(p.role==='harmony'||p.role==='bass')){
            const distance=(/** @type {number} */ d)=>pc(ctx.key+d-n.n+6)-6;
            n.n+=shared.map(distance).reduce((a,b)=>Math.abs(a)<=Math.abs(b)?a:b);
          }
          n.n=clamp(n.n,0,127);
          if(p.role==='voice')n.w='ah';
        }
      }
      pack(lines,frame,i);
      return {...frame.turn,...link&&{link},...memory&&{memory}};
    });
    const quality=W.S88FieldQuality.assess({lines,original,roles:seats.map(s=>s.role),width,phrase,practices});
    return {bars,width,turns,lines,quality,ranking};
  }
  // Live playback and map inspection share the same score.
  // Cache only the current band. A take can revisit a bar at any phase.
  let last='';
  /** @type {ReturnType<typeof makeChart>|undefined} */
  let chart;
  /** @param {FieldSeat[]} seats @param {ReturnType<typeof context>} ctx @param {boolean} dialogue */
  function ensemble(seats,ctx,dialogue){
    const key=JSON.stringify([seats,dialogue,ctx.ensemble]);
    if(!chart||key!==last){
      // A muted player still belongs to the arrangement. Dropping the
      // drums for a break mustn't reset how the upper voices interact.
      const sources=new Set(seats.filter(s=>s.role!=='production').flatMap(({genre,blend})=>
        blend&&blend.amount>0&&blend.amount<100?[blend.from,blend.to]:[genre]));
      const trade=dialogue&&sources.size>1&&!seats.some(s=>s.transfer);
      chart=makeChart(seats,ctx,trade);
      last=key;
    }
    return chart;
  }
  // Write only changes, held until the next downbeat. These are normal
  // song lanes, so seeking, export and reopening use the same values.
  /** @param {Song} song @param {string} param @param {{bar:number,value:number,moving?:boolean}[]} steps
   * @param {number} [track] @param {number} [lo] @param {number} [hi] @param {string} [title] */
  function lane(song,param,steps,track,lo=0,hi=100,title=param){
    const points=steps.flatMap(({bar,value,moving},i)=>i&&!moving&&!steps[i-1]?.moving&&steps[i-1]?.value===value?[]:
      [{bar,val:(value-lo)/(hi-lo),curve:moving?'linear':'step'}]);
    if(points.length<2)return;
    const module=track==null&&param!=='swing'?'master':'';
    const name=track==null?title:(song.tracks[track]?.name||'')+' '+title;
    (song.automation??=[]).push({id:'pg-'+(track??module)+'-'+param,name:name.slice(0,32),
      target:{module,...(track==null?{}:{track}),param,lo,hi,label:title.slice(0,24)},mode:'override',on:1,points});
  }
  /** @param {Song} song @param {FieldSpan[]} spans */
  function printDesk(song,spans){
    const defaults=song.mix;
    let bar=0;
    const rows=spans.map(span=>{
      const seat=span.seats.find(s=>s.role==='production'&&!s.mute);
      const master=seat?production(seat).master:{};
      const row={bar,swing:context(span.seats).swing,mix:{...defaults,...master},
        micro:seat?setup(seat.genre).micro:undefined};
      bar+=span.bars;
      return row;
    });
    const first=rows[0];if(!first)return;
    song.mix=structuredClone(first.mix);
    if(rows.length===1){
      if(first.micro)song.micro=structuredClone(first.micro);
      return;
    }
    for(const key of /** @type {const} */ (['glue','tape','monoHz'])){
      lane(song,key,rows.map(r=>({bar:r.bar,value:r.mix[key]??0})),undefined,
        key==='monoHz'?40:0,key==='monoHz'?300:100);
    }
    lane(song,'swing',rows.map(r=>({bar:r.bar,value:r.swing})),undefined,50,75);

    // Share slots across compatible chains, including different settings
    // of one vinyl program. Absent chains run dry. Keep serial order.
    /** @type {Insert[]} */
    const slots=[];
    /** @type {MicroProg[]} */
    const programs=[];
    const chains=rows.map(({mix,micro})=>{
      /** @type {Map<number,Insert>} */
      const active=new Map();
      let after=-1;
      for(const fx of mix.inserts||[]){
        let prog=fx.prog;
        if(fx.type==='USER'){
          const program=micro?.[prog];if(!program)continue;
          prog=programs.findIndex(p=>p===program||JSON.stringify(p)===JSON.stringify(program));
          if(prog<0)prog=programs.push(program)-1;
        }
        let i=slots.findIndex((x,k)=>k>after&&x.type===fx.type&&x.prog===prog&&x.mode===fx.mode);
        if(i<0)i=slots.push({...fx,prog})-1;
        active.set(i,fx);after=i;
      }
      return active;
    });
    if(slots.length>15||programs.length>64)throw new TakeFull(msg('pg-cap'));
    if(programs.length)song.micro=structuredClone(programs);
    if(!slots.length)return;
    song.mix.inserts=structuredClone(slots);
    for(const [i,fx] of song.mix.inserts.entries()){
      fx.mix=chains[0]?.get(i)?.mix??0;
      const prefix='insert:'+i+':';
      const title=fx.type==='USER'?programs[fx.prog]?.name||fx.type:fx.type;
      lane(song,prefix+'mix',rows.map((r,k)=>({bar:r.bar,value:chains[k]?.get(i)?.mix??0})),
        undefined,0,100,title+' Mix');
      fx.p.forEach((v,j)=>{
        if(!chains.some(c=>(c.get(i)?.p[j]??v)!==v))return;
        const knob=W.S88D.insertParams(fx,song)[j]?.label||'P'+(j+1);
        lane(song,prefix+j,rows.map((r,k)=>({bar:r.bar,value:chains[k]?.get(i)?.p[j]??v})),
          undefined,0,100,title+' '+knob);
      });
    }
  }
  // Both live and recorded playback compile the same bar snapshots. Use
  // ordinary sections, editable patterns, native sound changes and tempo.
  // During a drag, check the same allocations without copying patches
  // and writing all the notes of the previous bars again.
  /** @param {FieldSpan[]} spans @param {boolean} [loop] @param {number} [tonic] @param {number} [budget] */
  function build(spans,loop=false,tonic,budget=0){
    try{return compile(spans,loop,tonic,budget,false);}
    catch(e){
      if(!(e instanceof ChannelsFull)||loop)throw e;
      // A long take can use up the channels just switching between
      // tunings. Keep the pitches as editable per-note bends in that case.
      return compile(spans,false,tonic,budget,true);
    }
  }
  /** @param {FieldSeat|undefined} production */
  function weights(production){
    if(!production||production.mute)return [];
    const pair=production.blend&&ordered(production.blend);
    return pair?[{name:pair.from,weight:1-pair.amount/100},{name:pair.to,weight:pair.amount/100}]:
      [{name:production.genre,weight:1}];
  }
  /** @param {FieldSeat} seat @param {FieldSeat[]} seats */
  function nominal(seat,seats,sources=weights(seats.find(s=>s.role==='production'))){
    if(seat.role==='production')throw Error('A desk has no player position');
    const drum=seat.role==='drums',reel=seat.transfer?.audio;
    // Use the producer's Smart Mix role targets on the live faders.
    // Blend in dB and print the resulting fader, including sound changes.
    const role=seat.role==='melody'?'lead':seat.role==='harmony'?'keys':seat.role;
    const db=sources.reduce((sum,d)=>sum+d.weight*(setup(d.name).balance?.[role]??0),0);
    // Leave room around a recorded phrase. The engine gains on two
    // successive faders (print and playback) compound in decibels.
    const sampled=seats.some(p=>p.transfer?.audio&&!p.mute);
    const trim=!sampled||seat.pin?1:reel?1.46:drum?.76:seat.role==='bass'?.69:1;
    const level=clamp(Math.round(fader(seat)*trim*(seat.copy ? .72 : 1)*10**(db/20)),0,sampled&&!seat.pin&&drum?74:100);
    const pan=reel?0:seat.copy?34:panOf(seat.role);
    return {x:pan/100,y:1-level/50};
  }
  /** @param {FieldSpan[]} spans @param {boolean} loop @param {number|undefined} tonic @param {number} budget @param {boolean} compact */
  function compile(spans,loop,tonic,budget,compact){
    const first=spans[0];if(!first)throw Error('Empty journey');
    const ctx=context(first.seats,first.ensemble),song=M.initSong(1);
    song.name=msg('pg-title');song.key=tonic??ctx.key;song.scale=ctx.scale;song.bpm=ctx.bpm;
    song.swing=ctx.swing;song.swingDiv=ctx.rhythm.swingDiv||16;
    song.master=79;song.tempo=[];song.scenes=[];song.sections=[];song.buses=[];
    printDesk(song,spans);
    /** @type {{bar:number,point:PlayPoint,moving:boolean}[][]} */
    const mixes=[];
    /** @type {{bar:number,sends:Map<number,number>}[][]} */
    const routes=[];
    const oneTone=spans.every(x=>source(x.seats,'melody')===ctx.lead);
    if(oneTone&&ctx.melody.tuning)song.tuning=structuredClone(ctx.melody.tuning);
    /** @type {Map<string,number>} */
    const tracks=new Map(),returns=new Map();
    /** @type {string[][]} */
    const sounds=[];
    const template=song.tracks[0];if(!template)throw Error('Missing track');
    song.tracks=[];
    let elapsed=0,bpm=ctx.bpm,printBars=0,printBank=0;
    // A pattern holds at most 256 steps. Keep the continuous score
    // and split only its storage, reusing scenes on later returns.
    const pages=loop?spans.flatMap(s=>split(s,patternLimit)):spans;
    for(const [k,span] of pages.entries()){
      const {seats,start,bars}=span,c=context(seats,span.ensemble),id='s'+(k+1);
      const chart=budget?null:ensemble(seats,c,span.dialogue);
      if(c.bpm!==bpm){if(!song.tempo.length)song.tempo.push({bar:0,bpm});bpm=c.bpm;song.tempo.push({bar:elapsed,bpm});}
      const production=seats.find(s=>s.role==='production');
      const desk=production?.mute?null:c.desk;
      const sources=weights(production);
      // A shared return needs just one bus, even when both ends of the
      // crossfade feed it. Only combine identical processors and settings.
      const routing=sources.filter(d=>d.weight>0).flatMap(({name,weight})=>(setup(name).buses||[]).slice(0,3).map((bus,j)=>{
        const key=JSON.stringify(bus);
        let dest=returns.get(key);
        if(dest==null){
          if(song.buses.length>=M.MAX_BUSES)throw new TakeFull(msg('pg-cap'));
          dest=song.buses.length;returns.set(key,dest);song.buses.push(budget?bus:structuredClone(bus));
        }
        return {dest,j,weight,source:setup(name)};
      }));
      const pats=song.tracks.map(()=>-1),program=song.tracks.map(()=>-1),vowel=song.tracks.map(()=>'');
      for(const [i,seat] of seats.entries()){
        if(seat.role==='production')continue;
        const drum=seat.role==='drums';
        const tuned=drum?null:c.melody.tuning||null;
        const bend=compact&&!oneTone?tuned:null;
        const tuning=bend?null:tuned;
        const chair=Math.min(3,roles.indexOf(seat.role));
        const reel=seat.transfer?.audio;
        const inserts=reel?[]:desk?.members[chair]?.inserts||[];
        // A reel can make four slices per bar. Reserve another audio
        // channel before the track's 256-clip limit, including preflight.
        if(!loop&&reel){
          if(printBars+bars>limit){printBank++;printBars=0;}
          printBars+=bars;
        }
        const channel=JSON.stringify([seat.role,!!seat.copy,tuning,inserts,reel?printBank+1:0]);
        /** @type {Map<number,number>} */
        const sends=new Map();
        for(const {dest,j,weight,source} of routing){
          const amount=source.members[chair]?.sends?.[j]??(drum?8:25);
          sends.set(dest,(sends.get(dest)||0)+weight*Math.min(68,amount));
        }
        // An extended kit may play upper pads even when the smaller kit
        // leads the blend. Bundle those pads with this sound, or the engine
        // will wrap the hits onto unrelated drums.
        let extra='';
        if(drum&&seat.blend&&seat.blend.amount>0&&seat.blend.amount<100){
          const genre=seat.genre===seat.blend.from?seat.blend.to:seat.blend.from;
          if(padCount({...seat,genre})>padCount(seat))extra=genre;
        }
        const voice=(seat.sound|| (seat.role==='voice'?'ah':seat.transfer?.to||seat.genre))+(extra?'/'+extra:'');
        let t=tracks.get(channel);
        const known=t==null?undefined:sounds[t];
        if(known&&known.length>M.MAX_SOUNDS&&!known.includes(voice))t=undefined;
        if(t==null){
          t=sounds.length;
          if(t>=(budget||M.MAX_TRACKS))throw new ChannelsFull(msg('pg-cap'));
          tracks.set(channel,t);sounds.push([]);
        }
        const list=sounds[t];if(!list)throw Error('Missing sound list');
        let slot=list.indexOf(voice);
        const fresh=slot<0;
        if(fresh)slot=list.push(voice)-1;
        const base=nominal(seat,seats,sources);
        const pos=seat.motion?follow(seat.motion,start):base;
        if(!loop||!k){
          const rows=mixes[t]??=[];
          const count=loop?previewBars:bars;
          for(let j=0;j<(seat.motion?count:1);j++){
            const at=start+j;
            rows.push({bar:elapsed+j,point:seat.motion?follow(seat.motion,at):base,moving:!!seat.motion});
          }
          if(seat.motion&&!loop&&k===pages.length-1&&rows.length<256)
            rows.push({bar:elapsed+bars,point:follow(seat.motion,start+bars),moving:true});
        }
        (routes[t]??=[]).push({bar:elapsed,sends});
        if(budget)continue;
        const v=player(seat);
        let kit=v.kit??null;
        if(kit&&extra)kit=kit.concat(part({...seat,genre:extra}).kit?.slice(kit.length)||[]);
        if(fresh&&!slot){
          const tr=structuredClone(template);
          tr.name=(label(seat.role)+(seat.copy?' 2':'')).slice(0,24);
          tr.mode=reel?4:drum?3:seat.role==='harmony'?0:1;tr.follow='OFF';tr.color=M.COLORS[i%8]||'GREEN';
          tr.patch=structuredClone(v.patch);tr.kit=structuredClone(kit);
          tr.pan=Math.round(pos.x*100);tr.level=Math.round((1-pos.y)*50);
          tr.patterns=[];tr.sounds=[];tr.sends=[];
          if(!oneTone&&tuning)tr.tuning=structuredClone(tuning);
          tr.inserts=structuredClone(inserts);
          song.tracks.push(tr);
        }
        const tr=song.tracks[t];if(!tr)throw Error('Missing channel');
        if(fresh&&slot){
          tr.sounds?.push({name:(seat.sound||seat.genre).slice(0,24),patch:structuredClone(v.patch),kit:structuredClone(kit)});
        }
        program[t]=slot;vowel[t]=seat.role==='voice'?'AH':'';
        const shift=pc(song.key-c.key+6)-6;
        if(reel){
          tr.name=seat.genre.slice(0,24);
          const kit=seats.find(s=>s.role==='drums');
          const clips=tr.clips??=[];
          if(!seat.mute&&(!loop||!k))for(let j=0;j<(loop?limit:bars);j++){
            const b=((span.offset??start)+j)%(chart?.bars||excerpt);
            clips.push(...slices(reel,seat.transfer?.amount||0,kit?phrase(kit,c,b*16,16):[],b,((span.offset??elapsed)+j)*16,shift));
          }
          continue;
        }
        const backing=seat.role==='bass'&&!seat.copy&&!seat.pin?seats.find(s=>s.transfer&&!s.mute)?.transfer?.audio:null;
        const pattern=M.newPattern((seat.blend?describe(seat.blend):seat.genre).slice(0,24),bars*16);
        if(!seat.mute)for(let j=0;j<bars;j++){
          for(const source of chart?.lines[i]?.[(start+j)%chart.bars]||[]){
            const note={...source};
            const root=backing?.cues[(start+j)%4]?.root;
            if(root!=null)note.n+=pc(root-note.n+6)-6;
            note.s+=j*16;
            if(!drum)note.n=register(seat.role,note.n+pc(song.key-c.key+6)-6);
            if(bend){
              const pitch=W.S88TuningLine.keyPitch(bend,song.key,note.n);
              if(pitch==null)continue;
              if(Math.abs(pitch-note.n)>1e-6)note.x={b:[0,pitch-note.n]};
            }
            pattern.notes.push(note);
          }
        }
        pats[t]=tr.patterns.push(pattern)-1;
      }
      song.scenes.push({id,name:msg('pg-part',{n:k+1}),color:M.COLORS[k%8]||'GREEN',pats,prog:'p1'});
      song.sections.push({scene:id,bars:loop&&pages.length===1?previewBars:bars,pc:program,vowel});
      elapsed+=bars;
    }
    if(loop&&pages.length>1){
      for(let i=0;elapsed<previewBars;i++){
        const page=song.sections[i%pages.length];
        if(!page)throw Error('Missing playback section');
        const bars=Math.min(page.bars,previewBars-elapsed);
        song.sections.push({...page,bars});
        elapsed+=bars;
      }
    }
    mixes.forEach((steps,t)=>{
      lane(song,'level',steps.map(({bar,point,moving})=>({bar,moving,value:Math.round((1-point.y)*50)})),t);
      if(steps.some(s=>s.moving))
        lane(song,'pan',steps.map(({bar,point,moving})=>({bar,moving,value:Math.round(point.x*100)})),t,-100,100);
    });
    // Pattern send lanes address A–C only. A take can visit sixteen
    // returns. Use the full-resolution mixer path, closing old sends
    // explicitly when the next desk routes to a different bus.
    routes.forEach((rows,t)=>{
      const tr=song.tracks[t];
      song.buses.forEach((_,dest)=>{
        const steps=rows.map(r=>({bar:r.bar,value:Math.round(r.sends.get(dest)??0)}));
        if(tr?.sends&&steps[0]?.value){
          while(tr.sends.length<=dest)tr.sends.push(0);
          tr.sends[dest]=steps[0].value;
        }
        lane(song,'send'+String.fromCharCode(65+dest),steps,t);
      });
    });
    if((song.automation?.length??0)>64)throw new TakeFull(msg('pg-cap'));
    // Channels may be introduced halfway through a take.
    for(const tr of song.tracks)if(!tr.patterns.length)tr.patterns=[M.newPattern('–',16)];
    for(const scene of song.scenes)while(scene.pats.length<song.tracks.length)scene.pats.push(-1);
    return song;
  }
  return {nominal,reroll,build,ensemble,period,clockOf,print,part:player,context,production,productionPair,producer};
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
      const fields=[p.name,p.tradition,p.tag,p.tone,p.tuning,...p.production,String(p.year)];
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
  // Empty selection means the whole band. Selection is editor state, never a take.
  /** @type {number[]} */
  let selection=[];
  const selected=()=>selection.filter(i=>!!seats[i]);
  /** @param {number} j */
  const picked=j=>!selected().length||selection.includes(j);
  /** @param {FieldSeat} s @param {number} j */
  const playable=(s,j)=>picked(j)&&!s.pin&&s.role!=='production'&&!s.transfer?.audio;
  let dialogue=true,ensemble={...defaults},capacity=limit;
  /** @type {FieldBand[]} */
  const undo=[];
  /** @type {FieldFrame[]} */
  let frames=[];
  /** @type {{i:number;at:number;names:string[]}|null} */
  let path=null;
  let revision=0,windowBar=0;
  let owned='',writing=false,review=false,start=0,length=0,message='',phase=0;
  const playing=()=>!!owned&&M.song.id===owned&&!!A.designGenreHearing();
  const bar=()=>Math.max(0,Math.floor(clock()/16));
  function viewing(){
    if(review){
      const at=bar();
      for(let i=frames.length-1;i>=0;i--){const f=frames[i];if(f&&f.bar<=at)return f;}
    }
    return {seats,dialogue,ensemble};
  }
  const view=()=>review?viewing().seats:seats;
  const stepInBar=()=>playing()?Math.max(0,Math.floor(clock()))%16:0;
  const measure=()=>(playing()?bar():0)+(review?phase:0);
  /** @param {FieldSeat[]} next @param {FieldFrame[]} [take] @param {boolean} [trade] */
  function play(next,take=frames,trade=dialogue,settings=ensemble){
    // Tonic and swing subdivision are song-wide. Hold both while
    // recording so the live groove matches the saved song.
    const opening=writing&&take[0]?band.context(take[0].seats):null;
    // A fresh transport starts each loop at its first dot. A live edit
    // keeps the other players' phases and cues this stroke next bar.
    if(!playing())for(const s of next)if(s.motion)s.motion={...s.motion,start:0};
    const cycle=band.period(next,band.context(next,settings));
    // Sample clips are absolute and cover only the next 64 bars. Slide
    // that window independently, even during a much longer score.
    windowBar=playing()?Math.floor(bar()/excerpt)*excerpt:0;
    const song=band.build([{start:0,bars:cycle,seats:next,ensemble:settings,dialogue:trade,offset:windowBar}],true,opening?.key);
    if(opening)song.swingDiv=opening.rhythm.swingDiv||16;
    A.playgroundHear(song,false);owned=String(M.song.id);review=false;
  }
  function stop(){
    revision++;
    if(playing())C.exec('design.genre.hearStop');
    owned='';writing=false;review=false;path=null;
  }
  /** @param {number} total @param {FieldFrame[]} take @param {number} [budget] */
  function recorded(total,take,budget=0){
    const spans=take.flatMap((f,k)=>{
      const bars=Math.min(total,take[k+1]?.bar??total)-f.bar;
      return bars>0?[{start:phase+f.bar,bars,seats:f.seats,dialogue:f.dialogue,ensemble:f.ensemble}]:[];
    });
    const pages=spans.flatMap(s=>split(s,capacity>limit?patternLimit:
      Math.min(patternLimit,band.period(s.seats,band.context(s.seats,s.ensemble)))));
    return band.build(pages,false,undefined,budget);
  }
  /** @param {FieldSeat[]} next @param {boolean} [remember] @param {boolean} [sound] @param {boolean} [everyone] @param {boolean} [trade] */
  function commit(next,remember=true,sound=true,everyone=false,trade=dialogue,settings=ensemble){
    const due=Math.max(0,bar()+1-start);
    let take=frames;
    if(writing&&sound&&due<capacity){
      take=frames.filter(f=>f.bar<due);
      take.push({bar:due,dialogue:trade,seats:structuredClone(next),ensemble:settings});
      // Every cue takes a scene. Reserve enough pages to finish the take.
      if(take.reduce((sum,f,i)=>sum+Math.ceil(((take[i+1]?.bar??capacity)-f.bar)/patternLimit),0)>64)
        throw new TakeFull(msg('pg-cap'));
      // Reject a move that cannot be saved before affecting playback.
      // A new desk can take a channel per musician. Leave enough room
      // for the rest of a full-band sweep, even with a new sound each bar.
      const desk=next.find(s=>s.role==='production');
      const moving=next.filter(s=>!s.pin&&s.role!=='voice'&&s.role!=='production').length;
      const reserve=due<limit&&everyone&&desk&&!desk.pin&&!desk.mute&&desk.genre!==seats.find(s=>s.role==='production')?.genre
        ?moving*Math.ceil((limit-due-1)/(M.MAX_SOUNDS+1)):0;
      recorded(due+1,take,Math.max(next.length,M.MAX_TRACKS-reserve));
    }
    if(sound)play(next,take,trade,settings);
    if(remember){undo.push({seats:structuredClone(seats),dialogue,ensemble});if(undo.length>96)undo.shift();}
    revision++;
    seats.splice(0,seats.length,...next);selection=selected();frames=take;dialogue=trade;ensemble=settings;
  }
  /** @param {Partial<FieldEnsemble>} change */
  function accepts(change){
    const v={...ensemble,...change};
    return !review&&relationships().includes(v.mode)&&Number.isInteger(v.amount)&&v.amount>=0&&v.amount<=100&&
      [v.leader,v.partner].every(i=>i===-1||Number.isInteger(i)&&seats[i]&&seats[i]?.role!=='production')&&
      (v.leader<0||v.leader!==v.partner);
  }
  /** @param {Partial<FieldEnsemble>} change */
  function conduct(change){
    if(!accepts(change))return;
    const next={...ensemble,...change};
    if(JSON.stringify(next)===JSON.stringify(ensemble))return;
    commit(seats,!gesture||gesture!==lastGesture,true,false,dialogue,next);
    if(path)queue(path.i,path.names);
    lastGesture=gesture;
  }
  /** @type {FieldSession['position']} */
  function position(i){
    const current=view(),s=current[i];
    if(!s||s.role==='production')return {x:0,y:0};
    const at=playing()?Math.max(0,clock()/16)+(review?phase:0):0;
    return s.motion?follow(s.motion,at):band.nominal(s,current);
  }
  /** @type {FieldSession['motion']} */
  function motion(i,points){
    tick();
    const next=structuredClone(seats),s=next[i];
    if(!s||!can('motion',i,'')||!validLoop(points)||(!points.length&&!s.motion))return;
    if(points.length)s.motion={start:playing()?bar()+1:0,points:points.map(({x,y})=>({x:Math.round(x*100)/100,y:Math.round(y*50)/50}))};
    else delete s.motion;
    commit(next);
  }
  let gesture='',lastGesture='';
  /** @param {number} i @param {string} name @param {boolean} [remember] @param {FieldBlend} [pair] */
  function place(i,name,remember=true,pair){
    const next=structuredClone(seats);
    const all=i===-1||i===-2&&!selected().length;
    for(const [j,s] of next.entries()){
      if(!s.pin&&(all||j===i||(i===-2&&picked(j))||(next[i]?.linked&&s.linked))){
        delete s.transfer;delete s.sound;s.genre=name;
        if(pair){
          s.blend=s.role==='production'&&all?band.productionPair(pair):pair;
          if(s.role==='production')s.genre=band.producer(s.blend);
        }else delete s.blend;
        if(j===i||i===-2&&!all&&s.role==='voice')s.mute=false;
      }
    }
    try{commit(next,remember,true,all);}
    catch(err){
      // Keep the music moving when a whole-band gesture would exhaust
      // the mixer. Never change an individual request behind the player's back.
      const at=seats.findIndex(s=>s.role==='production'),desk=seats[at];
      if(!(err instanceof TakeFull)||!writing||!all||!desk||desk.pin||
         !seats.some(s=>s!==desk&&!s.pin))throw err;
      next[at]={...desk,pin:true};
      commit(next,remember);
      message=msg('pg-desk-held');
    }
  }
  /** @type {FieldSession['blend']} */
  function blend(i,pair){
    tick();
    if(!can('place',i,pair.from)||!can('place',i,pair.to)||!Number.isInteger(pair.amount)||pair.amount<0||pair.amount>100)return;
    message='';path=null;
    place(i,dominant(pair),!gesture||gesture!==lastGesture,pair.from===pair.to?undefined:pair);
    lastGesture=gesture;
  }
  /** @type {FieldSession['transfer']} */
  async function transfer(mode,pair){
    tick();
    const index=seats.findIndex(s=>s.role==='melody'),old=seats[index]?.transfer;
    const same=old?.from===pair.from&&old.to===pair.to;
    const ticket=++revision,group=gesture;
    const next=structuredClone(seats),lead=next[index];
    if(!lead||lead.pin||review)return false;
    try{
      /** @type {FieldTransfer} */
      const spec={...pair,mode};
      if(mode==='sample'){
        message=msg('pg-printing');
        spec.audio=same&&old.audio||await band.print(pair);
        if(ticket!==revision||A.field!==session||review)return false;
      }
      if(!same||old.mode!==mode){
        for(const s of next)if(!s.pin){
          s.genre=s===lead?pair.from:pair.to;delete s.blend;delete s.sound;
          if(s.role==='harmony'||s===lead)s.mute=s!==lead&&mode==='sample';
        }
      }
      lead.transfer=spec;
      message='';path=null;
      commit(next,!group||group!==lastGesture);
      lastGesture=group;return true;
    }catch(e){
      if(ticket===revision)message=e instanceof Error?e.message:msg('pg-failed');
      return false;
    }
  }
  // Paths can wait for the next common downbeat. The engine applies
  // changes at the following storage bar, so queue one bar in advance.
  function rendezvous(){
    const state=viewing(),ctx=band.context(state.seats,state.ensemble);
    let steps=16;
    for(const s of state.seats){
      if(s.mute||s.role==='production'||s.transfer?.audio)continue;
      const b=s.blend;
      for(const genre of b&&b.amount>0&&b.amount<100?[b.from,b.to]:[s.genre]){
        const t=band.clockOf({...s,genre},ctx);
        if(t.free&&!t.loopSteps)continue;
        const span=t.loopSteps?t.cycleSteps:t.barSteps;
        steps=steps/gcd(steps,span)*span;
        if(steps>previewBars*16)return 0;
      }
    }
    return steps/16;
  }
  /** @param {number} i @param {string[]} names */
  function queue(i,names){
    const every=ensemble.meet?rendezvous():1;
    const at=every?Math.ceil((bar()+2)/every)*every-1:Infinity;
    if(names.length&&at>=previewBars){message=msg('pg-far');path=null;return;}
    path=names.length?{i,names,at}:null;
  }
  function tick(){
    if(!playing()){writing=false;review=false;path=null;return;}
    if(writing){
      length=clamp(Math.ceil(clock()/16-start),0,capacity);
      if(length>=capacity){writing=false;path=null;message=msg('pg-complete',{n:capacity});}
    }
    if(!review&&bar()>=windowBar+limit-excerpt&&seats.some(s=>s.transfer?.audio))play(seats);
    if(path&&bar()>=path.at){
      const {i,names}=path,name=names.shift();
      if(name&&!seats[i]?.pin){
        try{place(i,name,false);}catch{message=msg('pg-failed');path=null;return;}
      }
      queue(i,names);
    }
  }
  /** @type {FieldSession['can']} */
  function can(action,i,value){
    const s=seats[i];
    switch(action){
      case 'dialogue':return !review;
      case 'play':return !playing();
      case 'stop':return playing();
      case 'record':return !writing&&!review;
      case 'capture':return !writing&&!review&&ensemble.form;
      case 'finish':return writing;
      case 'listen':case 'keep':return !writing&&length>0&&!!frames.length;
      case 'undo':return !review&&!!undo.length;
      case 'select':return !review&&(!value||value.split(',').every(j=>/^\d+$/.test(j)&&!!seats[Number(j)]));
      case 'motion':return !review&&!!s&&s.role!=='production';
      case 'again':return !review&&seats.some(playable);
      case 'place':return !review&&(i===-1||i===-2?seats.some((p,j)=>!p.pin&&(i===-1||picked(j))):!!s&&!s.pin)&&genres.has(value);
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
    if(action==='select'){selection=value?[...new Set(value.split(',').map(Number))]:[];return;}
    if(action==='again'){
      const next=structuredClone(seats);
      next.forEach((s,j)=>{if(playable(s,j))band.reroll(s);});
      commit(next);return;
    }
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
    if(action==='capture'){
      const bars=band.period(seats,band.context(seats,ensemble));
      const take=[{bar:0,dialogue,ensemble,seats:structuredClone(seats)}];
      // Compile before disturbing either the old take or playback.
      const song=band.build(split({start:0,bars,dialogue,ensemble,seats},patternLimit));
      stop();A.playgroundHear(song,false);owned=String(M.song.id);
      length=bars;capacity=Math.max(limit,bars);frames=take;phase=0;review=true;return;
    }
    if(action==='record'){
      const running=playing();
      if(!running)play(seats);
      start=running?Math.ceil(clock()/16):0;phase=start;
      capacity=ensemble.form?Math.max(limit,band.period(seats,band.context(seats,ensemble))):limit;
      frames=[{bar:0,dialogue,ensemble,seats:structuredClone(seats)}];length=0;writing=true;return;
    }
    path=null;
    if(action==='dialogue'){
      commit(seats,true,true,false,!dialogue);
    }else if(action==='lasso'){
      const indices=new Set(value.split(',').map(Number));
      commit(seats.map((s,j)=>({...s,linked:indices.has(j)})),true,false);
    }else if(action==='route'){
      const names=value.split('|');
      place(i,String(names.shift()));
      queue(i,names);
    }else if(action==='place')place(i,value);
    else if(action==='undo'){
      const prior=undo.at(-1);if(prior){commit(prior.seats,false,true,false,prior.dialogue,prior.ensemble);undo.pop();}
    }else{
      const next=structuredClone(seats),seat=next[i];if(!seat)return;
      if(action==='pin')seat.pin=!seat.pin;
      if(action==='join')seat.linked=!seat.linked;
      if(action==='mute')seat.mute=!seat.mute;
      if(action==='clone'){const copy={...seat,linked:false,copy:true};delete copy.transfer;next.push(copy);}
      if(action==='remove'){
        next.splice(i,1);
        const after=(/** @type {number} */ j)=>j===i?-1:j>i?j-1:j;
        const remaining=selection.map(after).filter(j=>j>=0);
        commit(next,true,true,false,dialogue,{...ensemble,leader:after(ensemble.leader),partner:after(ensemble.partner)});
        selection=remaining;
        return;
      }
      commit(next,true,!['pin','join'].includes(action));
    }
  }
  // Look up the seat, not the current track number. A recorded player
  // may have changed program or moved to another channel in this bar.
  /** @type {WeakMap<FieldPart,string>} */
  const photos=new WeakMap();
  /** @param {FieldPart} part */
  function picture(part){
    const known=photos.get(part);
    if(known)return known;
    if(W.S88Later&&!W.S88Later.ran('instrument-tree.js'))return '';
    const catalog=W.S88Instruments;
    if(!catalog)return '';
    const track=M.newTrack(0,{name:part.name,mode:part.role==='drums'?3:0,patch:part.patch,kit:part.kit||null});
    const src=catalog.of(track)?.entry.picture||'';
    if(src)photos.set(part,src);
    return src;
  }
  /** @returns {StudioMapPlacement[]} */
  function project(){
    /** @type {StudioMapPlacement[]} */
    const out=[];
    const {seats,dialogue,ensemble:settings}=viewing(),ctx=band.context(seats,settings);
    const {turns,width,bars,quality,ranking}=band.ensemble(seats,ctx,dialogue);
    const suggestions=ranking.map(r=>{
      const effect=Object.entries(r.edits).sort((a,b)=>b[1]-a[1])[0]?.[0];
      const reason=r.reason==='rest'?[settings.leader,settings.partner].some(i=>seats[i]?.mute)?'muted':
        [settings.leader,settings.partner].some(i=>seats[i]?.transfer?.audio)?'sample':'rest':r.reason;
      const why=reason?msg('pg-fit-'+reason):msg('pg-fit-'+effect,{bar:1+Math.floor(r.start/16)});
      return {...r,edits:{...r.edits},reason,why,label:msg('pg-rel-'+r.mode)};
    });
    const best=suggestions.find(s=>s.changed);
    const requested=suggestions.find(s=>s.mode===settings.mode);
    const advice=requested?.reason?requested.why:!best?suggestions[0]?.why:'';
    const modes=suggestions.length?['off','auto',...suggestions.map(s=>s.mode)]:relationships();
    const at=measure()%bars*16+stepInBar();
    const musicians=[{value:-1,label:msg('pg-choose')},...seats.flatMap((s,i)=>s.role==='production'?[]:
      [{value:i,label:label(s.role)+(s.copy?' 2':'')}])];
    const every=rendezvous();
    out.push({key:'ensemble',command:'playground.ensemble',group:'playground',label:msg('pg-ensemble'),
      meta:{...settings,suggestions,best:best?.mode||'',advice:advice||'',quality:structuredClone(quality),bars,every,next:every?Math.ceil((measure()+1)/every)*every:null},
      fields:[
        {name:'mode',kind:'choice',label:msg('pg-relation'),value:settings.mode,
          choices:modes.map(value=>{
            const fit=suggestions.find(s=>s.mode===value);
            const name=msg('pg-rel-'+value);
            return {value,label:fit?.reason?msg('pg-fit-weak',{name}):name};
          })},
        ...['leader','partner'].map(name=>({kind:/** @type {const} */('choice'),name,label:msg('pg-'+name),
          value:name==='leader'?settings.leader:settings.partner,choices:musicians})),
        {name:'amount',kind:'number',label:msg('pg-strength'),value:settings.amount,min:0,max:100,step:1},
        .../** @type {const} */ (['form','shared','meet']).map(name=>({name,kind:/** @type {const} */('boolean'),
          label:msg('pg-'+name),value:settings[name]}))
      ]});
    out.push({key:'dialogue',command:'playground.dialogue',group:'playground',label:msg('pg-dialogue'),
      meta:{on:dialogue,turns:structuredClone(turns),width,bars,current:Math.floor(at/width),step:at%width}});
    /** @param {string} id @param {number} i @param {string} text */
    const command=(id,i,text)=>out.push({key:i<0?id:id+'-'+i,command:'playground.'+id,bind:i<0?{}:{i},group:'playground',label:text});
    out.push({key:'selection',command:'playground.select',group:'playground',label:msg('pg-select'),meta:{selected:selected()},
      fields:[{kind:'text',label:msg('pg-indices'),name:'who',value:selected().join(',')}]});
    command('again',-1,msg('pg-random'));
    for(let j=0;j<seats.length+2;j++){
      const i=j<seats.length?j:seats.length-j-1,s=seats[i];
      const p=s?genres.get(s.genre):undefined;
      const what=s?label(s.role):msg(i===-2?'pg-pick':'pg-all-roles');
      const part=s&&s.role!=='production'?band.part(s):null;
      const desk=s?.role==='production'?band.production(s):null;
      const time=part&&s?band.clockOf(s,ctx):null;
      const meta={...s,source:s?.genre||'',group:p?.group??-1,tradition:p?.tradition||'',tone:p?.tone||'',
        ...(time?{timing:{...time,anchors:s&&(s.role==='harmony'||s.role==='bass')?ctx.anchors.get(s.genre)||[]:[],barStep:at%time.barSteps,cycleStep:at%time.cycleSteps}}:{}),
        ...(desk?{production:{year:desk.year,labs:desk.labs,tape:desk.master.tape,glue:desk.master.glue}}:{}),
        picture:part?picture(part):s?.role==='production'?'kit/shelf/studio-mix.webp':'',
        instrument:part?.name||[...(desk?.finish||[]),...(ctx.desk.buses||[]).map(b=>b.name)].join(' · '),
        bpm:ctx.bpm,key:ctx.key,scale:ctx.scale,tuning:ctx.melody.tuning?.name||'',nextBar:playing()?bar()+2:1};
      // The band slider follows the first movable player, just as in the
      // field. A map reader changing only the amount must keep both ends.
      const target=s??(i===-2&&selected().length?selected().reverse().map(n=>seats[n]).find(v=>v&&!v.pin):seats.find(v=>!v.pin));
      const genre=target?.genre||seats[0]?.genre||initial;
      out.push({key:i===-2?'pick':i<0?'everyone':'place-'+i,command:'playground.place',group:'playground',bind:{i},meta,
        label:s?msg('pg-move',{role:what}):what,
        fields:[{kind:'choice',name:'genre',label:msg('pg-genre'),required:true,value:genre,choices}]});
      const pair=target?.blend;
      out.push({key:i===-2?'blend-picked':i<0?'blend':'blend-'+i,command:'playground.blend',group:'playground',bind:{i},meta,
        label:msg('pg-blend')+' · '+what,fields:[
          {kind:'choice',name:'from',label:msg('pg-from'),required:true,value:pair?.from||genre,choices},
          {kind:'choice',name:'to',label:msg('pg-to'),required:true,value:pair?.to||genre,choices},
          {kind:'number',name:'amount',label:msg('pg-share'),required:true,value:pair?.amount??50,min:0,max:100,step:1}
        ]});
      if(!s)continue;
      if(part)out.push({key:'motion-'+i,command:'playground.motion',group:'playground',bind:{i},label:msg('pg-motion')+' · '+what,
        fields:[{name:'points',kind:'json',label:msg('pg-motion'),value:s.motion?.points||[]}],
        meta:{position:position(i),motion:s.motion?structuredClone(s.motion):null}});
      for(const id of ['pin','join','mute',s.copy?'remove':'clone']){
        const on=id==='pin'&&s.pin||id==='join'&&s.linked||id==='mute'&&s.mute;
        command(id,i,msg('pg-'+(on?'un':'')+id)+' · '+what);
      }
      out.push({key:'route-'+i,command:'playground.route',group:'playground',bind:{i},label:msg('pg-route')+' · '+what,
        fields:[{kind:'text',label:msg('pg-path-list'),name:'path',required:true,value:genre}]});
    }
    const lead=seats.find(s=>s.role==='melody'),pair=lead?.transfer;
    for(const key of ['sample','translate'])out.push({key,command:'playground.'+key,group:'playground',label:msg('pg-'+key),
      fields:[{kind:'choice',name:'from',required:true,label:msg('pg-from'),value:pair?.from||lead?.genre||initial,choices},
        {kind:'choice',name:'to',required:true,label:msg('pg-to'),value:pair?.to||seats[0]?.genre||initial,choices},
        {kind:'number',name:'amount',required:true,label:msg('pg-'+key+'-amount'),value:pair?.amount??50,min:0,max:100,step:1}]});
    out.push({key:'lasso',command:'playground.group',group:'playground',bind:{},label:msg('pg-lasso'),
      fields:[{kind:'text',label:msg('pg-indices'),name:'who',required:true,value:'0,1'}]});
    for(const id of ['play','stop','undo','capture',writing?'finish':'record','listen','keep'])command(id,-1,msg('pg-'+id));
    return out;
  }
  const compiled=W.S88CommandGraph.compileMap(C.surface,{project});
  /** @type {FieldSession['map']} */
  const map={...compiled,run(key,values,how){
    if(A.field!==session)return {ok:false,why:msg('pg-unavailable')};
    try{
      if(key!=='keep'){
        gesture=how?.group?key+'/'+how.group:'';
        message='';
        try{const r=compiled.run(key,values,how);if('then' in r)return r.then(done=>!done.ok&&message?{ok:false,why:message}:done);return !r.ok&&message?{ok:false,why:message}:r;}finally{gesture='';}
      }
      if(!how?.confirmed||!can('keep',-1,''))return {ok:false,why:msg('pg-replace')};
      const before=M.song;C.exec('playground.keep',{},{confirmed:true});
      return before===M.song||playing()?{ok:false,why:msg('pg-replace')}:{ok:true};
    }catch(err){
      message=err instanceof Error?err.message:msg('pg-failed');
      return {ok:false,why:message};
    }
  }};
  const session={map,seats,selected,motion,position,accepts,conduct,failed:(/** @type {string} */ why)=>{message=why;},find,view,transfer,blend,edit,can,tick,status:()=>({ensemble:viewing().ensemble,playing:playing(),recording:writing,review,bar:bar(),step:stepInBar(),measure:measure(),dialogue:review?viewing().dialogue:dialogue,length,queued:path?.names.length||0,message}),
    close(){stop();if(A.field===session)delete A.field;}};
  A.field=session;
  return session;
}
/** @param {string} v */
const words=v=>v.toLowerCase().normalize('NFD').replace(/\p{Mark}/gu,'').replace(/\band\b|[^\p{Letter}\p{Number}]/gu,'');
A.playgroundField=create;
A.playgroundWords={label,describe,words};

// ------------------------------------------------------------------ the commands
const Host=W.S88Host;
/** the player, where the map is open and there is one @param {number} i */
const seatOf=i=>A.field?.seats[i];
/** why nothing can be done with the map's players at all */
const shut=()=>A.field?'':A.playground?'The mixer has no map. Open the map first':'Open the Playground first';
/** @param {number} i @param {boolean} [all] everyone at once will do */
const noPlayer=(i,all)=>shut()||(A.field?.status().review?'Stop listening to the recording first':all&&(i===-1||i===-2)?'':!seatOf(i)?'There is no player '+i:'');
/** an act of the session that is open; what it cannot do (a song has so many tracks) is said, and nothing changes @param {() => void} act */
const attempt=act=>{
  try{act();return undefined;}
  catch(e){const why=e instanceof Error?e.message:msg('pg-failed');A.field?.failed(why);Host.say(why);return false;}
};
/** @param {string} id */
const can=id=>A.field?A.field.can(id,-1,''):!!A.playground?.can(id);
/** @param {string} id */
const act=id=>attempt(()=>{if(A.field)A.field.edit(id,-1,'');else A.playground?.action(id);});
/** the transport, the same for the map and the mixer @param {string} id @param {string} label @param {string} icon @param {string} tip @param {string} why @returns {CommandSpec} */
const transport=(id,label,icon,tip,why)=>({id:'playground.'+id,args:{},label,icon,tip,when:()=>can(id),whyNot:()=>A.field||A.playground?why:shut(),gen:()=>({}),run:()=>act(id)});
/** a switch of one player: turned over, or set with on @param {'pin'|'join'|'mute'} id @param {'pin'|'linked'|'mute'} field @param {string} label @param {string} tip @returns {CommandSpec} */
const turn=(id,field,label,tip)=>({id:'playground.'+id,args:{i:'int',on:'bool?'},label,noIcon:'a switch on the player',tip,
  when:(_,a)=>!!A.field?.can(id,a.i,''),whyNot:(_,a)=>noPlayer(a.i),gen:()=>({i:0}),
  run:(_,a)=>a.on==null||a.on!==!!seatOf(a.i)?.[field]?attempt(()=>A.field?.edit(id,a.i,'')):undefined});
C.defs('design',[
  {id:'playground.open',outside:'it opens a room',args:{mixer:'bool?'},label:'PLAYGROUND',icon:'pBand',tip:'Put six players on the map of genres. mixer: six sounds to pull toward the middle instead',gen:()=>({}),
    run:async(_,a)=>{
      C.get('band.newSong');C.get('design.genre.open');
      // Prepare catalogue metadata for the first map read. Missing art mustn't block music.
      const catalogue=a.mixer?undefined:W.S88Instruments?.ready().catch(()=>{});
      await bank().ready;
      await Promise.all([catalogue,...['genres','kits','patches'].map(k=>W.S88Drawers.ready(k))]);
      if(a.mixer)A.playgroundMixer();else create();
    }},
  {id:'playground.close',when:()=>!!(A.field||A.playground),whyNot:'The Playground is not open',args:{},label:'LEAVE PLAYGROUND',icon:'left',tip:'Stop, and your song comes back as it was',gen:()=>({}),run:()=>{A.field?.close();A.playground?.dispose();}},
  {id:'playground.place',args:{i:'int',genre:'str'},label:'Move a musician',noIcon:'genre field',
    tip:'Choose a genre for a role, -1 for everyone or -2 for the selection. Pinned musicians stay where they are.',
    when:(_,a)=>!!A.field?.can('place',a.i,a.genre),whyNot:(_,a)=>noPlayer(a.i,true)||(seatOf(a.i)?.pin?'Unpin this musician first':'Choose a genre on the map'),
    gen:()=>A.field?{i:0,genre:A.field.seats[0]?.genre||''}:{i:0,genre:'HOUSE'},
    run:(_,a)=>attempt(()=>A.field?.edit('place',a.i,a.genre))},
  {id:'playground.select',args:{who:'str'},label:msg('pg-select'),icon:'pBand',tip:msg('pg-select-help'),keys:['shift','group','scope'],
    next:()=>[{command:'playground.place',args:{i:-2},ask:['genre'],why:msg('pg-pick')}],
    when:(_,a)=>!!A.field?.can('select',-1,a.who),whyNot:()=>noPlayer(0)||msg('pg-indices'),
    needs:()=>['playground.open',{}],gen:()=>({who:'0,1'}),run:(_,a)=>attempt(()=>A.field?.edit('select',-1,a.who))},
  {id:'playground.motion',args:{i:'int',points:'list'},label:msg('pg-motion'),noIcon:'a path that is drawn',tip:msg('pg-motion-help'),keys:['pan','volume','loop','path'],
    next:()=>[{command:'playground.record',why:msg('pg-record')}],
    when:(_,a)=>!!A.field?.can('motion',a.i,'')&&validLoop(a.points),whyNot:(_,a)=>noPlayer(a.i)||(seatOf(a.i)?.role==='production'?msg('pg-musician'):msg('pg-loop-needed')),
    needs:()=>['playground.open',{}],gen:()=>({i:1,points:[{x:0,y:0},{x:.5,y:-.5}]}),
    run:(_,a)=>attempt(()=>A.field?.motion(a.i,a.points))},
  {id:'playground.ensemble',args:{mode:'str?',leader:'int?',partner:'int?',amount:'int?',form:'bool?',shared:'bool?',meet:'bool?'},
    label:msg('pg-ensemble'),noIcon:'ensemble instrument',tip:msg('pg-ensemble-help'),
    when:(_,a)=>!!A.field?.accepts(a),whyNot:()=>shut()||msg('pg-pair-needed'),
    gen:()=>({mode:'auto'}),run:(_,a)=>attempt(()=>A.field?.conduct(a))},
  transport('capture',msg('pg-capture'),'pSong',msg('pg-capture-help'),msg('pg-form-needed')),
  {id:'playground.dialogue',args:{on:'bool?'},label:msg('pg-dialogue'),noIcon:'whole band switch',tip:msg('pg-dialogue-help'),
    when:()=>!!A.field?.can('dialogue',-1,''),whyNot:()=>noPlayer(0,false)||msg('pg-unavailable'),gen:()=>({}),
    run:(_,a)=>a.on==null||a.on!==A.field?.status().dialogue?act('dialogue'):undefined},
  {id:'playground.blend',args:{i:'int',from:'str',to:'str',amount:'int'},label:'Blend genres',noIcon:'genre field',
    tip:'Blend two genres for a player, -1 for everyone or -2 for the selection. Try 50 for equal weight.',
    when:(_,a)=>!!A.field?.can('place',a.i,a.from)&&A.field.can('place',a.i,a.to)&&a.amount>=0&&a.amount<=100,
    whyNot:(_,a)=>noPlayer(a.i,true)||(seatOf(a.i)?.pin?'Unpin this musician first':'Choose two genres and a percentage from 0 to 100'),
    gen:()=>({i:0,from:'HOUSE',to:'DISCO',amount:50}),
    run:(_,a)=>attempt(()=>A.field?.blend(a.i,{from:a.from,to:a.to,amount:a.amount}))},
  .../** @type {const} */ (['sample','translate']).map(/** @returns {CommandSpec} */ mode=>({
    id:'playground.'+mode,args:{from:'str',to:'str',amount:'int'},label:msg('pg-'+mode),noIcon:'genre field',
    tip:msg('pg-'+mode+'-help'),
    when:(_,a)=>!!A.field?.can('place',3,a.from)&&A.field.can('place',3,a.to)&&a.from!==a.to&&a.amount>=0&&a.amount<=100,
    whyNot:()=>noPlayer(3,false)||(seatOf(3)?.pin?msg('pg-locked'):msg('pg-two')),
    gen:()=>({from:'MINUET',to:'LO-FI',amount:50}),
    run:(_,a)=>A.field?.transfer(mode,{from:a.from,to:a.to,amount:a.amount})??false
  })),
  {id:'playground.route',args:{i:'int',path:'str'},label:'Follow a path',noIcon:'a line drawn on the map',
    tip:'Take a player through several genres, one a bar. Write them with | between',
    when:(_,a)=>!!A.field?.can('route',a.i,String(a.path)),whyNot:(_,a)=>noPlayer(a.i)||(seatOf(a.i)?.pin?'Unpin this musician first':'Name up to 32 genres, with | between'),
    gen:()=>({i:0,path:'HOUSE|DISCO'}),run:(_,a)=>attempt(()=>A.field?.edit('route',a.i,a.path))},
  {id:'playground.group',args:{who:'str'},label:'Link a group',noIcon:'a loop drawn round players',
    tip:'Link these players, and no others, so that they move together. Write their numbers with commas between',
    when:(_,a)=>!!A.field?.can('lasso',-1,String(a.who)),whyNot:()=>shut()||(A.field?.status().review?'Stop listening to the recording first':'Each number must be one player on the map, from 0'),
    gen:()=>({who:'0,1'}),run:(_,a)=>attempt(()=>A.field?.edit('lasso',-1,a.who))},
  turn('pin','pin','Pin','Keep this player where it is while the others move'),
  turn('join','linked','Link','Link this player, so that it moves with the others that are linked'),
  turn('mute','mute','Mute','Leave this player out'),
  {id:'playground.clone',args:{i:'int'},label:'Double',noIcon:'on the player',tip:'A second player of the same role, which can stand somewhere else',
    when:(_,a)=>!!A.field?.can('clone',a.i,''),whyNot:(_,a)=>noPlayer(a.i)||(seatOf(a.i)?.pin?'Unpin this musician first':'This role has two players already, or cannot have a second'),needs:()=>A.field?null:['playground.open',{}],
    gen:()=>({i:0}),run:(_,a)=>attempt(()=>A.field?.edit('clone',a.i,''))},
  {id:'playground.remove',args:{i:'int'},label:'Remove the double',noIcon:'on the player',tip:'Take away a second player',
    when:(_,a)=>!!A.field?.can('remove',a.i,''),whyNot:(_,a)=>noPlayer(a.i)||(seatOf(a.i)?.pin?'Unpin this musician first':'Only a second player can be taken away'),
    needs:()=>['playground.clone',{i:0}],gen:()=>({i:(A.field?.seats.length??7)-1}),run:(_,a)=>attempt(()=>A.field?.edit('remove',a.i,''))},
  {id:'playground.tug',args:{i:'int',x:'num',y:'num',begin:'bool?'},label:'Move a sound',noIcon:'position on the field',
    tip:'Pull towards the middle to bring in the instrument. Move across to play notes. Bring two together to play both.',
    when:(_,a)=>!!A.playground?.can('tug')&&!!A.playground.voices[a.i]&&[a.x,a.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=1),
    whyNot:()=>A.playground?'Name one of the sounds, and a place from -1 to 1 each way':'Open its mixer first',
    gen:()=>({i:0,x:0,y:0}),run:(_,a)=>{A.playground?.tug(a.i,a.x,a.y,!!a.begin);}},
  transport('play','PLAY','play','Play the band as it stands','It is playing already'),
  transport('stop','STOP','stop','Stop, and your song comes back as it was','Nothing is playing'),
  transport('undo','UNDO','undo','Take back the last move in Playground','There is nothing to take back'),
  transport('record','RECORD','rec','Record every move from the next bar','It is recording already, or you are listening to a recording'),
  transport('finish','FINISH','stop','End the recording','Nothing is being recorded'),
  transport('listen','LISTEN','speaker','Hear the recording','Record something first'),
  transport('again',msg('pg-random'),'dice',msg('pg-random-help'),msg('pg-musician')),
  {id:'playground.keep',args:{},label:'Open recording in Arrange',icon:'pSong',tip:'Make an editable song with notes and automation on each track.',
    when:()=>can('keep'),whyNot:()=>A.field||A.playground?'Record something first':shut(),gen:()=>null,
    confirm:{title:'Playground',text:'Replace the open song with your recorded performance?',ok:'Open in Arrange'},
    run:()=>act('keep')},
]);
})(window);
