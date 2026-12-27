// A synth in the room hears it in its own input (docs/ROOM-SYNTHS.md): what the microphones hear goes through its filter
//   S88_ENGINE_DIR=build/mine node tests/table/synth-ear.test.mjs      (SAY=1 for figures)
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, Hosts, M, engine, init, mountRack, peak } from '../hosts-kit.mjs';
const T = window.S88Tabletop, S = T.stands, table = () => M.song.tracks.find(x => x.host?.id === 'tabletop').host.state, first = () => table().things.find(t => t.kind === 'synth');
/** the loudness of the synth at its loudspeaker while the track beside it plays, its own oscillators shut */
const heard = async (secs = 2) => { const song = Hosts.expand(M.song), e = await engine(song); e.call('noteOn', 1, 48, 100); e.call('noteOn', 0, 60, 120); let most = 0, top = 0; for (let i = 0; i < secs * 10; ++i) { top = Math.max(top, peak(e.play(.1))); if (i > 3) most = Math.max(most, e.status().tabletop.things[first().slot][3]); } return { loud: most, top, song }; };
const quiet = async () => { for (const p of Hosts.params(M.song, 1)) if (p.node && /^(VOL\d|NOISE|GRAIN)$/i.test(p.label || p.name)) await C.exec('track.knob', { t: 1, key: p.key, value: 0 }); };

for (const id of ['model-d', 'snapper', 'basement', 'cricket', 'tandem', 'brigade', 'spindrift']) test(id + ': the room goes into its input, and through it', async () => {
  await init(2); await mountRack(id, 1); await C.exec('stand.put', { t: 1, kind: 'synth', x: 0, y: 0 }); assert.equal(C.when('stand.hear', { slot: first().slot }), true, 'it can hear'); await quiet(); const rack = JSON.stringify(M.song.micro);
  await C.exec('stand.put', { t: 0, kind: 'marimba', x: -40, y: 90 }); const shut = await heard(); assert.notEqual(await C.exec('stand.hear', { slot: first().slot }), false); const open = await heard();
  if (process.env.SAY) console.log(id, 'its loudspeaker, shut', shut.loud.toFixed(4), 'and hearing', open.loud.toFixed(4), 'the whole at most', open.top.toFixed(2));
  assert(open.song.tracks[1].patch.n9Input.some(q => q[0] === M.song.tracks.findIndex(x => x.host?.id === 'tabletop'))); assert(open.loud > 1.2 * shut.loud + 0.005, `it hears: ${shut.loud} ${open.loud}`); assert(open.top < 3.99 && Number.isFinite(open.top));
  await C.exec('edit.undo', {}); assert.equal(JSON.stringify(M.song.micro), rack, 'one step, and undone'); assert(!first().hears);
});
test('a rack without an input says so', async () => { await init(2); await mountRack('taproot', 1); await C.exec('stand.put', { t: 1, kind: 'synth' }); assert.equal(C.when('stand.hear', { slot: first().slot }), false); });
test('howling round and round it stays within bounds', async () => {
  await init(2); await mountRack('model-d', 1); await C.exec('stand.put', { t: 1, kind: 'synth', x: 0, y: 200 }); await C.exec('stand.hear', { slot: first().slot }); for (const p of Hosts.params(M.song, 1)) if (/^(EXTERNAL|VOLUME)$/i.test(p.label || p.name) && p.node) await C.exec('track.knob', { t: 1, key: p.key, value: p.max });
  await C.exec('tabletop.set', { slot: first().slot, key: 'LEVEL', value: 100 }); await C.exec('tabletop.room', { mix: 100 }); const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 36, 127); const x = e.play(8); assert(x.every(Number.isFinite) && peak(x) < 4, 'at most ' + peak(x)); if (process.env.SAY) console.log('howling', peak(x).toFixed(2));
});
