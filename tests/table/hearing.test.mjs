// Things on the Table hear what sounds near them, through the air (World::heard; docs/TABLE-THINGS.md, "How a thing listens").
//   node tests/table/hearing.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { answers, start, table, rms, db, peak, same, SR, T } from './harness.mjs';
const harp = (more = {}) => ({ HEARS: 100, WEIGHT: 0, RING: 0, KEYS: 0, ...more }), after = (b, from, to) => db(rms(b, from * SR, to * SR));

test('what is tied is heard in the air too, more from nearer, and no string has to lead there', async () => {
  const at = async x => after((await answers('harp', harp(), { at: [x, 0] })).render(1), 0.3, 1);
  const [close, near, far] = [await at(-17), await at(-60), await at(-240)]; console.log(`  the harp answers a speaker 17 cm off at ${close.toFixed(1)} dB, at 60 cm ${near.toFixed(1)}, at 240 cm ${far.toFixed(1)}`);
  assert(close > -45, 'it answers'); assert(close - near > 6 && close - near < 14); assert(near - far > 8 && near - far < 16);
});
test('nothing is mixed twice: what is tied comes out as it did, whoever listens', async () => {
  const go = async more => (await start(table([['in', -60, 0], ['out', 60, 0], ...more], [[0, 0, 1, 0], ...(more.length ? [[2, 0, 1, 0, 0]] : [])], { chosen: 0 }), { note: 48 })).render(1);
  same(await go([['harp', 0, 0, harp()]]), await go([]));
});
// ---- all that listen, in a ring where each hears all of the others. One short note, and then it dies
const RING = [['harp', 'cello', 'guitar', 'snare', 'marimba', 'clavinet'], ['saxophone', 'paper', 'trombone', 'clarinet', 'snare', 'trombone']];
const ring = (set, turned = false, strings = [], of = 0) => { const l = RING[of].map((k, i) => [k, 34 * Math.cos(i * Math.PI / 3), 34 * Math.sin(i * Math.PI / 3), T.kind(k).dials.some(d => d.id === 'HEARS') ? { ...set, HEARS: 100 } : { LOUD: 100, RING: set.RINGS }, i * 60]); return table([['in', -110, 0], ...(turned ? l.reverse() : l), ['fan', 0, -240, { SPEED: 0, AIR: 0 }]], strings, { chosen: l.length + 1 }); };
test('they stay stable when all of them hear each other, at every setting, whatever order they sound in', async () => {
  const jobs = []; for (const v of [0, 50, 100]) for (const turned of [false, true]) for (const of of [0, 1]) jobs.push([v, turned, of]);
  await Promise.all(jobs.map(async ([v, turned, of]) => {
    const e = await start(ring({ RINGS: v, TUNED: 0, WOOD: v, LOUD: v, YARN: 100 - v, WIRES: v, WEIGHT: 0, KEYS: 0 }, turned, [], of), { notes: [[0, 48, 2]] }), a = e.render(1), b = e.render(2), c = e.render(2);
    assert(peak(a) > 0.01 && peak(a) < 4); assert(rms(c) < rms(b) * 0.8 + 1e-7, `RINGS and WOOD at ${v}: ${db(rms(b)).toFixed(1)}, then ${db(rms(c)).toFixed(1)} dB`);
  }));
});
