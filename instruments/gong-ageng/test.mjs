import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('gong ageng has hanging bossed bronze gong, carved gayor stand and padded beater', () => {
  const s = assemble(readParts('gong-ageng'));
  assert.equal(s.voices.length, 1);
  assert(s.grams > 30000 && s.grams < 70000, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.roll !== undefined && q.motion.roll < 0));
});

test('larger gong and harder beater lower pitch, brighten attack and increase weight', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 48, .32)).L;
  const stock = assemble(readParts('gong-ageng'));
  const before = await play(stock);

  const p = readParts('gong-ageng');
  part(p, 'gong').radius = .48;
  part(p, 'tabuh').of = 'beech';
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .8);
  assert(remix.voices[0].controls.pos > 1.5);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
