// THE FIT's trumpet (docs/FIT.md): the BRASS model TRUMPET against the recorded B-flat trumpet, plain takes
import { brass } from './brass.mjs';
export default brass({ model: 0, preset: 'MODEL TRUMPET', match: /^Trumpet\.(novib|vib)\./i, rails: { pm: [0.6, 1.15], steep: [0.45, 1.0] }, fixed: ['HOLD', 'ACCENT'] });
