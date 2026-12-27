#!/usr/bin/env node
// What each genre's dials do to its songs (ui/genre-dials.js). A dial is turned and everything else, the seed too, stays:
//   at rest it changes nothing; turned, it changes something; and the further it is turned the more it changes.
//   node tools/genre_dials.mjs [GENRE ...]     every genre, or these: what is wrong, and a line a dial
//   node tools/genre_dials.mjs --all DIAL ...  a dial on every genre, whether it has it or not
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { band, read } from './genre_songs.mjs';

const B = band(), G = createRequire(import.meta.url)('../ui/genre-dials.js'), PLAY = G.play;
let bars = null;
G.play = (c, dials, groups) => { const out = PLAY(c, dials, groups); if (!groups) bars = JSON.parse(JSON.stringify(out)); return out; };
/** a song and what the four players play in it */
export function hear(genre, seed, dials) { const song = B.build(null, { genre, seed, dials }); return { song, bars }; }
/** how far one performance is from another: a note only one has is 1, a note both have is how differently it is played */
export function apart(a, b) {
  let d = 0;
  for (let m = 0; m < 4; ++m) for (let i = 0; i < Math.max(a[m].length, b[m].length); ++i) {
    const of = l => { const o = new Map(); for (const x of l || []) { let k = x.s + ' ' + x.n; while (o.has(k)) k += '+'; o.set(k, x); } return o; }, p = of(a[m][i]), q = of(b[m][i]);
    for (const [k, x] of p) { const y = q.get(k); if (!y) { ++d; continue; } d += Math.min(1, Math.abs(x.v - y.v) / 80 + Math.abs((x.o || 0) - (y.o || 0)) / 100 + Math.abs(x.l - y.l) / 16 + Math.abs((x.r || 1) - (y.r || 1)) / 4 + ((x.g || 0) !== (y.g || 0) ? 0.3 : 0) + ((x.a || 0) !== (y.a || 0) ? 0.3 : 0)); }
    for (const k of q.keys()) if (!p.has(k)) ++d;
  }
  return d;
}
const mean = l => l.reduce((a, x) => a + x, 0) / l.length;
const tempo = (a, b) => { const at = (s, bar) => { const p = s.tempo || []; let i = p.findLastIndex(x => x.bar <= bar); if (i < 0) return s.bpm; const y = p[i + 1]; return y ? p[i].bpm + (y.bpm - p[i].bpm) * (bar - p[i].bar) / (y.bar - p[i].bar) : p[i].bpm; }; const end = Math.max(...[a, b].flatMap(s => (s.tempo || []).map(p => p.bar)), 1); return mean(Array.from({ length: 800 }, (_, i) => Math.abs(at(a, i / 800 * end) - at(b, i / 800 * end)))); };
const mix = (a, b) => { const of = s => JSON.stringify([s.tracks.map(t => [t.sends, t.inserts, t.eq]), s.mix, s.fx, s.buses]).match(/-?\d+(\.\d+)?/g).map(Number), x = of(a), y = of(b); return x.reduce((d, v, i) => d + Math.abs(v - (y[i] ?? 0)), Math.abs(x.length - y.length) * 20); };
/** what a dial does to a genre: {far: how far from rest at each stop, wrong: what is not as it should be} */
export function turn(genre, dial, seed = 7) {
  const D = G.DIALS[dial], rest = D.rest, sides = D.mid ? [[50, 25, 0], [50, 75, 100]] : [[0, 25, 50, 75, 100]], wrong = [], far = [];
  for (const stops of sides) {
    const songs = stops.map(v => hear(genre, seed, { ...Object.fromEntries(G.NAMES.map(n => [n, G.DIALS[n].rest])), [dial]: v })), d = songs.map(s => D.play ? apart(songs[0].bars, s.bars) : D.time ? tempo(songs[0].song, s.song) : mix(songs[0].song, s.song));
    far.push(d);
    if (!d[d.length - 1]) wrong.push('does nothing at ' + stops[stops.length - 1]);
    d.forEach((x, i) => { if (i && x < d[i - 1] * 0.97) wrong.push(stops[i] + ' changes less than ' + stops[i - 1]); });
    songs.forEach((s, i) => { if (!s.song.tracks.some(t => t.patterns.some(p => p.notes.length))) wrong.push('silent at ' + stops[i]); });
  }
  return { rest, far, wrong };
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const args = process.argv.slice(2), all = args[0] === '--all', list = read('ui/genres.json').genres || read('ui/genres.json'), want = args.map(x => x.toUpperCase()), sum = {}; let bad = 0, done = 0;
  const per = Math.max(1, +(process.env.EVERY || 1));
  for (const g of list.filter((g, i) => all ? i % per === 0 : !want.length || want.includes(g.name))) for (const d of all ? args.slice(1).concat(args.length < 2 ? G.NAMES : []) : Object.keys(g.dials || {})) {
    const r = turn(g.name, d); ++done; (sum[d] ||= []).push(...r.far.map(x => x[x.length - 1]));
    if (r.wrong.length) { ++bad; console.log(g.name.padEnd(18), d.padEnd(12), r.wrong.join('; '), r.far.map(x => x.map(y => y.toFixed(1)).join(' ')).join(' | ')); }
  }
  for (const d of Object.keys(sum).sort()) console.log(d.padEnd(12), String(sum[d].length).padStart(4), 'turned, mean change', mean(sum[d]).toFixed(1));
  if (!done) { console.log('No dial was turned'); ++bad; }
  console.log(bad ? bad + ' wrong' : done + ' turned. Every dial does nothing at rest, something when turned, and more the further it is turned.'); process.exitCode = bad ? 1 : 0;
}
