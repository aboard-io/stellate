// A lab that is a rack, heard: the rack stands on a track of the song and one key at a time is held. A note struck lets the last one
// go. Whether it is on is not in the song. The West Distributor holds one note, since its rack plays by itself; a page of the
// Synthbook goes round its riff or its steps. (A native plug-in plays the West Distributor itself: ui/west-distributor.js.)
// of(id, o) makes a lab's player, of(id) finds it. o: { rack() {path, name}, track() the track it is on or -1, dial(graph)? the rack
// set as the lab is, round()? {ms, note(k) the key of step k or null} what it goes round while it is on, or null }
// Defines window.S88RackPlayer { of }: a player is { on, held, step, changed, build(), play(note, vel, on), stop() }.
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore; if (!Store) return;
const make = (/** @type {any} */ o) => {
  /** @type {any} */ const P = { on: false, held: null, step: -1, changed: null }; /** @type {any} */ let timer = 0, due = 0;
  const head = () => { if (P.changed) P.changed(); };
  /** the rack built from its script and set as the lab is, to be put on a track (S88Racks.mountOps); an Error says why not */
  P.build = async () => {
    const L = root.S88L, { path, name } = o.rack(), src = await L.fetchText(path); if (!src) throw new Error('Its rack could not be read');
    const r = await root.S88Racks.run(src, { lib: (/** @type {string} */ n) => L.fetchText('spl/libraries/' + n + '.spl') }); if (!r.ok || !r.built.length) throw new Error(r.error || 'Its rack made no voice');
    const b = r.built[0], g = Store.clone(b.graph); if (o.dial) o.dial(g); const e = root.S88Racks.entry(g, name, b.about); if (e.error) throw new Error(e.error);
    return Object.assign({}, b, { graph: g, entry: e, name });
  };
  const off = () => { const h = P.held; P.held = null; if (h) root.S88.noteOff(h.t, h.n); };
  const strike = (/** @type {number} */ note, /** @type {number} */ vel) => { const t = o.track(); if (t < 0) return false; off(); root.S88.noteOn(t, note, vel); P.held = { t, n: note, at: Date.now() }; return true; };
  const beat = () => {
    const r = P.on && o.round && o.round(); if (!r || o.track() < 0) { if (P.on && r) P.stop(); timer = 0; P.step = -1; return; }
    ++P.step; const n = r.note(P.step); if (n != null) strike(n, 104); head(); due = Math.max(due + r.ms, Date.now() - 60); timer = setTimeout(beat, Math.max(0, due - Date.now())); const q = /** @type {any} */ (timer); if (q && q.unref) q.unref(); // (in node, a page left on does not hold the program open)
  };
  /** on, with a note (none: what it goes round, or nothing yet) */
  P.play = async (/** @type {number | null} */ note = null, vel = 108) => {
    const M = root.S88; if (o.track() < 0) return false; if (M.start) { try { await M.start(); } catch (e) { /* (no sound here) */ } }
    if (M.flush) M.flush(); // (the rack first: the engine has to have it when the key goes down)
    if (note != null) strike(note, vel); P.on = true; if (!timer && o.round && o.round()) { due = Date.now(); P.step = -1; beat(); } head(); return true;
  };
  P.off = off;
  P.stop = () => { off(); clearTimeout(timer); timer = 0; P.on = false; P.step = -1; head(); };
  return P;
};
/** @type {Map<string, any>} */ const all = new Map();
root.S88RackPlayer = { of: (/** @type {string} */ id, /** @type {any} */ o) => { if (o && !all.has(id)) all.set(id, make(o)); return all.get(id) || null; } };
const West = root.S88WestLab; if (West) root.S88RackPlayer.of('west', { rack: () => ({ path: 'spl/racks/west-distributor.spl', name: West.RACK }), track: () => West.track(), dial: (/** @type {any} */ g) => West.dial(g, Store.state('west')) });
const Book = root.S88SynthbookLab; if (Book) root.S88RackPlayer.of('synthbook', { rack: () => Book.rack(), track: () => Book.track(), round: () => Book.round() });
})(typeof window !== 'undefined' ? window : globalThis);
