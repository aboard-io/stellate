// The sound made ahead (ui/sound-ahead.js) with the engine as shipped: its worker and its worklet side by side here, taking turns. A
// song comes out sample for sample as the engine makes it, whatever is kept ready; a Stop is heard at once, with no step; when none is ready the sound goes down and comes up again; and what the page is told goes with what is heard.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { worklet } from './worklet-scope.mjs';
const require = createRequire(import.meta.url), ui = f => new URL('../ui/' + f, import.meta.url), text = f => readFileSync(ui(f), 'utf8');
const wasmBinary = readFileSync(ui('s88engine.wasm')), S88Engine = require('../ui/s88engine.js'), engine = () => S88Engine({ wasmBinary, print() {}, printErr() {} });
const song = text('songs/river.json'), MADE = 0, READ = 1, SENT = 3, WANT = 4, call = (cmd, ...args) => ({ type: 'call', cmd, args });
const ASLEEP = new Error('asleep'), nap = f => { try { f(); } catch (e) { if (e !== ASLEEP) throw e; } };

async function ahead(want) {
  const sab = new SharedArrayBuffer(128 + 288 * 1024), H = new Int32Array(sab, 0, 16), said = [], m = await engine(); let Thin; H[WANT] = want;
  const common = { SharedArrayBuffer, ArrayBuffer, Int32Array, Uint8Array, Float32Array, Float64Array, structuredClone, sampleRate: 48000, currentTime: 0, currentFrame: 0 };
  const W = vm.createContext({ ...common, S88Engine: { of: async () => m }, setTimeout: f => setTimeout(() => nap(f), 0), close() {}, performance: { now: () => C.currentTime * 1000 },
    Atomics: Object.assign(Object.create(Atomics), { load: Atomics.load, store: Atomics.store, add: Atomics.add, notify: Atomics.notify, wait() { throw ASLEEP; } }),
    importScripts: (...l) => { for (const f of l) if (/clockin|worklet/.test(f)) vm.runInContext(text(f.split('?')[0]), W); }, postMessage: d => said.push({ ...d, at: H[READ] }) });
  vm.runInContext(text('sound-ahead.js'), W);
  const C = vm.createContext({ ...common, Atomics, AudioWorkletProcessor: class {}, registerProcessor: (_, c) => { Thin = c; } }); vm.runInContext(text('sound-ahead.js'), C);
  const thin = new Thin({ processorOptions: { sab } }), post = d => { Atomics.add(H, SENT, 1); nap(() => W.onmessage({ data: d })); };
  W.onmessage({ data: { type: 'ahead', sab, rate: 48000, files: ['clockin.js', 'worklet.js'] } }); await new Promise(r => setTimeout(r, 20));
  const read = (blocks, feed = true) => { const out = new Float32Array(blocks * 256), l = new Float32Array(128), r = new Float32Array(128);
    for (let k = 0; k < blocks; ++k) { l.fill(0); r.fill(0); thin.process([[]], [[l, r]]); C.currentFrame += 128; C.currentTime = C.currentFrame / 48000; out.set(l, k * 256); out.set(r, k * 256 + 128); if (feed) post({ type: 'nothing' }); }
    return out; };
  return { H, said, post, read, status: () => said.filter(d => d.type === 'status').map(d => JSON.parse(new TextDecoder().decode(d.text))) };
}
const top = (x, from = 0, to = x.length) => { let t = 0; for (let i = from; i < to; ++i) t = Math.max(t, Math.abs(x[i])); return t; };
/** the largest step from one sample to the next, of the left side */
const step = x => { let t = 0, was = x[0]; for (let k = 0; k * 256 < x.length; ++k) for (let i = 0; i < 128; ++i) { t = Math.max(t, Math.abs(x[k * 256 + i] - was)); was = x[k * 256 + i]; } return t; };

const plain = await worklet({ engine: await engine() }), list = [];
await plain.ask(call('setSong', song)); await plain.ask(call('play'));
for (let k = 0; k < 1500; ++k) { plain.turn(1, k * 8 / 3); list.push(...plain.out[0][0], ...plain.out[0][1]); }
assert.ok(top(list) > 0.02, 'the song is heard');
for (const want of [4, 15, 68]) {
  const a = await ahead(0); a.post(call('setSong', song)); a.post(call('play')); a.H[WANT] = want; a.post({ type: 'nothing' });
  const full = want < 48 ? want : want + 8; assert.equal(a.H[MADE] - a.H[READ], full);
  const x = a.read(1500); let off = 0; for (let i = 0; i < x.length; ++i) off += x[i] !== Math.fround(list[i]);
  assert.equal(off, 0, 'the same, sample for sample, with ' + want + ' ready');
  // (what it says of itself waits for its sound: 30 a second, each told once the block it was made after has been read)
  const said = a.said.filter(d => d.type === 'status'); assert.ok(said.length > 100, String(said.length));
  said.slice(3, 40).forEach((d, k) => assert.ok(d.at >= 13 * (k + 1) && d.at <= 13 * (k + 6), k + ' told at ' + d.at));

  // Stop: nothing of what was ready is heard after a block, and there is no step
  const before = step(x.subarray(-200 * 256)); a.post(call('stop')); const y = a.read(400);
  assert.equal(a.H[7], 0, 'and none is missed'); assert.ok(a.H[MADE] - a.H[READ] <= full); assert.ok(step(y) < Math.max(0.02, before * 1.5), step(y) + ' against ' + before);
  assert.equal(a.status().at(-1).transport.playing, false);
  a.post(call('play')); a.read(200);
  // none ready for four blocks: down, silent, up, each without a step
  a.H[10] = 1; a.read(100); const far = a.H[MADE] - a.H[READ]; a.read(far - 1, false); const z = a.read(6, false), dry = a.H[7]; assert.equal(dry, 5);
  assert.equal(top(z, 512, 1536), 0, 'silent'); a.post({ type: 'nothing' }); const up = a.read(500); assert.ok(step(z) < 0.1 && step(up.subarray(0, 100 * 256)) < 0.1); assert.equal(a.H[7], 5);
  const log = a.said.filter(d => d.type === 'status' && d.glitches).flatMap(d => d.glitches.items); assert.deepEqual(log.filter(g => g.kind === 'dry').map(g => g.blocks), [5], 'and the log has it');
}
{ // fewer wanted: none is dropped, no more are made until as many are left
  const a = await ahead(68); a.post({ type: 'nothing' }); assert.equal(a.H[MADE], 76); a.H[WANT] = 4; const made = a.H[MADE]; a.read(60); assert.equal(a.H[MADE], made); a.read(28); assert.equal(a.H[MADE] - a.H[READ], 4); }
// Woken only when it is wanted: a block at a time, as Safari asks for them, and the worker runs when its bell is rung and at no other time
for (const [want, least, every] of [[4, 3, 1], [15, 11, 4], [68, 67, 8]]) {
  const BELL = 14, a = await ahead(want); a.post(call('setSong', song)); a.post(call('play')); a.H[10] = 1; let rung = a.H[BELL], woke = 0, low = 1e9;
  for (let k = 0; k < 1500; ++k) { a.read(1, false); low = Math.min(low, a.H[MADE] - a.H[READ]); if (a.H[BELL] !== rung) { rung = a.H[BELL]; ++woke; a.post({ type: 'nothing' }); } }
  assert.equal(a.H[7], 0, 'none is missed'); assert.ok(low >= least, `${want} wanted, and ${low} were ready`); assert.ok(woke <= 1500 / every + 2, `${want} wanted: woken ${woke} times for 1500 blocks`);
}
console.log('ok   the sound made ahead is the engine\'s own, and a Stop and a gap are without a step');
