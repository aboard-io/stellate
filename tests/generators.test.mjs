// The bass, the chords, the drummer and the flow (ui/generators): every style well formed, many results from one
// description, the same from the same seed, and in a song what each promises. The melody engine has its own test.
import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { band } from '../tools/genre_songs.mjs';
const require = createRequire(import.meta.url), B = band(), genres = require('../ui/genres.json').genres, ok = s => console.log('ok   ' + s), seeds = Array.from({ length: 24 }, (_, i) => i + 1);
const M = Object.fromEntries(['bassline', 'comping', 'beat', 'flow'].map(k => [k, require('../ui/generators/' + k + '.js')]));
const place = (N, seed, more) => ({ seed, kind: 'verse', N, BT: N === 16 ? 4 : N === 12 ? 4 : 2, starts: [0, 8].filter(s => s < N), kick: [0, 6, 10], bars: [{ K: [0, 4, 8, 12].filter(s => s < N), S: [4, 12].filter(s => s < N), H: [0, 2, 4, 6, 8, 10].filter(s => s < N) }], ...more });

for (const [id, E] of Object.entries(M)) { const ALIKE = ['drone', 'cycle', 'stride', 'punk chords', 'jig', 'waltz', 'oompah', 'gong'];
  for (const [name, S] of Object.entries(E.STYLES)) { assert.ok(S.about, name); for (const [k, v] of Object.entries(S)) if (k !== 'about' && k !== 'bar') { assert.ok(E.FIELDS[k], id + ' ' + name + ' ' + k); assert.equal(E.check(k, v, S.bar || 16), '', id + ' ' + name + ' ' + k); }
    for (const N of [16, 12, 8, 14, 10, 18, 20]) { const made = seeds.map(s => E.compose({ style: name }, place(N, s))); assert.deepEqual(E.compose({ style: name }, place(N, 7)), made[6]); if (N === (S.bar || 16) && !ALIKE.includes(name)) assert.ok(new Set(made.map(x => JSON.stringify(x))).size > 7, id + ' ' + name + ' says the same thing: ' + new Set(made.map(x => JSON.stringify(x))).size);
      for (const rows of made) for (const row of rows) if (Array.isArray(row)) row.forEach((x, i) => { assert.ok(Number.isInteger(x.at) && x.at >= 0 && x.at < N && x.len >= 1 && x.deg >= -9 && x.deg <= 14, name + JSON.stringify(x)); if (i) assert.ok(x.at > row[i - 1].at); }); else for (const k in row) for (const s of row[k]) assert.ok(s >= 0 && s < N); } } }
ok('every style of the four is well formed, varied, and the same from the same seed (' + Object.values(M).map(E => Object.keys(E.STYLES).length).join(', ') + ')');

for (const s of seeds) for (const b of M.beat.compose({ style: 'broken machine', kicks: 100 }, place(16, s))) for (const k of [0, 4, 8, 12]) assert.ok(b.K.includes(k), 'a kick on every beat stays');
const mean = (E, T, f) => seeds.reduce((a, s) => a + f(E.compose(T, place(16, s))), 0) / seeds.length, up = (E, k, f, T) => { const a = mean(E, { ...T, [k]: 5 }, f), b = mean(E, { ...T, [k]: 95 }, f); assert.ok(b > a, E.name + ' ' + k + ' ' + a + ' ' + b); };
const notes = r => r.flat(); up(M.beat, 'ghosts', r => r.reduce((a, b) => a + b.soft.length, 0)); up(M.bassline, 'held', r => notes(r).reduce((a, x) => a + x.len, 0)); up(M.bassline, 'offbeat', r => notes(r).filter(x => x.at % 4).length / notes(r).length); up(M.comping, 'offbeat', r => notes(r).filter(x => x.at % 4).length / notes(r).length); up(M.bassline, 'triplets', r => notes(r).filter(x => x.o).length); up(M.bassline, 'kick', r => notes(r).filter(x => [0, 6, 10].includes(x.at)).length / notes(r).length, { style: 'ballad', rhythms: [[0, 5, 9]], change: 0 }); up(M.flow, 'triplets', r => notes(r).filter(x => x.o).length); up(M.flow, 'lifts', r => notes(r).filter(x => x.deg).length);
ok('the parameters do what they say, and a kick on every beat stays');

let on = 0, all = 0; const part = (x, m) => x.tracks[x.band.members[m]], kinds = [0, 0, 0], many = [];
for (const g of genres) {
  const sets = [new Set(), new Set(), new Set()];
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const x = B.build(null, { genre: g.name, seed });
    if (g.name === 'HOUSE' && seed === 1) {
      // HOUSE seed 1 in v5, field-identical to the previous snapshot but for the operators' `harmony: 0`, which went with Neural 9.
      assert.equal(createHash('sha256').update(JSON.stringify(x)).digest('hex'),
        'ed6e6d4d573602bce8a657a5cb23a11c8c0db752c9bcf50b241312ea40cd69aa');
    }
    for (const m of [0, 1, 2]) {
      const t = part(x, m);
      if (t) sets[m].add(JSON.stringify(t.patterns.map(p =>
        p.notes.map(n => m ? n.s : [n.s, n.n]))));
    }
  }
  many.push(sets.map(s => s.size));
}
for (const m of [0, 1, 2]) { kinds[m] = many.map(x => x[m]).sort((a, b) => a - b)[many.length >> 1]; assert.ok(kinds[m] >= 5, 'part ' + m + ': ' + kinds[m] + ' of 6'); }
ok('half the genres and more give ' + kinds.join(', ') + ' different drum, bass and chord parts from six seeds');
{ const a = B.build(null, { genre: 'FUNK', seed: 4 }), b = B.build(null, { genre: 'FUNK', seed: 4, themes: [null, '1---5---1---5---', null, null] }); assert.notDeepEqual(part(a, 1).patterns, part(b, 1).patterns); assert.deepEqual(part(a, 0).patterns, part(b, 0).patterns); }
{ const a = B.build(null, { genre: 'FUNK', seed: 4 }), b = B.build(null, { genre: 'FUNK', seed: 4, takes: { bassline: 9 } }); assert.notDeepEqual(part(a, 1).patterns, part(b, 1).patterns); for (const m of [0, 2]) assert.deepEqual(part(a, m).patterns, part(b, m).patterns); }
ok('a bass line typed plays in place of the one made, and another can be had under the same band');

// the company: every seat, every way, over a song's bars; in key or in the chord, inside its range, the same for the same seed
{ const Co = require('../ui/generators/company.js'), N = 16, scale = [0, 2, 4, 5, 7, 9, 11], chords = [[0, 4, 7], [5, 9, 0], [7, 11, 2], [0, 4, 7]].map(c => [c, c]);
  const lead = [[[0, 72, 4], [4, 74, 2], [6, 76, 4]], [[0, 77, 4]], [], [[0, 74, 2], [2, 71, 6]]].map(b => b.map(([s, n, l]) => ({ s, n, l, v: 90 }))), kicks = [0, 1, 2, 3].map(() => [0, 8, 10].map(s => ({ s, n: 0, l: 1, v: 100 })));
  for (const [seat, { role, plays }] of Object.entries(Co.SEATS)) { assert(Co.WAYS[role][plays] || M.comping.STYLES[plays], seat);
    for (const way of Object.keys(Co.WAYS[role]).filter(w => w !== 'own')) for (const tune of [lead, [[], [], [], []]]) for (const range of [[36, 61], [48, 72], [55, 80]]) {
      const c = { seed: 7, bars: [kicks, [], [], tune], secs: [{ role: 'VERSE', start: 0, bars: 4 }], total: 4, N, BT: 4, starts: [0, 4, 8, 12], key: 0, scale, chords, range }, out = Co.compose(role, way, c); assert.deepEqual(out, Co.compose(role, way, c), 'the same again');
      out.forEach((bar, b) => bar.forEach(x => { assert(x.s >= 0 && x.s < N && x.l >= 1 && x.s + x.l <= N && Number.isInteger(x.n), seat + ' ' + way); if (role === 'DRUMS') assert(x.n >= 0 && x.n < 8); else assert(x.n >= range[0] - 12 && x.n <= range[1] && (scale.includes(x.n % 12) || chords[b][0].includes(x.n % 12)), seat + ' ' + way + ' ' + x.n); }));
      if (tune === lead && way !== 'answers' && way !== 'as written') assert(out.flat().length, way + ' plays something'); } }
  console.log('ok   the company: ' + Object.values(Co.WAYS).reduce((a, w) => a + Object.keys(w).length, 0) + ' ways, in key and in range'); }
