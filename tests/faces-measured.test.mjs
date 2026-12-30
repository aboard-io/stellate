// Measuring review of Pump (ui/spl/effects/dynamics/pump.spl), Compressor (compressor.spl + native LIMITLAB) and
// PITCHLAB (src/stellate88/Pitch.*) against docs/PLUGIN-STANDARD.md through the built browser engine (ui/s88engine.wasm).
//   node tests/faces-measured.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { program } from './dsp-fixtures.mjs';

const engine = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine');
const factory = createRequire(import.meta.url)(engine + '.js');
const wasmBuf = readFileSync(engine + '.wasm');
const wasm = wasmBuf.buffer.slice(wasmBuf.byteOffset, wasmBuf.byteOffset + wasmBuf.byteLength);
const ok = t => console.log('ok   ' + t);

const page = vm.createContext({ console, performance });
page.window = page;
page.globalThis = page;
for (const f of ['os/core/micro.js', 'os/core/micro-frame.js', 'os/core/spl.js', 'os/core/spl-bands.js', 'os/core/spl-effect.js', 'kit/fx-shapes.js'])
  vm.runInContext(readFileSync(new URL('../ui/' + f, import.meta.url), 'utf8'), page);

const S = page.S88FxShapes;
const pumpProg = JSON.parse(JSON.stringify(page.S88Effect.from(program('pump').spl).prog));
const compProg = JSON.parse(JSON.stringify(page.S88Effect.from(program('compressor').spl).prog));
const pumpSheet = page.S88Effect.sheet(pumpProg);
const compSheet = page.S88Effect.sheet(compProg);

async function openEng(rate, maxBlock = 128) {
  const m = await factory({ wasmBinary: wasm.slice(0), print() {}, printErr() {} });
  m._s88_init(rate, maxBlock);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const call = (cmd, ...args) => {
    const a = str(cmd), b = str(JSON.stringify(args));
    try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); }
  };
  const stemsPtr = m._s88_stems(1), stride = m._s88_stem_layout(3);
  const stem = (k, n) => { const p = (stemsPtr >> 2) + k * 2 * stride; return [m.HEAPF32.subarray(p, p + n), m.HEAPF32.subarray(p + stride, p + stride + n)]; };
  const putAudio = (L, R = L) => {
    const n = L.length, x = new Float32Array(n * 2);
    for (let i = 0; i < n; ++i) { x[i * 2] = L[i]; x[i * 2 + 1] = R[i]; }
    const id = call('audioPut', 0, { rate, name: 'T' }, Buffer.from(x.buffer).toString('base64'));
    assert.ok(id > 0);
    return id;
  };
  const tapPack = (id = -1) => {
    const sz = m._s88_tap_pack(id);
    if (sz <= 0) return [];
    const bytes = m.HEAPU8.slice(m._s88_tap_data(), m._s88_tap_data() + sz);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), recs = [];
    for (let off = 0; off + 24 <= bytes.byteLength;) {
      const rid = dv.getUint32(off, true), kind = bytes[off + 4], bands = bytes[off + 5], flags = bytes[off + 6];
      const fresh = !!(flags & 1), hasKey = !!(flags & 2), count = dv.getUint32(off + 8, true), padded = dv.getUint32(off + 12, true);
      const at = dv.getFloat64(off + 16, true);
      let p = off + 24;
      if (kind === 3) {
        const hits = [];
        for (let i = 0; i < count; ++i) { hits.push({ at: dv.getFloat64(p, true), level: dv.getFloat32(p + 8, true) }); p += 16; }
        recs.push({ id: rid, kind, bands, fresh, hasKey, count, at, hits });
      } else {
        const nvals = kind === 0 ? bands * count : kind === 1 ? (hasKey ? 3 : 2) * count : 2 * count, values = [];
        for (let i = 0; i < nvals; ++i) { values.push(dv.getFloat32(p, true)); p += 4; }
        recs.push({ id: rid, kind, bands, fresh, hasKey, count, at, values });
      }
      off += 24 + padded;
    }
    return recs;
  };
  return {
    m, rate, call, stem, putAudio, tapPack,
    status: () => JSON.parse(m.UTF8ToString(m._s88_status(0))),
    tapWatch: (pk, idx, slot, kd) => m._s88_tap_watch(pk, idx, slot, kd),
    tapStopAll: () => m._s88_tap_stop_all(),
  };
}

const makeSong = (inserts, media, micro = [], o = {}) => ({
  v: 4, name: 'M', bpm: o.bpm || 120, swing: 50, key: 0, scale: 'MAJOR', master: 100, seed: 1, micro,
  mix: { limiter: 0, consoleOn: 0, gain: 0 },
  tracks: [
    { name: 'T1', mode: 4, level: 100, pan: 0, patterns: [{ name: 'A', len: 16, notes: [] }], inserts, clips: media ? [{ media, at: 0, lock: 0 }] : [] },
    ...(o.track2 ? [o.track2] : []),
  ],
  scenes: [{ id: 's1', name: 'A', pats: o.track2 ? [0, 0] : [0] }],
  sections: [{ scene: 's1', bars: 32 }],
  fx: [{ type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
});

function render(e, inserts, media, frames, micro = [], o = {}) {
  const bs = o.block || 128, warm = o.warm ?? 4096;
  e.call('stop');
  e.call('setSong', JSON.stringify(makeSong(inserts, media, micro, o)));
  e.call('transport', { mode: 'SONG', rec: false, metro: false });
  e.call('locate', { bar: 0 });
  for (let i = 0; i < warm;) { const n = Math.min(bs, warm - i); e.m._s88_process(n); i += n; }
  e.call('play');
  const L = new Float32Array(frames), R = new Float32Array(frames);
  for (let i = 0; i < frames; i += bs) {
    const n = Math.min(bs, frames - i);
    o.each?.(i);
    e.m._s88_process(n);
    const [sl, sr] = e.stem(0, n);
    L.set(sl, i); R.set(sr, i);
  }
  return { L, R, st: e.status() };
}

const pumpIns = (p = pumpProg.defaults.slice(), more = {}) => ({ type: 'USER', prog: 0, on: 1, mix: 100, p, ...more });
// LIMITLAB's first block is compressor (2 of 7). Its main ratio goes
// to 16. Use the block multiplier to reach the old panel's 20 at 100.
const compNat = (settings = [60, 20, 50, 50], more = {}) => {
  const [threshold = 60, ratio = 20, attack = 50, release = 50] = settings;
  const trim = 50 + ratio * Math.log(20 / 16) / Math.log(16);
  const ms = .1 * 1000 ** (attack / 100);
  const p = [threshold, ratio, ms, 100 ** (release / 100), 0, 39, 50, 50, 60, 29, 0, 50, trim, 50, 100, 50];
  return { type: 'LIMITLAB', on: 1, mix: 100, p, ...more };
};
const compSpl = (p = compProg.defaults.slice(), more = {}) => ({ type: 'USER', prog: 0, on: 1, mix: 100, p, ...more });
const pitchIns = (p = [50,55,65.412,50]) => ({ type:'PITCHLAB', on:1, mix:100, p });

// ---- 1. Off bit-for-bit, exact latency, mono and stereo across 44.1, 48, 96 and 192 kHz
for (const rate of [44100, 48000, 96000, 192000]) {
  const e = await openEng(rate, 128);
  const N = Math.ceil(rate * 0.18 / 128) * 128;
  const impL = new Float32Array(N), impR = new Float32Array(N);
  impL[1000] = 0.5; impR[1000] = -0.35;
  for (let i = 2000; i < 3000; ++i) { impL[i] = 0.3 * Math.sin(2 * Math.PI * 220 * i / rate); impR[i] = 0.15 * Math.sin(2 * Math.PI * 220 * i / rate); }
  const mImp = e.putAudio(impL, impR);
  // (long enough for the effect of the song before to have faded out)
  const warm = Math.ceil(rate * 0.2 / 128) * 128;
  const ref = render(e, [], mImp, N, [], { warm });
  const refAt = ref.L.findIndex(v => Math.abs(v) > 0.1);
  const p50 = pumpProg.defaults.slice(); p50[0] = 0; p50[7] = 100;
  for (const [name, ins, micro] of [
    ['Pump', pumpIns(), [pumpProg]],
    ['Pump 50ms', pumpIns(p50), [pumpProg]],
    ['Comp native', compNat(), []],
    ['Comp SPL', compSpl(), [compProg]],
    ['Pitch rec', pitchIns(), []],
  ]) {
    const off = render(e, [{ ...ins, on: 0 }], mImp, N, micro, { warm });
    assert.deepEqual(off.L, ref.L, `${name} off L @ ${rate}`);
    assert.deepEqual(off.R, ref.R, `${name} off R @ ${rate}`);
    assert.equal(off.st.mix.pdc.tracks[0], 0, `${name} off pdc @ ${rate}`);
    const on = render(e, [ins], mImp, N, micro, { warm });
    const meas = on.L.findIndex(v => Math.abs(v) > 0.05) - refAt;
    const rep = on.st.mix.pdc.tracks[0];
    assert.equal(meas, rep, `${name} @ ${rate}: measured ${meas} != reported ${rep}`);
  }
}
ok('off is bit-for-bit and reported latency matches measured to the sample at 44.1, 48, 96 and 192 kHz');

// ---- 2. Mono/stereo preservation and Pitchlab unity loudness at starting settings
const eng48 = await openEng(48000, 128);
{
  const rate = 48000, N = rate;
  const stL = new Float32Array(N), stR = new Float32Array(N), mo = new Float32Array(N);
  for (let i = 0; i < N; ++i) {
    const t = i / rate, v = 0.25 * (Math.sin(2 * Math.PI * 217.5 * t) + 0.4 * Math.sin(2 * Math.PI * 435 * t));
    mo[i] = v; stL[i] = v; stR[i] = v * 0.5;
  }
  const mMo = eng48.putAudio(mo, mo), mSt = eng48.putAudio(stL, stR);
  const rms = (x, a) => { let s = 0; for (let i = a; i < x.length; ++i) s += x[i] * x[i]; return Math.sqrt(s / (x.length - a)); };
  const refSt = render(eng48, [], mSt, N);
  for (const [name, ins, micro] of [['Pump', pumpIns(), [pumpProg]], ['Comp native', compNat(), []], ['Comp SPL', compSpl(), [compProg]], ['Pitchlab', pitchIns(), []]]) {
    const a = render(eng48, [ins], mMo, N, micro);
    let lr = 0; for (let i = 0; i < N; ++i) lr = Math.max(lr, Math.abs(a.L[i] - a.R[i]));
    assert.ok(lr < 1e-6, `${name} mono L!=R: ${lr}`);
    const b = render(eng48, [ins], mSt, N, micro);
    const ratio = rms(b.L, N >> 1) / rms(b.R, N >> 1);
    assert.ok(Math.abs(ratio - 2.0) < 0.03, `${name} stereo L/R ratio ${ratio}`);
    if (name === 'Pitchlab' || name.startsWith('Comp')) {
      const dbDiff = 20 * Math.log10(rms(b.L, N >> 1) / rms(refSt.L, N >> 1));
      assert.ok(Math.abs(dbDiff) < 1.0, `${name} loudness ${dbDiff.toFixed(2)} dB`);
    }
  }
  ok('mono L==R, stereo image preserved, and both Compressors and Pitchlab within 1 dB at starting settings');
}

// ---- 3. No click on parameter jumps and preset switches (repaired SPL & Pitchlab)
{
  const rate = 48000, N = 36864;
  const sL = new Float32Array(N), sR = new Float32Array(N);
  for (let i = 0; i < N; ++i) {
    const t = i / rate;
    sL[i] = 0.3 * Math.sin(2 * Math.PI * 210 * t);
    sR[i] = 0.3 * Math.sin(2 * Math.PI * 210 * t + 0.5);
  }
  const mSin = eng48.putAudio(sL, sR);
  const measureD2 = (base, micro, mut) => {
    const out = render(eng48, [base], mSin, N, micro, {
      each: i => { const next = mut(i); if (next) eng48.call('setSong', JSON.stringify(makeSong([next], mSin, micro))); },
    });
    let md2 = 0;
    for (let i = 10000; i < N - 512; ++i) for (const X of [out.L, out.R]) md2 = Math.max(md2, Math.abs(X[i] - 2 * X[i - 1] + X[i - 2]));
    return md2;
  };
  // Exercise the monitor command all the way through the engine and back out through the track stems.
  const input = render(eng48, [], mSin, N);
  for (const [ins, programs] of [[pumpIns(undefined, { mix: 37 }), [pumpProg]], [compNat(undefined, { mix: 55 }), []]]) {
    const out = render(eng48, [ins], mSin, N, programs);
    const heard = render(eng48, [ins], mSin, N, programs, { each: i => {
      if (!i) assert.equal(eng48.call('insertListen', 0, 0, 0, 1), true);
    } });
    assert.equal(eng48.call('insertListen', 0, 0, 0, 0), true);
    const delay = out.st.mix.pdc.tracks[0];
    let diff = 0;
    for (let i = 8000; i < N; ++i) for (const ch of ['L', 'R'])
      diff = Math.max(diff, Math.abs(heard[ch][i] + out[ch][i] - input[ch][i - delay]));
    assert.ok(diff < 0.00001, ins.type + ' monitored difference ' + diff);
  }
  ok('Listen reconstructs both channels at partial Mix, including lookahead');
  const p0 = pumpIns();
  assert.ok(measureD2(p0, [pumpProg], i => i === 16384 ? pumpIns(p0.p.map((v, k) => k === 4 ? 100 : v)) : i === 24576 ? p0 : null) < 0.01, 'Pump LOWS jump');
  assert.ok(measureD2(p0, [pumpProg], i => i === 16384 ? pumpIns(p0.p.map((v, k) => k === 7 ? 100 : v)) : i === 24576 ? p0 : null) < 0.02, 'Pump AHEAD jump');
  assert.ok(measureD2(p0, [pumpProg], i => {
    const idx = Math.floor((i - 12288) / 3072);
    if (i >= 12288 && (i - 12288) % 3072 === 0 && idx < pumpSheet.presets.length) {
      const vals = pumpSheet.presets[idx].values;
      return pumpIns(pumpSheet.params.map(q => vals[q.k] ?? q.def));
    }
    return null;
  }) < 0.05, 'Pump presets');
  const c0 = compSpl();
  assert.ok(measureD2(c0, [compProg], i => i === 16384 ? compSpl([100, 46, 50, 50]) : i === 24576 ? compSpl([0, 46, 50, 50]) : null) < 0.01, 'Comp SPL THRESHOLD jump');
  assert.ok(measureD2(c0, [compProg], i => {
    const idx = Math.floor((i - 12288) / 3072);
    if (i >= 12288 && (i - 12288) % 3072 === 0 && idx < compSheet.presets.length) {
      const vals = compSheet.presets[idx].values;
      return compSpl(compSheet.params.map(q => vals[q.k] ?? q.def));
    }
    return null;
  }) < 0.02, 'Comp SPL presets');
  const pf0 = pitchIns([50,100,40,50]);
  assert.ok(measureD2(pf0, [], i => i === 16384 ? { ...pf0, on: 0 } : i === 24576 ? pf0 : null) < 0.01, 'Pitchlab on/off');
  assert.ok(measureD2(pf0, [], i => i === 16384 ? pitchIns([50,100,40,100]) : i === 24576 ? pf0 : null) < 0.01, 'Pitchlab Formant + Formant');
  ok('no clicks on Pump LOWS/AHEAD/presets, Comp SPL THRESHOLD/presets, and Pitchlab on/off/Formant');
}

// ---- 4. Silence -> exact zero, denormals and 1e25 spike recovery
{
  const rate = 48000, N = 48000;
  const sil = new Float32Array(N);
  const mSil = eng48.putAudio(sil);
  for (const [name, ins, micro] of [['Pump', pumpIns(), [pumpProg]], ['Comp native', compNat(), []], ['Comp SPL', compSpl(), [compProg]], ['Pitchlab', pitchIns(), []]]) {
    const o = render(eng48, [ins], mSil, N, micro, { warm: 512 });
    let pk = 0; for (let i = 0; i < N; ++i) pk = Math.max(pk, Math.abs(o.L[i]), Math.abs(o.R[i]));
    assert.equal(pk, 0, `${name} silence peak ${pk}`);
  }
  // Extreme spike (>1e24 via group cascade) + normal sine into Group 4: none left silent or non-finite
  const pL = new Float32Array(N); pL[4000] = 9e5;
  const sL = new Float32Array(N); for (let i = 0; i < N; ++i) sL[i] = 0.25 * Math.sin(2 * Math.PI * 220 * i / rate);
  sL[3000] = 1e-40;
  const mP = eng48.putAudio(pL), mS = eng48.putAudio(sL);
  // LIMITLAB block 3 is the transient shaper.
  const boost = { type: 'LIMITLAB', on: 1, mix: 100,
    p: [100, 100, 50, 100, 0, 39, 50, 50, 60, 43, 0, 50, 50, 50, 100, 50] };
  const gIdx = eng48.m._s88_stem_layout(0) + 3;
  for (const [name, ins, micro] of [['Pump', pumpIns(), [pumpProg]], ['Comp native', compNat(), []], ['Comp SPL', compSpl(), [compProg]], ['Pitchlab', pitchIns(), []]]) {
    const song = {
      v: 4, name: 'M', bpm: 120, swing: 50, key: 0, scale: 'MAJOR', master: 100, seed: 1, micro,
      mix: { limiter: 0, consoleOn: 0, gain: 0 },
      tracks: [
        { name: 'P', mode: 4, level: 200, pan: 0, out: 1, patterns: [{ name: 'A', len: 16, notes: [] }], inserts: [boost, boost, boost], clips: [{ media: mP, at: 0, lock: 0 }] },
        { name: 'S', mode: 4, level: 100, pan: 0, out: 4, patterns: [{ name: 'A', len: 16, notes: [] }], inserts: [], clips: [{ media: mS, at: 0, lock: 0 }] },
      ],
      groups: [
        { name: 'G1', level: 200, out: 2, inserts: [boost, boost, boost] },
        { name: 'G2', level: 200, out: 3, inserts: [boost, boost, boost] },
        { name: 'G3', level: 200, out: 4, inserts: [boost, boost, boost] },
        { name: 'G4', level: 100, out: 0, inserts: [ins] },
      ],
      scenes: [{ id: 's1', name: 'A', pats: [0, 0] }], sections: [{ scene: 's1', bars: 8 }], fx: [{ type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
    };
    eng48.call('stop'); eng48.call('setSong', JSON.stringify(song)); eng48.call('transport', { mode: 'SONG' }); eng48.call('play');
    let tailSq = 0;
    for (let i = 0; i < N; i += 128) {
      eng48.m._s88_process(128);
      const [sl, sr] = eng48.stem(gIdx, 128);
      for (let j = 0; j < 128; ++j) {
        assert.ok(Number.isFinite(sl[j]) && Number.isFinite(sr[j]), `${name} non-finite output`);
        if (i + j >= 24000) tailSq += 0.5 * (sl[j] * sl[j] + sr[j] * sr[j]);
      }
    }
    assert.ok(Math.sqrt(tailSq / (N - 24000)) > 0.08, `${name} stayed silent after spike`);
  }
  ok('silence gives exact 0; denormals and >1e24 spikes never leave any effect non-finite or silent');
}

// ---- 5. Determinism and block-size invariance (1, 64, 128, 441, 4096)
{
  const rate = 48000, N = 16384;
  const vL = new Float32Array(N), vR = new Float32Array(N);
  for (let i = 0; i < N; ++i) { const t = i / rate; vL[i] = 0.2 * Math.sin(2 * Math.PI * 217.5 * t); vR[i] = 0.17 * Math.sin(2 * Math.PI * 217.5 * t); }
  const runBlock = async (ins, micro, bs) => {
    const e = await openEng(rate, Math.max(128, bs));
    const media = e.putAudio(vL, vR);
    return render(e, [ins], media, N, micro, { block: bs, warm: 4096 });
  };
  for (const [name, ins, micro] of [['Pump', pumpIns(), [pumpProg]], ['Comp native', compNat(), []], ['Comp SPL', compSpl(), [compProg]], ['Pitchlab', pitchIns(), []]]) {
    const ref = await runBlock(ins, micro, 128);
    const rep = await runBlock(ins, micro, 128);
    assert.deepEqual(ref.L, rep.L, `${name} determinism L`);
    assert.deepEqual(ref.R, rep.R, `${name} determinism R`);
    for (const bs of [1, 64, 441, 4096]) {
      const got = await runBlock(ins, micro, bs);
      let d = 0; for (let i = 0; i < N; ++i) d = Math.max(d, Math.abs(got.L[i] - ref.L[i]), Math.abs(got.R[i] - ref.R[i]));
      assert.ok(d < 1e-6, `${name} block ${bs} diff ${d}`);
    }
  }
  ok('deterministic and invariant across blocks of 1, 64, 128, 441 and 4096');
}

// ---- 6. M.watch taps (gain, hits) against true gain
{
  assert.ok(pumpProg.live && typeof pumpProg.live.gainK === 'number' && typeof pumpProg.live.hitK === 'number', 'Pump live bindings');
  assert.ok(compProg.live && typeof compProg.live.gainK === 'number', 'Comp SPL live binding');
  const rate = 48000, N = rate * 2;
  const dc = new Float32Array(N).fill(0.5);
  const burst = new Float32Array(N); for (let i = 0; i < N; ++i) burst[i] = ((i / rate) % 0.5) < 0.15 ? 0.5 : 0.02;
  const mDc = eng48.putAudio(dc), mBurst = eng48.putAudio(burst);

  const checkTap = (label, ins, micro, media, mkOffset = 0) => {
    const dry = render(eng48, [], media, N);
    eng48.call('stop');
    eng48.call('setSong', JSON.stringify(makeSong([ins], media, micro)));
    eng48.call('transport', { mode: 'SONG', rec: false, metro: false });
    eng48.call('locate', { bar: 0 });
    for (let i = 0; i < 32; ++i) eng48.m._s88_process(128);
    eng48.call('play');
    const idG = eng48.tapWatch(0, 0, 0, 0);
    const gr = [], wet = new Float32Array(N);
    for (let i = 0; i < N; i += 128) {
      eng48.m._s88_process(128);
      wet.set(eng48.stem(0, 128)[0], i);
      for (const r of eng48.tapPack(-1)) if (r.fresh && r.id === idG) for (let j = 0; j < r.count; ++j) gr.push(r.values[j]);
    }
    eng48.tapStopAll();
    const late = eng48.status().mix.pdc.tracks[0];
    let worst = 0;
    for (let w = 150; w < gr.length - 40; ++w) {
      let mn = 999;
      for (let i = w * 64; i < w * 64 + 64; ++i) {
        const di = i - late;
        if (di >= 0 && Math.abs(dry.L[di]) > 1e-4) mn = Math.min(mn, 20 * Math.log10(Math.max(1e-6, Math.abs(wet[i] / dry.L[di]))));
      }
      if (mn < 999) worst = Math.max(worst, Math.abs(gr[w] - (mn - mkOffset)));
    }
    assert.ok(worst < 0.08, `${label} tap error ${worst.toFixed(3)} dB`);
    return worst;
  };
  const ePump = checkTap('Pump mix100', pumpIns(), [pumpProg], mDc, 0);
  // At -6 dB the reference is below the knee. At -24 dB it is 11.4 dB above threshold.
  const makeup = 11.4 * (1 - 20 ** -0.2);
  const eComp0 = checkTap('Comp native 0mk', compNat([90, 46, 50, 50]), [], mBurst, 0);
  const eCompMk = checkTap('Comp native default', compNat([60, 20, 50, 50]), [], mBurst, makeup);
  const eCompSpl = checkTap('Comp SPL default', compSpl([60, 20, 50, 50]), [compProg], mBurst, makeup);
  ok(`M.watch gain matches true GR within ${Math.max(ePump, eComp0, eCompMk, eCompSpl).toFixed(3)} dB at 0-sample lag`);
}

// ---- 7. Picture arithmetic (ui/kit/fx-shapes.js) against sound for 10 random settings each
{
  let seed = 20261225;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const rate = 48000, N = rate * 3;
  const dc = new Float32Array(N).fill(0.5);
  const mDc = eng48.putAudio(dc);
  const everyVals = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  let pumpWorst = 0;
  for (let t = 0; t < 10; ++t) {
    const bpm = Math.round(70 + rnd() * 110);
    const p = pumpProg.defaults.slice();
    p[0] = Math.round(20 + rnd() * 80); p[1] = Math.round(10 + rnd() * 90);
    p[2] = everyVals[Math.floor(rnd() * everyVals.length)]; p[3] = 0; p[4] = 0;
    p[5] = Math.round(rnd() * 100); p[6] = Math.round(rnd() * 80); p[7] = Math.round(rnd() * 100);
    p[8] = t < 2 ? (t ? 100 : 50) : 0; p[12] = 0;
    const d = S.dip(pumpSheet, p, bpm, 100), noteSmp = d.note * rate;
    const frames = Math.min(N, Math.ceil((d.pattern ? 5 : 3) * noteSmp / 128) * 128 + 8192);
    const p0 = p.slice(); p0[0] = 0;
    const dry = render(eng48, [pumpIns(p0)], mDc, frames, [pumpProg], { bpm, warm: 8192 });
    const wet = render(eng48, [pumpIns(p)], mDc, frames, [pumpProg], { bpm, warm: 8192 });
    const zero = dry.L.findIndex(v => Math.abs(v) > 0.1), dipBeat = d.pattern === 1 ? 1 : d.pattern === 2 ? 2 : 1;
    const start = zero + dipBeat * noteSmp;
    for (let k = -10; k <= 95; ++k) {
      const x = k / 100, idx = Math.round(start + x * noteSmp);
      if (idx < zero + 500 || idx >= frames || Math.abs(dry.L[idx]) < 0.1) continue;
      pumpWorst = Math.max(pumpWorst, Math.abs(wet.L[idx] / dry.L[idx] - S.dipGain(d, x)));
    }
  }
  assert.ok(pumpWorst < 0.02, `Pump dipGain worst ${(pumpWorst * 100).toFixed(2)}%`);

  const sN = 20480, sin = new Float32Array(sN), amp = Math.pow(10, -12 / 20);
  for (let i = 0; i < sN; ++i) sin[i] = amp * Math.sin(2 * Math.PI * 1000 * i / rate);
  const mSin = eng48.putAudio(sin);
  const dry = render(eng48, [], mSin, sN, [], { warm: 512 });
  let dPk = 0, dSq = 0; for (let i = 14000; i < sN; ++i) { dPk = Math.max(dPk, Math.abs(dry.L[i])); dSq += dry.L[i] * dry.L[i]; }
  const dPeakDb = 20 * Math.log10(dPk), dDetDb = 0.5 * dPeakDb + 0.5 * 10 * Math.log10(dSq / (sN - 14000));
  let compWorst = 0;
  for (let t = 0; t < 10; ++t) {
    const p = [Math.round(10 + rnd() * 80), Math.round(10 + rnd() * 90), 0, Math.round(10 + rnd() * 60)];
    const mix = t < 3 ? Math.round(25 + rnd() * 70) : 100;
    const predOut = dPeakDb + (S.compOut(compSheet, p, dDetDb, mix, false) - dDetDb);
    const out = render(eng48, [compNat(p, { mix })], mSin, sN, [], { warm: 4096 });
    let pk = 0; for (let i = 14000; i < sN; ++i) pk = Math.max(pk, Math.abs(out.L[i]));
    compWorst = Math.max(compWorst, Math.abs(20 * Math.log10(pk) - predOut));
  }
  assert.ok(compWorst < 1.0, `Comp compOut worst ${compWorst.toFixed(2)} dB`);
  ok(`fx-shapes arithmetic vs sound (10 random each): Pump ${(pumpWorst * 100).toFixed(2)}%, Comp ${compWorst.toFixed(2)} dB`);
}
