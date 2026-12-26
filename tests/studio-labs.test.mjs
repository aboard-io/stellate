import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import S88L10n from '../ui/lib/l10n/index.js';

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadStudioLabs() {
  const ctx = {
    window: null,
    globalThis: null,
    S88L10n,
    console,
    Math,
    Object,
    Array,
    Number,
    String,
    Set,
    Map,
    JSON,
    Date,
    Float32Array,
    Uint8Array,
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
  };
  // (what the page loads before it, ui/room.html: the labs drawn on one bench)
  ctx.stopped = [];
  ctx.S88Workshop = { stop: () => ctx.stopped.push('workshop'), mount: () => false };
  for (const s of ['DroneLab', 'TapeTable', 'LifeLab', 'Synthbook', 'ModelD', 'FourthHand', 'Fork', 'Table', 'Handwriting', 'Stoats']) ctx['S88' + s] = { stop: () => ctx.stopped.push(s) };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(rootDir, 'ui/studio-labs.js'), 'utf8'), ctx, { filename: 'ui/studio-labs.js' });
  return Object.assign(ctx.S88StudioLabs, { stopped: ctx.stopped });
}

const SL = loadStudioLabs();

test('APPS catalog includes all expected studios and experimental labs', () => {
  const ids = SL.APPS.map(a => a.id);
  for (const need of ['drone', 'visuals', 'solar', 'life', 'gravity', 'garden', 'subway', 'bandstand', 'racks']) {
    assert.ok(ids.includes(need), `missing app ${need}`);
  }
});

test('VISUAL_MODES (10) are valid (the drone\'s presets: tests/drone-lab.test.mjs)', () => {
  assert.equal(SL.VISUAL_MODES.length, 10);
});

test('euclidSteps produces exact Bjorklund Euclidean step counts', () => {
  assert.equal(SL.euclidSteps(5, 8, 0).length, 5);
  assert.equal(SL.euclidSteps(3, 8, 0).length, 3);
  assert.equal(SL.euclidSteps(7, 12, 0).length, 7);
  assert.deepEqual(Array.from(SL.euclidSteps(4, 16, 0)), [3, 7, 11, 15]);
});

test('stopAll stops every lab that is loaded, and the ones drawn here', () => {
  SL.runtime.solar.playing = true;
  assert.doesNotThrow(() => SL.stopAll());
  assert.equal(SL.runtime.solar.playing, false);
  assert.deepEqual([...SL.stopped].sort(), [
    'DroneLab', 'Fork', 'FourthHand', 'Handwriting', 'LifeLab', 'ModelD',
    'Stoats', 'Synthbook', 'Table', 'TapeTable', 'workshop'
  ]);
});
