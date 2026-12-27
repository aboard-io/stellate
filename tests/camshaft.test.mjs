// CAMSHAFT on the page and in the engine as the song plays it (its sound alone: tests/camshaft.cpp).
//   node tests/camshaft.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const at = f => new URL('../ui/' + f, import.meta.url), ok = t => console.log('ok   ' + t);
const require = createRequire(import.meta.url), H = require('./headless.js').boot(); await H.ready;
for (const f of ['kit/fx-shapes.js', 'kit/fx-camshaft.js']) (0, eval)(readFileSync(at(f), 'utf8'));
const W = globalThis.window, M = H.M || W.S88, F = W.S88Camshaft, sheet = W.S88Effect.sheet(W.S88Micro.NATIVE_FACES.CAMSHAFT), T = M.INSERT_TYPES.find(t => t.name === 'CAMSHAFT');

// ---- one thing in three places
const cpp = readFileSync(new URL('../src/stellate88/Camshaft.cpp', import.meta.url), 'utf8'), list = name => cpp.split(name)[1].match(/= \{([^;]*)\};/)[1];
const starts = list('AT[COUNT]').match(/[\d.]+/g).map(Number);
assert.deepEqual(T.params.map(q => q.def), starts); assert.deepEqual(sheet.params.map(q => q.def), starts);
const texts = [...list('TEXT[LANES]').matchAll(/"([^"]*)"/g)].map(m => m[1]);
assert.deepEqual(sheet.rows.map(r => r.text), texts); assert.deepEqual(M.CAMSHAFT_ROWS, texts);
const each = list('EACH_COSTS[LANES]').match(/\d+/g).map(Number); assert.equal(M.camshaftCost(starts, texts), 45 + each.reduce((a, c, l) => a + (texts[l] ? c : 0), 0)); assert.equal(M.INS_COST.CAMSHAFT, M.camshaftCost(starts, texts));
ok('its settings, its lanes and its price start alike in the engine, the song and the page');

// ---- the words of a lane
for (const [text, lane, want] of [['100_ . 7?60/ 3.5', 0, '100_ . 7?60/ 3.5'], ['-150 -20 .', 4, '-100 -20'], ['99', 3, '24'], ['', 0, ''], [Array(40).fill('5').join(' '), 1, Array(32).fill('5').join(' ')]]) assert.equal(M.writeRow(M.readRow(text, lane)), want);
assert.equal(new Set(sheet.presets.map(p => p.name)).size, 20);
for (const p of sheet.presets) { assert(p.rows.some(r => r), p.name); p.rows.forEach((r, l) => { const len = F.count(p.values[5 + 3 * l] ?? starts[5 + 3 * l]); assert(!r || r.split(' ').length <= len, `${p.name}, lane ${l}: ${r.split(' ').length} steps in ${len}`); }); }
const g = F.held(M.readRow('80_ 20 . 50/ 10', 0), 5); assert.deepEqual(g.map(q => [q.a, q.b, q.much, q.to]), [[0, 1, 80, 0], [2, 2, 0, 50], [3, 3, 50, 10], [4, 4, 10, 80]]);
ok('a lane is read and written alike, and no preset has steps that are never reached');

// ---- in the engine: the song's own place, its tempo, its loop
const { song } = await import('../tools/turns.mjs'), SR = 48000, e = await require('../tools/spl-engine.js')(SR);
/** a held chord through its level lane: how open it is at a time, and the sound @param {any} more of the song @param {string} level @param {number} secs @param {any} from */
function heard(more, level, secs, from = null, len = 16, back = null, again = 50) {
  const out = [1, 0].map(on => {
    const p = starts.slice(); Object.assign(p, { 1: 100, 3: again, 5: Math.round((len - 2) / 30 * 100), 6: 100, 25: 100, 26: 0, 27: 0, 41: 50 });
    const S = song({ patterns: [{ name: 'A', len: 16, notes: Array.from({ length: 16 }, (_, k) => ({ s: k, n: 57, l: 3, v: 100 })) }], inserts: [{ type: 'CAMSHAFT', p, rows: [level, '', '', '', '', '', ''], mix: 100, on }] }, more);
    e.call('stop'); for (let i = 0; i < 300; ++i) e.process(128);
    assert.equal(e.call('setSong', JSON.stringify(S)), true); e.call('transport', { mode: 'SONG' }); if (from != null) e.call('locate', from); else e.call('locate', 0); e.call('play'); if (back) e.call('locate', back);
    const n = Math.ceil(secs * SR / 128), y = new Float32Array(n * 128); for (let i = 0; i < n; ++i) y.set(e.process(128)[0], i * 128);
    return { y, song: S };
  });
  // (what the pattern takes away is given back, up to 6 dB: how far a step is open is told without it)
  const row = M.readRow(level, 0).slice(0, len), up = Math.min(2, 1 / Math.sqrt(row.reduce((a, s) => a + s.likely / 100 * (s.much / 100) ** 4, 0) / len));
  const gain = t => { const a = Math.max(0, Math.round(t * SR)); let x = 0, y = 0; for (let i = a; i < a + 24; ++i) { x += Math.abs(out[1].y[i]); y += Math.abs(out[0].y[i]); } return y / (x + 1e-9) / up; };
  return { gain, song: out[0].song, y: out[0].y };
}
/** every step begins where the song says, to a millisecond: open by its place, shut 4 ms before and a moment after it ends */
function onGrid(what, more, time, steps) {
  const { gain } = heard(more, Array(16).fill('100 .').join(' ').split(' ').slice(0, 16).join(' '), time(steps) + 0.05); let n = 0;
  for (let k = 2; k < steps; ++k) { const t = time(k), before = gain(t - 0.0045), after = gain(t + 0.002); ++n; assert(k % 2 ? before > 0.97 && after < 0.03 : before < 0.03 && after > 0.97, `${what}, step ${k}: ${before.toFixed(3)} before, ${after.toFixed(3)} after`); }
  return n;
}
let seen = 0; const flat = bpm => k => k * 15 / bpm;
for (const bpm of [71, 120, 187]) seen += onGrid('at ' + bpm, { bpm }, flat(bpm), 60);
{ const line = song({}, { bpm: 90, tempo: [{ bar: 0, bpm: 90, to: 'LINE' }, { bar: 3, bpm: 160, to: 'HOLD' }] }), map = M.tempoMap(line); seen += onGrid('on a line from 90 to 160', { bpm: 90, tempo: line.tempo }, k => map.at(k), 60); }
seen += onGrid('swung', { bpm: 104, swing: 62 }, k => (k + (k % 2 ? (62 - 50) / 25 : 0) * 0.5) * 15 / 104, 60);
ok(`${seen} steps begin on the song's own grid: three tempos, a tempo that turns, a swing`);

// a loop's seam and the middle of a bar: what is heard there is what is written there. A lane of 5 against the bar, each round alike
const FIVE = '100 . . 60 .', want = k => [1, 0, 0, 0.36, 0][k % 5];
{ const each = 15 / 120, whole = heard({ sections: [{ scene: 's', bars: 2 }] }, FIVE, 9, null, 5), part = heard({}, FIVE, 9, { bar: 2 }, 5, { bar: 2, at: 4 }); // (the song's own end; the page's loop from bar 2 to 4, sent back once)
  for (let k = 1; k < 70; ++k) for (const [a, from] of k < 64 ? [[whole, 0], [part, 32]] : [[whole, 0]]) { const at = k % 32, g = a.gain(k * each + 0.03); assert(Math.abs(g - want(from + at)) < 0.03, `round ${Math.floor(k / 32)} from ${from}, step ${at}: ${g.toFixed(3)} for ${want(from + at)}`); }
  const b = heard({}, FIVE, 2, { bar: 1 + 7 / 16 }, 5); for (let k = 1; k < 14; ++k) { const g = b.gain(k * each + 0.03); assert(Math.abs(g - want(23 + k)) < 0.03, `from the middle, step ${23 + k}: ${g.toFixed(3)}`); } }
ok('a loop, and a start in the middle of a bar, have the steps that are written there');

// the dice are the song's: twice the same, and so an export is what was heard
{ const dice = '100?50 100?50 80?30 100?70', twice = [0, 1].map(() => heard({}, dice, 2, null, 4).y); assert.deepEqual(twice[0], twice[1]);
  const late = heard({}, dice, 1, { bar: 0.5 }, 4), all = heard({}, dice, 2, null, 4); for (let k = 1; k < 7; ++k) assert(Math.abs(late.gain(k * 0.125 + 0.03) - all.gain(1 + k * 0.125 + 0.03)) < 0.03, 'dice, step ' + k); }
ok('the dice fall the same every time, from wherever the song starts');

// the song's metre reaches the engine: Dice again each bar is a bar of a waltz in a waltz (song.meter, SongGrid.bar)
for (const [meter, bar] of [[{ num: 3, den: 4 }, 12], [{ num: 7, den: 8 }, 14], [{ num: 3, den: 4, unmetered: 1 }, 16], [null, 16]]) {
  const { gain } = heard({ meter }, Array(16).fill('100?50').join(' '), 48 * 0.125, null, 16, null, 0), was = Array.from({ length: 47 }, (_, k) => gain((k + 0.4) * 0.125) > 0.5);
  // (a lane of 16 steps, every one the same: only the dice tell them apart)
  const round = n => was.every((x, k) => k < n || x === was[k - n]); assert(round(bar), JSON.stringify(meter) + ' goes round after ' + bar); for (const n of [12, 14, 16]) if (n !== bar) assert(!round(n), JSON.stringify(meter) + ', not after ' + n);
}
ok('a bar is a bar of the song\'s metre');
process.exit(0);
