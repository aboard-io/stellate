import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadWorkshop } from 'stellate88/instrument-kit';
const bank = await loadWorkshop();
test('Factory keeps complete voices and separates owned copies', () => {
  const a = bank.layer('FM bell'),
    b = bank.layer('Soprano, sung');
  const pair = bank.combine(a, b, { blend: 50, resonator: 'Bell', effect: 'Tape drive' });
  assert.equal(pair.length, 2);
  assert.ok(pair[0] && pair[1]);
  assert.ok(Array.isArray(pair[1].patch.ops));
  const net = pair[0].inserts[0]?.net;
  assert.ok(typeof net === 'string');
  assert.equal(pair[0].patch.algo, a.patch.algo);
  assert.equal(pair[1].patch.ops[0].type, 'VOICE');
  assert.equal(JSON.parse(net).slots[0].set.shape, 5);
  assert.equal(pair[0].inserts[1]?.type, 'FUZZLAB');
  assert.notEqual(pair[0].patch, a.patch);
  assert.throws(() => bank.layer('missing'));
  assert.throws(() => bank.combine(a, b, { blend: 101 }));
  assert.throws(() => bank.combine(a, b, { effect: 'nope' }));
});

import { createNodeHeadlessHost } from 'stellate88/audio-kit';
import { studioLink, readSong } from 'stellate88/publish-kit';
import { initial, project, update, recipes } from '../apps/instrument-factory/main.mjs';
test('Every listed voice renders in the actual engine and every recipe opens as a paired song', async (t) => {
  const host = await createNodeHeadlessHost({ loadBanks: ['samples'] });
  t.after(() => host.dispose());
  /** @param {ReturnType<typeof project>} song */
  const play = (song) => {
    host.callSync('setSong', JSON.stringify(song));
    host.callSync('play');
    const { metrics } = host.renderBlocks(150);
    host.callSync('stop');
    assert.ok(!metrics.hasNaN && metrics.rms > 0.0001 && metrics.peak <= 1, song.name);
    return metrics.rms;
  };
  assert.equal(Object.keys(bank.families).length, 12);
  for (const list of Object.values(bank.families)) {
    assert.ok(list.length);
    for (const a of list) play(project({ ...initial, a }));
  }
  for (const recipe of Object.keys(recipes)) {
    const built = project(update({ ...initial }, 'recipe', recipe));
    play(built);
    const restored = await readSong(await studioLink(built));
    assert.ok(Array.isArray(restored.tracks));
    assert.equal(restored.tracks.length, 2);
    for (const [i, track] of built.tracks.entries()) {
      assert.deepEqual(restored.tracks[i].inserts, track.inserts);
      assert.equal(restored.tracks[i].level, track.level);
    }
  }
  const outputs = new Set();
  for (const resonator of bank.resonators) {
    const voice = project({ ...initial, a: 'FM bell', resonator, coupling: 100 });
    const net = voice.tracks[0]?.inserts[0]?.net;
    if (net) {
      const check = host.callSync('net.check', net);
      assert.ok(check && typeof check === 'object' && 'ok' in check);
      assert.equal(check.ok, true);
    }
    outputs.add(play(voice).toFixed(5));
  }
  assert.equal(outputs.size, 8);
});
test('Balance endpoints isolate one source and leave the original patches intact', () => {
  const a = bank.layer('Gear train'),
    b = bank.layer('Worn piano');
  const solo = bank.combine(a, b, { blend: 100, effect: 'Slow rotary' });
  assert.deepEqual(
    solo.map((t) => t.name),
    [b.name],
  );
  assert.equal(solo[0]?.inserts.length, 2);
  assert.equal(b.inserts.length, 1);
  assert.deepEqual(
    bank.combine(a, b, { blend: 0 }).map((t) => t.name),
    [a.name],
  );
});
test('MIDI for layered keys has one copy of each note', async () => {
  const { performance } = await import('../apps/instrument-factory/main.mjs');
  const hybrid = project({ ...initial, b: 'Soprano, sung' });
  assert.equal(performance(hybrid).length, initial.sequence.filter((v) => v >= 0).length);
});
test('DAW titles stay within the document limit without cutting off words', () => {
  const duo = project({ ...initial, a: 'Grand piano, sampled', b: 'Choir on reels' });
  assert.equal(duo.name, 'Grand piano + Choir');
  assert.equal(duo.tracks[1]?.name, 'Choir on reels');
  for (const recipe of Object.keys(recipes)) {
    assert.ok(project(update({ ...initial }, 'recipe', recipe)).name.length <= 24);
  }
});
