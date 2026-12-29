// SPDX-License-Identifier: MIT
// What the score library shows: a real name, somebody who liked it, and one of each piece.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepSolid, restoreSongs } from '../tools/scores/solid.mjs';

const score = (title, comp, r = {}, more = {}) => ({
  title, comp, subtitle: '', arr: '', shelf: 'Keyboard', living: 1, hidden: 0, catalogue: '', ...more,
  r: { bars: 60, notes: 600, views: 500, rating: 0, n_ratings: 0, ...r },
});
const left = items => { keepSolid(items); return items.filter(it => !it.hidden).map(it => it.title + ' ' + it.r.bars); };

test('one of each piece, the fullest and best liked', () => {
  const elise = more => ({ catalogue: 'WoO 59', ...more });
  assert.deepEqual(left([
    score('Für Elise WoO 59', 'Ludwig van Beethoven', { bars: 17, notes: 90 }, elise()),
    score('Für Elise WoO 59', 'Ludwig van Beethoven', { bars: 127, notes: 1100, rating: 4.8, n_ratings: 90 }, elise()),
    score('Für Elise WoO 59', 'Ludwig van Beethoven', { bars: 151, notes: 1500 }, elise({ arr: 'Somebody' })),
  ]), ['Für Elise WoO 59 127']);
});

test('no unknown names, drafts, scraps, bare dances or hymns nobody opened', () => {
  assert.deepEqual(left([
    score('Canon in D', 'Unknown composer', { rating: 5, n_ratings: 40 }),
    score('Nocturne remix', 'Frédéric Chopin'), score('Mazurka', 'Frédéric Chopin', { bars: 6 }),
    score('Waltz', 'Traditional'), score('My heart is filled', 'Robert Lowry', { views: 7 }, { shelf: 'Hymns' }),
    score('Scherzo', 'xX_player_Xx', { rating: 5, n_ratings: 40 }),
  ]), []);
});

test('a score already hidden or a copy is left as it was', () => {
  const copy = score('Clair de lune', 'Claude Debussy'); copy.r.duplicate_of = 'x';
  keepSolid([copy]); assert.equal(copy.hidden, 0);
});

test('restore one complete familiar song only when absent in public', () => {
  const hymn = (r = {}, more = {}) => score('Abide with Me', 'Adam Geibel', {
    licence: 'Public Domain', notes_kept: 1, notes: 156, raw_notes: 156, matched_notes: 156,
    bars: 16, parts: 2, views: 5, ...r,
  }, { shelf: 'Hymns', hidden: 1, hideReason: 'not solid', ...more });
  const best = hymn({ views: 10 });
  const rows = [best, hymn(), hymn({ duplicate_of: 'x' }), hymn({ licence_conflict: 1 }),
    hymn({ bars: 6 }), hymn({ notes_kept: 0 }), hymn({ matched_notes: 100 }),
    hymn({ licence: '' }), hymn({ views: 2000 }, { hideReason: 'exercise' }),
    hymn({ views: 3000 }, { arr: 'New Arranger' }), hymn({}, { title: 'A New Song' })];
  restoreSongs(rows, () => true);
  assert.deepEqual(rows.filter(it => !it.hidden), [best]);
  const absent = hymn();
  restoreSongs([absent], () => false);
  assert.equal(absent.hidden, 1);
  restoreSongs([absent, hymn({}, { hidden: 0, living: 0 })], () => true);
  assert.equal(absent.hidden, 1);
  // A private version cannot stand in for a public one, even if it looked
  // eligible before checking the heading. Prefer the named tune.
  const eventide = hymn({ views: 1 }, { subtitle: 'Eventide' });
  restoreSongs([absent, eventide, hymn({ prior_living: 1 }, { hidden: 0, living: 0 })], () => true);
  assert.equal(absent.hidden, 1);
  assert.equal(eventide.hidden, 0);
});
