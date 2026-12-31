import test from 'node:test';
import { createRequire } from 'node:module';
import assert from 'node:assert';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../ui/model.js');
const S = require('../ui/os/doc/schema.js');
const song = o => Object.assign({ v: S.VERSION, name: 'VOICE', bpm: 120, tracks: [{ name: 'T', mode: 0, patterns: [{ name: 'A', len: 16, notes: [] }] }] }, o);

test('a missing voice engine agrees with a new voice and preserves explicit choices', () => {
  const ops = [{}, { engine: 5 }, { engine: 3 }, { engine: 0 }].map(fields => ({ type: 'VOICE', ...fields }));
  const input = song({ tracks: [{ name: 'Voice', mode: 0, patch: { name: 'Test', ops }, patterns: [] }] });
  const loaded = S.readSong(input);
  const engines = s => s.tracks[0].patch.ops.map(op => op.engine);
  assert.equal(window.S88.op({ type: 'VOICE' }).engine, 6);
  assert.deepStrictEqual(engines(loaded), [6, 5, 3, 0]);
  assert.deepStrictEqual(engines(S.readSong(loaded)), engines(loaded));
  assert.equal(ops[0].engine, undefined);
});
