// Picture settings in song units. A numeric row holds low, high, default and integer flag.
// Choice rows start with their default. Empty rows hold free text.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @returns {PictureSpec[string]} @param {number} low @param {number} high @param {number} value */
const range = (low, high, value = low, integer = false) => [low, high, value, integer];
const unit = range(0, 1), full = range(0, 1, 1), half = range(0, 1, .5);
const signed = range(-1, 1, 0), turn = range(-360, 360, 0), bit = range(0, 1, 0, true);
const center = { x: half, y: half }, shift = { dx: signed, dy: signed };
const mirrors = { mirrorX: bit, mirrorY: bit }, signal = range(0, 3, 0, true);
const color = range(0, 0xffffff, 0, true), white = range(0, 0xffffff, 0xffffff, true);
const size = range(.01, 16, 1), period = range(1/64, 64, 1);
const trackIndex = range(-1, 65535, -1, true);
const words = {
  ...center, text: [], lyrics: trackIndex, face: [], size: range(.001, 2, .12),
  look:['plain','chrome','airbrush','neon','shadow'], bars:bit, lit:range(0,0xffffff,0xffca35,true),
  spacing: signed, outline: unit, color: white, stroke: color,
  path: ['line', 'arc', 'circle', 'wave'], bend: signed,
  unit: ['all', 'letter', 'word'], period, stagger: signed,
};
/** @type {Record<string, PictureSpec>} */
const kinds = {
  feedback: { ...center, ...shift, turn, zoom: range(.1, 4, 1.01), decay: half, drift: signed },
  kaleidoscope: { ...center, ...mirrors, sectors: range(1, 64, 6, true), angle: turn },
  warp: { ...center, wave: unit, frequency: range(.1, 80, 4), lens: signed,
    twirl: signed, flow: unit, displacement: signed, signal },
  color: { hue: turn, curve: range(.1, 5, 1), gradient: unit, dark: color, light: white,
    cycle: signed, steps: range(2, 256, 256, true), solarize: full, invert: full },
  key: { ...center, signal, cutoff: half, softness: unit, invert: bit, radius: range(0, 2, 1) },
  echo: { trails: half, freeze: bit, stutter: bit, period, slit: unit, direction: turn },
  analog: { scan: half, tear: unit, noise: unit, tape: unit, pixel: range(1, 128, 1, true) },
  edge: { amount: half, threshold: unit, glow: unit, radius: range(0, 32, 2) },
  tile: { ...shift, ...mirrors, turn, columns: range(1, 32, 2, true), rows: range(1, 32, 2, true) },
  words,
  paint: { ...center, size, sheet: range(0, 65535, 0, true), first: range(0, 65535, 0, true), period },
};
// Older tracks have an enabled chain at full mix.
const chain = { mix: full, power: range(0,1,1,true) };
const layer = {
  name: [], mute: bit, solo: bit, opacity: full, blend: ['over', 'add', 'screen', 'multiply', 'difference'],
  x: range(-2, 3, .5), y: range(-2, 3, .5), size, turn,
};
const beat = range(0, 1e7);
const clip = { source: [], at: beat, len: range(1/1024, 1e7, 4), offset: range(-1e7, 1e7, 0),
  rate: range(1/256, 256, 1), loop: beat, fadeIn: beat, fadeOut: beat, inElapsed: beat, outElapsed: beat };
const socket = { source: [], mode: ['mix', 'key'], level: full, cutoff: half, softness: unit };
const insert = { on: range(0, 1, 1, true), wet: full, cross: range(0, Number.MAX_SAFE_INTEGER, 0, true) };
const route = { target: [], by: ['beat', 'lfo', 'envelope', 'level', 'band', 'note'],
  track: trackIndex, index: range(0, 127, 0, true), depth: signed };
/** @param {PictureSpec} spec */
function defaults(spec) {
  return Object.fromEntries(Object.entries(spec).map(([key, row]) =>
    [key, typeof row[0] === 'number' ? row[2] : row[0] ?? (key==='text'?'Title':key==='face'?'geo':'')]));
}
/** @param {object} item @param {PictureSpec} spec @param {string[]} [other] */
function fields(item, spec, other = []) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  for (const key of Object.keys(item)) {
    if (Object.hasOwn(spec,key)||other.includes(key)) continue;
    if (!spec['stagger'] || !/^letter\d{1,4}[XY]$/.test(key)) return false;
    const n=Reflect.get(item,key);
    if (!Number.isFinite(n)||Math.abs(n)>1) return false;
  }
  return Object.entries(spec).every(([key, row]) => {
    const v = Reflect.get(item, key);
    if(v===undefined && ['look','bars','lit'].includes(key)) return true;
    if (typeof row[0] === 'number') return Number.isFinite(v) && v >= row[0] && v <= row[1]
      && (!row[3] || Number.isInteger(v));
    return typeof v === 'string' && (row.length ? row.some(x => x === v) : v.length <= 4096);
  });
}
/** @param {PictureTrack} t @param {string} address @returns {PictureControl | null} */
function control(t, address) {
  const prefix = 'vid.lab.' + t.id + '.';
  if (typeof address !== 'string' || !address.startsWith(prefix)) return null;
  const path = address.slice(prefix.length).split('.');
  const key = path.pop() || '';
  /** @param {object} owner @param {PictureSpec} spec */
  const found = (owner, spec) => {
    if (spec['stagger'] && /^letter\d{1,4}[XY]$/.test(key)) return {owner,key,spec:signed};
    const row = spec[key];
    return row && Object.hasOwn(spec, key) ? { owner, key, spec: row } : null;
  };
  if (!path.length) return found(t, layer) || found(t, chain);
  const [kind, id = ''] = path;
  if (!/^(0|[1-9]\d*)$/.test(id)) return null;
  if (kind === 'clip') {
    const c = t.clips.find(x => x.id === +id);
    if (c && path.length === 2) return found(c, clip);
    if (c?.words && path.length === 3 && path[2] === 'words') return found(c.words, words);
  }
  if (path.length !== 2) return null;
  const input = t.signals[+id];
  if (kind === 'signal' && input) return found(input, socket);
  const s = kind === 'stage' && t.stages.find(x => x.id === +id);
  return s ? found(s, insert) || found(s, kinds[s.kind] ?? {}) : null;
}
// Lanes and knobs address IDs. Only the label and ink follow the current order.
/** @param {Song} song @param {string} address */
function setting(song,address) {
  if (!address?.startsWith('vid.lab.')) return null;
  const [, , track, kind, id] = address.split('.');
  const tracks = song.videoLab?.tracks;
  const t = tracks?.find(q=>q.id===Number(track));
  const d = t && control(t,address);
  if (!tracks || !t || !d || d.key==='cross' || typeof d.spec[0]!=='number') return null;
  const low=d.spec[0], span=Number(d.spec[1])-low;
  const value=Number(Reflect.get(d.owner,d.key) ?? d.spec[2]);
  const say=(/** @type {string} */ k)=>root.S88L10n.t('picture-'+k);
  let part=tracks.indexOf(t), prefix='';
  if(kind==='stage'){
    part=t.stages.findIndex(q=>q.id===Number(id));
    const stage=t.stages[part];
    if(!stage) return null;
    prefix=(part+1)+' '+say(stage.kind)+' ';
  } else if(kind==='signal'||kind==='clip'){
    part=kind==='signal'?Number(id):t.clips.findIndex(q=>q.id===Number(id));
    prefix=say(kind)+' '+(part+1)+' ';
  }
  const label=prefix+say(d.key.replace(/^letter\d+/,'letter'));
  return { ...d, part, label, track:t.name, value, norm:(value-low)/span,
    read(/** @type {number} */ u){const v=low+u*span;return d.spec[3]?Math.round(v):v;} };
}
const media = /^(?:film|words|(?:camera|scope|synth|drawing|paint):\d+|clip:(?:own:[\da-f]{16}|[\w.-]+)|photo:[^/\\]+)$/;
/** @param {PictureLab} lab @param {number} count */
function check(lab, count) {
  if (!Number.isSafeInteger(lab.next) || lab.next < 1) return false;
  const ids = new Set();
  /** @param {number} id */
  const fresh = id => {
    if (!Number.isSafeInteger(id) || id <= 0 || id >= lab.next || ids.has(id)) return false;
    ids.add(id);
    return true;
  };
  return Array.from(lab.tracks).every(t => {
    if (!fields({mix:1,power:1,...t}, {...layer,...chain}, ['id','clips','stages','signals','routes']) || !fresh(t.id)
        || ![t.clips,t.stages,t.signals,t.routes].every(Array.isArray)
        || t.signals.length > 4 || t.stages.length > 8) return false;
    for (const s of t.signals) {
      if (!fields(s, socket) || s.source === 'words') return false;
      if (!['self','feedback',''].includes(s.source) && !media.test(s.source)
          && !lab.tracks.some(o => o?.id !== t.id && s.source === 'track:' + o?.id)) return false;
    }
    for (const c of t.clips) {
      if ((c.key!==undefined && c.key!==1) || !fields(c, clip, ['id','warp','words','key']) || !fresh(c.id) || !media.test(c.source)
          || c.inElapsed > c.fadeIn || c.outElapsed > c.fadeOut || !Array.isArray(c.warp)) return false;
      if (c.source === 'words' ? !c.words || !fields(c.words, words) || Number(c.words.lyrics) >= count
          : c.words !== undefined) return false;
      let x = 0, y = 0;
      for (const pair of c.warp) {
        if (!Array.isArray(pair) || pair.length !== 2 || !Number.isFinite(pair[0]) || !Number.isFinite(pair[1])
            || pair[0] <= x || pair[0] > c.len || pair[1] <= y || pair[1] > 1e7) return false;
        [x, y] = pair;
      }
    }
    const earlier = new Set([0]);
    for (const s of t.stages) {
      if (!s || !fresh(s.id) || typeof s.kind !== 'string' || !Object.hasOwn(kinds, s.kind)
          || !fields(s, { ...insert, ...kinds[s.kind] }, ['kind','id']) || !earlier.has(s.cross)
          || (s.kind === 'words' && Number(s.lyrics) >= count)) return false;
      earlier.add(s.id);
    }
    return Array.from(t.routes).every(r => {
      if (!fields(r, route) || r.track >= count) return false;
      const dest = control(t, r.target);
      return dest && dest.key !== 'cross' && typeof dest.spec[0] === 'number';
    });
  });
}
/** @param {unknown} lab @param {number} count @returns {lab is PictureLab} */
function valid(lab, count) {
  if (!lab || typeof lab !== 'object' || !('tracks' in lab)
      || !('next' in lab) || !('shape' in lab) || !Array.isArray(lab.tracks)
      || typeof lab.next !== 'number' || typeof lab.shape !== 'string') return false;
  return fields(lab, { shape: ['wide', 'tall', 'square'] }, ['next','tracks','sheets'])
    && (!('sheets' in lab) || lab.sheets === undefined || (!!lab.sheets && typeof lab.sheets === 'object'
      && !Array.isArray(lab.sheets) && Object.entries(lab.sheets).every(([id,s]) =>
        /^\d+$/.test(id) && s && (s.drawing===undefined || Number.isSafeInteger(s.drawing) && s.drawing>=0 && s.drawing<=65535) && Number.isFinite(s.period) && s.period > 0 &&
        Array.isArray(s.frames) && s.frames.length && s.frames.every((/** @type {PictureStroke[]} */ frame) =>
          Array.isArray(frame) && frame.every(stroke => stroke && /^#[a-f\d]{6}$/i.test(stroke.color)
            && ['brush','erase','line','rect','oval','fill','photo'].includes(stroke.tool)
            && (stroke.tool !== 'photo' ? stroke.photo===undefined : typeof stroke.photo==='string' && /^data:image\/(png|jpeg|webp);base64,/.test(stroke.photo || ''))
            && Number.isFinite(stroke.width) && stroke.width > 0 && stroke.width <= 1
            && Array.isArray(stroke.points) && stroke.points.length >= 2 && !(stroke.points.length%2)
            && stroke.points.every(Number.isFinite))))))
    && check({ tracks:lab.tracks, next:lab.next, shape:lab.shape }, count);
}
/** @param {PictureLab} lab @param {(index:number)=>number} map */
function remap(lab, map) {
  const next = root.S88Ops.clone(lab);
  for (const t of next.tracks) {
    t.routes = t.routes.filter(r => r.track < 0 || (r.track = map(r.track)) >= 0);
    for (const w of [...t.stages, ...t.clips.map(c => c.words)]) {
      if (w && Number(w.lyrics) >= 0) w.lyrics = map(Number(w.lyrics));
    }
  }
  return next;
}
// Anchors measure distance from the clip start, before rate and loop.
// Beyond the last anchor the clock resumes at unit slope.
/** @param {PictureClip} c @param {number} local */
function distance(c, local) {
  let x = 0, y = 0;
  for (const [a,b] of c.warp) {
    if (local <= a) return y + (local-x)*(b-y)/(a-x);
    x = a; y = b;
  }
  return y + local - x;
}
/** @param {PictureClip} c @param {number} local */
function sourceBeat(c, local) {
  const value = c.offset + c.rate * distance(c, local);
  return c.loop ? ((value % c.loop) + c.loop) % c.loop : value;
}
// Elapsed beats let an edit cut through a ramp without changing its slope.
/** @param {PictureClip} c @param {number} local */
function opacity(c, local) {
  if (local < 0 || local >= c.len) return 0;
  const head = c.fadeIn ? (local + c.inElapsed) / c.fadeIn : 1;
  const tail = c.fadeOut ? (c.len - local + c.outElapsed) / c.fadeOut : 1;
  return Math.min(1, head, tail);
}
/** @param {PictureClip} c @param {number} from @param {number} to */
function cut(c, from, to) {
  const start = distance(c, from);
  /** @type {[number,number][]} */
  const warp = [];
  if (from < 0 && c.warp.length) warp.push([-from, -start]);
  for (const [x,y] of c.warp) {
    if (x <= from) continue;
    if (x > to) {
      warp.push([to-from, distance(c,to)-start]);
      break;
    }
    warp.push([x-from, y-start]);
  }
  const len = to-from;
  const head = Math.max(0, c.inElapsed + from);
  const tail = Math.max(0, c.outElapsed + (c.len - to));
  return { ...c, at: c.at + from, len, offset: c.offset + start*c.rate, warp,
    ...(c.words && {words: {...c.words}}),
    fadeIn: head < c.fadeIn ? c.fadeIn : 0, inElapsed: head < c.fadeIn ? head : 0,
    fadeOut: tail < c.fadeOut ? c.fadeOut : 0, outElapsed: tail < c.fadeOut ? tail : 0 };
}
/** @type {[string,...{kind:string,[key:string]:string|number}[]][]} */
const presets=[
  ['Spinning spokes',{kind:'kaleidoscope',sectors:9,angle:17},{kind:'feedback',turn:3,decay:.69,zoom:1.035}],
  ['Paper fans',{kind:'kaleidoscope',sectors:5,mirrorX:1},{kind:'color',steps:6,curve:1.3}],
  ['Cobalt glass',{kind:'color',gradient:.96,dark:0x09072c,light:0x79fafa},{kind:'warp',lens:.6,wave:.21}],
  ['Heat haze',{kind:'warp',flow:.31,frequency:24,wave:.15},{kind:'color',hue:28,curve:.86}],
  ['Moving ink',{kind:'edge',amount:.55,threshold:.09,radius:4},
    {kind:'warp',flow:.64,twirl:.3},{kind:'color',steps:9,wet:.67,hue:24}],
  ['Night bus',{kind:'analog',scan:.4,tear:.17,tape:.5},{kind:'echo',trails:.75}],
  ['Pinwheel',{kind:'warp',twirl:.72},{kind:'kaleidoscope',sectors:4},{kind:'color',cycle:.025}],
  ['Tunnel lights',{kind:'feedback',zoom:1.12,decay:.86,drift:.03},{kind:'edge',glow:.34}],
  ['Afterimage',{kind:'echo',trails:.87},{kind:'color',hue:-60,curve:.72}],
  ['Slit clock',{kind:'echo',slit:.12,direction:34,period:2},{kind:'tile',columns:3,rows:1,mirrorX:1}],
  ['Quarter steps',{kind:'echo',stutter:1,period:.25},{kind:'analog',scan:.25,pixel:5}],
  ['Carbon print',{kind:'edge',threshold:.12,radius:3,amount:.65},
    {kind:'color',gradient:.91,steps:12,dark:0x0c1337,light:0xffcc80,wet:.82}],
  ['Copper light',{kind:'color',gradient:.8,dark:0x33162b,light:0xffbb68},{kind:'edge',glow:.34,radius:18}],
  ['Folded map',{kind:'tile',columns:3,rows:4,mirrorY:1,turn:18},{kind:'warp',lens:-.67}],
  ['Water rings',{kind:'warp',displacement:.15,lens:.71,frequency:9,wave:.33},{kind:'feedback',decay:.45,zoom:.96}],
  ['Cut glass',{kind:'key',cutoff:.16,softness:.18,radius:.72,wet:.65},
    {kind:'kaleidoscope',sectors:8,mirrorY:1}],
  ['Pool tiles',{kind:'tile',columns:6,rows:3,mirrorX:1},{kind:'color',cycle:.075,solarize:.72}],
  ['Tape motor',{kind:'analog',pixel:2,tape:.83,noise:.17,tear:.3},{kind:'feedback',dy:.02,decay:.43}],
  ['Shadow box',{kind:'key',invert:1,cutoff:.52,softness:.15},{kind:'feedback',zoom:.92,turn:-4,decay:.75}],
  ['Polar night',{kind:'color',invert:.52,hue:171,curve:.84},{kind:'edge',glow:.23,radius:10}],
  ['Orbit type',{kind:'words',text:'A R O U N D   •   A R O U N D   •   ',path:'circle',face:'geo',size:.095},{kind:'feedback',turn:2,decay:.65}],
  ['Tidal letters',{kind:'color',curve:1.9},{kind:'words',text:'T I D E',face:'slab',path:'wave',bend:.4,stagger:.3,size:.22}],
  ['Brush wheel',{kind:'paint',sheet:0},{kind:'kaleidoscope',sectors:12},{kind:'feedback',zoom:1.03,decay:.6}],
  ['Light wheel',{kind:'warp',twirl:.44,flow:.19},{kind:'kaleidoscope',sectors:7,angle:21},{kind:'color',cycle:.035,steps:12},{kind:'edge',glow:.19}]
];
// Before the HD canvas, data held consecutive 320 x 200 run-length frames.
// Expand one frame at a time. Never run a short frame into the following one.
/** @param {VidClip} c */
function enlarge(c){
  if(!Number.isInteger(c.n)||c.n<1||c.n>64) throw Error('Invalid painting length');
  let bytes=atob(c.data||''), at=0;
  const pixels=new Uint8Array(64000);
  const fd=Array.from({length:c.n},(_,i)=>{
    if(c.fd?.length){bytes=atob(c.fd[i]||'');at=0;}
    pixels.fill(0);
    for(let n=0;n<pixels.length && at+1<bytes.length;){
      const end=n+bytes.charCodeAt(at++);
      pixels.fill(bytes.charCodeAt(at++),n,end);
      n=end;
    }
    let last=-1,count=0,packed='';
    for(let y=0;y<1080;y++){
      const row=Math.floor(y*200/1080)*320;
      for(let x=0;x<320;x++){
        const ink=pixels[row+x]||0;
        if(last!==ink||count>249){
          if(count) packed+=String.fromCharCode(count,last);
          last=ink;count=0;
        }
        count+=6;
      }
    }
    return btoa(packed+String.fromCharCode(count,last));
  });
  return {...c,data:'',fd};
}

// Only the private copy made by readSong is edited. Old channels were numbered
// from the front, and a cue could replace the source for just one appearance.
/** @param {RawSong} s */
function migrate(s){
  const video=s.video;
  const missed=new Set();
  /** @type {PictureLab} */
  const lab=s.videoLab||{shape:'wide',next:1,tracks:[]};
  /** @type {PictureTrack[]} */
  const channels=[];
  const audio=Array.isArray(s.tracks)?s.tracks:[];
  /** @param {PictureTrack} t @param {string} kind */
  function stage(t,kind){
    const fx={id:lab.next++,kind,on:1,wet:1,cross:0,...defaults(kinds[kind]||{})};
    t.stages.push(fx);
    return fx;
  }
  if(video){
    delete s.video;
    /** @type {NonNullable<Song["drawings"]>} */
    const store=s.drawings||={clips:[],motion:[]};
    const shift=Math.max(store.clips.length,...store.motion.map((m)=>(m?.slot??-1)+1));
    let frames=0;
    for(const [i,c] of (video.clips||[]).entries()){
      if(c && (frames+=c.n)*64000>4*1024*1024) throw Error('Too many painting frames');
      while(store.clips.length<shift+i) store.clips.push(null);
      store.clips.push(c?enlarge(c):null);
      if(c?.variation) missed.add('clip variations');
    }
    for(const sc of video.motion||[]){
      if(sc){
        sc.slot=(sc.slot??7)+shift;
        if(Array.isArray(sc['camKeys']) && sc['camKeys'].length) missed.add('3D camera moves');
        if(sc['variation']) missed.add('scene variations');
        sc.shapes=sc.shapes.filter((sh)=>{
          if(!['LINE','BOX','OVAL','POLY','TEXT','SPRITE'].includes(sh.kind)){
            missed.add(sh.kind.toLowerCase()+' shapes');
            return false;
          }
          if(sh.kind==='SPRITE') sh.clip=(sh.clip||0)+shift;
          if(sh.keys.some((k)=>k['rx']||k['ry']||k['z'])) missed.add('3D motion');
          return true;
        });
      }
      store.motion.push(sc);
    }
    const duration=Math.max(4,4*(s.sections||[]).reduce((/** @type {number} */ n,/** @type {Section} */ q)=>n+q.bars*(q.repeat||1),0));
    const master=video.master||{};
    if(master.pulse||master.strobe) missed.add('screen pulses');
    if(master.screen==='SOFT') missed.add('soft focus');
    const layers=(video.channels||[]).slice(0,4);
    if(!layers.length){
      const slot=(video.motion?.find(sc=>sc)?.slot??store.clips.findIndex((c,i)=>i>=shift && c))-shift;
      if(slot>=0) layers.push({gen:'CLIP',clip:slot});
    }
    const kara=video.kara;
    if(kara?.on){
      const singer=kara.t>=0?kara.t:audio.findIndex((tr)=>tr.patterns?.some((p)=>p.notes?.some((n)=>n.w)));
      if(singer>=0 && singer<audio.length) layers[4]={gen:'WORDS',lyrics:singer,bars:kara.bars??1,y:60};
      else missed.add('lyrics without a singer');
    }
    for(let i=0;i<layers.length;i++){
      const ch=layers[i];
      if(!ch) continue;
      const from=audio.findIndex((tr)=>Reflect.get(tr,'vid')===i+1);
      const id=lab.next++;
      /** @type {PictureTrack} */
      const t={id,name:i===4?'Lyrics':'Channel '+(i+1),mute:+!!ch.mute,solo:+!!ch.solo,
        opacity:(ch.fader??255)/255,blend:!ch.blend||ch.blend==='KEY'?'over':ch.blend.toLowerCase(),
        x:.5+(ch.x||0)/320,y:.5+(ch.y||0)/200,size:(ch.zoom??256)/256,turn:ch.rotZ||0,
        clips:[],signals:[{source:'self',level:1,mode:'mix',cutoff:.5,softness:0}],stages:[],routes:[]};
      if(i===4) lab.tracks.push(t);
      else {lab.tracks.unshift(t);channels[i]=t;}
      if(ch.rotX||ch.rotY) missed.add('3D rotation');
      if((ch.fx??-1)>=0||(ch.wprog??-1)>=0) missed.add('custom picture effects');
      if(ch.ping||ch.loopA) missed.add('backward or partial loops');
      if(ch.env?.on||ch.level) missed.add('channel followers');
      if(ch.bright!=null) missed.add('brightness');
      if(ch.hue!=null) Object.assign(stage(t,'color'),{hue:ch.hue});
      if(master.scan||master.screen==='TV') Object.assign(stage(t,'analog'),{scan:(master.scan||0)/255,tape:master.screen==='TV'?.25:0});
      if(master.trails||master.echo) Object.assign(stage(t,'echo'),{trails:(master.trails||0)/255,
        stutter:+!!master.echo,period:master.echo?Math.min(64,master.echo*(s.bpm||120)/(60*(video?.fps||30))):1});
      const cues=(video.cues||[]).filter((q)=>q.ch===i).sort((a,b)=>a.bar-b.bar);
      /** @type {OldPicture} */
      let source=ch;
      let text=ch.text||'',at=0,fadeIn=0,visible=!cues.find((q)=>q.do!=='WORDS')?.do.endsWith('IN');
      /** @param {number} end */
      function finish(end,fadeOut=0){
        if(!visible || end<=at) return;
        const slot=source.clip??0, art=store.clips[shift+slot];
        const ref=source.gen==='CLIP'?'drawing:'+(shift+slot):source.gen==='WORDS'?'words':'';
        if(!ref){missed.add((source.gen||'unknown').toLowerCase()+' pictures');return;}
        const beat=art?.beats || (s.bpm||120)*(art?.n||1)/(60*(video?.fps||30));
        const variation=source.variation||video?.clips?.[slot]?.variation;
        const k=source.k||[];
        if(variation) missed.add('clip variations');
        /** @type {PictureClip} */
        const c={id:lab.next++,source:ref,at,len:end-at,fadeIn,fadeOut,inElapsed:0,outElapsed:0,
          rate:Math.max(1/256,(source.speed??64)/64*(variation?.rate??100)/100),
          loop:source.loopB?beat*source.loopB/(art?.n||1):0,offset:beat*(variation?.offset||0)/256,warp:[]};
        if(ref==='words'){
          const lyrics=source.lyrics??(!text?from:-1);
          if(k[0] && k[0]!==1 || k[2] || k[5]) missed.add('animated lettering');
          if(k[3]) missed.add('letter colours');
          c.words={...defaults(words),text,lyrics,size:k[1]?k[1]/400:.12,y:k[4]===1?.16:k[4]===2?.84:.5,bars:source.bars||0,face:source.font||'SANS',
            look:source.look==='SOLID'?'plain':(source.look||'CHROME').toLowerCase()};
        }else{
          if(ch?.blend==='KEY') c.key=1;
          if(k.some(Boolean)) missed.add('special clip effects');
          if(!art && !store.motion.some(sc=>sc?.slot===shift+slot)) missed.add('missing drawing '+(slot+1));
          if(art && !art.beats && video?.fps===25) c.rate=Math.max(1/256,c.rate*25/30);
        }
        t.clips.push(c);
      }
      for(const q of cues){
        const time=q.bar*4,fade=q.do.startsWith('WIPE')?q.beats||4:0;
        if(fade) missed.add('wipe patterns (now fades)');
        if(q.mangle) missed.add('clip variations');
        if(q.do.endsWith('OUT')){
          finish(time+fade,fade); visible=false;
        }else{
          finish(time);
          at=time;fadeIn=fade;
          if(q.do==='WORDS') text=q.text||source.text||'';
          else {
            visible=true;
            source=video.generators?.[q.generator??-1] || (q.slot!=null && q.slot>=0?{...ch,gen:'CLIP',clip:q.slot,speed:64,loopA:0,loopB:0}:ch);
            if(q.mangle) source={...source,variation:q.mangle};
            text=source.text||'';
          }
        }
      }
      finish(duration);
    }
    s.videoLab=lab;
  }

  // Resolve before normalizeTrack can turn an unknown destination into OFF.
  // Never interpret a deleted channel number as a new track or stage ID.
  const names=new Map([['FADER','opacity'],['X','x'],['Y','y'],['ZOOM','size'],['ROT Z','turn']]);
  /** @param {string} address */
  function destination(address){
    const m=/^VID ([1-4]) (.+)$/i.exec(address);
    const t=m && channels[Number(m[1])-1], key=m && names.get(String(m[2]).toUpperCase());
    if(t && key) return {t,key,target:'vid.lab.'+t.id+'.'+key};
    return null;
  }
  /** @param {unknown} obj */
  function clean(obj,track=-1){
    if(!obj || typeof obj!=='object') return;
    for(const k of ['mod','lanes']){
      const rows=Reflect.get(obj,k);
      if(!Array.isArray(rows)) continue;
      const kept=rows.filter((r)=>{
        if(typeof r?.dst!=='string') return true;
        if(!/^VID[ .]/i.test(r?.dst)) return true;
        const d=destination(r.dst), lfo=[2,3,12,13].indexOf(r.src);
        if(d && k==='mod' && !r.via && lfo>=0){
          const span=d.key==='size'?2/15.99:d.key==='turn'?.5:d.key==='opacity'?1:.2;
          d.t.routes.push({by:'lfo',track,index:lfo,depth:r.amt*span/100,target:d.target});
        }else missed.add(r.dst+(k==='mod'?' modulation':' pattern steps'));
        if(k==='mod'){
          // Modulation slots can themselves be addressed. Leave their neighbours in place.
          Object.assign(r,{dst:'OFF',src:0,via:0,amt:0});
          return true;
        }
        return false;
      });
      if(kept.length!==rows.length) Reflect.set(obj,k,kept);
    }
    for(const k of ['patch','kit','layers','sounds','units','patterns','source','subs','vars']){
      const item=Reflect.get(obj,k);
      if(Array.isArray(item)||k==='units'&&item) for(const sub of Object.values(item)) clean(sub,track);
      else if(item) clean(item,track);
    }
  }
  for(const [i,tr] of audio.entries()){
    if(!tr) continue;
    Reflect.deleteProperty(tr,'vid');
    clean(tr,i);
  }
  for(const sc of s.scenes||[]) clean(sc);
  if(Array.isArray(s.automation)) s.automation=s.automation.filter((lane)=>{
    const p=lane.target?.param||'';
    if(!/^vid[ .]/i.test(p)||/^vid\.(lab|synth|glitch)\./i.test(p)) return true;
    const d=destination(p);
    let param=d?.target;
    const first=channels[0];
    if(/^vid\.hue$/i.test(p)&&first){
      const fx=first.stages.find(q=>q.kind==='color')||stage(first,'color');
      param='vid.lab.'+first.id+'.stage.'+fx.id+'.hue';
      for(const pt of lane.points||[]) pt.val=(lane.mode==='offset'?.25:.5)+pt.val/2;
    }
    if(!param){missed.add(/^vid\.bright$/i.test(p)?'brightness changes':p+' automation');return false;}
    lane.target={param,module:'master',track:0,lo:0,hi:1};
    return true;
  });
  return missed.size?'VideoLab could not bring over '+[...missed].join(', ')+'.':'';
}

const api = { migrate,presets,kinds, defaults, control, setting, valid, remap, sourceBeat, opacity, cut };
root.S88VideoLab = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
