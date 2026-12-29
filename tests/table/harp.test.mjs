// The harp (ui/table/things/harp, src/stellate88/table/Harp.h).
//   node tests/table/harp.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, usual, change, rms, db, T, SR, peak } from './harness.mjs';

standard('harp', { silent: {} });

/** a harp and the way out, nothing led in; more: what else stands there */
const harp = (set = {}, more = [], strings = [[0, 0, 1, 0]]) => table([['harp', 0, 0, set, 90], ['out', 70, 0], ...more], strings, { from: 'KEYS', chosen: 0 });
/** how much there is of a frequency, for so long from a second on */
const much = (b, hz, from, secs = 0.5) => { let re = 0, im = 0; const n = Math.round(secs * SR), at = Math.round(from * SR); for (let i = 0; i < n; ++i) { const w = 1 - Math.cos(2 * Math.PI * i / n), a = 2 * Math.PI * hz * i / SR, x = (b.L[at + i] + b.R[at + i]) * 0.5 * w; re += x * Math.cos(a); im += x * Math.sin(a); } return 2 * Math.hypot(re, im) / n; };
const hz = n => 440 * 2 ** ((n - 69) / 12), at = (dial, v) => T.asked(T.dial(T.kind('harp'), dial), v);
/** how many cents what sounds is off a note, looking so far to either side */
const off = (b, note, from, secs = 0.5, reach = 60) => { let best = 0, most = 0; for (let c = -reach; c <= reach; c += 2) { const m = much(b, hz(note + c / 100), from, secs); if (m > most) { most = m; best = c; } } return best; };
/** the sharpest corner in it: a click is one */
const corner = (b, from, to) => { let d = 0; for (const x of [b.L, b.R]) for (let i = Math.round(from * SR) + 2; i < to * SR; ++i) d = Math.max(d, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2])); return d; };
const level = (b, from, to) => db(rms(b, Math.round(from * SR), Math.round(to * SR)));
const PLAIN = { WEIGHT: 0, RING: 0 };

test('a ball on the harp does not change the next written pitch', async () => {
  const s = table([['harp', 0, 0, { WEAR: 0 }]], [], {
    from: 'KEYS', chosen: 0, knocks: 19,
    flings: [[32, 1, -34.7, 1, 77, 170, 0, -240]],
    mics: [[-32, 73, 121], [42, 85, 124]],
    room: { w: 580, d: 510, h: 340, walls: 'WOOD', mix: 100 }
  });
  const notes = [[0,53,3], [3,55,1], [4,57,4], [8,60,3], [11,57,1],
    [12,55,3], [16,51,4], [20,53,3], [23,55,1], [24,57,7],
    [32,60,4], [36,57,4], [40,62,3]]
    .map(([t, n, l]) => [t, n, l - .16, l === 1 ? 67 : t % 8 ? 88 : 100]);
  const a = (await start(s, { notes })).render(5.4);
  const back = much(a, hz(62), 5.07, .1);
  assert(back > .005);
  const quiet = (await start({ ...s, flings: [] }, { notes })).render(5.4);
  for (const t of [5.05, 5.07, 5.09, 5.13]) {
    const cents = off(a, 62, t, .06, 200);
    assert(Math.abs(cents) < 60);
    assert(Math.abs(cents - off(quiet, 62, t, .06, 200)) < 15);
  }
});

test('a key is in tune, whichever way it is played', async () => {
  for (const KEYS of [50, 100]) for (const n of [38, 49, 64, 77]) { const e = await start(harp({ ...PLAIN, KEYS, SLIDE: 0 }), { note: n }), c = off(e.render(1), n, 0.3); assert(Math.abs(c) <= 6, `${n} is ${c} cents off`); }
  const e = await start(harp(), { note: 60 }), c = off(e.render(1), 60, 0.3); assert(Math.abs(c) <= 8, `with its ring on, ${c} cents`);
});
test('sliding keeps what is on the string: the pitch goes there, the level does not jump, and nothing clicks', async () => {
  const go = async slide => { const e = await start(harp({ ...PLAIN, SLIDE: at('SLIDE', 0.3) }), { note: 48 }), a = e.render(0.8); if (slide) change(e, harp({ ...PLAIN, SLIDE: at('SLIDE', 0.3), BOTTLE: at('BOTTLE', 7) })); const b = e.render(1.6); return { a, b }; };
  const still = await go(false), slid = await go(true);
  assert(Math.abs(off(slid.b, 55, 0.6)) <= 6, 'it gets there: ' + off(slid.b, 55, 0.6)); assert(much(slid.b, hz(48), 0.6) < much(slid.b, hz(55), 0.6) * 0.1, 'and is no longer where it was');
  const d = level(slid.b, 0.5, 0.8) - level(still.b, 0.5, 0.8); assert(Math.abs(d) < 5, `as loud as if it had stayed, within 5 dB: ${d}`);
  assert(corner(slid.b, 0, 0.6) < corner(slid.a, 0.2, 0.8) * 2, `${corner(slid.b, 0, 0.6)} beside ${corner(slid.a, 0.2, 0.8)}`);
});
test('the bottle lifted, the pitch does not follow it; laid on the middle lightly, only the even overtones stay', async () => {
  const lifted = await start(harp({ ...PLAIN, PRESS: 0, BOTTLE: 50 }), { note: 48 }); assert(Math.abs(off(lifted.render(1), 48, 0.3)) <= 8);
  const set = { ...PLAIN, BOTTLE: 50, RINGS: 80 }, a = (await start(harp({ ...set, PRESS: 0 }), { note: 48 })).render(1.5), b = (await start(harp({ ...set, PRESS: 22 }), { note: 48 })).render(1.5);
  const even = x => db(much(x, hz(48) * 2, 0.7) / much(x, hz(48), 0.7)); assert(even(b) > even(a) + 15, `the octave over the note: ${even(b)} dB, and without it ${even(a)}`);
});
test('a heavy ring parts a string in two; a light one makes its overtones crooked', async () => {
  const set = { RING: at('RING', 40), KEYS: 0, HARD: 80, RINGS: 80 }, two = (await start(harp({ ...set, WEIGHT: 100 }), { note: 48 })).render(1.5);
  const f = hz(48); assert(much(two, f / 0.4, 0.5) > much(two, f, 0.5) * 4, 'the shorter piece sounds'); assert(much(two, f / 0.6, 0.5) > much(two, f, 0.5), 'and the longer one');
});
test('the wind picks the overtone: 0.2 of its speed over the string\'s thickness, or the nearest there is', async () => {
  // (the strings are 1.45 times to 0.61 times as thick as the dial says, and the draught comes and goes by a third)
  const sung = async (DRAUGHT, thick) => {
    const e = await start(harp({ ...PLAIN, DRAUGHT, THICK: at('THICK', thick), TUNED: 0, RINGS: 75 }), { note: null }), b = e.render(8), list = Array.from({ length: 34 }, (_, i) => [i + 1, much(b, hz(36) * (i + 1), 5, 2.5)]);
    const all = list.reduce((n, q) => n + q[1], 0), mid = list.reduce((n, q) => n + q[0] * q[1], 0) / all, best = list.reduce((a, q) => (q[1] > a[1] ? q : a))[0], blows = 0.2 * T.meant(T.dial(T.kind('harp'), 'DRAUGHT'), DRAUGHT) / thick;
    assert(best * hz(36) > blows / 1.45 * 0.6 && best * hz(36) < blows / 0.61 * 1.4, `partial ${best}, where the eddies come ${blows.toFixed(0)} times a second`); return { mid, loud: level(b, 5, 8) };
  };
  // (which string sings loudest changes from one breeze to the next: three of each)
  const three = async (list, thick) => { const l = await Promise.all(list.map(d => sung(d, thick))); return { mid: l.reduce((n, q) => n + q.mid / 3, 0), loud: Math.max(...l.map(q => q.loud)) }; };
  const slow = await three([20, 27, 34], 0.05), fast = await three([45, 55, 65], 0.05), thin = await three([20, 27, 34], 0.025); console.log('  the wind sings about partial', slow.mid.toFixed(1), fast.mid.toFixed(1), thin.mid.toFixed(1), 'at', slow.loud.toFixed(1), fast.loud.toFixed(1), thin.loud.toFixed(1), 'dB');
  assert(fast.mid > slow.mid * 1.3, `${slow.mid}, then ${fast.mid}`); assert(thin.mid > slow.mid * 1.3, `a thinner string: ${thin.mid}`); assert(slow.loud > -40);
});
test('the fan sings it, and in the lee of something it does not', async () => {
  const s = more => harp({ ...PLAIN, TUNED: 0 }, [['fan', 0, -75, { SPEED: 100, AIR: 0, WEIGHT: 0 }, 90], ...more]), open = await start(s([]), { note: null }), shut = await start(s([['fan', 0, -38, { SPEED: 0, AIR: 0, WEIGHT: 100 }, 0]]), { note: null });
  const a = level(open.render(6), 4, 6), b = level(shut.render(6), 4, 6); assert(a > -40, `the fan makes it sing at ${a} dB`); assert(b < a - 10, `in the lee ${b}`);
});
test('the tape rubs a note out of it that does not die, and a belt runs the tape', async () => {
  const e = await start(harp({ ...PLAIN, TOUCH: 50, TAPE: 45, TUNED: 0 }), { note: null }), b = e.render(5); assert(Math.abs(level(b, 4, 5) - level(b, 2, 3)) < 4); assert(level(b, 4, 5) > -30);
  assert(Math.max(...[1, 2, 3, 4, 5].map(k => much(b, hz(36) * k, 3, 1.5))) > 0.01, 'it is a note');
  const f = await start(harp({ TAPE: 0 }, [['fan', 0, -60, { SPEED: 20, WEIGHT: 0, AIR: 0 }, 270]], [[0, 0, 1, 0], [2, 0, 0, 0, 100, 1]]), { note: null }); f.render(1.5); const [h, , fan] = f.status().tabletop.things; assert(Math.abs(h[3 + 4] - fan[4]) < 0.05, `${h[3 + 4]} and ${fan[4]}`);
  const back = await start(harp({ TAPE: 100 }, [['fan', 0, -60, { SPEED: 0, WEIGHT: 0, AIR: 0 }, 270]], [[0, 0, 1, 0], [0, 0, 2, 0, 100, 1]]), { note: null }); back.render(1.5); const q = back.status().tabletop.things; assert(Math.abs(q[2][4] - q[0][3 + 4]) < 0.05, 'and the tape turns the fan');
});
test('the strings answer what is led in, if they know the note', async () => {
  const after = async (note, HEARS) => { const e = await start(usual('harp', { ...PLAIN, HEARS, KEYS: 0, HARD: 0 }), { notes: [[0, note, 8]] }); const b = e.render(2); return level(b, 1.15, 1.6); };
  const [knows, not] = [await after(48, 100), await after(49, 100)], none = await after(49, 0); console.log('  after a note it knows', knows.toFixed(1), 'dB, one it does not', not.toFixed(1), ', deaf', none.toFixed(1)); assert(knows > not + 3);
});
test('a chord tunes the strings that have none of its notes to its nearest one', async () => {
  const e = await start(harp({ ...PLAIN, TOUCH: 40, SLIDE: 20 }), { notes: [[0, 53, 60], [0, 57, 60], [0, 60, 60]] }), b = e.render(3), sum = l => l.reduce((n, k) => n + much(b, hz(k), 2, 0.9), 0);
  assert(sum([41, 45, 48, 53, 57, 60, 65]) > 6 * sum([43, 52, 55, 59, 62, 64]), 'F major, and nothing left of C');
});
test('untied, it is heard by the two microphones, later and softer the farther off they are', async () => {
  const far = async y => { const e = await start(T.state({ ...harp(PLAIN, [], []), mics: [[-20, y, 45], [20, y, 45]] }), { note: 48 }), b = e.render(1.2); let first = 0; while (first < b.L.length && Math.abs(b.L[first]) < 1e-5) ++first; return { loud: level(b, 0.1, 1), first }; };
  const a = await far(40), b = await far(400), tied = level((await start(harp(PLAIN), { note: 48 })).render(1.2), 0.1, 1); console.log('  by a string', tied.toFixed(1), 'dB, at 40 cm', a.loud.toFixed(1), 'at 400 cm', b.loud.toFixed(1), 'and', b.first - a.first, 'samples later');
  assert(a.loud > tied - 8 && a.loud < tied + 3); assert(a.loud - b.loud > 12 && a.loud - b.loud < 22); assert(Math.abs((b.first - a.first) - 340 / 343 * 480) < 90);
});

test('a speaker wakes the harp through the air, tied or not, less from farther away', async () => {
  const answer = async (x, HEARS = 100, tied = false) => {
    // The silent fan takes the keys. Read the harp alone, before the room microphones.
    const s = table([['harp', 0, 0, { ...PLAIN, HEARS }], ['in', x, 0],
      ['fan', 0, -90, { SPEED: 0, AIR: 0 }], ['out', 80, 0]],
    [[0, 0, 3, 0], ...(tied ? [[1, 0, 3, 0]] : [])], { chosen: 2 });
    const e = await start(s, { note: 48 });
    e.render(0.5);
    return e.status().tabletop.things[0][0];
  };
  const near = await answer(-30), far = await answer(-300);
  assert(near > far * 5 && far > 0, [near, far].join());
  assert.equal(await answer(-30, 0), 0);
  assert(Math.abs(await answer(-30, 100, true) / near - 1) < 0.01);
});

test('water falling on the harp flattens its strings, a miss leaves them dry', async () => {
  const note = async y => {
    const s = T.state({ ...harp(PLAIN), pour: [25, y, 20] });
    const e = await start(s, { note: 48 });
    return off(e.render(1), 48, 0.1, 0.3, 160);
  };
  assert(Math.abs(await note(18)) < 10);
  assert(await note(0) < -100);
});

test('two listening harps fall silent after one pluck', async () => {
  const set = { HEARS: 100, RINGS: 0 };
  const s = table([['harp', -12, 0, set], ['harp', 12, 0, set]], [], { from: 'KEYS' });
  const e = await start(s, { notes: [[0, 48, 1]] });
  const first = peak(e.render(1));
  assert(first > 0 && first < 4);
  assert(peak(e.render(1)) < 1e-5);
});
