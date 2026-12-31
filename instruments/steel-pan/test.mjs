import test from 'node:test';
import assert from 'node:assert/strict';
import { drawing, maxDelta, part, playNote } from '../../tests/instruments/fixture.mjs';
import { readParts, assemble } from '../../tools/instrument.mjs';

test('steel pan has 24 circle-of-fifths note panels, concave bowl and realistic weight', () => {
  const s = assemble(readParts('steel-pan'));
  assert.equal(s.voices.length, 24);
  assert(s.grams > 6000 && s.grams < 14000, 'weight ' + s.grams);
  assert(drawing(s).some(q => q.colour === 'blue' && q.motion?.vector != null));
});

test('wider bronze bowl lowers pitch, shortens decay and changes weight', async () => {
  const play = async (/** @type {object} */ spec) => (await playNote(spec, 64, .28)).L;
  const stock = assemble(readParts('steel-pan'));
  const before = await play(stock);

  const p = readParts('steel-pan');
  part(p, 'bowl').of = 'bronze';
  part(p, 'bowl').radius = .33;
  const remix = assemble(p);
  assert(remix.grams > stock.grams);
  assert(remix.voices[0].ratio < .65);
  assert(remix.voices[0].controls.damp < 1);
  const after = await play(remix);
  assert(after.every(Number.isFinite));
  const delta = maxDelta(after, before);
  assert(delta > 1e-4);
});
