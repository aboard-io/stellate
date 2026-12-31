// STELLATE 88 core: A WHOLE TRACK IN A RACK (docs/RACKS.md, Whole instruments). A drum machine is not a voice that a key plays: it is
// a kit, a beat and sixteen strips, all that a track is. So in a rack it is a track, and a module of its own kind of whole
// (rack-whole.js): MODEL { unit: "track", whole: "boom" }.
//   its own track   a drum machine's track with a rack round it is that track, with nothing about it changed: its kit, its
//                   patterns and its strip are where they were. The rack is the track's patch, which no drum track plays
//   a unit          a second machine, or one in a rack that the keys play, has all it is in track.units[ID], and its beat in
//                   pattern.units[ID] of each pattern, so a pattern copied, launched or put in a scene takes every beat along.
//                   ID is how the names of its nodes begin. units.rack is the other way round: what a rack's own modules were
//                   played by, while a machine of it has the keys
// SEEN from inside, a unit is an ordinary drum track: seen() is the song with that track in its holder's place, and any command
// runs there as it does anywhere (rack.inside, os/app/modular.js); back() writes what it did where the unit keeps it.
// The engine plays each as a track of its own after the song's (expand). One whose two sides go straight out, with nothing in a
// jack, JOINS its holder: added to it before its effects, in the very samples it plays alone. One that is patched is LENT to
// the rack, whose TRACK unit has its sound (src/stellate88/UnitTrack.cpp). A song with none of them is given back as it is.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const g_ = Reflect.get, s_ = Reflect.set, d_ = Reflect.deleteProperty;
const M = () => root.S88, O = () => root.S88Ops, D = () => root.S88D, R = () => root.S88Racks, P = () => root.S88RackPasses, N = () => root.S88RackNet, W = () => root.S88Wholes, DM = () => root.S88DrumMachines;
/** @template T @param {T} x @returns {T} */
const clone = x => JSON.parse(JSON.stringify(x));
const same = (/** @type {unknown} */ a, /** @type {unknown} */ b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const msg = (/** @type {string} */ id, /** @type {Record<string, string | number>} */ a) => (root.S88L10n ? root.S88L10n.t(id, a) : id);
/** @typedef {MicroNode & { unit?: string, whole?: string, port?: string, config?: object }} RackTrackNode */
/** @typedef {{ at: { design: number, op: number, table: number }, e: MicroProg, g: MicroGraph }} KeptRack */
/** @typedef {{ at: { design: number, op: number, table: number } | null, e: Partial<MicroProg>, g: MicroGraph }} ShownRack */
/** @typedef {{ node: RackTrackNode, heard: boolean, pads: number, struck: boolean }} LentInfo */
/** @typedef {{ plain: Map<string, RackTrackNode>, lent: Map<string, LentInfo>, rest: boolean }} SortInfo */

/** the most of them a song has. Each is a track of the engine's, and those are 32 */
const MOST = 8, RACK = 'rack';
/** what a unit has of its own, of all that a track is; the rest is its holder's @type {TrackUnit} */
const OWN = { mode: 0, kit: null, sounds: [], shuffle: 0, groove: 0, human: 0, dynamics: 100, padMute: 0, padSolo: 0, decay: 50, div: 1, lyric: '' };
/** and of a pattern */
const PLAYED = ['notes', 'mangles', 'lanes', 'subs', 'padSteps', 'spans', 'srcs', 'shaped'];
/** @type {PatPlayed} */ const EMPTY = { notes: [], mangles: [], lanes: [], subs: [] };
/** how loud a track's sound is at a rack's jack: patched straight through to OUT it is as loud as it was (a rack's program is
 * turned up by MODELS (rack-net.js), and a patch's voice is .3 of its two levels) */
const LOUD = (/** @type {Patch} */ p, /** @type {Operator} */ op) => 1 / (2 * .3 * (p.level / 100) * (op.level / 100));

const isTrack = (/** @type {RackTrackNode | null | undefined} */ n) => !!n && n.type === 'MODEL' && n.unit === 'track';
const has = (/** @type {MicroGraph | null | undefined} */ g) => !!g && g.nodes.some(isTrack);
/** a STELLATE 85 in a rack: one instrument, whose four parts are tracks too, always lent (UnitEighty.cpp). They play its own piece
 * (lab-s85.js), so nothing of them is kept on the track that has the rack */
const is85 = (/** @type {RackTrackNode | null | undefined} */ n) => !!n && n.type === 'MODEL' && n.unit === 'eightyfive', FOUR = 4;
const idOf = (/** @type {MicroNode} */ n) => n.id.slice(0, n.id.lastIndexOf('.'));
/** the rack that track T has in the song, whether or not it plays it now: { at, e, g }, or null @param {Song} song @param {number} t @returns {KeptRack | null} */
const kept = (song, t) => { const at = R() && R().rackAt(song, t), e = at ? song.micro?.[at.design] : undefined; return e && e.graph ? { at, e, g: e.graph } : null; };
/** the machine of track T's rack that is the track itself: its node, or null @param {Song} song @param {number} t @returns {RackTrackNode | null} */
const holder = (song, t) => {
  const tr = song.tracks[t]; if (!tr || tr.mode !== 3 || !tr.patch) return null;
  const k = kept(song, t); if (!k || !has(k.g)) return null;
  const m = DM().of(tr), tu = tr.units || {};
  /** @type {RackTrackNode[]} */ const nodes = k.g.nodes;
  return (m && nodes.find(n => isTrack(n) && n.whole === m.id && !tu[idOf(n)])) || null;
};
/** a studio on a track is an instrument by itself, and stands in no rack */
const studio = (/** @type {Track | null | undefined} */ tr) => !!(tr && tr.host && tr.host.id !== RACK);
/** the drum machine that track T is, with nothing round it yet, or null @param {Song} song @param {number} t */
const alone = (song, t) => { const tr = song.tracks[t]; return tr && tr.mode === 3 && !studio(tr) && !holder(song, t) ? DM().of(tr) || null : null; };
/** what the keys of track T play: the id of a machine of its rack, or 'rack' @param {Song} song @param {number} t */
const front = (song, t) => { const n = holder(song, t), m = n ? null : alone(song, t); return n ? idOf(n) : m ? String(m.id) : RACK; };
/** the whole tracks of T's rack that have a beat: [{ node, id, front }] @param {Song} song @param {number} t @returns {{ node: RackTrackNode, id: string, front: boolean }[]} */
const list = (song, t) => {
  const k = kept(song, t); if (!k || !has(k.g)) return [];
  const tr = song.tracks[t]; if (!tr || (tr.mode === 3 && !holder(song, t))) return [];
  const f = front(song, t), tu = tr.units || {};
  /** @type {RackTrackNode[]} */ const nodes = k.g.nodes;
  return nodes.filter(isTrack).map(node => ({ node, id: idOf(node), front: idOf(node) === f })).filter(x => x.front || !!tu[x.id]);
};

/** the STELLATE 85s of the rack that track T plays @param {Song} song @param {number} t @returns {RackTrackNode[]} */
const eighties = (song, t) => {
  const tr = song.tracks[t], k = tr && !studio(tr) && tr.patch ? kept(song, t) : null;
  /** @type {RackTrackNode[]} */ const nodes = k ? k.g.nodes : [];
  return k && tr && (tr.mode !== 3 || holder(song, t)) ? nodes.filter(is85) : [];
};
/** is anything of module N patched on from it @param {MicroGraph} g @param {MicroNode} n */
const goes = (g, n) => { const own = new Set(g.nodes.filter(q => q.mod === n.mod && q.type === 'MODEL OUT').map(q => q.id)); return g.wires.some(w => own.has(w.from)); };

// ---- the rack a drum machine's track would stand in, before anything has been put beside it
/** @type {Map<string, MicroGraph>} */ const bares = new Map();
/** @param {string} id of the machine */
const bare = id => {
  let g = bares.get(id);
  if (!g) { g = { knobs: [], defaults: [0, 50, 50, 50], juice: 0, nodes: [{ id: 'in', type: 'IN', x: 30, y: 150 }], wires: [] }; const why = W().put(g, W().get(id)); if (why) throw new Error(why); bares.set(id, g); }
  return clone(g);
};
/** (one of each kind: a page draws again when the design is another) @type {Map<string, ShownRack>} */ const stands = new Map();
/** the rack of track T as it is shown and changed: as kept(), or round a machine that has none yet, with no AT @param {Song | null | undefined} song @param {number} t @returns {ShownRack | null} */
const rackOf = (song, t) => {
  const tr = song && song.tracks[t]; if (!song || !tr) return null;
  const m = DM() ? alone(song, t) : null; if (!m) return kept(song, t);
  let h = stands.get(m.id);
  if (!h) { const g = bare(m.id); stands.set(m.id, h = { at: null, e: { name: m.name, about: '', graph: g, wave: { mc: 1, name: m.name, lines: [], init: [], code: [] }, cost: 0 }, g }); }
  return h;
};
/** what puts rack G on a drum machine's track that has none: { ops, error } @param {Song} song @param {number} t @param {MicroGraph} g */
const start = (song, t, g) => {
  const tr = song.tracks[t], dm = tr && DM().of(tr);
  /** @type {Op[]} */ const ops = [];
  if (!tr || !dm) return { error: 'Not a drum machine', ops };
  const e = R().entry(g, dm.name);
  if (e.error || !e.wave) return { error: e.error || 'It does not compile', ops };
  const name = R().install(song, e, ops, null); if (!name) return { error: 'The song holds 64 designs, and has them all', ops: [] };
  const was = tr.patch || M().patch({}), patch = { ...clone(was), ops: clone(was.ops || []) }, initOps = D().initPatch().ops, op = initOps && initOps[0];
  if (op) { Object.assign(op, { type: 'TABLE', table: name, live: 1, morph: D().newMorph() }); patch.ops[0] = op; R().follow(patch, op, null, g); }
  ops.push(O().replaceSound(['tracks', t, 'patch'], patch)); return { error: '', ops, entry: e };
};

// ---- the song from inside a unit
const pick = (/** @type {object} */ p) => { /** @type {PatPlayed} */ const o = {}; for (const k of PLAYED) { const v = g_(p, k); if (v !== undefined) s_(o, k, v); } return o; };
const less = (/** @type {object} */ p) => { const q = { ...p }; for (const k of PLAYED) d_(q, k); d_(q, 'units'); return q; };
/** a beat in a pattern LEN long: its lanes are as long as that @param {PatPlayed} u @param {number} len @returns {PatPlayed} */
const long = (u, len) => ({ ...EMPTY, ...u, lanes: (u.lanes || []).map(l => (l.steps || l.vals.length === len ? l : { ...l, vals: Array.from({ length: len }, (_, i) => l.vals[i] ?? -1) })), subs: (u.subs || []).filter(q => !!u.padSteps || q.s + q.len <= len) });
/** track T of SONG as unit ID is it @param {Track} tr @param {string} id @returns {Track} */
const inside = (tr, id) => {
  const u = (tr.units || {})[id] || {};
  const patterns = tr.patterns.map(p => { const np = { ...p }; for (const k of PLAYED) d_(np, k); delete np.units; return Object.assign(np, long((p.units || {})[id] || EMPTY, p.len)); });
  /** @type {Track} */ const x = Object.assign({}, tr, OWN, u, { patterns });
  if (!u.patch) x.patch = id === RACK ? tr.patch : M().patch({});
  delete x.units; return x;
};
/** the song with unit ID of track T in the track's place; the same song, when it is the track @param {Song} song @param {number} t @param {string} id @returns {Song} */
const seen = (song, t, id) => {
  if (!id || id === front(song, t)) return song;
  const tr = song.tracks[t]; if (!tr) return song;
  const tracks = song.tracks.slice();
  let l = views.get(tr); if (!l) views.set(tr, l = new Map());
  let x = l.get(id); if (!x) { x = inside(tr, id); s_(x, Symbol.for('s88.unit'), t + ' ' + id); l.set(id, x); }
  tracks[t] = x; return { ...song, tracks };
};
/** (the same view of a track that has not changed: a page asks at every frame) @type {WeakMap<object, Map<string, Track>>} */ const views = new WeakMap();
/** OPS made in seen(), as they are in the song @param {Song} song @param {number} t @param {string} id @param {Op[]} ops @returns {Op[]} */
const back = (song, t, id, ops) => {
  if (!id || id === front(song, t)) return ops;
  const tr = song.tracks[t]; if (!tr) return ops;
  const madeSet = new Set(); /** @type {Op[]} */ const out = [];
  const whole = (/** @type {object} */ q, /** @type {Pattern | null | undefined} */ had) => { const prevU = had?.units || g_(q, 'units'); return { ...less(q), ...pick(had || EMPTY), units: { ...(prevU && typeof prevU === 'object' ? prevU : {}), [id]: pick(q) } }; };
  for (const o of ops) {
    const p = o.path;
    if (p[0] !== 'tracks' || p[1] !== t || p.length < 3) {
      if (p[0] === 'tracks' && p.length < 3 && (p[1] === t || p.length < 2)) throw new Error('A machine in a rack is not a track by itself');
      out.push(o); continue;
    }
    const p2 = String(p[2]);
    if (p2 in OWN || p2 === 'patch') {
      const cu = tr.units?.[id];
      if ((p.length > 3 || o.op !== 'set') && (!cu || g_(cu, p2) === undefined) && !madeSet.has(p2)) { madeSet.add(p2); out.push(O().set(['tracks', t, 'units', id, p2], clone(g_(inside(tr, id), p2)))); }
      const path = ['tracks', t, 'units', id, ...p.slice(2)];
      out.push(O().isSoundLoad(o) && 'value' in o ? O().replaceSound(path, o.value) : { ...o, path }); continue;
    }
    if (p[2] !== 'patterns') { out.push(o); continue; }
    const p4 = p[4];
    if (p.length > 4 && typeof p4 === 'string' && PLAYED.includes(p4)) {
      const i = Number(p[3]), q = tr.patterns[i], units = q?.units;
      if (q && !madeSet.has(i)) { madeSet.add(i); const now = long((units || {})[id] || EMPTY, q.len); if (!units || !same(now, units[id])) out.push(O().set(['tracks', t, 'patterns', i, 'units'], { ...(units || {}), [id]: clone(now) })); }
      out.push({ ...o, path: ['tracks', t, 'patterns', i, 'units', id, ...p.slice(4)] }); continue;
    }
    if (p.length === 4 && o.op === 'set' && o.value && typeof o.value === 'object') out.push({ ...o, value: whole(o.value, tr.patterns[Number(p[3])]) }); // (a pattern put whole: the beat is the unit's, and the name and the length everybody's)
    else if (p.length === 3 && o.op === 'splice' && Array.isArray(o.items)) out.push({ ...o, items: o.items.map(q => (q && typeof q === 'object' ? whole(q, null) : q)) });
    else if (p.length === 3 && o.op === 'set' && Array.isArray(o.value)) out.push({ ...o, value: o.value.map((q, i) => (q && typeof q === 'object' ? whole(q, tr.patterns[i]) : q)) });
    else out.push(o);
  }
  return out;
};

// ---- put in, taken out, and given the keys
/** a unit that plays KIT and has no beat yet @param {Init[]} kit */
const fresh = kit => ({ ...clone(OWN), mode: 3, kit: clone(kit).map(M().patch) });
/** the units of T that rack G has no module for, taken away, with their beats @param {Song} song @param {number} t @param {MicroGraph} g @param {boolean} [all] @returns {Op[]} */
const prune = (song, t, g, all = false) => {
  const tr = song.tracks[t], tu = tr?.units;
  const ids = new Set(g.nodes.filter(isTrack).map(idOf)), stale = Object.keys(tu || {}).filter(k => (all || k !== RACK) && !ids.has(k));
  if (!tr) throw new TypeError('Missing track');
  if (!stale.length || !tu) return [];
  const drop = (/** @type {object} */ u) => Object.fromEntries(Object.entries(u).filter(([k]) => !stale.includes(k)));
  return [O().set(['tracks', t, 'units'], drop(tu)), ...tr.patterns.flatMap((p, i) => (p.units && stale.some(k => p.units?.[k]) ? [O().set(['tracks', t, 'patterns', i, 'units'], drop(p.units))] : []))];
};
/** the keys given to ID, a machine of T's rack, or to the rack's own modules. Everything goes on playing what it played: what had them
 * is a unit now. GONE: what had them is taken out @param {Song} song @param {number} t @param {string} id @param {boolean} [gone] @returns {Op[]} */
const keys = (song, t, id, gone = false) => {
  const tr = song.tracks[t], was = front(song, t), tu = tr?.units || {};
  if (!tr || id === was || (id !== RACK && !tu[id])) return [];
  const k = kept(song, t); if (!k) return [];
  const op = tr.patch.ops?.[k.at.op]; if (!op) return [];
  const to = inside(tr, id);
  /** @type {object} */ const next = {};
  const units = { ...tu }; delete units[id];
  for (const f of Object.keys(OWN)) { const v = g_(to, f); s_(next, f, v === undefined ? g_(OWN, f) : v); }
  if (!gone) { /** @type {TrackUnit} */ const saved = {}; for (const f of Object.keys(OWN)) { const v = g_(tr, f); if (v !== undefined) s_(saved, f, v); } if (was !== RACK) saved.patch = quiet(tr.patch, k.at.op); units[was] = saved; }
  s_(next, 'patch', id === RACK ? playing(tr.patch, op) : { ...to.patch, ops: (to.patch.ops || []).map((/** @type {Operator} */ o, /** @type {number} */ i) => (i === k.at.op ? op : o)), rack: tr.patch.rack, rackCube: tr.patch.rackCube, mod: (to.patch.mod || []).concat((tr.patch.mod || []).filter(toRack)).slice(0, 16) });
  s_(next, 'units', units);
  s_(next, 'patterns', tr.patterns.map((p, i) => { const u = { ...(p.units || {}) }; delete u[id]; if (!gone) u[was] = pick(p); return { ...less(p), ...pick(to.patterns[i] || EMPTY), units: u }; }));
  return Object.keys(next).filter(f => g_(next, f) !== undefined && !same(g_(next, f), g_(tr, f))).map(f => O().set(['tracks', t, f], clone(g_(next, f))));
};
const toRack = (/** @type {Route | null | undefined} */ r) => !!r && !!r.amt && /^RACK /.test(r.dst);
/** patch P with its rack out of it: what the drums it is under were played with @param {Patch} p @param {number} k @returns {Patch} */
const quiet = (p, k) => {
  const q = { ...p, rackCube: 0 };
  q.ops = (p.ops || []).map((o, i) => (i === k ? M().op({ type: 'OFF' }) : o));
  return q;
};
/** the rack that P has in OP as a sound by itself, as os/core/racks.js mountOps makes one @param {Patch} p @param {Operator} op @returns {Patch} */
const playing = (p, op) => {
  /** @type {Patch} */
  const q = { ...D().initPatch(), name: p.name, filter: 0, rackCube: p.rackCube || 0, mod: (p.mod || []).filter(toRack) };
  if (p.rack !== undefined) q.rack = p.rack;
  if (p.lfo !== undefined) q.lfo = p.lfo;
  if (p.paths !== undefined) q.paths = p.paths;
  q.ops = (q.ops || []).map((o, i) => (i ? o : op));
  return q;
};

/** what puts rack NEXT in the place of T's: { ops, error }. A machine by itself has no rack in the song until something is put beside it, and
 * one taken out that had the keys gives them up: to the rack's own modules, or, with none, to the next machine @param {Song} song @param {number} t @param {MicroGraph} next @param {object} [o] */
const change = (song, t, next, o = {}) => {
  let s = song;
  /** @type {Op[]} */
  let ops = [];
  const h = rackOf(s, t);
  const did = (/** @type {Op[]} */ l) => { ops = ops.concat(l); s = O().applyAll(s, clone(l)); };
  const there = (/** @type {string} */ id) => next.nodes.some(n => isTrack(n) && idOf(n) === id);
  if (!h) return { error: 'The track plays no rack', ops };
  if (!h.at) { if (there(front(s, t))) return start(s, t, next); const r = start(s, t, h.g); if (r.error) return r; did(r.ops); }
  if (holder(s, t) && !there(front(s, t))) {
    const rest = next.nodes.filter(isTrack), mine = new Set(rest.map(n => n.mod)), own = next.nodes.some(n => n.mod && !mine.has(n.mod)), firstRest = rest[0];
    did(keys(s, t, !own && firstRest ? idOf(firstRest) : RACK, true));
  }
  const k = kept(s, t);
  if (!k) return { error: 'The track plays no rack', ops };
  const r = R().editOps(s, k.at, next, o); return { ...r, ops: ops.concat(r.ops) };
};
/** how many machines the song's racks hold @param {Song} song */
const count = song => song.tracks.reduce((s, _, t) => s + list(song, t).length + eighties(song, t).length, 0);
/** why SONG cannot be played with all its machines, in words, or '' @param {Song} song */
const full = song => {
  if (!any(song)) return ''; if (count(song) > MOST) return msg('rack-tracks-most', { most: MOST });
  root.S88Hosts.expand(song, false); return short ? msg('rack-tracks-room', { most: (M() && M().MAX_TRACKS) || 32 }) : '';
};

// ======================================================================= the song as the engine plays it
/** by track, what the song last expanded has: { ID: the engine's track that plays it }, or null for one there was no room for */
/** @type {Map<number, Record<string, number | number[]>>} */ let last = new Map();
/** how many tracks the song expanded last had no room for */
let short = 0;
/** @type {WeakMap<object, Map<string, MicroProg>>} */ const made = new WeakMap();
/** what of rack G is a cord: which machines are heard as they are (PLAIN), which through the rack (LENT), and is anything else heard @param {MicroGraph} raw @returns {SortInfo} */
const sorted = raw => {
  const g = P().prepare(raw, true);
  /** @type {RackTrackNode[]} */ const gNodes = g.nodes;
  const by = new Map(gNodes.map(n => [n.id, n])), out = gNodes.find(n => n.type === 'OUT');
  /** @type {Map<string, RackTrackNode>} */ const plain = new Map();
  /** @type {Map<string, LentInfo>} */ const lent = new Map();
  if (!out) return { plain, lent, rest: false };
  for (const n of gNodes.filter(isTrack)) {
    const mod = n.mod || '';
    const mine = (/** @type {RackTrackNode | undefined} */ q, /** @type {string} */ type) => !!q && q.type === type && q.mod === mod;
    const away = g.wires.filter(w => mine(by.get(w.from), 'MODEL OUT')), ins = g.wires.filter(w => mine(by.get(w.to), 'MODEL IN'));
    const side = (/** @type {string} */ port, /** @type {number} */ k) => away.filter(w => by.get(w.from)?.port === port && w.to === out.id && P().inPort(out, w.in) === k).length === 1;
    if (away.length === 2 && !ins.length && side('left', 0) && side('right', 1)) plain.set(mod, n);
    else lent.set(mod, { node: n, heard: away.length > 0, pads: away.reduce((s, w) => { const m = /^pad(\d+)$/.exec(by.get(w.from)?.port || ''); return m ? s | 1 << (+(m[1] ?? 1) - 1) : s; }, 0), struck: ins.length > 0 });
  }
  const rest = g.wires.some(w => /^(OUT|AUX OUT)$/.test(by.get(w.to)?.type || '') && !plain.has(by.get(w.from)?.mod || ''));
  return { plain, lent, rest };
};
/** @type {WeakMap<object, SortInfo>} */ const sorts = new WeakMap();
const sort = (/** @type {MicroProg} */ e, /** @type {MicroGraph} */ g) => { let s = sorts.get(e); if (!s) sorts.set(e, s = sorted(g)); return s; };
/** design E without the machines that are heard as they are, and with the engine's tracks of the others in it: AT { mod: its track }
 * @param {MicroProg} e @param {MicroGraph} g @param {Record<string, number | number[]>} at @param {number} gain @returns {MicroProg} */
const design = (e, g, at, gain) => {
  const key = JSON.stringify([at, gain]); let l = made.get(e); if (!l) made.set(e, l = new Map()); const hit = l.get(key); if (hit) return hit;
  /** @type {RackTrackNode[]} */ const gNodes = g.nodes;
  const drop = new Set(gNodes.filter(n => isTrack(n) && at[n.mod || ''] == null).map(n => n.mod || ''));
  const gone = new Set(gNodes.filter(n => drop.has(n.mod || '')).map(n => n.id));
  /** @type {MicroGraph} */
  const next = {
    ...g,
    nodes: gNodes.filter(n => !gone.has(n.id)).map(n => (isTrack(n) ? { ...n, config: { track: at[n.mod || ''], gain } } : is85(n) ? { ...n, config: { ...(n.config || {}), at: at[n.mod || ''], gain } } : n)),
    wires: g.wires.filter(w => !gone.has(w.from) && !gone.has(w.to)),
  };
  /** @type {MicroProg} */ const to = R().entry(next, e.name, e.about, e.gain); l.set(key, to); return to;
};
const needs = (/** @type {Song} */ song, /** @type {number} */ t) => { const tr = song.tracks[t]; return !!tr && !studio(tr) && !!tr.patch && (tr.mode === 3 ? !!holder(song, t) : list(song, t).length > 0 || eighties(song, t).length > 0); };
const any = (/** @type {Song | null | undefined} */ song) => !!(song && Array.isArray(song.tracks) && Array.isArray(song.micro) && song.micro.some(e => e && e.graph && (has(e.graph) || e.graph.nodes.some(is85))) && R() && N() && song.tracks.some((_, t) => needs(song, t)));
/** @param {Song} song @param {boolean} [current] is it the song that plays @param {Song} [of] the song it was made from @returns {Song} the same object when none of its racks has a whole track */
const expand = (song, current = false, of = song) => {
  short = 0; let idle = 0; if (!any(of)) { if (current && last.size) last = new Map(); return song; }
  const max = (M() && M().MAX_TRACKS) || 32;
  /** @type {Map<number, Record<string, number | number[]>>} */ const map = new Map();
  /** @type {Set<number>} */ const took = new Set();
  const out = { ...song, tracks: song.tracks.slice(), micro: (song.micro || []).slice(), tables: (song.tables || []).slice(), scenes: (song.scenes || []).map(s => ({ ...s, pats: Array.from({ length: song.tracks.length }, (_, i) => (s.pats || [])[i] ?? -1) })) };
  of.tracks.forEach((tr, t) => {
    if (!needs(of, t)) return;
    const k = kept(of, t); if (!k) return;
    const f = front(of, t), s = sort(k.e, k.g), op = tr.patch.ops?.[k.at.op]; if (!op) return;
    /** @type {Record<string, number | number[]>} */ const home = { [f]: t };
    /** @type {Record<string, number | number[]>} */ const lent = {};
    map.set(t, home);
    const room = () => out.tracks.length + idle < max || !++short;
    const add = (/** @type {Track} */ x) => { out.tracks.push(x); for (const q of out.scenes) q.pats.push(q.pats[t] ?? -1); return out.tracks.length - 1; };
    const dress = (/** @type {Track} */ x, /** @type {RackTrackNode} */ node) => { const l = s.lent.get(node.mod || ''); if (l) Object.assign(x, { lent: 1, dac: 'CLEAN', console: 0 }, l.pads ? { lentPads: l.pads } : {}, l.struck ? { struck: 1 } : {}); return x; };
    /** what is played beside the track: no strip of its own, and shut and let go with it @param {Track} x @returns {Track} */
    const beside = x => { /** @type {Track} */ const y = { ...x, inserts: [], sends: [0, 0, 0], level: 80, pan: 0, midiCh: 0, follow: 'OFF' }; Object.assign(y, { joins: t }); for (const q of ['units', 'eq', 'place', 'vca', 'freeze', 'insert', 'midiOutCh', 'midiKnobs', 'kindWas', 'mixWas', 'width', 'lossSends', 'sendPre', 'playsInto']) d_(y, q); return y; };
    const own = { ...tr, patterns: tr.patterns.map(p => { if (!p.units) return p; const q = { ...p }; delete q.units; return q; }) };
    Object.assign(own, { shares: 1 });
    delete own.units;
    for (const x of list(of, t)) {
      const mod = x.node.mod || '', l = s.lent.get(mod);
      if (x.front) { dress(own, x.node); own.patch = quiet(tr.patch, k.at.op); if (l && l.heard) lent[mod] = t; continue; }
      if (l && !l.heard) { home[x.id] = -1; continue; } if (!room()) { home[x.id] = -1; continue; }
      const i = add(dress(beside(inside(tr, x.id)), x.node)); home[x.id] = i; if (l) lent[mod] = i;
    }
    for (const n of eighties(of, t)) { // (four, or none: they are one instrument)
      const mod = n.mod || '';
      if (out.tracks.length + idle + FOUR > max) { ++short; home[idOf(n)] = -1; continue; }
      if (!goes(k.g, n)) { idle += FOUR; home[idOf(n)] = -1; continue; } // (nothing is patched to it: it takes none yet, and they are kept for it)
      /** @type {S85LabState} */ const s85 = root.S88RackLabs.s85.state({ node: n });
      const one = s85.plays === 'SONG', at = out.tracks.length;
      for (const x of root.S88Lab85.tracks(s85)) {
        const y = beside(x), all = y.patterns, i = one ? 0 : tr.cur || 0;
        const pats = one ? all : tr.patterns.map((_, idx) => all[idx % all.length] || all[0]).filter((/** @type {Pattern | undefined} */ q) => !!q);
        const z = { ...y, cur: i, patterns: pats };
        Object.assign(z, { lent: 1, struck: 1 });
        add(z);
        if (one) for (const q of out.scenes) q.pats[q.pats.length - 1] = (q.pats[t] ?? -1) >= 0 ? 0 : -1;
      }
      home[idOf(n)] = lent[mod] = [at, at + 1, at + 2, at + 3];
    }
    // the rack itself, without them: on its own track, or beside the machine that has it
    const e = s.rest ? design(k.e, k.g, lent, +LOUD(f === RACK ? tr.patch : D().initPatch(), op).toPrecision(8)) : null, good = !!e && !e.error && !!e.wave, hears = Object.keys(lent).length ? { hears: 1 } : {};
    const put = (/** @type {Patch} */ p) => {
      if (!e) return p;
      if (!took.has(k.at.design)) { took.add(k.at.design); out.micro[k.at.design] = e; return p; }
      const name = op.table + ' ' + (t + 1); out.micro.push(e);
      const tbl = out.tables[k.at.table];
      if (tbl) out.tables.push({ ...tbl, name, design: out.micro.length - 1 });
      return { ...p, ops: (p.ops || []).map(o => (o === op ? { ...o, table: name } : o)) };
    };
    if (f === RACK) { Object.assign(own, hears); own.patch = good ? put(tr.patch) : quiet(tr.patch, k.at.op); }
    else if (good) {
      if (room()) {
        const x = beside(inside(tr, RACK)); x.patch = put(playing(tr.patch, op));
        x.patterns = x.patterns.map((p, i) => ({ ...p, lanes: (p.lanes || []).concat((tr.patterns[i]?.lanes || []).filter(q => /^RACK /.test(q.dst))) }));
        Object.assign(x, hears);
        home[RACK] = add(x);
      } else home[RACK] = -1;
    }
    out.tracks[t] = own;
  });
  const open = of.limits && of.limits.tracks; if (open && open >= of.tracks.length && open < out.tracks.length) out.limits = { ...of.limits, tracks: out.tracks.length }; // (a song kept to so many tracks is, to its own)
  if (current) last = map;
  return out;
};
/** what the engine gives back, as the song keeps it @param {Song} got @param {Song} song @returns {Song} */
const shrink = (got, song) => {
  if (!any(song) || !got || !got.tracks || got.tracks.length < song.tracks.length) return got; const n = song.tracks.length;
  return {
    ...got, ...(song.limits ? { limits: song.limits } : {}), ...(song.micro ? { micro: song.micro } : {}), ...(song.tables ? { tables: song.tables } : {}),
    scenes: (got.scenes || []).map(s => ({ ...s, pats: (s.pats || []).slice(0, n) })),
    tracks: got.tracks.slice(0, n).map((x, t) => {
      if (!needs(song, t)) return x; const was = song.tracks[t]; if (!was) return x;
      const y = { ...x, patch: was.patch, patterns: x.patterns.map((p, i) => { const wu = was.patterns[i]?.units; return wu ? { ...p, units: wu } : p; }) };
      for (const k of ['joins', 'lent', 'lentPads', 'struck', 'hears', 'shares']) d_(y, k);
      for (const k of ['units', 'dac', 'console']) { const wv = g_(was, k); if (wv !== undefined) s_(y, k, wv); else d_(y, k); }
      return y;
    }),
  };
};
/** the engine's track that plays unit ID of track T ('rack': the rack's own modules), or -1 @param {number} t @param {string} id */
const where = (t, id) => { const m = last.get(t); const v = m ? m[id] : undefined; return m ? (typeof v === 'number' ? v : -1) : t; };
/** the engine's four tracks that play STELLATE 85 ID of track T, in the order of its parts; or none @param {number} t @param {string} id @returns {number[]} */
const four = (t, id) => { const m = last.get(t), l = m && m[id]; return Array.isArray(l) ? l : []; };
/** the keys F presses on track T are unit ID's @template X @param {number} t @param {string} id @param {() => X} f @returns {X} */
const aim = (t, id, f) => { const had = aimed; aimed = { t, i: where(t, id) }; try { return f(); } finally { aimed = had; } };
/** @type {{ t: number, i: number } | null} */ let aimed = null;

const api = { MOST, RACK, isTrack, has, idOf, kept, holder, front, list, rackOf, bare, change, alone, seen, back, inside, fresh, prune, keys, count, full, expand, shrink, where, four, eighties, aim, aimed: () => aimed };
root.S88RackTracks = api;
})();
