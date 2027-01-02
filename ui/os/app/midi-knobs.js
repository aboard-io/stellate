// STELLATE 88 core: A KNOB THAT FOLLOWS A MIDI CONTROLLER. Any number of the song, by its place in it (tracks.2.patch.cut), or a knob
// of an instrument on a track (tracks.2.host:level), or the shape of all its layers (tracks.2.env:a), taught to follow one controller. A sound's are kept with that sound, so they go
// where it goes; the rest are the song's. A controller moves one thing, and a thing follows one controller. No drawing here.
//   A.knobAt(at)          what stands there: { name, value 0..1, ops(0..1) }, or null
//   A.knobsLearned()      all there are: [{ cc, at }]
//   A.midiKnob(cc, v)     controller CC is at V, 0 to 127: true if something followed it
(function () {
'use strict';
const M = window.S88, C = window.S88C, A = window.S88App, O = window.S88Ops, Sch = window.S88Schema, T = /** @type {any} */ (window).S88Settings, HS = () => /** @type {any} */ (window).S88Hosts;
/** @typedef {any} Any */
const S = () => /** @type {Any} */ (M.song), clamp = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));
const parts = (/** @type {string} */ at) => String(at).split('.').map(k => /^\d+$/.test(k) ? +k : k);
/** the track a place is on and the place on it; on none, the song's own */
const split = (/** @type {string} */ at) => { const m = /^tracks\.(\d+)\.(.+)$/.exec(at); return m ? { t: Number(m[1]), own: m[2] || '' } : { t: -1, own: at }; };
/** the most of each part of an envelope that one control of the page reaches: milliseconds, and for the hold how loud */
const REACH = /** @type {Record<string, number>} */ ({ a: 5000, d: 8000, s: 100, r: 8000 });
/** the envelopes of the layers of a sound that are heard, as one setting: attack, decay, hold or release. Each layer moves by as
 *  much as the first does. value: 0..1. own(): is it the instrument's own still? read(u): what a place on it is, and place(v) where a time or a level is. ops(u): all of them put there */
A.layersShape = (/** @type {number} */ t, /** @type {string} */ f, song = S()) => {
  const patch = song.tracks[t]?.patch, loud = f === 's', most = REACH[f];
  const layers = M.layers(patch);
  const heard = layers.flatMap((/** @type {Any} */ o, /** @type {number} */ k) => o.type !== 'OFF' && o.level > 0 && o.env ? [k] : []);
  const was = (/** @type {number} */ k) => window.S88D.envShown(layers[k].env, layers[k])[f], first = heard.length ? was(heard[0]) : 0;
  const read = (/** @type {number} */ u) => Math.round((loud ? u : u ** 3) * most);
  const place = (/** @type {number} */ v) => (loud ? v / most : Math.cbrt(v / most));
  const own = () => { const o = M.layers(S().tracks[t]?.patch)[heard[0]], D = window.S88D; return !!o && (D.envKind(o.env, o) === 'NATURAL' || (f === 'r' && D.envOwn(o) && !o.env.ring)); };
  return { heard, value: place(first), read, place, own,
    ops: (/** @type {number} */ u) => A.envHeard(heard.map((/** @type {number} */ k) => {
      const n = read(u), to = loud ? was(k) + n - first : first > 0 ? was(k) * n / first : n;
      return O.set(['tracks', t, 'patch', 'ops', k, 'env', f], Math.max(0, Math.min(loud ? 100 : 10000, Math.round(to))));
    })) };
};
/** @param {string} at @returns {Any} */
A.knobAt = (at, s = S()) => {
  const { t, own } = split(String(at)); if (t >= 0 && !s.tracks[t]) return null;
  if (own.startsWith('patch.instrument.controls.')) {
    const key = own.slice('patch.instrument.controls.'.length);
    const inst = s.tracks[t]?.patch?.instrument, def = inst && M.INSTRUMENTS[inst.id];
    if (!def || !Object.hasOwn(def.limits, key)) return null;
    const [lo, hi] = def.limits[key];
    const ui = /** @type {any} */ (window);
    const control = ui.S88InstrumentSpecs?.[inst.id]?.controls.find((/** @type {{key:string}} */ c) => c.key === key);
    return { name: control ? ui.S88L10n.t(control.label) : T.word(key), value: clamp((inst.controls[key] - lo) / (hi - lo || 1)),
      ops: (/** @type {number} */ u) => [O.set(parts(at), Math.round(lo + clamp(u) * (hi - lo)))] };
  }
  if (own.startsWith('env:')) {
    const f = own.slice(4), q = t >= 0 && REACH[f] && s.tracks[t]?.mode !== 3 && A.layersShape(t, f, s);
    return q && q.heard.length ? { name: T.word(f), value: clamp(q.value), ops: (/** @type {number} */ u) => q.ops(clamp(u)) } : null;
  }
  if (own.startsWith('host:')) {
    const p = t >= 0 && HS()?.knob(s, t, own.slice(5));
    if (!p || p.why) return null;
    const log = p.curve === 'log' && p.min > 0;
    return { name: T.nice(p.label || p.name), value: clamp(log ? Math.log(p.value / p.min) / Math.log(p.max / p.min) : (p.value - p.min) / ((p.max - p.min) || 1)), ops: (/** @type {number} */ u) => HS().setOps(s, t, p.key, HS().fromNorm(p, clamp(u))).ops || [] };
  }
  const path = parts(at), n = /** @type {Any} */ (Sch.at(path)), k = String(path[path.length - 1]); if (!n || (n.t !== 'num' && n.t !== 'int')) return null;
  const parent = O.get(s, path.slice(0, -1)); if (!parent || typeof parent !== 'object' || (Array.isArray(parent) && !(+k in parent))) return null;
  if (k === 'singer') return {
    name: T.word(k), value: (parent.singer || 0)/n.max,
    ops: (/** @type {number} */ u) => {
      const id = Math.round(clamp(u)*n.max);
      return [O.set(path,id),...A.singerOps(path.slice(0,-1),id)];
    }
  };
  const d = T.how(n, k, { owner: parent }), v = O.get(s, path) ?? n.def ?? n.min, step = d.step || (n.t === 'int' ? 1 : (n.max - n.min) / 1000);
  return { name: T.word(k), value: clamp(d.curve ? T.placeAt(d, v) : (v - n.min) / ((n.max - n.min) || 1)),
    ops: (/** @type {number} */ u) => { const to = d.curve ? T.valueAt(d, clamp(u)) : +Math.max(n.min, Math.min(n.max, Math.round((n.min + clamp(u) * (n.max - n.min)) / step) * step)).toFixed(4); return to === v ? [] : A.lfoMoved([O.set(path, to)]); } };
};
const listOf = (/** @type {Any} */ o, /** @type {string} */ pre) => Object.entries(o || {}).map(([cc, at]) => ({ cc: +cc, at: pre + at }));
A.knobsLearned = () => { const s = S(); return [...listOf(s.midiKnobs, ''), ...s.tracks.flatMap((/** @type {Any} */ tr, /** @type {number} */ t) => [...listOf(tr.midiKnobs, 'tracks.' + t + '.'), ...listOf(tr.host && tr.host.cc, 'tracks.' + t + '.host:')])]; };
/** a list of them with this controller and this place gone, and CC there when it is given: undefined when nothing changes */
const put = (/** @type {Any} */ was, /** @type {number} */ cc, /** @type {string | null} */ own, /** @type {boolean} */ here) => { const now = Object.fromEntries(Object.entries(was || {}).filter(([k, v]) => +k !== cc && !(own != null && v === own))); if (here && cc >= 0) now[cc] = own; return O.equal(now, was || {}) ? undefined : now; };
/** place AT follows controller CC and nothing else does; under 0 it follows none */
function learnOps(/** @type {string} */ at, /** @type {number} */ cc) {
  const s = S(), { t, own } = split(at), ops = /** @type {Any[]} */ ([]);
  const host = own.startsWith('host:'), key = host ? HS().knob(s, t, own.slice(5)).key : own;
  const all = put(s.midiKnobs, cc, t < 0 ? own : null, t < 0); if (all) ops.push(O.set(['midiKnobs'], all));
  s.tracks.forEach((/** @type {Any} */ tr, /** @type {number} */ i) => {
    const mine = put(tr.midiKnobs, cc, i === t && !host ? own : null, i === t && !host); if (mine) ops.push(O.set(['tracks', i, 'midiKnobs'], mine));
    if (!tr.host && !(i === t && host)) return; const h = put(tr.host && tr.host.cc, cc, i === t && host ? key : null, i === t && host);
    if (h) ops.push(O.set(['tracks', i, 'host'], tr.host ? { ...O.clone(tr.host), cc: h } : { id: 'rack', v: 1, name: '', notes: 'KEYS', cc: h })); });
  // (a rack moves twelve of its knobs while it plays: one that is learned is made one of them)
  if (host && cc >= 0 && HS().at(s, t).kind === 'rack' && HS().params(s, t).find((/** @type {Any} */ p) => p.key === key).slot < 0) { const r = HS().assignOps(s, t, key); if (!r.error) ops.unshift(...r.ops); }
  return ops;
}
const nowAt = (/** @type {number} */ cc) => A.knobsLearned().filter((/** @type {Any} */ x) => x.cc === cc && A.knobAt(x.at));
A.midiKnob = (cc, v) => { const l = nowAt(cc); if (l.length) C.exec('midi.move', { cc, v }, { merge: 'midi ' + cc }); return l.length > 0; };
const some = (/** @type {() => number} */ r) => 'tracks.' + Math.floor(r() * S().tracks.length) + '.' + (r() < 0.5 ? 'level' : 'pan');
C.defs('zones', [
  { id: 'midi.tapPad', outside: 'it listens to a MIDI keyboard, and asks the browser for it', args: { on: 'bool?' }, label: 'TAP PAD', icon: 'metro', words: ['tap tempo', 'assign', 'controller'], on: () => A.capture.pad() != null,
    tip: () => A.capture.pad() == null ? 'The next pad that is struck taps the tempo from then on' : 'No pad taps the tempo any more', gen: () => ({ on: false }),
    examples: [{ say: 'the next pad that is struck taps the tempo', args: { on: true } }],
    run: async (_c, a) => {
      if (!(a.on ?? A.capture.pad() == null)) { A.capture.learn(false); return true; }
      const heard = () => M.plugin || !!window.S88State.U.zones.midi;
      if (!heard()) await C.exec('midi.web');
      if (!heard()) return false;
      A.capture.learn(true);
      window.S88Host.say(window.S88L10n.t('tap-next'));
      return true;
    } },
  { id: 'midi.learn', writes: ['tracks', 'midiKnobs', 'micro', 'tables'], args: { at: 'str', cc: 'int' }, label: 'FOLLOW A CONTROLLER', noIcon: 'a word', tip: 'A knob of a MIDI controller moves this setting', when: (c, a) => !!A.knobAt(a.at) && a.cc < 128, whyNot: 'There is no knob there',
    gen: (c, r) => ({ at: some(r), cc: Math.floor(r() * 120) }), run: (c, a) => learnOps(String(a.at), a.cc) },
  { id: 'midi.move', args: { cc: 'int', v: 'num' }, label: 'A CONTROLLER MOVES', noIcon: 'a knob', tip: 'What a MIDI controller does when it is turned', when: (c, a) => nowAt(a.cc).length > 0, whyNot: 'Nothing follows that controller',
    gen: (c, r) => { const l = A.knobsLearned(); return l.length ? { cc: l[0].cc, v: Math.floor(r() * 128) } : null; }, run: (c, a) => nowAt(a.cc).flatMap((/** @type {Any} */ x) => A.knobAt(x.at).ops(a.v / 127)) },
]);
})();
