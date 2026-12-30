// STELLATE 88 core: THE INSTRUMENT HOST (docs/STUDIO-INSTRUMENTS.md), with no screen in it. A track's instrument may be a
// rack or a whole studio, as a plug-in is in another DAW. Each says what it is once, with define(): its state, whether
// notes and sound go in, its knobs with their units and reach, its page, its cost. Then the song holds it like any sound:
//   a rack      IS the track's voice: its patch is in song.micro and the engine plays it LIVE. A rack with models among
//               its modules, or a second rack in one sound, is given to the engine as a NEURON patch (S88RackNet.netOf)
//   a drum machine  is a DRUMS track's kit of the machine's circuits (drum-machines.js)
//   a studio    of several parts (the Drone Lab's four voices, STELLATE 85's three) is kept whole at track.host
//               { id, v, name, notes: KEYS | OWN, state }. The song has one track; expand() gives the engine the parts it
//               stands for, and strip() takes them away from what the engine gives back
// Twelve of an instrument's knobs can be moved while it sounds: RACK 1 to 12 (model.js's DESTS), which lanes, LFOs, the
// mod matrix and MIDI knobs reach. A rack's are chosen (assign); a studio's are its own list (slots).
(function () {
'use strict';
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
const M = () => root.S88, O = () => root.S88Ops, R = () => root.S88Racks, P = () => root.S88RackPasses, N = () => root.S88RackNet, D = () => root.S88DrumMachines, TR = () => root.S88RackTracks;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const clone = (/** @type {any} */ x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const SLOTS = 12, PLAYS = ['glide', 'glideMode', 'keep', 'priority', 'again', 'voices'];

/** @type {Map<string, any>} */ const defs = new Map();
/** an instrument declared: { id, title, about, v, face, in: { notes, audio }, parts (0: the track's own voice), latency, fresh(), build(host, ctx), params(state), set(state, key, v), slots, presets() } */
const define = (/** @type {any} */ d) => { defs.set(d.id, Object.assign({ v: 1, latency: 0, in: { notes: true, audio: false }, parts: 0, slots: [], presets: () => [] }, d)); return defs.get(d.id); };
// (an instrument whose file waits is known by its id, and its file run when it is asked for: ui/later.js)
const later = /** @type {any} */ (root).S88Later, known = (/** @type {string} */ id) => defs.has(id) || !!later?.knows('hosts', id);
const get = (/** @type {string} */ id) => { if (!defs.has(id)) later?.bring('hosts', id); return defs.get(id) || null; };

/** the instrument track T has: { kind: 'rack' | 'studio', id, def, name, design, table, host }, or null @param {any} song @param {number} t */
const at = (song, t) => {
  const tr = song && song.tracks && song.tracks[t]; if (!tr) return null;
  const h = tr.host; if (h && h.id !== 'rack' && known(h.id)) { const def = get(h.id); return { kind: 'studio', id: h.id, def, name: h.name || def.title, host: h }; };
  const dm = D() && D().of(tr); if (dm) return { kind: 'drums', id: 'drums', def: get('drums'), name: dm.name, machine: dm, host: h || null, ...(TR().holder(song, t) ? TR().kept(song, t).at : {}) }; // (DESIGN: the rack round it)
  const k = R() && R().rackAt(song, t); if (!k) return null;
  const e = song.micro[k.design], name = e.name;
  return { kind: 'rack', id: 'rack', def: get('rack'), name, host: h || null, ...k };
};

// ======================================================================= putting one on a track, and changing it
/** a studio put on track T: one undo step's ops @param {any} song @param {number} t @param {string} id @param {any} [o] */
const mountOps = (song, t, id, o = {}) => {
  const d = get(id), tr = song.tracks[t]; if (!d || !tr || !d.build) return [];
  // (one that keeps some of itself in the track's own pattern says what is written there, and what it is itself on that track)
  const state = clone(o.state || d.fresh()), on = d.mounts ? d.mounts(state, tr, t) : { state, ops: [] };
  const host = { id, v: d.v, name: String(o.name || d.title).slice(0, 24), notes: o.notes || d.notes || 'KEYS', state: on.state };
  const ops = [O().set(['tracks', t, 'host'], host), ...on.ops];
  if (tr.mode !== 0 && tr.mode !== 1) ops.push(O().set(['tracks', t, 'mode'], 0));
  return ops;
};
const takeOffOps = (/** @type {any} */ song, /** @type {number} */ t) => (song.tracks[t] && song.tracks[t].host ? [O().set(['tracks', t, 'host'], null)] : []);
const stateOps = (/** @type {any} */ song, /** @type {number} */ t, /** @type {any} */ state) => [O().set(['tracks', t, 'host', 'state'], clone(state))];

// ======================================================================= a whole sound on a track
// (the room and the repeats a cabinet brings: they go with it, as in os/core/racks.js mountOps)
const brought = (/** @type {any} */ q) => !!q && q.rack === 1;
/** the ops that give track T a sound W: { mode?, patch | kit | clips | host | built (a rack from S88Racks.run), comps?, host?, rack? (a
 * rack's design, for a patch whose own has gone from the song), vec? [on, x, y, orbit], brought? }. What it had of the others goes. None when
 * the song has no room for it @param {any} song @param {number} t @param {any} w @returns {any[]} */
const soundOps = (song, t, w) => {
  const tr = song.tracks[t];
  /** @type {Op[]} */
  const ops=[];
  /** @param {string} k @param {unknown} v */
  const set=(k,v)=>{
    if (!same(tr[k],v)) ops.push((k==='patch'||k==='kit'?O().replaceSound:O().set)(['tracks',t,k],v));
  };
  const setting = w.patch?.instrument;
  if (setting && M().soundIssue(w)) return [];
  if (setting && !Object.hasOwn(M().INSTRUMENTS,setting.id)) {
    const K = window.S88InstrumentKit, entry = K.instrumentRegistry[setting.id];
    if (!entry || entry.family !== setting.family || 'ops' in w.patch || 'algo' in w.patch) return [];
    if (entry.seed) {
      const native = K.projectFamilyControls(setting,entry.bindings);
      if (entry.built) {
        const mounted = soundOps(song,t,{built:{...entry.built,graph:entry.built.entry.graph}});
        const patch = mounted.find(o => o.path[0] === 'tracks' && o.path[2] === 'patch')?.value;
        if (!patch) return [];
        for (const binding of entry.bindings) {
          const {path,value} = K.controlEdit(binding,setting.controls[binding.key]);
          const key = path.pop();
          if (key !== undefined) O().get(patch,path)[key] = value;
        }
        return mounted;
      }
      if (entry.family === 'drums') {
        const kit = Array.from({length:8}, (_,i) => ({...native, note:36+i, name:'DRUM '+(i+1),
          ops:[{...native.ops?.[0],wave:i}]}));
        return soundOps(song,t,{kit}).concat(O().replaceSound(['tracks',t,'patch'],null));
      }
      return soundOps(song,t,{patch:native});
    }
  }
  if (w.built) { const put = R().mountOps(song, t, w.built, { notes: !!w.notes }); return put.length ? soundOps(song, t, {}).filter(o => !put.some((/** @type {any} */ p) => same(p.path, o.path))).concat(put) : []; }
  const on = at(song, t), was = tr.inserts || [];
  const setGrid = (/** @type {Insert[]} */ next) => {
    if (next.length <= 15) { const grid = M().gridOf(tr, next); set('inserts', grid.inserts); set('joins', grid.joins); }
    else set('inserts', next);
  };
  if (w.brought?.length) setGrid(R().rackInserts(tr, w.brought));
  else if ((w.patch || w.kit || w.clips) && on?.kind === 'rack' && was.some(brought)) setGrid(was.filter((/** @type {Insert} */ q) => !brought(q)));
  // A library recording may append to existing takes, never overwrite them.
  if (w.clips && (tr.clips?.some((/** @type {unknown} */ x, /** @type {number} */ i) => !same(x,w.clips[i])) ||
      w.comps?.length && tr.comps?.some((/** @type {unknown} */ x, /** @type {number} */ i) => !same(x,w.comps[i])))) {
    if (song === M().song) root.S88Host.say(msg('cmd-track-instrument-clips'));
    return [];
  }
  if (w.clips) { set('mode', 4); set('clips', w.clips); if (w.comps && w.comps.length) set('comps', w.comps); return ops; }
  // Audio belongs to the track across mode changes. Loading a voice leaves it intact.
  if (w.kit) { set('mode', 3); set('kit', w.kit.map((/** @type {any} */ p) => M().patch(clone(p)))); if (tr.host) set('host', null); return ops; }
  let patch = w.patch && M().patch(clone(w.patch)); // (whole, as a song read from a file has it)
  if (w.rack && patch) {
    const { op, ...design } = w.rack, set1 = (song.tables || []).find((/** @type {any} */ x) => x.name === patch.ops[op].table), e = set1 && set1.design >= 0 && (song.micro || [])[set1.design];
    if (!e || !same(e.graph, w.rack.graph)) { // (its design has gone from the song: built again, under the name it is given now)
      const r = presetOps(song, t, { id: 'rack', ...design }), put = r.ops.find((/** @type {any} */ o) => o.path && o.path[2] === 'patch'); if (!put) return [];
      ops.push(...r.ops.filter((/** @type {any} */ o) => o !== put && !(o.path[0] === 'tracks' && o.path[2] !== 'patch'))); patch = clone(patch); patch.ops[op].table = put.value.ops[0].table;
    }
  }
  set('mode', w.mode ?? (tr.mode === 1 || tr.mode === 2 ? tr.mode : 0)); if (patch || !tr.patch) set('patch', patch || M().patch({}));
  if (w.host || tr.host) set('host', w.host || null);
  const v = w.vec || [0, tr.vecX, tr.vecY, tr.vecOrbit]; if (w.vec || tr.vecOn) ['vecOn', 'vecX', 'vecY', 'vecOrbit'].forEach((k, i) => { if (v[i] != null) set(k, v[i]); });
  return ops;
};

// ======================================================================= its knobs
/** every knob of track T's instrument: { key, name, unit, min, max, def, rate, value, slot (-1 none), why (it cannot be moved) }
 * (names and fields as docs/MODELLER.md declares an input's) @param {any} song @param {number} t */
const panelParams = (song, t) => {
  const a = at(song, t); if (!a) return [];
  if (a.kind === 'studio') return a.def.params(a.host.state, song).map((/** @type {any} */ p) => ({ rate: 'control', slot: -1, unit: '', ...p }));
  if (a.kind === 'drums') return D().params(song.tracks[t]).concat(a.design == null ? [] : controls(song.micro[a.design].graph, rackList(song.tracks[t])));
  return controls(song.micro[a.design].graph, rackList(song.tracks[t]));
};
/** @param {any} g @param {number[]} [rack] */
function controls(g, rack = []) {
  const by = new Map(g.nodes.map((/** @type {any} */ n) => [n.id, n]));
  const out = /** @type {any[]} */ ([]);
  // (a drawn synth's settings go by the names on its panel, and need not say whose they are when it is all there is)
  const wholes = /** @type {any[]} */ (root.S88Wholes?.list(g) || []), Lab = root.S88SynthbookLab, drawn = new Map(wholes.filter(x => x.whole.page && Lab).map(x => [x.name, Lab.namesOf(Lab.pageOf(x.whole.page))]));
  const called = (/** @type {any} */ m, /** @type {any} */ k) => { const n = drawn.get(m.name)?.get(String(k.node).replace(/^.*>/, '') + '/' + k.param) || k.name; return { name: wholes.length === 1 && wholes[0].name === m.name ? n : m.name + ' ' + n, label: n }; };
  for (const m of R().rackOf(g).modules) for (const k of m.knobs) {
    const type = k.type || by.get(k.node).type;
    const d = R().dial(k.own ? { ...k, name: k.own } : k, type, k.part || m.name); // (a whole instrument's: as it is on the part it is on)
    d.min = Math.max(d.min, k.min * d.scale);
    d.max = Math.min(d.max, k.max * d.scale);
    const v = g.moves?.find((/** @type {any} */ q) =>
      q?.node === k.node && q.param === k.param);
    const can = P().movable(g, k.node, k.param);
    // The rack engine interpolates a move continuously, including LFO and MIDI input.
    const discrete = d.kind === 'choice' || d.kind === 'switch' || d.names?.length;
    const now = v ? P().denorm(v, rack[v.slot] ?? 50) : k.value;
    out.push({ ...d, key: k.node + '.' + k.param, ...called(m, k),
      module: m.name, def: k.value * d.scale, value: now * d.scale,
      rate: 'control', slot: v ? v.slot : -1, node: k.node, param: k.param,
      why: discrete ? msg('rack-make-discrete') : can.ok ? '' : can.why });
  }
  return out;
}
const rackList = (/** @type {any} */ tr) => Array.from({ length: SLOTS }, (_, i) => { const v = tr.patch && tr.patch.rack && tr.patch.rack[i]; return v == null ? 50 : v; });
// The named face is a view of the live slots. Each move already carries both endpoints
// in engine units. Keep the panel's keys available for scripts and the plug-in baker.
const msg = root.S88L10n?.t;
const atRest = (/** @type {any} */ song) =>
  song === M()?.song ? root.S88App?.songAtRest?.() ?? song : song;
/** @param {any} song @param {number} t */
const face = (song, t) => {
  const a = at(song, t);
  return a?.kind === 'rack' ? song.micro[a.design].graph.instrument : null;
};
/** @param {any} song @param {number} t @returns {any[]} */
const main = (song, t) => {
  const f = face(song, t);
  if (!Array.isArray(f?.slots)) return [];
  const rack = rackList(song.tracks[t]);
  return f.slots.map((/** @type {any} */ { id, name, slot, start }) => ({
    key: id, name, label: name, slot, main: true, rate: 'control',
    min: 0, max: 100, step: .1, unit: '%', def: start ?? rack[slot], value: rack[slot]
  }));
};
const params = (/** @type {any} */ s, /** @type {number} */ t) =>
  main(s, t).concat(panelParams(s, t), roomParams(s, t));
const roomParams = (/** @type {Song} */ s, /** @type {number} */ t) => {
  const slot = s.tracks[t]?.stands;
  return slot != null && slot >= 0 && s.tracks[t]?.host?.id !== 'builder' ? get('stand')?.params({ slot, patch:true }, s) || [] : [];
};

// Resolve a typed name at the command boundary. Stored bindings use only the id.
const knob = (/** @type {any} */ song, /** @type {number} */ t, /** @type {string} */ key) =>
  params(song, t).find(p => p.key === key || (p.main && p.name === key));

/** The first machine in track T's rack that has a face of its own (S88Micro.NATIVE_FACES, from ui/spl/faces): its unit's name,
 * where each of the face's settings stands (0 to 100), and the rack's own knob for each. Null where there is none
 * @param {any} song @param {number} t */
const nativeFace = (song, t) => {
  const a = at(song, t), faces = root.S88Micro?.NATIVE_FACES;
  if (a?.kind !== 'rack' || !faces) return null;
  const n = song.micro[a.design].graph.nodes.find((/** @type {any} */ q) => q.type === 'MODEL' && Object.hasOwn(faces, q.unit || ''));
  if (!n) return null;
  const list = panelParams(song, t).filter(p => p.module === n.mod);
  const place = (/** @type {any} */ q) => (isLog(q) ? Math.log(q.value / q.min) / Math.log(q.max / q.min) : (q.value - q.min) / (q.max - q.min));
  // (a program keeps ten letters of a knob's name)
  const knobs = faces[n.unit].knobs.map((/** @type {string} */ id) => list.find(p => {
    const name = p.node.split('.i_').pop().toUpperCase();
    return name === id || id.length === 10 && name.startsWith(id);
  }));
  if (knobs.some((/** @type {any} */ p) => !p)) return null;
  return { type: n.unit, knobs, p: knobs.map((/** @type {any} */ p) => Math.round(place(p) * 1000) / 10) };
};

/** A range as printed on the panel. @param {any} p @param {any} [move] */
const target = (p, move) => {
  const round = (/** @type {number} */ n) => +n.toPrecision(10);
  return { key: p.key, from: move ? round(move.lo * p.scale) : p.min,
    to: move ? round(move.hi * p.scale) : p.max };
};
const priorities = [/CUTOFF|FREQ.*CUT/, /RESO|^RES$|EMPHASIS/, /ENV|CONTOUR/,
  /DECAY|FALL/, /SPREAD|DETUNE|FINE|TUNE/, /MIX|BLEND|BALANCE|LEVEL [12]/,
  /DRIVE|FOLD|EDGE|SATUR/, /ATTACK|RISE/, /RELEASE/, /WIDTH|WAVE|SHAPE/, /RATE/];
/** @param {any[]} list @param {any} g @returns {any[]} */
function suggest(list, g) {
  // Follow the signal backwards so a spare oscillator doesn't displace the one we hear.
  const heard = new Set(g.nodes.filter((/** @type {any} */ n) =>
    /^(OUT|AUX OUT|MODEL)$/.test(n.type)).map((/** @type {any} */ n) => n.id));
  let size;
  do {
    size = heard.size;
    for (const w of g.wires) if (heard.has(w.to)) heard.add(w.from);
  } while (size !== heard.size);
  const rank = (/** @type {any} */ p) => {
    const i = priorities.findIndex(r => r.test(p.label.toUpperCase()));
    return (i < 0 ? 20 : i) + (heard.has(p.node) || p.slot >= 0 ? 0 : 50);
  };
  const left = list.filter(p => !p.why && p.max > p.min).sort((a, b) => rank(a) - rank(b));
  const audible = left.filter(p => rank(p) < 50);
  if (audible.length >= 8) left.splice(audible.length);
  const used = new Set(), names = new Set(), out = [];
  while (left.length && out.length < 8) {
    const i = left.findIndex(p => !used.has(rank(p)));
    const [p] = left.splice(Math.max(0, i), 1);
    used.add(rank(p));
    const word = p.label.replace(/[_.>/]/g, ' ').trim().toLowerCase() || msg('rack-make-default');
    const label = word[0].toUpperCase() + word.slice(1);
    let name = label.slice(0, 8).trim();
    for (let j = 2; names.has(name); j++) name = label.slice(0, 6).trim() + ' ' + j;
    names.add(name);
    out.push({ name, targets: [target(p)] });
  }
  return out;
}

/** Keep the source, its internal wiring, keyboard phase and an output.
 * @param {any} g @param {string} module */
function alone(g, module) {
  const m = R().rackOf(g).modules.find((/** @type {any} */ m) => m.name === module);
  if (!m) return null;
  const nodes = g.nodes.filter((/** @type {any} */ n) =>
    n.mod === module || n.type === 'IN' || n.type === 'OUT');
  const input = nodes.find((/** @type {any} */ n) => n.type === 'IN');
  const output = nodes.find((/** @type {any} */ n) => n.type === 'OUT');
  const source = nodes.some((/** @type {any} */ n) =>
    /^(VCO|NOISE|SINE|SAW|PULSE|TRI|OSC|MODEL)$/.test(n.type));
  if (!input || !output || !source) return null;
  const audio = m.jacks.filter((/** @type {any} */ j) => j.dir === 'out' && j.kind === 'a');
  const out = audio.find((/** @type {any} */ j) => j.wired) || audio[0];
  if (!out) return null;
  const wires = g.wires.filter((/** @type {any} */ w) =>
    m.nodes.includes(w.to) && (m.nodes.includes(w.from) || w.from === input.id));
  for (const j of m.jacks) {
    if (j.dir !== 'in' || !/^(KEY|PHASE)$/.test(j.name)) continue;
    const n = nodes.find((/** @type {any} */ n) => n.id === j.node);
    if (!wires.some((/** @type {any} */ w) =>
      w.to === j.node && P().inPort(n, w.in) === j.port)) {
      wires.push({ from: input.id, out: 0, to: j.node, in: j.port });
    }
  }
  wires.push({ from: out.node, out: out.port, to: output.id, in: 0 });
  return { nodes, wires, looks: g.looks, juice: g.juice };
}

/** The same draft for the panel and SPL. @param {any} song @param {number} t
 * @param {string} [module] @returns {any} */
function draft(song, t, module = '') {
  const a = at(song, t);
  if (a?.kind !== 'rack') return { error: msg('rack-make-no-rack') };
  const e = song.micro[a.design], g = e.graph, f = g.instrument;
  const list = panelParams(song, t).filter(p => !module || p.module === module);
  if (module && !alone(g, module)) return { error: msg('rack-make-no-source') };
  const slots = !module && f ? f.slots.map((/** @type {any} */ s) => ({
    id: s.id, name: s.name, targets: list.filter(p => p.slot === s.slot).map(p =>
      target(p, g.moves.find((/** @type {any} */ m) => m.node === p.node && m.param === p.param)))
  })) : suggest(list, g);
  return { name: module || e.name, family: f?.family || 'Synth', slots, list };
}

/** @param {any} song @param {number} t @param {any} args @returns {any} */
function make(song, t, args) {
  song = atRest(song);
  const d = draft(song, t, args.module);
  if (d.error) return d;
  const { name, family, slots = d.slots } = args;
  if (!Array.isArray(slots)) return { error: msg('rack-make-bad-slot') };
  const a = at(song, t), g = clone(song.micro[a.design].graph);
  const graph = args.module ? alone(g, args.module) : g;
  const rack = rackList(song.tracks[t]), keys = new Set();
  const old = graph.instrument?.slots || [];
  const reserved = new Set(slots.map(s => s?.id));
  let next = graph.instrument?.next ?? 1;
  for (const s of old) next = Math.max(next, Number(s.id.slice(2)) + 1);
  const moves = [], front = [];
  // Hold a released control at the position we heard, even when its slot is reused.
  for (const p of d.list) if (p.slot >= 0) {
    R().param(graph, root.S88Micro.NODES, { id: p.node, name: p.param, value: p.value / p.scale });
  }
  for (const s of slots) {
    const bad = { error: msg('rack-make-bad-target') };
    if (!Array.isArray(s?.targets) || !s.targets.length) return bad;
    const slot = front.length;
    let id = s.id;
    for (const x of s.targets) {
      const p = d.list.find((/** @type {any} */ p) => p.key === x?.key);
      if (!p) return bad;
      keys.add(p.key);
      const { from = p.min, to = p.max } = x;
      if (!Number.isFinite(from) || !Number.isFinite(to)) return bad;
      const lo = from / p.scale, hi = to / p.scale;
      if (x === s.targets[0] && !id) {
        const match = old.find((/** @type {any} */ q) => q.slot === p.slot);
        if (match && !reserved.has(match.id)) id = match.id;
      }
      const curve = p.curve === 'log' && lo > 0 && hi > 0 ? 1 : 0;
      const move = { slot, node: p.node, param: p.param, lo, hi, curve };
      if (x === s.targets[0]) rack[slot] = +P().norm(move, p.value / p.scale).toFixed(4);
      moves.push(move);
    }
    if (id == null) {
      while (reserved.has('k/' + next)) ++next;
      id = 'k/' + next++;
    }
    reserved.add(id);
    front.push({ id, name: s.name, slot, start: rack[slot] });
  }
  // Leave the other four live controls available to a second device page.
  for (const m of graph.moves || []) {
    if (m.slot >= 8 && !keys.has(m.node + '.' + m.param)) moves.push(m);
  }
  graph.moves = moves;
  graph.instrument = { family, slots: front, next };
  const data = { ...dataOf(song, t), name, graph, rack };
  if (args.module) {
    delete data.layers;
    delete data.primary;
    delete data.algo;
    delete data.cube;
    data.mod = []; data.inserts = [];
    data.env = { a: 5, d: 300, s: 100, r: 200 };
  } else {
    R().follow(data, {}, song.micro[a.design].graph, graph);
  }
  const r = presetOps(song, t, { ...data, layers: undefined });
  if (r.error) return r;
  // Keep the track's other layers, inserts, sends and learned MIDI controls in place.
  // mountOps has already made a private design if another track shares this one.
  if (!args.module) {
    const ops = r.ops.filter((/** @type {any} */ o) => o.path[0] !== 'tracks');
    const voice = r.ops.find((/** @type {any} */ o) => o.path[2] === 'patch').value;
    const patch = clone(song.tracks[t].patch);
    Object.assign(patch.ops[a.op], { table: voice.ops[0].table, live: 1 });
    Object.assign(patch, { name: voice.name, rack: voice.rack, mod: voice.mod });
    ops.push(O().replaceSound(['tracks', t, 'patch'], patch));
    r.ops = ops;
  }
  return { ops: r.ops, item: { name, family, id: 'rack', src: script(data) } };
}
/** the slots of track T's rack that something moves, or that are its main settings: a route, a lane, a controller. The rest can be lent
 * @param {any} song @param {number} t @param {any} g @param {any[]} list */
const inUse = (song, t, g, list) => {
  const tr = song.tracks[t], used = new Set([...P().wants(g).routes, ...(g.instrument?.slots || [])].map((/** @type {any} */ r) => r.slot)), by = (/** @type {string} */ key) => { const p = list.find(q => q.key === key); if (p && p.slot >= 0) used.add(p.slot); };
  for (const m of JSON.stringify([tr.patch?.mod, (tr.patterns || []).map((/** @type {any} */ p) => p.lanes)]).matchAll(/"RACK (\d+)"/g)) used.add(+m[1] - 1);
  for (const l of song.automation || []) if ((l?.target?.track | 0) === t && String(l?.target?.param).startsWith('host:')) by(l.target.param.slice(5));
  for (const key of Object.values(tr.host?.cc || {})) by(String(key)); return used;
};
/** where knob KEY is, or would be, among the twelve: -1 when all of them are at work @param {any} song @param {number} t @param {string} key */
const slotFor = (song, t, key) => {
  const a = at(song, t), p = a?.kind === 'rack' && knob(song, t, key); if (!p || p.why) return -1; if (p.slot >= 0) return p.slot;
  const g = song.micro[a.design].graph, held = new Set((g.moves || []).map((/** @type {any} */ m) => m.slot)), used = inUse(song, t, g, panelParams(song, t)), all = Array.from({ length: SLOTS }, (_, i) => i).filter(i => !used.has(i));
  return all.find(i => !held.has(i)) ?? all.pop() ?? -1;
};
/** knob KEY put on one of the twelve (SLOT, the first free, or one that nothing uses, whose knob stays where it is): it can be automated from now on. { ops } or { error } @param {any} song @param {number} t @param {string} key @param {number} [slot] */
const assignOps = (song, t, key, slot) => {
  const a = at(song, t); if (!a || a.kind !== 'rack') return { error: 'This instrument\'s twelve are its own', ops: [] };
  const p = knob(song, t, key);
  if (!p) return { error: 'No knob ' + key, ops: [] };
  if (p.why) return { error: p.name + ' cannot be automated. ' + p.why, ops: [] };
  if (p.slot >= 0) return { ops: [], slot: p.slot };
  const g = clone(song.micro[a.design].graph), used = new Set((g.moves || []).map((/** @type {any} */ m) => m.slot).concat(P().wants(g).routes.map((/** @type {any} */ r) => r.slot))); const k = slot == null ? slotFor(song, t, key) : slot;
  if (k < 0) return { error: 'All twelve are used. Take one off first', ops: [] };
  if (slot == null && used.has(k)) { for (const q of panelParams(song, t)) if (q.slot === k) R().param(g, root.S88Micro.NODES, { id: q.node, name: q.param, value: q.value / q.scale }); g.moves = g.moves.filter((/** @type {any} */ m) => m.slot !== k); used.delete(k); }
  let lo = p.min / p.scale, hi = p.max / p.scale; const curve = p.curve === 'log' && lo > 0 ? 1 : 0, n = root.S88Wholes.nodeOf(g, p.node), T = root.S88Micro.NODES[n.type].params.find((/** @type {any} */ q) => q[0] === p.param);
  if (T) { lo = clamp(lo, T[2], T[3]); hi = clamp(hi, T[2], T[3]); }
  const move = { slot: k, node: p.node, param: p.param, lo, hi, curve }; g.moves = (g.moves || []).concat([move]);
  const e = R().editOps(song, a, g, { gain: true }); if (e.error) return { error: e.error, ops: [] };
  // (more than one knob on a slot is a macro: it stands where the first of them put it)
  const list = rackList(song.tracks[t]); if (!used.has(k)) list[k] = Math.round(P().norm(move, p.value / p.scale) * 1000) / 1000;
  return { ops: e.ops.concat([O().set(['tracks', t, 'patch', 'rack'], list)]), slot: k };
};
/** knob KEY off its slot, left where it stands @param {any} song @param {number} t @param {string} key */
const releaseOps = (song, t, key) => {
  const a = at(song, t);
  if (a?.kind !== 'rack') return { ops: [] };
  const front = main(song, t).find(p => p.key === key || p.name === key);
  const leaving = panelParams(song, t).filter(p =>
    p.slot >= 0 && (front ? p.slot === front.slot : p.key === key));
  if (!leaving.length) return { ops: [] };
  const g = clone(song.micro[a.design].graph);
  g.moves = g.moves.filter((/** @type {any} */ m) =>
    !leaving.some(p => m.node === p.node && m.param === p.param));
  if (!g.moves.length) delete g.moves;
  for (const p of leaving) {
    R().param(g, root.S88Micro.NODES, { id: p.node, name: p.param, value: p.value / p.scale });
  }
  return R().editOps(song, a, g, { gain: true });
};
/** knob KEY to VALUE (in its own units) @param {any} song @param {number} t @param {string} key @param {number} value */
const setOps = (song, t, key, value) => {
  if (roomParams(song,t).some((/** @type {{ key: string }} */ p) => p.key === key))
    return get('stand').setOps(song,t,key,value);
  const a = at(song, t); if (!a) return { ops: [], error: 'No instrument' };
  if (a.kind === 'studio') {
    if (a.def.setOps) return a.def.setOps(song, t, key, value);
    const s = clone(a.host.state); a.def.set(s, key, value); return { ops: stateOps(song, t, s), error: '' };
  }
  if (a.kind === 'drums' && (a.design == null || D().params(song.tracks[t]).some((/** @type {any} */ p) => p.key === key))) return D().ops(song, t, key, value);
  const p = knob(song, t, key); if (!p) return { ops: [], error: 'No knob ' + key };
  if (p.main) {
    const list = rackList(song.tracks[t]);
    list[p.slot] = clamp(value, 0, 100);
    return { ops: [O().set(['tracks', t, 'patch', 'rack'], list)], error: '' };
  }
  const v = clamp(value, p.min, p.max) / p.scale, g = song.micro[a.design].graph, m = (g.moves || []).find((/** @type {any} */ q) => q.node === p.node && q.param === p.param);
  if (m) { const list = rackList(song.tracks[t]); list[m.slot] = Math.round(P().norm(m, v) * 1000) / 1000; return { ops: [O().set(['tracks', t, 'patch', 'rack'], list)], error: '' }; }
  const next = clone(g); R().param(next, root.S88Micro.NODES, { id: p.node, name: p.param, value: v }); if (next.cube) for (const c of next.cube.corners) delete c[p.node + '.' + p.param]; /* (the same at every corner) */ return R().editOps(song, a, next, { gain: true });
};
const isLog = (/** @type {any} */ p) => p.curve === 'log' && p.min > 0;
/** a knob's value at X, 0..1 of its reach: what a lane or a controller means by its height */
const fromNorm = (/** @type {any} */ p, /** @type {number} */ x) => (isLog(p) ? p.min * Math.pow(p.max / p.min, x) : p.min + x * (p.max - p.min));
/** and back: how high in its reach a value is */
const toNorm = (/** @type {any} */ p, /** @type {number} */ v) => clamp(isLog(p) ? Math.log(Math.max(v, p.min) / p.min) / Math.log(p.max / p.min) : (v - p.min) / ((p.max - p.min) || 1), 0, 1);
/** a lane's height moves a knob once it is this far from where it last did: 2000 places in a knob's reach, and always the last one */
const LANE_STEP = 1 / 2000;
/** The lanes that move instruments' knobs, over bars [FROM, TO), as commands for an engine: each quarter of a sixteenth where one
 * moves, what live play sends there (setOps, then the bridge's edits). { song: as it starts, auto: [[sixteenth, command, ...]] }
 * @param {any} song @param {number} from @param {number} to @param {(lane: any, bar: number, base: number) => number | null} height (base: where the hand has the knob, 0 to 1) */
const automation = (song, from, to, height) => {
  const lanes = (song.automation || []).filter((/** @type {any} */ l) => l && l.on !== 0 && l.on !== false && l.target && String(l.target.param).startsWith('host:') && !song.tracks?.[l.target.track | 0]?.freeze).map((/** @type {any} */ l) => ({ l, t: l.target.track | 0, key: String(l.target.param).slice(5), at: /** @type {number | null} */ (null), last: /** @type {number | null} */ (null) }));
  const auto = /** @type {any[][]} */ ([]); if (!lanes.length) return { song, auto };
  let s = song, played = /** @type {any} */ (null); const texts = new Map();
  for (let q = from * 64; q < to * 64; ++q) {
    let moved = false;
    for (const x of lanes) {
      x.base ??= (p => p ? toNorm(p, p.value) : 0.5)(params(song, x.t).find((/** @type {any} */ k) => k.key === x.key)); const n = height(x.l, q / 64, x.base); if (n == null) continue; const still = n === x.last; x.last = n;
      if (n === x.at || (x.at != null && !still && Math.abs(n - x.at) < LANE_STEP)) continue; x.at = n;
      const p = params(s, x.t).find(k => k.key === x.key); if (!p) continue;
      const r = setOps(s, x.t, x.key, fromNorm(p, n)); if (r.ops.length) { s = O().applyAll(s, r.ops); moved = true; }
    }
    if (!moved && played) continue; const now = expand(s); if (!played) { song = s; played = now; continue; }
    const edits = M().editsBetween(played, now); played = now; if (edits && !edits.length) continue;
    // (a studio's state is text inside the song: what changed in it, not the whole of it 64 times a bar)
    if (edits) auto.push(...edits.map((/** @type {any} */ [path, v]) => { const k = path.join('.'), had = texts.get(k), is = ['drone', 'fourth'].includes(path[path.length - 1]) && typeof v === 'string' ? JSON.parse(v) : null; if (is) texts.set(k, is);
      const d = had && is ? O().diff(had, is) : null; return d && d.every((/** @type {any} */ o) => o.op === 'set' && o.value !== undefined) ? [q / 4, 'setText', path, d.map((/** @type {any} */ o) => [o.path, o.value])] : [q / 4, 'setValues', [[path, v]]]; }));
    else auto.push([q / 4, 'setSong', M().songForEngine(s)]);
  }
  return { song, auto };
};
/** the twelve, by name: ['CUTOFF', '', ...] (what a lane or an LFO sent to RACK n moves) @param {any} song @param {number} t */
const slotNames = (song, t) => {
  const a = at(song, t), out = Array(SLOTS).fill(''); if (!a) return out;
  if (a.kind === 'studio') { a.def.slots.forEach((/** @type {any} */ s, /** @type {number} */ i) => { out[i] = s.name; }); return out; }
  for (const p of panelParams(song, t)) if (p.slot >= 0) {
    out[p.slot] = out[p.slot] ? out[p.slot] + ' + ' + p.label : p.name;
  }
  for (const p of main(song, t)) out[p.slot] = p.name;
  return out;
};

// ======================================================================= the song as the engine plays it
const hosted = (/** @type {any} */ song) => !!(song && Array.isArray(song.tracks) && song.tracks.some((/** @type {any} */ t) => t && t.host && known(t.host.id) && get(t.host.id).build));
const DEFAULT_LEVEL = 80;
/** what was made of each track when the song was last expanded: [{ t, parts: [{ i, key }], short, note }] @type {Map<number, any>} */ let last = new Map();
const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);
/** a lane sent to one of the twelve, sent to what a part has there instead; the rest as they are */
const lanesFor = (/** @type {any[]} */ lanes, /** @type {any} */ def) => (lanes || []).flatMap(l => { const m = /^RACK (\d+)$/.exec(l.dst); if (!m) return [l]; const s = def.slots[+m[1] - 1]; return s && s.dst ? [{ ...l, dst: s.dst }] : []; });
// ---- a rack the engine plays as a NEURON patch: one with models in it, and any live rack of a sound after the first (a
// voice has one rack's machine: KindVoice.cpp). Its text is kept until its design changes
/** the compiler and the racks' own words, fetched the first time a song needs them (a page that only plays has neither), and the song sent again */
/** @type {Promise<any> | null} */ let fetching = null;
const compiler = () => {
  if (root.S88Micro && R()) return true;
  if (!fetching && typeof document !== 'undefined' && document.head) {
    const load = (/** @type {string} */ f) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'os/core/' + f + '.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    fetching = (root.S88Micro ? Promise.resolve() : load('micro')).then(() => R() || load('racks')).then(() => { if (M() && M().resendSong) M().resendSong(); }, () => { fetching = null; });
  }
  return false;
};
/** @type {WeakMap<object, Map<string, string>>} */ const texts = new WeakMap();
const scaleOf = (/** @type {any} */ song) => { const s = M() && M().SCALES && M().scaleSteps(song.scale); return { scale: s ? s.reduce((/** @type {number} */ b, /** @type {number} */ n) => b | (1 << (n % 12)), 0) : 0xFFF, key: song.key | 0 }; };
const textOf = (/** @type {any} */ song, /** @type {any} */ e, effect = false, /** @type {any} */ op = null) => {
  if (!compiler()) return '';
  const v = op && op.env && e.graph.nodes.some((/** @type {any} */ n) => n.inner) ? op.env : null, hand = v ? { a: v.a, d: v.d, s: v.s, r: v.r, vel: op.vel ?? 50 } : null;
  const o = { ...scaleOf(song), effect, hand }, k = o.scale + ':' + o.key + ':' + effect + (hand ? JSON.stringify(hand) : ''); let had = texts.get(e); if (!had) texts.set(e, had = new Map());
  let t = had.get(k); if (t == null) { const net = N().netOf(e, o); t = net ? JSON.stringify(net) : ''; had.set(k, t); } return t;
};
const designOf = (/** @type {any} */ song, /** @type {any} */ op) => { if (!op || op.type !== 'TABLE' || !op.live) return null; const s = (song.tables || []).find((/** @type {any} */ q) => q.name === op.table), e = s && s.design >= 0 && (song.micro || [])[s.design]; return e && e.graph && e.wave ? e : null; };
/** a design as the engine plays it: one instrument whole in a rack, with nothing patched to it, by its own patch (rack-whole.js) */
const playedOf = (/** @type {any} */ e) => (e && e.graph && e.wave && e.graph.nodes.some((/** @type {any} */ n) => n.inner) && compiler() ? root.S88Wholes.played(e) : e);
/** a NEURON patch that names racks of the song, with those racks in it. Kept until one of the song's designs changes */
/** @type {WeakMap<object, any>} */ const fills = new WeakMap();
const fillOf = (/** @type {any} */ song, /** @type {any} */ op) => {
  if (!String(op.net || '').includes('"design"') || !compiler()) return op;
  const o = scaleOf(song), k = o.scale + ':' + o.key, had = fills.get(op), m = song.micro || [];
  if (had && had.k === k && had.net === op.net && had.m.length === m.length && had.m.every((/** @type {any} */ e, /** @type {number} */ i) => e === m[i])) return had.op;
  const net = N().filled(op.net, m, o), to = net === op.net ? op : { ...op, net }; fills.set(op, { k, net: op.net, m: m.slice(), op: to }); return to;
};
/** the effects the instrument a track plays has of its own, put on the engine's track when that has no others: there they are the same as before it stood
 * in a rack, to the sample. Else they are in its patch, before the track's (rack-net.js) @param {any} song @param {any} tr */
const tailOf = (song, tr) => {
  // A lent track joins a numbered track. An empty Lab grid also has joins, but [] coerces to zero.
  if (!tr || !tr.patch || tr.shares || (typeof tr.joins === 'number' && tr.joins >= 0) ||
      (tr.inserts || []).some((/** @type {Insert} */ x) => x && x.type !== 'OFF')) return [];
  const e = (tr.patch.ops || []).map((/** @type {unknown} */ op) => designOf(song, op)).find(Boolean);
  return e && playedOf(e) !== e ? root.S88Wholes.tail(e) : [];
};
// ---- a knob that a rod in the room turns (docs/ROOM-SYNTHS.md). The engine has the patch as it is at each of these places along the knob's way, and goes
// between them. Only what differs is said: [[where in the patch, [its value at each place]], ...]. So it is any knob of any rack, and nothing here knows which
const PLACES = 25;
/** @type {WeakMap<object, any>} */ const ears = new WeakMap();
/** design E with what the room's microphones hear in its input, as a TRACK IN would have it; null where it has none. The song's own rack has no cord of it @param {any} e @param {any} song */
const eared = (e, song) => {
  if (!compiler()) return null; if (ears.has(e)) return ears.get(e); const g = clone(e.graph), x = root.S88Wholes.earOf(g); let to = null;
  if (x) {
    let n = g.nodes.find((/** @type {any} */ q) => q.type === 'MODEL IN' && q.mod === x.node.mod && q.port === 'in'); if (!n) g.nodes.push(n = { id: '_ear.in', type: 'MODEL IN', mod: x.node.mod, port: 'in', x: 0, y: 0, p: {} });
    g.nodes.push({ id: '_ear', type: 'KEY', x: 0, y: 0, p: {} }); g.wires.push({ from: '_ear', out: 0, to: n.id, in: 0 }); const q = R().entry(g, e.name, e.about, e.gain); if (q.wave && !q.error) to = q; else console.warn('ear', q.error);
  }
  ears.set(e, to); void song; return to;
};
/** the sound of each track with such a knob, and { song, t, key } @type {Map<any, any>} */ let rods = new Map();
/** @type {WeakMap<object, Map<string, any>>} */ const turns = new WeakMap(); /** @type {Map<string, any>} */ const ways = new Map();
/** @param {any[]} all the same patch at each place @param {any[]} at @param {any[]} out */
const apart = (all, at, out) => {
  const a = all[0], list = Array.isArray(a), alike = a && typeof a === 'object' && all.every(q => q && typeof q === 'object' && Array.isArray(q) === list && Object.keys(q).join() === Object.keys(a).join());
  if (alike) for (const k of Object.keys(a)) apart(all.map(q => q[k]), [...at, list ? +k : k], out); else if (all.some(q => !same(q, a))) out.push([at, all.map(q => q ?? null)]);
  return out;
};
/** what the engine is told of that knob, or null. The patch is one where nothing else has the knob: one of the twelve that the track rides would add to it @param {any} rod @param {any} op the operator that plays the rack @param {string} net its patch as it stands */
const turnOf = (rod, op, net) => {
  const { song, t, key } = rod, a = at(song, t), p = panelParams(song, t).find(q => q.key === key); if (!p || a.kind !== 'rack') return null;
  const e = song.micro[a.design], where = toNorm(p, p.value), id = [key, !!rod.ear, p.slot >= 0 ? p.value : '', net].join('|'); let had = turns.get(e); if (!had) turns.set(e, had = new Map()); if (had.has(id)) return had.get(id);
  const netAt = (/** @type {number} */ i) => {
    const g = clone(e.graph); if (g.moves) { g.moves = g.moves.filter((/** @type {any} */ m) => !(m.node === p.node && m.param === p.param)); if (!g.moves.length) delete g.moves; }
    R().param(g, root.S88Micro.NODES, { id: p.node, name: p.param, value: fromNorm(p, i / (PLACES - 1)) / p.scale }); if (g.cube) for (const c of g.cube.corners) delete c[p.node + '.' + p.param];
    const made = R().editOps(song, a, g, { gain: true, quick: true }).entry; return made ? textOf(song, playedOf((rod.ear && eared(made, song)) || made), false, op) : '';
  };
  // (another knob was turned: this one's way is as it was, if it is so at both its ends and in the middle)
  const few = [0, PLACES >> 1, PLACES - 1], mark = e.name + '|' + key + !!rod.ear, had3 = few.map(netAt), some = had3.every(Boolean) ? apart(had3.map(q => JSON.parse(q)), [], []) : [], old = ways.get(mark);
  let moves = some; if (some.length && old && same(some, old.some)) moves = old.moves;
  else if (some.length) { const nets = Array.from({ length: PLACES }, (_, i) => (few.includes(i) ? had3[few.indexOf(i)] : netAt(i))); moves = nets.every(Boolean) ? apart(nets.map(q => JSON.parse(q)), [], []) : []; ways.clear(); ways.set(mark, { some, moves }); }
  const to = moves.length && moves[0][0].length ? { net: had3[0], turn: { at: where, moves } } : null; had.clear(); had.set(id, to); return to;
};
/** @param {any} song @param {any} p a sound @param {boolean} [bare] its instrument's own effects are on the track @returns {any} the same one when the engine can play it as it is */
const netsOf = (song, p, bare = false) => {
  if (!p || !p.ops) return p; let live = 0, ops = p.ops, ear = -1;
  p.ops.forEach((/** @type {any} */ op, /** @type {number} */ k) => { if (op && op.type === 'NET') { const to = fillOf(song, op); if (to !== op) { if (ops === p.ops) ops = p.ops.slice(); ops[k] = to; } return; } const rod = rods.get(p); let e = designOf(song, op); if (!e) return; if (rod?.ear && !live) { const with_ = eared(e, song); if (with_) { e = with_; ear = k; } } const q = playedOf(e); if (q === e || (!live && (bare || !root.S88Wholes.tail(e).length))) e = q; if (!live++ && !rod && !N().has(e.graph)) return; const net = textOf(song, e, false, op); if (!net) return; if (ops === p.ops) ops = p.ops.slice(); ops[k] = { ...op, type: 'NET', live: 0, net, ...(rod?.key && turnOf(rod, op, net)) }; });
  return ops === p.ops ? p : { ...p, ops, ...(ear >= 0 ? { n9Input: [...(p.n9Input || []).filter((/** @type {any} */ q) => q[1] !== ear), [rods.get(p).room, ear, 0, 0]] } : {}) };
};
/** a rack in an insert: a USER insert whose design is a voice's (src/stellate88/NetInsert.cpp) */
const rackIn = (/** @type {any} */ song, /** @type {any} */ x) => { const e = x && x.type === 'USER' && x.prog >= 0 && (song.micro || [])[x.prog]; return e && e.tool === 'VOICE' && e.graph && e.wave ? e : null; };
const insertsOf = (/** @type {any} */ song, /** @type {any} */ x) => { if (!x || !Array.isArray(x.inserts)) return x; const inserts = over(x.inserts, q => { const e = rackIn(song, q), net = e && textOf(song, e, true); return net ? { ...q, net } : q; }); return inserts === x.inserts ? x : { ...x, inserts }; };
const over = (/** @type {any} */ list, /** @type {(x: any, i: number) => any} */ f) => { if (!Array.isArray(list)) return list; const to = list.map(f); return to.every((x, i) => x === list[i]) ? list : to; };
/** every sound of a track (its own, its pads', its layers', its other sounds') put through F, with what TWIN has in its place @param {any} x @param {(p: any, was: any) => any} f @param {any} [twin] @returns {any} */
const sounds = (x, f, twin) => {
  if (!x || typeof x !== 'object') return x; const w = twin || {}, to = /** @type {any} */ ({});
  const put = (/** @type {string} */ k, /** @type {any} */ v) => { if (x[k] !== undefined && v !== x[k]) to[k] = v; };
  put('patch', f(x.patch, w.patch)); put('kit', over(x.kit, (p, i) => f(p, (w.kit || [])[i]))); for (const k of ['layers', 'sounds']) put(k, over(x[k], (q, i) => sounds(q, f, (w[k] || [])[i])));
  return Object.keys(to).length ? { ...x, ...to } : x;
};
const asNets = (/** @type {SongData} */ song) => {
  if (!song || !N() || !Array.isArray(song.micro) || !song.micro.length || !Array.isArray(song.tracks)) return song;
  const tracks = over(song.tracks, tr => {
    const tail = tailOf(song, tr), x = insertsOf(song, sounds(tr, p => netsOf(song, p, tail.length > 0 && p === tr.patch)));
    // The instrument's effects are in series. The empty track grid has no wires between them.
    return tail.length ? { ...x, inserts: tail, joins: undefined } : x;
  }), buses = over(song.buses, x => insertsOf(song, x)), micro = over(song.micro, playedOf);
  return tracks === song.tracks && buses === song.buses && micro === song.micro ? song : { ...song, tracks, micro, ...(buses === undefined ? {} : { buses }) };
};
/** the racks as SONG has them, where GOT has the patches they were played as */
const asRacks = (/** @type {any} */ got, /** @type {any} */ song) => {
  rods = turning(song); if (!got || !got.tracks || asNets(song) === song) return got;
  const back = (/** @type {any} */ p, /** @type {any} */ was) => { const played = was && netsOf(song, was, song.tracks.some((/** @type {any} */ q) => q && q.patch === was && tailOf(song, q).length > 0)); return !p || !p.ops || played === was ? p : { ...p, ...(played.n9Input !== was.n9Input ? { n9Input: was.n9Input } : {}), ops: p.ops.map((/** @type {any} */ op, /** @type {number} */ k) => (op && op.type === 'NET' && was.ops[k] && played.ops[k] !== was.ops[k] ? was.ops[k] : op)) }; };
  const dry = (/** @type {any} */ x) => (x && Array.isArray(x.inserts) ? { ...x, inserts: over(x.inserts, q => { if (!q || !('net' in q) || !rackIn(song, q)) return q; const { net, ...rest } = q; void net; return rest; }) } : x);
  return { ...got, ...(got.micro ? { micro: song.micro } : {}), tracks: got.tracks.map((/** @type {Track} */ tr, /** @type {number} */ t) => {
    const was = song.tracks[t], x = dry(sounds(tr, back, was));
    return tailOf(song, was).length ? { ...x, inserts: was.inserts || [], joins: was.joins } : x;
  }), ...(got.groups ? { groups: got.groups.map(dry) } : {}) };
};
/** @param {any} song @returns {any} what the engine plays: the same object when it can play the song as it is */
const expand = (song, current = song === (M() || {}).song) => {
  if (song.tracks.some((/** @type {Track} */ tr) => tr.chalk?.layers?.some((/** @type {{ mute?: number | boolean }} */ l) => l.mute)))
    song = root.S88Chalk.played(song);
  rods = turning(song); const out = asNets(TR().expand(studios(song, current), current, song));
  return song.tracks.some((/** @type {any} */ t)=>t.host?.id==='tabletop') ? root.S88Tabletop?.seq?.expand(song,out) || out : out; };
const turning = (/** @type {any} */ song) => new Map((song?.tracks?.some((/** @type {any} */ x) => x?.stands >= 0) && root.S88Tabletop ? root.S88Tabletop.rods(song) : []).map((/** @type {any} */ r) => [song.tracks[r.t].patch, { song, ...r }]));
/** Which stems belong to one studio, including its private bus when there is one.
 * @param {any} song @param {number} t */
const printOutputs = (song,t) => {
  const map = new Map();
  const out = studios(song,false,map), slot = map.get(t);
  if (!slot) return { parts:[t] };
  const bus = out.tracks[t].out;
  if (bus > (song.buses || []).length) return { bus:bus-1 };
  return { parts:slot.parts.map((/** @type {any} */ p) => p.i) };
};
/** @param {any} song @returns {any} the same object when no track is a studio of several parts */
const studios = (song, current = song === (M() || {}).song, map = new Map()) => {
  if (!hosted(song)) { if (last.size && current) last = new Map(); return song; }
  const n = song.tracks.length, max = (M() && M().MAX_TRACKS) || 8, maxG = (M() && M().MAX_BUSES) || 16;
  const out = { ...song, tracks: song.tracks.slice(), scenes: (song.scenes || []).map((/** @type {any} */ s) => ({ ...s, pats: Array.from({ length: n }, (_, i) => (s.pats || [])[i] ?? -1) })) };
  const list = (/** @type {string} */ k) => { if (out[k] === song[k]) out[k] = (song[k] || []).slice(); return out[k]; };
  song.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
    const h = tr && tr.host, d = h && get(h.id); if (!d || !d.build) return;
    const room = list('buses').length < maxG, b = d.build(h.state, { song, t, bus: room, notes: h.notes, E: root.S88Edits }); if (!b) { out.tracks[t] = { ...tr }; delete out.tracks[t].host; return; } const take = b.tracks.slice(0, 1 + max - out.tracks.length);
    const idx = take.map((/** @type {any} */ _, /** @type {number} */ k) => (k ? out.tracks.length + k - 1 : t));
    // its programs and its wave sets into the song's lists, found again where they are already there
    const progs = (b.micro || []).map((/** @type {any} */ p) => { const L = list('micro'); let i = L.findIndex((/** @type {any} */ x) => x && x.name === p.name && same(x.code, p.code) && same(x.wave, p.wave)); if (i < 0) i = L.push(p) - 1; return i; });
    let rename = (/** @type {any} */ x) => x;
    for (const set of b.tables || []) { const L = list('tables'), s = { ...set, ...(set.design >= 0 ? { design: progs[set.design] } : {}) }, had = L.find((/** @type {any} */ x) => x.name === s.name); if (!had) { L.push(s); continue; } if (same(had, s)) continue;
      let q = 2; const name = () => s.name.slice(0, 21) + ' ' + q; while (L.some((/** @type {any} */ x) => x.name === name())) ++q; const nn = name(), before = rename, was = JSON.stringify(s.name), now = JSON.stringify(nn); L.push({ ...s, name: nn }); rename = x => JSON.parse(JSON.stringify(before(x)).split(was).join(now)); }
    const ins = (/** @type {any[]} */ l) => (l || []).map(x => (x && x.type === 'USER' && x.prog >= 0 ? { ...x, prog: progs[x.prog] ?? x.prog } : x)), scale = tr.level / DEFAULT_LEVEL;
    let out0 = tr.out;
    if (b.group) { if (room) { const G = list('buses'); G.push({ ...b.group, level: clamp(b.group.level * scale, 0, 100), pan: tr.pan, out: tr.out, sends: (tr.sends || []).slice(), eq: tr.eq, mute: tr.mute, inserts: ins(b.group.inserts) }); const g = G[G.length - 1]; for (const f in g) if (g[f] === undefined) delete g[f]; out0 = G.length; } }
    const own = h.notes === 'OWN' && b.own, bus = b.group && room;
    take.forEach((/** @type {any} */ p, /** @type {number} */ k) => {
      const q = rename(p), key = b.keys[k];
      const patterns = tr.patterns.map((/** @type {any} */ pat, /** @type {number} */ i) => {
        const mine = own ? own(i, k, pat) : null, notes = own ? (mine ? mine.notes : []) : key ? pat.notes.flatMap((/** @type {any} */ x) => { const m = key(x.n, x); return m == null ? [] : [typeof m === 'object' ? { ...x, ...m } : { ...x, n: m }]; }) : [];
        return { ...pat, ...(own ? { mangles: [], subs: [] } : {}), ...(mine || {}), notes, lanes: lanesFor(pat.lanes, d).concat((mine && mine.lanes) || []) };
      });
      const x = { ...q, patterns, cur: tr.cur, div: own ? 1 : tr.div, groove: own ? 0 : tr.groove, human: own ? 0 : tr.human, clock: tr.clock, snap: tr.snap, follow: own ? 'OFF' : tr.follow, solo: tr.solo, mute: tr.mute || q.mute ? 1 : 0, out: out0,
        level: bus ? q.level : clamp(q.level * scale, 0, 100), pan: bus ? q.pan : clamp(q.pan + tr.pan, -100, 100), midiCh: tr.midiCh, vid: k ? 0 : tr.vid };
      if (bus) x.sends = []; else if (!own) { x.sends = tr.sends; x.eq = tr.eq; }
      x.inserts = ins(q.inserts && q.inserts.length ? q.inserts : b.group ? [] : tr.inserts);
      if (q.patch && q.patch.n9Input) x.patch = { ...q.patch, n9Input: q.patch.n9Input.flatMap((/** @type {any[]} */ r) => (r[0] < idx.length ? [[idx[r[0]], ...r.slice(1)]] : [])) };
      // the track's own LFOs and routes, sent on to what the part has where the instrument's knobs are
      const routes = d.ownMod ? [] : ((tr.patch && tr.patch.mod) || []).filter((/** @type {any} */ r) => r && r.amt).flatMap((/** @type {any} */ r) => { if (d.route) return d.route(r, tr); const m = /^RACK (\d+)$/.exec(r.dst), s = m && d.slots[+m[1] - 1]; return s && s.dst ? [{ ...r, dst: s.dst }] : []; });
      if (routes.length && x.patch) x.patch = { ...x.patch, lfo: tr.patch.lfo, mod: (x.patch.mod || []).filter((/** @type {any} */ r) => r && r.amt).concat(routes).slice(0, 16) };
      delete x.host; for (const f in x) if (x[f] === undefined) delete x[f]; // (what the copy the bridge keeps has not either: or each edit is a whole song sent)
      if (k) { out.tracks.push(x); out.scenes.forEach((/** @type {any} */ s) => { s.pats.push(s.pats[t]); }); } else out.tracks[t] = x;
    });
    const short = b.tracks.length - take.length, note = short ? 'The song has ' + max + ' tracks at most, so ' + short + ' of its ' + b.tracks.length + ' parts ' + (short > 1 ? 'are' : 'is') + ' not heard' : b.group && !room ? 'The song\'s buses are all used, so its own bus effects are not heard' : '';
    map.set(t, { t, parts: idx.map((/** @type {number} */ i, /** @type {number} */ k) => ({ i, key: b.keys[k] })), short, note });
  });
  if (current) last = map;
  return out;
};
/** what the engine gives back (notes recorded), as the song keeps it: the parts gone, the first part's notes as they were played @param {any} got @param {any} song */
const strip = (got, song) => kept(asRacks(unstudio(TR().shrink(got, song), song), song), song);
/** what the engine is not sent, still there: each track's other kinds (ui/sound-kinds.js) */
const kept = (/** @type {any} */ got, /** @type {any} */ song) => (got && got.tracks && song && (song.tracks || []).some((/** @type {any} */ t) => t && (t.kindWas || t.preset)) ? { ...got, tracks: got.tracks.map((/** @type {any} */ x, /** @type {number} */ t) => { const { kindWas, preset } = song.tracks[t] || {}; return kindWas || preset ? { ...x, ...(kindWas ? { kindWas } : {}), ...(preset ? { preset } : {}) } : x; }) } : got);
const unstudio = (/** @type {any} */ got, /** @type {any} */ song) => {
  if (!hosted(song) || !got || !got.tracks || got.tracks.length < song.tracks.length) return got;
  const n = song.tracks.length, count = (/** @type {string} */ k) => (song[k] || []).length;
  const out = { ...got, tracks: got.tracks.slice(0, n), scenes: (got.scenes || []).map((/** @type {any} */ s) => ({ ...s, pats: (s.pats || []).slice(0, n) })) };
  for (const k of ['micro', 'tables', 'buses']) if (song[k]) out[k] = (got[k] || []).slice(0, count(k)); else delete out[k];
  out.tracks = out.tracks.map((/** @type {any} */ x, /** @type {number} */ t) => {
    if (x.roomSeq || x.roomCV) {
      x = { ...x };
      if (x.roomSeq && song.tracks[t].playsInto == null) delete x.playsInto;
      delete x.roomSeq;
      delete x.roomCV;
    }
    const was = song.tracks[t], m = last.get(t); if (!was.host) return x; if (!m) return { ...x, host: was.host }; // (one that plays its own sound for now)
    if (was.host.notes === 'OWN') return { ...was, cur: x.cur };
    const key = m.parts[0].key, back = /** @type {Map<number, number>} */ (new Map()); for (let k = 0; key && k < 128; ++k) { const y = key(k, { v: 100 }), v = y && typeof y === 'object' ? y.n : y; if (v != null && !back.has(v)) back.set(v, k); }
    return { ...was, cur: x.cur, patterns: x.patterns.map((/** @type {any} */ p, /** @type {number} */ i) => ({ ...(was.patterns[i] || p), len: p.len, notes: p.notes.flatMap((/** @type {any} */ q) => (back.has(q.n) ? [{ ...q, n: back.get(q.n) }] : [])) })) };
  });
  return out;
};
/** the engine's tracks and notes for note N played by hand on track T: [[track, note, velocity]] */
const keysOf = (/** @type {number} */ t, /** @type {number} */ n, vel = 100) => {
  const to = TR().aimed(); if (to && to.t === t) return to.i < 0 ? [] : [[to.i, n, vel]]; // (one machine of a rack's, or its own modules: rack-tracks.js)
  const m = last.get(t); if (!m) return [[t, n, vel]];
  return m.parts.flatMap((/** @type {any} */ p) => { const y = p.key && p.key(n, { v: vel }); return y == null ? [] : [typeof y === 'object' ? [p.i, y.n ?? n, y.v ?? vel] : [p.i, y, vel]]; });
};
/** the engine's track that plays part K of track T's instrument, or -1 */
const partOf = (/** @type {number} */ t, /** @type {number} */ k) => { const m = last.get(t); return m ? (m.parts[k] ? m.parts[k].i : -1) : k ? -1 : t; };
/** design PROG as an insert: its knobs where the rack's own sound has them, X, Y and Z then the twelve @param {any} song @param {number} prog */
const effectOf = (song, prog) => {
  const e = song.micro[prog], c = e.graph.cube, tr = song.tracks.find((/** @type {any} */ x, /** @type {number} */ t) => { const a = R().rackAt(song, t); return a && a.design === prog; }), op = tr && tr.patch.ops.find((/** @type {any} */ o) => designOf(song, o) === e), d = e.defaults || [];
  const at = c ? (op ? [op.pos, op.posY, op.posZ] : c.at || [0, 0, 0]).map(v => Math.round((v || 0) / 1.27)) : [d[0] ?? 0, 0, 0], twelve = Array.from({ length: SLOTS }, (_, i) => { const v = tr && tr.patch.rack && tr.patch.rack[i]; return v == null ? 50 : v; });
  for (const r of P().wants(e.graph).routes) twelve[r.slot] = 0; // (the hands: an effect has none on it)
  return M().insert({ type: 'USER', prog, p: [...at, 50, ...twelve] });
};
/** what the sixteen knobs of design E in an insert are called ('' one it does not use) @param {any} e */
const effectNames = e => {
  if (!compiler()) return Array.from({ length: SLOTS + 4 }, (_, i) => (i < 4 ? '' : 'KNOB ' + (i - 3)));
  const w = P().wants(e.graph), uses = root.S88Micro.readsShape(e.graph), out = w.cube ? ['X', 'Y', 'Z', ''] : [uses ? (e.knobs || [])[0] || 'SHAPE' : '', '', '', ''], names = /** @type {string[]} */ (Array(SLOTS).fill(''));
  const kn = new Map(R().rackOf(e.graph).modules.flatMap((/** @type {any} */ m) => m.knobs.map((/** @type {any} */ k) => [k.node + '.' + k.param, m.name + ' ' + k.name]))); for (const m of e.graph.moves || []) if (!names[m.slot]) names[m.slot] = kn.get(m.node + '.' + m.param) || 'KNOB ' + (m.slot + 1);
  for (const s of e.graph.instrument?.slots || []) names[s.slot] = s.name;
  return out.concat(names);
};
const noteOf = (/** @type {number} */ t) => (last.get(t) || {}).note || '';

// ======================================================================= presets, as SPL
/** track T's instrument as a script anyone can read: use "instrument", its kind, its name, all it is @param {any} song @param {number} t */
const dataOf = (song, t) => { // (PLAYS: how its keys are played, for a rack that says)
  const a = at(song, t); if (!a) return ''; const tr = song.tracks[t]; let data;
  if (a.kind === 'studio') data = { id: a.id, v: a.host.v, name: a.name, notes: a.host.notes, state: a.host.state };
  else if (a.kind === 'drums') data = { id: 'drums', v: 1, name: tr.name, kit: tr.kit };
  else {
    const e = song.micro[a.design], { ops, mod, rack, rackCube } = tr.patch;
    const op = ops[a.op];
    const layers = ops.flatMap((/** @type {any} */ voice, /** @type {number} */ k) => {
      if (k === a.op || !voice || voice.type === 'OFF') return [];
      const entry = designOf(song, voice);
      if (!entry) return [{ k, voice }];
      const { table, ...settings } = voice;
      return [{ k, voice: settings, name: entry.name, graph: entry.graph }];
    });
    data = { id: 'rack', v: 1, name: a.name, ...(e.about ? { about: e.about } : {}),
      graph: e.graph, env: op.env, rack: rack || [],
      ...(layers.length || a.op ? { layers, primary: a.op, algo: tr.patch.algo } : {}),
      ...(rackCube ? { cube: [op.pos, op.posY || 0, op.posZ || 0] } : {}),
      mod: (mod || []).filter((/** @type {any} */ r) => r && r.amt),
      inserts: (tr.inserts || []).filter((/** @type {any} */ x) =>
        x && x.type !== 'OFF' && x.type !== 'USER'),
      level: tr.patch.level, gain: tr.patch.gain };
    // USER effects stay in the song. Keep the routing between the cells that travel with the script.
    if (tr.joins && data.inserts.length) Object.assign(data, { joins: M().gridOf(tr, data.inserts).joins });
    if (PLAYS.some(k => tr.patch[k])) {
      data.plays = Object.fromEntries(PLAYS.map(k => [k, tr.patch[k] || 0]));
      data.plays.mode = tr.mode === 1 ? 1 : 0;
    }
  }
  return data;
};
/** @param {any} song @param {number} t */
const write = (song, t) => {
  const data = dataOf(atRest(song), t);
  return data ? script(data) : '';
};
const script = (/** @type {any} */ data) => {
  if (data.graph?.instrument) {
    const { moves, instrument, ...patch } = data.graph;
    data.graph = { instrument, moves, ...patch };
  }
  for (const k of Object.keys(data)) if (data[k] === undefined) delete data[k];
  return '# ' + data.name + ', an instrument for a track of STELLATE: run it with a track shown, or open it from the sound picker\nlet instrument = ' + root.S88SongSpl.value(data, 17) + '\n';
};
/** a preset's script, read: { data } or { error } @param {string} src */
const read = async src => {
  const s = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await root.S88Spl.run(src, { song: () => ({}), here: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '', lib: () => null }, s);
  if (!r.ok) return { error: 'Line ' + r.line + ': ' + r.error }; const d = s.vars.get('instrument');
  if (!d || !known(d.id)) return { error: 'There is no instrument in this script' };
  const error = checkFace(d.graph, d.name);
  return error ? { error } : { data: clone(d) };
};
/** @param {any} x */
const validName = (x, n = 24) => typeof x === 'string' && !!x && x === x.trim() &&
  x.length <= n && !/[\x00-\x1f\x7f\u2028\u2029]/.test(x);

/** Both Make and SPL arrive here in engine units. @param {any} g @param {string} name */
function checkFace(g, name) {
  if (!g?.instrument) return '';
  if (!Array.isArray(g.nodes) || !g.nodes.some((/** @type {any} */ n) => n?.mod)) {
    return msg('rack-make-no-rack');
  }
  const { slots, family, next } = g.instrument;
  if (!validName(name) || !validName(family)) return msg('rack-make-bad-name');
  const badSlot = msg('rack-make-bad-slot'), bad = msg('rack-make-bad-target');
  if (!Array.isArray(slots) || !slots.length || slots.length > 8) return badSlot;
  if (next != null && (!Number.isSafeInteger(next) || next < 1)) return badSlot;
  if (!Array.isArray(g.moves) || !Array.isArray(g.wires) ||
      g.nodes.some((/** @type {any} */ n) => !n?.id || !root.S88Micro.NODES[n.type]) ||
      g.wires.some((/** @type {any} */ w) => !w?.from || !w.to)) return bad;
  const names = new Set(), used = new Set(), ids = new Set();
  for (const s of slots) {
    if (!validName(s?.name, 8) || /[.>/"\\]/.test(s.name) ||
        names.has(s.name.toLowerCase()) || used.has(s.slot) ||
        typeof s.id !== 'string' || !/^k\/[1-9]\d{0,9}$/.test(s.id) ||
        ids.has(s.id)) return badSlot;
    if (s.start != null && !(Number.isFinite(s.start) && s.start >= 0 && s.start <= 100)) {
      return badSlot;
    }
    if (!g.moves.some((/** @type {any} */ m) => m?.slot === s.slot)) return bad;
    used.add(s.slot);
    ids.add(s.id);
    names.add(s.name.toLowerCase());
  }
  const keys = new Set(), list = controls(g);
  for (const m of g.moves) {
    if (!m || !Number.isInteger(m.slot) || m.slot < 0 || m.slot >= SLOTS ||
        !Number.isFinite(m.lo) || !Number.isFinite(m.hi) || m.lo === m.hi ||
        ![0, 1].includes(m.curve ?? 0)) return bad;
    const p = list.find(p => p.node === m.node && p.param === m.param);
    if (!p || p.why || keys.has(p.key)) return bad;
    if ([m.lo, m.hi].some(v => v < p.min / p.scale || v > p.max / p.scale)) return bad;
    keys.add(p.key);
  }
  return P().wants(g).short ? msg('rack-make-routes') : '';
}
/** what puts a preset's data on track T: { ops } or { error } @param {any} song @param {number} t @param {any} d */
const presetOps = (song, t, d) => {
  if (d.id === 'drums') { const tr = song.tracks[t]; if (!Array.isArray(d.kit)) return { error: 'It has no kit', ops: [] }; return { ops: [O().replaceSound(['tracks', t, 'kit'], clone(d.kit).map(M().patch))].concat(tr.mode === 3 ? [] : [O().set(['tracks', t, 'mode'], 3)], tr.host ? [O().set(['tracks', t, 'host'], null)] : []) }; }
  if (d.id !== 'rack') { const ops = mountOps(song, t, d.id, d); return ops.length ? { ops } : { error: 'It cannot go on this track', ops }; }
  if (!d.graph || !Array.isArray(d.graph.nodes) || !Array.isArray(d.graph.wires)) {
    return { error: msg('rack-make-no-rack'), ops: [] };
  }
  const error = checkFace(d.graph, d.name);
  if (error) return { error, ops: [] };
  if (!d.graph.instrument && d.name != null && !validName(d.name)) {
    return { error: msg('rack-make-bad-name'), ops: [] };
  }
  const e = R().entry(d.graph, d.name, d.about);
  if (e.error || !e.wave) return { error: e.error || 'It does not compile', ops: [] };
  // A saved rack preset carries only its own effects. A whole instrument
  // script can also specify a grid, including the wiring between its cells.
  const tr = song.tracks[t];
  // A script may describe a different track's whole strip. If applying
  // that strip would replace personal effects, take just the rack as
  // instrument.load does. A script of this same strip keeps its joins.
  const personal = (/** @type {Insert} */ q) => q && q.type !== 'OFF' && !brought(q);
  const kept = (tr.inserts || []).filter(personal);
  const effects = Array.isArray(d.inserts) && d.inserts.length &&
    (kept.length && !O().equal(kept, d.inserts.filter(personal)) || !d.joins && d.inserts.every(brought))
    ? clone(d.inserts.filter(brought)) : undefined;
  const x = { t, graph: d.graph, name: e.name, entry: e, op: { live: 1, ...d.env }, patch: {}, inserts: [], len: 16, notes: [] }, ops = R().mountOps(song, t, x, { effects });
  if (!ops.length) return { error: 'The song holds 64 designs, and has them all', ops };
  const patch = ops.find((/** @type {any} */ o) => o.path[2] === 'patch');
  const p = patch.value;
  if (d.graph.instrument) p.name = e.name;
  if (d.rack?.length) p.rack = clone(d.rack);
  if (d.cube) {
    p.rackCube = 1;
    [p.ops[0].pos, p.ops[0].posY, p.ops[0].posZ] = d.cube;
  }
  if (d.mod?.length) p.mod = clone(d.mod);
  if (d.level != null) p.level = d.level;
  if (d.gain != null) p.gain = d.gain;
  if (d.layers) {
    const primary = d.primary ?? 0, bad = { error: msg('rack-make-no-rack'), ops: [] };
    if (!Array.isArray(d.layers) || !Number.isInteger(primary) || !p.ops[primary]) return bad;
    if (primary) [p.ops[0], p.ops[primary]] = [p.ops[primary], p.ops[0]];
    if (d.algo != null) p.algo = d.algo;
    const used = new Set([primary]);
    for (const layer of d.layers) {
      if (!layer?.voice || !Number.isInteger(layer.k) || !p.ops[layer.k] ||
          used.has(layer.k)) return bad;
      const { k, graph, name } = layer;
      used.add(k);
      p.ops[k] = clone(layer.voice);
      if (!graph) continue;
      const why = checkFace(graph, name);
      if (why) return { error: why, ops: [] };
      const entry = R().entry(graph, name);
      if (entry.error || !entry.wave) return { error: entry.error, ops: [] };
      const table = R().install(O().applyAll(song, ops), entry, ops);
      if (!table) return bad;
      p.ops[k].table = table;
    }
  }
  if (d.graph.instrument && song.tracks[t].host?.id === 'rack') {
    const clear = ops.findIndex((/** @type {any} */ o) => o.path[2] === 'host');
    if (clear >= 0) ops.splice(clear, 1);
  }
  if (d.plays) {
    for (const k of PLAYS) p[k] = +d.plays[k] || 0;
    const m = d.plays.mode ? 1 : 0;
    const had = ops.findIndex((/** @type {any} */ o) => o.path[2] === 'mode');
    if (had >= 0) ops.splice(had, 1);
    if (song.tracks[t].mode !== m) ops.push(O().set(['tracks', t, 'mode'], m));
  }
  if (!effects && d.inserts && d.inserts.length) {
    const next = clone(d.inserts);
    if (next.length <= 15) {
      const grid = d.joins ? { inserts: next, joins: clone(d.joins) } : M().gridOf(song.tracks[t], next);
      ops.push(O().set(['tracks', t, 'inserts'], grid.inserts), O().set(['tracks', t, 'joins'], grid.joins));
    }
    else ops.push(O().set(['tracks', t, 'inserts'], next));
  }
  return { ops };
};

define({ id: 'rack', title: 'RACK', about: 'A modular rack as the track\'s voice.', face: 'rack', in: { notes: true, audio: false } });
define({ id: 'drums', title: 'DRUM MACHINE', about: 'A drum machine: a kit on a DRUMS track, and its steps.', face: 'drums', in: { notes: true, audio: false } });
// ======================================================================= the instruments kept by name, in this browser, each its own script
let memory = '[]';
const fold = (/** @type {string} */ name) => name.trim().toLowerCase();
const keptItem = (/** @type {string} */ name) => saved().find(p => fold(p.name) === fold(name));
/** @param {string} name @param {any} item */
function replace(name, item) {
  if (!validName(name)) return msg('rack-make-bad-name');
  const list = saved().filter(p => fold(p.name) !== fold(name));
  if (item) list.push(item);
  const error = store(list);
  if (!error) root.dispatchEvent?.(new CustomEvent('s88instruments'));
  return error;
}
const KEPT = 's88.instruments';
/** @type {{ name: string, id: string, src: string }[] | undefined} */
let savedList;
const invalidateSaved = () => { savedList = undefined; };
root.addEventListener?.('s88instruments', invalidateSaved);
root.addEventListener?.('storage', (/** @type {StorageEvent} */ e) => { if (!e.key || e.key === KEPT) invalidateSaved(); });
const saved = () => {
  if (!savedList) {
    try { savedList = JSON.parse(root.localStorage?.getItem(KEPT) ?? memory); }
    catch { return []; }
  }
  return savedList || [];
};
/** track T's instrument kept as NAME; what went wrong, or '' @param {any} song @param {number} t @param {string} name */
function save(song, t, name) {
  const { item, error } = itemOf(song, t, name);
  return item ? replace(name, item) : error;
}
/** track T's instrument as it is kept: { item: { name, id, src, family?, ...MORE } } or { error }. CHANGE: what is done to its data first
 * @param {any} song @param {number} t @param {string} name @param {any} [more] @param {(data: any) => void} [change] */
function itemOf(song, t, name, more, change) {
  const a = at(song, t);
  if (!name || !a) return { error: 'No instrument to save' };
  const data = dataOf(atRest(song), t);
  data.name = name;
  change?.(data);
  const family = data.graph?.instrument?.family;
  if (family) {
    const error = checkFace(data.graph, name);
    if (error) return { error };
    if (root.S88Library?.find(name)) return { error: msg('rack-make-reserved') };
  } else if (!validName(name)) return { error: msg('rack-make-bad-name') };
  return { item: { name, id: a.id, ...(family ? { family } : {}), ...more, src: script(data) }, error: '' };
}
/** a studio's state kept as NAME, on no track */
const saveState = (/** @type {string} */ name, /** @type {string} */ id, /** @type {any} */ state) => keepOne(name, id, script({ id, v: get(id).v, name, state }));
const forget = (/** @type {string} */ name) => store(saved().filter(p => fold(p.name) !== fold(name)));
/** @param {string} name @param {string} id @param {string} src */
const keepOne = (name, id, src) => replace(name, { name, id, src });
function store(/** @type {any[]} */ list) {
  try {
    if (!root.localStorage && !root.document?.head) memory = JSON.stringify(list);
    else root.localStorage.setItem(KEPT, JSON.stringify(list));
    invalidateSaved();
    return '';
  } catch (e) { return msg('rack-make-full'); }
}

root.S88Hosts = {
  knob, nativeFace, checkFace, kept: keptItem, replace, face, main, panelParams, draft, make, target,
  saved, save, itemOf, dataOf, script, brought, saveState, forget, SLOTS,
  rackIn, effectOf, effectNames, define, defs: () => { later?.brings('hosts'); return [...defs.values()]; }, known, get, at, mountOps,
  takeOffOps, stateOps, soundOps, params, assignOps, slotFor, releaseOps, setOps, fromNorm,
  LANE_STEP, toNorm, automation, slotNames, hosted, expand, printOutputs, strip, keysOf, partOf, noteOf, write, read,
  presetOps
};
if (root.S88) root.S88.hosts = root.S88Hosts; // (the bridge sends the engine what expand() makes of a song)
})();
