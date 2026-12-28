// Golden stereo samples made with the unmodified engine at HEAD.
// S88_ENGINE_DIR=build/all node tests/trumpet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import library from '../ui/library.js';
import { engine, peak } from './table/harness.mjs';
import { readParts, assemble } from '../tools/instrument.mjs';

const read = path => JSON.parse(readFileSync(new URL('../ui/' + path, import.meta.url)));
const { patch } = library.named(read('presets/patches.json'), 'Trumpet, model');
const golden = {
  1: '7320c63d5c1f954708f9f8c20fa72a24d6a5c37fd11d26b94beac536e1bc8a7b',
  16: '6614a4db784ac07a90b4430aad989200f8714ece9c88e7b9f10fdf088ab1d218',
  128: '7a4479835e46530e93e68d84734e2f3b6e8a9f58b10aa80cb7773f42249a1b06'
};
for (const block of [1, 16, 128]) {
  test('unchanged track trumpet in blocks of ' + block, async () => {
    const e = await engine(block);
    const tracks = [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }];
    e.call('setSong', JSON.stringify({ tracks }));
    const hash = createHash('sha256');
    let last;
    for (const n of [58, 57, 52, 72, 65, 0]) {
      if (last) e.midi(0x80, last, 0);
      if (n) e.midi(0x90, n, 100);
      last = n;
      const take = e.render(.32);
      assert(peak(take) > .001);
      hash.update(take.L).update(take.R);
    }
    assert.equal(hash.digest('hex'), golden[block]);
  });
}

test('the same parts supply the solids, air path, materials and mass', () => {
  const p = readParts('trumpet'), a = assemble(p);
  const b = assemble(readParts('bagpipe-trumpet'));
  const { materials } = read('table/materials.json');
  for (const part of b.draw) assert(materials[part.of], part.of);
  assert.deepEqual(a.path, b.path);
  assert.deepEqual(a.ratios, { ...b.ratios, volume: 0 });
  assert(b.ratios.volume > 0);
  assert.deepEqual(a.adds, [.16, .07, .27]);
  assert.equal(a.open, 148);
  assert.equal(a.mouth.r, 6.2);
  p.lead.lead += .02;
  const longer = assemble(p);
  assert.equal(longer.open, 152);
  assert.notDeepEqual(longer.draw, a.draw);
  assert.notEqual(longer.spl.match(/weighs \d+/)[0], a.spl.match(/weighs \d+/)[0]);
  p.lead.of = 'unknown';
  assert.throws(() => assemble(p), /Unknown material/);
});
