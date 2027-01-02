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
  const {bar,width,practices,scale}=options;
  let {mode}=options;
  const strength=Math.min(1,options.amount/100);
  const idle={mode,from:-1,to:-1,step:-1,changed:false};
  if(!(strength>0)||width<1||mode==='auto'&&options.from<0&&options.to<0&&frame.turn.answer>=0)return idle;
  const {lead,partner}=pair(frame,options);
  if(!lead||!partner)return idle;
  const source=attacks(lead),target=attacks(partner);
  const first=source[0],entry=target[0];
  if(!first||!entry)return idle;
  const occupied=new Set(source.map(a=>a.s));
  const pitched=lead.role!=='drums'&&partner.role!=='drums';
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
    const keep=target.some(a=>!source.some(b=>b.s<=a.s&&a.s<b.end));
    const quiet=target.reduce((a,b)=>(a.top.v??90)>=(b.top.v??90)?a:b);
    partner.line=partner.line.filter(n=>{
      if(source.some(a=>a.s<=n.s&&n.s<a.end)){
        if((keep||n.s!==quiet.s)&&strength===1){step=Math.min(step,n.s);return false;}
        level(n,.1);
      }
      const next=source.find(a=>a.s>n.s);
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
    partner.line=target.flatMap(a=>a.notes.filter(n=>n===a.top||n.n<a.top.n));
  }else if(['interlock','shadow','converge','diverge'].includes(mode)){
    // Move gradually over the inferred phrase. With no phrase, the
    // amount control alone sets the distance from the other player.
    const span=frame.turn.bars||0;
    const phase=span>1?((frame.turn.position??bar)%span)/(span-1):1;
    const weight=strength*(mode==='converge'||mode==='diverge'?phase:1);
    const off=mode==='interlock'||mode==='diverge';
    const lag=mode==='shadow'?Math.max(1,Math.round(width/(2*source.length))):0;
    let previous=-1;
    for(const [j,a] of target.entries()){
      const guide=source[Math.floor(j*source.length/target.length)]||first;
      let aim=guide.s+lag;
      if(off){
        // A collision can land between this attack and the next one,
        // including uneven groups. Keep the written syncopations.
        const end=source.find(b=>b.s>a.s)?.s??width;
        aim=occupied.has(a.s)?Math.floor((a.s+end)/2):a.s;
        for(let d=1;occupied.has(aim)&&d<width;d++){
          if(a.s+d<width&&!occupied.has(a.s+d))aim=a.s+d;
          else if(a.s>=d&&!occupied.has(a.s-d))aim=a.s-d;
        }
      }
      const at=Math.max(previous+1,Math.min(width-target.length+j,Math.round(a.s+(aim-a.s)*weight)));
      previous=at;
      if(at===a.s)continue;
      for(const n of a.notes){
        n.s=at;
        // Don't carry a displaced ending into the next phrase.
        if(at>a.s&&at+(n.l??1)>width)n.l=width-at;
      }
      step=Math.min(step,at);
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
root.S88FieldRelations={apply};
})(window);
