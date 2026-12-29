import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { assemble, readParts, lookSource } from '../../tools/instrument.mjs';
import { drawn, Stand, T } from '../table/drawn.mjs';

function measure(name, axis, length, tolerance = .05) {
  // Measure the original part in bench axes, before the Room tilts it.
  const spec = assemble(readParts(name)), id = name+'-bench';
  T.THINGS.push({ ...T.kind(name),id });
  vm.runInNewContext(lookSource(id,spec), { S88TableLook: (_,look) => { Stand.LOOKS[id] = look; } });
  const values = drawn(id).flatMap(q => q.points.map(p => p[axis]));
  T.THINGS.pop();
  delete Stand.LOOKS[id];
  const actual = Math.max(...values) - Math.min(...values);
  assert(Math.abs(actual-length) < tolerance, name + ' spans ' + actual + ' cm');
  return spec;
}

test('the bassoon folds at the boot and the bell ends above the crook', () => {
  const b = measure('bassoon',1,136);
  const [boot,crook] = b.draw.filter(q => q.line);
  assert(boot.line[0][0] < 0 && boot.line.at(-1)[0] > 0);
  assert(crook.line.length > 4 && crook.line.at(-1)[0] < -15);
  assert.equal(b.outlets[0][1],136);
  const p = readParts('bassoon');
  p.bore.length *= 1.02;
  assert.equal(assemble(p).voices[0].ratio, 2.54/p.bore.length);
});

test('the oboe bell opens out and the flute has a crown and moving metal cups', () => {
  const oboe = measure('oboe',1,66);
  assert.equal(oboe.draw.find(q => q.rings).rings[0][0], 2.6);
  const flute = measure('flute',0,67);
  assert(flute.draw.some(q => q.rod && q.at[1] > 66 && q.rod[0] > 1));
  assert.equal(flute.draw.filter(q => q.motion && q.of === 'silver' &&
    q.rod?.[0] > .5).length,13);
});

test('the scroll, headstock, bridge and openings have full-size dimensions', () => {
  const violin = measure('violin',0,59.5,.2);
  assert(violin.draw.some(q => q.of === 'maple' && q.size?.[1] === 3.3));
  const slots = violin.draw.find(q => q.arch).arch;
  assert(slots.every(([,w,,,hi]) => hi <= w));
  assert(slots.some(([, , ,lo,hi]) => lo > 0 && hi-lo > .4));
  const guitar = measure('steel-guitar',0,102,.25);
  assert.match(guitar.spl,/^stands 102 /);
  const top = guitar.draw.find(q => q.arch).arch;
  assert.equal(Math.max(...top.map(row => row[4])), 5.05);
  assert.equal(guitar.draw.filter(q => q.size?.[0] === .15).length,20);
});

test('a twelve-inch tom has two hoops and six rods per side', () => {
  const spec = assemble(readParts('melodic-tom'));
  const metal = spec.draw.filter(q => q.of === 'nickelSilver');
  assert.equal(metal.filter(q => q.rings).length,2);
  assert.equal(metal.filter(q => q.rod?.[0] === .25).length,12);
  assert.equal(spec.tables.radius[0],.1524);
});
