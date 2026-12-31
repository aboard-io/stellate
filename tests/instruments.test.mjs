import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resonator } from '../tools/instruments/resonator.mjs';
import library from '../ui/library.js';
import { instruments, assemble, header, lookSource, performance, readParts } from '../tools/instrument.mjs';
import { parse } from '../tools/table-things.mjs';
import { drawn, Stand, T } from './table/drawn.mjs';
import { engine, peak, same, start, table } from './table/harness.mjs';

const presets = JSON.parse(readFileSync(new URL('../ui/presets/patches.json', import.meta.url)));
const pads = JSON.parse(readFileSync(new URL('../ui/presets/kits.json', import.meta.url)))
  .filter(k => k.name.endsWith(', model')).flatMap(k => k.kit);
async function sound(patch, block) {
  const e = await engine(block);
  assert.equal(e.call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0], mode: 1 }] })), true);
  e.midi(0x90, 64, 96);
  e.render(.12);
  e.midi(0x90, 72, 101);
  e.midi(0x80, 64, 0);
  return e.render(.35);
}

const filter = process.argv[2];
let found = false;
for (const [name, path] of instruments) {
  const spec = assemble(readParts(name));
  const original = spec.source || name;
  if (filter && ![name, spec.family].includes(filter)) continue;
  found = true;
  const local = new URL('../' + path.replace(/[^/]+$/, 'test.mjs'), import.meta.url);
  if (existsSync(local)) await import(local);
  if (!spec.voices) continue;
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

  if (T.kind(name)?.native === 'fitted') {
    test(name + ' plays, moves and breaks at the Room clock', async () => {
      async function play(blocks, worn = []) {
        const s = table([[name]]);
        s.things[0].worn = worn;
        const e = await start(s, { notes: [[0,64,2],[3,67,1]] });
        const heap = e.heap();
        const first = e.render(.08, blocks);
        assert.deepEqual(e.heap(), heap);
        const told = e.status().tabletop.things[0].slice(3);
        if (!worn.length) assert(told[0] === 64 && told[1] > 0);
        const rest = e.render(.62, blocks);
        return [first, rest];
      }
      const a = await play([128]), b = await play([17,1,64,131]);
      assert(peak(a[0]) > .00001 && peak(a[1]) < 4);
      same(a[0], b[0]); same(a[1], b[1]);
      const broken = await play([128], [['joint',0,3]]);
      assert(peak(broken[1]) < peak(a[1]) * .05);
    });
  }

  if (spec.stroke) continue;
  if (spec.family === 'upright') continue; // Its scale and rendered fundamental are tested in its own module.
  test(name + ' maps every stock voice to its original patch', async () => {
    const spec = assemble(readParts(original));
    assert(spec.voices.every(v => v.ratio === 1));
    const title = spec.name.replaceAll('-', ' ');
    const patch = library.named(presets, title + ', model')?.patch ??
      presets.find(q => q?.name?.toLowerCase().replaceAll('-', ' ') === title + ', model')?.patch ??
      library.named(pads, title);
    const mapped = performance(spec, 64).patch;
    // Compare every mapped resonator with the fit, then render the public instrument
    // and its raw Table voice independently. Their stereo output must be identical.
    const fit = patch.instrument ? resonator(patch) : patch;
    for (const v of spec.voices) assert.deepEqual(performance(spec, v.note).patch, fit);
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

if (filter && !found) throw Error('Unknown family or instrument ' + filter);
for (const file of readdirSync(new URL('./instruments/', import.meta.url)).sort()) {
  if (file.endsWith('.test.mjs') && (!filter || file === filter + '.test.mjs'))
    await import('./instruments/' + file);
}
