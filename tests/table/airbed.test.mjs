// The airbed (ui/table/things/airbed, src/stellate88/table/Airbed.h).
//   node tests/table/airbed.test.mjs
import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { standard, start, table, usual, change, rms, peak, swell, swing, T, SR } from './harness.mjs';

standard('airbed', { air: true, silent: { PUMP: 0, LEAK: 0 } });

const ROW = { kpa: 0, low: 1, sunk: 2, foot: 3, bag: 4, marbles: 5, valves: 6 };
const own = (e, slot = 1) => e.status().tabletop.things[slot].slice(3), kpa = e => own(e)[ROW.kpa], loose = e => e.status().tabletop.loose || [];
/** nothing but the bed and its notes: no foot, no regulator, no suitcase, and as good as no leak */
const BARE = { PUMP: 0, HOLD: 0, LOAD: 0, LEAK: 0, NOISE: 0 };
const chord = (notes, at = 0, len = 128) => notes.map(n => [at, n, len]);
/** the bed with these notes on it. A round is 16 bars: at the top of each it is blown up again */
const bed = (set, notes, more = {}) => start({ ...usual('airbed', set), bars: 16 }, { notes, ...more });
const hz = n => 440 * 2 ** ((n - 69) / 12);
/** how many cents a sound is off a note: where it is most like itself some periods on */
const cents = ({ L }, note, from, n = 8000) => {
  const per = SR / hz(note), many = Math.max(1, Math.min(4, Math.floor(1500 / per))), lo = Math.floor(per * many * 0.9), like = [];
  for (let l = lo; l <= per * many * 1.12; ++l) { let s = 0, a = 1e-12, b = 1e-12; for (let i = from; i < from + n; i += 2) { s += L[i] * L[i + l]; a += L[i] ** 2; b += L[i + l] ** 2; } like.push(s / Math.sqrt(a * b)); }
  const k = like.indexOf(Math.max(...like)), [p, q, r] = [like[k - 1], like[k], like[k + 1]];
  return 1200 * Math.log2(per * many / (lo + k + 0.5 * (p - r) / (p - 2 * q + r)));
};
/** seconds until it is half as loud as it will be */
const late = r => { const full = rms(r, SR * 0.7, SR), n = 960; let k = 0; while (k < SR * 0.7 && rms(r, k, k + n) < full / 2) k += 48; return k / SR; };

test('reed valves retain their sound before track bellows', async () => {
  const e = await bed({ ...BARE, VOICE: 0 }, chord([43, 50, 60, 64], 0, 12));
  const { L, R } = e.render(2);
  assert.equal(createHash('sha256').update(Buffer.from(L.buffer)).update(Buffer.from(R.buffer)).digest('hex'),
    'beddda0d67bd1f968dc67cb21795166171b8986609553f7185ce19a385982b9b');
});
test('one chest: four notes sink sooner than one, and each note is softer for the others', async () => {
  const one = await bed(BARE, chord([60])), four = await bed(BARE, chord([43, 50, 60, 64])); one.render(2); four.render(2);
  assert(kpa(one) > 0.8, 'one note leaves ' + kpa(one)); assert(kpa(four) < 0.6, 'four leave ' + kpa(four)); assert(kpa(four) < kpa(one) - 0.3);
});
test('as the air goes a reed goes sharp and a horn goes flat, and with BEND at 0 a reed stays in tune', async () => {
  const drift = async (VOICE, note, BEND) => { const e = await bed({ ...BARE, VOICE, BEND, LEAK: 82, GULP: 25 }, chord([note])); e.render(3); return cents(e.render(0.4), note, 0); };
  const reed = await drift(0, 60, 50), horn = await drift(100, 55, 50), true_ = await drift(0, 60, 0);
  assert(reed > 20 && reed < 60, 'the reed: ' + reed); assert(horn < -35 && horn > -110, 'the horn: ' + horn); assert(Math.abs(true_) < 3, 'a reed that does not bend: ' + true_);
});
test('the regulator and the foot keep it in tune: a chord of four for six seconds within five cents', async () => {
  const set = { VOICE: 0, LOAD: 0, PUMP: 75, STROKE: 100, HOLD: 100, BEND: 25, NOISE: 0 }, e = await bed(set, chord([48, 55, 60, 64])); e.render(1);
  for (let i = 0; i < 5; ++i) { e.render(1); assert(Math.abs(kpa(e) - 1) < 0.08, `after ${i + 2} s it has ${kpa(e)} kPa`); }
  const alone = await bed({ ...set, PUMP: 0, HOLD: 100 }, chord([60])); alone.render(3); assert(Math.abs(cents(alone.render(0.4), 60, 0)) < 5);
});
test('without the regulator you hear the foot, in time with the song', async () => {
  const pace = async HOLD => { const e = await bed({ VOICE: 0, LOAD: 0, PUMP: 75, STROKE: 85, HOLD, GULP: 78, LEAK: 55, NOISE: 0 }, chord([48, 60])), p = []; e.render(1); for (let i = 0; i < 300; ++i) { e.render(0.01); p.push(kpa(e)); } return swing(p, 2, 100); };
  const by = await pace(0), held = await pace(100); assert(by > 0.05, 'the pressure swings by ' + by); assert(held < by / 3, 'and with the regulator by ' + held);
});
test('the suitcase holds the pressure up while it sinks, and then it lies on the floor', async () => {
  const set = { ...BARE, VOICE: 100, GULP: 80 }, p = async LOAD => { const e = await bed({ ...set, LOAD }, chord([43, 50])), l = []; for (let i = 0; i < 11; ++i) { e.render(1); l.push([kpa(e), own(e)[ROW.sunk]]); } return l; };
  const none = await p(0), some = await p(40), at = none.findIndex(q => q[0] < 0.3);
  assert(at > 0 && some[at][0] > 0.75, `when the bare bed has ${none[at]}, this one has ${some[at]}`);
  assert(some[10][1] > 12.9, 'it has sunk ' + some[10][1]); assert(some[10][0] < 0.4, 'and nothing holds it any more: ' + some[10][0]);
});
test('low reeds speak later than high ones, and all of them later when the bed is soft', async () => {
  const t = async (note, TAUT) => late((await bed({ ...BARE, VOICE: 0, TAUT }, chord([note]))).render(1));
  const low = await t(36, 60), high = await t(72, 60), soft = await t(36, 10); assert(low > 0.09 && low < 0.3, 'low ' + low); assert(high < 0.03, 'high ' + high); assert(soft > low * 1.25, 'soft ' + soft);
});
test('a horn gives up before a reed does', async () => {
  const lose = async VOICE => { const e = await bed({ ...BARE, VOICE, TAUT: 60 }, chord([55])), a = rms((e.render(0.5), e.render(0.5))); const s = await bed({ ...BARE, VOICE, TAUT: 0 }, chord([55])); s.render(0.5); return rms(s.render(0.5)) / a; };
  const reed = await lose(0), horn = await lose(100); assert(horn < reed * 0.75, `horn ${horn}, reed ${reed}`);
});
test('a note takes over from the one before, or joins it if notes pile up; six at most', async () => {
  const open = e => own(e).slice(ROW.valves).filter(v => v > 0.01).length, notes = [48, 52, 55, 60, 64, 67, 72].map((n, i) => [i * 2, n, 60]);
  for (const [JOIN, many] of [[0, 1], [100, 6]]) { const e = await bed({ JOIN }, notes); e.render(2.2); assert.equal(open(e), many, 'JOIN ' + JOIN); }
});
test('a key that is let go is let go, and the bed is silent again', async () => {
  const e = await bed(BARE, chord([48, 60], 0, 8)); e.render(0.9); assert(rms(e.render(0.05)) > 0.03); e.render(1); assert(peak(e.render(0.5)) < 1e-5);
});
test('notes that follow each other sound the same in blocks of any size', async () => {
  // (two things of the engine's own are kept out of it. A key let go with none after it is told only at the start of a block;
  // the fan's keys do the same. And at 120 a sixteenth is 6000 samples to the dot, where the song puts a note one sample
  // to this side or that by the size of the block, with nothing on the table at all. At 121 the song's place differs in its
  // sixth decimal, so the foot is off here; with the foot at 120 the first test has it)
  const notes = [[0, 43, 5], [0, 59, 5], [4, 47, 3], [6, 50, 3], [8, 62, 7], [8, 55, 7], [14, 40, 8]], go = async blocks => (await bed({ MARBLES: 67, HOLD: 20, PUMP: 0 }, notes, { bpm: 121 })).render(2.4, blocks);
  const a = await go([128]); for (const b of [[64], [128, 32, 256, 16]]) { const x = await go(b); let d = 0; a.L.forEach((v, i) => { d = Math.max(d, Math.abs(v - x.L[i])); }); assert(d < 2e-6, 'they differ by ' + d); }
});
test('begun in the middle of the song, before a note, it is where it would have come to, and as loud', async () => {
  // (a note that was struck before the place it is begun at is not struck again by the engine, so none is held over it; and one struck
  // after it comes up to 3 ms sooner than in the song played through, on a plain track too, so the first 200 ms are not compared)
  const set = { PUMP: 75, HOLD: 40, LEAK: 60, LOAD: 50 }, notes = chord([43, 59], 33, 12), long = await bed(set, notes, { bpm: 121 }), there = await bed(set, notes, { bpm: 121, from: 2 }); long.render(32 * 15 / 121);
  const a = long.render(1), b = there.render(1); own(long).forEach((v, i) => assert(Math.abs(v - own(there)[i]) < 3e-3, `number ${i}: ${v}, and ${own(there)[i]}`)); assert(rms(a) > 0.03); const x = swell(a, 4800), y = swell(b, 4800); x.forEach((v, i) => assert(i < 2 || Math.abs(v - y[i]) < 0.05 * Math.max(...x), `${i} tenths in: ${v}, and ${y[i]}`));
});
test('at the top of a round it is as it was blown up, and a note that is held goes on', async () => {
  const e = await start({ ...usual('airbed', { ...BARE, VOICE: 0 }), bars: 1 }, { notes: chord([48, 60]) }); e.render(1.9); const was = kpa(e); const r = e.render(0.4); assert(kpa(e) > was + 0.1, `${was}, then ${kpa(e)}`);
  assert(Math.min(...swell(r, 480)) > 0.02, 'there is no hole in it'); assert(own(e).slice(ROW.valves).filter(v => v > 0.1).length === 2);
});
test('a marble inside rattles in the valve of the thirstiest note', async () => {
  const beat = async MARBLES => { const e = await bed({ ...BARE, HOLD: 100, VOICE: 0, MARBLES }, chord([48])); e.render(0.5); const s = swell(e.render(2), 240); return Math.max(...Array.from({ length: 24 }, (_, k) => swing(s, 10 + k * 0.5, 200))); };
  const none = await beat(0), one = await beat(33); assert(one > 0.2, 'it swings by ' + one); assert(none < 0.06, 'and without it by ' + none);
});
test('pull the plug: the air goes, the marbles are let out one by one, and come back when it is put in', async () => {
  const s = PLUG => usual('airbed', { ...BARE, MARBLES: 100, PLUG }), e = await start(s(0), { note: null }); e.render(0.5); assert.equal(Math.floor(own(e)[ROW.marbles]), 3); assert.equal(loose(e).length, 0);
  change(e, s(100)); e.render(0.1); assert.equal(loose(e).length, 1, 'the first is out'); e.render(1); assert.equal(loose(e).length, 3); assert.equal(Math.floor(own(e)[ROW.marbles]), 0); assert(kpa(e) < 0.1, 'and it has ' + kpa(e));
  change(e, s(0)); e.render(1.5); assert.equal(loose(e).length, 0); assert.equal(Math.floor(own(e)[ROW.marbles]), 3); assert(kpa(e) > 0.95, 'blown up again: ' + kpa(e));
});
test('marbles shot over at another bed bounce on it, and tip into its filling valve', async () => {
  const beds = y => table([['airbed', 0, 0, { ...BARE, TAUT: 100, MARBLES: 100, PLUG: 100 }], ['airbed', 4, y, { ...BARE, LOAD: 60 }]]), into = async y => { const e = await start(beds(y), { note: null }); e.render(1.5); return [Math.floor(own(e, 1)[ROW.marbles]), loose(e).length]; };
  const [inside, about] = await into(108); assert(inside >= 1, 'none went in'); assert.equal(inside + about, 3, 'none is lost'); assert.deepEqual(await into(900), [0, 3]);
});
test('what comes out of the plug turns a fan', async () => {
  const two = PLUG => table([['airbed', 0, 0, { ...BARE, PLUG, TAUT: 100 }], ['fan', -9, 100, { SPEED: 0, AIR: 0, WEIGHT: 0 }, 90]]), turns = async PLUG => { const e = await start(two(PLUG), { note: null }); let most = 0; for (let i = 0; i < 20; ++i) { e.render(0.05); most = Math.max(most, own(e, 1)[1]); } return most; };
  const blown = await turns(100); assert(blown > 0.5, 'it turns ' + blown); assert.equal(await turns(0), 0);
});
test('a suitcase dropped to the floor beside it makes its note quiver', async () => {
  const s = LOAD => table([['airbed', 0, 0, { ...BARE, VOICE: 0 }], ['airbed', 100, 0, { LOAD, TAUT: 0, PLUG: 100, LEAK: 100, HOLD: 0, NOISE: 0, PUMP: 0 }]], [], { chosen: 0 });
  const shake = async LOAD => { const e = await start(s(0), { notes: chord([60]) }), l = []; e.render(7); change(e, s(LOAD)); for (let i = 0; i < 100; ++i) { e.render(0.01); l.push(own(e, 0)[ROW.kpa]); } return Math.max(...l.map((v, i) => (i > 1 ? Math.abs(v - 2 * l[i - 1] + l[i - 2]) : 0))); };
  const still = await shake(0), struck = await shake(100); assert(struck > 0.004 && struck > still * 5, `${struck} beside ${still}`);
});
test('light: a chord of four costs no more than twice what it says', async () => {
  const cost = async notes => { const e = await bed({}, notes); e.render(0.5); return Math.min(...[1, 2, 3].map(() => e.render(1).ms)) / 10; }, four = await cost(chord([43, 50, 59, 64])), none = await cost([]);
  console.log(`  a chord of four: ${(four - none).toFixed(2)} % of a core`); assert(four - none < T.kind('airbed').price * 2);
});
const body = e => e.status().tabletop.bodies.find(q => q[1] === 0 && q[2] === 2), lean = q => Math.acos(Math.min(1, 1 - 2 * (q[6] ** 2 + q[7] ** 2))) * 180 / Math.PI;
test('the suitcase is a body: at rest it is asleep, and a brick on its corner makes it lean', async () => {
  const e = await start(table([['airbed', 0, 0, { ...BARE, LOAD: 20 }]]), { note: null }); e.render(1.5); const was = body(e); assert(was && lean(was) < 0.1, 'it lies level: ' + lean(was)); assert(!was[10] && !was[11] && !was[12], 'and still');
  e.call('tabletopThrow', 0, 0, 0, [5, -28, 45], [0, 0, 0], [0, 0, 0], [0, 0, 0, 1], -1); let most = 0; for (let i = 0; i < 60; ++i) { e.render(0.02); most = Math.max(most, lean(body(e))); } const now = body(e);
  assert(most > 2 && most < 40, 'it leaned ' + most); assert(Math.hypot(now[3] - was[3], now[4] - was[4]) < 5, 'and lies where it lay');
});
