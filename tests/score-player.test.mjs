// How a bow plays a score (docs/SCORE-PLAYER.md), heard in the engine: a slur has no gap at its joins and a separate stroke has,
// a dot leaves the string ringing, the one with the tune comes out, a phrase rises, and AMOUNT 0 is what is written, to the sample.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url), offline = require('../tools/spl-engine.js'), all = JSON.parse(fs.readFileSync(new URL('../ui/presets/patches.json', import.meta.url), 'utf8'));
const find = n => (all.patches || all).find(p => p.name.startsWith(n)), violin = find('Violin, model'), patch = violin.patch || violin, RATE = 48000; let e = await offline(RATE);
const song = (notes, more = {}, two) => ({ v: 4, name: 'T', bpm: 60, seed: 7, tracks: [notes, ...(two ? [two] : [])].map((l, i) => ({ name: 'V' + i, mode: 0, level: 80, patch, patterns: [{ name: 'A', len: 64, notes: l.map(([s, n, l, v = 70, j = 0]) => ({ s, n, l, v, ...(j ? { j } : {}) })) }] })), scenes: [{ id: 's', name: 'S', pats: two ? [0, 0] : [0] }], sections: [{ scene: 's', bars: 4 }], ...more });
/** @returns {Float32Array} */
const play = (s, steps) => { e.call('setSong', JSON.stringify(s)); e.call('transport', { mode: 'SONG' }); e.call('rewind'); e.call('play'); const n = Math.floor(steps * RATE / 4 / 128), x = new Float32Array(n * 128); for (let i = 0; i < n; ++i) { const [l, r] = e.process(128); for (let k = 0; k < 128; ++k) x[i * 128 + k] = (l[k] + r[k]) / 2; } e.call('stop'); for (let i = 0; i < 1500; ++i) e.process(128); return x; };
const level = (x, from, secs) => { let a = 0; const i = Math.round(from * RATE), n = Math.round(secs * RATE); for (let k = i; k < i + n; ++k) a += x[k] * x[k]; return 10 * Math.log10(a / n + 1e-12); };
/** the deepest place in the 80 ms after a join, under the level before it, dB */
const dip = (x, at) => { let low = Infinity; for (let t = 0; t < 0.08; t += 0.01) low = Math.min(low, level(x, at + t, 0.015)); return level(x, at - 0.2, 0.15) - low; };
{ e.call('setSong', JSON.stringify(song([[0, 69, 4]]))); e.call('transport', { mode: 'SONG' }); e.call('play'); e.process(128); const bpm = e.status().transport.bpm; e.call('stop'); for (let i = 0; i < 1500; ++i) e.process(128);
  assert.equal(Math.round(bpm), 60, 'a song put on and played at once starts at its own tempo, not the last one\'s: ' + bpm); console.log('ok   it starts at its own tempo'); }
const tune = [69, 71, 72, 74, 72, 71], line = j => tune.map((n, i) => [i * 4, n, 4, 70, j(i)]);
const slur = play(song(line(i => i ? 1 : 0)), 26), apart = play(song(line(() => 2)), 26), mean = x => tune.slice(1).reduce((a, _, i) => a + dip(x, i + 1), 0) / 5;
assert.ok(mean(slur) < 6, 'a slur has no gap: ' + mean(slur)); assert.ok(mean(apart) < 11, 'nor is a line of separate bows in pieces: ' + mean(apart)); assert.ok(mean(apart) > mean(slur) + 1.5, 'a stroke of its own is heard: ' + mean(apart) + ' against ' + mean(slur));
console.log(`ok   joins: a slur dips ${mean(slur).toFixed(1)} dB, a new stroke ${mean(apart).toFixed(1)}`);
{ const x = play(song([[4, 71, 0.6, 70, 3]]), 12), top = level(x, 1.06, 0.08), falls = top - level(x, 1.15 + 0.08, 0.02); assert.ok(falls > 3 && falls < 16, 'a lifted note rings and dies: ' + falls); console.log(`ok   a dot is ${falls.toFixed(1)} dB down 80 ms after the bow has gone`); }
{ const held = [[0, 69, 8], [8, 71, 8], [16, 72, 8], [24, 71, 8], [32, 69, 8]], low = held.map(([s, n, l]) => [s, n - 12, l]), at = (amount, track) => ({ play: { amount, phrases: [0, 20, 40, 40], tune: [[0, track]] } });
  e = await offline(RATE); const plain = play(song(held, {}, low), 40); e = await offline(RATE); const none = play(song(held, at(0, 0), low), 40); // (an engine each: what rang before is in the next)
  let most = 0; for (let i = 0; i < plain.length; ++i) most = Math.max(most, Math.abs(plain[i] - none[i])); assert.equal(most, 0, 'at 0 it is what is written');
  const solo = (track, amount) => { const s = song(held, at(amount, track), low); s.tracks[1].level = 0; return play(s, 44); }, mine = solo(0, 50), under = solo(1, 50);
  const by = level(mine, 0.5, 9) - level(under, 0.5, 9), flat = solo(0, 0), up = x => level(x, 4.4, 1.2) - level(x, 0.4, 1.2), rise = up(mine) - up(flat); assert.ok(by > 2, 'the tune is in front: ' + by); assert.ok(rise > 1, 'a phrase rises: ' + rise);
  console.log(`ok   the tune is ${by.toFixed(1)} dB in front, its phrase rises ${rise.toFixed(1)} dB; at 0 not a sample differs`); }
{ // an even hand: A4, which the wood lifts, is leaned on less for as long as it is held; and on the tune the hand rocks wider
  const run = (n, amount, tune) => play(song([[0, n, 12]], { play: { amount, phrases: [0, 6, 12, 12], tune: tune ? [[0, 0]] : [] } }), 14), by = n => level(run(n, 0), 1.2, 1.4) - level(run(n, 50), 1.2, 1.4), less = by(69) - by(74);
  assert.ok(less > 2, 'A4 less by more than D5 is: ' + less);
  // (how far the pitch swings: the least and most frequency of 25 ms pieces, from where the wave crosses nought)
  const swing = x => { const f = []; for (let t = 1.2; t < 2.4; t += 0.0125) { const c = []; for (let i = Math.round(t * RATE); c.length < 12; ++i) if (low[i] < 0 && low[i + 1] >= 0) c.push(i - low[i] / (low[i + 1] - low[i])); f.push(11 * RATE / (c[11] - c[0])); } f.sort((a, b) => a - b); return 1200 * Math.log2(f[Math.floor(f.length * 0.95)] / f[Math.floor(f.length * 0.05)]); };
  let low; const wide = x => { low = new Float32Array(x.length); let a = 0, b = 0; const k = 0.05; for (let i = 0; i < x.length; ++i) { a += k * (x[i] - a); b += k * (a - b); low[i] = b; } return swing(); };
  const plain = wide(run(76, 0, true)), sung = wide(run(76, 50, true)); assert.ok(sung > plain * 1.2, 'the tune is rocked wider: ' + plain + ' then ' + sung);
  console.log(`ok   A4 comes ${less.toFixed(1)} dB nearer its neighbours; the tune's vibrato goes from ${plain.toFixed(0)} to ${sung.toFixed(0)} cents`); }
{ // held over the join of two sections, where the part's next pattern begins with a rest: neither cut nor struck again
  const s = song([[8, 62, 16]]), t = s.tracks[0]; t.patterns[0].len = 16; t.patterns.push({ name: 'B', len: 16, notes: [{ s: 12, n: 64, l: 2, v: 70 }] });
  s.scenes.push({ id: 'b', name: 'B', pats: [1] }); s.sections = [{ scene: 's', bars: 1 }, { scene: 'b', bars: 1 }];
  const x = play(s, 32), over = dip(x, 4), late = level(x, 3.6, 0.3) - level(x, 5.2, 0.5); assert.ok(over < 3, 'no gap at the join: ' + over); assert.ok(Math.abs(late) < 4, 'it is held to its end: ' + late); console.log(`ok   a note held over a join: ${over.toFixed(1)} dB at it, ${late.toFixed(1)} dB after`); }
{ // a hundredth of a player lifts the bow a hundredth of the way: a note's end is all but the one with none
  const end = player => { const s = song([[0, 71, 4]]); s.tracks[0].patch = { ...patch, player }; const x = play(s, 8); return level(x, 1.06, 0.04) - level(x, 0.8, 0.15); };
  const none = end(0), least = end(1), whole = end(100); assert.ok(Math.abs(least - none) < 1.5 && whole > none + 8, 'the end of a note at PLAYER 0, 1 and 100: ' + [none, least, whole]);
  console.log(`ok   60 ms after a note's end: ${none.toFixed(0)} dB at PLAYER 0, ${least.toFixed(0)} at 1, ${whole.toFixed(0)} at 100`); }
process.exit(0);
