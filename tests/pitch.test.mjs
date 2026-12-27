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

test('trimmed, looped, reversed and warped clips play the fixed take', async () => {
  const worker = await engine(), { call, m } = await engine();
  const notes = [{ ...note, b: 20000, to: 60 }, { a: 24000, b: 45000, was: 57, to: 55, gain: 6 }];
  const other = [{ ...note, b: 20000, to: 62 }];
  // The same corrections as ordinary recordings, media 2 and 3.
  const plain = list => {
    worker.call('setSong', song(list));
    const job = worker.str(JSON.stringify(worker.call('sungJobs')[0]));
    assert.equal(worker.m._s88_sung_build(1, job), 1);
    const at = worker.m._s88_take_part(-1, 0) >> 2;
    const data = worker.m.HEAPF32.slice(at, at + sr * 2);
    return call('audioImportPcm', Buffer.from(data.buffer).toString('base64'), sr, 2, 'fixed');
  };
  worker.call('sungJobs'); // from here on it leaves the making to others
  const [first, second] = [plain(notes), plain(other)];
  const render = clips => {
    const s = { v: 4, bpm: 120, master: 80, scenes: [{ id: 'a', pats: [0] }], sections: [{ scene: 'a', bars: 2 }],
      tracks: [{ mode: 4, level: 100, patterns: [{ len: 16, notes: [] }], clips }] };
    assert.equal(call('setSong', s), true);
    call('stop');
    call('transport', { mode: 'SONG' });
    call('play');
    const out = new Float32Array(sr * 2);
    for (let i = 0; i + 128 <= out.length; i += 128) {
      m._s88_process(128);
      const p = m._s88_out_left() >> 2;
      out.set(m.HEAPF32.subarray(p, p + 128), i);
    }
    return out;
  };
  const same = (a, b, name) => {
    let worst = 0, level = 0;
    for (let i = 0; i < a.length; ++i) {
      worst = Math.max(worst, Math.abs(a[i] - b[i]));
      level = Math.max(level, Math.abs(b[i]));
    }
    assert.ok(level > .01, name + ' sounds');
    assert.ok(worst < 1e-6, name + ' differs by ' + worst);
  };
  const base = { lock: 0, at: 0 };
  const kinds = {
    whole: {}, trimmed: { from: 7001, len: 25000 }, looped: { from: 3000, len: 9000, loops: 4 },
    reversed: { rev: 1 }, slower: { lock: 1, bpm: 150 },
    faded: { fadeIn: 5000, fadeOut: 9000, gain: -3 },
  };
  for (const [name, clip] of Object.entries(kinds)) {
    render([{ ...base, ...clip, media: first }]);
    const want = render([{ ...base, ...clip, media: first }]);
    render([{ ...base, ...clip, media: 1, sung: { v: 1, notes } }]);
    same(render([{ ...base, ...clip, media: 1, sung: { v: 1, notes } }]), want, name);
  }
  const at = { ...base, at: 32 };
  const pair = [{ ...base, media: 1, sung: { v: 1, notes } }, { ...at, media: 1, sung: { v: 1, notes: other } }];
  render([{ ...base, media: first }, { ...at, media: second }]);
  const want = render([{ ...base, media: first }, { ...at, media: second }]);
  render(pair);
  same(render(pair), want, 'two clips on one take');
  // Saved and opened, the song still has both.
  const saved = JSON.parse(call('getSong'));
  assert.deepEqual(saved.tracks[0].clips.map(c => c.sung.notes.length), [2, 1]);
  assert.equal(call('budget').takes.used, 5 * sr * 8);
  render([{ ...base, media: 1 }]);
  assert.equal(call('budget').takes.used, 3 * sr * 8);
});

test('fixed notes stay on their sound when the take is cut or turned round', async () => {
  const require = createRequire(import.meta.url), H = require('./headless.js').boot();
  await H.ready;
  const { S88App: A, S88C: C, S88Spl: Spl } = window, clip = () => H.M.song.tracks[0].clips[0];
  const top = 'use "studios"\ntrack.select track=0\ntrack.mode mode=3\naudio.sample group="GONG"\n';
  const edit = async (op, from, to) => {
    await C.exec('song.init', {}, { confirmed: true });
    const r = await Spl.run(top, A.splHost);
    assert.ok(r.ok, r.error);
    const size = H.M.takes.find(t => t.id === clip().media).frames;
    H.write(s => { s.tracks[0].clips[0].sung = { v: 1, notes: [
      { a: 1000, b: 9000, was: 57, to: 58 }, { a: 20000, b: 30000, was: 57, to: 60, start: 21000, end: 31000 },
    ] }; });
    await C.exec('audio.select', { from, to: to || size });
    await C.exec('audio.edit', { op });
    return { size, notes: clip().sung.notes.map(n => [n.a, n.b, n.to, n.start, n.end]) };
  };
  const none = undefined;
  assert.deepEqual((await edit('CUT', 10000, 15000)).notes, [[1000, 9000, 58, none, none], [15000, 25000, 60, 16000, 26000]]);
  assert.deepEqual((await edit('CROP', 15000, 40000)).notes, [[5000, 15000, 60, 6000, 16000]]);
  const { size, notes } = await edit('REVERSE', 0);
  assert.deepEqual(notes, [[size - 30000, size - 20000, 60, size - 31000, size - 21000], [size - 9000, size - 1000, 58, none, none]]);
});
