// One conductor per score. Read the source form in the lead's own bars.
// Rebuilding the same score, including a take started mid-phrase, must
// produce the same memories without consulting the transport or wall clock.
(function(/** @type {Window} */ root){
'use strict';

/** @param {FieldFormOptions} options */
function plan({sections,bars,phrase}){
  const parts=sections.filter(s=>s.bars>0);
  // A single open span has no written contrasts. Let the players take
  // successive phrases, bringing the first idea back near the close.
  if(parts.length<2||bars===1){
    const base=parts[0]||{name:'',bars};
    const n=Math.min(5,Math.ceil(bars/Math.max(1,phrase)));
    const unit=phrase>0&&phrase*n<=bars?phrase:1;
    /** @param {number} i */
    const boundary=i=>i===n?bars:Math.floor(i*bars/n/unit)*unit;
    return Array.from({length:n},(_,i)=>({...base,start:boundary(i),end:boundary(i+1)}));
  }
  // Keep the composer's proportions. Only fit to phrase boundaries
  // when stretching a score and there is space for every section.
  const total=parts.reduce((v,s)=>v+s.bars,0);
  const unit=total!==bars&&phrase>0&&phrase*parts.length<=bars?phrase:1;
  let cursor=0,at=0;
  return parts.map((s,i)=>{
    const start=at;
    cursor+=s.bars;
    const nearest=Math.round(cursor*bars/total/unit)*unit;
    const room=Math.floor(bars/unit)-(parts.length-i-1);
    at=i===parts.length-1?bars:parts.length>bars?nearest:Math.min(room*unit,Math.max(start+unit,nearest));
    return {...s,start,end:at};
  }).filter(s=>s.end>s.start&&s.start>=0);
}

/** @typedef {{bar:number,player:number,notes:Note[]}} Motif */
/** A callback keeps the answering instrument's attack times, register,
 * first pitch and cadence. Move through the remembered contour, reflecting
 * it during a departure. On chords, pass on only the accents.
 * @param {FieldPlayer} target @param {Motif} motif @param {number[]} scale @param {boolean} invert */
function answer(target,motif,scale,invert){
  const anchor=target.line[0],head=motif.notes[0];
  if(!anchor||!head)return false;
  let changed=false;
  const starts=[...new Set(target.line.map(n=>n.s))];
  for(const n of target.line){
    const i=starts.indexOf(n.s),source=motif.notes[i];
    if(!source)continue;
    if(i>0&&i<starts.length-1&&target.role!=='harmony'&&scale.length){
      const aim=anchor.n+(source.n-head.n)*(invert?-1:1);
      // Stay close to the recipient's tessitura, including in sparse
      // scales. Never force a chromatic passing pitch into the answer.
      let pitch=n.n,best=Infinity;
      for(let k=Math.max(0,n.n-6);k<=Math.min(127,n.n+6);k++){
        if(!scale.includes(k%12))continue;
        const cost=Math.abs(k-aim)+.25*Math.abs(k-n.n);
        if(cost<best){best=cost;pitch=k;}
      }
      if(n.n!==pitch){n.n=pitch;changed=true;}
    }
    const v=n.v??90;
    n.v=Math.max(1,Math.min(127,Math.round(.55*v+.45*(source.v??90))));
    if(n.v!==v)changed=true;
  }
  return changed;
}

/** @param {FieldFormOptions} options */
function create(options){
  const {bars,width,phrase,scale}=options,parts=plan(options);
  /** @type {Map<string,Motif>} */
  const themes=new Map();
  /** @type {Motif|undefined} */
  let opening;
  let index=0;
  /** @param {FieldRelationFrame} frame @param {number} bar @returns {FieldFormEvent} */
  return function perform(frame,bar){
    while(index+1<parts.length&&bar>=(parts[index]?.end??bars))index++;
    const part=parts[index];
    if(!part)throw Error('Missing form section');
    const {name,role,start,end}=part;
    const span=end-start,offset=bar-start;
    const playing=frame.players.filter(p=>p.line.length);
    const upper=playing.filter(p=>p.role==='melody'||p.role==='voice'||p.role==='harmony');
    const previous=themes.get(name);
    const open=options.sections.length<2;
    const repeated=!open&&previous&&previous.bar<start;
    const closing=bar===bars-1||role==='OUTRO'||role==='AMEN';
    const departure=role==='BRIDGE'||role==='BREAK'||role==='SOLO'||
      (parts.length>=3&&index===Math.floor(parts.length/2)&&!repeated&&role!=='DROP');
    /** @type {FieldFormEvent} */
    const event={section:name,stage:closing?'resolution':!index?'statement':departure?'contrast':
      repeated||index===parts.length-1?'return':'development',recall:-1,from:-1,to:-1};
    const lead=upper.find(p=>p.i===frame.turn.lead)||upper.find(p=>p.role!=='harmony')||upper[0];

    // The written lineup and section intensity shape the foreground.
    // A missing chair recedes, retaining its pulse so a polymeter
    // doesn't disappear. The drum and bass attacks are never rewritten.
    const level=1+Math.max(-.18,Math.min(.08,((part.level??75)-75)/160));
    for(const p of playing){
      const chair=p.role==='melody'?'lead':p.role==='harmony'?'chords':p.role;
      const backing=playing.length>1&&p!==lead;
      const absent=backing&&part.with?.length&&!part.with.includes(chair);
      const floor=p.role==='drums'||p.role==='bass';
      for(const n of p.line){
        const progress=(offset+n.s/width)/span;
        let gain=level;
        if(absent)gain*=floor?.53:.33;
        if(event.stage==='statement'&&backing)gain*=.48+.52*progress;
        if(event.stage==='contrast')gain*=backing?(floor?.58:.39):1.06;
        if(event.stage==='development'||role==='BUILD')gain*=.79+.3*progress;
        if(event.stage==='return')gain*=1.04;
        if(event.stage==='resolution')gain*=1-(backing?.62:.32)*progress;
        n.v=Math.max(1,Math.min(127,Math.round((n.v??90)*gain)));
      }
    }
    if(!lead)return event;
    // Remember an actual sounding figure, choosing a melodic onset over
    // an isolated pickup when possible. Copy before another player answers.
    if(!previous||previous.bar>=start&&previous.notes.length<2&&lead.line.length>1){
      const notes=lead.line.filter((n,i,line)=>line[i-1]?.s!==n.s).slice(0,6).map(n=>({...n}));
      const motif={bar,player:lead.i,notes};
      themes.set(name,motif);
      if(!opening||opening.notes.length<2&&motif.notes.length>1)opening=motif;
    }
    // Free-time material has section entrances but no invented phrase grid.
    if(!index||(offset&&(!phrase||offset%phrase)))return event;
    const memory=repeated?previous:opening;
    if(!memory||memory.bar>=bar)return event;
    const recipient=upper.find(p=>p.i!==memory.player&&p.role!=='harmony'&&p.line.length>1)||
      upper.find(p=>p.i===frame.turn.answer)||lead;
    if(answer(recipient,memory,scale,event.stage==='contrast')){
      event.recall=memory.bar;event.from=memory.player;event.to=recipient.i;
    }
    return event;
  };
}

root.S88FieldForm={create};
})(window);
