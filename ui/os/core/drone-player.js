// The Drone Lab's sound on an engine of its own (S88Web.engine), so the project plays on. It plays the lab's state in the song
// (lab-store.js), follows every change to it, a script's too, and holds the note until it is stopped. A page that keeps the state
// itself (a track's instrument, a plug-in) gives it by `source`. It needs a browser: with none, start() says so.
// Defines window.S88DronePlayer { run, busy, say, start(), stop(), push(), progress(), now(), inside(), able(), source, changed, other }.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const D = root.S88DroneVoices, Store = root.S88LabStore; if (!D) return;
/** @param {unknown} v @returns {v is DroneLiveSnapshot} */
const isDroneSnapshot = v => typeof v === 'object' && v !== null && !Array.isArray(v);
/** @param {unknown} s @returns {DroneLiveSnapshot | null} */
const snapshotOf = s => {
  if (!s || typeof s !== 'object' || !('drone' in s)) return null;
  const d = s.drone;
  if (!d) return null;
  if (Array.isArray(d)) return isDroneSnapshot(d[0]) ? d[0] : null;
  return isDroneSnapshot(d) ? d : null;
};
/** @param {unknown} v @returns {v is DroneEngineHandle} */
const isEngine = v => typeof v === 'object' && v !== null && 'call' in v && typeof v.call === 'function' && 'dispose' in v && typeof v.dispose === 'function' && 'node' in v && 'context' in v;
/** @type {S88DronePlayerApi} */
const P = {
  run: null, busy: false, say: '', source: null, changed: null, other: null, moved: null, told: 0,
  able: () => !!(root.S88Web && root.S88Web.engine && root.AudioContext),
  /** what the engine says of the drone now (the lab's own, or, as a track's instrument, the song's: other), or null */
  now: () => {
    const r = P.run || (P.other && P.other());
    const s = r && r.status;
    if (!s) return null;
    if (P.run) return Array.isArray(s.drone) ? (s.drone[0] ?? null) : null;
    return Array.isArray(s.drone) ? (s.drone[0] ?? null) : (s.drone ?? null);
  },
  /** how far its move has come, 0..1; kept when the sound stops, and it goes on from there */
  progress: () => {
    const t = st().travel, n = P.now();
    if (!t) { P.moved = null; return 1; }
    if (n && n.moved !== undefined && n.moved >= 0 && P.told === t.n) P.moved = { n: t.n, x: n.moved };
    return P.moved && P.moved.n === t.n ? P.moved.x : 0;
  },
  /** inside the lab's own engine: { lfo, bands } as M.watch's 'drone' has them for a track (ui/bridge.js), or null. Each call asks for the
   * next reading, and a second after the last call the engine is told to stop measuring */
  inside: () => {
    const r = P.run; if (!r) return null;
    clearTimeout(r.leave);
    r.leave = setTimeout(() => { const id = r.eye; r.eye = r.inside = null; if (id != null && id >= 0 && P.run === r) r.engine.call('tapStop', id); }, 1000);
    if (r.eye == null) {
      r.eye = -1;
      r.engine.call('tapWatch', 0, 0, -1, KIND).then(w => {
        const id = typeof w === 'object' && w !== null && 'id' in w && typeof w.id === 'number' ? w.id : -1;
        if (r.eye === -1) r.eye = id; else if (id >= 0) r.engine.call('tapStop', id);
      });
    } else if (r.eye >= 0 && !r.asked) {
      r.asked = true;
      r.engine.call('tapPack', r.eye).then(text => {
        r.asked = false;
        const x = floats(typeof text === 'string' ? text : '');
        if (x) { r.inside = { lfo: x.subarray(0, 48), bands: x.subarray(48) }; r.heard = Date.now(); }
      });
    }
    return r.inside && r.heard !== undefined && Date.now() - r.heard < 200 ? r.inside : null;
  },
  start: async () => {
    if (P.run || P.busy) return true;
    const webEngine = root.S88Web && root.S88Web.engine;
    if (!webEngine) return false;
    const job = {}; P.busy = job; P.say = ''; head();
    /** @type {DroneEngineHandle | null} */ let engine = null;
    try {
      /** @type {DronePlayerRun | null} */ let runRef = null;
      const rawEng = await webEngine({
        status: s => {
          if (!runRef) return;
          const snap = snapshotOf(s);
          runRef.status = snap ? { drone: [snap] } : null;
        },
        failed: () => { if (P.run && P.run === runRef) { P.run = null; P.say = 'The sound stopped. Press PLAY to start it again.'; head(); } },
      });
      if (!isEngine(rawEng)) throw new Error('engine');
      engine = rawEng;
      if (P.busy !== job) { engine.dispose(); return false; } // (left, or stopped, while it loaded)
      const ac = engine.context, song = D.song(resumed()), curBpm = bpm(); song.bpm = curBpm;
      const gain = ac.createGain(), split = ac.createChannelSplitter(2);
      const tap = (/** @type {number} */ size, /** @type {number} */ smooth) => { const a = ac.createAnalyser(); a.fftSize = size; a.smoothingTimeConstant = smooth; return a; };
      gain.gain.value = 0; engine.node.connect(gain); gain.connect(ac.destination); gain.connect(split);
      const whole = tap(32768, 0.55), left = tap(4096, 0), right = tap(4096, 0);
      gain.connect(whole); split.connect(left, 0); split.connect(right, 1);
      /** @type {DronePlayerRun} */
      const run = {
        status: null, pending: 0, preset: st().preset, bpm: curBpm, note: D.root(st()),
        engine, gain, ac, whole, left, right,
        db: new Float32Array(whole.frequencyBinCount), bins: new Uint8Array(whole.frequencyBinCount),
        l: new Float32Array(4096), r: new Float32Array(4096), mono: new Float32Array(4096),
      };
      runRef = run;
      if ((await engine.call('setSong', JSON.stringify(song), 1)) !== true) throw new Error('song');
      if (P.busy !== job) { engine.dispose(); return false; }
      engine.call('transport', { mode: 'PATTERN' }); engine.call('play'); // (the clock, for the inserts and LFOs that keep time)
      engine.call('noteOn', 0, run.note, 100);
      gain.gain.setTargetAtTime(1, ac.currentTime, 0.12);
      P.run = run; P.busy = false; P.push();
    } catch (e) {
      if (engine) engine.dispose();
      if (P.busy === job) { P.busy = false; P.say = 'The sound did not start. Press PLAY to try again.'; }
      (root.S88Faults || console).error('the sound did not start', e);
    }
    head(); return !!P.run;
  },
  stop: () => {
    P.progress(); // (kept)
    P.busy = false;
    const r = P.run; P.run = null;
    if (r) {
      clearTimeout(r.pending); clearTimeout(r.leave);
      r.gain.gain.cancelScheduledValues(r.ac.currentTime); r.gain.gain.setTargetAtTime(0, r.ac.currentTime, 0.06);
      setTimeout(() => { r.engine.dispose(); r.gain.disconnect(); }, 500);
    }
    head();
  },
  // the state moved: the engine told, about 30 times a second at most
  push: () => { const r = P.run; if (r && !r.pending) r.pending = setTimeout(send, 30); },
};
/** @param {unknown} v @returns {v is DroneLabState} */
const isDroneState = v => typeof v === 'object' && v !== null && 'voices' in v && 'inserts' in v && 'stops' in v;
/** @returns {DroneLabState} */
const st = () => {
  if (P.source) return P.source();
  const fn = 'state' in Store && typeof Store.state === 'function' ? Store.state : null;
  const raw = fn ? fn.call(Store, 'drone') : null;
  return isDroneState(raw) ? raw : D.preset('cab55');
};
const bpm = () => (root.S88.song && root.S88.song.bpm) || 120;
const head = () => { if (P.changed) P.changed(); };
const KIND = 5, HEAD = 24; // (TAP_DRONE and the head of a reading: src/stellate88/Taps.h)
/** @param {string} text @returns {Float32Array | null} */
const floats = text => {
  if (!text) return null;
  const s = atob(text), b = Uint8Array.from(s, c => c.charCodeAt(0));
  return b[4] === KIND && ((b[6] ?? 0) & 1) && b.length >= HEAD + 61 * 4 ? new Float32Array(b.buffer, HEAD, 61) : null;
};
const resumed = () => { const s = st(), x = P.progress(); if (s.travel) P.told = s.travel.n; return s.travel ? { ...s, travel: { ...s.travel, at: x } } : s; };
function send() {
  const r = P.run, s = st(); if (!r) return; r.pending = 0;
  const values = D.told(s), n = D.root(s); if (r.bpm !== bpm()) values.push([['bpm'], r.bpm = bpm()]);
  if (r.preset !== s.preset) { r.preset = s.preset; if (!s.weight) { r.engine.call('noteOff', 0, r.note, 64); r.note = -1; r.pending = setTimeout(send, 60); return; } } // (another program starts on its own note: no glide from the last)
  r.engine.call('setValues', values); const t = s.travel; if (t && P.told !== t.n) setTimeout(() => { P.told = t.n; }, 150); // (what the engine says is of the move before for a moment)
  if (n !== r.note) { r.engine.call('noteOn', 0, n, 100); if (r.note >= 0) r.engine.call('noteOff', 0, r.note, 64); r.note = n; } // (the new key first: the note glides)
}
if (root.S88Doc) {
  /** @type {unknown} */
  let was = null;
  root.S88Doc.listeners.push(() => { if (P.source) return; const r = Store.raw('drone'), b = bpm(); if (P.run && (r !== was || P.run.bpm !== b)) P.push(); was = r; });
}
root.S88DronePlayer = P;
})(typeof window !== 'undefined' ? window : globalThis);
