import test from 'node:test';
import assert from 'node:assert/strict';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { table, start, same, peak } from '../table/harness.mjs';

test('a hand supplies a blow, the drum supplies the sound', async () => {
  const p = readParts('tapper');
  const { stroke, patch } = performance(assemble(p), 64);
  assert.equal(patch, null);
  p.tip.of = 'springSteel';
  assert(performance(assemble(p), 64).stroke.grams > stroke.grams);
  const play = async (x, block) => (await start(table([['tapper'],['melodic-tom', x]]),
    { note: 64, block })).render(.5);
  const a = await play(stroke.at[0], 17);
  assert(peak(a) > .01);
  same(a, await play(stroke.at[0], 128));
  assert.equal(peak(await play(100, 17)), 0);
});

test('a tapper blow and a short key leave the tom ringing', async () => {
  const take = async (things, notes) => {
    const e = await start(table(things), { note: 64, notes });
    e.render(.15);
    return e.render(.1);
  };
  const tom = [['melodic-tom']];
  const held = await take(tom);
  same(held, await take(tom, [[0,64,1]]));
  assert(peak(await take([['tapper'],['melodic-tom',31]])) > .01);
});
