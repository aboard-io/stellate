// The same commands reach an agent, a zooming interface and a custom instrument. No page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCommandMap, createEngine, part, selectCommands } from '../index.js';

function instrument() {
  return createEngine({ parts: [part({ name: 'pulse', state: { n: 1 }, commands: {
    rate: {
      label: 'Speed', doc: 'Change the pulse', input: { type: 'object', properties: {
        voice: { type: 'string', description: 'Voice' }, n: { type: 'integer', minimum: 1, maximum: 8, default: 2 },
        accent: { type: 'boolean' }, shape: { enum: ['round', 'square'] }, mask: { type: 'array' },
      }, required: ['voice'] },
      can: (c, a) => c.state.n !== a.n || 'Already there',
      does: (c, a) => ({ set: { n: a.n }, back: [['rate', { voice: a.voice, n: c.state.n }]] }),
    },
    fast: { doc: 'Faster', pressed: c => c.state.n > 3, does: () => ({ set: { n: 5 } }) },
    internal: { doc: 'Private', touch: 'inner', does: () => ({}) },
  } })] });
}

test('public schema yields detached controls, grouped drag changes one undo step', async () => {
  const source = instrument(), map = createCommandMap(source);
  const items = map.read(), rate = items[0];
  assert(rate);
  assert.deepEqual(items.map(m => m.key), ['pulse:rate', 'pulse:fast']);
  assert.equal(rate.enabled, false);
  assert.match(rate.why, /Voice/);
  assert.deepEqual(rate.fields.map(f => f.kind), ['text', 'number', 'boolean', 'choice', 'json']);
  assert.deepEqual(rate.fields[1], { name: 'n', label: 'n', kind: 'number', min: 1, max: 8, step: 1, required: false, value: 2 });
  assert.equal(source.log.length, 0);
  assert.equal((await map.run('pulse:internal')).ok, false);
  assert.deepEqual(JSON.parse(JSON.stringify(items)), items);
  let calls = 0;
  const stop = map.subscribe(() => ++calls);
  for (const n of [3, 4]) assert((await map.run(rate.key, { n, voice: 'A' }, { group: 'drag' })).ok);
  assert.equal(calls, 2);
  stop();
  assert.equal(map.read()[1]?.pressed, true);
  assert(source.run('undo').ok);
  assert.equal(source.slices.pulse.n, 1);
  assert.equal(calls, 2);
});

test('a view cannot overwrite a binding, mutate its metadata, invoke hidden inputs or trust stale availability', async () => {
  const source = instrument(), bind = { voice: 'A' }, meta = { x: 2 };
  const places = [{ key: 'a', command: 'pulse:rate', bind, meta, fields: [{ name: 'n', kind: /** @type {const} */ ('number'), value: 4, label: 'Speed' }] }];
  const map = createCommandMap(source, { placements: () => places });
  const [item] = map.read();
  assert(item);
  assert.throws(() => Object.assign(item.bind, { voice: 'B' }), TypeError);
  assert.throws(() => Object.assign(item.fields[0] || {}, { value: 9 }), TypeError);
  bind.voice = 'B';
  meta.x = 3;
  assert.deepEqual(item.meta, { x: 2 });
  assert.deepEqual(item.bind, { voice: 'A' });
  assert.deepEqual(map.read()[0]?.bind, { voice: 'B' });
  assert(!(await map.run('a', { voice: 'C' })).ok);
  assert(!(await map.run('a', { accent: true })).ok);
  assert(!(await map.run('a', { n: 2.5 })).ok);
  assert((await map.run('a')).ok);
  assert.equal(map.read()[0]?.why, 'Already there');
  assert(!(await map.run('a')).ok);
  places.pop();
  assert(!(await map.run('a')).ok);
  assert.equal(source.log.length, 1);
});

test('async host sees fresh bound args and toggle state', async () => {
  const source = instrument();
  const map = createCommandMap({
    registry: source.registry, can: () => true,
    pressed: (_, bind) => bind['voice'] === 'A',
    run: async (_, args) => { assert.deepEqual(args, { voice: 'A' }); return { ok: true }; },
  }, { placements: [{ key: 'tap', command: 'pulse:rate', bind: { voice: 'A' }, fields: [] }] });
  assert.equal(map.read()[0]?.pressed, true);
  assert((await map.run('tap')).ok);
});

test('registry aliases share one public control and ambiguous placement keys are rejected', () => {
  const e = instrument();
  const commands = new Map(e.registry.commands);
  const rate = commands.get('pulse:rate');
  assert(rate);
  commands.set('pulse:alias', rate);
  const source = { registry: { commands }, run: e.run, can: e.can };
  assert.deepEqual(createCommandMap(source).read().map(t => t.command), ['pulse:rate', 'pulse:fast']);
  const p = { key: 'a', command: 'pulse:rate' };
  assert.throws(() => createCommandMap(source, { placements: [p, p] }).read(), /unique/);
  assert.deepEqual(createCommandMap(source, { placements: [{ key: 'x', command: 'pulse:internal' }] }).read(), []);
});

test('editable choices preserve their JSON type and use the current offerings', async () => {
  const choices = [{ value: 5, label: 'Five' }];
  const map = createCommandMap(instrument(), { placements: [{ key: 'rate', command: 'pulse:rate',
    bind: { voice: 'A' }, fields: [{ name: 'n', label: 'Count', kind: 'choice', choices }] }] });
  assert(!(await map.run('rate', { n: '5' })).ok);
  assert((await map.run('rate', { n: 5 })).ok);
  choices[0] = { value: 3, label: 'Three' };
  assert(!(await map.run('rate', { n: 4 })).ok);
  assert((await map.run('rate', { n: 3 })).ok);
});

test('one command can have different live ranges for different bindings', async () => {
  const e = instrument();
  let max = 4;
  const map = createCommandMap({
    registry: e.registry, can: e.can, run: e.run,
    fields: (_, bind) => [{ name: 'n', label: 'Speed', kind: 'number', max: bind['voice'] === 'A' ? 2 : max }],
  }, { placements: ['A', 'B'].map(voice => ({ key: voice, command: 'pulse:rate', bind: { voice } })) });
  assert.deepEqual(map.read().map(i => i.fields[0]?.max), [2,4]);
  assert(!(await map.run('A', { n: 3 })).ok);
  max = 2;
  assert(!(await map.run('B', { n: 3 })).ok);
  assert.equal(e.log.length, 0);
  max = 4;
  assert((await map.run('B', { n: 3 })).ok);
});

test('direct history changes update the map once and unsubscribe cleanly', async () => {
  const e = instrument(), map = createCommandMap(e);
  /** @type {(boolean | undefined)[]} */ const readings = [];
  const stop = map.subscribe(() => readings.push(map.read().find(i => i.key === 'pulse:fast')?.pressed));
  assert((await map.run('pulse:rate', { voice: 'A', n: 5 })).ok);
  assert(map.history);
  map.history.undo();
  map.history.redo();
  stop();
  e.history.undo();
  assert.deepEqual(readings, [true, false, true]);
});

test('a selected map keeps placement order, subscriptions and a single shared undo per gesture', async () => {
  const map = createCommandMap(instrument(), { placements: ['A','B','C'].map(voice => ({
    key: voice, command: 'pulse:rate', bind: { voice },
  })) });
  const view = selectCommands(map, ['C', 'A', 'A']);
  assert.deepEqual(view.read().map(i => i.key), ['A', 'C']);
  assert(view.history && view.history === map.history);
  let changes = 0;
  const stop = view.subscribe(() => ++changes);
  for (const n of [4, 6]) assert((await view.run('A', { n }, { group: 'drag' })).ok);
  view.history.undo();
  assert(!view.history.canUndo);
  stop();
  assert(!(await view.run('B', { n: 3 })).ok);
  assert((await map.run('B', { n: 3 })).ok);
  assert.equal(changes, 3);
});

test('predicate membership and presence are live, including at invocation', async () => {
  const engine = instrument();
  let keys = ['pulse:fast', 'pulse:rate'];
  const map = createCommandMap(engine, { placements: () => keys.map(key => ({ key, command: key })) });
  const view = selectCommands(map, item => !item.pressed);
  assert.equal(view.read().length, 2);
  assert((await map.run('pulse:rate', { voice: 'A', n: 6 })).ok);
  const stale = await view.run('pulse:fast');
  assert(!stale.ok);
  assert.match(stale.why, /this view/);
  assert.deepEqual(view.read().map(i => i.key), ['pulse:rate']);
  keys = [];
  assert(!(await view.run('pulse:rate', { voice: 'A', n: 2 })).ok);
  assert.equal(engine.log.length, 1);
});
