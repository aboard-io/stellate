// S88_ENGINE_DIR=build for a local WebAssembly build.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
const base = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine');
const factory = createRequire(import.meta.url)(base + '.js');
const wasmBinary = readFileSync(base + '.wasm');
const sr = 48000;
async function engine() {
  const m = await factory({ wasmBinary });
  m._s88_init(sr, 128);
  const str = s => {
    const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n);
    m.stringToUTF8(s, p, n);
    return p;
  };
  const call = (cmd, ...args) => {
    const a = str(cmd), b = str(JSON.stringify(args));
    const result = m.UTF8ToString(m._s88_call(a, b));
    m._free(a);
    m._free(b);
    return JSON.parse(result);
  };
  const x = Float32Array.from({ length: sr }, (_, i) => .25 * Math.sin(2 * Math.PI * 220 * i / sr));
  const media = call('audioImportPcm', Buffer.from(x.buffer).toString('base64'), sr, 1, 'voice');
  assert.equal(media, 1);
  return { call, m, str, media };
}
const song = notes => ({ v: 2, tracks: [{ mode: 4, clips: [{ media: 1, sung: { v: 1, notes } }] }] });
const note = { a: 1200, b: 45000, was: 57 };

test('a live edit keeps the previous take until the worker returns its parts', async () => {
  const { call, m, str } = await engine();
  const worker = await engine();
  assert.deepEqual(call('sungJobs'), []);
  assert.equal(call('setSong', song([{ ...note, to: 60 }])), true);
  assert.deepEqual(call('sungState', {}), { ready: false, making: [1] });
  const [job] = call('sungJobs');
  assert.deepEqual(job.parts, [0]);
  const request = worker.str(JSON.stringify(job));
  assert.equal(worker.m._s88_sung_build(1, request), 1);
  worker.m._free(request);
  const data = worker.m._s88_take_part(-1, 0) >> 2;
  const meta = str(JSON.stringify({ ticket: job.ticket, part: 0 }));
  const p = m._malloc(sr * 8);
  m.HEAPF32.set(worker.m.HEAPF32.slice(data, data + sr * 2), p >> 2);
  assert.equal(m._s88_take_put(1, meta, p, sr), 1);
  m._free(meta);
  m._free(p);
  assert.deepEqual(call('sungJobs'), []);
  assert.deepEqual(call('sungState', {}), { ready: true, making: [] });
  assert.equal(call('budget').takes.used, 2 * sr * 8);
  call('setSong', song([note]));
  assert.equal(call('budget').takes.used, sr * 8);
});

test('sungFind measures take frames once and slices the cached curve', async () => {
  const { call, media } = await engine();
  assert.ok(call('sungFind', { media: 99 }).error);
  const progress = [];
  globalThis.s88SungProgress = p => progress.push(p);
  try {
    const r = call('sungFind', { media, from: 0, len: 0 });
    assert.ok(r.ok && r.sure > .95 && r.chords < .1);
    assert.equal(r.notes.length, 1);
    assert.ok(Math.abs(r.notes[0].was - 57) < .03);
    assert.equal(r.curve.hop, 240);
    assert.equal(r.curve.semis.length, r.curve.loud.length);
    assert.ok(progress.length > 10 && progress.at(-1) === 100);
    progress.length = 0;
    const part = call('sungFind', { media, from: 4800, len: 24000 });
    assert.deepEqual(part.curve.semis, r.curve.semis.slice(20, 120));
    assert.deepEqual(progress, [100]);
    assert.equal(part.notes[0].a, 4800);
    assert.equal(part.notes[0].b, 28800);
  } finally { delete globalThis.s88SungProgress; }
});

test('offline publication is complete and leaves the source intact', async () => {
  const { call, media } = await engine();
  const hash = call('audioHash', media);
  const changed = song([{ ...note, to: 59, vib: 1e6, drift: -10, throat: 2, start: 400 }, null]);
  assert.equal(call('setSong', changed), true);
  assert.deepEqual(call('sungState', {}), { ready: true, making: [] });
  assert.equal(call('budget').takes.used, 2 * sr * 8);
  assert.equal(call('audioHash', media), hash);
  assert.equal(call('setSong', song([null, {}, { a: 'x', b: 10 }, note])), true);
  assert.equal(call('budget').takes.used, sr * 8);
});

test('played and sung notes in the sample bank', async () => {
  const { call } = await engine();
  const samples = JSON.parse(readFileSync('ui/samples.json'));
  const bank = readFileSync('ui/samples.wav');
  const start = bank.indexOf('data') + 8;
  for (const s of samples.filter(x => ['VIOLIN', 'CELLO', 'FLUTE', 'VOICE OOH'].includes(x.name))) {
    const x = Float32Array.from({ length: s.len }, (_, i) => bank.readInt16LE(start + 2 * (s.offset + i)) / 32768);
    const media = call('audioImportPcm', Buffer.from(x.buffer).toString('base64'), s.rate, 1, s.name);
    const r = call('sungFind', { media });
    const voiced = r.curve.semis.filter(x => x != null).sort((a, b) => a - b);
    const middle = voiced[voiced.length >> 1];
    console.log(s.name, s.root, middle?.toFixed(2), r.chords.toFixed(2));
    // The top violin sample (B6) lies above the ear's 1600 Hz ceiling.
    if (s.root <= 91) assert.ok(Math.abs(middle - s.root) < .3, s.name + ' ' + s.root);
  }
});

test('the first offline render already plays the new pitch', async () => {
  const { call, m } = await engine();
  const s = song([{ ...note, to: 60 }]);
  Object.assign(s, { v: 4, bpm: 120, master: 80,
    scenes: [{ id: 'a', pats: [0] }], sections: [{ scene: 'a', bars: 2 }] });
  Object.assign(s.tracks[0], { level: 100, patterns: [{ len: 16, notes: [] }] });
  s.tracks[0].clips[0].lock = 0;
  assert.equal(call('setSong', s), true);
  call('transport', { mode: 'SONG' });
  m._s88_process(128);
  call('play');
  const audio = new Float32Array(300 * 128);
  for (let i = 0; i < audio.length; i += 128) {
    m._s88_process(128);
    const p = m._s88_out_left() >> 2;
    audio.set(m.HEAPF32.subarray(p, p + 128), i);
  }
  const level = hz => {
    let a = 0, b = 0;
    for (let i = 8000; i < audio.length; ++i) {
      const w = 2 * Math.PI * i * hz / sr;
      a += audio[i] * Math.cos(w);
      b += audio[i] * Math.sin(w);
    }
    return Math.hypot(a, b);
  };
  assert.ok(level(261.626) > 20 * level(220));
});
