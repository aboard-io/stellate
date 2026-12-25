// ADVANCE NOTICE's sound (ui/advance-notice-dsp.js), measured. What each number means is in docs/ADVANCE-NOTICE.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Notice, RATE, drums, energy, likeness, loudest, noise, rimshot, sheet } from './copy-room.mjs';

const { shadow, roundTrip, forward, lead } = Notice;
const HIT = RATE;
const hit = rimshot(HIT);

test('the transform is the one in the books', () => {
  const half = 12, roll = noise(1), x = Float64Array.from({ length: 24 }, roll);
  const got = forward(x);
  for (let k = 0; k < half; ++k) {
    let sum = 0;
    for (let i = 0; i < 24; ++i) sum += x[i] * Math.cos(Math.PI / half * (i + .5 + half / 2) * (k + .5));
    assert(Math.abs(sum - got[k]) < 1e-12);
  }
});
test('with no damage the round trip is silence', () => {
  const roll = noise(2), x = Float64Array.from({ length: 9000 }, () => roll() * .5);
  for (const half of [256, 300, 1000]) {
    const y = roundTrip(x, half, 0);
    assert(loudest(x.map((v, i) => v - y[i])) < 1e-13);
  }
  assert.equal(loudest(shadow(hit, { damage: 0 }).left), 0);
  assert.equal(loudest(shadow(drums(), { damage: 0, water: 100 }).left), 0);
});
test('nothing sounds where there is no hit, or at no level', () => {
  assert.equal(loudest(shadow(sheet(new Float32Array(RATE))).left), 0);
  assert.equal(loudest(shadow(hit, { level: 0 }).left), 0);
});
test('it is over before the hit, and none of the hit is in it', () => {
  for (const damage of [20, 55, 100]) for (const water of [0, 100]) {
    const y = shadow(hit, { early: 1, damage, water }).left;
    assert.equal(loudest(y, HIT, y.length), 0);
    assert(loudest(y, HIT - 24000, HIT) > 1e-3);
    // The hit's first 20 ms, held against every part of what goes before it.
    const like = likeness(hit.left.slice(HIT, HIT + 960), y.slice(HIT - 9600, HIT), 9600);
    assert(like < .25, 'damage ' + damage + ', water ' + water + ': like the hit by ' + like.toFixed(2));
  }
});
test('it swells from as many beats before as it is told', () => {
  for (const early of [1 / 8, .25, .5, 1]) {
    const y = shadow(hit, { early, water: 0 }).left, from = HIT - early * 24000;
    assert.equal(lead(early, 120, RATE), early * 24000);
    assert.equal(loudest(y, 0, from - 4), 0);
    const quarter = k => energy(y, from + k * early * 6000, from + (k + 1) * early * 6000 - (k === 3 ? 200 : 0));
    assert(quarter(0) < quarter(3) - 6, early + ': ' + [0, 1, 2, 3].map(k => quarter(k).toFixed(1)));
  }
});
test('more damage is a louder shadow', () => {
  const loud = [10, 30, 55, 80].map(damage => energy(shadow(hit, { early: .5, damage }).left, 0, HIT));
  for (let k = 1; k < loud.length; ++k) assert(loud[k] > loud[k - 1], loud.map(v => v.toFixed(1)).join(' '));
});
test('each hit has its own shadow, no longer than the time since the last', () => {
  const beat = drums(), y = shadow(beat, { early: 4, soft: 100 });
  assert(y.hits.length >= 7);
  y.hits.forEach((q, k) => { if (k) assert(q.at - q.long >= y.hits[k - 1].at); });
  assert(shadow(beat, { soft: 0 }).hits.length < y.hits.length);
});
test('a setting can move from one hit to the next', () => {
  const x = rimshot(24000, 2).left;
  rimshot(72000, 2).left.forEach((v, i) => { x[i] += v; });
  const y = shadow(sheet(x), { early: .25, moves: { every: RATE, level: [0, 50], early: [.25, .5] } });
  assert.equal(loudest(y.left, 0, 24000), 0);
  assert(loudest(y.left, 60000, 66000) > 1e-4);
});
test('the first setting is a breath, not a second drum', () => {
  const y = shadow(hit).left, before = energy(y, HIT - 6000, HIT), after = energy(hit.left, HIT, HIT + 1440);
  assert(before < after - 6 && before > after - 30, 'breath ' + before.toFixed(1) + ', hit ' + after.toFixed(1));
});
