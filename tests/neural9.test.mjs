// Neural9 catalog and engine routing. No UI conversion, one held key or pad at a time.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(new URL('../ui/' + path, import.meta.url));
const window = {};
const fetch = async path => ({ ok: true, text: async () => read(path).toString() });
for (const file of ['os/core/spl.js', 'studio/lib/spl-bridge.js'])
  runInNewContext(read(file).toString(), { window, fetch, console, performance });
const spl = window.S88SplBridge;
await spl.ensureReady();
const { n9Recipes, n9SoundPresets, n9DrumKit, drumCircuits, n9Cores, physPresets } = spl.meta;
assert.equal(n9Cores.length, 12);
const unique = rows => {
  const keys = rows.map(({ name, sub, cat, ...params }) => JSON.stringify(params, (_key, v) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
  assert.equal(new Set(keys).size, rows.length);
};
unique(n9Recipes);
assert.deepEqual(Array.from(physPresets.filter(p=>p.kind==='PIANO'),p=>p.id),['piano_grand3']);
assert.equal(new Set(physPresets.map(p=>p.prog)).size,physPresets.length);
assert.equal(physPresets.find(p=>p.prog===132).id,'gtr_nylon');
unique(n9SoundPresets);
assert.equal(n9DrumKit.length, 8);
assert.equal(drumCircuits.length, 12);
for (const d of drumCircuits) {
  const matches = n9Recipes.filter(r => r.ca === 0 && r.cb === 0 && r.pa === d.prog && r.pb === d.prog);
  assert.equal(matches.length, 1, d.name);
  for (const k of ['name', 'matter', 'drive', 'uni', 'strike', 'bright', 'space']) assert.equal(matches[0][k], d[k], d.name);
}
assert.equal(n9DrumKit[5].uni, 30);
assert.equal(n9DrumKit[7].space, 20);
for (const r of n9Recipes.filter(r => r.pa >= 128 && r.pa <= 146 && r.pa === r.pb))
  assert.equal(r.name, physPresets.find(p=>p.prog===r.pa).name);
console.log('Unique Neural9 recipes and whole sounds, kit variants preserved');

const createEngine = createRequire(import.meta.url)('../ui/s88engine.js');
const wasmBinary = read('s88engine.wasm');
let e;
const put = bytes => {
  const ptr = e._malloc(bytes.length);
  e.HEAPU8.set(bytes, ptr);
  return ptr;
};
const str = s => put(Buffer.from(s + '\0'));
function call(name, ...args) {
  const cmd = str(name), data = str(JSON.stringify(args));
  const result = JSON.parse(e.UTF8ToString(e._s88_call(cmd, data)));
  e._free(cmd);
  e._free(data);
  return result;
}
const samples = read('samples.wav');
function init() {
  e._s88_init(48000, 128);
  const lib = str(read('samples.json').toString()), wav = put(samples);
  e._s88_load_library(lib, wav, samples.length);
  e._free(lib);
  e._free(wav);
}
const kits = JSON.parse(read('presets/kits.json'));
const sample = kits.flatMap(k => k.kit).find(p => p.ops[0].type === 'SAMPLE').ops[0];
const graph = await spl.neural9Instrument(1, 1, 81, 81);
assert.ok(graph.parts.some(p => p.kind === 'ddsp'));

// A full positive MASK from silent slot B must silence slot A. This catches
// the SIMD path skipping the matrix, even for a patch made of plain OSCs.
function peak(op, pad, mask, external = false, playSource = false) {
  const patch = { algo: 11, filter: 0, level: 100, ops: [
    { level: 100, ratio: 3, env: { a: 0, d: 400, s: 90, r: 100 }, ...op },
    { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
    n9Mat: mask ? [[1, 0, 6, 100]] : [] };
  if (external) patch.n9Input = [[1, 0, 6, 100]];
  const track = pad ? { mode: 3, kit: [patch] } : { mode: 0, patch };
  assert.equal(call('setSong', JSON.stringify({ v: 4, tracks: external ? [track, {mode: 0, level: 0, patch: {...patch, n9Input: []}}] : [track], machine: { dac: 'CLEAN' } })), true);
  for (let j = 0; j < 16; ++j) e._s88_process(128);
  call('noteOn', 0, pad ? 0 : 60, 100);
  if (!pad) call('noteOn', 0, 60, 90);
  if (playSource) call('noteOn', 1, 60, 90);
  let max = 0;
  for (let j = 0; j < 32; ++j) {
    e._s88_process(128);
    for (const ptr of [e._s88_out_left(), e._s88_out_right()])
      for (const x of e.HEAPF32.subarray(ptr >> 2, (ptr >> 2) + 128)) max = Math.max(max, Math.abs(x));
  }
  call('allOff');
  return max;
}
for (const op of [{type:'OSC'}, {type:'FM'}, {type:'PD'}, {type:'PLUCK'}, {type:'PIANO'},
                  {type:'BUILT', inst:graph}, {type:'DRUM'}, sample]) {
  const pad = op.type === 'DRUM' || op.type === 'SAMPLE';
  e = await createEngine({ wasmBinary });
  init();
  const silent = peak(op, pad, true), audible = peak(op, pad, false);
  assert.ok(silent < 1e-6 && audible > 1e-4 && Number.isFinite(audible), op.type + ' masked ' + silent + ', unmasked ' + audible);
  console.log('Neural9 matrix controls ' + op.type);
}

e = await createEngine({ wasmBinary });
init();
assert.ok(peak({type:'OSC'}, false, false, true) < 1e-6);
const followed = peak({type:'OSC'}, false, false, true, true);
assert.ok(Number.isFinite(followed) && followed > 1e-4);
console.log('Neural9 follows a pre-fader track feed');

const codec = createRequire(import.meta.url)('../ui/studio/lib/n9-pack.js');
const patch = {
  ops: [{type:'BUILT',inst:graph},sample],
  n9Mat: [[0,1,2,25]], n9Input: [[3,0,6,-90]],
  mod: [{src:2,dst:'CUTOFF',amt:30}], lfo: [{shape:13,table:'DIGITAL CUBE',pos:79,posY:12,posZ:84}]
};
const preset = codec.decodePreset(codec.encodePreset({patch})).patch;
const packed = await codec.encodeSongBytes({tracks:[{patch}]});
const shared = (await codec.decodeSongBytes(packed.bytes)).tracks[0].patch;
for (const loaded of [preset, shared]) {
  for (const key of ['n9Mat','n9Input','mod','lfo']) assert.deepEqual(loaded[key], patch[key]);
  assert.deepEqual(loaded.ops[1], sample);
}
console.log('Mixed Neural9 preset and song links retain routes and native samples');

for (const file of ['model.js','studio/lib/model-tuning.js','studio/lib/model-kit.js'])
  runInNewContext(read(file).toString(), {window, performance, console, structuredClone, TextEncoder, TextDecoder});
const kit = window.S88ModelKit;
const library = kit.build(spl.meta, spl.neural9Instrument);
const programs = new Set(), hands=new Set();
for (const {name} of kit.kits) {
  const track = await library.preset(name);
  const data = await codec.encodeSongBytes({tracks:[track]});
  const pads = (await codec.decodeSongBytes(data.bytes)).tracks[0].kit;
  assert.equal(pads.length, 8);
  for (const pad of pads) {
    const op = pad.ops[0];
    if(op.type==='PHYS'){
      assert.equal(name,'Acoustic · Hands');
      hands.add(op.wave);
      assert.deepEqual(codec.decodePreset(codec.encodePreset({patch:pad})).patch.ops[0],op);
      assert.ok(peak(op,true,false)>1e-6,pad.name);
      continue;
    }
    const program = op.inst.parts.find(p=>p.kind==='ddsp').set.program;
    if (programs.has(program)) continue;
    programs.add(program);
    assert.deepEqual(codec.decodePreset(codec.encodePreset({patch:pad})).patch.ops[0], op);
    assert.ok(peak(op,true,false)>1e-6, pad.name);
  }
}
assert.deepEqual([...hands],[16,17,18,19,20,21,22,23]);
assert.deepEqual([...programs].sort(),Array.from({length:12},(_,i)=>159+i));
for (const id of ['violin','viola','cello','arcoBass','oboe','englishHorn','bassoon','contra','accordion','harmonica','reedOrgan','clarinet','bassClarinet','flute','piccolo','timpani','bassDrum','great','singer2']) {
  const track = await library.preset(id);
  const restored = codec.decodePreset(codec.encodePreset(track)).patch;
  for (const op of restored.ops.filter(o=>o && o.type!=='OFF')) {
    const level = peak(op,false,false);
    assert.ok(Number.isFinite(level) && level > 1e-6, id+' '+level);
  }
}
console.log('Model kit voices and acoustic pads survive sharing and produce finite output');
