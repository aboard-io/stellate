// What a lamp, a needle or a moving picture of an instrument is driven by, and when it may move: it shows something the engine
// measured, or something worked out exactly from the sound's own clock, and it stands still when nothing sounds.
//   needle()            a VU needle's movement: { v, to(target, secs) }. It is 99 in a hundred of the way in 0.3 s and goes 1.2 in
//                       a hundred past it, as the VU standard asks, however many pictures a second there are
//   loud(rms)           where a VU needle stands for a level: 0 at rest, 1 at the end of the scale, which is -12 dBFS
//   rms(samples)        the level of some samples, 0..1
//   level(place)        one shared measurement of a track (M.watch 'level'): { rms(), live(), stop() }. place() says which, or null.
//                       While the eight there may be are taken it is not live: a reading that is missing, never a guess
//   voices(place)       which voice has which note, likewise shared: { of(note) -> { slot, held, level } or null, slot(i) -> { note, held,
//                       level } or null, live(), stop() }
//   wave(place)         a track's own wave, for a scope: { samples(), rate, live(), stop() }: its last 512 points, about 12000 a second. While it
//                       cannot be measured, the project's, if nothing else sounds; or null
//   drone(place)        inside a track's Drone Lab: { now() -> { lfo, bands } (ui/bridge.js, M.watch 'drone') or null, live(), stop() }
//   rack(place, hear)   the lamps of a track's rack: hear(frame), the engine's answer to `rackLook` (src/stellate88/RackLook.h)
//   units(place)        what the instruments in a track's rack say of themselves: { said(name) -> its numbers or null, live(), stop() }
//   clock()             seconds of the sound's own clock, which stops when the sound does
//   runs()              the sound is running
//   sounds(t, i)        a voice of track T is sounding, or its voice I: the engine's word. null where it does not say (a plug-in's page)
//   alone(t)            nothing else in the project sounds, so what comes out of it is track T's
//   pace(el)            when to draw: due(ms) -> seconds since the last picture, or 0 for not yet. At most 30 pictures a second,
//                       2 with reduced motion (a still reading, brought up to date), none while EL cannot be seen. due(ms, true) is
//                       for what a hand is moving, which reduced motion does not slow
//   of(win, source)     the same of another window's engine (a lesson's song is not the page's): { level, voices, drone, rack, wave, clock, runs, sounds, alone }
//   still()             the person asks for less motion
// Defines window.S88True.
(function (/** @type {any} */ root) {
'use strict';
let less = /** @type {any} */ (null);
const still = () => !!(root.matchMedia && (less ||= root.matchMedia('(prefers-reduced-motion: reduce)')).matches); // (asked once: it keeps its own answer up to date)

// a spring with a little less than critical damping. DAMP is what overshoots by 1.2 %; FAST is what is at 99 % after 0.3 s
const DAMP = 0.8153, FAST = 13.6;
function needle() {
  const n = { v: 0, d: 0,
    /** SECS later, on its way to TARGET: worked out, not stepped, so the picture rate does not change it */
    to(/** @type {number} */ target, /** @type {number} */ secs) {
      if (!(secs > 0)) return n.v;
      const x = n.v - target, a = DAMP * FAST, w = FAST * Math.sqrt(1 - DAMP * DAMP), e = Math.exp(-a * secs), c = Math.cos(w * secs), s = Math.sin(w * secs), b = (n.d + a * x) / w;
      n.v = target + e * (x * c + b * s); n.d = e * ((b * w - a * x) * c - (a * b + w * x) * s);
      if (Math.abs(n.v - target) < 1e-4 && Math.abs(n.d) < 1e-3) { n.v = target; n.d = 0; } // (it has come to rest)
      return n.v;
    },
    /** there at once, with no swing: a still reading */
    at(/** @type {number} */ target) { n.v = target; n.d = 0; return target; } };
  return n;
}
const loud = (/** @type {number} */ level) => Math.max(0, Math.min(1, level * 4));
const rms = (/** @type {ArrayLike<number> | null} */ x) => { if (!x || !x.length) return 0; let e = 0; for (let i = 0; i < x.length; ++i) e += x[i] * x[i]; return Math.sqrt(e / x.length); };

/** what the engine of WIN says */
const of = (
  /** @type {Window} */ win,
  /** @type {MeterSource | null} */ source = null
) => {
const M = () => source || win.S88Plain?.meters?.source;
/** one measurement, KIND, of the place that PLACE() says, for as long as it says one: take(d) hears each reading */
function one(
  /** @type {() => Parameters<S88Model['watch']>[0] | null} */ place,
  /** @type {Parameters<S88Model['watch']>[1]} */ kind,
  /** @type {Parameters<S88Model['watch']>[2]} */ take
) {
  /** @type {(() => void) | null} */
  let stop = null;
  let key = '', live = false, tried = 0;
  const off = () => { if (stop) stop(); stop = null; key = ''; live = false; };
  const look = () => {
    const at = place(), now = at ? JSON.stringify(at) : '';
    if (now !== key) off();
    const engine = M();
    if (!at || !now || stop || !engine || typeof engine.watch !== 'function') return;
    const t = Date.now(); if (now === key && t - tried < 500) return; tried = t; key = now;
    try {
      stop = engine.watch(at, kind, d => {
        live = !!d.live;
        if (live) take(d);
      }, { hz: 30 });
    }
    catch { stop = null; live = false; /* (eight are measured already: asked again in half a second) */ }
  };
  return { live: () => { look(); return live; }, stop: off };
}
function level(/** @type {() => any} */ place) {
  let db = -120; // (each value is the peak of 64 samples, in dB; a wave's rms is near its peak less 3 dB)
  const w = one(place, 'level', d => { if (!d.out || !d.out.length) return; let e = 0; for (const q of d.out) e += Math.pow(10, q / 10); db = 10 * Math.log10(Math.max(1e-12, e / d.out.length)) - 3; });
  return { ...w, rms: () => (w.live() && db > -90 ? Math.pow(10, db / 20) : 0) };
}
function voices(/** @type {() => any} */ place) {
  /** @type {any} */ let s = null; const w = one(place, 'voices', d => { s = d.slots; });
  const slot = (/** @type {number} */ i) => (w.live() && s[3 * i] >= 0 ? { note: s[3 * i], held: s[3 * i + 1] > 0, level: s[3 * i + 2] } : null);
  // (a key struck again while its last note still rings has two: the one that is held is the key's)
  return { ...w, slot, of: (/** @type {number} */ note) => { let best = null; if (w.live()) for (let i = 0; 3 * i < s.length; ++i) if (s[3 * i] === note && (!best || (!best.held && s[3 * i + 1] > 0))) best = { slot: i, held: s[3 * i + 1] > 0, level: s[3 * i + 2] }; return best; } };
}
function drone(/** @type {() => any} */ place) {
  /** @type {any} */ let x = null; const w = one(place, 'drone', d => { x = d; });
  return { ...w, now: () => (w.live() ? x : null) };
}
/** what a track's rack was asked of itself (ui/kit/rack-lamps.js): HEAR(frame) has each answer as it comes */
function rack(/** @type {() => any} */ place, /** @type {(f: Float32Array) => void} */ hear) { return one(place, 'rack', d => hear(d.frame)); }
/** what the instruments of a track's rack say of themselves beside their sound (src/stellate88/Taps.h, TAP_UNITS): { said(name) -> its numbers or null } */
function units(/** @type {() => any} */ place) {
  /** @type {any} */ let x = null; const w = one(place, 'units', d => { x = d; });
  return { ...w, said: (/** @type {string} */ name) => (w.live() && x ? win.S88Plain?.meters?.said?.(x.frame, x.count, name) : null) };
}
/** @type {{ context?: () => AudioContext | null, masterScope?: () => Float32Array | null } | null} */
let audioHost = null;
/** @param {{ context?: () => AudioContext | null, masterScope?: () => Float32Array | null } | null} host */
function setAudio(host) { audioHost = host || null; }
/** @param {{ S88Plain?: S88PlainApi }} w */
const audioApi = w => audioHost || w.S88Plain?._audio || null;
function wave(/** @type {() => any} */ place) {
  /** @type {any} */ let x = null; const w = one(place, 'wave', d => { x = d.wave.subarray(-512); });
  let rate = 12000;
  return { ...w, get rate() { return rate; }, samples() {
    if (w.live()) {
      const sr = M()?.sampleRate?.() || 48000;
      rate = sr / Math.max(1, Math.round(sr / 12000));
      return x;
    }
    const at = place(), W = audioApi(win);
    if (!at || !alone(at.t) || !W?.masterScope) return null;
    rate = audio()?.sampleRate || M()?.sampleRate?.() || 48000;
    return W.masterScope();
  } };
}

const audio = () => { const W = audioApi(win); return W && W.context ? W.context() : null; };
const clock = () => { const a = audio(); return a ? a.currentTime : root.performance.now() / 1000; };
const runs = () => { const a = audio(); return !a || a.state === 'running'; };
// (the engine reports a voice that is on at 0.15 or more; under that it has ended, and its meter is falling)
const ON = 0.14, any = (/** @type {ArrayLike<number> | undefined} */ list, least = ON) => { if (list) for (let i = 0; i < list.length; ++i) if (list[i] >= least) return true; return false; };
const sounds = (/** @type {number} */ t, /** @type {number | null} */ i = null) => { const E = M(); if (!E || !E.activity || !E.activity[t]) return null; return runs() && (i == null ? any(E.activity[t]) : E.activity[t][i] >= ON); };
const alone = (/** @type {number} */ t) => { const E = M(); if (!E || !E.activity) return false; return E.activity.every((/** @type {any} */ list, /** @type {number} */ i) => i === t || !any(list, 0.0005)); };
return { level, voices, drone, rack, units, wave, clock, runs, sounds, alone, setAudio };
};

/** @type {WeakMap<Element, { on: boolean }>} */ const watched = new WeakMap();
/** @type {IntersectionObserver | null} */ let eye = null;
/** EL can be seen: the page is in front, and some of EL is in the window */
function seen(/** @type {any} */ el, initial = true) {
  const doc = root.document; if (!el || !doc || doc.visibilityState === 'hidden' || !el.isConnected) return false;
  if (el.closest('.is-alive')) return true; // (a page whose displays are seen on a thing in the room: ui/room/synth-live.js)
  if (!root.IntersectionObserver) {
    const r = el.getClientRects()[0];
    return !!r && r.bottom > 0 && r.right > 0 && r.top < root.innerHeight && r.left < root.innerWidth;
  }
  let w = watched.get(el); if (!w) { eye = eye || new root.IntersectionObserver((/** @type {any[]} */ list) => { for (const e of list) { const q = watched.get(e.target); if (q) q.on = e.isIntersecting; } }); watched.set(el, w = { on: initial }); eye.observe(el); }
  return w.on;
}
function forget(/** @type {Element} */ el) {
  eye?.unobserve(el);
  watched.delete(el);
}
function pace(/** @type {any} */ el) {
  let last = -1e9; const see = typeof el === 'function' ? el : () => el;
  // (a few ms early: the screen's own 60 or 120 a second never lands on a thirtieth exactly)
  return { due(/** @type {number} */ ms, free = false) { const gone = ms - last; if (gone < (!free && still() ? 500 : 1000 / 30 - 3) || !seen(see())) return 0; last = ms; return Math.min(1, gone / 1000); }, now() { last = -1e9; } };
}
root.S88True = { needle, loud, rms, seen, forget, pace, still, of, ...of(root) };
})(typeof window !== 'undefined' ? window : globalThis);
