import assert from 'node:assert/strict';
import test from 'node:test';
import { clusterMap, connectedComponents } from '../clusters.js';

test('connectedComponents splits disjoint subgraphs deterministically', () => {
  const comps = connectedComponents(
    ['a', 'b', 'c', 'd'],
    [
      { from: 'a', to: 'b' },
      { from: 'c', to: 'd' },
    ],
  );
  assert.deepEqual(comps, [
    ['a', 'b'],
    ['c', 'd'],
  ]);
});

test('clusterMap detects dense communities with positive modularity', () => {
  const res = clusterMap(
    ['a1', 'a2', 'a3', 'b1', 'b2', 'b3'],
    [
      { from: 'a1', to: 'a2' },
      { from: 'a2', to: 'a3' },
      { from: 'a1', to: 'a3' },
      { from: 'b1', to: 'b2' },
      { from: 'b2', to: 'b3' },
      { from: 'b1', to: 'b3' },
      { from: 'a3', to: 'b1', weight: 0.2 },
    ],
  );
  assert.equal(res.clusters.length, 2);
  assert.equal(res.cutEdges, 1);
  assert.ok(res.modularity > 0.3);
});
