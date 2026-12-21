// AudioWorklet / WASM engine recovery stress test:
// Exercises rapid repeated insert FX swaps, send FX changes, track routing
// mutations, and stop/play/setSong/reset cycles through the shipped WASM engine
// (ui/s88engine.js + ui/s88engine.wasm).
//   node tests/worklet-recovery.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);

// Read FX type lists from model.js
const win = {};
{
  const prevWindow = globalThis.window;
  globalThis.window = win;
  try {
    require(ui('model.js'));
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
}
const M = win.S88;
const S88Engine = require(ui('s88engine.js'));
const wasmBinary = readFileSync(ui('s88engine.wasm'));
const libJson = readFileSync(ui('samples.json'), 'utf8');
const libBytes = readFileSync(ui('samples.wav'));
const tablesJson = readFileSync(ui('tables.json'), 'utf8');
const tablesBytes = readFileSync(ui('tables.wav'));
const demoJson = readFileSync(ui('songs/river.json'), 'utf8');

const SR = 48000;
const BLOCK = 128;

async function createEngine() {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  const str = s => {
    const n = m.lengthBytesUTF8(s) + 1;
    const p = m._malloc(n);
    m.stringToUTF8(s, p, n);
    return p;
  };
  const init = () => {
    m._s88_init(SR, BLOCK);
    const pj = str(libJson), pb = m._malloc(libBytes.length);
    m.HEAPU8.set(libBytes, pb);
    m._s88_load_library(pj, pb, libBytes.length);
    m._free(pj); m._free(pb);
    const tj = str(tablesJson), pt = m._malloc(tablesBytes.length);
    m.HEAPU8.set(tablesBytes, pt);
    m._s88_load_tables(tj, pt, tablesBytes.length);
    m._free(tj); m._free(pt);
  };
  init();
  const call = (cmd, ...args) => {
    const a = str(cmd), b = str(JSON.stringify(args));
    const r = m.UTF8ToString(m._s88_call(a, b));
    m._free(a); m._free(b);
    return JSON.parse(r);
  };
  const render = frames => {
    let bad = 0, peak = 0, sum = 0, count = 0;
    for (let done = 0; done < frames; done += BLOCK) {
      m._s88_process(BLOCK);
      const lo = m._s88_out_left() >> 2;
      const ro = m._s88_out_right() >> 2;
      const L = m.HEAPF32.subarray(lo, lo + BLOCK);
      const R = m.HEAPF32.subarray(ro, ro + BLOCK);
      for (let i = 0; i < BLOCK; i++) {
        const l = L[i], r = R[i];
        if (!Number.isFinite(l) || !Number.isFinite(r)) bad++;
        const al = Math.abs(l), ar = Math.abs(r);
        if (al > peak) peak = al;
        if (ar > peak) peak = ar;
        sum += l * l + r * r;
        count += 2;
      }
    }
    return { bad, peak, rms: count ? Math.sqrt(sum / count) : 0 };
  };
  const status = () => JSON.parse(m.UTF8ToString(m._s88_status(0)));
  return { m, init, call, render, status };
}

function assertClean(stats, label, minRms = 0.002) {
  assert.equal(stats.bad, 0, `${label}: expected 0 NaN/Inf samples, got ${stats.bad}`);
  assert(Number.isFinite(stats.peak) && stats.peak < 64, `${label}: runaway peak ${stats.peak}`);
  assert(stats.rms >= minRms, `${label}: stuck silence (rms=${stats.rms.toFixed(6)} < ${minRms})`);
}

const insertTypes = M.INSERT_TYPES.map(x => x.name).filter(t => t !== 'USER');
const sendTypes = M.FX_TYPES.slice();

const e = await createEngine();
assert.equal(e.call('setSong', demoJson), true, 'setSong demo');
e.call('transport', { mode: 'SONG' });
e.call('play');
const baseline = e.render(SR * 2);
assertClean(baseline, 'baseline', 0.005);
console.log(`ok   baseline playback: peak=${baseline.peak.toFixed(3)} rms=${baseline.rms.toFixed(4)} bad=${baseline.bad}`);

// 1. Rapid repeated insert FX swaps across all insert types (excluding USER)
let insertBad = 0, insertPeak = 0, insertMinRms = Infinity;
let song = JSON.parse(demoJson);
// Ensure active tracks have steady sends and keep drums/bass/lead active for continuous energy
for (let i = 0; i < insertTypes.length; i++) {
  const type = insertTypes[i];
  const nextType = insertTypes[(i + 7) % insertTypes.length];
  const songCopy = structuredClone(song);
  // Swap inserts across tracks 0, 1, 2 while playing (use moderate mix to verify dry+wet path)
  for (const ti of [0, 1, 2]) {
    songCopy.tracks[ti].inserts = [
      { type, on: 1, mix: 75, mode: i % 3, p: [35 + (i % 50), 40 + ((i * 7) % 50), 50, 50], steps: 0xffff },
      { type: nextType, on: 1, mix: 50, mode: (i + 1) % 3, p: [50, 45, 55, 50], steps: 0xffff },
    ];
  }
  assert.equal(e.call('setSong', JSON.stringify(songCopy)), true, `insert swap ${type}`);
  const st = e.render(BLOCK * 24); // ~64 ms per swap
  insertBad += st.bad;
  if (st.peak > insertPeak) insertPeak = st.peak;
  if (st.rms < insertMinRms) insertMinRms = st.rms;
  assert.equal(st.bad, 0, `insert ${type}: NaN/Inf detected (${st.bad})`);
  assert(st.peak < 64, `insert ${type}: runaway peak ${st.peak}`);
}
// Verify recovery after returning inserts to OFF
{
  const cleared = structuredClone(song);
  for (const ti of [0, 1, 2]) cleared.tracks[ti].inserts = [];
  assert.equal(e.call('setSong', JSON.stringify(cleared)), true, 'clear inserts');
  const rec = e.render(SR);
  assertClean(rec, 'post-insert-swap recovery', 0.005);
  console.log(`ok   insert FX stress (${insertTypes.length} swaps): bad=${insertBad} maxPeak=${insertPeak.toFixed(3)} minRms=${insertMinRms.toFixed(4)} recoveryRms=${rec.rms.toFixed(4)}`);
}

// 2. Rapid repeated send FX changes across all 20 Send FX types
let sendBad = 0, sendPeak = 0, sendMinRms = Infinity;
for (let i = 0; i < sendTypes.length; i++) {
  const sA = sendTypes[i];
  const sB = sendTypes[(i + 5) % sendTypes.length];
  const sC = sendTypes[(i + 11) % sendTypes.length];
  const songCopy = structuredClone(song);
  songCopy.fx = [
    { type: sA, ret: 70, p: [40 + (i % 45), 50, 50, 50], sync: 0, div: 3 },
    { type: sB, ret: 65, p: [55, 35 + ((i * 5) % 45), 50, 50], sync: i % 2, div: i % 7 },
    { type: sC, ret: 60, p: [45, 55, 45, 50], sync: 0, div: 2 },
  ];
  for (let ti = 0; ti < Math.min(4, songCopy.tracks.length); ti++) {
    songCopy.tracks[ti].sends = [55, 45, 35];
  }
  assert.equal(e.call('setSong', JSON.stringify(songCopy)), true, `send swap ${sA}/${sB}/${sC}`);
  const st = e.render(BLOCK * 32); // ~85 ms per send config
  sendBad += st.bad;
  if (st.peak > sendPeak) sendPeak = st.peak;
  if (st.rms < sendMinRms) sendMinRms = st.rms;
  assert.equal(st.bad, 0, `send ${sA}/${sB}/${sC}: NaN/Inf detected (${st.bad})`);
  assert(st.peak < 64, `send ${sA}/${sB}/${sC}: runaway peak ${st.peak}`);
}
const postSend = e.render(SR);
assertClean(postSend, 'post-send-swap recovery', 0.005);
console.log(`ok   send FX stress (${sendTypes.length} configs across 3 buses): bad=${sendBad} maxPeak=${sendPeak.toFixed(3)} minRms=${sendMinRms.toFixed(4)} recoveryRms=${postSend.rms.toFixed(4)}`);

// 3. Rapid repeated track routing mutations (group buses, pre/post sends, mute/solo, pan/level)
let routeBad = 0, routePeak = 0;
for (let cycle = 0; cycle < 16; cycle++) {
  const songCopy = structuredClone(song);
  songCopy.groups = [
    { name: 'BUS A', level: 85, pan: (cycle % 2 ? -25 : 25), sends: [30, 20, 0], inserts: [{ type: insertTypes[1 + (cycle % (insertTypes.length - 1))], on: 1, mix: 60, mode: 0, p: [50, 50, 50, 50], steps: 0xffff }] },
    { name: 'BUS B', level: 85, pan: (cycle % 2 ? 25 : -25), sends: [0, 35, 25], inserts: [{ type: insertTypes[1 + ((cycle + 9) % (insertTypes.length - 1))], on: 1, mix: 55, mode: 0, p: [45, 55, 50, 50], steps: 0xffff }] },
  ];
  for (let ti = 0; ti < songCopy.tracks.length; ti++) {
    const tr = songCopy.tracks[ti];
    tr.group = (ti + cycle) % 3; // 0 = master, 1 = BUS A, 2 = BUS B
    tr.sendPre = [cycle % 2, (cycle + ti) % 2, 0];
    tr.sends = [cycle % 2 ? 60 : 20, cycle % 2 ? 20 : 60, 15];
    tr.pan = ((cycle + ti) % 5 - 2) * 30;
    tr.mute = (cycle % 4 === 1 && ti === 3) ? 1 : 0;
    tr.solo = (cycle % 8 === 7 && ti === 0) ? 1 : 0;
  }
  assert.equal(e.call('setSong', JSON.stringify(songCopy)), true, `routing cycle ${cycle}`);
  const st = e.render(BLOCK * 24);
  routeBad += st.bad;
  if (st.peak > routePeak) routePeak = st.peak;
  assert.equal(st.bad, 0, `routing cycle ${cycle}: NaN/Inf detected`);
  assert(st.peak < 64, `routing cycle ${cycle}: runaway peak ${st.peak}`);
}
assert.equal(e.call('setSong', demoJson), true, 'restore demo after routing');
const postRoute = e.render(SR);
assertClean(postRoute, 'post-routing recovery', 0.005);
console.log(`ok   track routing stress (16 cycles): bad=${routeBad} maxPeak=${routePeak.toFixed(3)} recoveryRms=${postRoute.rms.toFixed(4)}`);

// 4. Rapid stop/play/re-init reset cycles
for (let cycle = 0; cycle < 5; cycle++) {
  e.call('stop');
  const stopped = e.render(BLOCK * 16);
  assert.equal(stopped.bad, 0, `stop cycle ${cycle}: NaN/Inf`);
  if (cycle % 2 === 0) {
    e.init();
    assert.equal(e.call('setSong', demoJson), true, `re-init setSong cycle ${cycle}`);
  } else {
    assert.equal(e.call('setSong', demoJson), true, `warm reset setSong cycle ${cycle}`);
  }
  e.call('transport', { mode: 'SONG' });
  e.call('play');
  const recovered = e.render(SR * 2);
  assertClean(recovered, `reset recovery cycle ${cycle}`, 0.005);
  assert(e.status().transport.playing, `reset recovery cycle ${cycle}: transport should be playing`);
}
console.log('ok   stop/play/re-init reset stress (5 cycles): zero NaN/Inf, clean audio recovery');
console.log('WORKLET RECOVERY PASSED');
