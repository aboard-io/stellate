// STELLATE 88 core: the song's video for the VSE-88: channels, the master, cues, clips, the library (docs/STELLATE88.md 43) (spec 48): the logic and commands, no drawing.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const O = window.S88Ops;
const L = window.S88L;
const U = window.S88State.U;
const St = window.S88State;
const P64 = window.S88PNG;
const A = window.S88App, C = window.S88C;
const vid = A.vid = /** @type {VidApi} */ ({}); // (filled in below, and by os/video/driver.js)
// ======================================================================= the song's video (spec 43.5, 43.8)
vid.GENS = ['BARS', 'PLASMA', 'CYCLE', 'TUNNEL', 'STARS', 'NOISE', 'CUBE', 'WORDS', 'CLIP', 'GRID', 'SWOOP', 'GLOBE', 'FLARE', 'LASER', 'USER'];
// WORDS's type (43.10): the font from the chip's type ROM (the first four) or TYPE CARTRIDGE 1 (43.13: the next
// eight), and its look. A song keeps the face by name, so it says which cartridge it needs.
vid.FONTS = ['SANS', 'WIDE', 'SERIF', 'PIXEL', 'NEWS', 'ROUND', 'SCRIPT', 'TECHNO', 'SLAB', 'TERMINAL', 'SPORT', 'STENCIL',
  'BLOCK', 'DOTS', 'OUTLINE', 'STRIPES', 'SLANT', 'SHADOW', 'BUBBLE', 'TALL'];
// FACES DISK 1 (43.32): eight pixel faces of the machine's own, after the cartridge's (the chip's fonts 12..19)
vid.DISK = { name: 'FACES DISK 1', first: 12 };
vid.isDiskFace = f => vid.FONTS.indexOf(f) >= vid.DISK.first;
vid.CART = { name: 'TYPE CARTRIDGE 1', first: 4 };
vid.isCartFace = f => { const k = vid.FONTS.indexOf(f); return k >= vid.CART.first && k < vid.DISK.first; };
// the faces there are to choose: the type ROM's four, the cartridge's eight while it is in its slot, the disk's eight
// while it is in the drive (a surface that has no slot or drive: in)
vid.facesIn = () => vid.FONTS.filter(f => vid.isDiskFace(f) ? (!vid.diskIn || vid.diskIn()) : vid.isCartFace(f) ? (!vid.cartIn || vid.cartIn()) : true);
vid.LOOKS = ['CHROME', 'AIRBRUSH', 'NEON', 'SOLID'];
vid.BLENDS = ['ADD', 'MULTIPLY', 'SCREEN', 'DIFFERENCE', 'KEY'];
vid.FPS = [30, 25];
vid.TRIGS = ['NOTES', 'SYLLABLES'];
vid.CUE_DO = ['CUT IN', 'CUT OUT', 'WIPE IN', 'WIPE OUT', 'WORDS'];
// the wipe ROM's 32 ramps (ui/wipes), by name
vid.WIPES = ['LEFT', 'RIGHT', 'DOWN', 'UP', 'DIAG L', 'DIAG R', 'BOX OUT', 'BOX IN', 'IRIS OUT', 'IRIS IN', 'DIAMOND', 'CLOCK',
  'ANTICLOCK', 'BLINDS', 'BLINDS V', 'CHECKER', 'DOORS OUT', 'DOORS IN', 'SPLIT OUT', 'SPLIT IN', 'DISSOLVE', 'BLOCKS', 'SLANT',
  'CROSS', 'WAVE', 'SPIRAL', 'STAR', 'PINWHEEL', 'TEETH', 'RAIN', 'BANDS', 'BRICKS'];
// PULSE (43.15; it was STROBE, a white flash, which Paul found dangerous): a soft swell of light on the beat, a
// quarter toward white at most, never faster than 3 a second (the photosensitive-epilepsy guideline). An old song's
// STROBE is read as PULSE (its 1/2 BEAT as 1 BEAT).
vid.PULSES = ['OFF', '1 BAR', '2 BEATS', '1 BEAT'];
const PULSE_BEATS = [0, 4, 2, 1];
vid.PULSE_HZ = 3;
vid.PULSE_MAX = 64;
// the picture on the screen (SETUP): SHARP (each pixel square), SOFT (smoothed) or TV (smoothed, its lines shown)
vid.SCREENS = ['SHARP', 'SOFT', 'TV'];
// ANTIALIAS (43.36): the chip smooths the picture's edges, LOW or HIGH (half a cycle a pixel, or one, of CHIP LOAD)
vid.AAS = ['OFF', 'LOW', 'HIGH'];
vid.W = 320;
vid.H = 200;
vid.CW = 320;
vid.CH = 200;
vid.CLIP_SLOTS = 8;
vid.CLIP_FRAMES = 64;
vid.CLIP_RAM = 4096 * 1024;
vid.MAX_CUES = 8000; // A picture and a title per bar on all four layers, through bar 1000.
// a channel as a new song has it: channel 1, the top (43.2), WORDS over the rest (KEYed: the picture round its letters;
// with no text of its own, the words of the track sent to it); channel 2 a PLASMA at full under them; 3 and 4 ready and
// faded down. (Paul: "the default video should be words over all other things")
vid.defChannel = i => ({ gen: ['WORDS', 'PLASMA', 'CYCLE', 'BARS'][i], seed: i + 1, speed: 64, fader: i < 2 ? 255 : 0, blend: ['KEY', 'ADD', 'SCREEN', 'ADD'][i],
  mute: 0, solo: 0, env: { on: 0, a: 2, d: 6, s: 200, r: 12 }, x: 0, y: 0, zoom: 256, text: '', font: 'SANS', look: 'CHROME', clip: 0, loopA: 0, loopB: 0, ping: 0, trig: 'NOTES', level: 0, k: [0, 0, 0, 0, 0, 0, 0, 0],
  rotX: 0, rotY: 0, rotZ: 0, eye: 256, prog: -1, fx: -1, wprog: -1 }); // (43.19: the DVE, in degrees; the eye in pixels. 43.20: the designs its USER source, its effect and its wipe play, -1 none)
vid.defMaster = () => ({ trails: 0, echo: 0, echoMix: 128, pulse: 0, depth: 32, scan: 0, screen: S88L10n.t('ui-video-sharp-screen'), aa: 'LOW' });
vid.defVideo = () => ({ v: 2, fps: 30, channels: [0, 1, 2, 3].map(vid.defChannel), master: vid.defMaster(), cues: [], clips: [], kara: { on: 0, t: -1, bars: 1 } });
vid.of = s => (s && s.video) || DEF;
// the pixel microcode (43.20): the song's picture designs (DESIGN's VIDEO EFFECT and WIPE, in song.micro) of a kind
// (GEN a source, FX an effect, WIPE a wipe), as [index, design]; a channel's three, as the chip's integers (null: none)
vid.PIX_KINDS = ['GEN', 'FX', 'WIPE'];
vid.pixDesigns = (s, kind) => (/** @type {MicroProg[]} */ ((/** @type {any} */ (s)).micro || [])).map((p, i) => /** @type {[number, MicroProg]} */ ([i, p])).filter(([, p]) => !!p && Array.isArray(p.px) && p.px.length > 0 && !p.error && p.kind === kind);
vid.pictureLabel = (s,c) => {
  if (c.gen!=='USER') return c.gen;
  const p=vid.pixDesigns(s,'GEN').find(([index])=>index===c.prog);
  return p?.[1].name?.trim() || 'PICTURE';
};
vid.pixOf = (s, i, c=vid.chan(s,i)) => {
  const list = /** @type {MicroProg[]} */ ((/** @type {any} */ (s)).micro || []), PX = window.S88Pix;
  return [c.gen === 'USER' ? c.prog : -1, c.fx, c.wprog].map((k, slot) => {
    const p = k != null && k >= 0 ? list[/** @type {number} */ (k)] : null;
    return p && PX && Array.isArray(p.px) && p.px.length && !p.error && p.kind === vid.PIX_KINDS[slot] ? PX.encode(p) : null;
  });
};
const DEF = vid.defVideo();
vid.chan = (s, i) => Object.assign({}, vid.defChannel(i), (vid.of(s).channels || [])[i] || {});
// The chip applies mute before solo. The fader and envelope retain
// their levels even while a channel is excluded from the mix.
vid.layerBlock = (s,i) => {
  const channels=vid.of(s).channels, c=channels?.[i];
  if (c?.mute) return {label:S88L10n.t('ui-video-muted-label'), short:S88L10n.t('ui-video-muted-short'), cmd:'vid.mute', action:'UNMUTE', tip:S88L10n.t('ui-video-click-the-crossed-eye-to-show-tip')};
  if (!c?.solo && channels?.some(other=>other?.solo))
    return {label:S88L10n.t('ui-video-hidden-by-solo-label'), short:S88L10n.t('ui-video-hidden-short'), cmd:'vid.solo', action:'JOIN SOLO', tip:S88L10n.t('ui-video-include-this-layer-in-the-solo-tip')};
  return null;
};
vid.get = (s, i, key) => { const c = vid.chan(s, i); return key.startsWith('env.') ? Object.assign(/** @type {Record<string, number>} */ ({ on: 0, a: 2, d: 6, s: 200, r: 12 }), c.env)[key.slice(4)] : c[key]; };
vid.master = s => {
  const m = Object.assign(vid.defMaster(), vid.of(s).master || {});
  if (m.strobe != null) { if (!(vid.of(s).master || {}).pulse && m.strobe) m.pulse = Math.min(3, m.strobe | 0); delete m.strobe; } // (an old song's STROBE, as PULSE)
  return m;
};
vid.cues = s => vid.of(s).cues || [];
vid.clips = s => vid.of(s).clips || [];
// Scene defaults travel with the artwork. A clip may override them locally.
vid.variation = (s,slot) => {
  if (slot<0) return;
  const index=A.motion.slotScene(s,slot);
  return index<0 ? vid.clips(s)[slot]?.variation : A.motion.scene(s,index)?.variation;
};
vid.cueSlot = (s,q) => vid.of(s).generators?.[q.generator??-1] ? -1 : q.slot!=null && q.slot>=0 ? q.slot :
  vid.get(s,q.ch,'gen')==='CLIP' ? Number(vid.get(s,q.ch,'clip')) : -1;
vid.clipSettings = (s,q) => q.mangle ?? vid.of(s).generators?.[q.generator??-1]?.variation ?? vid.variation(s,vid.cueSlot(s,q));
// Count a layer's opening picture only when it actually starts on screen.
// An initial entrance keeps it off air until that entrance.
/** @typedef {{ch:number,bar:number,k:number}} Appearance */
const links=/** @type {WeakMap<VidVideo,Map<number|string,Appearance[]>>} */ (new WeakMap());
vid.appearances = (s,slot,generator) => {
  const key=generator!=null && generator>=0 ? 'g'+generator : slot;
  const video=vid.of(s), cached=links.get(video);
  if (cached) return cached.get(key) || [];
  const index=/** @type {Map<number|string,Appearance[]>} */ (new Map());
  vid.cues(s).forEach((q,k)=>{
    if (q.generator==null || q.generator<0 || !/IN$/.test(q.do)) return;
    const id='g'+q.generator, uses=index.get(id) || [];
    uses.push({ch:q.ch,bar:q.bar,k});
    index.set(id,uses);
  });
  for (let ch=0;ch<4;ch++) {
    const channel=vid.chan(s,ch), base=channel.gen==='CLIP'?channel.clip:-1;
    let first=true;
    const add=(/** @type {number} */ id,/** @type {number} */ bar,/** @type {number} */ k)=>{
      if (id<0) return;
      const uses=index.get(id) || [];
      uses.push({ch,bar,k});
      index.set(id,uses);
    };
    vid.cues(s).forEach((q,k)=>{
      if (q.ch!==ch || q.do==='WORDS') return;
      if (/IN$/.test(q.do)) add(vid.cueSlot(s,q),q.bar,k);
      else if (first && (q.bar>0 || q.do==='WIPE OUT')) add(base,0,-1);
      first=false;
    });
    if (first) add(base,0,-1);
  }
  links.set(video,index);
  return index.get(key) || [];
};
// Index starts once per shared picture. A wipe out or a caption never owns a scene.
const marked=/** @type {WeakMap<Appearance[],Set<number>[]>} */ (new WeakMap());
vid.clipLinks=(s,ch,k)=>{
  const q=vid.cues(s)[k];
  if (ch<0 || ch>3 || (!q && k!==-1) || (q && (q.ch!==ch || !/IN$/.test(q.do)))) return null;
  const layer=vid.chan(s,ch);
  const slot=q ? vid.cueSlot(s,q) : layer.gen==='CLIP' ? layer.clip : -1;
  if (slot<0 && (q?.generator??-1)<0) return null;
  const uses=vid.appearances(s,slot,q?.generator);
  if (uses.length<2) return null;
  if (!q && !uses.some(u=>u.ch===ch && u.k===-1)) return null;
  return uses;
};
vid.linkedBars=(s,ch,k)=>{
  const uses=vid.clipLinks(s,ch,k);
  if (!uses) return null;
  let bars=marked.get(uses);
  if (!bars) {
    bars=Array.from({length:4},()=>new Set());
    for (const u of uses) bars[u.ch].add(u.bar);
    marked.set(uses,bars);
  }
  return bars;
};
vid.linkItems=(s,uses,current,ch)=>uses.map(u=>({
  cmd:'vid.findClip',args:{ch:u.ch,k:u.k},label:S88L10n.t('ui-video-layer-value-bar-value2-label', { value: String((u.ch+1)), value2: String((u.bar+1)) }),
  hint:u.k===current && u.ch===ch?S88L10n.t('ui-video-here-tip'):u.k<0?S88L10n.t('ui-video-default-tip'):vid.cues(s)[u.k].mangle?S88L10n.t('ui-video-mangle-tip'):''
}));
vid.pictureName = (s,source,limit=24,kind='COPY') => {
  const names=new Set(vid.clips(s).map(c=>c?.name));
  for (const sc of vid.of(s).generators || []) names.add(sc.name);
  for (const sc of vid.of(s).motion || []) if (sc) names.add(A.motion.sceneTitle(sc));
  const root=source?.replace(kind==='MIX'?/ (COPY|MIX)( [0-9]+)?$/:/ COPY( [0-9]+)?$/,'');
  for (let n=1;;n++) {
    const suffix=' '+kind+(n===1?'':' '+n);
    const name=root ? root.slice(0,limit-suffix.length)+suffix : 'PAINT '+n;
    if (!names.has(name)) return name;
  }
};
// Keep addresses referenced by cuts and layers reserved even after a
// scene is removed. A new drawing must never appear in an old cut.
vid.nextPicture = s => {
  const used=new Set((vid.of(s).motion || []).map(sc=>sc?.slot));
  vid.clips(s).forEach((c,i)=>{ if (c) used.add(i); });
  for (const q of vid.cues(s)) used.add(q.slot);
  for (const c of vid.of(s).channels || []) used.add(c.clip);
  let id=vid.CLIP_SLOTS;
  while (used.has(id)) id++;
  return id;
};
vid.kara = s => Object.assign({ on: 0, t: -1, bars: 1 }, vid.of(s).kara || {});
// the video as a whole: every part there (an older song's, or none, filled from the defaults)
vid.whole = s => { const v = s.video || {}; return Object.assign(vid.defVideo(), v, { channels: [0, 1, 2, 3].map(k => vid.chan(s, k)), master: vid.master(s), cues: (v.cues || []).slice(), clips: (v.clips || []).slice(), kara: vid.kara(s) }); };
const isWhole = (/** @type {Song} */ s) => { const v = s.video; return !!(v && Array.isArray(v.channels) && v.channels.length === 4 && v.channels.every((/** @type {VidChannel | null} */ c) => c && c.env) && v.master && Array.isArray(v.cues) && Array.isArray(v.clips) && v.kara); };
// the ops that set a value of the video (a path under song.video): the video made whole first, if it is not
vid.setOps = (s, path, value) => {
  const ops = [], full = /** @type {Path} */ (['video']).concat(path);
  if (!isWhole(s)) ops.push(O.set(['video'], vid.whole(s)));
  if (!O.equal(O.get(s, full), value) || ops.length) ops.push(O.set(full, value));
  return ops;
};
vid.ops = (s, i, key, value) => vid.setOps(s, ['channels', i].concat(key.split('.')), value);
vid.fpsOps = (s, fps) => vid.setOps(s, ['fps'], fps);
vid.masterOps = (s, key, value) => vid.setOps(s, ['master', key], value);
vid.karaOps = (s, key, value) => vid.setOps(s, ['kara', key], value);
// cues: kept in time order (a bar's, then the channel's)
const byTime = (/** @type {VidCue} */ a, /** @type {VidCue} */ b) => a.bar - b.bar || a.ch - b.ch;
// more ops after some: f given the song as those leave it (so a second setOps does not make the video whole again)
vid.then = (s, ops, f) => ops.concat(f(O.applyAll(s, ops)));
// Only raise an unused layer for its first entrance. Later edits must
// preserve a deliberate fade, a hidden layer and the current solo group.
vid.showOps = (s,ch,previous) => {
  if (previous && vid.cues(previous).some(q=>q.ch===ch && /IN$|^WORDS$/.test(q.do))) return [];
  const c=vid.chan(s,ch);
  if (c.fader || c.mute || !vid.cues(s).some(q=>q.ch===ch && /IN$|^WORDS$/.test(q.do))) return [];
  return vid.ops(s,ch,'fader',255);
};
// Length ends where the next picture change starts. Captions have their own timing.
vid.clipLength=(s,k)=>{
  const cues=vid.cues(s), q=cues[k];
  if (!q || !/IN$/.test(q.do) || q.bar>=999) return null;
  let next=-1, last=999;
  for (let i=k+1;i<cues.length;i++) {
    const e=cues[i];
    if (e.ch!==q.ch || e.do==='WORDS' || e.bar<=q.bar) continue;
    if (next>=0) { last=e.bar-1; break; }
    next=i;
  }
  return {next,bars:next<0?0:cues[next].bar-q.bar,max:last-q.bar};
};
vid.cueAddOps = (s, cue) => { if (vid.cues(s).length >= vid.MAX_CUES) return []; const q = Object.assign({ bar: 0, ch: 0, do: 'CUT IN', wipe: 0, beats: 4 }, cue); return vid.then(s, vid.setOps(s, ['cues'], vid.cues(s).concat([/** @type {VidCue} */ (q)]).sort(byTime)), t => vid.showOps(t, q.ch,s)); };  // (the schema fills in its edge)
vid.cueDelOps = (s, k) => k < 0 || k >= vid.cues(s).length ? [] : vid.setOps(s, ['cues'], vid.cues(s).filter((c, j) => j !== k));
vid.cueSetOps = (s, k, key, value) => {
  if (k < 0 || k >= vid.cues(s).length) return [];
  const q = Object.assign({}, vid.cues(s)[k], { [key]: value });
  if (key==='beats' && q.join) q.beats=Math.min(q.beats,vid.joinLimit(s,q)||64);
  if (key==='do' && !/IN$/.test(q.do)) delete q.join;
  const ops=vid.setOps(s, ['cues'], vid.cues(s).map((c, j) => j === k ? q : c).sort(byTime));
  return key==='ch' || key==='do' ? vid.then(s,ops,t=>vid.showOps(t,q.ch,s)) : ops;
};
// the cue each channel is on at step pos (its index in the list; -1 none): the CUES view marks them while playing
vid.cueNow = (s, pos) => { const l = vid.cues(s), out = [-1, -1, -1, -1]; l.forEach((c, k) => { if (c.do !== 'WORDS' && c.bar * 16 <= pos) out[c.ch & 3] = k; }); return out; };
// Text on a cue: a WORDS cue gives its channel its text from its bar on, until the channel's next WORDS cue; it moves
// nothing (the channel stays in or out as its other cues leave it). The WORDS cue each channel is on at step pos (-1 none)
vid.cueWordsNow = (s, pos) => { const l = vid.cues(s), out = [-1, -1, -1, -1]; l.forEach((c, k) => { if (c.do === 'WORDS' && c.bar * 16 <= pos) out[c.ch & 3] = k; }); return out; };
// what the channel's cue says at step pos: '' with no WORDS cue yet, or one with no text (the channel's own words then)
vid.cueText = (s, ch, pos) => { const q = vid.cues(s)[vid.cueWordsNow(s, pos)[ch & 3]]; return q ? String(q.text || '') : ''; };
// a WORDS cue at a bar on a channel: made, or the one already there given the text (so a line of SPL said twice is one cue)
vid.cueWordsOps = (s, bar, ch, text) => {
  const k = vid.cues(s).findIndex(c => c.do === 'WORDS' && c.bar === bar && c.ch === ch);
  return k >= 0 ? vid.cueSetOps(s, k, 'text', text) : vid.cueAddOps(s, { bar, ch, do: 'WORDS', text });
};
vid.clipOps = (s, slot, clip) => { const l = vid.clips(s).slice(); while (l.length <= slot) l.push(null); l[slot] = clip; while (l.length && !l[l.length - 1]) l.pop(); return vid.setOps(s, ['clips'], l); };
// which track's notes a channel follows (track.vid = channel + 1; the first such track); -1 none
vid.fromOf = (s, i) => s.tracks.findIndex(t => ((t.vid || 0) | 0) === i + 1);
// a track sent to a channel: the channel's other senders let go (one track a channel, as the page shows it)
vid.fromOps = (s, i, t) => {
  const ops = [];
  s.tracks.forEach((tr, k) => { if (((tr.vid || 0) | 0) === i + 1 && k !== t) ops.push(O.set(['tracks', k, 'vid'], 0)); });
  if (t >= 0 && s.tracks[t] && ((s.tracks[t].vid || 0) | 0) !== i + 1) ops.push(O.set(['tracks', t, 'vid'], i + 1));
  return ops;
};
// ======================================================================= each source's page (43.15)
// A generator's own settings: eight a channel (song: channel.k), each 0..255, 0 the generator's own (so a song made
// before draws as it did). A choice's 0 is its first; a number's 0 is OWN. `lo`, `hi`: where RANDOM picks, in taste.
const OWN = (/** @type {number} */ v) => v ? String(v) : 'OWN', OFF = (/** @type {number} */ v) => v ? String(v) : 'OFF';
// (the chip's wheel of twelve, in its order: Vse88.cpp wheel)
const HUES = ['OWN', 'RED', 'PINK', 'MAGENTA', 'VIOLET', 'BLUE', 'SKY', 'TEAL', 'JADE', 'GREEN', 'LIME', 'YELLOW', 'ORANGE'];
vid.PALETTES = window.S88Pix.PALETTES;
vid.KNOBS = {
  BARS: [
    { label: S88L10n.t('ui-video-count-label'), max: 8, fmt: OWN, lo: 2, hi: 8, tip: S88L10n.t('ui-video-how-many-bars-own-is-five-tip') },
    { label: S88L10n.t('ui-video-width-label'), max: 255, lo: 20, hi: 140, tip: S88L10n.t('ui-video-how-thick-each-bar-is-own-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-bounce-label'), max: 255, lo: 60, hi: 255, tip: S88L10n.t('ui-video-how-far-the-bars-swing-1-tip'), fmt: v => v ? Math.round((v - 1) * 100 / 254) + '%' : 'OWN' },
    { label: S88L10n.t('ui-video-angle-label'), max: 255, lo: 90, hi: 166, tip: S88L10n.t('ui-video-the-bars-tilted-128-is-flat-tip'), fmt: v => !v || v === 128 ? 'FLAT' : (v > 128 ? '+' : '') + (v - 128) },
    { label: S88L10n.t('ui-video-mode-label'), opts: ['COPPER', 'TEST CARD', 'SIDEWAYS'], tip: S88L10n.t('ui-video-copper-bars-the-colour-bars-of-tip') },
    { label: S88L10n.t('ui-video-tone-label'), opts: ['OFF', 'ON'], tip: S88L10n.t('ui-video-test-card-s-tone-1-k-tip') }],
  PLASMA: [
    { label: S88L10n.t('ui-video-waves-label'), max: 4, fmt: OWN, lo: 1, hi: 4, tip: S88L10n.t('ui-video-how-many-waves-are-summed-fewer-tip') },
    { label: S88L10n.t('ui-video-scale-label'), max: 255, lo: 24, hi: 160, tip: S88L10n.t('ui-video-how-big-the-blobs-are-64-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-swirl-label'), max: 255, lo: 0, hi: 200, tip: S88L10n.t('ui-video-the-field-bent-round-by-more-tip'), fmt: OFF },
    { label: S88L10n.t('ui-video-palette-label'), opts: vid.PALETTES, tip: S88L10n.t('ui-video-its-colours-the-seed-s-own-tip') },
    { label: S88L10n.t('ui-video-lava-label'), opts: ['OFF', 'ON'], tip: S88L10n.t('ui-video-slow-blobs-with-a-bright-rim-tip') }],
  TUNNEL: [
    { label: S88L10n.t('ui-video-twist-label'), max: 9, lo: 1, hi: 6, tip: S88L10n.t('ui-video-how-the-walls-turn-as-they-tip'), fmt: v => v ? String(v - 1) : 'OWN' },
    { label: S88L10n.t('ui-video-texture-label'), opts: ['CHECKS', 'RINGS', 'STRIPES', 'BRICKS', 'DOTS'], tip: S88L10n.t('ui-video-what-the-tunnel-s-walls-are-tip') },
    { label: S88L10n.t('ui-video-hole-label'), max: 60, lo: 2, hi: 40, tip: S88L10n.t('ui-video-the-dark-hole-at-the-end-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-shape-label'), opts: ['ROUND', 'SQUARE', 'DIAMOND', 'FLOWER'], tip: S88L10n.t('ui-video-the-tunnel-s-cross-section-tip') },
    { label: S88L10n.t('ui-video-palette-label'), opts: vid.PALETTES, tip: S88L10n.t('ui-video-its-colours-the-seed-s-own-tip') }],
  STARS: [
    { label: S88L10n.t('ui-video-count-label'), max: 255, lo: 20, hi: 255, tip: S88L10n.t('ui-video-how-many-stars-four-to-a-tip'), fmt: v => v ? String(v * 4) : 'OWN' },
    { label: S88L10n.t('ui-video-depth-speed-label'), max: 255, lo: 16, hi: 200, tip: S88L10n.t('ui-video-how-fast-you-fly-through-them-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-warp-label'), max: 255, lo: 0, hi: 255, tip: S88L10n.t('ui-video-each-star-a-streak-as-a-tip'), fmt: OFF },
    { label: S88L10n.t('ui-video-colours-label'), opts: ['WHITE', 'WARM', 'COOL', 'RAINBOW'], tip: S88L10n.t('ui-video-what-colour-the-stars-are-tip') },
    { label: S88L10n.t('ui-video-size-label'), max: 4, lo: 1, hi: 4, tip: S88L10n.t('ui-video-how-big-the-nearest-stars-grow-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-jump-label'), max: 255, lo: 0, hi: 255, tip: S88L10n.t('ui-video-each-note-a-jump-to-hyperspace-tip'), fmt: OFF }],
  NOISE: [
    { label: S88L10n.t('ui-video-grain-label'), max: 8, lo: 1, hi: 6, tip: S88L10n.t('ui-video-the-snow-s-grain-in-pixels-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-colour-label'), opts: ['GREY', 'COLOUR', 'GREEN', 'AMBER'], tip: S88L10n.t('ui-video-the-snow-s-colour-tip') },
    { label: S88L10n.t('ui-video-roll-label'), max: 255, lo: 0, hi: 120, tip: S88L10n.t('ui-video-a-bright-bar-rolling-down-as-tip'), fmt: OFF },
    { label: S88L10n.t('ui-video-tracking-label'), max: 255, lo: 0, hi: 160, tip: S88L10n.t('ui-video-the-lines-near-the-bottom-torn-tip'), fmt: OFF },
    { label: S88L10n.t('ui-video-blue-label'), max: 255, lo: 0, hi: 255, tip: S88L10n.t('ui-video-the-vcr-s-blue-screen-all-tip'), fmt: OFF }],
  CUBE: [
    { label: S88L10n.t('ui-video-shape-label'), opts: ['CUBE', 'PYRAMID', 'DIAMOND', 'PRISM'], tip: S88L10n.t('ui-video-what-turns-tip') },
    { label: S88L10n.t('ui-video-spin-a-label'), max: 255, lo: 60, hi: 220, tip: S88L10n.t('ui-video-its-spin-about-the-upright-128-tip'), fmt: v => !v ? 'OWN' : v === 128 ? 'STILL' : (v > 128 ? '+' : '') + (v - 128) },
    { label: S88L10n.t('ui-video-spin-b-label'), max: 255, lo: 60, hi: 220, tip: S88L10n.t('ui-video-its-spin-about-the-level-128-tip'), fmt: v => !v ? 'OWN' : v === 128 ? 'STILL' : (v > 128 ? '+' : '') + (v - 128) },
    { label: S88L10n.t('ui-video-size-label'), max: 255, lo: 40, hi: 255, tip: S88L10n.t('ui-video-how-big-it-is-own-follows-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-line-label'), max: 4, lo: 1, hi: 4, tip: S88L10n.t('ui-video-how-thick-its-edges-are-in-tip'), fmt: OWN }],
  // (43.16) the rest of them
  CYCLE: [
    { label: S88L10n.t('ui-video-rings-label'), max: 16, lo: 1, hi: 10, tip: S88L10n.t('ui-video-how-many-times-the-colours-go-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-shape-label'), opts: ['RINGS', 'SPIRAL', 'DIAMOND', 'SQUARE', 'WAVES', 'PLASMA'], tip: S88L10n.t('ui-video-the-shape-the-colours-run-in-tip') },
    { label: S88L10n.t('ui-video-palette-label'), opts: vid.PALETTES, tip: S88L10n.t('ui-video-its-colours-the-seed-s-own-tip') },
    { label: S88L10n.t('ui-video-drift-label'), max: 255, lo: 0, hi: 255, tip: S88L10n.t('ui-video-the-centre-wandering-about-the-screen-tip'), fmt: OFF },
    { label: S88L10n.t('ui-video-bands-label'), max: 32, lo: 2, hi: 16, tip: S88L10n.t('ui-video-the-colours-in-hard-steps-this-tip'), fmt: OFF }],
  WORDS: [
    { label: S88L10n.t('ui-video-motion-label'), opts: ['BOB', 'STILL', 'ROLL UP', 'CRAWL LEFT', 'ZOOM', 'SHAKE'], tip: S88L10n.t('ui-video-how-the-words-move-tip') },
    { label: S88L10n.t('ui-video-size-label'), max: 240, lo: 40, hi: 200, tip: S88L10n.t('ui-video-how-big-the-letters-are-own-tip'), fmt: v => v ? String(v >> 1) : 'OWN' },
    { label: S88L10n.t('ui-video-type-label'), max: 255, lo: 20, hi: 160, tip: S88L10n.t('ui-video-the-letters-typed-in-one-at-tip'), fmt: OFF },
    { label: S88L10n.t('ui-video-colour-label'), opts: HUES, tip: S88L10n.t('ui-video-their-colour-own-follows-the-note-tip') },
    { label: S88L10n.t('ui-video-place-label'), opts: ['MIDDLE', 'TOP', 'BOTTOM'], tip: S88L10n.t('ui-video-where-on-the-screen-the-words-tip') },
    { label: S88L10n.t('ui-video-entrance-label'), opts: ['CUT', 'POP', 'SLIDE', 'DROP', 'SPIN'], tip: S88L10n.t('ui-video-how-each-new-word-comes-in-tip') }],
  CLIP: [
    { label: S88L10n.t('ui-video-mirror-label'), opts: ['OFF', 'SIDES', 'UPSIDE', 'FOUR'], tip: S88L10n.t('ui-video-half-the-frame-reflected-into-the-tip') },
    { label: S88L10n.t('ui-video-tint-label'), opts: ['OWN', 'SEPIA', 'MONO', 'GREEN', 'BLUE', 'AMBER'], tip: S88L10n.t('ui-video-the-film-in-one-colour-tip') },
    { label: S88L10n.t('ui-video-negative-label'), opts: ['OFF', 'ON'], tip: S88L10n.t('ui-video-the-colours-turned-over-black-stays-tip') },
    { label: S88L10n.t('ui-video-dust-label'), max: 255, lo: 0, hi: 200, tip: S88L10n.t('ui-video-old-film-s-dust-and-scratches-tip'), fmt: OFF },
    { label: S88L10n.t('ui-video-weave-label'), max: 255, lo: 0, hi: 160, tip: S88L10n.t('ui-video-the-frame-jumping-in-the-projector-tip'), fmt: OFF },
    { label: S88L10n.t('ui-video-direction-label'), opts: ['FORWARD', 'REVERSE'], tip: S88L10n.t('ui-video-the-film-run-forwards-or-backwards-tip') },
    { label: S88L10n.t('ui-video-scratch-label'), max: 255, lo: 0, hi: 255, tip: S88L10n.t('ui-video-each-note-rocks-the-film-back-tip'), fmt: OFF },
    { label: S88L10n.t('ui-video-step-label'), opts: ['TIME', 'NOTES', 'PITCH'], keep: 1, tip: S88L10n.t('ui-video-what-moves-the-film-time-a-tip') }],
  GRID: [
    { label: S88L10n.t('ui-video-rows-label'), max: 16, lo: 4, hi: 16, tip: S88L10n.t('ui-video-the-floor-s-lines-across-own-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-columns-label'), max: 24, lo: 5, hi: 24, tip: S88L10n.t('ui-video-the-floor-s-lines-to-the-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-sun-label'), opts: ['OWN', 'ON', 'OFF'], tip: S88L10n.t('ui-video-the-striped-sun-on-the-horizon-tip') },
    { label: S88L10n.t('ui-video-horizon-label'), max: 190, lo: 40, hi: 150, tip: S88L10n.t('ui-video-how-high-the-horizon-is-tip'), fmt: v => v ? Math.round(v * 100 / 256) + '%' : 'OWN' },
    { label: S88L10n.t('ui-video-colour-label'), opts: HUES, tip: S88L10n.t('ui-video-its-colour-own-follows-the-note-tip') }],
  SWOOP: [
    { label: S88L10n.t('ui-video-ribbons-label'), max: 3, lo: 1, hi: 3, tip: S88L10n.t('ui-video-how-many-ribbons-own-is-three-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-height-label'), max: 255, lo: 40, hi: 255, tip: S88L10n.t('ui-video-how-far-they-swing-up-and-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-waves-label'), max: 6, lo: 1, hi: 5, tip: S88L10n.t('ui-video-how-many-waves-across-the-screen-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-thickness-label'), max: 40, lo: 4, hi: 30, tip: S88L10n.t('ui-video-how-thick-each-ribbon-is-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-colour-label'), opts: HUES, tip: S88L10n.t('ui-video-its-colour-own-follows-the-note-tip') }],
  GLOBE: [
    { label: S88L10n.t('ui-video-size-label'), max: 255, lo: 80, hi: 255, tip: S88L10n.t('ui-video-how-big-the-globe-is-own-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-tilt-label'), max: 255, lo: 80, hi: 200, tip: S88L10n.t('ui-video-how-far-it-leans-toward-you-tip'), fmt: v => !v ? 'OWN' : (v > 128 ? '+' : '') + (v - 128) },
    { label: S88L10n.t('ui-video-lines-label'), max: 255, lo: 0, hi: 255, tip: S88L10n.t('ui-video-how-close-its-lines-are-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-glow-label'), max: 255, lo: 40, hi: 255, tip: S88L10n.t('ui-video-how-much-its-lines-glow-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-colour-label'), opts: HUES, tip: S88L10n.t('ui-video-its-colour-own-follows-the-note-tip') }],
  FLARE: [
    { label: S88L10n.t('ui-video-rays-label'), max: 16, lo: 3, hi: 14, tip: S88L10n.t('ui-video-how-many-rays-own-follows-the-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-streak-label'), max: 255, lo: 1, hi: 200, tip: S88L10n.t('ui-video-the-long-streak-across-1-is-tip'), fmt: v => v ? String(v - 1) : 'OWN' },
    { label: S88L10n.t('ui-video-ghosts-label'), opts: ['OWN', 'ON', 'OFF'], tip: S88L10n.t('ui-video-the-rings-strung-back-through-the-tip') },
    { label: S88L10n.t('ui-video-path-label'), max: 255, lo: 20, hi: 255, tip: S88L10n.t('ui-video-how-far-the-light-wanders-128-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-colour-label'), opts: HUES, tip: S88L10n.t('ui-video-its-colour-own-follows-the-note-tip') }],
  LASER: [
    { label: S88L10n.t('ui-video-beams-label'), max: 16, lo: 3, hi: 16, tip: S88L10n.t('ui-video-how-many-beams-own-follows-the-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-sweep-label'), max: 255, lo: 20, hi: 255, tip: S88L10n.t('ui-video-how-far-the-beams-sweep-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-second-fan-label'), opts: ['OWN', 'ON', 'OFF'], tip: S88L10n.t('ui-video-more-beams-from-the-left-across-tip') },
    { label: S88L10n.t('ui-video-glow-label'), max: 255, lo: 60, hi: 255, tip: S88L10n.t('ui-video-how-much-the-beams-glow-tip'), fmt: OWN },
    { label: S88L10n.t('ui-video-colour-label'), opts: HUES, tip: S88L10n.t('ui-video-its-colour-own-follows-the-note-tip') }],
};
// each source's presets: a name and its settings (k), and its speed
vid.PRESETS = {
  BARS: [['COPPER', [0, 0, 0, 0, 0], 64], ['SLOW TILT', [3, 120, 200, 150, 0], 24], ['DISCO', [8, 30, 255, 0, 2], 120]],
  PLASMA: [['OWN', [0, 0, 0, 0, 0], 64], ['ACID', [4, 120, 120, 3, 0], 110], ['MIAMI', [3, 64, 30, 7, 0], 64]],
  TUNNEL: [['OWN', [0, 0, 0, 0, 0], 64], ['BRICK PIPE', [3, 3, 10, 0, 8], 80], ['SQUARE WARP', [5, 2, 4, 1, 3], 140]],
  STARS: [['OWN', [0, 0, 0, 0, 0], 64], ['HYPERSPACE', [200, 200, 60, 2, 2, 255], 120], ['DISCO', [120, 80, 60, 3, 3], 90]],
  NOISE: [['OWN', [0, 0, 0, 0, 0], 64], ['NO SIGNAL', [0, 0, 0, 0, 255], 64], ['NIGHT SCOPE', [1, 2, 0, 0, 0], 90]],
  CUBE: [['OWN', [0, 0, 0, 0, 0], 64], ['PYRAMID', [1, 150, 128, 160, 3], 64], ['SPINNER', [3, 250, 140, 200, 4], 100]],
  CYCLE: [['OWN', [0, 0, 0, 0, 0], 64], ['DISCO FLOOR', [3, 3, 6, 0, 6], 60], ['OIL', [2, 4, 7, 160, 0], 30]],
  WORDS: [['POP', [1, 0, 0, 0, 0, 1], 64], ['CREDITS', [2, 70, 0, 0, 0], 40], ['TELETYPE', [1, 80, 60, 9, 0], 64], ['LOWER THIRD', [1, 70, 0, 0, 2], 64],
    ['NEWS', [1, 92, 0, 6, 0, 2], 64, {font:'NEWS',look:'SOLID'}],
    ['SPORTS', [1, 106, 0, 12, 0, 1], 64, {font:'SPORT',look:'CHROME'}],
    ['IDENT', [1, 100, 0, 5, 0, 4], 48, {font:'TECHNO',look:'CHROME'}],
    ['LATE SHOW', [1, 82, 0, 2, 0, 0], 32, {font:'SCRIPT',look:'SOLID'}]],
  CLIP: [['OWN', [0, 0, 0, 0, 0], 64], ['OLD REEL', [0, 1, 0, 140, 90], 64], ['KALEIDOSCOPE', [3, 0, 0, 0, 0], 64], ['SCRATCHER', [0, 0, 0, 40, 0, 0, 255], 64]],
  GRID: [['OWN', [0, 0, 0, 0, 0], 64], ['NIGHT FLOOR', [16, 24, 2, 70, 4], 60], ['CYBER', [6, 8, 2, 140, 7], 120]],
  SWOOP: [['OWN', [0, 0, 0, 0, 0], 64], ['RIBBON', [1, 200, 2, 24, 12], 50], ['CALM', [2, 40, 1, 14, 7], 24]],
  GLOBE: [['OWN', [0, 0, 0, 0, 0], 64], ['TINY', [90, 128, 40, 255, 6], 90], ['DENSE', [200, 100, 255, 80, 8], 50]],
  FLARE: [['OWN', [0, 0, 0, 0, 0], 64], ['STAR', [4, 1, 2, 30, 6], 40], ['SWEEP', [12, 200, 1, 255, 4], 100]],
  LASER: [['OWN', [0, 0, 0, 0, 0], 64], ['TRIO', [3, 60, 2, 200, 1], 50], ['NIGHTCLUB', [8, 255, 1, 180, 3], 130]],
};
// A backdrop may also occupy one numbered layer preset. New scenes
// without a preset number stay in Scenes and Script.
for (const p of A.splBackdrops) {
  if (p.preset!=null) vid.PRESETS[p.gen].splice(p.preset,0,[p.name,p.knobs,p.speed]);
}
// the source page's settings of a channel: its generator's; a USER source's eight, named as its design names them (43.20)
// A generator and its pixel effect read the same eight physical settings.
// Preserve native ranges and choices when a pixel effect shares their knobs.
vid.knobList = (s, i) => {
  const c = vid.chan(s, i), base = c.gen === 'USER' ? [] : vid.KNOBS[c.gen] || [];
  if (c.gen !== 'USER' && !(c.fx != null && c.fx >= 0)) return base;
  /** @type {(VidKnob & { unused?: number })[]} */
  const list = base.slice();
  for (const index of [c.gen === 'USER' ? c.prog : -1, c.fx]) {
    if (index == null || index < 0) continue;
    const p = s?.micro?.[index];
    if (!p?.px || p.error) continue;
    for (const q of p.px) {
      const j = (q[4] || 0) - 8;
      if (q[0] !== 1 || j < 0 || j >= 8) continue;
      const control = p.graph?.controls?.[j];
      const label = control?.label || p.knobs?.[j] || S88L10n.t('ui-video-k-value-label', { value: String((j + 1)) });
      const prior = list[j];
      if (prior && !prior.unused) {
        if (!prior.tip.includes(p.name)) list[j] = { ...prior, tip: S88L10n.t('ui-video-tip-also-controls-label-in-name-tip', { tip: String(prior.tip), label: String(label), name: String(p.name) }) };
      } else list[j] = { label, control, max: 255, tip: control?.tip || S88L10n.t('ui-video-label-in-name-0-to-255-tip', { label: String(label), name: String(p.name) }) };
    }
  }
  if (list.length === base.length && list.every((v,j) => v === base[j])) return base;
  return Array.from({ length: 8 }, (_, j) => list[j] || { label: '', max: 255, tip: '', unused: 1 });
};
vid.knobs = (s, i) => { const k = (vid.chan(s, i).k || []).slice(0, 8); while (k.length < 8) k.push(0); return k.map(v => v | 0); };
vid.knobOps = (s, i, j, v) => { const k = vid.knobs(s, i); k[j] = Math.max(0, Math.min(255, v | 0)); return vid.ops(s, i, 'k', k); };
// a preset: its settings and its speed, in one step
vid.presetOps = (s, i, n) => {
  const channel=vid.chan(s,i), preset=vid.PRESETS[channel.gen]?.[n];
  if (!preset) return [];
  const [,values,speed,letters]=preset;
  const k=Array.from({length:8},(_,j)=>values[j] || 0);
  const ops=vid.then(s,vid.ops(s,i,'k',k),t=>vid.ops(t,i,'speed',speed));
  if (!letters) return ops;
  const face=vid.then(s,ops,t=>vid.ops(t,i,'font',letters.font));
  return vid.then(s,face,t=>vid.ops(t,i,'look',letters.look));
};
// RANDOM, in taste: each setting its own about a third of the time, else within its lo..hi; a new seed. A setting
// marked keep (CLIP's STEP: what moves the film, not how it looks) stays as it is
vid.randomOps = (s, i, r) => {
  const g = vid.chan(s, i).gen, list = vid.KNOBS[g] || [], was = vid.knobs(s, i);
  const k = list.map((d, j) => d.keep ? was[j] : r() < 0.3 ? 0 : d.opts ? Math.floor(r() * d.opts.length) : (d.lo || 0) + Math.floor(r() * ((d.hi || 0) - (d.lo || 0) + 1))).concat([0, 0, 0, 0, 0, 0, 0, 0]).slice(0, 8);
  return vid.then(s, vid.ops(s, i, 'k', k), t => vid.ops(t, i, 'seed', 1 + Math.floor(r() * 9999)));
};
// the song uses the chip: it has video, or a track plays a channel
vid.inUse = s => !!(s && (s.video || s.tracks.some(t => ((t.vid || 0) | 0) > 0)));
// ======================================================================= the screen's state: the channel whose card shows, the view
/** @type {VidUi} */
const VID_SHAPE = /** @type {any} */ (St.SHAPE).vid; // (os/core/state.js)
// (by number, as the songs and the tests keep them: SETUP was MASTER, BLOCKS was CABLE; SOURCE is the channel's page)
const viewLabels=/** @type {Record<string,string>} */ ({
  CHANNELS:'MIX',TIMELINE:'SEQUENCE',SOLID:'3D',BLOCKS:'BROADCAST PLAYLIST',SOURCE:'GENERATOR SETTINGS'
});
vid.viewLabel=key=>viewLabels[key] || key;
vid.VIEWS = ['CHANNELS', 'SETUP', 'CLIPS', 'CUES', 'WIPES', 'BLOCKS', 'SOURCE', 'LIBRARY', 'PAINT', 'MOTION', 'SOLID', 'TIMELINE']; // (TIMELINE, 2026-12-12: the cues drawn across the song's bars) // (PAINT: 43.18, os/app/paint.js)
vid.ui = () => U.vid || (U.vid = Object.assign({}, VID_SHAPE)); // (the shape the store declares, every field)
// ======================================================================= clips (43.8): quantised, run-length coded
// RGBA frames (320 x 200 x 4 bytes each) to a clip: the colours cut to 12 bits, the 255 most used a palette (index 0
// black, so a clip keys on black), every colour to the nearest; each frame (count, index) pairs, base64.
vid.clipFromRGBA = (name, frames) => {
  frames = frames.slice(0, vid.CLIP_FRAMES);
  const N = vid.CW * vid.CH, count = new Uint32Array(4096);
  const c12 = (/** @type {ArrayLike<number>} */ px, /** @type {number} */ i) => ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4);
  for (const f of frames) for (let i = 0; i < N; ++i) count[c12(f, i * 4)]++;
  const used = []; for (let c = 1; c < 4096; ++c) if (count[c]) used.push(c);
  used.sort((a, b) => count[b] - count[a] || a - b);
  const pal = [0].concat(used.slice(0, 255)); while (pal.length < 256) pal.push(0);
  const near = new Int16Array(4096).fill(-1), gun = (/** @type {number} */ c, /** @type {number} */ k) => (c >> (8 - 4 * k)) & 15;
  const nearest = (/** @type {number} */ c) => {
    if (near[c] >= 0) return near[c];
    let best = 0, bd = 1e9;
    for (let k = 0; k < 256; ++k) { if (k && !pal[k] && k > used.length) break; const p = pal[k], d = (gun(c, 0) - gun(p, 0)) ** 2 + (gun(c, 1) - gun(p, 1)) ** 2 + (gun(c, 2) - gun(p, 2)) ** 2; if (d < bd) { bd = d; best = k; if (!d) break; } }
    return (near[c] = best);
  };
  const out = [];
  for (const f of frames) {
    let run = 0, last = -1;
    for (let i = 0; i < N; ++i) {
      const k = nearest(c12(f, i * 4));
      if (k === last && run < 255) { run++; continue; }
      if (run) out.push(run, last);
      last = k; run = 1;
    }
    out.push(run, last);
  }
  return { name: String(name || 'CLIP').toUpperCase().slice(0, 24), n: frames.length, pal, data: P64.toB64(Uint8Array.from(out)) };
};
// one frame (320 x 200 indexes) as (count, index) pairs in base64, and back: PAINT's clips keep a string a frame (fd),
// so a stroke stores one frame (43.18)
vid.frameTo = px => {
  const out = new Uint8Array(px.length * 2); let o = 0, run = 0, last = -1;
  for (let i = 0; i < px.length; ++i) { const k = px[i]; if (k === last && run < 255) { run++; continue; } if (run) { out[o++] = run; out[o++] = last; } last = k; run = 1; }
  if (run) { out[o++] = run; out[o++] = last; }
  return P64.toB64(out.subarray(0, o));
};
vid.frameFrom = b64 => {
  const N = vid.CW * vid.CH, px = new Uint8Array(N); if (!b64) return px;
  const b = P64.fromB64(b64); let i = 0;
  for (let at = 0; at + 1 < b.length && i < N; at += 2) { px.fill(b[at + 1], i, Math.min(N, i + b[at])); i += b[at]; }
  return px;
};
// a clip's frames back as indexed pixels (null: not a clip). A painted clip's frames are its fd, one string a frame
vid.clipFrames = clip => {
  if (clip && clip.fd && clip.fd.length) return clip.fd.slice(0, clip.n).map(vid.frameFrom);
  if (!clip || !clip.data) return null;
  const b = P64.fromB64(clip.data), N = vid.CW * vid.CH, frames = [];
  let at = 0;
  for (let f = 0; f < clip.n; ++f) {
    const px = new Uint8Array(N); let i = 0;
    while (i < N && at + 1 < b.length) { const run = b[at], k = b[at + 1]; at += 2; px.fill(k, i, Math.min(N, i + run)); i += run; }
    frames.push(px);
  }
  return frames;
};
// TEST CARD: colour bars over a grey ramp and a checker, eight frames with a white line sweeping across (made once)
/** @type {VidClip | null} */
let card = null;
vid.testCard = () => card || (card = vid.clipFromRGBA('TEST CARD', [0, 1, 2, 3, 4, 5, 6, 7].map(f => {
  const W = vid.CW, H = vid.CH, px = new Uint8ClampedArray(W * H * 4), BARS = [[255, 255, 255], [255, 255, 0], [0, 255, 255], [0, 255, 0], [255, 0, 255], [255, 0, 0], [0, 0, 255]];
  for (let y = 0; y < H; ++y) for (let x = 0; x < W; ++x) {
    const c = y < 130 ? BARS[Math.floor(x * 7 / W)] : y < 160 ? [x * 255 / (W - 1), x * 255 / (W - 1), x * 255 / (W - 1)] : ((x >> 4) + (y >> 4)) & 1 ? [255, 255, 255] : [16, 16, 16];
    const line = Math.abs(x - (f * W / 8 + 20)) < 3, i = (y * W + x) * 4;
    px[i] = line ? 255 : c[0]; px[i + 1] = line ? 255 : c[1]; px[i + 2] = line ? 255 : c[2]; px[i + 3] = 255;
  }
  return px;
})));
vid.clipBytes = s => vid.clips(s).slice(0,vid.CLIP_SLOTS).reduce((n, c) => n + (c ? c.n * vid.CW * vid.CH : 0), 0);
// ======================================================================= the clip library (43.16): films from archive.org
// ui/clips/index.json: loops cut from the Prelinger Archives (tools/make_clips.mjs), each a video (os/video/footage.js
// reads its pictures), with where it came from (its page, the second it starts at), its title, year and licence, and a note.
// Paul's own note on one is kept here (localStorage); a clip taken into a slot carries its note and where it came from
// (its catalogue line; its page kept, never shown) into the song, where the note can be changed again. A slot's clip is 320 x 200, and as
// many frames as fit the clip memory (8, 16, 32 or 64, taken evenly so the loop keeps its length).
vid.LIB_FRAMES = [8, 16, 32, 64];
/** @type {LibClip[] | null} */
let lib = null;
/** @type {Promise<void> | null} */
let libWait = null;
const LIBKEY = 's88.vse.clipnotes';
/** @type {Record<string, Partial<LibClip>> | null} */
let libMem = null;
const libNotes = () => { if (libMem) return libMem; try { return JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(LIBKEY)) || '{}') || {}; } catch (e) { return {}; } };
vid.library = () => {
  if (!lib && !libWait) libWait = L.fetchJSON('clips/index.json').then(v => { lib = Array.isArray(v) ? v : []; });
  const own = libNotes();
  return (lib || []).map(c => { const o = Object.assign({}, c, own[c.id] || {}); o.item = String(o.item || '').toUpperCase(); return o; });
};
vid.setLibrary = list => { lib = list; libWait = null; };
vid.libraryReady = () => libWait || Promise.resolve();
vid.libEdit = (id, key, value) => {
  const f = { item: 24 }[key] || ((vid.CLIP_FIELDS.find(q => q[0] === key) || [0, 0, 200])[2]); let v = String(value == null ? '' : value).slice(0, f);
  if (key === 'name' || key === 'item') v = v.toUpperCase();
  const own = libNotes(); own[id] = Object.assign({}, own[id], { [key]: v });
  try { if (typeof localStorage === 'undefined') throw 0; localStorage.setItem(LIBKEY, JSON.stringify(own)); } catch (e) { libMem = own; }
};
// where it came from, as a film library's catalogue card says it (its page is kept with it, not shown)
vid.clipInfo = c => [c.title, c.year, c.item || c.cat ? 'CAT. ' + (c.item || c.cat) : '', c.licence].filter(Boolean).join(' · ');
// the frames that fit: what's free in the clip memory (the slot's own clip given back), as one of LIB_FRAMES
vid.libFit = (s, slot) => {
  const free = vid.CLIP_RAM - vid.clipBytes(s) + ((vid.clips(s)[slot] || { n: 0 }).n * vid.CW * vid.CH), f = Math.floor(free / (vid.CW * vid.CH));
  let n = 0; for (const k of vid.LIB_FRAMES) if (k <= f) n = k; return n;
};
// the frames a film brings into a slot: as picked (FRAMES), cut to what fits
vid.libCount = (s, slot) => { const fit = vid.libFit(s, slot), want = vid.LIB_FRAMES[((vid.ui().libN || 0) | 0) - 1]; return want ? (want <= fit ? want : 0) : fit; };
// a slot's clip's note, URL or name changed (in the song)
// a clip's card (43.16), every field Paul's to change: in the song (a slot's clip) and on the machine (a library film)
vid.CLIP_FIELDS = [['name', 'NAME', 24], ['note', 'NOTE', 200], ['title', 'TITLE', 60], ['year', 'YEAR', 12], ['cat', 'CAT. NO.', 24], ['licence', 'LICENCE', 40]];
vid.clipMetaOps = (s, slot, key, value) => {
  const c = vid.clips(s)[slot], f = vid.CLIP_FIELDS.find(q => q[0] === key); if (!c || !f) return [];
  let v = String(value == null ? '' : value).slice(0, f[2]); if (key === 'name') v = v.toUpperCase() || 'CLIP';
  return vid.clipOps(s, slot, Object.assign({}, c, { [key]: v }));
};
// ======================================================================= karaoke (43.8): the singer's lines
// The pattern the singer plays now: its notes' syllables (w: "hal-" goes on into the next, "-" carries the vowel on,
// "_" a breath) as words, in lines of at most 26 letters; each syllable where it sits in its line.
const LINE = 26;
vid.words = notes => {
  const syl = (notes || []).filter(n => n.w && n.w !== '-' && n.w !== '_').slice().sort((a, b) => a.s - b.s);
  /** @type {VidWord[]} */
  const words = [];
  /** @type {VidWord | null} */
  let word = null;
  for (const n of syl) {
    const t = /** @type {string} */ (n.w).replace(/-$/, '').toUpperCase();
    if (!word) word = { text: '', parts: [] };
    word.parts.push({ n, from: word.text.length, len: t.length }); word.text += t;
    if (!/-$/.test(/** @type {string} */ (n.w))) { words.push(word); word = null; }
  }
  if (word) words.push(word);
  return words;
};
// the word sung at step pos: the last begun (held until the next), '' before the first
vid.wordAt = (notes, pos) => { let out = ''; for (const w of vid.words(notes)) { if (w.parts[0].n.s <= pos) out = w.text; else break; } return out; };
vid.lines = notes => {
  /** @type {VidLine[]} */
  const lines = [];
  /** @type {VidLine} */
  let line = { text: '', syl: [] };
  for (const w of vid.words(notes)) {
    const sep = line.text ? 1 : 0;
    if (line.text && line.text.length + sep + w.text.length > LINE) { lines.push(line); line = { text: '', syl: [] }; }
    const at = line.text ? line.text.length + 1 : 0;
    line.text += (line.text ? ' ' : '') + w.text.slice(0, LINE);
    for (const p of w.parts) line.syl.push({ s: p.n.s, l: Math.max(0.01, +(p.n.l || 0) || 1), from: at + p.from, len: p.len });
  }
  if (line.text) lines.push(line);
  return lines;
};
// what the title shows at step pos of the pattern: line 1 (sung as far as pos), line 2, the countdown's dots
vid.title = (lines, pos) => {
  if (!lines.length) return { l1: '', l2: '', sung: 0, frac: 0, dots: 0 };
  let li = lines.findIndex(l => l.syl.some(y => y.s + y.l > pos)); // the line with a syllable still to sing or singing
  if (li < 0) li = 0;
  const line = lines[li], first = line.syl[0];
  let sung = 0, frac = 0;
  for (const y of line.syl) {
    if (pos >= y.s + y.l) { sung = y.from + y.len; frac = 0; continue; }
    if (pos >= y.s) { const q = (pos - y.s) / y.l * y.len; sung = y.from + Math.floor(q); frac = Math.floor((q % 1) * 256); }
    break;
  }
  // the countdown: the line not begun, its first syllable a beat or more away (four steps a beat), at most four
  const gap = first.s - pos, dots = gap > 0 && gap <= 16 && sung === 0 ? Math.ceil(gap / 4) : 0;
  return { l1: line.text, l2: lines.length > 1 ? lines[(li + 1) % lines.length].text : '', sung, frac, dots };
};
const clipKey = (/** @type {Song} */ s) => vid.clips(s).map(c => c ? c.name + ':' + c.n + ':' + (c.fd ? c.fd.map(f => f.length + f.slice(-8)).join(',') : '') + ':' + c.data.length + ':' + c.data.slice(-16) : '').join('|');
// ======================================================================= the cues (43.8, the video lane)
// Where each channel is at step pos (16 a bar) of the song: its last cue's, or, before its first, out if that brings
// it in. Without cues a channel is in. {wipe: -1 | 0..31, pos: 0..256}
const cueAt = (/** @type {Song} */ s, /** @type {number} */ ch, /** @type {number} */ pos) => {
  /** @type {VidCue | null} */
  let cur = null; for (const c of vid.cues(s)) if (c.ch === ch && c.do !== 'WORDS' && c.bar * 16 <= pos) cur = c; return cur; };
// A picture belongs to an entrance. Keep it through the outgoing wipe.
// Looking back from song time also works after a backwards seek.
// A join extends the earlier scene under the entrance, up to the next edit.
// A words cue leaves both clocks alone. An exit or a gap breaks the pair.
vid.joinLimit = (s,q) => {
  if (!/IN$/.test(q.do) || !q.bar) return 0;
  const before=cueAt(s,q.ch,q.bar*16-1);
  if (!before || !/IN$/.test(before.do)) return 0;
  const next=vid.cues(s).find(c=>c.ch===q.ch && c.do!=='WORDS' && c.bar>q.bar);
  return next ? Math.min(64,(next.bar-q.bar)*4) : 64;
};
vid.overlapAt = (s,ch,pos) => {
  const q=cueAt(s,ch,pos);
  if (!q?.join) return null;
  const dt=pos-q.bar*16;
  if (dt>=q.beats*4) return null;
  const span=Math.min(q.beats,vid.joinLimit(s,q))*4;
  if (dt>=span) return null;
  const old=vid.pictureAt(s,ch,q.bar*16-1);
  if (old.elapsed!=null) old.elapsed+=dt+1;
  return {old,mode:q.do==='WIPE IN'?2:1,pos:Math.round(dt*256/span)};
};
// The chip retains a picture after it cuts away. Editors need the entrance
// still on screen. -1 is the layer default, null is a gap.
vid.entranceAt=(s,ch,pos)=>{
  const cues=vid.cues(s);
  let entrance=/** @type {number|null} */ (-1), first=true;
  for (let k=0;k<cues.length;k++) {
    const q=cues[k];
    if (q.ch!==ch || q.do==='WORDS') continue;
    const start=q.bar*16, incoming=/IN$/.test(q.do);
    if (start>pos) return first && incoming ? null : entrance;
    first=false;
    if (incoming) entrance=k;
    else if (q.do==='CUT OUT' || pos>=start+(q.beats||4)*4) entrance=null;
  }
  return entrance;
};
vid.pictureAt = (s,ch,pos) => {
  const channel=vid.chan(s,ch), cues=vid.cues(s);
  for (let i=cues.length-1;i>=0;i--) {
    const q=cues[i];
    if (q.ch!==ch || q.bar*16>pos || !/IN$/.test(q.do)) continue;
    const saved=vid.of(s).generators?.[q.generator??-1];
    if (saved) {
      const {variation,...picture}=saved;
      Object.assign(channel,picture);
    } else if (q.slot!=null && q.slot>=0) {
      const k=vid.knobs(s,ch);
      k[5]=k[6]=k[7]=0;
      Object.assign(channel,{gen:'CLIP',clip:q.slot,speed:64,loopA:0,loopB:0,ping:0,k});
    }
    const variation=(saved || channel.gen==='CLIP') && vid.clipSettings(s,q);
    return variation && !variation.bypass ? {...channel,variation,elapsed:pos-q.bar*16} : channel;
  }
  const variation=channel.gen==='CLIP' && vid.variation(s,channel.clip);
  return variation && !variation.bypass ? {...channel,variation,elapsed:pos} : channel;
};
// Visible intervals in bars, including the outgoing wipe up to the next cut.
vid.spans = (s, ch, end) => {
  const mine = vid.cues(s).filter(q => q.ch === ch && q.do !== 'WORDS'), out = /** @type {[number, number][]} */ ([]);
  if (!mine.length) return [[0, end]];
  let on = !/IN$/.test(mine[0].do), from = 0;
  for (const q of mine) {
    if (/IN$/.test(q.do)) {
      if (on && from<q.bar) out.push([from,q.bar]);
      const prev=out.at(-1);
      if (prev && prev[1]>q.bar) prev[1]=q.bar;
      on=true; from=q.bar;
    } else if (on) {
      const to=q.bar+(q.do==='WIPE OUT' ? (q.beats || 4)/4 : 0);
      if (to>from) out.push([from,to]);
      on=false;
    }
  }
  if (on) out.push([from, end]);
  return out;
};
vid.cueState = (s, ch, pos) => {
  const mine = vid.cues(s).filter(c => c.ch === ch && c.do !== 'WORDS');
  if (!mine.length) return { wipe: -1, pos: 256 };
  const cur = cueAt(s, ch, pos);
  if (!cur) return /IN$/.test(mine[0].do) ? { wipe: 0, pos: 0 } : { wipe: -1, pos: 256 };
  const p = Math.max(0, Math.min(1, (pos - cur.bar * 16) / (cur.beats * 4)));
  if (cur.do === 'CUT IN') return { wipe: -1, pos: 256 };
  if (cur.do === 'CUT OUT') return { wipe: 0, pos: 0 };
  if (cur.do === 'WIPE IN') return { wipe: cur.wipe | 0, pos: Math.round(p * 256) };
  return { wipe: cur.wipe | 0, pos: Math.round((1 - p) * 256) };
};
// A wipe's edge (43.10 on the screen): the cue's SOFT, BORDER (in one of eight colours) and REVERSE, while it runs
vid.BCOLS = ['WHITE', 'BLACK', 'GOLD', 'RED', 'CYAN', 'MAGENTA', 'GREEN', 'BLUE'];
vid.BCOL12 = [0xFFF, 0x000, 0xFC0, 0xF22, 0x0EF, 0xF0E, 0x2F4, 0x24F];
vid.wipeEdge = c => ({soft:c.soft|0, border:c.border|0, bcol:vid.BCOL12[c.bcol|0] ?? 0xFFF, rev:c.rev|0});
vid.cueEdge = (s, ch, pos) => {
  const c = cueAt(s, ch, pos);
  return c && /^WIPE/.test(c.do) ? vid.wipeEdge(c) : { soft: 0, border: 0, bcol: 0xFFF, rev: 0 };
};
// ======================================================================= each tick: the song's values into the chip
const playing = () => !!(M.status && M.status.transport && M.status.transport.playing) || !!(M.transport && M.transport.playing);
// (section 69: the picture where the sound is, the PDC's delay behind the transport)
const posNow = () => {
  // Export follows the planned frame. Device latency only affects live playback.
  if (vid.exportStep!=null) return vid.exportStep;
  const pos=M.status?.transport?.posSteps ?? M.transport?.posSteps ?? 0;
  const late=M.lateSteps?.() || 0;
  return late>0 && pos>0 ? Math.max(0,pos-late) : pos;
};
vid.playing = playing;
vid.pos = posNow;
// The ruler inspects the song clock without moving the audio transport or Blocks.
vid.timelineVisible = () => {
  return vid.VIEWS[vid.ui().view]==='TIMELINE';
};
vid.previewStep = () => {
  const ui = U.vid;
  if (vid.exportStep!=null || !ui || U.page !== 'vid' || !vid.timelineVisible() || vid.override || playing()) return;
  const loop=vid.loopPreview?.();
  return loop && (!loop.scene || loop.sampling) ? loop.start+loop.at*loop.step : vid.ui().scrub;
};
// PULSE now (0..64): a swell on each pulse, up in a fifth of it and down over the rest, eased; the pulses spread to
// keep under PULSE_HZ (at 200 BPM a beat's pulse is every two beats). sec: the song's seconds a beat
vid.pulseAt = (m, pos, bpm) => {
  let beats = PULSE_BEATS[m.pulse | 0] || 0; if (!beats) return 0;
  const secBeat = 60 / Math.max(20, bpm || 120);
  while (beats * secBeat < 1 / vid.PULSE_HZ) beats *= 2;
  const ph = ((pos / 4) % beats) / beats, a = ph < 0.2 ? ph / 0.2 : 1 - (ph - 0.2) / 0.8, e = a * a * (3 - 2 * a);
  return Math.round(Math.min(vid.PULSE_MAX, Math.max(0, m.depth == null ? 32 : m.depth | 0)) * e);
};
vid.TRY_MS = 1200;
// BLOCKS (43.15): while it is on the air the chip shows its video, not the song's (the song's video is left as it is)
vid.override = null;
// the karaoke title: the singer's pattern, where it is in it
vid.titleNow = null;
// SING ALONG (43.21): the microphone on (the host's: Host.mic), the score begun; off, the microphone closed. The
// machine's, not the song's. Each tick of the chip while the song plays takes a moment of it (vid.singTake).
let singOn = false;
vid.singing = () => singOn;
vid.sing = on => {
  const KA = A.kara;
  if (!on) { singOn = false; return Promise.resolve(window.S88Host.mic(false)).then(() => false); }
  return Promise.resolve(window.S88Host.mic(true)).then((/** @type {boolean} */ ok) => { singOn = !!ok; if (ok) KA.begin(); else window.S88Host.say(S88L10n.t('ui-video-no-microphone-to-sing-into-notice')); return singOn; });
};
// a moment of singing: what the microphone hears now against the note under now of the bars (vid.pitchBars)
vid.singBars = [];
vid.singTake = (bars, ms) => {
  const KA = A.kara; vid.singBars = bars || [];
  if (!singOn) return;
  const w = window.S88Host.micRead(), d = w ? KA.detect(w.buf, w.rate) : null;
  KA.take(ms, KA.target(bars), d ? KA.midi(d.hz) : null);
};
// the live line's points on a picture W by H at clock ms (none unless singing with bars to sing to)
vid.singLine = (ms, bpm) => singOn && A.kara.st ? A.kara.line(vid.singBars, A.kara.st.trail, ms, bpm, vid.W, vid.H) : [];
// The singer's notes near now as pitch bars (43.11): from half a bar back to a bar and a half on, the pattern's loop
// wrapped round, each {start, len} in 1/16 steps from now, and its pitch
vid.pitchBars = (notes, pos, cyc) => {
  const out = [];
  for (const n of notes || []) for (const k of [-1, 0, 1]) {
    const st = Math.round(((n.s | 0) + k * cyc - pos) * 16), ln = Math.max(1, Math.round((+(n.l || 0) || 1) * 16));
    if (st + ln > -8 * 16 && st < 24 * 16 && out.length < 64) out.push({ start: st, len: ln, note: n.n | 0 });
  }
  return out.sort((a, b) => a.start - b.start);
};
// the pattern track t plays now and the step it is at in it (its notes past its length wrapped as the song plays them)
const patNow = (/** @type {Song} */ s, /** @type {number} */ t) => {
  const tr = s.tracks[t], st = /** @type {Partial<EngineStatus>} */ (M.status || {}), pat = tr && tr.patterns[Math.max(0, (st.cur || [])[t] | 0)];
  if (!pat) return null;
  const len = Math.max(1, pat.len | 0), cyc = Math.max(len, ...(pat.notes || []).map(n => (n.s | 0) + 1));
  return { pat, cyc, pos: (((st.playPass || [])[t] | 0) * len + ((st.playStep || [])[t] | 0)) % cyc };
};
// a track with words (43.36): a syllable on a note of any of its patterns (kept by the track: a song's tracks are
// only made new when they change)
/** @type {WeakMap<Track, boolean>} */
const worded = new WeakMap();
const sung = (/** @type {Note} */ n) => !!n.w && n.w !== '-' && n.w !== '_';
vid.hasWords = tr => {
  if (!tr) return false;
  let w = worded.get(tr);
  if (w == null) { w = (tr.patterns || []).some(p => (p.notes || []).some(sung)); worded.set(tr, w); }
  return w;
};
// the track whose words a WORDS channel shows (-1 none), picked with no setting: the track sent to it, if that one has
// words; else the one singing now; else the first whose pattern now has words (playing); else the first with words
vid.wordsTrack = (s, i, play) => {
  const tr = s.tracks, sent = vid.fromOf(s, i);
  if (sent >= 0 && vid.hasWords(tr[sent])) return sent;
  const sp = /** @type {{ t?: number, word?: string }} */ (M.speechNow || {});
  if (play && sp.word && sp.t != null && vid.hasWords(tr[sp.t | 0])) return sp.t | 0;
  if (play) for (let t = 0; t < tr.length; ++t) { const q = vid.hasWords(tr[t]) ? patNow(s, t) : null; if (q && (q.pat.notes || []).some(sung)) return t; }
  return tr.findIndex(t => vid.hasWords(t));
};
// the track a WORDS channel's words come from while stopped: the track sent to it (if it has words), else the picked
// track (U.track) if it has words, else the first with words (-1 none)
const stoppedTrack = (/** @type {Song} */ s, /** @type {number} */ i) => { const tr = s.tracks, sent = vid.fromOf(s, i);
  return sent >= 0 && vid.hasWords(tr[sent]) ? sent : vid.hasWords(tr[U.track]) ? U.track : tr.findIndex(x => vid.hasWords(x)); };
// the WORDS field's hint, empty: where the words come from (the track's name), or that none sings
vid.wordsHint = (s, i) => { const tr = s.tracks[stoppedTrack(s, i)]; return tr ? 'FROM ' + String(tr.name || '').toUpperCase() : S88L10n.t('ui-video-no-words-yet-reason'); };
// a WORDS channel's line while stopped: the first line of that track's words, from its pattern on show, else its first
// pattern with words
vid.firstLine = (s, i) => {
  const tr = s.tracks, t = stoppedTrack(s, i);
  if (t < 0) return '';
  const pats = tr[t].patterns || [], cur = pats[(tr[t].cur || 0) | 0], p = cur && (cur.notes || []).some(sung) ? cur : pats.find(q => (q.notes || []).some(sung));
  const l = p ? vid.lines(p.notes || []) : [];
  return l.length ? l[0].text : '';
};
// what a WORDS channel says: its own text (typed words come first); with none, the word sung now by the track with
// words (vid.wordsTrack: playing; the track's words, 43.4). While the song plays, its WORDS cue's text comes first
// (text on a cue: titles that change bar by bar). Stopped, the first line of the picked track's words (vid.firstLine)
vid.textOf = (s, i, play, pos, c=vid.chan(s,i)) => {
  const cued = play && c.gen === 'WORDS' ? vid.cueText(s, i, pos == null ? posNow() : pos) : '';
  if (cued) return cued.slice(0, 49);
  if (c.text || c.gen !== 'WORDS') return c.text || '';
  if (!play) return vid.firstLine(s, i);
  const t = vid.wordsTrack(s, i, play), q = t >= 0 ? patNow(s, t) : null;
  return q ? vid.wordAt(q.pat.notes, q.pos + 0.5).slice(0, 24) : '';
};
const rendered = new Map(), pending = new Set();
// the chord track's move at step pos: semitones, -5..6 (0 with no chords)
vid.chordShift = (s, pos) => {
  const ch = A.chords ? A.chords() : [];
  if (!ch.length || !ch[0].notes.length) return 0;
  const bars = Math.max(1, ch[0].len | 0), c = ch[Math.floor(Math.floor(pos / 16) / bars) % ch.length];
  if (!c || !c.notes.length) return 0;
  const d = (((c.notes[0] - ch[0].notes[0]) % 12) + 12) % 12;
  return d > 6 ? d - 12 : d;
};
const follows = (/** @type {Track} */ tr) => tr.mode !== 3 && (tr.follow || 'DEGREE') !== 'OFF';
/** @type {(VidFollow | null)[]} */
const follow = [];
vid.notesSent = 0;
vid.syllables = 0;
// ======================================================================= the wipe sheet (43.9, 43.10): the chip's wipes
// The pattern generator's wipes, by number: its name, its family, its ramp as a 64 x 40 icon (read from the chip once
// and kept). Before the chip is here, the 32 classics by their names and the rest by number.
vid.WIPE_COUNT = 372;
vid.ICON_W = 64;
vid.ICON_H = 40;
/** @type {string[]} */
const wipeNames = [];
/** @type {string[]} */
const famNames = [];
/** @type {number[]} */
const wipeFams = [];
/** @type {Uint8Array[]} */
const ramps = [];
vid.familyOf = f => { const l = []; for (let i = 0; i < vid.WIPE_COUNT; ++i) if (vid.wipeFamily(i) === f) l.push(i); return l; };
// An icon's RGBA: where the wipe has come (the ramp under pos, 0..256) the new picture, amber, shaded by its ramp; the
// rest the old, blue; the edge a white line. pos 128: half way, so the geometry shows
vid.iconRGBA = (i, pos, e) => {
  const r = vid.ramp(i); if (!r) return null;
  const soft = e ? e.soft * 255 / 256 : 0, border = e ? e.border : 0, rev = e && e.rev, bc = e ? vid.BCOL12[e.bcol | 0] : 0xFFF;
  const out = new Uint8Array(r.length * 4);
  for (let k = 0; k < r.length; ++k) {
    const v = rev ? 255 - r[k] : r[k], d = v - pos, q = k * 4;
    const newRGB = () => { const b = 150 + (v * 105 >> 8); return [b, b * 0.62 | 0, 20]; }, oldRGB = () => { const b = 40 + ((255 - v) * 90 >> 8); return [10, b * 0.55 | 0, b]; };
    let px;
    if (border) px = d >= 0 && d < border * 2 ? [(bc >> 8) * 17, (bc >> 4 & 15) * 17, (bc & 15) * 17] : d < 0 ? newRGB() : oldRGB();
    else if (soft) { const a = Math.max(0, Math.min(1, -d / soft)), n = newRGB(), o = oldRGB(); px = n.map((x, j) => Math.round(x * a + o[j] * (1 - a))); }
    else px = d > -6 && d < 6 ? [255, 255, 240] : d < 0 ? newRGB() : oldRGB();
    out[q] = px[0]; out[q + 1] = px[1]; out[q + 2] = px[2];
    out[q + 3] = 255;
  }
  return out;
};
/** @type {RgbaCanvas[]} */
const icons = [];
// ======================================================================= the start-up log (13.8)
// The VSE-88 among the systems: its module loaded at start (so VID is ready when it opens), its channels and its
// video RAM (the memory map's, which the chip's own count must fit); a build without the module says so, and goes on
const Bt = window.S88Boot;
// what the page's drawing reads
A.videoParts = { vid, clipKey, playing, posNow, patNow, rendered, pending, follows, follow, wipeNames, famNames, wipeFams, ramps, icons, Bt };
})();
