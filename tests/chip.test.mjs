// CHIP (docs/STELLATE88.md 63): the screen's chip arithmetic (ui/model.js M.chip) against tests/chip_cases.json, the
// cases the engine's (src/stellate88/Chip.cpp) is checked against by the ctest s88chip: the macros' stepping with loops
// and release points, the period registers, the 4-bit level table, the buzzer's shapes, the console's mixer. The same
// answers on both sides, so the bars and readouts on the screen say what the engine plays.
//   node tests/chip.test.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../ui/model.js');
const M = globalThis.S88, X = M.chip;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = JSON.parse(readFileSync(join(root, 'tests/chip_cases.json'), 'utf8'));
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

for (const c of J.macros) {
  const got = X.run(c.m, c.ticks, c.release);
  check(JSON.stringify(got) === JSON.stringify(c.out), 'macro: ' + c.name + ': ' + got.join(' '));
}
check(J.quant.every(c => Math.abs(X.quantHz(c.hz, c.clock, c.voice, c.env) - c.out) < 1e-4), 'the period registers: ' + J.quant.length + ' pitches, as the engine gives them');
check(J.noise.every(c => Math.abs(X.noiseHz(c.hz, c.clock) - c.out) < 1e-3), 'the noise period tables: ' + J.noise.length + ' rates, as the engine gives them');
check(J.levels.every(([lin, k]) => X.levelIndex(lin) === k), 'a level to its 4-bit step');
check(J.buzz.every(([s, e, k]) => X.buzzStep(s, e) === k), "the buzzer's eight shapes");
check(J.mix.every(([p, t, n, y]) => Math.abs(X.consoleMix(p, t, n) - y) < 1e-5), "the console's mixer");
// the table the engine reads (Chip.cpp CHIP_VOL): 3 dB a step
check(X.VOL.every((v, k) => k === 0 ? v === 0 : Math.abs(v - Math.pow(10, -3 * (15 - k) / 20)) < 1e-4), 'the volume table: 3 dB a step, 0 silent');
check(M.patchCost({ ops: [{ type: 'OSC', wave: 3 }], chip: {} }) === M.patchCost({ ops: [{ type: 'OSC', wave: 3 }] }) + 1, 'a chip costs a slot a note (Model.cpp chipCost)');
console.log(failures ? failures + ' FAILED' : 'all passed');
process.exit(failures ? 1 : 0);
