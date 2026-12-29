// Compare the named patch with its unwrapped resonator, or a bank saved before porting.
// S88_ENGINE_DIR=build/next S88_REFERENCE_BANK=build/before-panels.json node tests/model-panel.test.mjs 1 2
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engine, peak } from './hosts-kit.mjs';
import { resonator } from '../tools/instruments/resonator.mjs';
import bank from '../ui/presets/patches.json' with { type: 'json' };
import voices from '../tools/model-lab-voices.json' with { type: 'json' };

const gm = window.S88GmTable;
const ref = process.env.S88_REFERENCE_BANK;
const before = ref && JSON.parse(readFileSync(ref, 'utf8'));
const only = process.argv.slice(2).map(Number);

const programs = [1, 2, 3, 4, 6, 7, 9, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23,
  26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 47, 59, 61, 64, 66, 67, 69,
  72, 74, 75, 76, 77, 78, 79, 104, 105, 106, 107, 108, 109, 111, 112, 113, 114, 115, 116];
const errors = [];
function check(ok, ...where) {
  if (!ok) {
    console.log(...where);
    errors.push(where);
  }
}
async function play(patch, note, size = 128, duration = .17) {
  const player = await engine({ tracks: [{ patch }] }, false);
  const audio = [];
  for (const [offset, vel] of [[-9, 51], [0, 96], [7, 118]]) {
    player.call('noteOn', 0, note + offset, vel);
    const { l, r } = player.stereo(duration, size);
    audio.push(Buffer.from(l.buffer), Buffer.from(r.buffer));
    player.call('noteOff', 0, note + offset);
  }
  const out = Buffer.concat(audio);
  const level = peak(new Float32Array(out.buffer, out.byteOffset, out.length / 4));
  check(level > 1e-6 && level < 5, patch.name, 'peak', level);
  return out;
}
for (const prog of only.length ? only : programs) {
  const { preset } = gm.entries[prog];
  const patch = bank.find(p => p.name === preset)?.patch;
  assert.ok(patch?.instrument, preset);
  const { id, controls } = patch.instrument;
  const { preview, limits } = voices[id];
  const raw = before ? before.find(p => p.name === preset).patch : resonator(patch);
  assert.equal(raw.instrument, undefined, preset);
  const original = await play(raw, preview);
  check(original.equals(await play(patch, preview)), prog, id, 'factory');
  check(original.equals(await play(patch, preview, 64)), prog, id, 'block');
  const prior = gm.patch(prog, { patches: [{ name: preset, patch: raw }] });
  check((await play(prior, preview)).equals(await play(gm.patch(prog, { patches: bank }), preview)), prog, id, 'GM');
  if (prog === 27) continue;
  for (const [key, [lo, hi]] of Object.entries(limits)) {
    const at = value => play({ ...patch, instrument: {
      ...patch.instrument, controls: { ...controls, [key]: value }
    } }, preview, 128, key === 'pulse' ? .62 : .17);
    const a = await at(lo), b = await at(hi);
    const x = new Float32Array(a.buffer), y = new Float32Array(b.buffer);
    let diff = 0;
    for (let i = 0; i < x.length; ++i) diff += (x[i] - y[i]) ** 2;
    check(diff > 1e-9, prog, id, key, diff);
  }
  console.log(prog, id);
}
assert.equal(errors.length, 0);
