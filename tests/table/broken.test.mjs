// What breaks on the cello and the guitar (src/stellate88/table/Broken.h): an axe, and a wrench on their pegs.
//   node tests/table/broken.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, table, peak, rms, note, T } from './harness.mjs';

const set = (kind, o) => { const k = T.kind(kind); return Object.fromEntries(Object.entries({ NOISE: 0, ...o }).filter(([id]) => T.dial(k, id)).map(([id, v]) => [id, T.asked(T.dial(k, id), v)])); };
const with_ = (thing, machine, o, own = {}) => T.state(table([[thing, 0, 0, own], ['out', 190, 0], [machine, 60, 0, set(machine, o), 180]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0, bars: 32 }));
const told = e => e.status().tabletop.things[0].slice(3);
const gone = { cello: e => [0, 1, 2, 3].map(i => told(e)[10] >> i & 1), guitar: e => [0, 1, 2, 3, 4, 5].map(i => told(e)[i] >> 9 & 1) }, cracks = { cello: e => told(e)[11], guitar: e => Math.floor(told(e)[0] / 1024) };
const count = l => l.reduce((a, v) => a + v, 0);

for (const thing of ['cello', 'guitar']) {
  test(thing + ': an axe on its head takes strings, and on its shoulder splits the box', async () => {
    const e = await start(with_(thing, 'axe', { EVERY: 0, FORCE: 1000, REACH: 60, STEP: 3 }), { note: null }), b = e.render(10);
    assert(count(gone[thing](e)) > 0, 'strings'); assert(cracks[thing](e) > 0, 'a crack'); assert(peak(b) < 3.9, 'peak ' + peak(b));
  });
  test(thing + ': after a jump the same is broken', async () => {
    const s = with_(thing, 'axe', { EVERY: 0, FORCE: 1000, REACH: 60, STEP: 3 }), long = await start(s, { note: null }); long.render(9); const there = await start(s, { note: null, from: 4 }); there.render(1);
    assert.deepEqual([gone[thing](there), cracks[thing](there)], [gone[thing](long), cracks[thing](long)]);
  });
  test(thing + ': a wrench tightens a peg until its string snaps, and the other way lets it hang', async () => {
    const e = await start(with_(thing, 'tuner', { EVERY: -1, REACH: 60, TWIST: 2, EACH: 6 }), { note: null }); e.render(14); assert(count(gone[thing](e)) > 0, 'it snapped'); assert.equal(cracks[thing](e), 0);
    const d = await start(with_(thing, 'tuner', { EVERY: -1, REACH: 60, TWIST: -2, EACH: 6 }), { note: null }); d.render(14); assert.equal(count(gone[thing](d)), 0, 'none snaps');
  });
}
test('with every string gone neither can be played, and nothing goes wrong', async () => {
  for (const [thing, n] of [['cello', 50], ['guitar', 52]]) {
    const e = await start(with_(thing, 'tuner', { EVERY: -1, REACH: 60, TWIST: 3, EACH: 4 }), { note: n }); e.render(24); assert.equal(gone[thing](e).every(v => v === 1), true, thing + ' ' + gone[thing](e)); assert(Number.isFinite(rms(e.render(1))));
  }
});
