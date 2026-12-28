// What breaks on the cello and the guitar (src/stellate88/table/Broken.h): an axe, what is thrown at them, and a wrench on their pegs.
//   node tests/table/broken.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, table, peak, rms, note, T } from './harness.mjs';
import { Throw } from './drawn.mjs';

const set = (kind, o) => { const k = T.kind(kind); return Object.fromEntries(Object.entries({ NOISE: 0, ...o }).filter(([id]) => T.dial(k, id)).map(([id, v]) => [id, T.asked(T.dial(k, id), v)])); };
const with_ = (thing, machine, o, own = {}) => T.state(table([[thing, 0, 0, own], ['out', 190, 0], [machine, 60, 0, set(machine, o), 180]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0, bars: 32 }));
const told = e => e.status().tabletop.things[0].slice(3);
const gone = { cello: e => [0, 1, 2, 3].map(i => told(e)[10] >> i & 1), guitar: e => [0, 1, 2, 3, 4, 5].map(i => told(e)[i] >> 9 & 1) }, cracks = { cello: e => told(e)[11] + told(e)[12], guitar: e => Math.floor(told(e)[0] / 1024) + told(e)[12] }; // (or a board that is off)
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
test('its box is boards: a coin does nothing, a brick opens it, each board is somewhere once, and mended it is whole', async () => {
  for (const [thing, z, whole] of [['cello', 30, 2 ** 20 - 1], ['guitar', 20, 2 ** 14 - 1]]) {
    const s = T.state(table([[thing, 0, 0], ['out', 190, 0]])), at = async (what, v) => { const e = await start(s, { note: null, playing: false }); e.render(0.1); await Throw.throws(async (cmd, ...a) => { if (cmd === 'tabletopLies') e.render(0.05); return e.call(cmd, 0, 0, ...a); }, T, s, { what, from: [10, 60, z], way: [0, -v, Math.min(400, 981 * 25 / v)] }); e.render(1); return e; };
    assert.equal(cracks[thing](await at('coin', 500)), 0, thing + ' and a coin'); const e = await at('brick', 1200); assert(cracks[thing](e) > 0, thing + ' and a brick');
    let all = 0; for (const q of e.status().tabletop.bodies.filter(q => q[1] === 0 && q[2] === 0)) { assert.equal(all & q[14], 0, 'twice there'); all |= q[14]; } assert.equal(all, told(e)[12], 'what is gone lies about'); assert.equal(all & ~whole, 0);
    const kept = T.acts.scars(s, { slot: 0, list: [], broken: T.shards(e.call('tabletopBroken', 0, 0, 0)) }), again = await start(kept, { note: null, playing: false }); again.render(0.2); assert.equal(told(again)[12], told(e)[12], 'and it is kept so');
    const mended = await start(T.acts.mend(kept, { slot: 0 }), { note: null, playing: false }); mended.render(0.2); assert.equal(cracks[thing](mended), 0);
  }
});
