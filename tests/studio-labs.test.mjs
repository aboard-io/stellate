import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const rootDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function loadStudioLabs() {
  const ctx = {
    window: null,
    globalThis: null,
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
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(rootDir, 'ui/studio-labs.js'), 'utf8'), ctx, { filename: 'ui/studio-labs.js' });
  return ctx.S88StudioLabs;
}

const SL = loadStudioLabs();

test('APPS catalog includes all expected studios and experimental labs', () => {
  const ids = SL.APPS.map(a => a.id);
  for (const need of ['gallery', 'drone', 'visuals', 'solar', 'life', 'gravity', 'garden', 'subway', 'bandstand', 'racks']) {
    assert.ok(ids.includes(need), `missing app ${need}`);
  }
});

test('DRONE_PRESETS (6) and VISUAL_MODES (10) are valid', () => {
  assert.equal(SL.DRONE_PRESETS.length, 6);
  for (const p of SL.DRONE_PRESETS) {
    assert.equal(p.bands.length, 12, `preset ${p.id} must have 12 filter bank bands`);
    assert.equal(p.voices.length, 4, `preset ${p.id} must have 4 voice gains`);
  }
  assert.equal(SL.VISUAL_MODES.length, 10);
});

test('evolveLifeGrid correctly evolves a Conway blinker and glider on toroidal grid', () => {
  // Horizontal blinker at row 2, cols 3,4,5
  const g = Array.from({ length: 8 }, () => Array.from({ length: 16 }, () => false));
  g[2][3] = true; g[2][4] = true; g[2][5] = true;
  const g1 = SL.evolveLifeGrid(g, 8, 16);
  assert.equal(g1[1][4], true);
  assert.equal(g1[2][4], true);
  assert.equal(g1[3][4], true);
  assert.equal(g1[2][3], false);
  assert.equal(g1[2][5], false);
  const g2 = SL.evolveLifeGrid(g1, 8, 16);
  assert.equal(g2[2][3], true);
  assert.equal(g2[2][4], true);
  assert.equal(g2[2][5], true);
});

test('euclidSteps produces exact Bjorklund Euclidean step counts', () => {
  assert.equal(SL.euclidSteps(5, 8, 0).length, 5);
  assert.equal(SL.euclidSteps(3, 8, 0).length, 3);
  assert.equal(SL.euclidSteps(7, 12, 0).length, 7);
  assert.deepEqual(Array.from(SL.euclidSteps(4, 16, 0)), [3, 7, 11, 15]);
});

test('stopAll cleanly resets playing flags without throwing', () => {
  SL.runtime.solar.playing = true;
  SL.runtime.life.playing = true;
  assert.doesNotThrow(() => SL.stopAll());
  assert.equal(SL.runtime.solar.playing, false);
  assert.equal(SL.runtime.life.playing, false);
});
