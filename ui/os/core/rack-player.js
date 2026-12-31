// A lab that is a rack, heard: the rack stands on a track of the song and one key at a time is held. A note struck lets the last one
// go. Whether it is on is not in the song. The West Distributor holds one note, since its rack plays by itself; a page of the
// Synthbook goes round its riff or its steps. (A native plug-in plays the West Distributor itself: ui/west-distributor.js.)
// What goes round is played by a sequencer, so that its accents, slides and chords are true: an engine of the lab's own
// (S88Web.engine) with a song of that track alone, told of every change to it as it happens. The project's own transport is left
// alone. Where there is no such engine (node, a native app) the same notes are struck by a clock here, on the track.
// of(id, o) makes a lab's player, of(id) finds it. o: { rack() {path, name}, track() the track it is on or -1, dial(graph)? the rack
// set as the lab is, kit()? its sound is a drum kit, no rack, round()? {notes, len, bpm} what it goes round while it is on, or null,
// solo()? the song that plays that, drone()? the note it holds when it goes round nothing }
// Defines window.S88RackPlayer { of }: a player is { on, held, step, changed, build(), play(note, vel), off(), stop(), own(), wave(track) }.
(function (root) {
'use strict';
const Store = root.S88LabStore; if (!Store) return;
/** @param {unknown} v @returns {v is DroneEngineHandle} */
const isEngine = v => typeof v === 'object' && v !== null && 'call' in v && typeof v.call === 'function' && 'dispose' in v && typeof v.dispose === 'function' && 'node' in v && 'context' in v;
/** @param {unknown} v @returns {v is { RACK: string, track: () => number, dial: (g: MicroGraph, s: unknown) => void }} */
const isWestLab = v => typeof v === 'object' && v !== null && 'RACK' in v && typeof v.RACK === 'string' && 'track' in v && typeof v.track === 'function' && 'dial' in v && typeof v.dial === 'function';
/** @param {RackPlayerSpec} o @returns {RackPlayerInstance} */
const make = o => {
  /** @type {ReturnType<typeof setTimeout> | number} */ let timer = 0;
  let due = 0;
  /** @type {object | null} */ let job = null;
  /** @type {RackPlayerHeld[]} */ let down = [];
  const head = () => { if (P.changed) P.changed(); };
  const off = () => { const l = down; down = []; P.held = null; for (const h of l) root.S88.noteOff(h.t, h.n); };
  const strike = (/** @type {number} */ note, /** @type {number} */ vel, until = Infinity) => { const t = o.track(); if (t < 0) return false; root.S88.noteOn(t, note, vel); P.held = { t, n: note, at: Date.now(), until }; down.push(P.held); return true; };
  // ---------------------------------------------------------------- its own engine
  const able = () => !!(o.solo && root.S88Web && root.S88Web.engine && root.AudioContext && root.S88.songForEngine);
  const text = () => { const s = o.solo ? o.solo() : null; return s && root.S88.songForEngine ? root.S88.songForEngine(s) : null; };
  const start = async () => {
    const mine = job = {}, webEngine = root.S88Web?.engine;
    if (!webEngine) return;
    /** @type {DroneEngineHandle | null} */ let engine = null;
    try {
      /** @type {RackPlayerRun | null} */ let runRef = null;
      const rawEng = await webEngine({
        status: s => {
          if (!runRef || P.run !== runRef || !s || typeof s !== 'object' || !('transport' in s)) return;
          const x = s.transport;
          if (!x || typeof x !== 'object' || !('playing' in x) || !x.playing || !('posSteps' in x) || typeof x.posSteps !== 'number') return;
          const k = Math.floor(x.posSteps) % runRef.len;
          if (k !== P.step) { P.step = k; head(); }
        },
        failed: () => { if (runRef && P.run === runRef) { P.run = null; P.on = false; P.step = -1; P.say = 'The sound stopped. Press POWER to start it again.'; head(); } },
      });
      if (!isEngine(rawEng)) throw new Error('engine');
      engine = rawEng;
      const song = job === mine && text(); if (!song) { engine.dispose(); return; } const ac = engine.context;
      const gain = ac.createGain(), tap = ac.createAnalyser(); tap.fftSize = 2048;
      engine.node.connect(gain); gain.connect(tap); gain.connect(ac.destination);
      const roundNow = o.round ? o.round() : null;
      /** @type {RackPlayerRun} */
      const run = { engine, gain, tap, x: new Float32Array(2048), text: song, was: JSON.parse(song), len: roundNow?.len || 16, pending: 0 };
      runRef = run;
      if ((await engine.call('setSong', song)) !== true) throw new Error('song'); if (job !== mine) { engine.dispose(); return; }
      engine.call('transport', { mode: 'PATTERN' }); engine.call('play'); P.run = run; push();
    } catch (e) { if (engine) engine.dispose(); if (job === mine) { P.on = false; P.say = 'The sound did not start. Press POWER to try again.'; } (root.S88Faults || console).error('the sound did not start', e); }
    if (job === mine) job = null; head();
  };
  const quit = () => { job = null; const r = P.run; P.run = null; if (!r) return; clearTimeout(r.pending); const ac = r.engine.context; r.gain.gain.setTargetAtTime(0, ac.currentTime, 0.03); setTimeout(() => { r.engine.dispose(); r.gain.disconnect(); }, 250); };
  // the lab, or its track, moved: only what changed is said, some 60 times a second at most
  const send = () => {
    const r = P.run; if (!r) return; r.pending = 0; const now = text(); if (!now) { if (o.track() < 0) P.stop(); else { quit(); P.step = -1; head(); } return; } if (now === r.text) return;
    /** @type {Song} */
    const is = JSON.parse(now);
    const edits = root.S88.editsBetween && root.S88.editsBetween(r.was, is); r.text = now; r.was = is; r.len = o.round?.()?.len || r.len;
    if (edits) { if (edits.length) r.engine.call('setValues', edits); } else r.engine.call('setSong', now, false);
  };
  const push = () => { const r = P.run; if (r && !r.pending) r.pending = setTimeout(send, 16); };
  if (root.S88Doc) root.S88Doc.listeners.push(push);
  // ---------------------------------------------------------------- the clock, with no engine of its own
  const beat = () => {
    const r = P.on && o.round ? o.round() : null; if (!r || o.track() < 0) { if (P.on && r) P.stop(); timer = 0; P.step = -1; return; }
    ++P.step; const k = P.step % r.len, gone = down.filter(h => h.until <= P.step + 0.01); down = down.filter(h => !gone.includes(h));
    for (const n of r.notes) if (Math.floor(n.s) === k) strike(n.n, n.a ? 127 : n.v || 100, P.step + Math.max(1, n.l)); for (const h of gone) root.S88.noteOff(h.t, h.n);
    head(); const ms = 15000 / (r.bpm || 120); due = Math.max(due + ms, Date.now() - 60); timer = setTimeout(beat, Math.max(0, due - Date.now()));
    /** @type {unknown} */
    const rawTimer = timer;
    if (typeof rawTimer === 'object' && rawTimer !== null && 'unref' in rawTimer && typeof rawTimer.unref === 'function') rawTimer.unref(); // (in node, a page left on does not hold the program open)
  };
  /** @type {RackPlayerInstance} */
  const P = {
    on: false, held: null, step: -1, changed: null, run: null, say: '',
    /** the rack built from its script and set as the lab is, to be put on a track (S88Racks.mountOps); an Error says why not */
    build: async () => {
      const L = root.S88L; if (o.kit && o.kit()) { if (L.presetsReady) await L.presetsReady('kits'); return { kit: true }; }
      const { path, name } = o.rack(), src = await L.fetchText(path); if (!src) throw new Error('Its rack could not be read');
      const r = await root.S88Racks.run(src, { lib: (/** @type {string} */ n) => L.fetchText('spl/libraries/' + n + '.spl') }); if (!r.ok || !r.built.length) throw new Error(r.error || 'Its rack made no voice');
      const b = r.built[0]; let g = Store.clone(b.graph);
      if (o.dial) { o.dial(g); g = root.S88Racks.retire(g); } // (a control the lab sets is no longer a knob of the instrument's)
      const e = root.S88Racks.entry(g, name, b.about, b.entry && b.entry.gain); if (e.error) throw new Error(e.error); // (as loud as it was written: a level turned down stays down)
      return Object.assign({}, b, { graph: g, entry: e, name });
    },
    /** on, with a note (none: what it goes round, or what it holds) */
    play: async (note = null, vel = 108) => {
      const M = root.S88; if (o.track() < 0) return false; if (M.start) { try { await M.start(); } catch { /* (no sound here) */ } }
      if (M.flush) M.flush(); // (the rack first: the engine has to have it when the key goes down)
      if (note != null) { off(); strike(note, vel); if (o.round) { head(); return true; } } // (a key of a page is a key alone: its riff waits for the switch)
      P.on = true; P.say = ''; const r = o.round ? o.round() : null;
      if (r && !timer && !P.run && !job) { P.step = -1; if (able()) { head(); await start(); } else { due = Date.now(); beat(); } }
      else if (!r && note == null) { quit(); clearTimeout(timer); timer = 0; off(); const n = o.drone ? o.drone() : null; if (n != null) strike(n, 100); }
      head(); return true;
    },
    off: () => { off(); if (P.on && o.round && !o.round()) { const n = o.drone ? o.drone() : null; if (n != null) strike(n, 100); } head(); },
    stop: () => { quit(); clearTimeout(timer); timer = 0; off(); P.on = false; P.step = -1; head(); },
    /** the last 2048 samples of its own engine, or null while that is not running */
    own: () => { const r = P.run; return r && r.engine.context.state === 'running' ? (r.tap.getFloatTimeDomainData(r.x), r.x) : null; },
    /** the last 2048 samples of it, or null: its own engine's, and TRACK, what is measured of its track there (as long, with fewer points) */
    wave: track => {
      const a = P.own(), b = track; if (!a || !b) return a || b;
      const out = new Float32Array(a.length); for (let i = 0; i < out.length; ++i) out[i] = (a[i] ?? 0) + (b[Math.floor(i * b.length / a.length)] ?? 0); return out;
    },
  };
  return P;
};
/** @type {Map<string, RackPlayerInstance>} */ const all = new Map();
root.S88RackPlayer = { of: (id, o) => { if (o && !all.has(id)) all.set(id, make(o)); return all.get(id) || null; } };
const West = Reflect.get(root, 'S88WestLab');
const stateFn = 'state' in Store && typeof Store.state === 'function' ? Store.state : null;
if (isWestLab(West)) root.S88RackPlayer.of('west', { rack: () => ({ path: 'spl/racks/west-distributor.spl', name: West.RACK }), track: () => West.track(), dial: g => West.dial(g, stateFn ? stateFn.call(Store, 'west') : null) });
const Book = root.S88SynthbookLab; if (Book) root.S88RackPlayer.of('synthbook', { rack: Book.rack, kit: Book.kit, track: () => Book.track(), dial: Book.dial, round: Book.round, solo: () => Book.solo(), drone: Book.drone });
})(typeof window !== 'undefined' ? window : globalThis);
