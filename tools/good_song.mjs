#!/usr/bin/env node
// What makes a song good, by numbers a musician can read (docs/GOOD-SONG.md).
//   node tools/good_song.mjs jobs whole|spoilt|scores|seeds|turned OUT.json [GENRE,GENRE]   takes to make: tools/listen/takes.js these OUT.json
//   node tools/good_song.mjs steady HEARD.json[,MORE.json]            how far the ear's marks for one song move, and what that leaves to learn
//   node tools/good_song.mjs read JOBS.json SHAPES.json        each song's shape (tools/song_shape.mjs), from its notes
//   node tools/good_song.mjs fit HEARD.json SHAPES.json        from shape to mark, judged on families it never saw
//   node tools/good_song.mjs watch JOBS.json TAKES_FOLDER OUT.json  what must not be mistaken for music: length, brightness, how much sounds at once
//   node tools/good_song.mjs say HEARD.json SHAPES.json MORE.json   the model's mark for songs it has not been told about
//     (fit HEARD.json SHAPES.json music WATCH.json says how much of the marks those alone would foretell)
// The ear that judges them is tools/listen/ears.mjs. Nothing here changes a genre.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { band, read } from './genre_songs.mjs';

const require = createRequire(import.meta.url), argv = process.argv.slice(2);
export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const SEED = 7;

/** every genre's name and which of the ten families it is in */
export function families() {
  const all = read('ui/spl/genres/families.json').families;
  return new Map(read('ui/genres.json').genres.map(g => [g.name, (all.find(f => Object.hasOwn(f.folders, g.folder)) || { name: 'OTHER' }).name]));
}
/** the genres with nobody singing: her faults are not the song's */
export function unsung(B) {
  return B.genres().map(g => g.name).filter(genre => !B.build(null, { genre, seed: SEED }).tracks.some(t => /, sung/.test(String(t.sound))));
}

// one of each kind that has a tune, changes and an ending to spoil
const TO_SPOIL = ['NOCTURNE', 'MINUET', 'SWING', 'JIG', 'TANGO', 'HOUSE', 'WEST FILM', 'OTTOMAN'];
// printed music, on the instruments of a genre near it; few that everybody knows
const PRINTED = [['NOCTURNE', 'mendelssohn-gondola'], ['ETUDE', 'scriabin-etude'], ['CHARACTER', 'burgmuller-arabesque'], ['RAGTIME', 'joplin-bethena'],
  ['STRING QT', 'mayer-scherzo'], ['STRING QT', 'saint-georges-rondeau'], ['FUGUE', 'bach-kommst-du'], ['FUGUE', 'buxtehude-nun-bitten'], ['CHARACTER', 'schumann-foreign-lands']];

const JOBS = {
  whole: (B, names) => (names || unsung(B)).map(genre => ({ id: 'w-' + slug(genre), kind: 'song', genre, seed: SEED, whole: true })),
  spoilt: (B, names) => (names || TO_SPOIL).flatMap(genre => {
    const all = B.build(null, { genre, seed: SEED }).band.bars, end = all - all % 4, mid = { bar: 8, bars: 24 }, last = { bar: end - 16, bars: 16 };
    const one = (spoil, at) => ({ id: 'x-' + slug(genre) + '-' + spoil, kind: 'song', genre, seed: SEED, ...at, spoil: spoil === 'plain' || spoil === 'ending' ? null : spoil });
    return [one('plain', mid), ...['shuffled', 'looped', 'offkey', 'flat'].map(s => one(s, mid)), one('ending', last), one('cut', last)];
  }),
  scores: () => PRINTED.map(([players, score]) => ({ id: 'p-' + score, kind: 'song', score, players, whole: true })),
  // one thing changed at a time, all else the same: the dial as the genre has it against the dial well up, and a part fewer
  turned: (B, names) => (names || ['JIG', 'TANGO', 'SURF', 'CONCERT', 'RAGTIME', 'SWING', 'SYNTHWAVE', 'MINUET']).flatMap(genre => {
    const own = B.genre(genre).dials || {}, one = (how, more) => ({ id: 't-' + slug(genre) + '-' + how, kind: 'song', genre, seed: SEED, whole: true, ...more });
    return [...[['varies', 90], ['dropouts', 50], ['answers', 90]].map(([d, v]) => one(d, { dials: { ...own, [d]: v } })), one('shorter', { shorter: true })];
  }),
  seeds: (B, names) => names.flatMap(genre => [1, 2, 3, 4].map(seed => ({ id: 's-' + slug(genre) + '-' + seed, kind: 'song', genre, seed, whole: true }))),
};

// ---------------------------------------------------------------- numbers
const sum = l => l.reduce((a, b) => a + b, 0), mean = l => (l.length ? sum(l) / l.length : NaN), sq = x => x * x, f2 = x => (x < 0 ? '' : ' ') + x.toFixed(2);
const sd = l => Math.sqrt(sum(l.map(x => sq(x - mean(l)))) / (l.length - 1)), json = f => JSON.parse(readFileSync(f, 'utf8'));
export function corr(a, b) { const p = mean(a), q = mean(b); return sum(a.map((x, i) => (x - p) * (b[i] - q))) / Math.sqrt(sum(a.map(x => sq(x - p))) * sum(b.map(x => sq(x - q))) || 1); }
const ranks = l => { const s = [...l].sort((a, b) => a - b); return l.map(x => (s.indexOf(x) + s.lastIndexOf(x)) / 2); }, rankCorr = (a, b) => corr(ranks(a), ranks(b));
function dice(seed) { let x = seed; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }

/** a mark is the song, the company it was heard in, and chance: each song's marks with its companies' levels taken off */
export function level(heard, key) {
  const said = heard.flatMap(h => h.said.map(s => ({ id: h.id, met: s.met ?? s.round, y: s[key] }))).filter(s => Number.isFinite(s.y)), all = mean(said.map(s => s.y)), song = new Map(), met = new Map();
  const ease = (by, other, k, more) => { const g = Map.groupBy(said, s => s[k]); for (const [id, l] of g) by.set(id, sum(l.map(s => s.y - all - (other.get(s[k === 'id' ? 'met' : 'id']) || 0))) / (l.length + more)); };
  for (let i = 0; i < 40; ++i) { ease(met, song, 'met', 1); ease(song, met, 'id', 0); }
  return { all, song, met, said, left: said.map(s => ({ ...s, y: s.y - (met.get(s.met) || 0) })) };
}
/** how much of a mark is the song: the share of what sets marks apart that a second hearing would find again */
export function steadiness(left) {
  const g = [...Map.groupBy(left, s => s.id).values()].filter(l => l.length > 1), within = sum(g.map(l => sum(l.map(s => sq(s.y - mean(l.map(x => x.y))))))) / sum(g.map(l => l.length - 1));
  const n = mean(g.map(l => l.length)), between = Math.max(0, sq(sd(g.map(l => mean(l.map(s => s.y))))) - within / n);
  return { songs: g.length, n, noise: Math.sqrt(within), apart: Math.sqrt(between), one: between / (between + within), all: between / (between + within / n) };
}

// ---------------------------------------------------------------- the model: a straight line through a few features, held short
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; ++i) { let p = i; for (let r = i; r < n; ++r) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < n; ++r) if (r !== i) { const k = M[r][i] / M[i][i]; for (let c = i; c <= n; ++c) M[r][c] -= k * M[i][c]; } }
  return M.map((r, i) => r[n] / r[i]);
}
export function ridge(X, y, hold) {
  const d = X[0].length, m = X[0].map((_, j) => mean(X.map(r => r[j]))), s = X[0].map((_, j) => sd(X.map(r => r[j])) || 1), a = mean(y), Z = X.map(r => r.map((x, j) => (x - m[j]) / s[j]));
  const A = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => sum(Z.map(r => r[i] * r[j])) + (i === j ? hold * y.length : 0))), w = solve(A, Array.from({ length: d }, (_, i) => sum(Z.map((r, k) => r[i] * (y[k] - a)))));
  return { w, say: r => a + sum(r.map((x, j) => w[j] * (x - m[j]) / s[j])) };
}
const HOLDS = [0.1, 0.3, 1, 3, 10, 30, 100];
/** each group's marks foretold by a model that never saw the group; how short it is held is chosen the same way, inside */
export function foretell(X, y, group, holds = HOLDS) {
  const out = Array(y.length), miss = (hold, rows) => { let e = 0; for (const g of new Set(rows.map(i => group[i]))) { const t = rows.filter(i => group[i] !== g); if (t.length < 10) continue; const M = ridge(t.map(i => X[i]), t.map(i => y[i]), hold); for (const i of rows) if (group[i] === g) e += sq(M.say(X[i]) - y[i]); } return e; };
  for (const g of new Set(group)) {
    const rows = y.map((_, i) => i).filter(i => group[i] !== g), hold = holds.length > 1 ? holds.map(h => [miss(h, rows), h]).sort((a, b) => a[0] - b[0])[0][1] : holds[0], M = ridge(rows.map(i => X[i]), rows.map(i => y[i]), hold);
    y.forEach((_, i) => { if (group[i] === g) out[i] = M.say(X[i]); });
  }
  return out;
}
/** the same with the few features that go most with the marks, picked anew each time from the families it may see */
function foretellFew(X, y, group, few = 7) {
  const out = Array(y.length);
  for (const g of new Set(group)) {
    const rows = [...y.keys()].filter(i => group[i] !== g), Y = rows.map(i => y[i]), pick = X[0].map((_, j) => [Math.abs(corr(rows.map(i => X[i][j]), Y)), j]).sort((a, b) => b[0] - a[0]).slice(0, few).map(p => p[1]), M = ridge(rows.map(i => pick.map(j => X[i][j])), Y, 0.3);
    y.forEach((_, i) => { if (group[i] === g) out[i] = M.say(pick.map(j => X[i][j])); });
  }
  return out;
}
/** each mark foretold by the mean of the others: all of them, or its family's, eased toward all */
const others = (y, group, ease = 4) => y.map((_, i) => { const all = mean(y.filter((_, j) => j !== i)), l = y.filter((_, j) => j !== i && group[j] === group[i]); return (sum(l) + ease * all) / (l.length + ease); });
const without = (y, group) => y.map((_, i) => mean(y.filter((_, j) => group[j] !== group[i])));
/** a feature against the genre's own family: how far this song is from its kin (a small family leans on everybody) */
export function kin(X, group) {
  const all = X[0].map((_, j) => mean(X.map(r => r[j]))), of = new Map([...Map.groupBy(X.keys(), i => group[i])].map(([g, l]) => [g, all.map((a, j) => (sum(l.map(i => X[i][j])) + 3 * a) / (l.length + 3))]));
  return X.map((r, i) => r.map((x, j) => x - of.get(group[i])[j]));
}

/** what a listener may be pleased by that is not the piece: read from the take, and counted in its notes */
async function watch(jobs, dir) {
  const { piece } = await import('./song_shape.mjs'), B = band(), out = {};
  for (const j of jobs) {
    const b = readFileSync(dir + '/' + j.id + '.wav'), x = new Int16Array(b.buffer.slice(b.byteOffset + 44, b.byteOffset + b.length - b.length % 2)), rate = 24000, wide = 3 * rate, lev = []; let d = 0, e = 0;
    for (let i = 1; i < x.length; ++i) { d += sq(x[i] - x[i - 1]); e += sq(x[i]); }
    for (let i = 0; i + wide <= x.length; i += wide) { let s = 0; for (let k = i; k < i + wide; ++k) s += sq(x[k]); lev.push(10 * Math.log10(s / wide + 1)); }
    const secs = x.length / rate, P = piece(B, B.build(null, { genre: j.genre, seed: j.seed })), notes = sum(P.bars.map(r => sum(r.map(t => t.length))));
    lev.sort((a, c) => a - c); out[j.id] = { secs, bright: Math.log2(Math.sqrt(d / e) * rate / (2 * Math.PI)), level_range: lev.at(-1 - Math.floor(lev.length / 10)) - lev[Math.floor(lev.length / 10)], notes_a_second: notes / secs, players: mean(P.bars.map(r => r.filter(t => t.length).length)), bpm: P.bpm, drums: +P.bars.some(r => r.some((t, k) => P.drum[k] && t.length)) };
  }
  return out;
}

/** what was heard, from one file or several (A.json,B.json): a song's marks together */
function hearings(files) {
  const by = new Map();
  for (const f of files.split(',')) for (const h of Object.values(json(f))) { const was = by.get(h.id); by.set(h.id, was ? { ...was, said: [...was.said, ...h.said] } : h); }
  return [...by.values()];
}

async function shapes(jobs) {
  const { piece, shape } = await import('./song_shape.mjs'), B = band(), out = {};
  for (const j of jobs) {
    let song = j.score ? await require('./listen/scores.js')(j.score) : B.build(null, { genre: j.genre, seed: j.seed ?? SEED, ...(j.dials ? { dials: j.dials } : {}) });
    if (j.shorter) song = require('./listen/spoil.js').shorter(song);
    if (j.bars) song = require('./listen/spoil.js').layOut(B, song, { ...j, seed: 1 }).song;
    out[j.id] = shape(piece(B, song));
  }
  return out;
}

function steady(heard) {
  const keys = Object.keys(heard[0].said[0]).filter(k => typeof heard[0].said[0][k] === 'number' && !['round', 'seat'].includes(k));
  console.log('                songs  hearings  a mark moves  songs differ  one hearing  all hearings');
  for (const k of keys) { const s = steadiness(level(heard, k).left); console.log(k.padEnd(16) + [s.songs, s.n.toFixed(1), s.noise.toFixed(1), s.apart.toFixed(1), s.one.toFixed(2), s.all.toFixed(2)].map(x => String(x).padStart(9)).join('   ')); }
}

function fit(heard, S, key = 'music', side = null) {
  const at = families(), rows = heard.filter(h => S[h.id] && at.has(h.genre)), L = level(rows, key), y = rows.map(h => L.song.get(h.id)), group = rows.map(h => at.get(h.genre)), names = Object.keys(S[rows[0].id]);
  const raw = rows.map(h => names.map(n => S[h.id][n])), X = kin(raw, group), all = sum(y.map(v => sq(v - mean(y)))), good = p => 1 - sum(y.map((v, i) => sq(v - p[i]))) / all, line = (what, p) => {
    const draw = dice(3), some = Array.from({ length: 300 }, () => { const l = y.map(() => Math.floor(draw() * y.length)), z = l.map(i => y[i]), m = mean(z); return 1 - sum(l.map(i => sq(y[i] - p[i]))) / sum(z.map(v => sq(v - m))); }).sort((a, b) => a - b);
    let right = 0, n = 0; y.forEach((a, i) => { for (let j = 0; j < i; ++j) if (group[i] !== group[j] && Math.abs(a - y[j]) > 1) { ++n; right += p[i] === p[j] ? 0.5 : +((p[i] > p[j]) === (a > y[j])); } });
    console.log('  ' + what.padEnd(58) + f2(good(p)) + '  (' + some[15].toFixed(2) + ' to ' + some[284].toFixed(2) + ')  ' + f2(rankCorr(y, p)) + '   ' + (100 * right / n).toFixed(0) + '%');
  };
  console.log(rows.length + ' songs in ' + new Set(group).size + ' families; ' + key + ' ' + (L.all).toFixed(1) + ', spread ' + sd(y).toFixed(1));
  const st = steadiness(L.left); if (st.songs) console.log('the most that could be explained: ' + mean(rows.map(h => sq(st.apart) / (sq(st.apart) + sq(st.noise) / h.said.length))).toFixed(2) + ' (the rest is the ear, not the song)');
  console.log('  foretold                                                    share  (nine draws in ten)  order  pairs of songs put right');
  line('the mean (families never seen)', without(y, group)); line('shape, as it is (families never seen)', foretell(raw, y, group)); line('shape, against its family (families never seen)', foretell(X, y, group));
  const foretold = foretellFew(raw, y, group); line('the seven likeliest features (families never seen)', foretold);
  if (side) { const Q = rows.map(h => Object.values(side[h.id])), b = raw.map((r, i) => [...r, ...Q[i]]); line('what is not the piece: length, brightness, density ...', foretell(Q, y, group)); line('that and shape', foretell(b, y, group)); console.log('    ' + Object.keys(side[rows[0].id]).map((n, j) => n + f2(corr(Q.map(r => r[j]), y))).join(', ')); }
  const real = good(foretell(raw, y, group, [1])), turn = dice(5); let beat = 0;
  for (let k = 0; k < 200; ++k) {
    const o = [...y.keys()]; for (let i = o.length - 1; i > 0; --i) { const q = Math.floor(turn() * (i + 1)); [o[i], o[q]] = [o[q], o[i]]; }
    const z = o.map(i => y[i]), p = foretell(raw, z, group, [1]); if (1 - sum(z.map((v, i) => sq(v - p[i]))) / all >= real) ++beat;
  }
  console.log('  (shape at one fixed hold: ' + real.toFixed(2) + '; marks dealt out at random did as well in ' + beat + ' of 200)');
  const kinOnly = others(y, group), over = y.map((v, i) => v - kinOnly[i]); line('its family\'s mean (the song itself left out)', kinOnly);
  line('its family\'s mean, and shape against the family', foretell(X, over, rows.map((_, i) => i % 12)).map((r, i) => r + kinOnly[i]));
  const roll = dice(9), W = names.map(() => []);
  for (let t = 0; t < 400; ++t) { const pick = y.map(() => Math.floor(roll() * y.length)); ridge(pick.map(i => X[i]), pick.map(i => y[i]), 1).w.forEach((w, j) => W[j].push(w)); }
  const whole = ridge(X, y, 1).w, alone = names.map((_, j) => corr(X.map(r => r[j]), y));
  if (process.env.FORETOLD) writeFileSync(process.env.FORETOLD, JSON.stringify(Object.fromEntries(rows.map((h, i) => [h.id, { genre: h.genre, family: group[i], heard: y[i], few: foretold[i] }]))));
  console.log('  what counts (marks for one spread more of it; same sign in 400 draws; alone)');
  names.map((n, j) => ({ n, w: whole[j], sure: W[j].filter(w => Math.sign(w) === Math.sign(whole[j])).length / 400, r: alone[j] })).sort((a, b) => Math.abs(b.w) - Math.abs(a.w)).forEach(r => console.log('  ' + r.n.padEnd(18) + f2(r.w) + '   ' + (100 * r.sure).toFixed(0).padStart(3) + '%   ' + f2(r.r)));
}

/** the marks the model would give to other songs (their shapes, from `read`), learnt from those that were heard */
function say(heard, S, more) {
  const rows = heard.filter(h => S[h.id]), L = level(rows, 'music'), M = ridge(rows.map(h => Object.values(S[h.id])), rows.map(h => L.song.get(h.id) + L.all), 1);
  for (const [id, s] of Object.entries(more)) console.log(id.padEnd(36) + M.say(Object.values(s)).toFixed(1));
}

if (process.argv[1] === import.meta.filename) {
  const [what, ...rest] = argv;
  if (what === 'jobs' && JOBS[rest[0]]) {
    const l = JOBS[rest[0]](band(), rest[2]?.split(',')); writeFileSync(rest[1], JSON.stringify(l, null, 1)); console.log(l.length + ' takes to make');
  } else if (what === 'steady') steady(hearings(rest[0]));
  else if (what === 'read') { const s = await shapes(json(rest[0])); writeFileSync(rest[1], JSON.stringify(s, null, 1)); console.log(Object.keys(s).length + ' songs read'); }
  else if (what === 'fit') fit(hearings(rest[0]), json(rest[1]), rest[2], rest[3] && json(rest[3]));
  else if (what === 'say') say(hearings(rest[0]), json(rest[1]), json(rest[2]));
  else if (what === 'watch') { const s = await watch(json(rest[0]), rest[1]); writeFileSync(rest[2], JSON.stringify(s, null, 1)); }
  else { console.error('jobs, steady, read, watch, fit or say: see the top of this file'); process.exit(1); }
}
