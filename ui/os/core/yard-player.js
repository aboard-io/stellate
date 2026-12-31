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
(function (/** @type {any} */ root) {
'use strict';
const Store = root.S88LabStore, K = root.S88SeqKit, W = root.S88YardWorld; if (!Store || !W) return; const TICK = 8, LATE = 0.25, KEPT = 4096;
const M = () => root.S88, song = () => M().song, state = () => Store.state('yard'), now = () => root.performance.now(), bpmOf = (/** @type {any} */ s, /** @type {number} */ b) => (s.follow ? M().transport.playing && M().transport.bpm || song().bpm || 120 : W.value(s, 'tempo', b));
/** @type {any} */ const P = { on: false, busy: false, say: '', heard: new Set(), changed: new Set() }, tell = () => { for (const f of [...P.changed]) f(); };
/** @type {any} */ let w = null; /** @type {any} */ let still = null; /** @type {any} */ let was = null; let beats = 0, last = 0, timer = 0, calm = 0; /** @type {any} (made when it starts) */ let keep = null; /** @type {any[]} */ let due = []; /** @type {any[]} */ let log = [];
/** beats in a bar of the song */
const bar = (s = song()) => { const m = s.meter || { num: 4, den: 4 }; return m.num * 4 / m.den; };

// ---------------------------------------------------------------- what sounds it
/** the track it plays, or -1: its own voice (where there is no other engine, the first track that can) */
P.track = (s = state()) => { const l = song().tracks, ok = (/** @type {number} */ t) => !!l[t] && l[t].mode !== 2 && l[t].mode !== 4; return ok(s.track) ? s.track : P.able() ? -1 : l.findIndex((/** @type {any} */ _, /** @type {number} */ t) => ok(t)); };
P.able = () => !!(root.S88Web && root.S88Web.engine && root.AudioContext);
/** the song as a lock sees it for a voice that is on no track: that voice as its only one */
const alone = (/** @type {any} */ s) => ({ ...song(), tracks: [{ mode: 0, div: 1, patterns: [], follow: 'OFF', ...(s.lock && { lock: s.lock }) }] });
/** what the notes are made of: { song, t, e: S88SeqKit.env, lock } */
P.env = (t = P.track(), s = state()) => { const g = t < 0 ? alone(s) : song(), i = Math.max(0, t); return { song: g, t: i, e: K.env(g, i), lock: (/** @type {number} */ at, /** @type {number} */ n) => P.held(g, i, at, n) }; };
/** a key as the app's lock has it at a step of the song (ui/os/app/lock.js). The song's own key is the usual one, and there it is already */
P.held = (/** @type {any} */ g, /** @type {number} */ t, /** @type {number} */ at, /** @type {number} */ n) => (g.tracks[t].mode === 3 || root.S88Lock.of(g.tracks[t]).to === 'key' ? { n } : root.S88App.lock.put(g, t, at, n));
/** @type {any} */ let own = null; const ringing = new Map();
/** the pitches of its own voice: { fixed, tuning }. Each key of its engine is laid at the pitch that the song's tuning gives it, or, FIXED, at the line
 * that a lock with lines of its own (a scale by its cents) draws it to: that is the line itself and not the key beside it. tuning null: plain keys */
/** @type {{ id: string, r: any }} */ let laid = { id: '', r: null };
P.pitches = (s = state()) => {
  const g = alone(s), tr = g.tracks[0], L = root.S88Lock, T = root.S88TuningLine, k = L.of(tr), id = JSON.stringify([k, g.key, g.scale, g.tuning, g.ref]); if (laid.id === id) return laid.r;
  const fixed = !!k.steps?.length && !!k.pull, lines = fixed ? L.linesAt(g, tr, k, 0) : [], scale = /** @type {number[]} */ ([]), map = /** @type {number[]} */ ([]); let plain = true;
  for (let n = 0; n < 128; ++n) { const p = T.pitchOf(g, tr, n), at = L.tuned(g, tr, n); if (p == null || at == null) { map.push(-1); plain = false; continue; } const c = Math.max(0, p * 100 + (lines.length ? lines[L.nearest(lines, at)].c - at : 0)); if (Math.abs(c - n * 100) > 0.01) plain = false; scale.push(Math.round(c * 1000) / 1000); map.push(scale.length); }
  laid = { id, r: { fixed: fixed && lines.length > 0, tuning: plain || !scale.length ? null : { name: 'THE YARD', scale, map, size: 128, octave: 0, first: 0, last: 127, root: 0, keyed: 0, ref: -1, hz: 0 } } }; return laid.r;
};
// (as loud as a song, though it is one voice that is struck now and then: each voice brought to one level, in dB, and what is left between a full
// yard and a sparse one narrowed by the bus compressor. The limiter takes the peaks. Held by tests/yard-level.test.mjs)
const GAIN = /** @type {Record<string, number>} */ ({ 'Kalimba, model': 14, 'Marimba, model': 15, 'Vibraphone, model': 18, 'Tubular bells, model': 17, 'Harp, model': 10, 'Grand piano, model': 14, 'Synth pluck': 17, 'Soft saw pad': 20 }), LEVEL = { bus: 1, busThr: -30, busRatio: 4, busAtk: 8, busMake: 14, ceiling: -1.5 };
/** a voice as a song of one track */
const voiced = P.voiced = async (/** @type {string} */ name, /** @type {Tuning | null} */ tuning) => { const L = root.S88L; await L.presetsReady('patches'); const g = root.S88Schema.readSong(M().initSong(1)), tr = g.tracks[0], rec = root.S88Library.named(L.loadPresets('patches') || [], name); tr.mode = 0; if (rec) tr.patch = L.patchFrom(rec); tr.level = 80; g.master = 85; g.mix = { ...g.mix, ...LEVEL, gain: GAIN[name] ?? 14 }; if (tuning) g.tuning = tuning; return g; };
const fade = (/** @type {any} */ o) => { clearTimeout(o.rest); if (own === o) own = null; o.gain.gain.setTargetAtTime(0, o.ac.currentTime, 0.2); setTimeout(() => { o.engine.dispose(); o.gain.disconnect(); }, 1500); };
// (one engine is made however many ask for it, and WANTED says whose turn asked last: when that turn is over before the engine is there, it is let go
// unheard. A stop is the end of a turn)
/** @type {Promise<boolean> | null} */ let making = null; let wanted = -1, turn = 0;
const create = async (/** @type {any} */ s) => {
  /** @type {any} */ let engine = null; const name = s.voice, { tuning } = P.pitches(s); try {
    const g = await voiced(name, tuning); if (wanted !== turn) return false; engine = await root.S88Web.engine({ status() {}, failed: () => { if (own && own.engine === engine) { own = null; P.say = root.S88L10n.t('yard-no-sound'); P.stop(); } } });
    if (wanted === turn && (await engine.call('setSong', JSON.stringify(g), 1)) !== true) throw new Error('song'); if (wanted !== turn) { engine.dispose(); return false; }
    const ac = engine.context, gain = ac.createGain(); engine.node.connect(gain); gain.connect(ac.destination); own = { engine, gain, ac, name, tuning, rest: 0 }; return true;
  } catch (e) { if (engine) engine.dispose(); if (wanted === turn) { P.say = root.S88L10n.t('yard-no-sound'); (root.S88Faults || console).error('the yard has no voice', e); } return false; }
};
/** its own engine there and set to the voice; false: it has none, or nobody waits for it any more, and it plays nothing */
const voice = async (/** @type {any} */ s) => {
  const mine = wanted = turn, name = s.voice, { tuning } = P.pitches(s);
  while (!own) { making = making || create(s).finally(() => { making = null; }); const ok = await making; if (mine !== turn) return false; if (!ok) return false; }
  const o = own; clearTimeout(o.rest); if (o.name === name && o.tuning === tuning) return true; o.name = name; o.tuning = tuning;
  const g = await voiced(name, tuning); if (own !== o || o.name !== name || o.tuning !== tuning) return mine === turn && own === o; await o.engine.call('setSong', JSON.stringify(g), 0); return mine === turn;
};
const off = (/** @type {string} */ key) => { const r = ringing.get(key); if (!r) return; ringing.delete(key); clearTimeout(r.timer); if (r.t < 0) { if (own) own.engine.call('noteOff', 0, r.n, 64); } else M().noteOff(r.t, r.n); };
const ring = (/** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ v, /** @type {number} */ ms) => { const key = t + '/' + n; off(key); if (t < 0) { if (!own) return; own.engine.call('noteOn', 0, n, v); } else M().noteOn(t, n, v); ringing.set(key, { t, n, timer: setTimeout(() => off(key), Math.max(40, ms)) }); };
/** one event heard */
const sound = (/** @type {any} */ q) => {
  const s = state(), t = P.track(s), { e, lock } = P.env(t, s), k = K.key(e, q.d, q.low), n = e.pads ? k : lock(M().transport.playing ? M().transport.posSteps || 0 : 0, k).n;
  ring(t, e.pads ? 36 + n : t < 0 && P.pitches(s).fixed ? k : n, q.v, q.len * 60000 / bpmOf(s, q.b)); const at = { ...q, n }; for (const f of P.heard) f(at);
};

// ---------------------------------------------------------------- the clock
// where the song is, in beats, between the times that the engine says it; and which of its beats is the yard's first
const clock = { at: 0, when: 0, said: NaN, came: NaN, base: /** @type {number | null} */ (null) };
const songBeat = (/** @type {number} */ t) => { const T = M().transport, pos = (T.posSteps || 0) / 4, guess = clock.at + (t - clock.when) / 60000 * (T.bpm || song().bpm || 120); if (pos !== clock.said) { const off = pos - guess; clock.at = Number.isNaN(clock.said) || Math.abs(off) > 0.5 ? pos : guess + off * 0.2; clock.said = pos; } else clock.at = guess; clock.when = t; return clock.at; };
const unlock = () => { clock.base = null; clock.said = clock.came = NaN; };
/** how far it should have come by now */
const goal = (/** @type {number} */ t, /** @type {any} */ s) => {
  if (!s.follow || !M().transport.playing) { if (clock.base != null || !Number.isNaN(clock.said)) unlock(); return beats + Math.min(LATE, (t - last) / 1000) * bpmOf(s, beats) / 60; }
  const at = songBeat(t), long = bar(); if (clock.base == null) clock.base = Math.ceil((at - beats) / long - 1e-6) * long;
  // (the song has gone somewhere else, round its loop or by a hand: the bars still meet, and the yard's own time goes on. A loop may be
  // one bar long, so what tells is that the song went back, or on faster than it plays, and not how far it is from the yard)
  const gone = at < clock.came - 0.25 || at > clock.came + LATE * 8 || Math.abs(at - clock.base - beats) > long; clock.came = at;
  if (gone) { clock.base = Math.round((at - beats) / long) * long; if (at - clock.base - beats > 0.25) clock.base += long; }
  return Math.max(beats, Math.min(at - clock.base, beats + LATE * 2));
};
// (a phone puts the sound to sleep with the page, and a call does it too: the yard sleeps with it. Its notes are let go, nothing is kept for
// later, no timer runs, and it goes on from there when the sound is back. RAN: the sound has been heard to run since the start)
let ran = false; /** @type {any} */ let asleep = null;
const sounds = () => (own && P.track() < 0 ? own.ac : root.S88Web?.context?.()) || null, wake = () => { if (!asleep || asleep.state !== 'running') return; asleep.removeEventListener('statechange', wake); asleep = null; if (P.on) { last = now(); unlock(); loop(); } };
const sleep = (/** @type {any} */ ac) => { asleep = ac; w.drop(); for (const k of [...ringing.keys()]) off(k); ac.addEventListener('statechange', wake); };
const rouse = () => { if (asleep) { asleep.removeEventListener('statechange', wake); asleep = null; } ran = false; };
const loop = () => {
  timer = 0; if (!P.on || asleep) return; const ac = sounds(); if (ac) { if (ac.state === 'running') ran = true; else if (ran) { sleep(ac); return; } } const t = now(), s = state(); beats = goal(t, s); last = t;
  while (w.beat < beats) w.step();
  for (const q of w.out.splice(0)) due.push({ ...q, at: W.tight(s, q.b) });
  if (due.length) { const wait = []; for (const q of due) if (q.at <= beats + 1e-6) { const x = keep(s, q, 60000 / bpmOf(s, q.b)); if (!x) continue; log.push(q); try { sound(x); } catch (e) { (root.S88Faults || console).error('the yard', e); } } else wait.push(q); due = wait; if (log.length > KEPT) log.splice(0, log.length - KEPT); }
  if (!P.on) return; if (w.still() && !due.length) { calm = calm || t; if (t - calm > 1500) { P.stop(); return; } } else calm = 0;
  timer = setTimeout(loop, TICK); if (timer && /** @type {any} */ (timer).unref) /** @type {any} */ (timer).unref();
};
const begin = () => { const s = state(); keep = W.shaper(); if (w) w.free(); w = W.make(s); was = s; beats = 0; due = []; log = []; calm = 0; last = now(); unlock(); };
/** the song's yard is another: it goes on with it. Another start begins again */
const follow = (/** @type {string} */ why) => {
  // (another song: what was played belongs to the one before. The yard of this one begins)
  if (why === 'load') { log = []; due = []; if (P.on) { for (const k of [...ringing.keys()]) off(k); begin(); if (P.track() < 0) void voice(was); } return; }
  if (!P.on) return; const s = state(); if (own && P.track(s) < 0 && own.tuning !== P.pitches(s).tuning) void voice(s); if (s === was) return; const old = was; was = s;
  if (s.preset && s.preset !== old.preset) begin(); else w.change(s); if (s.follow !== old.follow) unlock();
  if (P.track(s) < 0 && (s.voice !== old.voice || P.track(old) >= 0)) void voice(s);
};
let listens = false;
P.start = async () => {
  if (P.on || P.busy) return P.on; const mine = ++turn; P.busy = true; P.say = ''; tell(); let ok = true;
  try { if (M().start) M().start(); if (!W.on) await W.ready(); if (P.track() < 0) ok = await voice(state()); } catch (e) { ok = false; if (mine === turn) P.say = root.S88L10n.t('yard-no-world'); (root.S88Faults || console).error('the yard', e); }
  if (mine !== turn) return false; P.busy = false; if (!ok) { tell(); return false; }
  if (!listens && root.S88Doc) { listens = true; root.S88Doc.listeners.push(follow); } P.on = true; begin(); tell(); loop(); return true;
};
P.stop = () => { ++turn; const was = P.on; P.on = P.busy = false; clearTimeout(timer); timer = 0; rouse(); for (const k of [...ringing.keys()]) off(k); if (own) { const o = own; clearTimeout(o.rest); o.rest = setTimeout(() => fade(o), 20000); } if (was) { w.free(); w = null; } tell(); };
P.again = () => { if (P.on) begin(); };
Object.defineProperty(P, 'beat', { get: () => (P.on ? w.beat : 0) }); Object.defineProperty(P, 'bpm', { get: () => bpmOf(state(), P.beat) });

// ---------------------------------------------------------------- the picture and the hand
P.poses = () => { if (P.on) return w.poses(); if (!W.on) return null; const s = state(); if (!still || still.s !== s) { if (still) still.w.free(); still = { s, w: W.make(s) }; } return still.w.poses(); };
P.hold = (/** @type {string} */ key, /** @type {number} */ x, /** @type {number} */ y) => P.on && w.hold(key, x, y); P.drop = () => { if (P.on) w.drop(); };
/** a finger across a thing, or a knock on it: while it plays it is one of its notes; else it is only heard */
P.strum = async (/** @type {number} */ id, power = 9) => {
  if (P.on) { w.strum(id, power); return; } const mine = turn; if (!W.on) await W.ready(); if (mine !== turn) return; P.poses(); const s = still.s; if (P.track() < 0 && !(await voice(s))) return; if (M().start) M().start(); if (!still || still.s !== s) return;
  const x = W.make(s); x.strum(id, power); const q = x.out[0]; x.free(); if (q) sound(q); if (own && !P.on) { const o = own; clearTimeout(o.rest); o.rest = setTimeout(() => { if (!P.on) fade(o); }, 20000); }
};
/** the last whole bars it has played, as many as it is set to; before there are so many, all from the start */
P.played = (s = state(), g = song()) => { const b = bar(g), end = P.on ? beats : log.length ? log[log.length - 1].at + 0.01 : 0, most = s.bars * b; if (!log.length) return null; const to = end <= most ? Math.min(most, Math.ceil(end / b) * b) : Math.floor(end / b) * b, start = Math.max(0, to - most), events = log.filter(q => q.at >= start - 0.03 && q.at < to - 0.03).map(q => ({ ...q, b: q.at - start })); return events.length ? { events, beats: to - start } : null; };
root.S88YardPlayer = P;
if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
