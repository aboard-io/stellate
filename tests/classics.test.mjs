// The drum machines (ui/os/core/drum-machines.js) in the song: a kit is known by its circuits, its knobs are the pads' own
// numbers, one turned is one change of the song, and each knob a lane can move has its lane.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { H } from './hosts-kit.mjs';
await H.ready;
const { S88: M, S88Doc: Doc, S88Hosts: Hosts, S88DrumMachines: D } = window;
const kits = JSON.parse(readFileSync(new URL('../ui/presets/kits.json', import.meta.url), 'utf8')), T = M.song.tracks.findIndex(t => t.mode === 3);
const put = k => assert.ok(Doc.dispatch([window.S88Ops.set(['tracks', T, 'kit'], k.kit.map(p => M.patch(p)))], { label: 'KIT' })), tr = () => M.song.tracks[T];

for (const id of Object.keys(D.defs)) test(id, () => {
  const def = D.defs[id]; put({ kit: def.voices.map(([name, , wave]) => { const p = JSON.parse(JSON.stringify(M.patch({ name }))); p.ops[0].type = 'DRUM'; p.ops[0].wave = wave; return p; }) }); assert.equal(D.of(tr()).id, id);
  const all = D.params(tr()); assert.equal(new Set(all.map(p => p.key)).size, all.length);
  for (const p of all) {
    if (p.dst) assert.ok(M.destOf(p.dst), p.key + ': ' + p.dst);
    for (const v of [0, 5, 10]) { const r = Hosts.setOps(M.song, T, p.key, v); assert.equal(r.ops.length, p.pad < 0 ? tr().kit.length : 1); assert.ok(Doc.dispatch(r.ops, { label: p.key })); assert.ok(Math.abs(D.params(tr()).find(q => q.key === p.key).value - v) < 0.06, p.key + ' at ' + v); }
  }
  assert.deepEqual([...window.S88Schema.validate(M.song)], []);
});
test('a kit with one circuit changed is an ordinary kit', () => { const k = JSON.parse(JSON.stringify(kits.find(x => D.of({ mode: 3, kit: x.kit })))); k.kit[3].ops[0].wave = 0; assert.equal(D.of({ mode: 3, kit: k.kit }), null); assert.equal(D.of({ mode: 0, kit: k.kit }), null); });
