// The Drone Lab's two DSP-88 programs, compiled from tools/drone/*.spl by the machine's own compiler and written to
// ui/drone-programs.js (the Studio does not load the compiler).
//   node tools/make_drone_programs.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), at = (...p) => join(root, ...p);
const chip = createContext({ window: {} });
for (const n of ['micro', 'spl', 'spl-bands', 'spl-effect']) runInContext(readFileSync(at('ui/os/core', n + '.js'), 'utf8'), chip, { filename: n });
const BANDS = [125, 175, 250, 350, 500, 700, 1000, 1400, 2000, 2800, 4000, 5600];
const bank = BANDS.map(hz => `
  g${hz} = g${hz} + (B${hz} - g${hz}) * 60 / sr
  let w${hz} = prewarp(${hz})
  let q${hz} = w${hz} + 0.3125
  let d${hz} = 1 / (1 + w${hz} * q${hz})
  let h${hz} = (inL - l${hz} * q${hz} - m${hz}) * d${hz}
  let b${hz} = h${hz} * w${hz} + l${hz}
  l${hz} = b${hz} + h${hz} * w${hz}
  m${hz} = m${hz} + 2 * b${hz} * w${hz}
  let i${hz} = (inR - r${hz} * q${hz} - s${hz}) * d${hz}
  let c${hz} = i${hz} * w${hz} + r${hz}
  r${hz} = c${hz} + i${hz} * w${hz}
  s${hz} = s${hz} + 2 * c${hz} * w${hz}
  sumL = sumL + b${hz} * 0.3125 * g${hz}
  sumR = sumR + c${hz} * 0.3125 * g${hz}`).join('\n');
const compile = (file, src) => {
  let p;
  try { p = chip.window.S88Effect.from(src, true).prog; } catch (e) { throw Error(file + ': line ' + e.line + ' — ' + e.message); }
  if (p.error) throw Error(file + ': ' + p.error);
  while (p.init.length > 8 && p.init[p.init.length - 1] === 0) p.init.pop();
  return p;
};
const loop = compile('loop.spl', readFileSync(at('tools/drone/loop.spl'), 'utf8'));
const bankProg = compile('bank.spl', readFileSync(at('tools/drone/bank.spl'), 'utf8').replace('STATES\n', BANDS.map(hz => 'glmrs'.split('').map(c => `  state ${c}${hz} = 0\n`).join('')).join('')).replace('BANDS\n', bank + '\n'));
const text = `// The Drone Lab's DSP-88 programs. Written by tools/make_drone_programs.mjs from tools/drone/*.spl: do not edit.
'use strict';
(function (root) {
const P = {
  LOOP: ${JSON.stringify(loop)},
  BANK: ${JSON.stringify(bankProg)},
};
if (typeof module !== 'undefined' && module.exports) module.exports = P;
root.S88DronePrograms = P;
})(typeof window !== 'undefined' ? window : globalThis);
`;
const out = at('ui/drone-programs.js');
if (process.argv.includes('--check')) { if (readFileSync(out, 'utf8') !== text) throw Error('ui/drone-programs.js is stale: node tools/make_drone_programs.mjs'); }
else { writeFileSync(out, text); console.log('loop', loop.cost, loop.code.length, 'bank', bankProg.cost, bankProg.code.length, text.length); }
