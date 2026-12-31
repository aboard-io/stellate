// Exercise the public control address through undo, SPL save, recall and playback.
import assert from 'node:assert/strict';
import { C, Doc, M, O, engine, init, peak } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };
import voices from '../tools/model-lab-voices.json' with { type: 'json' };

const songs = window.S88SongSpl;
const selected = process.argv.slice(2);
await init(1);
const path = ['tracks', 0, 'patch'];
const initial = structuredClone(M.song);
Object.assign(initial.tracks[0], { mode: 0, level: 80, inserts: [] });
async function play(song, id, size = 128) {
  const e = await engine(JSON.parse(M.songForEngine(song)), false);
  e.call('transport', { mode: 'SONG' });
  function take(size) {
    e.call('play');
    const { l, r } = e.stereo(.46, size);
    e.call('stop');
    e.call('allOff');
    e.play(.02);
    assert.ok(peak(l) > 1e-6 && peak(l) < 4, id);
    return Buffer.concat([Buffer.from(l.buffer), Buffer.from(r.buffer)]);
  }
  // Stop is a transport command. Effects can still ring on a second take.
  return Buffer.concat([take(size), take(size)]);
}

for (const { patch } of bank) {
  if (!patch.instrument) continue;
  const { id, controls } = patch.instrument;
  if (selected.length && !selected.includes(id)) continue;
  const { preview, limits } = voices[id];
  Doc.load(structuredClone(initial));
  assert(Doc.dispatch([O.replaceSound(path, M.patch(patch))], { label: id }));
  const at = [...path, 'instrument', 'controls'];
  const edits = Object.entries(limits).map(([k, [lo, hi]]) =>
    O.set([...at, k], controls[k] === lo ? hi : lo));
  assert(Doc.dispatch(edits, { label: id }));
  const edited = structuredClone(O.get(M.song, at));
  assert.notDeepEqual(edited, controls);
  const reopened = songs.build(songs.plain(M.song));
  assert.deepEqual(O.get(reopened, at), edited);
  assert.deepEqual(window.S88Schema.validate(reopened), [], id);
  Doc.undo();
  assert.deepEqual(O.get(M.song, at), controls);
  for (const key of Object.keys(controls)) {
    await C.exec('auto.add', { track: 0, param: 'model:' + key,
      points: [{ bar: 0, val: 0 }, { bar: 1, val: 1 }] });
  }
  const song = songs.build(songs.plain(M.song));
  assert.deepEqual(window.S88Schema.validate(song), [], id);
  const lanes = window.S88Automation.forEngine(song);
  assert.equal(lanes.length, 8, id);
  for (const [key, [lo, hi]] of Object.entries(limits)) {
    const lane = lanes.find(l => l.at === [...at, key].join('.'));
    assert.deepEqual([lane.lo, lane.hi], [lo, hi]);
    assert.ok(lane.to[0].p.includes('patch'));
  }
  song.tracks[0].patterns = [{ name: 'A', len: 64, notes: [{ s: 1, n: preview, l: 3, v: 110 }] }];
  const changed = await play(song, id);
  assert.ok(changed.equals(await play(song, id, 64)), id + ' automated block size');
  const plain = await play({ ...song, automation: [] }, id);
  assert.ok(!changed.equals(plain), id + ' automation');
  console.log(id);
}
