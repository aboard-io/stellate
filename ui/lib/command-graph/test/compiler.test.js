import assert from 'node:assert/strict';
import test from 'node:test';
import { compileMap, createEngine, createPreview, part } from '../index.js';

test('a print template yields controls and a separate proof, with undo', async () => {
  const engine = createEngine({ parts: [part({ name: 'press', state: { copies: 1 }, commands: {
    copies: { doc: 'Copies per sheet', input: { type: 'integer', minimum: 1, maximum: 4 },
      does: (ctx, count) => ({ set: { copies: count }, back: [['copies', ctx.state.copies]] }) },
    private: { doc: 'Internal', touch: 'inner', does: () => ({}) },
  } })] });
  const source = () => engine.slices.press.copies;
  const map = compileMap(engine, { project: () => [
    { key: 'copies', command: 'press:copies', group: 'Layout' },
    ...source() === 1 ? [{ key: 'pair', command: 'press:copies', group: 'Layout', bind: { value: 2 } }] : [],
    { key: 'private', command: 'press:private', group: 'Secret' },
  ] });
  assert.deepEqual(map.viewPlan, [{ key: 'Layout', label: 'Layout', groups: ['Layout'] }]);
  assert.equal(engine.log.length, 0);
  const proof = createPreview({
    build: (/** @type {number} */ n) => Array.from({ length: n }, (_, i) => i + 1),
    publish: pages => { assert.deepEqual(pages, [1,2]); }, failed: e => { throw e; },
  });
  assert((await map.run('pair')).ok);
  assert(!(await map.run('pair')).ok);
  assert(!(await map.run('copies', { value: 9 })).ok);
  await proof.request(source());
  assert.equal(source(), 2);
  assert(engine.run('undo').ok);
  assert.equal(source(), 1);
  assert.throws(() => compileMap(engine, { project: () => [], views: [...map.viewPlan,...map.viewPlan] }), /unique/);
});

test('late or failed proofs leave the last good result in use', async () => {
  /** @type {string[]} */
  const log = [];
  const proof = createPreview({
    async build(/** @type {string} */ text) {
      log.push('build ' + text);
      if (!text) throw Error('blank');
      return text.toUpperCase();
    },
    publish: text => { log.push(text); },
    failed: e => { log.push(String(e)); },
  });
  void proof.request('old');
  await Promise.resolve();
  void proof.request('skip');
  await proof.request('current');
  await proof.request('');
  void proof.request('closed');
  await Promise.resolve();
  proof.cancel();
  await proof.settled();
  assert.deepEqual(log, ['build old','build current','CURRENT','build ','Error: blank','build closed']);
});
