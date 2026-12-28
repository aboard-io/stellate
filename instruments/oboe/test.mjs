import test from 'node:test';
import assert from 'node:assert/strict';
import { readParts, assemble, performance } from '../../tools/instrument.mjs';
import { engine, peak, start, table, T } from '../../tests/table/harness.mjs';

test('oboe uses both blades, a tapered bore and two octave keys', () => {
  const s = assemble(readParts('oboe'));
  assert.equal(s.draw.filter(q => q.of === 'cane').length, 2);
  assert.equal(s.tables.registerKey.filter(Boolean).length, 2);
  assert.deepEqual(s.frame(74, 1).slice(7,9), [1,0]);
  assert.deepEqual(s.frame(81, 1).slice(7,9), [0,1]);
  const bore = s.draw.find(q => q.of === 'grenadilla');
  assert(bore.rings[0][0] > bore.rings[1][0]);
});

test('wood, taper, hole, reed and length each reach the samples', async () => {
  const play = async s => {
    const e = await engine(17);
    const { patch } = performance(s, 67);
    e.call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0,0,0], mode: 1 }] }));
    e.midi(0x90, 67, 96);
    return e.render(.28).L;
  };
  const clean = assemble(readParts('oboe')), before = await play(clean);
  for (const [part, key, value] of [['bore','of','maple'], ['bore','outlet',.024],
    ['l1','diameter',.008], ['cane','wall',.0018], ['bore','length',.6324]]) {
    const p = readParts('oboe');
    p[part][key] = value;
    const changed = assemble(p), after = await play(changed);
    assert.notEqual(clean.grams, changed.grams);
    assert(after.every(Number.isFinite));
    const delta = after.reduce((m,x,i) => Math.max(m, Math.abs(x-before[i])), 0);
    console.log(part, key, delta);
    assert(delta > 1e-6);
  }
});

test('a falling oboe leaves pieces and a saved joint', async () => {
  const s = table([['oboe',400]], [], { bars: 8, flings: [[0,100,0,0,300,0,0,0]] });
  const e = await start(s);
  const audio = e.render(1.5);
  const now = e.status().tabletop;
  assert(peak(audio) < 4);
  assert(now.bodies.some(b => b[1] === 0 && b[14] > 0));
  assert.equal(e.call('tabletopWorn', 0, 0, 0)[0], T.WORN.indexOf('joint'));
});
