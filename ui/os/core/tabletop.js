// STELLATE 88 core: THE TABLE (docs/TABLE.md), with no screen in it. What stands on it, where, and which strings are drawn.
// The song keeps it as a track's instrument, track.host { id: 'tabletop', state }; the engine is given it as text
// (src/stellate88/Tabletop.h). What a kind of thing is comes from its own folder: ui/table/things/NAME/thing.spl, read into
// ui/table/things.js by tools/table-things.mjs.
//
//   state = { from: TRACK | KEYS,         what is played into it: the track's own sound, or nothing but its notes
//             things: [{ slot, kind, x, y, turn, set: { DIAL: 0..100 } }],
//             strings: [[from, end, to, end, level, belt]],
//             chosen, mics: [[x, y, z] twice], bars, level, cloth, seed, gestures: [[slot, DIAL, [at, to, ...]]] }
// A thing keeps its slot for as long as it stands there. Centimetres; x to the right, y towards you, z up; turn in degrees.
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const MOST = 24, HANDS = 8, FAR = 40000, VERSION = 1;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const num = (/** @type {any} */ v, /** @type {number} */ d) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : d);
const r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x));
const msg = (/** @type {string} */ id, /** @type {any} */ a = {}) => (root.S88L10n ? root.S88L10n.t(id, a) : id);
const why = (/** @type {string} */ id) => msg('tabletop-why-' + id, { most: MOST });

// ======================================================================= the kinds of thing there are
/** @type {any[]} */ const THINGS = root.S88TableThings || [];
/** @param {string} id */
const kind = id => THINGS.find(t => t.id === id) || null;
/** @param {any} k @param {string} id */
const dial = (k, id) => k?.dials.find((/** @type {any} */ d) => d.id === id) || null;
/** what 0..100 on a dial means, in its own unit; the engine's own rule is in src/stellate88/table/Thing.h @param {any} d @param {number} at */
const meant = (d, at) => {
  const f = clamp(at, 0, 100) / 100;
  if (d.curve === 'switch') return at > 0 ? 1 : 0;
  if (d.curve === 'choice') return Math.floor(d.lo + (d.hi - d.lo) * f + 0.5);
  return d.curve === 'exp' ? d.lo * Math.pow(d.hi / d.lo, f) : d.lo + (d.hi - d.lo) * f;
};
/** and back @param {any} d @param {number} v */
const asked = (d, v) => {
  if (d.curve === 'switch') return v > 0 ? 100 : 0;
  const f = d.curve === 'exp' ? Math.log(Math.max(1e-9, v) / d.lo) / Math.log(d.hi / d.lo) : (v - d.lo) / (d.hi - d.lo);
  return clamp(Math.round(f * 1000) / 10, 0, 100);
};
/** a dial's value as it is shown @param {any} d @param {number} at */
const shown = (d, at) => {
  if (d.curve === 'switch') return msg(at > 0 ? 'tabletop-on' : 'tabletop-off');
  if (d.marks) return d.marks.reduce((/** @type {any} */ a, /** @type {any} */ b) => (Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a))[1];
  const v = meant(d, at), n = d.curve === 'choice' || Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2;
  return String(+v.toFixed(n)) + (d.unit ? (/^[%°]/.test(d.unit) ? '' : ' ') + d.unit : '');
};

// ======================================================================= a table, read
/** how much room a thing takes about its middle @param {any} k */
const reach = k => Math.hypot(k.size[0], k.size[1]) * 0.44;
/** any object, as a table it can be @param {any} s */
const state = s => {
  s = s || {};
  const used = new Set(), one = new Set();
  const things = (s.things || []).filter((/** @type {any} */ t) => {
    const k = t && kind(t.kind);
    if (!k || used.size >= MOST || used.has(t.slot) || !(t.slot >= 0 && t.slot < MOST) || (k.one && one.has(k.id))) return false;
    used.add(t.slot); one.add(k.id);
    return true;
  }).map((/** @type {any} */ t) => {
    const k = kind(t.kind), set = /** @type {Record<string, number>} */ ({});
    for (const d of k.dials) if (t.set && t.set[d.id] != null) set[d.id] = clamp(num(t.set[d.id], d.rest), 0, 100);
    return { slot: t.slot | 0, kind: t.kind, x: r1(clamp(num(t.x, 0), -FAR, FAR)), y: r1(clamp(num(t.y, 0), -FAR, FAR)), turn: ((Math.round(num(t.turn, 0)) % 360) + 360) % 360, set };
  });
  const at = (/** @type {number} */ slot) => things.find((/** @type {any} */ t) => t.slot === slot);
  const seen = new Set();
  const strings = (s.strings || []).filter((/** @type {any} */ q) => {
    const a = q && at(q[0]), b = q && at(q[2]); if (!a || !b || a === b) return false;
    const A = kind(a.kind), B = kind(b.kind), belt = !!q[5], key = q.slice(0, 4).join() + belt;
    if (seen.has(key) || (belt ? !A.belt || !B.belt : !(q[1] < A.outs.length) || !(q[3] < B.ins.length))) return false;
    seen.add(key); return true;
  }).map((/** @type {any} */ q) => [q[0], q[1] | 0, q[2], q[3] | 0, clamp(num(q[4], 100), 0, 100), q[5] ? 1 : 0]);
  const mics = [0, 1].map(i => { const m = (s.mics || [])[i] || [i ? 22 : -22, 62, 45]; return [r1(num(m[0], 0)), r1(num(m[1], 60)), r1(clamp(num(m[2], 45), 5, 220))]; });
  const gestures = (s.gestures || []).filter((/** @type {any} */ g) => { const t = g && at(g[0]); return t && dial(kind(t.kind), g[1]) && Array.isArray(g[2]) && g[2].length > 1; });
  const ears = things.find((/** @type {any} */ t) => t.slot === s.chosen && !plain(t.kind));
  return { v: VERSION, from: s.from === 'KEYS' ? 'KEYS' : 'TRACK', things, strings, chosen: ears ? ears.slot : (things.find((/** @type {any} */ t) => !plain(t.kind)) || { slot: -1 }).slot,
    mics, bars: [1, 2, 4, 8, 16].includes(s.bars) ? s.bars : 4, level: clamp(num(s.level, 100), 0, 200), cloth: s.cloth ? 1 : 0, seed: clamp(num(s.seed, 1) | 0, 1, 9999), light: clamp(num(s.light, 80), 0, 100), ...(gestures.length ? { gestures } : {}) };
};
/** the ends of strings that stand on the table as things do, and are no instrument */
const plain = (/** @type {string} */ id) => id === 'in' || id === 'out';
const at = (/** @type {any} */ s, /** @type {number} */ slot) => s.things.find((/** @type {any} */ t) => t.slot === slot) || null;
const value = (/** @type {any} */ t, /** @type {string} */ id) => { const d = dial(kind(t.kind), id); return d ? t.set[id] ?? d.rest : 0; };

// ======================================================================= placing
/** the place nearest to x, y where a thing of this kind has the room. taken: [x, y, how far about it], what else stands there;
 *  or { parts }, the same of all that goes with the thing itself, from its middle (the tape machine's posts and its tape)
 * @param {any} s @param {string} id @param {number} x @param {number} y @param {number} [not] @param {any} [taken] */
const free = (s, id, x, y, not = -1, taken = []) => {
  const r = reach(kind(id)), own = [[0, 0, r], ...(taken.parts || [])], all = s.things.filter((/** @type {any} */ t) => t.slot !== not).map((/** @type {any} */ t) => [t.x, t.y, reach(kind(t.kind))]).concat(taken.parts ? [] : taken);
  const ok = (/** @type {number} */ a, /** @type {number} */ b) => all.every((/** @type {number[]} */ q) => own.every(p => Math.hypot(a + p[0] - q[0], b + p[1] - q[1]) >= p[2] + q[2]));
  if (ok(x, y)) return [r1(x), r1(y)];
  let best = null, far = Infinity; // (the ring of each thing in the way, rounder and rounder: the nearest of them that is free)
  const ring = (/** @type {number} */ cx, /** @type {number} */ cy, /** @type {number} */ d) => { const n = 72, from = Math.atan2(y - cy, x - cx); for (let i = 0; i < n; ++i) { const a = from + i / n * Math.PI * 2, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d, l = Math.hypot(px - x, py - y); if (l < far && ok(px, py)) { far = l; best = [px, py]; } } };
  if (!taken.parts) for (const q of all) ring(q[0], q[1], r + q[2] + 0.2);
  for (let d = 4; !best && d < 4000; d += 4) ring(x, y, d);
  return best ? best.map(r1) : [r1(x), r1(y)];
};
/** the ends a string from here may go to: [[slot, end]] @param {any} s @param {number} slot @param {boolean} belt */
const fits = (s, slot, belt) => s.things.filter((/** @type {any} */ t) => t.slot !== slot).flatMap((/** @type {any} */ t) => { const k = kind(t.kind); return belt ? (k.belt ? [[t.slot, 0]] : []) : k.ins.map((/** @type {any} */ _, /** @type {number} */ e) => [t.slot, e]); });

// ======================================================================= what is done to it. Each gives a new table, or says why not
const put = (/** @type {any} */ s, /** @type {number} */ slot, /** @type {any} */ more) => state({ ...s, things: s.things.map((/** @type {any} */ t) => (t.slot === slot ? { ...t, ...more } : t)) });
const ACTS = {
  /** a new thing, where there is room for it, tied to the way out if there is one. taken: what else stands there */
  add(/** @type {any} */ s, /** @type {any} */ a, /** @type {any} */ taken = []) {
    const k = kind(a.kind); if (!k) return why('no-thing');
    if (k.one && s.things.some((/** @type {any} */ t) => t.kind === k.id)) return why('one-only');
    let slot = 0; while (at(s, slot)) ++slot;
    if (slot >= MOST) return why('full');
    const [x, y] = free(s, k.id, num(a.x, 0), num(a.y, 0), -1, taken), out = s.things.find((/** @type {any} */ t) => t.kind === 'out');
    const strings = out && k.outs.length && !k.plain ? [...s.strings, [slot, 0, out.slot, 0, 100, 0]] : s.strings;
    return state({ ...s, things: [...s.things, { slot, kind: k.id, x, y, turn: num(a.turn, 0), set: {} }], strings, chosen: plain(k.id) || k.id === 'tape' ? s.chosen : slot });
  },
  /** a thing taken off, and its strings with it. What led in is led on, so the sound is not lost */
  take(/** @type {any} */ s, /** @type {any} */ a) {
    if (!at(s, a.slot)) return why('not-there');
    const into = s.strings.filter((/** @type {any} */ q) => q[2] === a.slot && !q[5]), on = s.strings.filter((/** @type {any} */ q) => q[0] === a.slot && !q[5]);
    const past = into.flatMap((/** @type {any} */ q) => on.map((/** @type {any} */ o) => [q[0], q[1], o[2], o[3], Math.min(q[4], o[4]), 0]));
    return state({ ...s, things: s.things.filter((/** @type {any} */ t) => t.slot !== a.slot), strings: [...s.strings.filter((/** @type {any} */ q) => q[0] !== a.slot && q[2] !== a.slot), ...past] });
  },
  move(/** @type {any} */ s, /** @type {any} */ a, /** @type {any} */ taken = []) {
    const t = at(s, a.slot); if (!t) return why('not-there');
    const [x, y] = free(s, t.kind, clamp(num(a.x, t.x), -FAR, FAR), clamp(num(a.y, t.y), -FAR, FAR), t.slot, taken);
    return put(s, t.slot, { x, y });
  },
  turn: (/** @type {any} */ s, /** @type {any} */ a) => (at(s, a.slot) ? put(s, a.slot, { turn: a.value }) : why('not-there')),
  set(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), d = t && dial(kind(t.kind), a.key); if (!d) return why('no-dial');
    return put(s, t.slot, { set: { ...t.set, [d.id]: clamp(num(a.value, d.rest), 0, 100) } });
  },
  preset(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), p = t && kind(t.kind).presets.find((/** @type {any} */ x) => x[0] === a.name); if (!p) return why('no-preset');
    return put(s, t.slot, { set: { ...p[1] } });
  },
  tie(/** @type {any} */ s, /** @type {any} */ a) {
    const f = at(s, a.from), to = at(s, a.to), belt = !!a.belt; if (!f || !to) return why('two-ends');
    if (f === to) return why('itself');
    if (!fits(s, a.from, belt).some((/** @type {any} */ e) => e[0] === a.to && (belt || e[1] === (a.toEnd | 0))) || (belt ? !kind(f.kind).belt : !((a.fromEnd | 0) < kind(f.kind).outs.length))) return why('no-fit');
    const q = [a.from, a.fromEnd | 0, a.to, a.toEnd | 0, num(a.level, 100), belt ? 1 : 0], same = (/** @type {any} */ o) => o[0] === q[0] && o[1] === q[1] && o[2] === q[2] && o[3] === q[3] && o[5] === q[5];
    return state({ ...s, strings: [...s.strings.filter((/** @type {any} */ o) => !same(o)), q] });
  },
  untie(/** @type {any} */ s, /** @type {any} */ a) {
    if (!s.strings[a.string]) return why('no-string');
    return state({ ...s, strings: s.strings.filter((/** @type {any} */ _, /** @type {number} */ i) => i !== a.string) });
  },
  string: (/** @type {any} */ s, /** @type {any} */ a) => (s.strings[a.string] ? state({ ...s, strings: s.strings.map((/** @type {any} */ q, /** @type {number} */ i) => (i === a.string ? [...q.slice(0, 4), a.value, q[5]] : q)) }) : why('no-string')),
  choose: (/** @type {any} */ s, /** @type {any} */ a) => (at(s, a.slot) ? state({ ...s, chosen: a.slot }) : why('not-there')),
  mic: (/** @type {any} */ s, /** @type {any} */ a) => (a.k === 0 || a.k === 1 ? state({ ...s, mics: s.mics.map((/** @type {any} */ m, /** @type {number} */ i) => (i === a.k ? [num(a.x, m[0]), num(a.y, m[1]), num(a.z, m[2])] : m)) }) : why('two-mics')),
  cloth: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, cloth: a.value == null ? !s.cloth : a.value }),
  bars: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, bars: a.value }),
  level: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, level: a.value }),
  light: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, light: a.value }),
  from: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, from: a.value }),
  /** moves of a dial, made while the song played: kept with their places in it, over what was there between them */
  gesture(/** @type {any} */ s, /** @type {any} */ a) {
    const t = at(s, a.slot), l = a.list; if (!t || !dial(kind(t.kind), a.key) || !Array.isArray(l) || l.length < 2) return why('no-gesture');
    const had = (s.gestures || []).find((/** @type {any} */ g) => g[0] === a.slot && g[1] === a.key), from = l[0], to = l[l.length - 2], keep = /** @type {number[]} */ ([]), after = /** @type {number[]} */ ([]);
    if (had) for (let i = 0; i < had[2].length; i += 2) if (had[2][i] < from) keep.push(had[2][i], had[2][i + 1]); else if (had[2][i] > to) after.push(had[2][i], had[2][i + 1]);
    return state({ ...s, gestures: [...(s.gestures || []).filter((/** @type {any} */ g) => g !== had), [a.slot, a.key, [...keep, ...l.map((/** @type {number} */ v) => Math.round(v * 1000) / 1000), ...after]]] });
  },
  forget: (/** @type {any} */ s, /** @type {any} */ a) => state({ ...s, gestures: (s.gestures || []).filter((/** @type {any} */ g) => a.slot != null && (g[0] !== a.slot || (a.key && g[1] !== a.key))) }),
};

// ======================================================================= whole tables to start from
const T = (/** @type {number} */ slot, /** @type {string} */ kind_, /** @type {number} */ x, /** @type {number} */ y, /** @type {any} */ set = {}, turn = 0) => ({ slot, kind: kind_, x, y, turn, set });
const START = [
  { id: 'first', name: msg('tabletop-start-first'), from: 'TRACK', things: [T(0, 'in', -46, 0), T(1, 'fan', 0, 0, { SPEED: 30, SWEEP: 50 }, 90), T(2, 'out', 44, 0)], strings: [[0, 0, 1, 0], [1, 0, 2, 0]] },
  { id: 'air', name: msg('tabletop-start-air'), from: 'TRACK', things: [T(0, 'in', -90, -40), T(1, 'fan', 30, -20, { SPEED: 16, NEAR: 100 }, 90), T(2, 'out', 60, 60)], strings: [[0, 0, 1, 0]] },
  ...(root.S88TableStarts || []), // (and what each thing brings: ui/table/things/NAME/start.json)
].filter(p => p.things.every((/** @type {any} */ t) => kind(t.kind)));
const fresh = () => state(START[0]);

// ======================================================================= what the engine is given
/** the table as text @param {any} s @param {any} [song] */
const spec = (s, song) => {
  const M = root.S88, scale = song && M?.SCALES?.[song.scale];
  const mains = s.things.filter((/** @type {any} */ t) => kind(t.kind).main).slice(0, HANDS);
  return JSON.stringify({ things: s.things, strings: s.strings, chosen: s.chosen, mics: s.mics, bars: s.bars, level: s.level, cloth: s.cloth, seed: s.seed,
    hands: mains.map((/** @type {any} */ t, /** @type {number} */ i) => [i, t.slot, kind(t.kind).main]), gestures: s.gestures || [], key: song ? song.key | 0 : 0, scale: scale ? scale.reduce((/** @type {number} */ b, /** @type {number} */ n) => b | (1 << (n % 12)), 0) : 0xFFF });
};
/** the insert that is the table @param {any} s @param {any} [song] */
const insert = (s, song) => { const M = root.S88; return Object.assign(M.insert({ type: 'USER' }), { p: Array(16).fill(50), mix: 100, on: 1, prog: -1, tabletop: spec(s, song) }); };
/** what it all costs, in hundredths of one core @param {any} s */
const price = s => Math.round(s.things.reduce((/** @type {number} */ n, /** @type {any} */ t) => n + kind(t.kind).price, 0.2) * 10) / 10;

const H = root.S88Hosts;
if (H) H.define({ id: 'tabletop', v: VERSION, title: 'THE TABLE', about: msg('tabletop-about'), face: 'frame', frame: { kind: 'lab', id: 'table' }, parts: 1, ownMod: true,
  fresh, presets: () => START.map(p => ({ name: p.name, state: state(p) })),
  params: (/** @type {any} */ raw) => { const s = state(raw); return s.things.flatMap((/** @type {any} */ t) => kind(t.kind).dials.map((/** @type {any} */ d) => ({ key: t.slot + '.' + d.id, name: kind(t.kind).title + ' ' + d.name, unit: '%', min: 0, max: 100, def: d.rest, value: value(t, d.id) }))); },
  set: (/** @type {any} */ s, /** @type {string} */ key, /** @type {number} */ v) => { const [slot, id] = key.split('.'), to = ACTS.set(state(s), { slot: +slot, key: id, value: v }); if (typeof to !== 'string') Object.assign(s, to); },
  slots: Array.from({ length: HANDS }, (_, i) => ({ name: 'TABLE ' + (i + 1), dst: 'INSERT 1 P' + (i + 1) })),
  build: (/** @type {any} */ raw, /** @type {any} */ o) => {
    const s = state(raw), M = root.S88, was = o.song.tracks[o.t] || {}, table = insert(s, o.song), own = (was.inserts || []).filter((/** @type {any} */ x) => x && x.type && x.type !== 'OFF').slice(0, 2);
    let tr;
    if (s.from === 'TRACK') { tr = { ...was, level: 80, pan: 0 }; delete tr.host; } // (its own sound, played into the table)
    else { const env = { a: 0, d: 100, s: 100, r: 60 }; tr = M.newTrack(o.t, { name: was.name || 'TABLE', mode: 1, patch: M.patch({ name: 'TABLE', filter: 0, cut: 127, res: 0, level: 0, glide: 0, ops: [M.op({ type: 'OSC', level: 0, vel: 0, env })] }), out: 0, follow: 'OFF' }); tr.level = 80; tr.pan = 0; }
    tr.inserts = [table, ...own];
    return { tracks: [tr], keys: [(/** @type {number} */ n) => n] };
  } });

root.S88Tabletop = { ID: 'tabletop', MOST, THINGS, START, kind, dial, meant, asked, shown, state, at, value, reach, free, fits, plain, acts: ACTS, fresh, spec, insert, price, clone };
})();
