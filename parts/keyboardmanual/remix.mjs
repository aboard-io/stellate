import assert from 'node:assert/strict';
import { part, playPatch } from '../../tests/instruments/fixture.mjs';
import { assemble, performance, readParts } from '../../tools/instrument.mjs';
import { swing } from '../../tests/table/harness.mjs';

// Check the shift in rendered audio as well as the cents sent to the engine.
/** @param {string} id @param {string} bank @param {'length'|'radius'|'diameter'} field @param {number} ratio */
export async function remix(id, bank, field, ratio, harmonic=1) {
  const parts = readParts(id), clean = assemble(parts);
  const a = clean.voices.find((/** @type {{note:number}} */ v)=>v.note===69);
  assert.equal(a.part,bank+a.channel);
  part(parts, a.part)[field] *= 1.05;
  const changed = assemble(parts);
  assert(changed.grams > clean.grams);
  assert.equal(changed.voices[a.channel-1].ratio,1);
  assert(Math.abs(changed.voices[a.channel].ratio-ratio)<1e-10);
  /** @param {object} spec @param {number} expected @param {number} reject */
  async function play(spec, expected, reject) {
    const {patch} = performance(spec,69);
    const audio = (await playPatch(patch, 69, .55)).L.subarray(2400);
    const strength = (/** @type {number} */ r) => Math.max(...[-4,-2,0,2,4].map(d=>swing(audio,440*harmonic*r+d,48000)));
    assert(strength(expected)>2*strength(reject),id+' spectral peak near '+440*harmonic*expected);
    return patch.ops[0];
  }
  return {before:await play(clean,1,ratio),after:await play(changed,ratio,1)};
}
