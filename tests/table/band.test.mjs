// The two starts of the players: the band that nobody plays, and the band that falls apart (tools/table-band.mjs, ui/table/bands).
//   node tests/table/band.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { T, start, rms, peak, db } from './harness.mjs';
import { told, loud } from './players.mjs';

const at = id => T.START.find(q => q.id === id), PLAYERS = [2, 4, 5, 7, 9, 11], go = async (id, from = 0) => { const p = at(id); return start(T.state(p), { note: null, bars: 32, bpm: p.brings.bpm, from }); };
/** seconds of one instrument alone: the other four are tied to a way out that lets nothing through, and have left the air */
const FIVE = ['piano', 'cello', 'kick', 'snare', 'trombone'];
const alone = async (kind, change = s => s) => { const p = at('nobody'), s = T.state(p), q = change({ ...s, things: [...s.things, { slot: 12, kind: 'out', x: 60, y: 190 }], strings: [...s.strings, ...s.things.filter(o => FIVE.includes(o.kind) && o.kind !== kind).map(o => [o.slot, 0, 12, 0, 0, 0])] }); return (await start(T.state(q), { note: null, bars: 32, bpm: p.brings.bpm })).render(5); };
test('one spring turns them all, by belts', async () => {
  const s = T.state(at('nobody')); assert.equal(T.belts(s).length, 6);
const e = await go('nobody'); e.render(3); const spring = told(e, 0)[0], rims = PLAYERS.map(k => told(e, k)[0]);
  for (const r of rims) assert(Math.abs(r / spring - 1.6) < 0.01, `a rim turns as its size to the spring's: ${r} to ${spring}`);
  const o = await start(T.state({ ...s, strings: s.strings.filter(q => !q[5]) }), { note: null, bars: 32, bpm: 100 }); o.render(3);
  for (const k of PLAYERS) assert(Math.abs(told(o, k)[0] - rims[0]) > 0.2, `${k}: without a belt it goes by its own weight, ${told(o, k)[0]}`);
});
test('each of the five is heard, and none of them drowns the others', async () => {
  const all = await Promise.all(FIVE.map(k => alone(k))), l = all.map(r => db(rms(r))); assert(Math.max(...l) - Math.min(...l) < 9, l.map(v => v.toFixed(1)).join(' '));
  const e = await go('nobody'), r = e.render(8); assert(peak(r) < 1.3, 'peak ' + peak(r)); assert(db(rms(r)) > -24, 'it is there');
});
test('without its machine an instrument says nothing', async () => {
  for (const [kind, slot] of [['trombone', 11], ['cello', 4]]) { const w = await alone(kind), o = await alone(kind, s => ({ ...s, things: s.things.filter(t => t.slot !== slot && !(kind === 'cello' && t.slot === 5)) })); 
    // (what is left is the machinery's own thuds: as loud with the instrument taken away)
    const gone = await alone(kind, s => ({ ...s, things: s.things.filter(t => t.slot !== slot && t.kind !== kind && !(kind === 'cello' && t.slot === 5)) }));
    assert(Math.abs(db(rms(o)) - db(rms(gone))) < 1 && rms(o) < 0.2 * rms(w), `${kind}: ${rms(o)} of ${rms(w)}, and ${rms(gone)} without it`); }
});
test('the one stays as it is; the other wears out, one part after the other, and by its last bars things are broken. The next time round it is mended', async () => {
  const [a, b] = await Promise.all(['nobody', 'apart'].map(async id => { const e = await go(id, 26); e.render(1); return e; }));
  for (const k of PLAYERS) { assert.equal(told(a, k)[7], 0); assert(told(b, k)[7] > 0.6, `${k}: ${told(b, k)[7]}`); }
  assert.equal(Math.floor(told(a, 10)[9] / 1000) % 4, 0); assert(Math.floor(told(b, 10)[9] / 1000) % 4 & 2, 'the slide lies on the floor: ' + told(b, 10)[9]);
  b.render(6 * 240 / 112); for (const k of PLAYERS) assert(told(b, k)[7] < 0.1); assert.equal(Math.floor(told(b, 10)[9] / 1000) % 4, 0); assert.equal(told(b, 11)[5], 10, 'and it has hold of the slide again');
  assert(loud(b.render(2).L, 0, 96000) > 0.01);
});
