// The dials (ui/genre-dials.js): each does one thing, the more the further it is turned, and nothing at rest; what they
// may not touch; and where a script says them. tools/genre_dials.mjs turns every dial of every genre.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { read } from '../tools/genre_songs.mjs';
import { apart, hear, turn } from '../tools/genre_dials.mjs';

const require = createRequire(import.meta.url), D = require('../ui/genre-dials.js'), G = require('../ui/genre-spl.js'), B = require('../ui/stellate.js');
const genres = read('ui/genres.json').genres, ok = s => console.log('ok   ' + s), ATREST = Object.fromEntries(D.NAMES.map(n => [n, D.DIALS[n].rest]));

assert.deepEqual([...D.ORDER].sort(), [...D.NAMES].sort(), 'every dial has its turn');
for (const g of genres) { const n = Object.keys(g.dials || {}); assert.ok(n.length >= 5 && n.length <= 9, g.name + ' has ' + n.length + ' dials'); assert.ok(n.every(k => D.DIALS[k]), g.name); }
ok('every genre has a few dials');

const has = new Map(); genres.forEach(g => Object.keys(g.dials).forEach(d => has.set(d, [...(has.get(d) || []), g.name])));
for (const d of D.NAMES) { assert.ok(has.has(d), 'no genre has ' + d); const l = has.get(d), genre = l[Math.floor(l.length / 2)], r = turn(genre, d, 11); assert.deepEqual(r.wrong, [], d + ' in ' + genre + ' ' + JSON.stringify(r.far)); }
ok('each dial: nothing at rest, something when turned, more the further it is turned (' + D.NAMES.length + ')');

// a dial moves only its own players
const only = (genre, dial, players) => { const a = hear(genre, 3, ATREST).bars, b = hear(genre, 3, { ...ATREST, [dial]: 80 }).bars; for (let m = 0; m < 4; ++m) { const one = x => [0, 1, 2, 3].map(q => q === m ? x[q] : []); assert.equal(apart(one(a), one(b)) > 0, players.includes(m), genre + ' ' + dial + ' and player ' + m); } };
for (const [g, d, who] of [['MINUET', 'trills', [3]], ['MINUET', 'hands', [1, 3]], ['TRAP', 'hat_rolls', [0]], ['BLUES', 'walking', [1]], ['REGGAE', 'skank', [2]], ['NOCTURNE', 'broken', [2]], ['MINUET', 'rubato', []], ['DUB', 'echo', []]]) only(g, d, who);
ok('a dial moves only its own players');

const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
same(B.build(null, { genre: 'MINUET', seed: 5 }), B.build(null, { genre: 'MINUET', seed: 5 }));
for (const s of [1, 7]) { const { bars } = hear('MINUET', s, { rubato: 100, hands: 100, trills: 100 }), g = B.genre('MINUET'); for (const m of [1, 2, 3]) { const [lo, hi] = B.castRange(g, m); assert.ok(bars[m].flat().every(x => x.n >= lo && x.n <= hi && x.s >= 0 && x.s < 12 && Math.abs(x.o || 0) <= 48)); } }
for (const name of ['MINUET', 'NOCTURNE', 'TANGO']) { const { song } = hear(name, 7, { rubato: 100, pauses: 100, hurries: 100, slows: 100 }); assert.ok(song.tempo.length > 4 && song.tempo.every((p, i, a) => p.bpm >= 20 && p.bpm <= 300 && (!i || p.bar >= a[i - 1].bar))); }
{ // nobody lurches: a pause is a beat drawn out and then the old speed, a section keeps the speed it says to its end
  const secs = [{ role: 'VERSE', nth: 0, start: 0, bars: 8 }, { role: 'VERSE', nth: 1, start: 8, bars: 8, tempo: 50 }], c = o => ({ seed: 1, secs, total: 16, BN: 16, BT: 4, ...o });
  assert.deepEqual(D.time(c(), {}, 100, 16).map(p => [p.bar, p.bpm]), [[0, 100], [8, 100], [8, 50], [16, 50]]);
  const t = D.time(c({ secs: secs.map(s => ({ ...s, tempo: undefined })) }), { pauses: 100 }, 100, 16).map(p => [p.bar, p.bpm]);
  assert.deepEqual(t.slice(0, 5), [[0, 100], [3.75, 100], [4, 20], [4, 100], [7.75, 100]]);
}
ok('the same seed is the same song; notes stay in range and in the bar, and the tempo in order');

{ // what the genre says of a drum stands, and a chant keeps a syllable to a note
  B.setOwnGenres([{ ...B.stellateGenre('HOUSE'), name: 'HELD', never: { C: [4, 12] }, always: { K: [0] }, dials: { claps: 100, chops: 100, busy: 0 } }]);
  const { bars } = hear('HELD', 7); assert.ok(bars[0].flat().some(x => x.n === 2) && !bars[0].flat().some(x => x.n === 2 && [4, 12].includes(x.s))); B.setOwnGenres([]);
  for (const name of ['GREGORIAN', 'STICHERON', 'ZEMA', 'CHAZZANUT']) for (const d of ['trills', 'melisma', 'graces', 'hands', 'room']) { const { song, bars: b } = hear(name, 7, { [d]: 80 }), t = song.tracks[song.band.members[3]]; assert.equal(t.lyric.trim().split(/\s+/).length, b[3].flat().length, name + ' ' + d); }
  ok('never and always stand, and a chant has a syllable a note');
}
{ // in a script
  const of = n => G.read(B.stellateGenre(n)), m = G.make({ ...of('MINUET'), dials: { trils: 4, hands: 101 } });
  assert.deepEqual(m.errors.map(e => e.path), ['dials.trils', 'dials.hands']); assert.match(m.errors[0].say, /Try trills/);
  assert.equal(G.blend(of('MINUET'), of('WALTZ'), 50).dials.hands, Math.round(of('MINUET').dials.hands / 2));
  assert.ok(G.complete('let genre = {\n  dials: {tri}\n}', 27).list.some(x => x.text === 'trills' && /shake/.test(x.about)));
  ok('a script: a wrong name, a number too high, half of another genre, and completion');
}
