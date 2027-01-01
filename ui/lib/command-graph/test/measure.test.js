// @ts-check
import assert from 'node:assert/strict';
import test from 'node:test';
import { components, explore, measure, part } from '../index.js';

test('components computes iterative Tarjan SCCs even on deep chains', () => {
  const n = 2000;
  const vertices = Array.from({ length: n }, (_, i) => `v${i}`);
  const edges = Array.from({ length: n - 1 }, (_, i) => ({ id: `e${i}`, from: `v${i}`, to: `v${i + 1}` }));
  const comps = components({ vertices, edges });
  assert.equal(comps.length, n);
  // Reverse topological order: sink v1999 comes before v0.
  assert.deepEqual(comps[0], [`v${n - 1}`]);
  assert.deepEqual(comps[n - 1], ['v0']);
});

test('measure computes structural health metrics including cycles, bridges, depth, and handoffs', () => {
  const graph = {
    vertices: [
      { id: 'door', entry: true },
      { id: 'draft' },
      { id: 'auto-step' },
      { id: 'review' },
      { id: 'done', goal: true },
      { id: 'orphan' },
      { id: 'trap' },
    ],
    edges: [
      { id: 'start', from: 'door', to: 'draft', roles: ['author'], actor: true },
      { id: 'submit', from: 'draft', to: 'auto-step', roles: ['author'], actor: true },
      { id: 'route', from: 'auto-step', to: 'review', auto: true, actor: false },
      { id: 'approve', from: 'review', to: 'done', roles: ['approver'], actor: true },
      { id: 'revise', from: 'review', to: 'draft', roles: ['approver'], actor: true },
      { id: 'park', from: 'draft', to: 'trap', roles: ['author'], actor: true },
      { id: 'loop-trap', from: 'trap', to: 'trap', roles: ['author'], actor: true },
    ],
  };

  const m = measure(graph);
  assert.equal(m.vertices, 7);
  assert.equal(m.edges, 7);
  assert.equal(m.entries, 1);
  assert.equal(m.cyclomatic, 7 - 7 + 2 * 1);
  assert.deepEqual(m.unreachable, ['orphan']);
  assert.deepEqual(m.unfinishable, ['trap']);
  assert.deepEqual(m.deadEnds, ['orphan']);
  assert.deepEqual([...m.cycles].sort((a, b) => (a[0] ?? '').localeCompare(b[0] ?? '')), [
    ['auto-step', 'draft', 'review'],
    ['trap'],
  ]);
  // Removing start, submit, route, or approve breaks reachability or finishability.
  assert.deepEqual([...m.bridges].sort(), ['approve', 'park', 'route', 'start', 'submit']);
  // Condensation DAG: door -> {draft,auto-step,review} -> done = 2 hops.
  assert.equal(m.depth, 2);
  // Author brings record through auto-step into review; approver takes approve & revise (2 handoffs),
  // and approver's revise brings back to draft while author submits/parks (author already brought draft via start, so no handoff at draft!).
  assert.equal(m.handoffs, 2);
  assert.deepEqual(m.byActor['author'], { edges: 4, vertices: 3 });
  assert.deepEqual(m.byActor['approver'], { edges: 2, vertices: 1 });
});

test('measure accepts an explore() Graph directly', () => {
  const light = part({
    name: 'light',
    state: { on: false },
    commands: {
      toggle: { doc: 'Toggle light', does: ctx => ({ set: { on: !ctx.state.on } }) },
    },
  });
  const g = explore([light]);
  const m = measure(g);
  assert.equal(m.vertices, 2);
  assert.equal(m.edges, 2);
  assert.equal(m.entries, 1);
  assert.equal(m.cycles.length, 1);
  assert.equal(m.unreachable.length, 0);
});
