import test from 'node:test';
import assert from 'node:assert/strict';
import { M, clone } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };
import fits from '../tools/model-lab-voices.json' with { type: 'json' };
import { resonator } from '../tools/instruments/resonator.mjs';

const { S88SongSpl: songs, S88Schema: schema } = window;
const models = bank.map(item => item.patch).filter(p => p.instrument);

test('every approved instrument survives a factory load and a song round trip', () => {
  assert.deepEqual(models.map(p => p.instrument.id).sort(), Object.keys(fits).sort());
  for (const raw of models) {
    const p = M.patch(raw);
    assert.equal(p.ops, undefined);
    assert.equal(p.algo, undefined);
    assert.deepEqual(p.instrument.controls, fits[p.instrument.id].defaults);
    assert.equal(M.patchCost(p), M.patchCost(resonator(p)), p.name);
    const song = songs.build({ tracks: [{ name: 'Keys', patch: p }] });
    const plain = songs.plain(song);
    assert.deepEqual(schema.validate(song), [], p.name);
    for (const t of [song.tracks[0], plain.tracks[0]]) {
      assert.equal(t.patch.ops, undefined);
      assert.equal(t.patch.algo, undefined);
      assert.deepEqual(t.patch.instrument, p.instrument);
    }
    const key = Object.keys(p.instrument.controls)[0];
    p.instrument.controls[key]++;
    assert.notEqual(raw.instrument.controls[key], p.instrument.controls[key]);
  }
});

test('instrument edits reject mixed graphs, missing settings and invalid ranges', () => {
  const base = songs.build({ tracks: [{ patch: models.find(p => p.instrument.id === 'concert-grand') }] });
  for (const change of [
    p => { p.ops = [M.op({})]; }, p => { p.algo = 11; },
    p => { p.instrument.family = 'drums'; }, p => { p.instrument.id = 'unknown'; },
    p => { p.instrument.controls.lid = 101; }, p => { p.instrument.controls.strike = 1.5; },
    p => { delete p.instrument.controls.lid; }, p => { p.instrument.controls.mystery = 1; }
  ]) {
    const song = clone(base);
    change(song.tracks[0].patch);
    assert.ok(schema.holds(song).length > 0, String(change));
  }
});

test('undo releases just the edited lane during playback', async () => {
  const { init, H, C, Doc, Hosts, O } = await import('./hosts-kit.mjs');
  await init(1);
  const patch = M.patch(models.find(p => p.instrument.id === 'concert-grand'));
  assert.ok(Doc.dispatch(Hosts.soundOps(M.song, 0, { patch }), { label: 'Grand' }));
  for (const key of ['hardness', 'strike']) await C.exec('auto.add', { track: 0, param: 'model:' + key,
    points: [{ bar: 0, val: .8 }, { bar: 1, val: .8 }] });
  M.flush();
  await M.play();
  try {
    H.frames(2);
    M.flush();
    assert.equal(M.lanesPlayed.length, 2);
    const before = H.calls.length;
    for (const key of ['hardness', 'strike'])
      Doc.dispatch([O.set(['tracks', 0, 'patch', 'instrument', 'controls', key], 75)], { label: key });
    M.flush();
    assert.equal(M.lanesPlayed.length, 0);
    /** @type {[string, [(string | number)[], unknown?][]][]} */
    const calls = H.calls.slice(before);
    const edit = calls.find(([cmd]) => cmd === 'editSong');
    assert.ok(edit, 'the hand reaches the engine in this flush');
    assert.ok(edit[1].some(([path, value]) => path[0] === 'autos' && value === undefined));
    for (const key of ['hardness', 'strike'])
      assert.ok(edit[1].some(([path, value]) => path.at(-1) === key && value === 75));
    Doc.undo();
    M.flush();
    assert.deepEqual(M.lanesPlayed.map(l => l.id), [M.song.automation[1].id]);
    Doc.undo();
    M.flush();
    assert.equal(M.lanesPlayed.length, 2);
  } finally {
    await M.stop();
    H.frames(3);
  }
});
