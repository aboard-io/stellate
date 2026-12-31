// Test an isolated sustained input. A silent tap, dry passthrough or an
// unconnected modulation destination must not pass as a working grain cloud.
import assert from 'node:assert/strict';
import test from 'node:test';
import M from '../ui/model.js';
import '../ui/os/core/lab-search.js';
import offline from '../tools/spl-engine.js';
import { held, song } from '../tools/turns.mjs';

const { matrix, fields } = M.LABS.DELAYLAB;
const index = id => fields.findIndex(field => field[0] === id);
const controls = ['GRAINSIZE', 'DENSITY', 'SCATTER'];

test('grain delay searches start a grain tap and leave its color alone', () => {
  const type = 'DELAYLAB';
  for (const query of ['grain delay', 'Granular Delay', 'grain tap']) {
    const p = M.labPart(type, M.labIndex(type, query));
    assert.equal(Math.round(p[index('KIND1')]), 33);
    assert.equal(p[index('COLOUR1')], 0);
  }
  const cloud = M.labPart(type, M.labIndex(type, 'Cloud'));
  assert.equal(cloud[index('COLOUR1')], 100);
  assert.equal(cloud[index('KIND1')], 100);
  assert.equal(M.labIndex('BEATLAB', 'grain'), 4);
});

async function render(settings = {}, destination = null) {
  const fx = M.insert({ type: 'DELAYLAB', mix: 100 });
  for (const [key, value] of Object.entries({
    TIME: 24, PITCH1: 64, KIND1: 33, FEEDBACK: 20, DUCK: 0, ...settings
  })) {
    assert.notEqual(index(key), -1, key);
    fx.p[index(key)] = value;
  }
  if (destination !== null) fx.p.splice(matrix, 3, 1, destination, 80);
  const e = await offline(48000);
  const input = song({ patch: held('tone'), inserts: [fx] });
  assert.equal(e.call('setSong', JSON.stringify(input)), true);
  e.call('transport', { mode: 'SONG' });
  e.call('locate', 0);
  e.call('play');
  const result = new Float32Array(128 * 320);
  for (let i = 0; i < result.length; i += 128) result.set(e.process(128)[0].subarray(0, 128), i);
  assert.ok(result.every(v => Number.isFinite(v) && Math.abs(v) < 1));
  return result;
}

const difference = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);

test('Delay Lab can layer grains, reverse and normal taps on a single history', async () => {
  const grain = await render();
  assert.ok(grain.some(v => Math.abs(v) > .001));
  assert.ok(difference(grain, await render()) === 0, 'seeded playback');
  for (const KIND1 of [0, 50, 100]) assert.ok(difference(grain, await render({ KIND1 })) > .0001);
  assert.equal(difference(await render({ KIND1: 50 }), await render({ KIND1: 67 })), 0);
  const layers = { KIND2: 67, VOL2: 35, KIND3: 100, VOL3: 25, FEEDBACK: 85 };
  const together = await render(layers);
  for (const k of [1, 2, 3]) assert.ok(difference(together, await render({ ...layers, ['KIND' + k]: 0 })) > .0001);
});

test('all three grain parameters respond to direct and routed changes', async () => {
  const base = await render();
  for (const [i, key] of controls.entries()) {
    assert.equal(index(key), matrix + 98 + i);
    assert.ok(difference(base, await render({ [key]: 0 })) > .0001, key);
    assert.ok(difference(base, await render({}, matrix - 64 + i + .25)) > .0001, 'LFO → ' + key);
  }
});

test('each local color changes the first echo without feedback', async () => {
  const settings = { KIND1: 100, PITCH1: 50, PAN1: 20, FEEDBACK: 0 };
  const plain = await render(settings);
  for (const TAPCOLOUR1 of [17, 33, 50, 67, 83, 100])
    assert.ok(difference(plain, await render({ ...settings, TAPCOLOUR1 })) > .00001, String(TAPCOLOUR1));
});

test('coloring one tap leaves its sibling and shared return alone', async () => {
  const split = { KIND1: 100, PAN1: 100, KIND16: 100, POS16: 18.75, VOL16: 100, PAN16: 0, FEEDBACK: 50 };
  const left = await render(split);
  assert.equal(difference(left, await render({ ...split, TAPCOLOUR1: 33 })), 0);
  assert.ok(difference(left, await render({ ...split, TAPCOLOUR16: 50 })) > .00001);
});
