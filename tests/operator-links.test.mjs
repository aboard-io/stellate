// How a sound's operators and tracks reach each other (opLinks, trackIn), for every kind of operator, and that these, the
// model kit's voices and the acoustic kits' pads come through a link or a preset file as they were, and sound.
import assert from 'node:assert/strict';
import codec from '../ui/song-pack.js';
import { engine, instruments, modelKit, read } from './song-engine.mjs';

/** @typedef {import('./song-engine.mjs').Op} Op @typedef {import('./song-engine.mjs').Sound} Sound */
const spl = await instruments();
let e = await engine();
/** @type {{ kit: { ops: [Op] }[] }[]} */
const kits = JSON.parse(read('presets/kits.json').toString());
const sample = kits.flatMap(k => k.kit).find(p => p.ops[0].type === 'SAMPLE')?.ops[0];
assert.ok(sample);
const graph = await spl.physicalInstrument(4);
assert.equal(graph.parts.filter(p => p.kind === 'physical').length, 1);

// A full MASK from a silent slot must silence the first one. This catches the SIMD path skipping the links, even for plain OSCs.
/** @param {Op} op @param {boolean} pad @param {boolean} mask @param {boolean} [external] @param {boolean} [playSource] */
function peak(op, pad, mask, external = false, playSource = false) {
  const patch = { algo: 11, filter: 0, level: 100, ops: [
    { level: 100, ratio: 3, env: { a: 0, d: 400, s: 90, r: 100 }, ...op },
    { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }],
    opLinks: mask ? [[1, 0, 6, 100]] : [], ...(external ? { trackIn: [[1, 0, 6, 100]] } : {}) };
  const track = pad ? { mode: 3, kit: [patch] } : { mode: 0, patch };
  assert.equal(e.call('setSong', JSON.stringify({ v: 5, tracks: external ? [track, { mode: 0, level: 0, patch: { ...patch, trackIn: [] } }] : [track], machine: { dac: 'CLEAN' } })), true);
  for (let j = 0; j < 16; ++j) e.block();
  e.call('noteOn', 0, pad ? 0 : 60, 100);
  if (!pad) e.call('noteOn', 0, 60, 90);
  if (playSource) e.call('noteOn', 1, 60, 90);
  let max = 0;
  for (let j = 0; j < 32; ++j) {
    const { left, right } = e.block();
    for (const side of [left, right]) for (const x of side) max = Math.max(max, Math.abs(x));
  }
  e.call('allOff');
  return max;
}
for (const op of [{ type: 'OSC' }, { type: 'FM' }, { type: 'PD' }, { type: 'PLUCK' }, { type: 'PIANO' },
  { type: 'BUILT', inst: graph }, { type: 'DRUM' }, sample]) {
  const pad = op.type === 'DRUM' || op.type === 'SAMPLE';
  e = await engine();
  const silent = peak(op, pad, true), audible = peak(op, pad, false);
  assert.ok(silent < 1e-6 && audible > 1e-4 && Number.isFinite(audible), op.type + ' masked ' + silent + ', unmasked ' + audible);
}
console.log('Links between operators reach every kind');

e = await engine();
assert.ok(peak({ type: 'OSC' }, false, false, true) < 1e-6);
const followed = peak({ type: 'OSC' }, false, false, true, true);
assert.ok(Number.isFinite(followed) && followed > 1e-4);
console.log('An operator follows another track before its fader');

const patch = {
  ops: [{ type: 'BUILT', inst: graph }, sample],
  opLinks: [[0, 1, 2, 25]], trackIn: [[3, 0, 6, -90]],
  mod: [{ src: 2, dst: 'CUTOFF', amt: 30 }], lfo: [{ shape: 13, table: 'DIGITAL CUBE', pos: 79, posY: 12, posZ: 84 }]
};
/** a sound sent and opened again @param {object} sound */
function sent(sound) {
  const opened = codec.decodePreset(codec.encodePreset({ patch: sound }));
  assert.ok(opened);
  return opened.patch;
}
/** @param {{ tracks: object[] }} song */
async function sentSong(song) {
  const opened = await codec.decodeSongBytes((await codec.encodeSongBytes(song)).bytes);
  const track = opened?.tracks?.[0];
  assert.ok(track);
  return track;
}
const preset = sent(patch);
for (const loaded of [preset, (await sentSong({ tracks: [{ patch }] })).patch]) assert.deepEqual(loaded, JSON.parse(JSON.stringify(patch)));
console.log('Preset and song links keep routes and recordings');

const kit = modelKit();
const library = kit.build(spl.meta, spl.physicalInstrument);
const drums = new Set(), hands = new Set();
for (const { name } of kit.kits) {
  const track = await library.preset(name);
  // (a route that says nothing is left out of a link, and no more than that)
  assert.deepEqual((await sentSong({ tracks: [track] })).kit?.map(pad => Object.entries(pad).filter(([k]) => k !== 'mod')),
    JSON.parse(JSON.stringify(track.kit)).map((/** @type {Sound} */ pad) => Object.entries(pad).filter(([k]) => k !== 'mod')));
  assert.equal(track.kit.length, 8);
  for (const pad of track.kit) {
    const op = pad.ops[0];
    if (op.type === 'PHYS') {
      assert.equal(name, 'Acoustic · Hands');
      hands.add(op.wave);
    } else {
      const model = op.inst?.parts.find(p => p.kind === 'physical')?.set.model;
      if (drums.has(model)) continue;
      drums.add(model);
    }
    assert.ok(peak(op, true, false) > 1e-6, pad.name);
  }
}
assert.deepEqual([...hands], [16, 17, 18, 19, 20, 21, 22, 23]);
assert.deepEqual([...drums].sort(), Array.from({ length: 12 }, (_, i) => 31 + i));
for (const id of ['violin', 'viola', 'cello', 'arcoBass', 'oboe', 'englishHorn', 'bassoon', 'contra', 'accordion', 'harmonica', 'reedOrgan', 'clarinet', 'bassClarinet', 'flute', 'piccolo', 'timpani', 'bassDrum', 'great', 'singer2']) {
  const track = await library.preset(id);
  assert.deepEqual({ ...sent(track.patch), mod: 0 }, { ...JSON.parse(JSON.stringify(track.patch)), mod: 0 });
  for (const op of track.patch.ops.filter(o => o && o.type !== 'OFF')) {
    const level = peak(op, false, false);
    assert.ok(Number.isFinite(level) && level > 1e-6, id + ' ' + level);
  }
}
console.log('Model kit voices and acoustic pads come through a link as they were, and sound');
