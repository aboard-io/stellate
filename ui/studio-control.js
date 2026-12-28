// Host-independent control edits. Bars are absolute, control values normalized.
(() => {
'use strict';
const clamp=x=>Math.max(0,Math.min(1,x));
function stroke(values,from,to){
  if(from.x>to.x)[from,to]=[to,from];
  for(let i=from.x;i<=to.x;i++){
    const f=from.x===to.x?1:(i-from.x)/(to.x-from.x);
    values[i]=clamp(from.y+(to.y-from.y)*f);
  }
}
function energyLanes(song,values,tracks,targets){
  const lanes=[...(song.automation||[])];
  const written=[];
  for(const track of tracks){
    const tr=song.tracks[track];
    for(const param of targets){
      if(param==='cutoff' && (tr.mode===3 || !tr.patch?.filter))continue;
      const id='energy-'+track+'-'+param;
      if(lanes.some(l=>l.target?.track===track && l.target.param===param && l.id!==id))continue;
      const hi=param==='cutoff'?127:100;
      const base=param==='level'?(tr.level??80):param==='cutoff'?(tr.patch.cut??110):(tr.sends?.[0]??0);
      const label={cutoff:S88L10n.t('ui-studio-control-filter-label'),level:S88L10n.t('ui-studio-control-level-label'),sendA:S88L10n.t('ui-studio-control-send-a-reason')}[param];
      if(lanes.length>=64&&!lanes.some(l=>l.id===id))continue;
      const count=Math.min(256,values.length);
      const points=Array.from({length:count},(_,i)=>{
        const bar=Math.round(i*(values.length-1)/(count-1));
        const v=values[bar];
        const delta=(v-.5)*(param==='level'?34:param==='cutoff'?86:36);
        return {bar,val:clamp((base+delta)/hi),curve:'linear'};
      });
      const lane={id,name:(tr.name+' · Energy '+label).slice(0,32),target:{track,param,label,lo:0,hi},mode:'override',on:1,points};
      const at=lanes.findIndex(l=>l.id===id);
      if(at<0)lanes.push(lane);
      else lanes[at]=lane;
      written.push(lane);
    }
  }
  return {lanes,written};
}
// One adapter for DOM, command-line and assistive hosts. The host owns
// storage, transaction boundaries and presentation. No transport is started.
function createHost({read,band,replace,set,storage,random=Math.random}){
  function guideSeed(genre,value){
    const key='s88.guide.seed.'+genre;
    try{value??=Number(storage?.getItem(key));}catch{}
    if(!Number.isInteger(value)||value<1||value>9000)value=1+Math.floor(random()*9000);
    try{storage?.setItem(key,String(value));}catch{}
    return value;
  }
  const choices=new Map();
  function composerCurve(genre,choice){
    const key='s88.composer.curve.'+genre;
    const validLine=v=>Array.isArray(v)&&v.length>=2&&v.length<=4097&&v.every(x=>Number.isFinite(x)&&x>=0&&x<=1);
    if(validLine(choice))choice=choice.slice();
    if(validLine(choice)||band.CURVES.includes(choice)){
      choices.set(genre,choice);
      try{storage?.setItem(key,Array.isArray(choice)?JSON.stringify(choice):choice);storage?.setItem('s88.composer.genre',genre);}catch{}
    }
    let current=choices.get(genre);
    try{current??=storage?.getItem(key);}catch{}
    if(typeof current==='string'&&current.startsWith('[')){
      try{current=JSON.parse(current);}catch{return undefined;}
    }
    if(validLine(current))return current.slice();
    return band.CURVES.includes(current)?current:undefined;
  }
  function composerGenre(){
    try{return storage?.getItem('s88.composer.genre');}catch{}
  }
  function arrange(score,genre,seed,line,profile,entries){
    const next=band.arrangeStudy(score,genre,guideSeed(genre,seed),line,profile,entries);
    replace(next,'ARRANGE '+score);
  }
  function apply({lanes,written}){
    if(written.length)set(['automation'],lanes,'DRAW ENERGY');
    return written.length;
  }
  function describe(){
    const s=read();
    return {name:s.name,bpm:s.bpm,sections:s.sections.map(({scene,bars,repeat})=>({scene,bars,repeat:repeat||1})),
      tracks:s.tracks.map(({name,level,pan,mute},id)=>({id,name,level,pan,mute:!!mute})),
      genres:band.genres().map(g=>g.name),scores:band.studies.map(({name,title,author,edition})=>({name,title,author,edition}))};
  }
  return {guideSeed,composerCurve,composerGenre,describe,arrange,apply,plan:(line,tracks,targets)=>energyLanes(read(),line,tracks,targets)};
}
// Store sound definitions only. Never copy a pattern or an arrangement into a style.
function captureCast(song){
  const cast={},used=new Set();
  const roles=['DRUM','BASS','KEY|PAD|POLY','LEAD|SYNTH|MELODY'];
  const matches=(t,m)=>t && (m===0?t.mode===3 && t.kit?.length:t.mode!==3 && t.mode!==4 && t.patch);
  for(const byName of [true,false])for(const m of [0,3,1,2]){
    if(cast[m])continue;
    let i=song.band?.members?.[m];
    if(used.has(i)||!matches(song.tracks[i],m))i=song.tracks.findIndex((t,k)=>
      !used.has(k)&&matches(t,m)&&(!byName||new RegExp(roles[m],'i').test(t.role+' '+t.name)));
    if(i<0)continue;
    used.add(i);
    const t=song.tracks[i];
    const name=t.patch?.name && m!==0?t.patch.name:t.name;
    cast[m]={name:name||'Track '+(i+1),...(m===0?{kit:t.kit}:{patch:t.patch})};
  }
  return cast;
}
const api={stroke,energyLanes,createHost,captureCast};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined')window.S88Control=api;
})();
