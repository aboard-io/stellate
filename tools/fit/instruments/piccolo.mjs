// THE FIT's piccolo (docs/FIT.md): the FLUE model PICCOLO (OP_WIND wave 11) against recorded piccolo sustains.
import { referenceRoot } from '../../reference-root.mjs';
import { join } from 'node:path';
import { presetOp } from './brass.mjs';

const NAMES = ['flute', 'piccolo', 'recorder', 'panpipes', 'shakuhachi', 'ocarina'];
const op = { 1: presetOp('Piccolo, model') };

export default {
  name: 'piccolo', kind: 'wind', table: 'FLUE', modelNames: NAMES, models: [1], waveOffset: 10,
  range: { 1: [74, 104] }, tuneRange: { 1: [74, 108] }, op,
  ref: join(referenceRoot, 'flutes-reeds/piccolo-vsco2'),
  recordings: [{ match: /sustain.*\.wav$/i, model: 1 }],
  weights: { H: 1, T: 0.3, A: 0.3, N: 0.3, B: 0.5, C: 1, L: 0.2 },
  cDead: 15,
  params: [
    { name: 'JG', line: true, rail: [1.0, 8.0] },
    { name: 'TJ', line: true, rail: [0.02, 0.22] },
    { name: 'XI', rail: [0.02, 0.4] },
    { name: 'OFF', line: true, rail: [0.02, 0.9] },
    { name: 'KD', rail: [0.2, 1.5] },
    { name: 'KV', rail: [0.2, 2.0] },
    { name: 'FJ', line: true, rail: [1.0, 4.5] },
    { name: 'FC', line: true, rail: [0.4, 2.0], log: true },
    { name: 'MIXE', rail: [0.1, 1.0] },
    { name: 'NJ', line: true, rail: [0.005, 0.2], linear: { dyn: ['ff'], weights: { N: 1 } } },
    { name: 'ND', line: true, rail: [0.005, 0.2], linear: { dyn: ['pp', 'mf'], weights: { N: 1 } } },
    { name: 'UV', rail: [0.5, 1.6] },
    { name: 'LVLV', rail: [0.5, 1.5] },
    { name: 'CHIFF', rail: [0.1, 3.0] },
  ],
  play: [
    { name: 'play.breath.ff', rail: [70, 127], x0: 112 },
    { name: 'play.breath.mf', rail: [45, 127], x0: 102 },
    { name: 'play.breath.pp', rail: [25, 100], x0: 72 },
    { name: 'play.lip', rail: [20, 100], x0: 64 },
    ...['pp', 'mf', 'ff'].map(d => ({ name: 'play.tongue.' + d, rail: [0, 100], x0: 50 })),
    ...['pp', 'mf', 'ff'].map(d => ({ name: 'play.attackx.' + d, rail: [0.2, 3], x0: 1 })),
  ],
  gesture: n => ({ breath: 'play.breath.' + n.dyn, lip: 'play.lip', tongue: 'play.tongue.' + n.dyn, attackx: 'play.attackx.' + n.dyn, attack: Math.max(5, n.attackMs ?? 55), vel: 100 }),
  maxNotes: 40,
  cpu: { nsPerSample: 110, slack: 1.15 },
  tests: [['node', 'tests/wind_models.test.mjs']],
};
