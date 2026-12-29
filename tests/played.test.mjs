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
const c = more => { const o = { seat: 'chords', m: 2, sound: 'Steel guitar, model', seed: 3, N: 16, BT: 4, starts: [0, 4, 8, 12], secs, key: 0, ms: 125, scale: () => scale, range: [48, 84], chord: () => [0, 4, 7], root: () => 0, tune: [], ...more }; return { kept: P.kept(o), ...o }; };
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
const whole = l => l.map(b => b.map(x => [x.s, x.n, x.l, x.o || 0, x.r || 1]));
assert.deepEqual(whole(sang), whole(tune()), 'a singer has the notes, the lengths and the places of the words');
assert.deepEqual(whole(P.play(tune(), line({ sound: 'Lead singer, sung' }), H({ repeats: 'free', dynamics: 'wide', room: 'answers' }))), whole(tune()), 'and dynamics that are wide move none of them');
assert.deepEqual(notes(P.play(tune(), line({ secs: [{ start: 0, bars: 8, role: 'CHORUS', nth: 0 }, { start: 8, bars: 4, role: 'CHORUS', nth: 1 }] }), H())).slice(4, 12), notes(tune()).slice(4, 12), 'a hook is a hook');
const level = l => { const v = l.flat().map(x => x.v); return v.reduce((a, b) => a + b, 0) / v.length; }, busy = () => Array.from({ length: 8 }, () => [0, 2, 4, 6, 8, 10, 12, 14].map(s => ({ s, n: 76, l: 2, v: 90 })));
assert(Math.abs(level(P.strummed(P.play(figure(), c({ tune: busy() }), H({ dynamics: 'shaped', room: 'leaves' })), c(), 'strummed')) - 80) < 3, 'a hand is no quieter for being a hand');
ok('exact, varied, wide and strummed do what their words say');

// ---- what is kept: each reason, and that no move touches a note, a length or a place of it
const KEPT = [['written', { written: true }], ['sung', { sound: 'Contralto, sung' }], ['interlocking', { practice: 'INTERLOCK' }], ['interlocking', { practice: 'INTERLOCK', m: 1 }], ['drone', { practice: 'DRONE', m: 1 }], ['time', { m: 0, cycle: true }], ['time', { m: 0, way: 'clave' }],
  ['follows', { m: 3, way: 'thirds' }], ['loop', { loop: 2 }], ['sequenced', { m: 1, who: 'SEQUENCER' }], ['strokes', { strokes: true }], ['', {}], ['', { m: 1 }]];
for (const [why, o] of KEPT) {
  const at = c(o); assert.equal(at.kept, why, JSON.stringify(o)); const drums = at.m === 0, start = () => drums ? Array.from({ length: 8 }, () => [[0, 0], [3, 7], [6, 7], [8, 1], [12, 7]].map(([s, n]) => ({ s, n, l: 1, v: 90, o: 0 }))) : at.line ? tune() : figure();
  const played = P.play(start(), { ...at, drums, line: at.way === 'thirds' }, H({ repeats: 'free', dynamics: 'wide', room: 'answers' }));
  (why ? assert.deepEqual : assert.notDeepEqual)(whole(played), whole(start()), 'kept: ' + (why || 'nothing') + ' ' + JSON.stringify(o));
}
// a bass on its kick, bar by bar: those bars stay, the others move
const bass = () => Array.from({ length: 8 }, () => [0, 6, 8, 14].map(s => ({ s, n: 43, l: 2, v: 90, o: 0 }))), on = new Set([1, 3, 5, 7]), locked = P.play(bass(), c({ seat: 'bass', m: 1, sound: 'Upright bass, model', range: [28, 60], still: on }), H({ repeats: 'free' }));
for (const b of on) assert.deepEqual(whole([locked[b]]), whole([bass()[b]]), 'bar ' + b + ' is locked');

// a stroke changes chord in the middle of the bar: whatever is added is in the chord of its own place, or comes an
// eighth early with the next
const two = (b, s) => s < 8 ? [0, 4, 7] : [2, 5, 9], turn = () => Array.from({ length: 16 }, () => [[0, [60, 64, 67]], [4, [60, 64, 67]], [8, [62, 65, 69]], [12, [62, 65, 69]]].flatMap(([s, l]) => l.map(n => ({ s, n, l: 2, v: 80, o: 0 }))));
for (let seed = 1; seed < 40; ++seed) P.play(turn(), c({ seed, chord: two, secs: [{ start: 0, bars: 16, role: 'VERSE', nth: 0 }] }), H({ repeats: 'free', strums: 'strummed' })).forEach((l, b) => { for (const s of new Set(l.map(x => x.s))) { const own = l.filter(x => x.s === s).map(x => x.n % 12); assert(own.length < 2 || own.every(n => two(b, s).includes(n)) || s % 8 >= 6 && own.every(n => two(b, (s + 2) % 16).includes(n)), `seed ${seed} bar ${b} step ${s}: ${own}`); } });

// a passing note is between the two it joins, in a scale with gaps in it as well
const leap = () => Array.from({ length: 16 }, () => [[0, 60], [8, 67]].map(([s, n]) => ({ s, n, l: 8, v: 90, o: 0 })));
for (const of of [[0, 7], [0, 3, 5, 7, 10], [0, 2, 4, 7, 9]]) for (let seed = 1; seed < 20; ++seed) for (const l of P.play(leap(), line({ seed, scale: () => of }), H({ repeats: 'free' }))) assert(l.every(x => of.includes(x.n % 12)), of + ': ' + l.map(x => x.n));

// strings: an up stroke is three of them, a double-stop rings as written, and no string or key sounds under its next stroke
const upstroke = P.strummed([[0, 6].flatMap(s => [48, 55, 60, 64, 67].map(n => ({ s, n, l: 6, v: 80, o: 0 })))], c(), 'strummed')[0]; assert.equal(upstroke.filter(x => x.s === 0 || x.s === 1).length, 5); assert.equal(upstroke.length, 8, 'five down, three up');
const stops = P.strummed(Array.from({ length: 4 }, () => [2, 4, 10, 12].flatMap(s => [64, 67].map(n => ({ s, n, l: 2, v: 80, o: 0 })))), c({ hand: 0 }), 'strummed'); assert(stops.flat().every(x => x.l > 1.4), 'two notes at once are on two strings: ' + stops.flat().map(x => x.l));
for (const ms of [70, 125, 210]) { const l = P.strummed(P.voiced(figure(), c({ ms })), c({ ms }), 'strummed').flatMap((b, i) => b.map(x => ({ n: x.n, t: i * 16 + x.s + x.o / 100, l: x.l }))).sort((a, b) => a.t - b.t), last = new Map(); for (const x of l) { assert(x.l >= 0.35 && !(last.get(x.n) > x.t + 0.011), ms + ' ms: ' + JSON.stringify(x)); last.set(x.n, x.t + x.l); } }

// an answer waits for the end of the note that is held, over the bar line too
const long = () => Array.from({ length: 8 }, () => [{ s: 0, n: 72, l: 14, v: 90 }]), over = () => Array.from({ length: 8 }, (_, b) => b % 2 ? [] : [{ s: 8, n: 72, l: 22, v: 90 }]), quiet = o => P.play(figure(), c({ sound: 'Grand piano, model', reply: true, ...o }), H({ repeats: 'exact', room: 'answers', strums: 'hands' }));
for (const t of [long, over]) { const l = P.play(figure(), c({ sound: 'Grand piano, model', reply: true, tune: t() }), H({ repeats: 'close', room: 'answers', strums: 'hands' })); assert(!l.some((b, i) => b.some(x => x.n > 72 && x.s < 14)), 'nobody answers a singer who is still singing'); }

// in three, the last eighth of a beat is the weak one that lifts; a kept part is as long as it is written
for (const [N, BT, starts] of [[12, 6, [0, 6]], [18, 6, [0, 6, 12]], [12, 3, [0, 3, 6, 9]]]) { const l = P.strummed([Array.from({ length: BT === 3 ? N : N / 2 }, (_, i) => BT === 3 ? i : 2 * i).flatMap(s => [48, 55, 60, 64].map(n => ({ s, n, l: 2, v: 80, o: 0 })))], c({ N, BT, starts }), 'strummed')[0]; for (const s of starts) { const own = l.filter(x => x.s === s).sort((a, b) => a.n - b.n); assert(own.length === 4 && own.at(-1).o > own[0].o, `${N}: the beat at ${s} is a down stroke`); } }
// what is written soft beside what is written loud stays beside it: an inner part does not come up to the tune
const soft = l => l.map(b => b.map(x => ({ ...x, v: x.s % 8 ? 38 : 100 }))), eased = P.play(soft(figure()), c({ sound: 'String quartet, model' }), H({ repeats: 'exact', dynamics: 'wide' })).flat(), of = k => mean(eased.filter(x => (x.s % 8 ? 38 : 100) === k).map(x => x.v)), mean = l => l.reduce((a, b) => a + b, 0) / l.length;
assert(Math.abs(of(38) - 38) < 5 && Math.abs(of(100) - 100) < 5, 'written soft ' + of(38) + ', written loud ' + of(100));
ok('what is kept is kept whole: written, sung, interlocking, in time, sequenced, locked, or following another');

// ---- the genres
const WORDS = { repeats: P.REPEATS, dynamics: P.DYNAMICS, accents: P.ACCENTS, strums: P.STRUMS, room: P.ROOM };
for (const [k, S] of [...Object.entries(P.KINDS), ...genres.filter(g => g.played).map(g => [g.name, g.played])]) for (const [f, said] of Object.entries(S)) { assert(f in WORDS, k + ' ' + f); for (const w of typeof said === 'string' ? [said] : Object.values(said)) assert(w in WORDS[f], k + ' ' + f + ' ' + w); }
assert(genres.every(g => !g.style || g.style in P.KINDS), 'every style has a hand: ' + genres.filter(g => g.style && !(g.style in P.KINDS)).map(g => g.style));
ok(genres.filter(g => g.played).length + ' genres say how they are played, and every style has a word for the rest');

// a bell is a bell: with the hands off (every word exact and level) and with them on, it strikes the same strokes in the same places
const PLAIN = { repeats: 'exact', dynamics: 'level', strums: 'block', room: 'none' }, strokes = (s, t) => bars(s, t).map(l => l.map(x => [x.s, x.n, x.o || 0, x.r || 1]).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
const same = (names, which) => { let n = 0; for (const name of names) { const g = B.genre(name), was = g.played, on = build(name); let off; try { g.played = PLAIN; off = build(name); } finally { if (was === undefined) delete g.played; else g.played = was; }
  on.tracks.forEach((t, i) => { if (which(t, g, on, i)) { assert.deepEqual(strokes(on, i), strokes(off, i), name + ' ' + t.name); ++n; } }); } return n; };
const METAL = /bell|clave|gong|shaker|timeline|triangle|bottle|\biron\b|ching|rattle|guacharaca|sekere|shekere/i, bells = same(genres.filter(g => (g.extras || []).some(x => METAL.test([x.name, x.who, x.plays]))).map(g => g.name), t => t.mode === 3 && METAL.test(t.name));
assert(bells >= 20); ok(bells + ' bells, claves, triangles, bottles and shakers strike as they do with nobody playing them again');
const cycles = same(['KHYAL', 'BADA KHYAL', 'KRITI', 'TAPPA', 'THUMRI', 'MUWASHSHAH', 'NUBA', 'CANDOMBE', 'EWE DRUMMING'].filter(n => B.genre(n)), (t, g, s, i) => i === s.band.members[0]); assert(cycles >= 5); ok(cycles + ' cycles keep every stroke');
const sung = same(['SONGWRITER', 'PYGMY', 'GREGORIAN', 'BLUES', 'KHYAL'].filter(n => B.genre(n)), t => /sung$/.test(t.sound || '')); assert(sung >= 4); ok(sung + ' sung parts keep their words');

const all = s => JSON.stringify([s.tracks, s.scenes, s.progs]); for (const g of ['MENTO', 'SAMBA', 'RAGA', 'JAZZ', 'FUNK']) { const one = build(g), two = build(g); assert.equal(all(one), all(two), g); }   // (the patterns as they are edited, their SUBs and lanes, and not the flat list alone)
ok('the same seed gives the same song');

// ---- the script
const plays = played => G.make({ name: 'TRY', played }), errs = played => (plays(played).errors || []).filter(e => /^played/.test(e.path)), one = { repeats: { all: 'varied', drums: 'exact' }, room: 'answers' };
assert.deepEqual(errs(one), []); assert.deepEqual(G.make({ ...JSON.parse(JSON.stringify(G.PLAIN)), name: 'TRY', played: { repeats: 'EXACT', strums: { all: 'Rolled' } } }, {}).genre.played, { repeats: 'exact', strums: { all: 'rolled' } }, 'a word is a word in capitals'); assert(errs({ '': 'exact' }).length && errs({ repeats: { '': 'exact' } }).length, 'a player without a name is refused'); assert(errs({ repeats: 'sometimes' }).length && errs({ repeats: { tuba: 'exact' } }).length && errs({ mood: 'happy' }).length, 'a wrong word or player is refused');
ok('a script\'s words are checked');
