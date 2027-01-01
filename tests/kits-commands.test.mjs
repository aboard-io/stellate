// The commands of the kits' parts, by command-graph's own checks: each can be reached and does what it offers, and can be
// found by the words people use.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEngine, createHelp, explore, fuzz, sweep } from '../kits/command-kit/index.mjs';
import { defineEffectLab } from '../kits/effect-kit/index.mjs';
import { createModPart } from '../kits/mod-kit/index.mjs';
import { createRoomPart } from '../kits/room-kit/index.mjs';
import { createQuartetPart } from '../kits/song-kit/index.mjs';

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
