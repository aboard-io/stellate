// THIRD COPY's sound (ui/third-copy-dsp.js), measured. What each number means is in docs/THIRD-COPY.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Copier, RATE, chord, crest, drums, energy, likeness, loudest, noise, partial, rise, sheet, stillness } from './copy-room.mjs';

const { copy, lamp, picture, ROOT2 } = Copier;
const FIRST = { contrast: 30, wear: 25, crooked: .2 }; // (what the machine is set to: ui/os/app/copier.js)
const beat = drums();
// (worn paper slips: a hit may be a millisecond or two from where it was)
const sharp = (x, at) => Math.max(...[-96, -72, -48, -24, 0, 24, 48, 72, 96].map(by => rise(x, at + by)));

test('a perfect copy is the same samples', () => {
  const out = copy(beat, { seed: 99 });
  assert.equal(out.left, beat.left);
  assert.equal(out.right, beat.right);
  const empty = sheet(new Float32Array(9000));
  assert.equal(loudest(copy(empty, { ...FIRST, size: ROOT2, jam: 40, dirt: 80 }).left), 0);
});
test('the same sheet and settings give the same copy, another number another one', () => {
  const a = copy(beat, { ...FIRST, seed: 3 }), b = copy(beat, { ...FIRST, seed: 3 }), c = copy(beat, { ...FIRST, seed: 4 });
  assert.deepEqual(a.left, b.left);
  assert.notDeepEqual(a.left, c.left);
});
test('three copies on, every hit is as sharp as it was, and it is still the same sound', () => {
  const before = beat.starts.map(at => rise(beat.left, at));
  let s = beat;
  for (let k = 1; k <= 3; ++k) {
    s = copy(s, { ...FIRST, seed: k, crooked: 0 });
    beat.starts.forEach((at, i) => {
      const now = sharp(s.left, at);
      assert(now > Math.min(before[i], 30) - 8, 'copy ' + k + ', the hit at ' + at + ': ' + before[i].toFixed(1) + ' then ' + now.toFixed(1) + ' dB');
    });
    assert(crest(s.left) > crest(beat.left) - 2.5);
    const like = likeness(s.left, beat.left, 24);
    assert(like > [.92, .9, .87][k - 1], 'copy ' + k + ' is like the original by ' + like.toFixed(3));
  }
});
test('at 141% it is longer and higher by the same: a tritone', () => {
  const held = chord(), big = copy(held, { size: ROOT2 });
  assert.equal(big.left.length, Math.round(held.left.length * ROOT2));
  for (const hz of [110, 220, 1386]) {
    const was = partial(held.left, hz, 24000, 48000), is = partial(big.left, hz * ROOT2, 34000, 48000);
    assert(Math.abs(was - is) < 3, hz + ' Hz: ' + was.toFixed(1) + ' then ' + is.toFixed(1) + ' dB');
  }
  assert(partial(big.left, 110, 34000, 48000) < partial(held.left, 110, 24000, 48000) - 40);
  const back = copy(big, { size: 1 / ROOT2 });
  assert(Math.abs(back.left.length - held.left.length) <= 1);
});
test('enlarged, drums keep their edges and noise does not learn to whistle', () => {
  const big = copy(beat, { size: ROOT2 });
  for (const at of beat.starts) {
    const now = sharp(big.left, Math.round(at * ROOT2));
    assert(now > 24, 'the hit at ' + at + ' rises ' + now.toFixed(1) + ' dB');
  }
  const roll = noise(3), hiss = sheet(Float32Array.from({ length: RATE }, () => roll() * .2));
  for (const size of [ROOT2, 1 / ROOT2]) assert(Math.abs(stillness(copy(hiss, { size }))) < .08);
});
test('a held chord is held still: no hit is found in it, and nothing wavers', () => {
  const held = chord(), big = copy(held, { size: ROOT2 });
  assert.deepEqual(Copier.attacks(held), []);
  for (const hz of [110, 220, 1386, 2772]) {
    const loud = [2, 3, 4, 5, 6, 7, 8].map(k => partial(big.left, hz * ROOT2, Math.round(k * 9600 * ROOT2), 9600));
    assert(Math.max(...loud) - Math.min(...loud) < 4, hz + ' Hz: ' + loud.map(v => v.toFixed(0)));
  }
});
test('laid crooked, the high notes leave first, and nothing is lost', () => {
  const x = new Float32Array(RATE);
  x[24000] = 1;
  const out = copy(sheet(x), { crooked: 3 });
  const when = hz => {
    // (the middle of what a narrow band holds)
    let top = 0, at = 0;
    for (let c = 12000; c < 36000; c += 60) { const p = partial(out.left, hz, c - 480, 960); if (!top || p > top) { top = p; at = c; } }
    return at;
  };
  const low = when(600), high = when(6000);
  assert(low - high > 200, 'low at ' + low + ', high at ' + high);
  assert(Math.abs(energy(out.left, 0, RATE) - energy(x, 0, RATE)) < .1);
});
test('a dirty drum leaves one whistle, and the next copy keeps it', () => {
  const hz = 2349, one = copy(beat, { dirt: 50, line: hz }), two = copy(one, { contrast: 40 }), three = copy(two, { dirt: 50, line: hz });
  const at = s => partial(s.left, hz, 48000, 9600);
  assert(at(one) > at(beat) + 12);
  assert(Math.abs(at(two) - at(one)) < 3);
  assert(Math.abs(at(three) - at(two)) < 3, 'the same line is not drawn twice');
  assert.deepEqual(two.lines, [hz]);
  assert(Math.abs(copy(one, { size: ROOT2 }).lines[0] - hz * ROOT2) < 1);
});
test('a jam folds time: the same moment again, and no click', () => {
  const step = .125, out = copy(beat, { jam: 60, jamAt: 50, step });
  assert(out.left.length >= beat.left.length);
  assert(likeness(out.left.slice(0, 40000), beat.left.slice(0, 40000), 4) > .999, 'what came before the jam is as it was');
  const held = sheet(Float32Array.from({ length: RATE }, (_, i) => .4 * Math.sin(i * .05)));
  const pleated = copy(held, { jam: 60, step }).left;
  let jump = 0;
  for (let i = 1; i < pleated.length; ++i) jump = Math.max(jump, Math.abs(pleated[i] - pleated[i - 1]));
  assert(jump < .06, 'the largest step is ' + jump.toFixed(3));
});
test('several sizes under one lamp begin together and end apart', () => {
  const out = lamp(beat, [1, ROOT2, 1 / ROOT2]);
  assert.equal(out.left.length, Math.round(beat.left.length * ROOT2));
  assert(energy(out.left, beat.left.length + 100, out.left.length) > -60);
  for (const x of [out.left, out.right]) assert(x.every(Number.isFinite) && loudest(x) < 2);
});
test('the picture is even in time and in Hz', () => {
  const n = RATE, s = sheet(Float32Array.from({ length: n }, (_, i) => i < n / 2 ? 0 : .5 * Math.sin(2 * Math.PI * 6000 * i / RATE)));
  const w = 200, h = 120, dark = picture(s, w, h);
  const row = [...Array(h).keys()].sort((a, b) => dark[b * w + 150] - dark[a * w + 150])[0];
  assert(Math.abs(row - h / 2) <= 2, 'row ' + row);
  assert.equal(dark[row * w + 40], 0);
  assert(dark[row * w + 160] > 200);
});
