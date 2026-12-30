// A check, not a fit (docs/FIT.md 5.4): the WIND model TENOR, which the saxophones' fit carries its values to with no
// tenor recordings of its own, against a tenor saxophone recorded in a room (flutes-reeds/tenorsax-vcsl: plain notes,
// two levels used). A room is no measure of the attack, the noise, the level or the lowest
// bands, so only the steady harmonics count (and the bands, lightly). Run with the saxophones' report:
//   node tools/fit/fit.mjs tenor-check --from <sax report.json> --base <the WIND table before>
import { referenceRoot } from '../../reference-root.mjs';
import { join } from 'node:path';
import sax from './sax.mjs';

export default {
  ...sax, name: 'tenor-check', models: [2], carry: [], musts: [],
  range: { 2: [44, 76] }, tuneRange: { 2: [44, 76] },
  ref: join(referenceRoot, 'flutes-reeds/tenorsax-vcsl/Non-Vibrato'),
  recordings: [{ match: /_NV_Main_.*_vl[23]_rr1\.wav$/, model: 2 }],
  dynOf: name => (name.match(/_vl([23])_/) || [])[1] === '3' ? 'ff' : 'mf',
  masks: { 'Non-Vibrato': { A: 0, T: 0, N: 0, L: 0 } },
  heldOut: () => false, // (all in the one group: "before" is the shipped tenor played as well as it can be)
  weights: { H: 1, T: 0, A: 0, N: 0, B: 0.3, C: 0, L: 0 },
  maxNotes: 32,
};
