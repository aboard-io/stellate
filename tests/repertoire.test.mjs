// These checks exercise the checked-in encodings without downloading scores.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const B = require('../ui/stellate.js');
B.setGenres(require('../ui/genres.json'));
B.usePresets({ patches: require('../ui/presets/patches.json') });
const expected = {
  MAZURKA: ['34', 52, 441, 'CONCERT GRAND'],
  POLONAISE: ['34', 32, 148, 'DOUBLE HARPSI'],
  MUSETTE: ['24', 36, 171, 'DOUBLE HARPSI'],
  'SLIP JIG': ['98', 32, 136, 'FIDDLE']
};
const events = song => song.tracks[0].patterns.flatMap(p => p.notes);
const score = song => events(song).map(({s, n, l, o}) => [s, n, l, o]);
for (const name of Object.keys(expected)) assert(B.studies.some(s => s.name === name));
for (const study of B.studies) {
  const song = B.playStudy(study, 1), other = B.playStudy(study, 2);
  assert.deepEqual(B.playStudy(study, 1), song);
  assert.deepEqual(score(other), score(song));
  assert.notDeepEqual(events(other), events(song));
  assert.equal(song.tracks.length, 1);
  assert.equal(song.band.study.edition, study.edition);
  assert.equal(song.sections.reduce((sum, s) => sum + 16*s.bars, 0), song.band.bars * B.pulse(study.meter).transport);
  assert.equal(song.scenes.length, new Set(study.order).size);
  for (const [i, section] of song.sections.entries()) {
    const scene = song.scenes.find(s => s.id === section.scene);
    assert.equal(scene.name, study.order[i]);
    assert.equal(song.tracks[0].patterns[scene.pats[0]].len, 16 * section.bars);
  }
  if (expected[study.name]) assert.deepEqual([study.meter, song.band.bars, events(song).length, song.tracks[0].sound], expected[study.name]);
  if (study.name === 'MAZURKA') {
    assert.equal(events(song).filter(n => n.o).length, 8);
    assert.deepEqual(events(song).filter(n => n.o).slice(0, 2).map(n => n.o), [33.33, -33.33]);
    assert.equal(events(song).filter(n => n.l === 6).length, 4);
  }
  console.log(study.name, song.band.bars, 'bars,', events(song).length, 'written attacks');
}
