// The Fourth Hand's sound on an engine of its own (S88Web.engine), so the song can be left as it is. It plays the lab's
// state in the song (lab-store.js), with the tracks that its parts play, and follows every change to them, a script's too. It needs a browser.
// Defines window.S88FourthPlayer { run, busy, say, able(), start(), stop(), pluck(note, velocity), touch(arbor, radians, mm), now(), changed }.
(function (/** @type {any} */ root) {
'use strict';
const F = root.S88Fourth, Store = root.S88LabStore; if (!F) return;
/** @type {any} */
const P = { run: null, busy: null, say: '', changed: null };
const state = () => Store.state(F.ID), bpm = () => (root.S88.song && root.S88.song.bpm) || 120, tell = () => { if (P.changed) P.changed(); };
P.able = () => !!(root.S88Web && root.S88Web.engine && root.AudioContext);
/** what the engine says of it, with when it said so; or null */
P.now = () => { const s = P.run && P.run.status; return (s && s.fourth && s.fourth[P.run.at]) || null; };
P.start = async () => {
  if (P.run || P.busy) return true;
  /** @type {any} */ const job = {}; P.busy = job; P.say = ''; tell();
  /** @type {any} */ let engine = null;
  try {
    /** @type {any} */ const run = { status: null, heard: 0, pending: 0, turn: 0, waits: false, sent: new Set(), bpm: bpm(), at: F.seat(state()), song: shape() };
    engine = await root.S88Web.engine({ status: (/** @type {any} */ s) => { run.status = s; run.heard = performance.now(); }, failed: () => { if (P.run === run) { P.run = null; P.say = root.S88L10n.t('fourth-sound-stopped'); tell(); } } });
    if (P.busy !== job) { engine.dispose(); return false; } // (stopped while it loaded)
    const ac = engine.context, song = F.song(state()), gain = ac.createGain(); song.bpm = run.bpm;
    gain.gain.value = 1; engine.node.connect(gain); gain.connect(ac.destination);
    await needs(engine, song, run.sent);
    if (P.busy !== job) { engine.dispose(); return false; }
    if ((await engine.call('setSong', JSON.stringify(song))) !== true) throw new Error('song');
    if (P.busy !== job) { engine.dispose(); return false; }
    // (as the song goes, so that its chords come in their order; its sections stand there over and over)
    engine.call('transport', { mode: 'SONG' }); engine.call('play');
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
P.pluck = (/** @type {number} */ note, v = 90) => { const r = P.run; if (!r) return; r.engine.call('noteOn', r.at, note, v); setTimeout(() => { if (P.run === r) r.engine.call('noteOff', r.at, note, 64); }, 60); };
/** a finger on arbor I of it, drawn RADIANS on the way it goes, FAR mm out; with I below 0 it has let go */
P.touch = (/** @type {number} */ i, /** @type {number} */ radians, /** @type {number} */ far) => { const r = P.run; if (r) r.engine.call('fourthTouch', r.at, 0, i, radians, far); };
/** what the sounds of the tracks it plays are made of: samples, cards, recordings. (Those tracks have no notes of their own here) */
const needs = async (/** @type {any} */ engine, /** @type {any} */ song, /** @type {Set<any>} */ sent) => {
  const Hear = root.S88Audition, l = F.voices(state(), root.S88.song);
  if (!l.length || !Hear) return;
  const heard = { ...song, tracks: song.tracks.map((/** @type {any} */ tr) => ({ ...tr, patterns: [{ ...tr.patterns[0], notes: held() }] })) };
  await Hear.furnish(engine, heard, sent);
  await Hear.takes(engine, heard, sent);
};
/** @type {any} */ let hold = null; const held = () => hold ||= F.held(16); // (not before it is played: the page opens without the machine)
// the state moved: the engine told, about 30 times a second at most
const push = () => { const r = P.run; if (r && !r.pending) r.pending = setTimeout(send, 30); };
/** what of the song it plays with, by what is kept: the tracks it plays, the key, the chords. When one is another, its song is told anew */
const shape = () => { const g = root.S88.song, l = F.voices(state(), g); return [g.key, g.scale, g.progs, g.scenes, g.sections, g.tuning, g.machine, g.tables, g.micro, ...l, ...l.map((/** @type {number} */ t) => g.tracks[t])]; };
const same = (/** @type {any[]} */ a, /** @type {any[]} */ b) => a.length === b.length && a.every((v, i) => v === b[i]);
function send() {
  const r = P.run; if (!r) return;
  r.pending = 0;
  const now = shape(), s = state();
  if (!same(now, r.song)) {
    const mine = ++r.turn; r.song = now; r.waits = true;
    // (what another sound is made of is there before the song that has it. The song is made when it goes: what was changed as that loaded is in it)
    const go = () => {
      if (P.run !== r || r.turn !== mine) return;
      const g = F.song(state()); g.bpm = r.bpm = bpm(); r.at = F.seat(state()); r.waits = false;
      r.engine.call('setSong', JSON.stringify(g));
    };
    needs(r.engine, F.song(s), r.sent).then(go, e => { (root.S88Faults || console).error('a sound did not come', e); go(); });
    return;
  }
  if (r.waits) return; // (its song is on the way, and has this in it)
  /** @type {any[]} */ const v = F.told(s, r.at);
  if (r.bpm !== bpm()) v.push([['bpm'], r.bpm = bpm()]);
  r.engine.call('setValues', v);
}
if (root.S88Doc) { /** @type {any} */ let was = null; root.S88Doc.listeners.push(() => { const r = Store.raw(F.ID), b = bpm(); if (P.run && (r !== was || P.run.bpm !== b || !same(shape(), P.run.song))) push(); was = r; }); }
root.S88FourthPlayer = P;
})(typeof window !== 'undefined' ? window : globalThis);
