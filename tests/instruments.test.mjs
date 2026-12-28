// The four studies stay off the shelf. Exercise the same display kit,
// solids parser and audio engine as their Room and track counterparts.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import library from '../ui/library.js';
import { assemble, header, lookSource, performance, readParts, parseParts } from '../tools/instrument.mjs';
import { parse } from '../tools/table-things.mjs';
import { drawn, Stand, T } from './table/drawn.mjs';
import { engine, peak, same } from './table/harness.mjs';

const presets = JSON.parse(readFileSync(new URL('../ui/presets/patches.json', import.meta.url)));
const studies = [
  ['clarinet', 'WIND', 8, 1], ['violin', 'PHYS', 9, 4],
  ['marimba', 'STRUCK', 6, 37], ['celesta', 'STRUCK', 10, 49]
];

async function sound(patch, block) {
  const e = await engine(block);
  e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] }));
  e.midi(0x90, 64, 96);
  e.render(.12);
  e.midi(0x90, 72, 101);
  e.midi(0x80, 64, 0);
  return e.render(.35);
}

for (const [name, type, wave, count] of studies) {
  const spec = assemble(readParts(name));
  test(name + ' joins, moves and fits one body', () => {
    const id = name + '-study';
    const { thing, wrong } = parse('thing ' + id + ' v1\n' + spec.spl, id);
    assert.deepEqual(wrong, []);
    assert(thing.grams > 0 && thing.solids.length <= 25);
    assert.equal(new Set(spec.draw.map(q => q.piece)).size, thing.solids.length);
    assert(!header('Study', spec).includes('valves'));
    T.THINGS.push(thing);
    try {
      vm.runInNewContext(lookSource(id, spec), { S88TableLook: (id, q) => { Stand.LOOKS[id] = q; } });
      const up = drawn(id), down = drawn(id, { more: performance(spec, 64).channels });
      assert.equal(down.length, spec.draw.length);
      assert(down.every(q => q.points.length && q.points.flat().every(Number.isFinite)));
      assert(down.some((q, i) => q.points.some((p, j) => p.some((x, k) => x !== up[i].points[j][k]))));
      const faces = down.reduce((n, q) => n + q.faces.length/3, 0);
      console.log(name, thing.grams, 'g', thing.solids.length - 1, 'pieces', faces, 'triangles');
    } finally {
      T.THINGS.pop();
      delete Stand.LOOKS[id];
    }
  });

  test(name + ' matches the unhurt fit sample for sample', async () => {
    assert.equal(spec.voices.length, count);
    assert(spec.voices.every(v => v.ratio === 1));
    const { patch } = library.named(presets, name + ', model');
    const mapped = performance(spec, 64).patch;
    assert.deepEqual([spec.type, spec.model], [type, wave]);
    assert.deepEqual(mapped, patch);
    for (const block of [17, 128]) {
      const a = await sound(patch, block), b = await sound(mapped, block);
      assert(peak(b) > .001);
      same(a, b);
    }
    const v = spec.voices[0];
    const hurt = performance(spec, v.note, 1, { [v.part]: .5 });
    assert.equal(hurt.patch.ops[0].level, mapped.ops[0].level/2);
    assert.equal(hurt.channels[v.channel], .5);
  });
}

test('a misplaced end, a cycle and an unknown role fail at build time', () => {
  const violin = readParts('violin');
  violin.low.over = 'air';
  assert.throws(() => assemble(violin), /Missing joint/);
  violin.low.over = 'bridge';
  violin.peg.after = 'low';
  assert.throws(() => assemble(violin), /Cycle/);
  assert.throws(() => parseParts('fit woodwind clarinet\npad vent role=wrong'));
});

test('a graduated bar and its own tube are changed together', () => {
  const p = readParts('marimba'), a = assemble(p);
  assert.equal(p.pipes36.after, 'notes36');
  assert.equal(a.tables.resonators.length, 37);
  assert(a.tables.resonators[36] < a.tables.resonators[0]);
  p.notes36.length *= 1.01;
  const b = assemble(p);
  assert.notEqual(a.spl, b.spl);
  assert(performance(b, 84).patch.ops[0].fine < 0);
  assert.equal(performance(b, 83).patch.ops[0].fine, 0);
});

test('changing a bore or string moves the note only from its own fit', () => {
  const pipe = readParts('clarinet'), strings = readParts('violin');
  assert.equal(assemble(pipe).tables.registerKey.filter(Boolean).length, 1);
  pipe.bore.length *= 1.02;
  assert(performance(assemble(pipe), 64).patch.ops[0].fine < 0);
  strings.high.diameter *= 1.02;
  const b = assemble(strings);
  assert(performance(b, 69).patch.ops[0].fine < 0);
  assert.equal(performance(b, 76).patch.ops[0].fine, 0);
});
