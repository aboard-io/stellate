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
(function (/** @type {any} */ root) {
'use strict';
const clone = (/** @type {any} */ x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x))), clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const obj = (/** @type {any} */ x) => !!x && typeof x === 'object';
/** @type {(a: any, b: any) => boolean} */
const same = (a, b) => { if (a === b) return true; if (!obj(a) || !obj(b) || Array.isArray(a) !== Array.isArray(b)) return false; const p = Object.keys(a).filter(k => a[k] !== undefined), q = Object.keys(b).filter(k => b[k] !== undefined); return p.length === q.length && p.every(k => same(a[k], b[k])); };
const at = (/** @type {any} */ s, /** @type {(string | number)[]} */ path) => path.reduce((x, k) => (x == null ? undefined : x[k]), s);
const put = (/** @type {any} */ s, /** @type {(string | number)[]} */ path, /** @type {any} */ v) => { at(s, path.slice(0, -1))[path[path.length - 1]] = v; };
/** @type {Map<string, any>} */
const labs = new Map();
// (a lab whose file waits is known by its name, and its file run when it is asked for: ui/later.js)
const find = (/** @type {string} */ id) => { if (!labs.has(id)) root.S88Later?.bring('labs', id); return labs.get(id); };
const lab = (/** @type {string} */ id) => { const l = find(id); if (!l) throw new Error('no lab ' + id); return l; };

// ---------------------------------------------------------------- a setting
/** a value as the setting keeps it: a number in its range, a typed text read ("3 s"), a choice's name found; undefined when it is none */
const kept = (/** @type {any} */ x, /** @type {any} */ v) => {
  if (x.names) { const t = String(v).trim().toUpperCase(), i = x.names.findIndex((/** @type {any} */ n) => String(n).toUpperCase() === t); return i < 0 ? undefined : x.values ? x.values[i] : x.names[i]; }
  if (typeof v === 'string') { const n = x.read ? x.read(v, '') : parseFloat(v); if (n == null) return undefined; v = n; }
  if (typeof v === 'boolean') v = v ? 1 : 0; if (typeof v !== 'number' || !isFinite(v)) return undefined;
  return clamp(x.int ? Math.round(v) : v, x.lo, x.hi);
};
const nameOf = (/** @type {any} */ x, /** @type {any} */ v) => (x.values ? x.names[x.values.indexOf(v)] : v);
/** @type {Record<string, (s: any, a: any, env: any, l: any) => any>} */
const COMMON = {
  set: (s, a, _, l) => { const x = l.setting(s, a.control); if (!x || x.names) return 'There is no setting called ' + a.control + ' here'; const v = kept(x, a.value); if (v === undefined) return a.value + ' is not a value for ' + x.name; put(s, x.path, v); for (const [p, q] of x.also ? x.also(s, v) : []) put(s, p, q); },
  choose: (s, a, _, l) => { const x = l.setting(s, a.control); if (!x || !x.names) return 'There is no choice called ' + a.control + ' here'; const v = kept(x, a.value); if (v === undefined) return x.name + ' has no ' + a.value; put(s, x.path, v); for (const [p, q] of x.also ? x.also(s, v) : []) put(s, p, q); },
  put: (s, a, _, l) => { const next = l.read(clone(a.value)); for (const k in s) delete s[k]; Object.assign(s, next); },
};

// ---------------------------------------------------------------- the state
const song = () => (root.S88 && root.S88.song) || null;
/** where it is kept: the song's own, or track t's instrument */
const base = (/** @type {string} */ id, /** @type {number | undefined} */ t) => (t == null ? ['labs', id] : ['tracks', t, 'host', 'state']);
/** is it there (on track t: is the track's instrument this lab)? */
const raw = (/** @type {string} */ id, /** @type {number | undefined} */ t, s = song()) => { if (!s) return undefined; if (t != null) { const h = s.tracks[t] && s.tracks[t].host; return h && h.id === id ? h.state : undefined; } return s.labs && s.labs[id]; };
/** the state, whole, to look at (not to change: it is kept between looks): the song's, or a fresh one */
const seen = new WeakMap(), fresh = new Map();
const state = (/** @type {string} */ id, /** @type {number} [t] */ t) => { const l = lab(id), r = raw(id, t); if (!r) { if (!fresh.has(id)) fresh.set(id, l.fresh()); return fresh.get(id); } const tr = l.from && t != null ? song().tracks[t] : null, page = tr && l.sheet(tr); let k = seen.get(r); if (!k || k.page !== page) seen.set(r, k = { page, s: tr ? l.from(l.read(clone(r)), tr) : l.read(clone(r)) }); return k.s; };
/** a state with one act done to a copy of it: { state, no: why not, or '' } */
const change = (/** @type {string} */ id, /** @type {any} */ was, /** @type {string} */ act, args = {}, env = {}) => {
  const l = lab(id), f = l.acts[act] || COMMON[act], s = clone(was); if (!f) throw new Error('no act ' + id + '.' + act);
  const no = f(s, args, Object.assign({}, l.env ? l.env() : {}, env), l); return typeof no === 'string' ? { state: was, no } : { state: s, no: '' };
};
/** a state put in the song, as ops (the schema knows no lists in a lab: one whose length changes is set whole) */
const opsTo = (/** @type {string} */ id, /** @type {any} */ next, /** @type {number} [t] */ t, act = '') => { const O = root.S88Ops, r = raw(id, t); if (r) { const b = base(id, t); const l = lab(id); return O.diff(r, next, b).map((/** @type {any} */ op) => (op.op === 'set' ? op : O.set(op.path, at(next, op.path.slice(b.length))))).concat(l.into && t != null ? l.into(next, song().tracks[t], t, act) : []); } return t != null ? [] : song().labs ? [O.set(['labs', id], next)] : [O.set(['labs'], { [id]: next })]; };
/** what the rest of the song does with a change of the lab in it (the West Distributor's rack turns with its knobs), as ops */
const follow = (/** @type {string} */ id, /** @type {any} */ was, /** @type {any} */ is, /** @type {number | undefined} */ t) => { const l = lab(id); return l.follow && t == null ? l.follow(was, is) : []; };
/** an act on the song's state, as ops: { ops, no } */
const ops = (/** @type {string} */ id, /** @type {string} */ act, args = {}, /** @type {number} [t] */ t) => { const r = change(id, state(id, t), act, args); return { ops: r.no ? [] : opsTo(id, r.state, t, act).concat(follow(id, state(id, t), r.state, t)), no: r.no }; };

// ---------------------------------------------------------------- a change, as the acts that make it
const MOST = 24; // (more settings than this at once is another state: put)
const acts = (/** @type {string} */ id, /** @type {any} */ was, /** @type {any} */ is) => {
  const l = lab(id); /** @type {[string, any][]} */ const out = []; let cur = was;
  const run = (/** @type {string} */ act, /** @type {any} */ args) => { const r = change(id, cur, act, args); if (!r.no && !same(r.state, cur)) { cur = r.state; out.push([act, args]); } };
  if (l.rest) for (const [act, args] of l.rest(cur, is)) run(act, args);
  for (const k of l.keys(is)) { const x = l.setting(cur, k), y = l.setting(is, k); if (!x || !y) continue; const v = at(is, y.path); if (!same(at(cur, x.path), v)) run(y.names ? 'choose' : 'set', { control: k, value: y.names ? nameOf(y, v) : v }); }
  if (out.length > MOST) { out.length = 0; cur = was; }
  if (!same(cur, is)) out.push(['put', { value: clone(is) }]); return out;
};

// ---------------------------------------------------------------- run
/** one act, by its command where there are commands. o: { t: the track, merge } */
const run = (/** @type {string} */ id, /** @type {string} */ act, args = {}, /** @type {any} */ o = {}) => {
  const C = root.S88C, name = id + '.' + act, a = o.t == null ? args : Object.assign({}, args, { t: o.t });
  if (C && C.get(name)) return C.exec(name, a, o.merge ? { merge: o.merge } : {}); const r = ops(id, act, args, o.t); if (r.no) { root.S88Host && root.S88Host.say(r.no); return false; } if (r.ops.length) root.S88Doc.dispatch(r.ops, { label: lab(id).title, merge: o.merge || null }); return true;
};
let steps = 0;
/** the press that is held, or 0: whatever it changes until it is let go is one step, however long it stays still */
let held = 0; if (typeof root.addEventListener === 'function') { root.addEventListener('pointerdown', () => { held = ++steps; }, true); for (const n of ['pointerup', 'pointercancel']) root.addEventListener(n, () => { held = 0; }, true); }
/** a page's hold on a lab. o: { t() the track it is the instrument of, or null; own(): { state, changed(state) } where there is no song
 * to keep it (a plug-in); moved(state): the song's state changed under it, a copy to have and to change }
 * run(act, args), then moved; push(state): what the page did to its copy, done by the commands; stop() */
const page = (/** @type {string} */ id, /** @type {any} */ o) => {
  let was = /** @type {any} */ (null), key = '', when = 0, mine = false; const track = () => { const t = o.t && o.t(); return t == null ? undefined : t; }, own = () => (o.own && o.own()) || null, now = () => { const w = own(); return w ? lab(id).read(clone(w.state)) : state(id, track()); };
  const have = () => { const t = track(), l = lab(id), tr = l.sheet && t != null && song() && song().tracks[t]; return [raw(id, t), tr ? l.sheet(tr) : null]; };
  const heard = () => { if (mine || own()) return; const r = have(); if (r[0] !== was[0] || r[1] !== was[1]) { was = r; o.moved(clone(state(id, track()))); } };
  // (one gesture is one step of undo; so are steps of the wheel or the keys on the same settings, until they pause. Two choices are two)
  let turned = '';
  const merge = (/** @type {[string, any][]} */ list) => { const g = held, t = Date.now(), what = list.every(([act]) => act === 'set') ? list.map(([, a]) => a.control).join() : ''; if (g) key = 'lab ' + id + ' held ' + g; else if (!/ #/.test(key) || t - when > 400 || !what || what !== turned) key = 'lab ' + id + ' #' + ++steps; when = t; turned = what; return key; };
  const doc = root.S88Doc; if (doc) doc.listeners.push(heard); was = have();
  return {
    now: () => clone(now()),
    run(/** @type {string} */ act, args = {}) {
      const w = own(); key = ''; if (w) { const r = change(id, lab(id).read(clone(w.state)), act, args); if (r.no) return false; w.changed(r.state); o.moved(clone(r.state)); return true; }
      /** @type {any} */ let r; mine = true; try { r = run(id, act, args, { t: track() }); } finally { mine = false; } const done = () => { was = have(); o.moved(clone(state(id, track()))); }; if (r && r.then) return r.then((/** @type {any} */ x) => { done(); return x; }); done(); return r;
    },
    push(/** @type {any} */ is) {
      const w = own(); if (w) { w.changed(is); return []; }
      const list = acts(id, state(id, track()), JSON.parse(JSON.stringify(is))); if (!list.length) return list; const m = merge(list), D = root.S88Doc; D.begin(); mine = true; try { for (const [act, args] of list) run(id, act, args, { t: track(), merge: m }); } finally { mine = false; D.end(); } was = have(); return list;
    },
    stop() { if (doc) { const i = doc.listeners.indexOf(heard); if (i >= 0) doc.listeners.splice(i, 1); } },
  };
};
/** what only a screen can do for a lab, by name: a page gives it (screen(name, fn)), a command asks for it (screen(name)) and says why not where there is none */
const screens = new Map(), screen = (/** @type {string} */ name, /** @type {any} */ fn) => { if (fn !== undefined) screens.set(name, fn); return screens.get(name) || null; };
const define = (/** @type {any} */ l) => { labs.set(l.id, Object.assign({ keys: () => [], setting: () => null, acts: {} }, l)); return l; };
root.S88LabStore = { define, get: find, all: () => { root.S88Later?.brings('labs'); return [...labs.keys()]; }, state, raw, base, change, ops, opsTo, follow, acts, run, page, screen, kept, nameOf, at, same, clone };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88LabStore;
})(typeof window !== 'undefined' ? window : globalThis);
