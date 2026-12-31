// Exercise the shipped SPL scores through RUN and the workstation engine.
// A single reference note probes each instrument independently of rests and pickup bars.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { A, C, Doc, H, M, root, engine, peak } from './hosts-kit.mjs';
import { hashOf, heard, strokesOf } from '../tools/import_midi.mjs';
import scores from '../ui/spl/scores/index.json' with { type: 'json' };
import repertoire from '../tools/repertoire.json' with { type: 'json' };
import voices from '../tools/model-lab-voices.json' with { type: 'json' };

const { S88Spl: spl } = window;
const references = new Map(repertoire.map(entry => [entry.id, entry.events]));
const grand = { family: 'model', id: 'concert-grand', controls: voices['concert-grand'].defaults };
const only = new Set(process.argv.slice(2));
let count = 0, parts = 0, verified = 0, player;

for (const { id, tracks, edition } of scores) {
  if (only.size && !only.has(id)) continue;
  const source = readFileSync(new URL('ui/spl/scores/' + id + '.spl', root), 'utf8');
  if (!/instrument:\s*\{\s*family:\s*"(?:model|drums)"/.test(source)) continue;
  await C.exec('song.init', {}, { confirmed: true });
  H.frames(1);
  Doc.begin();
  let result;
  try { result = await spl.run(source, A.splHost); } finally { Doc.end(); }
  assert.ok(result.ok, id + ' line ' + result.line + ' ' + result.error);
  const song = M.song;
  assert.equal(song.tracks.length, tracks, id);
  if (!edition) {
    const ref = references.get(id);
    assert.equal(hashOf(heard(song)), ref.onsets, id + ' pitches and timing');
    assert.equal(strokesOf(song), ref.strokes, id + ' articulation and dynamics');
    verified++;
  }
  const indices = song.tracks.flatMap((track, i) => track.patch?.instrument ? [i] : []);
  assert.ok(indices.length, id + ' has no named instrument');
  if (!player) player = await engine(song);
  else assert.equal(player.call('setSong', JSON.stringify(song)), true, id);
  const restored = JSON.parse(player.call('getSong'));
  for (const i of indices) {
    const label = id + ' track ' + (i + 1);
    const { patch } = song.tracks[i];
    assert.equal(patch.ops, undefined, label);
    const fit = voices[patch.instrument.id];
    if (patch.instrument.id === grand.id) assert.deepEqual(patch.instrument, grand, label);
    assert.equal(patch.instrument.family, fit.family, label);
    for (const [key, [lo, hi]] of Object.entries(fit.limits)) {
      const v = patch.instrument.controls[key];
      assert.ok(Number.isInteger(v) && v >= lo && v <= hi, label + ' ' + key);
    }
    assert.deepEqual(restored.tracks[i].patch.instrument, patch.instrument, label + ' engine round trip');
    player.call('allOff');
    player.call('noteOn', i, fit.preview, 96);
    const level = peak(player.play(0.08));
    player.call('noteOff', i, fit.preview);
    assert.ok(Number.isFinite(level) && level > 0.00001, label + ' level ' + level);
    parts++;
  }
  count++;
  if (count % 50 === 0) console.log(count + " instrument scores verified");
}

assert.ok(count >= (only.size || 251), 'Missing instrument scores, found ' + count);
console.log(count + ' scores, ' + verified + ' source fingerprints and ' + parts + ' playable parts');
