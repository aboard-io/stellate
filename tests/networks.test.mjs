// Run with S88_ENGINE_DIR pointing to the private build. Start with a cold registry.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { installAsset } from '../tools/targets/web-bundle.mjs';
import { createInstrument, INSTRUMENT_FAMILIES } from '../kits/instrument-kit/index.mjs';

/**
 * @typedef {{ json: string, buf: Buffer }} BankFile
 * @typedef {{ lib?: BankFile, tables?: BankFile }} BankMap
 * @typedef {(file: string, at: number, n: number) => Uint8Array | Buffer | null | undefined} PieceReader
 * @typedef {{ open: (files: BankMap) => PieceReader, run: <T>(readPiece: PieceReader, fn: () => T) => T }} EnginePieces
 * @typedef {{
 *   _s88_init: (sr: number, block: number) => void,
 *   _s88_call: (cmd: number, args: number) => number,
 *   _s88_process: (n: number) => void,
 *   _s88_out_left: () => number,
 *   _malloc: (n: number) => number,
 *   _free: (p: number) => void,
 *   lengthBytesUTF8: (s: string) => number,
 *   stringToUTF8: (s: string, p: number, n: number) => void,
 *   UTF8ToString: (p: number) => string,
 *   HEAPF32: Float32Array,
 * }} EngineModule
 * @typedef {{ of: (program: WebAssembly.Module, opts: object) => Promise<EngineModule>, pieces: (m: EngineModule) => EnginePieces }} EngineFactory
 * @typedef {{ id: string, family?: string }} ModelEntry
 * @typedef {{ name: string, ca: number, cb: number, pa: number, pb: number }} N9Recipe
 * @typedef {{ name: string, pa: number, pb: number }} N9DrumPad
 * @typedef {{ name: string, prog: number }} N9CoreVoice
 * @typedef {{ name: string }} N9SoundPreset
 * @typedef {{ kind?: string, set?: { couple?: number, coreA?: number, coreB?: number, program?: number, morphTarget?: number } }} SynthPart
 * @typedef {{ instrument?: string, parts?: SynthPart[] }} BuiltInst
 * @typedef {{
 *   ensureReady: () => Promise<void>,
 *   meta: {
 *     n9DrumKit: N9DrumPad[],
 *     n9Recipes: N9Recipe[],
 *     n9SoundPresets: N9SoundPreset[],
 *     n9CoreVoices: N9CoreVoice[][],
 *   },
 *   neural9Instrument: (ca: number, cb: number, pa: number, pb: number) => Promise<BuiltInst>,
 *   neural9Of: (a: { core: number, prog: number, name?: string }, b: { core: number, prog: number }) => Promise<BuiltInst>,
 *   programPatch: (preset: N9SoundPreset, opts: object) => Promise<unknown>,
 * }} SplBridgeApi
 * @typedef {{
 *   kits: Array<{ name: string }>,
 *   build: (meta: SplBridgeApi['meta'], n9: SplBridgeApi['neural9Instrument']) => {
 *     models: ModelEntry[],
 *     preset: (nameOrId: string) => Promise<object>,
 *   },
 * }} ModelKitApi
 * @typedef {{
 *   run: (src: string, host: {
 *     song: () => { tracks: unknown[] },
 *     has: (id: string) => boolean,
 *     check: () => unknown[],
 *     exec: (cmd: string, args: { instrument?: string | BuiltInst }) => boolean,
 *     lib: (name: string) => string,
 *   }) => Promise<{ ok: boolean, error?: string }>,
 * }} SplRunnerApi
 * @typedef {import('../kits/instrument-kit/index.mjs').InstrumentSpec} InstrumentSpec
 * @typedef {{ type: string, inst?: BuiltInst, level: number, pos?: number, engine?: number, fb?: number, text?: string, sample?: number }} TrackOp
 * @typedef {{ patch: { algo: number, filter?: number, ops: [TrackOp, ...TrackOp[]] } }} SynthTrack
 */

const require = createRequire(import.meta.url);
const ui = resolve(import.meta.dirname, '../ui');
/** @param {string} f */
const read = f => readFileSync(join(ui, f), 'utf8');
/** @param {string} f */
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
assert.equal(cards.length, inventory.match(/\.bin \| \d+ \|/g)?.length);

// Both offline packs and individual worker requests use the install list.
const paths = cards.map(f => 'cards/' + f);
/** @param {unknown} v @returns {v is { test: (s: string) => boolean }} */
function isTester(v) {
  return typeof v === 'object' && v !== null && 'test' in v && typeof v.test === 'function';
}
const startExpr = /  start: (.*),/.exec(read('../tools/targets/web-bundle.mjs'))?.[1];
assert.ok(startExpr);
const start = runInNewContext(startExpr);
assert.ok(isTester(start));
assert.deepEqual(paths.filter(f => start.test(f)), []);
assert.deepEqual(paths.filter(installAsset), []);
assert.match(read('../tools/targets/web.mjs'), /files\.filter\(installAsset\)/);
/** @type {string[]} */
const loads = [];
const loader = read('web-backend.js').match(/async function loadBanks\(\) \{[\s\S]*?\n\}/)?.[0];
assert.ok(loader);
await runInNewContext(loader + '\nloadBanks()', {
  window:{ S88Boot:{begin(){},done(){}} }, roms:{}, post: async () => {},
  fetch: async (/** @type {string} */ f) => loads.push(f), M:{ bank: async (/** @type {string} */ f) => { loads.push(f); return {}; } }
});
assert.deepEqual(loads, ['samples','tables']);

/** @param {unknown} v @returns {v is EngineFactory} */
function isEngineFactory(v) {
  return (typeof v === 'function' || (typeof v === 'object' && v !== null))
    && 'of' in v && typeof v.of === 'function'
    && 'pieces' in v && typeof v.pieces === 'function';
}
/** @param {unknown} v @returns {EngineFactory} */
function asEngineFactory(v) {
  if (!isEngineFactory(v)) assert.fail('invalid engine factory');
  return v;
}
const engine = resolve(process.env.S88_ENGINE_DIR || ui, 's88engine');
const factory = asEngineFactory(require(engine + '.js'));
const program = new WebAssembly.Module(readFileSync(engine + '.wasm'));
/** @param {string} f @returns {BankFile} */
const bank = f => ({json:read(f+'.json'),buf:readFileSync(join(ui,f+'.wav'))});
/** @type {BankMap} */
const banks = {lib:bank('samples'),tables:bank('tables')};
/** @param {BankMap} [files] */
async function openEngine(files = banks) {
  const m = await factory.of(program, {});
  m._s88_init(48000,128);
  const pieces = factory.pieces(m);
  const piece = pieces.open(files);
  return { m, pieces, piece };
}
let { m, pieces, piece } = await openEngine();
/** @param {BankMap} [files] */
async function cold(files = banks) {
  ({ m, pieces, piece } = await openEngine(files));
}
const morph = 'cards/neural9-morph.bin', voice = 'cards/vox-ml.bin';
const singers = cards.filter(f=>f.startsWith('singer-')).map(f=>'cards/'+f);
const vocal = [voice,...singers];
/** @param {string} s */
function str(s) {
  const n = m.lengthBytesUTF8(s)+1, p = m._malloc(n);
  m.stringToUTF8(s,p,n);
  return p;
}
/** @param {string} command @param {unknown[]} data @param {PieceReader} [readPiece] @returns {unknown} */
function call(command, data, readPiece = piece) {
  const cmd = str(command), args = str(JSON.stringify(data));
  const result = pieces.run(readPiece, () => m._s88_call(cmd,args));
  m._free(cmd);
  m._free(args);
  return JSON.parse(m.UTF8ToString(result));
}
/** @param {string} name @param {unknown[]} tracks @param {string[]} [expected] @param {string[]} [optional] */
function check(name, tracks, expected = [], optional = []) {
  /** @type {Set<string>} */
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

/** @type {{
 *   S88SplBridge?: SplBridgeApi,
 *   S88ModelKit?: ModelKitApi,
 *   S88InstrumentSpecs?: Record<string, InstrumentSpec>,
 *   S88Spl?: SplRunnerApi,
 * }} */
const window = {};
/** @param {string} f */
const fetch = async f => ({ok:true,text:async () => read(f)});
for (const f of ['os/core/spl.js','spl-bridge.js','model.js','model-tuning.js','model-kit.js','kit/instrument-specs.js'])
  runInNewContext(read(f),{window,fetch,performance,structuredClone,TextEncoder,TextDecoder,console});
assert.ok(window.S88SplBridge && window.S88ModelKit && window.S88InstrumentSpecs && window.S88Spl);
const spl = window.S88SplBridge;
const splRunner = window.S88Spl;
await spl.ensureReady();
const kit = window.S88ModelKit, library = kit.build(spl.meta,spl.neural9Instrument);
for (const {name} of kit.kits) check(name,[{mode:3,...await library.preset(name)}]);
for (const id of [...library.models.map(x=>x.id),'great','material','stringMaterial'])
  check(id,[await library.preset(id)],[],library.models.find(x=>x.id===id)?.family==='VOICE' ? vocal : []);
for (const spec of Object.values(window.S88InstrumentSpecs)) {
  check(spec.id,[{patch:{instrument:createInstrument(spec)}}],[],spec.family==='voice' ? vocal : []);
}
// Look inside saved racks, layers and program changes, including inactive slots.
/** @type {readonly string[]} */
const families = INSTRUMENT_FAMILIES;
/** @param {unknown} x @param {string} file */
function visit(x,file) {
  if (!x || typeof x!=='object') return;
  if ('instrument' in x && x.instrument && typeof x.instrument === 'object'
      && 'family' in x.instrument && typeof x.instrument.family === 'string'
      && 'id' in x.instrument && typeof x.instrument.id === 'string'
      && families.includes(x.instrument.family)) {
    check(file+' '+x.instrument.id,[{patch:x}],[],x.instrument.family==='voice' ? vocal : []);
  }
  if ('kit' in x && Array.isArray(x.kit) && x.kit.length) check(file,[{mode:3,kit:x.kit}]);
  for (const value of Object.values(x)) visit(value,file);
}
visit(json('genres.json'),'genres');
for (const folder of ['songs','presets']) {
  for (const f of readdirSync(join(ui,folder),{recursive:true})) if (f.endsWith('.json')) visit(json(folder+'/'+f),f);
}
// SPL builds the second set of GM patches out of parts. Exercise those descriptions too.
/** @param {string} src @returns {Promise<BuiltInst>} */
async function instrument(src) {
  /** @type {string | BuiltInst | undefined} */
  let inst;
  const result = await splRunner.run(src,{
    song: () => ({tracks:[]}), has: id => id==='design.instrument', check: () => [],
    exec: (_,args) => { inst = args.instrument; return true; },
    lib: name => read('spl/libraries/'+name+'.spl')
  });
  assert.ok(result.ok,result.error);
  assert.ok(inst);
  if (typeof inst === 'string') {
    /** @type {BuiltInst} */
    const parsed = JSON.parse(inst);
    return parsed;
  }
  return inst;
}
/** @param {BuiltInst} inst @param {number} [pos] @returns {[SynthTrack]} */
const built = (inst,pos=0) => [{patch:{algo:11,filter:0,ops:[{type:'BUILT',inst,level:100,pos}]}}];
for (const {prog,name} of gm.entries) {
  const inst = await instrument(`use "gm-bank"\ndesign.instrument instrument=gm_program(${prog})`);
  check('SPL '+name,built(inst));
}
check('SPL drum kit',built(await instrument(read('spl/instruments/gm-drums.spl'))));
for (const pad of spl.meta.n9DrumKit) check(pad.name,built(await spl.neural9Instrument(0,0,pad.pa,pad.pb)));
// Keep the registry cold for every negative check. A loaded card would
// mask an unexpected request. Positive checks each start a new engine.
/** @type {Array<[string, unknown[], string[]]>} */
const positive = [];
/** @param {string} name @param {unknown[]} tracks */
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
  assert.ok(typeof graph.instrument === 'string');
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
const inst = await spl.neural9Instrument(0, 0, 89, 14);
/** @param {string} name @param {unknown[]} tracks @param {string[]} expected */
function play(name, tracks, expected) {
  check(name,tracks,expected);
  for (let i=0;i<64;i++) m._s88_process(128);
  call('noteOn',[0,60,100]);
  /** @type {number[]} */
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

// Run the real worklet before either bank has been listed. A card arriving
// just inside the two-second wait must sound from the first attack.
/** @param {{ out: Float32Array[][] }} w */
const leftOut = w => {
  const ch = w.out[0]?.[0];
  assert.ok(ch);
  return ch;
};
async function coldWorklet() {
  const engine = await factory.of(program, {});
  const {worklet} = await import('./worklet-scope.mjs');
  let w;
  Reflect.set(globalThis, 'AudioWorkletProcessor', class {});
  try { w = await worklet({engine,pieces:factory.pieces}); }
  finally { Reflect.deleteProperty(globalThis, 'AudioWorkletProcessor'); }
  /** @param {string} cmd @param {...unknown} args */
  const send = (cmd,...args) => w.ask({type:'call',cmd,args});
  return {w, send};
}
/** @param {boolean} delay */
async function firstNote(delay) {
  const {w,send} = await coldWorklet();
  assert.equal(await send('setSong',JSON.stringify({v:5,tracks:built(inst)})),true);
  const need = w.said.find(x=>x.type==='need')?.list;
  assert.equal(need?.[0][1],morph);
  const deliver = () => w.tell({type:'pieces',list:[[need[0][0],Uint8Array.from(readFileSync(join(ui,morph))).buffer]]});
  if (!delay) { w.turn(700); deliver(); }
  const hit = send('noteOn',0,60,100);
  const ready = w.ask({type:'settled'});
  if (delay) {
    w.turn(700);
    assert.equal(w.said.filter(x=>x.type==='result').length,1);
    assert.ok(leftOut(w).every(x=>x===0));
    deliver();
  }
  await Promise.all([hit,ready]);
  /** @type {number[]} */
  const samples = [];
  for(let i=0;i<90;i++){ w.turn(1); samples.push(...leftOut(w)); }
  assert.ok(samples.some(x=>Math.abs(x)>.001));
  await send('noteOff',0,60);
  w.tell({type:'dispose'});
  return samples;
}
assert.deepEqual(await firstNote(true),await firstNote(false));
console.log('A delayed first note renders with the complete card');

// A render with no preceding live engine resolves the same card by name.
await cold({});
/** @type {string[]} */
const fromDisk = [];
assert.equal(call('setSong',[JSON.stringify({v:5,tracks:built(inst)})],(file,at,n) => {
  fromDisk.push(file);
  return piece(file,at,n);
}),true);
assert.deepEqual(fromDisk,[morph]);

// Listen well past the seeded buffer. At full EXCITE the output is only
// grains, so changing the source has to change the signal in the ring.
/** @param {{ core: number, prog: number, name?: string }} source */
async function grains(source) {
  await cold();
  const graph = await spl.neural9Of(source,{core:4,prog:88});
  const ddsp = graph.parts?.find(p=>p.kind==='ddsp');
  assert.ok(ddsp?.set);
  ddsp.set.couple = 1;
  const tracks = built(graph,127);
  tracks[0].patch.ops[0].fb = 30;
  check('grain excitation',tracks);
  call('noteOn',[0,60,100]);
  /** @type {number[]} */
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
  const voices = spl.meta.n9CoreVoices[core];
  assert.ok(voices?.[0] && voices[1]);
  const [a,b] = voices;
  const x = await grains({core,...a}), y = await grains({core,...b});
  assert.ok(x.some((v,i)=>Math.abs(v-(y[i] ?? 0))>.001),'grains hear core '+core);
}

// Isolate one slot at a time. The default second slot itself needs MORPH.
{
  const source = read('web-backend.js');
  const files = Function('M', source.slice(source.indexOf('const nets ='), source.indexOf('function releaseSingers')) +
    'return cardFilesFor;')({trackSingers: () => [], singerFile: String});
  /** @type {ReadonlyArray<[number, number, string[]]>} */
  const slotCases = [[.2, 200, [morph]], [.49, 127.49, [morph]], [.5, 56, []],
    [0, 127.5, []], [0, 191.49, []], [0, 191.5, [morph]], [6.6, 60, [voice]]];
  for (const [core, prog, expected] of slotCases) {
    for (const side of /** @type {const} */ (['A','B'])) {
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
    assert.ok(leftOut(w).some(x=>Math.abs(x)>.001));
    await send('setSong',song);
    w.tell({type:'pieces',list:[[id,null]]});
    assert.equal(w.p.cards.size,1,'late failure belongs to abandoned request');
  } else {
    const up = send('noteOff',0,60);
    w.turn(640); // delivery at 700 blocks, before the deadline
    w.tell({type:'pieces',list:[[id,Uint8Array.from(readFileSync(join(ui,morph))).buffer]]});
    await Promise.all([down,up]);
    w.turn(45);
    assert.ok(leftOut(w).some(x=>Math.abs(x)>.001),'short tap has a sounding interval');
    w.turn(800);
    assert.ok(leftOut(w).every(x=>Math.abs(x)<.001),'tap released');
  }
  w.tell({type:'dispose'});
}
console.log('Card selection, abandoned requests and short taps passed');

const osc = {type:'OSC', level:100};
/** @param {TrackOp} op @returns {SynthTrack} */
const trackOf = op => ({patch:{algo:11, ops:[op]}});
/** @param {...SynthTrack} tracks */
const songOf = (...tracks) => JSON.stringify({v:5, tracks});
const plainSong = songOf(trackOf(osc));
const neural = built(inst)[0], vox = trackOf({type:'VOICE', engine:4, text:'hello', level:100});
// Give the real worklet the page's answer, including the reason. Neither
// side may depend on the other's clock to release play and settled.
const backendSource = read('web-backend.js');
const cardBackend = backendSource.slice(backendSource.indexOf('const nets ='), backendSource.indexOf('// LISTEN ON ('));
for (const [failure, track] of /** @type {const} */ ([
  ['404', neural], ['offline', vox], ['slow', trackOf({type:'VOICE',engine:6,level:100})], ['absent', neural]
])) {
  const {w,send} = await coldWorklet();
  // On phones a healthy second card must get its turn before the deadline.
  const phone = failure === 'slow';
  await send('setSong',songOf(track,phone ? vox : trackOf(osc)));
  const need = w.said.find(x=>x.type==='need');
  assert.equal(need.list.length,phone ? 2 : 1);
  const [[id,file]] = need.list;
  const hit = send('noteOn',0,60,110), play = send('play'), settled = w.ask({type:'settled'});
  w.turn(30);
  assert.equal(w.said.filter(x=>x.type==='result').length,1);
  const port = {postMessage:w.tell};
  /** @type {string[]} */
  const messages = [];
  const page = Function('node','fetch','window','setTimeout','phone',`
    const M={SINGERS:[0], singerFile:()=> 'cards/singer-soprano.bin', singerCards:{}};
    const log={warn(){}};
    ${cardBackend}
    return {give,cardStatus};
  `)({port}, async (/** @type {string} */ path) => {
    if (phone && path===voice) return new Response(Uint8Array.from(readFileSync(join(ui,path))));
    if (failure==='404') return {ok:false,status:404};
    if (failure==='offline') throw Error('offline');
    return new Promise(()=>{});
  }, {S88L10n:require('../ui/lib/l10n/index.js'), S88Host:{say:(/** @type {string} */ s)=>messages.push(s)}},
  (/** @type {()=>void} */ fn, /** @type {number} */ ms)=>setTimeout(()=>{
    assert.ok(ms >= 500, 'card wait too short: ' + ms);
    // Advance the audio clock by the actual budget assigned to this
    // download. Spending the whole two seconds would lose the VOX card.
    w.turn(Math.ceil(ms * 48 / 128));
    fn();
  },0), phone);
  if (failure==='absent') w.turn(760);
  else await page.give(port,need.list);
  assert.equal(w.p.due.size,0,failure);
  assert.equal(w.p.cards.size,0);
  await Promise.all([hit,play,settled]);
  for (const m of w.said) if (m.type==='cardStatus') page.cardStatus(m);
  assert.equal(messages.length,1);
  const label = file === voice ? 'VOX ML' : file === morph ? 'Neural 9 Morph' : 'Baritone';
  const firstMsg = messages[0];
  assert.ok(firstMsg && firstMsg.includes(label), firstMsg);
  assert.match(firstMsg,failure==='404'?/not found/i:failure==='offline'?/offline/i:/timed out/i);
  // A late success for the retired request cannot start a second voice.
  w.tell({type:'pieces',list:[[id,Uint8Array.from(readFileSync(join(ui,file))).buffer]]});
  for (let i=0;i<90;++i) {
    w.turn(1);
    const out0 = w.out[0];
    assert.ok(out0 && out0.every(ch=>ch.every(v=>v===0)),failure+' leaked');
  }
  const lastStatus = w.said.filter((/** @type {{ type: string; json?: string }} */ m)=>m.type==='status').at(-1);
  assert.ok(lastStatus && typeof lastStatus.json === 'string');
  assert.equal(JSON.parse(lastStatus.json).transport.playing,true);
  assert.equal(w.said.filter(m=>m.type==='cardStatus').length,need.list.length);
  await send('noteOn',1,64,110);
  w.turn(30);
  assert.ok(leftOut(w).some(v=>Math.abs(v)>.01),'other voice must play');
  w.tell({type:'dispose'});
}
console.log('Missing, offline, slow and unanswered cards leave only their voice silent');

for (const cmd of ['setSong','replaceSong']) {
  const {w,send} = await coldWorklet();
  assert.equal(await send('setSong',songOf(neural),1),true);
  const down = send('noteOn',0,60,100), start = send('play');
  assert.equal(await send(cmd,'{"v":5,"tracks":[]}',1),false);
  assert.equal(w.p.held.length,2);
  assert.equal(w.p.cards.size,1);
  assert.equal(await send(cmd,plainSong,1),true);
  assert.deepEqual(await Promise.all([down,start]),[false,false]);
  w.tell({type:'dispose'});
}

const opPath = ['tracks',0,'patch','ops',0];
/** @type {ReadonlyArray<[string, SynthTrack[], unknown[], number]>} */
const patchCases = [
  ['editSong',[neural],[[[opPath,osc]]],0],
  ['editSong',[neural,neural],[[[opPath,osc]]],1],
  ['setValues',[vox],[[[[...opPath,'engine'],0]]],0],
  ['backToOwn',[neural],[],0],
  ['setSong',[neural],[songOf(neural)],1],
  ['replaceSong',[neural,vox],[songOf(neural)],1],
  ['setSong',[neural,trackOf({type:'SAMPLE',sample:0,level:100})],[plainSong],0],
];
for (const [cmd,tracks,args,retained] of patchCases) {
  const {w,send} = await coldWorklet();
  const sample = tracks[1]?.patch.ops[0].type === 'SAMPLE';
  if (sample) await w.ask({type:'library', json:banks.lib?.json, bytes:(banks.lib?.buf.length ?? 0)-44});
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
/** @type {ReadonlyArray<[SynthTrack, string]>} */
const retryCases = [[neural,morph],[vox,voice]];
for (const [track,file] of retryCases) {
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
  const [id] = w.p.cards.keys();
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
    const runOpts = { cwd: process.cwd(), env: { ...process.env, ENGINE: resolve(engine, '..') } };
    execFileSync(process.execPath, [join(ui, '../tools/sing/engine/whole.mjs'), 'take',
      join(ui, 'songs/river.json'), out, '0', '.25'], runOpts);
    const wav = readFileSync(out);
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.ok(wav.subarray(44).some(x => x !== 0));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
assert.doesNotMatch(read('spl/next.json'), /NEURON (JAZZ TOM|OPEN HAT|SIDE STICK)/);
assert.doesNotMatch(inventory, /move a control/i);
assert.match(read('../tools/playernet_train/RESULTS.md').split('\n')[0] ?? '', /neural9-morph/i);
console.log('Whole-song take and network names passed');
