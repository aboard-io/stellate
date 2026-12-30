// The engine, the proofs, keys, and a walk over a thing that takes its time.   node --test
import assert from 'node:assert/strict';
import test from 'node:test';
import { FaultError, acts, asItems, clashes, createEngine, explore, fuzz, keyName, keyOf, part, replay, stroll } from '../index.js';
/** @import { AnyCommand, Call, Command, Engine, EngineOptions, Json, LogLine, Part, Schema, Slices, StrollOptions, WalkOptions } from '../index.js' */

/** @param {number} minimum @param {number} maximum @returns {{ type: 'integer', minimum: number, maximum: number }} */
const int = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
/** an object that has all of these @template {Record<string, Schema>} const P @param {P} properties @returns {{ type: 'object', properties: P, required: (keyof P & string)[] }} */
const takes = properties => ({ type: 'object', properties, required: Object.keys(properties) });
/** @typedef {readonly [ReturnType<typeof cart>]} Shop an engine with the cart alone */
/** a cart, with a way back that is wrong when it is `odd` @param {boolean} [odd] */
const cart = odd => part({ name: 'cart', state: { items: { tea: 0, milk: 0 } }, commands: {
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
  assert.throws(() => createEngine({ parts: [{ name: 'a', commands: { b: /** @type {AnyCommand} */ ({}) } }] }), FaultError);
});
test('each number of a short range is tried, and what is not all tried is said', () => {
  const g = explore([cart()]); assert.deepEqual([g.whole, g.some, g.states.length], [true, [], 16]); assert.equal(asItems(g).length, 16);
  const far = (/** @type {Record<string, Schema>} */ input, /** @type {Pick<WalkOptions, 'words'>} */ o = {}) => { const q = explore([part({ name: 'p', state: { v: /** @type {unknown} */ (null) }, commands: { set: { doc: 'Sets it', input: takes(input), does: (_, a) => ({ set: { v: Object.values(a)[0] } }) } } })], o); return [q.whole, q.some, q.states.length]; };
  assert.deepEqual(far({ n: int(0, 1000) }), [false, ['p:set n'], 3]); assert.deepEqual(far({ n: int(0, 1000) }, { words: { n: [1, 2, 3] } }), [true, [], 4]);
  assert.deepEqual(far({ t: { type: 'string' } }), [false, ['p:set t'], 3]); assert.deepEqual(far({ t: { type: 'string' } }, { words: { t: ['x'] } }), [true, [], 2]);
  assert.deepEqual(far({ l: { type: 'array', items: { type: 'boolean' } } })[0], false);
});
test('what is tried of a number, and what is made up, it may be: with one end, with an end that it must be over', () => {
  for (const [n, tried] of /** @type {[Schema, number[]][]} */ ([[{ type: 'integer', minimum: 5 }, [5, 6]], [{ type: 'integer', maximum: -3 }, [-4, -3]], [{ type: 'integer', exclusiveMinimum: 0, maximum: 3 }, [1, 2, 3]], [{ type: 'integer', minimum: 0, exclusiveMinimum: 0, maximum: 2 }, [1, 2]],
    [{ type: 'number', exclusiveMinimum: 0, maximum: 2 }, [1, 2]], [{ type: 'number', minimum: 5, maximum: 9 }, [5, 9]], [{ type: 'integer' }, [0, 1]], [{ type: 'number', minimum: 0.5 }, [0.5, 1.5]]])) {
    const p = part({ name: 'p', state: { v: /** @type {unknown} */ (null) }, commands: { set: { doc: 'Sets it', input: takes({ n }), does: (_, a) => ({ set: { v: a.n } }) } } }), g = explore([p]);
    assert.equal(g.refused, 0, JSON.stringify(n)); assert.deepEqual(g.states.slice(1).map(s => s.state.p.v), tried);
    const f = fuzz([p], { steps: 300 }); assert.equal(f.refused, 0, JSON.stringify(n));
  }
});
test('a way back that is wrong is found, by the shortest way', () => {
  const g = explore([cart(true)]); assert.match(g.broken?.why, /taking it back leaves another state/); assert.equal(g.broken?.way.length, 1);
  const f = fuzz([cart(true)], { steps: 500 }); assert.equal(f.broken?.way.length, 1);
});
test('keys: how they are written, and two that one press does', () => {
  assert.equal(keyOf({ key: 'z', metaKey: true, shiftKey: true }), 'Mod+Shift+Z'); assert.equal(keyOf({ key: '>', shiftKey: true }), '>'); assert.equal(keyOf({ key: 'ArrowLeft', altKey: true }), 'Alt+ArrowLeft');
  // Option makes a sign of a letter, and another alphabet another letter; what AltGr types is what it types
  assert.equal(keyOf({ key: '∑', code: 'KeyW', altKey: true, metaKey: true }), 'Mod+Alt+W'); assert.equal(keyOf({ key: 'я', code: 'KeyZ', ctrlKey: true }), 'Mod+Z'); assert.equal(keyOf({ key: 'я', code: 'KeyZ' }), 'Я');
  assert.equal(keyOf({ key: '€', code: 'KeyE', ctrlKey: true, altKey: true, getModifierState: () => true }), 'Mod+Alt+€');
  assert.equal(keyName('Mod+Shift+Z', true), 'Command Shift Z'); assert.equal(keyName('Alt+ArrowLeft'), 'Alt Left'); assert.deepEqual([keyName(' '), keyName('Mod+ '), keyName('Mod++')], ['Space', 'Ctrl Space', 'Ctrl +']);
  /** @type {{ id: string, keys?: string | string[], at?: string }[]} */ const l = [{ id: 'b', keys: 'A' }, { id: 'a', keys: ['A', 'B'] }, { id: 'c', keys: 'B', at: 'cell' }, { id: 'd' }];
  assert.deepEqual(clashes(l), { twice: [{ key: 'A', pair: 'a ~ b' }, { key: 'B', pair: 'a ~ c' }], stale: [] });
  assert.deepEqual(clashes(l, { meets: (a, b) => a.at === b.at, known: { 'a ~ b': 'meant so', 'a ~ c': 'was' } }), { twice: [], stale: ['a ~ c'] });
});
test('a walk finds what breaks, and gives only the steps that it needs', async () => {
  let made = 0;
  /** @type {StrollOptions<{ open: boolean, dark: boolean, n: number }>} */
  const o = { start: async () => { ++made; return { open: false, dark: false, n: 0 }; }, seed: 3, steps: 300,
    acts: [{ name: 'more', do: async r => { ++r.n; } }, { name: 'open', can: r => !r.open, do: r => { r.open = true; } }, { name: 'dark', make: rnd => ({ on: rnd() < 0.5 }), do: (r, /** @type {{ on: boolean }} */ a) => { r.dark = a.on; } }, { name: 'never', can: () => false, do() {} }],
    rules: { counts: r => r.n >= 0 ? '' : 'less than nothing', seen: r => r.open && r.dark ? 'it is open in the dark' : '' } };
  const w = await stroll(o); assert.deepEqual([w.broken?.rule, w.broken?.again, w.broken?.way.map(s => s.act).sort()], ['seen', true, ['dark', 'open']]); assert(made > 1);
  const on = await stroll({ ...o, known: b => b.rule === 'seen' }); assert.equal(on.broken, null); assert.deepEqual(on.never, ['never']); assert.equal(on.tried, 300);
  assert.deepEqual(await stroll({ ...o, known: () => true }), on);
  const t = await stroll({ ...o, acts: [{ name: 'throws', do() { throw Error('no'); } }] }); assert.deepEqual([t.broken?.rule, t.broken?.why], ['throws', 'no']);
});
test('the commands of an engine are acts', async () => {
  const start = () => createEngine({ parts: [cart()] });
  const w = await stroll({ start, acts: acts(start()).map(a => ({ ...a, can: (/** @type {Engine<Shop>} */ r, /** @type {Json} */ x) => r.can(a.name, x) === true, do: (/** @type {Engine<Shop>} */ r, /** @type {Json} */ x) => r.run(a.name, x) })), rules: { few: (/** @type {Engine<Shop>} */ r) => Object.values(r.slices.cart.items).reduce((a, b) => a + b, 0) > 5 ? 'too many' : '' } });
  assert.deepEqual([w.broken?.rule, w.broken?.way.length], ['few', 2]);
});

test('derive sees the whole change once, even with nested calls and a way back of its own', () => {
  const shop = cart();
  shop.commands = { ...shop.commands, pair: { doc: 'Tea with milk', does: () => ({
    run: [['put', { id: 'tea', n: 1 }], ['put', { id: 'milk', n: 1 }]],
    back: [['put', { id: 'tea', n: 0 }], ['put', { id: 'milk', n: 0 }]],
  }) } };
  /** @typedef {Slices<Shop>['cart']['items']} Items */
  /** @type {[before: Items, after: Items, frozen: boolean][]} */ const seen = [];
  /** @type {Slices<Shop>[]} */ const changes = [];
  /** @type {EngineOptions<Shop>} */ const o = { parts: [shop], check: true, derive(before, after) {
    seen.push([before.cart.items, after.cart.items, Object.isFrozen(after)]);
    return [['cart:put', { id: 'milk', n: 2 }]];
  } };
  const e = createEngine(o), start = e.slices;
  e.on(({ now }) => changes.push(now));
  assert.ok(e.run('cart:pair').ok);
  assert.deepEqual(seen, [[{ tea: 0, milk: 0 }, { tea: 1, milk: 1 }, true]]);
  const end = e.slices;
  assert.deepEqual(end.cart.items, { tea: 1, milk: 2 });
  assert.deepEqual(changes, [end]);
  assert.ok(e.run('undo').ok);
  assert.deepEqual(e.slices, start);
  assert.equal(e.history.canUndo, false);
  assert.equal(seen.length, 1);
  assert.ok(e.run('redo').ok);
  assert.equal(seen.length, 2);
  assert.deepEqual(e.slices, end);
  assert.deepEqual(e.faults, []);
  assert.deepEqual(e.log.map(l => 'command' in l ? l.command : l.effect), ['cart:pair', 'undo', 'redo']);
  const again = replay(o, /** @type {LogLine[]} */ (JSON.parse(JSON.stringify(e.log))));
  assert.deepEqual(again.slices, end);
  assert.deepEqual(again.log, e.log);
  assert.ok(again.run('undo').ok);
  assert.deepEqual(again.slices, start);
});

test('a refusal anywhere leaves no part of the change', () => {
  let tried = 0;
  const e = createEngine({ parts: [cart()], derive() {
    ++tried;
    return [['cart:put', { id: 'milk', n: 1 }], ['cart:put', { id: 'tea', n: 2 }]];
  } });
  const start = e.slices;
  assert.equal(e.run('cart:put', { id: 'tea', n: 0 }).ok, false);
  assert.equal(tried, 0);
  assert.equal(e.can('cart:put', { id: 'tea', n: 2 }), 'There are 2 already');
  assert.deepEqual(e.run('cart:put', { id: 'tea', n: 2 }), { ok: false, why: 'There are 2 already' });
  assert.strictEqual(e.slices, start);
  assert.deepEqual(e.log, []);
  assert.equal(e.history.canUndo, false);
});

test('each change in a group has its own before and after, on redo too', () => {
  /** @type {EngineOptions<Shop>} */ const o = { parts: [cart()], check: true, derive(before, after) {
    const a = before.cart.items, b = after.cart.items;
    return a.tea === b.tea ? [] : [['cart:put', { id: 'milk', n: a.milk + 1 }]];
  } };
  const e = createEngine(o), start = e.slices;
  for (const n of [2, 3]) assert.ok(e.run('cart:put', { id: 'tea', n }, { group: 'order' }).ok);
  assert.ok(e.run('undo').ok);
  assert.deepEqual(e.slices, start);
  assert.ok(e.run('redo').ok);
  assert.deepEqual(e.slices.cart.items, { tea: 3, milk: 2 });
  assert.deepEqual(replay(o, e.log).slices, e.slices);
  assert.deepEqual(e.faults, []);
});

test('a change across parts follows the result, including in a proof', () => {
  const bags = part({ name: 'bags', state: { held: false }, commands: {
    turn: { doc: 'Hold or release a bag', touch: 'inner',
      does: c => ({ set: { held: !c.state.held }, back: [['turn']] }) },
  } });
  /** @type {readonly [Shop[0], typeof bags]} */ const parts = [cart(), bags];
  const full = (/** @type {Slices<typeof parts>} */ s) => s.cart.items.tea + s.cart.items.milk > 0;
  /** @type {Pick<EngineOptions<typeof parts>, 'derive'>} */
  const engine = { derive: (_, after) => full(after) === after.bags.held ? [] : [['bags:turn']] };
  const g = explore(parts, { engine, always: s => full(s) === s.bags.held });
  assert.equal(g.broken, null);
  assert.equal(g.states.length, 16);
  const e = createEngine({ parts, ...engine }), start = e.slices;
  assert.ok(e.run('cart:put', { id: 'tea', n: 1 }).ok);
  assert.equal(e.slices.bags.held, true);
  assert.ok(e.run('undo').ok);
  assert.deepEqual(e.slices, start);
});

test('a rule whose own doing asks for more is found by a proof', () => {
  /** @typedef {{ x: number, y: number, z: number }} Three */
  /** @type {Part<Three, 'a'>} */
  const part = { name: 'a', state: { x: 0, y: 0, z: 0 }, commands: Object.fromEntries(/** @type {const} */ (['x', 'y', 'z']).map(k => /** @type {[string, Command<Three, { v: number }>]} */ ([k, { doc: 'Sets ' + k, input: { type: 'object', properties: { v: { enum: [0, 1] } }, required: ['v'] },
    does: (c, a) => ({ set: { [k]: a.v }, back: [[k, { v: c.state[k] }]] }) }]))) };
  /** @param {keyof Three} a @param {keyof Three} b @returns {(w: Slices<[typeof part]>, n: Slices<[typeof part]>) => Call[]} */
  const from = (a, b) => (w, n) => w.a[a] === n.a[a] ? [] : [['a:' + b, { v: n.a[a] }]], one = from('x', 'y'), two = from('y', 'z');
  const short = explore([part], { engine: { derive: (w, n) => [...one(w, n), ...two(w, n)] } });
  assert.match(JSON.stringify(short.broken), /derive/);
  const all = explore([part], { engine: { derive: (w, n) => w.a.x !== n.a.x ? [...one(w, n), ['a:z', { v: n.a.x }]] : two(w, n) } });
  assert.equal(all.broken, null);
});
