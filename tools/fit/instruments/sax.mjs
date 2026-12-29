// THE FIT's saxophones (docs/FIT.md): the WIND models SOPRANO and ALTO together against the recorded soprano and alto
// saxophones; what they share (the reed, the player, the air, the radiation: every WIND row is a scale on the size's
// own value) is carried to the TENOR and the BARITONE, which are checked on their own recordings (tenor.mjs,
// baritone.mjs) after.
import { referenceRoot } from '../../reference-root.mjs';
import { join } from 'node:path';
import { presetOp } from './brass.mjs';

const NAMES = ['soprano', 'alto', 'tenor', 'baritone', 'clarinet'];
const op = { 0: presetOp('Soprano sax, model'), 1: presetOp('Alto sax, model'), 2: presetOp('Tenor sax, model'), 3: presetOp('Baritone sax, model') };
export const SAX_PARAMS = [
  // the lattice's cutoff: Chen, Smith and Wolfe 2011 measured 760 +- 250 Hz on the tenor, 1340 +- 240 on the soprano,
  // against the table's 800 and 1300: 0.65 to 1.25 of it
  { name: 'FC', line: true, rail: [0.65, 1.25], src: 'Chen, Smith and Wolfe 2011' },
  { name: 'HIREF', line: true, rail: [0.2, 0.9] },   // the part of the wave over the cutoff still coming back
  { name: 'ZETA', line: true, rail: [0.6, 1.6] },    // the slit's flow
  { name: 'DAMP', rail: [0.5, 2] },                  // the lip's damping of the reed
  // the reed's own resonance against the size's table (2700 Hz the alto's): reeds with the lip on them 1.9 to 3.3 kHz
  // (a review's table, Acta Acustica 2024, read second hand: docs/WIND.md 10.6)
  { name: 'REEDF', rail: [0.7, 1.2], src: 'Acta Acustica 2024 review table, second hand' },
  { name: 'BELLW', rail: [0, 1.5] },                 // the bell notes' radiation from the bell alone
  // the player lipping the note back as it goes sharp (the gain set by judgement)
  { name: 'LIPHOLD', rail: [0, 3] },
  { name: 'RAD', rail: [1, 8], log: true, linear: { dyn: ['pp', 'mf'], weights: { H: 1, B: 1 } } }, // the holes' radiation corner, times the bell's cut-in
  { name: 'NOISE', rail: [0, 3], linear: { dyn: ['ff'], weights: { N: 1 } }, src: 'Chafe 1995 (noise in step with the flow)' },  // the air in step with the flow: the loud notes' noise
  { name: 'LEAK', rail: [0, 4], linear: { dyn: ['pp', 'mf'], weights: { N: 1 } } },  // the breath leaking past the reed and the lip: the soft notes' noise
];
export const SAX_PLAY = [
  { name: 'play.breath.ff', rail: [70, 127], x0: 110 },
  { name: 'play.breath.mf', rail: [40, 127], x0: 90 },
  { name: 'play.breath.pp', rail: [20, 110], x0: 60 },
  { name: 'play.lip', rail: [20, 70], x0: 40 },
  ...['pp', 'mf', 'ff'].map(d => ({ name: 'play.tongue.' + d, rail: [0, 100], x0: 60 })),
  ...['pp', 'mf', 'ff'].map(d => ({ name: 'play.attackx.' + d, rail: [0.2, 3], x0: 1 })),
];
export const saxGesture = n => ({ breath: 'play.breath.' + n.dyn, lip: 'play.lip', tongue: 'play.tongue.' + n.dyn, attackx: 'play.attackx.' + n.dyn, attack: Math.max(3, n.attackMs ?? 30), vel: 100 });
export default {
  name: 'sax', kind: 'wind', table: 'WIND', modelNames: NAMES, models: [0, 1], carry: [2, 3],
  range: { 0: [56, 88], 1: [49, 81] }, op,
  ref: join(referenceRoot, 'winds-iowa'),
  tuneRange: { 0: [56, 88], 1: [49, 81], 2: [44, 76], 3: [37, 69] }, // (Reed.cpp SIZES low, 32 semitones over)
  recordings: [{ match: /^SopSax\.(NoVib|nonvib|Vib)\./i, model: 0 }, { match: /^AltoSax\./, model: 1 }],
  params: SAX_PARAMS,
  play: SAX_PLAY,
  gesture: saxGesture,
  maxNotes: 48,
  cpu: { nsPerSample: 110, slack: 1.15 },
  tests: [['node', 'tests/sax-model.test.mjs']],
};
