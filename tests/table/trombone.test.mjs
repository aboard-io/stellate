// The trombone, its water and its hammer (ui/table/things/trombone, src/stellate88/table/Trombone.h, Brass.cpp, Deeds.h).
//   node tests/table/trombone.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, change, rms, db, same, T, SR } from './harness.mjs';

// (near: what is sung into it goes to lips that are never quite the same twice, and a rounding in the voice is a thousandth in the horn. Alone it is the
// same to the last bit, below. edge: a bubble that opens the bell lets a loud note out at once)
standard('trombone', { note: 46, silent: {}, air: true, edge: 12, near: 0.01 });
test('the same to the last bit in blocks of any size', async () => { const go = async (b, o) => (await start(horn(o), { note: 46 })).render(2, b); for (const o of [{}, { WATER: 6, HAMMER: 4, SWING: 80 }]) { const a = await go([128], o); same(a, await go([32], o)); same(a, await go([128, 32, 256, 16], o)); } });

const K = T.kind('trombone'), v = (id, x) => T.asked(T.dial(K, id), x), set = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, v(k, x)]));
const horn = (o = {}, lies = []) => { const s = table([['trombone', 0, 0, set(o)], ['out', 60, 20]], [[0, 0, 1, 0, 100, 0]]); s.things[0].lies = lies; return T.state(s); };
/** the note that x has at `from` seconds (a MIDI number), by how well it follows itself */
const note = (b, from, n = 8192) => {
  const x = b.L, o = Math.round(from * SR), r = []; let top = 0;
  for (let l = 48; l < 1100; ++l) { let s = 0, p = 0, q = 0; for (let i = 0; i < n; i += 2) { const u = x[o + i], w = x[o + i + l]; s += u * w; p += u * u; q += w * w; } r[l] = s / Math.sqrt(p * q + 1e-20); top = Math.max(top, r[l]); }
  for (let l = 49; l < 1099; ++l) if (r[l] > 0.93 * top && r[l] >= r[l - 1] && r[l] >= r[l + 1]) return 69 + 12 * Math.log2(SR / (l + (r[l - 1] - r[l + 1]) / (2 * (r[l - 1] - 2 * r[l] + r[l + 1]))) / 440);
  return 0;
};
const near = (a, b, by, what) => assert(Math.abs(a - b) < by, `${what}: ${a.toFixed(2)}, not ${b}`);

test('it is in tune, low and high', async () => {
  for (const n of [41, 46, 53, 60, 65]) near(note((await start(horn(), { note: n })).render(1.2), 0.9), n, 0.08, 'note ' + n);
});
test('a hand on the slide takes the note down with it, by as much as it is out', async () => {
  const e = await start(horn(), { note: 53 }); e.render(0.8); change(e, horn({ SLIDE: 2 })); near(note(e.render(1), 0.7), 51, 0.35, 'two semitones out'); change(e, horn({ SLIDE: 4 })); near(note(e.render(1), 0.7), 49, 0.5, 'four');
});
test('water in the bell: sharper and dull, and it is blown out again in bubbles; in a horn nobody plays it rises', async () => {
  const e = await start(horn({ WATER: 5 }), { note: 46 }), b = e.render(1), told = () => e.status().tabletop.things[0].slice(3); assert(note(b, 0.6) > 46.8, 'it sounds ' + note(b, 0.6)); const was = told()[4]; assert(was > 0.3 && was < 5, 'water in it: ' + was);
  e.render(4); assert(told()[4] < 1.6, 'blown out: ' + told()[4]); assert(told()[9] > 2, 'bubbles: ' + told()[9]);
  const q = await start(horn({ WATER: -5 }), { note: null }); q.render(0.5); change(q, horn({ WATER: 10 })); q.render(1.5); const a = q.status().tabletop.things[0][7]; q.render(4); const c = q.status().tabletop.things[0][7]; assert(c > a + 0.5 && c <= 10, `${a} cm of water, then ${c}`);
});
test('too deep for the breath there is no note', async () => {
  const soft = await start(horn({ WATER: 24, BREATH: 40 }), { notes: [[0, 46, 64, 40]] }); const deep = db(rms(soft.render(2), SR)); const open = db(rms((await start(horn({ BREATH: 40 }), { notes: [[0, 46, 64, 40]] })).render(2), SR)); assert(deep < open - 9, `${deep} against ${open}`);
});
test('the bell rings when the hammer hits it, lower under water, and the lips feel it', async () => {
  const ring = async WATER => { const b = (await start(horn({ HAMMER: 2, WATER }), { note: null })).render(1.6); return [note(b, 0.35), rms(b, 0.05 * SR, 0.4 * SR)]; };
  const [air, a] = await ring(-10), [wet, w] = await ring(15); assert(a > 0.02 && w > 0.002, `${a} ${w}`); assert(wet < air - 6, `${air.toFixed(1)} goes down to ${wet.toFixed(1)}`);
  // the lips: the horn under the ringing. What the bell alone sounds is taken away from what both sound, and that is held against the horn alone
  const all = async (HAMMER, n) => (await start(horn({ HAMMER, SWING: 60, LOUD: 0.8 }), { note: n })).render(2.6), both = await all(1, 46), alone = await all(0, 46), bell = await all(1, null);
  let d = 0, s = 0; for (let i = 2 * SR; i < 2.3 * SR; ++i) { d += (both.L[i] - bell.L[i] - alone.L[i]) ** 2; s += alone.L[i] ** 2; } assert(d > 0.05 * s, 'by ' + d / s);
});
test('a finger with a hammer hits it, once, and how hard it is told', async () => {
  const hit = async how => { const e = await start(horn(), { note: null }); e.render(0.3); assert.equal(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, 0.1, how), true); return rms(e.render(0.5)); }, a = await hit(0.3), b = await hit(1); assert(a > 1e-4 && b > 2 * a, `${a} ${b}`);
});
test('what is done to the tube is heard: a hole, a dent, marbles, a rag', async () => {
  const go = async lies => { const b = (await start(horn({}, lies), { note: 46 })).render(1.4); return [note(b, 1), db(rms(b, SR))]; }, whole = await go([]);
  const hole = await go([['hole', 8, 50]]), dent = await go([['dent', 95, 30]]), few = await go([['marble', 5, 60]]), many = await go([['marble', 30, 60]]), rag = await go([['rag', 15, 90]]);
  assert(Math.abs(hole[0] - whole[0]) > 0.5, 'a hole half way: ' + hole); assert(dent[0] < whole[0] - 0.4, 'a dent: ' + dent); assert(few[1] < whole[1] - 1 && many[1] < few[1] - 6, `marbles: ${few} ${many}`); assert(rag[1] < whole[1] - 10, 'a rag: ' + rag);
});
test('with a part taken off it is another horn', async () => {
  const go = async PARTS => { const b = (await start(horn({ PARTS }), { note: 46 })).render(1.4); return [note(b, 1), db(rms(b, SR))]; }, whole = await go(0); for (const p of [1, 2, 3]) { const [n, l] = await go(p); assert(Math.abs(n - whole[0]) > 1, `parts ${p}: ${n}`); assert(l > -40, `parts ${p}: ${l} dB`); }
});
