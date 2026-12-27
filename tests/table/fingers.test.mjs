// The ten fingers (ui/table/things/fingers, src/stellate88/table/Fingers.h).
//   node tests/table/fingers.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start } from './harness.mjs';
import { with_, played, plays, loud, told, pitch, STOPS } from './players.mjs';

standard('fingers', { note: null, set: { NOISE: 100 } });
const hz = k => 440 * 2 ** ((k - 69) / 12), TUNE = [[0, 52, 2, 0.6], [4, 57, 2, 0.6], [6.5, 60, 2, 0.6], [10, 64, 3, 0.6]];
await plays(test, assert, 'fingers', 'piano', TUNE);
for (const what of ['clarinet', 'guitar', 'cello']) test('it plays a ' + what + ' as well, each note its own', async () => {
  const e = await played(with_(what, [['fingers', {}, [[0, 52, 7, 0.6]], STOPS[what]]]), 0.9); assert.equal(told(e, 1)[5], 0); assert(Math.abs(1200 * Math.log2(pitch(e.L, 18000, 4096, 120, 220) / hz(52))) < 30, String(pitch(e.L, 18000, 4096, 120, 220)));
});
test('a chord takes as many fingers as it has notes, and they are down before it sounds', async () => {
  const e = await start(with_('piano', [['fingers', {}, [[4, 48, 4, 0.5], [4, 55, 4, 0.5], [4, 60, 4, 0.5], [4, 64, 4, 0.5]]]]), { note: null, bars: 32 }); e.render(0.49); assert.equal(told(e, 1)[8], 4); assert.equal(told(e, 1)[6], 0); e.render(0.3); assert.equal(told(e, 1)[6], 4); e.render(0.6); assert.equal(told(e, 1)[8], 0);
});
test('worn, it takes the key beside', async () => {
  const notes = [48, 52, 55, 60, 64, 67, 72, 76].map((k, i) => [i * 2, k, 1.9, 0.6]), [a, b] = [await played(with_('piano', [['fingers', {}, notes]]), 2.2), await played(with_('piano', [['fingers', { WORN: 80 }, notes]]), 2.2)], off = e => notes.filter(([s, k]) => Math.abs(1200 * Math.log2(pitch(e.L, s * 6000 + 5500, 4096, hz(k) * 0.8, hz(k) * 1.25) / hz(k))) > 60).length;
  assert(off(a) <= 1, 'new: ' + off(a)); assert(off(b) > off(a) + 1, `worn: ${off(b)}, new: ${off(a)}`);
});
