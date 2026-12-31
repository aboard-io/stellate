// THE LABS' STORE: what each lab is set to, in the song (song.labs.NAME; or, where a track has the lab as its instrument, that
// track's host.state), and everything that can be done to it, as plain functions with no page. A lab says (define):
//   id, title, fresh() a state to start from, read(o) a state whole and in range from any part of one
//   keys(s) its settings by name, setting(s, key) one of them: { path in the state, name, lo, hi, step, int?, def, show(v), read(text)?,
//     also(s, v)? the [path, value]s that go with it }, or with names: [...] for a choice (what is kept: the name, or values[i])
//   acts { name: (s, args, env) => nothing, or why not in plain words }: everything else, done to a copy of the state
//   no(s, { control, value })? why a value in its range cannot be set as things stand, or ''
//   follow(was, is)? ops on the rest of the song that go with a change of it
//   sheet(tr), from(s, tr), into(s, tr, t, act)? on a track, what of the state is kept in the track's own pattern: the pattern, the state
//     with what it says in it, and the ops that write that there
//   rest(was, is)? the [act, args]s that make what its settings do not cover: things added, joined, taken away
// Every lab has the acts set, choose, put too. ui/os/app/labs.js makes the commands of these. A page changes its copy and hands it
// over (page().push): the change is found and run as the commands that make it, so the page can do nothing a script cannot.
// Without the commands (a native plug-in's page, ui/drone-lab.js) the same functions run on the state the page holds.
// Where a lab needs a picture drawn, its page's file gives the drawing (screen), and the command asks for it.
// Defines window.S88LabStore.
(function (/** @type {typeof globalThis & Pick<Window, "S88Later">} */ root) {
'use strict';
/** @template T @param {T} x @returns {T} */
const clone = x => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const obj = (/** @type {unknown} */ x) => !!x && typeof x === 'object';
/** @type {(a: unknown, b: unknown) => boolean} */
const same = (a, b) => { if (a === b) return true; if (!obj(a) || !obj(b) || Array.isArray(a) !== Array.isArray(b)) return false; const p = Object.keys(a).filter(k => Reflect.get(a, k) !== undefined), q = Object.keys(b).filter(k => Reflect.get(b, k) !== undefined); return p.length === q.length && p.every(k => same(Reflect.get(a, k), Reflect.get(b, k))); };
/** @param {unknown} s @param {readonly (string | number)[]} path @returns {unknown} */
const at = (s, path) => path.reduce((x, k) => x == null ? undefined : Reflect.get(Object(x), k), s);
const put = (/** @type {object} */ s, /** @type {(string | number)[]} */ path, /** @type {unknown} */ v) => { const target = at(s, path.slice(0, -1)); if (!obj(target) || !Reflect.set(target, path[path.length - 1] ?? 'undefined', v)) throw new TypeError('Cannot set lab control'); };
/** @type {Map<string, StoredLab>} */
const labs = new Map();
// (a lab whose file waits is known by its name, and its file run when it is asked for: ui/later.js)
const find = (/** @type {string} */ id) => { if (!labs.has(id)) root.S88Later?.bring('labs', id); return labs.get(id); };
const lab = (/** @type {string} */ id) => { const l = find(id); if (!l) throw new Error('no lab ' + id); return l; };

// ---------------------------------------------------------------- a setting
/** a value as the setting keeps it: a number in its range, a typed text read ("3 s"), a choice's name found; undefined when it is none */
const kept = (/** @type {LabSettingDef} */ x, /** @type {unknown} */ v) => {
  if (x.names) { const t = String(v).trim().toUpperCase(), i = x.names.findIndex((/** @type {string} */ n) => String(n).toUpperCase() === t); return i < 0 ? undefined : x.values ? x.values[i] : x.names[i]; }
  if (typeof v === 'string') { const n = x.read ? x.read(v, '') : parseFloat(v); if (n == null) return undefined; v = n; }
  if (typeof v === 'boolean') v = v ? 1 : 0; if (typeof v !== 'number' || !isFinite(v)) return undefined;
  return clamp(x.int ? Math.round(v) : v, Number(x.lo), Number(x.hi));
};
/** @param {{ values?: readonly unknown[] | undefined, names?: string[] }} x @param {unknown} v */
const nameOf = (x, v) => {
  if (!x.values) return v;
  const i = x.values.indexOf(v);
  if (!x.names) throw new TypeError('Missing choice names');
  return x.names[i];
};
/** @type {Record<string, (s: object, a: LabArguments, env: object, l: StoredLab) => string | void>} */
const COMMON = {
  set: (s, a, _, l) => { const x = l.setting(s, a.control); if (!x || x.names) return 'There is no setting called ' + a.control + ' here'; const v = kept(x, a.value); if (v === undefined) return a.value + ' is not a value for ' + x.name; put(s, x.path, v); for (const [p, q] of x.also ? x.also(s, v) : []) put(s, p, q); return; },
  choose: (s, a, _, l) => { const x = l.setting(s, a.control); if (!x || !x.names) return 'There is no choice called ' + a.control + ' here'; const v = kept(x, a.value); if (v === undefined) return x.name + ' has no ' + a.value; put(s, x.path, v); for (const [p, q] of x.also ? x.also(s, v) : []) put(s, p, q); return; },
  put: (s, a, _, l) => { const next = l.read(clone(a.value)); for (const k in s) Reflect.deleteProperty(s, k); Object.assign(s, next); },
};

// ---------------------------------------------------------------- the state
const song = () => (root.S88 && root.S88.song) || null;
/** where it is kept: the song's own, or track t's instrument */
const base = (/** @type {string} */ id, /** @type {number | undefined} */ t) => (t == null ? ['labs', id] : ['tracks', t, 'host', 'state']);
/** is it there (on track t: is the track's instrument this lab)? */
const raw = (/** @type {string} */ id, /** @type {number | undefined} */ t, s = song()) => { if (!s) return undefined; if (t != null) { const h = s.tracks[t]?.host; return h && h.id === id ? h.state : undefined; } return s.labs && Reflect.get(s.labs, id); };
/** the state, whole, to look at (not to change: it is kept between looks): the song's, or a fresh one */
/** @type {WeakMap<object, {page: Pattern | null | undefined, s: object}>} */
const seen = new WeakMap();
/** @type {Map<string, object>} */
const fresh = new Map();
/** @template {keyof LabStates} K @overload @param {K} id @param {number} [t] @returns {LabStates[K]} */
/** @overload @param {string} id @param {number} [t] @returns {object} */
/** @returns {object} */
const state = (/** @type {string} */ id, /** @type {number | undefined} [t] */ t) => { const l = lab(id), r = raw(id, t); if (!r) { const old = fresh.get(id); if (old) return old; const made = l.fresh(); fresh.set(id, made); return made; } const tr = l.from && t != null ? root.S88.song.tracks[t] : null, page = tr && l.sheet?.(tr); let k = seen.get(r); if (!k || k.page !== page) seen.set(r, k = { page, s: tr && l.from ? l.from(l.read(clone(r)), tr) : l.read(clone(r)) }); return k.s; };
/** a state with one act done to a copy of it: { state, no: why not, or '' } */
const change = (/** @type {string} */ id, /** @type {object} */ was, /** @type {string} */ act, /** @type {LabArguments} */ args = {}, env = {}) => {
  const l = lab(id), f = l.acts[act] || COMMON[act], s = clone(was); if (!f) throw new Error('no act ' + id + '.' + act);
  const no = f(s, args, Object.assign({}, l.env ? l.env() : {}, env), l); return typeof no === 'string' ? { state: was, no } : { state: s, no: '' };
};
/** a state put in the song, as ops (the schema knows no lists in a lab: one whose length changes is set whole) */
const opsTo = (/** @type {string} */ id, /** @type {object} */ next, /** @type {number | undefined} [t] */ t, act = '') => { const O = root.S88Ops, r = raw(id, t); if (r) { const b = base(id, t); const l = lab(id); return O.diff(r, next, b).map((/** @type {Op} */ op) => (op.op === 'set' ? op : O.set(op.path, at(next, op.path.slice(b.length))))).concat(l.into && t != null ? l.into(next, root.S88.song.tracks[t], t, act) : []); } return t != null ? [] : root.S88.song.labs ? [O.set(['labs', id], next)] : [O.set(['labs'], { [id]: next })]; };
/** what the rest of the song does with a change of the lab in it (the West Distributor's rack turns with its knobs), as ops */
const follow = (/** @type {string} */ id, /** @type {object} */ was, /** @type {object} */ is, /** @type {number | undefined} */ t) => { const l = lab(id); return l.follow && t == null ? l.follow(was, is) : []; };
/** an act on the song's state, as ops: { ops, no } */
const ops = (/** @type {string} */ id, /** @type {string} */ act, /** @type {LabArguments} */ args = {}, /** @type {number | undefined} [t] */ t) => { const r = change(id, state(id, t), act, args); return { ops: r.no ? [] : opsTo(id, r.state, t, act).concat(follow(id, state(id, t), r.state, t)), no: r.no }; };

// ---------------------------------------------------------------- a change, as the acts that make it
const MOST = 24; // (more settings than this at once is another state: put)
/** @returns {[string, LabArguments][]} */
const acts = (/** @type {string} */ id, /** @type {object} */ was, /** @type {object} */ is) => {
  const l = lab(id);
  /** @type {[string, LabArguments][]} */ const out = []; let cur = was;
  const run = (/** @type {string} */ act, /** @type {LabArguments} */ args) => { const r = change(id, cur, act, args); if (!r.no && !same(r.state, cur)) { cur = r.state; out.push([act, args]); } };
  if (l.rest) for (const [act, args] of l.rest(cur, is)) run(act, args);
  for (const k of l.keys(is)) { const x = l.setting(cur, k), y = l.setting(is, k); if (!x || !y) continue; const v = at(is, y.path); if (!same(at(cur, x.path), v)) run(y.names ? 'choose' : 'set', { control: k, value: y.names ? nameOf(y, v) : v }); }
  if (out.length > MOST) { out.length = 0; cur = was; }
  if (!same(cur, is)) out.push(['put', { value: clone(is) }]); return out;
};

// ---------------------------------------------------------------- run
/** one act, by its command where there are commands. o: { t: the track, merge } */
const run = (/** @type {string} */ id, /** @type {string} */ act, /** @type {LabArguments} */ args = {}, /** @type {{t?: number | undefined, merge?: string}} */ o = {}) => {
  const C = root.S88C, name = id + '.' + act, a = o.t == null ? args : Object.assign({}, args, { t: o.t });
  if (C && C.get(name)) return C.exec(name, a, o.merge ? { merge: o.merge } : {}); const r = ops(id, act, args, o.t); if (r.no) { root.S88Host && root.S88Host.say(r.no); return false; } if (r.ops.length) root.S88Doc.dispatch(r.ops, { label: lab(id).title, merge: o.merge || null }); return true;
};
let steps = 0;
/** the press that is held, or 0: whatever it changes until it is let go is one step, however long it stays still */
let held = 0; if (typeof root.addEventListener === 'function') { root.addEventListener('pointerdown', () => { held = ++steps; }, true); for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, () => { held = 0; }, true); }
/** a page's hold on a lab. o: { t() the track it is the instrument of, or null; own(): { state, changed(state) } where there is no song
 * to keep it (a plug-in); moved(state): the song's state changed under it, a copy to have and to change }
 * run(act, args), then moved; push(state): what the page did to its copy, done by the commands; stop() */
/** @template {keyof LabStates} K @overload @param {K} id @param {LabPageOptions<LabStates[K]>} o @returns {LabPage<LabStates[K]>} */
/** @overload @param {string} id @param {LabPageOptions} o @returns {LabPage<object>} */
const page = (/** @type {string} */ id, /** @type {LabPageOptions} */ o) => {
  /** @type {unknown[]} */ let was = []; let key = '', when = 0, mine = false; const track = () => { const t = o.t && o.t(); return t == null ? undefined : t; }, own = () => (o.own && o.own()) || null, now = () => { const w = own(); return w ? lab(id).read(clone(w.state)) : state(id, track()); };
  const have = () => { const t = track(), l = lab(id), tr = l.sheet && t != null && song() && root.S88.song.tracks[t]; return [raw(id, t), tr ? l.sheet?.(tr) : null]; };
  const heard = () => { if (mine || own()) return; const r = have(); if (r[0] !== was[0] || r[1] !== was[1]) { was = r; o.moved(clone(state(id, track()))); } };
  // (one gesture is one step of undo; so are steps of the wheel or the keys on the same settings, until they pause. Two choices are two)
  let turned = '';
  const merge = (/** @type {[string, LabArguments][]} */ list) => { const g = held, t = Date.now(), what = list.every(([act]) => act === 'set') ? list.map(([, a]) => a.control).join() : ''; if (g) key = 'lab ' + id + ' held ' + g; else if (!/ #/.test(key) || t - when > 400 || !what || what !== turned) key = 'lab ' + id + ' #' + ++steps; when = t; turned = what; return key; };
  const doc = root.S88Doc; if (doc) doc.listeners.push(heard); was = have();
  return {
    now: () => clone(now()),
    run(/** @type {string} */ act, /** @type {LabArguments} */ args = {}) {
      const w = own(); key = ''; if (w) { const r = change(id, lab(id).read(clone(w.state)), act, args); if (r.no) return false; w.changed(r.state); o.moved(clone(r.state)); return true; }
      /** @type {unknown} */ let r; mine = true; try { r = run(id, act, args, { t: track() }); } finally { mine = false; } const done = () => { was = have(); o.moved(clone(state(id, track()))); }; if (root.S88C?.isThenable(r)) return r.then((/** @type {unknown} */ x) => { done(); return x; }); done(); return r;
    },
    push(/** @type {object} */ is) {
      const w = own(); if (w) { w.changed(is); return []; }
      const list = acts(id, state(id, track()), JSON.parse(JSON.stringify(is))); if (!list.length) return list; const m = merge(list), D = root.S88Doc; D.begin(); mine = true; try { for (const [act, args] of list) run(id, act, args, { t: track(), merge: m }); } finally { mine = false; D.end(); } was = have(); return list;
    },
    stop() { if (doc) { const i = doc.listeners.indexOf(heard); if (i >= 0) doc.listeners.splice(i, 1); } },
  };
};
/** what only a screen can do for a lab, by name: a page gives it (screen(name, fn)), a command asks for it (screen(name)) and says why not where there is none */
/** @type {Map<string, LabScreen>} */
const screens = new Map();
const screen = (/** @type {string} */ name, /** @type {LabScreen} [fn] */ fn) => { if (fn !== undefined) screens.set(name, fn); return screens.get(name) || null; };
/** @template {object} S @template {object} A @param {LabDefInput<S,A>} l */
const define = l => { labs.set(l.id, Object.assign({ keys: () => [], setting: () => null, acts: {} }, l)); return l; };
/** @param {unknown} o @param {string} k @returns {unknown} */
const prop = (o, k) => (obj(o) && k in o ? Reflect.get(o, k) : undefined);
// A running lab in node should not keep the process alive.
/** @param {unknown} t */
const unref = t => { if (obj(t) && 'unref' in t && typeof t.unref === 'function') t.unref(); };
root.S88LabStore = { prop, unref, define, get: find, all: () => { root.S88Later?.brings('labs'); return [...labs.keys()]; }, state, raw, base, change, ops, opsTo, follow, acts, run, page, screen, kept, nameOf, at, same, clone };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88LabStore;
})(typeof window !== 'undefined' ? window : globalThis);
