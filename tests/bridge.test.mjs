// ui/bridge.js on the WebAssembly engine, in node: model.js + a stand-in for web-backend.js (the same engine, called
// directly instead of through a worklet) + bridge.js, then the M API the screen uses.
//   node tests/bridge.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { banks } from './banks.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const built = f => process.env.S88_ENGINE_DIR ? join(root,process.env.S88_ENGINE_DIR,f) : ui(f);
const m = await require(built('s88engine.js'))({ wasmBinary: readFileSync(built('s88engine.wasm')), print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(48000, 128);
const read = f => { try { return readFileSync(ui(f)); } catch { return null; } };
banks(m, require(built('s88engine.js')));
const engineCall = (cmd, args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };
engineCall('setSong', [readFileSync(ui('songs/river.json'), 'utf8')]);
const statusFns = new Set();
const pump = blocks => { for (let k = 0; k < blocks; ++k) m._s88_process(128); const j = m.UTF8ToString(m._s88_status(1)); for (const fn of statusFns) fn(j); };
const fakeFetch = async f => new Response(readFileSync(ui(f)));
/** @type {{track:number,slot:number,isInstrument:number}[]} */
const freezeCalls = [];
const window = {
  S88Web: {
    call: async (cmd, ...args) => cmd === 'host.freezeSlot' ? freezeCalls.push(args[0]) : (cmd === 'settings' ? Object.assign(engineCall(cmd, args), { plugin: false, wrapper: 'Web' }) : engineCall(cmd, args)),
    addEventListener: (n, fn) => statusFns.add(fn),
    start: () => true, context: () => null, enableMidi: async () => false,
  },
};
const ctx = vm.createContext({ window, structuredClone, fetch: fakeFetch, performance: { now: () => Date.now() }, setTimeout, clearTimeout, atob: s => Buffer.from(s, 'base64').toString('binary'),
  btoa: s => Buffer.from(s, 'binary').toString('base64'), console, Math, Date, JSON });
for (const f of ['model.js', 'bridge.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), ctx, { filename: f });
const M = window.S88;
await M.ready;
M.plugin = true;
await M.host.freezeSlot(0, 2, true);
M.plugin = false;
const frozen = freezeCalls[0];
check(frozen?.track === 0 && frozen.slot === 2 && frozen.isInstrument === 1, 'freeze requests the instrument worker');
check(M.backend === 'web' && M.song.name === 'RIVER' && M.song.v === 5 && M.song.tracks.length === 9 && M.samples.length > 1, 'bridge on the web backend: ready with the song and the samples');
// the song's commands (M.standing among them) can load while the engine's first song is on its way: it is not dropped for that
{
  let fault=0, sent=0, refused=0;
  const late = { S88Web: { ...window.S88Web, call: async (cmd, ...args) => {
    if (cmd==='setSong' && fault) {
      sent++;
      if (fault===1) throw Error('Unable to load a worklet module');
      return {error:'Song exceeds memory'};
    }
    const got = await window.S88Web.call(cmd, ...args);
    if (cmd === 'getSong') late.S88.standing = () => ({ song: 0, look: 0 });
    return got;
  }, addEventListener() {} } };
  const box = vm.createContext({ ...ctx, window: late });
  for (const f of ['model.js', 'bridge.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), box, { filename: f });
  await late.S88.ready;
  check(late.S88.song?.name === 'RIVER' && late.S88.song.tracks.length === 9, 'the first song is kept when the commands load while it is on its way');
  late.S88.onLeft = () => refused++;
  for (fault of [1,2]) {
    late.S88.standing=()=>({song:fault,look:0});
    late.S88.commit(); late.S88.flush();
    await new Promise(ok=>setTimeout(ok,10));
    check(sent===fault && refused===fault-1, fault===1?'a rejected worklet is not a memory refusal':'an engine refusal is still reported');
  }
}
// the plug-in states a stranger's file brought are held still when the app is opened again
{
  const again = { S88Web: { ...window.S88Web, addEventListener() {}, call: async (/** @type {string} */ cmd, /** @type {unknown[]} */ ...args) => cmd === 'host.heldStates'
    ? { untrusted: ['sha256:w'], declined: ['sha256:n'] } : cmd === 'settings' ? { ...await window.S88Web.call(cmd, ...args), hosting: true } : window.S88Web.call(cmd, ...args) } };
  const box = vm.createContext({ ...ctx, window: again });
  for (const f of ['model.js', 'bridge.js']) vm.runInContext(readFileSync(ui(f), 'utf8'), box, { filename: f });
  const opened = Reflect.get(again, 'S88');
  opened.plugin = true; // (as under JUCE; the settings have not come yet)
  await opened.ready;
  check([...opened.pendingStateApproval || []].join() === 'sha256:w' && [...opened.declinedStateRefs || []].join() === 'sha256:n', 'opened again: held and declined plug-in states are known to the page');
}
M.play();
pump(400);
console.log('     ', M.transport.playing, M.meters[M.MAX_TRACKS], M.masterMeter, JSON.stringify(M.status.meters));
check(M.transport.playing && M.meters[M.MAX_TRACKS] > 0.01 && Math.abs(M.masterMeter - M.meters[M.MAX_TRACKS]) < 1e-6, 'status: playing, the master meter after the tracks');
check(typeof M.status.slots === 'number' && M.status.slotsMax === ((M.song.limits && M.song.limits.operators) || M.BUDGET.pool) && M.status.slots <= M.status.slotsMax && Array.isArray(M.status.stolen), 'status: the slots in use, the pool, the notes taken (section 22)');
// an edit to the song, committed, reaches the engine (tracks and scenes are the screen kernel's edits now: tests/commands/kernel.js)
const n0 = M.song.tracks.length;
M.song = { ...M.song, name: 'EDITED', bpm: 97 };
M.commit();
await new Promise(r => setTimeout(r, 80)); // the commit
pump(40);
{ const got = JSON.parse(engineCall('getSong', [])); check(got.name === 'EDITED' && got.bpm === 97 && got.tracks.length === n0, 'the engine has the edited song'); }
// An old status can arrive during the 50 ms edit timer or while the audio thread is receiving a patch.
const stale = m.UTF8ToString(m._s88_status(1));
const cut = M.song.tracks[3].patch.cut === 57 ? 58 : 57;
M.song = { ...M.song, tracks: M.song.tracks.map((tr, t) => (t === 3 ? { ...tr, patch: { ...tr.patch, cut } } : tr)) };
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
// Notes are recorded in the engine, and fetched from it. What it did to the song it was sent is done to the song there is now
{
  vm.runInContext(readFileSync(ui('os/doc/ops.js'), 'utf8'), ctx, { filename: 'ops.js' });
  const O = window.S88Ops; M.follow = O.follow;
  const soon = ms => new Promise(r => setTimeout(r, ms));
  let at = { song: 1, look: 1 }, came = 0;
  const write = song => { M.song = song; M.commit(); }, set = (...path) => write(O.applyAll(M.song, [O.set(path.slice(0, -1), path.at(-1))]));
  M.standing = () => ({ ...at });
  M.onEngineSong = song => { if (O.equal(song, M.song)) return; ++came; write(song); };
  // (what the engine is never sent)
  set('midiKnobs', { 7: 'tracks.2.level' });
  set('tracks', 2, 'midiKnobs', { 8: 'level' });
  await soon(120); pump(4);
  const before = JSON.stringify(M.song);
  await M.recorded();
  check(!came && JSON.stringify(M.song) === before, 'with nothing recorded, nothing in the song changes');
  M.transport.rec = true; M.transport.quant = 0;
  M.play(); pump(200);
  const t = 2, notes = () => M.song.tracks[t].patterns.reduce((n, p) => n + p.notes.length, 0);
  const inEngine = () => JSON.parse(engineCall('getSong', [])).tracks[t].patterns.reduce((n, p) => n + p.notes.length, 0);
  const strike = n => { engineCall('liveNoteOn', [t, n, 100]); m._s88_process(128); engineCall('liveNoteOff', [t, n]); m._s88_process(128); m._s88_process(128); m._s88_status(1); };
  let had = notes();
  strike(3); await M.recorded();
  check(M.unheard() && came === 1 && notes() === had + 1, 'a note that is recorded comes into the song');
  check(M.song.midiKnobs?.[7] && M.song.tracks[2].midiKnobs?.[8], 'and takes nothing away');
  // (a pattern is written in just after a note is played, and before it is fetched)
  had = notes();
  strike(4);
  const p = M.song.tracks[t].patterns.findIndex(q => q.notes.length);
  set('tracks', t, 'patterns', p, 'notes', M.song.tracks[t].patterns[p].notes.concat({ s: 1, n: 5, l: 1, v: 90, p: 100, c: 0, r: 1, o: 0 }));
  await soon(150);
  check(notes() === had + 2 && inEngine() === notes(), 'what is written then and what was played are both there, here and in the engine');
  // (a track comes, or one goes, while a note is on its way)
  had = notes();
  strike(6); const late = M.recorded();
  write({ ...M.song, tracks: M.song.tracks.concat({ ...O.clone(M.song.tracks[1]), name: 'NEW' }), scenes: M.song.scenes.map(q => ({ ...q, pats: q.pats.concat(0) })) });
  await late; await soon(150);
  check(M.song.tracks.at(-1).name === 'NEW' && notes() === had + 1 && inEngine() === notes(), 'nor does it take a new track away');
  had = notes();
  strike(7); const other = M.recorded(); at = { song: 2, look: 1 }; await other;
  check(notes() === had, 'for another document it is nothing');
  M.stop(); M.transport.rec = false;
  M.standing = M.onEngineSong = undefined;
}
// a report that was on its way when a pattern was chosen still has the one that was left: the choice stands. An engine that goes on
// saying so has a reason of its own, and is heard after a second
{
  const O = window.S88Ops, soon = ms => new Promise(r => setTimeout(r, ms)), set = (...path) => { M.song = O.applyAll(M.song, [O.set(path.slice(0, -1), path.at(-1))]); M.commit(); };
  const t = 1, say = cur => { const st = JSON.parse(m.UTF8ToString(m._s88_status(1))); st.cur[t] = cur; for (const fn of statusFns) fn(JSON.stringify(st)); }, now = () => M.song.tracks[t].cur;
  M.stop(); M.commit(); await soon(100); while (M.song.tracks[t].patterns.length < 2) set('tracks', t, 'patterns', M.song.tracks[t].patterns.concat(O.clone(M.song.tracks[t].patterns[0]))); await soon(400);
  set('tracks', t, 'cur', 0); say(0); set('tracks', t, 'cur', 1); say(0); say(0);
  check(now() === 1, 'a late report does not put back the pattern that was left');
  say(1); say(0); check(now() === 0, 'once the engine has said the same, what it plays next is followed');
  set('tracks', t, 'cur', 1); say(0); await soon(1100); say(0); check(now() === 0, 'and an engine that stays with its own is heard after a second');
}
// The editor fetches large samples in pieces. A short final piece and
// the two frame boundaries must reconstruct exactly the engine's shorts.
{
  const samples=Float32Array.from({length:131079},(_,i)=>Math.sin(i/101)*.8);
  const id=engineCall('importPcm',[Buffer.from(samples.buffer).toString('base64'),48000,'chunks']);
  check(id>=0 && await M.sampleZone(id,{sfz:1,group:'chunked'}),'large recording zoned');
  const expected=Buffer.from(engineCall('getSample',[id]).pcm,'base64');
  /** @type {Float32Array} */
  const data=M.samples[id].data;
  check(data.length===samples.length && data.every((v,i)=>Math.round(v*32767)===expected.readInt16LE(2*i)),
        'the waveform cache received every frame in order');
}
// The loudest frame is on the right in the final short block. Normalizing
// each channel (or each block) separately would change the earlier frames.
{
  const n=65539, pair=new Float32Array(n*2);
  for(let k=0;k<n;k++) { pair[k*2]=.25; pair[k*2+1]=-.125; }
  pair[2*n-1]=-1;
  const id=engineCall('importPcm',[Buffer.from(pair.buffer).toString('base64'),48000,'pair',2,1]);
  check(id>=0 && await M.sampleZone(id,{sfz:1,group:'pair',peak:.8}),'stereo recording zoned');
  const s=M.samples[id];
  check(s.loop===0 && s.loopEnd===n && s.right.length===n &&
    [0,8191,8192,32768,65538].every(k=>Math.abs(s.data[k]-.2)<.00005 &&
      Math.abs(s.right[k]+(k===n-1?.8:.1))<.00005),'stereo cache, wrap and common scale across blocks');
  const count=engineCall('getSamples',[]).length;
  const ticket=engineCall('sampleBegin',[3,48000]);
  check(ticket>0 && !engineCall('samplePart',[ticket,1,'AAAAAA==']) &&
    engineCall('samplePart',[ticket,0,'AAAAAA==']) && engineCall('sampleEnd',[ticket,48000,'short'])<0 &&
    engineCall('getSamples',[]).length===count,'out-of-order or incomplete stereo cannot publish');
}
const files = Object.keys(M.files);
check(files.length === 9, 'M.files: ' + files.join(' '));
console.log(failures ? 'BRIDGE TEST FAILED' : 'BRIDGE TEST PASSED');
process.exit(failures ? 1 : 0);
