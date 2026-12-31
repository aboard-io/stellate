// THE YARD PLAYED (docs/YARD.md): a clock of its own. It never starts, stops or moves the song: while the song is stopped it goes on by
// itself, and while the song plays it runs free, or follows the song's tempo and begins on its bar. It sounds in a voice of its own,
// on an engine of its own (S88Web.engine), or as notes on a track. It goes on when its page is closed. No timer while it is stopped,
// and it stops by itself once everything has come to rest.
//   P.on, P.beat, P.start() a promise, P.stop(), P.again() from the start
//   P.poses()              where everything is (the start, while it is stopped); null until the physics is there
//   P.hold(key, x, y), P.drop(), P.strum(id, power)   a hand, in metres: heard and played, not kept in the song
//   P.played(song, t)      what it has just played, as events for a pattern: { events, beats }, or null
//   P.heard, P.changed     sets of functions: of each note as it sounds, and of a start or a stop
// Defines window.S88YardPlayer.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {unknown} v @returns {v is S88YardWorldApi} */
const isWorld = v => !!v && typeof v === 'object' && 'make' in v && 'shaper' in v;
/** @param {unknown} v @returns {v is YardState} */
const isYardState = v => !!v && typeof v === 'object' && 'things' in v && 'lfos' in v;
const Store = root.S88LabStore, K = root.S88SeqKit;
/** @type {unknown} */
const rawW = Reflect.get(root, 'S88YardWorld');
if (!Store || !K || !isWorld(rawW)) return;
const W = rawW, TICK = 8, LATE = 0.25, KEPT = 4096;
const M = () => root.S88, song = () => M().song;
/** @returns {YardState} */
const state = () => {
  /** @type {unknown} */
  const fn = Reflect.get(Store, 'state');
  const raw = typeof fn === 'function' ? Reflect.apply(fn, Store, ['yard']) : null;
  if (isYardState(raw)) return raw;
  return { tempo: 120, gravity: 100, bounce: 100, air: 0, wind: 0, len: 50, low: 60, loud: 100, near: 60, most: 8, bars: 4, seed: 1, track: -1, follow: 0, stand: 0, ground: 'own', tight: 0, voice: 'Kalimba, model', things: [], lfos: [] };
};
const now = () => root.performance.now();
const bpmOf = (/** @type {YardState} */ s, /** @type {number} */ b) => (s.follow ? M().transport.playing && M().transport.bpm || song().bpm || 120 : W.value(s, 'tempo', b));
/** @typedef {{ engine: DroneEngineHandle, gain: GainNode, ac: AudioContext, name: string, tuning: Tuning | null, rest: ReturnType<typeof setTimeout> | number }} OwnEngine */
/** @typedef {{ fixed: boolean, tuning: Tuning | null }} LaidPitches */
/** @type {Set<(ev: YardEvent & { n: number }) => void>} */
const heard = new Set();
/** @type {Set<() => void>} */
const changed = new Set();
const tell = () => { for (const f of [...changed]) f(); };
/** @type {YardWorldInstance | null} */
let w = null;
/** @type {{ s: YardState, w: YardWorldInstance } | null} */
let still = null;
/** @type {YardState | null} */
let was = null;
let beats = 0, last = 0, calm = 0;
/** @type {ReturnType<typeof setTimeout> | number} */
let timer = 0;
/** @type {ReturnType<S88YardWorldApi['shaper']> | null} */
let keep = null;
/** @type {YardScheduledEvent[]} */
let due = [];
/** @type {YardScheduledEvent[]} */
let log = [];
/** beats in a bar of the song */
const bar = (s = song()) => { const m = s.meter || { num: 4, den: 4 }; return m.num * 4 / m.den; };

// ---------------------------------------------------------------- what sounds it
const able = () => !!(root.S88Web && root.S88Web.engine && root.AudioContext);
/** the track it plays, or -1: its own voice (where there is no other engine, the first track that can) */
const track = (s = state()) => {
  const l = song().tracks, ok = (/** @type {number} */ t) => { const tr = l[t]; return !!tr && tr.mode !== 2 && tr.mode !== 4; };
  return ok(s.track) ? s.track : able() ? -1 : l.findIndex((_, t) => ok(t));
};
/** @type {Track | null} */
let blankTr = null;
/** the song as a lock sees it for a voice that is on no track: that voice as its only one @param {YardState} s @returns {Song} */
const alone = s => {
  const base = song();
  if (!blankTr) blankTr = root.S88Schema.readSong(M().initSong(1)).tracks[0] || null;
  const seed = blankTr || base.tracks[0];
  if (!seed) return { ...base, tracks: [] };
  /** @type {Track} */
  const tr = { ...seed, mode: 0, div: 1, patterns: [], follow: 'OFF' };
  delete tr.tuning;
  if (s.lock) Reflect.set(tr, 'lock', s.lock); else delete tr.lock;
  return { ...base, tracks: [tr] };
};
/** a key as the app's lock has it at a step of the song (ui/os/app/lock.js). The song's own key is the usual one, and there it is already */
const held = (/** @type {Song} */ g, /** @type {number} */ t, /** @type {number} */ at, /** @type {number} */ n) => {
  const tr = g.tracks[t];
  if (!tr || tr.mode === 3 || root.S88Lock.of(tr).to === 'key') return { n };
  /** @type {{ n: number, x?: unknown }} */
  const putRes = root.S88App.lock.put(g, t, at, n);
  return putRes;
};
/** what the notes are made of: { song, t, e: S88SeqKit.env, lock } */
const env = (t = track(), s = state()) => { const g = t < 0 ? alone(s) : song(), i = Math.max(0, t); return { song: g, t: i, e: K.env(g, i), lock: (/** @type {number} */ at, /** @type {number} */ n) => held(g, i, at, n) }; };
/** @type {OwnEngine | null} */
let own = null;
/** @type {Map<string, { t: number, n: number, timer: ReturnType<typeof setTimeout> | number }>} */
const ringing = new Map();
/** the pitches of its own voice: { fixed, tuning }. Each key of its engine is laid at the pitch that the song's tuning gives it, or, FIXED, at the line
 * that a lock with lines of its own (a scale by its cents) draws it to: that is the line itself and not the key beside it. tuning null: plain keys */
/** @type {{ id: string, r: LaidPitches | null }} */
let laid = { id: '', r: null };
const pitches = (s = state()) => {
  const g = alone(s), tr = g.tracks[0];
  if (!tr) return { fixed: false, tuning: null };
  const L = root.S88Lock, T = root.S88TuningLine, k = L.of(tr), id = JSON.stringify([k, g.key, g.scale, g.tuning, g.ref]);
  if (laid.id === id && laid.r) return laid.r;
  const fixed = !!k.steps?.length && !!k.pull;
  /** @type {{ c: number }[]} */
  const lines = fixed ? L.linesAt(g, tr, k, 0) : [];
  /** @type {number[]} */
  const scale = [];
  /** @type {number[]} */
  const map = [];
  let plain = true;
  for (let n = 0; n < 128; ++n) {
    const p = T.pitchOf(g, tr, n), at = L.tuned(g, tr, n);
    if (p == null || at == null) { map.push(-1); plain = false; continue; }
    const hit = lines.length ? lines[L.nearest(lines, at)] : undefined;
    const c = Math.max(0, p * 100 + (hit ? hit.c - at : 0));
    if (Math.abs(c - n * 100) > 0.01) plain = false;
    scale.push(Math.round(c * 1000) / 1000); map.push(scale.length);
  }
  /** @type {LaidPitches} */
  const res = { fixed: fixed && lines.length > 0, tuning: plain || !scale.length ? null : { name: 'THE YARD', scale, map, size: 128, octave: 0, first: 0, last: 127, root: 0, keyed: 0, ref: -1, hz: 0 } };
  laid = { id, r: res };
  return res;
};
// (as loud as a song, though it is one voice that is struck now and then: each voice brought to one level, in dB, and what is left between a full
// yard and a sparse one narrowed by the bus compressor. The limiter takes the peaks. Held by tests/yard-level.test.mjs)
/** @type {Record<string, number>} */
const GAIN = { 'Kalimba, model': 14, 'Marimba, model': 15, 'Vibraphone, model': 18, 'Tubular bells, model': 17, 'Harp, model': 10, 'Grand piano, model': 14, 'Synth pluck': 17, 'Soft saw pad': 20 };
const LEVEL = { bus: 1, busThr: -30, busRatio: 4, busAtk: 8, busMake: 14, ceiling: -1.5 };
/** a voice as a song of one track */
const voiced = async (/** @type {string} */ name, /** @type {Tuning | null} */ tuning) => {
  const L = root.S88L; await L.presetsReady('patches');
  const g = root.S88Schema.readSong(M().initSong(1)), tr = g.tracks[0], rec = root.S88Library.named(L.loadPresets('patches') || [], name);
  if (tr) { tr.mode = 0; if (rec) tr.patch = L.patchFrom(rec); tr.level = 80; }
  g.master = 85; g.mix = { ...g.mix, ...LEVEL, gain: GAIN[name] ?? 14 };
  if (tuning) g.tuning = tuning;
  return g;
};
const fade = (/** @type {OwnEngine} */ o) => {
  clearTimeout(o.rest); if (own === o) own = null;
  o.gain.gain.setTargetAtTime(0, o.ac.currentTime, 0.2);
  setTimeout(() => { o.engine.dispose(); o.gain.disconnect(); }, 1500);
};
// (one engine is made however many ask for it, and WANTED says whose turn asked last: when that turn is over before the engine is there, it is let go
// unheard. A stop is the end of a turn)
/** @type {Promise<boolean> | null} */
let making = null;
let wanted = -1, turn = 0;
const create = async (/** @type {YardState} */ s) => {
  /** @type {DroneEngineHandle | null} */
  let engine = null;
  const name = s.voice, { tuning } = pitches(s);
  try {
    const g = await voiced(name, tuning); if (wanted !== turn) return false;
    const makeEngine = root.S88Web?.engine;
    if (!makeEngine) return false;
    engine = await makeEngine({ status() {}, failed: () => { if (own && own.engine === engine) { own = null; P.say = root.S88L10n.t('yard-no-sound'); P.stop(); } } });
    if (wanted === turn && (await engine.call('setSong', JSON.stringify(g))) !== true) throw new Error('song');
    if (wanted !== turn) { engine.dispose(); return false; }
    const ac = engine.context, gain = ac.createGain(); engine.node.connect(gain); gain.connect(ac.destination);
    own = { engine, gain, ac, name, tuning, rest: 0 }; return true;
  } catch (e) {
    if (engine) engine.dispose();
    if (wanted === turn) { P.say = root.S88L10n.t('yard-no-sound'); (root.S88Faults || console).error('the yard has no voice', e); }
    return false;
  }
};
/** its own engine there and set to the voice; false: it has none, or nobody waits for it any more, and it plays nothing */
const voice = async (/** @type {YardState} */ s) => {
  const mine = wanted = turn, name = s.voice, { tuning } = pitches(s);
  while (!own) { making = making || create(s).finally(() => { making = null; }); const ok = await making; if (mine !== turn) return false; if (!ok) return false; }
  const o = own; clearTimeout(o.rest); if (o.name === name && o.tuning === tuning) return true; o.name = name; o.tuning = tuning;
  const g = await voiced(name, tuning); if (own !== o || o.name !== name || o.tuning !== tuning) return mine === turn && own === o;
  await o.engine.call('setSong', JSON.stringify(g)); return mine === turn;
};
const off = (/** @type {string} */ key) => {
  const r = ringing.get(key); if (!r) return;
  ringing.delete(key); clearTimeout(r.timer);
  if (r.t < 0) { if (own) own.engine.call('noteOff', 0, r.n, 64); } else M().noteOff(r.t, r.n);
};
const ring = (/** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ v, /** @type {number} */ ms) => {
  const key = t + '/' + n; off(key);
  if (t < 0) { if (!own) return; own.engine.call('noteOn', 0, n, v); } else M().noteOn(t, n, v);
  ringing.set(key, { t, n, timer: setTimeout(() => off(key), Math.max(40, ms)) });
};
/** one event heard */
const sound = (/** @type {YardEvent} */ q) => {
  const s = state(), t = track(s), { e, lock } = env(t, s), k = K.key(e, q.d, q.low);
  const n = e.pads ? k : lock(M().transport.playing ? M().transport.posSteps || 0 : 0, k).n;
  ring(t, e.pads ? 36 + n : t < 0 && pitches(s).fixed ? k : n, q.v, q.len * 60000 / bpmOf(s, q.b));
  const at = { ...q, n }; for (const f of heard) f(at);
};

// ---------------------------------------------------------------- the clock
// where the song is, in beats, between the times that the engine says it; and which of its beats is the yard's first
/** @type {{ at: number, when: number, said: number, came: number, base: number | null }} */
const clock = { at: 0, when: 0, said: NaN, came: NaN, base: null };
const songBeat = (/** @type {number} */ t) => {
  const T = M().transport, pos = (T.posSteps || 0) / 4, guess = clock.at + (t - clock.when) / 60000 * (T.bpm || song().bpm || 120);
  if (pos !== clock.said) { const offVal = pos - guess; clock.at = Number.isNaN(clock.said) || Math.abs(offVal) > 0.5 ? pos : guess + offVal * 0.2; clock.said = pos; }
  else clock.at = guess;
  clock.when = t; return clock.at;
};
const unlock = () => { clock.base = null; clock.said = clock.came = NaN; };
/** how far it should have come by now */
const goal = (/** @type {number} */ t, /** @type {YardState} */ s) => {
  if (!s.follow || !M().transport.playing) { if (clock.base != null || !Number.isNaN(clock.said)) unlock(); return beats + Math.min(LATE, (t - last) / 1000) * bpmOf(s, beats) / 60; }
  const at = songBeat(t), long = bar();
  if (clock.base == null) clock.base = Math.ceil((at - beats) / long - 1e-6) * long;
  // (the song has gone somewhere else, round its loop or by a hand: the bars still meet, and the yard's own time goes on. A loop may be
  // one bar long, so what tells is that the song went back, or on faster than it plays, and not how far it is from the yard)
  const gone = at < clock.came - 0.25 || at > clock.came + LATE * 8 || Math.abs(at - clock.base - beats) > long;
  clock.came = at;
  if (gone) { clock.base = Math.round((at - beats) / long) * long; if (at - clock.base - beats > 0.25) clock.base += long; }
  return Math.max(beats, Math.min(at - clock.base, beats + LATE * 2));
};
// (a phone puts the sound to sleep with the page, and a call does it too: the yard sleeps with it. Its notes are let go, nothing is kept for
// later, no timer runs, and it goes on from there when the sound is back. RAN: the sound has been heard to run since the start)
let ran = false;
/** @type {AudioContext | null} */
let asleep = null;
const sounds = () => (own && track() < 0 ? own.ac : root.S88Web?.context?.()) || null;
const wake = () => { if (!asleep || asleep.state !== 'running') return; asleep.removeEventListener('statechange', wake); asleep = null; if (P.on) { last = now(); unlock(); loop(); } };
const sleep = (/** @type {AudioContext} */ ac) => { asleep = ac; w?.drop(); for (const k of [...ringing.keys()]) off(k); ac.addEventListener('statechange', wake); };
const rouse = () => { if (asleep) { asleep.removeEventListener('statechange', wake); asleep = null; } ran = false; };
const loop = () => {
  timer = 0; if (!P.on || asleep || !w || !keep) return;
  const ac = sounds(); if (ac) { if (ac.state === 'running') ran = true; else if (ran) { sleep(ac); return; } }
  const t = now(), s = state(); beats = goal(t, s); last = t;
  while (w.beat < beats) w.step();
  for (const q of w.out.splice(0)) due.push({ ...q, at: W.tight(s, q.b) });
  if (due.length) {
    /** @type {YardScheduledEvent[]} */
    const wait = [];
    for (const q of due) {
      if (q.at <= beats + 1e-6) {
        const x = keep(s, q, 60000 / bpmOf(s, q.b)); if (!x) continue;
        log.push(q);
        try { sound(x); } catch (e) { (root.S88Faults || console).error('the yard', e); }
      } else wait.push(q);
    }
    due = wait; if (log.length > KEPT) log.splice(0, log.length - KEPT);
  }
  if (!P.on) return;
  if (w.still() && !due.length) { calm = calm || t; if (t - calm > 1500) { P.stop(); return; } } else calm = 0;
  timer = setTimeout(loop, TICK);
  /** @type {unknown} */
  const rawTimer = timer;
  if (rawTimer && typeof rawTimer === 'object' && 'unref' in rawTimer && typeof rawTimer.unref === 'function') rawTimer.unref();
};
const begin = () => { const s = state(); keep = W.shaper(); if (w) w.free(); w = W.make(s); was = s; beats = 0; due = []; log = []; calm = 0; last = now(); unlock(); };
/** the song's yard is another: it goes on with it. Another start begins again */
const follow = (/** @type {string} */ why) => {
  // (another song: what was played belongs to the one before. The yard of this one begins)
  if (why === 'load') { log = []; due = []; if (P.on) { for (const k of [...ringing.keys()]) off(k); begin(); if (track() < 0 && was) void voice(was); } return; }
  if (!P.on || !w || !was) return;
  const s = state(); if (own && track(s) < 0 && own.tuning !== pitches(s).tuning) void voice(s);
  if (s === was) return;
  const old = was; was = s;
  if (s.preset && s.preset !== old.preset) begin(); else w.change(s);
  if (s.follow !== old.follow) unlock();
  if (track(s) < 0 && (s.voice !== old.voice || track(old) >= 0)) void voice(s);
};
let listens = false;

const P = {
  on: false, busy: false, say: '', heard, changed,
  track, able, env, held, pitches, voiced,
  async start() {
    if (P.on || P.busy) return P.on;
    const mine = ++turn; P.busy = true; P.say = ''; tell(); let ok = true;
    try { if (M().start) M().start(); if (!W.on) await W.ready(); if (track() < 0) ok = await voice(state()); }
    catch (e) { ok = false; if (mine === turn) P.say = root.S88L10n.t('yard-no-world'); (root.S88Faults || console).error('the yard', e); }
    if (mine !== turn) return false;
    P.busy = false; if (!ok) { tell(); return false; }
    if (!listens && root.S88Doc) { listens = true; root.S88Doc.listeners.push(follow); }
    P.on = true; begin(); tell(); loop(); return true;
  },
  stop() {
    ++turn; const wasOn = P.on; P.on = P.busy = false; clearTimeout(timer); timer = 0; rouse();
    for (const k of [...ringing.keys()]) off(k);
    if (own) { const o = own; clearTimeout(o.rest); o.rest = setTimeout(() => fade(o), 20000); }
    if (wasOn && w) { w.free(); w = null; }
    tell();
  },
  again() { if (P.on) begin(); },
  get beat() { return P.on && w ? w.beat : 0; },
  get bpm() { return bpmOf(state(), P.beat); },
  // ---------------------------------------------------------------- the picture and the hand
  poses() {
    if (P.on && w) return w.poses();
    if (!W.on) return null;
    const s = state();
    if (!still || still.s !== s) { if (still) still.w.free(); still = { s, w: W.make(s) }; }
    return still.w.poses();
  },
  hold(/** @type {string} */ key, /** @type {number} */ x, /** @type {number} */ y) { return P.on && !!w && w.hold(key, x, y); },
  drop() { if (P.on && w) w.drop(); },
  /** a finger across a thing, or a knock on it: while it plays it is one of its notes; else it is only heard */
  async strum(/** @type {number} */ id, power = 9) {
    if (P.on && w) { w.strum(id, power); return; }
    const mine = turn; if (!W.on) await W.ready(); if (mine !== turn) return;
    P.poses(); if (!still) return;
    const s = still.s; if (track() < 0 && !(await voice(s))) return;
    if (M().start) M().start();
    if (!still || still.s !== s) return;
    const x = W.make(s); x.strum(id, power); const q = x.out[0]; x.free();
    if (q) sound(q);
    if (own && !P.on) { const o = own; clearTimeout(o.rest); o.rest = setTimeout(() => { if (!P.on) fade(o); }, 20000); }
  },
  /** the last whole bars it has played, as many as it is set to; before there are so many, all from the start */
  played(s = state(), g = song()) {
    const b = bar(g), lastEv = log[log.length - 1], end = P.on ? beats : lastEv ? lastEv.at + 0.01 : 0, most = s.bars * b;
    if (!log.length) return null;
    const to = end <= most ? Math.min(most, Math.ceil(end / b) * b) : Math.floor(end / b) * b, start = Math.max(0, to - most);
    const events = log.filter(q => q.at >= start - 0.03 && q.at < to - 0.03).map(q => ({ ...q, b: q.at - start }));
    return events.length ? { events, beats: to - start } : null;
  },
};
Reflect.set(root, 'S88YardPlayer', P);
if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
