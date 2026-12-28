// A BUS AND THE ENGINE'S REST (docs/REST.md): a long hall and an echo on a bus ring out before the engine sleeps, and nothing of them is cut; a
// hand on that bus's fader wakes it, and what is played then is as loud as the fader says. The processor of the page, run here a
// block at a time.   node tests/bus-rest.test.mjs      (S88_ENGINE_DIR=build/mine: another engine)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { resolve } from 'node:path';
import { M, init, clone, O } from './hosts-kit.mjs';
const G = globalThis, require = createRequire(import.meta.url), run = f => vm.runInThisContext(readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8'), { filename: f });
const dir = resolve(process.env.S88_ENGINE_DIR || new URL('../ui', import.meta.url).pathname, 's88engine'), wasmBinary = readFileSync(dir + '.wasm'), make = require(dir + '.js'), SILENT = 2e-6, SR = 48000;
let Made;
G.AudioWorkletProcessor = class { constructor() { this.port = { onmessage: null, postMessage() {} }; } };
G.registerProcessor = (_, c) => { Made = c; }; Object.assign(G, { sampleRate: SR, currentFrame: 0, currentTime: 0 });
for (const f of ['sound-ahead.js', 'status.js', 'clockin.js', 'worklet.js']) run(f);

/** a track that plays only into a bus with this on it */
async function played(insert) {
  await init(1);
  const s = clone(M.song), tr = s.tracks[0];
  Object.assign(tr, { mode: 0, inserts: [], sends: [], out: 1, level: 80, patch: M.patch({ ops: [M.op({ type: 'OSC', wave: 0, level: 80, env: { a: 0, d: 0, s: 100, r: 5 } })], filter: 0 }) });
  s.mix = Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0, dither: 0 });
  s.buses = [M.newBus(0, { level: 80, inserts: [M.insert({ mix: 100, ...insert })] })];
  const m = await make({ wasmBinary, print() {}, printErr() {} }); G.S88Engine = { of: async () => m };
  const p = new Made({ processorOptions: { program: null, turns: true, status: new SharedArrayBuffer(G.S88Status.bytes) } }); for (let k = 0; k < 20; ++k) await new Promise(f => setImmediate(f)); // (the page's kit has clocks of its own)
  const out = [[new Float32Array(128), new Float32Array(128)]], call = (cmd, ...args) => p.port.onmessage({ data: { type: 'call', cmd, args } });
  /** so many seconds, or until it sleeps: { peak, last: the last second in which something was heard, slept, step: the most in the last block before sleep } */
  const go = secs => {
    let peak = 0, last = -1, end = 0;
    for (let k = 0; k * 128 < secs * SR; ++k) {
      p.process([[]], out); G.currentFrame += 128; G.currentTime = G.currentFrame / SR;
      end = 0; for (const x of out[0]) for (const v of x) end = Math.max(end, Math.abs(v));
      peak = Math.max(peak, end); if (end > SILENT) last = k * 128 / SR;
      if (p.asleep) return { peak, last, slept: k * 128 / SR, end };
    }
    return { peak, last, slept: 0, end };
  };
  call('setSong', M.songForEngine(s));
  return { p, call, go, song: s };
}
const note = (e, secs = 0.5) => { e.call('noteOn', 0, 57, 110); const a = e.go(secs); e.call('noteOff', 0, 57, 0); return a; };

const hall = { type: 'VERBLAB', p: [100, 80, 0, 50, 200 / 11] };
const echo = { type: 'DELAYLAB', p: [200 / 3, 90, 50, 0] };
for (const [name, insert] of [['a long hall', hall], ['a repeating echo', echo]]) {
  const e = await played(insert); note(e);
  const tail = e.go(240);
  console.log(`     ${name}: heard for ${tail.last.toFixed(1)} s, asleep at ${tail.slept.toFixed(1)} s`);
  assert.ok(tail.last > 3, 'it has a tail'); assert.ok(tail.slept, 'and sleeps in the end');
  assert.ok(tail.slept - tail.last > 9.9 && tail.end <= SILENT, 'ten seconds of silence after the last of it, not in it');

  // the hand on the bus's fader
  e.call('setValues', [[['buses', 0, 'level'], 40]]);
  assert.equal(e.p.asleep, false, 'a hand on its fader wakes it'); const woken = e.go(0.5);
  assert.ok(woken.peak < SILENT * 2, 'and wakes nothing else: ' + woken.peak);
  assert.ok(e.go(60).slept, 'then it sleeps again');
}
{ // turned down over its own tail, asleep, and turned up again: what is played then is as the fader says, and no old sound comes with it
  const e = await played(echo), loud = (note(e), e.go(2).peak);
  e.call('setValues', [[['buses', 0, 'level'], 0]]); const down = e.go(240); assert.ok(down.slept, 'silent, it sleeps');
  e.call('setValues', [[['buses', 0, 'level'], 80]]); const old = e.go(1).peak;
  console.log(`     turned down over its tail, asleep at ${down.slept.toFixed(1)} s, up again: ${(20 * Math.log10(old / loud + 1e-9)).toFixed(0)} dB of the note comes out of the echo`);
  assert.ok(old < loud * 1e-3, 'an old tail is heard when the fader comes up: ' + old);
}
console.log('ok   a bus rings out, and its fader wakes the engine'); process.exit(0);
