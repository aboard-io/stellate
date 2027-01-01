// @ts-check
import assert from 'node:assert/strict';
import test from 'node:test';
import { createEngine, explore, fuzz, goalPaths, part, sweep } from '../index.js';

const set = (/** @type {import('../index.js').JsonObject} */ state) => () => ({ set: state });

/** A lock with a key, and a pick that leaves it exactly as the key does. */
const lock = part({
  name: 'lock',
  state: { ready: false, open: false },
  commands: {
    key: { doc: 'Take the key', can: c => !c.state.ready || 'It is ready', does: set({ ready: true }) },
    pick: { doc: 'Take a pick', can: c => !c.state.ready || 'It is ready', does: set({ ready: true }) },
    open: { doc: 'Open it', can: c => c.state.ready || 'It is not ready', does: set({ open: true }) },
  },
});
const rule = /** @type {const} */ ({ id: 'key-first', kind: 'before', step: 'open', by: 'lock:key' });
const node = (/** @type {{ lock: { open: boolean } }} */ s) => (s.lock.open ? 'open' : 'shut');

test('explore asks a rule of every way to a state, not only of the one found first', () => {
  const g = explore([lock], { node, trace: [rule] });
  assert.match(g.broken?.why ?? '', /key-first/);
  assert.deepEqual(g.broken?.way.map(s => s.command), ['lock:pick', 'lock:open']);
  assert.equal(explore([lock], { node, trace: [rule], only: c => c !== 'lock:pick' }).broken, null);
});

test('a rule does not change the states and steps that explore gives', () => {
  const plain = explore([lock], { node }), ruled = explore([lock], { node, trace: [{ kind: 'never', step: 'open', forbidden: 'shut' }] });
  assert.equal(ruled.broken, null);
  assert.deepEqual([ruled.states, ruled.steps, ruled.stuck, ruled.whole], [plain.states, plain.steps, plain.stuck, plain.whole]);
});

test('explore finds a deadline that only a longer way misses', () => {
  const desk = part({
    name: 'desk',
    state: { at: 'new', late: false },
    commands: {
      ask: { doc: 'Ask', can: c => c.state.at === 'new' || 'Asked', does: set({ at: 'asked' }) },
      wait: { doc: 'Wait', can: c => c.state.at === 'asked' || 'Nothing to wait for', does: () => ({ set: {} }) },
      reply: { doc: 'Reply', can: c => c.state.at === 'asked' || 'Nothing to reply to', does: set({ at: 'done' }) },
    },
  });
  const g = explore([desk], { node: s => s.desk.at, trace: [{ id: 'soon', kind: 'within', step: 'asked', targets: ['done'], within: 2 }] });
  assert.match(g.broken?.why ?? '', /soon/);
  assert.deepEqual(g.broken?.way.map(s => s.command), ['desk:ask', 'desk:wait', 'desk:wait']);
});

test('fuzz starts again as often as it is asked to', () => {
  const o = { node, trace: [rule], steps: 20 };
  const one = Array.from({ length: 16 }, (_, i) => fuzz([lock], { ...o, seed: i + 1 }));
  assert.ok(one.some(f => !f.broken) && one.some(f => f.broken), 'one walk finds it or not, by its seed');
  const first = one.findIndex(f => f.broken), all = fuzz([lock], { ...o, seed: 1, walks: 16 });
  assert.deepEqual(all.broken, one[first]?.broken ?? null);
  assert.equal(fuzz([lock], { steps: 20, walks: 3 }).tried, 60);
});

const lamp = part({
  name: 'lamp',
  state: { color: 'white', on: false, dusted: false },
  commands: {
    color: { doc: 'Choose a color', input: { type: 'string', enum: ['white', 'red'] }, does: (_c, a) => ({ set: { color: a } }) },
    light: { doc: 'Light it', can: c => !c.state.on || 'It is lit', does: set({ on: true }) },
    dust: { doc: 'Dust it', can: c => !c.state.dusted || 'It is clean', does: set({ dusted: true }) },
  },
});

test('goalPaths tries the choices of an input that has no examples', () => {
  const [way] = goalPaths(createEngine({ parts: [lamp] }), s => s['lamp']?.['color'] === 'red');
  assert.deepEqual(way?.steps, [['lamp:color', 'red']]);
});

test('goalPaths gives other ways, not the same way with idle steps in it', () => {
  const ways = goalPaths(createEngine({ parts: [lamp] }), s => s['lamp']?.['on'] === true, { most: 3 });
  assert.deepEqual(ways.map(w => w.steps), [[['lamp:light', {}]]]);
  const both = goalPaths(createEngine({ parts: [lock] }), s => s['lock']?.['open'] === true, { most: 3 });
  assert.deepEqual(both.map(w => w.steps.map(c => c[0])).sort(), [['lock:key', 'lock:open'], ['lock:pick', 'lock:open']]);
});

test('goalPaths gives the cheapest way first where steps weigh differently', () => {
  const ways = goalPaths(createEngine({ parts: [lock] }), s => s['lock']?.['open'] === true, { most: 1, weight: c => (c[0] === 'lock:key' ? 5 : 1) });
  assert.deepEqual(ways.map(w => [w.cost, w.steps.map(c => c[0])]), [[2, ['lock:pick', 'lock:open']]]);
});

test('sweep hears a command that only speaks, wherever it is reached', () => {
  const door = part({
    name: 'door',
    state: { shut: true },
    commands: {
      open: { doc: 'Open', can: c => c.state.shut || 'It is open', does: set({ shut: false }) },
      greet: { doc: 'Greet', can: c => !c.state.shut || 'It is shut', does: () => ({ say: 'Hello' }) },
      shrug: { doc: 'Shrug', can: c => !c.state.shut || 'It is shut', does: () => ({}) },
    },
  });
  assert.deepEqual(sweep([door]).defects.map(d => [d.command, d.kind]), [['door:shrug', 'silent']]);
  assert.deepEqual(sweep(createEngine({ parts: [door] })).defects.map(d => [d.command, d.kind]), [['door:shrug', 'silent']]);
});
