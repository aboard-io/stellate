// THE FIT's saxophones (docs/FIT.md): the WIND models SOPRANO and ALTO together against the recorded soprano and alto
// saxophones; what they share (the reed, the player, the air, the radiation: every WIND row is a scale on the size's
// own value) is carried to the TENOR and the BARITONE, which have no recordings.
import { presetOp, MASKS } from './brass.mjs';

const NAMES = ['soprano', 'alto', 'tenor', 'baritone'];
const op = { 0: presetOp('MODEL SOPRANO'), 1: presetOp('MODEL ALTO'), 2: presetOp('MODEL TENOR'), 3: presetOp('MODEL BARI') };
export default {
  name: 'sax', kind: 'wind', table: 'WIND', modelNames: NAMES, models: [0, 1], carry: [2, 3],
  range: { 0: [56, 88], 1: [49, 81] }, op,
  ref: '/Users/ford/dev/stellate-ref/winds-iowa',
  tuneRange: { 0: [56, 88], 1: [49, 81], 2: [44, 76], 3: [37, 69] }, // (Reed.cpp SIZES low, 32 semitones over)
  masks: MASKS,
  recordings: [{ match: /^SopSax\.(NoVib|nonvib|Vib)\./i, model: 0 }, { match: /^AltoSax\./, model: 1 }],
  params: [
    { name: 'FC', line: true, rail: [0.7, 1.4] },      // the lattice's cutoff (UNSW: 800 Hz tenor to 1300 soprano, cited), within 30 %
    { name: 'HIREF', line: true, rail: [0.2, 0.9] },   // the part of the wave over the cutoff still coming back
    { name: 'ZETA', line: true, rail: [0.6, 1.6] },    // the slit's flow
    { name: 'DAMP', rail: [0.5, 2] },                  // the lip's damping of the reed
    { name: 'BELLW', rail: [0, 1.5] },                 // the bell notes' radiation from the bell alone
    { name: 'RAD', rail: [1, 8], log: true, linear: { dyn: ['pp', 'mf'], weights: { H: 1, B: 1 } } }, // the holes' radiation corner, times the bell's cut-in
    { name: 'NOISE', rail: [0, 3], linear: { weights: { N: 1 } } },  // the air: the noise between the harmonics
  ],
  play: [
    { name: 'play.breath.ff', rail: [70, 127], x0: 110 },
    { name: 'play.breath.mf', rail: [40, 127], x0: 90 },
    { name: 'play.breath.pp', rail: [20, 110], x0: 60 },
    { name: 'play.lip', rail: [20, 70], x0: 40 },
    { name: 'play.tongue', rail: [0, 100], x0: 60 },
    { name: 'play.attackx', rail: [0.2, 3], x0: 1 },
  ],
  gesture: n => ({ breath: 'play.breath.' + n.dyn, lip: 'play.lip', tongue: 'play.tongue', attack: Math.max(3, n.attackMs ?? 30), vel: 100 }),
  // (the threshold, which no recording shows: the tenor's 56 must speak by BREATH 40, as tests/sax-model.test.mjs asks)
  // and the carried tenor, which no recording checks, must play its own notes over its range at its preset (the sax
  // test's tuning runs Ab2 to C5)
  musts: [{ model: 2, key: 56, breath: 40, minLevel: -34 }, ...[44, 60, 72].map(key => ({ model: 2, key, breath: op[2].pos, minLevel: -40 })),
    // (and the low notes played soft, at the soft breath the fit finds)
    { model: 0, key: 57, breath: 'play.breath.pp', attack: 150, minLevel: -70 }, { model: 1, key: 50, breath: 'play.breath.pp', attack: 150, minLevel: -70 }],
  heldOut: n => n.key % 5 === 2,
  maxNotes: 48,
  weights: { H: 1, T: 0.3, A: 1, N: 0.5, B: 0.5, C: 1, L: 0.2 },
  cpu: { nsPerSample: 110, slack: 1.15 },
  tests: [['node', 'tests/sax-model.test.mjs']],
};
