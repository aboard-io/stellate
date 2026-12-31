// S88_ENGINE_DIR=build/organ-engine node tests/organ-console.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, peak, rms, SR } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };

/** @param {object} patch */
const song = (patch, extra = {}) => ({
  v: 5, seed: 17, bpm: 120, loop: [0, 2],
  sections: [{ scene: 's1', bars: 2 }], scenes: [{ id: 's1', pats: [0] }],
  mix: { limiter: 0, consoleOn: 0, monoBass: 0, comp: 0, tape: 0, dither: 0 },
  machine: { dac: 'CLEAN' },
  tracks: [{ mode: 0, level: 80, midiCh: 1, sends: [0, 0, 0], patch, ...extra }]
});
/** @param {string} id */
function preset(id, controls = {}) {
  const p = bank.find(q => q.patch.instrument?.id === id)?.patch;
  assert(p?.instrument);
  return { ...p, instrument: { ...p.instrument, controls: { ...p.instrument.controls, ...controls } } };
}
/** @param {number} index */
const layer = (index, posY = 0, pos = 32) => ({
  algo: 11, filter: 0, slop: 0,
  ops: Array.from({ length: 4 }, (_, i) => i !== index ? { type: 'OFF' } : {
    type: 'PHYS', wave: 33, pos, posY, posZ: 40, cons: 85, snap: 20,
    breath: 30, level: 100, env: { a: 0, d: 100, s: 100, r: 25 }
  })
});
/** @param {Float32Array} a @param {Float32Array} b */
const difference = (a, b) => rms(a.map((x, i) => x - (b[i] ?? NaN)));

/** @param {number} index @param {number[]} keys */
async function takeChord(index, keys) {
  const e = await engine(song(layer(index)));
  for (const n of keys) e.midi(144, n, 100);
  return e.stereo(.45);
}

for (const index of [0, 1, 2, 3]) {
  test('one turning stereo cabinet on carrier ' + 'ABCD'[index], async () => {
    const both = await takeChord(index, [60, 67]);
    assert(difference(both.l, both.r) > .05 * rms(both.l), 'mono speaker');
  });
}

test('a fifth drives the valve harder than the sum of separate keys', async () => {
  const a = await takeChord(0, [60]), b = await takeChord(0, [67]);
  const both = await takeChord(0, [60, 67]);
  // Exclude the contacts. The sum must go into the nonlinear stage.
  const sum = a.l.map((x, i) => x + (b.l[i] ?? NaN));
  assert(difference(sum.slice(4096), both.l.slice(4096)) > .025 * rms(both.l));
});

test('percussion waits for the entire manual to clear', async () => {
  /** @param {number} amount */
  async function take(amount) {
    const e = await engine(song(layer(2, amount)));
    e.midi(144, 48, 96);
    const first = e.play(1.3);
    e.midi(144, 65, 96);
    const joined = e.play(.16);
    for (const n of [48, 65]) e.midi(128, n, 0);
    e.play(.2);
    e.midi(144, 65, 96);
    return { first, joined, next: e.play(.16) };
  }
  const a = await take(0), b = await take(127);
  assert(difference(a.first, b.first) > .003);
  assert(difference(a.joined, b.joined) < .0001, 'a second strike while held');
  assert(difference(a.next, b.next) > .01);
});

test('percussion borrows the highest drawbar', async () => {
  /** @param {number} amount */
  async function take(amount) {
    const e = await engine(song(layer(0, amount, 127)));
    e.midi(144, 57, 96);
    e.play(1.3);
    return e.play(.25);
  }
  assert(difference(await take(0), await take(127)) > .004);
});

test('church reflections continue beyond the 110 ms operator release', async () => {
  const e = await engine(song(preset('pipe-organ')));
  for (const n of [48, 55, 64]) e.midi(144, n, 100);
  const held = rms(e.play(.8));
  for (const n of [48, 55, 64]) e.midi(128, n, 0);
  e.play(.16);
  assert(rms(e.play(.12)) > .01 * held);
  e.play(2);
  assert(peak(e.play(.1)) < 1e-6);
});

for (const id of ['drawbar-organ', 'percussion-organ', 'rock-organ', 'pipe-organ', 'harmonium']) {
  test(id + ' staggered keys, independent engines, live and offline', async () => {
    const s = song(preset(id));
    const a = await engine(s, false, 4096, true);
    const b = await engine(s, false, 4096);
    for (const [status, key, size] of /** @type {const} */ ([[144, 60, 1], [144, 64, 7], [176, 1, 128], [128, 60, 64]])) {
      a.midi(status, key, 93);
      b.midi(status, key, 93);
      const x = a.stereo(7 * 4096 / SR, size), y = b.stereo(7 * 4096 / SR, 4096);
      assert(peak(x.l) > .001);
      assert(x.l.every((v, i) => v === y.l[i]) && x.r.every((v, i) => v === y.r[i]),
        'different blocks ' + size + ', RMS error ' + difference(x.l, y.l));
    }
    a.midi(176, 120, 0);
    a.play(.5);
    assert(peak(a.play(.1)) < 1e-6);
  });
}

// A disabled chain still lifts its operator out of the parent patch.
const chain = [{ type: 'ECHO', on: 0 }];
for (const id of ['drawbar-organ', 'rock-organ']) {
  test(id + ' locate during spin-up after a silent speed change', async () => {
    const s = song(preset(id), { free: 1, timeBase: 'BEATS', freeClips: [{
      dur: 8, cc: [{ t: 2, cc: 1, val: 110 }],
      notes: [{ t: 4, dur: 2, pitch: 60, vel: 97 }]
    }] });
    /** @param {number} bar */
    async function take(bar) {
      const e = await engine(s, false);
      e.play(.064);
      e.call('transport', { mode: 'SONG', metro: false });
      e.call('locate', { bar });
      e.call('play');
      if (!bar) e.play(2);
      return e.stereo(.75);
    }
    const a = await take(0), b = await take(1);
    assert(peak(a.l) > .01);
    assert(difference(a.l, b.l) < 1e-6 && difference(a.r, b.r) < 1e-6,
      'different phase or speed ' + difference(a.l, b.l));
  });
}

for (const lifted of [false, true]) {
  const placement = lifted ? 'lifted' : 'direct';
  test(placement + ' pipe hears the wind dip as other pallets open', async () => {
    /** @param {boolean} load */
    async function take(load) {
      const patch = { filter: 0, ops: [{ type: 'PHYS', wave: 34, pos: 40,
        posY: 64, mangles: lifted ? chain : [], vel: 100, env: { a: 0, d: 100, s: 100, r: 110 } }] };
      const e = await engine(song(patch));
      e.midi(144, 64, 110);
      e.play(.5);
      // These keys open pallets but their post-model gains are near zero.
      if (load) for (let k = 72; k < 78; k++) e.midi(144, k, 1);
      e.play(.25);
      return e.play(.3);
    }
    const a = await take(false), b = await take(true);
    assert(difference(a, b) > .06 * rms(a), 'pressure independent of other keys');
  });
}

for (const id of ['drawbar-organ', 'rock-organ', 'pipe-organ']) {
  test(id + ' repeated keys differ and the loop repeats exactly', async () => {
    const s = song(preset(id), { patterns: [{ name: 'A', len: 32,
      notes: [2, 8].map(step => ({ s: step, n: 60, v: 98, l: 3 })) }] });
    const e = await engine(s);
    e.call('transport', { mode: 'SONG', metro: false });
    e.call('play');
    const a = e.play(4), b = e.play(4);
    assert(peak(a) > .01);
    assert(difference(a.slice(12000, 24000), a.slice(48000, 60000)) > .001);
    assert(a.every((v, i) => v === b[i]), 'loop error ' + difference(a, b));
    e.call('stop');
    e.play(2);
    assert(peak(e.play(.1)) < 1e-6);
  });
}

/** @param {boolean} lifted */
function automated(lifted, curve = 4) {
  const path = ['tracks', 0, 'patch', ...(lifted
    ? ['ops', 3, 'posZ'] : ['instrument', 'controls', 'rotor'])];
  const raw = layer(3);
  const patch = lifted ? {
    ...raw, ops: raw.ops.map(o => ({ ...o, mangles: chain }))
  } : preset('drawbar-organ');
  return { ...song(patch, {
    patterns: [{ name: 'A', len: 32, notes: [{ s: 16, n: 60, v: 94, l: 6 }] }]
  }), autos: [{ id: 'spin', at: path.join('.'), to: [{ p: path }], lo: 0, hi: 127,
    pts: [0, .32, curve, .5, 1, 4] }] };
}

test('short blocks keep the same rotor speed through a drawn ramp', async () => {
  /** @param {number} size */
  async function take(size) {
    const e = await engine(automated(false, 0), false, 4096);
    e.call('transport', { mode: 'SONG', metro: false });
    e.call('play');
    // A whole number of callbacks at each size.
    return e.stereo(5 * 7 * 4096 / SR, size).l;
  }
  const ref = await take(4096);
  assert(peak(ref) > .01);
  for (const size of [1, 7]) {
    const x = await take(size);
    assert(ref.every((v, i) => v === x[i]), 'ramp error ' + size + ' ' + difference(ref, x));
  }
});

for (const lifted of [false, true]) {
  const placement = lifted ? 'lifted' : 'panel';
  test(placement + ' rotor automation is chased on locate', async () => {
    const s = automated(lifted);
    /** @param {number} bar */
    async function take(bar) {
      const e = await engine(s);
      e.play(.064); // settle the master mono-bass fade on both transports
      e.call('transport', { mode: 'SONG', metro: false });
      e.call('locate', { bar });
      e.call('play');
      if (!bar) e.play(2);
      return e.play(.5);
    }
    const a = await take(0), b = await take(1);
    assert(peak(a) > .01 && difference(a, b) < 1e-6, 'rotor error ' + difference(a, b));
  });
}

test('a pipe entering half a tremulant cycle later catches the same pulse', async () => {
  /** @param {number} delay */
  async function pulse(delay) {
    const e = await engine(song(preset('pipe-organ', { stops: 0, shake: 112 })));
    e.play(delay);
    e.midi(144, 60, 100);
    e.play(.5);
    const audio = e.play(2);
    let x = 0, y = 0;
    // Ten full cycles. Measure the wind in the energy of the tone.
    for (let i = 0; i < 10 * SR / 5.2; i++) {
      const power = (audio[i] ?? 0) ** 2;
      const phase = 2 * Math.PI * 5.2 * i / SR;
      x += power * Math.cos(phase);
      y += power * Math.sin(phase);
    }
    return Math.atan2(y, x);
  }
  assert(Math.cos(await pulse(0) - await pulse(.5 / 5.2)) < -.93);
});

for (const id of ['percussion-organ', 'pipe-organ', 'harmonium']) {
  test(id + ' releases held keys when another song replaces the take', async () => {
    const s = song(preset(id));
    const e = await engine(s);
    e.midi(144, 60, 100);
    assert(peak(e.play(.25)) > .001);
    assert(e.call('setSong', JSON.stringify({ ...s, seed: 180 })));
    e.play(.4);
    assert(peak(e.play(.1)) < 1e-6);
  });
}

// Follow one drawbar with an 80 ms Hann window. Phase advance in excess
// of the wheel's own rotation gives the pitch error, even with tremolo.
/** @param {Float32Array} audio @param {number} hz */
function motion(audio, hz) {
  const size = .08 * SR, hop = .005 * SR;
  const omega = 2 * Math.PI * hz / SR;
  const window = Float64Array.from({ length: size }, (_, i) => 1 - Math.cos(2 * Math.PI * i / size));
  const c = window.map((v, i) => v * Math.cos(omega * i));
  const s = window.map((v, i) => v * Math.sin(omega * i));
  let min = Infinity, max = 0, cents = 0, last = 0;
  for (let j = 0; j + size <= audio.length; j += hop) {
    let re = 0, im = 0;
    for (let i = 0; i < size; i++) {
      const x = audio[j + i] ?? NaN;
      re += x * (c[i] ?? NaN);
      im -= x * (s[i] ?? NaN);
    }
    const amp = Math.hypot(re, im);
    min = Math.min(min, amp);
    max = Math.max(max, amp);
    const phase = Math.atan2(im, re);
    const d = phase - last - omega * hop;
    const error = Math.atan2(Math.sin(d), Math.cos(d)) / (omega * hop);
    if (j) cents = Math.max(cents, Math.abs(1200 * Math.log2(1 + error)));
    last = phase;
  }
  return { cents, depth: 20 * Math.log10(max / min) };
}

for (const id of ['drawbar-organ', 'rock-organ']) {
  for (const fast of [false, true]) {
    test(id + (fast ? ' fast' : ' slow') + ' holds pitch and moves in both bands', async () => {
      const rotor = id === 'rock-organ' ? (fast ? 100 : 0) : (fast ? 127 : 38);
      const e = await engine(song(preset(id, { rotor })));
      e.midi(144, 57, 100);
      e.play(.4);
      const a = e.stereo(1.8);
      for (const side of [a.l, a.r]) {
        for (const hz of [220, 880]) {
          const { cents, depth } = motion(side, hz);
          const where = hz + ' Hz, ' + cents + ' cents, ' + depth + ' dB';
          assert(cents < (hz === 220 ? 6 : 13), where);
          assert(depth > .25 && depth < (hz === 220 ? 2 : 4), where);
        }
      }
    });
  }

  test(id + ' cabinet decays through the gap between chords', async () => {
    const e = await engine(song(preset(id)));
    e.midi(144, 57, 100);
    const held = rms(e.play(.8));
    e.midi(128, 57, 0);
    e.play(.045);
    const decay = rms(e.play(.03)) / held;
    assert(decay > .015 && decay < .1, 'cabinet return ' + decay);
    e.play(.5);
    assert(peak(e.play(.05)) < 1e-6);
  });

  test(id + ' drive sets chord distortion', async () => {
    // Identical rotor, scanner and wheel phases. Null the held chord
    // against the separately played keys, removing constant gain loss.
    /** @param {object} controls */
    async function residue(controls) {
      const patch = preset(id, controls);
      /** @param {number[]} keys */
      async function take(keys) {
        const e = await engine(song(patch));
        for (const k of keys) e.midi(144, k, 100);
        e.play(.35);
        return e.play(.5);
      }
      const keys = [57, 61, 64], chord = await take(keys);
      const sum = new Float32Array(chord.length);
      for (const key of keys) {
        const solo = await take([key]);
        solo.forEach((x, i) => { sum[i] = (sum[i] ?? NaN) + x; });
      }
      const gain = chord.reduce((v, x, i) => v + x * (sum[i] ?? NaN), 0) /
        sum.reduce((v, x) => v + x * x, 0);
      return 20 * Math.log10(difference(chord, sum.map(x => x * gain)) / rms(chord));
    }
    const clean = await residue({ drive: 0 }), factory = await residue({});
    const pushed = await residue({ drive: 85 });
    const levels = [clean, factory, pushed].join(' / ') + ' dB';
    assert(clean < -40 && pushed > -20, levels);
    assert(id === 'rock-organ' ? factory > -36 && factory < -25 : factory < -35, levels);
  });
}
