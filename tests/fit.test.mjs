// THE FIT (tools/fit/fit.mjs, docs/FIT.md) on a synthetic instrument whose answers are known: the fitter's own "synth"
// kind (harmonics falling a set tilt an octave, noise under them, a raised-cosine attack) rendered at known values
// into WAVs, taken for recordings, and fitted from wrong starting values. Three runs:
//   1. it recovers the values (within tolerance) and accepts (the brightness is not asserted: at one breath it
//      cannot be told from the tilt);
//   2. it rejects a fit that leaves a value outside its guard rail (the truth put outside the rail, the search
//      allowed past it), and keeps the old values;
//   3. it rejects a fit whose held-out notes get worse (the held-out notes recorded from another instrument), and keeps
//      the old values.
//   node tests/fit.test.mjs
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, native, buildNative } from '../tools/fit/fit.mjs';
import { readAudio, writeWav } from '../tools/wind_measure.mjs';

process.env.FIT_QUIET = '1';
buildNative();
process.env.FIT_NO_BUILD = '1';
const tmp = mkdtempSync(join(tmpdir(), 's88fit-'));
const cache = join(tmp, 'cache');
const KEYS = [48, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 77];

/** WAVs of the synth at given values (held: other values for the held-out keys) under dir/<name>. */
function record(name, truth, heldTruth = truth) {
  const dir = join(tmp, name);
  mkdirSync(dir, { recursive: true });
  const notes = KEYS.map(k => ({ id: `Synth.ff.k${k}`, model: 0, key: k, dur: 1.6, set: k % 5 === 2 ? heldTruth : truth, gesture: { breath: 100, attack: 5 } }));
  native('render', { kind: 'synth', sr: 44100, threads: 4, cache, dims: [], set: {}, notes }, [dir]);
  // (half a second of silence each side, as a recording has: the notes are found by their level over the floor)
  for (const f of readdirSync(dir)) {
    const a = readAudio(readFileSync(join(dir, f))), pad = new Float32Array(a.data.length + 44100);
    pad.set(a.data, 22050);
    writeFileSync(join(dir, f), writeWav(44100, pad));
  }
  return dir;
}

/** The synthetic instrument: tilt, noise, attack and brightness fitted, each with its rail; one dynamic. */
function synth(over = {}) {
  return {
    name: 'synth', kind: 'synth', table: null, modelNames: ['synth'], models: [0], range: { 0: [48, 84] }, op: {},
    recordings: [{ match: /^Synth\./, model: 0 }],
    params: [
      { name: 'TILT', fitp: 'synth.tilt', rail: [-20, -2], x0: -14 },
      { name: 'BRIGHT', fitp: 'synth.bright', rail: [0, 8], x0: 1 },
      { name: 'ATTACK', fitp: 'synth.attack', rail: [5, 150], x0: 90 },
      { name: 'NOISE', fitp: 'synth.noise', rail: [-60, -10], x0: -45, linear: { weights: { N: 1 } } },
      ...(over.params ?? []),
    ].filter(p => !(over.drop ?? []).includes(p.name)).map(p => ({ ...p, ...(over.rails?.[p.name] ?? {}) })),
    gesture: () => ({ breath: 100, attack: 5 }),
    heldOut: n => n.key % 5 === 2,
    maxNotes: 24, sigma0: 0.3,
    weights: { H: 1, T: 0.3, A: 1, N: 0.5, B: 0.5, C: 1, L: 0 },
  };
}
const fitIt = (desc, ref, out) => run([desc, '--ref', ref, '--budget', '20', '--threads', '8', '--cache', cache, '--out', join(tmp, out)]);

// 1. recovery
{
  const truth = { 'synth.tilt': -7, 'synth.bright': 3, 'synth.attack': 30, 'synth.noise': -30 };
  const R = await fitIt(synth(), record('true', truth), 'r1');
  const got = Object.fromEntries(Object.entries(R.rowsAfter).map(([k, v]) => [k, v[0]]));
  console.log('  recovered', JSON.stringify(got), 'loss', JSON.stringify(R.loss));
  assert.equal(R.accepted, true, 'the fit of a known instrument is accepted: ' + R.reasons.join('; '));
  assert(Math.abs(got.TILT + 7) <= 1, `tilt -7 recovered within 1 dB an octave: ${got.TILT}`);
  assert(Math.abs(got.NOISE + 30) <= 4, `noise -30 recovered within 4 dB: ${got.NOISE}`);
  assert(Math.abs(got.ATTACK - 30) <= 12, `attack 30 ms recovered within 12 ms: ${got.ATTACK}`);
  assert(R.loss.after.held < R.loss.before.held && R.loss.after.fit < R.loss.before.fit, 'both groups improve');
  console.log('ok 1 the fitter recovers a known instrument');
}
// 2. a guard rail: the truth's tilt (-7) outside the rail (-20..-10), the search allowed to -2
{
  const desc = synth({ rails: { TILT: { rail: [-20, -10], search: [-20, -2], x0: -14 } } });
  const R = await fitIt(desc, join(tmp, 'true'), 'r2');
  assert(R.rowsAfter.TILT[0] > -10, `the search went past the rail: ${R.rowsAfter.TILT[0]}`);
  assert.equal(R.accepted, false, 'a value outside its rail is rejected');
  assert(R.reasons.some(r => /guard rail/.test(r)), R.reasons.join('; '));
  console.log('ok 2 a fit outside its guard rail is rejected:', R.reasons.find(r => /guard rail/.test(r)));
}
// 3. the held-out notes worse: they are another instrument (tilt -16) while the fitted ones are tilt -7
{
  const ref = record('split', { 'synth.tilt': -7, 'synth.bright': 3, 'synth.attack': 30, 'synth.noise': -30 }, { 'synth.tilt': -16, 'synth.bright': 3, 'synth.attack': 30, 'synth.noise': -30 });
  const R = await fitIt(synth({ rails: { TILT: { x0: -13 } } }), ref, 'r3');
  assert.equal(R.accepted, false, 'a fit that makes the held-out notes worse is rejected');
  assert(R.reasons.some(r => /held-out/.test(r)), R.reasons.join('; '));
  console.log('ok 3 a fit whose held-out notes get worse is rejected:', R.reasons.find(r => /held-out/.test(r)));
}
rmSync(tmp, { recursive: true, force: true });
