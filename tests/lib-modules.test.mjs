// Standalone zero-build library tests (Node 24 native ESM, no DOM, no window.S88):
//   - package.json exports & .d.ts existence
//   - ui/lib/surface (camera trajectories, zoomAtPoint, holdRect, wheel classifier, treemap layout)
//   - ui/lib/music (Chords, Phrase, Counterpoint, Harmony, Rhythm, Automata, Abc)
//   - ui/lib/ops (apply/invert/diff, createDocumentStore, dragId coalescing, validation, subscriptions)
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));

// 1. Package exports & TypeScript declarations
assert(pkg.exports && typeof pkg.exports === 'object', 'package.json exports present');
for (const [subpath, entry] of Object.entries(pkg.exports)) {
  assert(existsSync(resolve(ROOT, entry.import)), `${subpath} import target exists: ${entry.import}`);
  assert(existsSync(resolve(ROOT, entry.types)), `${subpath} types target exists: ${entry.types}`);
}
assert.equal(pkg.license, 'MIT', 'package.json license is MIT');
assert.match(readFileSync(resolve(ROOT, 'LICENSE'), 'utf8'), /^MIT License/, 'LICENSE is MIT');

// 2. Surface core math & layout (no DOM, no window.S88)
const Surface = await import('../ui/lib/surface/index.mjs');
const vp = { width: 1200, height: 800 };

// holdRect centers and respects insets & zoom bounds
const framed = Surface.holdRect({ x: 100, y: 200, w: 400, h: 200 }, vp, { pad: 0.8, insetLeft: 200 });
const centerWorldX = framed.x + (vp.width + 200) / 2 / framed.z;
const centerWorldY = framed.y + vp.height / 2 / framed.z;
assert(Math.abs(centerWorldX - 300) < 1e-6, 'holdRect centers horizontally respecting insetLeft');
assert(Math.abs(centerWorldY - 300) < 1e-6, 'holdRect centers vertically');
assert(Surface.holdRect({ x: 0, y: 0, w: 1, h: 1 }, vp, { maxZoom: 5 }).z === 5, 'holdRect honors maxZoom');
assert(Surface.holdRect({ x: 0, y: 0, w: 1e7, h: 1e7 }, vp, { minZoom: 0.05 }).z === 0.05, 'holdRect honors minZoom');

// zoomAtPoint keeps cursor world coordinate fixed
const startView = { x: 120, y: -45, z: 1.75 };
const zoomed = Surface.zoomAtPoint(startView, 2.3, 412, 287);
const wx0 = startView.x + 412 / startView.z;
const wy0 = startView.y + 287 / startView.z;
const wx1 = zoomed.x + 412 / zoomed.z;
const wy1 = zoomed.y + 287 / zoomed.z;
assert(Math.abs(wx1 - wx0) < 1e-9, 'zoomAtPoint preserves world X under cursor');
assert(Math.abs(wy1 - wy0) < 1e-9, 'zoomAtPoint preserves world Y under cursor');

// flyTrajectory: endpoints match, long pan arcs out, short hop stays flat, pure zoom, reduced motion
const farA = { x: 0, y: 0, z: 2 };
const farB = { x: 8000, y: 4000, z: 2 };
const farTraj = Surface.flyTrajectory(farA, farB, vp);
assert.equal(farTraj.hop, false, 'far pan uses smooth arc');
assert(farTraj.sample(0).z === farA.z, 'trajectory starts at fromView zoom');
assert(Math.abs(farTraj.sample(1).x - farB.x) < 1e-6, 'trajectory ends at toView x');
assert(farTraj.sample(0.35).z < farA.z * 0.5, 'van Wijk arc zooms out in the middle for long pans');

const hopTraj = Surface.flyTrajectory({ x: 0, y: 0, z: 1 }, { x: 300, y: 120, z: 1.05 }, vp);
assert.equal(hopTraj.hop, true, 'short movement classified as hop');

const pureZoom = Surface.flyTrajectory({ x: 0, y: 0, z: 1 }, { x: 300, y: 200, z: 2 }, vp);
assert(Math.abs(pureZoom.sample(1).z - 2) < 1e-6, 'pure zoom reaches target zoom');

const instant = Surface.flyTrajectory(farA, farB, vp, { reducedMotion: true });
assert.equal(instant.durationMs, 0, 'reducedMotion produces 0ms trajectory');
assert.deepEqual(instant.sample(0.2), farB, 'reducedMotion jumps straight to destination');

// Wheel classifier
const wheel = Surface.createWheelClassifier();
assert.equal(wheel.isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 120 }, 1000), true, 'discrete 120 notch = mouse wheel');
assert.equal(wheel.isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 14.5 }, 1100), false, 'fractional delta = trackpad');
assert.equal(wheel.isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 120 }, 1250), false, 'debounces immediately after trackpad');
assert.equal(wheel.isMouseWheel({ deltaMode: 0, deltaX: 0, deltaY: 120 }, 2000), true, 'mouse wheel resumes after idle');
assert.equal(wheel.isMouseWheel({ deltaMode: 1, deltaX: 0, deltaY: 3 }, 2010), true, 'line deltaMode = mouse wheel');
assert.equal(wheel.isMouseWheel({ ctrlKey: true, deltaMode: 0, deltaY: 120 }, 2020), false, 'ctrl+wheel pinch is not discrete wheel');

// Visibility
assert.equal(Surface.isVisible({ x: 0, y: 0, w: 100, h: 100 }, { x: 50, y: 50, z: 1 }, vp), true);
assert.equal(Surface.isVisible({ x: -500, y: -500, w: 100, h: 100 }, { x: 0, y: 0, z: 1 }, vp), false);
assert.equal(Surface.isVisible({ x: -120, y: 0, w: 100, h: 100 }, { x: 0, y: 0, z: 1 }, vp, 30), true);

// Layout packStrips / buildTree / packFolder
const trees = Surface.buildTree([
  { id: 'a', name: 'Alpha', color: '#3566bf', items: [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }] },
  { id: 'b', name: 'Beta', color: '#1d7a5f', items: [{ id: '5' }, { id: '6' }, { id: '7' }] },
]);
assert.equal(trees.length, 2);
const stripped = Surface.packStrips(trees, 0, 0, 1000, 600, 1.5);
assert.equal(stripped.length, 2);
for (const [node, x, y, w, h] of stripped) {
  assert(x >= -1e-6 && y >= -1e-6 && x + w <= 1000 + 1e-6 && y + h <= 600 + 1e-6, `${node.id} stays inside container`);
  const { folders, tiles } = Surface.packFolder(node, x, y, w, h);
  assert.equal(folders.length, 1);
  assert.equal(tiles.length, node.items.length);
  for (let i = 0; i < tiles.length; i++) {
    const a = tiles[i];
    assert(a.x >= x - 1e-6 && a.y >= y - 1e-6 && a.x + a.w <= x + w + 1e-6 && a.y + a.h <= y + h + 1e-6, 'tile inside folder');
    for (let j = i + 1; j < tiles.length; j++) {
      const b = tiles[j];
      assert(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'tiles do not overlap');
    }
  }
}

// 3. Music library (no DOM, no window.S88)
const Music = await import('../ui/lib/music/index.mjs');
assert.equal(globalThis.S88, undefined, 'music runs without S88 global');
assert.deepEqual(Music.Chords.intervals('MAJ7'), [0, 4, 7, 11]);
assert.equal(Music.Chords.diatonic('II', { key: 0, scale: 'MAJOR' }), 'MIN');
assert.equal(Music.Chords.diatonic('V', { key: 0, scale: 'MAJOR' }), 'MAJ');
const euc = Music.Rhythm.euclid(16, 5);
assert.equal(euc.length, 5);
assert(euc.every(s => Number.isInteger(s) && s >= 0 && s < 16));
assert.equal(Music.Rhythm.metric(16).length, 16);
assert.equal(typeof Music.Counterpoint.check, 'function');
assert.equal(typeof Music.Harmony.identify, 'function');
assert.equal(typeof Music.Abc.patternToAbc, 'function');
assert.match(Music.Automata.nameOf('W30'), /30|CHAOS|RULE/i);

// 4. Ops Document Store (no DOM, no window.S88)
const OpsLib = await import('../ui/lib/ops/index.mjs');
const events = [];
const store = OpsLib.createDocumentStore(
  { bpm: 120, tracks: ['Kick', 'Snare'] },
  { validate: d => (d.bpm >= 40 && d.bpm <= 240 ? true : 'bpm out of range') },
);
const unsub = store.subscribe((d, meta) => events.push([meta.kind, d.bpm, d.tracks.length]));
store.dispatch(OpsLib.set(['bpm'], 125), { label: 'Tempo', dragId: 'd1' });
store.dispatch(OpsLib.set(['bpm'], 130), { label: 'Tempo', dragId: 'd1' });
store.dispatch(OpsLib.set(['bpm'], 135), { label: 'Tempo', dragId: 'd1' });
assert.equal(store.history().past.length, 1, 'consecutive dragId edits collapse into 1 undo entry');
assert.equal(store.get().bpm, 135);
store.dispatch(OpsLib.insert(['tracks'], 1, 'Bass'), { label: 'Add Bass' });
store.dispatch(OpsLib.move(['tracks'], 2, 1, 0), { label: 'Move Snare first' });
assert.deepEqual(store.get().tracks, ['Snare', 'Kick', 'Bass']);
assert.throws(() => store.dispatch(OpsLib.set(['bpm'], 999)), /bpm out of range/);
assert.equal(store.get().bpm, 135, 'failed validation leaves document unchanged');
assert.equal(store.undo(), true);
assert.deepEqual(store.get().tracks, ['Kick', 'Bass', 'Snare']);
assert.equal(store.undo(), true);
assert.deepEqual(store.get().tracks, ['Kick', 'Snare']);
assert.equal(store.undo(), true);
assert.equal(store.get().bpm, 120, 'single undo reverts entire coalesced drag');
assert.equal(store.redo(), true);
assert.equal(store.get().bpm, 135, 'redo replays coalesced drag');
unsub();
assert(events.length >= 6);

console.log('lib-modules: ok (exports, surface, music, ops)');

// 6. The map's library is a copy of a release: nothing in it is changed here (tools/atlas-vendor.mjs)
const { changed } = await import('../tools/atlas-vendor.mjs');
assert.deepEqual(changed(), [], 'mend the library in its own repository, and copy it again');
