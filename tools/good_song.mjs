#!/usr/bin/env node
// What makes a song good, by numbers a musician can read (docs/GOOD-SONG.md).
//   node tools/good_song.mjs jobs whole|spoilt|scores|seeds OUT.json [GENRE,GENRE]   takes to make: tools/listen/takes.js these OUT.json
// The ear that judges them is tools/listen/ears.mjs. Nothing here changes a genre.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { ROOT, band, read } from './genre_songs.mjs';

const require = createRequire(import.meta.url), argv = process.argv.slice(2);
export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const SEED = 7;

/** every genre's name and which of the ten families it is in */
export function families() {
  const at = require('./genres.js').folders(), all = read('ui/spl/genres/families.json').families;
  return new Map(read('ui/genres.json').genres.map(g => [g.name, (all.find(f => Object.hasOwn(f.folders, at.get(slug(g.name)))) || { name: 'OTHER' }).name]));
}
/** the genres with nobody singing: her faults are not the song's */
export function unsung(B) {
  return B.genres().map(g => g.name).filter(genre => !B.build(null, { genre, seed: SEED }).tracks.some(t => /, sung/.test(String(t.sound))));
}

// one of each kind that has a tune, changes and an ending to spoil
const TO_SPOIL = ['NOCTURNE', 'MINUET', 'SWING', 'JIG', 'TANGO', 'HOUSE', 'WEST FILM', 'OTTOMAN'];
// printed music, on the instruments of a genre near it; few that everybody knows
const PRINTED = [['NOCTURNE', 'mendelssohn-gondola'], ['ETUDE', 'scriabin-etude'], ['PIANO SONATA', 'mozart-fantasy-d-minor'], ['CHARACTER', 'burgmuller-arabesque'], ['RAGTIME', 'joplin-bethena'],
  ['STRING QT', 'mayer-scherzo'], ['STRING QT', 'saint-georges-rondeau'], ['FUGUE', 'bach-kommst-du'], ['FUGUE', 'buxtehude-nun-bitten'], ['CHARACTER', 'schumann-foreign-lands']];

const JOBS = {
  whole: (B, names) => (names || unsung(B)).map(genre => ({ id: 'w-' + slug(genre), kind: 'song', genre, seed: SEED, whole: true })),
  spoilt: (B, names) => (names || TO_SPOIL).flatMap(genre => {
    const all = B.build(null, { genre, seed: SEED }).band.bars, end = all - all % 4, mid = { bar: 8, bars: 24 }, last = { bar: end - 16, bars: 16 };
    const one = (spoil, at) => ({ id: 'x-' + slug(genre) + '-' + spoil, kind: 'song', genre, seed: SEED, ...at, spoil: spoil === 'plain' || spoil === 'ending' ? null : spoil });
    return [one('plain', mid), ...['shuffled', 'looped', 'offkey', 'flat'].map(s => one(s, mid)), one('ending', last), one('cut', last)];
  }),
  scores: () => PRINTED.map(([players, score]) => ({ id: 'p-' + score, kind: 'song', score, players, secs: 180 })),
  seeds: (B, names) => names.flatMap(genre => [1, 2, 3, 4].map(seed => ({ id: 's-' + slug(genre) + '-' + seed, kind: 'song', genre, seed, whole: true }))),
};

if (process.argv[1] === import.meta.filename) {
  const [what, ...rest] = argv;
  if (what === 'jobs' && JOBS[rest[0]]) {
    const l = JOBS[rest[0]](band(), rest[2]?.split(',')); writeFileSync(rest[1], JSON.stringify(l, null, 1)); console.log(l.length + ' takes to make');
  } else { console.error('jobs: see the top of this file'); process.exit(1); }
}
void readFileSync; void join; void ROOT;
