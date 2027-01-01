import assert from 'node:assert/strict';
import test from 'node:test';
import { schedule } from '../cpm.js';

test('CPM computes FS/SS/FF/SF passes, float, and critical path', () => {
  const res = schedule(
    [
      { id: 'A', duration: 4 },
      { id: 'B', duration: 6 },
      { id: 'C', duration: 2 },
      { id: 'D', duration: 5 },
    ],
    [
      { from: 'A', to: 'B', kind: 'FS' },
      { from: 'A', to: 'C', kind: 'FS' },
      { from: 'B', to: 'D', kind: 'FS' },
      { from: 'C', to: 'D', kind: 'FS' },
    ],
  );
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.duration, 15);
  assert.deepEqual(res.criticalPath, ['A', 'B', 'D']);
  assert.equal(res.tasks['C']?.totalFloat, 4);
  assert.equal(res.tasks['C']?.freeFloat, 4);
  assert.equal(res.tasks['B']?.totalFloat, 0);
});

test('CPM handles SS lag and detects cycles cleanly', () => {
  const lagged = schedule(
    [
      { id: 'design', duration: 10 },
      { id: 'build', duration: 8 },
    ],
    [{ from: 'design', to: 'build', kind: 'SS', lag: 3 }],
  );
  assert.equal(lagged.ok, true);
  if (lagged.ok) {
    assert.equal(lagged.tasks['build']?.es, 3);
    assert.equal(lagged.duration, 11);
  }

  const cyc = schedule(
    [
      { id: 'x', duration: 2 },
      { id: 'y', duration: 3 },
    ],
    [
      { from: 'x', to: 'y', kind: 'FS' },
      { from: 'y', to: 'x', kind: 'FS' },
    ],
  );
  assert.equal(cyc.ok, false);
  if (!cyc.ok) assert.ok(cyc.cycle.length >= 2);
});
