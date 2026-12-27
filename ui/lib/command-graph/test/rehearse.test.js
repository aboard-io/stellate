// A post office. At first you need a stamp. Then postage is included. Can a parcel still go?
import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, createEngine, createHand, createHelp, rehearse, sheet } from '../index.js';
import * as sub from 'command-graph/rehearse';

const tasks = ['letter', 'parcel'].map(name => ({
  name, ask: 'Send a ' + name, held: name === 'parcel', done: w => w.sent === name || 'Still here',
}));

function post(included = false, broken = false) {
  const part = { name: 'post', state: { stamp: false, sent: '' }, commands: {
    stamp: { doc: 'Buy a stamp', does: () => ({ set: { stamp: true } }) },
    send: { doc: 'Send one item', input: { type: 'object', properties: {
      item: { enum: ['letter', 'parcel'] }, express: { type: 'boolean', default: false },
    }, required: ['item'] }, examples: [{ say: 'Post a letter', args: { item: 'letter' } }],
    can: (c, a) => broken && a.item === 'parcel' ? 'Too big' : included || c.state.stamp || 'No stamp',
    needs: () => included ? [] : [['stamp']], does: (_, a) => ({ set: { sent: a.item } }) },
    sort: { doc: 'Private sorting', touch: 'inner', does: () => ({}) },
  } };
  const graph = createEngine({ parts: [part], now: () => 0 });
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

const players = [
  { name: 'pointer', play(task, { hand, help }) {
    assert.deepEqual(task, { name: task.name, ask: 'Send a ' + task.name });
    hand.press(task.name);
    if (help.next()[0]?.command === 'post:stamp') {
      hand.reach('stamps'); hand.press('stamps'); hand.press(task.name);
      return { wishes: [{ step: 1, wish: 'Include postage' }] };
    }
  } },
  { name: 'script', async play({ name }, { graph }) {
    await Promise.resolve();
    const send = () => graph.run('post:send', { item: name });
    if (!send().ok) { graph.run('post:stamp'); send(); }
  } },
];
const round = (...args) => rehearse({ tasks, players, stage: () => post(...args) });

test('a fresh stage for each try, and help as it was at each step', async () => {
  const r = await round(), [a, b] = r.takes;
  assert.deepEqual(r, await round());
  assert.deepEqual(r.table.map(t => [t.task, t.player, t.held, t.done, t.steps]), [
    ['letter', 'pointer', false, true, 3], ['letter', 'script', false, true, 3],
    ['parcel', 'pointer', true, true, 3], ['parcel', 'script', true, true, 3],
  ]);
  assert.deepEqual(a.steps.map(q => q.command), ['post:send', 'post:stamp', 'post:send']);
  assert.equal(a.steps[0].next[0].command, 'post:stamp');
  assert.deepEqual(a.refused, [{ command: 'post:send', why: 'No stamp', answered: true }]);
  assert.deepEqual(a.silent, [2, 3]);
  assert.deepEqual(a.wishes, [{ step: 1, wish: 'Include postage' }]);
  assert.deepEqual(a.log.map(q => q.hand), ['press', 'scroll', 'press', 'press']);
  assert.equal(a.friction.scrolls, 1);
  assert.equal(a.friction.travel, 240);
  assert.equal(b.friction.motions, 0);
});

test('compare by name, in either order, leaving the held task out of the costs', async () => {
  const before = await round(), after = await rehearse({ tasks, players: players.toReversed(), stage: () => post(true) });
  const better = compare(before, after);
  assert.equal(better.worse, false);
  assert.deepEqual(better.longer, []);
  assert.ok(better.shorter.every(q => q.task === 'letter'));
  assert.deepEqual(better.shorter.filter(q => q.measure === 'steps'), players.map(p =>
    ({ task: 'letter', player: p.name, measure: 'steps', before: 3, after: 1 })));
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
  const t = after.takes[2];
  assert.equal(t.missing, 'Still here');
  assert.deepEqual(t.refused, [{ command: 'post:send', why: 'Too big', answered: false }]);
  assert.deepEqual(t.silent, [1]);
});

test('a player that throws leaves its work, closes the stage and lets the next play', async () => {
  let closed = 0;
  const stops = { name: 'stops', async play(_, s) { s.hand.press('letter'); throw Error('stuck'); } };
  const r = await rehearse({ tasks, players: [stops, players[1]], async stage() {
    const s = post();
    return { ...s, async close() { await Promise.resolve(); s.close(); ++closed; } };
  } });
  assert.equal(closed, 4);
  assert.deepEqual(r.takes.map(t => t.done), [false, true, false, true]);
  const [t] = r.takes;
  assert.deepEqual([t.error, t.steps.length, t.refused.length, t.friction.motions], ['stuck', 1, 1, 1]);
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
  assert.deepEqual(r.takes[0].steps.map(q => q.args.item), ['letter', 'parcel']);
  assert.deepEqual(r.takes[0].silent, []);
  assert.equal(r.table[0].silent, undefined);
  assert.equal(r.takes[0].friction, undefined);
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
