// The melody engine (ui/generators/melody.js): many tunes from one description, the same one from the same seed, and each parameter
// does what it says. Then every genre: many leads, in its player's reach, and another tune under the same band.
import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
import { band } from '../tools/genre_songs.mjs';
const require = createRequire(import.meta.url), M = require('../ui/generators/melody.js'), B = band(), genres = require('../ui/genres.json').genres, ok = s => console.log('ok   ' + s);
const ION = [0, 2, 4, 5, 7, 9, 11], CH = [[0, 4, 7], [7, 11, 2], [9, 0, 4], [5, 9, 0]];
const tune = (T, seed, o) => M.compose(T, Object.assign({ seed, kind: 'verse', nth: 0, bars: 8, N: 16, BT: 4, starts: [0, 8], scale: ION, lim: [-9, 13], chord: b => CH[b % 4], free: false }, o));
const seeds = Array.from({ length: 24 }, (_, i) => i + 1), many = (T, f, o) => seeds.reduce((a, s) => a + f(tune(T, s, o)), 0) / seeds.length, flat = t => t.flat(), jumps = t => { const l = flat(t); return l.slice(1).map((x, i) => Math.abs(x.deg - l[i].deg)); }, mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);

for (const [name, S] of Object.entries(M.STYLES)) {
  const N = S.bar || 16; for (const [k, v] of Object.entries(S)) if (k !== 'about' && k !== 'bar') assert.equal(M.check(k, v, N), '', name + ' ' + k); assert.ok(S.about, name);
  const o = { N, starts: N === 16 ? [0, 8] : [0, 6] }, all = seeds.map(s => tune({ style: name }, s, o)); assert.ok(new Set(all.map(x => JSON.stringify(x))).size > 20, name + ' says the same thing'); assert.deepEqual(tune({ style: name }, 5, o), all[4]);
  for (const t of all) { assert.equal(t.length, 8); assert.ok(flat(t).length, name); t.forEach(l => l.forEach((x, i) => { assert.ok(Number.isInteger(x.at) && x.at >= 0 && x.at < N && x.len >= 1 && x.deg >= -9 && x.deg <= 13 && Math.abs(x.o || 0) <= 48, name + ' ' + JSON.stringify(x)); if (i) assert.ok(x.at + (x.o || 0) / 100 > l[i - 1].at + (l[i - 1].o || 0) / 100, name); })); }
}
ok('every style is well formed and makes many tunes, the same from the same seed (' + Object.keys(M.STYLES).length + ')');

const rises = (k, lo, hi, f, more) => { const a = many({ ...more, [k]: lo }, f), b = many({ ...more, [k]: hi }, f); assert.ok(b > a, k + ': ' + a + ' to ' + b); };
rises('leaps', 5, 70, t => mean(jumps(t).map(d => d > 1 ? 1 : 0))); rises('repeats', 0, 70, t => mean(jumps(t).map(d => d === 0 ? 1 : 0))); rises('triplets', 0, 80, t => flat(t).filter(x => x.o).length); rises('chromatic', 0, 80, t => flat(t).filter(x => x.alt).length, { by: 'line' });
rises('rests', 0, 80, t => mean(t.filter((_, b) => b % 4 === 3).map(l => 16 - Math.max(...l.map(x => x.at + x.len))))); rises('held', 20, 100, t => mean(flat(t).map(x => x.len))); rises('notes', [1, 3], [10, 14], t => flat(t).length, { style: 'classical', rhythms: undefined }); rises('offbeat', 0, 100, t => mean(flat(t).map(x => x.at % 4 ? 1 : 0)), { style: 'polka' });
for (const e of [1, 5]) assert.ok(seeds.every(s => { const l = tune({ ends: [e], by: 'song' }, s)[7]; return ((l[l.length - 1].deg % 7) + 7) % 7 === e - 1; }), 'ends on ' + e);
assert.ok(seeds.every(s => flat(tune({ range: [1, 5], leaps: 60 }, s)).every(x => x.deg >= -2 && x.deg <= 7)));
{ let same = 0, all = 0; for (const s of seeds) { const t = tune({ phrases: 'aaba', by: 'riff' }, s); ++all; if (JSON.stringify(t[0].map(x => x.at)) === JSON.stringify(t[1].map(x => x.at))) ++same; } assert.equal(same, all, 'a bar that returns has its rhythm'); }
ok('each parameter does what it says');

let least = 99; const lead = x => x.tracks[x.band.members[3]];
for (const { name } of genres) { if (B.isChant(name)) continue; const said = new Set(); for (const seed of [1, 2, 3, 4, 5, 6]) { const x = B.build(null, { genre: name, seed }), t = lead(x); assert.ok(t, name + ' has no lead at seed ' + seed); said.add(JSON.stringify(t.patterns.map(p => p.notes.map(n => [n.s, (n.n - x.key + 120) % 12])))); } least = Math.min(least, said.size);
  // (a genre with its own tunes plays those: one written out, or a few to choose from)
  const g = B.genre(name), want = g.written || g.dials?.varies === 0 ? 1 : g.choose?.themes?.[2]?.length || 6; assert.ok(said.size >= Math.min(6, want), name + ' gives ' + said.size + ' leads from six seeds'); }
ok('every genre whose tune is not written gives another lead for each of six seeds');
{ const a = B.build(null, { genre: 'HOUSE', seed: 4 }), b = B.build(null, { genre: 'HOUSE', seed: 4, takes: { melody: 9 } }), t = x => JSON.stringify(x.tracks.slice(0, 3).map(q => q.patterns)); assert.equal(t(a), t(b)); assert.notDeepEqual(lead(a).patterns, lead(b).patterns); const c = B.build(null, { genre: 'HOUSE', seed: 4, themes: [null, null, null, '1---3---5---3---'] }); assert.notDeepEqual(lead(a).patterns, lead(c).patterns); }
ok('another tune leaves the band as it was, and a line typed plays in its place');
