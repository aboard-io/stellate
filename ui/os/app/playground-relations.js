// Two musicians listen to one another in a single performance window.
// Work on whole attacks so a strum, drum stack or chord travels together.
(function(/** @type {Window} */ root){
'use strict';

/** @param {FieldPlayer} player */
function attacks(player){
  /** @type {Map<number,Note[]>} */
  const groups=new Map();
  for(const note of player.line){
    const group=groups.get(note.s);
    if(group)group.push(note);else groups.set(note.s,[note]);
  }
  return [...groups].sort(([a],[b])=>a-b).map(([s,notes])=>({
    s,notes,top:notes.reduce((a,b)=>a.n>b.n?a:b),
    end:Math.max(...notes.map(n=>s+(n.l??1)))
  }));
}
/** @param {FieldPlayer} player */
function refresh(player){
  player.line.sort((a,b)=>a.s-b.s);
  player.starts=[...new Set(player.line.map(n=>n.s))];
}

/** @param {string} practice */
function preferred(practice){
  switch(practice){
    case 'DRONE':return 'pedal';
    case 'HETEROPHONY':return 'heterophony';
    case 'INTERLOCK':return 'interlock';
    case 'RESPONSE':return 'trade';
    case 'FLEXIBLE':return 'space';
    default:return '';
  }
}

/** @param {FieldRelationFrame} frame @param {FieldRelationOptions} options */
function pair({players,turn},{from,to,mode,practices}){
  const active=players.filter(p=>p.role!=='production'&&p.line.length);
  const pitched=active.filter(p=>p.role!=='drums');
  const lead=from>=0?active.find(p=>p.i===from):
    pitched.find(p=>p.i===turn.lead&&p.i!==to)||
    pitched.find(p=>p.role==='melody'&&p.i!==to)||
    pitched.find(p=>p.role!=='bass'&&p.i!==to)||
    pitched.find(p=>p.i!==to)||active.find(p=>p.i!==to);
  if(!lead)return {};
  const others=pitched.filter(p=>p!==lead);
  const pedal=mode==='pedal'||mode==='auto'&&preferred(practices[lead.i]||'')==='pedal';
  const partner=to>=0?active.find(p=>p.i===to&&p!==lead):
    others.find(p=>pedal?p.role==='bass':p.role!=='bass')||others[0];
  if(!partner)return {};
  return {lead,partner};
}

// Rhythm modes work with any two players. For melody modes use only
// pitched sources and keep every new pitch inside the negotiated scale.
/** @type {Window['S88FieldRelations']['apply']} */
function apply(frame,options){
  const {bar,width,practices}=options;
  let {mode}=options;
  const strength=Math.min(1,options.amount/100);
  const idle={mode,from:-1,to:-1,step:-1,changed:false};
  if(!(strength>0)||width<1||mode==='auto'&&options.from<0&&options.to<0&&frame.turn.answer>=0)return idle;
  const {lead,partner}=pair(frame,options);
  if(!lead||!partner)return idle;
  const scale=options.scales?.[partner.i]??options.scale;
  const source=attacks(lead),target=attacks(partner);
  const first=source[0],entry=target[0];
  if(!first||!entry)return idle;
  // A kit with a hat on every subdivision still has space between
  // accents. Use attack energy, including stacked hits, in a full grid.
  const energy=source.map(a=>Math.hypot(...a.notes.map(n=>n.v??90)));
  const mean=energy.reduce((a,b)=>a+b,0)/source.length;
  const pulse=source.length===width&&Math.min(...energy)<.9*mean?
    source.filter((_,i)=>(energy[i]??0)>=mean):source;
  const occupied=new Set(pulse.map(a=>a.s));
  const pitched=lead.role!=='drums'&&partner.role!=='drums';
  if(mode==='auto'&&options.from>=0&&options.to>=0){
    const best=rank([frame],options)[0];
    if(!best?.changed)return idle;
    mode=best.mode;
  }
  if(mode==='auto'){
    const collisions=target.filter(a=>occupied.has(a.s)).length;
    const practice=preferred(practices[lead.i]||'')||preferred(practices[partner.i]||'');
    if(!pitched)mode=collisions?'interlock':'space';
    else if(practice)mode=practice;
    else if(collisions*2>=target.length&&source.length>1)mode='interlock';
    else if(target.length===1&&partner.role==='bass')mode='pedal';
    else if(target.length>source.length*2)mode='space';
    else if(target.length===source.length)mode='shadow';
    else mode='counterpoint';
  }
  let step=Infinity;
  /** @param {Note} n @param {number} factor */
  function level(n,factor){
    const before=n.v??90,after=Math.max(1,Math.min(127,Math.round(before*(1+strength*(factor-1)))));
    if(after!==before){n.v=after;step=Math.min(step,n.s);}
  }
  if(mode==='trade'){
    // Passing the foreground keeps even a two-player duet moving.
    const reply=bar%2===1;
    for(const n of lead.line)level(n,reply ? .12 : 1.06);
    for(const n of partner.line)level(n,reply?1.06:.12);
  }else if(mode==='space'){
    // Yield while the other player is sounding. Keep at least one
    // quiet attack when a held line leaves no gap at all.
    const keep=target.some(a=>!pulse.some(b=>b.s<=a.s&&a.s<b.end));
    const quiet=target.reduce((a,b)=>(a.top.v??90)>=(b.top.v??90)?a:b);
    partner.line=partner.line.filter(n=>{
      if(pulse.some(a=>a.s<=n.s&&n.s<a.end)){
        if((keep||n.s!==quiet.s)&&strength===1){step=Math.min(step,n.s);return false;}
        level(n,.1);
      }
      const next=pulse.find(a=>a.s>n.s);
      if(next&&n.s+(n.l??1)>next.s){
        n.l=(n.l??1)*(1-strength)+(next.s-n.s)*strength;
        step=Math.min(step,n.s);
      }
      return true;
    });
  }else if(mode==='pedal'&&pitched){
    // Use the lowest note already sounded in the partner's opening.
    const root=entry.notes.reduce((a,b)=>a.n<b.n?a:b);
    const duration=root.l??1;
    if(entry.s+duration<width){
      root.l=duration+(width-entry.s-duration)*strength;
      step=entry.s;
    }
    partner.line=partner.line.filter(n=>{
      if(n===root)return true;
      if(strength===1||n.n===root.n&&n.s<root.s+(root.l??1)){step=Math.min(step,n.s);return false;}
      level(n,.05);
      return true;
    });
  }else if(pitched&&(mode==='heterophony'||mode==='counterpoint')){
    // Follow the other musician's contour, or invert it about the
    // partner's opening note. Preserve the answering rhythm and register.
    const parallel=mode==='heterophony';
    const anchor=first.top.n+12*Math.round((entry.top.n-first.top.n)/12);
    // A single sustain otherwise samples only the first pitch and
    // misses the entire contour. Answer the first turn of the lead.
    if(target.length===1&&entry.notes.length===1&&strength>=.5){
      const change=source.find(b=>b.s>entry.s&&b.s<entry.end&&b.top.n!==first.top.n);
      if(change){
        const n={...entry.top,s:change.s,l:entry.end-change.s};
        entry.top.l=change.s-entry.s;
        target.push({s:n.s,top:n,notes:[n],end:entry.end});
        step=change.s;
      }
    }
    const descending=source.slice().reverse();
    for(const a of target){
      const guide=descending.find(b=>b.s<=a.s)||first;
      const motion=guide.top.n-first.top.n;
      const goal=parallel?anchor+motion:entry.top.n-motion;
      const heard=a.top.n;
      const aim=heard+strength*(goal-heard);
      let best=Infinity,pitch=heard;
      for(let p=Math.max(0,heard-12);p<=Math.min(127,heard+12);p++){
        if(scale.length&&!scale.includes(p%12))continue;
        const interval=Math.abs(p-guide.top.n)%12;
        const penalty=!parallel&&[0,1,6,11].includes(interval)?2*strength:0;
        const score=Math.abs(p-aim)+penalty+.01*Math.abs(heard-p);
        if(score<best){best=score;pitch=p;}
      }
      // Keep supporting tones below the new top, thinning unisons.
      for(const n of a.notes)if(n!==a.top)level(n,parallel ? .25 : .65);
      if(pitch!==heard){a.top.n=pitch;step=Math.min(step,a.s);}
    }
    // When two players already double the same tune, give one a
    // short lower neighbour, resolving back to its written note.
    if(parallel&&!Number.isFinite(step)&&strength>=.5&&scale.length){
      const held=target.find((a,i)=>a.notes.length===1&&a.end-a.s>=3&&a.end<=(target[i+1]?.s??width));
      if(held){
        const n=held.top;
        const lower=[1,2,3].map(d=>n.n-d).find(p=>p>=0&&scale.includes(p%12));
        if(lower!=null){
          step=held.end-2;
          n.l=step-n.s;
          held.notes.push({...n,n:lower,s:step,l:1,v:Math.max(1,Math.round((n.v??90)*.75))},
            {...n,s:step+1,l:1});
        }
      }else if(target.length>=3){
        // For a line of short notes, decorate an interior repetition
        // without adding an attack or changing either cadence.
        const repeat=target.find((a,i)=>i<target.length-1&&a.top.n===target[i-1]?.top.n);
        if(repeat){
          const n=repeat.top;
          const upper=[1,2,3].map(d=>n.n+d).find(p=>p<=127&&scale.includes(p%12));
          if(upper!=null){n.n=upper;step=n.s;}
        }
      }
    }
    partner.line=target.flatMap(a=>a.notes.filter(n=>n.s!==a.s||n===a.top||n.n<a.top.n));
  }else if(['interlock','shadow','converge','diverge'].includes(mode)){
    // Move gradually over the inferred phrase. With no phrase, the
    // amount control alone sets the distance from the other player.
    const span=frame.turn.bars||0;
    const phase=span>1?((frame.turn.position??bar)%span)/(span-1):1;
    // When both parts start at the requested destination, approach
    // it from the other side. Offset a doubled opening before uniting
    // it, or start an already interleaved answer on the lead's beats.
    const doubled=target.length===pulse.length&&target.every((a,i)=>a.s===pulse[i]?.s);
    const approach=span>1&&(mode==='converge'&&doubled||
      mode==='diverge'&&target.every(a=>!occupied.has(a.s)));
    const weight=strength*(approach?1-phase:mode==='converge'||mode==='diverge'?phase:1);
    const off=approach?mode==='converge':mode==='interlock'||mode==='diverge';
    const lag=mode==='shadow'?Math.max(1,Math.round(width/(2*pulse.length))):0;
    let previous=-1;
    for(const [j,a] of target.entries()){
      const guide=pulse[Math.floor(j*pulse.length/target.length)]||first;
      let aim=guide.s+lag;
      if(off){
        // A collision can land between this attack and the next one,
        // including uneven groups. Keep the written syncopations.
        const end=pulse.find(b=>b.s>a.s)?.s??width;
        aim=occupied.has(a.s)?Math.floor((a.s+end)/2):a.s;
        for(let d=1;occupied.has(aim)&&d<width;d++){
          if(a.s+d<width&&!occupied.has(a.s+d))aim=a.s+d;
          else if(a.s>=d&&!occupied.has(a.s-d))aim=a.s-d;
        }
      }
      const lo=previous+1,hi=width-target.length+j;
      let at=Math.max(lo,Math.min(hi,Math.round(a.s+(aim-a.s)*weight)));
      // Rounding or another chord can push the answer straight back
      // onto a strong beat. Prefer a reachable gap on either side.
      if(off&&weight>=.5&&occupied.has(at)){
        for(let d=1;at+d<=hi||at-d>=lo;d++){
          if(at+d<=hi&&!occupied.has(at+d)){at+=d;break;}
          if(at-d>=lo&&!occupied.has(at-d)){at-=d;break;}
        }
      }
      previous=at;
      if(at===a.s)continue;
      for(const n of a.notes){
        n.s=at;
        // Don't carry a displaced ending into the next phrase.
        if(at>a.s&&at+(n.l??1)>width)n.l=width-at;
      }
      step=Math.min(step,at);
    }
    // A continuous roll cannot move without losing hits. Shape its
    // accents instead, preserving the pad numbers and the written grid.
    if(!Number.isFinite(step)&&target.length===width&&pulse.length<width){
      const accents=new Set(pulse.map(a=>(a.s+lag)%width));
      for(const a of target)for(const n of a.notes)
        level(n,1+(accents.has(a.s)!==off ? .18:-.56)*(weight/strength));
    }
    if(Number.isFinite(step))for(const [j,a] of target.entries()){
      const next=target[j+1]?.top.s;
      if(next!=null)for(const n of a.notes)if(n.s+(n.l??1)>next)n.l=next-n.s;
    }
  }
  if(!Number.isFinite(step))return {...idle,mode};
  refresh(partner);
  return {mode,from:lead.i,to:partner.i,step,changed:true};
}
const modes=['interlock','heterophony','shadow','counterpoint','pedal','trade','converge','diverge','space'];

/** Audition the same written material for each manual choice, without
 * touching the score. Count substantial changes in the reply across
 * the cycle. A foreground swap also changes the caller. Prefer musical
 * motion over blanket attenuation, with a small tie-break for practice.
 * @type {Window['S88FieldRelations']['rank']} */
function rank(frames,options){
  const {from,to,practices,amount,register}=options;
  if(from<0||to<0||from===to)return [];
  const rows=frames.flatMap(({players,turn},i)=>{
    const a=players.find(p=>p.i===from),b=players.find(p=>p.i===to);
    if(!a?.line.length||!b?.line.length)return [];
    const shared=b.starts.filter(s=>a.starts.includes(s)).length/b.starts.length;
    const density=Math.min(a.starts.length,b.starts.length)/Math.max(a.starts.length,b.starts.length);
    const contour=attacks(a);
    const moving=contour.some(n=>n.top.n!==contour[0]?.top.n);
    return [{a,b,turn,bar:options.bar+i,shared,density,moving}];
  });
  const first=rows[0];
  const drums=first&&(first.a.role==='drums'||first.b.role==='drums');
  /** @type {string[]} */
  const practice=[from,to].map(i=>preferred(practices[i]||''));
  /** @param {FieldPlayer} p */
  const copy=p=>({...p,line:p.line.map(n=>({...n}))});
  return modes.map(mode=>{
    const pitch=['counterpoint','heterophony','pedal'].includes(mode);
    const blocked=options.silent?'silent':!amount?'zero':!first?'rest':pitch&&drums?'drums':'';
    let score=0,changed=0,start=-1;
    const edits={timing:0,pitch:0,length:0,level:0};
    if(!blocked)for(const {a,b,turn,bar,shared,density,moving} of rows){
      const lead=mode==='trade'?copy(a):a,reply=copy(b);
      const notes=reply.line.slice();
      const result=apply({players:[lead,reply],turn},{...options,mode,bar});
      if(!result.changed)continue;
      const kept=new Set(reply.line);
      let impact=0;
      for(const [i,n] of notes.entries()){
        const old=b.line[i];if(!old)continue;
        const loud=Math.max(n.v??90,old.v??90)/100;
        if(!kept.has(n)){edits.length++;impact+=.65*loud;}
        else if(n.s!==old.s){edits.timing++;impact+=loud;}
        else if(n.n!==old.n&&(!register||register(b.role,n.n)!==register(b.role,old.n))){
          edits.pitch++;impact+=loud;
        }else if(Math.abs((n.l??1)-(old.l??1))>=1){edits.length++;impact+=.7*loud;}
        else if(Math.abs((n.v??90)-(old.v??90))>=10){edits.level++;impact+=.5*loud;}
      }
      const added=reply.line.length-notes.filter(n=>kept.has(n)).length;
      if(added){edits.pitch+=added;impact+=.5*added;}
      if(mode==='trade'&&lead.line.some((n,i)=>Math.abs((n.v??90)-(a.line[i]?.v??90))>=10)){
        edits.level++;impact+=.4*notes.length;
      }
      if(!impact)continue;
      changed++;
      if(start<0)start=bar*options.width+result.step;
      // Do not reward a shadow that bunches a fast riff behind a
      // single hit, or a contrary line with no contour to answer.
      const fit=mode==='shadow'||mode==='converge' ? .4+.6*density:
        mode==='counterpoint'||mode==='heterophony'?moving?1:.5:
        mode==='interlock'||mode==='diverge' ? .65+.5*shared:
        mode==='pedal'&&b.role==='bass'?1.2:1;
      score+=fit*(.35+Math.min(1,impact/notes.length));
    }
    if(practice.includes(mode))score*=1.12;
    if(mode==='trade'||mode==='space')score*=.82;
    if(mode==='pedal'&&first?.b.role!=='bass')score*=.65;
    let reason=blocked;
    if(!reason&&!changed){
      if(mode==='converge'&&rows.every(r=>r.shared===1))reason='together';
      else if(mode==='counterpoint')reason='contour';
      else reason='subtle';
    }
    return {mode,changed,windows:rows.length,start,edits,score:score/(rows.length||1),reason};
  }).sort((a,b)=>b.score-a.score);
}
root.S88FieldRelations={apply,rank,modes};
})(window);
