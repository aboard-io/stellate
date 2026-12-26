// The engine's memory: every shipped song opened and played in turn in one engine, its sounds given by the piece, as in a
// page left open. Its heap stays under LIMIT, and what a song made goes with it.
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

test('every song in turn, and again, inside the limit', async t => {
  const E = createRequire(import.meta.url)(path.join(dir, 's88engine.js')), m = await E({ wasmBinary: fs.readFileSync(path.join(dir, 's88engine.wasm')), print() {}, printErr() {} });
  if (!m._s88_heap || !E.pieces) return t.skip('this engine is older than s88_heap');
  const P = E.pieces(m), files = {};
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const call = (c, ...x) => { const a = str(c), b = str(JSON.stringify(x)); m._s88_call(a, b); m._free(a); m._free(b); };
  const read = (f, at, n) => files[f] ? files[f].subarray(at, at + n) : fs.existsSync(path.join(ui, f)) ? fs.readFileSync(path.join(ui, f)) : null;
  const used = () => m._s88_heap(1) / 1048576, top = () => m._s88_heap(0) / 1048576, was = {};
  m._s88_init(48000, 128);
  for (const [kind, name] of [['library', 'samples'], ['tables', 'tables']]) {
    const wav = fs.readFileSync(path.join(ui, name + '.wav')), { at, bytes } = E.wavData(wav);
    files[name] = wav.subarray(at, at + bytes); P.list(kind, fs.readFileSync(path.join(ui, name + '.json'), 'utf8'), bytes);
  }
  for (const pass of [0, 1]) for (const f of names) {
    P.run(read, () => { call('setSong', fs.readFileSync(path.join(ui, 'songs', f), 'utf8')); return true; }); call('transport', { mode: 'SONG' }); call('play');
    for (let i = 0; i < 2 * 375; i++) m._s88_process(128);
    call('stop');
    assert.ok(top() <= LIMIT, `${f}: ${top().toFixed(1)} MB, over ${LIMIT}`);
    if (pass) assert.ok(used() < was[f] + 12, `${f} uses ${used().toFixed(1)} MB, and ${was[f].toFixed(1)} the first time`);
    else was[f] = used();
  }
  // (12: recent sounds kept for an undo, 5 MB, and a line for each track that a singer has sung on)
  t.diagnostic(`${top().toFixed(1)} MB at most`);
});
