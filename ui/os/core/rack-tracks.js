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
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const M = () => root.S88, O = () => root.S88Ops, D = () => root.S88D, R = () => root.S88Racks, P = () => root.S88RackPasses, N = () => root.S88RackNet, W = () => root.S88Wholes, DM = () => root.S88DrumMachines;
const clone = (/** @type {any} */ x) => JSON.parse(JSON.stringify(x)), same = (/** @type {any} */ a, /** @type {any} */ b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const msg = (/** @type {string} */ id, /** @type {any} */ a) => (root.S88L10n ? root.S88L10n.t(id, a) : id);
/** the most of them a song has. Each is a track of the engine's, and those are 32 */
const MOST = 8, RACK = 'rack';
/** what a unit has of its own, of all that a track is; the rest is its holder's */
const OWN = /** @type {Record<string, any>} */ ({ mode: 0, kit: null, sounds: [], shuffle: 0, groove: 0, human: 0, dynamics: 100, padMute: 0, padSolo: 0, decay: 50, div: 1, lyric: '' });
/** and of a pattern */
const PLAYED = ['notes', 'mangles', 'lanes', 'subs', 'padSteps', 'spans', 'srcs', 'shaped'], EMPTY = { notes: [], mangles: [], lanes: [], subs: [] };
/** how loud a track's sound is at a rack's jack: patched straight through to OUT it is as loud as it was (a rack's program is
 * turned up by MODELS (rack-net.js), and a patch's voice is .3 of its two levels) */
const LOUD = (/** @type {any} */ p, /** @type {any} */ op) => 1 / (2 * .3 * (p.level / 100) * (op.level / 100));

const isTrack = (/** @type {any} */ n) => !!n && n.type === 'MODEL' && n.unit === 'track';
const has = (/** @type {any} */ g) => !!g && g.nodes.some(isTrack);
/** a STELLATE 85 in a rack: one instrument, whose four parts are tracks too, always lent (UnitEighty.cpp). They play its own piece
 * (lab-s85.js), so nothing of them is kept on the track that has the rack */
const is85 = (/** @type {any} */ n) => !!n && n.type === 'MODEL' && n.unit === 'eightyfive', FOUR = 4;
const idOf = (/** @type {any} */ n) => n.id.slice(0, n.id.lastIndexOf('.'));
/** the rack that track T has in the song, whether or not it plays it now: { at, e, g }, or null @param {any} song @param {number} t */
const kept = (song, t) => { const at = R() && R().rackAt(song, t), e = at && song.micro[at.design]; return e ? { at, e, g: e.graph } : null; };
/** the machine of track T's rack that is the track itself: its node, or null @param {any} song @param {number} t */
const holder = (song, t) => {
  const tr = song.tracks[t]; if (!tr || tr.mode !== 3 || !tr.patch) return null; const k = kept(song, t); if (!k || !has(k.g)) return null;
  const m = DM().of(tr); return (m && k.g.nodes.find((/** @type {any} */ n) => isTrack(n) && n.whole === m.id && !(tr.units || {})[idOf(n)])) || null;
};
/** a studio on a track is an instrument by itself, and stands in no rack */
const studio = (/** @type {any} */ tr) => !!(tr && tr.host && tr.host.id !== RACK);
/** the drum machine that track T is, with nothing round it yet, or null @param {any} song @param {number} t */
const alone = (song, t) => { const tr = song.tracks[t]; return tr && tr.mode === 3 && !studio(tr) && !holder(song, t) ? DM().of(tr) || null : null; };
/** what the keys of track T play: the id of a machine of its rack, or 'rack' @param {any} song @param {number} t */
const front = (song, t) => { const n = holder(song, t), m = n ? null : alone(song, t); return n ? idOf(n) : m ? m.id : RACK; };
/** the whole tracks of T's rack that have a beat: [{ node, id, front }] @param {any} song @param {number} t */
const list = (song, t) => {
  const k = kept(song, t); if (!k || !has(k.g)) return []; const tr = song.tracks[t], f = front(song, t); if (tr.mode === 3 && !holder(song, t)) return [];
  return k.g.nodes.filter(isTrack).map((/** @type {any} */ node) => ({ node, id: idOf(node), front: idOf(node) === f })).filter((/** @type {any} */ x) => x.front || (tr.units || {})[x.id]);
};

/** the STELLATE 85s of the rack that track T plays @param {any} song @param {number} t @returns {any[]} */
const eighties = (song, t) => { const tr = song.tracks[t], k = tr && !studio(tr) && tr.patch ? kept(song, t) : null; return k && (tr.mode !== 3 || holder(song, t)) ? k.g.nodes.filter(is85) : []; };
/** is anything of module N patched on from it @param {any} g @param {any} n */
const goes = (g, n) => { const own = new Set(g.nodes.filter((/** @type {any} */ q) => q.mod === n.mod && q.type === 'MODEL OUT').map((/** @type {any} */ q) => q.id)); return g.wires.some((/** @type {any} */ w) => own.has(w.from)); };

// ---- the rack a drum machine's track would stand in, before anything has been put beside it
/** @type {Map<string, any>} */ const bares = new Map();
/** @param {string} id of the machine */
const bare = id => {
  let g = bares.get(id); if (!g) { g = { knobs: [], defaults: [0, 50, 50, 50], juice: 0, nodes: [{ id: 'in', type: 'IN', x: 30, y: 150 }], wires: [] }; const why = W().put(g, W().get(id)); if (why) throw new Error(why); bares.set(id, g); }
  return clone(g);
};
/** (one of each kind: a page draws again when the design is another) @type {Map<string, any>} */ const stands = new Map();
/** the rack of track T as it is shown and changed: as kept(), or round a machine that has none yet, with no AT @param {any} song @param {number} t */
const rackOf = (song, t) => {
  const tr = song && song.tracks[t]; if (!tr) return null;
  const m = DM() ? alone(song, t) : null; if (!m) return kept(song, t);
  let h = stands.get(m.id); if (!h) { const g = bare(m.id); stands.set(m.id, h = { at: null, e: { name: m.name, about: '', graph: g, wave: { code: [] }, cost: 0 }, g }); } return h;
};
/** what puts rack G on a drum machine's track that has none: { ops, error } @param {any} song @param {number} t @param {any} g */
const start = (song, t, g) => {
  const tr = song.tracks[t], e = R().entry(g, DM().of(tr).name), ops = /** @type {any[]} */ ([]); if (e.error || !e.wave) return { error: e.error || 'It does not compile', ops };
  const name = R().install(song, e, ops, null); if (!name) return { error: 'The song holds 64 designs, and has them all', ops: [] };
  const was = tr.patch || M().patch({}), patch = { ...clone(was), ops: clone(was.ops) }, op = D().initPatch().ops[0]; Object.assign(op, { type: 'TABLE', table: name, live: 1, morph: D().newMorph() }); patch.ops[0] = op;
  R().follow(patch, op, null, g); ops.push(O().replaceSound(['tracks', t, 'patch'], patch)); return { error: '', ops, entry: e };
};

// ---- the song from inside a unit
const pick = (/** @type {any} */ p) => Object.fromEntries(PLAYED.filter(k => p[k] !== undefined).map(k => [k, p[k]]));
const less = (/** @type {any} */ p) => { const q = { ...p }; for (const k of PLAYED) delete q[k]; delete q.units; return q; };
/** a beat in a pattern LEN long: its lanes are as long as that */
const long = (/** @type {any} */ u, /** @type {number} */ len) => ({ ...EMPTY, ...u, lanes: (u.lanes || []).map((/** @type {any} */ l) => (l.steps || l.vals.length === len ? l : { ...l, vals: Array.from({ length: len }, (_, i) => l.vals[i] ?? -1) })), subs: (u.subs || []).filter((/** @type {any} */ q) => u.padSteps || q.s + q.len <= len) });
/** track T of SONG as unit ID is it @param {any} tr @param {string} id */
const inside = (tr, id) => {
  const u = (tr.units || {})[id] || {}, patterns = tr.patterns.map((/** @type {any} */ p) => ({ ...less(p), ...long((p.units || {})[id] || EMPTY, p.len) })), x = { ...tr, ...OWN, ...u, patterns }; if (!u.patch) x.patch = id === RACK ? tr.patch : M().patch({}); delete x.units; return x;
};
/** the song with unit ID of track T in the track's place; the same song, when it is the track @param {any} song @param {number} t @param {string} id */
const seen = (song, t, id) => {
  if (!id || id === front(song, t)) return song; const tr = song.tracks[t], tracks = song.tracks.slice(); let l = views.get(tr); if (!l) views.set(tr, l = new Map());
  let x = l.get(id); if (!x) { x = inside(tr, id); x[Symbol.for('s88.unit')] = t + ' ' + id; l.set(id, x); } tracks[t] = x; return { ...song, tracks };
};
/** (the same view of a track that has not changed: a page asks at every frame) @type {WeakMap<object, Map<string, any>>} */ const views = new WeakMap();
/** OPS made in seen(), as they are in the song @param {any} song @param {number} t @param {string} id @param {any[]} ops @returns {any[]} */
const back = (song, t, id, ops) => {
  if (!id || id === front(song, t)) return ops;
  const tr = song.tracks[t], made = new Set(), out = /** @type {any[]} */ ([]);
  const whole = (/** @type {any} */ q, /** @type {any} */ had) => ({ ...less(q), ...pick(had || EMPTY), ...((had && had.units) || q.units ? { units: { ...((had && had.units) || q.units), [id]: pick(q) } } : { units: { [id]: pick(q) } }) });
  for (const o of ops) {
    const p = o.path; if (p[0] !== 'tracks' || p[1] !== t || p.length < 3) { if (p[0] === 'tracks' && p.length < 3 && (p[1] === t || p.length < 2)) throw new Error('A machine in a rack is not a track by itself'); out.push(o); continue; }
    if (p[2] in OWN || p[2] === 'patch') { if ((p.length > 3 || o.op !== 'set') && ((tr.units || {})[id] || {})[p[2]] === undefined && !made.has(p[2])) { made.add(p[2]); out.push(O().set(['tracks', t, 'units', id, p[2]], clone(inside(tr, id)[p[2]]))); } const path = ['tracks', t, 'units', id, ...p.slice(2)]; out.push(O().isSoundLoad(o) ? O().replaceSound(path, o.value) : { ...o, path }); continue; }
    if (p[2] !== 'patterns') { out.push(o); continue; }
    if (p.length > 4 && PLAYED.includes(p[4])) {
      const i = p[3], q = tr.patterns[i], units = q && q.units; if (q && !made.has(i)) { made.add(i); const now = long((units || {})[id] || EMPTY, q.len); if (!units || !same(now, units[id])) out.push(O().set(['tracks', t, 'patterns', i, 'units'], { ...(units || {}), [id]: clone(now) })); }
      out.push({ ...o, path: ['tracks', t, 'patterns', i, 'units', id, ...p.slice(4)] }); continue;
    }
    if (p.length === 4 && o.op === 'set') out.push({ ...o, value: whole(o.value, tr.patterns[p[3]]) }); // (a pattern put whole: the beat is the unit's, and the name and the length everybody's)
    else if (p.length === 3 && o.op === 'splice') out.push({ ...o, items: o.items.map((/** @type {any} */ q) => whole(q, null)) });
    else if (p.length === 3 && o.op === 'set') out.push({ ...o, value: o.value.map((/** @type {any} */ q, /** @type {number} */ i) => whole(q, tr.patterns[i])) });
    else out.push(o);
  }
  return out;
};

// ---- put in, taken out, and given the keys
/** a unit that plays KIT and has no beat yet @param {any[]} kit */
const fresh = kit => ({ ...clone(OWN), mode: 3, kit: clone(kit).map(M().patch) });
/** the units of T that rack G has no module for, taken away, with their beats @param {any} song @param {number} t @param {any} g */
const prune = (song, t, g, all = false) => {
  const tr = song.tracks[t], ids = new Set(g.nodes.filter(isTrack).map(idOf)), stale = Object.keys(tr.units || {}).filter(k => (all || k !== RACK) && !ids.has(k)); if (!stale.length) return [];
  const drop = (/** @type {any} */ u) => Object.fromEntries(Object.entries(u).filter(([k]) => !stale.includes(k)));
  return [O().set(['tracks', t, 'units'], drop(tr.units)), ...tr.patterns.flatMap((/** @type {any} */ p, /** @type {number} */ i) => (p.units && stale.some(k => p.units[k]) ? [O().set(['tracks', t, 'patterns', i, 'units'], drop(p.units))] : []))];
};
/** the keys given to ID, a machine of T's rack, or to the rack's own modules. Everything goes on playing what it played: what had them
 * is a unit now. GONE: what had them is taken out @param {any} song @param {number} t @param {string} id @param {boolean} [gone] @returns {any[]} */
const keys = (song, t, id, gone = false) => {
  const tr = song.tracks[t], was = front(song, t); if (id === was || (id !== RACK && !(tr.units || {})[id])) return [];
  const k = kept(song, t); if (!k) return []; const op = tr.patch.ops[k.at.op], to = inside(tr, id), next = /** @type {any} */ ({}), units = { ...(tr.units || {}) }; delete units[id];
  for (const f in OWN) next[f] = to[f] === undefined ? OWN[f] : to[f];
  if (!gone) units[was] = { ...Object.fromEntries(Object.keys(OWN).filter(f => tr[f] !== undefined).map(f => [f, tr[f]])), ...(was === RACK ? {} : { patch: quiet(tr.patch, k.at.op) }) };
  next.patch = id === RACK ? playing(tr.patch, op) : { ...to.patch, ops: to.patch.ops.map((/** @type {any} */ o, /** @type {number} */ i) => (i === k.at.op ? op : o)), rack: tr.patch.rack, rackCube: tr.patch.rackCube, mod: (to.patch.mod || []).concat((tr.patch.mod || []).filter(toRack)).slice(0, 16) };
  next.units = units;
  next.patterns = tr.patterns.map((/** @type {any} */ p, /** @type {number} */ i) => { const u = { ...(p.units || {}) }; delete u[id]; if (!gone) u[was] = pick(p); return { ...less(p), ...pick(to.patterns[i]), units: u }; });
  return Object.keys(next).filter(f => next[f] !== undefined && !same(next[f], tr[f])).map(f => O().set(['tracks', t, f], clone(next[f])));
};
const toRack = (/** @type {any} */ r) => !!r && !!r.amt && /^RACK /.test(r.dst);
/** patch P with its rack out of it: what the drums it is under were played with */
const quiet = (/** @type {any} */ p, /** @type {number} */ k) => ({ ...p, rackCube: 0, ops: p.ops.map((/** @type {any} */ o, /** @type {number} */ i) => (i === k ? M().op({ type: 'OFF' }) : o)) });
/** the rack that P has in OP as a sound by itself, as os/core/racks.js mountOps makes one */
const playing = (/** @type {any} */ p, /** @type {any} */ op) => { const q = { ...D().initPatch(), name: p.name, filter: 0, rack: p.rack, rackCube: p.rackCube || 0, lfo: p.lfo, mod: (p.mod || []).filter(toRack), paths: p.paths }; q.ops = q.ops.map((/** @type {any} */ o, /** @type {number} */ i) => (i ? o : op)); for (const k in q) if (q[k] === undefined) delete q[k]; return q; };

/** what puts rack NEXT in the place of T's: { ops, error }. A machine by itself has no rack in the song until something is put beside it, and
 * one taken out that had the keys gives them up: to the rack's own modules, or, with none, to the next machine @param {any} song @param {number} t @param {any} next @param {any} [o] */
const change = (song, t, next, o = {}) => {
  let s = song, ops = /** @type {any[]} */ ([]); const h = rackOf(s, t), did = (/** @type {any[]} */ l) => { ops = ops.concat(l); s = O().applyAll(s, clone(l)); }, there = (/** @type {string} */ id) => next.nodes.some((/** @type {any} */ n) => isTrack(n) && idOf(n) === id);
  if (!h) return { error: 'The track plays no rack', ops };
  if (!h.at) { if (there(front(s, t))) return start(s, t, next); const r = start(s, t, h.g); if (r.error) return r; did(r.ops); }
  if (holder(s, t) && !there(front(s, t))) { const mine = new Set(next.nodes.filter(isTrack).map((/** @type {any} */ n) => n.mod)), rest = next.nodes.filter(isTrack), own = next.nodes.some((/** @type {any} */ n) => n.mod && !mine.has(n.mod)); did(keys(s, t, !own && rest.length ? idOf(rest[0]) : RACK, true)); }
  const r = R().editOps(s, /** @type {any} */ (kept(s, t)).at, next, o); return { ...r, ops: ops.concat(r.ops) };
};
/** how many machines the song's racks hold @param {any} song */
const count = song => song.tracks.reduce((/** @type {number} */ s, /** @type {any} */ _, /** @type {number} */ t) => s + list(song, t).length + eighties(song, t).length, 0);
/** why SONG cannot be played with all its machines, in words, or '' @param {any} song */
const full = song => {
  if (!any(song)) return ''; if (count(song) > MOST) return msg('rack-tracks-most', { most: MOST });
  root.S88Hosts.expand(song, false); return short ? msg('rack-tracks-room', { most: (M() && M().MAX_TRACKS) || 32 }) : '';
};

// ======================================================================= the song as the engine plays it
/** by track, what the song last expanded has: { ID: the engine's track that plays it }, or null for one there was no room for */
/** @type {Map<number, any>} */ let last = new Map();
/** how many tracks the song expanded last had no room for */
let short = 0;
/** @type {WeakMap<object, Map<string, any>>} */ const made = new WeakMap();
/** what of rack G is a cord: which machines are heard as they are (PLAIN), which through the rack (LENT), and is anything else heard */
const sorted = (/** @type {any} */ e) => {
  const g = P().prepare(e.graph, true), by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n])), out = g.nodes.find((/** @type {any} */ n) => n.type === 'OUT'), plain = new Map(), lent = new Map();
  for (const n of g.nodes.filter(isTrack)) {
    const mine = (/** @type {any} */ q, /** @type {string} */ type) => !!q && q.type === type && q.mod === n.mod, away = g.wires.filter((/** @type {any} */ w) => mine(by.get(w.from), 'MODEL OUT')), ins = g.wires.filter((/** @type {any} */ w) => mine(by.get(w.to), 'MODEL IN'));
    const side = (/** @type {string} */ port, /** @type {number} */ k) => away.filter((/** @type {any} */ w) => by.get(w.from).port === port && w.to === out.id && P().inPort(out, w.in) === k).length === 1;
    if (away.length === 2 && !ins.length && side('left', 0) && side('right', 1)) plain.set(n.mod, n);
    else lent.set(n.mod, { node: n, heard: away.length > 0, pads: away.reduce((/** @type {number} */ s, /** @type {any} */ w) => { const m = /^pad(\d+)$/.exec(by.get(w.from).port); return m ? s | 1 << (+m[1] - 1) : s; }, 0), struck: ins.length > 0 });
  }
  const rest = g.wires.some((/** @type {any} */ w) => /^(OUT|AUX OUT)$/.test((by.get(w.to) || {}).type) && !plain.has((by.get(w.from) || {}).mod));
  return { plain, lent, rest };
};
/** @type {WeakMap<object, any>} */ const sorts = new WeakMap();
const sort = (/** @type {any} */ e) => { let s = sorts.get(e); if (!s) sorts.set(e, s = sorted(e)); return s; };
/** design E without the machines that are heard as they are, and with the engine's tracks of the others in it: AT { mod: its track }
 * @param {any} e @param {Record<string, any>} at @param {number} gain */
const design = (e, at, gain) => {
  const key = JSON.stringify([at, gain]); let l = made.get(e); if (!l) made.set(e, l = new Map()); let to = l.get(key); if (to) return to;
  const g = e.graph, drop = new Set(g.nodes.filter((/** @type {any} */ n) => isTrack(n) && at[n.mod] == null).map((/** @type {any} */ n) => n.mod)), gone = new Set(g.nodes.filter((/** @type {any} */ n) => drop.has(n.mod)).map((/** @type {any} */ n) => n.id));
  const next = { ...g, nodes: g.nodes.filter((/** @type {any} */ n) => !gone.has(n.id)).map((/** @type {any} */ n) => (isTrack(n) ? { ...n, config: { track: at[n.mod], gain } } : is85(n) ? { ...n, config: { ...n.config, at: at[n.mod], gain } } : n)), wires: g.wires.filter((/** @type {any} */ w) => !gone.has(w.from) && !gone.has(w.to)) };
  to = R().entry(next, e.name, e.about, e.gain); l.set(key, to); return to;
};
const needs = (/** @type {any} */ song, /** @type {number} */ t) => { const tr = song.tracks[t]; return !!tr && !studio(tr) && !!tr.patch && (tr.mode === 3 ? !!holder(song, t) : list(song, t).length > 0 || eighties(song, t).length > 0); };
const any = (/** @type {any} */ song) => !!(song && Array.isArray(song.tracks) && Array.isArray(song.micro) && song.micro.some((/** @type {any} */ e) => e && e.graph && (has(e.graph) || e.graph.nodes.some(is85))) && R() && N() && song.tracks.some((/** @type {any} */ _, /** @type {number} */ t) => needs(song, t)));
/** @param {any} song @param {boolean} [current] is it the song that plays @param {any} [of] the song it was made from @returns {any} the same object when none of its racks has a whole track */
const expand = (song, current = false, of = song) => {
  short = 0; let idle = 0; if (!any(of)) { if (current && last.size) last = new Map(); return song; }
  const max = (M() && M().MAX_TRACKS) || 32, map = new Map(), took = new Set(), out = { ...song, tracks: song.tracks.slice(), micro: song.micro.slice(), tables: (song.tables || []).slice(), scenes: (song.scenes || []).map((/** @type {any} */ s) => ({ ...s, pats: Array.from({ length: song.tracks.length }, (_, i) => (s.pats || [])[i] ?? -1) })) };
  of.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
    if (!needs(of, t)) return;
    const k = /** @type {any} */ (kept(of, t)), f = front(of, t), s = sort(k.e), op = tr.patch.ops[k.at.op], home = /** @type {Record<string, any>} */ ({ [f]: t }), lent = /** @type {Record<string, any>} */ ({}); map.set(t, home);
    const room = () => out.tracks.length + idle < max || !++short, add = (/** @type {any} */ x) => { out.tracks.push(x); for (const q of out.scenes) q.pats.push(q.pats[t]); return out.tracks.length - 1; };
    const dress = (/** @type {any} */ x, /** @type {any} */ node) => { const l = s.lent.get(node.mod); if (l) Object.assign(x, { lent: 1, dac: 'CLEAN', console: 0 }, l.pads ? { lentPads: l.pads } : {}, l.struck ? { struck: 1 } : {}); return x; };
    /** what is played beside the track: no strip of its own, and shut and let go with it */
    const beside = (/** @type {any} */ x) => { const y = { ...x, joins: t, inserts: [], sends: [0, 0, 0], level: 80, pan: 0, midiCh: 0, vid: 0, follow: 'OFF' }; for (const q of ['units', 'eq', 'place', 'vca', 'freeze', 'insert', 'midiOutCh', 'midiKnobs', 'kindWas', 'mixWas', 'width', 'lossSends', 'sendPre', 'playsInto']) delete y[q]; return y; };
    const own = { ...tr, patterns: tr.patterns.map((/** @type {any} */ p) => { if (!p.units) return p; const { units, ...q } = p; void units; return q; }), shares: 1 }; delete own.units;
    for (const x of list(of, t)) {
      const l = s.lent.get(x.node.mod); if (x.front) { dress(own, x.node); own.patch = quiet(tr.patch, k.at.op); if (l && l.heard) lent[x.node.mod] = t; continue; }
      if (l && !l.heard) { home[x.id] = -1; continue; } if (!room()) { home[x.id] = -1; continue; }
      const i = add(dress(beside(inside(tr, x.id)), x.node)); home[x.id] = i; if (l) lent[x.node.mod] = i;
    }
    for (const n of eighties(of, t)) { // (four, or none: they are one instrument)
      if (out.tracks.length + idle + FOUR > max) { ++short; home[idOf(n)] = -1; continue; }
      if (!goes(k.g, n)) { idle += FOUR; home[idOf(n)] = -1; continue; } // (nothing is patched to it: it takes none yet, and they are kept for it)
      const s85 = root.S88RackLabs.s85.state({ node: n }), one = s85.plays === 'SONG', at = out.tracks.length;
      for (const x of root.S88Lab85.tracks(s85)) {
        const y = beside(x), all = y.patterns, i = one ? 0 : tr.cur || 0; add({ ...y, lent: 1, struck: 1, cur: i, patterns: one ? all : tr.patterns.map((/** @type {any} */ _, /** @type {number} */ k) => all[k % all.length]) });
        if (one) for (const q of out.scenes) q.pats[q.pats.length - 1] = q.pats[t] >= 0 ? 0 : -1;
      }
      home[idOf(n)] = lent[n.mod] = [at, at + 1, at + 2, at + 3];
    }
    // the rack itself, without them: on its own track, or beside the machine that has it
    const e = s.rest ? design(k.e, lent, +LOUD(f === RACK ? tr.patch : D().initPatch(), op).toPrecision(8)) : null, good = !!e && !e.error && !!e.wave, hears = Object.keys(lent).length ? { hears: 1 } : {};
    const put = (/** @type {any} */ p) => {
      if (!took.has(k.at.design)) { took.add(k.at.design); out.micro[k.at.design] = e; return p; }
      const name = op.table + ' ' + (t + 1); out.micro.push(e); out.tables.push({ ...out.tables[k.at.table], name, design: out.micro.length - 1 }); return { ...p, ops: p.ops.map((/** @type {any} */ o) => (o === op ? { ...o, table: name } : o)) };
    };
    if (f === RACK) { Object.assign(own, hears); own.patch = good ? put(tr.patch) : quiet(tr.patch, k.at.op); }
    else if (good) { if (room()) { const x = beside(inside(tr, RACK)); x.patch = put(playing(tr.patch, op)); x.patterns = x.patterns.map((/** @type {any} */ p, /** @type {number} */ i) => ({ ...p, lanes: (p.lanes || []).concat((tr.patterns[i].lanes || []).filter((/** @type {any} */ q) => /^RACK /.test(q.dst))) })); home[RACK] = add({ ...x, ...hears }); } else home[RACK] = -1; }
    out.tracks[t] = own;
  });
  const open = of.limits && of.limits.tracks; if (open >= of.tracks.length && open < out.tracks.length) out.limits = { ...of.limits, tracks: out.tracks.length }; // (a song kept to so many tracks is, to its own)
  if (current) last = map;
  return out;
};
/** what the engine gives back, as the song keeps it @param {any} got @param {any} song */
const shrink = (got, song) => {
  if (!any(song) || !got || !got.tracks || got.tracks.length < song.tracks.length) return got; const n = song.tracks.length;
  return { ...got, ...(song.limits ? { limits: song.limits } : {}), micro: song.micro, tables: song.tables, scenes: (got.scenes || []).map((/** @type {any} */ s) => ({ ...s, pats: (s.pats || []).slice(0, n) })),
    tracks: got.tracks.slice(0, n).map((/** @type {any} */ x, /** @type {number} */ t) => {
      if (!needs(song, t)) return x; const was = song.tracks[t], y = { ...x, patch: was.patch, patterns: x.patterns.map((/** @type {any} */ p, /** @type {number} */ i) => ((was.patterns[i] || {}).units ? { ...p, units: was.patterns[i].units } : p)) };
      for (const k of ['joins', 'lent', 'lentPads', 'struck', 'hears', 'shares']) delete y[k]; for (const k of ['units', 'dac', 'console']) if (was[k] !== undefined) y[k] = was[k]; else delete y[k]; return y; }) };
};
/** the engine's track that plays unit ID of track T ('rack': the rack's own modules), or -1 @param {number} t @param {string} id */
const where = (t, id) => { const m = last.get(t); return m ? m[id] ?? -1 : t; };
/** the engine's four tracks that play STELLATE 85 ID of track T, in the order of its parts; or none @param {number} t @param {string} id @returns {number[]} */
const four = (t, id) => { const m = last.get(t), l = m && m[id]; return Array.isArray(l) ? l : []; };
/** the keys F presses on track T are unit ID's @template X @param {number} t @param {string} id @param {() => X} f @returns {X} */
const aim = (t, id, f) => { const had = aimed; aimed = { t, i: where(t, id) }; try { return f(); } finally { aimed = had; } };
/** @type {{ t: number, i: number } | null} */ let aimed = null;

root.S88RackTracks = { MOST, RACK, isTrack, has, idOf, kept, holder, front, list, rackOf, bare, change, alone, seen, back, inside, fresh, prune, keys, count, full, expand, shrink, where, four, eighties, aim, aimed: () => aimed };
})();
