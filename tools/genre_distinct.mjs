#!/usr/bin/env node
// How unlike each other the genres come out, measured on the songs they make and not on their records.
//   node tools/genre_distinct.mjs [--seeds 1,7,88,301] [--json OUT] [--pairs 30] [--only NAME,NAME]
// Each song is measured ten ways. In each way a distance is 0 (the same) to 1 (nothing shared), and the total is their
// weighted mean. A genre is known when a song of its own, at another seed, is the nearest of every other song to it.
import { writeFileSync } from 'node:fs';
import { band, read } from './genre_songs.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const seeds = arg('seeds', '1,7,88,301').split(',').map(Number), B = band();
const cat = new Map(read('ui/presets/patches.json').map(p => [p.name, p.cat]));
export const WAYS = { rhythm: 3, tempo: 2, swing: 1, harmony: 2, bass: 2, tune: 2, density: 1, form: 1, sounds: 3, mix: 1 };

const PC = { MAJOR: [0, 2, 4, 5, 7, 9, 11], MINOR: [0, 2, 3, 5, 7, 8, 10] };
const NUM = { i: 0, ii: 1, iii: 2, iv: 3, v: 4, vi: 5, vii: 6 };
const share = o => { const t = Object.values(o).reduce((a, b) => a + b, 0); if (t) for (const k in o) o[k] /= t; return o; };
const add = (o, k, v = 1) => { o[k] = (o[k] || 0) + v; };

function measure(song) {
  const bars = new Map(), M = song.band.members, first = {};
  for (const s of song.sections) bars.set(s.scene, (bars.get(s.scene) || 0) + s.bars);
  const total = song.sections.reduce((a, s) => a + s.bars, 0) || 1, f = { tempo: song.bpm, swing: song.swingDiv === 8 ? song.swing - 50 : (song.swing - 50) / 2, density: [0, 0, 0, 0], sounds: [], mix: [], rhythm: {}, bassAt: {}, bassStep: {}, tuneAt: {}, tuneStep: {}, harmony: {}, form: {} };
  M.forEach((t, m) => {
    const tr = t >= 0 && song.tracks[t]; if (!tr) { f.sounds.push(null); f.mix.push([0, 0, 0, 0, 0]); return; }
    f.sounds.push(tr.sound); f.mix.push([(tr.level || 0) / 100, (tr.pan || 0) / 100, ...tr.sends.map(x => x / 127)]);
    for (const sc of song.scenes) {
      const p = tr.patterns[sc.pats[t]], w = bars.get(sc.id) || 0; if (!p || !w) continue;
      const pbars = p.len / 16, notes = p.notes.slice().sort((a, b) => a.s - b.s || b.n - a.n);
      f.density[m] += notes.length / pbars * w / total;
      const at = m === 0 ? f.rhythm : m === 1 ? f.bassAt : m === 3 ? f.tuneAt : null, step = m === 1 ? f.bassStep : m === 3 ? f.tuneStep : null; let last = null, seen = -1;
      for (const n of notes) {
        const s = Math.floor(n.s % 16), v = w / pbars / total;
        if (m === 0) { add(at, n.n + ':' + s, v * n.v / 100 * (n.p ?? 100) / 100); continue; }
        if (!at || n.s === seen) continue; seen = n.s;
        add(at, s + '/' + (n.l <= 2 ? 0 : n.l <= 6 ? 1 : 2), v); if (last != null) add(step, Math.max(-12, Math.min(12, n.n - last)), v); last = n.n;
      }
    }
  });
  const prog = new Map(song.progs.map(p => [p.id, p]));
  for (const sc of song.scenes) { const p = prog.get(sc.prog), w = bars.get(sc.id) || 0; if (!p || !w) continue; const n = p.chords.reduce((a, c) => a + c.beats, 0);
    p.chords.forEach((c, i) => { const next = p.chords[(i + 1) % p.chords.length]; add(f.harmony, c.deg.toLowerCase() + c.q, w * c.beats / n); add(f.harmony, NUM[c.deg.toLowerCase().replace(/[^iv]/g, '')] + '>' + next.deg.toLowerCase(), w * c.beats / n); }); }
  f.scale = song.scale;
  let start = 0; for (const s of song.band.form) add(f.form, s.role, s.bars), start += s.bars; f.bars = start;
  ['rhythm', 'bassAt', 'bassStep', 'tuneAt', 'tuneStep', 'harmony', 'form'].forEach(k => share(f[k]));
  return f;
}
const half = (a, b) => { let d = 0; for (const k in a) d += Math.abs(a[k] - (b[k] || 0)); for (const k in b) if (!(k in a)) d += b[k]; const e = !Object.keys(a).length + !Object.keys(b).length; return e === 1 ? 1 : d / 2; };
const cap = x => Math.min(1, x);
function apart(a, b) {
  return {
    rhythm: half(a.rhythm, b.rhythm), tempo: cap(Math.abs(Math.log2(a.tempo / b.tempo)) * 1.5), swing: cap(Math.abs(a.swing - b.swing) / 12),
    harmony: 0.75 * half(a.harmony, b.harmony) + (a.scale === b.scale ? 0 : 0.25), bass: (half(a.bassAt, b.bassAt) + half(a.bassStep, b.bassStep)) / 2, tune: (half(a.tuneAt, b.tuneAt) + half(a.tuneStep, b.tuneStep)) / 2,
    density: a.density.reduce((s, x, i) => s + cap(Math.abs(Math.log2((x + 1) / (b.density[i] + 1))) / 2), 0) / 4, form: 0.7 * half(a.form, b.form) + 0.3 * cap(Math.abs(Math.log2(a.bars / b.bars))),
    sounds: a.sounds.reduce((s, x, i) => s + (x === b.sounds[i] ? 0 : x && b.sounds[i] && i && cat.get(x) === cat.get(b.sounds[i]) ? 0.6 : 1), 0) / 4,
    mix: a.mix.reduce((s, r, i) => s + r.reduce((q, x, k) => q + cap(Math.abs(x - b.mix[i][k]) * 2), 0) / 5, 0) / 4,
  };
}
const W = Object.values(WAYS).reduce((a, b) => a + b, 0), total = d => Object.entries(WAYS).reduce((s, [k, w]) => s + d[k] * w, 0) / W;
const names = B.genres().map(g => g.name), F = names.map(genre => seeds.map(seed => measure(B.build(null, { genre, seed }))));
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, median = a => a.slice().sort((x, y) => x - y)[a.length >> 1], r3 = x => Math.round(x * 1000) / 1000;

// the genres against each other, a seed at a time
const pairs = [], near = names.map(() => ({ d: 9, j: -1 })), sums = Object.fromEntries(Object.keys(WAYS).map(k => [k, 0]));
for (let i = 0; i < names.length; ++i) for (let j = i + 1; j < names.length; ++j) {
  const ds = seeds.map((_, s) => apart(F[i][s], F[j][s])), d = mean(ds.map(total)); for (const k in WAYS) sums[k] += mean(ds.map(x => x[k]));
  if (d < near[i].d) near[i] = { d, j }; if (d < near[j].d) near[j] = { d, j: i };
  if (d < 0.25) pairs.push({ a: names[i], b: names[j], d: r3(d), same: Object.keys(WAYS).filter(k => mean(ds.map(x => x[k])) < 0.05) });
}
pairs.sort((a, b) => a.d - b.d);
// is a genre's song nearer to its own at another seed than to anyone else's? and how far apart are its own seeds?
let known = 0, songs = 0; const spread = [], lost = {};
names.forEach((name, i) => { for (let s = 0; s < seeds.length; ++s) { let own = 9, other = 9, who = -1;
  for (let q = 0; q < seeds.length; ++q) if (q !== s) { const d = total(apart(F[i][s], F[i][q])); own = Math.min(own, d); spread.push(d); }
  for (let j = 0; j < names.length; ++j) if (j !== i) for (let q = 0; q < seeds.length; ++q) if (q !== s) { const d = total(apart(F[i][s], F[j][q])); if (d < other) { other = d; who = j; } }
  ++songs; if (own < other) ++known; else add(lost, name + ' as ' + names[who]); } });
const n = names.length * (names.length - 1) / 2, nn = near.map(x => x.d);
const report = { genres: names.length, seeds, nearest: { median: r3(median(nn)), mean: r3(mean(nn)), lowest: r3(Math.min(...nn)), under10: nn.filter(x => x < 0.1).length, under15: nn.filter(x => x < 0.15).length },
  known: r3(known / songs), ownSpread: r3(mean(spread)), ways: Object.fromEntries(Object.keys(WAYS).map(k => [k, r3(sums[k] / n)])), pairs: pairs.slice(0, 400), lost, near: Object.fromEntries(names.map((x, i) => [x, [names[near[i].j], r3(near[i].d)]])) };
report.distinct = Object.fromEntries(Object.entries({ sounds: f => f.sounds.join('|'), rhythm: f => JSON.stringify(f.rhythm), tempo: f => f.tempo, harmony: f => JSON.stringify(f.harmony), form: f => JSON.stringify(f.form), swing: f => f.swing }).map(([k, fn]) => [k, new Set(F.map(x => fn(x[0]))).size]));
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ ...report, pairs: undefined, lost: undefined, near: undefined }, null, 1));
for (const p of report.pairs.slice(0, Number(arg('pairs', 30)))) console.log(p.d.toFixed(3), p.a, '/', p.b, ' the same:', p.same.join(' '));
