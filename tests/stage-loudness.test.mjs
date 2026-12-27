// The stage (docs/BANDSTAND.md): a preset leaves a song as loud as it was, within 1 LU. Three songs through the engine.
//   node tests/stage-loudness.test.mjs
import assert from 'node:assert/strict';
import { takes } from '../tools/stage_takes.mjs';
const off = [];
for (const id of ['samba', 'waltz', 'gamelan']) {
  let plain = 0;
  for await (const t of takes(id, undefined, 12)) { if (t.preset === 'plain') plain = t.lufs; const d = t.lufs - plain; console.log(id, t.preset, d.toFixed(2)); if (Math.abs(d) > 1) off.push(`${id} ${t.preset} ${d.toFixed(1)}`); }
}
assert.deepEqual(off, []);
process.exit(0);
