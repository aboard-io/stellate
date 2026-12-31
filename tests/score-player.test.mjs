// How a bow plays a score (docs/SCORE-PLAYER.md), heard in the engine: a slur has no gap at its joins and a separate stroke has,
// a dot leaves the string ringing, the one with the tune comes out, a phrase rises, every pass of the song is alike, and
// a string rings after the bow lifts, even outside a score.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url), offline = require('../tools/spl-engine.js');
const all = JSON.parse(fs.readFileSync(new URL('../ui/presets/patches.json', import.meta.url), 'utf8'));
const find = n => (all.patches || all).find(p => p.name.startsWith(n)), violin = find('Violin, model'), patch = violin.patch || violin;
const RATE = 48000, say = (...a) => console.log('ok  ', ...a), ds = a => a.map(x => x.toFixed(1)).join(', ');

/** a part: notes [step, key, length, velocity, how it is joined] @param {any[]} notes @param {any} [more] */
const part = (notes, more = {}) => ({
  name: 'V', mode: 0, level: 80, patch,
  patterns: [{ name: 'A', len: 64, notes: notes.map(([s, n, l, v = 70, j = 0]) => ({ s, n, l, v, ...(j ? { j } : {}) })) }],
  ...more,
});
const song = (parts, more = {}) => ({
  v: 5, name: 'T', bpm: 60, seed: 7, tracks: parts,
  scenes: [{ id: 's', name: 'S', pats: parts.map(() => 0) }], sections: [{ scene: 's', bars: 4 }], ...more,
});
const scored = (amount, more = {}) => ({ play: { amount, phrases: [], ...more } });

/** an engine of its own each time: what rang before is in the next @returns {Promise<Float32Array>} */
async function play(s, steps, before = () => {}) {
  const e = await offline(RATE);
  e.call('setSong', JSON.stringify(s));
  before(e);
  e.call('transport', { mode: 'SONG' });
  e.call('play');
  const n = Math.floor(steps * RATE / 4 / 128), x = new Float32Array(n * 128);
  for (let i = 0; i < n; ++i) { const [l, r] = e.process(128); for (let k = 0; k < 128; ++k) x[i * 128 + k] = (l[k] + r[k]) / 2; }
  return x;
}
const level = (x, from, secs) => {
  let a = 0; const i = Math.round(from * RATE), n = Math.round(secs * RATE);
  for (let k = i; k < i + n; ++k) a += x[k] * x[k];
  return 10 * Math.log10(a / n + 1e-12);
};
const apart = (x, y) => { let most = 0; for (let i = 0; i < x.length; ++i) most = Math.max(most, Math.abs(x[i] - y[i])); return most; };
/** the deepest place in the 80 ms after a join, under the level before it, dB */
const dip = (x, at) => { let low = Infinity; for (let t = 0; t < 0.08; t += 0.01) low = Math.min(low, level(x, at + t, 0.015)); return level(x, at - 0.2, 0.15) - low; };
const tune = [69, 71, 72, 74, 72, 71], line = (j, l = 4) => part(tune.map((n, i) => [i * 4, n, l, 70, i ? j : 0]));
const mean = x => tune.slice(1).reduce((a, _, i) => a + dip(x, i + 1), 0) / 5;

{ // it starts at its own tempo
  const e = await offline(RATE);
  e.call('setSong', JSON.stringify(song([part([[0, 69, 4]])]))); e.call('transport', { mode: 'SONG' }); e.call('play'); e.process(128);
  const bpm = e.status().transport.bpm;
  assert.equal(Math.round(bpm), 60, 'a song put on and played at once starts at its own tempo, not the last one\'s: ' + bpm);
  say('it starts at its own tempo');
}
{ // joins
  const slur = mean(await play(song([line(1)], scored(50)), 26)), own = mean(await play(song([line(2)], scored(50)), 26));
  assert.ok(slur < 6, 'a slur has no gap: ' + slur);
  assert.ok(own < 11, 'nor is a line of separate bows in pieces: ' + own);
  assert.ok(own > slur + 1.5, 'a stroke of its own is heard: ' + own + ' against ' + slur);
  say(`joins: a slur dips ${slur.toFixed(1)} dB, a new stroke ${own.toFixed(1)}`);
  // on a track of one voice, where the notes overlap, the bow still turns where a stroke is marked
  const mono = j => song([{ ...line(j, 4.4), mode: 1 }], scored(50));
  const over = [mean(await play(mono(1), 26)), mean(await play(mono(2), 26)), mean(await play(mono(3), 26))];
  assert.ok(over[1] > over[0] + 4 && over[2] > over[0] + 4, 'overlapped, a marked stroke is still a stroke: ' + ds(over));
  say(`overlapped on one voice: a slur ${over[0].toFixed(1)}, a stroke ${over[1].toFixed(1)}, a dot ${over[2].toFixed(1)}`);
}
{ // a dot: against the same short note without one, the bow is quicker on the string and leaves it as it moves
  // (how a string starts is never the same twice, so it is the mean of twelve strokes in a line, in each of two songs, that is held to it)
  const at = Array.from({ length: 12 }, (_, i) => 4 + i * 5), short = (j, seed) => song([part(at.map(s => [s, 71, 0.6, 70, j]))], { ...scored(50), seed });
  const gains = [], ends = [];
  for (const seed of [7, 8]) {
    const dots = await play(short(3, seed), 66), plain = await play(short(0, seed), 66);
    for (const s of at) { const t = s / 4; gains.push(level(dots, t + 0.02, 0.04) - level(plain, t + 0.02, 0.04)); ends.push(level(dots, t + 0.06, 0.08) - level(dots, t + 0.23, 0.02)); }
  }
  const middle = a => a.reduce((x, y) => x + y, 0) / a.length, sooner = middle(gains), falls = middle(ends);
  assert.ok(Math.min(...gains) > -8 && Math.min(...ends) > -3, `and no stroke is far from it: ${ds(gains)}; ${ds(ends)}`);
  assert.ok(sooner > 2, 'a dotted note speaks sooner: ' + sooner);
  assert.ok(falls > 3 && falls < 16, 'and rings and dies: ' + falls);
  say(`in a line of them a dot speaks ${sooner.toFixed(1)} dB sooner than the same note without, and is ${falls.toFixed(1)} dB down 80 ms after`);
  const alone = [], one = (j, seed) => song([part([[4, 71, 0.6, 70, j]])], { ...scored(50), seed });
  for (let seed = 1; seed <= 12; ++seed) alone.push(level(await play(one(3, seed), 6), 1.02, 0.04) - level(await play(one(0, seed), 6), 1.02, 0.04));
  assert.ok(middle(alone) > 2, 'a dot speaks sooner from rest: ' + middle(alone));
  say('alone, on a string at rest, by ' + middle(alone).toFixed(1));
}
{ // Release belongs to the instrument. The phrase control does not switch it on.
  const end = async (n, expression, more) => {
    const sound = structuredClone(patch);
    sound.instrument.controls.expression = expression;
    const x = await play(song([part([[0, n, 4]], { patch: sound })], more), 6);
    return [0.06, 0.2, 0.4].map(t => level(x, 1 + t, 0.02) - level(x, 0.8, 0.15));
  };
  const stopped = await end(71, 100, {}), open = await end(69, 100, {});
  assert.ok(stopped[0] > -15 && stopped[2] < -30, 'a stopped note rings and dies: ' + ds(stopped));
  assert.ok(open[1] > stopped[1] + 3, 'an open string rings longer: ' + ds(open));
  assert.ok((await end(71, 0, {}))[0] < stopped[0] - 10, 'a resting bow brakes the string');
  for (const amount of [0, 1, 50]) {
    const tail = await end(71, 100, scored(amount));
    assert.ok(tail[0] > -15 && tail[2] < -30, 'score release: ' + ds(tail));
  }
  say('60, 200 and 400 ms after release, stopped ' + ds(stopped) + ', open ' + ds(open));
}
{ // the tune and the phrase
  const held = [[0, 69, 8], [8, 71, 8], [16, 72, 8], [24, 71, 8], [32, 69, 8]], low = held.map(([s, n, l]) => [s, n - 12, l]);
  const at = (amount, track) => scored(amount, { phrases: [0, 20, 40, 40], tune: [[0, track]] }), two = more => song([part(held), part(low)], more);
  assert.equal(apart(await play(two({}), 40), await play(two(at(0, 0)), 40)), 0, 'at 0 it is what is written');
  const solo = (track, amount) => play(song([part(held), part(low, { level: 0 })], at(amount, track)), 44);
  const mine = await solo(0, 50), under = await solo(1, 50), flat = await play(song([part(held), part(low, { level: 0 })], scored(50, { tune: [[0, 0]] })), 44), up = x => level(x, 4.4, 1.2) - level(x, 0.4, 1.2);
  const by = level(mine, 0.5, 9) - level(under, 0.5, 9), rise = up(mine) - up(flat);
  assert.ok(by > 2, 'the tune is in front: ' + by);
  assert.ok(rise > 1, 'a phrase rises: ' + rise);
  say(`the tune is ${by.toFixed(1)} dB in front, its phrase rises ${rise.toFixed(1)} dB; at 0 not a sample differs`);
}
{ // the second time round, a held note swells as it did the first (each pass is another stroke, so not to the decibel)
  const s = song([part([[0, 69, 15]], { patterns: [{ name: 'A', len: 16, notes: [{ s: 0, n: 69, l: 15, v: 60 }] }] })], { ...scored(50, { phrases: [0, 8, 16, 16], tune: [[0, 0]], loud: [[0, 40, 12, 100]] }), sections: [{ scene: 's', bars: 1 }] });
  const pass = 17.5 / 4, x = await play(s, 36), arch = from => [1, 2, 3].map(t => level(x, from + t, 0.4) - level(x, from + 0.4, 0.4));
  const one = arch(0), two = arch(pass);
  assert.ok([...one, ...two].every(v => v > 2.5), 'the second pass swells as the first: ' + ds(one) + '; ' + ds(two));
  say(`a held note swells ${ds(one)} dB, and the second time ${ds(two)}`);
}
{ // a track given another sound by a small edit gives what is asked of that sound, as the whole song read again does
  const s = song([part([[0, 69, 3], [12, 69, 3]])], scored(100, { phrases: [0, 12, 16, 16], tune: [[0, 0]] })), other = JSON.parse(JSON.stringify(s));
  const explicit = { ...patch, instrument: undefined, ops: [{ type: 'PHYS', wave: 9 }] };
  s.tracks[0].patch = explicit;
  other.tracks[0].patch = { ...explicit, ops: [{ type: 'OSC', wave: 2 }] };
  const edit = e => {
    const op = ['tracks', 0, 'patch', 'ops', 0];
    const type = [[...op, 'type'], 'OSC'];
    assert.equal(e.call('setValues', [type]), false, 'wave 9 is retired on OSC');
    assert.ok(e.call('setValues', [type, [[...op, 'wave'], 2]]) !== false, 'the edit is taken');
  };
  const swell = x => level(x, 3.1, 0.4) - level(x, 0.1, 0.4), edited = swell(await play(s, 16, edit)), read = swell(await play(other, 16));
  assert.ok(Math.abs(edited - read) < 0.5, 'edited or read again, the same: ' + edited + ' and ' + read);
  say(`a sound changed by an edit rises ${edited.toFixed(1)} dB, as one read again does (${read.toFixed(1)})`);
}
{ // an even hand: G#5, which the wood lifts, is leaned on less than F#5 for as long as it is held; and on the tune the hand rocks wider
  const run = (n, amount, sung) => play(song([part([[0, n, 12]])], scored(amount, { phrases: [0, 6, 12, 12], tune: sung ? [[0, 0]] : [] })), 14);
  const by = async n => level(await run(n, 0), 1.2, 1.4) - level(await run(n, 50), 1.2, 1.4), less = await by(80) - await by(78);
  assert.ok(less > 2.5, 'G#5 less by more than F#5 is: ' + less); // (4 dB in the table)
  // (how far the pitch swings: the least and most frequency of 25 ms pieces, from where the wave crosses nought)
  const swing = x => {
    const low = new Float32Array(x.length), f = []; let a = 0, b = 0;
    for (let i = 0; i < x.length; ++i) { a += 0.05 * (x[i] - a); b += 0.05 * (a - b); low[i] = b; }
    for (let t = 1.2; t < 2.4; t += 0.0125) {
      const c = [];
      for (let i = Math.round(t * RATE); c.length < 12 && i + 1 < low.length; ++i) if (low[i] < 0 && low[i + 1] >= 0) c.push(i - low[i] / (low[i + 1] - low[i]));
      assert.equal(c.length, 12, 'there is a note to measure at ' + t.toFixed(2) + ' s');
      f.push(11 * RATE / (c[11] - c[0]));
    }
    f.sort((p, q) => p - q);
    return 1200 * Math.log2(f[Math.floor(f.length * 0.95)] / f[Math.floor(f.length * 0.05)]);
  };
  const plain = swing(await run(77, 0, true)), sung = swing(await run(77, 50, true));
  assert.ok(sung > plain * 1.2, 'the tune is rocked wider: ' + plain + ' then ' + sung);
  say(`G#5 comes ${less.toFixed(1)} dB nearer to F#5; the tune's vibrato goes from ${plain.toFixed(0)} to ${sung.toFixed(0)} cents`);
}
{ // from A4 to A5 no key jumps out of the line, the hand rocks one note as no other, and no stroke has a pip in front of it
  const keys = [69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81], got = [];
  for (const n of keys) got.push(await play(song([part([[2, n, 8]])], scored(50)), 11));
  const of = got.map(x => level(x, 1.1, 1.2)), steps = of.slice(1).map((v, i) => Math.abs(v - of[i])), step = steps.reduce((a, v) => a + v, 0) / steps.length;
  assert.ok(step < 2.5, 'from key to key, dB: ' + step);
  // (the sound over 4 kHz or so, against all of it: in the first 50 ms of the note, and once it has settled)
  const top = x => { const y = new Float32Array(x.length); let a = 0, b = 0; for (let i = 0; i < x.length; ++i) { a += 0.41 * (x[i] - a); const h = x[i] - a; b += 0.41 * (h - b); y[i] = h - b; } return y; };
  const over = got.map(x => {
    const y = top(x), share = (t, secs) => level(y, t, secs) - level(x, t, secs), body = level(x, 1.1, 1.2);
    let on = 0.4; while (level(x, on, 0.01) < body - 20) on += 0.005;
    return Math.max(...[0, 0.01, 0.02, 0.03, 0.04].map(t => share(on + t, 0.01))) - share(1.1, 1.2);
  }).sort((p, q) => p - q)[6];
  say(`from key to key ${step.toFixed(1)} dB; a stroke begins with ${over.toFixed(1)} dB more top than it settles to`);
  assert.ok(over < 6, 'a pip in front of the note, dB: ' + over);
}
{ // held over the join of two sections, where the part's next pattern begins with a rest: neither cut nor struck again
  const pattern = (name, notes) => ({ name, len: 16, notes }), patterns = [pattern('A', [{ s: 8, n: 62, l: 16, v: 70 }]), pattern('B', [{ s: 12, n: 64, l: 2, v: 70 }])];
  const s = song([part([], { patterns })], { scenes: [{ id: 's', name: 'S', pats: [0] }, { id: 'b', name: 'B', pats: [1] }], sections: [{ scene: 's', bars: 1 }, { scene: 'b', bars: 1 }] });
  const x = await play(s, 32), over = dip(x, 4), late = level(x, 3.6, 0.3) - level(x, 5.2, 0.5);
  assert.ok(over < 3, 'no gap at the join: ' + over);
  assert.ok(Math.abs(late) < 4, 'it is held to its end: ' + late);
  say(`a note held over a join: ${over.toFixed(1)} dB at it, ${late.toFixed(1)} dB after`);
}
{ // Split control steps across host buffers during a stroke and in the gap.
  const piece = song([part([[0, 71, 4, 80], [12, 69, 4, 80], [24, 71, 1, 75, 3]])],
    { bpm: 120 });
  const take = async blocks => {
    const e = await offline(RATE);
    e.call('setSong', JSON.stringify(piece));
    e.call('transport', { mode: 'SONG' });
    e.call('play');
    const left = new Float32Array(4 * RATE), right = new Float32Array(left.length);
    for (let i = 0, k = 0; i < left.length; ++k) {
      const n = Math.min(blocks[k % blocks.length], left.length - i);
      const [l, r] = e.process(n);
      left.set(l, i);
      right.set(r, i);
      i += n;
    }
    return [left, right];
  };
  const fixed = await take([128]), split = await take([31, 113, 64, 97]);
  for (let i = 0; i < 2; ++i) assert.equal(apart(fixed[i], split[i]), 0);
  say('the same stroke and release across host blocks');
}
process.exit(0);
