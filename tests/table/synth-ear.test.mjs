// A synth in the room hears it in its own input (docs/ROOM-SYNTHS.md): what the microphones hear goes through its filter
//   S88_ENGINE_DIR=build/mine node tests/table/synth-ear.test.mjs      (SAY=1 for figures)
import test from 'node:test';
import assert from 'node:assert/strict';
import { C, Hosts, M, engine, init, mountRack, peak } from '../hosts-kit.mjs';
const table = () => M.song.tracks.find(x => x.host?.id === 'tabletop').host.state, first = () => table().things.find(t => t.kind === 'synth');
// Read the cone, before the synth's own strip is mixed with the Room return.
const heard = async (neighbour = -1, delay = 0) => {
  const song = Hosts.expand(M.song), e = await engine(song);
  e.call('noteOn', 1, 48, 100);
  let loud = 0, top = 0;
  for (let i = 0; i < 20; ++i) {
    if (i === delay && neighbour >= 0) e.call('noteOn', neighbour, 60, 120);
    top = Math.max(top, peak(e.play(.1)));
    if (i > 3 && i >= delay) loud = Math.max(loud, e.status().tabletop.things[first().slot][3]);
  }
  return { loud, top, song };
};
const quiet = async () => { for (const p of Hosts.params(M.song, 1)) if (p.node && /^(VOL\d|NOISE|GRAIN)$/i.test(p.label || p.name)) await C.exec('track.knob', { t: 1, key: p.key, value: 0 }); };

const racks = ['model-d', 'snapper', 'basement', 'cricket', 'tandem', 'brigade', 'spindrift'];
for (const id of racks) test(id + ': the room goes into its input, and through it', async () => {
  await init(2); await mountRack(id, 1); await C.exec('stand.put', { t: 1, kind: 'synth', x: 0, y: 0 }); assert.equal(C.when('stand.hear', { slot: first().slot }), true, 'it can hear'); await quiet(); const rack = JSON.stringify(M.song.micro);
  // stand.put would keep track zero's drum kit. Ask for a marimba and its own player.
  assert.notEqual(await C.exec('stand.add', { kind: 'marimba', x: -40, y: 90 }), false);
  const player = M.song.tracks.length - 1, host = M.song.tracks[player].host;
  assert.equal(host.id, 'stand');
  assert.equal(host.state.body, true);
  const shut = await heard(player);
  assert.notEqual(await C.exec('stand.hear', { slot: first().slot }), false);
  const open = await heard(player), alone = await heard();
  assert(open.loud > 1.2 * alone.loud, `the marimba above feedback alone: ${open.loud} against ${alone.loud}`);
  if (process.env.SAY) console.log(id, 'its loudspeaker, shut', shut.loud.toFixed(4), 'and hearing', open.loud.toFixed(4), 'the whole at most', open.top.toFixed(2));
  assert(open.song.tracks[1].patch.n9Input.some(q => q[0] === M.song.tracks.findIndex(x => x.host?.id === 'tabletop'))); assert(open.loud > 1.2 * shut.loud + 0.005, `it hears: ${shut.loud} ${open.loud}`); assert(open.top < 3.99 && Number.isFinite(open.top));
  await C.exec('edit.undo', {}); assert.equal(JSON.stringify(M.song.micro), rack, 'one step, and undone'); assert(!first().hears);
});
// Keep the seated neighbour as a separate check. Its drum hit is shorter
// than the marimba note, so shut the rack's own sources and feedback too.
for (const id of racks) test(id + ': hears a seated track through the pair', async () => {
  await init(2);
  await mountRack(id, 1);
  await C.exec('stand.put', { t: 1, kind: 'synth', x: 0, y: 0 });
  await quiet();
  for (const p of Hosts.params(M.song, 1)) {
    if (p.node && /^(SAW|PULSE|SUB|STRIKE|BREATH|FEEDBACK|RING)$/i.test(p.label || p.name))
      await C.exec('track.knob', { t: 1, key: p.key, value: p.min });
  }
  await C.exec('stand.put', { t: 0, kind: 'marimba', x: -40, y: 90 });
  // Give the key strike (especially Brigade's) a second to die away.
  const shut = await heard(0, 10);
  assert.notEqual(await C.exec('stand.hear', { slot: first().slot }), false);
  const alone = await heard(-1, 10), open = await heard(0, 10);
  if (process.env.SAY) console.log(id, 'seated, shut', shut.loud, 'alone', alone.loud, 'and hearing', open.loud);
  assert(open.loud > 1.2 * Math.max(shut.loud, alone.loud) + 0.005, `shut ${shut.loud}, alone ${alone.loud}, hearing ${open.loud}`);
  assert(open.top < 3.99 && Number.isFinite(open.top));
});
test('a rack without an input says so', async () => { await init(2); await mountRack('taproot', 1); await C.exec('stand.put', { t: 1, kind: 'synth' }); assert.equal(C.when('stand.hear', { slot: first().slot }), false); });
test('howling round and round it stays within bounds', async () => {
  await init(2); await mountRack('model-d', 1); await C.exec('stand.put', { t: 1, kind: 'synth', x: 0, y: 200 }); await C.exec('stand.hear', { slot: first().slot }); for (const p of Hosts.params(M.song, 1)) if (/^(EXTERNAL|VOLUME)$/i.test(p.label || p.name) && p.node) await C.exec('track.knob', { t: 1, key: p.key, value: p.max });
  await C.exec('room.set', { slot: first().slot, key: 'LEVEL', value: 100 }); await C.exec('room.size', { mix: 100 }); const e = await engine(Hosts.expand(M.song)); e.call('noteOn', 1, 36, 127); const x = e.play(8); assert(x.every(Number.isFinite) && peak(x) < 4, 'at most ' + peak(x)); if (process.env.SAY) console.log('howling', peak(x).toFixed(2));
});
