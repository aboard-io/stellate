// The piano's action: keys, dampers and pedals, and what touches its strings without a key (src/stellate88/PreparedStrings.h, THE ACTION;
// docs/table/ROUND-3-piano.md).
//   node tests/table/piano-action.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, table, change, rms, db, T, SR, peak } from './harness.mjs';
import { drawn } from './drawn.mjs';

const piano = (set = {}, lies = []) => { const s = table([['piano', 0, 0, set], ['out', 0, 120]], [[0, 0, 1, 0]], { from: 'KEYS', chosen: 0 }); return T.state({ ...s, things: s.things.map(t => (t.kind === 'piano' ? { ...t, lies } : t)) }); };
const go = async (set, lies) => { const e = await start(piano(set, lies), { note: null }); e.render(0.1); return e; };
const level = (b, from, to) => db(rms(b, Math.round(from * SR), Math.round(to * SR))), hz = n => 440 * 2 ** ((n - 69) / 12);
const much = (b, f, from, secs) => { let re = 0, im = 0; const n = Math.round(secs * SR), at = Math.round(from * SR); for (let i = 0; i < n; ++i) { const w = 1 - Math.cos(2 * Math.PI * i / n), a = 2 * Math.PI * f * i / SR; re += w * b.L[at + i] * Math.cos(a); im += w * b.L[at + i] * Math.sin(a); } return db(Math.hypot(re, im) / n * 2); };
/** how long until it is so many dB under what it was at `from`, seconds */
const falls = (b, from, by) => { const was = level(b, from, from + 0.04); for (let t = from + 0.02; t < b.L.length / SR - 0.04; t += 0.01) if (level(b, t, t + 0.04) < was - by) return t - from; return 99; };
const pluck = (e, key, how = 0.6) => e.call('tabletopHand', 0, 0, 0, 'PLUCK', key, 0.3, how), on = (e, key, v = 90) => e.call('noteOn', 0, key, v), off = (e, key) => e.call('noteOff', 0, key);
const KEYS = 88, ACTION = 1 + KEYS + 12 + 3 + 11 + 2 * KEYS;
/** a key as its picture has it: how far down, how high its damper stands (0..1), whether it says it is down, and up */
const seen = (e, key) => { const m = e.status().tabletop.more, a = m[ACTION + key - 21]; return { depth: (a & 15) / 15, lift: (a >> 4) / 15, down: !!(m[1 + key - 21] & 64), up: !!(m[1 + key - 21] & 128) }; };

test('plucked under its damper a string says its note and stops, in the bass later; the top ones have none', async () => {
  const time = {};
  for (const key of [28, 60, 84]) {
    const e = await go(); pluck(e, key); const b = e.render(2); time[key] = falls(b, 0.02, 20);
    assert(level(b, 0.01, 0.1) > -65, `${key} is heard: ${level(b, 0.01, 0.1)}`); assert(much(b, hz(key), 0.01, 0.2) > much(b, hz(key) * 1.4, 0.01, 0.2) + 6, `${key} has its pitch`);
    assert(time[key] < 0.4, `${key}: ${time[key]} s to -20 dB`); assert(level(b, 1.5, 2) < level(b, 0.01, 0.1) - 60, 'and it is still');
  }
  assert(time[28] > time[84] * 1.4, `${time[28]} s in the bass, ${time[84]} high up`);
  const e = await go(); pluck(e, 90); assert(falls(e.render(2), 0.02, 20) > 0.45, 'the first key without a damper');
});
test('it rings under a pedal, under the middle pedal, and under a key put down without a sound', async () => {
  const p = await go({ PEDAL: 100 }); pluck(p, 45); assert(level(p.render(3), 2, 3) > -75, 'pedal');
  const q = await go(); on(q, 45, 0); const still = q.render(0.5); assert(peak(still) < 1e-4, `no hammer: ${peak(still)}`); assert(seen(q, 45).depth === 1 && seen(q, 45).up); pluck(q, 45); assert(level(q.render(3), 2, 3) > -75, 'silent key');
  change(q, piano({ SOSTENUTO: 100 })); q.render(0.2); off(q, 45); q.render(2); assert(seen(q, 45).depth === 0 && seen(q, 45).up); pluck(q, 45); assert(level(q.render(3), 2, 3) > -75, 'its rod holds it');
  const w = await go({}, []); change(w, T.state({ ...piano(), things: piano().things.map(t => (t.kind === 'piano' ? { ...t, worn: [['damper', 45, 1]] } : t)) })); w.render(0.3); if (seen(w, 45).up) { pluck(w, 45); assert(level(w.render(3), 2, 3) > -75, 'its damper is gone'); } else assert.fail('its damper is gone');
});
test('a key put down slowly: the damper leaves the string half way, and not before', async () => {
  const e = await go(); on(e, 60, 0); let half = null, was = 0;
  for (let i = 0; i < 40; ++i) { e.render(0.01); const s = seen(e, 60); assert(s.depth >= was, 'it only goes down'); was = s.depth; if (half === null && s.lift > 0) half = s.depth; }
  assert(half > 0.4 && half < 0.65, `it stirs at ${half} of the way`); assert.equal(was, 1);
  off(e, 60); e.render(0.5); assert.deepEqual(seen(e, 60), { depth: 0, lift: 0, down: false, up: false });
});
test('hold a C without a sound and strike the next one short: the open string answers with what they share', async () => {
  const after = async held => { const e = await go(); if (held) on(e, 36, 0); e.render(0.5); on(e, 48, 100); e.render(0.3); off(e, 48); return e.render(2); };
  const a = await after(true), b = await after(false); assert(much(a, hz(48), 0.8, 1) > much(b, hz(48), 0.8, 1) + 30, 'the octave rings on in it'); assert(much(a, hz(48), 0.8, 1) > much(a, hz(36), 0.8, 1) + 20, 'and its own note does not');
});
test('the middle pedal takes only the dampers that are up as it goes down', async () => {
  const e = await go(); on(e, 48); on(e, 60, 0); e.render(0.05); assert(seen(e, 60).lift === 0, 'not yet half way down'); change(e, piano({ SOSTENUTO: 100 })); e.render(0.5); off(e, 48); off(e, 60); e.render(0.5);
  assert(seen(e, 48).up, 'the one that was up'); assert(!seen(e, 60).up, 'and not the one that was on its way');
});
test('half a pedal holds a string half, and the bass sooner than the middle', async () => {
  const left = async (key, PEDAL) => { const e = await go({ PEDAL }); on(e, key, 90); e.render(0.5); off(e, key); return level(e.render(1.5), 0.8, 1.2); };
  const [none, some, most, all] = [await left(48, 0), await left(48, 40), await left(48, 50), await left(48, 100)]; assert(some > none + 10 && most > some + 6 && all > most + 3, `${[none, some, most, all].map(x => x.toFixed(0))}`);
  assert(await left(28, 100) - await left(28, 40) < all - some - 5, 'a heavy string gets through');
});
test('the pedal let go under a chord: the bass takes longer', async () => {
  const time = async key => { const e = await go({ PEDAL: 100 }); on(e, key, 100); e.render(0.5); off(e, key); e.render(0.3); change(e, piano()); return falls(e.render(2), 0.02, 25); };
  const low = await time(26), high = await time(67); assert(low > high * 1.5 && low < 1.2, `${low} s, and ${high}`);
});
test('a pedal that comes after the note keeps it; a key let go under the pedal changes nothing in the string', async () => {
  const e = await go(); on(e, 55); e.render(0.5); change(e, piano({ PEDAL: 100 })); e.render(0.3); off(e, 55); assert(level(e.render(1.5), 1, 1.5) > -55);
  const tail = async let_go => { const e = await go({ PEDAL: 100 }); on(e, 55); e.render(0.5); if (let_go) off(e, 55); return level(e.render(1.5), 0.6, 1.5); }; assert(Math.abs(await tail(true) - await tail(false)) < 0.2);
});
test('the pedal has a sound of its own, thirty decibels under a note, and coming up a softer one', async () => {
  const e = await go(); on(e, 60, 80); const note = level(e.render(1), 0, 1); off(e, 60); e.render(2); const hush = level(e.render(0.3), 0, 0.3);
  change(e, piano({ PEDAL: 100 })); const down = level(e.render(0.4), 0, 0.3) - note; e.render(4); change(e, piano()); const up = level(e.render(0.4), 0, 0.3) - note;
  assert(hush < note - 60); assert(down > -35 && down < -25, `down ${down} dB`); assert(up > -46 && up < -34 && up < down - 5, `up ${up} dB`);
});
test('a damper that comes down on a chain lies on that and not on its string; farther along it is out of its way', async () => {
  const left = async lies => { const e = await go({}, lies); on(e, 72, 100); e.render(0.3); off(e, 72); const b = e.render(1); return { b: level(b, 0.15, 0.3), lift: seen(e, 72).lift }; };
  const under = await left([['chain', 72, 31]]), clear = await left([['chain', 72, 60]]); assert(under.lift > 0.3 && clear.lift === 0, `${under.lift}, ${clear.lift}`); assert(under.b > clear.b + 6, `${under.b} dB, ${clear.b} clear of it`);
});
test('the soft pedal: softer and rounder, and the string left out sounds with the others', async () => {
  const at = async SOFT => { const e = await go({ SOFT }); on(e, 60, 90); const b = e.render(1); let high = 0, all = 0; for (let n = 1; n < 14; ++n) { const v = 10 ** (much(b, hz(60) * n * Math.sqrt(1 + 4e-4 * n * n), 0, 0.3) / 10); all += v; if (n > 4) high += v; } return { level: level(b, 0, 1), high: db(Math.sqrt(high / all)) }; };
  const up = await at(0), down = await at(100); assert(down.level < up.level - 0.5 && down.level > up.level - 5, `${down.level - up.level} dB`); assert(down.high < up.high - 0.5, `${down.high} and ${up.high}`);
});
test('struck again before the key is all the way up, it sounds again and was never stopped', async () => {
  const e = await go(); on(e, 36, 60); e.render(0.4); off(e, 36); const gap = e.render(0.02); assert(level(gap, 0, 0.02) > -50); assert(seen(e, 36).depth > 0.5 && seen(e, 36).lift > 0); on(e, 36, 100); assert(level(e.render(0.5), 0, 0.5) > -45);
});
test('keys, dampers and pedals are drawn where the engine has them', async () => {
  const e = await go(), low = (l, name, i) => Math.min(...l.filter(p => p.name === name)[i].points.map(p => p[1])), all = () => drawn('piano', { more: e.status().tabletop.more.slice(1), px: 30 });
  const a = all(); on(e, 59, 0); e.render(0.08); const b = all(), at = 59 - 21; assert.equal(low(b, 'damper', at), low(a, 'damper', at), 'the key has begun, and its damper has not'); const key = l => Math.min(...l.filter(p => p.name === 'w' + 59 % 12)[3].points.map(p => p[1])); assert(key(b) < key(a) - 0.05, `${key(a)} ${key(b)}`);
  e.render(0.3); const c = all(); assert(low(c, 'damper', at) > low(a, 'damper', at) + 0.6, 'then it is up'); assert.equal(low(c, 'damper', at + 1), low(a, 'damper', at + 1)); assert(key(c) < key(b) - 0.2);
  change(e, piano({ PEDAL: 100 })); e.render(0.02); const d = all(); e.render(0.1); const f = all(); assert(low(d, 'pedal', 2) < low(c, 'pedal', 2) && low(f, 'pedal', 2) < low(d, 'pedal', 2), 'the pedal is on its way, and then down'); assert(low(f, 'damper', 10) > low(a, 'damper', 10) + 0.6);
});

test('MIDI key-up at half pedal, then CC121 drains both pedals without lifting another finger', async () => {
  const tail = async pedal => {
    const e = await go();
    e.midi(176, 64, pedal); e.render(0.3);
    e.midi(144, 60, 85); e.render(0.4); e.midi(128, 60, 100);
    const b = e.render(1);
    assert.equal(seen(e, 60).depth, 0);
    if (pedal >= 64) assert(e.status().heldNotes[0].includes(60));
    e.midi(144, 67, 80); e.render(0.1); e.midi(176, 66, 127); e.render(0.1);
    e.midi(144, 69, 70); e.midi(128, 67, 30); e.render(0.1);
    e.midi(176, 121, 0); e.render(0.2);
    assert.deepEqual(e.status().heldNotes[0], [69]);
    assert(!seen(e, 60).up && !seen(e, 67).up && seen(e, 69).down);
    return level(b, 0.8, 1);
  };
  const a = await tail(63), b = await tail(64), c = await tail(127);
  assert(Math.abs(b - a) < 1 && c > b + 3, [a, b, c].join(', '));
});

test('MIDI sostenuto catches only the keys already lifting their dampers', async () => {
  for (const sustain of [64, 127]) {
    const e = await go();
    e.midi(176, 64, sustain); e.midi(144, 48, 90); e.render(0.2);
    e.midi(176, 66, 127); e.render(0.1);
    e.midi(128, 48, 64); e.midi(144, 60, 85); e.render(0.2);
    e.midi(128, 60, 64); e.midi(176, 64, 0); e.render(0.3);
    assert(!seen(e, 48).down && seen(e, 48).up);
    assert(!seen(e, 60).down && !seen(e, 60).up && !seen(e, 65).up);
    e.midi(176, 66, 0); e.render(0.3); assert(!seen(e, 48).up);
  }
});

test('a silent screen press is explicit, MIDI velocity 5 makes a note', async () => {
  const e = await go();
  e.call('liveNoteOn', 0, 60, 0); assert(peak(e.render(0.4)) < 1e-5 && seen(e, 60).up);
  e.call('liveNoteOff', 0, 60); e.render(0.5); assert(!seen(e, 60).up);
  e.midi(144, 60, 5); assert(level(e.render(0.15), 0.01, 0.14) > -80);
});

test('release noise follows the returning finger through MIDI and the room', async () => {
  const { band, play } = await import('./room.test.mjs');
  for (const room of [false, true]) {
    const take = async speed => {
      const e = room ? await play(band(piano({ PEDAL: 100 }), [{ slot: 0 }])) : await go({ PEDAL: 100 });
      e.render(0.1);
      if (room) e.call('liveNoteOn', 1, 60, 115); else e.midi(144, 60, 115);
      e.render(0.7);
      if (room) e.call('liveNoteOff', 1, 60, speed); else e.midi(128, 60, speed);
      return e.render(0.14);
    };
    const base = await take(0);
    const knock = async speed => {
      const y = await take(speed);
      for (const c of ['L', 'R']) y[c] = y[c].map((x, i) => x - base[c][i]);
      return db(rms(y));
    };
    const slow = await knock(12), quick = await knock(110);
    assert(quick > -110 && quick > slow + 16, [quick, slow].join(', '));
  }
});
