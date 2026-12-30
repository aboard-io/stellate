import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

/**
 * @typedef {{ sample: number; right?: number; [k: string]: string | number | undefined }} TestRegion
 * @typedef {{ name?: string; sampler?: { regions: TestRegion[] }; [k: string]: string | number | object | undefined }} TestPatch
 * @typedef {{ mode: number; patch?: TestPatch }} TestTrack
 * @typedef {{ tracks: TestTrack[] }} TestSong
 * @typedef {{ song: TestSong; samples: { user?: boolean; cat?: string }[] }} TestModel
 * @typedef {{ ready: Promise<void>; M: TestModel; undo(): void }} HeadlessHandle
 * @typedef {{ exec(id: string, args: object): unknown; whyNot(id: string, args: object): string }} TestCommands
 * @typedef {{ ops: { value: { sampler?: { regions: TestRegion[] } } }[]; inv: { value: { sampler?: { regions: TestRegion[] } } | TestRegion }[] }} TestHistEntry
 * @typedef {{ errors: unknown[]; history: TestHistEntry[]; dispatch(ops: object[], opts?: object): boolean; undo(): boolean; redo(): boolean; load(song: object, opts?: object): boolean }} TestDoc
 * @typedef {{ set(path: (string | number)[], value: unknown): object; replaceSound(path: (string | number)[], value: unknown): object }} TestOps
 * @typedef {{ write(song: TestSong): string; build(val: unknown): TestSong }} TestSongSpl
 * @typedef {{ run(src: string, host: object, state?: object): Promise<{ ok: boolean; error?: string }> }} TestSpl
 * @typedef {{ validate(song: TestSong): unknown[] }} TestSchema
 * @typedef {{ exportSong(song: TestSong, m: TestModel, samples: unknown[]): Promise<Uint8Array>; importSong(bytes: Uint8Array): Promise<{ json: string }> }} TestPng
 * @typedef {{ splHost: object; jam: { state: { connected: boolean; opsSent: number }; syncSong(): boolean } }} TestApp
 * @typedef {{ say: (s: string) => void }} TestHost
 * @typedef {{ put(song: TestSong): Promise<boolean> }} TestKeptSong
 */

/** @param {unknown} v @returns {v is { boot(): HeadlessHandle }} */
function isHeadless(v) { return typeof v === 'object' && v !== null && 'boot' in v && typeof v.boot === 'function'; }

const rawHeadless = createRequire(import.meta.url)('./headless.js');
assert.ok(isHeadless(rawHeadless));
const H = rawHeadless.boot();
await H.ready;

/** @param {unknown} v @returns {v is TestCommands} */
const isCommands = v => typeof v === 'object' && v !== null && 'exec' in v && 'whyNot' in v;
/** @param {unknown} v @returns {v is TestDoc} */
const isDoc = v => typeof v === 'object' && v !== null && 'dispatch' in v && 'history' in v;
/** @param {unknown} v @returns {v is TestOps} */
const isOps = v => typeof v === 'object' && v !== null && 'set' in v;
/** @param {unknown} v @returns {v is TestSongSpl} */
const isSongSpl = v => typeof v === 'object' && v !== null && 'write' in v && 'build' in v;
/** @param {unknown} v @returns {v is TestSpl} */
const isSpl = v => typeof v === 'object' && v !== null && 'run' in v;
/** @param {unknown} v @returns {v is TestSchema} */
const isSchema = v => typeof v === 'object' && v !== null && 'validate' in v;
/** @param {unknown} v @returns {v is TestPng} */
const isPng = v => typeof v === 'object' && v !== null && 'exportSong' in v && 'importSong' in v;
/** @param {unknown} v @returns {v is TestApp} */
const isApp = v => typeof v === 'object' && v !== null && 'splHost' in v && 'jam' in v;
/** @param {unknown} v @returns {v is TestHost} */
const isHost = v => typeof v === 'object' && v !== null;
/** @param {unknown} v @returns {v is TestKeptSong} */
const isKeptSong = v => typeof v === 'object' && v !== null && 'put' in v;

const rawC = Reflect.get(window, 'S88C'); assert.ok(isCommands(rawC)); const C = rawC;
const rawD = Reflect.get(window, 'S88Doc'); assert.ok(isDoc(rawD)); const D = rawD;
const rawO = Reflect.get(window, 'S88Ops'); assert.ok(isOps(rawO)); const O = rawO;
const rawX = Reflect.get(window, 'S88SongSpl'); assert.ok(isSongSpl(rawX)); const X = rawX;
const rawSpl = Reflect.get(window, 'S88Spl'); assert.ok(isSpl(rawSpl)); const Spl = rawSpl;
const rawS = Reflect.get(window, 'S88Schema'); assert.ok(isSchema(rawS)); const S = rawS;
const rawP = Reflect.get(window, 'S88PNG'); assert.ok(isPng(rawP)); const P = rawP;
const rawApp = Reflect.get(window, 'S88App'); assert.ok(isApp(rawApp)); const App = rawApp;
const rawHost = Reflect.get(window, 'S88Host'); assert.ok(isHost(rawHost)); const Host = rawHost;

const track=H.M.song.tracks.findIndex(t=>t.mode===0);
const rows=()=>{
  const list = H.M.song.tracks[track]?.patch?.sampler?.regions;
  assert.ok(list);
  return list;
};
const region=()=>{
  const r = rows()[0];
  assert.ok(r);
  return r;
};
assert.notEqual(C.exec('sample.map',{t:track,map:{regions:[{sample:0,lovel:32,hivel:80,ampeg_release:.4}]}}),false);
assert.equal(region().lovel,32);
assert(C.whyNot('sample.region',{t:track,i:0,values:{lovel:100}}));
assert.notEqual(C.exec('sample.regionLoop',{t:track,i:0,start:15,end:255,fade:.002}),false);
assert.equal(region().loop_end,255);
H.undo();
assert.equal(region().loop_end,undefined);
assert.deepEqual(D.errors,[]);
console.log('Sampler commands and undo passed');
/** @type {unknown} */
let value;
const r=await Spl.run(X.write(H.M.song),{song:()=>H.M.song,here:()=>({}),has:()=>true,check:()=>[],whyNot:()=>'',lib:()=>null,
  exec:(/** @type {string} */ _id,/** @type {{ value: unknown }} */ args)=>{value=args.value;return true;}},{vars:new Map(),defs:Object.create(null),loaded:new Set(),rng:88});
assert(r.ok,r.error);
assert.deepEqual(X.build(value).tracks[track]?.patch?.sampler?.regions[0],region());
console.log('Sampler SPL round trip passed');
const script='sample.region track='+track+' i=0 values={lovel: 24, hivel: 90}\nsample.regionLoop track='+track+' i=0 start=4800 end=9599 fade=0.01 mode="loop_sustain"';
const edit=await Spl.run(script,App.splHost);
assert(edit.ok,edit.error);
assert.equal(region().loop_end,9599);
assert.equal(region().lovel,24);
console.log('Manual sampler script passed');
/** @param {TestRegion[]} regions */
const why=regions=>C.whyNot('sample.map',{t:track,map:{regions}});
for (const loop_mode of ['no_loop','one_shot','loop_continuous','loop_sustain'])
  assert.equal(!!why([{sample:0,loop_mode,loop_start:0,loop_end:0}]),loop_mode.startsWith('loop_'));
assert(!why([{sample:0,lokey:-1,hikey:-1,on_locc64:64}]));
assert(why([{sample:0,lokey:-1,hikey:-1}]));
assert(!why(Array(12338).fill({sample:0})));
assert(why(Array(12339).fill({sample:0})));
console.log('Inactive bounds, pedal and region limits passed');
const M=H.M;
/** @param {TestRegion[]} regions */
const apply=regions=>C.exec('sample.map',{t:track,map:{regions}});
assert(apply([{sample:0,lokey:-1,hikey:-1,on_locc64:64}]));
assert.equal(region().lokey,-1);
const bank=Array.from({length:12338},(_,i)=>({sample:0,lokey:i%128,hikey:i%128,
  pitch_keycenter:i%128,lovel:i>>7,hivel:i>>7,region_label:'R'+i,volume:-3}));
assert(apply(bank));
const original=rows();
assert(Object.isFrozen(original) && Object.isFrozen(original[0]));
assert.equal(D.history.at(-1)?.ops[0]?.value.sampler?.regions,original);
if (bank[0]) bank[0].volume=1;
assert.equal(region().volume,-3);
const rename={...M.song.tracks[track]?.patch,name:'Soft'};
assert(D.dispatch([O.set(['tracks',track,'patch'],rename)]));
assert.equal(rows(),original);
const lastHist = D.history.at(-1);
assert.ok(lastHist);
const inv0 = lastHist.inv[0]?.value;
assert.equal(inv0 && typeof inv0 === 'object' && 'sampler' in inv0 && inv0.sampler && typeof inv0.sampler === 'object' && 'regions' in inv0.sampler ? inv0.sampler.regions : undefined,original);
assert.equal(lastHist.ops[0]?.value.sampler?.regions,original);
assert(D.undo() && rows()===original && D.redo() && rows()===original);
assert(C.exec('sample.region',{t:track,i:12337,values:{volume:-6}}));
assert.equal(rows()[0],original[0]);
assert.equal(D.history.at(-1)?.inv[0]?.value,original.at(-1));
assert(D.undo());
assert.equal(rows().at(-1),original.at(-1));
assert(D.redo());
assert.equal(rows().at(-1)?.volume,-6);
assert.deepEqual(S.validate(M.song),[]);
const disk=await P.exportSong(M.song,M,[]);
assert(D.load(JSON.parse((await P.importSong(disk)).json),{undoable:true}));
assert.equal(rows().length,12338);
assert(D.undo() && D.redo());
assert(D.dispatch([O.set(['tracks',track,'patch'],M.song.tracks[track]?.patch)],{source:'remote',history:false}));
assert.deepEqual(D.errors,[]);
console.log('Maximum bank, immutable undo references, open and remote patch passed');
// Peers cannot interpret a sender's user-bank indices.
const jam=App.jam;
/** @type {string[]} */
const notices=[];
Host.say=s=>{notices.push(s);};
jam.state.connected=true;
M.samples[0]={user:true,cat:'SFZ'};
assert.equal(jam.syncSong(),false);
assert.match(notices.at(-1) ?? '',/PNG.*SFZ/);
const sent=jam.state.opsSent;
assert(C.exec('sample.region',{t:track,i:0,values:{volume:-6}}));
assert.equal(jam.state.opsSent,sent);
const other=M.song.tracks.findIndex((t,i)=>i!==track && t.patch);
assert(other>=0);
const n=notices.length;
assert(D.dispatch([O.set(['tracks',other,'patch','cut'],64)]));
assert.equal(jam.state.opsSent,sent+1);
assert.equal(notices.length,n);
assert(D.dispatch([O.set(['tracks',track,'patch','sampler','regions',0,'volume'],-5),
  O.set(['tracks',other,'patch','cut'],63)]));
assert.equal(jam.state.opsSent,sent+2);
assert(D.dispatch([O.set(['tracks',track,'patch','cut'],66)]));
assert.equal(jam.state.opsSent,sent+3);
assert(D.dispatch([O.replaceSound(['tracks',other,'patch'],M.song.tracks[track]?.patch)]));
assert.equal(jam.state.opsSent,sent+3);
jam.state.connected=false;
console.log('Jam refuses local recordings with a disk and zip hint');
// A bank this large goes directly to the large store.
createRequire(import.meta.url)('../ui/kept-song.js');
let puts=0;
/** @type {string | undefined} */
let large;
Reflect.set(globalThis,'localStorage',{setItem(){puts++;},removeItem(){}});
Reflect.set(globalThis,'indexedDB',{open(){
  /** @type {{ onsuccess?: () => void; result: { close(): void; transaction(): { oncomplete?: () => void; objectStore(): { put(text: string): { result: boolean } } } } }} */
  const request={result:{close(){},transaction(){
    /** @type {{ oncomplete?: () => void; objectStore(): { put(text: string): { result: boolean } } }} */
    const tx={objectStore:()=>({put:text=>{large=text;return {result:true};}})};
    queueMicrotask(()=>tx.oncomplete?.());
    return tx;
  }}};
  queueMicrotask(()=>request.onsuccess?.());
  return request;
}});
const rawKept = Reflect.get(window, 'S88KeptSong');
assert.ok(isKeptSong(rawKept));
assert(await rawKept.put(M.song));
assert.equal(puts,0);
assert.equal(large,JSON.stringify(M.song));
console.log('Large autosave bypasses localStorage');
