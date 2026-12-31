// Read-only legacy NEURON compatibility catalog and engine routing (authoring retired in SDK piece 10).
// No UI conversion, one held key or pad at a time.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { banks } from './banks.mjs';

for (const retired of ['spl/instruments/neural-morph.spl', 'spl/instruments/hybrids/neural-reed-synth.spl', 'spl/instruments/hybrids/glass-choir-pluck.spl']) {
  assert.equal(existsSync(new URL('../ui/' + retired, import.meta.url)), false, retired + ' should be retired');
}
const read = path => readFileSync(new URL('../ui/' + path, import.meta.url));
assert.match(read('spl/presets/programs/programs.spl').toString(), /let presets = \[\]/);
assert.match(read('spl/presets/recipes/recipes.spl').toString(), /let presets = \[\]/);
const window = {};
const fetch = async path => ({ ok: true, text: async () => read(path).toString() });
for (const file of ['os/core/spl.js', 'spl-bridge.js'])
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
console.log('Unique NEURON recipes and whole sounds, kit variants preserved');

const engine = resolve(process.env.S88_ENGINE_DIR || new URL('../ui', import.meta.url).pathname, 's88engine');
/** @typedef {{ _malloc(n: number): number, _free(p: number): void, HEAPU8: Uint8Array, HEAPF32: Float32Array, UTF8ToString(p: number): string, _s88_call(a: number, b: number): number, _s88_init(sr: number, n: number): void, _s88_process(n: number): void, _s88_out_left(): number, _s88_out_right(): number }} N9Engine */
/** @type {(opts: { wasmBinary: Buffer }) => Promise<N9Engine>} */
const createEngine = createRequire(import.meta.url)(engine + '.js');
const wasmBinary = readFileSync(engine + '.wasm');
/** @type {N9Engine} */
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
function init() {
  e._s88_init(48000, 128);
  banks(e, createEngine);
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
  assert.equal(call('setSong', JSON.stringify({ v: 5, tracks: external ? [track, {mode: 0, level: 0, patch: {...patch, n9Input: []}}] : [track], machine: { dac: 'CLEAN' } })), true);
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
  console.log('NEURON matrix controls ' + op.type);
}

e = await createEngine({ wasmBinary });
init();
assert.ok(peak({type:'OSC'}, false, false, true) < 1e-6);
const followed = peak({type:'OSC'}, false, false, true, true);
assert.ok(Number.isFinite(followed) && followed > 1e-4);
console.log('NEURON follows a pre-fader track feed');

// every core has voices, and each sounds: a recording and a wave cube are the ones they name, alone and beside any other core
spl.meta.n9CoreVoices.forEach((list, core) => { assert.ok(list.length, 'core ' + core + ' has voices'); });
const of = (core, v) => ({ core, prog: v.prog, cube: v.cube, pcm: v.pcm }), own = [9, 11].flatMap(core => spl.meta.n9CoreVoices[core].map(v => [core, v])), knobs = v => ({ type: 'BUILT', posY: v.matter, posZ: v.drive, damp: 50, snap: 40 });
const bank = JSON.parse(read('samples.json')), sets = JSON.parse(read('tables.json')).length;
for (const [core, v] of own) {
  const inst = await spl.neural9Of(of(core, v), of(core, v)), d = inst.parts.find(q => q.kind === 'ddsp').set, said = peak({ ...knobs(v), pos: 0, inst }, false, false);
  assert.ok(core === 9 ? d.pcmA === v.pcm && bank[v.pcm].name : d.cubeIdx === v.cube && v.cube < sets, v.name + ' is there');
  assert.ok(said > .01 && said < 4, v.name + ' sounds: ' + said);
}
const [tape, cube] = [own.find(([c]) => c === 9), own.find(([c]) => c === 11)];
for (const other of [0, 1, 6, 8, 10, 11]) {
  const v = other === 11 ? cube[1] : (spl.meta.n9CoreVoices[other] || [])[0] || { prog: 131, matter: 64, drive: 64 };
  for (const [a, b, pos] of [[of(9, tape[1]), of(other, v), 127], [of(other, v), of(9, tape[1]), 0]]) { const said = peak({ ...knobs(v), pw: 50, fb: 50, pos, inst: await spl.neural9Of(a, b) }, false, false); assert.ok(said > .005, 'core ' + other + ' beside a recording: ' + said); }
}
console.log('NEURON recordings and wave cubes sound, alone and beside another core');

const codec = createRequire(import.meta.url)('../ui/n9-pack.js');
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
console.log('Mixed NEURON preset and song links retain routes and native samples');

for (const file of ['model.js','model-tuning.js','model-kit.js'])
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

// Find the global maximum before asking which partial it is. A search
// around expected harmonics alone missed the horn jumping to 691 Hz.
/** @type {{ fft: (re: Float64Array, im: Float64Array) => void }} */
const fitNotes = createRequire(import.meta.url)('../ui/fit-notes.js');
const {fft} = fitNotes;
/** @param {Float32Array} x @param {number} key @param {boolean} drawbars */
function dominant(x, key, drawbars) {
  const n = 65536, re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < 24000; i++)
    re[i] = (x[5760+i] ?? 0) * (.5 - .5 * Math.cos(2*Math.PI*i/24000)); // 120–620 ms
  fft(re, im);
  /** @param {number} i */
  const power = i => (re[i] ?? 0) ** 2 + (im[i] ?? 0) ** 2;
  let k = 48; // 35 Hz through 12 kHz
  for (let i = k+1; i < n/4; ++i) if (power(i) > power(k)) k = i;
  const a = Math.log(power(k-1)), b = Math.log(power(k)), c = Math.log(power(k+1));
  const hz = (k + .5 * (a-c)/(a-2*b+c)) * 48000/n;
  const f0 = 440 * 2 ** ((key-69)/12);
  const unit = drawbars ? .5 : 1; // 16-foot rank
  const h = Math.round(hz/f0/unit) * unit;
  return {hz, cents:1200 * Math.log2(hz/(h*f0))};
}
const browse = read('browse.js').toString();
/** @type {{ patch: (p: { name: string, algo: number, cut: number, ops: unknown[] }) => unknown }} */
const S88 = Reflect.get(window, 'S88');
const cook = Function('root', 'M', 'O', browse.slice(browse.indexOf('async function recipeOp'),
  browse.indexOf('async function partHeard')) + ';return recipeOp')(window, S88, {clone:structuredClone});
const models = new Map([
  ['Tonewheel Drawbars',175], ['Solo Violin Bowed',177], ['Deep Cello Ensemble',178],
  ['Lush String Section',179], ['French Horn Section',141], ['Steel 12-String Guitar',133],
  ['Rosewood Marimba',181], ['Motor Vibraphone',182], ['Tubular Chimes',184],
  ['Pizzicato Chamber',189], ['Warm Tenor Sax',145],
]);
const chromatic = new Set([...models.keys(), 'Harpsichord Wire', 'Concert Harp Pluck',
  'Solo Jazz Trumpet', 'Thumb Kalimba']);
models.set('Breathy Concert Flute',180);
models.set('Nylon Acoustic Guitar',132);
const silence = JSON.stringify({v:5, tracks:[{mode:1, level:0, patch:{algo:11,ops:[]}}]});
for (const name of new Set([...models.keys(), ...chromatic, 'Pure Shimmer Grain Cloud', 'Upright Acoustic Bass'])) {
  const r = n9Recipes.find(/** @param {{ name: string }} q */ q => q.name === name);
  const op = await cook(r);
  if (models.has(name)) {
    assert.equal(r.ca, 0);
    assert.equal(r.pa, models.get(name));
    assert.ok(r.morph <= 12);
  }
  const patch = S88.patch({ name, algo:11, cut:127, ops:[op] });
  const song = JSON.stringify({v:5, mix:{monoBass:0,comp:0,tape:0,limiter:0,dither:0},
    tracks:[{mode:1,level:100,patch}]});
  /** @param {number} key @param {number} vel */
  function render(key, vel) {
    call('allOff');
    call('setSong', silence);
    for (let i = 0; i < 4; ++i) e._s88_process(128);
    assert.equal(call('setSong', song), true);
    for (let i = 0; i < 16; ++i) e._s88_process(128);
    call('noteOn', 0, key, vel);
    const x = new Float32Array(270 * 128);
    let sum = 0, peak = 0;
    for (let i = 0; i < x.length; i += 128) {
      e._s88_process(128);
      const at = e._s88_out_left() >> 2;
      x.set(e.HEAPF32.subarray(at, at + 128), i);
    }
    call('allOff');
    for (const y of x) { sum += y*y; peak = Math.max(peak, Math.abs(y)); }
    assert.ok(peak > .005 && peak < .95, name + ' peak ' + peak);
    return { x, sum };
  }
  const horn = name === 'French Horn Section';
  /** @param {number} key @param {number} vel */
  function checkPitch(key, vel) {
    const {x,sum} = render(key, vel);
    const {hz,cents} = dominant(x,key,r.pa === 175);
    assert.ok(Math.abs(cents) <= 5, name+' '+key+' v'+vel+' '+hz+' Hz '+cents+' cents');
    if (horn && key === 76) assert.ok(Math.abs(hz-659.255) < 1.91, 'E5 '+hz);
    return 10 * Math.log10(sum / x.length);
  }
  if (chromatic.has(name)) {
    for (const vel of [84,44,118]) {
      const levels = Array.from({length:49}, (_,i) => checkPitch(i+36,vel));
      const spread = Math.max(...levels) - Math.min(...levels);
      assert.ok(spread <= 3, name+' v'+vel+' spread '+spread+' dB');
      if (horn) for (let i = 0; i < 6; ++i) checkPitch(76,vel);
    }
  } else if (r.variation) {
    for (const key of [36,48,60,72,84]) checkPitch(key,84);
  }
  if (r.variation) {
    const x = render(60,84).x;
    assert.notDeepEqual(x.slice(0,2880), render(60,84).x.slice(0,2880), name+' repeated first 60 ms');
    /** @param {number} at @param {number} ms */
    const level = (at, ms) => 10*Math.log10(x.subarray(at*48,(at+ms)*48).reduce((a,v)=>a+v*v,0)/(ms*48));
    const attack = level(0,60) - level(300,60);
    if ([178,179,141].includes(r.pa)) assert.ok(attack < -1, name+' section entrance '+attack);
    if ([133,181,182,184].includes(r.pa)) assert.ok(attack > 1, name+' contact '+attack);
    if ([175,177,178,179,141].includes(r.pa)) {
      const held = Array.from({length:12}, (_,i) => level(200+i*40,40));
      assert.ok(Math.max(...held)-Math.min(...held) > .25, name+' static sustain');
    }
    // The mallet's high modes die away first. A uniform fade of a
    // fixed waveform would have the same decay in both bands.
    if (r.pa === 181 || r.pa === 182) {
      /** @param {number} h @param {number} ms */
      function partial(h, ms) {
        let a = 0, b = 0;
        for (let i=0; i<4800; ++i) {
          const w = (x[ms*48+i] ?? 0) * (1-Math.cos(2*Math.PI*i/4800));
          const phase = 2*Math.PI*h*261.626*i/48000;
          a += w*Math.cos(phase); b += w*Math.sin(phase);
        }
        return 10*Math.log10(a*a+b*b);
      }
      /** @param {number} h */
      const decay = h => partial(h,520)-partial(h,40);
      assert.ok(decay(4) < decay(1)-3, name+' high partial decay');
    }
  }
  const soft = render(60, 44), loud = render(60, 118);
  const dB = 10 * Math.log10(loud.sum / soft.sum);
  assert.ok(dB > (name === 'Upright Acoustic Bass' ? 1 : 2), name + ' dynamics ' + dB);
}
console.log('Physical leads, repeated attacks, concert pitch, headroom and dynamics passed');
