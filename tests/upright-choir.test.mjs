// Held keys isolate the other strings from sustain. The choir comparison
// uses the same pitch, vowel, performer seed and window at both dynamics.
import assert from 'node:assert/strict';
import { engine, peak, rms, SR } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };

/** @param {string} id @param {number} key @param {number} velocity */
async function held(id, key, velocity, pedal = false) {
  const patch = bank.find(p => p.patch.instrument?.id === id)?.patch;
  assert.ok(patch);
  const track = { patch, level: 80, midiCh: 1, sends: [0, 0, 0] };
  const player = await engine({ v: 5, tracks: [track] }, false);
  player.midi(176, 64, pedal ? 127 : 0);
  player.midi(144, key, velocity);
  const { l, r } = player.stereo(3);
  assert.ok(peak(l) < 1 && peak(r) < 1);
  return l.map((x, i) => (x + (r[i] ?? 0)) / 2);
}

for (const id of ['upright-piano', 'honky-tonk-piano']) {
  const dry = await held(id, 60, 90);
  const wet = await held(id, 60, 90, true);
  /** @param {number} t */
  const db = t => 20 * Math.log10(rms(dry.subarray(SR * t, SR * (t + .25))));
  const prompt = (db(.08) - db(.38)) / .3;
  const tail = db(1.5) - db(2.5);
  assert.ok(prompt > tail + 8, id + ' has two decay rates');
  const other = wet.map((x, i) => x - (dry[i] ?? 0)).subarray(SR, 2 * SR);
  assert.ok(rms(other) > .01 * rms(dry.subarray(SR, 2 * SR)), id + ' resonates');
}

/** @param {Float32Array} wave @param {number} hz */
function band(wave, hz) {
  let power = 0;
  for (let f = hz - 10; f <= hz + 10; ++f) {
    let a = 0, b = 0;
    for (let i = 0; i < SR; ++i) {
      const phase = 2 * Math.PI * i / SR;
      const x = (wave[i + SR / 2] ?? 0) * (1 - Math.cos(phase));
      a += x * Math.cos(f * phase);
      b += x * Math.sin(f * phase);
    }
    power += a * a + b * b;
  }
  return 10 * Math.log10(power);
}

for (const id of ['choir-aahs', 'choir-oohs']) {
  /** @param {number} velocity */
  async function tilt(velocity) {
    const wave = await held(id, 57, velocity);
    return band(wave, 220) - band(wave, 440);
  }
  assert.ok(await tilt(32) > await tilt(115) + 3, id + ' tightens with velocity');
}
