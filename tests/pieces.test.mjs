// Pieces of the big files (src/stellate88/Pieces.h): the engine has the banks' lists, says what its song reads of them, and lets go
// of what no song does.   node tests/pieces.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const ui = f => new URL('../ui/' + f, import.meta.url);
const S88Engine = createRequire(import.meta.url)('../ui/s88engine.js'), wasmBinary = readFileSync(ui('s88engine.wasm'));
const files = {}, lists = {};
for (const n of ['samples', 'tables']) {
  const wav = readFileSync(ui(n + '.wav')), d = S88Engine.wavData(wav);
  files[n] = wav.subarray(d.at, d.at + d.bytes); lists[n] = readFileSync(ui(n + '.json'), 'utf8');
}
const read = (file, at, n) => file.startsWith('cards/') ? readFileSync(ui(file)) : files[file].subarray(at, at + n);
const groups = [...new Map(JSON.parse(lists.samples).map(s => [s.group || s.name, s])).keys()];
const cubes = JSON.parse(lists.tables).filter(t => t.card).map(t => t.name);

async function engine(whole = false) {
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} }), P = S88Engine.pieces(m);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const raw = (cmd, ...a) => { const c = str(cmd), j = str(JSON.stringify(a)), r = m.UTF8ToString(m._s88_call(c, j)); m._free(c); m._free(j); return JSON.parse(r); };
  m._s88_init(48000, 128);
  if (!whole) { P.list('library', lists.samples, files.samples.length); P.list('tables', lists.tables, files.tables.length); }
  else for (const [n, f] of [['samples', m._s88_load_library], ['tables', m._s88_load_tables]]) { const b = readFileSync(ui(n + '.wav')), j = str(lists[n]), p = m._malloc(b.length); m.HEAPU8.set(b, p); f(j, p, b.length); m._free(p); m._free(j); }
  const play = blocks => { const out = new Float32Array(blocks * 128); for (let i = 0; i < blocks; ++i) { m._s88_process(128); const l = m._s88_out_left() >> 2; out.set(m.HEAPF32.subarray(l, l + 128), i * 128); if (i % 12 === 0) m._s88_status(0); } return out; };
  return { m, P, raw, call: (...a) => P.run(read, () => raw(...a)), play, inUse: () => m._s88_heap(1) };
}
const river = JSON.parse(readFileSync(ui('songs/river.json'), 'utf8'));
/** one track that plays one key on each beat, with OP as its only sound */
const song = op => {
  const s = JSON.parse(JSON.stringify(river)), tr = s.tracks.find(t => t.mode !== 1 && t.patch && t.patterns?.length);
  s.tracks.forEach(t => { if (t !== tr) t.mute = 1; });
  tr.patch.ops.forEach((o, k) => { if (k) o.level = 0; }); Object.assign(tr.patch.ops[0], { level: 80 }, op);
  return s;
};
const loud = x => Math.max(...x.map(Math.abs));
const strike = (e, s) => { const t = s.tracks.findIndex(q => !q.mute); e.raw('noteOn', t, 60, 100); const x = e.play(60); e.raw('noteOff', t, 60); e.play(200); return x; };

test('a sound is silent until its pieces come, then the same to the last sample', async () => {
  for (const op of [{ type: 'SAMPLE', sample: groups[0] }, { type: 'TABLE', table: cubes[0] }]) {
    const s = song(op), a = await engine(), b = await engine(true);
    assert.equal(a.raw('setSong', JSON.stringify(s)), true); b.raw('setSong', JSON.stringify(s));
    assert.ok(strike(a, s).every(Number.isFinite));
    const list = a.P.need(); assert.ok(list.length, 'it says what it lacks'); assert.deepEqual(a.P.need(), [], 'once');
    const c = await engine(); c.call('setSong', JSON.stringify(s));
    const x = strike(c, s), y = strike(b, s); assert.ok(loud(y) > 0.001, JSON.stringify(op)); assert.deepEqual(x, y);
    for (const [id, f, at, n] of list) a.P.put(id, read(f, at, n)); assert.ok(a.P.done()); a.play(20);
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
    for (const [id, f, a, n] of e.P.need()) { e.P.put(id, read(f, a, n)); sent += n; } e.P.done();
    assert.ok(e.play(30).every(Number.isFinite)); at.push(e.inUse());
  }
  assert.ok(sent > 8 << 20, 'more went through it than it may keep: ' + sent);
  assert.ok(Math.max(...at.slice(20)) - Math.max(...at.slice(0, 20)) < 6 << 20, at.map(x => (x / 1048576).toFixed(1)).join(' '));
});
test('a command that reads a recording asks for it first', async () => {
  const e = await engine(), i = 5;
  const r = e.raw('getSample', i); assert.equal(r, null); assert.ok(e.P.lacked()); e.P.feed(read);
  assert.equal(e.raw('getSample', i).pcm.length > 100, true); assert.equal(e.P.lacked(), false);
});
test('a singer\'s net comes with a song that has her, sings, and goes when none does', async () => {
  const e = await engine(), before = e.inUse(), hers = song({ type: 'VOICE', engine: 6, voiceType: 2, choir: 1 }), none = JSON.stringify(song({ type: 'OSC' }));
  e.raw('setSong', JSON.stringify(hers)); assert.deepEqual(e.P.need().map(x => x[1]).filter(f => /singer/.test(f)), ['cards/singer.bin']);
  const f = await engine(); f.call('setSong', JSON.stringify(hers)); assert.equal(f.raw('singer').card, true); assert.ok(loud(strike(f, hers)) > 0.001);
  f.raw('noteOn', hers.tracks.findIndex(q => !q.mute), 60, 100); f.play(40); // (she is singing when the song goes)
  f.call('setSong', none); assert.ok(f.play(400).every(Number.isFinite)); assert.equal(f.raw('singer').card, false);
  assert.ok(before > 0);
});
test('in the worklet: PLAY waits for its sounds, a hand does not, and nothing waits for ever', async () => {
  const { worklet } = await import('./worklet-scope.mjs');
  const w = await worklet({ engine: await S88Engine({ wasmBinary, print() {}, printErr() {} }), pieces: S88Engine.pieces });
  await w.ask({ type: 'library', json: lists.samples, bytes: files.samples.length }); await w.ask({ type: 'tables', json: lists.tables, bytes: files.tables.length });
  const playing = () => { w.turn(30); return JSON.parse(w.said.findLast(d => d.type === 'status').json).transport.playing; }, wants = () => w.said.filter(d => d.type === 'need').at(-1).list;
  const bring = list => w.tell({ type: 'pieces', list: list.map(([id, f, at, n]) => [id, Uint8Array.from(read(f, at, n)).buffer]) });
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
