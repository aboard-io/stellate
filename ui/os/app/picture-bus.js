// A single insert on the video row. Display cables travel with their stands.
(function (/** @type {any} */ root) {
'use strict';
const {S88C:C,S88Ops:O}=root;
/** @type {[string,string[]][]} */
const groups=[
  ['Sweep',['LINE','FRAME','DRIFT','BEND','MIRROR']],
  ['Key',['CUT','SOFT','KEY','DYE','HUE']],
  ['Tape',['JITTER','SYNC','WEAR','DROP','SORT']],
  ['Store',['SLIT','MOSH','HOLD','ZOOM','TURN']],
  ['Return',['ECHO','MIX']]
];
const defaults=Object.fromEntries(groups.flatMap(([,keys])=>keys.map(k=>[k,0])));
Object.assign(defaults,{LINE:16,FRAME:9,DRIFT:12,CUT:50,SOFT:12,ZOOM:50,TURN:50,MIX:100});
/** @type {[string,string,Record<string,number>][]} */
const presets=[
 ['Linen','Fine bands push the picture sideways.',{BEND:13,FRAME:48,LINE:8}],
 ['Tidal clock','The bottom of the frame slips away first.',{SYNC:43,JITTER:9,ECHO:35}],
 ['Weather map','Brightness draws hot islands in a cold sea.',{DYE:96,HUE:62,BEND:7}],
 ['Paper cut','A second image shows through the highlights.',{KEY:100,CUT:61,SOFT:3}],
 ['Silver fog','Soft highlights let the second picture bleed in.',{KEY:77,SOFT:92,DYE:25}],
 ['Walking seam','A moving vertical slit leaves the past behind.',{SLIT:92}],
 ['Wind tunnel','Each passing frame pulls the edges closer.',{ZOOM:69,ECHO:89}],
 ['Shell','A small turn coils bright edges into a spiral.',{TURN:58,ZOOM:62,ECHO:93,DYE:48}],
 ['Cold print','Blue shadows linger on the glass.',{DYE:63,HUE:55,ECHO:74,ZOOM:45}],
 ['Underpass','Reflections fold into a receding corridor.',{MIRROR:43,ZOOM:39,ECHO:90}],
 ['Moth','Four wings beat around a fixed point.',{MIRROR:88,BEND:22,LINE:7,FRAME:4}],
 ['Loose winding','A worn reel loses its grip on the picture.',{JITTER:43,WEAR:40,DROP:27}],
 ['Leader','Long streaks of missing oxide cut the image.',{DROP:92,WEAR:66,SYNC:12}],
 ['Landslide','Moving blocks carry old colors into the next shot.',{MOSH:92,ECHO:32}],
 ['Rag rug','Rows unravel into short runs of sorted light.',{SORT:100,JITTER:16}],
 ['Bar code','The brightest pixels collect on one side of each stripe.',{SORT:91,DYE:59,HUE:32}],
 ['Hot glass','The picture bends around its own bright spots.',{BEND:52,LINE:3,FRAME:2,DRIFT:6}],
 ['Rain gauge','Each scan line follows a different part of the wave.',{BEND:68,LINE:72,FRAME:37,DRIFT:31}],
 ['Orbit','A tilted echo turns behind a sharp key.',{KEY:84,ECHO:79,TURN:32}],
 ['Strata','A slow scan preserves layers of broken tape.',{SLIT:75,DROP:44,WEAR:39}],
 ['Wet cement','Motion drags sorted pixels into heavy streaks.',{MOSH:85,SORT:84,JITTER:8}],
 ['Copper lake','Two golden reflections meet at a rippling edge.',{HUE:9,DYE:72,MIRROR:40,BEND:15}],
 ['Transit','An unlocked frame rolls through a colored afterimage.',{SYNC:74,ECHO:66,DYE:48}],
 ['Fire escape','A staircase of drifting red lines leads into the frame.',{LINE:27,FRAME:21,BEND:35,TURN:52,ZOOM:61,ECHO:78,HUE:90,DYE:84}]
];
/** @param {Song} s @param {unknown} ref */
const valid=(s,ref)=>{
  if(typeof ref!=='string'||ref.length>160) return false;
  if(/^(film|dry|glitch|field:[0-9a-fA-F]{6}|photo:[\w.-]+|clip:[\w.:-]+)$/.test(ref)) return true;
  const m=/^(camera|scope|synth|track):(\d+)$/.exec(ref);
  if(!m) return false;
  if(m[1]==='track') return !!s.tracks[Number(m[2])];
  return root.S88VideoPatch.find(s,Number(m[2]))?.kind===(m[1]==='synth'?'videosynth':m[1]);
};
/** @param {Song} s */
const read=s=>s.optics?.raster||{};
/** @param {Song} s @param {string} id @param {CommandArgs} a */
function change(s,id,a) {
  const d=read(s), next={...d}, {key,value,track,by,deep}=a;
  if(id==='cable') {
    const {slot,from,port=slot==null?'in':'channel'}=a;
    if(from && !valid(s,from)) return;
    if(slot!=null) {
      const t=root.S88VideoPatch.find(s,slot);
      if(!t || !(['projector','screen'].includes(t.kind)&&port==='channel')) return;
      const room=root.S88VideoPatch.table(s), index=s.tracks[room].host.state.things.indexOf(t);
      return [O.set(['tracks',room,'host','state','things',index,'video'],{channel:from})];
    }
    if(!['in','key'].includes(port)) return;
    next[port]=from;
  } else if(id==='preset') {
    const p=presets.find(q=>q[0]===a.name);
    if(!p) return;
    Object.assign(next,{on:true,set:{...p[2]},name:a.name});
  } else if(id==='power'||id==='flashes') next[id==='power'?'on':'fast']=a.on;
  else {
    if(!Object.hasOwn(defaults,key)) return;
    if(id==='set') {
      if(!Number.isFinite(value)||value<0||value>100) return;
      delete next.name;
      next.set={...d.set,[key]:value};
      next.on=true;
    } else {
      next.moves={...d.moves};
      if(!by) delete next.moves[key];
      else {
        if(!['METER','PITCH','LFO'].includes(by)||!s.tracks[track]||!Number.isFinite(deep)||Math.abs(deep)>100) return;
        const lfo=a.lfo??1;
        if(!Number.isInteger(lfo)||lfo<1||lfo>8) return;
        next.moves[key]={by,track,deep,lfo};
      }
    }
  }
  return [O.set(['optics'],{sways:[],...s.optics,raster:next})];
}
/** @type {Record<string,[string,Record<string,string>,string]>} */
const actions={
 cable:['Connect picture',{slot:'int?',port:'str?',from:'str'},'Choose what picture goes into an input of the picture rack'],
 power:['Glitch on',{on:'bool'},'Turn the glitch over the picture on or off'],flashes:['Allow rapid flashes',{on:'bool'},'Let the picture flash fast. It can harm people who have photosensitive epilepsy'],
 set:['Turn glitch control',{key:'str',value:'num'},'Turn one knob of the glitch, 0 to 100'],
 preset:['Glitch preset',{name:'str'},'Set every knob of the glitch at once'],
 move:['Move glitch control',{key:'str',by:'str?',track:'int?',deep:'num?',lfo:'int?'},'Have a track or an LFO turn a knob of the glitch']
};
const keys=Object.keys(defaults);
/** @param {string} id @returns {NonNullable<CommandSpec['gen']>} */
const genFor=id=>(c,r)=>{
 if(id==='cable') return {port:r()<.5?'in':'key',from:r()<.5?'film':'dry'};
 if(id==='power'||id==='flashes') return {on:r()<.5};
 if(id==='set') return {key:keys[Math.floor(r()*keys.length)],value:Math.floor(r()*101)};
 if(id==='preset') return {name:presets[Math.floor(r()*presets.length)]?.[0]};
 return {key:keys[Math.floor(r()*keys.length)],by:'METER',track:Math.floor(r()*c.s.tracks.length),deep:Math.floor(r()*101)};
};
C.defs('optics',Object.entries(actions).map(([id,[label,args,tip]])=>({
 id:'optics.'+id,args,writes:id==='cable'?['optics','tracks']:['optics'],icon:'pVid',
 label:()=>label,tip:()=>tip,when:(/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a)=>!!change(c.s,id,a),
 whyNot:(/** @type {CommandCtx} */ _c, /** @type {CommandArgs} */ a)=> id==='move'&&a.by&&(a.track==null||a.deep==null) ? 'Say which track turns it, and how far: track, and deep from -100 to 100' : 'Check the source and control',gen:genFor(id),run:(/** @type {CommandCtx} */ c, /** @type {CommandArgs} */ a)=>change(c.s,id,a)
})));
// A preset can reuse a camera slot. Its cables and motion belong to the old camera.
/** @param {any} old @param {any} s @param {any[]} edits */
function unplug(old,s,edits) {
  const next = s.tracks.find((/** @type {any} */ t) => t.host?.id === 'tabletop')?.host.state;
  if (old === next || edits.some(o => !o.path.length)) return null;
  const replaced = !next || edits.some(o => o.path.length === 3 && o.path[0] === 'tracks' &&
    o.path[2] === 'host' && o.value?.id === 'tabletop');
  const slots = new Set(next?.things?.map((/** @type {any} */ t) => t.slot));
  const removed = old.things?.filter((/** @type {any} */ t) => !slots.has(t.slot));
  if (!replaced && !removed?.length) return null;
  const gone = (/** @type {number} */ n) =>
    replaced || removed.some((/** @type {any} */ t) => t.slot === n);
  const ops = /** @type {Op[]} */ ([]);
  for (const port of ['in', 'key']) {
    const m = /^(?:camera|synth|scope):(\d+)$/.exec(s.optics?.raster?.[port]);
    if (m && gone(+m[1])) ops.push(O.set(['optics', 'raster', port], ''));
  }
  const sways = s.optics?.sways || [];
  const keep = sways.filter((/** @type {any} */ q) => !gone(q[0]));
  if (keep.length !== sways.length) ops.push(O.set(['optics', 'sways'], keep));
  const lanes = s.automation || [];
  const rest = lanes.filter((/** @type {any} */ l) => {
    const m = /^vid\.synth\.(\d+)\./i.exec(l.target?.param);
    return !m || !gone(+m[1]);
  });
  if (rest.length !== lanes.length) ops.push(O.set(['automation'], rest));
  return ops;
}
root.S88PictureBus={unplug,read,valid,defaults,groups,presets};
})(window);
