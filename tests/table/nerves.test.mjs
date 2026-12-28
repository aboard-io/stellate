// S88_ENGINE_DIR=build/mine node --test tests/table/nerves.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { table, start, peak, same, SR, T } from './harness.mjs';
import { with_, played, told } from './players.mjs';
import { room } from '../room/machine.mjs';

test('one Room command, absent from old rooms', async () => {
  const m = await room();
  m.fresh();
  assert((await m.did('room.add', { kind: 'snare' })).ok);
  assert.equal(m.table().nerves, undefined);
  for (const value of [70, 110, 0]) {
    assert((await m.did('room.nerves', { value })).ok);
    assert.equal(JSON.parse(T.spec(m.table(), m.M.song)).nerves || 0, Math.min(value, 100));
  }
});

const ball = (x, y, z) => [[8, 1, x, y, z, 0, 0, -240]];
test('the players start at 55, the clockwork alone', () => {
  const players = new Set([
    'automaton', 'robot', 'singer', 'baritone', 'choristers', 'giant', 'kettle',
    'bow', 'picks', 'fingers', 'foot', 'slide', 'sticks', 'mallets', 'snare',
    'marimba', 'cello', 'harp', 'guitar', 'kick', 'trombone', 'clarinet',
    'saxophone', 'clavinet', 'vibraphone',
    'trumpet', 'flugelhorn', 'cornett', 'horn', 'tuba', 'bagpipe-trumpet'
  ]);
  for (const p of T.START) {
    const passive = ['bass-wheel', 'water-and-glass'].includes(p.id);
    const plays = !passive && p.things.some(t => players.has(t.kind));
    assert.equal(p.nerves || 0, plays ? 55 : 0, p.id);
  }
});

test('the sticks rebound, miss a beat, come back hard and flam once', async () => {
  const s = table([['snare', 0, 0, { WEAR: 0 }]], [],
    { from: 'KEYS', chosen: 0, nerves: 96, flings: [[8, 1, -29.7, 1, 142, 170, 0, -240]] });
  const notes = Array.from({ length: 13 }, (_, i) => [2 * i, 38, .6, 60]);
  const e = await start(s, { notes });
  const hits = () => told(e, 0)[0] + told(e, 0)[10];
  e.render(1.33);
  assert(Math.abs(told(e, 0)[12]) > .2);
  const rim = hits();
  e.render(.65);
  assert.equal(hits(), rim);
  e.render(.06);
  assert.equal(hits(), rim + 1);
  assert(told(e, 0)[2] > .95);
  e.render(.23);
  assert.equal(hits(), rim + 2);
  e.render(.05);
  assert.equal(hits(), rim + 3);
  e.render(.38);
  assert.equal(hits(), rim + 4);
});

test('a blow pulls nearby arms round, in proportion to distance, then they settle', async () => {
  const s = table([['snare'], ['bow', 0, 65], ['bow', 0, 115], ['bow', 0, 240]], [],
    { from: 'KEYS', chosen: 0, nerves: 96, flings: ball(6, 1, 142), bars: 8 });
  const e = await start(s), look = i => told(e, i)[11];
  e.render(1);
  assert.equal(look(1), 0);
  e.render(.4);
  assert(look(1) < look(2) && look(2) < 0);
  assert.equal(look(3), 0);
  e.render(6);
  assert.equal(look(1), 0);
});

test('playing the drum does not startle the drummer', async () => {
  const beats = [[2, 38, 1, .8], [6, 38, 1, .9], [9, 38, 1, .7]];
  const go = nerves => played(with_('snare', [['sticks', {}, beats]], {}, { nerves }), 2);
  const a = await go(100);
  assert(peak(a) > .001);
  same(a, await go(0));
});

for (const [kind, n, x, y, z] of [
  ['automaton', 48, 4, 1, 258], ['cello', 43, 0, 0, 105], ['guitar', 48, 0, 0, 110],
  ['clarinet', 60, 0, 0, 154], ['trombone', 46, 0, 16, 210], ['marimba', 60, 5, 2, 154], ['snare', 38, 6, 1, 142],
]) test(kind + ' reacts to the same blow at the same sample in different blocks', async () => {
  const notes = [[0, n, 3.8], [4, n, 3.8], [8, n, 5.8], [14, n, 2], [16, n, 5]];
  async function play(nerves, blocks) {
    const s = table([[kind, 0, 0, { WEAR: 0 }]], [],
      { nerves, flings: ball(x, y, z), from: 'KEYS', chosen: 0 });
    return (await start(s, { notes })).render(3, blocks);
  }
  const a = await play(92, [128]);
  assert(Number.isFinite(peak(a)));
  same(a, await play(92, [16, 256, 17, 83, 123, 13, 241]));
  const b = await play(0, [128]);
  let diff = 0;
  for (let i = SR; i < SR * 1.6; i++) diff = Math.max(diff, Math.abs(a.L[i] - b.L[i]));
  assert(diff > .005, kind + ' carried on unperturbed');
});

test('a peg wheel misses teeth but catches up with its drive', async () => {
  const s = T.acts.add(table([['mainspring', 0, 0, { TICK: 0 }]], [], { bars: 8 }),
    { kind: 'pegwheel', x: 16, y: 0 });
  const pins = Array.from({ length: 16 }, (_, i) => [i, .9]);
  const e = await start(T.state({
    ...s, nerves: 96, flings: [[8, 1, 16, 0, 72, 30, 0, -430]],
    things: s.things.map(t => t.slot === 1 ? { ...t, pins } : t)
  }));
  e.render(1);
  assert.equal(told(e, 1)[3], 8);
  e.render(.3);
  assert(told(e, 1)[0] < 10.3);
  e.render(3.7);
  const [at, pace, , strokes] = told(e, 1);
  assert.equal(at, 40);
  assert.equal(pace, 8);
  assert(strokes < 40 && strokes > 34);
});

test('the softest stroke has a floor and a jump needs more travel', async () => {
  async function take(nerves) {
    const s = table([['robot', -184, 0], ['piano']], [], { from: 'KEYS', chosen: 0,
      mics: [[-148, -28, 97], [-148, 28, 97]], nerves });
    const soft = await start(s, { notes: [[0, 60, 1, 8]] });
    const one = T.acts.wear(s, { slot: 0, what: 'arm', which: 1, how: 1 });
    const e = await start(one, { notes: [[0, 21, .1], [1, 108, 4]] });
    e.render(.13);
    let ms = 130;
    while (ms < 720 && !(T.more(e.status().tabletop, 1)[87] & 64)) {
      e.render(.002);
      ms += 2;
    }
    return { level: peak(soft.render(.24)), ms };
  }
  const old = await take(0), now = await take(55);
  assert(now.level > 1.1 * old.level);
  assert(now.ms > old.ms + 30 && now.ms < 650);
});

test('a hand striking a case startles the next player', async () => {
  const e = await start(table([['guitar'], ['bow', 0, 80]], [], { nerves: 100 }));
  e.render(.25);
  assert(e.call('tabletopHand', 0, 0, 0, 'HIT', 0, .2, 1));
  e.render(.15);
  assert(told(e, 1)[11] < -.1);
});
