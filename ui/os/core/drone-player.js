// The Drone Lab's sound on an engine of its own (S88Web.engine), so the project plays on. It plays the lab's state in the song
// (lab-store.js), follows every change to it, a script's too, and holds the note until it is stopped. A page that keeps the state
// itself (a track's instrument, a plug-in) gives it by `source`. It needs a browser: with none, start() says so.
// Defines window.S88DronePlayer { run, busy, say, start(), stop(), push(), progress(), now(), inside(), able(), source, changed, other }.
(function (/** @type {any} */ root) {
'use strict';
const D = root.S88DroneVoices, Store = root.S88LabStore; if (!D) return;
/** @type {any} */
const P = { run: null, busy: false, say: '', source: null, changed: null, other: null, moved: null, told: 0 };
const st = () => (P.source ? P.source() : Store.state('drone')), bpm = () => (root.S88.song && root.S88.song.bpm) || 120, head = () => { if (P.changed) P.changed(); };
P.able = () => !!(root.S88Web && root.S88Web.engine && root.AudioContext);
/** what the engine says of the drone now (the lab's own, or, as a track's instrument, the song's: other), or null */
P.now = () => { const r = P.run || (P.other && P.other()), s = r && r.status; return (s && (P.run ? s.drone && s.drone[0] : s.drone)) || null; };
/** how far its move has come, 0..1; kept when the sound stops, and it goes on from there */
P.progress = () => { const t = st().travel, n = P.now(); if (!t) { P.moved = null; return 1; } if (n && n.moved >= 0 && P.told === t.n) P.moved = { n: t.n, x: n.moved }; return P.moved && P.moved.n === t.n ? P.moved.x : 0; };
/** inside the lab's own engine: { lfo, bands } as M.watch's 'drone' has them for a track (ui/bridge.js), or null. Each call asks for the
 * next reading, and a second after the last call the engine is told to stop measuring */
P.inside = () => {
  const r = P.run; if (!r) return null;
  clearTimeout(r.leave); r.leave = setTimeout(() => { const id = r.eye; r.eye = r.inside = null; if (id >= 0 && P.run === r) r.engine.call('tapStop', id); }, 1000);
  if (r.eye == null) { r.eye = -1; r.engine.call('tapWatch', 0, 0, -1, KIND).then((/** @type {any} */ w) => { const id = w ? w.id : -1; if (r.eye === -1) r.eye = id; else if (id >= 0) r.engine.call('tapStop', id); }); }
  else if (r.eye >= 0 && !r.asked) { r.asked = true; r.engine.call('tapPack', r.eye).then((/** @type {any} */ text) => { r.asked = false; const x = floats(text); if (x) { r.inside = { lfo: x.subarray(0, 48), bands: x.subarray(48) }; r.heard = Date.now(); } }); }
  return r.inside && Date.now() - r.heard < 200 ? r.inside : null;
};
const KIND = 5, HEAD = 24; // (TAP_DRONE and the head of a reading: src/stellate88/Taps.h)
const floats = (/** @type {any} */ text) => { if (!text) return null; const s = atob(text), b = Uint8Array.from(s, c => c.charCodeAt(0)); return b[4] === KIND && b[6] & 1 && b.length >= HEAD + 61 * 4 ? new Float32Array(b.buffer, HEAD, 61) : null; };
const resumed = () => { const s = st(), x = P.progress(); if (s.travel) P.told = s.travel.n; return s.travel ? { ...s, travel: { ...s.travel, at: x } } : s; };
P.start = async () => {
  if (P.run || P.busy) return true;
  /** @type {any} */ const job = {}; P.busy = job; P.say = ''; head();
  /** @type {any} */ let engine = null;
  try {
    /** @type {any} */ const run = { status: null, pending: 0, preset: st().preset };
    engine = await root.S88Web.engine({ status: (/** @type {any} */ s) => { run.status = s; }, failed: () => { if (P.run === run) { P.run = null; P.say = S88L10n.t('ui-drone-player-the-sound-stopped-press-play-to-notice'); head(); } } });
    if (P.busy !== job) { engine.dispose(); return false; } // (left, or stopped, while it loaded)
    const ac = engine.context, song = D.song(resumed()); song.bpm = run.bpm = bpm(); run.note = D.root(st());
    const gain = ac.createGain(), split = ac.createChannelSplitter(2), tap = (/** @type {number} */ size, /** @type {number} */ smooth) => { const a = ac.createAnalyser(); a.fftSize = size; a.smoothingTimeConstant = smooth; return a; };
    gain.gain.value = 0; engine.node.connect(gain); gain.connect(ac.destination); gain.connect(split);
    Object.assign(run, { engine, gain, ac, whole: tap(32768, 0.55), left: tap(4096, 0), right: tap(4096, 0) });
    gain.connect(run.whole); split.connect(run.left, 0); split.connect(run.right, 1);
    run.db = new Float32Array(run.whole.frequencyBinCount); run.bins = new Uint8Array(run.whole.frequencyBinCount);
    run.l = new Float32Array(4096); run.r = new Float32Array(4096); run.mono = new Float32Array(4096);
    if ((await engine.call('setSong', JSON.stringify(song))) !== true) throw new Error('song');
    if (P.busy !== job) { engine.dispose(); return false; }
    engine.call('transport', { mode: 'PATTERN' }); engine.call('play'); // (the clock, for the inserts and LFOs that keep time)
    engine.call('noteOn', 0, run.note, 100);
    gain.gain.setTargetAtTime(1, ac.currentTime, 0.12);
    P.run = run; P.busy = false; P.push();
  } catch (e) {
    if (engine) engine.dispose();
    if (P.busy === job) { P.busy = false; P.say = S88L10n.t('ui-drone-player-the-sound-did-not-start-press-notice'); }
    (root.S88Faults || console).error('the sound did not start', e);
  }
  head(); return !!P.run;
};
P.stop = () => {
  P.progress(); // (kept)
  P.busy = false;
  const r = P.run; P.run = null;
  if (r) {
    clearTimeout(r.pending); clearTimeout(r.leave);
    r.gain.gain.cancelScheduledValues(r.ac.currentTime); r.gain.gain.setTargetAtTime(0, r.ac.currentTime, 0.06);
    setTimeout(() => { r.engine.dispose(); r.gain.disconnect(); }, 500);
  }
  head();
};
// the state moved: the engine told, about 30 times a second at most
P.push = () => { const r = P.run; if (r && !r.pending) r.pending = setTimeout(send, 30); };
function send() {
  const r = P.run, s = st(); if (!r) return; r.pending = 0;
  const values = D.told(s), n = D.root(s); if (r.bpm !== bpm()) values.push([['bpm'], r.bpm = bpm()]);
  if (r.preset !== s.preset) { r.preset = s.preset; if (!s.weight) { r.engine.call('noteOff', 0, r.note, 64); r.note = -1; r.pending = setTimeout(send, 60); return; } } // (another program starts on its own note: no glide from the last)
  r.engine.call('setValues', values); const t = s.travel; if (t && P.told !== t.n) setTimeout(() => { P.told = t.n; }, 150); // (what the engine says is of the move before for a moment)
  if (n !== r.note) { r.engine.call('noteOn', 0, n, 100); if (r.note >= 0) r.engine.call('noteOff', 0, r.note, 64); r.note = n; } // (the new key first: the note glides)
}
if (root.S88Doc) { /** @type {any} */ let was = null; root.S88Doc.listeners.push(() => { if (P.source) return; const r = Store.raw('drone'), b = bpm(); if (P.run && (r !== was || P.run.bpm !== b)) P.push(); was = r; }); }
root.S88DronePlayer = P;
})(typeof window !== 'undefined' ? window : globalThis);
