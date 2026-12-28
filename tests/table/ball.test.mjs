// The trapped ball (ui/table/things/ball, src/stellate88/table/Ball.h).
//   node tests/table/ball.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { standard, start, table, usual, T, SR, rms, db, engine } from './harness.mjs';

standard('ball', { note: null, edge: { all: 12, BAT: 50 } }); // (what the edge meets there are strokes: a bat brought down to the drum in a moment, and the rough noise of wood on it)

/** what it would strike, printed: [[at in sixteenths, note, how hard]] */
const strokes = async (set, from = 0, to = 32, note = -1, bpm = 120) => { const e = await engine(), l = e.call('tabletopHits', T.spec(usual('ball', set)), 1, from, to, bpm, note), out = []; for (let i = 0; i < l.length; i += 3) out.push(l.slice(i, i + 3)); return out; };

test('it lands on the beat, and beats split as the bat comes down', async () => {
  const count = []; for (const BAT of [85, 70, 60]) {
    const l = (await strokes({ BAT })).filter(q => q[0] > 4); count.push(l.length); assert(l.length > 5, `at ${BAT} it strikes ${l.length} times`);
    const off = l.map(([p]) => Math.min(...[4, 3].map(k => Math.abs(p * k - Math.round(p * k)) / k))); const worst = Math.max(...off); assert(worst < 0.02, `at ${BAT} the worst is ${worst} of a sixteenth off`);
  }
  assert(count[0] < count[1] && count[1] <= count[2], count.join());
});
test('left to itself it lands where the height puts it', async () => {
  const l = (await strokes({ BAT: 71, EASY: 0 })).filter(q => q[0] > 4), off = l.map(([p]) => Math.abs(p * 4 - Math.round(p * 4)) / 4); assert(Math.max(...off) > 0.04);
});
test('with no push it runs down: every round shorter than the last, and then nothing', async () => {
  const l = await strokes({ BAT: 100, PUSH: 100, EASY: 0 }); assert(l.length > 8);
  const e = await start(usual('ball', { BAT: 100, PUSH: 60, EASY: 0, RING: 10 }), { note: null }); e.render(2); e.call('stop'); const a = e.render(1); e.render(6); const b = e.render(1); assert(rms(a) > 1e-3, 'it goes on for a while ' + rms(a)); assert(rms(b) < 1e-5, 'and lies still: ' + rms(b));
});
test('a key is a height: the strokes are the note, to a few cents, and in tune over three octaves', async () => {
  // (how like itself it is a swing later, and how unlike half a swing later)
  const like = (x, lag) => { const n = Math.floor(lag), f = lag - n; let xy = 0, xx = 0, yy = 0; for (let i = 0; i < 16000; ++i) { const y = x[i + n] * (1 - f) + x[i + n + 1] * f; xy += x[i] * y; xx += x[i] * x[i]; yy += y * y; } return xy / Math.sqrt(xx * yy); };
  for (const n of [40, 52, 64, 76]) { const e = await start(usual('ball', { SKIN: 0 }), { note: n }); e.render(0.5); const { L } = e.render(1), per = SR / (440 * 2 ** ((n - 69) / 12)); let best = 0, at = 0; for (let k = -40; k <= 40; ++k) { const v = like(L, 8 * per * (1 + k / 1000)); if (v > best) { best = v; at = k; } } assert(best > 0.95 && Math.abs(at) <= 2, `note ${n}: ${best.toFixed(3)} like itself, ${at} thousandths off`); assert(like(L, per / 2) < 0.9); }
});
test('it is about as loud as a fellow instrument, at every material', async () => {
  for (const SKIN of [0, 33.333, 66.667, 100]) { const e = await start(usual('ball', { SKIN }), { note: null }); e.render(1); const v = db(rms(e.render(3))); assert(v > -32 && v < -9, `${SKIN}: ${v} dB`); }
});
test('a strong wind takes it from under a high bat, it rolls, and a note fetches it back', async () => {
  const s = table([['ball', 0, 0, { BAT: 100, PUSH: 70 }], ['out', 30, 40], ['fan', -45, 0, { SPEED: 100, WEIGHT: 0 }]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0, bars: 16 });
  const e = await start(s, { note: null, bars: 16 }); e.render(5); let t = e.status().tabletop; assert.equal(t.loose.length, 1, 'it is loose'); assert(t.loose[0][1] > 15, 'and went with the wind to ' + t.loose[0][1]); assert(t.things[0][6] < 0);
  e.call('liveNoteOn', 0, 60, 100); e.render(0.3); t = e.status().tabletop; assert.equal(t.loose.length, 0); assert(t.things[0][6] >= 0);
  const low = await start(T.state({ ...s, things: s.things.map(x => (x.kind === 'ball' ? { ...x, set: { BAT: 40 } } : x)) }), { note: null }); low.render(4); assert.equal(low.status().tabletop.loose.length, 0, 'a low bat holds it');
});
test('while it is slow it is a body, and while it is a note it is not; and each stroke is heard', async () => {
  const e = await start(usual('ball', { BAT: 85, RING: 0, SKIN: 66.667 }), { note: null }), has = () => e.status().tabletop.bodies.filter(q => q[1] === 0 || q[1] === 1).length; e.render(1); assert.equal(has(), 1);
  const d = e.render(2), on = []; for (let i = 0; i < d.L.length; i += 240) { let m = 0; for (let k = i; k < i + 240; ++k) m = Math.max(m, Math.abs(d.L[k])); on.push(m); } const top = Math.max(...on), blows = on.filter((v, i) => v > top * 0.3 && !(on[i - 1] > top * 0.3)).length;
  assert(top > 0.02 && blows >= 4 && blows < 30, `${blows} blows, ${top} loud`);
  e.call('liveNoteOn', 0, 60, 100); e.render(0.5); assert.equal(has(), 0); e.call('liveNoteOff', 0, 60); e.render(1.5); assert.equal(has(), 1, 'and back again');
});
