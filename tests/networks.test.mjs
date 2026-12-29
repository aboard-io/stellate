// Run with S88_ENGINE_DIR pointing to the private build. Start with a cold registry.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { installAsset } from '../tools/targets/web-bundle.mjs';
import { createInstrument, INSTRUMENT_FAMILIES } from '../kits/instrument-kit/index.mjs';

const require = createRequire(import.meta.url);
const ui = resolve(import.meta.dirname, '../ui');
const read = f => readFileSync(join(ui, f), 'utf8');
const json = f => JSON.parse(read(f));
const inventory = read('../docs/NETWORKS.md');
const cards = readdirSync(join(ui,'cards')).filter(f => f.endsWith('.bin') && !['gm.bin','archive.bin'].includes(f));
assert.ok(!readdirSync(join(ui,'cards')).some(f=>f.endsWith('.card.json')));
for (const f of readdirSync(join(ui,'../tools/playernet_train/records')).filter(f=>f.endsWith('.card.json'))) {
  assert.ok(cards.includes(f.replace('.card.json','.bin')), 'Card record without a binary: ' + f);
}
for (const f of cards) {
  const size = statSync(join(ui,'cards',f)).size;
  assert.ok(inventory.includes(`| ${f} | ${size} |`), 'Unlisted card or wrong size: ' + f);
}
assert.equal(cards.length, inventory.match(/\.bin \| \d+ \|/g).length);

// Both offline packs and individual worker requests use the install list.
const paths = cards.map(f => 'cards/' + f);
const start = runInNewContext(/  start: (.*),/.exec(read('../tools/targets/web-bundle.mjs'))[1]);
assert.deepEqual(paths.filter(f => start.test(f)), []);
assert.deepEqual(paths.filter(installAsset), []);
assert.match(read('../tools/targets/web.mjs'), /files\.filter\(installAsset\)/);
const loads = [];
const loader = read('web-backend.js').match(/async function loadBanks\(\) \{[\s\S]*?\n\}/)[0];
await runInNewContext(loader + '\nloadBanks()', {
  window:{ S88Boot:{begin(){},done(){}} }, roms:{}, post: async () => {},
  fetch: async f => loads.push(f), M:{ bank: async f => { loads.push(f); return {}; } }
});
assert.deepEqual(loads, ['samples','tables']);

const engine = resolve(process.env.S88_ENGINE_DIR || ui, 's88engine');
const factory = require(engine + '.js');
const program = new WebAssembly.Module(readFileSync(engine + '.wasm'));
const bank = f => ({json:read(f+'.json'),buf:readFileSync(join(ui,f+'.wav'))});
const banks = {lib:bank('samples'),tables:bank('tables')};
let m, pieces, piece;
async function cold(files = banks) {
  m = await factory.of(program, {});
  m._s88_init(48000,128);
  pieces = factory.pieces(m);
  piece = pieces.open(files);
}
await cold();
const morph = 'cards/neural9-morph.bin', voice = 'cards/vox-ml.bin';
const singers = cards.filter(f=>f.startsWith('singer-')).map(f=>'cards/'+f);
const vocal = [voice,...singers];
function str(s) {
  const n = m.lengthBytesUTF8(s)+1, p = m._malloc(n);
  m.stringToUTF8(s,p,n);
  return p;
}
function call(command, data, readPiece = piece) {
  const cmd = str(command), args = str(JSON.stringify(data));
  const result = pieces.run(readPiece, () => m._s88_call(cmd,args));
  m._free(cmd);
  m._free(args);
  return JSON.parse(m.UTF8ToString(result));
}
function check(name, tracks, expected = [], optional = []) {
  const asked = new Set();
  const result = call('setSong',[JSON.stringify({v:5,tracks})],(file,at,n) => {
    if (!file.startsWith('cards/')) return piece(file,at,n);
    asked.add(file);
    assert.ok(expected.includes(file) || optional.includes(file), name+' requested '+file);
    return readFileSync(join(ui,file));
  });
  assert.equal(result,true,name);
  assert.deepEqual([...asked].filter(f=>!optional.includes(f)),expected,name);
  m._s88_process(128);
}
check('empty song',json('songs/init.json').tracks);
const gm = require('../ui/os/doc/gm-table.js');
const patches = json('presets/patches.json');
for (const e of [...gm.entries, gm.DRUMS]) {
  assert.ok(e === gm.DRUMS ? e.source === 'kit' : ['model','synth'].includes(e.source), e.name);
  assert.equal(gm.patch(e.prog), null, e.name+' without its preset');
  for (const light of [false,true]) {
    const patch = gm.patch(e.prog,{patches,light});
    assert.ok(patch,e.name);
    check('GM '+e.name,[{patch}]);
  }
}
for (const {name,kit} of json('presets/kits.json')) check(name,[{mode:3,kit}]);
for (const {name,patch,cat} of patches) check(name,[{patch}],[],cat === 'Voice' ? vocal : []);
for (const {name,op} of json('presets/ops.json')) check(name,[{patch:{ops:[op]}}]);

const window = {};
const fetch = async f => ({ok:true,text:async () => read(f)});
for (const f of ['os/core/spl.js','spl-bridge.js','model.js','model-tuning.js','model-kit.js','kit/instrument-specs.js'])
  runInNewContext(read(f),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
const spl = window.S88SplBridge;
await spl.ensureReady();
const kit = window.S88ModelKit, library = kit.build(spl.meta,spl.neural9Instrument);
for (const {name} of kit.kits) check(name,[{mode:3,...await library.preset(name)}]);
for (const id of [...library.models.map(x=>x.id),'great','material','stringMaterial'])
  check(id,[await library.preset(id)],[],library.models.find(x=>x.id===id)?.family==='VOICE' ? vocal : []);
for (const spec of Object.values(window.S88InstrumentSpecs)) {
  check(spec.id,[{patch:{instrument:createInstrument(spec)}}],[],spec.family==='voice' ? vocal : []);
}
// Look inside saved racks, layers and program changes, including inactive slots.
const families = INSTRUMENT_FAMILIES;
function visit(x,file) {
  if (!x || typeof x!=='object') return;
  if (families.includes(x.instrument?.family)) check(file+' '+x.instrument.id,[{patch:x}],[],x.instrument.family==='voice' ? vocal : []);
  if (Array.isArray(x.kit) && x.kit.length) check(file,[{mode:3,kit:x.kit}]);
  for (const value of Object.values(x)) visit(value,file);
}
visit(json('genres.json'),'genres');
for (const folder of ['songs','presets']) {
  for (const f of readdirSync(join(ui,folder),{recursive:true})) if (f.endsWith('.json')) visit(json(folder+'/'+f),f);
}
// SPL builds the second set of GM patches out of parts. Exercise those descriptions too.
async function instrument(src) {
  let inst;
  const result = await window.S88Spl.run(src,{
    song: () => ({tracks:[]}), has: id => id==='design.instrument', check: () => [],
    exec: (_,args) => { inst = args.instrument; return true; },
    lib: name => read('spl/libraries/'+name+'.spl')
  });
  assert.ok(result.ok,result.error);
  assert.ok(inst);
  return typeof inst==='string' ? JSON.parse(inst) : inst;
}
const built = (inst,pos=0) => [{patch:{algo:11,filter:0,ops:[{type:'BUILT',inst,level:100,pos}]}}];
for (const {prog,name} of gm.entries) {
  const inst = await instrument(`use "gm-bank"\ndesign.instrument instrument=gm_program(${prog})`);
  check('SPL '+name,built(inst));
}
check('SPL drum kit',built(await instrument(read('spl/instruments/gm-drums.spl'))));
for (const pad of spl.meta.n9DrumKit) check(pad.name,built(await spl.neural9Instrument(0,0,pad.pa,pad.pb)));
// Keep the registry cold for every negative check. A loaded card would
// mask an unexpected request. Positive checks each start a new engine.
const positive = [];
function sound(name, tracks) {
  const expected = [];
  if (/neural/i.test(name)) expected.push(morph);

  if (expected.length) positive.push([name, tracks, expected]);
  else check(name, tracks);
}
for (const r of spl.meta.n9Recipes)
  sound(r.name,built(await spl.neural9Instrument(r.ca,r.cb,r.pa,r.pb)));
for (const preset of spl.meta.n9SoundPresets)
  sound(preset.name,[await spl.programPatch(preset,{})]);
for (const [c, voices] of spl.meta.n9CoreVoices.entries()) {
  for (const v of voices)
    sound(v.name,built(await spl.neural9Instrument(c,c,v.prog,v.prog)));
}
for (const f of readdirSync(join(ui,'spl/instruments/hybrids')).filter(f=>f.endsWith('.spl'))) {
  const graph = await instrument(read('spl/instruments/hybrids/'+f));
  sound(graph.instrument,built(graph));
}
// Core 7 uses the selected singing engine. SUNG needs no card.
const choir = built(await spl.neural9Instrument(7,7,52,52));
choir[0].patch.ops[0].engine = 4;
positive.push(['VOX ML in a graph', choir, [voice]]);
for (const args of positive) {
  await cold();
  check(...args);
}
await cold();
// A positive control also catches an engine with the card request path disabled.
check('River',json('songs/river.json').tracks,['cards/singer-contralto.bin','cards/singer-soprano.bin']);
const inst = await instrument(read('spl/instruments/neural-morph.spl'));
function play(name, tracks, expected) {
  check(name,tracks,expected);
  for (let i=0;i<64;i++) m._s88_process(128);
  call('noteOn',[0,60,100]);
  const audio = [];
  for (let i=0;i<80;i++) {
    m._s88_process(128);
    const at = m._s88_out_left() >> 2;
    audio.push(...m.HEAPF32.subarray(at,at+128));
  }
  call('allOff',[]);
  assert.ok(audio.every(Number.isFinite) && audio.some(x=>Math.abs(x)>.001),name);
  return audio;
}
const a = play('Neural 9 A',built(inst),['cards/neural9-morph.bin']);
const b = play('Neural 9 B',built(inst,127),[]);
assert.notDeepEqual(a,b);
console.log('Cold start, card inventory, GM, kits, factory instruments, saved families and Neural 9 passed');

// Run the real worklet before either bank has been listed. A slow card
// cannot time out like an optional sample or let a release pass its attack.
async function coldWorklet() {
  const engine = await factory.of(program, {});
  const {worklet} = await import('./worklet-scope.mjs');
  let w;
  globalThis.AudioWorkletProcessor = class {};
  try { w = await worklet({engine,pieces:factory.pieces}); }
  finally { delete globalThis.AudioWorkletProcessor; }
  const send = (cmd,...args) => w.ask({type:'call',cmd,args});
  return {w, send};
}
async function firstNote(delay) {
  const {w,send} = await coldWorklet();
  assert.equal(await send('setSong',JSON.stringify({v:5,tracks:built(inst)})),true);
  const need = w.said.find(x=>x.type==='need')?.list;
  assert.equal(need?.[0][1],morph);
  const deliver = () => w.tell({type:'pieces',list:[[need[0][0],Uint8Array.from(readFileSync(join(ui,morph))).buffer]]});
  if (!delay) { w.turn(850); deliver(); }
  const hit = send('noteOn',0,60,100);
  const ready = w.ask({type:'settled'});
  if (delay) {
    w.turn(850);
    assert.equal(w.said.filter(x=>x.type==='result').length,1);
    assert.ok(w.out[0][0].every(x=>x===0));
    deliver();
  }
  await Promise.all([hit,ready]);
  const samples = [];
  for(let i=0;i<90;i++){ w.turn(1); samples.push(...w.out[0][0]); }
  assert.ok(samples.some(x=>Math.abs(x)>.001));
  await send('noteOff',0,60);
  w.tell({type:'dispose'});
  return samples;
}
assert.deepEqual(await firstNote(true),await firstNote(false));
console.log('A delayed first note renders with the complete card');

// A render with no preceding live engine resolves the same card by name.
await cold({});
const fromDisk = [];
assert.equal(call('setSong',[JSON.stringify({v:5,tracks:built(inst)})],(file,at,n) => {
  fromDisk.push(file);
  return piece(file,at,n);
}),true);
assert.deepEqual(fromDisk,[morph]);

// Listen well past the seeded buffer. At full EXCITE the output is only
// grains, so changing the source has to change the signal in the ring.
async function grains(source) {
  await cold();
  const graph = await spl.neural9Of(source,{core:4,prog:88});
  graph.parts.find(p=>p.kind==='ddsp').set.couple = 1;
  const tracks = built(graph,127);
  tracks[0].patch.ops[0].fb = 30;
  check('grain excitation',tracks);
  call('noteOn',[0,60,100]);
  const samples=[];
  for(let i=0;i<160;i++) {
    m._s88_process(128);
    if(i>=120) {
      const at=m._s88_out_left()>>2;
      samples.push(...m.HEAPF32.subarray(at,at+128));
    }
  }
  assert.ok(samples.every(Number.isFinite) && samples.some(x=>Math.abs(x)>.001));
  return samples;
}
for (const core of [9,11]) {
  const [a,b] = spl.meta.n9CoreVoices[core];
  const x = await grains({core,...a}), y = await grains({core,...b});
  assert.ok(x.some((v,i)=>Math.abs(v-y[i])>.001),'grains hear core '+core);
}

// Isolate one slot at a time. The default second slot itself needs MORPH.
{
  const source = read('web-backend.js');
  const files = Function('M', source.slice(source.indexOf('const nets ='), source.indexOf('function releaseSingers')) +
    'return cardFilesFor;')({trackSingers: () => [], singerFile: String});
  for (const [core, prog, expected] of [[.2, 200, [morph]], [.49, 127.49, [morph]], [.5, 56, []],
    [0, 127.5, []], [0, 191.49, []], [0, 191.5, [morph]], [6.6, 60, [voice]]]) {
    for (const side of ['A','B']) {
      const set = {coreA:1,coreB:1,['core'+side]:core,[side==='A'?'program':'morphTarget']:prog};
      const tracks = built({parts:[{kind:'ddsp',set}]});
      tracks[0].patch.ops[0].engine = 4;
      assert.deepEqual([...files({tracks})], expected);
    }
  }
}

for (const switchAway of [true, false]) {
  const {w,send} = await coldWorklet();
  const song = JSON.stringify({v:5,tracks:built(inst)});
  await send('setSong',song);
  const [id] = w.said.find(x=>x.type==='need').list[0];
  const down = send('noteOn',0,60,100);
  w.turn(60);
  if (switchAway) {
    await send('setSong',JSON.stringify({v:5,tracks:[{patch:{algo:11,ops:[{type:'OSC',level:100}]}}]}));
    assert.equal(w.p.cards.size,0);
    assert.equal(await down,false);
    assert.equal(await send('noteOn',0,64,100),true);
    w.turn(12);
    assert.ok(w.out[0][0].some(x=>Math.abs(x)>.001));
    await send('setSong',song);
    w.tell({type:'pieces',list:[[id,null]]});
    assert.equal(w.p.cards.size,1,'late failure belongs to abandoned request');
  } else {
    const up = send('noteOff',0,60);
    w.turn(900);
    w.tell({type:'pieces',list:[[id,Uint8Array.from(readFileSync(join(ui,morph))).buffer]]});
    await Promise.all([down,up]);
    w.turn(45);
    assert.ok(w.out[0][0].some(x=>Math.abs(x)>.001),'short tap has a sounding interval');
    w.turn(800);
    assert.ok(w.out[0][0].every(x=>Math.abs(x)<.001),'tap released');
  }
  w.tell({type:'dispose'});
}
console.log('Card selection, abandoned requests and short taps passed');

const osc = {type:'OSC', level:100};
const trackOf = op => ({patch:{algo:11, ops:[op]}});
const songOf = (...tracks) => JSON.stringify({v:5, tracks});
const plainSong = songOf(trackOf(osc));
const neural = built(inst)[0], vox = trackOf({type:'VOICE', engine:4, text:'hello', level:100});
const opPath = ['tracks',0,'patch','ops',0];
for (const [cmd,tracks,args,retained] of [
  ['editSong',[neural],[[[opPath,osc]]],0],
  ['editSong',[neural,neural],[[[opPath,osc]]],1],
  ['setValues',[vox],[[[[...opPath,'engine'],0]]],0],
  ['backToOwn',[neural],[],0],
  ['setSong',[neural],[songOf(neural)],1],
  ['replaceSong',[neural,vox],[songOf(neural)],1],
  ['setSong',[neural,trackOf({type:'SAMPLE',sample:0,level:100})],[plainSong],0],
]) {
  const {w,send} = await coldWorklet();
  const sample = tracks[1]?.patch.ops[0].type === 'SAMPLE';
  if (sample) await w.ask({type:'library', json:banks.lib.json, bytes:banks.lib.buf.length-44});
  await send('setSong', plainSong);
  await send('ownSong', plainSong);
  await send('setSong', songOf(...tracks));
  assert.equal(w.p.cards.size,tracks.includes(vox) && tracks.includes(neural) ? 2 : 1);
  if (sample) assert.ok(w.p.due.size > w.p.cards.size);
  const down = send('noteOn',0,60,100), start = send('play');
  assert.equal(await send(cmd,...args),true,cmd);
  assert.equal(w.p.held.length,0,cmd);
  assert.deepEqual(await Promise.all([down,start]),[false,false]);
  assert.equal(w.p.due.size,retained,cmd);
  if (!retained) await w.ask({type:'settled'});
  w.tell({type:'dispose'});
}
for (const [track,file] of [[neural,morph],[vox,voice]]) {
  const {w,send} = await coldWorklet();
  const select = async () => {
    await send('setSong',songOf(track));
    const [id,path] = w.said.filter(x=>x.type==='need').at(-1).list[0];
    assert.equal(path,file);
    return id;
  };
  const id = await select();
  w.tell({type:'pieces',list:[[id,null]]});
  assert.equal(w.p.due.size,0);
  await send('setSong',plainSong);
  assert.notEqual(await select(),id);
  w.tell({type:'dispose'});
}
for (const stop of [true,false]) {
  const {w,send} = await coldWorklet();
  await send('setSong',songOf(neural));
  const [id] = w.p.cards;
  const taps = [send('noteOn',0,60,100),send('noteOff',0,60),
    send('noteOn',0,65,100),send('noteOff',0,65)];
  const done = stop ? send('stop') : w.ask({type:'settled'});
  w.tell({type:'pieces',list:[[id,Uint8Array.from(readFileSync(join(ui,morph))).buffer]]});
  await Promise.all(taps);
  if (stop) assert.equal(w.p.replay.length,0);
  else {
    let settled = false;
    done.then(()=>{ settled = true; });
    await Promise.resolve();
    assert.equal(settled,false);
    w.turn(40);
  }
  await done;
  assert.equal(w.p.replay.length,0);
  w.tell({type:'dispose'});
}
console.log('Patch changes, shared cards, retried cards, sample retirement and transport ordering passed');

// Render through the song tool itself so a deleted card or a case mismatch
// in its startup list fails before the take can be written.
{
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { execFileSync } = await import('node:child_process');
  const dir = mkdtempSync(join(tmpdir(), 's88-whole-'));
  try {
    const out = join(dir, 'take.wav');
    execFileSync(process.execPath, [join(ui, '../tools/sing/engine/whole.mjs'), 'take',
      join(ui, 'songs/river.json'), out, '0', '.25'], {
      env: { ...process.env, ENGINE: resolve(engine, '..') }
    });
    const wav = readFileSync(out);
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.ok(wav.subarray(44).some(x => x !== 0));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
assert.doesNotMatch(read('spl/next.json'), /NEURON (JAZZ TOM|OPEN HAT|SIDE STICK)/);
assert.doesNotMatch(inventory, /move a control/i);
assert.match(read('../tools/playernet_train/RESULTS.md').split('\n')[0], /neural9-morph/i);
console.log('Whole-song take and network names passed');
