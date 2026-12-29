// SPDX-License-Identifier: MIT
// What the score library shows: a real name, somebody who liked it, and one of each piece.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepSolid } from '../tools/scores/solid.mjs';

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
