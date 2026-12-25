// What an instrument says of itself to the lamps that watch it (src/stellate88/Taps.h: DRONE, VOICES, WAVE, RACK), from the engine:
//   1. the Drone Lab's LFOs, voice by voice, and what comes through each throttle of its bank
//   2. which voice has which note     3. a track's own wave     4. nothing is measured, and no sound changes, for being watched
//   5. a rack's outputs, in the voice that sounds: its control side, its sound and its models (src/stellate88/RackLook.h)
// S88_ENGINE_DIR=build for a local WebAssembly build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
const require = createRequire(import.meta.url), root = resolve(new URL('..', import.meta.url).pathname), base = resolve(process.env.S88_ENGINE_DIR || join(root, 'ui'), 's88engine');
const H = require('./headless.js').boot(); await H.ready; require(join(root, 'ui/drone-voices.js')); require(join(root, 'ui/drone-kinds.js'));
const D = window.S88DroneVoices, make = require(base + '.js'), wasmBinary = readFileSync(base + '.wasm'), BLOCK = 128, DRONE = 5, VOICES = 6, WAVE = 7;
async function engine(song) {
  const m = await make({ wasmBinary, print() {}, printErr() {} }); m._s88_init(48000, BLOCK);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
  const e = { call,
    /** SECS of it: what comes out of the left */
    run(secs) { const out = new Float32Array(Math.round(secs * 48000 / BLOCK) * BLOCK); for (let i = 0; i < out.length; i += BLOCK) { m._s88_process(BLOCK); const p = m._s88_out_left() >> 2; out.set(m.HEAPF32.subarray(p, p + BLOCK), i); } return out; },
    /** a reading: its values, or null where there is nothing new */
    read(id) { const b = Uint8Array.from(atob(call('tapPack', id)), c => c.charCodeAt(0)), v = new DataView(b.buffer); return b[6] & 1 ? Array.from({ length: v.getUint32(8, true) }, (_, i) => v.getFloat32(24 + 4 * i, true)) : null; },
    watch(kind, t = 0) { const r = call('tapWatch', 0, t, -1, kind); assert(r.id >= 0, r.error); return r.id; } };
  call('setSong', JSON.stringify(song)); return e;
}
const near = (a, b, d, what) => assert(Math.abs(a - b) <= d, what + ': ' + a + ', ' + b), turn = x => x - Math.round(x);

{ // ---- 1. the drone
  const s = D.preset('unison'); s.spread = 90; s.lfos[0].shape = 0; s.lfos[0].div = 0; s.routes = []; s.weight = 0;
  const e = await engine(D.song(s)), id = e.watch(DRONE); e.run(0.2); assert.equal(e.read(id), null, 'a drone that is silent says nothing');
  e.call('noteOn', 0, D.root(s), 100); e.run(0.5); let a = e.read(id); assert(a, 'the engine is older than this test: sh wasm/build.sh'); assert.equal(a.length, 61);
  for (let i = 0; i < 12; ++i) for (let k = 0; k < 4; ++k) near(turn(a[4 * i + k] - a[4 * i] - k / 4), 0, 1e-4, 'LFO ' + (i + 1) + ', voice ' + (k + 1));
  assert(a.slice(48).some(v => v > 0.001), 'the bands are heard');
  // (it goes on as the engine's own report does)
  { const seen = JSON.parse(JSON.stringify(e.call('restingNow', 0))); assert(Array.isArray(seen)); const b = (e.run(0.5), e.read(id)); assert(b.slice(0, 48).some((v, i) => Math.abs(turn(v - a[i])) > 0.001), 'the LFOs turn'); a = b; }
  // one throttle open: only that band is heard
  for (const open of [2, 7]) { const q = D.preset('unison'); q.weight = 0; q.routes = []; q.bank = q.bank.map((_, i) => (i === open ? 100 : 0)); const x = await engine(D.song(q)), w = x.watch(DRONE); x.call('noteOn', 0, D.root(q), 100); x.run(1); x.read(w); x.run(0.2);
    const b = x.read(w).slice(48); assert(b[open] > 1e-4, 'band ' + open + ': ' + b[open]); b.forEach((v, i) => { if (i !== open) assert.equal(v, 0, 'band ' + i + ' is shut'); }); }
}
const voice = { mode: 0, patch: { ops: [{ type: 'OSC', level: 60 }] } }, song = { v: 4, bpm: 120, tracks: [voice, voice] };
{ // ---- 2. the voices
  const e = await engine(song), id = e.watch(VOICES), slots = () => { e.run(0.1); const x = e.read(id); return Array.from({ length: x.length / 3 }, (_, i) => x.slice(3 * i, 3 * i + 3)); };
  assert(slots().every(s => s[0] === -1)); for (const n of [48, 55, 60]) e.call('noteOn', 0, n, 100);
  const on = slots(), at = n => on.findIndex(s => s[0] === n); assert.equal(on.filter(s => s[0] >= 0).length, 3); for (const n of [48, 55, 60]) { assert(at(n) >= 0, 'note ' + n); assert.equal(on[at(n)][1], 1); assert(on[at(n)][2] > 0.05, 'its level'); }
  e.call('noteOff', 0, 55); const off = slots(); assert(off[at(55)][0] === -1 || off[at(55)][1] === 0, 'its key let go'); assert.equal(off[at(48)][1], 1, 'the others stay where they were'); assert.equal(off[at(60)][0], 60);
}
{ // ---- 3. the wave: a track's own, whatever else sounds
  const e = await engine(song), id = e.watch(WAVE, 1); e.call('noteOn', 0, 40, 127); e.run(0.05); assert(e.read(id).every(v => v === 0), 'the other track is not in it');
  e.call('noteOn', 1, 69, 100); e.run(0.2); e.read(id); e.run(0.048); const x = e.read(id); assert(Math.abs(x.length - 576) <= 1, '12000 points a second: ' + x.length);
  let up = 0; for (let i = 1; i < x.length; ++i) if (x[i - 1] <= 0 && x[i] > 0) ++up; assert(Math.max(...x) > 0.01); near(up, 21, 1, 'A 440 in 48 ms');
}
{ // ---- 4. the same sound, watched or not
  const s = D.preset('unison'), two = [await engine(D.song(s)), await engine(D.song(s))]; for (const k of [DRONE, VOICES, WAVE]) two[0].watch(k); for (const e of two) e.call('noteOn', 0, D.root(s), 100);
  const [a, b] = two.map(e => e.run(1)); assert(a.some(v => Math.abs(v) > 0.001)); assert.deepEqual(a, b, 'to the bit');
}
{ // ---- 5. a rack: what each lamp of it is told
  const K = await import('./hosts-kit.mjs'); for (const f of ['rack-signals', 'rack-looks', 'rack-faces']) require(join(root, 'ui/kit/' + f + '.js'));
  const { S88RackFaces: F, S88RackLooks: L, S88RackCase: C, S88Racks: R } = window, RACK = 8, got = { lo: 0, hi: 0, last: 0 };
  for (const id of ['eurorack', 'eurorack-bowed-wood', 'hundred']) {
    await K.init(1); await K.mountRack(id, 0); const s = K.clone(K.M.song), at = R.rackAt(s, 0), e = s.micro[at.design], g = e.graph, rack = g.case ? C.faces(g) : R.rackOf(g);
    const lamps = rack.modules.flatMap(m => F.lamps(m, g).map(l => ({ ...l, module: m.name }))), plan = L.plan(e, lamps); assert(plan.asks.length > 5 && plan.asks.length <= L.MOST, id);
    if (id === 'eurorack-bowed-wood') assert(plan.asks.some(a => typeof a[0] === 'string'), 'a model is asked by its own name');
    const [a, b] = [await K.engine(K.Hosts.expand(s)), await K.engine(K.Hosts.expand(s))], tap = a.call('tapWatch', 0, 0, -1, RACK); assert(tap.id >= 0, tap.error || 'the engine is older than this test');
    a.call('rackLook', 7, 0, at.op, plan.size, plan.asks);
    const read = () => { const q = Uint8Array.from(atob(a.call('tapPack', tap.id)), c => c.charCodeAt(0)), v = new DataView(q.buffer); return q[6] & 1 ? Array.from({ length: v.getUint32(8, true) }, (_, i) => v.getFloat32(24 + 4 * i, true)) : null; };
    const same = secs => { const x = a.play(secs), y = b.play(secs); assert.deepEqual(x, y, id + ': the same sound, watched or not'); return x; };
    same(0.1); const quiet = read(); assert(!quiet || quiet[1] === 0, id + ': nothing sounds'); for (const x of [a, b]) x.call('noteOn', 0, 48, 100);
    const loud = K.peak(same(0.4)); let f = read(); assert(loud > 1e-3, id + ' sounds: ' + loud); assert.equal(f.length, L.HEAD + L.EACH * plan.asks.length); assert.deepEqual(f.slice(0, 2), [7, 1]);
    assert(lamps.filter((l, i) => plan.at[i].length && L.engine(f, plan.at[i], got) && Math.abs(L.light(l, got, { f0: 131 })) > 0.06).length > 3, id + ' is lit');
    assert(f.every(Number.isFinite)); for (const x of [a, b]) x.call('noteOff', 0, 48); for (let i = 0; i < 40; ++i) same(0.25); read(); same(0.1); f = read(); assert(!f || f[1] === 0, id + ': over when its voice is');
  }
}
console.log('lamp taps: the drone, the voices, a wave, a rack, and no sound changed');
