import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const B = require('../ui/stellate.js');
const { genres } = require('../ui/genres.json');
B.setGenres(genres);
B.usePresets({ patches: require('../ui/presets/patches.json'), kits: require('../ui/presets/kits.json') });
const cwd = new URL('../', import.meta.url);
const report = execFileSync(process.execPath, ['tools/genre-review.js'], { cwd });
assert(report.equals(readFileSync(new URL('docs/GENRES.tsv', cwd))), 'Refresh docs/GENRES.tsv with tools/genre-review.js');
assert.equal(B.genre('BOOGIE').plan, 'DANCE');
assert.equal(B.genre('BOOGIEWOOGIE').scale, 'BLUES');
assert.equal(B.genre('CARNATIC').tradition, 'CARNATIC');
assert.equal(B.genre('VARNAM').tradition, 'CARNATIC');
assert.equal(B.genre('KHYAL').tradition, 'HINDUSTANI');
assert.equal(B.soundFor(B.genre('CARNATIC'), 2), 'SOLO VIOLIN');
assert.equal(B.castAmp(B.genre('BOSSA')), 'NYLON');
assert.deepEqual(B.castRange(B.genre('JAZZ'), 3), [44, 75]);
for (const name of ['PIANO SONATA', 'NOCTURNE', 'ETUDE'])
  assert(B.castOf(name).sounds.slice(1).every(s => s === 'CONCERT GRAND'));
const expected = { GAMELAN: 'PELOG', VARNAM: 'PENTA MAJOR', GUQIN: 'PENTA MAJOR',
  TAQSIM: 'HIJAZ', KHYAL: 'LYDIAN', DASTGAH: 'SHUR', TASNIF: 'HOMAYUN', KRITI: 'MAJOR' };
let checked = 0;
for (const { name } of genres) {
  const g = B.genre(name), pitches = B.MODES[g.subj];
  if (!expected[name] && !(g.follow === 'NONE' && g.keys === 'LINE' && g.cycles.flat().every(x => x === 0))) continue;
  checked++;
  for (const seed of [1, 7, 88]) {
    const song = B.build(null, { genre: name, seed });
    assert.equal(song.scale, expected[name] || B.SCALE_NAME[g.mode]);
    assert.equal(song.band.lift, null, name);
    for (const m of [1, 2, 3]) {
      const track = song.tracks[song.band.members[m]];
      assert.equal(track.patch.name, B.soundFor(g, m), name);
      const notes = track.patterns.flatMap(p => p.notes);
      assert(notes.length && notes.every(x => pitches.includes((x.n - song.key + 120) % 12)), name + ' part ' + m + ' seed ' + seed);
    }
  }
}
console.log('All catalogue presets resolve.', checked, 'modal examples keep their collections across three seeds.');
