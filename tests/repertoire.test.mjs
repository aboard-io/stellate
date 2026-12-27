// These checks exercise the checked-in encodings without downloading scores.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const B = require('../ui/stellate.js');
B.setGenres(require('../ui/genres.json'));
B.usePresets({ patches: require('../ui/presets/patches.json') });
const expected = {
  'MAPLE LEAF RAG': ['24', 144, 2566, 'Upright piano, model'],
  'WILD RIDER': ['68', 32, 312, 'Grand piano, model'],
  SARABANDE: ['34', 56, 365, 'Harpsichord, model'],
  MAZURKA: ['34', 52, 441, 'Grand piano, model'],
  POLONAISE: ['34', 32, 148, 'Harpsichord, model'],
  MUSETTE: ['24', 36, 171, 'Harpsichord, model'],
  'SLIP JIG': ['98', 32, 136, 'Violin, model']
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
  const hands = [0, 1].map(h => B.playStudy(study, 1, h)), open = B.openStudy(study, 1); // (it opens as two hands on one piano)
  assert.deepEqual(open.tracks.map(t => t.name), /piano/.test(study.instrument) ? ['LEFT HAND', 'RIGHT HAND', 'PIANO'] : [study.instrument]);
  if (open.tracks.length === 3) { assert.deepEqual(open.tracks.map(t => t.playsInto ?? -1), [2, 2, -1]); assert.deepEqual(open.tracks[1].patterns, hands[0].tracks[0].patterns); }
  const order = (a, b) => a.s - b.s || a.n - b.n || a.v - b.v;
  assert.deepEqual(hands.flatMap(events).sort(order), events(song).sort(order));
  // Count simultaneous notes in one hand as one attack. Count a
  // syncopation only if the sound extends beyond the next beat.
  const attacks = (part, test = () => true) => hands.map(hand => new Set(
    hand.tracks[0].patterns[part].notes.filter(test).map(n => n.s + n.o / 100)
  ).size);
  if (study.name === 'MAPLE LEAF RAG') {
    const across = n => {
      const phase = (n.s + 4 - study.pickup) % 4;
      return phase > 0 && phase + n.l > 4;
    };
    assert.deepEqual(attacks(0, across), [7, 0]);
    assert.deepEqual(attacks(5, across), [12, 0]);
  }
  if (study.name === 'WILD RIDER') {
    assert.deepEqual([0, 1, 2].map(p => attacks(p)), [[46, 22], [23, 46], [46, 22]]);
    const strength = (h, p) => hands[h].tracks[0].patterns[p].notes.find(n => n.s === 2).v;
    assert(strength(0, 0) > strength(1, 0));
    assert(strength(1, 1) > strength(0, 1));
    assert(strength(0, 0) > events(hands[0])[0].v, 'the pickup leads into beat one');
  }
  if (study.name === 'SARABANDE') {
    const turn = events(song).slice(events(song).findIndex(n => n.l === 0.3333)).slice(0, 3);
    assert.deepEqual(turn.map(n => n.l), [0.3333, 0.3333, 2.3333]);
    assert.deepEqual(turn.map(n => n.n), [69, 68, 69]);
    assert.deepEqual(turn.map(n => n.s + n.o/100), [41, 41.3333, 41.6667]);
  }
  if (expected[study.name]) assert.deepEqual([study.meter, song.band.bars, events(song).length, song.tracks[0].sound], expected[study.name]);
  if (study.name === 'MAZURKA') {
    assert.equal(events(song).filter(n => n.o).length, 8);
    assert.deepEqual(events(song).filter(n => n.o).slice(0, 2).map(n => n.o), [33.33, -33.33]);
    assert.equal(events(song).filter(n => n.l === 6).length, 4);
  }
  console.log(study.name, song.band.bars, 'bars,', events(song).length, 'written attacks');
}

// Verify effective routing, including the inherited mix. A parent template
// may still need vibrato for a sung part or a horn.
for (const name of ['CHARACTER','PIANO SONATA','ETUDE','NOCTURNE','CLASSICAL','CONCERTO','FURNITURE','J JAZZ','DRAMASCORE']) {
  const g = B.genre(name);
  // (the concerto is a baroque one, for a violin, and the furniture has a flute)
  assert.equal(g.sounds[3], 'PATCH:' + ({ CONCERTO: 'Violin, model', FURNITURE: 'Flute, model' }[name] || 'Grand piano, model'), name);
  assert.deepEqual(g.colour[3].slice(6, 8), ['NONE', 0], name);
}
assert.equal(B.genre('NTHN SOUL').colour[3][6], 'VIB'); // (a horn; the fado's singer has a vibrato of her own)
