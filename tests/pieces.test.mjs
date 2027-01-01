// Pieces of the big files (src/stellate88/Pieces.h): the engine has the banks' lists, says what its song reads of them, and lets go
// of what no song does.   node tests/pieces.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const ui = f => new URL('../ui/' + f, import.meta.url);
const dir = resolve(process.env.S88_ENGINE_DIR || process.env.ENGINE || 'ui');
const S88Engine = createRequire(import.meta.url)(resolve(dir, 's88engine.js')), wasmBinary = readFileSync(resolve(dir, 's88engine.wasm'));
const files = {}, lists = {};
for (const n of ['samples', 'tables']) {
  const wav = readFileSync(ui(n + '.wav')), d = S88Engine.wavData(wav);
  files[n] = wav.subarray(d.at, d.at + d.bytes); lists[n] = readFileSync(ui(n + '.json'), 'utf8');
}
const readAll = (file, at, n) => file.startsWith('cards/') ? readFileSync(ui(file)) : files[file].subarray(at, at + n);
const groups = [...new Map(JSON.parse(lists.samples).map(s => [s.group || s.name, s])).keys()];
const cubes = JSON.parse(lists.tables).filter(t => t.card).map(t => t.name);

async function engine(few = null, whole = false) { // (few: { n: 'samples' or 'tables', json, wav }, a file with little in it; whole: put in all at once)
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} }), P = S88Engine.pieces(m);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const raw = (cmd, ...a) => { const c = str(cmd), j = str(JSON.stringify(a)), r = m.UTF8ToString(m._s88_call(c, j)); m._free(c); m._free(j); return JSON.parse(r); };
  m._s88_init(48000, 128);
  const read = few ? (f, at, n) => few.wav.subarray(44 + at, 44 + at + n) : readAll;
  if (few && !whole) P.list(few.n === 'samples' ? 'library' : 'tables', few.json, few.wav.length - 44);
  else if (!few) { P.list('library', lists.samples, files.samples.length); P.list('tables', lists.tables, files.tables.length); }
  else { const j = str(few.json), b = few.wav, p = m._malloc(b.length); m.HEAPU8.set(b, p); assert.equal((few.n === 'samples' ? m._s88_load_library : m._s88_load_tables)(j, p, b.length), 1); m._free(p); m._free(j); }
  const play = blocks => { const out = new Float32Array(blocks * 128); for (let i = 0; i < blocks; ++i) { m._s88_process(128); const l = m._s88_out_left() >> 2; out.set(m.HEAPF32.subarray(l, l + 128), i * 128); if (i % 12 === 0) m._s88_status(0); } return out; };
  return { m, P, raw, call: (...a) => P.run(read, () => raw(...a)), play, inUse: () => m._s88_heap(1) };
}
/** the file N with only what IS says of its list in it (the whole of it is more than the engine has room for) */
const only = (n, is) => {
  const list = JSON.parse(lists[n]).filter(is), parts = []; let at = 0;
  for (const x of list) { const size = n === 'samples' ? x.len : (x.pts || 256) * x.frames; const unit = n === 'samples' ? 1 : 256; parts.push(files[n].subarray(x.offset * unit * 2, (x.offset * unit + size) * 2)); x.offset = at / unit; at += size; } // (a table's place: in frames of 256)
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + at * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(96000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(at * 2, 40);
  return { n, json: JSON.stringify(list), wav: Buffer.concat([h, ...parts]) };
};
/** one track that plays OP and nothing else, by its keys */
const song = op => ({ v: 5, name: 'ONE', bpm: 120, machine: { dac: 'CLEAN' }, tracks: [{ name: 'KEYS', mode: 0, level: 100, patch: { algo: 11, filter: 0, level: 100, ops: [{ level: 100, vel: 0, env: { a: 0, d: 400, s: 90, r: 100 }, ...op }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }] } }] });
const loud = x => Math.max(...x.map(Math.abs));
const strike = (e, s) => { const t = s.tracks.findIndex(q => !q.mute); e.raw('noteOn', t, 60, 100); const x = e.play(60); e.raw('noteOff', t, 60); e.play(200); return x; };

test('a sound is silent until its pieces come, then the same to the last sample', async () => {
  for (const op of [{ type: 'SAMPLE', sample: groups[0] }, { type: 'TABLE', table: cubes[0] }]) {
    const s = song(op), a = await engine(), few = op.sample ? only('samples', x => (x.group || x.name) === op.sample) : only('tables', x => x.name === op.table), b = await engine(few, true);
    assert.equal(a.raw('setSong', JSON.stringify(s)), true); b.raw('setSong', JSON.stringify(s));
    assert.ok(strike(a, s).every(Number.isFinite));
    const list = a.P.need(); assert.ok(list.length, 'it says what it lacks'); assert.deepEqual(a.P.need(), [], 'once');
    const c = await engine(few); c.call('setSong', JSON.stringify(s));
    const x = strike(c, s), y = strike(b, s); assert.ok(loud(y) > 0.001, JSON.stringify(op)); assert.deepEqual(x, y);
    for (const [id, f, at, n] of list) a.P.put(id, readAll(f, at, n)); assert.ok(a.P.done()); a.play(20);
    assert.ok(loud(strike(a, s)) > 0.001);
  }
});
test('a piece that cannot come is asked for again with the next song', async () => {
  const e = await engine(), s = JSON.stringify(song({ type: 'SAMPLE', sample: groups[0] })); e.raw('setSong', s);
  const list = e.P.need(); for (const [id] of list) assert.equal(e.P.put(id, null), false);
  assert.equal(e.P.done(), false); assert.deepEqual(e.P.need(), []);
  e.raw('setSong', s); assert.equal(e.P.need().length, list.length);
});
test('a sound changed while playing, and undone, and forty more: the heap does not climb', async () => {
  const e = await engine(), first = song({ type: 'SAMPLE', sample: groups[0] });
  e.call('setSong', JSON.stringify(first)); e.call('play'); e.play(40);
  e.call('setSong', JSON.stringify(song({ type: 'SAMPLE', sample: groups[1] }))); e.play(40);
  e.raw('setSong', JSON.stringify(first)); assert.deepEqual(e.P.need(), [], 'an undo finds the sound before still here'); e.play(40);
  const at = []; let sent = 0;
  for (let k = 0; k < 40; ++k) {
    const op = k & 1 ? { type: 'TABLE', table: cubes[k % cubes.length] } : { type: 'SAMPLE', sample: groups[(k * 7) % groups.length] };
    e.raw('setSong', JSON.stringify(song(op)));
    for (const [id, f, a, n] of e.P.need()) { e.P.put(id, readAll(f, a, n)); sent += n; } e.P.done();
    assert.ok(e.play(30).every(Number.isFinite)); at.push(e.inUse());
  }
  assert.ok(sent > 8 << 20, 'more went through it than it may keep: ' + sent);
  assert.ok(Math.max(...at.slice(20)) - Math.max(...at.slice(0, 20)) < 6 << 20, at.map(x => (x / 1048576).toFixed(1)).join(' '));
});
test('a command that reads a recording asks for it first', async () => {
  const e = await engine(), i = 5;
  const r = e.raw('getSample', i); assert.equal(r, null); assert.ok(e.P.lacked()); e.P.feed(readAll);
  assert.equal(e.raw('getSample', i).pcm.length > 100, true); assert.equal(e.P.lacked(), false);
});
test('a singer\'s net comes with a song that has her, sings, and goes when none does', async () => {
  const e = await engine(), before = e.inUse(), hers = song({ type: 'VOICE', engine: 6, voiceType: 2, choir: 1 }), none = JSON.stringify(song({ type: 'OSC' }));
  e.raw('setSong', JSON.stringify(hers)); assert.deepEqual(e.P.need().map(x => x[1]).filter(f => /singer/.test(f)), ['cards/singer-soprano.bin']);
  const f = await engine(); f.call('setSong', JSON.stringify(hers)); assert.equal(f.raw('singer').cards.includes(0), true); assert.ok(loud(strike(f, hers)) > 0.001);
  f.raw('noteOn', hers.tracks.findIndex(q => !q.mute), 60, 100); f.play(40); // (she is singing when the song goes)
  f.call('setSong', none); assert.ok(f.play(400).every(Number.isFinite)); assert.equal(f.raw('singer').cards.includes(0), false);
  assert.ok(before > 0);
});
test('singer numbers follow the patch through a change of song, including a mixed group', async () => {
  const e = await engine();
  for (const [id, name] of ['soprano', 'mezzo-soprano', 'contralto', 'tenor', 'baritone', 'bass'].entries()) {
    const s = song({ type: 'VOICE', engine: 6, singer: id, choir: 1 });
    e.raw('setSong', JSON.stringify(s));
    const list = e.P.need().filter(x => x[1].includes('singer-'));
    assert.deepEqual(list.map(x => x[1]), ['cards/singer-' + name + '.bin']);
    for (const [piece, file] of list) e.P.put(piece, readFileSync(ui(file)));
    assert.ok(e.P.done());
    e.play(80);
    const status = e.raw('singer');
    assert.deepEqual(status.cards, [id]);
    assert.deepEqual(status.singers, [[id]]);
    assert.ok(loud(strike(e, s)) > .001);
  }
  const s = song({ type: 'VOICE', engine: 6, singer: 3, choir: 4, members: [{ voice: 1 }, { voice: 1 }, { voice: 3 }, { voice: 3 }] });
  e.call('setSong', JSON.stringify(s));
  e.play(80);
  assert.deepEqual(e.raw('singer').cards, [1, 3]);
  assert.deepEqual(e.raw('singer').singers, [[1, 3]]);
});
test('a singer card in the wrong slot is refused, and the right one is taken after', async () => {
  const e = await engine(), s = song({ type: 'VOICE', engine: 6, singer: 2 });
  e.raw('setSong', JSON.stringify(s));
  const [[id, file]] = e.P.need();
  assert.equal(file, 'cards/singer-contralto.bin');
  e.P.put(id, readFileSync(ui('cards/singer-tenor.bin')));
  e.P.done();
  assert.deepEqual(e.raw('singer').cards, []);
  assert.deepEqual(e.raw('singer').singers, [[2]]);
  assert.ok(e.P.list('card', '{}', readFileSync(ui(file)).length, 'singer-contralto'));
  e.P.feed(readAll);
  assert.deepEqual(e.raw('singer').cards, [2], 'retry loads the requested slot');
});
test('six singer cards can sound together and are released with the song', async () => {
  const e = await engine(), s = song({ type: 'OFF' });
  const ids = [0, 1, 2, 3, 4, 5];
  s.tracks = ids.map(singer => song({ type: 'VOICE', engine: 6, singer, choir: 1 }).tracks[0]);
  e.call('setSong', JSON.stringify(s));
  assert.deepEqual(e.raw('singer').cards, ids);
  assert.deepEqual(e.raw('singer').singers, ids.map(k => [k]));
  ids.forEach(t => e.raw('noteOn', t, 67 - 4 * t, 60));
  const music = e.play(140);
  assert.ok(music.every(Number.isFinite) && loud(music) > .001);
  e.call('setSong', JSON.stringify(song({ type: 'OFF' })));
  e.play(400);
  assert.deepEqual(e.raw('singer').cards, []);
});
test('in the worklet: PLAY waits for its sounds, a hand does not, and nothing waits for ever', async () => {
  const { worklet } = await import('./worklet-scope.mjs');
  const w = await worklet({ engine: await S88Engine({ wasmBinary, print() {}, printErr() {} }), pieces: S88Engine.pieces });
  await w.ask({ type: 'library', json: lists.samples, bytes: files.samples.length }); await w.ask({ type: 'tables', json: lists.tables, bytes: files.tables.length });
  const playing = () => { w.turn(30); return JSON.parse(w.said.findLast(d => d.type === 'status').json).transport.playing; }, wants = () => w.said.filter(d => d.type === 'need').at(-1).list;
  const bring = list => w.tell({ type: 'pieces', list: list.map(([id, f, at, n]) => [id, Uint8Array.from(readAll(f, at, n)).buffer]) });
  const set = k => w.ask({ type: 'call', cmd: 'setSong', args: [JSON.stringify(song({ type: 'SAMPLE', sample: groups[k] }))] });
  await set(0); const said = [];
  const play = w.ask({ type: 'call', cmd: 'play', args: [] }).then(() => said.push('play')), stop = w.ask({ type: 'call', cmd: 'stop', args: [] }).then(() => said.push('stop'));
  await w.ask({ type: 'call', cmd: 'liveNoteOn', args: [0, 60, 100] }); assert.deepEqual(said, []); assert.equal(playing(), false);
  bring(wants()); await play; await stop; assert.deepEqual(said, ['play', 'stop'], 'in order'); assert.equal(playing(), false);
  await w.ask({ type: 'call', cmd: 'play', args: [] }); assert.equal(playing(), true, 'at once, its sounds being in');
  await set(5); assert.equal(playing(), true); await w.ask({ type: 'call', cmd: 'stop', args: [] }); assert.equal(playing(), false, 'STOP waits for nothing');
  void w.ask({ type: 'call', cmd: 'play', args: [] }); assert.equal(playing(), false); w.turn(48000 * 2.2 / 128); assert.equal(playing(), true, 'nobody brought them');
  // a command that reads a sound is answered once it has it
  const k = JSON.parse(lists.samples).findIndex(s => (s.group || s.name) === groups[9]); let got = null;
  const chop = w.ask({ type: 'call', cmd: 'getSample', args: [k] }).then(r => { got = r; }); await new Promise(r => setTimeout(r, 5)); assert.equal(got, null);
  bring(wants()); await chop; assert.ok(got.pcm || got.data || got.b64 || JSON.stringify(got).length > 1000);
});
// Voices keep copies of the patches they play, and those kept whole racks of songs that were gone: seven megabytes each
test('rack after rack, each moved by an LFO: what the last ones had is given back', async () => {
  const e = await engine(), at = [];
  for (const wave of [0, 1, 2, 3, 4, 5, 6, 8, 0, 3, 5, 8]) {
    const s = song({ type: 'NET', wave, level: 100 }), t = s.tracks.findIndex(q => !q.mute);
    s.tracks[t].patch.mod = [{ src: 'LFO 1', dst: 'OP A LEVEL', amt: 40 }, { src: 'LFO 1', dst: 'GLIDE', amt: 20 }];
    e.call('setSong', JSON.stringify(s)); for (const n of [48, 55, 60, 64]) e.raw('noteOn', t, n, 100);
    const heard = loud(e.play(200)); assert.ok(heard > 0.0001, 'rack ' + wave + ' is heard: ' + heard);
    for (const n of [48, 55, 60, 64]) e.raw('noteOff', t, n); e.play(100); at.push(e.inUse() / 1048576);
  }
  e.call('setSong', JSON.stringify(song({ type: 'OSC' }))); e.play(1500); at.push(e.inUse() / 1048576);
  assert.ok(Math.max(...at) < at[0] + 12 && at.at(-1) < at[0], at.map(x => x.toFixed(1)).join(' '));
});
test('a song of one track, then one of 32 with an LFO on each, then one: each as a new engine plays it, and the memory comes back', async () => {
  const one = song({ type: 'OSC' }), t0 = one.tracks.findIndex(q => !q.mute), many = { ...one, tracks: Array.from({ length: 32 }, (_, i) => { const t = JSON.parse(JSON.stringify(one.tracks[t0])); t.name = 'T' + i; t.patch.mod = [{ src: 1, dst: 'PAN', amt: 60 }, { src: 1, dst: 'LEVEL', amt: -40 }]; return t; }) };
  const a = await engine(), used = [], play = (e, s) => { e.call('setSong', JSON.stringify(s)); const n = s.tracks.length; for (let t = n - 1; t >= 0; t -= 5) e.raw('noteOn', t, 50 + t % 24, 100); const x = e.play(150); for (let t = n - 1; t >= 0; t -= 5) e.raw('noteOff', t, 50 + t % 24); e.play(1200); return x; };
  const only = { ...one, tracks: [one.tracks[t0]] };
  play(a, only); used.push(a.inUse()); const x = play(a, many); used.push(a.inUse()); play(a, only); used.push(a.inUse());
  const b = await engine(); play(b, only); const y = play(b, many); assert.ok(loud(x) > 0.01); assert.deepEqual(x, y);
  assert.ok(used[1] - used[0] > 1.5e6 && Math.abs(used[2] - used[0]) < 2e6, used.map(v => (v / 1048576).toFixed(1)).join(' '));
});
