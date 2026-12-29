// STELLATE 88 core: A LAB AS AN INSTRUMENT IN A RACK (docs/RACKS.md, Whole instruments). What a lab is set to, and what can be done
// to it, are in lab-store.js, for the song's own lab and for a track that has it as its instrument. Here a module of a rack has it:
// its state is the module's own (its MODEL's config.state), so a rack may hold two, each its own.
//   L.state(x)                    what X ({ node }) is set to, whole: to look at, not to change
//   L.turned(song, t, at, x, set) the ops for `rack.face`: SET is { a control's name: value, a choice's: its name, use: a program },
//                                 or { acts: [[act, args], ...] }, all that one gesture did
//   L.act(song, at, x, act, args) one act of the lab, as `rack.inside` runs its commands
//   L.menu(x)                     what is not on its face
//   L.heard(node)                 the config its unit in the engine is given
//   L.told(numbers)               what that unit says of itself (Unit::says), by name
// Before anything is changed it holds only the name of the program it started from.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const Store = () => root.S88LabStore, D = () => root.S88DroneVoices;
const msg = (/** @type {string} */ id) => (root.S88L10n ? root.S88L10n.t(id) : id);
const range = (/** @type {number} */ n, /** @type {(i: number) => any} */ f) => Array.from({ length: n }, (_, i) => f(i));

/** a lab in a rack. O: { fresh(program), heard(state), menu(state), told(numbers) } @param {string} id @param {any} o */
const make = (id, o) => {
  const seen = new WeakMap(), said = new WeakMap(), lab = () => Store().get(id);
  const kept = (/** @type {any} */ n) => n.config || (n.config = {});
  const state = (/** @type {any} */ x) => { const c = kept(x.node); if (!seen.has(c)) seen.set(c, c.state ? lab().read(Store().clone(c.state)) : o.fresh(c.program)); return seen.get(c); };
  const known = (/** @type {string} */ act) => !!lab().acts[act] || ['set', 'choose', 'put'].includes(act);
  /** LIST done to it one after another: { ops, error } */
  const run = (/** @type {any} */ song, /** @type {any} */ at, /** @type {any} */ x, /** @type {[string, any][]} */ list, quick = false) => {
    const was = state(x); let is = was;
    for (const [act, args] of list) { if (!known(act)) return { error: id + '.' + act + ' is not for one in a rack', ops: [] }; const r = Store().change(id, is, act, args || {}); if (r.no) return { error: r.no, ops: [] }; is = r.state; }
    if (Store().same(was, is)) return { error: '', ops: [] };
    const g = Store().clone(song.micro[at.design].graph); g.nodes.find((/** @type {any} */ n) => n.id === x.node.id).config = { state: is };
    return root.S88Racks.editOps(song, at, g, { quick });
  };
  return {
    id, state, known,
    turned: (/** @type {any} */ song, /** @type {number} */ _t, /** @type {any} */ at, /** @type {any} */ x, /** @type {any} */ set, quick = false) => {
      const list = /** @type {[string, any][]} */ ([]);
      for (const [k, v] of Object.entries(set || {})) {
        if (k === 'acts') { if (!Array.isArray(v) || v.some(q => !Array.isArray(q))) return { error: 'ACTS is a list of [act, args]', ops: [] }; list.push(...v); continue; }
        const q = lab().setting(state(x), k); if (!q && !lab().acts[k]) return { error: 'There is no control called ' + k, ops: [] };
        list.push(q ? [q.names ? 'choose' : 'set', { control: k, value: v }] : [k, { value: v }]);
      }
      return run(song, at, x, list, quick);
    },
    act: (/** @type {any} */ song, /** @type {any} */ at, /** @type {any} */ x, /** @type {string} */ act, /** @type {any} */ args) => run(song, at, x, [[act, args]]),
    menu: (/** @type {any} */ x) => o.menu(state(x)),
    heard: (/** @type {any} */ n) => { const c = kept(n); if (!said.has(c)) said.set(c, o.heard(state({ node: n }), c)); return { ...said.get(c), name: n.mod }; },
    told: o.told,
  };
};

const L = { LFOS: 12, VOICES: 4, NODES: 12, INSERTS: 16, BANDS: 13 }; // (src/stellate88/Drone.h)
const drone = make('drone', {
  fresh: (/** @type {string} */ program) => D().preset(D().PRESETS.some((/** @type {any} */ p) => p.id === program) ? program : 'cab55'),
  // (as a track that has it as its instrument is told: a move from one sound to another begins with its note)
  heard: (/** @type {any} */ s) => ({ drone: D().spec(s.travel ? { ...s, travel: { ...s.travel, at: 0, hold: 0 } } : s) }),
  menu: (/** @type {any} */ s) => [
    { key: 'use', say: 'rack-lab-program', value: s.preset, choices: D().PRESETS.map((/** @type {any} */ p) => [p.id, p.name]) },
    { key: 'tuning', say: 'rack-lab-tuning', value: s.tuning, choices: root.S88DroneTunings.LIST.map((/** @type {any} */ t) => [t.id, t.name]) }],
  /** in the order of UnitDrone.cpp, says(); null while it is silent */
  told: (/** @type {ArrayLike<number>} */ f) => {
    let i = 0; const next = (/** @type {number} */ n) => Array.prototype.slice.call(f, i, i += n), rows = (/** @type {number} */ n, /** @type {number} */ k) => range(n, () => next(k)); if (!f || !next(1)[0]) return null;
    const lfo = rows(L.LFOS, 1 + L.VOICES), cube = rows(L.VOICES, 3), place = rows(L.VOICES, 3), hz = next(L.VOICES), open = next(L.VOICES), turns = next(L.VOICES), node = next(L.NODES), insert = next(L.INSERTS), [out, moved, blend, tick] = next(4);
    return { lfo, cube, place, hz, open, turns, node, insert, out, moved, blend, tick, bands: next(L.BANDS) };
  },
});
const F = () => root.S88MachineBuilder, SEEN = 16, HAMMERS = 8, PARTS = 12, STEEL = 49; // (src/stellate88/fourth/Works.h)
const builder = make('builder', {
  fresh: (/** @type {string} */ program) => F().start(program),
  heard: (/** @type {any} */ s) => ({ fourth: F().spec(s, null) }),
  menu: (/** @type {any} */ s) => [{ key: 'use', say: 'builder-do-use', value: s.preset, choices: F().START.map((/** @type {any} */ p) => [p.id, p.name]) }],
  /** in the order of UnitFourth.cpp, says(), as a track's engine tells it (Studio.cpp, "fourth"); null while nobody turns it */
  told: (/** @type {ArrayLike<number>} */ f) => {
    if (!f || !f.length) return null; const [on, turning, first, more, frames, events, arbors, rod, owed, stalled, out] = Array.prototype.slice.call(f, 0, 11), from = first / SEEN;
    let i = 11; const next = (/** @type {number} */ n) => Array.prototype.slice.call(f, i, i += n), load = next(arbors), film = range(frames, () => [next(arbors), next(PARTS)]);
    return { on: on === 1, turning: turning === 1, pos: from + more, from, owed, stalled: stalled === 1, out, load, frames: film.flatMap((/** @type {any} */ x) => x[0]), parts: film.flatMap((/** @type {any} */ x) => x[1]), events: next(events * 7).map((/** @type {number} */ v, /** @type {number} */ k) => (k % 7 < 2 ? from + v : v)), rod, ring: next(STEEL), struck: next(HAMMERS) };
  },
});
const E = () => root.S88Lab85, FOUR = 4, WAVE = 64; // (src/stellate88/UnitEighty.cpp)
const s85 = make('s85', {
  fresh: () => E().read(null),
  // (AT: the tracks of the engine's its parts are, and how loud a track is in this rack: rack-tracks.js, design. With none it is silent)
  heard: (/** @type {any} */ s, /** @type {any} */ c) => ({ parts: range(FOUR, k => { const T = root.S88S85.TRACKS[k]; return { track: c.at ? c.at[k] : -1, gain: +((c.gain || 1) * E().loud(s, k)).toPrecision(6), lo: T.lo, hi: T.hi, keys: E().keys(s).includes(k) ? 1 : 0, ...(T.id === 'drums' ? { pads: 8 } : {}) }; }) }),
  menu: (/** @type {any} */ s) => [
    { key: 'part', say: 'rack-85-keys', value: s.part, choices: [...E().PARTS.map((/** @type {string} */ n) => [n, n]), ['ALL', 'CHIP, FM, SPEECH']] },
    { key: 'plays', say: 'rack-85-plays', value: s.plays, choices: [['SONG', msg('rack-85-song')], ['PATTERNS', msg('rack-85-patterns')]] }],
  /** in the order of UnitEighty.cpp, says(): how loud each part has been, and the line */
  told: (/** @type {ArrayLike<number>} */ f) => (f && f[0] ? { peaks: Array.prototype.slice.call(f, 1, 1 + FOUR), wave: Array.prototype.slice.call(f, 1 + FOUR, 1 + FOUR + WAVE) } : null),
});
const X = () => root.S88Sextant;
// (the unit is one for each key and says nothing: its page draws what the numbers do, ui/os/core/sextant-voice.js)
const sextant = make('sextant', {
  fresh: (/** @type {string} */ program) => (X().PRESETS.find((/** @type {any} */ p) => p.id === program) || X().PRESETS[0]).make(),
  heard: (/** @type {any} */ s) => ({ fm: s.fm, ...(s.alg ? { alg: s.alg } : {}), smooth: s.smooth }),
  menu: (/** @type {any} */ s) => [
    { key: 'use', say: 'sextant-do-use', value: s.preset || '', choices: X().PRESETS.map((/** @type {any} */ p) => [p.id, p.name]) },
    { key: 'smooth', say: 'sextant-converter', value: s.smooth, choices: [[0, msg('sextant-grain')], [1, msg('sextant-smooth')]] }],
  told: () => null,
});
/** the mark that what a unit says goes by (RackLook::tagOf, its last 24 bits): of the slot that module NAME is in (rack-net.js, slotName) @param {string} name */
const mark = name => { let h = 2166136261; for (const c of root.S88RackNet.slotName(name)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return (h || 1) & 0xffffff; };
/** what module NAME says in frame F ([mark, how many, numbers...] for each unit; N numbers), or null @param {ArrayLike<number>} f @param {number} n @param {string} name */
const said = (f, n, name) => { const m = mark(name); for (let i = 0; i + 2 < n;) { const k = f[i + 1]; if (f[i] === m) return Array.prototype.slice.call(f, i + 2, i + 2 + k); if (!(k > 0)) break; i += 2 + k; } return null; };
/** @type {Record<string, any>} */ const LABS = { drone, builder, s85, sextant };
root.S88RackLabs = { ...LABS, said, mark, /** the lab that whole W is, or null @param {any} w */ of: w => (w && LABS[w.lab]) || null };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88RackLabs;
})();
