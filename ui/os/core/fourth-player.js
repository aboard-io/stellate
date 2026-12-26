// The Fourth Hand's sound on an engine of its own (S88Web.engine), so the song can be left as it is. It plays the lab's
// state in the song (lab-store.js) and follows every change to it, a script's too. It needs a browser.
// Defines window.S88FourthPlayer { run, busy, say, able(), start(), stop(), pluck(note, velocity), touch(arbor, radians, mm), now(), changed }.
(function (/** @type {any} */ root) {
'use strict';
const F = root.S88Fourth, Store = root.S88LabStore; if (!F) return;
/** @type {any} */
const P = { run: null, busy: null, say: '', changed: null };
const state = () => Store.state(F.ID), bpm = () => (root.S88.song && root.S88.song.bpm) || 120, tell = () => { if (P.changed) P.changed(); };
P.able = () => !!(root.S88Web && root.S88Web.engine && root.AudioContext);
/** what the engine says of it, with when it said so; or null */
P.now = () => { const s = P.run && P.run.status; return (s && s.fourth && s.fourth[0]) || null; };
P.start = async () => {
  if (P.run || P.busy) return true;
  /** @type {any} */ const job = {}; P.busy = job; P.say = ''; tell();
  /** @type {any} */ let engine = null;
  try {
    /** @type {any} */ const run = { status: null, heard: 0, pending: 0, bpm: bpm(), notes: 0 };
    engine = await root.S88Web.engine({ status: (/** @type {any} */ s) => { run.status = s; run.heard = performance.now(); }, failed: () => { if (P.run === run) { P.run = null; P.say = root.S88L10n.t('fourth-sound-stopped'); tell(); } } });
    if (P.busy !== job) { engine.dispose(); return false; } // (stopped while it loaded)
    const ac = engine.context, song = F.song(state()), gain = ac.createGain(); song.bpm = run.bpm;
    gain.gain.value = 1; engine.node.connect(gain); gain.connect(ac.destination);
    if ((await engine.call('setSong', JSON.stringify(song))) !== true) throw new Error('song');
    if (P.busy !== job) { engine.dispose(); return false; }
    engine.call('transport', { mode: 'PATTERN' }); engine.call('play');
    Object.assign(run, { engine, gain, ac }); P.run = run; P.busy = null; push();
  } catch (e) {
    if (engine) engine.dispose();
    if (P.busy === job) { P.busy = null; P.say = root.S88L10n.t('fourth-sound-failed'); }
    (root.S88Faults || console).error('the sound did not start', e);
  }
  tell(); return !!P.run;
};
P.stop = () => {
  P.busy = null; const r = P.run; P.run = null;
  if (r) { clearTimeout(r.pending); r.engine.call('stop'); r.gain.gain.setTargetAtTime(0, r.ac.currentTime + 0.4, 0.3); setTimeout(() => { r.engine.dispose(); r.gain.disconnect(); }, 2200); } // (the steel rings on)
  tell();
};
/** a tongue plucked by hand */
P.pluck = (/** @type {number} */ note, v = 90) => { const r = P.run; if (!r) return; r.engine.call('noteOn', 0, note, v); setTimeout(() => { if (P.run === r) r.engine.call('noteOff', 0, note, 64); }, 60); };
/** a finger on arbor I of it, drawn RADIANS on the way it goes, FAR mm out; with I below 0 it has let go */
P.touch = (/** @type {number} */ i, /** @type {number} */ radians, /** @type {number} */ far) => { const r = P.run; if (r) r.engine.call('fourthTouch', 0, 0, i, radians, far); };
// the state moved: the engine told, about 30 times a second at most
const push = () => { const r = P.run; if (r && !r.pending) r.pending = setTimeout(send, 30); };
function send() { const r = P.run; if (!r) return; r.pending = 0; /** @type {any[]} */ const v = F.told(state()); if (r.bpm !== bpm()) v.push([['bpm'], r.bpm = bpm()]); r.engine.call('setValues', v); }
if (root.S88Doc) { /** @type {any} */ let was = null; root.S88Doc.listeners.push(() => { const r = Store.raw(F.ID), b = bpm(); if (P.run && (r !== was || P.run.bpm !== b)) push(); was = r; }); }
root.S88FourthPlayer = P;
})(typeof window !== 'undefined' ? window : globalThis);
