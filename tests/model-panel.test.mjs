// Compare the named patch with its unwrapped resonator, or a bank saved before porting.
// S88_ENGINE_DIR=build/next S88_REFERENCE_BANK=build/before-panels.json node tests/model-panel.test.mjs 1 2
import { createHash } from 'node:crypto';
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
/** @param {Buffer} samples */
const digest = samples => createHash('sha256').update(samples).digest('hex');
const errors = [];
function check(ok, ...where) {
  if (!ok) {
    console.log(...where);
    errors.push(where);
  }
}
async function play(patch, note, size = 128, duration = .17) {
  const player = await engine({ v: 5, tracks: [{ patch }] }, false);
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
  const factory = await play(patch, preview);
  // The direct kettle varies its blows (69aa7c0dc). The operator stays
  // fixed. Check both against their separate pre-5ec08e65e renders.
  if (prog === 47) {
    assert.equal(digest(original),
      '1086cff3d0426382e56ddab9aea74ee92c7e9de65052147962a877b663bef8d9');
    assert.equal(digest(factory),
      '9e70193852de9b9ace067f9d4b6e526efdf195c28843174e7b14d10083ce8689');
  } else check(original.equals(factory), prog, id, 'factory');
  check(factory.equals(await play(patch, preview, 64)), prog, id, 'block');
  const prior = gm.patch(prog, { patches: [{ name: preset, patch: raw }] });
  const current = gm.patch(prog, { patches: bank });
  const rawGM = await play(prior, preview), namedGM = await play(current, preview);
  if (prog === 47) {
    // Keep the former trim as a control for the GM level correction.
    assert.equal(digest(rawGM),
      '80ccea7b625a472c27d2a6b5667a262d5937443441aeab829afd5843d592bac3');
    assert.equal(digest(namedGM),
      'ce2ebdfc3d72a480b04218f6026f0ec96931d9feec278d73c15c5b03e57b621c');
    assert.equal(digest(await play({ ...prior, gain: 5.6 }, preview)),
      '2e9fc8160dac84d651f572f4c777c43c8a182f69414f6932e644080940367b48');
    assert.equal(digest(await play({ ...current, gain: 5.6 }, preview)),
      'ce42d41a9f3f691ab4f138d7ac97b020ec122d3972225a7c1bd198c301012491');
  } else if (prog === 112) {
    // Both GM captures include the dual-release limiter (7dd82a540).
    // Only the named GM instrument uses the bell mallet (3bad1d0c8).
    assert.equal(current.tinkleBell, 1);
    assert.equal(digest(rawGM),
      '42b611180cd8e72240b35c2ac794556e05558de429625be549dbd7adcb533e38');
    assert.equal(digest(namedGM),
      'a1d4603b20b6268962eaf5909fd51d3c9741d50c5a98524847a66c1659914da3');
  } else check(rawGM.equals(namedGM), prog, id, 'GM');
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
