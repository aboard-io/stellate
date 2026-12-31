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
      if (!fields(c, clip, ['id','warp','words']) || !fresh(c.id) || !media.test(c.source)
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
const api = { presets,kinds, defaults, control, setting, valid, remap, sourceBeat, opacity, cut };
root.S88VideoLab = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
