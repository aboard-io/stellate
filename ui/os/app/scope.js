// A probe is either a passive Table string or a tap address. A bench stores
// its settings in the song. The mixer's temporary instrument lives here.
(function(/** @type {any} */ root) {
'use strict';
const {S88C:C,S88Ops:O}=root;
const kind=()=>root.S88Tabletop.kind('scope');
const find=(/** @type {Song} */ s,/** @type {number} */ k)=>root.S88VideoPatch.find(s,k);
const room=(/** @type {Song} */ s)=>root.S88VideoPatch.table(s);
const state=(/** @type {Song} */ s)=>s.tracks[room(s)]?.host.state;
const whole={bus:-1};
/** @type {{ kind: string; set: Record<string, number>; video: { arm?: number; hold?: number; A?: object; B?: object } } | null} */
let panel=null;
/** @type {number | null} */
let liveSlot=null;
let generation=0;
/** @param {Song} s @param {{ thing?: number; end?: number; t?: number; bus?: number; slot?: number } | null | undefined} p */
function place(s,p) {
  if (!p || typeof p!=='object') return null;
  if (p.thing!=null) {
    const t=find(s,p.thing), end=p.end??0;
    if (!t || !Number.isInteger(end) || end<0 || end>=root.S88Tabletop.kind(t.kind).outs.length) return null;
    return {t:room(s),thing:p.thing,end};
  }
  const track=Number.isInteger(p.t), bus=p.bus??-1;
  if(!track && !Number.isInteger(bus)) return null;
  const strip=track?s.tracks[p.t]:bus===-1?s.mix:s.buses?.[bus];
  if(!strip && (track || bus!==-1)) return null;
  /** @type {{ t?: number; bus?: number; slot?: number }} */
  const q=track?{t:p.t}:{bus};
  if(p.slot!=null) {
    if(!Number.isInteger(p.slot) || !strip?.inserts?.[p.slot]) return null;
    q.slot=p.slot;
  }
  return q;
}
function inputs(s,t) {
  function probe(key,i) {
    const cord=t.slot!=null && state(s)?.strings.find(q=>q[2]===t.slot && q[3]===i);
    const at=cord?place(s,{thing:cord[0],end:cord[1]}):place(s,t.video?.[key]);
    return at && {at,gain:cord?cord[4]/100:1};
  }
  const a=probe('A',0)||{at:whole,gain:1}, b=probe('B',1);
  // An insert on its own compares the same channel either side of processing.
  return [{...a,row:!b && a.at.slot!=null?2:0},{...(b||a),row:b||a.at.slot!=null?0:1}];
}
// Studios can mix their parts on a private bus. The Table also inserts
// its sound generator ahead of the track's own effects.
function enginePlace(s,at) {
  const track=s.tracks[at.t];
  if(at.thing!=null || !track?.host) return at;
  if(track.host.id==='tabletop') {
    if(at.slot==null) return at;
    const before=track.inserts.slice(0,at.slot).filter(x=>x?.type && x.type!=='OFF');
    return {...at,slot:1+before.length};
  }
  if(at.slot==null && root.S88.hosts) {
    const {bus}=root.S88.hosts.printOutputs(s,at.t);
    if(bus!=null) return {bus};
  }
  return at;
}
/** @param {{ set?: Record<string, number> }} t */
function settings(t) {
  /** @type {Record<string, number>} */
  const values={};
  for(const d of kind().dials) {
    const v=t.set?.[d.id];
    values[d.id]=Number.isFinite(v)?Math.max(0,Math.min(100,v)):d.rest;
  }
  return values;
}
function change(s,id,a) {
  const saved=a.scope!=null, t=saved?find(s,a.scope):panel;
  if(t?.kind!=='scope') return null;
  const set=settings(t), video={...t.video}, next={...t,set,video};
  let strings=saved?state(s).strings:null;
  const frame=Number.isSafeInteger(a.frame)&&a.frame>=0?a.frame:0;
  if(id==='set') {
    if(!Object.hasOwn(set,a.key)||!Number.isFinite(a.value)||a.value<0||a.value>100) return null;
    set[a.key]=a.value;
    if(a.key==='SINGLE') {video.arm=frame;delete video.hold;}
  } else if(id==='preset') {
    const p=kind().presets.find(q=>q[0]===a.name);
    if(!p) return null;
    next.set={...p[1]}; video.arm=frame; delete video.hold;
    const [,,stereo,effect,duet]=kind().presets;
    const [first,other]=inputs(s,t), at=first.at;
    if(p===stereo||p===effect) {
      delete video.B;
      if(saved) strings=strings.filter(q=>q[2]!==t.slot||q[3]!==1);
      if(p===effect && at.slot==null) {
        const strips=[at,...s.tracks.map((_,t)=>({t})),...(s.buses||[]).map((_,bus)=>({bus})),whole];
        for(const q of strips) {
          const strip=q.t!=null?s.tracks[q.t]:q.bus<0?s.mix:s.buses?.[q.bus];
          const slot=strip?.inserts?.findIndex(x=>x?.type && x.type!=='OFF');
          if(!(slot>=0)) continue;
          video.A=q.t!=null?{t:q.t,slot}:{bus:q.bus,slot};
          if(saved) strings=strings.filter(q=>q[2]!==t.slot);
          break;
        }
      }
      if(p===stereo && at.slot!=null) {
        const {slot,...source}=at;
        video.A=source;
      }
    } else if(p===duet && other.at===at) {
      const another=state(s)?.things.find(x=>x.slot!==at.thing && root.S88Tabletop.kind(x.kind).outs.length);
      if(another && saved) strings=[...strings,[another.slot,0,t.slot,1,100,0]];
      else {
        const track=s.tracks.findIndex((_,i)=>i!==at.t);
        if(track>=0) video.B={t:track};
      }
    }
  } else if(id==='hold') {
    if(a.on) video.hold=frame;
    else delete video.hold;
  } else if(id==='arm') {
    set.SINGLE=100;video.arm=frame;delete video.hold;
  } else {
    if(!['A','B'].includes(a.key)) return null;
    const q=a.auto?null:place(s,a);
    if(!q&&!a.auto) return null;
    const end=+(a.key==='B');
    if(saved) strings=strings.filter(x=>x[2]!==t.slot || x[3]!==end);
    if(saved && q?.thing!=null) {
      strings.push([q.thing,q.end,t.slot,end,100,0]);
      delete video[a.key];
    } else if(q) video[a.key]=q;
    else delete video[a.key];
  }
  if(!saved) return next;
  const path=['tracks',room(s),'host','state'];
  const ops=[O.set([...path,'things',state(s).things.indexOf(t)],next)];
  if(strings!==state(s).strings) ops.push(O.set([...path,'strings'],strings));
  return ops;
}
const invalid=()=>root.S88L10n.t('scope-invalid');
const address={t:'int?',bus:'int?',slot:'int?',thing:'int?',end:'int?'};
const edits={set:{key:'str',value:'num'},preset:{name:'str'},source:{key:'str',auto:'bool?',...address},hold:{on:'bool'},arm:{}};
const savedScope=(/** @type {Song} */ s)=>state(s)?.things?.find((/** @type {TableThing} */ q)=>q.kind==='scope');
const needsScope=(/** @type {CommandCtx} */ c)=>savedScope(c.s)?null:['room.add',{kind:'scope'}];
/** @param {string} id @returns {NonNullable<CommandSpec['gen']>} */
const scopeGen=id=>(c,r)=>{
  const t=savedScope(c.s);
  if(!t) return null;
  if(id==='live') return {scope:t.slot,on:liveSlot!==t.slot};
  if(id==='set') { const ds=kind().dials; return {scope:t.slot,key:ds[Math.floor(r()*ds.length)].id,value:Math.floor(r()*101)}; }
  if(id==='preset') return {scope:t.slot,name:'Steady wave'};
  if(id==='source') return {scope:t.slot,key:r()<.5?'A':'B',t:Math.floor(r()*c.s.tracks.length)};
  if(id==='hold') return {scope:t.slot,on:r()<.5};
  return {scope:t.slot};
};
C.defs('scope',[
  {id:'scope.open',args:{scope:'int?',...address},writes:[],goes:true,icon:'pVid',
    label:()=>kind().title,tip:()=>kind().about,
    when:(c,a)=>a.scope!=null?find(c.s,a.scope)?.kind==='scope':!!place(c.s,a),whyNot:invalid,gen:(/** @type {CommandCtx} */ c)=>({t:c.t}),
    run:(c,a)=>{
      const at=place(c.s,a);
      if(a.scope==null) generation++;
      panel=a.scope==null?{kind:'scope',set:{MODE:at.slot==null?0:25},video:{A:at}}:null;
      if(root.document) root.S88Bench.openPanel?.(a.scope);
      return true;
    }},
  {id:'scope.live',args:{scope:'int',on:'bool'},writes:[],goes:true,icon:'pVid',
    label:()=>root.S88L10n.t('scope-live'),tip:()=>kind().about,
    when:(c,a)=>find(c.s,a.scope)?.kind==='scope',whyNot:invalid,needs:needsScope,gen:scopeGen('live'),
    run:(_c,a)=>{
      liveSlot=a.on?a.scope:null;
      if(root.document) root.S88Bench.releaseVideo?.();
      generation++;
      return true;
    }},
  {id:'scope.close',args:{},writes:[],goes:true,icon:'pVid',label:()=>root.S88L10n.t('scope-close'),tip:()=>kind().about,gen:()=>({}),
    run:()=>{if(root.document) root.S88Bench.closePanel?.();panel=null;return true;}},
  ...Object.entries(edits).map(([id,args])=>({
    id:'scope.'+id,args:{scope:'int?',frame:'int?',...args},writes:['tracks'],icon:'pVid',
    label:()=>root.S88L10n.t('scope-'+id),tip:()=>kind().about,
    when:(c,a)=>!!change(c.s,id,a),whyNot:invalid,needs:needsScope,gen:scopeGen(id),
    run:(c,a)=>{
      const value=change(c.s,id,a);
      if(id==='arm'||id==='preset'||a.key==='SINGLE'||id==='source') generation++;
      if(a.scope!=null) return value;
      panel=value;return true;
    }
  }))
]);
root.S88Bench={live:slot=>slot==null||slot===liveSlot,get generation(){return generation;},inputs,enginePlace,settings,place,kind,current:()=>panel,
  item:({t,g,slot})=>({label:kind().title,go:()=>C.exec('scope.open',{t,bus:g,slot})})};
})(window);
