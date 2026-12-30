// Sixty-four things on one table: every one is heard, hears and sleeps by itself, whatever its number; one more is refused with a reason
//   S88_ENGINE_DIR=build/mine node tests/table/many.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { A, C, Hosts, M, engine, init, peak } from '../hosts-kit.mjs';
import { click, db, near, note, rms } from './harness.mjs';
const state = () => A.tabletop();
test('a new player needs a track even while the table has space', async () => {
  await init(2);
  assert(await C.exec('stand.put', { t: 0, kind: 'marimba' }));
  const snare = { kind: 'snare' };
  for (let i = M.song.tracks.length; i < A.maxTracks(); ++i)
    assert(await C.exec('room.add', { ...snare, x: 60 * (i % 8), y: 60 * (i >> 3) }));
  assert.equal(M.song.tracks.length, A.maxTracks());
  assert.equal(state().things.length, A.maxTracks() - 2);
  assert.equal(C.when('room.add', snare), false);
  assert.match(C.whyNot('room.add', snare), /tracks/i);
  assert.equal(await C.exec('room.add', snare), false);
  assert.match(window.S88Host.said.at(-1), /tracks/i);
  assert(await C.exec('room.add', { kind: 'baffle' }));
});

test('64 things fit, the last players sound and wake, and the 65th is refused', async () => {
  await init(2);
  const players = [5, 37, 63];
  assert(await C.exec('stand.put', { t: 0, kind: 'marimba' }));
  for (let slot = 1; slot < 64; ++slot) {
    const kind = players.includes(slot) ? 'marimba' : 'baffle';
    const args = { kind, x: 120 * (slot % 8) - 420, y: 120 * (slot >> 3) - 420 };
    assert(await C.exec('room.add', args), 'slot ' + slot);
    assert.equal(state().things.at(-1).slot, slot);
  }
  assert.equal(new Set(state().things.map((/** @type {{ slot: number }} */ t) => t.slot)).size, 64);
  const extra = { kind: 'snare' };
  assert.equal(C.when('room.add', extra), false);
  assert.match(C.whyNot('room.add', extra), /64/);
  assert.equal(await C.exec('room.add', extra), false);
  assert.match(window.S88Host.said.at(-1), /64/);
  const song = Hosts.expand(M.song), e = await engine(song);
  e.play(.2);
  // Marimba reports four hand counters. In particular, 37 must not
  // share the bit or the strikes of slot 5.
  const hits = players.map(() => 0);
  for (const slot of players) {
    const track = song.tracks.findIndex((/** @type {{ stands?: number }} */ t) => t.stands === slot);
    assert(track >= 0);
    for (const key of [60, 64]) {
      e.call('noteOn', track, key, 110);
      const out = e.play(.4);
      const p = peak(out);
      assert(p > .4 && p < 1.5, slot + ' peak on ' + key + ': ' + p);
      assert(db(rms({ L: out, R: out })) > -18, slot + ' level on ' + key);
      near(note({ L: out }, .035, 3648), key, .25, slot + ' pitch on ' + key);
      assert(click(out) < 0.2, slot + ' click on ' + key);
      ++hits[players.indexOf(slot)];
      const { things } = e.status().tabletop;
      assert.deepEqual(players.map(i => things[i].slice(7, 11).reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0)), hits);
      e.call('noteOff', track, key);
      e.play(8);
      assert.equal(peak(e.play(.2)), 0, slot + ' rests');
    }
  }
});

test('a song with too many is refused, with the reason, and not cut', async () => {
  await init(2); await C.exec('stand.put', { t: 0, kind: 'marimba', x: 0, y: 0 }); const errors = n => { const s = structuredClone(M.song), h = s.tracks.find(x => x.host?.id === 'tabletop').host; h.state.things = Array.from({ length: n }, (_, slot) => ({ slot, kind: 'snare', x: slot * 50, y: 0, set: {} })); return window.S88Schema.validate(s).filter(e => /things/.test(e)); };
  assert.deepEqual(errors(64), []); assert.match(errors(65).join(), /65 things, and a table holds 64/);
});
