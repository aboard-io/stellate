// Machine Builder's sound on an engine of its own (S88Web.engine), so the song can be left as it is while previewing.
// Defines window.S88MachinePlayer { run, busy, say, able(), start(), stop(), pluck(note, velocity), touch(arbor, radians, mm), now(), changed }.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const F = root.S88MachineBuilder, Store = root.S88LabStore; if (!F || !Store) return;
/** @param {unknown} v @returns {v is DroneEngineHandle} */
const isEngine = v => typeof v === 'object' && v !== null && 'call' in v && typeof v.call === 'function' && 'dispose' in v && typeof v.dispose === 'function' && 'node' in v && 'context' in v;
/** @param {unknown} v @returns {v is S88AuditionApi} */
const isAudition = v => typeof v === 'object' && v !== null && 'furnish' in v && typeof v.furnish === 'function' && 'takes' in v && typeof v.takes === 'function';
/** @param {unknown} s @returns {{ fourth?: unknown[] } | null} */
const statusOf = s => (typeof s === 'object' && s !== null && 'fourth' in s && Array.isArray(s.fourth) ? { fourth: s.fourth } : null);
/** @returns {unknown} */
const state = () => {
  const fn = Reflect.get(Store, 'state');
  return typeof fn === 'function' ? fn.call(Store, F.ID) : F.start();
};
const bpm = () => (root.S88.song && root.S88.song.bpm) || 120;
const tell = () => { if (P.changed) P.changed(); };
/** @type {S88MachinePlayerApi} */
const P = {
  run: null, busy: null, say: '', changed: null,
  able: () => !!(root.S88Web && root.S88Web.engine && root.AudioContext),
  now: () => { const r = P.run, s = r && r.status; return (s && s.fourth && s.fourth[r.at]) || null; },
  start: async () => {
    if (P.run || P.busy) return true;
    const webEngine = root.S88Web && root.S88Web.engine;
    if (!webEngine) return false;
    const job = {}; P.busy = job; P.say = ''; tell();
    /** @type {DroneEngineHandle | null} */
    let engine = null;
    try {
      /** @type {MachinePlayerRun | null} */
      let runRef = null;
      const rawEng = await webEngine({
        status: s => { if (runRef) { runRef.status = statusOf(s); runRef.heard = performance.now(); } },
        failed: () => { if (P.run && P.run === runRef) { P.run = null; P.say = root.S88L10n.t('builder-sound-stopped'); tell(); } },
      });
      if (!isEngine(rawEng)) throw new Error('engine');
      engine = rawEng;
      if (P.busy !== job) { engine.dispose(); return false; }
      const ac = engine.context, song = F.song(state()), gain = ac.createGain();
      /** @type {MachinePlayerRun} */
      const run = { status: null, heard: 0, pending: 0, turn: 0, waits: false, sent: new Set(), bpm: bpm(), at: F.seat(state()), song: shape(), engine, gain, ac };
      runRef = run;
      song.bpm = run.bpm;
      gain.gain.value = 1; engine.node.connect(gain); gain.connect(ac.destination);
      await needs(engine, song, run.sent);
      if (P.busy !== job) { engine.dispose(); return false; }
      if ((await engine.call('setSong', JSON.stringify(song))) !== true) throw new Error('song');
      if (P.busy !== job) { engine.dispose(); return false; }
      engine.call('transport', { mode: 'SONG' }); engine.call('play');
      P.run = run; P.busy = null; push();
    } catch (e) {
      if (engine) engine.dispose();
      if (P.busy === job) { P.busy = null; P.say = root.S88L10n.t('builder-sound-failed'); }
      (root.S88Faults || console).error('the sound did not start', e);
    }
    tell(); return !!P.run;
  },
  stop: () => {
    P.busy = null; const r = P.run; P.run = null;
    if (r) { clearTimeout(r.pending); r.engine.call('stop'); r.gain.gain.setTargetAtTime(0, r.ac.currentTime + 0.4, 0.3); setTimeout(() => { r.engine.dispose(); r.gain.disconnect(); }, 2200); }
    tell();
  },
  pluck: (note, v = 90) => { const r = P.run; if (!r) return; r.engine.call('noteOn', r.at, note, v); setTimeout(() => { if (P.run === r) r.engine.call('noteOff', r.at, note, 64); }, 60); },
  touch: (i, radians, far) => { const r = P.run; if (r) r.engine.call('fourthTouch', r.at, 0, i, radians, far); },
};
/** @param {DroneEngineHandle} engine @param {Song} song @param {Set<unknown>} sent */
const needs = async (engine, song, sent) => {
  const rawHear = Reflect.get(root, 'S88Audition'), Hear = isAudition(rawHear) ? rawHear : null, l = F.voices(state(), root.S88.song);
  if (!l.length || !Hear) return;
  const heard = { ...song, tracks: song.tracks.map(tr => { const p0 = tr.patterns[0]; return p0 ? { ...tr, patterns: [{ ...p0, notes: held() }] } : tr; }) };
  await Hear.furnish(engine, heard, sent);
  await Hear.takes(engine, heard, sent);
};
/** @type {Note[] | null} */
let hold = null;
const held = () => hold ||= F.held(16);
const push = () => { const r = P.run; if (r && !r.pending) r.pending = setTimeout(send, 30); };
/** @returns {unknown[]} */
const shape = () => { const g = root.S88.song, l = F.voices(state(), g); return [g.key, g.scale, g.progs, g.scenes, g.sections, g.tuning, g.machine, g.tables, g.micro, ...l, ...l.map(t => g.tracks[t])]; };
/** @param {unknown[]} a @param {unknown[]} b */
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
function send() {
  const r = P.run; if (!r || !F) return;
  r.pending = 0;
  const now = shape(), s = state();
  if (!same(now, r.song)) {
    const mine = ++r.turn; r.song = now; r.waits = true;
    const go = () => {
      if (P.run !== r || r.turn !== mine) return;
      const g = F.song(state()); g.bpm = r.bpm = bpm(); r.at = F.seat(state()); r.waits = false;
      r.engine.call('setSong', JSON.stringify(g), false);
    };
    needs(r.engine, F.song(s), r.sent).then(go, e => { (root.S88Faults || console).error('a sound did not come', e); go(); });
    return;
  }
  if (r.waits) return;
  /** @type {[(string | number)[], unknown][]} */
  const v = F.told(s, r.at);
  if (r.bpm !== bpm()) v.push([['bpm'], r.bpm = bpm()]);
  r.engine.call('setValues', v);
}
if (root.S88Doc) {
  /** @type {unknown} */
  let was = null;
  root.S88Doc.listeners.push(() => { const r = Store.raw(F.ID), b = bpm(); if (P.run && (r !== was || P.run.bpm !== b || !same(shape(), P.run.song))) push(); was = r; });
}
root.S88MachinePlayer = P;
})(typeof window !== 'undefined' ? window : globalThis);
