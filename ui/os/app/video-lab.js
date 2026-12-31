// Edits to picture tracks. Plan against a private copy so a bad cable, cut
// or control rejects the entire gesture before anything enters undo.
(function () {
'use strict';
const { S88Ops: O, S88C: C, S88VideoLab: V } = window;
const msg = window.S88L10n.t;
/** @param {PictureTrack} t @param {string} prefix */
function disconnect(t, prefix) {
  t.routes = t.routes.filter(r => !r.target.startsWith('vid.lab.' + t.id + '.' + prefix + '.'));
}
/** @template {{id:number}} Item
 * @param {Item[]} items @param {number} id @param {number} to */
function move(items, id, to) {
  const at = items.findIndex(x => x.id === id);
  if (at < 0 || !Number.isInteger(to) || to < 0 || to >= items.length) return false;
  items.splice(to, 0, ...items.splice(at, 1));
  return true;
}
/** @param {PictureLab} lab @param {CommandArgs} a */
function track(lab, a) {
  if (a.action === 'add') {
    const id = lab.next++;
    lab.tracks.push({ id, name: a.name ?? msg('rows-video'), mute: 0, solo: 0,
      opacity: 1, blend: 'over', x: .5, y: .5, size: 1, turn: 0,
      clips: [], stages: [], routes: [],
      signals: [{ source: 'self', mode: 'mix', level: 1, cutoff: .5, softness: 0 }] });
    const added=lab.tracks.at(-1);
    return !a.source || !!added && clip(lab,added,a);
  }
  if (a.action === 'move') return move(lab.tracks, a.track, a.to);
  if (a.action !== 'remove' || !lab.tracks.some(t => t.id === a.track)) return false;
  lab.tracks = lab.tracks.filter(t => t.id !== a.track);
  for (const t of lab.tracks) for (const s of t.signals) {
    if (s.source === 'track:' + a.track) s.source = '';
  }
  return true;
}
/** @param {PictureLab} lab @param {PictureTrack} t @param {CommandArgs} a */
function stage(lab, t, a) {
  if (a.action === 'add') {
    const spec = V.kinds[a.kind];
    if (!spec || !Object.hasOwn(V.kinds, a.kind)) return false;
    t.stages.push({ id: lab.next++, kind: a.kind, on: 1, wet: 1, cross: 0,
      ...V.defaults(spec) });
    return true;
  }
  if (a.action === 'move') return move(t.stages, a.id, a.to);
  if (a.action !== 'remove' || !t.stages.some(s => s.id === a.id)) return false;
  t.stages = t.stages.filter(s => s.id !== a.id);
  for (const s of t.stages) if (s.cross === a.id) s.cross = 0;
  disconnect(t, 'stage.' + a.id);
  return true;
}
/** @param {PictureLab} lab @param {PictureTrack} t @param {CommandArgs} a @param {[string,string][]} [copies] */
function clip(lab, t, a, copies) {
  if (a.action === 'add') {
    const c = { id: lab.next++, source: a.source, at: a.at ?? 0, len: a.len ?? 4,
      offset: 0, rate: 1, loop: 0, fadeIn: 0, fadeOut: 0, inElapsed: 0, outElapsed: 0, warp: [] };
    t.clips.push(a.source === 'words' ? { ...c, words: V.defaults(V.kinds.words ?? {}) } : c);
    return true;
  }
  const i = t.clips.findIndex(c => c.id === a.id);
  const c = t.clips[i];
  if (!c) return false;
  const end = c.at + c.len;
  // A new clip owns its own copy of the original motion assignments.
  const duplicate = () => {
    const id = lab.next++;
    const prefix = 'vid.lab.' + t.id + '.clip.';
    const source = prefix + c.id + '.';
    copies?.push([source,prefix+id+'.']);
    for (const r of t.routes.filter(x => x.target.startsWith(source))) {
      t.routes.push({ ...r, target: prefix + id + '.' + r.target.slice(source.length) });
    }
    return id;
  };
  switch (a.action) {
    case 'remove':
      t.clips.splice(i, 1);
      disconnect(t, 'clip.' + c.id);
      break;
    case 'copy':
      t.clips.push({ ...O.clone(c), id: duplicate(), at: a.at ?? end });
      break;
    case 'move': c.at = a.at; break;
    case 'slip': c.offset += a.by; break;
    case 'loop': c.loop = a.len; break;
    case 'warp': c.warp = O.clone(a.points); break;
    case 'fade':
      if (a.fadeIn == null && a.fadeOut == null) return false;
      if (a.fadeIn != null) { c.fadeIn = a.fadeIn; c.inElapsed = 0; }
      if (a.fadeOut != null) { c.fadeOut = a.fadeOut; c.outElapsed = 0; }
      break;
    case 'crossfade': {
      const next = t.clips.find(x => x.id === a.other);
      if (!next || next.at <= c.at || next.at >= end || next.at + next.len < end) return false;
      next.fadeIn = c.fadeOut = end - next.at;
      next.inElapsed = c.outElapsed = 0;
      break;
    }
    case 'trim': {
      const start = a.at ?? c.at;
      const stop = a.len == null ? end : start + a.len;
      if (stop <= c.at || start >= end || start >= stop) return false;
      t.clips[i] = V.cut(c, start - c.at, stop - c.at);
      break;
    }
    case 'stretch': {
      const factor = a.len / c.len;
      c.len = a.len; c.rate /= factor;
      c.inElapsed *= factor; c.outElapsed *= factor;
      c.fadeIn *= factor; c.fadeOut *= factor;
      for (const p of c.warp) { p[0] *= factor; p[1] *= factor; }
      break;
    }
    case 'split': {
      const at = a.at - c.at;
      if (!(at > 0 && at < c.len)) return false;
      const right = { ...V.cut(c, at, c.len), id: duplicate() };
      t.clips.splice(i, 1, V.cut(c, 0, at), right);
      break;
    }
    default: return false;
  }
  return true;
}
/** @param {PictureLab} lab @param {string} op @param {CommandArgs} a @param {[string,string][]} copies */
function change(lab, op, a, copies) {
  if (op === 'paint') {
    (lab.sheets ||= {})[a.slot] = O.clone(a.sheet);
    return true;
  }
  if (op === 'track') return track(lab, a);
  if (op === 'set') {
    if (a.address === 'vid.lab.shape') { lab.shape = a.value; return true; }
    for (const t of lab.tracks) {
      const p = V.control(t, a.address);
      if (!p) continue;
      const c = t.clips.find(item => item === p.owner);
      if (c) {
        if (p.key === 'fadeIn') c.inElapsed = 0;
        if (p.key === 'fadeOut') c.outElapsed = 0;
        if (p.key === 'source' && c.source !== a.value) {
          if (a.value === 'words') c.words = V.defaults(V.kinds.words ?? {});
          else {
            delete c.words;
            disconnect(t, 'clip.' + c.id + '.words');
          }
        }
      }
      return Reflect.set(p.owner, p.key, a.value);
    }
    return false;
  }
  const t = lab.tracks.find(x => x.id === a.track);
  if (!t) return false;
  switch (op) {
    case 'clip': return clip(lab, t, a, copies);
    case 'preset': {
      const patch=V.presets.find(([name])=>a.name===name);
      if (!patch) return false;
      for (const old of t.stages) disconnect(t,'stage.'+old.id);
      t.stages=[];
      for (const spec of patch.slice(1)) {
        if (typeof spec==='string' || !stage(lab,t,{action:'add',kind:spec.kind})) return false;
        Object.assign(t.stages[t.stages.length-1]||{},spec);
      }
      return true;
    }
    case 'stage': return stage(lab, t, a);
    case 'signal':
      if (!(a.socket >= 0 && a.socket < 4)) return false;
      while (t.signals.length <= a.socket) {
        t.signals.push({ source: '', mode: 'mix', level: 1, cutoff: .5, softness: 0 });
      }
      const input = t.signals[a.socket];
      if (!input) return false;
      input.source = a.source;
      return true;
    case 'route': {
      const r = { target: a.target, by: a.by, track: a.audio ?? -1, index: a.index ?? 0, depth: a.depth };
      t.routes = t.routes.filter(x => x.target !== r.target || x.by !== r.by
        || x.track !== r.track || x.index !== r.index);
      if (r.depth !== 0) t.routes.push(r);
      return true;
    }
    default: return false;
  }
}
/** @param {Song} s @param {string} op @param {CommandArgs} a */
function plan(s, op, a) {
  const lab = O.clone(s.videoLab ?? { shape: 'wide', next: 1, tracks: [] });
  /** @type {[string,string][]} */
  const copies=[];
  if (!change(lab, op, a, copies) || !V.valid(lab, s.tracks.length)) return [];
  if (O.equal(lab,s.videoLab)) return [];
  const ops = [O.set(['videoLab'],lab)];
  const lanes = s.automation?.filter(l => {
    const address=l.target.param;
    if (!address.startsWith('vid.lab.')) return true;
    return lab.tracks.some(t=>V.control(t,address));
  });
  if(lanes) {
    for(const [from,to] of copies) for(const lane of lanes.slice()){
      if(!lane.target.param.startsWith(from)) continue;
      if(lanes.length>=64) return [];
      const copy=O.clone(lane);
      let n=lanes.length+1;
      while(lanes.some(l=>l.id==='a'+n)) n++;
      copy.id='a'+n;
      copy.target.param=to+lane.target.param.slice(from.length);
      lanes.push(copy);
    }
    const next={...s,videoLab:lab};
    lanes.forEach((lane,i)=>{
      if(!lane.target.param.startsWith('vid.lab.')) return;
      const label=V.setting(next,lane.target.param)?.label.slice(0,24);
      if(!label || label===lane.target.label) return;
      const name=lane.name===lane.target.label?.toUpperCase()?label.toUpperCase():lane.name;
      lanes[i]={...lane,...(name?{name}:{}),target:{...lane.target,label}};
    });
  }
  if (lanes && !O.equal(lanes,s.automation)) ops.push(O.set(['automation'],lanes));
  return ops;
}
/** @param {Song} song @param {string} op @param {CommandArgs} a */
function refusal(song,op,a){
  const target=String(a.address??a.target??'');
  if(op==='set'){
    const t=song.videoLab?.tracks.find(q=>target.startsWith('vid.lab.'+q.id+'.'));
    const d=t && V.control(t,target);
    if(!d) return msg('videolab-missing',{target});
    const value=String(a.value).slice(0,60);
    return msg(Reflect.get(d.owner,d.key)===a.value?'videolab-same':'videolab-value',{target,value});
  }
  const details=Object.entries(a).filter(([,v])=>typeof v!=='object')
    .map(([k,v])=>k+' '+String(v).slice(0,60)).join(', ');
  return msg('videolab-invalid',{command:'video.'+op,details});
}
/** @param {string} op @param {Record<string,string>} args @returns {CommandSpec} */
const edit = (op, args) => ({
  id: 'video.' + op, args, writes: ['videoLab','automation'], icon: 'pVid',
  label: () => msg('videolab-' + op), tip: () => msg('videolab-' + op + '-tip'),
  gen: c=>{
    const t=c.s.videoLab?.tracks[0];
    if(op==='track') return {action:'add',source:'paint:0'};
    if(op==='paint') return {slot:0,sheet:{period:1,frames:[[]]}};
    if(!t) return null;
    const track=t.id, target='vid.lab.'+track+'.opacity';
    switch(op){
      case 'preset': return {track,name:V.presets[0]?.[0]};
      case 'clip': return {track,action:'add',source:'words'};
      case 'stage': return {track,action:'add',kind:'color'};
      case 'signal': return {track,socket:1,source:'film'};
      case 'set': return {address:target,value:t.opacity===1?.5:1};
      case 'route': return {track,target,by:'lfo',depth:.1};
      default: return null;
    }
  },
  when: (c, a) => !!plan(c.s, op, a).length,
  whyNot: (c,a) => refusal(c.s,op,a),
  run: (c, a) => plan(c.s, op, a),
});
// A sheet keeps its existing vector strokes. The HD drawing above them
// owns its palette, frames and optional scene. Allocate both in one edit.
/** @param {Song} song @param {CommandArgs} a @returns {Op[]} */
function attach(song,a){
  const {drawings:store,paint,motion}=window.S88App;
  if(!song.videoLab) return [];
  const lab=O.clone(song.videoLab);
  const t=lab?.tracks.find(q=>q.id===a.track);
  if(!lab || !t || !['paint','motion'].includes(a.action)) return [];
  const c=t.clips.find(q=>q.id===a.id),fx=t.stages.find(q=>q.id===a.id);
  let slot=store.nextPicture(song);
  const ops=[];
  if(c?.source.startsWith('drawing:')) slot=Number(c.source.slice(8));
  else{
    const id=fx?.kind==='paint'?Number(fx['sheet']):c?.source.startsWith('paint:')?Number(c.source.slice(6)):-1;
    if(id<0 || id>65535) return [];
    const sheets=lab.sheets ||= {};
    const sheet=sheets[id] ||= {period:1,frames:[[]]};
    slot=sheet.drawing??slot;
    sheet.drawing=slot;
    if(!V.valid(lab,song.tracks.length)) return [];
    if(!O.equal(lab,song.videoLab)) ops.push(O.set(['videoLab'],lab));
  }
  if(slot>65535) return [];
  if(!paint.clip(song,slot)){
    if(!paint.room(song)) return [];
    const pal=song.drawings?.motion.find(sc=>sc?.slot===slot)?.pal||paint.defPal();
    ops.push(...store.clipOps(song,slot,{name:store.pictureName(song),n:1,pal,data:'',
      fd:[store.frameTo(new Uint8Array(paint.FRAME_BYTES))]}));
  }
  if(a.action==='motion' && !song.drawings?.motion.some(sc=>sc?.slot===slot)){
    const sc=window.S88Motion.defScene();
    sc.slot=slot;sc.bg=0;
    ops.push(...motion.sceneOps(O.applyAll(song,ops),motion.nextScene(song),sc));
  }
  return ops;
}
C.defs('vid', [
  {id:'video.art',args:{track:'int',id:'int',action:'str'},writes:['videoLab','drawings'],icon:'pencil',
    label:()=>msg('videolab-art'),tip:()=>msg('videolab-art-tip'),
    gen:c=>{
      for(const t of c.s.videoLab?.tracks||[]){
        const clip=t.clips.find(x=>x.source.startsWith('paint:'));
        if(clip) return {track:t.id,id:clip.id,action:'motion'};
      }
      return null;
    },
    when:(c,a)=>!!attach(c.s,a).length,whyNot:(c,a)=>refusal(c.s,'art',a),run:(c,a)=>attach(c.s,a)},
  edit('preset', { track:'int', name:'str' }),
  edit('paint', { slot: 'int', sheet: 'obj' }),
  edit('track', { action: 'str', track: 'int?', name: 'str?', to: 'int?', source:'str?' }),
  edit('clip', { action: 'str', track: 'int', id: 'int?', source: 'str?', at: 'num?', len: 'num?',
    by: 'num?', other: 'int?', fadeIn: 'num?', fadeOut: 'num?', points: 'list?' }),
  edit('signal', { track: 'int', socket: 'int', source: 'str' }),
  edit('stage', { action: 'str', track: 'int', id: 'int?', kind: 'str?', to: 'int?' }),
  edit('set', { address: 'str', value: 'num|str' }),
  edit('route', { track: 'int', target: 'str', by: 'str', audio: 'int?', index: 'int?', depth: 'num' }),
]);
})();
