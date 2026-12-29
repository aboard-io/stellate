// Golden stereo samples made with the unmodified engine at HEAD.
// S88_ENGINE_DIR=build/all node tests/trumpet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import library from '../ui/library.js';
import { engine, peak } from './table/harness.mjs';
import { readParts, parseParts, assemble } from '../tools/instrument.mjs';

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
  assert.deepEqual(a.adds, [.18124, .08801, .28003]);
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

test('joins choose the path, even when the root comes last', () => {
  for (let n = 0; n <= 4; ++n) {
    const valves = Array.from({ length: n }, (_, i) =>
      'valve v' + i + ' after ' + (i ? 'v' + (i-1) : 'lead'));
    const p = parseParts(['fit trumpet', 'tube lead after cup', ...valves,
      'tube back after ' + (n ? 'v' + (n-1) : 'lead'), 'bell rim after back',
      'mouthpiece cup depth=0.025'].join('\n'));
    const a = assemble(p);
    assert.equal(a.buttons.length, n);
    assert.equal(a.player, false);
    assert.equal(a.ratios.pop, .8);
    assert(!a.draw.some(q => q.motion === 'upper' || q.motion === 'slide'));
    assert(a.path.flat().every(Number.isFinite));
    p.back.bend = .046;
    assert.notDeepEqual(assemble(p).path, a.path);
  }
  const bare = assemble(parseParts('fit cornett\ntube stick length=0.58 bore=0.0075 of=walnut'));
  assert.equal(bare.open, 58);
  assert.throws(() => assemble(parseParts('fit horn\ntube a\ntube b')), /Unjoined/);
});

test('a bag can supply any number of drones', () => {
  for (const n of [0, 1, 3, 5]) {
    const rows = Array.from({ length: n }, (_, i) => 'tube d' + i + ' after stock length=' + (.36 + .1*i));
    const p = parseParts(['use trumpet', 'bag stock feeds player', ...rows].join('\n'));
    const a = assemble(p);
    assert.equal(a.drones.length, n);
    assert(a.ratios.volume > 0);
    assert(a.spl.match(/piece wreckhorn/g).length <= 24);
  }
});

test('each list chooses its fit and its unaltered ratios', () => {
  for (const [id, model, open, rim] of [
    ['trumpet', 0, 148, 6.2], ['flugelhorn', 1, 148, 7.6],
    ['horn', 3, 370, 15.5], ['tuba', 4, 550, 21.5], ['cornett', 5, 58, 1.3]
  ]) {
    const p = readParts(id), a = assemble(p);
    assert.deepEqual([a.model, a.open, a.mouth.r], [model, open, rim]);
    assert.deepEqual([a.ratios.loss, a.ratios.width, a.ratios.pop], [1, 1, 1]);
    p.cup.depth *= 1.21;
    p.player.width *= 1.1;
    const b = assemble(p);
    assert(Math.abs(b.ratios.pop - 1 / 1.1) < 1e-9);
    assert.equal(b.ratios.width, 1.1);
    assert.notDeepEqual(a.draw, b.draw);
  }
});
