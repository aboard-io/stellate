// Patch, case dials and named memories travel with the thing, including through undo.
(function (/** @type {any} */ root) {
'use strict';
const { S88Ops:O, S88C:C }=root;
const score=()=>root.S88VideoScore;
const desk=(/** @type {{ kind?: string }} */ t)=>t.kind==='videosynth';
const rows=(/** @type {{ kind?: string }} */ t)=>desk(t)?score().modules.flatMap((/** @type {unknown[]} */ q)=>q[1]):score().tube;
const table=(/** @type {Song} */ s)=>s.tracks.findIndex(t=>t.host?.id==='tabletop');
const find=(/** @type {Song} */ s,/** @type {number} */ slot)=>s.tracks[table(s)]?.host.state.things.find((/** @type {{ slot: number }} */ t)=>t.slot===slot);
/** @param {string} socket @param {string} from */
function accepts(socket,from) {
  const {modules,sockets}=score();
  if (!Object.hasOwn(sockets,socket)) return false;
  const index=(/** @type {string} */ name)=>modules.findIndex((/** @type {unknown[]} */ q)=>q[0]===name);
  /** @type {Record<string, string>} */
  const alias={Key:'Mix',Deflect:'Scan'};
  const end=index(alias[socket] || socket);
  return index(from)>=0 && index(from)<end;
}
// The host part of an imported song is open. Read only the controls and
// forward connections this version knows, even before the first edit.
/** @param {{ kind?: string; set?: Record<string, number>; video?: { preset?: string; set?: Record<string, number>; moves?: Record<string, object>; wire?: Record<string, string>; bank?: unknown[]; clip?: string; photo?: string; text?: string } }} t */
function patch(t) {
  const v=t.video||{}, picture=desk(t)&&score().pictures.find((/** @type {unknown[]} */ q)=>q[1]===v.preset);
  /** @type {Record<string, number>} */
  const set={};
  /** @type {Record<string, object>} */
  const moves={};
  /** @type {Record<string, string>} */
  const wire={};
  for (const [k,,d] of rows(t)) {
    const x=t.set?.[k]??v.set?.[k];
    set[k]=Number.isFinite(x)?Math.min(100,Math.max(0,x)):picture?.[2]?.[k]??d;
    const m=v.moves?.[k] && mover(v.moves[k]);
    if(m) moves[k]=m;
  }
  for(const k in score().sockets) if(accepts(k,v.wire?.[k])) wire[k]=v.wire[k];
  /** @type {{ set: Record<string, number>; moves: Record<string, object>; wire: Record<string, string>; bank?: unknown[]; clip?: string; photo?: string; text?: string }} */
  const result={set,moves,wire};
  if(Array.isArray(v.bank)) result.bank=v.bank.filter(b=>typeof b?.name==='string' && b.item).slice(-32);
  for (const k of ['clip','photo','text']) {
    const value=v[k];
    if(typeof value!=='string' || value.length>160) continue;
    if(k!=='text' && (!/^[\w.:-]+$/.test(value) || value.startsWith('synth:') &&
        (desk(t)||k!=='clip'||!/^synth:[0-9]+$/.test(value)))) continue;
    if(value.startsWith('scope:') && k!=='text' && (k!=='clip'||!/^scope:\d+$/.test(value))) continue;
    result[k]=value;
  }
  return result;
}
function mover(a) {
  if (a.track!=null && (!Number.isInteger(a.track)||a.track< -1||a.track>=64)) return null;
  if (!Number.isFinite(a.deep) || Math.abs(a.deep)>100) return null;
  if (['SLOW','SECOND'].includes(a.by)) return {by:a.by,deep:a.deep};
  if (['PITCH','METER'].includes(a.by))
    return {by:a.by,deep:a.deep,track:a.track??-1};
  const m=root.S88NewSchool.mover(a);
  if (m && a.track===-1) m.track=-1;
  return m;
}
const valid=(t,k,v)=>rows(t).some(q=>q[0]===k) && Number.isFinite(v) && v>=0 && v<=100;
const physical=(t,k)=>!desk(t)||score().caps.includes(k);
function turn(t,k,v) {
  const map=physical(t,k)?t:t.video;
  (map.set||={})[k]=v;
}
function edit(t,id,a) {
  const v=t.video||={};
  if (id==='set') {
    if (!valid(t,a.key,a.value)) return false;
    turn(t,a.key,a.value);
  } else if (id==='source') {
    if (!['clip','text','photo'].includes(a.key) || (!desk(t)&&a.key!=='clip')) return false;
    if (typeof a.value!=='string' || a.value.length>160) return false;
    if (a.key!=='text' && !/^[\w.:-]+$/.test(a.value)) return false;
    if (a.value.startsWith('synth:') && a.key==='clip' && (desk(t)||!/^synth:[0-9]+$/.test(a.value))) return false;
    if (a.key==='clip' && a.value.startsWith('scope:') && !/^scope:\d+$/.test(a.value)) return false;
    v[a.key]=a.value;
    if (desk(t)) turn(t,'SOURCE',{clip:a.value==='film'?40:20,photo:60,text:100}[a.key]);
  } else if (id==='move') {
    if (!valid(t,a.key,0)) return false;
    v.moves||={};
    if (!a.by) delete v.moves[a.key];
    else {
      const m=mover(a);
      if (!m) return false;
      v.moves[a.key]=m;
    }
  } else if (!desk(t)) return false;
  else if (id==='patch') {
    if (!accepts(a.socket,a.from)) return false;
    (v.wire||={})[a.socket]=a.from;
  } else {
    const name=typeof a.name==='string' && a.name.trim();
    if (!name || name.length>48) return false;
    const bank=v.bank||[], p=score().pictures.find(q=>q[1]===name);
    if (id==='keep') {
      if (p) return false;
      const {bank:ignored,...item}=patch(t);
      v.bank=[...bank.filter(q=>q.name!==name),{name,item}].slice(-32);
    } else {
      const item=a.item || (p?{set:p[2],moves:p[3]}:bank.find(q=>q.name===name)?.item);
      if (!item || typeof item!=='object') return false;
      t.set={}; t.video={bank};
      for (const [key,value] of Object.entries(item.set||{}))
        if (!edit(t,'set',{key,value})) return false;
      for (const [socket,from] of Object.entries(item.wire||{}))
        if (!edit(t,'patch',{socket,from})) return false;
      for (const [key,m] of Object.entries(item.moves||{}))
        if (!edit(t,'move',{...m,key})) return false;
      for (const key of ['text','photo','clip']) if (typeof item[key]==='string')
        if (key==='text' || /^[\w.:-]+$/.test(item[key]) && !item[key].startsWith('synth:'))
          t.video[key]=item[key].slice(0,160);
    }
  }
  return true;
}
function change(s,id,a) {
  const t=find(s,a.slot);
  if (!t || !(desk(t)||t.kind==='monitor')) return null;
  if(id==='source' && a.key==='clip' && /^scope:/.test(a.value) && find(s,+a.value.slice(6))?.kind!=='scope') return null;
  if(id==='move' && a.track>=s.tracks.length) return null;
  const next=O.clone(t);
  if (!next.video || typeof next.video!=='object' || Array.isArray(next.video)) next.video={};
  for (const k of ['moves','set','wire']) if (typeof next.video[k]!=='object' || Array.isArray(next.video[k])) delete next.video[k];
  if(next.video.bank) next.video.bank=patch(t).bank||[];
  if (!edit(next,id,a)) return null;
  const track=table(s), list=s.tracks[track].host.state.things;
  return [O.set(['tracks',track,'host','state','things',list.indexOf(t)],next)];
}
const actions={
  set:{key:'str',value:'num'}, patch:{socket:'str',from:'str'},
  source:{key:'str',value:'str'}, preset:{name:'str',item:'obj?'}, keep:{name:'str'},
  move:{key:'str',by:'str?',deep:'num?',track:'int?',lfo:'int?',lane:'str|int?'}
};
/** @param {string} id @returns {NonNullable<CommandSpec['gen']>} */
const genFor=id=>(c,r)=>{
  /** @type {TableThing[]} */
  const list=c.s.tracks[table(c.s)]?.host?.state?.things || [];
  const t=list.find(desk) || (['set','source','move'].includes(id)?list.find(q=>q.kind==='monitor'):null);
  if (!t) return null;
  const ks=rows(t).map((/** @type {[string, ...unknown[]]} */ q)=>q[0]);
  if (id==='set') return {slot:t.slot,key:ks[Math.floor(r()*ks.length)],value:Math.floor(r()*101)};
  if (id==='source') return {slot:t.slot,key:desk(t)?'text':'clip',value:desk(t)?'TEST':'film'};
  if (id==='move') return {slot:t.slot,key:ks[Math.floor(r()*ks.length)],by:'SLOW',deep:Math.floor(r()*101)};
  if (id==='patch') {
    /** @type {S88VideoScoreApi} */
    const sheet=score();
    const pairs=Object.keys(sheet.sockets).flatMap(socket=>sheet.modules.map(m=>m[0]).filter(from=>accepts(socket,from)).map(from=>({socket,from})));
    return pairs.length?{slot:t.slot,...pairs[Math.floor(r()*pairs.length)]}:null;
  }
  if (id==='preset') return {slot:t.slot,name:score().pictures[Math.floor(r()*score().pictures.length)][1]};
  return {slot:t.slot,name:'Walk patch'};
};
/** @type {Record<string, string>} */
const TIPS = { set: 'Turn one knob of the video synth or the monitor', patch: 'Run a cable from one socket of the video synth to another', move: 'Have a track, a lane or a slow wave turn a knob of it',
  source: 'Choose which picture goes in: a photo, the film of the song, the sound, the notes', preset: 'Set every knob and cable of it at once', keep: 'Keep how it is set now, to call back later' };
C.defs('videosynth',Object.entries(actions).map(([id,args])=>({
  id:'videosynth.'+id, args:{slot:'int',...args}, writes:['tracks'], icon:'pVid',
  label:()=>score().words[id],tip:()=>TIPS[id],
  when:(c,a)=>!!change(c.s,id,a),
  whyNot:(c,a)=>score().words[find(c.s,a.slot)?'invalid':'missing'],
  gen:genFor(id),
  run:(c,a)=>change(c.s,id,a)
})));
// What is kept in the thing goes with the song. This keeps it for every song.
C.defs('videosynth',[{
  id:'videosynth.save', args:{slot:'int',name:'str'}, writes:[], icon:'save',
  label:()=>score().words.save,tip:'Keep the picture as it is now on this computer, by name',
  words:['keep','preset','picture'], outside:'it is kept on this computer', noGen:'it writes to the computer',
  when:(c,a)=>!!change(c.s,'keep',a),
  whyNot:(c,a)=>score().words[find(c.s,a.slot)?'invalid':'missing'],
  run:(c,a)=>{
    const {bank:_,...item}=patch(find(c.s,a.slot));
    return root.S88L.saveUser('videosynth',a.name.trim(),item).then(()=>true);
  }
}]);
root.S88VideoPatch = {find,table,patch,accepts};
})(window);
