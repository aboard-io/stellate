// What a tube answers that nobody blows, and what one that is blown does with a sound in its bell (src/stellate88/table/Bore.h).
//   node tests/table/tubes.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { answers, db, near, peak, rms, start, table, T, SR } from './harness.mjs';

const asks = (kind, o) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, T.asked(T.dial(T.kind(kind), k), x)]));
/** the pitches a tube answers most, of all from `from` to `to`: [[note, dB]], the loudest first. o.lies, o.more as `answers` has them */
const rings = async (kind, set, from, to, o = {}) => {
  const l = await Promise.all(Array.from({ length: (to - from) * 2 + 1 }, async (_, i) => { const b = (await answers(kind, asks(kind, { HEARS: 100, ...set }), { at: [-60, 0], ...o, note: from + i / 2 })).render(0.7); return [from + i / 2, db(rms(b, 0.4 * SR))]; }));
  return l.filter(([, x], i) => x > (l[i - 1]?.[1] ?? -999) && x >= (l[i + 1]?.[1] ?? -999)).sort((a, b) => b[1] - a[1]);
};
const first = async (...a) => (await rings(...a))[0][0];
test('a trombone rings at its own notes, and lower as the slide goes out', async () => {
  near(await first('trombone', { SLIDE: 0.03 }, 42, 50), 46, 0.8, 'in'); near(await first('trombone', { SLIDE: 3 }, 40, 48), 43, 0.8, 'three semitones out');
  const [[, on]] = await rings('trombone', { SLIDE: 0.03 }, 42, 50), off = (await answers('trombone', asks('trombone', { HEARS: 100, SLIDE: 0.03 }), { at: [-60, 0], note: 50 })).render(0.7); assert(on > db(rms(off, 0.4 * SR)) + 8, 'and not between them');
});
test('a hole in it and a dent change what it answers, and it is deaf at HEARS 0 and under water', async () => {
  const plain = await rings('trombone', { SLIDE: 0.03 }, 40, 56), hole = await rings('trombone', { SLIDE: 0.03 }, 40, 56, { lies: [['hole', 12, 50]] }), dent = await rings('trombone', { SLIDE: 0.03 }, 40, 56, { lies: [['dent', 95, 50]] });
  assert(hole[0][1] < plain[0][1] - 4, 'the hole lets it out'); assert(Math.abs(dent[0][0] - plain[0][0]) >= 0.5 || dent[0][1] < plain[0][1] - 1, 'the dent');
  for (const set of [{ HEARS: 0 }, { HEARS: 100, WATER: 10 }]) assert(peak((await answers('trombone', asks('trombone', set), { at: [-60, 0], note: 46 })).render(0.6)) < 1e-5);
});
test('a clarinet rings where its fingers have it', async () => {
  near(await first('clarinet', {}, 61, 69), 65, 0.8, 'no finger on it');
  // (it has the keys here, and no breath: fingers and nothing more. The speaker plays the same key)
  const at = async (key, chosen) => { const b = (await answers('clarinet', asks('clarinet', { HEARS: 100, BREATH: 0 }), { at: [-40, 0], note: key, more: { chosen } })).render(0.8); return db(rms(b, 0.5 * SR)); };
  for (const key of [55, 58]) { const [on, off] = await Promise.all([at(key, 0), at(key, 3)]); assert(on > off + 8, `${key} fingered ${on.toFixed(1)}, with no finger on it ${off.toFixed(1)}`); }
});
test('a saxophone rings where its fingers have it, an octave over that too, and lower as they go down', async () => {
  const at = async (key, note) => { const e = await answers('saxophone', asks('saxophone', { HEARS: 100, BREATH: 0 }), { at: [-60, 0], note, more: { chosen: 3 } }); void key; return db(rms(e.render(0.8), 0.5 * SR)); };
  near(await first('saxophone', {}, 60, 68), 64, 0.8, 'no finger on it'); const [on, off] = await Promise.all([at(0, 64), at(0, 70)]); assert(on > off + 6, `${on.toFixed(1)}, ${off.toFixed(1)}`);
});
test('two horns bell to bell: the silent one bends the one that is blown, by how its slide stands, and neither howls', async () => {
  const f0 = 440 * 2 ** ((46 - 69) / 12), cents = b => { // how far off f0, by how its phase goes
    const at = a0 => { let re = 0, im = 0; const m = SR / 2; for (let i = 0; i < m; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / m), a = 2 * Math.PI * f0 * (a0 + i) / SR; re += b.L[o + a0 + i] * w * Math.cos(a); im -= b.L[o + a0 + i] * w * Math.sin(a); } return Math.atan2(im, re); }, o = b.L.length - SR;
    let sum = 0, p = at(0); for (let k = 1; k <= 20; ++k) { const q = at(k * 1200), e = q - p; sum += e - 2 * Math.PI * Math.round(e / 2 / Math.PI); p = q; } return 1200 * Math.log2(1 + sum / (24000 / SR) / 2 / Math.PI / f0);
  };
  const go = async (slide, level) => { const e = await start(T.state(table([['trombone', -10, 0, asks('trombone', { HEARS: 100 })], ['trombone', 60, 0, asks('trombone', { HEARS: 100, SLIDE: slide })], ['out', 30, 60]], [[0, 0, 1, 1, level], [1, 0, 0, 1, level], [0, 0, 2, 0, 100]], { chosen: 0, bars: 8 })), { notes: [[0, 46, 24]], bars: 8 }); const b = e.render(2.5); return { b, cents: cents(b), after: e.render(2.5) }; };
  const [alone, low, high] = await Promise.all([go(0.5, 0), go(0.03, 100), go(0.5, 100)]); console.log(`  alone ${alone.cents.toFixed(1)} cents, beside one that is in ${low.cents.toFixed(1)}, half a semitone out ${high.cents.toFixed(1)}`);
  assert(high.cents - low.cents > 0.8, 'it pulls'); for (const q of [low, high]) { assert(Math.abs(db(rms(q.b, SR)) - db(rms(alone.b, SR))) < 2, 'as loud as alone'); assert(rms(q.after, 2 * SR) < 0.5 * rms(q.after, 1.5 * SR, 2 * SR) + 1e-6, 'and then they die away'); }
});
