// STELLATE 88 core: THE INSTRUMENT HOST (docs/STUDIO-INSTRUMENTS.md), with no screen in it. A track's instrument may be a
// rack or a whole studio, as a plug-in is in another DAW. Each says what it is once, with define(): its state, whether
// notes and sound go in, its knobs with their units and reach, its page, its cost. Then the song holds it like any sound:
//   a rack      IS the track's voice: its patch is in song.micro and the engine plays it LIVE. A rack with models among
//               its modules, or a second rack in one sound, is given to the engine as a patch of operators (S88RackNet.netOf)
//   a drum machine  is a DRUMS track's kit of the machine's circuits (drum-machines.js)
//   a studio    of several parts (the Drone Lab's four voices, STELLATE 85's three) is kept whole at track.host
//               { id, v, name, notes: KEYS | OWN, state }. The song has one track; expand() gives the engine the parts it
//               stands for, and strip() takes them away from what the engine gives back
// Twelve of an instrument's knobs can be moved while it sounds: RACK 1 to 12 (model.js's DESTS), which lanes, LFOs, the
// mod matrix and MIDI knobs reach. A rack's are chosen (assign); a studio's are its own list (slots).
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const g_ = (/** @type {object} */ o, /** @type {string} */ k) => Reflect.get(Object(o), k), s_ = Reflect.set, d_ = Reflect.deleteProperty;
/** @template {object} T @param {T} o @returns {T} */
const tidy = o => { for (const k of Object.keys(o)) if (g_(o, k) === undefined) d_(o, k); return o; };
const M = () => root.S88, O = () => root.S88Ops;
/** @returns {S88RacksTypedApi} */ const R = () => g_(root, 'S88Racks');
/** @returns {S88RackPassesTypedApi} */ const P = () => g_(root, 'S88RackPasses');
/** @returns {S88RackNetTypedApi} */ const N = () => g_(root, 'S88RackNet');
/** @returns {DrumMachinesApi} */ const D = () => g_(root, 'S88DrumMachines');
/** @returns {S88RackTracksTypedApi} */ const TR = () => g_(root, 'S88RackTracks');
// A song without designs cannot lend tracks. Once loaded, keep sending even empty
// songs through expand so it can forget the previous song's borrowed tracks.
/** @param {SongData} [song] */
const rackTracks = song => song?.micro?.length || !later || later.ran('os/core/rack-tracks.js') ? TR() : null;
/** @returns {S88WholesTypedApi} */ const W = () => g_(root, 'S88Wholes');
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** @template T @param {T} x @returns {T} */
const clone = x => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const SLOTS = 12, PLAYS = ['glide', 'glideMode', 'keep', 'priority', 'again', 'voices'];
/** @returns {{ error: string, ops: Op[] }} */
const noRack = () => ({ error: msg('rack-make-no-rack'), ops: [] });

/** @typedef {{ of(tr: Track): { name: string } | null, params(tr: Track): HostKnob[], ops(song: SongData, t: number, key: string, v: number): { ops: Op[], error?: string } }} DrumMachinesApi */
/** @typedef {NonNullable<SongData['tables']>[number]} WaveSet */
/** @typedef {NonNullable<Song['automation']>[number]} AutoLaneDef */
/** @typedef {{ key: string, name: string, label: string, unit: string, min: number, max: number, def?: number, rate: string, value: number, slot: number, why?: string, main?: boolean, module?: string, node?: string, param?: string, scale?: number, step?: number, curve?: string, kind?: string, names?: string[], pad?: number }} HostKnob */
/** @typedef {HostKnob & { module: string, node: string, param: string, scale: number }} RackParam */
/** @typedef {{ name: string, dst?: string }} HostSlotDef */
/** @typedef {{ tracks: Track[], keys: (((n: number, o?: { v?: number }) => number | { n?: number, v?: number } | null | undefined) | null | undefined)[], micro?: MicroProg[], tables?: WaveSet[], group?: Bus, own?: (i: number, k: number, pat: Pattern) => { notes: Note[], lanes?: Lane[] } | null }} HostBuilt */
/** @typedef {{ id: string, title: string, about?: string, v: number, face?: string, in: { notes: boolean, audio: boolean }, parts: number, latency: number, slots: HostSlotDef[], notes?: string, ownMod?: boolean, fresh?(): unknown, mounts?(state: unknown, tr: Track, t: number): { state: unknown, ops: Op[] }, build?(state: unknown, ctx: { song: SongData, t: number, bus: boolean, notes?: string | undefined, E: S88EditsApi }): HostBuilt | null, params?(state: unknown, song?: SongData): HostKnob[], set?(state: unknown, key: string, v: number): void, setOps?(song: SongData, t: number, key: string, v: number): { ops: Op[], error?: string }, route?(r: Route, tr: Track): Route[], presets(): unknown[] }} HostDef */
/** @typedef {{ kind: 'studio', id: string, def: HostDef, name: string, host: NonNullable<Track['host']> } | { kind: 'drums', id: 'drums', def: HostDef | null, name: string, machine: object, host: Track['host'] | null, design?: number, op?: number, table?: number } | { kind: 'rack', id: 'rack', def: HostDef | null, name: string, host: Track['host'] | null, design: number, op: number, table: number }} HostAt */
/** @typedef {{ id: string, v?: number | undefined, name: string, about?: string | undefined, notes?: string | undefined, state?: unknown, kit?: Patch[] | null | undefined, graph?: MicroGraph | undefined, env?: Env | undefined, rack?: number[] | undefined, layers?: { k: number, voice: Operator, name?: string | undefined, graph?: MicroGraph | undefined }[] | undefined, primary?: number | undefined, algo?: number | undefined, cube?: [number, number, number] | undefined, mod?: Route[] | undefined, inserts?: Insert[] | undefined, joins?: unknown, level?: number | undefined, gain?: number | undefined, plays?: Record<string, number> | undefined }} HostPresetData */
/** @typedef {{ name: string, id: string, src: string, family?: string }} KeptInstrument */
/** @typedef {{ t: number, key?: string, ear?: boolean, room?: number }} RodSpec */
/** @typedef {RodSpec & { song: SongData }} RodEntry */
/** @typedef {{ t: number, parts: { i: number, key: HostBuilt['keys'][number] }[], short: number, note: string }} StudioMapEntry */
/** @typedef {{ name: string, id?: string, slot?: number, targets: { key: string, from?: number, to?: number }[] }} MakeSlot */
/** @typedef {{ mode?: number, patch?: Partial<Patch>, kit?: object[], clips?: AudioClip[], comps?: AudioComp[], host?: Track['host'], extPlugins?: ExtPlugin[], built?: RackBuilt | object, notes?: boolean, rack?: { op: number, graph: MicroGraph, name?: string, about?: string, id?: string }, vec?: [number, number, number, number], brought?: Insert[] }} SoundSpec */

/** @type {Map<string, HostDef>} */ const defs = new Map();
/** an instrument declared @param {Partial<HostDef> & { id: string, title: string }} d @returns {HostDef} */
const define = d => { /** @type {HostDef} */ const full = Object.assign({ v: 1, latency: 0, in: { notes: true, audio: false }, parts: 0, slots: [], presets: () => [] }, d); defs.set(d.id, full); return full; };
// (an instrument whose file waits is known by its id, and its file run when it is asked for: ui/later.js)
/** @type {S88LaterApi | undefined} */
const later = g_(root, 'S88Later');
const known = (/** @type {string} */ id) => defs.has(id) || !!later?.knows('hosts', id);
const get = (/** @type {string} */ id) => { if (!defs.has(id)) later?.bring('hosts', id); return defs.get(id) || null; };

/** the instrument track T has: { kind: 'rack' | 'studio', id, def, name, design, table, host }, or null @param {SongData} song @param {number} t @returns {HostAt | null} */
const at = (song, t) => {
  const tr = song && song.tracks && song.tracks[t]; if (!tr) return null;
  const h = tr.host; if (h && h.id !== 'rack' && known(h.id)) { const def = get(h.id); return def ? { kind: 'studio', id: h.id, def, name: h.name || def.title, host: h } : null; }
  const dm = D() && D().of(tr); if (dm) { const ka = rackTracks(song)?.holder(song, t) ? TR().kept(song, t).at : null; return { kind: 'drums', id: 'drums', def: get('drums'), name: dm.name, machine: dm, host: h || null, ...(ka || {}) }; } // (DESIGN: the rack round it)
  const k = R() && R().rackAt(song, t); if (!k) return null;
  const e = song.micro?.[k.design]; if (!e) return null;
  return { kind: 'rack', id: 'rack', def: get('rack'), name: e.name, host: h || null, ...k };
};

// ======================================================================= putting one on a track, and changing it
/** a studio put on track T: one undo step's ops @param {Song} song @param {number} t @param {string} id @param {{ state?: unknown, name?: string | undefined, notes?: string | undefined }} [o] @returns {Op[]} */
const mountOps = (song, t, id, o = {}) => {
  const d = get(id), tr = song.tracks[t]; if (!d || !tr || !d.build) return [];
  // (one that keeps some of itself in the track's own pattern says what is written there, and what it is itself on that track)
  const state = clone(o.state || d.fresh?.()), on = d.mounts ? d.mounts(state, tr, t) : { state, ops: [] };
  const host = { id, v: d.v, name: String(o.name || d.title).slice(0, 24), notes: o.notes || d.notes || 'KEYS', state: on.state };
  const ops = [O().set(['tracks', t, 'host'], host), ...on.ops];
  if (tr.mode !== 0 && tr.mode !== 1) ops.push(O().set(['tracks', t, 'mode'], 0));
  return ops;
};
const takeOffOps = (/** @type {Song} */ song, /** @type {number} */ t) => (song.tracks[t]?.host ? [O().set(['tracks', t, 'host'], null)] : []);
const stateOps = (/** @type {SongData} */ _song, /** @type {number} */ t, /** @type {unknown} */ state) => [O().set(['tracks', t, 'host', 'state'], clone(state))];

// ======================================================================= a whole sound on a track
// (the room and the repeats a cabinet brings: they go with it, as in os/core/racks.js mountOps)
const brought = (/** @type {Insert | null | undefined} */ q) => !!q && g_(q, 'rack') === 1;
/** @param {Track} tr @param {Pick<Track,'clips'|'comps'>} w */
const overwritesRecording = (tr,w) => !!w.clips && (
  tr.clips?.some((clip,i) => !O().equal(clip,w.clips?.[i])) ||
  w.comps?.length && tr.comps?.some((comp,i) => !O().equal(comp,w.comps?.[i])));
/** the ops that give track T a sound W. None when the song has no room for it @param {Song} song @param {number} t @param {SoundSpec} w @returns {Op[]} */
const soundOps = (song, t, w) => {
  const tr = song.tracks[t];
  if (!tr || overwritesRecording(tr,w)) return [];
  /** @type {Op[]} */
  const ops=[];
  /** @param {string} k @param {unknown} v */
  const set=(k,v)=>{
    if (!same(g_(tr,k),v)) ops.push((k==='patch'||k==='kit'?O().replaceSound:O().set)(['tracks',t,k],v));
  };
  const setting = w.patch?.instrument;
  if (setting && M().soundIssue(w)) return [];
  if (setting && !Object.hasOwn(M().INSTRUMENTS,setting.id)) {
    const K = window.S88InstrumentKit, entry = K.instrumentRegistry[setting.id];
    if (!entry || entry.family !== setting.family || !w.patch || 'ops' in w.patch || 'algo' in w.patch) return [];
    if (entry.seed) {
      const native = K.projectFamilyControls({ ...setting, family: entry.family }, entry.bindings);
      if (entry.built) {
        const mounted = soundOps(song,t,{built:{...entry.built,graph:entry.built.entry.graph}});
        const pOp = mounted.find(o => o.path[0] === 'tracks' && o.path[2] === 'patch');
        const patch = pOp && 'value' in pOp ? pOp.value : null;
        if (!patch) return [];
        for (const binding of entry.bindings) {
          const {path,value} = K.controlEdit(binding, setting.controls[binding.key] ?? 0);
          const key = path.pop(), holder = O().get(patch,path);
          if (key !== undefined && holder && typeof holder === 'object') s_(holder,key,value);
        }
        return mounted;
      }
      if (entry.family === 'drums') {
        const kit = Array.from({length:8}, (_,i) => ({...native, note:36+i, name:'DRUM '+(i+1),
          ops:[{...native.ops?.[0],wave:i}]}));
        return soundOps(song,t,{kit}).concat(O().replaceSound(['tracks',t,'patch'],null));
      }
      return soundOps(song,t,{patch:M().patch(native)});
    }
  }
  if (w.built) { const put = R().mountOps(song, t, w.built, { notes: !!w.notes }); return put.length ? soundOps(song, t, {}).filter(o => !put.some(p => same(p.path, o.path))).concat(put) : []; }
  const on = at(song, t), was = tr.inserts || [];
  const setGrid = (/** @type {Insert[]} */ next) => {
    if (next.length <= 15) { const grid = M().gridOf(tr, next); set('inserts', grid.inserts); set('joins', grid.joins); }
    else set('inserts', next);
  };
  if (w.brought?.length) setGrid(R().rackInserts(tr, w.brought));
  else if ((w.patch || w.kit || w.clips) && on?.kind === 'rack' && was.some(brought)) setGrid(was.filter(q => !brought(q)));
  if (w.clips) { set('mode', 4); set('clips', w.clips); if (w.comps && w.comps.length) set('comps', w.comps); return ops; }
  // Audio belongs to the track across mode changes. Loading a voice leaves it intact.
  if (w.kit) { set('mode', 3); set('kit', w.kit.map(p => M().patch(clone(p)))); if (tr.host) set('host', null); return ops; }
  let patch = w.patch && M().patch(clone(w.patch)); // (whole, as a song read from a file has it)
  if (w.rack && patch) {
    const { op, ...design } = w.rack, pop = patch.ops?.[op], set1 = (song.tables || []).find(x => x.name === pop?.table), e = set1 && set1.design != null && set1.design >= 0 && (song.micro || [])[set1.design];
    if (!e || !same(e.graph, w.rack.graph)) { // (its design has gone from the song: built again, under the name it is given now)
      const r = presetOps(song, t, { id: 'rack', name: design.name || '', ...design }), put = r.ops.find(o => o.path && o.path[2] === 'patch'); if (!put || !('value' in put)) return [];
      ops.push(...r.ops.filter(o => o !== put && !(o.path[0] === 'tracks' && o.path[2] !== 'patch'))); patch = clone(patch); const po = patch.ops?.[op], p0 = put.value?.ops?.[0]; if (po && p0) po.table = p0.table;
    }
  }
  set('mode', w.mode ?? (tr.mode === 1 || tr.mode === 2 ? tr.mode : 0)); if (patch || !tr.patch) set('patch', patch || M().patch({}));
  if (w.host || tr.host) set('host', w.host || null);
  if (Array.isArray(w.extPlugins)) set('extPlugins', clone(w.extPlugins));
  else if (Array.isArray(tr.extPlugins) && tr.extPlugins.some(p => p && p.isInstrument)) set('extPlugins', tr.extPlugins.filter(p => !p || !p.isInstrument));
  return ops;
};

// ======================================================================= its knobs
/** every knob of track T's instrument @param {SongData} song @param {number} t @returns {HostKnob[]} */
const panelParams = (song, t) => {
  const a = at(song, t); if (!a) return [];
  const tr = song.tracks[t]; if (!tr) return [];
  if (a.kind === 'studio') return (a.def.params?.(a.host.state, song) || []).map(p => Object.assign({ rate: 'control', slot: -1, unit: '' }, p));
  if (a.kind === 'drums') { const g = a.design != null ? song.micro?.[a.design]?.graph : null; return D().params(tr).concat(g ? controls(g, rackList(tr)) : []); }
  const g = song.micro?.[a.design]?.graph;
  return g ? controls(g, rackList(tr)) : [];
};
/** @param {MicroGraph} g @param {number[]} [rack] @returns {RackParam[]} */
function controls(g, rack = []) {
  const by = new Map(g.nodes.map(n => [n.id, n]));
  /** @type {RackParam[]} */
  const out = [];
  // (a drawn synth's settings go by the names on its panel, and need not say whose they are when it is all there is)
  const wholes = W()?.list(g) || [], Lab = root.S88SynthbookLab;
  /** @type {Map<string, Map<string, string>>} */
  const drawn = new Map();
  for (const x of wholes) { const pg = Lab && x.whole.page ? Lab.pageOf(x.whole.page) : null; if (pg) drawn.set(x.name, Lab.namesOf(pg)); }
  const called = (/** @type {RackModuleExt} */ m, /** @type {RackKnobExt} */ k) => { const n = drawn.get(m.name)?.get(String(k.node).replace(/^.*>/, '') + '/' + k.param) || k.name; return { name: wholes.length === 1 && wholes[0]?.name === m.name ? n : m.name + ' ' + n, label: n }; };
  for (const m of R().rackOf(g).modules) for (const k of m.knobs) {
    const type = k.type || by.get(k.node)?.type || '';
    const d = R().dial(k.own ? { ...k, name: k.own } : k, type, k.part || m.name); // (a whole instrument's: as it is on the part it is on)
    d.min = Math.max(d.min, k.min * d.scale);
    d.max = Math.min(d.max, k.max * d.scale);
    const v = g.moves?.find(q => q?.node === k.node && q.param === k.param);
    const can = P().movable(g, k.node, k.param);
    // The rack engine interpolates a move continuously, including LFO and MIDI input.
    const discrete = d.kind === 'choice' || d.kind === 'switch' || d.names?.length;
    const now = v ? P().denorm(v, rack[v.slot] ?? 50) : k.value;
    out.push({ ...d, key: k.node + '.' + k.param, ...called(m, k),
      module: m.name, def: k.value * d.scale, value: now * d.scale,
      rate: 'control', slot: v ? v.slot : -1, node: k.node, param: k.param,
      why: discrete ? msg('rack-make-discrete') : can.ok ? '' : can.why || '' });
  }
  return out;
}
const rackList = (/** @type {Track | undefined} */ tr) => Array.from({ length: SLOTS }, (_, i) => { const v = tr?.patch?.rack?.[i]; return v == null ? 50 : v; });
// The named face is a view of the live slots. Each move already carries both endpoints
// in engine units. Keep the panel's keys available for scripts and the plug-in baker.
const msg = (/** @type {string} */ k) => (root.S88L10n ? root.S88L10n.t(k) : k);
const atRest = (/** @type {Song} */ song) => {
  /** @type {(() => Song | null) | undefined} */
  const sar = root.S88App ? g_(root.S88App, 'songAtRest') : undefined;
  return song === M()?.song && sar ? sar() ?? song : song;
};
/** @param {SongData} song @param {number} t @returns {RackInstrumentFace | null} */
const face = (song, t) => {
  const a = at(song, t);
  return a?.kind === 'rack' ? song.micro?.[a.design]?.graph?.instrument || null : null;
};
/** @param {SongData} song @param {number} t @returns {HostKnob[]} */
const main = (song, t) => {
  const f = face(song, t);
  if (!Array.isArray(f?.slots)) return [];
  const rack = rackList(song.tracks[t]);
  return f.slots.map(({ id, name, slot, start }) => ({
    key: id, name, label: name, slot, main: true, rate: 'control',
    min: 0, max: 100, step: .1, unit: '%', def: start ?? (rack[slot] ?? 50), value: rack[slot] ?? 50
  }));
};
const params = (/** @type {SongData} */ s, /** @type {number} */ t) =>
  main(s, t).concat(panelParams(s, t), roomParams(s, t));
/** @param {SongData} s @param {number} t @returns {HostKnob[]} */
const roomParams = (s, t) => {
  const slot = s.tracks[t]?.stands;
  return slot != null && slot >= 0 && s.tracks[t]?.host?.id !== 'builder' ? get('stand')?.params?.({ slot, patch: true }, s) || [] : [];
};

// Resolve a typed name at the command boundary. Stored bindings use only the id.
const knob = (/** @type {SongData} */ song, /** @type {number} */ t, /** @type {string} */ key) =>
  params(song, t).find(p => p.key === key || (p.main && p.name === key));

/** The first machine in track T's rack that has a face of its own @param {Song} song @param {number} t */
const nativeFace = (song, t) => {
  const a = at(song, t), faces = root.S88Micro?.NATIVE_FACES;
  if (a?.kind !== 'rack' || !faces) return null;
  const n = song.micro?.[a.design]?.graph?.nodes.find(q => q.type === 'MODEL' && Object.hasOwn(faces, q.unit || ''));
  const faceDef = n && n.unit ? faces[n.unit] : null;
  if (!n || !faceDef) return null;
  const list = panelParams(song, t).filter(p => p.module === n.mod);
  const place = (/** @type {HostKnob} */ q) => (isLog(q) ? Math.log(q.value / q.min) / Math.log(q.max / q.min) : (q.value - q.min) / (q.max - q.min));
  // (a program keeps ten letters of a knob's name)
  /** @type {HostKnob[]} */
  const knobs = [];
  for (const id of faceDef.knobs) {
    const hit = list.find(p => {
      const name = (p.node || '').split('.i_').pop()?.toUpperCase() || '';
      return name === id || id.length === 10 && name.startsWith(id);
    });
    if (!hit) return null;
    knobs.push(hit);
  }
  return { type: n.unit, knobs, p: knobs.map(p => Math.round(place(p) * 1000) / 10) };
};

/** A range as printed on the panel. @param {HostKnob} p @param {RackMove} [move] */
const target = (p, move) => {
  const round = (/** @type {number} */ n) => +n.toPrecision(10);
  return { key: p.key, from: move ? round(move.lo * Number(p.scale)) : p.min,
    to: move ? round(move.hi * Number(p.scale)) : p.max };
};
const priorities = [/CUTOFF|FREQ.*CUT/, /RESO|^RES$|EMPHASIS/, /ENV|CONTOUR/,
  /DECAY|FALL/, /SPREAD|DETUNE|FINE|TUNE/, /MIX|BLEND|BALANCE|LEVEL [12]/,
  /DRIVE|FOLD|EDGE|SATUR/, /ATTACK|RISE/, /RELEASE/, /WIDTH|WAVE|SHAPE/, /RATE/];
/** @param {HostKnob[]} list @param {MicroGraph} g @returns {MakeSlot[]} */
function suggest(list, g) {
  // Follow the signal backwards so a spare oscillator doesn't displace the one we hear.
  const heard = new Set(g.nodes.filter(n =>
    /^(OUT|AUX OUT|MODEL)$/.test(n.type)).map(n => n.id));
  let size;
  do {
    size = heard.size;
    for (const w of g.wires) if (heard.has(w.to)) heard.add(w.from);
  } while (size !== heard.size);
  const rank = (/** @type {HostKnob} */ p) => {
    const i = priorities.findIndex(r => r.test(p.label.toUpperCase()));
    return (i < 0 ? 20 : i) + ((p.node && heard.has(p.node)) || p.slot >= 0 ? 0 : 50);
  };
  const left = list.filter(p => !p.why && p.max > p.min).sort((a, b) => rank(a) - rank(b));
  const audible = left.filter(p => rank(p) < 50);
  if (audible.length >= 8) left.splice(audible.length);
  /** @type {Set<number>} */ const used = new Set();
  /** @type {Set<string>} */ const names = new Set();
  /** @type {MakeSlot[]} */ const out = [];
  while (left.length && out.length < 8) {
    const i = left.findIndex(p => !used.has(rank(p)));
    const p = left.splice(Math.max(0, i), 1)[0];
    if (!p) break;
    used.add(rank(p));
    const word = p.label.replace(/[_.>/]/g, ' ').trim().toLowerCase() || msg('rack-make-default');
    const label = (word[0] || '').toUpperCase() + word.slice(1);
    let name = label.slice(0, 8).trim();
    for (let j = 2; names.has(name); j++) name = label.slice(0, 6).trim() + ' ' + j;
    names.add(name);
    out.push({ name, targets: [target(p)] });
  }
  return out;
}

/** Keep the source, its internal wiring, keyboard phase and an output.
 * @param {MicroGraph} g @param {string} module @returns {MicroGraph | null} */
function alone(g, module) {
  const m = R().rackOf(g).modules.find(m => m.name === module);
  if (!m) return null;
  const nodes = g.nodes.filter(n =>
    n.mod === module || n.type === 'IN' || n.type === 'OUT');
  const input = nodes.find(n => n.type === 'IN');
  const output = nodes.find(n => n.type === 'OUT');
  const source = nodes.some(n =>
    /^(VCO|NOISE|SINE|SAW|PULSE|TRI|OSC|MODEL)$/.test(n.type));
  if (!input || !output || !source) return null;
  const audio = m.jacks.filter(j => j.dir === 'out' && j.kind === 'a');
  const out = audio.find(j => j.wired) || audio[0];
  if (!out) return null;
  const wires = g.wires.filter(w =>
    m.nodes.includes(w.to) && (m.nodes.includes(w.from) || w.from === input.id));
  for (const j of m.jacks) {
    if (j.dir !== 'in' || !/^(KEY|PHASE)$/.test(j.name)) continue;
    const n = nodes.find(n => n.id === j.node);
    if (n && !wires.some(w =>
      w.to === j.node && P().inPort(n, w.in) === j.port)) {
      wires.push({ from: input.id, out: 0, to: j.node, in: j.port });
    }
  }
  wires.push({ from: out.node, out: out.port, to: output.id, in: 0 });
  return { nodes, wires, ...(g.looks !== undefined ? { looks: g.looks } : {}), ...(g.juice !== undefined ? { juice: g.juice } : {}) };
}

/** The same draft for the panel and SPL. @param {Song} song @param {number} t
 * @param {string} [module] */
function draft(song, t, module = '') {
  const a = at(song, t);
  if (a?.kind !== 'rack') return { error: msg('rack-make-no-rack') };
  const e = song.micro?.[a.design], g = e?.graph;
  if (!e || !g) return { error: msg('rack-make-no-rack') };
  const f = g.instrument;
  const list = panelParams(song, t).filter(p => !module || p.module === module);
  if (module && !alone(g, module)) return { error: msg('rack-make-no-source') };
  const slots = !module && f ? f.slots.map(s => ({
    id: s.id, name: s.name, targets: list.filter(p => p.slot === s.slot).map(p =>
      target(p, (g.moves || []).find(m => m.node === p.node && m.param === p.param)))
  })) : suggest(list, g);
  return { name: module || e.name, family: f?.family || 'Synth', slots, list };
}

/** @param {Song} song @param {number} t @param {{ name: string, family: string, module?: string, slots?: MakeSlot[] }} args */
function make(song, t, args) {
  song = atRest(song);
  const d = draft(song, t, args.module);
  if ('error' in d) return d;
  const { name, family, slots = d.slots } = args;
  if (!Array.isArray(slots)) return { error: msg('rack-make-bad-slot') };
  const a = at(song, t), origG = a?.kind === 'rack' ? song.micro?.[a.design]?.graph : null;
  if (!a || a.kind !== 'rack' || !origG) return { error: msg('rack-make-no-rack') };
  const g = clone(origG);
  const graph = args.module ? alone(g, args.module) : g;
  if (!graph) return { error: msg('rack-make-no-source') };
  const rack = rackList(song.tracks[t]), keys = new Set();
  const old = graph.instrument?.slots || [];
  const reserved = new Set(slots.map(s => s?.id));
  let next = graph.instrument?.next ?? 1;
  for (const s of old) next = Math.max(next, Number(s.id.slice(2)) + 1);
  /** @type {RackMove[]} */
  const moves = [];
  /** @type {RackInstrumentFace['slots']} */
  const front = [];
  // Hold a released control at the position we heard, even when its slot is reused.
  for (const p of d.list) if (p.slot >= 0 && p.node && p.param) {
    R().param(graph, root.S88Micro.NODES, { id: p.node, name: p.param, value: p.value / (p.scale || 1) });
  }
  for (const s of slots) {
    const bad = { error: msg('rack-make-bad-target') };
    if (!Array.isArray(s?.targets) || !s.targets.length) return bad;
    const slot = front.length;
    let id = s.id;
    for (const x of s.targets) {
      const p = d.list.find(q => q.key === x?.key);
      if (!p || !p.node || !p.param) return bad;
      keys.add(p.key);
      const { from = p.min, to = p.max } = x;
      if (!Number.isFinite(from) || !Number.isFinite(to)) return bad;
      const sc = Number(p.scale), lo = from / sc, hi = to / sc;
      if (x === s.targets[0] && !id) {
        const match = old.find(q => q.slot === p.slot);
        if (match && !reserved.has(match.id)) id = match.id;
      }
      const curve = p.curve === 'log' && lo > 0 && hi > 0 ? 1 : 0;
      const move = { slot, node: p.node, param: p.param, lo, hi, curve };
      if (x === s.targets[0]) rack[slot] = +P().norm(move, p.value / sc).toFixed(4);
      moves.push(move);
    }
    if (id == null) {
      while (reserved.has('k/' + next)) ++next;
      id = 'k/' + next++;
    }
    reserved.add(id);
    front.push({ id, name: s.name, slot, start: rack[slot] ?? 50 });
  }
  // Leave the other four live controls available to a second device page.
  for (const m of graph.moves || []) {
    if (m.slot >= 8 && !keys.has(m.node + '.' + m.param)) moves.push(m);
  }
  graph.moves = moves;
  graph.instrument = { family, slots: front, next };
  const baseData = dataOf(song, t);
  /** @type {HostPresetData} */
  const data = { ...(baseData || { id: 'rack', v: 1 }), name, graph, rack };
  if (args.module) {
    delete data.layers;
    delete data.primary;
    delete data.algo;
    delete data.cube;
    data.mod = []; data.inserts = [];
    data.env = { a: 5, d: 300, s: 100, r: 200 };
  } else {
    R().follow(data, {}, origG, graph);
  }
  const { layers: _, ...rest } = data; void _;
  const r = presetOps(song, t, rest);
  if (r.error) return r;
  // Keep the track's other layers, inserts, sends and learned MIDI controls in place.
  // mountOps has already made a private design if another track shares this one.
  if (!args.module) {
    const ops = r.ops.filter(o => o.path[0] !== 'tracks');
    const vOp = r.ops.find(o => o.path[2] === 'patch'), voice = vOp && 'value' in vOp ? vOp.value : null;
    const tr = song.tracks[t];
    if (voice && tr?.patch) {
      const patch = clone(tr.patch), op0 = patch.ops[a.op];
      if (op0) Object.assign(op0, { table: voice.ops[0].table, live: 1 });
      Object.assign(patch, { name: voice.name, rack: voice.rack, mod: voice.mod });
      ops.push(O().set(['tracks', t, 'patch'], patch));
      r.ops = ops;
    }
  }
  return { ops: r.ops, item: { name, family, id: 'rack', src: script(data) } };
}
/** the slots of track T's rack that something moves, or that are its main settings @param {Song} song @param {number} t @param {MicroGraph} g @param {HostKnob[]} list */
const inUse = (song, t, g, list) => {
  const tr = song.tracks[t];
  /** @type {Set<number>} */
  const used = new Set([...P().wants(g).routes, ...(g.instrument?.slots || [])].map(r => r.slot));
  const by = (/** @type {string} */ key) => { const p = list.find(q => q.key === key); if (p && p.slot >= 0) used.add(p.slot); };
  for (const m of JSON.stringify([tr?.patch?.mod, (tr?.patterns || []).map(p => p.lanes)]).matchAll(/"RACK (\d+)"/g)) used.add(+(m[1] ?? 1) - 1);
  for (const l of song.automation || []) if (((l?.target?.track ?? 0) | 0) === t && String(l?.target?.param).startsWith('host:')) by(String(l.target.param).slice(5));
  for (const key of Object.values(tr?.host?.cc || {})) by(String(key)); return used;
};
/** where knob KEY is, or would be, among the twelve: -1 when all of them are at work @param {Song} song @param {number} t @param {string} key */
const slotFor = (song, t, key) => {
  const a = at(song, t), p = a?.kind === 'rack' && knob(song, t, key); if (!p || p.why) return -1; if (p.slot >= 0) return p.slot;
  const g = song.micro?.[a.design]?.graph; if (!g) return -1;
  const held = new Set((g.moves || []).map(m => m.slot)), used = inUse(song, t, g, panelParams(song, t)), all = Array.from({ length: SLOTS }, (_, i) => i).filter(i => !used.has(i));
  return all.find(i => !held.has(i)) ?? all.pop() ?? -1;
};
/** knob KEY put on one of the twelve @param {Song} song @param {number} t @param {string} key @param {number} [slot] */
const assignOps = (song, t, key, slot) => {
  const a = at(song, t); if (!a || a.kind !== 'rack') return { error: 'This instrument\'s twelve are its own', ops: [] };
  const p = knob(song, t, key);
  if (!p || !p.node || !p.param) return { error: 'No knob ' + key, ops: [] };
  if (p.why) return { error: p.name + ' cannot be automated. ' + p.why, ops: [] };
  if (p.slot >= 0) return { ops: [], slot: p.slot };
  const origG = song.micro?.[a.design]?.graph; if (!origG) return noRack();
  const g = clone(origG), used = new Set((g.moves || []).map(m => m.slot).concat(P().wants(g).routes.map(r => r.slot))); const k = slot == null ? slotFor(song, t, key) : slot;
  if (k < 0) return { error: 'All twelve are used. Take one off first', ops: [] };
  if (slot == null && used.has(k)) { for (const q of panelParams(song, t)) if (q.slot === k && q.node && q.param) R().param(g, root.S88Micro.NODES, { id: q.node, name: q.param, value: q.value / (q.scale || 1) }); g.moves = (g.moves || []).filter(m => m.slot !== k); used.delete(k); }
  const sc = Number(p.scale);
  let lo = p.min / sc, hi = p.max / sc; const curve = p.curve === 'log' && lo > 0 ? 1 : 0, n = W().nodeOf(g, p.node), T = n && root.S88Micro.NODES[n.type]?.params.find(q => q[0] === p.param);
  if (T) { lo = clamp(lo, +T[2], +T[3]); hi = clamp(hi, +T[2], +T[3]); }
  const move = { slot: k, node: p.node, param: p.param, lo, hi, curve }; g.moves = (g.moves || []).concat([move]);
  const e = R().editOps(song, a, g, { gain: true }); if (e.error) return { error: e.error, ops: [] };
  // (more than one knob on a slot is a macro: it stands where the first of them put it)
  const list = rackList(song.tracks[t]); if (!used.has(k)) list[k] = Math.round(P().norm(move, p.value / sc) * 1000) / 1000;
  return { ops: e.ops.concat([O().set(['tracks', t, 'patch', 'rack'], list)]), slot: k };
};
/** knob KEY off its slot, left where it stands @param {Song} song @param {number} t @param {string} key */
const releaseOps = (song, t, key) => {
  const a = at(song, t);
  if (a?.kind !== 'rack') return { ops: [] };
  const front = main(song, t).find(p => p.key === key || p.name === key);
  const leaving = panelParams(song, t).filter(p =>
    p.slot >= 0 && (front ? p.slot === front.slot : p.key === key));
  if (!leaving.length) return { ops: [] };
  const origG = song.micro?.[a.design]?.graph; if (!origG) return { ops: [] };
  const g = clone(origG);
  g.moves = (g.moves || []).filter(m =>
    !leaving.some(p => m.node === p.node && m.param === p.param));
  if (!g.moves.length) delete g.moves;
  for (const p of leaving) if (p.node && p.param) {
    R().param(g, root.S88Micro.NODES, { id: p.node, name: p.param, value: p.value / (p.scale || 1) });
  }
  return R().editOps(song, a, g, { gain: true });
};
/** knob KEY to VALUE (in its own units) @param {SongData} song @param {number} t @param {string} key @param {number} value @returns {{ ops: Op[], error?: string }} */
const setOps = (song, t, key, value) => {
  const standDef = get('stand');
  if (standDef?.setOps && roomParams(song,t).some(p => p.key === key))
    return standDef.setOps(song,t,key,value);
  const a = at(song, t), tr = song.tracks[t]; if (!a || !tr) return { ops: [], error: 'No instrument' };
  if (a.kind === 'studio') {
    if (a.def.setOps) return a.def.setOps(song, t, key, value);
    const s = clone(a.host.state); a.def.set?.(s, key, value); return { ops: stateOps(song, t, s), error: '' };
  }
  if (a.kind === 'drums' && (a.design == null || D().params(tr).some(p => p.key === key))) return D().ops(song, t, key, value);
  const p = knob(song, t, key); if (!p) return { ops: [], error: 'No knob ' + key };
  if (p.main) {
    const list = rackList(tr);
    list[p.slot] = clamp(value, 0, 100);
    return { ops: [O().set(['tracks', t, 'patch', 'rack'], list)], error: '' };
  }
  if (a.design == null || !p.node || !p.param) return { ops: [], error: 'No knob ' + key };
  const g = song.micro?.[a.design]?.graph; if (!g) return { ops: [], error: 'No instrument' };
  const v = clamp(value, p.min, p.max) / (p.scale || 1), m = (g.moves || []).find(q => q.node === p.node && q.param === p.param);
  if (m) { const list = rackList(tr); list[m.slot] = Math.round(P().norm(m, v) * 1000) / 1000; return { ops: [O().set(['tracks', t, 'patch', 'rack'], list)], error: '' }; }
  const next = clone(g); R().param(next, root.S88Micro.NODES, { id: p.node, name: p.param, value: v }); if (next.cube) for (const c of next.cube.corners) delete c[p.node + '.' + p.param]; /* (the same at every corner) */ return R().editOps(song, { design: a.design, table: a.table ?? -1 }, next, { gain: true });
};
/** several knobs, each set over the last @param {SongData} song @param {number} t @param {Record<string, number>} set @returns {Op[]} */
const setMany = (song, t, set) => { let s = song; return Object.entries(set).flatMap(([key, v]) => { const x = setOps(s, t, key, +v).ops; if (x.length) s = O().applyAll(s, x); return x; }); };
const isLog = (/** @type {HostKnob} */ p) => p.curve === 'log' && p.min > 0;
/** a knob's value at X, 0..1 of its reach: what a lane or a controller means by its height */
const fromNorm = (/** @type {HostKnob} */ p, /** @type {number} */ x) => (isLog(p) ? p.min * Math.pow(p.max / p.min, x) : p.min + x * (p.max - p.min));
/** and back: how high in its reach a value is */
const toNorm = (/** @type {HostKnob} */ p, /** @type {number} */ v) => clamp(isLog(p) ? Math.log(Math.max(v, p.min) / p.min) / Math.log(p.max / p.min) : (v - p.min) / ((p.max - p.min) || 1), 0, 1);
/** a lane's height moves a knob once it is this far from where it last did: 2000 places in a knob's reach, and always the last one */
const LANE_STEP = 1 / 2000;
/** The lanes that move instruments' knobs, over bars [FROM, TO), as commands for an engine
 * @param {Song} song @param {number} from @param {number} to @param {(lane: AutoLaneDef, bar: number, base: number) => number | null} height */
const automation = (song, from, to, height) => {
  /** @type {{ l: AutoLaneDef, t: number, key: string, at: number | null, last: number | null, base?: number }[]} */
  const lanes = (song.automation || []).filter(l => l && l.on !== 0 && l.on !== false && l.target && String(l.target.param).startsWith('host:') && !song.tracks?.[(l.target.track ?? 0) | 0]?.freeze).map(l => ({ l, t: (l.target.track ?? 0) | 0, key: String(l.target.param).slice(5), at: null, last: null }));
  /** @type {unknown[][]} */
  const auto = []; if (!lanes.length) return { song, auto };
  let s = song;
  /** @type {SongData | null} */
  let played = null;
  /** @type {Map<string, unknown>} */
  const texts = new Map();
  for (let q = from * 64; q < to * 64; ++q) {
    let moved = false;
    for (const x of lanes) {
      x.base ??= (p => p ? toNorm(p, p.value) : 0.5)(params(song, x.t).find(k => k.key === x.key)); const n = height(x.l, q / 64, x.base); if (n == null) continue; const still = n === x.last; x.last = n;
      if (n === x.at || (x.at != null && !still && Math.abs(n - x.at) < LANE_STEP)) continue; x.at = n;
      const p = params(s, x.t).find(k => k.key === x.key); if (!p) continue;
      const r = setOps(s, x.t, x.key, fromNorm(p, n)); if (r.ops.length) { s = O().applyAll(s, r.ops); moved = true; }
    }
    if (!moved && played) continue; const now = expand(s); if (!played) { song = s; played = now; continue; }
    const edits = M().editsBetween?.(played, now); played = now; if (edits && !edits.length) continue;
    // (a studio's state is text inside the song: what changed in it, not the whole of it 64 times a bar)
    if (edits) auto.push(...edits.map(([p, v]) => {
      const k = p.join('.'), had = texts.get(k), is = ['drone', 'fourth'].includes(String(p[p.length - 1])) && typeof v === 'string' ? JSON.parse(v) : null; if (is) texts.set(k, is);
      const d = had && is ? O().diff(had, is) : null; return d && d.every(o => o.op === 'set' && o.value !== undefined) ? [q / 4, 'setText', p, d.map(o => [o.path, 'value' in o ? o.value : undefined])] : [q / 4, 'setValues', [[p, v]]];
    }));
    else auto.push([q / 4, 'setSong', M().songForEngine(s), 0]);
  }
  return { song, auto };
};
/** the twelve, by name: ['CUTOFF', '', ...] (what a lane or an LFO sent to RACK n moves) @param {Song} song @param {number} t @returns {string[]} */
const slotNames = (song, t) => {
  const a = at(song, t);
  /** @type {string[]} */
  const out = Array(SLOTS).fill(''); if (!a) return out;
  if (a.kind === 'studio') { a.def.slots.forEach((s, i) => { out[i] = s.name; }); return out; }
  for (const p of panelParams(song, t)) if (p.slot >= 0) {
    out[p.slot] = out[p.slot] ? out[p.slot] + ' + ' + p.label : p.name;
  }
  for (const p of main(song, t)) out[p.slot] = p.name;
  return out;
};

// ======================================================================= the song as the engine plays it
const hosted = (/** @type {SongData | null | undefined} */ song) => !!(song && Array.isArray(song.tracks) && song.tracks.some(t => t && t.host && known(t.host.id) && get(t.host.id)?.build));
const DEFAULT_LEVEL = 80;
/** what was made of each track when the song was last expanded @type {Map<number, StudioMapEntry>} */ let last = new Map();
const same = (/** @type {unknown} */ a, /** @type {unknown} */ b) => JSON.stringify(a) === JSON.stringify(b);
/** a lane sent to one of the twelve, sent to what a part has there instead; the rest as they are @param {Lane[] | undefined} lanes @param {HostDef} def */
const lanesFor = (lanes, def) => (lanes || []).flatMap(l => { const m = /^RACK (\d+)$/.exec(l.dst); if (!m) return [l]; const s = def.slots[+(m[1] ?? 1) - 1]; return s && s.dst ? [{ ...l, dst: s.dst }] : []; });
// ---- a rack the engine plays as a patch of operators
/** @type {Promise<unknown> | null} */ let fetching = null;
const compiler = () => {
  if (root.S88Micro && R()) return true;
  if (!fetching && typeof document !== 'undefined' && document.head) {
    const load = (/** @type {string} */ f) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'os/core/' + f + '.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    fetching = (root.S88Micro ? Promise.resolve() : load('micro')).then(() => R() || load('racks')).then(() => { if (M() && M().resendSong) M().resendSong(); }, () => { fetching = null; });
  }
  return false;
};
/** @type {WeakMap<object, Map<string, string>>} */ const texts = new WeakMap();
const scaleOf = (/** @type {SongData} */ song) => { const s = M() && M().SCALES && song.scale ? M().scaleSteps(song.scale) : null; return { scale: s ? s.reduce((b, n) => b | (1 << (n % 12)), 0) : 0xFFF, key: (song.key ?? 0) | 0 }; };
/** @param {SongData} song @param {MicroProg} e @param {boolean} [effect] @param {Operator | null} [op] */
const textOf = (song, e, effect = false, op = null) => {
  if (!compiler()) return '';
  const v = op && op.env && e.graph?.nodes.some(n => n.inner) ? op.env : null, hand = v ? { a: v.a, d: v.d, s: v.s, r: v.r, vel: op?.vel ?? 50 } : null;
  const o = { ...scaleOf(song), effect, hand }, k = o.scale + ':' + o.key + ':' + effect + (hand ? JSON.stringify(hand) : ''); let had = texts.get(e); if (!had) texts.set(e, had = new Map());
  let t = had.get(k); if (t == null) { const net = N().netOf(e, o); t = net ? JSON.stringify(net) : ''; had.set(k, t); } return t;
};
/** @param {SongData} song @param {Operator | null | undefined} op @returns {MicroProg | null} */
const designOf = (song, op) => { if (!op || op.type !== 'TABLE' || !op.live) return null; const s = (song.tables || []).find(q => q.name === op.table), e = s && s.design != null && s.design >= 0 && (song.micro || [])[s.design]; return e && e.graph && e.wave ? e : null; };
/** a design as the engine plays it: one instrument whole in a rack, with nothing patched to it, by its own patch (rack-whole.js) @param {MicroProg} e */
const playedOf = e => (e && e.graph && e.wave && e.graph.nodes.some(n => n.inner) && compiler() ? W().played(e) : e);
/** a patch of operators that names racks of the song, with those racks in it. Kept until one of the song's designs changes */
/** @type {WeakMap<object, { k: string, net: unknown, m: MicroProg[], op: Operator }>} */ const fills = new WeakMap();
/** @param {SongData} song @param {Operator} op @returns {Operator} */
const fillOf = (song, op) => {
  if (!String(op.net || '').includes('"design"') || !compiler()) return op;
  const o = scaleOf(song), k = o.scale + ':' + o.key, had = fills.get(op), m = song.micro || [];
  if (had && had.k === k && had.net === op.net && had.m.length === m.length && had.m.every((e, i) => e === m[i])) return had.op;
  const net = N().filled(op.net, m, o), to = net === op.net ? op : { ...op, net }; fills.set(op, { k, net: op.net, m: m.slice(), op: to }); return to;
};
/** the effects the instrument a track plays has of its own @param {SongData} song @param {Track | null | undefined} tr */
const tailOf = (song, tr) => {
  // A lent track joins a numbered track. An empty Lab grid also has joins, but [] coerces to zero.
  if (!tr || !tr.patch || g_(tr, 'shares') || (typeof tr.joins === 'number' && tr.joins >= 0) ||
      (tr.inserts || []).some(x => x && x.type !== 'OFF')) return [];
  const e = (tr.patch.ops || []).map((/** @type {Operator} */ op) => designOf(song, op)).find(Boolean);
  return e && playedOf(e) !== e ? W().tail(e) : [];
};
// ---- a knob that a rod in the room turns (docs/ROOM-SYNTHS.md)
const PLACES = 25;
/** @type {WeakMap<object, MicroProg | null>} */ const ears = new WeakMap();
/** design E with what the room's microphones hear in its input @param {MicroProg} e @param {SongData} song */
const eared = (e, song) => {
  if (!compiler() || !e.graph) return null; if (ears.has(e)) return ears.get(e) || null; const g = clone(e.graph), x = W().earOf(g);
  /** @type {MicroProg | null} */ let to = null;
  if (x) {
    let n = g.nodes.find(q => q.type === 'MODEL IN' && q.mod === x.node.mod && q.port === 'in');
    if (!n) { n = { id: '_ear.in', type: 'MODEL IN', ...(x.node.mod !== undefined ? { mod: x.node.mod } : {}), port: 'in', x: 0, y: 0, p: {} }; g.nodes.push(n); }
    g.nodes.push({ id: '_ear', type: 'KEY', x: 0, y: 0, p: {} }); g.wires.push({ from: '_ear', out: 0, to: n.id, in: 0 }); const q = R().entry(g, e.name, e.about, e.gain); if (q.wave && !q.error) to = q; else console.warn('ear', q.error);
  }
  ears.set(e, to); void song; return to;
};
/** the sound of each track with such a knob, and { song, t, key } @type {Map<Patch, RodEntry>} */ let rods = new Map();
/** @typedef {{ net: string, turn: { at: number, moves: [(string | number)[], unknown[]][] } }} TurnSpec */
/** @type {WeakMap<object, Map<string, TurnSpec | null>>} */ const turns = new WeakMap();
/** @type {Map<string, { some: [(string | number)[], unknown[]][], moves: [(string | number)[], unknown[]][] }>} */ const ways = new Map();
/** @param {unknown[]} all the same patch at each place @param {(string | number)[]} at @param {[(string | number)[], unknown[]][]} out */
const apart = (all, at, out) => {
  const a = all[0], list = Array.isArray(a), alike = a && typeof a === 'object' && all.every(q => !!q && typeof q === 'object' && Array.isArray(q) === list && Object.keys(q).join() === Object.keys(a).join());
  if (alike) for (const k of Object.keys(a)) apart(all.map(q => q && typeof q === 'object' ? g_(q, k) : undefined), [...at, list ? +k : k], out); else if (all.some(q => !same(q, a))) out.push([at, all.map(q => q ?? null)]);
  return out;
};
/** what the engine is told of that knob, or null @param {RodEntry} rod @param {Operator} op @param {string} net @returns {TurnSpec | null} */
const turnOf = (rod, op, net) => {
  const { song, t, key } = rod, a = at(song, t), p = panelParams(song, t).find(q => q.key === key); if (!p || !p.node || !p.param || !a || a.kind !== 'rack') return null;
  const e = song.micro?.[a.design]; if (!e || !e.graph) return null;
  const where = toNorm(p, p.value), id = [key, !!rod.ear, p.slot >= 0 ? p.value : '', net].join('|'); let had = turns.get(e); if (!had) turns.set(e, had = new Map()); if (had.has(id)) return had.get(id) || null;
  const netAt = (/** @type {number} */ i) => {
    const g = clone(e.graph); if (!g) return '';
    if (g.moves) { g.moves = g.moves.filter(m => !(m.node === p.node && m.param === p.param)); if (!g.moves.length) delete g.moves; }
    R().param(g, root.S88Micro.NODES, { id: p.node || '', name: p.param || '', value: fromNorm(p, i / (PLACES - 1)) / (p.scale || 1) }); if (g.cube) for (const c of g.cube.corners) delete c[p.node + '.' + p.param];
    const made = R().editOps(song, a, g, { gain: true, quick: true }).entry; return made ? textOf(song, playedOf((rod.ear && eared(made, song)) || made), false, op) : '';
  };
  // (another knob was turned: this one's way is as it was, if it is so at both its ends and in the middle)
  const few = [0, PLACES >> 1, PLACES - 1], mark = e.name + '|' + key + !!rod.ear, had3 = few.map(netAt), some = had3.every(Boolean) ? apart(had3.map(q => JSON.parse(q)), [], []) : [], old = ways.get(mark);
  let moves = some; if (some.length && old && same(some, old.some)) moves = old.moves;
  else if (some.length) { const nets = Array.from({ length: PLACES }, (_, i) => (few.includes(i) ? (had3[few.indexOf(i)] || '') : netAt(i))); moves = nets.every(Boolean) ? apart(nets.map(q => JSON.parse(q)), [], []) : []; ways.clear(); ways.set(mark, { some, moves }); }
  const h0 = had3[0], to = moves.length && moves[0]?.[0]?.length && h0 ? { net: h0, turn: { at: where, moves } } : null; had.clear(); had.set(id, to); return to;
};
/** @param {SongData} song @param {Patch | null | undefined} p a sound @param {boolean} [bare] its instrument's own effects are on the track @returns {Patch | null | undefined} */
const netsOf = (song, p, bare = false) => {
  if (!p || !p.ops) return p; let live = 0, ops = p.ops, ear = -1;
  p.ops.forEach((op, k) => { if (op && op.type === 'NET') { const to = fillOf(song, op); if (to !== op) { if (ops === p.ops) ops = p.ops.slice(); ops[k] = to; } return; } const rod = rods.get(p); let e = designOf(song, op); if (!e) return; if (rod?.ear && !live) { const with_ = eared(e, song); if (with_) { e = with_; ear = k; } } const q = playedOf(e); if (q === e || (!live && (bare || !W().tail(e).length))) e = q; if (!live++ && !rod && !N().has(e.graph)) return; const net = textOf(song, e, false, op); if (!net) return; if (ops === p.ops) ops = p.ops.slice(); ops[k] = { ...op, type: 'NET', live: 0, net, ...(rod?.key ? turnOf(rod, op, net) || {} : {}) }; });
  const rod = rods.get(p);
  return ops === p.ops ? p : { ...p, ops, ...(ear >= 0 && rod ? { trackIn: [...(p.trackIn || []).filter((/** @type {number[]} */ q) => q[1] !== ear), [rod.room ?? 0, ear, 0, 0]] } : {}) };
};
/** a rack in an insert: a USER insert whose design is a voice's (src/stellate88/NetInsert.cpp) @param {SongData} song @param {Insert | null | undefined} x */
const rackIn = (song, x) => { const e = x && x.type === 'USER' && x.prog != null && x.prog >= 0 && (song.micro || [])[x.prog]; return e && e.tool === 'VOICE' && e.graph && e.wave ? e : null; };
/** @template {{ inserts?: Insert[] }} X @param {SongData} song @param {X} x @returns {X} */
const insertsOf = (song, x) => { if (!x || !Array.isArray(x.inserts)) return x; const inserts = over(x.inserts, q => { const e = rackIn(song, q), net = e && textOf(song, e, true); return net ? { ...q, net } : q; }); return inserts === x.inserts ? x : { ...x, inserts }; };
/** @template T @param {T[]} list @param {(x: T, i: number) => T} f @returns {T[]} */
const over = (list, f) => { const to = list.map(f); return to.every((x, i) => x === list[i]) ? list : to; };
/** every sound of a track put through F, with what TWIN has in its place @template {SoundSlot} X @param {X} x @param {(p: Patch | null | undefined, was: Patch | null | undefined) => Patch | null | undefined} f @param {SoundSlot | null | undefined} [twin] @returns {X} */
const sounds = (x, f, twin) => {
  if (!x || typeof x !== 'object') return x; const w = twin || {};
  /** @type {Partial<SoundSlot>} */
  const to = {};
  if (x.patch !== undefined) { const v = f(x.patch, w.patch); if (v !== x.patch) to.patch = v; }
  if (x.kit) { const v = over(x.kit, (p, i) => f(p, (w.kit || [])[i]) || p); if (v !== x.kit) to.kit = v; }
  if (x.layers) { const v = over(x.layers, (q, i) => sounds(q, f, (w.layers || [])[i])); if (v !== x.layers) to.layers = v; }
  if (x.sounds) { const v = over(x.sounds, (q, i) => sounds(q, f, (w.sounds || [])[i])); if (v !== x.sounds) to.sounds = v; }
  return Object.keys(to).length ? { ...x, ...to } : x;
};
const asNets = (/** @type {SongData} */ song) => {
  if (!song || !N() || !Array.isArray(song.micro) || !song.micro.length || !Array.isArray(song.tracks)) return song;
  const tracks = over(song.tracks, tr => {
    const tail = tailOf(song, tr), x = insertsOf(song, sounds(tr, p => netsOf(song, p, tail.length > 0 && p === tr.patch)));
    if (!tail.length) return x;
    const next = { ...x, inserts: tail }; delete next.joins; return next;
  }), buses = song.buses ? over(song.buses, x => insertsOf(song, x)) : song.buses, micro = over(song.micro, playedOf);
  return tracks === song.tracks && buses === song.buses && micro === song.micro ? song : { ...song, tracks, micro, ...(buses ? { buses } : {}) };
};
/** the racks as SONG has them, where GOT has the patches they were played as @param {SongData} got @param {SongData} song @returns {SongData} */
const asRacks = (got, song) => {
  rods = turning(song); if (!got || !got.tracks || asNets(song) === song) return got;
  /** @param {Patch | null | undefined} p @param {Patch | null | undefined} was */
  const back = (p, was) => { const played = was && netsOf(song, was, song.tracks.some(q => q && q.patch === was && tailOf(song, q).length > 0)); return !p || !p.ops || played === was || !was || !played ? p : { ...p, ...(played.trackIn !== was.trackIn ? { trackIn: was.trackIn } : {}), ops: p.ops.map((/** @type {Operator} */ op, /** @type {number} */ k) => { const wOp = was.ops?.[k], pOp = played.ops?.[k]; return op && op.type === 'NET' && wOp && pOp !== wOp ? wOp : op; }) }; };
  /** @template {{ inserts?: Insert[] }} X @param {X} x @returns {X} */
  const dry = x => (x && Array.isArray(x.inserts) ? { ...x, inserts: over(x.inserts, q => { if (!q || !('net' in q) || !rackIn(song, q)) return q; const { net, ...rest } = q; void net; return rest; }) } : x);
  const groups = g_(got, 'groups');
  return { ...got, ...(got.micro ? { micro: song.micro } : {}), tracks: got.tracks.map((tr, t) => {
    const was = song.tracks[t], x = dry(sounds(tr, back, was));
    return was && tailOf(song, was).length ? { ...x, inserts: was.inserts || [], ...(was.joins !== undefined ? { joins: was.joins } : {}) } : x;
  }), ...(Array.isArray(groups) ? { groups: groups.map(dry) } : {}) };
};
/** @param {SongData} song @returns {SongData} what the engine plays: the same object when it can play the song as it is */
const expand = (song, current = song === M()?.song) => {
  if (song.tracks.some(tr => tr.chalk?.layers?.some((/** @type {{ mute?: number | boolean }} */ l) => l.mute)))
    song = g_(root, 'S88Chalk').played(song);
  rods = turning(song); const plain = studios(song, current), out = asNets(rackTracks(song)?.expand(plain, current, song) ?? plain);
  return song.tracks.some(t => t.host?.id === 'tabletop') ? g_(root, 'S88Tabletop')?.seq?.expand(song, out) || out : out;
};
/** @param {SongData} song @returns {Map<Patch, RodEntry>} */
const turning = song => {
  /** @type {Map<Patch, RodEntry>} */
  const m = new Map();
  const T = g_(root, 'S88Tabletop');
  if (!song?.tracks?.some(x => x?.stands != null && x.stands >= 0) || !T) return m;
  /** @type {RodSpec[]} */
  const list = T.rods(song) || [];
  for (const r of list) { const p = song.tracks[r.t]?.patch; if (p) m.set(p, { song, ...r }); }
  return m;
};
/** Which stems belong to one studio, including its private bus when there is one.
 * @param {Song} song @param {number} t */
const printOutputs = (song,t) => {
  /** @type {Map<number, StudioMapEntry>} */
  const map = new Map();
  const out = studios(song,false,map), slot = map.get(t);
  if (!slot) return { parts:[t] };
  const bus = out.tracks[t]?.out ?? 0;
  if (bus > (song.buses || []).length) return { bus:bus-1 };
  return { parts:slot.parts.map(p => p.i) };
};
/** @param {SongData} song @param {boolean} [current] @param {Map<number, StudioMapEntry>} [map] @returns {SongData} */
const studios = (song, current = song === M()?.song, map = new Map()) => {
  if (!hosted(song)) { if (last.size && current) last = new Map(); return song; }
  const n = song.tracks.length, max = M()?.MAX_TRACKS || 8, maxG = M()?.MAX_BUSES || 16;
  const out = { ...song, tracks: song.tracks.slice(), scenes: (song.scenes || []).map(s => ({ ...s, pats: Array.from({ length: n }, (_, i) => (s.pats || [])[i] ?? -1) })) };
  const busesOf = () => { if (out.buses === song.buses) out.buses = (song.buses || []).slice(); return out.buses || (out.buses = []); };
  const microOf = () => { if (out.micro === song.micro) out.micro = (song.micro || []).slice(); return out.micro || (out.micro = []); };
  const tablesOf = () => { if (out.tables === song.tables) out.tables = (song.tables || []).slice(); return out.tables || (out.tables = []); };
  song.tracks.forEach((tr, t) => {
    const h = tr && tr.host, d = h && get(h.id); if (!d || !d.build) return;
    const room = busesOf().length < maxG, b = d.build(h.state, { song, t, bus: room, notes: h.notes, E: root.S88Edits }); if (!b) { const nt = { ...tr }; delete nt.host; out.tracks[t] = nt; return; } const take = b.tracks.slice(0, 1 + max - out.tracks.length);
    const idx = take.map((_, k) => (k ? out.tracks.length + k - 1 : t));
    // its programs and its wave sets into the song's lists, found again where they are already there
    const progs = (b.micro || []).map(p => { const L = microOf(); let i = L.findIndex(x => x && x.name === p.name && same(x.code, p.code) && same(x.wave, p.wave)); if (i < 0) i = L.push(p) - 1; return i; });
    /** @type {(x: Track) => Track} */
    let rename = x => x;
    for (const set of b.tables || []) { const L = tablesOf(), s = { ...set, ...(set.design != null && set.design >= 0 ? { design: progs[set.design] } : {}) }, had = L.find(x => x.name === s.name); if (!had) { L.push(s); continue; } if (same(had, s)) continue;
      let q = 2; const name = () => s.name.slice(0, 21) + ' ' + q; while (L.some(x => x.name === name())) ++q; const nn = name(), before = rename, was = JSON.stringify(s.name), now = JSON.stringify(nn); L.push({ ...s, name: nn }); rename = x => JSON.parse(JSON.stringify(before(x)).split(was).join(now)); }
    const ins = (/** @type {Insert[] | undefined} */ l) => (l || []).map(x => (x && x.type === 'USER' && x.prog != null && x.prog >= 0 ? { ...x, prog: progs[x.prog] ?? x.prog } : x)), scale = (tr.level ?? DEFAULT_LEVEL) / DEFAULT_LEVEL;
    let out0 = tr.out;
    if (b.group) { if (room) { const G = busesOf(); G.push(tidy({ ...b.group, level: clamp((b.group.level ?? 80) * scale, 0, 100), pan: tr.pan ?? 0, out: tr.out ?? 0, sends: (tr.sends || []).slice(), eq: tr.eq, mute: tr.mute ?? 0, inserts: ins(b.group.inserts) })); out0 = G.length; } }
    const own = h.notes === 'OWN' && b.own, bus = !!(b.group && room);
    take.forEach((p, k) => {
      const q = rename(p), key = b.keys[k];
      const patterns = tr.patterns.map((pat, i) => {
        const mine = own ? own(i, k, pat) : null, notes = own ? (mine ? mine.notes : []) : key ? pat.notes.flatMap(x => { const m = key(x.n, x); return m == null ? [] : [typeof m === 'object' ? { ...x, ...m } : { ...x, n: m }]; }) : [];
        return { ...pat, ...(own ? { mangles: [], subs: [] } : {}), ...(mine || {}), notes, lanes: lanesFor(pat.lanes, d).concat((mine && mine.lanes) || []) };
      });
      /** @type {Track} */
      const x = Object.assign({ ...q }, { patterns, cur: tr.cur ?? 0, div: own ? 1 : (tr.div ?? 1), groove: own ? 0 : (tr.groove ?? 0), human: own ? 0 : (tr.human ?? 0), clock: tr.clock, snap: tr.snap ?? 0, follow: own ? 'OFF' : (tr.follow ?? 'OFF'), solo: tr.solo ?? 0, mute: tr.mute || q.mute ? 1 : 0, out: out0,
        level: bus ? (q.level ?? 80) : clamp((q.level ?? 80) * scale, 0, 100), pan: bus ? (q.pan ?? 0) : clamp((q.pan ?? 0) + (tr.pan ?? 0), -100, 100), midiCh: tr.midiCh ?? 0 });
      if (bus) x.sends = []; else if (!own) { Object.assign(x, { sends: tr.sends, eq: tr.eq }); }
      x.inserts = ins(q.inserts && q.inserts.length ? q.inserts : b.group ? [] : tr.inserts);
      if (q.patch && q.patch.trackIn) x.patch = { ...q.patch, trackIn: q.patch.trackIn.flatMap((/** @type {number[]} */ r) => (r[0] != null && r[0] < idx.length ? [[idx[r[0]] ?? 0, ...r.slice(1)]] : [])) };
      const routes = d.ownMod ? [] : ((tr.patch && tr.patch.mod) || []).filter((/** @type {Route} */ r) => r && r.amt).flatMap((/** @type {Route} */ r) => { if (d.route) return d.route(r, tr); const m = /^RACK (\d+)$/.exec(r.dst), s = m && d.slots[+(m[1] ?? 1) - 1]; return s && s.dst ? [{ ...r, dst: s.dst }] : []; });
      if (routes.length && x.patch && tr.patch) x.patch = { ...x.patch, lfo: tr.patch.lfo, mod: (x.patch.mod || []).filter((/** @type {Route} */ r) => r && r.amt).concat(routes).slice(0, 16) };
      delete x.host; tidy(x);
      if (k) { out.tracks.push(x); out.scenes.forEach(s => { s.pats.push(s.pats[t] ?? -1); }); } else out.tracks[t] = x;
    });
    const short = b.tracks.length - take.length, note = short ? 'The song has ' + max + ' tracks at most, so ' + short + ' of its ' + b.tracks.length + ' parts ' + (short > 1 ? 'are' : 'is') + ' not heard' : b.group && !room ? 'The song\'s buses are all used, so its own bus effects are not heard' : '';
    map.set(t, { t, parts: idx.map((i, k) => ({ i, key: b.keys[k] })), short, note });
  });
  if (current) last = map;
  return out;
};
/** what the engine gives back (notes recorded), as the song keeps it @param {SongData} got @param {SongData} song */
const strip = (got, song) => kept(asRacks(unstudio(rackTracks(song)?.shrink(got, song) ?? got, song), song), song);
/** what the engine is not sent, still there: each track's other kinds (ui/sound-kinds.js) @param {SongData} got @param {SongData} song */
const kept = (got, song) => (got && got.tracks && song && (song.tracks || []).some(t => t && (t.kindWas || t.preset)) ? { ...got, tracks: got.tracks.map((x, t) => { const { kindWas, preset } = song.tracks[t] || {}; return kindWas || preset ? { ...x, ...(kindWas ? { kindWas } : {}), ...(preset ? { preset } : {}) } : x; }) } : got);
/** @param {SongData} got @param {SongData} song @returns {SongData} */
const unstudio = (got, song) => {
  if (!hosted(song) || !got || !got.tracks || got.tracks.length < song.tracks.length) return got;
  const n = song.tracks.length;
  const out = { ...got, tracks: got.tracks.slice(0, n), scenes: (got.scenes || []).map(s => ({ ...s, pats: (s.pats || []).slice(0, n) })) };
  if (song.micro) out.micro = (got.micro || []).slice(0, song.micro.length); else delete out.micro;
  if (song.tables) out.tables = (got.tables || []).slice(0, song.tables.length); else delete out.tables;
  if (song.buses) out.buses = (got.buses || []).slice(0, song.buses.length); else delete out.buses;
  out.tracks = out.tracks.map((x, t) => {
    if (g_(x, 'roomSeq') || g_(x, 'roomCV')) {
      x = { ...x };
      if (g_(x, 'roomSeq') && song.tracks[t]?.playsInto == null) delete x.playsInto;
      d_(x, 'roomSeq'); d_(x, 'roomCV');
    }
    const was = song.tracks[t], m = last.get(t); if (!was || !was.host) return x; if (!m) return { ...x, host: was.host }; // (one that plays its own sound for now)
    if (was.host.notes === 'OWN') return { ...was, ...(x.cur !== undefined ? { cur: x.cur } : {}) };
    const key = m.parts[0]?.key;
    /** @type {Map<number, number>} */
    const back = new Map();
    for (let k = 0; key && k < 128; ++k) { const y = key(k, { v: 100 }), v = y && typeof y === 'object' ? y.n : y; if (v != null && !back.has(v)) back.set(v, k); }
    return { ...was, ...(x.cur !== undefined ? { cur: x.cur } : {}), patterns: x.patterns.map((p, i) => ({ ...(was.patterns[i] || p), len: p.len, notes: p.notes.flatMap(q => { const bn = back.get(q.n); return bn !== undefined ? [{ ...q, n: bn }] : []; }) })) };
  });
  return out;
};
/** the engine's tracks and notes for note N played by hand on track T: [[track, note, velocity]] */
const keysOf = (/** @type {number} */ t, /** @type {number} */ n, vel = 100) => {
  const to = rackTracks()?.aimed(); if (to && to.t === t) return to.i < 0 ? [] : [[to.i, n, vel]]; // (one machine of a rack's, or its own modules: rack-tracks.js)
  const m = last.get(t); if (!m) return [[t, n, vel]];
  return m.parts.flatMap(p => { const y = p.key && p.key(n, { v: vel }); return y == null ? [] : [typeof y === 'object' ? [p.i, y.n ?? n, y.v ?? vel] : [p.i, y, vel]]; });
};
/** the engine's track that plays part K of track T's instrument, or -1 */
const partOf = (/** @type {number} */ t, /** @type {number} */ k) => { const m = last.get(t); return m ? (m.parts[k] ? m.parts[k].i : -1) : k ? -1 : t; };
/** design PROG as an insert @param {Song} song @param {number} prog */
const effectOf = (song, prog) => {
  const e = song.micro?.[prog], c = e?.graph?.cube, tr = song.tracks.find((_x, t) => { const a = R().rackAt(song, t); return a && a.design === prog; }), op = tr && tr.patch?.ops?.find((/** @type {Operator} */ o) => designOf(song, o) === e), d = e?.defaults || [];
  const atPos = c ? (op ? [op.pos, op.posY, op.posZ] : c.at || [0, 0, 0]).map(v => Math.round((v || 0) / 1.27)) : [d[0] ?? 0, 0, 0], twelve = rackList(tr);
  for (const r of P().wants(e?.graph).routes) twelve[r.slot] = 0; // (the hands: an effect has none on it)
  return M().insert({ type: 'USER', prog, p: [...atPos, 50, ...twelve] });
};
/** what the sixteen knobs of design E in an insert are called ('' one it does not use) @param {MicroProg} e */
const effectNames = e => {
  if (!compiler()) return Array.from({ length: SLOTS + 4 }, (_, i) => (i < 4 ? '' : 'KNOB ' + (i - 3)));
  if (!e.graph) throw new TypeError('Missing graph');
  const w = P().wants(e.graph), uses = root.S88Micro.readsShape(e.graph), out = w.cube ? ['X', 'Y', 'Z', ''] : [uses ? (e.knobs || [])[0] || 'SHAPE' : '', '', '', ''];
  /** @type {string[]} */
  const names = Array(SLOTS).fill('');
  const kn = new Map(R().rackOf(e.graph).modules.flatMap(m => m.knobs.map(k => [k.node + '.' + k.param, m.name + ' ' + k.name]))); for (const m of e.graph.moves || []) if (!names[m.slot]) names[m.slot] = kn.get(m.node + '.' + m.param) || 'KNOB ' + (m.slot + 1);
  for (const s of e.graph.instrument?.slots || []) names[s.slot] = s.name;
  return out.concat(names);
};
const noteOf = (/** @type {number} */ t) => last.get(t)?.note || '';

// ======================================================================= presets, as SPL
/** track T's instrument as a script anyone can read @param {Song} song @param {number} t @returns {HostPresetData | ""} */
const dataOf = (song, t) => { // (PLAYS: how its keys are played, for a rack that says)
  const a = at(song, t); if (!a) return '';
  const tr = song.tracks[t]; if (!tr) return '';
  /** @type {HostPresetData} */ let data;
  if (a.kind === 'studio') data = { id: a.id, v: a.host.v, name: a.name, notes: a.host.notes, state: a.host.state };
  else if (a.kind === 'drums') data = { id: 'drums', v: 1, name: tr.name, kit: tr.kit };
  else {
    const e = song.micro?.[a.design]; if (!e || !e.graph || !tr.patch) return '';
    const { ops, mod, rack, rackCube } = tr.patch, op = ops?.[a.op]; if (!ops || !op) return '';
    const layers = ops.flatMap((/** @type {Operator} */ voice, /** @type {number} */ k) => {
      if (k === a.op || !voice || voice.type === 'OFF') return [];
      const entry = designOf(song, voice);
      if (!entry) return [{ k, voice }];
      const settings = clone(voice); d_(settings, 'table');
      return [{ k, voice: settings, name: entry.name, graph: entry.graph }];
    });
    data = { id: 'rack', v: 1, name: a.name, about: e.about || undefined,
      graph: e.graph, env: op.env, rack: rack || [],
      ...(layers.length || a.op ? { layers, primary: a.op, algo: tr.patch.algo } : {}),
      ...(rackCube ? { cube: [op.pos || 0, op.posY || 0, op.posZ || 0] } : {}),
      mod: (mod || []).filter((/** @type {Route} */ r) => r && r.amt),
      inserts: (tr.inserts || []).filter(x =>
        x && x.type !== 'OFF' && x.type !== 'USER'),
      level: tr.patch.level, gain: tr.patch.gain };
    if (tr.joins && data.inserts?.length) Object.assign(data, { joins: M().gridOf(tr, data.inserts).joins });
    if (PLAYS.some(k => g_(tr.patch, k))) {
      data.plays = Object.fromEntries(PLAYS.map(k => [k, Number(g_(tr.patch, k)) || 0]));
      data.plays.mode = tr.mode === 1 ? 1 : 0;
    }
  }
  return data;
};
/** @param {Song} song @param {number} t */
const write = (song, t) => {
  const data = dataOf(atRest(song), t);
  return data ? script(data) : '';
};
/** @param {HostPresetData} data */
const script = data => {
  if (data.graph?.instrument) {
    const { moves, instrument, ...patch } = data.graph;
    data.graph = { instrument, ...(moves ? { moves } : {}), ...patch };
  }
  tidy(data);
  return '# ' + data.name + ', an instrument for a track of STELLATE: run it with a track shown, or open it from the sound picker\nlet instrument = ' + g_(root, 'S88SongSpl').value(data, 17) + '\n';
};
/** a preset's script, read: { data } or { error } @param {string} src */
const read = async src => {
  const s = { vars: new Map(), defs: Object.create(null), loaded: new Set(), rng: 88 };
  const r = await root.S88Spl.run(src, { song: () => ({}), here: () => ({}), has: () => false, check: () => [], exec: () => false, whyNot: () => '', lib: () => null }, s);
  if (!r.ok) return { error: 'Line ' + r.line + ': ' + r.error }; const d = s.vars.get('instrument');
  if (!d || typeof d !== 'object' || typeof d.id !== 'string' || !known(d.id)) return { error: 'There is no instrument in this script' };
  const error = checkFace(d.graph, d.name);
  return error ? { error } : { data: clone(d) };
};
/** @param {unknown} x @returns {x is string} */
const validName = (x, n = 24) => typeof x === 'string' && !!x && x === x.trim() &&
  x.length <= n && !/[\x00-\x1f\x7f\u2028\u2029]/.test(x);

/** Both Make and SPL arrive here in engine units. @param {MicroGraph | null | undefined} g @param {unknown} name */
function checkFace(g, name) {
  if (!g?.instrument) return '';
  if (!Array.isArray(g.nodes) || !g.nodes.some(n => n?.mod)) {
    return msg('rack-make-no-rack');
  }
  const { slots, family, next } = g.instrument;
  if (!validName(name) || !validName(family)) return msg('rack-make-bad-name');
  const badSlot = msg('rack-make-bad-slot'), bad = msg('rack-make-bad-target');
  if (!Array.isArray(slots) || !slots.length || slots.length > 8) return badSlot;
  if (next != null && (!Number.isSafeInteger(next) || next < 1)) return badSlot;
  if (!Array.isArray(g.moves) || !Array.isArray(g.wires) ||
      g.nodes.some(n => !n?.id || !root.S88Micro.NODES[n.type]) ||
      g.wires.some(w => !w?.from || !w.to)) return bad;
  const names = new Set(), used = new Set(), ids = new Set();
  for (const s of slots) {
    if (!validName(s?.name, 8) || /[.>/"\\]/.test(s.name) ||
        names.has(s.name.toLowerCase()) || used.has(s.slot) ||
        typeof s.id !== 'string' || !/^k\/[1-9]\d{0,9}$/.test(s.id) ||
        ids.has(s.id)) return badSlot;
    if (s.start != null && !(Number.isFinite(s.start) && s.start >= 0 && s.start <= 100)) {
      return badSlot;
    }
    if (!g.moves.some(m => m?.slot === s.slot)) return bad;
    used.add(s.slot);
    ids.add(s.id);
    names.add(s.name.toLowerCase());
  }
  const keys = new Set(), list = controls(g);
  for (const m of g.moves) {
    if (!m || !Number.isInteger(m.slot) || m.slot < 0 || m.slot >= SLOTS ||
        !Number.isFinite(m.lo) || !Number.isFinite(m.hi) || m.lo === m.hi ||
        ![0, 1].includes(Number(m.curve ?? 0))) return bad;
    const p = list.find(p => p.node === m.node && p.param === m.param);
    if (!p || p.why || keys.has(p.key)) return bad;
    if ([m.lo, m.hi].some(v => v < p.min / p.scale || v > p.max / p.scale)) return bad;
    keys.add(p.key);
  }
  return P().wants(g).short ? msg('rack-make-routes') : '';
}
/** what puts a preset's data on track T: { ops } or { error } @param {Song} song @param {number} t @param {HostPresetData} d @returns {{ ops: Op[], error?: string }} */
const presetOps = (song, t, d) => {
  const tr = song.tracks[t];
  if (!tr) return { error: 'No track', ops: [] };
  if (d.id === 'drums') { if (!Array.isArray(d.kit)) return { error: 'It has no kit', ops: [] }; return { ops: [O().replaceSound(['tracks', t, 'kit'], clone(d.kit).map(M().patch))].concat(tr.mode === 3 ? [] : [O().set(['tracks', t, 'mode'], 3)], tr.host ? [O().set(['tracks', t, 'host'], null)] : []) }; }
  if (d.id !== 'rack') { const ops = mountOps(song, t, d.id, d); return ops.length ? { ops } : { error: 'It cannot go on this track', ops }; }
  if (!d.graph || !Array.isArray(d.graph.nodes) || !Array.isArray(d.graph.wires)) return noRack();
  const error = checkFace(d.graph, d.name);
  if (error) return { error, ops: [] };
  if (!d.graph.instrument && d.name != null && !validName(d.name)) {
    return { error: msg('rack-make-bad-name'), ops: [] };
  }
  const e = R().entry(d.graph, d.name, d.about);
  if (e.error || !e.wave) return { error: e.error || 'It does not compile', ops: [] };
  const personal = (/** @type {Insert} */ q) => q && q.type !== 'OFF' && !brought(q);
  const keptIns = (tr.inserts || []).filter(personal);
  const effects = Array.isArray(d.inserts) && d.inserts.length &&
    (keptIns.length && !O().equal(keptIns, d.inserts.filter(personal)) || !d.joins && d.inserts.every(brought))
    ? clone(d.inserts.filter(brought)) : undefined;
  /** @type {RackBuilt} */
  const x = { t, graph: d.graph, name: e.name, entry: e, op: { live: 1, ...d.env }, patch: {}, inserts: [], len: 16, notes: [] };
  const ops = R().mountOps(song, t, x, { effects });
  if (!ops.length) return { error: 'The song holds 64 designs, and has them all', ops };
  const patchOp = ops.find(o => o.path[2] === 'patch');
  const p = patchOp && 'value' in patchOp ? patchOp.value : null, pOps = p?.ops;
  if (!p || !pOps) return noRack();
  if (d.graph.instrument) p.name = e.name;
  if (d.rack?.length) p.rack = clone(d.rack);
  if (d.cube && pOps[0]) {
    p.rackCube = 1;
    [pOps[0].pos, pOps[0].posY, pOps[0].posZ] = d.cube;
  }
  if (d.mod?.length) p.mod = clone(d.mod);
  if (d.level != null) p.level = d.level;
  if (d.gain != null) p.gain = d.gain;
  if (d.layers) {
    const primary = d.primary ?? 0, bad = noRack();
    if (!Array.isArray(d.layers) || !Number.isInteger(primary) || !pOps[primary]) return bad;
    if (primary && pOps[0]) { const tmp = pOps[0]; pOps[0] = pOps[primary]; pOps[primary] = tmp; }
    if (d.algo != null) p.algo = d.algo;
    const used = new Set([primary]);
    for (const layer of d.layers) {
      if (!layer?.voice || !Number.isInteger(layer.k) || !pOps[layer.k] ||
          used.has(layer.k)) return bad;
      const { k, graph, name } = layer;
      used.add(k);
      const voice = clone(layer.voice);
      pOps[k] = voice;
      if (!graph) continue;
      const why = checkFace(graph, name);
      if (why) return { error: why, ops: [] };
      const entry = R().entry(graph, name || '');
      if (entry.error || !entry.wave) return { error: entry.error || msg('rack-make-no-rack'), ops: [] };
      const table = R().install(O().applyAll(song, ops), entry, ops);
      if (!table) return bad;
      voice.table = table;
    }
  }
  if (d.graph.instrument && tr.host?.id === 'rack') {
    const clearIdx = ops.findIndex(o => o.path[2] === 'host');
    if (clearIdx >= 0) ops.splice(clearIdx, 1);
  }
  if (d.plays) {
    for (const k of PLAYS) s_(p, k, +(d.plays[k] ?? 0) || 0);
    const m = d.plays.mode ? 1 : 0;
    const had = ops.findIndex(o => o.path[2] === 'mode');
    if (had >= 0) ops.splice(had, 1);
    if (tr.mode !== m) ops.push(O().set(['tracks', t, 'mode'], m));
  }
  if (!effects && d.inserts && d.inserts.length) {
    const next = clone(d.inserts);
    if (next.length <= 15) {
      const grid = d.joins ? { inserts: next, joins: clone(d.joins) } : M().gridOf(tr, next);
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
/** @param {string} name @param {KeptInstrument | null} item */
function replace(name, item) {
  if (!validName(name)) return msg('rack-make-bad-name');
  const list = saved().filter(p => fold(p.name) !== fold(name));
  if (item) list.push(item);
  const error = store(list);
  if (!error) root.dispatchEvent?.(new CustomEvent('s88instruments'));
  return error;
}
const KEPT = 's88.instruments';
/** @type {KeptInstrument[] | undefined} */
let savedList;
const invalidateSaved = () => { savedList = undefined; };
root.addEventListener?.('s88instruments', invalidateSaved);
root.addEventListener?.('storage', (/** @type {StorageEvent} */ e) => { if (!e.key || e.key === KEPT) invalidateSaved(); });
const saved = () => {
  if (!savedList) {
    try {
      const raw = JSON.parse(root.localStorage?.getItem(KEPT) ?? memory);
      savedList = Array.isArray(raw) ? raw : [];
    }
    catch { return []; }
  }
  return savedList || [];
};
/** track T's instrument kept as NAME; what went wrong, or '' @param {Song} song @param {number} t @param {string} name */
function save(song, t, name) {
  const { item, error } = itemOf(song, t, name);
  return item ? replace(name, item) : error;
}
/** track T's instrument as it is kept @param {Song} song @param {number} t @param {string} name @param {object} [more] @param {(data: HostPresetData) => void} [change] */
function itemOf(song, t, name, more, change) {
  const a = at(song, t);
  if (!name || !a) return { error: 'No instrument to save' };
  const data = dataOf(atRest(song), t);
  if (!data) return { error: 'No instrument to save' };
  data.name = name;
  change?.(data);
  const family = data.graph?.instrument?.family;
  if (family) {
    const error = checkFace(data.graph, name);
    if (error) return { error };
    if (g_(root, 'S88Library')?.find(name)) return { error: msg('rack-make-reserved') };
  } else if (!validName(name)) return { error: msg('rack-make-bad-name') };
  return { item: { name, id: a.id, ...(family ? { family } : {}), ...more, src: script(data) }, error: '' };
}
/** a studio's state kept as NAME, on no track */
const saveState = (/** @type {string} */ name, /** @type {string} */ id, /** @type {unknown} */ state) => { const d = get(id); return keepOne(name, id, script({ id, v: d?.v ?? 1, name, state })); };
const forget = (/** @type {string} */ name) => store(saved().filter(p => fold(p.name) !== fold(name)));
/** @param {string} name @param {string} id @param {string} src */
const keepOne = (name, id, src) => replace(name, { name, id, src });
function store(/** @type {KeptInstrument[]} */ list) {
  try {
    if (!root.localStorage && !root.document?.head) memory = JSON.stringify(list);
    else root.localStorage.setItem(KEPT, JSON.stringify(list));
    invalidateSaved();
    return '';
  } catch { return msg('rack-make-full'); }
}

const api = {
  knob, nativeFace, checkFace, kept: keptItem, replace, face, main, panelParams, draft, make, target,
  saved, save, itemOf, dataOf, script, brought, saveState, forget, SLOTS,
  rackIn, effectOf, effectNames, define, defs: () => { later?.brings('hosts'); return [...defs.values()]; }, known, get, at, mountOps,
  takeOffOps, stateOps, soundOps, overwritesRecording, params, assignOps, slotFor, releaseOps, setOps, setMany, fromNorm,
  LANE_STEP, toNorm, automation, slotNames, hosted, expand, printOutputs, strip, keysOf, partOf, noteOf, write, read,
  presetOps
};
root.S88Hosts = api;
if (root.S88) root.S88.hosts = api; // (the bridge sends the engine what expand() makes of a song)
})(typeof window !== 'undefined' ? window : globalThis);
