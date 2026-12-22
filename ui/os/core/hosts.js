// STELLATE 88 core: THE INSTRUMENT HOST (docs/STUDIO-INSTRUMENTS.md), with no screen in it. A track's instrument may be a
// rack or a whole studio, as a plug-in is in another DAW. Each says what it is once, with define(): its state, whether
// notes and sound go in, its knobs with their units and reach, its page, its cost. Then the song holds it like any sound:
//   a rack      IS the track's voice: its patch is in song.micro and the engine plays it LIVE. Every track that already
//               played a rack is one of these, so no old song changes
//   a studio    of several parts (the Drone Lab's four voices, STELLATE 85's three) is kept whole at track.host
//               { id, v, name, notes: KEYS | OWN, state }. The song has one track; expand() gives the engine the parts it
//               stands for, and strip() takes them away from what the engine gives back
// Twelve of an instrument's knobs can be moved while it sounds: RACK 1 to 12 (model.js's DESTS), which lanes, LFOs, the
// mod matrix and MIDI knobs reach. A rack's are chosen (assign); a studio's are its own list (slots).
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const M = () => root.S88, O = () => root.S88Ops, R = () => root.S88Racks, P = () => root.S88RackPasses;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const clone = (/** @type {any} */ x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const SLOTS = 12;

/** @type {Map<string, any>} */ const defs = new Map();
/** an instrument declared: { id, title, about, v, face, in: { notes, audio }, parts (0: the track's own voice), latency, fresh(), build(host, ctx), params(state), set(state, key, v), slots, presets() } */
const define = (/** @type {any} */ d) => { defs.set(d.id, Object.assign({ v: 1, latency: 0, in: { notes: true, audio: false }, parts: 0, slots: [], presets: () => [] }, d)); return defs.get(d.id); };
const get = (/** @type {string} */ id) => defs.get(id) || null;

/** the instrument track T has: { kind: 'rack' | 'studio', id, def, name, design, table, host }, or null @param {any} song @param {number} t */
const at = (song, t) => {
  const tr = song && song.tracks && song.tracks[t]; if (!tr) return null;
  const h = tr.host; if (h && h.id !== 'rack' && defs.has(h.id)) return { kind: 'studio', id: h.id, def: defs.get(h.id), name: h.name || defs.get(h.id).title, host: h };
  const k = R() && R().rackAt(song, t); if (!k) return null;
  return { kind: 'rack', id: 'rack', def: defs.get('rack'), name: song.micro[k.design].name, host: h || null, ...k };
};

// ======================================================================= putting one on a track, and changing it
/** a studio put on track T: one undo step's ops @param {any} song @param {number} t @param {string} id @param {any} [o] */
const mountOps = (song, t, id, o = {}) => {
  const d = get(id), tr = song.tracks[t]; if (!d || !tr || !d.build) return [];
  const host = { id, v: d.v, name: String(o.name || d.title).slice(0, 24), notes: o.notes || d.notes || 'KEYS', state: clone(o.state || d.fresh()) };
  const ops = [O().set(['tracks', t, 'host'], host)];
  if (tr.mode !== 0 && tr.mode !== 1) ops.push(O().set(['tracks', t, 'mode'], 0));
  return ops;
};
const takeOffOps = (/** @type {any} */ song, /** @type {number} */ t) => (song.tracks[t] && song.tracks[t].host ? [O().set(['tracks', t, 'host'], null)] : []);
const stateOps = (/** @type {any} */ song, /** @type {number} */ t, /** @type {any} */ state) => [O().set(['tracks', t, 'host', 'state'], clone(state))];

// ======================================================================= its knobs
/** every knob of track T's instrument: { key, name, unit, min, max, def, rate, value, slot (-1 none), why (it cannot be moved) }
 * (names and fields as docs/MODELLER.md declares an input's) @param {any} song @param {number} t */
const params = (song, t) => {
  const a = at(song, t); if (!a) return [];
  if (a.kind === 'studio') return a.def.params(a.host.state).map((/** @type {any} */ p) => ({ rate: 'control', slot: -1, unit: '', ...p }));
  const g = song.micro[a.design].graph, by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n])), rack = song.tracks[t].patch.rack || [], out = /** @type {any[]} */ ([]);
  for (const m of R().rackOf(g).modules) for (const k of m.knobs) {
    const d = R().dial(k, by.get(k.node).type, m.name), v = (g.moves || []).find((/** @type {any} */ q) => q.node === k.node && q.param === k.param), can = P().movable({ ...g }, k.node, k.param);
    const now = v ? P().denorm(v, rack[v.slot] ?? 50) : k.value;
    out.push({ key: k.node + '.' + k.param, name: m.name + ' ' + k.name, module: m.name, label: k.name, unit: d.unit, min: d.min, max: d.max, def: k.value * d.scale, value: now * d.scale, scale: d.scale, curve: d.curve, step: d.step, kind: d.kind, names: d.names,
      rate: 'control', slot: v ? v.slot : -1, why: can.ok || v ? '' : can.why, node: k.node, param: k.param });
  }
  return out;
};
const rackList = (/** @type {any} */ tr) => Array.from({ length: SLOTS }, (_, i) => { const v = tr.patch && tr.patch.rack && tr.patch.rack[i]; return v == null ? 50 : v; });
/** knob KEY put on one of the twelve (SLOT, or the first free): it can be automated from now on. { ops } or { error } @param {any} song @param {number} t @param {string} key @param {number} [slot] */
const assignOps = (song, t, key, slot) => {
  const a = at(song, t); if (!a || a.kind !== 'rack') return { error: 'This instrument\'s twelve are its own', ops: [] };
  const p = params(song, t).find(x => x.key === key); if (!p) return { error: 'No knob ' + key, ops: [] }; if (p.why) return { error: p.name + ' cannot be automated. ' + p.why, ops: [] };
  if (p.slot >= 0) return { ops: [], slot: p.slot };
  const g = clone(song.micro[a.design].graph), used = new Set((g.moves || []).map((/** @type {any} */ m) => m.slot).concat(P().wants(g).routes.map((/** @type {any} */ r) => r.slot))); let k = slot == null ? -1 : slot;
  if (k < 0) for (k = 0; k < SLOTS && used.has(k);) ++k; if (k >= SLOTS) return { error: 'All twelve are used. Take one off first', ops: [] };
  let lo = p.min / p.scale, hi = p.max / p.scale; const curve = p.curve === 'log' && lo > 0 ? 1 : 0, n = g.nodes.find((/** @type {any} */ q) => q.id === p.node), T = root.S88Micro.NODES[n.type].params.find((/** @type {any} */ q) => q[0] === p.param);
  if (T) { lo = clamp(lo, T[2], T[3]); hi = clamp(hi, T[2], T[3]); }
  const move = { slot: k, node: p.node, param: p.param, lo, hi, curve }; g.moves = (g.moves || []).concat([move]);
  const e = R().editOps(song, a, g, { gain: true }); if (e.error) return { error: e.error, ops: [] };
  // (more than one knob on a slot is a macro: it stands where the first of them put it)
  const list = rackList(song.tracks[t]); if (!used.has(k)) list[k] = Math.round(P().norm(move, p.value / p.scale) * 1000) / 1000;
  return { ops: e.ops.concat([O().set(['tracks', t, 'patch', 'rack'], list)]), slot: k };
};
/** knob KEY off its slot, left where it stands @param {any} song @param {number} t @param {string} key */
const releaseOps = (song, t, key) => {
  const a = at(song, t), p = a && a.kind === 'rack' && params(song, t).find(x => x.key === key); if (!p || p.slot < 0) return { ops: [] };
  const g = clone(song.micro[a.design].graph); g.moves = g.moves.filter((/** @type {any} */ m) => !(m.node === p.node && m.param === p.param)); if (!g.moves.length) delete g.moves;
  R().param(g, root.S88Micro.NODES, { id: p.node, name: p.param, value: p.value / p.scale });
  return R().editOps(song, a, g, { gain: true });
};
/** knob KEY to VALUE (in its own units) @param {any} song @param {number} t @param {string} key @param {number} value */
const setOps = (song, t, key, value) => {
  const a = at(song, t); if (!a) return { ops: [], error: 'No instrument' };
  if (a.kind === 'studio') { const s = clone(a.host.state); a.def.set(s, key, value); return { ops: stateOps(song, t, s), error: '' }; }
  const p = params(song, t).find(x => x.key === key); if (!p) return { ops: [], error: 'No knob ' + key };
  const v = clamp(value, p.min, p.max) / p.scale, g = song.micro[a.design].graph, m = (g.moves || []).find((/** @type {any} */ q) => q.node === p.node && q.param === p.param);
  if (m) { const list = rackList(song.tracks[t]); list[m.slot] = Math.round(P().norm(m, v) * 1000) / 1000; return { ops: [O().set(['tracks', t, 'patch', 'rack'], list)], error: '' }; }
  const next = clone(g); R().param(next, root.S88Micro.NODES, { id: p.node, name: p.param, value: v }); if (next.cube) for (const c of next.cube.corners) delete c[p.node + '.' + p.param]; /* (the same at every corner) */ return R().editOps(song, a, next, { gain: true });
};
/** the twelve, by name: ['CUTOFF', '', ...] (what a lane or an LFO sent to RACK n moves) @param {any} song @param {number} t */
const slotNames = (song, t) => {
  const a = at(song, t), out = Array(SLOTS).fill(''); if (!a) return out;
  if (a.kind === 'studio') { a.def.slots.forEach((/** @type {any} */ s, /** @type {number} */ i) => { out[i] = s.name; }); return out; }
  for (const p of params(song, t)) if (p.slot >= 0) out[p.slot] = out[p.slot] ? out[p.slot] + ' + ' + p.label : p.name; return out;
};

// ======================================================================= the song as the engine plays it
const hosted = (/** @type {any} */ song) => !!(song && Array.isArray(song.tracks) && song.tracks.some((/** @type {any} */ t) => t && t.host && defs.has(t.host.id) && defs.get(t.host.id).build));
const DEFAULT_LEVEL = 80;
/** what was made of each track when the song was last expanded: [{ t, parts: [{ i, key }], short, note }] @type {Map<number, any>} */ let last = new Map();
const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
/** a lane sent to one of the twelve, sent to what a part has there instead; the rest as they are */
const lanesFor = (/** @type {any[]} */ lanes, /** @type {any} */ def) => (lanes || []).flatMap(l => { const m = /^RACK (\d+)$/.exec(l.dst); if (!m) return [l]; const s = def.slots[+m[1] - 1]; return s && s.dst ? [{ ...l, dst: s.dst }] : []; });
/** @param {any} song @returns {any} the same object when no track is a studio of several parts */
const expand = song => {
  if (!hosted(song)) { if (last.size && song === (M() || {}).song) last = new Map(); return song; }
  const n = song.tracks.length, max = (M() && M().MAX_TRACKS) || 8, maxG = (M() && M().MAX_GROUPS) || 4, map = new Map();
  const out = { ...song, tracks: song.tracks.slice(), scenes: (song.scenes || []).map((/** @type {any} */ s) => ({ ...s, pats: Array.from({ length: n }, (_, i) => (s.pats || [])[i] ?? -1) })) };
  const list = (/** @type {string} */ k) => { if (out[k] === song[k]) out[k] = (song[k] || []).slice(); return out[k]; };
  song.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
    const h = tr && tr.host, d = h && defs.get(h.id); if (!d || !d.build) return;
    const room = list('groups').length < maxG, b = d.build(h.state, { song, t, bus: room, notes: h.notes, E: root.S88Edits }), take = b.tracks.slice(0, 1 + max - out.tracks.length);
    const idx = take.map((/** @type {any} */ _, /** @type {number} */ k) => (k ? out.tracks.length + k - 1 : t));
    // its programs and its wave sets into the song's lists, found again where they are already there
    const progs = (b.micro || []).map((/** @type {any} */ p) => { const L = list('micro'); let i = L.findIndex((/** @type {any} */ x) => x && x.name === p.name && same(x.code, p.code) && same(x.wave, p.wave)); if (i < 0) i = L.push(p) - 1; return i; });
    let rename = (/** @type {any} */ x) => x;
    for (const set of b.tables || []) { const L = list('tables'), s = { ...set, ...(set.design >= 0 ? { design: progs[set.design] } : {}) }, had = L.find((/** @type {any} */ x) => x.name === s.name); if (!had) { L.push(s); continue; } if (same(had, s)) continue;
      let q = 2; const name = () => s.name.slice(0, 21) + ' ' + q; while (L.some((/** @type {any} */ x) => x.name === name())) ++q; const nn = name(), before = rename, was = JSON.stringify(s.name), now = JSON.stringify(nn); L.push({ ...s, name: nn }); rename = x => JSON.parse(JSON.stringify(before(x)).split(was).join(now)); }
    const ins = (/** @type {any[]} */ l) => (l || []).map(x => (x && x.type === 'USER' && x.prog >= 0 ? { ...x, prog: progs[x.prog] ?? x.prog } : x)), scale = tr.level / DEFAULT_LEVEL;
    let out0 = tr.out;
    if (b.group) { if (room) { const G = list('groups'); G.push({ ...b.group, level: clamp(b.group.level * scale, 0, 100), pan: tr.pan, out: tr.out, sends: (tr.sends || []).slice(), eq: tr.eq, mute: tr.mute, inserts: ins(b.group.inserts) }); out0 = G.length; } }
    const own = h.notes === 'OWN' && b.own, bus = b.group && room;
    take.forEach((/** @type {any} */ p, /** @type {number} */ k) => {
      const q = rename(p), key = b.keys[k];
      const patterns = tr.patterns.map((/** @type {any} */ pat, /** @type {number} */ i) => {
        const mine = own ? own(i, k, pat) : null, notes = own ? (mine ? mine.notes : []) : key ? pat.notes.flatMap((/** @type {any} */ x) => { const m = key(x.n, x); return m == null ? [] : [typeof m === 'object' ? { ...x, ...m } : { ...x, n: m }]; }) : [];
        return { ...pat, ...(own ? { mangles: [], subs: [] } : {}), ...(mine || {}), notes, lanes: lanesFor(pat.lanes, d).concat((mine && mine.lanes) || []) };
      });
      const x = { ...q, patterns, cur: tr.cur, div: own ? 1 : tr.div, groove: own ? 0 : tr.groove, human: own ? 0 : tr.human, clock: tr.clock, snap: tr.snap, follow: own ? 'OFF' : tr.follow, solo: tr.solo, mute: tr.mute || q.mute ? 1 : 0, out: out0,
        level: bus ? q.level : clamp(q.level * scale, 0, 100), pan: bus ? q.pan : clamp(q.pan + tr.pan, -100, 100), midiCh: tr.midiCh, vid: k ? 0 : tr.vid };
      if (bus) x.sends = [0, 0, 0]; else if (!own) { x.sends = tr.sends; x.eq = tr.eq; }
      x.inserts = ins(q.inserts && q.inserts.length ? q.inserts : b.group ? [] : tr.inserts);
      if (q.patch && q.patch.n9Input) x.patch = { ...q.patch, n9Input: q.patch.n9Input.flatMap((/** @type {any[]} */ r) => (r[0] < idx.length ? [[idx[r[0]], ...r.slice(1)]] : [])) };
      // the track's own LFOs and routes, sent on to what the part has where the instrument's knobs are
      const routes = d.ownMod ? [] : ((tr.patch && tr.patch.mod) || []).filter((/** @type {any} */ r) => r && r.amt).flatMap((/** @type {any} */ r) => { const m = /^RACK (\d+)$/.exec(r.dst), s = m && d.slots[+m[1] - 1]; return s && s.dst ? [{ ...r, dst: s.dst }] : []; });
      if (routes.length && x.patch) x.patch = { ...x.patch, lfo: tr.patch.lfo, mod: (x.patch.mod || []).filter((/** @type {any} */ r) => r && r.amt).concat(routes).slice(0, 16) };
      delete x.host; if (k) { out.tracks.push(x); out.scenes.forEach((/** @type {any} */ s) => { s.pats.push(s.pats[t]); }); } else out.tracks[t] = x;
    });
    const short = b.tracks.length - take.length, note = short ? 'The song has ' + max + ' tracks at most, so ' + short + ' of its ' + b.tracks.length + ' parts ' + (short > 1 ? 'are' : 'is') + ' not heard' : b.group && !room ? 'The song\'s four buses are used, so its own bus effects are not heard' : '';
    map.set(t, { t, parts: idx.map((/** @type {number} */ i, /** @type {number} */ k) => ({ i, key: b.keys[k] })), short, note });
  });
  if (song === (M() || {}).song) last = map;
  return out;
};
/** what the engine gives back (notes recorded), as the song keeps it: the parts gone, the first part's notes as they were played @param {any} got @param {any} song */
const strip = (got, song) => {
  if (!hosted(song) || !got || !got.tracks || got.tracks.length < song.tracks.length) return got;
  const n = song.tracks.length, count = (/** @type {string} */ k) => (song[k] || []).length;
  const out = { ...got, tracks: got.tracks.slice(0, n), scenes: (got.scenes || []).map((/** @type {any} */ s) => ({ ...s, pats: (s.pats || []).slice(0, n) })) };
  for (const k of ['micro', 'tables', 'groups']) if (song[k]) out[k] = (got[k] || []).slice(0, count(k)); else delete out[k];
  out.tracks = out.tracks.map((/** @type {any} */ x, /** @type {number} */ t) => {
    const was = song.tracks[t], m = last.get(t); if (!was.host || !m) return x;
    if (was.host.notes === 'OWN') return { ...was, cur: x.cur };
    const key = m.parts[0].key, back = /** @type {Map<number, number>} */ (new Map()); for (let k = 0; key && k < 128; ++k) { const y = key(k, { v: 100 }), v = y && typeof y === 'object' ? y.n : y; if (v != null && !back.has(v)) back.set(v, k); }
    return { ...was, cur: x.cur, patterns: x.patterns.map((/** @type {any} */ p, /** @type {number} */ i) => ({ ...(was.patterns[i] || p), len: p.len, notes: p.notes.flatMap((/** @type {any} */ q) => (back.has(q.n) ? [{ ...q, n: back.get(q.n) }] : [])) })) };
  });
  return out;
};
/** the engine's tracks and notes for note N played by hand on track T: [[track, note, velocity]] */
const keysOf = (/** @type {number} */ t, /** @type {number} */ n, vel = 100) => {
  const m = last.get(t); if (!m) return [[t, n, vel]];
  return m.parts.flatMap((/** @type {any} */ p) => { const y = p.key && p.key(n, { v: vel }); return y == null ? [] : [typeof y === 'object' ? [p.i, y.n ?? n, y.v ?? vel] : [p.i, y, vel]]; });
};
/** the engine's track that plays part K of track T's instrument, or -1 */
const partOf = (/** @type {number} */ t, /** @type {number} */ k) => { const m = last.get(t); return m ? (m.parts[k] ? m.parts[k].i : -1) : k ? -1 : t; };
const noteOf = (/** @type {number} */ t) => (last.get(t) || {}).note || '';

// ======================================================================= presets, as SPL
/** track T's instrument as a script anyone can read: use "instrument", its kind, its name, all it is @param {any} song @param {number} t */
const write = (song, t) => {
  const a = at(song, t); if (!a) return ''; const v = root.S88SongSpl.value, tr = song.tracks[t]; let data;
  if (a.kind === 'studio') data = { id: a.id, v: a.host.v, name: a.name, notes: a.host.notes, state: a.host.state };
  else { const e = song.micro[a.design], { ops, name, mod, rack, rackCube, ...rest } = tr.patch, op = ops[a.op]; void rest; void name;
    data = { id: 'rack', v: 1, name: e.name, ...(e.about ? { about: e.about } : {}), graph: e.graph, env: op.env, rack: rack || [], ...(rackCube ? { cube: [op.pos, op.posY || 0, op.posZ || 0] } : {}),
      mod: (mod || []).filter((/** @type {any} */ r) => r && r.amt), inserts: (tr.inserts || []).filter((/** @type {any} */ x) => x && x.type !== 'OFF' && x.type !== 'USER'), level: tr.patch.level, gain: tr.patch.gain }; }
  for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k];
  return '# ' + a.name + ', an instrument for a track of STELLATE 88: run it with a track shown, or open it from the sound picker\nlet instrument = ' + v(data, 17) + '\n';
};
/** a preset's script, read: { data } or { error } @param {string} src */
const read = async src => {
  const s = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await root.S88Spl.run(src, { song: () => ({}), here: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '', lib: () => null }, s);
  if (!r.ok) return { error: 'Line ' + r.line + ': ' + r.error }; const d = s.vars.get('instrument');
  return d && typeof d === 'object' && defs.has(d.id) ? { data: clone(d) } : { error: 'There is no instrument in this script' };
};
/** what puts a preset's data on track T: { ops } or { error } @param {any} song @param {number} t @param {any} d */
const presetOps = (song, t, d) => {
  if (d.id !== 'rack') { const ops = mountOps(song, t, d.id, d); return ops.length ? { ops } : { error: 'It cannot go on this track', ops }; }
  const e = R().entry(d.graph, d.name, d.about); if (e.error || !e.wave) return { error: e.error || 'It does not compile', ops: [] };
  const x = { t, graph: d.graph, name: e.name, entry: e, op: { live: 1, ...d.env }, patch: {}, inserts: [], len: 16, notes: [] }, ops = R().mountOps(song, t, x, {});
  if (!ops.length) return { error: 'The song holds 64 designs, and has them all', ops };
  const patch = ops.find((/** @type {any} */ o) => o.path && o.path[2] === 'patch'); if (patch) { const p = patch.value || patch.v; if (p) { if (d.rack && d.rack.length) p.rack = clone(d.rack); if (d.cube) { p.rackCube = 1; [p.ops[0].pos, p.ops[0].posY, p.ops[0].posZ] = d.cube; } if (d.mod && d.mod.length) p.mod = clone(d.mod); if (d.level != null) p.level = d.level; if (d.gain != null) p.gain = d.gain; } }
  if (d.inserts && d.inserts.length) ops.push(O().set(['tracks', t, 'inserts'], clone(d.inserts).slice(0, 3)));
  return { ops };
};

define({ id: 'rack', title: 'RACK', about: 'A modular rack as the track\'s voice.', face: 'rack', in: { notes: true, audio: false } });
root.S88Hosts = { SLOTS, define, defs: () => [...defs.values()], get, at, mountOps, takeOffOps, stateOps, params, assignOps, releaseOps, setOps, slotNames, hosted, expand, strip, keysOf, partOf, noteOf, write, read, presetOps };
if (root.S88) root.S88.hosts = root.S88Hosts; // (the bridge sends the engine what expand() makes of a song)
})();
