// The instruments that came together (docs/CLONES.md, docs/COMPLEX-VOICES.md, docs/SEXTANT.md), each as a player meets it (docs/RACKS.md,
// A rack as an instrument): from the shelf onto a track of its own, its main knobs named on its card, its presets one after
// another and back, and heard.
import assert from 'node:assert/strict';
import test from 'node:test';
import { C, M, init, engine, Hosts, rms, clone } from './hosts-kit.mjs';
const P = window.S88RackPresets; await P.ready();
// how many presets, and how many knobs of its card have a name (all that a lane may move, of the Sextant)
const RACKS = { snapper: 12, basement: 12, cricket: 12, tandem: 12, taproot: 12, triphammer: 12, telltale: 12, chandelier: 16, promenade: 16, turnstile: 16, vespers: 16, fever: 16, bellwether: 16, roundelay: 16, brigade: 16, spindrift: 16, sextant: 32 };
const MACHINES = { mayfly: 12, sideboard: 12, jacquard: 12, glass: 12, cascade: 12, crate: 18 };
const last = () => M.song.tracks.length - 1, name = () => P.of(M.song, last()).name, step = by => C.exec('instrument.step', { by, t: last() });
const graph = () => M.song.micro[Hosts.at(M.song, last()).design].graph;
const loud = async keys => { const e = await engine(Hosts.expand(M.song)); for (const k of keys) e.call('noteOn', last(), k, 100); return rms(e.play(0.6)); };
/** on a track of its own, two presets forward and one back, and round the end: what each was called */
const walk = async (id, first, count) => {
  await init(2); const n = M.song.tracks.length; assert.notEqual(await C.exec('instrument.add', { id: first }), false, id); assert.equal(M.song.tracks.length, n + 1); const l = P.list(id).map(x => x.name); assert.equal(l.length, count, id + ' presets'); assert.equal(new Set(l).size, count);
  assert.equal(name(), l[0]); for (const [by, want] of [[1, 1], [1, 2], [-1, 1], [-1, 0], [-1, count - 1], [1, 0]]) { assert.notEqual(await step(by), false, id); assert.equal(name(), l[want], id + ' by ' + by); }
};
for (const [id, count] of Object.entries(RACKS)) test(id + ' goes on a track, with its knobs named, its presets in order, and a sound', async () => {
  await walk(id, 'rack:' + id, count); const f = graph().instrument, want = id === 'sextant' ? 6 : 8; assert(f, id + ' says which knobs come first'); assert.equal(f.slots.length, want); assert.equal(new Set(f.slots.map(s => s.name)).size, want);
  for (const s of f.slots) { assert(graph().moves.some(m => m.slot === s.slot), s.name); assert(s.start >= 0 && s.start <= 100, s.name + ' ' + s.start); }
  assert((await loud([48, 55])) > 0.003, id + ' is heard'); const was = clone(graph()); await step(1); assert.notDeepEqual(clone(graph()), was, 'another sound'); assert.equal(graph().instrument.slots.length, want, 'and the same knobs');
});
for (const [id, count] of Object.entries(MACHINES)) test(id + ' goes on a track, with its kits in order, and a sound', async () => {
  const first = P.list(id)[0]; await walk(id, first.id, count); assert.equal(window.S88DrumMachines.of(M.song.tracks[last()])?.id, id); assert((await loud([36])) > 0.003, id + ' is heard');
});
test('each of the Sextant\'s sounds is a preset, and is heard', async () => {
  const l = P.list('sextant'), X = window.S88Sextant, all = []; assert.equal(l.length, X.PRESETS.length); await init(2); await C.exec('instrument.add', { id: 'rack:sextant' });
  for (const p of X.PRESETS) { const id = 'rack:sextant' + (p.id === 'glass-tines' ? '' : '-' + p.id); assert(l.some(x => x.id === id), id); assert.notEqual(await C.exec('instrument.load', { id, t: last() }), false, id); assert.equal(JSON.stringify(graph()).includes('"' + p.id + '"'), true, id + ' plays its own sound'); all.push(await loud([X.HOME[p.family] ?? 60])); }
  assert(Math.min(...all) > 0.003, 'all are heard: ' + all.map(x => x.toFixed(3)).join(' '));
});
