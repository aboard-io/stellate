// Node tests for engine taps (M.watch) across the page's backends:
//   1. Browser worklet + web-backend + bridge in SharedArrayBuffer mode (zero postMessage on audio frames).
//   2. Browser worklet + web-backend + bridge in transferable-buffer reuse mode (tapReturn pool reuse).
//   3. Reused payload object identity, 200 ms `live` timeout, 8-watcher cap with sentence refusal, immediate drop.
//   4. Mac app / JUCE bridge (`s88tap` binary packet, including real native C++ packet from s88taps --dump-packet).
//   5. Plug-in window shell (`plugins/ui/shell.js` `S88.watch`), and no plug-in page or `orrery.js` pretends.
//   6. SPL `live` and `meter <var>` compiler bindings + regression check for `let live = ...` in the tape fixture.
'use strict';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const UI = path.join(ROOT, 'ui');

// Helper: build a valid binary tap packet matching TapBank::packOne layout (24-byte aligned header)
/** @param {Array<{ id: number, kind: number, bands?: number, fresh?: boolean, hasKey?: boolean, count: number, at?: number, values: number[], hits?: Array<{ at: number, level: number }> }>} records */
function buildPacket(records) {
  let total = 0;
  for (const r of records) {
    const raw = r.kind === 3 ? r.hits.length * 16 : r.values.length * 4;
    total += 24 + ((raw + 7) & ~7);
  }
  const buf = new ArrayBuffer(total);
  const u8 = new Uint8Array(buf);
  const dv = new DataView(buf);
  let off = 0;
  for (const r of records) {
    const raw = r.kind === 3 ? r.hits.length * 16 : r.values.length * 4;
    const padded = (raw + 7) & ~7;
    dv.setUint32(off, r.id >>> 0, true);
    u8[off + 4] = r.kind;
    u8[off + 5] = r.bands || 1;
    u8[off + 6] = (r.fresh ? 1 : 0) | (r.hasKey ? 2 : 0);
    u8[off + 7] = 0;
    dv.setUint32(off + 8, r.count >>> 0, true);
    dv.setUint32(off + 12, padded >>> 0, true);
    dv.setFloat64(off + 16, r.at || 0, true);
    let p = off + 24;
    if (r.kind === 3) {
      for (const h of r.hits) {
        dv.setFloat64(p, h.at, true);
        dv.setFloat32(p + 8, h.level, true);
        dv.setUint32(p + 12, 0, true);
        p += 16;
      }
    } else {
      for (const v of r.values) { dv.setFloat32(p, v, true); p += 4; }
    }
    off += 24 + padded;
  }
  return u8;
}

// Create a mock WASM module supporting the new _s88_tap_* exports so worklet.js + web-backend.js + bridge.js run in VM
function makeMockWasm() {
  const heapBuf = new ArrayBuffer(1 << 20);
  const HEAPU8 = new Uint8Array(heapBuf);
  const HEAP32 = new Int32Array(heapBuf);
  const HEAPF32 = new Float32Array(heapBuf);
  let heapPtr = 4096;
  const slots = new Map();
  let nextTapId = 0;
  let lastErr = '';
  let lastTapPtr = 0;
  let stepAt = 0;

  const writeStr = (/** @type {string} */ s, at = 0) => { // (a status has one place, so that however many there are they do not fill the memory)
    const b = Buffer.from(s + '\0', 'utf8');
    const p = at || heapPtr; if (!at) heapPtr = (heapPtr + b.length + 7) & ~7;
    HEAPU8.set(b, p);
    return p;
  };
  const readStr = (/** @type {number} */ p) => {
    let e = p; while (HEAPU8[e] !== 0) ++e;
    return Buffer.from(HEAPU8.subarray(p, e)).toString('utf8');
  };

  return {
    HEAPU8, HEAP32, HEAPF32,
    lengthBytesUTF8: (/** @type {string} */ s) => Buffer.byteLength(s, 'utf8'),
    stringToUTF8: (/** @type {string} */ s, /** @type {number} */ p, /** @type {number} */ max) => { const b = Buffer.from(s, 'utf8'); const n = Math.min(b.length, max - 1); HEAPU8.set(b.subarray(0, n), p); HEAPU8[p + n] = 0; },
    UTF8ToString: readStr,
    _malloc: (/** @type {number} */ n) => { const p = heapPtr; heapPtr = (heapPtr + n + 7) & ~7; return p; },
    _free: () => {},
    _s88_init: () => {},
    _s88_call: (/** @type {number} */ a, /** @type {number} */ _b) => {
      const cmd = readStr(a);
      if (cmd === 'settings') return writeStr(JSON.stringify({ mode: 'PATTERN', rec: false, metro: false, quant: 100, sampleRate: 48000, songVersion: 5, pdc: true }));
      if (cmd === 'getSong') return writeStr(JSON.stringify({ version: 4, bpm: 120, nTracks: 4, tracks: Array.from({ length: 4 }, (_, i) => ({ id: i, name: 'T' + i, cur: 0, patterns: [{}], inserts: [] })), fx: [] }));
      if (cmd === 'getSamples') return writeStr('[]');
      return writeStr('true');
    },
    _s88_process: () => { stepAt += 0.125; },
    _s88_out_left: () => 512,
    _s88_out_right: () => 1024,
    _s88_status: () => writeStr(JSON.stringify({ meters: [0, 0, 0, 0, 0], activity: [[0], [0], [0], [0]], pool: [0, 0, 0, 0], transport: { playing: true, posSteps: stepAt, bar: 0, bpm: 120 }, speechNow: { f1: 500, f2: 1500, k: '', word: '', t: -1 }, playStep: [0, 0, 0, 0], cur: [0, 0, 0, 0], queued: [-1, -1, -1, -1], songVersion: 1, samplesVersion: 1 }), (1 << 20) - 4096),
    _s88_tap_watch: (/** @type {number} */ pk, /** @type {number} */ idx, /** @type {number} */ slot, /** @type {number} */ kd) => {
      if (slots.size >= 8) { lastErr = 'At most eight taps can be watched at once.'; return -1; }
      let id = 0; while (slots.has(id)) ++id;
      slots.set(id, { id, pk, idx, slot, kd });
      return id;
    },
    _s88_tap_stop: (/** @type {number} */ id) => (slots.delete(id) ? 1 : 0),
    _s88_tap_stop_all: () => { slots.clear(); },
    _s88_tap_active: () => slots.size,
    _s88_tap_error: () => writeStr(lastErr),
    _s88_tap_pack: () => {
      const recs = [];
      for (const s of slots.values()) {
        if (s.kd === 0) recs.push({ id: s.id, kind: 0, bands: 1, fresh: true, count: 4, at: stepAt, values: [-6.5, -7.0, -7.5, -8.0] });
        else if (s.kd === 1) recs.push({ id: s.id, kind: 1, bands: 1, fresh: true, hasKey: true, count: 4, at: stepAt, values: [-6, -6, -6, -6, -12, -12, -12, -12, -9, -9, -9, -9] });
        else if (s.kd === 2) recs.push({ id: s.id, kind: 2, bands: 1, fresh: true, count: 96, at: stepAt, values: Array.from({ length: 192 }, (_, i) => i === 48 ? -3 : -80) });
        else if (s.kd === 3) recs.push({ id: s.id, kind: 3, bands: 1, fresh: true, count: 1, at: stepAt, hits: [{ at: stepAt, level: 0.75 }] });
        else if (s.kd === 4) recs.push({ id: s.id, kind: 4, bands: 1, fresh: true, count: 2, at: stepAt, values: [57.25, 0, 57, 0] });
        else recs.push({ id: s.id, kind: s.kd, bands: 1, fresh: true, count: [61, 96, 400][s.kd - 5], at: stepAt, values: Array.from({ length: [61, 96, 400][s.kd - 5] }, (_, i) => i) });
      }
      const pkt = buildPacket(recs);
      lastTapPtr = 2048;
      HEAPU8.set(pkt, lastTapPtr);
      return pkt.byteLength;
    },
    _s88_tap_data: () => lastTapPtr,
  };
}

// Run worklet.js + web-backend.js + bridge.js together in a VM harness
async function testWorkletAndWebBackend(useSab) {
  let nowMs = 1000;
  const intervals = new Map();
  const visibility = [];
  let nextIv = 1;
  const tapPostsFromWorklet = [];
  const tapReturnsToWorklet = [];
  let workletProc = null;

  // 1. Load ui/worklet.js in a dedicated worklet VM context
  const workletCtx = vm.createContext({
    sampleRate: 48000,
    currentTime: 0,
    currentFrame: 0,
    Int32Array, Uint8Array, Float32Array, ArrayBuffer, SharedArrayBuffer, Atomics, DataView,
    performance: { now: () => nowMs },
    AudioWorkletProcessor: class { constructor() { this.port = { onmessage: null, postMessage: () => {}, close: () => {} }; } },
    registerProcessor: (_name, Ctor) => { workletCtx._Ctor = Ctor; },
    S88Engine: { of: async () => makeMockWasm() },
    console,
  });
  vm.runInContext(fs.readFileSync(path.join(UI, 'status.js'), 'utf8'), workletCtx, { filename: 'status.js' });
  vm.runInContext(fs.readFileSync(path.join(UI, 'worklet.js'), 'utf8'), workletCtx, { filename: 'worklet.js' });

  // 2. Load ui/model.js + ui/web-backend.js + ui/bridge.js in a page VM context
  const pageCtx = vm.createContext({
    console,
    Math, JSON, Object, Array, Map, Set, Promise, Error, Number, String, Boolean, RegExp, Date,
    ArrayBuffer, Uint8Array, Int32Array, Float32Array, DataView, SharedArrayBuffer, Atomics,
    crossOriginIsolated: useSab,
    performance: { now: () => nowMs },
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    TextDecoder, TextEncoder,
    setTimeout: (fn, ms) => { if (!(ms > 5000)) Promise.resolve().then(fn); return 1; },
    clearTimeout: () => {},
    setInterval: (fn, ms) => { const id = nextIv++; intervals.set(id, { fn, ms }); return id; },
    clearInterval: id => { intervals.delete(id); },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    document: {
      body: { dataset: { script: '1' } },
      visibilityState: 'visible',
      addEventListener: (event, fn) => { if (event === 'visibilitychange') visibility.push(fn); },
    },
    location: { search: '', hash: '' },
    navigator: {},
    URLSearchParams,
    fetch: async () => ({ ok: true, arrayBuffer: async () => Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0).buffer, text: async () => '[]', json: async () => [] }),
    addEventListener: () => {},
    removeEventListener: () => {},
    AudioContext: class {
      constructor() {
        this.sampleRate = 48000;
        this.state = 'running';
        this.destination = {};
        this.audioWorklet = { addModule: async () => {} };
      }
      addEventListener() {}
      resume() { return Promise.resolve(); }
    },
    AudioWorkletNode: class {
      constructor(_ac, _name, opts) {
        const proc = workletProc = new workletCtx._Ctor(opts);
        const mainPort = {
          onmessage: null,
          postMessage: (msg, transfer) => {
            if (msg && msg.type === 'tapReturn') tapReturnsToWorklet.push(msg.buf);
            if (transfer) msg = structuredClone(msg, { transfer });
            if (proc.port.onmessage) proc.port.onmessage({ data: msg });
          },
        };
        proc.port.postMessage = (msg, transfer) => {
          if (msg && msg.type === 'tap') tapPostsFromWorklet.push(msg.buf);
          if (transfer) msg = structuredClone(msg, { transfer });
          Promise.resolve().then(() => { if (mainPort.onmessage) mainPort.onmessage({ data: msg }); });
        };
        this.port = mainPort;
      }
      connect() {}
      disconnect() {}
    },
  });
  pageCtx.window = pageCtx;
  pageCtx.globalThis = pageCtx;
  pageCtx.self = pageCtx;

  vm.runInContext(fs.readFileSync(path.join(UI, 'model.js'), 'utf8'), pageCtx, { filename: 'model.js' });
  for (const f of ['sound-carry.js', 'status.js', 'web-backend.js']) vm.runInContext(fs.readFileSync(path.join(UI, f), 'utf8'), pageCtx, { filename: f });
  vm.runInContext(fs.readFileSync(path.join(UI, 'bridge.js'), 'utf8'), pageCtx, { filename: 'bridge.js' });

  // Wait for worklet ready + M.ready
  await new Promise(r => setTimeout(r, 50)); // (the program is compiled for real)
  assert.equal(pageCtx.S88Web.tapMode(), useSab ? 'sab' : 'transfer');

  const M = pageCtx.S88;
  assert.equal(typeof M.watch, 'function');

  // Exercise the actual browser input method, down to stopping each track.
  let stopped = 0, requests = 0;
  const track = { stop() { ++stopped; } };
  pageCtx.navigator.mediaDevices = { async getUserMedia() {
    ++requests;
    return { getTracks: () => [track], getAudioTracks: () => [track] };
  } };
  // No source constructor yet. Even a failed connection must give the stream back.
  assert.equal(await M.mic.manual(true), false);
  assert.equal(stopped, 1);
  pageCtx.AudioContext.prototype.createMediaStreamSource = () => ({ connect() {}, disconnect() {} });
  const permission = M.mic.manual(true);
  await M.mic.manual(false);
  assert.equal(await permission, false);
  assert.equal(requests, 2);
  await new Promise(setImmediate); // the backend receives the close asynchronously
  assert.equal(stopped, 2);

  // Watch all 4 kinds!
  const seen = { gain: [], level: [], spectrum: [], hits: [] };
  const objs = { gain: null, level: null, spectrum: null, hits: null };
  const stops = [
    M.watch({ t: 0, slot: 0 }, 'gain', d => { if (!objs.gain) objs.gain = d; assert.equal(d, objs.gain, 'payload object must be reused'); seen.gain.push({ at: d.at, live: d.live, gr: Array.from(d.gr) }); }, { hz: 30 }),
    M.watch({ t: 0, slot: 0 }, 'level', d => { if (!objs.level) objs.level = d; assert.equal(d, objs.level); seen.level.push({ at: d.at, live: d.live, in0: d.in[0], out0: d.out[0], key0: d.key ? d.key[0] : null }); }, { hz: 30 }),
    M.watch({ t: 0, slot: 0 }, 'spectrum', d => { if (!objs.spectrum) objs.spectrum = d; assert.equal(d, objs.spectrum); seen.spectrum.push({ at: d.at, live: d.live, peak: d.in[48], len: d.in.length }); }, { hz: 30 }),
    M.watch({ t: 0 }, 'hits', d => { if (!objs.hits) objs.hits = d; assert.equal(d, objs.hits); seen.hits.push({ at: d.at, live: d.live, n: d.hits.length, lv: d.hits[0]?.level }); }, { hz: 30 }),
  ];

  // Test 8-watcher cap & 9th refusal with a sentence
  stops.push(M.watch({ t: 1 }, 'level', () => {}));
  let sung = null;
  /** @type {any} */ const said = {}; stops.push(M.watch({ t: 0 }, 'drone', d => { if (d.live) said.drone ??= [d.lfo.length, d.lfo[47], d.bands.length, d.bands[0]]; }), M.watch({ t: 0 }, 'wave', d => { if (d.live) said.wave ??= [d.wave.length, d.wave[623], d.wave[624], d.wave[1023]]; }));
  stops.push(M.watch({ t: 0, slot: 1 }, 'pitch', d => { sung ??= [d.live, [...d.heard], [...d.given]]; }));
  assert.throws(() => M.watch({ master: true }, 'gain', () => {}), /At most eight taps can be watched at once\./);
  // A second picture of a thing that is watched takes no place of its own, and the first may go before it.
  let twice = 0;
  const again = M.watch({ t: 1 }, 'level', () => { ++twice; });
  stops.splice(4, 1)[0]();
  assert.throws(() => M.watch({ master: true }, 'gain', () => {}), /At most eight/, 'it is still watched for the second');
  stops.push(again);

  // Let tapWatch promises settle
  for (let i = 0; i < 40; ++i) await Promise.resolve();

  // Render enough 128-frame audio blocks to trigger 3 tap ticks (48000 / 30 = 1600 frames => 13 blocks each).
  // In a real AudioWorklet, awaitBell runs tidy() between blocks; drive that turn in this synchronous VM harness.
  const out = [[new Float32Array(128), new Float32Array(128)]];
  /** @param {Float32Array[][]} input */
  const runBlock = input => {
    workletProc.process(input, out);
    if (workletProc.bell && workletProc.owed) { workletProc.owed = false; workletProc.tidy(); }
  };
  for (let tick = 0; tick < 3; ++tick) {
    nowMs += 40;
    for (let b = 0; b < 14; ++b) runBlock([]);
    for (let i = 0; i < 10; ++i) await Promise.resolve();
    for (const iv of intervals.values()) iv.fn();
    for (let i = 0; i < 10; ++i) await Promise.resolve();
  }

  assert.ok(seen.gain.length >= 2, `gain callbacks (${useSab ? 'sab' : 'transfer'}): ${seen.gain.length}`);
  assert.equal(seen.gain[0].live, true);
  assert.deepEqual(seen.gain[0].gr, [-6.5, -7, -7.5, -8]);
  assert.ok(seen.level.length >= 2);
  assert.equal(seen.level[0].in0, -6);
  assert.equal(seen.level[0].out0, -12);
  assert.equal(seen.level[0].key0, -9);
  assert.ok(seen.spectrum.length >= 2);
  assert.equal(seen.spectrum[0].len, 96);
  assert.equal(seen.spectrum[0].peak, -3);
  assert.ok(seen.hits.length >= 2);
  assert.equal(seen.hits[0].lv, 0.75);
  assert.deepEqual(said, { drone: [48, 47, 13, 48], wave: [1024, 0, 0, 399] }, 'what an instrument says of itself');
  assert.deepEqual(sung, [true, [57.25, 0], [57, 0]], 'the note heard and the note given');

  if (useSab) {
    assert.equal(tapPostsFromWorklet.length, 0, 'SAB mode must not postMessage tap buffers during playback');
  } else {
    assert.ok(tapPostsFromWorklet.length >= 2, 'transfer mode should post tap buffers');
    assert.equal(tapReturnsToWorklet.length, tapPostsFromWorklet.length, 'every transferred buffer must be returned for reuse');
    assert.equal(workletProc.tapPool.length, 3, 'transfer pool size stays constant at 3 (zero new allocations)');
  }

  const view = objs.gain.gr;
  // Stall the page until all buffers are in flight, then hide before delivery.
  for (let i = 0; i < 60; ++i) workletProc.process([], out);
  pageCtx.document.visibilityState = 'hidden';
  for (const fn of visibility) fn();
  for (let i = 0; i < 400; ++i) await Promise.resolve();
  const paused = workletProc.tapActive;
  if (!useSab) {
    assert.equal(workletProc.tapPool.length, 3);
    assert.ok(tapPostsFromWorklet.every(buf => buf.byteLength === 0));
    assert.ok(tapReturnsToWorklet.every(buf => buf.byteLength === 0));
  }
  pageCtx.document.visibilityState = 'visible';
  for (const fn of visibility) fn();
  for (let i = 0; i < 400; ++i) await Promise.resolve();
  assert.equal(workletProc.tapActive, 8);

  // Simulated ten minutes at 48 kHz, including alternating 12/13-quantum ticks.
  // Reuse one mock status address so the harness itself cannot exhaust its heap.
  const status = workletProc.m._s88_status();
  workletProc.m._s88_status = () => status;
  const first = seen.hits.length, g0 = seen.gain.length;
  const input = [];
  for (let b = 1; b <= 225000; ++b) {
    nowMs += 128 / 48;
    runBlock(input);
    if (b % 5) continue;
    await Promise.resolve();
    for (const iv of intervals.values()) iv.fn();
  }
  for (let i = 0; i < 4; ++i) await Promise.resolve();
  for (const iv of intervals.values()) iv.fn();
  assert.equal(seen.hits.length - first, 18000, '30 Hz for ten minutes');
  assert.equal(seen.gain.length - g0, 18000, 'no skipped gain packets');
  assert.equal(paused, 0, 'hidden watchers stopped');
  assert.equal(objs.gain.gr, view, 'same length reuses typed view');
  if (!useSab) {
    assert.equal(tapReturnsToWorklet.length, tapPostsFromWorklet.length);
    assert.equal(workletProc.tapPool.length, 3);
  }

  // Test 200 ms live -> false timeout when audio stops arriving
  nowMs += 250;
  for (const iv of intervals.values()) iv.fn();
  assert.equal(seen.gain[seen.gain.length - 1].live, false, 'live must become false after 200 ms with no data');

  // Stop all watchers -> immediately zero timers and zero worklet activity
  for (const s of stops) s();
  for (let i = 0; i < 10; ++i) await Promise.resolve();
  assert.equal(workletProc.tapActive, 0, 'dropping all watches must immediately stop worklet taps');
  assert.equal(intervals.size, 0, 'dropping all watches must stop all polling timers');
}

// Test Mac app / JUCE bridge receiving a REAL native C++ binary packet from s88taps --dump-packet
async function testJuceBridgeAndNativePacket() {
  const s88tapsBin = path.join(ROOT, 'build/engine/s88taps');
  let b64 = null;
  if (fs.existsSync(s88tapsBin)) {
    b64 = execFileSync(s88tapsBin, ['--dump-packet'], { encoding: 'utf8' }).trim();
  }
  const listeners = {};
  const calls = [];
  let nextTapId = 0;
  const pageCtx = vm.createContext({
    console, Math, JSON, Object, Array, Map, Set, Promise, Error, Number, String, Boolean, RegExp, Date,
    ArrayBuffer, Uint8Array, Int32Array, Float32Array, DataView,
    performance: { now: () => 500 },
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    TextDecoder, TextEncoder,
    setTimeout: fn => { Promise.resolve().then(fn); return 1; },
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    __JUCE__: {
      backend: {
        addEventListener: (n, f) => { (listeners[n] = listeners[n] || []).push(f); },
        emitEvent: (n, d) => {
          if (n !== '__juce__invoke') return;
          const cmd = d.params[0];
          calls.push(d.params);
          let res = true;
          if (cmd === 'settings') res = { mode: 'PATTERN', rec: false, metro: false, quant: 100, sampleRate: 48000, songVersion: 5 };
          else if (cmd === 'getPageSong') res = Buffer.from('null').toString('base64');
          else if (cmd === 'getSong') res = Buffer.from(JSON.stringify({ version: 4, bpm: 120, nTracks: 2, tracks: [{ id: 0, cur: 0, patterns: [{}], inserts: [] }], fx: [] })).toString('base64');
          else if (cmd === 'getSamples') res = [];
          else if (cmd === 'tapWatch') res = { id: nextTapId++ };
          else if (cmd === 'tapStop') res = true;
          Promise.resolve().then(() => (listeners.__juce__complete || []).forEach(f => f({ promiseId: d.resultId, result: res })));
        },
      },
    },
  });
  pageCtx.window = pageCtx;
  pageCtx.globalThis = pageCtx;
  vm.runInContext(fs.readFileSync(path.join(UI, 'model.js'), 'utf8'), pageCtx, { filename: 'model.js' });
  vm.runInContext(fs.readFileSync(path.join(UI, 'bridge.js'), 'utf8'), pageCtx, { filename: 'bridge.js' });
  for (let i = 0; i < 400; ++i) await Promise.resolve();

  const M = pageCtx.S88;
  assert.equal(M.backend, 'juce');
  let gotG = null, gotL = null, gotS = null, gotH = null;
  const s0 = M.watch({ t: 0, slot: 1 }, 'gain', d => { gotG = { live: d.live, min: Math.min(...d.gr), n: d.gr.length }; });
  const s1 = M.watch({ t: 0, slot: 1 }, 'level', d => { gotL = { live: d.live, in0: d.in[d.in.length - 1], out0: d.out[d.out.length - 1] }; });
  const s2 = M.watch({ t: 0, slot: 1 }, 'spectrum', d => { gotS = { live: d.live, len: d.in.length, max: Math.max(...d.in) }; });
  const s3 = M.watch({ t: 0, slot: 1 }, 'hits', d => { gotH = { live: d.live, n: d.hits.length }; });
  for (let i = 0; i < 400; ++i) await Promise.resolve();

  const payloadB64 = b64 || Buffer.from(buildPacket([
    { id: 0, kind: 0, bands: 1, fresh: true, count: 4, at: 1, values: [-10, -10, -10, -10] },
    { id: 1, kind: 1, bands: 1, fresh: true, count: 4, at: 1, values: [-6, -6, -6, -6, -4, -4, -4, -4] },
    { id: 2, kind: 2, bands: 1, fresh: true, count: 96, at: 1, values: Array(192).fill(-10) },
    { id: 3, kind: 3, bands: 1, fresh: true, count: 1, at: 1, hits: [{ at: 0.5, level: 0.6 }] },
  ])).toString('base64');

  for (const f of listeners.s88tap || []) f(payloadB64);
  assert.ok(gotG && gotG.live && gotG.min < -5, 'JUCE bridge gain decode failed: ' + JSON.stringify(gotG));
  assert.ok(gotL && gotL.live && gotL.in0 > -10, 'JUCE bridge level decode failed: ' + JSON.stringify(gotL));
  assert.ok(gotS && gotS.live && gotS.len === 96 && gotS.max > -20, 'JUCE bridge spectrum decode failed: ' + JSON.stringify(gotS));
  assert.ok(gotH && gotH.live && gotH.n >= 1, 'JUCE bridge hits decode failed: ' + JSON.stringify(gotH));
  s0(); s1(); s2(); s3();
  let trace;
  const off=M.watch({t:1,thing:3,end:1},'trace',d=>{trace=d;});
  for(let i=0;i<40;i++) await Promise.resolve();
  assert.ok(calls.some(a=>a[0]==='tapWatch' && a.slice(1).join()==='2,1,13,10'));
  const raw=buildPacket([{id:4,kind:10,bands:4,fresh:true,count:2,at:1,values:[1,2,3,4,5,6,7,8]}]);
  for(const f of listeners.s88tap) f(Buffer.from(raw).toString('base64'));
  assert.deepEqual(Array.from(trace.rows,row=>row.at(-1)),[2,4,6,8]);
  assert.equal(trace.count,2);
  off();
}

// Test SPL live and meter variable binding and a local variable named live.
function testSplLiveBinding() {
  const ctx = vm.createContext({
    console, Math, JSON, Object, Array, Map, Set, Error, Number, String, Boolean, RegExp,
    Float32Array, Float64Array, Int32Array, Uint8Array,
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/core/micro.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/core/spl.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/core/spl-bands.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(UI, 'os/core/spl-effect.js'), 'utf8'), ctx);

  const src = `effect "TAP COMP"
  knob THR = 50
  meter gr
  live hits trig
  state gr = 0
  state env = 0
  let x = max(abs(left), abs(right))
  env = env + 0.1 * (x - env)
  let trig = env > 0.2
  gr = min(0, -10 * env)
  let g = fromDb(gr)
  left = left * g
  right = right * g
end`;
  const r = ctx.S88Effect.from(src, true);
  assert.ok(r.prog.live && typeof r.prog.live.gainK === 'number' && r.prog.live.gainK >= 8, 'meter gr should bind prog.live.gainK');
  assert.ok(typeof r.prog.live.hitK === 'number' && r.prog.live.hitK >= 8, 'live hits trig should bind prog.live.hitK');
  assert.equal(r.face.meter, true);

  const native = path.join(ROOT, 'build/engine/s88taps');
  for (const declaration of ['meter gr', 'live gain gr']) {
    const x = ctx.S88Effect.from(`effect "EDGES"
  ${declaration}
  live hits trig
  state trig = 0
  trig = 1 - trig
  let gr = -6.0206 * trig
  left = left * fromDb(gr)
  right = right * fromDb(gr)
end`, true);
    if (fs.existsSync(native)) execFileSync(native, ['--spl', JSON.stringify(x.prog)]);
  }

  // A local named live is ordinary DSP code. The fixture must compile without
  // attaching a gain or hit meter, even when live is used in an expression.
  const tape = fs.readFileSync(path.join(ROOT, 'tests/fixtures/spl-effects/tape.spl'), 'utf8');
  assert.match(tape, /let live =/);
  const { prog } = ctx.S88Effect.from(tape, true);
  assert.ok(prog.code.length > 0);
  assert.equal(prog.live, undefined);
}

// No plug-in page or display may invent movement
function testNoPretending() {
  const dir = path.join(ROOT, 'plugins/ui');
  const pages = fs.readdirSync(dir).filter(name => name.endsWith('.js'));
  assert.ok(pages.includes('lab.js') && pages.includes('shell.js'));
  for (const name of pages) {
    const source = fs.readFileSync(path.join(dir, name), 'utf8');
    assert.ok(!source.includes('Math.random'), name + ' must not use Math.random');
    assert.ok(!source.includes('page.pretend'), name + ' must not use page.pretend');
    assert.doesNotMatch(source, /mix\(tapIn, tapOut|plugin-seconds-ago/, name);
  }

  const orrSrc = fs.readFileSync(path.join(ROOT, 'ui/kit/classics/orrery.js'), 'utf8');
  assert.ok(!orrSrc.includes('Math.random'), 'ui/kit/classics/orrery.js must not use Math.random');
  assert.doesNotMatch(orrSrc, /runEnv|voice = \(voice|l\.ph \+=/);
  assert.ok(orrSrc.includes('S88.watch'), 'ui/kit/classics/orrery.js should subscribe to real S88.watch hits');

  const shellSrc = fs.readFileSync(path.join(ROOT, 'plugins/ui/shell.js'), 'utf8');
  assert.match(shellSrc, /Object\.assign\(root\.S88, \{watch\}\)/, 'plugins/ui/shell.js must expose S88.watch');
}

// Live plug-in meter lifecycle on plugins/ui/lab.js: subscribe, level, timeout, and cleanup.
function testLabPluginMeterLifecycle() {
  let nowMs = 1000;
  /** @type {Map<string, Array<() => void>>} */
  const docListeners = new Map();
  const doc = {
    hidden: false,
    /** @param {string} k @param {() => void} fn */
    addEventListener(k, fn) {
      let l = docListeners.get(k);
      if (!l) { l = []; docListeners.set(k, l); }
      l.push(fn);
    },
    /** @param {string} k @param {() => void} fn */
    removeEventListener(k, fn) { const l = docListeners.get(k); if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); } },
    querySelector: () => null,
    createElement: (/** @type {string} */ tag) => makeEl(tag),
  };
  /** @typedef {{ tagName: string; className: string; innerHTML: string; textContent: string; dataset: { word?: string }; style: object; isConnected: boolean; clientWidth: number; clientHeight: number; children: unknown[]; classList: { add(): void; toggle(): void; contains(): boolean }; append(...nodes: unknown[]): void; replaceChildren(...nodes: unknown[]): void; setAttribute(): void; getAttribute(): string; removeAttribute(): void; addEventListener(): void; removeEventListener(): void; querySelector(): null; querySelectorAll(): unknown[]; closest(): null; readonly firstElementChild: unknown; show?: () => void; close?: () => void }} LabMockEl */
  /** @param {string} [tag] @returns {LabMockEl} */
  function makeEl(tag = 'div') {
    /** @type {LabMockEl} */
    const el = {
      tagName: tag.toUpperCase(), className: '', innerHTML: '', textContent: '',
      dataset: {}, style: {}, isConnected: true, clientWidth: 320, clientHeight: 200,
      children: [],
      classList: { add() {}, toggle() {}, contains: () => false },
      append(...nodes) { this.children.push(...nodes); },
      replaceChildren(...nodes) { this.children = [...nodes]; },
      setAttribute() {}, getAttribute: () => '', removeAttribute() {},
      addEventListener() {}, removeEventListener() {},
      querySelector: () => null, querySelectorAll: () => [], closest: () => null,
      get firstElementChild() { return this.children[0] || null; },
    };
    return el;
  }
  /** @type {Array<{ place: unknown; kind: string; cb: (pkt: object) => void; opts: unknown; active: boolean }>} */
  const watches = [];
  let unsubscribes = 0;
  /** @type {{ resizeCb: (() => void) | null; view: LabMockEl | null }} */
  const hook = { resizeCb: null, view: null };
  const ctx = vm.createContext({
    console,
    document: doc,
    performance: { now: () => nowMs },
    ResizeObserver: class {
      /** @param {() => void} cb */
      constructor(cb) { hook.resizeCb = cb; }
      observe() {}
      disconnect() {}
    },
    S88L10n: { t: (/** @type {string} */ k) => k },
    S88Plain: { h: (/** @type {string} */ t, /** @type {unknown} */ _a, /** @type {...unknown} */ ...kids) => { const e = makeEl(t); e.append(...kids); return e; }, valued() {}, dragging: false },
    S88Frames: { stir() {}, on() {} },
    S88ModDrag: () => () => {},
    S88Plugin: { params: [] },
    S88PluginMoves: { value: (/** @type {unknown} */ _q, /** @type {unknown} */ _m, /** @type {number} */ v) => v, where: (/** @type {unknown} */ _q, /** @type {unknown} */ _m, /** @type {number} */ v) => v },
    S88Face: {},
    S88: {
      sampleRate: () => 48000,
      scaleSteps: () => [0, 2, 4, 5, 7, 9, 11],
      SCALES: { MAJOR: [0, 2, 4, 5, 7, 9, 11] },
      transport: { playing: false },
      /** @param {unknown} place @param {string} kind @param {(pkt: object) => void} cb @param {unknown} opts */
      watch(place, kind, cb, opts) {
        const entry = { place, kind, cb, opts, active: true };
        watches.push(entry);
        return () => { if (entry.active) { entry.active = false; unsubscribes++; } };
      },
    },
    S88Labs: {
      shape: () => ({
        handles: [], kinds: ['level'], moving: () => true,
        hear() {}, reset() {},
        look: (/** @type {number} */ _w, /** @type {number} */ _h, /** @type {string} */ word) => ({ html: '<path/>', base: '<path/>', live: word === 'live' ? '<path class="lab-live"/>' : '', at: {}, word: word || 'settings', text: '' }),
      }),
    },
    S88FxFace: {
      /** @param {{ id: string; sheet: object; at: object; get: () => { p: number[]; mix: number }; measuring: () => boolean }} host */
      face(host) {
        /** @type {{ view(opts: object): LabMockEl }} */
        const shapes = Object(Reflect.get(ctx, 'S88FxShapes'));
        hook.view = shapes.view({
          id: host.id, sheet: host.sheet, place: host.at, small: false,
          p: () => host.get().p, mix: () => host.get().mix, bpm: () => 120,
          key: () => ({ root: 0, tones: [] }), trigger: () => [],
          measuring: host.measuring, put() {}, done() {}, value: () => '0',
        });
        const panel = makeEl('div');
        panel.show = () => hook.view?.show?.();
        panel.close = () => hook.view?.close?.();
        return panel;
      },
    },
  });
  ctx.window = ctx;
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ui/kit/fx-shapes.js'), 'utf8'), ctx, { filename: 'fx-shapes.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'plugins/ui/lab.js'), 'utf8'), ctx, { filename: 'lab.js' });

  const sheet = { params: [], picture: { kind: 'lab' }, live: ['level'], lab: { kind: 'dynamics' } };
  const page = {
    about: { insert: 'LIMITLAB', accent: '#a26c00', sheet, params: [] },
    song: { bpm: 120, meter: { num: 4, den: 4 }, timing: {}, tracks: [{ inserts: [{ p: [], mix: 100, on: 1 }] }] },
    p: [], param: () => ({}), turn() {}, edit() {}, ask() {},
  };
  const rootEl = makeEl('div');
  /** @type {{ mount(el: LabMockEl, pg: object): void; measured(pkt: object): void }} */
  const faceApi = Object(Reflect.get(ctx, 'S88Face'));
  faceApi.mount(rootEl, page);
  assert.ok(hook.resizeCb);
  hook.resizeCb(); // establish 320x200 size
  const view = hook.view;
  assert.ok(view);

  // 1. Before audio blocks arrive: not measuring, zero subscriptions.
  assert.equal(watches.length, 0, 'must not subscribe before audio blocks advance');

  // 2. Audio blocks advance -> measuring() becomes true -> subscribes to S88.watch('level').
  faceApi.measured({ blocks: 1, rate: 48000, playing: true, pos: 0, bpm: 120, row: [0, 0, 100] });
  view.show?.();
  assert.equal(watches.length, 1, 'must subscribe to S88.watch when audio blocks advance');
  const w0 = watches[0];
  assert.ok(w0);
  assert.equal(w0.kind, 'level');
  assert.equal(w0.active, true);

  // 3. Real level tap packet transitions view to live.
  w0.cb({ live: true, in: [-12, -12], out: [-18, -18] });
  view.show?.();
  assert.equal(view.dataset.word, 'live', 'live level packet must mark view live');

  // 4. Timeout (> 300 ms without new audio blocks) releases subscription and leaves live.
  nowMs += 350;
  view.show?.();
  assert.equal(w0.active, false, '300 ms block timeout must unsubscribe watch');
  assert.equal(unsubscribes, 1);
  assert.equal(view.dataset.word, 'settings');

  // 5. Re-subscribe on new blocks, then visibilitychange / close cleans up completely.
  faceApi.measured({ blocks: 2, rate: 48000, playing: true, pos: 1, bpm: 120, row: [0, 0, 100] });
  view.show?.();
  assert.equal(watches.length, 2);
  const w1 = watches[1];
  assert.ok(w1);
  assert.equal(w1.active, true);
  doc.hidden = true;
  for (const fn of docListeners.get('visibilitychange') || []) fn();
  assert.equal(w1.active, false, 'hidden visibilitychange must release active watch');
  assert.equal(unsubscribes, 2);
  view.close?.();
  assert.equal((docListeners.get('visibilitychange') || []).length, 0, 'close must remove visibilitychange listener');
}

// Test Node headless backend (tests/headless.js) exposes M.watch
async function testHeadlessNodeBackend() {
  const H = require('./headless').boot();
  await H.ready;
  assert.equal(typeof H.M.watch, 'function', 'headless Node backend must expose M.watch');
  const stop = H.M.watch({ t: 0, slot: 0 }, 'gain', () => {});
  assert.equal(typeof stop, 'function');
  stop();
  assert.equal(H.errors.length, 0, 'headless Node backend errors: ' + H.errors.join('; '));
}

if(process.argv.includes('--trace')) {
  await testJuceBridgeAndNativePacket();
  console.log('ok   Room address, four trace rows and tap release');
  process.exit(0);
}
await testWorkletAndWebBackend(true);
await testWorkletAndWebBackend(false);
await testJuceBridgeAndNativePacket();
testSplLiveBinding();
testNoPretending();
testLabPluginMeterLifecycle();
await testHeadlessNodeBackend();
console.log('taps.test.mjs: ALL PASS (SAB, transfer-reuse, JUCE/native, SPL live, plug-in lab lifecycle, headless Node)');
