// The engine, the proofs, keys, and a walk over a thing that takes its time.   node --test
import assert from 'node:assert/strict';
import test from 'node:test';
import { FaultError, acts, asItems, clashes, createEngine, explore, fuzz, keyName, keyOf, replay, stroll } from '../index.js';

const int = (minimum, maximum) => ({ type: 'integer', minimum, maximum }), takes = properties => ({ type: 'object', properties, required: Object.keys(properties) });
/** a cart, with a way back that is wrong when it is `odd` */
const cart = odd => ({ name: 'cart', state: { items: { tea: 0, milk: 0 } }, commands: {
  put: { doc: 'So many of one', keys: 'P', input: takes({ id: { enum: ['tea', 'milk'] }, n: int(0, 3) }), can: (c, a) => c.state.items[a.id] !== a.n || `There are ${a.n} already`,
    does: (c, a) => ({ set: { items: { ...c.state.items, [a.id]: a.n } }, back: [['put', { id: a.id, n: odd ? 3 : c.state.items[a.id] }]] }) },
} });

test('done, taken back, done again, and the log gives the same', () => {
  const e = createEngine({ parts: [cart()] });
  assert.deepEqual(e.run('cart:put', { id: 'tea', n: 2 }), { ok: true });
  assert.deepEqual(e.run('cart:put', { id: 'tea', n: 2 }), { ok: false, why: 'There are 2 already' });
  assert.equal(e.run('cart:put', { id: 'tea', n: 9 }).ok, false); assert.equal(e.can('cart:put', { id: 'milk', n: 1 }), true);
  e.run('undo'); assert.deepEqual(e.slices.cart.items, { tea: 0, milk: 0 }); e.run('redo'); assert.deepEqual(e.slices.cart.items, { tea: 2, milk: 0 });
  assert.deepEqual(replay({ parts: [cart()] }, e.log).slices, e.slices);
  assert.throws(() => createEngine({ parts: [{ name: 'a', commands: { b: {} } }] }), FaultError);
});
test('each number of a short range is tried, and what is not all tried is said', () => {
  const g = explore([cart()]); assert.deepEqual([g.whole, g.some, g.states.length], [true, [], 16]); assert.equal(asItems(g).length, 16);
  const far = (input, o) => { const q = explore([{ name: 'p', state: { v: null }, commands: { set: { doc: 'Sets it', input: takes(input), does: (_, a) => ({ set: { v: Object.values(a)[0] } }) } } }], o); return [q.whole, q.some, q.states.length]; };
  assert.deepEqual(far({ n: int(0, 1000) }), [false, ['p:set n'], 3]); assert.deepEqual(far({ n: int(0, 1000) }, { words: { n: [1, 2, 3] } }), [true, [], 4]);
  assert.deepEqual(far({ t: { type: 'string' } }), [false, ['p:set t'], 3]); assert.deepEqual(far({ t: { type: 'string' } }, { words: { t: ['x'] } }), [true, [], 2]);
  assert.deepEqual(far({ l: { type: 'array', items: { type: 'boolean' } } })[0], false);
});
test('what is tried of a number, and what is made up, it may be: with one end, with an end that it must be over', () => {
  for (const [n, tried] of [[{ type: 'integer', minimum: 5 }, [5, 6]], [{ type: 'integer', maximum: -3 }, [-4, -3]], [{ type: 'integer', exclusiveMinimum: 0, maximum: 3 }, [1, 2, 3]], [{ type: 'integer', minimum: 0, exclusiveMinimum: 0, maximum: 2 }, [1, 2]],
    [{ type: 'number', exclusiveMinimum: 0, maximum: 2 }, [1, 2]], [{ type: 'number', minimum: 5, maximum: 9 }, [5, 9]], [{ type: 'integer' }, [0, 1]], [{ type: 'number', minimum: 0.5 }, [0.5, 1.5]]]) {
    const p = { name: 'p', state: { v: null }, commands: { set: { doc: 'Sets it', input: takes({ n }), does: (_, a) => ({ set: { v: a.n } }) } } }, g = explore([p]);
    assert.equal(g.refused, 0, JSON.stringify(n)); assert.deepEqual(g.states.slice(1).map(s => s.state.p.v), tried);
    const f = fuzz([p], { steps: 300 }); assert.equal(f.refused, 0, JSON.stringify(n));
  }
});
test('a way back that is wrong is found, by the shortest way', () => {
  const g = explore([cart(true)]); assert.match(g.broken.why, /taking it back leaves another state/); assert.equal(g.broken.way.length, 1);
  const f = fuzz([cart(true)], { steps: 500 }); assert.equal(f.broken.way.length, 1);
});
test('keys: how they are written, and two that one press does', () => {
  assert.equal(keyOf({ key: 'z', metaKey: true, shiftKey: true }), 'Mod+Shift+Z'); assert.equal(keyOf({ key: '>', shiftKey: true }), '>'); assert.equal(keyOf({ key: 'ArrowLeft', altKey: true }), 'Alt+ArrowLeft');
  // Option makes a sign of a letter, and another alphabet another letter; what AltGr types is what it types
  assert.equal(keyOf({ key: '∑', code: 'KeyW', altKey: true, metaKey: true }), 'Mod+Alt+W'); assert.equal(keyOf({ key: 'я', code: 'KeyZ', ctrlKey: true }), 'Mod+Z'); assert.equal(keyOf({ key: 'я', code: 'KeyZ' }), 'Я');
  assert.equal(keyOf({ key: '€', code: 'KeyE', ctrlKey: true, altKey: true, getModifierState: () => true }), 'Mod+Alt+€');
  assert.equal(keyName('Mod+Shift+Z', true), 'Command Shift Z'); assert.equal(keyName('Alt+ArrowLeft'), 'Alt Left'); assert.deepEqual([keyName(' '), keyName('Mod+ '), keyName('Mod++')], ['Space', 'Ctrl Space', 'Ctrl +']);
  const l = [{ id: 'b', keys: 'A' }, { id: 'a', keys: ['A', 'B'] }, { id: 'c', keys: 'B', at: 'cell' }, { id: 'd' }];
  assert.deepEqual(clashes(l), { twice: [{ key: 'A', pair: 'a ~ b' }, { key: 'B', pair: 'a ~ c' }], stale: [] });
  assert.deepEqual(clashes(l, { meets: (a, b) => a.at === b.at, known: { 'a ~ b': 'meant so', 'a ~ c': 'was' } }), { twice: [], stale: ['a ~ c'] });
});
test('a walk finds what breaks, and gives only the steps that it needs', async () => {
  let made = 0;
  const o = { start: async () => { ++made; return { open: false, dark: false, n: 0 }; }, seed: 3, steps: 300,
    acts: [{ name: 'more', do: async r => { ++r.n; } }, { name: 'open', can: r => !r.open, do: r => { r.open = true; } }, { name: 'dark', make: rnd => ({ on: rnd() < 0.5 }), do: (r, a) => { r.dark = a.on; } }, { name: 'never', can: () => false, do() {} }],
    rules: { counts: r => r.n >= 0 ? '' : 'less than nothing', seen: r => r.open && r.dark ? 'it is open in the dark' : '' } };
  const w = await stroll(o); assert.deepEqual([w.broken.rule, w.broken.again, w.broken.way.map(s => s.act).sort()], ['seen', true, ['dark', 'open']]); assert(made > 1);
  const on = await stroll({ ...o, known: b => b.rule === 'seen' }); assert.equal(on.broken, null); assert.deepEqual(on.never, ['never']); assert.equal(on.tried, 300);
  assert.deepEqual(await stroll({ ...o, known: () => true }), on);
  const t = await stroll({ ...o, acts: [{ name: 'throws', do() { throw Error('no'); } }] }); assert.deepEqual([t.broken.rule, t.broken.why], ['throws', 'no']);
});
test('the commands of an engine are acts', async () => {
  let e; const w = await stroll({ start: () => (e = createEngine({ parts: [cart()] })), acts: acts(createEngine({ parts: [cart()] })).map(a => ({ ...a, can: (r, x) => r.can(a.name, x) === true, do: (r, x) => r.run(a.name, x) })), rules: { few: r => Object.values(r.slices.cart.items).reduce((a, b) => a + b, 0) > 5 && 'too many' } });
  assert.deepEqual([w.broken.rule, w.broken.way.length], ['few', 2]);
});
