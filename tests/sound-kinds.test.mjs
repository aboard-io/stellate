// THE KINDS OF SOUND (ui/sound-kinds.js): every sound in the library is one kind's, none is left out, and a track goes from
// kind to kind and back with its notes, one undo step a time.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { M, Doc, C, Hosts, O, clone } from './hosts-kit.mjs';
const read = f => JSON.parse(readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8'));
await import('../ui/sound-kinds.js');
const K = window.S88SoundKinds, lib = read('presets/library.json'), patches = read('presets/patches.json'), kits = read('presets/kits.json'), samples = read('samples.json');
const recs = samples.samples || samples, cats = new Map(recs.map(x => [x.group || x.name, x.cat]));
assert.deepEqual(K.IDS, ['MODEL', 'CUBE', 'SAMPLE', 'AUDIO', 'STUDIO', 'VOICE']);

// ---- no sound without a kind, none with two, no list that nobody has decided on
const named = (list, n) => list.find(p => p.name === n), look = { preset: i => { const p = named(i.kind === 'kits' ? kits : patches, i.name); assert(p, i.id + ' is not in its file'); return i.kind === 'kits' ? p : p.patch || p; }, cat: r => { assert(cats.has(r), r + ' is no recording'); return cats.get(r); } };
const count = Object.fromEntries(K.IDS.map(k => [k, 0])); let sounds = 0;
for (const list of new Set(lib.items.map(i => i.kind))) assert(!!K.LISTS[list] !== K.NOT_SOUNDS.includes(list), 'the list ' + list + ' must be in LISTS or in NOT_SOUNDS, not both');
for (const i of lib.items) { const k = K.kindOfItem(i, look); if (K.NOT_SOUNDS.includes(i.kind)) { assert.equal(k, ''); continue; } ++sounds; assert(k in count, i.id + ' has no kind'); ++count[k]; }
assert(K.IDS.every(k => count[k] > 5), 'a kind with next to nothing in it: ' + JSON.stringify(count));
const racks = new Set(read('spl/racks.json').racks.map(r => r.id)); for (const i of lib.items) if (i.kind === 'racks') assert(racks.has(i.ref), i.id + ' is in no cabinet'); // (the menu of STUDIO reads that file)
// ---- the menus together hold each of them once
C.hear = () => {}; window.S88Library.use(lib); M.samples = recs;
K.connect({ ready: async () => {}, patches: () => patches, kits: () => kits, program: async i => ({ patch: M.patch({ name: i.name }) }), part() {}, act() {}, hear() {}, changed() {}, say: t => { throw new Error(t); } });
const mel = M.song.tracks.findIndex(t => t.mode < 2), dr = M.song.tracks.findIndex(t => t.mode === 3); assert(mel >= 0 && dr >= 0);
const menu = t => K.IDS.flatMap(k => K.items(t, k).map(i => i.id)), all = menu(mel).concat(K.items(dr, 'MODEL').map((/** @type {{ id: string }} */ i) => i.id), K.items(dr, 'SAMPLE').map(i => i.id));
assert.equal(new Set(all).size, all.length); const starters = K.starters();
assert.equal(all.length, sounds + K.VOICES.length + starters.length);
const expected = [...lib.items.filter((/** @type {{kind: string}} */ i) => !K.NOT_SOUNDS.includes(i.kind)), ...K.VOICES, ...starters];
assert.deepEqual(new Set(all), new Set(expected.map(i => i.id)));
for (const i of starters) {
  const kind = K.kindOfItem(i, look);
  assert(K.items(i.family === 'drums' ? dr : mel, kind).some((/** @type {{id: string}} */ x) => x.id === i.id), i.id);
}
for (const k of K.KINDS) for (const id of [k.first, k.drums]) if (id) assert(all.includes(id), id + ', the first ' + k.id);

// ---- every preset, loaded, lights the kind it is filed under
const kindOn = (t, w) => { const s = clone(M.song); s.tracks[t] = Object.assign(s.tracks[t], w); return K.kindOf(s, t); };
for (const i of K.IDS.flatMap(k => K.items(mel, k).filter(x => x.kind === 'patches').map(x => [k, x]))) assert.equal(kindOn(mel, { patch: M.patch(clone(look.preset(i[1]))) }), i[0], i[1].id);

// ---- there and back
const notes = () => JSON.stringify(M.song.tracks[mel].patterns), before = clone(M.song.tracks[mel]), was = notes(), from = K.kindOf(M.song, mel), len = Doc.history.length;
for (const k of ['SAMPLE', 'VOICE', 'CUBE'].filter(x => x !== from)) {
  const n = Doc.history.length, had = JSON.stringify(M.song.tracks[mel]);
  assert.equal(await K.pick(mel, k), true); assert.equal(K.kindOf(M.song, mel), k); assert.equal(notes(), was); assert.equal(Doc.history.length, n + 1);
  Doc.undo(); assert.equal(JSON.stringify(M.song.tracks[mel]), had); Doc.redo(); assert.equal(K.kindOf(M.song, mel), k);
}
assert(Doc.history.length > len);
assert.equal(await K.pick(mel, 'SAMPLE'), true); M.song.tracks[mel].kindWas.CUBE && assert(!M.song.tracks[mel].kindWas.SAMPLE);
await K.pick(mel, from); assert.deepEqual(M.song.tracks[mel].patch, before.patch); assert.equal(M.song.tracks[mel].name, before.name); assert.equal(notes(), was);
// a drum track has kits of two kinds, and refuses the ones that have none
for (const k of ['CUBE', 'STUDIO', 'VOICE']) assert(!K.can(M.song.tracks[dr], k)); assert(K.can(M.song.tracks[dr], 'AUDIO'));
// what the engine gives back has no word of the other kinds: the song keeps them
const back = clone(M.song); back.tracks.forEach(t => delete t.kindWas); assert.deepEqual(Hosts.strip(back, M.song).tracks[mel].kindWas, M.song.tracks[mel].kindWas);
console.log('sound kinds: ' + sounds + ' sounds, each of one kind: ' + K.IDS.map(k => k + ' ' + count[k]).join(', '));


{ // A track can still own recordings when the player changed its mode.
  const was = Reflect.get(window,'S88Takes'), data = M.sampleData;
  try {
    Reflect.set(window,'S88Takes',{info:()=>({rate:48000,frames:48000}),add:async()=>9});
    Reflect.set(M,'sampleData',async()=>new Float32Array(48000));
    const item=lib.items.find((/** @type {{kind:string}} */ i)=>i.kind==='recordings' && K.kindOfItem(i,look)==='AUDIO');
    const put=await K.itemOps(mel,item);
    for (const mode of [0,1,2,3,4]) {
      const s=clone(M.song), clips=[{media:1,at:0}];
      Object.assign(s.tracks[mel],{mode,clips});
      const next=O.applyAll(s,put(s)).tracks[mel];
      assert.equal(next.clips.length,2,'append in mode '+mode);
      assert.deepEqual(next.clips[0],clips[0]);
      assert.equal(next.clips[1].media,9);
      assert.equal(next.clips[1].at,16);
    }
  } finally {
    Reflect.set(window,'S88Takes',was);
    Reflect.set(M,'sampleData',data);
  }
}
process.exit(0);
