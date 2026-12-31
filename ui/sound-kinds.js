// THE KINDS OF SOUND a track can have: MODEL, CUBE, SAMPLE, AUDIO, STUDIO, VOICE. The buttons at the start of a
// track's sound row, the menu beside them, and the console's `kind`. A track has one kind at a time, read from what it
// plays. The rule is RULE and the lines under it, here and nowhere else (docs/ARCHITECTURE.md).
// NEURON authoring is retired (SDK piece 10); legacy Neural 9 / ddsp patches fall back under MODEL for read-only playback.
//   kindOf(song, t)          the kind of track T
//   items(t, kind)           the library's sounds of that kind, for track T
//   await pick(t, kind)      T made that kind: the sound it last had of it, or the kind's first. One undo step; notes stay
//   await load(t, item)      a sound of the library put on T. One undo step
// Defines window.S88SoundKinds (and module.exports in node).
(function (root) {
'use strict';
const msg = (root.S88L10n || require('./lib/l10n/index.js')).t;
const KINDS = [
  { id: 'MODEL', icon: 'T_PHYS', get tip() { return msg('model-lab-title'); }, first: 'patches:grand-piano-model', drums: 'kits:boom-kit' },
  { id: 'CUBE', icon: 'T_TABLE', get tip() { return msg('sound-kinds-waves-and-cubes-of-waves-to'); }, first: 'waves:analog-cube' },
  { id: 'SAMPLE', icon: 'T_SAMPLE', get tip() { return msg('sound-kinds-recordings-played-by-the-notes'); }, first: 'patches:grand-piano-sampled', drums: 'kits:standard-kit-sampled' },
  { id: 'AUDIO', icon: 'T_AUDIO', get tip() { return msg('sound-kinds-recordings-and-sound-files-on-the'); }, first: 'recordings:seashore', drums: 'recordings:seashore' },
  { id: 'STUDIO', icon: 'T_RACK', get tip() { return msg('sound-kinds-racks-and-studios-each-with-a'); }, first: 'racks:cabinet-15' },
  { id: 'VOICE', icon: 'T_VOICE', get tip() { return msg('sound-kinds-singers-and-speakers-for-the-words'); }, first: 'voices:vox-ml-tenor' },
];
const PLUGIN_KIND = { id: 'PLUGIN', icon: 'T_RACK', get tip() { return msg('plugins-host-native-clap-au-or-vst3'); }, first: '' };
const IDS = KINDS.map(k => k.id);
const allKinds = () => (root.S88?.hosting ? [...KINDS, PLUGIN_KIND] : KINDS);
/** @param {string} id */
const get = id => (id === 'PLUGIN' && root.S88?.hosting ? PLUGIN_KIND : KINDS.find(k => k.id === id) || null);

// ======================================================================= THE RULE
// A sound is filed by its loudest source. What has none of these types is worked out by a model or a formula: MODEL.
const RULE = { VOICE: 'VOICE', SAMPLE: 'SAMPLE', TABLE: 'CUBE', OSC: 'CUBE', PD: 'CUBE', VECTOR: 'CUBE' };
// Legacy four-voice ddsp patches fall back under MODEL for read-only playback.
const layers = p => root.S88?.layers?.(p) || p?.ops || [];
const layered = p => layers(p).some(o => o && o.type === 'BUILT' && o.inst && (o.inst.parts || []).some(q => q && q.kind === 'ddsp'));
/** the source heard most: its place among the operators (the first of equals), -1 when all are off */
const mainOp = p => { let k = -1; const ops = layers(p); ops.forEach((o, i) => { if (o && o.type && o.type !== 'OFF' && (k < 0 || (o.level ?? 100) > (ops[k].level ?? 100))) k = i; }); return k; };
const kindOfPatch = p => { if (p?.instrument) return 'MODEL'; const k = mainOp(p); return layered(p) || k < 0 ? 'MODEL' : RULE[layers(p)[k].type] || 'MODEL'; };
// A kit is SAMPLE when most of its pads are recordings, else MODEL.
const kindOfKit = kit => ((kit || []).filter(p => kindOfPatch(p) === 'SAMPLE').length * 2 > (kit || []).length ? 'SAMPLE' : 'MODEL');
/** a track's kind. A clip track is AUDIO, a hosted instrument track (when hosting is enabled) is PLUGIN, and one that plays a rack or a studio is STUDIO, before its patch is looked at */
const kindOf = (song, t) => {
  const tr = song && song.tracks && song.tracks[t]; if (!tr) return 'MODEL';
  if (root.S88?.hosting && Array.isArray(tr.extPlugins) && tr.extPlugins.some((/** @type {{ isInstrument?: boolean } | null | undefined} */ p) => p && p.isInstrument)) return 'PLUGIN';
  if (tr.mode === 4) return 'AUDIO'; if (tr.mode === 3) return kindOfKit(tr.kit);
  return root.S88Hosts && root.S88Hosts.at(song, t) ? 'STUDIO' : kindOfPatch(tr.patch);
};
// The library's lists. A recording with a pitch is an instrument for the keys; a hit or a found sound goes on the timeline.
const HITS = ['DRUM', 'PERC', 'FOUND'];
const kinds = {rack:'STUDIO',analog:'CUBE',cubic:'CUBE',fm:'MODEL',sampler:'SAMPLE',voice:'VOICE',drums:'MODEL',model:'MODEL'};
const starters = () => Object.values(window.S88InstrumentKit?.instrumentRegistry || {}).filter(e=>e.seed || e.id === 'concert-grand')
  .map(e => ({id:'instruments:'+e.id,kind:'instruments',ref:e.id,home:e.preview,family:e.family,name:root.S88L10n.fromKey(e.spec.title || e.id)}));
const LISTS = {
  instruments: (/** @type {{family:keyof kinds}} */ i) => kinds[i.family],
  patches: (i, o) => kindOfPatch(o.preset(i)), kits: (i, o) => kindOfKit(o.preset(i).kit),
  voices: () => 'VOICE', racks: () => 'STUDIO', drones: () => 'STUDIO', gm: () => 'MODEL', waves: () => 'CUBE',
  recordings: (i, o) => (HITS.includes(o.cat(i.ref)) ? 'AUDIO' : 'SAMPLE'),
};
// The lists that are not sounds for a track: effects, phrases, parts of a sound, and retired Neural 9 catalogs.
const NOT_SOUNDS = ['fx', 'inserts', 'chains', 'effects', 'wear', 'mangles', 'grooves', 'ops', 'programs', 'recipes'];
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
/** what track T plays now, to be put back */
const had = (s, t) => {
  const tr = s.tracks[t];
  /** @type {{ mode: number, extPlugins?: unknown, patch?: unknown, host?: unknown, vec?: unknown[], rack?: { op: number, name: string, about: string, graph: unknown }, brought?: unknown[] }} */
  const out = { mode: tr.mode };
  if (Array.isArray(tr.extPlugins) && tr.extPlugins.length) out.extPlugins = clone(tr.extPlugins);
  if (tr.mode === 4) return { ...out, clips: tr.clips || [], comps: tr.comps || [] }; if (tr.mode === 3) return { ...out, kit: tr.kit, name: tr.name };
  out.patch = tr.patch; if (tr.host) out.host = tr.host; if (tr.vecOn) out.vec = [tr.vecOn, tr.vecX, tr.vecY, tr.vecOrbit];
  const a = H() && H().at(s, t); if (a && a.kind === 'rack') { const e = s.micro[a.design]; out.rack = { op: a.op || 0, name: e.name, about: e.about, graph: e.graph }; const own = (tr.inserts || []).filter(H().brought); if (own.length) out.brought = own; } // (its design: another rack may take its place in the song)
  return out;
};
/** what track T keeps of its kinds when it goes to KIND: the sound it is on, and not KIND's */
const keeping = (s, t, kind) => { const { [kind]: gone, ...rest } = s.tracks[t].kindWas || {}; void gone; return { ...rest, [kindOf(s, t)]: clone(had(s, t)) }; };

// ======================================================================= the library's sounds
/** what the page lends: act(action), hear(t), changed(), kits(), patches(), program(item) -> { patch, vec }, say(text) */
let studio = null;
const lib = () => root.S88Library, lists = o => (o.kind === 'kits' ? studio.kits() : studio.patches()) || [];
const look = { preset: i => { const p = lib().named(lists(i), i.name) || {}; return i.kind === 'kits' ? p : p.patch || p; }, cat: ref => { const x = (M().samples || []).find(q => q && (q.group || q.name) === ref); return x ? x.cat : ''; } };
const loaded = () => !!(studio && lib().items().length && studio.patches() && studio.kits());
/** the library's sounds of KIND for track T: kits for a drum track, the rest for the others */
/** @param {number} t @param {string} kind */
function items(t, kind) {
  if (!loaded()) return []; const drums = isDrums(song().tracks[t]) && kind !== 'AUDIO';
  const picks = starters().filter(i => kinds[i.family] === kind && (i.family === 'drums') === drums);
  return [...picks, ...(kind === 'VOICE' ? VOICES : []), ...lib().items().filter(i => (i.kind === 'kits') === drums && kindOfItem(i, look) === kind)];
}
const find = (/** @type {string} */ id) => starters().find(v => v.id === id) || VOICES.find(v => v.id === id) || lib().get(id);
const sung = i => M().op({ type: 'VOICE', ...i.op, level: 100, diction: 78, effort: 60, singRing: 24, env: { a: 10, d: 400, s: 88, r: 280 } });
const plain = (name, op) => M().patch({ name: name.slice(0, 24), algo: 11, filter: 0, cut: 127, ops: [op] });
/** each list's items as what `sound.put` takes */
const make = {
  instruments: (/** @type {{ref:string}} */ i) => {
    const entry = window.S88InstrumentKit.instrumentRegistry[i.ref];
    if (!entry) throw Error('Unknown instrument');
    return {patch:{instrument:window.S88InstrumentKit.createInstrument(entry.spec)}};
  },
  patches: i => { const p = lib().named(studio.patches(), i.name); return { patch: { ...clone(p.patch || p), name: i.name } }; },
  kits: i => ({ kit: clone(lib().named(studio.kits(), i.name).kit) }),
  voices: i => ({ patch: { ...plain(i.name, sung(i)), width: i.op.choir > 1 ? 70 : 40 } }),
  waves: i => ({ patch: plain(i.name, M().op({ type: 'TABLE', table: i.ref, pos: 64, posY: 64, posZ: 64, env: { a: 4, d: 500, s: 90, r: 300 } })) }),
  gm: i => ({ patch: root.S88GmTable.patch(i.ref - 1, { patches: studio.patches(), name: i.name }) }),
  recordings: async i => (kindOfItem(i, look) === 'AUDIO' ? { clips: [await clip(i)], add: true }
    : { patch: plain(i.name, M().op({ type: 'SAMPLE', sample: i.ref, env: { a: 2, d: 1500, s: 90, r: 250 } })) }),
  drones: i => { const d = H().get('drone'); return { patch: null, host: { id: 'drone', v: d.v, name: i.name.slice(0, 24), notes: d.notes || 'KEYS', state: clone(root.S88DroneVoices.preset(i.ref)) } }; },
};
let cardIs = null; const card = () => cardIs || (cardIs = root.fetch('cards/gm.json').then(r => r.json()).catch(e => { cardIs = null; throw e; }));
/** a recording of the library played whole by a key, at its own pitch at its own key: the patch, as edits of a song */
const whole = (name, ref) => () => [O().replaceSound(['tracks', 0, 'patch'], hit(name, ref))];
const hit = (name, ref) => plain(name, M().op({ type: 'SAMPLE', sample: ref, env: { a: 0, d: 3000, s: 100, r: 250 } }));
const takes = new Map();
/** a recording of the library as a clip at the start: its sound is put with the song's own recordings the first time */
async function clip(i) {
  const x = M().samples.find(q => q && (q.group || q.name) === i.ref), T = root.S88Takes; let id = takes.get(i.ref);
  if (!id || !T.info(id)) { const data = await M().sampleData(x), two = new Float32Array(data.length * 2); data.forEach((v, k) => { two[k * 2] = two[k * 2 + 1] = v; }); id = await T.add({ name: i.name, rate: x.rate }, two); if (!(id > 0)) throw new Error('The recording could not be added'); takes.set(i.ref, id); }
  return { media: id, at: 0, lock: 0, bpm: song().bpm, name: i.name.slice(0, 40) };
}
/** the bar after the last of the CLIPS */
const endOf = (s, clips) => { const K = root.S88Clips, T = root.S88Takes, clock = K.clock(s, M().tempoMap(s)), take = { rate: id => (T.info(id) || {}).rate || 48000, len: id => (T.info(id) || {}).frames || 0 }; return Math.ceil(Math.max(0, ...clips.map(c => (T.info(c.media) ? K.geo(c, take, clock).end : c.at))) / 16 - 1e-6) * 16; };
/** a rack's script and its libraries, where there is no rack page to read them (the Synth Book) */
const PLAIN = { ready: async () => {}, fetchText: path => root.S88L.fetchText(path), lib: async n => await root.S88L.fetchText('spl/libraries/' + n + '.spl') || root.S88L.fetchText('spl/libraries/modular/' + n + '.spl') };
/** a rack built from its script; the notes it brings are left out */
async function rackOf(i) {
  const RS = S.rackLoader || PLAIN; await RS.ready(); const b = await root.S88Racks.run(await RS.fetchText('spl/racks/' + i.ref + '.spl'), { lib: RS.lib }); if (!b.ok) throw new Error(i.name + ': ' + b.error);
  return { built: b.built[0] };
}
/** library item I for track T, as what `sound.put` takes: a function of the song as it is when it is put there */
async function itemPut(t, i) {
  const { add, card: gm, ...w } = i.kind === 'racks' ? await rackOf(i) : await make[i.kind](i);
  return s => {
    const tr = s.tracks[t], sound = w.host ? { patch: tr.patch, host: w.host } : add && (tr.clips || []).length ? { clips: tr.clips.concat([{ ...w.clips[0], at: endOf(s, tr.clips) }]) } : w;
    if (!sound.patch) delete sound.patch;
    return { sound, ...(gm ? { card: true } : {}) };
  };
}
/** library item I for track T as the edits that put it there, for a song that is not the open one (the library's hearing song, ui/browse.js) */
async function itemOps(t, i) {
  const put = await itemPut(t, i);
  return s => { const w = put(s), tr = s.tracks[t]; return root.S88Hosts.soundOps(s, t, w.sound).concat(w.card && !(s.machine && s.machine.gm) ? [O().set(['machine'], { ...(s.machine || {}), gm: 1 })] : [], w.lyric && !String(tr.lyric || '').trim() ? [O().set(['tracks', t, 'lyric'], w.lyric)] : []); };
}
let turn = 0;
/** one job at a time: a later press wins, and one whose track has gone does nothing */
async function run(t, label, get, current = () => true) {
  const my = ++turn, s0 = song().id;
  try {
    const put = await get();
    // Building a rack can outlast the library that asked for it.
    if (!current() || my !== turn || song().id !== s0 || !song().tracks[t]) return false;
    if (!root.S88C.exec('sound.put', put(song()), { at: { track: t }, label })) throw new Error('That could not be put on this track'); if (root.S88Takes) root.S88Takes.sync(); studio.changed(t); return true;
  } catch (e) {
    if (current() && my === turn) studio.say(String(e && e.message || e));
    return false;
  }
}
/** the kinds track T can be: a drum track's notes are pads, which a kit or clips can follow */
const can = (tr, kind) => !isDrums(tr) || !!get(kind).drums;
async function pick(t, kind) {
  const tr = song().tracks[t], k = get(kind); if (!tr || !k || kindOf(song(), t) === kind) return false;
  if (!can(tr, kind)) { studio.say(msg('sound-kinds-no-drum-kits',{kind})); return false; }
  if (kindOf(song(), t) === 'PLUGIN' && M().hosting) {
    const capFn = Reflect.get(M(), 'capturePluginStates');
    if (typeof capFn === 'function') await capFn();
  }
  const curTr = song().tracks[t] || tr;
  const drums = isDrums(curTr), was = curTr.kindWas && curTr.kindWas[kind];
  const ok = await run(t, kind, async () => {
    if (kind === 'PLUGIN') {
      if (was && Array.isArray(was.extPlugins) && was.extPlugins.some((/** @type {{ isInstrument?: boolean | number } | null | undefined} */ p) => p && p.isInstrument)) {
        return (/** @type {Song} */ s) => ({ sound: clone(was), kept: keeping(s, t, kind), ...(was.name ? { name: was.name } : {}) });
      }
      const listed = M().host && typeof M().host.listPlugins === 'function' ? await M().host.listPlugins().catch(() => []) : [];
      const firstInst = Array.isArray(listed) ? listed.find((/** @type {S88PluginDescriptor | null | undefined} */ p) => p && !p.blacklisted && p.isInstrument) : null;
      if (!firstInst) throw new Error(msg('plugins-no-scanned-plugins-yet'));
      return (/** @type {Song} */ s) => ({
        sound: {
          mode: 0,
          extPlugins: [{
            slot: 0,
            uid: 'p' + (typeof Reflect.get(M(), 'newId') === 'function' ? Reflect.get(M(), 'newId')() : Math.random().toString(36).slice(2, 10)),
            pluginId: String(firstInst.pluginId || ''),
            name: String(firstInst.name || firstInst.pluginId || 'Plugin').slice(0, 64),
            vendor: String(firstInst.vendor || '').slice(0, 64),
            bundlePath: String(firstInst.bundlePath || '').slice(0, 256),
            ...(firstInst.fileOrIdentifier ? { fileOrIdentifier: String(firstInst.fileOrIdentifier).slice(0, 256) } : {}),
            ...(Number.isInteger(firstInst.uniqueId) && firstInst.uniqueId !== 0 ? { uniqueId: firstInst.uniqueId } : {}),
            ...(Number.isInteger(firstInst.deprecatedUid) && firstInst.deprecatedUid !== 0 ? { deprecatedUid: firstInst.deprecatedUid } : {}),
            format: String(firstInst.format || 'CLAP').toUpperCase(),
            isInstrument: 1,
            bypass: 0,
            latencySamples: firstInst.latencySamples || 0,
            macros: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
            macroNames: ['Macro 1', 'Macro 2', 'Macro 3', 'Macro 4', 'Macro 5', 'Macro 6', 'Macro 7', 'Macro 8'],
            frozenMediaId: 0,
            frozenName: '',
            preferFreeze: 0,
            state: 'Live',
          }],
        },
        kept: keeping(s, t, kind),
      });
    }
    if (was) return s => ({ sound: clone(was), kept: keeping(s, t, kind), ...(was.name ? { name: was.name } : {}) });
    if (!loaded()) await studio.ready(); const i = find(drums ? k.drums : k.first), put = await itemPut(t, i);
    return s => ({ ...put(s), kept: keeping(s, t, kind), ...(i.kind === 'kits' ? { name: titled(i) } : {}) }); // (a kit's name is its track's: it has no other)
  });
  if (ok) studio.hear(t); return ok;
}
// (a track is named in capitals, as the composer names them: the mix reads BASS, PAD, KEYS in it)
const titled = i => i.name.toUpperCase().slice(0, 24);
async function load(t, i, current) {
  if (i.kind === 'recipes') { studio.part(t, i); return true; } // (a part goes into the voice in hand)
  const ok = await run(t, 'LOAD ' + i.name.toUpperCase(), async () => {
    const put = await itemPut(t, i);
    return s => ({ ...put(s), ...(kindOfItem(i, look) === 'AUDIO' ? {} : { name: titled(i) }) });
  }, current);
  if (ok) studio.hear(t); return ok;
}
/** the name on the menu: the sound T plays */
function nameOf(s, t) {
  const tr = s.tracks[t]; if (tr.mode === 4) { const n = (tr.clips || []).length; return n === 1 ? tr.clips[0].name || '1 clip' : n ? n + ' clips' : 'No clips'; }
  if (tr.mode === 3) { const k = studio && studio.kits() && lib().named(studio.kits(), tr.name); return k ? k.name : 'Drum kit'; }
  return (root.S88Hosts && root.S88Hosts.at(root.S88.song, t) || {}).name || (tr.patch && tr.patch.name) || '';
}

const S = { starters, KINDS, PLUGIN_KIND, allKinds, IDS, LISTS, NOT_SOUNDS, VOICES, layered, mainOp, hit, whole, clip, kindOfPatch, kindOfKit, kindOf, kindOfItem, isDrums, had, itemOps, items, can, pick, load, nameOf, connect: o => { studio = o; } };
/** the library's kits of one drum machine (os/core/drum-machines.js) */
S.machineKits = m => ((studio && studio.kits()) || []).filter(p => p.kit && (root.S88DrumMachines.of({ mode: 3, kit: p.kit }) || {}).id === m.id);
root.S88SoundKinds = S;
if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
