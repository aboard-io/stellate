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
for (const f of readdirSync(join(ui,'cards')).filter(f=>f.endsWith('.card.json'))) {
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
const m = await factory({wasmBinary:readFileSync(engine + '.wasm')});
m._s88_init(48000,128);
const pieces = factory.pieces(m);
const bank = f => ({json:read(f+'.json'),buf:readFileSync(join(ui,f+'.wav'))});
const piece = pieces.open({lib:bank('samples'),tables:bank('tables')});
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
function check(name, tracks, expected = []) {
  const asked = new Set();
  const result = call('setSong',[JSON.stringify({v:5,tracks})],(file,at,n) => {
    if (!file.startsWith('cards/')) return piece(file,at,n);
    asked.add(file);
    assert.ok(expected.includes(file), name+' requested '+file);
    return readFileSync(join(ui,file));
  });
  assert.equal(result,true,name);
  assert.deepEqual([...asked],expected,name);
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
for (const {name,patch,cat} of patches) if (cat !== 'Voice' || patch.instrument?.family && patch.instrument.family !== 'voice') check(name,[{patch}]);
for (const {name,op} of json('presets/ops.json')) check(name,[{patch:{ops:[op]}}]);

const window = {};
const fetch = async f => ({ok:true,text:async () => read(f)});
for (const f of ['os/core/spl.js','spl-bridge.js','model.js','model-tuning.js','model-kit.js','kit/instrument-specs.js'])
  runInNewContext(read(f),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
const spl = window.S88SplBridge;
await spl.ensureReady();
const kit = window.S88ModelKit, library = kit.build(spl.meta,spl.neural9Instrument);
for (const {name} of kit.kits) check(name,[{mode:3,...await library.preset(name)}]);
for (const id of [...library.models.filter(x=>x.family!=='VOICE').map(x=>x.id),'great','material','stringMaterial'])
  check(id,[await library.preset(id)]);
for (const spec of Object.values(window.S88InstrumentSpecs)) {
  if (spec.family==='voice') continue;
  check(spec.id,[{patch:{instrument:createInstrument(spec)}}]);
}
// Look inside saved racks, layers and program changes, including inactive slots.
const families = INSTRUMENT_FAMILIES.filter(f=>f!=='voice');
function visit(x,file) {
  if (!x || typeof x!=='object') return;
  if (families.includes(x.instrument?.family)) check(file+' '+x.instrument.id,[{patch:x}]);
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
for (const r of spl.meta.n9Recipes) {
  if ([3,4,7].includes(r.ca) || [3,4,7].includes(r.cb)) continue;
  check(r.name,built(await spl.neural9Instrument(r.ca,r.cb,r.pa,r.pb)));
}
for (const preset of spl.meta.n9SoundPresets) {
  if (preset.voices.some(v=>[3,4,7].includes(v.core))) continue;
  check(preset.name,[await spl.programPatch(preset,{})]);
}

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
for (const [name,role] of [['sub-organ-brass','brass'],['neural-reed-synth','wind']]) {
  const graph = await instrument(read('spl/instruments/hybrids/'+name+'.spl'));
  assert.equal(graph.play.gesture.role,role);
  play(name,built(graph),['cards/player-'+role+'.bin']);
}
console.log('Cold start, card inventory, GM, kits, factory instruments, saved families and Neural 9 passed');
