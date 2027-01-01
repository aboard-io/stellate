// Compare each note with the original kit, including every fixed pitch.
import assert from 'node:assert/strict';
import { C, M, engine, init, peak, Doc } from './hosts-kit.mjs';
import { modelVoices } from '../tools/model-zones.mjs';
import { resonator } from '../tools/instruments/resonator.mjs';

await init(3);
window.S88State.U.track = 2;
const track = () => M.song.tracks[2];
const original = structuredClone(track().patch);
const model = (await modelVoices())['gm-kit'];
const inst = model.voice.inst;
const groups = inst.zones.map(z => z.rackPair);
for (const zone of inst.zones) delete zone.rackPair;
assert.notEqual(await C.exec('design.instrument', { inst, k: 0 }), false);
const raw = structuredClone(track().patch);
for (const op of raw.ops.slice(1)) op.type = 'OFF';
Doc.undo();
assert.notEqual(await C.exec('sound.builtGm', { value: 128 }), false);
const kit = track().patch;
assert.equal(kit.instrument.id, 'gm-kit');
const gm = window.S88GmTable;
assert.equal(gm.programOf(kit), 128);
assert.equal(gm.entry(128), gm.DRUMS);
assert.equal(gm.soundOf(128), kit.name);
assert.deepEqual(resonator({ instrument: kit.instrument }).rack, kit.rack);
assert.equal(resonator(kit).ops[0].inst.zones.length, 47);
assert.deepEqual(window.S88Schema.validate(M.song), []);
Doc.undo();
assert.equal(track().patch.name, original.name);

async function render(patch, size = 128, notes = groups.map((_, i) => i + 35)) {
  const e = await engine({ v: M.song.v, tracks: [{ patch }] }, false);
  return notes.map(note => {
    e.call('noteOn', 0, note, 98);
    const { l, r } = e.stereo(.13, size);
    e.call('noteOff', 0, note);
    e.call('allOff');
    const top = peak(l);
    assert.ok(top > 1e-6 && top < 2, note + ' peak ' + top);
    return Buffer.concat([Buffer.from(l.buffer), Buffer.from(r.buffer)]);
  });
}
const ref = await render(raw);
for (const size of [128, 64]) {
  const out = await render(kit, size);
  for (const [i, hit] of out.entries()) assert.ok(hit.equals(ref[i]), 'drum ' + (i + 35) + ' at ' + size);
}
const notes = [38, 42, 63, 81];
for (const [i, [key, ends]] of Object.entries(model.limits).entries()) {
  const takes = [];
  for (const v of ends) {
    const changed = structuredClone(kit);
    changed.instrument.controls[key] = v;
    const hits = [];
    for (const note of notes) hits.push((await render(changed, 128, [note]))[0]);
    takes.push(hits);
  }
  for (const [j, note] of notes.entries()) {
    assert.equal(!takes[0][j].equals(takes[1][j]), groups[note - 35] === (i >> 1), key + ' ' + note);
  }
}
console.log('47 drum zones, two block sizes and eight independent controls');
