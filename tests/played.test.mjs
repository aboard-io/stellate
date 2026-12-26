// How a part is played (ui/generators/played.js): what is exact stays exact, what is varied is varied inside its range and its
// scale, a strum crosses the strings, and the same seed plays the same.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { band } from '../tools/genre_songs.mjs';
const require = createRequire(import.meta.url), B = band(), P = require('../ui/generators/played.js'), G = require('../ui/genre-spl.js'), { genres } = require('../ui/genres.json');
const build = (genre, seed = 7) => B.build(null, { genre, seed }), bars = (s, t) => Array.from(B.flatten(s, t), l => l || []);
const ok = s => console.log('ok   ' + s);

// ---- the module alone: eight bars of one chord figure
const secs = [{ start: 0, bars: 8, role: 'VERSE', nth: 0 }], scale = [0, 2, 4, 5, 7, 9, 11];
const c = more => ({ seat: 'chords', m: 2, sound: 'Steel guitar, model', seed: 3, N: 16, BT: 4, starts: [0, 4, 8, 12], secs, key: 0, ms: 125, scale: () => scale, range: [48, 84], chord: () => [0, 4, 7], root: () => 0, tune: [], ...more });
const figure = () => Array.from({ length: 8 }, () => [0, 4, 6, 10, 12].flatMap(s => [60, 64, 67].map(n => ({ s, n, l: 2, v: 80, o: 0 })))), notes = l => l.map(b => b.map(x => [x.s, x.n]));
const H = o => ({ repeats: 'varied', dynamics: 'level', accents: 'first', strums: 'strummed', room: 'none', ...o });
assert.deepEqual(P.play(figure(), c(), H({ repeats: 'exact' })), figure(), 'exact and level is what was written');
const varied = P.play(figure(), c(), H()); assert.deepEqual(notes(varied)[0], notes(figure())[0], 'the first time is as written');
assert(new Set(notes(varied).map(String)).size >= 3, 'and then it is not a copy'); assert.deepEqual(varied, P.play(figure(), c(), H()), 'the same seed, the same playing');
assert(varied.flat().every(x => x.n >= 48 && x.n <= 84 && scale.includes(x.n % 12) && x.s >= 0 && x.s < 16 && x.l >= 1 && x.v >= 1 && x.v <= 126));
const loud = P.play(figure(), c({ sound: 'Grand piano, model' }), H({ repeats: 'exact', dynamics: 'wide' })), v = loud.flat().map(x => x.v); assert(Math.max(...v) - Math.min(...v) > 25); assert.deepEqual(notes(loud), notes(figure()), 'loudness moves no note');
const strum = P.strummed(P.voiced(figure(), c()), c(), 'strummed')[0], down = strum.filter(x => x.s === 0).sort((a, b) => a.n - b.n), up = strum.filter(x => x.s === 6).sort((a, b) => a.n - b.n);
assert(down.length > 3 && down.every((x, i) => !i || x.o > down[i - 1].o && x.v <= down[i - 1].v), 'down from the bass, the bass the heaviest');
assert(up.length <= 3 && up.every((x, i) => !i || x.o < up[i - 1].o) && Math.max(...up.map(x => x.v)) < down[0].v, 'up from the top, with fewer strings, lighter');
const tune = () => Array.from({ length: 16 }, () => [[0, 72], [4, 76], [8, 74], [10, 72], [12, 67]].map(([s, n]) => ({ s, n, l: 2, v: 90, o: 0 }))), line = more => c({ seat: 'lead', m: 3, line: true, sound: 'Clarinet, model', secs: [{ start: 0, bars: 16, role: 'VERSE', nth: 0 }], range: [55, 90], ...more });
const told = P.play(tune(), line(), H({ repeats: 'close' })), phrase = k => String(notes(told.slice(k, k + 4))), sang = P.play(tune(), line({ sound: 'Lead singer, sung' }), H());
assert(new Set([0, 4, 8, 12].map(phrase)).size >= 3, 'a tune that comes back ends another way'); assert(told.flat().every(x => scale.includes(x.n % 12)));
assert.deepEqual(sang.map(b => b.length), tune().map(b => b.length), 'a singer has a note for every syllable');
assert.deepEqual(notes(P.play(tune(), line({ secs: [{ start: 0, bars: 8, role: 'CHORUS', nth: 0 }, { start: 8, bars: 4, role: 'CHORUS', nth: 1 }] }), H())).slice(4, 12), notes(tune()).slice(4, 12), 'a hook is a hook');
const level = l => { const v = l.flat().map(x => x.v); return v.reduce((a, b) => a + b, 0) / v.length; }, busy = () => Array.from({ length: 8 }, () => [0, 2, 4, 6, 8, 10, 12, 14].map(s => ({ s, n: 76, l: 2, v: 90 })));
assert(Math.abs(level(P.strummed(P.play(figure(), c({ tune: busy() }), H({ dynamics: 'shaped', room: 'leaves' })), c(), 'strummed')) - 80) < 3, 'a hand is no quieter for being a hand');
ok('exact, varied, wide and strummed do what their words say');

// ---- the genres
for (const [k, S] of Object.entries(P.KINDS)) for (const [f, words] of [['repeats', P.REPEATS], ['dynamics', P.DYNAMICS], ['accents', P.ACCENTS], ['room', P.ROOM]]) for (const w of typeof S[f] === 'string' ? [S[f]] : Object.values(S[f])) assert(w in words, k + ' ' + f + ' ' + w);
assert(genres.every(g => !g.style || g.style in P.KINDS), 'every style has a hand: ' + genres.filter(g => g.style && !(g.style in P.KINDS)).map(g => g.style));
ok(genres.filter(g => g.played).length + ' genres say how they are played, and every style has a word for the rest');

// a bell is a bell: a player named for one has as many different bars in the song as its own pattern has
let bells = 0;
for (const g of genres.filter(g => (g.extras || []).some(x => /bell/i.test(x.name + ' ' + (x.who || '')))).map(g => g.name)) { const s = build(g); s.tracks.forEach((t, i) => { if (t.mode !== 3 || !/bell/i.test(t.name)) return; const l = bars(s, i).filter(b => b.length); assert(new Set(l.map(b => b.map(x => x.s + '.' + x.n).join())).size <= 4, g + ' ' + t.name); ++bells; }); }
assert(bells >= 3); ok(bells + ' bells keep their pattern');

for (const g of ['MENTO', 'SAMBA', 'RAGA', 'JAZZ']) assert.deepEqual(build(g).tracks.map((_, i) => bars(build(g), i)), build(g).tracks.map((_, i) => bars(build(g), i)), g);
ok('the same seed gives the same song');

// ---- the script
const plays = played => G.make({ name: 'TRY', played }), errs = played => (plays(played).errors || []).filter(e => /^played/.test(e.path)), one = { repeats: { all: 'varied', drums: 'exact' }, room: 'answers' };
assert.deepEqual(errs(one), []); assert(errs({ repeats: 'sometimes' }).length && errs({ repeats: { tuba: 'exact' } }).length && errs({ mood: 'happy' }).length, 'a wrong word or player is refused');
ok('a script\'s words are checked');
