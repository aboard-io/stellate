// ui/bridge.js on the WebAssembly engine, in node: model.js + a stand-in for web-backend.js (the same engine, called
// directly instead of through a worklet) + bridge.js, then the M API the screen uses.
//   node tests/bridge.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const m = await require(ui('s88engine.js'))({ wasmBinary: readFileSync(ui('s88engine.wasm')), print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(48000, 128);
const read = f => { try { return readFileSync(ui(f)); } catch { return null; } };
const lib = read('samples.wav');
{ const pj = str(readFileSync(ui('samples.json'), 'utf8')), pb = m._malloc(lib.length); m.HEAPU8.set(lib, pb); m._s88_load_library(pj, pb, lib.length); }
{ const tw = read('tables.wav'), tj = str(readFileSync(ui('tables.json'), 'utf8')), pt = m._malloc(tw.length); m.HEAPU8.set(tw, pt); m._s88_load_tables(tj, pt, tw.length); }
const engineCall = (cmd, args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
engineCall('setSong', [readFileSync(ui('songs/river.json'), 'utf8')]);
const statusFns = new Set();
const pump = blocks => { for (let k = 0; k < blocks; ++k) m._s88_process(128); const j = m.UTF8ToString(m._s88_status(1)); for (const fn of statusFns) fn(j); };
const fakeFetch = async f => { const b = read(f); if (!b) throw new Error('no ' + f); return { ok: true, text: async () => b.toString('utf8'), json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const window = {
  S88Web: {
    call: async (cmd, ...args) => (cmd === 'settings' ? Object.assign(engineCall(cmd, args), { plugin: false, wrapper: 'Web' }) : engineCall(cmd, args)),
    addEventListener: (n, fn) => statusFns.add(fn),
    start: () => true, context: () => null, enableMidi: async () => false,
  },
};
const ctx = vm.createContext({ window, fetch: fakeFetch, performance: { now: () => Date.now() }, setTimeout, clearTimeout, atob: s => Buffer.from(s, 'base64').toString('binary'),
  btoa: s => Buffer.from(s, 'binary').toString('base64'), console, Math, Date, JSON });
for (const f of ['model.js', 'bridge.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
const M = window.S88;
await M.ready;
check(M.backend === 'web' && M.song.name === 'RIVER' && M.song.v >= 2 && M.song.tracks.length === 9 && M.samples.length > 1, 'bridge on the web backend: ready with the song and the samples');
M.play();
pump(400);
console.log('     ', M.transport.playing, M.meters[M.MAX_TRACKS], M.masterMeter, JSON.stringify(M.status.meters));
check(M.transport.playing && M.meters[M.MAX_TRACKS] > 0.01 && Math.abs(M.masterMeter - M.meters[M.MAX_TRACKS]) < 1e-6, 'status: playing, the master meter after the tracks');
check(typeof M.status.slots === 'number' && M.status.slotsMax === ((M.song.limits && M.song.limits.operators) || M.BUDGET.pool) && M.status.slots <= M.status.slotsMax && Array.isArray(M.status.stolen), 'status: the slots in use, the pool, the notes taken (section 22)');
// an edit to the song, committed, reaches the engine (tracks and scenes are the screen kernel's edits now: tests/commands/kernel.js)
const n0 = M.song.tracks.length;
M.song.name = 'EDITED'; M.song.bpm = 97;
M.commit();
await new Promise(r => setTimeout(r, 80)); // the commit
pump(40);
{ const got = JSON.parse(engineCall('getSong', [])); check(got.name === 'EDITED' && got.bpm === 97 && got.tracks.length === n0, 'the engine has the edited song'); }
// An old status can arrive during the 50 ms edit timer or while the audio thread is receiving a patch.
const stale = m.UTF8ToString(m._s88_status(1));
const cut = M.song.tracks[3].patch.cut === 57 ? 58 : 57;
M.song.tracks[3].patch.cut = cut;
M.commit();
for (const fn of statusFns) fn(stale);
check(M.song.tracks[3].patch.cut === cut, 'a pending cutoff edit survives an old playback status');
M.flush();
for (const fn of statusFns) fn(stale);
check(M.song.tracks[3].patch.cut === cut, 'an in-flight cutoff edit survives an old playback status');
await new Promise(r => setTimeout(r, 0));
pump(4);
check(M.song.tracks[3].patch.cut === cut, 'the audio engine plays the edited cutoff');
// scenes, perform
await M.launchScene(1);
check(M.scenePending === -1 || M.scenePending === 1, 'launchScene');
pump(1200);
check(M.scenePending === -1 && M.song.curScene === 1, 'the scene arrives at the bar');
await M.ramp('t2_level', 20, 'JUMP');
pump(20);
check(Math.abs(M.song.tracks[1].level - 20) < 0.01, 'M.ramp: the value comes back into M.song');
await M.stutter(true);
pump(100);
check(M.stutterOn, 'M.stutter');
await M.stutter(false);
// The engine's song was asked for, and it comes late. (Which document it was asked for is S88Doc.standing's to say)
{
  let at = { song: 1, look: 1 }, came = 0;
  M.standing = () => ({ ...at });
  M.onEngineSong = () => { ++came; };
  await M.recorded();
  check(came === 1, 'what was recorded comes into the song');
  let late = M.recorded(); at.song = 2; await late;
  check(came === 1, 'unless another document has come since');
  let asked = 0;
  M.standing = () => { ++asked; return { ...at }; };
  late = M.recorded(); at.look = 2; await late;
  check(asked === 4 && came === 2, 'and if only a look has gone, it is asked for again');
  M.standing = M.onEngineSong = undefined;
}
const files = Object.keys(M.files);
check(files.length === 9, 'M.files: ' + files.join(' '));
console.log(failures ? 'BRIDGE TEST FAILED' : 'BRIDGE TEST PASSED');
process.exit(failures ? 1 : 0);
