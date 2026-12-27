// The sheet of paper before a comb (ui/table/things/paper, src/stellate88/table/Sheet.h).
//   node tests/table/paper.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { answers, db, peak, rms, song, standard, start, table, T, SR } from './harness.mjs';

standard('paper', { note: 48, silent: {}, set: { TEARS: 0 }, edge: 8, near: 3e-5, air: true });
const K = T.kind('paper'), asks = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, T.asked(T.dial(K, k), x)]));
/** how loud it is at hz: a second from `from`, in decibels */
const at = (b, hz, from = 0.3, n = SR / 2) => { let re = 0, im = 0; const o = Math.round(from * SR); for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), a = 2 * Math.PI * hz * i / SR; re += b.L[o + i] * w * Math.cos(a); im += b.L[o + i] * w * Math.sin(a); } return (4 * Math.hypot(re, im) / n) ** 2; };
/** a pure tone on a string into the paper, and the paper alone is heard: what it adds over the note, and what lies between those partials */
const hums = async (set, level, key = 48) => {
  const o = { notes: [[0, key, 64]] }, s = T.state(table([['in', -60, 0], ['paper', 0, 0, asks({ TEARS: 0, HEARS: 0, ...set }), 90], ['out', 60, 0]], [[0, 0, 1, 0], [1, 0, 2, 0]], { from: 'TRACK', chosen: 1 }));
  const e = await start(s, o); e.call('setValues', [[['tracks', 0, 'patch', 'ops', 0, 'level'], level]]); e.render(0.3);
  const b = e.render(0.9), hz = 440 * 2 ** ((key - 69) / 12); let on = 0, off = 0, bright = 0;
  for (let k = 2; k < 60 && k * hz < 18000; ++k) { const x = at(b, k * hz); on += x; if (k * hz > 2000) bright += x; off += at(b, (k + 0.5) * hz); }
  return { note: db(Math.sqrt(at(b, hz))), on: db(Math.sqrt(on)), bright: db(Math.sqrt(bright)), off: db(Math.sqrt(off)), told: e.status().tabletop.things[1].slice(3), b };
};
test('under a loudness it does not buzz at all, over it it does, in the partials of the note and nowhere between', async () => {
  const soft = await hums({}, 12), loud = await hums({}, 60); console.log(`  soft: ${soft.on.toFixed(0)} dB over the note; loud: ${loud.on.toFixed(0)}, over 2000 Hz ${loud.bright.toFixed(0)}, between the partials ${loud.off.toFixed(0)}`);
  assert(soft.on < -100, 'soft: nothing'); assert(loud.on > -20 && loud.bright > -28, 'loud: bright'); assert(loud.off < loud.on - 35, 'no hiss in it');
});
test('the buzz has the pitch of the note', async () => { for (const key of [36, 43, 52]) { const q = await hums({ KIND: 0 }, 80, key); assert(q.on > -25, `${key}: ${q.on}`); assert(q.off < q.on - 30, `${key}: ${q.off} between`); } });
test('tissue buzzes first and card last; a comb that is near sooner; a horn far away later', async () => {
  const [tissue, sheet, card, foil] = await Promise.all([0, 1, 2, 3].map(KIND => hums({ KIND }, 18)));
  assert(tissue.on > -30 && sheet.on < -100 && card.on < -100); const loud = await Promise.all([1, 3].map(KIND => hums({ KIND }, 60))); assert(loud[1].bright - loud[1].on > loud[0].bright - loud[0].on + 4, 'foil is the brightest');
  assert(foil.on < 0); assert((await hums({ GAP: 0.012 }, 18)).on > -40, 'near'); assert((await hums({ FAR: 40 }, 60)).on < -100, 'far');
});
test('card takes the edge off what goes through it', async () => { const [thin, thick] = await Promise.all([0, 2].map(KIND => hums({ KIND, GAP: 1, FAR: 60, TAUT: 900 }, 60, 96))); assert(thick.note < thin.note - 6, `${thick.note} and ${thin.note}`); });
test('it tears when it is loud, not when it is soft, never at 0, and the next round has a new sheet', async () => {
  const e = async (TEARS, level) => (await hums({ TEARS, KIND: 0, GAP: 0.2 }, level)).told[1];
  assert.equal(await e(0, 100), 0); assert(await e(100, 100) > 0.2, 'loud'); assert(await e(100, 12) < 0.01, 'soft');
  const s = T.state({ ...table([['in', -60, 0], ['paper', 0, 0, asks({ TEARS: 100, KIND: 0, GAP: 0.2 }), 90], ['out', 60, 0]], [[0, 0, 1, 0], [1, 0, 2, 0]], { from: 'TRACK' }), bars: 1 }), t = await start(s, { notes: [[0, 48, 12, 100]] });
  t.render(1.8); assert(t.status().tabletop.things[1][4] > 0.2); t.render(0.3); assert(t.status().tabletop.things[1][4] < 0.1, 'whole again');
});
test('with no string it hears what sounds before it, and nothing at HEARS 0', async () => {
  const go = async HEARS => (await answers('paper', asks({ HEARS, GAP: 0.012, KIND: 0, TEARS: 0 }), { at: [-25, 0] })).render(1);
  const [yes, no] = [await go(100), await go(0)]; assert(db(rms(yes, SR / 2)) > -45, 'it buzzes: ' + db(rms(yes, SR / 2))); assert(peak(no) < 1e-5);
});
test('nothing clicks when the note begins or ends: it stops as the note does', async () => { const { b } = await hums({}, 60); assert(peak(b) < 2); });
