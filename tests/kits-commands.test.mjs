// The commands of the kits' parts, by command-graph's own checks: each can be reached and does what it offers, and can be
// found by the words people use; what must come first does; and what people come to do is found, and its commands get there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEngine, createHelp, explore, fuzz, goalPaths, matchGoals, sweep } from '../kits/command-kit/index.mjs';
import { defineEffectLab } from '../kits/effect-kit/index.mjs';
import { createModPart, modGoals } from '../kits/mod-kit/index.mjs';
import { ROOM_GOALS, createRoomPart } from '../kits/room-kit/index.mjs';
import { QUARTET_GOALS, createQuartetPart } from '../kits/song-kit/index.mjs';

const lab = defineEffectLab({ id: 'fuzz', title: 'Fuzz', params: { drive: { label: 'Drive', min: 0, max: 3, def: 1 } },
  choices: { mode: { label: 'Mode', values: ['tape', 'valve'], def: 'tape' } } });
/** @type {[string, readonly import('../kits/command-kit/index.js').AnyPart[]][]} */
const parts = [['quartet', [createQuartetPart()]], ['room', [createRoomPart()]], ['mod', [createModPart()]], ['effect lab', [lab.toCommandPart()]]];

for (const [name, list] of parts) {
  test(`${name}: every command is reached, and does what it offers`, () => {
    const report = sweep(list, { maxStates: 24, maxDepth: 3 });
    assert.deepEqual(report.defects, []);
    assert.deepEqual(report.unreached, []);
  });
  test(`${name}: every command has an example that runs or says why, and words to find it by`, () => {
    const engine = createEngine({ parts: [...list] }), help = createHelp(engine);
    try {
      for (const { id, command } of new Set(engine.registry.commands.values())) {
        if (command.touch === 'inner' || id === 'undo' || id === 'redo') continue;
        assert(!command.input?.required?.length || command.examples?.length, id + ' has no example');
        for (const word of command.words ?? []) assert(help.find(word).some(f => f.id === id), `${id} is not found by "${word}"`);
        assert(command.words?.length, id + ' has no words');
      }
    } finally { engine.close(); }
  });
}

test('mod: a route and a drawn lane are there only once they were made, and the routes never pass their limit', () => {
  const part = createModPart({ sources: ['LFO1', 'LFO2'], targets: ['cutoff'], maxRoutes: 1 });
  /** @type {import('../kits/command-kit/index.js').WalkOptions<[typeof part]>} */
  const routes = { most: 120, words: { amt: [25, 50], bar: [0], val: [10], shape: [0, 1] }, node: ({ mod }) => `${mod?.routes.length} routes`,
    trace: [{ id: 'made first', kind: 'before', step: '1 routes', by: 'mod:wire' }, { id: 'the limit', kind: 'never', step: '1 routes', forbidden: '2 routes' }] };
  /** @type {import('../kits/command-kit/index.js').WalkOptions<[typeof part]>} */
  const lanes = { ...routes, node: ({ mod }) => mod?.lanes['cutoff']?.length ? 'drawn' : 'empty', trace: [{ id: 'drawn first', kind: 'before', step: 'drawn', by: 'mod:setLanePoint' }] };
  for (const o of [routes, lanes]) {
    assert.equal(explore([part], o).broken, null);
    const long = fuzz([part], { ...o, seed: 88, steps: 400 });
    assert.equal(long.broken, null); assert(long.tried > 100);
  }
  // (and the rules can fail: a route that was there from the start was never made)
  const made = { ...part, state: { ...part.state, routes: [{ src: 'LFO1', dst: 'cutoff', amt: 50 }] } };
  assert.match(String(explore([made], routes).broken?.why), /made first/);
});

test('what people come to do is found from their own words, and its commands get there', () => {
  const goals = [...QUARTET_GOALS, ...ROOM_GOALS, ...modGoals()], list = [createQuartetPart({ blend: { x: 0.5, y: 0.5 } }), createRoomPart(), createModPart()];
  /** @type {[string, string, number][]} */
  const asked = [['make it sound like a church', 'room:hall', 2], ['record it dry', 'room:close', 1],
    ['use my own recording', 'quartet:own', 1], ['solo one of them', 'quartet:solo', 1], ['add some wobble', 'mod:move', 1], ['fade in slowly', 'mod:fade', 2]];
  for (const [words, id, steps] of asked) {
    const goal = matchGoals(goals, words)[0]?.goal;
    assert.equal(goal?.id, id, words);
    if (!goal) continue;
    const engine = createEngine({ parts: list });
    try {
      const way = goalPaths(engine, goal, { most: 1, maxDepth: 3, maxStates: 400 })[0];
      assert.equal(way?.steps.length, steps, id);
      for (const [command, args] of way?.steps ?? []) assert(engine.run(command, args).ok, command);
      assert.deepEqual(goalPaths(engine, goal)[0]?.steps, [], id + ' is done');
    } finally { engine.close(); }
  }
});
