// STELLATE 88 core: BLOCKS, the VSE-88's channel of boxes (docs/STELLATE88.md 43.12) (spec 48): the page's logic and commands, no drawing. Moved from os/hires/channel.js, which draws them.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const U = window.S88State.U;
const vid = window.S88App.vid;
const C = window.S88C;
const A = window.S88App;
const B = A.channel = /** @type {BlocksChannel} */ ({}); // (filled in below, and by os/hires/channel.js)
// ======================================================================= the boxes
B.MAX = 24;
// the tiles a page (three a row, two rows); the tile that adds a box is one more, so 6, 12 and 18 boxes leave it a page
// of its own, which no box's tile can show: the page is the screen's (ui.boxPg; -1: the page of the box picked)
B.PER = 6;
B.pages = () => { const n = B.boxes().length; return Math.max(1, Math.ceil((n < B.MAX ? n + 1 : n) / B.PER)); };
B.page = () => { const u = vid.ui(), pg = u.boxPg == null ? -1 : u.boxPg | 0; return Host.clamp(pg >= 0 ? pg : Math.floor(Host.clamp(u.box | 0, 0, Math.max(0, B.boxes().length - 1)) / B.PER), 0, B.pages() - 1); };
B.KINDS = ['CARD', 'CLOCK', 'WEATHER', 'NONE', 'AD'];
B.BACKS = ['PLASMA', 'BARS', 'CYCLE', 'TUNNEL', 'STARS', 'NOISE', 'CUBE', 'GRID', 'SWOOP', 'GLOBE', 'FLARE', 'LASER'];
B.SECS = [2, 600];
// how long a box is on: SECONDS (its secs), BARS (its bars at the tempo of what plays), or SONG (the music's own
// length, at most twenty minutes; silence: its secs)
B.LENS = ['SECONDS', 'BARS', 'SONG'];
B.msOf = (b, song) => {
  const secs = Host.clamp(b.secs | 0, B.SECS[0], B.SECS[1]) * 1000, bar = 4 * 60000 / Math.max(20, (song && song.bpm) || 120);
  if (b.len === 'BARS' && b.music !== 'SILENCE') return Host.clamp(b.bars | 0, 1, 128) * bar;
  if (b.len === 'SONG' && b.music !== 'SILENCE' && song) { const E = window.S88Edits, n = E && typeof E.songBars === 'function' && song.sections ? E.songBars(song) : 0; const map = n ? M.tempoMap(song) : null; return n ? Math.min(20 * 60000, map ? map.secs * 1000 : n * bar) : secs; }
  return secs;
};
B.WIPE_MS = 1000;
B.LOG = 40;
B.STATION = 'STELLATE 88';
const KEY = 's88.vse.blocks';
/** @type {(o?: Partial<ChannelBox> | null) => ChannelBox} */
const box = o => Object.assign({ ad: '', bg: 'PLASMA', seed: 1, speed: 64, k: [0, 0, 0, 0, 0, 0, 0, 0], kind: 'CARD', text: '', font: 'WIDE', look: 'CHROME', crawl: '', music: 'YOUR SONG', secs: 8, len: 'SECONDS', bars: 8, wipe: 0, every: 1, skip: 0 }, o || {});
// a first rundown: something on the air at once (your song under all three, so the music never stops between them)
B.first = () => [
  box({ bg: 'PLASMA', seed: 7, k: [3, 64, 30, 7, 0], text: 'STELLATE 88/ON THE AIR', secs: 8, wipe: -1 }),
  box({ bg: 'STARS', seed: 3, speed: 120, k: [200, 200, 255, 2, 2], kind: 'CLOCK', look: 'NEON', secs: 6, wipe: 8 }),
  box({ bg: 'BARS', seed: 5, k: [0, 0, 0, 0, 1], kind: 'WEATHER', look: 'SOLID', font: 'SANS', crawl: 'THANK YOU FOR WATCHING   *   MORE AFTER THIS', secs: 10, wipe: 0 }),
  box({ kind: 'AD', ad: 'LUNAR LANES', secs: 10, wipe: -1, crawl: 'PAID FOR BY THE SPONSOR' }),
];
/** @type {ChannelBox[] | null} */
let list = null;
const load = () => { try { const j = typeof localStorage !== 'undefined' && localStorage.getItem(KEY); const l = j ? JSON.parse(j) : null; if (Array.isArray(l) && l.length) return l.slice(0, B.MAX).map(box); } catch (e) { /* a fresh rundown */ } return B.first(); };
B.persisted=true;
const save = () => {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY,JSON.stringify(list));
    B.persisted=true;
  } catch (e) {
    B.persisted=false;
    Host.say('Could not save this playlist. Changes last only until you close this window.');
  }
};
B.boxes = () => list || (list = load());
B.set = l => { list = l.slice(0, B.MAX).map(box); save(); thumbs.length = 0; };
const edit = (/** @type {number} */ n, /** @type {(b: ChannelBox, l: ChannelBox[]) => void} */ f) => { const l = B.boxes(); if (!l[n]) return; f(l[n], l); save(); thumbs[n] = null; };
// what a box's words say now: its text, the clock, the temperature (a slow made-up curve over the day)
B.wall = () => Date.now();
const hash = (/** @type {number} */ a, /** @type {number} */ b) => { let h = (a * 2654435761 + b * 40503) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return h >>> 0; };
B.temp = ms => { const d = new Date(ms), h = d.getHours() + d.getMinutes() / 60; return Math.round(52 + 9 * Math.sin((h - 9) / 24 * 2 * Math.PI) + (hash(d.getDate(), 7) % 5) - 2); };
B.clock = ms => { const d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
B.says = b => b.kind === 'AD' ? B.adOf(b).lines.join(' · ').replace(/\//g, ' ') : b.kind === 'CLOCK' ? 'THE TIME/' + B.clock(B.wall()) : b.kind === 'WEATHER' ? 'TEMP/' + B.temp(B.wall()) + 'F' : b.kind === 'NONE' ? '' : (b.text || '');
B.saysNow = b => b.kind === 'CLOCK' ? B.clock(B.wall()) : b.kind === 'WEATHER' ? B.temp(B.wall()) + 'F' : b.kind === 'NONE' || b.kind === 'AD' ? '' : (b.text || '');
B.presetsOf = b => vid.PRESETS[b.bg] || [];
// ======================================================================= the ads (roadmap 4.4)
// An ad is a short moving clip made of what the VSE-88 has, and nothing else: four channels (two pictures, two WORDS),
// cues against its own clock (a wipe from the first picture to the second, with its edge; text on a cue for each
// line), and moves (a channel's zoom, place, turn or fader run from one value to another over some steps: the DVE).
// Each is priced to the chip: away from its wipe and its entrances it fits a frame's cycles (8 a pixel), so it runs at
// the full frame rate. Data, as a song's video is: {name, bpm, bars, lines, master, channels, cues, moves}. Every business is made up.
const preset = (/** @type {string} */ g, /** @type {string} */ name) => { const p = (vid.PRESETS[g] || []).find(q => q[0] === name); return p ? { gen: g, k: p[1].concat([0, 0, 0, 0, 0, 0, 0, 0]).slice(0, 8), speed: p[2] } : { gen: g }; };
const W = (/** @type {string} */ n) => Math.max(0, vid.WIPES.indexOf(n));
// how a line comes on: each a list of moves for a WORDS channel from step `at`
/** @type {Record<string, (ch: number, at: number) => AdMove[]>} */
const ENTER = {
  ZOOM: (ch, at) => [{ ch, key: 'zoom', from: 48, to: 256, at, len: 6 }],
  POP: (ch, at) => [{ ch, key: 'zoom', from: 352, to: 256, at, len: 4 }],
  SLIDE: (ch, at) => [{ ch, key: 'x', from: 320, to: 0, at, len: 6 }],
  DROP: (ch, at) => [{ ch, key: 'y', from: -160, to: 0, at, len: 6 }],
  SPIN: (ch, at) => [{ ch, key: 'rotY', from: 90, to: 0, at, len: 8 }],
  TUMBLE: (ch, at) => [{ ch, key: 'rotX', from: -90, to: 0, at, len: 8 }, { ch, key: 'zoom', from: 128, to: 256, at, len: 8 }],
  ROLL: (ch, at) => [{ ch, key: 'rotZ', from: -180, to: 0, at, len: 8 }, { ch, key: 'zoom', from: 64, to: 256, at, len: 8 }],
};
/** @type {(o: { name: string, bpm: number, lines: string[], a: Partial<VidChannel>, b: Partial<VidChannel>, title: Partial<VidChannel>, words: Partial<VidChannel>, wipe: string, edge?: Partial<VidCue>, enter: string[], master?: Partial<VidMaster>, push?: number }) => BlocksAd} */
const mkAd = o => {
  const cues = /** @type {Partial<VidCue>[]} */ ([
    { bar: 0, ch: 0, do: 'CUT IN' }, { bar: 0, ch: 1, do: 'CUT IN' }, { bar: 0, ch: 1, do: 'WORDS', text: o.lines[0] },
    Object.assign({ bar: 2, ch: 2, do: 'WIPE IN', wipe: W(o.wipe), beats: 2 }, o.edge || {}), Object.assign({ bar: 2, ch: 3, do: 'WIPE IN', wipe: W(o.wipe), beats: 2 }, o.edge || {}),
    // (the first picture and the title go as the second comes: the same wipe, the other way round, so each pixel is one or the other)
    Object.assign({ bar: 2, ch: 0, do: 'WIPE OUT', wipe: W(o.wipe), beats: 2 }, o.edge || {}, { rev: 1, border: 0 }), Object.assign({ bar: 2, ch: 1, do: 'WIPE OUT', wipe: W(o.wipe), beats: 2 }, o.edge || {}, { rev: 1, border: 0 }),
    { bar: 2, ch: 3, do: 'WORDS', text: o.lines[1] }, { bar: 3, ch: 3, do: 'WORDS', text: o.lines[2] }, { bar: 4, ch: 3, do: 'WORDS', text: o.lines[3] },
  ]).map(c => Object.assign({ wipe: 0, beats: 4, soft: 0, border: 0, bcol: 0, rev: 0, text: '' }, c));
  const moves = /** @type {AdMove[]} */ ([]).concat(ENTER[o.enter[0]](1, 0), ENTER[o.enter[1]](3, 48), ENTER[o.enter[2]](3, 64),
    // (the second picture pushed in on, slowly, while its lines change)
    o.push ? [{ ch: 2, key: 'zoom', from: 256, to: o.push, at: 32, len: 48 }] : []);
  return { name: o.name, bpm: o.bpm, bars: 5, lines: o.lines, master: o.master || {}, cues: /** @type {VidCue[]} */ (cues), moves,
    channels: [Object.assign({ fader: 255, blend: 'ADD' }, o.a), Object.assign({ gen: 'WORDS', fader: 255, blend: 'KEY' }, o.title), Object.assign({ fader: 255, blend: 'KEY' }, o.b), Object.assign({ gen: 'WORDS', fader: 255, blend: 'KEY' }, o.words)] };
};
B.ADS = [
  mkAd({ name: 'LUNAR LANES', bpm: 120, lines: ['LUNAR/LANES', 'BOWL TILL/MIDNIGHT', '2 GAMES/ONE DOLLAR', 'ROUTE 9/BY THE MALL'], a: Object.assign(preset('STARS', 'HYPERSPACE'), { seed: 3 }), b: Object.assign(preset('BARS', 'DISCO'), { seed: 5 }),
    title: { font: 'WIDE', look: 'CHROME' }, words: { font: 'SPORT', look: 'NEON' }, wipe: 'IRIS OUT', edge: { border: 6, bcol: 2 }, enter: ['ZOOM', 'SLIDE', 'POP'], push: 320 }),
  mkAd({ name: 'CARPET COMET', bpm: 112, lines: ['CARPET/COMET', 'WALL TO WALL/SAVINGS', 'SHAG 4.99/A YARD', 'SALE ENDS/SUNDAY'], a: Object.assign(preset('CYCLE', 'DISCO FLOOR'), { seed: 4 }), b: Object.assign(preset('PLASMA', 'LAVA LAMP'), { seed: 11 }),
    title: { font: 'SLAB', look: 'AIRBRUSH' }, words: { font: 'SANS', look: 'SOLID' }, wipe: 'BLINDS', edge: { soft: 12 }, enter: ['DROP', 'POP', 'SLIDE'], push: 300 }),
  mkAd({ name: 'MISTER MANIFOLD', bpm: 132, lines: ['MISTER/MANIFOLD', 'MUFFLERS/WHILE YOU WAIT', 'IN AND OUT/IN 30 MINUTES', 'ELM AT 4TH/FREE COFFEE'], a: Object.assign(preset('TUNNEL', 'BRICK PIPE'), { seed: 2 }), b: Object.assign(preset('GRID', 'SUNSET DRIVE'), { seed: 6 }),
    title: { font: 'STENCIL', look: 'SOLID' }, words: { font: 'TECHNO', look: 'CHROME' }, wipe: 'DOORS OUT', edge: { border: 4, bcol: 0 }, enter: ['SPIN', 'TUMBLE', 'SLIDE'], master: { trails: 60 } }),
  mkAd({ name: 'AQUA DREAM WATERBEDS', bpm: 100, lines: ['AQUA DREAM', 'WATERBEDS', 'SLEEP ON/A WAVE', 'NO MONEY DOWN/OPEN SUNDAYS'], a: Object.assign(preset('SWOOP', 'WAVES'), { seed: 8 }), b: Object.assign(preset('PLASMA', 'OWN'), { seed: 21, k: [2, 90, 40, 2, 1, 0, 0, 0], speed: 30 }),
    title: { font: 'SCRIPT', look: 'AIRBRUSH' }, words: { font: 'ROUND', look: 'SOLID' }, wipe: 'WAVE', edge: { soft: 24 }, enter: ['ROLL', 'ZOOM', 'DROP'], push: 340 }),
  mkAd({ name: 'TAN-O-TRON AND VIDEO', bpm: 126, lines: ['TAN-O-TRON/AND VIDEO', 'RENT 2 TAPES', 'TAN FREE', 'OPEN LATE/NEXT TO THE ARCADE'], a: Object.assign(preset('FLARE', 'SUNRISE'), { seed: 9 }), b: Object.assign(preset('LASER', 'NIGHTCLUB'), { seed: 3 }),
    title: { font: 'TECHNO', look: 'CHROME' }, words: { font: 'WIDE', look: 'NEON' }, wipe: 'PINWHEEL', edge: { border: 5, bcol: 5 }, enter: ['TUMBLE', 'POP', 'POP'] }),
  mkAd({ name: 'THE PIE ORBIT', bpm: 108, lines: ['THE PIE/ORBIT', 'PIE ALL NIGHT', 'COFFEE/25 CENTS', 'EXIT 12/WE NEVER CLOSE'], a: Object.assign(preset('GLOBE', 'THE NEWS'), { seed: 5 }), b: Object.assign(preset('CUBE', 'SPINNER'), { seed: 7 }),
    title: { font: 'SERIF', look: 'CHROME' }, words: { font: 'NEWS', look: 'SOLID' }, wipe: 'CLOCK', edge: { border: 3, bcol: 2 }, enter: ['ZOOM', 'SPIN', 'SLIDE'], push: 288 }),
];
B.adNames = () => B.ADS.map(a => a.name);
B.adOf = b => B.ADS.find(a => a.name === b.ad) || B.ADS[0];
B.adMs = ad => Math.round(ad.bars * 4 * 60000 / ad.bpm);
// where the ad is ms into it: its step (16 a bar at its own tempo), round again when it is over
B.adPos = (ad, ms) => { const len = ad.bars * 16, p = Math.max(0, ms) / (60000 / ad.bpm / 4); return p - Math.floor(p / len) * len; };
const ease = (/** @type {number} */ p) => 1 - (1 - p) * (1 - p);
// the ad as the chip's video, ms into it: each channel where its cues leave it (in, out, part way through a wipe with
// its edge), a WORDS channel saying what its cue says, and the moves
B.adVideo = (ad, ms) => {
  const pos = B.adPos(ad, ms), s = /** @type {Song} */ (/** @type {unknown} */ ({ video: { cues: ad.cues } })), v = vid.defVideo();
  v.channels = [0, 1, 2, 3].map(i => {
    const c = /** @type {VidChannel & { cut?: object, edge?: object }} */ (Object.assign(vid.defChannel(i), ad.channels[i]));
    c.cut = vid.cueState(s, i, pos); c.edge = vid.cueEdge(s, i, pos);
    if (c.cut.pos >= 256) { c.cut = { wipe: -1, pos: 256 }; c.edge = { soft: 0, border: 0, bcol: 0xFFF, rev: 0 }; } // (a wipe done is a channel in: no cycles for its ramp)
    if (c.gen === 'WORDS') c.text = vid.cueText(s, i, pos).slice(0, 49);
    if (c.cut.wipe >= 0 && c.cut.pos === 0) c.mute = 1; // (out: muted, so the chip spends no cycles on a channel no one sees)
    return c;
  });
  // (a move not yet begun leaves the channel as it is: a line's entrance is its own, not the line before's)
  for (const m of ad.moves) if (pos >= m.at) (/** @type {Record<string, any>} */ (/** @type {unknown} */ (v.channels[m.ch])))[m.key] = Math.round(m.from + (m.to - m.from) * ease(Math.min(1, (pos - m.at) / Math.max(1, m.len))));
  v.master = Object.assign(vid.master(M.song), { pulse: 0, trails: 0, echo: 0, scan: 0 }, ad.master);
  v.channels.reverse(); // (made bottom up, as written above; the chip's channel 1 is the top, 43.2)
  return v;
};
// Broadcast survives a change of song. Store the actual display list, palette,
// sprites and pixel instructions, never a slot address in the current song.
function choices() {
  const s=B.kept() || M.song, ma=A.motion;
  const pictures=ma.pictureSlots(s).map((/** @type {number} */ slot)=>{
    const index=ma.slotScene(s,slot);
    return {slot,index,name:index<0?vid.clips(s)[slot]?.name || 'PAINT '+(slot+1):ma.sceneTitle(ma.scene(s,index))};
  });
  return [...pictures,...(vid.of(s).generators || []).map(source=>({source,name:source.name}))];
}
B.backgrounds=n=>{
  const names=B.BACKS.concat(choices().map(sc=>sc.name)), saved=B.boxes()[n]?.scene;
  if (saved) names.push(saved.name+' (SAVED)');
  return names;
};
/** @param {number} index @returns {BroadcastScene|undefined} */
function snapshot(index) {
  const s=B.kept() || M.song, item=choices()[index];
  if (!item) return;
  const bpm=s.bpm || 120, name=item.name;
  if ('source' in item) {
    const source=item.source;
    const program=source.gen==='USER'?vid.pixOf(s,0,{...vid.defChannel(0),...source})[0]:null;
    return {name,bpm,source,program:program || undefined};
  }
  const {slot}=item, live=vid.liveScene?.(s,slot), clip=vid.clips(s)[slot];
  const variation=vid.variation(s,slot);
  if (!live) return clip?{name,bpm,clip,variation}:undefined;
  const list=Array.from(live.list), sprites=/** @type {Record<number,string>} */ ({});
  // A private backdrop travels with the scene, even for an old sprite slot.
  list[5]=vid.CLIP_SLOTS;
  const sc=A.motion.scene(s,item.index);
  for (const sh of sc.shapes) if (sh.kind==='SPRITE' && sprites[sh.clip]==null) {
    const px=sh.clip===slot?null:A.paint.frameOf(s,sh.clip,0);
    sprites[sh.clip]=px?vid.frameTo(px):'';
  }
  const base=clip && vid.clipFrames(clip)?.[0];
  return {name,bpm,list,sprites,variation,clip:{name,pal:live.clip.pal,n:1,data:'',fd:[base?vid.frameTo(base):'']}};
}
const compiled=/** @type {WeakMap<BroadcastScene,Int32Array>} */ (new WeakMap());
B.sceneList=sc=>{
  const hit=compiled.get(sc);
  if (hit) return hit;
  const words=sc.list || [], frames=Object.entries(sc.sprites || {}), stride=vid.CW*vid.CH/4;
  const out=new Int32Array(words.length+(frames.length?2+frames.length*(1+stride):0));
  out.set(words);
  let at=words.length;
  if (frames.length) {
    out[at++]=0x53505231; out[at++]=frames.length;
    for (const [slot,data] of frames) {
      out[at++]=Number(slot);
      const px=vid.frameFrom(data);
      for (let i=0;i<px.length;i+=4) out[at++]=px[i]|px[i+1]<<8|px[i+2]<<16|px[i+3]<<24;
    }
  }
  compiled.set(sc,out);
  return out;
};
/** @param {VidVideo} v @param {ChannelBox} b @param {number} slot @param {number} ms */
function picture(v,b,slot,ms) {
  const sc=b.scene, base=chanOf(b,false);
  if (!sc) return base;
  const clock={elapsed:Math.max(0,ms)*sc.bpm/15000,clockTempo:Math.round(sc.bpm*100)};
  if (sc.source) return {...base,...sc.source,...clock,broadcastProgram:sc.program};
  if (!sc.clip) return base;
  v.clips[slot]=sc.clip;
  if (sc.list) (v.broadcastLists ||= {})[slot]=B.sceneList(sc);
  return {...base,gen:'CLIP',clip:slot,k:[],speed:64,broadcast:true,
    ...clock,variation:sc.variation};
}
// ======================================================================= a box as the chip's video
// Made bottom up, then turned round for the chip, whose channel 1 is the top (43.2): its picture, its words over it
// (KEYed); in its first second the box before stays at the bottom and this one comes in over it, by its wipe. So on
// the chip: 1 the words, 2 the picture (and in a wipe, 1 and 2 the new box's, 3 and 4 the one before)
const chanOf = (/** @type {ChannelBox} */ b, /** @type {boolean} */ words) => words
  ? Object.assign(vid.defChannel(1), { gen: 'WORDS', text: B.saysNow(b).slice(0, 49), font: b.font, look: b.look, fader: B.saysNow(b) ? 255 : 0, blend: 'KEY', seed: (b.seed | 0) + 1 })
  : Object.assign(vid.defChannel(0), { gen: b.bg, seed: b.seed | 0 || 1, speed: b.speed == null ? 64 : b.speed, k: (b.k || []).slice(0, 8), fader: 255, blend: 'ADD' });
B.videoOf = (b, prev, p, ms=0, previousMs=0) => {
  if (b.kind === 'AD') return B.adVideo(B.adOf(b), ms || 0); // (an ad has all four channels: it cuts in, and the box after it cuts or wipes from black)
  if (prev && prev.kind === 'AD') prev = null;
  const v = vid.defVideo(), off = (/** @type {number} */ i) => Object.assign(vid.defChannel(i), { fader: 0 });
  if (prev && p !== undefined && p < 1) {
    const cut = { wipe: b.wipe < 0 ? -1 : b.wipe | 0, pos: Math.round(p * 256) };
    v.channels = [picture(v,prev,9,previousMs+ms), chanOf(prev, true), Object.assign(picture(v,b,8,ms), { blend: 'KEY', cut }), Object.assign(chanOf(b, true), { cut })];
  } else v.channels = [picture(v,b,8,ms), chanOf(b, true), off(2), off(3)];
  v.channels.reverse();
  v.master = Object.assign(vid.master(M.song), { pulse: 0 });
  return v;
};
// the tiles' pictures: grabbed from the chip a few frames after a box comes on the picture
/** @type {(HTMLCanvasElement | null)[]} */
const thumbs = [];
B.thumb = n => thumbs[n] || null;
// ======================================================================= on the air
B.st = () => /** @type {ChannelState} */ (U.channel || (U.channel = { on: 0, at: -1, prev: -1, t0: 0, until: 0, loop: 0, log: [], kept: null, making: 0, fails: 0, playing: '' }));
B.on = () => !!B.st().on;
B.kept = () => { const st = B.st(); return st.kept ? (st.keptSong || (st.keptSong = JSON.parse(st.kept))) : null; };
B.crawl = null;
const log = (/** @type {string} */ line) => { const st = B.st(); st.log.push(line); if (st.log.length > B.LOG) st.log.splice(0, st.log.length - B.LOG); };
// the next box to play after box n: in order, round again (a loop more), passing over the skipped and those not due
const nextOf = (/** @type {number} */ n, /** @type {number} */ loop) => {
  const l = B.boxes();
  for (let k = 1; k <= l.length * 8; ++k) {
    const i = (n + k) % l.length, lp = loop + Math.floor((n + k) / l.length);
    if (!l[i].skip && lp % Math.max(1, l[i].every | 0) === 0) return { i, loop: lp };
  }
  return null;
};
// the music: kept going when the next box wants the same (your song plays on through boxes); a song the band makes is
// made while the box before plays (made ahead), so it starts on time
const playSong = (/** @type {SongData} */ song) => {
  if (A.playing && A.playing() && M.stop) M.stop();
  window.S88Doc.load(song); // (not undoable, and the history cleared: a night's songs are not undo steps)
  U.arrange.at = 0;
  if (M.flush) M.flush(); if (M.locate) M.locate({ bar: 0 });
  A.transport('PLAY');
};
const ahead = new Map();
const music = async (/** @type {ChannelBox} */ b, /** @type {number} */ n, /** @type {number} */ loop) => {
  const st = B.st(), m = b.music || 'YOUR SONG', kept = B.kept();
  if (m === 'SILENCE') { if (A.playing && A.playing()) A.transport('STOP'); st.playing = m; return; }
  if (/^BAND: /.test(m)) { const song = await B.bandFor(b, n, loop); if (!st.on) return; playSong(song); st.playing = m + ':' + n + ':' + loop; return; }
  // your song, or a scene of it: the song you had (loaded again only if a band song took its place)
  const mine = st.playing === '' || /^(YOUR SONG|SCENE)/.test(st.playing);
  if (!mine && kept) { window.S88Doc.load(JSON.parse(/** @type {string} */ (st.kept))); U.arrange.at = 0; if (M.flush) M.flush(); }
  const sc = /^SCENE (\d+)/.exec(m);
  if (sc) { const i = Host.clamp(+sc[1] - 1, 0, M.song.scenes.length - 1); A.transport({ type: 'LAUNCH_SCENE', i }); if (!(A.playing && A.playing())) A.transport('PLAY'); }
  else if (!(A.playing && A.playing()) || !mine) { U.arrange.at = 0; if (M.locate) M.locate({ bar: 0 }); A.transport('PLAY'); } // (from its start: PLAY goes from the chosen section)
  st.playing = m;
};
B.stop = () => {
  const st = B.st(); if (!st.on) return;
  st.on = 0; st.at = -1; B.crawl = null; vid.override = null; ahead.clear();
  if (A.playing && A.playing()) A.transport('STOP');
  if (st.kept && !/^(YOUR SONG|SCENE)/.test(st.playing || 'YOUR SONG')) window.S88Doc.load(JSON.parse(st.kept));
  st.kept = null; st.keptSong = null; st.playing = '';
};
// ======================================================================= the commands (on VID's BLOCKS)
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n), boxGen = (/** @type {((c: CommandCtx, r: () => number) => CommandArgs) | undefined} */ f = undefined) => (/** @type {CommandCtx} */ c, /** @type {() => number} */ r) => { const n = B.boxes().length; return n ? Object.assign({ n: rnd(r, n) }, f ? f(c, r) : {}) : null; };
/** @type {(id: string, key: BoxTextKey, label: string, list: () => string[], tip: string) => CommandSpec} */
const pick = (id, key, label, list, tip) => ({ id, args: { n: 'int', value: 'int' }, label, noIcon: 'a choice', tip, get: (c, a) => Math.max(0, list().indexOf((B.boxes()[a.n | 0] || {})[key])), opts: () => list(),
  gen: boxGen((c, r) => ({ value: rnd(r, list().length) })), run: (c, a) => { const l = list(); edit(a.n | 0, b => { b[key] = l[Host.clamp(a.value | 0, 0, l.length - 1)]; }); } });
/** @type {(id: string, key: BoxNumKey, label: string, min: number, max: number, tip: string) => CommandSpec} */
const num = (id, key, label, min, max, tip) => ({ id, args: { n: 'int', value: 'num' }, label, noIcon: 'a number', tip, get: (c, a) => (B.boxes()[a.n | 0] || {})[key] | 0, range: { min, max },
  gen: boxGen((c, r) => ({ value: min + rnd(r, max - min + 1) })), run: (c, a) => { edit(a.n | 0, b => { b[key] = Host.clamp(Math.round(+a.value || 0), min, max); }); } });
/** @type {(id: string, key: BoxTextKey, label: string, max: number, tip: string) => CommandSpec} */
const text = (id, key, label, max, tip) => ({ id, args: { n: 'int', value: 'str' }, label, noIcon: 'text', tip, get: (c, a) => (B.boxes()[a.n | 0] || {})[key] || '',
  gen: boxGen((c, r) => ({ value: ['', 'HELLO/WORLD', 'MORE AFTER THIS', 'SNOW DAY'][rnd(r, 4)] })), run: (c, a) => { edit(a.n | 0, b => { b[key] = String(a.value || '').slice(0, max); }); } });
// (the number fields' ranges, for C.bind)
B.RANGES = {};
// what the page's drawing reads
B.musics = () => ['YOUR SONG'].concat((B.kept() || M.song).scenes.map((sc, i) => 'SCENE ' + (i + 1) + (sc.name ? ' ' + sc.name : '')), (A.genreParts ? A.genreParts.genres() : []).map(g => 'BAND: ' + g.name), ['SILENCE']);
// the boxes' commands (ON THE AIR, which drives the chip, is the screen's: os/hires/channel.js)
/** @type {CommandSpec[]} */
const BOX_DEFS = [
  { id: 'vid.boxPick', args: { n: 'int' }, label: 'AN ITEM', noIcon: 'its tile', tip: (c, a) => 'Open item ' + ((a.n | 0) + 1), on: (c, a) => (vid.ui().box | 0) === (a.n | 0), gen: boxGen(), run: (c, a) => { vid.ui().box = Host.clamp(a.n | 0, 0, B.boxes().length - 1); vid.ui().boxPg = -1; } },
  { id: 'vid.boxPage', needs: () => (B.pages() > 1 ? null : ['vid.boxAdd', {}]), args: { value: 'int' }, label: 'PAGE OF ITEMS', noIcon: 'its number', tip: (c, a) => a.value != null ? 'Page ' + ((a.value | 0) + 1) + ' of the items' : 'A page of the items',
    get: () => B.page(), when: () => B.pages() > 1, gen: (c, r) => B.pages() > 1 ? { value: rnd(r, B.pages()) } : null, run: (c, a) => { vid.ui().boxPg = Host.clamp(a.value | 0, 0, B.pages() - 1); } },
  { id: 'vid.boxAdd', args: {}, label: 'ADD AN ITEM', icon: 'plus', tip: 'A new item at the end: a picture, words and music', when: () => B.boxes().length < B.MAX, gen: () => ({}),
    run: () => { const l = B.boxes(), last = l[l.length - 1], n = l.length; l.push(box({ bg: B.BACKS[n % B.BACKS.length], seed: 1 + n * 7, text: '', music: last ? last.music : 'YOUR SONG' })); save(); vid.ui().box = n; vid.ui().boxPg = -1; } },
  { id: 'vid.boxDup', args: { n: 'int' }, label: 'DUPLICATE', icon: 'dup', tip: 'A copy of the item, after it', when: () => B.boxes().length < B.MAX, gen: boxGen(),
    run: (c, a) => { const l = B.boxes(), n = a.n | 0; if (!l[n]) return; l.splice(n + 1, 0, box(JSON.parse(JSON.stringify(l[n])))); save(); thumbs.splice(n + 1, 0, thumbs[n] || null); vid.ui().box = n + 1; vid.ui().boxPg = -1; } },
  { id: 'vid.boxDel', args: { n: 'int' }, label: 'DELETE ITEM', icon: 'del', tip: 'Delete the item', when: () => B.boxes().length > 1, gen: boxGen(),
    run: (c, a) => { const l = B.boxes(), n = a.n | 0; if (!l[n] || l.length < 2) return; l.splice(n, 1); thumbs.splice(n, 1); save(); vid.ui().box = Math.min(n, l.length - 1); vid.ui().boxPg = -1; } },
  { id: 'vid.boxMove', args: { n: 'int', d: 'int' }, label: 'MOVE ITEM', noIcon: 'an arrow', tip: (c, a) => (a.d | 0) < 0 ? 'Move the item earlier' : 'Move the item later', gen: boxGen((c, r) => ({ d: r() < 0.5 ? -1 : 1 })),
    when: (c, a) => { const to = (a.n | 0) + ((a.d | 0) < 0 ? -1 : 1); return to >= 0 && to < B.boxes().length; },
    run: (c, a) => { const l = B.boxes(), n = a.n | 0, to = n + ((a.d | 0) < 0 ? -1 : 1); if (!l[n] || to < 0 || to >= l.length) return; [l[n], l[to]] = [l[to], l[n]]; [thumbs[n], thumbs[to]] = [thumbs[to], thumbs[n]]; save(); vid.ui().box = to; vid.ui().boxPg = -1; } },
  { id: 'vid.boxSkip', args: { n: 'int' }, label: 'SKIP', icon: 'vidSkip', tip: (c,a) => B.boxes()[a.n|0]?.skip ? 'Include this item in the loop again' : 'Skip this item without deleting it', on: (c, a) => !!(B.boxes()[a.n | 0] || {}).skip, gen: boxGen(),
    run: (c, a) => { edit(a.n | 0, b => { b.skip = b.skip ? 0 : 1; }); } },
  { id:'vid.boxBg',args:{n:'int',value:'int'},label:'SCENE',noIcon:'a choice',
    tip:'Choose a generator or copy a scene from your song into the playlist',
    opts:(c,a)=>B.backgrounds(a.n),gen:boxGen((c,r)=>({value:rnd(r,B.BACKS.length)})),
    get:(c,a)=>{const b=B.boxes()[a.n]; return b?.scene?B.backgrounds(a.n).length-1:Math.max(0,B.BACKS.indexOf(b?.bg));},
    run:(c,a)=>{
      const bg=B.BACKS[a.value], scene=bg?null:snapshot(a.value-B.BACKS.length);
      if (!bg && !scene) return;
      edit(a.n,b=>{ if (scene) b.scene=scene; else { delete b.scene; b.bg=bg; } });
    } },
  { id: 'vid.boxPre', args: { n: 'int', value: 'int' }, label: 'PICTURE PRESET', noIcon: 'its name', tip: 'One of the picture\'s presets', get: () => -1, gen: boxGen((c, r) => ({ value: rnd(r, 4) })),
    run: (c, a) => { edit(a.n | 0, b => { const p = B.presetsOf(b)[a.value | 0]; if (p) { b.k = p[1].concat([0, 0, 0, 0, 0, 0, 0, 0]).slice(0, 8); b.speed = p[2]; } }); } },
  { id: 'vid.boxRandom', args: { n: 'int' }, label: 'RANDOM PICTURE', icon: 'dice', tip: 'A new random picture for the item', gen: boxGen(),
    run: (c, a) => { edit(a.n | 0, b => { delete b.scene; const r = Math.random; b.bg = B.BACKS[rnd(r, B.BACKS.length)]; b.seed = 1 + rnd(r, 9999); b.k = (vid.KNOBS[b.bg] || []).map(d => r() < 0.3 ? 0 : d.opts ? rnd(r, d.opts.length) : (d.lo || 0) + rnd(r, (d.hi || 0) - (d.lo || 0) + 1)).concat([0, 0, 0, 0, 0, 0, 0, 0]).slice(0, 8); }); } },
  (() => { const d = pick('vid.boxKind', 'kind', 'WORDS', () => B.KINDS, 'Your words, the time, the temperature, none, or an AD'), run = /** @type {(c: CommandCtx, a: CommandArgs) => void} */ (d.run);
    // (made an AD: an ad of its own, and the box as long as the ad runs)
    d.run = (c, a) => { run(c, a); edit(a.n | 0, q => { if (q.kind === 'AD' && !B.ADS.some(x => x.name === q.ad)) { q.ad = B.ADS[(a.n | 0) % B.ADS.length].name; q.len = 'SECONDS'; q.secs = Math.round(B.adMs(B.adOf(q)) / 1000); } }); }; return d; })(),
  { id: 'vid.boxAd', args: { n: 'int', value: 'int' }, label: 'THE AD', noIcon: 'a choice', tip: 'Which ad the item plays: a short clip for a made-up business', get: (c, a) => Math.max(0, B.adNames().indexOf((B.boxes()[a.n | 0] || {}).ad || '')),
    gen: boxGen((c, r) => ({ value: rnd(r, B.ADS.length) })), run: (c, a) => { edit(a.n | 0, q => { q.ad = B.ADS[Host.clamp(a.value | 0, 0, B.ADS.length - 1)].name; q.len = 'SECONDS'; q.secs = Math.round(B.adMs(B.adOf(q)) / 1000); }); } },
  pick('vid.boxFont', 'font', 'FONT', () => vid.facesIn(), 'The face the words are set in'),
  pick('vid.boxLook', 'look', 'LOOK', () => vid.LOOKS, 'How the words are finished'),
  text('vid.boxText', 'text', 'ITS WORDS', 49, 'What the item says. / starts line 2'),
  text('vid.boxCrawl', 'crawl', 'CRAWL', 120, 'A line crawling along the bottom. Empty: none'),
  pick('vid.boxMusic', 'music', 'MUSIC', B.musics, 'What plays: your song, a scene, the band, or silence'),
  num('vid.boxSecs', 'secs', 'SECONDS', B.SECS[0], B.SECS[1], 'How long the item is on the air'),
  pick('vid.boxLen', 'len', 'LENGTH', () => B.LENS, 'The item on for its seconds, its bars, or the length of its song'),
  num('vid.boxBars', 'bars', 'BARS', 1, 128, 'How many bars the item is on, at its music\'s tempo'),
  num('vid.boxEvery', 'every', 'EVERY', 1, 8, 'Played every loop, or only every so many'),
  { id: 'vid.boxWipe', args: { n: 'int', value: 'int' }, label: 'COMES IN', noIcon: 'a choice', tip: 'How the item comes in over the one before', get: (c, a) => ((B.boxes()[a.n | 0] || {}).wipe | 0) + 1,
    gen: boxGen((c, r) => ({ value: rnd(r, 33) })), run: (c, a) => { edit(a.n | 0, b => { b.wipe = Host.clamp(a.value | 0, 0, 32) - 1; }); } },
];
C.defs('vid', BOX_DEFS.map(d => { const o = Object.assign({}, d); delete o.range; return o; }));
for (const d of BOX_DEFS) if (d.range) B.RANGES[d.id] = d.range;

A.blocksParts = { B, box, save, edit, hash, thumbs, log, nextOf, ahead, music, rnd, boxGen, pick, num, text };
})();
