// How a part comes back (ui/generators/returns.js): what is found to be a return, what each way does to it, and that a genre
// which says nothing, and a drone whatever it says, has the song it had.
import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import { band } from '../tools/genre_songs.mjs';
const require = createRequire(import.meta.url), R = require('../ui/generators/returns.js'), Co = require('../ui/generators/company.js'), G = require('../ui/genre-spl.js'), B = band(), ok = s => console.log('ok   ' + s);

const N = 16, scale = [0, 2, 4, 5, 7, 9, 11], CHORDS = [[0, 4, 7], [9, 0, 4], [5, 9, 0], [7, 11, 2]], secs = [0, 1, 2, 3].map(i => ({ role: i === 3 ? 'OUTRO' : 'VERSE', label: 'A', start: i * 8, bars: 8, nth: i }));
const H = () => Array.from({ length: 32 }, (_, b) => ({ r: [0, 5, 3, 4][b % 4], r2: [0, 5, 3, 4][b % 4], split: false, pc: CHORDS[b % 4], pc2: CHORDS[b % 4], mode: scale }));
const note = (s, n, l) => ({ s, n, l, v: 90 }), four = () => {
  const lead = [[note(0, 72, 4), note(4, 76, 4), note(8, 74, 4), note(12, 71, 4)], [note(0, 72, 8), note(8, 76, 8)], [note(0, 77, 4), note(4, 72, 2), note(6, 74, 2), note(8, 74, 4)], [note(0, 74, 6)]];
  const bass = [36, 45, 41, 43].map(n => [0, 4, 8, 12].map(s => note(s, n, 4))), chords = CHORDS.map(c => [0, 8].flatMap(s => c.map(p => note(s, 48 + p, 6))));
  const drums = [0, 1, 2, 3].map(() => [note(0, 0, 1), note(4, 1, 1), note(8, 0, 1), note(12, 1, 1)]);
  return [drums, bass, chords, lead].map(l => Array.from({ length: 32 }, (_, b) => l[b % 4].map(x => ({ ...x }))));
};
const ranges = [[0, 7], [28, 55], [45, 76], [59, 96]], place = () => { const h = H(); return { N, BT: 4, starts: [0, 4, 8, 12], key: 0, scale, H: h, secs, total: 32, range: m => ranges[m], ms: 120,
  company: (way, bars, range) => Co.compose('LEAD', way, { seed: 7, bars, secs, total: 32, N, BT: 4, starts: [0, 4, 8, 12], key: 0, scale, chords: h.map(x => [x.pc, x.pc2]), range }) }; };

assert.deepEqual(R.again(four()[3], secs).map(s => [s.from, s.n, s.nth]), [[8, 8, 1], [16, 8, 2]]);
assert.deepEqual([1, 2, 3, 4].map(n => R.wordFor(['walks', '', 'moves'], n)), ['walks', '', 'moves', 'moves']);
ok('a part that comes back is found, an ending is not one, and the last word stays');

const seats = ['drums', 'bass', 'chords', 'lead'];
for (const [m, seat] of seats.entries()) for (const way of Object.keys(R.WAYS[seat])) {
  const words = { [seat]: [way, ''] }, was = four(), a = four(), b = four(); R.play(a, words, place()); R.play(b, words, place()); assert.deepEqual(a, b, way + ' is the same each time');
  for (const q of [0, 1, 2, 3]) for (const k of [...Array(8).keys(), ...Array.from({ length: 16 }, (_, i) => 16 + i)]) assert.deepEqual(a[q][k], was[q][k], way + ' leaves the first time, the plain time and the ending alone');
  if (seat === 'lead' || !['room', 'higher', ...Object.keys(R.TUNE)].includes(way)) assert.notDeepEqual(a[m].slice(8, 16), was[m].slice(8, 16), seat + ' ' + way + ' changes what comes back');
  for (const q of [1, 2, 3]) for (const x of a[q].flat()) assert.ok(Number.isInteger(x.n) && x.n >= ranges[q][0] && x.n <= ranges[q][1] && x.s >= 0 && x.s < N && x.l >= 1 && x.s + x.l <= N && scale.includes(((x.n % 12) + 12) % 12), seat + ' ' + way + JSON.stringify(x));
}
{ const c = place(), own = four()[3], tune = R.beside(own, ['plain', 'runs'], c, 3, null); assert.deepEqual(tune.slice(0, 16), own.slice(0, 16)); assert.ok(tune.slice(16, 24).flat().length > own.slice(16, 24).flat().length);
  const chords = four()[2]; assert.deepEqual(R.beside(chords, 'runs', c, 2, null), chords, 'chords are not a tune'); }
{ const a = four(); R.play(a, { last: 'runs' }, place()); assert.deepEqual(a[3].slice(0, 16), four()[3].slice(0, 16)); assert.notDeepEqual(a[3].slice(16, 24), four()[3].slice(16, 24)); }
ok('every way of the four is in key, in range and in its bar, the same each time, and only where the part comes back');

const h = H(), was = H(); R.harmonised(h, secs, { harmony: ['relative'], turn: true }); assert.deepEqual(h.slice(0, 7), was.slice(0, 7)); assert.deepEqual([h[10].r, h[14].r], [1, 1]);
for (const way of Object.keys(R.WAYS.harmony)) { const home = () => { const l = H(); for (const k of [7, 15, 23, 31]) l[k] = { ...l[0] }; return l; }, w = home(), x = R.harmonised(home(), secs, { harmony: [way] }); assert.notDeepEqual(x.slice(8, 16), w.slice(8, 16), way); assert.deepEqual(x.slice(24), w.slice(24), way); }
ok('the second time has other chords, the first and the ending have their own');

const song = (genre, returns) => JSON.stringify(B.build(null, { genre, seed: 7, returns })), all = { lead: ['divisions'], bass: ['walks'], chords: ['higher'] };
const moves = { harmony: ['relative', 'descends'], turn: true };
for (const genre of ['RAGA', 'DHRUPAD']) assert.equal(song(genre, moves), song(genre), genre + ' keeps its one chord');
assert.notEqual(song('MINUET', moves), song('MINUET')); assert.notEqual(song('MINUET', all), song('MINUET'));
ok('a drone has no other chords whatever is asked');

const f = G.FIELDS.filter(x => x.path.startsWith('returns.')); assert.ok(f.length >= 6);
for (const x of f.filter(y => y.words)) { const w = Object.keys(x.words), r = {}; assert.equal(x.ok(w[0]), ''); assert.ok(x.ok('nothing like it')); x.put(r, [w[0], 'plain']); assert.deepEqual(x.read(r), [w[0], 'plain'], x.path); }
ok('a genre says it in words, and they are read back');
