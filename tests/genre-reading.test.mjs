// A genre's reading (tools/genre-check.js, docs/GENRE-READING.md): what the music is, as data beside what is played. Its
// shape; that a wrong claim is caught; that every reading written agrees with the song made; and its part of the page.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { band } from '../tools/genre_songs.mjs';
import { reading as page } from '../ui/library-kinds/stellate/genre.mjs';

const require = createRequire(import.meta.url), B = band(), G = require('../ui/genre-spl.js'), R = require('../tools/genres.js'), C = require('../tools/genre-check.js'), ok = s => console.log('ok   ' + s);
const { readings } = await R.run(JSON.parse(readFileSync(new URL('../ui/spl/genres/index.json', import.meta.url), 'utf8')).genres), house = readings.get('HOUSE'); assert(house && readings.size >= 14, readings.size + ' readings');

{ for (const [name, r] of readings) assert.deepEqual(C.shape(r), [], name);
  const bad = (change, re) => assert.match(C.shape({ ...house, ...change })[0] || 'nothing wrong', re);
  bad({ defines: ['one'] }, /defines needs 3 to 6/); bad({ tempo: [140, 100] }, /tempo/); bad({ rhythm: undefined }, /rhythm is missing/); bad({ sure: 'maybe' }, /sure needs well/); bad({ mood: 'x' }, /mood is no part/); bad({ steps: { cowbell: [0] } }, /steps/); bad({ form: 'x'.repeat(500) }, /500 letters/);
  ok('the shape of a reading'); }
{ const wrong = change => C.check(B, G, 'HOUSE', { ...house, ...change }, [7]).filter(c => !c.ok).map(c => c.claim.split(' ')[0]);
  assert.deepEqual(wrong({}), []); assert.deepEqual(wrong({ tempo: [60, 70] }), ['tempo']); assert.deepEqual(wrong({ meter: ['3/4'] }), ['meter']); assert.deepEqual(wrong({ scale: ['rast'] }), ['scale']);
  assert.deepEqual(wrong({ steps: { kick: [2] } }), ['kick']); assert.deepEqual(wrong({ chords: 'none' }), ['chords:']); assert.deepEqual(wrong({ has: ['sitar'] }), ['has']); assert.deepEqual(wrong({ lacks: ['club kick'] }), ['lacks']);
  ok('a wrong claim is caught'); }
{ const count = bars => [...C.lengths(bars, 16).values()], n = (s, p, l) => ({ s, n: p, l });
  assert.deepEqual(count([[n(0, 60, 5), n(4, 62, 12)], []]), [4, 12], 'the step of a slur is the next note\'s'); assert.deepEqual(count([[n(12, 60, 5)], [n(0, 62, 4)]]), [4, 4], 'over the bar line too');
  assert.deepEqual(count([[n(0, 60, 16), n(4, 67, 4), n(8, 69, 4)], []]), [16, 4, 4], 'a voice held under another counts whole'); assert.deepEqual(count([[n(0, 60, 5), n(0, 64, 5), n(4, 62, 4)], []]), [5, 5, 4], 'and so does a chord'); assert.deepEqual(count([[n(0, 60, 5), n(4, 60, 4)], []]), [5, 4], 'and a note said again');
  ok('a note counts for as long as it sounds'); }
{ for (const [name, r] of readings) assert.deepEqual(C.check(B, G, name, r).filter(c => !c.ok).map(c => name + ' seed ' + c.seed + ': ' + c.claim + ', ' + c.made), []);
  ok(readings.size + ' readings agree with their songs'); }
{ const parts = page(house, k => k); assert(parts.length > 3); const all = JSON.stringify(parts); assert(all.includes(house.defines[0]) && all.includes(house.hear[0]) && all.includes(house.articles[0]) && all.includes(house.cannot[0])); assert.deepEqual(page(null, k => k), []);
  ok('on the genre\'s own page'); }
