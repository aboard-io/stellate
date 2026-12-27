// The piano's roll of paper and what ruin does to it (src/stellate88/PianoRoll.h, PianoWear.h, PreparedStrings.h).
//   node tests/table/roll.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, table, change, rms, db, T, SR, peak, same } from './harness.mjs';

const piano = (more = {}, set = {}, o = {}) => { const s = table([['piano', 0, 0, set], ['out', 170, 0]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0, bars: 8, ...o }); return T.state({ ...s, things: s.things.map(t => (t.kind === 'piano' ? { ...t, ...more } : t)) }); };
const LOW = T.KEYS[0], KEYS = T.KEYS[1] - LOW + 1, BASE = KEYS + 12 + 3 + 11; // (its keys, what lies there, the pedals, its iron, and then how worn each key is)
const told = e => e.status().tabletop.things[0].slice(3), keys = e => Array.from(e.status().tabletop.more.slice(1, 1 + KEYS)).flatMap((b, i) => (b & 64 ? [LOW + i] : []));
const look = (e, i) => e.status().tabletop.more[1 + BASE + i], hz = n => 440 * 2 ** ((n - 69) / 12), level = (b, a, z) => db(rms(b, Math.round(a * SR), Math.round(z * SR)));
const much = (b, f, from, secs = 0.8) => { let re = 0, im = 0; const n = Math.round(secs * SR), at = Math.round(from * SR); for (let i = 0; i < n; ++i) { const w = 1 - Math.cos(2 * Math.PI * i / n), a = 2 * Math.PI * f * i / SR; re += w * b.L[at + i] * Math.cos(a); im += w * b.L[at + i] * Math.sin(a); } return Math.hypot(re, im) / n; };
// (at 120 beats a sixteenth is an eighth of a second)
const roll = { name: 'x', length: 64, notes: [4, 60, 4, 100, 8, 64, 4, 100, 12, 67, 4, 100, 12, 0, 6, 100, 24, 10, 4, 90] };

test('it plays its roll: the holes are the notes, its keys and its pedal go', async () => {
  const e = await start(piano({ roll }), { note: null }); assert(peak(e.render(0.45)) < 1e-5); assert.deepEqual(keys(e), []);
  e.render(0.2); assert.deepEqual(keys(e), [60]); e.render(0.5); assert.deepEqual(keys(e), [64]); assert.equal(told(e)[7], 0); e.render(0.5); assert.deepEqual(keys(e), [67]); assert.equal(told(e)[7], 1, 'the loud pedal is down');
  e.render(1.5); assert.deepEqual(keys(e), [22], 'a note it has no key for is played an octave on');
});
test('begun in the middle, in blocks of any size and twice over it is the same', async () => {
  const s = piano({ roll: { ...roll, again: 1, length: 32 } }), go = async b => (await start(s, { note: null })).render(3, b), a = await go([128]); assert(peak(a) > 0.02); same(a, await go([64, 32, 256])); same(a, await go([128]));
  const e = await start(s, { note: null, from: 2 }); e.render(0.6); assert.deepEqual(keys(e), [60], 'the third bar: the roll is at its beginning again');
});
test('held back its notes hang; pushed back they come in the other order; let go it runs after the song', async () => {
  const set = v => piano({ roll }, { PAPER: T.asked(T.dial(T.kind('piano'), 'PAPER'), v) }), e = await start(set(1), { note: null }); e.render(0.65); assert.deepEqual(keys(e), [60]);
  change(e, set(0)); e.render(1); assert.deepEqual(keys(e), [60], 'held'); assert(told(e)[9] < -7, 'the paper is behind: ' + told(e)[9]);
  change(e, set(1)); e.render(0.35); assert(told(e)[5] > 1.5, 'it hurries'); e.render(1.2); assert(Math.abs(told(e)[9]) < 1e-3, 'and is on time again');
  const b = await start(piano({ roll }, { PAPER: T.asked(T.dial(T.kind('piano'), 'PAPER'), 1), CATCHES: 0 }), { note: null }); b.render(1.8); const order = []; change(b, { ...set(-1), things: set(-1).things.map(t => t.slot ? t : { ...t, set: { ...t.set, CATCHES: 0 } }) });
  for (let i = 0; i < 30; ++i) { b.render(0.05); for (const k of keys(b)) if (order.at(-1) !== k) order.push(k); } assert.deepEqual(order, [67, 64, 60]);
});
test('a tear is a handful of notes at once; torn across there are no more', async () => {
  const torn = await start(piano({ roll: { ...roll, tears: [[6, 72, 50]] } }), { note: null }); let most = 0; for (let i = 0; i < 24; ++i) { torn.render(0.05); most = Math.max(most, keys(torn).length); } assert(most > 8, most + ' keys at once');
  const off = await start(piano({ roll: { ...roll, tears: [[7, 60, 100]] } }), { note: null }); off.render(1.3); assert.deepEqual(keys(off), []); assert.equal(told(off)[6], 1); assert(peak(off.render(1)) > 1e-4, 'the end of it slaps');
});
test('out of tune by as much as is said; a string that is gone leaves less; with none there is a knock', async () => {
  const go = async worn => { const e = await start(piano({ worn }), { note: 72 }); return { b: e.render(1.4), e }; }, whole = await go([]), flat = await go([['tune', 72, -200]]), one = await go([['string', 72, 2]]), none = await go([['string', 72, 3]]);
  const at = (q, c) => much(q.b, hz(72) * 2 ** (c / 1200), 0.2); assert(at(whole, 0) > 5 * at(whole, -200)); let best = 0, m = 0; for (let c = -260; c <= 40; c += 5) { const v = at(flat, c); if (v > m) { m = v; best = c; } } assert(best < -130 && best > -220, 'it is ' + best + ' cents flat');
  const a = level(whole.b, 0.2, 1), b = level(one.b, 0.2, 1), c = level(none.b, 0.5, 1.2); assert(b < a + 3 && b > a - 16, `${a} dB, with one string ${b}`); assert(c < a - 30, `${a} dB, with none ${c}`); assert(peak(none.b) > 2e-3, 'its hammer still knocks');
  assert.equal(look(one.e, 72 - LOW) & 3, 2);
});
test('no felt is brighter; no damper rings on; a cracked board has less bass', async () => {
  const go = async (worn, note = 48) => { const e = await start(piano({ worn }), { note: null }); e.render(0.05); e.call('noteOn', 0, note, 90); const b = e.render(0.7); e.call('noteOff', 0, note); return [b, e.render(1)]; };
  const above = b => { let s = 0, l = 0; for (let i = 1; i < b.L.length; ++i) { l += 0.12 * (b.L[i] - l); s += (b.L[i] - l) ** 2; } return db(Math.sqrt(s / b.L.length)) - level(b, 0, 0.6); };
  const [w, end] = await go([]), [bare] = await go([['felt', 48, 100]]), [, rings] = await go([['damper', 48, 1]]), [cracked] = await go([['crack', 0, 100]], 38), [sound] = await go([], 38);
  assert(above(bare) > above(w) + 2, `${above(bare)} dB of it is high, and ${above(w)} with felt`); assert(level(rings, 0.4, 1) > level(end, 0.4, 1) + 25);
  const bass = b => much(b, hz(38), 0.15, 0.5) + much(b, hz(50), 0.15, 0.5); assert(bass(cracked) < 0.75 * bass(sound), `${bass(cracked)} and ${bass(sound)}`); assert(peak(cracked) < 3.9);
});
test('its roll wears it, by as much as it is told, and never when it is told not to; mended it is whole', async () => {
  const many = { length: 16, again: 1, notes: Array.from({ length: 32 }, (_, i) => [i / 2, 48 + i % 4, 0.3, 127]).flat() }, worn = async (WEAR, secs = 24) => { const e = await start(piano({ roll: many }, { WEAR }, { bars: 64 }), { note: null, bars: 64 }); for (let i = 0; i < secs; ++i) e.render(1); return [e, e.call('tabletopWorn', 0, 0, 0)]; };
  const [[, none], [e, some], [, more]] = await Promise.all([worn(0), worn(50), worn(100)]); assert.deepEqual(none, []); const sum = l => l.reduce((s, v, i) => s + (i % 3 === 2 ? Math.abs(v) : 0), 0); assert(sum(some) > 0 && sum(more) > 2 * sum(some), `${sum(some)} ${sum(more)}`);
  change(e, piano({ roll: many, mends: 1 }, { WEAR: 0 }, { bars: 64 })); e.render(0.05); assert.deepEqual(e.call('tabletopWorn', 0, 0, 0), [], 'one press');
});
test('what is said of it and what it says are one list', async () => {
  const worn = [['string', 60, 2], ['tune', 61, -40], ['fray', 62, 50], ['felt', 63, 80], ['damper', 64, 1], ['hammer', 65, 1], ['crack', 0, 40], ['leg', 1, 100]], e = await start(piano({ worn }), { note: null }); e.render(0.05); const l = e.call('tabletopWorn', 0, 0, 0), back = [];
  for (let i = 0; i < l.length; i += 3) back.push([T.WORN[l[i]], l[i + 1], l[i + 2]]); const is = x => JSON.stringify([...x].sort()); assert.equal(is(back), is(worn)); assert.equal(told(e)[2], 2); assert.equal(told(e)[3], 1);
});

test('the page draws a worn piano as the engine would tell it, before anything has sounded', async () => {
  const worn = [['string', 40, 1], ['string', 60, 2], ['tune', 50, -80], ['fray', 70, 60], ['felt', 72, 90], ['damper', 55, 1], ['hammer', 62, 1], ['wire', 60, 200], ['crack', 0, 55], ['leg', 2, 100]];
  const s = piano({ worn }), e = await start(s, { note: null, playing: false }); e.render(0.1); const n = e.status().tabletop, as = T.asWorn(s.things[0]), base = BASE;
  assert.deepEqual([...as.more.slice(base)], [...n.more.slice(1 + base)]); assert.equal(as.told[2], n.things[0][3 + 2]); assert(Math.abs(as.told[1] - n.things[0][3 + 1]) < 0.02);
});
