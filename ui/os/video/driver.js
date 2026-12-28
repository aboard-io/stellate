// The video chip's driver (docs/STELLATE88.md 43): the song's video (song.video, track.vid) put into the chip on each tick,
// and what the tracks sent to it do, followed from the engine's status a frame late: the notes their patterns play, the
// syllables they sing, their level; the cues, the master, the karaoke lines and the clips. It draws nothing: vid.rgba() is
// the picture as bytes, and whoever shows it paints them. The chip is reached only through window.S88Vse (os/video/vse.js).
// Adds to S88App.vid.
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88, L = window.S88L, U = window.S88State.U, P64 = window.S88PNG;
/** a picture or a film's frame, cut to fill w x h, as RGBA bytes @param {any} src @param {number} w @param {number} h */
const rgbaOf = (src, w, h) => {
  if (typeof document === 'undefined' || !src) return null;
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height; if (!g || !sw || !sh) return null;
  c.width = w; c.height = h; const k = Math.max(w / sw, h / sh);
  g.drawImage(src, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k);
  return g.getImageData(0, 0, w, h).data;
};
const { vid, playing, posNow, patNow, rendered, pending, follows, follow, wipeNames, famNames, wipeFams, ramps, icons } = window.S88App.videoParts; // (os/app/video.js)

// the cartridge in the card's slot: the machine's, not the song's (kept on this machine; in, at first)
let cartIn = (() => { try { return typeof localStorage === 'undefined' || localStorage.getItem('s88.vse.cart') !== '0'; } catch (e) { return true; } })();
vid.cartIn = () => cartIn;
vid.setCart = (/** @type {boolean | number} */ on) => { cartIn = !!on; try { if (typeof localStorage !== 'undefined') localStorage.setItem('s88.vse.cart', cartIn ? '1' : '0'); } catch (e) { /* (kept for this run) */ } };
// A missing face falls back to Sans in both Words and Motion. Keep the
// saved choice so inserting the cartridge or disk restores the title.
/** @param {Song} s @param {(face:string)=>boolean} matches */
function missingFaces(s,matches) {
  const names=/** @type {Set<string>} */ (new Set());
  for (let i=0;i<4;i++) {
    const c=vid.chan(s,i);
    if (c.gen==='WORDS' && matches(c.font)) names.add(c.font);
  }
  for (const sc of vid.of(s).generators || []) if (sc.gen==='WORDS' && matches(sc.font)) names.add(sc.font);
  for (const sc of vid.of(s).motion || []) for (const sh of sc?.shapes || []) {
    if (sh.kind!=='TEXT') continue;
    const name=vid.FONTS[(sh.face||0)-3];
    if (name && matches(name)) names.add(name);
  }
  return [...names];
}
vid.cartMissing = s => cartIn ? [] : missingFaces(s,vid.isCartFace);
// FACES DISK 1 (43.32) in the card's drive: the machine's too, kept the same way; the faces a song wants while it is out
let diskIn = (() => { try { return typeof localStorage === 'undefined' || localStorage.getItem('s88.vse.disk') !== '0'; } catch (e) { return true; } })();
vid.diskIn = () => diskIn;
vid.setDisk = (/** @type {boolean | number} */ on) => { diskIn = !!on; try { if (typeof localStorage !== 'undefined') localStorage.setItem('s88.vse.disk', diskIn ? '1' : '0'); } catch (e) { /* (kept for this run) */ } };
vid.diskMissing = s => diskIn ? [] : missingFaces(s,vid.isDiskFace);
 
  // the picture: 320 x 200, or WIDE 384 x 216 (43.16; set from the chip as it starts)
  // a clip's frames: 320 x 200 whatever the picture's size (the chip fills WIDE with them)
   // the clip memory: a card's 4 MB, not video RAM



// a file in a clip slot: a picture (a still) or a film (its first frames, 12 a second); the song's clips in one undo step
vid.importFile = async (/** @type {number} */ slot) => {
  if (typeof document === 'undefined' || !document.createElement || !L.local || !L.local.importFile) return Host.say(S88L10n.t('ui-driver-clips-come-in-from-a-file-notice'));
  const f = await (vid.picker || L.local.importFile)(['png', 'jpg', 'jpeg', 'gif', 'webp', 'mp4', 'webm', 'mov']);
  if (!f) return;
  const frames = await vid.decode(f).catch(() => null);
  if (!frames || !frames.length) return Host.say(S88L10n.t('ui-driver-couldn-t-read-name-notice', { name: String(f.name) }));
  return vid.putClip(slot, f.name.replace(/\.[^.]*$/, ''), frames);
};
/** @param {number} slot @param {string} name @param {ArrayLike<number>[]} frames */
vid.putClip = (slot, name, frames) => {
  const clip = vid.clipFromRGBA(name, frames), s = M.song;
  if (vid.clipBytes(s) - ((vid.clips(s)[slot] || { n: 0 }).n * vid.CW * vid.CH) + clip.n * vid.CW * vid.CH > vid.CLIP_RAM) return Host.say(S88L10n.t('ui-driver-the-clip-memory-is-full-notice'));
  window.S88Doc.dispatch(vid.clipOps(s, slot, clip), { label: S88L10n.t('ui-driver-import-clip-label') });
  Host.say(S88L10n.t('ui-driver-clip-value-name-n-value2-yes-notice', { value: String((slot + 1)), name: String(clip.name), n: String(clip.n), value2: (clip.n === 1) ? 'yes' : 'no' }));
  return clip;
};
 // (no localStorage: kept for the session)
 // (the tests: a library without a fetch)
// a library clip into a slot: as many of its pictures as fit, its note, URL and info with it
/** @param {number} slot @param {LibClip} c @param {ArrayLike<number>[] | null} [pictures] */
vid.libPut = async (slot, c, pictures) => {
  const s = M.song, n = vid.libCount(s, slot);
  if (!n) return Host.say(S88L10n.t('ui-driver-no-room-in-the-clip-memory-notice'));
  const all = pictures || await vid.libPictures(c, n);
  if (!all) return Host.say(typeof document === 'undefined' ? S88L10n.t('ui-driver-the-library-is-in-the-browser-notice') : S88L10n.t('ui-driver-couldn-t-read-name-notice', { name: String(c.name) }));
  const clip = Object.assign(vid.clipFromRGBA(c.name, all), { note: c.note || '', url: c.url || '', title: String(c.title || '').slice(0, 60), year: String(c.year || '').slice(0, 12), cat: String(c.item || '').toUpperCase().slice(0, 24), licence: String(c.licence || '').slice(0, 40) });
  window.S88Doc.dispatch(vid.clipOps(M.song, slot, clip), { label: S88L10n.t('ui-driver-clip-from-the-library-label') });
  Host.say(S88L10n.t('ui-driver-clip-value-name-n-frames-notice', { value: String((slot + 1)), name: String(clip.name), n: String(n) }));
  return clip;
};
// n pictures of a library film, evenly over as long as a slot's 64 last (12 a second), or null
/** @param {LibClip} c @param {number} n */
vid.libPictures = async (c, n) => {
  const F = window.S88Footage;
  if (!F || typeof document === 'undefined') return null;
  const film = F.film(c.id), out = [];
  await film.opened;
  const secs = Math.min(film.secs, vid.CLIP_FRAMES / 12);
  for (let k = 0; k < n; ++k) {
    const shot = await film.exact(k * secs / n, 1, 'slot'), px = shot && rgbaOf(shot.image, vid.CW, vid.CH);
    if (!px) return null;
    out.push(new Uint8ClampedArray(px));
  }
  return out;
};
// a file's frames as RGBA: a picture once, a film every 1/12 s (at most 64 frames)
/** @param {VidFile} f @returns {Promise<Uint8ClampedArray[] | null>} */
vid.decode = f => new Promise((resolve, reject) => {
  const bytes = P64.fromB64(f.base64), film = /\.(mp4|webm|mov)$/i.test(f.name);
  const url = URL.createObjectURL(new Blob([bytes.buffer instanceof ArrayBuffer ? /** @type {Uint8Array<ArrayBuffer>} */ (bytes) : bytes.slice()], { type: film ? 'video/' + (/\.mov$/i.test(f.name) ? 'quicktime' : /** @type {string} */ (f.name.split('.').pop()).toLowerCase()) : 'image/' + /** @type {string} */ (f.name.split('.').pop()).toLowerCase().replace('jpg', 'jpeg') }));
  /** @param {Uint8ClampedArray[] | null} v @param {Error} [e] */
  const done = (v, e) => { URL.revokeObjectURL(url); if (e) reject(e); else resolve(v); };
  if (!film) { const img = new Image(); img.onload = () => done(/** @type {Uint8ClampedArray[]} */ ([rgbaOf(img, vid.CW, vid.CH)].filter(Boolean))); img.onerror = () => done(null, new Error(S88L10n.t('ui-driver-not-a-picture-error'))); img.src = url; return; }
  const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = url;
  v.onerror = () => done(null, new Error(S88L10n.t('ui-driver-not-a-film-error')));
  v.onloadeddata = async () => {
    const n = Math.max(1, Math.min(vid.CLIP_FRAMES, Math.floor((v.duration || 0) * 12))), /** @type {Uint8ClampedArray[]} */ out = [];
    for (let k = 0; k < n; ++k) {
      await new Promise(r => { v.onseeked = r; v.currentTime = k / 12; });
      const px = rgbaOf(v, vid.CW, vid.CH); if (px) out.push(new Uint8ClampedArray(px));
    }
    done(out);
  };
});


// ======================================================================= the chip
// The chip, through its interface (os/video/vse.js); its parameters by number
const X = window.S88Vse, P = X.P, MS = X.MS;
/** @type {VseChip | null} */ let mod = null;
let fpsNow = 0, wideNow = -1, t0 = 0, ticks = 0, dirty = false; // (mod: the interface, once the chip is in)
// loading is the interface's: vid's names for it (the tests, the start-up log)
Object.defineProperty(vid, 'state', { get: () => X.state, set: v => { X.state = v; } });
Object.defineProperty(vid, 'why', { get: () => X.why });
Object.defineProperty(vid, 'wasmBinary', { get: () => X.wasmBinary, set: v => { X.wasmBinary = v; } });
Object.defineProperty(vid, 'SCRIPT_MS', { get: () => X.SCRIPT_MS, set: v => { X.SCRIPT_MS = v; } });
vid.useFactory = (/** @type {VseFactory} */ f) => X.useFactory(f);
const took = () => { if (X.ready() && !mod) { mod = X; fpsNow = 0; wideNow = -1; } };
vid.load = () => { const l = X.load(); took(); return l ? Promise.resolve(l).then(took) : l; };
vid.ready = () => { took(); return !!mod; };
const on = () => { took(); return mod; };
// the chip, where on() said it is in
const chip = () => /** @type {VseChip} */ (mod);
// PAINT's TEXT (43.18): the letters are the chip's own type, set where the chip is running
vid.typeset = (/** @type {number} */ f, /** @type {number} */ size, /** @type {string} */ str) => on() ? X.type(f, size, str) : null;
vid.canType = () => !!on() && !!X.backend() && !!(/** @type {VseChip} */ (X.backend())).type;

let textNow = Array(8).fill(''), titleNow = '', cartNow = -1, /** @type {Song | null} */ cartWarned = null;
let diskNow = -1, /** @type {Song | null} */ diskWarned = null;
// the clips into the chip's clip memory, when they change (and after the chip starts again)
// (a slot is loaded when its clip is not the one loaded: the song's copies are shared until they change, so a stroke
// in PAINT reloads its slot alone, and only then. A clip whose frames and palette are the ones loaded, its colour
// cycling or its card changed, sends its cycling alone, 43.18)
/** @type {(VidClip | null)[] | null} */ let clipsIn = null;
// the channels' pixel microcode (43.20) as last sent: a slot is sent again when its program changes
let pixIn = Array(24).fill('');
// the scenes (MOTION, SOLID, 43.33): a slot's scene list as last sent; sent again when it changes, its time every frame
/** @type {(Int32Array | null)[]} */ let scenesIn = [];
/** @param {VseChip} b @param {number} slot @param {VidClip|null} c */
function sendClip(b,slot,c) {
  const blank=/** @type {any} */ (c);
  const frames=blank?.blank ? blank.frames : vid.clipFrames(c);
  b.clip(slot,c && frames ? {pal:c.pal,frames,cycle:c.cycle} : null);
}
// Keep the sprite bank fixed. The other eight addresses can hold two
// pictures per layer. An on-air picture always takes priority over lookahead.
const residents=/** @type {number[]} */ ([]);
/** @param {Song} s @param {number} pos @param {number[]} active */
function prepareCut(s,pos,active) {
  const cues=vid.cues(s);
  let lo=0,hi=cues.length;
  while (lo<hi) {
    const mid=(lo+hi)>>1;
    if (cues[mid].bar*16<=pos) lo=mid+1; else hi=mid;
  }
  // Load at most one new scene per tick. Reserve the ones warmed on
  // preceding ticks so four simultaneous cuts can all be ready together.
  const held=active.slice();
  for (let k=lo;k<cues.length && cues[k].bar*16<=pos+16;k++) {
    const q=cues[k];
    if (!/IN$/.test(q.do)) continue;
    const id=vid.cueSlot(s,q);
    if (id<vid.CLIP_SLOTS || held.includes(id)) continue;
    const ready=residents.findIndex((v,i)=>v===id && held[i]==null);
    if (ready>=0) { held[ready]=id; continue; }
    for (let i=0;i<vid.CLIP_SLOTS;i++) if (held[i]==null) {
      active[i]=id;
      return;
    }
    break;
  }
}
/** @param {Song} s @param {number[]} active */
const loadClips = (s,active) => {
  if (!clipsIn) { clipsIn = []; scenesIn = []; }
  for (let slot=0;slot<vid.CLIP_SLOTS+active.length;slot++) {
    const id=slot<vid.CLIP_SLOTS ? slot : active[slot-vid.CLIP_SLOTS];
    if (id==null) continue;
    if (slot>=vid.CLIP_SLOTS) residents[slot-vid.CLIP_SLOTS]=id;
    const lv=vid.liveScene?.(s,id); // (a slot a scene plays into: its own clip, or a blank one for the palette; the chip draws the scene over it)
    const list = vid.of(s).broadcastLists?.[id] ?? lv?.list ?? null;
    if ((scenesIn[slot] || null) !== list) { scenesIn[slot] = list; X.scene(slot, list); }
    if (lv) X.sceneTime(slot, lv.t);
    const c = /** @type {VidClip | null} */ (lv ? lv.clip : vid.clips(s)[id] || null); if (slot < clipsIn.length && clipsIn[slot] === c) continue; while (clipsIn.length <= slot) clipsIn.push(null);
    const was = clipsIn[slot]; clipsIn[slot] = c;
    const be = X.backend();
    if (c && was && be && be.cycle && !(/** @type {any} */ (c)).blank && was.data === c.data && was.fd === c.fd && was.n === c.n && was.pal === c.pal) { be.cycle(slot, c.cycle); continue; }
    sendClip(chip(),slot,c);
  }
};
// the song's degrees as the chip's 1024ths of a turn: the nearest, a half up (ui/os/app/dve.js's DV.deg)
vid.turn = (/** @type {number | undefined} */ d) => Math.floor((2048 * ((d || 0) | 0) + 360) / 720);



 
// A brief audition overrides the channel's timeline, without editing the cue.
let trying = /** @type {ReturnType<typeof vid.trying>} */ (null);
vid.tryWipe = (w, ch, now, cue) => {
  trying = { w, ch, t0:now };
  if (cue) {
    trying.edge = vid.wipeEdge(cue);
    trying.out = cue.do === 'WIPE OUT';
  }
};
vid.trying = () => trying;
const tryNow = (/** @type {number} */ ch) => {
  if (!trying || trying.ch !== ch) return null;
  const p = (Host.now() - trying.t0) / vid.TRY_MS;
  if (p >= 1.25 || p < 0) { trying = null; return null; }
  const pos = Math.round(Math.min(1,p)*256);
  return { wipe:trying.w, pos:trying.out ? 256-pos : pos, edge:trying.edge };
};
// The same registers drive a solo source in Script and its channel on air.
/** @param {(p:number,v:number)=>void} set @param {VidChannel} c @param {number} speed */
function sourceRegisters(set,c,speed) {
  set(P.GEN, Math.max(0,vid.GENS.indexOf(c.gen)));
  set(P.CLIP,c.clip); set(P.LOOP_A,c.loopA); set(P.LOOP_B,c.loopB); set(P.PINGPONG,c.ping);
  set(P.FONT,Math.max(0,vid.FONTS.indexOf(c.font))); set(P.LOOK,Math.max(0,vid.LOOKS.indexOf(c.look)));
  set(P.SEED,c.seed); set(P.SPEED,speed);
  set(P.BLEND,Math.max(0,vid.BLENDS.indexOf(c.blend)));
  for (let j=0;j<8;j++) set(P.K0+j,c.k?.[j]|0);
}
/**
 * @param {VidChannel} c @param {VidMangle|undefined} change
 */
function usesClock(c,change) {
  return !!(c.broadcast || change && (change.rate!==100 || change.offset || change.reverse || change.hold || change.repeat || change.stride || change.alternate || change.flip));
}
/**
 * @param {(p:number,v:number)=>void} set @param {VidChannel} c @param {VidMangle|undefined} change
 * @param {number} age @param {boolean} timed @param {number} rateMod
 */
function clipRegisters(set,c,change,age,timed,rateMod) {
  set(P.CLOCK_TEMPO,Number(c.clockTempo) || 0);
  // Generator time is floored to frames by the chip. Round the Q16
  // input up so an exact frame boundary cannot slip into the previous one.
  const ticks=age*65536;
  set(P.CLIP_AGE,timed ? (c.gen==='CLIP'?Math.round(ticks):Math.ceil(ticks-1e-7)) : -1);
  if (timed) {
    set(P.CLIP_RATE,Host.clamp((change?.rate??100)+rateMod,25,400));
    set(P.CLIP_OFFSET,change?.offset || 0); set(P.CLIP_REPEAT,change?.repeat || 0);
    set(P.STRIDE,change?.stride || 0); set(P.ALTERNATE,change?.alternate || 0); set(P.FLIP,change?.flip || 0);
    set(P.CLIP_REVERSE,change?.reverse || 0); set(P.CLIP_HOLD,change?.hold || 0);
  }
  set(P.MIRROR,change?.mirror || 0);
  set(P.HUE_STEP,change?.cycle ? Math.floor(age*change.cycle/4)%255 : 0);
  if (change) c.zoom=Math.round(c.zoom*change.crop/100);
}
// Menu stills never borrow the running chip or Script's animated preview.
/** @type {Promise<VseChip>|null} */
let stillChip=null;
vid.generatorStill=async (s,scene)=>{
  if (!stillChip) stillChip=X.independent().catch(e=>{stillChip=null;throw e;});
  const b=await stillChip, v=vid.of(s), fps=v.fps===25?25:30, bpm=s.bpm||120;
  const {w,h}=b.start(fps,v.wide?1:0);
  const c={...vid.defChannel(0),...scene,blend:'ADD'};
  const set=(/** @type {number} */ p,/** @type {number} */ x)=>b.set(0,p,x);
  // A beat into the scene, after the entrance of most titles.
  const age=4, change=scene.variation?.bypass ? undefined : scene.variation;
  clipRegisters(set,c,change,age,usesClock(c,change),0);
  sourceRegisters(set,c,c.speed);
  set(P.ZOOM,Host.clamp(c.zoom,32,1024)); set(P.FADER,255); set(P.SOLO,1); set(P.LEVEL,255);
  b.master(MS.TEMPO,Math.round(bpm*100));
  b.master(MS.PREVIEW_FRAME,Math.floor(age*15*fps/bpm+1e-8));
  b.master(MS.AA,Math.max(0,vid.AAS.indexOf(vid.master(s).aa)));
  if (c.gen==='WORDS') { b.cart(cartIn); b.disk(diskIn); b.text(0,c.text); }
  if (c.gen==='USER') {
    const code=vid.pixOf(s,0,c)[0];
    if (!code || !b.prog?.(0,0,code)) return null;
  }
  const {cost,budget}=b.stats();
  for (let n=Math.ceil(cost/Math.max(1,budget))+1;n>0;n--)
    if (b.tick()) return {w,h,rgba:b.rgba(true)};
  return null;
};
/** @type {Promise<VseChip>|null} */
let previewChip=null;
vid.pixelFrame=async (s,plan,startFrame=0,saved)=>{
  await vid.load();
  if (!previewChip) previewChip=X.independent().catch(e=>{previewChip=null;throw e;});
  const b=await previewChip, v=vid.of(s), i=plan.ch;
  const size=b.start(v.fps===25?25:30,v.wide?1:0);
  const c=saved ? {...vid.defChannel(i),...saved,blend:'ADD'} : plan.backdrop?vid.defChannel(i):vid.chan(s,i);
  const fx=plan.program.kind==='FX', wipe=plan.program.kind==='WIPE';
  // The first channel of a new song is an empty title. Use a test card on the private chip only.
  const testCard=wipe && c.gen==='WORDS' && !vid.textOf(s,i,false,0).trim();
  if (testCard) c.gen='BARS';
  if (plan.backdrop) {
    if (plan.title!=null) {
      c.text=plan.title; c.font=vid.FONTS[plan.knobs[9]]; c.look=vid.LOOKS[plan.knobs[10]];
    }
    c.gen=plan.backdrop; c.seed=plan.seed; c.speed=plan.knobs[8]; c.blend='ADD';
    c.k=Array.from({length:8},(_,j)=>plan.knobs[j]??0);
  } else {
    if (!fx && !wipe) c.gen='USER';
    c.k=Object.assign(saved ? saved.k.slice() : vid.knobs(s,i),plan.knobs);
  }
  if (testCard) c.k[4]=1; // BARS mode 1 fills the frame with stationary colour bars.
  for (let j=0;j<4;j++) b.set(j,P.MUTE,j===i?0:1);
  const address=Math.min(c.clip,vid.CLIP_SLOTS);
  sourceRegisters((p,x)=>b.set(i,p,x),{...c,clip:address},c.speed);
  b.set(i,P.FADER,255); b.set(i,P.SOLO,1); b.set(i,P.LEVEL,255);
  b.master(MS.AA,Math.max(0,vid.AAS.indexOf(vid.master(s).aa)));
  const code=plan.backdrop!==undefined ? null : window.S88Pix.encode(plan.program);
  const scene=c.gen==='CLIP' ? vid.liveScene?.(s,c.clip) : null;
  if ((fx || wipe) && c.gen==='USER') {
    const source=vid.pixOf(s,i)[0];
    if (!source || !b.prog?.(i,0,source)) throw new Error(S88L10n.t('ui-driver-choose-a-pixel-source-on-channel-error', { value: String((i+1)) }));
  } else if (c.gen==='CLIP') {
    const clip=scene?.clip || vid.clips(s)[c.clip];
    if (!clip) throw new Error(S88L10n.t('ui-driver-choose-a-clip-on-channel-value-error', { value: String((i+1)) }));
    sendClip(b,address,clip);
    if (scene && !b.scene?.(address,scene.list)) throw new Error(S88L10n.t('ui-driver-the-chip-refused-the-scene-error'));
    b.master(MS.TEMPO,Math.round((s.bpm||120)*100));
  } else if (c.gen==='WORDS') {
    const text=vid.textOf(s,i,false,0,c);
    if (plan.title==null && !text.trim()) throw new Error(S88L10n.t('ui-driver-no-text-try-another-channel-error'));
    b.cart(cartIn); b.disk(diskIn); b.text(i,text);
  }
  const period=1000/(v.fps===25?25:30);
  let last=-1, tick=0, shown=startFrame;
  const draw=()=>{
    b.master(MS.PREVIEW_FRAME,tick);
    if (wipe) {
      // Open halfway so the edge is visible before Play. Travel in both directions.
      const phase=(tick*period+500)%3000;
      b.set(i,P.WIPE,-2);
      b.set(i,P.WIPE_POS,Math.round(256*Math.max(0,Math.min(1,phase/1000,(2500-phase)/1000))));
    }
    if (scene) b.sceneTime?.(address,scene.t+Math.floor(tick*period*(s.bpm||120)*256/15000));
    const drawn=b.tick();
    if (drawn) shown=tick;
    tick++;
    return drawn;
  };
  const advance=(/** @type {number} */ now)=>{
    if (last<0 || now<last) last=now;
    const due=Math.floor((now-last)/period);
    if (!due) return null;
    last=due>3?now:last+due*period;
    let changed=false;
    for (let n=0;n<Math.min(due,3);n++) changed=draw()||changed;
    return changed?b.rgba(false):null;
  };
  // Repaint the last visible frame when bypassing. Pay any outstanding
  // chip cycles without advancing the private picture clock.
  /** @param {boolean} bypass @returns {PixelFrame} */
  function render(bypass) {
    if (!plan.backdrop && !b.prog?.(i,wipe?2:fx?1:0,bypass?null:code)) throw new Error(S88L10n.t('ui-driver-the-chip-refused-the-pixel-program-error'));
    const {cost,budget}=b.stats();
    let remaining=Math.ceil(cost/Math.max(1,budget))+1;
    do {
      tick=shown;
      if (draw()) return {...size,testCard,get position(){ return shown; },rgba:b.rgba(true),cost:b.stats().cost,budget:b.stats().budget,advance,compare:fx?render:undefined};
    } while (--remaining>0);
    throw new Error(S88L10n.t('ui-driver-the-chip-could-not-draw-this-error'));
  }
  return render(false);
};
const push = (/** @type {Song} */ s0) => {
  const s = vid.override ? Object.assign({}, s0, { video: vid.override }) : s0;
  // Audition a splice on its actual two scenes. Pause at the midpoint
  // when the wipe finishes so the edge remains visible while editing.
  const ui=vid.ui();
  const selected=U.page==='vid' && (vid.VIEWS[ui.view]==='WIPES') && !playing() &&
    !vid.override && vid.exportStep==null ? vid.cues(s)[ui.cue] : null;
  const span=selected?.join && selected.do==='WIPE IN' ? Math.min(selected.beats,vid.joinLimit(s,selected))*4 : 0;
  const inspect=span && selected ? selected : null;
  const progress=inspect ? tryNow(inspect.ch)?.pos ?? 128 : 0;
  const preview = inspect ? inspect.bar*16+span*progress/256 : vid.previewStep();
  const resting=(U.page==='arrange' || (U.page==='vid' && vid.timelineVisible())) && !playing() &&
    !vid.override && preview==null && vid.exportStep==null && vid.cues(s).some(q=>(q.slot??-1)>=0 || (q.generator??-1)>=0);
  const v = vid.of(s), play = playing() || !!vid.override || preview != null || resting;
  const pos = resting ? 0 : preview ?? posNow();
  const active=/** @type {number[]} */ ([]), shared=new Map();
  const live=playing() && !vid.override && vid.exportStep==null;
  if (!clipsIn) residents.length=0;
  for (let i = 0; i < 4; ++i) {
    const c = play && !vid.override ? vid.pictureAt(s,i,pos) : vid.chan(s,i);
    if (!play && c.gen==='CLIP' && vid.timelineVisible()) {
      const variation=vid.variation(s,c.clip);
      if (variation) Object.assign(c,{variation,elapsed:0});
    }
    const audition = vid.exportStep!=null || preview!=null ? null : tryNow(i);
    const join = play && !vid.override && !audition && !c.cut ? vid.overlapAt(s,i,pos) : null;
    const send = (/** @type {VidChannel} */ c, /** @type {number} */ bank) => {
      const e = Object.assign({ on: 0, a: 2, d: 6, s: 200, r: 12 }, c.env), set = (/** @type {number} */ p, /** @type {number} */ x) => chip().set(bank, p, x | 0);
      // VIDEO's destinations (spec 15.1): what the tracks' routes and lanes move on this channel, added to its own values
      const mv = M.vidMod, mo = (/** @type {number} */ q) => mv ? mv[i * 8 + q] || 0 : 0, cl = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
      const beats = c.gen === 'CLIP' ? vid.clips(s)[c.clip]?.beats || 0 : 0;
      const variation=/** @type {{variation?:VidMangle,elapsed?:number}} */ (c);
      const change=variation.variation, age=variation.elapsed || 0;
      const timed=usesClock(c,change);
      // A timed display list needs a private destination. Keep the original
      // sprite bank intact and share resident images where the clocks agree.
      const privateTime=c.gen==='CLIP' && timed && window.S88App.motion.slotScene(s,c.clip)>=0;
      if (c.gen==='CLIP' && (c.clip>=vid.CLIP_SLOTS || privateTime)) {
        const id=c.clip;
        if (privateTime || !shared.has(id)) {
          let address=live?residents.findIndex((v,n)=>v===id && active[n]==null):-1;
          if (address<0) {
            address=0;
            while (active[address]!=null) address++;
          }
          c.clip=vid.CLIP_SLOTS+address; active[address]=id;
          if (!privateTime) shared.set(id,c.clip);
        } else c.clip=shared.get(id);
      }
      clipRegisters(set,c,change,age,timed,c.gen==='CLIP'?mo(7):0);
      sourceRegisters(set,c,cl(c.speed + mo(7), 0, 255)); set(P.FADER, cl(c.fader + mo(0), 0, 255));
      set(P.MUTE, c.mute); set(P.SOLO, c.solo);
      set(P.ENV_ON, e.on); set(P.A, e.a); set(P.D, e.d); set(P.S, e.s); set(P.R, e.r); set(P.X, cl(c.x + mo(2), -320, 320)); set(P.Y, cl(c.y + mo(3), -200, 200)); set(P.ZOOM, cl(c.zoom + mo(1), 32, 1024));
      // Both sides of a splice can be live generators with different
      // programs and titles. The mix and wipe still belong to the layer.
      const programs=vid.pixOf(s,i,c);
      if (vid.override && c.gen==='USER') programs[0]=/** @type {number[]|undefined} */ (c.broadcastProgram) || null;
      programs.forEach((ints,slot)=>{
        if (bank>=4 && slot!==0) return;
        const key=ints ? ints.join(',') : '', at=bank*3+slot;
        if (key!==pixIn[at]) { pixIn[at]=key; X.prog?.(bank,slot,ints); }
      });
      const tx=vid.textOf(s,i,play,pos,c);
      if (tx!==textNow[bank]) { textNow[bank]=tx; chip().text(bank,tx); }
      set(P.CLIP_BEATS, beats);
      set(P.SONG_STEP, beats && play && !vid.override ? Math.floor(pos * 256) : -1);
      // the DVE (43.19): the song's degrees as the chip's 1024ths of a turn (the nearest, a half up: S88Dve.deg's rule)
      set(P.ROT_X, vid.turn((c.rotX || 0) + mo(4))); set(P.ROT_Y, vid.turn((c.rotY || 0) + mo(5))); set(P.ROT_Z, vid.turn((c.rotZ || 0) + mo(6))); set(P.EYE, c.eye == null ? 256 : c.eye);
      // the LEVEL follower: the track's meter (a peak, 0..1) on the opacity, lifted so a quiet track still shows
      const t = vid.fromOf(s, i), m = M.meters && t >= 0 ? M.meters[t] || 0 : 0;
      set(P.LEVEL, c.level && t >= 0 ? Math.round(Math.sqrt(Math.min(1, m * 1.4)) * 255) : 255);
    };
    send(c,i);
    if (join) send(join.old,i+4);
    const set = (/** @type {number} */ p, /** @type {number} */ x) => chip().set(i,p,x|0);
    set(P.JOIN,join?.mode || 0);
    // Cues follow the song or the ruler. Outside the timeline a stopped channel stays visible.
    const q = audition || (c.cut ? c.cut : play && !vid.override ? vid.cueState(s, i, pos) : { wipe: -1, pos: 256 }); // (BLOCKS: its own wipe between boxes)
    set(P.WIPE, q.wipe); set(P.WIPE_POS, join?.pos ?? q.pos);
    const ed = audition?.edge || c.edge || (play && !vid.override ? vid.cueEdge(s, i, pos) : { soft: 0, border: 0, bcol: 0xFFF, rev: 0 }); // (BLOCKS' ads: their own cues' edge)
    set(P.WIPE_SOFT, ed.soft); set(P.WIPE_BORDER, ed.border); set(P.WIPE_BCOL, ed.bcol); set(P.WIPE_REV, ed.rev);

  }
  const mm = vid.master(s);
  // One sixteenth lasts 15 / bpm seconds. Keep the chip's real clock
  // running for live envelopes, even when the ruler holds a generator.
  const frame = preview == null ? -1 : Math.floor(preview * 15 * (v.fps===25?25:30) / (s.bpm || 120)+1e-8);
  chip().master(MS.PREVIEW_FRAME,Math.min(frame,1000000));
  chip().master(MS.AA, Math.max(0, vid.AAS.indexOf(mm.aa))); // (ANTIALIAS, 43.36)
  chip().master(MS.TRAILS, mm.trails); chip().master(MS.ECHO, mm.echo); chip().master(MS.ECHO_MIX, mm.echoMix); chip().master(MS.SCAN, mm.scan);
  chip().master(MS.TEMPO, Math.round((s.bpm || 120) * 100)); // (a beat, to colour cycling: hundredths of a beat a minute)
  // PULSE on the beat (never STROBE's flash: the chip is never asked for it)
  chip().master(MS.STROBE, 0);
  chip().master(MS.PULSE, playing() || preview != null ? vid.pulseAt(mm, pos, s.bpm) : 0);
  title(s, playing() && !vid.override);
  // TYPE CARTRIDGE 1 (43.13): in or out of the slot; a song that wants it while it is out says so, once
  if ((cartIn ? 1 : 0) !== cartNow) { cartNow = cartIn ? 1 : 0; chip().cart(cartNow); }
  const miss = vid.cartMissing(s), mk = miss.length ? miss.join(',') : '';
  if (mk && cartWarned !== s) { cartWarned = s; window.S88Host.say(S88L10n.t('ui-driver-this-song-uses-name-value-it-notice', { name: String(vid.CART.name), value: String(miss.join(', ')) })); }
  if (!mk && cartWarned === s) cartWarned = null;
  // FACES DISK 1 (43.32): the same, for the drive 
  if ((diskIn ? 1 : 0) !== diskNow) { diskNow = diskIn ? 1 : 0; chip().disk(diskNow); }
  const dmiss = vid.diskMissing(s);
  if (dmiss.length && diskWarned !== s) { diskWarned = s; window.S88Host.say(S88L10n.t('ui-driver-this-song-uses-name-value-it-notice', { name: String(vid.DISK.name), value: String(dmiss.join(', ')) })); }
  if (!dmiss.length && diskWarned === s) diskWarned = null;
  if (live) prepareCut(s,pos,active);
  loadClips(s,active);
  return v.fps === 25 ? 25 : 30;
};
let barsSent = false;
const title = (/** @type {Song} */ s, /** @type {boolean} */ play) => {
  const k = vid.kara(s), tr = s.tracks[k.t];
  /** @type {{ start: number, len: number, note: number }[]} */ let bars = [];
  let tt = { l1: '', l2: '', sung: 0, frac: 0, dots: 0 };
  if (k.on && tr && play) {
    const q = patNow(s, k.t), pat = q && q.pat;
    if (pat) {
      const pos = q.pos;
      tt = vid.title(vid.lines(pat.notes), pos + 0.5);
      if (k.bars) bars = vid.pitchBars(pat.notes, pos, q.cyc);
      if (vid.singing()) vid.singTake(k.bars ? bars : vid.pitchBars(pat.notes, pos, q.cyc), window.S88Host.now()); // (SING ALONG: scored with or without the bars shown)
    }
  }
  // the pitch bars: sent each tick while there are any (the window moves with the song)
  if (bars.length || barsSent) { chip().pitch(bars); barsSent = bars.length > 0; }
  vid.titleNow = tt;
  const key = tt.l1 + '\n' + tt.l2 + '\n' + tt.sung + ':' + tt.frac + ':' + tt.dots;
  if (key === titleNow) return;
  titleNow = key;
  chip().title(tt.l1, tt.l2, tt.sung, tt.frac, tt.dots);
};

// ======================================================================= the notes (43.4): a frame late
// For each track sent to a channel: the notes the engine plays for the pattern it is on (its render: the mangles'
// output; cached until the song changes), walked step by step from where the track was last tick to its step now.
// A track that follows the chords is moved by the chord playing (its root's move from the first chord's, the
// shorter way round), as the engine moves it; a SYLLABLES channel also starts again on each syllable sung.
let songVer = 0;
if (window.S88Doc) window.S88Doc.listeners.push((why,ops) => {
  songVer++;
  vid.stopPreview?.();
  if (trying && (why === 'load' || ops.some(op=>!op.path.length))) trying = null;
});
/** @param {number} t @param {number} p @returns {Note[] | null} */
const notesOf = (t, p) => {
  const key = t + ':' + p + ':' + songVer;
  if (rendered.has(key)) return /** @type {Note[]} */ (rendered.get(key));
  if (!pending.has(key)) {
    pending.add(key);
    const done = (/** @type {unknown} */ n) => { pending.delete(key); rendered.set(key, Array.isArray(n) ? n : []); if (rendered.size > 64) rendered.delete(/** @type {string} */ (rendered.keys().next().value)); };
    // (baked here if the engine has none: by then the song may have lost the track, or its pattern)
    const bake = () => { try { return M.song.tracks[t] ? L.localBake(M.song, t, p) : []; } catch (e) { return []; } };
    try { Promise.resolve(M.call ? M.call('render', t, p) : bake()).then(r => done(Array.isArray(r) ? r : bake()), () => done(bake())); }
    catch (e) { done([]); }
  }
  return null;
};
 // per track: {key, ch, pos, cyc, on: [{n, end}]}
let wasPlaying = false, sylNow = '';
 // (the page's count, and the tests')
/** @param {number} ch @param {number} n @param {number} v */
const noteOn = (ch, n, v) => { chip().noteOn(ch, n, v); vid.notesSent++; };
const followNotes = (/** @type {Song} */ s) => {
  const st = M.status, play = !!(st && st.transport && st.transport.playing);
  if (!play || vid.override) { if (wasPlaying) { chip().allOff(); follow.length = 0; } wasPlaying = false; return; } // (BLOCKS on the air: its boxes, not the tracks)
  wasPlaying = true;
  const shift = vid.chordShift(s, posNow()), sp = M.speechNow || {}, sk = (sp.t | 0) + ':' + (sp.word || '') + ':' + (sp.k || '');
  const sylTrack = sk !== sylNow && sp.word ? sp.t | 0 : -1; sylNow = sk;
  s.tracks.forEach((tr, t) => {
    const ch = ((tr.vid || 0) | 0) - 1;
    if (ch < 0 || ch > 3) { if (follow[t]) { for (const a of follow[t].on) chip().noteOff(follow[t].ch, a.n); follow[t] = null; } return; }
    const p = Math.max(0, (st.cur || [])[t] | 0), pat = tr.patterns[p]; if (!pat) return;
    const notes = notesOf(t, p); if (!notes) return;
    const len = Math.max(1, pat.len | 0), top = notes.reduce((m, n) => Math.max(m, (n.s | 0) + 1), 1), cyc = len * Math.max(1, Math.ceil(top / len));
    const pos = (((st.playPass || [])[t] | 0) * len + ((st.playStep || [])[t] | 0)) % cyc;
    const key = p + ':' + songVer + ':' + ch;
    /** @type {{ key: string, ch: number, pos: number, cyc: number, on: { n: number, end: number }[] } | null} */ let f = follow[t];
    if (!f || f.key !== key) { if (f) for (const a of f.on) chip().noteOff(f.ch, a.n); f = follow[t] = { key, ch, pos: (pos + cyc - 1) % cyc, cyc, on: [] }; }
    let k = f.pos, guard = 0;
    const move = follows(tr) ? shift : 0;
    while (k !== pos && guard++ < cyc) {
      k = (k + 1) % cyc;
      for (const a of f.on.filter(a => a.end === k)) chip().noteOff(ch, a.n);
      f.on = f.on.filter(a => a.end !== k);
      for (const n of notes) if ((n.s | 0) === k && n.n >= 0) { const pn = Math.max(0, Math.min(127, (n.n | 0) + move)); noteOn(ch, pn, Math.max(1, Math.min(127, (n.v || 0) | 0 || 100))); f.on.push({ n: pn, end: (k + Math.max(1, (n.l || 0) | 0)) % cyc }); }
    }
    f.pos = pos;
    if (t === sylTrack && vid.chan(s, ch).trig === 'SYLLABLES' && f.on.length) { noteOn(ch, f.on[f.on.length - 1].n, 110); vid.syllables++; }
  });
};

// ======================================================================= the clock
// The chip's frame periods from the time: a tick each 1/fps s (at most four at once: after a pause it goes on from now)
vid.step = (n = 1) => {
  if (!on()) return 0;
  const s = loop?.sampling && loop.draft ? loop.draft : M.song;
  let fps = vid.of(s).fps === 25 ? 25 : 30;
  const wide = vid.of(M.song).wide ? 1 : 0;
  if (wide !== wideNow) { ramps.length=0; icons.length=0; }
  if (fps !== fpsNow || wide !== wideNow) { { const d = chip().start(fps, wide); vid.W = d.w; vid.H = d.h; } wideNow = wide; fpsNow = fps; follow.length = 0; textNow = Array(8).fill(''); titleNow = ''; cartNow = -1; diskNow = -1; clipsIn = null; pixIn = pixIn.map(() => ''); }
  let drew = 0;
  for (let i = 0; i < n; ++i) { push(s); followNotes(s); drew += chip().tick(!!loop?.sampling) ? 1 : 0; }
  if (drew) dirty = true;
  return drew;
};
// Render the ruler picture off the live clock. Keep at most four seconds
// of RGBA in memory (under 38 MiB even in wide mode). No audio transport.
let loop=/** @type {(VidLoopPreview & {song:Song,draft?:Song,cue:number,frames:Uint8Array[],since:number})|null} */ (null);
vid.stopPreview=()=>{ if (loop) { loop=null; dirty=true; t0=0; } };
vid.loopPreview=()=>loop;
// Include the turn or freeze in both sides of a comparison. For long
// repeats slide the four-second cache up to the boundary, never past a cut.
/** @param {Song} s @param {VidCue} q @param {number} step @param {number} fps */
function trialWindow(s,q,step,fps) {
  const m=vid.clipSettings(s,q);
  const next=vid.cues(s).find(e=>e.ch===q.ch && e.do!=='WORDS' && e.bar>q.bar);
  const room=next?(next.bar-q.bar)*16:Infinity, cap=step*fps*4;
  let turn=0;
  if (m && !m.bypass) {
    const varying=m.alternate || m.stride || m.flip;
    let span=m.repeat || (varying && !m.hold?4:0);
    if (m.hold || (span && !varying)) {
      const slot=vid.cueSlot(s,q), motion=window.S88App.motion;
      const i=motion.slotScene(s,slot), clip=vid.clips(s)[slot];
      const period=i>=0 ? motion.scene(s,i).bars*16 : clip ? (clip.beats?clip.beats*4:clip.n*step) : span || 16;
      span=Math.min(span || period,period);
    }
    turn=span*100/m.rate;
  }
  const end=Math.min(room,Math.max(Math.min(16,cap),turn<room?turn+4:0));
  return {start:q.bar*16+Math.max(0,end-cap),length:Math.min(end,cap)};
}
vid.startPreview=(scene,trial,mix=!!loop?.mix)=>{
  const s=M.song, ui=vid.ui(), q=scene ? undefined : vid.cues(s)[ui.cue];
  const fps=vid.of(s).fps===25?25:30, step=(s.bpm || 120)/(15*fps);
  const length=q?.join?Math.min(q.beats,vid.joinLimit(s,q))*4:q?.do.startsWith('WIPE')?q.beats*4:0;
  const preview=trial && trialWindow(s,trial.next,step,fps);
  const start=preview?.start ?? (scene?0:q?q.bar*16:Math.max(0,ui.scrub??0));
  const total=Math.max(1,Math.min(fps*4,Math.ceil((preview?.length || length || 16)/step-1e-8)));
  const destination=loop?.song===s ? loop.scene?.target : undefined;
  loop={song:s,cue:ui.cue,at:0,start,total,step,fps,frames:[],since:0,count:0,peak:0,layers:[],scene,trial};
  if (trial && !trial.before) {
    const video=vid.whole(s);
    video.cues[trial.k]=trial.next;
    loop.draft={...s,video};
  }
  if (scene) {
    const pick=vid.cues(s)[ui.cue];
    const cursor=Math.floor((ui.scrub??0)/16);
    const ch=pick?.ch??ui.sel;
    const bar=pick?.bar??cursor;
    loop.scene={...scene,target:destination || {ch,bar:Math.min(999,bar)}};
    if (mix) {
      const draft=vid.previewPlacement(s,loop.scene);
      if (draft && loop.scene.target) {
        loop.mix={...loop.scene.target};
        loop.start=loop.mix.bar*16;
        const block=vid.layerBlock(draft,loop.mix.ch);
        loop.draft=draft;
        return;
      }
      Host.say(S88L10n.t('ui-driver-showing-the-scene-alone-choose-a-notice'));
    }
    // Use the ordinary cue renderer on a private layer. Keep the artwork,
    // program bank and video size, leaving the real mix and ruler untouched.
    const video=vid.whole(s);
    video.channels=vid.defVideo().channels;
    Object.assign(video.channels[0],{solo:1,blend:'ADD'});
    const draft=scene.backdrop && vid.backdrop(s,scene.backdrop);
    if (draft) video.generators=[draft];
    const {target,...source}=scene;
    const picture=draft?{generator:0}:source;
    video.cues=[{...picture,ch:0,bar:0,do:'CUT IN',wipe:0,beats:4,soft:0,border:0,bcol:0,rev:0}];
    video.kara={on:0,t:-1,bars:1};
    video.master={...vid.defMaster(),aa:vid.master(s).aa};
    loop.draft={...s,video};
  }
};
function cachedFrame() {
  return loop && loop.count===loop.total && !loop.sampling ? loop.frames[loop.at] : null;
}
/** @param {number} now */
function pumpPreview(now) {
  const job=loop;
  if (!job) return 0;
  if (job.count===job.total) {
    job.at=Math.floor(Math.max(0,now-job.since)*job.fps/1000)%job.total;
    dirty=true;
    return 1;
  }
  // Keep the pointer responsive even when the chip is busy.
  const began=Host.now();
  try {
    job.sampling=true;
    for (let i=0;i<4 && job.count<job.total;i++) {
      job.at=job.count;
      if (!vid.step(1)) break;
      job.frames.push(chip().rgba(true));
      job.count++;
      const meter=chip().stats();
      if (meter.cost>job.peak) { job.peak=meter.cost; job.layers=meter.layers || []; }
      if (Host.now()-began>=10) break;
    }
    if (job.count===job.total) { job.since=now; job.at=0; }
  } catch (e) {
    vid.stopPreview(); Host.say(S88L10n.t('ui-driver-could-not-cache-the-preview-value-notice', { value: String(String(e)) }));
  } finally { job.sampling=false; }
  return 1;
}
vid.pump = (/** @type {number} */ now) => {
  if (!on()) return 0;
  if (loop && (loop.song!==M.song || loop.cue!==vid.ui().cue || playing() || vid.override ||
      U.page!=='vid' || vid.VIEWS[vid.ui().view]!=='TIMELINE')) vid.stopPreview();
  // Number fields and the ruler both edit the same destination. Rebuild
  // once per display frame even if the pointer moved several times.
  const target=loop?.scene?.target;
  if (loop?.mix && target && (target.ch!==loop.mix.ch || target.bar!==loop.mix.bar))
    vid.startPreview(loop.scene);
  if (loop) return pumpPreview(now);
  const fps = vid.of(M.song).fps === 25 ? 25 : 30;
  if (!t0 || fps !== fpsNow) { t0 = now; ticks = 0; return vid.step(1); }
  const due = Math.floor((now - t0) * fps / 1000) - ticks;
  if (due <= 0) return 0;
  if (due > 4) { t0 = now; ticks = 0; return vid.step(1); }
  ticks += due;
  return vid.step(due);
};
// TEST CARD's tone (43.16): 1 kHz, soft, while a channel shows the test card with TONE on, the song stopped and VID
// (or BLOCKS on the air) up, as a station before it signs on. Never over music: PLAY stops it. In the browser only
// (its own oscillator, not the engine's thread).
/** @type {{ o: OscillatorNode | null, g?: GainNode, ctx?: AudioContext, test?: boolean } | null} */ let tone = null;
vid.toneWanted = (/** @type {Song} */ s) => !loop && !playing() && U.page === 'vid' &&
  [0, 1, 2, 3].some(i => { const c = vid.chan(s, i), k = vid.knobs(s, i); return c.gen === 'BARS' && k[4] === 1 && k[5] === 1 && (c.fader | 0) > 0 && !c.mute; });
vid.toneOn = () => !!tone;
const toneSet = (/** @type {boolean} */ on) => {
  if (!!tone === on) return;
  if (!on) { try { const tn = /** @type {{ o: OscillatorNode, g: GainNode, ctx: AudioContext }} */ (tone); tn.g.gain.setTargetAtTime(0, tn.ctx.currentTime, 0.02); tn.o.stop(tn.ctx.currentTime + 0.1); } catch (e) { /* gone */ } tone = null; return; }
  const W = window.S88Web, ctx = W && W.context && W.context(); if (!ctx || !ctx.createOscillator) { tone = { o: null, test: true }; return; }
  try { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 1000; g.gain.value = 0; g.gain.setTargetAtTime(0.06, ctx.currentTime, 0.02); o.connect(g); g.connect(ctx.destination); o.start(); tone = { o, g, ctx }; } catch (e) { tone = null; }
};
// every frame of the screen, whatever page: the chip runs while a song that uses it plays (VID itself pumps it too)
vid.background = (/** @type {number} */ now) => {
  const s = M.song;
  if (loop && (U.page!=='vid' || playing() || loop.song!==s || vid.VIEWS[vid.ui().view]!=='TIMELINE')) vid.stopPreview();
  // The engine acknowledges STOP asynchronously. Keep the requested
  // ruler position until both the chart and the engine have stopped.
  if (U.vid && vid.ui().scrub != null) {
    const ui=vid.ui(), stopped=window.S88App.chart().state==='STOPPED' && !playing();
    if (stopped) delete ui.scrubStopping;
    // The picture editors keep a proposed cut without scrubbing their own canvas.
    const view=vid.VIEWS[ui.view];
    const editor=view==='PAINT' || view==='MOTION' || view==='SOLID';
    if (U.page!=='vid' || (!vid.timelineVisible() && !editor) || vid.override || (!stopped && !ui.scrubStopping)) {
      delete ui.scrub;
      delete ui.scrubStopping;
    }
  }
  if (s) toneSet(vid.toneWanted(s));
  if (vid.override && U.page !== 'vid') vid.override = null; // (BLOCKS' box picked: shown on VID only)
  if (!s || !((vid.inUse(s) && playing()) || vid.override)) return 0;
  if (!on()) { if (vid.state === 'OFF') vid.load(); return 0; }
  return vid.pump(now);
};
// what the meter shows: the last frame's cost against the budget, the frame rate it makes, the frames drawn
vid.meter = () => {
  if (!on()) return null;
  const st = chip().stats(), fps = fpsNow || 30;
  return Object.assign(st, { fps, rate: fps / Math.max(1, Math.ceil(st.next / st.budget)) });
};
vid.opacity = (/** @type {number} */ i) => on() ? chip().opacity(i) : 0;
vid.note = (/** @type {number} */ i) => on() ? chip().note(i) : -1;
/** @param {number} ch @param {number} n @param {number} v */
vid.noteOn = (ch, n, v) => { if (on()) noteOn(ch, n, v); }; // (a note into the chip by hand: the tests, a key)
vid.checksum = () => on() ? chip().checksum() >>> 0 : 0;
// the picture now, as RGBA bytes (vid.W x vid.H); fresh() says a new one was drawn since it was last asked
vid.fresh = () => { const d = dirty; dirty = false; return d; };
vid.rgba = () => on() ? cachedFrame()?.slice() ?? chip().rgba(true) : null;
// RENDER KARAOKE's (os/app/render.js, 43.30): the chip anew at the next step, and a track's notes as they are followed
vid.restart = () => { vid.stopPreview(); fpsNow = 0; t0 = 0; trying = null; }; vid.notesOf = notesOf;

 // (tests/ui/vid.js checks it against the chip's)
 
vid.wipeName = (/** @type {number} */ i) => { i |= 0; if (i === -2) return 'ITS OWN'; if (wipeNames[i] == null && on()) wipeNames[i] = chip().wipeName(i); return wipeNames[i] || vid.WIPES[i] || 'WIPE ' + (i + 1); };
vid.wipeFamilies = () => on() ? chip().wipeFamilies() : 1;
vid.wipeFamily = (/** @type {number} */ i) => { i |= 0; if (wipeFams[i] == null && on()) wipeFams[i] = chip().wipeFamily(i); return wipeFams[i] | 0; };
vid.familyName = (/** @type {number} */ f) => { f |= 0; if (famNames[f] == null && on()) famNames[f] = chip().familyName(f); return famNames[f] || 'CLASSIC'; };
vid.ramp = (/** @type {number} */ i) => { i |= 0; if (!ramps[i] && on()) ramps[i] = chip().wipeIcon(i, vid.ICON_W, vid.ICON_H); return ramps[i] || null; };
})();
