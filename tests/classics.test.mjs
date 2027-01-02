// The drum machines (ui/os/core/drum-machines.js) in the song: a kit is known by its circuits, its knobs are the pads' own
// numbers, one turned is one change of the song, and each knob a lane can move has its lane.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { H } from './hosts-kit.mjs';
await H.ready;
const { S88: M, S88Doc: Doc, S88Hosts: Hosts, S88DrumMachines: D } = window;
const kits = JSON.parse(readFileSync(new URL('../ui/presets/kits.json', import.meta.url), 'utf8')), T = M.song.tracks.findIndex(t => t.mode === 3);
const put = k => assert.ok(Doc.dispatch([window.S88Ops.replaceSound(['tracks', T, 'kit'], k.kit.map(p => M.patch(p)))], { label: 'KIT' })), tr = () => M.song.tracks[T];

for (const id of Object.keys(D.defs)) test(id, () => {
  const def = D.defs[id]; put(def.sampler ? kits.find((/** @type {{ kit: unknown }} */ k) => D.of({ mode: 3, kit: k.kit })?.id === id) : { kit: def.voices.map(([name, , wave]) => { const p = JSON.parse(JSON.stringify(M.patch({ name }))); p.ops[0].type = 'DRUM'; p.ops[0].wave = wave; return p; }) }); assert.equal(D.of(tr()).id, id);
  const all = D.params(tr()); assert.equal(new Set(all.map(p => p.key)).size, all.length);
  for (const p of all) {
    if (p.dst) assert.ok(M.destOf(p.dst), p.key + ': ' + p.dst);
    for (const v of [p.min, (p.min + p.max) / 2, p.max]) { const r = Hosts.setOps(M.song, T, p.key, v); assert.equal(r.ops.length, p.key === 'TIME.FLAM' ? 0 : p.module === 'ACCENT' ? tr().kit.length : def.outs?.find((/** @type {{ key: string }} */ o) => o.key === p.key)?.pads.length ?? 1); assert.ok(!r.ops.length || Doc.dispatch(r.ops, { label: p.key })); // (no flam in the pattern yet: only what the next will have)
       assert.ok(Math.abs(D.params(tr()).find(q => q.key === p.key).value - v) < 0.06, p.key + ' at ' + v); }
  }
  assert.deepEqual([...window.S88Schema.validate(M.song)], []);
});
test('a kit with one circuit changed is an ordinary kit', () => { const k = JSON.parse(JSON.stringify(kits.find(x => D.of({ mode: 3, kit: x.kit })))); k.kit[3].ops[0].wave = 0; assert.equal(D.of({ mode: 3, kit: k.kit }), null); assert.equal(D.of({ mode: 0, kit: k.kit }), null); });
test('a track of its own SHUFFLE and a note with a flam, as they are played', async () => {
  const { engine, init } = await import('./hosts-kit.mjs'); await init(1); const S = window.S88.song, rim = JSON.parse(JSON.stringify(M.patch({ name: 'RIM' }))); rim.ops[0].type = 'DRUM'; rim.ops[0].wave = 15; rim.gain = 0;
  const play = async (notes, shuffle, bpm = 120) => {
    const t = M.newTrack(0, { mode: 3, level: 100, kit: Array.from({ length: 8 }, () => JSON.parse(JSON.stringify(rim))) }); t.sends = [0, 0, 0]; t.shuffle = shuffle; t.patterns = [{ ...t.patterns[0], len: 16, notes: notes.map(q => M.note({ n: 0, l: 1, v: 100, ...q })) }];
    const s = { ...JSON.parse(JSON.stringify(S)), tracks: [t], bpm, swing: 50 }; s.scenes = s.scenes.map(x => ({ ...x, pats: [0] })); const e = await engine(s); e.call('play'); const x = e.stereo(1.2).l;
    let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); const at = []; let last = -1e9; x.forEach((v, i) => { if (Math.abs(v) > top * 0.12) { if (i - last > 380) at.push(i / 48); last = i; } }); return at; }; // (each stroke's start, ms: quiet 8 ms before it)
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1.5, what + ': ' + a.toFixed(1) + ' for ' + b), gap = a => a[1] - a[0];
  near(gap(await play([{ s: 0 }, { s: 1 }], 0)), 125, 'straight'); near(gap(await play([{ s: 0 }, { s: 1 }], 100)), 187.5, 'all of it: 62.5 ms late'); near(gap(await play([{ s: 0 }, { s: 2 }], 100)), 250, 'an even step stays');
  near(gap(await play([{ s: 0, f: 24 }], 0)), 24, 'a flam'); near(gap(await play([{ s: 0, f: 24 }], 0, 80)), 24, 'the same at another tempo');
});
test('a script\'s rack on its own track stands where the script set it', () => { // (its twelve knobs were left at the middle)
  const s = JSON.parse(readFileSync(new URL('../ui/songs/six-in-a-room.json', import.meta.url), 'utf8')), rack = name => s.tracks.find(t => t.name === name).patch.rack;
  assert.deepEqual(rack('SILVERFISH').slice(1, 5), [86, 50, 27.443, 80]); assert.equal(rack('WALNUT')[1], 0); assert.equal(s.tracks.filter(t => t.patch.rack).length, 5); });
