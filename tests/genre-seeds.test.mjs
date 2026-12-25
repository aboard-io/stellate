import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const B = require('../ui/stellate.js');
B.setGenres(require('../ui/genres.json'));
B.usePresets({ patches: require('../ui/presets/patches.json'), kits: require('../ui/presets/kits.json') });
const g = B.genre('WALTZ'), score = require('../ui/scores/waltz-1793.json');
assert.equal(g.score, score.id);
assert.deepEqual(score.table.flat().sort((a,b) => a-b), Array.from({ length: 176 }, (_, i) => i + 1));
assert.equal(score.bars.length, 176);
assert.equal(score.table[4][0], 148); // The example printed in Simrock's instructions
for (const row of score.table) assert(score.endings[row[7]]);
for (const bar of [...score.bars, ...Object.values(score.endings)]) {
  assert.equal(bar.length, 2);
  for (const hand of bar) {
    assert(hand.length);
    assert(hand.every(([s, n, l]) => s >= 0 && s + l <= 6 && l > 0 && n >= 21 && n <= 108));
  }
}
const make = (seed, part) => B.rollScore(g, score, seed, part == null ? undefined : { part, seed: 7 });
const song = make(7);
assert.deepEqual(make(7), song);
assert.equal(song.band.bars, 24);
assert.equal(song.sections.reduce((n, s) => n + s.bars, 0) * 16, 24 * 6);
for (const [hand, t] of song.tracks.entries()) {
  if (hand === 2) { assert.equal(t.name, 'PIANO'); assert.deepEqual(song.tracks.map(x => x.playsInto ?? -1), [2, 2, -1]); continue; }
  assert.equal(t.patch.name, 'Grand piano, model'); // (the score's own sound, by its name in the library)
  const [first, repeat, last] = t.patterns;
  for (const p of t.patterns) assert.equal(p.len, 48);
  const prefix = p => p.notes.filter(n => n.s < 42);
  assert.deepEqual(prefix(first), prefix(repeat));
  if (!hand) assert.notDeepEqual(first.notes, repeat.notes);
  for (const [index, p] of t.patterns.entries()) {
    const source = song.band.score.picks[index === 2 ? 1 : 0];
    for (const [i, id] of source.entries()) {
      const original = index === 1 && i === 7 ? score.endings[id] : score.bars[id - 1];
      assert.deepEqual(p.notes.filter(x => Math.floor(x.s / 6) === i).map(x => [x.s % 6, x.n, x.l]), original[hand]);
    }
  }
  assert.deepEqual(make(8, 0).tracks[hand].patterns.slice(0, 2), [first, repeat]);
  assert.deepEqual(make(8, 1).tracks[hand].patterns[2], last);
}
for (const part of [0, 1]) {
  const next = make(8, part).band.score;
  assert.deepEqual(next.picks[part], song.band.score.picks[part]);
  assert.notDeepEqual(next.picks[1 - part], song.band.score.picks[1 - part]);
}
assert.throws(() => B.rollScore(B.genre('HOUSE'), score, 1), /score/);
assert.throws(() => B.rollScore(g, { ...score, table: [] }, 1), /table/);
console.log('Simrock table, both hands, first and second endings, held sections and seed replay passed.');

// Sorting the SUB expansions, measuring and comparing must leave the song untouched.
const a = B.build(null, { genre: 'HOUSE', seed: 7 });
const save = JSON.stringify(a);
const snap = B.seedProfile(a);
const same = B.seedDifference(snap, B.seedProfile(a));
assert.equal(JSON.stringify(a), save);
assert.equal(same.form, false);
for (const [k, v] of Object.entries(same)) if (k !== 'form') assert.equal(v.changed, 0);
assert.equal(B.seedDifference(snap, { ...snap, meter: '34' }), null);
assert.equal(B.seedDifference(snap, { ...snap, genre: 'DUB' }), null);
const b = structuredClone(a);
b.tracks[b.band.members[3]].patterns.forEach(p => p.notes.forEach(x => { x.v = 50; }));
assert.deepEqual(B.seedDifference(snap, B.seedProfile(b)), same);
const noDrums = B.build(null, { genre: 'NOCTURNE', seed: 7 });
const quiet = B.seedDifference(B.seedProfile(noDrums), B.seedProfile(noDrums));
assert.equal(quiet.drums.compared, 0);
assert(quiet.harmony.compared && !quiet.harmony.changed);
const cwd = new URL('../', import.meta.url);
const lines = readFileSync(new URL('docs/GENRE-SEEDS.tsv', cwd), 'utf8').replace(/\n$/, '').split('\n');
assert.equal(lines.length, B.genres().length + 1);
for (const line of lines.slice(1)) assert.equal(line.split('\t')[4], '28');
const sample = ['GREGORIAN', 'HOUSE', 'KHYAL', 'WALTZ'];
const audit = execFileSync(process.execPath, ['tools/genre-seeds.js', ...sample], { cwd, encoding: 'utf8' });
assert.equal(audit, lines.filter((s, i) => !i || sample.includes(s.split('\t')[0])).join('\n') + '\n');
console.log('Read-only bar comparisons and the seed report passed.');
