// The West Distributor heard: its rack stands on a track of the song and one key is held, since the rack plays by itself. A note struck
// lets the last one go. Whether it is on is not in the song. (A native plug-in plays it itself: ui/west-distributor.js.)
// Defines window.S88WestPlayer { on, held, changed, build(), play(note, vel), stop() }.
(function (/** @type {any} */ root) {
'use strict';
const Lab = root.S88WestLab, Store = root.S88LabStore; if (!Lab) return;
/** @type {any} */ const P = { on: false, held: null, changed: null };
const head = () => { if (P.changed) P.changed(); };
/** the rack built from its script and set as the lab is, to be put on a track (S88Racks.mountOps); an Error says why not */
P.build = async () => {
  const L = root.S88L, src = await L.fetchText('spl/racks/west-distributor.spl'); if (!src) throw new Error('Its rack could not be read');
  const r = await root.S88Racks.run(src, { lib: (/** @type {string} */ n) => L.fetchText('spl/libraries/' + n + '.spl') }); if (!r.ok || !r.built.length) throw new Error(r.error || 'Its rack made no voice');
  const b = r.built[0], g = Store.clone(b.graph); Lab.dial(g, Store.state('west')); const e = root.S88Racks.entry(g, Lab.RACK, b.about); if (e.error) throw new Error(e.error);
  return Object.assign({}, b, { graph: g, entry: e, name: Lab.RACK });
};
const off = () => { const h = P.held; P.held = null; if (h) root.S88.noteOff(h.t, h.n); };
P.play = async (/** @type {number} */ note, vel = 108) => {
  const M = root.S88, t = Lab.track(); if (t < 0) return false; if (M.start) { try { await M.start(); } catch (e) { /* (no sound here) */ } }
  off(); if (M.flush) M.flush(); M.noteOn(t, note, vel); // (the rack first: the engine has to have it when the key goes down)
  P.held = { t, n: note }; P.on = true; head(); return true;
};
P.stop = () => { off(); P.on = false; head(); };
root.S88WestPlayer = P;
})(typeof window !== 'undefined' ? window : globalThis);
