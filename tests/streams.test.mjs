// Long recordings that stay with the page (src/stellate88/StudioStreams.cpp): the engine has a few seconds of one at a time, and
// it sounds as it does when all of it is there, to the last sample.   node tests/streams.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { resolve } from 'node:path';
const base = resolve(process.env.S88_ENGINE_DIR || new URL('../ui', import.meta.url).pathname, 's88engine');
const S88Engine = createRequire(import.meta.url)(base + '.js'), wasmBinary = readFileSync(base + '.wasm');
const RATE = 48000, PART = 65536, SECS = 60, LATE = 12; // (LATE: blocks before the page answers, 32 ms)
const take = new Float32Array(SECS * RATE * 2); let r = 7;
for (let i = 0; i < take.length; ++i) { r = Math.imul(r, 1664525) + 1013904223 | 0; take[i] = 0.3 * Math.sin((i >> 1) * (0.02 + (i & 1) * 0.013)) + r / 2 ** 35; }
/** @param {Float32Array | Int16Array} x @param {number} k */
const part = (x, k) => x.slice(k * PART * 2, (k + 1) * PART * 2);

/** @param {Record<number, Float32Array | Int16Array>} media */
async function engine(media) {
  /** @type {{ (opts: { wasmBinary: Buffer; print(): void; printErr(): void }): Promise<object>; pieces(m: object): { need(): [number, string, number, number][]; put(id: number, b: Uint8Array | undefined): void; done(): void; lacked(): boolean } }} */
  const S88EngineTyped = Object(S88Engine);
  const m = Object(await S88EngineTyped({ wasmBinary, print() {}, printErr() {} }));
  const P = S88EngineTyped.pieces(m);
  /** @type {[number, [number, string, number, number]][]} */
  const due = [];
  m._s88_init(RATE, 128); let clock = 0, sent = 0, late = LATE;
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const put = (id, meta, x) => { const p = m._malloc(Math.max(4, x.length * 4)), j = str(JSON.stringify(meta)); m.HEAPF32.set(x, p >> 2); const got = m._s88_take_put(id, j, p, x.length >> 1); m._free(p); m._free(j); return got; };
  const ask = () => { for (const w of P.need()) due.push([clock + late, w]); };
  const bring = all => { let any = false; while (due.length && (all || due[0][0] <= clock)) { const [, [id, file, k, n]] = due.shift(), x = media[file.slice(5)] && part(media[file.slice(5)], k), b = x && new Uint8Array(x.buffer, 0, n); any = true; P.put(id, b); sent += b ? n : 0; } if (any) { P.done(); ask(); } };
  const call = (cmd, ...a) => { const c = str(cmd), j = str(JSON.stringify(a)); const give = () => JSON.parse(m.UTF8ToString(m._s88_call(c, j))); let q = give(); const lacked = P.lacked(); ask(); if (lacked) { while (due.length) bring(true); q = give(); } m._free(c); m._free(j); return q; };
  return { m, put, call, settle() { while (due.length) bring(true); }, late(n) { late = n; }, sent: () => sent, inUse: () => m._s88_heap(1),
    play(secs) { const n = Math.round(secs * 375), out = new Float32Array(n * 256); for (let i = 0; i < n; ++i, ++clock) { bring(); m._s88_process(128); out.set(m.HEAPF32.subarray(m._s88_out_left() >> 2, (m._s88_out_left() >> 2) + 128), i * 256); out.set(m.HEAPF32.subarray(m._s88_out_right() >> 2, (m._s88_out_right() >> 2) + 128), i * 256 + 128); if (i % 12 === 0) { m._s88_status(0); ask(); } } return out; } };
}
const meta = { name: 'LONG', rate: RATE };
const whole = async (x = take) => { const e = await engine({}); for (let k = 0; k * PART * 2 < x.length; ++k) e.put(1, { ...meta, more: +!!k, open: +((k + 1) * PART * 2 < x.length) }, part(x, k)); return e; };
const away = async (x = take, o = {}) => { const e = await engine({ 1: x }); assert.equal(e.put(1, { ...meta, ...o, away: 1, frames: x.length / 2 }, new Float32Array(0)), 1); return e; };
const songOf = clips => JSON.stringify({ v: 4, name: 'A', bpm: 120, swing: 50, key: 0, scale: 'MINOR', master: 100, seed: 1, mix: { limiter: 0 }, tracks: [{ name: 'VOX', mode: 4, level: 100, pan: 0, patterns: [{ name: 'A', len: 16, notes: [] }], clips: clips.map(c => ({ media: 1, at: 0, lock: 0, ...c })) }], scenes: [{ name: 'A', slots: [0] }], sections: [{ scene: 0, bars: 24, repeat: 1 }] });
const begin = (e, clips, bar = 0) => { e.call('setSong', songOf(clips)); e.call('transport', { mode: 'SONG', rec: false, metro: false }); e.call('locate', { bar }); e.settle(); e.call('play'); }; // (settle: the worklet holds PLAY for them)
const far = (a, b) => a.reduce((w, v, i) => Math.max(w, Math.abs(v - b[i])), 0), loud = x => x.reduce((w, v) => Math.max(w, Math.abs(v)), 0);

test('each way a clip is played sounds the same from a few seconds of it as from all of it', async () => {
  const cases = { plain: {}, 'cut, and looped': { from: 200000, len: 150000, loops: 6, lock: 1, bpm: 120 }, reversed: { rev: 1, len: 1500000 }, 'on tape, faster': { lock: 1, bpm: 97, mode: 'REPITCH' }, beats: { lock: 1, bpm: 100, mode: 'BEATS', hits: Array.from({ length: 200 }, (_, k) => k * 14400) }, tones: { lock: 1, bpm: 110, mode: 'TONES' }, texture: { lock: 1, bpm: 90, mode: 'TEXTURE', grain: 400, flux: 100 }, full: { lock: 1, bpm: 133, mode: 'FULL', pitch: 7 } };
  for (const [name, c] of Object.entries(cases)) {
    const a = await whole(), b = await away(); begin(a, [c]); begin(b, [c]);
    const x = a.play(14), y = b.play(14); assert.ok(loud(x) > 0.02, name + ' sounds'); assert.equal(far(x, y), 0, name);
  }
});
test('sent somewhere else as it plays, the song looping, and two clips of it at once', async () => {
  const a = await whole(), b = await away(), clips = [{ len: 700000 }, { at: 20, from: 1200000 }], out = [];
  for (const e of [a, b]) { begin(e, clips, 7); const l = [e.play(5)]; e.call('locate', { bar: 2 }); l.push(e.play(6)); e.call('stop'); e.play(0.5); e.call('locate', { bar: 20 }); e.settle(); e.call('play'); l.push(e.play(12)); out.push(l); }
  out[0].forEach((x, k) => { assert.ok(loud(x) > 0.02); assert.equal(far(x, out[1][k]), 0, 'part ' + k); });
});
test('what is here at once is a few megabytes, however long it is', async () => {
  const a = await whole(), b = await away(); let most = 0; const none = await engine({}); none.call('setSong', songOf([])); none.play(1);
  begin(b, [{}]); for (let k = 0; k < 40; ++k) { b.play(1); most = Math.max(most, b.inUse()); } begin(a, [{}]); a.play(1);
  const MB = x => +((x - none.inUse()) / 1048576).toFixed(1); console.log(`     a minute of it: ${MB(a.inUse())} MB whole, ${MB(most)} MB at most as it plays`); assert.ok(MB(most) < 5);
});
test('a page that is late: silence, then the take where it should be; a part that is lost: silence, and it plays on', async () => {
  const a = await whole(), b = await away(); begin(a, [{}]); begin(b, [{}]); b.late(375 * 5);
  const x = a.play(20), y = new Float32Array(x.length); y.set(b.play(8)); b.late(LATE); y.set(b.play(12), 8 * 375 * 256); const at = 375 * 256; let same = 0, quiet = 0; // (1e-5: the desk remembers the silence a little while)
  for (let s = 0; s < 20; ++s) { const p = x.subarray(s * at, (s + 1) * at), q = y.subarray(s * at, (s + 1) * at); if (far(p, q) < 1e-5) ++same; else if (loud(q) < loud(p)) ++quiet; }
  assert.ok(same >= 10 && same < 20 && quiet > 0, same + ' seconds of 20'); assert.ok(y.every(Number.isFinite));
  const c = await engine({}); c.put(1, { ...meta, away: 1, frames: take.length / 2 }, new Float32Array(0)); begin(c, [{}]); const z = c.play(3); assert.ok(z.every(Number.isFinite)); assert.ok(loud(z) < 1e-3);
});
test('a command that reads all of it has it first; one kept after it was made is let go', async () => {
  const a = await whole(), b = await away(); assert.equal(b.call('audioHash', 1), a.call('audioHash', 1)); assert.deepEqual(b.call('audioPeaks', 1, 0, 3000000, 64), a.call('audioPeaks', 1, 0, 3000000, 64));
  const cut = b.call('audioEdit', 1, 'CROP', 1000, 200000); assert.ok(cut > 1); assert.equal(b.call('audioHash', cut), (a.call('audioNext', cut), a.call('audioHash', a.call('audioEdit', 1, 'CROP', 1000, 200000))));
  const c = await engine({ 1: take }); for (let k = 0; k * PART * 2 < take.length; ++k) c.put(1, { ...meta, more: +!!k, open: +((k + 1) * PART * 2 < take.length) }, part(take, k));
  begin(c, [{}]); const was = c.inUse(); c.put(1, { ...meta, away: 1, frames: take.length / 2 }, new Float32Array(0)); const d = await whole(); begin(d, [{}]); assert.equal(far(c.play(6), d.play(6)), 0); assert.ok(was - c.inUse() > 15e6, 'let go');
});
test('a clip that is sung differently has all of its take, and so has a tape: the page is told to put it here whole', async () => {
  const x = take.slice(0, 20 * RATE * 2), a = await whole(x), b = await away(x), clip = { sung: { v: 1, notes: [{ a: 48000, b: 96000, was: 60, to: 62 }] } };
  begin(b, [{}]); b.play(4); b.call('stop'); for (const e of [a, b]) { begin(e, [clip]); e.play(0.5); e.settle(); }
  assert.equal(b.call('audioList')[0].away, 1); const plain = await whole(x), out = [plain, a, b].map(e => { e.call('stop'); begin(e, e === plain ? [{}] : [clip]); return e.play(3); });
  assert.ok(far(out[0], out[1]) > 0.05, 'it is sung differently'); assert.ok(far(out[1], out[2]) < 1e-5); // (the two had played different things before)
  // (as the page does it: the engine says what is to be sung, and a worker sings it)
  const d = await away(x); d.call('sungJobs'); d.call('setSong', songOf([clip])); assert.equal(d.call('sungJobs').length, 0, 'not before the take is here'); d.play(0.5); d.settle(); assert.equal(d.call('sungJobs').length, 1);
  const c = await engine({ 1: x }); c.call('setSong', songOf([clip])); assert.equal(c.put(1, { ...meta, away: 1, frames: x.length / 2 }, new Float32Array(0)), -1);
});
test('a 16-bit recording kept in 16 bits is the same to the last sample, streamed or whole, in half the memory', async () => {
  const q = Int16Array.from(take, (v, i) => (i % 40001 ? Math.round(v * 32768) : -32768)), x = Float32Array.from(q, v => v / 32768), MB = [];
  const e = [await whole(x), await engine({}), await away(x), await engine({ 1: q })];
  for (let k = 0; k * PART * 2 < x.length; ++k) e[1].put(1, { ...meta, pack: 1, more: +!!k, open: +((k + 1) * PART * 2 < x.length) }, part(x, k));
  e[3].put(1, { ...meta, pack: 1, away: 1, frames: x.length / 2 }, new Float32Array(0));
  const out = e.map(e => { begin(e, [{ len: 700000 }, { at: 20, from: 1200000 }]); const was = e.play(9); MB.push(e.inUse() / 1048576); return was; });
  assert.ok(loud(out[0]) > 0.02); for (const k of [1, 2, 3]) assert.equal(far(out[0], out[k]), 0, 'the ' + k + 'th');
  console.log('     in use: ' + MB.map(n => n.toFixed(1)).join(', ')); assert.ok(MB[1] < MB[0] - 10 && MB[3] < MB[2] - 0.7, MB.join(' '));
});
test('a streamed part arriving late or resuming after silence ramps over 64 samples with no edge click', async () => {
  const stepTake = new Float32Array(4 * PART * 2).fill(0.5);
  const store = {};
  const e = await engine(store);
  assert.equal(e.put(1, { ...meta, away: 1, frames: stepTake.length / 2 }, new Float32Array(0)), 1);
  // Clip starts at 1.25 s (step 10): part 0 fails at t=0, retries after AGAIN (1 s), and arrives ramped before frame 0 plays.
  begin(e, [{ at: 10 }]);
  e.play(0.9);
  store[1] = stepTake;
  const out = e.play(0.9);
  const left = new Float32Array(out.length / 2);
  for (let b = 0; b * 256 < out.length; ++b) left.set(out.subarray(b * 256, b * 256 + 128), b * 128);
  let firstLoud = -1, maxJump = 0;
  for (let i = 1; i < left.length; ++i) {
    if (firstLoud < 0 && Math.abs(left[i]) > 1e-4) firstLoud = i;
    if (firstLoud >= 0 && i <= firstLoud + 80) maxJump = Math.max(maxJump, Math.abs(left[i] - left[i - 1]));
  }
  assert.ok(firstLoud >= 0, 'streamed audio resumed');
  assert.ok(maxJump < 0.05, '64-sample ramp prevents edge click, maxJump=' + maxJump);
});
