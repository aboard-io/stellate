// Sixty-four things on one table: every one is heard, hears and sleeps by itself, whatever its number; one more is refused with a reason
//   S88_ENGINE_DIR=build/mine node tests/table/many.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, Hosts, M, engine, init, peak } from '../hosts-kit.mjs';
const T = window.S88Tabletop, state = () => M.song.tracks.find(x => x.host?.id === 'tabletop').host.state;
test('the table takes 64 and says why it does not take one more', async () => {
  await init(2); await C.exec('stand.put', { t: 0, kind: 'marimba', x: 0, y: 0 });
  for (let i = 1; i < 64; ++i) await C.exec('tabletop.add', { kind: 'snare', x: 60 * (state().things.length % 8), y: 60 * (state().things.length >> 3) });
  assert.equal(new Set(state().things.map(t => t.slot)).size, 64); assert.equal(Math.max(...state().things.map(t => t.slot)), 63); assert.equal(C.when('tabletop.add', { kind: 'snare' }), false); assert.match(String(C.whyNot('tabletop.add', { kind: 'snare' })), /64/);
});
test('a song with too many is refused, with the reason, and not cut', async () => {
  await init(2); await C.exec('stand.put', { t: 0, kind: 'marimba', x: 0, y: 0 }); const errors = n => { const s = structuredClone(M.song), h = s.tracks.find(x => x.host?.id === 'tabletop').host; h.state.things = Array.from({ length: n }, (_, slot) => ({ slot, kind: 'snare', x: slot * 50, y: 0, set: {} })); return window.S88Schema.validate(s).filter(e => /things/.test(e)); };
  assert.deepEqual(errors(64), []); assert.match(errors(65).join(), /65 things, and a table holds 64/);
});
test('a thing in a slot past the 32nd is heard, sleeps and wakes', async () => {
  for (const slot of [5, 37, 63]) { await init(2); await C.exec('stand.put', { t: 0, kind: 'marimba', x: 0, y: 0 }); const s = structuredClone(state()), i = M.song.tracks.findIndex(x => x.host?.id === 'tabletop'), song = structuredClone(M.song); s.things[0].slot = slot; s.chosen = -1; song.tracks[i].host.state = s; song.tracks[0].host.state.slot = slot;
    const e = await engine(Hosts.expand(song)); e.play(.2); e.call('noteOn', 0, 60, 110); assert(peak(e.play(.4)) > .02, slot + ' sounds'); e.play(8); e.call('noteOn', 0, 64, 110); assert(peak(e.play(.4)) > .02, slot + ' wakes'); }
});
