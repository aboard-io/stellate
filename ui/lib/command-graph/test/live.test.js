// @ts-check
// An app that keeps its own stores: a document, and where one is in it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createCommandMap, createHelp, createLive, FaultError, judge, manners, stepOf, store, sweep } from '../index.js';
/** @import { LiveOptions } from '../index.js' */

/** @param {Partial<LiveOptions>} [more] */
function app(more = {}) {
  const doc = store({ name: 'plan', lines: ['a'] }), view = store({ at: 0 }), printed = /** @type {string[]} */ ([]), past = /** @type {any[]} */ ([]);
  const e = createLive({ holds: { doc, view: { ...view, passing: true } }, context: () => ({ doc: doc.get(), view: view.get() }),
    write: changes => { if (changes.includes('bad')) return 'The document does not take it'; past.push(doc.get()); doc.put({ ...doc.get(), lines: [...doc.get().lines, ...changes.map(String)] }); return ''; }, ...more });
  e.add('doc', {
    add: { doc: 'Add a line', label: 'Add', input: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] }, examples: [{ say: 'a line', args: { text: 'x' } }], acts: (_, a) => [a.text] },
    clear: { doc: 'Take all lines away', can: c => c.doc.lines.length > 0 || 'It is empty', needs: () => [['doc:add', { text: 'x' }]], keys: 'X', asks: (_, _a, how) => how.confirmed ? null : 'Sure?', acts: () => { doc.put({ ...doc.get(), lines: [] }); } },
    print: { doc: 'Print it', outside: 'it goes to the printer', acts: async c => { await null; printed.push(c.doc.name); return 'sent'; } },
    burst: { doc: 'Break', acts: () => { throw Error('snap'); } },
    both: { doc: 'Add two lines', acts: () => { e.run('doc:add', { text: '1' }); e.run('doc:add', { text: '2' }); } },
  });
  e.add('go', { to: { doc: 'Go to a line', goes: true, input: { type: 'object', properties: { n: { type: 'integer' } }, required: ['n'] }, acts: (_, a) => { view.put({ at: a.n }); } } });
  return { e, doc, view, printed, past };
}

test('a command acts on the stores, and says what came of it', () => {
  const { e, doc } = app();
  assert.deepEqual(e.run('doc:add', { text: 'b' }), { ok: true, changed: true, gave: ['b'] });
  assert.deepEqual(doc.get().lines, ['a', 'b']);
  assert.deepEqual(e.run('go:to', { n: 1 }), { ok: true, changed: false });
  assert.deepEqual(e.run('doc:add', { text: 'bad' }), { ok: false, why: 'The document does not take it', changed: false });
  assert.match(e.run('doc:ad').why ?? '', /There is no command doc:ad. Did you mean doc:add\?/);
  assert.match(e.run('doc:add').why ?? '', /"text" is missing/);
  assert.match(e.run('doc:add', { text: 'b', n: 1 }).why ?? '', /There is no "n"/);
  assert.equal(e.times.get('doc:add'), 2);
});
test('what asks first is done when it is answered, and not before', () => {
  /** @type {(() => unknown) | null} */ let yes = null;
  const { e, doc } = app({ ask: (q, go) => { assert.equal(q, 'Sure?'); yes = () => go(undefined, { confirmed: true }); } });
  /** @type {string[]} */ const heard = []; e.heard(q => { heard.push(q.command); });
  assert.deepEqual(e.run('doc:clear'), { ok: true, asked: true, changed: false });
  assert.deepEqual([doc.get().lines, heard], [['a'], []]);
  /** @type {any} */ (yes)();
  assert.deepEqual([doc.get().lines, heard], [[], ['doc:clear']]);
  assert.deepEqual(e.run('doc:clear'), { ok: false, why: 'It is empty', changed: false });
  assert.match(app().e.run('doc:clear').why ?? '', /nobody here to answer/);
});
test('one that waits is heard when it has ended, and one that throws is a fault with a reason', async () => {
  const { e, printed } = app(), heard = /** @type {unknown[]} */ ([]);
  e.heard(q => { heard.push([q.command, q.ok]); });
  const r = e.run('doc:print');
  assert.deepEqual(heard, []);
  assert.deepEqual(await r.waits, { ok: true, changed: false, gave: 'sent' });
  assert.deepEqual([heard, printed], [[['doc:print', true]], ['plan']]);
  const b = e.run('doc:burst');
  assert.deepEqual([b.ok, b.why], [false, 'doc:burst could not be done: snap']);
  assert.equal(e.faults[0]?.code, 'command.throws');
});
test('what a command runs of others is its own affair, and what is said is its answer', () => {
  const { e } = app(), heard = /** @type {string[]} */ ([]);
  e.heard(q => { heard.push(q.command + (q.said ?? '')); });
  e.run('doc:both');
  assert.deepEqual(heard, ['doc:both']);
  e.add('doc', { speak: { doc: 'Say hello', acts: () => { e.said('Hello'); } } });
  assert.equal(e.run('doc:speak').said, 'Hello');
  assert.equal(e.said('to nobody'), false);
});
test('what is only tried is put back, and what reaches outside is not tried', () => {
  const { e, doc, view, printed } = app(), was = doc.get(), heard = /** @type {string[]} */ ([]);
  e.heard(q => { heard.push(q.command); });
  const p = e.preview('doc:add', { text: 'b' });
  assert.deepEqual([p.ok, p.changes.map(c => c.part + c.path)], [true, ['doc/lines']]);
  assert.equal(doc.get(), was);
  assert.match(e.preview('doc:print').why ?? '', /cannot be only tried: it goes to the printer/);
  const there = e.from({ doc: { name: 'x', lines: [] }, view: { at: 4 } });
  assert.equal(there.can('doc:clear'), 'It is empty');
  assert.equal(there.aside?.('doc:add', { text: 'z' })?.can('doc:clear'), true);
  assert.deepEqual([doc.get(), view.get().at, printed, heard, e.log.length], [was, 0, [], [], 0]);
});
test('help, a map and a sweep take it as it is', () => {
  const { e, doc } = app(), was = doc.get();
  assert.equal(createHelp(e).find('line')[0]?.id.startsWith('doc:'), true);
  assert.deepEqual(createCommandMap(e, { placements: [{ key: 'a', command: 'doc:add' }] }).read().map(i => [i.label, i.enabled]), [['Add', false]]);
  const s = sweep(e, { only: id => !/print|burst/.test(id), maxStates: 20, maxDepth: 2 });
  assert.deepEqual([s.unreached, s.defects], [[], []]);
  assert.equal(doc.get(), was);
});
test('a key goes to the page first, and the same key twice is found', () => {
  const { e } = app();
  e.add('list', { next: { doc: 'Next', page: 'list', keys: 'X', acts: () => 1 } });
  assert.deepEqual([e.forKey('X', 'list')?.id, e.forKey('X', 'other')?.id, e.forKey('Q')], ['list:next', 'doc:clear', null]);
  assert.deepEqual(e.lint().map(f => [f.code, f.at]), [['key.shadow', 'list:next']]);
  e.add('list', { next: { doc: 'Next', page: 'list', keys: 'X', shadows: ['doc:clear'], acts: () => 1 } }, { again: true });
  assert.deepEqual(e.lint(), []);
  e.add('list', { last: { doc: '', page: 'list', keys: 'X', shadows: ['doc:clear'], examples: [{ say: 'x', args: { q: 1 } }], spares: ['doc:ad'], acts: () => 1 } });
  assert.deepEqual(e.lint().map(f => f.code), ['command.doc', 'command.examples', 'command.spares', 'key.twice']);
});
test('a command that is there, one with no acts() and an unknown word are refused as they are added', () => {
  const { e } = app(), n = e.registry.commands.size;
  assert.throws(() => e.add('doc', { add: { doc: 'x', acts: () => 1 } }), FaultError);
  assert.throws(() => e.add('doc', { more: /** @type {any} */ ({ doc: 'x' }) }), /no acts/);
  assert.throws(() => e.add('doc', { more: /** @type {any} */ ({ doc: 'x', acts: () => 1, exampels: [] }) }), /examples/);
  assert.equal(e.registry.commands.size, n);
});
test('the words of a command may wait until they are needed', () => {
  const { e } = app(); let read = 0;
  e.add('doc', { late: { get doc() { ++read; return 'Later'; }, acts: () => 1 } });
  e.run('doc:late');
  assert.equal(read, 0);
});
test('manners: each says what it is for', () => {
  const broke = (/** @type {Partial<import('../index.js').RuleStep>} */ s) => judge(manners, stepOf(s)).map(r => r.id);
  assert.deepEqual(broke({ ok: false }), ['no-with-a-reason', 'offered-is-done']);
  assert.deepEqual(broke({ said: 'Done' }), []);
  assert.deepEqual(broke({}), ['never-silent']);
});

test('a door to the world is shut while a command is only tried, and one that does not say so is told of', () => {
  /** @type {any[]} */ const faults = []; let n = 0;
  const c = createLive({ holds: { doc: store({ a: 1 }) }, context: () => ({}), fault: f => faults.push(f), light: w => w === 'a note', ask: () => { n += 100; } });
  c.add('x', { ring: { doc: 'Ring the bell', acts: () => { if (!c.reaches('the bell')) n++; } }, sure: { doc: 'Ask first', asks: (_, a) => a.yes ? null : {}, acts: () => {} } });
  assert.equal(c.preview('x:ring').ok, true);
  assert.equal(n, 0);
  assert.deepEqual(faults.map(f => f.code), ['command.outside']);
  assert.match(faults[0].found, /the bell/);
  c.add('y', { beep: { doc: 'Beep', acts: () => { if (!c.reaches('a note')) n++; } }, slow: { doc: 'Wait', acts: async () => 1 } });
  assert.deepEqual(c.preview('y:beep').reached, ['a note']);
  assert.equal(faults.length, 1, 'a note is no loss');
  assert.match(c.preview('y:slow').why, /waits for something/);
  assert.match(faults[1].found, /waits for something/);
  assert.equal(c.preview('x:sure').ok, false);
  assert.equal(n, 0, 'nobody was asked');
  c.run('x:ring'); assert.equal(n, 1);
});
