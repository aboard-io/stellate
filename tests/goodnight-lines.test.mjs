import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.window = globalThis;
await import('../ui/goodnight-lines.js');
const { pairs, evening } = window.S88GoodnightLines;
const night = { clock: 0, laps: 0, nell: {}, bert: {}, heard: 0 };
const tricks = ['NEARER', 'AWAY', 'STEPS', 'AFTERYOU', 'WINDING', 'POLISH', 'MOTH', 'BASKET'];

test('every pair fits two short lines and has a cue and a pause', () => {
  assert.ok(pairs.length >= 40);
  for (const id of tricks) assert.ok(pairs.some(p => p.state === id));
  assert.equal(new Set(pairs.map(p => p.nell + p.bert)).size, pairs.length);
  for (const p of pairs) {
    assert.ok(p.minute >= 0 && p.minute < 540 && p.wait >= 4);
    assert.ok([...tricks, 'KNOCK', 'REPLY', 'QUIET', 'STONE'].includes(p.state) || /^DRESS[1-6]$/.test(p.state));
    for (const words of [p.nell, p.bert]) {
      assert.ok(words.length && words.length <= 26, words);
      assert.doesNotMatch(words, /[!\n]/);
    }
  }
});

test('nothing to read first, a pause after the knock, then Bert', () => {
  const e = evening();
  assert.deepEqual(e.read(night, 0), []);
  e.knock();
  assert.deepEqual(e.read(night, 1), []);
  assert.deepEqual(e.read(night, 2), ['Goodnight, Bert.']);
  e.knock();
  assert.deepEqual(e.read(night, 6), ['Goodnight, Bert.']);
  assert.deepEqual(e.read(night, 6.4), ['Goodnight, Bert.', 'I saw you, Nell.']);
  assert.deepEqual(e.read(night, 12), []);
  assert.deepEqual(e.read({ ...night, heard: 1, laps: 1, clock: 1 }, 13), []);
});

test('one evening can use up a cue, even if the tape goes back', () => {
  const e = evening(), seen = new Set();
  for (let i = 0; i < 10; i++) {
    const n = { ...night, clock: 100 - i, bert: { do: 'NEARER', since: 16 * i } };
    const t = 60 * i;
    e.read(n, t);
    const lines = e.read(night, t + 8);
    if (!lines.length) continue;
    assert.equal(lines.length, 2);
    assert.ok(!seen.has(lines[0]));
    seen.add(lines[0]);
  }
  assert.equal(seen.size, pairs.filter(p => p.state === 'NEARER').length);
});

test('the kitchen clock, a real reply, and a sleeping Nell', () => {
  const e = evening();
  e.read(night, 0);
  assert.deepEqual(e.read({ ...night, clock: 500, laps: 500 }, 1), []);
  const n = { ...night, clock: 501, laps: 501, heard: 0.1 };
  e.read(n, 2);
  assert.deepEqual(e.read(n, 3), ['Your lunch is wrapped.']);
  assert.deepEqual(e.read({ ...n, asleep: 1 }, 9), []);
});

test('the answers build in order and end at five', () => {
  const e = evening(), story = [];
  for (let laps = 0; laps <= 108; laps++) {
    const n = { ...night, clock: laps * 5, laps, heard: 0.1 };
    for (let i = 0; i < 9; i++) {
      const lines = e.read(n, laps * 9 + i);
      if (laps === 108) assert.deepEqual(lines, []);
      if (lines.length === 2 && story.at(-1) !== lines[0]) story.push(lines[0]);
    }
  }
  assert.deepEqual(story, pairs.filter(p => p.state === 'REPLY').map(p => p.nell));
});

test('a late start cannot remember yesterday, a blank tape has nothing to say', () => {
  const e = evening();
  for (let laps = 0; laps <= 48; laps++) {
    assert.deepEqual(e.read({ ...night, laps, clock: 5 * laps }, 10 * laps), []);
  }
  const n = { ...night, laps: 48, clock: 240, heard: 0.4 };
  assert.deepEqual(e.read(n, 481), []);
  assert.deepEqual(e.read(n, 489), []);
  const quiet = { ...night, laps: 60, clock: 300 };
  e.read(quiet, 600);
  assert.deepEqual(e.read(quiet, 607), ["What if nobody answers?", "Then it'll be my turn."]);
});

test('clothes wait through a conversation and its pause, including the hat', () => {
  const e = evening();
  let n = { ...night, dress: 0 };
  e.knock();
  e.read(n, 0);
  n = { ...n, dress: 1 };
  assert.deepEqual(e.read(n, 6), ['Goodnight, Bert.', 'I saw you, Nell.']);
  assert.deepEqual(e.read(n, 14), []);
  e.read(n, 30);
  assert.deepEqual(e.read(n, 36), ['Expecting company?', 'I heard several of you.']);
  for (let dress = 2; dress < 6; dress++) {
    n = { ...n, dress, clock: 80 * dress };
    e.read(n, 60 * dress);
    assert.equal(e.read(n, 60 * dress + 8).length, 2);
  }
  n = { ...n, dress: 6, clock: 475 };
  e.read(n, 310);
  assert.deepEqual(e.read(n, 350), []);
  n = { ...n, clock: 480 };
  e.read(n, 360);
  assert.deepEqual(e.read(n, 368), ["You won't need a hat.", "I'd like to raise it."]);
  assert.ok(e.hat(368) > 0 && e.hat(368) < 1);
  assert.deepEqual(e.read(n, 410), []);
});
