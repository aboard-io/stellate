// S88_ENGINE_DIR=build/bellows-engine node tests/free-reeds.test.mjs
import assert from 'node:assert/strict';
import { engine, peak, rms, SR } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };

const notes = [{ s: 1, n: 67, v: 88, l: 6 },
  ...[48, 55, 62, 65].map(n => ({ s: 16, n, v: 90, l: 10 }))];

for (const id of ['accordion', 'bandoneon', 'harmonium', 'harmonica']) {
  const patch = bank.find(p => p.patch.instrument?.id === id)?.patch;
  assert(patch, id);
  const song = {
    v: 5, seed: 17, bpm: 120, loop: [0, 2],
    sections: [{ scene: 's1', bars: 2 }], scenes: [{ id: 's1', pats: [0] }],
    mix: { limiter: 0, consoleOn: 0, monoBass: 0, comp: 0, tape: 0, dither: 0 },
    machine: { dac: 'CLEAN' },
    tracks: [{ mode: 0, level: 80, midiCh: 1, sends: [0, 0, 0], patch,
      patterns: [{ name: 'A', len: 32, notes }] }]
  };
  // A rest before the chord leaves room for a change of direction.
  // The staggered entries split control steps across host callbacks.
  /** @param {number} bar @param {boolean} live @param {number} size */
  async function take(bar, live, size) {
    const e = await engine(song, false, 128, live);
    e.play(.064);
    e.call('transport', { mode: 'SONG', metro: false });
    e.call('locate', { bar });
    e.stereo(50 * 128 / SR, size);
    e.call('play');
    return e.stereo(bar ? 2 : 8, size);
  }
  const full = await take(0, false, 128);
  const live = await take(0, true, 64);
  const sought = await take(1, false, 128);
  for (const channel of /** @type {const} */ (['l', 'r'])) {
    const x = full[channel], chord = x.subarray(2 * SR, 4 * SR);
    assert(peak(chord) < 1 && rms(chord) > .001, id);
    assert(x.every(Number.isFinite), id);
    assert(x.every((v, i) => v === live[channel][i]), id + ' live');
    assert(chord.every((v, i) => v === sought[channel][i]), id + ' seek');
    assert(chord.every((v, i) => v === x[6 * SR + i]), id + ' loop');
  }

  // Time to reach a third of the established amplitude, in 10 ms bins.
  // Compare the tail at 50 ms relative to the same held level.
  const player = await engine(song, false);
  player.play(.064);
  /** @param {number} note @param {number} velocity */
  function stroke(note, velocity) {
    player.midi(144, note, velocity);
    const a = player.play(.75);
    player.midi(128, note, 0);
    const b = player.play(.32);
    const level = rms(a.subarray(12000));
    let start = 0;
    while (start < 40 && rms(a.subarray(480 * start, 480 * start + 480)) < level / 3) ++start;
    return { start, tail: rms(b.subarray(2400, 2880)) / level };
  }
  const soft = stroke(48, 50), bass = stroke(48, 110), treble = stroke(79, 110);
  assert(soft.start < 40 && soft.start > bass.start, id + ' soft attack');
  assert(bass.start > treble.start, id + ' low attack');
  assert(bass.tail > treble.tail, id + ' low ring');

  // Compare the same stroke each time. Repeating it in one take would
  // measure a different pallet opening as well as the control.
  async function held(status = 0, key = 0, value = 0) {
    const e = await engine(song);
    e.midi(144, 64, 88);
    e.play(.35);
    if (status) e.midi(status, key, value);
    e.play(.18);
    const level = rms(e.play(.35));
    e.midi(128, 64, 0);
    e.play(.65);
    assert(peak(e.play(.1)) < 1e-6, id + ' release');
    return level;
  }
  const plain = await held();
  assert(await held(176, 11, 64) < .85 * plain, id + ' expression');
  assert(await held(176, 1, 110) > 1.05 * plain, id + ' wheel');
  assert(await held(208, 110) > 1.05 * plain, id + ' aftertouch');
  console.log(id, 'live, seek, loop, release and pressure passed');
}
