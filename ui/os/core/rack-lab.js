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
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const Store = () => root.S88LabStore, D = () => root.S88DroneVoices;
const msg = (/** @type {string} */ id) => (root.S88L10n ? root.S88L10n.t(id) : id);
/** @template T @param {number} n @param {(i: number) => T} f @returns {T[]} */
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

/** @typedef {{ program?: string, state?: unknown, at?: number[], gain?: number }} LabNodeConfig */
/** @typedef {{ id: string, mod?: string, config?: LabNodeConfig }} LabNode */
/** @typedef {{ node: LabNode }} LabSlot */
/** @typedef {{ design: number }} RackAt */
/** @typedef {{ key: string, say: string, value: string | number, choices: [string | number, string][] }} LabMenuItem */
/** @typedef {{ read?: (x: unknown) => unknown, setting?: (s: unknown, k: string) => LabSettingDef | null, acts?: Record<string, unknown> }} LabDefLike */
/** @typedef {{ no?: string, state?: unknown }} LabChangeResult */

/** @param {string} id @param {unknown} state @param {string} act @param {unknown} args @returns {LabChangeResult} */
const change = (id, state, act, args) => {
  const s = Store(), fn = s ? Reflect.get(s, 'change') : null;
  if (typeof fn !== 'function' || typeof state !== 'object' || state === null || typeof args !== 'object' || args === null) return { no: 'No lab store' };
  const r = fn.call(s, id, state, act, args);
  if (typeof r !== 'object' || r === null) return { no: 'Lab change failed' };
  const no = Reflect.get(r, 'no');
  return { no: typeof no === 'string' ? no : '', state: Reflect.get(r, 'state') };
};

/** @param {string} error @returns {{ error: string, ops: Op[] }} */
const fail = error => ({ error, ops: [] });

/** @param {unknown} v @returns {LabDefLike | null} */
const asLabDef = v => {
  if (typeof v !== 'object' || v === null) return null;
  const read = Reflect.get(v, 'read'), setting = Reflect.get(v, 'setting'), acts = Reflect.get(v, 'acts');
  /** @type {LabDefLike} */
  const out = {};
  if (typeof read === 'function') out.read = x => read.call(v, x);
  if (typeof setting === 'function') out.setting = (s, k) => setting.call(v, s, k);
  if (typeof acts === 'object' && acts !== null) out.acts = Object.assign({}, acts);
  return out;
};

/** @param {unknown} v @returns {v is [string, unknown]} */
const isActPair = v => Array.isArray(v) && typeof v[0] === 'string';

/**
 * a lab in a rack. O: { fresh(program), heard(state), menu(state), told(numbers) }
 * @template S
 * @template {object} H
 * @template T
 * @param {string} id
 * @param {{ fresh: (program?: string) => S, read: (raw: unknown) => S, heard: (state: S, config: LabNodeConfig) => H, menu: (state: S) => LabMenuItem[], told: (numbers: ArrayLike<number>) => T }} o
 */
const make = (id, o) => {
  /** @type {WeakMap<LabNodeConfig, S>} */
  const seen = new WeakMap();
  /** @type {WeakMap<LabNodeConfig, H>} */
  const said = new WeakMap();
  const lab = () => asLabDef(Store().get(id));
  /** @param {LabNode} n @returns {LabNodeConfig} */
  const kept = n => n.config || (n.config = {});
  /** @param {LabSlot} x @returns {S} */
  const state = x => {
    const c = kept(x.node);
    const hit = seen.get(c);
    if (hit !== undefined) return hit;
    const next = c.state ? o.read(Store().clone(c.state)) : o.fresh(c.program);
    seen.set(c, next);
    return next;
  };
  /** @param {string} act */
  const known = act => { const l = lab(); return !!(l?.acts && act in l.acts) || ['set', 'choose', 'put'].includes(act); };
  /** LIST done to it one after another: { ops, error } @param {Song} song @param {RackAt} at @param {LabSlot} x @param {[string, unknown][]} list @param {boolean} [quick] */
  const run = (song, at, x, list, quick = false) => {
    const was = state(x);
    /** @type {unknown} */
    let is = was;
    for (const [act, args] of list) {
      if (!known(act)) return fail(id + '.' + act + ' is not for one in a rack');
      const r = change(id, is, act, args || {});
      if (r.no) return fail(r.no);
      is = r.state;
    }
    if (Store().same(was, is)) return fail('');
    const design = song.micro?.[at.design];
    if (!design || !design.graph) return fail('No rack design');
    const g = Store().clone(design.graph);
    const node = g.nodes.find(n => n.id === x.node.id);
    if (!node) return fail('No module ' + x.node.id);
    Reflect.set(node, 'config', { state: is });
    return root.S88Racks.editOps(song, at, g, { quick });
  };
  return {
    id, state, known,
    /** @param {Song} song @param {number} _t @param {RackAt} at @param {LabSlot} x @param {object | null | undefined} set @param {boolean} [quick] */
    turned: (song, _t, at, x, set, quick = false) => {
      /** @type {[string, unknown][]} */
      const list = [];
      const l = lab();
      for (const [k, v] of Object.entries(set || {})) {
        if (k === 'acts') {
          if (!Array.isArray(v) || !v.every(isActPair)) return fail('ACTS is a list of [act, args]');
          list.push(...v); continue;
        }
        const q = l?.setting ? l.setting(state(x), k) : null;
        if (!q && !(l?.acts && k in l.acts)) return fail('There is no control called ' + k);
        list.push(q ? [q.names ? 'choose' : 'set', { control: k, value: v }] : [k, { value: v }]);
      }
      return run(song, at, x, list, quick);
    },
    /** @param {Song} song @param {RackAt} at @param {LabSlot} x @param {string} act @param {unknown} args */
    act: (song, at, x, act, args) => run(song, at, x, [[act, args]]),
    /** @param {LabSlot} x */
    menu: x => o.menu(state(x)),
    /** @param {LabNode} n */
    heard: n => {
      const c = kept(n);
      let h = said.get(c);
      if (!h) { h = o.heard(state({ node: n }), c); said.set(c, h); }
      return { ...h, name: n.mod };
    },
    told: o.told,
  };
};

const L = { LFOS: 12, VOICES: 4, NODES: 12, INSERTS: 16, BANDS: 13 }; // (src/stellate88/Drone.h)
const drone = make('drone', {
  fresh: program => D().preset(D().PRESETS.some(p => p.id === program) && program ? program : 'cab55'),
  read: raw => D().state(typeof raw === 'object' && raw !== null ? raw : null),
  // (as a track that has it as its instrument is told: a move from one sound to another begins with its note)
  heard: s => ({ drone: D().spec(s.travel ? { ...s, travel: { ...s.travel, at: 0, hold: 0 } } : s) }),
  menu: s => [
    { key: 'use', say: 'rack-lab-program', value: s.preset || '', choices: D().PRESETS.map(p => [p.id, p.name]) },
    { key: 'tuning', say: 'rack-lab-tuning', value: s.tuning, choices: root.S88DroneTunings.LIST.map(t => [t.id, t.name]) }],
  /** in the order of UnitDrone.cpp, says(); null while it is silent */
  told: f => {
    let i = 0;
    /** @param {number} n @returns {number[]} */
    const next = n => Array.prototype.slice.call(f, i, i += n);
    /** @param {number} n @param {number} k */
    const rows = (n, k) => range(n, () => next(k));
    if (!f || !next(1)[0]) return null;
    const lfo = rows(L.LFOS, 1 + L.VOICES), cube = rows(L.VOICES, 3), place = rows(L.VOICES, 3), hz = next(L.VOICES), open = next(L.VOICES), turns = next(L.VOICES), node = next(L.NODES), insert = next(L.INSERTS), [out, moved, blend, tick] = next(4);
    return { lfo, cube, place, hz, open, turns, node, insert, out, moved, blend, tick, bands: next(L.BANDS) };
  },
});
const F = () => root.S88MachineBuilder, SEEN = 16, HAMMERS = 8, PARTS = 12, STEEL = 49; // (src/stellate88/fourth/Works.h)
const builder = make('builder', {
  fresh: program => { const b = F(); return b ? b.start(program) : { preset: program || '' }; },
  read: raw => { const b = F(); return b ? b.read(raw) : { preset: '' }; },
  heard: s => { const b = F(); return { fourth: b ? b.spec(s, null) : null }; },
  menu: s => { const b = F(); return [{ key: 'use', say: 'builder-do-use', value: s.preset || '', choices: b ? b.START.map(p => [p.id, p.name]) : [] }]; },
  /** in the order of UnitFourth.cpp, says(), as a track's engine tells it (Studio.cpp, "fourth"); null while nobody turns it */
  told: f => {
    if (!f || !f.length) return null;
    /** @type {number[]} */
    const head = Array.prototype.slice.call(f, 0, 11);
    const [on = 0, turning = 0, first = 0, more = 0, frames = 0, events = 0, arbors = 0, rod = 0, owed = 0, stalled = 0, out = 0] = head;
    const from = first / SEEN;
    let i = 11;
    /** @param {number} n @returns {number[]} */
    const next = n => Array.prototype.slice.call(f, i, i += n);
    const load = next(arbors);
    const film = range(frames, () => [next(arbors), next(PARTS)]);
    return { on: on === 1, turning: turning === 1, pos: from + more, from, owed, stalled: stalled === 1, out, load, frames: film.flatMap(x => x[0] || []), parts: film.flatMap(x => x[1] || []), events: next(events * 7).map((v, k) => (k % 7 < 2 ? from + v : v)), rod, ring: next(STEEL), struck: next(HAMMERS) };
  },
});
const E = () => root.S88Lab85, FOUR = 4, WAVE = 64; // (src/stellate88/UnitEighty.cpp)
const s85 = make('s85', {
  fresh: () => E().read(null),
  read: raw => E().read(raw),
  // (AT: the tracks of the engine's its parts are, and how loud a track is in this rack: rack-tracks.js, design. With none it is silent)
  heard: (s, c) => ({ parts: range(FOUR, k => { const T = root.S88S85.TRACKS[k]; const keys = E().keys(s) || []; return { track: c.at ? (c.at[k] ?? -1) : -1, gain: +((c.gain || 1) * E().loud(s, k)).toPrecision(6), lo: T ? T.lo : 0, hi: T ? T.hi : 127, keys: keys.includes(k) ? 1 : 0, ...(T && T.id === 'drums' ? { pads: 8 } : {}) }; }) }),
  menu: s => {
    /** @type {[string | number, string][]} */
    const partChoices = E().PARTS.map(n => [n, n]);
    partChoices.push(['ALL', 'CHIP, FM, SPEECH']);
    return [
      { key: 'part', say: 'rack-85-keys', value: s.part, choices: partChoices },
      { key: 'plays', say: 'rack-85-plays', value: s.plays, choices: [['SONG', msg('rack-85-song')], ['PATTERNS', msg('rack-85-patterns')]] },
    ];
  },
  /** in the order of UnitEighty.cpp, says(): how loud each part has been, and the line */
  told: f => (f && f[0] ? { peaks: Array.prototype.slice.call(f, 1, 1 + FOUR), wave: Array.prototype.slice.call(f, 1 + FOUR, 1 + FOUR + WAVE) } : null),
});
const X = () => root.S88Sextant;
// (the unit is one for each key and says nothing: its page draws what the numbers do, ui/os/core/sextant-voice.js)
const sextant = make('sextant', {
  fresh: program => { const p = X().PRESETS.find(q => q.id === program) || X().PRESETS[0]; return p ? p.make() : { fm: [], alg: null, smooth: 0 }; },
  read: raw => X().read(raw),
  heard: s => ({ fm: s.fm, ...(s.alg ? { alg: s.alg } : {}), smooth: s.smooth }),
  menu: s => [
    { key: 'use', say: 'sextant-do-use', value: s.preset || '', choices: X().PRESETS.map(p => [p.id, p.name]) },
    { key: 'smooth', say: 'sextant-converter', value: s.smooth, choices: [[0, msg('sextant-grain')], [1, msg('sextant-smooth')]] }],
  told: () => null,
});
/** the mark that what a unit says goes by (RackLook::tagOf, its last 24 bits): of the slot that module NAME is in (rack-net.js, slotName) @param {string} name */
const mark = name => { let h = 2166136261; for (const c of root.S88RackNet.slotName(name)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return (h || 1) & 0xffffff; };
/** what module NAME says in frame F ([mark, how many, numbers...] for each unit; N numbers), or null @param {ArrayLike<number>} f @param {number} n @param {string} name @returns {number[] | null} */
const said = (f, n, name) => {
  const m = mark(name);
  for (let i = 0; i + 2 < n;) {
    const k = f[i + 1];
    if (k === undefined) break;
    if (f[i] === m) return Array.prototype.slice.call(f, i + 2, i + 2 + k);
    if (!(k > 0)) break;
    i += 2 + k;
  }
  return null;
};
const LABS = { drone, builder, s85, sextant };
/** @param {{ lab?: string } | null | undefined} w */
const of = w => (w && (w.lab === 'drone' ? drone : w.lab === 'builder' ? builder : w.lab === 's85' ? s85 : w.lab === 'sextant' ? sextant : null)) || null;
root.S88RackLabs = { ...LABS, said, mark, of };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88RackLabs;
})(typeof window !== 'undefined' ? window : globalThis);
