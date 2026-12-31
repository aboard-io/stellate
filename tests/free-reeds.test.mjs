// S88_ENGINE_DIR=build/bellows-engine node tests/free-reeds.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, peak, rms, SR } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };

const notes = [{ s: 1, n: 67, v: 88, l: 6 },
  ...[48, 55, 62, 65].map(n => ({ s: 16, n, v: 90, l: 10 }))];

const base = {
  v: 5, seed: 17, bpm: 120, loop: [0, 2],
  sections: [{ scene: 's1', bars: 2 }], scenes: [{ id: 's1', pats: [0] }],
  mix: { limiter: 0, consoleOn: 0, monoBass: 0, comp: 0, tape: 0, dither: 0 },
  machine: { dac: 'CLEAN' }
};
/** @param {string} id */
function track(id) {
  const patch = bank.find(p => p.patch.instrument?.id === id)?.patch;
  assert(patch, id);
  return { mode: 0, level: 80, midiCh: 1, sends: [0, 0, 0], patch };
}
for (const id of ['accordion', 'bandoneon', 'harmonium', 'harmonica']) {
  test(id + ' performance, transport and controllers', async () => {
    const song = { ...base, tracks: [{ ...track(id), patterns: [{ name: 'A', len: 32, notes }] }] };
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
  });
}

const accordion = track('accordion');
const solo = { ...base, tracks: [accordion] };

test('held chord avoids deep, synchronized beating and mid-chord reversals', async () => {
  const e = await engine(solo);
  for (const key of [48, 55, 60, 64, 67]) e.midi(144, key, 88);
  const x = e.play(8), bin = SR / 20;
  const levels = Array.from({ length: 150 }, (_, i) =>
    20 * Math.log10(rms(x.subarray((10 + i) * bin, (11 + i) * bin))));
  const range = Math.max(...levels) - Math.min(...levels);
  assert(range < 6, '50 ms RMS range ' + range + ' dB');
  // A slow swell can hide synchronized beating in the overall range.
  // Remove the local 350 ms mean before measuring the faster motion.
  const ripple = levels.slice(3, -3).map((v, i) =>
    v - levels.slice(i, i + 7).reduce((sum, x) => sum + x, 0) / 7);
  const deviation = Math.sqrt(ripple.reduce((sum, x) => sum + x * x, 0) / ripple.length);
  assert(deviation < .65, 'fast RMS variation ' + deviation + ' dB');
});

test('five bass pallets draw more air from a sounding reed than five treble pallets', async () => {
  // Let the probe dominate the mix. Even a very soft key opens a full slot.
  async function draw(first = 36) {
    const e = await engine(solo);
    e.midi(144, 67, 105);
    for (let n = first; n < first + 5; ++n) e.midi(144, n, 1);
    const x = e.play(.9);
    return rms(x.subarray(3000, 7500)) / rms(x.subarray(30000));
  }
  const bass = await draw(36), high = await draw(84);
  assert(bass < .9 * high, 'attack relative to recovery ' + [bass, high]);
});

function registration(index = 0, player = 50) {
  const reed = { type: 'PHYS', wave: 13, level: 90, pos: 110, posY: 64, posZ: 64,
    env: { a: 1, d: 25, s: 100, r: 120 } };
  const ops = Array.from({ length: 4 }, (_, k) => k === index ? reed : { type: 'OFF' });
  return { ...base, tracks: [{ ...accordion, patch: { algo: 11, filter: 0, slop: 0, player, gain: -4, ops } }] };
}

test('soft bass chord speaks at maximum player depth', async () => {
  const e = await engine(registration(0, 100));
  for (let n = 36; n < 41; ++n) e.midi(144, n, 15);
  // Skip the contact itself and listen for the reed.
  const level = rms(e.play(.1).subarray(2400));
  assert(level > .0001, '50–100 ms RMS ' + level);
});

for (const op of [1, 2, 3]) {
  test('reed in ' + 'ABCD'[op] + ' starts by the key, independent of uptime', async () => {
    async function take(idle = 0) {
      const e = await engine(registration(op), false);
      e.play(idle);
      e.midi(144, 64, 88);
      return e.play(.4);
    }
    const a = await take(.4), b = await take(2);
    assert(peak(a) > .01 && a.every((x, i) => x === b[i]), 'idle time changed the reed');
  });
}

const blocks = /** @type {const} */ ([
  [32000, 1, 128], [48000, 7, 4096], [96000, 7, 64], [192000, 1, 4096]
]);
for (const [rate, small, large] of blocks) {
  test('cold trim and staggered chord, ' + rate + ' Hz, blocks of ' + small + ' and ' + large, async () => {
    async function take(block = 128) {
      const e = await engine(rate === 32000 ? solo : registration(2), false, 4096, block === small, rate);
      e.midi(144, 64, 88);
      // 7 * 4096 frames divides evenly at every tested block size.
      const a = e.stereo(7 * 4096 / rate, block);
      e.midi(144, 48, 95);
      return /** @type {const} */ ([a, e.stereo(7 * 4096 / rate, block)]);
    }
    const a = await take(large), b = await take(small);
    for (const j of /** @type {const} */ ([0, 1])) for (const side of /** @type {const} */ (['l', 'r'])) {
      const x = a[j][side], y = b[j][side];
      const error = x.reduce((d, v, i) => Math.max(d, Math.abs(v - (y[i] ?? NaN))), 0);
      assert(peak(x) > .001 && error === 0, 'maximum difference ' + error);
    }
  });
}

test('a voice cut short for operator memory leaves no load on the next phrase', async () => {
  const tracks = Array.from({ length: 7 }, (_, t) => ({ ...accordion, midiCh: t + 1 }));
  async function phrase(count = 1) {
    const e = await engine({ ...base, tracks });
    // The same hand on track one, alone or sharing the 192 model memories.
    for (let t = 0; t < count; ++t) for (let n = 32; n < 62; ++n) e.midi(144 + t, n, 80);
    e.play(.02);
    if (count > 1) assert(e.status().stolen[0] > 0, 'pool did not steal from track one');
    for (let t = 0; t < count; ++t) for (let n = 32; n < 62; ++n) e.midi(128 + t, n, 0);
    e.play(1);
    e.midi(144, 64, 100);
    return rms(e.play(.4).subarray(2400, 7200));
  }
  const alone = await phrase(), stolen = await phrase(7);
  assert(Math.abs(stolen / alone - 1) < .05, 'attack after steal ' + [stolen, alone]);
});

test('CC11 can reopen a held reed after zero', async () => {
  const e = await engine(solo);
  e.midi(176, 11, 0);
  e.midi(144, 64, 100);
  e.play(.25);
  assert(rms(e.play(.2)) < 1e-6, 'CC11 zero did not close the supply');
  e.midi(176, 11, 127);
  e.play(.48);
  assert(rms(e.play(.2)) > .02, 'CC11 full did not reopen the supply');
});

const clip = { ...accordion, free: 1, timeBase: 'BEATS',
  freeClips: [{ dur: 8, cc: [{ t: .2, cc: 11, val: 0 }] }] };

for (const action of ['stop', 'CC121', 'replaceSong', 'clip after live']) {
  test('CC11 ' + action, async () => {
    const e = await engine({ ...base, tracks: [clip] });
    e.call('transport', { mode: 'SONG', metro: false });
    e.call('play');
    e.play(.04);
    if (action === 'clip after live') e.midi(176, 11, 127);
    e.play(.18);
    if (action === 'stop') e.call('stop');
    if (action === 'CC121') e.midi(176, 121, 0);
    if (action === 'replaceSong') {
      // A running replacement waits for a bar. Change songs while stopped.
      e.call('stop');
      e.play(.05);
      e.midi(176, 11, 0);
      e.play(.05);
      assert(e.call('replaceSong', JSON.stringify({ ...solo, seed: 18 }), 1));
    }
    e.play(.05);
    e.midi(144, 64, 100);
    e.play(.25);
    const level = rms(e.play(.2));
    assert(action === 'clip after live' ? level < 1e-6 : level > .02, 'held level ' + level);
  });
}

test('seek chases the last CC11, even after its clip ended', async () => {
  // Out of clip order. Neither a later muted clip nor a future point can win.
  const point = (start = 0, val = 0, mute = 0) =>
    ({ start, dur: .5, mute, cc: [{ t: .1, cc: 11, val }] });
  const freeClips = [point(2, 20), point(0, 127), point(3, 0, 1), point(6, 0)];
  async function at(bar = 0) {
    const e = await engine({ ...base, tracks: [{ ...clip, freeClips }] });
    e.call('transport', { mode: 'SONG', metro: false });
    e.call('locate', { bar });
    e.call('play');
    e.play(bar ? .2 : 2.2);
    e.midi(144, 64, 100);
    return rms(e.play(.5));
  }
  const played = await at(), sought = await at(1);
  assert(played > .001 && Math.abs(sought / played - 1) < .01, 'played and sought ' + [played, sought]);
});

test('MPE pressure reaches the reed on its own member channel', async () => {
  async function member(ch = 1) {
    const e = await engine(solo);
    e.midi(176, 101, 0);
    e.midi(176, 100, 6);
    e.midi(176, 6, 2);
    e.midi(145, 64, 88);
    e.play(.35);
    e.midi(208 + ch, 110, 0);
    e.play(.18);
    return rms(e.play(.35));
  }
  assert(await member(1) > 1.1 * await member(2));
});
