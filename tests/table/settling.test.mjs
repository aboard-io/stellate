import test from 'node:test';
import assert from 'node:assert/strict';
import { db, rms, SR, start, table, T, peak, near, click } from './harness.mjs';

// Detect attacks against the local ringing in short windows. A 10 dB
// jump in 5 ms distinguishes a new attack from beating string modes.
function impacts(audio, start) {
  const hop = SR / 200, hits = [];
  let last = -Infinity;
  for (let i = Math.round(start * SR); i + hop <= audio.L.length; i += hop) {
    const bed = rms(audio, i - 10 * hop, i);
    const now = rms(audio, i, i + hop);
    if (now > 10 ** .5 * bed && db(Math.sqrt(now * now - bed * bed)) > -50) {
      if (i - last >= 10 * hop) hits.push(i / SR);
      last = i;
    }
  }
  return hits;
}

test('a tennis ball rebounds at shorter intervals and comes to rest', async () => {
  // Thrown.h: 3.3 cm radius, restitution capped at .78. Bodies.cpp:
  // gravity 981 cm/s², no restitution below 8 cm/s. Release on step 1.
  const drop = table([['out', 200]], [], { flings: [[1, 1, 0, 0, 100, 0, 0, 0]] });
  const e = await start(drop);
  const audio = e.render(5), hits = impacts(audio, .05);
  near(db(rms(audio)), -50, 3.5, 'ball level');
  assert(peak(audio) < .5 && click(audio) < 0.15, 'ball click');
  const fall = Math.sqrt(2 * (100 - 3.3) / 981);
  // The last few bounces merge into the ringing. Count the resolved
  // attacks through at least the first six flights (> 180 ms apart).
  const untilRest = Math.ceil(Math.log(8 / (981 * fall)) / Math.log(.78));
  assert(hits.length >= 7 && hits.length <= untilRest, 'impacts at ' + hits);
  const firstHit = hits[0];
  assert.ok(firstHit !== undefined);
  near(firstHit, .125 + fall, .01, 'first contact');
  let previous = 2 * fall;
  for (let i = 1; i < hits.length; ++i) {
    const curHit = hits[i], prevHit = hits[i - 1];
    assert.ok(curHit !== undefined && prevHit !== undefined);
    const gap = curHit - prevHit;
    assert(gap < previous);
    // Allow for drag and the 5 ms attack windows at both ends.
    near(gap, .78 * previous, .012 + .02 * previous, 'flight ' + i);
    previous = gap;
  }
  const [ball] = e.status().tabletop.bodies;
  near(ball[5], 3.3, .01, 'rest height');
  assert.equal(ball[12], 0);
  assert.equal(peak(e.render(1)), 0);
});

test('two broken grands settle and their wires fade without another landing', async () => {
  // The open lid splits under the visitor. In the original solver
  // the sleeping heap slid and struck again some 14 seconds later.
  const s = table([
    ['piano', 0, 0, { LID: 100, WEAR: 20 }],
    ['piano', 400, 0, { LID: 0, WEAR: 100 }]
  ], [], { bars: 16, flings: [[2, 101, 0, 0, 305, 0, 0, -600]] });
  const e = await start(s, { bars: 16 });
  // Launch at 0.25 s, then two metres at 6 m/s plus gravity.
  const landing = .52;
  const lead = .05; // include 50 ms of ringing before the first test window
  // Yield under sustained load. The first blow leaves feet supporting
  // the case, then the loosened mounting plates tear out in succession.
  e.render(landing + .3);
  const initial = e.status().tabletop.things[0][5];
  assert(initial < 7);
  const first = e.render(8);
  assert(db(rms(first, 7 * SR)) > -34);
  assert(!e.status().tabletop.bodies.some(b => b[2] === 9));
  const collapse = e.render(6);
  assert.equal(e.status().tabletop.things[0][5], 7);
  assert(db(rms(collapse, 2 * SR, 5 * SR)) > -24);
  const iron = e.status().tabletop.bodies.filter(b => b[2] === 9 && b[14] === 4);
  assert.deepEqual(iron.map(b => b[1]).sort(), [0,1]);
  // The released castings and splinters are still moving in
  // the old 17 s window. Observe the pile after the final roll.
  e.render(9 - .3 - lead);
  const pile = e.status().tabletop;
  assert.deepEqual(pile.damage.map(d => d[0]), [4, 3]);
  assert(pile.bodies.length > 10);
  const torn = () => {
    const w = e.call('tabletopWorn', 0, 0, 0);
    return w.filter((/** @type {number} */ v, /** @type {number} */ i) => i % 3 === 0 && T.WORN[v] === 'string').length;
  };
  // The frames are asleep, but wires still break in runs. Check the
  // bodies throughout that run, then listen after the last breaks.
  const before = torn();
  for (let i = 0; i < 8; ++i) {
    e.render(.5);
    assert.deepEqual(e.status().tabletop.bodies, pile.bodies);
  }
  assert(torn() > before, 'wires kept breaking in the stationary pile');
  const after = torn();
  const tail = e.render(4 + lead);
  assert.equal(torn(), after);
  assert.deepEqual(impacts(tail, lead), []);
  assert(click(tail) < 0.15, 'tail click');
  const levels = Array.from({ length: 4 }, (_, i) => db(rms(tail, lead * SR + i * SR, lead * SR + (i + 1) * SR)));
  const l0 = levels[0] ?? -Infinity, lLast = levels.at(-1) ?? -Infinity;
  assert(l0 > -60 && lLast > -78 && l0 - lLast > 6, 'decay ' + levels);
  for (let i = 1; i < levels.length; ++i) {
    const cur = levels[i] ?? -Infinity, prev = levels[i - 1] ?? -Infinity;
    assert(cur < prev + 3 && cur > prev - 9, 'decay ' + levels);
  }
  assert.deepEqual(e.status().tabletop.bodies, pile.bodies);
});
