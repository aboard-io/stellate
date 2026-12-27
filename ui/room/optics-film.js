// WHAT A CAMERA IN THE ROOM FILMS, FOR WHOEVER SHOWS A PICTURE (docs/ROOM-PLAN.md, 2). A film's name is camera:SLOT, the thing on the song's
// Table it is taken with: a camera, or a kaleidoscope by itself. It is a film as those of ui/os/video/footage.js are, and that hands it out, so
// the video track, the Visual Lab, a clip's slot and an export have it like any other. But it is not kept anywhere: its picture at a beat is drawn
// when it is asked for, from the song and that beat alone (shot(beat)), so it is the same played, jumped to and exported.
// What only the engine knows (a marble that rolls, a pendulum, a stick on its way down) stands still in it: that is not a function of the beat.
// The room is drawn a second time here, on one canvas that nobody sees, for all cameras: made when a film is first asked for, given back when
// none has been for a while. Defines window.S88RoomFilm.
(function (root) {
'use strict';
const doc = root.document, msg = (id, a) => root.S88L10n?.t(id, a) || id, REF = /^camera:(\d+)$/, LONG = 8, IDLE = 60000;
const PARTS = ['tape-studio.js', 'tape-stuffs.js', 'tape-materials.js', 'tape-batch.js', 'tape-room.js', 'room/optics.js', 'room/optics-gl.js', 'table/throw.js', 'table/stand.js', 'table/works.js', 'table/piano-life.js', 'table/piano-roll.js', 'table/throw-hand.js'];
const got = new Map(), script = f => got.get(f) || got.set(f, new Promise((ok, no) => { const s = doc.createElement('script'); s.src = f; s.async = false; s.onload = ok; s.onerror = () => { got.delete(f); no(new Error(f)); }; doc.head.append(s); })).get(f);
let ready = false, coming = null, stage = null, idle = 0;
const slotOf = ref => { const m = REF.exec(ref || ''); return m ? +m[1] : -1; };
/** the song's own things, all that is needed to draw them */
const parts = () => { const O = root.S88Tabletop, t = root.S88.song.tracks.find(q => q.host?.id === 'tabletop'), s = t && O.state(t.host.state); return [...new Set((s?.things || []).map(q => `table/things/${q.kind}/look.js`))]; };
const come = () => { const more = parts().filter(f => !got.has(f)); if (ready && !more.length) return coming; return (coming = Promise.resolve(root.S88Later?.sure?.()).then(() => Promise.all([...PARTS, ...parts()].map(script))).then(() => { ready = true; })); };
const here = () => ready && parts().every(f => got.has(f));

const make = () => {
  const canvas = doc.createElement('canvas'); canvas.width = 640; canvas.height = 360; const room = root.S88TapeRoom.make(canvas), stand = root.S88TableStand.make(room, root.S88Tabletop); room.sun(0);
  return { canvas, room, stand, of: null, last: '', on: null, end() { room.end(); } };
};
/** one picture: slot's, at a beat of the song, so many points across. The canvas it is on, or null (there is no such camera, or it waits for its looks) */
function shot(slot, beat, w = 1280, h = 720, playing = false) {
  const O = root.S88RoomOptics, song = root.S88.song; if (!here() || !song) return null; clearTimeout(idle); idle = setTimeout(() => { stage?.end(); stage = null; }, IDLE);
  const S = stage || (stage = make()), key = [song.tracks, song.optics, song.bpm, song.tapeTable]; if (!S.of || key.some((v, i) => v !== S.of[i])) { S.of = key; S.on = O.at(song); S.last = ''; if (S.on) { const s = S.on.state, tape = root.S88App?.tabletopTape?.(s)?.tape; S.room.table(tape ? { ...tape, light: s.light, room: s.room } : { things: [], heads: [], way: [], light: s.light, room: s.room }); S.stand.table(s); } }
  if (!S.on?.thing(slot)) return null; const pos = Math.max(0, beat * 4), is = [slot, pos, w, h].join(); if (S.last === is && !S.stand.waits) return S.canvas;
  if (S.canvas.width !== w || S.canvas.height !== h) { S.canvas.width = w; S.canvas.height = h; }
  const tell = (on, p) => { S.stand.now(on.told(p), p * 15 / on.bpm, 1000, false); }; tell(S.on, pos); const was = O.scene; O.scene = { on: S.on, pos };
  try { const g = S.room.glass(true); g.shoot(slot, S.on, pos, [w, h], tell, 640, playing); S.last = S.stand.waits ? '' : is; } finally { O.scene = was; }
  return S.canvas;
}

const films = new Map();
/** a film as footage.js has them. shot(beat, size): the picture at a beat, which is what the video engine asks for */
function film(ref) {
  const was = films.get(ref); if (was) { if (was.state === 'ready' && !here()) was.open(); return was; } const slot = slotOf(ref);
  const f = { id: ref, camera: true, state: 'opening', trouble: '', opened: null, get card() { return { id: ref, name: called(slot), w: 1280, h: 720, fps: 30, secs: LONG }; }, get secs() { return LONG; }, get w() { return 1280; }, get h() { return 720; },
    open() { f.state = 'opening'; f.opened = come().then(() => { f.state = 'ready'; }, e => { f.state = 'lost'; f.trouble = String(e.message || e); }); },
    shot: (beat, w = 1280, h = 720, playing = false) => { const c = shot(slot, beat, w, h, playing); return c && { image: c, w: c.width, h: c.height, i: Math.round(beat * 96) }; },
    waits: () => !!stage?.stand.waits, has: () => f.state === 'ready', at: at => f.shot(at * bpm() / 60, 640, 360), exact: async at => { await f.opened; for (let i = 0; i < 100; ++i) { const s = f.shot(at * bpm() / 60); if (s && !stage?.stand.waits) return s; await new Promise(ok => setTimeout(ok, 50)); } return null; }, close() {} };
  films.set(ref, f); f.open(); return f;
}
const bpm = () => Number(root.S88.song?.bpm) || 120;
const called = slot => { const s = table(), t = s && root.S88Tabletop.at(s, slot); return t ? root.S88Tabletop.called(s, t) : msg('optics-film-name'); };
const table = () => { const t = root.S88.song?.tracks.find(q => q.host?.id === 'tabletop'); return t ? root.S88Tabletop.state(t.host.state) : null; };
/** every film there can be in this song: [{ ref, name }] */
const list = () => { const s = table(); return !s ? [] : s.things.filter(t => t.kind === 'camera' || t.kind === 'kaleidoscope').map(t => ({ ref: 'camera:' + t.slot, name: root.S88Tabletop.called(s, t) })); };
root.S88RoomFilm = { film, list, slotOf, waits: () => !!stage?.stand.waits, /** (the tests) */ stage: () => stage };
})(window);
