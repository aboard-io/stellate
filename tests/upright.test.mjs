// Held keys isolate the other strings from sustain.
import assert from 'node:assert/strict';
import { engine, peak, rms, SR } from './hosts-kit.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };

/** @param {string} id @param {number} key @param {number} velocity
 * @param {number} [pedal] @param {number} [spread] */
async function held(id, key, velocity, pedal = 0, spread = undefined) {
  const patch = structuredClone(bank.find(p => p.patch.instrument?.id === id)?.patch);
  assert.ok(patch?.instrument);
  if (spread !== undefined) patch.instrument.controls.spread = spread;
  const track = { patch, level: 80, midiCh: 1, sends: [0, 0, 0] };
  const player = await engine({ v: 5, tracks: [track] }, false);
  player.midi(176, 64, pedal);
  player.midi(144, key, velocity);
  const { l, r } = player.stereo(3);
  assert.ok(peak(l) < 1 && peak(r) < 1);
  return l.map((x, i) => (x + (r[i] ?? 0)) / 2);
}

for (const id of ['upright-piano', 'honky-tonk-piano']) {
  const dry = await held(id, 60, 90);
  const wet = await held(id, 60, 90, 127);
  /** @param {number} t */
  const db = t => 20 * Math.log10(rms(dry.subarray(SR * t, SR * (t + .25))));
  const prompt = (db(.08) - db(.38)) / .3;
  const tail = db(1.5) - db(2.5);
  assert.ok(prompt > tail + 8, id + ' has two decay rates');
  const other = wet.map((x, i) => x - (dry[i] ?? 0)).subarray(SR, 2 * SR);
  assert.ok(rms(other) > .01 * rms(dry.subarray(SR, 2 * SR)), id + ' resonates');

  // A millisecond moving average rejects C8 while passing the plate.
  const high = (await held(id, 108, 100)).subarray(0, SR / 4);
  const width = Math.round(SR / 1000);
  let sum = 0;
  const low = high.map((x, i) => {
    sum += x - (high[i - width] ?? 0);
    return sum / width;
  });
  assert.ok(rms(low) < .5 * rms(high), id + ' treble speaks above the board');
}

// The one wire at A0 has no unison to spread. Its horizontal motion
// must stay in tune even with the honky-tonk control wide open.
const bass = await held('honky-tonk-piano', 21, 90, 0, 0);
assert.deepEqual(await held('honky-tonk-piano', 21, 90, 0, 75), bass);

// The second partial is much stronger than the fundamental at A0.
/** @param {number} cents */
function second(cents) {
  const w = 2 * Math.PI * 55 * 2 ** (cents / 1200) / SR;
  let a = 0, b = 0;
  bass.forEach((x, i) => {
    const v = x * (1 - Math.cos(2 * Math.PI * i / bass.length));
    a += v * Math.sin(w * i);
    b += v * Math.cos(w * i);
  });
  return a * a + b * b;
}
assert.ok(second(-38) > Math.max(second(-78), second(0)), 'bass stretch');

const half = await held('upright-piano', 60, 90, 64);
const full = await held('upright-piano', 60, 90, 127);
assert.ok(rms(half.map((v, i) => v - (full[i] ?? 0))) > 1e-5, 'continuous lift');
