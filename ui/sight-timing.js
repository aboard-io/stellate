// The scrolling score and MIDI timestamps share performance.now()'s time origin.
// Keep time in quarter beats. No frame counter, audio transport or song tempo floor.
(function(root){
'use strict';
function clock(){
  let anchors=[];
  function at(ms){
    const a=anchors.findLast(x=>x.ms<=ms)||anchors[0];
    return {beat:a.beat+(ms-a.ms)*a.bpm/60000,bpm:a.bpm};
  }
  function change(ms,bpm){
    anchors.push({ms,bpm,beat:at(ms).beat});
  }
  function start(ms,bpm,beats){
    // One bar to count in, capped at four seconds for very slow practice.
    anchors=[{ms,beat:-Math.min(beats,bpm/15),bpm}];
  }
  // Integrate active time between two positions across tempo edits. Paused
  // intervals add no time. The current tempo projects any upcoming onset.
  function distance(from,to){
    if(to<from)return -distance(to,from);
    let sum=0;
    for(let i=0;i<anchors.length;i++){
      const a=anchors[i];
      if(!a.bpm)continue;
      const begin=i===0?from:Math.max(from,a.beat);
      const end=Math.min(to,anchors[i+1]?.beat??to);
      sum+=Math.max(0,end-begin)*60000/a.bpm;
    }
    return sum;
  }
  return {start,change,at,distance};
}
function windows(bpm,mode){
  const factor=mode==='close'?0.55:mode==='wide'?1.6:1;
  const bound=(beats,floor,limit)=>Math.max(floor,Math.min(limit,60000*beats/bpm))*factor;
  return {early:bound(.18,70,1250),late:bound(.24,90,1750)};
}
function exercise(notes,mode){
  const targets=[], pitches=new Map();
  for(const {s,n} of notes.slice().sort((a,b)=>a.s-b.s)){
    if(!pitches.has(n))pitches.set(n,[]);
    const list=pitches.get(n);
    // A unison shared by the two staves is one physical key press.
    if(list.at(-1)?.s===s)continue;
    const t={s,n,beat:s/4,delta:null};
    list.push(t);targets.push(t);
  }
  let extra=0,hits=0;
  function press(n,beat,bpm,measurement=mode,distance=(a,b)=>(b-a)*60000/bpm){
    const {early,late}=windows(bpm,measurement);
    const list=pitches.get(n);
    const miss=reason=>{extra++;return {reason};};
    if(!list)return miss(S88L10n.t('ui-sight-timing-different-key-notice'));
    // Partition by nearest onset INCLUDING completed notes. A repeated tap
    // cannot steal the next occurrence of the same key in an overlapping window.
    let lo=0,hi=list.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(list[mid].beat<beat)lo=mid+1;else hi=mid;}
    const t=lo && (!list[lo] || distance(list[lo-1].beat,beat)<=distance(beat,list[lo].beat))?list[lo-1]:list[lo];
    const delta=distance(t.beat,beat);
    if(delta < -early-1e-6)return miss(S88L10n.t('ui-sight-timing-too-early-notice'));
    if(delta > late+1e-6)return miss(S88L10n.t('ui-sight-timing-too-late-notice'));
    if(t.delta!=null)return miss(S88L10n.t('ui-sight-timing-already-played-notice'));
    t.delta=delta;hits++;return {target:t,delta};
  }
  const result=()=>{
    const deltas=targets.filter(t=>t.delta!=null).map(t=>t.delta).sort((a,b)=>a-b);
    const median=hits?(deltas[(hits-1)>>1]+deltas[hits>>1])/2:null;
    return {hits,extra,total:targets.length,median};
  };
  return {targets,press,result,tally:()=>({hits,total:targets.length,extra})};
}
root.S88SightTiming={clock,windows,exercise};
})(globalThis);
