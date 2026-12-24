// THE KINDS OF SOUND a track can have: NEURON, CUBE, SAMPLE, AUDIO, STUDIO, VOICE. The six buttons at the start of a
// track's sound row, the menu beside them, and the console's `kind`. A track has one kind at a time, read from what it
// plays. The rule is RULE and the lines under it, here and nowhere else (docs/ARCHITECTURE.md).
//   kindOf(song, t)          the kind of track T
//   items(t, kind)           the library's sounds of that kind, for track T
//   await pick(t, kind)      T made that kind: the sound it last had of it, or the kind's first. One undo step; notes stay
//   await load(t, item)      a sound of the library put on T. One undo step
// Defines window.S88SoundKinds (and module.exports in node).
(function (root) {
'use strict';
const KINDS = [
  { id: 'NEURON', icon: 'T_PHYS', tip: 'Models, FM, grains, and four voices mixed', first: 'programs:tine-piano-neural', drums: 'kits:boom-kit' },
  { id: 'CUBE', icon: 'T_TABLE', tip: 'Waves, and cubes of waves to move through', first: 'waves:analog-cube' },
  { id: 'SAMPLE', icon: 'T_SAMPLE', tip: 'Recordings played by the notes', first: 'patches:grand-piano-sampled', drums: 'kits:standard-kit-sampled' },
  { id: 'AUDIO', icon: 'T_AUDIO', tip: 'Recordings and sound files on the timeline. The notes stay, and wait', first: 'recordings:seashore', drums: 'recordings:seashore' },
  { id: 'STUDIO', icon: 'T_RACK', tip: 'Racks and studios, each with a page of its own', first: 'racks:cabinet-15' },
  { id: 'VOICE', icon: 'T_VOICE', tip: 'Singers and speakers, for the words of the track', first: 'voices:vox-ml-tenor' },
];
const IDS = KINDS.map(k => k.id), get = id => KINDS.find(k => k.id === id) || null;

// ======================================================================= THE RULE
// A sound is filed by its loudest source. What has none of these types is worked out by a model or a formula: NEURON.
const RULE = { VOICE: 'VOICE', SAMPLE: 'SAMPLE', TABLE: 'CUBE', OSC: 'CUBE', PD: 'CUBE', VECTOR: 'CUBE' };
// Four mixed voices are NEURON whatever is in them: a cube or a sample inside one does not move it.
const layered = p => !!p && (p.ops || []).some(o => o && o.type === 'BUILT' && o.inst && (o.inst.parts || []).some(q => q && q.kind === 'ddsp'));
/** the source heard most: its place among the operators (the first of equals), -1 when all are off */
const mainOp = p => { let k = -1; ((p && p.ops) || []).forEach((o, i) => { if (o && o.type && o.type !== 'OFF' && (k < 0 || (o.level ?? 100) > (p.ops[k].level ?? 100))) k = i; }); return k; };
const kindOfPatch = p => { const k = mainOp(p); return layered(p) || k < 0 ? 'NEURON' : RULE[p.ops[k].type] || 'NEURON'; };
// A kit is SAMPLE when most of its pads are recordings, else NEURON.
const kindOfKit = kit => ((kit || []).filter(p => kindOfPatch(p) === 'SAMPLE').length * 2 > (kit || []).length ? 'SAMPLE' : 'NEURON');
/** a track's kind. A clip track is AUDIO, and one that plays a rack or a studio is STUDIO, before its patch is looked at */
const kindOf = (song, t) => {
  const tr = song && song.tracks && song.tracks[t]; if (!tr) return 'NEURON';
  if (tr.mode === 4) return 'AUDIO'; if (tr.mode === 3) return kindOfKit(tr.kit);
  return root.S88Hosts && root.S88Hosts.at(song, t) ? 'STUDIO' : kindOfPatch(tr.patch);
};
// The library's lists. A recording with a pitch is an instrument for the keys; a hit or a found sound goes on the timeline.
const HITS = ['DRUM', 'PERC', 'FOUND'];
const LISTS = {
  patches: (i, o) => kindOfPatch(o.preset(i)), kits: (i, o) => kindOfKit(o.preset(i).kit),
  programs: () => 'NEURON', recipes: () => 'NEURON', voices: () => 'VOICE', racks: () => 'STUDIO', drones: () => 'STUDIO', gm: () => 'SAMPLE', waves: () => 'CUBE',
  models: i => (/^classic/.test(i.ref) ? 'CUBE' : /^singer/.test(i.ref) ? 'VOICE' : 'NEURON'), recordings: (i, o) => (HITS.includes(o.cat(i.ref)) ? 'AUDIO' : 'SAMPLE'),
};
// The lists that are not sounds for a track: effects, phrases, and parts of a sound.
const NOT_SOUNDS = ['fx', 'inserts', 'chains', 'effects', 'wear', 'mangles', 'grooves', 'ops'];
/** a library item's kind; '' for one that is not a track's sound. O: { preset(item), cat(recording's name) } */
const kindOfItem = (item, o) => (LISTS[item.kind] ? LISTS[item.kind](item, o) : '');

// The voice engines (Speech.h SingEngine), which the library does not list.
const VOICES = [
  ['VOX-ML alto', 'Neural', 4, 2, 1, 1], ['VOX-ML bass', 'Neural', 4, 0, 1, 1], ['VOX-ML choir', 'Neural', 4, 2, 1, 4], ['VOX-ML soprano', 'Neural', 4, 3, 1, 1], ['VOX-ML speech', 'Neural', 4, 1, 9, 1], ['VOX-ML tenor', 'Neural', 4, 1, 1, 1],
  ['Sung lyric', 'Sung', 5, 1, 1, 1], ['Sung choir', 'Sung', 5, 2, 0, 4], ['Cube vowel', 'Sung', 3, 2, 0, 2],
  ['Klatt speech', 'Speech', 0, 1, 9, 1], ['Klatt choir', 'Speech', 0, 2, 0, 4], ['Tube tract', 'Speech', 1, 1, 0, 1], ['FOF grains', 'Speech', 2, 2, 0, 2],
].map(([name, group, engine, voiceType, style, choir]) => ({ id: 'voices:' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), kind: 'voices', name, family: 'Voice', group, op: { engine, voiceType, style, choir } }));

// ======================================================================= what a track had
// Each track keeps, at `kindWas`, the sound it last had of every kind it is not on now.
const M = () => root.S88, O = () => root.S88Ops, Doc = () => root.S88Doc, H = () => root.S88Hosts, song = () => M().song;
const clone = x => JSON.parse(JSON.stringify(x));
/** whether its notes are pads: a drum track, or an audio track that was one */
const isDrums = tr => !!tr && (tr.mode === 3 || (tr.mode === 4 && Object.values(tr.kindWas || {}).some(k => k && k.mode === 3)));
// (the springs and the repeats a cabinet brings: they go with it, as in os/core/racks.js mountOps)
const brought = q => !!q && (q.type === 'SPRING' || q.type === 'BBD');
/** what track T plays now, to be put back */
const had = (s, t) => {
  const tr = s.tracks[t], out = { mode: tr.mode };
  if (tr.mode === 4) return { ...out, clips: tr.clips || [], comps: tr.comps || [] }; if (tr.mode === 3) return { ...out, kit: tr.kit, name: tr.name };
  out.patch = tr.patch; if (tr.host) out.host = tr.host; if (tr.vecOn) out.vec = [tr.vecOn, tr.vecX, tr.vecY, tr.vecOrbit];
  const a = H() && H().at(s, t); if (a && a.kind === 'rack') { const e = s.micro[a.design]; out.rack = { op: a.op || 0, name: e.name, about: e.about, graph: e.graph }; const own = (tr.inserts || []).filter(brought); if (own.length) out.brought = own; } // (its design: another rack may take its place in the song)
  return out;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** the ops that give track T a sound W: { mode?, patch | kit | clips, host?, rack?, vec? } */
function soundOps(s, t, w) {
  const tr = s.tracks[t], ops = [], set = (k, v) => { if (!same(tr[k], v)) ops.push(O().set(['tracks', t, k], v)); };
  const on = H() && H().at(s, t), was = tr.inserts || [];
  if (!w.rack && (w.patch || w.kit || w.clips) && on && on.kind === 'rack' && was.some(brought)) set('inserts', was.filter(q => !brought(q)));
  if (w.brought) set('inserts', w.brought.concat(was.filter(q => q && q.type !== 'OFF' && !brought(q))).slice(0, 3));
  if (w.clips) { set('mode', 4); set('clips', w.clips); if (w.comps && w.comps.length) set('comps', w.comps); return ops; }
  if ((tr.clips || []).length) set('clips', []); if ((tr.comps || []).length) set('comps', []);
  if (w.kit) { set('mode', 3); set('kit', w.kit); return ops; }
  let patch = w.patch;
  if (w.rack) {
    const { op, ...design } = w.rack, set1 = (s.tables || []).find(x => x.name === patch.ops[op].table), e = set1 && set1.design >= 0 && (s.micro || [])[set1.design];
    if (!e || !same(e.graph, w.rack.graph)) { // (its design has gone from the song: built again, under the name it is given now)
      const r = H().presetOps(s, t, { id: 'rack', ...design }), put = r.ops.find(o => o.path && o.path[2] === 'patch'); if (!put) return [];
      ops.push(...r.ops.filter(o => o !== put && !(o.path[0] === 'tracks' && o.path[2] !== 'patch'))); patch = clone(patch); patch.ops[op].table = put.value.ops[0].table;
    }
  }
  set('mode', w.mode ?? (tr.mode === 1 ? 1 : 0)); if (patch) set('patch', patch);
  if (w.host || tr.host) set('host', w.host || null);
  const v = w.vec || [0, tr.vecX, tr.vecY, tr.vecOrbit]; if (w.vec || tr.vecOn) ['vecOn', 'vecX', 'vecY', 'vecOrbit'].forEach((k, i) => { if (v[i] != null) set(k, v[i]); });
  return ops;
}
/** the sound the track is on kept, and KIND's taken out of what is kept */
const keepOps = (s, t, kind) => { const { [kind]: gone, ...rest } = s.tracks[t].kindWas || {}; void gone; return [O().set(['tracks', t, 'kindWas'], { ...rest, [kindOf(s, t)]: clone(had(s, t)) })]; };

// ======================================================================= the library's sounds
/** what the page lends: act(action), hear(t), changed(), kits(), patches(), program(item) -> { patch, vec }, say(text) */
let studio = null;
const lib = () => root.S88Library, lists = o => (o.kind === 'kits' ? studio.kits() : studio.patches()) || [];
const look = { preset: i => { const p = lib().named(lists(i), i.name) || {}; return i.kind === 'kits' ? p : p.patch || p; }, cat: ref => { const x = (M().samples || []).find(q => q && (q.group || q.name) === ref); return x ? x.cat : ''; } };
const loaded = () => !!(studio && lib().items().length && studio.patches() && studio.kits());
/** the library's sounds of KIND for track T: kits for a drum track, the rest for the others */
function items(t, kind) {
  if (!loaded()) return []; const drums = isDrums(song().tracks[t]) && kind !== 'AUDIO';
  return (kind === 'VOICE' ? VOICES : []).concat(lib().items().filter(i => (i.kind === 'kits') === drums && kindOfItem(i, look) === kind));
}
const find = id => VOICES.find(v => v.id === id) || lib().get(id);
const sung = i => M().op({ type: 'VOICE', ...i.op, level: 100, diction: 78, effort: 60, singRing: 24, env: { a: 10, d: 400, s: 88, r: 280 } });
const plain = (name, op) => M().patch({ name: name.slice(0, 24), algo: 11, filter: 0, cut: 127, ops: [op] });
let models = null;
/** each list's items as what soundOps takes */
const make = {
  patches: i => { const p = lib().named(studio.patches(), i.name); return { patch: { ...clone(p.patch || p), name: i.name } }; },
  kits: i => ({ kit: clone(lib().named(studio.kits(), i.name).kit) }),
  programs: i => studio.program(i), voices: i => ({ patch: { ...plain(i.name, sung(i)), width: i.op.choir > 1 ? 70 : 40 } }),
  models: async i => { models = models || root.S88ModelKit.build(root.S88SplBridge.meta, root.S88SplBridge.neural9Instrument); return { patch: plain(i.name, M().op(await models.models.find(m => m.id === i.ref).create())) }; },
  waves: i => ({ patch: plain(i.name, M().op({ type: 'TABLE', table: i.ref, pos: 64, posY: 64, posZ: 64, env: { a: 4, d: 500, s: 90, r: 300 } })) }),
  gm: async i => { const g = await card(), p = g.programs[i.ref - 1]; return { patch: { ...plain(i.name, M().op({ type: 'SAMPLE', sample: p.group, rrMode: 0, env: { ...p.env } })) }, card: true }; },
  recordings: async i => (kindOfItem(i, look) === 'AUDIO' ? { clips: [await clip(i)], add: true }
    : { patch: plain(i.name, M().op({ type: 'SAMPLE', sample: i.ref, env: { a: 2, d: 1500, s: 90, r: 250 } })) }),
  drones: i => { const d = H().get('drone'); return { patch: null, host: { id: 'drone', v: d.v, name: i.name.slice(0, 24), notes: d.notes || 'KEYS', state: clone(root.S88DroneVoices.preset(i.ref)) } }; },
};
let cardIs = null; const card = () => cardIs || (cardIs = root.fetch('cards/gm.json').then(r => r.json()).catch(e => { cardIs = null; throw e; }));
const takes = new Map();
/** a recording of the library as a clip at the start: its sound is put with the song's own recordings the first time */
async function clip(i) {
  const x = M().samples.find(q => q && (q.group || q.name) === i.ref), T = root.S88Takes; let id = takes.get(i.ref);
  if (!id || !T.info(id)) { const two = new Float32Array(x.data.length * 2); x.data.forEach((v, k) => { two[k * 2] = two[k * 2 + 1] = v; }); id = await T.add({ name: i.name, rate: x.rate }, two); if (!(id > 0)) throw new Error('The recording could not be added'); takes.set(i.ref, id); }
  return { media: id, at: 0, lock: 0, bpm: song().bpm, name: i.name.slice(0, 40) };
}
/** the bar after the last of the CLIPS */
const endOf = (s, clips) => { const K = root.S88Clips, T = root.S88Takes, clock = K.clock(s, M().tempoMap(s)), take = { rate: id => (T.info(id) || {}).rate || 48000, len: id => (T.info(id) || {}).frames || 0 }; return Math.ceil(Math.max(0, ...clips.map(c => (T.info(c.media) ? K.geo(c, take, clock).end : c.at))) / 16 - 1e-6) * 16; };
/** a rack's ops on track T, without the notes it brings */
async function rackOps(t, i) {
  const RS = root.S88RackStudio; await RS.ready(); const b = await root.S88Racks.run(await RS.fetchText('spl/racks/' + i.ref + '.spl'), { lib: RS.lib }); if (!b.ok) throw new Error(i.name + ': ' + b.error);
  return s => soundOps(s, t, {}).concat(root.S88Racks.mountOps(s, t, b.built[0], {}));
}
/** the ops of library item I on track T, as a function of the song as it is when they are sent */
async function itemOps(t, i) {
  if (i.kind === 'racks') return rackOps(t, i);
  const w = await make[i.kind](i);
  return s => {
    const tr = s.tracks[t]; if (w.host) return soundOps(s, t, { patch: tr.patch, host: w.host });
    const x = w.add && tr.mode === 4 && (tr.clips || []).length ? { clips: tr.clips.concat([{ ...w.clips[0], at: endOf(s, tr.clips) }]) } : w;
    return soundOps(s, t, x).concat(w.card && !(s.machine && s.machine.gm) ? [O().set(['machine'], { ...(s.machine || {}), gm: 1 })] : [], i.kind === 'voices' && !String(tr.lyric || '').trim() ? [O().set(['tracks', t, 'lyric'], 'la ah oh ee')] : []);
  };
}
let turn = 0;
/** one job at a time: a later press wins, and one whose track has gone does nothing */
async function run(t, label, get) {
  const my = ++turn, s0 = song().id;
  try { const ops = await get(); if (my !== turn || song().id !== s0 || !song().tracks[t]) return false; const list = ops(song()); if (!list.length) throw new Error('That could not be put on this track');
    if (!Doc().dispatch(list, { label })) throw new Error('That could not be put on this track'); if (root.S88Takes) root.S88Takes.sync(); studio.changed(t); return true;
  } catch (e) { studio.say(String(e && e.message || e)); return false; }
}
/** the kinds track T can be: a drum track's notes are pads, which a kit or clips can follow */
const can = (tr, kind) => !isDrums(tr) || !!get(kind).drums;
async function pick(t, kind) {
  const tr = song().tracks[t], k = get(kind); if (!tr || !k || kindOf(song(), t) === kind) return false;
  if (!can(tr, kind)) { studio.say(kind + ' has no drum kits'); return false; }
  const drums = isDrums(tr), was = tr.kindWas && tr.kindWas[kind];
  const ok = await run(t, kind, async () => {
    if (was) return s => keepOps(s, t, kind).concat(soundOps(s, t, clone(was)), was.name ? [O().set(['tracks', t, 'name'], was.name)] : []);
    if (!loaded()) await studio.ready(); const i = find(drums ? k.drums : k.first), ops = await itemOps(t, i);
    return s => keepOps(s, t, kind).concat(ops(s), i.kind === 'kits' ? [O().set(['tracks', t, 'name'], titled(i))] : []); // (a kit's name is its track's: it has no other)
  });
  if (ok) studio.hear(t); return ok;
}
// (a track is named in capitals, as the composer names them: the mix reads BASS, PAD, KEYS in it)
const titled = i => i.name.toUpperCase().slice(0, 24);
async function load(t, i) {
  if (i.kind === 'recipes') { studio.part(t, i); return true; } // (a part goes into the voice in hand)
  const ok = await run(t, 'LOAD ' + i.name.toUpperCase(), async () => { const ops = await itemOps(t, i); return s => ops(s).concat(kindOfItem(i, look) === 'AUDIO' ? [] : [O().set(['tracks', t, 'name'], titled(i))]); });
  if (ok) studio.hear(t); return ok;
}
/** the name on the menu: the sound T plays */
function nameOf(s, t) {
  const tr = s.tracks[t]; if (tr.mode === 4) { const n = (tr.clips || []).length; return n === 1 ? tr.clips[0].name || '1 clip' : n ? n + ' clips' : 'No clips'; }
  if (tr.mode === 3) { const k = studio && studio.kits() && lib().named(studio.kits(), tr.name); return k ? k.name : 'Drum kit'; }
  return (root.S88HostWindow && root.S88HostWindow.nameOn(t)) || (tr.patch && tr.patch.name) || '';
}

const S = { KINDS, IDS, LISTS, NOT_SOUNDS, VOICES, layered, mainOp, kindOfPatch, kindOfKit, kindOf, kindOfItem, isDrums, had, soundOps, keepOps, itemOps, items, can, pick, load, nameOf, connect: o => { studio = o; } };
/** the library's kits of one drum machine (os/core/drum-machines.js) */
S.machineKits = m => ((studio && studio.kits()) || []).filter(p => p.kit && (root.S88DrumMachines.of({ mode: 3, kit: p.kit }) || {}).id === m.id);
root.S88SoundKinds = S;
if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
