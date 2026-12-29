// A post office. At first you need a stamp. Then postage is included. Can a parcel still go?
import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, createEngine, createHand, createHelp, part, rehearse, sheet } from '../index.js';
import * as sub from 'command-graph/rehearse';
/** @import { Player, Task } from '../index.js' */
/** @typedef {ReturnType<typeof post>} Office the stage */

/** @type {Task<{ stamp: boolean, sent: string }>[]} */
const tasks = ['letter', 'parcel'].map(name => ({
  name, ask: 'Send a ' + name, held: name === 'parcel', done: w => w.sent === name || 'Still here',
}));

function post(included = false, broken = false) {
  const office = part({ name: 'post', state: { stamp: false, sent: '' }, commands: {
    stamp: { doc: 'Buy a stamp', does: () => ({ set: { stamp: true } }) },
    send: { doc: 'Send one item', input: { type: 'object', properties: {
      item: { enum: ['letter', 'parcel'] }, express: { type: 'boolean', default: false },
    }, required: ['item'] }, examples: [{ say: 'Post a letter', args: { item: 'letter' } }],
    can: (c, a) => broken && a.item === 'parcel' ? 'Too big' : included || c.state.stamp || 'No stamp',
    needs: () => included ? [] : [['stamp']], does: (_, a) => ({ set: { sent: a.item } }) },
    sort: { doc: 'Private sorting', touch: 'inner', does: () => ({}) },
  } });
  const graph = createEngine({ parts: [office], now: () => 0 });
  const help = createHelp(graph), hand = createHand({ heard: graph.heard });
  let top = 0;
  hand.put('stamps', {
    box: () => ({ x: 0, y: 0, w: 40, h: 40 }), point: () => ({ x: 20, y: 100 - top }),
    scroll: (_, y) => { top += y; }, down: () => graph.run('post:stamp'),
  });
  for (const { name } of tasks) hand.put(name, {
    box: () => ({ x: 80, y: 0, w: 40, h: 40 }), down: () => graph.run('post:send', { item: name }),
  });
  return { graph, help, hand, world: () => graph.slices.post, close() { hand.close(); help.close(); graph.close(); } };
}

/** @type {Player<Office>[]} */
const players = [
  { name: 'pointer', play(task, { hand, help }) {
    assert.deepEqual(task, { name: task.name, ask: 'Send a ' + task.name });
    hand.press(task.name);
    if (help.next()[0]?.command === 'post:stamp') {
      hand.reach('stamps', null); hand.press('stamps'); hand.press(task.name);
      return { wishes: [{ step: 1, wish: 'Include postage' }] };
    }
    return undefined;
  } },
  { name: 'script', async play({ name }, { graph }) {
    await Promise.resolve();
    const send = () => graph.run('post:send', { item: name });
    if (!send().ok) { graph.run('post:stamp'); send(); }
  } },
];
const round = (/** @type {Parameters<typeof post>} */ ...args) => rehearse({ tasks, players, stage: () => post(...args) });

test('a fresh stage for each try, and help as it was at each step', async () => {
  const r = await round(), [a, b] = r.takes; assert(a && b);
  assert.deepEqual(r, await round());
  assert.deepEqual(r.table.map(t => [t.task, t.player, t.held, t.done, t.steps]), [
    ['letter', 'pointer', false, true, 3], ['letter', 'script', false, true, 3],
    ['parcel', 'pointer', true, true, 3], ['parcel', 'script', true, true, 3],
  ]);
  assert.deepEqual(a.steps.map(q => q.command), ['post:send', 'post:stamp', 'post:send']);
  assert.equal(a.steps[0]?.next?.[0]?.command, 'post:stamp');
  assert.deepEqual(a.refused, [{ command: 'post:send', why: 'No stamp', answered: true }]);
  assert.deepEqual(a.silent, [2, 3]);
  assert.deepEqual(a.wishes, [{ step: 1, wish: 'Include postage' }]);
  assert.deepEqual(a.log?.map(q => q.hand), ['press', 'scroll', 'press', 'press']);
  assert.equal(a.friction?.scrolls, 1);
  assert.equal(a.friction?.travel, 240);
  assert.equal(b.friction?.motions, 0);
});

test('compare by name, in either order, leaving the held task out of the costs', async () => {
  const before = await round(), after = await rehearse({ tasks, players: players.toReversed(), stage: () => post(true) });
  const better = compare(before, after);
  assert.equal(better.worse, false);
  assert.deepEqual(better.longer, []);
  assert.ok(better.shorter.every(q => q.task === 'letter'));
  assert.deepEqual(better.shorter.filter(q => q.measure === 'steps'), players.map(p =>
    ({ task: 'letter', player: p.name, measure: /** @type {const} */ ('steps'), before: 3, after: 1 })));
  assert.deepEqual(better.shorter.find(q => q.measure === 'motions'),
    { task: 'letter', player: 'pointer', measure: 'motions', before: 4, after: 1 });
  assert.ok(compare(after, before).longer.some(q => q.measure === 'scrolls' && q.after === 1));
});

test('a loss on the held task outweighs a shorter way through the other', async () => {
  const before = await round(), after = await round(true, true), change = compare(before, after);
  assert.ok(change.shorter.length);
  assert.equal(change.worse, true);
  assert.deepEqual(change.lost, players.map(p => ({ task: 'parcel', player: p.name })));
  assert.deepEqual(compare(after, before).gained, change.lost);
  const t = after.takes[2]; assert(t);
  assert.equal(t.missing, 'Still here');
  assert.deepEqual(t.refused, [{ command: 'post:send', why: 'Too big', answered: false }]);
  assert.deepEqual(t.silent, [1]);
});

test('a player that throws leaves its work, closes the stage and lets the next play', async () => {
  let closed = 0;
  /** @type {Player<Office>} */ const stops = { name: 'stops', async play(_, s) { s.hand.press('letter'); throw Error('stuck'); } };
  const r = await rehearse({ tasks, players: [stops, ...players.slice(1)], async stage() {
    const s = post();
    return { ...s, async close() { await Promise.resolve(); s.close(); ++closed; } };
  } });
  assert.equal(closed, 4);
  assert.deepEqual(r.takes.map(t => t.done), [false, true, false, true]);
  const [t] = r.takes; assert(t);
  assert.deepEqual([t.error, t.steps.length, t.refused.length, t.friction?.motions], ['stuck', 1, 1, 1]);
});

test('a registry and heard suffice, without a hand or help', async () => {
  const r = await rehearse({ tasks, players: [{ name: 'one', play(_, s) {
    const args = { item: 'letter' };
    s.run('post:send', args);
    args.item = 'parcel';
    s.run('post:send', args);
  } }],
    stage() {
      const graph = createEngine({ parts: [], now: () => 0 });
      return { registry: graph.registry, heard: graph.heard, run: graph.run,
        world: () => graph.slices, close: () => graph.close() };
    } });
  const [t] = r.takes, [row] = r.table; assert(t && row);
  assert.deepEqual(t.steps.map(q => q.args), [{ item: 'letter' }, { item: 'parcel' }]);
  assert.deepEqual(t.silent, []);
  assert.equal(row.silent, undefined);
  assert.equal(t.friction, undefined);
});

test('the guest gets the public commands, choices and examples, from either entry point', () => {
  const s = post(), text = sheet(s.graph);
  assert.equal(sub.rehearse, rehearse);
  assert.equal(sub.compare, compare);
  assert.equal(sub.sheet(s.graph.registry), text);
  assert.match(text, /post:stamp  Buy a stamp/);
  assert.match(text, /post:send  Send one item/);
  assert.match(text, /item "letter" \| "parcel"/);
  assert.match(text, /express\? .*boolean/);
  assert.match(text, /Post a letter  {"item":"letter"}/);
  assert.doesNotMatch(text, /sort|Private|=>|No stamp|does|state/);
  s.close();
});

test('a step that no hint named is told, and the hints are read again when it all has settled', async () => {
  /** @type {(() => void) | undefined} */ let over;
  let there = false;
  const list = part({ name: 'list', state: { at: 0 }, hints: () => there ? [{ command: 'open', ask: ['n'], why: 'It is here' }] : [],
    commands: { look: { doc: 'Looks', does: c => ({ set: { at: c.state.at + 1 } }) },
      open: { doc: 'Opens', input: { type: 'object', properties: { n: { type: 'integer' } }, required: ['n'] }, does: (_, a) => ({ set: { at: a.n } }) } } });
  const stage = () => {
    const graph = createEngine({ parts: [list], now: () => 0 });
    return { graph, help: createHelp(graph), world: () => graph.slices, settled(/** @type {() => void} */ f) { over = f; return () => { over = undefined; }; }, close: () => graph.close() };
  };
  /** @type {Player<ReturnType<typeof stage>>} */ const waits = { name: 'waits', play(_, { graph }) { graph.run('list:look'); there = true; over?.(); graph.run('list:open', { n: 9 }); graph.run('list:look'); } };
  const r = await rehearse({ tasks: [{ name: 'one', ask: 'Open it', done: () => true }], players: [waits], stage });
  const [t] = r.takes, [row] = r.table; assert(t && row);
  assert.deepEqual([t.error, t.silent, t.unsaid, row.unsaid, over], [undefined, [], [3], 1, undefined]);
});
