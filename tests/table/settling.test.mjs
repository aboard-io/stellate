import test from 'node:test';
import assert from 'node:assert/strict';
import { db, rms, SR, start, table } from './harness.mjs';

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
  const tail = e.render(7 + lead);
  const hits = impacts(tail, lead);
  for (const [i, t] of hits.entries()) {
    assert(t < lead + 6 && (!i || t - hits[i - 1] >= 1), 'impacts at ' + hits);
  }
  const levels = Array.from({ length: 7 }, (_, i) => db(rms(tail, lead * SR + i * SR, lead * SR + (i + 1) * SR)));
  assert(levels[0] > -60 && levels[6] > -78, 'strings still audible ' + levels);
  for (let i = 1; i < levels.length; ++i)
    assert(levels[i] < levels[i - 1] + 3 && levels[i] > levels[i - 1] - 9, 'decay ' + levels);
  assert.deepEqual(e.status().tabletop.bodies, pile.bodies);
});
