// S88_ENGINE_DIR=build/engine node tests/struck-variety.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import presets from '../ui/presets/patches.json' with { type: 'json' };
import { engine, db, rms, same } from './table/harness.mjs';
import { fft } from '../tools/wind_measure.mjs';

const patch = presets.find(p => p.patch.instrument?.id === 'kettle-drum')?.patch;
assert.ok(patch?.instrument);
const kettle = patch.instrument;
const note = 48;

/** @param {number[]} a */
function spread(a) {
  const mean = a.reduce((s, x) => s + x, 0) / a.length;
  return Math.sqrt(a.reduce((s, x) => s + (x - mean) ** 2, 0) / a.length);
}

/** @param {Float32Array} samples @param {number} rate */
function measure(samples, rate) {
  const n = rate > 48000 ? 65536 : 32768;
  const re = new Float64Array(n), im = new Float64Array(n);
  re.set(samples.map((x, i) => x * Math.min(1, (samples.length - i) / (.025 * rate))));
  fft(re, im);
  /** @param {number} i */
  const power = i => (re[i] ?? 0) ** 2 + (im[i] ?? 0) ** 2;
  let low = 0, high = 0;
  for (let i = Math.ceil(150 * n / rate); i * rate / n < 2000; ++i) {
    if (i * rate / n < 500) low += power(i);
    else high += power(i);
  }
  // Locate the principal after contact, with a Hann window and parabolic peak interpolation.
  const ring = samples.subarray(Math.round(.085 * rate));
  re.fill(0);
  im.fill(0);
  re.set(ring.map((x, i) => x * (1 - Math.cos(2 * Math.PI * i / ring.length))));
  fft(re, im);
  const hz = 440 * 2 ** ((note - 69) / 12);
  let k = Math.round(hz * n / rate);
  for (let i = k - 4, end = k + 4; i <= end; ++i) if (power(i) > power(k)) k = i;
  const a = Math.log(power(k - 1)), b = Math.log(power(k)), c = Math.log(power(k + 1));
  const cents = 1200 * Math.log2((k + .5 * (a - c) / (a + c - 2 * b)) * rate / n / hz);
  return { low: db(Math.sqrt(low) / n), high: db(Math.sqrt(high) / n), cents };
}

test('the kettle rim control changes the balance of modes', async () => {
  const colour = [];
  for (const rim of [10, 64, 122]) {
    const e = await engine();
    const instrument = structuredClone(kettle);
    instrument.controls.rim = rim;
    const tracks = [{ patch: { instrument }, midiCh: 1, sends: [0, 0, 0] }];
    assert.equal(e.call('setSong', JSON.stringify({ v: 5, tracks })), true);
    e.midi(144, note, 90);
    const { low, high } = measure(e.render(.3).L, 48000);
    colour.push(high - low);
  }
  assert.ok(Math.max(...colour) - Math.min(...colour) > 2, String(colour));
});

for (const mode of [0, 1]) {
  test('kettle in ' + (mode ? 'mono with a slur' : 'poly') + ' repeats from bar 7', async () => {
    // Leave six silent bars before an overlapping fifth and a fresh strike.
    const notes = [{ s: 0, n: 48, l: 1, v: 90 }, { s: 112, n: 48, l: 6, v: 90 },
      { s: 116, n: 55, l: 5, v: 90 }, { s: 124, n: 48, l: 1, v: 90 }];
    const tracks = [{ mode, patch: { ...patch, gain: 0, player: 0 }, sends: [0, 0, 0], patterns: [{ name: 'A', len: 128, notes }] }];
    /** @param {number} bar @param {number} seed */
    async function score(bar, seed) {
      const e = await engine();
      const song = { v: 5, bpm: 120, seed, tracks, scenes: [{ id: 's1', pats: [0] }], sections: [{ scene: 's1', bars: 8 }],
        mix: { dither: 0, comp: 0, tape: 0, limiter: 0 } };
      assert.equal(e.call('setSong', JSON.stringify(song)), true);
      e.call('transport', { mode: 'SONG' });
      if (bar) e.call('locate', { bar });
      e.call('play');
      if (!bar) assert.ok(rms(e.render(14)) > .001);
      return e.render(2);
    }
    const a = await score(0, 37);
    assert.ok(rms(a, 72000) > .01, 'last strike played');
    same(a, await score(7, 37));
    const b = await score(7, 38);
    assert.ok(a.L.some((x, i) => Math.abs(x - (b.L[i] ?? 0)) > .001), 'song seed changes the playing');
  });
}

for (const rate of [44100, 48000, 96000]) {
  async function open() {
    const e = await engine(128, rate);
    const tracks = [{ midiCh: 1, patch, sends: [0, 0, 0] }];
    assert.equal(e.call('setSong', JSON.stringify({ v: 5, tracks, mix: { dither: 0 } })), true);
    return e;
  }
  /** @param {Awaited<ReturnType<typeof open>>} e @param {number} seconds */
  function strike(e, seconds) {
    e.midi(176, 120, 0);
    e.midi(176, 123, 0);
    e.render(.04);
    e.midi(144, note, 90);
    return e.render(seconds);
  }
  test('kettle varies gently and repeats exactly at ' + rate, async () => {
    const a = await open(), b = await open();
    const hits = Array.from({ length: 8 }, () => {
      const x = strike(a, .3);
      same(x, strike(b, .3));
      return measure(x.L, rate);
    });
    const low = spread(hits.map(h => h.low)), high = spread(hits.map(h => h.high));
    assert.ok(low > .25 && low < .7 && high > .5 && high < 1.2, 'band spreads ' + [low, high]);
    assert.ok(spread(hits.map(h => h.high - h.low)) > .2, 'colour varies independently of level');
    for (const h of hits) {
      assert.ok(h.low > -65 && h.high > -65, 'body above 150 Hz');
      assert.ok(Math.abs(h.cents + 8.32) < 2, 'relative to 1154 tuning, got ' + h.cents);
    }
  });
  test('short and long kettle strokes ring freely at ' + rate, async () => {
    const a = await open(), b = await open();
    for (const gate of [.06, .4]) {
      same(strike(a, gate), strike(b, gate));
      a.midi(128, note, 0);
      const tail = a.render(1.6);
      same(tail, b.render(1.6));
      assert.ok(rms(tail, rate) > .001);
    }
  });
  test('pedal lift after a same-key retrigger leaves both tails free at ' + rate, async () => {
    const a = await open(), b = await open();
    a.midi(176, 64, 127);
    for (let i = 0; i < 2; ++i) {
      for (const e of [a, b]) e.midi(144, note, 90);
      same(a.render(.06), b.render(.06));
      for (const e of [a, b]) e.midi(128, note, 0);
      same(a.render(.24), b.render(.24));
    }
    a.midi(176, 64, 0);
    same(a.render(1.6), b.render(1.6));
  });
  test('kettle joins sixteenths and rolls at ' + rate, async () => {
    const e = await open();
    for (const [gate, gap] of /** @type {const} */ ([[.060, .065], [.072, .006125]])) {
      for (let i = 0; i < 8; ++i) {
        e.midi(144, note, 90);
        const blow = e.render(gate);
        e.midi(128, note, 0);
        const bridge = e.render(gap);
        const end = rms(bridge, Math.max(0, bridge.L.length - Math.round(.015 * rate)));
        assert.ok(end > .001 && end > .2 * rms(blow), 'ring before stroke ' + (i + 2));
      }
    }
  });
}
