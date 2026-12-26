import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const B = require('../ui/stellate.js'), Dials = require('../ui/genre-dials.js'), { named } = require('../ui/library.js');
const { genres } = require('../ui/genres.json');
B.setGenres(genres);
B.usePresets({ patches: require('../ui/presets/patches.json'), kits: require('../ui/presets/kits.json') });
const cwd = new URL('../', import.meta.url);
const report = execFileSync(process.execPath, ['tools/genre-review.js'], { cwd });
assert(report.equals(readFileSync(new URL('docs/GENRES.tsv', cwd))), 'Refresh docs/GENRES.tsv with tools/genre-review.js');
assert.equal(B.genre('BOOGIEWOOGIE').scale, 'BLUES');
assert.equal(B.genre('CARNATIC').tradition, 'CARNATIC');
assert.equal(B.genre('VARNAM').tradition, 'CARNATIC');
assert.equal(B.genre('KHYAL').tradition, 'HINDUSTANI');
assert.equal(B.soundFor(B.genre('CARNATIC'), 2), 'Violin, model');
assert.equal(B.castAmp(B.genre('BOSSA')), 'NYLON');
assert.deepEqual(B.castRange(B.genre('JAZZ'), 3), [44, 75]);
for (const name of ['PIANO SONATA', 'NOCTURNE', 'ETUDE'])
  assert(B.castOf(name).sounds.slice(1).every(s => s === 'Grand piano, model'));
const expected = { GAMELAN: 'PELOG', VARNAM: 'PENTA MAJOR', GUQIN: 'PENTA MAJOR',
  TAQSIM: 'HIJAZ', KHYAL: 'LYDIAN', DASTGAH: 'SHUR', TASNIF: 'HOMAYUN', KRITI: 'MAJOR' };
let checked = 0; const PARTS = ['drums', 'bass', 'chords', 'lead'];
for (const { name } of genres) {
  const g = B.genre(name), pitches = B.MODES[g.style === 'chant' ? g.mode : g.subj];   // (a chant walks its whole mode)
  if (!expected[name] && !(g.follow === 'NONE' && g.keys === 'LINE' && g.cycles.flat().every(x => x === 0))) continue;
  // (a tune with notes from outside on purpose, or a section somewhere else, is held to its reading: tools/genre-check.js)
  if (g.melody?.chromatic || ['twelve notes', 'spy theme'].includes(g.melody?.style) || g.sections?.some(s => s.own?.key || s.own?.scale)) continue;
  checked++;
  for (const seed of [1, 7, 88]) {
    const song = B.build(null, { genre: name, seed, dials: { bends: 0 } });   // (a bend starts between the notes of the scale)
    assert.equal(song.scale, expected[name] || B.SCALE_NAME[g.mode]);
    assert.equal(song.band.lift, null, name);
    for (const m of [1, 2, 3]) {
      const track = song.tracks[song.band.members[m]];
      if (!track) { assert(!/[1-9a-i]/.test(g.themes[m - 1]) || !song.band.form.some(f => !f.with || f.with.includes(PARTS[m])), name + ' part ' + m + ' is missing'); continue; }   // (a player with no line is silent)
      const some = B.genre(name).choose?.sounds?.[m]; assert(some ? some.some(([n]) => n === track.patch.name) : track.patch.name === B.soundFor(g, m), name + ' ' + track.patch.name);
      const notes = track.patterns.flatMap(p => p.notes);
      assert(notes.length && notes.every(x => pitches.includes((x.n - song.key + 120) % 12)), name + ' part ' + m + ' seed ' + seed);
    }
  }
}
console.log('All catalogue presets resolve.', checked, 'modal examples keep their collections across three seeds.');

// Check one realization of every factory entry, including drumless ensembles.
for (const { name } of genres) {
  const song = B.build(null, { genre: name, seed: 7 });
  const pulse = B.pulse(song.band.meter);
  assert(song.sections.length && song.sections.length === song.band.units.length, name);
  song.sections.forEach((s, i) => assert.equal(s.bars * 16, song.band.units[i].bars * pulse.transport, name));
  for (const tr of song.tracks) for (const p of tr.patterns) {
    assert(p.notes.every(x => Number.isFinite(x.s + x.l + x.n + x.v) && x.s >= 0 && x.s < p.len && x.l >= (tr.mode === 3 ? 1 : 0.35)), name);   // (a strummed sixteenth ends before the next stroke, which may be early)
  }
}

// A transport block is 16 straight steps. The unit on either side of
// a scene boundary must contain complete musical bars, even in 7/8.
assert.deepEqual(B.pulse('78').starts, [0, 4, 8]);
assert.deepEqual(B.pulse('68').starts, [0, 6]);
assert.equal(B.meters.length, 14);
assert.deepEqual(B.pulse('2223').starts, [0, 4, 8, 12]);
assert.deepEqual(B.pulse('3223').starts, [0, 6, 10, 14]);
for (const { id, steps } of B.meters) {
  B.setOwnGenres([{ ...B.stellateGenre('HOUSE'), name: 'METER CHECK', meter: id }]);
  const song = B.build(null, { genre: 'METER CHECK', seed: 7 });
  assert.equal(song.band.meter, id);
  assert.equal(song.sections.length, song.band.units.length);
  for (const [i, unit] of song.band.units.entries()) {
    const section = song.sections[i];
    assert.equal(section.bars * 16, unit.bars * (id === '128' ? 16 : steps), id);
    const scene = song.scenes.find(s => s.id === section.scene);
    for (const t of song.band.members) {
      const p = song.tracks[t].patterns[scene.pats[t]];
      if (!p) continue;
      assert.equal(unit.bars * steps % p.len, 0, id + ' partial pattern');
      assert(p.notes.every(x => Number.isFinite(x.s + x.l + x.n + x.v) && x.s >= 0 && x.s < p.len && x.l >= 1), id);
    }
  }
}
B.setOwnGenres([]);
for (const { name, practice, tuning, themes, dials = {}, style } of genres.filter(g => g.practice || g.tuning)) {
  for (const seed of [7, 88]) {
    const song = B.build(null, { genre: name, seed, dials: Object.fromEntries(Object.keys(dials).map(k => [k, Dials.DIALS[k].rest])) });   // (as written: a dial may play across the practice)
    if (tuning) {
      assert.deepEqual(song.tuning, tuning);
      assert.notEqual(song.tuning.scale, tuning.scale);
    }
    for (const m of [1, 2, 3]) {
      const t = song.band.members[m]; if (t < 0) { assert(!/[1-9a-i]/.test(themes[m - 1]) || !song.band.form.some(f => !f.with || f.with.includes(PARTS[m])), name + ' part ' + m + ' is missing'); continue; }
      const bars = B.flatten(song, t);
      assert(bars.flat().length, name + ' silent part ' + m);
      if (m === 1 && practice === 'DRONE' && style !== 'chant')
        assert(bars.flat().every(x => (x.n - song.key) % 12 === 0), name);
      if (m >= 2 && practice === 'RESPONSE' && style !== 'chant')   // (a chant's voices answer by sections)
        assert(bars.every((b, i) => !b.length || (i + m) % 2 === 1), name);
      if (m >= 2 && practice === 'INTERLOCK' && !B.genre(name).timeline)   // (who leans on a bell, or is named to solo, leaves his own half of the beat)
        assert(bars.flat().every(x => Math.floor(x.s / (song.band.meter === '128' ? 1 : 2)) % 2 === m - 2), name);
      if (m === 3 && practice === 'FLEXIBLE' && style !== 'chant')
        assert(song.tracks[t].patterns.some(p => p.notes.some(x => x.o)), name);
    }
  }
}
console.log('All ten meters align with Arrange. Ensemble and tuning examples checked across two seeds.');
