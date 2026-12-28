// The cello, its bow and what hands do to it (ui/table/things/cello, src/stellate88/table/Cello.h, Bowed.cpp, Deeds.h).
//   node tests/table/cello.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, peak, note, near, level, rms, db, SR, T, instrument, answers, table } from './harness.mjs';

standard('cello', { note: 48, silent: {}, air: true, edge: 12, near: 0.01 });
test('a firm bow catches each detached stop within 60 ms', async () => {
  const s = table([['cello', 0, 0, { WEAR: 0 }]], [], {
    from: 'KEYS', chosen: 0, nerves: 55, mics: [[-32, 73, 121], [42, 85, 124]],
    room: { w: 580, d: 510, h: 340, walls: 'WOOD', mix: 100 }
  });
  const notes = [[0,43,3], [3,45,1], [4,47,4], [8,50,3], [11,47,1],
    [12,45,3], [16,41,4], [20,43,3], [23,45,1], [24,47,7]]
    .map(([at, n, l]) => [at, n, l - .16, l === 1 ? 67 : at % 8 ? 88 : 100]);
  const { L } = (await start(s, { notes })).render(4);
  // Compare 25 ms with the next turn of the string, allowing for vibrato.
  for (const [at, n] of notes) {
    const period = SR / (440 * 2 ** ((n - 69) / 12));
    let best = 0;
    for (let ms = 0; ms <= 60; ms += 5) {
      const from = SR * at / 8 + ms * SR / 1000;
      for (let d = Math.round(.96 * period); d < 1.04 * period; d += 2) {
        let a = 0, b = 0, c = 0;
        for (let i = from; i < from + SR / 40; i += 4) {
          a += L[i] ** 2;
          b += L[i + d] ** 2;
          c += L[i] * L[i + d];
        }
        if (a * b > 0) best = Math.max(best, c / Math.sqrt(a * b));
      }
    }
    assert(best > .7, `stop ${n} at ${at}, correlation ${best}`);
  }
});
const cello = instrument('cello'), go = async (o, lies, n = 48) => { const b = (await start(cello({ VIBRATO: 0, ...o }, lies), { note: n })).render(1.4); return [note(b, 1), level(b)]; };
const high = b => { let y = 0, h = 0; for (let i = SR; i < b.L.length; ++i) { y += (b.L[i] - y) * 0.123; h += (b.L[i] - y) ** 2; } return 10 * Math.log10(h / (b.L.length - SR)); };

test('it is in tune on every string', async () => { for (const n of [38, 43, 48, 52, 57, 62, 69]) near((await go({}, [], n))[0], n, 0.08, 'note ' + n); });
test('a peg lets its own string down, and no other', async () => { near((await go({ PEGG: -3 }))[0], 45, 0.15, 'the G string'); near((await go({ PEGA: -7 }))[0], 48, 0.05, 'the A string let down'); });
test('a string goes on when the bow is on another', async () => {
  const two = async second => { const e = await start(cello({ VIBRATO: 0 }), { notes: [[0, 43, 4], ...(second ? [[4, 60, 4]] : [])] }); e.render(0.75); return e.status().tabletop.things[0].slice(3); }, t = await two(true); assert(t[3 + 1 + 1] > 0.003, 'the G string still moves: ' + t);
});
test('a pencil woven in is heard at its own place: it stops the string there', async () => { near((await go({}, [['pencil', 14, 40]], 43))[0], 43 + 12 * Math.log2(1 / 0.6), 0.5, 'its note'); });
test('sand and a saw cut: less of what is low', async () => {
  const whole = await go({}, [], 40), sand = await go({}, [['sand', 25, 50]], 40), cut = await go({}, [['cut', 40, 50]], 40); assert(sand[1] < whole[1] - 1.5, `sand ${whole} ${sand}`); assert(cut[1] < whole[1] - 4, `cut ${cut}`); near(cut[0], whole[0], 0.05, 'and the same note');
});
test('the mute, the saw and too much force each sound their own way', async () => {
  const at = async o => (await start(cello({ VIBRATO: 0, ...o }), { note: 48 })).render(1.6), plain = await at({}), mute = await at({ MUTE: 1 }), saw = await at({ BOW: 2 }), hard = await at({ FORCE: 100, SPEED: 30 }); assert(high(mute) < high(plain) - 2, 'mute'); assert(high(saw) > high(plain) + 1, 'saw'); const n = note(hard, 1), d = Math.abs(n - 48); assert(d > 0.3 || high(hard) > high(plain) + 2, 'pressed: ' + n);
});
test('the bow turns when it comes to its end', async () => { const e = await start(cello({ SPEED: 100 }), { note: 48 }), at = []; for (let i = 0; i < 30; ++i) { e.render(0.1); at.push(e.status().tabletop.things[0][5]); } let turns = 0; for (let i = 2; i < 30; ++i) if ((at[i] - at[i - 1]) * (at[i - 1] - at[i - 2]) < 0) ++turns; assert(turns >= 2, `${turns}: ${at.map(x => x.toFixed(0))}`); assert(Math.max(...at.map(Math.abs)) < 26); });
test('a finger that hits it is heard, harder is louder', async () => { const hit = async how => { const e = await start(cello(), { note: null }); e.render(0.3); assert.equal(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, 0.2, how), true); return peak(e.render(0.5)); }, a = await hit(0.3), b = await hit(1); assert(a > 0.002 && b > 2 * a, `${a} ${b}`); });

const told = e => e.status().tabletop.things[0].slice(3), env = (b, n) => { const l = []; for (let i = 0; i + n <= b.L.length; i += n) { let q = 0; for (let j = 0; j < n; ++j) q += b.L[i + j] ** 2; l.push(10 * Math.log10(q / n + 1e-12)); } return l; };
test('a bow that turns is heard to: the tone gives way for a moment, and comes back', async () => {
  const e = await start(cello(), { note: 48 }), v = [], at = []; for (let i = 0; i < 400; ++i) { const b = e.render(0.01); v.push(env(b, 480)[0]); at.push(told(e)[2]); }
  const turns = []; for (let i = 30; i < 380; ++i) if ((at[i] - at[i - 1]) * (at[i + 1] - at[i]) < 0) turns.push(i); assert(turns.length >= 1, 'it turned');
  for (const t of turns) { const low = Math.min(...v.slice(t - 6, t + 9)), whole = (Math.max(...v.slice(t - 25, t - 8)) + Math.max(...v.slice(t + 10, t + 26))) / 2; assert(whole - low > 4 && whole - low < 20, `at ${t * 10} ms: ${whole - low} dB`); }
});
test('a long note lives: its partials move, and its pitch stays', async () => {
  const b = (await start(cello({ VIBRATO: 0, SPEED: 20 }), { note: 50 })).render(3), f = 440 * 2 ** ((50 - 69) / 12), moves = [];
  for (const k of [1, 2, 3, 4, 5, 6]) { const l = []; for (let at = 0.6 * SR; at < 2.7 * SR; at += 4800) { let c = 0, s = 0; for (let i = 0; i < 4800; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / 4800), p = 2 * Math.PI * f * k * i / SR; c += b.L[at + i] * w * Math.cos(p); s += b.L[at + i] * w * Math.sin(p); } l.push(10 * Math.log10(c * c + s * s)); } moves.push(Math.max(...l) - Math.min(...l)); }
  assert(moves.reduce((a, v) => a + v) / 6 > 2.5, 'dB from least to most: ' + moves.map(v => v.toFixed(1))); near(note(b, 1), 50, 0.08);
});
test('high notes speak, and at their pitch', async () => { for (const n of [69, 74, 79, 84]) { const b = (await start(cello({ VIBRATO: 0 }), { note: n })).render(1.4), v = env(b, 240), top = Math.max(...v.slice(40)), soon = v.findIndex(x => x > top - 10) * 5; assert(soon < 90, `${n}: ${soon} ms`); near(note(b, 0.6), n, 0.1, 'note ' + n); } });
test('each tooth of the saw is heard as it goes by, as many as are drawn', async () => {
  const e = await start(cello({ BOW: 2, SPEED: 24, VIBRATO: 0 }), { note: 43 }); e.render(0.5); const from = told(e)[2], b = e.render(1), went = Math.abs(told(e)[2] - from) * 2; // (two to the centimetre)
  let y = 0, l = 0; const v = []; for (let i = 0; i < b.L.length; ++i) { y += (b.L[i] - y) * 0.3; l += (Math.abs(b.L[i] - y) - l) * 0.004; if (i % 48 === 47) v.push(l); } const mean = v.reduce((a, q) => a + q) / v.length;
  const at = hz => { let c = 0, s = 0; v.forEach((q, i) => { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / v.length); c += (q - mean) * w * Math.cos(2 * Math.PI * hz * i / 1000); s += (q - mean) * w * Math.sin(2 * Math.PI * hz * i / 1000); }); return Math.hypot(c, s); };
  let best = 0, most = 0; for (let hz = 5; hz < 45; hz += 0.5) if (at(hz) > most) { most = at(hz); best = hz; } assert(Math.abs(best - went) < 2.5 || Math.abs(best - 2 * went) < 4, `${went.toFixed(1)} teeth went by in a second, and ${best} are heard`);
});
test('a hand plucks a string by itself, and the bow has the one it is on', async () => {
  for (const n of [36, 43, 50, 57]) { const e = await start(cello(), { note: null }); e.render(0.2); assert.equal(e.call('tabletopHand', 0, 0, 0, 'PLUCK', n, 0.7, 0.8), true); near(note(e.render(1), 0.3), n, 0.1, 'open ' + n); assert(told(e)[4 + [36, 43, 50, 57].indexOf(n)] > 0.003, 'its picture has it'); }
});

// ---- what sounds near it: a loudspeaker 60 cm off plays half a second, and what is heard is what the cello goes on with
const rung = async (set, n, { lies, finger } = {}) => { const e = await answers('cello', set, { notes: [[1, n, 4]], lies }); e.render(0.1); if (finger) e.call('tabletopHand', 0, 0, 0, 'FINGER', finger, 0.5, 0.6); e.render(0.4); const t = told(e).slice(4, 8); e.render(0.2); return [db(rms(e.render(0.4))), t]; }, A = T.asked(T.dial(T.kind('cello'), 'PEGA'), -2);
test('an open string answers what sounds near it at its own note, and is seen to; a finger and the mute stop it', async () => {
  const [open, seen] = await rung({}, 57), [beside] = await rung({}, 58), [finger, still] = await rung({}, 57, { finger: 57 }), [mute] = await rung({ MUTE: 100 }, 57), [slack] = await rung({ PEGA: A }, 57), [low] = await rung({ PEGA: A }, 55);
  console.log(`  the A string goes on at ${open.toFixed(1)} dB; under a finger ${finger.toFixed(1)}, with the mute ${mute.toFixed(1)}, let down ${slack.toFixed(1)}`);
  assert(open > -55 && open > beside + 12, `${open} ${beside}`); assert(finger < open - 12 && mute < open - 25, `${finger} ${mute}`); assert(slack < open - 12 && low > open - 8, `let down two: ${slack}, and at its new note ${low}`); assert(seen[3] > 0.02 && seen[3] > 4 * still[3], `seen: ${seen} and ${still}`);
});
test('a plucked string that is plucked again does not click, and a pencil is on it too', async () => {
  const pull = (e, n) => e.call('tabletopHand', 0, 0, 0, 'PLUCK', n, 0.9, 0.9), edge = b => { let d = 0; for (let i = 1; i < b.L.length; ++i) d = Math.max(d, Math.abs(b.L[i] - b.L[i - 1])); return d; };
  const e = await start(cello(), { note: null }); e.render(0.2); pull(e, 36); const first = edge(e.render(0.02)); let most = 0; for (let i = 0; i < 8; ++i) { e.render(0.05 + 0.0037 * i); pull(e, 36); most = Math.max(most, edge(e.render(0.0027))); } assert(most < first * 1.6, `from one sample to the next ${most}, and at first ${first}`);
  const one = async lies => { const q = await start(cello({}, lies), { note: null }); q.render(0.2); pull(q, 43); return q.render(0.6); }, a = await one([]), b = await one([['pencil', 14, 40]]); let d = 0; for (let i = 0; i < a.L.length; ++i) d = Math.max(d, Math.abs(a.L[i] - b.L[i])); assert(d > 0.02, 'the pencil: ' + d);
});
