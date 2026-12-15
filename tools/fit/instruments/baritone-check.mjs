// A check, not a fit (docs/FIT.md 5.5): the WIND model BARI, which the saxophones' fit carries its values to, against
// a baritone saxophone's short notes (a sample library's: 0.9 s or so, trimmed and looped, 48 kHz mono; letters p, m
// and f its dynamics; converted from FLAC to WAV, unchanged otherwise, into bari-mtg-wav). Trimmed and looped, they are
// no measure of the attack, the noise, the release or the level: the steady harmonics count, and the bands lightly.
//   node tools/fit/fit.mjs baritone-check --from <sax report.json> --base <the WIND table before>
import sax from './sax.mjs';
export default {
  ...sax, name: 'baritone-check', models: [3], carry: [], musts: [],
  range: { 3: [37, 69] }, tuneRange: { 3: [37, 69] },
  ref: '/Users/ford/dev/stellate-ref/flutes-reeds/bari-mtg-wav',
  recordings: [{ match: /^bar_[pmf]_\d+\.wav$/, model: 3 }],
  dynOf: name => ({ p: 'pp', m: 'mf', f: 'ff' })[name[4]],
  masks: { 'bari-mtg-wav': { A: 0, T: 0, N: 0, L: 0, R: 0 } },
  heldOut: () => false,
  weights: { H: 1, T: 0, A: 0, N: 0, B: 0.3, C: 0, L: 0 },
  maxNotes: 36,
};
