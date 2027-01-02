// A STUDIO AS A TRACK'S INSTRUMENT, drawn (docs/STUDIO-INSTRUMENTS.md): the studio's own page, open on what the track keeps of it, so
// that what is changed in it is an edit of the song. It is in a page of its own (ui/room.html#track:2), which ui/room-face.js frames.
// What an instrument is, and what the engine is given, is ui/os/core/hosts.js. Defines window.S88TrackStudio: async mount(el, t).
(function (root) {
'use strict';
// A framed instrument installs a private document in this room.
const up = root.parent;
const H = () => up.S88Hosts, Doc = () => up.S88Doc, M = () => up.S88, clone = x => JSON.parse(JSON.stringify(x));
let gone = false;
let T = -1, wrote = '', seal = 0, page = null, def = '';
const at = () => { const a = H().at(M().song, T); return a && a.kind === 'studio' && a.id === def ? a : null; };
function write(state, label, merge = 'drag') { const text = JSON.stringify(state), a = at(); if (!a || text === JSON.stringify(a.host.state)) return; wrote = text; up.S88C.exec('instrument.state', { t: T, state: root.parent.structuredClone(state) }, { label, merge: merge ? 'host ' + T + ' ' + merge : undefined }); clearTimeout(seal); seal = setTimeout(() => Doc().seal && Doc().seal(), 600); }
const faces = {
  drone: el => root.S88DroneLab.mount(el, { hosted: { t: T, state: () => clone(at().host.state), status: () => { const st = M().status, i = H().partOf(T, 0); return st && i >= 0 ? { meters: st.meters, drone: st.drone && st.drone[i] } : null; } } }),
  builder: el => root.S88MachineBuilderPage.mount(el, { hosted: { t: T, now: () => { const st = M().status, i = H().partOf(T, 0); return (st && i >= 0 && st.fourth && st.fourth[i]) || null; }, touch: (wheel, turn, far) => up.S88C.exec('builder.touch', { t: T, wheel, turn, far }) } }),
  s85: el => root.S88Stellate85.mount(el, { stopPlayback: () => up.S88C.exec('transport.stop'), hosted: { state: () => at().host.state.piece, changed: (p, label, merge) => write({ ...clone(at().host.state), piece: p }, label, merge || '') } }),
  frame: el => framed(el),
};
/** a studio with a song of its own: its page, on a kernel; the song read from the state, and written back to it. One put together
 * from parts (surface "sdk") is drawn on whatever song it is given: a kernel is opened for it */
async function framed(el) {
  const a = at(), R = root.S88StudioRunner, id = a.def.frame.id; let timer = 0, w = null;
  const copy = () => { timer = 0; const now = at(); if (!w || !now) return; const s = clone(w.S88.song); delete s.s85; write({ ...clone(now.host.state), song: s }, a.def.title, 'song'); };
  const ready = k => { if (gone || !k) return; w = k; page = k; const st = at().host.state; if (st.song) w.S88C.exec('song.load', { song: clone(st.song), fresh: true }); else copy(); w.S88Doc.listeners.push(() => { clearTimeout(timer); timer = setTimeout(copy, 250); }); };
  root.addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); copy(); } }, true);
  /** @type {any} */ const host = { window: true, draft: false, taken: () => {}, again: () => framed(el) }, src = await root.fetch('spl/studios/' + id + '.spl').then(r => r.text());
  if (gone) return;
  if (!/surface: *"sdk"/.test(src)) { await R.mountRoom(el, { id, title: a.def.title }, host); return ready((a.def.frame.kind === 'studio' ? root.S88LoopStudio : root.S88LessonRoom).kernel); }
  const n = await root.S88Kernel.open({ sound: true }).ready;
  if (gone) return;
  await n.S88C.exec('studio.open', { name: id });
  if (gone) return;
  const P = n.S88App.sdk;
  ready(n);
  Object.assign(host, { getSong: () => n.S88.song, playNote: (t, m, ms) => n.S88C.exec('keys.hear', { t, notes: [m], ms }), setTrackParam: (track, param, v) => P.paramSet({ track, param }, v), togglePlay: () => { const on = !n.S88App.playing(); if (on) n.S88.start(); n.S88C.exec(on ? 'transport.play' : 'transport.stop'); return on; } });
  await R.mountRoom(el, { id, title: a.def.title }, host);
}
/** the song moved under it: an undo, a preset, a knob turned somewhere else */
function refresh() { const a = at(); if (!a) return; const text = JSON.stringify(a.host.state); if (text === wrote) return; wrote = text;
  if (a.def.face === 'drone') root.S88DroneLab.refresh(); else if (a.def.face === 'builder') return; else if (a.def.face === 's85') faces.s85(document.getElementById('room')); else if (page && a.host.state.song && JSON.stringify(page.S88.song) !== JSON.stringify(a.host.state.song)) page.S88C.exec('song.load', { song: clone(a.host.state.song), fresh: true }); }
async function mount(el, t) {
  T = t;
  const a = H().at(M().song, t);
  if (!a || a.kind !== 'studio') throw new Error('This track has no studio on it');
  def = a.id;
  wrote = JSON.stringify(a.host.state);
  el.replaceChildren();
  el.style.cssText = a.def.face === 'builder' ? '' : 'padding: 14px; box-sizing: border-box'; // (a bench goes to the edges)
  // The parent document outlives this window, including a late mount.
  const heard = () => Promise.resolve().then(() => { if (!gone) refresh(); });
  root.addEventListener('pagehide', () => {
    gone = true;
    root.S88StudioRunner.stopAll(el);
    const list = Doc().listeners, i = list.indexOf(heard);
    if (i >= 0) list.splice(i, 1);
  }, { capture: true, once: true });
  await faces[a.def.face](el);
  if (!gone) Doc().listeners.push(heard);
}
root.S88TrackStudio = { mount };
})(window);
