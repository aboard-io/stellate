// WHAT A CAMERA IN THE ROOM FILMS, FOR WHOEVER SHOWS A PICTURE (docs/ROOM-PLAN.md, 2). A film's name is camera:SLOT, the camera on the song's Table
// it is taken with. It is a film as those of ui/os/video/footage.js are, and that hands it out, so the video track, the Visual Lab, a clip's slot,
// an export and a monitor have it like any other. But it is not kept: a picture is drawn when it is asked for, from the song and its number alone
// (ui/room/camera.js), on one canvas nobody sees, made when a film is first asked for and given back when none has been for a while.
//
// A MONITOR IN THE ROOM that is itself in the picture asks for its film while that picture is being drawn. It is then given the one before, so
// that a camera which sees itself goes one deeper with each. Played on, each picture is made from the last; come to in any other way, the last
// eight are made again from nothing, so that asking twice is the same. All cameras that are shown in the room draw first, then all are exchanged.
// Defines window.S88RoomFilm.
(function (root) {
'use strict';
const doc = root.document, msg = root.S88L10n ? root.S88L10n.t : id => id, REF = /^camera:(\d+)$/, LONG = 8, IDLE = 60000, DEEP = 8, SMALL = 640;
if(!root.S88RoomCamera) throw new Error(msg('room-camera-missing'));
const C=root.S88RoomCamera;
const PARTS = ['tape-studio.js', 'tape-stuffs.js', 'tape-materials.js', 'tape-batch.js', 'tape-room.js', 'room/camera-gl.js', 'table/throw.js', 'table/stand.js', 'kit/lettering.js', 'kit/display.js', 'room/synth-look-parts.js', 'room/synth-look.js', 'room/synth-look-console.js', 'room/desk.js', 'room/seq.js', 'room/machine.js', 'room/optics-kit.js', 'room/optics.js', 'table/works.js', 'table/figures.js', 'table/piano-life.js', 'table/piano-roll.js', 'table/throw-hand.js'];
const got = new Map(), script = (/** @type {string} */ f) => got.get(f) || got.set(f, root.S88RoomParts?.load ? root.S88RoomParts.load(f) : new Promise((ok, no) => { const s = doc.createElement('script'); s.src = f; s.async = false; s.onload = ok; s.onerror = () => { got.delete(f); no(new Error(f)); }; doc.head.append(s); })).get(f);
let ready = false, coming = null, stage = null, idle = 0;
const slotOf = ref => { const m = REF.exec(ref || ''); return m ? +m[1] : -1; }, bpm = () => Number(root.S88.song?.bpm) || 120;
const table = () => { const t = root.S88.song?.tracks.find(q => q.host?.id === 'tabletop'); return t ? root.S88Tabletop.state(t.host.state) : null; };
/** the song's own things, all that is needed to draw them */
/** @type {Song['tracks']|undefined} */
let lastTracks;
/** @type {string[]} */
const scripts=[];
const looks = () => {
  const tracks=root.S88.song?.tracks;
  if(lastTracks===tracks) return scripts;
  lastTracks=tracks;
  const things=table()?.things || [];
  const files=new Set(things.map(q => `table/things/${q.kind}/look.js`));
  if (things.some(t=>t.kind==='screen' && t.set?.HEAD)) files.add('videotape.js');
  scripts.splice(0,scripts.length,...files);
  return scripts;
};
const come = () => { const more = looks().filter(f => !got.has(f)); if (ready && !more.length) return coming; return (coming = Promise.resolve(root.S88Later?.sure?.()).then(() => Promise.all([...PARTS, ...looks()].map(script))).then(() => { ready = true; })); };
const here = () => ready && looks().every(f => got.has(f));

function make() {
  const canvas = doc.createElement('canvas');
  canvas.width=1280; canvas.height=720;
  const room=root.S88TapeRoom.make(canvas);
  if(!room || room.gl.isContextLost()) return null;
  const stand=root.S88TableStand.make(room,root.S88Tabletop);
  const lens=C.gl(room.gl);
  if(!lens || room.gl.isContextLost()){ lens?.end(); room.end(); return null; }
  return {canvas, room, stand, lens, of:[], on:null, shown:new Set(),
    end(){lens.end(); room.end();}};
}
/** the stage with this song's Table on it, or null */
function set() {
  const song = root.S88.song; if (!here() || !song) return null; clearTimeout(idle); idle = setTimeout(() => { stage?.end(); stage = null; }, IDLE);
  if (stage?.room.gl.isContextLost()) { stage.end(); stage = null; }
  const S = stage ||= make(), is = [song.tracks, song.optics, song.bpm, song.tapeTable]; if (!S) return null; if (is.every((v, i) => v === S.of[i])) return S;
  S.of = is; S.live=null; S.still=null; S.on = C.live?.()?.on ?? C.at(song); S.shown.clear(); if (!S.on) return S;
  const s = S.on.state, tape = root.S88App?.tabletopTape?.(s)?.tape;
  const base = tape || { things: [], heads: [], way: [] };
  S.room.table({ ...base, light:s.light, room:s.room, style:s.style });
  return S;
}
/** what is being drawn now: { was: the pictures before it, asked: whose were asked for } */
let taking = null;
// The lens draws into the bottom of a grow-only surface. Keep the finished
// field per camera, since a second camera can overwrite that surface at once.
function draw(S, roll, slot, w, h, live) {
  const q=S.on.snapshot(Math.max(0,roll.frame)), eye=q.cameras[slot];
  const was=[taking,C.taking], asked=new Set();
  taking={was:roll.previous,asked};
  C.taking={on:S.on,pos:q.pos,by:slot,eyes:q.cameras,still:!live};
  try {
    if(S.canvas.width<w) S.canvas.width=w;
    if(S.canvas.height<h) S.canvas.height=h;
    S.lens.take(S.room,q,eye,w,h,live?1:1.5);
    if(S.room.gl.isContextLost()) return null;
    const c=roll.spare?.get(slot)||doc.createElement('canvas');
    if(c.width!==w || c.height!==h){c.width=w;c.height=h;}
    c.getContext('2d').drawImage(S.canvas,0,S.canvas.height-h,w,h,0,0,w,h);
    roll.images.set(slot,c);
    // A pending model wakes the next turn. All consumers in this turn
    // still share the field, even when several screens are waiting.
    if(S.stand.waits) setTimeout(()=>roll.images.delete(slot),0);
    return asked;
  } finally { [taking,C.taking]=was; }
}
function advance(old,frame) {
  return {frame,images:new Map(),previous:old?.images,spare:old?.previous,demand:new Map()};
}
// On a seek only, rebuild the preceding fields of the monitors seen in
// the shot. Each field reads the complete previous map, even in a cycle.
function warm(S,frame) {
  let roll;
  for(let f=Math.max(-1,frame-DEEP);f<frame;f++){
    roll=advance(roll,f);
    for(const slot of S.shown){
      const asked=draw(S,roll,slot,SMALL,SMALL*9/16,false);
      if(!asked) return null;
      for(const other of asked) if(S.on.thing(other)?.kind==='camera') S.shown.add(other);
    }
  }
  return roll;
}
function shot(slot,beat,w=1280,h=720,playing=false) {
  if(taking){taking.asked.add(slot);return taking.was?.get(slot)||null;}
  const S=set();
  if(!S?.on || S.on.thing(slot)?.kind!=='camera') return null;
  const frame=C.frameAt(beat,S.on.bpm), key=playing?'live':'still';
  // A stopped monitor can read the last print without invalidating it.
  if(playing && S.still?.frame===frame && S.still.images.has(slot))
    return S.still.images.get(slot);
  let roll=S[key];
  const width=Math.max(w,h);
  if(roll?.frame!==frame){
    const delta=frame-roll?.frame;
    const previous=delta>0 && delta<=(playing?DEEP:1) ? roll : null;
    roll=S[key]=advance(previous,frame);
    roll.seek=!previous && !playing;
    roll.lastDemand=previous?.demand;
  }
  roll.demand.set(slot,Math.max(width,roll.demand.get(slot)||0));
  if(roll.images.has(slot)) return roll.images.get(slot);
  // A small monitor may get here before the lab. Budget the next field
  // from actual requests, never from the size of the last allocation.
  const size=playing && width<=384 ? Math.max(width,roll.lastDemand?.get(slot)||0) : width;
  const pending=new Set([slot]);
  for(const id of pending){
    if(id!==slot && roll.images.has(id)) continue;
    const wide=id===slot?size:roll.lastDemand?.get(id)||Math.min(size,SMALL);
    const asked=draw(S,roll,id,wide,Math.round(wide*9/16),playing);
    if(!asked) return null;
    for(const other of asked) if(S.on.thing(other)?.kind==='camera'){
      pending.add(other);
      if(!playing) S.shown.add(other);
    }
    if(roll.seek && asked.size && S.shown.size){
      const previous=warm(S,frame);
      if(!previous) return null;
      roll.previous=previous.images;
      roll.seek=false;
      if(!draw(S,roll,id,wide,Math.round(wide*9/16),false)) return null;
    }
  }
  return roll.images.get(slot);
}

// Called only after optics has clipped the screen to the viewer. A nested
// request samples the old field without opening another stage or reader.
/** @param {number} slot @param {()=>void} [wake] */
function preview(slot,wake) {
  if(taking) return C.taking && stage?.on.thing(slot)?.kind==='camera' ? shot(slot,0) : null;
  if(doc.hidden) return null;
  const live=C.live();
  if(live?.on.thing(slot)?.kind!=='camera') return null;
  const f=film('camera:'+slot);
  if(f.state==='opening') {
    if(wake && f.waitingFor!==wake) {
      f.waitingFor=wake;
      f.opened.then(()=>{f.waitingFor=null;wake();});
    }
    return null;
  }
  if(f.state!=='ready') return null;
  const c=shot(slot,live.pos/4,384,216,true);
  if(stage?.stand.waits) wake?.();
  return c;
}

const films = new Map(), called = slot => { const s = table(), t = s && root.S88Tabletop.at(s, slot); return t ? root.S88Tabletop.called(s, t) : msg('optics-film-name'); };
/** a film as footage.js has them. shot(beat, w, h, playing): the picture at a beat, which is what the video engine and a monitor ask for */
/** @param {string} ref */
function film(ref) {
  const was = films.get(ref); if (was) { if (was.state === 'ready' && !here()) was.open(); return was; } const slot = slotOf(ref);
  const f = { id: ref, camera: true, state: 'opening', trouble: '', opened: null, get card() { return { id: ref, name: called(slot), w: 1280, h: 720, fps: C.FPS, secs: LONG }; }, get secs() { return LONG; }, get w() { return 1280; }, get h() { return 720; },
    open() { f.state = 'opening'; f.opened = come().then(() => { f.state = 'ready'; }, e => { f.state = 'lost'; f.trouble = String(e.message || e); }); },
    shot: (beat, w = 1280, h = 720, playing = false) => { const c = shot(slot, beat, w, h, playing); return c && { image: c, w: c.width, h: c.height, i: C.frameAt(beat, bpm()) }; },
    waits: () => !!stage?.stand.waits, has: () => f.state === 'ready', at: at => f.shot(at * bpm() / 60, 640, 360), exact: async at => { await f.opened; for (let i = 0; i < 100; ++i) { const s = f.shot(at * bpm() / 60); if (s && !stage?.stand.waits) return s; await new Promise(ok => setTimeout(ok, 50)); } return null; }, close() {} };
  films.set(ref, f); f.open(); return f;
}
/** every film there can be in this song: [{ ref, name }] */
const list = () => { const s = table(); return !s ? [] : s.things.filter(t => t.kind === 'camera').map(t => ({ ref: 'camera:' + t.slot, name: root.S88Tabletop.called(s, t) })); };
root.S88RoomFilm = { preview, film, list, slotOf, DEEP, waits: () => !!stage?.stand.waits, /** (the tests) */ stage: () => stage };
if (root.S88Footage) root.S88Footage.cameraFilm = film;
})(window);
