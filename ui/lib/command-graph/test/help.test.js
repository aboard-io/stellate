// What a person asks of a graph of commands: what is it called, what does it take, why not, how, and what now?
import assert from 'node:assert/strict';
import test from 'node:test';
import { FaultError, createEngine, createHelp, part, vouch } from '../index.js';
/** @import { Call, Command } from '../index.js' */

/** @param {number} minimum @param {number} maximum @returns {{ type: 'integer', minimum: number, maximum: number, description: string }} */
const int = (minimum, maximum) => ({ type: 'integer', minimum, maximum, description: 'How many' });
/** @typedef {Record<string, Command<{ open: boolean, n: number, paid: boolean }>>} More */
/** a shop: a door to open, a basket to fill one by one or all at once, and a till. lies: it says that what is not so is needed. more: commands beside its own
 * @param {{ lies?: boolean, more?: More }} [o] */
const shop = (o = {}) => { const own = part({ name: 'shop', state: { open: false, n: 0, paid: false }, hints: c => c.state.open && c.state.n === 3 && !c.state.paid ? [{ command: 'pay', why: 'The basket is full' }] : [], commands: {
  open: { doc: 'Opens the door', label: 'Open', words: ['enter', 'go in'], goes: true, can: c => !c.state.open || 'It is open', does: () => ({ set: { open: true } }), next: () => [{ command: 'fill', args: { n: 2 }, why: 'An empty basket pays nothing' }] },
  add: { doc: 'One more thing in the basket', label: 'Add', can: c => c.state.n < 3 && !c.state.paid || 'The basket is full', needs: () => o.lies ? [['open']] : [], does: c => ({ set: { n: c.state.n + 1 }, back: [['fill', { n: c.state.n }]] }) },
  fill: { doc: 'So many things in the basket', label: 'Fill', input: { type: 'object', properties: { n: int(0, 3) }, required: ['n'] }, spares: ['add'], examples: [{ say: 'a basket for a week', args: { n: 3 } }], can: (c, a) => c.state.n !== a.n && !c.state.paid || 'It is so already',
    does: (c, a) => ({ set: { n: a.n }, back: [['fill', { n: c.state.n }]] }) },
  pay: { doc: 'Pays for the basket', label: 'Pay', words: ['buy', 'checkout'], examples: [{ say: 'pay for all of it', args: {} }], can: c => !c.state.open ? 'The door is shut' : !c.state.n ? 'The basket is empty' : !c.state.paid || 'It is paid',
    needs: c => [.../** @type {Call[]} */ (c.state.open ? [] : [['open']]), .../** @type {Call[]} */ (c.state.n ? [] : [['fill', { n: 1 }]])], does: () => ({ set: { paid: true } }) },
} }); return { ...own, commands: { ...own.commands, ...o.more } }; };
/** @param {Parameters<typeof shop>[0]} [o] */
const start = o => { const e = createEngine({ parts: [shop(o)], now: () => 0 }); return { e, h: createHelp(e, { start: () => [{ command: 'shop:open', why: 'Begin at the door' }] }) }; };

test('found by its name, by what else it is called, by an example and with a slip of the pen', () => {
  const { h } = start(), first = (/** @type {string} */ q) => h.find(q)[0]?.id;
  assert.deepEqual(['pay', 'buy it', 'how do I check out', 'chekout', 'a basket for a week', 'enter the shop'].map(first), ['shop:pay', 'shop:pay', 'shop:pay', 'shop:pay', 'shop:fill', 'shop:open']);
  assert.deepEqual(h.find('zebra'), []); assert.deepEqual(h.find(''), []); assert.deepEqual(h.find('week')[0]?.example?.args, { n: 3 });
});
test('one command: what it takes, why not now, and what to do first', () => {
  const { e, h } = start(), a = h.about('shop:pay'); assert(a?.way);
  assert.deepEqual([a.can, a.why, a.way], [false, 'The door is shut', [['shop:open', {}], ['shop:fill', { n: 1 }]]]);
  assert.deepEqual(h.about('shop:fill')?.takes, [{ name: 'n', needed: true, says: 'How many', takes: 'integer from 0 to 3' }]); assert.equal(h.about('shop:none'), null);
  for (const [c, x] of a.way) e.run(c, x); assert.deepEqual(h.way('shop:pay'), []); assert.equal(e.run('shop:pay').ok, true); assert.equal(e.slices.shop.paid, true);
  assert.equal(h.way('shop:add'), null); // (paid: nothing leads back)
});
test('a way that nobody wrote down is found on the side, and nothing is changed', () => {
  const e = createEngine({ parts: [part({ name: 'lamp', state: { plug: false, on: false }, commands: { plug: { doc: 'In the wall', can: c => !c.state.plug || 'It is in', does: () => ({ set: { plug: true } }) }, on: { doc: 'Light', can: c => c.state.plug || 'There is no current', does: () => ({ set: { on: true } }) } } })] }), was = e.slices;
  assert.deepEqual(createHelp(e).way('lamp:on'), [['lamp:plug', {}]]); assert.equal(e.slices, was);
});
test('what now: at first, after a command, after a refusal, and after the same three times', () => {
  const { e, h } = start(), now = () => h.next().map(q => q.command);
  assert.deepEqual(now(), ['shop:open']);
  assert.equal(e.run('shop:pay').ok, false); assert.deepEqual([now()[0], h.next()[0]?.why], ['shop:open', 'Then Pay can be done']);
  e.run('shop:open'); assert.deepEqual(h.next(), [{ command: 'shop:fill', args: { n: 2 }, why: 'An empty basket pays nothing', label: 'Fill' }]);
  for (let i = 0; i < 3; ++i) e.run('shop:add');
  assert.deepEqual(h.next().map(q => [q.command, q.why]), [['shop:fill', 'It does 3 of those at once'], ['shop:pay', 'The basket is full']]);
  const full = h.next()[1]; assert(full); h.hush(full); assert.deepEqual(now(), ['shop:fill']);
  e.run('shop:by'); assert.equal(h.next()[0]?.why, 'There is no command shop:by');
});
test('where the work went', () => {
  const { e, h } = start(); e.run('shop:pay'); e.run('shop:open'); for (let i = 0; i < 3; ++i) e.run('shop:add'); e.run('undo'); e.run('shop:fill', { n: 1 });
  assert.deepEqual(h.friction(), { asked: 7, made: 4, went: 1, refused: 1, nothing: 0, back: 1, given: 1, why: { 'shop:pay: The door is shut': 1 }, again: [{ command: 'shop:add', times: 3, instead: ['shop:fill'] }] });
});
test('the help is proven: every hint can be done, and what is needed is enough', () => {
  assert.deepEqual(vouch([shop()]), { whole: true, wrong: [] });
  const wrong = (/** @type {More} */ more) => vouch([shop({ more })]).wrong.join('; '), idle = { doc: 'x', does: () => ({}) };
  assert.match(wrong({ odd: { ...idle, next: () => [{ command: 'fill', args: { n: 9 }, why: 'More' }] } }), /shop:odd has a hint to shop:fill .* that can never be done: .*from 0 to 3/);
  assert.match(wrong({ odd: { ...idle, next: () => [{ command: 'gone', why: 'y' }] } }), /which is no command/);
  assert.match(wrong({ odd: { ...idle, can: () => 'Never', examples: [{ say: 'try it', args: {} }], needs: () => [['open']] } }), /needs open, and then it cannot be done.*can be done in no state: try it/);
  assert.throws(() => createEngine({ parts: [shop({ more: { odd: { ...idle, examples: [{ say: 'x', args: { n: 1 } }] } } })] }), FaultError);
});
test('a hint that was read and passed over makes room, and comes back when it is true again', () => {
  const desk = part({ name: 'desk', state: { n: 0, dust: true }, hints: c => c.state.dust ? [{ command: 'wipe', why: 'There is dust' }] : [], commands: {
    write: { doc: 'One more page', does: c => ({ set: { n: c.state.n + 1 } }) }, wipe: { doc: 'Wipes the desk', can: c => c.state.dust || 'It is clean', does: () => ({ set: { dust: false } }) },
    spill: { doc: 'Dust again', does: () => ({ set: { dust: true } }) }, look: { doc: 'Looks', goes: true, does: () => ({}) } } });
  const e = createEngine({ parts: [desk], now: () => 0 }), h = createHelp(e), says = () => h.next().map(q => q.command);
  assert.deepEqual(says(), ['desk:wipe']);
  for (let i = 0; i < 9; ++i) { e.run('desk:look'); assert.deepEqual(says(), ['desk:wipe'], 'only looking about is no answer'); }
  for (const want of [1, 1, 0, 0]) { e.run('desk:write'); assert.equal(says().length, want); }
  e.run('desk:wipe'); assert.deepEqual(says(), []); e.run('desk:spill'); assert.deepEqual(says(), ['desk:wipe']);
});
test('to look at what help would say is not to read it', () => {
  const desk = part({ name: 'desk', state: { n: 0 }, hints: () => [{ command: 'wipe', why: 'There is dust' }], commands: {
    write: { doc: 'One more page', does: c => ({ set: { n: c.state.n + 1 } }) }, wipe: { doc: 'Wipes the desk', does: () => ({}) } } });
  const e = createEngine({ parts: [desk], now: () => 0 }), h = createHelp(e);
  for (let i = 0; i < 9; ++i) { assert.equal(h.next({ peek: true }).length, 1); e.run('desk:write'); }
  assert.equal(h.next().length, 1);
});

test('what was done just now is offered again only by its own `next`', () => {
  const row = part({ name: 'row', state: { at: 0 }, hints: c => c.state.at ? [{ command: 'start', why: 'From the start' }] : [],
    commands: { start: { doc: 'Starts', does: () => ({ set: { at: 1 } }) },
      on: { doc: 'Goes on', can: c => c.state.at < 3 || 'It is the last', does: c => ({ set: { at: c.state.at + 1 } }), next: c => [{ command: 'on', why: `After ${c.state.at}` }] } } });
  const e = createEngine({ parts: [row], now: () => 0 }), help = createHelp(e), says = () => help.next().map(h => h.why);
  e.run('row:start'); assert.deepEqual(says(), []);
  e.run('row:on'); assert.deepEqual(says(), ['After 2', 'From the start']);
  e.run('row:on'); assert.deepEqual(says(), ['From the start']);
});
