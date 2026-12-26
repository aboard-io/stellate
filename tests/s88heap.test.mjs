// The engine's memory: every shipped song opened and played in turn in one engine, its sounds given by the piece, as in a
// page left open. Its heap stays under LIMIT, what a song made goes with it, and none goes without anything. Then more than there
// is room for (src/stellate88/Heap.h): it is refused in words, and what plays goes on.
// S88_ENGINE=a folder: the engine built there (S88_ENGINE_DIR of wasm/build.sh), else the page's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

/** MB, its own data and stack in it */
const LIMIT = 64;
const ui = path.resolve(import.meta.dirname, '../ui'), dir = path.resolve(process.env.S88_ENGINE || ui);
const names = fs.readdirSync(path.join(ui, 'songs')).filter(f => f.endsWith('.json') && f !== 'index.json');

/** an engine with the lists of the banks, its sounds given by the piece @param {import('node:test').TestContext} t */
async function open(t) {
  const E = createRequire(import.meta.url)(path.join(dir, 's88engine.js')), m = await E({ wasmBinary: fs.readFileSync(path.join(dir, 's88engine.wasm')), print() {}, printErr() {} });
  if (!m._s88_heap || !E.pieces) return t.skip('this engine is older than s88_heap');
  const P = E.pieces(m), files = {};
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); if (!p) throw new Error('no memory'); m.stringToUTF8(s, p, n); return p; };
  const raw = (c, ...x) => { const a = str(c), b = str(JSON.stringify(x)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
  const read = (f, at, n) => files[f] ? files[f].subarray(at, at + n) : fs.existsSync(path.join(ui, f)) ? fs.readFileSync(path.join(ui, f)) : null;
  m._s88_init(48000, 128);
  for (const [kind, name] of [['library', 'samples'], ['tables', 'tables']]) {
    const wav = fs.readFileSync(path.join(ui, name + '.wav')), { at, bytes } = E.wavData(wav);
    files[name] = wav.subarray(at, at + bytes); P.list(kind, fs.readFileSync(path.join(ui, name + '.json'), 'utf8'), bytes);
  }
  return { m, call: (c, ...x) => P.run(read, () => raw(c, ...x)), feed: () => P.feed(read) };
}

test('every song in turn, and again, inside the limit', async t => {
  const e = await open(t); if (!e) return;
  const { m, call } = e;
  const used = () => m._s88_heap(1) / 1048576, top = () => m._s88_heap(0) / 1048576, was = {};
  for (const pass of [0, 1]) for (const f of names) {
    assert.equal(call('setSong', fs.readFileSync(path.join(ui, 'songs', f), 'utf8')), true, f + ' is refused'); call('transport', { mode: 'SONG' }); call('play');
    for (let i = 0; i < 2 * 375; i++) m._s88_process(128);
    assert.deepEqual(JSON.parse(m.UTF8ToString(m._s88_status(0))).left || [], [], f + ' goes without something');
    call('stop');
    assert.ok(top() <= LIMIT, `${f}: ${top().toFixed(1)} MB, over ${LIMIT}`);
    if (pass) assert.ok(used() < was[f] + 12, `${f} uses ${used().toFixed(1)} MB, and ${was[f].toFixed(1)} the first time`);
    else was[f] = used();
  }
  // (12: recent sounds kept for an undo, 5 MB, and a line for each track that a singer has sung on)
  t.diagnostic(`${top().toFixed(1)} MB at most`);
});

test('the engine has its memory once, and what does not fit is refused while the song plays on', async t => {
  const e = await open(t); if (!e) return;
  const { m, call, feed } = e, size = m.HEAPU8.length;
  assert.equal(size, LIMIT * 1048576, 'its memory is the limit from the start');
  const text = fs.readFileSync(path.join(ui, 'songs', 'river.json'), 'utf8'), river = () => JSON.parse(text);
  /** two seconds of it: how loud, and what it goes without */
  const hear = () => {
    let sum = 0, st = /** @type {any} */ ({});
    for (let i = 0; i < 750; i++) {
      m._s88_process(128);
      const l = m._s88_out_left() >> 2;
      for (let k = 0; k < 128; k++) sum += m.HEAPF32[l + k] ** 2;
      if (i % 12 === 0) { st = JSON.parse(m.UTF8ToString(m._s88_status(0))); feed(); }
    }
    assert.ok(Math.sqrt(sum / 96000) > 0.02 && st.transport.playing, 'it plays on');
    return (st.left || []).map(x => x.say);
  };
  assert.equal(call('setSong', text), true); call('play');
  assert.deepEqual(hear(), []);
  const more = river();
  for (const tr of more.tracks.slice(0, 16)) for (let k = 0; k < 2; k++) (tr.inserts ||= []).push({ type: 'CONVOLVER', on: 1, mix: 40, mode: 1, p: [50, 50, 50, 50] });
  assert.equal(call('setSong', JSON.stringify(more)), true, 'more CONVOLVERs than there is room for');
  const left = hear();
  assert.ok(left.length > 0 && left.every(x => /^There is no memory left for the CONVOLVER on .+\. The song plays without it\.$/.test(x)), left.join(' '));
  // (one that can be read into the memory, and not made; then one that there is no room for at all)
  for (const times of [40, 400]) {
    const big = river();
    for (const tr of big.tracks) if (tr.patterns?.length) tr.patterns = Array.from({ length: times * 8 }, (_, i) => tr.patterns[i % tr.patterns.length]);
    let said; try { said = call('setSong', JSON.stringify(big)); } catch (x) { said = { error: String(x) }; }
    assert.ok(said === false || said?.error, `a song ${times} times as long is refused`);
    hear();
  }
  assert.equal(call('setSong', text), true); // (and with a song that fits, all of it is there again)
  assert.deepEqual(hear(), []);
  assert.equal(m.HEAPU8.length, size, 'it never grew');
});
