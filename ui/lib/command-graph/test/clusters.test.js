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

/** Groups of `size` with more edges inside than between, and a fixed seed. @param {number} groups @param {number} size */
function planted(groups, size, inside = 0.3, between = 0.02) {
  let s = 11;
  const random = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const ids = Array.from({ length: groups * size }, (_, i) => `v${String(i).padStart(4, '0')}`);
  const groupOf = (/** @type {string} */ id) => Math.floor(Number(id.slice(1)) / size);
  const edges = ids.flatMap((from, i) => ids.slice(i + 1)
    .filter(to => random() < (groupOf(from) === groupOf(to) ? inside : between)).map(to => ({ from, to })));
  return { ids, edges, groupOf };
}

test('clusterMap finds planted communities instead of one that swallows the rest', () => {
  const { ids, edges, groupOf } = planted(10, 20, 0.5);
  const res = clusterMap(ids, edges);
  assert.equal(res.clusters.length, 10);
  for (const c of res.clusters) assert.equal(new Set(c.vertices.map(groupOf)).size, 1);
});

test('where as many edges leave a community as stay, clusterMap does at least as well as the planted answer', () => {
  const { ids, edges, groupOf } = planted(10, 20);
  /** @type {number[]} */ const degree = Array(10).fill(0);
  let inside = 0;
  for (const e of edges) {
    const [a, b] = [groupOf(e.from), groupOf(e.to)];
    degree[a] = (degree[a] ?? 0) + 1;
    degree[b] = (degree[b] ?? 0) + 1;
    if (a === b) inside++;
  }
  const answer = inside / edges.length - degree.reduce((sum, d) => sum + (d / 2 / edges.length) ** 2, 0);
  const { modularity } = clusterMap(ids, edges);
  assert.ok(modularity >= answer - 1e-4, `${modularity}, and the planted groups have ${answer}`);
});

test('clusterMap does not depend on the order of vertices or edges', () => {
  const { ids, edges } = planted(6, 12, 0.4, 0.08);
  assert.deepEqual(clusterMap([...ids].reverse(), edges.toReversed().map(e => ({ from: e.to, to: e.from }))), clusterMap(ids, edges));
});

test('every cluster is connected, and what has no edges stands alone', () => {
  const { ids, edges } = planted(8, 25, 0.12, 0.02);
  const res = clusterMap([...ids, 'zz-alone'], edges);
  for (const c of res.clusters) {
    const inside = new Set(c.vertices);
    assert.equal(connectedComponents(c.vertices, edges.filter(e => inside.has(e.from) && inside.has(e.to))).length, 1);
  }
  assert.deepEqual(res.clusters.at(-1)?.vertices, ['zz-alone']);
  assert.deepEqual(clusterMap([], []).clusters, []);
  assert.equal(clusterMap(['a', 'b'], [{ from: 'a', to: 'b', weight: 0 }]).clusters.length, 2);
});
